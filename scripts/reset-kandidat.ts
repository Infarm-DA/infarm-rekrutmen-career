import { pastikanSasaran } from './_sasaran';
// Pengaman produksi (23 Oktober 2026) — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: true, produksiDilarang: true });
/**
 * Mengosongkan SELURUH data kandidat, untuk pengujian ujung ke ujung.
 *
 *   npm run reset:kandidat                 lihat apa yang akan dihapus, TANPA menghapus
 *   npm run reset:kandidat -- --hapus      benar-benar menghapus
 *   npm run reset:kandidat -- --hapus --mailbox   sekaligus melupakan email yang sudah ditarik
 *
 * TIDAK BISA DIBATALKAN. Karena itu bawaannya melihat saja — sama seperti
 * `reset:jenis-form` dan `posisi:rapikan`.
 *
 * ## Yang dihapus, dan yang TIDAK
 *
 * Batasnya satu kalimat: **yang datang dari orang yang melamar** dihapus, **yang
 * disusun HRD** tidak. Lowongan, naskah perjanjian, form screening, ujian tulis,
 * jenis form, bank soal, tabel norma, dan akun HRD semuanya tinggal — kalau ikut
 * terhapus, pengujian ujung ke ujung berikutnya harus dimulai dengan menyusun
 * ulang seluruh pustaka, dan itu bukan yang sedang diuji.
 *
 * | Dihapus | Tinggal |
 * |---|---|
 * | kandidat, lamaran, lampirannya | lowongan beserta paketnya |
 * | sesi tes, attempt, jawaban mentah | naskah, form, ujian, jenis form |
 * | hasil skor & kontribusinya | bank soal, kunci, tabel norma |
 * | tautan screening & jawabannya | akun HRD |
 * | catatan tahap rekrutmen | |
 * | catatan tinjauan (review_logs) | |
 * | catatan surat terkirim/gagal | |
 *
 * ## Kenapa urutannya begini
 *
 * Sebagian besar memang ikut terhapus sendiri lewat `onDelete: Cascade` —
 * menghapus satu `TestSession` sudah membawa serta attempt, jawaban, hasil, dan
 * suratnya. Tapi urutannya tetap **ditulis lengkap**, dan itu disengaja: yang
 * cascade-nya `SetNull` tidak ikut terhapus melainkan diam-diam kehilangan
 * rujukannya, dan baris seperti itu tinggal sebagai tautan screening tanpa
 * pemilik. Menyebut semuanya membuat kelalaian itu mustahil, dan angka yang
 * dicetak di bawah membuktikan hasilnya nol.
 *
 * ## MailSyncState — hanya kalau diminta
 *
 * Ia penanda sampai email keberapa mailbox sudah ditarik. Menghapusnya membuat
 * penarikan berikutnya membaca ulang seluruh kotak masuk, jadi lamaran email
 * lama masuk lagi — itu berguna kalau yang mau diuji justru jalur penarikannya,
 * dan mengganggu kalau bukan. Karena itu ia di balik saklarnya sendiri.
 *
 * Mailbox-nya sendiri tidak pernah disentuh: dibuka `readOnly`, dan skrip ini
 * tidak membukanya sama sekali.
 */

import { PrismaClient } from '@prisma/client';

const HAPUS = process.argv.includes('--hapus');
const MAILBOX = process.argv.includes('--mailbox');

const prisma = new PrismaClient();

/** Yang dihitung sebelum dan sesudah, urut dari daun ke akar. */
async function hitung() {
  const [
    kandidat,
    lamaran,
    lampiran,
    sesi,
    attempt,
    bagian,
    jawaban,
    hasil,
    skor,
    kontribusi,
    tautan,
    tautanForm,
    tahap,
    tinjauan,
    surat,
    mailbox,
  ] = await prisma.$transaction([
    prisma.candidate.count(),
    prisma.application.count(),
    prisma.applicationAttachment.count(),
    prisma.testSession.count(),
    prisma.testAttempt.count(),
    prisma.attemptSection.count(),
    prisma.rawResponse.count(),
    prisma.testResult.count(),
    prisma.testResultScore.count(),
    prisma.resultScoreContribution.count(),
    prisma.screeningSubmission.count(),
    prisma.screeningSubmissionForm.count(),
    prisma.hiringProgress.count(),
    prisma.reviewLog.count(),
    prisma.mailDelivery.count(),
    prisma.mailSyncState.count(),
  ]);

  return {
    kandidat,
    lamaran,
    lampiran,
    sesi,
    attempt,
    bagian,
    jawaban,
    hasil,
    skor,
    kontribusi,
    tautan,
    tautanForm,
    tahap,
    tinjauan,
    surat,
    mailbox,
  };
}

/** Yang HARUS tetap ada sesudahnya — dicetak supaya kelihatan tidak ikut terhapus. */
async function hitungYangTinggal() {
  const [lowongan, paketTes, naskah, form, pertanyaan, jenisForm, definisi, soal, norma, hrd] =
    await prisma.$transaction([
      prisma.position.count(),
      prisma.positionTest.count(),
      prisma.agreementDoc.count(),
      prisma.screeningForm.count(),
      prisma.screeningQuestion.count(),
      prisma.jenisFormScreening.count(),
      prisma.testDefinition.count(),
      prisma.testItem.count(),
      prisma.normTable.count(),
      prisma.hrdUser.count(),
    ]);
  return { lowongan, paketTes, naskah, form, pertanyaan, jenisForm, definisi, soal, norma, hrd };
}

