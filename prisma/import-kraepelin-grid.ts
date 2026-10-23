import './_sasaran-db';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, ScoringMethod } from '@prisma/client';

/**
 * Import soal Kraepelin bentuk KOTAK.
 *
 *   npm run import:kraepelin-grid
 *
 * Sumber: prisma/data/kraepelin-grid.txt
 *   Satu soal = satu blok baris, dipisah baris KOSONG. Baris berawalan #
 *   diabaikan dan tidak memotong blok, jadi "# soal 7" boleh ditulis tepat di
 *   atas kotaknya.
 *
 *   Tiap sel: angka, lalu tandanya kalau ada —
 *     _   garis bawah (ikut dijumlahkan, wajib tepat 2 per soal)
 *     ^   garis atas  (pengecoh)
 *
 * Satu `TestItem` = satu KOTAK, disimpan di `TestItem.payload`. Tidak ada
 * `TestItemOption`: pilihan jawabannya selalu 0..9 dan PINDAH, sama untuk semua
 * soal, jadi menyimpannya 10 baris per soal hanya menggandakan data yang sudah
 * pasti.
 *
 * Kunci jawaban sengaja TIDAK disimpan. Engine menghitungnya ulang dari kedua
 * angka bergaris bawah setiap kali — supaya kotak dan kuncinya tidak mungkin
 * berbeda tanpa ada yang menyadari.
 */

const DATA_PATH = 'prisma/data/kraepelin-grid.txt';

/** Sekadar penjaga salah berkas — bukan aturan psikometri. */
const MIN_SOAL = 5;
/** Aturan bentuknya, dari HRD: tepat dua angka bergaris bawah tiap soal. */
const GARIS_BAWAH_PER_SOAL = 2;

type Soal = { barisBerkas: number; kotak: number[][]; tanda: string[][] };

