/**
 * cek:hitung-ulang — setiap hasil tes di STAGING dihitung ulang dari jawaban
 * tersimpan memakai fungsi skor aplikasi, lalu dibandingkan dengan yang
 * tersimpan (M4, 23 Oktober 2026). Pembandingnya `hitungUlangAudit()` — fungsi
 * yang sama dengan baris status di tampilan Jawaban.
 *
 *   npm run cek:hitung-ulang
 *
 * Dua bagian:
 *   1. seluruh hasil sungguhan (bukan simulasi) yang sudah dihitung → COCOK;
 *   2. KASUS RUSAK: untuk satu hasil per tes, satu jawaban diubah di salinan
 *      MEMORI lalu engine dijalankan ulang, dan satu angka ringkasan tersimpan
 *      diubah di memori — keduanya wajib terbaca TIDAK COCOK. Pembanding yang
 *      tidak pernah bisa bilang "tidak cocok" tidak membuktikan apa pun.
 *
 * STAGING SAJA (`_staging-env` impor pertama), dan TIDAK PERNAH MENULIS: client
 * Prisma di skrip ini menolak setiap operasi tulis, dipasang ke
 * `globalThis.prisma` sebelum pustaka diimpor (pola `cek:konsistensi`).
 */
import './_staging-env';
import { PrismaClient } from '@prisma/client';
import { pastikanPenanda } from './_staging';

const TULIS = new Set(['create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']);
const dasar = new PrismaClient({ log: ['error'] });
const bacaSaja = dasar.$extends({
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (TULIS.has(operation)) throw new Error(`cek:hitung-ulang menolak ${model}.${operation} — skrip ini baca saja`);
        return query(args);
      },
    },
  },
  client: {
    $executeRaw: () => {
      throw new Error('cek:hitung-ulang menolak $executeRaw — skrip ini baca saja');
    },
    $executeRawUnsafe: () => {
      throw new Error('cek:hitung-ulang menolak $executeRawUnsafe — skrip ini baca saja');
    },
  },
});
(globalThis as unknown as { prisma: unknown }).prisma = bacaSaja;
const prisma = bacaSaja as unknown as PrismaClient;

/** Satu jawaban diubah supaya hasilnya pasti bergeser — di salinan, bukan di database. */
function rusakkanSatuJawaban(metode: string, items: { itemNumber: number; options: { optionKey: string }[] }[], r: { itemNumber: number; answer: unknown }) {
  const a = r.answer as Record<string, unknown>;
  const opsi = items.find((i) => i.itemNumber === r.itemNumber)?.options.map((o) => o.optionKey) ?? [];
  const lain = (k: unknown) => opsi.find((o) => o !== k) ?? null;
  switch (metode) {
    case 'PAPI_PAIRED_COMPARISON':
      return { choice: lain(a.choice) };
    case 'DISC_FORCED_CHOICE':
      return { most: a.least, least: a.most };
    case 'BELBIN_POINT_ALLOCATION': {
      const al = { ...(a.allocations as Record<string, number>) };
      const [dari] = Object.keys(al);
      const ke = opsi.find((o) => !(o in al)) ?? opsi.find((o) => o !== dari)!;
      al[ke] = (al[ke] ?? 0) + al[dari];
      delete al[dari];
      return { allocations: al };
    }
    case 'CFIT_IQ': {
      const p = Array.isArray(a.pilihan) ? a.pilihan : a.pilihan ? [a.pilihan] : [];
      return { pilihan: p.length ? [lain(p[0])] : [opsi[0]] };
    }
    case 'KRAEPELIN_GRID_ACCURACY':
      return typeof a.angka === 'number' ? { angka: (a.angka + 1) % 10 } : { pindah: true };
    default:
      return null;
  }
}

