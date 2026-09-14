/**
 * Dua langkah pada satu lamaran: menandai lolos CV, dan menerbitkan link tes.
 *
 * Dipindahkan ke sini 31 Agustus 2026, dari dalam `switch` pada
 * `api/hrd/lamaran/[id]/route.ts`. Sebabnya bukan kerapian: sejak formulir
 * "Input lamaran" bisa memasukkan kandidat **langsung di tahap psikotes**, kedua
 * langkah ini punya DUA pemanggil — tombol per baris di Progress rekrutmen, dan
 * formulir yang menjalankan ketiga langkahnya sekaligus.
 *
 * Kalau pemanggil kedua menyalin isinya, dua jalan tulis untuk satu hal pasti
 * menyimpang suatu hari — dan yang menyimpang di sini tidak memunculkan error:
 * satu jalur berhenti menuliskan `positionId` pada sesinya, atau berhenti
 * mencatat di `review_logs`, dan yang menemukannya orang yang membaca corong per
 * lowongan berbulan-bulan kemudian.
 *
 * Tidak ada perubahan perilaku saat dipindahkan. Yang ditambahkan hanya
 * `AksiLamaranError`, supaya kode status HTTP-nya tetap milik aturannya sendiri
 * alih-alih diseragamkan jadi 400 oleh penangkap error di route.
 */

import { ApplicationStatus, JenisSurat, ReviewAction } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { createTestSession, tandaiUndanganTerkirim } from '@/lib/sessions';
import { kirimUndanganTest } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import { cocokkanPosisi, paketLowongan } from '@/lib/posisi';
import { sebutanPosisi } from '@/lib/lowongan';

/** Bentuk hasil pengiriman dari `src/lib/mailer.ts`. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

/**
 * Kesalahan yang MEMBAWA kode statusnya sendiri.
 *
 * "Sudah pernah dibuatkan link" adalah 409 — keadaan, bukan bentuk kiriman yang
 * salah — sementara "lowongannya belum punya paket tes" adalah 400. Kalau
 * keduanya jatuh jadi 400, layar tidak punya cara membedakan "ulangi setelah
 * dibetulkan" dari "jangan diulang, orangnya sudah punya".
 */
export class AksiLamaranError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AksiLamaranError';
  }
}

/**
 * Lolos screening CV — belum dikirimi apa pun.
 *
 * Tidak mengirim surat. Pelamar yang baru lolos CV belum punya kabar yang layak
 * disampaikan, dan mengirim "mohon menunggu" hanya memancing pertanyaan susulan
 * yang tidak bisa dijawab HRD.
 *
 * Ketiga bidang opsional memakai `undefined` vs `null` dengan arti yang berbeda,
 * dan itu jangan disatukan:
 *
 *   tidak disebut (`undefined`)  -> jangan disentuh
 *   `null`                       -> kosongkan
 *   berisi                       -> ganti
 *
 * Yang paling menentukan `note`: HRD yang membuka jendela ini tanpa mengetik apa
 * pun tidak sedang menghapus catatan yang sudah tersimpan — dan pada jalur
 * "Input lamaran", catatan itu justru memuat penanda bahwa orangnya diproses di
 * luar aplikasi.
 */
