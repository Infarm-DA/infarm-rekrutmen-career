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

  const save = useCallback(
    async (item: Item, allocation: Allocation): Promise<HasilSimpan> => {
      // Jaringan putus = MELEMPAR; antreannya yang mengulang (BUG-035).
      // `kirimJawaban` menyalin ke perangkat & membawa tiket (K05).
      const res = await kirimJawaban({
        token,
        attemptId,
        testItemId: item.id,
        jawaban: { allocations: allocation },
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
  // Paling perlu di sini: membagi 10 poin berarti beberapa tekanan cepat per soal.
  const kirimRef = useRef(save);
  kirimRef.current = save;
  const [simpanBerurut] = useState(() =>
    antreanSimpan<{ item: Item; allocation: Allocation }>((_, v) => kirimRef.current(v.item, v.allocation), {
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
  // dikirim lebih dulu, dan pembagian poinnya tampil lagi di layar.
  useEffect(() => {
    const sisa = salinanTersisa(attemptId);
    const ids = Object.keys(sisa).filter((id) => items.some((it) => it.id === id));
    if (ids.length === 0) return;
    const poin = (id: string): Allocation => ((sisa[id] as { allocations?: Allocation } | null)?.allocations ?? {});
    setAnswers((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, poin(id)])) }));
    for (const id of ids) {
      const it = items.find((x) => x.id === id);
      if (it) void simpanBerurut(id, { item: it, allocation: poin(id) });
    }
    // Sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const item = items[index];
  const allocation = answers[item.id] ?? {};
  const used = sum(allocation);

  function setPoints(optionKey: string, value: number) {
    if (terkunci) return;
    const current = allocation[optionKey] ?? 0;
    const others = used - current;
    // Tidak pernah membiarkan total melewati 10.
    const capped = Math.max(0, Math.min(value, POINTS - others));

    const next: Allocation = { ...allocation };
    if (capped === 0) delete next[optionKey];
    else next[optionKey] = capped;

    setAnswers((prev) => ({ ...prev, [item.id]: next }));
    void simpanBerurut(item.id, { item, allocation: next });
  }

  function reset() {
    if (terkunci) return;
    setAnswers((prev) => ({ ...prev, [item.id]: {} }));
    void simpanBerurut(item.id, { item, allocation: {} });
  }

  const completed = items.filter((it) => sum(answers[it.id]) === POINTS).length;
  const allDone = completed === items.length;
  // A12: jawaban dikunci selama jam server diperiksa, atau saat hitungan lokal sudah nol.
  const terkunci = !tanpaWaktu && (jaga.memeriksa || remaining <= 0);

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
      <header className="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between border-b border-zinc-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div>
          <p className="text-sm font-medium">{testName}</p>
          <p className="text-xs text-zinc-500">
            Soal {item.itemNumber} dari {items.length} · {completed} selesai
          </p>
        </div>
        {/* Jam hitungan mundur DIBUANG dari layar kandidat (14 September 2026,
            keputusan HRD). Waktunya tetap dijaga server. */}
        {tanpaWaktu ? <PenandaLatihan /> : null}
      </header>

      {/* Petunjuk tes TIDAK diulang di atas soal pertama (27 Oktober 2026,
          permintaan HRD): kandidat baru saja membacanya di halaman sebelum
          "Mulai", dan kotak yang sama di soal 1 terbaca seperti petunjuk baru. */}

      {/* Baris "Sisa N poin", tombol "hapus", dan "Kosongkan soal ini" TETAP
          memakan tempat saat tidak berlaku (`invisible`, bukan dibuang) —
          kalau tidak, tinggi soal berubah di tengah pengisiannya dan tombol
          di bawahnya ikut bergeser (27 Oktober 2026, permintaan HRD). */}
      <TandaMemeriksaWaktu tampil={terkunci} />

      <TumpukSoal
        daftar={items}
        aktif={item}
        isi={(soal) => {
          const alokasi = answers[soal.id] ?? {};
          const terpakai = sum(alokasi);
          const sisa = POINTS - terpakai;
          return (
            <div className="rounded-lg border border-zinc-200 bg-white">
              <div className="border-b border-zinc-200 px-4 py-3">
                <p className="font-medium">
                  {soal.itemNumber}. {soal.prompt}
                </p>
                <div className="mt-2 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded bg-zinc-100">
                    <div
                      className={`h-full transition-all ${terpakai === POINTS ? 'bg-brand-500' : 'bg-amber-400'}`}
                      style={{ width: `${(terpakai / POINTS) * 100}%` }}
                    />
                  </div>
                  <p
                    className={`shrink-0 text-sm font-medium tabular-nums ${
                      terpakai === POINTS ? 'text-brand-700' : 'text-amber-700'
                    }`}
                  >
                    {terpakai} / {POINTS} poin
                  </p>
                </div>
                <p
                  aria-hidden={sisa > 0 ? undefined : true}
                  className={`mt-1 text-xs text-zinc-500 ${sisa > 0 ? '' : 'invisible'}`}
                >
                  Sisa {sisa} poin untuk dibagikan.
                </p>
              </div>

              <ul>
                {soal.options.map((opt) => {
                  const value = alokasi[opt.optionKey] ?? 0;
                  // Pilihan yang belum diberi poin ikut terkunci begitu 10 poin habis.
                  const locked = sisa === 0 && value === 0;

                  return (
                    <li
                      key={opt.optionKey}
                      className={`border-b border-zinc-100 px-4 py-3 last:border-0 ${
                        locked ? 'opacity-50' : ''
                      }`}
                    >
                      {/* "hapus" pindah ke baris pernyataan, dan angka 1–10 jadi kisi
                          5 + 5 di HP (10 sebaris di layar lebar) — 20 November 2026.
                          Dulu angkanya terlipat 7 + 3 di layar 360 px dan
                          "hapus" menempel di ekor baris kedua. */}
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm">{opt.statement}</p>
                        <button
                          type="button"
                          onClick={() => setPoints(opt.optionKey, 0)}
                          aria-hidden={value > 0 ? undefined : true}
                          tabIndex={value > 0 ? undefined : -1}
                          className={`shrink-0 text-xs text-zinc-500 underline ${value > 0 ? '' : 'invisible'}`}
                        >
                          hapus
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-5 gap-1 sm:grid-cols-10">
                        {Array.from({ length: POINTS }, (_, i) => i + 1).map((n) => {
                          const disabled = locked || terkunci || n > value + sisa;
                          const active = value === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              disabled={disabled}
                              onClick={() => setPoints(opt.optionKey, active ? 0 : n)}
                              aria-pressed={active}
                              aria-label={`${n} poin untuk: ${opt.statement}`}
                              className={`h-9 w-full rounded text-sm font-medium tabular-nums transition ${
                                active
                                  ? 'bg-brand-600 text-white'
                                  : disabled
                                    ? 'bg-zinc-50 text-zinc-300'
                                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                              }`}
                            >
                              {n}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        }}
      />

      {/* "Tekan angka untuk memberi poin…" tidak lagi diulang di bawah SETIAP
          soal (20 November 2026) — pindah ke petunjuk sebelum Mulai
          (`page.tsx`, `catatanTambahan`). Yang tinggal hanya tautan
          pengosong, rata kanan. */}
      <div className="mt-2 flex justify-end">
        <button
          onClick={reset}
          aria-hidden={used > 0 ? undefined : true}
          tabIndex={used > 0 ? undefined : -1}
          className={`shrink-0 text-xs text-zinc-500 underline ${used > 0 ? '' : 'invisible'}`}
        >
          Kosongkan soal ini
        </button>
      </div>

      {notice && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      {/* Untuk Belbin, "belum lengkap" berarti poinnya belum genap 10 — bukan
          sekadar belum disentuh. Satuannya tetap disebut "soal" supaya kalimat
          peringatannya terbaca wajar. */}
      <AksiKirim
        bisaMundur={index > 0}
        bisaMaju={index < items.length - 1}
        onSebelumnya={() => setIndex((i) => Math.max(0, i - 1))}
        onBerikutnya={() => setIndex((i) => Math.min(items.length - 1, i + 1))}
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

      {/* Deret nomor dilipat (20 November 2026). Soal yang sudah diberi poin
          tapi belum genap 10 ditandai "separuh". */}
      <DeretNomor
        label="Navigasi soal"
        daftar={items.map((it, i) => {
          const jumlah = sum(answers[it.id]);
          const done = jumlah === POINTS;
          const separuh = !done && jumlah > 0;
          return {
            kunci: it.id,
            nomor: it.itemNumber,
            aktif: i === index,
            keadaan: done ? 'sudah' : separuh ? 'separuh' : 'belum',
            ket: done ? 'sudah 10 poin' : separuh ? `baru ${jumlah} dari ${POINTS} poin` : 'belum diisi',
            pilih: () => setIndex(i),
          };
        })}
      />
    </main>
  );
}

function sum(allocation?: Allocation) {
  if (!allocation) return 0;
  return Object.values(allocation).reduce((a, b) => a + b, 0);
}

