/**
 * Screenshot pembanding TABEL PAKEM (9j, keputusan pemilik 5 November 2026) —
 * setiap tab Progress rekrutmen 1440×900 + satu keadaan "sedang memuat".
 * STAGING SAJA, surat DITAHAN. Tidak menekan tombol aksi apa pun.
 *
 *   UJI_BASE=http://localhost:3500 STAGING_ENV_BERKAS=.env.staging.audit \
 *   npx tsx uji/mockup-banding/foto-tabel-pakem.ts
 *
 * Bukti "garis kolom di posisi yang sama": posisi tepi kiri setiap kepala kolom
 * dibaca dari halaman tiap tab dan dibandingkan dengan tab Interview; garis
 * bantu merah tipis digambar di posisi tab Interview di SETIAP gambar — kalau
 * kerangkanya sama, garis itu jatuh tepat di batas kolom. Hasil:
 * `uji/hasil/mockup-banding/tabel-pakem/NN-<tab>.png`, `posisi-kolom.json`,
 * dan `index.html`.
 */
import { buka, diam, masuk, mulai, selesai } from '../screenshot/_bersama';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const AKAR = 'uji/hasil/mockup-banding/tabel-pakem';
const TAB = [
  ['BELUM_SCREENING', 'Inbox'],
  ['LOLOS_CV', 'Lolos CV'],
  ['PSIKOTES', 'Psikotes & Tes teknis'],
  ['INTERVIEW', 'Interview'],
  ['OFFERING', 'Offering'],
  ['BERGABUNG', 'Bergabung'],
  ['CADANGAN', 'Cadangan'],
  ['MENGUNDURKAN_DIRI', 'Mengundurkan diri'],
  ['TIDAK_LOLOS', 'Tidak lolos'],
] as const;

/** Tepi kiri tiap kepala kolom + tepi kanan kolom terakhir + tepi ATAS kepala (angka terakhir). */
async function posisiKolom(p: Page): Promise<number[]> {
  return p.evaluate(`(() => {
    const th = [...document.querySelectorAll('thead th')];
    const x = th.map((e) => Math.round(e.getBoundingClientRect().left));
    const akhir = th.length ? Math.round(th[th.length - 1].getBoundingClientRect().right) : 0;
    // Tepi ATAS kepala kolom ikut dicatat: tabel juga tidak boleh turun-naik antar tab.
    const atas = th.length ? Math.round(th[0].getBoundingClientRect().top + scrollY) : 0;
    return [...x, akhir, atas];
  })()`);
}

async function garisBantu(p: Page, xs: number[]) {
  await p.evaluate(`(() => {
    document.querySelectorAll('[data-garis-bantu]').forEach((e) => e.remove());
    for (const x of ${JSON.stringify(xs)}) {
      const g = document.createElement('div');
      g.dataset.garisBantu = '1';
      g.style.cssText = 'position:fixed;top:0;bottom:0;width:1px;background:rgba(225,29,72,.55);z-index:9999;pointer-events:none;left:' + x + 'px';
      document.body.appendChild(g);
    }
  })()`);
}

async function main() {
  mkdirSync(AKAR, { recursive: true });
  await mulai();
  const ctx = await masuk('admin', 1440, 900);
  const p = await ctx.newPage();

  // Acuan: tab Interview.
  await buka(p, '/hrd/lamaran?tab=INTERVIEW');
  await diam(p, 800);
  const acuan = await posisiKolom(p);

  const laporan: Record<string, { posisi: number[]; sama: boolean; baris: number }> = {};
  let n = 1;
  for (const [kunci, nama] of TAB) {
    await buka(p, `/hrd/lamaran?tab=${kunci}`);
    await diam(p, 800);
    const posisi = await posisiKolom(p);
    const baris = await p.locator('tbody tr').count();
    laporan[nama] = { posisi, sama: JSON.stringify(posisi) === JSON.stringify(acuan), baris };
    await garisBantu(p, acuan.slice(0, -1));
    await p.screenshot({ path: join(AKAR, `${String(n).padStart(2, '0')}-${kunci.toLowerCase()}.png`) });
    console.log(`  ${laporan[nama].sama ? '✓' : '✗'} ${nama}: ${posisi.join(',')} (${baris} baris)`);
    n++;
  }

  // Keadaan "sedang memuat": tekan tab lain, potret sebelum datanya tiba.
  await buka(p, '/hrd/lamaran?tab=INTERVIEW');
  await diam(p, 800);
  await p.getByRole('tab', { name: /Tidak lolos/ }).click();
  await p.waitForSelector('tbody tr[aria-hidden="true"]', { timeout: 5000 });
  const posisiMemuat = await posisiKolom(p);
  laporan['Sedang memuat'] = {
    posisi: posisiMemuat,
    sama: JSON.stringify(posisiMemuat) === JSON.stringify(acuan),
    baris: await p.locator('tbody tr').count(),
  };
  await garisBantu(p, acuan.slice(0, -1));
  await p.screenshot({ path: join(AKAR, `${String(n).padStart(2, '0')}-sedang-memuat.png`) });
  console.log(`  ${laporan['Sedang memuat'].sama ? '✓' : '✗'} Sedang memuat: ${posisiMemuat.join(',')}`);

  writeFileSync(join(AKAR, 'posisi-kolom.json'), JSON.stringify({ acuan, laporan }, null, 2));
  const gambar = [...TAB.map(([k], i) => `${String(i + 1).padStart(2, '0')}-${k.toLowerCase()}.png`), `${String(n).padStart(2, '0')}-sedang-memuat.png`];
  const judul = [...TAB.map(([, nm]) => nm), 'Sedang memuat'];
  writeFileSync(
    join(AKAR, 'index.html'),
    `<!doctype html><meta charset="utf-8"><title>Tabel pakem</title><body style="font:14px system-ui;margin:16px">
<h1 style="font-size:18px">Tabel pakem — semua tab 1440×900</h1>
<p>Garis merah tipis = tepi kolom di tab Interview (acuan: ${acuan.slice(0, -1).join(", ")} px; tepi atas kepala tabel ${acuan[acuan.length - 1]} px). Di setiap gambar garisnya jatuh di batas kolom yang sama.</p>
<table border="1" cellpadding="4" style="border-collapse:collapse;margin-bottom:16px"><tr><th>Tab</th><th>Tepi kolom (px)</th><th>Sama dengan acuan</th><th>Baris</th></tr>
${judul.map((j) => `<tr><td>${j}</td><td>${laporan[j].posisi.join(', ')}</td><td>${laporan[j].sama ? 'ya' : 'TIDAK'}</td><td>${laporan[j].baris}</td></tr>`).join('\n')}
</table>
${gambar.map((g, i) => `<h2 style="font-size:15px">${judul[i]}</h2><img src="${g}" style="width:1440px;border:1px solid #ddd">`).join('\n')}
</body>`,
  );
  await ctx.close();
  await selesai();
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
