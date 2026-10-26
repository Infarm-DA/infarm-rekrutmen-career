/**
 * Memeriksa aturan pemberitahuan "versi baru tersedia" — TANPA database, tanpa .env.
 *
 *   npm run cek:pembaruan
 *
 * Arah salahnya harus selalu ke DIAM: versi kosong, jawaban tak terbaca, atau
 * jaringan gagal tidak pernah memunculkan pemberitahuan — pemberitahuan palsu
 * menyuruh orang memuat ulang di tengah isian tanpa alasan.
 */
import {
  SELANG_PERIKSA_MS,
  adaVersiBaru,
  bacaJawabanVersi,
  bolehPeriksa,
  rapikanVersi,
} from '../src/lib/pembaruan';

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

const A = 'a1b2c3d4e5f6';
const B = 'f6e5d4c3b2a1';

console.log('\nPembanding versi');
sama('versi sama → diam', adaVersiBaru(A, { ok: true, versi: A }), false);
sama('versi beda → pemberitahuan', adaVersiBaru(A, { ok: true, versi: B }), true);
sama('spasi di ujung tidak membuatnya beda', adaVersiBaru(` ${A}\n`, { ok: true, versi: A }), false);
sama('versi halaman kosong (laptop/staging) → diam', adaVersiBaru(null, { ok: true, versi: B }), false);
sama('versi halaman string kosong → diam', adaVersiBaru('', { ok: true, versi: B }), false);
sama('versi server kosong → diam', adaVersiBaru(A, { ok: true, versi: null }), false);
sama('keduanya kosong → diam', adaVersiBaru(undefined, { ok: true, versi: null }), false);
sama('gagal jaringan → diam', adaVersiBaru(A, { ok: false }), false);

console.log('\nJawaban /api/versi');
sama('{ versi: "x" } terbaca', bacaJawabanVersi({ versi: A }), { ok: true, versi: A });
sama('{ versi: null } terbaca kosong', bacaJawabanVersi({ versi: null }), { ok: true, versi: null });
sama('{ versi: "" } terbaca kosong', bacaJawabanVersi({ versi: '' }), { ok: true, versi: null });
sama('angka → tidak terbaca', bacaJawabanVersi({ versi: 12 }), { ok: false });
sama('tanpa kunci versi → tidak terbaca', bacaJawabanVersi({ sha: A }), { ok: false });
sama('null → tidak terbaca', bacaJawabanVersi(null), { ok: false });
sama('teks HTML (halaman galat) → tidak terbaca', bacaJawabanVersi('<html>'), { ok: false });
sama('tak terbaca → diam', adaVersiBaru(A, bacaJawabanVersi('<html>')), false);
sama('rapikanVersi spasi → null', rapikanVersi('   '), null);

console.log('\nJadwal pemeriksaan');
const t0 = 1_000_000;
sama('belum pernah, tab terlihat → periksa', bolehPeriksa(t0, null, true), true);
sama('tab tersembunyi → tidak pernah', bolehPeriksa(t0, null, false), false);
sama('tersembunyi walau sudah lama → tidak', bolehPeriksa(t0 + 10 * SELANG_PERIKSA_MS, t0, false), false);
sama('fokus 30 detik kemudian → tidak', bolehPeriksa(t0 + 30_000, t0, true), false);
sama('4 menit 59 detik → tidak', bolehPeriksa(t0 + SELANG_PERIKSA_MS - 1000, t0, true), false);
sama('tepat 5 menit → periksa', bolehPeriksa(t0 + SELANG_PERIKSA_MS, t0, true), true);
sama('selang = 5 menit', SELANG_PERIKSA_MS, 300_000);

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
