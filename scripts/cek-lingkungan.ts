/**
 * Memeriksa pengaman lingkungan uji (staging) — TANPA database, tanpa .env.
 *
 *   npm run cek:lingkungan
 *
 * Yang dijaga, dan semuanya jenis kesalahan yang tidak memunculkan error:
 *
 *  - **Surat di lingkungan uji tidak pernah sampai ke tujuan aslinya** — tidak
 *    lewat `to`, tidak lewat tembusan, tidak lewat peserta undangan kalender.
 *  - **Preview Vercel dihitung uji walau `APP_LINGKUNGAN` lupa diisi.**
 *  - **Lingkungan uji yang menunjuk proyek produksi ditolak**, dari ketiga
 *    bentuk URL Supabase.
 *  - **Produksi tidak tersentuh sama sekali** oleh seluruh aturan ini.
 */

import {
  PRODUKSI_REF,
  STAGING_REF,
  imapUjiDiizinkan,
  keteranganLencanaUji,
  kirimLangsungUji,
  lingkunganUji,
  periksaLingkungan,
  tolakTulisProduksi,
  perluKetikRef,
  refKetikanCocok,
  refSupabase,
  smtpUjiKotakProduksi,
  tujuanUjiDiizinkan,
} from '../src/lib/lingkungan';
import { diagnosisLingkungan } from '../src/lib/diagnosis-lingkungan';
import { alihkanSurat, pesertaKalender, tujuanAsli } from '../src/lib/surat-uji';
import { alamatEmailAman } from '../src/lib/alamat-email';
import { readFileSync } from 'node:fs';
import { cocokBearer } from '../src/lib/rahasia-cron';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SERVER_SIBUK } from '../src/lib/galat-klien';
import { Prisma } from '@prisma/client';

let lolos = 0;
let gagal = 0;

function sama(judul: string, dapat: unknown, harusnya: unknown) {
  if (JSON.stringify(dapat) === JSON.stringify(harusnya)) {
    lolos += 1;
    console.log(`  ✓ ${judul}`);
  } else {
    gagal += 1;
    console.log(`  ✗ ${judul}\n      dapat:    ${JSON.stringify(dapat)}\n      harusnya: ${JSON.stringify(harusnya)}`);
  }
}

const POOLER_PROD = `postgresql://postgres.${PRODUKSI_REF}:rahasia@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`;
const LANGSUNG_PROD = `postgresql://postgres:rahasia@db.${PRODUKSI_REF}.supabase.co:5432/postgres`;
const URL_PROD = `https://${PRODUKSI_REF}.supabase.co`;
const POOLER_UJI = 'postgresql://postgres.stagingref123:rahasia@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres';

console.log('\nMenentukan lingkungan');
sama('APP_LINGKUNGAN=staging → uji', lingkunganUji({ APP_LINGKUNGAN: 'staging' }), true);
sama('Preview Vercel tanpa APP_LINGKUNGAN → TETAP uji', lingkunganUji({ VERCEL_ENV: 'preview' }), true);
sama('produksi Vercel → bukan uji', lingkunganUji({ VERCEL_ENV: 'production' }), false);
sama('lokal tanpa apa pun → bukan uji', lingkunganUji({}), false);
sama('APP_LINGKUNGAN lain (salah ketik) → bukan uji', lingkunganUji({ APP_LINGKUNGAN: 'Staging ' }), false);

console.log('\nMembaca project ref');
sama('pooler (postgres.<ref>)', refSupabase(POOLER_PROD), PRODUKSI_REF);
sama('langsung (db.<ref>.supabase.co)', refSupabase(LANGSUNG_PROD), PRODUKSI_REF);
sama('URL proyek (https://<ref>.supabase.co)', refSupabase(URL_PROD), PRODUKSI_REF);
sama('Postgres lokal → null', refSupabase('postgresql://postgres:x@localhost:5432/db'), null);
sama('kosong → null', refSupabase(undefined), null);
sama('bukan URL → null', refSupabase('bukan url'), null);

console.log('\nMenolak lingkungan uji yang menunjuk produksi');
sama('produksi tidak pernah ditolak', periksaLingkungan({ DATABASE_URL: POOLER_PROD }), []);
sama('staging + DATABASE_URL produksi → ditolak', periksaLingkungan({ APP_LINGKUNGAN: 'staging', DATABASE_URL: POOLER_PROD }).length, 1);
sama('Preview + DIRECT_URL produksi → ditolak', periksaLingkungan({ VERCEL_ENV: 'preview', DIRECT_URL: LANGSUNG_PROD }).length, 1);
sama('staging + SUPABASE_URL produksi → ditolak', periksaLingkungan({ APP_LINGKUNGAN: 'staging', SUPABASE_URL: URL_PROD }).length, 1);
sama('staging + database staging → boleh', periksaLingkungan({ APP_LINGKUNGAN: 'staging', DATABASE_URL: POOLER_UJI }), []);
sama(
  'alamat alihan berkoma → ditolak',
  periksaLingkungan({ APP_LINGKUNGAN: 'staging', MAIL_ALIHKAN_KE: 'a@x.id, b@x.id' }).length,
  1,
);
sama(
  'alamat alihan bernama → ditolak',
  periksaLingkungan({ APP_LINGKUNGAN: 'staging', MAIL_ALIHKAN_KE: 'Uji <a@x.id>' }).length,
  1,
);
sama('satu alamat alihan → boleh', periksaLingkungan({ APP_LINGKUNGAN: 'staging', MAIL_ALIHKAN_KE: 'uji@infarm.co.id' }), []);

