/**
 * Katalog screenshot — Psikotes (Tes · Video · Simulasi · Norma & tafsir · CFIT),
 * halaman sesi (/hrd/sessions/[id], /hasil) dan hasil (/hrd/results/[id]). STAGING SAJA.
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/foto-psikotes.ts
 *   BAGIAN=tes,video,simulasi,norma,cfit,sesi,hasil
 */
import { buka, catat, diam, foto, judul, masuk, mulai, selesai, siput, tidakTersedia, tunggu } from './_bersama';
import { existsSync, readFileSync } from 'node:fs';
import type { Locator, Page } from 'playwright-core';
import { prisma } from '../../src/lib/prisma';

const BAGIAN = (process.env.BAGIAN ?? 'tes,video,simulasi,norma,cfit,sesi,hasil').split(',');
const data = existsSync('uji/hasil/screenshot/_data.json') ? JSON.parse(readFileSync('uji/hasil/screenshot/_data.json', 'utf8')) : { kandidat: {}, lowongan: {} };
const K = (l: string) => data.kandidat?.[l] as { sessionId?: string; nama?: string } | undefined;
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
  await tunggu(800);
  return true;
}

async function tes(p: Page) {
  const F = '07-psikotes/01-tes';
  await buka(p, '/hrd/psikotes?tab=tes');
  await foto(p, 'psikotes-tes', { folder: F, tampak: 'Psikotes — tab Tes (admin)' });
  const lencana = p.locator('td [title]').filter({ hasText: /·|Benahi|lengkap/ }).first();
  if (await lencana.count()) catat({ id: 'psikotes-kelengkapan-tooltip', folder: F, tooltip: await judul(lencana), tampak: 'title lencana kolom Kelengkapan (teks saja)' });
  for (const s of await p.locator('details summary').all()) await s.click().catch(() => undefined);
  await foto(p, 'psikotes-riwayat-terbuka', { folder: F, tampak: 'Riwayat perubahan & Riwayat norma per tes terbuka' });
  await buka(p, '/hrd/psikotes?tab=tes');
  const saklar = p.locator('button[role="switch"][aria-checked="true"]').first();
  if (await saklar.count()) {
    await saklar.click(); // mematikan → penegasan inline, belum menulis
    await tunggu(600);
    await saklar.scrollIntoViewIfNeeded();
    await foto(p, 'psikotes-tes-matikan', { folder: F, jenis: 'tegas', penuh: false, tampak: `Penegasan "Matikan …?" — "Ya, matikan" TIDAK ditekan (${await saklar.getAttribute('aria-label')})` });
  }
}

async function video(p: Page) {
  const F = '07-psikotes/02-video-instruksi';
  await buka(p, '/hrd/psikotes?tab=video');
  await foto(p, 'psikotes-video', { folder: F, tampak: 'Psikotes — Video instruksi (admin)' });
  const isian = p.getByPlaceholder(/youtu\.be/).first();
  if (await isian.count()) {
    await isian.fill('https://drive.google.com/file/d/contoh/view');
    await tunggu(500);
    await foto(p, 'psikotes-video-tautan-ditolak', { folder: F, jenis: 'galat', tampak: 'Tautan Drive (lokal) → "belum bisa disimpan" — Simpan link tidak ditekan' });
  }
}

async function simulasi(p: Page) {
  const F = '07-psikotes/03-simulasi';
  await buka(p, '/hrd/psikotes?tab=simulasi');
  await foto(p, 'psikotes-simulasi', { folder: F, tampak: 'Psikotes — Simulasi' });
  if (await tekan(p, /Rekam video instruksi/)) await foto(p, 'psikotes-simulasi-rekam-video', { folder: F, tampak: 'Mode Rekam video dipilih (lokal) — Mulai simulasi TIDAK ditekan di sini' });
  await buka(p, '/hrd/psikotes?tab=simulasi');
  if (await tekan(p, /^Hapus$/)) await foto(p, 'psikotes-simulasi-hapus', { folder: F, jenis: 'tegas', penuh: false, tampak: '"Hapus simulasi ini?" — Ya TIDAK ditekan' });
  else tidakTersedia('psikotes-simulasi-hapus', 'belum ada simulasi milik akun admin (dibuat oleh foto-kandidat.ts)', F);
}

