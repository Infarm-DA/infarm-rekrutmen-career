/**
 * cek:daftar-hitam — aturan Perlu dicek & daftar hitam (putaran 4), TANPA database.
 * Mengunci: pencocokan email / nomor HP (9 digit) / NIK (16 digit), nama saja TIDAK,
 * kedaluwarsa & dicabut tidak cocok, "tanpa batas" hanya mantan karyawan, Lainnya wajib
 * catatan, chip bertambah lagi untuk kecocokan baru, penyamaran, kalimat mockup, dan
 * penjaga route (admin saja, 403).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { susunKapsul } from '../src/lib/kapsul-orang';
import {
  cocokkan,
  hitungBerlakuSampai,
  kalimatBelumDicek,
  kalimatSimpanDaftarHitam,
  kapsulDaftarHitam,
  KETERANGAN_PERLU_DICEK,
  kunciNik,
  kunciOrang,
  nikDariJawaban,
  periksaIsianDaftarHitam,
  perluDicek,
  pertanyaanNik,
  samarkanNik,
  samarkanNomor,
  sebabDaftarHitam,
  statusEntri,
  type EntriDaftarHitam,
} from '../src/lib/daftar-hitam';

let lolos = 0;
let gagal = 0;
function benar(nama: string, ok: boolean) {
  if (ok) lolos += 1;
  else gagal += 1;
  console.log(`  ${ok ? 'ok  ' : 'GAGAL'} ${nama}`);
}

const sekarang = new Date('2026-12-03T03:00:00Z');
const lalu = new Date('2026-12-01T00:00:00Z');
const entri = (x: Partial<EntriDaftarHitam> & { id: string }): EntriDaftarHitam => ({
  email: null,
  nomorKunci: null,
  nik: null,
  berlakuSampai: new Date('2027-12-01T00:00:00Z'),
  dicabutPada: null,
  updatedAt: lalu,
  ...x,
});

console.log('Pencocokan');
const daftar = [
  entri({ id: 'E', email: 'budi@contoh.test' }),
  entri({ id: 'H', nomorKunci: '812347788' }),
  entri({ id: 'N', nik: '3201123456780012' }),
  entri({ id: 'X', email: 'lama@contoh.test', berlakuSampai: new Date('2026-12-02T00:00:00Z') }),
  entri({ id: 'C', email: 'cabut@contoh.test', dicabutPada: lalu }),
];
benar('email cocok (huruf besar & spasi diabaikan)', cocokkan(kunciOrang({ email: '  Budi@Contoh.TEST ' }), daftar, sekarang).map((c) => c.id).join() === 'E');
benar('nomor HP cocok lewat 9 digit terakhir (+62 / 08 / pemisah)', ['+62 812-3412-347788'.slice(0, 0) + '+62 812-347-788', '0812347788', '62812347788'].every((n) => cocokkan(kunciOrang({ nomor: [n] }), daftar, sekarang).map((c) => c.id).join() === 'H'));
benar('NIK cocok (16 digit, pemisah diabaikan)', cocokkan(kunciOrang({ nik: '3201 1234 5678 0012' }), daftar, sekarang).map((c) => c.id).join() === 'N');
benar('NIK bukan 16 digit = tidak dicocokkan', kunciNik('320112345678001') === null && kunciNik('32011234567800123') === null);
benar('NAMA SAJA tidak pernah cocok (tidak ada jalur nama)', cocokkan(kunciOrang({}), daftar, sekarang).length === 0 && !JSON.stringify(kunciOrang({ email: null })).includes('nama'));
benar('kedaluwarsa tidak cocok', cocokkan(kunciOrang({ email: 'lama@contoh.test' }), daftar, sekarang).length === 0);
benar('dicabut tidak cocok', cocokkan(kunciOrang({ email: 'cabut@contoh.test' }), daftar, sekarang).length === 0);
benar('status: aktif / kedaluwarsa / dicabut', [daftar[0], daftar[3], daftar[4]].map((e) => statusEntri(e, sekarang)).join() === 'AKTIF,KEDALUWARSA,DICABUT');
benar('tanpa batas (berlakuSampai null) tetap aktif', statusEntri({ berlakuSampai: null, dicabutPada: null }, sekarang) === 'AKTIF');
benar('kotak surat HRD (hrd@infarm.co.id) tidak dicocokkan', kunciOrang({ email: 'hrd@infarm.co.id' }).email === null);

console.log('\nIsian');
const dasar = { nama: 'Uji', email: 'a@contoh.test', alasan: 'KECURANGAN', catatan: '', berlaku: '1T' };
benar('isian sah', periksaIsianDaftarHitam(dasar).length === 0);
benar('minimal satu identitas', periksaIsianDaftarHitam({ ...dasar, email: '' }).some((m) => m.includes('minimal satu')));
benar('Lainnya wajib catatan', periksaIsianDaftarHitam({ ...dasar, alasan: 'LAINNYA' }).some((m) => m.includes('Catatan wajib')) && periksaIsianDaftarHitam({ ...dasar, alasan: 'LAINNYA', catatan: 'x' }).length === 0);
benar('Tanpa batas hanya mantan karyawan', periksaIsianDaftarHitam({ ...dasar, berlaku: 'TANPA' }).length === 1 && periksaIsianDaftarHitam({ ...dasar, alasan: 'MANTAN_KARYAWAN', berlaku: 'TANPA' }).length === 0);
benar('nomor & NIK tidak sah ditolak', periksaIsianDaftarHitam({ ...dasar, nomor: '0812', nik: '123' }).length === 2);
benar('berlaku 6 bulan / 1 tahun / 2 tahun / tanpa batas', [hitungBerlakuSampai('6B', sekarang)?.toISOString().slice(0, 7), hitungBerlakuSampai('1T', sekarang)?.toISOString().slice(0, 7), hitungBerlakuSampai('2T', sekarang)?.toISOString().slice(0, 7), hitungBerlakuSampai('TANPA', sekarang)].join() === '2027-06,2027-12,2028-12,');

console.log('\nPerlu dicek');
const c = cocokkan(kunciOrang({ nomor: ['0812347788'] }), daftar, sekarang);
benar('ganda / pernah melamar / daftar hitam → perlu dicek', perluDicek({ dicekPada: null, ganda: true, pernahMelamar: false, cocok: [] }) && perluDicek({ dicekPada: null, ganda: false, pernahMelamar: true, cocok: [] }) && perluDicek({ dicekPada: null, ganda: false, pernahMelamar: false, cocok: c }));
benar('tanpa apa pun → tidak perlu dicek', !perluDicek({ dicekPada: null, ganda: false, pernahMelamar: false, cocok: [] }));
benar('"Sudah dicek" mengeluarkan dari chip', !perluDicek({ dicekPada: sekarang, ganda: true, pernahMelamar: true, cocok: c }));
const nikBaru = cocokkan(kunciOrang({ nik: '3201123456780012', nikSejak: new Date('2026-12-03T05:00:00Z') }), daftar, sekarang);
benar('NIK baru masuk lewat formulir SESUDAH dicek → chip bertambah lagi', perluDicek({ dicekPada: sekarang, ganda: false, pernahMelamar: false, cocok: nikBaru }));
const entriBaru = cocokkan(kunciOrang({ email: 'budi@contoh.test' }), [entri({ id: 'E2', email: 'budi@contoh.test', updatedAt: new Date('2026-12-03T06:00:00Z') })], sekarang);
benar('entri daftar hitam baru SESUDAH dicek → chip bertambah lagi', perluDicek({ dicekPada: sekarang, ganda: false, pernahMelamar: false, cocok: entriBaru }));

console.log('\nTampilan (persis mockup)');
// Istilah "Blacklist" (keputusan pemilik K1, 4 Desember 2026) — teksnya huruf biasa; KAPITAL & tebal
// digambar TebalBlacklist HANYA di kapsul baris & kotak kuning Progress rekrutmen (lihat bawah).
benar('kapsul "Blacklist · cocok nomor HP"', kapsulDaftarHitam(c) === 'Blacklist · cocok nomor HP');
benar('kapsul dua jalur', kapsulDaftarHitam([{ id: 'a', lewat: ['email', 'nomor HP'], sejak: lalu }]) === 'Blacklist · cocok email & nomor HP');
benar('sebab Lolos CV "Blacklist (cocok nomor HP)"', sebabDaftarHitam(c) === 'Blacklist (cocok nomor HP)');
const k = kalimatBelumDicek([{ nama: '[Nama pelamar A]', sebab: 'Blacklist (cocok nomor HP)' }]);
benar('kotak kuning Lolos CV', `${k?.tebal} ${k?.sisa}` === '1 kandidat belum dicek: [Nama pelamar A] — Blacklist (cocok nomor HP). Anda tetap bisa melanjutkan.');
benar('NIK tersamar 3201********0012', samarkanNik('3201123456780012') === '3201********0012');
benar('HP tersamar 0812****7788 (juga dari +62)', samarkanNomor('081234567788') === '0812****7788' && samarkanNomor('+62 812-3456-7788') === '0812****7788');
benar('kaki jendela Tambah persis mockup', kalimatSimpanDaftarHitam({ email: false, nomor: true, nik: true, berlaku: 'TANPA', sampai: null }) === 'Lamaran dengan nomor HP atau NIK ini akan diberi kapsul merah, tanpa batas waktu. Hanya peringatan — kandidat tidak diberi tahu.');
benar('keterangan chip', KETERANGAN_PERLU_DICEK === 'Lamaran ganda, cocok blacklist, atau pernah melamar — belum ditandai "Sudah dicek".');

console.log('\nIstilah Blacklist (K1)');
{
  const semua: string[] = [];
  const jalan = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) jalan(p);
      else if (/\.tsx?$/.test(n)) semua.push(p.replace(/\\/g, '/'));
    }
  };
  jalan('src');
  // Teks layar = baris yang bukan komentar & bukan log. Nama kode/berkas/route boleh tetap.
  const sisa = semua.flatMap((p) =>
    readFileSync(p, 'utf8')
      .split(/\r?\n/)
      .map((b, i) => ({ b, i }))
      .filter(({ b }) => /[Dd]aftar hitam/.test(b) && !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(b) && !/console\.(error|warn|log)/.test(b))
      .map(({ i }) => `${p}:${i + 1}`),
  );
  benar(`tidak ada "daftar hitam" di teks layar${sisa.length ? ` (${sisa.join(', ')})` : ''}`, sisa.length === 0);
  const kapital = semua.filter((p) => /<TebalBlacklist|>\s*BLACKLIST\s*</.test(readFileSync(p, 'utf8')) && !p.endsWith('/TebalBlacklist.tsx')).sort();
  benar('BLACKLIST kapital tebal HANYA di kapsul baris & kotak kuning Lolos CV', JSON.stringify(kapital) === JSON.stringify(['src/app/hrd/_ui/PindahLolosCv.tsx', 'src/app/hrd/lamaran/SelStatus.tsx']));
  // 7 Desember 2026: kapsul & kotak kuning HANYA "BLACKLIST"; cocok lewat apa = tooltip & Detail kandidat.
  const ss = readFileSync('src/app/hrd/lamaran/SelStatus.tsx', 'utf8');
  benar('kapsul = BLACKLIST saja, keterangan cocok di title', ss.includes('title={`${it.daftarHitam}. Hanya peringatan') && !ss.includes('>{it.daftarHitam}<') && !ss.includes('TebalBlacklist'));
  benar('Detail kandidat menulis cocok lewat apa', readFileSync('src/app/hrd/lamaran/DetailKandidat.tsx', 'utf8').includes('>{it.daftarHitam}<'));
  benar('kotak kuning: "(cocok …)" dibuang', readFileSync('src/app/hrd/_ui/TebalBlacklist.tsx', 'utf8').includes('cocok [^)]*'));
  benar('deretan kapsul boleh turun baris', /flex flex-wrap[^"]*" data-kapsul-orang/.test(ss));
  // Plan B (7 Desember 2026): paling banyak 2 kapsul + "+N", BLACKLIST selalu pertama.
  const K = (...k: string[]) => {
    const r = susunKapsul(k.map((kunci) => ({ kunci })));
    return `${r.tampil.map((x) => x.kunci).join(',')}|${r.lebih.map((x) => x.kunci).join(',')}`;
  };
  benar('kapsul 0/1/2: semua tampil tanpa "+N"', K() === '|' && K('pernah') === 'pernah|' && K('ganda', 'pernah') === 'ganda,pernah|');
  benar('kapsul 3: dua tampil, +1', K('blacklist', 'ganda', 'pernah') === 'blacklist,ganda|pernah');
  benar('BLACKLIST pertama, lalu ganda/pernah, lalu yang lain menurut urutan lamanya', K('lain2', 'lain1', 'pernah', 'ganda', 'blacklist') === 'blacklist,pernah|ganda,lain2,lain1');
  benar('kapsul tidak pernah lebih dari 2 (0–8 jenis)', Array.from({ length: 9 }, (_, n) => susunKapsul(Array.from({ length: n }, (_, i) => ({ kunci: `k${i}` })))).every((r, n) => r.tampil.length === Math.min(n, 2) && r.tampil.length + r.lebih.length === n));
  benar('baris tabel memakai susunKapsul() dan KapsulLebih', ss.includes('susunKapsul(semua)') && ss.includes('<KapsulLebih') && ss.split('{tampil.map').length === 2);
  const kl2 = readFileSync('src/app/hrd/lamaran/KapsulLebih.tsx', 'utf8');
  benar('"+N": klik tidak merambat ke baris, Esc & klik di luar menutup', kl2.includes('e.stopPropagation()') && kl2.includes("'Escape'") && kl2.includes("'pointerdown'") && kl2.includes('createPortal('));
  benar('label "Hanya admin" hilang dari centang, menu ⋯, dan Detail kandidat', !['src/app/hrd/_ui/JendelaKeluar.tsx', 'src/app/hrd/_ui/JendelaDaftarHitam.tsx', 'src/app/hrd/lamaran/useLamaranList.tsx', 'src/app/hrd/lamaran/DetailKandidat.tsx'].some((p) => /Hanya admin/i.test(readFileSync(p, 'utf8'))));
  const kandidat = semua.filter((p) => /^src\/app\/(t|s|u)\//.test(p) && /blacklist|daftar hitam/i.test(readFileSync(p, 'utf8')));
  benar('halaman kandidat /t /s /u tidak pernah menyebut istilah ini', kandidat.length === 0);
  const pg = readFileSync('src/app/hrd/pengaturan/page.tsx', 'utf8');
  const kl = readFileSync('src/app/hrd/_ui/JendelaKeluar.tsx', 'utf8');
  benar('tab "Blacklist", tombol "Tidak lolos + blacklist", centang "Masukkan juga ke blacklist"', pg.includes("teks: 'Blacklist'") && kl.includes("'Tidak lolos + blacklist'") && kl.includes('Masukkan juga ke blacklist'));
}

console.log('\nNIK dari formulir data diri');
benar('label NIK / Nomor KTP dikenali, Alamat KTP tidak', pertanyaanNik('Nomor KTP (NIK)') && pertanyaanNik('Nomor KTP') && pertanyaanNik('NIK') && !pertanyaanNik('Alamat KTP') && !pertanyaanNik('Alamat sesuai KTP'));
benar('NIK diambil dari jawaban 16 digit', nikDariJawaban([{ id: 'a', label: 'Alamat KTP' }, { id: 'b', label: 'Nomor KTP (NIK)' }], [{ questionId: 'a', nilai: '1234567890123456' }, { questionId: 'b', nilai: '3201-1234-5678-0012' }]) === '3201123456780012');
benar('jawaban NIK tidak 16 digit = kosong', nikDariJawaban([{ id: 'b', label: 'NIK' }], [{ questionId: 'b', nilai: '12345' }]) === null);
const sl = readFileSync('src/lib/screening-link.ts', 'utf8');
benar('NIK disalin saat formulir data diri dikirim (simpanPersetujuan)', /nik: nikDariJawaban\(pertanyaan, bersih\.jawaban\)/.test(sl));

console.log('\nPenjaga');
const route = readFileSync('src/app/api/hrd/daftar-hitam/route.ts', 'utf8');
// K2 (4 Desember 2026): TAMBAH dari kandidat = semua HRD; tambah manual / ubah / cabut = admin (403).
benar('route: TAMBAH ber-lamaranId boleh semua HRD, lamarannya harus ada', route.includes("const dariKandidat = b.action === 'TAMBAH' && Boolean(b.lamaranId);") && route.includes('if (dariKandidat && !(await isianDariLamaran(b.lamaranId!)))'));
benar('route: selain itu (tambah manual, UBAH, CABUT) lewat cekApiAdmin → 403 HRD biasa', route.includes('if (!dariKandidat && user.role !== UserRole.ADMIN) {') && route.includes('cekApiAdmin()'));
benar('route: tanpa sesi → 401 di GET & POST', (route.match(/status: 401/g) ?? []).length === 2);
const hal = readFileSync('src/app/hrd/pengaturan/page.tsx', 'utf8');
benar('tab Daftar hitam tidak digambar untuk HRD biasa', hal.includes("dicari === 'daftar-hitam' && !bolehUbah ? null") && hal.includes("admin || t.kunci !== 'daftar-hitam'"));
const keluar = readFileSync('src/app/hrd/_ui/JendelaKeluar.tsx', 'utf8');
benar('Tidak lolos + blacklist: SATU kandidat, semua HRD (K2); massal tetap tanpa centang (K3)', keluar.includes('const bolehDh = !banyak;'));
const ul = readFileSync('src/app/hrd/lamaran/useLamaranList.tsx', 'utf8');
const jb = readFileSync('src/app/hrd/lamaran/JendelaBaris.tsx', 'utf8');
benar('menu ⋯ "Masukkan ke blacklist" tidak lagi dijaga adminSaya', !/if \(adminSaya\) \{\s*tambah\(\s*'DAFTAR_HITAM'/.test(ul) && ul.includes("'DAFTAR_HITAM'"));
benar('Detail kandidat: tombol "Masukkan ke blacklist" untuk semua HRD', jb.includes('masukDaftarHitam={() => k[DICEK].setDhFor('));
// K6 (4 Desember 2026): "✓ Dicek [nama], [tanggal]" HANYA di Detail kandidat.
const dk = readFileSync('src/app/hrd/lamaran/DetailKandidat.tsx', 'utf8');
benar('Detail kandidat menulis "✓ Dicek [nama], [tanggal]"', dk.includes("✓ Dicek {it.dicekOleh ?? 'HRD'}, {tgl(it.dicekPada)}"));
const lainDicek = ['src/app/hrd/lamaran/BagianTabel.tsx', 'src/app/hrd/lamaran/SelStatus.tsx'].filter((p) => readFileSync(p, 'utf8').includes('dicekOleh'));
benar('baris Progress rekrutmen tidak menampilkan siapa yang mengecek', lainDicek.length === 0);
const mgr = readFileSync('src/app/hrd/pengaturan/DaftarHitamManager.tsx', 'utf8');
benar('chip Dicabut & Kedaluwarsa tanpa kolom Tindakan (uji Preview 17)', mgr.includes("const adaTindakan = chip === 'AKTIF';") && mgr.includes('{adaTindakan && <th') && mgr.includes('colSpan={adaTindakan ? 6 : 5}'));
const ganda = readFileSync('src/lib/lamaran-ganda.ts', 'utf8');
benar('nomor memakai kunci lamaran ganda (9 digit)', ganda.includes('d.slice(-9)'));

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
