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
import { PESAN_KONEKSI_PUTUS, PESAN_KONEKSI_SIMPAN } from './galat-klien';

export async function fetchAman(input: RequestInfo | URL, init?: RequestInit): Promise<Response | null> {
  try {
    return await fetch(input, init);
  } catch {
    return null;
  }
}

/**
 * Pendamping `fetchAman` (audit copy 11 November 2026, dikerjakan 23 November
 * 2026) untuk layar yang SUDAH menangani jawaban gagal (`!res.ok` →
 * `json.message`): kegagalan jaringan dikembalikan sebagai jawaban 503 berisi
 * `{ message, koneksiPutus: true }`, jadi penanganan yang sudah ada langsung
 * menampilkan pesan dan melepas "Menyimpan…" — tanpa cabang `null` baru di
 * tiap tombol.
 *
 * Pesan bawaan menurut metode: GET = `PESAN_KONEKSI_PUTUS`; selain GET =
 * `PESAN_KONEKSI_SIMPAN` (permintaannya mungkin sudah sampai server). POST yang
 * hanya MEMBACA (mis. Lihat link) memberi `pesan` sendiri. `AbortError` tetap
 * dilempar — itu keputusan pemanggil. Jangan dipakai untuk kirim jawaban
 * kandidat: di sana lemparan jaringan SENGAJA dibiarkan supaya antreannya
 * mengirim ulang (BUG-035).
 */
export async function fetchAtauGagal(input: RequestInfo | URL, init?: RequestInit, pesan?: string): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    const baca = !init?.method || init.method.toUpperCase() === 'GET';
    return new Response(
      JSON.stringify({ message: pesan ?? (baca ? PESAN_KONEKSI_PUTUS : PESAN_KONEKSI_SIMPAN), koneksiPutus: true }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  }
}
