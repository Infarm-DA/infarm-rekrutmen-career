/**
 * Uji tangan putaran 5–6 (3–4 Desember 2026): Tidak lolos catatan wajib · tab AI ·
 * Ringkasan untuk user (Tinjau hasil + /u) · perombakan penegasan. Ke dev:staging
 * (UJI_BASE_URL), surat DITAHAN, penyedia AI = adaptor Uji (tanpa AI sungguhan).
 * Data uji: kandidat "Akhir Uji —" @contoh.test (akhir.uji.*), lowongan "Uji Akhir Uji — …",
 * user lowongan @contoh.test, satu alasan "Akhir Uji — …". Dihapus `uji/putaran5/bersihkan-putaran5.ts`.
 */
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  aksiLamaran,
  aksiSesi,
  aksiLowongan,
  buatLowonganUji,
  kirimPsikotesEmail,
  kerjakanTes,
  sesiDari,
  tabDari,
  tautanTerakhir,
  type Hrd,
  type KandidatUji,
} from '../bantu/uji';
import { identitasBocor, susunMasukanAi, teksMasukanAi } from '../../src/lib/ai/ai-aturan';
import { tesUntukAi } from '../../src/lib/ai/masukan-tes';

const DIR = join(__dirname, '..', '..', '..', 'akhir-2026-12-03');
const GAMBAR = join(DIR, 'gambar');
const LEBAR = [1440, 1366] as const;

async function potret(page: Page, nama: string, sasaran?: Locator) {
  for (const w of LEBAR) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(400);
    if (sasaran) await sasaran.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
    else await page.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`), fullPage: true });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}
const dlg = (p: Page) => p.getByRole('dialog').last();

const kode = Date.now().toString(36);
const nama = (x: string) => `Akhir Uji — ${x} ${kode}`;
const email = (x: string) => `akhir.uji.${x.toLowerCase().replace(/\s+/g, '')}.${kode}@contoh.test`;
const acakHp = () => `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

async function lamaran(admin: Hrd, pos: string, x: string, lolos = true) {
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama(x),
    applicantEmail: email(x),
    phone: acakHp(),
    positionId: pos,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  if (lolos) await aksiLamaran(admin.api, r.id, { action: 'LOLOS_CV', positionId: pos });
  return r.id;
}
const kand = (id: string, x: string, pos: string): KandidatUji => ({ id, nama: nama(x), email: email(x), positionId: pos });
const baris = (p: Page, x: string) => p.getByRole('row').filter({ hasText: nama(x) }).first();
async function menu(p: Page, x: string) {
  await baris(p, x).getByRole('button', { name: /^Tindakan lain untuk/ }).click();
}
async function bukaTinjau(p: Page, x: string, tab = 'PSIKOTES') {
  await p.goto(`/hrd/lamaran?tab=${tab}&cari=${encodeURIComponent(nama(x))}`);
  await baris(p, x).getByRole('button', { name: /^Tinjau hasil/ }).first().click();
  await expect(dlg(p)).toBeVisible();
}
const ai = (admin: Hrd, badan: Record<string, unknown>, harap = 200) => kirim(admin.api, '/api/hrd/ai', badan, harap);

const ids: Record<string, string> = {};
const GALAT: string[] = [];

test.describe.configure({ mode: 'serial' });

test('siapkan data: lowongan, user, kandidat (psikotes selesai), alasan bercatatan wajib', async ({ admin, anon }) => {
  // Baris pemakaian buatan uji 5 dari putaran sebelumnya (model 'akhir-uji') — batasnya mulai bersih.
  await prisma.pemakaianAi.deleteMany({ where: { model: 'akhir-uji' } });
  const L = await buatLowonganUji(admin, { nama: 'Akhir Uji — Ringkasan', tes: ['DISC'] });
  ids.L = L.id;
  await aksiLowongan(admin.api, L.id, { action: 'USER_TAMBAH', nama: nama('User'), email: email('User'), terimaPsikotes: true });
  ids.user = (await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id, email: email('User') }, select: { id: true } })).id;
  ids.k1 = await lamaran(admin, L.id, 'Ringkasan');
  const link = await kirimPsikotesEmail(admin, kand(ids.k1, 'Ringkasan', L.id));
  await kerjakanTes(anon, link, { nama: nama('Ringkasan'), email: email('Ringkasan') });
  ids.sesi1 = await sesiDari(ids.k1);
  // Loloskan (Lolos CV, prescreening WA): tiga kandidat.
  const L2 = await buatLowonganUji(admin, { nama: 'Akhir Uji — Loloskan', tes: ['DISC'], prescreening: true, templateWa: true });
  ids.L2 = L2.id;
  for (const x of ['Baris', 'Massal A', 'Massal B', 'Massal C']) ids[x] = await lamaran(admin, L2.id, x);
  // Alasan Tidak lolos bercatatan wajib (Pengaturan → Alasan).
  await kirim(admin.api, '/api/hrd/alasan', { action: 'TAMBAH', jenis: 'TIDAK_LOLOS', isian: { label: nama('Alasan catatan'), labelPendek: `Akhir ${kode}`, catatanWajib: true } });
  ids.inbox = await lamaran(admin, L.id, 'Inbox', false);
});

