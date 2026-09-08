'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AksiKirim from './AksiKirim';
import { InstruksiTampil } from '@/app/_ui/InstruksiTampil';
import { PenandaLatihan } from './PenandaLatihan';

type Item = {
  id: string;
  itemNumber: number;
  options: Array<{ optionKey: string; statement: string }>;
};

type Answer = { most: string | null; least: string | null };

/** Interval sinkronisasi sisa waktu dengan server. */
const SYNC_MS = 15_000;

export default function DiscRunner({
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
  savedAnswers: Record<string, Answer>;
}) {
  const router = useRouter();
  const [index, setIndex] = useState(() => {
    const firstUnanswered = items.findIndex((it) => {
      const a = savedAnswers[it.id];
      return !a || !a.most || !a.least;
    });
    return firstUnanswered === -1 ? 0 : firstUnanswered;
  });
  const [answers, setAnswers] = useState<Record<string, Answer>>(savedAnswers);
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
      const body = (await res.json()) as {
        open: boolean;
        time: { remainingSeconds: number };
      };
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

  // Hitungan turun hanya untuk tampilan. Saat menyentuh 0, keputusan tetap
  // diambil server lewat syncTime().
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

  const saveAnswer = useCallback(
    async (item: Item, answer: Answer) => {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testItemId: item.id,
          answer,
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

  function select(item: Item, kind: 'most' | 'least', optionKey: string) {
    const current = answers[item.id] ?? { most: null, least: null };
    const next: Answer = { ...current, [kind]: optionKey };
    // Most dan Least tidak boleh statement yang sama.
    const other = kind === 'most' ? 'least' : 'most';
    if (next[other] === optionKey) next[other] = null;

    setAnswers((prev) => ({ ...prev, [item.id]: next }));
    void saveAnswer(item, next);
  }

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

  const item = items[index];
  const answer = answers[item.id] ?? { most: null, least: null };
  const completed = items.filter((it) => {
    const a = answers[it.id];
    return a?.most && a?.least;
  }).length;
  const allDone = completed === items.length;

  useEffect(() => {
    itemEnteredAt.current = Date.now();
  }, [index]);

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between border-b border-slate-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div>
          <p className="text-sm font-medium">{testName}</p>
          <p className="text-xs text-slate-500">
            Blok {item.itemNumber} dari {items.length} · {completed} terisi
          </p>
        </div>
        {tanpaWaktu ? (
          <PenandaLatihan />
        ) : (
          <div
            className={`rounded px-3 py-1.5 font-mono text-lg font-semibold tabular-nums ${
              remaining <= 60 ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-800'
            }`}
            aria-live="off"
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
        <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-slate-200 px-4 py-2 text-xs font-medium uppercase tracking-wide text-slate-500">
          <span>Pernyataan</span>
          <span className="w-14 text-center">Paling</span>
          <span className="w-14 text-center">Kurang</span>
        </div>

        {item.options.map((opt) => (
          <div
            key={opt.optionKey}
            className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-slate-100 px-4 py-3 last:border-0"
          >
            <span className="text-sm">{opt.statement}</span>
            <label className="flex w-14 justify-center">
              <span className="sr-only">
                Paling sesuai: {opt.statement}
              </span>
              <input
                type="radio"
                name={`most-${item.id}`}
                checked={answer.most === opt.optionKey}
                onChange={() => select(item, 'most', opt.optionKey)}
                className="h-5 w-5 accent-brand-600"
              />
            </label>
            <label className="flex w-14 justify-center">
              <span className="sr-only">
                Kurang sesuai: {opt.statement}
              </span>
              <input
                type="radio"
                name={`least-${item.id}`}
                checked={answer.least === opt.optionKey}
                onChange={() => select(item, 'least', opt.optionKey)}
                className="h-5 w-5 accent-slate-500"
              />
            </label>
          </div>
        ))}
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Pilih satu pernyataan yang <strong>paling</strong> menggambarkan Anda dan satu yang{' '}
        <strong>kurang</strong> menggambarkan Anda.
      </p>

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

      <AksiKirim
        lengkap={allDone}
        sisa={items.length - completed}
        satuan="blok"
        sedang={closing}
        onKirim={submit}
        onLompat={() => {
          const kosong = items.findIndex((it) => {
            const a = answers[it.id];
            return !(a?.most && a?.least);
          });
          if (kosong !== -1) setIndex(kosong);
        }}
      />

      <nav className="mt-6 flex flex-wrap gap-1.5" aria-label="Navigasi blok">
        {items.map((it, i) => {
          const a = answers[it.id];
          const done = a?.most && a?.least;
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

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
