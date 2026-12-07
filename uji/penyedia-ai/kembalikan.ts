/**
 * Mengembalikan AI staging ke keadaan sebelum uji (7 Desember 2026): OFF, tanpa penyedia,
 * tanpa kunci. Prompt, berkas aturan, dan batas biaya pemilik TIDAK disentuh. Catatan &
 * pemakaian yang dihapus hanya yang dibuat sesudah `mulai-uji.txt`.
 *   npx tsx uji/penyedia-ai/kembalikan.ts [--hapus]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';
(async () => {
  await pastikanPenanda(prisma);
  const sejak = new Date(readFileSync(join(__dirname, '..', '..', '..', 'penyedia-ai-2026-12-07', 'mulai-uji.txt'), 'utf8').trim());
  const baru = { createdAt: { gte: sejak } };
  const n = {
    barisPenyedia: await prisma.pengaturanAi.count({ where: { fitur: { startsWith: 'PENYEDIA:' } } }),
    pemakaian: await prisma.pemakaianAi.count({ where: baru }),
    catatan: await prisma.catatanPengaturan.count({ where: { jenis: 'AI', ...baru } }),
  };
  console.log('sejak', sejak.toISOString(), n);
  if (process.argv.includes('--hapus')) {
    await prisma.$transaction([
      prisma.pengaturanAi.deleteMany({ where: { fitur: { startsWith: 'PENYEDIA:' } } }),
      prisma.pengaturanAi.updateMany({ where: { fitur: 'RINGKASAN_PSIKOTES' }, data: { nyala: false, penyedia: null, model: null, diubahPada: new Date('2026-12-04T07:12:16.160Z') } }),
      prisma.pemakaianAi.deleteMany({ where: baru }),
      prisma.catatanPengaturan.deleteMany({ where: { jenis: 'AI', ...baru } }),
    ]);
    console.log('dikembalikan');
  }
  await prisma.$disconnect();
})();
