'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

type Item = {
  id: string;
  itemNumber: number;
  options: Array<{ optionKey: string; statement: string }>;
};

const SYNC_MS = 15_000;
/** Jeda sebelum pindah otomatis ke soal berikutnya, supaya pilihan sempat terlihat. */
const ADVANCE_MS = 180;

export default function PapiRunner({
  token,
  attemptId,
  testName,
  instructions,
  initialRemainingSeconds,
  items,
  savedAnswers,
}: {
  token: string;
  attemptId: string;
  testName: string;
  instructions: string | null;
  initialRemainingSeconds: number;
  items: Item[];
  savedAnswers: Record<string, string | null>;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string | null>>(savedAnswers);
  const [index, setIndex] = useState(() => {
    const firstUnanswered = items.findIndex((it) => !savedAnswers[it.id]);
    return firstUnanswered === -1 ? 0 : firstUnanswered;
  });
  const [remaining, setRemaining] = useState(initialRemainingSeconds);
  const [notice, setNotice] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const closedRef = useRef(false);
  const itemEnteredAt = useRef(Date.now());
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  const save = useCallback(
    async (item: Item, choice: string | null) => {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testItemId: item.id,
          answer: { choice },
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
  const choice = answers[item.id] ?? null;
  const answered = items.filter((it) => answers[it.id]).length;
  const allDone = answered === items.length;
  const firstUnanswered = items.findIndex((it) => !answers[it.id]);

  function pick(optionKey: string) {
    const next = choice === optionKey ? null : optionKey;
    setAnswers((prev) => ({ ...prev, [item.id]: next }));
    void save(item, next);

    // Maju otomatis hanya saat memilih, bukan saat membatalkan pilihan —
    // kandidat yang mengurungkan jawabannya justru ingin tetap di soal ini.
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (next && index < items.length - 1) {
      advanceTimer.current = setTimeout(() => setIndex((i) => Math.min(items.length - 1, i + 1)), ADVANCE_MS);
    }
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

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="sticky top-0 z-10 -mx-4 mb-4 border-b border-slate-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            <p className="text-xs text-slate-500">
              Soal {item.itemNumber} dari {items.length} · {answered} terjawab
            </p>
          </div>
          <div
            className={`rounded px-3 py-1.5 font-mono text-lg font-semibold tabular-nums ${
              remaining <= 60 ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-800'
            }`}
          >
            {formatClock(remaining)}
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded bg-slate-200">
          <div
            className="h-full bg-brand-500 transition-all"
            style={{ width: `${(answered / items.length) * 100}%` }}
          />
        </div>
      </header>

      {instructions && index === 0 && (
        <p className="mb-4 whitespace-pre-line rounded bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200">
          {instructions}
        </p>
      )}

      <p className="mb-2 text-sm text-slate-500">
        Mana yang lebih menggambarkan diri Anda?
      </p>

      <div className="space-y-2">
        {item.options.map((opt) => {
          const active = choice === opt.optionKey;
          return (
            <button
              key={opt.optionKey}
              type="button"
              onClick={() => pick(opt.optionKey)}
              aria-pressed={active}
              className={`flex w-full items-start gap-3 rounded-lg border p-4 text-left transition ${
                active
                  ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {opt.optionKey}
              </span>
              <span className="text-[15px] leading-relaxed">{opt.statement}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Tekan pilihan yang sama untuk membatalkannya. Kedua pernyataan boleh terasa sama-sama
        cocok atau sama-sama kurang cocok — pilih yang paling mendekati.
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

        {index < items.length - 1 ? (
          <button
            onClick={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
            className="rounded bg-brand-600 px-6 py-2 text-sm font-medium text-white"
          >
            Berikutnya
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={closing || !allDone}
            title={allDone ? undefined : 'Masih ada soal yang belum dijawab'}
            className="rounded bg-brand-600 px-6 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {closing ? 'Mengirim…' : 'Selesai & kirim'}
          </button>
        )}
      </div>

      {!allDone && firstUnanswered !== -1 && (
        <button
          onClick={() => setIndex(firstUnanswered)}
          className="mt-3 text-xs text-slate-500 underline"
        >
          Lompat ke soal pertama yang belum dijawab (nomor {items[firstUnanswered].itemNumber})
        </button>
      )}

      {/* 90 kotak navigasi sengaja tetap ditampilkan supaya kandidat bisa
          melihat sekaligus soal mana yang masih kosong. */}
      <nav className="mt-6 flex flex-wrap gap-1" aria-label="Navigasi soal">
        {items.map((it, i) => {
          const done = Boolean(answers[it.id]);
          return (
            <button
              key={it.id}
              onClick={() => setIndex(i)}
              aria-label={`Soal ${it.itemNumber}${done ? ', sudah dijawab' : ', belum dijawab'}`}
              className={`h-7 w-7 rounded text-[11px] font-medium tabular-nums ${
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