async function norma(p: Page) {
  const F = '07-psikotes/04-norma';
  for (const k of ['papi', 'disc', 'belbin', 'kraepelin', 'cfit']) {
    const tabs = k === 'belbin' ? ['tafsir', 'riwayat'] : k === 'disc' ? ['norma', 'tafsir', 'aturan', 'riwayat'] : ['norma', 'tafsir', 'riwayat'];
    for (const t of tabs) {
      await buka(p, `/hrd/psikotes/norma/${k}?tab=${t}`);
      await foto(p, `norma-${k}-${t}`, { folder: F, tampak: `Norma & tafsir ${k.toUpperCase()} — ${t}` });
    }
    if (k !== 'belbin') {
      await buka(p, `/hrd/psikotes/norma/${k}?tab=norma`);
      if (await tekan(p, /Unggah berkas/)) await foto(p, `norma-${k}-unggah`, { folder: F, tampak: 'Mode Unggah berkas — Simpan sebagai versi baru TIDAK ditekan' });
    }
    await buka(p, `/hrd/psikotes/norma/${k}?tab=tafsir`);
    const ta = p.locator('textarea').first();
    if (await ta.count()) {
      await ta.fill(`${await ta.inputValue()} (contoh suntingan lokal)`);
      await tunggu(800);
      await foto(p, `norma-${k}-tafsir-ubah`, { folder: F, tampak: 'Satu kalimat diubah (lokal) → panel Pemeriksaan & Alasan — Simpan TIDAK ditekan' });
    }
  }
  await buka(p, '/hrd/psikotes/norma/disc?tab=aturan&saring=tanpa-aturan#tanpa-aturan');
  await foto(p, 'norma-disc-aturan-tanpa-aturan', { folder: F, tampak: 'DISC aturan — saring kombinasi tanpa aturan' });
  await buka(p, '/hrd/psikotes/norma/papi?tab=norma');
  const sel = p.locator('main input[type="text"], main input[type="number"], main textarea').first();
  if (await sel.count()) {
    await sel.fill(`${await sel.inputValue()} `);
    await sel.press('End');
    await sel.type('x');
    await tunggu(600);
    await foto(p, 'norma-papi-sel-berubah', { folder: F, tampak: 'Satu sel diubah (lokal) → amber "semula …"' });
    const rentang = p.getByText(/Perbarui juga hasil yang sudah dihitung/).first();
    if (await rentang.count()) {
      await rentang.click();
      await tunggu(400);
    }
    if (await tekan(p, /Bandingkan dulu/)) {
      await diam(p, 2000);
      await foto(p, 'norma-bandingkan', { folder: F, jenis: 'popup', gulir: true, tampak: '"Lama vs baru, sebelum menyimpan" (baca saja)' });
      await esc(p);
    }
  }
  p.once('dialog', (d) => d.accept().catch(() => undefined));
  await buka(p, '/hrd/psikotes/norma/papi?tab=riwayat');
  const tandai = p.getByRole('button', { name: /Tandai ditinjau/ }).or(p.getByRole('link', { name: /Tandai ditinjau/ })).first();
  if (await tandai.count()) {
    await tandai.click();
    await tunggu(500);
    await foto(p, 'norma-tandai-ditinjau', { folder: F, tampak: 'Tandai ditinjau — isian psikolog; Simpan TIDAK ditekan' });
  } else tidakTersedia('norma-tandai-ditinjau', 'semua versi PAPI sudah bertanda ditinjau', F);
}

