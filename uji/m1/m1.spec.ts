/**
 * M1 — penyunting dokumen halaman penuh & lowongan ditutup (23 Oktober 2026).
 *
 * Data berawalan "UJI-M1 —"; lowongan & dokumen dibuat lewat route/layar yang
 * sama dengan HRD. Tangkapan layar di uji/hasil/tangkap-m1/ (lebar 1366 & 390),
 * berdampingan dengan mockupnya di uji/hasil/tangkap-m1/banding/.
 */
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLowongan } from '../bantu/uji';
import { AWALAN, buatKandidat, buatLowongan, kode } from '../f1f2/bantu';
import { diLari } from '../bantu/keluaran';

// Folder lari ini (uji/bantu/keluaran.ts) — dulu selalu uji/hasil/tangkap-m1, ditimpa tiap lari.
const KELUAR = diLari('tangkap', 'uji/hasil/tangkap-m1');
mkdirSync(KELUAR, { recursive: true });

async function tangkap(page: Page, nama: string) {
  for (const lebar of [1366, 390]) {
    await page.setViewportSize({ width: lebar, height: 900 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${KELUAR}/${nama}-${lebar}.png`, fullPage: true });
  }
  await page.setViewportSize({ width: 1366, height: 900 });
}

const k = kode();
const ctx: {
  buka?: { id: string; nama: string };
  aplikasi?: { id: string; nama: string };
  tutup?: { id: string; nama: string };
  pre?: string;
  jenisId?: string;
} = {};

async function riwayatUji(): Promise<number> {
  return prisma.riwayatTahap.count({ where: { application: { applicantName: { startsWith: AWALAN } } } });
}

test.describe.serial('M1', () => {
  test('1. siapkan lowongan: dua dibuka, satu ditutup dengan kandidat berjalan', async ({ admin }) => {
    ctx.buka = await buatLowongan(admin, { nama: 'Admin Marketplace', mode: 'WHATSAPP' });
    ctx.aplikasi = await buatLowongan(admin, { nama: 'Staf Gudang', mode: 'APLIKASI' });
    ctx.tutup = await buatLowongan(admin, { nama: 'Customer Service', mode: 'WHATSAPP' });
    await buatKandidat(admin, ctx.tutup.id, 'Kandidat lowongan tutup', `uji-m1.${k}a@contoh.test`);
    await aksiLowongan(admin.api, ctx.tutup.id, { action: 'AKTIF', aktif: false });
    const j = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/jenis-form', {
      nama: `${AWALAN} Data diri ${k}`,
      keterangan: 'jenis uji M1',
    });
    ctx.jenisId = j.id;
  });

  test('2. prescreening: buat lewat layar, susun, simpan sebagai versi 1', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/pengaturan-lowongan?tab=dokumen&jenis=prescreening');
    await page.getByRole('button', { name: '+ Buat prescreening' }).click();
    await page.getByLabel('Nama dokumen').fill(`${AWALAN} Prescreening ${k}`);
    await page.getByRole('button', { name: 'Buat & sunting' }).click();
    await page.waitForURL(/\/hrd\/pengaturan-lowongan\/dokumen\//);
    ctx.pre = page.url().split('/dokumen/')[1].split(/[?#]/)[0];

    await page.getByRole('button', { name: '+ Judul bagian' }).click();
    await page.getByLabel('Judul bagian').fill('Pengalaman');
    await page.getByRole('button', { name: '+ Pertanyaan' }).click();
    await page.getByLabel('Pertanyaan', { exact: true }).fill('Sudah berapa lama Anda mengelola toko online?');
    await page.getByRole('button', { name: '+ Pertanyaan' }).click();
    await page.getByLabel('Pertanyaan', { exact: true }).fill('Marketplace mana yang paling sering Anda kelola?');
    await page.getByLabel('Jenis jawaban').selectOption('PILIHAN_SATU');
    await page.getByLabel('Pilihan a', { exact: true }).fill('Shopee');
    await page.getByLabel('Pilihan b', { exact: true }).fill('Tokopedia');
    await page.getByLabel('Boleh memilih lebih dari satu').check();

    // Pratinjau WA = teksPertanyaanWa(): judul tebal, nomor 1 & 2, pilihan a/b.
    const wa = page.locator('pre').first();
    await expect(wa).toContainText('*Pengalaman*');
    await expect(wa).toContainText('2. Marketplace mana yang paling sering Anda kelola?');
    await expect(wa).toContainText('a. Shopee  b. Tokopedia');

    await page.getByRole('button', { name: 'Simpan sebagai versi 1' }).click();
    await expect(page.getByText('Tersimpan sebagai versi 1')).toBeVisible();

    const f = await prisma.screeningForm.findFirstOrThrow({
      where: { OR: [{ id: ctx.pre }, { akarId: ctx.pre }], isActive: true },
      include: { pertanyaan: { orderBy: { sequence: 'asc' } } },
    });
    expect(f.version).toBe(1);
    expect(f.pertanyaan.map((p) => p.bentuk)).toEqual(['JUDUL_BAGIAN', 'TEKS_SINGKAT', 'PILIHAN_BANYAK']);
    expect(f.diubahOlehId).toBe(admin.id);
  });

  test('3. pasang ke lowongan; kotak amber hanya menyebut lowongan DIBUKA', async ({ admin }) => {
    for (const L of [ctx.buka!, ctx.aplikasi!, ctx.tutup!]) {
      await aksiLowongan(admin.api, L.id, {
        action: 'SCREENING',
        naskahId: null,
        formIds: [],
        ujianIds: [],
        prescreeningIds: [ctx.pre],
        modePrescreening: L === ctx.aplikasi ? 'APLIKASI' : 'WHATSAPP',
      });
    }
    const { page } = admin;
    await page.goto(`/hrd/pengaturan-lowongan/dokumen/${ctx.pre}`);
    const amber = page.getByRole('note');
    await expect(amber).toContainText('Dipasang di 2 lowongan yang dibuka');
    await expect(amber).toContainText(ctx.buka!.nama);
    await expect(amber).toContainText(ctx.aplikasi!.nama);
    await expect(amber).not.toContainText(ctx.tutup!.nama);
    await expect(amber).toContainText('pengiriman berikutnya memakai versi 2');
    await expect(page.getByRole('link', { name: `Buka template prescreening ${ctx.buka!.nama}` })).toBeVisible();
    await tangkap(page, 'penyunting-prescreening-wa');
    await page.getByRole('button', { name: 'Lewat aplikasi' }).click();
    await expect(page.getByText('Marketplace mana yang paling sering Anda kelola?').last()).toBeVisible();
    await tangkap(page, 'penyunting-prescreening-aplikasi');
  });

  test('4. simpan draf → kotak "Ada draf"; peringatan keluar; simpan versi 2; tab tidak berubah', async ({ admin }) => {
    const { page } = admin;
    const riwayatAwal = await riwayatUji();
    await page.goto(`/hrd/pengaturan-lowongan/dokumen/${ctx.pre}`);
    await page.getByRole('button', { name: /Sudah berapa lama.*Isian singkat/ }).click();
    await page.getByLabel('Pertanyaan', { exact: true }).fill('Sudah berapa lama Anda mengelola toko online di marketplace?');
    await expect(page.getByText('ada perubahan yang belum disimpan')).toBeVisible();

    // Peringatan keluar halaman: Batal ditanyakan dulu.
    let ditanya = '';
    page.once('dialog', async (d) => {
      ditanya = d.message();
      await d.dismiss();
    });
    await page.getByRole('link', { name: 'Batal' }).click();
    expect(ditanya).toContain('belum disimpan');
    await expect(page).toHaveURL(new RegExp(`/dokumen/${ctx.pre}`));

    await page.getByRole('button', { name: 'Simpan draf' }).click();
    await expect(page.getByText('Draf tersimpan.')).toBeVisible();
    const draf = await prisma.screeningForm.findFirst({ where: { akarId: ctx.pre, publishedAt: null } });
    expect(draf, 'draf tersimpan tanpa nomor versi').not.toBeNull();
    const berlaku = await prisma.screeningForm.findFirstOrThrow({ where: { OR: [{ id: ctx.pre }, { akarId: ctx.pre }], isActive: true } });
    expect(berlaku.version, 'versi berlaku tidak berubah oleh draf').toBe(1);

    await page.reload();
    await expect(page.getByText('Ada draf belum terbit')).toBeVisible();
    await tangkap(page, 'penyunting-ada-draf');
    await page.getByRole('button', { name: 'Mulai dari draf' }).click();
    await expect(page.getByRole('button', { name: /di marketplace\? Isian singkat/ })).toBeVisible();
    await page.getByRole('button', { name: 'Simpan sebagai versi 2' }).click();
    await expect(page.getByText('Tersimpan sebagai versi 2')).toBeVisible();
    expect(await prisma.screeningForm.count({ where: { akarId: ctx.pre, publishedAt: null } })).toBe(0);
    expect(await riwayatUji(), 'menyimpan versi tidak menulis riwayat tahap (tab tidak berubah)').toBe(riwayatAwal);
  });

  test('5. penjaga dua HRD: simpanan dari layar yang basi ditolak 409', async ({ admin, hrd1 }) => {
    const basi = await prisma.screeningForm.findFirstOrThrow({ where: { OR: [{ id: ctx.pre }, { akarId: ctx.pre }], isActive: true } });
    await kirim(hrd1.api, `/api/hrd/screening/dokumen/${ctx.pre}`, {
      judul: `${AWALAN} Prescreening ${k}`, jenisId: null, petunjuk: null,
      pertanyaan: [{ label: 'Soal hrd1', bentuk: 'TEKS_SINGKAT', pilihan: [], kunci: [], wajib: true }],
      dariVersiId: basi.id, drafDiubahPada: null, terbitkan: true,
    });
    const r = await admin.api.post(`/api/hrd/screening/dokumen/${ctx.pre}`, {
      data: {
        judul: 'x', jenisId: null, petunjuk: null,
        pertanyaan: [{ label: 'Soal admin', bentuk: 'TEKS_SINGKAT', pilihan: [], kunci: [], wajib: true }],
        dariVersiId: basi.id, drafDiubahPada: null, terbitkan: true,
      },
    });
    expect(r.status()).toBe(409);
    expect((await r.json()).konflik).toBe(true);
  });

  test('6. daftar: Dipakai di hanya lowongan dibuka; pratinjau WA + Salin teks', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/pengaturan-lowongan?tab=dokumen&jenis=prescreening');
    const baris = page.getByRole('row', { name: new RegExp(`Prescreening ${k}`) });
    await expect(baris).toContainText(`${ctx.buka!.nama} · WA`);
    await expect(baris).toContainText(`${ctx.aplikasi!.nama} · aplikasi`);
    await expect(baris).not.toContainText(ctx.tutup!.nama);
    await expect(baris).toContainText('v3');
    await expect(page.getByRole('button', { name: 'Salin teks' })).toBeVisible();
    await tangkap(page, 'daftar-prescreening');
  });

  test('7. tes teknis: pilihan ganda ditawarkan (K-H, tanpa kunci); petunjuk & tautan bahan tersimpan', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/pengaturan-lowongan?tab=dokumen&jenis=tes-teknis');
    await page.getByRole('button', { name: '+ Buat tes teknis' }).click();
    await page.getByLabel('Nama dokumen').fill(`${AWALAN} Tes teknis ${k}`);
    await page.getByRole('button', { name: 'Buat & sunting' }).click();
    await page.waitForURL(/\/dokumen\//);
    const id = page.url().split('/dokumen/')[1].split(/[?#]/)[0];
    await page.getByLabel(/Petunjuk pengerjaan/).fill('Kerjakan semua soal dengan jawaban Anda sendiri.');
    await page.getByRole('button', { name: '+ Judul bagian' }).click();
    await page.getByLabel('Judul bagian').fill('Studi kasus');
    await page.getByRole('button', { name: '+ Pertanyaan' }).click();
    await page.getByLabel('Pertanyaan atau instruksi tugas').fill('Buat ringkasan pesanan per kategori.');
    const opsi = await page.getByLabel('Jenis jawaban').locator('option').allTextContents();
    // K-H (24 Oktober 2026): pilihan ganda TANPA kunci kini boleh di tes teknis.
    expect(opsi).toContain('Pilihan ganda');
    expect(opsi).toContain('Link hasil kerja');
    await page.getByLabel('Jenis jawaban').selectOption('TAUTAN');
    await page.getByLabel('Link bahan untuk kandidat').fill('docs.google.com/spreadsheets/d/contoh');
    await expect(page.getByRole('link', { name: 'Buka bahan soal ↗' })).toBeVisible();
    await page.getByRole('button', { name: 'Simpan sebagai versi 1' }).click();
    await expect(page.getByText('Tersimpan sebagai versi 1')).toBeVisible();
    await tangkap(page, 'penyunting-tes-teknis');
    const f = await prisma.screeningForm.findFirstOrThrow({
      where: { OR: [{ id }, { akarId: id }], isActive: true },
      include: { pertanyaan: { orderBy: { sequence: 'asc' } } },
    });
    expect(f.petunjuk).toBe('Kerjakan semua soal dengan jawaban Anda sendiri.');
    expect(f.pertanyaan[1].tautanBahan).toBe('https://docs.google.com/spreadsheets/d/contoh');
  });

  test('8. formulir data diri: isian baku terkunci, Bulan & tahun, pratinjau ponsel', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/pengaturan-lowongan?tab=dokumen&jenis=data-diri');
    await page.getByRole('button', { name: '+ Buat formulir data diri' }).click();
    await page.getByLabel('Nama dokumen').fill(`${AWALAN} Data diri ${k}`);
    await page.getByLabel('Jenis form').selectOption(ctx.jenisId!);
    await page.getByRole('button', { name: 'Buat & sunting' }).click();
    await page.waitForURL(/\/dokumen\//);
    const id = page.url().split('/dokumen/')[1].split(/[?#]/)[0];
    await expect(page.getByText('Nama lengkap').first()).toBeVisible();
    await page.getByRole('button', { name: '+ Kelompok' }).click();
    await page.getByLabel('Nama kelompok').fill('Pengalaman kerja');
    await page.getByRole('button', { name: '+ Isian' }).click();
    await page.getByLabel('Pertanyaan', { exact: true }).fill('Mulai bekerja');
    await page.getByLabel('Jenis isian').selectOption('BULAN_TAHUN');
    // Pratinjau berlangkah (M1b, K-I): kelompoknya di langkah kedua.
    await page.getByRole('button', { name: 'Lanjut', exact: true }).click();
    await expect(page.getByLabel('Bulan', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Simpan sebagai versi 1' }).click();
    await expect(page.getByText('Tersimpan sebagai versi 1')).toBeVisible();
    await tangkap(page, 'penyunting-data-diri');
    const f = await prisma.screeningForm.findFirstOrThrow({
      where: { OR: [{ id }, { akarId: id }], isActive: true },
      include: { pertanyaan: { orderBy: { sequence: 'asc' } } },
    });
    expect(f.pertanyaan.map((p) => p.bentuk)).toEqual(['JUDUL_BAGIAN', 'BULAN_TAHUN']);
  });

  test('9. tab Lowongan: yang ditutup tersembunyi, "Tampilkan" memunculkannya', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/pengaturan-lowongan?tab=lowongan');
    await expect(page.getByRole('heading', { name: ctx.buka!.nama })).toBeVisible();
    await expect(page.getByRole('heading', { name: ctx.tutup!.nama })).toHaveCount(0);
    const tombol = page.getByRole('button', { name: /lowongan ditutup tidak ditampilkan/ });
    await expect(tombol).toBeVisible();
    await tangkap(page, 'lowongan-bawaan');
    await tombol.click();
    await expect(page.getByRole('heading', { name: ctx.tutup!.nama })).toBeVisible();
    await expect(page.getByText('1 kandidat masih berjalan').first()).toBeVisible();
    await expect(page.getByText('Tidak muncul di pilihan posisi, saringan, maupun daftar Dokumen.')).toBeVisible();
    await tangkap(page, 'lowongan-ditutup-ditampilkan');
  });

  test('10. Progress rekrutmen: saringan posisi tanpa lowongan ditutup + satu butir "Lowongan ditutup (N)"', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/lamaran');
    const pilih = page.locator('#saring-posisi');
    const teks = await pilih.locator('option').allTextContents();
    expect(teks.some((t) => t.includes(ctx.buka!.nama))).toBe(true);
    expect(teks.some((t) => t.includes(ctx.tutup!.nama))).toBe(false);
    const butir = teks.find((t) => t.startsWith('Lowongan ditutup ('));
    expect(butir, 'butir lowongan ditutup').toBeTruthy();
    await pilih.selectOption('lowongan-ditutup');
    await page.waitForURL(/posisi=lowongan-ditutup/);
    await expect(page.getByText(`${AWALAN} Kandidat lowongan tutup`).first()).toBeVisible();
    await tangkap(page, 'progress-saringan-ditutup');
    // Tautan "Lihat di Progress rekrutmen" (id lowongan ditutup) tetap bekerja.
    await page.goto(`/hrd/lamaran?posisi=${ctx.tutup!.id}`);
    expect(await page.locator('#saring-posisi').inputValue()).toBe(ctx.tutup!.id);
  });

  test('11. Template pesan: lowongan ditutup tidak di daftar, bisa ditampilkan', async ({ admin }) => {
    const { page } = admin;
    await page.goto('/hrd/template-pesan?tab=prescreening');
    await expect(page.getByRole('link', { name: new RegExp(ctx.buka!.nama) })).toBeVisible();
    await expect(page.getByRole('link', { name: new RegExp(ctx.tutup!.nama) })).toHaveCount(0);
    await page.getByRole('link', { name: /lowongan ditutup( tanpa kandidat di Lolos CV)? tidak ditampilkan/ }).click();
    await expect(page.getByRole('link', { name: new RegExp(ctx.tutup!.nama) })).toBeVisible();
    await tangkap(page, 'template-pesan-ditutup');
  });

  test('12. gambar berdampingan dengan mockup', async ({ browser }) => {
    const keluar = `${KELUAR}/banding`;
    mkdirSync(keluar, { recursive: true });
    const pasangan: [string, string][] = [
      ['daftar-prescreening', 'PL-Dokumen-Daftar.dc.html'],
      ['penyunting-prescreening-wa', 'PL-Dokumen-Prescreening.dc.html'],
      ['penyunting-tes-teknis', 'PL-Dokumen-TesTeknis.dc.html'],
      ['penyunting-data-diri', 'PL-Dokumen-DataDiri.dc.html'],
      ['lowongan-ditutup-ditampilkan', 'PL-Lowongan-Ditutup.dc.html'],
    ];
    const img = (p: string) => (existsSync(p) ? `data:image/png;base64,${readFileSync(p).toString('base64')}` : '');
    for (const [nama, mock] of pasangan) {
      const m = await browser.newPage({ viewport: { width: 1366, height: 900 } });
      await m.goto(pathToFileURL(resolve('docs/mockup/halaman-penunjang', mock)).href);
      await m.waitForTimeout(800);
      const mk = `data:image/png;base64,${(await m.screenshot({ fullPage: true })).toString('base64')}`;
      await m.close();
      const p = await browser.newPage({ viewport: { width: 2800, height: 900 } });
      const kolom = (judul: string, src: string) =>
        `<figure style="margin:0;flex:1"><figcaption style="font-weight:600;margin-bottom:6px">${judul}</figcaption><img style="width:100%;border:1px solid #e4e4e7" src="${src}"></figure>`;
      await p.setContent(`<!doctype html><body style="margin:0;font:14px system-ui;background:#fff">
        <p style="margin:12px 16px;color:#3f3f46">${nama} · lebar 1366 · data UJI (bukan data mockup)</p>
        <div style="display:flex;gap:24px;align-items:flex-start;padding:0 16px 16px">
        ${kolom(`Mockup ${mock}`, mk)}${kolom('SESUDAH (M1)', img(`${KELUAR}/${nama}-1366.png`))}</div></body>`);
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${keluar}/${nama}.png`, fullPage: true });
      await p.close();
    }
  });
});
