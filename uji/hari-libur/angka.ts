/** Uji 7 (angka) — BACA saja ke staging; libur tambahan hanya di MEMORI, tidak ditulis. */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { muatKalender } from '../../src/lib/kalender-db';
import { jamKerjaAntara, kalenderDariDaftar, hariKerja, tanggalWib } from '../../src/lib/kalender-kerja';
(async () => {
  const kal = await muatKalender();
  console.log('sumber:', kal.sumber, '· baris:', kal.daftar.length);
  const a = await prisma.application.findFirst({ where: { receivedAt: { gte: new Date('2026-11-02') } }, orderBy: { receivedAt: 'asc' }, select: { id: true, receivedAt: true } });
  if (!a) throw new Error('tidak ada lamaran');
  const akhir = new Date('2026-11-30T17:00:00+07:00');
  let t = tanggalWib(new Date(a.receivedAt.getTime() + 2 * 86400_000));
  while (!hariKerja(t, kal.k)) t = tanggalWib(new Date(new Date(`${t}T00:00:00Z`).getTime() + 86400_000));
  const tambah = kalenderDariDaftar([...kal.daftar, { tanggal: t, jenis: 'LIBUR_KANTOR', nama: null, kantorMasuk: false }]);
  const j0 = jamKerjaAntara(a.receivedAt, akhir, kal.k);
  const j1 = jamKerjaAntara(a.receivedAt, akhir, tambah);
  console.log(`lamaran ${a.id}: ${j0} jam kerja → dengan libur ${t} (di memori): ${j1} · selisih ${j0 - j1}`);
  await prisma.$disconnect();
})();
