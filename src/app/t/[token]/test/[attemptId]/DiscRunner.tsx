'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AksiKirim from './AksiKirim';
import { PenandaLatihan } from './PenandaLatihan';
import { TumpukSoal } from './TumpukSoal';
import { DeretNomor } from './DeretNomor';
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

type Answer = { most: string | null; least: string | null };

/** Interval sinkronisasi sisa waktu dengan server. */
const SYNC_MS = 15_000;

export default function DiscRunner({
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
      const body = (await res.json()) as {
        open: boolean;
        time: { remainingSeconds: number };
      };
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
    async (item: Item, answer: Answer): Promise<HasilSimpan> => {
      // Jaringan putus = MELEMPAR; antreannya yang mengulang (BUG-035).
      // `kirimJawaban` menyalin ke perangkat & membawa tiket (K05).
      const res = await kirimJawaban({
        token,
        attemptId,
        testItemId: item.id,
        jawaban: answer,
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
  const kirimRef = useRef(saveAnswer);
  kirimRef.current = saveAnswer;
  const [simpanBerurut] = useState(() =>
    antreanSimpan<{ item: Item; answer: Answer }>((_, v) => kirimRef.current(v.item, v.answer), {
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
    const jawab = (id: string): Answer => {
      const j = sisa[id] as Partial<Answer> | null;
      return { most: j?.most ?? null, least: j?.least ?? null };
    };
    setAnswers((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, jawab(id)])) }));
    for (const id of ids) {
      const it = items.find((x) => x.id === id);
      if (it) void simpanBerurut(id, { item: it, answer: jawab(id) });
    }
    // Sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function select(item: Item, kind: 'most' | 'least', optionKey: string) {
    if (terkunci) return;
    const current = answers[item.id] ?? { most: null, least: null };
    const next: Answer = { ...current, [kind]: optionKey };
    // Most dan Least tidak boleh statement yang sama.
    const other = kind === 'most' ? 'least' : 'most';
    if (next[other] === optionKey) next[other] = null;

    setAnswers((prev) => ({ ...prev, [item.id]: next }));
    void simpanBerurut(item.id, { item, answer: next });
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

  const item = items[index];
  const completed = items.filter((it) => {
    const a = answers[it.id];
    return a?.most && a?.least;
  }).length;
  const allDone = completed === items.length;
  // A12: jawaban dikunci selama jam server diperiksa, atau saat hitungan lokal sudah nol.
  const terkunci = !tanpaWaktu && (jaga.memeriksa || remaining <= 0);

  useEffect(() => {
    itemEnteredAt.current = Date.now();
  }, [index]);

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <PesanKoneksi tampil={koneksi.putus} />
      <KotakMasihDikirim sisa={sisaKirim} />
      <PesanPerangkatLain />
      <header className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between border-b border-zinc-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div>
          <p className="text-sm font-medium">{testName}</p>
          <p className="text-xs text-zinc-500">
            Blok {item.itemNumber} dari {items.length} · {completed} terisi
          </p>
        </div>
        {/* Jam hitungan mundur DIBUANG dari layar kandidat (14 September 2026,
            keputusan HRD). Waktunya tetap dijaga server — yang hilang cuma
            angkanya di layar. */}
        {tanpaWaktu ? <PenandaLatihan /> : null}
      </header>

      {/* Petunjuk tes TIDAK diulang di atas soal pertama (27 Oktober 2026,
          permintaan HRD): kandidat baru saja membacanya di halaman sebelum
          "Mulai", dan kotak yang sama di soal 1 terbaca seperti petunjuk baru. */}

      <TandaMemeriksaWaktu tampil={terkunci} />

      <TumpukSoal
        daftar={items}
        aktif={item}
        isi={(soal) => {
          const jawaban = answers[soal.id] ?? { most: null, least: null };
          return (
            <div className="rounded-lg border border-zinc-200 bg-white">
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-zinc-200 px-4 py-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                <span>Pernyataan</span>
                <span className="w-14 text-center">Paling</span>
                <span className="w-14 text-center">Kurang</span>
              </div>

              {soal.options.map((opt) => (
                <div
                  key={opt.optionKey}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-2 border-b border-zinc-100 px-4 py-3 last:border-0"
                >
                  <span className="text-sm">{opt.statement}</span>
                  {/* Area sentuh label menutup padding baris (`-my-3 py-3`): dulu
                      cuma setinggi lingkarannya, 20px, dan jari yang meleset
                      sedikit di ponsel tidak memilih apa pun (audit tampilan
                      ponsel, 30 Oktober 2026). Tata letaknya tidak bergeser. */}
                  <label className="-my-3 flex w-14 cursor-pointer justify-center py-3">
                    <span className="sr-only">
                      Paling sesuai: {opt.statement}
                    </span>
                    <input
                      type="radio"
                      name={`most-${soal.id}`}
                      checked={jawaban.most === opt.optionKey}
                      disabled={terkunci}
                      onChange={() => select(soal, 'most', opt.optionKey)}
                      className="h-5 w-5 accent-brand-600"
                    />
                  </label>
                  <label className="-my-3 flex w-14 cursor-pointer justify-center py-3">
                    <span className="sr-only">
                      Kurang sesuai: {opt.statement}
                    </span>
                    <input
                      type="radio"
                      name={`least-${soal.id}`}
                      checked={jawaban.least === opt.optionKey}
                      disabled={terkunci}
                      onChange={() => select(soal, 'least', opt.optionKey)}
                      className="h-5 w-5 accent-zinc-500"
                    />
                  </label>
                </div>
              ))}
            </div>
          );
        }}
      />

      {/* Kalimat "Pilih satu yang paling… satu yang kurang…" tidak lagi diulang
          di bawah SETIAP blok (20 November 2026): petunjuk sebelum Mulai sudah
          memuatnya (PALING/KURANG ditebalkan), dan kepala kolom di atas
          pernyataan menyebut kedua kolom itu pada setiap blok. */}

      {notice && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      <AksiKirim
        bisaMundur={index > 0}
        bisaMaju={index < items.length - 1}
        onSebelumnya={() => setIndex((i) => Math.max(0, i - 1))}
        onBerikutnya={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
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

      {/* Deret nomor dilipat (20 November 2026), sama dengan PAPI & Belbin.
          Blok yang baru terisi satu kolom ditandai "separuh". */}
      <DeretNomor
        label="Navigasi blok"
        satuan="blok"
        daftar={items.map((it, i) => {
          const a = answers[it.id];
          const done = Boolean(a?.most && a?.least);
          const separuh = !done && Boolean(a?.most || a?.least);
          return {
            kunci: it.id,
            nomor: it.itemNumber,
            aktif: i === index,
            keadaan: done ? 'sudah' : separuh ? 'separuh' : 'belum',
            ket: done ? 'sudah diisi' : separuh ? 'baru satu kolom' : 'belum diisi',
            pilih: () => setIndex(i),
          };
        })}
      />
    </main>
  );
}

