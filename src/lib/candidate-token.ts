import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env';

/**
 * Token akses kandidat — BUKAN session auth.
 *
 * Bentuk link:  {APP_BASE_URL}/t/{tokenId}.{signature}
 *
 *  - tokenId    : random 16 byte base64url, dipakai sebagai primary lookup.
 *  - signature  : HMAC-SHA256(tokenId, CANDIDATE_TOKEN_SECRET).
 *  - Di DB hanya tersimpan tokenId + SHA-256(signature). Bocornya isi DB
 *    tidak cukup untuk menyusun link yang valid.
 *
 * Verifikasi butuh DUA hal yang keduanya harus lolos:
 *  1. Signature cocok (HMAC + timing-safe compare) -> link tidak dikarang.
 *  2. Baris test_sessions ada, belum expired, status masih bisa dikerjakan.
 */

const TOKEN_VERSION = 1;

export type IssuedToken = {
  tokenId: string;
  tokenHash: string;
  tokenVersion: number;
  /** Bagian yang masuk URL. Hanya ada di memori saat pembuatan link. */
  publicToken: string;
};

function sign(tokenId: string): string {
  return createHmac('sha256', env.CANDIDATE_TOKEN_SECRET).update(tokenId).digest('base64url');
}

function hash(signature: string): string {
  return createHash('sha256').update(signature).digest('hex');
}

export function issueCandidateToken(): IssuedToken {
  const tokenId = randomBytes(16).toString('base64url');
  const signature = sign(tokenId);
  return {
    tokenId,
    tokenHash: hash(signature),
    tokenVersion: TOKEN_VERSION,
    publicToken: `${tokenId}.${signature}`,
  };
}

export function buildCandidateLink(publicToken: string): string {
  return `${env.APP_BASE_URL}/t/${publicToken}`;
}

export type ParsedToken = { tokenId: string; signature: string };

export function parsePublicToken(publicToken: string): ParsedToken | null {
  const parts = publicToken.split('.');
  if (parts.length !== 2) return null;
  const [tokenId, signature] = parts;
  if (!tokenId || !signature) return null;
  return { tokenId, signature };
}

/** Cek signature saja (belum menyentuh DB). */
export function verifySignature(tokenId: string, signature: string): boolean {
  const expected = Buffer.from(sign(tokenId));
  const given = Buffer.from(signature);
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}

/** Cek hash yang tersimpan di DB cocok dengan signature dari URL. */
export function verifyTokenHash(signature: string, storedHash: string): boolean {
  const a = Buffer.from(hash(signature));
  const b = Buffer.from(storedHash);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
