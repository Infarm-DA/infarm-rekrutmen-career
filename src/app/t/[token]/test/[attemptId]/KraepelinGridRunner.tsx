'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Layar pengerjaan Kraepelin bentuk KOTAK — meniru form yang dipakai HRD.
 *
 * Keputusan yang membentuk layar ini, beserta alasannya:
 *
 *  1. **Aba-aba "pindah" datang dari PENGAWAS, bukan dari aplikasi.** Ini
 *     permintaan HRD (18 Agustus 2026) supaya hasilnya masih bisa dibandingkan
 *     dengan hasil form yang lama. Konsekuensinya: test ini tidak bisa
 *     dikerjakan kandidat sendirian dari rumah.
 *
 *  2. **Sekali dijawab, langsung maju dan tidak bisa diubah.** Di form,
 *     kandidat sebenarnya masih bisa menggulir ke atas dan membetulkan jawaban
 *     lama — termasuk pada saat aba-aba "pindah" berbunyi. Itu celah, bukan
 *     bagian dari tesnya, jadi tidak ikut ditiru. Lembar kertas aslinya juga
 *     tidak mengizinkannya.
 *
 *  3. **Tombol kirim selalu tersedia**, berbeda dari runner test lain yang
 *     menyembunyikannya sampai semua soal terisi. Test ini memang dirancang
 *     supaya tidak habis dikerjakan siapa pun; menuntut semuanya terisi berarti
 *     tidak ada kandidat yang bisa menyelesaikan sesinya.
 *
 *  4. **Waktu tetap dipegang server** sebagai batas luar. Yang menghentikan
 *     tes sebenarnya adalah pengawas; hitungan di layar hanya penjaga supaya
 *     attempt yang ditinggalkan tidak menggantung selamanya.
 */

type Soal = {
  id: string;
  itemNumber: number;
  /** Angka per baris. */
  kotak: number[][];
  /** Tanda tiap sel: "B" garis bawah, "A" garis atas, "." polos. */
  tanda: string[][];
};

const SYNC_MS = 15_000;
/** Jeda sebelum maju ke soal berikutnya — cukup untuk melihat pilihan tercatat. */
const MAJU_MS = 120;

