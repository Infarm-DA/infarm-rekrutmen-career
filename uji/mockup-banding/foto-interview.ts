/**
 * Screenshot pembanding tab Interview (Tahap 4 rencana 9j) — papan 1, 1440×900.
 * STAGING SAJA, surat DITAHAN. Tidak menekan tombol aksi apa pun: dua kandidat
 * dicentang (bilah aksi massal tampil) dan menu ⋯ satu baris dibuka.
 *
 *   UJI_BASE=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit \
 *   PAPAN_DIR=<folder berisi papan-1.png> npx tsx uji/mockup-banding/foto-interview.ts
 *
 * Hasil: `03-interview-hasil.png`, `03-interview-mockup.png`, dan
 * `03-interview-banding.png` (mockup di atas, hasil di bawah).
 */
import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const AKAR = 'uji/hasil/mockup-banding';
const data = JSON.parse(readFileSync(join(AKAR, '_data.json'), 'utf8')) as { lowongan: { id: string } };
const PAPAN = process.env.PAPAN_DIR ?? '';
const AWALAN = 'UJI-AUDIT-9J —';

async function main() {
  await mulai();
  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();
  await buka(p, `/hrd/lamaran?tab=INTERVIEW&posisi=${encodeURIComponent(data.lowongan.id)}`);
  await diam(p, 800);
  for (const nama of ['Dewi Kartika', 'Hendra Wijaya']) {
    await p.getByRole('checkbox', { name: `Pilih ${AWALAN} ${nama}` }).check();
  }
  await p.evaluate('window.scrollTo(0, 0)');
  await p.getByRole('button', { name: `Tindakan lain untuk ${AWALAN} Agus Firmansyah` }).click();
  await diam(p, 500);
  const nama = '03-interview';
  const hasil = join(AKAR, `${nama}-hasil.png`);
  await p.screenshot({ path: hasil });
  // Potongan dekat kolom Status (Perlu keputusan · Terjadwal · Formulir diisi berdampingan,
  // jawaban Tahap 4 butir 2).
  await p.screenshot({ path: join(AKAR, `${nama}-lencana.png`), clip: { x: 255, y: 555, width: 245, height: 310 } });
  const sumber = join(PAPAN, 'papan-1.png');
  if (!existsSync(sumber)) throw new Error(`papan mockup tidak ada: ${sumber}`);
  const mockup = join(AKAR, `${nama}-mockup.png`);
  copyFileSync(sumber, mockup);
  const html = resolve(AKAR, `_${nama}.html`);
  writeFileSync(
    html,
    `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff;font:13px system-ui">
<div style="display:flex;flex-direction:column;gap:16px;padding:16px">
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Mockup</b> — papan 1</figcaption><img src="${pathToFileURL(resolve(mockup)).href}" style="width:1440px;border:1px solid #ddd"></figure>
<figure style="margin:0"><figcaption style="margin-bottom:6px"><b>Hasil</b> — staging, 1440×900</figcaption><img src="${pathToFileURL(resolve(hasil)).href}" style="width:1440px;border:1px solid #ddd"></figure>
</div></body>`,
  );
  const b = await ctx.newPage();
  await b.setViewportSize({ width: 1474, height: 900 });
  await b.goto(pathToFileURL(html).href);
  await diam(b, 500);
  // Berkas yang sedang dibuka di penampil gambar Windows terkunci — tulis ke nama lain.
  await b
    .screenshot({ path: join(AKAR, `${nama}-banding.png`), fullPage: true })
    .catch(() => b.screenshot({ path: join(AKAR, `${nama}-banding-baru.png`), fullPage: true }));
  await b.close();
  console.log(`  ✓ ${nama}`);
  await ctx.close();
  await selesai();
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