console.log('\nSurat di lingkungan uji');
const surat = { ke: 'pelamar@gmail.com', tembusan: ['user@infarm.co.id'], perihal: 'Undangan' };
sama('produksi → BIASA, tidak diubah', alihkanSurat(surat, {}).mode, 'BIASA');
sama('uji tanpa alihan → DITAHAN', alihkanSurat(surat, { APP_LINGKUNGAN: 'staging' }), {
  mode: 'TAHAN',
  tujuanAsli: ['pelamar@gmail.com', 'user@infarm.co.id'],
});
const alih = alihkanSurat(surat, { APP_LINGKUNGAN: 'staging', MAIL_ALIHKAN_KE: 'uji@infarm.co.id' });
sama('uji dengan alihan → hanya ke alamat uji', alih.mode === 'ALIHKAN' ? alih.ke : null, 'uji@infarm.co.id');
sama(
  '...perihal menyebut tujuan aslinya',
  alih.mode === 'ALIHKAN' && alih.perihal.includes('pelamar@gmail.com') && alih.perihal.includes('user@infarm.co.id'),
  true,
);
sama(
  'Preview tanpa APP_LINGKUNGAN → tetap ditahan',
  alihkanSurat(surat, { VERCEL_ENV: 'preview' }).mode,
  'TAHAN',
);
sama(
  '"to" berkoma (undangan internal) dipecah satu-satu',
  tujuanAsli('a@x.id, b@x.id,c@x.id', ['d@x.id']),
  ['a@x.id', 'b@x.id', 'c@x.id', 'd@x.id'],
);

console.log('\nPeserta undangan kalender');
const peserta = [{ email: 'pewawancara@infarm.co.id' }, { email: 'rekrutmen@infarm.co.id' }];
sama('produksi → peserta asli', pesertaKalender(peserta, {}), peserta);
sama('uji ditahan → kosong', pesertaKalender(peserta, { APP_LINGKUNGAN: 'staging' }), []);
sama(
  'uji dialihkan → alamat uji saja',
  pesertaKalender(peserta, { APP_LINGKUNGAN: 'staging', MAIL_ALIHKAN_KE: 'uji@infarm.co.id' }),
  [{ email: 'uji@infarm.co.id' }],
);

console.log('\nPreview dengan kotak uji sendiri ("email B", 21 Oktober 2026)');
const B = {
  APP_LINGKUNGAN: 'staging',
  IMAP_USER: 'dataanalyst@infarm.co.id',
  SMTP_USER: 'dataanalyst@infarm.co.id',
  SMTP_FROM_EMAIL: 'dataanalyst@infarm.co.id',
};
sama('kotak uji → boleh start', periksaLingkungan(B), []);
sama('IMAP dari kotak uji → boleh menarik lamaran', imapUjiDiizinkan(B), true);
sama('IMAP di staging tanpa IMAP_USER → tidak menarik', imapUjiDiizinkan({ APP_LINGKUNGAN: 'staging' }), false);
sama('IMAP di produksi tidak diatur aturan ini', imapUjiDiizinkan({ IMAP_USER: 'hrd@infarm.co.id' }), false);
sama(
  'staging menarik dari kotak PRODUKSI → ditolak',
  periksaLingkungan({ ...B, IMAP_USER: 'HRD@infarm.co.id' }).length,
  1,
);
sama(
  'staging MENGIRIM atas nama kotak produksi → ditolak',
  periksaLingkungan({ ...B, SMTP_USER: 'hrd@infarm.co.id', SMTP_FROM_EMAIL: 'hrd@infarm.co.id' }).length,
  2,
);
sama('produksi memakai kotak produksi → tidak ditolak', periksaLingkungan({ IMAP_USER: 'hrd@infarm.co.id', SMTP_USER: 'hrd@infarm.co.id' }), []);
const L = { ...B, MAIL_UJI_KIRIM_LANGSUNG: 'true' };
sama(
  'MAIL_UJI_KIRIM_LANGSUNG=true, tujuan di DAFTAR IZIN → dikirim ke tujuan aslinya',
  alihkanSurat({ ke: 'penguji@contoh.test', tembusan: ['user@infarm.co.id'], perihal: 'Undangan' }, L),
  {
    mode: 'LANGSUNG',
    tujuanAsli: ['penguji@contoh.test', 'user@infarm.co.id'],
    ke: 'penguji@contoh.test',
    tembusan: ['user@infarm.co.id'],
    ditahan: [],
  },
);

