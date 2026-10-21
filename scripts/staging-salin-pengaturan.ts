/**
 * Menyalin PENGATURAN produksi ke staging — supaya uji di staging memakai
 * susunan yang sama dengan yang dipakai HRD sungguhan (21 Oktober 2026).
 *
 *   npm run staging:salin-pengaturan            lihat dulu, TANPA menulis
 *   npm run staging:salin-pengaturan -- --tulis salin
 *
 * Yang disalin (dan HANYA ini): video YouTube, departemen, jenis form, naskah
 * SoW, form (prescreening, data diri, tes teknis) + pertanyaannya, lowongan +
 * paket tes + pemetaan form, user peminta, template pesan, template WA.
 * Pengaturan staging yang lama untuk tabel-tabel itu DIGANTI seluruhnya.
 * Bank soal, norma, dan definisi tes tidak disalin — keduanya sudah diperiksa
 * sama (berasal dari berkas repo); akun HRD staging tidak disentuh.
 *
 * TIDAK ADA DATA PELAMAR yang disalin, dan tiga pengaman:
 *  - PRODUKSI HANYA DIBACA: kliennya menolak setiap operasi tulis.
 *  - EMAIL USER PEMINTA DIGANTI `user.N@contoh.test` (namanya tetap):
 *    staging bisa mengirim langsung (email B), dan manajer sungguhan tidak
 *    boleh menerima surat uji.
 *  - Staging tidak boleh punya data kandidat yang MENUNJUK pengaturan lama
 *    (lamaran yang sudah dipetakan, sesi tes, tautan screening/hasil) — ia akan
 *    putus. Lamaran yang belum dipetakan (mis. baru ditarik dari email B)
 *    dibiarkan. Kalau ditolak: `npm run staging:hapus-kandidat -- --hapus`.
 *
 * Rujukan ke akun HRD produksi (dibuat/diubah oleh) diganti akun admin
 * staging — akun produksi tidak ada di staging.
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
  'Departemen',
  'JenisFormScreening',
  'AgreementDoc',
  'ScreeningForm',
  'ScreeningQuestion',
  'Position',
  'PositionTest',
  'PositionScreeningForm',
  'PositionUser',
  'TemplateKiriman',
  'TemplateWa',
] as const;
/** Model yang punya `akarId` ke dirinya sendiri — akar disisipkan lebih dulu, dihapus terakhir. */
const BERAKAR = new Set(['AgreementDoc', 'ScreeningForm']);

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

  // Data kandidat yang MENUNJUK pengaturan lama akan putus. Lamaran yang
  // belum dipetakan (mis. baru ditarik dari email B) tidak menunjuk apa pun —
  // dibiarkan, lalu dipetakan HRD ke lowongan yang baru disalin.
  const sisa = {
    'lamaran yang sudah dipetakan ke lowongan': await staging.application.count({ where: { positionId: { not: null } } }),
    'sesi tes': await staging.testSession.count(),
    'tautan screening': await staging.screeningSubmission.count(),
    'tautan hasil': await staging.resultLink.count(),
  };
  const ada = Object.entries(sisa).filter(([, n]) => n > 0);
  if (ada.length) {
    console.error(
      `✗ Staging masih berisi data kandidat (${ada.map(([k, n]) => `${k} ${n}`).join(', ')}).\n` +
        '  Kosongkan dulu: npm run staging:hapus-kandidat -- --hapus --mailbox',
    );
    process.exit(2);
  }

  const admin = await staging.hrdUser.findUniqueOrThrow({ where: { email: AKUN_UJI.admin.email }, select: { id: true } });

  // Baca semua dari produksi lebih dulu — tidak ada yang ditulis sebelum seluruh bacaan berhasil.
  const data = new Map<string, Record<string, unknown>[]>();
  for (const nama of URUTAN) {
    let baris = await delegasi(produksi, nama).findMany();
    if (BERAKAR.has(nama)) baris = [...baris.filter((b) => b.akarId === null), ...baris.filter((b) => b.akarId !== null)];
    data.set(nama, baris);
  }
  const video = await produksi.videoYoutube.findMany();

  let nomorUser = 0;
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
    if (nama === 'PositionUser') {
      nomorUser += 1;
      hasil.email = `user.${nomorUser}@contoh.test`;
    }
    return hasil;
  };

  console.log(`\nSalin pengaturan PRODUKSI (hanya dibaca) → STAGING ${process.env.STAGING_PROJECT_REF}\n`);
  console.log(`${'Tabel'.padEnd(24)} ${'produksi'.padStart(8)} ${'staging kini'.padStart(13)}`);
  for (const nama of URUTAN) {
    console.log(`${nama.padEnd(24)} ${String(data.get(nama)!.length).padStart(8)} ${String(await delegasi(staging, nama).count()).padStart(13)}`);
  }
  console.log(`${'VideoYoutube (terisi)'.padEnd(24)} ${String(video.filter((v) => v.tautan).length).padStart(8)} ${String(await staging.videoYoutube.count({ where: { tautan: { not: null } } })).padStart(13)}`);
  console.log(`\nEmail user peminta diganti user.N@contoh.test (${data.get('PositionUser')!.length} orang).`);

  if (!TULIS) {
    console.log('\nBELUM ADA YANG DITULIS. Ulangi dengan: npm run staging:salin-pengaturan -- --tulis\n');
    return;
  }

  await staging.$transaction(
    async (tx) => {
      for (const nama of [...URUTAN].reverse()) {
        if (BERAKAR.has(nama)) await delegasi(tx, nama).deleteMany({ where: { akarId: { not: null } } });
        await delegasi(tx, nama).deleteMany();
      }
      for (const nama of URUTAN) {
        const baris = data.get(nama)!.map((b) => siapkan(nama, b));
        for (let i = 0; i < baris.length; i += 200) {
          await delegasi(tx, nama).createMany({ data: baris.slice(i, i + 200) });
        }
      }
      for (const v of video) {
        await tx.videoYoutube.updateMany({ where: { kunci: v.kunci }, data: { tautan: v.tautan } });
      }
    },
    { timeout: 120_000, maxWait: 30_000 },
  );

  console.log('\nHasil (staging sesudah disalin):');
  let cocok = true;
  for (const nama of URUTAN) {
    const n = await delegasi(staging, nama).count();
    const p = data.get(nama)!.length;
    if (n !== p) cocok = false;
    console.log(`  ${nama.padEnd(22)} ${n} ${n === p ? '✓' : `✗ (produksi ${p})`}`);
  }
  console.log(cocok ? '\n✓ Pengaturan staging sekarang sama dengan produksi.\n' : '\n✗ Ada jumlah yang tidak cocok — periksa di atas.\n');
  if (!cocok) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => staging.$disconnect());
