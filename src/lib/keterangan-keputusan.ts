/**
 * Keterangan ⓘ di kartu "Keputusan setelah tes" halaman sesi (DecisionPanel). Murni, dikunci
 * `npm run cek:sesi`.
 *
 * 30 November 2026 (keputusan pemilik): kalimat "Belum ada tes yang selesai, jadi keputusan
 * belum bisa dicatat." DISEMBUNYIKAN kalau keputusan SUDAH tercatat — mis. sesi tanpa tes yang
 * dipindah langsung ke interview (keputusannya ditulis saat dipindah). Dulu kalimat itu tampil
 * tepat di bawah "Diputuskan … Alasan …" dan membantahnya. Kalimat lain (alasan terkunci)
 * tetap; sesi yang belum diputuskan tetap membacanya.
 */
export const KALIMAT_BELUM_ADA_TES = 'Belum ada tes yang selesai, jadi keputusan belum bisa dicatat.';

export function keteranganKeputusan(a: { adaHasil: boolean; adaKeputusan: boolean; terkunci: string | null }): string[] {
  return [!a.adaHasil && !a.adaKeputusan ? KALIMAT_BELUM_ADA_TES : null, a.terkunci].filter((x): x is string => Boolean(x));
}
