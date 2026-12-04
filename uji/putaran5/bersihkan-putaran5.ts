/**
 * Bersih-bersih tambahan putaran 5–6 di STAGING. Urutan:
 *   1. npx tsx uji/putaran5/bersihkan-putaran5.ts [--hapus]            AI + daftar hitam + alasan uji
 *   2. UJI_AWALAN="Akhir Uji —" UJI_EMAIL="akhir.uji." npx tsx uji/f1f2/bersihkan.ts --hapus   kandidat & sesi
 *   3. npx tsx uji/putaran5/bersihkan-putaran5.ts --lowongan [--hapus] lowongan "Uji Akhir Uji — …"
 *
 * AI dikembalikan ke keadaan awal staging: baris pengaturan_ai dihapus (= fitur MATI),
 * versi prompt > 1 dihapus (versi 1 sementara tetap), pemakaian_ai dihapus, catatan
 * AI / RINGKASAN_AI dihapus. ringkasan_ai ikut hilang bersama sesinya (CASCADE) di langkah 2.
 *
 * Impor pertama `../bantu/db` memuat `scripts/_staging-env` (menolak ref produksi).
 */
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';

const HAPUS = process.argv.includes('--hapus');
const LOWONGAN = process.argv.includes('--lowongan');
const AWALAN = 'Akhir Uji —';

(async () => {
  await pastikanPenanda(prisma);
  if (LOWONGAN) {
    const pos = await prisma.position.findMany({ where: { posisi: { startsWith: `Uji ${AWALAN}` } }, select: { id: true, name: true } });
    console.log('Lowongan uji:', pos.length);
    if (HAPUS) {
      const ids = pos.map((p) => p.id);
      const r = await prisma.$transaction([
        prisma.resultLink.deleteMany({ where: { positionUser: { positionId: { in: ids } } } }),
        prisma.positionUser.deleteMany({ where: { positionId: { in: ids } } }),
        prisma.templateKiriman.deleteMany({ where: { positionId: { in: ids } } }),
        prisma.position.deleteMany({ where: { id: { in: ids } } }),
      ]);
      console.log('Dihapus: tautan', r[0].count, '· user lowongan', r[1].count, '· template', r[2].count, '· lowongan', r[3].count);
    }
    await prisma.$disconnect();
    return;
  }
  const dh = await prisma.daftarHitam.findMany({ where: { nama: { startsWith: AWALAN } }, select: { id: true } });
  const alasan = await prisma.alasanPilihan.findMany({ where: { label: { startsWith: AWALAN } }, select: { kode: true, jenis: true } });
  const sasaranCatatan = [...dh.map((d) => `daftar-hitam:${d.id}`), ...alasan.map((a) => `${a.jenis}:${a.kode}`)];
  const ringkas = {
    pengaturanAi: await prisma.pengaturanAi.count(),
    promptLebihDari1: await prisma.promptAiVersi.count({ where: { versi: { gt: 1 } } }),
    pemakaianAi: await prisma.pemakaianAi.count(),
    catatanAi: await prisma.catatanPengaturan.count({ where: { jenis: { in: ['AI', 'RINGKASAN_AI'] } } }),
    daftarHitam: dh.length,
    alasan: alasan.length,
    catatanLain: await prisma.catatanPengaturan.count({ where: { sasaran: { in: sasaranCatatan } } }),
  };
  console.log(ringkas);
  if (!HAPUS) {
    console.log('BELUM ADA YANG DIHAPUS. Ulangi dengan --hapus.');
    await prisma.$disconnect();
    return;
  }
  const r = await prisma.$transaction([
    prisma.pengaturanAi.deleteMany({}),
    prisma.pemakaianAi.deleteMany({}),
    prisma.catatanPengaturan.deleteMany({ where: { jenis: { in: ['AI', 'RINGKASAN_AI'] } } }),
    prisma.catatanPengaturan.deleteMany({ where: { sasaran: { in: sasaranCatatan } } }),
    prisma.daftarHitam.deleteMany({ where: { id: { in: dh.map((d) => d.id) } } }),
    prisma.alasanPilihan.deleteMany({ where: { label: { startsWith: AWALAN } } }),
  ]);
  console.log('Dihapus: pengaturan AI', r[0].count, '· pemakaian', r[1].count, '· catatan AI', r[2].count, '· catatan lain', r[3].count, '· daftar hitam', r[4].count, '· alasan', r[5].count);
  // Versi prompt > 1 dirujuk ringkasan_ai (RESTRICT) — dihapus SESUDAH sesi uji dibersihkan (langkah 2);
  // kalau masih dirujuk, dilewati dan disebut.
  const pv = await prisma.promptAiVersi.deleteMany({ where: { versi: { gt: 1 }, ringkasan: { none: {} } } }).catch(() => ({ count: -1 }));
  await prisma.promptAiVersi.updateMany({ where: { versi: 1 }, data: { aktif: true } });
  console.log('Versi prompt > 1 dihapus:', pv.count, '(versi 1 sementara tetap, aktif)');
  await prisma.$disconnect();
})();
