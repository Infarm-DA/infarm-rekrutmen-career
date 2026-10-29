/**
 * Penyimpanan jawaban BERURUT per soal (BUG-008, audit 28 Oktober 2026).
 *
 * Murni dan tanpa impor — dipakai runner DISC, PAPI, Belbin, dan CFIT di
 * browser, diuji `npm run cek:sesi` dengan pengirim tiruan.
 *
 * Masalahnya: tiap pilihan langsung dikirim, dan route `answer` menyimpan apa
 * pun yang tiba TERAKHIR. Dua permintaan untuk soal yang sama bisa selesai
 * tidak berurutan (dua lambda, jaringan tersendat), lalu yang LEBIH LAMA
 * menimpa yang lebih baru. Terbukti di staging: DISC "paling" lalu "kurang"
 * tersimpan `{ most: A, least: null }` — layar menunjukkan blok lengkap, server
 * menolak kirim karena belum lengkap.
 *
 * Di sini: selama satu soal masih menunggu jawaban server, pilihan berikutnya
 * untuk soal ITU tidak dikirim serentak. Ia ditahan, dan hanya yang TERAKHIR
 * yang dikirim begitu permintaan sebelumnya selesai. Soal lain tetap serentak.
 * Server tidak diubah: urutan dari satu tab cukup dijaga di sumbernya.
 */
export function antreanSimpan<T>(kirim: (kunci: string, nilai: T) => Promise<void>) {
  const berjalan = new Map<string, Promise<void>>();
  const tertunda = new Map<string, T>();

  return function simpan(kunci: string, nilai: T): Promise<void> {
    const ada = berjalan.get(kunci);
    if (ada) {
      // Yang ditahan selalu diganti yang terbaru — yang di antaranya tidak
      // perlu dikirim sama sekali.
      tertunda.set(kunci, nilai);
      return ada;
    }
    const jalan = (async () => {
      let n: T = nilai;
      for (;;) {
        try {
          await kirim(kunci, n);
        } catch {
          // Pengirim yang melempar (jaringan putus) tidak boleh menghentikan
          // antreannya: pilihan berikutnya tetap dikirim.
        }
        if (!tertunda.has(kunci)) break;
        n = tertunda.get(kunci) as T;
        tertunda.delete(kunci);
      }
    })().finally(() => berjalan.delete(kunci));
    berjalan.set(kunci, jalan);
    return jalan;
  };
}
