/**
 * Pengunci BUG-018 (dan dasar BUG-017/020) — STAGING SAJA, surat DITAHAN.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/unik-kembar.ts
 * Dua pencatatan lamaran EMAIL dengan Message-ID yang sama dijalankan
 * SERENTAK — persis yang terjadi saat dua penarikan email berjalan bersamaan.
 * Satu tercatat, yang lain harus dikenali `galatUnik()` (P2002) supaya
 * penarikan menghitungnya "dilewati", bukan membatalkan batch.
 * Lamaran berawalan UJI-AUDIT; dibuang bersihkan.ts --hapus.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { galatUnik } from '../../src/lib/galat-klien';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };

async function main() {
  await pastikanStaging();
  const stamp = Date.now();
  const buat = () =>
    prisma.application.create({
      data: {
        source: 'EMAIL',
        externalId: `<uji-audit.${stamp}@contoh.test>`,
        applicantEmail: `uji-audit.${stamp}.kembar@contoh.test`,
        applicantName: 'UJI-AUDIT — Kembar',
        receivedAt: new Date(),
      },
      select: { id: true },
    });
  const r = await Promise.allSettled([buat(), buat()]);
  for (const x of r) if (x.status === 'fulfilled') id.lamaran.push(x.value.id);
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
  const ditolak = r.flatMap((x) => (x.status === 'rejected' ? [x.reason] : []));
  const dikenali = ditolak.filter((e) => galatUnik(e)).length;
  const ok = r.filter((x) => x.status === 'fulfilled').length === 1 && ditolak.length === 1 && dikenali === 1;
  console.log(`  tercatat ${r.length - ditolak.length}, ditolak ${ditolak.length} (${ditolak.map((e) => (e as { code?: string }).code).join(',')}), dikenali galatUnik ${dikenali}`);
  console.log(`\n  ${ok ? 'sesuai ' : 'TIDAK  '} pesan kembar dikenali sebagai "sudah ada"`);
  const mb = readFileSync('src/lib/mailbox.ts', 'utf8');
  const jalur = /if \(galatUnik\(e\)\) return null;[\s\S]{0,120}dilewati \+= 1;/.test(mb);
  console.log(`  ${jalur ? 'sesuai ' : 'TIDAK  '} penarikan email menghitung P2002 sebagai dilewati`);
  await prisma.$disconnect();
  process.exit(ok && jalur ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
