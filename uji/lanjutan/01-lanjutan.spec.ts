/**
 * Uji tangan Ringkasan penerima · Tab Alasan · Surat internal (3 Desember 2026), ke
 * dev:staging (UJI_BASE_URL, surat DITAHAN — dibaca dari uji/hasil/surat-dev-staging.jsonl).
 * Data uji: kandidat "Lanjut Uji —" @contoh.test (lanjut.uji.*) + baris alasan_pilihan &
 * template surat internal + catatannya — dibersihkan `bersihkan.ts`.
 */
import { join } from 'node:path';
import { readFileSync, existsSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, aksiLamaran, lowonganContoh, type Hrd } from '../bantu/uji';
import { blokTautanLama, suratBatalLama, suratJadwalInternalLama } from '../../scripts/_surat-internal-lama';
import { KALIMAT_LEMBAR } from '../../src/lib/surat-internal';

const GAMBAR = join(__dirname, '..', '..', '..', 'lanjutan-2026-12-03', 'gambar');
const LEBAR = [1440, 1366] as const;
const BERKAS_SURAT = join(__dirname, '..', 'hasil', 'surat-dev-staging.jsonl');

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
type Surat = { waktu: string; tujuanAsli: string[]; perihal: string; teks: string };
const surat = (): Surat[] => (existsSync(BERKAS_SURAT) ? readFileSync(BERKAS_SURAT, 'utf8').trim().split('\n').filter(Boolean).map((b) => JSON.parse(b) as Surat) : []);
const suratSejak = (t: string, ke?: string) => surat().filter((s) => s.waktu >= t && (!ke || s.tujuanAsli.includes(ke)));

let kode = '';
const nama = (x: string) => `Lanjut Uji — ${x} ${kode}`;
async function kandidat(admin: Hrd, pos: string, x: string, lolosCv = true) {
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama(x),
    applicantEmail: `lanjut.uji.${x.toLowerCase().replace(/\s+/g, '')}.${kode}@contoh.test`,
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId: pos,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  if (lolosCv) await aksiLamaran(admin.api, r.id, { action: 'LOLOS_CV', positionId: pos });
  return r.id;
}
async function bukaJadwal(p: Page, x: string) {
  await p.goto(`/hrd/lamaran?tab=INTERVIEW&cari=${encodeURIComponent(nama(x))}`);
  await p.getByRole('row').filter({ hasText: nama(x) }).getByRole('button', { name: /^Atur jadwal/ }).first().click();
  const d = dlg(p);
  await d.getByRole('button', { name: /^Besok/ }).first().click();
  await d.getByRole('textbox', { name: 'Lokasi', exact: true }).fill('Kantor Infarm uji');
  return d;
}
const PENILAI = 'undangan kalender ke Contoh User Kurir dan Tim HRD';

test.describe.configure({ mode: 'serial' });

test('1 · kaki jadwal 1 kandidat Email = mockup → Kembali', async ({ admin }) => {
  kode = Date.now().toString(36);
  const E = (await lowonganContoh('E')).id;
  await kandidat(admin, E, 'Satu');
  const p = admin.page;
  const d = await bukaJadwal(p, 'Satu');
  await d.locator('button').last().click();
  const kaki = d.getByRole('status').filter({ hasText: 'Kirim sekarang?' });
  await expect(kaki).toContainText(`Kirim sekarang? Email undangan ke ${nama('Satu')} · ${PENILAI} · salinan HRD.`);
  await expect(kaki).toContainText(/Surat yang sudah terkirim tidak bisa ditarik\. Sisa jatah \d+ per jam\./);
  await expect(d.getByRole('button', { name: 'Ya, kirim' })).toBeEnabled();
  await potret(p, 'RingkasanEmail', d);
  await d.getByRole('button', { name: 'Kembali' }).click();
  await expect(kaki).toHaveCount(0);
  await expect(d.getByRole('button', { name: 'Batal' })).toBeVisible();
  await p.keyboard.press('Escape');
});