async function cfit(p: Page) {
  const F = '07-psikotes/05-cfit';
  for (const n of [1, 2, 3, 4]) {
    await buka(p, `/hrd/psikotes/cfit?bagian=${n}`);
    await foto(p, `cfit-bagian-${n}`, { folder: F, tampak: `Bank soal CFIT — bagian ${n}` });
  }
  await buka(p, '/hrd/psikotes/cfit?bank=contoh');
  await foto(p, 'cfit-contoh', { folder: F, tampak: 'Bank soal CONTOH (simulasi)' });
  await buka(p, '/hrd/psikotes/cfit?bagian=1');
  const versi = p.getByRole('button', { name: /Versi baru bank soal/ }).first();
  if (await versi.count()) catat({ id: 'cfit-versi-baru-mati', folder: F, tooltip: await judul(versi), tampak: 'title "+ Versi baru bank soal" (mati) — teks saja' });
  if (await tekan(p, /^Perbesar/)) {
    await foto(p, 'cfit-perbesar', { folder: F, jenis: 'popup', tampak: 'Gambar soal diperbesar' });
    await esc(p);
  }
  const ganti = p.getByRole('button', { name: /^Ganti gambar$/ }).first();
  if ((await ganti.count()) && (await ganti.isEnabled())) {
    await ganti.click();
    await diam(p);
    await foto(p, 'cfit-ganti-gambar', { folder: F, jenis: 'popup', gulir: true, tampak: 'Ganti gambar soal — Ganti gambar TIDAK ditekan' });
    await esc(p);
  } else {
    catat({ id: 'cfit-ganti-gambar-mati', folder: F, tooltip: await judul(ganti), tampak: 'Ganti gambar MATI (staging tanpa kunci Supabase) — title dicatat', tambahan: true });
    tidakTersedia('cfit-ganti-gambar', `tombol mati: "${await judul(ganti)}"`, F);
  }
  const kunci = p.locator('button[role="switch"]').first();
  if (await kunci.count()) {
    await kunci.click(); // menulis catatan audit KUNCI_CFIT_DIBUKA — diizinkan pemilik (staging)
    await diam(p, 1500);
    await foto(p, 'cfit-kunci-tampil', { folder: F, tampak: '"Tampilkan kunci" dinyalakan (dicatat KUNCI_CFIT_DIBUKA di staging)' });
    await kunci.click();
  }
}

