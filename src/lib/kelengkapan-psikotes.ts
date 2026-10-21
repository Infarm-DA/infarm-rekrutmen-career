import catatanTangan from '../../prisma/data/kelengkapan-psikotes.json';
import { KUNCI_VIDEO, videoBolehUntuk, type KunciVideo, type TesUntukVideo } from './video-instruksi';
import { idYoutubeDari } from './video-youtube';
import { LEBAR_MIN_GANTI } from './cfit-gambar-aturan';

/**
 * Panel Kelengkapan di Psikotes → Tes (Tahap H4, 25 Oktober 2026): hal yang
 * masih menunggu HRD atau psikolog. MURNI — masukannya disiapkan halaman;
 * diuji `cek:video` (butir video) dan `cek:simulasi` (sisanya).
 *
 * DUA asal, dan layar membedakannya:
 *
 * - **Dihitung** dari data — bank soal kosong, engine belum ada, norma tanpa
 *   versi aktif, rentang kategori tanpa deskripsi, tautan YouTube kosong, lebar
 *   gambar CFIT. Berubah sendiri begitu datanya berubah.
 * - **Dicatat tangan** di `prisma/data/kelengkapan-psikotes.json` — yang tidak
 *   bisa dibaca dari database ("soal Kraepelin bukan lembar resmi"). Diambil
 *   dari README "Belum dikerjakan"; tidak ada butir yang dikarang di sini.
 *
 * Yang SENGAJA tidak dihitung:
 * - "Tidak ada tabel norma sama sekali": Belbin (ipsatif) dan Kraepelin bentuk
 *   kolom memang dirancang tanpa norma — menandainya berarti menuntut angka
 *   yang tidak pernah ada.
 * - "Norma tanpa baris kategori": DISC sengaja tanpa kategori (dijawab HRD
 *   11 Agustus 2026), dan kategori CFIT ada di berkasnya sendiri.
 * - Sel konversi DISC yang kosong di CSV: importer tidak membuat barisnya, jadi
 *   database tidak bisa membedakannya dari sel yang memang tidak ada.
 */

/** Lebar minimal gambar soal CFIT — sasaran pindaian ulang (mockup PS-Tes). */
export const LEBAR_MIN_GAMBAR_CFIT = LEBAR_MIN_GANTI;

export type ButirKelengkapan = {
  /** Kode test yang bersangkutan; `null` = berlaku umum. */
  kode: string | null;
  /** Kalimat di panel. */
  teks: string;
  /** Kalimat pendek di kolom Kelengkapan baris tesnya. */
  ringkas: string;
  asal: 'HITUNG' | 'TANGAN';
  /** Tab tempat menindaklanjutinya, kalau ada di halaman ini. */
  ke?: 'video';
};

export type TesUntukKelengkapan = {
  kode: string;
  nama: string;
  jumlahSoal: number;
  adaEngine: boolean;
  /** Jumlah tabel norma (versi mana pun) dan yang aktif. */
  jumlahNorma: number;
  jumlahNormaAktif: number;
  /** Rentang KATEGORI pada norma aktif, dan yang deskripsinya kosong. */
  kategori: number;
  kategoriTanpaDeskripsi: number;
};

/** Butir yang dihitung dari definisi satu test. */
export function butirTes(t: TesUntukKelengkapan): ButirKelengkapan[] {
  const hasil: ButirKelengkapan[] = [];
  const tambah = (teks: string, ringkas: string) =>
    hasil.push({ kode: t.kode, teks: `${t.nama}: ${teks}`, ringkas, asal: 'HITUNG' });

  if (t.jumlahSoal === 0) tambah('bank soal masih kosong — jalankan importer test ini.', 'bank soal kosong');
  if (!t.adaEngine) tambah('belum ada engine scoring; hasilnya tidak akan bisa dihitung.', 'engine belum ada');
  if (t.jumlahNorma > 0 && t.jumlahNormaAktif === 0) {
    tambah('ada tabel norma, tapi tidak satu pun yang aktif.', 'tidak ada norma aktif');
  }
  if (t.kategoriTanpaDeskripsi > 0) {
    tambah(
      `${t.kategoriTanpaDeskripsi} dari ${t.kategori} rentang kategori norma belum punya teks deskripsi hasil.`,
      `${t.kategoriTanpaDeskripsi} deskripsi kosong`,
    );
  }
  return hasil;
}

