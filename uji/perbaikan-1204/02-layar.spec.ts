/**
 * Uji tangan 3–14 (perbaikan uji Preview, 4 Desember 2026) — ke dev:staging, surat DITAHAN.
 * Data baru "Perbaikan Uji —" (perbaikan.uji.*@contoh.test); "Preview Cek —" hanya DIBACA.
 * Potret: POTRET_AWALAN=sesudah (bawaan). Layar baca-saja juga dipotret dari Preview
 * (kode lama) dengan POTRET_AWALAN=sebelum SEBELUM=1 — bagian yang menulis dilewati di sana.
 */
import { join } from 'node:path';
import { appendFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { test, expect, prisma, kirim, aksiLamaran, aksiLowongan, aksiSesi, isiProfil, kerjakanTes, sesiDari, nomorHpUji, pustakaContoh, type Hrd } from '../bantu/uji';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const GAMBAR = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'gambar');
const CATAT = join(__dirname, '..', '..', '..', 'perbaikan-uji-2026-12-04', 'u3-u14.txt');
const AW = 'Perbaikan Uji —';
const AWALAN = process.env.POTRET_AWALAN ?? 'sesudah';
const SEBELUM = process.env.SEBELUM === '1';
const catat = (s: string) => appendFileSync(CATAT, `${AWALAN} · ${s}\n`);

async function potret(p: Page, nama: string, lebar: readonly number[] = [1440, 1366], sasaran?: Locator) {
  for (const w of lebar) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(500);
    const berkas = join(GAMBAR, `${AWALAN}-${nama}-${w}.png`);
    if (sasaran) await sasaran.screenshot({ path: berkas });
    else await p.screenshot({ path: berkas, fullPage: true });
  }
}

async function lamaran(admin: Hrd, positionId: string, label: string, phone = nomorHpUji()) {
  const email = `perbaikan.uji.${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${Date.now()}@contoh.test`;
  const nama = `${AW} ${label}`;
  const l = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: nama, applicantEmail: email, phone, positionId, tahap: 'BELUM_SCREENING', paksa: true,
  });
  return { id: l.id, nama, email, positionId };
}

