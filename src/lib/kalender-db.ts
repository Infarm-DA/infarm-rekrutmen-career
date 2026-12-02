import { prisma } from './prisma';
import { DAFTAR_LIBUR_BERKAS, KALENDER_BAWAAN, kalenderDariDaftar, type KalenderKerja } from './kalender-kerja';
import { jenisSah, type BarisLibur } from './hari-libur';

/**
 * Kalender kerja yang BERLAKU (fitur #8, 3 Desember 2026) — HANYA SERVER.
 *
 * Database menang: tabel `hari_libur`. Tabel KOSONG atau gagal dibaca (migrasi
 * belum jalan, database tersendat) → berkas `kalender-kerja.json`, tanpa
 * melempar: halaman Kandidat, Laporan, dan jendela jadwal tidak boleh mati
 * karena daftar libur.
 *
 * `tanggal` DATE dibaca Prisma sebagai tengah malam UTC — diambil
 * `toISOString().slice(0, 10)`, TIDAK digeser WIB.
 */
export type KalenderBerlaku = {
  k: KalenderKerja;
  /** Daftar libur apa adanya (termasuk cuti bersama "kantor masuk") — untuk layar & peringatan jadwal. */
  daftar: BarisLibur[];
  sumber: 'DATABASE' | 'BERKAS';
  /** Perubahan terakhir daftar (tambah, ubah, hapus, isi awal) — dasar "per {tanggal}" di Laporan. */
  perubahanTerakhir: Date | null;
};

export function tanggalTeks(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function cadangan(): KalenderBerlaku {
  return { k: KALENDER_BAWAAN, daftar: [...DAFTAR_LIBUR_BERKAS], sumber: 'BERKAS', perubahanTerakhir: null };
}

export async function muatKalender(): Promise<KalenderBerlaku> {
  try {
    const [baris, ubah, catatan] = await Promise.all([
      prisma.hariLibur.findMany({ select: { tanggal: true, jenis: true, nama: true, kantorMasuk: true }, orderBy: { tanggal: 'asc' } }),
      prisma.hariLibur.aggregate({ _max: { updatedAt: true } }),
      prisma.catatanPengaturan.findFirst({ where: { jenis: 'HARI_LIBUR' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    ]);
    if (baris.length === 0) return cadangan();
    const daftar: BarisLibur[] = baris
      .filter((b) => jenisSah(b.jenis))
      .map((b) => ({ tanggal: tanggalTeks(b.tanggal), jenis: b.jenis as BarisLibur['jenis'], nama: b.nama, kantorMasuk: b.kantorMasuk }));
    const waktu = [ubah._max.updatedAt, catatan?.createdAt].filter((x): x is Date => x instanceof Date);
    const perubahanTerakhir = waktu.length ? new Date(Math.max(...waktu.map((x) => x.getTime()))) : null;
    return { k: kalenderDariDaftar(daftar), daftar, sumber: 'DATABASE', perubahanTerakhir };
  } catch (e) {
    console.error('[kalender] daftar hari libur gagal dibaca, memakai berkas cadangan:', e);
    return cadangan();
  }
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/**
 * "Hari libur menurut daftar aplikasi per 3 Desember 2026" — Laporan lama proses
 * & Excel. Tanpa perubahan tercatat (berkas cadangan): tanpa tanggal.
 */
export function kalimatPerHariLibur(kal: Pick<KalenderBerlaku, 'perubahanTerakhir'>): string {
  const t = kal.perubahanTerakhir;
  if (!t) return 'Hari libur menurut daftar aplikasi.';
  const w = new Date(t.getTime() + 7 * 3600_000);
  return `Hari libur menurut daftar aplikasi per ${w.getUTCDate()} ${BULAN[w.getUTCMonth()]} ${w.getUTCFullYear()}.`;
}

/**
 * Tahun yang sudah punya daftar libur — dasar pengingat Desember (layout HRD).
 * Satu kueri kecil; database kosong / gagal → tahun di berkas cadangan.
 */
export async function tahunPunyaLibur(): Promise<string[]> {
  try {
    const r = await prisma.$queryRaw<{ tahun: string }[]>`SELECT DISTINCT to_char("tanggal", 'YYYY') AS tahun FROM "hari_libur"`;
    if (r.length > 0) return r.map((x) => x.tahun).sort();
  } catch (e) {
    console.error('[kalender] tahun hari libur gagal dibaca, memakai berkas cadangan:', e);
  }
  return [...new Set(DAFTAR_LIBUR_BERKAS.map((b) => b.tanggal.slice(0, 4)))].sort();
}
