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

/**
 * Menyusun ulang link kandidat dari `tokenId` yang tersimpan (7 September 2026).
 *
 * ## Kenapa ini BISA, padahal berkas ini dulu menyebut linknya "hanya muncul
 * sekali"
 *
 * Tanda tangannya `HMAC(CANDIDATE_TOKEN_SECRET, tokenId)` — **deterministik**,
 * tanpa satu pun angka acak yang dibuang. `tokenId` sendiri memang tersimpan di
 * database. Jadi server selalu bisa menghitung tanda tangan yang sama persis;
 * yang selama ini menghalangi cuma tidak adanya fungsi ini.
 *
 * ## Kenapa ini TIDAK melemahkan apa pun
 *
 * Kalimat yang benar-benar dijaga berkas ini adalah **"bocornya isi database
 * tidak cukup untuk menyusun link yang valid"**, dan itu **tetap berlaku**:
 * menghitung tanda tangan menuntut `CANDIDATE_TOKEN_SECRET`, yang ada di env —
 * bukan di database. Menyimpan SHA-256 tanda tangan alih-alih tanda tangannya
 * sendiri ternyata tidak menambah pengamanan apa pun: siapa pun yang sanggup
 * menghitungnya sudah memegang kuncinya, dan dengan kunci itu ia bisa
 * menghitungnya dari `tokenId` yang memang tersimpan.
 *
 * Pola yang sama sudah dipakai dua tautan lain di aplikasi ini —
 * `rebuildScreeningLink()` dan `rebuildResultLink()` — dengan skema penyimpanan
 * yang identik. Link tes satu-satunya yang tidak punya, tanpa alasan yang
 * membedakannya.
 *
 * ## Yang benar-benar ditukar, dan itu bukan kriptografi
 *
 * Link tes semacam kunci: siapa pun yang memegangnya bisa mengerjakan tes atas
 * nama orang lain. Membuatnya bisa ditampilkan ulang berarti ia lebih sering
 * muncul di layar — dan layar bisa terbagi saat rapat, atau terpotret. Karena
 * itu pemanggilnya WAJIB mencatat siapa yang membukanya di `review_logs`, dan
 * layar tidak boleh menampilkannya tanpa ada yang menekan tombolnya lebih dulu.
 *
 * Yang ditukarkan dengan itu jauh lebih besar: tanpa fungsi ini, satu-satunya
 * jalan keluar dari "HRD lupa menyalin" adalah menerbitkan link BARU — dan itu
 * mematikan link yang sudah dipegang kandidat, termasuk kandidat yang sedang
 * mengerjakan tesnya.
 */
export function rebuildCandidateLink(tokenId: string): string {
  return buildCandidateLink(`${tokenId}.${sign(tokenId)}`);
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
