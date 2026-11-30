/**
 * UJI LAYAR sesudah optimasi kecepatan (30 November 2026) — STAGING, surat DITAHAN.
 *
 *   UJI_BASE=http://127.0.0.1:3600 STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/uji-layar.ts [--8-jendela]
 *
 * Yang diperiksa (tanpa menyimpan apa pun):
 *  - setiap tab Progress rekrutmen (+ kata cari) terbuka tanpa galat, ada tabelnya;
 *  - kapsul "Lamaran ganda" / "Pernah melamar" tergambar;
 *  - setiap jendela yang bisa dibuka dari menu ⋯ / tombol utama baris SAMARAN tiap tab terbuka
 *    (potongan JS `next/dynamic` termuat) lalu ditutup Esc — tidak ada tombol simpan yang ditekan;
 *  - Detail kandidat → Riwayat lamaran → "Tampilkan N lamaran lainnya" memuat daftar lengkap;
 *  - Dokumen → pratinjau WhatsApp termuat ("Memuat…" lalu teks);
 *  - Halaman sesi Offering tanpa tes TIDAK memuat "Belum ada tes yang selesai", sesi bertes tetap terbuka.
 *
 * Tulisan ke staging: cap login akun uji, dan `jendela_dibuka` (peringatan dua HRD) untuk
 * baris SAMARAN yang jendelanya dibuka — karena itu jendela hanya dibuka di baris Samaran.
 * Hasil: `uji/hasil/kecepatan/uji-layar.json`.
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
import { BASE } from './server';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { ujiDelapanJendela } from './uji-8-jendela';

const TAB = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG', 'CADANGAN', 'MENGUNDURKAN_DIRI', 'TIDAK_LOLOS'];
/**
 * Butir yang LANGSUNG bertindak (menulis) — tidak pernah diklik di uji ini. "Link tes…"
 * ikut: jendelanya mencatat LIHAT_LINK di review_logs begitu dibuka (30 Nov 2026).
 */
const JANGAN = /Lihat link|Link tes|Batalkan|Buat link|Tandai tidak hadir|Cek balasan|Buka antrean|Hitung ulang|Hapus|Buka lamaran|Buka sesi|Buka di tab|Unduh|Salin/i;

type Catat = { langkah: string; ok: boolean; ket?: string };
const catat: Catat[] = [];
const tulis = (langkah: string, ok: boolean, ket?: string) => {
  catat.push({ langkah, ok, ket });
  console.log(`${ok ? '✓' : '✗'} ${langkah}${ket ? ` — ${ket}` : ''}`);
};

