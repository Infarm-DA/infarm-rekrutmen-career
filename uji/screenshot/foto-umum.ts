/**
 * Katalog screenshot — umum, Kandidat, Surat belum terkirim, Pengguna, Akun,
 * versi ponsel, dan halaman yang berbeda untuk peran HRD. STAGING SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/foto-umum.ts
 *   BAGIAN=umum,kandidat,surat,pengguna,akun,ponsel,hrd
 */
import { buka, catat, diam, foto, judul, masuk, mulai, selesai, tamu, tidakTersedia, tunggu } from './_bersama';
import { existsSync, readFileSync } from 'node:fs';
import type { Page } from 'playwright-core';

const BAGIAN = (process.env.BAGIAN ?? 'umum,kandidat,surat,pengguna,akun,ponsel,hrd').split(',');
const data = existsSync('uji/hasil/screenshot/_data.json') ? JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8')) : { kandidat: {}, lowongan: {} };
const dialog = (p: Page) => p.locator('[role="dialog"][aria-modal="true"]');
const esc = async (p: Page) => {
  for (let i = 0; i < 4 && (await dialog(p).count()); i++) {
    await p.keyboard.press('Escape');
    await tunggu(300);
  }
};

async function umum() {
  const F = '00-umum';
  const t = await (await tamu()).newPage();
  await buka(t, '/');
  await foto(t, 'akar', { folder: F, tampak: 'Halaman akar "/"' });
  await buka(t, '/hrd/login');
  await foto(t, 'login', { folder: F, tampak: 'Halaman login HRD' });
  await t.fill('#password', 'sandi-contoh');
  await t.getByRole('button', { name: /Tampilkan sandi/ }).click().catch(() => undefined);
  await tunggu(300);
  await foto(t, 'login-sandi-terlihat', { folder: F, jenis: 'halaman', tampak: 'Ikon mata → sandi terlihat' });
  // Login salah dengan akun yang TIDAK ADA — tidak menambah batas login akun uji.
  await t.fill('#email', 'tidak.ada.ss@contoh.test');
  await t.fill('#password', 'salah-sekali');
  await t.click('button[type="submit"]');
  await diam(t, 1500);
  await foto(t, 'login-salah', { folder: F, jenis: 'galat', tampak: 'Galat login salah (akun fiktif)' });
  await t.close();

  const p = await (await masuk('admin')).newPage();
  await buka(p, '/hrd');
  await foto(p, 'bilah-atas', { folder: F, penuh: false, tampak: 'Bilah atas HRD: wordmark, lencana STAGING, menu 6 pil, jam, tombol nama · peran' });
  const lencana = p.locator('header [title^="Lingkungan uji"]').first();
  if (await lencana.count()) {
    await lencana.hover();
    await tunggu(500);
    await foto(p, 'lencana-staging', { folder: F, jenis: 'tooltip', kotak: { x: 0, y: 0, width: 1440, height: 160 }, tooltip: await judul(lencana), tampak: 'Hover lencana STAGING (tooltip bawaan peramban; teksnya di kolom tooltip)' });
  }
  // Putaran 3/5: angka Progress rekrutmen kini ABU ("N perlu ditinjau"); merah hanya
  // untuk Surat belum terkirim. Keduanya dipotret terpisah, dicari lewat aria-label.
  const abu = p.locator('nav a span[aria-label*="perlu ditinjau"]').first();
  if (await abu.count()) await foto(p, 'nav-lencana-progress', { folder: F, jenis: 'tooltip', kotak: { x: 0, y: 0, width: 1440, height: 80 }, tooltip: (await abu.getAttribute('aria-label')) ?? '', tampak: 'Angka abu di pil Progress rekrutmen (perlu ditinjau HRD)' });
  else tidakTersedia('nav-lencana-progress', 'tidak ada yang perlu ditinjau HRD saat dipotret', F);
  const merah = p.locator('nav a span.bg-rose-600').first();
  if (await merah.count()) await foto(p, 'nav-lencana-merah', { folder: F, jenis: 'tooltip', kotak: { x: 0, y: 0, width: 1440, height: 80 }, tooltip: (await merah.getAttribute('aria-label')) ?? '', tampak: 'Angka merah di pil Surat belum terkirim' });
  else tidakTersedia('nav-lencana-merah', 'tidak ada surat gagal terkirim saat dipotret', F);
  const tombolNama = p.locator('header button[aria-haspopup]').last();
  await tombolNama.hover();
  await tunggu(400);
  catat({ id: 'menu-pengguna-email', folder: F, tooltip: await judul(tombolNama), tampak: 'title tombol nama = email (teks saja)' });
  await tombolNama.click();
  await tunggu(400);
  await foto(p, 'menu-pengguna-admin', { folder: F, jenis: 'menu', kotak: { x: 900, y: 0, width: 540, height: 320 }, tampak: 'Menu nama · peran (admin): email, Pengguna, Akun saya, Keluar' });
  await p.keyboard.press('Escape');
  await buka(p, '/keluar');
  await foto(p, 'keluar', { folder: F, tampak: 'Halaman /keluar — tombol Keluar TIDAK ditekan' });
  await buka(p, '/hrd/sessions/tidak-ada-ss');
  await foto(p, 'halaman-404', { folder: F, tampak: '404 untuk id sesi yang tidak ada' });
  tidakTersedia('banner-versi-baru', 'banner hanya muncul kalau NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA terisi & /api/versi lebih baru — localhost: {"versi":null}', F);
  await p.close();
}

