/**
 * Menguji engine Kraepelin bentuk kotak dengan contoh yang dihitung tangan.
 *
 *   npm run verify:kraepelin-grid
 *
 * Tanpa database dan tanpa .env — engine-nya fungsi murni, jadi bisa diuji
 * langsung. Ini pengganti unit test di repo yang belum punya test runner.
 *
 * Dua contoh pertama berasal dari lembar soal ASLI yang dikirim HRD beserta
 * jawaban resminya. Keduanya dipasang lebih dulu dengan sengaja: kalau engine
 * salah membaca aturannya, di sinilah ketahuan, bukan di kasus buatan sendiri.
 */

import { scoreKraepelinGrid } from '../src/lib/scoring/kraepelin-grid';
import type { ScoringInput } from '../src/lib/scoring/types';

let lolos = 0;
let gagal = 0;

function cek(nama: string, benar: boolean, keterangan = '') {
  if (benar) {
    lolos++;
    console.log(`  ok   ${nama}`);
  } else {
    gagal++;
    console.log(`  GAGAL ${nama}${keterangan ? ` -> ${keterangan}` : ''}`);
  }
}

function sama(nama: string, dapat: unknown, harusnya: unknown) {
  cek(nama, dapat === harusnya, `dapat ${JSON.stringify(dapat)}, harusnya ${JSON.stringify(harusnya)}`);
}

/**
 * Membangun kotak dari notasi ringkas, sama seperti berkas datanya:
 *   "4 9_ 7 7 3 / 7 3 4^ 8 2 / ..."
 * Baris dipisah "/", sel dipisah spasi, `_` garis bawah, `^` garis atas.
 */
function kotakDari(teks: string) {
  const kotak: number[][] = [];
  const tanda: string[][] = [];
  for (const baris of teks.split('/')) {
    const angkaBaris: number[] = [];
    const tandaBaris: string[] = [];
    for (const sel of baris.trim().split(/\s+/)) {
      const m = /^(\d)([_^])?$/.exec(sel);
      if (!m) throw new Error(`Sel tidak dikenali: "${sel}"`);
      angkaBaris.push(Number(m[1]));
      tandaBaris.push(m[2] === '_' ? 'B' : m[2] === '^' ? 'A' : '.');
    }
    kotak.push(angkaBaris);
    tanda.push(tandaBaris);
  }
  return { kotak, tanda };
}

type Jawaban = number | 'PINDAH' | null | 'RUSAK';

function jalankan(soalTeks: string[], jawaban: Jawaban[]): ReturnType<typeof scoreKraepelinGrid> {
  const items = soalTeks.map((t, i) => ({
    id: `item-${i + 1}`,
    itemNumber: i + 1,
    payload: kotakDari(t),
    options: [],
  }));

  const responses: ScoringInput['responses'] = [];
  jawaban.forEach((j, i) => {
    if (j === null) return;
    responses.push({
      testItemId: `item-${i + 1}`,
      itemNumber: i + 1,
      answer:
        j === 'PINDAH'
          ? { pindah: true }
          : j === 'RUSAK'
            ? { entahApa: 'ini bukan jawaban' }
            : { angka: j },
      isLate: false,
    });
  });

  return scoreKraepelinGrid({
    items,
    responses,
    config: null,
    norm: null,
    profileRules: null,
    dimensionRefs: null,
    profiles: null,
  });
}

function skor(hasil: ReturnType<typeof scoreKraepelinGrid>, dimensi: string): number | undefined {
  return hasil.finalScores.find((s) => s.dimension === dimensi)?.rawScore;
}

// ---------------------------------------------------------------------------
console.log('\nContoh resmi dari HRD');
// ---------------------------------------------------------------------------
{
  // Contoh soal nomor 1 pada lembar HRD. Jawaban resminya: 4 (9 + 5 = 14).
  const soal1 = '4 9_ 7 7 3 / 7 3 4^ 8 2 / 3^ 5_ 7 5 9^ / 5 2^ 1 2 7 / 5 3 1^ 4 2';
  // SOAL 11 pada form HRD. Jawaban resminya juga 4 (9 + 5 = 14).
  const soal11 = '6 5 9 2 4 / 8 3 7^ 2^ 3 / 9_ 7^ 6 5 1 / 8 4 5 5_ 4 / 8 6 1^ 5 9';

  const benarSemua = jalankan([soal1, soal11], [4, 4]);
  sama('contoh 1 & soal 11 dijawab 4 -> dua-duanya benar', skor(benarSemua, 'BENAR'), 2);
  sama('  tidak ada yang salah', skor(benarSemua, 'SALAH'), 0);
  sama('  ketelitian 100%', skor(benarSemua, 'AKURASI'), 100);

  const salahSemua = jalankan([soal1, soal11], [6, 6]);
  sama('kalau dijawab 6 -> dua-duanya salah', skor(salahSemua, 'SALAH'), 2);

  // Kalau engine keliru menjumlahkan angka bergaris ATAS, contoh 1 akan
  // menghasilkan angka lain. Diuji terpisah supaya kekeliruan itu ketahuan.
  const pengecoh = jalankan([soal1], [4]);
  const langkah = pengecoh.calculationSteps[1];
  cek(
    'angka bergaris atas tidak ikut dijumlahkan',
    JSON.stringify(langkah.input).includes('"suku":[9,5]'),
    JSON.stringify(langkah.input),
  );
}

