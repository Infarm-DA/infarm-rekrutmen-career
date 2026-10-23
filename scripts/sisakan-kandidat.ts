import { pastikanSasaran } from './_sasaran';
// Pengaman produksi (23 Oktober 2026) — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: process.argv.includes('--hapus') });
/**
 * Menghapus data kandidat KECUALI yang namanya disebut.
 *
 *   npm run sisakan:kandidat -- --nama "Ulfa Hanifah"
 *   npm run sisakan:kandidat -- --nama "Ulfa Hanifah" --hapus
 *
 * TIDAK BISA DIBATALKAN. Karena itu bawaannya melihat saja — sama seperti
 * `reset:kandidat`, `reset:jenis-form`, dan `posisi:rapikan`.
 *
 * Bedanya dari `reset:kandidat`: yang itu mengosongkan semuanya. Yang ini untuk
 * menyisakan satu-dua orang sebagai bahan uji sambil membuang sisanya.
 *
 * ## Yang disimpan, dan bagaimana ia dikenali
 *
 * Nama dicocokkan **tanpa membedakan besar-kecil huruf, harus sama persis** —
 * bukan "mengandung". Pencocokan longgar di skrip penghapus adalah cara paling
 * mudah menyimpan orang yang tidak dimaksud, atau lebih buruk, menghapus orang
 * yang dimaksud karena namanya ternyata tidak cocok.
 *
 * Nama yang sama bisa menunjuk BEBERAPA baris — satu orang yang melamar dua
 * lowongan punya dua baris kandidat. Semuanya disimpan; kalau yang dimaksud cuma
 * salah satunya, hapus sisanya lewat layar.
 *
 * Yang ikut tersimpan bersama orangnya: sesinya, jawabannya, hasil skornya,
 * lamarannya, tautan screeningnya, catatan tinjauan, dan catatan suratnya.
 *
 * ## Yang TIDAK pernah disentuh
 *
 * Lowongan, naskah perjanjian, form screening, ujian tulis, jenis form, bank
 * soal, tabel norma, akun HRD, dan penanda mailbox. Batasnya sama dengan
 * `reset:kandidat`: yang datang dari orang yang melamar dihapus, yang disusun
 * HRD tidak.
 *
 * ## Kenapa urutannya ditulis lengkap
 *
 * Sebagian besar ikut terhapus sendiri lewat `onDelete: Cascade`. Tapi yang
 * cascade-nya `SetNull` **tidak** ikut terhapus — ia diam-diam kehilangan
 * rujukannya dan tinggal sebagai baris tanpa pemilik. Menyebut semuanya membuat
 * kelalaian itu mustahil, dan angka yang dicetak di bawah membuktikan hasilnya.
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const HAPUS = process.argv.includes('--hapus');

function bacaNama(): string[] {
  const nama: string[] = [];
  for (let i = 0; i < process.argv.length; i++) {
    if (process.argv[i] === '--nama' && process.argv[i + 1]) nama.push(process.argv[i + 1].trim());
  }
  return nama.filter((n) => n !== '');
}

function cetak(judul: string, isi: Record<string, number>) {
  console.log(`\n${judul}`);
  const lebar = Math.max(...Object.keys(isi).map((k) => k.length));
  for (const [nama, jumlah] of Object.entries(isi)) {
    console.log(`  ${nama.padEnd(lebar)}  ${String(jumlah).padStart(5)}`);
  }
}

async function main() {
  const namaDisimpan = bacaNama();
  if (namaDisimpan.length === 0) {
    console.error(
      'Sebutkan siapa yang disimpan:\n' +
        '  npm run sisakan:kandidat -- --nama "Ulfa Hanifah"\n\n' +
        'Tanpa itu skrip ini akan menghapus SEMUANYA, dan untuk itu sudah ada ' +
        '`npm run reset:kandidat` yang mengatakannya terang-terangan.',
    );
    process.exitCode = 1;
    return;
  }

  /**
   * Baris kandidat yang disimpan. Dicocokkan di sini, bukan lewat kueri
   * `mode: 'insensitive'` — supaya aturannya terbaca dan bisa dilihat hasilnya
   * sebelum satu baris pun dihapus.
   */
  const semua = await prisma.candidate.findMany({
    select: { id: true, fullName: true, email: true },
    orderBy: { createdAt: 'asc' },
  });
  const kunci = namaDisimpan.map((n) => n.toLowerCase());
  const disimpan = semua.filter((c) => kunci.includes(c.fullName.trim().toLowerCase()));
  const dibuang = semua.filter((c) => !kunci.includes(c.fullName.trim().toLowerCase()));

  if (disimpan.length === 0) {
    console.error(
      `Tidak ada kandidat bernama ${namaDisimpan.map((n) => `"${n}"`).join(' atau ')}. ` +
        'Dibatalkan — kalau dilanjutkan, yang terhapus semuanya.\n\nYang ada sekarang:\n' +
        semua.map((c) => `  ${c.fullName} <${c.email}>`).join('\n'),
    );
    process.exitCode = 1;
    return;
  }

  const idSimpan = disimpan.map((c) => c.id);

  console.log('DISIMPAN:');
  for (const c of disimpan) console.log(`  ${c.fullName} <${c.email}>`);
  console.log('\nDIHAPUS:');
  for (const c of dibuang) console.log(`  ${c.fullName} <${c.email}>`);
  if (dibuang.length === 0) console.log('  (tidak ada kandidat lain)');

  /**
   * Sesi yang disimpan: milik kandidat yang disimpan.
   *
   * Sesi TANPA kandidat ikut dihapus — itu link yang sudah terbit tapi data
   * dirinya belum diisi, dan tidak ada cara mengetahui itu milik siapa selain
   * dari alamat undangannya. Membiarkannya berarti menyisakan link hidup atas
   * nama orang yang barusan dihapus.
   */
  const sesiSimpan = await prisma.testSession.findMany({
    where: { candidateId: { in: idSimpan } },
    select: { id: true },
  });
  const idSesiSimpan = sesiSimpan.map((s) => s.id);

  const lamaranSimpan = await prisma.application.findMany({
    where: { testSessionId: { in: idSesiSimpan } },
    select: { id: true, applicantEmail: true },
  });
  const idLamaranSimpan = lamaranSimpan.map((a) => a.id);

  const [kandidat, sesi, lamaran, attempt, jawaban, hasil, tautan, tahap, tinjauan, surat] =
    await prisma.$transaction([
      prisma.candidate.count({ where: { id: { notIn: idSimpan } } }),
      prisma.testSession.count({ where: { id: { notIn: idSesiSimpan } } }),
      prisma.application.count({ where: { id: { notIn: idLamaranSimpan } } }),
      prisma.testAttempt.count({ where: { testSessionId: { notIn: idSesiSimpan } } }),
      prisma.rawResponse.count({
        where: { testAttempt: { testSessionId: { notIn: idSesiSimpan } } },
      }),
      prisma.testResult.count({
        where: { testAttempt: { testSessionId: { notIn: idSesiSimpan } } },
      }),
      prisma.screeningSubmission.count({
        where: { applicationId: { notIn: idLamaranSimpan } },
      }),
      prisma.hiringProgress.count({ where: { testSessionId: { notIn: idSesiSimpan } } }),
      prisma.reviewLog.count({
        where: { OR: [{ testSessionId: null }, { testSessionId: { notIn: idSesiSimpan } }] },
      }),
      prisma.mailDelivery.count({
        where: {
          AND: [
            { OR: [{ testSessionId: null }, { testSessionId: { notIn: idSesiSimpan } }] },
            { OR: [{ applicationId: null }, { applicationId: { notIn: idLamaranSimpan } }] },
          ],
        },
      }),
    ]);

  cetak('AKAN DIHAPUS', {
    Kandidat: kandidat,
    'Sesi tes': sesi,
    '  attempt': attempt,
    '  jawaban mentah': jawaban,
    '  hasil skor': hasil,
    Lamaran: lamaran,
    'Tautan screening': tautan,
    'Catatan tahap': tahap,
    'Catatan tinjauan': tinjauan,
    'Catatan surat': surat,
  });

  cetak('YANG DISISAKAN', {
    Kandidat: disimpan.length,
    'Sesi tes': idSesiSimpan.length,
    Lamaran: idLamaranSimpan.length,
  });

  if (!HAPUS) {
    console.log('\nBELUM ADA YANG DIHAPUS. Ulangi dengan menambahkan --hapus');
    return;
  }

  console.log('\nMenghapus…');

  /**
   * Satu transaksi. Kalau putus di tengah, yang tertinggal adalah setengah
   * kandidat yang sesinya sudah hilang — keadaan yang tidak pernah dimaksudkan
   * siapa pun, dan tidak ada layar yang bisa menerangkannya.
   */
  await prisma.$transaction(
    async (tx) => {
      // Catatan lebih dulu: keduanya menunjuk sesi/lamaran lewat relasi yang
      // SetNull, jadi ia tidak ikut terhapus sendiri.
      await tx.reviewLog.deleteMany({
        where: { OR: [{ testSessionId: null }, { testSessionId: { notIn: idSesiSimpan } }] },
      });
      await tx.mailDelivery.deleteMany({
        where: {
          AND: [
            { OR: [{ testSessionId: null }, { testSessionId: { notIn: idSesiSimpan } }] },
            { OR: [{ applicationId: null }, { applicationId: { notIn: idLamaranSimpan } }] },
          ],
        },
      });

      await tx.screeningSubmissionForm.deleteMany({
        where: { submission: { applicationId: { notIn: idLamaranSimpan } } },
      });
      await tx.screeningSubmission.deleteMany({
        where: { applicationId: { notIn: idLamaranSimpan } },
      });

      await tx.applicationAttachment.deleteMany({
        where: { applicationId: { notIn: idLamaranSimpan } },
      });
      await tx.application.deleteMany({ where: { id: { notIn: idLamaranSimpan } } });

      // Sesi menghapus attempt, jawaban, hasil, bagian, dan tahap lewat cascade.
      await tx.testSession.deleteMany({ where: { id: { notIn: idSesiSimpan } } });
      await tx.candidate.deleteMany({ where: { id: { notIn: idSimpan } } });
    },
    { timeout: 120_000 },
  );

  const [sisaKandidat, sisaSesi, sisaLamaran] = await prisma.$transaction([
    prisma.candidate.count(),
    prisma.testSession.count(),
    prisma.application.count(),
  ]);

  cetak('SESUDAH', {
    Kandidat: sisaKandidat,
    'Sesi tes': sisaSesi,
    Lamaran: sisaLamaran,
  });

  if (sisaKandidat !== disimpan.length) {
    console.error(
      `\nJUMLAHNYA TIDAK COCOK: menyisakan ${disimpan.length} kandidat, yang tinggal ${sisaKandidat}.`,
    );
    process.exitCode = 1;
    return;
  }
  console.log('\nSelesai. Lowongan, naskah, form, dan bank soal tidak disentuh.');
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
