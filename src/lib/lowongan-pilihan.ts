import type { StatusLowongan } from './lowongan';

/**
 * Lowongan yang DITUTUP tidak ditawarkan sebagai pilihan (M1, 23 Oktober 2026,
 * keputusan HRD). SATU aturan untuk setiap daftar pilihan dan saringan — tab
 * Lowongan, kolom "Dipakai di" tab Dokumen, Pindahkan ke Lolos CV, Ubah data &
 * posisi, Input lamaran, Template pesan, Gabungkan, saringan posisi Progress
 * rekrutmen, dan (M2b) saringan lowongan halaman Kandidat.
 *
 * Murni dan tanpa impor runtime: dipakai komponen `'use client'` maupun server.
 * `cek:lowongan` mengujinya, dan memindai bahwa setiap pemilih memakainya.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 *  - **"Ditutup" = `statusLowongan() === 'DITUTUP'`, yaitu saklar dimatikan
 *    HRD.** "Lewat tanggal tutup" TETAP ditawarkan: belum ada yang memutuskan
 *    apa pun atas lowongan itu, dan menyembunyikannya membuat lowongan yang
 *    lupa diperpanjang hilang dari layar tanpa ada yang menutupnya. Lencana
 *    amber "lewat tanggal tutup" tetap menandainya.
 *  - **Yang sudah terpasang tetap muncul** (`tetap`). Kandidat yang lowongannya
 *    sudah ditutup harus tetap terbaca dengan lowongannya — kalau pilihannya
 *    dibuang dari dropdown, "Ubah data" menyimpan posisi kosong tanpa ada yang
 *    memintanya.
 *  - **Datanya TIDAK disaring**, hanya daftar pilihannya. Daftar lowongan yang
 *    lengkap tetap dipakai untuk lencana, nama posisi di baris kandidat, dan
 *    paket tiap lamaran.
 */

/** Saringan Progress rekrutmen `?posisi=lowongan-ditutup` — semua lowongan ditutup sekaligus. */
export const POSISI_DITUTUP = 'lowongan-ditutup';

/**
 * Kueri yang hanya butuh lowongan DIBUKA (mis. pilihan jenjang & posisi di
 * halaman kandidat `/s/`). Setara `statusLowongan() !== 'DITUTUP'`, karena
 * DITUTUP hanya ditentukan saklar — tanggal tidak pernah membuatnya ditutup.
 * `cek:lowongan` mengunci kesetaraan itu.
 */
export const KUERI_LOWONGAN_DIBUKA = { isActive: true } as const;

export function lowonganDitutup(l: { status: StatusLowongan }): boolean {
  return l.status === 'DITUTUP';
}

/**
 * Daftar pilihan: lowongan yang dibuka, ditambah yang ditutup tapi id-nya ada
 * di `tetap` (yang sedang terpasang). Urutan masukan dipertahankan.
 */
export function opsiLowongan<T extends { id: string; status: StatusLowongan }>(
  daftar: readonly T[],
  tetap: readonly (string | null | undefined)[] = [],
): T[] {
  const ikut = new Set(tetap.filter((x): x is string => typeof x === 'string' && x !== ''));
  return daftar.filter((l) => !lowonganDitutup(l) || ikut.has(l.id));
}

/** Untuk daftar yang menampilkan yang ditutup terpisah ("N lowongan ditutup · Tampilkan"). */
export function pisahLowongan<T extends { status: StatusLowongan }>(
  daftar: readonly T[],
): { dibuka: T[]; ditutup: T[] } {
  return {
    dibuka: daftar.filter((l) => !lowonganDitutup(l)),
    ditutup: daftar.filter((l) => lowonganDitutup(l)),
  };
}

/** Sebutan pilihan yang ditutup tapi tetap muncul karena sedang terpasang. */
export function tandaPilihanDitutup(l: { status: StatusLowongan }): string {
  return lowonganDitutup(l) ? ' (ditutup)' : '';
}
