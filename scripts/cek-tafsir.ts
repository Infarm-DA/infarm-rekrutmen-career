import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  KODE_TAFSIR,
  JUMLAH_ATURAN_DISC,
  bacaBerkasTafsir,
  bacaTinjauan,
  bandingkanTafsir,
  masukanEngine,
  pilihTafsirHasil,
  periksaTafsir,
  teksBakuTafsir,
  tulisBerkasTafsir,
  type IsiTafsir,
  type IsiUntuk,
} from '../src/lib/tafsir';
import { periksaAturanDisc, vektorDiscMungkin, type BlokDisc } from '../src/lib/disc-aturan';
import { evaluateProfileRules } from '../src/lib/scoring/profile-rules';
import { interpretasiKraepelin, TAFSIR_KRAEPELIN_BAWAAN } from '../src/lib/kraepelin-interpretasi';
import { bacaKategoriCfit, TAFSIR_CFIT_BAWAAN } from '../src/lib/cfit-kategori';
import { butirTafsirBerbedaBerkas, polaDiscTanpaRumus } from '../src/lib/kelengkapan-psikotes';
import { normaBerkas } from './_norma-berkas';
import { isiTafsirBerkas, teksTafsirBerkas } from './_tafsir-berkas';

/**
 * Memeriksa tafsir berversi (1 November 2026) TANPA database.
 *
 *   npm run cek:tafsir
 *
 * Yang dikunci:
 *   - kelima berkas tafsir di prisma/data/ lolos pemeriksa yang SAMA dengan
 *     importer, route, dan layar;
 *   - berkas → isi → berkas → isi sama persis (unduh berkas bisa menggantikan
 *     berkas di repo);
 *   - isi berkas = isi yang dulu ditulis importer lama ke tabel (masukan
 *     engine sama), dan isi bawaan Kraepelin/CFIT = berkas JSON-nya;
 *   - suntingan yang wajib DITOLAK: kalimat kosong, jumlah aturan DISC
 *     berubah, kombinasi Kraepelin hilang, batas CFIT tidak menurun;
 *   - aturan DISC: aturan yang sama = tidak ada perubahan; perubahan yang
 *     membuat kombinasi kehilangan profil atau menimbulkan tumpang tindih BARU
 *     ditolak; perubahan yang sah menyebut kombinasi yang profilnya berubah.
 */

let gagal = 0;
function cek(nama: string, syarat: boolean, rinci?: unknown) {
  if (syarat) console.log(`  ok   ${nama}`);
  else {
    gagal++;
    console.log(`  GAGAL ${nama}${rinci === undefined ? '' : `\n        ${JSON.stringify(rinci).slice(0, 600)}`}`);
  }
}
const salin = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

console.log('\nBerkas repo');
const isiRepo = new Map<string, IsiTafsir>();
for (const kode of KODE_TAFSIR) {
  let isi: IsiTafsir | null = null;
  try {
    isi = isiTafsirBerkas(kode);
  } catch (e) {
    cek(`${kode}: berkas terbaca & lolos pemeriksa`, false, e instanceof Error ? e.message : e);
    continue;
  }
  isiRepo.set(kode, isi);
  cek(`${kode}: berkas terbaca & lolos pemeriksa`, true);
  const ulang = bacaBerkasTafsir(kode, Object.fromEntries(tulisBerkasTafsir(isi).map((b) => [b.id, b.teks])));
  cek(`${kode}: berkas → isi → berkas → isi sama persis`, !!ulang.isi && teksBakuTafsir(ulang.isi) === teksBakuTafsir(isi));
  cek(`${kode}: perbandingan dengan dirinya kosong`, bandingkanTafsir(isi, isi).length === 0);
}

