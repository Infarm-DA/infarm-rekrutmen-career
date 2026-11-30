/**
 * Membetulkan dua temuan `cek:konsistensi` di data "Panduan —" STAGING (30 November 2026, keputusan
 * pemilik). Keduanya bekas tulisan langsung skrip panduan 25 Nov, bukan perilaku aplikasi.
 *
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/beres/betulkan-panduan.ts            uji kering
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/beres/betulkan-panduan.ts --tulis    tulis
 *
 * 1. "Panduan — Fitri Handayani": keputusan "lolos psikotes" (hiringDecision INTERVIEW, alur lama →
 *    tab Tes teknis) ditulis langsung ke sesi tanpa baris riwayat. Ditambah SATU baris riwayat
 *    `diputuskan` PSIKOTES → TES_TEKNIS, bentuk yang sama dengan yang ditulis aplikasi. Tab tidak berubah.
 * 2. "Panduan — Maya Anggraini": masa berlaku sesinya dipendekkan ke 26 Nov, tautan tes teknis
 *    bersesinya tertinggal di 2 Des. Disamakan dengan sesinya (satu masa berlaku, 9i butir 3).
 *    Keadaan barisnya tetap "Kedaluwarsa".
 */
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';
import { writeFileSync } from 'node:fs';

const TULIS = process.argv.includes('--tulis');

(async () => {
  await pastikanPenanda(prisma);
  const catat: Record<string, unknown> = { ref: /postgres\.([a-z0-9]+)/.exec(process.env.DATABASE_URL ?? '')?.[1], tulis: TULIS };

  const fitri = await prisma.application.findFirstOrThrow({
    where: { applicantName: 'Panduan — Fitri Handayani' },
    select: { id: true, testSession: { select: { id: true, alur: true, hiringDecision: true } } },
  });
  const terakhir = await prisma.riwayatTahap.findFirst({
    where: { applicationId: fitri.id, sumber: 'aksi' },
    orderBy: [{ dicatatPada: 'desc' }, { terjadiPada: 'desc' }],
    select: { keadaan: true, tahapTujuan: true, terjadiPada: true },
  });
  const sudahAda = await prisma.riwayatTahap.count({ where: { applicationId: fitri.id, keadaan: 'diputuskan', tahapTujuan: 'TES_TEKNIS' } });
  catat.fitri = { lamaran: fitri.id, sesi: fitri.testSession, riwayatTerakhirSebelum: terakhir, barisDitambah: sudahAda ? 'sudah ada — dilewati' : { keadaan: 'diputuskan', tahapAsal: 'PSIKOTES', tahapTujuan: 'TES_TEKNIS', sumber: 'aksi', olehId: null } };
  if (fitri.testSession?.alur !== null || fitri.testSession?.hiringDecision !== 'INTERVIEW') throw new Error('Keadaan Fitri tidak seperti yang diperiksa — berhenti.');

  const maya = await prisma.application.findFirstOrThrow({
    where: { applicantName: 'Panduan — Maya Anggraini' },
    select: { id: true, testSession: { select: { id: true, expiresAt: true } } },
  });
  const tautan = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: maya.id, jenis: 'UJIAN', testSessionId: maya.testSession!.id },
    select: { id: true, expiresAt: true },
  });
  catat.maya = { lamaran: maya.id, sesi: maya.testSession!.id, tautan: tautan.id, expiresAtSebelum: tautan.expiresAt, expiresAtSesudah: maya.testSession!.expiresAt };

  if (TULIS) {
    await prisma.$transaction(async (tx) => {
      if (!sudahAda) {
        await tx.riwayatTahap.create({
          data: { applicationId: fitri.id, keadaan: 'diputuskan', tahapAsal: 'PSIKOTES', tahapTujuan: 'TES_TEKNIS', sumber: 'aksi', terjadiPada: new Date() },
        });
      }
      await tx.screeningSubmission.update({ where: { id: tautan.id }, data: { expiresAt: maya.testSession!.expiresAt } });
    });
  }
  console.log(JSON.stringify(catat, null, 2));
  const keluar = process.argv.find((a) => a.startsWith('--keluaran='))?.slice(11);
  if (keluar) writeFileSync(keluar, JSON.stringify(catat, null, 2));
  await prisma.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
