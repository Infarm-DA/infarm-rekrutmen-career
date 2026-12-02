/**
 * Tab tempat satu butir antrean WhatsApp ditampilkan (10 November 2026,
 * permintaan HRD: "pisah per tab saja, agar tidak membingungkan").
 *
 * Antreannya tetap SATU di server (per akun, `antreanTersimpan()`); yang dipisah
 * hanya tampilannya. Butir masuk ke tab tempat pesannya DISIAPKAN, bukan ke tab
 * kandidatnya sekarang — kabar tidak lolos disiapkan di Inbox lalu kandidatnya
 * pindah ke Tidak lolos, dan butir yang ikut pindah hilang dari layar tempat HRD
 * sedang bekerja. Pemeriksaan ulang saat "Siapkan pesan" (`periksaButir()`) tidak
 * berubah.
 *
 * Murni, tanpa impor database — dipakai layar.
 */
import { bacaTabTersimpan, type TabLamaran } from './tahap';
import type { JenisKiriman } from './template-kiriman';

/**
 * Alasan butir yang DIGANTIKAN butir lebih baru untuk lamaran × jenis yang sama.
 * Satu bunyi untuk server (`antreanTersimpan()`) dan layar: layar tidak lagi
 * menampilkan butir ini sebagai "Dilewati" (review HRD 2 Desember 2026, #4) —
 * orangnya sama, dan butir penggantinya sudah ada di antrean.
 */
export const ALASAN_TERGANTIKAN = 'Sudah digantikan butir yang lebih baru.';

/**
 * Hitungan "x dari y dibuka" antrean WhatsApp — SATU rumus untuk jendela antrean
 * dan bilah "Antrean WA: x/y dibuka — lanjutkan" (review lanjutan 2 Desember
 * 2026, #4; dulu dua rumus yang bisa berbeda). Yang dihitung: butir yang benar-benar
 * masuk antrean (`kirimanId`) dan masih bisa dikirim atau sudah dibuka.
 *
 * Catatan: setelah halaman dimuat ulang, server tidak memuat lagi butir yang sudah
 * dibuka (`antreanTersimpan()`, aturan 6 November 2026), jadi "1/2" bisa menjadi
 * "0/1" — di jendela DAN di bilah, sama.
 */
export function hitungAntrean(
  butir: readonly { kirimanId: string | null; dibukaPada: string | null; alasan: string | null }[],
): { dibuka: number; total: number } {
  const ikut = butir.filter((b) => b.kirimanId && (b.dibukaPada || !b.alasan));
  return { dibuka: ikut.filter((b) => b.dibukaPada).length, total: ikut.length };
}

export function tabAntrean(jenis: JenisKiriman, tahap: string | null | undefined): TabLamaran {
  switch (jenis) {
    case 'PRESCREENING':
    case 'PRESCREENING_WA':
      return 'LOLOS_CV';
    case 'PSIKOTES':
      return 'PSIKOTES';
    case 'UJIAN':
      // Tes teknis di link /t/ lama (24 November 2026) disiapkan di tab Psikotes &
      // Tes teknis — `tahap` mencatatnya. Tanpa catatan: tab Tes teknis lama.
      return bacaTabTersimpan(tahap) ?? 'TES_TEKNIS';
    case 'UNDANGAN_INTERVIEW':
      return 'INTERVIEW';
    case 'PENOLAKAN':
      // `tahap` = tab tempat kandidat gugur (dicatat saat butir disiapkan).
      // Baris lama tanpa catatan tahap ditaruh di Tidak lolos.
      return bacaTabTersimpan(tahap) ?? 'TIDAK_LOLOS';
  }
}
