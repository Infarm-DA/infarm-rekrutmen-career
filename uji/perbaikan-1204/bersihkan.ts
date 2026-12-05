/**
 * Bersih-bersih uji tangan perbaikan (4–5 Desember 2026) di STAGING. Urutan:
 *   1. npx tsx uji/perbaikan-1204/bersihkan.ts [--hapus]       entri blacklist "Perbaikan Uji —" + catatannya
 *   2. UJI_AWALAN="Perbaikan Uji —" UJI_EMAIL="perbaikan.uji." npx tsx uji/f1f2/bersihkan.ts [--hapus]
 *      kandidat, lamaran, sesi, lowongan "Perbaikan Uji — …"
 * Data "Preview Cek —" TIDAK disentuh. Impor pertama `../bantu/db` memuat `_staging-env`.
 */
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';

const HAPUS = process.argv.includes('--hapus');
const AWALAN = 'Perbaikan Uji —';

(async () => {
  await pastikanPenanda(prisma);
  const dh = await prisma.daftarHitam.findMany({ where: { nama: { startsWith: AWALAN } }, select: { id: true, nama: true } });
  const sasaran = dh.map((d) => `daftar-hitam:${d.id}`);
  const catatan = await prisma.catatanPengaturan.count({ where: { sasaran: { in: sasaran } } });
  console.log('Entri blacklist uji:', dh.length, dh.map((d) => d.nama).join(' · '), '| catatan:', catatan);
  if (dh.some((d) => d.nama.startsWith('Preview Cek'))) throw new Error('menyentuh Preview Cek — berhenti');
  if (!HAPUS) {
    console.log('BELUM ADA YANG DIHAPUS. Ulangi dengan --hapus.');
    return prisma.$disconnect();
  }
  const r = await prisma.$transaction([
    prisma.catatanPengaturan.deleteMany({ where: { sasaran: { in: sasaran } } }),
    prisma.daftarHitam.deleteMany({ where: { id: { in: dh.map((d) => d.id) } } }),
  ]);
  console.log('Dihapus: catatan', r[0].count, '· entri blacklist', r[1].count);
  await prisma.$disconnect();
})();
