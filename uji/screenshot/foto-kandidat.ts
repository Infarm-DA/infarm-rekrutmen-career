/**
 * Katalog screenshot — halaman kandidat /t, /s, dan user /u. STAGING SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/foto-kandidat.ts
 *   BAGIAN=t,runner,s,u
 *
 * Runner tes memakai sesi SIMULASI milik uji.admin (Psikotes → Simulasi), bukan
 * sesi kandidat contoh. Jawaban untuk keadaan "semua terjawab" dikirim lewat API
 * kandidat lalu halaman dimuat ulang. Tombol kirim akhir hanya ditekan di
 * simulasi dan di tautan "Contoh SS" (diizinkan pemilik, 30 Oktober 2026).
 */
import { BASE, buka, catat, catatData, diam, foto, masuk, mulai, selesai, tamu, tidakTersedia, tunggu } from './_bersama';
import { existsSync, readFileSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';
import { buildCandidateLink, issueCandidateToken } from '../../src/lib/candidate-token';
import { buildScreeningLink, issueScreeningToken } from '../../src/lib/screening-token';
import { buildResultLink, issueResultToken, rebuildResultLink } from '../../src/lib/hasil-token';

const BAGIAN = (process.env.BAGIAN ?? 't,runner,s,u').split(',');
const data = existsSync('uji/hasil/screenshot/_data.json') ? JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8')) : { kandidat: {} };
type R = { link?: string; ttLink?: string; sLink?: string; uLink?: string; sessionId?: string; nama?: string; email?: string };
const K = (l: string) => (data.kandidat?.[l] ?? {}) as R;
const jalur = (u?: string) => (u ? new URL(u).pathname : '');
const rusak = (u: string) => u.slice(0, -6) + 'AAAAAA';
const dialog = (p: Page) => p.locator('[role="dialog"][aria-modal="true"]');

async function tekan(p: Page, nama: RegExp) {
  const b = p.getByRole('button', { name: nama }).first();
  if (!(await b.count()) || !(await b.isEnabled().catch(() => false))) return false;
  await b.click();
  await diam(p, 800);
  return true;
}

async function halamanT(p: Page) {
  const F = '10-kandidat-tes';
  const tampil = async (id: string, u: string | undefined, tampak: string) => {
    if (!u) return tidakTersedia(id, 'tautan contoh tidak ada di _data.json', F);
    await buka(p, u);
    await foto(p, id, { folder: F, tampak });
  };
  await tampil('t-tidak-sah', jalur(rusak(K('psi-menunggu').link ?? '')), 'Tanda tangan rusak → "Link tidak valid"');
  await tampil('t-tidak-ditemukan', jalur(buildCandidateLink(issueCandidateToken().publicToken)), 'Token sah tanpa baris → "Link tidak ditemukan"');
  await tampil('t-kedaluwarsa', jalur(K('psi-kedaluwarsa-belum-mulai').link), 'Sesi lewat batas');
  await tampil('t-dibatalkan', jalur(K('tl-sesi-dibatalkan').link), 'Sesi dibatalkan');
  await tampil('t-selesai-semua', jalur(K('psi-siap-ditinjau-lengkap').link ?? K('psi-selesai-papi').link), 'Seluruh test sudah selesai');
  await tampil('t-pembuka-belum-isi-profil', jalur(K('psi-menunggu').link), 'Pembuka — formulir data diri belum diisi (tes terkunci)');
  await tampil('t-pembuka-siap', jalur(K('psi-profil-diisi').link), 'Pembuka — siap, tiap tes "Mulai"');
  await tampil('t-pembuka-satu-berjalan', jalur(K('psi-mengerjakan').link), 'Pembuka — satu tes sedang dikerjakan, lainnya terkunci');
  const pr = K('psi-menunggu').link;
  if (pr) {
    await buka(p, `${jalur(pr)}/profile`);
    await foto(p, 't-profil', { folder: F, tampak: 'Formulir data diri — Simpan & lanjut TIDAK ditekan' });
    const pend = p.locator('select').filter({ has: p.locator('option', { hasText: 'Lainnya' }) }).first();
    if (await pend.count()) {
      await pend.selectOption({ label: 'Lainnya' });
      for (const [sel, v] of [['input[name=fullName]', 'Contoh SS Profil'], ['input[type=email]', 'ss.profil@contoh.test'], ['input[type=tel]', '081234567890'], ['input[type=date]', '1998-01-01']] as const) await p.locator(sel).first().fill(v).catch(() => undefined);
      await p.locator('select').filter({ has: p.locator('option', { hasText: /Perempuan|Laki/ }) }).first().selectOption({ index: 1 }).catch(() => undefined);
      await foto(p, 't-profil-pendidikan-lainnya', { folder: F, jenis: 'halaman', tampak: 'Pendidikan Lainnya → kotak keterangan', tambahan: true });
      await tekan(p, /Simpan & lanjut/);
      await foto(p, 't-profil-validasi', { folder: F, jenis: 'galat', tampak: 'Galat klien "Tuliskan pendidikan terakhir Anda…" — tidak terkirim' });
    }
  }
  // Petunjuk tiap tes (NOT_STARTED) dari kandidat yang profilnya sudah diisi.
  const s = K('psi-profil-diisi').sessionId;
  if (s) {
    const at = await prisma.testAttempt.findMany({ where: { testSessionId: s }, orderBy: { sequence: 'asc' }, select: { id: true, testDefinition: { select: { code: true } } } });
    const nama: Record<string, string> = { PAPI: 'papi', DISC: 'disc', BELBIN: 'belbin', KRAEPELIN_KOTAK: 'kraepelin', CFIT: 'cfit' };
    for (const a of at) {
      await buka(p, `${jalur(K('psi-profil-diisi').link)}/test/${a.id}`);
      await foto(p, `t-petunjuk-${nama[a.testDefinition.code]}`, { folder: F, tampak: `Petunjuk ${a.testDefinition.code} — "Mulai tes sekarang" TIDAK ditekan` });
    }
  }
  const dn = K('psi-menunggu').link;
  if (dn) {
    await buka(p, `${jalur(dn)}/done`);
    await foto(p, 't-selesai-terkirim', { folder: F, tampak: 'Halaman selesai — Jawaban terkirim' });
    await buka(p, `${jalur(dn)}/done?reason=timeup`);
    await foto(p, 't-selesai-waktu-habis', { folder: F, tampak: 'Halaman selesai — Waktu habis' });
  }
}

/** Sesi simulasi milik admin; mengembalikan link /t. */
async function simulasiBaru(p: Page, testCodes: string[], mode: 'SAMA_PERSIS' | 'REKAM_VIDEO', isiFormulir: boolean) {
  const r = await p.request.post(`${BASE}/api/hrd/simulasi`, { data: { action: 'MULAI', testCodes, mode, isiFormulir } });
  const teks = await r.text();
  const link = /https?:\/\/[^"\s]+\/t\/[^"\s]+/.exec(teks)?.[0];
  if (!link) {
    console.log(`  ✗ simulasi ${testCodes.join(',')}: ${r.status()} ${teks.slice(0, 200)}`);
    return null;
  }
  catatData('simulasi', { testCodes, mode, isiFormulir, link: link.slice(0, 60) + '…' });
  return link;
}

async function attempts(link: string) {
  const token = jalur(link).split('/t/')[1];
  const tokenId = token.split('.')[0];
  const s = await prisma.testSession.findFirstOrThrow({ where: { tokenId }, select: { attempts: { orderBy: { sequence: 'asc' }, select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } } } } });
  return { token, attempts: s.attempts };
}