async function sesi(p: Page) {
  const F = '03-halaman-sesi';
  const daftar: [string, string, string][] = [
    ['sesi-aktif', 'psi-menunggu', 'Sesi aktif, link belum dibuka'],
    ['sesi-kedaluwarsa', 'psi-kedaluwarsa-belum-mulai', 'Masa berlaku link habis'],
    ['sesi-dibatalkan', 'tl-sesi-dibatalkan', 'Sesi dibatalkan'],
    ['sesi-selesai', 'psi-siap-ditinjau-lengkap', 'Seluruh tes selesai, belum diputuskan'],
    ['sesi-tanpa-hasil', 'psi-mengerjakan', 'Sedang mengerjakan — belum ada hasil'],
    ['sesi-keputusan-terkunci', 'hi-lolos', 'Keputusan atas hasil tes terkunci (sudah lewat tahap)'],
    ['sesi-interview-belum-dijadwalkan', 'int-belum-dijadwalkan', 'Lanjut interview, belum dijadwalkan'],
    ['sesi-interview-terjadwal-penilai', 'int-terjadwal-dinilai', 'Terjadwal + penilai'],
    ['sesi-interview-lolos-penawaran', 'of-menunggu', 'Penawaran dikirim'],
    ['sesi-penawaran-diterima-bergabung', 'bergabung', 'Bergabung'],
  ];
  for (const [id, label, tampak] of daftar) {
    const s = K(label)?.sessionId;
    if (!s) {
      tidakTersedia(id, `kandidat contoh ${label} tidak punya sesi`, F);
      continue;
    }
    await buka(p, `/hrd/sessions/${s}`);
    await foto(p, id, { folder: F, tampak: `${tampak} — ${K(label)?.nama}` });
  }
  const aktif = K('psi-menunggu')?.sessionId;
  if (aktif) {
    for (const [id, tombol, tampak] of [
      ['sesi-buat-link-baru', /^Buat link baru/, 'Penegasan Buat link baru — Ya TIDAK ditekan'],
      ['sesi-batalkan', /^Batalkan sesi/, 'Panel Batalkan sesi — TIDAK ditekan'],
    ] as const) {
      await buka(p, `/hrd/sessions/${aktif}`);
      if (await tekan(p, tombol)) await foto(p, id, { folder: F, jenis: 'tegas', tampak });
    }
  }
  const batal = K('tl-sesi-dibatalkan')?.sessionId;
  if (batal) {
    await buka(p, `/hrd/sessions/${batal}`);
    if (await tekan(p, /Aktifkan kembali/)) await foto(p, 'sesi-aktifkan-kembali', { folder: F, jenis: 'tegas', tampak: '"Aktifkan kembali sesi ini?" — TIDAK ditekan' });
  }
  const selesaiS = K('psi-siap-ditinjau-lengkap')?.sessionId ?? K('psi-selesai-papi')?.sessionId;
  if (selesaiS) {
    await buka(p, `/hrd/sessions/${selesaiS}`);
    const tl = p.getByText(/Tidak lolos test/).first();
    if (await tl.count()) {
      await tl.click();
      await tunggu(400);
      await foto(p, 'sesi-keputusan-form-tidak-lolos', { folder: F, tampak: 'Keputusan: Tidak lolos test → alasan wajib' });
      const sel = p.locator('select').filter({ has: p.locator('option', { hasText: /Pilih alasan/ }) }).first();
      if (await sel.count()) await sel.selectOption({ index: 1 });
      if (await tekan(p, /^Simpan keputusan/)) {
        if (await dialog(p).count()) await foto(p, 'sesi-keputusan-kirim-penolakan', { folder: F, jenis: 'tegas', tampak: '"Kirim surat penolakan?" — Ya TIDAK ditekan' });
        else catat({ id: 'sesi-keputusan-kirim-penolakan', folder: F, tidak: 'surat penolakan mati di env → keputusan langsung tersimpan tanpa penegasan', tambahan: true });
        await esc(p);
      }
    }
    await buka(p, `/hrd/sessions/${selesaiS}`);
    const tambah = p.getByRole('button', { name: /^Tambah waktu/ }).first();
    if (await tambah.count()) {
      await tambah.click();
      await tunggu(500);
      await foto(p, 'sesi-tambah-waktu', { folder: F, jenis: 'tegas', tampak: 'Penegasan Tambah waktu / Buka lagi tes — TIDAK ditekan' });
      await esc(p);
    }
    const mati = p.locator('[title*="waktu baku"]').first();
    if (await mati.count()) catat({ id: 'sesi-tambah-waktu-mati', folder: F, tooltip: await judul(mati), tampak: 'title "Tambah waktu" mati untuk CFIT/Kraepelin (teks saja)' });
    await buka(p, `/hrd/sessions/${selesaiS}/hasil`);
    await foto(p, 'sesi-hasil-cetak', { folder: F, tampak: 'Hasil gabungan (cetak) — semua lipatan terbuka' });
  }
  // tt-belum-dikirim tidak berkeputusan lagi (alur gabung, T119) — Cabut keputusan
  // dipotret pada sesi yang memang sudah diputuskan lanjut interview.
  const kep = K('int-belum-dijadwalkan')?.sessionId;
  if (kep) {
    await buka(p, `/hrd/sessions/${kep}`);
    if (await tekan(p, /^Cabut$/)) await foto(p, 'sesi-cabut-keputusan', { folder: F, jenis: 'tegas', tampak: '"Cabut keputusan?" — TIDAK ditekan' });
  }
  const jw = K('int-belum-dijadwalkan')?.sessionId;
  if (jw) {
    await buka(p, `/hrd/sessions/${jw}`);
    if (await tekan(p, /Atur jadwal & kirim/)) {
      await diam(p);
      await foto(p, 'sesi-jadwal-interview', { folder: F, jenis: 'popup', gulir: true, tampak: 'Jadwal interview dari halaman sesi — Simpan TIDAK ditekan' });
      await esc(p);
    }
  }
  const hi = K('hi-belum-dicatat')?.sessionId;
  if (hi) {
    await buka(p, `/hrd/sessions/${hi}`);
    const gagal = p.getByText(/^Tidak lolos$/).first();
    if (await gagal.count()) {
      await gagal.click();
      await tunggu(400);
    }
    await foto(p, 'sesi-tahapan-hasil-wawancara-form', { folder: F, tampak: 'Hasil wawancara — formulir (Tidak lolos dipilih: alasan & catatan wajib); Simpan TIDAK ditekan' });
  }
}

