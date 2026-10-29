'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PesanKoneksi, useKoneksiWaktu } from './KoneksiWaktu';
import { bacaStatusWaktu } from '@/lib/waktu-sinkron';

/**
 * Layar pengerjaan Kraepelin.
 *
 * Berbeda dari ketiga runner lain, dan hampir semua perbedaannya adalah
 * pengukurannya itu sendiri — bukan pilihan tampilan:
 *
 *  1. **Waktu dihitung di browser.** Kalau tiap pergantian kolom harus menunggu
 *     jawaban server, jeda jaringan ikut terhitung sebagai waktu kerja. Server
 *     tetap memegang batas luar lewat `deadlineAt`, dan engine membandingkan
 *     waktu versi browser dengan jam server lalu menandai selisihnya sebagai
 *     peringatan pada hasil.
 *
 *  2. **Satu penyimpanan = satu kolom.** Dengan tempo 15 detik, menyimpan tiap
 *     penjumlahan berarti satu permintaan tiap setengah detik. Menyimpan per
 *     kolom juga membuat pengerjaan tahan mati listrik: browser tertutup di
 *     kolom 30, tiga puluh kolom pertama sudah aman.
 *
 *  3. **Penyimpanan tidak pernah menahan metronom.** Kiriman diantre dan
 *     berjalan sendiri; kolom tetap berpindah tepat waktu walau jaringan
 *     tersendat. Antreannya diurutkan supaya kolom tidak tersimpan terbalik.
 *
 *  4. **Tidak ada tombol mundur dan tidak ada perbaikan.** Sama seperti versi
 *     kertas. Yang diukur adalah tempo, bukan ketelitian setelah dipikir ulang.
 *
 *  5. **Kursor diam, angkanya yang bergerak.** Titik ketik selalu di posisi
 *     layar yang sama supaya mata tidak ikut berpindah — pada test kecepatan,
 *     perjalanan mata ikut terhitung sebagai waktu kerja.
 */

type Kolom = { id: string; itemNumber: number; angka: number[] };

/**
 * Kolom latihan. TIDAK disimpan, TIDAK dinilai, dan sengaja tidak diambil dari
 * bank soal — kalau memakai salah satu kolom asli, kandidat sudah mengerjakan
 * sebagian tesnya sebelum tesnya mulai.
 *
 * Panjangnya sama dengan kolom asli supaya rasanya sama: sama-sama tidak
 * mungkin habis dalam satu tempo.
 */
const ANGKA_LATIHAN = [
  ...'156416274353854647847467935795649734797632489576125821874574',
].map(Number);

/** Berapa angka digambar di bawah dan di atas titik ketik. */
const TAMPAK_BAWAH = 3;
const TAMPAK_ATAS = 5;

const SYNC_MS = 15_000;

type Fase = 'PERIKSA' | 'SIAP' | 'LATIHAN' | 'JEDA' | 'TES' | 'KIRIM';

