/**
 * Menyalin bagian PSIKOTES produksi ke staging, apa adanya (22 Oktober 2026).
 *
 *   npm run staging:salin-psikotes            lihat dulu, TANPA menulis
 *   npm run staging:salin-psikotes -- --tulis salin
 *
 * Yang disalin (dan HANYA ini): definisi tes (termasuk saklar aktif, config,
 * petunjuk), bank soal + pilihannya (termasuk kunci — staging memang tidak
 * pernah dibuka kandidat sungguhan), seluruh versi norma beserta barisnya,
 * seluruh versi tafsir (kalimat & aturan profil, 1 November 2026),
 * tautan video YouTube, dan baris gambar soal CFIT. Isi staging yang lama untuk
 * tabel-tabel itu DIGANTI seluruhnya, dengan id yang sama dengan produksi.
 *
 * Bedanya dari `seed:staging`: seed membangun psikotes dari berkas repo, jadi
 * norma yang diubah lewat layar (Tahap H5) dan saklar aktif tidak ikut. Skrip
 * ini menyalin yang BERLAKU di produksi.
 *
 * Tiga pengaman, sama dengan `staging:salin-pengaturan`:
 *  - PRODUKSI HANYA DIBACA: kliennya menolak setiap operasi tulis.
 *  - Staging harus bertanda (`PENANDA_STAGING`) dan ref-nya diperiksa
 *    `_staging-env` (impor PERTAMA).
 *  - Staging tidak boleh punya data kandidat yang merujuk tes/norma lama
 *    (sesi, attempt, hasil) — rujukannya akan putus. Kosongkan dulu dengan
 *    `npm run staging:hapus-kandidat -- --hapus`.
 *
 * Rujukan ke akun HRD produksi (dibuat/diubah oleh) diganti akun admin
 * staging. Berkas gambar CFIT di bucket TIDAK disalin — hanya barisnya; staging
 * tanpa berkasnya jatuh ke berkas repo (lihat "Bank soal CFIT & gambar di
 * Supabase — Tahap H6"). Riwayat `catatan_pengaturan` produksi tidak disalin.
 */
import { ENV_STAGING, bacaBerkasEnv } from './_staging-env';
import './_prisma-ulang.cjs';
import { readFileSync } from 'node:fs';
import { Prisma, PrismaClient } from '@prisma/client';
import { prisma as staging } from '../src/lib/prisma';
import { AKUN_UJI, pastikanPenanda } from './_staging';
import { PRODUKSI_REF, refSupabase } from '../src/lib/lingkungan';

void ENV_STAGING;
const TULIS = process.argv.includes('--tulis');

/** Urutan sisip (induk lebih dulu). Penghapusan memakai kebalikannya. */
const URUTAN = [
  'TestDefinition',
  'TestItem',
  'TestItemOption',
  'NormTable',
  'NormBand',
  'TafsirVersi',
  'GambarSoalCfit',
  'VideoYoutube',
] as const;

const OPERASI_TULIS = new Set(['create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']);

type Delegasi = {
  findMany: (a?: unknown) => Promise<Record<string, unknown>[]>;
  count: (a?: unknown) => Promise<number>;
  createMany: (a: unknown) => Promise<{ count: number }>;
  deleteMany: (a?: unknown) => Promise<{ count: number }>;
};
const delegasi = (c: unknown, model: string) =>
  (c as Record<string, Delegasi>)[model.charAt(0).toLowerCase() + model.slice(1)];

function klienProduksi(): PrismaClient {
  const env = bacaBerkasEnv(readFileSync('.env', 'utf8'));
  let url = env.DATABASE_URL ?? '';
  if (refSupabase(url) !== PRODUKSI_REF) {
    console.error('✗ DATABASE_URL di .env bukan proyek produksi — tidak ada yang disalin.');
    process.exit(2);
  }
  if (!url.includes('pgbouncer=true')) url += (url.includes('?') ? '&' : '?') + 'pgbouncer=true';
  const { pasangUlang } = require('./_prisma-ulang.cjs') as { pasangUlang: (c: PrismaClient) => PrismaClient };
  return pasangUlang(new PrismaClient({ datasourceUrl: url, log: ['error'] })).$extends({
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          if (OPERASI_TULIS.has(operation)) throw new Error(`Produksi hanya dibaca — ${model}.${operation} ditolak.`);
          return query(args);
        },
      },
    },
  }) as unknown as PrismaClient;
}

