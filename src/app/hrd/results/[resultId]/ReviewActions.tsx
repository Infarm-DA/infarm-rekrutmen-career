'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ResultStatus } from '@prisma/client';
import { kelasTombol } from '../../_ui/Tombol';

export default function ReviewActions({
  resultId,
  status,
}: {
  resultId: string;
  status: ResultStatus;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: 'CONFIRMED_CORRECT' | 'FLAGGED_FOR_PSYCHOLOGIST' | 'RECALCULATED') {
    const note =
      action === 'FLAGGED_FOR_PSYCHOLOGIST'
        ? window.prompt('Catatan untuk SPV HRD (opsional):') ?? ''
        : '';

    setBusy(action);
    setError(null);
    const endpoint =
      action === 'RECALCULATED'
        ? `/api/hrd/results/${resultId}/recalculate`
        : `/api/hrd/results/${resultId}/review`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? 'Gagal menyimpan tindakan.');
      setBusy(null);
      return;
    }
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => act('CONFIRMED_CORRECT')}
          disabled={busy !== null || status === 'CONFIRMED'}
          className={kelasTombol('utama', 'sedang')}
        >
          {status === 'CONFIRMED' ? 'Sudah dikonfirmasi' : 'Konfirmasi hasil benar'}
        </button>
        <button
          onClick={() => act('FLAGGED_FOR_PSYCHOLOGIST')}
          disabled={busy !== null || status === 'FLAGGED_FOR_PSYCHOLOGIST'}
          className={kelasTombol('sekunder', 'sedang')}
        >
          Tandai untuk review SPV HRD
        </button>
        <button
          onClick={() => act('RECALCULATED')}
          disabled={busy !== null}
          className={kelasTombol('sekunder', 'sedang')}
        >
          {status === 'PENDING_CALCULATION' || status === 'CALCULATION_FAILED'
            ? 'Hitung skor'
            : 'Hitung ulang'}
        </button>
      </div>
      {error && <p className="text-isi text-rose-700">{error}</p>}
    </div>
  );
}