console.log('\nSama dengan yang dulu ditulis importer');
{
  const papi = isiRepo.get('PAPI') as IsiUntuk<'PAPI'>;
  const m = masukanEngine(papi);
  cek('PAPI: 20 faktor, urut lembar kerja (A N G … Z)', m.dimensionRefs?.map((d) => d.dimension).join('') === 'ANGCDRTVWFLPISBOXEKZ');
  cek('PAPI: sortOrder 0..19', m.dimensionRefs?.every((d, i) => d.sortOrder === i) === true);
  cek('PAPI: kelompok ikut (config.groups)', (m.groups?.length ?? 0) > 0);

  const disc = isiRepo.get('DISC') as IsiUntuk<'DISC'>;
  const json = JSON.parse(readFileSync(resolve('prisma/data/disc-profile-rules.json'), 'utf8')) as {
    rules: { rule: number; signs: unknown; order: unknown }[];
  };
  const md = masukanEngine(disc);
  cek(
    'DISC: aturan = isi JSON apa adanya',
    JSON.stringify(md.profileRules) ===
      JSON.stringify(json.rules.map((r) => ({ ruleNumber: r.rule, expression: { signs: r.signs, order: r.order } }))),
  );
  cek(`DISC: ${JUMLAH_ATURAN_DISC} profil berisi`, md.profiles?.length === JUMLAH_ATURAN_DISC);

  const belbin = isiRepo.get('BELBIN') as IsiUntuk<'BELBIN'>;
  cek('BELBIN: 9 peran', belbin.peran.length === 9);

  cek('KRAEPELIN: bawaan = berkas', teksBakuTafsir(TAFSIR_KRAEPELIN_BAWAAN) === teksBakuTafsir(isiRepo.get('KRAEPELIN')!));
  cek('CFIT: bawaan = berkas', teksBakuTafsir(TAFSIR_CFIT_BAWAAN) === teksBakuTafsir(isiRepo.get('CFIT')!));
}

console.log('\nPembaca Kraepelin/CFIT memakai isi versi');
{
  const k = salin(TAFSIR_KRAEPELIN_BAWAAN);
  k.kombinasi.find((x) => x.ketelitian === 7 && x.kecepatan === 7)!.judul = 'Judul versi uji';
  cek('Kraepelin 7×7 dari versi yang diberikan', interpretasiKraepelin(7, 7, k)?.judul === 'Judul versi uji');
  cek('Kraepelin tanpa versi = bawaan', interpretasiKraepelin(7, 7)?.judul === TAFSIR_KRAEPELIN_BAWAAN.kombinasi[0].judul);
  const c = salin(TAFSIR_CFIT_BAWAAN);
  c.kategori[0].label = 'Sebutan uji';
  c.ambang = 95;
  const b = bacaKategoriCfit({ iq: 200, iqTeks: null }, c);
  cek('CFIT kategori & ambang dari versi yang diberikan', b?.kategori?.label === 'Sebutan uji' && b.skor === '200/95');
}

console.log('\nSuntingan yang wajib DITOLAK');
const ditolak = (nama: string, isi: IsiTafsir) => cek(nama, periksaTafsir(isi).masalah.length > 0, periksaTafsir(isi));
{
  const papi = salin(isiRepo.get('PAPI') as IsiUntuk<'PAPI'>);
  papi.faktor[0].keterangan = '  ';
  ditolak('PAPI: keterangan faktor kosong', papi);
  const papi2 = salin(isiRepo.get('PAPI') as IsiUntuk<'PAPI'>);
  papi2.faktor[0].artiTinggi = [];
  ditolak('PAPI: arti skor tinggi kosong', papi2);
  const papi3 = salin(isiRepo.get('PAPI') as IsiUntuk<'PAPI'>);
  papi3.faktor[1].keterangan = 'Kalimat biasa.\nNAMA: tidak boleh memotong';
  ditolak('PAPI: kalimat yang tidak bisa ditulis kembali ke berkas', papi3);
  const papi4 = salin(isiRepo.get('PAPI') as IsiUntuk<'PAPI'>);
  papi4.faktor.pop();
  ditolak('PAPI: faktor hilang', papi4);

  const disc = salin(isiRepo.get('DISC') as IsiUntuk<'DISC'>);
  disc.aturan.pop();
  ditolak('DISC: aturan dibuang (39)', disc);
  const disc2 = salin(isiRepo.get('DISC') as IsiUntuk<'DISC'>);
  disc2.profil[4].deskripsi = '';
  ditolak('DISC: deskripsi profil kosong', disc2);
  const disc3 = salin(isiRepo.get('DISC') as IsiUntuk<'DISC'>);
  delete disc3.aturan[0].signs.D;
  ditolak('DISC: tanda D tidak ada', disc3);

  const belbin = salin(isiRepo.get('BELBIN') as IsiUntuk<'BELBIN'>);
  belbin.peran[0].kekurangan = ['ada', ''];
  ditolak('BELBIN: butir kekurangan kosong', belbin);

  const kr = salin(isiRepo.get('KRAEPELIN') as IsiUntuk<'KRAEPELIN'>);
  kr.kombinasi.splice(10, 1);
  ditolak('KRAEPELIN: satu kombinasi hilang', kr);
  const kr2 = salin(isiRepo.get('KRAEPELIN') as IsiUntuk<'KRAEPELIN'>);
  kr2.kombinasi[3].rekomendasi = '';
  ditolak('KRAEPELIN: rekomendasi kosong', kr2);

  const cf = salin(isiRepo.get('CFIT') as IsiUntuk<'CFIT'>);
  cf.kategori[2].batasBawah = 999;
  ditolak('CFIT: batas bawah tidak menurun', cf);
  const cf2 = salin(isiRepo.get('CFIT') as IsiUntuk<'CFIT'>);
  cf2.kategori[1].interpretasi = '';
  ditolak('CFIT: interpretasi kosong', cf2);
  const cf3 = salin(isiRepo.get('CFIT') as IsiUntuk<'CFIT'>);
  cf3.kategori[cf3.kategori.length - 1].batasBawah = 10;
  ditolak('CFIT: kategori terbawah berbatas', cf3);
  ditolak('Bentuk asing', { kode: 'KRAEPELIN', kombinasi: [null] } as unknown as IsiTafsir);

  const papiOk = salin(isiRepo.get('PAPI') as IsiUntuk<'PAPI'>);
  papiOk.faktor[0].keterangan += ' Tambahan uji.';
  cek('PAPI: perubahan kalimat biasa diterima', periksaTafsir(papiOk).masalah.length === 0);
  cek('PAPI: perubahan terbaca di perbandingan', bandingkanTafsir(isiRepo.get('PAPI')!, papiOk).some((p) => p.letak === 'Faktor A · keterangan'));
}