test('2 · 5 kandidat · 3 · WhatsApp + penilai · 4 · jatah kurang & Simpan jadwal saja', async ({ admin }) => {
  const E = (await lowonganContoh('E')).id;
  for (let i = 1; i <= 5; i++) await kandidat(admin, E, `Lima${kode}-${i}`);
  const p = admin.page;
  await p.goto(`/hrd/lamaran?tab=INTERVIEW&cari=${encodeURIComponent(`Lima${kode}`)}`);
  await p.getByRole('checkbox', { name: /Pilih semua yang ditampilkan/ }).check();
  await p.getByRole('button', { name: /Atur jadwal & kirim undangan/ }).click();
  const d = dlg(p);
  await d.getByRole('button', { name: /^Besok/ }).first().click();
  await d.getByRole('textbox', { name: 'Lokasi', exact: true }).fill('Kantor Infarm uji');
  await d.locator('button').last().click();
  const kaki = d.getByRole('status').filter({ hasText: 'Kirim sekarang?' });
  await expect(kaki).toContainText(`Kirim sekarang? Email undangan ke 5 kandidat · ${PENILAI} (5 per orang) · salinan HRD.`);
  await expect(kaki).toContainText(/Akan mengirim 15 surat, sisa jatah \d+ per jam\./);
  await potret(p, 'RingkasanLima', d);
  await d.getByRole('button', { name: 'Kembali' }).click();
  await p.keyboard.press('Escape');

  // 3 · WhatsApp.
  const w = await bukaJadwal(p, 'Satu');
  await w.getByRole('radio', { name: /^WhatsApp/ }).click();
  await w.locator('button').last().click();
  const kw = w.getByRole('status').filter({ hasText: 'Kirim sekarang?' });
  await expect(kw).toContainText(`Kirim sekarang? Undangan kalender ke Contoh User Kurir dan Tim HRD · salinan HRD. Pesan untuk ${nama('Satu')} masuk antrean WhatsApp.`);
  await expect(kw).toContainText(/Sisa jatah \d+ per jam\./);
  await potret(p, 'RingkasanWa', w);
  await w.getByRole('button', { name: 'Kembali' }).click();

  // 4 · Jatah kurang: kalimat merah lama, tombol mati.
  await p.route('**/api/hrd/jatah-email', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ sisa: 1 }) }));
  await w.getByRole('radio', { name: /^Email/ }).click();
  await w.locator('button').last().click();
  await expect(w.getByRole('status').filter({ hasText: 'Akan mengirim 3 surat, sisa jatah 1 per jam. Jatahnya tidak cukup.' })).toBeVisible();
  await expect(w.getByRole('button', { name: 'Ya, kirim' })).toBeDisabled();
  await potret(p, 'RingkasanJatahKurang', w);
  await w.getByRole('button', { name: 'Kembali' }).click();
  await p.unroute('**/api/hrd/jatah-email');
  // Simpan jadwal saja: tanpa langkah kedua, langsung tersimpan.
  await w.getByText('Belum dikabari — simpan jadwal saja').click();
  await expect(w.locator('button').last()).toHaveText('Simpan jadwal saja');
  await w.locator('button').last().click();
  await expect(w.getByRole('status').filter({ hasText: 'Kirim sekarang?' })).toHaveCount(0);
  await expect(p.getByRole('dialog')).toHaveCount(0, { timeout: 90_000 });
});

