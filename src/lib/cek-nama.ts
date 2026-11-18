/**
 * "Cek nama" — nama pelamar yang tampak seperti NAMA AKUN email (26 Oktober
 * 2026, permintaan HRD). MURNI, diuji `npm run cek:subjek`; dipakai kolom
 * Pelamar dan jendela kirim.
 *
 * Pada subjek yang tidak sesuai aturan, nama diambil dari nama pengirim email
 * APA ADANYA (tanpa diubah huruf besar/kecilnya) — dan nama pengirim sering
 * nama akun ("dani.p99"), bukan nama orang. Tandanya hanya PERINGATAN: tidak
 * menghalangi apa pun, dan tidak mengubah data.
 *
 * Aturan pastinya — bertanda kalau SALAH SATU berlaku:
 *  1. nama kosong (yang tampil di kolom Pelamar alamat emailnya);
 *  2. memuat angka;
 *  3. memuat titik atau garis bawah;
 *  4. tanpa spasi (satu kata);
 *  5. ada huruf, dan semuanya huruf kecil;
 *  6. sama dengan bagian depan alamat email (besar-kecil huruf, spasi, titik,
 *     garis bawah, dan tanda hubung diabaikan) — KECUALI nama itu sudah
 *     berbentuk nama orang: dua kata atau lebih dan tidak huruf kecil semua
 *     (T058, 18 November 2026: "Budi Santoso" dari budi.santoso@ bukan nama akun).
 *
 * Tanda HILANG begitu HRD menyimpan "Ubah data" (`applications.nama_dicek_pada`
 * terisi) — termasuk kalau namanya memang satu kata ("Budi"): HRD sudah
 * melihatnya. Data lama tidak diubah; tandanya dihitung saat tampil.
 */

export type AlasanCekNama = 'kosong' | 'angka' | 'titik/garis bawah' | 'satu kata' | 'huruf kecil semua' | 'sama dengan alamat email';

const ratakan = (s: string) => s.toLowerCase().replace(/[\s._-]+/g, '');

export function alasanCekNama(nama: string | null | undefined, email: string | null | undefined): AlasanCekNama[] {
  const n = (nama ?? '').trim();
  if (!n) return ['kosong'];
  const alasan: AlasanCekNama[] = [];
  if (/\d/.test(n)) alasan.push('angka');
  if (/[._]/.test(n)) alasan.push('titik/garis bawah');
  if (!/\s/.test(n)) alasan.push('satu kata');
  if (/\p{L}/u.test(n) && n === n.toLowerCase()) alasan.push('huruf kecil semua');
  const lokal = (email ?? '').split('@')[0] ?? '';
  const bentukNamaOrang = /\s/.test(n) && n !== n.toLowerCase();
  if (lokal && !bentukNamaOrang && ratakan(n) === ratakan(lokal)) alasan.push('sama dengan alamat email');
  return alasan;
}

/** Bertanda "cek nama" — aturan di atas, kecuali HRD sudah menyimpan Ubah data. */
export function perluCekNama(a: {
  nama: string | null | undefined;
  email: string | null | undefined;
  namaDicek: boolean;
}): boolean {
  return !a.namaDicek && alasanCekNama(a.nama, a.email).length > 0;
}