async function kandidat() {
  const F = '01-kandidat';
  const p = await (await masuk('admin')).newPage();
  await buka(p, '/hrd');
  await foto(p, 'kandidat-bawaan', { folder: F, tampak: 'Kandidat — 90 hari, semua lowongan' });
  for (const q of ['30', 'TAHUN']) {
    await buka(p, `/hrd?periode=${q}`);
    await foto(p, `kandidat-periode-${q}`, { folder: F, tampak: `periode=${q}` });
  }
  const lp = data.lowongan?.psikotes?.id;
  if (lp) {
    await buka(p, `/hrd?posisi=${lp}`);
    await foto(p, 'kandidat-saring-lowongan', { folder: F, tampak: 'Saringan satu lowongan (Uji SS Psikotes Lima Tes)' });
  }
  await buka(p, '/hrd');
  const dep = p.locator('select').nth(2);
  const opsiDep = (await dep.count()) ? await dep.locator('option').count() : 0;
  if (opsiDep > 1) {
    await dep.selectOption({ index: 1 });
    await diam(p, 1200);
    await foto(p, 'kandidat-saring-departemen', { folder: F, tampak: 'Saringan departemen + catatan "tidak terbawa ke Progress rekrutmen"' });
  } else tidakTersedia('kandidat-saring-departemen', 'dropdown departemen tidak ditemukan', F);
  await buka(p, '/hrd');
  const p90 = p.getByRole('button', { name: /^P90/ }).or(p.getByRole('radio', { name: /P90/ })).first();
  if (await p90.count()) {
    await p90.click();
    await diam(p);
    await foto(p, 'kandidat-waktu-p90', { folder: F, tampak: 'Waktu per tahap — P90' });
  }
  const rinci = p.locator('details summary').filter({ hasText: /Rincian bagian/ }).first();
  if (await rinci.count()) {
    await rinci.click();
    await tunggu(400);
    await rinci.scrollIntoViewIfNeeded();
    await foto(p, 'kandidat-rincian-bagian', { folder: F, penuh: true, tampak: '"Rincian bagian" terbuka' });
  }
  const cari = p.getByPlaceholder(/Cari nama, posisi, atau email/);
  const satu = p.getByText(/Contoh SS psi-siap-ditinjau-lengkap/).first();
  if (await satu.count()) {
    await satu.click();
    await diam(p);
    await foto(p, 'kandidat-terpilih', { folder: F, tampak: 'Kandidat dipilih → panel kanan: perjalanan, kemajuan test, riwayat' });
  }
  const pending = p.getByText(/Contoh SS psi-mengerjakan/).first();
  if (await pending.count()) {
    await pending.click();
    await diam(p);
    const amber = await p.getByText(/Ada skor yang belum jadi/).count();
    if (amber) await foto(p, 'kandidat-terpilih-skor-belum-jadi', { folder: F, tampak: 'Kotak "Ada skor yang belum jadi"' });
    else tidakTersedia('kandidat-terpilih-skor-belum-jadi', 'tidak ada hasil PENDING/FAILED di sesi yang dipilih', F);
  }
  await cari.fill('zzzz-tidak-ada');
  await tunggu(500);
  await foto(p, 'kandidat-cari-tidak-cocok', { folder: F, jenis: 'kosong', tampak: 'Pencarian tanpa hasil' });
  await p.close();
}

