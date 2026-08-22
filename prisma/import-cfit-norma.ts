import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { NormBandType, NormValueBasis, PrismaClient, ScoringMethod } from '@prisma/client';
import { JUMLAH_SOAL_CFIT } from '../src/lib/cfit';

/**
 * Import tabel konversi CFIT: jumlah jawaban benar -> IQ.
 *
 *   npm run import:cfit-norma
 *
 * Sumber: prisma/data/cfit-norma.csv
 *   benar_min,benar_max,iq,arah
 *
 * Semua baris bertipe SCALE_CONVERSION dengan basis RAW: jumlah benar langsung
 * jadi IQ, tanpa tahap kategori. Kategori tinggi/sedang/rendah TIDAK dibuat —
 * batas kategori IQ belum diberikan HRD, dan menyusunnya sendiri berarti
 * menerbitkan penilaian ("rata-rata", "di atas rata-rata") yang bukan milik
 * siapa pun.
 *
 * TIGA ARAH, dan yang dua tidak menghasilkan angka:
 *
 *   TEPAT      normedScore = IQ,  label "IQ 100"
 *   DI_BAWAH   normedScore = NULL, label "di bawah IQ 55"
 *   DI_ATAS    normedScore = NULL, label "di atas IQ 183"
 *
 * Kedua ujung tabel HRD memang dinyatakan sebagai batas, bukan angka: 0-6 benar
 * "di bawah skor 7 benar", 50 benar "di atas skor 49 benar". Menyimpannya
 * sebagai angka berarti "di bawah 55" tersimpan sebagai 55 — dan angka itu akan
 * ikut terhitung begitu ada yang merata-ratakan IQ sekelompok kandidat. Yang
 * dibaca engine dari baris seperti ini adalah `label`-nya.
 *
 * Norma tidak pernah ditimpa: tiap import membuat versi baru dan menonaktifkan
 * yang lama, supaya hasil yang sudah dihitung tetap bisa dijelaskan dengan tabel
 * yang berlaku saat itu. Versi lama tidak dihapus karena
 * test_results.norm_table_id merujuknya.
 *
 * Yang diperiksa, dan semuanya membatalkan import:
 *   - dua baris yang saling menelan (satu jumlah benar punya dua IQ)
 *   - jumlah benar 0..50 yang tidak punya baris sama sekali
 *   - jumlah benar di luar 0..jumlah soal
 *   - lebih dari satu baris DI_BAWAH atau DI_ATAS
 *   - DI_BAWAH yang tidak di ujung bawah, DI_ATAS yang tidak di ujung atas
 */

const NORMS_PATH = 'prisma/data/cfit-norma.csv';
const NORM_CODE = 'CFIT_IQ';
const NORM_NAME = 'Konversi jumlah benar CFIT ke IQ';

const DIMENSI = 'IQ';
/** Penjaga salah kolom, bukan aturan psikometri. */
const IQ_MIN = 40;
const IQ_MAX = 200;

const ARAH = ['TEPAT', 'DI_BAWAH', 'DI_ATAS'] as const;
type Arah = (typeof ARAH)[number];

type Baris = { line: number; min: number; max: number; iq: number; arah: Arah };

function labelBaris(b: Baris): string {
  if (b.arah === 'DI_BAWAH') return `di bawah IQ ${b.iq}`;
  if (b.arah === 'DI_ATAS') return `di atas IQ ${b.iq}`;
  return `IQ ${b.iq}`;
}