test('1 · Tidak lolos: alasan bercatatan wajib tanpa catatan → Periksa mati', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('Inbox'))}`);
  await menu(p, 'Inbox');
  await p.getByRole('menu').getByRole('button', { name: /^Tidak lolos/ }).click();
  const d = dlg(p);
  await d.getByLabel(/Alasan tidak lolos/).selectOption({ label: nama('Alasan catatan') });
  const periksa = d.getByRole('button', { name: /Periksa sebelum menandai/ });
  await expect(periksa).toBeDisabled();
  await expect(d.getByText('Isi catatan dulu — alasan yang dipilih wajib disertai catatan.')).toBeVisible();
  await potret(p, 'TidakLolosCatatan', d);
  await d.locator('textarea').last().fill('catatan uji');
  await expect(periksa).toBeEnabled();
  await d.getByRole('button', { name: /^Batal$/ }).click();
});

test('2 · tab AI admin: penyedia Uji, saklar, prompt → versi 2 + riwayat, berkas aturan, batas biaya, Uji contoh', async ({ admin }) => {
  const p = admin.page;
  p.on('console', (m) => m.type() === 'error' && GALAT.push(`AI: ${m.text()}`));
  await p.goto('/hrd/pengaturan?tab=ai');
  await expect(p.getByRole('heading', { name: 'Ringkasan psikotes untuk user' })).toBeVisible();
  await p.getByLabel('Penyedia & model').selectOption({ label: 'Uji (tanpa AI) · uji-tanpa-ai' });
  await expect(p.getByRole('switch')).toBeEnabled();
  if ((await p.getByRole('switch').getAttribute('aria-checked')) !== 'true') await p.getByRole('switch').click();
  await expect(p.getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  // Prompt versi baru.
  const v0 = await prisma.promptAiVersi.count({ where: { fitur: 'RINGKASAN_PSIKOTES' } });
  await p.getByRole('button', { name: 'Lihat & ubah' }).click();
  await dlg(p).getByLabel('Isi prompt').fill((await dlg(p).getByLabel('Isi prompt').inputValue()) + '\n- (uji putaran 5)');
  await dlg(p).getByRole('button', { name: 'Simpan sebagai versi baru' }).click();
  await expect(p.getByText(`Versi ${v0 + 1} · aktif sejak`)).toBeVisible();
  await p.getByRole('button', { name: 'Riwayat versi' }).click();
  await expect(dlg(p).getByText(`Versi ${v0}`, { exact: true })).toBeVisible();
  await potret(p, 'AiRiwayat', dlg(p));
  await dlg(p).getByRole('button', { name: /Tutup|✕/ }).first().click().catch(() => p.keyboard.press('Escape'));
  // Berkas aturan.
  await p.getByRole('button', { name: 'Ganti berkas' }).click();
  await dlg(p).locator('input[type=file]').setInputFiles({ name: 'aturan-uji.md', mimeType: 'text/markdown', buffer: Buffer.from('# Aturan uji\nJangan mengarang teks psikometri.\n') });
  await dlg(p).getByRole('button', { name: 'Simpan berkas' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await expect(p.getByText(/aturan-uji\.md · /)).toBeVisible();
  // Batas biaya US$ 1.
  await p.getByRole('button', { name: 'Ubah batas' }).click();
  await dlg(p).getByLabel('Batas (US$)').fill('1');
  await dlg(p).getByRole('button', { name: 'Simpan batas' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await expect(p.getByText(/dari US\$ 1,00 per bulan/)).toBeVisible();
  await potret(p, 'AiPengaturan');
  // Uji dengan contoh hasil.
  await p.getByRole('button', { name: 'Uji dengan contoh hasil' }).click();
  await expect(dlg(p).getByText('Yang dikirim ke AI (contoh)')).toBeVisible();
  await expect(dlg(p).getByText(/Kemampuan berpikir \(CFIT\)/)).toBeVisible();
  await potret(p, 'AiUjiContoh', dlg(p));
  await p.keyboard.press('Escape');
  expect(await prisma.catatanPengaturan.count({ where: { jenis: 'AI', olehId: admin.id } })).toBeGreaterThan(3);
});

test('3 · HRD biasa: tab AI terlihat, tidak bisa mengubah; route 403', async ({ hrd1 }) => {
  const p = hrd1.page;
  await p.goto('/hrd/pengaturan?tab=ai');
  await expect(p.getByRole('heading', { name: 'Ringkasan psikotes untuk user' })).toBeVisible();
  await expect(p.getByRole('switch')).toBeDisabled();
  await expect(p.getByRole('button', { name: 'Ganti kunci' })).toBeDisabled();
  await expect(p.getByRole('button', { name: 'Uji dengan contoh hasil' })).toBeDisabled();
  await potret(p, 'AiHrdBiasa');
  await ai(hrd1, { action: 'SAKLAR', nyala: false }, 403);
  await ai(hrd1, { action: 'PROMPT', isi: 'x' }, 403);
});

test('6 · 7 · Tinjau hasil: Susun → draf → sunting → Simpan draf → Setujui; masukan tanpa data pribadi', async ({ admin }) => {
  const p = admin.page;
  p.on('console', (m) => m.type() === 'error' && GALAT.push(`Tinjau: ${m.text()}`));
  await bukaTinjau(p, 'Ringkasan');
  const d = dlg(p);
  await d.getByRole('tab', { name: 'Ringkasan untuk user' }).click();
  await expect(d.getByRole('button', { name: 'Susun ringkasan (AI)' })).toBeVisible();
  await potret(p, 'AiTinjau1', d);
  await d.getByRole('button', { name: 'Susun ringkasan (AI)' }).click();
  await expect(d.getByText('Draf AI · belum disetujui')).toBeVisible();
  await potret(p, 'AiTinjau2', d);
  const ta = d.getByLabel('Ringkasan untuk user');
  await ta.fill('Kemampuan berpikir (CFIT): tidak dikerjakan.\nGaya kerja (DISC, PAPI): ringkasan uji versi 1.');
  await d.getByRole('button', { name: 'Simpan draf' }).click();
  await expect(d.getByText('Draf AI · belum disetujui')).toBeVisible();
  await d.getByRole('button', { name: 'Setujui untuk user' }).click();
  await expect(d.getByText('Disetujui', { exact: true })).toBeVisible();
  await potret(p, 'AiTinjau3', d);
  // 7 · isi masukan — jalur murni yang sama dengan masukanSesi() (tesUntukAi → susunMasukanAi → teksMasukanAi).
  const sesi = await prisma.testSession.findUniqueOrThrow({
    where: { id: ids.sesi1 },
    select: { attempts: { select: { testDefinition: { select: { code: true, name: true, type: true } }, result: { select: { summary: true } } } } },
  });
  const teks = teksMasukanAi(
    susunMasukanAi(sesi.attempts.filter((a) => a.result).map((a) => tesUntukAi({ kode: a.testDefinition.code, nama: a.testDefinition.name, jenis: a.testDefinition.type, summary: a.result!.summary }))),
  );
  writeFileSync(join(DIR, 'masukan-ai-contoh.txt'), teks + '\n');
  expect(identitasBocor(teks, [nama('Ringkasan'), email('Ringkasan'), 'Akhir Uji'])).toEqual([]);
  expect(await prisma.catatanPengaturan.count({ where: { jenis: 'RINGKASAN_AI', sasaran: `sesi:${ids.sesi1}` } })).toBe(3);
});

test('8 · Kirim hasil ke user → /u Ringkasan + label; ubah sesudah terkirim → /u lama tetap', async ({ admin, anon }) => {
  await kirim(admin.api, `/api/hrd/sessions/${ids.sesi1}/kirim-hasil`, { userIds: [ids.user] });
  const u = tautanTerakhir(email('User'), '/u/');
  ids.u = u;
  const p = admin.page;
  await p.goto(u);
  await expect(p.getByRole('heading', { name: 'Ringkasan', exact: true })).toBeVisible();
  await expect(p.getByText('Disusun dengan bantuan AI, ditinjau HRD')).toBeVisible();
  await expect(p.getByText(/ringkasan uji versi 1/)).toBeVisible();
  await potret(p, 'AiUser', p.locator('section').filter({ hasText: 'Disusun dengan bantuan AI' }).first());
  // Ubah sesudah terkirim → baris DISETUJUI baru; /u lama tetap versi 1.
  await kirim(admin.api, `/api/hrd/sessions/${ids.sesi1}/ringkasan-ai`, { aksi: 'SETUJUI', isi: 'Gaya kerja (DISC, PAPI): ringkasan uji versi 2.' });
  await p.goto(u);
  await expect(p.getByText(/ringkasan uji versi 1/)).toBeVisible();
  await expect(p.getByText(/ringkasan uji versi 2/)).toHaveCount(0);
  void anon;
});

test('5 · batas 80% → peringatan admin; 100% → Susun mati', async ({ admin, anon }) => {
  const bulan = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  await prisma.pemakaianAi.create({ data: { fitur: 'RINGKASAN_PSIKOTES', bulan, jenis: 'UJI', biayaSen: 85, penyedia: 'UJI', model: 'akhir-uji', olehId: admin.id } });
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=ai');
  await expect(p.getByText(/sudah lewat 80% dari batas/).first()).toBeVisible();
  await potret(p, 'AiBiaya80');
  await prisma.pemakaianAi.create({ data: { fitur: 'RINGKASAN_PSIKOTES', bulan, jenis: 'UJI', biayaSen: 20, penyedia: 'UJI', model: 'akhir-uji', olehId: admin.id } });
  await p.goto('/hrd/pengaturan?tab=ai');
  await expect(p.getByText(/Batas biaya AI bulan ini sudah habis/).first()).toBeVisible();
  // Tinjau hasil kandidat lain → Susun mati.
  ids.k2 = await lamaran(admin, ids.L, 'Habis');
  const link = await kirimPsikotesEmail(admin, kand(ids.k2, 'Habis', ids.L));
  await kerjakanTes(anon, link, { nama: nama('Habis'), email: email('Habis') });
  await bukaTinjau(p, 'Habis');
  await dlg(p).getByRole('tab', { name: 'Ringkasan untuk user' }).click();
  await expect(dlg(p).getByRole('button', { name: 'Susun ringkasan (AI)' })).toBeDisabled();
  await expect(dlg(p).getByText(/sudah habis/)).toBeVisible();
  await potret(p, 'AiBiayaHabis', dlg(p));
  await ai(admin, { action: 'BATAS', batas: null });
});

test('9 · fitur Mati → tab tidak tampil; /u tanpa ringkasan seperti sekarang', async ({ admin }) => {
  await ai(admin, { action: 'SAKLAR', nyala: false });
  const p = admin.page;
  await bukaTinjau(p, 'Habis');
  await expect(dlg(p).getByRole('tab', { name: 'Ringkasan untuk user' })).toHaveCount(0);
  await p.keyboard.press('Escape');
  // Kirim hasil kandidat "Habis" (tanpa ringkasan) → /u tanpa kartu Ringkasan.
  await kirim(admin.api, `/api/hrd/sessions/${await sesiDari(ids.k2)}/kirim-hasil`, { userIds: [ids.user] });
  const u = tautanTerakhir(email('User'), '/u/');
  await p.goto(u);
  await expect(p.getByText('Disusun dengan bantuan AI, ditinjau HRD')).toHaveCount(0);
  await expect(p.getByRole('heading', { name: 'Ringkasan', exact: true })).toHaveCount(0);
  await ai(admin, { action: 'SAKLAR', nyala: true });
});

test('10 · tingkat 1 di baris: Loloskan ke Psikotes (tanpa pop-up)', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=LOLOS_CV&cari=${encodeURIComponent(nama('Baris'))}`);
  await menu(p, 'Baris');
  await p.getByRole('menu').getByRole('button', { name: /^Loloskan ke Psikotes/ }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  const q = p.getByRole('group', { name: 'Penegasan' });
  await expect(q).toContainText('Loloskan ke Psikotes?');
  await expect(q).toContainText('Tidak bisa dikembalikan ke Lolos CV.');
  await potret(p, 'TingkatBaris', baris(p, 'Baris'));
  await q.getByRole('button', { name: 'Ya, loloskan' }).click();
  await expect.poll(async () => (await tabDari(ids.Baris)).tab).toBe('PSIKOTES');
});