export default function KraepelinRunner({
  token,
  attemptId,
  testName,
  instructions,
  tempoDetik,
  kolom,
  sudahDikerjakan,
}: {
  token: string;
  attemptId: string;
  testName: string;
  instructions: string | null;
  tempoDetik: number;
  /** Deret angka tiap kolom, sudah dalam URUTAN KERJA. */
  kolom: Kolom[];
  /** Nomor kolom yang jawabannya sudah tersimpan — untuk melanjutkan setelah putus. */
  sudahDikerjakan: number[];
}) {
  const router = useRouter();
  const tempoMs = tempoDetik * 1000;

  /**
   * Kolom pertama yang belum ada jawabannya.
   *
   * Kandidat yang browsernya mati di tengah jalan melanjutkan dari sini, bukan
   * mengulang dari awal — jawaban yang sudah tersimpan tidak boleh dikerjakan
   * dua kali, dan tidak boleh hilang.
   */
  const mulaiDari = useMemo(() => {
    const set = new Set(sudahDikerjakan);
    const i = kolom.findIndex((k) => !set.has(k.itemNumber));
    return i;
  }, [kolom, sudahDikerjakan]);

  /**
   * `-1` berarti seluruh kolom sudah tersimpan — kandidat memuat ulang halaman
   * setelah kolom terakhir terkirim tapi sebelum tesnya sempat ditutup. Ia ikut
   * dihitung "melanjutkan", supaya tidak diseret mengulang latihan hanya untuk
   * sampai ke pengiriman.
   */
  const semuaSelesai = mulaiDari === -1;
  const melanjutkan = mulaiDari > 0 || semuaSelesai;

  const [fase, setFase] = useState<Fase>(melanjutkan ? 'TES' : 'PERIKSA');
  const [idx, setIdx] = useState(mulaiDari === -1 ? 0 : mulaiDari);
  const [jawaban, setJawaban] = useState<number[]>([]);
  const [sisaMs, setSisaMs] = useState(tempoMs);
  const [gagalSimpan, setGagalSimpan] = useState(0);
  const [catatan, setCatatan] = useState<string | null>(null);

  const jawabanRef = useRef<number[]>([]);
  const mulaiRef = useRef(0);
  const selesaiRef = useRef(false);
  const antrean = useRef<Promise<void>>(Promise.resolve());

  const angkaAktif = fase === 'LATIHAN' ? ANGKA_LATIHAN : (kolom[idx]?.angka ?? []);
  const maksJawaban = Math.max(0, angkaAktif.length - 1);
  const posisi = jawaban.length;

  const tutup = useCallback(
    (sebab: 'submitted' | 'timeup') => {
      if (selesaiRef.current) return;
      selesaiRef.current = true;
      router.replace(`/t/${token}/done?reason=${sebab}`);
    },
    [router, token],
  );

  // --- Menyimpan satu kolom ---

  const simpan = useCallback(
    (k: Kolom, isi: number[], mulaiMs: number, selesaiMs: number) => {
      // Diantre, bukan dijalankan langsung: dua kiriman yang berangkat
      // bersamaan bisa tiba terbalik, dan kolom 12 menimpa kolom 13.
      antrean.current = antrean.current
        .catch(() => undefined)
        .then(async () => {
          try {
            const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                testItemId: k.id,
                answer: { jawaban: isi, mulaiMs, selesaiMs },
                timeSpentMs: selesaiMs - mulaiMs,
              }),
            });
            if (res.status === 409) {
              const body = await res.json().catch(() => ({}));
              if (body.code === 'TIME_UP' || body.code === 'CLOSED') tutup('timeup');
              return;
            }
            if (!res.ok) setGagalSimpan((n) => n + 1);
          } catch {
            setGagalSimpan((n) => n + 1);
          }
        });
    },
    [attemptId, token, tutup],
  );

  const kirimSemua = useCallback(async () => {
    setFase('KIRIM');
    // Kolom terakhir harus benar-benar sampai sebelum tesnya ditutup.
    await antrean.current.catch(() => undefined);
    const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, {
      method: 'POST',
    });
    if (!res.ok && res.status !== 409) {
      setCatatan('Gagal mengirim. Coba muat ulang halaman ini.');
      return;
    }
    tutup('submitted');
  }, [attemptId, token, tutup]);

  // --- Metronom ---

  const lanjut = useCallback(() => {
    const isi = jawabanRef.current;
    const mulai = mulaiRef.current;
    const selesai = performance.now();

    jawabanRef.current = [];
    setJawaban([]);

    if (fase === 'LATIHAN') {
      setFase('JEDA');
      return;
    }

    const k = kolom[idx];
    if (k) simpan(k, isi, Math.round(mulai), Math.round(selesai));

    if (idx + 1 >= kolom.length) {
      void kirimSemua();
      return;
    }
    setIdx((i) => i + 1);
  }, [fase, idx, kolom, kirimSemua, simpan]);

  const lanjutRef = useRef(lanjut);
  useEffect(() => {
    lanjutRef.current = lanjut;
  }, [lanjut]);

  useEffect(() => {
    if (fase !== 'LATIHAN' && fase !== 'TES') return;

    mulaiRef.current = performance.now();
    jawabanRef.current = [];
    setJawaban([]);
    setSisaMs(tempoMs);

    // 100 ms cukup halus untuk bilah waktu, dan jauh lebih hemat daripada
    // menggambar ulang tiap frame selama 12 menit.
    const id = setInterval(() => {
      const lewat = performance.now() - mulaiRef.current;
      if (lewat >= tempoMs) {
        lanjutRef.current();
      } else {
        setSisaMs(tempoMs - lewat);
      }
    }, 100);
    return () => clearInterval(id);
  }, [fase, idx, tempoMs]);

  // --- Tombol angka ---

  useEffect(() => {
    if (fase !== 'LATIHAN' && fase !== 'TES') return;

    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key < '0' || e.key > '9') return;
      e.preventDefault();
      if (jawabanRef.current.length >= maksJawaban) return;
      const next = [...jawabanRef.current, Number(e.key)];
      jawabanRef.current = next;
      setJawaban(next);
    }

    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fase, maksJawaban]);

  // --- Batas luar dari server ---

  const koneksi = useKoneksiWaktu();
  const { gagal: koneksiGagal, tersambung: koneksiTersambung } = koneksi;

  useEffect(() => {
    if (fase === 'KIRIM') return;
    const cek = async () => {
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
          cache: 'no-store',
        });
        // Galat sementara diulang, bukan dibaca sebagai waktu habis (BUG-002).
        const baca = bacaStatusWaktu(res.status);
        if (baca === 'TUTUP') return tutup('timeup');
        if (baca === 'ULANG') return koneksiGagal(() => void cek());
        const body = (await res.json()) as { open: boolean };
        koneksiTersambung();
        if (!body.open) tutup('timeup');
      } catch {
        // Putus sementara bukan alasan menghentikan pengerjaan.
        koneksiGagal(() => void cek());
      }
    };
    void cek();
    const id = setInterval(cek, SYNC_MS);
    return () => clearInterval(id);
  }, [attemptId, fase, token, tutup, koneksiGagal, koneksiTersambung]);

  // Semua kolom ternyata sudah tersimpan — tinggal ditutup.
  useEffect(() => {
    if (semuaSelesai && fase === 'TES') void kirimSemua();
  }, [fase, kirimSemua, semuaSelesai]);

  // ============================================================
  // TAMPILAN
  // ============================================================

  if (fase === 'PERIKSA') {
    return (
      <PeriksaKeyboard
        testName={testName}
        onLanjut={() => setFase('SIAP')}
      />
    );
  }

  if (fase === 'SIAP' || fase === 'JEDA') {
    const latihan = fase === 'SIAP';
    return (
      <main className="mx-auto max-w-2xl p-6">
        <div className="rounded-lg border border-zinc-200 bg-white p-6">
          <h1 className="text-xl font-semibold">{testName}</h1>

          {latihan ? (
            <>
              {instructions && (
                <p className="mt-4 whitespace-pre-line rounded bg-zinc-50 p-4 text-sm text-zinc-700">
                  {instructions}
                </p>
              )}
              <div className="mt-4 rounded border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
                <p className="font-semibold">Satu kolom latihan dulu.</p>
                <p className="mt-1">
                  Tidak dinilai. Gunanya supaya Anda merasakan perpindahan kolom sebelum tes yang
                  sebenarnya dimulai.
                </p>
              </div>
            </>
          ) : (
            <div className="mt-4 rounded border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
              <p className="font-semibold">Latihan selesai.</p>
              <p className="mt-1">
                Berikutnya yang dinilai: <strong>{kolom.length} kolom</strong>, masing-masing{' '}
                {tempoDetik} detik. Seluruhnya sekitar{' '}
                {Math.round((kolom.length * tempoDetik) / 60)} menit tanpa jeda.
              </p>
            </div>
          )}

          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-zinc-600">
            <li>Jumlahkan dua angka bersebelahan, ketik satuannya. 8 + 5 = 13, ketik 3.</li>
            <li>Dikerjakan dari bawah ke atas, mengikuti tanda di layar.</li>
            <li>Kolom berpindah sendiri tiap {tempoDetik} detik — tidak bisa kembali.</li>
            <li>Jawaban yang sudah diketik tidak bisa diperbaiki.</li>
            <li>Kolom memang tidak mungkin habis. Kerjakan saja sebanyak yang Anda bisa.</li>
          </ul>

          <button
            onClick={() => setFase(latihan ? 'LATIHAN' : 'TES')}
            className="mt-6 w-full rounded bg-brand-600 px-4 py-3 font-medium text-white"
          >
            {latihan ? 'Mulai latihan' : 'Mulai tes sekarang'}
          </button>
        </div>
      </main>
    );
  }

  if (fase === 'KIRIM') {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <div className="rounded-lg border border-zinc-200 bg-white p-6 text-center">
          <p className="font-medium">Mengirim jawaban…</p>
          <p className="mt-1 text-sm text-zinc-500">Jangan tutup halaman ini.</p>
          {catatan && <p className="mt-4 rounded bg-rose-50 p-3 text-sm text-rose-700">{catatan}</p>}
        </div>
      </main>
    );
  }

  // --- Layar pengerjaan ---

  const nomorKolom = fase === 'LATIHAN' ? 0 : idx + 1;
  const persen = Math.max(0, Math.min(100, (sisaMs / tempoMs) * 100));

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col p-4 sm:p-6">
      <PesanKoneksi tampil={koneksi.putus} />
      <header className="mb-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm font-medium">
            {fase === 'LATIHAN' ? (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900">Latihan</span>
            ) : (
              <>
                Kolom <span className="tabular-nums">{nomorKolom}</span> dari{' '}
                <span className="tabular-nums">{kolom.length}</span>
              </>
            )}
          </p>
          <p className="text-xs text-zinc-500">
            <span className="tabular-nums">{posisi}</span> terisi
          </p>
        </div>

        {/* Bilah waktu, bukan angka mundur. Angka yang berkedip tiap detik
            menarik mata dari kolomnya — dan pada test kecepatan, perjalanan
            mata ikut terhitung sebagai waktu kerja. */}
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200"
          role="progressbar"
          aria-label="Sisa waktu kolom ini"
          aria-valuemin={0}
          aria-valuemax={tempoDetik}
          aria-valuenow={Math.ceil(sisaMs / 1000)}
        >
          <div
            className={`h-full rounded-full ${persen < 20 ? 'bg-amber-500' : 'bg-brand-600'}`}
            style={{ width: `${persen}%` }}
          />
        </div>
      </header>

      <KolomAngka angka={angkaAktif} jawaban={jawaban} posisi={posisi} />

      <p className="mt-4 text-center text-xs text-zinc-500">
        Ketik satuan hasil penjumlahan. Kolom berpindah sendiri.
      </p>

      {posisi >= maksJawaban && maksJawaban > 0 && (
        <p className="mt-2 rounded bg-brand-50 p-2.5 text-center text-xs text-brand-800">
          Kolom ini sudah habis. Tunggu perpindahan.
        </p>
      )}

      {/* Kegagalan menyimpan diberitahukan apa adanya, tapi TIDAK menghentikan
          pengerjaan — kolom berikutnya masih bisa tersimpan, dan menghentikan
          kandidat karena satu kolom hilang justru merusak lebih banyak. */}
      {gagalSimpan > 0 && (
        <p className="mt-2 rounded bg-amber-50 p-2.5 text-center text-xs text-amber-900">
          {gagalSimpan} kolom gagal tersimpan. Periksa koneksi — lanjutkan saja mengerjakan.
        </p>
      )}
    </main>
  );
}