test('5 · Alasan tanpa baris = daftar sekarang · 6 · ubah label · 7 · tambah · 8 · nonaktif · 9 · mundur catatan wajib · 10 · tawaran', async ({ admin }) => {
  expect(await prisma.alasanPilihan.count()).toBe(0);
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tab=alasan');
  for (const t of ['Teknis atau pengalaman belum sesuai kebutuhan', 'Pernah mendaftar dan belum sesuai kebutuhan', 'Berkas tidak lengkap', 'Menerima tawaran kerja lain', 'Lingkup pekerjaan tidak sesuai']) {
    await expect(p.getByRole('cell', { name: t, exact: true }).first()).toBeVisible();
  }
  await potret(p, 'Alasan');
  const C = (await lowonganContoh('C')).id;
  const tl = await kandidat(admin, C, 'Tolak', false);
  // Tidak lolos dengan alasan bawaan (dropdown, server).
  await kirim(admin.api, `/api/hrd/lamaran/${tl}`, { action: 'ABAIKAN', dariTab: 'BELUM_SCREENING', alasanKode: 'BERKAS_TIDAK_LENGKAP', positionId: C, kabar: 'TIDAK' });
  const dipakai = await prisma.application.count({ where: { alasanTidakLolos: 'BERKAS_TIDAK_LENGKAP' } });
  await p.reload();

  // 6 · Ubah label "Berkas tidak lengkap".
  await p.getByRole('row').filter({ hasText: 'Berkas tidak lengkap' }).first().getByRole('button', { name: 'Ubah' }).click();
  const u = dlg(p);
  await expect(u.getByRole('heading', { name: 'Ubah alasan' })).toBeVisible();
  await u.getByLabel('Alasan', { exact: true }).fill('Berkas tidak lengkap atau tidak sesuai syarat');
  await expect(u.getByText(`"Berkas tidak lengkap" → "Berkas tidak lengkap atau tidak sesuai syarat". ${dipakai} lamaran lama ikut tampil dengan label baru.`)).toBeVisible();
  await potret(p, 'UbahAlasan', u);
  await u.getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await expect(p.getByRole('cell', { name: 'Berkas tidak lengkap atau tidak sesuai syarat', exact: true })).toBeVisible();
  // Rincian/Detail & chip & Excel ikut.
  await p.goto(`/hrd/lamaran?tab=TIDAK_LOLOS&cari=${encodeURIComponent(nama('Tolak'))}`);
  await expect(p.getByRole('combobox', { name: 'Alasan' }).or(p.locator('#saring-alasan'))).toBeVisible();
  const opsi = await p.locator('#saring-alasan option').allTextContents();
  expect(opsi.some((o) => o.startsWith('Berkas tidak lengkap'))).toBe(true);
  const xl = await admin.api.get('/api/hrd/laporan/lama-proses?periode=SEMUA&uji=1', { timeout: 120_000 });
  expect(xl.status()).toBe(200);

  // 7 · Tambah alasan baru → bisa dipilih & disaring.
  await p.goto('/hrd/pengaturan?tab=alasan');
  await p.getByRole('button', { name: '+ Tambah alasan' }).first().click();
  const t = dlg(p);
  await expect(t.getByRole('heading', { name: 'Tambah alasan' })).toBeVisible();
  await t.getByLabel('Alasan', { exact: true }).fill('Lanjut Uji — tidak sesuai budaya kerja');
  await t.getByLabel('Label pendek (chip di tab Tidak lolos)').fill('Budaya kerja uji');
  await t.getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByRole('cell', { name: 'Lanjut Uji — tidak sesuai budaya kerja', exact: true })).toBeVisible();
  const baru = await prisma.alasanPilihan.findFirstOrThrow({ where: { label: 'Lanjut Uji — tidak sesuai budaya kerja' } });
  expect(baru.kode).toBe('LANJUT_UJI_TIDAK_SESUAI_BUDAYA_KERJA');
  const tl2 = await kandidat(admin, C, 'Tolak Baru', false);
  await kirim(admin.api, `/api/hrd/lamaran/${tl2}`, { action: 'ABAIKAN', dariTab: 'BELUM_SCREENING', alasanKode: baru.kode, positionId: C, kabar: 'TIDAK' });
  const a2 = await prisma.application.findUniqueOrThrow({ where: { id: tl2 }, select: { alasanTidakLolos: true, alasanTidakLolosKode: true, keluarAlasan: true } });
  expect(a2).toEqual({ alasanTidakLolos: null, alasanTidakLolosKode: baru.kode, keluarAlasan: 'Lanjut Uji — tidak sesuai budaya kerja' });
  await p.goto(`/hrd/lamaran?tab=TIDAK_LOLOS&alasan=${baru.kode}`);
  await expect(p.getByRole('row').filter({ hasText: nama('Tolak Baru') })).toBeVisible();
  await expect(p.locator('#saring-alasan option', { hasText: 'Budaya kerja uji 1' })).toHaveCount(1);
  await potret(p, 'ChipAlasanBaru');

  // 8 · Nonaktifkan → hilang dari pilihan, baris lama tetap; server menolak.
  await p.goto('/hrd/pengaturan?tab=alasan');
  await p.getByRole('row').filter({ hasText: 'Lanjut Uji — tidak sesuai budaya kerja' }).getByRole('button', { name: 'Nonaktifkan' }).click();
  await expect(p.getByRole('row').filter({ hasText: 'Lanjut Uji — tidak sesuai budaya kerja' }).getByText('Nonaktif', { exact: true })).toBeVisible();
  const tl3 = await kandidat(admin, C, 'Tolak Nonaktif', false);
  await ditolak(admin.api, `/api/hrd/lamaran/${tl3}`, { action: 'ABAIKAN', dariTab: 'BELUM_SCREENING', alasanKode: baru.kode, positionId: C, kabar: 'TIDAK' }, [400]);
  await p.goto(`/hrd/lamaran?tab=BELUM_SCREENING&cari=${encodeURIComponent(nama('Tolak Nonaktif'))}`);
  await p.getByRole('row').filter({ hasText: nama('Tolak Nonaktif') }).getByRole('button', { name: /Tindakan lain|⋯|Lainnya/ }).first().click().catch(() => {});
  await p.goto(`/hrd/lamaran?tab=TIDAK_LOLOS&alasan=${baru.kode}`);
  await expect(p.getByRole('row').filter({ hasText: nama('Tolak Baru') })).toBeVisible();

  // 9 · Mundur: catatan wajib (Lainnya), server menolak tanpa catatan.
  const md = await kandidat(admin, C, 'Mundur', false);
  await ditolak(admin.api, `/api/hrd/lamaran/${md}`, { action: 'MUNDUR', dariTab: 'BELUM_SCREENING', alasanKode: 'LAINNYA' }, [400]);
  await kirim(admin.api, `/api/hrd/lamaran/${md}`, { action: 'MUNDUR', dariTab: 'BELUM_SCREENING', alasanKode: 'LAINNYA', alasan: 'pindah kota' });

  // 10 · Menolak tawaran: ubah label saja.
  await p.goto('/hrd/pengaturan?tab=alasan');
  await p.getByRole('row').filter({ hasText: 'Lokasi kerja' }).getByRole('button', { name: 'Ubah' }).click();
  const o = dlg(p);
  await expect(o.getByText('Alasan menolak tawaran')).toBeVisible();
  await expect(o.getByLabel('Label pendek (chip di tab Tidak lolos)')).toHaveCount(0);
  await expect(o.getByText('Catatan wajib diisi')).toHaveCount(0);
  await o.getByLabel('Alasan', { exact: true }).fill('Lokasi kerja terlalu jauh (uji)');
  await o.getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByRole('cell', { name: 'Lokasi kerja terlalu jauh (uji)', exact: true })).toBeVisible();
  await ditolak(admin.api, '/api/hrd/alasan', { action: 'TAMBAH', jenis: 'TOLAK_TAWARAN', isian: { label: 'x', labelPendek: '', catatanWajib: false } }, [400]);
  await expect(p.getByText(/Terakhir diubah Contoh Admin Uji/)).toBeVisible();
  const c = await prisma.catatanPengaturan.findMany({ where: { jenis: 'ALASAN' }, orderBy: { createdAt: 'asc' } });
  console.log('RIWAYAT ALASAN', JSON.stringify(c.map((x) => ({ sasaran: x.sasaran, sebelum: x.sebelum, sesudah: x.sesudah, oleh: x.olehId === admin.id }))));
  expect(c.length).toBe(4);
});