/** Mengisi seluruh soal satu attempt lewat API kandidat (tanpa kirim). */
async function jawabSemua(p: Page, token: string, a: { id: string; testDefinitionId: string; testDefinition: { code: string } }, batas?: number) {
  const items = await prisma.testItem.findMany({ where: { testDefinitionId: a.testDefinitionId }, orderBy: { itemNumber: 'asc' }, select: { id: true, options: { select: { optionKey: true } } } });
  const soal = batas ? items.slice(0, batas) : items;
  const api = `${BASE}/api/candidate/${token}/attempt/${a.id}/answer`;
  const kirimJawab = (testItemId: string, answer: unknown) => p.request.post(api, { data: { testItemId, answer, timeSpentMs: 500 } });
  const kode = a.testDefinition.code;
  if (kode === 'KRAEPELIN_KOTAK') {
    for (let i = 0; i < soal.length; i++) await kirimJawab(soal[i].id, (i + 1) % 4 === 0 && i < 124 ? { pindah: true } : { angka: i % 10 });
    return;
  }
  let i = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (i < soal.length) {
        const s = soal[i++];
        const o = s.options.map((x) => x.optionKey);
        if (kode === 'PAPI') await kirimJawab(s.id, { choice: o[0] });
        else if (kode === 'DISC') await kirimJawab(s.id, { most: o[0], least: o[1] });
        else if (kode === 'BELBIN') await kirimJawab(s.id, { allocations: { [o[0]]: 4, [o[1]]: 3, [o[2]]: 2, [o[3]]: 1 } });
      }
    }),
  );
}

