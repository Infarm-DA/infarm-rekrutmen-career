/**
 * Screenshot pembanding jendela jadwal 9j (Tahap 5–6) — 1440×900, berdampingan
 * dengan papan 2 (jadwal massal) dan papan 3 (Jadwalkan ulang). STAGING SAJA,
 * surat DITAHAN. TIDAK menekan tombol simpan apa pun — hanya mengisi jendela.
 *
 *   UJI_BASE=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit \
 *   PAPAN_DIR=<folder papan-2.png & papan-3.png> npx tsx uji/mockup-banding/foto-jadwal.ts
 */
import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BrowserContext, Page } from '@playwright/test';

const AKAR = 'uji/hasil/mockup-banding';
const data = JSON.parse(readFileSync(join(AKAR, '_data.json'), 'utf8')) as { lowongan: { id: string } };
const PAPAN = process.env.PAPAN_DIR ?? '';
const AWALAN = 'UJI-AUDIT-9J —';
const lusa = (() => {
  const d = new Date(Date.now() + 7 * 3600_000 + 5 * 86_400_000);
  return d.toISOString().slice(0, 10);
})();

async function banding(ctx: BrowserContext, nama: string, papan: number, keterangan: string) {
  const hasil = join(AKAR, `${nama}-hasil.png`);
  const mockup = join(AKAR, `${nama}-mockup.png`);
  copyFileSync(join(PAPAN, `papan-${papan}.png`), mockup);
  const html = resolve(AKAR, `_${nama}.html`);
  writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff;font:13px system-ui">
<div style="display:flex;flex-direction:column;gap:16px;padding:16px">
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Mockup</b> — papan ${papan}</figcaption><img src="${pathToFileURL(resolve(mockup)).href}" style="width:1440px;border:1px solid #ddd"></figure>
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

/** Gulung isi jendela ke atas sebelum dipotret — mockup memotret bagian atasnya. */
async function keAtas(p: Page) {
  await p.evaluate(`(() => { if (document.activeElement) document.activeElement.blur(); document.querySelectorAll('[role="dialog"] .overflow-y-auto').forEach((e) => { e.scrollTop = 0; }); })()`);
  await diam(p, 200);
}

async function bukaTab(p: Page) {
  await buka(p, `/hrd/lamaran?tab=INTERVIEW&posisi=${encodeURIComponent(data.lowongan.id)}`);
  await diam(p, 800);
}

async function main() {
  await mulai();
  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();

  // 1–2. Jendela MASSAL (3 kandidat belum dijadwalkan): Online lalu Offline.
  await bukaTab(p);
  for (const n of ['Rina Lestari', 'Bayu Saputra', 'Citra Dewanti']) {
    await p.getByRole('checkbox', { name: `Pilih ${AWALAN} ${n}` }).check();
  }
  await p.getByRole('button', { name: 'Atur jadwal & kirim undangan…' }).click();
  const dlg = p.getByRole('dialog');
  await dlg.getByText('Berlaku untuk semua kandidat').waitFor();
  await dlg.getByRole('button', { name: 'Online', exact: true }).click();
  await dlg.getByPlaceholder('https://meet.google.com/…').first().fill('https://meet.google.com/abc-defg-hij');
  await dlg.getByPlaceholder('mis. Mohon hadir 10 menit lebih awal dan membawa KTP.').fill('Mohon bergabung 5 menit lebih awal dan siapkan KTP (contoh).');
  await dlg.getByLabel('Tanggal mulai').fill(lusa);
  await dlg.getByRole('button', { name: 'Terapkan' }).click();
  const dimas = dlg.locator('label').filter({ hasText: 'Dimas Pratama' }).getByRole('checkbox');
  if (await dimas.isChecked()) await dimas.uncheck();
  await keAtas(p);
  await diam(p, 300);
  await p.screenshot({ path: join(AKAR, '04-jadwal-massal-online-hasil.png') });
  await banding(ctx, '04-jadwal-massal-online', 2, 'jendela massal, Online, 3 kandidat');
  // Link khusus satu kandidat (permintaan 5 November 2026): yang lain tetap ikut link umum.
  const linkBayu = dlg.getByLabel(`Link meeting ${AWALAN} Bayu Saputra`);
  await linkBayu.fill('https://meet.google.com/bayu-khusus');
  await p.evaluate('document.activeElement && document.activeElement.blur()');
  await dlg.getByText('Jadwal per kandidat').scrollIntoViewIfNeeded();
  await diam(p, 300);
  await p.screenshot({ path: join(AKAR, '04b-jadwal-massal-link-per-kandidat-hasil.png') });
  await linkBayu.fill('');

  await dlg.getByRole('button', { name: 'Offline', exact: true }).click();
  await dlg.getByPlaceholder('mis. Kantor Infarm Bogor, Ruang Rapat 2').first().fill('Kantor Infarm Bogor, Ruang Rapat 2');
  await keAtas(p);
  await diam(p, 300);
  await p.screenshot({ path: join(AKAR, '05-jadwal-massal-offline-hasil.png') });
  await banding(ctx, '05-jadwal-massal-offline', 2, 'jendela massal, Offline, 3 kandidat');
  await dlg.getByRole('button', { name: 'Batal' }).click();

  // 3. Jendela SATUAN (tombol baris "Atur jadwal & kirim").
  await bukaTab(p);
  const baris = p.locator('tr').filter({ hasText: `${AWALAN} Rina Lestari` });
  await baris.getByRole('button', { name: 'Atur jadwal & kirim' }).click();
  await p.getByRole('dialog').getByText('Berlaku untuk semua kandidat').waitFor();
  await p.getByRole('dialog').getByPlaceholder('mis. Kantor Infarm Bogor, Ruang Rapat 2').first().fill('Kantor Infarm Bogor, Ruang Rapat 2');
  await keAtas(p);
  await diam(p, 300);
  await p.screenshot({ path: join(AKAR, '06-jadwal-satuan-hasil.png') });
  await banding(ctx, '06-jadwal-satuan', 2, 'jendela satuan, 1 kandidat');
  await p.getByRole('dialog').getByRole('button', { name: 'Batal' }).click();

  // 4. JADWALKAN ULANG — kandidat bertanda tidak hadir (Fajar).
  await bukaTab(p);
  await p.locator('tr').filter({ hasText: `${AWALAN} Fajar Nugroho` }).getByRole('button', { name: 'Jadwalkan ulang' }).click();
  const ul = p.getByRole('dialog');
  await ul.getByText('Jadwal baru').waitFor();
  await diam(p, 600);
  await ul.locator('input[type="date"]').fill(lusa);
  await ul.getByPlaceholder('mis. Kandidat tidak hadir, minta dijadwalkan ulang lewat telepon.').fill('Kandidat tidak hadir, minta dijadwalkan ulang lewat telepon (contoh).');
  await keAtas(p);
  await diam(p, 300);
  await p.screenshot({ path: join(AKAR, '07-jadwal-ulang-tidak-hadir-hasil.png') });
  await banding(ctx, '07-jadwal-ulang-tidak-hadir', 3, 'Jadwalkan ulang, kandidat bertanda Tidak hadir');

  console.log('  ✓ 04–07');
  await ctx.close();
  await selesai();
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
