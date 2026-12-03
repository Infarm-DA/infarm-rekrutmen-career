'use client';

import { createContext, useContext, useEffect, useId, useRef } from 'react';
import { HURUF } from './SkalaHuruf';
import { IconTutup } from './Icons';

/** T014: latar yang ditekan sesingkat ini sesudah jendela muncul adalah sisa klik ganda. */
const JEDA_KLIK_GANDA_MS = 400;

/** Jumlah jendela yang sedang terbuka — gulir halaman dikunci selama > 0. */
let jendelaTerbuka = 0;
function kunciGulir(langkah: 1 | -1) {
  jendelaTerbuka = Math.max(0, jendelaTerbuka + langkah);
  document.body.style.overflow = jendelaTerbuka > 0 ? 'hidden' : '';
}

/**
 * Id judul jendela, untuk `aria-labelledby` (BUG-013). Lewat context supaya
 * `KepalaModal` yang disusun pemakai sendiri (TinjauHasilTes, dsb.) ikut
 * menamai dialognya.
 */
const IdJudulModal = createContext<string | undefined>(undefined);

/** Elemen yang bisa menerima fokus lewat Tab — dikurung di dalam kartu. */
const BISA_DIFOKUS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function yangBisaDifokus(kartu: HTMLElement): HTMLElement[] {
  return [...kartu.querySelectorAll<HTMLElement>(BISA_DIFOKUS)].filter((el) => el.getClientRects().length > 0);
}

/**
 * Jendela mengambang di atas halaman.
 *
 * Ada karena "Catat lamaran" dan "Impor CSV Glints" sebelumnya membuka panel
 * yang **mendorong tabel ke bawah**: HRD yang sedang membaca baris tertentu
 * kehilangan tempatnya, dan setelah menutup panelnya harus mencari ulang. Yang
 * mengambang meninggalkan tabelnya di tempat.
 *
 * Tiga hal yang dijaga di sini, dan ketiganya soal bisa keluar lagi:
 *
 *  - **Esc menutup.** Jendela yang hanya bisa ditutup dengan menemukan tombol
 *    silang kecil adalah jendela yang membuat orang menutup seluruh tabnya.
 *  - **Menekan latar gelap menutup**, tapi menekan di dalam isinya tidak —
 *    kalau tidak, satu geseran saat memilih teks akan membuang isian yang
 *    sedang diketik.
 *  - **Isinya bergulir sendiri**, bukan halaman di belakangnya. Form panjang di
 *    layar pendek harus tetap bisa dicapai ujungnya.
 *
 * **Kartu putihnya disediakan DI SINI, bukan oleh isinya** (27 Agustus 2026).
 * Sebelumnya tiap pemakai menyusun kartunya masing-masing, dan lima di antaranya
 * lupa — isinya tergambar langsung di atas lapisan gelap yang buram, jadi
 * tulisannya nyaris tidak terbaca dan tombol bergaris tepi tidak lagi kelihatan
 * seperti tombol. Kegagalannya tidak memunculkan error apa pun; yang
 * menemukannya orang yang sedang memakainya. Bentuk kartu yang ditulis ulang di
 * tiap pemakai cepat atau lambat ada satu yang tertinggal.
 *
 * **Kepala dan kaki juga disediakan di sini** (mockup Oktober 2026, bagian
 * 8.4): kepala berisi judul Montserrat 18/700, keterangan 12px, dan tombol ✕;
 * kaki berlatar zinc-50 dengan keterangan di kiri dan tombol di kanan. Alasan
 * yang sama dengan kartunya — kepala yang ditulis ulang tiap pemakai membuat
 * satu pop-up punya tombol silang dan yang lain tidak.
 *
 * Dua cara memakainya: isi `judul` (+ `keterangan`, `kaki`) lewat prop, atau
 * susun sendiri dari `KepalaModal` / `IsiModal` / `KakiModal` — untuk komponen
 * yang menggambar seluruh isi jendelanya sendiri (TinjauHasilTes, dsb.).
 */
