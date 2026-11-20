'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AksiKirim from './AksiKirim';
import { PenandaLatihan } from './PenandaLatihan';
import { TumpukSoal } from './TumpukSoal';
import { PesanKoneksi, useKoneksiWaktu } from './KoneksiWaktu';
import { bacaPerangkatLain, headerPerangkat, PesanPerangkatLain } from './perangkat';
import { TandaMemeriksaWaktu, useJagaWaktu } from './jaga-waktu';
import { AMBANG_PESAN_KONEKSI, bacaStatusWaktu, jedaUlang } from '@/lib/waktu-sinkron';
import {
  antreanSimpan,
  bacaStatusSimpan,
  kirimSesudahAntrean,
  PESAN_SIMPAN_ULANG,
  type HasilSimpan,
} from '@/lib/simpan-berurut';
import { kirimJawaban, KotakMasihDikirim, salinanTersisa, tungguKoneksi, useSelesaiAman } from './kirim-jawaban';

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

  // K05 (17 November 2026): pindah ke halaman selesai SESUDAH antrean jawaban
  // kosong (paling lama 60 dtk), dan yang tetap tidak terkirim disebut.
  const antreanRef = useRef<{ sisa: () => number; selesai: (ms: number) => Promise<boolean> } | null>(null);
  const { selesai, sisaKirim } = useSelesaiAman({ token, attemptId, antrean: antreanRef, closedRef });
  const finish = useCallback(
    (reason: 'submitted' | 'timeup') => {
      void selesai(reason);
    },
    [selesai],
  );
  const sisaWaktuRef = useRef(initialRemainingSeconds);

  const koneksi = useKoneksiWaktu();
  // A12: jam server ditanya lebih dulu saat tab kembali terlihat / online.
  const jaga = useJagaWaktu();

  /**
   * Satu-satunya otoritas waktu: jawaban server. Galat sementara diulang,
   * bukan dibaca sebagai waktu habis (BUG-002) — lihat `bacaStatusWaktu()`.
   */
  const syncTime = useCallback(async () => {
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
        cache: 'no-store',
        // A7: id perangkat per tab ikut detak waktu.
        headers: headerPerangkat(),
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
      jaga.tersinkron();
      bacaPerangkatLain(body);
      setRemaining(body.time.remainingSeconds);
      if (!body.open) finish('timeup');
    } catch {
      // Offline sementara: tetap tampilkan hitungan lokal, coba lagi berjeda.
      koneksi.gagal(() => void syncTime());
    }
  }, [attemptId, finish, token, koneksi.gagal, koneksi.tersambung, jaga.tersinkron]);
  jaga.sinkron.current = syncTime;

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
      // Jaringan putus = MELEMPAR; antreannya yang mengulang (BUG-035).
      // `kirimJawaban` menyalin ke perangkat & membawa tiket (K05).
      const res = await kirimJawaban({
        token,
        attemptId,
        testItemId: item.id,
        jawaban: { choice },
        timeSpentMs: Date.now() - itemEnteredAt.current,
      });
      if (res.status === 409) {
        const body = await res.json().catch(() => ({}));
        if (body.code === 'TIME_UP' || body.code === 'CLOSED') {
          // K05: 'lewati', bukan 'berhenti' — antrean jawaban LAIN (yang bertiket)
          // tetap berjalan selama halaman menunggu sebelum pindah.
          finish('timeup');
          return 'lewati';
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
        // K05: sejak gagal PERTAMA kalau sisa waktu < 10 dtk.
        if (n >= AMBANG_PESAN_KONEKSI || sisaWaktuRef.current < 10) setNotice(PESAN_SIMPAN_ULANG);
      },
      padaPulih: () => setNotice(null),
    }),
  );
  antreanRef.current = simpanBerurut;
  sisaWaktuRef.current = remaining;

  // K05: jawaban yang belum dipastikan server sebelum halaman dimuat ulang
  // dikirim lebih dulu, dan pilihannya tampil lagi di layar.
  useEffect(() => {
    const sisa = salinanTersisa(attemptId);
    const ids = Object.keys(sisa).filter((id) => items.some((it) => it.id === id));
    if (ids.length === 0) return;
    const pilihan = (id: string) => ((sisa[id] as { choice?: string | null } | null)?.choice ?? null);
    setAnswers((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, pilihan(id)])) }));
    for (const id of ids) {
      const it = items.find((x) => x.id === id);
      if (it) void simpanBerurut(id, { item: it, choice: pilihan(id) });
    }
    // Sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const item = items[index];
  const choice = answers[item.id] ?? null;
  const answered = items.filter((it) => answers[it.id]).length;
  const allDone = answered === items.length;
  // A12: jawaban dikunci selama jam server diperiksa, atau saat hitungan lokal sudah nol.
  const terkunci = !tanpaWaktu && (jaga.memeriksa || remaining <= 0);
  const firstUnanswered = items.findIndex((it) => !answers[it.id]);

  function pick(optionKey: string) {
    if (terkunci) return;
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
    // T041: menunggu antrean jawaban kosong (jumlahnya disebut), lalu mengirim
    // dengan pengulangan untuk galat sementara. BUG-024 tetap: gagal = pesan.
    const hasil = await kirimSesudahAntrean({
      antrean: simpanBerurut,
      kirim: () => fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, { method: 'POST' }),
      kabar: setNotice,
      tunggu: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      jeda: jedaUlang,
      // A6: gagal karena koneksi = tunggu koneksi kembali lalu kirim lagi, sampai berhasil.
      tungguKoneksi,
      berhenti: () => closedRef.current,
    });
    if (hasil === 'gagal') {
      setClosing(false);
      return;
    }
    if (hasil === 'berhenti') return;
    finish('submitted');
  }

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <PesanKoneksi tampil={koneksi.putus} />
      <KotakMasihDikirim sisa={sisaKirim} />
      <PesanPerangkatLain />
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

      <TandaMemeriksaWaktu tampil={terkunci} />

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
                  disabled={terkunci}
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