console.log('\nBerkas unduhan (dengan baris keterangan) terbaca sama');
for (const [kode, isi] of isiRepo) {
  const berkas = tulisBerkasTafsir(isi, [`Diunduh dari aplikasi: tafsir ${kode} versi 3 (ubah kalimat).`, 'Sidik isi: abc123']);
  const ulang = bacaBerkasTafsir(isi.kode, Object.fromEntries(berkas.map((b) => [b.id, b.teks])));
  cek(`${kode}: unduhan berketerangan → isi sama`, !!ulang.isi && teksBakuTafsir(ulang.isi) === teksBakuTafsir(isi));
}

console.log('\nKelengkapan: tafsir ≠ berkas repo');
{
  const dasar = { kode: 'PAPI', nama: 'Tes PAPI', versi: 2, sidikAktif: 'a', sidikBerkas: 'b' };
  cek('impor berkas yang berbeda → merah', butirTafsirBerbedaBerkas({ ...dasar, asal: 'BERKAS_REPO' })?.nada === 'merah');
  cek('buatan layar (ubah kalimat) → tidak merah', butirTafsirBerbedaBerkas({ ...dasar, asal: 'UBAH_KALIMAT' }) === null);
  cek('buatan layar (ubah aturan) → tidak merah', butirTafsirBerbedaBerkas({ ...dasar, asal: 'UBAH_ATURAN' }) === null);
  cek('unggah berkas → tidak merah', butirTafsirBerbedaBerkas({ ...dasar, asal: 'UNGGAH' }) === null);
  cek('sidik sama → tidak ada butir', butirTafsirBerbedaBerkas({ ...dasar, asal: 'BERKAS_REPO', sidikBerkas: 'a' }) === null);
  cek('berkas tak terbaca → tidak dinilai', butirTafsirBerbedaBerkas({ ...dasar, asal: 'BERKAS_REPO', sidikBerkas: null }) === null);
}

console.log('\nVersi tafsir milik hasil');
{
  const daftar = [
    { id: 'v3', versi: 3 },
    { id: 'v1', versi: 1 },
    { id: 'v2', versi: 2 },
  ];
  cek('tafsir_versi_id kosong = versi 1', pilihTafsirHasil(daftar, null)?.id === 'v1');
  cek('tafsir_versi_id terisi = versi itu', pilihTafsirHasil(daftar, 'v2')?.id === 'v2');
  cek('tes tanpa versi = tidak ada', pilihTafsirHasil([], null) === null);
}

console.log('\nTinjauan psikolog');
cek('kosong keduanya sah', bacaTinjauan('', '').ok);
cek('nama tanpa tanggal ditolak', !bacaTinjauan('Dr. Uji', '').ok);
cek('tanggal tanpa nama ditolak', !bacaTinjauan('', '2026-11-03').ok);
cek('tanggal yang tidak ada ditolak', !bacaTinjauan('Dr. Uji', '2026-02-31').ok);
cek('nama + tanggal sah', bacaTinjauan('Dr. Uji', '2026-11-03').ok);