export default function KraepelinGridRunner({
  token,
  attemptId,
  testName,
  instructions,
  soal,
  sudahDijawab,
  initialRemainingSeconds,
}: {
  token: string;
  attemptId: string;
  testName: string;
  instructions: string | null;
  soal: Soal[];
  /** Nomor soal yang jawabannya sudah tersimpan — untuk melanjutkan setelah putus. */
  sudahDijawab: number[];
  initialRemainingSeconds: number;
}) {
  const router = useRouter();

  /**
   * Melanjutkan dari soal pertama yang BELUM dijawab, bukan dari awal.
   * Browser yang mati di soal 30 tidak boleh membuat kandidat mengulang 29 soal
   * yang sudah benar-benar ia kerjakan.
   */
  const mulaiDari = useMemo(() => {
    const selesai = new Set(sudahDijawab);
    const i = soal.findIndex((s) => !selesai.has(s.itemNumber));
    return i === -1 ? soal.length : i;
  }, [soal, sudahDijawab]);

  const [idx, setIdx] = useState(mulaiDari);
  const [terjawab, setTerjawab] = useState(sudahDijawab.length);
  const [pindahKe, setPindahKe] = useState(1);
  const [sisa, setSisa] = useState(initialRemainingSeconds);
  const [pesan, setPesan] = useState<string | null>(null);
  const [menutup, setMenutup] = useState(false);
  const [pilihan, setPilihan] = useState<number | 'PINDAH' | null>(null);

  const sudahTutup = useRef(false);
  const masukSoalPada = useRef(Date.now());
  const timerMaju = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Menahan klik ganda: satu soal hanya boleh dijawab sekali. */
  const mengunci = useRef(false);

  const tutup = useCallback(
    (sebab: 'submitted' | 'timeup') => {
      if (sudahTutup.current) return;
      sudahTutup.current = true;
      router.replace(`/t/${token}/done?reason=${sebab}`);
    },
    [router, token],
  );

  /** Satu-satunya otoritas waktu: jawaban server. */
  const sinkronWaktu = useCallback(async () => {
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        tutup('timeup');
        return;
      }
      const body = (await res.json()) as { open: boolean; time: { remainingSeconds: number } };
      setSisa(body.time.remainingSeconds);
      if (!body.open) tutup('timeup');
    } catch {
      // Putus sebentar bukan alasan menghentikan pengerjaan. Coba lagi nanti.
    }
  }, [attemptId, tutup, token]);

  useEffect(() => {
    void sinkronWaktu();
    const id = setInterval(sinkronWaktu, SYNC_MS);
    return () => clearInterval(id);
  }, [sinkronWaktu]);

  useEffect(() => {
    const id = setInterval(() => {
      setSisa((s) => {
        if (s <= 1) {
          void sinkronWaktu();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sinkronWaktu]);

  useEffect(() => {
    masukSoalPada.current = Date.now();
    mengunci.current = false;
    setPilihan(null);
  }, [idx]);

  useEffect(
    () => () => {
      if (timerMaju.current) clearTimeout(timerMaju.current);
    },
    [],
  );

  const simpan = useCallback(
    async (item: Soal, jawaban: { angka: number } | { pindah: true }) => {
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            testItemId: item.id,
            answer: jawaban,
            timeSpentMs: Date.now() - masukSoalPada.current,
          }),
        });
        if (res.status === 409) {
          const body = await res.json().catch(() => ({}));
          if (body.code === 'TIME_UP' || body.code === 'CLOSED') tutup('timeup');
          return;
        }
        if (!res.ok) setPesan('Jawaban terakhir gagal tersimpan. Periksa koneksi Anda.');
        else setPesan(null);
      } catch {
        setPesan('Jawaban terakhir gagal tersimpan. Periksa koneksi Anda.');
      }
    },
    [attemptId, tutup, token],
  );

  const item = soal[idx];
  const habis = idx >= soal.length;

  const jawab = useCallback(
    (nilai: number | 'PINDAH') => {
      if (!item || mengunci.current || menutup) return;
      mengunci.current = true;
      setPilihan(nilai);

      void simpan(item, nilai === 'PINDAH' ? { pindah: true } : { angka: nilai });
      setTerjawab((n) => n + 1);
      if (nilai === 'PINDAH') setPindahKe((n) => n + 1);

      if (timerMaju.current) clearTimeout(timerMaju.current);
      timerMaju.current = setTimeout(() => setIdx((i) => i + 1), MAJU_MS);
    },
    [item, menutup, simpan],
  );

  /**
   * Papan ketik ikut dipakai, bukan hanya tetikus. Kandidat yang mengetik jauh
   * lebih cepat daripada yang membidik tombol, dan perbedaan kecepatan alat
   * bukan hal yang sedang diukur.
   */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        jawab(Number(e.key));
        return;
      }
      if (e.key.toLowerCase() === 'p') {
        e.preventDefault();
        jawab('PINDAH');
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jawab]);

  const kirim = useCallback(async () => {
    setMenutup(true);
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, {
        method: 'POST',
      });
      if (!res.ok && res.status !== 409) {
        setMenutup(false);
        setPesan('Gagal mengirim. Coba lagi.');
        return;
      }
    } catch {
      setMenutup(false);
      setPesan('Gagal mengirim. Periksa koneksi Anda lalu coba lagi.');
      return;
    }
    tutup('submitted');
  }, [attemptId, tutup, token]);

  // Semua soal habis dikerjakan — jarang terjadi, tapi harus tetap tertutup
  // rapi kalau memang terjadi.
  useEffect(() => {
    if (habis && !menutup) void kirim();
  }, [habis, kirim, menutup]);

  const menit = Math.floor(sisa / 60);
  const detik = sisa % 60;

  return (
    <main className="mx-auto max-w-2xl p-4 sm:p-6">
      <header className="sticky top-0 z-10 -mx-4 mb-5 border-b border-slate-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            <p className="text-xs text-slate-600">
              Soal {Math.min(idx + 1, soal.length)} dari {soal.length} · bagian {pindahKe} ·{' '}
              {terjawab} terisi
            </p>
          </div>
          <p className="font-mono text-sm tabular-nums text-slate-600" aria-live="off">
            {menit}:{String(detik).padStart(2, '0')}
          </p>
        </div>
      </header>

      {pesan ? (
        <p className="mb-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {pesan}
        </p>
      ) : null}

      {habis ? (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          Semua soal sudah dikerjakan. Sedang mengirim…
        </p>
      ) : (
        <>
          <section className="rounded-lg border border-slate-200 bg-white p-6">
            <h1 className="text-center text-sm font-semibold tracking-wide text-slate-700">
              SOAL {item.itemNumber}
            </h1>

            <div className="mt-5 flex justify-center">
              <KotakAngka kotak={item.kotak} tanda={item.tanda} />
            </div>

            <p className="mt-5 text-center text-xs text-slate-500">
              Jumlahkan dua angka yang <span className="underline decoration-2">bergaris bawah</span>
              , lalu pilih angka terakhir hasilnya.
            </p>
          </section>

          <section className="mt-5" aria-label="Pilihan jawaban">
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {Array.from({ length: 10 }, (_, n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => jawab(n)}
                  disabled={menutup}
                  className={`h-12 rounded border font-mono text-lg transition ${
                    pilihan === n
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-slate-300 bg-white text-slate-900 hover:border-brand-600 hover:bg-brand-50'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => jawab('PINDAH')}
              disabled={menutup}
              className={`mt-3 h-12 w-full rounded border-2 text-sm font-semibold tracking-wide transition ${
                pilihan === 'PINDAH'
                  ? 'border-amber-500 bg-amber-500 text-white'
                  : 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              PINDAH
            </button>
            <p className="mt-2 text-center text-xs text-slate-500">
              Tekan PINDAH hanya ketika pengawas mengucapkannya — soal ini tidak perlu dijawab.
              Papan ketik: angka <span className="font-mono">0</span>–
              <span className="font-mono">9</span>, atau <span className="font-mono">P</span> untuk
              pindah.
            </p>
          </section>
        </>
      )}

      <footer className="mt-8 border-t border-slate-200 pt-4">
        {instructions ? (
          <details className="mb-4">
            <summary className="cursor-pointer text-xs text-slate-600">Baca ulang petunjuk</summary>
            <p className="mt-2 whitespace-pre-line text-xs text-slate-600">{instructions}</p>
          </details>
        ) : null}

        {/*
          Selalu tersedia, berbeda dari runner test lain. Test ini memang tidak
          dirancang untuk habis dikerjakan — lihat catatan di kepala berkas.
        */}
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Kirim sekarang? Jawaban tidak bisa diubah setelah dikirim.')) {
              void kirim();
            }
          }}
          disabled={menutup}
          className="w-full rounded border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {menutup ? 'Mengirim…' : 'Selesai & kirim'}
        </button>
        <p className="mt-2 text-center text-xs text-slate-500">
          Tekan ini hanya ketika pengawas menyatakan tes selesai.
        </p>
      </footer>
    </main>
  );
}

