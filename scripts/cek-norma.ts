import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  FAKTOR_PAPI,
  KODE_NORMA,
  SPEK_NORMA,
  bacaBerkasNorma,
  bandingkanNorma,
  dariBand,
  keBand,
  bacaRentangHitungUlang,
  kodeNormaUntukDef,
  sebutanVersiNorma,
  periksaAlasan,
  periksaNorma,
  salinIsi,
  teksBaku,
  tulisCsvNorma,
  type BarisRentang,
  type IsiNorma,
  type KodeNorma,
  pecahCsv,
} from '../src/lib/norma';
import { scorePapi } from '../src/lib/scoring/papi';
import { bandNormaBerkas, nilaiTakDitemukan, normaBerkas } from './_norma-berkas';
import { PEMISAH_BUTIR, bacaLembarPapi } from './_papi-lembar';

/**
 * Memeriksa pemeriksa norma (Tahap H5) TANPA database.
 *
 *   npm run cek:norma
 *
 * Yang dikunci:
 *   - keempat berkas di prisma/data/ lolos pemeriksa yang SAMA dengan importer
 *     dan layar;
 *   - berkas → band → isi → CSV → isi → band menghasilkan baris yang sama persis
 *     (termasuk label batas CFIT "di bawah IQ 55" dan ujung terbuka DISC) —
 *     itulah yang membuat unduh CSV bisa menggantikan berkas di repo;
 *   - suntingan yang wajib DITOLAK: lubang, tumpang tindih, batas CFIT di
 *     tengah, kolom DISC tidak monoton, skor di luar skala;
 *   - sel DISC yang dikosongkan tetap kosong (tidak diisi), hanya diperingatkan;
 *   - alasan wajib;
 *   - pencari APLIKASI (toLookup) menemukan setiap nilai di setiap baris
 *     keempat norma — penguji tidak lagi memakai pencari tiruan;
 *   - papi-norms.csv memuat butir lembar HRD (papi-lembar-hrd.csv) persis, dan
 *     engine PAPI sungguhan menampilkannya untuk setiap faktor × skor 0..9.
 */

let gagal = 0;