async function lowongan(admin: Hrd, posisi: string, tes: string[], prescreening = false) {
  const ada = await prisma.position.findFirst({ where: { posisi }, select: { id: true } });
  if (ada) return ada.id;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
  await aksiLowongan(admin.api, r.posisi.id, { action: 'PAKET', testCodes: tes });
  if (prescreening) {
    const p = await pustakaContoh();
    await aksiLowongan(admin.api, r.posisi.id, { action: 'SCREENING', naskahId: null, formIds: [], ujianIds: [], prescreeningIds: [p.prescreening], modePrescreening: 'WHATSAPP' });
    await kirim(admin.api, '/api/hrd/kiriman', { action: 'TEMPLATE', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', positionId: r.posisi.id, isi: 'Halo {{nama}}, lamaran {{posisi}}:\n{{pertanyaan}}' });
  }
  return r.posisi.id;
}

async function baris(p: Page, tab: string, nama: string) {
  await p.goto(`/hrd/lamaran?tab=${tab}&cari=${encodeURIComponent(nama)}`);
  return p.getByRole('row').filter({ hasText: nama }).first();
}

test('3–14. layar perbaikan', async ({ admin, hrd1, anon }) => {
  test.setTimeout(30 * 60_000);
  const a = admin.page;
  const h = hrd1.page;

  // (4) tata letak Surat internal = template lain; 1600 = kisi dua kolom.
  await a.goto('/hrd/template-pesan?tab=surat-internal&surat=jadwal');
  await potret(a, 'u4-surat-internal', [1600, 1440, 1366]);
  await a.goto('/hrd/template-pesan?tab=psikotes');
  await potret(a, 'u4-pembanding-psikotes', [1600]);
  catat('(4) Surat internal & Undangan psikotes dipotret 1600/1440/1366');

  // (7) chip Dicabut / Kedaluwarsa.
  await a.goto('/hrd/pengaturan?tab=daftar-hitam');
  for (const chip of ['Dicabut', 'Kedaluwarsa']) {
    await a.getByRole('button', { name: new RegExp(`^${chip} ·`) }).click();
    const kolom = await a.locator('thead th').allInnerTexts();
    catat(`(7) chip ${chip}: kepala kolom = ${kolom.join(' | ')}`);
    await potret(a, `u7-chip-${chip.toLowerCase()}`, [1440]);
  }

  // (8) lencana Admin (HRD biasa).
  await h.goto('/hrd/template-pesan?tab=psikotes');
  await potret(h, 'u8-lencana-admin', [1440, 1366], h.locator('nav[aria-label="Jenis pesan"]'));
  catat('(8) navigasi Template pesan HRD biasa dipotret');

  // (13) "Lihat semua jadwal →".
  await a.goto('/hrd');
  const lihat = a.getByRole('link', { name: 'Lihat semua jadwal →' });
  if (await lihat.count()) {
    await lihat.click();
    await a.waitForURL(/jadwal-interview/);
    catat(`(13) Lihat semua jadwal → ${new URL(a.url()).pathname}${new URL(a.url()).search}`);
    await potret(a, 'u13-jadwal-hari-ini', [1440]);
  } else catat('(13) bagian "Interview hari ini" tidak tampil hari ini');

  // (14) saklar AI.
  await a.goto('/hrd/pengaturan?tab=ai');
  await potret(a, 'u14-saklar-ai', [1440], a.locator('section').first());
  catat('(14) Pengaturan → AI dipotret');

  // (9) tab Pengaturan.
  await a.goto('/hrd/pengaturan?tab=daftar-hitam');
  catat(`(9) tab Pengaturan: ${(await a.locator('[role=tab], nav a').allInnerTexts()).filter((t) => /hitam|blacklist/i.test(t)).join(' | ')}`);
  await potret(a, 'u9-pengaturan-tab', [1440]);

  // (10a) HRD biasa: tab Blacklist tidak ada.
  await h.goto('/hrd/pengaturan');
  const tabHrd = (await h.locator('body').innerText()).match(/Blacklist|Daftar hitam/g) ?? [];
  catat(`(10) HRD biasa di Pengaturan: kata Blacklist/Daftar hitam muncul ${tabHrd.length}×`);

  if (SEBELUM) return; // Preview (kode lama): bagian di bawah menulis data — tidak dijalankan.

  // ================= Bagian yang MENULIS (localhost saja) =================
  const posSemua = await lowongan(admin, `${AW} Semua Tes`, ['PAPI']);
  const posPre = await lowongan(admin, `${AW} Prescreening`, ['PAPI'], true);

  // (9) kapsul BLACKLIST: entri manual (admin) + lamaran ber-nomor sama di Inbox.
  const nomorCocok = `08997777${String(Date.now()).slice(-4)}`;
  await kirim(admin.api, '/api/hrd/daftar-hitam', { action: 'TAMBAH', nama: `${AW} Cocok`, nomor: nomorCocok, alasan: 'KECURANGAN', berlaku: '6B' });
  const cocok = await lamaran(admin, posSemua, 'Cocok HP', nomorCocok);
  const bCocok = await baris(a, 'BELUM_SCREENING', cocok.nama);
  await expect(bCocok.locator('[data-blacklist-kapital]')).toHaveText('BLACKLIST');
  catat(`(9) kapsul baris: "${await bCocok.locator('[data-blacklist-kapital]').locator('..').innerText()}"`);
  await potret(a, 'u9-kapsul-baris', [1440, 1366], bCocok);
  await bCocok.getByRole('button', { name: 'Lolos CV', exact: true }).click();
  const kuning = a.locator('[data-belum-dicek]');
  await expect(kuning).toBeVisible();
  catat(`(9) kotak kuning Lolos CV: "${(await kuning.innerText()).replace(/\s+/g, ' ')}"`);
  await potret(a, 'u9-kotak-kuning', [1440], kuning);
  await a.keyboard.press('Escape');

  // (12) "Sudah dicek" → Detail kandidat "✓ Dicek …".
  const bCocok2 = await baris(a, 'BELUM_SCREENING', cocok.nama);
  await bCocok2.getByRole('button', { name: 'Sudah dicek' }).click();
  await a.waitForTimeout(1500);
  const bCocok3 = await baris(a, 'BELUM_SCREENING', cocok.nama);
  await a.setViewportSize({ width: 1440, height: 900 });
  await bCocok3.getByRole('button', { name: /^Tindakan lain untuk/ }).click();
  await a.getByRole('button', { name: 'Detail kandidat' }).click();
  const dicek = a.locator('[data-sudah-dicek]');
  await expect(dicek).toBeVisible({ timeout: 30_000 });
  catat(`(12) Detail kandidat: "${await dicek.innerText()}"; baris tabel memuat "Dicek …"? ${(await bCocok3.innerText()).includes('✓ Dicek')}`);
  await potret(a, 'u12-detail-dicek', [1440], dicek.locator('xpath=ancestor::section[1]'));
  await a.keyboard.press('Escape');

  // (10b) HRD biasa: menu ⋯ "Masukkan ke blacklist" → simpan berhasil.
  const tambahH = await lamaran(admin, posSemua, 'HRD Tambah');
  const bH = await baris(h, 'BELUM_SCREENING', tambahH.nama);
  await h.setViewportSize({ width: 1440, height: 900 });
  await bH.getByRole('button', { name: /^Tindakan lain untuk/ }).click();
  await h.waitForTimeout(500);
  await h.screenshot({ path: join(GAMBAR, `${AWALAN}-u10-menu-hrd-biasa-1440.png`) });
  await h.getByRole('button', { name: 'Masukkan ke blacklist' }).click();
  await expect(h.getByRole('dialog').getByText('Masukkan ke blacklist').first()).toBeVisible();
  await potret(h, 'u10-jendela-blacklist', [1440], h.getByRole('dialog'));
  await h.getByRole('dialog').getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(h.getByRole('dialog')).toHaveCount(0, { timeout: 30_000 });
  await expect.poll(async () => prisma.daftarHitam.count({ where: { nama: tambahH.nama } }), { timeout: 30_000 }).toBeGreaterThan(0);
  const dibuat = await prisma.daftarHitam.findFirst({ where: { nama: tambahH.nama }, orderBy: { createdAt: 'desc' }, select: { dibuatOlehId: true } });
  catat(`(10) HRD biasa menambah lewat ⋯: tersimpan, dibuat oleh HRD biasa? ${dibuat?.dibuatOlehId === hrd1.id}`);

  // (10c) HRD biasa: Tidak lolos satu kandidat — centang tersedia; jalankan lewat route yang sama dengan jendela.
  const tolakH = await lamaran(admin, posSemua, 'HRD Tolak');
  const bT = await baris(h, 'BELUM_SCREENING', tolakH.nama);
  await bT.getByRole('button', { name: /^Tindakan lain untuk/ }).click();
  await h.getByRole('button', { name: 'Tidak lolos' }).click();
  const dlg = h.getByRole('dialog');
  catat(`(10) jendela Tidak lolos HRD biasa terbuka: ${await dlg.count()}`);
  await h.keyboard.press('Escape');
  await aksiLamaran(hrd1.api, tolakH.id, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', note: 'uji perbaikan', positionId: posSemua });
  const isian = await (await hrd1.api.get(`/api/hrd/daftar-hitam?lamaran=${tolakH.id}`)).json();
  const r = await hrd1.api.post('/api/hrd/daftar-hitam', { data: { action: 'TAMBAH', ...isian.isian, alasan: 'KECURANGAN', berlaku: '6B', lamaranId: tolakH.id } });
  catat(`(10) HRD biasa Tidak lolos + blacklist (route TAMBAH ber-lamaranId): ${r.status()}`);
  // (10d) 403 untuk tambah manual / ubah / cabut.
  const entri = await prisma.daftarHitam.findFirstOrThrow({ where: { nama: `${AW} Cocok` }, select: { id: true } });
  const s1 = (await hrd1.api.post('/api/hrd/daftar-hitam', { data: { action: 'TAMBAH', nama: `${AW} Manual`, nomor: nomorHpUji(), alasan: 'KECURANGAN', berlaku: '6B' } })).status();
  const s2 = (await hrd1.api.post('/api/hrd/daftar-hitam', { data: { action: 'UBAH', id: entri.id, nama: `${AW} Cocok`, nomor: nomorCocok, alasan: 'KECURANGAN', berlaku: '6B' } })).status();
  const s3 = (await hrd1.api.post('/api/hrd/daftar-hitam', { data: { action: 'CABUT', id: entri.id } })).status();
  catat(`(10) HRD biasa: tambah manual ${s1} · ubah ${s2} · cabut ${s3} (harus 403)`);
  expect([s1, s2, s3]).toEqual([403, 403, 403]);

  // (11) bilah massal tanpa nama: dua kandidat di Lolos CV (lowongan ber-prescreening).
  const m1 = await lamaran(admin, posPre, 'Massal 1');
  const m2 = await lamaran(admin, posPre, 'Massal 2');
  for (const m of [m1, m2]) await aksiLamaran(admin.api, m.id, { action: 'LOLOS_CV', positionId: posPre });
  await a.goto(`/hrd/lamaran?tab=LOLOS_CV&cari=${encodeURIComponent(`${AW} Massal`)}`);
  for (const m of [m1, m2]) await a.locator(`[id="lamaran-${m.id}"]`).getByRole('checkbox').first().check();
  await a.getByRole('button', { name: 'Loloskan ke Psikotes' }).first().click();
  const tanya = a.getByText(/kandidat ke Psikotes\?/).first();
  await expect(tanya).toBeVisible();
  const bilah = tanya.locator('xpath=ancestor::*[.//button[starts-with(normalize-space(.), "Ya,")]][1]');
  const teks = (await bilah.innerText()).replace(/\s+/g, ' ');
  catat(`(11) bilah: "${teks}" — memuat nama? ${teks.includes(m1.nama) || teks.includes(m2.nama)}`);
  await potret(a, 'u11-bilah-massal', [1440, 1366], bilah);
  await bilah.getByRole('button', { name: 'Batal' }).click();

});
