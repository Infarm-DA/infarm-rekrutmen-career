import { prisma } from './prisma';
import { hitungKering } from './scoring/run';
import { pilihTafsirHasil } from './tafsir';
import { bandingkanHasil, type StatusHitungUlang } from './hitung-ulang-banding';

/**
 * Hitung ulang AUDIT satu hasil (M4, 23 Oktober 2026). **TIDAK PERNAH MENULIS.**
 *
 * Bedanya dengan "Hitung ulang" admin (`hitungUlangSatuHasil`, H7b): yang itu
 * menyimpan hasil baru; yang ini cuma menjalankan engine yang sama atas jawaban
 * yang tersimpan, dengan norma, rumus, dan versi tafsir MILIK hasil itu, lalu
 * membandingkan keluarannya dengan yang tersimpan. Jalurnya `hitungKering()` —
 * masukan dan engine yang sama persis dengan perhitungan yang disimpan.
 *
 * Keluaran engine ikut dikembalikan: tampilan Jawaban membaca status tiap soal
 * DARI SINI (rincian & kontribusi engine), bukan menghitungnya sendiri. Engine
 * tetap dijalankan walau hasilnya tidak bisa dibandingkan (simulasi, belum
 * dihitung) — jawabannya tetap bisa dibaca per soal.
 */
export async function hitungUlangAudit(resultId: string) {
  const r = await prisma.testResult.findUnique({
    where: { id: resultId },
    select: {
      status: true,
      testAttemptId: true,
      normTableId: true,
      formulaVersion: true,
      tafsirVersiId: true,
      summary: true,
      warnings: true,
      scores: {
        select: { dimension: true, scoreSet: true, rawScore: true, normedScore: true, category: true, categoryLabel: true, rank: true },
      },
      testAttempt: {
        select: {
          testDefinitionId: true,
          _count: { select: { responses: true } },
          testSession: { select: { simulasi: true } },
        },
      },
    },
  });
  if (!r) return null;

  const versi = await prisma.tafsirVersi
    .findMany({ where: { testDefinitionId: r.testAttempt.testDefinitionId }, select: { id: true, versi: true } })
    .catch(() => []);
  const tafsir = pilihTafsirHasil(versi, r.tafsirVersiId);

  let keluaran: Awaited<ReturnType<typeof hitungKering>> | null = null;
  let galat: string | null = null;
  try {
    keluaran = await hitungKering(r.testAttemptId, {
      ...(r.normTableId ? { normTableId: r.normTableId } : { tanpaNorma: true }),
      formulaVersion: r.formulaVersion,
      tafsirVersiId: tafsir?.id,
    });
  } catch (e) {
    galat = e instanceof Error ? e.message : 'perhitungan gagal';
  }

  const jumlahJawaban = r.testAttempt._count.responses;
  let status: StatusHitungUlang;
  if (r.testAttempt.testSession.simulasi) status = { status: 'TIDAK_BISA', sebab: 'sesi simulasi tidak pernah dinilai' };
  else if (r.status === 'PENDING_CALCULATION') status = { status: 'TIDAK_BISA', sebab: 'hasilnya belum dihitung' };
  else if (r.status === 'CALCULATION_FAILED') status = { status: 'TIDAK_BISA', sebab: 'perhitungan tersimpannya gagal' };
  else if (!keluaran) status = { status: 'TIDAK_BISA', sebab: `engine galat — ${galat}` };
  else
    status = bandingkanHasil(
      { summary: r.summary, warnings: r.warnings, skor: r.scores },
      { summary: keluaran.summary, warnings: keluaran.warnings, skor: keluaran.finalScores },
      jumlahJawaban,
    );

  return { status, keluaran };
}
