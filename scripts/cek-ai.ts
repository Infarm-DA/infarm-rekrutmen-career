/**
 * cek:ai — Ringkasan psikotes AI (putaran 5), TANPA database dan TANPA penyedia
 * sungguhan. Mengunci: batas biaya 80/100 per bulan WIB, masukan ke AI hanya skor &
 * tafsir (snapshot isi kiriman, tanpa data pribadi), adaptor Uji tidak ada di
 * produksi, enkripsi kunci, teks bawaan = berkas repo, tab AI admin saja (403),
 * versi prompt tidak pernah dihapus, ringkasan dibekukan saat kirim, /u tanpa
 * ringkasan = sama seperti dulu.
 */
import { readFileSync } from 'node:fs';
import {
  awalBulanDepan,
  bacaUsd,
  bulanWib,
  identitasBocor,
  KALIMAT_RINGKASAN_USER,
  LABEL_RINGKASAN_USER,
  statusBiaya,
  susunMasukanAi,
  teksMasukanAi,
  tulisUsd,
  type TesUntukAi,
} from '../src/lib/ai/ai-aturan';
import { ATURAN_BAWAAN, PROMPT_SEMENTARA } from '../src/lib/ai/bawaan';
import { akhirKunci, dekripsiKunci, enkripsiKunci } from '../src/lib/ai/kunci-ai';
import { tesUntukAi } from '../src/lib/ai/masukan-tes';
import { halanganNyala, penyediaTersedia } from '../src/lib/ai/penyedia';
import { drafUji, penyediaUji } from '../src/lib/ai/penyedia-uji';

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
const baca = (p: string) => readFileSync(p, 'utf8');

console.log('Batas biaya');
sama('tanpa batas', statusBiaya(500, null).tingkat, 'TANPA_BATAS');
sama('79% aman', statusBiaya(79, 100), { tingkat: 'AMAN', persen: 79 });
sama('80% peringatan', statusBiaya(80, 100), { tingkat: 'PERINGATAN', persen: 80 });
sama('99% peringatan', statusBiaya(99, 100).tingkat, 'PERINGATAN');
sama('100% habis', statusBiaya(100, 100), { tingkat: 'HABIS', persen: 100 });
sama('lewat batas habis', statusBiaya(150, 100).tingkat, 'HABIS');
sama('batas 0 = habis', statusBiaya(0, 0).tingkat, 'HABIS');
sama('bulan WIB: 31 Des 20.00 UTC = Januari', bulanWib(new Date('2026-12-31T20:00:00Z')), '2027-01');
sama('bulan WIB: 1 Des 00.30 WIB', bulanWib(new Date('2026-11-30T17:30:00Z')), '2026-12');
sama('awal bulan depan (Des → Jan)', awalBulanDepan(new Date('2026-12-04T03:00:00Z')), '1 Januari 2027');
sama('baca USD', [bacaUsd('20'), bacaUsd('12,50'), bacaUsd('US$ 3.5'), bacaUsd('abc'), bacaUsd('0')], [2000, 1250, 350, null, null]);
sama('tulis USD', [tulisUsd(1250), tulisUsd(123456)], ['US$ 12,50', 'US$ 1.234,56']);

