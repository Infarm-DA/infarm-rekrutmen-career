/**
 * UKUR KECEPATAN halaman HRD — 3 putaran per halaman, hanya GET (30 November 2026).
 *
 *   UJI_BASE=http://127.0.0.1:3600 STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/ukur.ts <label>
 *
 * `UJI_BASE` wajib: pengaman bersama (`uji/audit/_pengaman.ts`) membaca lencana STAGING
 * server dari alamat itu (bawaannya port 3400).
 *
 * Syarat: server `uji/kecepatan/server.ts start` sudah menyala (port 3600).
 * Tulisan ke staging: hanya cap login akun uji admin. Halaman yang membuka jendela
 * (Tinjau hasil) diukur lewat route API-nya — membuka jendelanya menulis `jendela_dibuka`.
 *
 * Yang dicatat per putaran:
 *   ttfb, tampil (load), siapKlik (jaringan diam), html & gzip (KB), js terurai/terkirim (KB),
 *   kueri  = perintah SQL selama permintaan HALAMAN (termasuk BEGIN/COMMIT),
 *   gel    = gelombang: rantai terpanjang kueri yang tidak bertumpang (≈ perjalanan berurutan),
 *   murni  = ttfb dikurangi waktu menunggu database (≈ kerja server sendiri),
 *   susulan = kueri sesudah HTML selesai (panggilan dari peramban, mis. antrean WA).
 * Perkiraan produksi = murni + gel × 2,5 ms (Vercel sin1 → pooler Singapura + eksekusi baca).
 * Hasil: `uji/hasil/kecepatan/<label>.json` + tabel ringkas di layar.
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
import { BASE, LOG_KUERI } from './server';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

type Kueri = { t: number; d: number; q: string };
const bacaLog = (): Kueri[] =>
  existsSync(LOG_KUERI) ? readFileSync(LOG_KUERI, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as Kueri) : [];

/** Rantai terpanjang kueri yang tidak bertumpang tindih, dan lama total database sibuk. */
export function gelombang(q: Kueri[]): { gel: number; sibuk: number } {
  const x = q.map((k) => ({ s: k.t - k.d, e: k.t })).sort((a, b) => a.e - b.e);
  const ch = x.map(() => 1);
  for (let i = 0; i < x.length; i++) for (let j = 0; j < i; j++) if (x[j].e <= x[i].s + 5) ch[i] = Math.max(ch[i], ch[j] + 1);
  const iv = [...x].sort((a, b) => a.s - b.s);
  let sibuk = 0;
  let cs = -1;
  let ce = -1;
  for (const k of iv) {
    if (k.s > ce) {
      if (ce > cs) sibuk += ce - cs;
      cs = k.s;
      ce = k.e;
    } else ce = Math.max(ce, k.e);
  }
  if (ce > cs) sibuk += ce - cs;
  return { gel: ch.length ? Math.max(...ch) : 0, sibuk: Math.round(sibuk) };
}

