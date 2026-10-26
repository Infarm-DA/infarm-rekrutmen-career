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
 *   versi aktif, rentang kategori tanpa deskripsi, tautan YouTube kosong, dan
 *   sejak 22 Oktober 2026: norma aktif yang tidak terbaca pencari, kalimat
 *   tafsir yang kosong, dan kombinasi tanda DISC tanpa rumus. Berubah sendiri
 *   begitu datanya berubah.
 * - **Dicatat tangan** di `prisma/data/kelengkapan-psikotes.json` — yang tidak
 *   bisa dibaca dari database. Diambil dari README "Belum dikerjakan"; tidak
 *   ada butir yang dikarang di sini. Sejak 22 Oktober 2026 kosong.
 *
 * Lebar gambar CFIT TIDAK lagi jadi butir (keputusan HRD K-P1, 22 Oktober
 * 2026): pindaian ulang tidak sedang ditunggu dari siapa pun. Penandanya tetap
 * ada di halaman Bank soal CFIT (amber di bawah 1.500 px).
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
  /** `merah` = data yang dibaca kandidat/HRD sudah keliru, bukan sekadar menunggu. Bawaan amber. */
  nada?: 'merah';
  /**
   * Alamat tempat membenahinya (26 Oktober 2026) — mis. tab Aturan profil DISC
   * tepat di bagian "Kombinasi belum ada aturan". Layar menulisnya "Benahi".
   */
  benahi?: string;
};

