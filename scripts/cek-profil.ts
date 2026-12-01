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
 *   2. Daftar pendidikan persis seperti yang diberikan HRD, termasuk D4 yang
 *      digabung ke S1 dan SMK yang digabung ke SMA. Yang di luar daftar masuk
 *      lewat "Lainnya".
 *   4. Nama test yang dilihat KANDIDAT tidak pernah jatuh kembali ke nama
 *      aslinya. Kebocoran di sana tidak memunculkan error apa pun — yang
 *      terjadi cuma kandidat yang bisa mencari kunci jawabannya.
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
  tujuanKirimUlang,
  alamatLainTerkirim,
  ISIAN_PROFIL,
  JUDUL_FORMULIR_LENGKAP,
  JUDUL_FORMULIR_SINGKAT,
  kalimatIsianFormulirPertama,
  tanggalLahirSah,
} from '../src/lib/profil-kandidat';
import { readFileSync } from 'node:fs';
import { namaUntukKandidat, punyaNamaKandidat, sebutanTesHrd } from '../src/lib/nama-tes';
import { infoPelaksanaan, kombinasiSesi, KUNCI_DATA_DIRI } from '../src/lib/info-tes-kandidat';
import { PESAN_TOLAK_TES_TEKNIS } from '../src/lib/alur-gabung';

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
    'sepuluh pilihan, urut dari yang terendah',
    PENDIDIKAN.map((p) => p.kunci),
    ['SD', 'SMP', 'SMA/SMK', 'D1', 'D2', 'D3', 'S1/D4', 'S2', 'S3', 'LAINNYA'],
  );
  /** D4 dan SMK TIDAK berdiri sendiri — keduanya digabung, dan itu daftar HRD. */
  benar('D4 tidak berdiri sendiri', !KUNCI_PENDIDIKAN.includes('D4' as never));
  benar('SMK tidak berdiri sendiri', !KUNCI_PENDIDIKAN.includes('SMK' as never));
  benar('SMA polos juga tidak', !KUNCI_PENDIDIKAN.includes('SMA' as never));
  benar('S1 polos juga tidak', !KUNCI_PENDIDIKAN.includes('S1' as never));
  benar('"Lainnya" ada, dan itu jalan keluarnya', KUNCI_PENDIDIKAN.includes('LAINNYA'));
  sama('label sama dengan kuncinya kecuali Lainnya', PENDIDIKAN.filter((p) => p.kunci !== p.label).map((p) => p.kunci), ['LAINNYA']);
}

