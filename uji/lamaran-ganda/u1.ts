/**
 * U1 (27 Nov 2026) — STAGING, MENULIS satu lamaran uji: orang yang sama dengan S6 (samaran-27)
 * di posisi yang SAMA (Staff Contoh Sales). S6 sudah memegang link → link kedua harus DITOLAK.
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/u1.ts
 * Dibuang bersama data lain oleh `siapkan.ts --hapus` (awalan "UJI-GANDA —").
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
import { riwayatDiterima } from '../../src/lib/riwayat-tahap';

async function main() {
  await pastikanStaging();
  const sekarang = Date.now();
  const pada = new Date(sekarang - 30 * 60_000);
  const a = await prisma.application.create({
    data: {
      source: 'MANUAL',
      externalId: `uji-ganda:S9:${sekarang}`,
      applicantName: 'UJI-GANDA — U1 Kembar',
      applicantEmail: 'samaran-27@contoh.test',
      receivedAt: pada,
      positionId: 'cmwohjpk6000qki5saudq6ref',
      status: 'LOLOS_CV',
      riwayat: riwayatDiterima({ terjadiPada: pada, olehId: null }),
    },
  });
  await prisma.riwayatTahap.create({
    data: { applicationId: a.id, tahapAsal: 'BELUM_SCREENING', tahapTujuan: 'PSIKOTES', keadaan: 'lolos_cv', terjadiPada: new Date(sekarang - 20 * 60_000), sumber: 'aksi' },
  });
  console.log(`ID ${a.id}`);
}
main().finally(() => prisma.$disconnect());