test('11 · HRD biasa: Alasan & Surat internal lihat saja + 403', async ({ hrd1 }) => {
  const p = hrd1.page;
  await p.goto('/hrd/pengaturan?tab=alasan');
  await expect(p.getByRole('button', { name: '+ Tambah alasan' })).toHaveCount(0);
  await expect(p.getByRole('button', { name: 'Ubah' })).toHaveCount(0);
  await expect(p.getByRole('columnheader', { name: 'Tindakan' })).toHaveCount(0);
  await potret(p, 'AlasanHrdBiasa');
  await ditolak(hrd1.api, '/api/hrd/alasan', { action: 'AKTIF', jenis: 'MUNDUR', kode: 'JADWAL', aktif: false }, [403]);
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=batal');
  await expect(p.getByText('Sisipkan:')).toHaveCount(0);
  await ditolak(hrd1.api, '/api/hrd/surat-internal', { jenis: 'PEMBATALAN_INTERVIEW', template: { perihal: 'x {{kandidat}}', isi: '{{rincian}}' } }, [403]);
});

// Putaran 4: tampilan Surat internal berganti penyunting template — langkah 13–14 di sini memakai kotak lama;
// uji penggantinya di uji/putaran4. Langkah 12 (byte demi byte) dikunci cek:surat.
test.skip('12 · surat internal tanpa template = sama persis surat lama · 13 · ubah template jadwal · 14 · penanda wajib · 15 · pembatalan', async ({ admin }) => {
  expect(await prisma.templateKiriman.count({ where: { sasaran: { startsWith: 'SURAT_INTERNAL|' } } })).toBe(0);
  const E = (await lowonganContoh('E')).id;
  const penilai = await prisma.positionUser.findMany({ where: { positionId: E, isActive: true, ikutInterview: true }, select: { id: true, email: true } });
  const jadwalkan = async (x: string, catatan: string | null) => {
    const id = await kandidat(admin, E, x);
    const t0 = new Date().toISOString();
    await kirim(admin.api, `/api/hrd/lamaran/${id}`, {
      action: 'INTERVIEW_LANGSUNG',
      mulai: '2027-02-03T09:00',
      menit: 60,
      jenis: 'OFFLINE',
      lokasi: 'Kantor Infarm uji',
      kabar: 'EMAIL',
      sertakanForm: true,
      userIds: penilai.map((u) => u.id),
      tamu: [],
      ...(catatan ? { catatan } : {}),
    });
    return { id, t0 };
  };
  // 12 · Tanpa template: teks penilai = salinan beku fungsi lama, byte demi byte.
  const j1 = await jadwalkan('Surat Lama', 'Bawa laptop');
  const s1 = suratSejak(j1.t0).filter((s) => s.perihal.startsWith('Jadwal interview:'));
  expect(s1.length).toBeGreaterThanOrEqual(2);
  for (const s of s1) {
    const baris = s.teks.split('\n');
    const pos = baris.find((b) => b.startsWith('Posisi: '))?.slice(8) ?? null;
    const waktu = baris.find((b) => b.startsWith('Hari & waktu: '))!.slice(14);
    const lembar = baris.find((b) => /\/u\//.test(b));
    const dash = baris.find((b) => /\/hrd\/sessions\//.test(b));
    const blok = lembar ? blokTautanLama('LEMBAR', lembar) : dash ? blokTautanLama('HRD', dash) : blokTautanLama('BEBAS', '');
    const lama = suratJadwalInternalLama({
      nama: nama('Surat Lama'),
      posisi: pos,
      waktu,
      menit: 60,
      lokasi: 'Kantor Infarm uji',
      pewawancara: baris.find((b) => b.startsWith('Pewawancara: '))?.slice(13) ?? null,
      catatan: 'Bawa laptop',
      perubahan: false,
      jadwalLama: null,
      keKandidat: true,
      blok,
    });
    expect(s.perihal).toBe(lama.perihal);
    expect(s.teks).toBe(lama.teks);
  }
  console.log('SURAT LAMA COCOK', s1.length, 'penerima');

  // 14 · Hapus penanda wajib → layar menolak, server 400.
  const p = admin.page;
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=jadwal');
  await p.getByRole('button', { name: 'Ubah surat' }).click();
  const isi = p.getByLabel('Isi (sesudah kalimat pembuka)');
  const awal = await isi.inputValue();
  await isi.fill(awal.replace('{{tautan_lembar}}', ''));
  await expect(p.getByText('Penanda {{tautan_lembar}} wajib ada — isinya disusun aplikasi.')).toBeVisible();
  await expect(p.getByRole('button', { name: 'Simpan' })).toBeDisabled();
  await potret(p, 'PenandaHilang', p.locator('section').filter({ hasText: 'Template pesan → Surat internal' }));
  await ditolak(admin.api, '/api/hrd/surat-internal', { jenis: 'JADWAL_INTERNAL', template: { perihalBaru: 'a', perihalBerubah: 'b', pembukaBaru: 'c', pembukaBerubah: 'd', isi: '{{rincian}}' } }, [400]);

  // 13 · Ubah pembuka jadwal baru → surat memakai teks baru; blok Lembar & kalimat keamanan tetap.
  await isi.fill(awal);
  await p.getByLabel('Kalimat pembuka — jadwal baru').fill('Mohon hadir di interview berikut (uji). {{kabar_kandidat}}');
  await p.getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByText('Sisipkan:')).toBeVisible();
  await expect(p.getByText(/Terakhir diubah Contoh Admin Uji/)).toBeVisible();
  await potret(p, 'SuratJadwal', p.locator('section').filter({ hasText: 'Template pesan → Surat internal' }));
  const j2 = await jadwalkan('Surat Baru', null);
  const s2 = suratSejak(j2.t0).filter((s) => s.perihal.startsWith('Jadwal interview:'));
  expect(s2.length).toBeGreaterThanOrEqual(2);
  for (const s of s2) expect(s.teks.startsWith('Mohon hadir di interview berikut (uji). Undangannya sudah dikirim ke kandidat.\n\nKandidat: ')).toBe(true);
  expect(s2.some((s) => s.teks.includes(KALIMAT_LEMBAR))).toBe(true);

  // 15 · Pembatalan: tanpa template = lama; dengan template = teks baru. Kandidat keluar sebelum interview (Cadangkan).
  const c0 = new Date().toISOString();
  await kirim(admin.api, `/api/hrd/lamaran/${j1.id}`, { action: 'CADANGAN', dariTab: 'INTERVIEW', alasan: 'uji pembatalan' });
  const b1 = suratSejak(c0).filter((s) => s.perihal.startsWith('Interview dibatalkan:'));
  expect(b1.length).toBeGreaterThanOrEqual(1);
  for (const s of b1) {
    const baris = s.teks.split('\n');
    const lama = suratBatalLama({
      nama: nama('Surat Lama'),
      posisi: baris.find((b) => b.startsWith('Posisi: '))?.slice(8) ?? null,
      waktu: baris.find((b) => b.startsWith('Jadwal semula: '))!.slice(15),
      lokasi: 'Kantor Infarm uji',
    });
    expect(s.perihal).toBe(lama.perihal);
    expect(s.teks).toBe(lama.teks);
  }
  await kirim(admin.api, '/api/hrd/surat-internal', {
    jenis: 'PEMBATALAN_INTERVIEW',
    template: { perihal: 'Batal (uji): {{kandidat}}', isi: 'Interview ini batal (uji).\n\n{{rincian}}' },
  });
  const c1 = new Date().toISOString();
  await kirim(admin.api, `/api/hrd/lamaran/${j2.id}`, { action: 'CADANGAN', dariTab: 'INTERVIEW', alasan: 'uji pembatalan' });
  const b2 = suratSejak(c1).filter((s) => s.perihal.startsWith('Batal (uji):'));
  expect(b2.length).toBeGreaterThanOrEqual(1);
  expect(b2[0].teks.startsWith('Interview ini batal (uji).\n\nKandidat: ')).toBe(true);
  await p.goto('/hrd/template-pesan?tab=surat-internal&surat=batal');
  await potret(p, 'SuratBatal', p.locator('section').filter({ hasText: 'Template pesan → Surat internal' }));
  const cs = await prisma.catatanPengaturan.findMany({ where: { jenis: 'SURAT_INTERNAL' } });
  expect(cs.map((x) => x.sasaran).sort()).toEqual(['JADWAL_INTERNAL', 'PEMBATALAN_INTERVIEW']);
  expect(cs.every((x) => x.olehId === admin.id && x.sebelum === null)).toBe(true);
});
