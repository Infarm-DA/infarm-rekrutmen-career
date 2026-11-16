import { join, resolve } from 'node:path';

/**
 * Folder keluaran BERTANGGAL untuk satu lari uji (16 November 2026): artefak
 * Playwright, laporan json, dan tangkapan layar lari ini masuk ke
 * `uji/hasil/<nama>-<YYYY-MM-DD-HHmmss WIB>/`, bukan ke nama tetap yang ditimpa
 * (dan dikosongkan Playwright) setiap lari.
 *
 * Dipanggil config Playwright saat dimuat; hasilnya disimpan di env
 * `UJI_KELUARAN_LARI` supaya pekerja Playwright — yang mewarisi env proses
 * utama — dan spek memakai folder yang SAMA. Isi env itu sendiri untuk memilih
 * folder lain.
 */
export function folderLari(nama: string): string {
  if (!process.env.UJI_KELUARAN_LARI) {
    const stempel = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 19).replace('T', '-').replace(/:/g, '');
    process.env.UJI_KELUARAN_LARI = resolve(__dirname, '..', 'hasil', `${nama}-${stempel}`);
  }
  return process.env.UJI_KELUARAN_LARI;
}

/** Sub-folder lari ini kalau config sudah memasangnya; kalau tidak, jalur lama. */
export function diLari(sub: string, lama: string): string {
  return process.env.UJI_KELUARAN_LARI ? join(process.env.UJI_KELUARAN_LARI, sub) : lama;
}