console.log('\nDaftar tujuan yang diizinkan untuk kirim langsung (K2, 22 Oktober 2026)');
sama('domain infarm.co.id → diizinkan', tujuanUjiDiizinkan('Siapa@Infarm.co.id', L), true);
sama('domain contoh.test → diizinkan', tujuanUjiDiizinkan('kandidat.1@contoh.test', L), true);
sama('bentuk "Nama <alamat>" dibaca alamatnya', tujuanUjiDiizinkan('Penguji <penguji@contoh.test>', L), true);
sama('SUBDOMAIN tidak ikut', tujuanUjiDiizinkan('x@mail.infarm.co.id', L), false);
sama('akhiran mirip tidak ikut', tujuanUjiDiizinkan('x@bukaninfarm.co.id', L), false);
sama('gmail tanpa daftar → ditolak', tujuanUjiDiizinkan('pelamar@gmail.com', L), false);
sama(
  'gmail di MAIL_UJI_IZIN_TUJUAN → diizinkan',
  tujuanUjiDiizinkan('Penguji.Pribadi@gmail.com', { ...L, MAIL_UJI_IZIN_TUJUAN: 'a@b.co, penguji.pribadi@gmail.com' }),
  true,
);
console.log('\nDaftar izin tidak bisa dikecoh pengurai alamat nodemailer (BUG-003, 28 Oktober 2026)');
for (const [nama, tujuan] of [
  ['komentar menyembunyikan domain asli', 'x@gmail.com(infarm.co.id)'],
  ['komentar berisi alamat izin', 'x@gmail.com (y@infarm.co.id)'],
  ['nama berkurung sudut ganda', 'y@infarm.co.id <x@gmail.com> <z@contoh.test>'],
  ['nama memuat @', 'y@infarm.co.id <x@contoh.test>'],
  ['kutip di bagian lokal', '"x@gmail.com"@infarm.co.id'],
  ['">" di dalam kutip', 'Nama <"x>"@infarm.co.id>'],
  ['komentar di dalam kurung sudut', 'Nama <x(@gmail.com)@infarm.co.id>'],
  ['grup alamat', 'grup: x@gmail.com; y@infarm.co.id'],
  ['titik koma di nama', 'a;b <x@infarm.co.id>'],
] as const) {
  sama(`${nama} → ditolak`, tujuanUjiDiizinkan(tujuan, L), false);
}
sama('nama polos tetap diterima', tujuanUjiDiizinkan('Penguji Satu <penguji@contoh.test>', L), true);
sama(
  'yang diserahkan ke nodemailer alamat BERSIH, bukan teks aslinya',
  alihkanSurat({ ke: 'Penguji <Penguji@Contoh.test>', tembusan: ['Bos <bos@infarm.co.id>'], perihal: 'x' }, L),
  {
    mode: 'LANGSUNG',
    tujuanAsli: ['Penguji <Penguji@Contoh.test>', 'Bos <bos@infarm.co.id>'],
    ke: 'penguji@contoh.test',
    tembusan: ['bos@infarm.co.id'],
    ditahan: [],
  },
);
sama('MAIL_ALIHKAN_KE berkurung → ditolak saat boot', periksaLingkungan({ ...B, MAIL_ALIHKAN_KE: 'a@b.co(c)' }).length, 1);

console.log('\nalamatEmailAman() tetap longgar untuk alamat sehari-hari');
for (const a of [
  'budi@gmail.com',
  'budi.santoso+lamaran@gmail.com',
  "o'neil@contoh.test",
  'x_y-z@mail.kampus.ac.id',
  'nama@domain-sangat-panjang.co.id',
  'pelamar@bücher.de',
  '  spasi.di.tepi@gmail.com  ',
]) {
  sama(`"${a.trim()}" → diterima`, alamatEmailAman(a), true);
}
for (const a of ['', 'tanpa-at', 'a@@b.co', 'a@b', 'a@b.', 'a@.b', 'a@b..co', 'a b@c.co', 'a@b.co,c@d.co', 'x'.repeat(250) + '@b.co']) {
  sama(`"${a.slice(0, 30)}" → ditolak`, alamatEmailAman(a), false);
}

