/**
 * Reproduksi & pengunci BUG-015 — STAGING SAJA, surat DITAHAN, baca saja.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/galat-bocor.ts
 *
 * Galat Prisma SUNGGUHAN dipicu ke staging (update baris yang tidak ada → P2025,
 * tidak ada yang tertulis), lalu dilewatkan ke pola lama route HRD dan ke
 * `galatKlien()`. Pola lama meneruskan nama model & potongan kueri berstatus
 * 400; yang baru 500 + kalimat umum. Pesan domain tetap diteruskan.
 * Jalur HTTP yang memicu galat Prisma dengan pasti tidak ditemukan — route
 * yang diperiksa (SUNTING, RINCI) sudah memeriksa rujukannya sendiri; galat
 * mentah muncul pada balapan / database tersendat.
 */
import { pastikanStaging } from './_pengaman';
import { prisma } from '../../src/lib/prisma';
import { galatKlien, PESAN_GALAT_SERVER } from '../../src/lib/galat-klien';

async function main() {
  await pastikanStaging();
  let galat: unknown;
  try {
    await prisma.application.update({ where: { id: 'tidak-ada-uji-audit' }, data: { note: 'x' } });
  } catch (e) {
    galat = e;
  }
  const lama = galat instanceof Error ? galat.message : 'Tindakan gagal.';
  const baru = galatKlien(galat, 'Tindakan gagal.', () => undefined);
  console.log(`  pola lama → 400 "${lama.replace(/\s+/g, ' ').slice(0, 120)}…"`);
  console.log(`  galatKlien → ${baru.internal ? 500 : 400} "${baru.pesan}"`);
  const domain = galatKlien(new Error('Lamaran tidak ditemukan.'), 'x', () => undefined);
  console.log(`  pesan domain → ${domain.internal ? 500 : 400} "${domain.pesan}"`);
  const ok = baru.internal && baru.pesan === PESAN_GALAT_SERVER && !domain.internal && /prisma|invocation/i.test(lama);
  console.log(`\n  ${ok ? 'sesuai ' : 'TIDAK  '} galat database tidak diteruskan ke browser; pesan domain tetap`);
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
