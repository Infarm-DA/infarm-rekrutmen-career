/**
 * Data tambahan katalog screenshot — STAGING SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/isi-data-tambahan.ts
 *
 * "Hitung ulang" (admin, route yang sama dengan layar) atas hasil PAPI kandidat
 * psi-siap-ditinjau-lengkap memakai versi norma PAPI yang TIDAK berlaku. Akibatnya
 * — persis alur sungguhan — hasil itu dihitung dengan norma lama (→ "Bandingkan
 * dengan versi terbaru") dan salinan beku yang sudah dikirim ke user berbeda dari
 * hasil sekarang (→ dua kolom "Dilihat user" vs "Sekarang").
 */
import { BASE, catatData, masuk, mulai, selesai } from './_bersama';
import { readFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';

async function main() {
  await mulai();
  const ctx = await masuk('admin');
  const data = JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8'));
  const sesi = data.kandidat['psi-siap-ditinjau-lengkap']?.sessionId as string | undefined;
  if (!sesi) throw new Error('psi-siap-ditinjau-lengkap belum punya sesi');
  const hasil = await prisma.testResult.findFirstOrThrow({
    where: { testAttempt: { testSessionId: sesi, testDefinition: { code: 'PAPI' } } },
    select: { id: true, normTableId: true },
  });
  const lama = await prisma.normTable.findFirstOrThrow({
    where: { testDefinition: { code: 'PAPI' }, isActive: false },
    orderBy: { version: 'desc' },
    select: { id: true, version: true },
  });
  if (hasil.normTableId === lama.id) {
    console.log('sudah memakai norma lama — tidak ada yang diubah');
  } else {
    const r = await ctx.request.post(`${BASE}/api/hrd/results/${hasil.id}/recalculate`, {
      data: { normTableId: lama.id, alasan: 'Contoh SS: dokumentasi tampilan hasil dengan norma versi lama.' },
      timeout: 120_000,
    });
    console.log('hitung ulang', r.status(), (await r.text()).slice(0, 200));
    catatData('hasil PAPI dihitung ulang dengan norma lama', { resultId: hasil.id, normaVersi: lama.version });
  }
  await selesai();
  await prisma.$disconnect();
}
main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