sama('tujuan utama di luar daftar → DITAHAN seluruhnya (tembusan tidak menerima)', alihkanSurat(surat, L), {
  mode: 'TAHAN_TUJUAN',
  tujuanAsli: ['pelamar@gmail.com', 'user@infarm.co.id'],
  ditahan: ['pelamar@gmail.com'],
});
sama(
  'tembusan di luar daftar → dibuang, tujuan utama tetap',
  alihkanSurat({ ke: 'user@infarm.co.id', tembusan: ['luar@gmail.com', 'b@contoh.test'], perihal: 'x' }, L),
  {
    mode: 'LANGSUNG',
    tujuanAsli: ['user@infarm.co.id', 'luar@gmail.com', 'b@contoh.test'],
    ke: 'user@infarm.co.id',
    tembusan: ['b@contoh.test'],
    ditahan: ['luar@gmail.com'],
  },
);
sama(
  'to berkoma campuran → hanya yang diizinkan',
  (alihkanSurat({ ke: 'a@infarm.co.id, b@gmail.com', perihal: 'x' }, L) as { ke?: string }).ke,
  'a@infarm.co.id',
);
sama(
  'MAIL_UJI_IZIN_TUJUAN berisi bukan alamat → boot ditolak',
  periksaLingkungan({ ...B, MAIL_UJI_IZIN_TUJUAN: 'penguji@gmail.com, bukan-alamat' }).length,
  1,
);
sama('MAIL_UJI_IZIN_TUJUAN sah → boleh start', periksaLingkungan({ ...B, MAIL_UJI_IZIN_TUJUAN: 'a@gmail.com,b@yahoo.com' }), []);
sama('daftar izin tidak berlaku di produksi (BIASA)', alihkanSurat(surat, { MAIL_UJI_KIRIM_LANGSUNG: 'true' }).mode, 'BIASA');
sama('…tanpa saklar → tetap DITAHAN', alihkanSurat(surat, B).mode, 'TAHAN');
sama('saklar bukan "true" persis → tetap DITAHAN', alihkanSurat(surat, { ...B, MAIL_UJI_KIRIM_LANGSUNG: 'ya' }).mode, 'TAHAN');
sama('saklar di produksi tidak berarti apa-apa', kirimLangsungUji({ MAIL_UJI_KIRIM_LANGSUNG: 'true' }), false);
sama(
  'kirim langsung → peserta kalender yang diizinkan saja',
  pesertaKalender([...peserta, { email: 'tamu@gmail.com' }], { ...B, MAIL_UJI_KIRIM_LANGSUNG: 'true' }),
  peserta,
);

console.log('\nKeterangan lencana STAGING mengikuti mode surat (22 Oktober 2026)');
sama(
  'kirim langsung + SMTP → menyebut pengirim, domain izin, & jumlah alamat',
  keteranganLencanaUji({ ...B, MAIL_UJI_KIRIM_LANGSUNG: 'true', MAIL_UJI_IZIN_TUJUAN: 'a@gmail.com' }, true),
  'Lingkungan uji — surat dikirim langsung dari dataanalyst@infarm.co.id, hanya ke infarm.co.id, contoh.test, dan 1 alamat di MAIL_UJI_IZIN_TUJUAN; tujuan lain ditahan.',
);
sama(
  'kirim langsung tanpa daftar alamat → tanpa "dan N alamat"',
  keteranganLencanaUji({ ...B, MAIL_UJI_KIRIM_LANGSUNG: 'true' }, true).includes('MAIL_UJI_IZIN_TUJUAN'),
  false,
);
sama(
  'dialihkan + SMTP → menyebut alamat alihan',
  keteranganLencanaUji({ APP_LINGKUNGAN: 'staging', MAIL_ALIHKAN_KE: 'uji@infarm.co.id' }, true),
  'Lingkungan uji — semua surat dialihkan ke uji@infarm.co.id.',
);
sama(
  'SMTP tidak ada → ditahan, walau saklar menyala',
  keteranganLencanaUji({ ...B, MAIL_UJI_KIRIM_LANGSUNG: 'true' }, false),
  'Lingkungan uji — surat ditahan, tidak ada yang terkirim.',
);
sama('tanpa saklar & tanpa alihan → ditahan', keteranganLencanaUji(B, true), 'Lingkungan uji — surat ditahan, tidak ada yang terkirim.');

