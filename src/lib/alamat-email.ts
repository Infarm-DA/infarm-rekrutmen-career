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

/**
 * Batas panjang alamat pengirim IMAP yang DISIMPAN. Bukan batas sah — yang
 * lewat 254 huruf sudah tidak aman — melainkan supaya satu `From` rakitan
 * ratusan KB tidak ikut tersimpan dan tergambar di setiap daftar lamaran.
 */
export const BATAS_SIMPAN_ALAMAT_PENGIRIM = 500;

/**
 * Alamat pengirim lamaran yang ditarik dari IMAP (1 Desember 2026, tambal
 * pilah-advisory). Satu-satunya jalur masuk alamat yang dulu tidak melewati
 * `alamatEmailAman()`.
 *
 * Perlakuannya SENGAJA berbeda dari CSV & ketik manual, yang menolak: menolak
 * di sini berarti emailnya dilewati, `lastUid` maju, dan lamarannya tidak
 * pernah ditarik lagi — hilang diam-diam (keputusan pemilik 1 Desember 2026).
 * Jadi lamaran tetap dicatat dengan alamatnya, ditandai `aman: false`, dan
 * `kirim()` di mailer.ts menahan setiap surat ke alamat itu sampai HRD
 * membetulkannya lewat "Ubah data".
 *
 * Kosong tetap kosong (`email: ''`): kolom `applicant_email` wajib terisi,
 * jadi pemanggil melewatinya seperti sebelumnya.
 */
/**
 * Penahan di `kirim()` (mailer.ts): kalimat untuk "Surat belum terkirim" kalau
 * ada tujuan yang tidak aman, `null` kalau semua aman. Satu tujuan tidak aman =
 * seluruh surat ditahan — membuang satu penerima diam-diam sama saja dengan
 * surat yang tidak sampai tanpa catatan.
 *
 * Alamatnya ditampilkan tanpa karakter kendali (\r\n dll.) dan dipotong 80
 * huruf: yang ditahan justru alamat rakitan, dan kalimat ini tampil di layar.
 */
export function alasanTujuanTidakAman(ke: string, tembusan: readonly string[] = []): string | null {
  const salah = [ke, ...tembusan].filter((a) => !alamatEmailAman(a));
  if (salah.length === 0) return null;
  const tampil = salah
    .map((a) => {
      const bersih = a.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
      return bersih.length > 80 ? `${bersih.slice(0, 80)}…` : bersih || '(kosong)';
    })
    .join(', ');
  return `Surat ditahan aplikasi: alamat tujuan tidak aman (${tampil}). Betulkan alamatnya lewat "Ubah data", lalu kirim ulang.`;
}

export function alamatPengirimLamaran(alamat: string | null | undefined): { email: string; aman: boolean } {
  const email = (alamat ?? '').toLowerCase().trim().slice(0, BATAS_SIMPAN_ALAMAT_PENGIRIM);
  return { email, aman: email.length > 0 && alamatEmailAman(email) };
}
