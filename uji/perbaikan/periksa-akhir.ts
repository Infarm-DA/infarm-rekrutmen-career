/**
 * Pengaman SESUDAH pembersihan (perbaikan 26 Oktober 2026), ke STAGING:
 * snapshot psikotes & data user sama dengan sebelum uji, dan tidak ada lagi
 * baris berawalan uji.
 *
 *   UJI_AWALAN="UJI-PB —" UJI_EMAIL="uji-pb." npx tsx uji/perbaikan/periksa-akhir.ts
 */
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { prisma } from '../bantu/db';
import { AWALAN, EMAIL_UJI, ambilSnapshot } from '../f1f2/snapshot';

async function main() {
  const awal = JSON.parse(readFileSync(process.env.UJI_AWAL_BERKAS ?? 'uji/hasil/f1f2-awal.json', 'utf8')) as { mulai: string; snapshot: unknown };
  const sekarang = await ambilSnapshot();
  const sama = isDeepStrictEqual(sekarang, awal.snapshot);
  console.log(`snapshot sebelum (${awal.mulai}) = sesudah: ${sama ? 'SAMA' : 'BERBEDA'}`);
  if (!sama) console.log(JSON.stringify({ awal: awal.snapshot, sekarang }, null, 2));

  const sisa = {
    lamaran: await prisma.application.count({ where: { applicantName: { startsWith: AWALAN } } }),
    lowongan: await prisma.position.count({ where: { posisi: { startsWith: AWALAN } } }),
    kandidat: await prisma.candidate.count({ where: { email: { startsWith: EMAIL_UJI } } }),
    sesi: await prisma.testSession.count({ where: { invitedEmail: { startsWith: EMAIL_UJI } } }),
  };
  console.log(`sisa data berawalan "${AWALAN}" / "${EMAIL_UJI}":`, JSON.stringify(sisa));
  const bersih = Object.values(sisa).every((n) => n === 0);
  await prisma.$disconnect();
  process.exit(sama && bersih ? 0 : 1);
}

void main();