console.log('\nImporter & seed menolak produksi tanpa --produksi (23 Oktober 2026)');
{
  const prod = { DATABASE_URL: POOLER_PROD, DIRECT_URL: LANGSUNG_PROD };
  const stg = {
    DATABASE_URL: 'postgresql://postgres.stagingref123:x@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres',
    DIRECT_URL: 'postgresql://postgres:x@db.stagingref123.supabase.co:5432/postgres',
  };
  sama('produksi tanpa --produksi → ditolak', tolakTulisProduksi(prod, ['--kode', 'CFIT', '--alasan', 'x']) !== null, true);
  sama('produksi lewat DIRECT_URL saja → ditolak', tolakTulisProduksi({ DIRECT_URL: LANGSUNG_PROD }, []) !== null, true);
  sama('produksi dengan --produksi → boleh (lalu ref diketik)', tolakTulisProduksi(prod, ['--kode', 'CFIT', '--produksi']), null);
  sama('… --produksi polos menuntut ref diketik', perluKetikRef(prod, ['--produksi']), true);
  sama('--produksi=<ref benar> → boleh tanpa mengetik', [tolakTulisProduksi(prod, ['--produksi=aeadrpxrfyavguiemxpn']), perluKetikRef(prod, ['--produksi=aeadrpxrfyavguiemxpn'])], [null, false]);
  sama('--produksi=<ref salah> → ditolak', tolakTulisProduksi(prod, ['--produksi=salah']) !== null, true);
  sama('ref ketikan dibandingkan persis', [refKetikanCocok(' aeadrpxrfyavguiemxpn '), refKetikanCocok('aeadrpxrfyavguiemxp')], [true, false]);
  sama('staging tanpa bendera → boleh', tolakTulisProduksi(stg, ['--kode', 'CFIT']), null);
  sama('staging DENGAN --produksi → ditolak (salah sasaran)', tolakTulisProduksi(stg, ['--produksi']) !== null, true);
  sama('--periksa ke produksi → boleh HANYA untuk skrip yang mendukungnya', tolakTulisProduksi(prod, ['--kode', 'SEMUA', '--periksa'], { dukungPeriksa: true }), null);
  sama('--periksa pada skrip yang tidak mendukungnya → TETAP ditolak (celah putaran 8)', tolakTulisProduksi(prod, ['--hapus', '--periksa']) !== null, true);
  const dilarang = { produksiDilarang: true };
  sama('reset:* ke produksi → ditolak', tolakTulisProduksi(prod, ['--hapus'], dilarang) !== null, true);
  sama('reset:* ke produksi DENGAN --produksi → tetap ditolak', tolakTulisProduksi(prod, ['--hapus', '--produksi'], dilarang) !== null, true);
  sama('reset:* ke produksi dengan --periksa → tetap ditolak', tolakTulisProduksi(prod, ['--periksa'], dilarang) !== null, true);
  sama('reset:* ke staging → boleh', tolakTulisProduksi(stg, ['--hapus'], dilarang), null);
}

console.log('\nBUG-027 — rahasia cron dibandingkan aman-waktu');
{
  sama('Bearer yang benar diterima', cocokBearer('Bearer rahasia-panjang-123456', 'rahasia-panjang-123456'), true);
  sama('rahasia salah ditolak', cocokBearer('Bearer rahasia-panjang-12345X', 'rahasia-panjang-123456'), false);
  sama('panjang berbeda ditolak tanpa melempar', cocokBearer('Bearer x', 'rahasia-panjang-123456'), false);
  sama('tanpa header ditolak', cocokBearer(null, 'rahasia-panjang-123456'), false);
  for (const r of ['src/app/api/cron/lamaran-sync/route.ts', 'src/app/api/cron/simulasi-bersih/route.ts']) {
    const s = readFileSync(r, 'utf8');
    sama(`${r} memakai cocokBearer, bukan !==`, s.includes('cocokBearer(') && !s.includes('!== `Bearer'), true);
  }
}

console.log('\nBUG-015 — galat infrastruktur tidak diteruskan ke browser');
{
  const diam = () => undefined;
  const prismaGalat = new Prisma.PrismaClientKnownRequestError('Invalid `prisma.application.update()` invocation in /var/task/x.js', { code: 'P2025', clientVersion: '5.22.0' });
  sama('galat Prisma → 500 + kalimat umum', galatKlien(prismaGalat, 'x', diam), { pesan: PESAN_GALAT_SERVER, internal: true });
  // B1 (audit 18 November 2026): transaksi kehabisan waktu / pool penuh → "Server sedang sibuk".
  for (const code of ['P2028', 'P2024']) {
    const sibuk = new Prisma.PrismaClientKnownRequestError('Transaction already closed', { code, clientVersion: '5.22.0' });
    sama(`${code} → "Server sedang sibuk. Coba lagi."`, galatKlien(sibuk, 'x', diam), { pesan: PESAN_SERVER_SIBUK, internal: true });
  }
  const smtp = Object.assign(new Error('Connection timeout to mail.infarm.co.id:465'), { code: 'ETIMEDOUT' });
  sama('galat jaringan/SMTP berkode E… → 500', galatKlien(smtp, 'x', diam).internal, true);
  sama('pesan domain (Error biasa) tetap diteruskan', galatKlien(new Error('Lamaran tidak ditemukan.'), 'x', diam), { pesan: 'Lamaran tidak ditemukan.', internal: false });
  sama('bukan Error → cadangan', galatKlien('aneh', 'Tindakan gagal.', diam), { pesan: 'Tindakan gagal.', internal: false });
  const RUTE = [
    'kiriman/route.ts', 'lamaran/manual/route.ts', 'lamaran/sync/route.ts', 'lamaran/[id]/route.ts', 'lowongan/[id]/route.ts',
    'screening/dokumen/[akarId]/route.ts', 'screening/form/route.ts', 'screening/form/[id]/route.ts', 'screening/jawaban/[id]/route.ts',
    'screening/jenis-form/route.ts', 'screening/naskah/route.ts', 'screening/naskah/[id]/route.ts', 'screening/tautan/route.ts',
    'sessions/[sessionId]/route.ts', 'simulasi/route.ts', 'surat/[id]/route.ts',
  ];
  const tanpa = RUTE.filter((r) => {
    const s = readFileSync(`src/app/api/hrd/${r}`, 'utf8');
    return !s.includes('galatKlien(error') || s.includes('error instanceof Error ? error.message');
  });
  sama(`${RUTE.length} route HRD memakai galatKlien, tanpa pola lama`, tanpa, []);
}

