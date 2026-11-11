/**
 * Memeriksa aturan gambar soal CFIT (Tahap H6) — TANPA database, tanpa .env,
 * tanpa jaringan.
 *
 *   npm run cek:gambar-cfit
 *
 * Yang dikunci, urut bahayanya:
 *
 *   1. **Kunci jawaban tidak pernah sampai ke kandidat** — jalur kandidat
 *      (`src/app/t/**`, `src/app/api/candidate/**`) dan halaman bank soal tidak
 *      boleh menyebut kolom `weight`.
 *   2. **Tidak ada alamat publik** — tidak ada gambar CFIT di `public/`, header
 *      gambar selalu `private`, tidak memakai `next/image`, dan route gambar
 *      tidak mengarahkan ke tautan tertanda.
 *   3. **Jalur bucket tidak memuat huruf kunci** dan tidak pernah ditimpa.
 *   4. **Pemeriksa pengganti** — lebar minimal 1.500 px, JPEG saja, ukuran
 *      maksimal, peringatan rasio.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  BUCKET_GAMBAR_CFIT,
  HEADER_GAMBAR_CFIT,
  HEADER_GAMBAR_VERSI,
  LEBAR_MIN_GANTI,
  UKURAN_MAKS_GANTI,
  letakGambarCfit,
  periksaGambarBaru,
  selisihRasio,
  ukuranJpeg,
} from '../src/lib/cfit-gambar-aturan';
import { LEBAR_MIN_GAMBAR_CFIT } from '../src/lib/kelengkapan-psikotes';
import { BUCKET_VIDEO } from '../src/lib/video-instruksi';

let lolos = 0;
let gagal = 0;

function benar(judul: string, syarat: boolean, rinci?: string) {
  if (syarat) {
    lolos++;
  } else {
    gagal++;
    console.log(`✗ ${judul}${rinci ? `\n    ${rinci}` : ''}`);
  }
}

/** JPEG terkecil yang cukup untuk `ukuranJpeg()`: SOI + SOF0 berukuran lebar×tinggi. */
function jpegPalsu(lebar: number, tinggi: number, panjang = 64): Uint8Array {
  const b = new Uint8Array(Math.max(panjang, 24));
  b.set([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, tinggi >> 8, tinggi & 0xff, lebar >> 8, lebar & 0xff], 0);
  return b;
}

function berkasDi(akar: string): string[] {
  if (!existsSync(akar)) return [];
  const hasil: string[] = [];
  for (const n of readdirSync(akar)) {
    const p = join(akar, n);
    if (statSync(p).isDirectory()) hasil.push(...berkasDi(p));
    else if (/\.(ts|tsx)$/.test(n)) hasil.push(p);
  }
  return hasil;
}

// ── 1. Kunci tidak sampai ke kandidat ────────────────────────────────────────
const jalurKandidat = [...berkasDi('src/app/t'), ...berkasDi('src/app/api/candidate')];
benar('jalur kandidat terbaca', jalurKandidat.length > 10, `${jalurKandidat.length} berkas`);
for (const f of jalurKandidat) {
  // `weight` = tempat kunci CFIT. Komentar boleh menyebutnya; kode tidak.
  const kode = readFileSync(f, 'utf8')
    .split('\n')
    .filter((b) => !/^\s*(\*|\/\/|\/\*)/.test(b))
    .join('\n');
  benar(`${f} tidak menyebut kolom weight`, !/\bweight\b/.test(kode));
}
for (const f of ['src/app/hrd/psikotes/cfit/page.tsx', 'src/app/hrd/psikotes/cfit/BankSoalCfit.tsx']) {
  const kode = readFileSync(f, 'utf8')
    .split('\n')
    .filter((b) => !/^\s*(\*|\/\/|\/\*)/.test(b))
    .join('\n');
  benar(`${f}: kunci tidak dimuat bersama halaman`, !/\bweight\b/.test(kode));
}
const rGambarKandidat = readFileSync(
  'src/app/api/candidate/[token]/attempt/[attemptId]/gambar/[nomor]/route.ts',
  'utf8',
);
benar(
  'route gambar kandidat hanya melayani bagian yang berjalan (I9)',
  rGambarKandidat.includes('bolehAmbilGambarCfit('),
);
const rKunci = readFileSync('src/app/api/hrd/psikotes/cfit/kunci/route.ts', 'utf8');
// Sejak batch 2 audit copywriting: cekApiAdmin() (401 sesi habis, 403 bukan admin).
benar('route kunci khusus admin', rKunci.includes('cekApiAdmin()'));
benar('route kunci mencatat pembukaan', rKunci.includes("'KUNCI_CFIT_DIBUKA'"));
benar(
  'route kunci mencatat SEBELUM membaca kunci',
  rKunci.indexOf('catatPengaturan(') > 0 && rKunci.indexOf('catatPengaturan(') < rKunci.indexOf('tx.testItem.findMany'),
);
benar('route ganti gambar khusus admin', readFileSync('src/app/api/hrd/psikotes/cfit/gambar/route.ts', 'utf8').includes('cekApiAdmin()'));

