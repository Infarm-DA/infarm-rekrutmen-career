import '../../scripts/_staging-env';
import { readFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';
(async () => {
  const d = JSON.parse(readFileSync('uji/hasil/mockup-banding/_data.json', 'utf8'));
  for (const [k, v] of Object.entries<{ lamaranId: string; galat?: string }>(d.kandidat)) {
    const p = await bacaTabSatuLamaran(v.lamaranId, new Date());
    const r = await prisma.riwayatTahap.findMany({ where: { applicationId: v.lamaranId, keadaan: { in: ['tidak_hadir', 'tidak_hadir_dihapus', 'diputuskan'] } }, select: { keadaan: true, tahapAsal: true, tahapTujuan: true, olehId: true }, orderBy: { dicatatPada: 'asc' } });
    console.log(k, p?.tab, p?.keadaan, v.galat ?? '', r.map((x) => `${x.keadaan}:${x.tahapAsal}->${x.tahapTujuan}:${x.olehId ? 'oleh' : '-'}`).join(' | '));
  }
  await prisma.$disconnect();
})();
