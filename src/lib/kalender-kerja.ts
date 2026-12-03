/**
 * Jam kerja & hari libur HRD — dasar WAKTU HRD di halaman Kandidat (M2b,
 * 24 Oktober 2026). MURNI: datanya berkas ditulis tangan
 * `prisma/data/kalender-kerja.json` (K-C jam kerja, K-D libur nasional + cuti
 * bersama per tahun, K-E batas diam), diuji `npm run cek:durasi`.
 *
 * Waktu HRD dihitung DALAM JAM KERJA (Senin–Jumat 08.00–17.00 WIB, di luar hari
 * libur; istirahat 12.00–13.00 tidak dihitung sejak review HRD 1 Desember 2026,
 * jadi 1 hari kerja = 8 jam); waktu kandidat & jadwal dalam jam kalender. Zona WIB tetap +7 jam —
 * Indonesia tanpa jam musim panas, jadi tidak ada yang perlu ditebak.
 *
 * Tahun yang belum ada di berkasnya dihitung TANPA hari libur (hanya akhir
 * pekan) — dan `tahunTanpaLibur()` menyebutnya supaya layar bisa mengatakannya.
 */
import data from '../../prisma/data/kalender-kerja.json';
import { daftarDariBerkas, dihitungLibur, type BarisLibur } from './hari-libur';
import { BAWAAN, type JamKerja } from './pengaturan-aturan';

export type KalenderKerja = {
  hari: number[];
  mulaiMenit: number;
  selesaiMenit: number;
  /** Istirahat yang tidak dihitung (menit sejak tengah malam WIB); null = tanpa potongan. */
  istirahat: { mulaiMenit: number; selesaiMenit: number } | null;
  libur: ReadonlySet<string>;
  tahun: ReadonlySet<string>;
};

const JAM_MS = 3_600_000;
const HARI_MS = 24 * JAM_MS;
const WIB_MS = 7 * JAM_MS;

function menit(teks: string): number {
  const [j, m] = teks.split(':').map(Number);
  return j * 60 + m;
}

export function kalenderDari(d: {
  jamKerja: { hari: number[]; mulai: string; selesai: string; potonganIstirahat?: boolean; istirahat?: { mulai: string; selesai: string } };
  libur: Record<string, { nasional: string[]; cutiBersama: string[] }>;
}): KalenderKerja {
  const libur = new Set<string>();
  for (const t of Object.values(d.libur)) for (const x of [...t.nasional, ...t.cutiBersama]) libur.add(x);
  return {
    hari: d.jamKerja.hari,
    mulaiMenit: menit(d.jamKerja.mulai),
    selesaiMenit: menit(d.jamKerja.selesai),
    istirahat:
      d.jamKerja.potonganIstirahat && d.jamKerja.istirahat
        ? { mulaiMenit: menit(d.jamKerja.istirahat.mulai), selesaiMenit: menit(d.jamKerja.istirahat.selesai) }
        : null,
    libur,
    tahun: new Set(Object.keys(d.libur)),
  };
}

/**
 * Kalender dari DAFTAR libur (fitur #8, 3 Desember 2026) — bentuk yang sama
 * untuk database dan berkas cadangan. Jam kerja dari Pengaturan → Jam kerja
 * (`pengaturan`, 3 Desember 2026); tanpa argumen = bawaan (= berkas). Cuti bersama
 * "kantor tetap masuk" tidak masuk `libur`, tapi tahunnya tetap terhitung punya
 * daftar (`tahun`). Rumus jam kerja tidak berubah — hanya sumber angkanya.
 */
export function kalenderDariDaftar(daftar: readonly BarisLibur[], jam: JamKerja = BAWAAN.JAM_KERJA): KalenderKerja {
  const dasar = kalenderDari({
    jamKerja: { hari: jam.hari, mulai: jam.mulai, selesai: jam.selesai, potonganIstirahat: jam.istirahat !== null, istirahat: jam.istirahat ?? undefined },
    libur: {},
  });
  return {
    ...dasar,
    libur: new Set(daftar.filter(dihitungLibur).map((b) => b.tanggal)),
    tahun: new Set(daftar.map((b) => b.tanggal.slice(0, 4))),
  };
}

/** Daftar libur dari berkas data (cadangan kalau database kosong / gagal dibaca). */
export const DAFTAR_LIBUR_BERKAS: readonly BarisLibur[] = daftarDariBerkas(data.libur);

/** Kalender bawaan dari berkas data — CADANGAN; server memakai `muatKalender()` (database menang). */
export const KALENDER_BAWAAN: KalenderKerja = kalenderDari(data);

/**
 * Batas "diam terlalu lama" (K-E), dalam hari kerja — BAWAAN saja. Yang berlaku
 * dibaca dari Pengaturan → Batas "diam" (`muatPengaturan().BATAS_DIAM`).
 */
