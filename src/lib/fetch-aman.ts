/**
 * `fetch` yang tidak melempar saat koneksi putus (C1/C2, audit 18 November 2026).
 *
 * Tombol simpan HRD dulu memanggil `fetch` tanpa penangkap galat: kalau koneksi
 * putus, `fetch` menolak, baris `setSibuk(false)` sesudahnya tidak pernah jalan,
 * dan tombolnya tertahan di "sedang menyimpan" tanpa satu pun pesan. Di sini
 * kegagalan JARINGAN dikembalikan sebagai `null`, supaya pemanggil wajib
 * memilih pesannya — biasanya `PESAN_KONEKSI_SIMPAN`, karena permintaannya
 * mungkin sudah sampai ke server sebelum jawabannya hilang.
 *
 * Jawaban server yang gagal (4xx/5xx) tetap `Response` biasa: pesannya dari server.
 */
export async function fetchAman(input: RequestInfo | URL, init?: RequestInit): Promise<Response | null> {
  try {
    return await fetch(input, init);
  } catch {
    return null;
  }
}
