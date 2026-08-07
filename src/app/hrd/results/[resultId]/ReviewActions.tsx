'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ResultStatus } from '@prisma/client';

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
        ? window.prompt('Catatan untuk psikolog (opsional):') ?? ''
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
          className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {status === 'CONFIRMED' ? 'Sudah dikonfirmasi' : 'Konfirmasi hasil benar'}
        </button>
        <button
          onClick={() => act('FLAGGED_FOR_PSYCHOLOGIST')}
          disabled={busy !== null || status === 'FLAGGED_FOR_PSYCHOLOGIST'}
          className="rounded border border-violet-300 bg-violet-50 px-4 py-2 text-sm font-medium text-violet-700 disabled:opacity-50"
        >
          Tandai untuk review psikolog
        </button>
        <button
          onClick={() => act('RECALCULATED')}
          disabled={busy !== null}
          className="rounded border border-slate-300 px-4 py-2 text-sm text-slate-700 disabled:opacity-50"
        >
          {status === 'PENDING_CALCULATION' || status === 'CALCULATION_FAILED'
            ? 'Hitung skor'
            : 'Hitung ulang'}
        </button>
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
