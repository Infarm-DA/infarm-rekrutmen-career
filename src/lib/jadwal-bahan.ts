/**
 * User lowongan untuk jendela "Atur jadwal & kirim" (26 Oktober 2026) — satu
 * aturan untuk kandidat yang sudah punya sesi dan yang belum.
 *
 * - `tamuTersimpan` null (jadwal PERTAMA) → yang dicentang lebih dulu user
 *   bertanda "ikut interview" (Tahap H2).
 * - Jadwal yang sudah ada → yang dicentang tamunya sendiri; tamu yang bukan
 *   user lowongan dikembalikan sebagai `tamuLain` (kotak "email lain").
 *
 * Alamat dibandingkan tanpa peduli huruf besar-kecil dan spasi — begitulah
 * tamu disimpan (`toLowerCase().trim()`).
 *
 * MURNI.
 */
export type UserJadwal = { id: string; nama: string; email: string; peran: string | null; dicentang: boolean };

const rata = (e: string) => e.toLowerCase().trim();

export function userJadwal(
  daftar: { id: string; nama: string; email: string; peran: string | null; ikutInterview: boolean }[],
  tamuTersimpan: string[] | null,
): { users: UserJadwal[]; tamuLain: string[] } {
  const tamu = new Set((tamuTersimpan ?? []).map(rata));
  const users = daftar.map((u) => ({
    id: u.id,
    nama: u.nama,
    email: u.email,
    peran: u.peran,
    dicentang: tamuTersimpan === null ? u.ikutInterview : tamu.has(rata(u.email)),
  }));
  const milikUser = new Set(daftar.map((u) => rata(u.email)));
  return { users, tamuLain: [...tamu].filter((t) => !milikUser.has(t)) };
}
