/**
 * Menyalakan atau mematikan satu definisi test.
 *
 *   npm run tes:aktif -- --kode KRAEPELIN               # versi tertinggi
 *   npm run tes:aktif -- --kode KRAEPELIN --versi 1 --matikan
 *   npm run tes:aktif                                   # lihat daftarnya saja
 *
 * Hanya SATU versi per kode yang boleh aktif: createTestSession() mencari
 * definisi berdasarkan kode saja, jadi dua versi aktif membuat versi mana yang
 * terkirim ke kandidat jadi untung-untungan.
 *
 * Kenapa lewat terminal, bukan tombol di halaman Test & norma: halaman itu
 * sengaja hanya membaca — mengubah isi test dilakukan lewat berkas data lalu
 * importer, bukan lewat layar. Menyalakan modul test juga bukan pekerjaan HRD
 * sehari-hari; ia dilakukan sekali saat modulnya siap dipakai.
 *
 * Yang dilakukan `isActive` bukan sekadar menyembunyikan tombol:
 *   - daftar pembuatan link menyaring test yang tidak aktif, DAN
 *   - createTestSession() menolak kode test yang tidak aktif
 * jadi test yang dimatikan benar-benar tidak bisa dikirim ke kandidat, termasuk
 * lewat API langsung.
 *
 * Test yang sudah pernah dikerjakan TIDAK ikut hilang kalau dimatikan. Hasil
 * lamanya tetap tersimpan dan tetap bisa dibuka — yang berhenti hanya
 * pengirimannya ke kandidat baru.
 */

import { PrismaClient } from '@prisma/client';
import { hasScoringEngine } from '../src/lib/scoring/registry';

const prisma = new PrismaClient();

function argumen(nama: string): string | null {
  const i = process.argv.indexOf(`--${nama}`);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : null;
}

async function main() {
  const kode = argumen('kode')?.toUpperCase() ?? null;
  const matikan = process.argv.includes('--matikan');
  // Tanpa --versi, yang diambil versi tertinggi. Argumen ini perlu untuk
  // mematikan versi lama saat satu kode punya beberapa versi.
  const versi = argumen('versi') ? Number(argumen('versi')) : null;
  if (versi !== null && !Number.isInteger(versi)) {
    throw new Error('--versi harus berupa angka, mis. --versi 1');
  }

  if (!kode) {
    const semua = await prisma.testDefinition.findMany({
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
      include: { _count: { select: { items: true, attempts: true } } },
    });

    console.log('Definisi test yang ada:\n');
    for (const t of semua) {
      const engine = hasScoringEngine(t.scoringMethod, t.formulaVersion) ? 'ada' : 'BELUM ADA';
      console.log(
        `  ${t.code.padEnd(12)} v${t.version}  ${(t.isActive ? 'aktif' : 'MATI').padEnd(6)}` +
          `  ${String(t._count.items).padStart(3)} soal  ${String(t._count.attempts).padStart(3)} dikerjakan  engine: ${engine}`,
      );
    }
    console.log(
      '\nUntuk mengubah: npm run tes:aktif -- --kode KRAEPELIN [--versi 2] [--matikan]' +
        '\nTanpa --versi, yang diambil versi tertinggi.' +
        '\nHanya satu versi per kode yang boleh aktif pada satu waktu.',
    );
    return;
  }

  const def = await prisma.testDefinition.findFirst({
    where: { code: kode, ...(versi !== null ? { version: versi } : {}) },
    orderBy: { version: 'desc' },
    include: { _count: { select: { items: true } } },
  });
  if (!def) {
    throw new Error(
      `Test dengan kode ${kode}${versi !== null ? ` versi ${versi}` : ''} tidak ditemukan.`,
    );
  }

  if (def.isActive === !matikan) {
    console.log(`${def.code} v${def.version} memang sudah ${matikan ? 'mati' : 'aktif'}.`);
    return;
  }

  /**
   * Menyalakan test yang bank soalnya kosong atau engine-nya belum ada berarti
   * mengirim kandidat ke halaman yang tidak bisa dikerjakan — dan sesinya tidak
   * akan pernah bisa selesai karena ada test yang tidak mungkin dituntaskan.
   * Ditolak di sini, bukan diserahkan supaya ketahuan belakangan.
   */
  if (!matikan) {
    const masalah: string[] = [];
    if (def._count.items === 0) masalah.push('bank soalnya masih kosong');

    /**
     * Hanya SATU versi per kode yang boleh aktif. createTestSession() mencari
     * definisi berdasarkan kode saja, jadi dua versi aktif membuat versi mana
     * yang terkirim ke kandidat jadi untung-untungan — dan tidak ada error yang
     * memberi tahu, cuma sebagian kandidat mengerjakan test yang berbeda.
     */
    const versiLain = await prisma.testDefinition.findMany({
      where: { code: def.code, isActive: true, id: { not: def.id } },
      select: { version: true },
    });
    if (versiLain.length > 0) {
      masalah.push(
        `versi ${versiLain.map((v) => `v${v.version}`).join(', ')} masih aktif — matikan dulu, ` +
          `mis: npm run tes:aktif -- --kode ${def.code} --versi ${versiLain[0].version} --matikan`,
      );
    }

    if (!hasScoringEngine(def.scoringMethod, def.formulaVersion)) {
      masalah.push(`belum ada engine scoring untuk ${def.scoringMethod} ${def.formulaVersion}`);
    }
    if (masalah.length > 0) {
      throw new Error(
        `${def.code} v${def.version} belum siap dinyalakan: ${masalah.join(', ')}.\n` +
          'Kandidat yang terlanjur dikirimi test ini akan tersangkut di sesi yang tidak bisa ' +
          'diselesaikan.',
      );
    }
  }

  await prisma.testDefinition.update({
    where: { id: def.id },
    data: { isActive: !matikan },
  });

  console.log(
    `${def.code} v${def.version} sekarang ${matikan ? 'DIMATIKAN' : 'AKTIF'}.` +
      (matikan
        ? ' Tidak akan muncul lagi di pembuatan link; hasil lama tetap tersimpan.'
        : ' Sudah bisa dipilih saat membuat link kandidat.'),
  );
}

main()
  .catch((e) => {
    console.error(`\n${e instanceof Error ? e.message : e}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
