/**
 * Angka "perlu ditinjau HRD" — SATU hitungan untuk angka di menu Progress
 * rekrutmen (bilah atas) dan bagian "Perlu tindakan" di halaman Kandidat
 * (UX9, 20 November 2026).
 *
 * Sebelumnya menu menghitung baris `screening_submissions` yang sudah dijawab
 * tapi belum ditinjau (`hitungMenungguTinjauan()`), sedangkan halaman Kandidat
 * menghitung dari tab & keadaan Progress rekrutmen. Dua hitungan untuk satu
 * pertanyaan berselisih: menu ikut menghitung jawaban milik kandidat yang
 * sudah pindah tab atau ditutup lewat jalan lain, dan tidak pernah menghitung
 * psikotes maupun interview yang menunggu keputusan. Sekarang keduanya dibaca
 * dari `ringkasTabCorong()` — aturan tab yang sama dengan chip di Progress
 * rekrutmen — jadi angka di menu = jumlah kotak "perlu ditinjau" di halaman
 * Kandidat (tanpa saringan).
 *
 * Yang dihitung hanya pekerjaan yang MENUNGGU DIBACA/DIPUTUSKAN HRD:
 * jawaban prescreening lewat aplikasi, psikotes yang selesai, jawaban tes
 * teknis alur lama, dan interview yang menunggu keputusan. Inbox yang belum
 * disaring sengaja tidak ikut — jumlahnya ratusan dan selalu ada, jadi angka
 * menu akan berhenti dibaca. WhatsApp yang menunggu jawaban juga tidak:
 * bolanya di tangan kandidat.
 */
import { ringkasTabCorong, type RingkasTab } from './hitung-tab';
import { corongPenuhSekali, ringkasLowonganSekali } from './baca-sekali';

export type PerluDitinjau = {
  /** Lolos CV — jawaban prescreening lewat aplikasi sudah masuk. */
  prescreening: number;
  /** Psikotes & tes teknis — kandidat sudah selesai. */
  psikotes: number;
  /** Tes teknis (alur lama) — jawaban sudah masuk. */
  tesTeknisLama: number;
  /** Interview — jadwalnya lewat, keputusannya belum dicatat. */
  interview: number;
  total: number;
};

/** Murni: dari hitungan keadaan per tab (`ringkasTabCorong().perKeadaan`). */
export function perluDitinjauDari(perKeadaan: Partial<RingkasTab['perKeadaan']>): PerluDitinjau {
  const prescreening = perKeadaan.LOLOS_CV?.SIAP_DITINJAU ?? 0;
  const psikotes = perKeadaan.PSIKOTES?.SIAP_DITINJAU ?? 0;
  const tesTeknisLama = perKeadaan.TES_TEKNIS?.SIAP_DITINJAU ?? 0;
  const interview = perKeadaan.INTERVIEW?.PERLU_KEPUTUSAN ?? 0;
  return { prescreening, psikotes, tesTeknisLama, interview, total: prescreening + psikotes + tesTeknisLama + interview };
}

/**
 * Untuk bilah atas: seluruh lamaran, tanpa saringan. Hanya membaca.
 *
 * Tidak pernah melempar — layout digambar di setiap halaman HRD, dan angka
 * menu yang gagal dihitung tidak boleh mematikan halaman yang sedang dibuka.
 */
export async function hitungPerluDitinjau(sekarang: Date = new Date()): Promise<number> {
  try {
    // Dibagi dengan halaman yang sedang digambar (optimasi #1) — satu bacaan per permintaan.
    const [corong, lowongan] = await Promise.all([corongPenuhSekali(), ringkasLowonganSekali()]);
    const ringkas = ringkasTabCorong(corong, new Map(lowongan.map((l) => [l.id, l.memakai])), sekarang);
    return perluDitinjauDari(ringkas.perKeadaan).total;
  } catch (e) {
    console.error('[perlu-ditinjau] gagal menghitung angka menu', e);
    return 0;
  }
}