export default function Modal({
  tutup,
  children,
  label,
  tinggiTetap = false,
  penuh = false,
  lebar = false,
  judul,
  keterangan,
  kaki,
  keteranganKaki,
  judulKecil,
  aksiKepala,
  tahan = false,
  skala,
}: {
  tutup: () => void;
  children: React.ReactNode;
  /** Dibaca pembaca layar sebagai nama jendelanya. Bawaannya `judul`. */
  label?: string;
  /** Diisi → Modal menggambar kepala, isi, dan kaki sendiri. */
  judul?: React.ReactNode;
  keterangan?: React.ReactNode;
  /** Lihat `KepalaModal`. */
  judulKecil?: React.ReactNode;
  aksiKepala?: React.ReactNode;
  /**
   * `'nama'` (mockup S-05, 27 Nov 2026): kepala berskala huruf baru — nama
   * Montserrat 22/700, `judulKecil` jadi penanda kapital kecil cokelat. Hanya
   * Detail kandidat, Link tes, Hasil kandidat; jendela lain tidak berubah.
   */
  skala?: 'nama';
  /** Tombol di kanan kaki. Tanpa ini kaki tidak digambar. */
  kaki?: React.ReactNode;
  /** Keterangan di kiri kaki. */
  keteranganKaki?: React.ReactNode;
  /**
   * Mengunci tinggi kartunya setinggi layar dan menjadikannya kolom flex,
   * supaya isinya sendiri yang mengatur bagian mana yang bergulir.
   *
   * Dipakai jendela yang kepala dan tombol keputusannya harus tetap terlihat
   * selagi isinya digulir — pada jendela panjang, tombol yang ikut terdorong ke
   * bawah membuat orang mengira keputusannya belum bisa diambil. Bawaannya
   * `false`: jendela pendek yang dikunci tingginya justru menyisakan ruang
   * kosong di bawah tombolnya.
   */
  tinggiTetap?: boolean;
  /** Setinggi layar walau isinya pendek (bersama `tinggiTetap`) — kaki keputusan tetap di dasar (papan 4). */
  penuh?: boolean;
  /**
   * Melebarkan kartunya dari `max-w-3xl` jadi `max-w-6xl`.
   *
   * Dipakai jendela yang isinya grafik — radar Belbin dan PAPI, tiga grafik
   * DISC bersebelahan, kurva Kraepelin. Pada lebar biasa grafik itu terjepit
   * jadi lajur sempit, dan yang hilang justru bentuk sebarannya: itulah satu-
   * satunya hal yang dibaca orang dari sebuah grafik.
   *
   * `'hasil'` = 1320px, lebar rancangan mockup `docs/mockup/hasil-psikotes/`
   * (permintaan HRD 23 Oktober 2026) — hanya jendela Tinjau hasil psikotes,
   * yang memuat tabel Jawaban dan kisi Kraepelin berdampingan dengan panel soal.
   *
   * `'sedang'` = `max-w-5xl`, untuk tabel isian tiga kolom (Pindahkan ke Lolos
   * CV, satu kandidat — permintaan HRD 27 Oktober 2026): di `max-w-3xl` kotak
   * posisinya memotong nama lowongan, di `max-w-6xl` satu baris terasa kosong.
   */
  /** 'jadwal' = 900px & 'ulang' = 760px — jendela jadwal interview, mockup 9j papan 2 & 3. */
  /** 'kerja' = 900px — lebar baku SEMUA jendela kerja (pola tampilan, disetujui pemilik 20 Nov 2026). */
  /** 'pratinjau' = 1100px — jendela kerja yang punya pratinjau pesan di kolom kanan (putaran 4, mockup J04). */
  /** 'luas' = 1280px — jendela kirim massal berpratinjau (P1 uji Preview, 20 Nov 2026). */
  /** 'kecil' = 520px — penegasan kecil (putaran 5: kepala & kaki sama dengan jendela kerja). */
  /** 'libur' = 560px — jendela Tambah/Ubah hari libur (mockup TambahHariLibur, 3 Desember 2026). */
  /** 'daftar' = 600px — jendela "Masukkan ke daftar hitam" (mockup TambahDaftarHitam, putaran 4). */
  lebar?: boolean | 'hasil' | 'sedang' | 'jadwal' | 'ulang' | 'kerja' | 'pratinjau' | 'kecil' | 'luas' | 'link' | 'libur' | 'daftar';
  /**
   * Selama `true`, Esc dan klik di luar kartu TIDAK menutup (H7b, 21 Oktober
   * 2026 — temuan S5). Dipakai selama pengiriman berurutan berjalan: jendela
   * yang tertutup tanpa sengaja membuat perulangannya jalan terus tanpa layar,
   * dan penahan "tinggalkan halaman" ikut hilang bersamanya. Tombol ✕ tetap
   * memanggil `tutup` — pemanggilnya yang menegaskan dulu.
   */
  tahan?: boolean;
}) {
  const lapisRef = useRef<HTMLDivElement>(null);
  // Dibaca lewat ref supaya pendengar Esc tidak perlu dipasang ulang tiap kali
  // `tahan` berubah.
  const tahanRef = useRef(tahan);
  tahanRef.current = tahan;
  /**
   * Penekanan tetikus DIMULAI di latar (BUG-012, audit 28 Oktober 2026).
   * `click` dikirim peramban ke leluhur bersama tempat tombol ditekan dan
   * dilepas: memilih teks di kotak isian lalu melepasnya di latar memicu click
   * di latar, dan `stopPropagation` di kartu tidak pernah terpanggil — jendela
   * tertutup dan isiannya hilang. Ditutup hanya kalau tekan DAN lepasnya di latar.
   */
  const tekanDiLatar = useRef(false);
  /**
   * T014 (18 November 2026): klik GANDA pada tombol yang membuka jendela ini —
   * klik kedua jatuh di latar jendela yang baru muncul dan menutupnya, beserta
   * isian di belakangnya. Penekanan latar dalam ±400 ms sesudah jendela muncul
   * diabaikan; sesudah itu latar menutup seperti biasa.
   */
  const dipasangPada = useRef(0);
  useEffect(() => {
    dipasangPada.current = Date.now();
  }, []);
  const kartuRef = useRef<HTMLDivElement>(null);
  const idJudul = useId();

  /**
   * Fokus (BUG-013, audit 28 Oktober 2026): masuk ke jendela saat terbuka,
   * dan kembali ke pembukanya saat tertutup. Dulu fokus tinggal di halaman di
   * belakang lapisan gelap — pengguna papan ketik dan pembaca layar bekerja di
   * halaman yang tidak terlihat. Anak yang sudah memegang fokus (`autoFocus`)
   * tidak direbut.
   */
  useEffect(() => {
    const sebelum = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const kartu = kartuRef.current;
    if (kartu && !kartu.contains(document.activeElement)) {
      (yangBisaDifokus(kartu)[0] ?? kartu).focus();
    }
    return () => {
      if (sebelum && document.contains(sebelum)) sebelum.focus();
    };
  }, []);

  useEffect(() => {
    function tekan(e: KeyboardEvent) {
      if (e.key !== 'Escape' && e.key !== 'Tab') return;
      // Hanya jendela PALING ATAS yang ditutup (21 Oktober 2026). Sejak
      // "Tidak lolos" dibuka di atas jendela Tinjau jawaban / Tinjau hasil,
      // satu Esc tanpa penjagaan ini menutup keduanya — dan catatan yang
      // sedang diketik di jendela bawah ikut hilang.
      const semua = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (semua[semua.length - 1] !== lapisRef.current) return;
      if (e.key === 'Tab') {
        // Tab dikurung di jendela paling atas (BUG-013).
        const kartu = kartuRef.current;
        if (!kartu) return;
        const daftar = yangBisaDifokus(kartu);
        if (daftar.length === 0) {
          e.preventDefault();
          kartu.focus();
          return;
        }
        const pertama = daftar[0];
        const terakhir = daftar[daftar.length - 1];
        const kini = document.activeElement;
        if (!kartu.contains(kini)) {
          e.preventDefault();
          pertama.focus();
        } else if (e.shiftKey && (kini === pertama || kini === kartu)) {
          e.preventDefault();
          terakhir.focus();
        } else if (!e.shiftKey && kini === terakhir) {
          e.preventDefault();
          pertama.focus();
        }
        return;
      }
      if (tahanRef.current) return;
      tutup();
    }
    window.addEventListener('keydown', tekan);

    // Halaman di belakangnya dikunci supaya dua bidang tidak bergulir sekaligus.
    // PENGHITUNG, bukan "simpan nilai asli lalu kembalikan" (31 Oktober 2026):
    // pada jendela bertumpuk yang tertutup tidak berurutan (mis. Tinjau hasil →
    // Tidak lolos, keduanya ditutup bersama), jendela atas mengembalikan nilai
    // asli-nya — 'hidden' — dan halaman tetap terkunci setelah semuanya tertutup.
    kunciGulir(1);

    return () => {
      window.removeEventListener('keydown', tekan);
      kunciGulir(-1);
    };
  }, [tutup]);

  return (
    <div
      ref={lapisRef}
      role="dialog"
      aria-modal="true"
      // Penanda jendela LEBAR (≥ 1024 px) — dibaca `NotifikasiKirim` lewat `:has` (backlog b).
      data-lebar={lebar === 'hasil' || lebar === 'luas' || lebar === 'pratinjau' || lebar === 'sedang' || lebar === true ? 'lebar' : undefined}
      aria-label={label ?? (typeof judul === 'string' ? judul : undefined)}
      // Tanpa nama teks, dialog dinamai judul `KepalaModal`-nya (BUG-013).
      aria-labelledby={label ?? (typeof judul === 'string' ? judul : undefined) ? undefined : idJudul}
      onMouseDown={(e) => {
        tekanDiLatar.current = e.target === e.currentTarget && Date.now() - dipasangPada.current > JEDA_KLIK_GANDA_MS;
      }}
      onClick={(e) => {
        const dariLatar = tekanDiLatar.current && e.target === e.currentTarget;
        tekanDiLatar.current = false;
        if (dariLatar && !tahan) tutup();
      }}
      // Jarak ke tepi layar dibuat tipis pada jendela lebar: yang dikorbankan
      // oleh jarak itu adalah lebar grafiknya sendiri.
      className={`fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-900/50 ${
        lebar && lebar !== 'kecil' ? 'p-2 sm:p-4' : 'p-4 sm:p-8'
      }`}
    >
      <div
        // Klik di dalam isinya tidak diteruskan ke latar. Memilih teks yang
        // dilepas DI LUAR kartu tidak tertangkap di sini (click-nya jatuh ke
        // latar) — itu dijaga `tekanDiLatar` di atas.
        onClick={(e) => e.stopPropagation()}
        ref={kartuRef}
        tabIndex={-1}
        className={`w-full overflow-hidden rounded-xl bg-white text-dasar text-jendela-teks shadow-xl focus:outline-none ${
          lebar === 'hasil'
            ? 'max-w-[1320px]'
            : lebar === 'jadwal' || lebar === 'kerja'
              ? 'max-w-[900px]'
              : lebar === 'pratinjau'
              ? 'max-w-[1100px]'
              : lebar === 'luas'
              ? 'max-w-[1280px]'
              : lebar === 'kecil'
              ? 'max-w-[520px]'
              : lebar === 'libur'
              ? 'max-w-[560px]'
              : lebar === 'daftar'
              ? 'max-w-[600px]'
              : lebar === 'link'
              ? 'max-w-[640px]'
              : lebar === 'ulang'
                ? 'max-w-[760px]'
            : lebar === 'sedang'
              ? 'max-w-5xl'
              : lebar
                ? 'max-w-6xl'
                : 'max-w-3xl'
        } ${
          // Jarak atas = jarak bawah (26 Nov 2026, permintaan pemilik): batas
          // tingginya = layar dikurangi DUA KALI jarak tepi lapisannya. Jendela
          // lebar berjarak tepi tipis (p-2 / sm:p-4) — dulu batasnya tetap
          // 100vh − 4rem, jadi jarak bawahnya tiga kali jarak atas.
          tinggiTetap
            ? lebar && lebar !== 'kecil'
              ? 'my-auto flex max-h-[calc(100vh-1rem)] flex-col sm:max-h-[calc(100vh-2rem)]'
              : 'my-auto flex max-h-[calc(100vh-2rem)] flex-col sm:max-h-[calc(100vh-4rem)]'
            : // Skala nama (S-01…S-04): jendela berada di tengah layar; yang lebih tinggi
              // dari layar tetap mulai dari atas dan bergulir bersama lapisannya.
              skala === 'nama'
              ? 'my-auto'
              : ''
        } ${
          penuh
            ? lebar && lebar !== 'kecil'
              ? 'h-[calc(100vh-1rem)] sm:h-[calc(100vh-2rem)]'
              : 'h-[calc(100vh-2rem)] sm:h-[calc(100vh-4rem)]'
            : ''
        }`}
      >
        <IdJudulModal.Provider value={idJudul}>
          {judul === undefined ? (
            children
          ) : (
            <>
              <KepalaModal
                judul={judul}
                keterangan={keterangan}
                judulKecil={judulKecil}
                aksi={aksiKepala}
                tutup={tutup}
                skala={skala}
              />
              <IsiModal bergulir={tinggiTetap}>{children}</IsiModal>
              {kaki && <KakiModal keterangan={keteranganKaki}>{kaki}</KakiModal>}
            </>
          )}
        </IdJudulModal.Provider>
      </div>
    </div>
  );
}

