'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Layar pengerjaan Kraepelin bentuk KOTAK.
 *
 * Keputusan yang membentuk layar ini, beserta alasannya:
 *
 *  1. **Perpindahan bagian OTOMATIS tiap `tempoDetik`.** Semula aba-aba "pindah"
 *     diucapkan pengawas (meniru Google Form yang dipakai HRD). Diubah jadi
 *     otomatis atas keputusan HRD, 18 Agustus 2026, dan itu justru membuat tabel
 *     normanya lebih sah: pengawas manusia dalam 8 menit bisa berbicara 29 atau
 *     33 kali, jadi jumlah soal yang hangus berbeda tiap kandidat dan angka 99 di
 *     puncak skala Kecepatan hanya kira-kira. Mesin memberi tepat 31, selalu.
 *
 *  2. **Soal yang sedang terbuka saat batas tiba HANGUS jadi penanda.** Terlihat
 *     seperti pemborosan, tapi justru inilah penopang tabel normanya: 130 soal
 *     dikurangi 31 penanda menyisakan 99 jawaban, dan 99 itu puncak skala
 *     Kecepatan. Menghapus penghangusan berarti kandidat bisa menjawab sampai
 *     130 dan angka 99 kehilangan artinya.
 *
 *  3. **Hitungan menuju batas TIDAK ditampilkan.** Kalau kandidat tahu batasnya
 *     hampir tiba, ia bisa mengulur supaya soal yang kelihatan sulit jadi yang
 *     hangus. Ia baru diberi tahu setelah kejadian — persis seperti mendengar
 *     pengawas mengucapkan "pindah". Sisa waktu keseluruhan tetap ditampilkan;
 *     yang itu tidak bisa dimanfaatkan.
 *
 *  4. **Tempo dihitung di browser.** Kalau tiap perpindahan menunggu jawaban
 *     server, jeda jaringan ikut terhitung sebagai waktu kerja. Server tetap
 *     memegang batas luar lewat `deadlineAt`, dan jam server ikut disimpan pada
 *     tiap jawaban sehingga selisihnya bisa diperiksa di halaman hasil.
 *
 *  5. **Sekali dijawab, langsung maju dan tidak bisa diubah.** Di form, kandidat
 *     sebenarnya masih bisa menggulir ke atas dan membetulkan jawaban lama —
 *     termasuk saat aba-aba berbunyi. Itu celah form, bukan bagian tesnya.
 *
 *  6. **Tombol kirim selalu tersedia**, berbeda dari runner test lain yang
 *     menyembunyikannya sampai semua soal terisi. Test ini memang dirancang
 *     supaya tidak habis dikerjakan siapa pun.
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
/**
 * Tombol diabaikan sesaat setelah menjawab. Bukan untuk memperlambat —
 * perpindahan soalnya tetap seketika — melainkan supaya klik ganda pada tetikus
 * tidak ikut terpakai menjawab soal berikutnya.
 */
const JEDA_KLIK_MS = 150;

/** Lama tulisan "PINDAH" berkedip di layar. */
const KEDIP_MS = 900;

