import { Prisma, ResultStatus } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Hasil psikotes yang DIBEKUKAN saat dikirim ke user (keputusan HRD
 * 21 Oktober 2026) — HANYA SERVER.
 *
 * Sejak norma bisa diubah dari layar dan hasil lama bisa dihitung ulang, "hasil
 * terkini" bisa berarti angka yang berbeda dari yang sudah dibacakan ke user,
 * tanpa satu pun tanda di halaman user. Karena itu yang dibaca halaman user
 * adalah SALINAN saat dikirim (`hasil_terkirim`), dan salinan itu hanya berubah
 * kalau HRD memilih "perbarui juga hasil yang sudah dikirim" saat hitung ulang.
 *
 * Halaman hasil HRD tetap membaca hasil terkini, dan menampilkan salinan user
 * di sebelahnya kalau keduanya berbeda.
 */

/** Hasil yang boleh dibekukan: sudah punya angka. Yang gagal/menunggu belum. */
export const STATUS_BISA_BEKU: ResultStatus[] = [
  ResultStatus.CALCULATED,
  ResultStatus.CONFIRMED,
  ResultStatus.FLAGGED_FOR_PSYCHOLOGIST,
];

const SALINAN = {
  id: true,
  summary: true,
  warnings: true,
  normTableId: true,
  tafsirVersiId: true,
  formulaVersion: true,
  calculationRun: true,
  calculatedAt: true,
} satisfies Prisma.TestResultSelect;

type Klien = Prisma.TransactionClient | typeof prisma;

function isiSalinan(r: Prisma.TestResultGetPayload<{ select: typeof SALINAN }>) {
  return {
    summary: r.summary ?? Prisma.JsonNull,
    warnings: r.warnings ?? Prisma.JsonNull,
    normTableId: r.normTableId,
    tafsirVersiId: r.tafsirVersiId,
    formulaVersion: r.formulaVersion,
    calculationRun: r.calculationRun,
    calculatedAt: r.calculatedAt,
  };
}

/**
 * Membekukan hasil psikotes satu sesi ke satu tautan — dipanggil sesudah surat
 * hasilnya BENAR-BENAR terkirim (titik yang sama dengan `lastSentAt`).
 *
 * Yang sudah beku DIBIARKAN: user sudah membacanya, dan pengiriman berikutnya
 * (misalnya karena ujian tulis baru masuk) tidak boleh diam-diam mengganti angka
 * psikotes yang dulu dibacakan. Yang baru — tes yang selesai sesudah kiriman
 * terakhir — disisipkan. Mengembalikan jumlah yang baru dibekukan.
 */
/**
 * Hasil milik satu sesi: attempt-nya sendiri, ATAU attempt lamaran lama yang dirujuk sesi
 * itu (hasil psikotes lama dipakai, 27 November 2026). Hasil lama tidak diubah; yang
 * dibekukan untuk tautan ini salinannya, seperti hasil lain.
 */
function milikSesi(ids: string[]) {
  return { OR: [{ testSessionId: { in: ids } }, { dipakaiOleh: { some: { testSessionId: { in: ids } } } }] };
}

export async function bekukanHasilTautan(
  klien: Klien,
  args: { resultLinkId: string; testSessionId: string; sumber: 'KIRIM' | 'PINDAHAN' },
): Promise<number> {
  const hasil = await klien.testResult.findMany({
    where: { testAttempt: milikSesi([args.testSessionId]), status: { in: STATUS_BISA_BEKU } },
    select: SALINAN,
  });
  const dibuat = hasil.length
    ? await klien.hasilTerkirim.createMany({
        data: hasil.map((r) => ({
          resultLinkId: args.resultLinkId,
          testResultId: r.id,
          sumber: args.sumber,
          ...isiSalinan(r),
        })),
        skipDuplicates: true,
      })
    : { count: 0 };
  await klien.resultLink.updateMany({
    where: { id: args.resultLinkId, dibekukanPada: null },
    data: { dibekukanPada: new Date() },
  });
  return dibuat.count;
}

