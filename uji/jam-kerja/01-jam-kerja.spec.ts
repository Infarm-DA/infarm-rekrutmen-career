/**
 * Uji tangan Pengaturan → Jam kerja · Batas waktu · Batas "diam" (3 Desember 2026),
 * ke dev:staging (UJI_BASE_URL, surat ditahan). Data uji: kandidat "Jam Uji —"
 * @contoh.test (jam.uji.*) + baris `pengaturan` & catatannya — dibersihkan
 * `bersihkan.ts`. Potret (1440 & 1366) ke Downloads\Infarm All\jam-kerja-2026-12-03\gambar.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import type { Locator, Page } from '@playwright/test';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { test, expect, prisma, kirim, ditolak, aksiLamaran, lowonganContoh, sesiDari, type Hrd } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'jam-kerja-2026-12-03', 'gambar');
const LEBAR = [1440, 1366] as const;
const HARI_MS = 86_400_000;

async function potret(page: Page, nama: string, sasaran?: Locator) {
  for (const w of LEBAR) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(300);
    if (sasaran) await sasaran.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
    else await page.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

const dlg = (p: Page) => p.getByRole('dialog').last();
const kartu = (p: Page) => p.locator('section').filter({ has: p.getByRole('heading', { level: 2 }) }).first();
const simpan = (p: Page) => p.getByRole('button', { name: 'Simpan perubahan' });
/** Klik Simpan lalu tunggu sampai simpanan & muat ulang server selesai (tombol hilang). */
async function simpanTunggu(p: Page) {
  await simpan(p).click();
  await expect(p.getByRole('button', { name: /^(Simpan perubahan|Menyimpan…)$/ })).toHaveCount(0);
}

let kode = '';
const nama = (x: string) => `Jam Uji — ${x} ${kode}`;
async function kandidat(admin: Hrd, pos: string, x: string) {
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama(x),
    applicantEmail: `jam.uji.${x.toLowerCase()}.${kode}@contoh.test`,
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId: pos,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return r.id;
}
/** Link psikotes lewat WhatsApp TANPA menyebut masa berlaku → angka bawaan server. */
async function linkTanpaHari(admin: Hrd, id: string) {
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'WHATSAPP' });
  await kirim(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: id, saluran: 'WHATSAPP', isi: n.isi });
  const sid = await sesiDari(id);
  return prisma.testSession.findUniqueOrThrow({ where: { id: sid! }, select: { id: true, expiresAt: true, validForDays: true, createdAt: true } });
}
const hariDari = (s: { expiresAt: Date; createdAt: Date }) => Math.round((s.expiresAt.getTime() - s.createdAt.getTime()) / HARI_MS);
const catatan = () => prisma.catatanPengaturan.findMany({ where: { jenis: 'PENGATURAN' }, orderBy: { createdAt: 'asc' } });

const ids: Record<string, string> = {};
let sesiLama: { id: string; expiresAt: Date } | null = null;

test.describe.configure({ mode: 'serial' });

