/**
 * Hari libur dari database (fitur #8, 3 Desember 2026, keputusan pemilik) —
 * aturan MURNI, dipakai layar DAN server, diuji `npm run cek:durasi`.
 *
 * Tanggal selalu TEKS `YYYY-MM-DD` (kolom DATE). Tidak pernah digeser WIB: yang
 * disimpan tanggal kalender, bukan titik waktu — menggesernya memindahkan libur
 * satu hari.
 *
 * Cuti bersama yang ditandai "Kantor tetap masuk" TETAP tersimpan (dan tampil
 * berlencana "Kantor masuk"), tapi dihitung hari kerja. Menghapus barisnya
 * menghilangkan jejak bahwa hari itu cuti bersama nasional.
 */

export const JENIS_LIBUR = ['NASIONAL', 'CUTI_BERSAMA', 'LIBUR_KANTOR'] as const;
export type JenisLibur = (typeof JENIS_LIBUR)[number];

export const LABEL_JENIS_LIBUR: Record<JenisLibur, string> = {
  NASIONAL: 'Nasional',
  CUTI_BERSAMA: 'Cuti bersama',
  LIBUR_KANTOR: 'Libur kantor',
};

export type AsalLibur = 'ISI_AWAL' | 'ADMIN';

/** Satu baris daftar libur — bentuk yang sama untuk server, layar, dan cadangan berkas. */
export type BarisLibur = {
  tanggal: string;
  jenis: JenisLibur;
  nama: string | null;
  kantorMasuk: boolean;
};

export function jenisSah(v: unknown): v is JenisLibur {
  return typeof v === 'string' && (JENIS_LIBUR as readonly string[]).includes(v);
}

