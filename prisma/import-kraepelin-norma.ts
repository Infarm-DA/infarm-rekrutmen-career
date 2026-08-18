import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NormBandType, NormValueBasis, PrismaClient, ScoringMethod } from '@prisma/client';

/**
 * Import tabel norma Kraepelin bentuk kotak.
 *
 *   npm run import:kraepelin-norma
 *
 * Sumber: prisma/data/kraepelin-norma.csv
 *   dimensi,nilai_min,nilai_max,skor
 *
 * Dua skala, keduanya 1..7 dan keduanya "7 = terbaik":
 *   KECEPATAN  dicocokkan dari jumlah jawaban BENAR
 *   KETELITIAN dicocokkan dari jumlah jawaban SALAH (makin sedikit makin tinggi)
 *
 * Semua baris bertipe SCALE_CONVERSION dengan basis RAW: angka mentahnya
 * langsung dikonversi ke skor 1..7, tanpa tahap kategori. Kategori
 * tinggi/sedang/rendah TIDAK dibuat — lembar HRD memberi skala 1..7, dan
 * memetakannya lagi ke tiga tingkatan berarti mengarang batas yang tidak ada di
 * sumbernya.
 *
 * Norma tidak pernah ditimpa: setiap import membuat versi baru dan menonaktifkan
 * versi sebelumnya, supaya hasil yang sudah terlanjur dihitung tetap bisa
 * ditelusuri memakai norma yang berlaku saat itu. Versi lama tidak dihapus
 * karena test_results.norm_table_id merujuknya.
 */

const NORMS_PATH = 'prisma/data/kraepelin-norma.csv';
const NORM_CODE = 'KRAEPELIN_KOTAK_SKALA';
const NORM_NAME = 'Skala Kecepatan & Ketelitian Kraepelin (bentuk kotak)';

const DIMENSI = ['KECEPATAN', 'KETELITIAN'] as const;
const SKOR_MIN = 1;
const SKOR_MAX = 7;

/**
 * Rentang yang wajib tertutup rapat, dari 0 sampai batas atas.
 *
 * Batas atasnya sengaja jauh di atas jumlah soal: kandidat yang menghabiskan
 * soal sebelum waktunya bisa punya jawaban benar lebih dari 99, dan angka itu
 * tetap harus punya skor. Kalau batasnya dipas-paskan ke 99, kandidat tercepat
 * justru yang hasilnya kosong.
 */
const NILAI_MIN = 0;
const NILAI_MAX = 999;

type Baris = {
  line: number;
  dimensi: string;
  min: number;
  max: number;
  skor: number;
};

function bacaBaris(): Baris[] {
  const teks = readFileSync(resolve(NORMS_PATH), 'utf8').replace(/^﻿/, '');
  const baris: Baris[] = [];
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
    if (!DIMENSI.includes(dimensi as (typeof DIMENSI)[number])) {
      masalah.push(`Baris ${nomor}: dimensi "${dimensi}" tidak dikenali. Pakai ${DIMENSI.join(' atau ')}.`);
      return;
    }

    const min = Number(minTeks);
    const max = Number(maxTeks);
    const skor = Number(skorTeks);
    if (!Number.isInteger(min) || !Number.isInteger(max) || !Number.isInteger(skor)) {
      masalah.push(`Baris ${nomor}: nilai_min, nilai_max, dan skor harus bilangan bulat.`);
      return;
    }
    if (min > max) {
      masalah.push(`Baris ${nomor}: nilai_min (${min}) lebih besar daripada nilai_max (${max}).`);
      return;
    }
    if (skor < SKOR_MIN || skor > SKOR_MAX) {
      masalah.push(`Baris ${nomor}: skor ${skor} di luar ${SKOR_MIN}..${SKOR_MAX}.`);
      return;
    }

    baris.push({ line: nomor, dimensi, min, max, skor });
  });

  /**
   * Tiap dimensi harus tertutup rapat: tidak ada angka yang tanpa skor, dan
   * tidak ada angka yang punya dua skor. Diperiksa angka per angka, bukan
   * sekadar membandingkan ujung rentang — cara itu meloloskan rentang yang
   * saling menelan.
   */
  for (const dimensi of DIMENSI) {
    const milik = baris.filter((b) => b.dimensi === dimensi);
    if (milik.length === 0) {
      masalah.push(`Dimensi ${dimensi} tidak punya satu baris pun.`);
      continue;
    }

    const lubang: number[] = [];
    const tumpuk: number[] = [];
    for (let n = NILAI_MIN; n <= NILAI_MAX; n++) {
      const cocok = milik.filter((b) => n >= b.min && n <= b.max);
      if (cocok.length === 0) lubang.push(n);
      else if (cocok.length > 1) tumpuk.push(n);
    }

    if (lubang.length > 0) {
      masalah.push(
        `Dimensi ${dimensi}: nilai ${ringkas(lubang)} tidak masuk baris mana pun. ` +
          'Kandidat dengan nilai itu tidak akan punya skor.',
      );
    }
    if (tumpuk.length > 0) {
      masalah.push(
        `Dimensi ${dimensi}: nilai ${ringkas(tumpuk)} masuk lebih dari satu baris. ` +
          'Skornya jadi bergantung urutan baris, bukan isinya.',
      );
    }
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return baris;
}

