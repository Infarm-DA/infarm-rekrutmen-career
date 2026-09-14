/**
 * Kategori & interpretasi IQ CFIT — MURNI, tanpa database dan tanpa env.
 *
 * Diuji `npm run cek:hasil`.
 *
 * Isinya dari HRD (14 September 2026), disimpan sebagai BERKAS DATA di
 * `prisma/data/cfit-kategori.json` — bukan ditulis di sini. Mengganti batas,
 * sebutan, atau kalimat interpretasinya = sunting berkas itu, tanpa menyentuh
 * kode. Bedanya dari norma yang masuk lewat importer: berkas ini ikut terbit
 * bersama aplikasi, jadi perubahannya berlaku sesudah deploy, bukan sesudah
 * `import:*`.
 *
 * Kenapa DIHITUNG SAAT DITAMPILKAN, bukan disimpan di `summary` engine:
 * kategori cuma bacaan atas angka IQ yang sudah ada. Menyimpannya berarti
 * seluruh hasil lama harus dihitung ulang supaya ikut punya kategori, dan
 * kategori tersimpan yang basi setelah HRD mengubah kalimatnya tidak
 * memunculkan error apa pun.
 */

import data from '../../prisma/data/cfit-kategori.json';

export type KategoriCfit = {
  /** IQ terendah yang masuk kategori ini; `null` = kategori terbawah. */
  batasBawah: number | null;
  /** Tulisan rentangnya, apa adanya dari HRD — "140–169". */
  rentang: string;
  label: string;
  interpretasi: string;
};

/** Ambang batas IQ yang ditulis di sebelah angkanya — "80/90". */
export const AMBANG_CFIT: number = data.ambang;

/** Urut dari kategori TERTINGGI; yang terakhir `batasBawah: null`. */
export const KATEGORI_CFIT: readonly KategoriCfit[] = data.kategori;

/** "Catatan Penting untuk Pembaca Hasil (HRD & Leader)", apa adanya. */
export const CATATAN_CFIT: readonly string[] = data.catatan;

/**
 * Kategori untuk satu angka IQ.
 *
 * Dipilih kategori PERTAMA yang batas bawahnya terlampaui, bukan dicocokkan
 * dengan rentang dua ujung. Dengan begitu tidak ada angka yang jatuh di celah
 * antar kategori — celah seperti itu pernah ada di naskah HRD (">170" dan
 * "140–169" meninggalkan 170 sendiri), dan angka di celah tampil tanpa
 * kategori tanpa ada yang tahu kenapa.
 */
export function kategoriCfit(iq: number): KategoriCfit | null {
  for (const k of KATEGORI_CFIT) {
    if (k.batasBawah === null || iq >= k.batasBawah) return k;
  }
  return null;
}

export type BacaanCfit = {
  /** "80/90", atau "di bawah IQ 55/90" untuk hasil berupa batas. */
  skor: string;
  /** `null` kalau tidak bisa ditentukan — batas yang bunyinya tidak dikenal. */
  kategori: KategoriCfit | null;
};

/**
 * Membaca skor + kategori dari isi `summary` hasil CFIT.
 *
 * Tiga keadaan, sama dengan yang dibedakan engine-nya:
 *
 *   iq = 100              → "100/90", kategori dari angkanya
 *   iqTeks "di bawah…"    → kategori TERBAWAH; "di atas…" → TERTINGGI
 *   keduanya kosong       → `null` — tidak ada yang dikarang
 *
 * Batas dibaca dari bunyinya karena itulah satu-satunya keterangan arahnya di
 * `summary`. Bunyi yang tidak dikenal TIDAK ditebak: skornya tetap tampil,
 * kategorinya kosong. Kedua batas di tabel HRD (di bawah 55, di atas 183)
 * masing-masing sudah berada di dalam kategori ujungnya, jadi tidak ada angka
 * yang dikira-kira di sini.
 */
export function bacaKategoriCfit(s: { iq: number | null; iqTeks: string | null }): BacaanCfit | null {
  if (s.iq !== null) {
    return { skor: `${s.iq}/${AMBANG_CFIT}`, kategori: kategoriCfit(s.iq) };
  }
  if (!s.iqTeks) return null;

  const bunyi = s.iqTeks.trim().toLowerCase();
  const kategori = bunyi.startsWith('di bawah')
    ? kategoriCfit(Number.NEGATIVE_INFINITY)
    : bunyi.startsWith('di atas')
      ? kategoriCfit(Number.POSITIVE_INFINITY)
      : null;
  return { skor: `${s.iqTeks}/${AMBANG_CFIT}`, kategori };
}