/** Libur yang benar-benar meniadakan hari kerja. */
export function dihitungLibur(b: Pick<BarisLibur, 'jenis' | 'kantorMasuk'>): boolean {
  return !(b.jenis === 'CUTI_BERSAMA' && b.kantorMasuk);
}

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const POLA_TANGGAL = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Tanggal ada di kalender (2026-02-31 ditolak, bukan digeser). */
export function tanggalSah(t: string): boolean {
  const m = POLA_TANGGAL.exec(t);
  if (!m) return false;
  const d = new Date(`${t}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === t;
}

function hariKe(t: string): number {
  return new Date(`${t}T00:00:00.000Z`).getUTCDay();
}

/** "Jumat" */
export function namaHariLibur(t: string): string {
  return HARI[hariKe(t)];
}

/** Sabtu/Minggu — tetap disimpan, tapi tidak mengubah hitungan. */
export function akhirPekan(t: string): boolean {
  const h = hariKe(t);
  return h === 0 || h === 6;
}

/** "1 Jan 2027" */
export function tulisTanggalLibur(t: string): string {
  const [y, m, d] = t.split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
}

/** "Jum, 24 Des 2027" */
export function tulisTanggalPendek(t: string): string {
  return `${HARI_PENDEK[hariKe(t)]}, ${tulisTanggalLibur(t)}`;
}

/**
 * Tulisan kolom Sumber (keputusan pemilik 3 Desember 2026): isi awal tampil
 * "SKB (isi awal)" — kalimat panjang dari berkas tetap tersimpan, untuk tooltip;
 * baris admin tampil sumber yang diketik, atau "Ditambah admin" kalau kosong.
 */
export function sebutanSumber(b: { asal: string; sumber: string | null }): string {
  if (b.asal === 'ISI_AWAL') return 'SKB (isi awal)';
  return b.sumber?.trim() || 'Ditambah admin';
}

export const BATAS_NAMA_LIBUR = 120;
export const BATAS_SUMBER_LIBUR = 500;

export type IsianLibur = {
  tanggal: string;
  jenis: string;
  nama?: string | null;
  sumber?: string | null;
  kantorMasuk?: boolean;
};

/** Isian yang sudah dirapikan, atau daftar masalah. Satu pemeriksa untuk layar & route. */
export function periksaIsianLibur(
  x: IsianLibur,
): { ok: true; nilai: { tanggal: string; jenis: JenisLibur; nama: string | null; sumber: string | null; kantorMasuk: boolean } } | { ok: false; masalah: string[] } {
  const masalah: string[] = [];
  const tanggal = (x.tanggal ?? '').trim();
  if (!tanggal) masalah.push('Tanggal wajib diisi.');
  else if (!tanggalSah(tanggal)) masalah.push('Tanggal tidak ada di kalender.');
  if (!jenisSah(x.jenis)) masalah.push('Pilih jenis hari libur.');
  const nama = x.nama?.trim() || null;
  const sumber = x.sumber?.trim() || null;
  if (nama && nama.length > BATAS_NAMA_LIBUR) masalah.push(`Nama paling panjang ${BATAS_NAMA_LIBUR} huruf.`);
  if (sumber && sumber.length > BATAS_SUMBER_LIBUR) masalah.push(`Sumber paling panjang ${BATAS_SUMBER_LIBUR} huruf.`);
  if (masalah.length) return { ok: false, masalah };
  const jenis = x.jenis as JenisLibur;
  // Hanya cuti bersama yang bisa "kantor tetap masuk" — yang lain dipaksa false.
  return { ok: true, nilai: { tanggal, jenis, nama, sumber, kantorMasuk: jenis === 'CUTI_BERSAMA' && x.kantorMasuk === true } };
}

/** Kalimat tanggal kembar — ditolak, bukan ditimpa. */
export function kalimatTanggalKembar(t: string): string {
  return `${tulisTanggalPendek(t)} sudah ada di daftar. Ubah baris yang ada.`;
}

/**
 * Ringkasan di kaki jendela Tambah/Ubah. Tanggal yang sudah lewat menambah
 * "Angka waktu periode itu ikut berubah." (hari ini dihitung belum lewat).
 */
export function ringkasanIsianLibur(a: { tanggal: string; jenis: string; kantorMasuk: boolean; hariIni: string }): string | null {
  if (!tanggalSah(a.tanggal)) return null;
  const tgl = tulisTanggalPendek(a.tanggal);
  const masuk = a.jenis === 'CUTI_BERSAMA' && a.kantorMasuk;
  const pokok = masuk
    ? `${tgl} tetap dihitung hari kerja (kantor masuk).`
    : `${tgl} jadi hari libur. Tombol cepat jadwal dan hitungan jam kerja melewati tanggal ini.`;
  return a.tanggal < a.hariIni ? `${pokok} Angka waktu periode itu ikut berubah.` : pokok;
}

/**
 * Kalimat kotak kuning di jendela jadwal: "Sel, 17 Agu 2027 hari libur
 * (Nasional · Hari Kemerdekaan RI). Jadwal tetap bisa disimpan." Tanpa nama:
 * "(Nasional)". Hari kerja → null. Cuti bersama "kantor masuk" bukan libur.
 */
export function peringatanJadwalLibur(tanggal: string, daftar: readonly BarisLibur[]): string | null {
  const b = daftar.find((x) => x.tanggal === tanggal);
  if (!b || !dihitungLibur(b)) return null;
  const isi = [LABEL_JENIS_LIBUR[b.jenis], b.nama?.trim()].filter(Boolean).join(' · ');
  return `${tulisTanggalPendek(tanggal)} hari libur (${isi}). Jadwal tetap bisa disimpan.`;
}

/**
 * Pengingat Desember (1 Des–31 Jan): Desember → tahun depan, Januari → tahun
 * berjalan; tampil selama tahun itu belum punya SATU baris pun. `hariIni` WIB.
 */
export function tahunPengingat(hariIni: string, tahunAda: ReadonlySet<string>): string | null {
  const [y, m] = hariIni.split('-').map(Number);
  const sasaran = m === 12 ? String(y + 1) : m === 1 ? String(y) : null;
  if (!sasaran) return null;
  return tahunAda.has(sasaran) ? null : sasaran;
}

/** Daftar libur dari berkas cadangan (`kalender-kerja.json`), bentuk yang sama dengan database. */
export function daftarDariBerkas(libur: Record<string, { nasional: string[]; cutiBersama: string[] }>): BarisLibur[] {
  const hasil: BarisLibur[] = [];
  for (const t of Object.values(libur)) {
    for (const x of t.nasional) hasil.push({ tanggal: x, jenis: 'NASIONAL', nama: null, kantorMasuk: false });
    for (const x of t.cutiBersama) hasil.push({ tanggal: x, jenis: 'CUTI_BERSAMA', nama: null, kantorMasuk: false });
  }
  return hasil.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
}