// ── 2. Tidak ada alamat publik ───────────────────────────────────────────────
const isiPublic = existsSync('public') ? readdirSync('public').map((n) => n.toLowerCase()) : [];
benar('tidak ada folder CFIT di public/', !isiPublic.some((n) => n.includes('cfit') || n.includes('soal')));
for (const h of [HEADER_GAMBAR_CFIT, HEADER_GAMBAR_VERSI]) {
  benar(`header gambar private (${h['Cache-Control']})`, /\bprivate\b/.test(h['Cache-Control']) && !/\bpublic\b/.test(h['Cache-Control']));
  benar('header gambar nosniff + JPEG', h['X-Content-Type-Options'] === 'nosniff' && h['Content-Type'] === 'image/jpeg');
}
benar('bucket soal TERPISAH dari bucket video', (BUCKET_GAMBAR_CFIT as string) !== (BUCKET_VIDEO as string));
for (const f of [
  'src/app/t/[token]/test/[attemptId]/CfitRunner.tsx',
  'src/app/hrd/psikotes/cfit/BankSoalCfit.tsx',
  'src/app/hrd/results/[resultId]/page.tsx',
]) {
  benar(`${f} tidak memakai next/image`, !readFileSync(f, 'utf8').includes("from 'next/image'"));
}
for (const f of [
  'src/app/api/candidate/[token]/attempt/[attemptId]/gambar/[nomor]/route.ts',
  'src/app/api/hrd/cfit/gambar/[nomor]/route.ts',
  'src/app/api/hrd/psikotes/cfit/gambar/[id]/route.ts',
]) {
  const r = readFileSync(f, 'utf8');
  benar(`${f} mengalirkan berkas, tidak mengarahkan`, !/redirect\(|status:\s*30[1278]|object\/sign/.test(r));
}
benar(
  'penyimpanan gambar tidak membuat tautan tertanda',
  !readFileSync('src/lib/cfit-gambar-storage.ts', 'utf8').includes('object/sign'),
);

// ── 3. Jalur bucket ──────────────────────────────────────────────────────────
const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
benar('jalur asli', letakGambarCfit('ASLI', 14, id) === `asli/14/${id}.jpg`, letakGambarCfit('ASLI', 14, id));
benar('jalur contoh', letakGambarCfit('CONTOH', 3, id) === `contoh/03/${id}.jpg`);
benar('jalur tidak memuat huruf kunci', !/[A-F](\s|_|\.jpg)/.test(letakGambarCfit('ASLI', 14, id).replace(id, '')));
for (const [n, i] of [
  [0, id],
  [14, '../x'],
  [14, 'B E'],
  [1.5, id],
] as const) {
  let dilempar = false;
  try {
    letakGambarCfit('ASLI', n, i);
  } catch {
    dilempar = true;
  }
  benar(`jalur ditolak untuk (${n}, ${i})`, dilempar);
}

// ── 4. Pemeriksa pengganti ───────────────────────────────────────────────────
benar('satu ambang 1.500 px (kelengkapan = ganti)', LEBAR_MIN_GAMBAR_CFIT === LEBAR_MIN_GANTI && LEBAR_MIN_GANTI === 1500);
const asli14 = 'prisma/data/cfit/14.jpg';
if (existsSync(asli14)) {
  const isi = readFileSync(asli14);
  const u = ukuranJpeg(isi);
  benar('kepala berkas repo terbaca', !!u && u.lebar > 0, JSON.stringify(u));
  const p = periksaGambarBaru(isi, u);
  benar('gambar repo 740 px DITOLAK sebagai pengganti', u!.lebar >= LEBAR_MIN_GANTI || p.tolak.length > 0);
}
const lama = { lebar: 740, tinggi: 200 };
const ok = periksaGambarBaru(jpegPalsu(1600, 432), lama);
benar('1.600 px berbentuk sama diterima tanpa peringatan', ok.tolak.length === 0 && ok.peringatan.length === 0, JSON.stringify(ok));
benar('1.499 px ditolak', periksaGambarBaru(jpegPalsu(1499, 405), lama).tolak.length > 0);
benar('1.500 px pas diterima', periksaGambarBaru(jpegPalsu(1500, 405), lama).tolak.length === 0);
benar('lebih dari 6.000 px ditolak', periksaGambarBaru(jpegPalsu(6500, 1756), lama).tolak.length > 0);
const lain = periksaGambarBaru(jpegPalsu(1600, 1600), lama);
benar('bentuk berbeda → PERINGATAN, bukan penolakan', lain.tolak.length === 0 && lain.peringatan.length === 1);
benar('PNG ditolak', periksaGambarBaru(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), lama).tolak.length > 0);
benar('kosong ditolak', periksaGambarBaru(new Uint8Array(), lama).tolak.length > 0);
benar('lebih dari 4 MB ditolak', periksaGambarBaru(jpegPalsu(1600, 432, UKURAN_MAKS_GANTI + 1), lama).tolak.length > 0);
benar('selisih rasio tanpa pembanding = null', selisihRasio({ lebar: 1, tinggi: 1 }, null) === null);

