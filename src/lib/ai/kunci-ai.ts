import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * Kunci API penyedia AI, disimpan TERENKRIPSI (AES-256-GCM) — putaran 5.
 * HANYA SERVER.
 *
 * Kunci enkripsinya env **`AI_KUNCI_ENKRIPSI`** (32 byte, base64 atau hex 64
 * huruf). Staging & produksi WAJIB berbeda — kunci API staging tidak boleh bisa
 * dibuka di produksi, dan sebaliknya. Tidak divalidasi saat boot (pola
 * `readMailEnv()`): tanpa env, "Ganti kunci" mati beserta kalimatnya, bagian
 * lain tab AI tetap jalan.
 *
 * Bentuk tersimpan: `v1:<iv b64>:<tag b64>:<isi b64>`. Kunci aslinya tidak
 * pernah dikirim ke layar — yang ditampilkan hanya 4 huruf terakhirnya.
 */

export const NAMA_ENV_KUNCI = 'AI_KUNCI_ENKRIPSI';

export function kunciEnkripsi(env: Record<string, string | undefined> = process.env): Buffer | null {
  const t = env[NAMA_ENV_KUNCI]?.trim();
  if (!t) return null;
  const b = /^[0-9a-f]{64}$/i.test(t) ? Buffer.from(t, 'hex') : Buffer.from(t, 'base64');
  return b.length === 32 ? b : null;
}

export function bisaEnkripsi(env: Record<string, string | undefined> = process.env): boolean {
  return kunciEnkripsi(env) !== null;
}

export function enkripsiKunci(teks: string, env: Record<string, string | undefined> = process.env): string {
  const k = kunciEnkripsi(env);
  if (!k) throw new Error(`${NAMA_ENV_KUNCI} belum diatur.`);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', k, iv);
  const isi = Buffer.concat([c.update(teks, 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), isi.toString('base64')].join(':');
}

/** null = env tidak ada / bukan kunci yang sama (mis. kunci produksi dibaca di staging). */
export function dekripsiKunci(tersimpan: string, env: Record<string, string | undefined> = process.env): string | null {
  const k = kunciEnkripsi(env);
  const [v, iv, tag, isi] = tersimpan.split(':');
  if (!k || v !== 'v1' || !iv || !tag || !isi) return null;
  try {
    const d = createDecipheriv('aes-256-gcm', k, Buffer.from(iv, 'base64'));
    d.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(isi, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null;
  }
}

/** "3f9a" — empat huruf terakhir; kunci pendek tidak dibuka sama sekali. */
export function akhirKunci(teks: string): string {
  const t = teks.trim();
  return t.length >= 12 ? t.slice(-4) : '••••';
}