async function surat() {
  const F = '04-surat-belum-terkirim';
  const p = await (await masuk('admin')).newPage();
  await buka(p, '/hrd/surat');
  await foto(p, 'surat-daftar', { folder: F, tampak: 'Surat belum terkirim — daftar' });
  const satu = p.getByRole('button', { name: /^Kirim ulang$/ }).first();
  // SATU pemeriksaan untuk ketiga butir di bawah (T120, 16 November 2026): dulu
  // "surat-kosong" selalu ditulis "staging punya surat gagal" tanpa memeriksa.
  const adaGagal = (await satu.count()) > 0;
  if (adaGagal) {
    await satu.click();
    await diam(p);
    await foto(p, 'surat-kirim-ulang-satu', { folder: F, jenis: 'tegas', tampak: '"Kirim ulang surat ini?" — Ya TIDAK ditekan' });
    await esc(p);
  } else tidakTersedia('surat-kirim-ulang-satu', 'tidak ada surat gagal', F);
  const semua = p.getByRole('button', { name: /Kirim ulang semua/ }).first();
  if (await semua.count()) {
    await semua.click();
    await diam(p);
    await foto(p, 'surat-kirim-ulang-semua', { folder: F, jenis: 'tegas', tampak: '"Kirim ulang semua surat?" — Ya TIDAK ditekan' });
    await esc(p);
  }
  if (adaGagal) tidakTersedia('surat-kosong', 'staging punya surat gagal — keadaan kosong tidak tampil (menghapusnya berarti mengirim ulang)', F);
  else await foto(p, 'surat-kosong', { folder: F, tampak: 'Surat belum terkirim — daftar kosong' });
  await p.close();
}

async function pengguna() {
  const F = '08-pengguna';
  const p = await (await masuk('admin')).newPage();
  await buka(p, '/hrd/pengguna');
  await foto(p, 'pengguna', { folder: F, tampak: 'Pengguna (admin)' });
  const mati = p.getByRole('button', { name: /^Nonaktifkan$/ }).and(p.locator('[disabled]')).first();
  if (await mati.count()) catat({ id: 'pengguna-nonaktifkan-diri-mati', folder: F, tooltip: await judul(mati), tampak: 'title tombol Nonaktifkan pada akun sendiri (teks saja)' });
  await p.getByRole('button', { name: /Tambah pengguna/ }).click();
  await diam(p);
  await foto(p, 'pengguna-tambah', { folder: F, jenis: 'popup', penuh: true, tampak: 'Formulir Tambah pengguna — Buat akun TIDAK ditekan' });
  await p.getByRole('button', { name: /^Tutup$/ }).first().click().catch(() => undefined);
  const atur = p.getByRole('button', { name: /Atur ulang password/ }).last();
  if (await atur.count()) {
    await atur.click();
    await diam(p);
    await foto(p, 'pengguna-atur-ulang-password', { folder: F, jenis: 'tegas', penuh: true, tampak: 'Isian password baru — Simpan TIDAK ditekan' });
    await buka(p, '/hrd/pengguna');
  }
  const non = p.getByRole('button', { name: /^Nonaktifkan$/ }).and(p.locator(':not([disabled])')).last();
  if (await non.count()) {
    await non.click();
    await diam(p);
    await foto(p, 'pengguna-nonaktifkan', { folder: F, jenis: 'tegas', penuh: true, tampak: '"Nonaktifkan akun ini?" — Ya TIDAK ditekan' });
  }
  await p.close();
}

async function akun() {
  const F = '09-akun-saya';
  const p = await (await masuk('admin')).newPage();
  await buka(p, '/hrd/akun');
  await foto(p, 'akun', { folder: F, tampak: 'Akun saya' });
  const pw = p.locator('input[type=password]');
  if ((await pw.count()) >= 3) {
    await pw.nth(0).fill('sandi-lama-contoh');
    await pw.nth(1).fill('sandibaru-contoh-1');
    await pw.nth(2).fill('sandibaru-contoh-2');
    await p.getByRole('button', { name: /Ganti password/ }).click();
    await tunggu(600);
    await foto(p, 'akun-password-tidak-sama', { folder: F, jenis: 'galat', tampak: 'Galat klien "Password baru dan ulangannya tidak sama." (tidak terkirim)' });
  }
  await p.close();
}

