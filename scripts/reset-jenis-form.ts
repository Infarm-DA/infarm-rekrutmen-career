import { pastikanSasaran } from './_sasaran';
// Pengaman produksi (23 Oktober 2026) — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: true, produksiDilarang: true });
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { prisma } from '../src/lib/prisma';

/**
 * Mengosongkan daftar JENIS form screening (`screening_form_types`).
 *
 *   npm run reset:jenis-form               -> hanya menghitung, TIDAK menghapus
 *   npm run reset:jenis-form -- --hapus    -> benar-benar menghapus
 *   npm run reset:jenis-form -- --pulihkan -> mengembalikan tiga jenis bawaan
 *
 * ADA KARENA layar tidak bisa melakukannya. `hapusJenisForm()` menolak baris
 * yang `bawaan = true` — tiga jenis yang ikut terpasang saat migrasi. Alasannya
 * waktu itu: pustaka jenis yang bisa dikosongkan sampai habis membuat form
 * pertama tidak bisa dibuat sama sekali. Itu ternyata keliru — layar form sudah
 * menangani daftar kosong dengan mengajak menambah jenis lebih dulu.
 *
 * Yang tersisa dari ketiga baris itu cuma satu hal: NAMANYA BUKAN PILIHAN HRD.
 * "Screening awal", "Pertanyaan lanjutan", "Pertanyaan kompetensi" beserta
 * keterangannya disusun saat membangun aplikasi, bukan diambil dari dokumen
 * siapa pun — dan begitu HRD memakai kata yang berbeda, dua kosakata untuk satu
 * hal hidup berdampingan tanpa ada yang menyadarinya.
 *
 * MENGHAPUS JENIS TIDAK MENGHAPUS FORM. Relasinya `onDelete: Restrict`, jadi
 * jenis yang masih dipakai form JUSTRU tidak bisa dihapus — dan skrip ini
 * menyebutkan namanya, bukan memaksa.
 */

function punya(nama: string): boolean {
  return process.argv.includes(`--${nama}`);
}

/**
 * Tiga jenis yang dipasang migrasi `20260824090000_jenis_form_jadi_tabel`.
 *
 * Ditulis ulang di sini supaya `--pulihkan` bisa mengembalikannya tanpa
 * menjalankan ulang migrasi — menjalankan ulang migrasi bukan pilihan, ia akan
 * mencoba membuat tabelnya lagi.
 */
const BAWAAN = [
  {
    id: 'jft_screening_awal',
    nama: 'Screening awal',
    slug: 'screening awal',
    keterangan: 'Pertanyaan pembuka yang ditanyakan ke hampir semua pelamar.',
    urut: 1,
  },
  {
    id: 'jft_lanjutan',
    nama: 'Pertanyaan lanjutan',
    slug: 'pertanyaan lanjutan',
    keterangan:
      'Kesediaan & ekspektasi: tanggal bisa bergabung, gaji yang diharapkan, kesediaan ditempatkan di luar kota.',
    urut: 2,
  },
  {
    id: 'jft_kompetensi',
    nama: 'Pertanyaan kompetensi',
    slug: 'pertanyaan kompetensi',
    keterangan:
      'Pertanyaan yang menunjukkan kemampuan, biasanya berbeda tiap posisi. Boleh meminta tautan portofolio.',
    urut: 3,
  },
];

async function main() {
  const sungguhan = punya('hapus');
  const pulihkan = punya('pulihkan');

  if (pulihkan) {
    for (const b of BAWAAN) {
      await prisma.jenisFormScreening.upsert({
        where: { id: b.id },
        update: {},
        create: { ...b, bawaan: true },
      });
    }
    console.log(`\n${BAWAAN.length} jenis bawaan dipulihkan.\n`);
    return;
  }

  const jenis = await prisma.jenisFormScreening.findMany({
    orderBy: [{ urut: 'asc' }, { nama: 'asc' }],
    select: {
      id: true,
      nama: true,
      bawaan: true,
      _count: { select: { forms: true } },
    },
  });

  if (jenis.length === 0) {
    console.log('\nDaftar jenis form sudah kosong.\n');
    return;
  }

  console.log(`\n${jenis.length} jenis form:\n`);
  for (const j of jenis) {
    const asal = j.bawaan ? 'bawaan aplikasi' : 'ditambah HRD';
    const pakai = j._count.forms === 0 ? 'belum dipakai' : `dipakai ${j._count.forms} form`;
    console.log(`  ${j.nama.padEnd(28)} ${asal.padEnd(16)} ${pakai}`);
  }

  const terpakai = jenis.filter((j) => j._count.forms > 0);
  const bisa = jenis.filter((j) => j._count.forms === 0);

  if (terpakai.length > 0) {
    console.log(
      `\nTIDAK ikut dihapus — masih dipakai form:\n` +
        terpakai.map((j) => `  ${j.nama} (${j._count.forms} form)`).join('\n') +
        '\n\nPindahkan form itu ke jenis lain lebih dulu lewat halaman Dokumen & Form.',
    );
  }

  if (bisa.length === 0) {
    console.log('\nTidak ada yang bisa dihapus.\n');
    return;
  }

  if (!sungguhan) {
    console.log(
      `\nIni baru perhitungan — belum ada yang dihapus. ${bisa.length} jenis siap dibuang.\n` +
        'Kalau sudah sesuai, jalankan:\n\n' +
        '  npm run reset:jenis-form -- --hapus\n\n' +
        'Kalau nanti ingin mengembalikan yang bawaan:\n\n' +
        '  npm run reset:jenis-form -- --pulihkan\n',
    );
    return;
  }

  console.log(
    `\n${bisa.length} jenis akan dihapus. Sesudahnya, form baru tidak bisa dibuat sampai\n` +
      'ada jenis yang ditambahkan lewat halaman Dokumen & Form.\n' +
      'Ketik HAPUS (huruf besar) untuk melanjutkan, atau Enter untuk batal.',
  );
  const rl = createInterface({ input: stdin, output: stdout });
  const jawab = (await rl.question('> ')).trim();
  rl.close();

  if (jawab !== 'HAPUS') {
    console.log('\nDibatalkan. Tidak ada yang berubah.\n');
    return;
  }

  const hasil = await prisma.jenisFormScreening.deleteMany({
    where: { id: { in: bisa.map((j) => j.id) } },
  });

  console.log(`\n${hasil.count} jenis form dihapus.`);
  console.log(
    'Halaman Dokumen & Form sekarang meminta jenis ditambahkan dulu sebelum form pertama dibuat.\n',
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
