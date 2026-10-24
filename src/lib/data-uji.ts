/**
 * Pengenal lamaran DATA UJI / PERCOBAAN — tidak ikut dihitung di angka waktu
 * halaman Kandidat (M2b). Dipindah apa adanya dari `scripts/riwayat-isi-awal.ts`
 * (M2a) supaya skrip itu dan halaman membaca aturan yang SAMA. Murni.
 *
 * Nama kosong / "Tanpa nama" SENDIRIAN tidak pernah menggolongkan lamaran
 * sebagai uji: banyak pelamar sungguhan masuk tanpa nama pengirim di emailnya.
 *
 * **K-F (24 Oktober 2026): `hrd@infarm.co.id` BUKAN data uji.** Lamaran
 * dengan alamat itu hampir pasti CV pelamar sungguhan yang diteruskan HRD dari
 * kotak suratnya sendiri — diperlakukan sebagai pelamar sungguhan, dan jumlahnya
 * dilaporkan (`emailTerusanHrd()`) supaya alamat kandidatnya dibetulkan lewat
 * "Ubah data".
 */
export const EMAIL_TERUSAN_HRD = 'hrd@infarm.co.id';

export function emailTerusanHrd(email: string): boolean {
  return email.trim().toLowerCase() === EMAIL_TERUSAN_HRD;
}

export function dataUji(a: { nama: string | null; email: string; lowongan: string | null }): boolean {
  const nama = (a.nama ?? '').trim();
  const email = a.email.trim().toLowerCase();
  if (emailTerusanHrd(email)) return false;
  return (
    /^(uji|contoh)\b/i.test(nama) ||
    /fiqih\s*trial/i.test(nama) ||
    /@contoh\.test$/.test(email) ||
    // Akun tim (keputusan user 23 Oktober 2026): alamat percobaan data analyst
    // dan seluruh alamat internal Infarm.
    email === 'infarmdataanalyst@gmail.com' ||
    /@infarm\.(co\.)?id$/.test(email) ||
    /posisi untuk trial/i.test(a.lowongan ?? '')
  );
}
