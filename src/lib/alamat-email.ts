/**
 * Satu alamat email yang AMAN diserahkan ke nodemailer (28 Oktober 2026,
 * mitigasi advisory nodemailer@7 — lihat BUG-003 di BUG_AUDIT_REPORT.md).
 *
 * BUKAN pengetatan bentuk alamat. Validator di repo ini sengaja longgar
 * (`emailSah()` di screening.ts): aturan RFC 5322 yang lengkap menolak alamat
 * yang sebenarnya sah, dan yang dirugikan pelamar yang tidak bisa memperbaiki
 * apa pun. Yang ditolak di sini hanya karakter yang dibaca KHUSUS oleh pengurai
 * alamat nodemailer — komentar `( )`, kurung sudut `< >`, kutip `"`, pemisah
 * `, ;`, grup `:`, garis miring terbalik, kurung siku — beserta spasi dan `@`
 * ganda. Alamat sehari-hari tidak pernah memakainya.
 *
 * Kenapa itu cukup: advisory GHSA-cc9r-2j5m-2m83, GHSA-8c8m-p3m8-cjg8,
 * GHSA-m943-m63m-w62w, GHSA-85x2-q946-cp5h, dan GHSA-g73g-hqqh-jr95 semuanya
 * soal pengurai nodemailer membaca TUJUAN yang berbeda dari yang terbaca oleh
 * pemeriksa kita. Tanpa karakter-karakter itu, keduanya membaca alamat yang
 * sama — termasuk daftar izin tujuan staging (K2, `tujuanUjiDiizinkan()`).
 *
 * Murni dan tanpa impor: dipakai layar, route, importer, dan lingkungan.ts.
 */

/** Batas praktis panjang alamat (RFC 5321). */
export const BATAS_PANJANG_ALAMAT = 254;

const KARAKTER_PENGURAI = /[\s()<>",;:\\[\]]/;

export function alamatEmailAman(teks: string): boolean {
  const s = teks.trim();
  if (s.length === 0 || s.length > BATAS_PANJANG_ALAMAT) return false;
  if (KARAKTER_PENGURAI.test(s)) return false;
  const at = s.indexOf('@');
  if (at <= 0 || at !== s.lastIndexOf('@')) return false;
  // Domain berisi titik, tanpa titik di ujung atau berdempetan.
  return /^[^.]+(\.[^.]+)+$/.test(s.slice(at + 1));
}