/** Bank soal PAPI asli dari berkas, bentuk masukan engine. */
function bankSoalPapi() {
  const per = new Map<number, { id: string; optionKey: string; dimension: string; statement: string; weight: number; scoreSets: string[] }[]>();
  const baris = readFileSync(resolve('prisma/data/papi-items.csv'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.startsWith('#'))
    .slice(1);
  for (const l of baris) {
    const [soal, kunci, pernyataan, faktor] = pecahCsv(l);
    const n = Number(soal);
    per.set(n, [...(per.get(n) ?? []), { id: `${n}-${kunci}`, optionKey: kunci, dimension: faktor.toUpperCase(), statement: pernyataan, weight: 1, scoreSets: [] }]);
  }
  return [...per.entries()].sort((a, b) => a[0] - b[0]).map(([n, options]) => ({ id: `soal-${n}`, itemNumber: n, options }));
}

function cek(nama: string, kondisi: boolean, rincian?: unknown) {
  if (kondisi) console.log(`  ok   ${nama}`);
  else {
    gagal += 1;
    console.log(`  GAGAL ${nama}`);
    if (rincian !== undefined) console.log(`        ${JSON.stringify(rincian)}`);
  }
}

function baca(kode: KodeNorma): IsiNorma {
  const teks: Record<string, string> = {};
  for (const b of SPEK_NORMA[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');
  const h = bacaBerkasNorma(kode, teks);
  if (!h.isi) throw new Error(`${kode}: ${h.masalah.join('; ')}`);
  return h.isi;
}

function rentang(isi: IsiNorma): BarisRentang[] {
  if (isi.bentuk !== 'RENTANG') throw new Error('bukan rentang');
  return isi.baris;
}

function ditolak(kode: KodeNorma, isi: IsiNorma, pola: RegExp): boolean {
  return periksaNorma(kode, isi).masalah.some((m) => pola.test(m));
}

console.log('Berkas di prisma/data/');
const asli = new Map<KodeNorma, IsiNorma>();
for (const kode of KODE_NORMA) {
  const isi = baca(kode);
  asli.set(kode, isi);
  const p = periksaNorma(kode, isi);
  cek(`${kode}: lolos pemeriksa`, p.masalah.length === 0, p.masalah);

  const band = keBand(kode, isi);
  const putar = keBand(kode, dariBand(kode, band));
  cek(`${kode}: band → isi → band sama persis (${band.length} baris)`, teksBaku(putar) === teksBaku(band));

  const csv = tulisCsvNorma(kode, dariBand(kode, band), ['uji putaran']);
  const teks: Record<string, string> = {};
  SPEK_NORMA[kode].berkas.forEach((b, i) => (teks[b.id] = csv[i].teks));
  const kembali = bacaBerkasNorma(kode, teks);
  cek(
    `${kode}: CSV unduhan terbaca kembali menjadi band yang sama`,
    !!kembali.isi && kembali.masalah.length === 0 && teksBaku(keBand(kode, kembali.isi)) === teksBaku(band),
    kembali.masalah,
  );
  cek(`${kode}: tanpa perubahan → daftar perbedaan kosong`, bandingkanNorma(kode, isi, kembali.isi!).length === 0);
}

console.log('\nCFIT — kedua ujung tetap BATAS, bukan angka');
{
  const band = keBand('CFIT', asli.get('CFIT')!);
  const bawah = band[0];
  const atas = band[band.length - 1];
  cek('baris 0–6 tersimpan tanpa angka, berlabel "di bawah IQ 55"', bawah.normedScore === null && bawah.label === 'di bawah IQ 55', bawah);
  cek('baris 50 tersimpan tanpa angka, berlabel "di atas IQ 183"', atas.normedScore === null && atas.label === 'di atas IQ 183', atas);

  const isi = salinIsi(asli.get('CFIT')!);
  const tengah = rentang(isi).find((b) => b.min === 25)!;
  tengah.arah = 'DI_BAWAH';
  cek('DI_BAWAH di tengah tabel ditolak', ditolak('CFIT', isi, /bukan baris paling bawah|Batas hanya boleh satu/));

  const isi2 = salinIsi(asli.get('CFIT')!);
  rentang(isi2).find((b) => b.min === 30)!.max = 31;
  cek('rentang 30–31 menumpuk dengan baris 31 → ditolak', ditolak('CFIT', isi2, /masuk lebih dari satu baris/));

  const isi3 = salinIsi(asli.get('CFIT')!);
  rentang(isi3).find((b) => b.min === 30)!.skor = Number.NaN;
  cek('IQ yang dikosongkan ditolak, tidak diisi', ditolak('CFIT', isi3, /bilangan bulat/));
}

console.log('\nKraepelin — koreksi 18 Agustus 2026 tetap tertutup rapat');
{
  const isi = salinIsi(asli.get('KRAEPELIN')!);
  const b = rentang(isi);
  cek('98 benar → skor 7', b.some((x) => x.dimensi === 'KECEPATAN' && x.min === 98 && x.skor === 7));
  cek('0–59 benar → skor 1', b.some((x) => x.dimensi === 'KECEPATAN' && x.min === 0 && x.max === 59 && x.skor === 1));
  cek('11 salah ke atas → skor 1', b.some((x) => x.dimensi === 'KETELITIAN' && x.min === 11 && x.skor === 1));

  // Contoh di mockup PS-Norma: batas bawah skor 7 diturunkan ke 97.
  b.find((x) => x.dimensi === 'KECEPATAN' && x.skor === 7)!.min = 97;
  cek('97 masuk skor 6 dan 7 → ditolak', ditolak('KRAEPELIN', isi, /KECEPATAN: nilai 97 masuk lebih dari satu baris/));
  b.find((x) => x.dimensi === 'KECEPATAN' && x.skor === 6)!.max = 96;
  cek('setelah batas atas skor 6 jadi 96 → lolos', periksaNorma('KRAEPELIN', isi).masalah.length === 0);
  cek(
    'perbedaannya terbaca dua sel',
    bandingkanNorma('KRAEPELIN', asli.get('KRAEPELIN')!, isi).length === 2,
    bandingkanNorma('KRAEPELIN', asli.get('KRAEPELIN')!, isi),
  );

  const lubang = salinIsi(asli.get('KRAEPELIN')!);
  rentang(lubang).find((x) => x.dimensi === 'KETELITIAN' && x.skor === 7)!.max = -1;
  cek('nilai_min > nilai_max ditolak', ditolak('KRAEPELIN', lubang, /lebih besar daripada nilai_max/));
  const lubang2 = salinIsi(asli.get('KRAEPELIN')!);
  rentang(lubang2).find((x) => x.dimensi === 'KETELITIAN' && x.skor === 6)!.max = 1;
  cek('angka 2 salah tanpa skor → ditolak sebagai lubang', ditolak('KRAEPELIN', lubang2, /KETELITIAN: nilai 2 tidak masuk/));
  const skor8 = salinIsi(asli.get('KRAEPELIN')!);
  rentang(skor8)[0].skor = 8;
  cek('skor 8 di luar 1..7 ditolak', ditolak('KRAEPELIN', skor8, /di luar 1\.\.7/));
}

console.log('\nPAPI');
{
  const isi = salinIsi(asli.get('PAPI')!);
  rentang(isi).find((x) => x.dimensi === 'A' && x.min === 0)!.max = 3;
  cek('faktor A skor 4 berlubang → ditolak', ditolak('PAPI', isi, /Faktor A: skor 4 tidak masuk/));
  const isi2 = salinIsi(asli.get('PAPI')!);
  rentang(isi2).find((x) => x.dimensi === 'A' && x.min === 0)!.deskripsi = null;
  const p = periksaNorma('PAPI', isi2);
  cek('deskripsi kosong boleh, tapi diperingatkan', p.masalah.length === 0 && p.peringatan.length === 1, p);
  const isi3 = salinIsi(asli.get('PAPI')!);
  rentang(isi3).find((x) => x.dimensi === 'A' && x.max === 9)!.max = 10;
  cek('rentang sampai 10 di luar 0..9 ditolak', ditolak('PAPI', isi3, /keluar dari skor yang mungkin/));
}

console.log('\nDISC');
{
  const isi = salinIsi(asli.get('DISC')!);
  if (isi.bentuk !== 'KISI') throw new Error('DISC bukan kisi');
  const t = isi.tabel[0];
  t.sel[5][0] = null;
  const p = periksaNorma('DISC', isi);
  cek('sel dikosongkan → diperingatkan, tidak ditolak', p.masalah.length === 0 && p.peringatan.length === 1, p);
  const band = keBand('DISC', isi);
  cek(
    'sel kosong tidak menghasilkan baris (tidak diisi interpolasi)',
    !band.some((b) => b.scoreSet === 'GRAPH_I' && b.dimension === 'D' && b.rawMin === 5),
  );
  cek('jumlah baris berkurang tepat satu', band.length === keBand('DISC', asli.get('DISC')!).length - 1);

  const isi2 = salinIsi(asli.get('DISC')!);
  if (isi2.bentuk !== 'KISI') throw new Error('DISC bukan kisi');
  isi2.tabel[0].sel[10][0] = -9; // graph1_D harus naik
  cek('graph1_D tidak monoton → ditolak', ditolak('DISC', isi2, /tidak monoton/));
  const isi3 = salinIsi(asli.get('DISC')!);
  if (isi3.bentuk !== 'KISI') throw new Error('DISC bukan kisi');
  isi3.tabel[1].sel[3][1] = Number.NaN;
  cek('sel bukan angka → ditolak', ditolak('DISC', isi3, /bukan angka/));

  const b0 = keBand('DISC', asli.get('DISC')!);
  cek('ujung bawah terbuka -99', b0.some((b) => b.scoreSet === 'GRAPH_I' && b.rawMin === -99 && b.rawMax === 0));
  cek('ujung atas terbuka 99', b0.some((b) => b.scoreSet === 'GRAPH_III' && b.rawMin === 22 && b.rawMax === 99));

  // Unggah satu berkas saja: tabel lainnya disalin dari versi berlaku.
  const csv = tulisCsvNorma('DISC', asli.get('DISC')!);
  const satu = bacaBerkasNorma('DISC', { LINE3: csv[1].teks }, asli.get('DISC')!);
  cek('unggah Line 3 saja → Line 1&2 disalin dari versi berlaku', !!satu.isi && teksBaku(keBand('DISC', satu.isi)) === teksBaku(b0));
  const tanpa = bacaBerkasNorma('DISC', { LINE3: csv[1].teks }, null);
  cek('tanpa versi berlaku, berkas yang tidak diunggah ditolak', !tanpa.isi && tanpa.masalah.length === 1);
}

console.log('\nFormat berkas');
{
  const h = bacaBerkasNorma('PAPI', { UTAMA: 'faktor,min,max,deskripsi\nA,0,9,"x"\n' });
  cek('kepala PAPI yang salah ditolak', h.masalah.some((m) => /Kepala berkas/.test(m)));
  const k = bacaBerkasNorma('KRAEPELIN', { UTAMA: 'dimensi,nilai_min,nilai_max,skor\nKECEPATAN,0,999\n' });
  cek('jumlah kolom Kraepelin yang salah ditolak', k.masalah.some((m) => /harus 4 kolom/.test(m)));
}

console.log('\nAlasan & pemetaan definisi');
cek('alasan kosong ditolak', periksaAlasan('') !== null);
cek('alasan 9 huruf ditolak', periksaAlasan('123456789') !== null);
cek('alasan 10 huruf diterima', periksaAlasan('1234567890') === null);
cek('CFIT_CONTOH tidak punya norma', kodeNormaUntukDef({ code: 'CFIT_CONTOH', scoringMethod: 'CFIT_IQ' }) === null);
cek('Kraepelin kolom tidak punya norma', kodeNormaUntukDef({ code: 'KRAEPELIN', scoringMethod: 'KRAEPELIN_SPEED_ACCURACY' }) === null);
cek('Kraepelin kotak → KRAEPELIN', kodeNormaUntukDef({ code: 'KRAEPELIN_KOTAK', scoringMethod: 'KRAEPELIN_GRID_ACCURACY' }) === 'KRAEPELIN');

// ---- Rentang hitung ulang (21 Oktober 2026) ----
{
  const r = bacaRentangHitungUlang('2026-10-01', '2026-10-21');
  cek(
    'rentang dibaca hari WIB utuh: dari = 1 Okt 00.00 WIB, sampai = 21 Okt 23.59.59 WIB',
    r.ok &&
      r.mulai.toISOString() === '2026-09-30T17:00:00.000Z' &&
      r.akhir.toISOString() === '2026-10-21T16:59:59.999Z',
    r,
  );
  cek('satu hari yang sama boleh', bacaRentangHitungUlang('2026-10-21', '2026-10-21').ok);
  cek('rentang terbalik ditolak, bukan ditukar', !bacaRentangHitungUlang('2026-10-22', '2026-10-21').ok);
  cek('tanggal yang tidak ada di kalender ditolak', !bacaRentangHitungUlang('2026-02-31', '2026-03-05').ok);
  cek('tanggal kosong ditolak', !bacaRentangHitungUlang('', '2026-10-21').ok);
}
// "Dihitung dengan norma … versi … (tanggal)" — satu kalimat untuk HRD dan user.
cek(
  'sebutan versi norma memakai tanggal berlaku WIB',
  sebutanVersiNorma({
    name: 'Norma PAPI',
    version: 2,
    effectiveFrom: new Date('2026-10-20T18:00:00Z'),
    createdAt: new Date('2026-10-01T00:00:00Z'),
  }) === 'Dihitung dengan norma Norma PAPI versi 2 (21 Oktober 2026)',
);
cek('hasil tanpa tabel norma disebut apa adanya', sebutanVersiNorma(null) === 'Dihitung tanpa tabel norma');

// ---- Pencari APLIKASI menemukan setiap baris (22 Oktober 2026) ----
// Tafsir PAPI kosong sejak 11 Agustus 2026 karena pencari aplikasi menolak
// baris tanpa kategori — sementara semua penguji memakai pencari tiruan. Di
// sini yang dipakai `toLookup()` yang sama dengan produksi, atas band yang
// disusun `keBand()` yang sama dengan importer.
console.log('\nPencari aplikasi menemukan setiap nilai di setiap baris');
for (const kode of KODE_NORMA) {
  // Sel DISC yang memang kosong tidak punya baris — dibiarkan, bukan diisi.
  const { diperiksa, salah } = nilaiTakDitemukan(normaBerkas(kode), bandNormaBerkas(kode), kode === 'DISC');
  cek(`${kode}: ${diperiksa} nilai ditemukan pencari aplikasi di barisnya sendiri`, salah.length === 0, salah.slice(0, 10));
}
cek(
  'PAPI: setiap faktor punya baris untuk skor 0..9',
  FAKTOR_PAPI.every((f) => Array.from({ length: 10 }, (_, s) => s).every((s) => normaBerkas('PAPI').resolveCategory(f, 'MAIN', s, 'RAW') !== null)),
);

// ---- papi-norms.csv = lembar tafsir HRD, butir demi butir (22 Oktober 2026) ----
console.log('\nPAPI — berkas norma sama dengan lembar HRD (papi-lembar-hrd.csv)');
{
  const lembar = bacaLembarPapi();
  const norma = rentang(asli.get('PAPI')!);
  cek('lembar: 81 rentang', lembar.length === 81, lembar.length);
  cek('lembar: 20 faktor', new Set(lembar.map((r) => r.faktor)).size === 20);
  cek('berkas norma: 81 rentang', norma.length === 81, norma.length);
  const tumpang: string[] = [];
  for (const f of FAKTOR_PAPI) {
    for (let s = 0; s <= 9; s++) {
      const n = lembar.filter((r) => r.faktor === f && s >= r.min && s <= r.max).length;
      if (n !== 1) tumpang.push(`${f}@${s}: ${n} rentang`);
    }
  }
  cek('lembar: tiap skor 0..9 tiap faktor tepat satu rentang', tumpang.length === 0, tumpang);

  const beda: string[] = [];
  lembar.forEach((r, i) => {
    const n = norma[i];
    if (!n || n.dimensi !== r.faktor || n.min !== r.min || n.max !== r.max) {
      beda.push(`${r.rentang}: rentang/urutan berbeda`);
      return;
    }
    const butir = (n.deskripsi ?? '').split(PEMISAH_BUTIR);
    if (butir.length !== r.butir.length) beda.push(`${r.rentang}: ${butir.length} butir, lembar ${r.butir.length}`);
    else r.butir.forEach((b, j) => b !== butir[j] && beda.push(`${r.rentang} butir ${j + 1}`));
  });
  cek('jumlah & isi butir tiap rentang sama persis dengan lembar', beda.length === 0, beda);
  cek('72 butir Value 2–4 ikut (total 153 butir)', lembar.reduce((a, r) => a + r.butir.length, 0) === 153);
  const i89 = lembar.find((r) => r.rentang === 'I=8-9')!;
  const x69 = lembar.find((r) => r.rentang === 'X=6-9')!;
  cek(
    'I 8–9 empat butir; butir 4 "Tidak sabar…" berdiri sendiri; "akurasi" terkoreksi',
    i89.butir.length === 4 &&
      i89.butir[3] === 'Tidak sabar, cenderung meloncat pada keputusan.' &&
      i89.butir[2] === 'Impulsif, dapat membuat keputusan yang tidak praktis, cenderung lebih mementingkan kecepatan daripada akurasi',
    i89.butir,
  );
  cek(
    'X 6–9 dua butir; butir 2 "Mencari-cari perhatian…" berdiri sendiri',
    x69.butir.length === 2 && x69.butir[1] === 'Mencari-cari perhatian dan suka menyombongkan diri.',
    x69.butir,
  );
  cek('tidak ada butir yang memuat pemisah "|"', lembar.every((r) => r.butir.every((b) => !b.includes('|'))));

  // Engine PAPI SUNGGUHAN, untuk setiap faktor × skor 0..9. `summary.factors[].deskripsi`
  // itulah yang digambar PapiProfile di halaman hasil, Tinjau hasil, dan /u.
  const soal = bankSoalPapi();
  const salah: string[] = [];
  let jalan = 0;
  for (const f of FAKTOR_PAPI) {
    for (let s = 0; s <= 9; s++) {
      let sisa = s;
      const responses = soal.map((it) => {
        const milikF = it.options.find((o) => o.dimension === f);
        const lain = it.options.find((o) => o.dimension !== f)!;
        const pilih = milikF && sisa > 0 ? (sisa--, milikF) : lain;
        return { testItemId: it.id, itemNumber: it.itemNumber, answer: { choice: pilih.optionKey }, isLate: false };
      });
      const out = scorePapi({ items: soal, responses, config: null, norm: normaBerkas('PAPI') });
      jalan++;
      const faktor = out.summary.factors as Array<{ dimension: string; score: number; deskripsi: string[] }>;
      if (out.warnings.some((w) => w.includes('tidak punya rentang'))) salah.push(`${f}@${s}: peringatan rentang`);
      for (const x of faktor) {
        const r = lembar.find((l) => l.faktor === x.dimension && x.score >= l.min && x.score <= l.max)!;
        if (x.dimension === f && x.score !== s) salah.push(`${f}@${s}: skor ${x.score}`);
        if (JSON.stringify(x.deskripsi) !== JSON.stringify(r.butir)) salah.push(`${f}@${s}: deskripsi ${x.dimension}`);
      }
    }
  }
  cek(`engine: ${jalan} perhitungan, deskripsi tiap faktor = butir lembar rentangnya`, salah.length === 0, salah.slice(0, 10));
}

if (gagal > 0) {
  console.log(`\n${gagal} pemeriksaan GAGAL.`);
  process.exit(1);
}
console.log('\nSemua pemeriksaan lolos.');
