import { awalHariWib } from './kalender';
import { akhirHariWib } from './sesi-buka';
import { JUMLAH_SOAL_CFIT } from './cfit';

/**
 * Norma berversi — SATU pembaca berkas, SATU pemeriksa, SATU penyusun baris
 * `norm_bands` (Tahap H5, keputusan bagian 9a). MURNI: tanpa database, tanpa
 * env, tanpa `node:*` — dipakai keempat importer di `prisma/`, layar
 * Psikotes → Norma (di browser), route-nya, dan `npm run cek:norma`.
 *
 * Sebelum ini aturan pemeriksaannya tinggal di dalam tiap importer. Begitu
 * norma juga bisa diubah dari layar, dua salinan aturan berarti dua aturan:
 * yang ditolak importer lolos lewat layar, atau sebaliknya, dan selisihnya
 * tidak memunculkan error — hanya skor kandidat yang salah.
 *
 * Isinya DIPINDAH dari importer, tidak ditulis ulang: bentuk berkas, cara
 * membaca tiap kolom, pemeriksaan lubang & tumpang tindih angka per angka,
 * batas CFIT di ujung, dan monoton DISC. Baris `norm_bands` yang disusun di
 * sini wajib sama persis dengan yang dulu ditulis importer — hasil kandidat
 * dihitung dari sana.
 *
 * Yang TIDAK pernah dilakukan modul ini: mengisi sel kosong. Sel DISC yang
 * kosong tetap tanpa baris (dilaporkan sebagai peringatan); angka hasil
 * interpolasi adalah angka karangan.
 */

// ============================================================
// Spesifikasi per tes
// ============================================================

export const KODE_NORMA = ['PAPI', 'DISC', 'KRAEPELIN', 'CFIT'] as const;
export type KodeNorma = (typeof KODE_NORMA)[number];

export function kodeNormaDariSlug(slug: string): KodeNorma | null {
  const k = slug.toUpperCase();
  return (KODE_NORMA as readonly string[]).includes(k) ? (k as KodeNorma) : null;
}

export function slugNorma(kode: KodeNorma): string {
  return kode.toLowerCase();
}

export type BerkasNorma = { id: string; path: string };

type Spek = {
  kode: KodeNorma;
  /** Kode `norm_tables.code` — sama dengan yang dulu ditulis importer. */
  kodeTabel: string;
  namaTabel: string;
  bentuk: 'RENTANG' | 'KISI';
  berkas: BerkasNorma[];
};

export const SPEK_NORMA: Record<KodeNorma, Spek> = {
  PAPI: {
    kode: 'PAPI',
    kodeTabel: 'PAPI_KATEGORI',
    namaTabel: 'Kategori PAPI Kostick',
    bentuk: 'RENTANG',
    berkas: [{ id: 'UTAMA', path: 'prisma/data/papi-norms.csv' }],
  },
  DISC: {
    kode: 'DISC',
    kodeTabel: 'DISC-CONV',
    namaTabel: 'Konversi tally DISC ke skor standar',
    bentuk: 'KISI',
    berkas: [
      { id: 'LINE12', path: 'prisma/data/disc-norms-conversion.csv' },
      { id: 'LINE3', path: 'prisma/data/disc-norms-line3.csv' },
    ],
  },
  KRAEPELIN: {
    kode: 'KRAEPELIN',
    kodeTabel: 'KRAEPELIN_KOTAK_SKALA',
    namaTabel: 'Skala Kecepatan & Ketelitian Kraepelin (bentuk kotak)',
    bentuk: 'RENTANG',
    berkas: [{ id: 'UTAMA', path: 'prisma/data/kraepelin-norma.csv' }],
  },
  CFIT: {
    kode: 'CFIT',
    kodeTabel: 'CFIT_IQ',
    namaTabel: 'Konversi jumlah benar CFIT ke IQ',
    bentuk: 'RENTANG',
    berkas: [{ id: 'UTAMA', path: 'prisma/data/cfit-norma.csv' }],
  },
};

/**
 * Definisi test mana yang memakai norma ini. Kraepelin & CFIT dicari lewat
 * METODE scoring (aturan importer sejak awal); bank soal contoh CFIT tidak
 * pernah punya norma — ia tidak dinilai.
 */
export function kodeNormaUntukDef(def: { code: string; scoringMethod: string }): KodeNorma | null {
  if (def.code === 'PAPI') return 'PAPI';
  if (def.code === 'DISC') return 'DISC';
  if (def.scoringMethod === 'KRAEPELIN_GRID_ACCURACY') return 'KRAEPELIN';
  if (def.scoringMethod === 'CFIT_IQ' && def.code === 'CFIT') return 'CFIT';
  return null;
}

/** Asal sebuah versi — `norm_tables.asal`. */
export const ASAL_NORMA = ['BERKAS_REPO', 'UNGGAH', 'UBAH_SEL'] as const;
export type AsalNorma = (typeof ASAL_NORMA)[number];

export function sebutanAsal(asal: string | null): string {
  if (asal === 'BERKAS_REPO') return 'Import berkas repo (terminal)';
  if (asal === 'UNGGAH') return 'Unggah berkas di layar';
  if (asal === 'UBAH_SEL') return 'Ubah sel di layar';
  return 'Import sebelum Tahap H5';
}

/**
 * Alasan WAJIB untuk setiap versi baru — layar, route, DAN importer terminal.
 * Pertanyaan "kenapa norma ini diganti" datang berbulan-bulan kemudian, saat
 * skor dua kandidat berbeda padahal jawabannya mirip.
 */
export const ALASAN_MIN = 10;
export function periksaAlasan(alasan: string | null | undefined): string | null {
  const t = (alasan ?? '').trim();
  if (t.length < ALASAN_MIN) return `Alasan perubahan wajib diisi, minimal ${ALASAN_MIN} huruf.`;
  if (t.length > 1000) return 'Alasan terlalu panjang (maksimal 1.000 huruf).';
  return null;
}

