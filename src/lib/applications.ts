import { randomUUID } from 'node:crypto';
import { galatUnik } from './galat-klien';
import { ApplicationSource, ApplicationStatus, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { riwayatDiterima } from './riwayat-tahap';
import { tanggalWibJamSimpan } from './kalender';
import { cocokkanPosisi } from './posisi';
import { alamatEmailAman } from './alamat-email';
import { bacaNomor } from './whatsapp';

/**
 * Memasukkan lamaran dari sumber yang TIDAK bisa ditarik otomatis.
 *
 * Glints tidak menyediakan API employer, jadi jalur satu-satunya adalah ekspor
 * CSV dari dashboard mereka (Kelola Kandidat -> Export CSV) lalu diunggah ke
 * sini. Karena susunan kolom CSV-nya bisa berubah sewaktu-waktu dan berbeda
 * antar paket langganan, pemetaan kolom dilakukan HRD di layar — bukan ditebak
 * program. Tebakan yang salah di sini berarti nama dan email kandidat tertukar.
 */

export class ImportError extends Error {}

/** Kolom tujuan. Hanya `applicantEmail` yang wajib ada. */
export type Pemetaan = {
  applicantEmail: string;
  applicantName?: string;
  phone?: string;
  positionApplied?: string;
  receivedAt?: string;
  /** Kolom id lamaran, kalau CSV-nya punya. */
  externalId?: string;
  sourceUrl?: string;
};

export type HasilImpor = {
  masuk: number;
  dilewati: number;
  ditolak: { baris: number; alasan: string }[];
};

const MAX_BARIS = 2000;

/**
 * Tanggal pada CSV Indonesia lazimnya HARI/BULAN/TAHUN — kebalikan dari
 * tafsiran bawaan JavaScript. Salah tafsir di sini membuat 3 April jadi
 * 4 Maret tanpa ada yang sadar, jadi urutannya ditentukan eksplisit.
 */
/**
 * Tanggal yang diketik orang -> titik waktu AWAL hari itu menurut WIB.
 *
 * Sebelumnya dirakit lewat `new Date(y, m, d)`, yang menghasilkan tengah malam
 * menurut **zona mesin yang menjalankannya**. Di laptop ber-WIB hasilnya 00.00
 * WIB; di Vercel yang berjam UTC hasilnya 00.00 UTC — dan itu terbaca
 * **"07.00"** di kolom Diterima. Itulah sebabnya seluruh lamaran ketikan
 * tampak masuk pada jam yang sama persis.
 *
 * Sekarang zonanya dipasang tegas, jadi tanggal yang sama menghasilkan titik
 * waktu yang sama di mana pun aplikasinya berjalan.
 *
 * JAMNYA DIAMBIL DARI JAM SIMPAN, bukan 00.00 (7 September 2026, permintaan
 * HRD). Sebelumnya `awalHariWib()`, dan alasan lamanya masuk akal — yang diketik
 * HRD memang cuma tanggal, jadi 00.00 dibaca "tidak ada jamnya". Yang tidak
 * diperhitungkan: di layar ia tidak terbaca begitu. Kolom Diterima berisi
 * "00.00" untuk setiap baris ketikan, dan tengah malam adalah jam yang mustahil
 * bagi lamaran mana pun — apalagi bagi semuanya sekaligus.
 *
 * Yang ditukar disebutkan terang-terangan di `tanggalWibJamSimpan()`: pada
 * lamaran yang ditanggali mundur, jamnya jadi jam pengetikan. Tanggalnya tetap
 * yang diketik HRD, dan tanggal itulah yang dipakai seluruh hitungan.
 *
 * `sekarang` diterima sebagai argumen supaya seluruh baris satu impor CSV
 * membawa jam yang sama — satu penekanan tombol memang satu kejadian.
 */
function bacaTanggal(nilai: string | undefined, sekarang: Date): Date | null {
  const teks = (nilai ?? '').trim();
  if (!teks) return null;

  // D/M/YYYY dari CSV Glints. Dirapikan jadi YYYY-MM-DD lebih dulu supaya
  // keduanya lewat satu jalan yang sama — dua cara membaca tanggal pasti
  // menyimpang suatu hari, dan yang menyimpang di sini bergeser tujuh jam.
  const dmy = teks.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return tanggalWibJamSimpan(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, sekarang);
  }

  const ymd = teks.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const [, y, m, d] = ymd;
    return tanggalWibJamSimpan(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, sekarang);
  }

  /**
   * Bentuk lain — mis. tanggal ISO lengkap dengan jam dari sumber luar.
   * Di situ jamnya memang ada dan zonanya ikut tertulis, jadi dibaca apa adanya.
   */
  const iso = new Date(teks);
  return Number.isNaN(iso.getTime()) ? null : iso;
}