async function main() {
  await pastikanPenanda(prisma);
  const { hitungUlangAudit } = await import('../src/lib/hitung-ulang-audit');
  const { bandingkanHasil } = await import('../src/lib/hitung-ulang-banding');
  const { getScoringEngine } = await import('../src/lib/scoring/registry');

  const hasil = await prisma.testResult.findMany({
    where: { status: { in: ['CALCULATED', 'CONFIRMED', 'FLAGGED_FOR_PSYCHOLOGIST'] }, testAttempt: { testSession: { simulasi: false } } },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      formulaVersion: true,
      summary: true,
      warnings: true,
      scores: { select: { dimension: true, scoreSet: true, rawScore: true, normedScore: true, category: true, categoryLabel: true, rank: true } },
      testAttempt: { select: { testDefinition: { select: { code: true, scoringMethod: true } } } },
    },
  });

  let gagal = 0;
  const rekap = new Map<string, { cocok: number; tidak: number; tidakBisa: number }>();
  const contohRusak = new Map<string, (typeof hasil)[number]>();

  console.log(`1. Hitung ulang ${hasil.length} hasil (bukan simulasi, sudah dihitung)`);
  for (const r of hasil) {
    const kode = r.testAttempt.testDefinition.code;
    const rek = rekap.get(kode) ?? { cocok: 0, tidak: 0, tidakBisa: 0 };
    rekap.set(kode, rek);
    const a = await hitungUlangAudit(r.id);
    const s = a!.status;
    if (s.status === 'COCOK') {
      rek.cocok++;
      if (!contohRusak.has(kode)) contohRusak.set(kode, r);
    } else {
      gagal++;
      if (s.status === 'TIDAK_COCOK') rek.tidak++;
      else rek.tidakBisa++;
      console.log(`  ✗ ${kode} hasil ${r.id.slice(0, 8)}: ${s.status === 'TIDAK_COCOK' ? s.selisih.join(' | ') : s.sebab}`);
    }
  }
  for (const [kode, r] of rekap) console.log(`  ${r.tidak + r.tidakBisa === 0 ? '✓' : '✗'} ${kode}: cocok ${r.cocok} · tidak cocok ${r.tidak} · tidak bisa ${r.tidakBisa}`);

  console.log('\n2. Kasus rusak (salinan di memori) wajib terbaca TIDAK COCOK');
  if (contohRusak.size === 0) {
    gagal++;
    console.log('  ✗ tidak ada satu pun hasil cocok untuk dirusak — jalankan uji 07 lebih dulu');
  }
  for (const [kode, r] of contohRusak) {
    const k = (await hitungUlangAudit(r.id))!.keluaran!;
    const tersimpan = { summary: r.summary, warnings: r.warnings, skor: r.scores };
    const engine = getScoringEngine(r.testAttempt.testDefinition.scoringMethod, r.formulaVersion);

    // (a) jawaban diubah. CFIT & Kraepelin: jawaban yang DIHITUNG BENAR oleh
    // engine (kontribusi bernilai 1) — salah diganti salah lain memang tidak
    // menggeser skor apa pun, dan terbaca cocok dengan benar.
    const benarPer = new Set(k.contributions.filter((c) => c.value === 1).map((c) => c.itemNumber));
    const bisaDirusak = (x: (typeof k.masukan.responses)[number]) =>
      rusakkanSatuJawaban(r.testAttempt.testDefinition.scoringMethod, k.masukan.items, x) !== null;
    const target =
      k.masukan.responses.find((x) => bisaDirusak(x) && (['CFIT_IQ', 'KRAEPELIN_GRID_ACCURACY'].includes(r.testAttempt.testDefinition.scoringMethod) ? benarPer.has(x.itemNumber) : true));
    if (!target) {
      gagal++;
      console.log(`  ✗ ${kode}: tidak ada jawaban yang bisa dirusak`);
      continue;
    }
    const masukanRusak = {
      ...k.masukan,
      responses: k.masukan.responses.map((x) =>
        x === target ? { ...x, answer: rusakkanSatuJawaban(r.testAttempt.testDefinition.scoringMethod, k.masukan.items, x) } : x,
      ),
    };
    const out = engine(masukanRusak);
    const a = bandingkanHasil(tersimpan, { summary: out.summary, warnings: out.warnings, skor: out.finalScores }, masukanRusak.responses.length);
    if (a.status === 'TIDAK_COCOK') console.log(`  ✓ ${kode}: jawaban soal ${target.itemNumber} diubah → tidak cocok (${a.selisih[0]})`);
    else {
      gagal++;
      console.log(`  ✗ ${kode}: jawaban soal ${target.itemNumber} diubah tapi terbaca ${a.status}`);
    }

    // (b) ringkasan tersimpan diubah
    const skorRusak = r.scores.map((x, i) => (i === 0 ? { ...x, rawScore: x.rawScore + 1 } : x));
    const b = bandingkanHasil({ ...tersimpan, skor: skorRusak }, { summary: k.summary, warnings: k.warnings, skor: k.finalScores }, 0);
    if (b.status === 'TIDAK_COCOK') console.log(`  ✓ ${kode}: skor tersimpan diubah → tidak cocok (${b.selisih[0]})`);
    else {
      gagal++;
      console.log(`  ✗ ${kode}: skor tersimpan diubah tapi terbaca ${b.status}`);
    }
  }

  console.log(gagal === 0 ? '\nBERES — seluruh hasil cocok, dan kerusakan terdeteksi.' : `\nGAGAL — ${gagal} pemeriksaan.`);
  process.exitCode = gagal === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => dasar.$disconnect());
