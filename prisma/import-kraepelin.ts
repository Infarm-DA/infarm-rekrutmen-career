import './_sasaran-db';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, ScoringMethod } from '@prisma/client';

/**
 * Import deret angka Kraepelin.
 *
 *   npm run import:kraepelin
 *
 * Sumber: prisma/data/kraepelin-kolom.txt
 *   Satu baris = satu kolom, ditulis sesuai URUTAN KERJA kandidat.
 *   Baris diawali # dan baris kosong diabaikan.
 *
 * Satu `TestItem` = satu KOLOM, dan deretnya disimpan di `TestItem.payload`.
 * Tidak ada `TestItemOption` sama sekali — Kraepelin memang tidak punya pilihan
 * jawaban; jawabannya diketik.
 *
 * Importer ini juga MENULIS `jumlahKolom` dan `panjangKolom` ke config test.
 * Sengaja: dua angka itu adalah sifat berkas datanya, bukan pilihan yang berdiri
 * sendiri. Kalau diketik terpisah di seed, suatu saat berkasnya berubah dan
 * config-nya tertinggal — tanpa error, hanya skor yang salah.
 */

const TEST_CODE = 'KRAEPELIN';
const DATA_PATH = 'prisma/data/kraepelin-kolom.txt';

/** Sekadar penjaga salah berkas — bukan aturan psikometri. */
const MIN_PANJANG_KOLOM = 20;
const MIN_KOLOM = 5;

type Kolom = { baris: number; angka: number[] };

function bacaKolom(): Kolom[] {
  const teks = readFileSync(resolve(DATA_PATH), 'utf8').replace(/^﻿/, '');
  const kolom: Kolom[] = [];
  const masalah: string[] = [];

  teks.split(/\r?\n/).forEach((baris, i) => {
    const nomor = i + 1;
    const isi = baris.trim();
    if (isi === '' || isi.startsWith('#')) return;

    if (!/^\d+$/.test(isi)) {
      masalah.push(`Baris ${nomor}: hanya boleh berisi angka, ditemukan "${isi.slice(0, 30)}".`);
      return;
    }
    if (isi.includes('0')) {
      // Bukan kerewelan: 0 membuat sebagian penjumlahan tidak menguji apa pun,
      // dan lembar Kraepelin memang memakai 1..9.
      masalah.push(`Baris ${nomor}: memuat angka 0. Pakai 1..9 saja.`);
      return;
    }
    if (isi.length < MIN_PANJANG_KOLOM) {
      masalah.push(
        `Baris ${nomor}: hanya ${isi.length} angka, minimal ${MIN_PANJANG_KOLOM}. ` +
          'Kolom yang bisa habis dikerjakan mengubah yang diukur — dari kecepatan ' +
          'kandidat jadi panjang kolomnya.',
      );
      return;
    }
    kolom.push({ baris: nomor, angka: [...isi].map(Number) });
  });

  if (kolom.length < MIN_KOLOM) {
    masalah.push(`Hanya ada ${kolom.length} kolom, minimal ${MIN_KOLOM}.`);
  }

  // Panjang kolom WAJIB seragam. Kalau tidak, kolom yang lebih pendek memberi
  // batas atas yang berbeda, dan grafik kerja kandidat menunjukkan penurunan
  // yang sebenarnya cuma bentuk berkasnya.
  const panjang = new Set(kolom.map((k) => k.angka.length));
  if (panjang.size > 1) {
    masalah.push(
      `Panjang kolom tidak seragam: ditemukan ${[...panjang].sort((a, b) => a - b).join(', ')} angka. ` +
        'Semua kolom harus sama panjang.',
    );
  }

  if (masalah.length > 0) {
    throw new Error(`Import dibatalkan, ${masalah.length} masalah:\n- ${masalah.join('\n- ')}`);
  }
  return kolom;
}