console.log('\nAturan profil DISC');
{
  const baris = readFileSync(resolve('prisma/data/disc-items.csv'), 'utf8').split(/\r?\n/).filter((l) => l.trim());
  baris.shift();
  const blok = new Map<number, BlokDisc['options'][number][]>();
  for (const l of baris) {
    const [no, , , p, k] = l.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((x) => x.replace(/,$/, '').replace(/^"|"$/g, '').trim());
    const scoreSets = [...(p !== '*' ? ['GRAPH_I'] : []), ...(k !== '*' ? ['GRAPH_II'] : [])];
    const d = blok.get(Number(no)) ?? [];
    d.push({ dimension: p !== '*' ? p : k, scoreSets });
    blok.set(Number(no), d);
  }
  const t0 = Date.now();
  const vektor = vektorDiscMungkin([...blok.values()].map((options) => ({ options })), normaBerkas('DISC'));
  const lama = (isiRepo.get('DISC') as IsiUntuk<'DISC'>).aturan;
  console.log(`       ${vektor.length} kombinasi skor standar (${Date.now() - t0} ms)`);
  cek('kombinasi dari ketiga Line', ['P', 'K', '-'].every((l) => vektor.some((v) => v.line === l)));

  const sama = periksaAturanDisc(lama, lama, vektor);
  cek('aturan yang sama: tidak ada masalah & tidak ada yang berubah', sama.masalah.length === 0 && sama.berubah.length === 0, sama);

  // Yang tanpa profil di aturan berlaku hanya pola ++++ dan −−−− (audit 22 Okt bagian 4).
  const urai = lama.map((a) => ({ ruleNumber: a.nomor, expression: { signs: a.signs, order: a.order } }));
  const tanpa = new Set(
    vektor
      .filter((v) => evaluateProfileRules({ D: v.skor[0], I: v.skor[1], S: v.skor[2], C: v.skor[3] }, urai).ruleNumber === null)
      .map((v) => v.skor.map((x) => (x > 0 ? '+' : '−')).join('')),
  );
  cek('pola tanpa aturan = ++++ dan −−−− saja', [...tanpa].sort().join(',') === '++++,−−−−', [...tanpa]);
  cek('polaDiscTanpaRumus sepakat', polaDiscTanpaRumus(lama).length === 2);

  const hilang = salin(lama);
  hilang[0].signs.C = '<=0';
  const h1 = periksaAturanDisc(lama, hilang, vektor);
  cek('aturan 1 diubah sehingga polanya tak tercakup → ditolak', h1.masalah.some((m) => m.includes('TANPA profil')), h1.masalah);

  // Pasangan aturan bertanda sama dengan urutan berlawanan: menukar urutannya
  // sah (tumpang tindih di titik seri sudah ada) dan profilnya berubah.
  const kunciTanda = (a: (typeof lama)[number]) => ['D', 'I', 'S', 'C'].map((d) => a.signs[d]).join('');
  const pasangan = lama.flatMap((a, i) =>
    lama
      .slice(i + 1)
      .filter(
        (b) =>
          kunciTanda(a) === kunciTanda(b) &&
          a.order.length === 1 &&
          b.order.length === 1 &&
          a.order[0][0] === b.order[0][1] &&
          a.order[0][1] === b.order[0][0],
      )
      .map((b) => [a.nomor, b.nomor] as const),
  );
  cek('ada pasangan aturan berurutan berlawanan untuk diuji', pasangan.length > 0);
  if (pasangan.length > 0) {
    const [x, y] = pasangan[0];
    const tukar = salin(lama);
    const ax = tukar[x - 1];
    const ay = tukar[y - 1];
    [ax.order, ay.order] = [ay.order, ax.order];
    const h2 = periksaAturanDisc(lama, tukar, vektor);
    cek(`menukar urutan aturan ${x} & ${y}: diterima`, h2.masalah.length === 0, h2.masalah);
    cek(`menukar urutan aturan ${x} & ${y}: kombinasi yang berubah disebut`, h2.berubah.some((b) => b.dari === x && b.ke === y), h2.berubah.slice(0, 3));
  }

  const kembar = salin(lama);
  kembar[1] = { ...kembar[1], signs: { ...kembar[0].signs }, order: [] };
  const h3 = periksaAturanDisc(lama, kembar, vektor);
  cek('aturan 2 dibuat kembar dengan aturan 1 → tumpang tindih baru ditolak', h3.masalah.some((m) => m.includes('cocok untuk kombinasi yang sama')), h3.masalah);

  const tambah = salin(lama);
  tambah.push({ nomor: 41, signs: { D: '>0', I: '>0', S: '>0', C: '>0' }, order: [] });
  cek('aturan ke-41 ditolak', periksaAturanDisc(lama, tambah, vektor).masalah.some((m) => m.includes('ditambah')));
}

console.log(gagal === 0 ? '\nSemua pemeriksaan tafsir lolos.\n' : `\n${gagal} pemeriksaan GAGAL.\n`);
if (gagal > 0) process.exitCode = 1;

void teksTafsirBerkas;