async function main() {
  await pastikanPenanda(staging);
  const produksi = klienProduksi();
  const model = new Map(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));

  const sisa = {
    'sesi tes': await staging.testSession.count(),
    attempt: await staging.testAttempt.count(),
    'hasil tes': await staging.testResult.count(),
    'paket tes lowongan': await staging.positionTest.count(),
  };
  const ada = Object.entries(sisa).filter(([, n]) => n > 0);
  if (ada.length) {
    console.error(
      `✗ Staging masih berisi data yang merujuk tes lama (${ada.map(([k, n]) => `${k} ${n}`).join(', ')}).\n` +
        '  Kosongkan dulu: npm run staging:hapus-kandidat -- --hapus (dan lowongannya, kalau ada).',
    );
    process.exit(2);
  }

  const admin = await staging.hrdUser.findUniqueOrThrow({ where: { email: AKUN_UJI.admin.email }, select: { id: true } });

  // Baca semua dari produksi lebih dulu — tidak ada yang ditulis sebelum seluruh bacaan berhasil.
  const data = new Map<string, Record<string, unknown>[]>();
  for (const nama of URUTAN) data.set(nama, await delegasi(produksi, nama).findMany());

  const siapkan = (nama: string, b: Record<string, unknown>) => {
    const m = model.get(nama)!;
    const keHrd = new Set(m.fields.filter((f) => f.kind === 'object' && f.type === 'HrdUser').flatMap((f) => f.relationFromFields ?? []));
    const hasil: Record<string, unknown> = {};
    for (const f of m.fields) {
      if (f.kind === 'object') continue;
      let v = b[f.name];
      if (v !== null && v !== undefined && (keHrd.has(f.name) || /(Oleh|By)Id$/.test(f.name))) v = admin.id;
      if (f.type === 'Json' && v === null) v = Prisma.DbNull;
      hasil[f.name] = v;
    }
    return hasil;
  };

  console.log(`\nSalin PSIKOTES produksi (hanya dibaca) → STAGING ${process.env.STAGING_PROJECT_REF}\n`);
  console.log(`${'Tabel'.padEnd(18)} ${'produksi'.padStart(8)} ${'staging kini'.padStart(13)}`);
  for (const nama of URUTAN) {
    console.log(`${nama.padEnd(18)} ${String(data.get(nama)!.length).padStart(8)} ${String(await delegasi(staging, nama).count()).padStart(13)}`);
  }
  const aktif = data
    .get('TestDefinition')!
    .map((t) => `${t.code}${t.isActive ? '' : ' (mati)'}`)
    .join(', ');
  console.log(`\nTes di produksi: ${aktif}`);
  const normaAktif = data.get('NormTable')!.filter((n) => n.isActive).length;
  console.log(`Norma: ${data.get('NormTable')!.length} versi, ${normaAktif} berlaku.`);
  const ganti = data.get('GambarSoalCfit')!.filter((g) => g.asal === 'GANTI').length;
  if (ganti > 0) {
    console.log(`Gambar CFIT yang diganti lewat layar: ${ganti} — berkasnya di bucket produksi, TIDAK ikut tersalin.`);
  }

  if (!TULIS) {
    console.log('\nBELUM ADA YANG DITULIS. Ulangi dengan: npm run staging:salin-psikotes -- --tulis\n');
    return;
  }

  await staging.$transaction(
    async (tx) => {
      for (const nama of [...URUTAN].reverse()) await delegasi(tx, nama).deleteMany();
      for (const nama of URUTAN) {
        const baris = data.get(nama)!.map((b) => siapkan(nama, b));
        for (let i = 0; i < baris.length; i += 500) {
          await delegasi(tx, nama).createMany({ data: baris.slice(i, i + 500) });
        }
      }
    },
    { timeout: 600_000, maxWait: 30_000 },
  );

  console.log('\nHasil (staging sesudah disalin):');
  let cocok = true;
  for (const nama of URUTAN) {
    const n = await delegasi(staging, nama).count();
    const p = data.get(nama)!.length;
    if (n !== p) cocok = false;
    console.log(`  ${nama.padEnd(16)} ${n} ${n === p ? '✓' : `✗ (produksi ${p})`}`);
  }
  console.log(cocok ? '\n✓ Psikotes staging sekarang sama dengan produksi.\n' : '\n✗ Ada jumlah yang tidak cocok — periksa di atas.\n');
  if (!cocok) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => staging.$disconnect());
