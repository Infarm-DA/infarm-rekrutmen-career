import data from '../../prisma/data/kontak-hrd.json';
import { bacaNomor } from './whatsapp';

/**
 * Kontak tim rekrutmen yang tampil di halaman link mati — /t, /u, /s (T044,
 * keputusan pemilik 16 November 2026).
 *
 * BERKAS, bukan pengaturan di database: diisi lewat commit, dan
 * `npm run cek:whatsapp` GAGAL ("kontak HRD belum diisi") selama berkasnya
 * kosong, supaya rilis tertahan. Halaman yang membacanya TIDAK menampilkan
 * kalimat kontak sama sekali selama kosong — tidak ada teks pengganti seperti
 * "[nomor]" yang bisa sampai ke kandidat.
 *
 * Murni (impor JSON statis, tanpa env, tanpa database). Nomor dibaca
 * `bacaNomor()` yang sama dengan tombol WhatsApp; yang tidak terbaca dianggap
 * tidak ada (dan cek-nya gagal).
 */
export type KontakHrd = {
  email: string | null;
  whatsapp: { tampil: string; tautan: string } | null;
};

const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function bacaKontakHrd(isi: { email?: unknown; whatsapp?: unknown } = data): KontakHrd {
  const email = typeof isi.email === 'string' && POLA_EMAIL.test(isi.email.trim()) ? isi.email.trim() : null;
  const n = typeof isi.whatsapp === 'string' ? bacaNomor(isi.whatsapp) : null;
  return {
    email,
    whatsapp: n && n.ok ? { tampil: n.tampil, tautan: `https://wa.me/${n.e164}` } : null,
  };
}

/** Masalah isi berkas — dipakai `cek:whatsapp`. Kosong = lengkap. */
export function masalahKontakHrd(isi: { email?: unknown; whatsapp?: unknown } = data): string[] {
  const k = bacaKontakHrd(isi);
  const salah: string[] = [];
  if (!k.email && !k.whatsapp) return ['kontak HRD belum diisi'];
  if (!k.email) salah.push('email kontak HRD belum diisi atau tidak terbaca');
  if (!k.whatsapp) salah.push('nomor WhatsApp kontak HRD belum diisi atau tidak terbaca');
  return salah;
}

/**
 * Nomor/alamat yang diketahui DUMMY (uji Preview, keputusan pemilik 20 November
 * 2026). Bukan galat — uji sekarang tetap lolos — tapi `cek:whatsapp` mencetak
 * PERINGATAN RILIS selama salah satunya masih dipakai, supaya tidak ikut rilis.
 */
export const KONTAK_DUMMY = { whatsapp: ['6281234567890'] } as const;

/** Peringatan rilis: kosong = tidak ada isian dummy. */
export function kontakMasihDummy(isi: { email?: unknown; whatsapp?: unknown } = data): string[] {
  const n = typeof isi.whatsapp === 'string' ? bacaNomor(isi.whatsapp) : null;
  const e164 = n && n.ok ? n.e164 : null;
  return e164 && (KONTAK_DUMMY.whatsapp as readonly string[]).includes(e164)
    ? [`nomor WhatsApp kontak HRD (${isi.whatsapp}) masih DUMMY — ganti sebelum rilis`]
    : [];
}
