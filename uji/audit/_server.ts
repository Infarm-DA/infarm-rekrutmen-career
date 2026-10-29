/**
 * Pembantu skrip uji audit: server Next DI DALAM proses, login HRD uji, dan
 * pembaca surat tertahan. STAGING SAJA — pemanggil wajib mengimpor
 * `scripts/_staging-env` lebih dulu.
 *
 * Server dinyalakan lewat `next({ dev: true })` di 127.0.0.1:3210 dengan
 * folder build sendiri (.next-audit), dan ikut mati saat skrip selesai — tidak
 * ada server yang tertinggal, dan tidak berebut folder build dengan
 * `dev:staging` yang mungkin sedang menyala.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';

export const PORT = 3210;
export const BASE = process.env.UJI_BASE ?? `http://127.0.0.1:${PORT}`;
export const BERKAS_SURAT = 'uji/hasil/surat-audit.jsonl';

export async function nyalakanServer(): Promise<Server | null> {
  if (process.env.UJI_BASE) return null;
  process.env.NEXT_DIST_DIR = '.next-audit';
  process.env.APP_BASE_URL = BASE;
  process.env.NEXTAUTH_URL = BASE;
  process.env.SURAT_UJI_BERKAS = BERKAS_SURAT;
  const { default: next } = await import('next');
  const app = next({ dev: true, dir: process.cwd(), hostname: '127.0.0.1', port: PORT });
  await app.prepare();
  const handle = app.getRequestHandler();
  const server = createServer((q, r) => void handle(q, r));
  await new Promise<void>((ok) => server.listen(PORT, '127.0.0.1', ok));
  console.log(`server uji di ${BASE} (dalam proses, .next-audit)`);
  return server;
}

/** `fetch` yang membawa cookie sesi NextAuth akun HRD uji. */
export async function masukHrd(email = 'uji.admin@contoh.test') {
  const password = process.env.UJI_PASSWORD;
  if (!password) throw new Error('UJI_PASSWORD kosong di env staging.');
  const kue = new Map<string, string>();
  const simpan = (res: Response) => {
    for (const c of res.headers.getSetCookie()) {
      const [pasangan] = c.split(';');
      const i = pasangan.indexOf('=');
      kue.set(pasangan.slice(0, i), pasangan.slice(i + 1));
    }
  };
  const header = () => [...kue].map(([k, v]) => `${k}=${v}`).join('; ');
  const csrf = await fetch(`${BASE}/api/auth/csrf`);
  simpan(csrf);
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const masuk = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: header() },
    body: new URLSearchParams({ csrfToken, email, password, json: 'true' }),
  });
  simpan(masuk);
  if (![...kue.keys()].some((k) => k.includes('session-token'))) throw new Error(`Login HRD uji gagal (${masuk.status}).`);
  return async (jalur: string, badan?: unknown) => {
    const res = await fetch(BASE + jalur, {
      method: badan === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: header() },
      body: badan === undefined ? undefined : JSON.stringify(badan),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  };
}

/** Berapa surat tertahan yang ditujukan ke alamat ini (satu baris JSONL = satu surat). */
export function hitungSurat(alamat: string): number {
  if (!existsSync(BERKAS_SURAT)) return 0;
  return readFileSync(BERKAS_SURAT, 'utf8')
    .split('\n')
    .filter((b) => b.trim() && b.toLowerCase().includes(alamat.toLowerCase())).length;
}