async function ponsel() {
  const F = '_ponsel';
  const ctx = await masuk('admin', 390, 844);
  const p = await ctx.newPage();
  for (const [id, u] of [['ponsel-kandidat', '/hrd'], ['ponsel-progress', '/hrd/lamaran'], ['ponsel-surat', '/hrd/surat'], ['ponsel-pengaturan-lowongan', '/hrd/pengaturan-lowongan'], ['ponsel-template-pesan', '/hrd/template-pesan'], ['ponsel-psikotes', '/hrd/psikotes']]) {
    await buka(p, u);
    await foto(p, id, { folder: F, penuh: true, tampak: `${u} di 390×844` });
  }
  await p.locator('header button[aria-haspopup]').last().click();
  await tunggu(400);
  await foto(p, 'ponsel-menu-pengguna', { folder: F, jenis: 'menu', penuh: false, tampak: 'Menu nama di ponsel' });
  const t = await (await tamu(390, 844)).newPage();
  await buka(t, '/hrd/login');
  await foto(t, 'ponsel-login', { folder: F, penuh: true, tampak: 'Login di ponsel' });
  await p.close();
  await t.close();
}

async function peranHrd() {
  const F = '_peran-hrd';
  const p = await (await masuk('hrd')).newPage();
  await buka(p, '/hrd');
  await p.locator('header button[aria-haspopup]').last().click();
  await tunggu(400);
  await foto(p, 'hrd-menu-pengguna', { folder: F, jenis: 'menu', kotak: { x: 900, y: 0, width: 540, height: 320 }, tampak: 'Menu nama sebagai HRD — tanpa "Pengguna"' });
  await buka(p, '/hrd/pengguna');
  await foto(p, 'hrd-pengguna-dialihkan', { folder: F, tampak: `/hrd/pengguna sebagai HRD → dialihkan ke ${new URL(p.url()).pathname}` });
  const lq = data.kandidat?.['psi-siap-ditinjau-lengkap'];
  const hasil = lq?.sessionId ? await hasilId(lq.sessionId) : null;
  const rincian = data.lowongan?.psikotes?.id;
  for (const [id, u] of [
    ['hrd-psikotes-tes', '/hrd/psikotes?tab=tes'],
    ['hrd-psikotes-video', '/hrd/psikotes?tab=video'],
    ['hrd-norma-papi', '/hrd/psikotes/norma/papi?tab=norma'],
    ['hrd-norma-disc-riwayat', '/hrd/psikotes/norma/disc?tab=riwayat'],
    ['hrd-cfit', '/hrd/psikotes/cfit'],
    ['hrd-hasil', hasil ? `/hrd/results/${hasil}` : ''],
    ['hrd-rincian-lowongan', rincian ? `/hrd/pengaturan-lowongan/${rincian}` : ''],
  ] as const) {
    if (!u) {
      tidakTersedia(id, 'data contoh belum ada', F);
      continue;
    }
    await buka(p, u);
    await foto(p, id, { folder: F, tampak: `${u} sebagai HRD (bukan admin)` });
  }
  await buka(p, '/hrd/psikotes/cfit');
  const kunci = p.getByRole('switch').or(p.getByRole('checkbox', { name: /kunci/i })).first();
  if (await kunci.count()) catat({ id: 'hrd-cfit-kunci-mati', folder: F, tooltip: await judul(kunci.locator('xpath=ancestor-or-self::*[@title][1]')), tampak: 'title saklar "Tampilkan kunci" sebagai HRD (teks saja)' });
  await buka(p, '/hrd/pengaturan-lowongan?tab=lowongan');
  await p.getByRole('button', { name: /Cara kerja/ }).click().catch(() => undefined);
  await diam(p);
  await foto(p, 'hrd-lowongan-cara-kerja', { folder: F, jenis: 'popup', gulir: true, tampak: 'Cara kerja Lowongan sebagai HRD (kalimat Hapus/Gabungkan hanya admin)' });
  await p.close();
}

async function hasilId(sessionId: string) {
  const { prisma } = await import('../../src/lib/prisma');
  const r = await prisma.testResult.findFirst({ where: { testAttempt: { testSessionId: sessionId } }, select: { id: true } });
  return r?.id ?? null;
}

async function main() {
  await mulai();
  for (const [k, f] of [['umum', umum], ['kandidat', kandidat], ['surat', surat], ['pengguna', pengguna], ['akun', akun], ['ponsel', ponsel], ['hrd', peranHrd]] as const) {
    if (!BAGIAN.includes(k)) continue;
    console.log(`\n== ${k}`);
    await f().catch((e) => console.log(`  ✗ ${k}: ${String(e).slice(0, 300)}`));
  }
  await selesai();
  process.exit(0);
}
main();
