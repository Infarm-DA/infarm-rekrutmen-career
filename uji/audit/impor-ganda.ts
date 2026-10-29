/**
 * Reproduksi & pengunci BUG-017 — STAGING SAJA, surat DITAHAN, route impor
 * sungguhan di dev:staging.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/impor-ganda.ts
 * Berkas CSV yang sama diimpor dari dua tab BERSAMAAN. Keduanya harus
 * selesai dengan ringkasan (yang kembar = dilewati), bukan salah satunya 500.
 * Juga: sel nama sepanjang 5.000 huruf tidak boleh tersimpan apa adanya.
 * Baris berawalan UJI-AUDIT; id-nya dicatat untuk bersihkan.ts --hapus.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { BASE, masukHrd } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };

async function main() {
  await pastikanStaging({ server: BASE });
  const hrd = await masukHrd();
  const stamp = Date.now();
  const rows = Array.from({ length: 15 }, (_, i) => ({
    Email: `uji-audit.${stamp}.impor${i}@contoh.test`,
    Nama: i === 0 ? `UJI-AUDIT — ${'x'.repeat(5_000)}` : `UJI-AUDIT — Impor ${i + 1}`,
    'No HP': '081234567890',
  }));
  const badan = { source: 'GLINTS', rows, mapping: { applicantEmail: 'Email', applicantName: 'Nama', phone: 'No HP' } };
  const r = await Promise.all([hrd('/api/hrd/lamaran/impor', badan), hrd('/api/hrd/lamaran/impor', badan)]);
  const tercatat = await prisma.application.findMany({
    where: { applicantEmail: { startsWith: `uji-audit.${stamp}.impor` } },
    select: { id: true, applicantName: true },
  });
  id.lamaran.push(...tercatat.map((t) => t.id));
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
  const panjang = Math.max(...tercatat.map((t) => t.applicantName?.length ?? 0));
  for (const x of r) console.log(`  impor → ${x.status} masuk=${x.json.masuk ?? '-'} dilewati=${x.json.dilewati ?? '-'} ${x.status >= 500 ? String(x.json.message ?? '').slice(0, 60) : ''}`);
  console.log(`  tercatat ${tercatat.length}/15 baris, nama terpanjang ${panjang} huruf`);
  const ok = r.every((x) => x.status === 200) && tercatat.length === 15 && panjang <= 200;
  console.log(`\n  ${ok ? 'sesuai ' : 'BUG    '} dua impor bersamaan selesai dengan ringkasan; sel panjang dibatasi`);
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}
main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