// ── Tampilan JAWABAN (M4) hanya untuk HRD login ──────────────────────────────
// Jawaban mentah, kunci CFIT, dan kotak Kraepelin tidak boleh sampai ke /u, /s,
// halaman kandidat, surat, atau "Kirim hasil ke user". Yang dijaga di sini:
// tidak satu pun berkas jalur itu menyentuh modul/route Jawaban.
{
  const jalurLuar = [
    ...berkasDi('src/app/u'),
    ...berkasDi('src/app/s'),
    ...berkasDi('src/app/t'),
    ...berkasDi('src/app/api/candidate'),
    ...berkasDi('src/app/api/screening'),
    ...berkasDi('src/app/api/hrd/sessions/[sessionId]/kirim-hasil'),
    ...berkasDi('src/app/api/hrd/hasil-massal'),
    'src/lib/mailer.ts',
    'src/lib/hasil-link.ts',
    'src/lib/hasil-beku.ts',
  ].filter((f) => existsSync(f));
  benar('jalur luar HRD terbaca', jalurLuar.length > 15, `${jalurLuar.length} berkas`);
  for (const f of jalurLuar) {
    const kode = readFileSync(f, 'utf8');
    benar(
      `${f} tidak menyentuh tampilan Jawaban`,
      !/jawaban-audit|hitung-ulang-audit|_ui\/jawaban\/|\/api\/hrd\/hasil\/[^'"`]*\/jawaban/.test(kode),
    );
  }
  const rJawaban = readFileSync('src/app/api/hrd/hasil/[resultId]/jawaban/route.ts', 'utf8');
  benar('route Jawaban menuntut HRD login', rJawaban.includes('getApiHrdUser()') && rJawaban.includes("status: 401"));
  benar('route Jawaban tidak mengirim benih Kraepelin', !/soalSeed\s*[,:}]/.test(rJawaban.replace(/soalSeed: true/, '').replace(/versiPembuatSoal\(attempt\.soalSeed\)/, '')));
  benar('route Jawaban tidak mengalirkan gambar CFIT sendiri', !/bacaGambarCfit|object\/sign/.test(rJawaban));
}

console.log(`\ncek:gambar-cfit — ${lolos} lolos, ${gagal} gagal`);
if (gagal > 0) process.exit(1);
