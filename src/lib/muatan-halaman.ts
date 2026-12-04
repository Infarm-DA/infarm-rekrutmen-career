/**
 * Mengenali muatan halaman kandidat yang dipakai ULANG dari cache peramban/router
 * (4 Desember 2026, uji Preview 19) — murni, `cek:sesi`. Dipakai `SegarkanSaatKembali`.
 *
 * Setiap render server memberi id muatan baru. Id yang pertama kali terlihat dicatat
 * beserta jamnya. Id yang terlihat lagi LEBIH DARI `JEDA_MUATAN_MS` kemudian = halaman
 * itu dipasang ulang dari muatan lama (Back/Forward, cache router), jadi keadaannya
 * basi. Jeda itu ada karena React StrictMode (pengembangan) memanggil penyusun state
 * dua kali berturut-turut dalam milidetik yang sama — itu bukan muatan basi.
 *
 * Di server (`typeof window === 'undefined'`) tidak ada yang dicatat: catatan di modul
 * server akan bertambah terus untuk setiap kandidat.
 */
export const JEDA_MUATAN_MS = 1000;
const BATAS_CATATAN = 50;

const terlihat = new Map<string, number>();

export function muatanBasi(muatan: string, sekarangMs: number, diPeramban = typeof window !== 'undefined'): boolean {
  if (!diPeramban) return false;
  const pertama = terlihat.get(muatan);
  if (pertama === undefined) {
    terlihat.set(muatan, sekarangMs);
    if (terlihat.size > BATAS_CATATAN) {
      const tertua = terlihat.keys().next().value;
      if (tertua !== undefined) terlihat.delete(tertua);
    }
    return false;
  }
  return sekarangMs - pertama > JEDA_MUATAN_MS;
}

/** Untuk `cek:sesi` saja. */
export function lupakanMuatan(): void {
  terlihat.clear();
}