console.log('\nBUG-033 — pesan mode surat dev:staging');
{
  const s = readFileSync('scripts/dev-staging.ts', 'utf8');
  sama('dev:staging menyusun pesannya dari keteranganLencanaUji + suratDitahan', s.includes('keteranganLencanaUji(env, !suratDitahan())'), true);
  sama('dev:staging tidak lagi menulis "surat ditahan" sendiri', s.includes(": 'surat ditahan'"), false);
  sama('alihan + SMTP → bunyi "dialihkan ke …"', keteranganLencanaUji({ ...B, MAIL_ALIHKAN_KE: 'a@b.test' }, true), 'Lingkungan uji — semua surat dialihkan ke a@b.test.');
  sama('tanpa SMTP → "ditahan"', keteranganLencanaUji({ ...B, MAIL_ALIHKAN_KE: 'a@b.test' }, false), 'Lingkungan uji — surat ditahan, tidak ada yang terkirim.');
}

console.log('\nSurat di PREVIEW: hanya ke daftar izin (keputusan pemilik 6 November 2026)');
{
  const P = { VERCEL_ENV: 'preview', MAIL_UJI_KIRIM_LANGSUNG: 'true', MAIL_UJI_IZIN_TUJUAN: 'Penguji@Gmail.com' };
  const satu = (ke: string, e: Record<string, string>) => alihkanSurat({ ke, perihal: 'X' }, e).mode;
  sama('alamat di daftar izin → dikirim langsung', satu('penguji@gmail.com', P), 'LANGSUNG');
  sama('@contoh.test di luar daftar → ditahan', satu('a@contoh.test', P), 'TAHAN_TUJUAN');
  sama('@infarm.co.id di luar daftar → ditahan', satu('a@infarm.co.id', P), 'TAHAN_TUJUAN');
  sama('alamat lain → ditahan', satu('pelamar@gmail.com', P), 'TAHAN_TUJUAN');
  sama('daftar izin kosong → semua ditahan', satu('a@contoh.test', { VERCEL_ENV: 'preview', MAIL_UJI_KIRIM_LANGSUNG: 'true' }), 'TAHAN_TUJUAN');
  sama('tanpa kirim langsung → ditahan', satu('penguji@gmail.com', { VERCEL_ENV: 'preview', MAIL_UJI_IZIN_TUJUAN: 'penguji@gmail.com' }), 'TAHAN');
  sama('MAIL_ALIHKAN_KE diabaikan di preview', satu('pelamar@gmail.com', { VERCEL_ENV: 'preview', MAIL_ALIHKAN_KE: 'a@b.test' }), 'TAHAN');
  sama('tembusan di luar daftar dibuang', (() => {
    const h = alihkanSurat({ ke: 'penguji@gmail.com', tembusan: ['user@infarm.co.id'], perihal: 'X' }, P);
    return h.mode === 'LANGSUNG' ? h.tembusan : null;
  })(), []);
  sama('peserta kalender hanya yang diizinkan', pesertaKalender([{ email: 'penguji@gmail.com' }, { email: 'a@infarm.co.id' }], P), [{ email: 'penguji@gmail.com' }]);
  sama('staging di laptop tetap aturan K2', tujuanUjiDiizinkan('a@contoh.test', { APP_LINGKUNGAN: 'staging', MAIL_UJI_KIRIM_LANGSUNG: 'true' }), true);
  sama('produksi tidak tersentuh', alihkanSurat({ ke: 'pelamar@gmail.com', perihal: 'X' }, { VERCEL_ENV: 'production', MAIL_UJI_KIRIM_LANGSUNG: 'true' }).mode, 'BIASA');
  sama('lencana preview tanpa daftar izin', keteranganLencanaUji({ VERCEL_ENV: 'preview', MAIL_UJI_KIRIM_LANGSUNG: 'true' }, true), 'Lingkungan uji — daftar izin kosong, semua surat ditahan.');
  sama('lencana preview tidak menyebut domain', keteranganLencanaUji({ ...P, SMTP_FROM_EMAIL: 'uji@x.id' }, true).includes('contoh.test'), false);
}

