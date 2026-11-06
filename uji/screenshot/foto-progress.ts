/**
 * Katalog screenshot — Progress rekrutmen (/hrd/lamaran). STAGING SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/foto-progress.ts
 *   TAB=PSIKOTES,LOLOS_CV ... (opsional, sebagian tab)
 *
 * Hanya MEMBUKA: tombol akhir (Kirim, Simpan, Ya …, Tandai, Pindahkan di kaki
 * pop-up) tidak pernah ditekan. Butir menu yang menulis LANGSUNG tanpa pop-up
 * (Batalkan …, Buka lagi) dan tautan keluar (Buka sesinya, Catat …) dipotret di
 * menunya saja, tidak ditekan.
 */
import { buka, catat, diam, foto, judul, masuk, mulai, selesai, siput, tidakTersedia, tunggu } from './_bersama';
import { existsSync, readFileSync } from 'node:fs';
import type { Locator, Page } from 'playwright-core';

const P = '02-progress-rekrutmen';
const TAB: [string, string][] = [
  ['BELUM_SCREENING', '01-inbox'], ['LOLOS_CV', '02-lolos-cv'], ['PSIKOTES', '03-psikotes'], ['TES_TEKNIS', '04-tes-teknis'],
  // 9j: Hasil interview digabung ke Interview (nomor berkas lama dipertahankan).
  ['INTERVIEW', '05-interview'], ['OFFERING', '07-offering'], ['BERGABUNG', '08-bergabung'],
  ['CADANGAN', '09-cadangan'], ['MENGUNDURKAN_DIRI', '10-mengundurkan-diri'], ['TIDAK_LOLOS', '11-tidak-lolos'],
];
const PILIH_TAB = process.env.TAB?.split(',');
const url = (t: string, q = '') => (t === 'BELUM_SCREENING' ? `/hrd/lamaran${q ? `?${q}` : ''}` : `/hrd/lamaran?tab=${t}${q ? `&${q}` : ''}`);
const data = existsSync('uji/hasil/screenshot/_data.json')
  ? (JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8')) as { kandidat: Record<string, { nama: string; tab?: string; keadaan?: string }> })
  : { kandidat: {} };

/** Butir menu yang TIDAK ditekan: menulis langsung, atau tautan keluar halaman. */
const JANGAN_TEKAN = [/^Ya, pindahkan/, /^Batalkan cadangan/, /^Batalkan mengundurkan diri/, /^Buka lagi$/, /^Buka sesinya/, /^Lanjutkan offering/, /^Catat hasil interview/, /^Catat jawaban penawaran/, /^Catat masuk kerja/];
const dialog = (page: Page) => page.locator('[role="dialog"][aria-modal="true"]');
const atas = (page: Page) => dialog(page).last();

async function tutupSemua(page: Page) {
  for (let i = 0; i < 6 && (await dialog(page).count()) > 0; i++) {
    await page.keyboard.press('Escape');
    await tunggu(300);
  }
  // Pop-up yang menolak Esc (sedang mengirim) tidak pernah dibuat di sini; sisa → muat ulang.
  if ((await dialog(page).count()) > 0) await page.reload({ waitUntil: 'domcontentloaded' }).then(() => diam(page));
}

async function klikTeks(scope: Locator | Page, nama: RegExp) {
  const t = scope.getByRole('button', { name: nama }).first();
  if (!(await t.count()) || !(await t.isEnabled().catch(() => false))) return false;
  await t.click();
  await diam(scope instanceof Object && 'page' in scope ? (scope as Locator).page() : (scope as Page), 600);
  return true;
}

// ── tingkat halaman ────────────────────────────────────────────────────────
async function halamanUmum(page: Page) {
  const F = `${P}/00-halaman`;
  await buka(page, '/hrd/lamaran');
  await foto(page, 'progress-kepala', { folder: F, tampak: 'Kepala halaman Progress rekrutmen, bilah 11 tab, saringan, tabel Inbox' });
  const pil = page.getByText('Surat penolakan menyala').first();
  if (await pil.count()) {
    await pil.hover();
    await tunggu(400);
    await foto(page, 'pil-surat-penolakan-menyala', { folder: F, jenis: 'tooltip', tooltip: await judul(pil.locator('xpath=ancestor-or-self::*[@title][1]')), penuh: false });
  } else tidakTersedia('pil-surat-penolakan-menyala', 'pil tidak tampil — penolakan email mati di env staging ini');
  if (await klikTeks(page, /Cara kerja/)) {
    await foto(page, 'cara-kerja', { folder: F, jenis: 'popup', gulir: true, tampak: 'Pop-up "Cara kerja halaman ini"' });
    await tutupSemua(page);
  } else tidakTersedia('cara-kerja', 'tombol Cara kerja tidak tampil (mail/SMTP tidak memenuhi syaratnya)');

  for (const [id, teks, sebab] of [
    ['banner-smtp-belum-diatur', 'Pengiriman email belum diatur', 'staging menahan surat → SMTP dianggap siap; banner hanya muncul tanpa SMTP'],
    ['banner-imap-belum-diisi', 'Pengaturan mailbox belum diisi', ''],
    ['banner-penarikan-gagal', 'Penarikan terakhir gagal', 'penarikan email terakhir tidak gagal'],
    ['catatan-sesi-tanpa-lamaran', 'dibuatkan link tes langsung', 'tidak ada sesi tanpa lamaran di staging'],
    ['kotak-selisih-hitungan', 'tidak terhitung di tab mana pun', 'pengaman: jumlah tab = total (keadaan normal)'],
  ] as const) {
    const el = page.getByText(teks).first();
    if (await el.count()) {
      await el.scrollIntoViewIfNeeded();
      await foto(page, id, { folder: F, jenis: 'halaman', penuh: false, tampak: `Kotak "${teks}…"` });
    } else tidakTersedia(id, sebab || `"${teks}" tidak tampil`, F);
  }

  // Kotak "pengiriman terputus" — dari catatan localStorage; ditanam di peramban uji saja.
  const kunciLs = await page.evaluate(() => Object.keys(localStorage));
  void kunciLs;

  // Input lamaran
  const bukaInput = async () => {
    await buka(page, '/hrd/lamaran');
    await page.getByRole('button', { name: /\+ Input lamaran/ }).click();
    await diam(page, 600);
  };
  await bukaInput();
  await atas(page).getByRole('tab', { name: /Tarik email/ }).click().catch(() => undefined);
  await diam(page);
  await foto(page, 'input-lamaran-tarik-email', { folder: F, jenis: 'popup', tampak: 'Input lamaran — tab Tarik email' });
  await atas(page).getByRole('tab', { name: /Ketik manual/ }).click();
  await diam(page);
  await foto(page, 'input-lamaran-ketik-inbox', { folder: F, jenis: 'popup', gulir: true, tampak: 'Ketik manual — tahap Inbox' });
  const d = atas(page);
  await d.getByText(/^Lolos CV$/).first().click().catch(() => undefined);
  await diam(page);
  await foto(page, 'input-lamaran-ketik-lolos-cv', { folder: F, jenis: 'popup', gulir: true, tampak: 'Ketik manual — tahap Lolos CV' });
  await d.getByText(/^Psikotes$/).first().click().catch(() => undefined);
  await diam(page);
  await foto(page, 'input-lamaran-validasi', { folder: F, jenis: 'galat', gulir: true, tampak: 'Tahap Psikotes, isian kosong → daftar masalah, Simpan mati' });
  await d.locator('input').filter({ hasText: '' }).first();
  // Label TambahManual tidak terikat ke isiannya — dicari lewat placeholder/type.
  const PETA: [RegExp, string][] = [
    [/^Nama/, 'input[placeholder="Budi Santoso"]'],
    [/^Email/, 'input[type="email"]'],
    [/No\. HP/, 'input[placeholder="0812…"]'],
    [/Tanggal masuk/, 'input[type="date"]'],
  ];
  const isi = async (label: RegExp, nilai: string) => {
    const sel = PETA.find(([r]) => r.source === label.source)?.[1];
    const el = sel ? d.locator(sel).first() : d.getByLabel(label).first();
    if (await el.count()) await el.fill(nilai).catch(() => undefined);
  };
  await isi(/^Nama/, 'Contoh SS Formulir');
  await isi(/^Email/, 'ss.formulir@contoh.test');
  await isi(/No\. HP/, '081234567890');
  await isi(/Tanggal masuk/, new Date().toISOString().slice(0, 10));
  const selPosisi = d.locator('select').filter({ has: page.locator('option', { hasText: /Psikotes Lima Tes/ }) }).first();
  if (await selPosisi.count()) await selPosisi.selectOption({ label: (await selPosisi.locator('option', { hasText: /Psikotes Lima Tes/ }).first().innerText()).trim() });
  await diam(page);
  await foto(page, 'input-lamaran-ketik-psikotes-email', { folder: F, jenis: 'popup', gulir: true, tampak: 'Ketik manual — tahap Psikotes lewat Email, posisi dipilih' });
  await foto(page, 'input-lamaran-periksa-lagi', { folder: F, jenis: 'popup', tampak: 'Kotak "Periksa lagi sebelum disimpan" (lihat gulir dari gambar sebelumnya)' });
  const sumber = d.locator('select').filter({ has: page.locator('option', { hasText: 'Lainnya' }) }).first();
  if (await sumber.count()) {
    await sumber.selectOption({ label: 'Lainnya' }).catch(() => undefined);
    await diam(page);
    await foto(page, 'input-lamaran-sumber-lainnya', { folder: F, jenis: 'popup', gulir: true, tampak: 'Sumber = Lainnya → isian "Sumbernya dari mana"' });
  }
  const wa = d.getByText(/^WhatsApp$/).first();
  if (await wa.count()) {
    await wa.click().catch(() => undefined);
    await isi(/No\. HP/, '0812 (WA)');
    await diam(page);
    await foto(page, 'input-lamaran-nomor-tak-terbaca', { folder: F, jenis: 'galat', gulir: true, tampak: 'Psikotes lewat WhatsApp, nomor "0812 (WA)" tak terbaca' });
    await isi(/No\. HP/, '081234567890');
    await diam(page);
    await foto(page, 'input-lamaran-ketik-psikotes-wa', { folder: F, jenis: 'popup', gulir: true, tampak: 'Psikotes lewat WhatsApp — peringatan & naskah WA' });
    await d.getByText(/^Email$/).first().click().catch(() => undefined);
  }
  if (sumber.count && (await sumber.count())) await sumber.selectOption({ index: 1 }).catch(() => undefined);
  if (await klikTeks(d, /^Simpan & jalankan/)) {
    await foto(page, 'input-lamaran-konfirmasi-kirim', { folder: F, jenis: 'tegas', tampak: 'Penegasan "Simpan & kirim undangan psikotes?" — TIDAK ditekan' });
  } else tidakTersedia('input-lamaran-konfirmasi-kirim', 'tombol Simpan & jalankan mati (isian belum lengkap menurut pemeriksa)', F);
  await tutupSemua(page);

  // Duplikat: email lamaran yang SUDAH ada → server menjawab 409, tidak menulis.
  const ada = Object.values(data.kandidat).find((k) => k.nama?.includes('inbox-baru'));
  await bukaInput();
  await atas(page).getByRole('tab', { name: /Ketik manual/ }).click();
  await diam(page);
  if (ada) {
    const d2 = atas(page);
    const em = (await import('node:fs')).readFileSync('uji/hasil/screenshot/_data.json', 'utf8');
    const email = (JSON.parse(em).kandidat['inbox-baru'] as { email: string }).email;
    await d2.locator('input[placeholder="Budi Santoso"]').first().fill('Contoh SS Duplikat').catch(() => undefined);
    await d2.locator('input[type="email"]').first().fill(email).catch(() => undefined);
    const s = d2.locator('select').filter({ has: page.locator('option', { hasText: 'Referensi' }) }).first();
    if (await s.count()) await s.selectOption({ label: 'Referensi' }).catch(() => undefined);
    if (await klikTeks(d2, /^Simpan$/)) {
      await tunggu(1500);
      if (await page.getByText(/Pakai lamaran ini/).count()) await foto(page, 'input-lamaran-duplikat', { folder: F, jenis: 'tegas', gulir: true, tampak: 'Kotak duplikat (409) — Pakai lamaran ini / Buat lamaran baru terpisah TIDAK ditekan' });
      else tidakTersedia('input-lamaran-duplikat', 'kotak duplikat tidak muncul', F);
    }
  }
  await tutupSemua(page);

  await bukaInput();
  await atas(page).getByRole('tab', { name: /CSV Glints/ }).click();
  await diam(page);
  await foto(page, 'input-lamaran-csv-glints', { folder: F, jenis: 'popup', gulir: true, tampak: 'Input lamaran — tab CSV Glints' });
  const file = atas(page).locator('input[type=file]').first();
  if (await file.count()) {
    await file.setInputFiles({ name: 'contoh-glints.csv', mimeType: 'text/csv', buffer: Buffer.from('Full Name,Email,Phone,Job Title,Applied At\nContoh SS Glints Satu,ss.glints1@contoh.test,081200000001,Staff Gudang,2026-10-20\nContoh SS Glints Dua,ss.glints2@contoh.test,081200000002,Staff Gudang,2026-10-21\n') });
    await diam(page);
    await foto(page, 'input-lamaran-csv-pemetaan', { folder: F, jenis: 'popup', gulir: true, tampak: 'CSV dipilih (lokal) → pemetaan kolom + pratinjau; Impor TIDAK ditekan' });
    await file.setInputFiles({ name: 'bukan.csv', mimeType: 'text/csv', buffer: Buffer.from('') });
    await diam(page);
    await foto(page, 'input-lamaran-csv-tak-terbaca', { folder: F, jenis: 'galat', tampak: 'Berkas kosong → "tidak terbaca sebagai CSV"' });
  }
  await tutupSemua(page);
}

// ── per tab ───────────────────────────────────────────────────────────────
type Butir = { teks: string; mati: boolean; judul: string };

async function bacaMenu(page: Page): Promise<{ panel: Locator; butir: Butir[] } | null> {
  const panel = page.locator('div[style*="position: fixed"].shadow-lg').last();
  if (!(await panel.count())) return null;
  const butir = await panel.evaluate((p) =>
    Array.from(p.querySelectorAll('button, a')).map((e) => ({
      teks: (e as HTMLElement).innerText.replace(/\s+/g, ' ').trim(),
      mati: (e as HTMLButtonElement).disabled === true || e.getAttribute('aria-disabled') === 'true',
      judul: e.getAttribute('title') ?? '',
    })),
  );
  return { panel, butir };
}

async function perTab(page: Page, tab: string, folder: string) {
  const F = `${P}/${folder}`;
  console.log(`\n== ${tab}`);
  await buka(page, url(tab, 'ukuran=100'));
  await foto(page, `${tab}-halaman`, { folder: F, tampak: `Tab ${tab} — semua baris (ukuran 100)` });

  // saringan & chip
  const kosong = (await page.locator('tbody tr').filter({ hasText: /Belum ada lamaran|Tidak ada lamaran yang menunggu/ }).count()) > 0;
  if (kosong) await foto(page, `${tab}-kosong`, { folder: F, jenis: 'kosong', tampak: 'Keadaan kosong tab ini' });
  for (const [q, id, sebab] of [
    ['posisi=belum-dipetakan', `${tab}-saring-belum-dipetakan`, ''],
    ['posisi=lowongan-ditutup', `${tab}-saring-lowongan-ditutup`, ''],
    ['ukuran=50', `${tab}-ukuran-50`, ''],
    ['hal=2', `${tab}-halaman-2`, 'tab ini ≤ 20 baris — tidak ada halaman 2'],
  ] as const) {
    await buka(page, url(tab, q));
    const isiKosong = (await page.locator('tbody tr').filter({ hasText: /Belum ada lamaran/ }).count()) > 0;
    if (q === 'hal=2' && isiKosong) {
      tidakTersedia(id, sebab, F);
      continue;
    }
    await foto(page, id, { folder: F, jenis: 'chip', tampak: `?${q}${isiKosong ? ' (hasilnya kosong)' : ''}` });
    if (isiKosong && !kosong) await foto(page, `${tab}-kosong`, { folder: F, jenis: 'kosong', tampak: `Keadaan kosong (lewat ?${q})` }).catch(() => undefined);
  }
  if (tab === 'BELUM_SCREENING' || tab === 'TIDAK_LOLOS') {
    await buka(page, url(tab, 'urut=lama'));
    await foto(page, `${tab}-urut-lama`, { folder: F, jenis: 'chip', tampak: 'Terlama dulu' });
    const c = page.getByRole('link', { name: /Terlama dulu/ }).or(page.getByRole('button', { name: /Terlama dulu/ })).first();
    if (await c.count()) catat({ id: `${tab}-urut-tooltip`, folder: F, tidak: undefined, tooltip: await judul(c), tampak: 'title chip urut (teks saja)' });
  }
  if (tab === 'LOLOS_CV') for (const d of ['baru', 'lama']) {
    await buka(page, url(tab, `dibuka=${d}`));
    await foto(page, `LOLOS_CV-dibuka-${d}`, { folder: F, jenis: 'chip', tampak: `Urutkan: ${d === 'baru' ? 'Terakhir dibuka dulu' : 'Paling lama dibuka dulu'}` });
  }
  if (tab === 'LOLOS_CV' || tab === 'PSIKOTES') {
    const ks = tab === 'LOLOS_CV' ? ['BELUM_DIKIRIM', 'MENUNGGU_WA', 'MENUNGGU_KANDIDAT', 'SIAP_DITINJAU', 'KEDALUWARSA'] : ['BELUM_DIKIRIM', 'MENUNGGU_KANDIDAT', 'SIAP_DITINJAU', 'KEDALUWARSA', 'LINK_BARU_BELUM_DIKIRIM'];
    for (const k of ks) {
      await buka(page, url(tab, `keadaan=${k}`));
      await foto(page, `${tab}-chip-${k}`, { folder: F, jenis: 'chip', tampak: `Chip keadaan ${k}` });
    }
  }
  if (tab === 'TIDAK_LOLOS') for (const a of ['TEKNIS_BELUM_SESUAI', 'PERNAH_MENDAFTAR', 'BERKAS_TIDAK_LENGKAP', 'SESI_DIBATALKAN', 'TANPA']) {
    await buka(page, url(tab, `alasan=${a}`));
    await foto(page, `TIDAK_LOLOS-alasan-${a}`, { folder: F, jenis: 'chip', tampak: `Chip alasan ${a}` });
  }

  // menu ⋯ — satu gambar per KOMBINASI isi menu (+ tombol utama)
  await buka(page, url(tab, 'ukuran=100'));
  const tombolMenu = page.getByRole('button', { name: /^Tindakan lain untuk / });
  const n = await tombolMenu.count();
  const kombinasi = new Map<string, { nama: string; butir: Butir[]; utama: string }>();
  for (let i = 0; i < n; i++) {
    const t = tombolMenu.nth(i);
    const nama = ((await t.getAttribute('aria-label')) ?? '').replace('Tindakan lain untuk ', '');
    const baris = t.locator('xpath=ancestor::tr[1]');
    const utama = (await t.locator('xpath=..').locator('button, a').first().innerText().catch(() => '')).trim();
    await t.scrollIntoViewIfNeeded();
    await t.click();
    await tunggu(350);
    const m = await bacaMenu(page);
    if (!m) continue;
    const tanda = `${utama === '' ? '-' : utama}|${m.butir.map((b) => `${b.teks}${b.mati ? '(mati)' : ''}`).join('·')}`;
    if (!kombinasi.has(tanda)) {
      kombinasi.set(tanda, { nama, butir: m.butir, utama });
      const kb = (await baris.boundingBox())!;
      const km = (await m.panel.boundingBox())!;
      const x = 0, y = Math.max(0, Math.min(kb.y, km.y) - 8);
      const tinggi = Math.min(900 - y, Math.max(kb.y + kb.height, km.y + km.height) - y + 8);
      const nomor = kombinasi.size;
      const mati = m.butir.filter((b) => b.mati);
      await foto(page, `${tab}-menu-kombinasi-${nomor}`, {
        folder: F,
        jenis: 'menu',
        kotak: { x, y, width: 1440, height: tinggi },
        tambahan: true,
        keadaan: `baris "${nama}"`,
        pemicu: 'tombol ⋯',
        tampak: `Tombol utama "${utama || '(tidak ada)'}"; menu: ${m.butir.map((b) => b.teks + (b.mati ? ' [mati]' : '')).join(' · ')}`,
        tooltip: mati.map((b) => `${b.teks}: ${b.judul}`).join(' | ') || undefined,
      });
      for (const b of mati) if (b.judul) catat({ id: `${tab}-tooltip-${siput(b.teks)}-${nomor}`, folder: F, tooltip: b.judul, tampak: `title "${b.teks}" (mati) — tooltip bawaan peramban, tidak tertangkap gambar; lihat menu-kombinasi-${nomor}`, tambahan: true });
    }
    await page.keyboard.press('Escape');
    await t.click().catch(() => undefined); // tutup kalau masih terbuka
    await tunggu(150);
    if (await page.locator('div[style*="position: fixed"].shadow-lg').count()) await page.mouse.click(5, 5);
  }
  console.log(`  ${kombinasi.size} kombinasi menu dari ${n} baris`);
  if (n === 0) tidakTersedia(`${tab}-menu-kombinasi`, 'tab tanpa baris berisi menu ⋯', F);

  // pop-up dari tombol utama & butir menu — sekali per label per tab
  const sudah = new Set<string>();
  for (const { nama, butir, utama } of kombinasi.values()) {
    const label = [utama, ...butir.filter((b) => !b.mati).map((b) => b.teks)].filter(Boolean);
    for (const l of label) {
      if (sudah.has(l) || JANGAN_TEKAN.some((r) => r.test(l))) continue;
      sudah.add(l);
      await bukaDariBaris(page, tab, F, nama, l, l === utama);
    }
  }

  await massal(page, tab, F);
}

async function barisDari(page: Page, nama: string) {
  return page.getByRole('button', { name: `Tindakan lain untuk ${nama}` }).locator('xpath=ancestor::tr[1]');
}

async function bukaDariBaris(page: Page, tab: string, F: string, nama: string, label: string, utama: boolean) {
  await buka(page, url(tab, 'ukuran=100'));
  const baris = await barisDari(page, nama);
  if (!(await baris.count())) return;
  await baris.scrollIntoViewIfNeeded();
  if (utama) {
    await baris.getByRole('button', { name: label, exact: true }).or(baris.getByRole('link', { name: label, exact: true })).first().click();
  } else {
    await page.getByRole('button', { name: `Tindakan lain untuk ${nama}` }).click();
    await tunggu(300);
    await page.locator('div[style*="position: fixed"].shadow-lg').last().getByText(label, { exact: true }).first().click();
  }
  await diam(page, 900);
  const id = `${tab}-popup-${siput(label)}`;
  if ((await dialog(page).count()) === 0) {
    // Panel di bawah baris (Kirim tautan ujian) atau tidak terjadi apa-apa.
    await foto(page, id, { folder: F, jenis: 'popup', penuh: false, tambahan: true, keadaan: `baris "${nama}"`, pemicu: label, tampak: `Sesudah menekan "${label}" (tanpa jendela — panel di halaman)` });
    return;
  }
  await foto(page, id, { folder: F, jenis: 'popup', gulir: true, tambahan: true, keadaan: `baris "${nama}"`, pemicu: label, tampak: `Pop-up dari "${label}"` });
  await dalamPopup(page, tab, F, nama, label);
  await tutupSemua(page);
}

/** Langkah di dalam pop-up: tab, saklar, penegasan, pop-up di atas pop-up. */
async function dalamPopup(page: Page, tab: string, F: string, nama: string, label: string) {
  const d = atas(page);
  const ket = (s: string) => ({ folder: F, tambahan: true, keadaan: `baris "${nama}"`, pemicu: `${label} → ${s}` });
  const teksD = (await d.innerText().catch(() => '')).slice(0, 4000);

  // Tinjau hasil / penilaian: semua tab di dalamnya.
  const tabs = d.getByRole('tab');
  const nt = await tabs.count();
  if (nt > 0 && /Hasil psikotes|Tinjau/.test(teksD + label)) {
    const sub = `${F}/popup-${siput(label)}`;
    for (let i = 0; i < nt; i++) {
      const t = tabs.nth(i);
      const nm = (await t.innerText()).replace(/\s+/g, ' ').trim();
      await t.click();
      await diam(page, 800);
      await foto(page, `${tab}-${siput(label)}-tab-${siput(nm)}`, { ...ket(`tab ${nm}`), folder: sub, jenis: 'popup', gulir: true, tampak: `${label} — tab "${nm}" (Ringkasan)` });
      const jw = atas(page).getByRole('button', { name: /^Jawaban$/ }).first();
      if (await jw.count()) {
        await jw.click();
        await diam(page, 1500);
        await foto(page, `${tab}-${siput(label)}-tab-${siput(nm)}-jawaban`, { ...ket(`tab ${nm} → Jawaban`), folder: sub, jenis: 'popup', gulir: true, tampak: `${label} — tab "${nm}" tampilan Jawaban` });
        const kisi = atas(page).locator('button').filter({ hasText: /^\d{1,3}$/ }).first();
        if (/kraepelin/i.test(nm) && (await kisi.count())) {
          await kisi.click();
          await diam(page);
          await foto(page, `${tab}-${siput(label)}-kraepelin-panel-soal`, { ...ket('Jawaban → klik satu soal'), folder: sub, jenis: 'popup', tampak: 'Kraepelin — panel satu soal' });
        }
        const lihat = atas(page).getByRole('button', { name: /Lihat \d+ soal ini/ }).first();
        await atas(page).getByRole('button', { name: /^Ringkasan$/ }).first().click().catch(() => undefined);
        await diam(page);
        if (await lihat.count()) {
          await lihat.click();
          await diam(page);
          await foto(page, `${tab}-${siput(label)}-cfit-lihat-soal`, { ...ket('Lihat N soal ini'), folder: sub, jenis: 'popup', tampak: 'CFIT — saringan kunci ganda kurang huruf' });
          await atas(page).getByRole('button', { name: /^Ringkasan$/ }).first().click().catch(() => undefined);
        }
      }
    }
    if (await klikTeks(atas(page), /^Kirim hasil ke user/)) {
      await foto(page, `${tab}-${siput(label)}-kirim-ke-user`, { ...ket('Kirim hasil ke user'), folder: sub, jenis: 'popup', gulir: true, tampak: 'Pop-up "Kirim hasil ke user departemen pengguna" — Kirim/Cabut TIDAK ditekan' });
      const cb = atas(page).locator('input[type=checkbox]').first();
      if ((await cb.count()) && !(await cb.isChecked())) await cb.check().catch(() => undefined);
      if (await klikTeks(atas(page), /^Kirim ke \d+ user/)) await foto(page, `${tab}-${siput(label)}-tegas-kirim-ke-user`, { ...ket('Kirim ke N user'), folder: sub, jenis: 'tegas', tampak: 'Penegasan "Kirim hasil …?" — Ya TIDAK ditekan' });
      await page.keyboard.press('Escape');
      await tunggu(300);
      if ((await dialog(page).count()) > 1) await page.keyboard.press('Escape');
      await tunggu(300);
    }
    if (await klikTeks(atas(page), /^Pindahkan ke /)) {
      await foto(page, `${tab}-${siput(label)}-tegas-lolos`, { ...ket('Pindahkan ke …'), folder: sub, jenis: 'tegas', tampak: 'Penegasan "Pindahkan ke …?" — Ya TIDAK ditekan' });
      await page.keyboard.press('Escape');
      await tunggu(300);
    }
    await tidakLolosDiAtas(page, tab, sub, nama, label);
    return;
  }

  // Tinjau jawaban / Catat keputusan WA
  if (/Jawaban screening|Catat keputusan/.test(teksD + label)) {
    if (await klikTeks(d, /^(Lanjut ke|Pindahkan ke)/)) {
      if ((await dialog(page).count()) > 1) {
        await foto(page, `${tab}-${siput(label)}-tegas-lanjut`, { ...ket('Lanjut ke …'), jenis: 'tegas', tampak: 'Penegasan "Lanjut ke …?" — Ya TIDAK ditekan' });
        await page.keyboard.press('Escape');
        await tunggu(300);
      } else {
        // "Lanjut" di Tinjau jawaban menulis langsung — dicatat kalau sempat terjadi.
        catat({ id: `${tab}-${siput(label)}-lanjut-tertekan`, folder: F, tampak: 'PERINGATAN: Lanjut ditekan tanpa penegasan', tambahan: true });
      }
    }
    await tidakLolosDiAtas(page, tab, F, nama, label);
    return;
  }

  // Jendela Tidak lolos (dari menu)
  if (/^Tidak lolos/.test(label)) {
    await langkahTidakLolos(page, tab, F, nama, label);
    return;
  }

  // Jendela kirim (prescreening / link psikotes / link baru)
  if (/^Kirim/.test(label) && (await d.getByText(/Saluran|Kirim lewat|Penerima/).count())) {
    if (await klikTeks(d, /^Sunting pesan/)) await foto(page, `${tab}-${siput(label)}-sunting`, { ...ket('Sunting pesan'), jenis: 'popup', gulir: true, tampak: 'Penyunting pesan per lowongan' });
    const waBtn = d.getByRole('radio', { name: /WhatsApp/ }).or(d.getByRole('button', { name: /^WhatsApp$/ })).first();
    if ((await waBtn.count()) && (await waBtn.isEnabled())) {
      await waBtn.click();
      await diam(page);
      await foto(page, `${tab}-${siput(label)}-whatsapp`, { ...ket('Saluran WhatsApp'), jenis: 'popup', gulir: true, tampak: 'Saluran WhatsApp — antrean (Siapkan antrean TIDAK ditekan)' });
      await d.getByRole('radio', { name: /Email/ }).or(d.getByRole('button', { name: /^Email$/ })).first().click().catch(() => undefined);
      await diam(page);
    }
    if (await klikTeks(d, /^Kirim \d+ email/)) {
      await foto(page, `${tab}-${siput(label)}-tegas`, { ...ket('Kirim N email'), jenis: 'tegas', tampak: 'KonfirmasiKirim — "Ya, kirim sekarang" TIDAK ditekan' });
    }
    return;
  }

  // Jadwal interview
  if (/jadwal/i.test(teksD.slice(0, 200) + label)) {
    for (const s of ['WhatsApp', 'Sudah dikabari di luar aplikasi']) {
      const b = d.getByRole('button', { name: new RegExp(`^${s}`) }).or(d.getByRole('radio', { name: new RegExp(s) })).first();
      if (await b.count()) {
        await b.click();
        await diam(page);
        await foto(page, `${tab}-${siput(label)}-${siput(s)}`, { ...ket(s), jenis: 'popup', gulir: true, tampak: `Jadwal interview — kabar: ${s}` });
      }
    }
    await d.getByRole('button', { name: /^Email$/ }).or(d.getByRole('radio', { name: /Email/ })).first().click().catch(() => undefined);
    const tgl = d.locator('input[type=date]').first();
    if (await tgl.count()) await tgl.fill(new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)).catch(() => undefined);
    await diam(page);
    if (await klikTeks(d, /^Simpan & kirim undangan/)) await foto(page, `${tab}-${siput(label)}-tegas`, { ...ket('Simpan & kirim undangan'), jenis: 'tegas', tampak: 'Penegasan "Simpan jadwal & kirim undangan?" — TIDAK ditekan' });
    return;
  }

  // Detail kandidat → Edit (9h butir 4, 30 Oktober 2026)
  if (/Detail kandidat/.test(label) && (await klikTeks(d, /^Edit$/))) {
    await foto(page, `${tab}-detail-edit`, { ...ket('Edit'), jenis: 'popup', gulir: true, tampak: 'Edit data & posisi — Simpan perubahan TIDAK ditekan' });
  }
}

