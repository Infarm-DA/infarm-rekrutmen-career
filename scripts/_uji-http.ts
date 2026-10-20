/**
 * UJI BEBAN — penghitung HTTP bersama. SEMENTARA, tidak di-commit.
 *
 * Memakai node:https apa adanya, BUKAN fetch: fetch selalu membuka kompresi,
 * padahal yang ditagih Vercel adalah byte yang benar-benar lewat kabel. Di sini
 * byte mentah (sesudah kompresi) yang dihitung, lalu baru dibuka kalau isinya
 * perlu dibaca.
 */
import https from 'node:https';
import http from 'node:http';
import zlib from 'node:zlib';
import { appendFileSync } from 'node:fs';

export type Catatan = {
  t: string;
  siapa: string;
  jenis: string;
  metode: string;
  url: string;
  status: number;
  byteKabel: number;
  byteIsi: number;
  ms: number;
  vercelCache?: string;
  tujuan: 'VERCEL' | 'SUPABASE' | 'LAIN';
};

export class Pencatat {
  catatan: Catatan[] = [];
  constructor(private berkas: string) {}
  tulis(c: Catatan) {
    this.catatan.push(c);
    appendFileSync(this.berkas, JSON.stringify(c) + '\n');
  }
}

export type Jawaban = { status: number; headers: http.IncomingHttpHeaders; body: Buffer; byteKabel: number; ms: number };

const agenHttps = new https.Agent({ keepAlive: true, maxSockets: 64 });
const agenHttp = new http.Agent({ keepAlive: true, maxSockets: 64 });

export function minta(
  url: string,
  opsi: { metode?: string; headers?: Record<string, string>; body?: string | Buffer; bacaIsi?: boolean } = {},
): Promise<Jawaban> {
  const u = new URL(url);
  const lib = u.protocol === 'https:' ? https : http;
  const mulai = performance.now();
  return new Promise((resolve, reject) => {
    const req = lib.request(
      u,
      {
        method: opsi.metode ?? 'GET',
        agent: u.protocol === 'https:' ? agenHttps : agenHttp,
        headers: {
          'accept-encoding': 'br, gzip',
          'user-agent': 'Mozilla/5.0 (uji-beban Infarm)',
          ...(opsi.headers ?? {}),
          ...(opsi.body ? { 'content-length': String(Buffer.byteLength(opsi.body)) } : {}),
        },
        timeout: 120_000,
      },
      (res) => {
        const potong: Buffer[] = [];
        let byteKabel = 0;
        res.on('data', (d: Buffer) => {
          byteKabel += d.length;
          if (opsi.bacaIsi !== false) potong.push(d);
        });
        res.on('end', () => {
          const mentah = Buffer.concat(potong);
          let body = mentah;
          try {
            const enc = res.headers['content-encoding'];
            if (opsi.bacaIsi !== false && enc === 'br') body = zlib.brotliDecompressSync(mentah);
            else if (opsi.bacaIsi !== false && enc === 'gzip') body = zlib.gunzipSync(mentah);
          } catch {
            body = mentah;
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, body, byteKabel, ms: performance.now() - mulai });
        });
        res.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error(`timeout ${url}`)));
    req.on('error', reject);
    if (opsi.body) req.write(opsi.body);
    req.end();
  });
}

export const tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const acak = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];