console.log('\nAkun email produksi ditolak di preview/staging');
{
  const P = { VERCEL_ENV: 'preview' };
  for (const k of ['SMTP_USER', 'SMTP_FROM_EMAIL', 'SMTP_REPLY_TO', 'IMAP_USER']) {
    sama(`${k} = kotak produksi → aplikasi menolak start`, periksaLingkungan({ ...P, [k]: ' HRD@infarm.co.id ' }).length, 1);
  }
  sama('Tarik email dari kotak produksi ditolak', imapUjiDiizinkan({ ...P, IMAP_USER: 'hrd@infarm.co.id' }), false);
  sama('Tarik email dari kotak uji boleh', imapUjiDiizinkan({ ...P, IMAP_USER: 'uji@contoh-uji.id' }), true);
  sama('kirim dari kotak produksi terdeteksi', smtpUjiKotakProduksi({ ...P, SMTP_REPLY_TO: 'hrd@infarm.co.id' }), true);
  sama('kirim dari kotak uji tidak terdeteksi', smtpUjiKotakProduksi({ ...P, SMTP_USER: 'uji@contoh-uji.id' }), false);
  sama('produksi memakai kotaknya sendiri → tidak terdeteksi', smtpUjiKotakProduksi({ VERCEL_ENV: 'production', SMTP_USER: 'hrd@infarm.co.id' }), false);
  const envTs = readFileSync('src/lib/env.ts', 'utf8');
  sama('SMTP asli membaca penjaganya', envTs.includes('if (smtpUjiKotakProduksi()) return null;'), true);
  sama('Tarik email membaca penjaganya', envTs.includes('if (lingkunganUji() && !imapUjiDiizinkan()) return null;'), true);
}

