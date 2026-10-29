/**
 * Reproduksi & pengunci BUG-034 — STAGING SAJA, surat DITAHAN, baca saja.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/kunci-pembungkus.ts
 *
 * Klien Prisma pembungkus pengulang (`scripts/_prisma-ulang.cjs`, dipasang ke
 * server dev:staging & uji:alur) harus tetap menjalankan `tx.$queryRaw` DI
 * DALAM transaksinya: dua transaksi yang sama-sama `SELECT … FOR UPDATE`
 * pada satu baris harus bergiliran. Kalau tidak, setiap penjaga balapan di
 * server staging tidak bekerja dan uji balapan lewat server tidak sah.
 * Keluar 1 kalau keduanya mendapat kunci bersamaan.
 */
import { pastikanStaging } from './_pengaman';
import { prisma } from '../../src/lib/prisma';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { pasangUlang } = require('../../scripts/_prisma-ulang.cjs') as { pasangUlang: (p: typeof prisma) => typeof prisma };

async function main() {
  await pastikanStaging();
  const dibungkus = pasangUlang(prisma);
  const [baris] = await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM hrd_users ORDER BY id LIMIT 1`;
  const t0 = Date.now();
  const satu = () =>
    dibungkus.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM hrd_users WHERE id = ${baris.id} FOR UPDATE`;
        const dapat = Date.now() - t0;
        await new Promise((ok) => setTimeout(ok, 1_500));
        return dapat;
      },
      { timeout: 20_000 },
    );
  const [a, b] = await Promise.all([satu(), satu()]);
  const bergiliran = Math.abs(a - b) >= 1_200;
  console.log(`  kunci didapat +${a} ms dan +${b} ms`);
  console.log(`\n  ${bergiliran ? 'sesuai ' : 'BUG    '} FOR UPDATE lewat klien pembungkus membuat transaksi bergiliran`);
  await prisma.$disconnect();
  process.exit(bergiliran ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