/**
 * Kepala pop-up. Tombol ✕ selalu ada: Esc dan latar gelap memang menutup, tapi
 * keduanya tidak terlihat — jendela yang jalan keluarnya harus ditebak ditutup
 * dengan menutup seluruh tab.
 */
export function KepalaModal({
  judul,
  keterangan,
  tutup,
  children,
  judulKecil,
  aksi,
  skala,
}: {
  judul: React.ReactNode;
  keterangan?: React.ReactNode;
  tutup: () => void;
  /** Isi tambahan di bawah judul, mis. bilah tab jendela hasil. */
  children?: React.ReactNode;
  /**
   * Sebutan jenis jendela, kecil di ATAS judul — dipakai saat judulnya nama
   * orang ("Rincian lamaran" di atas "Rizky"), supaya nama yang dibaca lebih
   * dulu, bukan jenis jendelanya (21 Oktober 2026).
   */
  judulKecil?: React.ReactNode;
  /** Tombol di samping ✕, sejajar dengan judul. */
  aksi?: React.ReactNode;
  /** Lihat `Modal.skala`. */
  skala?: 'nama';
}) {
  const idJudul = useContext(IdJudulModal);
  if (skala === 'nama') {
    return (
      <div className="shrink-0 border-b border-zinc-100 px-7 pb-5 pt-6">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-auto">
            {judulKecil && <p className={`${HURUF.penanda} mb-1 text-soil-600`}>{judulKecil}</p>}
            <h2 id={idJudul} className={HURUF.judulJendela}>
              {judul}
            </h2>
            {keterangan && <div className="mt-2 break-words text-[13px] text-zinc-600">{keterangan}</div>}
          </div>
          {aksi}
          <button
            type="button"
            onClick={tutup}
            aria-label="Tutup"
            title="Tutup"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border border-zinc-300 bg-white text-zinc-900 transition hover:bg-zinc-50"
          >
            <IconTutup className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    );
  }
  return (
    // Gaya mockup pemilik (putaran 5): padding 22/28/16, garis #e7ebe8, judul
    // Geist 20/600 (BUKAN Montserrat — aturan base h2 ditimpa `font-sans`),
    // baris kecil 13px abu, tombol ✕ 36px bergaris #d9dfdb sudut 8px.
    <div className="shrink-0 border-b border-jendela-garis-kepala px-7 pb-4 pt-[22px]">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-auto">
          {judulKecil && <p className="m-0 mb-1 text-isi text-jendela-abu">{judulKecil}</p>}
          <h2 id={idJudul} className="m-0 font-sans text-[20px] font-semibold leading-[26px] text-jendela-teks">
            {judul}
          </h2>
          {keterangan && <div className="mt-1 break-words text-isi text-jendela-abu">{keterangan}</div>}
        </div>
        {aksi}
        <button
          type="button"
          onClick={tutup}
          aria-label="Tutup"
          title="Tutup"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-jendela-garis-tutup bg-white text-jendela-isi transition hover:bg-jendela-latar"
        >
          <IconTutup className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  );
}

