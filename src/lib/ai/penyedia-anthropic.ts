/**
 * Adaptor **Claude (Anthropic)** — SDK resmi `@anthropic-ai/sdk`, Messages API. HANYA SERVER.
 *
 * Model & tarif: https://platform.claude.com/docs/en/about-claude/pricing dan
 * https://platform.claude.com/docs/en/models/overview — dibaca 7 Desember 2026.
 * Tarif Haiku 5.5 di bawah berlaku untuk permintaan sampai 100.000 token; prompt +
 * aturan + bahan di aplikasi ini jauh di bawah itu (dibatasi 70.000 huruf).
 *
 * Aturan (prompt + berkas aturan) = instruksi sistem BERCACHE (`cache_control`); bahan
 * skor & tafsir = pesan user sesudahnya, jadi awalan yang dicache sama untuk semua kandidat.
 */

import Anthropic from '@anthropic-ai/sdk';
import { GalatPenyedia, jenisDariStatus } from './galat-penyedia';
import type { Penyedia } from './penyedia';
import { alamatTiruan, BATAS_WAKTU_MS, instruksiSistem, MAKS_TOKEN_KELUARAN } from './penyedia-bersama';
import type { Tarif, TokenDipakai } from './tarif';

const TARIF: Record<string, Tarif> = {
  'claude-sonnet-5-5': { masukan: 2, keluaran: 10, bacaCache: 0.1, tulisCache: 2.5 },
  'claude-haiku-5-5': { masukan: 0.1, keluaran: 0.5, bacaCache: 0.01, tulisCache: 0.125 },
  'claude-opus-5-5': { masukan: 4, keluaran: 20, bacaCache: 0.2, tulisCache: 5 },
};

export const penyediaAnthropic: Penyedia = {
  kode: 'ANTHROPIC',
  nama: 'Claude (Anthropic)',
  model: Object.keys(TARIF),
  tarif: TARIF,
  tanpaKunci: false,
  tersedia: () => true,
  susun: async (p) => {
    const klien = new Anthropic({
      apiKey: p.kunci,
      // Ditulis tegas: SDK membaca ANTHROPIC_AUTH_TOKEN / ANTHROPIC_BASE_URL / ANTHROPIC_LOG dari
      // env sendiri — kunci milik admin tidak boleh berangkat ke alamat lain atau ke log.
      authToken: null,
      baseURL: alamatTiruan(p.env) ?? 'https://api.anthropic.com',
      logLevel: 'off',
      timeout: BATAS_WAKTU_MS,
      // Function Vercel berumur 60 detik: pengulangan diam-diam SDK bisa melewatinya. HRD yang mencoba lagi.
      maxRetries: 0,
      ...(p.ambil ? { fetch: p.ambil } : {}),
    });
    let r: Anthropic.Message;
    try {
      r = await klien.messages.create({
        model: p.model,
        max_tokens: MAKS_TOKEN_KELUARAN,
        // Hanya untuk model terdaftar: model "Lainnya" belum tentu menerima `effort`.
        ...(TARIF[p.model] ? { output_config: { effort: 'medium' as const } } : {}),
        system: [{ type: 'text', text: instruksiSistem(p.prompt, p.aturan), cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: p.teksMasukan }],
      });
    } catch (e) {
      if (e instanceof Anthropic.APIConnectionError) throw new GalatPenyedia('HUBUNG');
      if (e instanceof Anthropic.APIError) throw new GalatPenyedia(jenisDariStatus(e.status, e.message));
      throw new GalatPenyedia('HUBUNG');
    }
    const token: TokenDipakai = {
      masukan: r.usage.input_tokens,
      bacaCache: r.usage.cache_read_input_tokens ?? 0,
      tulisCache: r.usage.cache_creation_input_tokens ?? 0,
      keluaran: r.usage.output_tokens,
    };
    if (r.stop_reason === 'refusal') throw new GalatPenyedia('MENOLAK_ISI', token);
    const teks = r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim();
    if (r.stop_reason === 'max_tokens' || !teks) throw new GalatPenyedia('TERPOTONG', token);
    return { teks, token, model: r.model };
  },
};