/** Alamat halaman Norma & tafsir per kode test — sama dengan `slugTafsir()`. */
const HALAMAN_TAFSIR: Record<string, string> = {
  PAPI: 'papi',
  DISC: 'disc',
  BELBIN: 'belbin',
  KRAEPELIN_KOTAK: 'kraepelin',
  CFIT: 'cfit',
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
 * Norma aktif yang nilainya TIDAK ditemukan pencari aplikasi (`toLookup`).
 * `salah` dari `nilaiTakDitemukan()` (`norma-cakupan.ts`) — pemeriksa yang sama
 * dengan `cek:norma` dan `periksa:norma`. Tafsir PAPI hilang 11 Agustus–22 Oktober
 * 2026 justru karena baris yang ada tidak terbaca pencarinya.
 */
export function butirNormaTakTerbaca(kode: string, nama: string, salah: readonly string[]): ButirKelengkapan | null {
  if (salah.length === 0) return null;
  return {
    kode,
    teks: `${nama}: ${salah.length} nilai di norma aktif tidak ditemukan pencari aplikasi (mis. ${salah.slice(0, 3).join(', ')}) — hasilnya tampil tanpa skor standar atau tanpa kalimat.`,
    ringkas: 'norma tidak terbaca',
    asal: 'HITUNG',
  };
}

/** Asal versi norma yang dibuat LEWAT LAYAR (Tahap H5) — perbedaannya dari berkas repo disengaja. */
const ASAL_LAYAR = ['UNGGAH', 'UBAH_SEL'];

/**
 * Norma aktif yang berasal dari IMPOR BERKAS (terminal, atau import sebelum
 * Tahap H5 — `asal` kosong) tapi isinya TIDAK sama dengan berkas repo yang
 * sedang terbit. Itulah keadaan PAPI produksi 22 Oktober 2026: v3 lama
 * bertahan sementara berkasnya sudah memuat seluruh butir lembar HRD, dan
 * tidak satu pun butir panel menyalakannya.
 *
 * Versi yang dibuat lewat layar (unggah / ubah sel) memang boleh berbeda dari
 * berkas — keputusan HRD 22 Oktober 2026: bukan merah, cukup disebut siapa dan
 * kapan (`normaDiubahLewatLayar()`). Sidik berkas `null` (tidak terbaca di
 * server) = tidak dinilai, bukan ditebak.
 */
export function butirNormaBerbedaBerkas(n: {
  kode: string;
  nama: string;
  versi: number;
  asal: string | null;
  sidikAktif: string;
  sidikBerkas: string | null;
}): ButirKelengkapan | null {
  if (n.asal !== null && ASAL_LAYAR.includes(n.asal)) return null;
  if (n.sidikBerkas === null || n.sidikBerkas === n.sidikAktif) return null;
  return {
    kode: n.kode,
    teks: `${n.nama}: norma aktif (versi ${n.versi}, dari impor berkas) BERBEDA dari berkas norma di repo — hasil dihitung dengan isi lama. Impor ulang berkasnya sebagai versi baru, lalu periksa di halaman Norma.`,
    ringkas: 'norma ≠ berkas repo',
    asal: 'HITUNG',
    nada: 'merah',
  };
}

/** Asal versi TAFSIR yang dibuat lewat layar (1 November 2026). */
const ASAL_TAFSIR_LAYAR = ['UBAH_KALIMAT', 'UBAH_ATURAN', 'UNGGAH'];

/**
 * Pasangan `butirNormaBerbedaBerkas()` untuk TAFSIR (1 November 2026), aturan
 * yang sama: hanya versi dari IMPOR BERKAS (`BERKAS_REPO`) yang dinilai; versi
 * buatan layar memang boleh berbeda dari repo. Sidik berkas `null` = tidak
 * dinilai.
 */
export function butirTafsirBerbedaBerkas(n: {
  kode: string;
  nama: string;
  versi: number;
  asal: string;
  sidikAktif: string;
  sidikBerkas: string | null;
}): ButirKelengkapan | null {
  if (ASAL_TAFSIR_LAYAR.includes(n.asal)) return null;
  if (n.sidikBerkas === null || n.sidikBerkas === n.sidikAktif) return null;
  return {
    kode: n.kode,
    teks: `${n.nama}: tafsir berlaku (versi ${n.versi}, dari impor berkas) BERBEDA dari berkas tafsir di repo — hasil memakai kalimat/aturan lama. Impor ulang berkasnya (npm run import:tafsir), lalu periksa di halaman Norma & tafsir.`,
    ringkas: 'tafsir ≠ berkas repo',
    asal: 'HITUNG',
    nada: 'merah',
  };
}

/** Apakah versi norma dibuat lewat layar (unggah / ubah sel). */
export function normaDiubahLewatLayar(asal: string | null): boolean {
  return asal !== null && ASAL_LAYAR.includes(asal);
}

/** Bahan pemeriksa "kalimat tafsir kosong" — tiap bagian hanya diisi untuk test yang memakainya. */
export type TafsirUntukKelengkapan = {
  /**
   * PAPI & Belbin: dimensi yang muncul di bank soal, dan rujukan kalimatnya
   * (`dimension_references`). `wajib` = isian yang harus ada per dimensi.
   */
  dimensi?: {
    soal: readonly string[];
    rujukan: readonly { dimension: string; name: string; description: string | null; strengths: readonly string[]; weaknesses: readonly string[] }[];
    wajib: readonly ('nama' | 'keterangan' | 'kekuatan' | 'kelemahan')[];
  };
  /** DISC: nomor rumus profil dan isi profilnya. */
  profil?: {
    rumus: readonly number[];
    rujukan: readonly { profileNumber: number; personality: string; description: string | null }[];
  };
  /** Kraepelin kotak: skala 1..maks, setiap pasangan harus punya interpretasi. */
  kombinasi?: { maks: number; ada: (ketelitian: number, kecepatan: number) => boolean };
  /** CFIT: tiap hasil yang bisa keluar dari norma aktif harus jatuh ke satu kategori. */
  kategoriIq?: { hasil: readonly { iq: number | null; iqTeks: string | null }[]; ada: (h: { iq: number | null; iqTeks: string | null }) => boolean };
};

/**
 * Tempat kalimat tafsir yang kosong atau tak bisa ditemukan — dihitung, tidak
 * ditulis tangan. Mengembalikan daftar masalah yang bisa dibaca orang; daftar
 * kosong = lengkap. Rentang kategori norma tanpa deskripsi tetap di
 * `butirTes()` (sudah ada sejak H4).
 */
export function tafsirKosong(t: TafsirUntukKelengkapan): string[] {
  const masalah: string[] = [];
  if (t.dimensi) {
    const peta = new Map(t.dimensi.rujukan.map((r) => [r.dimension, r]));
    const tanpa = [...new Set(t.dimensi.soal)].filter((d) => !peta.has(d));
    if (tanpa.length > 0) masalah.push(`${tanpa.length} dimensi tanpa keterangan (${tanpa.join(', ')})`);
    const isian = { nama: 'nama', keterangan: 'keterangan', kekuatan: 'kelebihan', kelemahan: 'kekurangan' } as const;
    for (const w of t.dimensi.wajib) {
      const kosong = t.dimensi.rujukan.filter((r) =>
        w === 'nama' ? !r.name.trim() : w === 'keterangan' ? !r.description?.trim() : (w === 'kekuatan' ? r.strengths : r.weaknesses).length === 0,
      );
      if (kosong.length > 0) masalah.push(`${kosong.length} dimensi tanpa ${isian[w]} (${kosong.map((r) => r.dimension).join(', ')})`);
    }
  }
  if (t.profil) {
    const peta = new Map(t.profil.rujukan.map((p) => [p.profileNumber, p]));
    const tanpa = t.profil.rumus.filter((n) => !peta.has(n));
    if (tanpa.length > 0) masalah.push(`${tanpa.length} rumus profil tanpa isi profil (No ${tanpa.join(', ')})`);
    const kosong = t.profil.rujukan.filter((p) => !p.personality.trim() || !p.description?.trim());
    if (kosong.length > 0) masalah.push(`${kosong.length} profil tanpa kepribadian/deskripsi (No ${kosong.map((p) => p.profileNumber).join(', ')})`);
  }
  if (t.kombinasi) {
    const tanpa: string[] = [];
    for (let k = 1; k <= t.kombinasi.maks; k++)
      for (let c = 1; c <= t.kombinasi.maks; c++) if (!t.kombinasi.ada(k, c)) tanpa.push(`${k}×${c}`);
    if (tanpa.length > 0) masalah.push(`${tanpa.length} kombinasi Ketelitian×Kecepatan tanpa interpretasi (${tanpa.slice(0, 5).join(', ')})`);
  }
  if (t.kategoriIq) {
    const tanpa = t.kategoriIq.hasil.filter((h) => !t.kategoriIq!.ada(h));
    if (tanpa.length > 0) masalah.push(`${tanpa.length} hasil IQ tanpa kategori (${tanpa.slice(0, 3).map((h) => h.iqTeks ?? h.iq).join(', ')})`);
  }
  return masalah;
}

export function butirTafsirKosong(kode: string, nama: string, masalah: readonly string[]): ButirKelengkapan | null {
  if (masalah.length === 0) return null;
  return {
    kode,
    teks: `${nama}: kalimat tafsir belum lengkap — ${masalah.join('; ')}. Hasilnya tampil tanpa kalimat di tempat itu.`,
    ringkas: 'kalimat tafsir kosong',
    asal: 'HITUNG',
    ...(HALAMAN_TAFSIR[kode] ? { benahi: `/hrd/psikotes/norma/${HALAMAN_TAFSIR[kode]}?tab=tafsir` } : {}),
  };
}

const DIMENSI_DISC = ['D', 'I', 'S', 'C'] as const;

/**
 * Pola tanda DISC (16 kemungkinan, "> 0" / "≤ 0" per dimensi) yang TIDAK
 * dicakup satu pun rumus profil. Audit 22 Oktober 2026 membuktikan dua pola
 * (`++++`, `−−−−`) bisa dicapai jawaban sungguhan di ketiga Line — jadi ini
 * dihitung dari rumus di database, bukan dicatat tangan.
 *
 * Hanya TANDA yang diperiksa. Syarat urutan di dalam satu pola (mis. `I ≥ D`)
 * terbukti menutup semua kemungkinan untuk 40 rumus HRD (enumerasi audit),
 * tapi tidak diperiksa di sini.
 */
export function polaDiscTanpaRumus(rumus: readonly { signs: Readonly<Record<string, string>> }[]): string[] {
  const hasil: string[] = [];
  for (let m = 0; m < 16; m++) {
    const tanda = DIMENSI_DISC.map((_, i) => ((m >> (3 - i)) & 1 ? '>0' : '<=0'));
    const tercakup = rumus.some((r) => DIMENSI_DISC.every((d, i) => r.signs[d] === tanda[i]));
    if (!tercakup) hasil.push(DIMENSI_DISC.map((d, i) => `${d}${tanda[i] === '>0' ? '+' : '−'}`).join(' '));
  }
  return hasil;
}

export function butirDiscTanpaRumus(kode: string, nama: string, pola: readonly string[]): ButirKelengkapan | null {
  if (pola.length === 0) return null;
  return {
    kode,
    teks: `${nama}: ${pola.length} kombinasi tanda belum punya rumus profil (${pola.join(' · ')}) — Line yang jatuh ke sana tampil tanpa profil dan diberi peringatan "perlu penilaian psikolog".`,
    // Polanya disebut di lencana juga (26 Oktober 2026) — "2 kombinasi" saja
    // tidak memberi tahu yang mana.
    ringkas: `${pola.length} kombinasi belum ada aturannya: ${pola.join(' · ')}`,
    asal: 'HITUNG',
    benahi: '/hrd/psikotes/norma/disc?tab=aturan&saring=tanpa-aturan#tanpa-aturan',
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