test('1 · tanpa baris pengaturan: semua angka sama dengan sekarang', async ({ admin, hrd1 }) => {
  kode = Date.now().toString(36);
  expect(await prisma.pengaturan.count()).toBe(0);
  const C = (await lowonganContoh('C')).id;
  const E = (await lowonganContoh('E')).id;
  ids.lama = await kandidat(admin, C, 'Lama');
  ids.c = await kandidat(admin, C, 'Psikotes');
  ids.e = await kandidat(admin, E, 'Interview');
  for (const [k, pos] of [['lama', C], ['c', C], ['e', E]] as const) await aksiLamaran(admin.api, ids[k], { action: 'LOLOS_CV', positionId: pos });
  // Link "lama" terbit SEBELUM angka diubah: bawaan 7 hari.
  const s = await linkTanpaHari(admin, ids.lama);
  expect(hariDari(s)).toBe(7);
  sesiLama = s;

  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=jam-kerja');
  await expect(p.getByText('1 hari kerja = 8 jam')).toBeVisible();
  await expect(p.getByText('· 08.00–17.00 dikurangi istirahat 1 jam · Senin–Jumat · WIB. Hari libur diatur di tab Hari libur.')).toBeVisible();
  await expect(p.getByLabel('Jam mulai')).toHaveValue('08.00');
  await expect(p.getByLabel('Jam selesai')).toHaveValue('17.00');
  await expect(p.getByText('Mengubah jam kerja ikut mengubah angka waktu periode lama di Laporan dan Excel.')).toBeVisible();
  await potret(p, 'Main');

  await p.goto('/hrd/pengaturan?tab=batas-waktu');
  for (const [l, v] of [['Link tes (psikotes & tes teknis)', '7'], ['Link prescreening & tes teknis lewat aplikasi', '7'], ['Formulir data diri', '14'], ['Tautan hasil untuk user', '30'], ['Lembar kandidat sesudah keluar proses', '3']]) {
    await expect(p.getByLabel(l)).toHaveValue(v);
  }
  await p.goto('/hrd/pengaturan?tab=batas-diam');
  for (const [l, v] of [['Lamaran di Inbox belum ditangani', '3'], ['Prescreening WA belum ada kabar', '3'], ['Psikotes belum dimulai', '2'], ['Hasil menunggu keputusan', '2'], ['Baris tanpa kemajuan', '5']]) {
    await expect(p.getByLabel(l)).toHaveValue(v);
  }
  await expect(p.getByText('Progress rekrutmen sebelumnya memakai 7 hari kalender; sekarang sama-sama hari kerja.')).toBeVisible();
  await potret(p, 'BatasDiam');

  // Kirim link psikotes: 7; Laporan: kalimat jam kerja lama persis.
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Psikotes'))}`);
  await p.getByRole('row').filter({ hasText: nama('Psikotes') }).getByRole('button', { name: 'Kirim link psikotes' }).click();
  await expect(dlg(p).locator('input[type=number]').first()).toHaveValue('7');
  await dlg(p).getByRole('button', { name: 'Batal' }).first().click();
  await p.goto('/hrd?tampil=laporan&periode=90');
  await expect(
    p.getByText('Senin–Jumat 08.00–17.00 WIB, istirahat 12.00–13.00, akhir pekan, dan hari libur di daftar aplikasi tidak dihitung; 1 hari kerja = 8 jam', { exact: false }),
  ).toBeVisible({ timeout: 120_000 });
  void hrd1;
});

test('2 · jam selesai 16.00 → ringkasan → simpan → 7 jam di Laporan & Excel → kembalikan · 9 · riwayat · 11 · baris Laporan', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=jam-kerja');
  await p.getByLabel('Jam selesai').fill('16.00');
  await expect(p.getByLabel('Jam selesai')).toHaveClass(/border-amber-600/);
  await expect(p.getByText('1 hari kerja = 7 jam')).toBeVisible();
  const kaki = p.locator('div').filter({ hasText: /^Jam selesai 17\.00 → 16\.00\./ }).first();
  await expect(kaki).toContainText('Jam selesai 17.00 → 16.00. 1 hari kerja jadi 7 jam (sebelumnya 8).Semua angka jam kerja dihitung ulang, termasuk periode lama di Laporan dan Excel.');
  await expect(p.getByRole('button', { name: 'Batal' })).toBeVisible();
  await potret(p, 'JamKerjaUbah', kartu(p));
  await simpanTunggu(p);
  await expect(p.getByText('1 hari kerja = 7 jam')).toBeVisible();
  await expect(simpan(p)).toHaveCount(0);
  await expect(p.getByText(/Terakhir diubah Contoh Admin Uji · .* WIB/)).toBeVisible();
  const c = await catatan();
  expect(c.length).toBe(1);
  expect(c[0].sasaran).toBe('JAM_KERJA');
  expect((c[0].sebelum as { selesai: string }).selesai).toBe('17:00');
  expect((c[0].sesudah as { selesai: string }).selesai).toBe('16:00');
  expect(c[0].olehId).toBe(admin.id);

  // Laporan (Kandidat → Laporan) & Excel ikut: 7 jam + kalimat "per {tanggal}".
  await p.goto('/hrd?tampil=laporan&periode=90');
  await expect(p.getByText(/1 hari kerja = 7 jam/).first()).toBeVisible({ timeout: 120_000 });
  const kal = p.getByText(/Jam kerja & hari libur menurut Pengaturan per 3 Desember 2026\./);
  await expect(kal).toBeVisible();
  await potret(p, 'Laporan7jam', p.getByText(/Kolom tahap dan Total dalam jam kerja/).first());
  const r = await admin.api.get('/api/hrd/laporan/lama-proses?periode=90', { timeout: 120_000 });
  expect(r.status()).toBe(200);
  const berkas = join(__dirname, '..', 'hasil', 'jam-kerja-laporan.xlsx');
  writeFileSync(berkas, await r.body());
  const isi = execFileSync('unzip', ['-p', berkas], { encoding: 'utf8' });
  expect(isi).toContain('1 hari kerja = 7 jam');
  expect(isi).toContain('Jam kerja &amp; hari libur menurut Pengaturan per 3 Desember 2026.');
  // Jendela jadwal (chip hari kerja berikut) membaca jam kerja dari route yang sama.
  const g = await admin.api.get('/api/hrd/hari-libur');
  expect(((await g.json()) as { jamKerja: { selesai: string } }).jamKerja.selesai).toBe('16:00');

  // Kembalikan.
  await p.goto('/hrd/pengaturan?tab=jam-kerja');
  await p.getByLabel('Jam selesai').fill('17.00');
  await expect(p.getByText('Jam selesai 16.00 → 17.00.')).toBeVisible();
  await simpanTunggu(p);
  await expect(p.getByText('1 hari kerja = 8 jam')).toBeVisible();
  const c2 = await catatan();
  expect(c2.length).toBe(2);
  expect((c2[1].sebelum as { selesai: string }).selesai).toBe('16:00');
  expect((c2[1].sesudah as { selesai: string }).selesai).toBe('17:00');
});