function cetak(judul: string, isi: Record<string, number>) {
  console.log(`\n${judul}`);
  const lebar = Math.max(...Object.keys(isi).map((k) => k.length));
  for (const [nama, jumlah] of Object.entries(isi)) {
    console.log(`  ${nama.padEnd(lebar)}  ${String(jumlah).padStart(6)}`);
  }
}

async function main() {
  const sebelum = await hitung();
  const tinggal = await hitungYangTinggal();

  cetak('AKAN DIHAPUS', {
    'Kandidat': sebelum.kandidat,
    'Lamaran': sebelum.lamaran,
    '  lampiran CV': sebelum.lampiran,
    'Sesi tes': sebelum.sesi,
    '  attempt': sebelum.attempt,
    '  bagian CFIT': sebelum.bagian,
    '  jawaban mentah': sebelum.jawaban,
    '  hasil skor': sebelum.hasil,
    '  baris skor': sebelum.skor,
    '  kontribusi': sebelum.kontribusi,
    'Tautan screening': sebelum.tautan,
    '  form terbekukan': sebelum.tautanForm,
    'Catatan tahap': sebelum.tahap,
    'Catatan tinjauan': sebelum.tinjauan,
    'Catatan surat': sebelum.surat,
    ...(MAILBOX ? { 'Penanda mailbox': sebelum.mailbox } : {}),
  });

  cetak('TETAP ADA', {
    'Lowongan': tinggal.lowongan,
    '  paket tes': tinggal.paketTes,
    'Naskah perjanjian': tinggal.naskah,
    'Form & ujian': tinggal.form,
    '  pertanyaan': tinggal.pertanyaan,
    'Jenis form': tinggal.jenisForm,
    'Definisi test': tinggal.definisi,
    '  bank soal': tinggal.soal,
    'Tabel norma': tinggal.norma,
    'Akun HRD': tinggal.hrd,
  });

  if (!MAILBOX && sebelum.mailbox > 0) {
    console.log(
      `\nPenanda mailbox (${sebelum.mailbox} baris) TIDAK disentuh, jadi penarikan email ` +
        'berikutnya hanya mengambil pesan baru.\n' +
        'Tambahkan --mailbox kalau Anda ingin lamaran email lama ikut ditarik ulang.',
    );
  }

  if (!HAPUS) {
    console.log('\nBELUM ADA YANG DIHAPUS. Ulangi dengan: npm run reset:kandidat -- --hapus');
    return;
  }

  console.log('\nMenghapus…');

  /**
   * Satu transaksi. Kalau putus di tengah, yang tertinggal adalah setengah
   * kandidat yang sesinya sudah hilang — keadaan yang tidak pernah dimaksudkan
   * siapa pun, dan tidak ada layar yang bisa menerangkannya.
   *
   * Urutannya dari daun ke akar walau sebagian besar cascade: yang eksplisit
   * tidak bisa lupa.
   */
  await prisma.$transaction(
    async (tx) => {
      await tx.reviewLog.deleteMany({});
      await tx.mailDelivery.deleteMany({});

      await tx.resultScoreContribution.deleteMany({});
      await tx.testResultScore.deleteMany({});
      await tx.testResult.deleteMany({});
      await tx.rawResponse.deleteMany({});
      await tx.attemptSection.deleteMany({});
      await tx.testAttempt.deleteMany({});
      await tx.hiringProgress.deleteMany({});

      await tx.screeningSubmissionForm.deleteMany({});
      await tx.screeningSubmission.deleteMany({});

      await tx.applicationAttachment.deleteMany({});
      await tx.application.deleteMany({});

      await tx.testSession.deleteMany({});
      await tx.candidate.deleteMany({});

      if (MAILBOX) await tx.mailSyncState.deleteMany({});
    },
    { timeout: 120_000 },
  );

  const sesudah = await hitung();
  const tinggalSesudah = await hitungYangTinggal();

  /**
   * Dibuktikan, bukan diasumsikan. Angka yang tidak nol berarti ada relasi
   * `SetNull` yang terlewat, dan barisnya tinggal tanpa pemilik — itu harus
   * kelihatan sekarang, bukan berbulan-bulan kemudian sebagai baris hantu.
   */
  const sisa = Object.entries(sesudah).filter(
    ([nama, jumlah]) => jumlah > 0 && !(nama === 'mailbox' && !MAILBOX),
  );

  cetak('SESUDAH', sesudah as unknown as Record<string, number>);

  if (sisa.length > 0) {
    console.error(
      `\nMASIH ADA SISA: ${sisa.map(([n, j]) => `${n}=${j}`).join(', ')}. ` +
        'Periksa relasi yang cascade-nya SetNull.',
    );
    process.exitCode = 1;
    return;
  }

  const hilang = Object.entries(tinggalSesudah).filter(
    ([nama, jumlah]) => jumlah !== tinggal[nama as keyof typeof tinggal],
  );
  if (hilang.length > 0) {
    console.error(
      `\nADA YANG IKUT TERHAPUS padahal tidak boleh: ${hilang.map(([n]) => n).join(', ')}.`,
    );
    process.exitCode = 1;
    return;
  }

  console.log('\nSelesai. Data kandidat kosong; lowongan, naskah, form, dan bank soal utuh.');
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
