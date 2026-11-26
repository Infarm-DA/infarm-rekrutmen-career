import data from '../../prisma/data/kontak-hrd.json';
import { bacaNomor } from './whatsapp';

/**
 * Kontak tim rekrutmen yang tampil di halaman link mati — /t, /u, /s (T044,
 * keputusan pemilik 16 November 2026).
 *
 * Sejak 25 November 2026 sumbernya DUA, dan database menang: isian admin di
 * Pengguna → Kontak tim rekrutmen (`kontak-hrd-simpan.ts`, tanpa migrasi —
 * baris `catatan_pengaturan` jenis KONTAK_HRD), lalu berkas ini sebagai
 * cadangan selama admin belum pernah menyimpan. `npm run cek:whatsapp` tetap
 * GAGAL kalau berkas cadangannya kosong. Kontak yang kosong tidak pernah diganti
 * teks pengganti seperti "[nomor]": yang tampil `KALIMAT_TANPA_KONTAK`.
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

/**
 * Masalah isi berkas — dipakai `cek:whatsapp`. Kosong = tidak ada masalah.
 *
 * Sejak 25 November 2026 berkas ini CADANGAN: yang berlaku isian admin di
 * Pengguna → Kontak tim rekrutmen (`catatan_pengaturan` jenis KONTAK_HRD,
 * `kontak-hrd-simpan.ts`). Berkas KOSONG itu sah (keputusan pemilik, sebelum
 * rilis 27 Nov: alamat uji tidak boleh tampil) — kandidat lalu membaca
 * `KALIMAT_TANPA_KONTAK`. Yang ditolak hanya isian yang ADA tapi tidak terbaca:
 * itu salah ketik, dan diam-diam disembunyikan.
 */
export function masalahKontakHrd(isi: { email?: unknown; whatsapp?: unknown } = data): string[] {
  const k = bacaKontakHrd(isi);
  const terisi = (v: unknown) => typeof v === 'string' && v.trim() !== '';
  const salah: string[] = [];
  if (terisi(isi.email) && !k.email) salah.push('email kontak HRD di berkas cadangan tidak terbaca');
  if (TAMPILKAN_WHATSAPP && terisi(isi.whatsapp) && !k.whatsapp) salah.push('nomor WhatsApp kontak HRD di berkas cadangan tidak terbaca');
  return salah;
}

/**
 * Kontak untuk kandidat SEMENTARA EMAIL SAJA (keputusan pemilik 25 November
 * 2026). Nomor WhatsApp tetap dibaca dari berkas tapi tidak ditampilkan; begitu
 * ini dinyalakan, nomor contoh di `KONTAK_DUMMY` tetap tidak pernah tampil.
 */
export const TAMPILKAN_WHATSAPP: boolean = false;

/** Kalimat netral saat kontak kosong / tidak terbaca — tanpa alamat atau nomor apa pun. */
export const KALIMAT_TANPA_KONTAK = 'Silakan balas email atau WhatsApp undangan Anda untuk menghubungi tim rekrutmen.';

const BATAS_EMAIL = 254;

/**
 * Yang BOLEH tampil di halaman link mati (/t, /s, /u). Satu aturan untuk halaman
 * kandidat dan contoh tampilan di kartu admin: email yang terbaca; nomor hanya
 * kalau `TAMPILKAN_WHATSAPP` menyala, terbaca, dan bukan nomor contoh.
 */
export function kontakUntukKandidat(isi: { email?: unknown; whatsapp?: unknown }): KontakHrd {
  const k = bacaKontakHrd(isi);
  const dummy = kontakMasihDummy(isi).length > 0;
  return { email: k.email, whatsapp: TAMPILKAN_WHATSAPP && !dummy ? k.whatsapp : null };
}

/**
 * Isian email admin (layar DAN server). Kosong = kontak dikosongkan (kandidat
 * membaca kalimat netral). Hanya spasi di tepi yang dibuang; alamat yang tidak
 * terbaca DITOLAK, bukan dibetulkan.
 */
export function periksaEmailKontak(teks: string): { ok: true; email: string | null } | { ok: false; alasan: string } {
  const t = teks.trim();
  if (!t) return { ok: true, email: null };
  if (t.length > BATAS_EMAIL) return { ok: false, alasan: 'Alamat email terlalu panjang.' };
  if (!POLA_EMAIL.test(t)) return { ok: false, alasan: 'Alamat email tidak terbaca. Contoh: rekrutmen@infarm.co.id' };
  return { ok: true, email: t };
}

/** Isi berkas cadangan apa adanya (untuk pembaca server yang jatuh ke berkas). */
export const KONTAK_BERKAS: { email?: unknown; whatsapp?: unknown } = data;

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