console.log('\nPenjaga database: semua pintu, preview hanya staging');
{
  const P = { VERCEL_ENV: 'preview' };
  const pool = (ref: string) => `postgresql://postgres.${ref}:x@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`;
  sama('preview + database staging → boleh', periksaLingkungan({ ...P, DATABASE_URL: pool(STAGING_REF), DIRECT_URL: pool(STAGING_REF) }), []);
  sama('preview + database produksi → ditolak', periksaLingkungan({ ...P, DATABASE_URL: pool(PRODUKSI_REF) }).length, 1);
  sama('preview + proyek lain → ditolak', periksaLingkungan({ ...P, DATABASE_URL: pool('proyeklain') }).length, 1);
  sama('preview + alamat tak terbaca → ditolak', periksaLingkungan({ ...P, DATABASE_URL: 'postgresql://u:x@localhost:5432/db' }).length, 1);
  sama('laptop boleh Postgres lokal', periksaLingkungan({ APP_LINGKUNGAN: 'staging', DATABASE_URL: 'postgresql://u:x@localhost:5432/db' }), []);
  sama('preview + APP_BASE_URL produksi → ditolak', periksaLingkungan({ ...P, APP_BASE_URL: 'https://infarm-rekrutmen.vercel.app' }).length, 1);
  sama('preview + NEXTAUTH_URL produksi → ditolak', periksaLingkungan({ ...P, NEXTAUTH_URL: 'https://INFARM-rekrutmen.vercel.app/' }).length, 1);
  sama('preview + alamat preview → boleh', periksaLingkungan({ ...P, APP_BASE_URL: 'https://infarm-rekrutmen-git-x.vercel.app' }), []);
  sama('produksi + alamat produksi → boleh', periksaLingkungan({ VERCEL_ENV: 'production', APP_BASE_URL: 'https://infarm-rekrutmen.vercel.app', DATABASE_URL: pool(PRODUKSI_REF) }), []);
  const awal = (f: string) => readFileSync(f, 'utf8').split(/\r?\n/).find((l) => l.startsWith('import '));
  sama('prisma.ts memuat penjaga LEBIH DULU', awal('src/lib/prisma.ts'), "import './penjaga-lingkungan';");
  sama('env.ts memuat penjaga LEBIH DULU', awal('src/lib/env.ts'), "import './penjaga-lingkungan';");
  sama('penjaga hanya bergantung pada aturan murni', readFileSync('src/lib/penjaga-lingkungan.ts', 'utf8').match(/from '[^']+'/g), ["from './lingkungan'"]);
}

console.log('\nHalaman diagnosis: tidak ada di produksi, tanpa rahasia');
{
  const RAHASIA = 'RAHASIA-JANGAN-TAMPIL';
  const E = {
    VERCEL_ENV: 'preview',
    APP_LINGKUNGAN: 'staging',
    DATABASE_URL: `postgresql://postgres.${STAGING_REF}:${RAHASIA}@aws-0-x.pooler.supabase.com:6543/postgres?x=${RAHASIA}`,
    DIRECT_URL: `postgresql://postgres.${STAGING_REF}:${RAHASIA}@aws-0-x.pooler.supabase.com:5432/postgres`,
    NEXTAUTH_SECRET: RAHASIA,
    NEXTAUTH_URL: `https://u:${RAHASIA}@x.vercel.app`,
    CANDIDATE_TOKEN_SECRET: RAHASIA,
    CRON_SECRET: RAHASIA,
    SMTP_PASSWORD: RAHASIA,
    IMAP_PASSWORD: RAHASIA,
    SUPABASE_SERVICE_ROLE_KEY: RAHASIA,
    SMTP_USER: 'uji@contoh-uji.id',
    SMTP_FROM_EMAIL: 'uji@contoh-uji.id',
    IMAP_USER: 'uji@contoh-uji.id',
    IMAP_HOST: 'mail.contoh-uji.id',
    APP_BASE_URL: `https://u:${RAHASIA}@x.vercel.app/jalur?k=${RAHASIA}`,
    MAIL_UJI_KIRIM_LANGSUNG: 'true',
    MAIL_UJI_IZIN_TUJUAN: 'penguji@gmail.com',
    VERCEL_GIT_COMMIT_SHA: 'abcdef1234567',
  };
  const d = diagnosisLingkungan(E, true);
  sama('produksi → tidak ada', diagnosisLingkungan({ ...E, VERCEL_ENV: 'production', APP_LINGKUNGAN: '' }, true), null);
  sama('tanpa penanda apa pun → tidak ada', diagnosisLingkungan({ SMTP_PASSWORD: RAHASIA }, true), null);
  sama('tidak ada rahasia di hasilnya', JSON.stringify(d).includes(RAHASIA), false);
  sama('ref dipotong 6 huruf, tertulis staging', [d?.refDatabase, d?.databaseStaging], [STAGING_REF.slice(0, 6), true]);
  sama('bukan staging terbaca', diagnosisLingkungan({ VERCEL_ENV: 'preview', DATABASE_URL: 'postgresql://postgres.lain:x@a.supabase.com/p' }, true)?.databaseStaging, false);
  sama('mode, izin, alamat', [d?.modeSurat, d?.izinTujuan, d?.smtpPengirim, d?.imapAkun, d?.imapHost], ['KIRIM_LANGSUNG', ['penguji@gmail.com'], 'uji@contoh-uji.id', 'uji@contoh-uji.id', 'mail.contoh-uji.id']);
  sama('APP_BASE_URL hanya alamat dasarnya', d?.appBaseUrl, 'https://x.vercel.app');
  sama('NEXTAUTH_URL hanya ya/tidak', d?.nextauthUrlTerisi, true);
  sama('commit dipendekkan', d?.commit, 'abcdef1');
  sama('SMTP_USER berisi password tidak tampil', JSON.stringify(diagnosisLingkungan({ ...E, SMTP_USER: RAHASIA }, true)).includes(RAHASIA), false);
  const hal = readFileSync('src/app/hrd/diagnosis/page.tsx', 'utf8');
  sama('halaman: lingkungan diperiksa sebelum login', hal.indexOf('if (!lingkunganUji()) notFound();') > 0 && hal.indexOf('if (!lingkunganUji()) notFound();') < hal.indexOf('await requireAdmin();'), true);
  sama('halaman: hanya admin', hal.includes('await requireAdmin();'), true);
  sama('halaman: tidak menyebut variabel rahasia', /PASSWORD|SECRET_KEY|SERVICE_ROLE|NEXTAUTH_SECRET|TOKEN_SECRET|DATABASE_URL|DIRECT_URL/.test(hal), false);
  // 2 = diagnosisLingkungan + keadaan AI_KUNCI_ENKRIPSI (hanya kosong / sah / jumlah huruf, nilainya tidak pernah tampil).
  sama('halaman: isi hanya dari diagnosisLingkungan + keadaan kunci AI', (hal.match(/process.env/g) ?? []).length, 2);
  const lay = readFileSync('src/app/hrd/layout.tsx', 'utf8');
  sama('lencana menaut hanya untuk admin', lay.includes("pengguna.role === UserRole.ADMIN ? (") && lay.includes('href="/hrd/diagnosis"'), true);
}

console.log('\nSalin tautan: lingkungan uji saja');
{
  const rt = readFileSync('src/app/api/hrd/sessions/[sessionId]/salin-tautan/route.ts', 'utf8');
  sama('route: lingkungan diperiksa paling awal (404)', rt.indexOf('if (!lingkunganUji())') > 0 && rt.indexOf('if (!lingkunganUji())') < rt.indexOf('getApiHrdUser()'), true);
  sama('route: butuh login', rt.includes('getApiHrdUser()'), true);
  sama('route: tautan dicabut tidak diberikan', rt.includes('revokedAt: null'), true);
  sama('route: setiap penyalinan dicatat', rt.includes('reviewLog.create'), true);
  sama('panel: tombol bergantung pada server', readFileSync('src/app/hrd/_ui/KirimHasilUser.tsx', 'utf8').includes('salinTautan={isi.salinTautan}') && readFileSync('src/app/hrd/_ui/KirimHasilUser.tsx', 'utf8').includes('salinTautan && u.tautanAda'), true);
  sama('daftar: penanda dari lingkunganUji()', readFileSync('src/app/api/hrd/sessions/[sessionId]/kirim-hasil/route.ts', 'utf8').includes('salinTautan: lingkunganUji()'), true);
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
