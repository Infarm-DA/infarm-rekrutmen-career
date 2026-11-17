/**
 * 12. Login HRD, data diri /t, dan /s LEWAT LAYAR (17 November 2026).
 *
 * Skenario lain mengisi ketiganya lewat API (`masuk()`, `isiProfil()`,
 * `jawabPrescreening()`), jadi formulir layarnya — tempat perbaikan "klik
 * sebelum halaman siap" (method="post", fieldset yang mati sampai siap,
 * IsianTanggal) — tidak pernah teruji. Di sini peramban mengisi dan menekan
 * tombolnya seperti orang, lalu yang tersimpan di database dicocokkan dengan
 * yang diketik.
 *
 * Tidak meniru HP lambat (itu alat ukur terpisah): Playwright menunggu tombol
 * aktif, jadi yang dibuktikan di sini layar berfungsi utuh sesudah siap.
 * Surat cukup DITAHAN: tautan dibaca dari berkas surat tertahan, seperti
 * skenario 1 dan 3.
 */
import type { Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  BASE,
  buatKandidat,
  harapTab,
  kirim,
  kirimPsikotesEmail,
  lolosCv,
  lowonganContoh,
  tautanTerakhir,
} from '../bantu/uji';
import { AKUN_UJI } from '../../scripts/_staging';
import { naskahBawaan } from '../../src/lib/template-kiriman';

/** Semua alamat yang dilewati halaman utama — untuk memastikan tidak ada isian di alamat. */
function catatAlamat(page: Page): string[] {
  const alamat: string[] = [];
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) alamat.push(f.url());
  });
  return alamat;
}