/**
 * Mengganti salinan user satu hasil dengan angka terkininya — HANYA dari hitung
 * ulang norma yang memilih "perbarui juga hasil yang sudah dikirim".
 * Mengembalikan berapa salinan (= berapa tautan user) yang ikut berubah.
 */
export async function perbaruiSalinanTerkirim(testResultId: string, olehId: string): Promise<number> {
  const r = await prisma.testResult.findUnique({ where: { id: testResultId }, select: SALINAN });
  if (!r) return 0;
  const out = await prisma.hasilTerkirim.updateMany({
    where: { testResultId },
    data: { ...isiSalinan(r), sumber: 'HITUNG_ULANG', diperbaruiPada: new Date(), diperbaruiOlehId: olehId },
  });
  return out.count;
}

/**
 * Per tautan: berapa hasil psikotes yang sudah beku, dan berapa yang BELUM
 * padahal sudah punya angka. Bahan `bagianSudahSampai()` untuk tautan yang
 * sudah memakai pembekuan — "ada yang baru" = ada hasil yang belum beku.
 *
 * Tautan lama (`dibekukanPada` kosong) tidak dikembalikan: aturannya tetap
 * aturan waktu yang lama sampai skrip pemindahan dijalankan.
 */
export async function hitungBekuPerTautan(
  tautan: { id: string; testSessionId: string; dibekukanPada: Date | null }[],
): Promise<Map<string, { beku: number; belumBeku: number }>> {
  const peta = new Map<string, { beku: number; belumBeku: number }>();
  const beku = tautan.filter((t) => t.dibekukanPada);
  if (beku.length === 0) return peta;

  const [baris, hasil] = await Promise.all([
    prisma.hasilTerkirim.findMany({
      where: { resultLinkId: { in: beku.map((t) => t.id) } },
      select: { resultLinkId: true, testResultId: true },
    }),
    prisma.testResult.findMany({
      where: {
        testAttempt: milikSesi([...new Set(beku.map((t) => t.testSessionId))]),
        status: { in: STATUS_BISA_BEKU },
      },
      select: { id: true, testAttempt: { select: { testSessionId: true, dipakaiOleh: { select: { testSessionId: true } } } } },
    }),
  ]);
  for (const t of beku) {
    const sudah = new Set(baris.filter((b) => b.resultLinkId === t.id).map((b) => b.testResultId));
    const punyaSesi = hasil.filter(
      (h) => h.testAttempt.testSessionId === t.testSessionId || h.testAttempt.dipakaiOleh.some((d) => d.testSessionId === t.testSessionId),
    );
    peta.set(t.id, {
      beku: sudah.size,
      belumBeku: punyaSesi.filter((h) => !sudah.has(h.id)).length,
    });
  }
  return peta;
}

/**
 * Salinan user satu hasil — untuk halaman hasil HRD ("dilihat user" di sebelah
 * "sekarang") dan jendela Tinjau hasil. Hanya yang BERBEDA dari hasil terkini
 * yang perlu ditampilkan berdampingan; pemanggil yang memutuskannya lewat
 * `bedaDariSekarang`.
 */
export async function salinanUntukHasil(testResultId: string) {
  const [r, salinan] = await Promise.all([
    prisma.testResult.findUnique({
      where: { id: testResultId },
      select: { normTableId: true, tafsirVersiId: true, calculationRun: true },
    }),
    prisma.hasilTerkirim.findMany({
      where: { testResultId },
      orderBy: { dibekukanPada: 'asc' },
      select: {
        id: true,
        summary: true,
        normTableId: true,
        tafsirVersiId: true,
        calculationRun: true,
        calculatedAt: true,
        sumber: true,
        dibekukanPada: true,
        diperbaruiPada: true,
        diperbaruiOlehId: true,
        normTable: { select: { name: true, version: true, effectiveFrom: true, createdAt: true } },
        tafsirVersi: { select: { versi: true } },
        resultLink: { select: { nama: true, email: true, lastSentAt: true } },
      },
    }),
  ]);
  return salinan.map((s) => ({
    ...s,
    bedaDariSekarang:
      !!r &&
      (s.normTableId !== r.normTableId || s.tafsirVersiId !== r.tafsirVersiId || s.calculationRun !== r.calculationRun),
  }));
}
