/**
 * Bilah "Antrean WhatsApp: N dari M dibuka — lanjutkan" muncul sesudah halaman
 * dimuat ulang (antrean interview disimpan server, keputusan 5 November 2026).
 * STAGING SAJA, baca saja: membuka halaman & jendela antreannya, tidak membuka WhatsApp.
 *
 *   UJI_BASE=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/mockup-banding/cek-bilah-antrean.ts
 */
import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { join } from 'node:path';

async function main() {
  await mulai();
  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();
  await buka(p, '/hrd/lamaran?tab=INTERVIEW');
  await diam(p, 1500);
  await p.reload();
  await diam(p, 2500);
  const bilah = p.getByRole('button', { name: /Antrean WhatsApp: \d+ dari \d+ dibuka/ });
  const ada = await bilah.count();
  console.log(`  ${ada ? '✓' : '✗'} bilah antrean tampil sesudah muat ulang${ada ? ` — ${await bilah.first().innerText()}` : ''}`);
  if (ada) {
    await bilah.first().click();
    await diam(p, 1200);
    const butir = await p.getByText('undangan interview').count();
    console.log(`  ${butir ? '✓' : '✗'} jendela antrean memuat butir undangan interview (${butir})`);
    await p.screenshot({ path: join('uji/hasil/mockup-banding', '11-antrean-wa-interview-hasil.png') });
  }
  await ctx.close();
  await selesai();
  if (!ada) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
