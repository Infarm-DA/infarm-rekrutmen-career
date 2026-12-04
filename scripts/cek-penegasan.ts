/**
 * cek:penegasan — perombakan penegasan (putaran 6), TANPA database. Mengunci:
 * daftar 28 tindakan = mockup PenegasanDaftar, setiap tindakan punya bukti di
 * berkasnya, tingkat 1 tidak pernah pop-up (jalur Inbox → Bergabung: 0), tingkat 2
 * berpola daftar + kotak merah + centang wajib, Mengundurkan diri & Kirim hasil ke
 * user bertingkat menurut keadaan.
 */
import { existsSync, readFileSync } from 'node:fs';
import { AMBANG_KUAT_KIRIM_HASIL, DAFTAR_PENEGASAN, kalimatDilewatiBilah, sebutanTingkat, tingkatKirimHasil, tingkatMundur } from '../src/lib/penegasan';

let lolos = 0;
let gagal = 0;
function benar(nama: string, ok: boolean, info?: unknown) {
  if (ok) {
    lolos++;
    console.log(`  ✓ ${nama}`);
  } else {
    gagal++;
    console.log(`  ✗ ${nama}`, info ?? '');
  }
}
const sama = (nama: string, a: unknown, b: unknown) => benar(nama, JSON.stringify(a) === JSON.stringify(b), { dapat: a, harap: b });
const baca = (p: string) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

console.log('Daftar 28 tindakan (mockup PenegasanDaftar)');
sama('jumlah baris = 28', DAFTAR_PENEGASAN.length, 28);
sama(
  'kolom Usulan = mockup',
  DAFTAR_PENEGASAN.map((b) => sebutanTingkat(b.usulan)),
  [
    '0 · tanpa', '0 · tanpa', '1 · ringkas', '1 · ringkas', '1 · ringkas', '1 · ringkas', '2 · kuat', '2 · kuat',
    '0 · tanpa', '2 · kuat', '1 · ringkas', '1 · ringkas', '1 · ringkas', '1 · ringkas', '1 · ringkas', '0 · tanpa',
    '1 · ringkas', '1 · ringkas', '0 · tanpa', '0 · tanpa', '0 · tanpa / 1 · ringkas', '2 · kuat', '2 · kuat',
    '1 · ringkas', '1 · ringkas / 2 · kuat', '1 · ringkas', '1 · ringkas', '2 · kuat',
  ],
);
for (const b of DAFTAR_PENEGASAN) {
  const ada = b.berkas.every((f) => existsSync(f));
  const bukti = b.berkas.some((f) => b.bukti.test(baca(f)));
  benar(`${b.tombol}: ${sebutanTingkat(b.usulan)} terpasang`, ada && bukti, { berkas: b.berkas, bukti: String(b.bukti) });
}

console.log('Tingkat menurut keadaan');
sama('Mundur dari Psikotes / Tes teknis = 1, lainnya 0', ['PSIKOTES', 'TES_TEKNIS', 'LOLOS_CV', 'INTERVIEW'].map(tingkatMundur), [1, 1, 0, 0]);
sama('Kirim hasil ke user: 20 email = 1, 21 = 2', [tingkatKirimHasil(AMBANG_KUAT_KIRIM_HASIL), tingkatKirimHasil(AMBANG_KUAT_KIRIM_HASIL + 1)], [1, 2]);

console.log('Tingkat 1 tidak pernah pop-up — jalur Inbox → Bergabung');
const JALUR = [
  'src/app/hrd/_ui/PindahLolosCv.tsx',
  'src/app/hrd/_ui/JendelaKirim.tsx',
  'src/app/hrd/lamaran/useLamaranList.tsx',
  'src/app/hrd/_ui/TinjauHasilTes.tsx',
  'src/app/hrd/_ui/JendelaJadwal.tsx',
  'src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx',
];
for (const f of JALUR) {
  const s = baca(f);
  benar(`${f}: tanpa <Penegasan>/<KonfirmasiKirim>`, !/<Penegasan[\s>]/.test(s) && !/<KonfirmasiKirim[\s>]/.test(s));
}
const jt = baca('src/app/hrd/lamaran/JendelaTindakan.tsx');
benar('JendelaTindakan: tidak ada pop-up Loloskan / Tidak hadir / Offering / Interview massal', !/judul="Tandai tidak hadir\?"|judul="Pindahkan ke Offering\?"|Cadangkan kandidat\?/.test(jt));
benar('Cadangkan massal & Tinjau hasil = jendela isian (JendelaCadangan banyak)', /<JendelaCadangan[\s\S]{0,400}banyak=\{\{/.test(jt) && /<JendelaCadangan[\s\S]{0,400}banyak=\{\{/.test(baca('src/app/hrd/_ui/TinjauHasilTes.tsx')));

console.log('Pola tingkat 2');
const pk = baca('src/app/hrd/_ui/PenegasanTingkat.tsx');
benar('PenegasanKuat: daftar + kotak merah + centang, Ya mati sampai dicentang', /bg-rose-50/.test(pk) && /type="checkbox"/.test(pk) && /disabled=\{!paham \|\| sedang \|\| lanjutMati\}/.test(pk));
benar('TanyaBaris/TanyaBilah memakai token biru (keputusan pemilik), bukan hex', /bg-biru-100/.test(pk) && /text-biru-800/.test(pk) && !/#[0-9a-f]{6}/i.test(pk));

// K5 (4 Desember 2026): bilah massal tingkat 1 TANPA nama kandidat.
console.log('\nBilah massal tingkat 1 tanpa nama (K5)');
{
  const ul = readFileSync('src/app/hrd/lamaran/useLamaranList.tsx', 'utf8');
  const mulai = ul.indexOf('function isiTanyaBilah(');
  const isi = ul.slice(mulai, ul.indexOf('\n  return [', mulai));
  const jumlah = (isi.match(/<TanyaBilah/g) ?? []).length;
  benar(`ketiga bilah (ke Psikotes, ke Interview, ke Offering) diperiksa (${jumlah})`, jumlah === 3);
  benar('tidak ada nama kandidat di bilah (applicantName / namaRingkas)', !/applicantName|namaRingkas/.test(isi.replace(/const lewat = [^\n]*\n/g, '')));
  benar('yang dilewati disebut jumlahnya', isi.includes('kalimatDilewatiBilah(lewat.length)') && kalimatDilewatiBilah(2) === '2 kandidat dilewati — nama & sebabnya disebut sesudah selesai.');
  benar('akibat tetap: "Tidak bisa dikembalikan ke Lolos CV."', isi.includes("'Tidak bisa dikembalikan ke Lolos CV.'"));
  const kl = readFileSync('src/app/hrd/_ui/JendelaKeluar.tsx', 'utf8');
  benar('jendela tingkat 2 Tidak lolos TETAP memuat daftar nama', kl.includes('Saya sudah memeriksa daftar ini'));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
