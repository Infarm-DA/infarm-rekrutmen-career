/**
 * Catatan pengerjaan — sisi server (putaran 4). Aturannya `catatan-pengerjaan.ts`.
 * Penulis & pembaca `catatan_pengaturan` (pola perangkat ganda). Setiap fungsi
 * MENELAN kegagalannya: pencatatan tidak boleh menggagalkan apa pun milik kandidat.
 */
import { prisma } from '@/lib/prisma';
import { BATAS_KELUAR, BATAS_TEMPEL, msDariCatatan, soalDariCatatan, type KirimanCatat } from '@/lib/catatan-pengerjaan';

export async function catatKejadian(sasaran: string, k: KirimanCatat): Promise<void> {
  try {
    if (k.jenis === 'KELUAR') {
      const n = await prisma.catatanPengaturan.count({ where: { jenis: 'KELUAR_HALAMAN', sasaran } });
      if (n >= BATAS_KELUAR) return;
      await prisma.catatanPengaturan.create({ data: { jenis: 'KELUAR_HALAMAN', sasaran, sesudah: { ms: k.ms }, olehId: null } });
      return;
    }
    if (k.jenis === 'TEMPEL') {
      const ada = await prisma.catatanPengaturan.findMany({ where: { jenis: 'TEMPEL_TEKS', sasaran }, select: { sesudah: true } });
      if (ada.length >= BATAS_TEMPEL || ada.some((c) => soalDariCatatan(c.sesudah) === k.soal)) return;
      await prisma.catatanPengaturan.create({ data: { jenis: 'TEMPEL_TEKS', sasaran, sesudah: { soal: k.soal }, olehId: null } });
      return;
    }
    const sudah = await prisma.catatanPengaturan.count({ where: { jenis: 'MULAI_TES_TEKNIS', sasaran } });
    if (sudah === 0) await prisma.catatanPengaturan.create({ data: { jenis: 'MULAI_TES_TEKNIS', sasaran, sesudah: {}, olehId: null } });
  } catch (e) {
    console.error('[catatan-pengerjaan] gagal mencatat:', e);
  }
}

export type KejadianPengerjaan = { keluar: number[]; tempel: number[]; mulai: Date | null };

/** Kejadian per sasaran (`attempt:<id>` / `tes-teknis:<id>`). Gagal membaca = kosong. */
export async function bacaKejadian(sasaran: readonly string[]): Promise<Map<string, KejadianPengerjaan>> {
  const hasil = new Map<string, KejadianPengerjaan>();
  if (sasaran.length === 0) return hasil;
  const baris = await prisma.catatanPengaturan
    .findMany({
      where: { jenis: { in: ['KELUAR_HALAMAN', 'TEMPEL_TEKS', 'MULAI_TES_TEKNIS'] }, sasaran: { in: [...sasaran] } },
      select: { jenis: true, sasaran: true, sesudah: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    })
    .catch(() => []);
  for (const s of sasaran) hasil.set(s, { keluar: [], tempel: [], mulai: null });
  for (const b of baris) {
    const k = hasil.get(b.sasaran)!;
    if (b.jenis === 'KELUAR_HALAMAN') {
      const ms = msDariCatatan(b.sesudah);
      if (ms) k.keluar.push(ms);
    } else if (b.jenis === 'TEMPEL_TEKS') {
      const soal = soalDariCatatan(b.sesudah);
      if (soal) k.tempel.push(soal);
    } else if (!k.mulai) k.mulai = b.createdAt;
  }
  return hasil;
}