test('3 · tiga jenis salah isi ditolak layar & server · 7 · angka di luar rentang', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=jam-kerja');
  // Istirahat di luar jam kerja (contoh mockup).
  await p.getByLabel('Jam selesai').fill('16.00');
  await p.getByLabel('Istirahat mulai').fill('17.30');
  await p.getByLabel('Istirahat selesai').fill('18.30');
  await expect(p.getByText('Istirahat harus di dalam jam kerja (08.00–16.00).')).toBeVisible();
  await expect(simpan(p)).toBeDisabled();
  await potret(p, 'SalahIsi', kartu(p));
  await p.getByRole('button', { name: 'Batal' }).click();
  // Jam selesai ≤ jam mulai.
  await p.getByLabel('Jam selesai').fill('08.00');
  await expect(p.getByText('Jam selesai harus sesudah jam mulai.')).toBeVisible();
  await expect(simpan(p)).toBeDisabled();
  await p.getByRole('button', { name: 'Batal' }).click();
  // Tanpa hari kerja.
  for (const h of ['Sen', 'Sel', 'Rab', 'Kam', 'Jum']) await p.getByRole('button', { name: h, exact: true }).click();
  await expect(p.getByText('Pilih minimal satu hari kerja.')).toBeVisible();
  await expect(simpan(p)).toBeDisabled();
  await p.getByRole('button', { name: 'Batal' }).click();
  const dasar = { hari: [1, 2, 3, 4, 5], mulai: '08.00', selesai: '17.00', istirahatMulai: '12.00', istirahatSelesai: '13.00' };
  for (const x of [{ istirahatMulai: '17.30', istirahatSelesai: '18.30' }, { selesai: '08.00' }, { hari: [] }]) {
    await ditolak(admin.api, '/api/hrd/pengaturan', { kunci: 'JAM_KERJA', isian: { ...dasar, ...x } }, [400]);
  }
  // 7 · rentang: link tes 0 & 91, Lembar 31, batas diam 31.
  await p.goto('/hrd/pengaturan?tab=batas-waktu');
  await p.getByLabel('Link tes (psikotes & tes teknis)').fill('91');
  await expect(p.getByText('Harus 1–90.')).toBeVisible();
  await expect(simpan(p)).toBeDisabled();
  await p.getByLabel('Link tes (psikotes & tes teknis)').fill('0');
  await expect(p.getByText('Harus 1–90.')).toBeVisible();
  await p.getByRole('button', { name: 'Batal' }).click();
  const waktu = { linkTes: '7', linkAplikasi: '7', formulir: '14', tautanUser: '30', lembarSesudahKeluar: '3' };
  await ditolak(admin.api, '/api/hrd/pengaturan', { kunci: 'BATAS_WAKTU', isian: { ...waktu, linkTes: '0' } }, [400]);
  await ditolak(admin.api, '/api/hrd/pengaturan', { kunci: 'BATAS_WAKTU', isian: { ...waktu, linkTes: '91' } }, [400]);
  await ditolak(admin.api, '/api/hrd/pengaturan', { kunci: 'BATAS_WAKTU', isian: { ...waktu, lembarSesudahKeluar: '31' } }, [400]);
  const diam = { inbox: '3', prescreeningWa: '3', psikotesBelumMulai: '2', hasilMenungguKeputusan: '2', progress: '5' };
  await ditolak(admin.api, '/api/hrd/pengaturan', { kunci: 'BATAS_DIAM', isian: { ...diam, inbox: '31' } }, [400]);
  await ditolak(admin.api, '/api/hrd/pengaturan', { kunci: 'BATAS_DIAM', isian: { ...diam, inbox: '0' } }, [400]);
  expect((await catatan()).length).toBe(2);
});