async function hasil(p: Page) {
  const F = '03-halaman-sesi';
  const s = K('psi-siap-ditinjau-lengkap')?.sessionId;
  const rs = s
    ? await prisma.testResult.findMany({ where: { testAttempt: { testSessionId: s } }, select: { id: true, testAttempt: { select: { testDefinition: { select: { code: true } } } } } })
    : [];
  const peta: Record<string, string> = { DISC: 'disc', PAPI: 'papi', BELBIN: 'belbin', CFIT: 'cfit', KRAEPELIN_KOTAK: 'kraepelin-kotak' };
  for (const r of rs) {
    const k = peta[r.testAttempt.testDefinition.code];
    if (!k) continue;
    await buka(p, `/hrd/results/${r.id}`);
    await foto(p, `hasil-${k}`, { folder: F, tampak: `Halaman hasil ${k}` });
    if (await tekan(p, /Tampilkan jawaban per soal/)) {
      await diam(p, 2000);
      await foto(p, `hasil-${k}-jawaban`, { folder: F, tampak: `Hasil ${k} — Jawaban kandidat per soal` });
    }
    if (k === 'disc') {
      for (const s2 of await p.locator('details summary').filter({ hasText: /Audit trail/ }).all()) await s2.click();
      await foto(p, 'hasil-audit-trail', { folder: F, tampak: 'Audit trail perhitungan terbuka' });
      if (await tekan(p, /^Hitung ulang/)) await foto(p, 'hasil-hitung-ulang-admin', { folder: F, jenis: 'tegas', penuh: false, tampak: 'Panel Hitung ulang (admin) — TIDAK ditekan' });
      await buka(p, `/hrd/results/${r.id}`);
      if (await tekan(p, /Tandai untuk review/)) await foto(p, 'hasil-tandai-review', { folder: F, jenis: 'tegas', tampak: 'Penegasan Tandai untuk review — TIDAK ditekan' });
      await esc(p);
    }
  }
  // Hasil lama (norma/tafsir bukan versi berlaku) → ?banding=1
  const lama = await prisma.testResult.findFirst({ where: { normTable: { isActive: false }, testAttempt: { testSession: { simulasi: false } } }, select: { id: true } }).catch(() => null);
  if (lama) {
    await buka(p, `/hrd/results/${lama.id}?banding=1`);
    await foto(p, 'hasil-banding', { folder: F, tampak: 'Bandingkan dengan versi terbaru (hasil dihitung dengan norma lama)' });
  } else tidakTersedia('hasil-banding', 'tidak ada hasil yang dihitung dengan norma non-aktif', F);
  const gagal = await prisma.testResult.findFirst({ where: { status: 'CALCULATION_FAILED' }, select: { id: true } });
  if (gagal) {
    await buka(p, `/hrd/results/${gagal.id}`);
    await foto(p, 'hasil-gagal-dihitung', { folder: F, tampak: 'Hasil gagal dihitung' });
  } else tidakTersedia('hasil-gagal-dihitung', 'tidak ada hasil CALCULATION_FAILED di staging (tidak dipalsukan)', F);
  const beku = await prisma.hasilTerkirim.findFirst({ where: { testResult: { normTable: { isActive: false } } }, select: { testResultId: true } }).catch(() => null);
  if (beku) {
    await buka(p, `/hrd/results/${beku.testResultId}`);
    const dua = await p.getByText(/Dilihat user/).count();
    if (dua) await foto(p, 'hasil-dua-kolom-user', { folder: F, tampak: '"Dilihat user — …" vs "Sekarang"' });
    else tidakTersedia('hasil-dua-kolom-user', 'salinan beku sama dengan hasil sekarang — dua kolom hanya muncul kalau berbeda', F);
  } else tidakTersedia('hasil-dua-kolom-user', 'belum ada hasil yang dikirim ke user', F);
  void siput;
}

async function main() {
  await mulai();
  const p = await (await masuk('admin')).newPage();
  p.on('dialog', (d) => d.accept().catch(() => undefined));
  for (const [k, f] of [['tes', tes], ['video', video], ['simulasi', simulasi], ['norma', norma], ['cfit', cfit], ['sesi', sesi], ['hasil', hasil]] as const) {
    if (!BAGIAN.includes(k)) continue;
    console.log(`\n== ${k}`);
    await f(p).catch((e) => console.log(`  ✗ ${k}: ${String(e).slice(0, 300)}`));
  }
  await selesai();
  await prisma.$disconnect();
  process.exit(0);
}
main();
