'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  keadaanBagianCfit,
  type BacaanBagianCfit,
  type BagianCfitConfig,
  type SesiBagianCfit,
} from '@/lib/cfit';
import { InstruksiTampil } from '@/app/_ui/InstruksiTampil';
import { PenandaLatihan } from './PenandaLatihan';
import { PesanKoneksi, useKoneksiWaktu } from './KoneksiWaktu';
import { bacaPerangkatLain, headerPerangkat, PesanPerangkatLain } from './perangkat';
import { TandaMemeriksaWaktu, useJagaWaktu } from './jaga-waktu';
import { AMBANG_PESAN_KONEKSI, bacaStatusWaktu, jedaUlang } from '@/lib/waktu-sinkron';
import {
  antreanSimpan,
  bacaStatusSimpan,
  PESAN_BELUM_TERSIMPAN,
  PESAN_SIMPAN_ULANG,
  type HasilSimpan,
} from '@/lib/simpan-berurut';
import { kirimJawaban, KotakMasihDikirim, salinanTersisa, useSelesaiAman } from './kirim-jawaban';
import { GambarSoalCfit } from './GambarSoalCfit';
import { DeretNomor } from './DeretNomor';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { PemutarVideo } from '@/app/_ui/PemutarVideo';
import type { SumberVideo } from '@/lib/video-youtube';

/**
 * Runner CFIT — 50 soal gambar, EMPAT BAGIAN yang masing-masing punya video
 * instruksinya sendiri dan waktunya sendiri (3 / 4 / 3 / 2,5 menit).
 *
 * **TIDAK ADA PERPINDAHAN OTOMATIS ANTAR BAGIAN.** Begitu satu bagian habis,
 * kandidat dibawa ke layar instruksi bagian berikutnya dan berhenti di situ
 * sampai ia menekan "Mulai bagian ini". Menonton videonya **tidak dihitung
 * waktu**.
 *
 * Rancangan sebelumnya memindahkan bagian sendiri pada detik ke-180, 420, dan
 * 600 — itu masuk akal selagi tidak ada instruksi di antaranya, tapi begitu tiap
 * bagian punya videonya, perpindahan otomatis berarti video bagian berikutnya
 * diputar sementara waktunya sudah berjalan. Yang habis adalah waktu mengerjakan
 * soal, dan kandidat tidak punya cara menghentikannya.
 *
 * Akibat rancangan baru: batas tiap bagian tidak bisa dihitung dari waktu mulai
 * attempt. Ia dicatat server di `attempt_sections` saat tombol Mulai ditekan, dan
 * itulah satu-satunya sumber kebenarannya. Layar hanya menampilkan hitungan.
 *
 * Empat hal lain yang tetap seperti sebelumnya:
 *
 *  - Bagian yang sudah habis **tertutup selamanya**. Di dalam bagian yang sedang
 *    berjalan, kandidat bebas maju, kembali, dan mengubah jawaban.
 *  - **Tidak ada tombol kirim.** Tes berhenti sendiri setelah bagian terakhir
 *    habis. Tombol kirim hanya akan berarti "buang sisa waktu saya".
 *  - Penjagaannya **juga di server**: route jawaban menolak jawaban atas bagian
 *    yang belum dimulai atau yang waktunya sudah lewat.
 *  - Gambar (dan video) diambil dari route yang memeriksa token — bukan dari
 *    `public/`, dan bukan lewat `next/image` yang melayani hasilnya di URL-nya
 *    sendiri tanpa memeriksa apa pun.
 */

type Soal = {
  id: string;
  itemNumber: number;
  bagian: number;
  nomorDiBagian: number;
  opsi: string[];
};

const SYNC_MS = 15_000;

