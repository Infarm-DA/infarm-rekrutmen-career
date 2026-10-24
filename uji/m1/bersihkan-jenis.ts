/**
 * Sisa uji M1 yang tidak dijangkau `uji/f1f2/bersihkan.ts`: jenis form
 * berawalan "UJI-M1 —" (dibuat untuk formulir data diri uji). Jalankan SESUDAH
 * bersihkan.ts — jenis yang masih dipakai form ditolak database (Restrict).
 *
 *   npx tsx uji/m1/bersihkan-jenis.ts          lihat saja
 *   npx tsx uji/m1/bersihkan-jenis.ts --hapus  hapus
 *
 * Lalu membandingkan snapshot sekarang dengan uji/hasil/f1f2-awal.json (ditulis
 * persiapan.ts sebelum uji) — bukti staging kembali ke titik awal.
 */
import { readFileSync } from 'node:fs';
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';
import { ambilSnapshot } from '../f1f2/snapshot';

const AWALAN = process.env.UJI_AWALAN || 'UJI-M1 —';

async function utama() {
  await pastikanPenanda(prisma);
  const jenis = await prisma.jenisFormScreening.findMany({ where: { nama: { startsWith: AWALAN } }, select: { id: true, nama: true } });
  console.log(`jenis form uji: ${jenis.length}`, jenis.map((j) => j.nama));
  if (process.argv.includes('--hapus') && jenis.length > 0) {
    const r = await prisma.jenisFormScreening.deleteMany({ where: { id: { in: jenis.map((j) => j.id) } } });
    console.log(`dihapus: ${r.count}`);
  }
  const sisaForm = await prisma.screeningForm.count({ where: { judul: { startsWith: AWALAN } } });
  const sisaLowongan = await prisma.position.count({ where: { posisi: { startsWith: AWALAN } } });
  const sisaJenis = await prisma.jenisFormScreening.count({ where: { nama: { startsWith: AWALAN } } });
  console.log(`sisa data UJI-M1: form ${sisaForm}, lowongan ${sisaLowongan}, jenis ${sisaJenis}`);

  const awal = JSON.parse(readFileSync('uji/hasil/f1f2-awal.json', 'utf8')) as { snapshot: unknown };
  const sekarang = await ambilSnapshot();
  const sama = JSON.stringify(sekarang) === JSON.stringify(awal.snapshot);
  console.log('snapshot awal   :', JSON.stringify(awal.snapshot));
  console.log('snapshot sekarang:', JSON.stringify(sekarang));
  console.log(sama ? 'SAMA — staging kembali ke titik awal.' : 'BERBEDA — periksa selisihnya.');
  if (!sama || sisaForm + sisaLowongan + sisaJenis > 0) process.exitCode = 1;
}
utama().finally(() => prisma.$disconnect());
