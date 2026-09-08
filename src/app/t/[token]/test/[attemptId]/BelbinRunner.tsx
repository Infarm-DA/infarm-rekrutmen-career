'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AksiKirim from './AksiKirim';
import { InstruksiTampil } from '@/app/_ui/InstruksiTampil';
import { PenandaLatihan } from './PenandaLatihan';

type Item = {
  id: string;
  itemNumber: number;
  prompt: string | null;
  options: Array<{ optionKey: string; statement: string }>;
};

type Allocation = Record<string, number>;

const POINTS = 10;
const SYNC_MS = 15_000;

export default function BelbinRunner({
  token,
  attemptId,
  testName,
  instructions,
  initialRemainingSeconds,
  tanpaWaktu,
  items,
  savedAnswers,
}: {
  token: string;
  attemptId: string;
  testName: string;
  instructions: string | null;
  initialRemainingSeconds: number;
  /** Sesi SIMULASI HRD: jamnya tidak ditampilkan, dan tidak akan pernah habis. */
  tanpaWaktu: boolean;
  items: Item[];
  savedAnswers: Record<string, Allocation>;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, Allocation>>(savedAnswers);
  const [index, setIndex] = useState(() => {
    const firstUnfinished = items.findIndex((it) => sum(savedAnswers[it.id]) !== POINTS);
    return firstUnfinished === -1 ? 0 : firstUnfinished;
  });
  const [remaining, setRemaining] = useState(initialRemainingSeconds);
  const [notice, setNotice] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const closedRef = useRef(false);
  const itemEnteredAt = useRef(Date.now());

  const finish = useCallback(
    (reason: 'submitted' | 'timeup') => {
      if (closedRef.current) return;
      closedRef.current = true;
      router.replace(`/t/${token}/done?reason=${reason}`);
    },
    [router, token],
  );

  /** Satu-satunya otoritas waktu: jawaban server. */
  const syncTime = useCallback(async () => {
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        finish('timeup');
        return;
      }
      const body = (await res.json()) as { open: boolean; time: { remainingSeconds: number } };
      setRemaining(body.time.remainingSeconds);
      if (!body.open) finish('timeup');
    } catch {
      // Offline sementara: tetap tampilkan hitungan lokal, sync lagi nanti.
    }
  }, [attemptId, finish, token]);

  useEffect(() => {
    void syncTime();
    const id = setInterval(syncTime, SYNC_MS);
    return () => clearInterval(id);
  }, [syncTime]);

  useEffect(() => {
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          void syncTime();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [syncTime]);

  useEffect(() => {
    itemEnteredAt.current = Date.now();
  }, [index]);

  const save = useCallback(
    async (item: Item, allocation: Allocation) => {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testItemId: item.id,
          answer: { allocations: allocation },
          timeSpentMs: Date.now() - itemEnteredAt.current,
        }),
      });
      if (res.status === 409) {
        const body = await res.json().catch(() => ({}));
        if (body.code === 'TIME_UP' || body.code === 'CLOSED') finish('timeup');
        return;
      }
      if (!res.ok) setNotice('Jawaban terakhir gagal tersimpan. Periksa koneksi Anda.');
      else setNotice(null);
    },
    [attemptId, finish, token],
  );

  const item = items[index];
  const allocation = answers[item.id] ?? {};
  const used = sum(allocation);
  const left = POINTS - used;

  function setPoints(optionKey: string, value: number) {
    const current = allocation[optionKey] ?? 0;
    const others = used - current;
    // Tidak pernah membiarkan total melewati 10.
    const capped = Math.max(0, Math.min(value, POINTS - others));

    const next: Allocation = { ...allocation };
    if (capped === 0) delete next[optionKey];
    else next[optionKey] = capped;

    setAnswers((prev) => ({ ...prev, [item.id]: next }));
    void save(item, next);
  }

  function reset() {
    setAnswers((prev) => ({ ...prev, [item.id]: {} }));
    void save(item, {});
  }

  const completed = items.filter((it) => sum(answers[it.id]) === POINTS).length;
  const allDone = completed === items.length;

  async function submit() {
    setClosing(true);
    const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, {
      method: 'POST',
    });
    if (!res.ok && res.status !== 409) {
      setClosing(false);
      setNotice('Gagal mengirim. Coba lagi.');
      return;
    }
    finish('submitted');
  }

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between border-b border-slate-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div>
          <p className="text-sm font-medium">{testName}</p>
          <p className="text-xs text-slate-500">
            Soal {item.itemNumber} dari {items.length} · {completed} selesai
          </p>
        </div>
        {tanpaWaktu ? (
          <PenandaLatihan />
        ) : (
          <div
            className={`rounded px-3 py-1.5 font-mono text-lg font-semibold tabular-nums ${
              remaining <= 60 ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-800'
            }`}
          >
            {formatClock(remaining)}
          </div>
        )}
      </header>

      {instructions && index === 0 && (
        <InstruksiTampil
          teks={instructions}
          className="mb-4 rounded bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200"
        />
      )}

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3">
          <p className="font-medium">
            {item.itemNumber}. {item.prompt}
          </p>
          <div className="mt-2 flex items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden rounded bg-slate-100">
              <div
                className={`h-full transition-all ${used === POINTS ? 'bg-brand-500' : 'bg-amber-400'}`}
                style={{ width: `${(used / POINTS) * 100}%` }}
              />
            </div>
            <p
              className={`shrink-0 text-sm font-medium tabular-nums ${
                used === POINTS ? 'text-brand-700' : 'text-amber-700'
              }`}
            >
              {used} / {POINTS} poin
            </p>
          </div>
          {left > 0 && (
            <p className="mt-1 text-xs text-slate-500">Sisa {left} poin untuk dibagikan.</p>
          )}
        </div>

        <ul>
          {item.options.map((opt) => {
            const value = allocation[opt.optionKey] ?? 0;
            // Pilihan yang belum diberi poin ikut terkunci begitu 10 poin habis.
            const locked = left === 0 && value === 0;

            return (
              <li
                key={opt.optionKey}
                className={`border-b border-slate-100 px-4 py-3 last:border-0 ${
                  locked ? 'opacity-50' : ''
                }`}
              >
                <p className="text-sm">{opt.statement}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {Array.from({ length: POINTS }, (_, i) => i + 1).map((n) => {
                    const disabled = locked || n > value + left;
                    const active = value === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPoints(opt.optionKey, active ? 0 : n)}
                        aria-pressed={active}
                        aria-label={`${n} poin untuk: ${opt.statement}`}
                        className={`h-9 w-9 rounded text-sm font-medium tabular-nums transition ${
                          active
                            ? 'bg-brand-600 text-white'
                            : disabled
                              ? 'bg-slate-50 text-slate-300'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {n}
                      </button>
                    );
                  })}
                  {value > 0 && (
                    <button
                      type="button"
                      onClick={() => setPoints(opt.optionKey, 0)}
                      className="ml-1 text-xs text-slate-500 underline"
                    >
                      hapus
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-xs text-slate-500">
          Tekan angka untuk memberi poin. Tekan angka yang sama untuk membatalkan.
        </p>
        {used > 0 && (
          <button onClick={reset} className="text-xs text-slate-500 underline">
            Kosongkan soal ini
          </button>
        )}
      </div>

      {notice && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          className="rounded border border-slate-300 px-4 py-2 text-sm disabled:opacity-40"
        >
          Sebelumnya
        </button>

        <button
          onClick={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
          disabled={index === items.length - 1}
          className="rounded bg-brand-600 px-6 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Berikutnya
        </button>
      </div>

      {/* Untuk Belbin, "belum lengkap" berarti poinnya belum genap 10 — bukan
          sekadar belum disentuh. Satuannya tetap disebut "soal" supaya kalimat
          peringatannya terbaca wajar. */}
      <AksiKirim
        lengkap={allDone}
        sisa={items.length - completed}
        satuan="soal"
        sedang={closing}
        onKirim={submit}
        onLompat={() => {
          const kosong = items.findIndex((it) => sum(answers[it.id]) !== POINTS);
          if (kosong !== -1) setIndex(kosong);
        }}
      />

      <nav className="mt-6 flex flex-wrap gap-1.5" aria-label="Navigasi soal">
        {items.map((it, i) => {
          const done = sum(answers[it.id]) === POINTS;
          return (
            <button
              key={it.id}
              onClick={() => setIndex(i)}
              className={`h-8 w-8 rounded text-xs font-medium ${
                i === index
                  ? 'bg-slate-900 text-white'
                  : done
                    ? 'bg-brand-100 text-brand-700'
                    : 'bg-slate-200 text-slate-600'
              }`}
            >
              {it.itemNumber}
            </button>
          );
        })}
      </nav>
    </main>
  );
}

function sum(allocation?: Allocation) {
  if (!allocation) return 0;
  return Object.values(allocation).reduce((a, b) => a + b, 0);
}

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