console.log('Masukan ke AI — hanya skor & tafsir');
const pribadi = { nama: 'Budi Santoso Uji', email: 'budi.uji@contoh.test', hp: '081234567890', nik: '3201234567890001', lowongan: 'Staff Data Analyst' };
const kotor = [
  {
    kode: 'CFIT',
    nama: 'Tes CFIT',
    skor: [{ label: 'IQ', nilai: '104/90 (Average / Rata-Rata)' }],
    tafsir: ['Average: kemampuan rata-rata.'],
    // Bidang selundupan — harus dibuang susunMasukanAi.
    namaKandidat: pribadi.nama,
    email: pribadi.email,
    jawaban: [{ soal: 1, pilihan: 'B' }],
  },
] as unknown as TesUntukAi[];
const m = susunMasukanAi(kotor);
sama('bidang tambahan dibuang (kunci per tes)', Object.keys(m.tes[0]), ['kode', 'nama', 'skor', 'tafsir']);
const teks = teksMasukanAi(m);
sama('snapshot isi kiriman', teks, '## Tes CFIT\n- IQ: 104/90 (Average / Rata-Rata)\nTafsir:\n- Average: kemampuan rata-rata.');
benar('isi kiriman tanpa nama/email/HP/NIK/lowongan/jawaban', identitasBocor(teks, Object.values(pribadi)).length === 0 && !teks.includes('pilihan'));
sama('pemeriksa menangkap identitas yang bocor', identitasBocor('ringkasan Budi Santoso Uji', [pribadi.nama, pribadi.email]), [pribadi.nama]);
sama('identitas pendek (<4 huruf) diabaikan', identitasBocor('ab', ['ab']), []);
const kraepelin = tesUntukAi({ kode: 'KRAEPELIN_KOTAK', nama: 'Tes Kraepelin', jenis: 'KRAEPELIN', summary: { bentuk: 'KOTAK', skorKecepatan: 5, skorKetelitian: 4, benar: 80, salah: 6 } });
sama('Kraepelin: skor dari ringkasHasil', kraepelin.skor.map((b) => b.label), ['Kecepatan', 'Ketelitian', 'Jawaban']);
benar('Kraepelin: tafsir dari interpretasi 49 kombinasi', kraepelin.tafsir.length === 4);
const disc = tesUntukAi({ kode: 'DISC', nama: 'Tes DISC', jenis: 'DISC', summary: { code: 'DI', deskripsiKepribadian: 'Gaya kerja X.', namaKandidat: pribadi.nama } });
benar('DISC: summary berisi nama tidak ikut', !teksMasukanAi(susunMasukanAi([disc])).includes(pribadi.nama));
sama('tes tanpa skor & tafsir tidak dikirim', susunMasukanAi([{ kode: 'X', nama: 'Tes X', skor: [], tafsir: [] }]).tes.length, 0);
const ad = baca('src/lib/ai/ai-db.ts');
benar('masukanSesi menyusun lewat tesUntukAi + susunMasukanAi saja', /susunMasukanAi\(\s*siap\.map\(\(a\) =>\s*tesUntukAi\(/.test(ad));
benar('server menolak masukan yang memuat identitas', /identitasBocor\(teksMasukan, identitas\)/.test(ad) && /tidak dikirim ke AI/.test(ad));

console.log('Penyedia');
const prod = { VERCEL_ENV: 'production' };
sama('produksi: tidak ada penyedia', penyediaTersedia(prod).length, 0);
sama('produksi: saklar tidak bisa dinyalakan', halanganNyala({ penyedia: 'UJI', model: 'uji-tanpa-ai', adaKunci: false }, prod), 'Belum ada penyedia AI');
sama('preview/staging/dev: adaptor Uji ada', penyediaTersedia({ VERCEL_ENV: 'preview' }).map((p) => p.kode), ['UJI']);
sama('Uji tanpa kunci boleh nyala', halanganNyala({ penyedia: 'UJI', model: 'uji-tanpa-ai', adaKunci: false }, {}), null);
benar('draf Uji = 4 bagian kerangka mockup', drafUji([]).split('\n').filter((b) => /^\S.*: \[/.test(b)).length === 4);
void penyediaUji;

console.log('Kunci API');
const env = { AI_KUNCI_ENKRIPSI: Buffer.alloc(32, 7).toString('base64') };
const lain = { AI_KUNCI_ENKRIPSI: Buffer.alloc(32, 9).toString('base64') };
const t = enkripsiKunci('sk-contoh-kunci-api-1234abcd', env);
benar('tersimpan bukan teks asli', !t.includes('sk-contoh'));
sama('dekripsi bolak-balik', dekripsiKunci(t, env), 'sk-contoh-kunci-api-1234abcd');
sama('kunci lingkungan lain tidak bisa membuka (staging ≠ produksi)', dekripsiKunci(t, lain), null);
sama('tanpa env tidak bisa membuka', dekripsiKunci(t, {}), null);
sama('tampil 4 huruf terakhir', akhirKunci('sk-contoh-kunci-api-1234abcd'), 'abcd');

console.log('Teks bawaan & layar');
sama('PROMPT_SEMENTARA = prisma/data/ai/prompt-sementara.md', PROMPT_SEMENTARA, baca('prisma/data/ai/prompt-sementara.md'));
sama('ATURAN_BAWAAN = prisma/data/ai/aturan-psikometri.md', ATURAN_BAWAAN, baca('prisma/data/ai/aturan-psikometri.md'));
benar('aturan bawaan: jangan mengarang + pengecualian CFIT', /Jangan mengarang teks psikometri/.test(ATURAN_BAWAAN) && /IQ\s+dari tes CFIT/.test(ATURAN_BAWAAN));
const route = baca('src/app/api/hrd/ai/route.ts');
benar('route /api/hrd/ai: admin saja (cekApiAdmin, 403)', /cekApiAdmin\(\)/.test(route) && !/export async function GET/.test(route));
benar('versi prompt tidak pernah dihapus', !/promptAiVersi\.(delete|deleteMany)/.test(ad));
benar('simpan prompt = versi baru (max + 1)', /versi = \(akhir\?\.versi \?\? 0\) \+ 1/.test(ad));
benar('kunci API tidak masuk catatan (hanya akhir)', /sesudah = \{ kunciAkhir: u\.akhir \}/.test(ad));
benar('Uji contoh memakai MASUKAN_CONTOH, bukan data kandidat', /panggil\(MASUKAN_CONTOH, 'UJI'/.test(ad));

console.log('Pembekuan & /u');
const hl = baca('src/lib/hasil-link.ts');
benar('kirim hasil ke user membekukan ringkasan DISETUJUI (fitur nyala)', /\(await aiNyala\(\)\) \? await ringkasanDisetujui\(testSessionId\) : null/.test(hl) && /ringkasanAiId: ringkasan/.test(hl));
benar('baris DISETUJUI tidak disunting (Ubah = baris baru)', /terbaru\.status === 'DISETUJUI'[\s\S]{0,200}tx\.ringkasanAi\.create/.test(ad));
const u = baca('src/app/u/[token]/page.tsx');
benar('/u: kartu Ringkasan hanya bila tautan membawa ringkasan', /\{tautan\.ringkasanAi && izin\.includes\('PSIKOTES'\) && \(/.test(u));
sama('label & kalimat /u persis mockup', [LABEL_RINGKASAN_USER, KALIMAT_RINGKASAN_USER], [
  'Disusun dengan bantuan AI, ditinjau HRD',
  'Ringkasan ini hanya membantu membaca. Angka dan tafsir lengkap ada di bawah; baca juga catatan "Cara membaca angkanya".',
]);
const rr = baca('src/app/api/hrd/sessions/[sessionId]/ringkasan-ai/route.ts');
benar('route ringkasan-ai ada (GET + POST, semua HRD lewat getApiHrdUser)', /export async function GET/.test(rr) && /export async function POST/.test(rr) && /getApiHrdUser()/.test(rr));
const th = baca('src/app/hrd/_ui/TinjauHasilTes.tsx');
benar('Tinjau hasil: tab hanya bila fitur Nyala', /hasil\.aiNyala && hasil\.tes\.length > 0 \? \[\{ kunci: TAB_AI, teks: 'Ringkasan untuk user' \}\]/.test(th));

// K8 (4 Desember 2026): saklar AI "OFF / ON", termasuk kalimat yang menyebutnya.
console.log('\nSaklar OFF / ON (K8)');
{
  const am = baca('src/app/hrd/pengaturan/AiManager.tsx');
  benar('saklar diapit "OFF" … "ON", bukan Mati/Nyala', /\n\s*OFF\r?\n\s*<button[\s\S]{0,900}role="switch"[\s\S]{0,900}<\/button>\r?\n\s*ON\r?\n/.test(am) && !/\n\s*(Mati|Nyala)\r?\n/.test(am));
  benar('"Belum bisa ON: …"', am.includes('Belum bisa ON: {data.halangan}') && !am.includes('Belum bisa dinyalakan'));
  benar('riwayat: "saklar ke ON / OFF"', baca('src/app/hrd/pengaturan/page.tsx').includes("s.nyala ? 'saklar ke ON' : 'saklar ke OFF'"));
  benar('sebab tidak bisa menyusun: "Fitur AI sedang OFF."', baca('src/lib/ai/ai-db.ts').includes("'Fitur AI sedang OFF.'"));
}

console.log(`\n${lolos} lolos, ${gagal} gagal.`);
if (gagal > 0) process.exitCode = 1;
