import { open, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { JUMLAH_SOAL_CFIT } from './cfit';
import { prisma } from './prisma';
import { KODE_CFIT_CONTOH, KODE_CONTOH } from './simulasi-soal';
import { ukuranJpeg, type BankGambar } from './cfit-gambar-aturan';
import { unduhGambar } from './cfit-gambar-storage';

export { ukuranJpeg, HEADER_GAMBAR_CFIT, HEADER_GAMBAR_VERSI } from './cfit-gambar-aturan';

/**
 * Pembaca gambar soal CFIT — HANYA SERVER.
 *
 * **Gambarnya TIDAK PERNAH di `public/`.** Apa pun di `public/` terbit ke
 * internet tanpa login, dan bank soal yang terbuka membuat seluruh hasil tes
 * tidak ada artinya. Keadaan paling awal lebih buruk lagi — kunci jawabannya
 * tertulis pada nama berkasnya (`14 B E.jpg`), dan nama-nama itu sudah masuk
 * riwayat git di commit `c6dd3e7`; itu yang tidak bisa diperbaiki lewat kode.
 *
 * **Sejak Tahap H6 (27 Oktober 2026) tempatnya bucket PRIVAT Supabase
 * `soal-cfit`**, satu baris `gambar_soal_cfit` per versi. Yang dilayani selalu
 * versi BERLAKU, lewat route yang memeriksa token kandidat atau sesi HRD, dan
 * dialirkan oleh server — tidak ada alamat Supabase yang sampai ke browser.
 *
 * `prisma/data/cfit/` dan `cfit-contoh/` tetap di repo sebagai ARSIP berkas asal
 * (keputusan HRD): dibaca importer dan `npm run cfit:pindah-gambar`.
 *
 * DEPLOY 1 (selama pemindahan): kalau soal belum punya baris di bucket, atau
 * Supabase tidak menjawab, berkas repo dipakai sebagai cadangan — karena itu
 * folder-foldernya MASIH disebut di `outputFileTracingIncludes`. Cadangan ini
 * dan baris tracing-nya dibuang di Deploy 2, setelah `npm run
 * periksa:gambar-cfit` bersih di produksi.
 */

const DIR = 'prisma/data/cfit';
const DIR_CONTOH = 'prisma/data/cfit-contoh';

/**
 * Bank gambar mana yang dibaca. Ditentukan dari KODE test pada attempt-nya di
 * server, tidak pernah dari apa yang dikirim peramban kandidat — kalau ia
 * datang dari luar, satu huruf pada URL sudah cukup untuk meminta soal aslinya
 * lewat sesi simulasi.
 */
export type SumberGambarCfit = BankGambar;

export function bankDariKode(kode: string): SumberGambarCfit {
  return KODE_CONTOH.includes(kode) ? 'CONTOH' : 'ASLI';
}

/** Batas atas nomor soal contoh — penjaga supaya nomor tidak dipakai menyisir disk. */
const MAKS_SOAL_CONTOH = 99;

export type GambarCfit = { isi: Buffer; tipe: string };

/** Definisi test pemilik bank gambar itu. CFIT asli dicari lewat metode, di luar bank contoh. */
export async function definisiBank(sumber: SumberGambarCfit): Promise<{ id: string; code: string } | null> {
  return prisma.testDefinition.findFirst({
    where:
      sumber === 'CONTOH'
        ? { code: KODE_CFIT_CONTOH }
        : { scoringMethod: 'CFIT_IQ', code: { notIn: KODE_CONTOH } },
    select: { id: true, code: true },
  });
}

/**
 * Gambar BERLAKU soal ke-`nomor` milik test `testDefinitionId`.
 *
 * `nomor` diperiksa sebagai bilangan bulat dalam rentang; jalur berkas cadangan
 * DIRANGKAI ULANG dari angka itu — bukan diambil dari apa yang dikirim.
 */
export async function bacaGambarCfit(
  testDefinitionId: string,
  nomor: unknown,
  sumber: SumberGambarCfit,
): Promise<GambarCfit | null> {
  const n = typeof nomor === 'string' ? Number(nomor) : nomor;
  if (typeof n !== 'number' || !Number.isInteger(n)) return null;
  const maks = sumber === 'CONTOH' ? MAKS_SOAL_CONTOH : JUMLAH_SOAL_CFIT;
  if (n < 1 || n > maks) return null;

  const baris = await prisma.gambarSoalCfit
    .findFirst({ where: { testDefinitionId, itemNumber: n, berlaku: true }, select: { letak: true } })
    .catch((e: unknown) => {
      // Tabelnya belum ada (migrasi H6 belum jalan) — jangan matikan tesnya.
      console.warn(`[cfit-gambar] baca baris: ${e instanceof Error ? e.message : e}`);
      return null;
    });
  if (baris) {
    const isi = await unduhGambar(baris.letak);
    if (isi) return { isi, tipe: 'image/jpeg' };
    console.warn(`[cfit-gambar] soal ${n} (${sumber}): bucket gagal, jatuh ke berkas repo`);
  }
  return bacaBerkasRepo(n, sumber);
}

/** Satu VERSI gambar menurut id barisnya (halaman bank soal, riwayat). */
export async function bacaGambarVersi(
  id: string,
): Promise<{ gambar: GambarCfit; berlaku: boolean } | null> {
  const baris = await prisma.gambarSoalCfit.findUnique({
    where: { id },
    select: { letak: true, berlaku: true, asal: true, itemNumber: true, testDefinition: { select: { code: true } } },
  });
  if (!baris) return null;
  const isi = await unduhGambar(baris.letak);
  if (isi) return { gambar: { isi, tipe: 'image/jpeg' }, berlaku: baris.berlaku };
  // Cadangan Deploy 1 — hanya untuk versi yang memang berasal dari berkas repo.
  if (baris.asal !== 'BERKAS_REPO') return null;
  const repo = await bacaBerkasRepo(baris.itemNumber, bankDariKode(baris.testDefinition.code));
  return repo ? { gambar: repo, berlaku: baris.berlaku } : null;
}

/** Berkas arsip di repo. Dipakai cadangan Deploy 1 dan skrip pindah. */
export async function bacaBerkasRepo(nomor: number, sumber: SumberGambarCfit): Promise<GambarCfit | null> {
  try {
    const isi = await readFile(join(process.cwd(), sumber === 'CONTOH' ? DIR_CONTOH : DIR, namaBerkasRepo(nomor)));
    return { isi, tipe: 'image/jpeg' };
  } catch {
    // Berkasnya tidak ada. Bedanya dengan nomor tidak sah tidak dibedakan ke luar.
    return null;
  }
}

export function namaBerkasRepo(nomor: number): string {
  return `${String(nomor).padStart(2, '0')}.jpg`;
}

export function folderRepo(sumber: SumberGambarCfit): string {
  return sumber === 'CONTOH' ? DIR_CONTOH : DIR;
}

/** Lebar berkas repo dari kepalanya (256 KB pertama). */
export async function lebarBerkasRepo(nomor: number, sumber: SumberGambarCfit): Promise<number | null> {
  try {
    const berkas = await open(join(process.cwd(), folderRepo(sumber), namaBerkasRepo(nomor)), 'r');
    try {
      const buf = Buffer.alloc(256 * 1024);
      const { bytesRead } = await berkas.read(buf, 0, buf.length, 0);
      return ukuranJpeg(buf.subarray(0, bytesRead))?.lebar ?? null;
    } finally {
      await berkas.close();
    }
  } catch {
    return null;
  }
}

/**
 * Lebar gambar BERLAKU tiap soal CFIT ASLI, urut nomor 1..50 — panel
 * Kelengkapan. Dari tabel kalau sudah dipindah; soal yang belum punya baris
 * dibaca dari kepala berkas repo (Deploy 1). `null` = tidak terbaca, bukan
 * ditebak.
 */
export async function lebarGambarCfit(): Promise<(number | null)[]> {
  const def = await definisiBank('ASLI').catch(() => null);
  const baris = def
    ? await prisma.gambarSoalCfit
        .findMany({ where: { testDefinitionId: def.id, berlaku: true }, select: { itemNumber: true, lebar: true } })
        .catch(() => [])
    : [];
  const peta = new Map(baris.map((b) => [b.itemNumber, b.lebar]));
  return Promise.all(
    Array.from({ length: JUMLAH_SOAL_CFIT }, (_, i) => peta.get(i + 1) ?? lebarBerkasRepo(i + 1, 'ASLI')),
  );
}
