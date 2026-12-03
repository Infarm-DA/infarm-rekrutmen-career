import { prisma } from './prisma';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';
import {
  BAWAAN_ALASAN,
  JENIS_ALASAN,
  cariAlasan,
  gabungAlasan,
  kodeBaru,
  periksaIsianAlasan,
  type Alasan,
  type DaftarAlasan,
  type IsianAlasan,
  type JenisAlasan,
} from './alasan-aturan';

/**
 * Pengaturan → Alasan (3 Desember 2026) — HANYA SERVER.
 *
 * Database menang: tabel `alasan_pilihan`. Tidak ada baris, atau gagal dibaca
 * (migrasi belum jalan) → daftar bawaan di kode, TANPA melempar: jendela Tidak
 * lolos & Mengundurkan diri tidak boleh mati karena daftar alasan.
 */
export async function muatAlasan(): Promise<DaftarAlasan> {
  try {
    const baris = await prisma.alasanPilihan.findMany({
      select: { jenis: true, kode: true, label: true, labelPendek: true, catatanWajib: true, aktif: true, urut: true },
    });
    return gabungAlasan(baris);
  } catch (e) {
    console.error('[alasan] gagal dibaca, memakai daftar bawaan:', e);
    return gabungAlasan([]);
  }
}

/** "Dipakai" = jumlah lamaran per kode (Menolak tawaran: per penawaran). */
export async function hitungDipakai(): Promise<Record<JenisAlasan, Record<string, number>>> {
  const hasil: Record<JenisAlasan, Record<string, number>> = { TIDAK_LOLOS: {}, MUNDUR: {}, TOLAK_TAWARAN: {} };
  const tambah = (j: JenisAlasan, k: string | null, n: number) => {
    if (k) hasil[j][k] = (hasil[j][k] ?? 0) + n;
  };
  const [tl, tlKode, mundur, tawaran] = await Promise.all([
    prisma.application.groupBy({ by: ['alasanTidakLolos'], where: { alasanTidakLolos: { not: null } }, _count: { _all: true } }),
    prisma.application.groupBy({ by: ['alasanTidakLolosKode'], where: { alasanTidakLolosKode: { not: null } }, _count: { _all: true } }),
    prisma.application.groupBy({ by: ['alasanMundur'], where: { alasanMundur: { not: null } }, _count: { _all: true } }),
    prisma.hiringProgress.groupBy({ by: ['offerDeclineReason'], where: { offerDeclineReason: { not: null } }, _count: { _all: true } }),
  ]);
  for (const x of tl) tambah('TIDAK_LOLOS', x.alasanTidakLolos, x._count._all);
  for (const x of tlKode) tambah('TIDAK_LOLOS', x.alasanTidakLolosKode, x._count._all);
  for (const x of mundur) tambah('MUNDUR', x.alasanMundur, x._count._all);
  for (const x of tawaran) tambah('TOLAK_TAWARAN', x.offerDeclineReason, x._count._all);
  return hasil;
}

export class AlasanError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

const isiCatatan = (a: Alasan) => ({ kode: a.kode, label: a.label, labelPendek: a.labelPendek, catatanWajib: a.catatanWajib, aktif: a.aktif });

/**
 * Satu jalan tulis: UBAH (label/label pendek/catatan wajib), TAMBAH (kode baru
 * dibuat aplikasi), AKTIF (nonaktifkan/aktifkan). Satu transaksi bersama catatan
 * `catatan_pengaturan` jenis ALASAN (sebelum → sesudah, siapa). Pemeriksa isian
 * sama dengan layar.
 */
