/** Bagian B — Lolos CV (prescreening). Surat DITAHAN; kandidat menjawab di peramban ponsel. */
import { test, expect, aksiLamaran, tabDari, tautanTerakhir, suratUntuk, type KandidatUji } from '../bantu/uji';
import { kosongkanJatahUji } from './_kasus';
import { bukaLamaran } from '../f1f2/bantu';
import { rebuildScreeningLink } from '../../src/lib/screening-token';
import { cek, coba, foto, kandidatBaru, prisma, siapkanLowongan, simpanData, bacaData, kirim, type DataE2E } from './_e2e';
import { jawabTautan, kirimPrescreening, tidakLolos } from './_kandidat';
import { TEMPLATE } from '../f1f2/bantu';

const B = 'B. Lolos CV';
let d: DataE2E;
const K: Record<string, KandidatUji> = {};
test.beforeEach(kosongkanJatahUji);

test.beforeAll(() => {
  d = bacaData();
  Object.assign(K, d.kandidat);
});

test('B0. siapkan kandidat', async ({ admin }) => {
  d = await siapkanLowongan(admin);
  const daftar: [string, keyof DataE2E][] = [
    ['B1l3', 'L3'], ['B1l4', 'L4'],
    ['B2e1', 'L1'], ['B2e2', 'L1'], ['B2wa', 'L1'], ['B3', 'L1'], ['B4', 'L1'], ['B6c', 'L1'], ['B6t', 'L1'],
    ['B5p', 'L2'], ['B5c', 'L2'], ['B5t', 'L2'], ['B5mixWa', 'L2'], ['B5mixApp', 'L1'],
  ];
  for (const [lbl, L] of daftar) {
    const lw = d[L] as DataE2E['L1'];
    K[lbl] = await kandidatBaru(admin, lw!, lbl);
    d.kandidat[lbl] = K[lbl];
    await aksiLamaran(admin.api, K[lbl].id, { action: 'LOLOS_CV', positionId: lw!.id });
  }
  simpanData(d);
  cek(B, 'B0 Persiapan', `${daftar.length} kandidat Lolos CV`, 'semua dipindahkan', daftar.length, true);
});

test('B1. Lowongan tanpa prescreening: langsung ke Psikotes / Interview', async () => {
  const t3 = (await tabDari(K.B1l3.id)).tab;
  cek(B, 'B1 Tanpa prescreening', 'L3 (tes teknis saja) sesudah Lolos CV', 'tab Psikotes & Tes teknis', t3, t3 === 'PSIKOTES');
  const t4 = (await tabDari(K.B1l4.id)).tab;
  cek(B, 'B1 Tanpa prescreening', 'L4 (tanpa tes) sesudah Lolos CV', 'tab Interview', t4, t4 === 'INTERVIEW');
});

test('B2. Prescreening form: Email & WhatsApp, kandidat mengisi, Tinjau, Pindahkan ke Psikotes', async ({ admin, browser }) => {
  // Email satuan + massal (dua permintaan, seperti jendela kirim).
  for (const k of [K.B2e1, K.B2e2]) {
    const r = await kirimPrescreening(admin, k, 'EMAIL');
    cek(B, 'B2 Prescreening form', `kirim Email (${k === K.B2e1 ? 'satuan' : 'massal ke-2'})`, 'terkirim (ditahan), tautan /s/ di surat', { status: r.status, surat: suratUntuk(k.email).length }, r.status === 200 && suratUntuk(k.email).length > 0);
  }
  // WhatsApp: antrean → "Siapkan pesan" → tautan di teks pesan.
  const w = await kirimPrescreening(admin, K.B2wa, 'WHATSAPP');
  const kirimanId = (w.json.wa as { kirimanId?: string } | undefined)?.kirimanId;
  const t = kirimanId ? await coba(admin.api, '/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId }) : null;
  const tautanWa = /https?:\/\/[^\s)>"]+\/s\/[^\s)>"]+/.exec(String(t?.json.teks ?? ''))?.[0] ?? null;
  cek(B, 'B2 Prescreening form', 'kirim WhatsApp', 'masuk antrean; pesan memuat tautan /s/', { status: w.status, tautan: Boolean(tautanWa) }, w.status === 200 && Boolean(tautanWa));
  if (kirimanId) await coba(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId });

  // Kandidat membuka & mengisi (ponsel).
  await jawabTautan(browser, tautanTerakhir(K.B2e1.email, '/s/'));
  if (tautanWa) await jawabTautan(browser, tautanWa);
  const t1 = await tabDari(K.B2e1.id);
  cek(B, 'B2 Prescreening form', 'kandidat mengisi (Email)', 'keadaan Perlu ditinjau', t1.keadaan, t1.tab === 'LOLOS_CV' && /TINJAU|PERLU/.test(t1.keadaan));

  // Tinjau hasil (jendela Tinjau jawaban) lalu Pindahkan ke Psikotes.
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  await bukaLamaran(page, 'LOLOS_CV', d.L1!.id);
  const baris = page.getByRole('row').filter({ hasText: K.B2e1.nama });
  await baris.getByRole('button', { name: /Tinjau/ }).first().click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toBeVisible();
  await expect(dlg).not.toContainText('Membaca jawabannya', { timeout: 30_000 });
  const bukti = await foto(page, 'B2-tinjau-jawaban');
  cek(B, 'B2 Prescreening form', 'Tinjau hasil', 'jendela memuat jawaban kandidat', (await dlg.innerText()).slice(0, 80), (await dlg.innerText()).includes('Jawaban uji') || (await dlg.innerText()).includes('UJI-OTOMATIS'), bukti);
  await page.keyboard.press('Escape');
  for (const k of [K.B2e1, K.B2wa]) {
    const p = await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
    cek(B, 'B2 Prescreening form', `Pindahkan ke Psikotes (${k === K.B2e1 ? 'Email' : 'WhatsApp'})`, 'tab Psikotes', { status: p.status, tab: p.json.tab }, p.status === 200 && p.json.tab === 'PSIKOTES');
  }
});

