/**
 * Uji tangan putaran 3 (3 Desember 2026): Jadwal ulang · Hak ubah template · Jadwal
 * interview · Interview hari ini. Ke dev:staging (UJI_BASE_URL), surat DITAHAN.
 * Data uji: kandidat "Putaran3 Uji —" @contoh.test (putaran3.uji.*) — dibersihkan
 * `uji/f1f2/bersihkan.ts`. Template yang dibuat uji 4 dihapus di uji itu sendiri.
 */
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, aksiLamaran, lowonganContoh, type Hrd } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'putaran3-2026-12-03', 'gambar');
const LEBAR = [1440, 1366] as const;

async function potret(page: Page, nama: string, sasaran?: Locator) {
  for (const w of LEBAR) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(300);
    if (sasaran) await sasaran.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
    else await page.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
const dlg = (p: Page) => p.getByRole('dialog').last();

const kode = Date.now().toString(36);
const nama = (x: string) => `Putaran3 Uji — ${x} ${kode}`;
const email = (x: string) => `putaran3.uji.${x.toLowerCase()}.${kode}@contoh.test`;

async function kandidat(admin: Hrd, pos: string, x: string) {
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama(x),
    applicantEmail: email(x),
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId: pos,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  await aksiLamaran(admin.api, r.id, { action: 'LOLOS_CV', positionId: pos });
  return r.id;
}

/** "2026-12-04" WIB + n hari. */
const tglWib = (n = 0) => new Date(Date.now() + 7 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
const jamWibSekarang = () => new Date(Date.now() + 7 * 3600_000).getUTCHours();

const ids: Record<string, string> = {};

test.describe.configure({ mode: 'serial' });

test('13a · Kandidat TANPA interview hari ini — satu baris + tautan', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd');
  const baris = p.getByText('Tidak ada interview hari ini.');
  // Staging bawaan: tidak ada interview hari ini. Kalau ada (data lain), bagian penuh yang tampil.
  if ((await baris.count()) === 0) test.skip(true, 'staging sudah punya interview hari ini — 13a tidak bisa diuji di keadaan ini');
  await expect(baris).toBeVisible();
  await expect(p.getByText(/^Besok (\d+ interview|tidak ada interview)\.$/)).toBeVisible();
  await expect(p.getByRole('link', { name: 'Lihat semua jadwal →' })).toHaveAttribute('href', '/hrd/jadwal-interview');
  // Letaknya: sesudah kartu angka, sebelum Alur rekrutmen.
  const urut = await p.evaluate(() => {
    const t = document.body.innerText;
    return [t.indexOf('Mengundurkan diri'), t.indexOf('Tidak ada interview hari ini.'), t.indexOf('Alur rekrutmen')];
  });
  expect(urut[0]).toBeLessThan(urut[1]);
  expect(urut[1]).toBeLessThan(urut[2]);
  await potret(p, 'KandidatTanpaInterview', p.locator('section').filter({ hasText: 'Tidak ada interview hari ini.' }));
});

test('siapkan jadwal uji (API, surat ditahan)', async ({ admin }) => {
  const E = (await lowonganContoh('E')).id;
  const penilai = await prisma.positionUser.findMany({ where: { positionId: E, isActive: true, ikutInterview: true }, select: { id: true, nama: true } });
  const kurir = penilai.filter((u) => u.nama !== 'Tim HRD').map((u) => u.id);
  expect(kurir.length).toBeGreaterThan(0);
  const libur = await prisma.hariLibur.findFirst({
    where: { tanggal: { gt: new Date(`${tglWib(2)}T00:00:00Z`) }, kantorMasuk: false },
    orderBy: { tanggal: 'asc' },
    select: { tanggal: true },
  });
  expect(libur).not.toBeNull();
  const jadwal = async (x: string, mulai: string, menit: number, userIds: string[], kabar = 'EMAIL') => {
    ids[x] = await kandidat(admin, E, x);
    await kirim(admin.api, `/api/hrd/lamaran/${ids[x]}`, {
      action: 'INTERVIEW_LANGSUNG',
      mulai,
      menit,
      jenis: 'OFFLINE',
      lokasi: 'Kantor Infarm uji',
      kabar,
      ...(kabar === 'LUAR' ? { keteranganLuar: 'Ditelepon (uji)', formLewat: 'WHATSAPP' } : {}),
      sertakanForm: true,
      userIds,
      tamu: [],
    });
  };
  // Hari ini, sudah lewat (jam lampau hanya boleh "di luar aplikasi").
  const jamLalu = String(Math.max(0, jamWibSekarang() - 2)).padStart(2, '0');
  await jadwal('Lewat', `${tglWib(0)}T${jamLalu}:00`, 60, penilai.map((u) => u.id), 'LUAR');
  // Besok: dua jadwal penilai yang sama, tumpang-tindih → bentrok dua arah.
  await jadwal('BentrokA', `${tglWib(1)}T10:00`, 60, kurir);
  await jadwal('BentrokB', `${tglWib(1)}T10:30`, 45, kurir, 'WHATSAPP');
  await jadwal('TanpaPenilai', `${tglWib(1)}T14:00`, 60, []);
  await jadwal('Libur', `${libur!.tanggal.toISOString().slice(0, 10)}T09:00`, 60, kurir);
});

test('1 · Jadwalkan ulang: kaki "Kirim sekarang?" + penerima + sisa jatah', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=INTERVIEW&cari=${encodeURIComponent(nama('BentrokA'))}`);
  await p.getByRole('row').filter({ hasText: nama('BentrokA') }).getByRole('button', { name: 'Jadwalkan ulang' }).first().click();
  const d = dlg(p);
  await expect(d.getByRole('heading', { name: 'Jadwalkan ulang interview' })).toBeVisible();
  await d.getByRole('button', { name: /^Besok/ }).first().click();
  await d.getByRole('radio', { name: /^Email/ }).click();
  await d.locator('button').last().click();
  const kaki = d.getByRole('status').filter({ hasText: 'Kirim sekarang?' });
  await expect(kaki).toContainText(`Kirim sekarang? Email perubahan jadwal ke ${nama('BentrokA')} · undangan kalender ke Contoh User Kurir · salinan HRD.`);
  await expect(kaki).toContainText(/Surat yang sudah terkirim tidak bisa ditarik\. Sisa jatah \d+ per jam\./);
  await expect(d.getByRole('button', { name: 'Ya, kirim' })).toBeEnabled();
  await potret(p, 'JadwalUlangKaki', d);
  // Jatah kurang: kalimat merah lama, tombol mati.
  await d.getByRole('button', { name: 'Kembali' }).click();
  await p.route('**/api/hrd/jatah-email', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sisa: 1 }) }));
  await d.locator('button').last().click();
  await expect(d.getByRole('status').filter({ hasText: 'Jatahnya tidak cukup.' })).toBeVisible();
  await expect(d.getByRole('button', { name: 'Ya, kirim' })).toBeDisabled();
  await p.unroute('**/api/hrd/jatah-email');
  await d.getByRole('button', { name: 'Kembali' }).click();
  await p.keyboard.press('Escape');
});

test('2 · 3 · 4 · HRD biasa: Template pesan baca saja + 403 semua aksi; prescreening tetap bisa', async ({ hrd1, admin }) => {
  const p = hrd1.page;
  await p.goto('/hrd/template-pesan?tab=psikotes');
  const nav = p.getByRole('navigation', { name: 'Jenis pesan' });
  for (const j of ['Undangan psikotes & tes teknis', 'Undangan interview', 'Tidak lolos', 'Surat internal']) {
    await expect(nav.getByRole('link', { name: new RegExp(j.replace(/[&]/g, '\\&')) })).toContainText('Admin');
  }
  await expect(nav.getByRole('link', { name: /^Prescreening/ })).not.toContainText('Admin');
  await expect(p.getByText('Hanya admin yang bisa mengubah template ini.')).toBeVisible();
  await expect(p.getByRole('heading', { name: 'Undangan psikotes & tes teknis · Email' })).toBeVisible();
  for (const t of ['Simpan', 'Salin', 'Hapus versi', 'Ubah']) await expect(p.getByRole('button', { name: new RegExp(`^${t}`) })).toHaveCount(0);
  await expect(p.getByRole('main').getByRole('textbox')).toHaveCount(0);
  await potret(p, 'TemplateHrdBiasa');
  for (const tab of ['tidak-lolos', 'interview']) {
    await p.goto(`/hrd/template-pesan?tab=${tab}`);
    await expect(p.getByText('Hanya admin yang bisa mengubah template ini.')).toBeVisible();
    await expect(p.getByRole('main').getByRole('textbox')).toHaveCount(0);
  }
  await p.goto('/hrd/template-pesan?tab=surat-internal');
  await expect(p.getByText('Hanya admin yang bisa mengubah template ini.')).toBeVisible();
  await expect(p.getByRole('button', { name: 'Ubah surat' })).toHaveCount(0);

  // 3 · Route: semua aksi penyimpan template non-prescreening → 403.
  for (const jenis of ['PSIKOTES', 'UJIAN', 'PENOLAKAN', 'UNDANGAN_INTERVIEW']) {
    await ditolak(hrd1.api, '/api/hrd/kiriman', { action: 'TEMPLATE', jenis, saluran: 'EMAIL', positionId: null, perihal: 'x', isi: 'Halo {{nama}} {{link}}' }, [403]);
  }
  const umum = await prisma.templateKiriman.findFirst({ where: { jenis: { in: ['PSIKOTES', 'PENOLAKAN', 'UJIAN'] } }, select: { id: true, aktif: true, isi: true } });
  if (umum) {
    await ditolak(hrd1.api, '/api/hrd/kiriman', { action: 'VERSI_AKTIF', templateId: umum.id, aktif: !umum.aktif }, [403]);
    await ditolak(hrd1.api, '/api/hrd/kiriman', { action: 'HAPUS_VERSI', templateId: umum.id }, [403]);
    const lagi = await prisma.templateKiriman.findUniqueOrThrow({ where: { id: umum.id }, select: { aktif: true, isi: true } });
    expect(lagi).toEqual({ aktif: umum.aktif, isi: umum.isi });
  }
  await ditolak(hrd1.api, '/api/hrd/template-wa', { jenis: 'UNDANGAN_INTERVIEW', judul: 'x', isi: 'x {{tanggal}} {{jam}} {{link_formulir}}' }, [403]);
  await ditolak(hrd1.api, '/api/hrd/template-wa', { action: 'AKTIF', id: 'x', aktif: false }, [403]);
  await ditolak(hrd1.api, '/api/hrd/template-wa', { action: 'BAWAAN', jenis: 'UNDANGAN_INTERVIEW', id: null }, [403]);
  const wa = await prisma.templateWa.findFirst({ select: { id: true } });
  const idWa = wa?.id ?? 'tidak-ada';
  const patch = await hrd1.api.patch(`/api/hrd/template-wa/${idWa}`, { data: { judul: 'x', isi: 'x' } });
  expect(patch.status()).toBe(403);
  const del = await hrd1.api.delete(`/api/hrd/template-wa/${idWa}`);
  expect(del.status()).toBe(403);
  await ditolak(hrd1.api, '/api/hrd/surat-internal', { jenis: 'JADWAL_INTERNAL', template: { perihal: 'x' } }, [403]);

  // 4 · Prescreening (WA) tetap bisa disimpan HRD biasa: tambah versi baru, lalu hapus lagi.
  const A = (await lowonganContoh('A')).id;
  const r = await kirim<{ id: string }>(hrd1.api, '/api/hrd/kiriman', {
    action: 'TEMPLATE', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', positionId: A, perihal: null,
    isi: `Halo {{nama}}, uji putaran 3 ${kode}. {{pertanyaan}}`, baru: true, judul: 'Putaran3 Uji',
  });
  expect(r.id).toBeTruthy();
  await kirim(hrd1.api, '/api/hrd/kiriman', { action: 'HAPUS_VERSI', templateId: r.id });
  expect(await prisma.templateKiriman.count({ where: { id: r.id } })).toBe(0);
  await p.goto('/hrd/template-pesan?tab=prescreening');
  await expect(p.getByText('Hanya admin yang bisa mengubah template ini.')).toHaveCount(0);
  await expect(p.getByRole('button', { name: /^(Simpan|Buat template)/ }).first()).toBeVisible();
  await expect(p.getByRole('button', { name: 'Salin dari lowongan lain…' })).toBeVisible();
  void admin;
});

test('5 · 6 · jendela kirim: HRD biasa kalimat pengganti & kirim sekali pakai; admin tetap fieldset', async ({ hrd1, admin }) => {
  const C = (await lowonganContoh('C')).id;
  ids.Kirim = await kandidat(admin, C, 'Kirim');
  ids.KirimAdmin = await kandidat(admin, C, 'KirimAdmin');
  const p = hrd1.page;
  // Kandidat sendiri untuk admin: jendela yang dibuka dua akun pada kandidat yang sama saling memuat ulang.
  const buka = async (pg: Page, x = 'Kirim') => {
    await pg.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama(x))}`);
    await pg.getByRole('row').filter({ hasText: nama(x) }).getByRole('button', { name: /Kirim link/ }).first().click();
    const d = dlg(pg);
    await d.getByRole('button', { name: 'Sunting pesan' }).click();
    // Isi pesan = kotak teks kaya (contenteditable), bukan textarea.
    const isi = d.getByRole('textbox', { name: 'Isi pesan' });
    await expect(isi).toBeVisible();
    await isi.click();
    await pg.keyboard.press('Control+End');
    await pg.keyboard.type(' Salam uji putaran 3.');
    return d;
  };
  const d = await buka(p);
  await expect(d.getByText('Suntingan ini hanya untuk pengiriman ini.')).toBeVisible();
  await expect(d.getByText('Template tidak berubah — hanya admin yang bisa memperbaruinya di Template pesan.')).toBeVisible();
  await expect(d.getByText('Suntingan ini berlaku untuk')).toHaveCount(0);
  await expect(d.getByText('Perbarui template umum')).toHaveCount(0);
  await potret(p, 'KirimHrdBiasa', d);
  // Kirim sekali pakai tetap jalan (surat ditahan).
  const sebelum = await prisma.testSession.count({ where: { applications: { some: { id: ids.Kirim } } } });
  await d.getByRole('button', { name: /^Kirim email ke 1 kandidat/ }).click();
  const ya = dlg(p).getByRole('button', { name: /^(Ya, kirim|Kirim)/ });
  if (await ya.count()) await ya.last().click();
  await expect.poll(() => prisma.testSession.count({ where: { applications: { some: { id: ids.Kirim } } } }), { timeout: 90_000 }).toBeGreaterThan(sebelum);
  // Teks yang benar-benar terkirim (suntingan sekali pakai) tersimpan per kandidat.
  await expect
    .poll(
      async () =>
        (await prisma.kirimanKandidat.findFirst({ where: { applicationId: ids.Kirim }, orderBy: { pada: 'desc' }, select: { isi: true } }))?.isi ?? '',
      { timeout: 90_000 },
    )
    .toContain('Salam uji putaran 3.');
  // Admin (6): fieldset seperti sekarang.
  const a = await buka(admin.page, 'KirimAdmin');
  await expect(a.getByText('Suntingan ini berlaku untuk')).toBeVisible();
  await expect(a.getByText('Perbarui template umum')).toBeVisible();
  await potret(admin.page, 'KirimAdmin', a);
  await admin.page.keyboard.press('Escape');
  // Admin melihat Template pesan tanpa lencana & dengan penyunting (6).
  await admin.page.goto('/hrd/template-pesan?tab=psikotes');
  await expect(admin.page.getByText('Hanya admin yang bisa mengubah template ini.')).toHaveCount(0);
  await expect(admin.page.getByRole('navigation', { name: 'Jenis pesan' })).not.toContainText('Admin');
  await expect(admin.page.getByRole('main').getByRole('textbox').first()).toBeVisible();
});