// ---------------------------------------------------------------------------
console.log('\nAritmetika dasar');
// ---------------------------------------------------------------------------
{
  // 3 + 4 = 7, satu angka -> jawabannya 7 apa adanya.
  const satuAngka = jalankan(['3_ 4_ 1 / 2 5 6 / 7 8 9'], [7]);
  sama('3 + 4 = 7 -> jawaban 7', skor(satuAngka, 'BENAR'), 1);

  // 5 + 5 = 10 -> angka terakhirnya 0, dan 0 memang pilihan yang sah.
  const nol = jalankan(['5_ 5_ 1 / 2 3 4 / 6 7 8'], [0]);
  sama('5 + 5 = 10 -> jawaban 0', skor(nol, 'BENAR'), 1);
  const nolSalah = jalankan(['5_ 5_ 1 / 2 3 4 / 6 7 8'], [10 % 9]);
  sama('  1 bukan jawaban 5 + 5', skor(nolSalah, 'SALAH'), 1);

  // 9 + 9 = 18 -> 8.
  const delapan = jalankan(['9_ 9_ 1 / 2 3 4 / 5 6 7'], [8]);
  sama('9 + 9 = 18 -> jawaban 8', skor(delapan, 'BENAR'), 1);
}

// ---------------------------------------------------------------------------
console.log('\nPenanda PINDAH');
// ---------------------------------------------------------------------------
{
  const s = (a: number, b: number) => `${a}_ ${b}_ 1 / 2 3 4 / 5 6 7`;
  const soal = [s(1, 2), s(2, 3), s(3, 4), s(4, 5), s(5, 6), s(6, 7)];
  //           kunci: 3      5       7       9       1(11)   3(13)

  // Soal 3 dan 5 dipakai sebagai penanda; sisanya dijawab benar.
  const hasil = jalankan(soal, [3, 5, 'PINDAH', 9, 'PINDAH', 3]);

  // Dijawab angka: soal 1, 2, 4, 6 -> empat, semuanya benar.
  // Soal 3 dan 5 penanda, jadi 6 soal menghasilkan 4 yang dinilai.
  sama('penanda tidak dihitung benar', skor(hasil, 'BENAR'), 4);
  sama('penanda tidak dihitung salah', skor(hasil, 'SALAH'), 0);
  sama('yang dikerjakan hanya yang dijawab angka', skor(hasil, 'DIKERJAKAN'), 4);
  sama('ketelitian tetap 100%', skor(hasil, 'AKURASI'), 100);

  const segmen = hasil.summary.segmen as Array<{ nomor: number; benar: number; dariSoal: number }>;
  sama('dua penanda menghasilkan tiga bagian', segmen.length, 3);
  sama('  bagian 1 berisi 2 jawaban benar', segmen[0].benar, 2);
  sama('  bagian 2 mulai dari soal 4', segmen[1].dariSoal, 4);
  sama('  bagian 2 berisi 1 jawaban benar', segmen[1].benar, 1);
  sama('  bagian 3 berisi 1 jawaban benar', segmen[2].benar, 1);
  sama('jumlah aba-aba tercatat', hasil.summary.jumlahPindah, 2);

  sama('SEGMEN_PUNCAK = 2', skor(hasil, 'SEGMEN_PUNCAK'), 2);
  sama('SEGMEN_TERENDAH = 1', skor(hasil, 'SEGMEN_TERENDAH'), 1);
  sama('SEGMEN_RENTANG = 1', skor(hasil, 'SEGMEN_RENTANG'), 1);
}

{
  // Penanda tepat di soal terakhir tidak boleh melahirkan bagian kosong —
  // grafiknya akan terjun di ujung padahal tidak terjadi apa pun.
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const hasil = jalankan([s, s, s], [3, 'PINDAH', 3]);
  const segmen = hasil.summary.segmen as unknown[];
  sama('penanda di tengah -> dua bagian berisi', segmen.length, 2);

  const diUjung = jalankan([s, s, s], [3, 3, 'PINDAH']);
  const segmenUjung = diUjung.summary.segmen as unknown[];
  sama('penanda di soal terakhir -> tidak ada bagian kosong', segmenUjung.length, 1);
}

{
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const hasil = jalankan([s, s, s], [3, 3, 3]);
  cek(
    'tanpa penanda sama sekali -> ada peringatan grafik tidak bisa dibuat',
    hasil.warnings.some((w) => w.includes('tidak pernah menekan tombol PINDAH')),
    hasil.warnings.join(' | '),
  );
  cek(
    '  dan tidak ada skor per bagian',
    skor(hasil, 'SEGMEN_PUNCAK') === undefined,
    String(skor(hasil, 'SEGMEN_PUNCAK')),
  );
}

