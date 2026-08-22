import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from './env';

/**
 * Token tautan screening — BUKAN token sesi tes.
 *
 * Bentuk tautan:  {APP_BASE_URL}/s/{tokenId}.{signature}
 *
 * Bentuknya sengaja mirip `candidate-token.ts`: tokenId acak dipakai mencari
 * barisnya, signature membuktikan tautannya tidak dikarang, dan di database
 * hanya tersimpan tokenId + SHA-256 signature-nya. Bocornya isi database tidak
 * cukup untuk menyusun tautan yang sah.
 *
 * YANG BERBEDA, dan itu inti keberadaan berkas ini: **kuncinya bukan kunci yang
 * sama.** Kunci di sini diturunkan dari `CANDIDATE_TOKEN_SECRET` lewat satu
 * lapis HMAC berlabel tetap, jadi:
 *
 *  - tanda tangan tautan screening tidak akan pernah sah sebagai tautan tes,
 *    dan sebaliknya — walau tokenId-nya ditukar-tukar orang;
 *  - kedua saluran pengirimannya berbeda (screening lewat WhatsApp yang ditekan
 *    HRD, tes lewat email), dan yang bocor di satu saluran tidak boleh membuka
 *    yang lain. Tautan screening yang jatuh ke tangan orang lain paling jauh
 *    memperlihatkan naskah perjanjian.
 *
 * Diturunkan, bukan env baru: satu env tambahan yang belum diisi akan membuat
 * seluruh aplikasi gagal start — termasuk halaman tes yang tidak ada
 * hubungannya dengan screening. Penurunan memberi pemisahan kunci tanpa
 * menambah hal yang bisa lupa diisi. Kalau suatu saat kuncinya perlu dicabut
 * sendiri, naikkan LABEL: seluruh tautan screening lama mati seketika,
 * sementara tautan tes tidak tersentuh.
 */

const TOKEN_VERSION = 1;
const LABEL = 'infarm/screening-link/v1';

/** Kunci turunan. Dihitung sekali — labelnya tetap, jadi hasilnya tetap. */
const kunci = createHmac('sha256', env.CANDIDATE_TOKEN_SECRET).update(LABEL).digest();

export type TautanScreening = {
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

export function issueScreeningToken(): TautanScreening {
  const tokenId = randomBytes(16).toString('base64url');
  const signature = sign(tokenId);
  return {
    tokenId,
    tokenHash: hash(signature),
    tokenVersion: TOKEN_VERSION,
    publicToken: `${tokenId}.${signature}`,
  };
}

export function buildScreeningLink(publicToken: string): string {
  return `${env.APP_BASE_URL}/s/${publicToken}`;
}

/**
 * Menyusun ulang tautan yang SAMA dari tokenId yang tersimpan.
 *
 * Bisa karena tanda tangannya HMAC atas tokenId — tetap, bukan acak. Yang
 * tidak tersimpan di database adalah **kuncinya**, dan kunci itu diturunkan
 * dari env; jadi bocornya isi database tetap tidak cukup untuk menyusun tautan
 * yang sah. Yang bisa menyusunnya hanya server ini.
 *
 * Dipakai mengirim ULANG tautan yang gagal terkirim. Sengaja bukan tautan
 * baru — itu menyimpang dari undangan tes, dan menyimpangnya beralasan: tanda
 * tangan link tes memang tidak bisa disusun ulang, sedangkan yang ini bisa.
 * Menerbitkan tautan baru di sini justru merugikan, karena kalau yang pertama
 * ternyata sampai juga, orangnya memegang dua tautan dan yang satu pasti ada
 * yang lupa dibuka.
 */
export function rebuildScreeningLink(tokenId: string): string {
  return buildScreeningLink(`${tokenId}.${sign(tokenId)}`);
}

export function parseScreeningToken(publicToken: string): { tokenId: string; signature: string } | null {
  const parts = publicToken.split('.');
  if (parts.length !== 2) return null;
  const [tokenId, signature] = parts;
  if (!tokenId || !signature) return null;
  return { tokenId, signature };
}

/** Cek tanda tangan saja, belum menyentuh database. */
export function verifyScreeningSignature(tokenId: string, signature: string): boolean {
  const expected = Buffer.from(sign(tokenId));
  const given = Buffer.from(signature);
  if (expected.length !== given.length) return false;
  return timingSafeEqual(expected, given);
}

/** Cek hash yang tersimpan cocok dengan signature dari URL. */
export function verifyScreeningHash(signature: string, storedHash: string): boolean {
  const a = Buffer.from(hash(signature));
  const b = Buffer.from(storedHash);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Sidik naskah yang benar-benar ditampilkan saat kandidat menyetujuinya.
 *
 * Bukan pengganti pembekuan versi — itu tetap dijaga `screening-store.ts`. Ini
 * yang membuat pertanyaan "apakah naskahnya masih sama dengan yang dia baca"
 * bisa dijawab dengan memeriksa, bukan dengan meyakinkan.
 */
export function sidikNaskah(naskah: string): string {
  return createHash('sha256').update(naskah, 'utf8').digest('hex');
}