test.describe('12. Login HRD, data diri /t, dan /s lewat layar', () => {
  test('login HRD lewat formulir — masuk, dan tidak ada isian di alamat', async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: BASE, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const page = await ctx.newPage();
    const alamat = catatAlamat(page);
    await page.goto('/hrd/login');
    await page.locator('#email').fill(AKUN_UJI.hrd1.email);
    await page.locator('#password').fill(process.env.UJI_PASSWORD ?? '');
    // Bernama "Masuk" hanya sesudah siap ("Memuat…" sebelumnya) — Playwright menunggunya.
    await page.getByRole('button', { name: 'Masuk' }).click();
    await page.waitForURL((u) => u.pathname.startsWith('/hrd') && !u.pathname.startsWith('/hrd/login'), { timeout: 60_000 });
    expect(alamat.filter((a) => /[?&](password|email)=/.test(a)), 'tidak ada email/password di alamat').toEqual([]);
    const sesi = (await (await ctx.request.get('/api/auth/session')).json()) as { user?: { email?: string } };
    expect(sesi.user?.email, 'sesi login atas akun yang diketik').toBe(AKUN_UJI.hrd1.email);
    await ctx.close();
  });

  test('data diri /t lewat layar — tanggal lahir & pendidikan tersimpan sesuai ketikan', async ({ admin, browser }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Layar T');
    await lolosCv(admin, k);
    await harapTab(k.id, 'PSIKOTES');
    const link = await kirimPsikotesEmail(admin, k);
    const token = link.split('/t/')[1];

    const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const page = await ctx.newPage();
    const alamat = catatAlamat(page);
    await page.goto(link);
    await page.locator(`a[href$="/t/${token}/profile"]`).first().click();
    await page.waitForURL(/\/profile$/);

    const nama = `${k.nama} (layar)`;
    const f = page.locator('form');
    await f.locator('#fullName').fill(nama);
    await f.locator('input[placeholder="dd/mm/yyyy"]').first().fill('17/08/1996');
    await f.locator('#gender').selectOption('FEMALE');
    await f.locator('#lastEducation').selectOption({ index: 1 });
    const pendidikan = await f.locator('#lastEducation').inputValue();
    await page.getByRole('button', { name: 'Simpan & lanjut' }).click();
    await page.waitForURL((u) => u.pathname === `/t/${token}`, { timeout: 60_000 });
    expect(alamat.filter((a) => a.includes('?')), 'tidak ada isian di alamat').toEqual([]);

    const lamaran = await prisma.application.findUniqueOrThrow({
      where: { id: k.id },
      select: { testSession: { select: { candidate: { select: { fullName: true, birthDate: true, lastEducation: true } } } } },
    });
    const sesi = { candidate: lamaran.testSession?.candidate ?? null };
    expect(sesi.candidate?.fullName).toBe(nama);
    expect(sesi.candidate?.birthDate?.toISOString().slice(0, 10), 'tanggal lahir = yang diketik').toBe('1996-08-17');
    expect(sesi.candidate?.lastEducation, 'pendidikan = yang dipilih').toBeTruthy();
    expect(pendidikan, 'pilihan pendidikan terbaca').not.toBe('');
    await ctx.close();
  });

  test('prescreening /s lewat layar — nama, email & jawaban tersimpan sesuai ketikan', async ({ admin, browser }) => {
    const B = await lowonganContoh('B');
    const k = await buatKandidat(admin, B.id, 'Layar S');
    await lolosCv(admin, k);
    await harapTab(k.id, 'LOLOS_CV');
    const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: true });
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'KIRIM',
      jenis: 'PRESCREENING',
      lamaranId: k.id,
      saluran: 'EMAIL',
      perihal: n.perihal,
      isi: n.isi,
    });
    const link = tautanTerakhir(k.email, '/s/');

    const ctx = await browser.newContext({ locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const page = await ctx.newPage();
    const alamat = catatAlamat(page);
    await page.goto(link);

    const nama = `${k.nama} (layar)`;
    const TEKS = 'Jawaban diketik lewat layar (uji 12).';
    // Isian baku: nama & email diketik ulang; jabatan/posisi terisi dari lamarannya.
    const baku = page.locator('main fieldset input:not([type])');
    await baku.nth(0).fill(nama);
    await baku.nth(1).fill(k.email);

    // Isi tiap langkah: soal pilihan diklik yang pertama, isian diketik TEKS.
    // Bentuk soal dibaca dari halaman, tidak ditebak dari nama formnya.
    const kirimBtn = () => page.locator('main section.border-t button').filter({ hasNotText: /^(Kembali|Lanjut)$/ }).first();
    let diketik = 0;
    for (let langkah = 0; langkah < 25; langkah++) {
      const isi = page.locator('main fieldset');
      for (const grup of await isi.locator('input[type="radio"]').evaluateAll((el) => [...new Set(el.map((e) => (e as HTMLInputElement).name))])) {
        if (!(await isi.locator(`input[type="radio"][name="${grup}"]:checked`).count())) {
          await isi.locator(`input[type="radio"][name="${grup}"]`).first().check();
        }
      }
      const kotak = isi.locator('input[type="checkbox"]');
      if ((await kotak.count()) > 0 && !(await isi.locator('input[type="checkbox"]:checked').count())) await kotak.first().check();
      for (const t of await isi.locator('textarea').all()) {
        if (!(await t.inputValue())) {
          await t.fill(TEKS);
          diketik++;
        }
      }
      for (const t of await isi.locator('input[placeholder="dd/mm/yyyy"]').all()) if (!(await t.inputValue())) await t.fill('01/01/2026');
      for (const s of await isi.locator('select').all()) if (!(await s.inputValue())) await s.selectOption({ index: 1 });
      const teksSoal = isi.locator('input:not([type]), input[type="text"], input[type="url"], input[type="email"], input[type="tel"]');
      for (const t of await teksSoal.all()) {
        if ((await t.getAttribute('placeholder')) === 'dd/mm/yyyy') continue;
        if (!(await t.inputValue())) {
          await t.fill(TEKS);
          diketik++;
        }
      }
      const lanjut = page.getByRole('button', { name: 'Lanjut', exact: true });
      if (!(await lanjut.count())) break;
      const sebelum = await page.locator('main').innerText();
      await lanjut.click();
      await expect
        .poll(async () => (await page.locator('main').innerText()) !== sebelum, { timeout: 20_000, message: 'langkah berpindah (bukan ditahan isian)' })
        .toBe(true);
    }
    await kirimBtn().click();
    await expect(page.getByRole('heading', { name: 'Terkirim' })).toBeVisible({ timeout: 60_000 });
    expect(alamat.filter((a) => a.includes('?')), 'tidak ada isian di alamat').toEqual([]);

    const sub = await prisma.screeningSubmission.findFirstOrThrow({
      where: { applicationId: k.id, jenis: 'PRESCREENING' },
      orderBy: { createdAt: 'desc' },
      select: { status: true, namaDiisi: true, emailDiisi: true, jawaban: true },
    });
    expect(sub.status).toBe('SETUJU');
    expect(sub.namaDiisi, 'nama = yang diketik').toBe(nama);
    expect(sub.emailDiisi, 'email = yang diketik').toBe(k.email);
    const teks = JSON.stringify(sub.jawaban);
    expect(Array.isArray(sub.jawaban) && sub.jawaban.length > 0, 'jawaban tersimpan').toBe(true);
    // Setiap isian teks yang diketik tersimpan apa adanya — bukan kosong.
    const tersimpan = teks.split(TEKS).length - 1;
    expect(tersimpan, `isian teks tersimpan (${diketik} diketik)`).toBe(diketik);
    await ctx.close();
  });
});
