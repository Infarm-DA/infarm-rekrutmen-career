/**
 * UJI BEBAN — langkah 1: menyiapkan bahan. SEMENTARA, tidak di-commit.
 *
 *   npx tsx scripts/_uji-siapkan.ts --keluar <folder> [--jumlah 10]
 *
 * Membuat N sesi tes sungguhan (tanpa email — jalur yang sama dengan
 * `npm run link`), lalu menyalin daftar soal + pilihan ke JSON supaya skrip
 * kandidat tidak perlu membaca database (yang dibaca kandidat sungguhan adalah
 * halaman, dan halaman itu tetap dimuat skripnya). Juga mencatat potret
 * database "sebelum": ukuran & total pg_stat_statements.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createTestSession } from '../src/lib/sessions';
import { prisma } from '../src/lib/prisma';

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i === -1 ? undefined : process.argv[i + 1];
};

const PAKET = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'];

export async function potretDb() {
  const [ukuran] = await prisma.$queryRawUnsafe<{ b: bigint }[]>(
    'select pg_database_size(current_database()) as b',
  );
  const [stat] = await prisma.$queryRawUnsafe<{ calls: number; rows: number; ms: number; blks: number }[]>(
    `select coalesce(sum(calls),0)::float8 calls, coalesce(sum(rows),0)::float8 rows,
            coalesce(sum(total_exec_time),0)::float8 ms,
            coalesce(sum(shared_blks_hit + shared_blks_read),0)::float8 blks
       from pg_stat_statements`,
  );
  return { waktu: new Date().toISOString(), ukuranByte: Number(ukuran.b), ...stat };
}

async function main() {
  const keluar = arg('keluar');
  if (!keluar) throw new Error('--keluar <folder> wajib');
  const jumlah = Number(arg('jumlah') ?? 10);
  mkdirSync(keluar, { recursive: true });

  const sebelum = await potretDb();

  const sesi: { id: string; token: string; email: string; nama: string }[] = [];
  for (let i = 1; i <= jumlah; i++) {
    const email = `uji.beban.${i}@example.com`;
    const { session, link } = await createTestSession({ testCodes: PAKET, invitedEmail: email, validForDays: 2 });
    const token = link.split('/t/')[1];
    sesi.push({ id: session.id, token, email, nama: `Uji Beban ${String(i).padStart(2, '0')}` });
  }

  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: { in: sesi.map((s) => s.id) } },
    select: { id: true, testSessionId: true, sequence: true, testDefinition: { select: { code: true } } },
    orderBy: { sequence: 'asc' },
  });

  const defs = await prisma.testDefinition.findMany({
    where: { code: { in: PAKET } },
    select: {
      code: true,
      config: true,
      items: {
        select: { id: true, itemNumber: true, payload: true, options: { select: { optionKey: true } } },
        orderBy: { itemNumber: 'asc' },
      },
    },
  });

  const soal: Record<string, unknown> = {};
  for (const d of defs) {
    soal[d.code] = {
      config: d.config,
      items: d.items.map((it) => ({
        id: it.id,
        itemNumber: it.itemNumber,
        bagian: (it.payload as { bagian?: number } | null)?.bagian ?? null,
        opsi: it.options.map((o) => o.optionKey),
      })),
    };
  }

  // Contoh lampiran CV dari lamaran sungguhan, untuk mengukur biaya MEMBUKA CV
  // (hanya dibuka & dihitung bytenya, isinya tidak disimpan).
  const lampiran = await prisma.applicationAttachment.findMany({
    select: { id: true, applicationId: true, sizeBytes: true, mimeType: true },
    where: { mimeType: { contains: 'pdf' }, imapPartId: { not: null } },
    orderBy: { application: { receivedAt: 'desc' } },
    take: 20,
  });

  // Satu lowongan aktif untuk lamaran uji (LOLOS_CV / PINDAH_INTERVIEW butuh pemetaan).
  const posisi = await prisma.position.findFirst({
    where: { isActive: true },
    select: { id: true, name: true },
    orderBy: { createdAt: 'desc' },
  });

  // Perkiraan isi tab "Belum screening" (status NEW tanpa sesi) untuk menelusuri halamannya.
  const jumlahBelumScreening = await prisma.application.count({ where: { status: 'NEW', testSessionId: null } });

  writeFileSync(
    join(keluar, 'bahan.json'),
    JSON.stringify(
      {
        dibuat: new Date().toISOString(),
        sesi: sesi.map((s) => ({
          ...s,
          attempts: attempts.filter((a) => a.testSessionId === s.id).map((a) => ({ id: a.id, code: a.testDefinition.code })),
        })),
        soal,
        lampiran,
        posisi,
        jumlahBelumScreening,
        dbSebelum: sebelum,
      },
      null,
      2,
    ),
  );
  console.log(`Siap: ${sesi.length} sesi, ${lampiran.length} contoh lampiran. Sesi id:`);
  for (const s of sesi) console.log(' ', s.id);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
