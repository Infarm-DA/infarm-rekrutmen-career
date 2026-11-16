/**
 * Katalog screenshot — butir susulan yang belum tertangkap putaran utama.
 * STAGING SAJA, surat ditahan.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/foto-susulan.ts
 */
import { BASE, buka, catat, diam, foto, judul, masuk, mulai, selesai, tamu, tidakTersedia, tunggu } from './_bersama';
import { readFileSync } from 'node:fs';
import type { Locator, Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';

const P = '02-progress-rekrutmen';
const data = JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8'));
const K = (l: string) => data.kandidat[l] as { nama: string; sLink?: string; sessionId?: string; lamaranId?: string };
const dialog = (p: Page) => p.locator('[role="dialog"][aria-modal="true"]');
const atas = (p: Page) => dialog(p).last();
/** Kotak tanggal IsianTanggal (src/app/_ui/IsianTanggal.tsx:82) — teks dd/mm/yyyy. */
const TANGGAL = 'input[placeholder="dd/mm/yyyy"]';
const esc = async (p: Page, n = 5) => {
  for (let i = 0; i < n && (await dialog(p).count()); i++) {
    await p.keyboard.press('Escape');
    await tunggu(300);
  }
};
async function tekan(s: Locator | Page, nama: RegExp) {
  const b = s.getByRole('button', { name: nama }).first();
  if (!(await b.count()) || !(await b.isEnabled().catch(() => false))) return false;
  await b.click();
  await tunggu(900);
  return true;
}
const baris = (p: Page, nama: string) => p.locator('tbody tr').filter({ hasText: nama }).first();

/** Tinjau hasil kandidat lima tes: semua tab, Ringkasan & Jawaban, panel soal, saringan. */
async function tinjauLengkap(p: Page) {
  const F = `${P}/03-psikotes/popup-tinjau-hasil-lengkap`;
  const k = K('psi-siap-ditinjau-lengkap');
  await buka(p, '/hrd/lamaran?tab=PSIKOTES&ukuran=100');
  const b = baris(p, k.nama);
  await b.scrollIntoViewIfNeeded();
  await b.getByRole('button', { name: /^Tinjau hasil$/ }).click();
  await diam(p, 1500);
  await foto(p, 'tinjau-hasil', { folder: F, jenis: 'popup', tampak: `Tinjau hasil — ${k.nama} (prescreening + 5 tes)` });
  const tabs = atas(p).getByRole('tab');
  const n = await tabs.count();
  for (let i = 0; i < n; i++) {
    const t = tabs.nth(i);
    const nm = (await t.innerText()).replace(/\s+/g, ' ').trim();
    const kunci = /Prescreening/.test(nm) ? 'prescreening' : /PAPI/.test(nm) ? 'papi' : /DISC/.test(nm) ? 'disc' : /Belbin/.test(nm) ? 'belbin' : /Kraepelin/.test(nm) ? 'kraepelin' : /CFIT/.test(nm) ? 'cfit' : /form/i.test(nm) ? 'hasil-form' : /Ujian/i.test(nm) ? 'ujian-tulis' : 'lain';
    await t.click();
    await diam(p, 1200);
    await foto(p, `tinjau-hasil-tab-${kunci}-ringkasan`, { folder: F, jenis: 'popup', gulir: true, tampak: `Tab "${nm}" — Ringkasan` });
    const jw = atas(p).getByRole('button', { name: /^Jawaban$/ }).first();
    if (!(await jw.count())) continue;
    if (kunci === 'papi') {
      const faktor = atas(p).locator('button').filter({ hasText: /^[A-Z] [A-Z]?/ }).first();
      const nama = atas(p).locator('table button').first();
      const sasaran = (await nama.count()) ? nama : faktor;
      if (await sasaran.count()) {
        await sasaran.click();
        await diam(p, 1500);
        await foto(p, 'tinjau-hasil-papi-saring-faktor', { folder: F, jenis: 'popup', gulir: true, tampak: 'Klik nama faktor PAPI → Jawaban tersaring "penyumbang faktor"' });
        await atas(p).getByRole('button', { name: /^Ringkasan$/ }).first().click().catch(() => undefined);
        await diam(p);
      }
    }
    await jw.click();
    await diam(p, 2000);
    await foto(p, `tinjau-hasil-tab-${kunci}-jawaban`, { folder: F, jenis: 'popup', gulir: true, tampak: `Tab "${nm}" — Jawaban` });
    if (kunci === 'kraepelin') {
      const sel = atas(p).locator('button').filter({ hasText: /^\d{1,3}$/ }).nth(3);
      if (await sel.count()) {
        await sel.click();
        await diam(p);
        await foto(p, 'tinjau-hasil-kraepelin-panel-soal', { folder: F, jenis: 'popup', gulir: true, tampak: 'Kraepelin Jawaban — panel satu soal (kotak 5×5, kunci, jeda)' });
      }
    }
    await atas(p).getByRole('button', { name: /^Ringkasan$/ }).first().click().catch(() => undefined);
    await diam(p);
    if (kunci === 'cfit' && (await tekan(atas(p), /Lihat \d+ soal ini/))) {
      await foto(p, 'tinjau-hasil-cfit-lihat-soal-kunci-ganda', { folder: F, jenis: 'popup', gulir: true, tampak: 'CFIT — "Lihat N soal ini" → saringan kunci ganda kurang huruf' });
      await atas(p).getByRole('button', { name: /^Ringkasan$/ }).first().click().catch(() => undefined);
    }
  }
  await esc(p);
}

/** Tinjau jawaban (prescreening lewat aplikasi) → Tidak lolos di atasnya. */
async function tinjauJawaban(p: Page) {
  const F = `${P}/02-lolos-cv`;
  const k = K('lcv-aplikasi-siap');
  await buka(p, '/hrd/lamaran?tab=LOLOS_CV&ukuran=100');
  await baris(p, k.nama).getByRole('button', { name: /^Tinjau jawaban$/ }).click();
  await diam(p, 1500);
  await foto(p, 'tinjau-jawaban', { folder: F, jenis: 'popup', tampak: `Tinjau jawaban prescreening — ${k.nama}` });
  await foto(p, 'tinjau-jawaban-gulir', { folder: F, jenis: 'popup', gulir: true, tampak: 'Tinjau jawaban — isi bergulir' });
  const t = atas(p).getByRole('button', { name: /^Tidak lolos$/ }).last();
  if ((await t.count()) && (await t.isEnabled())) {
    await t.click();
    await diam(p, 900);
    await foto(p, 'tinjau-jawaban-tidak-lolos-di-atas', { folder: F, jenis: 'tegas', tampak: 'Jendela Tidak lolos DI ATAS Tinjau jawaban — tidak dikirim' });
  } else catat({ id: 'tinjau-jawaban-tidak-lolos-di-atas', folder: F, tooltip: await judul(t), tidak: `tombol Tidak lolos di Tinjau jawaban mati: "${await judul(t)}"` });
  await esc(p);
  // Sudah menolak SoW → lencana amber di pop-up.
  const k2 = K('lcv-aplikasi-tidak-bersedia');
  await buka(p, '/hrd/lamaran?tab=LOLOS_CV&ukuran=100');
  const tb = baris(p, k2.nama).getByRole('button', { name: /^Tinjau jawaban$/ });
  if (await tb.count()) {
    await tb.click();
    await diam(p, 1500);
    await foto(p, 'tinjau-jawaban-sow-tidak-bersedia', { folder: F, jenis: 'popup', gulir: true, tampak: 'Tinjau jawaban — kandidat "tidak bersedia" SoW (kotak amber)', tambahan: true });
    await esc(p);
  }
}

/** Galat tindakan massal: campuran mode, campuran lowongan, sudah ada hasil. */
async function massalGalat(p: Page) {
  const centang = async (tab: string, nama: string[]) => {
    await buka(p, `/hrd/lamaran?tab=${tab}&ukuran=100`);
    for (const n of nama) await p.getByRole('checkbox', { name: `Pilih ${n}` }).check().catch(() => undefined);
    await tunggu(400);
  };
  await centang('LOLOS_CV', [K('lcv-wa-belum').nama, K('lcv-aplikasi-belum').nama]);
  await p.getByRole('button', { name: /Kirim prescreening…/ }).last().click();
  await diam(p, 900);
  await foto(p, '02-lolos-cv-massal-campur-mode-galat', { folder: `${P}/02-lolos-cv`, jenis: 'galat', penuh: false, tampak: 'Massal: WA + aplikasi dicentang → "mencampur dua cara prescreening"' });
  await esc(p);
  await centang('PSIKOTES', [K('psi-siap-ditinjau-lengkap').nama, K('psi-selesai-papi').nama]);
  await p.getByRole('button', { name: /^Tidak lolos…/ }).last().click();
  await diam(p, 900);
  await foto(p, '03-psikotes-massal-tidak-lolos-sudah-ada-hasil-galat', { folder: `${P}/03-psikotes`, jenis: 'galat', penuh: false, tampak: 'Massal Tidak lolos pada yang sudah punya hasil → ditolak dengan nama' });
  await esc(p);
  await centang('PSIKOTES', [K('psi-siap-ditinjau-lengkap').nama, K('psi-selesai-papi').nama]);
  await p.getByRole('button', { name: /Kirim hasil ke user…/ }).last().click();
  await diam(p, 900);
  await foto(p, '03-psikotes-massal-kirim-hasil-campur-lowongan-galat', { folder: `${P}/03-psikotes`, jenis: 'galat', penuh: false, tampak: 'Kirim hasil massal dua lowongan berbeda → ditolak' });
  await esc(p);
}

/** Input lamaran: Psikotes lewat WhatsApp + nomor tak terbaca. */
async function inputWa(p: Page) {
  const F = `${P}/00-halaman`;
  await buka(p, '/hrd/lamaran');
  await p.getByRole('button', { name: /\+ Input lamaran/ }).click();
  await diam(p);
  const d = atas(p);
  await d.getByRole('tab', { name: /Ketik manual/ }).click();
  await diam(p);
  await d.getByText(/^Psikotes$/).first().click();
  await tunggu(400);
  const sel = d.locator('select').filter({ has: p.locator('option', { hasText: /Psikotes Lima Tes/ }) }).first();
  await sel.selectOption({ label: (await sel.locator('option', { hasText: /Psikotes Lima Tes/ }).first().innerText()).trim() });
  await d.locator('input[placeholder="Budi Santoso"]').fill('Contoh SS Formulir WA');
  await d.locator('input[type="email"]').first().fill('ss.formulirwa@contoh.test');
  // Isian tanggal = IsianTanggal (teks dd/mm/yyyy; input[type=date] di sebelahnya tersembunyi) — T120.
  await d.locator(TANGGAL).first().fill(new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/'));
  // "Kirim link lewat" = <select> EMAIL/WA (TambahManual.tsx:741).
  await d.locator('select').filter({ has: p.locator('option[value="WA"]') }).first().selectOption('WA');
  await d.locator('input[placeholder="0812…"]').fill('0812 (WA)');
  await diam(p);
  await foto(p, 'input-lamaran-nomor-tak-terbaca', { folder: F, jenis: 'galat', gulir: true, tampak: 'Psikotes lewat WhatsApp, nomor "0812 (WA)" tak terbaca → Simpan mati' });
  await d.locator('input[placeholder="0812…"]').fill('081234567890');
  await diam(p);
  await foto(p, 'input-lamaran-ketik-psikotes-wa', { folder: F, jenis: 'popup', gulir: true, tampak: 'Psikotes lewat WhatsApp — peringatan WA & naskah; "Simpan & siapkan pesan WhatsApp" TIDAK ditekan' });
  await esc(p);
}

async function lainProgress(p: Page) {
  // Antrean WhatsApp tersimpan (butir DISIAPKAN_WA milik uji.admin).
  await buka(p, '/hrd/lamaran?tab=PSIKOTES');
  const ant = p.getByRole('button', { name: /Antrean WhatsApp/ }).first();
  if (await ant.count()) {
    await ant.click();
    await diam(p, 1200);
    await foto(p, 'antrean-wa', { folder: `${P}/03-psikotes`, jenis: 'popup', gulir: true, tampak: 'Antrean WhatsApp tersimpan — Siapkan pesan/Buka WhatsApp TIDAK ditekan' });
    await esc(p);
  } else tidakTersedia('antrean-wa', 'tombol "Antrean WhatsApp" tidak muncul — tidak ada butir DISIAPKAN_WA yang masih layak milik akun ini', `${P}/02-lolos-cv`);
  // Inbox kosong lewat saringan lowongan tanpa kandidat Inbox.
  await buka(p, `/hrd/lamaran?posisi=${data.lowongan['tanpa-tes'].id}`);
  await foto(p, 'BELUM_SCREENING-kosong', { folder: `${P}/01-inbox`, jenis: 'kosong', tampak: 'Inbox kosong (saringan lowongan tanpa kandidat Inbox)' });
  // Tooltip CV & cek nama (teks title).
  await buka(p, '/hrd/lamaran');
  const cv = p.locator('tbody td [title]').filter({ hasText: /\.pdf|\.doc|CV|Pelaksa/ }).first();
  if (await cv.count()) catat({ id: 'cv-nama-terpotong', folder: `${P}/01-inbox`, tooltip: await judul(cv), tampak: 'title nama berkas CV terpotong (teks saja)' });
  const cek = p.locator('[title]').filter({ hasText: /^cek nama$/ }).first();
  if (await cek.count()) catat({ id: 'lencana-cek-nama', folder: `${P}/01-inbox`, tooltip: await judul(cek), tampak: 'title lencana "cek nama" (teks saja)' });
}

async function rincianSusulan(p: Page) {
  const F = '05-pengaturan-lowongan/03-rincian-lowongan';
  p.on('dialog', (d) => d.accept().catch(() => undefined));
  await buka(p, `/hrd/pengaturan-lowongan/${data.lowongan.wa.id}`);
  const kuota = p.getByText(/Jumlah (yang )?dicari/).first().locator('xpath=following::input[1]');
  if (await kuota.count()) {
    await kuota.fill('0');
    const angg = p.getByText(/Anggaran/).first().locator('xpath=following::input');
    if ((await angg.count()) >= 2) {
      await angg.nth(0).fill('9.000.000');
      await angg.nth(1).fill('5.000.000');
    }
    await tunggu(500);
    await foto(p, 'rincian-galat-kuota-anggaran', { folder: F, jenis: 'galat', tampak: 'Kuota 0 & anggaran min > maks → pesan galat (lokal, tidak disimpan)' });
  } else tidakTersedia('rincian-galat-kuota-anggaran', 'isian "Jumlah yang dicari" tidak ditemukan', F);
  await buka(p, `/hrd/pengaturan-lowongan/${data.lowongan.psikotes.id}`);
  // Kartu tes = <button aria-pressed> (KartuPilih, RincianLowongan.tsx), judulnya
  // nama tes dari database + samaran — dicari /CFIT/, bukan "Tes CFIT" tetap (T120).
  // Paket yang sudah punya penerima link TERKUNCI (9i C1): kartunya mati, dan
  // keadaan itu dicatat dengan sebab yang benar, bukan "tidak ditemukan".
  const cfit = p.locator('button[aria-pressed]').filter({ hasText: /CFIT/ }).first();
  if ((await cfit.count()) && (await cfit.isDisabled())) {
    tidakTersedia('rincian-simpan-paket-berubah', 'paket psikotes lowongan ini terkunci (sudah ada penerima link, 9i C1) — tidak dibuka lewat jalan darurat', F);
  } else if (await cfit.count()) {
    await cfit.click();
    await tunggu(400);
    if (await tekan(p, /^Simpan perubahan$/)) {
      if (await dialog(p).count()) await foto(p, 'rincian-simpan-paket-berubah', { folder: F, jenis: 'tegas', tampak: '"Paket psikotes berubah" — Simpan perubahan (kaki modal) TIDAK ditekan' });
      else catat({ id: 'rincian-simpan-paket-berubah', folder: F, tidak: 'PERHATIAN: tersimpan tanpa modal penegasan' });
      await esc(p);
    }
  } else tidakTersedia('rincian-simpan-paket-berubah', 'pilihan Tes CFIT di Rincian tidak ditemukan', F);
}

async function lainnya(p: Page) {
  // Simulasi — mode rekam video (lokal).
  await buka(p, '/hrd/psikotes?tab=simulasi');
  await p.getByText(/Rekam video instruksi/).first().click();
  await tunggu(500);
  await foto(p, 'psikotes-simulasi-rekam-video', { folder: '07-psikotes/03-simulasi', tampak: 'Mode Rekam video dipilih (lokal) — Mulai simulasi TIDAK ditekan' });
  // Coba isi seperti kandidat → ringkasan (semua lokal).
  for (const [j, peran] of [['prescreening', 'PRESCREENING'], ['tes-teknis', 'UJIAN'], ['data-diri', 'FORM']] as const) {
    const akar = await prisma.screeningForm.findFirst({ where: { peran, akarId: null, arsipPada: null }, select: { id: true } });
    if (!akar) continue;
    await buka(p, `/hrd/pengaturan-lowongan/dokumen/${akar.id}`);
    // Prescreening: tombol "Coba isi" hanya ada di pratinjau "Lewat aplikasi".
    await tekan(p, /^Lewat aplikasi$/);
    const coba = p.getByRole('button', { name: /Coba isi seperti kandidat/ });
    await coba.waitFor({ timeout: 90_000 });
    await coba.click();
    await diam(p);
    for (let langkah = 0; langkah < 6; langkah++) {
      const d = atas(p);
      for (const el of await d.locator(`input[type=text]:not(${TANGGAL}), input:not([type]), textarea`).all()) if (!(await el.inputValue().catch(() => 'x'))) await el.fill('Contoh isian').catch(() => undefined);
      for (const el of await d.locator('input[type=email]').all()) await el.fill('kandidat@contoh.test').catch(() => undefined);
      for (const el of await d.locator('input[type=tel]').all()) await el.fill('081234567890').catch(() => undefined);
      for (const el of await d.locator(TANGGAL).all()) await el.fill('16/11/2026').catch(() => undefined);
      for (const el of await d.locator('input[type=url]').all()) await el.fill('https://contoh.test').catch(() => undefined);
      for (const el of await d.locator('select').all()) await el.selectOption({ index: 1 }).catch(() => undefined);
      for (const el of await d.locator('input[type=radio]').all()) await el.check().catch(() => undefined);
      for (const el of await d.locator('input[type=checkbox]').all()) await el.check().catch(() => undefined);
      for (const b of await d.getByRole('button', { name: /^Ya$/ }).all()) await b.click().catch(() => undefined);
      for (const el of await d.locator(`input[inputmode=numeric]:not(${TANGGAL})`).all()) await el.fill('5000000').catch(() => undefined);
      if (await tekan(d, /^Kirim jawaban$/)) break;
      if (!(await tekan(d, /^Lanjut$/))) break;
    }
    if (await p.getByText(/Simulasi selesai/).count()) await foto(p, `penyunting-${j}-coba-ringkasan`, { folder: '05-pengaturan-lowongan/02-dokumen', jenis: 'popup', gulir: true, tampak: 'Coba isi — ringkasan "Simulasi selesai — tidak ada yang terkirim"' });
    else {
      await foto(p, `penyunting-${j}-coba-ringkasan`, { folder: '05-pengaturan-lowongan/02-dokumen', jenis: 'galat', gulir: true, tampak: 'Coba isi — isian otomatis belum lolos pemeriksa (keadaan terakhir)' });
    }
    await esc(p);
  }
}

/** Formulir data diri /s sampai Terkirim — hanya tautan Contoh SS (izin pemilik). */
async function formulirTerkirim(t: Page) {
  const F = '11-kandidat-screening';
  const s = K('int-terjadwal').sLink;
  if (!s) return tidakTersedia('s-terkirim', 'tautan data diri contoh tidak ada', F);
  await buka(t, new URL(s).pathname);
  for (let i = 0; i < 8; i++) {
    const m = t.locator('main');
    for (const el of await m.locator(`input[type=text]:not(${TANGGAL}), input:not([type]), textarea`).all()) if (!(await el.inputValue().catch(() => 'x'))) await el.fill('Contoh isian').catch(() => undefined);
    for (const el of await m.locator(TANGGAL).all()) await el.fill('01/01/1998').catch(() => undefined);
    for (const el of await m.locator('input[type=tel]').all()) await el.fill('081234567890').catch(() => undefined);
    for (const el of await m.locator('select').all()) await el.selectOption({ index: 1 }).catch(() => undefined);
    for (const el of await m.locator('input[type=radio]').all()) await el.check().catch(() => undefined);
    // Isian rupiah (berawalan "Rp") wajib angka saja.
    for (const el of await m.locator('xpath=.//*[normalize-space(text())="Rp"]/following::input[1]').all()) await el.fill('5000000').catch(() => undefined);
    if (await t.getByRole('button', { name: /\+ Tambah baris/ }).count()) {
      if (!(await t.getByText(/Baris 2/).count())) {
        await t.getByRole('button', { name: /\+ Tambah baris/ }).click();
        await tunggu(400);
        await foto(t, 's-data-diri-kelompok-berulang', { folder: F, tampak: 'Kelompok berulang — "+ Tambah baris" → Baris 2 (lokal)' });
        continue;
      }
    }
    if (await t.getByRole('button', { name: /^(Kirim jawaban|Saya setuju)/ }).count()) {
      await foto(t, 's-data-diri-langkah-terakhir', { folder: F, tampak: 'Formulir data diri — langkah terakhir sebelum kirim', tambahan: true });
      await t.getByRole('button', { name: /^(Kirim jawaban|Saya setuju)/ }).first().click();
      await diam(t, 2000);
      break;
    }
    if (!(await tekan(t, /^Lanjut/))) break;
    await diam(t);
  }
  if (await t.getByText(/^Terkirim$/).count()) await foto(t, 's-terkirim', { folder: F, tampak: 'Kartu "Terkirim" sesudah formulir data diri dikirim (tautan Contoh SS)' });
  else await foto(t, 's-terkirim', { folder: F, jenis: 'galat', tampak: 'Formulir belum terkirim — keadaan terakhir (isian otomatis ditolak pemeriksa)' });
}

/** Tab "Hasil form" — kandidat interview yang formulir data dirinya sudah dikirim. */
async function hasilForm(p: Page) {
  const F = `${P}/05-interview`;
  const k = K('int-terjadwal');
  await buka(p, '/hrd/lamaran?tab=INTERVIEW&ukuran=100');
  const b = baris(p, k.nama);
  await p.getByRole('button', { name: `Tindakan lain untuk ${k.nama}` }).click();
  await tunggu(400);
  await p.locator('div[style*="position: fixed"].shadow-lg').last().getByText(/^Tinjau/).first().click();
  await diam(p, 1500);
  const tab = atas(p).getByRole('tab', { name: /form/i }).first();
  if (await tab.count()) {
    await tab.click();
    await diam(p, 1500);
    await foto(p, 'tinjau-hasil-tab-hasil-form-ringkasan', { folder: F, jenis: 'popup', gulir: true, tampak: `Tab "Hasil form" — formulir data diri ${k.nama}` });
  } else tidakTersedia('tinjau-hasil-tab-hasil-form-ringkasan', 'tab Hasil form tidak muncul', F);
  void b;
  await esc(p);
}

async function main() {
  await mulai();
  const p = await (await masuk('admin')).newPage();
  const t = await (await tamu()).newPage();
  for (const [n, f] of [
    ['tinjau lengkap', () => tinjauLengkap(p)],
    ['tinjau jawaban', () => tinjauJawaban(p)],
    ['massal galat', () => massalGalat(p)],
    ['input WA', () => inputWa(p)],
    ['lain progress', () => lainProgress(p)],
    ['rincian', () => rincianSusulan(p)],
    ['lainnya', () => lainnya(p)],
    ['formulir', () => formulirTerkirim(t)],
    ['hasil form', () => hasilForm(p)],
  ] as const) {
    if (process.env.BAGIAN && !process.env.BAGIAN.split(',').includes(n)) continue;
    console.log(`\n== ${n}`);
    await f().catch(async (e) => {
      console.log(`  ✗ ${n}: ${String(e).slice(0, 250)}`);
      await esc(p);
    });
  }
  void BASE;
  await selesai();
  await prisma.$disconnect();
  process.exit(0);
}
main();
