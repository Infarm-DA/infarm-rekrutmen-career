/**
 * Screenshot halaman sesi sesudah 9j Tahap 9 (tidak ada papan mockup — hasil
 * saja), 1440×900. STAGING SAJA, baca saja.
 *
 *   12-sesi-interview   kandidat di tab Interview (Hendra): tanpa panel jadwal,
 *                       tanpa "Batalkan sesi", tanpa isian hasil wawancara
 *   13-sesi-offering    kandidat di tab Offering (Lina): penawaran & masuk kerja,
 *                       hasil wawancara hanya dibaca
 *   14-detail-halaman-sesi  Detail kandidat → "Buka halaman sesi"
 *
 *   UJI_BASE=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/mockup-banding/foto-sesi.ts
 */
import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const AKAR = 'uji/hasil/mockup-banding';
const data = JSON.parse(readFileSync(join(AKAR, '_data.json'), 'utf8')) as {
  lowongan: { id: string };
  kandidat: Record<string, { sessionId?: string }>;
};

async function main() {
  await mulai();
  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();
  for (const [k, nama] of [
    ['hendra', '12-sesi-interview'],
    ['lina', '13-sesi-offering'],
  ] as const) {
    await buka(p, `/hrd/sessions/${data.kandidat[k].sessionId}`);
    await diam(p, 1500);
    await p.screenshot({ path: join(AKAR, `${nama}-hasil.png`), fullPage: true });
    const batal = await p.getByRole('button', { name: 'Batalkan sesi' }).count();
    const hasil = await p.getByText('Pilih hasil wawancara').count();
    console.log(`  ✓ ${nama} — tombol Batalkan sesi: ${batal}, isian hasil wawancara: ${hasil}`);
  }
  await buka(p, `/hrd/lamaran?tab=INTERVIEW&posisi=${encodeURIComponent(data.lowongan.id)}`);
  await diam(p, 1000);
  await p.getByRole('button', { name: /Tindakan lain untuk UJI-AUDIT-9J — Hendra/ }).click();
  await p.locator('div.shadow-lg').getByRole('button', { name: 'Detail kandidat' }).click();
  await diam(p, 800);
  const link = await p.getByRole('link', { name: 'Buka halaman sesi' }).count();
  await p.screenshot({ path: join(AKAR, '14-detail-halaman-sesi-hasil.png') });
  console.log(`  ${link ? '✓' : '✗'} Detail kandidat memuat "Buka halaman sesi"`);
  await ctx.close();
  await selesai();
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
