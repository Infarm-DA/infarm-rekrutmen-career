import { pastikanSasaran } from './_sasaran';
// Pengaman produksi (23 Oktober 2026) — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: process.argv.includes('--kode') });
/**
 * Menyalakan atau mematikan satu definisi test.
 *
 *   npm run tes:aktif -- --kode KRAEPELIN_KOTAK
 *   npm run tes:aktif -- --kode KRAEPELIN --matikan
 *   npm run tes:aktif                            # lihat daftarnya saja
 *
 * Sejak Tahap H4 (25 Oktober 2026) yang sama bisa dikerjakan admin lewat
 * saklar di Psikotes → Tes. Keduanya memakai `ubahAktifTes()`
 * (`src/lib/tes-aktif-simpan.ts`) dengan aturan `src/lib/tes-aktif.ts`, jadi
 * tidak pernah berbeda pendapat — dan yang dari terminal ikut tercatat di
 * `catatan_pengaturan` sebagai "lewat terminal".
 *
 * Dua test aktif dengan NAMA layar yang sama ditolak. Kraepelin punya dua
 * bentuk dengan kode berbeda tapi nama sama; kalau keduanya menyala, HRD
 * melihat dua baris yang kelihatan persis sama dan tidak ada cara
 * membedakannya.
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

import { prisma } from '../src/lib/prisma';
import { hasScoringEngine } from '../src/lib/scoring/registry';
import { ubahAktifTes } from '../src/lib/tes-aktif-simpan';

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

  const hasil = await ubahAktifTes(kode, !matikan, null);
  if (!hasil.berubah) {
    console.log(`${hasil.kode} v${hasil.versi} memang sudah ${matikan ? 'mati' : 'aktif'}.`);
    return;
  }
  console.log(
    `${hasil.kode} v${hasil.versi} sekarang ${matikan ? 'DIMATIKAN' : 'AKTIF'}.` +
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
