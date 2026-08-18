/**
 * Menyalakan atau mematikan satu definisi test.
 *
 *   npm run tes:aktif -- --kode KRAEPELIN_KOTAK
 *   npm run tes:aktif -- --kode KRAEPELIN --matikan
 *   npm run tes:aktif                            # lihat daftarnya saja
 *
 * Dua test aktif dengan NAMA layar yang sama ditolak. Kraepelin punya dua
 * bentuk dengan kode berbeda tapi nama sama; kalau keduanya menyala, HRD
 * melihat dua baris yang kelihatan persis sama dan tidak ada cara
 * membedakannya.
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

  if (!kode) {
    const semua = await prisma.testDefinition.findMany({
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
      include: { _count: { select: { items: true, attempts: true } } },
    });

    console.log('Definisi test yang ada:\n');
    for (const t of semua) {
      const engine = hasScoringEngine(t.scoringMethod, t.formulaVersion) ? 'ada' : 'BELUM ADA';
      console.log(
        `  ${t.code.padEnd(16)} v${t.version}  ${(t.isActive ? 'aktif' : 'MATI').padEnd(6)}` +
          `  ${String(t._count.items).padStart(3)} soal  ${String(t._count.attempts).padStart(3)} dikerjakan  engine: ${engine}`,
      );
    }
    console.log(
      '\nUntuk mengubah: npm run tes:aktif -- --kode KRAEPELIN_KOTAK [--matikan]' +
        '\nDua test aktif dengan nama layar yang sama akan ditolak.',
    );
    return;
  }

  const def = await prisma.testDefinition.findFirst({
    where: { code: kode },
    orderBy: { version: 'desc' },
    include: { _count: { select: { items: true } } },
  });
  if (!def) throw new Error(`Test dengan kode ${kode} tidak ditemukan.`);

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
     * Dua test aktif dengan NAMA yang sama tidak boleh terjadi.
     *
     * Kraepelin punya dua bentuk (kolom & kotak) dengan kode berbeda tapi nama
     * layar yang sama, karena bagi HRD memang cuma ada satu "Tes Kraepelin".
     * Kalau keduanya menyala, daftar pembuatan link menampilkan dua baris yang
     * kelihatan persis sama — dan tidak ada cara membedakannya dari layar.
     * Cepat atau lambat ada kandidat yang dikirimi test yang salah.
     */
    const namaKembar = await prisma.testDefinition.findMany({
      where: { name: def.name, isActive: true, id: { not: def.id } },
      select: { code: true },
    });
    if (namaKembar.length > 0) {
      masalah.push(
        `sudah ada test aktif dengan nama "${def.name}" (kode ${namaKembar
          .map((t) => t.code)
          .join(', ')}) — matikan dulu: npm run tes:aktif -- --kode ${namaKembar[0].code} --matikan`,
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