const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const label = process.argv[2] ?? 'ukur';
  await pastikanStaging({ server: BASE });

  // Id contoh — BACA saja.
  const sesiBertes = await prisma.testSession.findFirst({
    where: { simulasi: false, attempts: { some: { result: { isNot: null } } }, applications: { some: {} } },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  const tanpaTes = await prisma.testSession.findFirst({
    where: { simulasi: false, attempts: { none: {} }, progress: { offerStatus: { not: null } }, hiringDecision: { not: null } },
    select: { id: true },
  });
  await prisma.$disconnect();
  if (!sesiBertes || !tanpaTes) throw new Error('Sesi contoh tidak ditemukan di staging.');

  const halaman: [string, string][] = [
    ['Kandidat', '/hrd'],
    ['Progress · Inbox', '/hrd/lamaran'],
    ['Progress · Psikotes & Tes teknis', '/hrd/lamaran?tab=PSIKOTES'],
    ['Progress · Tidak lolos', '/hrd/lamaran?tab=TIDAK_LOLOS'],
    ['Progress · Inbox + cari', '/hrd/lamaran?cari=an'],
    ['Tinjau hasil (API)', `/api/hrd/sessions/${sesiBertes.id}/hasil`],
    ['Pengaturan lowongan · Dokumen', '/hrd/pengaturan-lowongan?tab=dokumen'],
    ['Template pesan', '/hrd/template-pesan'],
    ['Halaman sesi (bertes)', `/hrd/sessions/${sesiBertes.id}`],
    ['Halaman sesi (Offering tanpa tes)', `/hrd/sessions/${tanpaTes.id}`],
  ];

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const csrf = (await (await ctx.request.get(`${BASE}/api/auth/csrf`)).json()) as { csrfToken: string };
  const masuk = await ctx.request.post(`${BASE}/api/auth/callback/credentials`, {
    form: { email: 'uji.admin@contoh.test', password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
  });
  if (masuk.status() >= 400) throw new Error(`Login gagal (${masuk.status()}).`);

  type Putaran = Record<string, number | string | null>;
  const hasil: { nama: string; jalur: string; putaran: Putaran[] }[] = [];
  for (const [nama, jalur] of halaman) {
    const putaran: Putaran[] = [];
    for (let i = 1; i <= 3; i++) {
      await tunggu(1200);
      const awal = bacaLog().length;
      const t0 = Date.now();
      let p: Putaran;
      let akhirDok: number;
      if (jalur.startsWith('/api/')) {
        const res = await ctx.request.get(BASE + jalur);
        const body = await res.body();
        akhirDok = Date.now();
        p = { status: res.status(), ttfb: akhirDok - t0, htmlKB: +(body.length / 1024).toFixed(1), gzipKB: +(gzipSync(body).length / 1024).toFixed(1) };
      } else {
        const page = await ctx.newPage();
        const res = await page.goto(BASE + jalur, { waitUntil: 'load', timeout: 180_000 });
        const tampil = Date.now() - t0;
        await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => {});
        const siapKlik = Date.now() - t0;
        const body = res ? await res.body() : Buffer.alloc(0);
        const nav = await page.evaluate(() => {
          const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
          const js = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter((e) => /\.js(\?|$)/.test(e.name));
          return {
            ttfb: Math.round(n.responseStart - n.requestStart),
            akhirRespons: Math.round(n.responseEnd),
            jsKB: Math.round(js.reduce((a, e) => a + e.decodedBodySize, 0) / 1024),
            jsKirimKB: Math.round(js.reduce((a, e) => a + e.encodedBodySize, 0) / 1024),
          };
        });
        akhirDok = t0 + nav.akhirRespons;
        p = {
          status: res?.status() ?? null,
          ttfb: nav.ttfb,
          tampil,
          siapKlik,
          htmlKB: +(body.length / 1024).toFixed(1),
          gzipKB: +(gzipSync(body).length / 1024).toFixed(1),
          jsKB: nav.jsKB,
          jsKirimKB: nav.jsKirimKB,
        };
        await page.close();
      }
      await tunggu(800);
      const semua = bacaLog().slice(awal).filter((k) => k.t - k.d >= t0 - 50);
      const dok = semua.filter((k) => k.t <= akhirDok + 30);
      const g = gelombang(dok);
      p.kueri = dok.length;
      p.gel = g.gel;
      p.murni = Math.max(0, Number(p.ttfb) - g.sibuk);
      p.prodMs = Math.round(Number(p.murni) + g.gel * 2.5);
      p.susulan = semua.length - dok.length;
      putaran.push(p);
      console.log(`${nama} #${i}`, JSON.stringify(p));
    }
    hasil.push({ nama, jalur, putaran });
  }
  await browser.close();

  mkdirSync(resolve('uji', 'hasil', 'kecepatan'), { recursive: true });
  const berkas = resolve('uji', 'hasil', 'kecepatan', `${label}.json`);
  writeFileSync(berkas, JSON.stringify({ label, pada: new Date().toISOString(), hasil }, null, 1));

  console.log(`\n| Halaman | kueri | gel | TTFB laptop (ms) | murni | perkiraan prod (ms) | susulan | HTML (gzip) KB | JS KB |`);
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const h of hasil) {
    const m = (k: string) => median(h.putaran.map((p) => Number(p[k] ?? 0)));
    console.log(`| ${h.nama} | ${m('kueri')} | ${m('gel')} | ${m('ttfb')} | ${m('murni')} | ${m('prodMs')} | ${m('susulan')} | ${m('htmlKB')} (${m('gzipKB')}) | ${m('jsKB')} |`);
  }
  console.log(`\nTersimpan: ${berkas}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