export async function tandaiLolosCv(args: {
  lamaranId: string;
  olehId: string;
  note?: string | null;
  positionId?: string | null;
  telepon?: string | null;
}): Promise<void> {
  /**
   * Lowongan diperiksa ADA sebelum disimpan.
   *
   * Kalau tidak, id yang keliru tersimpan begitu saja lewat `onDelete: SetNull`
   * yang baru bekerja saat barisnya dihapus — dan yang terjadi bukan error,
   * melainkan pelamar yang tercatat pada lowongan yang tidak ada, lalu tertahan
   * saat tautannya hendak dikirim tanpa sebab yang bisa dibaca.
   */
  if (args.positionId) {
    const ada = await prisma.position.findUnique({
      where: { id: args.positionId },
      select: { id: true },
    });
    if (!ada) {
      throw new AksiLamaranError('Lowongan yang dipilih tidak ditemukan.', 400);
    }
  }

  await prisma.application.update({
    where: { id: args.lamaranId },
    data: {
      status: ApplicationStatus.LOLOS_CV,
      ...(args.note === undefined ? {} : { note: args.note || null }),
      ...(args.positionId === undefined ? {} : { positionId: args.positionId }),
      // Spasi berlebih dirapikan, tapi bentuk nomornya TIDAK dinilai di sini —
      // `bacaNomor()` yang menilainya saat tombol WhatsApp hendak dipakai. Nomor
      // yang bentuknya aneh tetap perlu tersimpan supaya bisa dibaca dan
      // diperbaiki orang, bukan hilang karena ditolak kotak isian.
      ...(args.telepon === undefined
        ? {}
        : { phone: args.telepon === null ? null : args.telepon.trim() || null }),
      handledById: args.olehId,
      handledAt: new Date(),
    },
  });
}

export type HasilLinkTes = {
  sessionId: string;
  /** Hanya muncul di sini, sekali — signature-nya tidak pernah disimpan. */
  link: string;
  expiresAt: Date;
  /** `null` = memang tidak diminta dikirim, bukan gagal. */
  terkirim: boolean | null;
  email: HasilKirim | null;
};

/**
 * Membuat sesi tes untuk satu lamaran, lalu (kalau diminta) mengirim undangannya.
 *
 * Dipindahkan apa adanya dari `BUAT_LINK`. Seluruh catatan di dalamnya tetap
 * berlaku — terutama urutan "sesi tersimpan dulu, surat menyusul": kalau
 * dibalik, atau kalau errornya diteruskan, link yang sudah dibuat hilang
 * selamanya karena signature-nya tidak pernah disimpan.
 */
