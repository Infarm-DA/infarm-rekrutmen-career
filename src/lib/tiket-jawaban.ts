/**
 * Tiket jawaban (K05 "jawaban hilang", 17 November 2026, keputusan pemilik:
 * kelonggaran 60 detik). JARING TERAKHIR, bukan pengganti penyimpanan yang
 * tahan — route `answer` lebih dulu memberi transaksinya batas 10 detik.
 *
 * Masalahnya: jawaban yang SUDAH SAMPAI di server sebelum waktu habis bisa
 * gagal disimpan karena database tersendat (P2028, transaksi lewat 5 detik).
 * Peramban mengulangnya, tapi ulangan itu tiba SESUDAH batas + 3 detik dan
 * ditolak — jawaban yang sah hilang tanpa tanda.
 *
 * Yang bisa dibuktikan tanpa bisa diakali kandidat hanya satu hal: jawaban
 * itu SAMPAI di server sebelum batas. Server tidak bisa tahu kapan kandidat
 * MEMILIH jawaban yang tidak pernah sampai kepadanya, dan menerima klaim jam
 * dari peramban melanggar "jangan menerima deadline dari client".
 *
 * Jadi: saat penyimpanan gagal untuk jawaban yang sudah lolos SEMUA
 * pemeriksaan, server menjawab 503 beserta tiket — HMAC atas attempt, soal,
 * sidik isi jawaban, dan jam tibanya. Peramban mengirim ulang isi yang SAMA
 * beserta tiketnya; server menerimanya sampai `KELONGGARAN_TIKET_MS` sesudah
 * batas, dan menyimpannya SEOLAH disimpan saat tiba (jam & `isLate` dari jam
 * tiba). Mengganti jawaban membatalkan tiketnya (sidik tidak cocok).
 *
 * Murni kecuali `node:crypto`; kuncinya diterima sebagai argumen (diturunkan
 * route dari `CANDIDATE_TOKEN_SECRET` dengan label tetap, pola
 * `screening-token.ts`). Diuji `npm run cek:sesi`.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Kelonggaran sesudah batas waktu untuk jawaban bertiket — keputusan pemilik, 60 detik. */
export const KELONGGARAN_TIKET_MS = 60_000;

/** Label turunan kunci. Naikkan versinya untuk mematikan seluruh tiket lama sekaligus. */
export const LABEL_TIKET = 'tiket-jawaban-v1';

export type DataTiket = { attemptId: string; testItemId: string; jawaban: unknown };

function sidikJawaban(jawaban: unknown): string {
  return createHash('sha256').update(JSON.stringify(jawaban ?? null)).digest('base64url');
}

function tandaTangan(kunci: Buffer, d: DataTiket, tibaMs: number): string {
  return createHmac('sha256', kunci)
    .update(`${d.attemptId}|${d.testItemId}|${sidikJawaban(d.jawaban)}|${tibaMs}`)
    .digest('base64url');
}

/** Tiket untuk jawaban yang tiba pada `tibaMs` (jam server). */
export function buatTiket(kunci: Buffer, d: DataTiket, tibaMs: number): string {
  return `${tibaMs}.${tandaTangan(kunci, d, tibaMs)}`;
}

export type HasilPeriksaTiket =
  | { sah: true; tibaMs: number }
  | { sah: false; alasan: 'BENTUK' | 'TANDA_TANGAN' | 'TIBA_LEWAT' | 'KELONGGARAN_HABIS' };

/**
 * Tiket sah kalau tanda tangannya cocok untuk isi yang dikirim SEKARANG, jam
 * tibanya tidak lewat dari batas + `kelonggaranTibaMs` (aturan jawaban biasa,
 * 3 detik), dan sekarang belum lewat batas + `KELONGGARAN_TIKET_MS`.
 */
export function periksaTiket(
  kunci: Buffer,
  tiket: string,
  d: DataTiket,
  o: { sekarangMs: number; batasMs: number; kelonggaranTibaMs: number },
): HasilPeriksaTiket {
  const m = /^(\d{1,15})\.([A-Za-z0-9_-]{20,100})$/.exec(tiket);
  if (!m) return { sah: false, alasan: 'BENTUK' };
  const tibaMs = Number(m[1]);
  const harap = Buffer.from(tandaTangan(kunci, d, tibaMs));
  const dapat = Buffer.from(m[2]);
  if (harap.length !== dapat.length || !timingSafeEqual(harap, dapat)) return { sah: false, alasan: 'TANDA_TANGAN' };
  if (tibaMs > o.batasMs + o.kelonggaranTibaMs) return { sah: false, alasan: 'TIBA_LEWAT' };
  if (o.sekarangMs > o.batasMs + KELONGGARAN_TIKET_MS) return { sah: false, alasan: 'KELONGGARAN_HABIS' };
  return { sah: true, tibaMs };
}
