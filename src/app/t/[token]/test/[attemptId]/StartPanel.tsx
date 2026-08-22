'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function StartPanel({
  token,
  attemptId,
  name,
  durationSeconds,
  itemCount,
  itemLabel,
  instructions,
  durasiSebutan,
  catatan,
}: {
  token: string;
  attemptId: string;
  name: string;
  durationSeconds: number;
  itemCount: number;
  /** Sebutan satuan soal: "blok" untuk DISC, "soal" untuk Belbin. */
  itemLabel: string;
  instructions: string | null;
  /**
   * Sebutan durasi yang menggantikan `durationSeconds`.
   *
   * Dibutuhkan CFIT, dan bukan urusan tampilan: di sana `durationSeconds` adalah
   * batas LUAR (45 menit), sedangkan yang benar-benar dikerjakan 12,5 menit yang
   * dipecah jadi empat bagian. Menampilkan 45 menit ke kandidat bukan sekadar
   * kurang tepat — ia membuat orang mengatur tempo untuk waktu yang tidak pernah
   * ia punya.
   */
  durasiSebutan?: string;
  /** Menggantikan tiga butir bawaan di bawah, kalau aturan waktunya berbeda. */
  catatan?: string[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/start`, {
      method: 'POST',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? 'Gagal memulai test.');
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold">{name}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded bg-slate-50 p-3">
            <dt className="text-slate-500">Durasi</dt>
            <dd className="font-medium">
              {durasiSebutan ?? `${Math.round(durationSeconds / 60)} menit`}
            </dd>
          </div>
          <div className="rounded bg-slate-50 p-3">
            <dt className="text-slate-500">Jumlah soal</dt>
            <dd className="font-medium">
              {itemCount} {itemLabel}
            </dd>
          </div>
        </dl>

        {instructions && (
          <div className="mt-4 whitespace-pre-line rounded bg-slate-50 p-4 text-sm text-slate-700">
            {instructions}
          </div>
        )}

        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600">
          {(
            catatan ?? [
              'Waktu mulai berjalan begitu Anda menekan tombol di bawah dan dicatat di server.',
              'Menutup atau me-refresh halaman TIDAK mereset waktu.',
              'Saat waktu habis, jawaban Anda otomatis terkirim.',
            ]
          ).map((baris, i) => (
            <li key={i}>{baris}</li>
          ))}
        </ul>

        {error && <p className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <button
          onClick={start}
          disabled={busy}
          className="mt-6 w-full rounded bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60"
        >
          {busy ? 'Memulai…' : 'Mulai test sekarang'}
        </button>
      </div>
    </main>
  );
}
