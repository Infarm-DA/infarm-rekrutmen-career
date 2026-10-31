/**
 * Konsistensi mapping (keputusan HRD 30–31 Oktober 2026, 9i jawaban benturan 6 &
 * keputusan C): paket PSIKOTES dan TES TEKNIS sebuah lowongan TERKUNCI begitu
 * link pertama dibuat (bukan simulasi) — selamanya, apa pun nasib kandidatnya.
 * Kandidat yang sudah menerima link memakai versi beku; tidak ada penggantian
 * otomatis.
 *
 * Jalan darurat KHUSUS ADMIN: alasan wajib, tercatat siapa dan kapan, dan hanya
 * berlaku untuk penyimpanan itu — kuncinya dihitung ulang dari data setiap kali,
 * jadi sesudah disimpan lowongannya terkunci lagi. Yang berubah hanya pengiriman
 * berikutnya.
 *
 * Prescreening, SoW, dan formulir data diri TIDAK dikunci (keputusan C2).
 *
 * MURNI — dipakai layar Rincian lowongan DAN route lowongan; diuji `cek:lowongan`.
 */
import { periksaAlasanBuka } from './sesi-buka';

export function pesanKunciPaket(jumlah: number): string {
  return `Dikunci karena ${jumlah} kandidat sudah menerima link.`;
}

/** Urutan dihitung — paket psikotes dikerjakan berurutan. */
export function samaUrutan(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

export type DaruratPaket = { admin: boolean; alasan: string };

/**
 * Boleh menyimpan paket psikotes / tes teknis? `null` = boleh.
 * Tidak berubah selalu boleh (simpanan Rincian lowongan selalu mengirim paketnya
 * apa adanya). Berubah saat terkunci hanya lewat darurat admin beralasan.
 */
export function periksaUbahPaket(d: {
  jumlahPenerima: number;
  berubah: boolean;
  darurat: DaruratPaket | null;
}): string | null {
  if (d.jumlahPenerima === 0 || !d.berubah) return null;
  if (!d.darurat) return `${pesanKunciPaket(d.jumlahPenerima)} Perubahan hanya lewat jalan darurat admin.`;
  if (!d.darurat.admin) return 'Jalan darurat membuka kunci paket hanya untuk admin.';
  return periksaAlasanBuka(d.darurat.alasan);
}

/** Kalimat ringkasan sebelum link pertama sebuah lowongan dikirim (9i 6a). */
export const KETERANGAN_LINK_PERTAMA = 'Setelah link pertama terkirim, isian ini dikunci.';
