/**
 * Batas percobaan login HRD (BUG-007, keputusan pemilik 29 Oktober 2026).
 *
 * Murni dan tanpa impor — dipakai `auth.ts` (server) dan form login, diuji
 * `npm run cek:masuk`. Penyimpanannya tabel `percobaan_login`.
 *
 *   - 5 kali gagal untuk satu EMAIL dalam 15 menit → login email itu ditahan
 *     sampai percobaan tertuanya keluar dari jendela 15 menit (bukan kunci
 *     permanen). Login berhasil menghapus hitungan email itu.
 *   - 20 kali gagal dari satu IP dalam 15 menit → ditahan juga: satu orang yang
 *     mencoba banyak akun.
 *   - Pesan dan waktunya SAMA untuk email terdaftar maupun tidak — hitungannya
 *     memakai email apa adanya yang diketik, dan jalur "ditahan" tidak membaca
 *     tabel akun sama sekali (BUG-007 bagian pertama tidak dibuka kembali).
 *   - Baris lebih dari 24 jam dibuang saat login.
 */

export const JENDELA_LOGIN_MENIT = 15;
export const BATAS_GAGAL_EMAIL = 5;
export const BATAS_GAGAL_IP = 20;
export const SIMPAN_PERCOBAAN_JAM = 24;

export const PESAN_LOGIN_DITAHAN =
  'Terlalu banyak percobaan masuk yang gagal. Tunggu 15 menit, lalu coba lagi.';

export function loginDitahan(gagalEmail: number, gagalIp: number): boolean {
  return gagalEmail >= BATAS_GAGAL_EMAIL || gagalIp >= BATAS_GAGAL_IP;
}

/**
 * IP klien untuk hitungan per IP.
 *
 * Di Vercel: `x-forwarded-for` DITIMPA Vercel dan IP luar tidak diteruskan
 * ("we currently overwrite the X-Forwarded-For header and do not forward
 * external IPs. This restriction is in place to prevent IP spoofing" —
 * vercel.com/docs/headers/request-headers). `x-vercel-forwarded-for` isinya
 * sama dan tetap utuh walau ada proxy lain di depan Vercel, jadi ia didahulukan.
 * Yang diambil hanya alamat PERTAMA, dan hanya kalau bentuknya alamat IP.
 *
 * Di luar Vercel (laptop, `dev:staging`) tidak ada yang menimpa header itu —
 * siapa pun bisa mengirimnya — jadi header TIDAK dipercaya sama sekali dan
 * semua percobaan dihitung sebagai satu IP `lokal`.
 */
export function ipKlien(header: (nama: string) => string | null | undefined, diVercel: boolean): string {
  if (!diVercel) return 'lokal';
  const mentah = header('x-vercel-forwarded-for') ?? header('x-forwarded-for') ?? header('x-real-ip') ?? '';
  const pertama = mentah.split(',')[0]?.trim() ?? '';
  return /^[0-9a-fA-F:.]{2,64}$/.test(pertama) ? pertama : 'tidak-diketahui';
}
