/**
 * Uji putaran 4 (20 November 2026): jendela yang diterapkan dari mockup pemilik.
 * Server lokal :3400 (`next start`, .env.staging.audit, surat DITAHAN). Data "UJI-P4 —".
 *
 *   J09 jadwal lewat → tanggal bawaan = hari kerja berikut; jadwal belum lewat → jadwal lama
 *   J08 tanpa penilai → kotak kosong "Tambah penilai"; dengan penilai → chip
 *   J01 lowongan tanpa user → kotak kosong; 3 user (aktif · baru · dicabut)
 *   J03 tiga kandidat, satu tanpa posisi → garis jingga + sebab di kaki
 *   J04 (putaran 5) email 7 & 30 hari + antrean WA → pesan "24 jam" tanpa tanggal, pratinjau = pesan, expiresAt N hari
 *
 * Hanya MEMBUKA jendela, kecuali J04 (satu email dikirim, ditahan) dan J01 (penyiapan
 * lewat route yang sama dengan layar: kirim lalu cabut satu tautan).
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLamaran, sesiDari, suratUntuk, buatLinkTes, kerjakanTes, type Hrd } from '../bantu/uji';
import { diLari } from '../bantu/keluaran';
import { buatKandidat, buatLowongan, tambahUser, bukaLamaran, kode } from '../f1f2/bantu';
import { hariKerja, tanggalWib } from '../../src/lib/kalender-kerja';

/** Hari kerja pertama SESUDAH hari ini (WIB) — kalender yang sama dengan aplikasi. */
function hariKerjaBerikut(dari: Date): string {
  for (let i = 1; i < 15; i++) {
    const t = tanggalWib(new Date(dari.getTime() + i * 86_400_000));
    if (hariKerja(t)) return t;
  }
  throw new Error('tidak ada hari kerja dalam 14 hari');
}

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-P4 —';
const EMAIL = process.env.UJI_EMAIL ?? 'uji-p4.';
const KELUAR = diLari('tangkap', 'uji/hasil/p4');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png` });
const surel = (l: string) => `${EMAIL}${l}.${kode()}@contoh.test`;
const dialog = (page: Page) => page.getByRole('dialog').last();
const jamWib = (hari: number, jam: string) => `${new Date(Date.now() + 7 * 3600_000 + hari * 86_400_000).toISOString().slice(0, 10)}T${jam}`;
const tglWib = (d: Date) => new Date(d.getTime() + 7 * 3600_000).toISOString().slice(0, 10);

/** Tombol baris kalau ada, kalau tidak lewat menu ⋯ — letak tombol utama berbeda per keadaan. */
async function menu(page: Page, nama: string, butir: RegExp) {
  const baris = page.getByRole('row').filter({ hasText: nama });
  const utama = baris.getByRole('button', { name: butir }).first();
  if (await utama.count()) return utama.click();
  await page.getByRole('button', { name: `Tindakan lain untuk ${nama}` }).click();
  await page.getByRole('menu').getByRole('button', { name: butir }).first().click();
}

/** Kandidat langsung di tab Interview (lowongan tanpa tes) dengan jadwal `hari` dari sekarang. */
async function diInterview(admin: Hrd, lowonganId: string, label: string, hari: number | null, userIds: string[] = []) {
  const k = await buatKandidat(admin, lowonganId, label, surel(label.toLowerCase().replace(/\W+/g, '-')));
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: lowonganId });
  if (hari !== null) {
    await kirim(admin.api, `/api/hrd/lamaran/${k.id}`, {
      action: 'INTERVIEW_LANGSUNG', mulai: jamWib(Math.max(hari, 1), '10:00'), menit: 60, jenis: 'OFFLINE',
      lokasi: 'Kantor Infarm Bogor', kabar: 'SIMPAN', userIds, tamu: [], sertakanForm: false,
    });
    if (hari < 1) {
      // Jadwal yang sudah lewat tidak bisa dibuat lewat layar — dimundurkan langsung (data UJI-P4 saja).
      const sid = await sesiDari(k.id);
      await prisma.testSession.update({ where: { id: sid! }, data: { interviewAt: new Date(`${jamWib(hari, '10:00')}:00+07:00`) } });
      // Jadwal lewat tanpa hadir → ditandai lewat aksi yang sama dengan menu ⋯ (mockup J09: lencana "Tidak hadir").
      await kirim(admin.api, `/api/hrd/sessions/${sid}`, { action: 'TANDAI_TIDAK_HADIR' });
    }
  }
  return k;
}

test('J09: jadwal lewat → hari kerja berikut; belum lewat → jadwal lama', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'J09', tes: [] });
  await tambahUser(admin, L.id, 'Penilai J09', surel('penilai-j09'), { ikutInterview: true });
  const pen = await prisma.positionUser.findMany({ where: { positionId: L.id }, select: { id: true } });
  const lewat = await diInterview(admin, L.id, 'J09 lewat', -2, pen.map((p) => p.id));
  const nanti = await diInterview(admin, L.id, 'J09 nanti', 5, pen.map((p) => p.id));
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [k, harap, nama] of [
    [lewat, hariKerjaBerikut(new Date()), 'J09-lewat'],
    [nanti, jamWib(5, '10:00').slice(0, 10), 'J09-belum-lewat'],
  ] as const) {
    await bukaLamaran(page, 'INTERVIEW', L.id);
    await menu(page, k.nama, /^Jadwalkan ulang/);
    const dlg = dialog(page);
    await expect(dlg.getByText(/^Jadwal lama/).first()).toBeVisible();
    const tanggal = await dlg.locator('input[type="date"]').first().inputValue();
    console.log(`[${nama}] tanggal bawaan ${tanggal}, harap ${harap}`);
    expect(tanggal, `${nama}: tanggal bawaan`).toBe(harap);
    await expect(dlg.getByText('Waktunya sudah lewat'), 'belum ada peringatan sebelum diubah').toHaveCount(0);
    await foto(page, nama);
    await page.keyboard.press('Escape');
  }
});

test('J08: tanpa penilai → kotak kosong; dengan penilai → chip', async ({ admin }) => {
  const tanpa = await buatLowongan(admin, { nama: 'J08 tanpa', tes: [] });
  const dengan = await buatLowongan(admin, { nama: 'J08 dengan', tes: [] });
  await tambahUser(admin, dengan.id, 'Penilai J08', surel('penilai-j08'), { ikutInterview: true });
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [L, nama] of [[tanpa, 'J08-tanpa-penilai'], [dengan, 'J08-dengan-penilai']] as const) {
    const k = await diInterview(admin, L.id, nama, null);
    await bukaLamaran(page, 'INTERVIEW', L.id);
    await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: /^(Atur jadwal|Jadwalkan)/ }).first().click();
    const dlg = dialog(page);
    await expect(dlg.getByRole('heading', { name: 'Jadwalkan interview' })).toBeVisible();
    if (nama.includes('tanpa')) await expect(dlg.getByText(/Tambah penilai/)).toBeVisible();
    else await expect(dlg.getByText(/Penilai J08/).first()).toBeVisible();
    // Garis jingga tidak ada saat dibuka.
    expect(await dlg.locator('input[type="date"].\\!border-amber-500').count(), 'tanpa garis jingga saat dibuka').toBe(0);
    await foto(page, nama);
    await page.keyboard.press('Escape');
  }
});

test('J01: tanpa user → kotak kosong; 3 user aktif · baru · dicabut', async ({ admin, anon }) => {
  // Hasil harus ada supaya bisa dikirim: kandidat mengerjakan PAPI lewat API kandidat.
  const tanpa = await buatLowongan(admin, { nama: 'J01 tanpa', tes: ['PAPI'] });
  const dengan = await buatLowongan(admin, { nama: 'J01 tiga', tes: ['PAPI'] });
  const u = [];
  for (const l of ['aktif', 'baru', 'dicabut']) u.push(await tambahUser(admin, dengan.id, `J01 ${l}`, surel(`user-${l}`), { terimaPsikotes: true, terimaPrescreening: true }));
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [L, nama] of [[tanpa, 'J01-tanpa-user'], [dengan, 'J01-tiga-user']] as const) {
    const k = await buatKandidat(admin, L.id, nama, surel(nama.toLowerCase()));
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L.id });
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    const sid = (await sesiDari(k.id))!;
    if (L === dengan) {
      await kirim(admin.api, `/api/hrd/sessions/${sid}/kirim-hasil`, { userIds: [u[0].id, u[2].id], hari: 30 });
      await kirim(admin.api, `/api/hrd/sessions/${sid}/cabut-tautan`, { positionUserId: u[2].id });
    }
    await bukaLamaran(page, 'PSIKOTES', L.id);
    await menu(page, k.nama, /^(Tinjau hasil|Hasil kandidat)/);
    await dialog(page).getByRole('button', { name: /Kirim hasil ke user/ }).first().click();
    const dlg = dialog(page);
    await expect(dlg.getByRole('heading', { name: 'Kirim hasil ke user' })).toBeVisible();
    if (L === tanpa) {
      await expect(dlg.getByText(/Tambah user di Pengaturan lowongan/)).toBeVisible();
      await expect(dlg.getByText('Yang akan terjadi'), 'kosong: Yang akan terjadi disembunyikan').toHaveCount(0);
    } else {
      await expect(dlg.getByText(/Belum pernah dikirimi/).first()).toBeVisible();
      await expect(dlg.getByText(/dicabut/i).first()).toBeVisible();
      // User yang baru dikirimi: "Terkirim …, belum dibuka" (amber) mendahului "Link aktif s.d.".
      await expect(dlg.getByText(/Terkirim .*belum dibuka|aktif s\.d\./i).first()).toBeVisible();
    }
    await foto(page, nama);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  }
});

test('J03: satu kandidat tanpa posisi → garis jingga & sebab di kaki', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'J03', tes: [] });
  const K = [await buatKandidat(admin, L.id, 'J03 satu', surel('j03-1')), await buatKandidat(admin, L.id, 'J03 dua', surel('j03-2'))];
  const nama = `${AWALAN} J03 tanpa posisi ${kode()}`;
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: nama, applicantEmail: surel('j03-3'), phone: '081200000999', tahap: 'BELUM_SCREENING', paksa: true,
  });
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/hrd/lamaran?ukuran=100');
  for (const k of [...K.map((x) => x.nama), nama]) await page.getByRole('checkbox', { name: `Pilih ${k}` }).check();
  await page.getByRole('button', { name: /^Tidak lolos/ }).first().click();
  const dlg = dialog(page);
  await expect(dlg.getByRole('heading', { name: 'Tidak lolos' })).toBeVisible();
  await expect(dlg.getByText(/Pilih posisi untuk \d+ kandidat/).first()).toBeVisible();
  await expect(dlg.getByText('wajib dipilih'), 'lencana wajib dipilih dibuang').toHaveCount(0);
  await foto(page, 'J03-satu-tanpa-posisi');
  void r;
});

/**
 * Putaran 5 (keputusan pemilik FINAL): pesan psikotes kembali menulis "24 jam" dan
 * TIDAK menyebut tanggal/jam batas link. Masa berlaku link untuk HRD tetap N hari
 * (expiresAt = dibuat + N×24 jam). Tiga jalur: email 7 hari, email 30 hari, antrean
 * WhatsApp 30 hari. Surat DITAHAN; WhatsApp tidak pernah dibuka (href dibaca saja).
 */
const RE_TANGGAL = /(Senin|Selasa|Rabu|Kamis|Jumat|Sabtu|Minggu),? \d{1,2} [A-Z][a-z]+ \d{4}|pukul \d{2}\.\d{2}/;
async function bukaKirimPsikotes(page: Page, L: { id: string }, nama: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaLamaran(page, 'PSIKOTES', L.id);
  await page.getByRole('row').filter({ hasText: nama }).getByRole('button', { name: /^Kirim link/ }).first().click();
  const dlg = dialog(page);
  await expect(dlg.getByRole('heading', { name: /Kirim link psikotes/ })).toBeVisible();
  return dlg;
}
async function aturHari(page: Page, dlg: ReturnType<typeof dialog>, n: number) {
  const hari = dlg.locator('input[type="number"]').first();
  await hari.fill(String(n));
  await hari.blur();
  await page.waitForTimeout(400);
}
function cekExpires(expiresAt: Date, dibuat: number, n: number) {
  const selisih = Math.abs(expiresAt.getTime() - (dibuat + n * 86_400_000));
  expect(selisih, `expiresAt = dibuat + ${n}×24 jam`).toBeLessThan(15 * 60_000);
}
const barisBatas = (t: string) => /[^\n.]*berlaku sampai[^\n]*/i.exec(t)?.[0]?.trim() ?? null;

test('J04: email 7 & 30 hari + antrean WA → pesan "24 jam", tanpa tanggal; expiresAt N hari', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'J04', tes: ['PAPI'] });
  const page = admin.page;
  const bukti: Record<string, unknown> = {};
  for (const n of [7, 30]) {
    const k = await buatKandidat(admin, L.id, `J04 email ${n}`, surel(`j04-${n}`));
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L.id });
    const dlg = await bukaKirimPsikotes(page, L, k.nama);
    await aturHari(page, dlg, n);
    const teks = await dlg.innerText();
    await foto(page, `J04-email-${n}-hari`);
    expect(teks, 'pratinjau menulis 24 jam').toMatch(/24 jam/);
    expect(teks, 'tanpa peringatan template lama').not.toMatch(/template lama|tapi perhatikan|batas_link/);
    const batasPratinjau = barisBatas(teks);
    const dibuat = Date.now();
    await dlg.getByRole('button', { name: /^Kirim email/ }).last().click();
    await dialog(page).getByRole('button', { name: /^(Ya, kirim sekarang|Kirim( \d+)? email|Kirim email ke \d+ kandidat)$/ }).click();
    await expect.poll(() => suratUntuk(k.email).length, { timeout: 90_000 }).toBeGreaterThan(0);
    const surat = suratUntuk(k.email).at(-1)!;
    const sesi = await prisma.testSession.findUniqueOrThrow({ where: { id: (await sesiDari(k.id))! }, select: { expiresAt: true } });
    const batasSurat = barisBatas(surat.teks);
    console.log(`[J04] email ${n} hari: pratinjau "${batasPratinjau}" · surat "${batasSurat}" · expiresAt WIB ${tglWib(sesi.expiresAt!)}`);
    bukti[`email${n}`] = { pratinjau: batasPratinjau, surat: batasSurat, expiresAt: sesi.expiresAt };
    expect(batasSurat, 'surat menulis 24 jam').toMatch(/24 jam/);
    expect(batasSurat?.replace(/\*/g, ''), 'pratinjau = surat (tanda tebal *…* diabaikan)').toBe(batasPratinjau?.replace(/\*/g, ''));
    expect(surat.teks, 'surat tanpa tanggal/jam batas').not.toMatch(RE_TANGGAL);
    cekExpires(sesi.expiresAt!, dibuat, n);
  }
  // Antrean WhatsApp, 30 hari.
  const k = await buatKandidat(admin, L.id, 'J04 wa 30', surel('j04-wa'));
  await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L.id });
  const dlg = await bukaKirimPsikotes(page, L, k.nama);
  await dlg.getByRole('radio', { name: /WhatsApp/ }).first().click();
  await aturHari(page, dlg, 30);
  const teks = await dlg.innerText();
  expect(teks).toMatch(/24 jam/);
  expect(teks).not.toMatch(/template lama|tapi perhatikan|batas_link/);
  const batasPratinjau = barisBatas(teks);
  const dibuat = Date.now();
  await dlg.getByRole('button', { name: /^Buka antrean WhatsApp/ }).click();
  const antre = dialog(page);
  // Antrean bisa memuat butir lama milik kandidat lain — ambil baris kandidat ini saja.
  const barisKu = antre.getByRole('listitem').filter({ hasText: k.nama }).first();
  await barisKu.getByRole('button', { name: /Siapkan pesan/ }).click();
  const wa = barisKu.getByRole('link', { name: /Buka WhatsApp/ });
  await expect(wa).toBeVisible({ timeout: 30_000 });
  await foto(page, 'J04-antrean-wa');
  const href = (await wa.getAttribute('href')) ?? '';
  const pesanWa = decodeURIComponent(new URL(href).searchParams.get('text') ?? '');
  const sesi = await prisma.testSession.findUniqueOrThrow({ where: { id: (await sesiDari(k.id))! }, select: { expiresAt: true } });
  console.log('[J04] pesan WA (awal):', JSON.stringify(pesanWa.slice(0, 600)));
  // Baris tenggat: yang memuat 'berlaku', atau yang memuat '24 jam' (versi WA bisa berbunyi lain).
  const batasWa = barisBatas(pesanWa) ?? (/[^\n]*24 jam[^\n]*/.exec(pesanWa)?.[0]?.trim() ?? null);
  console.log(`[J04] WA 30 hari: pratinjau "${batasPratinjau}" · pesan WA "${batasWa}" · expiresAt WIB ${tglWib(sesi.expiresAt!)}`);
  bukti.wa30 = { pratinjau: batasPratinjau, wa: batasWa, expiresAt: sesi.expiresAt };
  expect(batasWa).toMatch(/24 jam/);
  expect(batasWa?.replace(/\*/g, ''), 'pratinjau = pesan WA').toBe(batasPratinjau?.replace(/\*/g, ''));
  expect(pesanWa, 'pesan WA tanpa tanggal/jam batas').not.toMatch(RE_TANGGAL);
  cekExpires(sesi.expiresAt!, dibuat, 30);
  console.log('[J04] BUKTI', JSON.stringify(bukti));
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
