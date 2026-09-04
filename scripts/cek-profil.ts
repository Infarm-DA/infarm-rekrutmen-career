/**
 * Menguji aturan formulir data diri kandidat & tujuan kabar rekrutmen.
 *
 *   npm run cek:profil
 *
 * Tanpa database dan tanpa .env — `src/lib/profil-kandidat.ts` fungsi murni.
 *
 * Yang paling penting dikunci di sini:
 *
 *   1. Yang dikatakan KANDIDAT menang atas yang diketik HRD, untuk email maupun
 *      nomor. Kalau urutan ini terbalik, kandidat yang membetulkan alamatnya
 *      tetap tidak pernah menerima surat berikutnya — dan layar sudah terlanjur
 *      menjanjikan sebaliknya.
 *   2. Daftar pendidikan persis seperti yang diberikan HRD. Tidak ada S3, tidak
 *      ada D4; yang di luar daftar masuk lewat "Lainnya".
 *   3. "Lainnya" wajib berketerangan — sama seperti sumber lamaran.
 */

import {
  bacaPendidikan,
  emailKandidat,
  KUNCI_PENDIDIKAN,
  nomorKandidat,
  PENDIDIKAN,
  periksaPendidikan,
  perluKeteranganPendidikan,
} from '../src/lib/profil-kandidat';

let lolos = 0;
let gagal = 0;

function sama(nama: string, dapat: unknown, harusnya: unknown) {
  const a = JSON.stringify(dapat);
  const b = JSON.stringify(harusnya);
  if (a === b) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama} -> dapat ${a}, harusnya ${b}`);
  }
}

function benar(nama: string, nilai: boolean, keterangan = '') {
  sama(nama + (keterangan ? ` (${keterangan})` : ''), nilai, true);
}

console.log('\n== Daftar pendidikan: persis dari HRD ==');
{
  sama(
    'tujuh pilihan, urut dari yang tertinggi',
    PENDIDIKAN.map((p) => p.kunci),
    ['S2', 'S1', 'D3', 'D2', 'D1', 'SMA', 'LAINNYA'],
  );
  benar('tidak ada S3', !KUNCI_PENDIDIKAN.includes('S3' as never));
  benar('tidak ada D4', !KUNCI_PENDIDIKAN.includes('D4' as never));
  benar('"Lainnya" ada, dan itu jalan keluarnya', KUNCI_PENDIDIKAN.includes('LAINNYA'));
  sama('label sama dengan kuncinya kecuali Lainnya', PENDIDIKAN.filter((p) => p.kunci !== p.label).map((p) => p.kunci), ['LAINNYA']);
}

console.log('\n== "Lainnya" wajib berketerangan ==');
{
  benar('Lainnya perlu keterangan', perluKeteranganPendidikan('LAINNYA'));
  benar('S1 tidak perlu', !perluKeteranganPendidikan('S1'));

  sama('kosong boleh — pendidikan tidak wajib', periksaPendidikan('', ''), null);
  sama('S1 tanpa keterangan lolos', periksaPendidikan('S1', ''), null);
  benar('Lainnya tanpa keterangan ditolak', periksaPendidikan('LAINNYA', '') !== null);
  benar('Lainnya satu huruf ditolak', periksaPendidikan('LAINNYA', 'x') !== null);
  sama('Lainnya berketerangan lolos', periksaPendidikan('LAINNYA', 'Paket C'), null);

  /**
   * Kunci karangan ditolak di SERVER, bukan cuma tidak ditawarkan di layar.
   * Panggilan langsung ke API tidak melewati dropdown mana pun, dan nilai yang
   * lolos ke database tampil sebagai pendidikan yang tidak ada di daftar
   * mana pun — tanpa error.
   */
  benar('kunci karangan ditolak', periksaPendidikan('SARJANA', '') !== null);
}

console.log('\n== Yang benar-benar tersimpan ==');
{
  sama('S1 tersimpan sebagai "S1"', bacaPendidikan('S1', ''), 'S1');
  sama('Lainnya tersimpan sebagai keterangannya', bacaPendidikan('LAINNYA', 'Paket C'), 'Paket C');
  sama('keterangan dirapikan spasinya', bacaPendidikan('LAINNYA', '  Paket C  '), 'Paket C');
  sama('kosong jadi null, bukan string kosong', bacaPendidikan('', ''), null);
  sama('Lainnya tanpa keterangan jadi null', bacaPendidikan('LAINNYA', ''), null);
  /** Keterangan pilihan lain DIABAIKAN — kalau ikut tersimpan, "S1" bisa jadi "SMA". */
  sama('keterangan diabaikan untuk pilihan baku', bacaPendidikan('S1', 'SMA'), 'S1');
  sama('kunci karangan tidak tersimpan', bacaPendidikan('SARJANA', ''), null);
}

console.log('\n== Email tujuan: kandidat menang atas HRD ==');
{
  sama(
    'belum isi formulir -> alamat undangan',
    emailKandidat({ invitedEmail: 'hrd@infarm.co.id', candidate: null }),
    'hrd@infarm.co.id',
  );
  sama(
    'sudah isi formulir -> alamat kandidat',
    emailKandidat({
      invitedEmail: 'lama@contoh.com',
      candidate: { email: 'baru@contoh.com' },
    }),
    'baru@contoh.com',
  );
  sama(
    'kandidat mengosongkan -> kembali ke alamat undangan',
    emailKandidat({ invitedEmail: 'lama@contoh.com', candidate: { email: '' } }),
    'lama@contoh.com',
  );
  sama(
    'spasi bukan alamat',
    emailKandidat({ invitedEmail: 'lama@contoh.com', candidate: { email: '   ' } }),
    'lama@contoh.com',
  );
  sama('dua-duanya kosong -> null', emailKandidat({ invitedEmail: null, candidate: null }), null);
  sama(
    'alamat undangan kosong, kandidat ada',
    emailKandidat({ invitedEmail: null, candidate: { email: 'a@b.com' } }),
    'a@b.com',
  );
}

console.log('\n== Nomor tujuan: kandidat menang atas HRD ==');
{
  sama(
    'belum isi formulir -> nomor dari HRD',
    nomorKandidat({ candidate: null, applications: [{ phone: '081234567890' }] }),
    '081234567890',
  );
  sama(
    'sudah isi formulir -> nomor kandidat',
    nomorKandidat({
      candidate: { phone: '08999999999' },
      applications: [{ phone: '081234567890' }],
    }),
    '08999999999',
  );
  sama(
    'kandidat mengosongkan -> kembali ke nomor HRD',
    nomorKandidat({ candidate: { phone: '' }, applications: [{ phone: '081234567890' }] }),
    '081234567890',
  );
  sama('tidak ada nomor sama sekali', nomorKandidat({ candidate: null, applications: [] }), null);
  sama(
    'lamaran tanpa nomor dilewati, bukan menghentikan',
    nomorKandidat({ candidate: null, applications: [{ phone: null }, { phone: '0812' }] }),
    '0812',
  );
  sama(
    'lamaran yang nomornya kosong juga dilewati',
    nomorKandidat({ candidate: null, applications: [{ phone: '  ' }, { phone: '0812' }] }),
    '0812',
  );
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
