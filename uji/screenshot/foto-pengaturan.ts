/**
 * Katalog screenshot — Pengaturan lowongan (Lowongan · Dokumen · Rincian ·
 * penyunting dokumen) dan Template pesan. STAGING SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/foto-pengaturan.ts
 *   BAGIAN=lowongan,dokumen,rincian,template
 *
 * Isian diketik di layar hanya untuk menampilkan pemeriksaan/penegasan; tombol
 * simpan/terbit/hapus akhir TIDAK ditekan. Pindah halaman dengan suntingan yang
 * belum disimpan memunculkan `window.confirm` — dijawab "tinggalkan" (dismiss
 * perubahan lokal), bukan menyimpan.
 */
import { BASE, buka, catat, catatData, diam, foto, judul, masuk, mulai, selesai, siput, tidakTersedia, tunggu } from './_bersama';
import { existsSync, readFileSync } from 'node:fs';
import type { Locator, Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';

const BAGIAN = (process.env.BAGIAN ?? 'lowongan,dokumen,rincian,template').split(',');
const data = existsSync('uji/hasil/screenshot/_data.json') ? JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8')) : { lowongan: {} };
const dialog = (p: Page) => p.locator('[role="dialog"][aria-modal="true"]');
const atas = (p: Page) => dialog(p).last();
const esc = async (p: Page) => {
  for (let i = 0; i < 4 && (await dialog(p).count()); i++) {
    await p.keyboard.press('Escape');
    await tunggu(300);
  }
};
async function tekan(s: Locator | Page, nama: RegExp) {
  const b = s.getByRole('button', { name: nama }).first();
  if (!(await b.count()) || !(await b.isEnabled().catch(() => false))) return false;
  await b.click();
  await tunggu(700);
  return true;
}

async function lowongan(p: Page) {
  const F = '05-pengaturan-lowongan/01-lowongan';
  await buka(p, '/hrd/pengaturan-lowongan?tab=lowongan');
  await foto(p, 'lowongan-daftar', { folder: F, tampak: 'Pengaturan lowongan — tab Lowongan (kartu)' });
  if (await tekan(p, /Cara kerja/)) {
    await foto(p, 'lowongan-cara-kerja', { folder: F, jenis: 'popup', gulir: true, tampak: 'Cara kerja — Lowongan (admin)' });
    await esc(p);
  }
  const det = p.locator('details summary');
  if (await det.count()) {
    for (const s of await det.all()) await s.click().catch(() => undefined);
    await foto(p, 'lowongan-peringatan-terbuka', { folder: F, tampak: 'Peringatan lowongan terbuka (<details>)' });
  } else tidakTersedia('lowongan-peringatan-terbuka', 'tidak ada peringatan lowongan saat ini', F);
  const tampil = p.getByRole('button', { name: /Tampilkan/ }).or(p.getByText(/· Tampilkan/)).first();
  if (await tampil.count()) {
    await tampil.click();
    await diam(p);
    await foto(p, 'lowongan-tampilkan-ditutup', { folder: F, tampak: 'Lowongan ditutup ditampilkan' });
  }
  await p.getByPlaceholder(/Cari lowongan/).fill('zzzz-tidak-ada');
  await tunggu(400);
  await foto(p, 'lowongan-cari-tidak-cocok', { folder: F, jenis: 'kosong', tampak: 'Pencarian tanpa hasil' });
  // Departemen tak terpakai supaya penegasan "Hapus “…”?" bisa tampil (izin pemilik: boleh
  // menulis di staging). Dibuat SEBELUM halaman dimuat — daftarnya dibaca server saat itu.
  if (!(await prisma.departemen.findFirst({ where: { nama: 'Contoh SS Departemen Kosong' } }))) {
    await p.request.post(`${BASE}/api/hrd/departemen`, { data: { nama: 'Contoh SS Departemen Kosong' } });
    catatData('departemen tak terpakai', { nama: 'Contoh SS Departemen Kosong' });
  }
  await buka(p, '/hrd/pengaturan-lowongan?tab=lowongan');
  await tekan(p, /Buka lowongan baru/);
  await foto(p, 'lowongan-buka-baru', { folder: F, jenis: 'popup', gulir: true, tampak: 'Pop-up Buka lowongan baru — "Buka & atur rincian" TIDAK ditekan' });
  const btn = atas(p).getByRole('button', { name: /Buka & atur rincian/ });
  if ((await btn.count()) && (await btn.isEnabled())) {
    // Isian kosong → pemeriksa klien menolak SEBELUM permintaan (LowonganManager:295).
    await btn.click();
    await tunggu(500);
    await foto(p, 'lowongan-buka-baru-galat', { folder: F, jenis: 'galat', tampak: 'Galat "Jenjang jabatan dan posisi wajib diisi"' });
  } else {
    await foto(p, 'lowongan-buka-baru-galat', { folder: F, jenis: 'galat', tampak: 'Tombol mati selama jenjang/posisi kosong', tooltip: await judul(btn) });
  }
  if (await tekan(atas(p), /^Kelola$/)) {
    await foto(p, 'lowongan-kelola-departemen', { folder: F, jenis: 'popup', gulir: true, tampak: 'Kelola departemen — Tambah/Hapus TIDAK ditekan' });
    // Departemen tak dipakai → "Hapus" membuka penegasan inline.
    const hapus = atas(p).getByRole('button', { name: /^Hapus$/ });
    for (let i = 0; i < (await hapus.count()); i++) {
      const baris = hapus.nth(i).locator('xpath=ancestor::li[1] | ancestor::div[1]');
      void baris;
    }
    const { prisma: db } = { prisma };
    const takDipakai = await db.departemen.findFirst({ where: { lowongan: { none: {} } }, select: { nama: true } }).catch(() => null);
    if (takDipakai) {
      const row = atas(p).locator('li, div').filter({ hasText: takDipakai.nama }).filter({ has: p.getByRole('button', { name: /^Hapus$/ }) }).last();
      await row.getByRole('button', { name: /^Hapus$/ }).click();
      await tunggu(400);
      await foto(p, 'lowongan-departemen-hapus', { folder: F, jenis: 'tegas', tampak: `Penegasan "Hapus “${takDipakai.nama}”?" — Ya TIDAK ditekan` });
    } else tidakTersedia('lowongan-departemen-hapus', 'semua departemen staging dipakai lowongan — "Hapus" langsung mengirim (server menolak), tidak ada penegasan', F);
  }
  await esc(p);
}

async function dokumen(p: Page) {
  const F = '05-pengaturan-lowongan/02-dokumen';
  for (const j of ['prescreening', 'tes-teknis', 'data-diri']) {
    await buka(p, `/hrd/pengaturan-lowongan?tab=dokumen&jenis=${j}`);
    await foto(p, `dokumen-${j}`, { folder: F, tampak: `Dokumen — ${j}` });
    if (j === 'prescreening') {
      for (const c of ['Dipakai', 'Belum dipakai']) {
        if (await tekan(p, new RegExp(`^${c}`))) await foto(p, `dokumen-saring-${siput(c)}`, { folder: F, jenis: 'chip', tampak: `Chip ${c}` });
      }
      await buka(p, `/hrd/pengaturan-lowongan?tab=dokumen&jenis=${j}`);
      if (await tekan(p, /Cara kerja/)) {
        await foto(p, 'dokumen-cara-kerja', { folder: F, jenis: 'popup', gulir: true, tampak: 'Cara kerja — Dokumen' });
        await esc(p);
      }
    }
    if (await tekan(p, /^\+ Buat/)) {
      await foto(p, `dokumen-${j}-buat`, { folder: F, jenis: 'popup', tampak: 'Pop-up buat dokumen — "Buat & sunting" TIDAK ditekan' });
      await esc(p);
    }
    const menu = p.getByRole('button', { name: /Tindakan lain/ }).first();
    if (await menu.count()) {
      await menu.click();
      await tunggu(400);
      await foto(p, `dokumen-${j}-menu`, { folder: F, jenis: 'menu', penuh: false, tampak: 'Menu ⋯ dokumen' });
      await p.getByText(/^Riwayat versi$/).first().click();
      await diam(p);
      await foto(p, `dokumen-${j}-riwayat-versi`, { folder: F, jenis: 'popup', gulir: true, tampak: 'Riwayat versi — Berlakukan/Hapus TIDAK ditekan' });
      if (await tekan(atas(p), /^(Hapus|Buang draf)$/)) await foto(p, `dokumen-${j}-hapus-versi`, { folder: F, jenis: 'tegas', tampak: 'Penegasan hapus versi — Hapus TIDAK ditekan' });
      await esc(p);
      await menu.click();
      await tunggu(300);
      await p.getByText(/^Hapus dokumen$/).first().click();
      await diam(p);
      await foto(p, `dokumen-${j}-hapus-dokumen`, { folder: F, jenis: 'tegas', tampak: 'Penegasan hapus dokumen — TIDAK ditekan' });
      await esc(p);
    }
    if (j === 'data-diri' && (await tekan(p, /^Jenis form/))) {
      await foto(p, 'dokumen-jenis-form', { folder: F, jenis: 'popup', gulir: true, tampak: 'Pop-up Jenis form' });
      await esc(p);
    }
    // Penyunting
    const akar = await prisma.screeningForm.findFirst({ where: { peran: j === 'prescreening' ? 'PRESCREENING' : j === 'tes-teknis' ? 'UJIAN' : 'FORM', akarId: null, arsipPada: null }, select: { id: true } });
    if (!akar) continue;
    await buka(p, `/hrd/pengaturan-lowongan/dokumen/${akar.id}`);
    await foto(p, `penyunting-${j}`, { folder: F, jenis: 'popup', penuh: true, tampak: 'Penyunting dokumen — Simpan draf / Simpan sebagai versi TIDAK ditekan' });
    const kartu = p.locator('main button').filter({ hasText: /\?|\./ }).nth(1);
    void kartu;
    const kartuSoal = p.getByRole('button', { name: /^\d+\s/ }).first();
    if (await kartuSoal.count()) {
      await kartuSoal.click();
      await tunggu(400);
      await foto(p, `penyunting-${j}-kartu-terbuka`, { folder: F, jenis: 'popup', penuh: true, tampak: 'Kartu pertanyaan terbuka' });
    }
    if (j === 'prescreening') {
      const tempel = p.locator('details summary').filter({ hasText: /Tempel banyak/ }).first();
      if (await tempel.count()) {
        await tempel.click();
        await foto(p, 'penyunting-prescreening-tempel-banyak', { folder: F, jenis: 'popup', penuh: true, tampak: '"Tempel banyak pertanyaan sekaligus" terbuka' });
      }
      if (await tekan(p, /^Lewat aplikasi$/)) await foto(p, 'penyunting-prescreening-pratinjau-aplikasi', { folder: F, jenis: 'popup', penuh: true, tampak: 'Pratinjau: Lewat aplikasi' });
    }
    if (await tekan(p, /Coba isi seperti kandidat/)) {
      await foto(p, `penyunting-${j}-coba-ponsel`, { folder: F, jenis: 'popup', gulir: true, tampak: 'Coba isi seperti kandidat — Ponsel (tanpa API)' });
      if (await tekan(atas(p), /^Laptop$/)) await foto(p, `penyunting-${j}-coba-laptop`, { folder: F, jenis: 'popup', gulir: true, tampak: 'Coba isi — Laptop' });
      if ((await tekan(atas(p), /^Lanjut$/)) || (await tekan(atas(p), /^Kirim jawaban$/))) await foto(p, `penyunting-${j}-coba-galat`, { folder: F, jenis: 'galat', gulir: true, tampak: 'Coba isi — galat isian kosong' });
      await esc(p);
    }
    if (j === 'prescreening') {
      // Galat penyunting: kosongkan satu bunyi soal (lokal) → kotak masalah.
      const ta = p.locator('textarea, input[type=text]').first();
      if (await ta.count()) {
        await ta.fill('');
        await tunggu(500);
        await foto(p, 'penyunting-validasi', { folder: F, jenis: 'galat', penuh: true, tampak: 'Suntingan lokal → "Belum bisa disimpan sebagai versi baru — N hal"' });
      }
      p.once('dialog', (d) => d.accept().catch(() => undefined));
    }
  }
  // SoW lewat aplikasi
  await buka(p, '/hrd/pengaturan-lowongan?tab=dokumen&jenis=prescreening');
  if (await tekan(p, /SoW lewat aplikasi/)) {
    await diam(p);
    await foto(p, 'dokumen-sow-aplikasi', { folder: F, tampak: 'Pustaka SoW lewat aplikasi' });
    const kartu = p.getByText(/Contoh SS — SoW/).first();
    if (await kartu.count()) {
      await kartu.click();
      await diam(p);
      await foto(p, 'dokumen-sow-pratinjau', { folder: F, jenis: 'halaman', tampak: 'SoW dipilih → pratinjau kanan', tambahan: true });
    }
    if (await tekan(p, /Tambah SoW|\+ Tambah naskah/)) {
      await foto(p, 'dokumen-sow-tambah', { folder: F, jenis: 'popup', tampak: 'Tambah SoW — Buat draf TIDAK ditekan' });
      await esc(p);
    }
    if (await tekan(p, /^Hapus naskah/)) {
      await foto(p, 'dokumen-sow-hapus-naskah', { folder: F, jenis: 'tegas', tampak: 'Penegasan Hapus naskah — TIDAK ditekan' });
      await esc(p);
    }
    // Draf SoW: "Buat versi baru" menulis draf (izin pemilik — staging), lalu "Sunting draf".
    await buka(p, '/hrd/pengaturan-lowongan?tab=dokumen&jenis=prescreening');
    await tekan(p, /SoW lewat aplikasi/);
    if (!(await tekan(p, /^Sunting draf/))) {
      if (await tekan(p, /^Buat versi baru/)) catatData('draf SoW dibuat', { judul: 'Contoh SS — SoW Staff Gudang' });
      await diam(p);
      await tekan(p, /^Sunting draf/);
    }
    if (await dialog(p).count()) {
      await foto(p, 'dokumen-sow-draf', { folder: F, jenis: 'popup', gulir: true, tampak: 'Draf SoW — Simpan draf / Terbitkan TIDAK ditekan' });
      if (await tekan(atas(p), /^Pratinjau$/)) await foto(p, 'dokumen-sow-draf-pratinjau', { folder: F, jenis: 'popup', gulir: true, tampak: 'Draf SoW — pratinjau' });
      const tb = atas(p).getByRole('button', { name: /^Terbitkan$/ }).first();
      if (await tb.count()) catat({ id: 'dokumen-sow-terbitkan-tooltip', folder: F, tooltip: await judul(tb), tampak: 'title tombol Terbitkan (teks saja)', tambahan: true });
      await esc(p);
    } else tidakTersedia('dokumen-sow-draf', 'tombol Sunting draf tidak muncul', F);
  }
}

async function rincian(p: Page) {
  const F = '05-pengaturan-lowongan/03-rincian-lowongan';
  const L = data.lowongan ?? {};
  p.on('dialog', (d) => d.accept().catch(() => undefined)); // "tinggalkan halaman?" → buang perubahan lokal
  const lihat = async (kunci: string, id: string, tampak: string) => {
    if (!L[kunci]) return tidakTersedia(id, `lowongan contoh ${kunci} belum ada`, F);
    await buka(p, `/hrd/pengaturan-lowongan/${L[kunci].id}`);
    await foto(p, id, { folder: F, tampak });
  };
  await lihat('wa', 'rincian-wa', 'Rincian — prescreening WhatsApp dengan template');
  await lihat('wa-tanpa-template', 'rincian-wa-tanpa-template', 'Rincian — WA tanpa template (amber)');
  await lihat('aplikasi', 'rincian-aplikasi-tersimpan', 'Rincian — prescreening lewat aplikasi + SoW pustaka');
  await lihat('ditutup', 'rincian-ditutup', 'Rincian — lowongan ditutup dengan kandidat berjalan');
  await lihat('tes-teknis', 'rincian-tes-teknis', 'Rincian — dengan tes teknis & user peminta');
  await buka(p, `/hrd/pengaturan-lowongan/${L.wa.id}`);
  if (await tekan(p, /Lewat aplikasi/)) await foto(p, 'rincian-aplikasi', { folder: F, tampak: 'Saklar ke Lewat aplikasi (lokal, belum disimpan) → bilah "belum disimpan"' });
  await foto(p, 'rincian-ada-perubahan', { folder: F, penuh: false, tampak: 'Bilah "Ada perubahan yang belum disimpan" — Simpan TIDAK ditekan' });
  const kuota = p.getByLabel(/Jumlah yang dicari/).first();
  if (await kuota.count()) {
    await kuota.fill('0');
    const min = p.getByLabel(/minimal|Min/i).first();
    const maks = p.getByLabel(/maksimal|Maks/i).first();
    if (await min.count()) await min.fill('9000000');
    if (await maks.count()) await maks.fill('5000000');
    await tunggu(400);
    await foto(p, 'rincian-galat-kuota-anggaran', { folder: F, jenis: 'galat', tampak: 'Galat kuota 0 & anggaran min > maks' });
  }
  // Paket berubah selagi kandidat tes → modal penegasan (LP punya kandidat mengerjakan).
  if (L.psikotes) {
    await buka(p, `/hrd/pengaturan-lowongan/${L.psikotes.id}`);
    const cfit = p.locator('label').filter({ hasText: /CFIT/ }).locator('input[type=checkbox]').first();
    if (await cfit.count()) {
      await cfit.click();
      await tunggu(300);
      if (await tekan(p, /^Simpan perubahan$/)) {
        if (await dialog(p).count()) await foto(p, 'rincian-simpan-paket-berubah', { folder: F, jenis: 'tegas', tampak: '"Paket psikotes berubah" — Simpan perubahan (kaki modal) TIDAK ditekan' });
        else catat({ id: 'rincian-simpan-paket-berubah', folder: F, tidak: 'PERHATIAN: Simpan tanpa modal — paket mungkin tersimpan', tambahan: true });
        await esc(p);
      }
    }
    await buka(p, `/hrd/pengaturan-lowongan/${L.psikotes.id}`);
    const saklar = p.getByTitle(/^Tutup lowongan$/).first();
    if (await saklar.count()) {
      await saklar.click();
      await tunggu(400);
      await foto(p, 'rincian-tutup-lowongan', { folder: F, jenis: 'tegas', penuh: false, tampak: 'Penegasan Tutup lowongan (ada kandidat berjalan) — TIDAK ditekan' });
    }
    await buka(p, `/hrd/pengaturan-lowongan/${L.psikotes.id}`);
    if (await tekan(p, /^Gabungkan/)) {
      const sel = p.locator('select').filter({ has: p.locator('option', { hasText: /pilih lowongan tujuan/ }) }).first();
      if (await sel.count()) {
        await sel.selectOption({ index: 1 });
        await diam(p, 1500);
      }
      await foto(p, 'rincian-gabungkan', { folder: F, jenis: 'tegas', penuh: false, tampak: 'Gabungkan + pratinjau (baca saja) — Gabungkan TIDAK ditekan' });
    }
    await buka(p, `/hrd/pengaturan-lowongan/${L.psikotes.id}`);
    if (await tekan(p, /^Hapus…?$/)) await foto(p, 'rincian-hapus-sudah-dipakai', { folder: F, jenis: 'tegas', penuh: false, tampak: '"Tidak bisa dihapus…" (lowongan sudah dipakai)' });
    await buka(p, `/hrd/pengaturan-lowongan/${L.psikotes.id}`);
    if (await tekan(p, /\+ Tambah user/)) await foto(p, 'rincian-user-tambah', { folder: F, penuh: true, tampak: 'Formulir Tambah user — TIDAK ditekan' });
    await buka(p, `/hrd/pengaturan-lowongan/${L.psikotes.id}`);
    if (await tekan(p, /^Nonaktifkan$/)) await foto(p, 'rincian-user-nonaktifkan', { folder: F, jenis: 'tegas', penuh: true, tampak: '"Ya, nonaktifkan" TIDAK ditekan' });
  }
  // Lowongan baru yang belum pernah dipakai → "Hapus sekarang" (merah).
  const kosong = await prisma.position.findFirst({ where: { applications: { none: {} }, sessions: { none: {} } }, select: { id: true } }).catch(() => null);
  if (kosong) {
    await buka(p, `/hrd/pengaturan-lowongan/${kosong.id}`);
    if (await tekan(p, /^Hapus…?$/)) await foto(p, 'rincian-hapus-belum-dipakai', { folder: F, jenis: 'tegas', penuh: false, tampak: 'Penegasan "Hapus sekarang" — TIDAK ditekan' });
  } else tidakTersedia('rincian-hapus-belum-dipakai', 'semua lowongan staging sudah dipakai', F);
  // Cabut izin: user yang punya tautan hasil.
  const userBerTautan = await prisma.resultLink.findFirst({ where: { revokedAt: null }, select: { positionUser: { select: { positionId: true, nama: true } } } });
  if (userBerTautan) {
    await buka(p, `/hrd/pengaturan-lowongan/${userBerTautan.positionUser.positionId}`);
    const baris = p.locator('tr').filter({ hasText: userBerTautan.positionUser.nama }).first();
    const cb = baris.locator('input[type=checkbox]:checked').nth(2);
    if (await cb.count()) {
      await cb.click();
      await tunggu(600);
      await foto(p, 'rincian-user-cabut-izin', { folder: F, jenis: 'tegas', penuh: true, tampak: '"Ya, cabut izinnya" TIDAK ditekan' });
    }
  } else tidakTersedia('rincian-user-cabut-izin', 'belum ada tautan hasil /u', F);
}

async function template(p: Page) {
  const L = data.lowongan ?? {};
  for (const [f, tab] of [['01-prescreening', 'prescreening'], ['02-undangan-psikotes', 'psikotes'], ['03-tes-teknis', 'tes-teknis'], ['04-undangan-interview', 'interview'], ['05-tidak-lolos', 'tidak-lolos']] as const) {
    const F = `06-template-pesan/${f}`;
    const dasar = tab === 'prescreening' && L.wa ? `/hrd/template-pesan?tab=prescreening&lowongan=${L.wa.id}` : `/hrd/template-pesan?tab=${tab}`;
    await buka(p, dasar);
    await foto(p, `tp-${tab}`, { folder: F, tampak: `Template pesan — ${tab}` });
    const chip = p.locator('[title]').filter({ hasText: /^\{\{/ }).first();
    if (await chip.count()) {
      await chip.hover();
      await tunggu(300);
      catat({ id: `tp-${tab}-penanda`, folder: F, tooltip: await judul(chip), tampak: `title chip penanda ${await chip.innerText()} (teks saja)` });
    }
    if (tab !== 'prescreening') {
      if (await tekan(p, /^WhatsApp$/)) await foto(p, `tp-${tab}-wa`, { folder: F, tampak: `${tab} — sisi WhatsApp (versi A–E)` });
    }
    if (await tekan(p, /\+ Tambah versi/)) await foto(p, `tp-${tab}-tambah-versi`, { folder: F, tampak: 'Versi baru (belum disimpan) — Simpan TIDAK ditekan' });
    await buka(p, dasar);
    if (tab !== 'prescreening') await tekan(p, /^WhatsApp$/);
    // Penyunting pesan = contentEditable (PenyuntingPesan.tsx), bukan textarea.
    const kotak = p.locator('[contenteditable="true"][role="textbox"]').last();
    if (await kotak.count()) {
      await kotak.click();
      await p.keyboard.press('Control+A');
      await p.keyboard.type('Halo, contoh pesan tanpa tautan untuk Tes PAPI Kostick.');
      await tunggu(800);
      await foto(p, `tp-${tab}-pemeriksaan-tolak`, { folder: F, jenis: 'galat', tampak: 'Suntingan lokal → pemeriksaan menolak ({{link}} hilang / nama asli tes)' });
    }
    p.once('dialog', (d) => d.accept().catch(() => undefined));
    await buka(p, dasar);
    if (tab !== 'prescreening') await tekan(p, /^WhatsApp$/);
    if (await tekan(p, /^Hapus versi$/)) await foto(p, `tp-${tab}-hapus-versi`, { folder: F, jenis: 'tegas', tampak: 'Penegasan Hapus versi — TIDAK ditekan' });
  }
  const F = '06-template-pesan/01-prescreening';
  if (L['wa-tanpa-template']) {
    await buka(p, `/hrd/template-pesan?tab=prescreening&lowongan=${L['wa-tanpa-template'].id}`);
    await foto(p, 'tp-prescreening-tanpa-template', { folder: F, tampak: 'Lowongan WA tanpa template — amber "Belum ada template"' });
    if (await tekan(p, /Salin dari lowongan lain/)) {
      await foto(p, 'tp-prescreening-salin', { folder: F, jenis: 'popup', tampak: 'Salin versi dari lowongan lain — Salin TIDAK ditekan' });
      await esc(p);
    }
  }
  await buka(p, '/hrd/template-pesan?tab=prescreening&ditutup=1');
  await foto(p, 'tp-prescreening-ditutup', { folder: F, tampak: 'Prescreening — lowongan ditutup ditampilkan' });
}

async function main() {
  await mulai();
  const p = await (await masuk('admin')).newPage();
  p.on('dialog', (d) => d.accept().catch(() => undefined));
  for (const [k, f] of [['lowongan', lowongan], ['dokumen', dokumen], ['rincian', rincian], ['template', template]] as const) {
    if (!BAGIAN.includes(k)) continue;
    console.log(`\n== ${k}`);
    await f(p).catch((e) => console.log(`  ✗ ${k}: ${String(e).slice(0, 300)}`));
  }
  await selesai();
  await prisma.$disconnect();
  process.exit(0);
}
main();
