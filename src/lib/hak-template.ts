/**
 * Hak ubah template pesan (putaran 3, 3 Desember 2026 — keputusan pemilik #10,
 * mockup `mockup-fitur-berikutnya/TemplateHrdBiasa` & `KirimHrdBiasa`).
 *
 * HRD biasa hanya boleh MENYIMPAN template prescreening — lewat WhatsApp (per
 * lowongan) maupun lewat aplikasi (`/s/`). Semua jenis lain — Undangan psikotes &
 * tes teknis, Tes teknis (alur lama), Undangan interview (email & WhatsApp),
 * Tidak lolos, Surat internal — admin saja.
 *
 * Murni (tanpa impor), dipakai route (yang MENJAGA, 403) dan layar (yang
 * menyembunyikan tombol). Suntingan SEKALI PAKAI di jendela kirim tidak
 * menyimpan template apa pun, jadi tetap boleh untuk semua HRD — aturan ini
 * hanya untuk penyimpanan. Diuji `npm run cek:undangan`.
 */

/** Semua jenis yang bisa disimpan sebagai template di aplikasi ini. */
export type JenisTemplateHak =
  | 'PRESCREENING'
  | 'PRESCREENING_WA'
  | 'PSIKOTES'
  | 'UJIAN'
  | 'PENOLAKAN'
  | 'UNDANGAN_INTERVIEW'
  | 'SURAT_INTERNAL';

/** Jenis yang juga boleh disimpan HRD biasa. Daftar tertutup: jenis baru = admin. */
export const JENIS_TEMPLATE_HRD_BIASA: readonly JenisTemplateHak[] = ['PRESCREENING', 'PRESCREENING_WA'];

/**
 * Boleh menyimpan (membuat, mengubah, menyalakan/mematikan, menghapus, menyalin)
 * template jenis ini? Peran yang tidak dikenal diperlakukan HRD biasa — arah
 * salah yang aman.
 */
export function bolehUbahTemplate(peran: string | null | undefined, jenis: string): boolean {
  if (peran === 'ADMIN') return true;
  return (JENIS_TEMPLATE_HRD_BIASA as readonly string[]).includes(jenis);
}

/** Jawaban route (403) untuk HRD biasa yang mencoba menyimpan template admin. */
export const PESAN_TEMPLATE_HANYA_ADMIN =
  'Hanya admin yang bisa mengubah template ini. Anda tetap bisa menyunting pesan untuk satu kali kirim di jendela kirim.';

/** Kotak bergembok di Template pesan (HRD biasa, jenis selain prescreening) — persis mockup. */
export const KOTAK_HANYA_ADMIN = {
  tebal: 'Hanya admin yang bisa mengubah template ini.',
  sisa: 'Anda tetap bisa menyunting pesan untuk satu kali kirim di jendela kirim.',
} as const;

/** Pengganti fieldset "Suntingan ini berlaku untuk" di jendela kirim (HRD biasa) — persis mockup. */
export const KALIMAT_SUNTINGAN_SEKALI = {
  tebal: 'Suntingan ini hanya untuk pengiriman ini.',
  sisa: 'Template tidak berubah — hanya admin yang bisa memperbaruinya di Template pesan.',
} as const;
