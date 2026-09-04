import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env';

/**
 * Token tautan hasil untuk USER departemen pengguna.
 *
 * Bentuk tautan:  {APP_BASE_URL}/u/{tokenId}.{signature}
 *
 * Jalur otentikasi **KEEMPAT**, sesudah kandidat (`/t/**`), screening & ujian
 * (`/s/**`), dan HRD (NextAuth). Bentuknya sengaja sama dengan
 * `screening-token.ts`: tokenId acak dipakai mencari barisnya, signature
 * membuktikan tautannya tidak dikarang, dan di database hanya tersimpan tokenId
 * + SHA-256 signature-nya. Bocornya isi database tidak cukup untuk menyusun
 * tautan yang sah.
 *
 * **Kuncinya bukan kunci yang sama.** Diturunkan dari `CANDIDATE_TOKEN_SECRET`
 * lewat satu lapis HMAC berlabel tetap, jadi tanda tangan tautan hasil tidak
 * akan pernah sah sebagai tautan tes maupun screening — walau tokenId-nya
 * ditukar-tukar orang.
 *
 * Pemisahan itu penting justru di sini, karena ketiganya berangkat ke orang yang
 * berbeda: tautan tes ke kandidat, tautan screening ke pelamar, dan yang ini ke
 * **orang ketiga** yang bukan keduanya. Yang bocor di satu saluran tidak boleh
 * membuka yang lain.
 *
 * Diturunkan, bukan env baru: satu env tambahan yang belum diisi akan membuat
 * seluruh aplikasi gagal start — termasuk halaman tes yang tidak ada
 * hubungannya. Kalau kunci ini perlu dicabut sendiri, naikkan LABEL: seluruh
 * tautan hasil mati seketika, tautan tes dan screening tidak tersentuh.
 */

const TOKEN_VERSION = 1;
const LABEL = 'infarm/result-link/v1';

/** Kunci turunan. Dihitung sekali — labelnya tetap, jadi hasilnya tetap. */
const kunci = createHmac('sha256', env.CANDIDATE_TOKEN_SECRET).update(LABEL).digest();

export type TautanHasil = {
  tokenId: string;
  tokenHash: string;
  tokenVersion: number;
  /** Bagian yang masuk URL. HANYA ada di memori saat tautan dibuat. */
  publicToken: string;
};

function sign(tokenId: string): string {
  return createHmac('sha256', kunci).update(tokenId).digest('base64url');
}

function hash(signature: string): string {
  return createHash('sha256').update(signature).digest('hex');
}

export function issueResultToken(): TautanHasil {
  const tokenId = randomBytes(16).toString('base64url');
  const signature = sign(tokenId);
  return {
    tokenId,
    tokenHash: hash(signature),
    tokenVersion: TOKEN_VERSION,
    publicToken: `${tokenId}.${signature}`,
  };
}

export function buildResultLink(publicToken: string): string {
  return `${env.APP_BASE_URL}/u/${publicToken}`;
}

/**
 * Menyusun ulang tautan yang SAMA dari tokenId yang tersimpan.
 *
 * Bisa karena tanda tangannya HMAC atas tokenId — tetap, bukan acak. Yang tidak
 * tersimpan di database adalah **kuncinya**, dan kunci itu diturunkan dari env.
 *
 * Inilah yang membuat pengiriman bertahap mungkin tanpa menerbitkan tautan
 * kedua: hasil psikotes dikirim hari ini, ujian tulis dikirim minggu depan, dan
 * **tautannya sama persis**. User yang menyimpan surat pertama tetap bisa
 * memakainya.
 */
export function rebuildResultLink(tokenId: string): string {
  return buildResultLink(`${tokenId}.${sign(tokenId)}`);
}

export function parseResultToken(
  publicToken: string,
): { tokenId: string; signature: string } | null {
  const parts = publicToken.split('.');
  if (parts.length !== 2) return null;
  const [tokenId, signature] = parts;
  if (!tokenId || !signature) return null;
  return { tokenId, signature };
}

/** Cek tanda tangan saja, belum menyentuh database. */
export function verifyResultSignature(tokenId: string, signature: string): boolean {
  const expected = Buffer.from(sign(tokenId));
  const given = Buffer.from(signature);
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}

/** Cek hash yang tersimpan cocok dengan signature dari URL. */
export function verifyResultHash(signature: string, storedHash: string): boolean {
  const a = Buffer.from(hash(signature));
  const b = Buffer.from(storedHash);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