async function langkahTidakLolos(page: Page, tab: string, F: string, nama: string, label: string) {
  const d = atas(page);
  const ket = (s: string) => ({ folder: F, tambahan: true, keadaan: `baris "${nama}"`, pemicu: `${label} → ${s}` });
  await foto(page, `${tab}-${siput(label)}-galat-kosong`, { ...ket('belum memilih apa pun'), jenis: 'galat', tampak: 'Jendela Tidak lolos — kaki "Alasan belum dipilih"/"Posisi belum dipilih"' });
  for (const s of ['WhatsApp', 'Tidak dikabari']) {
    const b = d.getByRole('button', { name: new RegExp(`^${s}`) }).or(d.getByRole('radio', { name: new RegExp(s) })).first();
    if (await b.count()) {
      await b.click();
      await diam(page);
      await foto(page, `${tab}-${siput(label)}-${siput(s)}`, { ...ket(s), jenis: 'popup', gulir: true, tampak: `Tidak lolos — kabar: ${s}` });
    }
  }
  await d.getByRole('button', { name: /^Email$/ }).or(d.getByRole('radio', { name: /^Email/ })).first().click().catch(() => undefined);
  for (const sel of await d.locator('select').all()) {
    const opsi = await sel.locator('option').allInnerTexts();
    const pilih = opsi.findIndex((o, i) => i > 0 && !/^—/.test(o.trim()));
    if (pilih > 0) await sel.selectOption({ index: pilih }).catch(() => undefined);
  }
  await diam(page);
  if (await klikTeks(d, /^Periksa sebelum menandai/)) await foto(page, `${tab}-${siput(label)}-tegas-email`, { ...ket('Periksa sebelum menandai…'), jenis: 'tegas', tampak: 'Konfirmasi terakhir Tidak lolos (daftar, alasan, kabar, centang) — TIDAK ditekan' });
}