/**
 * Deret angka satu kolom, digambar dari BAWAH ke ATAS.
 *
 * Angka di `angka` tersimpan menurut urutan kerja, jadi indeks 0 digambar
 * paling bawah dan urutan DOM-nya dibalik.
 *
 * Jendelanya bergerak, titik ketiknya diam. Kalau sebaliknya — kursor turun
 * menyusuri kolom yang diam — mata kandidat ikut berjalan sepanjang layar, dan
 * itu terhitung sebagai waktu kerja pada test yang justru mengukur kecepatan.
 */
function KolomAngka({
  angka,
  jawaban,
  posisi,
}: {
  angka: number[];
  jawaban: number[];
  posisi: number;
}) {
  const dari = posisi - TAMPAK_BAWAH;
  const sampai = posisi + 1 + TAMPAK_ATAS;

  const baris: React.ReactNode[] = [];
  for (let i = dari; i <= sampai; i++) {
    const ada = i >= 0 && i < angka.length;

    baris.push(
      <div key={`a-${i}`} className="flex h-8 items-center justify-center">
        {ada ? (
          <span className="font-mono text-2xl leading-none text-zinc-900">{angka[i]}</span>
        ) : (
          <span className="sr-only">kosong</span>
        )}
      </div>,
    );

    if (i === sampai) break;

    const isiJawaban = i < jawaban.length ? jawaban[i] : null;
    const sedang = i === posisi;

    baris.push(
      <div key={`j-${i}`} className="flex h-8 items-center justify-center">
        {sedang ? (
          <span className="flex h-7 w-7 items-center justify-center rounded bg-brand-600 font-mono text-lg text-white">
            <span className="animate-pulse">_</span>
          </span>
        ) : isiJawaban !== null ? (
          <span className="font-mono text-lg leading-none text-brand-700">{isiJawaban}</span>
        ) : null}
      </div>,
    );
  }

  return (
    <div
      className="flex flex-1 items-center justify-center rounded-lg border border-zinc-200 bg-white py-4"
      aria-live="off"
    >
      {/* Dibalik supaya indeks 0 berada di bawah. */}
      <div className="flex flex-col-reverse">{baris}</div>
    </div>
  );
}

