/**
 * Penyusun kolom STATUS di Progress rekrutmen (13 November 2026) — murni.
 *
 * Kolomnya 246px (isi 222px) di tabel pakem, paling tinggi DUA baris (50px);
 * yang melampauinya dulu terpotong tanpa tanda. Diukur di Chromium dengan font
 * Geist: "Diam N hari" hilang di Lolos CV & Psikotes, "Cek nama" dan
 * "Penilaian berubah" hilang di Interview, beberapa lencana terpotong di kanan.
 *
 * Sekarang susunannya diputuskan di sini, bukan diserahkan ke `flex-wrap`:
 *
 *   baris 1  lencana utama (+ lencana tetap baris 1) + penanda yang masih muat
 *   baris 2  lencana tetap baris 2 · keterangan kecil (terpotong "…") ·
 *            penanda sisanya · "+N" untuk yang tidak muat
 *
 * "+N" membawa tooltip berisi SEMUA yang disembunyikannya — tidak ada lagi
 * penanda yang hilang diam-diam.
 *
 * Lebar dihitung dari PERKIRAAN per jenis huruf, dikalibrasi atas lencana
 * Geist 12px tebal 600 (13 November 2026), sedikit di atas lebar sebenarnya —
 * salah ke arah itu cuma memindahkan satu penanda ke "+N", salah ke arah
 * sebaliknya memotongnya lagi.
 */

/** Lebar isi kolom Status: 246px dikurangi px-3 kiri-kanan (`KOLOM_PAKEM`). */
export const LEBAR_STATUS = 222;
const LEBAR_STATUS_DASAR = LEBAR_STATUS;
/** `gap-1.5`. */
export const JARAK = 6;
/** Ruang paling sempit yang disisakan untuk keterangan kecil sebelum "…". */
export const SUB_MIN = 60;

/** Perkiraan lebar teks Geist 12px tebal, tanpa padding. */
export function lebarTeks(teks: string): number {
  let w = 0;
  for (const c of teks) {
    if (/[0-9]/.test(c)) w += 8.3;
    else if (/[MW]/.test(c)) w += 11.5;
    else if (/[A-Z]/.test(c)) w += 8.6;
    else if (/[mw]/.test(c)) w += 10;
    else if (/[\sil.,:;·'/()!|]/.test(c)) w += 3.4;
    else w += 7;
  }
  return Math.ceil(w);
}

/** Lebar satu lencana (`px-[9px]` = 18px padding). */
export function lebarLencana(teks: string): number {
  return lebarTeks(teks) + 18;
}

/** Lebar sederet lencana berjarak `JARAK`; 0 kalau kosong. */
export function lebarDeret(teks: readonly string[]): number {
  return teks.length === 0 ? 0 : teks.reduce((w, t) => w + lebarLencana(t), 0) + JARAK * (teks.length - 1);
}

export type Penanda = {
  /** Kunci React. */
  kunci: string;
  teks: string;
  /** Kelas warna (`KELAS_LENCANA`). */
  kelas: string;
  /** Kalimat lengkap untuk tooltip. */
  judul?: string;
};

export type SusunanStatus = {
  baris1: Penanda[];
  baris2: Penanda[];
  /** Tidak muat — dikumpulkan di keping "+N". */
  lebih: Penanda[];
};

/**
 * Membagi penanda ke dua baris, URUT menurut prioritas yang diberikan
 * pemanggil (yang paling penting di depan). Urutannya tidak pernah dilompati:
 * penanda yang tidak muat menghentikan baris itu, supaya "Diam 8 hari" tidak
 * tergeser ke "+N" oleh "Cek nama" yang kebetulan lebih pendek.
 */
export function susunPenanda(o: {
  /** Lebar yang sudah terpakai di baris 1 (lencana utama + yang tetap); 0 kalau kosong. */
  baris1: number;
  /** Lebar yang sudah terpakai di baris 2 oleh lencana tetap; 0 kalau kosong. */
  baris2: number;
  /** Ada keterangan kecil di baris 2. */
  sub: boolean;
  penanda: readonly Penanda[];
  /** Tambahan lebar kolom Status (Lolos CV tanpa kolom khusus, 27 Nov 2026). */
  tambahLebar?: number;
}): SusunanStatus {
  const LEBAR_STATUS = LEBAR_STATUS_DASAR + (o.tambahLebar ?? 0);
  const baris1: Penanda[] = [];
  const baris2: Penanda[] = [];
  let i = 0;

  let sisa1 = o.baris1 > 0 ? LEBAR_STATUS - o.baris1 - JARAK : LEBAR_STATUS;
  while (i < o.penanda.length) {
    const w = lebarLencana(o.penanda[i].teks);
    if (w > sisa1) break;
    baris1.push(o.penanda[i]);
    sisa1 -= w + JARAK;
    i += 1;
  }

  let sisa2 = LEBAR_STATUS - (o.baris2 > 0 ? o.baris2 + JARAK : 0) - (o.sub ? SUB_MIN + JARAK : 0);
  const rest = o.penanda.slice(i);
  const lebarPlus = (n: number) => lebarLencana(`+${n}`) + JARAK;
  for (let k = 0; k < rest.length; k += 1) {
    const w = lebarLencana(rest[k].teks) + JARAK;
    const sisaSesudah = rest.length - k - 1;
    // Kalau masih ada yang tersisa sesudah ini, sisakan ruang untuk "+N".
    const cadangan = sisaSesudah > 0 ? lebarPlus(sisaSesudah) : 0;
    if (w + cadangan > sisa2) break;
    baris2.push(rest[k]);
    sisa2 -= w;
  }
  return { baris1, baris2, lebih: rest.slice(baris2.length) };
}
