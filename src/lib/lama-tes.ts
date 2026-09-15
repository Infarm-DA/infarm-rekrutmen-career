import { bacaBagianCfit } from './cfit';

/**
 * Lama PENGERJAAN satu test, detik — yang ditampilkan ke HRD sebagai "N menit".
 * MURNI: tanpa database, tanpa env.
 *
 * Bukan `TestDefinition.durationSeconds` apa adanya (15 September 2026). Untuk
 * dua test, kolom itu BATAS LUAR server, bukan lama tesnya:
 *
 * | Test | `durationSeconds` | Lama pengerjaan | Dari |
 * |---|---|---|---|
 * | Kraepelin kotak | 11 menit | **8 menit** | `config.durasiTesDetik` |
 * | CFIT | 45 menit | **12,5 menit** | jumlah `config.bagian[].detik` |
 * | DISC · PAPI · Belbin | — | sama dengan `durationSeconds` | — |
 *
 * Batas luar itu memang harus lebih longgar (kandidat yang jaringannya tersendat
 * di ujung, dan video instruksi CFIT yang tidak dihitung waktu), tapi
 * menampilkannya sebagai "lama tes" membuat HRD menjanjikan 45 menit untuk tes
 * yang dikerjakan 12,5 menit.
 *
 * Kalau config-nya tidak memuat angkanya, jatuh kembali ke `durationSeconds` —
 * angka yang ditampilkan tidak pernah dikarang.
 */
export function detikPengerjaanTes(t: {
  durationSeconds: number;
  scoringMethod: string;
  config: unknown;
}): number {
  if (t.scoringMethod === 'KRAEPELIN_GRID_ACCURACY') {
    const d = (t.config as { durasiTesDetik?: unknown } | null)?.durasiTesDetik;
    if (typeof d === 'number' && d > 0) return d;
  }
  if (t.scoringMethod === 'CFIT_IQ') {
    const bagian = bacaBagianCfit(t.config);
    if (bagian.length > 0) return bagian.reduce((jumlah, b) => jumlah + b.detik, 0);
  }
  return t.durationSeconds;
}

/** Detik → menit, dibulatkan ke setengah menit: 480 → 8, 750 → 12.5. */
export function menitPengerjaan(detik: number): number {
  return Math.round(detik / 30) / 2;
}

/** Menit untuk dibaca orang: "8", "12,5". */
export function teksMenit(menit: number): string {
  return String(menit).replace('.', ',');
}
