'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AksiKirim from './AksiKirim';
import { PenandaLatihan } from './PenandaLatihan';
import { TumpukSoal } from './TumpukSoal';
import { PesanKoneksi, useKoneksiWaktu } from './KoneksiWaktu';
import { AMBANG_PESAN_KONEKSI, bacaStatusWaktu, jedaUlang } from '@/lib/waktu-sinkron';
import {
  antreanSimpan,
  bacaStatusSimpan,
  PESAN_BELUM_TERSIMPAN,
  PESAN_SIMPAN_ULANG,
  type HasilSimpan,
} from '@/lib/simpan-berurut';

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
  initialRemainingSeconds,
  tanpaWaktu,
  items,
  savedAnswers,
}: {
  token: string;
  attemptId: string;
  testName: string;
  /** Tidak digambar lagi (27 Oktober 2026) — petunjuk hanya di halaman sebelum "Mulai". */
  instructions: string | null;
  initialRemainingSeconds: number;
  /** Sesi SIMULASI HRD: jamnya tidak ditampilkan, dan tidak akan pernah habis. */
  tanpaWaktu: boolean;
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

  const koneksi = useKoneksiWaktu();

  /**
   * Satu-satunya otoritas waktu: jawaban server. Galat sementara diulang,
   * bukan dibaca sebagai waktu habis (BUG-002) — lihat `bacaStatusWaktu()`.
   */
  const syncTime = useCallback(async () => {
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
        cache: 'no-store',
      });
      const baca = bacaStatusWaktu(res.status);
      if (baca === 'TUTUP') {
        finish('timeup');
        return;
      }
      if (baca === 'ULANG') {
        koneksi.gagal(() => void syncTime());
        return;
      }
      const body = (await res.json()) as { open: boolean; time: { remainingSeconds: number } };
      koneksi.tersambung();
      setRemaining(body.time.remainingSeconds);
      if (!body.open) finish('timeup');
    } catch {
      // Offline sementara: tetap tampilkan hitungan lokal, coba lagi berjeda.
      koneksi.gagal(() => void syncTime());
    }
  }, [attemptId, finish, token, koneksi.gagal, koneksi.tersambung]);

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
    async (item: Item, choice: string | null): Promise<HasilSimpan> => {
      // Jaringan putus = fetch MELEMPAR; antreannya yang mengulang (BUG-035).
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
        if (body.code === 'TIME_UP' || body.code === 'CLOSED') {
          finish('timeup');
          return 'berhenti';
        }
        return 'lewati';
      }
      return bacaStatusSimpan(res.status);
    },
    [attemptId, finish, token],
  );

  // BUG-008/035: satu soal satu permintaan pada satu waktu, yang gagal diulang.
  const kirimRef = useRef(save);
  kirimRef.current = save;
  const [simpanBerurut] = useState(() =>
    antreanSimpan<{ item: Item; choice: string | null }>((_, v) => kirimRef.current(v.item, v.choice), {
      tunggu: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      jeda: jedaUlang,
      padaGagal: (n) => {
        if (n >= AMBANG_PESAN_KONEKSI) setNotice(PESAN_SIMPAN_ULANG);
      },
      padaPulih: () => setNotice(null),
    }),
  );

  const item = items[index];
  const choice = answers[item.id] ?? null;
  const answered = items.filter((it) => answers[it.id]).length;
  const allDone = answered === items.length;
  const firstUnanswered = items.findIndex((it) => !answers[it.id]);

  function pick(optionKey: string) {
    const next = choice === optionKey ? null : optionKey;
    setAnswers((prev) => ({ ...prev, [item.id]: next }));
    void simpanBerurut(item.id, { item, choice: next });

    // Maju otomatis hanya saat memilih, bukan saat membatalkan pilihan —
    // kandidat yang mengurungkan jawabannya justru ingin tetap di soal ini.
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    if (next && index < items.length - 1) {
      advanceTimer.current = setTimeout(() => setIndex((i) => Math.min(items.length - 1, i + 1)), ADVANCE_MS);
    }
  }

  async function submit() {
    setClosing(true);
    if (!(await simpanBerurut.selesai(10_000))) {
      setClosing(false);
      setNotice(PESAN_BELUM_TERSIMPAN);
      return;
    }
    let res: Response;
    try {
      res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, { method: 'POST' });
    } catch {
      // BUG-024: tanpa ini tombolnya macet "menutup" tanpa pesan saat offline.
      setClosing(false);
      setNotice('Gagal mengirim. Periksa koneksi Anda lalu coba lagi.');
      return;
    }
    if (!res.ok && res.status !== 409) {
      setClosing(false);
      setNotice('Jawaban belum terkirim. Tekan Selesai & kirim lagi.');
      return;
    }
    finish('submitted');
  }

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <PesanKoneksi tampil={koneksi.putus} />
      <header className="sticky top-0 z-10 -mx-4 mb-4 border-b border-zinc-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            <p className="text-xs text-zinc-500">
              Soal {item.itemNumber} dari {items.length} · {answered} terjawab
            </p>
          </div>
          {/* Jam hitungan mundur DIBUANG dari layar kandidat (14 September 2026,
              keputusan HRD). Waktunya tetap dijaga server. */}
          {tanpaWaktu ? <PenandaLatihan /> : null}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded bg-zinc-200">
          <div
            className="h-full bg-brand-500 transition-all"
            style={{ width: `${(answered / items.length) * 100}%` }}
          />
        </div>
      </header>

      {/* Petunjuk tes TIDAK diulang di atas soal pertama (27 Oktober 2026,
          permintaan HRD): kandidat baru saja membacanya di halaman sebelum
          "Mulai", dan kotak yang sama di soal 1 terbaca seperti petunjuk baru. */}

      <p className="mb-2 text-sm text-zinc-500">
        Mana yang lebih menggambarkan diri Anda?
      </p>

      <TumpukSoal
        daftar={items}
        aktif={item}
        isi={(soal) => (
          <div className="space-y-2">
            {soal.options.map((opt) => {
              const active = (answers[soal.id] ?? null) === opt.optionKey;
              return (
                <button
                  key={opt.optionKey}
                  type="button"
                  onClick={() => pick(opt.optionKey)}
                  aria-pressed={active}
                  className={`flex w-full items-start gap-3 rounded-lg border p-4 text-left transition ${
                    active
                      ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      active ? 'bg-brand-600 text-white' : 'bg-zinc-100 text-zinc-500'
                    }`}
                  >
                    {opt.optionKey}
                  </span>
                  <span className="text-[15px] leading-relaxed">{opt.statement}</span>
                </button>
              );
            })}
          </div>
        )}
      />

      <p className="mt-2 text-xs text-zinc-500">
        Tekan pilihan yang sama untuk membatalkannya. Kalau kedua pernyataan terasa sama-sama
        cocok atau sama-sama kurang cocok, pilih yang paling mendekati.
      </p>

      {notice && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      <AksiKirim
        bisaMundur={index > 0}
        bisaMaju={index < items.length - 1}
        onSebelumnya={() => setIndex((i) => Math.max(0, i - 1))}
        onBerikutnya={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
        lengkap={allDone}
        sisa={items.length - answered}
        satuan="soal"
        sedang={closing}
        onKirim={submit}
        onLompat={() => setIndex(firstUnanswered === -1 ? index : firstUnanswered)}
      />

      {/* 90 kotak navigasi sengaja tetap ditampilkan supaya kandidat bisa
          melihat sekaligus soal mana yang masih kosong. */}
      <nav className="mt-3 flex flex-wrap gap-1" aria-label="Navigasi soal">
        {items.map((it, i) => {
          const done = Boolean(answers[it.id]);
          return (
            <button
              key={it.id}
              onClick={() => setIndex(i)}
              aria-label={`Soal ${it.itemNumber}${done ? ', sudah dijawab' : ', belum dijawab'}`}
              className={`h-7 w-7 rounded text-[11px] font-medium tabular-nums ${
                i === index
                  ? 'bg-zinc-900 text-white'
                  : done
                    ? 'bg-brand-100 text-brand-700'
                    : 'bg-zinc-200 text-zinc-600'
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