export default function KraepelinGridRunner({
  token,
  attemptId,
  testName,
  instructions,
  soal,
  sudahDijawab,
  tempoDetik,
  durasiTesDetik,
  terpakaiDetik,
}: {
  token: string;
  attemptId: string;
  testName: string;
  instructions: string | null;
  soal: Soal[];
  /** Nomor soal yang jawabannya sudah tersimpan — untuk melanjutkan setelah putus. */
  sudahDijawab: number[];
  /** Jarak antar perpindahan bagian, detik. */
  tempoDetik: number;
  /** Lama tes menurut rancangannya, detik. Bukan batas luar server. */
  durasiTesDetik: number;
  /**
   * Waktu yang SUDAH berjalan menurut server saat halaman ini dibuka.
   *
   * Nol pada pembukaan pertama; lebih dari nol kalau kandidat kembali setelah
   * browsernya tertutup. Dipakai supaya nomor bagian dan sisa waktu tidak
   * mulai ulang dari awal — kalau mulai ulang, kandidat yang sengaja menutup
   * browsernya mendapat waktu tambahan.
   */
  terpakaiDetik: number;
}) {
  const router = useRouter();
  const tempoMs = Math.max(1, tempoDetik) * 1000;

  /** Soal pertama yang belum ada jawabannya. */
  const mulaiDari = useMemo(() => {
    const selesai = new Set(sudahDijawab);
    const i = soal.findIndex((s) => !selesai.has(s.itemNumber));
    return i === -1 ? soal.length : i;
  }, [soal, sudahDijawab]);

  const [idx, setIdx] = useState(mulaiDari);
  const [terjawab, setTerjawab] = useState(sudahDijawab.length);
  const [bagian, setBagian] = useState(Math.floor(terpakaiDetik / Math.max(1, tempoDetik)) + 1);
  const [sisa, setSisa] = useState(Math.max(0, durasiTesDetik - terpakaiDetik));
  const [pesan, setPesan] = useState<string | null>(null);
  const [menutup, setMenutup] = useState(false);
  const [pilihan, setPilihan] = useState<number | null>(null);
  const [kedip, setKedip] = useState<{ soal: number; bagian: number } | null>(null);

  const sudahTutup = useRef(false);
  const timerKedip = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jedaSampai = useRef(0);

  /**
   * Titik acuan waktu. `performance.now()` dipakai, bukan `Date.now()`, karena ia
   * berjalan maju terus dan tidak ikut berubah kalau jam sistem kandidat
   * disesuaikan di tengah pengerjaan.
   */
  const acuan = useRef<number | null>(null);
  const masukSoalPada = useRef(0);

  /** idx versi ref — dibutuhkan metronom, yang berjalan di luar siklus render. */
  const idxRef = useRef(idx);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  /**
   * Nomor bagian versi ref.
   *
   * Metronom memutuskan perpindahan berdasarkan ini, bukan berdasarkan state,
   * supaya keputusannya tidak ikut terulang saat React memanggil ulang fungsi
   * pembaruan state — di dalamnya ada pengiriman jawaban ke server.
   */
  const bagianRef = useRef(bagian);

  /** Soal yang sudah punya jawaban, supaya penanda tidak menimpa jawaban. */
  const terpakai = useRef(new Set(sudahDijawab));

  const tutup = useCallback(
    (sebab: 'submitted' | 'timeup') => {
      if (sudahTutup.current) return;
      sudahTutup.current = true;
      router.replace(`/t/${token}/done?reason=${sebab}`);
    },
    [router, token],
  );

  const simpan = useCallback(
    async (item: Soal, jawaban: { angka: number } | { pindah: true }, dipakaiMs: number) => {
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ testItemId: item.id, answer: jawaban, timeSpentMs: dipakaiMs }),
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

  const kirim = useCallback(async () => {
    if (sudahTutup.current) return;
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

  /**
   * Metronom. Satu-satunya tempat yang memutuskan kapan bagian berganti dan
   * kapan tes berakhir.
   *
   * Semuanya dihitung dari SATU titik acuan, bukan dari penambahan bertahap.
   * Penambahan bertahap ("tambah 1 tiap detik") menumpuk kesalahan kalau tab
   * dipindah atau browser menahan timer-nya, dan yang melenceng justru tempo
   * yang sedang diukur.
   */
  useEffect(() => {
    if (menutup) return;

    const id = setInterval(() => {
      if (acuan.current === null) return;
      const berjalan = terpakaiDetik * 1000 + (performance.now() - acuan.current);

      setSisa(Math.max(0, Math.ceil((durasiTesDetik * 1000 - berjalan) / 1000)));

      if (berjalan >= durasiTesDetik * 1000) {
        void kirim();
        return;
      }

      const bagianSeharusnya = Math.floor(berjalan / tempoMs) + 1;
      if (bagianSeharusnya <= bagianRef.current) return;

      /**
       * Batas terlampaui: soal yang sedang terbuka hangus jadi penanda.
       *
       * Perbandingannya lewat ref, bukan lewat pembaruan state — fungsi
       * pembaruan state boleh dipanggil dua kali oleh React di mode
       * pengembangan, dan di dalamnya ada pengiriman ke server yang tidak boleh
       * berjalan dua kali.
       *
       * Soal yang sudah dijawab tidak boleh ditimpa. Itu bisa terjadi kalau
       * batasnya tiba pada milidetik yang sama dengan jawaban kandidat — dan
       * kalau ditimpa, jawaban yang benar berubah jadi soal hangus.
       */
      bagianRef.current = bagianSeharusnya;
      setBagian(bagianSeharusnya);

      const i = idxRef.current;
      const item = soal[i];
      if (!item || terpakai.current.has(item.itemNumber)) return;

      terpakai.current.add(item.itemNumber);
      void simpan(item, { pindah: true }, Math.round(performance.now() - masukSoalPada.current));
      setTerjawab((n) => n + 1);
      setKedip({ soal: item.itemNumber, bagian: bagianSeharusnya });
      if (timerKedip.current) clearTimeout(timerKedip.current);
      timerKedip.current = setTimeout(() => setKedip(null), KEDIP_MS);

      idxRef.current = i + 1;
      setIdx(i + 1);
      setPilihan(null);
      masukSoalPada.current = performance.now();
    }, 100);

    return () => clearInterval(id);
  }, [durasiTesDetik, kirim, menutup, simpan, soal, tempoMs, terpakaiDetik]);

  // Acuan waktu dipasang sekali, setelah render pertama.
  useEffect(() => {
    if (acuan.current === null) {
      acuan.current = performance.now();
      masukSoalPada.current = performance.now();
    }
  }, []);

  /**
   * Jam server tetap ditanya berkala. Bukan untuk mengatur tempo — itu urusan
   * metronom di atas — melainkan untuk mengetahui kalau attempt sudah ditutup
   * server (waktu habis, atau ditutup dari sisi lain).
   */
  useEffect(() => {
    const tanya = async () => {
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          tutup('timeup');
          return;
        }
        const body = (await res.json()) as { open: boolean };
        if (!body.open) tutup('timeup');
      } catch {
        // Putus sebentar bukan alasan menghentikan pengerjaan.
      }
    };
    void tanya();
    const id = setInterval(tanya, SYNC_MS);
    return () => clearInterval(id);
  }, [attemptId, tutup, token]);

  useEffect(
    () => () => {
      if (timerKedip.current) clearTimeout(timerKedip.current);
    },
    [],
  );

  const item = soal[idx];
  const habis = idx >= soal.length;

  const jawab = useCallback(
    (nilai: number) => {
      const sekarang = performance.now();
      if (!item || menutup || sekarang < jedaSampai.current) return;
      if (terpakai.current.has(item.itemNumber)) return;

      terpakai.current.add(item.itemNumber);
      jedaSampai.current = sekarang + JEDA_KLIK_MS;
      setPilihan(nilai);

      void simpan(item, { angka: nilai }, Math.round(sekarang - masukSoalPada.current));
      setTerjawab((n) => n + 1);

      // Maju seketika. Menundanya, walau seperempat detik, ikut terhitung
      // sebagai waktu kerja pada test yang mengukur kecepatan.
      idxRef.current = idx + 1;
      setIdx(idx + 1);
      setPilihan(null);
      masukSoalPada.current = sekarang;
    },
    [idx, item, menutup, simpan],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        jawab(Number(e.key));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jawab]);

  // Soal habis sebelum waktunya — jarang, tapi harus tertutup rapi.
  useEffect(() => {
    if (habis && !menutup) void kirim();
  }, [habis, kirim, menutup]);

  const menit = Math.floor(sisa / 60);
  const detik = sisa % 60;
  const totalBagian = Math.max(1, Math.ceil(durasiTesDetik / Math.max(1, tempoDetik)));

  return (
    <main className="mx-auto max-w-2xl p-4 sm:p-6">
      <header className="sticky top-0 z-10 -mx-4 mb-5 border-b border-slate-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            <p className="text-xs text-slate-600">
              Soal {Math.min(idx + 1, soal.length)} dari {soal.length} · bagian{' '}
              {Math.min(bagian, totalBagian)} dari {totalBagian}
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

      {habis || menutup ? (
        <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          {habis ? 'Semua soal sudah dikerjakan.' : 'Waktu selesai.'} Sedang mengirim…
        </p>
      ) : (
        <>
          {/* Diberitahukan SETELAH kejadian, bukan sebelum — lihat catatan 3 di
              kepala berkas. Tempatnya disediakan tetap supaya kotak soal tidak
              bergeser naik-turun saat tulisannya muncul dan hilang. */}
          <div className="mb-3 flex h-8 items-center justify-center" aria-live="polite">
            {kedip ? (
              <p className="rounded bg-amber-500 px-3 py-1 text-xs font-semibold tracking-wide text-white">
                PINDAH — bagian {kedip.bagian}, soal {kedip.soal} dilewati
              </p>
            ) : null}
          </div>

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
            <p className="mt-2 text-center text-xs text-slate-500">
              Bisa juga langsung menekan angka <span className="font-mono">0</span>–
              <span className="font-mono">9</span> di papan ketik. Jawaban tidak bisa diubah dan
              tidak bisa kembali ke soal sebelumnya.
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
          dirancang untuk habis dikerjakan — lihat catatan 6 di kepala berkas.
        */}
        <button
          type="button"
          onClick={() => {
            if (window.confirm('Berhenti dan kirim sekarang? Sisa soal tidak bisa dikerjakan lagi.')) {
              void kirim();
            }
          }}
          disabled={menutup}
          className="w-full rounded border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {menutup ? 'Mengirim…' : 'Berhenti & kirim'}
        </button>
        <p className="mt-2 text-center text-xs text-slate-500">
          Tidak perlu ditekan kalau Anda mengerjakan sampai waktunya habis — pengiriman berjalan
          sendiri.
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
                <td key={k} className="h-12 w-12 border border-slate-400 text-center align-middle">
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