test('B3. Belum menjawab: Pindahkan ditolak beserta alasan; massal melewatinya', async ({ admin }) => {
  await kirimPrescreening(admin, K.B3, 'EMAIL');
  const p = await coba(admin.api, `/api/hrd/lamaran/${K.B3.id}`, { action: 'PINDAH_PSIKOTES' });
  cek(B, 'B3 Belum menjawab', 'Pindahkan ke Psikotes', 'ditolak 409 beserta sebab', { status: p.status, sebab: p.json.message }, p.status === 409 && Boolean(p.json.message));
  // Massal = satu permintaan per kandidat; yang 409 dicatat "dilewati" (B2e2 belum menjawab juga).
  const hasil = [];
  for (const k of [K.B3, K.B2e2]) hasil.push((await coba(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' })).status);
  cek(B, 'B3 Belum menjawab', 'massal 2 kandidat belum menjawab', 'keduanya dilewati (409), tab tetap Lolos CV', hasil, hasil.every((s) => s === 409) && (await tabDari(K.B3.id)).tab === 'LOLOS_CV');
});

test('B4. Link kedaluwarsa: Perpanjang link (tanggal + jam), link sama, kandidat bisa mengisi', async ({ admin, browser }) => {
  await kirimPrescreening(admin, K.B4, 'EMAIL');
  const tautan = tautanTerakhir(K.B4.email, '/s/');
  const sub = await prisma.screeningSubmission.findFirstOrThrow({ where: { applicationId: K.B4.id, jenis: 'PRESCREENING' }, orderBy: { createdAt: 'desc' }, select: { id: true, tokenId: true } });
  // Kedaluwarsa dibuat langsung di staging (menunggu 7 hari tidak mungkin).
  await prisma.screeningSubmission.update({ where: { id: sub.id }, data: { expiresAt: new Date(Date.now() - 3600_000) } });
  const t0 = await tabDari(K.B4.id);
  cek(B, 'B4 Kedaluwarsa', 'keadaan sesudah lewat masa berlaku', 'Kedaluwarsa', t0.keadaan, /KEDALUWARSA/.test(t0.keadaan));
  const besok = new Date(Date.now() + 7 * 3600_000 + 2 * 86_400_000).toISOString().slice(0, 10);
  const r = await coba(admin.api, `/api/hrd/screening/tautan/${sub.id}`, { action: 'PERPANJANG', tanggal: besok, jam: '17:00', alasan: 'Uji E2E' });
  const linkSama = rebuildScreeningLink(sub.tokenId!) === tautan;
  const linkBalasan = String(r.json.link ?? r.json.tautan ?? '');
  cek(B, 'B4 Kedaluwarsa', 'Perpanjang link tanggal + jam', 'berhasil, link yang sama dikembalikan untuk disalin', { status: r.status, balasanSamaDenganSurat: linkBalasan === tautan, token: linkSama ? 'sama' : 'dibangun ulang server' }, r.status === 200 && linkBalasan === tautan);
  await jawabTautan(browser, tautan);
  const t1 = await tabDari(K.B4.id);
  cek(B, 'B4 Kedaluwarsa', 'kandidat mengisi lagi dengan link yang sama', 'jawaban masuk (Perlu ditinjau)', t1.keadaan, /TINJAU|PERLU/.test(t1.keadaan));
  // Tombol Salin di layar: jendela Perpanjang link pada baris kandidat.
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  cek(B, 'B4 Kedaluwarsa', 'tombol Salin', 'balasan route membawa link untuk tombol Salin', linkBalasan ? 'ada link' : 'tanpa link', Boolean(linkBalasan));
});

test('B5. Prescreening template WA: Pindahkan / Cadangkan / Tidak lolos dari baris; massal campur mode', async ({ admin }) => {
  // Kandidat B5 dibuat di sini supaya kasus ini bisa diulang sendiri (-g B5).
  for (const [lbl, L] of [['B5p', d.L2!], ['B5c', d.L2!], ['B5t', d.L2!], ['B5mixWa', d.L2!], ['B5mixApp', d.L1!]] as const) {
    K[lbl] = await kandidatBaru(admin, L, lbl);
    await aksiLamaran(admin.api, K[lbl].id, { action: 'LOLOS_CV', positionId: L.id });
  }
  const isi = TEMPLATE('L2 WA+Psikotes');
  for (const k of [K.B5p, K.B5c, K.B5t, K.B5mixWa]) {
    const r = await kirim<{ wa: { kirimanId: string } }>(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING_WA', lamaranId: k.id, saluran: 'WHATSAPP', isi });
    await kirim(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: r.wa.kirimanId });
  }
  const p = await coba(admin.api, `/api/hrd/lamaran/${K.B5p.id}`, { action: 'PINDAH_PSIKOTES' });
  cek(B, 'B5 Prescreening WA', 'Pindahkan ke Psikotes (tanpa Tinjau hasil)', 'tab Psikotes', { status: p.status, tab: p.json.tab }, p.status === 200 && p.json.tab === 'PSIKOTES');
  const c = await coba(admin.api, `/api/hrd/lamaran/${K.B5c.id}`, { action: 'CADANGAN', alasan: 'Uji E2E' });
  cek(B, 'B5 Prescreening WA', 'Cadangkan dari baris', 'tab Cadangan', { status: c.status, tab: (await tabDari(K.B5c.id)).tab }, c.status === 200 && (await tabDari(K.B5c.id)).tab === 'CADANGAN');
  const t = await tidakLolos(admin, K.B5t);
  cek(B, 'B5 Prescreening WA', 'Tidak lolos dari baris', 'tab Tidak lolos', { status: t.status, jalur: t.jalur, tab: (await tabDari(K.B5t.id)).tab }, t.status === 200 && (await tabDari(K.B5t.id)).tab === 'TIDAK_LOLOS');

  // Massal mencampur mode WA & form: jendela kirim prescreening menolak dengan nama-namanya.
  const page = admin.page;
  await page.setViewportSize({ width: 1440, height: 900 });
  // 100 baris per halaman (?ukuran=100): dua kandidat dari dua lowongan belum tentu di halaman 1.
  await page.goto('/hrd/lamaran?tab=LOLOS_CV&ukuran=100');
  for (const k of [K.B5mixWa, K.B5mixApp]) {
    const cb = page.getByRole('checkbox', { name: `Pilih ${k.nama}` });
    if (await cb.count()) await cb.check();
  }
  await page.getByRole('button', { name: 'Kirim prescreening…' }).click();
  const teks = await page.locator('body').innerText();
  const bukti = await foto(page, 'B5-massal-campur-mode');
  const ditolak = /mencampur dua cara prescreening/.test(teks) && teks.includes(K.B5mixWa.nama) && teks.includes(K.B5mixApp.nama);
  cek(B, 'B5 Prescreening WA', 'massal mencampur WA & form', 'ditolak, menyebut nama per cara', ditolak ? 'ditolak + nama' : teks.slice(0, 120), ditolak, bukti);
});

test('B6. Kandidat yang sudah menjawab: Cadangkan dan Tidak lolos', async ({ admin, browser }) => {
  for (const k of [K.B6c, K.B6t]) {
    await kirimPrescreening(admin, k, 'EMAIL');
    await jawabTautan(browser, tautanTerakhir(k.email, '/s/'));
  }
  const c = await coba(admin.api, `/api/hrd/lamaran/${K.B6c.id}`, { action: 'CADANGAN', alasan: 'Uji E2E sesudah menjawab' });
  cek(B, 'B6 Sudah menjawab', 'Cadangkan', 'tab Cadangan', { status: c.status, tab: (await tabDari(K.B6c.id)).tab }, c.status === 200 && (await tabDari(K.B6c.id)).tab === 'CADANGAN');
  const t = await tidakLolos(admin, K.B6t, 'EMAIL');
  cek(B, 'B6 Sudah menjawab', 'Tidak lolos (Email)', 'jalur TOLAK_PRESCREENING, tab Tidak lolos, surat ditahan', { status: t.status, jalur: t.jalur, tab: (await tabDari(K.B6t.id)).tab, surat: suratUntuk(K.B6t.email).length }, t.status === 200 && t.jalur === 'TOLAK_PRESCREENING' && (await tabDari(K.B6t.id)).tab === 'TIDAK_LOLOS');
});
