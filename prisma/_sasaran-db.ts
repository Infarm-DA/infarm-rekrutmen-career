import { pastikanSasaran } from '../scripts/_sasaran';

/**
 * Pengaman importer & seed (23 Oktober 2026) — WAJIB jadi impor PERTAMA.
 * Produksi hanya dengan `--produksi`; aturannya di `scripts/_sasaran.ts`.
 */
/**
 * `--periksa` (baca & periksa saja, tanpa database) hanya didukung importer
 * norma & tafsir — skrip lain yang menerima `--periksa` tetap dijaga (putaran 8).
 */
const DUKUNG_PERIKSA = [
  'import-papi-norms',
  'import-disc-norms',
  'import-kraepelin-norma',
  'import-cfit-norma',
  'import-tafsir',
];
const skrip = (process.argv[1] ?? '').replace(/\\/g, '/').split('/').pop()?.replace(/\.[cm]?[jt]s$/, '') ?? '';
pastikanSasaran({ menulis: true, dukungPeriksa: DUKUNG_PERIKSA.includes(skrip) });
