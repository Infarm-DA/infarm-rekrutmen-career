import { prisma } from './prisma';
import { DAFTAR_LIBUR_BERKAS, kalenderDariDaftar, type KalenderKerja } from './kalender-kerja';
import { jenisSah, type BarisLibur } from './hari-libur';
import { muatPengaturan } from './pengaturan-db';
import type { JamKerja } from './pengaturan-aturan';

/**
 * Kalender kerja yang BERLAKU (fitur #8, 3 Desember 2026) — HANYA SERVER.
 *
 * Hari libur — database menang: tabel `hari_libur`. Tabel KOSONG atau gagal dibaca
 * (migrasi belum jalan, database tersendat) → berkas `kalender-kerja.json`, tanpa
 * melempar: halaman Kandidat, Laporan, dan jendela jadwal tidak boleh mati
 * karena daftar libur.
 *
 * Jam kerja (hari, mulai, selesai, istirahat) — Pengaturan → Jam kerja (tabel
 * `pengaturan`, 3 Desember 2026); tidak ada baris / gagal dibaca → bawaan (= berkas).
 * Keduanya berdiri sendiri: libur dari berkas tetap memakai jam kerja Pengaturan.
 *
 * `tanggal` DATE dibaca Prisma sebagai tengah malam UTC — diambil
 * `toISOString().slice(0, 10)`, TIDAK digeser WIB.
 */
export type KalenderBerlaku = {
  k: KalenderKerja;
  /** Daftar libur apa adanya (termasuk cuti bersama "kantor masuk") — untuk layar & peringatan jadwal. */
  daftar: BarisLibur[];
  /** Jam kerja yang berlaku — dikirim ke jendela jadwal di peramban bersama `daftar`. */
  jamKerja: JamKerja;
  sumber: 'DATABASE' | 'BERKAS';
  /**
   * Perubahan terakhir hari libur (tambah, ubah, hapus, isi awal) ATAU jam kerja —
   * dasar "per {tanggal}" di Laporan.
   */
  perubahanTerakhir: Date | null;
};

export function tanggalTeks(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function terbaru(...waktu: (Date | null | undefined)[]): Date | null {
  const ada = waktu.filter((x): x is Date => x instanceof Date);
  return ada.length ? new Date(Math.max(...ada.map((x) => x.getTime()))) : null;
}

export async function muatKalender(): Promise<KalenderBerlaku> {
  const peng = await muatPengaturan();
  const jamKerja = peng.JAM_KERJA;
  const jamDiubah = peng.diubah.JAM_KERJA?.pada ?? null;
  const cadangan = (): KalenderBerlaku => ({
    k: kalenderDariDaftar(DAFTAR_LIBUR_BERKAS, jamKerja),
    daftar: [...DAFTAR_LIBUR_BERKAS],
    jamKerja,
    sumber: 'BERKAS',
    perubahanTerakhir: jamDiubah,
  });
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
    return {
      k: kalenderDariDaftar(daftar, jamKerja),
      daftar,
      jamKerja,
      sumber: 'DATABASE',
      perubahanTerakhir: terbaru(ubah._max.updatedAt, catatan?.createdAt, jamDiubah),
    };
  } catch (e) {
    console.error('[kalender] daftar hari libur gagal dibaca, memakai berkas cadangan:', e);
    return cadangan();
  }
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/**
 * "Jam kerja & hari libur menurut Pengaturan per 3 Desember 2026" — Laporan lama
 * proses & Excel (3 Desember 2026; dulu "Hari libur menurut daftar aplikasi per …").
 * Tanggalnya perubahan terakhir hari libur ATAU jam kerja; belum pernah ada
 * perubahan tercatat (berkas cadangan + jam bawaan): tanpa tanggal.
 */
export function kalimatPerPengaturan(kal: Pick<KalenderBerlaku, 'perubahanTerakhir'>): string {
  const t = kal.perubahanTerakhir;
  if (!t) return 'Jam kerja & hari libur menurut Pengaturan.';
  const w = new Date(t.getTime() + 7 * 3600_000);
  return `Jam kerja & hari libur menurut Pengaturan per ${w.getUTCDate()} ${BULAN[w.getUTCMonth()]} ${w.getUTCFullYear()}.`;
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
