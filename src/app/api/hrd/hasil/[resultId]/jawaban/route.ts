import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { hitungUlangAudit } from '@/lib/hitung-ulang-audit';
import { susunJawaban, type DataJawaban } from '@/lib/jawaban-audit';
import { versiPembuatSoal } from '@/lib/kraepelin-soal';
import { bankDariKode } from '@/lib/cfit-gambar';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Tampilan JAWABAN satu hasil tes untuk HRD (M4, 23 Oktober 2026).
 *
 * `?isi=status` → hanya baris status hitung ulang (dibaca saat tab tes dibuka).
 * Tanpa itu → soal, jawaban mentah, dan status tiap soal (dibaca saat saklar
 * "Jawaban" ditekan).
 *
 * **HANYA HRD yang login** — `getApiHrdUser()` membaca peran & status akun dari
 * database, bukan dari token. Isinya rahasia: jawaban mentah, kunci CFIT, dan
 * kotak Kraepelin. Route ini tidak dipakai `/u`, `/s`, surat, atau "Kirim hasil
 * ke user", dan select kiriman ke user tidak menyentuh apa pun dari sini.
 * Gambar CFIT TIDAK ikut — tampilannya memanggil route gambar HRD yang sudah ada.
 * Benih Kraepelin tidak pernah ikut; yang ikut cuma versi pembuat soalnya.
 *
 * TIDAK PERNAH MENULIS. Engine dijalankan ulang lewat `hitungUlangAudit()`.
 */
export async function GET(req: Request, props: { params: Promise<{ resultId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const hasil = await hitungUlangAudit(params.resultId);
  if (!hasil) return NextResponse.json({ message: 'Hasil tidak ditemukan.' }, { status: 404 });

  if (new URL(req.url).searchParams.get('isi') === 'status') {
    return NextResponse.json({ hitungUlang: hasil.status });
  }
  if (!hasil.keluaran) {
    return NextResponse.json({ hitungUlang: hasil.status, jawaban: { jenis: 'LAIN' } } satisfies DataJawaban);
  }

  const attempt = await prisma.testResult.findUniqueOrThrow({ where: { id: params.resultId } }).testAttempt({
    select: {
      soalSeed: true,
      testDefinition: { select: { code: true, type: true, scoringMethod: true } },
      responses: { select: { itemNumber: true, timeSpentMs: true, isLate: true, answeredAt: true } },
      sections: { select: { bagian: true, startedAt: true, durationSeconds: true } },
    },
  });
  if (!attempt) return NextResponse.json({ message: 'Hasil tidak ditemukan.' }, { status: 404 });

  const pengantar =
    attempt.testDefinition.type === 'BELBIN'
      ? await prisma.testItem.findMany({
          where: { testDefinition: { code: attempt.testDefinition.code }, isActive: true },
          select: { itemNumber: true, prompt: true },
        })
      : [];

  const k = hasil.keluaran;
  const jawaban = susunJawaban({
    bankCfit: bankDariKode(attempt.testDefinition.code),
    jenisTes: attempt.testDefinition.type,
    metodeScoring: attempt.testDefinition.scoringMethod,
    versiSoal: versiPembuatSoal(attempt.soalSeed),
    masukan: k.masukan,
    summary: k.summary,
    contributions: k.contributions,
    calculationSteps: k.calculationSteps,
    tambahan: {
      waktu: new Map(
        attempt.responses.map((r) => [r.itemNumber, { ms: r.timeSpentMs, terlambat: r.isLate, pada: r.answeredAt.toISOString() }]),
      ),
      pengantar: new Map(pengantar.map((p) => [p.itemNumber, p.prompt])),
      bagianCfit: new Map(attempt.sections.map((s) => [s.bagian, { mulaiPada: s.startedAt.toISOString(), detik: s.durationSeconds }])),
    },
  });

  return NextResponse.json({ hitungUlang: hasil.status, jawaban } satisfies DataJawaban);
}