export async function simpanAlasan(
  aksi:
    | { action: 'UBAH'; jenis: JenisAlasan; kode: string; isian: IsianAlasan }
    | { action: 'TAMBAH'; jenis: JenisAlasan; isian: IsianAlasan }
    | { action: 'AKTIF'; jenis: JenisAlasan; kode: string; aktif: boolean },
  olehId: string,
): Promise<{ kode: string }> {
  if (aksi.jenis === 'TOLAK_TAWARAN' && aksi.action !== 'UBAH') throw new AlasanError('Alasan menolak tawaran hanya bisa diubah labelnya.', 400);
  return prisma.$transaction(async (tx) => {
    const baris = await tx.alasanPilihan.findMany({
      where: { jenis: aksi.jenis },
      select: { jenis: true, kode: true, label: true, labelPendek: true, catatanWajib: true, aktif: true, urut: true },
    });
    const daftar = gabungAlasan(baris);
    const semua = daftar[aksi.jenis];

    if (aksi.action === 'AKTIF') {
      const lama = cariAlasan(daftar, aksi.jenis, aksi.kode);
      if (!lama) throw new AlasanError('Alasan ini tidak ditemukan. Muat ulang halaman.', 404);
      if (lama.aktif === aksi.aktif) return { kode: lama.kode };
      if (!aksi.aktif && semua.filter((a) => a.aktif).length <= 1) throw new AlasanError('Minimal satu alasan harus tetap aktif.', 409);
      await tx.alasanPilihan.upsert({
        where: { jenis_kode: { jenis: aksi.jenis, kode: lama.kode } },
        create: { jenis: aksi.jenis, kode: lama.kode, label: lama.label, labelPendek: lama.labelPendek, catatanWajib: lama.catatanWajib, aktif: aksi.aktif, urut: lama.urut, diubahOlehId: olehId },
        update: { aktif: aksi.aktif, diubahOlehId: olehId },
      });
      await catatPengaturan(tx, { jenis: 'ALASAN', sasaran: `${aksi.jenis}:${lama.kode}`, sebelum: isiCatatan(lama), sesudah: isiCatatan({ ...lama, aktif: aksi.aktif }), olehId });
      return { kode: lama.kode };
    }

    const lama = aksi.action === 'UBAH' ? cariAlasan(daftar, aksi.jenis, aksi.kode) : null;
    if (aksi.action === 'UBAH' && !lama) throw new AlasanError('Alasan ini tidak ditemukan. Muat ulang halaman.', 404);
    const p = periksaIsianAlasan(aksi.jenis, aksi.isian, semua, lama?.kode ?? null);
    if (!p.ok) throw new AlasanError(Object.values(p.galat).join(' '), 400);
    if (lama) {
      const baru: Alasan = { ...lama, label: p.nilai.label, labelPendek: aksi.jenis === 'TIDAK_LOLOS' ? p.nilai.labelPendek : null, catatanWajib: p.nilai.catatanWajib };
      if (baru.label === lama.label && baru.labelPendek === lama.labelPendek && baru.catatanWajib === lama.catatanWajib) return { kode: lama.kode };
      await tx.alasanPilihan.upsert({
        where: { jenis_kode: { jenis: aksi.jenis, kode: lama.kode } },
        create: { jenis: aksi.jenis, kode: lama.kode, label: baru.label, labelPendek: baru.labelPendek, catatanWajib: baru.catatanWajib, aktif: lama.aktif, urut: lama.urut, diubahOlehId: olehId },
        update: { label: baru.label, labelPendek: baru.labelPendek, catatanWajib: baru.catatanWajib, diubahOlehId: olehId },
      });
      await catatPengaturan(tx, { jenis: 'ALASAN', sasaran: `${aksi.jenis}:${lama.kode}`, sebelum: isiCatatan(lama), sesudah: isiCatatan(baru), olehId });
      return { kode: lama.kode };
    }
    const kode = kodeBaru(p.nilai.label, semua.map((a) => a.kode));
    const urut = Math.max(BAWAAN_ALASAN[aksi.jenis].length, ...baris.map((b) => b.urut + 1));
    const baru: Alasan = { kode, label: p.nilai.label, labelPendek: p.nilai.labelPendek, catatanWajib: p.nilai.catatanWajib, aktif: true, bawaan: false, urut };
    await tx.alasanPilihan.create({
      data: { jenis: aksi.jenis, kode, label: baru.label, labelPendek: baru.labelPendek, catatanWajib: baru.catatanWajib, aktif: true, urut, diubahOlehId: olehId },
    });
    await catatPengaturan(tx, { jenis: 'ALASAN', sasaran: `${aksi.jenis}:${kode}`, sebelum: null, sesudah: isiCatatan(baru), olehId });
    return { kode };
  });
}

/** "Terakhir diubah {nama} · {waktu}" — catatan ALASAN terbaru. */
export async function perubahanTerakhirAlasan(): Promise<{ nama: string | null; pada: Date } | null> {
  try {
    const c = await prisma.catatanPengaturan.findFirst({ where: { jenis: 'ALASAN' }, orderBy: { createdAt: 'desc' }, select: { olehId: true, createdAt: true } });
    if (!c) return null;
    const nama = c.olehId ? ((await namaPengguna([c.olehId])).get(c.olehId) ?? null) : null;
    return { nama, pada: c.createdAt };
  } catch {
    return null;
  }
}

export { JENIS_ALASAN };