console.log('\n== "Lainnya" wajib berketerangan ==');
{
  benar('Lainnya perlu keterangan', perluKeteranganPendidikan('LAINNYA'));
  benar('S1/D4 tidak perlu', !perluKeteranganPendidikan('S1/D4'));

  sama('kosong boleh — pendidikan tidak wajib', periksaPendidikan('', ''), null);
  sama('S1/D4 tanpa keterangan lolos', periksaPendidikan('S1/D4', ''), null);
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
  sama('S1/D4 tersimpan apa adanya', bacaPendidikan('S1/D4', ''), 'S1/D4');
  sama('SMA/SMK tersimpan apa adanya', bacaPendidikan('SMA/SMK', ''), 'SMA/SMK');
  sama('Lainnya tersimpan sebagai keterangannya', bacaPendidikan('LAINNYA', 'Paket C'), 'Paket C');
  sama('keterangan dirapikan spasinya', bacaPendidikan('LAINNYA', '  Paket C  '), 'Paket C');
  sama('kosong jadi null, bukan string kosong', bacaPendidikan('', ''), null);
  sama('Lainnya tanpa keterangan jadi null', bacaPendidikan('LAINNYA', ''), null);
  /** Keterangan pilihan lain DIABAIKAN — kalau ikut tersimpan, "S1" bisa jadi "SMA". */
  sama('keterangan diabaikan untuk pilihan baku', bacaPendidikan('S3', 'SMA/SMK'), 'S3');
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

console.log('\n== Nama test: kandidat lihat samarannya, HRD lihat keduanya ==');
{
  sama('PAPI', namaUntukKandidat('PAPI', 1), 'Tes A');
  sama('DISC', namaUntukKandidat('DISC', 1), 'Tes B');
  sama('BELBIN', namaUntukKandidat('BELBIN', 1), 'Tes C');
  sama('CFIT', namaUntukKandidat('CFIT', 1), 'Tes Kerja B');

  /** Dua kode Kraepelin, satu nama — di layar HRD pun namanya memang sama. */
  sama('KRAEPELIN_KOTAK', namaUntukKandidat('KRAEPELIN_KOTAK', 1), 'Tes Kerja A');
  sama('KRAEPELIN bentuk kolom', namaUntukKandidat('KRAEPELIN', 1), 'Tes Kerja A');

  /**
   * Kode yang belum didaftarkan TIDAK boleh jatuh ke nama aslinya — itu justru
   * kebocoran yang hendak dicegah, dan ia tidak memunculkan error apa pun.
   */
  sama('kode asing jadi nomor urut, bukan nama aslinya', namaUntukKandidat('WARTEGG', 4), 'Tes 4');
  benar('kode asing ditandai belum punya nama', !punyaNamaKandidat('WARTEGG'));
  benar('kode yang terdaftar dikenali', punyaNamaKandidat('CFIT'));

  sama(
    'layar HRD menyebut keduanya',
    sebutanTesHrd('Tes Kraepelin', 'KRAEPELIN_KOTAK'),
    'Tes Kraepelin (Tes Kerja A)',
  );
  sama('kode asing: nama aslinya saja', sebutanTesHrd('Tes Wartegg', 'WARTEGG'), 'Tes Wartegg');
}

console.log('\n== Halaman daftar tes /t: menurut kombinasi sesi (9i butir 27) ==');
{
  const tenggat = '7 November 2026 13.00 WIB';
  sama('kombinasi: psikotes saja', kombinasiSesi({ psikotes: true, tesTeknis: false }), 'PSIKOTES');
  sama('kombinasi: keduanya', kombinasiSesi({ psikotes: true, tesTeknis: true }), 'KEDUANYA');
  sama('kombinasi: tes teknis saja', kombinasiSesi({ psikotes: false, tesTeknis: true }), 'TES_TEKNIS');

  const p = infoPelaksanaan('PSIKOTES');
  sama('psikotes saja: judul naskah HRD, ejaan diseragamkan', p.judul, 'Informasi Penting Pelaksanaan Psikotes');
  benar('psikotes saja: naskah batas waktu & tombol Mulai tampil', p.naskahPsikotes && !p.tandaiUntukPsikotes);
  sama('psikotes saja: tanpa poin tes teknis', p.poinTesTeknis, []);

  const k = infoPelaksanaan('KEDUANYA');
  sama('keduanya: judul', k.judul, 'Informasi penting pelaksanaan tes');
  benar('keduanya: naskah psikotes tampil & berjudul bagian "Tes psikotes"', k.naskahPsikotes && k.tandaiUntukPsikotes);
  benar('keduanya: poin tes teknis menyebut terbuka setelah psikotes', k.poinTesTeknis.some((x) => x.includes('terbuka setelah semua tes psikotes selesai')));
  // Putaran 5: kalimat "Tes teknis terbuka setelah …" muncul TEPAT SEKALI di halaman (poin panel), tidak diulang di teks bawah.
  sama(
    'keduanya: "tes teknis terbuka setelah" tepat sekali',
    [...k.poinTesTeknis, ...k.teksBawah].filter((x) => x.includes('Tes teknis terbuka setelah')).length,
    1,
  );

  const t = infoPelaksanaan('TES_TEKNIS');
  sama('tes teknis saja: judul', t.judul, 'Informasi penting pelaksanaan tes teknis');
  benar('tes teknis saja: TANPA naskah batas waktu & tombol Mulai', !t.naskahPsikotes && !t.tandaiUntukPsikotes);
  benar('tes teknis saja: tidak menyebut "terbuka setelah psikotes"', !t.poinTesTeknis.some((x) => x.includes('psikotes')));
  benar('tes teknis saja: teks bawah tidak menyebut tombol Mulai / batas waktu server', !t.teksBawah.some((x) => /Mulai|server/.test(x)));

  for (const kom of ['KEDUANYA', 'TES_TEKNIS'] as const) {
    const poin = infoPelaksanaan(kom).poinTesTeknis.join(' ');
    benar(`${kom}: poin tes teknis — masa berlaku link, TANPA tanggal`, poin.includes('masa berlaku link') && !poin.includes(tenggat) && !/d{4}/.test(poin));
    benar(`${kom}: poin tes teknis — tersimpan otomatis`, poin.includes('tersimpan otomatis'));
    benar(`${kom}: poin tes teknis — dikirim satu kali`, poin.includes('satu kali'));
  }
  for (const kom of ['PSIKOTES', 'KEDUANYA', 'TES_TEKNIS'] as const) {
    const i = infoPelaksanaan(kom);
    const tulisanAplikasi = [...i.teksBawah, ...i.poinTesTeknis, i.judul].join(' ');
    benar(`${kom}: ejaan "tes", bukan "test"/"Psikotest" (teks aplikasi)`, !/\btest\b|Psikotest/i.test(tulisanAplikasi));
  }
  sama('keterangan terkunci seragam', KUNCI_DATA_DIRI, 'Isi formulir data diri dulu.');
  sama('tes teknis terkunci data diri = keterangan yang sama', PESAN_TOLAK_TES_TEKNIS.BELUM_DATA_DIRI, KUNCI_DATA_DIRI);
}

console.log('\n== Kirim ulang di Surat belum terkirim: alamat terkini (hotfix T001) ==');
{
  const sesiLama = { invitedEmail: 'tolak.citra@contoh.test', candidate: null };
  const sesiBaru = { invitedEmail: 'citra@contoh.test', candidate: null };
  const sesiIsiDiri = { invitedEmail: 'citra@contoh.test', candidate: { email: 'citra.sendiri@contoh.test' } };
  const lamaranBaru = { applicantEmail: 'citra@contoh.test', testSession: sesiBaru };

  sama(
    'undangan tes: alamat hasil Ubah data menang atas alamat yang gagal',
    tujuanKirimUlang({ jenis: 'UNDANGAN_TEST', tujuan: 'tolak.citra@contoh.test', testSession: sesiBaru, application: lamaranBaru }),
    'citra@contoh.test',
  );
  sama(
    'undangan tes tanpa perubahan: tetap alamat yang sama',
    tujuanKirimUlang({ jenis: 'UNDANGAN_TEST', tujuan: 'tolak.citra@contoh.test', testSession: sesiLama, application: null }),
    'tolak.citra@contoh.test',
  );
  sama(
    'penolakan tahap lamaran: dibaca lewat sesi milik lamaran',
    tujuanKirimUlang({ jenis: 'PENOLAKAN_SCREENING', tujuan: 'tolak.citra@contoh.test', testSession: null, application: lamaranBaru }),
    'citra@contoh.test',
  );
  sama(
    'penolakan tanpa sesi: alamat lamaran',
    tujuanKirimUlang({
      jenis: 'PENOLAKAN_SCREENING',
      tujuan: 'tolak.citra@contoh.test',
      testSession: null,
      application: { applicantEmail: 'citra@contoh.test', testSession: null },
    }),
    'citra@contoh.test',
  );
  sama(
    'tautan prescreening: alamat lamaran',
    tujuanKirimUlang({ jenis: 'TAUTAN_SCREENING', tujuan: 'tolak.citra@contoh.test', testSession: null, application: lamaranBaru }),
    'citra@contoh.test',
  );
  sama(
    'kandidat sudah isi data diri: alamatnya sendiri menang (keterbatasan yang diterima)',
    tujuanKirimUlang({ jenis: 'PENOLAKAN_TEST', tujuan: 'tolak.citra@contoh.test', testSession: sesiIsiDiri, application: null }),
    'citra.sendiri@contoh.test',
  );
  sama(
    'hasil ke user: tetap alamat barisnya',
    tujuanKirimUlang({ jenis: 'HASIL_KE_USER', tujuan: 'user@contoh.test', testSession: sesiBaru, application: lamaranBaru }),
    'user@contoh.test',
  );
  sama(
    'surat internal interview: tetap alamat barisnya',
    tujuanKirimUlang({ jenis: 'JADWAL_INTERVIEW_INTERNAL', tujuan: 'tamu@contoh.test', testSession: sesiBaru, application: null }),
    'tamu@contoh.test',
  );
  sama(
    'data kosong: jatuh ke alamat barisnya',
    tujuanKirimUlang({ jenis: 'UNDANGAN_TEST', tujuan: 'tolak.citra@contoh.test', testSession: null, application: null }),
    'tolak.citra@contoh.test',
  );
}


console.log('\n== T002: link yang sama pernah terkirim ke alamat lain ==');
{
  const k = (tujuan: string | null, terkirim = true) => ({ tujuan, terkirim });
  sama('tanpa riwayat: kosong', alamatLainTerkirim([], 'andi@contoh.test'), []);
  sama('hanya alamat sekarang: kosong', alamatLainTerkirim([k('Andi@Contoh.test ')], 'andi@contoh.test'), []);
  sama('yang gagal tidak dihitung', alamatLainTerkirim([k('salah@contoh.test', false)], 'andi@contoh.test'), []);
  sama(
    'terkirim ke alamat lain: disebut sekali, huruf kecil',
    alamatLainTerkirim([k('Salah@contoh.test'), k('salah@contoh.test'), k(null)], 'andi@contoh.test'),
    ['salah@contoh.test'],
  );
}

// T043 + T042 (keputusan pemilik 16 November 2026): dua formulir data diri.
console.log('\nDua formulir data diri (T043, T042)');
benar('judul kedua formulir berbeda', (JUDUL_FORMULIR_SINGKAT as string) !== (JUDUL_FORMULIR_LENGKAP as string));
sama('kalimat isian formulir pertama dibaca dari label ISIAN_PROFIL', kalimatIsianFormulirPertama(),
  `Formulir pertama sudah menanyakan ${[ISIAN_PROFIL.birthDate, ISIAN_PROFIL.gender, ISIAN_PROFIL.lastEducation, ISIAN_PROFIL.major].map((x) => x.toLowerCase()).join(', ')}, dan ${ISIAN_PROFIL.address.toLowerCase()}.`);
{
  const pf = readFileSync('src/app/t/[token]/profile/ProfileForm.tsx', 'utf8');
  benar('ProfileForm menggambar label dari ISIAN_PROFIL', Object.keys(ISIAN_PROFIL).every((k) => pf.includes(`{ISIAN_PROFIL.${k}}`)));
  benar('T042: nama lengkap terisi dari lamaran', pf.includes('defaultValue={defaultName}'));
  const sp = readFileSync('src/app/s/[token]/page.tsx', 'utf8');
  benar('/s: kandidat yang sudah mengisi /t tidak ditanya ulang', sp.includes('sudahDiisiPertama={pertama !== null}'));
  const fk = readFileSync('src/app/s/[token]/FormScreeningKandidat.tsx', 'utf8');
  benar('/s: judul formulir kedua = "lengkap"', fk.includes('const JUDUL_DATA_DIRI = JUDUL_FORMULIR_LENGKAP;'));
}

// V1 (20 November 2026): umur 15–70 menurut hari WIB.
console.log('\nTanggal lahir 15–70 tahun (V1)');
{
  const kini = new Date('2026-11-20T03:00:00Z');
  benar('umur 15 pas hari ini diterima', tanggalLahirSah('2011-11-20', kini));
  benar('umur 14 (ulang tahun besok) ditolak', !tanggalLahirSah('2011-11-21', kini));
  benar('umur 70 diterima', tanggalLahirSah('1956-01-01', kini));
  benar('umur 71 ditolak', !tanggalLahirSah('1955-01-01', kini));
  benar('tahun 2026 (salah ketik) ditolak', !tanggalLahirSah('2026-01-01', kini));
  benar('tanggal yang tak ada di kalender ditolak', !tanggalLahirSah('2000-02-30', kini));
  benar('19 Nov 23.00 WIB masih hari 19 (umur 15 besok)', !tanggalLahirSah('2011-11-20', new Date('2026-11-19T16:00:00Z')));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