async function dialogTerbuka(page: Page, ms = 15_000): Promise<boolean> {
  return page
    .locator('[role="dialog"][aria-modal="true"]')
    .last()
    .waitFor({ state: 'visible', timeout: ms })
    .then(() => true)
    .catch(() => false);
}
async function tutupSemuaDialog(page: Page) {
  for (let i = 0; i < 4; i++) {
    if ((await page.locator('[role="dialog"][aria-modal="true"]').count()) === 0) return;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
}

/** Riwayat lamaran di Detail kandidat yang SEDANG terbuka: lipatan + jendela Tandai ganda (tanpa simpan). */
async function ujiRiwayat(page: Page, label: string, jendela: Set<string>) {
  // Bagian Riwayat dimuat lewat next/dynamic (optimasi #5) — tunggu potongannya.
  const ada = await page
    .getByText('Riwayat lamaran kandidat ini')
    .first()
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (!ada) {
    tulis(`  [${label}] Riwayat lamaran`, true, 'tidak ada lamaran lain');
    return;
  }
  const buka = page.getByRole('link', { name: 'Buka lamaran' });
  const lipat = page.getByRole('button', { name: /Tampilkan \d+ lamaran lainnya/ });
  if ((await lipat.count()) > 0) {
    const n = Number(((await lipat.first().innerText()).match(/\d+/) ?? ['0'])[0]);
    const sebelum = await buka.count();
    await lipat.first().click();
    await page.getByRole('button', { name: 'Sembunyikan' }).waitFor({ timeout: 30_000 }).catch(() => {});
    const sesudah = await buka.count();
    const gagalMuat = await page.getByText('Daftar lengkap gagal dimuat').count();
    tulis(`  [${label}] Riwayat lamaran → Tampilkan ${n} lainnya`, sesudah === sebelum + n && gagalMuat === 0, `${sebelum} → ${sesudah} lamaran`);
  } else tulis(`  [${label}] Riwayat lamaran`, true, `tanpa lipatan, ${await buka.count()} lamaran`);
  const tandai = page.getByRole('button', { name: 'Tandai lamaran ini sebagai ganda' }).first();
  if ((await tandai.count()) > 0 && (await tandai.isEnabled())) {
    // Detail kandidat ditutup lalu jendela "Tandai sebagai ganda" dibuka (dimuat next/dynamic).
    await tandai.click();
    const t = await page
      .locator('[role="dialog"][aria-modal="true"]', { hasText: 'Tandai sebagai ganda' })
      .last()
      .waitFor({ timeout: 15_000 })
      .then(() => true)
      .catch(() => false);
    if (t) jendela.add('Tandai sebagai ganda (dari Riwayat)');
    tulis(`  [${label}] Tandai lamaran ini sebagai ganda`, t, t ? 'jendela terbuka (tidak disimpan)' : 'tidak terbuka');
  }
}

async function main() {
  await pastikanStaging({ server: BASE });
  const tanpaTes = await prisma.testSession.findFirst({
    where: { simulasi: false, attempts: { none: {} }, progress: { offerStatus: { not: null } }, hiringDecision: { not: null } },
    select: { id: true },
  });
  const bertes = await prisma.testSession.findFirst({
    where: { simulasi: false, attempts: { some: { result: { isNot: null } } }, applications: { some: {} } },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });
  await prisma.$disconnect();

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const csrf = (await (await ctx.request.get(`${BASE}/api/auth/csrf`)).json()) as { csrfToken: string };
  await ctx.request.post(`${BASE}/api/auth/callback/credentials`, {
    form: { email: 'uji.admin@contoh.test', password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
  });
  const page = await ctx.newPage();
  const galat: string[] = [];
  page.on('pageerror', (e) => galat.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && /chunk|Loading|dynamic|Failed to fetch/i.test(m.text())) galat.push(`console: ${m.text().slice(0, 160)}`);
  });

  const jendelaDibuka = new Set<string>();
  let kapsulGanda = 0;
  let kapsulPernah = 0;
  const samaranDibuka: string[] = [];

  for (const tab of TAB) {
    for (const cari of ['', 'an']) {
      const q = new URLSearchParams();
      if (tab !== 'BELUM_SCREENING') q.set('tab', tab);
      if (cari) q.set('cari', cari);
      const res = await page.goto(`${BASE}/hrd/lamaran${q.size ? `?${q}` : ''}`, { waitUntil: 'networkidle', timeout: 180_000 });
      const teks = await page.locator('main').innerText().catch(() => '');
      const ok = res?.status() === 200 && !/Application error|Terjadi kesalahan/i.test(teks) && (await page.locator('table').count()) > 0;
      tulis(`Progress ${tab}${cari ? ` cari "${cari}"` : ''}`, ok, `${await page.locator('tbody tr').count()} baris`);
      if (cari) continue;
      kapsulGanda += await page.getByText('Lamaran ganda', { exact: false }).count();
      kapsulPernah += await page.getByText('Pernah melamar', { exact: false }).count();

      // Baris SAMARAN pertama di tab ini.
      // NAMA berawalan "Samaran —", bukan sekadar kata "samaran": sebagian data uji lain (mis. UJI-GANDA)
      // memakai email samaran-…@contoh.test, dan jendela yang mencatat saat dibuka tidak boleh mengenai mereka.
      const baris = page.locator('tbody tr').filter({ hasText: /Samaran —/ }).first();
      if ((await baris.count()) === 0) {
        tulis(`  jendela tab ${tab}`, true, 'tidak ada baris Samaran — dilewati');
        continue;
      }
      samaranDibuka.push(tab);
      // Tombol utama baris.
      const utama = baris.locator('td').last().locator('button').first();
      const namaUtama = ((await utama.innerText().catch(() => '')) || '').trim();
      if (namaUtama && !JANGAN.test(namaUtama) && (await utama.isEnabled().catch(() => false))) {
        await utama.click();
        const buka = await dialogTerbuka(page);
        if (buka) jendelaDibuka.add(namaUtama);
        tulis(`  [${tab}] tombol utama "${namaUtama}"`, buka || !(await page.locator('[role="dialog"]').count()), buka ? 'jendela terbuka' : 'tanpa jendela');
        await tutupSemuaDialog(page);
      }
      // Seluruh butir menu ⋯.
      const pemicu = baris.getByRole('button', { name: /Tindakan lain untuk/ });
      if ((await pemicu.count()) === 0) continue;
      await pemicu.click();
      const butir = (await page.locator('[role="menu"] button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      await page.keyboard.press('Escape');
      for (const nama of butir) {
        if (JANGAN.test(nama)) continue;
        await pemicu.click();
        const tombol = page.locator('[role="menu"] button').filter({ hasText: nama }).first();
        if (!(await tombol.isEnabled().catch(() => false))) {
          await page.keyboard.press('Escape');
          continue;
        }
        await tombol.click();
        const buka = await dialogTerbuka(page);
        if (buka) jendelaDibuka.add(nama);
        tulis(`  [${tab}] menu "${nama}"`, buka, buka ? 'jendela terbuka' : 'TIDAK ada jendela');

        // Detail kandidat: Edit (tanpa simpan). Riwayat lamaran diuji di bawah, di baris berkapsul.
        if (buka && /Detail kandidat/i.test(nama)) {
          const edit = page.getByRole('button', { name: /^Edit$/ }).first();
          if ((await edit.count()) > 0) {
            await edit.click();
            const ubah = await page
              .getByRole('button', { name: 'Simpan perubahan' })
              .waitFor({ timeout: 15_000 })
              .then(() => true)
              .catch(() => false);
            if (ubah) jendelaDibuka.add('Ubah data (Detail kandidat)');
            tulis(`  [${tab}] Detail kandidat → Edit`, ubah);
          }
        }
        await tutupSemuaDialog(page);
      }
    }
  }

  // Riwayat lamaran pada baris BERKAPSUL — membuka Detail kandidat hanya membaca, jadi boleh baris mana pun.
  for (const tab of ['PSIKOTES', 'TIDAK_LOLOS', 'LOLOS_CV', 'INTERVIEW']) {
    await page.goto(`${BASE}/hrd/lamaran?tab=${tab}`, { waitUntil: 'networkidle', timeout: 180_000 });
    for (const kapsul of ['Pernah melamar', 'Lamaran ganda']) {
      const baris = page.locator('tbody tr').filter({ hasText: kapsul }).first();
      if ((await baris.count()) === 0) continue;
      await baris.getByRole('button', { name: /Tindakan lain untuk/ }).click();
      await page.locator('[role="menu"] button').filter({ hasText: 'Detail kandidat' }).first().click();
      if (await dialogTerbuka(page)) await ujiRiwayat(page, `${tab} · ${kapsul}`, jendelaDibuka);
      await tutupSemuaDialog(page);
    }
  }

  // Tab TANPA baris Samaran: jendela yang tidak menulis apa pun saat dibuka boleh di baris mana pun.
  // Jendela yang mencatat `jendela_dibuka` (peringatan dua HRD) tetap dilewati di sini.
  const MENULIS_SAAT_DIBUKA = /Tidak lolos|Tinjau|Kirim|Ubah tes|Sesuaikan/i;
  for (const tab of TAB.filter((t) => !samaranDibuka.includes(t))) {
    const q = tab === 'BELUM_SCREENING' ? '' : `?tab=${tab}`;
    await page.goto(`${BASE}/hrd/lamaran${q}`, { waitUntil: 'networkidle', timeout: 180_000 });
    const baris = page.locator('tbody tr').first();
    if ((await baris.count()) === 0) continue;
    const utama = baris.locator('td').last().locator('button').first();
    const namaUtama = ((await utama.innerText().catch(() => '')) || '').trim();
    if (namaUtama && !JANGAN.test(namaUtama) && !MENULIS_SAAT_DIBUKA.test(namaUtama) && (await utama.isEnabled().catch(() => false))) {
      await utama.click();
      const buka = await dialogTerbuka(page);
      if (buka) jendelaDibuka.add(namaUtama);
      tulis(`  [${tab}] tombol utama "${namaUtama}" (baris biasa)`, buka, buka ? 'jendela terbuka' : 'tanpa jendela');
      await tutupSemuaDialog(page);
    }
    const pemicu = baris.getByRole('button', { name: /Tindakan lain untuk/ });
    if ((await pemicu.count()) === 0) continue;
    await pemicu.click();
    const butir = (await page.locator('[role="menu"] button').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    await page.keyboard.press('Escape');
    for (const nama of butir) {
      if (JANGAN.test(nama) || MENULIS_SAAT_DIBUKA.test(nama)) continue;
      await pemicu.click();
      const tombol = page.locator('[role="menu"] button').filter({ hasText: nama }).first();
      if (!(await tombol.isEnabled().catch(() => false))) {
        await page.keyboard.press('Escape');
        continue;
      }
      await tombol.click();
      const buka = await dialogTerbuka(page);
      if (buka) jendelaDibuka.add(nama);
      tulis(`  [${tab}] menu "${nama}" (baris biasa)`, buka, buka ? 'jendela terbuka' : 'TIDAK ada jendela');
      await tutupSemuaDialog(page);
    }
  }

  // Tindakan massal "Kirim hasil ke user…" (tab Psikotes) — jendelanya hanya membaca ringkasan.
  await page.goto(`${BASE}/hrd/lamaran?tab=PSIKOTES`, { waitUntil: 'networkidle', timeout: 180_000 });
  const centang = page.locator('tbody tr input[type="checkbox"]').first();
  if ((await centang.count()) > 0) {
    await centang.check();
    const kirimHasil = page.getByRole('button', { name: /Kirim hasil ke user/ }).first();
    if ((await kirimHasil.count()) > 0) {
      await kirimHasil.click();
      const buka = await dialogTerbuka(page);
      if (buka) jendelaDibuka.add('Kirim hasil ke user (massal)');
      tulis('  [PSIKOTES] massal "Kirim hasil ke user…"', buka);
      await tutupSemuaDialog(page);
    }
    await centang.uncheck().catch(() => {});
  }

  // Dokumen → pratinjau WhatsApp.
  await page.goto(`${BASE}/hrd/pengaturan-lowongan?tab=dokumen&jenis=prescreening`, { waitUntil: 'networkidle' });
  const pre = page.locator('aside pre').first();
  await page.waitForFunction(() => !document.querySelector('aside pre')?.textContent?.includes('Memuat…'), null, { timeout: 30_000 }).catch(() => {});
  const isiPre = (await pre.innerText().catch(() => '')).trim();
  tulis('Dokumen → pratinjau WhatsApp termuat', isiPre.length > 0 && !isiPre.includes('Memuat…') && !isiPre.includes('gagal dimuat'), `${isiPre.length} huruf`);
  const salin = page.getByRole('button', { name: /Salin/ }).first();
  tulis('Dokumen → tombol Salin aktif', (await salin.count()) > 0 && (await salin.isEnabled()));

  // Halaman sesi.
  if (tanpaTes) {
    await page.goto(`${BASE}/hrd/sessions/${tanpaTes.id}`, { waitUntil: 'networkidle' });
    const t = await page.locator('main').innerText();
    tulis('Sesi Offering tanpa tes: "Belum ada tes yang selesai" TIDAK tampil', t.includes('Diputuskan') && !t.includes('Belum ada tes yang selesai'));
  }
  if (bertes) {
    const r = await page.goto(`${BASE}/hrd/sessions/${bertes.id}`, { waitUntil: 'networkidle' });
    tulis('Sesi bertes terbuka', r?.status() === 200 && (await page.getByText('Keputusan setelah tes').count()) > 0);
  }

  // Putaran 2 (opsional, `--8-jendela`): delapan jendela yang keadaannya disiapkan
  // `siapkan-8-jendela.ts`. Bukan bawaan: jalan ke Konfirmasi kirim membuka "Link tes…", yang
  // mencatat LIHAT_LINK pada sesi Samaran itu.
  if (process.argv.includes('--8-jendela')) {
    for (const fase of ['A', 'B'] as const) {
      for (const h of await ujiDelapanJendela(page, fase, null, 'uji-layar', { lewatiBilaTidakAda: true })) {
        if (h.tampil && !h.ket.startsWith('dilewati')) jendelaDibuka.add(h.jendela);
        tulis(`  [8 jendela] ${h.jendela}`, h.tampil, h.ket);
      }
    }
  }

  tulis('kapsul "Lamaran ganda" tergambar', kapsulGanda > 0, `${kapsulGanda}`);
  tulis('kapsul "Pernah melamar" tergambar', kapsulPernah > 0, `${kapsulPernah}`);
  tulis('tidak ada galat peramban / potongan JS gagal', galat.length === 0, galat.slice(0, 5).join(' | '));
  await browser.close();

  mkdirSync(resolve('uji', 'hasil', 'kecepatan'), { recursive: true });
  writeFileSync(
    resolve('uji', 'hasil', 'kecepatan', 'uji-layar.json'),
    JSON.stringify({ pada: new Date().toISOString(), jendelaDibuka: [...jendelaDibuka], samaranDibuka, galat, catat }, null, 1),
  );
  const gagal = catat.filter((c) => !c.ok).length;
  console.log(`\n${catat.length - gagal} lolos, ${gagal} gagal. Jendela terbuka: ${jendelaDibuka.size} jenis.`);
  if (gagal) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
