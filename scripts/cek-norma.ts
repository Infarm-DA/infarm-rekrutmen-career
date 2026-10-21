import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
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
} from '../src/lib/norma';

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
 *   - alasan wajib.
 */

let gagal = 0;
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

if (gagal > 0) {
  console.log(`\n${gagal} pemeriksaan GAGAL.`);
  process.exit(1);
}
console.log('\nSemua pemeriksaan lolos.');