async function tidakLolosDiAtas(page: Page, tab: string, F: string, nama: string, label: string) {
  const t = atas(page).getByRole('button', { name: /^Tidak lolos$/ }).last();
  if (!(await t.count())) return;
  if (!(await t.isEnabled())) {
    catat({ id: `${tab}-${siput(label)}-tidak-lolos-mati`, folder: F, tooltip: await judul(t), tampak: 'Tombol Tidak lolos di pop-up MATI — title-nya dicatat', tambahan: true });
    return;
  }
  const sebelum = await dialog(page).count();
  await t.click();
  await diam(page, 800);
  if ((await dialog(page).count()) > sebelum) {
    await foto(page, `${tab}-${siput(label)}-tidak-lolos-di-atas`, { folder: F, jenis: 'tegas', tambahan: true, keadaan: `baris "${nama}"`, pemicu: `${label} → Tidak lolos`, tampak: 'Jendela Tidak lolos DI ATAS pop-up tinjauan' });
    await langkahTidakLolos(page, tab, F, nama, `${label}-tidak-lolos`);
  }
}

/** Bilah tindakan massal + pop-up tiap tombolnya. */
async function massal(page: Page, tab: string, F: string) {
  await buka(page, url(tab, 'ukuran=100'));
  const cb = page.locator('tbody input[type=checkbox]:not(:disabled)');
  const n = await cb.count();
  if (n === 0) return;
  for (let i = 0; i < Math.min(2, n); i++) await cb.nth(i).check();
  await diam(page, 500);
  await foto(page, `${tab}-bilah-massal`, { folder: F, jenis: 'massal', penuh: false, tambahan: true, tampak: `Bilah tindakan massal — ${Math.min(2, n)} dicentang` });
  const bilah = page.locator('div').filter({ hasText: /\d+ dipilih/ }).last();
  const tombol = (await bilah.getByRole('button').allInnerTexts()).map((t) => t.trim()).filter((t) => t && !/^Batal pilih/.test(t));
  for (const t of tombol) {
    await buka(page, url(tab, 'ukuran=100'));
    const c2 = page.locator('tbody input[type=checkbox]:not(:disabled)');
    for (let i = 0; i < Math.min(2, await c2.count()); i++) await c2.nth(i).check();
    await diam(page, 400);
    await page.getByRole('button', { name: t, exact: true }).last().click().catch(() => undefined);
    await diam(page, 900);
    const ada = (await dialog(page).count()) > 0;
    await foto(page, `${tab}-massal-${siput(t)}`, { folder: F, jenis: ada ? 'popup' : 'galat', gulir: ada, tambahan: true, pemicu: `centang 2 → ${t}`, tampak: ada ? `Pop-up massal "${t}"` : `Sesudah "${t}" — pesan/galat di halaman` });
    if (ada) {
      const d = atas(page);
      if (/Kirim .*\d+ email|Kirim ke \d+ kandidat|Kirim \d+ surat/.test(await d.innerText())) {
        if (await klikTeks(d, /^(Kirim \d+ email|Kirim ke \d+ kandidat|Kirim \d+ surat)/)) await foto(page, `${tab}-massal-${siput(t)}-tegas`, { folder: F, jenis: 'tegas', tambahan: true, tampak: `Penegasan massal "${t}" — Ya TIDAK ditekan` });
      }
      if (/^Cadangan$/.test(t)) {
        /* Penegasan Cadangan massal sudah dipotret di atas (pop-up-nya adalah penegasan). */
      }
    }
    await tutupSemua(page);
  }
}

async function main() {
  await mulai();
  const ctx = await masuk('admin');
  const page = await ctx.newPage();
  if (!PILIH_TAB || PILIH_TAB.includes('HALAMAN')) await halamanUmum(page);
  for (const [tab, folder] of TAB) {
    if (PILIH_TAB && !PILIH_TAB.includes(tab)) continue;
    try {
      await perTab(page, tab, folder);
    } catch (e) {
      console.log(`  ✗ ${tab}: ${String(e).slice(0, 300)}`);
      catat({ id: `${tab}-galat-skrip`, folder: `${P}/${folder}`, tidak: `skrip berhenti di tab ini: ${String(e).slice(0, 200)}`, tambahan: true });
      await tutupSemua(page).catch(() => undefined);
    }
  }
  await selesai();
}
main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
