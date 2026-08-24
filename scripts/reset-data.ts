import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { prisma } from '../src/lib/prisma';

/**
 * Mengosongkan data uji coba: kandidat, sesi test, hasil, lamaran masuk, dan
 * tautan form screening.
 *
 *   npm run reset:data              -> hanya menghitung, TIDAK menghapus
 *   npm run reset:data -- --hapus   -> benar-benar menghapus (minta konfirmasi)
 *
 * Dibuat untuk membersihkan sisa uji coba sebelum aplikasi dipakai sungguhan.
 * Tanpa alat ini, satu-satunya cara adalah menghapus baris satu per satu lewat
 * Prisma Studio — dan urutannya mudah keliru sehingga sebagian data yatim
 * tertinggal tanpa terlihat di layar.
 *
 * YANG TIDAK PERNAH DISENTUH: bank soal, tabel norma, rumus profil, dan akun
 * HRD. Semuanya hasil impor dari dokumen psikolog; menghapusnya berarti harus
 * mengimpor ulang seluruh berkas di prisma/data/ sebelum aplikasi bisa dipakai.
 */

function punya(nama: string): boolean {
  return process.argv.includes(`--${nama}`);
}

async function hitung() {
  const [
    lamaran,
    lampiran,
    kandidat,
    sesi,
    pengerjaan,
    jawaban,
    hasil,
    skor,
    tinjauan,
    tautan,
    penarikan,
  ] = await prisma.$transaction([
    prisma.application.count(),
    prisma.applicationAttachment.count(),
    prisma.candidate.count(),
    prisma.testSession.count(),
    prisma.testAttempt.count(),
    prisma.rawResponse.count(),
    prisma.testResult.count(),
    prisma.testResultScore.count(),
    prisma.reviewLog.count(),
    prisma.screeningSubmission.count(),
    prisma.mailSyncState.count(),
  ]);

  return {
    lamaran, lampiran, kandidat, sesi, pengerjaan, jawaban, hasil, skor, tinjauan, tautan, penarikan,
  };
}

