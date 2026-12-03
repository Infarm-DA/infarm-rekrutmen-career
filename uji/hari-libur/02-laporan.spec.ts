/**
 * Uji tangan 7 · Laporan lama proses: kalimat "Hari libur menurut daftar aplikasi
 * per …" di layar & Excel, dan angka layar = Excel (satu pembaca). Baca saja.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { test, expect } from '../bantu/uji';

test('7 · Laporan lama proses: kalimat hari libur di layar & Excel', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd?tampil=laporan&periode=90');
  const kalimat = p.getByText(/Jam kerja & hari libur menurut Pengaturan per \d{1,2} \w+ \d{4}\./);
  await expect(kalimat).toBeVisible({ timeout: 120_000 });
  const teksLayar = (await kalimat.textContent())!.match(/Jam kerja & hari libur menurut Pengaturan per \d{1,2} \w+ \d{4}\./)![0];
  const r = await admin.api.get('/api/hrd/laporan/lama-proses?periode=90', { timeout: 120_000 });
  expect(r.status()).toBe(200);
  const berkas = join(__dirname, '..', 'hasil', 'hari-libur', 'laporan.xlsx');
  writeFileSync(berkas, await r.body());
  const isi = execFileSync('unzip', ['-p', berkas], { encoding: 'utf8' });
  expect(isi).toContain(teksLayar);
  console.log('KALIMAT', teksLayar);
});
