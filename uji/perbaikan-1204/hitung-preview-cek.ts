/** BACA saja: jumlah data "Preview Cek —" & sisa "Perbaikan Uji —" di staging. */
import { prisma } from '../bantu/db';
(async () => {
  const pc = await prisma.application.count({ where: { applicantName: { startsWith: 'Preview Cek —' } } });
  const pu = await prisma.application.count({ where: { applicantName: { startsWith: 'Perbaikan Uji —' } } });
  const pos = await prisma.position.count({ where: { posisi: { startsWith: 'Perbaikan Uji —' } } });
  const dh = await prisma.daftarHitam.count({ where: { nama: { startsWith: 'Perbaikan Uji —' } } });
  const sesi = await prisma.testSession.count({ where: { candidate: { email: { startsWith: 'perbaikan.uji.' } } } });
  console.log({ previewCekLamaran: pc, perbaikanUji: { lamaran: pu, lowongan: pos, blacklist: dh, sesi } });
  await prisma.$disconnect();
})();
