/** BACA saja: tab tiap kandidat "Preview Cek —" sekarang (untuk daftar cek ulang pemilik). */
import { prisma, tabDari } from '../bantu/uji';
(async () => {
  const l = await prisma.application.findMany({ where: { applicantName: { startsWith: 'Preview Cek —' } }, select: { id: true, applicantName: true }, orderBy: { applicantName: 'asc' } });
  for (const x of l) {
    const t = await tabDari(x.id).catch((e) => ({ tab: String(e).slice(0, 40), keadaan: '' }));
    console.log(`${x.applicantName} · ${t.tab} · ${t.keadaan}`);
  }
  await prisma.$disconnect();
})();
