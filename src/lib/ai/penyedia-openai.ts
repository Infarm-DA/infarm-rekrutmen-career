/**
 * Adaptor **OpenAI** — Responses API (`POST /v1/responses`) lewat fetch. HANYA SERVER.
 *
 * Model & tarif: https://developers.openai.com/api/docs/models dan
 * https://developers.openai.com/api/docs/pricing — dibaca 7 Desember 2026 (standar,
 * konteks sampai 272.000 token). Cache awalan berjalan otomatis (minimal 1.024 token);
 * tulis cache ditagih 1,25 × masukan. `store: false` — jawaban tidak disimpan di OpenAI.
 */

import { GalatPenyedia, jenisDariStatus } from './galat-penyedia';
import type { Penyedia } from './penyedia';
import { alamatTiruan, BATAS_WAKTU_MS, instruksiSistem, MAKS_TOKEN_KELUARAN } from './penyedia-bersama';
import type { Tarif, TokenDipakai } from './tarif';

const TARIF: Record<string, Tarif> = {
  'gpt-6.2-sol': { masukan: 2, keluaran: 10, bacaCache: 0.1, tulisCache: 2.5 },
  'gpt-6.1-terra': { masukan: 1, keluaran: 5, bacaCache: 0.05, tulisCache: 1.25 },
  'gpt-6-luna': { masukan: 0.1, keluaran: 0.5, bacaCache: 0.01, tulisCache: 0.125 },
};

type Jawaban = {
  model?: string;
  status?: string;
  output?: { type: string; content?: { type: string; text?: string }[] }[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number; cache_write_tokens?: number };
  };
};

export const penyediaOpenai: Penyedia = {
  kode: 'OPENAI',
  nama: 'OpenAI',
  model: Object.keys(TARIF),
  tarif: TARIF,
  tanpaKunci: false,
  tersedia: () => true,
  susun: async (p) => {
    const ambil = p.ambil ?? fetch;
    let status: number | undefined;
    let j: (Jawaban & { error?: { code?: string | null; type?: string | null } | null }) | null;
    try {
      const res = await ambil(`${alamatTiruan(p.env) ?? 'https://api.openai.com'}/v1/responses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.kunci}` },
        body: JSON.stringify({
          model: p.model,
          instructions: instruksiSistem(p.prompt, p.aturan),
          input: p.teksMasukan,
          max_output_tokens: MAKS_TOKEN_KELUARAN,
          store: false,
          // Hanya untuk model terdaftar: model "Lainnya" belum tentu model bernalar.
          ...(TARIF[p.model] ? { reasoning: { effort: 'low' } } : {}),
        }),
        signal: AbortSignal.timeout(BATAS_WAKTU_MS),
      });
      status = res.status;
      j = (await res.json().catch(() => null)) as typeof j;
    } catch {
      throw new GalatPenyedia('HUBUNG');
    }
    if (status !== 200) throw new GalatPenyedia(jenisDariStatus(status, `${j?.error?.code ?? ''} ${j?.error?.type ?? ''}`));
    const u = j?.usage;
    const baca = u?.input_tokens_details?.cached_tokens ?? 0;
    const tulis = u?.input_tokens_details?.cache_write_tokens ?? 0;
    // `input_tokens` OpenAI = SELURUH masukan (termasuk yang lewat cache) — beda dari Claude.
    const token: TokenDipakai = { masukan: Math.max(0, (u?.input_tokens ?? 0) - baca - tulis), bacaCache: baca, tulisCache: tulis, keluaran: u?.output_tokens ?? 0 };
    const isi = (j?.output ?? []).filter((o) => o.type === 'message').flatMap((o) => o.content ?? []);
    if (isi.some((c) => c.type === 'refusal')) throw new GalatPenyedia('MENOLAK_ISI', token);
    const teks = isi.flatMap((c) => (c.type === 'output_text' && c.text ? [c.text] : [])).join('').trim();
    if (j?.status !== 'completed' || !teks) throw new GalatPenyedia('TERPOTONG', token);
    return { teks, token, model: j.model ?? p.model };
  },
};