export function namaBerkas(b: BerkasNorma): string {
  return b.path.split('/').pop() ?? b.path;
}

export const FAKTOR_PAPI = [
  'A', 'N', 'G',
  'C', 'D', 'R',
  'T', 'V',
  'W', 'F',
  'L', 'P', 'I',
  'S', 'B', 'O', 'X',
  'E', 'K', 'Z',
] as const;
const PAPI_MIN = 0;
const PAPI_MAX = 9;

export const DIMENSI_KRAEPELIN = ['KECEPATAN', 'KETELITIAN'] as const;
const KRAEPELIN_SKOR_MIN = 1;
const KRAEPELIN_SKOR_MAX = 7;
/**
 * Batas atasnya sengaja jauh di atas jumlah soal: kandidat yang menghabiskan
 * soal sebelum waktunya bisa punya jawaban benar lebih dari 99, dan angka itu
 * tetap harus punya skor.
 */
const KRAEPELIN_NILAI_MIN = 0;
const KRAEPELIN_NILAI_MAX = 999;

/** Penjaga salah kolom, bukan aturan psikometri. */
const CFIT_IQ_MIN = 40;
const CFIT_IQ_MAX = 200;
export const ARAH_CFIT = ['TEPAT', 'DI_BAWAH', 'DI_ATAS'] as const;
export type ArahCfit = (typeof ARAH_CFIT)[number];

export const DIMENSI_DISC = ['D', 'I', 'S', 'C'] as const;
const DISC_TERBUKA_BAWAH = -99;
const DISC_TERBUKA_ATAS = 99;

// ============================================================
// Bentuk isi
// ============================================================

/**
 * Satu baris rentang (PAPI, Kraepelin, CFIT). Bidang yang tidak dipakai tes
 * itu dibiarkan `null`. `asal` hanya untuk pesan ("baris 23"), tidak disimpan.
 */
export type BarisRentang = {
  dimensi: string;
  min: number;
  max: number;
  /** Kraepelin: skor 1..7. CFIT: angka IQ (pada baris batas: angka batasnya). */
  skor: number | null;
  /** CFIT saja; selainnya `TEPAT`. Teks apa adanya — yang tidak dikenal ditolak pemeriksa. */
  arah: string;
  /** PAPI saja. */
  deskripsi: string | null;
  asal?: string;
};

export type KolomKisi = { kepala: string; scoreSet: string; dimensi: string; arah: 'naik' | 'turun' };

export type TabelKisi = {
  id: 'LINE12' | 'LINE3';
  kunciNama: string;
  kolom: KolomKisi[];
  kunci: number[];
  /** `sel[i][j]` = nilai pada kunci ke-i, kolom ke-j. `null` = sel kosong. */
  sel: (number | null)[][];
};

export type IsiNorma =
  | { bentuk: 'RENTANG'; baris: BarisRentang[] }
  | { bentuk: 'KISI'; tabel: TabelKisi[] };

/** Bentuk `norm_bands` tanpa id — persis yang ditulis ke database. */
export type BandNorma = {
  dimension: string;
  scoreSet: string;
  bandType: 'SCALE_CONVERSION' | 'CATEGORY';
  basis: 'RAW';
  rawMin: number;
  rawMax: number;
  normedScore: number | null;
  label: string | null;
  category: null;
  description: string | null;
  sortOrder: number;
};

/** Bentuk yang dibaca kembali dari database (kolom lain diabaikan). */
export type BandTersimpan = {
  dimension: string | null;
  scoreSet: string | null;
  rawMin: number;
  rawMax: number;
  normedScore: number | null;
  label: string | null;
  description: string | null;
};

function kolomLine12(): KolomKisi[] {
  return [
    ...DIMENSI_DISC.map((d) => ({ kepala: `graph1_${d}`, scoreSet: 'GRAPH_I', dimensi: d, arah: 'naik' as const })),
    ...DIMENSI_DISC.map((d) => ({ kepala: `graph2_${d}`, scoreSet: 'GRAPH_II', dimensi: d, arah: 'turun' as const })),
  ];
}

function kolomLine3(): KolomKisi[] {
  return DIMENSI_DISC.map((d) => ({ kepala: d.toLowerCase(), scoreSet: 'GRAPH_III', dimensi: d, arah: 'naik' as const }));
}

function tabelKosong(id: 'LINE12' | 'LINE3'): TabelKisi {
  return id === 'LINE12'
    ? { id, kunciNama: 'raw_tally', kolom: kolomLine12(), kunci: [], sel: [] }
    : { id, kunciNama: 'selisih', kolom: kolomLine3(), kunci: [], sel: [] };
}

// ============================================================
// Membaca berkas
// ============================================================

export type HasilBaca = { isi: IsiNorma | null; masalah: string[] };

/**
 * Membaca berkas berformat SAMA dengan `prisma/data/`. `teks` dikunci menurut
 * `BerkasNorma.id`. Untuk DISC boleh salah satu saja: tabel yang tidak
 * diunggah disalin dari `cadangan` (versi yang berlaku).
 *
 * Yang dilaporkan di sini hanya bentuk berkas (kepala, jumlah kolom). Isi
 * angkanya diperiksa `periksaNorma()` — pemeriksa yang sama dengan layar ubah sel.
 */
export function bacaBerkasNorma(
  kode: KodeNorma,
  teks: Record<string, string | undefined>,
  cadangan?: IsiNorma | null,
): HasilBaca {
  if (kode === 'DISC') return bacaDisc(teks, cadangan ?? null);
  const isi = teks.UTAMA;
  if (isi === undefined) return { isi: null, masalah: ['Berkas belum dipilih.'] };
  const bersih = isi.replace(/^﻿/, '');
  if (kode === 'PAPI') return bacaPapi(bersih);
  if (kode === 'KRAEPELIN') return bacaKraepelin(bersih);
  return bacaCfit(bersih);
}

