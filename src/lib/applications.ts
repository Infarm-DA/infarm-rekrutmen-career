import { randomUUID } from 'node:crypto';
import { ApplicationSource, ApplicationStatus, Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { pastikanPosisi } from './posisi';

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
function bacaTanggal(nilai: string | undefined): Date | null {
  const teks = (nilai ?? '').trim();
  if (!teks) return null;

  const dmy = teks.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const tgl = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(tgl.getTime()) ? null : tgl;
  }

  // YYYY-MM-DD dirakit per bagian, bukan lewat `new Date(teks)` — yang itu
  // dibaca sebagai UTC dan bisa memundurkan tanggalnya sehari di zona negatif.
  const ymd = teks.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (ymd) {
    const [, y, m, d] = ymd;
    const tgl = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(tgl.getTime()) ? null : tgl;
  }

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

  for (const [i, baris] of rows.entries()) {
    // +2 supaya nomornya cocok dengan yang dilihat HRD di aplikasi spreadsheet
    // (baris 1 adalah judul kolom).
    const nomor = i + 2;

    const email = (baris[mapping.applicantEmail] ?? '').toLowerCase().trim();
    if (!email) {
      hasil.ditolak.push({ baris: nomor, alasan: 'kolom email kosong' });
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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

    const ambil = (kolom?: string) => {
      const nilai = kolom ? baris[kolom]?.trim() : '';
      return nilai || null;
    };

    const posisiTeks = ambil(mapping.positionApplied);

    await prisma.application.create({
      data: {
        source,
        externalId,
        applicantEmail: email,
        applicantName: ambil(mapping.applicantName),
        phone: ambil(mapping.phone),
        positionApplied: posisiTeks,
        // Dipetakan sejak lamaran MASUK, bukan menunggu link dibuat. Lamaran
        // yang ditolak atau ditunda tidak pernah sampai ke pembuatan link, dan
        // kalau pemetaannya menunggu sampai sana, penyebutnya hilang: jumlah
        // pelamar per lowongan hanya menghitung yang lolos screening.
        positionId: await pastikanPosisi(posisiTeks),
        sourceUrl: tautanAman(ambil(mapping.sourceUrl)),
        // Tanggal yang tidak terbaca TIDAK dikarang jadi hari ini secara diam-diam;
        // dicatat sebagai waktu impor dan barisnya tetap masuk, karena kehilangan
        // lamaran lebih buruk daripada tanggal yang meleset.
        receivedAt: bacaTanggal(mapping.receivedAt ? baris[mapping.receivedAt] : undefined) ?? new Date(),
        // Baris asli disimpan supaya kekeliruan pemetaan kolom bisa ditelusuri
        // tanpa mengunduh ulang dari sumbernya.
        rawData: baris as Prisma.InputJsonValue,
        importedById: olehId ?? null,
        importedAt: new Date(),
      },
    });
    hasil.masuk += 1;
  }

  return hasil;
}

/** Dilempar saat ada lamaran serupa, supaya HRD bisa memutuskan lanjut atau tidak. */
export class DuplikatError extends Error {
  constructor(
    message: string,
    readonly serupa: { id: string; positionApplied: string | null; receivedAt: Date; status: ApplicationStatus }[],
  ) {
    super(message);
  }
}

export type LamaranManual = {
  source: ApplicationSource;
  applicantEmail: string;
  applicantName?: string | null;
  phone?: string | null;
  positionApplied?: string | null;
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
  if (!EMAIL_RE.test(email)) {
    throw new ImportError('Alamat email tidak valid. Tanpa email yang benar, link test tidak sampai.');
  }

  // Tautan yang ditolak dilaporkan, bukan dibuang diam-diam: HRD mengetiknya
  // sendiri, jadi ia berhak tahu tautannya tidak tersimpan.
  const sourceUrl = tautanAman(data.sourceUrl);
  if ((data.sourceUrl ?? '').trim() && !sourceUrl) {
    throw new ImportError('Link CV harus diawali http:// atau https://.');
  }

  const receivedAt = bacaTanggal(data.receivedAt ?? undefined) ?? new Date();
  if (receivedAt.getTime() > Date.now() + 86_400_000) {
    throw new ImportError('Tanggal melamar ada di masa depan — periksa lagi isiannya.');
  }

  if (!opsi.paksa) {
    const serupa = await prisma.application.findMany({
      where: { applicantEmail: email, status: { not: ApplicationStatus.IGNORED } },
      select: { id: true, positionApplied: true, receivedAt: true, status: true },
      orderBy: { receivedAt: 'desc' },
      take: 5,
    });
    if (serupa.length > 0) {
      throw new DuplikatError(`${email} sudah tercatat ${serupa.length}× sebelumnya.`, serupa);
    }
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
      positionApplied: bersih(data.positionApplied),
      positionId: await pastikanPosisi(data.positionApplied),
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
    },
    select: { id: true, applicantEmail: true },
  });
}
