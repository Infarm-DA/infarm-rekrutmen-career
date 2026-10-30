/**
 * BACA SAJA: isi staging untuk katalog screenshot — angka tab & chip dari layar,
 * dan ringkasan data dari database staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/survei.ts
 */
import { BASE, buka, masuk, mulai, selesai } from './_bersama';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await mulai();
  const ctx = await masuk('admin');
  const page = await ctx.newPage();
  const TAB = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'TES_TEKNIS', 'INTERVIEW', 'HASIL_INTERVIEW', 'OFFERING', 'BERGABUNG', 'CADANGAN', 'MENGUNDURKAN_DIRI', 'TIDAK_LOLOS'];
  await buka(page, '/hrd/lamaran');
  const bilah = await page.getByRole('tab').allInnerTexts();
  console.log('TAB:', bilah.map((t) => t.replace(/\s+/g, ' ')).join(' | '));
  for (const t of ['LOLOS_CV', 'PSIKOTES', 'TIDAK_LOLOS']) {
    await buka(page, `/hrd/lamaran?tab=${t}`);
    const chip = await page.locator('a[href*="keadaan="], a[href*="alasan="]').allInnerTexts();
    console.log(`CHIP ${t}:`, chip.map((c) => c.replace(/\s+/g, ' ')).join(' | '));
    const posisi = await page.locator('select').first().locator('option').allInnerTexts();
    if (t === 'LOLOS_CV') console.log('POSISI:', posisi.join(' | '));
  }
  void TAB;
  void BASE;

  const sesi = await prisma.testSession.groupBy({ by: ['status', 'simulasi'], _count: true });
  console.log('SESI:', JSON.stringify(sesi.map((s) => [s.status, s.simulasi, s._count])));
  const hasil = await prisma.testResult.findMany({
    select: { id: true, status: true, testAttempt: { select: { testDefinition: { select: { code: true } }, testSession: { select: { id: true, simulasi: true } } } } },
  });
  const per: Record<string, number> = {};
  for (const h of hasil) if (!h.testAttempt.testSession.simulasi) per[`${h.testAttempt.testDefinition.code}:${h.status}`] = (per[`${h.testAttempt.testDefinition.code}:${h.status}`] ?? 0) + 1;
  console.log('HASIL:', JSON.stringify(per));
  console.log('TAUTAN /u:', await prisma.resultLink.count(), 'dicabut:', await prisma.resultLink.count({ where: { revokedAt: { not: null } } }));
  console.log('PENILAIAN:', await prisma.penilaianInterview.count().catch(() => 'n/a'));
  console.log('SURAT GAGAL:', await prisma.mailDelivery.count({ where: { status: 'GAGAL' } }));
  const tautan = await prisma.screeningSubmission.groupBy({ by: ['jenis', 'status'], _count: true });
  console.log('TAUTAN /s:', JSON.stringify(tautan.map((t) => [t.jenis, t.status, t._count])));
  const low = await prisma.position.findMany({ select: { name: true, isActive: true, modePrescreening: true } });
  console.log('LOWONGAN:', low.length, JSON.stringify(low.slice(0, 40).map((l) => `${l.name}${l.isActive ? '' : ' (TUTUP)'} [${l.modePrescreening}]`)));
  console.log('DEPARTEMEN:', await prisma.departemen.count());
  console.log('TES AKTIF:', JSON.stringify(await prisma.testDefinition.findMany({ select: { code: true, isActive: true } })));
  console.log('DOKUMEN:', JSON.stringify(await prisma.screeningForm.groupBy({ by: ['peran'], _count: true })));
  console.log('SoW:', await prisma.agreementDoc.count());
  console.log('TEMPLATE KIRIMAN:', JSON.stringify(await prisma.templateKiriman.groupBy({ by: ['jenis', 'saluran'], _count: true })));
  console.log('TEMPLATE WA:', await prisma.templateWa.count());
  console.log('PENGGUNA:', JSON.stringify(await prisma.hrdUser.findMany({ select: { email: true, role: true, isActive: true } })));
  await page.close();
  await selesai();
  await prisma.$disconnect();
}
main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