/**
 * Penghalang untuk perangkat tanpa keyboard fisik.
 *
 * Mengetik di papan ketik layar jauh lebih lambat daripada di keyboard, dan
 * selisihnya tidak tetap antar orang — hasil dari dua perangkat berbeda tidak
 * bisa dibandingkan sama sekali. Itu bukan ketidaknyamanan, itu membuat
 * angkanya tidak berarti.
 *
 * Penebakan perangkat selalu bisa meleset, jadi kuncinya dibuka oleh bukti yang
 * paling langsung: menekan tombol angka. Kalau tombolnya ada, tesnya jalan.
 */
function PeriksaKeyboard({ testName, onLanjut }: { testName: string; onLanjut: () => void }) {
  const [layarSentuh, setLayarSentuh] = useState<boolean | null>(null);

  useEffect(() => {
    const kasar = window.matchMedia('(pointer: coarse)').matches;
    const tanpaTetikus = window.matchMedia('(hover: none)').matches;
    setLayarSentuh(kasar && tanpaTetikus);
  }, []);

  useEffect(() => {
    if (layarSentuh !== true) return;
    function onKey(e: KeyboardEvent) {
      if (e.key >= '0' && e.key <= '9') onLanjut();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layarSentuh, onLanjut]);

  useEffect(() => {
    if (layarSentuh === false) onLanjut();
  }, [layarSentuh, onLanjut]);

  if (layarSentuh !== true) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p className="text-sm text-zinc-500">Menyiapkan…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-6">
        <h1 className="text-lg font-semibold text-amber-900">
          {testName} perlu dikerjakan dari komputer
        </h1>
        <p className="mt-3 text-sm text-amber-900">
          Tes ini mengukur kecepatan berhitung, dan seluruh jawabannya diketik lewat tombol angka.
          Mengetik di papan ketik layar jauh lebih lambat — hasilnya tidak bisa dibandingkan dengan
          kandidat lain, jadi angkanya tidak akan berarti apa-apa.
        </p>
        <p className="mt-3 text-sm text-amber-900">
          Silakan buka link yang sama dari komputer atau laptop. Kemajuan Anda tidak hilang.
        </p>
        <p className="mt-4 rounded border border-amber-300 bg-white p-3 text-xs text-zinc-600">
          Perangkat Anda sebenarnya punya keyboard fisik? Tekan tombol angka mana pun sekarang untuk
          melanjutkan.
        </p>
      </div>
    </main>
  );
}
