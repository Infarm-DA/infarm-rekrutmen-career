/**
 * Hasil tes yang dibaca: milik attempt ini, atau milik attempt lamaran lama yang dirujuknya
 * (hasil psikotes lama dipakai, 27 November 2026). Modul daun tanpa impor — dipakai setiap
 * pembaca hasil (Tinjau hasil, /u, kirim hasil ke user, halaman sesi), supaya aturannya satu.
 */
export function hasilAttempt<R>(a: { result: R | null; hasilDari?: { result: R | null } | null }): R | null {
  return a.result ?? a.hasilDari?.result ?? null;
}