/**
 * Kunci video yang DIPAKAI test aktif dan tautan YouTube-nya kosong.
 *
 * Kosong di sini berarti "tidak ada YouTube" — mungkin masih diputar dari
 * berkas Supabase (yang memakan kuota), mungkin tanpa video sama sekali. Tab
 * Video instruksi yang menyebut yang mana.
 */
export function videoKosong(
  tautan: Readonly<Record<KunciVideo, string | null>>,
  tesAktif: readonly TesUntukVideo[],
): KunciVideo[] {
  return KUNCI_VIDEO.filter(
    (k) => tesAktif.some((t) => videoBolehUntuk(k, t)) && !idYoutubeDari(tautan[k]),
  );
}

export function butirVideo(kosong: readonly KunciVideo[]): ButirKelengkapan | null {
  if (kosong.length === 0) return null;
  return {
    kode: null,
    teks: `${kosong.length} tautan YouTube video instruksi masih kosong — diputar dari berkas Supabase kalau ada (memakan kuota), kalau tidak tanpa video.`,
    ringkas: `${kosong.length} video tanpa YouTube`,
    asal: 'HITUNG',
    ke: 'video',
  };
}

/**
 * Gambar soal CFIT yang lebarnya di bawah sasaran. `lebar` urut nomor soal;
 * `null` = berkasnya tidak terbaca. Angkanya dibaca dari berkas, bukan ditulis.
 */
export function butirGambarCfit(kode: string, lebar: readonly (number | null)[]): ButirKelengkapan | null {
  if (lebar.length === 0) return null;
  const terbaca = lebar.filter((x): x is number => x !== null);
  const takTerbaca = lebar.length - terbaca.length;
  const kecil = terbaca.filter((x) => x < LEBAR_MIN_GAMBAR_CFIT);
  if (takTerbaca === lebar.length) {
    return {
      kode,
      teks: `Lebar gambar soal CFIT tidak terbaca (${lebar.length} berkas).`,
      ringkas: 'lebar gambar tidak terbaca',
      asal: 'HITUNG',
    };
  }
  if (kecil.length === 0 && takTerbaca === 0) return null;
  const bagian: string[] = [];
  if (kecil.length > 0) {
    bagian.push(
      `${kecil.length} dari ${lebar.length} gambar soal CFIT di bawah ${LEBAR_MIN_GAMBAR_CFIT.toLocaleString('id-ID')} piksel (terlebar ${Math.max(...kecil)} piksel) — menunggu pindaian ulang`,
    );
  }
  if (takTerbaca > 0) bagian.push(`${takTerbaca} berkas tidak terbaca`);
  return {
    kode,
    teks: `${bagian.join('; ')}.`,
    ringkas: kecil.length > 0 ? 'gambar perlu dipindai ulang' : 'ada gambar tak terbaca',
    asal: 'HITUNG',
  };
}

/**
 * Butir tulis tangan, diperiksa saat dibaca: baris yang bentuknya keliru
 * dibuang, bukan membuat halaman gagal dibuka.
 */
export function butirTangan(isi: unknown = catatanTangan): ButirKelengkapan[] {
  const daftar = (isi as { butir?: unknown } | null)?.butir;
  if (!Array.isArray(daftar)) return [];
  return daftar.flatMap((b) => {
    const x = b as { kode?: unknown; teks?: unknown; ringkas?: unknown };
    if (typeof x.teks !== 'string' || x.teks.trim() === '') return [];
    return [
      {
        kode: typeof x.kode === 'string' && x.kode.trim() ? x.kode.trim() : null,
        teks: x.teks.trim(),
        ringkas: typeof x.ringkas === 'string' && x.ringkas.trim() ? x.ringkas.trim() : x.teks.trim(),
        asal: 'TANGAN' as const,
      },
    ];
  });
}
