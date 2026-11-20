/** BACA saja: tab & keadaan tiap kandidat "Uji Preview —". */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
import { readFileSync } from 'node:fs';
async function main() {
  const data = JSON.parse(readFileSync('uji/hasil/preview-data.json', 'utf8')) as { nama: string; lamaranId: string; email: string }[];
  for (const d of data) {
    const r = await bacaTabSatuLamaran(d.lamaranId);
    console.log(`${d.nama} · ${d.email} · tab ${r?.tab} · ${String(r?.keadaan)}`);
  }
  await prisma.$disconnect();
}
void main();
