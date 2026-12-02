/**
 * Uji tangan Pengaturan → Hari libur (kajian 5.8), ke dev:staging :3100 (surat
 * ditahan). Data uji: hari libur TAHUN 2031 (2026–2027 tidak disentuh) dan
 * kandidat "Libur Uji —" @contoh.test. Dibersihkan `bersihkan.ts`.
 * Potret galeri (1440 & 1366) ke Downloads\Infarm All\hari-libur-2026-12-03\gambar.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { test, expect, prisma, kirim, ditolak, aksiLamaran, lowonganContoh, type Hrd } from '../bantu/uji';

const GAMBAR = join(__dirname, '..', '..', '..', 'hari-libur-2026-12-03', 'gambar');
mkdirSync(GAMBAR, { recursive: true });
const LEBAR = [1440, 1366] as const;

async function potret(page: Page, nama: string, sasaran?: import('@playwright/test').Locator) {
  for (const w of LEBAR) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(300);
    if (sasaran) await sasaran.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
    else await page.screenshot({ path: join(GAMBAR, `hasil-${nama}-${w}.png`) });
  }
}

const dlg = (p: Page) => p.getByRole('dialog').last();
async function isiTanggal(p: Page, t: string) {
  await dlg(p).locator('input[type=date]').fill(t, { force: true });
}
const catatanLibur = (tgl: string) =>
  prisma.catatanPengaturan.findMany({ where: { jenis: 'HARI_LIBUR', sasaran: `libur:${tgl}` }, orderBy: { createdAt: 'asc' } });

test.describe.configure({ mode: 'serial' });

test('2 · admin tambah, ubah, hapus + riwayat · 4 · tanggal kembar · 8 · kantor masuk', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tahun=2031');
  await expect(p.getByRole('heading', { name: 'Pengaturan' })).toBeVisible();
  await expect(p.getByRole('button', { name: '2031 · 0' })).toBeVisible();
  await expect(p.getByText('Belum ada hari libur untuk 2031.')).toBeVisible();

  // Tambah: Rabu 5 Mar 2031, Nasional.
  await p.getByRole('button', { name: '+ Tambah hari libur' }).click();
  await expect(dlg(p).getByRole('heading', { name: 'Tambah hari libur' })).toBeVisible();
  await expect(dlg(p).getByText('Tahun 2031')).toBeVisible();
  await isiTanggal(p, '2031-03-05');
  await expect(dlg(p).locator('#libur-tanggal')).toHaveValue('Rab, 5 Mar 2031');
  await dlg(p).getByLabel('Nama (boleh kosong)').fill('Libur Uji — Rabu');
  await expect(dlg(p).getByText('Rab, 5 Mar 2031 jadi hari libur. Tombol cepat jadwal dan hitungan jam kerja melewati tanggal ini.')).toBeVisible();
  await dlg(p).getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  const baris = p.getByRole('row').filter({ hasText: '5 Mar 2031' });
  await expect(baris).toContainText('Rabu');
  await expect(baris).toContainText('Nasional');
  await expect(baris).toContainText('Libur Uji — Rabu');
  await expect(baris).toContainText('Ditambah admin');
  await expect(p.getByRole('button', { name: '2031 · 1' })).toBeVisible();

  // Ubah nama.
  await baris.getByRole('button', { name: 'Ubah' }).click();
  await expect(dlg(p).getByRole('heading', { name: 'Ubah hari libur' })).toBeVisible();
  await dlg(p).getByLabel('Nama (boleh kosong)').fill('Libur Uji — Rabu diubah');
  await dlg(p).getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByRole('row').filter({ hasText: 'Libur Uji — Rabu diubah' })).toBeVisible();

  // Riwayat: tambah (sebelum kosong) lalu ubah (sebelum → sesudah), oleh admin uji.
  const c = await catatanLibur('2031-03-05');
  expect(c.length).toBe(2);
  expect(c[0].sebelum).toBeNull();
  expect((c[1].sebelum as { nama: string }).nama).toBe('Libur Uji — Rabu');
  expect((c[1].sesudah as { nama: string }).nama).toBe('Libur Uji — Rabu diubah');
  expect(c.every((x) => x.olehId === admin.id)).toBe(true);
  await expect(p.getByText(/Terakhir diubah .* WIB/)).toBeVisible();

  // 4 · Tanggal kembar: layar menolak sebelum Simpan, server menolak (409).
  await p.getByRole('button', { name: '+ Tambah hari libur' }).click();
  await isiTanggal(p, '2031-03-05');
  await expect(dlg(p).getByText('Rab, 5 Mar 2031 sudah ada di daftar. Ubah baris yang ada.')).toBeVisible();
  await expect(dlg(p).getByRole('button', { name: 'Simpan' })).toBeDisabled();
  await dlg(p).getByRole('button', { name: 'Batal' }).click();
  const tolak = await ditolak(admin.api, '/api/hrd/hari-libur', { action: 'TAMBAH', tanggal: '2031-03-05', jenis: 'NASIONAL' }, [409]);
  expect(tolak.teks).toContain('sudah ada di daftar');

  // 8 · Cuti bersama Kamis 6 Mar 2031, "Kantor tetap masuk".
  await p.getByRole('button', { name: '+ Tambah hari libur' }).click();
  await isiTanggal(p, '2031-03-06');
  await dlg(p).getByRole('radio', { name: 'Cuti bersama' }).click();
  await dlg(p).getByLabel(/Kantor tetap masuk/).check();
  await expect(dlg(p).getByText('Kam, 6 Mar 2031 tetap dihitung hari kerja (kantor masuk).')).toBeVisible();
  await dlg(p).getByRole('button', { name: 'Simpan' }).click();
  await expect(p.getByRole('row').filter({ hasText: '6 Mar 2031' })).toContainText('Kantor masuk');

  // Hapus satu (Jumat 7 Mar, libur kantor) — penegasan pola aplikasi.
  await p.getByRole('button', { name: '+ Tambah hari libur' }).click();
  await isiTanggal(p, '2031-03-07');
  await dlg(p).getByRole('radio', { name: 'Libur kantor' }).click();
  await dlg(p).getByRole('button', { name: 'Simpan' }).click();
  const tujuh = p.getByRole('row').filter({ hasText: '7 Mar 2031' });
  await expect(tujuh).toContainText('Libur kantor');
  await tujuh.getByRole('button', { name: 'Hapus' }).click();
  await expect(dlg(p).getByRole('heading', { name: 'Hapus hari libur ini?' })).toBeVisible();
  await dlg(p).getByRole('button', { name: 'Ya, hapus' }).click();
  await expect(p.getByRole('row').filter({ hasText: '7 Mar 2031' })).toHaveCount(0);
  const ch = await catatanLibur('2031-03-07');
  expect(ch.at(-1)?.sesudah).toBeNull();
  expect((ch.at(-1)?.sebelum as { jenis: string }).jenis).toBe('LIBUR_KANTOR');
});

test('3 · HRD biasa: lihat saja, route 403', async ({ hrd1 }) => {
  const p = hrd1.page;
  await p.goto('/hrd/pengaturan?tahun=2031');
  await expect(p.getByRole('row').filter({ hasText: '5 Mar 2031' })).toBeVisible();
  await expect(p.getByRole('button', { name: '+ Tambah hari libur' })).toHaveCount(0);
  await expect(p.getByRole('button', { name: 'Ubah' })).toHaveCount(0);
  await expect(p.getByRole('columnheader', { name: 'Tindakan' })).toHaveCount(0);
  await ditolak(hrd1.api, '/api/hrd/hari-libur', { action: 'TAMBAH', tanggal: '2031-04-01', jenis: 'NASIONAL' }, [403]);
  // Menu nama pengguna memuat "Pengaturan" untuk HRD biasa juga.
  await p.goto('/hrd');
  await p.getByRole('button', { name: 'Contoh HRD Satu · HRD' }).click();
  await expect(p.getByRole('menuitem', { name: 'Pengaturan' })).toBeVisible();
});

async function kandidatInterview(admin: Hrd) {
  const pos = await lowonganContoh('E');
  const kode = Date.now().toString(36);
  const nama = `Libur Uji — Kandidat ${kode}`;
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: `libur.uji.${kode}@contoh.test`,
    phone: '081200000031',
    positionId: pos.id,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  await aksiLamaran(admin.api, r.id, { action: 'LOLOS_CV', positionId: pos.id });
  return { id: r.id, nama };
}

test('5 · 6 · jadwal: chip melewati libur, kotak kuning tidak menahan; jadwal ulang otomatis', async ({ admin }) => {
  const p = admin.page;
  const k = await kandidatInterview(admin);
  // Jam peramban: Selasa 4 Mar 2031 (server tetap 2026 — jadwal 2031 = masa depan).
  await p.clock.install({ time: new Date('2031-03-04T10:00:00+07:00') });
  await p.goto('/hrd/lamaran?tab=INTERVIEW&ukuran=100');
  await p.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: /^Atur jadwal/ }).first().click();
  const d = dlg(p);
  // Besok = Rabu 5 Mar (libur) tetap tanggalnya tapi disebut; hari kerja berikut = Kamis 6 Mar (cuti bersama, kantor masuk).
  await expect(d.getByRole('button', { name: 'Besok (Rabu), 09.00' })).toBeVisible();
  await expect(d.getByRole('button', { name: 'Kamis, 09.00' })).toBeVisible();
  await d.getByRole('button', { name: 'Besok (Rabu), 09.00' }).click();
  const kalimat = 'Rab, 5 Mar 2031 hari libur (Nasional · Libur Uji — Rabu diubah). Jadwal tetap bisa disimpan.';
  await expect(d.getByRole('status').filter({ hasText: kalimat })).toBeVisible();
  await potret(p, 'peringatan-jadwal', d);
  // Tidak menahan tombol: keadaan tombol utama SAMA untuk tanggal libur dan tanggal biasa.
  const utama = d.locator('button').last();
  const matiLibur = await utama.isDisabled();
  await d.getByRole('button', { name: 'Kamis, 09.00' }).click();
  await expect(d.getByRole('status').filter({ hasText: 'hari libur' })).toHaveCount(0);
  expect(await utama.isDisabled()).toBe(matiLibur);
  await p.keyboard.press('Escape');

  // Simpan jadwal Rab 5 Mar 09.00 lewat route yang sama dengan jendelanya, "Simpan jadwalnya saja" (tanpa surat).
  await kirim(admin.api, `/api/hrd/lamaran/${k.id}`, {
    action: 'INTERVIEW_LANGSUNG',
    mulai: '2031-03-05T09:00',
    menit: 60,
    jenis: 'OFFLINE',
    lokasi: 'Kantor uji',
    kabar: 'SIMPAN',
    sertakanForm: true,
    formValidForDays: 14,
    userIds: [],
    tamu: [],
  });

  // 6 · Jadwal ulang: jadwal lama Rab 5 Mar 09.00; jam peramban dimajukan ke Kamis 6 Mar 10.00
  // → jadwal lama sudah lewat → otomatis "hari kerja berikutnya" = Jumat 7 Mar (6 kantor masuk, sudah hari ini).
  await p.clock.setSystemTime(new Date('2031-03-06T10:00:00+07:00'));
  await p.reload();
  await p.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: 'Jadwalkan ulang' }).first().click();
  const u = dlg(p);
  await expect(u.getByRole('heading', { name: 'Jadwalkan ulang interview' })).toBeVisible();
  await expect(u.getByRole('textbox', { name: /tanggal/i }).first()).toHaveValue('07/03/2031');

});

test('5b · tambah libur → chip langsung melewatinya', async ({ admin }) => {
  const p = admin.page;
  // Jumat 7 Mar 2031 jadi libur kantor; dari Kamis 6 Mar, hari kerja berikut = Senin 10 Mar.
  await kirim(admin.api, '/api/hrd/hari-libur', { action: 'TAMBAH', tanggal: '2031-03-07', jenis: 'LIBUR_KANTOR', nama: 'Libur Uji — Jumat' });
  const sesi = await prisma.application.findFirstOrThrow({ where: { applicantName: { startsWith: 'Libur Uji — Kandidat' } }, orderBy: { receivedAt: 'desc' }, select: { applicantName: true } });
  await p.clock.install({ time: new Date('2031-03-05T10:00:00+07:00') });
  await p.goto('/hrd/lamaran?tab=INTERVIEW&ukuran=100');
  await p.getByRole('row').filter({ hasText: sesi.applicantName ?? '' }).getByRole('button', { name: 'Jadwalkan ulang' }).first().click();
  const u = dlg(p);
  // Dari Rabu 5 Mar: Besok = Kamis 6 (kantor masuk → "Besok"), lalu Senin 10 & Selasa 11 (Jumat 7 libur).
  await expect(u.getByRole('button', { name: /^Besok, / })).toBeVisible();
  await expect(u.getByRole('button', { name: /^Senin, / })).toBeVisible();
  await expect(u.getByRole('button', { name: /^Jumat, / })).toHaveCount(0);
  await u.getByRole('textbox', { name: /tanggal/i }).first().fill('07/03/2031');
  await expect(u.getByRole('status').filter({ hasText: 'Jum, 7 Mar 2031 hari libur (Libur kantor · Libur Uji — Jumat). Jadwal tetap bisa disimpan.' })).toBeVisible();
  await potret(p, 'peringatan-jadwal-ulang', u);
});

test('10 · pengingat Desember: admin bertombol, HRD biasa kalimat, Tutup hari ini', async ({ admin, hrd1 }) => {
  for (const [h, nama] of [[admin, 'admin'], [hrd1, 'hrd']] as const) {
    const p = h.page;
    await p.clock.install({ time: new Date('2031-12-05T10:00:00+07:00') });
    await p.goto('/hrd/pengaturan');
    const kotak = p.getByRole('status').filter({ hasText: 'Daftar hari libur 2032 belum diisi.' });
    await expect(kotak).toBeVisible();
    if (nama === 'admin') {
      await expect(kotak).toContainText('Hari kerja di tahun itu dihitung tanpa libur.');
      await expect(kotak.getByRole('link', { name: 'Isi hari libur 2032' })).toBeVisible();
    } else {
      await expect(kotak).toContainText('Minta admin mengisinya di Pengaturan → Hari libur.');
      await expect(kotak.getByRole('link')).toHaveCount(0);
    }
    await potret(p, `pengingat-${nama}`, kotak);
    if (nama === 'admin') {
      await kotak.getByRole('link', { name: 'Isi hari libur 2032' }).click();
      await expect(dlg(p).getByRole('heading', { name: 'Tambah hari libur' })).toBeVisible();
      await expect(dlg(p).getByText('Tahun 2032')).toBeVisible();
      await dlg(p).getByRole('button', { name: 'Batal' }).click();
    }
    await p.getByRole('button', { name: 'Tutup hari ini' }).click();
    await expect(p.getByRole('status').filter({ hasText: 'Daftar hari libur 2032' })).toHaveCount(0);
    await p.reload();
    await expect(p.getByText('Daftar hari libur 2032 belum diisi.')).toHaveCount(0);
    // Hari berikutnya muncul lagi.
    await p.clock.setSystemTime(new Date('2031-12-06T10:00:00+07:00'));
    await p.reload();
    await expect(p.getByText('Daftar hari libur 2032 belum diisi.')).toBeVisible();
    // Bulan biasa: tidak ada pengingat.
    await p.clock.setSystemTime(new Date('2031-03-06T10:00:00+07:00'));
    await p.reload();
    await expect(p.getByText(/Daftar hari libur \d{4} belum diisi/)).toHaveCount(0);
  }
});

test('galeri · halaman & jendela', async ({ admin }) => {
  const p = admin.page;
  await p.goto('/hrd/pengaturan?tahun=2027');
  await expect(p.getByRole('button', { name: '2027 · 26' })).toBeVisible();
  await potret(p, 'main');
  await p.getByRole('button', { name: '+ Tambah hari libur' }).click();
  await isiTanggal(p, '2027-12-31');
  await dlg(p).getByRole('radio', { name: 'Cuti bersama' }).click();
  await potret(p, 'tambah', dlg(p));
  await dlg(p).getByRole('button', { name: 'Batal' }).click();
});