test('4 · HRD biasa melihat saja + 403', async ({ hrd1 }) => {
  const p = hrd1.page;
  await p.goto('/hrd/pengaturan?tab=batas-waktu');
  await expect(p.getByText('Perlu angka lain? Minta admin mengubahnya di sini.')).toBeVisible();
  await expect(p.getByRole('textbox')).toHaveCount(0);
  await expect(p.getByRole('columnheader', { name: 'Boleh' })).toHaveCount(0);
  await expect(p.getByRole('cell', { name: '14 hari' })).toBeVisible();
  await potret(p, 'HrdBiasa');
  await p.goto('/hrd/pengaturan?tab=jam-kerja');
  await expect(p.getByLabel('Jam selesai')).toBeDisabled();
  await expect(p.getByRole('button', { name: 'Sen', exact: true })).toBeDisabled();
  await p.goto('/hrd/pengaturan?tab=batas-diam');
  await expect(p.getByRole('textbox')).toHaveCount(0);
  await ditolak(hrd1.api, '/api/hrd/pengaturan', { kunci: 'BATAS_DIAM', isian: { inbox: '4', prescreeningWa: '3', psikotesBelumMulai: '2', hasilMenungguKeputusan: '2', progress: '5' } }, [403]);
});

test('5 · link tes 7 → 5: jendela kirim, Ketik manual, bawaan server; link lama tetap · 6 · empat angka lain', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=batas-waktu');
  await p.getByLabel('Link tes (psikotes & tes teknis)').fill('5');
  await expect(p.getByLabel('Link tes (psikotes & tes teknis)')).toHaveClass(/border-amber-600/);
  await expect(p.getByText('Link tes 7 → 5 hari.')).toBeVisible();
  await expect(p.getByText('Berlaku untuk kiriman berikutnya; link yang sudah terkirim tetap.')).toBeVisible();
  await potret(p, 'BatasWaktu');
  await simpanTunggu(p);
  await expect(p.getByLabel('Link tes (psikotes & tes teknis)')).toHaveValue('5');
  await expect(p.getByText(/Terakhir diubah Contoh Admin Uji/)).toBeVisible();

  // Kirim link psikotes.
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Psikotes'))}`);
  await p.getByRole('row').filter({ hasText: nama('Psikotes') }).getByRole('button', { name: 'Kirim link psikotes' }).click();
  await expect(dlg(p).locator('input[type=number]').first()).toHaveValue('5');
  await potret(p, 'KirimLinkTes5', dlg(p));
  await dlg(p).getByRole('button', { name: 'Batal' }).first().click();
  // Input lamaran → Ketik manual → Psikotes.
  await p.goto('/hrd/lamaran');
  await p.getByRole('button', { name: '+ Input lamaran' }).click();
  await dlg(p).getByRole('tab', { name: 'Ketik manual' }).click();
  await dlg(p).getByText('Psikotes', { exact: true }).click();
  await expect(dlg(p).locator('input[type=number]').first()).toHaveValue('5');
  await potret(p, 'KetikManual5', dlg(p));
  await p.keyboard.press('Escape');
  // Bawaan server (tanpa angka dari layar) = 5; link lama tetap 7 hari.
  const s = await linkTanpaHari(admin, ids.c);
  expect(hariDari(s)).toBe(5);
  const lama = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiLama!.id }, select: { expiresAt: true } });
  expect(lama.expiresAt.toISOString()).toBe(sesiLama!.expiresAt.toISOString());

  // 6 · empat angka lain: link /s/ 6, formulir 10, /u 20, Lembar 4.
  await p.goto('/hrd/pengaturan?tab=batas-waktu');
  await p.getByLabel('Link prescreening & tes teknis lewat aplikasi').fill('6');
  await p.getByLabel('Formulir data diri').fill('10');
  await p.getByLabel('Tautan hasil untuk user').fill('20');
  await p.getByLabel('Lembar kandidat sesudah keluar proses').fill('4');
  await expect(p.getByText('Masa aktif Lembar berlaku juga untuk tautan Lembar yang sudah ada.')).toBeVisible();
  await simpanTunggu(p);
  await expect(p.getByLabel('Formulir data diri')).toHaveValue('10');
  // Formulir: jendela Atur jadwal & kirim menyebut "berlaku 10 hari".
  await p.goto(`/hrd/lamaran?tab=INTERVIEW&cari=${encodeURIComponent(nama('Interview'))}`);
  await p.getByRole('row').filter({ hasText: nama('Interview') }).getByRole('button', { name: 'Atur jadwal & kirim' }).click();
  await expect(dlg(p).getByText(/berlaku 10 hari/).first()).toBeVisible();
  await potret(p, 'Formulir10', dlg(p));
  await p.keyboard.press('Escape');
  // Tautan /u: angka pertama jendela Kirim hasil ke user dari server.
  const kh = await admin.api.get(`/api/hrd/sessions/${s.id}/kirim-hasil`);
  expect(((await kh.json()) as { hariBawaan: number }).hariBawaan).toBe(20);
  // Link /s/ & Lembar: bawaan server.
  const bw = await prisma.pengaturan.findUniqueOrThrow({ where: { kunci: 'BATAS_WAKTU' } });
  expect(bw.nilai).toEqual({ linkTes: 5, linkAplikasi: 6, formulir: 10, tautanUser: 20, lembarSesudahKeluar: 4 });
});