test('11 · tingkat 1 di bilah massal: 3 kandidat', async ({ admin }) => {
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=LOLOS_CV&cari=${encodeURIComponent(`Akhir Uji — Massal`)}`);
  for (const x of ['Massal A', 'Massal B', 'Massal C']) await p.getByRole('checkbox', { name: `Pilih ${nama(x)}` }).check();
  await p.getByRole('button', { name: /^Loloskan ke Psikotes…/ }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  const q = p.getByRole('group', { name: 'Penegasan' });
  await expect(q).toContainText('Loloskan 3 kandidat ke Psikotes?');
  for (const x of ['Massal A', 'Massal B', 'Massal C']) await expect(q).toContainText(nama(x));
  await potret(p, 'TingkatBilah', q);
  await q.getByRole('button', { name: 'Ya, loloskan 3' }).click();
  for (const x of ['Massal A', 'Massal B', 'Massal C']) await expect.poll(async () => (await tabDari(ids[x])).tab, { timeout: 120_000 }).toBe('PSIKOTES');
});

test('13 · tingkat 2: Buat link baru (halaman sesi, centang wajib)', async ({ admin }) => {
  const p = admin.page;
  // Kandidat "Baris" sudah di Psikotes (uji 10) tanpa link → kirim link dulu, lalu halaman sesinya.
  await kirimPsikotesEmail(admin, kand(ids.Baris, 'Baris', ids.L2));
  await p.goto(`/hrd/sessions/${await sesiDari(ids.Baris)}`);
  await p.getByRole('button', { name: 'Buat link baru', exact: true }).first().click();
  const d = dlg(p);
  await expect(d.getByText(/Link lama langsung/)).toBeVisible();
  const ya = d.getByRole('button', { name: 'Ya, buat link baru' });
  await d.locator('textarea').fill('uji penegasan tingkat 2');
  await expect(ya).toBeDisabled();
  await d.getByRole('checkbox').check();
  await expect(ya).toBeEnabled();
  await potret(p, 'TingkatKuat', d);
  await d.getByRole('button', { name: 'Batal' }).click();
});

test('12 · kaki Tinjau hasil → Pindahkan ke Interview (tanpa pop-up)', async ({ admin }) => {
  const p = admin.page;
  await bukaTinjau(p, 'Ringkasan');
  const d = dlg(p);
  await d.getByRole('button', { name: /^Pindahkan ke Interview$/ }).click();
  await expect(p.getByRole('dialog')).toHaveCount(1);
  await expect(d.getByText(`Pindahkan ${nama('Ringkasan')} ke Interview?`)).toBeVisible();
  await potret(p, 'TingkatKaki', d);
  await d.getByRole('button', { name: 'Ya, pindahkan' }).click();
  await expect.poll(async () => (await tabDari(ids.k1)).tab).toBe('INTERVIEW');
});

test('14 · empat tindakan naik ke tingkat 2', async ({ admin }) => {
  const p = admin.page;
  // Nonaktifkan akun (Pengguna) — hanya dibuka, Batal.
  await p.goto('/hrd/pengguna');
  await p.getByRole('row').filter({ hasText: 'uji.hrd2@contoh.test' }).getByRole('button', { name: /Nonaktifkan/ }).click();
  await expect(dlg(p).getByRole('button', { name: 'Ya, nonaktifkan' })).toBeDisabled();
  await potret(p, 'Kuat-Nonaktif', dlg(p));
  await dlg(p).getByRole('button', { name: 'Batal' }).click();
  // Hapus dokumen (Pengaturan lowongan → Dokumen) — hanya dibuka, Batal.
  await p.goto('/hrd/pengaturan-lowongan?tab=dokumen');
  await p.getByRole('button', { name: /^Tindakan lain/ }).first().click().catch(() => undefined);
  const hapusDok = p.getByRole('button', { name: /^Hapus dokumen$/ }).first();
  if (await hapusDok.isVisible().catch(() => false)) {
    await hapusDok.click();
    await expect(dlg(p).getByRole('button', { name: 'Ya, hapus dokumen' })).toBeDisabled();
    await potret(p, 'Kuat-HapusDokumen', dlg(p));
    await dlg(p).getByRole('button', { name: 'Batal' }).click();
  } else test.info().annotations.push({ type: 'catatan', description: 'Tombol Hapus dokumen tidak ditemukan dari daftar — lihat laporan' });
  // Kirim hasil ke user > 20 email: 21 user lowongan → tingkat 2.
  for (let i = 1; i <= 21; i++) await aksiLowongan(admin.api, ids.L, { action: 'USER_TAMBAH', nama: nama(`User ${i}`), email: email(`User${i}`), terimaPsikotes: true });
  await bukaTinjau(p, 'Habis');
  await dlg(p).getByRole('button', { name: 'Kirim hasil ke user' }).click();
  const panel = dlg(p);
  for (const cb of await panel.getByRole('checkbox').all()) if (!(await cb.isChecked()) && (await cb.isEnabled())) await cb.check().catch(() => undefined);
  await panel.getByRole('button', { name: /^Kirim ke \d+ user$/ }).click();
  await expect(dlg(p).getByRole('button', { name: /^Ya, kirim ke \d+ user$/ })).toBeDisabled();
  await potret(p, 'Kuat-KirimHasil21', dlg(p));
  await dlg(p).getByRole('button', { name: 'Batal' }).click();
  // Cabut keputusan (halaman sesi): panelnya hanya bisa diubah selama tab Psikotes/Tes teknis,
  // atau untuk sesi tanpa lamaran. Sesi uji "Habis" dilepas dari lamarannya (data uji), lalu
  // diberi keputusan Cadangan supaya tombol Cabut tampil.
  const sesiHabis = await sesiDari(ids.k2);
  await prisma.application.update({ where: { id: ids.k2 }, data: { testSessionId: null } });
  await prisma.testSession.update({ where: { id: sesiHabis }, data: { applicationId: null, hiringDecision: 'RESERVE', decidedAt: new Date() } });
  await p.goto(`/hrd/sessions/${sesiHabis}`);
  await p.getByRole('button', { name: 'Cabut', exact: true }).click();
  await expect(dlg(p).getByRole('button', { name: 'Ya, cabut keputusan' })).toBeDisabled();
  await dlg(p).getByRole('checkbox').check();
  await expect(dlg(p).getByRole('button', { name: 'Ya, cabut keputusan' })).toBeEnabled();
  await potret(p, 'Kuat-Cabut', dlg(p));
  await dlg(p).getByRole('button', { name: 'Batal' }).click();
});

test('15 · jalur Inbox → Bergabung: tanpa pop-up tingkat 1', async ({ admin, anon }) => {
  const p = admin.page;
  const dialogTanya: string[] = [];
  const catat = async () => {
    for (const d of await p.getByRole('dialog').all()) {
      const t = (await d.textContent()) ?? '';
      if (/^\s*(Loloskan|Pindahkan|Kirim email|Tandai)[^?]*\?/.test(t)) dialogTanya.push(t.slice(0, 60));
    }
  };
  const id = await lamaran(admin, ids.L, 'Jalur', false);
  // Lolos CV (jendela isian, tingkat 0).
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('Jalur'))}`);
  await baris(p, 'Jalur').getByRole('button', { name: /Lolos CV/ }).first().click();
  await dlg(p).getByRole('button', { name: /^Pindahkan|^Simpan/ }).last().click();
  await expect.poll(async () => (await tabDari(id)).tab).toBe('PSIKOTES');
  // Kirim link tes (email) — tingkat 1 di kaki jendela kirim.
  await p.goto(`/hrd/lamaran?tab=PSIKOTES&cari=${encodeURIComponent(nama('Jalur'))}`);
  await baris(p, 'Jalur').getByRole('button', { name: /Kirim link/ }).first().click();
  await dlg(p).getByRole('button', { name: /^Kirim email ke 1 kandidat$/ }).click();
  await catat();
  await expect(dlg(p).getByText('Kirim email ke 1 kandidat sekarang?')).toBeVisible();
  await potret(p, 'TingkatKirimKaki', dlg(p));
  await dlg(p).getByRole('button', { name: 'Ya, kirim' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0, { timeout: 60_000 }).catch(() => p.keyboard.press('Escape'));
  const link = tautanTerakhir(email('Jalur'), '/t/');
  await kerjakanTes(anon, link, { nama: nama('Jalur'), email: email('Jalur') });
  // Tinjau hasil → Interview (kaki).
  await bukaTinjau(p, 'Jalur');
  await dlg(p).getByRole('button', { name: /^Pindahkan ke Interview$/ }).click();
  await catat();
  await dlg(p).getByRole('button', { name: 'Ya, pindahkan' }).click();
  await expect.poll(async () => (await tabDari(id)).tab).toBe('INTERVIEW');
  // Jadwal lalu dimundurkan (penilaian mulai), Offering lewat kaki Tinjau hasil.
  const sid = await sesiDari(id);
  await aksiSesi(admin.api, sid, { action: 'SCHEDULE_INTERVIEW', interviewAt: new Date(Date.now() + 86400_000).toISOString(), interviewMinutes: 60, kabar: 'SIMPAN' }).catch(() => undefined);
  await prisma.testSession.update({ where: { id: sid }, data: { interviewAt: new Date(Date.now() - 3 * 3600_000), interviewMinutes: 60 } });
  await bukaTinjau(p, 'Jalur', 'INTERVIEW');
  await dlg(p).getByRole('button', { name: /^Pindahkan ke Offering$/ }).click();
  await catat();
  await expect(dlg(p).getByText(`Pindahkan ${nama('Jalur')} ke Offering?`)).toBeVisible();
  await dlg(p).getByRole('button', { name: 'Ya, pindahkan' }).click();
  await expect.poll(async () => (await tabDari(id)).tab).toBe('OFFERING');
  // Halaman sesi: penawaran diterima (0) lalu Masuk kerja (1, di panel).
  await aksiSesi(admin.api, sid, { action: 'OFFER', status: 'ACCEPTED' });
  await p.goto(`/hrd/sessions/${sid}`);
  await p.locator('#status-masuk').selectOption('JOINED');
  await p.locator('#tanggal-masuk').fill(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date()));
  await p.getByRole('button', { name: 'Simpan', exact: true }).last().click();
  await catat();
  await expect(p.getByRole('group', { name: 'Penegasan' })).toContainText('Catat kandidat sudah bergabung?');
  await potret(p, 'TingkatPanelMasuk', p.getByRole('group', { name: 'Penegasan' }));
  await p.getByRole('group', { name: 'Penegasan' }).getByRole('button', { name: 'Ya, catat' }).click();
  await expect.poll(async () => (await tabDari(id)).tab).toBe('BERGABUNG');
  expect(dialogTanya, 'pop-up tingkat 1 di jalur').toEqual([]);
});

test('16 · penegasan putaran 1–4 tetap jalan: Cabut daftar hitam (inline)', async ({ admin }) => {
  await kirim(admin.api, '/api/hrd/daftar-hitam', { action: 'TAMBAH', nama: nama('DH'), email: email('DH'), alasan: 'KECURANGAN', catatan: '', berlaku: '1T' });
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=daftar-hitam');
  const b = p.getByRole('row').filter({ hasText: nama('DH') });
  await b.getByRole('button', { name: 'Cabut' }).click();
  await b.getByRole('button', { name: /Ya, cabut/ }).click();
  await expect.poll(async () => (await prisma.daftarHitam.findFirst({ where: { nama: nama('DH') }, select: { dicabutPada: true } }))?.dicabutPada).not.toBeNull();
});

test('konsol bersih', async () => {
  writeFileSync(join(DIR, 'konsol.json'), JSON.stringify(GALAT, null, 2));
  expect(GALAT.filter((g) => !/favicon|DevTools|Download the React/.test(g))).toEqual([]);
});
