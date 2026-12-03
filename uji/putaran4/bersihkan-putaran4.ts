/**
 * Bersih-bersih tambahan putaran 4 di STAGING (sebelum `uji/f1f2/bersihkan.ts`):
 * entri daftar hitam uji, catatan_pengaturan uji (DAFTAR_HITAM, SUDAH_DICEK,
 * KELUAR_HALAMAN, TEMPEL_TEKS, MULAI_TES_TEKNIS, SURAT_INTERNAL), template surat
 * internal uji. Sesudah `bersihkan.ts`: lowongan "Uji Putaran4 …".
 *
 *   npx tsx uji/putaran4/bersihkan-putaran4.ts [--hapus] [--lowongan]
 *
 * Impor pertama `../bantu/db` memuat `scripts/_staging-env` (menolak ref produksi).
 */
import { prisma } from '../bantu/db';
import { pastikanPenanda } from '../../scripts/_staging';

const HAPUS = process.argv.includes('--hapus');
const LOWONGAN = process.argv.includes('--lowongan');
const AWALAN = 'Putaran4 Uji —';

(async () => {
  await pastikanPenanda(prisma);
  if (LOWONGAN) {
    const pos = await prisma.position.findMany({ where: { posisi: { startsWith: 'Uji Putaran4' } }, select: { id: true, name: true } });
    console.log('Lowongan uji:', pos.map((p) => p.name));
    if (HAPUS) {
      const ids = pos.map((p) => p.id);
      const r = await prisma.$transaction([
        prisma.positionUser.deleteMany({ where: { positionId: { in: ids } } }),
        prisma.templateKiriman.deleteMany({ where: { positionId: { in: ids } } }),
        prisma.position.deleteMany({ where: { id: { in: ids } } }),
      ]);
      console.log('Dihapus: user lowongan', r[0].count, '· template', r[1].count, '· lowongan', r[2].count);
    }
    await prisma.$disconnect();
    return;
  }
  const lamaran = await prisma.application.findMany({ where: { applicantName: { startsWith: AWALAN } }, select: { id: true, testSessionId: true } });
  const sesi = lamaran.map((l) => l.testSessionId).filter((x): x is string => Boolean(x));
  const attempt = await prisma.testAttempt.findMany({ where: { testSessionId: { in: sesi } }, select: { id: true } });
  const ujian = await prisma.screeningSubmission.findMany({ where: { testSessionId: { in: sesi }, jenis: 'UJIAN' }, select: { id: true } });
  const dh = await prisma.daftarHitam.findMany({ where: { nama: { startsWith: AWALAN } }, select: { id: true } });
  const sasaran = [
    ...lamaran.map((l) => `lamaran:${l.id}`),
    ...attempt.map((a) => `attempt:${a.id}`),
    ...ujian.map((u) => `tes-teknis:${u.id}`),
    ...dh.map((d) => `daftar-hitam:${d.id}`),
  ];
  const catatan = { jenis: { in: ['DAFTAR_HITAM', 'SUDAH_DICEK', 'KELUAR_HALAMAN', 'TEMPEL_TEKS', 'MULAI_TES_TEKNIS'] }, sasaran: { in: sasaran } };
  // Catatan SURAT_INTERNAL dari uji 14 (akun uji.admin, hari ini).
  const admin = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const suratInternal = { jenis: 'SURAT_INTERNAL', olehId: admin.id, createdAt: { gte: new Date('2026-12-03T00:00:00Z') } };
  const nCatatan = await prisma.catatanPengaturan.groupBy({ by: ['jenis'], where: catatan, _count: true });
  const nSurat = await prisma.catatanPengaturan.count({ where: suratInternal });
  const nTemplate = await prisma.templateKiriman.count({ where: { sasaran: { startsWith: 'SURAT_INTERNAL|' } } });
  console.log({ lamaran: lamaran.length, daftarHitam: dh.length, catatan: Object.fromEntries(nCatatan.map((c) => [c.jenis, c._count])), catatanSuratInternal: nSurat, templateSuratInternal: nTemplate });
  if (!HAPUS) {
    console.log('BELUM ADA YANG DIHAPUS. Ulangi dengan --hapus.');
    await prisma.$disconnect();
    return;
  }
  const r = await prisma.$transaction([
    prisma.catatanPengaturan.deleteMany({ where: catatan }),
    prisma.catatanPengaturan.deleteMany({ where: suratInternal }),
    prisma.templateKiriman.deleteMany({ where: { sasaran: { startsWith: 'SURAT_INTERNAL|' } } }),
    prisma.daftarHitam.deleteMany({ where: { id: { in: dh.map((d) => d.id) } } }),
  ]);
  console.log('Dihapus: catatan', r[0].count, '· catatan surat internal', r[1].count, '· template surat internal', r[2].count, '· daftar hitam', r[3].count);
  await prisma.$disconnect();
})();