async function runner(p: Page) {
  const F = '10-kandidat-tes';
  // Sesi tanpa lowongan → posisi bisa diketik (simulasi isiFormulir=true). Dibuat dari
  // konteks HRD yang sudah login (route simulasi butuh sesi HRD).
  const sim = await simulasiBaru(p, ['PAPI'], 'SAMA_PERSIS', true);
  if (sim) {
    await buka(p, `${jalur(sim)}/profile`);
    await foto(p, 't-profil-posisi-belum-dicatat', { folder: F, tampak: 'Formulir data diri tanpa lowongan — "Posisi Anda belum dicatat"' });
  }
  const link = await simulasiBaru(p, ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'], 'SAMA_PERSIS', false);
  if (!link) return tidakTersedia('t-soal-papi', 'simulasi gagal dibuat', F);
  const { token, attempts: at } = await attempts(link);
  const nama: Record<string, string> = { PAPI: 'papi', DISC: 'disc', BELBIN: 'belbin', KRAEPELIN_KOTAK: 'kraepelin', CFIT: 'cfit' };
  for (const a of at) {
    const n = nama[a.testDefinition.code];
    const u = `${jalur(link)}/test/${a.id}`;
    await buka(p, u);
    if (!(await tekan(p, /Mulai tes sekarang/))) {
      tidakTersedia(`t-soal-${n}`, 'tombol Mulai tidak ada (tes lain sedang berjalan?)', F);
      continue;
    }
    await diam(p, 1500);
    if (n === 'cfit') {
      await cfitAlur(p, u);
      continue;
    }
    await foto(p, `t-soal-${n}`, { folder: F, tampak: `Runner ${a.testDefinition.code} — soal pertama (simulasi sama persis)` });
    if (n === 'papi') {
      // Koneksi terputus: peramban offline sampai /time gagal beberapa kali.
      await p.context().setOffline(true);
      for (let i = 0; i < 12 && !(await p.getByText(/Koneksi ke server terganggu/).count()); i++) await tunggu(5000);
      if (await p.getByText(/Koneksi ke server terganggu/).count()) await foto(p, 't-koneksi-terganggu', { folder: F, penuh: false, tampak: 'Bilah "Koneksi ke server terganggu…"' });
      else tidakTersedia('t-koneksi-terganggu', 'bilah tidak muncul dalam 60 detik offline', F);
      await p.context().setOffline(false);
    }
    if (n === 'kraepelin') {
      if (await p.getByRole('button', { name: /Aktifkan suara aba-aba/ }).count()) await foto(p, 't-kraepelin-aktifkan-suara', { folder: F, penuh: false, tampak: 'Tombol "Aktifkan suara aba-aba" (peramban menahan suara)' });
      else tidakTersedia('t-kraepelin-aktifkan-suara', 'peramban uji tidak menahan suara — tombol tidak muncul', F);
      await jawabSemua(p, token, a);
      await buka(p, u);
      await foto(p, 't-kraepelin-semua-dikerjakan', { folder: F, tampak: '130 soal terjawab → "Semua soal sudah dikerjakan" + Kirim jawaban' });
      await tekan(p, /^Kirim jawaban$/); // simulasi — diizinkan
      await p.waitForURL(/\/done/, { timeout: 60_000 }).catch(() => undefined);
      await diam(p, 1000);
      continue;
    }
    await jawabSemua(p, token, a);
    await buka(p, u);
    await foto(p, `t-soal-${n}-lengkap`, { folder: F, tampak: `${a.testDefinition.code} — semua terisi, tombol hijau "Selesai & kirim"` });
    await tekan(p, /Selesai & kirim/); // simulasi — diizinkan
    // Tunggu kirimannya tuntas: tes berikutnya terkunci selama yang ini masih berjalan.
    await p.waitForURL(/\/done/, { timeout: 60_000 }).catch(() => undefined);
    await diam(p, 1500);
    if (n === 'papi') {
      await foto(p, 't-selesai-masih-ada-tes', { folder: F, tampak: 'Halaman selesai sesudah PAPI — "Masih ada N test" + Lanjut', tambahan: true });
      await buka(p, jalur(link));
      await foto(p, 't-pembuka-campuran', { folder: F, tampak: 'Pembuka — satu tes Selesai, sisanya Mulai' });
    }
  }
  // Rekam video: LATIHAN, tanpa waktu, Selesai latihan.
  const rv = await simulasiBaru(p, ['KRAEPELIN_KOTAK', 'CFIT_CONTOH'], 'REKAM_VIDEO', false);
  if (rv) {
    const { attempts: at2 } = await attempts(rv);
    for (const a of at2) {
      const u = `${jalur(rv)}/test/${a.id}`;
      await buka(p, u);
      await tekan(p, /Mulai tes sekarang/);
      await diam(p, 1500);
      if (a.testDefinition.code === 'KRAEPELIN_KOTAK') {
        await foto(p, 't-soal-kraepelin-rekam-video', { folder: F, tampak: 'Kraepelin simulasi rekam video — LATIHAN, "Selesai latihan"' });
        await tekan(p, /Selesai latihan/);
      } else {
        await tekan(p, /Mulai bagian 1/);
        await foto(p, 't-cfit-rekam-video', { folder: F, tampak: 'CFIT contoh, rekam video — "Waktunya tidak berjalan di latihan"' });
      }
    }
  }
}

async function cfitAlur(p: Page, u: string) {
  const F = '10-kandidat-tes';
  await foto(p, 't-cfit-layar-bagian-1', { folder: F, tampak: 'CFIT — layar instruksi bagian 1 (waktu belum berjalan)' });
  for (let bagian = 1; bagian <= 4; bagian++) {
    if (!(await tekan(p, new RegExp(`Mulai bagian ${bagian}`)))) break;
    await diam(p, 1500);
    if (bagian === 1) {
      await foto(p, 't-cfit-soal-bagian-1', { folder: F, tampak: 'CFIT bagian 1 berjalan' });
      if (await tekan(p, /Perbesar gambar/)) {
        await foto(p, 't-cfit-perbesar', { folder: F, jenis: 'popup', tampak: 'Gambar diperbesar' });
        await p.keyboard.press('Escape');
        await tunggu(300);
      }
    }
    if (bagian === 2) {
      await p.locator('main button').filter({ hasText: /^[A-E]$/ }).first().click().catch(() => undefined);
      await tunggu(400);
      await foto(p, 't-cfit-soal-bagian-2-dua-huruf', { folder: F, tampak: 'CFIT bagian 2 — pilih dua huruf (satu terisi)' });
    }
    for (let i = 0; i < 16 && !(await p.getByRole('button', { name: /^(Lanjut ke bagian|Kirim jawaban)/ }).count()); i++) {
      if (!(await tekan(p, /^Berikutnya/))) break;
    }
    const akhir = bagian === 4;
    if (await tekan(p, akhir ? /^Kirim jawaban/ : /^Lanjut ke bagian/)) {
      await foto(p, akhir ? 't-cfit-tegas-kirim' : bagian === 1 ? 't-cfit-tegas-lanjut' : `t-cfit-tegas-lanjut-${bagian}`, { folder: F, jenis: 'tegas', tampak: akhir ? 'Penegasan "Kirim seluruh jawaban…?" + nomor soal belum lengkap' : `Penegasan "Tutup bagian ${bagian} dan lanjut…?"`, tambahan: bagian > 1 && !akhir });
      if (akhir) {
        await tekan(p, /Batal, saya periksa lagi/);
        break;
      }
      await tekan(p, /^Ya, lanjut ke bagian/);
      await diam(p, 1500);
      if (bagian === 1) await foto(p, 't-cfit-layar-bagian-2', { folder: F, tampak: 'CFIT — layar instruksi bagian 2 sesudah bagian 1 ditutup' });
    }
  }
  void u;
}

async function halamanS(p: Page) {
  const F = '11-kandidat-screening';
  const tampil = async (id: string, u: string | undefined, tampak: string) => {
    if (!u) return tidakTersedia(id, 'tautan contoh tidak ada di _data.json', F);
    await buka(p, u);
    await foto(p, id, { folder: F, tampak });
  };
  await tampil('s-tidak-sah', jalur(rusak(K('lcv-aplikasi-menunggu').sLink ?? '')), 'Tautan /s rusak');
  await tampil('s-tidak-ditemukan', jalur(buildScreeningLink(issueScreeningToken().publicToken)), 'Token sah tanpa baris');
  await tampil('s-kedaluwarsa', jalur(K('lcv-aplikasi-kedaluwarsa').sLink), 'Tautan prescreening kedaluwarsa');
  await tampil('s-sudah-setuju', jalur(K('lcv-aplikasi-siap').sLink), 'Sudah dijawab — setuju');
  await tampil('s-sudah-tidak-bersedia', jalur(K('lcv-aplikasi-tidak-bersedia').sLink), 'Sudah dijawab — tidak bersedia');
  await tampil('s-prescreening', jalur(K('lcv-aplikasi-menunggu').sLink), 'Prescreening lewat aplikasi (ber-SoW) — kirim TIDAK ditekan');
  await foto(p, 's-prescreening-sow', { folder: F, tampak: 'SoW di akhir halaman prescreening (gambar halaman penuh yang sama)' });
  if (await tekan(p, /Saya setuju|Kirim jawaban/)) await foto(p, 's-prescreening-galat', { folder: F, jenis: 'galat', tampak: 'Kirim tanpa isi → galat merah (ditolak klien)' });
  const tolak = p.getByRole('button', { name: /tidak bersedia/i }).last();
  if (await tolak.count()) {
    await tolak.click();
    await tunggu(500);
    await foto(p, 's-tidak-bersedia', { folder: F, jenis: 'tegas', tampak: 'Penegasan "Yakin?" tidak bersedia — Ya TIDAK ditekan' });
  }
  // Alur gabung (9i): tes teknis di /t/<token>/tes-teknis, bukan tautan /s/ (T119).
  await tampil('s-ujian', jalur(K('tt-dikirim').ttLink ?? K('tt-dikirim').sLink), 'Ujian tulis (tes teknis)');
  const dd = K('int-terjadwal').sLink;
  if (dd) {
    await buka(p, jalur(dd));
    await foto(p, 's-data-diri-langkah-1', { folder: F, tampak: 'Formulir data diri — langkah 1' });
    if (await tekan(p, /^Lanjut/)) await foto(p, 's-data-diri-galat-langkah', { folder: F, jenis: 'galat', tampak: 'Lanjut tanpa isi → galat (tidak menyimpan)' });
    // Isi langkah 1 lalu Lanjut (menyimpan sementara — tautan Contoh SS).
    for (const el of await p.locator('main input[type=text], main textarea').all()) if (!(await el.inputValue())) await el.fill('Contoh isian').catch(() => undefined);
    for (const el of await p.locator('main input[type=date]').all()) await el.fill('1998-01-01').catch(() => undefined);
    for (const el of await p.locator('main input[type=tel]').all()) await el.fill('081234567890').catch(() => undefined);
    for (const el of await p.locator('main select').all()) await el.selectOption({ index: 1 }).catch(() => undefined);
    for (const g of await p.locator('main input[type=radio]').all()) await g.check().catch(() => undefined);
    if (await tekan(p, /^Lanjut/)) {
      await foto(p, 's-data-diri-langkah-2', { folder: F, tampak: 'Langkah 2 (isian langkah 1 tersimpan sementara)' });
      if (await tekan(p, /\+ Tambah baris/)) await foto(p, 's-data-diri-kelompok-berulang', { folder: F, tampak: 'Kelompok berulang — Baris 2 ditambah (lokal)' });
    }
  }
}

async function halamanU(p: Page) {
  const F = '12-user-hasil';
  const u = K('psi-siap-ditinjau-lengkap').uLink;
  await buka(p, jalur(rusak(u ?? K('tt-dijawab').uLink ?? '/u/x.y')));
  await foto(p, 'u-tidak-dikenali', { folder: F, jenis: 'galat', tampak: 'Tanda tangan /u rusak' });
  await buka(p, jalur(buildResultLink(issueResultToken().publicToken)));
  await foto(p, 'u-tidak-ada', { folder: F, jenis: 'galat', tampak: 'Token sah tanpa baris' });
  for (const [label, awal] of [['psi-siap-ditinjau-lengkap', 'u'], ['tt-dijawab', 'u-tt']] as const) {
    const l = K(label).uLink;
    if (!l) continue;
    await buka(p, jalur(l));
    await foto(p, awal === 'u' ? 'u-hasil' : 'u-hasil-tes-teknis', { folder: F, tampak: `Hasil untuk user — ${label}`, tambahan: awal !== 'u' });
    const tab = p.getByRole('tab');
    for (let i = 0; i < (await tab.count()); i++) {
      const nm = (await tab.nth(i).innerText()).trim();
      await tab.nth(i).click();
      await tunggu(500);
      const kunci = /Prescreening/.test(nm) ? 'prescreening' : /PAPI/.test(nm) ? 'papi' : /DISC/.test(nm) ? 'disc' : /Belbin/.test(nm) ? 'belbin' : /Kraepelin/.test(nm) ? 'kraepelin' : /CFIT/.test(nm) ? 'cfit' : /ujian/i.test(nm) ? 'ujian' : nm;
      await foto(p, awal === 'u' ? `u-tab-${kunci}` : `u-tt-tab-${kunci}`, { folder: F, tampak: `Tab "${nm}"`, tambahan: awal !== 'u' });
    }
  }
  const dinilai = K('int-terjadwal-dinilai');
  if (dinilai.sessionId) {
    const links = await prisma.resultLink.findMany({ where: { testSessionId: dinilai.sessionId }, select: { email: true, tokenId: true } });
    // Disusun ulang dari tokenId — penilai uji memakai email yang sama di semua
    // kandidat lowongan itu, jadi surat tertahan tidak bisa membedakannya.
    for (const l of links) {
      const m = rebuildResultLink(l.tokenId);
      await buka(p, jalur(m));
      const penilaian = p.getByRole('tab', { name: /Penilaian interview/ });
      if (await penilaian.count()) await penilaian.click();
      await tunggu(500);
      const sudah = (await p.getByRole('button', { name: /^Ubah( penilaian)?$/ }).count()) > 0;
      if (sudah) {
        await foto(p, 'u-penilaian-terkirim', { folder: F, tampak: 'Penilaian sudah dikirim + penilai lain' });
      } else {
        await foto(p, 'u-penilaian-form', { folder: F, tampak: 'Formulir penilaian (belum diisi) — Kirim TIDAK ditekan' });
        const kirim = p.getByRole('button', { name: /Kirim penilaian/ });
        catat({ id: 'u-penilaian-tombol-mati', folder: F, tooltip: (await kirim.getAttribute('title')) ?? '', tampak: 'title tombol Kirim penilaian yang mati (teks saja)' });
        await p.getByText(/^Tidak lolos$/).first().click().catch(() => undefined);
        await foto(p, 'u-penilaian-tidak-lolos-wajib', { folder: F, tampak: 'Tidak lolos dipilih → catatan wajib', tambahan: true });
        // Dicabut → "Link sudah tidak berlaku" (sesudah dipotret).
        await prisma.resultLink.update({ where: { tokenId: l.tokenId }, data: { revokedAt: new Date() } });
        catatData('tautan /u penilai dicabut untuk keadaan tidak berlaku', { email: l.email });
        await buka(p, jalur(m));
        await foto(p, 'u-tidak-berlaku', { folder: F, jenis: 'galat', tampak: 'Tautan dicabut → "Link sudah tidak berlaku"' });
      }
    }
  }
  const terkunci = K('int-dinilai-terkunci').uLink;
  if (terkunci) {
    await buka(p, jalur(terkunci));
    await p.getByRole('tab', { name: /Penilaian interview/ }).click().catch(() => undefined);
    await tunggu(500);
    await foto(p, 'u-penilaian-terkunci', { folder: F, tampak: 'Penilaian dikunci karena HRD sudah menetapkan hasil akhir' });
  } else tidakTersedia('u-penilaian-terkunci', 'kandidat contoh int-dinilai-terkunci belum ada', F);
  tidakTersedia('u-kosong', 'semua tautan /u contoh memuat minimal satu bagian; tautan tanpa bagian tidak dibuat', F);
}

async function main() {
  await mulai();
  const hrd = await (await masuk('admin')).newPage();
  const t = await (await tamu()).newPage();
  if (BAGIAN.includes('t')) await halamanT(t).catch((e) => console.log(`  ✗ t: ${String(e).slice(0, 300)}`));
  if (BAGIAN.includes('runner')) await runner(hrd).catch((e) => console.log(`  ✗ runner: ${String(e).slice(0, 300)}`));
  if (BAGIAN.includes('s')) await halamanS(t).catch((e) => console.log(`  ✗ s: ${String(e).slice(0, 300)}`));
  if (BAGIAN.includes('u')) await halamanU(t).catch((e) => console.log(`  ✗ u: ${String(e).slice(0, 300)}`));
  await selesai();
  await prisma.$disconnect();
  process.exit(0);
}
main();
