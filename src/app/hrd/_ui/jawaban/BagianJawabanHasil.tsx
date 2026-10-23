'use client';

import { useState } from 'react';
import { BarisHitungUlang, useStatusHitungUlang } from './bersama';
import { TampilanJawaban } from './TampilanJawaban';
import { kelasTombol } from '../Tombol';

/**
 * Tampilan Jawaban di halaman hasil per tes (`/hrd/results/[id]`, M4) —
 * komponen yang SAMA dengan jendela Tinjau hasil, bukan salinan. Menggantikan
 * dua bagian lama di halaman itu ("Jawaban tiap soal / kontribusi" dan
 * "Jawaban asli kandidat"), termasuk salinan aturan benar/salah CFIT-nya.
 *
 * Status hitung ulang dibaca langsung; isi soalnya baru dimuat saat tombolnya
 * ditekan, sama seperti saklar di jendela Tinjau hasil.
 */
export function BagianJawabanHasil({
  resultId,
  summary,
  versiNorma,
  kraepelinKotak,
}: {
  resultId: string;
  summary: unknown;
  versiNorma: string | null;
  kraepelinKotak: boolean;
}) {
  const status = useStatusHitungUlang(resultId);
  const [buka, setBuka] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-zinc-50 px-3 py-2">
        <BarisHitungUlang status={status} satuan={kraepelinKotak ? 'soal tersimpan' : 'jawaban'} />
        <span className="text-meta text-tinta-redup">Hanya untuk HRD. Jawaban mentah tidak ikut terkirim ke user.</span>
      </div>
      {buka ? (
        <TampilanJawaban resultId={resultId} summary={summary} versiNorma={versiNorma} />
      ) : (
        <button type="button" onClick={() => setBuka(true)} className={kelasTombol('sekunder')}>
          Tampilkan jawaban per soal
        </button>
      )}
    </div>
  );
}