/** Merapikan daftar angka jadi rentang: [1,2,3,7] -> "1-3, 7". */
function ringkas(angka: number[]): string {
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
  return bagian.slice(0, 8).join(', ') + (bagian.length > 8 ? ', …' : '');
}

async function main() {
  const baris = bacaBaris();

  const prisma = new PrismaClient();
  try {
    // Dicari lewat metode scoring, bukan kode — lihat catatan di
    // import-kraepelin-grid.ts.
    const def = await prisma.testDefinition.findFirst({
      where: { scoringMethod: ScoringMethod.KRAEPELIN_GRID_ACCURACY },
      orderBy: { version: 'desc' },
    });
    if (!def) {
      throw new Error(
        'Definisi test Kraepelin bentuk kotak belum ada. Jalankan npm run db:seed dulu.',
      );
    }

    const versiTerakhir = await prisma.normTable.findFirst({
      where: { testDefinitionId: def.id, code: NORM_CODE },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (versiTerakhir?.version ?? 0) + 1;

    await prisma.$transaction(async (tx) => {
      // Versi lama dinonaktifkan, TIDAK dihapus: test_results.norm_table_id
      // merujuknya, dan hasil lama harus tetap bisa dijelaskan dengan norma yang
      // dipakai saat itu.
      await tx.normTable.updateMany({
        where: { testDefinitionId: def.id, isActive: true },
        data: { isActive: false },
      });

      const tabel = await tx.normTable.create({
        data: {
          testDefinitionId: def.id,
          code: NORM_CODE,
          name: NORM_NAME,
          version,
          source: 'Lembar norma HRD Infarm, dikonfirmasi 18 Agustus 2026',
          populationDesc:
            'Diturunkan dari pengerjaan lewat Google Form (mengeklik di layar), ' +
            'bukan tulis tangan di kertas — karena itu boleh dipakai untuk versi aplikasi ini.',
          isActive: true,
          effectiveFrom: new Date(),
        },
      });

      for (const [i, b] of baris.entries()) {
        await tx.normBand.create({
          data: {
            normTableId: tabel.id,
            dimension: b.dimensi,
            scoreSet: 'MAIN',
            bandType: NormBandType.SCALE_CONVERSION,
            basis: NormValueBasis.RAW,
            rawMin: b.min,
            rawMax: b.max,
            normedScore: b.skor,
            label: `Skor ${b.skor}`,
            sortOrder: i,
          },
        });
      }
    });

    console.log(`Berhasil import ${baris.length} baris norma ke ${def.code} (versi ${version}).`);
    for (const dimensi of DIMENSI) {
      const milik = baris.filter((b) => b.dimensi === dimensi).sort((a, b) => b.skor - a.skor);
      console.log(`\n  ${dimensi}`);
      for (const b of milik) {
        const rentang = b.max >= NILAI_MAX ? `${b.min} ke atas` : b.min === b.max ? `${b.min}` : `${b.min}-${b.max}`;
        console.log(`    ${rentang.padStart(12)}  ->  skor ${b.skor}`);
      }
    }
    if (version > 1) {
      console.log(`\nVersi ${version - 1} dinonaktifkan, tidak dihapus. Hasil lama tetap terbaca.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