export async function terbitkanLinkTes(args: {
  lamaranId: string;
  olehId: string;
  /**
   * Tes yang akan dikerjakan. **Boleh kosong**, dan itu jalur utamanya: kosong
   * berarti "pakai paket lowongannya". Diisi hanya untuk pengecualian, dari
   * panel pembuatan link di halaman Kandidat.
   */
  testCodes?: string[];
  validForDays: number;
  kirimEmail: boolean;
  /** Ketikan posisi dari layar; kosong berarti pakai yang sudah tercatat. */
  positionApplied?: string;
  /**
   * Naskah undangan suntingan HRD, memuat penanda `{{link}}`.
   *
   * Kosong berarti pakai naskah bawaan — itulah perilaku seluruh pemanggil lama,
   * dan tidak ada yang berubah untuk mereka. Bentuknya diperiksa PEMANGGIL
   * (route), bukan di sini: yang di sini tidak punya cara menyampaikan
   * kesalahannya ke layar tanpa membatalkan sesi yang sudah terbentuk.
   */
  pesan?: string | null;
  perihal?: string | null;
  /**
   * Nomor WhatsApp yang diketik HRD di jendela "Kirim link tes".
   *
   * Ada di sini karena jalur WhatsApp **tidak bisa berjalan tanpa nomor**, dan
   * satu-satunya tempat nomor itu ditanyakan sebelumnya — jendela "Tandai lolos
   * CV" — sudah lewat. Nomor yang dipakai mengirim ikut TERSIMPAN, bukan cuma
   * dipakai sekali lalu hilang: kalau tidak, orang berikutnya yang membuka
   * lamaran ini menemukan kolom nomor yang masih kosong dan mengetiknya lagi.
   *
   * Tidak disebut = jangan disentuh. Bentuknya TIDAK dinilai di sini —
   * `bacaNomor()` yang menilainya di layar, aturan yang sama dengan
   * `tandaiLolosCv()`.
   */
  telepon?: string | null;
}): Promise<HasilLinkTes> {
  const lamaran = await prisma.application.findUnique({ where: { id: args.lamaranId } });
  if (!lamaran) throw new AksiLamaranError('Lamaran tidak ditemukan.', 404);

  if (lamaran.testSessionId) {
    throw new AksiLamaranError(
      'Lamaran ini sudah pernah dibuatkan link. Kalau linknya hilang, terbitkan link ' +
        'baru dari halaman sesinya — jangan membuat sesi kedua untuk orang yang sama.',
      409,
    );
  }

  // Posisi yang kosong tidak menimpa yang sudah ada — lamaran dari CSV sudah
  // membawa posisinya sendiri, dan kotak yang tidak sengaja dikosongkan tidak
  // boleh menghapusnya.
  const posisi = args.positionApplied?.trim();

  /**
   * Lowongan yang berlaku untuk lamaran ini.
   *
   * Ketikan posisi dicocokkan ke daftar lowongan di sini — di titik yang SAMA
   * dengan tempat orangnya menekan tombol. Kalau pemetaannya ditunda ke
   * pekerjaan berkala, akan selalu ada jeda ketika lamaran sudah masuk tapi
   * belum terhitung di lowongan mana pun, dan angka corong yang dibaca pada
   * jeda itu salah tanpa tanda apa pun.
   *
   * **Yang sudah ditetapkan HRD menang atas ketikan bebasnya.** `positionId`
   * adalah keputusan orang, sedangkan `positionApplied` cuma ejaan yang
   * terlanjur ada di subjek email. Kalau ketikan yang menang, naskah dan paket
   * tes yang sudah dipilih HRD bisa tertimpa baris lowongan lain yang namanya
   * kebetulan mirip — tanpa memunculkan error.
   */
  const positionId = posisi
    ? await cocokkanPosisi(posisi)
    : (lamaran.positionId ?? (await cocokkanPosisi(lamaran.positionApplied)));

  /**
   * Tes yang dikerjakan: dari paket lowongan, kecuali kalau dipilih sendiri.
   *
   * Ditolak di sini, sebelum sesinya dibuat. Sesi tanpa tes bukan tes yang lebih
   * pendek — ia sesi yang tidak bisa diselesaikan siapa pun, dan kandidatnya
   * tersangkut di halaman yang tidak punya tombol lanjut.
   */
  let kodeTes = args.testCodes ?? [];
  if (kodeTes.length === 0) {
    if (!positionId) {
      throw new AksiLamaranError(
        'Lamaran ini belum terhubung ke lowongan mana pun, jadi paket tesnya tidak bisa dibaca. Tetapkan lowongannya lewat “Tandai lolos CV”, atau pilih tesnya sendiri dari halaman Kandidat.',
        400,
      );
    }
    const paket = await paketLowongan(positionId);
    // Tes yang sedang dimatikan dikeluarkan — createTestSession() akan
    // menolaknya juga, tapi di sini pesannya bisa menyebut lowongannya.
    kodeTes = paket.filter((t) => t.aktif).map((t) => t.kode);
    if (kodeTes.length === 0) {
      throw new AksiLamaranError(
        'Lowongan untuk lamaran ini belum punya paket tes yang aktif. Susun paketnya di halaman Lowongan — link tanpa tes adalah sesi yang tidak bisa diselesaikan siapa pun.',
        400,
      );
    }
  }

  const { session, link, expiresAt } = await createTestSession({
    testCodes: kodeTes,
    invitedEmail: lamaran.applicantEmail,
    validForDays: args.validForDays,
    createdById: args.olehId,
  });

  await prisma.application.update({
    where: { id: lamaran.id },
    data: {
      status: ApplicationStatus.LINKED,
      testSessionId: session.id,
      handledById: args.olehId,
      handledAt: new Date(),
      ...(posisi ? { positionApplied: posisi } : {}),
      ...(positionId ? { positionId } : {}),
      ...(args.telepon === undefined || args.telepon === null
        ? {}
        : { phone: args.telepon.trim() || null }),
    },
  });

  // Lowongan juga melekat pada SESI, bukan hanya lamaran. Sesi yang dibuat
  // manual tidak punya lamaran sama sekali; tanpa kolom ini, corong per lowongan
  // bocor persis pada kandidat yang dimasukkan HRD sendiri.
  if (positionId) {
    await prisma.testSession.update({ where: { id: session.id }, data: { positionId } });
  }

  // Undangan dikirim SETELAH sesi tersimpan, dan kegagalannya tidak membatalkan
  // apa pun — linknya tetap dikembalikan ke layar supaya HRD bisa menyalin dan
  // mengirimnya sendiri. Kalau urutannya dibalik atau errornya diteruskan, link
  // yang sudah dibuat akan hilang selamanya: signature-nya tidak pernah disimpan.
  /**
   * Sebutan lowongannya untuk naskah undangan — dari `sebutanPosisi()`, sumber
   * yang sama dengan kolom posisi di Progress rekrutmen. Kalau surat dan layar
   * menyusun sebutannya sendiri-sendiri, kandidat membaca "Data Analyst" di
   * suratnya sementara HRD melihat "Internship Data Analyst".
   *
   * Menggantikan pembacaan nama tes (14 September 2026): naskah undangannya
   * tidak lagi menyebut nama asli tes, yang memang disamarkan di layar kandidat.
   */
  const lowonganOrang = positionId
    ? await prisma.position.findUnique({
        where: { id: positionId },
        select: { name: true, jabatan: true, posisi: true },
      })
    : null;
  const sebutanLowonganOrang = sebutanPosisi(lowonganOrang, posisi ?? lamaran.positionApplied).teks;

  /**
   * `null` = memang tidak diminta dikirim; HRD mengirimkannya sendiri lewat
   * WhatsApp dari layar.
   *
   * Dibedakan dari kegagalan dengan sengaja: surat yang **sengaja tidak dikirim**
   * tidak boleh masuk daftar "Surat belum terkirim". Kalau dicampur, daftar itu
   * penuh oleh baris yang tidak menuntut tindakan apa pun, dan yang benar-benar
   * gagal tenggelam di antaranya.
   */
  const email = args.kirimEmail
    ? await kirimUndanganTest({
        ke: lamaran.applicantEmail,
        nama: lamaran.applicantName,
        link,
        posisi: sebutanLowonganOrang,
        teks: args.pesan ?? null,
        perihal: args.perihal ?? null,
      })
    : null;

  /**
   * Masa berlaku baru mulai berjalan sekarang, bukan sejak sesi dibuat.
   *
   * Kalau suratnya gagal, jamnya sengaja TIDAK dijalankan: batas sementara dari
   * waktu pembuatan tetap berlaku sebagai pengaman, dan hitungannya baru
   * diperbarui ketika undangan itu benar-benar terkirim.
   */
  const berlakuSampai = email?.terkirim
    ? ((await tandaiUndanganTerkirim(session.id)) ?? expiresAt)
    : expiresAt;

  if (email) {
    await catatKirim({
      jenis: JenisSurat.UNDANGAN_TEST,
      sasaranId: session.id,
      tujuan: lamaran.applicantEmail,
      hasil: email,
      testSessionId: session.id,
      applicationId: lamaran.id,
    });
  }

  await prisma.reviewLog.create({
    data: {
      testSessionId: session.id,
      reviewerId: args.olehId,
      action: ReviewAction.COMMENT,
      note: !email
        ? // Dicatat terang-terangan bahwa aplikasi TIDAK mengirim apa pun. Kalau
          // tidak, jejaknya terbaca seolah undangannya sudah lewat jalur biasa —
          // padahal apakah pesannya sampai atau tidak, di jalur WhatsApp tidak
          // pernah ada yang tahu.
          `Link test dibuat, undangan TIDAK dikirim aplikasi — akan dikirim HRD lewat WhatsApp.`
        : email.terkirim
          ? `Undangan test dikirim ke ${lamaran.applicantEmail}.`
          : `Undangan test TIDAK terkirim ke ${lamaran.applicantEmail} — ${email.alasan}`,
    },
  });

  return {
    sessionId: session.id,
    link,
    expiresAt: berlakuSampai,
    terkirim: email ? email.terkirim : null,
    email,
  };
}
