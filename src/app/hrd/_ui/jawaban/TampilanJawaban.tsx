'use client';

import { useDataJawaban } from './bersama';
import { JawabanCfit, type SaringCfit } from './JawabanCfit';
import { JawabanKraepelin } from './JawabanKraepelin';
import { JawabanPapi } from './JawabanPapi';
import { JawabanDisc } from './JawabanDisc';
import { JawabanBelbin } from './JawabanBelbin';

export type SaringAwal = { cfit?: SaringCfit; papiFaktor?: string | null };

/**
 * Tampilan JAWABAN satu hasil tes (M4, 23 Oktober 2026) — SATU komponen, dipakai
 * jendela Tinjau hasil di Progress rekrutmen DAN halaman hasil per tes.
 *
 * HRD login saja. Tidak pernah dipakai `/u` (halaman user tidak mengimpornya,
 * dan route datanya menuntut sesi HRD).
 */
export function TampilanJawaban({
  resultId,
  saringAwal,
  summary,
  versiNorma,
}: {
  resultId: string;
  saringAwal?: SaringAwal;
  /** Ringkasan tersimpan — angka skala Kraepelin di kepala tampilan. */
  summary?: unknown;
  versiNorma?: string | null;
}) {
  const muat = useDataJawaban(resultId);
  if (muat.keadaan === 'memuat') return <p className="py-8 text-center text-isi text-tinta-redup">Membaca jawaban dan soalnya…</p>;
  if (muat.keadaan === 'galat')
    return <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{muat.pesan}</p>;

  const { jawaban, hitungUlang } = muat.data;
  const s = (summary ?? {}) as Record<string, unknown>;
  switch (jawaban.jenis) {
    case 'CFIT':
      return <JawabanCfit data={jawaban} saringAwal={saringAwal?.cfit} />;
    case 'KRAEPELIN_KOTAK':
      return (
        <JawabanKraepelin
          data={jawaban}
          hitungUlang={hitungUlang}
          skor={{
            kecepatan: typeof s.skorKecepatan === 'number' ? s.skorKecepatan : null,
            ketelitian: typeof s.skorKetelitian === 'number' ? s.skorKetelitian : null,
            versiNorma: versiNorma ?? null,
          }}
        />
      );
    case 'PAPI':
      return <JawabanPapi data={jawaban} faktorAwal={saringAwal?.papiFaktor ?? null} />;
    case 'DISC':
      return <JawabanDisc data={jawaban} />;
    case 'BELBIN':
      return <JawabanBelbin data={jawaban} />;
    default:
      return (
        <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-isi text-zinc-700">
          Tampilan jawaban per soal belum tersedia untuk tes ini
          {hitungUlang.status === 'TIDAK_BISA' ? ` (${hitungUlang.sebab})` : ''}.
        </p>
      );
  }
}