export default function CfitRunner({
  token,
  attemptId,
  testName,
  instructions,
  bagian,
  soal,
  savedAnswers,
  sesiAwal,
  tanpaWaktu,
  videoBagian,
}: {
  token: string;
  attemptId: string;
  testName: string;
  instructions: string | null;
  bagian: BagianCfitConfig[];
  soal: Soal[];
  savedAnswers: Record<string, string[]>;
  /** Bagian yang sudah dimulai menurut SERVER, beserta batasnya. */
  sesiAwal: Array<{ bagian: number; startedAt: string; deadlineAt: string }>;
  /**
   * Sesi SIMULASI HRD (8 September 2026).
   *
   * Waktunya tidak berjalan — jadi bagiannya tidak akan pernah habis sendiri.
   * Yang menggantikannya tombol **Lanjut**: HRD merekam video instruksi keempat
   * bagiannya satu per satu, dan tanpa tombol itu ia terjebak di bagian pertama
   * selamanya.
   *
   * Bagian yang ditinggalkan tetap TERTUTUP, persis seperti pada kandidat —
   * yang berubah cuma apa yang menutupnya: penekanan tombol, bukan habisnya
   * waktu. Urutan bagiannya sendiri tidak dilonggarkan sama sekali.
   */
  tanpaWaktu: boolean;
  /**
   * Video instruksi per nomor bagian, atau null kalau belum ada (14 September
   * 2026). Disusun SERVER: YouTube kalau tautannya ada (21 September 2026),
   * kalau tidak berkas Supabase Storage yang sudah diunggah. Menggantikan kolom
   * `video` di config.
   */
  videoBagian: Record<number, SumberVideo | null>;
}) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string[]>>(savedAnswers);
  const [sesi, setSesi] = useState<SesiBagianCfit[]>(() =>
    sesiAwal.map((s) => ({
      bagian: s.bagian,
      startedAt: new Date(s.startedAt),
      deadlineAt: new Date(s.deadlineAt),
    })),
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [memulai, setMemulai] = useState(false);
  /**
   * Penegasan tombol "Lanjut ke bagian berikutnya" sedang terbuka.
   *
   * Dua langkah karena sekali ditekan sisa waktunya hangus dan bagiannya
   * tertutup selamanya — dan yang menekannya sedang dikejar waktu, keadaan
   * tempat salah tekan paling mudah terjadi.
   */
  const [tanyaLanjut, setTanyaLanjut] = useState(false);
  /** Tombol "Kirim jawaban" di bagian terakhir sedang mengirim. */
  const [mengirim, setMengirim] = useState(false);
  const [index, setIndex] = useState(0);
  /**
   * Gambar soal sedang dibuka besar (21 September 2026, masukan uji coba).
   *
   * Di ponsel satu soal bagian 2 hanya setinggi ±56 piksel — coraknya memang
   * tidak terbaca. Waktu bagian TETAP berjalan selama gambarnya dibuka besar:
   * ini cuma cara melihat, bukan jeda.
   */
  const [perbesar, setPerbesar] = useState(false);
  const closedRef = useRef(false);
  /** Antrean simpan jawaban, dibaca pengiriman otomatis (didefinisikan di bawah). */
  const simpanBerurutRef = useRef<{ sisa: () => number; selesai: (batasMs: number) => Promise<boolean> } | null>(null);
  /** Sisa waktu bagian berjalan (detik) — pesan koneksi sejak gagal pertama kalau < 10 (K05). */
  const sisaWaktuRef = useRef(Number.POSITIVE_INFINITY);
  // K05 (17 November 2026): pindah ke halaman selesai SESUDAH antrean jawaban
  // kosong (paling lama 60 dtk), dan yang tetap tidak terkirim disebut.
  const { selesai, sisaKirim } = useSelesaiAman({ token, attemptId, antrean: simpanBerurutRef, closedRef });
  const masukSoalPada = useRef(Date.now());

  /**
   * Selisih jam browser terhadap jam server, milidetik.
   *
   * Batas bagian datang dari server sebagai waktu mutlak, jadi menghitung sisanya
   * dengan jam browser apa adanya akan salah sebanyak selisih kedua jam itu.
   * Kandidat yang jamnya mundur lima menit akan melihat sisa waktu lima menit
   * lebih banyak — lalu kehilangan jawabannya di server.
   */
  const geserJam = useRef(0);
  const [tik, setTik] = useState(0);

  const sekarang = useMemo(
    () => new Date(Date.now() + geserJam.current),
    // `tik` sengaja jadi pemicunya: ia yang berubah tiap 250 ms.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tik],
  );

  const bacaan = useMemo(
    () => keadaanBagianCfit(bagian, sesi, sekarang),
    [bagian, sesi, sekarang],
  );

  const gambarUrl = useCallback(
    (nomor: number) => `/api/candidate/${token}/attempt/${attemptId}/gambar/${nomor}`,
    [attemptId, token],
  );

  const finish = useCallback(
    (reason: 'submitted' | 'timeup') => {
      // "Kirim lebih awal" memasang closedRef lebih dulu: jalannya sendiri yang memindahkan.
      if (closedRef.current) return;
      void selesai(reason);
    },
    [selesai],
  );

  const kirimOtomatis = useCallback(async () => {
    if (closedRef.current) return;
    // Jawaban yang masih diulang (BUG-035) diberi kesempatan sampai dulu. Sejak
    // K05 (17 November 2026) menunggunya sampai 60 dtk — jawaban bertiket masih
    // diterima server selama itu — lalu yang tersisa disebut tidak terkirim.
    await selesai('timeup', async () => {
      await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, { method: 'POST' }).catch(
        () => undefined,
      );
    });
  }, [attemptId, selesai, token]);

  const koneksi = useKoneksiWaktu();
  // A12: jam server ditanya lebih dulu saat tab kembali terlihat / online.
  const jaga = useJagaWaktu();

  /**
   * Menanyakan jam server berkala. Dua gunanya: menutup attempt yang lewat batas
   * LUAR, dan menghitung ulang selisih jam supaya sisa waktu bagian tidak
   * menyimpang.
   */
  const syncTime = useCallback(async () => {
    const sebelum = Date.now();
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/time`, {
        cache: 'no-store',
        // A7: id perangkat per tab ikut detak waktu.
        headers: headerPerangkat(),
      });
      // Galat sementara diulang, bukan dibaca sebagai waktu habis (BUG-002).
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
        serverNow?: string;
        time: { remainingSeconds: number };
      };
      koneksi.tersambung();
      jaga.tersinkron();
      bacaPerangkatLain(body);
      if (body.serverNow) {
        // Tengah perjalanan pulang-pergi dianggap saat jawabannya dibuat.
        const tengah = sebelum + (Date.now() - sebelum) / 2;
        geserJam.current = new Date(body.serverNow).getTime() - tengah;
      }
      if (!body.open) finish('timeup');
    } catch {
      // Offline sementara: pakai selisih terakhir, tanyakan lagi berjeda.
      koneksi.gagal(() => void syncTime());
    }
  }, [attemptId, finish, token, koneksi.gagal, koneksi.tersambung, jaga.tersinkron]);
  jaga.sinkron.current = syncTime;

  useEffect(() => {
    void syncTime();
    const id = setInterval(syncTime, SYNC_MS);
    return () => clearInterval(id);
  }, [syncTime]);

  /**
   * Empat kali sedetik, bukan sekali.
   *
   * Bagian yang tertutup terlambat sampai hampir satu detik berarti kandidat
   * masih bisa menekan tombol yang jawabannya akan ditolak server — dan itu
   * tampak seperti aplikasi yang rusak, bukan seperti waktu yang habis.
   */
  useEffect(() => {
    const id = setInterval(() => setTik((t) => t + 1), 250);
    return () => clearInterval(id);
  }, []);

  /** Seluruh bagian habis → tutup sendiri, tanpa menunggu ditekan apa pun. */
  useEffect(() => {
    if (bacaan.selesaiSemua) void kirimOtomatis();
  }, [bacaan.selesaiSemua, kirimOtomatis]);

  const berjalan = bacaan.berjalan;
  const soalBagian = useMemo(
    () => soal.filter((s) => s.bagian === (berjalan?.nomor ?? -1)),
    [berjalan?.nomor, soal],
  );

  /** Berganti bagian → kembali ke soal pertamanya. */
  const bagianTerakhir = useRef<number | null>(null);
  useEffect(() => {
    const nomor = berjalan?.nomor ?? null;
    if (nomor === bagianTerakhir.current) return;
    bagianTerakhir.current = nomor;
    setIndex(0);
    /**
     * Penegasan "Lanjut" ikut ditutup.
     *
     * Bagiannya bisa berpindah sendiri karena waktunya habis selagi kotak itu
     * terbuka; kalau tidak ditutup, yang tertinggal adalah pertanyaan tentang
     * bagian yang sudah lewat, terpampang di atas bagian yang baru.
     */
    setTanyaLanjut(false);
    // Gambar besar juga: yang tertinggal terbuka akan menampilkan soal bagian
    // baru tanpa pernah diminta.
    setPerbesar(false);
  }, [berjalan?.nomor]);

  const item = soalBagian[Math.min(index, Math.max(0, soalBagian.length - 1))];

  useEffect(() => {
    masukSoalPada.current = Date.now();
  }, [item?.id]);

  /** Gambar tetangga dimuat lebih dulu — waktu memuat gambar adalah waktu berpikir. */
  useEffect(() => {
    // T053: sesudah kiriman berangkat, attempt tertutup dan route gambar menolak
    // (403 di konsol). Tidak ada gambar yang perlu dimuat lagi.
    if (mengirim || closedRef.current) return;
    for (const i of [index + 1, index - 1]) {
      const s = soalBagian[i];
      if (!s) continue;
      const img = new Image();
      img.src = gambarUrl(s.itemNumber);
    }
  }, [gambarUrl, index, soalBagian, mengirim]);

  /**
   * Bidang gambar tidak pernah mengempis (27 Oktober 2026, permintaan HRD).
   *
   * `<img>` dipasang ulang tiap ganti soal (`key`), dan selama gambar barunya
   * belum termuat tingginya nol — tombol Sebelumnya/Berikutnya dan pilihan
   * jawaban naik lalu turun lagi, tepat di bawah jari yang hendak menekannya.
   * Tinggi tertinggi yang pernah tergambar di bagian ini dijadikan tinggi
   * minimum bidangnya, jadi yang berganti cuma gambarnya. Diukur, bukan angka
   * tetap: bentuk gambar berbeda antar bagian (bagian 2 jauh lebih pendek),
   * dan tinggi tetap 420px menyisakan bidang kosong yang lebih tinggi dari
   * gambarnya sendiri. Lebar layar berubah = ukuran lama tidak berlaku lagi.
   */
  const [tinggiGambar, setTinggiGambar] = useState<{
    bagian: number;
    lebar: number;
    tinggi: number;
  } | null>(null);
  const pengamatGambar = useRef<ResizeObserver | null>(null);
  const nomorBagianIni = berjalan?.nomor ?? -1;
  const pasangGambar = useCallback(
    (el: HTMLImageElement | null) => {
      pengamatGambar.current?.disconnect();
      pengamatGambar.current = null;
      if (!el || typeof ResizeObserver === 'undefined') return;
      const pengamat = new ResizeObserver(([e]) => {
        const { width, height } = e.contentRect;
        if (height <= 0) return; // belum termuat
        setTinggiGambar((lama) =>
          lama && lama.bagian === nomorBagianIni && Math.round(lama.lebar) === Math.round(width)
            ? height > lama.tinggi
              ? { ...lama, tinggi: height }
              : lama
            : { bagian: nomorBagianIni, lebar: width, tinggi: height },
        );
      });
      pengamat.observe(el);
      pengamatGambar.current = pengamat;
    },
    [nomorBagianIni],
  );

  /**
   * `lanjut` =permintaan menutup bagian yang sedang berjalan lebih dulu.
   *
   * Dikirim HANYA oleh tombol Lanjut, tidak pernah oleh "Mulai bagian ini" di
   * layar instruksi. Dengan begitu aturan "tidak bisa memulai selagi ada yang
   * berjalan" tetap menjaga jalur biasa, dan yang menutup bagian berjalan selalu
   * orang yang memang menekan tombolnya.
   */
  /**
   * Tombol LANJUT: menutup bagian yang sedang berjalan, lalu berhenti di LAYAR
   * VIDEO bagian berikutnya (14 September 2026, keputusan HRD).
   *
   * Waktu bagian berikutnya baru berjalan saat kandidat menekan "Mulai bagian N"
   * di layar itu — alur yang sama persis dengan saat waktu bagiannya habis.
   * Sebelumnya Lanjut memanggil `mulaiBagian(n, true)`, yang langsung membuka
   * bagian berikutnya: videonya terlewat, dan waktunya sudah berjalan sebelum
   * kandidat sempat menontonnya.
   */
  async function tutupBagian(nomor: number) {
    setMemulai(true);
    setNotice(null);
    // BUG-032: bagian yang ditutup tidak lagi diberi kelonggaran 10 detik di
    // server, jadi jawaban yang masih di jalan diselesaikan dulu (maks 5 dtk).
    await Promise.race([
      Promise.allSettled([...simpananBerjalan.current]),
      new Promise((ok) => setTimeout(ok, 5_000)),
    ]);
    try {
      const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/bagian/${nomor}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tutup: true }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sekarangServer?: string;
        message?: string;
        code?: string;
      };
      if (!res.ok || !body.ok) {
        if (body.code === 'TIME_UP') {
          finish('timeup');
          return;
        }
        setNotice(body.message ?? 'Gagal menutup bagian ini. Coba lagi.');
        return;
      }
      if (body.sekarangServer) {
        geserJam.current = new Date(body.sekarangServer).getTime() - Date.now();
      }
      const kini = new Date(body.sekarangServer ?? Date.now());
      // Batasnya dimajukan di layar juga — tanpa itu bagian ini masih terbaca
      // BERJALAN sampai sync berikutnya, dan tombolnya tampak tidak bekerja.
      setSesi((lama) =>
        lama.map((s) =>
          s.bagian === nomor && s.deadlineAt.getTime() > kini.getTime() ? { ...s, deadlineAt: kini } : s,
        ),
      );
    } catch {
      setNotice('Gagal menutup bagian ini. Periksa koneksi Anda, lalu coba lagi.');
    } finally {
      setMemulai(false);
    }
  }

  async function mulaiBagian(nomor: number, lanjut = false) {
    setMemulai(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/candidate/${token}/attempt/${attemptId}/bagian/${nomor}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lanjut }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        batasPada?: string;
        sekarangServer?: string;
        message?: string;
        code?: string;
      };

      if (!res.ok || !body.ok || !body.batasPada) {
        if (body.code === 'TIME_UP') {
          finish('timeup');
          return;
        }
        setNotice(body.message ?? 'Gagal memulai bagian ini. Coba lagi.');
        return;
      }

      /**
       * Batas datang dari SERVER, tidak dihitung di sini. Selisih jam ikut
       * diperbarui dari jawaban yang sama supaya hitungan pertamanya sudah benar
       * — bukan menunggu sync berikutnya.
       */
      if (body.sekarangServer) {
        geserJam.current = new Date(body.sekarangServer).getTime() - Date.now();
      }
      const kini = new Date(body.sekarangServer ?? Date.now());
      setSesi((lama) => [
        /**
         * Menekan Lanjut menutup bagian sebelumnya — server sudah
         * melakukannya, dan keadaan di layar harus mengikutinya. Kalau tidak,
         * dua bagian terbaca BERJALAN sekaligus dan yang tampil tetap yang
         * pertama: tombol Lanjut jadi seperti tidak bekerja.
         */
        ...lama
          .filter((s) => s.bagian !== nomor)
          .map((s) =>
            (tanpaWaktu || lanjut) && s.bagian < nomor && s.deadlineAt.getTime() > kini.getTime()
              ? { ...s, deadlineAt: kini }
              : s,
          ),
        {
          bagian: nomor,
          startedAt: kini,
          deadlineAt: new Date(body.batasPada!),
        },
      ]);
    } catch {
      setNotice('Gagal memulai bagian ini. Periksa koneksi Anda, lalu coba lagi.');
    } finally {
      setMemulai(false);
    }
  }

  const simpan = useCallback(
    async (soalIni: Soal, pilihan: string[]): Promise<HasilSimpan> => {
      // Jaringan putus = MELEMPAR; antreannya yang mengulang (BUG-035).
      // `kirimJawaban` menyalin ke perangkat & membawa tiket (K05).
      const res = await kirimJawaban({
        token,
        attemptId,
        testItemId: soalIni.id,
        jawaban: { pilihan },
        timeSpentMs: Date.now() - masukSoalPada.current,
      });
      if (res.status === 409) {
        const body = (await res.json().catch(() => ({}))) as { code?: string };
        if (body.code === 'TIME_UP' || body.code === 'CLOSED') {
          // K05: 'lewati', bukan 'berhenti' — jawaban LAIN yang bertiket tetap
          // dikirim selama halaman menunggu sebelum pindah.
          void kirimOtomatis();
          return 'lewati';
        }
        if (body.code === 'BAGIAN_LEWAT' || body.code === 'BAGIAN_BELUM_MULAI') {
          /**
           * Server dan layar tidak sepaham soal bagian mana yang berjalan.
           * Selaraskan jamnya segera — kalau tidak, kandidat akan terus menekan
           * tombol yang tidak menyimpan apa pun. Tidak diulang: batas bagian
           * dijaga server, dan jawaban sesudah batas memang tidak dihitung.
           */
          setNotice('Waktu bagian itu sudah habis, jawaban terakhir tidak tersimpan.');
          void syncTime();
        }
        return 'lewati';
      }
      return bacaStatusSimpan(res.status);
    },
    [attemptId, kirimOtomatis, syncTime, token],
  );

  // BUG-008/035: satu soal satu permintaan pada satu waktu, yang gagal diulang.
  // Bagian 2 meminta dua huruf: tanpa ini yang tersimpan bisa tinggal satu.
  const kirimRef = useRef(simpan);
  kirimRef.current = simpan;
  /** Simpanan jawaban yang belum selesai — ditunggu sebelum bagian ditutup (BUG-032). */
  const simpananBerjalan = useRef(new Set<Promise<void>>());
  const [simpanBerurut] = useState(() =>
    antreanSimpan<{ soal: Soal; pilihan: string[] }>((_, v) => kirimRef.current(v.soal, v.pilihan), {
      tunggu: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      jeda: jedaUlang,
      padaGagal: (n) => {
        // K05: sejak gagal PERTAMA kalau sisa waktu bagian < 10 dtk.
        if (n >= AMBANG_PESAN_KONEKSI || sisaWaktuRef.current < 10) setNotice(PESAN_SIMPAN_ULANG);
      },
      padaPulih: () => setNotice(null),
    }),
  );
  simpanBerurutRef.current = simpanBerurut;
  sisaWaktuRef.current = bacaan.berjalan?.sisaDetik ?? Number.POSITIVE_INFINITY;

  // K05: jawaban yang belum dipastikan server sebelum halaman dimuat ulang
  // dikirim lebih dulu, dan pilihannya tampil lagi di layar.
  useEffect(() => {
    const sisa = salinanTersisa(attemptId);
    const ids = Object.keys(sisa).filter((id) => soal.some((s) => s.id === id));
    if (ids.length === 0) return;
    const huruf = (id: string): string[] => {
      const p = (sisa[id] as { pilihan?: string | string[] | null } | null)?.pilihan;
      return p == null ? [] : Array.isArray(p) ? p : [p];
    };
    setAnswers((prev) => ({ ...prev, ...Object.fromEntries(ids.map((id) => [id, huruf(id)])) }));
    for (const id of ids) {
      const s = soal.find((x) => x.id === id);
      if (s) void simpanBerurut(id, { soal: s, pilihan: huruf(id) });
    }
    // Sekali saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * A1 (uji manual 20 November 2026): soal yang gambarnya sudah TAMPIL, per id.
   * Tombol huruf soal yang gambarnya belum tampil dikunci — menjawab soal yang
   * tidak terlihat menghasilkan IQ yang tidak menggambarkan siapa pun.
   */
  const [gambarSiap, setGambarSiap] = useState<Record<string, boolean>>({});
  const tandaiGambarSiap = useCallback((id: string) => {
    setGambarSiap((lama) => (lama[id] ? lama : { ...lama, [id]: true }));
  }, []);
  /** Nomor soal yang gambarnya sudah dilaporkan gagal — sekali per soal per attempt. */
  const gambarDilapor = useRef(new Set<number>());
  const laporGambarGagal = useCallback(
    (nomor: number) => {
      if (tanpaWaktu || gambarDilapor.current.has(nomor)) return;
      gambarDilapor.current.add(nomor);
      void fetch(`/api/candidate/${token}/attempt/${attemptId}/gambar-gagal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nomor }),
        keepalive: true,
      })
        .then((res) => {
          // Gagal sampai (jaringan / 5xx): boleh dilaporkan lagi kalau gagal lagi.
          if (!res.ok && res.status >= 500) gambarDilapor.current.delete(nomor);
        })
        .catch(() => gambarDilapor.current.delete(nomor));
    },
    [attemptId, tanpaWaktu, token],
  );
  /** A12: jawaban dikunci selama jam server diperiksa, atau saat sisa bagian sudah nol. */
  const kunciWaktu = !tanpaWaktu && (jaga.memeriksa || (bacaan.berjalan?.sisaDetik ?? 1) <= 0);

  /**
   * Menekan satu huruf.
   *
   * Berapa huruf yang boleh dipilih ditentukan BAGIANNYA (`jumlahJawaban`),
   * bukan soalnya satu per satu — angka per soal sama saja dengan mengirimkan
   * bentuk kuncinya ke browser.
   *
   * Kalau pilihannya sudah penuh dan kandidat menekan huruf lain, yang PALING
   * AWAL dipilih dilepas dan huruf baru masuk. Sengaja tidak diabaikan: tombol
   * yang ditekan tapi tidak melakukan apa-apa terbaca sebagai aplikasi yang
   * macet, dan ini tes yang waktunya berjalan. Menekan huruf yang sudah menyala
   * tetap melepasnya.
   */
  function pilih(opsi: string) {
    if (!item || kunciWaktu || !gambarSiap[item.id]) return;
    const maks = Math.max(1, berjalan?.jumlahJawaban ?? 1);
    const sekarangIni = answers[item.id] ?? [];

    let berikut: string[];
    if (sekarangIni.includes(opsi)) {
      berikut = sekarangIni.filter((h) => h !== opsi);
    } else if (sekarangIni.length < maks) {
      berikut = [...sekarangIni, opsi];
    } else {
      berikut = [...sekarangIni.slice(sekarangIni.length - maks + 1), opsi];
    }

    setAnswers((prev) => ({ ...prev, [item.id]: berikut }));
    const jalan = simpanBerurut(item.id, { soal: item, pilihan: berikut });
    simpananBerjalan.current.add(jalan);
    void jalan.finally(() => simpananBerjalan.current.delete(jalan));
  }

  // ---------- keadaan yang bukan "sedang mengerjakan" ----------

  if (bagian.length === 0) {
    /**
     * Config tanpa daftar bagian berarti bank soalnya diimport importer versi
     * lama, atau config-nya disunting langsung. Tanpa bagian, tes ini tidak punya
     * aturan main — dan menjalankannya dengan waktu yang dikarang program akan
     * menghasilkan IQ yang tidak sah.
     */
    return (
      <Pesan>
        Tes ini belum siap dikerjakan. Hubungi tim rekrutmen Infarm.
      </Pesan>
    );
  }

  if (bacaan.selesaiSemua) {
    return <Pesan>Seluruh bagian sudah selesai. Jawaban Anda sedang dikirim…</Pesan>;
  }

  /** Tidak ada yang berjalan → layar instruksi bagian berikutnya. */
  if (!berjalan) {
    const berikutnya = bacaan.berikutnya;
    if (!berikutnya) {
      return <Pesan>Menyiapkan bagian berikutnya…</Pesan>;
    }
    const sudahAda = bacaan.daftar.filter((b) => b.keadaan === 'SELESAI').length;
    return (
      <>
        <PesanKoneksi tampil={koneksi.putus} />
        <KotakMasihDikirim sisa={sisaKirim} />
        <LayarInstruksi
          testName={testName}
          // Petunjuk TERTULIS tidak tampil di layar bagian (keputusan akhir HRD,
          // 14 September 2026): layar ini tempat VIDEO instruksi bagiannya, dan
          // naskah yang sama sudah dibaca di halaman sebelum "Mulai tes sekarang".
          // Sempat dibuang, dikembalikan, lalu dibuang lagi hari itu setelah
          // videonya terpasang — jangan dikembalikan tanpa menanyakannya.
          instructions={null}
          bagian={berikutnya}
          urutan={sudahAda + 1}
          jumlahBagian={bacaan.daftar.length}
          baruSelesai={sudahAda > 0 ? sudahAda : null}
          video={videoBagian[berikutnya.nomor] ?? null}
          notice={notice}
          sedang={memulai}
          onMulai={() => void mulaiBagian(berikutnya.nomor)}
        />
      </>
    );
  }

  if (!item) {
    return (
      <Pesan>
        Bagian {berjalan.nomor} tidak punya soal. Hubungi tim rekrutmen — bank soalnya belum
        lengkap.
      </Pesan>
    );
  }

  // ---------- sedang mengerjakan ----------

  const sisa = berjalan.sisaDetik ?? 0;
  /** Berapa huruf yang diminta bagian ini. Satu untuk hampir semua bagian. */
  const perluHuruf = Math.max(1, berjalan.jumlahJawaban);
  /**
   * "Terjawab" berarti LENGKAP, bukan tersentuh.
   *
   * Pada bagian yang meminta dua huruf, soal yang baru terisi satu belum jadi
   * jawaban apa pun — ia dihitung salah. Menghitungnya sebagai terjawab membuat
   * kandidat mengira bagiannya sudah beres.
   */
  const terjawab = soalBagian.filter((s) => (answers[s.id] ?? []).length >= perluHuruf).length;
  const separuh = soalBagian.filter((s) => {
    const n = (answers[s.id] ?? []).length;
    return n > 0 && n < perluHuruf;
  }).length;
  const dipilihIni = answers[item.id] ?? [];
  /**
   * Soal bagian ini yang jawabannya BELUM LENGKAP — dipakai penegasan Lanjut.
   *
   * Dihitung dari `terjawab`, yang sudah berarti "lengkap": pada bagian yang
   * meminta dua huruf, soal yang baru terisi satu belum jadi jawaban apa pun.
   * Menyebutnya sudah beres di penegasan itu berarti kandidat menutup bagiannya
   * sambil mengira tidak ada yang tertinggal.
   */
  const belumLengkap = soalBagian.length - terjawab;
  /**
   * NOMOR soal yang belum lengkap, dipisah yang kosong dari yang separuh —
   * disebut di penegasan Lanjut/Kirim (21 September 2026, masukan uji coba).
   *
   * Penguji yang memilih satu huruf per soal di bagian 2 melaporkan bagiannya
   * "macet": penegasannya cuma berbunyi "14 soal belum lengkap" tanpa menyebut
   * yang mana. Ini keterangan KEADAAN jawaban, bukan petunjuk mengerjakan — HRD
   * menetapkan tidak ada instruksi di layar soal, jadi ia hanya muncul di
   * penegasan, setelah kandidat sendiri menekan Lanjut/Kirim.
   */
  const nomorSoal = soalBagian.map((s, i) => ({
    i,
    nomor: s.nomorDiBagian,
    n: (answers[s.id] ?? []).length,
  }));
  const rincianBelumLengkap =
    belumLengkap > 0 ? (
      <RincianBelumLengkap
        separuh={nomorSoal.filter((x) => x.n > 0 && x.n < perluHuruf)}
        kosong={nomorSoal.filter((x) => x.n === 0)}
        perluHuruf={perluHuruf}
        onPilih={(i) => {
          setTanyaLanjut(false);
          setIndex(i);
        }}
      />
    ) : null;

  /** Nomor bagian sesudah yang berjalan; null kalau ini yang terakhir. */
  const bagianSesudahIni =
    bacaan.daftar
      .map((b) => b.nomor)
      .sort((a, b) => a - b)
      .find((n) => n > berjalan.nomor) ?? null;

  /**
   * Tombol Lanjut di SIMULASI.
   *
   * Keduanya memakai jalan yang sudah ada, bukan jalan baru: berpindah bagian
   * memanggil `mulaiBagian()` yang sama dengan tombol "Mulai bagian ini"
   * (server yang menutup bagian sebelumnya), dan mengakhiri latihan cukup
   * menutup bagian terakhir — `selesaiSemua` lalu memicu pengiriman lewat
   * effect yang sama persis dengan yang dipakai kandidat saat waktunya habis.
   */
  // Nomornya disalin ke variabel biasa: di dalam fungsi di bawah, TypeScript
  // tidak lagi memegang penyempitan `berjalan` yang bukan null — fungsinya bisa
  // dipanggil kapan saja sesudah render ini.
  const nomorBerjalan = berjalan.nomor;
  function lanjutSimulasi() {
    if (bagianSesudahIni === null) {
      const kini = new Date(Date.now() + geserJam.current);
      setSesi((lama) =>
        lama.map((s) => (s.bagian === nomorBerjalan ? { ...s, deadlineAt: kini } : s)),
      );
      return;
    }
    // Sama dengan kandidat sejak 14 September 2026: tutup bagian ini, lalu
    // berhenti di layar video bagian berikutnya — video itu justru yang direkam.
    void tutupBagian(nomorBerjalan);
  }

  /**
   * Kirim lebih awal dari bagian TERAKHIR (14 September 2026, keputusan HRD).
   *
   * `closedRef` dipasang lebih dulu supaya pengiriman otomatis saat waktunya
   * habis tidak ikut berangkat bersamaan; kalau gagal, ia dilepas lagi supaya
   * penutupan otomatis tetap bekerja. 409 dianggap berhasil — artinya attempt
   * sudah tertutup lebih dulu, dan jawabannya memang sudah tersimpan.
   */
  async function kirimLebihAwal() {
    if (closedRef.current) return;
    closedRef.current = true;
    setMengirim(true);
    if (!(await simpanBerurut.selesai(10_000))) {
      closedRef.current = false;
      setMengirim(false);
      setTanyaLanjut(false);
      setNotice(PESAN_BELUM_TERSIMPAN);
      return;
    }
    const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/submit`, {
      method: 'POST',
    }).catch(() => null);
    if (!res || (!res.ok && res.status !== 409)) {
      closedRef.current = false;
      setMengirim(false);
      setTanyaLanjut(false);
      setNotice('Jawaban gagal dikirim. Periksa koneksi Anda, lalu coba lagi.');
      return;
    }
    // K05/T037: halaman selesai membaca status attempt dari server (`a`).
    void selesai('submitted');
  }

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <PesanKoneksi tampil={koneksi.putus} />
      <KotakMasihDikirim sisa={sisaKirim} />
      <PesanPerangkatLain />
      <header className="sticky top-0 z-10 -mx-4 mb-4 border-b border-zinc-200 bg-brand-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{testName}</p>
            <p className="text-xs text-zinc-500">
              Bagian {berjalan.nomor} dari {bacaan.daftar.length} · {berjalan.label} · soal{' '}
              {index + 1} dari {soalBagian.length} · {terjawab} terjawab
              {separuh > 0 ? ` · ${separuh} belum lengkap` : ''}
            </p>
          </div>
          {/* Sisa waktu bagian DAN bilah kemajuan waktunya DIBUANG dari layar
              kandidat (14 September 2026, keputusan HRD). Batas tiap bagian
              tetap dijaga server dan bagian tetap tertutup sendiri — yang
              hilang cuma angka dan bilahnya. */}
          {tanpaWaktu ? <PenandaLatihan /> : null}
        </div>
      </header>

      {/* Kotak bagian HANYA di soal PERTAMA tiap bagian (20 November 2026).
          Dulu tampil di atas SETIAP soal — di HP 360 px ia mendorong gambar
          soal ke bawah dan, karena isinya selalu sama, berhenti dibaca setelah
          soal kedua. Nomor dan nama bagian tetap ada di kepala halaman.

          Petunjuk menjawab bagian satu-huruf ikut pindah ke sini (sebelumnya
          satu kalimat di atas pilihan huruf pada setiap soal). Kalimatnya dari
          HRD (14 September / 12 November 2026); yang dibuang dari bentuk 12
          November hanya "Tekan pilihan yang sama untuk membatalkan, atau pilih
          huruf lain untuk mengganti" — cara kerjanya tetap sama (`pilih()`).
          Bagian dua huruf tetap TANPA kalimat menjawab (keputusan HRD). */}
      {index === 0 && (
        <p className="mb-3 rounded border border-brand-300 bg-brand-50 p-3 text-sm text-brand-800">
          <strong>
            Bagian {berjalan.nomor} · {berjalan.label}
          </strong>{' '}
          — {soalBagian.length} soal.{' '}
          {perluHuruf > 1 ? '' : 'Pilih satu jawaban sesuai huruf yang tergambar. '}
          {tanpaWaktu
            ? 'Waktunya tidak berjalan di latihan. Tekan "Lanjut" di bawah kalau bagian ini sudah selesai direkam.'
            : 'Begitu waktunya habis, bagian ini tertutup dan tidak bisa dibuka lagi.'}
        </p>
      )}

      <figure className="rounded-lg border border-zinc-200 bg-white p-3">
        <div
          className="flex items-center"
          style={{
            minHeight:
              tinggiGambar?.bagian === berjalan.nomor ? `${tinggiGambar.tinggi}px` : undefined,
          }}
        >
          {/* A1: diulang 2× lalu "Muat ulang gambar"; huruf dikunci sampai tampil. */}
          <GambarSoalCfit
            key={item.id}
            pasang={pasangGambar}
            src={gambarUrl(item.itemNumber)}
            alt={`Soal ${item.nomorDiBagian} bagian ${item.bagian}`}
            onClick={() => setPerbesar(true)}
            onSiap={() => tandaiGambarSiap(item.id)}
            onGagal={() => laporGambarGagal(item.itemNumber)}
            className="mx-auto max-h-[420px] w-full cursor-zoom-in object-contain"
          />
        </div>
        <div className="mt-2 text-center">
          <button
            type="button"
            onClick={() => setPerbesar(true)}
            className="rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            🔍 Perbesar gambar
          </button>
        </div>
        {/* Keterangan di bawah gambar DIBUANG (14 September 2026, keputusan HRD):
            bidang gambar hanya menampilkan gambarnya. */}
      </figure>

      {/* Petunjuk menjawab (14 September 2026, keputusan HRD — kalimatnya dari
          HRD). Hanya pada bagian SATU jawaban. Pada bagian yang meminta dua
          huruf, kalimat "Pilih 2 huruf…" DIBUANG atas permintaan HRD; yang
          menyampaikannya sekarang naskah petunjuk tes dan video instruksi
          bagiannya. Kalimatnya diganti 12 November 2026 (persetujuan HRD):
          "menghapusnya" keliru, huruf lain MENGGANTI jawaban (lihat `pilih()`). */}
      {/* Sejak 20 November 2026 kalimat itu tampil sekali, di kotak bagian di
          atas (soal pertama) — lihat catatan di sana. */}
      <div className="mt-4" />

      <TandaMemeriksaWaktu tampil={kunciWaktu} />
      {/* Huruf a–f SATU BARIS sama lebar (20 November 2026). Dulu `flex-wrap`
          dengan kotak 56 px: di HP 360 px enam huruf terbagi 5 + 1, dan huruf
          f menggantung sendirian di baris kedua. Kolomnya sebanyak pilihan,
          masing-masing paling lebar 56 px — di layar sempit menyusut rata. */}
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${item.opsi.length}, minmax(0, 3.5rem))` }}
      >
        {item.opsi.map((opsi) => {
          const aktif = dipilihIni.includes(opsi);
          return (
            <button
              key={opsi}
              type="button"
              onClick={() => pilih(opsi)}
              disabled={kunciWaktu || !gambarSiap[item.id]}
              aria-pressed={aktif}
              className={`h-14 w-full rounded-lg border text-lg font-semibold transition disabled:opacity-40 ${
                aktif
                  ? 'border-brand-500 bg-brand-600 text-white ring-1 ring-brand-500'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50'
              }`}
            >
              {opsi.toLowerCase()}
            </button>
          );
        })}
      </div>

      {/* Keterangan "Tekan pilihan yang sama… sebaiknya tetap dijawab" DIBUANG
          (14 September 2026, keputusan HRD). */}

      {/* Peringatan "Soal ini baru terisi 1 dari 2 huruf" DIBUANG (14 September
          2026, keputusan HRD). Aturannya tidak berubah: soal yang terisi separuh
          tetap dihitung salah. */}

      {notice && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      {/**
       * SATU baris tombol, dan hanya satu yang hijau (27 Oktober 2026,
       * permintaan HRD). Dulu "Lanjut ke bagian N" / "Kirim jawaban" berdiri
       * di kotaknya sendiri di bawah Sebelumnya/Berikutnya pada SETIAP soal,
       * jadi kandidat melihat tiga tombol sekaligus dan tidak tahu mana yang
       * harus ditekan. Sekarang tombol itu MENGGANTIKAN Berikutnya di soal
       * terakhir bagian — satu-satunya tempat Berikutnya memang tidak ke
       * mana-mana.
       *
       * Akibat yang diterima: yang ingin pindah bagian lebih awal membuka soal
       * terakhir bagian dulu (lewat Berikutnya atau deret nomor), sekalian
       * melewati soal yang belum dilihatnya.
       *
       * Penegasan dua langkah TIDAK berubah, hanya tempatnya: ia menggantikan
       * baris tombol ini selagi terbuka. Simulasi rekam video tetap tanpa
       * penegasan (tombolnya "Selesai latihan" / "Lanjut ke bagian N", seperti
       * sebelumnya) — bagian di sana memang ditutup HRD sendiri saat merekam.
       */}
      {tanyaLanjut && !tanpaWaktu ? (
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-900">
            {bagianSesudahIni !== null
              ? `Tutup bagian ${berjalan.nomor} dan lanjut ke bagian ${bagianSesudahIni}?`
              : 'Kirim seluruh jawaban dan akhiri tes ini sekarang?'}
          </p>
          <p className="mt-1 text-xs text-amber-900">
            Sisa waktu bagian ini <strong>hangus</strong>, dan{' '}
            {bagianSesudahIni !== null ? (
              <>
                bagian {berjalan.nomor} <strong>tidak bisa dibuka lagi</strong>.{' '}
                {belumLengkap > 0
                  ? `Masih ada ${belumLengkap} soal yang jawabannya belum lengkap.`
                  : ''}
              </>
            ) : (
              <>
                jawaban <strong>tidak bisa diubah lagi</strong>
                {belumLengkap > 0
                  ? `. Masih ada ${belumLengkap} soal yang jawabannya belum lengkap.`
                  : '.'}
              </>
            )}
          </p>
          {rincianBelumLengkap}
          {/* Di HP kedua tombol bertumpuk selebar penuh, tombol hijau di atas
              (20 November 2026): sebaris, "Batal, saya periksa lagi" dan
              "Ya, kirim jawaban" saling mendorong sampai terlipat. */}
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setTanyaLanjut(false)}
              disabled={memulai || mengirim}
              className={kelasTombol('sekunder', 'sedang', 'w-full disabled:opacity-50 sm:w-auto')}
            >
              Batal, saya periksa lagi
            </button>
            {bagianSesudahIni !== null ? (
              <button
                type="button"
                onClick={() => {
                  setTanyaLanjut(false);
                  // Menutup saja — kandidat dibawa ke layar video bagian
                  // berikutnya, bukan langsung ke soalnya.
                  void tutupBagian(nomorBerjalan);
                }}
                disabled={memulai}
                className={kelasTombol('utama', 'sedang', 'w-full disabled:opacity-50 sm:w-auto')}
              >
                {memulai ? 'Menyiapkan…' : `Ya, lanjut ke bagian ${bagianSesudahIni}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void kirimLebihAwal()}
                disabled={mengirim}
                className={kelasTombol('utama', 'sedang', 'w-full disabled:opacity-50 sm:w-auto')}
              >
                {mengirim ? 'Mengirim…' : 'Ya, kirim jawaban'}
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Dua tombol SAMA LEBAR di HP (20 November 2026). "Lanjut ke bagian
           N" / "Kirim jawaban" tetap menggantikan Berikutnya di soal terakhir
           bagian, dan kalimat "tidak wajib" jadi satu baris utuh di bawahnya
           — dulu terjepit rata kanan di samping tombolnya. */
        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            className={kelasTombol('sekunder', 'sedang', 'w-full disabled:opacity-40')}
          >
            Sebelumnya
          </button>
          {index < soalBagian.length - 1 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => Math.min(soalBagian.length - 1, i + 1))}
              className={kelasTombol('utama', 'sedang', 'w-full')}
            >
              Berikutnya
            </button>
          ) : tanpaWaktu ? (
            /**
             * SIMULASI: satu-satunya jalan berpindah bagian. Waktunya tidak
             * berjalan, jadi tanpa tombol ini HRD terjebak di bagian pertama
             * dan tiga video instruksi sisanya tidak bisa direkam.
             */
            <button
              type="button"
              onClick={lanjutSimulasi}
              disabled={memulai}
              className={kelasTombol('utama', 'sedang', 'w-full disabled:opacity-50')}
            >
              {memulai
                ? 'Menyiapkan…'
                : bagianSesudahIni === null
                  ? 'Selesai latihan'
                  : `Lanjut ke bagian ${bagianSesudahIni}`}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTanyaLanjut(true)}
              disabled={memulai || mengirim}
              className={kelasTombol('utama', 'sedang', 'w-full disabled:opacity-50')}
            >
              {bagianSesudahIni !== null ? `Lanjut ke bagian ${bagianSesudahIni}` : 'Kirim jawaban'}
            </button>
          )}
          {index === soalBagian.length - 1 &&
            (tanpaWaktu ? (
              <p className="col-span-2 text-xs text-amber-900">
                {bagianSesudahIni === null
                  ? 'Ini bagian terakhir. Menekan tombol ini mengakhiri latihan.'
                  : `Bagian ${berjalan.nomor} akan ditutup dan tidak bisa dibuka lagi — sama seperti yang dialami kandidat saat waktunya habis.`}
              </p>
            ) : (
              <p className="col-span-2 text-meta text-tinta-redup">
                {bagianSesudahIni !== null
                  ? 'Tidak wajib — bagian berpindah sendiri saat waktunya habis.'
                  : 'Tidak wajib — jawaban terkirim sendiri saat waktunya habis.'}
              </p>
            ))}
        </div>
      )}

      {/* Navigasi HANYA soal bagian yang sedang berjalan. Bagian yang sudah lewat
          tidak digambar sama sekali — tombol mati akan ditekan berulang kali dan
          membuat kandidat mengira aplikasinya macet. Dilipat sejak 20 November
          2026 (`DeretNomor`), sama dengan tes lain. */}
      <DeretNomor
        label={`Soal bagian ${berjalan.nomor}`}
        daftar={soalBagian.map((s, i) => {
          const banyak = (answers[s.id] ?? []).length;
          const sudah = banyak >= perluHuruf;
          /**
           * Tiga warna, bukan dua. Pada bagian yang meminta dua huruf, soal yang
           * baru terisi satu bukan "sudah dijawab" — ia akan dihitung salah, dan
           * warnanya yang sama dengan yang lengkap membuatnya tidak pernah
           * ketemu lagi.
           */
          const separuhIni = banyak > 0 && !sudah;
          return {
            kunci: s.id,
            nomor: s.nomorDiBagian,
            aktif: i === index,
            keadaan: sudah ? 'sudah' : separuhIni ? 'separuh' : 'belum',
            ket: sudah
              ? 'sudah dijawab'
              : separuhIni
                ? `baru ${banyak} dari ${perluHuruf} huruf`
                : 'belum dijawab',
            pilih: () => setIndex(i),
          };
        })}
      />

      {/* Baris "Urutan bagian: …" DIBUANG (14 September 2026, keputusan HRD). */}

      {perbesar && (
        <GambarDiperbesar
          src={gambarUrl(item.itemNumber)}
          alt={`Soal ${item.nomorDiBagian} bagian ${item.bagian}`}
          onTutup={() => setPerbesar(false)}
          onSiap={() => tandaiGambarSiap(item.id)}
          onGagal={() => laporGambarGagal(item.itemNumber)}
        />
      )}
    </main>
  );
}

/**
 * Layar instruksi satu bagian: video (kalau ada), keterangan, lalu tombol Mulai.
 *
 * Waktu bagian TIDAK berjalan di layar ini, dan itu dikatakan terang-terangan.
 * Kandidat yang tidak diberi tahu akan menonton videonya dengan tergesa-gesa
 * karena mengira waktunya sedang habis — dan tergesa di layar instruksi adalah
 * hal yang paling tidak perlu terjadi pada tes ini.
 */
function LayarInstruksi({
  testName,
  instructions,
  bagian,
  urutan,
  jumlahBagian,
  baruSelesai,
  video,
  notice,
  sedang,
  onMulai,
}: {
  testName: string;
  /** Petunjuk umum seluruh tes; hanya ditampilkan sebelum bagian pertama. */
  instructions: string | null;
  bagian: BacaanBagianCfit;
  urutan: number;
  jumlahBagian: number;
  /** Nomor bagian yang baru saja habis, kalau ada. */
  baruSelesai: number | null;
  video: SumberVideo | null;
  notice: string | null;
  sedang: boolean;
  onMulai: () => void;
}) {
  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="mb-4 border-b border-zinc-200 pb-3">
        <p className="text-sm font-medium">{testName}</p>
        <p className="text-xs text-zinc-500">
          Bagian {urutan} dari {jumlahBagian}
        </p>
      </header>

      {/* Kabar "Bagian N sudah selesai" DIBUANG (14 September 2026, keputusan
          HRD): layar ini cukup judul bagian, videonya, dan tombol Mulai.
          `baruSelesai` tetap diterima supaya pemanggilnya tidak berubah. */}

      {instructions && (
        <InstruksiTampil
          teks={instructions}
          className="mb-4 rounded bg-white p-4 text-sm text-zinc-600 ring-1 ring-zinc-200"
        />
      )}

      <h1 className="text-xl font-semibold">
        Bagian {bagian.nomor} · {bagian.label}
      </h1>
      {/* LAMANYA BAGIAN TIDAK DISEBUT (4 September 2026, keputusan HRD):
          angka waktu hanya ada di layar pengerjaannya, sebagai hitungan mundur.
          Yang tetap dikatakan CARA waktunya berjalan — itu aturan main, dan
          tanpa itu kandidat tidak tahu bahwa bagian ini tertutup selamanya. */}
      <p className="mt-1 text-sm text-zinc-600">{bagian.jumlahSoal} soal</p>

      {video ? (
        <PemutarVideo video={video} className="mt-4" />
      ) : (
        <p className="mt-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Video instruksi bagian ini belum tersedia. Jawaban salah tidak mengurangi nilai.
        </p>
      )}

      <div className="mt-5 rounded-lg border border-brand-300 bg-brand-50 p-4 text-sm text-brand-900">
        <p className="font-semibold">Waktu belum berjalan.</p>
        <p className="mt-1">
          Tonton instruksinya sampai selesai. Selama Anda di layar ini, waktu belum berkurang.
          Hitungannya baru mulai setelah Anda menekan tombol di bawah.
        </p>
        <p className="mt-1">
          Setelah waktunya habis, bagian ini tertutup dan tidak bisa dibuka lagi.
        </p>
      </div>

      {notice && <p className="mt-3 rounded bg-amber-50 p-3 text-sm text-amber-800">{notice}</p>}

      <button
        type="button"
        onClick={onMulai}
        disabled={sedang}
        className="mt-5 w-full rounded bg-brand-600 px-6 py-3 text-base font-semibold text-white disabled:opacity-50 sm:w-auto"
      >
        {sedang ? 'Menyiapkan…' : `Mulai bagian ${bagian.nomor}`}
      </button>
    </main>
  );
}

function Pesan({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl p-6">
      <p className="rounded bg-white p-4 text-sm text-zinc-600 ring-1 ring-zinc-200">{children}</p>
    </main>
  );
}


/**
 * Daftar soal yang belum lengkap di penegasan Lanjut/Kirim. Tiap nomor bisa
 * ditekan untuk langsung membuka soalnya — menyebut nomor tanpa jalan ke sana
 * membuat kandidat mencocokkan kotak navigasi sambil dikejar waktu.
 */
function RincianBelumLengkap({
  separuh,
  kosong,
  perluHuruf,
  onPilih,
}: {
  separuh: { i: number; nomor: number }[];
  kosong: { i: number; nomor: number }[];
  perluHuruf: number;
  onPilih: (i: number) => void;
}) {
  const baris = (judul: string, daftar: { i: number; nomor: number }[]) =>
    daftar.length > 0 ? (
      <p className="mt-1 text-xs text-zinc-700">
        {judul}{' '}
        {daftar.map((x) => (
          <button
            key={x.i}
            type="button"
            onClick={() => onPilih(x.i)}
            className="m-0.5 inline-block rounded bg-amber-100 px-1.5 py-0.5 font-semibold tabular-nums text-amber-800 hover:bg-amber-200"
          >
            {x.nomor}
          </button>
        ))}
      </p>
    ) : null;

  return (
    <div className="mt-2 rounded bg-amber-50 p-2">
      {baris(`Baru terisi 1 dari ${perluHuruf} huruf: soal`, separuh)}
      {baris('Belum dijawab: soal', kosong)}
    </div>
  );
}

/**
 * Gambar soal dibuka memenuhi layar, dengan pilihan ukuran.
 *
 * Gambarnya SAMA dengan yang di halaman (alamat yang sama, lewat route yang
 * memeriksa token) — bukan salinan beresolusi lain. Ukurannya relatif terhadap
 * lebar layar; lebih dari 100% berarti digulir ke samping. Di ponsel bawaannya
 * 200%, karena selebar layar pun soal bagian 2 masih terlalu pendek.
 */
function GambarDiperbesar({
  src,
  alt,
  onTutup,
  onSiap,
  onGagal,
}: {
  src: string;
  alt: string;
  onTutup: () => void;
  onSiap: () => void;
  onGagal: () => void;
}) {
  const [skala, setSkala] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 200 : 100,
  );

  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTutup();
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [onTutup]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Gambar soal diperbesar"
      className="fixed inset-0 z-50 flex flex-col bg-zinc-900/90"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3 py-2">
        <div className="flex gap-1">
          {[100, 150, 200, 300].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setSkala(n)}
              aria-pressed={skala === n}
              className={`rounded px-2.5 py-1 text-xs font-semibold ${
                skala === n ? 'bg-brand-600 text-white' : 'bg-zinc-100 text-zinc-700'
              }`}
            >
              {n}%
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onTutup}
          className="rounded bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white"
        >
          Tutup ✕
        </button>
      </div>
      <div className="flex-1 overflow-auto p-3">
        {/* A1: ulang & "Muat ulang gambar" yang sama dengan gambar di halaman. */}
        <GambarSoalCfit
          src={src}
          alt={alt}
          style={{ width: `${skala}%`, maxWidth: 'none' }}
          onSiap={onSiap}
          onGagal={onGagal}
          className="mx-auto block rounded bg-white"
        />
      </div>
    </div>
  );
}