test('8 · batas "diam": lencana hari kerja & kartu Perlu tindakan', async ({ admin }) => {
  const p = admin.page;
  // Jumat 27 Nov 09.00 WIB → Kamis 3 Des pagi: 6 hari kalender, 4 hari kerja (akhir pekan dilewati).
  await prisma.application.update({ where: { id: ids.c }, data: { handledAt: new Date('2026-11-27T02:00:00.000Z') } });
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Psikotes'))}`);
  const baris = p.getByRole('row').filter({ hasText: nama('Psikotes') });
  const lencana = baris.getByText(/^Diam \d+ hari kerja$/);
  await expect(lencana).toHaveText('Diam 4 hari kerja');
  await expect(lencana).toHaveClass(/bg-zinc-100/);
  await potret(p, 'LencanaDiam4', baris);
  await p.goto('/hrd/pengaturan?tab=batas-diam');
  await p.getByLabel('Baris tanpa kemajuan').fill('4');
  await expect(p.getByText('Progress rekrutmen 5 → 4 hari kerja.')).toBeVisible();
  await expect(p.getByText('diam 4 hari kerja')).toBeVisible();
  await simpanTunggu(p);
  await expect(p.getByLabel('Baris tanpa kemajuan')).toHaveValue('4');
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Psikotes'))}`);
  await expect(baris.getByText('Diam 4 hari kerja')).toHaveClass(/bg-amber-100/);
  await potret(p, 'LencanaDiam4Amber', baris);

  // Kartu Perlu tindakan (Kandidat → Pipeline): Inbox 3 → 30.
  await p.goto('/hrd?periode=SEMUA');
  const sebelum = await p.getByText(/lebih dari 3 hari kerja/).first().textContent().catch(() => null);
  await p.goto('/hrd/pengaturan?tab=batas-diam');
  await p.getByLabel('Lamaran di Inbox belum ditangani').fill('30');
  await simpanTunggu(p);
  await expect(p.getByLabel('Lamaran di Inbox belum ditangani')).toHaveValue('30');
  await p.goto('/hrd?periode=SEMUA');
  await expect(p.getByText(/lebih dari 3 hari kerja/)).toHaveCount(0);
  const sesudah = await p.getByText(/lebih dari 30 hari kerja/).first().textContent().catch(() => null);
  console.log('KARTU INBOX', JSON.stringify({ sebelum, sesudah }));
  expect(sebelum).not.toBe(sesudah);
});

test('9 · riwayat sebelum → sesudah + pengubah', async ({ admin }) => {
  const c = await catatan();
  console.log('RIWAYAT', JSON.stringify(c.map((x) => ({ sasaran: x.sasaran, sebelum: x.sebelum, sesudah: x.sesudah, oleh: x.olehId === admin.id ? 'admin uji' : x.olehId }))));
  expect(c.map((x) => x.sasaran)).toEqual(['JAM_KERJA', 'JAM_KERJA', 'BATAS_WAKTU', 'BATAS_WAKTU', 'BATAS_DIAM', 'BATAS_DIAM']);
  expect((c[2].sebelum as { linkTes: number }).linkTes).toBe(7);
  expect((c[2].sesudah as { linkTes: number }).linkTes).toBe(5);
  expect(c.every((x) => x.olehId === admin.id)).toBe(true);
});
