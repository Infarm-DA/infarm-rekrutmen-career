/**
 * Antarmuka penyedia AI (putaran 5). SATU berkas adaptor per penyedia, didaftar
 * di `DAFTAR_PENYEDIA` di bawah — itulah satu-satunya tempat penyedia baru
 * ditambahkan (mis. `penyedia-anthropic.ts` kelak, setelah pemilik memilih).
 *
 * Sekarang hanya ada adaptor **Uji (tanpa AI)**: tidak memanggil siapa pun,
 * mengembalikan kerangka tetap, biaya 0. Ia tersedia di setiap lingkungan
 * KECUALI produksi (`VERCEL_ENV === 'production'`) — di produksi tanpa
 * penyedia sungguhan, saklar tidak bisa dinyalakan.
 *
 * MURNI terhadap database; boleh membaca `process.env` lewat argumen.
 */

import type { MasukanAi } from './ai-aturan';
import { penyediaUji } from './penyedia-uji';

export type HasilPenyedia = {
  teks: string;
  /** Biaya panggilan ini, sen USD. */
  biayaSen: number;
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
};

export type Penyedia = {
  kode: string;
  nama: string;
  model: readonly string[];
  /** True = tidak butuh kunci API (adaptor Uji). */
  tanpaKunci: boolean;
  /** Tersedia di lingkungan ini? */
  tersedia: (env: Record<string, string | undefined>) => boolean;
  susun: (p: PanggilanPenyedia) => Promise<HasilPenyedia>;
};

/** Tambahkan adaptor penyedia sungguhan DI SINI (satu berkas per penyedia). */
export const DAFTAR_PENYEDIA: readonly Penyedia[] = [penyediaUji];

export function produksi(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === 'production';
}

export function penyediaTersedia(env: Record<string, string | undefined>): Penyedia[] {
  return DAFTAR_PENYEDIA.filter((p) => p.tersedia(env));
}

export function cariPenyedia(kode: string | null | undefined, env: Record<string, string | undefined>): Penyedia | null {
  return penyediaTersedia(env).find((p) => p.kode === kode) ?? null;
}

/**
 * Kenapa saklar TIDAK bisa dinyalakan — null = bisa. Dipakai layar & route.
 */
export function halanganNyala(
  a: { penyedia: string | null; model: string | null; adaKunci: boolean },
  env: Record<string, string | undefined>,
): string | null {
  const tersedia = penyediaTersedia(env);
  if (tersedia.length === 0) return 'Belum ada penyedia AI';
  const p = tersedia.find((x) => x.kode === a.penyedia);
  if (!p) return 'Pilih penyedia & model dulu.';
  if (!a.model || !p.model.includes(a.model)) return 'Pilih model dulu.';
  if (!p.tanpaKunci && !a.adaKunci) return 'Isi kunci API dulu.';
  return null;
}
