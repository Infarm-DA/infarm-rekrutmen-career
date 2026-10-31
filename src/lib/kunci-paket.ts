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

/**
 * Dokumen TES TEKNIS yang dipasang di lowongan terkunci ikut terkunci (9i 6c):
 * tidak bisa jadi versi berlaku baru. "Simpan draf" tetap boleh — draf tidak
 * dikirim ke siapa pun. `lowongan` = nama lowongan terkunci yang memasangnya.
 */
export function pesanKunciDokumen(lowongan: readonly string[]): string {
  return `Dikunci karena dipakai lowongan yang sudah mengirim link: ${lowongan.join(', ')}.`;
}

export function periksaUbahDokumen(d: { lowongan: readonly string[]; darurat: DaruratPaket | null }): string | null {
  if (d.lowongan.length === 0) return null;
  if (!d.darurat) {
    return `${pesanKunciDokumen(d.lowongan)} Simpan draf tetap boleh; untuk isi baru, gandakan dokumen ini lalu pasang salinannya di lowongan yang belum terkunci.`;
  }
  if (!d.darurat.admin) return 'Jalan darurat membuka kunci dokumen hanya untuk admin.';
  return periksaAlasanBuka(d.darurat.alasan);
}

/**
 * Judul salinan "Gandakan dokumen" (9i C3). Diberi awalan supaya dua dokumen
 * berisi sama tidak berjajar dengan judul kembar di pemilih Rincian lowongan.
 */
export function judulSalinan(judul: string): string {
  const bersih = judul.trim().replace(/\s+/g, ' ');
  return (bersih ? `Salinan — ${bersih}` : 'Salinan dokumen tanpa judul').slice(0, 200);
}

/**
 * Label versi paket di Tinjau hasil (9i C4) — dari isi yang DIBEKUKAN untuk
 * kandidat ini: tes per attempt (urut) + form tes teknis yang dibekukan tautannya.
 * Mis. "PAPI Kostick · DISC · CFIT + Tes teknis ‘Excel dasar’ v2". Tanpa migrasi.
 * `null` = tidak ada yang bisa disebut.
 */
export function labelVersiPaket(d: {
  tes: readonly string[];
  ujian: readonly { judul: string; versi: number | null }[];
}): string | null {
  const tes = d.tes.map((n) => n.trim().replace(/^Tes\s+/i, '')).filter(Boolean).join(' · ');
  const ujian = d.ujian
    .map((u) => `Tes teknis ‘${u.judul.trim() || '(tanpa judul)'}’${u.versi !== null ? ` v${u.versi}` : ''}`)
    .join(' · ');
  if (tes && ujian) return `${tes} + ${ujian}`;
  return tes || ujian || null;
}