function bacaBaris(): Baris[] {
  const teks = readFileSync(resolve(NORMS_PATH), 'utf8').replace(/^﻿/, '');
  const baris: Baris[] = [];
  const masalah: string[] = [];

  teks.split(/\r?\n/).forEach((isiBaris, i) => {
    const nomor = i + 1;
    const isi = isiBaris.trim();
    if (isi === '' || isi.startsWith('#')) return;
    if (isi.startsWith('benar_min')) return;

    const kolom = isi.split(',').map((k) => k.trim());
    if (kolom.length !== 4) {
      masalah.push(
        `Baris ${nomor}: harus 4 kolom (benar_min,benar_max,iq,arah), ada ${kolom.length}.`,
      );
      return;
    }

    const [minTeks, maxTeks, iqTeks, arahTeks] = kolom;
    const min = Number(minTeks);
    const max = Number(maxTeks);
    const iq = Number(iqTeks);
    const arah = arahTeks.toUpperCase() as Arah;

    if (![min, max, iq].every((n) => Number.isInteger(n))) {
      masalah.push(`Baris ${nomor}: benar_min, benar_max, dan iq harus bilangan bulat.`);
      return;
    }
    if (!ARAH.includes(arah)) {
      masalah.push(`Baris ${nomor}: arah "${arahTeks}" tidak dikenali. Pakai ${ARAH.join('/')}.`);
      return;
    }
    if (min > max) {
      masalah.push(`Baris ${nomor}: benar_min (${min}) lebih besar daripada benar_max (${max}).`);
      return;
    }
    if (min < 0 || max > JUMLAH_SOAL_CFIT) {
      masalah.push(
        `Baris ${nomor}: jumlah benar ${min}-${max} di luar 0..${JUMLAH_SOAL_CFIT}. ` +
          'Tidak ada kandidat yang bisa mencapainya, jadi barisnya tidak akan pernah terpakai.',
      );
      return;
    }
    if (iq < IQ_MIN || iq > IQ_MAX) {
      masalah.push(`Baris ${nomor}: IQ ${iq} di luar ${IQ_MIN}..${IQ_MAX}.`);
      return;
    }

    baris.push({ line: nomor, min, max, iq, arah });
  });

  if (baris.length === 0) masalah.push('Tidak ada satu baris pun yang terbaca.');

  /**
   * Diperiksa angka per angka, bukan dengan membandingkan ujung rentangnya —
   * cara itu meloloskan rentang yang saling menelan.
   *
   * DI SINI rentangnya wajib tertutup rapat dari 0 sampai jumlah soal, berbeda
   * dari keadaan sebelum HRD melengkapi kedua ujungnya. Sekarang setiap jumlah
   * benar yang mungkin punya jawabannya — walau dua di antaranya berupa batas,
   * bukan angka. Lubang berarti ada kandidat yang hasilnya kosong, dan itu tidak
   * lagi punya alasan.
   */
  const kosong: number[] = [];
  const tumpuk: number[] = [];
  for (let n = 0; n <= JUMLAH_SOAL_CFIT; n++) {
    const cocok = baris.filter((b) => n >= b.min && n <= b.max);
    if (cocok.length === 0) kosong.push(n);
    else if (cocok.length > 1) tumpuk.push(n);
  }

  if (tumpuk.length > 0) {
    masalah.push(
      `Jumlah benar ${ringkas(tumpuk)} masuk lebih dari satu baris. IQ-nya jadi bergantung ` +
        'urutan baris, bukan isinya.',
    );
  }
  if (kosong.length > 0) {
    masalah.push(
      `Jumlah benar ${ringkas(kosong)} tidak masuk baris mana pun. Kandidat dengan jumlah ` +
        'benar itu tidak akan punya hasil sama sekali — bukan sekadar tanpa angka.',
    );
  }

  /**
   * Batas hanya boleh satu di tiap ujung, dan harus benar-benar di ujungnya.
   *
   * DI_BAWAH yang nyempil di tengah tabel akan menghapus angka IQ sekelompok
   * kandidat dan menggantinya dengan "di bawah sesuatu" — tanpa error, dan tanpa
   * ada yang tahu sampai ada yang membandingkan dua hasil.
   */
  for (const arah of ['DI_BAWAH', 'DI_ATAS'] as const) {
    const milik = baris.filter((b) => b.arah === arah);
    if (milik.length > 1) {
      masalah.push(
        `Ada ${milik.length} baris berarah ${arah} (baris ${milik.map((b) => b.line).join(', ')}). ` +
          'Batas hanya boleh satu di tiap ujung.',
      );
    }
  }
  if (baris.length > 0) {
    const terendah = Math.min(...baris.map((b) => b.min));
    const tertinggi = Math.max(...baris.map((b) => b.max));
    const bawah = baris.find((b) => b.arah === 'DI_BAWAH');
    const atas = baris.find((b) => b.arah === 'DI_ATAS');
    if (bawah && bawah.min !== terendah) {
      masalah.push(
        `Baris ${bawah.line}: berarah DI_BAWAH tapi bukan baris paling bawah ` +
          `(mulai ${bawah.min}, sedangkan yang terendah ${terendah}).`,
      );
    }
    if (atas && atas.max !== tertinggi) {
      masalah.push(
        `Baris ${atas.line}: berarah DI_ATAS tapi bukan baris paling atas ` +
          `(sampai ${atas.max}, sedangkan yang tertinggi ${tertinggi}).`,
      );
    }
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return baris.sort((a, b) => a.min - b.min);
}

/** Merapikan daftar angka jadi rentang: [1,2,3,7] -> "1-3, 7". */
function ringkas(angka: number[]): string {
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

async function main() {
  const baris = bacaBaris();

  const prisma = new PrismaClient();
  try {
    const def = await prisma.testDefinition.findFirst({
      where: { scoringMethod: ScoringMethod.CFIT_IQ },
      orderBy: { version: 'desc' },
    });
    if (!def) {
      throw new Error('Definisi test CFIT belum ada. Jalankan npm run db:seed dulu.');
    }

    const versiTerakhir = await prisma.normTable.findFirst({
      where: { testDefinitionId: def.id, code: NORM_CODE },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (versiTerakhir?.version ?? 0) + 1;

    await prisma.$transaction(async (tx) => {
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
          source: 'Tabel konversi HRD Infarm, diterima 21 Agustus 2026',
          populationDesc:
            'Diturunkan dari pengerjaan dengan waktu per bagian 3 / 4 / 3 / 2,5 menit. ' +
            'Kedua ujungnya dinyatakan HRD sebagai BATAS, bukan angka: 0-6 benar "di bawah ' +
            'IQ 55", 50 benar "di atas IQ 183". Keduanya tersimpan tanpa angka dengan sengaja.',
          isActive: true,
          effectiveFrom: new Date(),
        },
      });

      for (const [i, b] of baris.entries()) {
        await tx.normBand.create({
          data: {
            normTableId: tabel.id,
            dimension: DIMENSI,
            scoreSet: 'MAIN',
            bandType: NormBandType.SCALE_CONVERSION,
            basis: NormValueBasis.RAW,
            rawMin: b.min,
            rawMax: b.max,
            // Baris batas TIDAK menyimpan angka. Keterangannya di label.
            normedScore: b.arah === 'TEPAT' ? b.iq : null,
            label: labelBaris(b),
            sortOrder: i,
          },
        });
      }
    });

    console.log(`Berhasil import ${baris.length} baris ke ${def.code} (versi ${version}).`);
    for (const b of baris) {
      const rentang = b.min === b.max ? `${b.min}` : `${b.min}-${b.max}`;
      const tanda = b.arah === 'TEPAT' ? ' ' : '*';
      console.log(`  ${tanda} ${rentang.padStart(6)} benar  ->  ${labelBaris(b)}`);
    }
    console.log(
      '\n* = baris batas: tidak menghasilkan angka IQ, hanya keterangannya. Itu memang yang\n' +
        '  dinyatakan HRD, dan angkanya tidak boleh dikarang.',
    );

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