/** Isi pop-up. `bergulir` dipakai bersama `tinggiTetap`: hanya bagian ini yang bergulir. */
export function IsiModal({
  children,
  bergulir = false,
  className = '',
}: {
  children: React.ReactNode;
  bergulir?: boolean;
  className?: string;
}) {
  return (
    <div className={`px-7 py-5 ${bergulir ? 'min-h-0 flex-1 overflow-y-auto' : ''} ${className}`}>
      {children}
    </div>
  );
}

/**
 * Kaki pop-up: keterangan di kiri, tombol di kanan.
 *
 * `diDalamIsi` untuk kaki yang ditulis di UJUNG isi (di dalam `IsiModal`):
 * margin negatif membuatnya tetap selebar kartu dan menempel di dasarnya.
 * Dipakai jendela yang tombolnya bergantung pada keadaan yang hidup di tengah
 * isinya — memindahkan tombol itu ke prop `kaki` berarti memindahkan seluruh
 * penangannya, dan pemindahan sebesar itu bukan urusan penyelarasan tampilan.
 */
export function KakiModal({
  keterangan,
  children,
  diDalamIsi = false,
}: {
  keterangan?: React.ReactNode;
  children: React.ReactNode;
  diDalamIsi?: boolean;
}) {
  return (
    <div
      // Mockup: kaki putih bergaris atas #e7ebe8, padding 14px 28px, jarak 10px.
      className={`flex shrink-0 flex-wrap items-center gap-2.5 border-t border-jendela-garis-kepala bg-white px-7 py-3.5 ${
        diDalamIsi ? '-mx-7 -mb-5 mt-5' : ''
      }`}
    >
      {keterangan && <div className="min-w-0 text-isi text-jendela-abu">{keterangan}</div>}
      <span className="flex-auto" />
      <div className="flex flex-wrap items-center justify-end gap-2.5">{children}</div>
    </div>
  );
}