async function main() {
  const sungguhan = punya('hapus');
  const sisakanPenarikan = punya('sisakan-penarikan');

  const sebelum = await hitung();

  console.log('\nIsi database saat ini:\n');
  const baris: Array<[string, number]> = [
    ['Lamaran masuk', sebelum.lamaran],
    ['  keterangan lampiran', sebelum.lampiran],
    ['Kandidat', sebelum.kandidat],
    ['Sesi test', sebelum.sesi],
    ['  pengerjaan', sebelum.pengerjaan],
    ['  jawaban mentah', sebelum.jawaban],
    ['  hasil test', sebelum.hasil],
    ['  rincian skor', sebelum.skor],
    ['Jejak tinjauan HRD', sebelum.tinjauan],
    ['Tautan form screening', sebelum.tautan],
    ['Posisi penarikan email', sebelum.penarikan],
  ];
  for (const [nama, jumlah] of baris) {
    console.log(`  ${nama.padEnd(24)} ${String(jumlah).padStart(6)}`);
  }

  // Bank soal & norma sengaja ditampilkan juga: supaya terlihat jelas bahwa
  // angka-angka itu TIDAK ikut berubah setelah penghapusan.
  const [soal, norma, akun] = await prisma.$transaction([
    prisma.testItem.count(),
    prisma.normTable.count(),
    prisma.hrdUser.count(),
  ]);
  console.log('\nTidak ikut dihapus:\n');
  console.log(`  ${'Bank soal'.padEnd(24)} ${String(soal).padStart(6)}`);
  console.log(`  ${'Tabel norma'.padEnd(24)} ${String(norma).padStart(6)}`);
  console.log(`  ${'Akun HRD'.padEnd(24)} ${String(akun).padStart(6)}`);

  const total =
    sebelum.lamaran + sebelum.kandidat + sebelum.sesi + sebelum.tinjauan + sebelum.tautan;

  if (!sungguhan) {
    console.log(
      '\nIni baru perhitungan — belum ada yang dihapus.\n' +
        'Kalau angkanya sudah sesuai, jalankan:\n\n' +
        '  npm run reset:data -- --hapus\n',
    );
    return;
  }

  if (total === 0 && sebelum.penarikan === 0) {
    console.log('\nTidak ada yang perlu dihapus.\n');
    return;
  }

  console.log(
    '\nPenghapusan ini permanen dan tidak bisa dibatalkan.\n' +
      'Ketik HAPUS (huruf besar) untuk melanjutkan, atau Enter untuk batal.',
  );
  const rl = createInterface({ input: stdin, output: stdout });
  const jawab = (await rl.question('> ')).trim();
  rl.close();

  if (jawab !== 'HAPUS') {
    console.log('\nDibatalkan. Tidak ada yang berubah.\n');
    return;
  }

  // Urutannya penting walau sebagian besar relasi sudah ber-cascade:
  //  - review_logs dihapus lebih dulu karena barisnya bisa menunjuk ke hasil
  //    ATAU ke sesi, dan sebagian tidak menunjuk ke mana-mana lagi;
  //  - applications sebelum test_sessions supaya tidak sempat ter-SetNull;
  //  - candidates paling akhir, karena menghapusnya lebih dulu hanya membuat
  //    sesinya kehilangan pemilik, bukan ikut terhapus.
  const hasilHapus = await prisma.$transaction(async (tx) => {
    const tinjauan = await tx.reviewLog.deleteMany({});
    // Tautan screening SEBELUM lamaran. Relasinya `onDelete: SetNull`, bukan
    // cascade — menghapus lamaran lebih dulu hanya memutus penunjuknya, dan
    // tautannya tertinggal sebagai baris yatim yang MASIH BISA DIBUKA orang.
    // SetNull-nya sendiri benar dan jangan diubah: pada pemakaian sehari-hari,
    // persetujuan yang sudah ditandatangani kandidat tidak boleh ikut lenyap
    // hanya karena lamarannya dirapikan.
    const tautan = await tx.screeningSubmission.deleteMany({});
    const lamaran = await tx.application.deleteMany({});
    const sesi = await tx.testSession.deleteMany({});
    const kandidat = await tx.candidate.deleteMany({});
    const penarikan = sisakanPenarikan
      ? { count: 0 }
      : await tx.mailSyncState.deleteMany({});
    return { tinjauan, tautan, lamaran, sesi, kandidat, penarikan };
  });

  console.log('\nSelesai. Yang dihapus:\n');
  console.log(`  ${'Jejak tinjauan HRD'.padEnd(24)} ${String(hasilHapus.tinjauan.count).padStart(6)}`);
  console.log(`  ${'Tautan form screening'.padEnd(24)} ${String(hasilHapus.tautan.count).padStart(6)}`);
  console.log(`  ${'Lamaran masuk'.padEnd(24)} ${String(hasilHapus.lamaran.count).padStart(6)}`);
  console.log(`  ${'Sesi test'.padEnd(24)} ${String(hasilHapus.sesi.count).padStart(6)}`);
  console.log(`  ${'Kandidat'.padEnd(24)} ${String(hasilHapus.kandidat.count).padStart(6)}`);
  console.log(
    `  ${'Posisi penarikan email'.padEnd(24)} ${String(hasilHapus.penarikan.count).padStart(6)}`,
  );

  const sesudah = await hitung();
  const sisa =
    sesudah.lamaran +
    sesudah.lampiran +
    sesudah.kandidat +
    sesudah.sesi +
    sesudah.pengerjaan +
    sesudah.jawaban +
    sesudah.hasil +
    sesudah.skor +
    sesudah.tinjauan +
    sesudah.tautan;

  if (sisa > 0) {
    console.log(
      `\nPERHATIAN: masih tersisa ${sisa} baris yang seharusnya ikut terhapus.\n` +
        'Jalankan skrip ini sekali lagi tanpa --hapus untuk melihat rinciannya.\n',
    );
    process.exitCode = 1;
    return;
  }

  console.log('\nHalaman Kandidat dan Lamaran masuk sekarang kosong.');
  if (sisakanPenarikan) {
    console.log(
      'Posisi penarikan email dipertahankan: email yang pernah ditarik TIDAK\n' +
        'akan muncul lagi walau lamarannya sudah dihapus.\n',
    );
  } else {
    console.log(
      'Posisi penarikan email ikut direset, jadi penarikan berikutnya mulai dari\n' +
        'awal — dibatasi IMAP_SEJAK di .env. Periksa dulu dengan `npm run cek:mail`\n' +
        'kalau ingin tahu berapa email yang akan masuk.\n',
    );
  }
}

main()
  .catch((e) => {
    console.error(`\n${e instanceof Error ? e.message : e}\n`);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
