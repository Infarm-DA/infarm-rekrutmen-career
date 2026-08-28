'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Layar pengerjaan Kraepelin bentuk KOTAK.
 *
 * Keputusan yang membentuk layar ini, beserta alasannya:
 *
 *  1. **Perpindahan bagian MANUAL — kandidat sendiri yang menekan PINDAH.**
 *     Ditetapkan HRD, 28 Agustus 2026, menggantikan perpindahan otomatis yang
 *     berlaku sejak 18 Agustus. Aba-abanya tetap dari mesin (tiap `tempoDetik`),
 *     tapi yang menekan orangnya — persis seperti tes manual, tempat pengawas
 *     mengucapkan "pindah" dan peserta memindahkan penanya sendiri.
 *
 *     Ikutannya: jumlah pindah **tidak lagi dijamin tepat 31**. Kandidat bisa
 *     tertinggal atau menekan berlebih, dan selisihnya kembali bermakna — itulah
 *     yang dikoreksi engine v2. Kekurangan memindahkan sebanyak itu dari benar
 *     ke salah, kelebihan menambah salah.
 *
 *  2. **Soal yang sedang terbuka saat PINDAH ditekan HANGUS jadi penanda.**
 *     Terlihat seperti pemborosan, tapi justru inilah penopang tabel normanya:
 *     130 soal dikurangi 31 penanda menyisakan 99 jawaban, dan 99 itu puncak
 *     skala Kecepatan. Yang menjaga angka itu sekarang bukan mesin melainkan
 *     koreksi di engine — kandidat yang menekan kurang dari 31 kali tetap
 *     berhenti di 99 karena kelebihan jawabannya dipindahkan jadi salah.
 *
 *  3. **Hitungan menuju aba-aba DITAMPILKAN.** Ini kebalikan dari rancangan
 *     18 Agustus, dan pembalikannya wajib: kalau kandidat harus menekan sendiri,
 *     ia harus tahu kapan. Menyembunyikan hitungannya berarti meminta orang
 *     menebak waktu, lalu menghukumnya karena tebakannya meleset.
 *
 *     Keberatan lama — "kandidat bisa mengulur supaya soal sulit yang hangus" —
 *     memang jadi mungkin lagi. Yang menahannya sekarang bukan
 *     ketidaktahuan melainkan harganya: mengulur berarti berhenti menjawab, dan
 *     jumlah benar turun lebih cepat daripada keuntungan satu soal yang
 *     dihindari.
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

  /**
   * Berapa kali aba-aba SEHARUSNYA muncul sepanjang tes.
   *
   * 8 menit / 15 detik = 32 selang, dipisahkan 31 batas. Diturunkan dari config,
   * bukan ditulis 31: kalau durasi atau temponya diubah dan angka ini
   * tertinggal, sasaran di layar berbeda dari yang dipakai engine menilai — dan
   * kandidat dihukum karena mengikuti angka yang salah.
   */
  const sasaranPindah = Math.max(
    0,
    Math.floor(durasiTesDetik / Math.max(1, tempoDetik)) - 1,
  );

  const [idx, setIdx] = useState(mulaiDari);
  const [terjawab, setTerjawab] = useState(sudahDijawab.length);
  const [bagian, setBagian] = useState(Math.floor(terpakaiDetik / Math.max(1, tempoDetik)) + 1);
  const [sisa, setSisa] = useState(Math.max(0, durasiTesDetik - terpakaiDetik));
  /** Sisa detik menuju aba-aba berikutnya. Ditampilkan — lihat catatan 3. */
  const [sisaAba, setSisaAba] = useState(tempoDetik);
  /**
   * Berapa aba-aba yang SUDAH lewat, dan berapa kali kandidat sudah menekan.
   *
   * Bedanya yang dipakai layar memberi tahu "Anda tertinggal". Keduanya dihitung
   * terpisah dengan sengaja: aba-aba berjalan menurut jam, penekanan menurut
   * orangnya, dan justru selisih itulah yang dinilai.
   */
  const [abaLewat, setAbaLewat] = useState(0);
  const [jumlahPindah, setJumlahPindah] = useState(0);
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
   * Metronom. Sejak perpindahan jadi manual (28 Agustus 2026) ia **tidak lagi
   * memindahkan apa pun** — tugasnya tinggal dua: memberi aba-aba, dan
   * menghentikan tes saat waktunya habis.
   *
   * Semuanya dihitung dari SATU titik acuan, bukan dari penambahan bertahap.
   * Penambahan bertahap ("tambah 1 tiap detik") menumpuk kesalahan kalau tab
   * dipindah atau browser menahan timer-nya, dan yang melenceng justru tempo
   * yang sedang diukur.
   *
   * Jadwal aba-abanya MUTLAK dari awal tes, bukan dihitung ulang dari penekanan
   * terakhir. Kalau ikut penekanan, kandidat yang menekan terlambat menggeser
   * seluruh jadwal sesudahnya dan bisa tetap mencapai 31 — padahal ia memang
   * tertinggal, dan tertinggal itulah yang sedang diukur.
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

      // Aba-aba ke berapa yang sudah lewat. Dibatasi sasaran supaya hitungan di
      // layar tidak melampaui angka yang dipakai engine menilai.
      setAbaLewat(Math.min(sasaranPindah, Math.floor(berjalan / tempoMs)));
      setSisaAba(Math.max(0, Math.ceil((tempoMs - (berjalan % tempoMs)) / 1000)));
    }, 100);

    return () => clearInterval(id);
  }, [durasiTesDetik, kirim, menutup, sasaranPindah, tempoMs, terpakaiDetik]);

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

  /**
   * Tombol PINDAH. Soal yang sedang terbuka hangus jadi penanda batas segmen.
   *
   * Bentuknya sama persis dengan penanda yang dulu dipasang metronom, jadi
   * engine tidak perlu tahu bedanya — yang berubah cuma siapa yang menekannya.
   *
   * Soal yang sudah dijawab TIDAK ditimpa. Itu bisa terjadi kalau tombolnya
   * ditekan pada milidetik yang sama dengan jawaban, dan kalau ditimpa, jawaban
   * yang benar berubah jadi soal hangus.
   */
  const pindah = useCallback(() => {
    const sekarang = performance.now();
    if (!item || menutup || sekarang < jedaSampai.current) return;
    if (terpakai.current.has(item.itemNumber)) return;

    terpakai.current.add(item.itemNumber);
    jedaSampai.current = sekarang + JEDA_KLIK_MS;

    bagianRef.current += 1;
    setBagian(bagianRef.current);
    setJumlahPindah((n) => n + 1);

    void simpan(item, { pindah: true }, Math.round(sekarang - masukSoalPada.current));
    setTerjawab((n) => n + 1);
    setKedip({ soal: item.itemNumber, bagian: bagianRef.current });
    if (timerKedip.current) clearTimeout(timerKedip.current);
    timerKedip.current = setTimeout(() => setKedip(null), KEDIP_MS);

    idxRef.current = idx + 1;
    setIdx(idx + 1);
    setPilihan(null);
    masukSoalPada.current = sekarang;
  }, [idx, item, menutup, simpan]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        jawab(Number(e.key));
        return;
      }
      // Spasi untuk PINDAH. Bukan Enter: Enter menekan ulang tombol yang sedang
      // terpilih, dan pada layar ini tombol itu bisa saja salah satu angka.
      if (e.key === ' ') {
        e.preventDefault();
        pindah();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [jawab, pindah]);

  // Soal habis sebelum waktunya — jarang, tapi harus tertutup rapi.
  useEffect(() => {
    if (habis && !menutup) void kirim();
  }, [habis, kirim, menutup]);

  const menit = Math.floor(sisa / 60);
  const detik = sisa % 60;
  const totalBagian = Math.max(1, Math.ceil(durasiTesDetik / Math.max(1, tempoDetik)));

  /**
   * Berapa aba-aba yang lewat tanpa ditekan.
   *
   * Ditampilkan apa adanya, bukan disembunyikan. Kandidat yang tertinggal berhak
   * tahu — nilainya memang berkurang karenanya, dan menyembunyikannya berarti
   * menghukum orang atas hal yang tidak pernah diberitahukan kepadanya.
   */
  const tertinggal = Math.max(0, abaLewat - jumlahPindah);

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
          {/* Aba-aba. DITAMPILKAN sebelum kejadian sejak perpindahan jadi
              manual — kalau kandidat harus menekan sendiri, ia harus tahu
              kapan. Tempatnya disediakan tetap supaya kotak soal tidak bergeser
              naik-turun saat tulisannya berganti. */}
          <div className="mb-3 flex h-8 items-center justify-center" aria-live="polite">
            {kedip ? (
              <p className="rounded bg-slate-700 px-3 py-1 text-xs font-semibold tracking-wide text-white">
                Soal {kedip.soal} dilewati — sekarang bagian {kedip.bagian}
              </p>
            ) : tertinggal > 0 ? (
              <p className="animate-pulse rounded bg-amber-500 px-3 py-1 text-xs font-bold tracking-widest text-white">
                TEKAN PINDAH SEKARANG
              </p>
            ) : (
              <p className="text-xs text-slate-500">
                Pindah berikutnya dalam{' '}
                <span className="font-mono font-semibold tabular-nums text-slate-700">
                  {sisaAba}
                </span>{' '}
                detik
              </p>
            )}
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

          {/* Tombol PINDAH.
              Sengaja BESAR dan terpisah dari deretan angka, dengan jarak yang
              lebar di antaranya: menekannya berarti melewatkan soal yang sedang
              terbuka, dan itu tidak bisa dibatalkan. Tombol yang berdempetan
              dengan angka jadi salah tekan, dan salah tekan di sini memakan satu
              soal. */}
          <section className="mt-6">
            <button
              type="button"
              onClick={pindah}
              disabled={menutup}
              className={`w-full rounded-lg border-2 py-4 text-base font-bold tracking-widest transition disabled:opacity-50 ${
                tertinggal > 0
                  ? 'border-amber-500 bg-amber-500 text-white hover:bg-amber-600'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              PINDAH
            </button>
            <p className="mt-2 text-center text-xs text-slate-500">
              Sudah <span className="font-semibold tabular-nums">{jumlahPindah}</span> dari{' '}
              <span className="font-semibold tabular-nums">{sasaranPindah}</span> kali
              {tertinggal > 0 && (
                <span className="text-amber-700"> · tertinggal {tertinggal}</span>
              )}
              . Bisa juga dengan menekan <span className="font-mono">spasi</span>. Soal yang sedang
              terbuka akan dilewati — itu memang seharusnya.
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
