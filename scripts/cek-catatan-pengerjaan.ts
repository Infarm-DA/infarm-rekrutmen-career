/**
 * cek:catatan-pengerjaan — catatan pengerjaan (putaran 4), TANPA database.
 * Mengunci: kalimat persis mockup TinjauCatatan, kiriman yang diterima, TIDAK tampil di
 * /u (Lembar user) maupun ke kandidat, pencatat terpisah dari simpan jawaban, dan
 * kalimat privasi /t persis mockup KandidatPrivasi.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { bacaKirimanCatat, kalimatCatatanPengerjaan, KALIMAT_PRIVASI, tulisLama } from '../src/lib/catatan-pengerjaan';

let lolos = 0;
let gagal = 0;
function benar(nama: string, ok: boolean) {
  if (ok) lolos += 1;
  else gagal += 1;
  console.log(`  ${ok ? 'ok  ' : 'GAGAL'} ${nama}`);
}
const mnt = (m: number, d = 0) => (m * 60 + d) * 1000;

console.log('Kalimat (persis mockup TinjauCatatan)');
benar(
  'tab tes: lama dari batas · keluar halaman · perangkat',
  kalimatCatatanPengerjaan({ lamaMs: mnt(21), batasMs: mnt(26), keluar: [mnt(0, 40), mnt(0, 40), mnt(0, 20)], tempel: null, perangkat: 1 }) ===
    'lama 21 mnt dari 26 mnt · keluar halaman 3× (total 1 mnt 40 dtk) · dikerjakan dari 1 perangkat',
);
benar(
  'tab tes teknis: tanpa batas · tempel teks per soal',
  kalimatCatatanPengerjaan({ lamaMs: mnt(38), batasMs: null, keluar: [mnt(4), mnt(5, 12)], tempel: [3, 5, 3], perangkat: 2 }) ===
    'lama 38 mnt · keluar halaman 2× (total 9 mnt 12 dtk) · tempel teks 2× (soal 3 dan 5) · dikerjakan dari 2 perangkat',
);
benar('tanpa kejadian → "tidak keluar halaman"', kalimatCatatanPengerjaan({ lamaMs: mnt(9), batasMs: mnt(10), keluar: [], tempel: null, perangkat: 1 }) === 'lama 9 mnt dari 10 mnt · tidak keluar halaman · dikerjakan dari 1 perangkat');
benar('tempel teks tidak disebut di psikotes (tempel null)', !kalimatCatatanPengerjaan({ lamaMs: mnt(5), batasMs: null, keluar: [], tempel: null, perangkat: 1 }).includes('tempel'));
benar('perangkat tidak dilacak (tes teknis) → tidak disebut', !kalimatCatatanPengerjaan({ lamaMs: mnt(5), batasMs: null, keluar: [], tempel: [], perangkat: null }).includes('perangkat'));
benar('lama belum ada → bagiannya dilewati', kalimatCatatanPengerjaan({ lamaMs: null, batasMs: null, keluar: [], tempel: null, perangkat: 1 }) === 'tidak keluar halaman · dikerjakan dari 1 perangkat');
benar('tulisLama: dtk / mnt dtk / jam', tulisLama(40_000) === '40 dtk' && tulisLama(mnt(1, 40)) === '1 mnt 40 dtk' && tulisLama(mnt(65)) === '1 jam 5 mnt');
benar('tanpa skor / perbandingan: kalimat hanya fakta', !/skor|curang|janggal|rata-rata|kandidat lain/i.test(kalimatCatatanPengerjaan({ lamaMs: mnt(1), batasMs: mnt(2), keluar: [mnt(1)], tempel: [1], perangkat: 2 })));

console.log('\nKiriman pencatat');
benar('keluar < 1 detik diabaikan', bacaKirimanCatat({ jenis: 'KELUAR', ms: 400 }) === null);
benar('keluar ≥ 1 detik diterima, dibatasi 6 jam', JSON.stringify(bacaKirimanCatat({ jenis: 'KELUAR', ms: 9e9 })) === JSON.stringify({ jenis: 'KELUAR', ms: 6 * 3600_000 }));
benar('tempel: nomor soal bulat positif', bacaKirimanCatat({ jenis: 'TEMPEL', soal: 3 })?.jenis === 'TEMPEL' && bacaKirimanCatat({ jenis: 'TEMPEL', soal: -1 }) === null);
benar('jenis lain ditolak', bacaKirimanCatat({ jenis: 'SKOR', nilai: 1 }) === null);

console.log('\nTidak tampil di /u maupun ke kandidat');
const semua = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? semua(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
const u = [...semua('src/app/u'), ...semua('src/app/api/u')].filter((p) => /catatan-pengerjaan|catatanPengerjaan|KELUAR_HALAMAN|TEMPEL_TEKS/.test(readFileSync(p, 'utf8')));
benar('halaman & route /u tidak menyentuh catatan pengerjaan', u.length === 0);
const lembar = readFileSync('src/lib/lembar-kandidat.ts', 'utf8') + readFileSync('src/lib/hasil-link.ts', 'utf8');
benar('Lembar kandidat & tautan hasil user tidak membacanya', !/catatan-pengerjaan|KELUAR_HALAMAN/.test(lembar));
const runner = semua('src/app/t').filter((p) => !p.endsWith('PencatatPengerjaan.tsx') && !p.endsWith('layout.tsx') && !p.endsWith(join('tes-teknis', 'page.tsx')) && !p.endsWith(join('[token]', 'page.tsx')));
benar('halaman kandidat lain tidak menampilkan hasil catatan', runner.every((p) => !/kalimatCatatanPengerjaan|AWALAN_CATATAN/.test(readFileSync(p, 'utf8'))));

console.log('\nTerpisah dari simpan jawaban');
const pencatat = readFileSync('src/app/t/[token]/PencatatPengerjaan.tsx', 'utf8');
benar('pencatat memakai fetch keepalive dan menelan galat', pencatat.includes('keepalive: true') && pencatat.includes('.catch(() => {})'));
const jawab = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/answer/route.ts', 'utf8');
benar('route simpan jawaban tidak mencatat kejadian', !/catatKejadian|catatan-pengerjaan/.test(jawab));
const rute = readFileSync('src/app/api/candidate/[token]/attempt/[attemptId]/catat/route.ts', 'utf8');
benar('route catat: hanya attempt berjalan, bukan simulasi', rute.includes("attempt.status !== 'IN_PROGRESS'") && rute.includes('guard.session.simulasi'));
const db = readFileSync('src/lib/catatan-pengerjaan-db.ts', 'utf8');
benar('penulis menelan kegagalan', db.includes("console.error('[catatan-pengerjaan] gagal mencatat:'"));

console.log('\nKalimat privasi /t (persis mockup KandidatPrivasi)');
benar('bunyi kalimat', KALIMAT_PRIVASI === 'Kami mencatat data teknis selama pengerjaan tes untuk menjaga keabsahan hasil.');
const t = readFileSync('src/app/t/[token]/page.tsx', 'utf8');
benar('dipasang di halaman awal /t', t.includes('{KALIMAT_PRIVASI}'));
benar('komentar lama "tidak … mencatat keluar-masuk" sudah dibetulkan', !/mencatat\s+keluar-masuk aplikasi — keduanya permintaan/.test(t));

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
