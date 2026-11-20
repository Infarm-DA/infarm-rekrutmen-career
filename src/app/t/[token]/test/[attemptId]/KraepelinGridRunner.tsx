'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import { PenandaLatihan } from './PenandaLatihan';
import { PesanKoneksi, useKoneksiWaktu } from './KoneksiWaktu';
import { bacaPerangkatLain, headerPerangkat, PesanPerangkatLain, tandaiPerangkatLain } from './perangkat';
import { TandaMemeriksaWaktu, useJagaWaktu } from './jaga-waktu';
import { AMBANG_PESAN_KONEKSI, bacaStatusWaktu, jedaUlang } from '@/lib/waktu-sinkron';
import { layakDicatat } from '@/lib/koneksi-terputus';
import { PESAN_SIMPAN_ULANG } from '@/lib/simpan-berurut';
import { antreanUrut, type HasilKirim } from '@/lib/antrean-urut';
import { buatMesinAba, type MesinAba } from './aba-aba-suara';
import {
  bacaTersimpan,
  bersihkanKedaluwarsa,
  hapusTersimpan,
  kosongkanTersimpan,
  tambahTersimpan,
} from './antrean-tersimpan';

/** Batas satu kiriman jawaban (K8a). Lewat dari ini diputus lalu diulang dengan jeda biasa. */
const BATAS_KIRIM_MS = 10_000;
/** "Kirim jawaban" sebelum waktu habis menunggu antrean paling lama segini. */
const TUNGGU_ANTREAN_MANUAL_MS = 60_000;
/** Kiriman otomatis saat waktu habis berhenti menunggu sekian detik sebelum batas luar server. */
const SISA_BATAS_LUAR_DETIK = 30;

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
 *  3. **Aba-abanya BUNYI, bukan hitungan mundur di layar** (ditetapkan HRD,
 *     28 Agustus 2026, sore — menggantikan hitungan mundur yang sempat dipasang
 *     pagi harinya). Persis seperti tes manual: pengawas mengucapkan "pindah",
 *     dan peserta tidak melihat stopwatch siapa pun.
 *
 *     Hitungan mundur di layar mengembalikan celah yang justru hendak ditutup —
 *     kandidat yang melihat sisa tiga detik bisa menahan diri supaya soal yang
 *     sulit yang hangus. Bunyi datang saat kejadiannya, tidak sebelum, jadi
 *     tidak ada yang bisa diatur di muka.
 *
 *     Karena bunyi bisa diblokir peramban, ketiadaannya **dikatakan** lewat
 *     tombol "Aktifkan suara aba-aba" — bukan diam-diam diganti tulisan.
 *     Kandidat yang tidak mendengar apa pun tanpa diberi tahu akan menekan
 *     PINDAH menurut tebakannya sendiri, lalu nilainya turun karena hal yang
 *     tidak pernah diberitahukan kepadanya.
 *
 *  4. **Tempo dihitung di browser.** Kalau tiap perpindahan menunggu jawaban
 *     server, jeda jaringan ikut terhitung sebagai waktu kerja. Server tetap
 *     memegang batas luar lewat `deadlineAt`, dan jam server ikut disimpan pada
 *     tiap jawaban sehingga selisihnya bisa diperiksa di halaman hasil.
 *
 *  5. **Sekali dijawab langsung maju, dan TIDAK BISA KEMBALI** (14 September
 *     2026, keputusan HRD — membatalkan "boleh kembali sebatas aba-aba
 *     terakhir" yang berlaku sejak 2 September 2026).
 *
 *     Yang melahirkannya naskah petunjuk HRD: "Jawaban yang telah dipilih tidak
 *     dapat diubah, dan Anda tidak dapat kembali ke soal sebelumnya." Layar dan
 *     petunjuk saling membantah sejak 2 September — petunjuk lama sudah menulis
 *     kalimat itu sementara tombol "← Soal sebelumnya" tetap ada. HRD memilih
 *     kalimatnya, dan tombolnya dibuang.
 *
 *     Kenapa tidak dibiarkan saling membantah: sebagian kandidat akan memakai
 *     tombolnya dan sebagian percaya petunjuk, jadi kesempatannya tidak sama —
 *     padahal skala Kecepatan & Ketelitian 1–7 dibandingkan antar orang.
 *
 *     **Server ikut menolak jawaban yang mengubah jawaban lama** (route
 *     `answer`). Layar bukan yang menjaga: tanpa itu satu panggilan langsung ke
 *     API masih bisa mengganti jawaban yang sudah terkunci.
 *
 *  6. **TIDAK ADA TOMBOL KIRIM** (2 September 2026, keputusan HRD — sebelumnya
 *     tombol "Berhenti & kirim" selalu tersedia). Tes berhenti sendiri saat
 *     waktunya habis, sama seperti CFIT.
 *
 *     Sebabnya bukan kerapian layar. Kecepatan diukur dari berapa banyak yang
 *     dikerjakan dalam delapan menit yang sama untuk semua orang; tombol kirim
 *     berarti "buang sisa waktu saya", dan kandidat yang menekannya karena
 *     mengira sudah selesai dibandingkan dengan orang yang mengerjakan penuh.
 *     Yang membedakan dari tes lain: di sini soalnya memang tidak dirancang
 *     untuk habis, jadi "sudah selesai" tidak pernah benar.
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

/**
 * Aba-abanya adalah KATA "pindah" yang diucapkan, bukan nada (ditetapkan HRD,
 * 28 Agustus 2026, sore). Sama persis dengan tes manual, tempat pengawas
 * mengucapkannya — dan kata tidak perlu dihafal artinya lebih dulu, sedangkan
 * nada perlu.
 *
 * **REKAMAN HRD lebih dulu, pengucap peramban jadi cadangan** (28 Agustus 2026,
 * sore). Taruh berkasnya di `public/suara/pindah.mp3`; begitu ada, itulah yang
 * terdengar — suara orang sungguhan, satu suara yang sama untuk semua kandidat
 * di semua perangkat.
 *
 * Cadangannya `speechSynthesis` sengaja **tidak** dibuang. Pengucap bawaan
 * berbeda-beda tiap perangkat — logat, kecepatan, bahkan ada yang tidak punya
 * suara Indonesia sama sekali — jadi rekaman memang lebih baik. Tapi kalau
 * berkasnya belum ada atau gagal dimuat, tes yang berjalan tanpa satu aba-aba
 * pun jauh lebih buruk daripada tes beraksen aneh: kandidat tidak akan menekan
 * PINDAH sama sekali, dan nilainya turun karena hal yang bukan salahnya.
 *
 * Berkasnya **boleh** di `public/`, berbeda dari gambar soal CFIT. Yang dijaga
 * di sana isi bank soal; ini cuma satu kata yang memang akan didengar semua
 * kandidat, tanpa kunci jawaban dan tanpa keterangan siapa pun.
 *
 * Suara cadangan yang dipakai **diutamakan yang tersimpan di perangkatnya**
 * (`localService`): sebagian peramban menyimpan sebagian suaranya di server
 * pembuatnya, dan yang memakainya mengirimkan kata itu ke luar setiap 15 detik
 * dari halaman yang alamatnya memuat tanda tangan sesi kandidat.
 */
const ABA_ABA = 'pindah';
const BERKAS_ABA = '/suara/pindah.mp3';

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
  batasLuarDetik,
  tanpaWaktu,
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
  /**
   * Batas LUAR server (`TestAttempt.durationSeconds`, 11 menit), detik — K8a.
   * Jawaban masih diterima server sampai batas ini, jadi kiriman otomatis saat
   * 8 menit habis menunggu antrean selama masih ada waktu di sini.
   */
  batasLuarDetik: number;
  /**
   * Sesi SIMULASI HRD (8 September 2026).
   *
   * Tiga hal dimatikan sekaligus, dan ketiganya soal WAKTU: hitungan mundur,
   * penutupan otomatis saat delapan menitnya habis, dan **aba-aba "pindah"**.
   * Yang terakhir diminta HRD terang-terangan — layar ini dipakai merekam video
   * instruksi, dan satu kata yang diucapkan tiap lima belas detik masuk ke
   * seluruh rekamannya.
   *
   * Tombol PINDAH sendiri TETAP ADA. Yang diperagakan justru cara menekannya di
   * antara deretan angka; membuangnya berarti memperagakan tes yang berbeda.
   */
  tanpaWaktu: boolean;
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
  const [sisa, setSisa] = useState(Math.max(0, durasiTesDetik - terpakaiDetik));
  const [pesan, setPesan] = useState<string | null>(null);
  const [menutup, setMenutup] = useState(false);
  /** Jawaban yang masih di antrean saat menunggu kirim — ditampilkan di layar penutup (K8a). */
  const [sisaKirim, setSisaKirim] = useState(0);
  /**
   * Antrean tersimpan sudah dibaca ulang setelah halaman dibuka (K8a). Sebelum
   * itu kandidat belum boleh menjawab, dan kiriman otomatis menunggunya —
   * kalau tidak, halaman yang dibuka setelah 8 menit langsung menutup tes
   * sebelum antrean lamanya terkirim.
   */
  const siap = useRef(false);
  /** Dibuat SEKALI — `useRef(new Promise(…))` membuat janji baru tiap render dan menimpa pemicunya. */
  const janjiSiap = useRef<{ janji: Promise<void>; tanda: () => void } | null>(null);
  if (janjiSiap.current === null) {
    let tanda: () => void = () => {};
    const janji = new Promise<void>((ok) => {
      tanda = ok;
    });
    janjiSiap.current = { janji, tanda };
  }
  /** Batas luar server menurut jam perangkat (epoch ms) — untuk membersihkan simpanan. */
  const batasLuarPada = useRef(0);
  /**
   * Jawaban yang tersimpan, per NOMOR SOAL.
   *
   * Menggantikan penanda "jawaban yang barusan ditekan" (2 September 2026).
   * Sorotan pada tombol angka sekarang dibaca dari jawaban soal yang SEDANG
   * TERBUKA — bukan dari ingatan tentang penekanan terakhir — jadi ia mustahil
   * tertinggal di layar pada soal berikutnya. Keluhan HRD: soal baru tampak
   * seperti sudah dijawab karena tombolnya masih menyala.
   */
  const [jawabanPer, setJawabanPer] = useState<Record<number, number>>({});
  /**
   * Peramban menolak mengucapkan apa pun sebelum ada yang ditekan orangnya.
   * Kalau itu terjadi, kandidat harus diberi tahu — lihat catatan 3.
   */
  const [suaraMati, setSuaraMati] = useState(false);

  const sudahTutup = useRef(false);
  const jedaSampai = useRef(0);

  const suara = useRef<SpeechSynthesisVoice | null>(null);
  /**
   * Rekaman HRD, kalau berkasnya ada.
   *
   * `null` berarti belum diperiksa; elemen yang ada tapi `rekamanSiap` masih
   * false berarti sedang dimuat atau gagal — dan yang gagal jatuh ke pengucap
   * peramban, bukan ke diam.
   */
  const rekaman = useRef<HTMLAudioElement | null>(null);
  /**
   * Mesin Web Audio (10 November 2026) — jalur UTAMA aba-aba; `rekaman` dan pengucap
   * peramban tinggal cadangan. Lihat `aba-aba-suara.ts` untuk sebabnya.
   */
  const mesin = useRef<MesinAba | null>(null);
  const rekamanSiap = useRef(false);
  /**
   * Izin pemutaran dari peramban SUDAH terbuka (15 September 2026).
   *
   * Pemutaran senyap pembuka izin cukup SEKALI. Sebelumnya ia dijalankan pada
   * setiap penekanan — dan karena memakai elemen yang sama dengan aba-aba, kandidat
   * yang menekan jawaban selagi "pindah" berbunyi membisukan lalu menghentikan
   * suaranya sendiri. Yang terdengar: aba-aba yang terpotong di tengah.
   */
  const izinSuaraTerbuka = useRef(false);
  /**
   * Nomor pembukaan izin yang sedang menunggu. `bunyikan()` menaikkannya, supaya
   * pembukaan yang belum selesai tidak menghentikan aba-aba yang baru saja mulai.
   */
  const bukaIzinKe = useRef(0);
  /** Aba-aba terakhir yang sudah dibunyikan, supaya satu aba-aba tidak berbunyi berulang. */
  const abaTerakhir = useRef(0);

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

  /** Soal yang sudah punya jawaban, supaya penanda tidak menimpa jawaban. */
  const terpakai = useRef(new Set(sudahDijawab));
  /**
   * Soal yang dipakai sebagai PENANDA perpindahan pada sesi ini.
   *
   * Hanya yang ditekan di layar ini — penanda dari sesi sebelumnya tidak perlu
   * ikut, karena soal-soal itu sudah terlewati sejak awal.
   */
  const penanda = useRef(new Set<number>());

  /**
   * Memilih suara yang akan mengucapkan aba-abanya.
   *
   * Diutamakan yang **tersimpan di perangkat** dan berbahasa Indonesia. Kalau
   * tidak ada yang berbahasa Indonesia, yang tersimpan mana pun tetap dipakai:
   * "pindah" terdengar cukup jelas dibaca pengucap berbahasa lain, sedangkan
   * suara yang diambil dari server pembuat peramban mengirimkan kata itu ke luar
   * setiap 15 detik.
   */
  const pilihSuara = useCallback((): SpeechSynthesisVoice | null => {
    const daftar = window.speechSynthesis.getVoices();
    if (daftar.length === 0) return null;
    return (
      daftar.find((v) => v.localService && v.lang.toLowerCase().startsWith('id')) ??
      daftar.find((v) => v.lang.toLowerCase().startsWith('id')) ??
      daftar.find((v) => v.localService) ??
      daftar[0] ??
      null
    );
  }, []);

  /**
   * Menyiapkan pengucap.
   *
   * Dipanggil saat halaman dibuka DAN pada tiap penekanan kandidat. Sebagian
   * peramban menahan suara sampai ada yang ditekan orangnya; penekanan itulah
   * yang membukanya. Daftar suaranya juga sering baru terisi beberapa saat
   * setelah halaman dibuka — karena itu ia diperiksa ulang, bukan sekali saja.
   */
  const siapkanAudio = useCallback(() => {
    if (typeof window === 'undefined') return;

    if (!mesin.current) mesin.current = buatMesinAba();
    mesin.current.siapkan();

    // Rekaman lebih dulu. Elemennya dibuat sekali dan dipakai terus — elemen
    // baru tiap aba-aba berarti berkasnya dimuat ulang tiap 15 detik, dan yang
    // pertama kali gagal justru saat jaringannya sedang tersendat.
    if (!rekaman.current) {
      try {
        const el = new Audio(BERKAS_ABA);
        el.preload = 'auto';
        el.addEventListener('canplaythrough', () => {
          rekamanSiap.current = true;
        });
        el.addEventListener('error', () => {
          rekamanSiap.current = false;
        });
        rekaman.current = el;
      } catch {
        rekaman.current = null;
      }
    }

    // Peramban menahan pemutaran sampai ada yang ditekan orangnya. Memutar lalu
    // langsung menghentikannya di dalam penekanan itu yang membuka izinnya.
    //
    // HANYA SEKALI, dan TIDAK PERNAH saat elemennya sedang berbunyi (15 September
    // 2026). Fungsi ini dipanggil tiap kali kandidat menekan jawaban atau PINDAH;
    // kalau pembuka izinnya ikut jalan tiap kali, aba-aba "pindah" yang sedang
    // terdengar dibisukan lalu dihentikan oleh penekanan kandidat sendiri.
    const el = rekaman.current;
    if (el && !el.paused) {
      // Sedang berbunyi = izinnya jelas sudah ada. Jangan disentuh.
      izinSuaraTerbuka.current = true;
    } else if (el && !izinSuaraTerbuka.current) {
      const ke = ++bukaIzinKe.current;
      el.volume = 0;
      void el
        .play()
        .then(() => {
          izinSuaraTerbuka.current = true;
          // Kalau aba-aba sudah mulai berbunyi sementara ini menunggu, jangan
          // dihentikan — cukup pastikan volumenya penuh.
          if (ke === bukaIzinKe.current) {
            el.pause();
            el.currentTime = 0;
          }
          el.volume = 1;
        })
        .catch(() => {
          el.volume = 1;
        });
    }

    try {
      if (!('speechSynthesis' in window)) {
        setSuaraMati(!el && !mesin.current?.didukung);
        return;
      }
      suara.current = pilihSuara();
      setSuaraMati(false);
    } catch {
      setSuaraMati(!el && !mesin.current?.didukung);
    }
  }, [pilihSuara]);

  /**
   * Aba-aba "pindah". Dipakai HANYA untuk ini, tidak untuk apa pun yang lain.
   *
   * Rekaman HRD kalau ada; kalau tidak, pengucap peramban. Urutannya tidak boleh
   * dibalik — pengucap bawaan berbeda-beda tiap perangkat, sedangkan rekaman
   * terdengar sama untuk semua kandidat, dan tes yang membandingkan orang tidak
   * boleh memberi aba-aba yang berbeda-beda kejelasannya.
   */
  const bunyikan = useCallback(() => {
    if (typeof window === 'undefined') return;

    // Jalur utama: rekaman yang ditanam, lewat Web Audio. Cadangan di bawah hanya
    // kalau konteksnya belum bisa berbunyi saat ini.
    if (mesin.current?.bunyikan()) return;

    const el = rekaman.current;
    if (el && rekamanSiap.current) {
      try {
        // Pembukaan izin yang masih menunggu dibatalkan penghentiannya, dan
        // volumenya dipastikan penuh — kalau tidak, aba-aba yang jatuh tepat
        // pada penekanan pertama kandidat berbunyi tanpa suara.
        bukaIzinKe.current += 1;
        el.volume = 1;
        // Diputar dari awal, bukan dilanjutkan. Aba-aba yang belum selesai saat
        // yang berikutnya tiba akan terpotong — itu memang yang diinginkan;
        // yang tidak boleh adalah dua aba-aba terdengar bertumpuk.
        el.currentTime = 0;
        void el.play().catch(() => {
          rekamanSiap.current = false;
        });
        return;
      } catch {
        rekamanSiap.current = false;
      }
    }

    try {
      if (!('speechSynthesis' in window)) return;
      // Ucapan yang belum selesai dibatalkan lebih dulu. Kalau ditumpuk, yang
      // tertunda berbunyi di tengah selang berikutnya — dan kandidat menekan
      // PINDAH pada waktu yang salah.
      window.speechSynthesis.cancel();
      const ucap = new SpeechSynthesisUtterance(ABA_ABA);
      const dipilih = suara.current ?? pilihSuara();
      if (dipilih) {
        suara.current = dipilih;
        ucap.voice = dipilih;
      }
      ucap.lang = 'id-ID';
      ucap.rate = 1.1;
      ucap.volume = 1;
      window.speechSynthesis.speak(ucap);
    } catch {
      setSuaraMati(true);
    }
  }, [pilihSuara]);

  const tutup = useCallback(
    (sebab: 'submitted' | 'timeup') => {
      if (sudahTutup.current) return;
      sudahTutup.current = true;
      // Attempt sudah ditutup: sisa simpanan pasti ditolak server (K8a).
      kosongkanTersimpan(attemptId);
      // T037: halaman selesai membaca status attempt dari server (`a`).
      router.replace(`/t/${token}/done?reason=${sebab}&a=${attemptId}`);
    },
    [attemptId, router, token],
  );

  /**
   * Jawaban dikirim BERURUTAN, satu per satu, dan yang gagal diulang
   * (BUG-023): server hanya menerima soal berikutnya, jadi jawaban yang tiba
   * mendahului — atau satu yang hilang karena koneksi putus — akan membuat
   * seluruh jawaban sesudahnya ditolak. Layar tetap maju seketika; yang
   * menunggu cuma pengirimannya.
   */
  /** T048: jam kegagalan simpan PERTAMA sejak terakhir pulih — null = tersambung. */
  const mulaiPutus = useRef<number | null>(null);
  /**
   * A2 (uji manual 20 November 2026): SATU penanda untuk dua jalur — kiriman
   * jawaban yang gagal DAN detak waktu (route time) yang gagal. Dulu hanya jawaban yang
   * memulai hitungan, jadi kandidat yang diam selama mode pesawat tidak pernah
   * tercatat terputus. Yang pertama pulih yang melapor; yang kedua menemukan
   * penandanya sudah kosong, jadi satu putus tidak terlapor dua kali.
   */
  const catatPutus = () => {
    if (mulaiPutus.current === null) mulaiPutus.current = Date.now();
  };
  const laporPutus = () => {
    const mulai = mulaiPutus.current;
    mulaiPutus.current = null;
    const detik = mulai === null ? 0 : Math.round((Date.now() - mulai) / 1000);
    // T048: lama terputus dilaporkan untuk HRD (≥15 dtk); gagal lapor tidak diulang.
    if (!tanpaWaktu && layakDicatat(detik)) {
      void fetch(`/api/candidate/${token}/attempt/${attemptId}/terputus`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ detik: Math.min(detik, 3600) }),
      }).catch(() => null);
    }
  };
  const antrean = useRef<ReturnType<
    typeof antreanUrut<{ item: Soal; jawaban: { angka: number } | { pindah: true }; dipakaiMs: number }>
  > | null>(null);
  if (antrean.current === null) {
    const kirimSatu = async ({
      item,
      jawaban,
      dipakaiMs,
    }: {
      item: Soal;
      jawaban: { angka: number } | { pindah: true };
      dipakaiMs: number;
    }): Promise<HasilKirim> => {
      /**
       * K8a: satu kiriman yang menggantung di jaringan seluler menahan seluruh
       * antrean di belakangnya. Diputus setelah BATAS_KIRIM_MS lalu diulang
       * dengan jeda biasa. Kalau server ternyata sudah menyimpannya, kiriman
       * ulangnya dijawab "sama" (jawaban identik) — tidak ada jawaban ganda.
       */
      const putus = new AbortController();
      const jam = setTimeout(() => putus.abort(), BATAS_KIRIM_MS);
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/answer`, {
          method: 'POST',
          // A7: id perangkat per tab — jawaban dari tab/perangkat lain ditandai server.
          headers: { 'Content-Type': 'application/json', ...headerPerangkat() },
          body: JSON.stringify({ testItemId: item.id, answer: jawaban, timeSpentMs: dipakaiMs }),
          signal: putus.signal,
        });
        if (res.ok) {
          bacaPerangkatLain(await res.json().catch(() => null));
          return 'ok';
        }
        if (res.status === 409) {
          const body = await res.json().catch(() => ({}));
          if (body.code === 'TIME_UP' || body.code === 'CLOSED') {
            tutup('timeup');
            return 'berhenti';
          }
          // T039: jawaban soal ini sudah tersimpan dengan isi lain — biasanya tes
          // yang sama dibuka di perangkat kedua. Dikatakan, bukan didiamkan.
          // A7: kalimatnya kini satu untuk kelima runner (`PesanPerangkatLain`).
          if (body.code === 'JAWABAN_TERKUNCI') tandaiPerangkatLain();
          else bacaPerangkatLain(body);
          return 'lewati';
        }
        // 5xx, 429, 408 = sementara; 4xx lain = keputusan server, tidak diulang.
        return res.status >= 500 || res.status === 429 || res.status === 408 ? 'ulang' : 'lewati';
      } finally {
        clearTimeout(jam);
      }
    };
    antrean.current = antreanUrut(
      async (nilai): Promise<HasilKirim> => {
        const hasil = await kirimSatu(nilai);
        // Yang sudah DIPUTUSKAN server keluar dari simpanan; yang diulang tetap.
        if (hasil === 'berhenti') kosongkanTersimpan(attemptId);
        else if (hasil !== 'ulang') hapusTersimpan(attemptId, nilai.item.itemNumber);
        return hasil;
      },
      {
        tunggu: (ms) => new Promise((ok) => setTimeout(ok, ms)),
        jeda: jedaUlang,
        padaGagal: (n) => {
          catatPutus();
          if (n >= AMBANG_PESAN_KONEKSI) {
            setPesan(PESAN_SIMPAN_ULANG);
          }
        },
        padaPulih: () => {
          setPesan(null);
          laporPutus();
        },
      },
    );
  }

  const simpan = useCallback(
    (item: Soal, jawaban: { angka: number } | { pindah: true }, dipakaiMs: number) => {
      // Disalin ke perangkat SEBELUM masuk antrean (K8a): antrean di memori
      // lenyap kalau halaman dimuat ulang atau ditutup sistem.
      tambahTersimpan(attemptId, { n: item.itemNumber, jawaban, dipakaiMs }, batasLuarPada.current);
      antrean.current?.tambah({ item, jawaban, dipakaiMs });
    },
    [attemptId],
  );

  /**
   * BUG-032: kiriman otomatis saat waktu habis yang GAGAL diulang berjeda
   * (2 → 5 → 10 dtk), bukan tiap detak metronom 100 ms — dulu satu galat 500
   * memicu puluhan kiriman per detik dan pesan yang berkedip.
   */
  const gagalKirim = useRef(0);
  const kirimLagiPada = useRef(0);
  const tundaKirimUlang = () => {
    gagalKirim.current += 1;
    kirimLagiPada.current = performance.now() + jedaUlang(gagalKirim.current);
  };

  /**
   * `otomatis` = dipanggil metronom karena 8 menit habis; selain itu tombol
   * "Kirim jawaban" / "Selesai latihan".
   */
  const kirim = useCallback(
    async (otomatis = false) => {
      if (sudahTutup.current) return;
      setMenutup(true);
      // Antrean tersimpan dari pembukaan sebelumnya harus sudah masuk antrean
      // dulu — halaman yang dibuka setelah 8 menit memanggil ini seketika.
      await janjiSiap.current?.janji;
      /**
       * Jawaban yang masih di antrean dikirim dulu — kalau tidak, kiriman ini
       * menutup attempt dan sisa antrean ditolak sebagai CLOSED lalu hilang
       * (K8a, jalur waktu habis). Server masih menerima jawaban sampai batas
       * LUAR (11 menit), jadi kiriman otomatis menunggu sampai antrean kosong
       * atau SISA_BATAS_LUAR_DETIK sebelum batas itu. Tombol kirim sebelum
       * waktu habis menunggu paling lama TUNGGU_ANTREAN_MANUAL_MS.
       */
      const berjalanMs = acuan.current === null ? terpakaiDetik * 1000 : terpakaiDetik * 1000 + (performance.now() - acuan.current);
      const tungguMs = otomatis
        ? Math.max(0, (batasLuarDetik - SISA_BATAS_LUAR_DETIK) * 1000 - berjalanMs)
        : TUNGGU_ANTREAN_MANUAL_MS;
      setSisaKirim(antrean.current?.sisa() ?? 0);
      const pantau = setInterval(() => setSisaKirim(antrean.current?.sisa() ?? 0), 500);
      let jamTunggu: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        antrean.current?.kosong(),
        new Promise((ok) => {
          jamTunggu = setTimeout(ok, tungguMs);
        }),
      ]);
      clearInterval(pantau);
      clearTimeout(jamTunggu);
      setSisaKirim(0);
      if (sudahTutup.current) return;
      const gagal = otomatis
        ? 'Jawaban belum terkirim. Halaman ini mencoba lagi otomatis, jangan ditutup.'
        : null;
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, {
          method: 'POST',
        });
        if (!res.ok && res.status !== 409) {
          tundaKirimUlang();
          setMenutup(false);
          setPesan(gagal ?? 'Jawaban belum terkirim. Tunggu sebentar, lalu tekan Kirim jawaban lagi.');
          return;
        }
      } catch {
        tundaKirimUlang();
        setMenutup(false);
        setPesan(gagal ?? 'Gagal mengirim. Periksa koneksi Anda lalu coba lagi.');
        return;
      }
      tutup('submitted');
    },
    [attemptId, batasLuarDetik, terpakaiDetik, tutup, token],
  );

  /**
   * K8a: antrean tersimpan dari pembukaan sebelumnya. Yang belum ada di server
   * dimasukkan antrean lebih dulu, menurut urutan, lalu soal yang terbuka
   * dimajukan melewatinya. Yang sudah ada di server dibuang dari simpanan.
   * Yang tidak menyambung (ada nomor yang hilang di tengah) ikut dibuang —
   * server hanya menerima soal berikutnya, jadi ia pasti ditolak.
   */
  useEffect(() => {
    if (siap.current) return;
    batasLuarPada.current = Date.now() + Math.max(0, batasLuarDetik - terpakaiDetik) * 1000;
    bersihkanKedaluwarsa();
    const diServer = new Set(sudahDijawab);
    const tersimpan = bacaTersimpan(attemptId);
    let i = mulaiDari;
    let dipulihkan = 0;
    for (const j of tersimpan) {
      if (diServer.has(j.n)) {
        hapusTersimpan(attemptId, j.n);
        continue;
      }
      const s = soal[i];
      if (!s || s.itemNumber !== j.n) {
        hapusTersimpan(attemptId, j.n);
        continue;
      }
      terpakai.current.add(s.itemNumber);
      if ('pindah' in j.jawaban) penanda.current.add(s.itemNumber);
      else {
        const angka = j.jawaban.angka;
        setJawabanPer((lama) => ({ ...lama, [s.itemNumber]: angka }));
      }
      antrean.current?.tambah({ item: s, jawaban: j.jawaban, dipakaiMs: j.dipakaiMs });
      i++;
      dipulihkan++;
    }
    if (dipulihkan > 0) {
      idxRef.current = i;
      setIdx(i);
      masukSoalPada.current = performance.now();
      setPesan(`${dipulihkan} jawaban sebelumnya sedang dikirim. Lanjutkan saja dari soal ini.`);
      void antrean.current?.kosong().then(() =>
        setPesan((p) => (p?.endsWith('Lanjutkan saja dari soal ini.') ? null : p)),
      );
    }
    siap.current = true;
    janjiSiap.current?.tanda();
    // Sekali saja, saat halaman dibuka — `siap` menjaganya dari pemanggilan kedua.
  }, [attemptId, batasLuarDetik, mulaiDari, soal, sudahDijawab, terpakaiDetik]);

  /**
   * K8a: peringatan bawaan peramban kalau halaman ditutup / dimuat ulang
   * selagi antrean belum kosong. Banyak peramban ponsel (termasuk di dalam
   * WhatsApp) tidak menampilkannya — pelindung utamanya tetap simpanan di atas.
   */
  useEffect(() => {
    const tahan = (e: BeforeUnloadEvent) => {
      if (sudahTutup.current || (antrean.current?.sisa() ?? 0) === 0) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', tahan);
    return () => window.removeEventListener('beforeunload', tahan);
  }, []);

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
    /**
     * SIMULASI: metronomnya tidak dijalankan sama sekali.
     *
     * Ketiga tugasnya soal waktu — hitungan mundur, penutupan otomatis, dan
     * aba-aba — dan ketiganya memang yang diminta HRD dimatikan. Dihentikan di
     * SATU tempat, di pangkalnya: mematikan bunyinya saja akan menyisakan tes
     * yang tetap menutup sendiri setelah delapan menit, di tengah perekaman.
     */
    if (tanpaWaktu) return;

    const id = setInterval(() => {
      if (acuan.current === null) return;
      const berjalan = terpakaiDetik * 1000 + (performance.now() - acuan.current);

      setSisa(Math.max(0, Math.ceil((durasiTesDetik * 1000 - berjalan) / 1000)));

      if (berjalan >= durasiTesDetik * 1000) {
        if (performance.now() >= kirimLagiPada.current) void kirim(true);
        return;
      }

      // Aba-aba ke berapa yang sudah lewat. Dibatasi sasaran supaya bunyinya
      // berhenti tepat pada angka yang dipakai engine menilai — aba-aba ke-32
      // akan menyuruh kandidat menekan sekali lebih banyak daripada yang
      // seharusnya, lalu kelebihan itu menambah jawaban salahnya.
      const lewat = Math.min(sasaranPindah, Math.floor(berjalan / tempoMs));
      if (lewat > abaTerakhir.current) {
        abaTerakhir.current = lewat;
        bunyikan();
      }
    }, 100);

    return () => clearInterval(id);
  }, [bunyikan, durasiTesDetik, kirim, menutup, sasaranPindah, tanpaWaktu, tempoMs, terpakaiDetik]);

  // Acuan waktu dipasang sekali, setelah render pertama.
  useEffect(() => {
    if (acuan.current === null) {
      acuan.current = performance.now();
      masukSoalPada.current = performance.now();
      // Aba-aba yang sudah lewat sebelum halaman ini dibuka kembali tidak
      // dibunyikan susulan — kandidat sudah melewatkannya, dan tiga puluh nada
      // beruntun cuma menutupi aba-aba yang berikutnya.
      abaTerakhir.current = Math.floor((terpakaiDetik * 1000) / tempoMs);
    }
    siapkanAudio();
  }, [siapkanAudio, tempoMs, terpakaiDetik]);

  /**
   * Jam server tetap ditanya berkala. Bukan untuk mengatur tempo — itu urusan
   * metronom di atas — melainkan untuk mengetahui kalau attempt sudah ditutup
   * server (waktu habis, atau ditutup dari sisi lain).
   */
  const koneksi = useKoneksiWaktu();
  const { gagal: koneksiGagal, tersambung: koneksiTersambung } = koneksi;
  // A12: jam server ditanya lebih dulu saat tab kembali terlihat / online.
  const jaga = useJagaWaktu();
  const { tersinkron: jagaTersinkron, sinkron: jagaSinkron } = jaga;
  /** A12: jawaban & PINDAH dikunci selama jam server diperiksa, atau saat sisa sudah nol. */
  const kunciWaktu = !tanpaWaktu && (jaga.memeriksa || sisa <= 0);

  useEffect(() => {
    const tanya = async () => {
      try {
        const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
          cache: 'no-store',
          headers: headerPerangkat(),
        });
        // Galat sementara diulang, bukan dibaca sebagai waktu habis (BUG-002).
        const baca = bacaStatusWaktu(res.status);
        if (baca === 'TUTUP') {
          tutup('timeup');
          return;
        }
        if (baca === 'ULANG') {
          catatPutus();
          koneksiGagal(() => void tanya());
          return;
        }
        const body = (await res.json()) as { open: boolean };
        koneksiTersambung();
        jagaTersinkron();
        bacaPerangkatLain(body);
        laporPutus();
        if (!body.open) tutup('timeup');
      } catch {
        // Putus sebentar bukan alasan menghentikan pengerjaan.
        catatPutus();
        koneksiGagal(() => void tanya());
      }
    };
    jagaSinkron.current = tanya;
    void tanya();
    const id = setInterval(tanya, SYNC_MS);
    return () => clearInterval(id);
    // catatPutus & laporPutus hanya membaca ref dan nilai yang tidak berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId, tutup, token, koneksiGagal, koneksiTersambung, jagaTersinkron, jagaSinkron]);

  // Aba-aba yang masih tertunda dihentikan saat halaman ditinggalkan. Tanpa ini
  // kata "pindah" masih terucap di halaman "sudah dikirim", tempat tidak ada
  // yang bisa ditekan lagi.
  useEffect(
    () => () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      rekaman.current?.pause();
      mesin.current?.tutup();
      mesin.current = null;
    },
    [],
  );

  const item = soal[idx];
  const habis = idx >= soal.length;

  const jawab = useCallback(
    (nilai: number) => {
      const sekarang = performance.now();
      if (!item || menutup || kunciWaktu || !siap.current || sekarang < jedaSampai.current) return;

      /**
       * Soal yang dipakai sebagai penanda PINDAH tidak bisa dijawab. Sejak tombol
       * kembali dibuang (14 September 2026) ini mustahil tercapai lewat layar —
       * soal yang terbuka selalu yang belum disentuh — tapi penjagaannya tetap
       * ada: penanda mencatat kejadian sungguhan, dan yang bisa dihapus
       * belakangan membuat jumlah pindah berhenti menggambarkan apa yang terjadi.
       */
      if (penanda.current.has(item.itemNumber)) return;

      terpakai.current.add(item.itemNumber);
      jedaSampai.current = sekarang + JEDA_KLIK_MS;
      siapkanAudio();

      void simpan(item, { angka: nilai }, Math.round(sekarang - masukSoalPada.current));
      setJawabanPer((lama) => ({ ...lama, [item.itemNumber]: nilai }));

      /**
       * Maju seketika, selalu SATU soal. Menundanya, walau seperempat detik, ikut
       * terhitung sebagai waktu kerja pada test yang mengukur kecepatan.
       */
      const berikut = idx + 1;
      idxRef.current = berikut;
      setIdx(berikut);
      masukSoalPada.current = sekarang;
    },
    [idx, item, kunciWaktu, menutup, siapkanAudio, simpan],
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
    if (!item || menutup || kunciWaktu || !siap.current || sekarang < jedaSampai.current) return;
    if (terpakai.current.has(item.itemNumber)) return;

    terpakai.current.add(item.itemNumber);
    penanda.current.add(item.itemNumber);
    jedaSampai.current = sekarang + JEDA_KLIK_MS;
    siapkanAudio();

    void simpan(item, { pindah: true }, Math.round(sekarang - masukSoalPada.current));
    /** Maju satu soal — soal yang barusan hangus jadi penanda. */
    const berikut = idx + 1;
    idxRef.current = berikut;
    setIdx(berikut);
    masukSoalPada.current = sekarang;
  }, [idx, item, kunciWaktu, menutup, siapkanAudio, simpan]);

  /**
   * Angka 0–9 pada papan ketik tetap bisa dipakai menjawab.
   *
   * PINDAH sengaja **tidak** punya pintasan papan ketik (ditetapkan HRD,
   * 28 Agustus 2026, sore): satu-satunya jalannya menekan tombolnya sendiri,
   * yang berdiri berdempetan dengan angka. Pintasan spasi menghapus justru hal
   * yang diukur di sana — memilih tombol yang benar di antara tombol yang
   * mirip — karena spasi tidak berdempetan dengan apa pun.
   */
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

  /**
   * Soal habis sebelum waktunya — TIDAK lagi dikirim sendiri (8 September 2026,
   * keputusan HRD).
   *
   * Sebelumnya layar langsung menutup dan mengirim begitu soal ke-130 selesai.
   * Sejak jumlah aba-aba yang "seharusnya" mengikuti lamanya pengerjaan, kandidat
   * yang menghabiskan seluruh soal lebih cepat memang berhenti lebih awal — dan
   * berhenti tanpa satu pun tombol yang pernah ia tekan terbaca seperti tes yang
   * putus di tengah. Sekarang tombol **Kirim jawaban** muncul di layar itu.
   *
   * Ini TIDAK mengembalikan tombol kirim yang dibuang 2 September 2026. Yang itu
   * selalu tersedia dan berarti "buang sisa waktu saya"; yang ini baru ada
   * setelah tidak ada satu soal pun yang tersisa, jadi tidak ada yang bisa
   * dibuang. Selama masih ada soal, tombolnya tetap tidak ada.
   *
   * **Menunda menekannya tidak merugikan.** Lamanya pengerjaan dihitung sampai
   * JAWABAN terakhir, bukan sampai tombol ini ditekan — lihat catatan
   * `waktuPengerjaanDetik` di `scoring/kraepelin-grid.ts`.
   */

  return (
    <main className="mx-auto max-w-2xl p-4 sm:p-6">
      <PesanKoneksi tampil={koneksi.putus} />
      <PesanPerangkatLain />
      <header className="sticky top-0 z-10 -mx-4 mb-5 border-b border-zinc-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            {/* Nomor bagian TIDAK ditampilkan lagi (28 Agustus 2026, sore).
                Ia sama saja dengan menghitung penekanan PINDAH — "bagian 8"
                berarti sudah tujuh kali — dan itu keterangan yang sengaja tidak
                diberikan kepada kandidat. */}
            <p className="text-xs text-zinc-600">
              Soal {Math.min(idx + 1, soal.length)} dari {soal.length}
            </p>
          </div>
          {/* Sisa waktu tes DIBUANG dari kepala halaman (14 September 2026,
              keputusan HRD). Delapan menitnya tetap dijaga server dan tes tetap
              menutup sendiri — yang hilang cuma angkanya. */}
          {tanpaWaktu ? <PenandaLatihan /> : null}
        </div>
      </header>

      {pesan ? (
        <p className="mb-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {pesan}
        </p>
      ) : null}

      {habis || menutup ? (
        <div className="rounded-lg border border-zinc-200 bg-white p-6 text-center">
          {menutup ? (
            <p className="text-sm text-zinc-600">
              {habis ? 'Semua soal sudah dikerjakan.' : 'Waktu selesai.'}{' '}
              {sisaKirim > 0
                ? `Mengirim ${sisaKirim} jawaban terakhir, jangan tutup halaman ini.`
                : 'Sedang mengirim…'}
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold text-zinc-800">
                Semua soal sudah dikerjakan.
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                Tidak ada soal yang tersisa. Tekan tombol di bawah untuk mengirim jawaban Anda.
              </p>
              <button
                type="button"
                onClick={() => void kirim()}
                className="mt-4 rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
              >
                Kirim jawaban
              </button>
              {/* Ditulis apa adanya: yang menunda menekannya tidak kehilangan
                  apa pun, dan tanpa kalimat ini sebagian orang akan menekan
                  buru-buru karena mengira waktunya masih berjalan. */}
              <p className="mt-3 text-xs text-zinc-500">
                Waktu pengerjaan Anda sudah berhenti dihitung sejak jawaban terakhir. Menunggu
                sebentar di layar ini tidak mengurangi nilai.
              </p>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Aba-abanya DIUCAPKAN, dan layar tidak mengatakan apa pun tentang
              perpindahan — tidak sebelumnya (hitungan mundur), tidak sesudahnya
              (kabar "soal N dilewati"), tidak juga berapa kali sudah ditekan.
              Ditetapkan HRD 28 Agustus 2026, sore.

              Kabar sesudahnya pun dibuang dengan sengaja: ia memberi kandidat
              cara memeriksa apakah penekanannya "masuk", lalu perhatiannya
              berpindah ke situ setiap 15 detik — padahal yang diukur tes ini
              adalah apa yang dikerjakannya di antara aba-aba.

              Tempatnya tetap disediakan setinggi satu baris supaya kotak soal
              tidak bergeser naik-turun saat peringatan suara muncul. */}
          <div className="mb-3 flex h-8 items-center justify-center" aria-live="polite">
            {/* Di simulasi tidak ada aba-aba sama sekali, jadi tidak ada pula
                yang perlu "diaktifkan" — tombolnya justru akan menjanjikan
                suara yang memang sengaja dimatikan. */}
            {suaraMati && !tanpaWaktu ? (
              <button
                type="button"
                onClick={siapkanAudio}
                className="rounded border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"
              >
                Aktifkan suara aba-aba
              </button>
            ) : null}
          </div>

          <section className="rounded-lg border border-zinc-200 bg-white p-6">
            <h1 className="text-center text-sm font-semibold tracking-wide text-zinc-700">
              SOAL {item.itemNumber}
            </h1>

            <div className="mt-5 flex justify-center">
              <KotakAngka kotak={item.kotak} tanda={item.tanda} />
            </div>

            <p className="mt-5 text-center text-xs text-zinc-500">
              Jumlahkan dua angka yang <span className="underline decoration-2">bergaris bawah</span>
              , lalu pilih angka terakhir hasilnya.
            </p>
          </section>

          {/* Sepuluh angka + PINDAH dalam SATU deret.
              Ditetapkan HRD 28 Agustus 2026, sore, menggantikan tombol besar
              yang terpisah jauh di bawahnya. Alasannya bagian dari tesnya:
              tombol yang berdiri sendiri di tempat yang tidak mungkin salah
              tekan membuat perpindahan jadi gerakan yang berbeda sama sekali
              dari menjawab, dan yang diukur di sini justru ketelitian memilih
              di antara pilihan yang berdempetan.

              Sorotan jawabannya dibandingkan terhadap NOMOR SOAL, bukan cuma
              angkanya — kalau tidak, sorotan soal sebelumnya tertinggal di
              layar pada soal yang baru. Latar hijau saat disentuh tetikus juga
              dibuang: pada tetikus yang diam di tempat, tombol yang barusan
              ditekan tetap tersorot walau soalnya sudah berganti, dan yang
              melihatnya mengira jawabannya belum berpindah. */}
          <section className="mt-5" aria-label="Pilihan jawaban">
            <TandaMemeriksaWaktu tampil={kunciWaktu} />
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
              {Array.from({ length: 10 }, (_, n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => jawab(n)}
                  disabled={menutup || kunciWaktu}
                  className={`h-12 rounded border font-mono text-lg transition disabled:opacity-50 ${
                    jawabanPer[item.itemNumber] === n
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-500'
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={pindah}
                disabled={menutup || kunciWaktu}
                className="h-12 rounded border border-zinc-400 bg-zinc-100 text-[10px] font-bold tracking-wider text-zinc-700 transition hover:border-zinc-600 disabled:opacity-50"
              >
                PINDAH
              </button>
            </div>
            {/* Tombol "← Soal sebelumnya" DIBUANG (14 September 2026, keputusan
                HRD). Petunjuknya menyatakan jawaban tidak dapat diubah dan soal
                sebelumnya tidak dapat dibuka; tombol yang tetap ada membuat
                sebagian kandidat memakainya dan sebagian tidak. Lihat catatan 5
                di kepala berkas. */}
            {/* DUA paragraf (papan ketik + "tidak ada tombol kirim" di kaki
                halaman) diringkas jadi SATU kalimat di sini (20 November 2026).
                Ketiadaan tombol kirim tetap DIKATAKAN — lihat catatan 6 di
                kepala berkas — hanya lebih pendek. Tidak ada angka apa pun
                tentang PINDAH atau bagian (keputusan HRD 28 Agustus 2026).
                Keterangan papan ketik hanya di layar lebar: di HP tidak ada
                papan ketik angka yang bisa dipakai. Dirender hanya selama masih
                ada soal, jadi tidak membantah tombol "Kirim jawaban" sesudah
                soal habis (T038). */}
            {!tanpaWaktu && (
              <p className="mt-2 text-center text-xs text-zinc-500">
                Jawaban tidak dapat diubah. Tidak ada tombol kirim — jawaban terkirim sendiri saat
                waktunya habis.
                <span className="hidden sm:inline">
                  {' '}
                  Angka <span className="font-mono">0</span>–<span className="font-mono">9</span> di
                  papan ketik juga bisa dipakai; PINDAH hanya lewat tombolnya.
                </span>
              </p>
            )}
          </section>
        </>
      )}

      <footer className={tanpaWaktu && !habis && !menutup ? 'mt-8 border-t border-zinc-200 pt-4' : 'hidden'}>
        {/* "Baca ulang petunjuk" DIBUANG (14 September 2026, keputusan HRD).
            Petunjuknya sudah dibaca di layar sebelum tombol Mulai. */}

        {/*
          TIDAK ADA TOMBOL KIRIM — lihat catatan 6 di kepala berkas.

          Ketiadaannya DIKATAKAN, tidak didiamkan: kandidat yang mencari tombol
          kirim dan tidak menemukannya akan mengira halamannya belum termuat
          penuh, lalu menghabiskan waktunya mencari-cari.
        */}
        {tanpaWaktu && !habis && !menutup ? (
          /**
           * SIMULASI: satu-satunya jalan keluar SELAMA masih ada soal.
           *
           * Begitu soalnya habis, tombol "Kirim jawaban" di atas sudah jadi
           * jalan keluarnya — dua tombol yang mengerjakan hal yang sama di satu
           * layar membuat orang mengira keduanya berbeda.
           *
           * Pada tes yang sungguhan tidak ada tombol kirim — tesnya berhenti
           * sendiri saat delapan menitnya habis. Di simulasi waktunya memang
           * tidak berjalan, jadi tanpa tombol ini HRD tidak punya cara mengakhiri
           * latihannya selain menutup tab, dan sesi yang ditinggalkan begitu
           * tetap tercatat berjalan selama tiga puluh hari.
           *
           * Tulisannya menyebut bahwa tombol ini TIDAK ADA di layar kandidat —
           * kalau tidak, yang merekam video instruksi bisa menerangkan tombol
           * yang tidak akan ditemukan siapa pun.
           */
          <div className="text-center">
            <button
              type="button"
              onClick={() => void kirim()}
              disabled={menutup}
              className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {menutup ? 'Menutup…' : 'Selesai latihan'}
            </button>
            <p className="mt-2 text-xs text-zinc-500">
              Tombol ini hanya ada di latihan. Kandidat tidak punya tombol kirim — tesnya berhenti
              sendiri saat waktunya habis.
            </p>
          </div>
        ) : null}
        {/* Kalimat "Tidak ada tombol kirim…" untuk kandidat pindah ke bawah
            deret jawaban, diringkas jadi satu kalimat (20 November 2026). */}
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
    <table className="border-collapse border-2 border-zinc-800">
      <tbody>
        {kotak.map((baris, b) => (
          <tr key={b}>
            {baris.map((angka, k) => {
              const t = tanda[b]?.[k] ?? '.';
              return (
                <td key={k} className="h-12 w-12 border border-zinc-400 text-center align-middle">
                  <span
                    className={`font-mono text-xl leading-none text-zinc-900 ${
                      t === 'B'
                        ? 'border-b-2 border-zinc-900 pb-0.5'
                        : t === 'A'
                          ? 'border-t-2 border-zinc-900 pt-0.5'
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
