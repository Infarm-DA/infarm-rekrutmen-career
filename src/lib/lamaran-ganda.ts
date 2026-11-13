/**
 * Lamaran lain dari EMAIL YANG SAMA (13 November 2026, permintaan HRD) — murni.
 *
 * Penarikan email hanya menolak pesan yang SAMA (Message-ID); dua email dari
 * satu alamat jadi dua lamaran, dan sebelum ini tidak ada satu layar pun yang
 * menyebutnya. Akibatnya satu orang bisa menerima dua link tes — dan IQ CFIT
 * yang dikerjakan kedua kalinya bukan lagi angka yang bisa disandingkan.
 *
 * Yang dilakukan cuma MENANDAI. Tidak ada yang digabung, ditolak, atau
 * disembunyikan otomatis: dua lamaran ke dua posisi bisa memang disengaja,
 * dan menggabungkannya menghapus satu jejak keputusan tanpa bisa dibatalkan.
 */
import { EMAIL_TERUSAN_HRD } from './data-uji';
import { masihBerjalan, type TabLamaran } from './tahap';

/**
 * Kunci pencocokan: huruf kecil, spasi tepi dibuang.
 *
 * `hrd@infarm.co.id` TIDAK dicocokkan (K-F, 24 Oktober 2026): alamat itu dipakai
 * untuk CV pelamar sungguhan yang diteruskan HRD dari kotak suratnya sendiri,
 * jadi puluhan orang berbeda berbagi satu alamat. Mencocokkannya menandai
 * mereka semua sebagai satu orang.
 */
export function kunciEmail(email: string | null | undefined): string | null {
  const k = (email ?? '').trim().toLowerCase();
  if (!k || k === EMAIL_TERUSAN_HRD) return null;
  return k;
}

/** Satu lamaran lain dari email yang sama, sebagaimana dikirim ke layar. */
export type LamaranLain = {
  id: string;
  /** Tab tempat lamaran itu sekarang — dihitung `tahapLamaran()`, bukan disimpan. */
  tab: TabLamaran;
  receivedAt: string;
  /** Sebutan posisi lewat `sebutanPosisi()`; `dipetakan` = pemetaan HRD, bukan ketikan. */
  posisi: string | null;
  dipetakan: boolean;
  /** Tahap tempat orangnya gugur/mundur, kalau tercatat. */
  tahapKeluar: TabLamaran | null;
  /** Label alasan tidak lolos, kalau ada kodenya. */
  alasan: string | null;
};

/**
 * Lamaran lain yang MASIH BERJALAN — dasar warna amber.
 *
 * Cadangan ikut dihitung berjalan walau tabnya "tertutup": orang yang
 * dicadangkan bisa dihidupkan lagi kapan saja, dan justru di situ dua lamaran
 * aktif untuk satu orang bisa terjadi. Bergabung, Tidak lolos, dan Mengundurkan
 * diri = riwayat.
 */
export function lainBerjalan(tab: TabLamaran): boolean {
  return masihBerjalan(tab) || tab === 'CADANGAN';
}

/**
 * Keping di samping nama: berapa lamaran SELURUHNYA dari email itu (termasuk
 * yang sedang dilihat), dan apakah ada yang masih berjalan.
 */
export function ringkasGanda(lain: readonly Pick<LamaranLain, 'tab'>[]): {
  jumlah: number;
  berjalan: number;
} | null {
  if (lain.length === 0) return null;
  return { jumlah: lain.length + 1, berjalan: lain.filter((l) => lainBerjalan(l.tab)).length };
}
