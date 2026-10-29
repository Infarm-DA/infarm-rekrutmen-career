/**
 * Pembantu skrip uji audit yang memakai server: alamat `npm run dev:staging`,
 * login HRD uji, dan pembaca surat tertahan. STAGING SAJA.
 *
 * Server TIDAK dinyalakan dari sini (aturan pemilik, 29 Oktober 2026): satu-
 * satunya server uji yang boleh dipakai `npm run dev:staging` (127.0.0.1:3200).
 * Skrip memanggil `pastikanStaging({ server: BASE })` dari `./_pengaman` lebih
 * dulu — di sana dipastikan server itu memang mendengarkan di 127.0.0.1.
 */
import { existsSync, readFileSync } from 'node:fs';

export const BASE = process.env.UJI_BASE ?? 'http://localhost:3200';
/** Ditulis dev:staging (`scripts/dev-staging.ts`) untuk setiap surat tertahan. */
export const BERKAS_SURAT = 'uji/hasil/surat-dev-staging.jsonl';

/** `fetch` yang membawa cookie sesi NextAuth akun HRD uji. */
export async function masukHrd(email = 'uji.admin@contoh.test', sandi?: string) {
  const password = sandi ?? process.env.UJI_PASSWORD;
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
  const panggil = async (jalur: string, badan?: unknown) => {
    const res = await fetch(BASE + jalur, {
      method: badan === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: header() },
      body: badan === undefined ? undefined : JSON.stringify(badan),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json };
  };
  /** HTML satu halaman HRD (mis. untuk membaca lencana STAGING). */
  const halaman = async (jalur: string) => (await fetch(BASE + jalur, { headers: { Cookie: header() } })).text();
  /** Status + HTML satu halaman HRD — status 500 = halaman galat. */
  const buka = async (jalur: string) => {
    const res = await fetch(BASE + jalur, { headers: { Cookie: header() }, redirect: 'manual' });
    return { status: res.status, html: await res.text() };
  };
  return Object.assign(panggil, { halaman, buka });
}

/** Surat tertahan yang ditujukan ke alamat ini (satu baris JSONL = satu surat). */
export function suratKe(alamat: string): Array<{ perihal: string; teks: string; tujuanAsli: string[] }> {
  if (!existsSync(BERKAS_SURAT)) return [];
  return readFileSync(BERKAS_SURAT, 'utf8')
    .split('\n')
    .filter((b) => b.trim())
    .map((b) => JSON.parse(b) as { perihal: string; teks: string; tujuanAsli: string[] })
    .filter((s) => s.tujuanAsli.some((t) => t.toLowerCase().includes(alamat.toLowerCase())));
}

export function hitungSurat(alamat: string): number {
  return suratKe(alamat).length;
}
