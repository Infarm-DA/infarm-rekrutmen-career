/**
 * Adaptor "Uji (tanpa AI)" — putaran 5. TIDAK memanggil penyedia mana pun:
 * mengembalikan draf tetap berisi empat bagian kerangka mockup
 * `AiTinjauRingkasan`, biaya 0. Tersedia di dev, staging, dan Preview —
 * TIDAK di produksi (`VERCEL_ENV === 'production'`).
 *
 * Isinya sengaja KERANGKA berkurung siku, bukan kalimat psikometri: kalimat
 * sungguhan diatur prompt yang ditinjau psikolog, dan adaptor ini tidak boleh
 * terbaca seolah AI sudah menyimpulkan sesuatu.
 */

import { BAGIAN_RINGKASAN } from './ai-aturan';
import type { Penyedia } from './penyedia';

export const KODE_PENYEDIA_UJI = 'UJI';
export const MODEL_UJI = 'uji-tanpa-ai';

export function drafUji(namaTes: readonly string[]): string {
  const ada = namaTes.length ? ` Tes yang terbaca: ${namaTes.join(', ')}.` : '';
  return [
    `${BAGIAN_RINGKASAN[0]}: [ringkasan dari skor & tafsir CFIT]`,
    `${BAGIAN_RINGKASAN[1]}: [ringkasan dari tafsir Kraepelin]`,
    `${BAGIAN_RINGKASAN[2]}: [ringkasan dari tafsir DISC & PAPI]`,
    `${BAGIAN_RINGKASAN[3]}: [2–3 hal, dari tafsir yang ada]`,
    '',
    `(Draf dari penyedia Uji — tanpa AI.${ada})`,
  ].join('\n');
}

export const penyediaUji: Penyedia = {
  kode: KODE_PENYEDIA_UJI,
  nama: 'Uji (tanpa AI)',
  model: [MODEL_UJI],
  tarif: { [MODEL_UJI]: { masukan: 0, keluaran: 0 } },
  tanpaKunci: true,
  tersedia: (env) => env.VERCEL_ENV !== 'production',
  susun: async (p) => ({
    teks: drafUji(p.masukan.tes.map((t) => t.nama)),
    token: { masukan: 0, bacaCache: 0, tulisCache: 0, keluaran: 0 },
    model: MODEL_UJI,
  }),
};
