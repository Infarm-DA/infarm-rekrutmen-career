/**
 * Lamaran ganda & hasil psikotes lama (27 November 2026) — BACA SAJA, STAGING.
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/lihat.ts
 * Mencari sesi bertes yang SELESAI berhasil dihitung (bahan "pakai hasil lama") dan paket
 * tiap lowongan contoh. Tidak menulis apa pun.
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await pastikanStaging();
  const sesi = await prisma.testSession.findMany({
    where: { simulasi: false, lamaranPemilik: { isNot: null }, attempts: { some: {} } },
    select: {
      id: true,
      status: true,
      lamaranPemilik: { select: { id: true, applicantName: true, applicantEmail: true, status: true, position: { select: { name: true } } } },
      attempts: { select: { status: true, testDefinition: { select: { code: true } }, result: { select: { status: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 300,
  });
  const lengkap = sesi.filter((s) => s.attempts.every((a) => a.result?.status === 'CALCULATED'));
  console.log(`sesi dengan semua hasil CALCULATED: ${lengkap.length}`);
  for (const s of lengkap.slice(0, 15)) {
    console.log(
      `${s.id} · ${s.lamaranPemilik?.applicantName} <${s.lamaranPemilik?.applicantEmail}> · ${s.lamaranPemilik?.position?.name} · ${s.lamaranPemilik?.status} · ${s.attempts.map((a) => a.testDefinition.code).join(',')}`,
    );
  }
  const low = await prisma.position.findMany({
    where: { isActive: true },
    select: { id: true, name: true, tests: { select: { testCode: true }, orderBy: { sequence: 'asc' } } },
    orderBy: { name: 'asc' },
  });
  console.log('\nlowongan aktif:');
  for (const l of low) console.log(`${l.id} · ${l.name} · ${l.tests.map((t) => t.testCode).join(',') || '(tanpa psikotes)'}`);
}

main().finally(() => prisma.$disconnect());