function bacaSoal(): Soal[] {
  const teks = readFileSync(resolve(DATA_PATH), 'utf8').replace(/^﻿/, '');
  const soal: Soal[] = [];
  const masalah: string[] = [];

  let kotak: number[][] = [];
  let tanda: string[][] = [];
  let mulaiDiBaris = 0;

  const tutupBlok = () => {
    if (kotak.length === 0) return;
    soal.push({ barisBerkas: mulaiDiBaris, kotak, tanda });
    kotak = [];
    tanda = [];
  };

  teks.split(/\r?\n/).forEach((baris, i) => {
    const nomor = i + 1;
    const isi = baris.trim();

    // Komentar tidak memotong blok: "# soal 7" lazimnya ditulis tepat di atas
    // kotaknya, dan kalau ia memotong, tiap soal jadi terbelah dua.
    if (isi.startsWith('#')) return;
    if (isi === '') {
      tutupBlok();
      return;
    }

    if (kotak.length === 0) mulaiDiBaris = nomor;

    const sel = isi.split(/\s+/);
    const angkaBaris: number[] = [];
    const tandaBaris: string[] = [];
    for (const s of sel) {
      const cocok = /^(\d)([_^])?$/.exec(s);
      if (!cocok) {
        masalah.push(
          `Baris ${nomor}: "${s}" tidak dikenali. Tulis satu angka 0-9, boleh diikuti ` +
            '_ (garis bawah) atau ^ (garis atas).',
        );
        return;
      }
      angkaBaris.push(Number(cocok[1]));
      tandaBaris.push(cocok[2] === '_' ? 'B' : cocok[2] === '^' ? 'A' : '.');
    }
    kotak.push(angkaBaris);
    tanda.push(tandaBaris);
  });
  tutupBlok();

  soal.forEach((s, i) => {
    const nomor = i + 1;
    const lebar = new Set(s.kotak.map((r) => r.length));
    if (lebar.size > 1) {
      masalah.push(
        `Soal ${nomor} (baris ${s.barisBerkas}): jumlah angka per baris tidak sama ` +
          `(${[...lebar].sort((a, b) => a - b).join(', ')}). Kotak harus persegi panjang.`,
      );
    }

    const jumlahBawah = s.tanda.flat().filter((t) => t === 'B').length;
    if (jumlahBawah !== GARIS_BAWAH_PER_SOAL) {
      masalah.push(
        `Soal ${nomor} (baris ${s.barisBerkas}): ada ${jumlahBawah} angka bergaris bawah, ` +
          `harus tepat ${GARIS_BAWAH_PER_SOAL}. Tanpa itu soalnya tidak punya jawaban benar.`,
      );
    }
  });

  if (soal.length < MIN_SOAL) {
    masalah.push(`Hanya ada ${soal.length} soal, minimal ${MIN_SOAL}.`);
  }

  /**
   * Ukuran kotak WAJIB seragam antar soal. Kotak yang lebih besar berisi lebih
   * banyak angka untuk disisir, jadi lebih sulit — dan kesulitan yang berbeda
   * antar soal membuat jumlah benar berhenti bisa dibandingkan antar segmen.
   * Grafik kerjanya akan naik-turun mengikuti bentuk berkasnya, bukan kandidatnya.
   */
  const ukuran = new Set(soal.map((s) => `${s.kotak.length}x${s.kotak[0]?.length ?? 0}`));
  if (ukuran.size > 1) {
    masalah.push(`Ukuran kotak tidak seragam: ditemukan ${[...ukuran].join(', ')}.`);
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return soal;
}

async function main() {
  const soal = bacaSoal();
  const barisKotak = soal[0].kotak.length;
  const kolomKotak = soal[0].kotak[0].length;

  const prisma = new PrismaClient();
  try {
    /**
     * Dicari berdasarkan METODE SCORING, bukan kode test.
     *
     * Kedua bentuk Kraepelin bernama sama di layar ("Tes Kraepelin") dan
     * kodenya mirip, jadi mencari lewat kode gampang tertukar. Metode scoring
     * tidak bisa tertukar: ia yang menentukan engine mana yang menghitungnya.
     * Salah sasaran di sini berarti bentuk kolom tertimpa soal kotak — tanpa
     * error, hanya kandidat yang membuka test dan menemukan soal yang salah.
     */
    const def = await prisma.testDefinition.findFirst({
      where: { scoringMethod: ScoringMethod.KRAEPELIN_GRID_ACCURACY },
      orderBy: { version: 'desc' },
    });
    if (!def) {
      throw new Error(
        'Definisi test Kraepelin bentuk kotak belum ada. Jalankan npm run db:seed dulu ' +
          '(dan pastikan migrasi terbaru sudah diterapkan).',
      );
    }

    const terpakai = await prisma.rawResponse.count({
      where: { testItem: { testDefinitionId: def.id } },
    });
    if (terpakai > 0) {
      throw new Error(
        `Soal ${def.code} v${def.version} sudah dipakai ${terpakai} jawaban kandidat. ` +
          'Jangan menimpanya — buat TestDefinition versi baru supaya hasil lama tetap bisa ' +
          'diaudit. Mengganti soalnya berarti jawaban lama dicocokkan ke kotak yang berbeda.',
      );
    }

    const config = { ...((def.config as Record<string, unknown> | null) ?? {}) };

    await prisma.$transaction(
      async (tx) => {
        await tx.testItem.deleteMany({ where: { testDefinitionId: def.id } });

        for (const [i, s] of soal.entries()) {
          await tx.testItem.create({
            data: {
              testDefinitionId: def.id,
              itemNumber: i + 1,
              payload: { kotak: s.kotak, tanda: s.tanda },
            },
          });
        }

        await tx.testDefinition.update({
          where: { id: def.id },
          data: {
            config: { ...config, jumlahSoal: soal.length, barisKotak, kolomKotak },
          },
        });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    console.log(`Berhasil import ${soal.length} soal ke ${def.code} v${def.version}.`);
    console.log(`Ukuran kotak: ${barisKotak} x ${kolomKotak} (${barisKotak * kolomKotak} angka).`);

    if (!def.isActive) {
      console.log(
        '\nCatatan: definisi ini masih BELUM AKTIF, jadi belum muncul di pembuatan link.\n' +
          `Matikan dulu bentuk kolomnya: npm run tes:aktif -- --kode KRAEPELIN --matikan\n` +
          `Lalu nyalakan yang ini : npm run tes:aktif -- --kode ${def.code}`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