/**
 * Penanda unik satu lamaran di dalam sumbernya.
 *
 * Kalau CSV punya kolom id, itu yang dipakai. Kalau tidak, penandanya disusun
 * dari email + posisi + tanggal — cukup untuk mencegah baris yang sama masuk
 * dua kali saat HRD mengunggah ulang CSV yang beririsan. Konsekuensinya: satu
 * orang melamar posisi berbeda tetap terhitung dua lamaran, dan itu memang
 * yang diinginkan.
 */
function susunExternalId(baris: Record<string, string>, map: Pemetaan): string {
  const dariKolom = map.externalId ? baris[map.externalId]?.trim() : '';
  if (dariKolom) return dariKolom.slice(0, 300);

  const email = (baris[map.applicantEmail] ?? '').toLowerCase().trim();
  const posisi = map.positionApplied ? (baris[map.positionApplied] ?? '').trim() : '';
  const tgl = map.receivedAt ? (baris[map.receivedAt] ?? '').trim() : '';
  return `${email}|${posisi}|${tgl}`.toLowerCase().slice(0, 300);
}

export async function importApplications(args: {
  source: ApplicationSource;
  rows: Record<string, string>[];
  mapping: Pemetaan;
  /** Siapa yang mengunggah berkasnya — dicatat sebagai penarik data. */
  olehId?: string | null;
}): Promise<HasilImpor> {
  const { source, rows, mapping, olehId } = args;

  if (source === ApplicationSource.EMAIL) {
    throw new ImportError('Lamaran email ditarik otomatis, tidak lewat impor CSV.');
  }
  if (!mapping.applicantEmail) {
    throw new ImportError('Kolom email belum dipetakan. Tanpa email, link test tidak bisa dikirim.');
  }
  if (rows.length === 0) throw new ImportError('Tidak ada baris untuk diimpor.');
  if (rows.length > MAX_BARIS) {
    throw new ImportError(`Terlalu banyak baris (${rows.length}). Maksimal ${MAX_BARIS} per unggahan.`);
  }

  const hasil: HasilImpor = { masuk: 0, dilewati: 0, ditolak: [] };

  /**
   * SATU jam untuk seluruh baris impor ini, diambil sekali di luar perulangan.
   *
   * Kalau dibaca ulang tiap baris, dua ratus lamaran yang masuk lewat satu
   * penekanan tombol tersimpan pada dua ratus jam yang berbeda-beda — lalu
   * urutan "terbaru dulu" di layar ditentukan oleh urutan baris di dalam
   * berkasnya, sesuatu yang tidak berarti apa pun bagi yang membacanya.
   */
  const sekarang = new Date();

  // Satu pencocokan per ketikan posisi, bukan per baris: 2.000 baris dengan
  // tiga posisi berbeda dulu memanggil database 2.000 kali untuk hal yang sama.
  const posisiCache = new Map<string, Promise<string | null>>();
  const posisiDari = (teks: string | null) => {
    const k = teks ?? '';
    if (!posisiCache.has(k)) posisiCache.set(k, cocokkanPosisi(teks));
    return posisiCache.get(k)!;
  };

  for (const [i, baris] of rows.entries()) {
    // +2 supaya nomornya cocok dengan yang dilihat HRD di aplikasi spreadsheet
    // (baris 1 adalah judul kolom).
    const nomor = i + 2;

    const email = (baris[mapping.applicantEmail] ?? '').toLowerCase().trim();
    if (!email) {
      hasil.ditolak.push({ baris: nomor, alasan: 'kolom email kosong' });
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !alamatEmailAman(email)) {
      hasil.ditolak.push({ baris: nomor, alasan: `email tidak valid: ${email}` });
      continue;
    }

    const externalId = susunExternalId(baris, mapping);
    const sudahAda = await prisma.application.findUnique({
      where: { source_externalId: { source, externalId } },
      select: { id: true },
    });
    if (sudahAda) {
      hasil.dilewati += 1;
      continue;
    }

    // BUG-017: panjang sel dibatasi seperti isian "Ubah data" (nama & posisi
    // 200, nomor 100) — sel 20.000 huruf dulu tersimpan apa adanya.
    const ambil = (kolom?: string, maks = 200) => {
      const nilai = kolom ? baris[kolom]?.trim().slice(0, maks) : '';
      return nilai || null;
    };

    const posisiTeks = ambil(mapping.positionApplied);

    // BUG-017: impor lain (tab lain, HRD lain) bisa mencatat baris yang sama di
    // antara `sudahAda` dan baris ini — kunci unik menolaknya (P2002). Itu
    // "sudah ada", bukan galat: dulu seluruh impor berakhir 500 tanpa ringkasan.
    const tercatat = await prisma.application.create({
      data: {
        source,
        externalId,
        applicantEmail: email,
        applicantName: ambil(mapping.applicantName),
        phone: ambil(mapping.phone, 100),
        positionApplied: posisiTeks,
        /**
         * DICOCOKKAN saja — tidak membuat lowongan baru (31 Agustus 2026).
         *
         * Aturannya sama dengan penarikan email, dan sengaja disamakan: kalau
         * satu jalur masih boleh membuat lowongan sendiri, daftar lowongan tetap
         * tumbuh tanpa ada yang memutuskannya — dan yang menemukannya orang yang
         * membuka halaman Lowongan lalu menemukan baris yang tidak dikenalnya.
         *
         * Yang cocok langsung terhubung; yang tidak tinggal sebagai ketikan di
         * `positionApplied`, dan lamarannya tampil **belum dipetakan** sampai HRD
         * memilih lowongannya saat menandai lolos CV.
         */
        positionId: await posisiDari(posisiTeks),
        sourceUrl: tautanAman(ambil(mapping.sourceUrl, 2000)),
        // Tanggal yang tidak terbaca TIDAK dikarang jadi hari ini secara diam-diam;
        // dicatat sebagai waktu impor dan barisnya tetap masuk, karena kehilangan
        // lamaran lebih buruk daripada tanggal yang meleset.
        receivedAt:
          bacaTanggal(mapping.receivedAt ? baris[mapping.receivedAt] : undefined, sekarang) ??
          sekarang,
        // Baris asli disimpan supaya kekeliruan pemetaan kolom bisa ditelusuri
        // tanpa mengunduh ulang dari sumbernya.
        rawData: baris as Prisma.InputJsonValue,
        importedById: olehId ?? null,
        importedAt: new Date(),
        // Riwayat tahap (M2a): tercatat di perintah tulis yang sama.
        riwayat: riwayatDiterima({
          terjadiPada: bacaTanggal(mapping.receivedAt ? baris[mapping.receivedAt] : undefined, sekarang) ?? sekarang,
          olehId: olehId ?? null,
        }),
      },
      select: { id: true },
    }).catch((e: unknown) => {
      if (galatUnik(e)) return null;
      throw e;
    });
    if (!tercatat) {
      hasil.dilewati += 1;
      continue;
    }
    hasil.masuk += 1;
  }

  return hasil;
}