test('7 · 8 · 9 · 10 · 11 · 12 · halaman Jadwal interview', async ({ admin }) => {
  // 11 · penilaian 1 dari 2 diisi lewat Lembar Kandidat penilai (tautan /u/ dari surat tertahan).
  const kurir = await prisma.positionUser.findFirstOrThrow({
    where: { positionId: (await lowonganContoh('E')).id, isActive: true, ikutInterview: true, NOT: { nama: 'Tim HRD' } },
    select: { email: true },
  });
  // dev:staging menulis surat tertahan ke uji/hasil/surat-dev-staging.jsonl (bukan berkas uji alur).
  const berkas = join(__dirname, '..', 'hasil', 'surat-dev-staging.jsonl');
  const surat = readFileSync(berkas, 'utf8').trim().split('\n').filter(Boolean).map((b) => JSON.parse(b) as { tujuanAsli: string[]; teks: string });
  const milik = surat.filter((s) => s.tujuanAsli.includes(kurir.email) && s.teks.includes(nama('Lewat')));
  const u = milik.map((s) => /https?:\/\/\S+\/u\/[^\s)>"]+/.exec(s.teks)?.[0]).filter(Boolean).pop();
  expect(u, 'tautan Lembar Kandidat penilai').toBeTruthy();
  const r = await admin.api.post(`/api/u/${u!.split('/u/')[1].split(/[?#]/)[0]}/penilaian`, { data: { rekomendasi: 'PASSED', catatan: 'Uji putaran 3' } });
  expect(r.status()).toBe(200);

  const p = admin.page;
  await p.goto('/hrd/jadwal-interview');
  await expect(p.getByRole('heading', { name: 'Jadwal interview' })).toBeVisible();
  // Menu sesudah Progress rekrutmen, aktif.
  const menu = await p.locator('header nav a').allInnerTexts();
  expect(menu.findIndex((t) => t.startsWith('Jadwal interview'))).toBe(menu.findIndex((t) => t.startsWith('Progress rekrutmen')) + 1);
  const baris = (x: string) => p.locator(`tr[data-baris-agenda="${ids[x]}"]`);

  // 7 · chip & jumlah = baris yang tampil.
  for (const c of ['Hari ini', 'Besok', 'Minggu ini', 'Semua mendatang']) {
    const chip = p.getByRole('link', { name: new RegExp(`^${c} · \\d+$`) });
    const n = Number((await chip.innerText()).split('·')[1].trim());
    await chip.click();
    await expect(p.getByRole('link', { name: new RegExp(`^${c} · `) })).toHaveAttribute('aria-pressed', 'true');
    await expect(p.locator('tr[data-baris-agenda]')).toHaveCount(n);
  }
  await expect(baris('Lewat')).toHaveCount(1);
  await p.getByRole('link', { name: /^Besok · / }).click();
  await expect(baris('BentrokA')).toHaveCount(1);
  await expect(baris('Lewat')).toHaveCount(0);
  await p.getByRole('link', { name: /^Semua mendatang · / }).click();
  await expect(p.getByRole('link', { name: /^Semua mendatang · / })).toHaveAttribute('aria-pressed', 'true');
  // Saring lowongan & penilai.
  await p.getByLabel('Penilai').selectOption('Contoh User Kurir');
  await expect(p).toHaveURL(/penilai=/);
  await expect(baris('TanpaPenilai')).toHaveCount(0);
  await expect(baris('BentrokA')).toHaveCount(1);
  await p.getByLabel('Penilai').selectOption('');
  await expect(baris('TanpaPenilai')).toHaveCount(1);
  const E = (await lowonganContoh('E')).id;
  await p.getByLabel('Lowongan').selectOption(E);
  await expect(p).toHaveURL(/lowongan=/);
  // Ditunggu sampai tabel selesai digambar ulang: jumlah baris = angka chip aktif.
  const chipSemua = p.getByRole('link', { name: /^Semua mendatang · \d+$/ });
  await expect.poll(async () => Number((await chipSemua.innerText()).split('·')[1].trim())).toBeGreaterThanOrEqual(5);
  const nChip = Number((await chipSemua.innerText()).split('·')[1].trim());
  await expect(p.locator('tr[data-baris-agenda]')).toHaveCount(nChip);
  for (const x of ['Lewat', 'BentrokA', 'BentrokB', 'TanpaPenilai', 'Libur']) await expect(baris(x)).toHaveCount(1);
  await p.goto('/hrd/jadwal-interview');

  // 8 · bentrok dua arah.
  await expect(baris('BentrokA')).toContainText('Bentrok: Contoh User Kurir juga di 10.30');
  await expect(baris('BentrokB')).toContainText('Bentrok: Contoh User Kurir juga di 10.00');
  await expect(baris('BentrokA')).toHaveClass(/bg-amber-50/);
  // 9 · hari libur: kapsul + kepala hari.
  await expect(baris('Libur')).toContainText('Jatuh di hari libur');
  await expect(p.locator('td').filter({ hasText: /hari libur \(/ }).first()).toBeVisible();
  // 10 · tanpa penilai.
  await expect(baris('TanpaPenilai')).toContainText('Belum ada penilai');
  await expect(baris('TanpaPenilai')).toContainText('Tanpa penilai');
  // 11 · penilaian N/M + formulir + saluran.
  await expect(baris('Lewat')).toContainText('Penilaian 1/2 terisi');
  await expect(baris('BentrokA')).toContainText('Dikabari lewat email · Formulir: belum diisi');
  // WA masih di antrean (belum dibuka) = belum ada kabar tercatat, seperti lencana tab Interview.
  await expect(baris('BentrokB')).toContainText('Formulir data diri: belum diisi');
  await expect(baris('BentrokB')).not.toContainText('Dikabari lewat');
  // Tidak ada satu pun tombol yang mengubah jadwal.
  await expect(p.getByRole('button', { name: /jadwal|Simpan|Atur/i })).toHaveCount(0);
  await potret(p, 'Agenda');

  // 12 · Buka kandidat → baris kandidat di Progress rekrutmen → Interview, disorot.
  await baris('BentrokA').getByRole('link', { name: 'Buka kandidat' }).click();
  await expect(p).toHaveURL(/\/hrd\/lamaran\?.*tab=INTERVIEW.*sorot=/);
  await expect(p.locator(`#lamaran-${ids.BentrokA}`)).toBeVisible();
  // Tinjau hasil (sudah lewat) → jendela Tinjau hasil terbuka.
  await p.goto('/hrd/jadwal-interview');
  await baris('Lewat').getByRole('link', { name: 'Tinjau hasil' }).click();
  await expect(p).toHaveURL(/sorot=/);
  await expect(p.getByRole('dialog').last()).toBeVisible({ timeout: 90_000 });
  await expect(p.getByRole('dialog').last()).toContainText(nama('Lewat'));
  await p.keyboard.press('Escape');
});

test('13b · Kandidat DENGAN interview hari ini — kartu bergaris hijau', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd');
  const kartu = p.locator('section').filter({ has: p.getByRole('heading', { name: /^Interview hari ini · \d+$/ }) });
  await expect(kartu).toBeVisible();
  await expect(kartu).toContainText(/ · (besok \d+ interview|besok tidak ada interview)/);
  await expect(kartu.locator(`[data-baris-hari-ini="${ids.Lewat}"]`)).toContainText('Penilaian 1/2 terisi');
  await expect(kartu.getByRole('link', { name: 'Lihat semua jadwal →' })).toHaveAttribute('href', '/hrd/jadwal-interview');
  await potret(p, 'KandidatInterview', kartu);
});

test('HRD biasa bisa membuka Jadwal interview (semua HRD, baca saja)', async ({ hrd1 }) => {
  await hrd1.page.goto('/hrd/jadwal-interview');
  await expect(hrd1.page.getByRole('heading', { name: 'Jadwal interview' })).toBeVisible();
  await expect(hrd1.page.locator(`tr[data-baris-agenda="${ids.BentrokA}"]`)).toHaveCount(1);
});
