/** BACA saja: keadaan AI di staging — tanpa isi rahasia (hanya ada/tidak). */
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';
(async () => {
  await pastikanPenanda(prisma);
  const b = await prisma.pengaturanAi.findMany({ orderBy: { fitur: 'asc' } });
  for (const x of b) console.log(JSON.stringify({ fitur: x.fitur, nyala: x.nyala, penyedia: x.penyedia, model: x.model, adaKunci: !!x.kunciTerenkripsi, aturanNama: x.aturanNama, batasSen: x.batasBiayaSen, diubah: x.diubahPada.toISOString() }));
  console.log(JSON.stringify({ prompt: await prisma.promptAiVersi.count(), pemakaian: await prisma.pemakaianAi.count(), ringkasan: await prisma.ringkasanAi.count(), catatanAi: await prisma.catatanPengaturan.count({ where: { jenis: 'AI' } }) }));
  await prisma.$disconnect();
})();