/** Dilempar saat ada lamaran serupa, supaya HRD bisa memutuskan lanjut atau tidak. */
export class DuplikatError extends Error {
  constructor(
    message: string,
    readonly serupa: {
      id: string;
      positionApplied: string | null;
      receivedAt: Date;
      status: ApplicationStatus;
      position?: { name: string } | null;
    }[],
  ) {
    super(message);
  }
}

export type LamaranManual = {
  source: ApplicationSource;
  applicantEmail: string;
  applicantName?: string | null;
  phone?: string | null;
  /** Keterangan saluran kalau `source` = LAINNYA. Lihat `sumber-lamaran.ts`. */
  sourceLain?: string | null;
  /**
   * Lowongan yang DIPILIH HRD dari daftar (31 Agustus 2026).
   *
   * Menggantikan kotak ketikan "Posisi dilamar", yang dibuang dari formulir.
   * Ketikan bebas di sana bukan cuma berlebihan: ia meng-upsert daftar lowongan,
   * jadi mengetik "Staff IT" lalu memilih "IT Support" meninggalkan lowongan
   * "Staff IT" di daftar selamanya — tanpa masa buka, tanpa paket tes, dan tanpa
   * ada yang memutuskannya.
   *
   * Boleh kosong pada tahap paling awal: HRD belum tentu tahu lowongannya saat
   * mencatat orangnya, dan itu ditanyakan lagi saat menandai lolos CV.
   */
  positionId?: string | null;
  /** YYYY-MM-DD dari input tanggal; kosong berarti hari ini. */
  receivedAt?: string | null;
  sourceUrl?: string | null;
  note?: string | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Hanya http/https yang boleh disimpan sebagai tautan.
 *
 * Nilai ini berasal dari luar (ketikan HRD atau kolom CSV) dan nanti dipasang
 * sebagai `href` di halaman HRD yang sudah login. Alamat berskema `javascript:`
 * akan menjalankan perintah pengirimnya di dalam sesi HRD begitu tautannya
 * ditekan — jadi skemanya disaring di sini, bukan hanya saat ditampilkan.
 */
export function tautanAman(nilai?: string | null): string | null {
  const teks = (nilai ?? '').trim();
  if (!teks) return null;
  try {
    const url = new URL(teks);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

/**
 * Mencatat satu lamaran yang diketik HRD sendiri.
 *
 * Dipakai untuk sumber yang tidak bisa diekspor — Glints tanpa paket berbayar,
 * lamaran yang datang lewat WhatsApp, atau titipan langsung. Berbeda dari impor
 * CSV, penandanya dibuat acak dan bukan disusun dari isian, karena orang yang
 * sama memang bisa dicatat dua kali dengan sengaja. Yang mencegah salah ketik
 * ganda adalah peringatan `DuplikatError`, bukan penolakan diam-diam di database.
 */
export async function createManualApplication(
  data: LamaranManual,
  opsi: { olehId: string; paksa?: boolean },
) {
  if (data.source === ApplicationSource.EMAIL) {
    throw new ImportError('Lamaran email ditarik otomatis dari mailbox, tidak diketik manual.');
  }

  const email = data.applicantEmail.toLowerCase().trim();
  if (!EMAIL_RE.test(email) || !alamatEmailAman(email)) {
    throw new ImportError('Alamat email tidak valid. Tanpa email yang benar, link test tidak sampai.');
  }

  // Tautan yang ditolak dilaporkan, bukan dibuang diam-diam: HRD mengetiknya
  // sendiri, jadi ia berhak tahu tautannya tidak tersimpan.
  const sourceUrl = tautanAman(data.sourceUrl);
  if ((data.sourceUrl ?? '').trim() && !sourceUrl) {
    throw new ImportError('Link CV harus diawali http:// atau https://.');
  }

  const receivedAt = bacaTanggal(data.receivedAt ?? undefined, new Date()) ?? new Date();
  if (receivedAt.getTime() > Date.now() + 86_400_000) {
    throw new ImportError('Tanggal melamar ada di masa depan — periksa lagi isiannya.');
  }

  if (!opsi.paksa) {
    const serupa = await prisma.application.findMany({
      // Lamaran GANDA tidak ditawarkan untuk "Pakai lamaran ini" (27 Nov 2026).
      where: { applicantEmail: email, status: { notIn: [ApplicationStatus.IGNORED, ApplicationStatus.GANDA] } },
      // T060: nama lowongan ikut, supaya peringatannya terbaca.
      select: { id: true, positionApplied: true, receivedAt: true, status: true, position: { select: { name: true } } },
      orderBy: { receivedAt: 'desc' },
      take: 5,
    });
    if (serupa.length > 0) {
      throw new DuplikatError(`${email} sudah tercatat ${serupa.length}× sebelumnya.`, serupa);
    }
    // T061 (18 November 2026): email berbeda tapi nomor WhatsApp sama juga
    // ditanyakan. Nomor dibandingkan dalam bentuk e164 (bacaNomor()), jadi
    // "0812-…" dan "+62 812 …" terbaca sama. Kandidat awal disaring dengan
    // EMPAT angka terakhir (nomor tersimpan bisa bertanda hubung/spasi di
    // tengah), lalu dipastikan per baris.
    const nomor = bacaNomor(data.phone ?? null);
    if (nomor.ok) {
      const ekor = nomor.e164.slice(-4);
      const calon = await prisma.application.findMany({
        where: { phone: { contains: ekor }, status: { notIn: [ApplicationStatus.IGNORED, ApplicationStatus.GANDA] } },
        select: { id: true, phone: true, positionApplied: true, receivedAt: true, status: true, position: { select: { name: true } } },
        orderBy: { receivedAt: 'desc' },
        take: 200,
      });
      const samaNomor = calon.filter((c) => {
        const n = bacaNomor(c.phone);
        return n.ok && n.e164 === nomor.e164;
      });
      if (samaNomor.length > 0) {
        throw new DuplikatError(`Nomor WhatsApp yang sama sudah tercatat ${samaNomor.length} kali.`, samaNomor.slice(0, 5));
      }
    }
  }

  // Lowongan diperiksa ADA sebelum disimpan. Tanpa ini yang muncul adalah
  // pelanggaran foreign key mentah dari database — pesan yang menyebut nama
  // tabel dan kolom, di layar yang dibaca HRD.
  if (data.positionId) {
    const ada = await prisma.position.findUnique({
      where: { id: data.positionId },
      select: { id: true },
    });
    if (!ada) throw new ImportError('Lowongan yang dipilih tidak ditemukan.');
  }

  const bersih = (v?: string | null) => {
    const t = (v ?? '').trim();
    return t || null;
  };

  return prisma.application.create({
    data: {
      source: data.source,
      externalId: `manual:${randomUUID()}`,
      applicantEmail: email,
      applicantName: bersih(data.applicantName),
      phone: bersih(data.phone),
      // Keterangan hanya disimpan kalau sumbernya memang LAINNYA. Kalau ikut
      // tersimpan pada sumber lain, ia jadi keterangan yang tidak pernah
      // ditampilkan di mana pun — lalu terbaca sebagai data yang hilang saat ada
      // yang membukanya di database.
      sourceLain: data.source === ApplicationSource.LAINNYA ? bersih(data.sourceLain) : null,
      /**
       * `positionApplied` sengaja TIDAK diisi pada jalur ketikan.
       *
       * Kolom itu menyimpan **apa yang ditulis pelamarnya sendiri** — dari subjek
       * email, atau dari kolom posisi pada CSV Glints. Di jalur ini tidak ada
       * pelamar yang menulis apa pun: HRD memilih lowongannya dari daftar. Kalau
       * nama lowongan yang dipilih ikut disalin ke sini, kolomnya berhenti bisa
       * dipakai membedakan "yang ditulis orangnya" dari "yang dipetakan kami" —
       * dan pertanyaan itu justru yang datang saat pemetaannya dicurigai keliru.
       */
      positionId: data.positionId ?? null,
      sourceUrl,
      note: bersih(data.note),
      receivedAt,
      // Siapa yang mengetik ikut dicatat: data ketikan tidak punya jejak asal
      // seperti email, jadi ini satu-satunya cara menelusuri kalau isinya keliru.
      handledById: opsi.olehId,
      handledAt: new Date(),
      // Untuk lamaran ketikan, yang memasukkan dan yang mengetik adalah orang
      // yang sama — tapi tetap ditulis ke dua kolom, karena handledById akan
      // berganti begitu lamaran ini diputuskan lolos atau tidak.
      importedById: opsi.olehId,
      importedAt: new Date(),
      // Riwayat tahap (M2a): tercatat di perintah tulis yang sama.
      riwayat: riwayatDiterima({ terjadiPada: receivedAt, olehId: opsi.olehId }),
    },
    select: { id: true, applicantEmail: true },
  });
}
