/**
 * Antarmuka penyedia AI (putaran 5; Claude & OpenAI sejak 7 Desember 2026).
 *
 * ── MENAMBAH PENYEDIA BARU = satu berkas + satu baris ──────────────────────
 *  1. Salin `penyedia-openai.ts` jadi `penyedia-<nama>.ts`, isi: `kode` (huruf besar,
 *     tidak pernah diganti sesudah dipakai — kunci API tersimpan atas nama kode ini),
 *     `nama`, `TARIF` per model (tulis sumber & tanggalnya), dan `susun()`:
 *       - kirim `instruksiSistem(p.prompt, p.aturan)` sebagai instruksi sistem dan
 *         `p.teksMasukan` APA ADANYA sebagai pesan user — tidak ada data lain;
 *       - kembalikan teks, token yang dilaporkan API, dan model;
 *       - SETIAP kegagalan jadi `GalatPenyedia` (tanpa galat aslinya — bisa memuat kunci).
 *  2. Daftarkan di `DAFTAR_PENYEDIA` di bawah.
 * Tab AI, kunci terenkripsi, "Lainnya", batas biaya, dan penjaga data pribadi ikut sendiri.
 * Tambahkan uji tiruan HTTP-nya di `cek:ai`.
 * ───────────────────────────────────────────────────────────────────────────
 *
 * MURNI terhadap database. HANYA SERVER (menarik SDK) — layar memakai `tarif.ts`.
 */

import type { MasukanAi } from './ai-aturan';
import { penyediaAnthropic } from './penyedia-anthropic';
import { penyediaOpenai } from './penyedia-openai';
import { penyediaUji } from './penyedia-uji';
import type { ModelLain, Tarif, TokenDipakai } from './tarif';

export type HasilPenyedia = {
  teks: string;
  /** Token yang dilaporkan API — dasar biaya (`hitungUsd`). */
  token: TokenDipakai;
  /** Model yang benar-benar menjawab. */
  model: string;
};

export type PanggilanPenyedia = {
  masukan: MasukanAi;
  /** Teks masukan yang sudah disusun (`teksMasukanAi`) — yang dikirim apa adanya. */
  teksMasukan: string;
  prompt: string;
  aturan: string;
  model: string;
  /** Kunci API yang sudah didekripsi; kosong untuk penyedia tanpa kunci. */
  kunci: string | null;
  env: Record<string, string | undefined>;
  /** Pengganti fetch — hanya `cek:ai` (tiruan HTTP). */
  ambil?: typeof fetch;
};

export type Penyedia = {
  kode: string;
  nama: string;
  model: readonly string[];
  /** Tarif model yang tercantum (USD per 1 juta token). */
  tarif: Readonly<Record<string, Tarif>>;
  /** True = tidak butuh kunci API (adaptor Uji) — juga tidak punya "Lainnya". */
  tanpaKunci: boolean;
  /** Tersedia di lingkungan ini? */
  tersedia: (env: Record<string, string | undefined>) => boolean;
  susun: (p: PanggilanPenyedia) => Promise<HasilPenyedia>;
};

/** Tambahkan adaptor penyedia sungguhan DI SINI (satu berkas per penyedia). */
export const DAFTAR_PENYEDIA: readonly Penyedia[] = [penyediaAnthropic, penyediaOpenai, penyediaUji];

export function produksi(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === 'production';
}

export function penyediaTersedia(env: Record<string, string | undefined>): Penyedia[] {
  return DAFTAR_PENYEDIA.filter((p) => p.tersedia(env));
}

export function cariPenyedia(kode: string | null | undefined, env: Record<string, string | undefined>): Penyedia | null {
  return penyediaTersedia(env).find((p) => p.kode === kode) ?? null;
}

/** Tarif model terpilih: dari daftar, atau dari isian "Lainnya". null = model tidak bisa dipakai. */
export function tarifModel(p: Penyedia, model: string | null, lain: ModelLain | null): Tarif | null {
  if (!model) return null;
  if (p.model.includes(model)) return p.tarif[model] ?? null;
  return !p.tanpaKunci && lain?.model === model ? { masukan: lain.masukan, keluaran: lain.keluaran } : null;
}

/**
 * Kenapa saklar TIDAK bisa dinyalakan — null = bisa. Dipakai layar & route.
 */
export function halanganNyala(
  a: { penyedia: string | null; model: string | null; adaKunci: boolean; lain?: ModelLain | null },
  env: Record<string, string | undefined>,
): string | null {
  const tersedia = penyediaTersedia(env);
  if (tersedia.length === 0) return 'Belum ada penyedia AI';
  const p = tersedia.find((x) => x.kode === a.penyedia);
  if (!p) return 'Pilih penyedia & model dulu.';
  if (!tarifModel(p, a.model, a.lain ?? null)) return 'Pilih model dulu.';
  if (!p.tanpaKunci && !a.adaKunci) return 'Isi kunci API dulu.';
  return null;
}