export const BATAS_DIAM: {
  inbox: number;
  prescreeningWa: number;
  psikotesBelumMulai: number;
  hasilMenungguKeputusan: number;
} = {
  inbox: BAWAAN.BATAS_DIAM.inbox,
  prescreeningWa: BAWAAN.BATAS_DIAM.prescreeningWa,
  psikotesBelumMulai: BAWAAN.BATAS_DIAM.psikotesBelumMulai,
  hasilMenungguKeputusan: BAWAAN.BATAS_DIAM.hasilMenungguKeputusan,
};

/** Jam kerja per hari — "1 hari kerja" di layar. */
export function jamPerHari(k: KalenderKerja = KALENDER_BAWAAN): number {
  const rehat = k.istirahat ? k.istirahat.selesaiMenit - k.istirahat.mulaiMenit : 0;
  return (k.selesaiMenit - k.mulaiMenit - rehat) / 60;
}

/** `YYYY-MM-DD` menurut WIB. */
export function tanggalWib(d: Date): string {
  return new Date(d.getTime() + WIB_MS).toISOString().slice(0, 10);
}

/** Hari kerja atau bukan (akhir pekan & hari libur bukan). */
export function hariKerja(tanggal: string, k: KalenderKerja = KALENDER_BAWAAN): boolean {
  const hari = new Date(`${tanggal}T00:00:00.000Z`).getUTCDay(); // 0 = Minggu
  return k.hari.includes(hari) && !k.libur.has(tanggal);
}

/**
 * Jam kerja di antara dua titik waktu (desimal). Jam terbalik → 0 (pemanggil
 * yang melaporkannya, bukan angka negatif).
 */
export function jamKerjaAntara(a: Date, b: Date, k: KalenderKerja = KALENDER_BAWAAN): number {
  const t0 = a.getTime();
  const t1 = b.getTime();
  if (!(t1 > t0)) return 0;
  let ms = 0;
  // Tengah malam WIB hari pertama, dalam UTC.
  let hari = Date.parse(`${tanggalWib(a)}T00:00:00.000Z`) - WIB_MS;
  for (let i = 0; hari < t1 && i < 4000; i++, hari += HARI_MS) {
    const tanggal = new Date(hari + WIB_MS).toISOString().slice(0, 10);
    if (!hariKerja(tanggal, k)) continue;
    const buka = hari + k.mulaiMenit * 60_000;
    const tutup = hari + k.selesaiMenit * 60_000;
    const x0 = Math.max(buka, t0);
    const x1 = Math.min(tutup, t1);
    if (x1 > x0) ms += x1 - x0;
    if (k.istirahat) {
      const r0 = Math.max(hari + k.istirahat.mulaiMenit * 60_000, x0);
      const r1 = Math.min(hari + k.istirahat.selesaiMenit * 60_000, x1);
      if (r1 > r0) ms -= r1 - r0;
    }
  }
  return ms / JAM_MS;
}

/** Jam kalender di antara dua titik waktu. Jam terbalik → 0. */
export function jamKalenderAntara(a: Date, b: Date): number {
  return Math.max(0, (b.getTime() - a.getTime()) / JAM_MS);
}

/** Hari kerja (desimal) sejak `a` — dasar "diam lebih dari N hari kerja". */
export function hariKerjaSejak(a: Date, sekarang: Date, k: KalenderKerja = KALENDER_BAWAAN): number {
  return jamKerjaAntara(a, sekarang, k) / jamPerHari(k);
}

/** Tahun di rentang ini yang hari liburnya belum ada di berkas. */
export function tahunTanpaLibur(a: Date, b: Date, k: KalenderKerja = KALENDER_BAWAAN): string[] {
  const hasil: string[] = [];
  for (let y = Number(tanggalWib(a).slice(0, 4)); y <= Number(tanggalWib(b).slice(0, 4)); y++) {
    if (!k.tahun.has(String(y))) hasil.push(String(y));
  }
  return hasil;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

/**
 * "Jam kerja & hari libur menurut Pengaturan per 3 Desember 2026" — Laporan lama
 * proses & Excel (3 Desember 2026; dulu "Hari libur menurut daftar aplikasi per …").
 * Tanggalnya perubahan terakhir hari libur ATAU jam kerja; belum pernah ada
 * perubahan tercatat (berkas cadangan + jam bawaan): tanpa tanggal.
 */
export function kalimatPerPengaturan(kal: { perubahanTerakhir: Date | null }): string {
  const t = kal.perubahanTerakhir;
  if (!t) return 'Jam kerja & hari libur menurut Pengaturan.';
  const w = new Date(t.getTime() + 7 * 3600_000);
  return `Jam kerja & hari libur menurut Pengaturan per ${w.getUTCDate()} ${BULAN[w.getUTCMonth()]} ${w.getUTCFullYear()}.`;
}