// ---------------------------------------------------------------------------
console.log('\nData yang tidak beres');
// ---------------------------------------------------------------------------
{
  // Satu angka bergaris bawah = soal tidak punya jawaban benar.
  const hasil = jalankan(['1_ 2 3 / 4 5 6 / 7 8 9', '1_ 2_ 3 / 4 5 6 / 7 8 9'], [3, 3]);
  sama('soal rusak dikeluarkan, bukan dianggap salah', skor(hasil, 'SALAH'), 0);
  sama('  yang dinilai hanya soal yang sah', skor(hasil, 'DIKERJAKAN'), 1);
  sama('  ketelitian dihitung dari yang sah saja', skor(hasil, 'AKURASI'), 100);
  cek(
    '  ada peringatan soal tidak bisa dinilai',
    hasil.warnings.some((w) => w.includes('tidak bisa dinilai')),
    hasil.warnings.join(' | '),
  );
}

{
  // Tiga angka bergaris bawah juga tidak sah — jangan diam-diam ambil dua.
  const hasil = jalankan(['1_ 2_ 3_ / 4 5 6 / 7 8 9'], [3]);
  sama('tiga garis bawah -> tidak dinilai', skor(hasil, 'DIKERJAKAN'), 0);
}

{
  const hasil = jalankan(['1_ 2_ 3 / 4 5 6 / 7 8 9'], ['RUSAK']);
  sama('jawaban berbentuk aneh tidak dianggap salah', skor(hasil, 'SALAH'), 0);
  sama('  dan tidak dianggap benar', skor(hasil, 'BENAR'), 0);
}

// ---------------------------------------------------------------------------
console.log('\nBerhenti di tengah & tidak menjawab');
// ---------------------------------------------------------------------------
{
  const s = '1_ 2_ 1 / 2 3 4 / 5 6 7';
  const hasil = jalankan([s, s, s, s, s], [3, 3, null, null, null]);
  sama('soal yang tidak dibuka tidak dihitung salah', skor(hasil, 'SALAH'), 0);
  sama('  hanya yang dijawab yang dihitung', skor(hasil, 'DIKERJAKAN'), 2);
  sama('  tercatat berhenti di soal 2', hasil.summary.soalTerakhir, 2);
  sama('  tercatat 3 soal belum dibuka', hasil.summary.belumDijawab, 3);
  cek(
    '  ada peringatan berhenti di tengah',
    hasil.warnings.some((w) => w.includes('berhenti di soal 2')),
    hasil.warnings.join(' | '),
  );
}

{
  const hasil = jalankan(['1_ 2_ 1 / 2 3 4 / 5 6 7'], [null]);
  sama('tidak menjawab sama sekali -> dikerjakan 0', skor(hasil, 'DIKERJAKAN'), 0);
  sama('  ketelitian 0, bukan pembagian nol', skor(hasil, 'AKURASI'), 0);
}

// ---------------------------------------------------------------------------
console.log('\nKetelitian & peringatan wajib');
// ---------------------------------------------------------------------------
{
  const s = (a: number, b: number) => `${a}_ ${b}_ 1 / 2 3 4 / 5 6 7`;
  // 3 benar dari 4 -> 75%.
  const hasil = jalankan([s(1, 2), s(2, 3), s(3, 4), s(4, 5)], [3, 5, 7, 0]);
  sama('3 benar dari 4 -> 75%', skor(hasil, 'AKURASI'), 75);

  // 2 dari 3 -> 66,7% (satu angka di belakang koma, bukan dibulatkan ke 67).
  const tigaan = jalankan([s(1, 2), s(2, 3), s(3, 4)], [3, 5, 0]);
  sama('2 benar dari 3 -> 66.7%', skor(tigaan, 'AKURASI'), 66.7);
}

{
  const hasil = jalankan(['1_ 2_ 1 / 2 3 4 / 5 6 7'], [3]);
  cek(
    'selalu memperingatkan ini BUKAN panker/tianker/janker/hanker',
    hasil.warnings.some((w) => w.includes('panker')),
    hasil.warnings.join(' | '),
  );
  cek(
    'tanpa norma -> menjelaskan kenapa kategori dikosongkan',
    hasil.warnings.some((w) => w.includes('tulis tangan')),
    hasil.warnings.join(' | '),
  );
  cek(
    'kategori benar-benar kosong',
    hasil.finalScores.every((s) => s.category === null && s.categoryLabel === null),
  );
  sama('langkah audit trail lengkap', hasil.calculationSteps.length, 3);
  cek(
    'audit trail memuat rumusnya',
    hasil.calculationSteps[0].formula === 'jawaban = (garisBawah1 + garisBawah2) mod 10',
    hasil.calculationSteps[0].formula,
  );
  sama('rincian per soal ikut tercatat', hasil.contributions.length, 1);
  cek(
    '  beserta cara menghitungnya',
    hasil.contributions[0].statementSnapshot === '1 + 2 = 3 -> 3; dijawab 3',
    hasil.contributions[0].statementSnapshot ?? '',
  );
}

// ---------------------------------------------------------------------------
console.log(`\n${lolos} lolos, ${gagal} gagal.\n`);
if (gagal > 0) process.exit(1);