function bacaKraepelin(teks: string): HasilBaca {
  const baris: BarisRentang[] = [];
  const masalah: string[] = [];
  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomor = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#')) return;
    if (nomor === 1 && isi.startsWith('dimensi')) return;
    const kolom = isi.split(',').map((k) => k.trim());
    if (kolom.length !== 4) {
      masalah.push(`Baris ${nomor}: harus 4 kolom (dimensi,nilai_min,nilai_max,skor).`);
      return;
    }
    const [dimensi, minTeks, maxTeks, skorTeks] = kolom;
    baris.push({
      dimensi,
      min: Number(minTeks),
      max: Number(maxTeks),
      skor: Number(skorTeks),
      arah: 'TEPAT',
      deskripsi: null,
      asal: `Baris ${nomor}`,
    });
  });
  return { isi: { bentuk: 'RENTANG', baris }, masalah };
}

function bacaCfit(teks: string): HasilBaca {
  const baris: BarisRentang[] = [];
  const masalah: string[] = [];
  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomor = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#')) return;
    if (isi.startsWith('benar_min')) return;
    const kolom = isi.split(',').map((k) => k.trim());
    if (kolom.length !== 4) {
      masalah.push(`Baris ${nomor}: harus 4 kolom (benar_min,benar_max,iq,arah), ada ${kolom.length}.`);
      return;
    }
    const [minTeks, maxTeks, iqTeks, arahTeks] = kolom;
    baris.push({
      dimensi: 'IQ',
      min: Number(minTeks),
      max: Number(maxTeks),
      skor: Number(iqTeks),
      arah: arahTeks.toUpperCase(),
      deskripsi: null,
      asal: `Baris ${nomor}`,
    });
  });
  return { isi: { bentuk: 'RENTANG', baris }, masalah };
}

const KEPALA_PAPI = ['faktor', 'skor_min', 'skor_max', 'deskripsi'];

function bacaPapi(teks: string): HasilBaca {
  const baris: BarisRentang[] = [];
  const masalah: string[] = [];
  let kepala = false;
  for (const [i, line] of teks.split(/\r?\n/).entries()) {
    const nomor = i + 1;
    const trimmed = line.trim();
    // Baris komentar (#) sengaja diizinkan supaya catatan untuk psikolog bisa
    // hidup berdampingan dengan datanya di satu berkas.
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const sel = pecahCsv(line);
    if (!kepala) {
      kepala = true;
      const cols = sel.map((c) => c.toLowerCase());
      if (cols.length !== KEPALA_PAPI.length || KEPALA_PAPI.some((c, j) => cols[j] !== c)) {
        masalah.push(`Kepala berkas harus "${KEPALA_PAPI.join(',')}", ditemukan "${cols.join(',')}".`);
        return { isi: null, masalah };
      }
      continue;
    }
    if (sel.length !== KEPALA_PAPI.length) {
      masalah.push(
        `Baris ${nomor}: ada ${sel.length} kolom, seharusnya ${KEPALA_PAPI.length}. ` +
          'Bungkus teks yang memuat koma dengan tanda kutip.',
      );
      continue;
    }
    const [faktor, minRaw, maxRaw, deskripsi] = sel;
    baris.push({
      dimensi: faktor.toUpperCase(),
      min: Number(minRaw),
      max: Number(maxRaw),
      skor: null,
      arah: 'TEPAT',
      deskripsi: deskripsi || null,
      asal: `Baris ${nomor}`,
    });
  }
  if (!kepala) masalah.push('Berkas kosong.');
  return { isi: { bentuk: 'RENTANG', baris }, masalah };
}

