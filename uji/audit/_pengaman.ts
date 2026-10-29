/**
 * Pengaman WAJIB setiap skrip uji audit (aturan pemilik, 29 Oktober 2026).
 *
 * Diimpor PERTAMA, sebelum apa pun yang menyentuh Prisma: memuat env staging
 * lewat `scripts/_staging-env` (yang sudah berhenti kalau ref-nya produksi),
 * lalu `pastikanStaging()` memeriksa ulang keempat syarat dan MENCATATNYA ke
 * log — tanpa password atau kunci:
 *
 *   1. APP_LINGKUNGAN = staging
 *   2. host DATABASE_URL & DIRECT_URL memuat ref staging, tidak memuat ref produksi
 *   3. suratDitahan() = true
 *   4. server uji (kalau dipakai) mendengarkan di 127.0.0.1, bukan 0.0.0.0 / [::]
 *
 * Satu saja gagal → galat, skrip berhenti sebelum menulis apa pun. Pengamannya
 * TIDAK memperbaiki apa pun sendiri (env tidak pernah diubah dari sini).
 * `npm run cek:uji-staging` memastikan setiap skrip uji memanggilnya.
 */
import '../../scripts/_staging-env';
import { execSync } from 'node:child_process';
import { suratDitahan } from '../../src/lib/env';
import { PRODUKSI_REF } from '../../src/lib/lingkungan';

/** Ref proyek Supabase STAGING — ditulis tetap, sama dengan aturan pemilik. */
export const REF_STAGING = 'urckafwpgzgbvdyyjwjj';

function hostDb(url: string | undefined): string {
  if (!url) return '(kosong)';
  try {
    const u = new URL(url);
    // Nama pengguna Supabase pooler memuat ref ("postgres.<ref>") — ikut dicek.
    return `${decodeURIComponent(u.username)}@${u.host}`;
  } catch {
    return '(tidak terbaca)';
  }
}

/** Alamat dengar untuk satu port, dari `netstat` (Windows) atau `ss`/`netstat` lain. */
function alamatDengar(port: number): string[] {
  let keluaran = '';
  try {
    keluaran = execSync(process.platform === 'win32' ? 'netstat -ano -p TCP' : 'netstat -an', { encoding: 'utf8' });
  } catch {
    keluaran = '';
  }
  const v6 = process.platform === 'win32' ? execSafe('netstat -ano -p TCPv6') : '';
  return `${keluaran}\n${v6}`
    .split('\n')
    .filter((b) => /LISTEN/i.test(b))
    .map((b) => b.trim().split(/\s+/)[1] ?? '')
    .filter((a) => a.endsWith(`:${port}`));
}

function execSafe(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf8' });
  } catch {
    return '';
  }
}

export async function pastikanStaging(opsi: { server?: string } = {}): Promise<void> {
  const gagal: string[] = [];
  const log = (s: string) => console.log(`[pengaman staging] ${s}`);

  const lingkungan = process.env.APP_LINGKUNGAN;
  log(`APP_LINGKUNGAN = ${lingkungan ?? '(kosong)'}`);
  if (lingkungan !== 'staging') gagal.push('APP_LINGKUNGAN bukan "staging".');

  for (const kunci of ['DATABASE_URL', 'DIRECT_URL'] as const) {
    const host = hostDb(process.env[kunci]);
    log(`${kunci} host = ${host}`);
    if (!host.includes(REF_STAGING)) gagal.push(`${kunci} tidak memuat ref staging ${REF_STAGING}.`);
    if (host.includes(PRODUKSI_REF) || (process.env[kunci] ?? '').includes(PRODUKSI_REF)) {
      gagal.push(`${kunci} memuat ref PRODUKSI ${PRODUKSI_REF}.`);
    }
  }

  const ditahan = suratDitahan();
  log(`suratDitahan() = ${ditahan}`);
  if (!ditahan) gagal.push('suratDitahan() bukan true — surat akan benar-benar terkirim.');

  if (opsi.server) {
    const u = new URL(opsi.server);
    if (/vercel\.app$|infarm\.co\.id$/i.test(u.hostname)) gagal.push(`Server uji ${u.host} bukan server lokal.`);
    const port = Number(u.port || (u.protocol === 'https:' ? 443 : 80));
    const dengar = alamatDengar(port);
    log(`server ${opsi.server} — mendengarkan di: ${dengar.length ? dengar.join(', ') : '(tidak ada)'}`);
    if (dengar.length === 0) gagal.push(`Tidak ada server yang mendengarkan port ${port}. Jalankan npm run dev:staging.`);
    if (dengar.some((a) => !a.startsWith('127.0.0.1:'))) {
      gagal.push(`Port ${port} juga didengarkan di alamat selain 127.0.0.1 (${dengar.join(', ')}).`);
    }
  } else {
    log('server: tidak dipakai skrip ini (fungsi aplikasi dipanggil langsung)');
  }

  if (gagal.length > 0) {
    for (const g of gagal) console.error(`[pengaman staging] BERHENTI: ${g}`);
    throw new Error('Pengaman staging gagal — tidak ada yang dijalankan atau ditulis.');
  }
  log('semua syarat terpenuhi.');
}
