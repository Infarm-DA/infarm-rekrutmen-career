/**
 * Screenshot pembanding jendela Tinjau hasil, tab Penilaian interview (9j
 * Tahap 7) — 1440×900, berdampingan dengan papan 4. STAGING SAJA, surat
 * DITAHAN. Tidak menekan tombol keputusan apa pun.
 *
 * Tiga keadaan: penilai lengkap (Dewi, 3/3), sebagian mengisi (Hendra, 1/2),
 * dan bertanda tidak hadir (Agus — jadwalnya dimundurkan ke masa lalu di
 * staging lalu ditandai lewat route yang sama dengan layar, sekali saja).
 *
 *   UJI_BASE=http://localhost:3500 UJI_BASE_URL=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit \
 *   PAPAN_DIR=<folder papan-4.png> npx tsx uji/mockup-banding/foto-tinjau.ts
 */
import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BrowserContext, Page } from '@playwright/test';
import { request } from '@playwright/test';
import { masuk as masukApi, prisma } from '../bantu/uji';

const AKAR = 'uji/hasil/mockup-banding';
const data = JSON.parse(readFileSync(join(AKAR, '_data.json'), 'utf8')) as {
  lowongan: { id: string };
  kandidat: Record<string, { sessionId?: string }>;
};
const PAPAN = process.env.PAPAN_DIR ?? '';
const AWALAN = 'UJI-AUDIT-9J —';

async function banding(ctx: BrowserContext, nama: string, keterangan: string) {
  const hasil = join(AKAR, `${nama}-hasil.png`);
  const mockup = join(AKAR, `${nama}-mockup.png`);
  copyFileSync(join(PAPAN, 'papan-4.png'), mockup);
  const html = resolve(AKAR, `_${nama}.html`);
  writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff;font:13px system-ui">
<div style="display:flex;flex-direction:column;gap:16px;padding:16px">
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Mockup</b> — papan 4</figcaption><img src="${pathToFileURL(resolve(mockup)).href}" style="width:1440px;border:1px solid #ddd"></figure>
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Hasil</b> — staging, 1440×900 · ${keterangan}</figcaption><img src="${pathToFileURL(resolve(hasil)).href}" style="width:1440px;border:1px solid #ddd"></figure>
</div></body>`,
  );
  const b = await ctx.newPage();
  await b.setViewportSize({ width: 1474, height: 900 });
  await b.goto(pathToFileURL(html).href);
  await diam(b, 400);
  await b
    .screenshot({ path: join(AKAR, `${nama}-banding.png`), fullPage: true })
    .catch(() => b.screenshot({ path: join(AKAR, `${nama}-banding-baru.png`), fullPage: true }));
  await b.close();
}

async function bukaTinjau(p: Page, nama: string) {
  await buka(p, `/hrd/lamaran?tab=INTERVIEW&posisi=${encodeURIComponent(data.lowongan.id)}`);
  await diam(p, 800);
  const baris = p.locator('tr').filter({ hasText: `${AWALAN} ${nama}` });
  const langsung = baris.getByRole('button', { name: 'Tinjau hasil', exact: true });
  if (await langsung.count()) await langsung.first().click();
  else {
    await p.getByRole('button', { name: `Tindakan lain untuk ${AWALAN} ${nama}` }).click();
    // Panel menu ⋯ melayang di luar tabel (shadow-lg) — jangan sampai mengenai tombol baris lain.
    await p.locator('div.shadow-lg').getByRole('button', { name: 'Tinjau hasil', exact: true }).click();
  }
  await p.getByRole('dialog').getByText('Rekomendasi penilai adalah bahan bacaan').waitFor();
  await diam(p, 600);
}

async function main() {
  await mulai();
  // Agus: bertanda tidak hadir (sekali saja — kalau sudah bertanda, dibiarkan).
  const agus = data.kandidat.agus?.sessionId;
  if (agus) {
    const s = await prisma.testSession.findUniqueOrThrow({ where: { id: agus }, select: { interviewAt: true, tidakHadirPada: true } });
    if (!s.tidakHadirPada) {
      if (!s.interviewAt || s.interviewAt > new Date()) {
        await prisma.testSession.update({ where: { id: agus }, data: { interviewAt: new Date(Date.now() - 2 * 86_400_000) } });
      }
      const api = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
      await masukApi(api, 'uji.admin@contoh.test');
      const r = await api.post(`/api/hrd/sessions/${agus}`, { data: { action: 'TANDAI_TIDAK_HADIR' } });
      console.log(`  tandai tidak hadir Agus: ${r.status()}`);
      await api.dispose();
    }
  }

  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();
  for (const [nama, kunci, ket] of [
    ['Dewi Kartika', '08-tinjau-penilai-lengkap', 'penilai lengkap (3 dari 3)'],
    ['Hendra Wijaya', '09-tinjau-penilai-sebagian', 'sebagian penilai mengisi (1 dari 2)'],
    ['Agus Firmansyah', '10-tinjau-tidak-hadir', 'bertanda tidak hadir'],
  ] as const) {
    await bukaTinjau(p, nama);
    await p.screenshot({ path: join(AKAR, `${kunci}-hasil.png`) });
    await banding(ctx, kunci, ket);
    await p.getByRole('dialog').getByRole('button', { name: 'Tutup' }).first().click();
    await diam(p, 300);
    console.log(`  ✓ ${kunci}`);
  }
  await ctx.close();
  await selesai();
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