/** Pembagi CSV yang menghormati tanda kutip dan "" sebagai kutip di dalam teks. */
export function pecahCsv(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

function bacaDisc(teks: Record<string, string | undefined>, cadangan: IsiNorma | null): HasilBaca {
  const masalah: string[] = [];
  const tabel: TabelKisi[] = [];
  for (const b of SPEK_NORMA.DISC.berkas) {
    const id = b.id as 'LINE12' | 'LINE3';
    const isi = teks[id];
    if (isi === undefined) {
      const lama = cadangan?.bentuk === 'KISI' ? cadangan.tabel.find((t) => t.id === id) : undefined;
      if (lama) tabel.push(lama);
      else masalah.push(`${namaBerkas(b)} belum dipilih.`);
      continue;
    }
    const hasil = bacaTabelDisc(id, isi.replace(/^﻿/, ''), namaBerkas(b));
    masalah.push(...hasil.masalah);
    if (hasil.tabel) tabel.push(hasil.tabel);
  }
  if (tabel.length !== SPEK_NORMA.DISC.berkas.length) return { isi: null, masalah };
  return { isi: { bentuk: 'KISI', tabel }, masalah };
}

function bacaTabelDisc(
  id: 'LINE12' | 'LINE3',
  teks: string,
  nama: string,
): { tabel: TabelKisi | null; masalah: string[] } {
  const t = tabelKosong(id);
  const masalah: string[] = [];
  const lines = teks.split(/\r?\n/).filter((l) => l.trim() !== '');
  const header = lines.shift();
  if (!header) return { tabel: null, masalah: [`${nama}: berkas kosong.`] };

  // Tanpa membedakan besar-kecil huruf: Excel kerap mengubahnya saat menyimpan CSV.
  const cols = header.split(',').map((c) => c.trim().toLowerCase());
  const expected = [t.kunciNama, ...t.kolom.map((k) => k.kepala)].map((c) => c.toLowerCase());
  if (cols.length !== expected.length || expected.some((c, i) => cols[i] !== c)) {
    return {
      tabel: null,
      masalah: [`${nama}: kepala berkas harus "${expected.join(',')}", ditemukan "${cols.join(',')}".`],
    };
  }

  lines.forEach((line, i) => {
    const nomor = i + 2;
    const cells = line.split(',').map((c) => c.trim());
    if (cells.length !== t.kolom.length + 1) {
      masalah.push(`${nama} baris ${nomor}: jumlah kolom tidak sesuai kepala berkas.`);
      return;
    }
    t.kunci.push(angkaSel(cells[0]) ?? Number.NaN);
    t.sel.push(cells.slice(1).map((c) => angkaSel(c)));
  });
  return { tabel: t, masalah };
}

/** Sel kosong = `null`; yang bukan angka = `NaN` (ditolak pemeriksa). */
function angkaSel(cell: string): number | null {
  if (cell === '') return null;
  const n = Number(cell.replace(',', '.'));
  return Number.isFinite(n) ? n : Number.NaN;
}

// ============================================================
// Pemeriksa
// ============================================================

export type HasilPeriksa = { masalah: string[]; peringatan: string[] };

/**
 * SATU-SATUNYA pemeriksa norma: importer, layar, dan route. `masalah` =
 * tidak boleh disimpan; `peringatan` = boleh, tapi dikatakan.
 */
export function periksaNorma(kode: KodeNorma, isi: IsiNorma): HasilPeriksa {
  if (kode === 'DISC') {
    if (isi.bentuk !== 'KISI') return { masalah: ['Bentuk isi tidak sesuai tes DISC.'], peringatan: [] };
    return periksaDisc(isi.tabel);
  }
  if (isi.bentuk !== 'RENTANG') return { masalah: ['Bentuk isi tidak sesuai tes ini.'], peringatan: [] };
  if (kode === 'PAPI') return periksaPapi(isi.baris);
  if (kode === 'KRAEPELIN') return periksaKraepelin(isi.baris);
  return periksaCfit(isi.baris);
}

function sebut(b: BarisRentang, i: number): string {
  return b.asal ?? `${b.dimensi} baris ${i + 1}`;
}

function bulat(...n: (number | null)[]): boolean {
  return n.every((x) => x !== null && Number.isInteger(x));
}

/**
 * Diperiksa ANGKA PER ANGKA, bukan dengan membandingkan ujung rentangnya —
 * cara itu meloloskan rentang yang saling menelan.
 */
function cakupan(baris: BarisRentang[], dari: number, sampai: number): { lubang: number[]; tumpuk: number[] } {
  const lubang: number[] = [];
  const tumpuk: number[] = [];
  for (let n = dari; n <= sampai; n++) {
    const cocok = baris.filter((b) => n >= b.min && n <= b.max).length;
    if (cocok === 0) lubang.push(n);
    else if (cocok > 1) tumpuk.push(n);
  }
  return { lubang, tumpuk };
}

function periksaKraepelin(semua: BarisRentang[]): HasilPeriksa {
  const masalah: string[] = [];
  const sah: BarisRentang[] = [];
  semua.forEach((b, i) => {
    const s = sebut(b, i);
    if (!(DIMENSI_KRAEPELIN as readonly string[]).includes(b.dimensi)) {
      masalah.push(`${s}: dimensi "${b.dimensi}" tidak dikenali. Pakai ${DIMENSI_KRAEPELIN.join(' atau ')}.`);
      return;
    }
    if (!bulat(b.min, b.max, b.skor)) {
      masalah.push(`${s}: nilai_min, nilai_max, dan skor harus bilangan bulat.`);
      return;
    }
    if (b.min > b.max) {
      masalah.push(`${s}: nilai_min (${b.min}) lebih besar daripada nilai_max (${b.max}).`);
      return;
    }
    const skor = b.skor as number;
    if (skor < KRAEPELIN_SKOR_MIN || skor > KRAEPELIN_SKOR_MAX) {
      masalah.push(`${s}: skor ${skor} di luar ${KRAEPELIN_SKOR_MIN}..${KRAEPELIN_SKOR_MAX}.`);
      return;
    }
    sah.push(b);
  });

  for (const dimensi of DIMENSI_KRAEPELIN) {
    const milik = sah.filter((b) => b.dimensi === dimensi);
    if (milik.length === 0) {
      if (!semua.some((b) => b.dimensi === dimensi)) masalah.push(`Dimensi ${dimensi} tidak punya satu baris pun.`);
      continue;
    }
    const { lubang, tumpuk } = cakupan(milik, KRAEPELIN_NILAI_MIN, KRAEPELIN_NILAI_MAX);
    if (lubang.length > 0) {
      masalah.push(
        `Dimensi ${dimensi}: nilai ${ringkasAngka(lubang)} tidak masuk baris mana pun. ` +
          'Kandidat dengan nilai itu tidak akan punya skor.',
      );
    }
    if (tumpuk.length > 0) {
      masalah.push(
        `Dimensi ${dimensi}: nilai ${ringkasAngka(tumpuk)} masuk lebih dari satu baris. ` +
          'Skornya jadi bergantung urutan baris, bukan isinya.',
      );
    }
  }
  return { masalah, peringatan: [] };
}

function periksaCfit(semua: BarisRentang[]): HasilPeriksa {
  const masalah: string[] = [];
  const sah: BarisRentang[] = [];
  semua.forEach((b, i) => {
    const s = sebut(b, i);
    if (!bulat(b.min, b.max, b.skor)) {
      masalah.push(`${s}: benar_min, benar_max, dan iq harus bilangan bulat.`);
      return;
    }
    if (!(ARAH_CFIT as readonly string[]).includes(b.arah)) {
      masalah.push(`${s}: arah "${b.arah}" tidak dikenali. Pakai ${ARAH_CFIT.join('/')}.`);
      return;
    }
    if (b.min > b.max) {
      masalah.push(`${s}: benar_min (${b.min}) lebih besar daripada benar_max (${b.max}).`);
      return;
    }
    if (b.min < 0 || b.max > JUMLAH_SOAL_CFIT) {
      masalah.push(
        `${s}: jumlah benar ${b.min}-${b.max} di luar 0..${JUMLAH_SOAL_CFIT}. ` +
          'Tidak ada kandidat yang bisa mencapainya, jadi barisnya tidak akan pernah terpakai.',
      );
      return;
    }
    const iq = b.skor as number;
    if (iq < CFIT_IQ_MIN || iq > CFIT_IQ_MAX) {
      masalah.push(`${s}: IQ ${iq} di luar ${CFIT_IQ_MIN}..${CFIT_IQ_MAX}.`);
      return;
    }
    sah.push(b);
  });

  if (sah.length === 0 && semua.length === 0) masalah.push('Tidak ada satu baris pun yang terbaca.');

  // Wajib tertutup rapat dari 0 sampai jumlah soal — setiap jumlah benar yang
  // mungkin punya jawabannya, walau dua di antaranya berupa batas.
  const { lubang, tumpuk } = cakupan(sah, 0, JUMLAH_SOAL_CFIT);
  if (tumpuk.length > 0) {
    masalah.push(
      `Jumlah benar ${ringkasAngka(tumpuk)} masuk lebih dari satu baris. IQ-nya jadi bergantung ` +
        'urutan baris, bukan isinya.',
    );
  }
  if (lubang.length > 0 && sah.length > 0) {
    masalah.push(
      `Jumlah benar ${ringkasAngka(lubang)} tidak masuk baris mana pun. Kandidat dengan jumlah ` +
        'benar itu tidak akan punya hasil sama sekali — bukan sekadar tanpa angka.',
    );
  }

  // Batas hanya boleh satu di tiap ujung, dan harus benar-benar di ujungnya:
  // DI_BAWAH yang nyempil di tengah menghapus angka IQ sekelompok kandidat.
  for (const arah of ['DI_BAWAH', 'DI_ATAS'] as const) {
    const milik = sah.filter((b) => b.arah === arah);
    if (milik.length > 1) {
      masalah.push(
        `Ada ${milik.length} baris berarah ${arah} (${milik.map((b) => sebut(b, sah.indexOf(b))).join(', ')}). ` +
          'Batas hanya boleh satu di tiap ujung.',
      );
    }
  }
  if (sah.length > 0) {
    const terendah = Math.min(...sah.map((b) => b.min));
    const tertinggi = Math.max(...sah.map((b) => b.max));
    const bawah = sah.find((b) => b.arah === 'DI_BAWAH');
    const atas = sah.find((b) => b.arah === 'DI_ATAS');
    if (bawah && bawah.min !== terendah) {
      masalah.push(
        `${sebut(bawah, sah.indexOf(bawah))}: berarah DI_BAWAH tapi bukan baris paling bawah ` +
          `(mulai ${bawah.min}, sedangkan yang terendah ${terendah}).`,
      );
    }
    if (atas && atas.max !== tertinggi) {
      masalah.push(
        `${sebut(atas, sah.indexOf(atas))}: berarah DI_ATAS tapi bukan baris paling atas ` +
          `(sampai ${atas.max}, sedangkan yang tertinggi ${tertinggi}).`,
      );
    }
  }
  return { masalah, peringatan: [] };
}

function periksaPapi(semua: BarisRentang[]): HasilPeriksa {
  const masalah: string[] = [];
  const peringatan: string[] = [];
  const sah: BarisRentang[] = [];
  semua.forEach((b, i) => {
    const s = sebut(b, i);
    if (!(FAKTOR_PAPI as readonly string[]).includes(b.dimensi)) {
      masalah.push(`${s}: faktor "${b.dimensi}" tidak dikenali.`);
      return;
    }
    if (!bulat(b.min, b.max)) {
      masalah.push(`${s}: skor_min/skor_max harus bilangan bulat.`);
      return;
    }
    if (b.min > b.max) {
      masalah.push(`${s}: skor_min (${b.min}) lebih besar dari skor_max (${b.max}).`);
      return;
    }
    if (b.min < PAPI_MIN || b.max > PAPI_MAX) {
      masalah.push(
        `Faktor ${b.dimensi} (${s}): rentang ${b.min}..${b.max} keluar dari skor yang mungkin ` +
          `(${PAPI_MIN}..${PAPI_MAX}).`,
      );
    }
    sah.push(b);
  });

  for (const faktor of FAKTOR_PAPI) {
    const milik = sah.filter((b) => b.dimensi === faktor);
    if (milik.length === 0) {
      if (!semua.some((b) => b.dimensi === faktor)) masalah.push(`Faktor ${faktor}: tidak ada satu pun baris rentang.`);
      continue;
    }
    const { lubang, tumpuk } = cakupan(milik, PAPI_MIN, PAPI_MAX);
    if (lubang.length > 0) masalah.push(`Faktor ${faktor}: skor ${ringkasAngka(lubang)} tidak masuk rentang mana pun.`);
    if (tumpuk.length > 0) masalah.push(`Faktor ${faktor}: skor ${ringkasAngka(tumpuk)} masuk lebih dari satu rentang.`);
  }

  const kosong = sah.filter((b) => !b.deskripsi);
  if (kosong.length > 0) {
    peringatan.push(
      `${kosong.length} rentang belum punya teks deskripsi (` +
        kosong.slice(0, 6).map((b) => `${b.dimensi} ${b.min}-${b.max}`).join(', ') +
        (kosong.length > 6 ? ', …' : '') +
        '). Kandidat yang skornya jatuh di sana tidak mendapat kalimat penjelasan.',
    );
  }
  return { masalah, peringatan };
}

function periksaDisc(tabel: TabelKisi[]): HasilPeriksa {
  const masalah: string[] = [];
  const peringatan: string[] = [];
  for (const t of tabel) {
    const nama = namaBerkas(SPEK_NORMA.DISC.berkas.find((b) => b.id === t.id)!);
    if (t.kunci.length === 0) {
      masalah.push(`${nama}: tidak ada satu baris pun.`);
      continue;
    }
    if (t.kunci.some((k) => !Number.isInteger(k))) {
      masalah.push(`${nama}: kolom ${t.kunciNama} harus bilangan bulat.`);
      continue;
    }
    for (let i = 1; i < t.kunci.length; i++) {
      if (t.kunci[i] !== t.kunci[i - 1] + 1) {
        masalah.push(`${nama}: baris kunci harus urut naik satu-satu — ${t.kunci[i - 1]} langsung ke ${t.kunci[i]}.`);
        break;
      }
    }
    t.kolom.forEach((k, j) => {
      const bukanAngka = t.kunci.filter((_, i) => Number.isNaN(t.sel[i]?.[j] ?? 0));
      if (bukanAngka.length > 0) {
        masalah.push(`${nama} kolom ${k.kepala}: sel pada ${t.kunciNama} ${bukanAngka.join(', ')} bukan angka.`);
        return;
      }
      // Tidak boleh berbalik arah — menangkap tanda minus hilang atau salah
      // ketik saat transkripsi. Sel kosong dilewati, dilaporkan terpisah.
      let prev: number | undefined;
      let prevKey: number | undefined;
      for (const [i, key] of t.kunci.entries()) {
        const cur = t.sel[i]?.[j];
        if (cur === null || cur === undefined) continue;
        if (prev !== undefined) {
          const salah = k.arah === 'naik' ? cur < prev : cur > prev;
          if (salah) {
            masalah.push(
              `${nama} kolom ${k.kepala}: tidak monoton antara ${prevKey} (${prev}) dan ${key} (${cur}). ` +
                `Kolom ini seharusnya ${k.arah}. Periksa tanda minus atau salah ketik.`,
            );
            break;
          }
        }
        prev = cur;
        prevKey = key;
      }
    });
    const kosong: string[] = [];
    t.kunci.forEach((key, i) =>
      t.kolom.forEach((k, j) => {
        if (t.sel[i]?.[j] === null || t.sel[i]?.[j] === undefined) kosong.push(`${k.kepala} pada ${key}`);
      }),
    );
    if (kosong.length > 0) {
      peringatan.push(
        `${nama}: ${kosong.length} sel kosong (${kosong.slice(0, 6).join(', ')}${kosong.length > 6 ? ', …' : ''}). ` +
          'Skor standar untuk nilai itu tampil kosong beserta peringatan — tidak diisi angka hasil interpolasi.',
      );
    }
  }
  return { masalah, peringatan };
}

/** Merapikan daftar angka jadi rentang: [1,2,3,7] -> "1-3, 7". */
export function ringkasAngka(angka: number[]): string {
  if (angka.length === 0) return '';
  const bagian: string[] = [];
  let mulai = angka[0];
  let akhir = angka[0];
  for (const n of angka.slice(1)) {
    if (n === akhir + 1) {
      akhir = n;
      continue;
    }
    bagian.push(mulai === akhir ? `${mulai}` : `${mulai}-${akhir}`);
    mulai = n;
    akhir = n;
  }
  bagian.push(mulai === akhir ? `${mulai}` : `${mulai}-${akhir}`);
  return bagian.slice(0, 10).join(', ') + (bagian.length > 10 ? ', …' : '');
}

// ============================================================
// Isi <-> baris norm_bands
// ============================================================

export function labelCfit(arah: string, iq: number): string {
  if (arah === 'DI_BAWAH') return `di bawah IQ ${iq}`;
  if (arah === 'DI_ATAS') return `di atas IQ ${iq}`;
  return `IQ ${iq}`;
}

/**
 * Baris `norm_bands` yang ditulis ke database — PERSIS bentuk importer lama.
 * Hanya untuk isi yang lolos `periksaNorma()`.
 */
export function keBand(kode: KodeNorma, isi: IsiNorma): BandNorma[] {
  const dasar = { scoreSet: 'MAIN', basis: 'RAW' as const, category: null };
  if (isi.bentuk === 'KISI') {
    const out: Omit<BandNorma, 'sortOrder'>[] = [];
    for (const t of isi.tabel) {
      const first = t.kunci[0];
      const last = t.kunci[t.kunci.length - 1];
      t.kunci.forEach((key, i) =>
        t.kolom.forEach((k, j) => {
          const v = t.sel[i]?.[j];
          if (v === null || v === undefined) return;
          out.push({
            dimension: k.dimensi,
            scoreSet: k.scoreSet,
            bandType: 'SCALE_CONVERSION',
            basis: 'RAW',
            // Baris ujung dibuat terbuka supaya nilai di luar tabel tetap terkonversi.
            rawMin: key === first ? DISC_TERBUKA_BAWAH : key,
            rawMax: key === last ? DISC_TERBUKA_ATAS : key,
            normedScore: v,
            label: null,
            category: null,
            description: null,
          });
        }),
      );
    }
    return out.map((b, i) => ({ ...b, sortOrder: i }));
  }

  if (kode === 'CFIT') {
    // Diurutkan menurut jumlah benar, seperti importer lama. `sort` stabil.
    return [...isi.baris]
      .sort((a, b) => a.min - b.min)
      .map((b, i) => ({
        ...dasar,
        dimension: 'IQ',
        bandType: 'SCALE_CONVERSION' as const,
        rawMin: b.min,
        rawMax: b.max,
        // Baris batas TIDAK menyimpan angka. Keterangannya di label.
        normedScore: b.arah === 'TEPAT' ? b.skor : null,
        label: labelCfit(b.arah, b.skor as number),
        description: null,
        sortOrder: i,
      }));
  }
  if (kode === 'KRAEPELIN') {
    return isi.baris.map((b, i) => ({
      ...dasar,
      dimension: b.dimensi,
      bandType: 'SCALE_CONVERSION' as const,
      rawMin: b.min,
      rawMax: b.max,
      normedScore: b.skor,
      label: `Skor ${b.skor}`,
      description: null,
      sortOrder: i,
    }));
  }
  return isi.baris.map((b, i) => ({
    ...dasar,
    dimension: b.dimensi,
    bandType: 'CATEGORY' as const,
    rawMin: b.min,
    rawMax: b.max,
    normedScore: null,
    // PAPI tidak memakai kategori maupun label tingkatan.
    label: null,
    description: b.deskripsi,
    sortOrder: i,
  }));
}

const POLA_BATAS_CFIT = /^di (bawah|atas) IQ (-?\d+(?:\.\d+)?)$/;

/**
 * Kebalikan `keBand()`: isi dari baris yang tersimpan (urut `sortOrder`).
 * Dipakai layar ubah sel dan unduh CSV. `cek:norma` mengunci bahwa
 * berkas → band → isi → band menghasilkan baris yang sama.
 */
export function dariBand(kode: KodeNorma, bands: BandTersimpan[]): IsiNorma {
  if (kode === 'DISC') {
    const tabel = (['LINE12', 'LINE3'] as const).map((id) => {
      const t = tabelKosong(id);
      const sets = new Set(t.kolom.map((k) => k.scoreSet));
      const milik = bands.filter((b) => b.scoreSet !== null && sets.has(b.scoreSet));
      const kunciDari = (b: BandTersimpan) => (b.rawMin === DISC_TERBUKA_BAWAH ? b.rawMax : b.rawMin);
      const semuaKunci = milik.map(kunciDari).filter((k) => Number.isFinite(k) && Math.abs(k) < DISC_TERBUKA_ATAS);
      if (semuaKunci.length === 0) return t;
      const dari = Math.min(...semuaKunci);
      const sampai = Math.max(...semuaKunci);
      for (let k = dari; k <= sampai; k++) {
        t.kunci.push(k);
        t.sel.push(
          t.kolom.map((kol) => {
            const b = milik.find((x) => x.scoreSet === kol.scoreSet && x.dimension === kol.dimensi && kunciDari(x) === k);
            return b ? b.normedScore : null;
          }),
        );
      }
      return t;
    });
    return { bentuk: 'KISI', tabel };
  }

  const baris: BarisRentang[] = bands.map((b) => {
    if (kode === 'CFIT') {
      const m = b.label ? POLA_BATAS_CFIT.exec(b.label) : null;
      const arah = b.normedScore === null && m ? (m[1] === 'bawah' ? 'DI_BAWAH' : 'DI_ATAS') : 'TEPAT';
      return {
        dimensi: 'IQ',
        min: b.rawMin,
        max: b.rawMax,
        skor: b.normedScore ?? (m ? Number(m[2]) : null),
        arah,
        deskripsi: null,
      };
    }
    return {
      dimensi: b.dimension ?? '',
      min: b.rawMin,
      max: b.rawMax,
      skor: kode === 'KRAEPELIN' ? b.normedScore : null,
      arah: 'TEPAT',
      deskripsi: kode === 'PAPI' ? b.description : null,
    };
  });
  return { bentuk: 'RENTANG', baris };
}

/**
 * Bentuk baku sebuah norma untuk dibandingkan: yang dihitung engine saja,
 * tanpa komentar berkas, tanpa id. Dua isi yang menghasilkan teks ini sama
 * persis menghasilkan skor yang sama untuk setiap kandidat. Sidik SHA-256-nya
 * dihitung server (`norma-simpan.ts`).
 */
export function teksBaku(bands: Pick<BandNorma, 'dimension' | 'scoreSet' | 'rawMin' | 'rawMax' | 'normedScore' | 'label' | 'description'>[]): string {
  return bands
    .map((b) =>
      JSON.stringify([b.dimension, b.scoreSet, b.rawMin, b.rawMax, b.normedScore, b.label, b.description ?? null]),
    )
    .join('\n');
}

// ============================================================
// Menulis CSV (unduh)
// ============================================================

function kutip(teks: string): string {
  return `"${teks.replace(/"/g, '""')}"`;
}

/**
 * CSV berformat SAMA dengan `prisma/data/` — bisa langsung menggantikan berkas
 * di repo lalu di-import ulang. Komentar `#` di berkas repo tidak ikut (yang
 * tersimpan di database hanya datanya); `catatan` ditulis sebagai komentar di
 * bawah kepala kecuali untuk DISC, yang pembacanya tidak menerima komentar.
 */
export function tulisCsvNorma(kode: KodeNorma, isi: IsiNorma, catatan: string[] = []): { nama: string; teks: string }[] {
  const komentar = catatan.map((c) => `# ${c}`);
  if (isi.bentuk === 'KISI') {
    return isi.tabel.map((t) => {
      const berkas = SPEK_NORMA.DISC.berkas.find((b) => b.id === t.id)!;
      const kepala = [t.kunciNama, ...t.kolom.map((k) => k.kepala)].join(',');
      const baris = t.kunci.map((key, i) => [key, ...t.sel[i].map((v) => (v === null ? '' : String(v)))].join(','));
      return { nama: namaBerkas(berkas), teks: [kepala, ...baris].join('\n') + '\n' };
    });
  }
  const nama = namaBerkas(SPEK_NORMA[kode].berkas[0]);
  let kepala: string;
  let baris: string[];
  if (kode === 'PAPI') {
    kepala = KEPALA_PAPI.join(',');
    baris = isi.baris.map((b) => `${b.dimensi},${b.min},${b.max},${b.deskripsi ? kutip(b.deskripsi) : ''}`);
  } else if (kode === 'KRAEPELIN') {
    kepala = 'dimensi,nilai_min,nilai_max,skor';
    baris = isi.baris.map((b) => `${b.dimensi},${b.min},${b.max},${b.skor}`);
  } else {
    kepala = 'benar_min,benar_max,iq,arah';
    baris = isi.baris.map((b) => `${b.min},${b.max},${b.skor},${b.arah}`);
  }
  return [{ nama, teks: [kepala, ...komentar, ...baris].join('\n') + '\n' }];
}

// ============================================================
// Membandingkan dua isi (pratinjau unggah & penanda ubah sel)
// ============================================================

export type Perubahan = { letak: string; semula: string; menjadi: string };

function teksBaris(kode: KodeNorma, b: BarisRentang): string {
  const rentang = b.min === b.max ? `${b.min}` : `${b.min}–${b.max}`;
  if (kode === 'PAPI') return `${rentang}: ${b.deskripsi ?? '(tanpa deskripsi)'}`;
  if (kode === 'CFIT') return `${rentang} → ${labelCfit(b.arah, b.skor ?? Number.NaN)}`;
  return `${rentang} → skor ${b.skor}`;
}

/**
 * Daftar perubahan dari `lama` ke `baru`. Rentang dibandingkan per dimensi
 * menurut urutannya; kisi per sel. Dipakai pratinjau unggah — penanda kuning
 * pada layar ubah sel memakai perbandingan sel yang sama (`selBerubah()`).
 */
export function bandingkanNorma(kode: KodeNorma, lama: IsiNorma, baru: IsiNorma): Perubahan[] {
  const out: Perubahan[] = [];
  if (lama.bentuk === 'KISI' && baru.bentuk === 'KISI') {
    for (const tb of baru.tabel) {
      const tl = lama.tabel.find((t) => t.id === tb.id);
      const nama = namaBerkas(SPEK_NORMA.DISC.berkas.find((b) => b.id === tb.id)!);
      const kunci = [...new Set([...(tl?.kunci ?? []), ...tb.kunci])].sort((a, b) => a - b);
      for (const key of kunci) {
        tb.kolom.forEach((k, j) => {
          const il = tl ? tl.kunci.indexOf(key) : -1;
          const ib = tb.kunci.indexOf(key);
          const vl = il >= 0 ? (tl!.sel[il]?.[j] ?? null) : undefined;
          const vb = ib >= 0 ? (tb.sel[ib]?.[j] ?? null) : undefined;
          if (vl === vb || (Number.isNaN(vl) && Number.isNaN(vb))) return;
          out.push({
            letak: `${nama} · ${k.kepala} pada ${tb.kunciNama} ${key}`,
            semula: vl === undefined ? '(baris tidak ada)' : vl === null ? '(kosong)' : String(vl),
            menjadi: vb === undefined ? '(baris dibuang)' : vb === null ? '(kosong)' : String(vb),
          });
        });
      }
    }
    return out;
  }
  if (lama.bentuk !== 'RENTANG' || baru.bentuk !== 'RENTANG') return out;
  const dimensi = [...new Set([...lama.baris.map((b) => b.dimensi), ...baru.baris.map((b) => b.dimensi)])];
  for (const d of dimensi) {
    const l = lama.baris.filter((b) => b.dimensi === d);
    const n = baru.baris.filter((b) => b.dimensi === d);
    for (let i = 0; i < Math.max(l.length, n.length); i++) {
      const tl = l[i] ? teksBaris(kode, l[i]) : null;
      const tn = n[i] ? teksBaris(kode, n[i]) : null;
      if (tl === tn) continue;
      out.push({
        letak: kode === 'CFIT' ? `Baris ${i + 1}` : `${d} · baris ${i + 1}`,
        semula: tl ?? '(baris tidak ada)',
        menjadi: tn ?? '(baris dibuang)',
      });
    }
  }
  return out;
}

/** Salinan dalam — layar ubah sel menyunting salinan, bukan versi berlaku. */
export function salinIsi(isi: IsiNorma): IsiNorma {
  return isi.bentuk === 'RENTANG'
    ? { bentuk: 'RENTANG', baris: isi.baris.map((b) => ({ ...b })) }
    : { bentuk: 'KISI', tabel: isi.tabel.map((t) => ({ ...t, kunci: [...t.kunci], sel: t.sel.map((r) => [...r]) })) };
}

/**
 * "Dihitung dengan norma … versi … (tanggal)" — SATU kalimat untuk halaman hasil
 * HRD, jendela Tinjau hasil, dan halaman user (keputusan HRD 21 Oktober 2026).
 *
 * Tanggalnya `effectiveFrom` (kapan versi itu mulai berlaku), jatuh ke
 * `createdAt` untuk versi lama yang tidak mengisinya — sama dengan kolom "Norma
 * berlaku" di tab Tes. Hasil tanpa tabel norma (Belbin, Kraepelin kolom) disebut
 * apa adanya, bukan dikosongkan: "tidak ada versinya" berbeda dari "belum
 * terbaca".
 */
export function sebutanVersiNorma(
  n: { name: string; version: number; effectiveFrom: Date | string | null; createdAt: Date | string } | null,
): string {
  if (!n) return 'Dihitung tanpa tabel norma';
  const tanggal = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(
    new Date(n.effectiveFrom ?? n.createdAt),
  );
  return `Dihitung dengan norma ${n.name} versi ${n.version} (${tanggal})`;
}

/**
 * `sebutanVersiNorma()` + versi tafsir yang dipakai hasil itu (1 November
 * 2026). `null` = tes ini belum punya versi tafsir — tidak disebut, bukan
 * dikarang.
 */
export function sebutanVersi(
  n: Parameters<typeof sebutanVersiNorma>[0],
  tafsirVersi: number | null,
): string {
  return sebutanVersiNorma(n) + (tafsirVersi === null ? '' : ` · tafsir versi ${tafsirVersi}`);
}

/**
 * Rentang "tanggal selesai dikerjakan" untuk hitung ulang hasil (keputusan HRD
 * 21 Oktober 2026) — MURNI, dipakai layar DAN server, diuji `cek:norma`.
 *
 * Kedua ujungnya dibaca sebagai hari WIB utuh: "dari" = awal hari, "sampai" =
 * akhir hari — pembantu yang sama dengan masa berlaku sesi dan tanggal lamaran.
 * Tanggal yang tidak ada di kalender ditolak, bukan digeser; rentang terbalik
 * ditolak, bukan ditukar diam-diam.
 */
export function bacaRentangHitungUlang(
  dari: string,
  sampai: string,
): { ok: true; mulai: Date; akhir: Date } | { ok: false; alasan: string } {
  const mulai = awalHariWib(dari);
  const akhir = akhirHariWib(sampai);
  if (!mulai || !akhir) return { ok: false, alasan: 'Isi kedua tanggal dengan tanggal yang ada di kalender.' };
  if (mulai.getTime() > akhir.getTime()) {
    return { ok: false, alasan: 'Tanggal "dari" tidak boleh sesudah tanggal "sampai".' };
  }
  return { ok: true, mulai, akhir };
}