/**
 * Kotak angkanya.
 *
 * Garisnya digambar pada ANGKA-nya (border-bottom/top pada span), bukan pada
 * selnya. Kalau memakai garis sel, ia menyatu dengan garis tabel dan kandidat
 * tidak bisa membedakan mana tanda dan mana bingkai — padahal justru itu yang
 * sedang diuji.
 */
function KotakAngka({ kotak, tanda }: { kotak: number[][]; tanda: string[][] }) {
  return (
    <table className="border-collapse border-2 border-slate-800">
      <tbody>
        {kotak.map((baris, b) => (
          <tr key={b}>
            {baris.map((angka, k) => {
              const t = tanda[b]?.[k] ?? '.';
              return (
                <td
                  key={k}
                  className="h-12 w-12 border border-slate-400 text-center align-middle"
                >
                  <span
                    className={`font-mono text-xl leading-none text-slate-900 ${
                      t === 'B'
                        ? 'border-b-2 border-slate-900 pb-0.5'
                        : t === 'A'
                          ? 'border-t-2 border-slate-900 pt-0.5'
                          : ''
                    }`}
                  >
                    {angka}
                  </span>
                  <span className="sr-only">
                    {t === 'B' ? ' bergaris bawah' : t === 'A' ? ' bergaris atas' : ''}
                  </span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