async function main() {
  const kolom = bacaKolom();
  const panjangKolom = kolom[0].angka.length;

  const prisma = new PrismaClient();
  try {
    /**
     * Sengaja TIDAK menyaring `isActive` — beda dari importer test lain.
     *
     * Kraepelin memang diseed dalam keadaan belum aktif sampai halaman
     * pengerjaannya jadi. Kalau importer ikut menuntut aktif, deret angkanya
     * tidak bisa dimasukkan dan diperiksa sebelum runner-nya siap — padahal
     * urutan itulah yang benar: data dulu, baru dinyalakan.
     */
    const def = await prisma.testDefinition.findFirst({
      // Dicari berdasarkan METODE SCORING, bukan sekadar kode. Kode "KRAEPELIN"
      // dipakai dua bentuk (kolom & kotak) dengan versi berbeda; mencari versi
      // tertinggi menurut kode saja bisa menimpa bentuk yang salah — tanpa
      // error, hanya kandidat yang menemukan soal yang bukan haknya.
      where: { code: TEST_CODE, scoringMethod: ScoringMethod.KRAEPELIN_SPEED_ACCURACY },
      orderBy: { version: 'desc' },
    });
    if (!def) {
      throw new Error(
        `Definisi test ${TEST_CODE} bentuk kolom belum ada. Jalankan npm run db:seed dulu.`,
      );
    }

    const terpakai = await prisma.rawResponse.count({
      where: { testItem: { testDefinitionId: def.id } },
    });
    if (terpakai > 0) {
      throw new Error(
        `Deret angka ${TEST_CODE} v${def.version} sudah dipakai ${terpakai} jawaban kandidat. ` +
          'Jangan menimpanya — buat TestDefinition versi baru supaya hasil lama tetap bisa ' +
          'diaudit. Mengganti deretnya berarti jawaban lama dicocokkan ke angka yang berbeda.',
      );
    }

    const config = { ...((def.config as Record<string, unknown> | null) ?? {}) };
    const tempoDetik = typeof config.tempoDetik === 'number' ? config.tempoDetik : null;
    if (!tempoDetik) {
      throw new Error(
        `config.tempoDetik belum diisi pada ${TEST_CODE} v${def.version}. ` +
          'Jalankan npm run db:seed, atau isi sendiri lewat Prisma Studio.',
      );
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.testItem.deleteMany({ where: { testDefinitionId: def.id } });

        for (const [i, k] of kolom.entries()) {
          await tx.testItem.create({
            data: {
              testDefinitionId: def.id,
              itemNumber: i + 1,
              // Tidak ada prompt dan tidak ada options — lihat catatan di atas.
              payload: { angka: k.angka },
            },
          });
        }

        await tx.testDefinition.update({
          where: { id: def.id },
          data: {
            config: {
              ...config,
              jumlahKolom: kolom.length,
              panjangKolom,
            },
          },
        });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );

    const detik = kolom.length * tempoDetik;
    const menit = Math.floor(detik / 60);

    console.log(`Berhasil import ${kolom.length} kolom ke ${TEST_CODE} v${def.version}.`);
    console.log(`Panjang tiap kolom: ${panjangKolom} angka (${panjangKolom - 1} penjumlahan).`);
    console.log(`Tempo ${tempoDetik} detik per kolom -> lama pengerjaan ${menit} menit ${detik % 60} detik.`);

    if (!def.isActive) {
      console.log(
        '\nCatatan: definisi ini masih BELUM AKTIF, jadi Kraepelin tidak muncul di daftar ' +
          'pembuatan link. Itu disengaja — halaman pengerjaannya belum ada, dan kandidat yang ' +
          'terlanjur dikirimi Kraepelin akan tersangkut di test yang tidak mungkin diselesaikan. ' +
          'Nyalakan dari halaman Test & norma setelah runner-nya jadi.',
      );
    }

    if (def.durationSeconds <= detik) {
      console.log(
        `\nPERHATIAN: batas waktu server (${Math.round(def.durationSeconds / 60)} menit) tidak ` +
          `lebih longgar daripada lama pengerjaan (${menit} menit). Kandidat yang mulai ` +
          'terlambat beberapa detik akan kehilangan kolom terakhirnya. Naikkan ' +
          'durationSeconds.',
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
