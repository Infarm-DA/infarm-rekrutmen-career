import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { bacaData } from './_e2e';

async function main() {
  await mulai();
  const d = bacaData();
  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();
  await buka(p, `/hrd/lamaran?posisi=${d.L1!.id}`);
  await diam(p, 800);
  const btn = p.getByRole('button', { name: /^Tindakan lain untuk UJI-E2E — A5/ });
  console.log('tombol', await btn.count(), await btn.first().getAttribute('aria-label'));
  await btn.first().click();
  await diam(p, 500);
  console.log((await p.locator('body').innerText()).match(/Detail[^\n]*|Rincian[^\n]*|Ubah data[^\n]*/g));
  await p.screenshot({ path: 'uji/hasil/e2e/_debug.png' });
  await ctx.close();
  await selesai();
}
main();
