// Pecahan dari LamaranList.tsx (30 November 2026): seluruh state & fungsi komponen Progress
// rekrutmen, dipindah apa adanya. LamaranList memanggilnya sekali di tempat yang sama, jadi
// urutan hook tidak berubah.
//
// Nilai dikembalikan sebagai TUPLE, bukan objek: nama properti objek ikut tertulis di JS hasil
// build (minifier tidak memendekkannya) dan menambah ±2,7 kB pada halaman ini; tuple tidak.
// Tiap bagian layar mengambil nilainya lewat posisi, dan TypeScript memeriksa tipe tiap posisi.
// MENAMBAH nilai baru: taruh di EKOR tuple, lalu ambil di bagian yang memakainya (posisi yang
// dilewati ditulis `/* nama */,`). Jangan menyisipkan di tengah — posisi sesudahnya bergeser.
import Link from 'next/link';
import { PESAN_GAGAL_TINDAKAN, PESAN_KONEKSI_PUTUS, PESAN_SERVER_SIBUK } from '@/lib/galat-klien';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SasaranJadwal } from '../_ui/JendelaJadwal';
import type { HasilSesi } from '../_ui/TinjauHasilTes';
import type { PenerimaSurat } from '../_ui/KonfirmasiKirim';
import type { KandidatPemetaan } from '../_ui/PemilihLowonganKandidat';
import { perluCekNama } from '@/lib/cek-nama';
import { PeringatanCekNama } from '../_ui/PeringatanCekNama';
import { type Antrean, type ButirAntrean } from '../_ui/JendelaKirim';
import { bacaCatatanKirim, type CatatanKirim } from '../_ui/catatan-kirim';
import { adaKirimanTersimpan, akhiriLacak, bacaKiriman, harusBerhentiLacak, majukanLacak, mulaiLacak } from '../_ui/kiriman-berjalan';
import { mundurLewatTolakTawaran } from '@/lib/interview-aksi';
import { bolehBatalMundur, type BolehKeputusan, type PilihanTidakLolos } from '@/lib/tidak-lolos';
import type { ButirAntreanTersimpan } from '@/lib/kiriman';
import { ALASAN_TERGANTIKAN, tabAntrean } from '@/lib/antrean-tab';
import { bedakanNamaKembar } from '@/lib/hasil-user';
import type { BarisJawaban } from '@/lib/screening-tampil';
import { TAB_BERCHIP, tujuanSetelahLolosCv, type KeadaanBaris, type TabLamaran } from '@/lib/tahap';
import type { SasaranPerpanjang } from '../_ui/JendelaPerpanjang';
import { type LencanaPsikotes } from '@/lib/lencana-tes';
import { tabLamaranLabel } from '@/lib/labels';
import { bolehTambahTesTeknis, tesTeknisLamaMenungguKeputusan } from '@/lib/alur-gabung';
import { sebutanLowongan, sebutanPosisi } from '@/lib/lowongan';
import { lowonganDitutup } from '@/lib/lowongan-pilihan';
import { tulisGagalKirim } from '@/lib/template-kiriman';
import { useSiap } from '@/app/_ui/useSiap';
import type { NomorSama } from '@/lib/nomor-sama';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { useBatasWaktu } from '../_ui/BatasWaktuKonteks';
import { type ButirTindakan, TABS, TINDAKAN_TAB, type Tindakan, gabungTujuan, kataPindah, kirimLinkBaru, labelPindah, namaTujuan, prescreeningLewatWa, tujuanLanjut, tujuanLolosTes } from './aturan-baris';
import type { HasilKirim, LamaranItem, LowonganPilihan } from './tipe-lamaran';
import { pemuatJendela } from './jendela-dinamis';
import { samakan, tanggalJamWib, ukuran, usulanPosisi } from './bantu-baris';
import { TanyaBaris, TanyaBilah } from '../_ui/PenegasanTingkat';
import { tanggalPendekWib } from './SelStatus';
import { kalimatDilewatiBilah } from '@/lib/penegasan';

export type PropsLamaranList = {
  /** Pengguna ini admin — Ubah tes (aksi `SESUAIKAN_TES`) khusus admin (9i C7). */
  adminSaya?: boolean;
  /** Jam server saat halaman disusun (BUG-030) — dasar "diam N hari" & "dibuka hari ini". */
  sekarangMs: number;
  items: LamaranItem[];
  /**
   * Nama lowongan yang masih dibuka, untuk usulan pada kotak posisi.
   *
   * Ini bagian yang membereskan "AI Specialist" versus "Ai specialist":
   * ketikannya tetap bebas — lowongan baru memang muncul kapan saja — tapi
   * dengan usulan di depan mata, orang cenderung memilih daripada mengetik
   * ulang. Sisanya diselesaikan pencocokan di server, yang mengabaikan
   * besar-kecil huruf dan spasi berlebih.
   */
  posisiTersedia: string[];
  /**
   * Seluruh lowongan beserta naskah, form, dan paket tesnya.
   *
   * Sampai ke layar utuh, bukan dibaca per permintaan, supaya jendela
   * "Tandai lolos CV" bisa menampilkan akibat pilihannya **sebelum**
   * tombolnya ditekan. Menetapkan lowongan yang salah tidak memunculkan
   * error — yang terjadi adalah orangnya menerima form yang bukan untuk
   * posisinya, dan itu baru ketahuan kalau ada yang membandingkan.
   */
  lowongan: LowonganPilihan[];
  /**
   * Apakah surat penolakan sedang menyala.
   *
   * Wajib sampai ke layar ini: menandai "tidak lolos" berubah dari tindakan
   * internal jadi tindakan yang mengirim surat ke orang, dan surat tidak bisa
   * ditarik kembali. HRD harus tahu mana yang sedang berlaku SEBELUM menekan,
   * bukan sesudah.
   */
  penolakanMenyala: boolean;
  /**
   * Jumlah seluruh lamaran di database.
   *
   * Dipakai PEMERIKSAAN DIRI, bukan lagi untuk mengumumkan batas — batasnya
   * sudah tidak ada. Jumlah seluruh angka tab wajib sama dengan angka ini;
   * kalau meleset, ada lamaran yang tidak terhitung di tab mana pun.
   */
  totalLamaran: number;

  /**
   * Angka tiap tab, dan berapa di tiap tab yang menunggu HRD.
   *
   * KEDUANYA dari server, dan layar tidak menghitung apa pun sendiri lagi
   * (11 September 2026). Sejak barisnya diambil per halaman, yang ada di
   * browser cuma satu halaman satu tab — menghitung dari situ berarti seluruh
   * angka berhenti di 20, dan titik hijau padam untuk pekerjaan yang sebenarnya
   * masih menumpuk di halaman berikutnya.
   *
   * Dihitung  dari kolom ringkas SELURUH lamaran, lewat
   *  yang sama dengan yang menggambar tiap baris. Angkanya
   * tidak bisa lagi kurang karena ada batas yang kena — tidak ada lagi batas
   * yang bisa kena.
   */
  jumlahTab: Record<TabLamaran, number>;
  perluTinjauTab: Record<TabLamaran, number>;

  /**
   * Tab yang sedang dibuka — dari ALAMAT, bukan state browser.
   *
   * Pindahnya (11 September 2026) yang membuat pengambilan per halaman mungkin
   * sama sekali: selama tab cuma diketahui browser, server tidak punya cara tahu
   * baris mana yang perlu diambil, jadi ia terpaksa mengirim semuanya.
   *
   * Yang ditukar disebutkan ke HRD sebelum dikerjakan: berpindah tab jadi
   * berpindah halaman. Tabnya digambar sebagai TAUTAN supaya halaman tujuannya
   * disiapkan lebih dulu begitu tetikus mendekat.
   */
  tab: TabLamaran;
  /** Berapa baris per halaman, dari alamat. Jadi bawaan pemilih 20/50/100. */
  ukuranHalaman: 20 | 50 | 100;
  /** Halaman keberapa yang sedang dibuka, mulai dari 1. */
  halaman: number;
  /** Urutan baris kotak masuk yang sedang berlaku. */
  urutKotak: 'baru' | 'lama';
  /**
   * Saringan posisi yang sedang berlaku, dari alamat `?posisi=` — id lowongan,
   * `POSISI_BELUM_DIPETAKAN`, atau null (semua posisi). Sudah diperiksa server;
   * angka tab dan isi halaman yang diterima layar ini SUDAH tersaring.
   */
  posisiDipilih: string | null;
  /** Pencarian yang BERLAKU (F1) — dirapikan server; null = tidak mencari. */
  cariDipilih: string | null;
  /**
   * Kandidat yang masih berjalan pada lowongan DITUTUP (M1) — angka butir
   * "Lowongan ditutup (N kandidat)" di ujung saringan posisi. Nol = butirnya
   * tidak ditampilkan (kecuali sedang dipilih).
   */
  berjalanDitutup: number;
  /** Kapan akun ini terakhir membuka CV-nya (ISO), per id lamaran di halaman ini. */
  dibukaTerakhir: Record<string, string>;
  /** Urutan menurut CV dibuka yang sedang berlaku — hanya tab Lolos CV; null = bawaan. */
  urutDibuka: 'baru' | 'lama' | null;
  /**
   * Angka tiap keadaan di tab ini — untuk chip saringan Lolos CV & Psikotes
   * (20 Oktober 2026). Dihitung server dari baris yang sama dengan angka tab.
   * Null di tab yang tidak punya chip.
   */
  perKeadaan: Record<KeadaanBaris, number> | null;
  /** Chip keadaan yang sedang dipilih, dari alamat `?keadaan=`. */
  keadaanDipilih: KeadaanBaris | null;
  /** Tab "Psikotes & Tes teknis": angka per lencana (server) & chip lencana terpilih (`?lencana=`). */
  perLencana?: Record<LencanaPsikotes, number> | null;
  lencanaDipilih?: LencanaPsikotes | null;
  /** Angka per alasan tidak lolos (26 Oktober 2026) — tab Tidak lolos saja, dari server. */
  perAlasan: Record<string, number> | null;
  /** Saringan alasan yang sedang dipilih, dari alamat `?alasan=`. */
  alasanDipilih: string | null;
  /**
   * Sesi tes yang tidak punya lamaran sama sekali — dibuat langsung dari halaman
   * Kandidat. Orang-orang itu tidak muncul di halaman ini, dan itu harus
   * dikatakan, bukan dibiarkan sebagai angka yang kurang.
   */
  sesiTanpaLamaran: number;
  /** Lamaran GANDA yang cocok dengan pencarian (27 Nov 2026) — tidak punya tab, disebut di atas tabel. */
  gandaCocok: { id: string; nama: string; receivedAt: string; posisi: string | null; utama: { id: string; receivedAt: string } | null }[];
  /** Lamaran yang disorot sesudah lompatan `?ke=` (13 November 2026). */
  sorot: string | null;
  /** Angka chip "Perlu dicek" (putaran 4) — null di tab yang tidak punya chipnya. */
  perluDicekJumlah?: number | null;
  /** Chip "Perlu dicek" sedang dipilih (`?dicek=perlu`). */
  dicekDipilih?: boolean;
  /**
   * `hasil` = buka Tinjau hasil baris yang disorot (tab Interview: langsung ke
   * penilaian) — tombol "Tinjau hasil" di halaman Jadwal interview (putaran 3).
   */
  bukaSorot?: 'hasil' | null;
  /** Tab asal lompatan — tautan "kembali". */
  dariTab: TabLamaran | null;
};

export function useLamaranList(props: PropsLamaranList) {
  const {
  items,
  sekarangMs,
  posisiTersedia,
  lowongan,
  penolakanMenyala,
  totalLamaran,
  jumlahTab,
  perluTinjauTab,
  tab,
  ukuranHalaman,
  halaman,
  urutKotak,
  posisiDipilih,
  cariDipilih,
  berjalanDitutup,
  sesiTanpaLamaran,
  gandaCocok,
  dibukaTerakhir,
  urutDibuka,
  perKeadaan,
  keadaanDipilih,
  perLencana = null,
  lencanaDipilih = null,
  perAlasan,
  alasanDipilih,
  adminSaya = false,
  sorot,
  perluDicekJumlah = null,
  dicekDipilih = false,
  bukaSorot = null,
  dariTab,
} = props;
  const router = useRouter();

  // Optimasi #5: potongan JS jendela dimuat di LATAR saat peramban menganggur sesudah halaman
  // tampil, supaya pembukaan pertama tetap seketika. Gagal memuat diabaikan — jendelanya
  // tetap dimuat sendiri saat dibuka.
  useEffect(() => {
    const muat = () => {
      for (const f of Object.values(pemuatJendela)) void f().catch(() => {});
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(muat, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(muat, 1500);
    return () => window.clearTimeout(t);
  }, []);
  /**
   * Tombol baris & kotak centang mati sampai halaman siap (17 November 2026, uji
   * klik di HP lambat). Halaman ini paling lama hidupnya (±4–5 dtk di HP murah):
   * klik tombol sebelum itu hilang tanpa tanda, dan centang tampak tercentang
   * tanpa masuk `pilih`, jadi bilah tindakan massal tidak muncul.
   */
  const siap = useSiap();
  /**
   * "Sedang memuat" (tabel pakem 9j): pindah tab, halaman, atau saringan
   * memuat ulang halaman dari server. Selama itu tabel menampilkan BARIS
   * KERANGKA setinggi baris biasa — kerangka tidak bergeser, yang berubah
   * hanya isinya. Padam sendiri begitu data baru tiba.
   */
  const [memuat, setMemuat] = useState(false);
  useEffect(() => setMemuat(false), [items]);
  // Jaring pengaman: alamat yang sama ditulis beda urutan tidak memuat apa pun.
  useEffect(() => {
    if (!memuat) return;
    const t = setTimeout(() => setMemuat(false), 15_000);
    return () => clearTimeout(t);
  }, [memuat]);
  const pindah = (alamat: string) => {
    if (typeof window !== 'undefined' && alamat === window.location.pathname + window.location.search) return;
    setMemuat(true);
    router.push(alamat);
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /**
   * Pita kabar (mis. "1 jadwal tersimpan…") MENEMPEL pada tab tempat ia muncul
   * (backlog 2 Desember 2026). Berpindah tab tidak memasang ulang komponen ini,
   * jadi tanpa itu pita dari tab Interview ikut terpampang di tab lain. Kembali
   * ke tabnya = pita muncul lagi, sampai kabar berikutnya menggantikannya.
   */
  const [pita, setPita] = useState<{ teks: string; tab: TabLamaran } | null>(null);
  const tabSekarang = useRef(tab);
  tabSekarang.current = tab;
  const setNotice = useCallback(
    (teks: string | null) => setPita(teks ? { teks, tab: tabSekarang.current } : null),
    [],
  );
  const notice = pita && pita.tab === tab ? pita.teks : null;

  /**
   * Lompatan ke lamaran lain dari email yang sama (13 November 2026).
   *
   * `?ke=` dibaca SERVER — ia mencari tab & halamannya lalu mengalihkan ke
   * alamat biasa dengan `sorot`. Di sini barisnya cuma digulir ke tengah dan
   * disorot beberapa detik, sekali per lompatan.
   */
  const alamatKe = (id: string, dari: TabLamaran) =>
    `/hrd/lamaran?ke=${encodeURIComponent(id)}&dari=${encodeURIComponent(dari)}`;
  const [sorotAktif, setSorotAktif] = useState<string | null>(null);
  const sudahDisorot = useRef<string | null>(null);
  useEffect(() => {
    if (!sorot || sudahDisorot.current === sorot) return;
    sudahDisorot.current = sorot;
    /**
     * Barisnya DICARI ULANG sampai ±2 detik (uji Preview 9, 4 Desember 2026): di build
     * produksi tabel bisa belum tergambar saat efek ini pertama jalan, dan dulu satu
     * kali gagal langsung berarti kabar "tidak ada di halaman ini" tanpa gulir.
     */
    let jam: ReturnType<typeof setTimeout> | null = null;
    let ketemu = false;
    const cari = (sisa: number) => {
      // Di ponsel tabelnya tersembunyi (display:none, tanpa kotak) dan yang tampil
      // daftar kartu — gulir ke yang benar-benar terlihat (10 Desember 2026).
      const el = [`lamaran-${sorot}`, `lamaran-kartu-${sorot}`]
        .map((id) => document.getElementById(id))
        .find((x) => x && x.getClientRects().length > 0);
      if (el) {
        setSorotAktif(sorot);
        el.scrollIntoView({ block: 'center' });
        // "Tinjau hasil" dari Jadwal interview: jendela yang sama dengan tombol barisnya.
        const it = bukaSorot === 'hasil' ? items.find((i) => i.id === sorot) : null;
        if (it?.testSessionId) void bukaHasil(it.testSessionId, it.tab, it.tab === 'INTERVIEW');
        ketemu = true;
        // Tidak dibatalkan cleanup: sorotan tetap padam sesudah 6 detik walau daftar disegarkan.
        setTimeout(() => setSorotAktif(null), 6000);
        return;
      }
      if (sisa > 0) {
        jam = setTimeout(() => cari(sisa - 1), 100);
        return;
      }
      setNotice(
        'Lamaran yang dituju tidak ada di halaman ini — mungkin baru saja pindah tahap. Muat ulang, atau cari namanya di tab lain.',
      );
    };
    cari(20);
    return () => {
      if (jam) clearTimeout(jam);
      // Daftar berubah sebelum barisnya ketemu: efek berikutnya mencari lagi.
      if (!ketemu) sudahDisorot.current = null;
    };
  }, [sorot, items]);
  /** Ringkasan "dilewati" aksi massal — kotak AMBER, bukan merah (keputusan HRD 30 Oktober 2026, §8.2). */
  const [dilewati, setDilewati] = useState<string | null>(null);
  /**
   * Penegasan sebelum surat berangkat ke kandidat (8 September 2026, keputusan
   * HRD). SATU state untuk seluruh tombol di halaman ini, bukan satu per
   * tombol: yang ditulis ulang tiap tombol suatu hari ada satu yang tertinggal,
   * dan yang tertinggal itu mengirim surat tanpa bertanya.
   *
   * Isinya termasuk `jalankan` — tindakan yang ditunda sampai HRD menekan "Ya".
   */
  /** K4: penegasan "Tandai tidak hadir" (menyebut nama — menu ⋯ berdempetan antar baris). */
  const [tanyaTidakHadir, setTanyaTidakHadir] = useState<{ id: string; sid: string; nama: string } | null>(null);
  const [tanyaKirim, setTanyaKirim] = useState<{
    judul: string;
    jenisSurat: string;
    penerima: PenerimaSurat[];
    catatan?: React.ReactNode;
    labelLanjut?: string;
    jalankan: () => void;
  } | null>(null);

  /**
   * Satu lamaran jadi satu baris penerima di jendela penegasan.
   *
   * Alamat yang dipakai `applicantEmail` — yang sama dengan yang tampil di
   * tabel. Kalau namanya belum tercatat, alamatnya yang dipakai sebagai nama:
   * baris tanpa keterangan apa pun tidak bisa diperiksa siapa pun.
   */
  const penerimaDari = (it: LamaranItem): PenerimaSurat => ({
    nama: it.applicantName ?? it.applicantEmail,
    email: it.emailTujuan,
  });
  // `tab` sekarang PROP, dibaca server dari alamat halaman (?tab=…) — bukan
  // lagi state di sini. Lihat catatan pada propnya.
  //
  // Tautan dari corong di halaman Kandidat tetap bekerja seperti dulu: ia
  // memang sudah mengantar lewat `?tab=`, dan sekarang alamat itu yang jadi
  // satu-satunya sumbernya alih-alih cuma nilai pembuka.
  /** Baris yang tercentang untuk tindakan massal. Dikosongkan tiap ganti tab. */
  const [pilih, setPilih] = useState<string[]>([]);
  const [massalBusy, setMassalBusy] = useState<{ selesai: number; total: number } | null>(null);

  // Sejak 12 November 2026 kemajuan tindakan massal ada di notifikasi
  // (`mulaiLacak`), dan muat ulang ditanyakan di sana. Pindah halaman di dalam
  // aplikasi tidak menghentikannya, jadi tidak ditahan lagi.
  /**
   * Menu tindakan yang sedang terbuka, beserta letak tombolnya di layar.
   *
   * Letaknya ikut disimpan karena menunya digambar `position: fixed` di luar
   * tabel. Pembungkus tabel bergulir mendatar, dan wadah yang bergulir memotong
   * apa pun yang keluar dari batasnya — menu yang digambar di dalam sel akan
   * terpotong begitu isinya lebih tinggi daripada barisnya.
   */
  /**
   * Berapa baris yang ditampilkan per tab (permintaan HRD, 11 September 2026).
   *
   * **Bawaannya 20**, dan itu bukan angka asal: tabel yang membuka dengan dua
   * ratus baris membuat halaman ini berat dibuka setiap pagi, sementara yang
   * dikerjakan orang hampir selalu beberapa baris teratas.
   *
   * Pilihannya ukuran SATU MUATAN, bukan batas keras — tombol "Tampilkan lebih
   * banyak" menambah satu muatan lagi. Tanpa itu, tab "Belum screening" yang
   * isinya 198 baris tidak akan pernah bisa dibaca sampai habis walau 100
   * dipilih, dan yang tertinggal tidak kelihatan dari mana pun. Itu persis
   * kekeliruan yang baru saja dibetulkan pada `BATAS_BARU`.
   */
  const [barisMaks, setBarisMaks] = useState<20 | 50 | 100>(ukuranHalaman);
  /** `bawah`: menu dibuka KE ATAS (putaran 7) — jarak dari tepi bawah layar. */
  const [menuFor, setMenuFor] = useState<{ id: string; x: number; y: number; bawah?: number } | null>(null);
  /** Menu yang sedang tergambar & tombol yang membukanya — lihat `tutup()`. */
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pemicuRef = useRef<HTMLButtonElement | null>(null);

  /**
   * Menempelkan menu ⋯ ke tombol yang membukanya (putaran 3, 20 November 2026).
   *
   * Dulu letaknya ditebak SEKALI saat klik: "buka ke atas kalau sisa layar di
   * bawah < 280px", tanpa tahu tinggi menunya. Menu tiga kelompok setinggi
   * ±400px yang dibuka ke atas dari baris ke-4 merentang sampai baris pertama —
   * tepi atasnya (yang dibaca mata) jatuh di baris lain, dan terbaca sebagai
   * menu orang lain. Ditambah T057: klik ⋯ bisa menggulir tabel (peramban
   * membawa tombol ke dalam pandangan), sementara menunya tetap di koordinat
   * sebelum gulir.
   *
   * Sekarang diukur SESUDAH menunya tergambar: tinggi menu sebenarnya + letak
   * tombol saat itu. Ke bawah kalau muat; ke atas hanya kalau di bawah tidak
   * muat DAN di atas lebih lega. Ditulis langsung ke `style` elemennya (bukan
   * state) — React tidak menyentuh kunci gaya yang tidak pernah ia tulis.
   */
  const tempelMenu = useCallback(() => {
    const m = menuRef.current;
    const p = pemicuRef.current;
    if (!m || !p) return;
    const r = p.getBoundingClientRect();
    const tinggi = m.scrollHeight;
    const ruangBawah = window.innerHeight - r.bottom - 12;
    const ruangAtas = r.top - 12;
    const keAtas = tinggi > ruangBawah && ruangAtas > ruangBawah;
    m.style.left = `${Math.max(8, Math.min(r.right - 264, window.innerWidth - 272))}px`;
    if (keAtas) {
      m.style.top = '';
      m.style.bottom = `${window.innerHeight - r.top + 4}px`;
      m.style.maxHeight = `${Math.max(120, ruangAtas)}px`;
    } else {
      m.style.bottom = '';
      m.style.top = `${r.bottom + 4}px`;
      m.style.maxHeight = `${Math.max(120, ruangBawah)}px`;
    }
  }, []);
  useLayoutEffect(() => {
    if (menuFor) tempelMenu();
  }, [menuFor, tempelMenu]);

  /**
   * Menu ditutup saat menekan di luar, menekan Esc, atau menggulir.
   *
   * Menggulir ikut menutup karena letaknya dicatat SEKALI saat dibuka: kalau
   * halamannya digulir sementara menunya terbuka, menu itu tinggal menggantung
   * di tempat lamanya, jauh dari baris yang dimaksudnya — dan yang menekannya
   * mengira sedang menindak orang yang salah.
   */
  useEffect(() => {
    if (!menuFor) return;

    /**
     * Penekanan DI DALAM menu tidak boleh menutupnya.
     *
     * Diperiksa lewat `contains`, bukan `stopPropagation` di komponennya.
     * Sebabnya bukan selera — ini bug yang sempat terjadi (29 Agustus 2026) dan
     * membuat SELURUH tombol di menu tidak bekerja sama sekali:
     *
     * Penutup ini dipasang di `window` pada fase CAPTURE, sedangkan React
     * memasang penanganannya di akar dokumen. Jadi penutup ini selalu berjalan
     * LEBIH DULU daripada `onMouseDown` mana pun di dalam menu —
     * `stopPropagation` di sana tidak akan pernah sempat menahannya. Menunya
     * lenyap saat tombolnya baru ditekan, tombolnya hilang dari halaman, dan
     * peristiwa `click`-nya tidak pernah sampai ke mana-mana.
     *
     * Tombol pembuka menu ikut dikecualikan supaya penekanan keduanya kembali
     * menutup menu, bukan menutup lalu membukanya lagi seketika.
     */
    const tutup = (e?: Event) => {
      const t = e?.target;
      if (t instanceof Node && (menuRef.current?.contains(t) || pemicuRef.current?.contains(t))) {
        return;
      }
      setMenuFor(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuFor(null);
    };
    /**
     * T057: klik ⋯ bisa ikut menggulir tabel (peramban membawa tombol yang
     * ditekan ke dalam pandangan). Gulir dalam 300 ms pertama sesudah menu
     * terbuka adalah akibat klik itu sendiri, bukan HRD yang menggulir — tidak
     * menutup menu.
     */
    const dibukaPada = Date.now();
    const gulir = (e: Event) => {
      // Gulir akibat klik ⋯ sendiri: menunya ikut dipindah ke letak tombol yang
      // baru, bukan dibiarkan di koordinat lama (sebab bug menu "lepas" baris).
      if (Date.now() - dibukaPada < 300) {
        tempelMenu();
        return;
      }
      tutup(e);
    };

    window.addEventListener('mousedown', tutup, true);
    window.addEventListener('keydown', esc);
    window.addEventListener('scroll', gulir, true);
    window.addEventListener('resize', tutup);
    return () => {
      window.removeEventListener('mousedown', tutup, true);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', gulir, true);
      window.removeEventListener('resize', tutup);
    };
  }, [menuFor, tempelMenu]);
  const [tolakFor, setTolakFor] = useState<string | null>(null);
  /**
   * Jendela "Rincian lamaran": lamaran mana yang sedang dibuka.
   *
   * Hampir seluruh isinya sudah ikut termuat bersama daftarnya — subjek dan
   * keterangan penariknya ada di `LamaranItem`. Satu pengecualian: ISI EMAIL
   * dibaca saat jendelanya dibuka (Optimasi V10/S11, 24 Oktober 2026). Dulu
   * isi email setiap baris ikut terkirim ke browser bersama daftarnya, padahal
   * hanya baris yang dibuka yang membacanya.
   */
  const [rincianFor, setRincianFor] = useState<string | null>(null);
  /** Jendela "Tandai sebagai ganda" (R-03, 27 Nov 2026). */
  const [gandaFor, setGandaFor] = useState<LamaranItem | null>(null);
  /** Jendela "Masukkan ke daftar hitam" (putaran 4, admin) — dari menu ⋯ / Detail kandidat. */
  const [dhFor, setDhFor] = useState<{ lamaranId: string; nama: string } | null>(null);
  /** "Sudah dicek" yang sedang dikirim — tombolnya mati selama itu. */
  const [sedangDicek, setSedangDicek] = useState<string | null>(null);
  /** Calon utama yang terpilih lebih dulu (dari Riwayat lamaran di Detail kandidat). */
  const [gandaAwal, setGandaAwal] = useState<string | null>(null);
  /** Isi email jendela Rincian: null / id lain = sedang dimuat, 'GAGAL' = gagal dimuat. */
  const [isiEmail, setIsiEmail] = useState<{ id: string; isi: string | null | 'GAGAL' } | null>(null);
  useEffect(() => {
    if (!rincianFor) return;
    let batal = false;
    setIsiEmail(null);
    fetch(`/api/hrd/lamaran/${rincianFor}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { bodyText: string | null }) => {
        if (!batal) setIsiEmail({ id: rincianFor, isi: d.bodyText });
      })
      .catch(() => {
        if (!batal) setIsiEmail({ id: rincianFor, isi: 'GAGAL' });
      });
    return () => {
      batal = true;
    };
  }, [rincianFor]);
  /** Jendela Rincian sedang menampilkan formulir suntingnya, bukan bacaannya. */
  const [sunting, setSunting] = useState(false);
  /** Nomor WhatsApp dari formulir data diri yang diusulkan "Pakai nomor ini" (K-K). */
  const [teleponUsulan, setTeleponUsulan] = useState<string | null>(null);
  /** Nama dari formulir data diri yang diusulkan "Pakai nama dari formulir" (26 Oktober 2026). */
  const [namaUsulan, setNamaUsulan] = useState<string | null>(null);
  const [waFor, setWaFor] = useState<string | null>(null);
  // Angka pertama jendela-jendela kirim = Pengaturan → Batas waktu (3 Desember 2026).
  const batasWaktu = useBatasWaktu();
  const [waHari, setWaHari] = useState(batasWaktu.linkAplikasi);
  /**
   * Lewat mana tautan ujian dikirim (29 Agustus 2026).
   *
   * Bawaannya WhatsApp — itulah perilaku panel ini sejak awal, dan pemanggil
   * lama tidak boleh berubah artinya karena pilihannya baru ditambahkan.
   */
  const [waLewat, setWaLewat] = useState<'EMAIL' | 'WA'>('WA');
  /**
   * Hasil penerbitan tautan screening.
   *
   * Tautannya HANYA ada di sini. Di database cuma sidiknya, jadi begitu panel
   * ditutup tautan itu tidak bisa ditampilkan lagi — hanya diterbitkan ulang.
   */
  const [waHasil, setWaHasil] = useState<{
    id: string;
    link: string;
    berlakuSampai: string;
    /** null = memang tidak diminta dikirim lewat email, bukan gagal. */
    email: HasilKirim | null;
  } | null>(null);
  // Naskahnya boleh disunting sebelum dikirim. Yang menekan kirim manusia, jadi
  // kalimatnya juga harus boleh disesuaikan manusia.
  const [waNaskah, setWaNaskah] = useState('');
  /**
   * Versi WhatsApp template "Tes teknis" (27 Oktober 2026) untuk panel tautan
   * ujian: dibaca saat tautannya terbit, satu dipilih acak, boleh diganti.
   */
  const [waVersi, setWaVersi] = useState<{ id: string; sebutan: string; isi: string }[]>([]);
  const [waVersiId, setWaVersiId] = useState<string | null>(null);

  /**
   * Angka pada tab — SELURUHNYA dari hitungan server (11 September 2026).
   *
   * Sebelum ini angkanya diturunkan dari baris yang benar-benar DIMUAT halaman,
   * jadi halaman wajib memuat semua orang hanya supaya angkanya benar. Begitu
   * jumlahnya melewati batas pemuatan, yang tidak termuat hilang dari angka
   * **tanpa satu pun error** — 300 sudah kena dan menelan 49 lamaran; 1000 akan
   * kena; 5000 juga. Menaikkannya cuma menunda.
   *
   * Sekarang menghitung dan menampilkan dipisah: `src/lib/hitung-tab.ts`
   * membaca beberapa kolom kecil untuk SELURUH lamaran (tanpa batas, tidak
   * pernah keluar dari server), lalu menjalankan `tahapLamaran()` yang sama
   * dengan yang menggambar tiap baris. Yang dimuat utuh cuma yang digambar.
   *
   * Jadi angka di tab TIDAK LAGI BISA KURANG karena ada batas yang kena. Kalau
   * tabelnya belum menampilkan semuanya, itu keadaan yang berbeda dan ada
   * kotaknya sendiri — lihat `prosesTerpotong`.
   *
   * Dibuktikan sebelum yang lama dilepas: kedua cara dijalankan berdampingan
   * dan dibandingkan per tab di layar ini, dan pada data sungguhan (847 lamaran)
   * keduanya sepakat. Batasnya juga sengaja diturunkan jadi 10 untuk memastikan
   * kotak pembandingnya memang bisa bicara — di situ cara lama kehilangan 28
   * orang, cara baru tidak satu pun.
   */
  const jumlah = (k: TabLamaran) => jumlahTab[k];
  /** F1: isi kotak cari (diketik), dan apakah sesudah mencari perlu lompat ke tab berisi hasil. */
  const [teksCari, setTeksCari] = useState(cariDipilih ?? '');
  useEffect(() => setTeksCari(cariDipilih ?? ''), [cariDipilih]);
  const lompatKeHasil = useRef(false);
  const totalHasilCari = TABS.reduce((n, t) => n + (jumlahTab[t] ?? 0), 0);
  useEffect(() => {
    if (!lompatKeHasil.current || !cariDipilih) return;
    lompatKeHasil.current = false;
    if ((jumlahTab[tab] ?? 0) > 0) return;
    const tujuan = TABS.find((t) => (jumlahTab[t] ?? 0) > 0);
    if (tujuan) pindah(alamatDengan({ tab: tujuan }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariDipilih, jumlahTab, tab]);

  /**
   * PEMERIKSAAN DIRI: jumlah seluruh tab harus sama dengan jumlah lamaran.
   *
   * Ditambahkan 11 September 2026 atas kekhawatiran HRD — "jaga-jaga kalau tab
   * lain mengalami hal yang sama". Ini jawabannya, dan ia menjaga SELURUH tab
   * sekaligus, termasuk tab yang belum ada hari ini.
   *
   * Dasarnya satu hal yang sudah dikunci `npm run cek:tahap`: **setiap lamaran
   * jatuh ke TEPAT SATU tab.** Kalau itu benar, maka jumlah seluruh angka tab
   * pasti sama dengan jumlah lamaran yang tercatat. Kalau tidak sama, ada yang
   * tidak terhitung di mana pun — dan itulah bentuk kekeliruan yang selama ini
   * tidak pernah memunculkan error:
   *
   *   - batas pemuatan corong kena, barisnya tidak ikut dimuat
   *   - satu tab menghitung dari sumber yang tidak lengkap (persis yang terjadi
   *     pada "Tidak lolos", yang diisi kotak masuk DAN corong)
   *   - tab baru ditambahkan, dan angkanya lupa disambungkan
   *
   * Ketiganya muncul sebagai selisih di sini, tanpa perlu ada yang curiga lebih
   * dulu. Inilah yang tidak ada waktu batas 300 menyembunyikan 49 orang.
   */
  const jumlahSeluruhTab = TABS.reduce((n, k) => n + jumlah(k), 0);
  const selisihHitungan = totalLamaran - jumlahSeluruhTab;

  /**
   * Berapa orang di tab ini yang benar-benar menunggu HRD.
   *
   * Inilah yang menggantikan titik hijau tingkat tab. Pada tab gabungan,
   * angka utuhnya tidak lagi memberi tahu apa pun — "Psikotes 12" bisa berarti
   * dua belas orang masih mengerjakan (tidak ada kerjaan) atau dua belas hasil
   * menunggu dibaca (setengah hari kerja). Angka kedua ini yang membedakannya.
   */
  const perluTinjau = (k: TabLamaran) => perluTinjauTab[k];

  /**
   * Yang menuntut tindakan naik ke atas.
   *
   * Tanpa ini, penggabungan tab menyembunyikan pekerjaan: hasil yang sudah
   * masuk tenggelam di antara orang-orang yang tesnya masih berjalan, dan HRD
   * harus menggulir mencarinya. Urutan di dalam satu keadaan dibiarkan seperti
   * datangnya — sudah terurut tanggal dari server.
   */
  /**
   * Baris yang digambar — SUDAH satu halaman satu tab, dari server.
   *
   * Browser tidak lagi menyaring per tab, tidak mengurutkan, dan tidak memotong
   * halaman (11 September 2026). Ketiganya pindah ke server begitu tab tinggal
   * di alamat, dan itulah yang menghapus batas pemuatan terakhir: yang dikirim
   * ke browser tidak lagi bergantung pada berapa banyak kandidat yang ada.
   *
   * Memotongnya sekali lagi di sini persis kekeliruan yang dulu membuat tombol
   * "tampilkan lebih banyak" harus ditekan dua kali: server sudah mengirim
   * barisnya, browser masih menahannya.
   */
  const tampil = items;

  /**
   * Tab ini isinya KOTAK MASUK.
   *
   * Bedanya sekarang tinggal satu, dan cuma soal cara memotongnya: dua tab ini
   * dipotong SQL (bisa, karena tabnya ditentukan status saja — dikunci
   * `cek:tahap`), tab lain dipotong daftar id hasil `tahapLamaran()`. Keduanya
   * sama-sama satu halaman, sama-sama dari server.
   */
  const tabKotakMasuk = tab === 'BELUM_SCREENING' || tab === 'TIDAK_LOLOS';

  /** Menyusun alamat halaman dengan satu nilai diganti. */
  const alamatDengan = (ubah: {
    tab?: TabLamaran;
    hal?: number;
    ukuran?: 20 | 50 | 100;
    urut?: 'baru' | 'lama';
    /** `null` = hapus saringan (semua posisi). */
    posisi?: string | null;
    /** Pencarian (F1). `null` = hapus; ikut terbawa saat pindah tab, seperti posisi. */
    cari?: string | null;
    /** Urutan menurut CV dibuka, tab Lolos CV saja. `null` = urutan bawaan. */
    dibuka?: 'baru' | 'lama' | null;
    /** Chip keadaan (20 Oktober 2026). `null` = Semua. */
    keadaan?: KeadaanBaris | null;
    /** Chip lencana tab "Psikotes & Tes teknis" (9i Tahap 7). `null` = Semua. */
    lencana?: LencanaPsikotes | null;
    /** Saringan alasan tidak lolos (26 Oktober 2026). `null` = Semua. */
    alasan?: string | null;
    /** Chip "Perlu dicek" (putaran 4). `false` = Semua. */
    dicek?: boolean;
  }) => {
    const q = new URLSearchParams();
    /**
     * Saringan posisi IKUT TERBAWA saat berpindah tab — berbeda dari nomor
     * halaman. HRD yang sedang mengerjakan satu lowongan menelusurinya dari tab
     * ke tab; saringan yang lepas tiap pindah tab membuatnya memilih ulang di
     * setiap tab, dan sekali lupa, tindakan massal mengenai lowongan lain.
     */
    const posisiTujuan = ubah.posisi === undefined ? posisiDipilih : ubah.posisi;
    if (posisiTujuan) q.set('posisi', posisiTujuan);
    const cariTujuan = ubah.cari === undefined ? cariDipilih : ubah.cari;
    if (cariTujuan) q.set('cari', cariTujuan);
    /**
     * Berpindah tab SELALU kembali ke halaman satu.
     *
     * Kalau nomor halamannya ikut terbawa, menekan tab yang isinya tiga baris
     * dari halaman lima mendarat di daftar kosong — dan yang melihatnya mengira
     * tab itu memang kosong.
     */
    const tabTujuan = ubah.tab ?? tab;
    const hal = ubah.tab && ubah.tab !== tab ? 1 : (ubah.hal ?? halaman);
    const ukuran = ubah.ukuran ?? barisMaks;
    const urut = ubah.urut ?? urutKotak;
    if (tabTujuan !== 'BELUM_SCREENING') q.set('tab', tabTujuan);
    if (hal > 1) q.set('hal', String(hal));
    if (ukuran !== 20) q.set('ukuran', String(ukuran));
    if (urut === 'lama') q.set('urut', 'lama');
    // Hanya berarti di tab Lolos CV, jadi tidak ikut terbawa ke tab lain.
    const dibuka = ubah.dibuka === undefined ? urutDibuka : ubah.dibuka;
    if (tabTujuan === 'LOLOS_CV' && dibuka) q.set('dibuka', dibuka);
    /**
     * Chip keadaan TIDAK terbawa ke tab lain, dan ikut lepas saat posisi
     * diganti: "Perlu ditinjau" di tab Psikotes tidak berarti apa pun di tab
     * Interview, dan saringan yang tertinggal membuat tab terbaca kosong.
     */
    const keadaanTujuan =
      ubah.keadaan !== undefined
        ? ubah.keadaan
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? null
          : keadaanDipilih;
    // Tab Interview juga bersaringan keadaan (9j Tahap 4) — dulu terlewat di sini,
    // jadi pilihannya tidak pernah sampai ke alamat dan tabelnya tetap "Semua"
    // (temuan uji Preview 20 November 2026).
    if (keadaanTujuan && ((TAB_BERCHIP as readonly string[]).includes(tabTujuan) || tabTujuan === 'INTERVIEW')) {
      q.set('keadaan', keadaanTujuan);
    }
    // Chip lencana: aturan yang sama — tab "Psikotes & Tes teknis" saja.
    const lencanaTujuan =
      ubah.lencana !== undefined
        ? ubah.lencana
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? null
          : lencanaDipilih;
    if (lencanaTujuan && tabTujuan === 'PSIKOTES') q.set('lencana', lencanaTujuan);
    // Saringan alasan: aturan yang sama dengan chip keadaan — tidak terbawa ke
    // tab lain, lepas saat posisi diganti.
    const alasanTujuan =
      ubah.alasan !== undefined
        ? ubah.alasan
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? null
          : alasanDipilih;
    if (alasanTujuan && tabTujuan === 'TIDAK_LOLOS') q.set('alasan', alasanTujuan);
    // Chip "Perlu dicek": aturan yang sama — tidak terbawa ke tab lain, lepas saat posisi/cari diganti.
    const dicekTujuan =
      ubah.dicek !== undefined
        ? ubah.dicek
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? false
          : dicekDipilih;
    if (dicekTujuan && (tabTujuan === 'BELUM_SCREENING' || tabTujuan === 'INTERVIEW')) q.set('dicek', 'perlu');
    const teks = q.toString();
    return teks ? `/hrd/lamaran?${teks}` : '/hrd/lamaran';
  };

  /**
   * Berapa halaman seluruhnya — dari ANGKA TAB, dan sekarang itu benar.
   *
   * Sebelum baris tiap tab diambil per halaman, angka tab dan panjang daftar
   * bisa berbeda (angka dari database, daftar dari yang termuat), jadi jumlah
   * halaman terpaksa diturunkan dari panjang daftar. Sekarang keduanya memakai
   * daftar yang sama persis, jadi angka tab yang benar.
   *
   * Baris "sudah diproses" yang kebetulan jatuh ke dua tab kotak masuk ikut di
   * halaman PERTAMA saja dan sengaja tidak menambah jumlah halaman — jumlahnya
   * sedikit, dan kalau ikut dihitung halaman terakhir bisa kosong.
   */
  const jumlahDitampilkan =
    dicekDipilih && perluDicekJumlah !== null
      ? perluDicekJumlah
      : lencanaDipilih && perLencana
      ? perLencana[lencanaDipilih]
      : keadaanDipilih && perKeadaan
      ? perKeadaan[keadaanDipilih]
      : alasanDipilih && perAlasan
        ? perAlasan[alasanDipilih]
        : jumlah(tab);
  const totalHalaman = Math.max(1, Math.ceil(jumlahDitampilkan / barisMaks));

  /**
   * `tampil` yang dipakai SELURUH layar sesudah ini, termasuk "Pilih semua yang
   * ditampilkan" dan tindakan massalnya.
   *
   * Sengaja begitu: centangan yang ikut mengenai baris yang sedang tidak
   * terlihat adalah cara paling mudah mengirim surat ke orang yang tidak
   * diniatkan — aturan yang sama sudah lama berlaku untuk "Pilih semua".
   */
  const terpilih = tampil.filter((i) => pilih.includes(i.id));

  /**
   * Daftar tindakan satu baris — tombol UTAMA di sel Tindakan, sisanya di menu ⋯.
   *
   * Bentuk ini mengikuti mockup Oktober 2026: satu tombol utama langsung di
   * baris, plus tombol ⋯ untuk sisanya. Sebelumnya (29 Agustus 2026) SEMUA
   * tindakan dikumpulkan di satu menu "Tindakan ▾" — alasannya waktu itu
   * deretan tombol yang panjangnya berbeda-beda membuat kolom terakhir berhenti
   * di tempat yang berlainan. Satu tombol + ⋯ tetap menjawab itu: lebarnya
   * hampir sama di tiap baris, dan tindakan utama tidak lagi butuh dua klik.
   *
   * Yang "utama" adalah tombol yang SEBELUMNYA berlatar penuh di menu — "satu
   * tab, satu tindakan utama" tidak berubah. Kalau dalam satu keadaan ada lebih
   * dari satu yang utama, yang PERTAMA menurut urutan di bawah yang naik ke
   * baris; sisanya tetap di menu. Kalau tidak ada satu pun, baris cuma berisi ⋯.
   *
   * Setiap butir menyimpan `gambar(kelas)`, bukan elemen jadi: tombol yang sama
   * digambar sebagai Tombol di baris atau sebagai butir menu, dan kelasnya
   * ditentukan tempatnya. Syarat dan penangan tiap tombol disalin APA ADANYA
   * dari menu lama.
   *
   * Aturan lamanya tetap: izin dari TAB diperiksa `bolehDiTab`, dan syarat
   * keadaan lamarannya diperiksa terpisah di tiap tombol. Keduanya harus
   * sama-sama terpenuhi — tombol yang muncul di tempat yang salah DIPAKAI di
   * tempat yang salah.
   */
  /** Penegasan "Kirim ulang undangan tes" — dipanggil jendela Link tes (sama dengan butir lama). */
  function tanyaKirimUlang(it: LamaranItem) {
    // Putaran 6: tingkat 1 — pertanyaan di baris kandidat, bukan pop-up.
    setTanyaBaris({ id: it.id, jenis: 'KIRIM_ULANG' });
  }

  function tindakanBaris(it: LamaranItem): ButirTindakan[] {
    const sedang = busy === it.id;
    const bolehDiTab = (t: Tindakan) => TINDAKAN_TAB[it.tab].includes(t);
    const daftar: ButirTindakan[] = [];
    const tambah = (
      kunci: string,
      utama: boolean,
      gambar: (kelas: string) => React.ReactNode,
      nada: ButirTindakan['nada'] = 'biasa',
      grup: ButirTindakan['grup'] = 'lain',
    ) => daftar.push({ kunci, utama, nada, grup, gambar });

    /* Tulisan tindakan utama mengikuti tabnya, bukan satu kata "Buka sesinya"
       untuk tujuh keadaan yang berbeda: tombol yang tidak menyebut apa yang
       akan dikerjakan bikin orang membukanya sekadar untuk memeriksa, lalu
       menutupnya lagi. */

    /**
     * "Tinjau" ADA DI SETIAP TAHAP sejak psikotes (29 Agustus 2026), bukan
     * cuma di tab Psikotes.
     *
     * Jendela yang dibukanya memang menumpuk sendiri: tabnya bertambah
     * mengikuti sejauh mana orangnya sudah berjalan — Hasil form, Ujian tulis,
     * lalu satu tab per test. Jadi menjadwalkan interview, mencatat hasilnya,
     * dan menyiapkan penawaran semuanya bisa dikerjakan sambil membaca apa yang
     * sudah dikumpulkan orang itu.
     *
     * UTAMA HANYA di tab Psikotes, tempat meninjau memang tindakan utamanya. Di
     * tab lain ia tombol pendamping — dua tombol utama berdampingan membuat
     * orang menekan yang mana saja.
     */
    // Lembar Kandidat: kandidat tanpa psikotes tetap bisa dibuka kalau sudah
    // ada penilai — tab Penilaian interview-lah isinya.
    const adaPenilai = (it.penilaian?.total ?? 0) > 0;
    /**
     * TAB INTERVIEW (9j butir 2, Tahap 4 rencana 9j). Tombol utama per keadaan:
     * Belum dijadwalkan → "Atur jadwal & kirim"; Terjadwal / Tidak hadir →
     * "Jadwalkan ulang"; Perlu keputusan → "Tinjau hasil". Menu ⋯: Tinjau hasil ·
     * Kirim ulang undangan · Tandai tidak hadir, lalu keputusan, lalu Detail.
     *
     * Sementara (sampai Tahap 5–6): "Jadwalkan ulang" membuka jendela jadwal yang
     * ada, dan "Kirim ulang undangan" jendela kirim undangan (email) yang ada.
     */
    if (it.tab === 'INTERVIEW') {
      const k = it.keadaan;
      if (it.testSessionId && bolehDiTab('ATUR_JADWAL') && k !== 'PERLU_KEPUTUSAN') {
        tambah('ATUR_JADWAL', true, (kelas) => (
          <button onClick={() =>
              it.sesudahTes?.interviewAt
                ? setUlangFor(it)
                : setJadwalBaru({ sasaran: [{ id: it.testSessionId!, dari: 'sesi', nama: it.applicantName ?? it.applicantEmail }], posisi: posisiDari(it) })
            } disabled={sedang} className={kelas}>
            {it.sesudahTes?.interviewAt ? 'Jadwalkan ulang' : 'Atur jadwal & kirim'}
          </button>
        ));
      }
      // Tinjau hasil selalu ada di Interview — di sanalah penilaian penilai
      // dibaca dan (Tahap 7) keputusannya diambil, walau tanpa psikotes.
      if (it.testSessionId && bolehDiTab('TINJAU_HASIL')) {
        tambah('TINJAU_HASIL', k === 'PERLU_KEPUTUSAN', (kelas) => (
          <button onClick={() => bukaHasil(it.testSessionId!, it.tab, true)} className={kelas}>
            Tinjau hasil
          </button>
        ));
      }
      if (it.testSessionId && it.sesudahTes?.interviewAt && bolehDiTab('KIRIM_ULANG_INTERVIEW')) {
        tambah('KIRIM_ULANG_INTERVIEW', false, (kelas) => (
          <button onClick={() => setKirimUlangFor(it)} disabled={sedang} className={kelas}>
            Kirim ulang undangan
          </button>
        ));
      }
      // Tanda tidak hadir (jawaban benturan 5 & 7): hanya sesudah jam mulai.
      // Yang belum boleh TETAP tampil, mati, beserta sebabnya — pola Tidak lolos.
      if (it.testSessionId && it.interview && bolehDiTab('TANDA_TIDAK_HADIR')) {
        const sid = it.testSessionId;
        if (k === 'TIDAK_HADIR') {
          tambah('TANDA_TIDAK_HADIR', false, (kelas) => (
            <button
              onClick={() =>
                void aksiSesi(it.id, sid, { action: 'HAPUS_TIDAK_HADIR' }, 'Tanda tidak hadir dihapus.')
              }
              disabled={sedang}
              className={kelas}
            >
              Hapus tanda tidak hadir
            </button>
          ));
        } else {
          const b = it.interview.tandaiTidakHadir;
          tambah('TANDA_TIDAK_HADIR', false, (kelas) =>
            b.boleh ? (
              <button
                onClick={() => {
                  // K4 (20 November 2026): satu klik di menu dulu langsung menandai.
                  // Penegasan menyebut NAMA orangnya — menu ⋯ berdempetan antar baris.
                  // Putaran 5: Penegasan bergaya jendela, bukan window.confirm bawaan.
                  setTanyaBaris({ id: it.id, jenis: 'TIDAK_HADIR', sid });
                }}
                disabled={sedang}
                className={kelas}
              >
                Tandai tidak hadir
              </button>
            ) : (
              <button disabled title={b.sebab} className={kelas}>
                Tandai tidak hadir
                <span className="mt-0.5 block text-label font-normal text-tinta-redup">{b.sebab}</span>
              </button>
            ),
          );
        }
      }
    }
    if (it.tab !== 'INTERVIEW' && it.testSessionId && (!it.tanpaTes || adaPenilai) && bolehDiTab('TINJAU_HASIL')) {
      // T063: link kedaluwarsa tanpa satu tes pun selesai — tidak ada hasil untuk
      // ditinjau; tombol utamanya "Perpanjang link".
      const kedaluwarsaKosong = it.keadaan === 'KEDALUWARSA' && it.tesSelesai === 0;
      // B5 (25 November 2026): tes teknis LAMA sudah dijawab dan menunggu
      // keputusan — ini tindakan utamanya, bukan "hasil sebelumnya". Jendelanya
      // terbuka di tab Tes teknis (TinjauHasilTes, tahap TES_TEKNIS + ujianId).
      const tesTeknisLama = tesTeknisLamaMenungguKeputusan({
        tab: it.tab,
        ujianStatus: it.ujian?.status ?? null,
        alurGabung: it.alurGabung,
      });
      const utamaHasil = (it.tab === 'PSIKOTES' && it.keadaan !== 'LINK_BARU_BELUM_DIKIRIM' && !kedaluwarsaKosong) || tesTeknisLama;
      tambah('TINJAU_HASIL', utamaHasil, (kelas) => (
        <button onClick={() => bukaHasil(it.testSessionId!, it.tab, false)} className={kelas}>
          {it.tab === 'PSIKOTES' || tesTeknisLama ? 'Tinjau hasil' : 'Tinjau hasil sebelumnya'}
        </button>
      ));
    }
    if (it.testSessionId && bolehDiTab('BUKA_SESI')) {
      // PENJADWALAN ikut jadi tombol sekunder sejak tab itu punya tombol
      // utamanya sendiri. Penjadwalan sudah punya jendela sendiri, jadi tautan
      // ini tinggal jadi jalan ke halaman sesi — dua tombol bertuliskan sama
      // persis di satu baris membuat orang menekan yang mana saja.
      tambah(
        'BUKA_SESI',
        !(it.tab === 'MENGUNDURKAN_DIRI' || it.tab === 'PSIKOTES'),
        (kelas) =>
          // UX5 (20 November 2026): penawaran yang BELUM tercatat disiapkan di
          // jendela, bukan di halaman sesi — antrean tab Offering tidak hilang.
          // "Catat jawaban" & "Catat masuk kerja" tetap ke halaman sesi (tepat di
          // panelnya). Putaran 3: "Catat jawaban" juga jendela — nilai lama
          // penawaran (posisi, gaji, catatan) kini ikut dimuat di baris, jadi
          // jendelanya tidak berangkat kosong dan tidak menghapus apa pun.
          it.tab === 'OFFERING' && it.sesudahTes?.offerStatus !== 'ACCEPTED' ? (
            <button type="button" onClick={() => setPenawaranFor(it)} className={kelas}>
              {it.sesudahTes?.offerStatus ? 'Catat jawaban' : 'Siapkan penawaran'}
            </button>
          ) : it.tab === 'OFFERING' && it.sesudahTes?.offerStatus === 'ACCEPTED' ? (
            // Review HRD 9 Desember 2026: jendela, bukan pindah ke halaman sesi.
            <button type="button" onClick={() => setMasukKerjaFor(it)} className={kelas}>
              Catat masuk kerja
            </button>
          ) : (
          <Link
            href={`/hrd/sessions/${it.testSessionId}?dari=lamaran${it.tab === 'OFFERING' ? '#tahapan' : ''}`}
            className={kelas}
          >
            {it.tab === 'OFFERING'
                  ? // Tab Offering memuat penawaran yang masih ditunggu
                    // jawabannya DAN yang sudah diterima. Tulisannya mengikuti
                    // mana yang sedang dilihat — tombol yang menyuruh "catat
                    // jawaban" pada orang yang sudah menjawab membuat orang
                    // mengira ada yang terlewat.
                    it.sesudahTes?.offerStatus === 'ACCEPTED'
                    ? 'Catat masuk kerja'
                    : 'Catat jawaban' // dipendekkan (tabel pakem 9j): lebar kolom Tindakan dihitung dari tombol terpanjang
                  : 'Buka sesinya'}
          </Link>
          ),
      );
    }
    // H11 (20 November 2026): "Tambah waktu" sudah lama ada di halaman sesi
    // (`grantExtraTime`), tapi tidak ada jalan yang terlihat dari tab Psikotes.
    // Butir ini cuma membuka halaman sesi TEPAT di daftar tesnya; aturannya
    // (tes mana boleh ditambah, CFIT/Kraepelin tidak) tetap di sana dan di server.
    if (it.tab === 'PSIKOTES' && it.testSessionId && it.tesDimulai && it.tesSelesai < it.tesTotal) {
      tambah('TAMBAH_WAKTU', false, (kelas) => (
        <Link href={`/hrd/sessions/${it.testSessionId}?dari=lamaran#tambah-waktu`} className={kelas}>
          Tambah waktu tes…
        </Link>
      ));
    }
    /* Tombolnya TIDAK disembunyikan walau nanti ditolak. Alasan penolakannya —
       tes mana yang sudah dikerjakan, sesi yang ternyata dibatalkan — justru
       yang perlu dibaca HRD, dan menyembunyikan tombolnya hanya menyembunyikan
       keterangan itu. Yang menjaga tetap server. */
    // Perpanjang link (9h butir 1, 30 Oktober 2026) — menggantikan "Buka
    // kembali": link aktif DAN kedaluwarsa, selama kandidat belum selesai.
    // Server yang menjaga (`perpanjangSesi()`); jendelanya menyebut sebabnya.
    /* "Link tes…" (mockup M-04, 27 Nov 2026) — SATU butir menggantikan Perpanjang
       link · Salin link · Kirim ulang undangan. Syarat tiap bagiannya sama persis
       dengan butir lamanya; jendelanya hanya menampilkan bagian yang berlaku. */
    const linkMenunggu = (it.keadaan === 'MENUNGGU_KANDIDAT' || it.keadaan === 'SURAT_TERTAHAN' || it.keadaan === 'KEDALUWARSA' || it.keadaan === 'LINK_BARU_BELUM_DIKIRIM');
    const bolehPerpanjangLink =
      Boolean(it.testSessionId) && bolehDiTab('PERPANJANG') && it.tab !== 'TES_TEKNIS' && linkMenunggu;
    const bolehSalinLink = Boolean(it.testSessionId) && bolehDiTab('LIHAT_LINK') && linkMenunggu;
    const bolehKirimUlangLink =
      Boolean(it.testSessionId) && it.undanganPernahDikirim && it.keadaan !== 'LINK_BARU_BELUM_DIKIRIM' && bolehDiTab('KIRIM_ULANG');
    if (bolehPerpanjangLink || bolehSalinLink || bolehKirimUlangLink) {
      tambah('LINK_TES', it.keadaan === 'KEDALUWARSA', (kelas) => (
        <button
          onClick={() => setLinkTesFor({ it, perpanjang: bolehPerpanjangLink, kirimUlang: bolehKirimUlangLink })}
          disabled={busy === `ulang-${it.id}`}
          className={kelas}
        >
          {busy === `ulang-${it.id}` ? 'Mengirim…' : it.keadaan === 'KEDALUWARSA' ? 'Perpanjang link' : 'Link tes…'}
        </button>
      ));
    }
    /* Tes teknis (alur lama), belum pernah dikirimi tautan tes teknis (24 November
       2026, keputusan pemilik): tautan /s/ tes teknis tidak bisa diterbitkan lagi,
       jadi tes teknisnya ditambahkan ke link /t/ lama (psikotes tidak diulang),
       lalu jendela kirim tes teknis terbuka. Aturannya sama dengan server. */
    /* Tab Psikotes (24 November 2026 sore): sesi lama di lowongan bertes teknis —
       tombol yang sama, kandidat TIDAK dipindah ke tab Tes teknis (alur lama).
       Tombol utamanya tetap "Tinjau hasil" (hasil dibaca dulu); tombol ini juga ada
       di dalam Tinjau hasil, menggantikan "Pindahkan ke Tes teknis". */
    if (
      bolehDiTab('TAMBAH_TES_TEKNIS') &&
      (it.tab === 'PSIKOTES'
        ? it.tambahTesTeknisPsikotes
        : bolehTambahTesTeknis({
            tab: it.tab,
            adaSesi: Boolean(it.testSessionId),
            alurGabung: it.alurGabung,
            adaTautanUjian: it.ujian !== null,
            tesSelesai: it.tesSelesai,
          }).boleh)
    ) {
      tambah('TAMBAH_TES_TEKNIS', true, (kelas) => (
        <button
          onClick={() =>
            void act(it.id, { action: 'TAMBAH_TES_TEKNIS' }).then((j) => {
              if (!j) return;
              setKirimFor({ jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama: it.applicantName ?? it.applicantEmail } });
            })
          }
          disabled={sedang}
          className={kelas}
        >
          Tambahkan tes teknis ke link
        </button>
      ));
    }
    // Tes teknis (alur lama): tautan ujian yang belum dijawab. P3a (24 November
    // 2026): juga di Tidak lolos, untuk kandidat yang jatuh ke sana HANYA karena
    // tautannya kedaluwarsa (`perpanjangTeknisLama`, aturan yang sama dengan server).
    // Tulisannya "Perpanjang tautan tes teknis" (P2), beda dari Perpanjang link sesi.
    if (
      it.ujian &&
      it.ujian.status === 'MENUNGGU' &&
      ((it.tab === 'TES_TEKNIS' && bolehDiTab('PERPANJANG')) || it.perpanjangTeknisLama)
    ) {
      const u = it.ujian;
      tambah('PERPANJANG_TAUTAN_TEKNIS', it.keadaan === 'KEDALUWARSA' || it.perpanjangTeknisLama, (kelas) => (
        <button
          onClick={() =>
            setPerpanjangFor({
              sasaran: { jenis: 'TAUTAN', tautanId: u.id, sebutan: 'tautan tes teknis' },
              nama: it.applicantName ?? it.applicantEmail,
              tenggatLama: u.expiresAt,
            })
          }
          className={kelas}
        >
          Perpanjang tautan tes teknis
        </button>
      ));
    }
    /**
     * "Lihat link tes" — MENAMPILKAN ULANG yang sudah ada, tidak menerbitkan
     * yang baru (7 September 2026).
     *
     * BUKAN tindakan utama: yang dikerjakan di tab ini meninjau hasil dan
     * membuka sesi; menyalin link cuma dibutuhkan saat kandidat kehilangan
     * pesannya. Link tes tidak perlu muncul di layar lebih sering daripada yang
     * benar-benar dibutuhkan.
     */
    // Hanya selama linknya masih ditunggu kandidat — keadaan yang sama dengan
    // "Perpanjang link" (10 November 2026).
    /* Link diganti lewat Ganti link / Buat link baru (aksi `GANTI_LINK` /
       `RELINK`) dan yang baru belum sampai (H7c): inilah tindakan utamanya,
       membuka jendela kirim link BARU (`kirimLinkBaru()`). Lencana merahnya lepas sendiri begitu
       email terkirim atau WhatsApp dibuka. */
    if (it.testSessionId && it.keadaan === 'LINK_BARU_BELUM_DIKIRIM' && bolehDiTab('SESUAIKAN_TES')) {
      tambah('KIRIM_LINK_BARU', true, (kelas) => (
        <button
          onClick={() =>
            setKirimFor(kirimLinkBaru(it))
          }
          className={kelas}
        >
          Kirim link baru
        </button>
      ));
    }
    if (it.testSessionId && bolehDiTab('RELINK') && it.status === 'LINKED') {
      tambah('RELINK', false, (kelas) => (
        <button onClick={() => setRelinkFor(it)} className={kelas}>
          Buat link baru…
        </button>
      ));
    }
    // "Ubah tes" (12 November 2026, menggantikan "Sesuaikan tes"): khusus admin
    // (9i C7), link tetap sama, aturan PER TES — selama masih ada tes yang belum
    // selesai; tes yang sudah dimulai terkunci di jendelanya. Muncul untuk setiap sesi
    // yang masih bisa diubah, bukan hanya yang "tidak cocok" — tesnya sekarang
    // boleh disusun khusus. Server menolak selainnya.
    // T012 (keputusan pemilik 16 November 2026): sesi yang SEMUA tesnya selesai
    // boleh ditambah tes selama kandidat masih di tab Psikotes (belum diputuskan).
    const semuaSelesai = it.tesTotal > 0 && it.tesSelesai >= it.tesTotal;
    if (
      it.testSessionId &&
      adminSaya &&
      (semuaSelesai || it.keadaan !== 'KEDALUWARSA') &&
      bolehDiTab('SESUAIKAN_TES')
    ) {
      tambah('SESUAIKAN_TES', false, (kelas) => (
        <button onClick={() => sesuaikanTes(it)} className={kelas}>
          {semuaSelesai ? 'Tambah tes' : it.tesTidakCocok ? 'Ubah tes (beda dari paket lowongan)' : 'Ubah tes'}
        </button>
      ));
    }
    /**
     * "Kirim ulang undangan" — link yang SAMA, alamat yang terkini.
     *
     * Bukan tindakan utama: yang dikerjakan di tab ini meninjau hasil, dan
     * mengirim ulang cuma perlu saat suratnya tidak sampai. Yang membuatnya
     * perlu ada: alamat salah ketik yang domainnya benar diterima server email,
     * jadi kegagalannya tidak pernah muncul di "Surat belum terkirim".
     */
    // Putaran 4: selama link baru BELUM dikirim, "Kirim ulang undangan" tidak
    // ditawarkan — link lamanya sudah mati, dan tombol utamanya "Kirim link baru".
    /* PRESCREENING (20 Oktober 2026) — tab Lolos CV. Kirim → menunggu →
       tinjau. "Kirim ulang" menerbitkan tautan baru dan mematikan yang lama;
       yang kedaluwarsa dibuka kembali tanpa tautan baru. */
    if (bolehDiTab('TINJAU_PRESCREENING') && it.prescreening && it.keadaan === 'SIAP_DITINJAU') {
      tambah('TINJAU_PRESCREENING', true, (kelas) => (
        <button onClick={() => bukaTinjauan(it.prescreening!.id)} className={kelas}>
          Tinjau jawaban
        </button>
      ));
    }
    // Perpanjang link prescreening mode aplikasi (9h): aktif maupun kedaluwarsa,
    // selama belum dijawab. Tidak untuk mode WhatsApp (tidak ada link).
    if (
      bolehDiTab('PERPANJANG_PRE') &&
      it.prescreening &&
      !prescreeningLewatWa(it) &&
      it.prescreening.status === 'MENUNGGU'
    ) {
      const p = it.prescreening;
      tambah('PERPANJANG_PRE', it.keadaan === 'KEDALUWARSA', (kelas) => (
        <button
          onClick={() =>
            setPerpanjangFor({
              sasaran: { jenis: 'TAUTAN', tautanId: p.id, sebutan: 'tautan prescreening' },
              nama: it.applicantName ?? it.applicantEmail,
              tenggatLama: p.expiresAt,
            })
          }
          className={kelas}
        >
          Perpanjang link
        </button>
      ));
    }
    // "Salin link" prescreening mode aplikasi (10 November 2026) — syarat sama
    // dengan Perpanjang link; tenggat tidak disentuh, pembukaannya dicatat server.
    if (bolehDiTab('SALIN_PRE') && it.prescreening && !prescreeningLewatWa(it) && it.prescreening.status === 'MENUNGGU') {
      const p = it.prescreening;
      tambah('SALIN_PRE', false, (kelas) => (
        <button onClick={() => bukaJendelaLink(it, p.id)} className={kelas}>
          Salin link
        </button>
      ));
    }
    /* PRESCREENING LEWAT WHATSAPP (20 Oktober 2026, siang). Kandidat yang
       sudah memegang tautan aplikasi tetap mode aplikasi sampai diputuskan. */
    const lewatWa = prescreeningLewatWa(it);
    /* "Loloskan ke Psikotes" (keputusan 9g). Yang tercatat hanya keputusannya
       (jawaban WA tidak disimpan di aplikasi). Utama begitu WA-nya sudah
       dibuka; sebelum itu "Kirim prescreening" yang utama. Penegasannya sama
       dengan aksi massal — satu jendela, bedanya cuma jumlah kandidat. */
    if (bolehDiTab('PINDAH_PSIKOTES') && it.pindahPsikotes.boleh) {
      tambah('PINDAH_PSIKOTES', it.keadaan === 'MENUNGGU_WA', (kelas) => (
        <button onClick={() => setTanyaBaris({ id: it.id, jenis: 'PINDAH_PSIKOTES' })} disabled={sedang} className={kelas}>
          {labelPindah(it)}
        </button>
      ));
    }
    if (
      bolehDiTab('KIRIM_PRESCREENING') &&
      lewatWa &&
      !it.testSessionId &&
      !baruTerkirim.has(it.id) &&
      (it.keadaan === 'BELUM_DIKIRIM' || it.keadaan === 'MENUNGGU_WA')
    ) {
      tambah('KIRIM_PRESCREENING', it.keadaan === 'BELUM_DIKIRIM', (kelas) => (
        <button
          onClick={() => setKirimFor({ jenis: 'PRESCREENING_WA', ids: [it.id] })}
          disabled={sedang}
          className={kelas}
        >
          {it.keadaan === 'BELUM_DIKIRIM' ? 'Kirim prescreening' : 'Kirim lagi lewat WA'}
        </button>
      ));
    }
    if (
      bolehDiTab('KIRIM_PRESCREENING') &&
      !lewatWa &&
      !it.testSessionId &&
      (it.keadaan === 'BELUM_DIKIRIM' || it.keadaan === 'MENUNGGU_KANDIDAT' || it.keadaan === 'SURAT_TERTAHAN' || it.keadaan === 'KEDALUWARSA')
    ) {
      tambah('KIRIM_PRESCREENING', it.keadaan === 'BELUM_DIKIRIM', (kelas) => (
        <button
          onClick={() => setKirimFor({ jenis: 'PRESCREENING', ids: [it.id] })}
          disabled={sedang}
          className={kelas}
        >
          {it.keadaan === 'BELUM_DIKIRIM' ? 'Kirim prescreening' : 'Kirim ulang'}
        </button>
      ));
    }
    /* Langkah pertama pada alur sekarang: menandai lolos CV tanpa mengirim apa
       pun. Dulu "lolos" berarti langsung membuat link tes; sekarang masih ada
       langkah di antaranya. */
    /* "Lolos CV" membuka pop-up Pindahkan (20 Oktober 2026) — komponen yang
       SAMA dengan tindakan massal. Tidak mengirim apa pun. */
    // Dari Cadangan hanya yang dicadangkan DI TAHAP CV ("Pertimbangkan" lama,
    // atau cadangan umum dari Inbox). Yang dicadangkan sesudahnya kembali lewat
    // "Batalkan cadangan" — menandainya lolos CV melempar orangnya mundur.
    if (
      bolehDiTab('LOLOS_CV') &&
      (it.status === 'NEW' ||
        (it.status === 'ON_HOLD' && (it.tahapCadangan === null || it.tahapCadangan === 'BELUM_SCREENING')))
    ) {
      tambah('LOLOS_CV', true, (kelas) => (
        <button
          onClick={() => {
            setPindahFor([it.id]);
            setTolakFor(null);
            setWaFor(null);
          }}
          disabled={sedang}
          className={kelas}
          title="Pindahkan ke Lolos CV"
        >
          {/* Baris Inbox "Perlu dicek" (putaran 4, keputusan pemilik 3 Des): tulisan mockup InboxPerluDicek
              "Lolos CV" supaya Sudah dicek + Lolos CV + ⋯ muat di kolom Tindakan 248 px. Aksinya sama. */}
          {/* Menyebut tujuan SEBENARNYA (review HRD 9 Desember 2026): lowongan tanpa
              prescreening melewati Lolos CV, dan "Pindahkan ke Lolos CV" yang
              berujung di tab Interview membuat HRD mencari kandidatnya di tempat
              yang salah. Aturannya `tujuanSetelahLolosCv()`, sama dengan jendelanya.
              Bentuk "Loloskan → {tahap}": lebar kolom Tindakan pakem (kerangka-tabel.ts)
              memuat paling banyak selebar "Pindahkan ke Interview". Belum dipetakan =
              "Loloskan CV…" (posisinya dipilih di jendela). */}
          {it.perluDicek && it.tab === 'BELUM_SCREENING'
            ? 'Lolos CV'
            : (() => {
                const m = it.positionId ? lowongan.find((l) => l.id === it.positionId)?.memakai : undefined;
                const ke = m ? tujuanSetelahLolosCv(m, new Date()) : null;
                return ke ? `Loloskan → ${namaTujuan(ke)}` : 'Loloskan CV…';
              })()}
        </button>
      ));
    }
    /* 20 Oktober 2026: hanya untuk kandidat yang tabnya MEMANG Interview tanpa
       sesi — lowongannya tanpa psikotes, jadi tahap itu dilewati otomatis.
       Server menjaganya juga (`siapkanPindahInterview()`). */
    if (bolehDiTab('INTERVIEW_LANGSUNG') && it.tab === 'INTERVIEW' && !it.testSessionId) {
      tambah('INTERVIEW_LANGSUNG', true, (kelas) => (
        <button
          onClick={() => {
            // SATU jendela "Atur jadwal & kirim" untuk semua kandidat (26 Oktober
            // 2026) — yang belum punya sesi membaca bahannya dari lamaran.
            setJadwalBaru({ sasaran: [{ id: it.id, dari: 'lamaran', nama: it.applicantName ?? it.applicantEmail }], posisi: posisiDari(it) });
            setTolakFor(null);
            setWaFor(null);
          }}
          disabled={sedang}
          className={kelas}
        >
          Atur jadwal &amp; kirim
        </button>
      ));
    }
    // BUKAN tindakan utama sejak 22 September 2026: jalur utamanya sekarang
    // "Jadwalkan interview" (aplikasi dipakai untuk pencatatan dulu). Dua
    // tombol utama berdampingan membuat orang menekan yang mana saja.
    /* "Kirim link psikotes" — di tab PSIKOTES sejak 20 Oktober 2026 (tombol
       kirim di tab tujuan). Tindakan utama untuk yang belum dikirimi link. */
    // P1 (24 November 2026): yang sudah memegang tautan tes teknis lama (`/s`)
    // tidak ditawari link tes — ditunggu, ditinjau, atau diperpanjang. Server ikut menolak.
    if (
      bolehDiTab('KIRIM_TES') &&
      !it.testSessionId &&
      !it.tautanTeknisLama &&
      it.status !== 'LINKED' &&
      !baruTerkirim.has(it.id)
    ) {
      tambah('KIRIM_TES', true, (kelas) => (
        <button
          onClick={() => setKirimFor({ jenis: 'PSIKOTES', ids: [it.id] })}
          disabled={sedang}
          className={kelas}
        >
          {/* Lowongan tes teknis saja (9i butir 4) kini juga di tab Psikotes & Tes teknis. */}
          {it.tab === 'TES_TEKNIS' ||
          (() => {
            const m = lowongan.find((l) => l.id === it.positionId)?.memakai;
            return m !== undefined && !m.tes && m.ujian;
          })()
            ? 'Kirim link tes teknis'
            : 'Kirim link psikotes'}
        </button>
      ));
    }

    /**
     * KELOMPOK KEPUTUSAN — di SETIAP tab (21 Oktober 2026, keputusan HRD
     * bagian 7, mockup `LolosCV`): Cadangan · Mengundurkan diri · Tidak lolos.
     * Di tab tertutup ketiganya berganti jadi pembatalnya masing-masing.
     *
     * Tidak lolos yang tidak berlaku TETAP TAMPIL, mati, beserta sebabnya
     * ("sedang mengerjakan psikotes") — aturan yang sama dengan tombol hapus
     * lowongan: penolakannya sendiri yang perlu dibaca.
     */
    const bolehCadang = it.tab !== 'CADANGAN' && it.tab !== 'TIDAK_LOLOS' && it.tab !== 'MENGUNDURKAN_DIRI';
    if (bolehCadang) {
      tambah(
        'CADANGAN',
        false,
        (kelas) => (
          <button
            onClick={() => setCadanganFor(it)}
            disabled={sedang}
            className={kelas}
          >
            Cadangkan
          </button>
        ),
        'biasa',
        'keputusan',
      );
    } else if (
      it.tab === 'CADANGAN' &&
      // Cadangan umum (ON_HOLD), ATAU cadangan keputusan prescreening yang belum
      // punya link tes (H7b) — keduanya kembali lewat tombol yang sama.
      (it.status === 'ON_HOLD' ||
        (it.status === 'LOLOS_CV' && !it.testSessionId) ||
        // Cadangan keputusan sesi dari tahap tes (9i butir 6): ditarik ke alur gabung.
        (it.status === 'LINKED' && Boolean(it.testSessionId)))
    ) {
      tambah(
        'BATAL_CADANGAN',
        false,
        (kelas) => (
          <button
            onClick={() =>
              void act(it.id, { action: 'BATAL_CADANGAN' }).then((j) => {
                // Cadangan dari tahap tes ditarik ke alur gabung dan tinggal tes
                // teknis (24 November 2026): jendela kirim tes teknis terbuka.
                if (j?.kirimTesTeknis) {
                  setKirimFor({ jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama: it.applicantName ?? it.applicantEmail } });
                }
              })
            }
            disabled={sedang}
            className={kelas}
          >
            Batalkan cadangan
          </button>
        ),
        'biasa',
        'keputusan',
      );
    }
    // Ditutup untuk yang mundur dari tahap tes (9i, `bolehBatalMundur()`) — tetap
    // TAMPIL, mati, beserta sebabnya (A4, 20 November 2026): tombol yang hilang
    // tidak bisa membedakan "tidak boleh" dari "tidak ada fiturnya".
    if (it.status === 'MENGUNDURKAN_DIRI') {
      const b = bolehBatalMundur(it.tahapKeluar);
      tambah(
        'BATAL_MUNDUR',
        false,
        (kelas) =>
          b.boleh ? (
            <button onClick={() => act(it.id, { action: 'BATAL_MUNDUR' })} disabled={sedang} className={kelas}>
              Batalkan mengundurkan diri
            </button>
          ) : (
            <button disabled title={b.sebab} className={kelas}>
              Batalkan mengundurkan diri
              <span className="mt-0.5 block text-label font-normal text-tinta-redup">{b.sebab}</span>
            </button>
          ),
        'biasa',
        'keputusan',
      );
    } else if (it.tab === 'MENGUNDURKAN_DIRI' && it.testSessionId && it.sesudahTes?.offerStatus === 'DECLINED') {
      // Menolak penawaran (LINKED + DECLINED) juga jatuh ke tab ini, tapi bukan
      // MENGUNDURKAN_DIRI — pembatalnya sendiri (A4). Menawarkan "Mengundurkan
      // diri" di sini (cabang terakhir di bawah) cuma berakhir 409.
      tambah(
        'BATAL_TOLAK_TAWARAN',
        false,
        (kelas) => (
          <button onClick={() => setBatalTolakFor(it)} disabled={sedang} className={kelas}>
            Batalkan penolakan penawaran…
          </button>
        ),
        'biasa',
        'keputusan',
      );
    } else if (
      // Status MENGUNDURKAN_DIRI sudah tertangkap cabang pertama.
      it.testSessionId &&
      mundurLewatTolakTawaran(it.tab, it.sesudahTes?.offerStatus ?? null)
    ) {
      // T065: penawaran yang sudah dikirim → satu jalan, "Kandidat menolak tawaran".
      tambah(
        'MUNDUR',
        false,
        (kelas) => (
          <button onClick={() => setTolakTawaranFor(it)} disabled={sedang} className={kelas}>
            Kandidat menolak tawaran…
          </button>
        ),
        'biasa',
        'keputusan',
      );
    } else if (
      it.status !== 'IGNORED' &&
      it.tab !== 'TIDAK_LOLOS' &&
      it.tab !== 'MENGUNDURKAN_DIRI'
    ) {
      tambah(
        'MUNDUR',
        false,
        (kelas) => (
          <button onClick={() => setMundurFor(it)} disabled={sedang} className={kelas}>
            Mengundurkan diri
          </button>
        ),
        'biasa',
        'keputusan',
      );
    }
    // "Buka lagi" lamaran sudah dibuang (9i): Tidak lolos final di semua tahap;
    // aksi `BUKA_LAGI` tinggal menjawab 409.
    if (it.status !== 'IGNORED' && it.tab !== 'TIDAK_LOLOS' && it.tab !== 'MENGUNDURKAN_DIRI') {
      const p = it.tidakLolos;
      tambah(
        'TIDAK_LOLOS',
        false,
        (kelas) =>
          p.boleh ? (
            <button
              onClick={() => setKeluarFor({ ids: [it.id], tahap: it.tab })}
              disabled={sedang}
              className={kelas}
            >
              Tidak lolos
            </button>
          ) : (
            <button disabled title={p.sebab} className={kelas}>
              Tidak lolos
              <span className="mt-0.5 block text-label font-normal text-tinta-redup">{p.sebab}</span>
            </button>
          ),
        'bahaya',
        'keputusan',
      );
    }

    /* DETAIL KANDIDAT — SATU tombol (keputusan 9h butir 4, 30 Oktober 2026),
       menggantikan tiga jalan ke jendela yang sama: "Rincian" di sel tanggal,
       "Rincian lamaran", dan "Ubah data & posisi" di menu ini. Menyunting
       data & posisi = tombol Edit di dalam panelnya. */
    tambah(
      'DETAIL',
      false,
      (kelas) => (
        <button onClick={() => setRincianFor(it.id)} className={kelas}>
          Detail kandidat
        </button>
      ),
      'biasa',
      'rincian',
    );

    /* SUDAH DICEK (putaran 4) — di Inbox tombolnya di samping tombol utama (BagianTabel);
       di Interview kolom Tindakan tidak cukup lebar, jadi butir menu ⋯ yang pertama. */
    if (it.perluDicek && it.tab !== 'BELUM_SCREENING') {
      tambah(
        'SUDAH_DICEK',
        false,
        (kelas) => (
          <button onClick={() => void sudahDicek(it.id)} disabled={sedangDicek === it.id} className={kelas}>
            Sudah dicek
            {it.sebabDicek && <span className="mt-0.5 block text-label font-normal text-tinta-redup">{it.sebabDicek}</span>}
          </button>
        ),
        'biasa',
        'rincian',
      );
    }

    /* MASUKKAN KE BLACKLIST (putaran 4, keputusan pemilik 10.21) — SEMUA tab; jendela
       terisi otomatis, kandidat TIDAK pindah tab. Sejak K2 (4 Desember 2026) untuk SEMUA
       HRD; daftarnya (Pengaturan → Blacklist) tetap admin saja. */
    {
      tambah(
        'DAFTAR_HITAM',
        false,
        (kelas) => (
          <button onClick={() => setDhFor({ lamaranId: it.id, nama: it.applicantName ?? it.applicantEmail })} className={kelas}>
            Masukkan ke blacklist
          </button>
        ),
        'biasa',
        'rincian',
      );
    }

    /* TANDAI SEBAGAI GANDA (R-01, 27 November 2026) — hanya kalau ada calon lamaran utama
       (posisi sama, masih berjalan, tahap sama jauh/lebih jauh). Keterangan utamanya
       ditulis di bawah tulisannya. Kalau belum boleh (sudah punya hasil / sedang
       mengerjakan), butirnya tetap tampil, mati, beserta sebabnya. */
    const utama = it.ganda.utama[0];
    if (utama) {
      tambah(
        'TANDAI_GANDA',
        false,
        (kelas) => (
          <button
            onClick={() => {
              setGandaAwal(null);
              setGandaFor(it);
            }}
            disabled={Boolean(it.ganda.sebab)}
            title={it.ganda.sebab ?? undefined}
            className={`${kelas} !bg-amber-50 hover:!bg-amber-100`}
          >
            <span className="block font-semibold text-amber-800">Tandai sebagai ganda</span>
            <span className="mt-0.5 block text-label font-normal text-amber-800">
              {it.ganda.utama.length > 1
                ? `${it.ganda.utama.length} lamaran setara · pilih di jendela berikutnya`
                : `dari lamaran ${tanggalPendekWib(utama.receivedAt)} · ${utama.posisi ?? 'posisi —'} · ${tabLamaranLabel[utama.tab].text}`}
            </span>
            {it.ganda.sebab && <span className="mt-0.5 block text-label font-normal text-tinta-redup">{it.ganda.sebab}</span>}
            {!it.ganda.sebab && it.ganda.catatan && (
              <span className="mt-0.5 block text-label font-normal text-amber-800">{it.ganda.catatan}</span>
            )}
          </button>
        ),
        'biasa',
        'rincian',
      );
    }

    return daftar;
  }

  /** "Sudah dicek" (putaran 4): tercatat siapa & kapan; baris keluar dari chip, kapsul tetap. */
  async function sudahDicek(id: string) {
    setSedangDicek(id);
    setError(null);
    const res = await fetchAtauGagal(`/api/hrd/lamaran/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SUDAH_DICEK' }),
    });
    setSedangDicek(null);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.message ?? 'Tanda "Sudah dicek" gagal disimpan.');
      return;
    }
    setMenuFor(null);
    router.refresh();
  }

  /** Pecahan `tindakanBaris()`: satu tombol utama untuk baris, sisanya ke menu ⋯. */
  function pisahTindakan(it: LamaranItem) {
    const daftar = tindakanBaris(it);
    const utama = daftar.find((b) => b.utama) ?? null;
    return { utama, lain: daftar.filter((b) => b !== utama) };
  }

  const rincianLamaran = items.find((i) => i.id === rincianFor) ?? null;

  // --- Jendela tinjauan jawaban screening ---
  //
  // Isinya dibaca saat jendelanya DIBUKA, bukan ikut dimuat bersama daftar
  // lamaran: satu jawaban memuat seluruh pertanyaan beserta isiannya, dan
  // memuat itu untuk 300 lamaran berarti mengirim ratusan jawaban ke browser
  // yang hampir semuanya tidak akan dibuka siapa pun.
  const [tinjauFor, setTinjauFor] = useState<string | null>(null);
  const [tinjauBaris, setTinjauBaris] = useState<BarisJawaban | null>(null);
  const [tinjauError, setTinjauError] = useState<string | null>(null);

  async function bukaTinjauan(screeningId: string) {
    setTinjauFor(screeningId);
    setTinjauBaris(null);
    setTinjauError(null);
    const res = await fetchAtauGagal(`/api/hrd/screening/jawaban/${screeningId}`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setTinjauError(json.message ?? 'Gagal membaca jawabannya.');
      return;
    }
    const json = await res.json();
    setTinjauBaris(json.baris as BarisJawaban);
  }

  // --- Jendela tinjauan HASIL PSIKOTES ---
  //
  // Menggantikan tautan yang MEMBAWA HRD KELUAR ke halaman sesi. Meninjau
  // setumpuk hasil adalah pekerjaan berturut-turut: begitu halamannya
  // berpindah, antrean yang sedang dikerjakan hilang dan orang berikutnya harus
  // dicari lagi dari awal. Alasan memuatnya saat dibuka sama dengan di atas.
  const [hasilFor, setHasilFor] = useState<string | null>(null);
  /** Lembar Kandidat: jendela Tinjau hasil dibuka langsung di tab Penilaian interview. */
  const [hasilKeNilai, setHasilKeNilai] = useState(false);
  /** Dibuka dari Detail kandidat → langsung di tab Formulir data diri (26 Nov 2026). */
  const [hasilKeForm, setHasilKeForm] = useState(false);
  const [hasilSesi, setHasilSesi] = useState<HasilSesi | null>(null);
  const [hasilError, setHasilError] = useState<string | null>(null);
  /**
   * Tab tempat jendela hasil dibuka — yang menentukan tombol keputusannya
   * hidup atau tidak (29 Agustus 2026).
   *
   * Dicatat saat tombolnya ditekan, bukan disimpulkan ulang dari isi hasilnya:
   * yang tahu orang ini sedang di tahap mana `tahapLamaran()`, dan aturan yang
   * ditulis dua kali pasti menyimpang.
   */
  const [hasilTab, setHasilTab] = useState<TabLamaran | null>(null);
  /**
   * Aturan tombol keputusan yang dihitung ulang server SAAT jendela dibuka
   * (A5, 20 November 2026). Baris tabel membawa aturan dari saat halamannya
   * dimuat — kandidat yang baru menyelesaikan tesnya terbaca "sedang
   * mengerjakan" dan tombolnya mati sampai halaman dimuat ulang. Kosong =
   * route belum mengirimnya; jatuh ke aturan baris.
   */
  const [hasilKeputusan, setHasilKeputusan] = useState<{
    tes: { pindah: BolehKeputusan; cadangkan: BolehKeputusan };
    tidakLolos: PilihanTidakLolos;
    /** Segar dari server: "Tambahkan tes teknis ke link" menggantikan Pindahkan. */
    tambahTesTeknis?: boolean;
  } | null>(null);

  async function bukaHasil(sessionId: string, dariTab: TabLamaran, keNilai = false, keForm = false) {
    setHasilFor(sessionId);
    setHasilTab(dariTab);
    setHasilKeNilai(keNilai);
    setHasilKeForm(keForm);
    setHasilSesi(null);
    setHasilKeputusan(null);
    setHasilError(null);
    const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}/hasil`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setHasilError(json.message ?? 'Gagal membaca hasil testnya.');
      return;
    }
    const json = await res.json();
    setHasilSesi(json.hasil as HasilSesi);
    const k = json.keputusan;
    if (k && typeof k === 'object' && k.tes && k.tidakLolos) setHasilKeputusan(k as NonNullable<typeof hasilKeputusan>);
    // Baris tabelnya ikut disegarkan: yang terbaca di jendela dan di baris
    // (tombol utama, lencana keadaan) tidak boleh berselisih.
    router.refresh();
  }

  // --- Jendela penjadwalan interview ---
  /** Jendela jadwal 9j (Tahap 5–6): atur (1..N), jadwalkan ulang, kirim ulang undangan. */
  const [jadwalBaru, setJadwalBaru] = useState<{ sasaran: SasaranJadwal[]; posisi: string | null } | null>(null);
  const [ulangFor, setUlangFor] = useState<LamaranItem | null>(null);
  const [kirimUlangFor, setKirimUlangFor] = useState<LamaranItem | null>(null);
  const posisiDari = (it: LamaranItem) => {
    const l = lowongan.find((x) => x.id === it.positionId);
    return l ? sebutanPosisi({ name: l.name, jabatan: l.jabatan, posisi: l.posisi }, null).teks : null;
  };
  /** Pop-up "Pindahkan ke Lolos CV" (20 Oktober 2026) — 1 atau banyak. */
  const [pindahFor, setPindahFor] = useState<string[] | null>(null);
  /**
   * Penegasan "Cadangan" massal (27 Oktober 2026, permintaan HRD): dulu langsung
   * jalan untuk semua yang dicentang — mudah salah centang. Menyebut nama-namanya.
   */
  const [tanyaCadangan, setTanyaCadangan] = useState<{ id: string; nama: string }[] | null>(null);
  /** Jendela kirim prescreening / link psikotes (20 Oktober 2026). */
  const [kirimFor, setKirimFor] = useState<{
    jenis: 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA' | 'UJIAN';
    ids: string[];
    /** Link BARU untuk sesi yang sudah ada — sesudah Ganti link / Buat link baru (`GANTI_LINK` / `RELINK`). */
    ulang?: { nama: string };
    /** Tes teknis barusan ditambahkan ke link lama (24 November 2026). */
    tesTeknis?: { nama: string };
    /** Kirim ULANG link yang SAMA lewat WhatsApp, dari jendela "Link tes" (27 Nov 2026). */
    sama?: boolean;
  } | null>(null);
  /** Penegasan "Buat link baru…" di menu ⋯ tab Psikotes (putaran 3). */
  const [relinkFor, setRelinkFor] = useState<LamaranItem | null>(null);
  const [alamatLainFor, setAlamatLainFor] = useState<{ it: LamaranItem; alamat: string[] } | null>(null);
  const [relinkSibuk, setRelinkSibuk] = useState(false);
  const [relinkGalat, setRelinkGalat] = useState<string | null>(null);
  /** Jendela "Ubah tes" (12 November 2026) — link tetap sama. */
  const [sesuaikanFor, setSesuaikanFor] = useState<{
    lamaranId: string;
    sesiId: string;
    nama: string;
    item: LamaranItem;
  } | null>(null);
  /**
   * Penegasan "Loloskan ke Psikotes" (keputusan 9g) — satu
   * jendela untuk tombol baris DAN aksi massal; bedanya cuma jumlah kandidat.
   */
  const [tanyaPindah, setTanyaPindah] = useState<string[] | null>(null);
  /** Pindahkan ke Interview / Cadangkan atas hasil tes, massal (9g) — tab Psikotes. */
  const [tanyaKeputusanTes, setTanyaKeputusanTes] = useState<{ jenis: 'INTERVIEW' | 'RESERVE'; ids: string[] } | null>(null);
  /** "Pindahkan ke Offering" massal di tab Interview (9j butir 3 & 9). */
  const [tanyaOffering, setTanyaOffering] = useState<string[] | null>(null);
  /** Putaran 6: penegasan tingkat 1 DI BARIS (tanpa pop-up). */
  /** Putaran 6: tingkat 1 di KAKI jendela kirim massal lama (ujian tulis / undangan interview). */
  const [tanyaKakiMassal, setTanyaKakiMassal] = useState<null | 'UJIAN' | 'UNDANGAN'>(null);
  const [tanyaBaris, setTanyaBaris] = useState<{ id: string; jenis: 'PINDAH_PSIKOTES' | 'TIDAK_HADIR' | 'KIRIM_ULANG'; sid?: string } | null>(null);
  /** Jendela Tidak lolos dengan pilihan kabar (20 Oktober 2026). */
  /**
   * `alasanAwal` = catatan yang sudah diketik di jendela Tinjau jawaban /
   * Tinjau hasil (21 Oktober 2026), yang membuka jendela ini dari dalamnya —
   * dan ikut ditutup begitu penolakannya tercatat.
   */
  const [keluarFor, setKeluarFor] = useState<{
    ids: string[];
    tahap: TabLamaran;
    alasanAwal?: string;
    /** Massal: yang tidak memenuhi syarat — "nama: sebab", tidak ikut dikirim (9g). */
    dilewati?: string[];
  } | null>(null);
  /** Jendela Mengundurkan diri. */
  const [mundurFor, setMundurFor] = useState<LamaranItem | null>(null);
  const [tolakTawaranFor, setTolakTawaranFor] = useState<LamaranItem | null>(null);
  const [batalTolakFor, setBatalTolakFor] = useState<LamaranItem | null>(null);
  /**
   * T024: lamaran yang baru dikirimi lewat jendela kirim. Selama tabel belum
   * segar (router.refresh ±beberapa detik), barisnya berbunyi "Terkirim" dan
   * tombol kirimnya tidak ditawarkan lagi. Dikosongkan begitu data baru tiba.
   */
  const [baruTerkirim, setBaruTerkirim] = useState<Set<string>>(new Set());
  useEffect(() => {
    setBaruTerkirim((s) => (s.size === 0 ? s : new Set()));
  }, [items]);
  /** Jendela Cadangan — di tahap mana pun (21 Oktober 2026). */
  const [cadanganFor, setCadanganFor] = useState<LamaranItem | null>(null);
  /**
   * Antrean WhatsApp — disimpan DI SINI, bukan di jendelanya: menutup jendela
   * tidak menghilangkan antrean (keputusan HRD bagian 6).
   *
   * Sejak H7b (21 Oktober 2026) isinya SELALU dibaca dari server
   * (`muatAntrean()`): saat halaman dipasang, setiap kali antrean baru
   * disiapkan, dan setiap kali jendelanya dibuka lagi. Memori layar cuma
   * menyimpan yang tidak dimiliki server — "Dibuka jam" sesi ini, teks
   * prescreening WA yang disunting sekali pakai, dan butir yang tidak pernah
   * masuk antrean (nomor tidak terbaca). Dulu antrean di memori tidak pernah
   * dicocokkan ulang, jadi kandidat yang sudah ditolak tetap ditawari "Buka
   * WhatsApp" berisi link mati (S1), dan antrean baru menimpa yang belum
   * selesai (S1b).
   */
  const [antrean, setAntrean] = useState<Antrean | null>(null);
  /** T05: tanda "Nomor sama" untuk butir antrean yang barisnya tidak ada di halaman ini. */
  const [nomorSamaAntrean, setNomorSamaAntrean] = useState<Record<string, NomorSama>>({});
  const [antreanTerbuka, setAntreanTerbuka] = useState(false);
  const antreanRef = useRef<Antrean | null>(null);
  antreanRef.current = antrean;
  /**
   * Antrean DIPISAH PER TAB di layar (10 November 2026, permintaan HRD). Butir
   * yang baru disiapkan ditandai tab yang sedang dibuka; butir dari server lewat
   * `tabAntrean()`. Server tetap menyimpan satu antrean per akun.
   */
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const diTabIni = (b: ButirAntrean) => (b.tab ?? tab) === tab;
  const butirTab = antrean?.butir.filter(diTabIni) ?? [];
  const antreanTab: Antrean | null = antrean && butirTab.length > 0 ? { ...antrean, butir: butirTab } : null;
  // T13 (23 November 2026, keputusan pemilik): pengingat antrean tab LAIN (T018)
  // dibuang — satu sub-tab hanya menampilkan antreannya sendiri. Tombolnya mirip
  // tombol antrean tab ini tapi memindahkan halaman, dan itu membingungkan.
  const [antreanMemuat, setAntreanMemuat] = useState(false);

  /**
   * Tabel disegarkan saat tab peramban kembali terlihat (A5, 20 November 2026).
   * Aturan tombol tiap baris dihitung server saat halaman dimuat; HRD yang
   * kembali dari tab lain (kandidat baru saja menyelesaikan tesnya) melihat
   * tombol yang mati sampai menekan F5.
   *
   * Paling sering sekali per 60 detik, dan TIDAK selagi ada yang sedang
   * dikerjakan: jendela atau menu terbuka, tindakan massal / antrean berjalan,
   * atau kursor di kotak isian. Segarnya sendiri tidak membuang state layar,
   * tapi baris yang bergeser di bawah menu atau jendela yang terbuka membuat
   * orang menindak baris yang salah.
   */
  const sibukRef = useRef(false);
  sibukRef.current = Boolean(menuFor || massalBusy || busy || antreanMemuat || antreanTerbuka);
  useEffect(() => {
    let terakhir = Date.now();
    const segarkan = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - terakhir < 60_000) return;
      if (sibukRef.current) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const aktif = document.activeElement;
      if (aktif instanceof HTMLInputElement || aktif instanceof HTMLTextAreaElement || aktif instanceof HTMLSelectElement) return;
      if (aktif instanceof HTMLElement && aktif.isContentEditable) return;
      terakhir = Date.now();
      router.refresh();
    };
    document.addEventListener('visibilitychange', segarkan);
    return () => document.removeEventListener('visibilitychange', segarkan);
  }, [router]);

  const muatAntrean = useCallback(async (tambahan: ButirAntrean[] = []) => {
    setAntreanMemuat(true);
    try {
      await muatAntreanIsi(tambahan);
    } finally {
      setAntreanMemuat(false);
    }
  }, []);
  const muatAntreanIsi = async (tambahan: ButirAntrean[] = []) => {
    const baru = tambahan.map((b) => ({ ...b, tab: b.tab ?? tabRef.current, baru: true }));
    const lama = [...(antreanRef.current?.butir ?? []), ...baru];
    // Kandidat yang BARU disiapkan tampil seketika (review HRD 9 Desember 2026) —
    // dulu jendela terbuka dengan butir lama saja sampai server menjawab, dan
    // orang yang barusan ditambahkan seolah tidak masuk antrean. Pemeriksaan
    // server di bawah tetap menimpa isinya.
    if (baru.length > 0) {
      setAntrean({ judul: 'Antrean WhatsApp', butir: lama });
      antreanRef.current = { judul: 'Antrean WhatsApp', butir: lama };
    }
    const kenal = lama.map((b) => b.kirimanId).filter((id): id is string => Boolean(id));
    const json = (await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ANTREAN', kenal }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)) as { butir?: ButirAntreanTersimpan[]; dilewati?: { kirimanId: string; alasan: string }[]; nomorSama?: Record<string, NomorSama> } | null;
    if (!json) {
      // Server tidak terjangkau: yang di memori dipertahankan apa adanya, dan
      // setiap butir tetap diperiksa server saat "Siapkan pesan" ditekan.
      // `lama` sudah memuat butir baru (dipasang seketika di atas).
      if (baru.length > 0) setAntrean({ judul: 'Antrean WhatsApp', butir: lama });
      return;
    }
    if (json.nomorSama) setNomorSamaAntrean(json.nomorSama);
    const dariServer = new Map((json.butir ?? []).map((b) => [b.kirimanId, b]));
    const dilewati = new Map((json.dilewati ?? []).map((d) => [d.kirimanId, d.alasan]));
    const hasil: ButirAntrean[] = [];
    const sudah = new Set<string>();
    for (const b of lama) {
      if (b.kirimanId && sudah.has(b.kirimanId)) continue;
      if (b.kirimanId) sudah.add(b.kirimanId);
      if (!b.kirimanId || b.dibukaPada) {
        hasil.push(b);
        continue;
      }
      const s = dariServer.get(b.kirimanId);
      if (s) {
        // Teks bertautan dari memori DIBUANG — harus disiapkan ulang, karena
        // keadaan kandidat bisa berubah sejak ia disusun.
        hasil.push({ ...b, e164: s.e164, tampil: s.tampil, teks: null, alasan: null, tab: tabAntrean(s.jenis, s.tahap) });
        dariServer.delete(b.kirimanId);
      } else if (dilewati.get(b.kirimanId) === ALASAN_TERGANTIKAN) {
        // Digantikan butir yang lebih baru untuk orang yang sama: tidak ditampilkan
        // (review HRD #4) — penggantinya ikut termuat dari server di bawah.
        continue;
      } else {
        hasil.push({ ...b, teks: null, alasan: dilewati.get(b.kirimanId) ?? 'Sudah tidak ada di antrean.' });
      }
    }
    for (const s of dariServer.values()) {
      hasil.push({
        kirimanId: s.kirimanId,
        lamaranId: s.lamaranId,
        jenis: s.jenis,
        nama: s.nama,
        posisi: s.posisi,
        tampil: s.tampil,
        e164: s.e164,
        teks: null,
        dibukaPada: null,
        alasan: null,
        tab: tabAntrean(s.jenis, s.tahap),
      });
    }
    setAntrean(hasil.length > 0 ? { judul: 'Antrean WhatsApp', butir: hasil } : null);
  };
  /** Dipasang sekali: antrean yang belum selesai dari muat sebelumnya. */
  useEffect(() => {
    void muatAntrean();
  }, [muatAntrean]);
  /**
   * T018: `?antrean=1` (dari notifikasi kirim atau tautan antrean tab lain)
   * langsung membuka jendela antrean tab ini. Dibaca dari alamat, bukan saat
   * dipasang: berpindah tab tidak memasang ulang komponen ini.
   */
  const mintaAntrean = useSearchParams().get('antrean') === '1';
  useEffect(() => {
    if (mintaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
  }, [mintaAntrean, tab, muatAntrean]);

  /**
   * Pengiriman berurutan yang TERPUTUS di tengah — tab ditutup, peramban mati,
   * koneksi putus (H7b, temuan S5). Jendela kirim meninggalkan catatan
   * (`catatan-kirim.ts`) selama perulangannya berjalan; kalau catatan itu masih
   * ada saat halaman ini dibuka, SERVER ditanya siapa yang sudah diproses, lalu
   * layar menyebut siapa yang sudah dan belum. Yang belum tetap "belum
   * dikirim" — tidak ada yang ditulis di sini.
   */
  const [terputus, setTerputus] = useState<{
    catatan: CatatanKirim;
    sudah: string[];
    belum: { id: string; nama: string }[];
  } | null>(null);
  useEffect(() => {
    // Masih berjalan, atau tersimpan dan dilanjutkan otomatis (B1): bukan terputus.
    if (bacaKiriman().some((k) => !k.hasil) || adaKirimanTersimpan()) return;
    const catatan = bacaCatatanKirim();
    if (!catatan || catatan.kandidat.length === 0) return;
    let batal = false;
    void fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'STATUS_KIRIM',
        jenis: catatan.jenis,
        lamaranIds: catatan.kandidat.map((k) => k.id).slice(0, 200),
        sejak: catatan.mulai,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { diproses?: string[] } | null) => {
        if (batal || !json?.diproses) return;
        const sudah = new Set(json.diproses);
        setTerputus({
          catatan,
          sudah: catatan.kandidat.filter((k) => sudah.has(k.id)).map((k) => k.nama),
          belum: catatan.kandidat.filter((k) => !sudah.has(k.id)),
        });
      })
      .catch(() => null);
    return () => {
      batal = true;
    };
  }, []);
  /** Perpanjang link (9h, 30 Oktober 2026) — sesi tes atau tautan /s/. */
  /** Jendela "Siapkan penawaran" (UX5) — hanya untuk penawaran yang belum tercatat. */
  const [penawaranFor, setPenawaranFor] = useState<LamaranItem | null>(null);
  /** Jendela "Catat masuk kerja" (review HRD 9 Desember 2026) — penawaran yang sudah diterima. */
  const [masukKerjaFor, setMasukKerjaFor] = useState<LamaranItem | null>(null);
  const [perpanjangFor, setPerpanjangFor] = useState<{
    sasaran: SasaranPerpanjang;
    nama: string;
    tenggatLama: string | null;
  } | null>(null);

  /**
   * "Cek nama" di jendela kirim (26 Oktober 2026): penerima yang namanya tampak
   * seperti nama akun email. Aturannya `perluCekNama()` — sama dengan lencana
   * di kolom Pelamar.
   */
  function cekNamaUntuk(ids: (string | null | undefined)[]): { id: string; nama: string }[] {
    return ids
      .map((id) => items.find((i) => i.id === id))
      .filter((i): i is LamaranItem => Boolean(i))
      .filter((i) => perluCekNama({ nama: i.applicantName, email: i.applicantEmail, namaDicek: i.namaDicek }))
      .map((i) => ({ id: i.id, nama: i.applicantName || i.applicantEmail }));
  }
  /** Tautan "Ubah data": jendela kirim ditutup, Ubah data lamaran itu dibuka. */
  function ubahDataDariKirim(id: string) {
    setKirimFor(null);
    setKeluarFor(null);
    setRincianFor(id);
    setSunting(true);
  }
  /** T05: tanda "Nomor sama" per penerima jendela kirim — dari baris halaman ini. */
  function nomorSamaUntukIds(ids: (string | null | undefined)[]): Record<string, NomorSama> {
    const hasil: Record<string, NomorSama> = {};
    for (const id of ids) {
      const n = id ? items.find((i) => i.id === id)?.nomorSama : null;
      if (id && n) hasil[id] = n;
    }
    return hasil;
  }
  function peringatanCekNama(ids: (string | null | undefined)[]) {
    const d = cekNamaUntuk(ids);
    return d.length > 0 ? <PeringatanCekNama daftar={d} ubahData={ubahDataDariKirim} /> : null;
  }


  /**
   * Jendela "Lihat link tes" — MENAMPILKAN ULANG yang sudah ada.
   *
   * Isinya dibaca saat tombolnya ditekan, bukan ikut dimuat bersama daftar.
   * Bukan soal ukuran data: link tes semacam kunci, dan yang tidak pernah
   * dikirim ke browser tidak bisa terbaca dari sumber halaman oleh siapa pun
   * yang kebetulan membukanya.
   */
  /** Jendela "Link tes" (mockup M-04). */
  const [linkTesFor, setLinkTesFor] = useState<{ it: LamaranItem; perpanjang: boolean; kirimUlang: boolean } | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [linkIsi, setLinkIsi] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkTersalin, setLinkTersalin] = useState(false);
  const [linkJenis, setLinkJenis] = useState<'tes' | 'prescreening'>('tes');
  const [linkTenggat, setLinkTenggat] = useState<string | null>(null);

  const linkLamaran = items.find((i) => i.id === linkFor) ?? null;

  /**
   * Mengirim ulang undangan tes ke alamat yang TERKINI.
   *
   * **Sejak 8 September 2026 ada jendela penegasannya**, sama seperti seluruh
   * tombol yang mengirim surat — keputusan HRD. Catatan lama di sini ("tanpa
   * jendela penegasan: tindakannya tidak bisa merusak apa pun") masih benar
   * soal LINK-nya: yang lama dipakai lagi, tidak ada yang diterbitkan dan tidak
   * ada yang dimatikan. Yang tidak dijawabnya adalah alamatnya — dan tombol ini
   * dipakai justru karena alamatnya pernah salah. Jendelanya menyebut alamat
   * tujuan sebelum suratnya berangkat; itu satu-satunya tempat salah ketik yang
   * domainnya benar masih bisa ketahuan.
   *
   * Hasilnya DISEBUTKAN beserta alamat tujuannya. Itu bagian yang penting:
   * tombol ini dipakai justru karena alamatnya pernah salah, jadi yang perlu
   * dibaca HRD bukan "berhasil" melainkan *ke mana* perginya.
   */
  async function kirimUlangUndangan(it: LamaranItem, tetapKirim = false) {
    if (!it.testSessionId) return;
    setBusy(`ulang-${it.id}`);
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'KIRIM_ULANG_UNDANGAN', ...(tetapKirim ? { tetapKirim: true } : {}) }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : { message: PESAN_KONEKSI_PUTUS };
    setBusy(null);

    // T002: link yang sama pernah terkirim ke alamat lain → HRD menegaskan
    // atau memakai Ganti link (admin). Server yang memutuskan, layar bertanya.
    if (res?.status === 409 && json.code === 'LINK_PERNAH_KE_ALAMAT_LAIN' && Array.isArray(json.alamat)) {
      setAlamatLainFor({ it, alamat: json.alamat as string[] });
      return;
    }
    if (!res?.ok) {
      setError(json.message ?? 'Gagal mengirim ulang undangannya.');
      return;
    }
    if (json.terkirim) {
      setNotice(
        `Undangan tes dikirim ulang ke ${json.tujuan}. Linknya tetap yang lama, jadi kedua surat membuka tes yang sama.`,
      );
    } else {
      setError(
        `Undangan ke ${json.tujuan} masih gagal terkirim. ${json.alasan ?? ''} Kirim ulang dari “Surat belum terkirim”.`,
      );
    }
    router.refresh();
  }

  /**
   * Menyesuaikan tes sesi dengan paket lowongannya — lewat JENDELA, bukan
   * langsung (keputusan HRD 21 Oktober 2026).
   *
   * Sejak keputusan itu penyesuaian menerbitkan LINK BARU dan mematikan yang
   * lama, jadi jendelanya menyebut apa yang berubah dan menuntut HRD menyatakan
   * akan memberi tahu kandidat. Sesudah berhasil, jendela kirim bersama terbuka
   * untuk link barunya (`ulang`).
   */
  function sesuaikanTes(it: LamaranItem) {
    if (!it.testSessionId) return;
    setError(null);
    setNotice(null);
    setSesuaikanFor({
      lamaranId: it.id,
      sesiId: it.testSessionId,
      nama: it.applicantName ?? it.applicantEmail,
      item: it,
    });
  }

  /**
   * "Salin link" — link tes (sesi) atau, kalau `tautanId` disebut, link
   * prescreening `/s/` (10 November 2026). Tenggat tidak disentuh.
   */
  async function bukaJendelaLink(it: LamaranItem, tautanId?: string) {
    setLinkFor(it.id);
    setLinkJenis(tautanId ? 'prescreening' : 'tes');
    setLinkIsi(null);
    setLinkTenggat(null);
    setLinkError(null);
    setLinkTersalin(false);

    if (!tautanId && !it.testSessionId) {
      setLinkError('Lamaran ini belum punya sesi tes.');
      return;
    }
    // POST, bukan GET: pembukaannya DICATAT (review_logs / catatan_pengaturan).
    // Link bisa dipakai mengerjakan tes atas nama orang lain, jadi pertanyaan
    // "siapa yang pernah membukanya" harus tetap bisa dijawab kemudian.
    const res = await fetchAtauGagal(tautanId ? `/api/hrd/screening/tautan/${tautanId}` : `/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LIHAT_LINK' }),
    }, PESAN_KONEKSI_PUTUS);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLinkError(json.message ?? 'Gagal membaca linknya.');
      return;
    }
    setLinkIsi(String(json.link));
    setLinkTenggat(json.expiresAt ? String(json.expiresAt) : null);
  }

  /** Kirim tautan ujian massal, dari tab Tes teknis. Lewat email saja. */
  const [ujianMassalFor, setUjianMassalFor] = useState<string[] | null>(null);
  /**
   * Sesi yang hasilnya akan dikirim ke user, massal. Berisi `testSessionId` —
   * bukan id lamaran seperti tindakan massal lain, karena yang dikirimi hasil
   * adalah SESI TES-nya.
   */
  const [hasilMassalFor, setHasilMassalFor] = useState<string[] | null>(null);
  const [ujianMassalHari, setUjianMassalHari] = useState(batasWaktu.linkAplikasi);
  /** Kirim undangan interview massal, dari tab Interview. Lewat email saja. */
  const [undanganMassalFor, setUndanganMassalFor] = useState<string[] | null>(null);
  const [undanganMassalHari, setUndanganMassalHari] = useState(batasWaktu.formulir);

  /**
   * Daftar pilihan posisi — SATU dropdown, urut menurut sebutannya.
   *
   * Kotak penyaring jenjang dibuang 31 Agustus 2026: sejak nama lowongan
   * dihitung dari jenjang + posisi, satu barisnya sudah menyebut keduanya
   * sekaligus, jadi penyaringnya cuma menambah satu ketukan tanpa menambah satu
   * keterangan pun. Urutan menurut sebutannya mengelompok sendiri menurut
   * jenjang, karena jenjangnya ada di depan nama.
   *
   * Lowongan yang belum dirinci tetap ikut, di bawah namanya sendiri —
   * menyembunyikannya berarti sebagian besar daftar lama hilang dari layar tanpa
   * ada yang menyebutkan ke mana.
   */
  const lowonganTerurut = [...lowongan].sort((a, b) =>
    sebutanLowongan(a).localeCompare(sebutanLowongan(b), 'id-ID'),
  );

  /**
   * Mencocokkan ketikan bebas ke satu lowongan, untuk memilihkan lebih dulu.
   *
   * Hanya menyamakan besar-kecil huruf dan spasi berlebih — persis seperti
   * `slugPosisi()` di server. Perbedaan yang lebih jauh ("Staff IT" versus "IT
   * Support") sengaja TIDAK disatukan mesin: hanya orang yang tahu keduanya
   * sama, dan tebakan yang salah di sini menetapkan naskah serta paket tes yang
   * keliru untuk orang itu.
   */
  /**
   * Sebutan posisi satu lamaran — untuk naskah surat & pesan WhatsApp.
   *
   * Fungsi yang SAMA dengan yang dipakai kolom di tabel (`sebutanPosisi()`).
   * Kalau naskah suratnya menyusun sendiri dari `positionApplied`, kandidat yang
   * dimasukkan lewat "Ketik manual" tidak punya ketikan apa pun — dan pesannya
   * berangkat tanpa menyebut posisi sama sekali, tanpa error.
   */
  function sebutanUntuk(o: { positionId: string | null; positionApplied: string | null }): string {
    const low = o.positionId ? (lowongan.find((l) => l.id === o.positionId) ?? null) : null;
    return (
      sebutanPosisi(
        low ? { name: low.name, jabatan: low.jabatan, posisi: low.posisi } : null,
        o.positionApplied,
      ).teks ?? ''
    );
  }

  function cocokLowongan(nama: string | null): LowonganPilihan | null {
    if (!nama) return null;
    const kunci = samakan(nama);
    if (!kunci) return null;
    return (
      lowongan.find((l) => samakan(l.name) === kunci) ??
      lowongan.find((l) => l.posisi !== null && samakan(l.posisi) === kunci) ??
      null
    );
  }

  /**
   * Bahan pemilih lowongan per kandidat — SATU penyusun untuk "Pindahkan ke
   * Lolos CV" dan "Tidak lolos" di Inbox (26 Oktober 2026). Lowongan ditutup
   * tidak diusulkan (M1): yang cocok dengan subjek tapi sudah ditutup dibaca
   * sebagai "tidak ada di daftar".
   */
  function kandidatPemetaan(i: LamaranItem): KandidatPemetaan {
    const ketikan = i.positionApplied ?? usulanPosisi(i.subject);
    const cocok = cocokLowongan(ketikan);
    const usulan = cocok && !lowonganDitutup(cocok) ? cocok : null;
    return {
      id: i.id,
      nama: i.applicantName ?? i.applicantEmail,
      subjek: i.subject,
      positionIdTercatat: i.positionId,
      usulanPositionId: usulan?.id ?? null,
      ketikanTakCocok: usulan ? null : ketikan || null,
    };
  }

  /** Aksi atas SESI dari baris (tab Interview, 9j): tanda tidak hadir. Pola `act()`. */
  async function aksiSesi(id: string, sessionId: string, body: Record<string, unknown>, kabar: string) {
    setBusy(id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setBusy(null);
    if (!res || !res.ok) {
      setError(json.message ?? PESAN_GAGAL_TINDAKAN);
      return;
    }
    setNotice(kabar);
    router.refresh();
  }

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    setNotice(null);
    const res = await fetchAtauGagal(`/api/hrd/lamaran/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_TINDAKAN);
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  /**
   * Menjalankan satu tindakan untuk banyak lamaran sekaligus.
   *
   * **Satu permintaan per lamaran, berurutan, bukan satu permintaan untuk
   * semuanya.** Dua sebabnya:
   *
   *  - Menandai tidak lolos bisa mengirim surat. Dua belas surat lewat SMTP
   *    dalam satu permintaan butuh beberapa menit — jauh melewati batas umur
   *    function di Vercel, dan yang terpotong di tengah meninggalkan sebagian
   *    orang tertandai tanpa surat, sebagian bersurat tanpa tanda.
   *  - Kalau satu baris gagal, sisanya tetap jalan, dan yang gagal disebut
   *    namanya. Satu permintaan borongan hanya bisa berhasil atau gagal
   *    seluruhnya.
   *
   * Kemajuannya ditampilkan karena dua belas pengiriman berurutan memang lambat,
   * dan layar yang diam membuat orang menekan tombolnya dua kali.
   */
  async function massal(
    ids: string[],
    /** Satu badan untuk semua, atau per kandidat (pop-up Pindahkan — posisi per orang). */
    body: Record<string, unknown> | ((id: string) => Record<string, unknown>),
    kabar: (n: number) => string,
    /** Route per kandidat — bawaannya route lamaran; keputusan hasil tes memakai route sesi (DECIDE). */
    alamat: (id: string) => string = (id) => `/api/hrd/lamaran/${id}`,
    /** Sudah ditolak aturan sebelum dikirim ("nama: sebab") — ikut ringkasan "dilewati". */
    dilewatiAwal: string[] = [],
  ) {
    setError(null);
    setDilewati(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });
    // T022: nama kembar di ringkasan diberi email supaya bisa dibedakan.
    const namaMassal = new Map(
      bedakanNamaKembar(
        ids.map((id) => {
          const it = items.find((x) => x.id === id);
          return { id, nama: it?.applicantName ?? it?.applicantEmail ?? id, email: it?.applicantEmail ?? null };
        }),
        (x) => x.email,
      ).map((x) => [x.id, x.nama]),
    );
    const contoh = ids.length > 0 ? (typeof body === 'function' ? body(ids[0]) : body) : {};
    const judul =
      contoh.action === 'LOLOS_CV'
        ? 'Memindahkan ke Lolos CV'
        : contoh.action === 'CADANGAN' || contoh.decision === 'RESERVE'
          ? 'Mencadangkan kandidat'
          : contoh.action === 'PINDAH_OFFERING'
            ? 'Memindahkan ke Offering'
            : 'Memindahkan kandidat';
    const kid = mulaiLacak(judul, ids.length);

    /**
     * TIGA sekaligus, bukan satu per satu (22 September 2026, permintaan HRD).
     *
     * Tiap permintaan tetap satu lamaran — alasan di atas tidak berubah — yang
     * berubah cuma berapa yang berjalan bersamaan. Menolak 30 orang dulu
     * menunggu 30 surat berurutan; sekarang kira-kira sepertiganya. Batas
     * kirim hosting (200 surat/jam) masih jauh.
     *
     * Tidak lebih dari tiga: yang dipertaruhkan server email yang sama dengan
     * sistem Infarm lain, dan terlalu banyak sambungan sekaligus lebih mudah
     * ditolak di tengah jalan.
     */
    // "Dilewati" (keputusan 9g, 30 Oktober 2026) = server menolak karena aturan
    // (409) — kandidatnya memang tidak memenuhi syarat. "Gagal" = sisanya
    // (jaringan, galat server): yang itu perlu diulang, yang dilewati tidak.
    const gagal: string[] = [];
    const dilewati: string[] = [...dilewatiAwal];
    let selesai = 0;
    let berikut = 0;
    // "Server sedang sibuk" = aksinya dibatalkan utuh oleh server, jadi aman diulang
    // (7 Desember 2026). Diulang SATU per satu dengan jeda, sesudah yang lain selesai —
    // yang dicatat gagal hanya yang tetap sibuk sesudah itu.
    const sibuk: string[] = [];
    const kerjakan = async (id: string, terakhir: boolean) => {
      const res = await fetch(alamat(id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(typeof body === 'function' ? body(id) : body),
      }).catch(() => null);
      if (!res || !res.ok) {
        const json = res ? await res.json().catch(() => ({})) : {};
        if (!terakhir && json.message === PESAN_SERVER_SIBUK) return false;
        (res?.status === 409 ? dilewati : gagal).push(
          `${namaMassal.get(id) ?? id}: ${json.message ?? (res ? 'gagal' : 'jaringan terputus')}`,
        );
      }
      selesai += 1;
      setMassalBusy({ selesai, total: ids.length });
      majukanLacak(kid, selesai);
      return true;
    };
    const pekerja = async () => {
      while (berikut < ids.length) {
        // Hentikan di notifikasi: kandidat berikutnya tidak diambil.
        if (harusBerhentiLacak(kid)) return;
        const id = ids[berikut++];
        if (!(await kerjakan(id, false))) sibuk.push(id);
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, ids.length) }, pekerja));
    for (const id of sibuk) {
      for (let ke = 1; ke <= 2; ke++) {
        if (harusBerhentiLacak(kid)) break;
        await new Promise((r) => setTimeout(r, 1500 * ke));
        if (await kerjakan(id, ke === 2)) break;
      }
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    const berhasil = selesai - gagal.length - (dilewati.length - dilewatiAwal.length);
    // Ringkasan "X berhasil, Y dilewati" — yang dilewati dan yang gagal disebut
    // satu per satu beserta sebabnya. "3 dari 12 gagal" tanpa nama berarti HRD
    // harus menebak siapa yang perlu diulang.
    // "Dilewati" di kotak AMBER (bukan galat — kandidatnya memang tidak memenuhi
    // syarat), "gagal" tetap merah (keputusan HRD 30 Oktober 2026, §8.2).
    if (dilewati.length > 0) {
      setDilewati(`${berhasil} berhasil, ${dilewati.length} dilewati: ${dilewati.join(' · ')}`);
    }
    if (gagal.length > 0) setError(`${gagal.length} gagal: ${gagal.join(' · ')}`);
    if (berhasil > 0) setNotice(kabar(berhasil));
    const belum = ids.length - selesai;
    akhiriLacak(
      kid,
      (berhasil > 0 ? kabar(berhasil) : 'Tidak ada yang diproses.') +
        (dilewati.length > 0 ? ` ${dilewati.length} dilewati.` : '') +
        (belum > 0 ? ` Dihentikan. ${belum} kandidat belum diproses.` : ''),
      [...gagal, ...dilewati],
    );
  }


  /**
   * Kirim tautan form screening lewat EMAIL, massal.
   *
   * Massalnya lewat email, bukan WhatsApp, dan itu bukan kemalasan: aplikasi ini
   * tidak pernah mengirim WhatsApp sendiri — tombol kirim terakhirnya ditekan
   * manusia. "Massal" untuk WhatsApp cuma berarti membuka tiga puluh jendela
   * sekaligus, dan itu cara paling mudah mengirim tautan ke orang yang salah.
   *
   * **Naskah & form dibaca dari lowongan masing-masing.** Satu tindakan boleh
   * mengirim dua belas tautan yang isinya berbeda-beda; yang tidak boleh adalah
   * satu naskah dipilih di layar lalu dikenakan ke dua belas orang yang
   * lowongannya berbeda.
   *
   * Satu permintaan per kandidat, berurutan — dua belas surat lewat SMTP dalam
   * satu permintaan melewati batas umur function di Vercel, dan yang terpotong
   * di tengah meninggalkan sebagian orang bertautan tanpa catatan dan sebagian
   * bercatatan tanpa tautan.
   */
  async function kirimFormMassal(ids: string[], hari: number, jenis: 'FORM' | 'UJIAN' = 'FORM') {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    let terkirim = 0;
    let terbitTanpaEmail = 0;

    for (const [i, id] of ids.entries()) {
      const orang = items.find((it) => it.id === id);
      const nama = orang?.applicantName ?? orang?.applicantEmail ?? id;

      const res = await fetchAtauGagal('/api/hrd/screening/tautan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId: id, validForDays: hari, kirimEmail: true, jenis }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        gagal.push(`${nama}: ${json.message ?? 'gagal'}`);
      } else {
        const json = await res.json();
        // Tautannya terbit walau suratnya gagal — dan bedanya harus terbaca.
        // "12 terkirim" yang sebenarnya 9 membuat tiga orang menunggu kabar
        // yang tidak pernah dikirim.
        if (json.email?.terkirim) terkirim += 1;
        else {
          terbitTanpaEmail += 1;
          gagal.push(tulisGagalKirim(nama, 'link dibuat, suratnya gagal', json.email));
        }
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    if (gagal.length > 0) setError(`${gagal.length} perlu diperiksa: ${gagal.join(' · ')}`);
    if (terkirim > 0) {
      setNotice(
        `${terkirim} ${jenis === 'UJIAN' ? 'link ujian' : 'link form kandidat'} dikirim lewat email.` +
          (terbitTanpaEmail > 0
            ? ` ${terbitTanpaEmail} link dibuat tapi emailnya gagal. Kirim ulang dari "Surat belum terkirim".`
            : ''),
      );
    }
  }

  /**
   * Kirim undangan interview + form kandidat, MASSAL, lewat email
   * (29 Agustus 2026).
   *
   * Alurnya yang diminta HRD: jadwalkan semua orang dulu satu per satu — jamnya
   * memang berbeda-beda dan tidak bisa diborong — lalu kirim undangannya
   * sekaligus dari sini.
   *
   * **Jadwalnya tidak disentuh sama sekali.** Yang dipanggil `KIRIM_UNDANGAN`,
   * bukan `SCHEDULE_INTERVIEW`: yang kedua menaikkan nomor revisi undangan
   * kalender tiap kali dipanggil, jadi kandidat yang jadwalnya tidak berubah
   * sedikit pun akan menerima surat berjudul "Perubahan Jadwal Interview"
   * beserta acara kalender baru — lalu mencari-cari apa yang berubah.
   *
   * Satu permintaan per orang, berurutan. Dua belas surat lewat SMTP dalam satu
   * permintaan melewati batas umur function di Vercel, dan yang terpotong di
   * tengah meninggalkan sebagian orang bersurat tanpa catatan.
   */
  async function kirimUndanganMassal(ids: string[], hari: number) {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    let terkirim = 0;

    for (const [i, id] of ids.entries()) {
      const orang = items.find((it) => it.id === id);
      const nama = orang?.applicantName ?? orang?.applicantEmail ?? id;

      // Tanpa sesi tidak ada jadwal yang bisa dikirim. Dilewati beserta
      // namanya, bukan diam-diam dianggap berhasil.
      if (!orang?.testSessionId) {
        gagal.push(`${nama}: belum punya sesi tes`);
        setMassalBusy({ selesai: i + 1, total: ids.length });
        continue;
      }

      const res = await fetchAtauGagal(`/api/hrd/sessions/${orang.testSessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'KIRIM_UNDANGAN',
          sertakanForm: true,
          formValidForDays: hari,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        gagal.push(`${nama}: ${json.message ?? 'gagal'}`);
      } else {
        const json = await res.json();
        // Surat yang gagal dibedakan dari yang terkirim, walau permintaannya
        // sendiri berhasil. "12 terkirim" yang sebenarnya 9 membuat tiga orang
        // menunggu jadwal yang tidak pernah sampai.
        if (json.email?.terkirim) terkirim += 1;
        else gagal.push(tulisGagalKirim(nama, 'undangannya gagal', json.email));
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    if (gagal.length > 0) setError(`${gagal.length} perlu diperiksa: ${gagal.join(' · ')}`);
    if (terkirim > 0) {
      setNotice(`${terkirim} undangan interview beserta form kandidatnya dikirim lewat email.`);
    }
  }

  // ── Penegasan TINGKAT 1 di tempat (putaran 6, mockup PenegasanContoh) ─────────
  // Baris: tombol berubah jadi pertanyaan + Batal / Ya di baris itu (tanpa pop-up).
  // Bilah massal: tanyaPindah / tanyaKeputusanTes(INTERVIEW) / tanyaOffering —
  // bilahnya berganti jadi pertanyaan bernama + "Ya, … N". Server tetap menjaga.
  function isiTanyaBaris(it: LamaranItem): React.ReactNode {
    if (!tanyaBaris || tanyaBaris.id !== it.id) return null;
    const nama = it.applicantName ?? it.applicantEmail;
    const batal = () => setTanyaBaris(null);
    if (tanyaBaris.jenis === 'PINDAH_PSIKOTES') {
      const label = labelPindah(it);
      const loloskan = label.startsWith('Loloskan');
      return (
        <TanyaBaris
          pertanyaan={`${label}?`}
          // Review HRD 9 Desember 2026: mode WhatsApp yang WA-nya belum pernah dibuka
          // lewat aplikasi boleh diloloskan, tapi dikatakan dulu — sesudahnya baris &
          // Tinjau hasil menulisnya "tanpa WA prescreening", bukan "lolos prescreening".
          keterangan={
            prescreeningLewatWa(it) && it.keadaan === 'BELUM_DIKIRIM'
              ? 'WA prescreening belum pernah dibuka lewat aplikasi — tercatat lolos tanpa WA prescreening. Tidak bisa dikembalikan ke Lolos CV.'
              : 'Tidak bisa dikembalikan ke Lolos CV.'
          }
          labelYa={loloskan ? 'Ya, loloskan' : 'Ya, pindahkan'}
          onBatal={batal}
          onYa={() => {
            setTanyaBaris(null);
            const keMana = tujuanLanjut(it);
            void massal([it.id], { action: 'PINDAH_PSIKOTES' }, () =>
              `${nama} ${loloskan ? 'diloloskan' : 'dipindahkan'} ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`,
            );
          }}
        />
      );
    }
    if (tanyaBaris.jenis === 'TIDAK_HADIR' && tanyaBaris.sid) {
      const sid = tanyaBaris.sid;
      return (
        <TanyaBaris
          pertanyaan="Tandai tidak hadir?"
          keterangan="Bisa dihapus lagi lewat menu ⋯. Tidak ada pesan yang dikirim."
          labelYa="Ya, tandai"
          varian="bahaya"
          onBatal={batal}
          onYa={() => {
            setTanyaBaris(null);
            void aksiSesi(it.id, sid, { action: 'TANDAI_TIDAK_HADIR' }, `${nama} ditandai tidak hadir.`);
          }}
        />
      );
    }
    if (tanyaBaris.jenis === 'KIRIM_ULANG') {
      const p = penerimaDari(it);
      return (
        <TanyaBaris
          pertanyaan={`Kirim ulang ${it.tinggalTesTeknis ? 'undangan tes teknis' : 'undangan psikotes'}${p.email ? ` ke ${p.email}` : ''}?`}
          keterangan={`Link tetap yang lama.${it.riwayatUndangan ? ` Sudah dikirim ${it.riwayatUndangan.kali}×.` : ''}`}
          labelYa="Ya, kirim"
          onBatal={batal}
          onYa={() => {
            setTanyaBaris(null);
            void kirimUlangUndangan(it);
          }}
        />
      );
    }
    return null;
  }

  /**
   * Bilah massal TINGKAT 1 tanpa nama kandidat (keputusan pemilik K5, 4 Desember 2026):
   * "[Tindakan] N kandidat …?" + akibat + Batal / Ya. Yang dilewati disebut JUMLAHNYA;
   * nama & sebabnya muncul di ringkasan sesudah selesai (`massal()`). Jendela tingkat 2
   * (Tidak lolos) tetap memuat daftar nama.
   */
  function isiTanyaBilah(): React.ReactNode {
    const ambil = (ids: string[]) => ids.map((id) => items.find((i) => i.id === id)).filter((i): i is LamaranItem => Boolean(i));
    const teksLewat = (lewat: string[]) => (lewat.length ? ` ${kalimatDilewatiBilah(lewat.length)}` : '');
    if (tanyaPindah) {
      const daftar = ambil(tanyaPindah);
      const jalan = daftar.filter((i) => i.pindahPsikotes.boleh);
      const lewat = daftar.flatMap((i) => (i.pindahPsikotes.boleh ? [] : [`${i.applicantName ?? i.applicantEmail} (${i.pindahPsikotes.sebab})`]));
      const keMana = gabungTujuan(jalan.map(tujuanLanjut), 'Psikotes');
      const loloskan = kataPindah(keMana) === 'Loloskan ke';
      // Review HRD 9 Desember 2026 — lihat isiTanyaBaris (PINDAH_PSIKOTES).
      const tanpaWa = jalan.filter((i) => prescreeningLewatWa(i) && i.keadaan === 'BELUM_DIKIRIM').length;
      const teksTanpaWa = tanpaWa ? ` ${tanpaWa} kandidat belum pernah dibuka WA prescreeningnya lewat aplikasi — tercatat lolos tanpa WA prescreening.` : '';
      return (
        <TanyaBilah
          pertanyaan={jalan.length ? `${loloskan ? 'Loloskan' : 'Pindahkan'} ${jalan.length} kandidat ke ${keMana}?` : 'Tidak ada kandidat yang bisa dipindahkan.'}
          keterangan={`${jalan.length ? 'Tidak bisa dikembalikan ke Lolos CV.' : ''}${teksTanpaWa}${teksLewat(lewat)}`.trim()}
          labelYa={`Ya, ${loloskan ? 'loloskan' : 'pindahkan'} ${jalan.length}`}
          yaMati={jalan.length === 0}
          onBatal={() => setTanyaPindah(null)}
          onYa={() => {
            setTanyaPindah(null);
            void massal(
              daftar.map((i) => i.id),
              { action: 'PINDAH_PSIKOTES' },
              (n) => `${n} kandidat ${loloskan ? 'diloloskan' : 'dipindahkan'} ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`,
            );
          }}
        />
      );
    }
    if (tanyaKeputusanTes?.jenis === 'INTERVIEW') {
      const daftar = ambil(tanyaKeputusanTes.ids);
      const sebab = (i: LamaranItem) => (i.keputusanTes.pindah.boleh ? (i.testSessionId ? null : 'Belum punya sesi tes.') : i.keputusanTes.pindah.sebab);
      const jalan = daftar.filter((i) => sebab(i) === null);
      const lewat = daftar.filter((i) => sebab(i) !== null).map((i) => `${i.applicantName ?? i.applicantEmail}: ${sebab(i)}`);
      const keMana = gabungTujuan(jalan.map(tujuanLolosTes), 'Interview');
      return (
        <TanyaBilah
          pertanyaan={jalan.length ? `Pindahkan ${jalan.length} kandidat ke ${keMana}?` : 'Tidak ada kandidat yang bisa dipindahkan.'}
          keterangan={`${jalan.length ? 'Hasil tesnya selesai; tahap tidak bisa dikembalikan.' : ''}${teksLewat(lewat)}`.trim()}
          labelYa={`Ya, pindahkan ${jalan.length}`}
          yaMati={jalan.length === 0}
          onBatal={() => setTanyaKeputusanTes(null)}
          onYa={() => {
            setTanyaKeputusanTes(null);
            const sesiDari = new Map(jalan.map((i) => [i.id, i.testSessionId!]));
            void massal(
              jalan.map((i) => i.id),
              { action: 'DECIDE', decision: 'INTERVIEW' },
              (n) => `${n} kandidat dipindahkan ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`,
              (id) => `/api/hrd/sessions/${sesiDari.get(id)}`,
              lewat,
            );
          }}
        />
      );
    }
    if (tanyaOffering) {
      const daftar = ambil(tanyaOffering);
      const sebab = (i: LamaranItem) => (!i.testSessionId || !i.interview ? 'Belum dijadwalkan.' : i.interview.pindahOffering.boleh ? null : i.interview.pindahOffering.sebab);
      const jalan = daftar.filter((i) => sebab(i) === null);
      const lewat = daftar.filter((i) => sebab(i) !== null).map((i) => `${i.applicantName ?? i.applicantEmail}: ${sebab(i)}`);
      const belumForm = jalan.filter((i) => i.screening?.status === 'MENUNGGU');
      return (
        <TanyaBilah
          pertanyaan={jalan.length ? `Pindahkan ${jalan.length} kandidat ke Offering?` : 'Tidak ada kandidat yang bisa dipindahkan.'}
          keterangan={`${jalan.length ? 'Dicatat lolos interview; tahap tidak bisa dikembalikan.' : ''}${
            belumForm.length ? ` Formulir data diri belum diisi: ${belumForm.length} kandidat.` : ''
          }${teksLewat(lewat)}`.trim()}
          labelYa={`Ya, pindahkan ${jalan.length}`}
          yaMati={jalan.length === 0}
          onBatal={() => setTanyaOffering(null)}
          onYa={() => {
            setTanyaOffering(null);
            const sesiDari = new Map(jalan.map((i) => [i.id, i.testSessionId!]));
            void massal(
              jalan.map((i) => i.id),
              { action: 'PINDAH_OFFERING' },
              (n) => `${n} kandidat dipindahkan ke Offering. Tidak ada pesan yang dikirim.`,
              (id) => `/api/hrd/sessions/${sesiDari.get(id)}`,
              lewat,
            );
          }}
        />
      );
    }
    return null;
  }

  return [
    posisiTersedia, // 0
    lowongan, // 1
    totalLamaran, // 2
    tab, // 3
    urutKotak, // 4
    posisiDipilih, // 5
    cariDipilih, // 6
    berjalanDitutup, // 7
    sesiTanpaLamaran, // 8
    gandaCocok, // 9
    urutDibuka, // 10
    perKeadaan, // 11
    keadaanDipilih, // 12
    perLencana, // 13
    lencanaDipilih, // 14
    perAlasan, // 15
    alasanDipilih, // 16
    sorot, // 17
    dariTab, // 18
    router, // 19
    setMemuat, // 20
    pindah, // 21
    error, // 22
    setError, // 23
    notice, // 24
    setNotice, // 25
    alamatKe, // 26
    dilewati, // 27
    setPilih, // 28
    massalBusy, // 29
    jumlah, // 30
    teksCari, // 31
    setTeksCari, // 32
    lompatKeHasil, // 33
    totalHasilCari, // 34
    jumlahSeluruhTab, // 35
    selisihHitungan, // 36
    perluTinjau, // 37
    tampil, // 38
    tabKotakMasuk, // 39
    alamatDengan, // 40
    terpilih, // 41
    setJadwalBaru, // 42
    posisiDari, // 43
    setPindahFor, // 44
    setTanyaCadangan, // 45
    setKirimFor, // 46
    setTanyaPindah, // 47
    setTanyaKeputusanTes, // 48
    setTanyaOffering, // 49
    setKeluarFor, // 50
    antreanTerbuka, // 51
    setAntreanTerbuka, // 52
    antreanTab, // 53
    muatAntrean, // 54
    terputus, // 55
    setTerputus, // 56
    setHasilMassalFor, // 57
    lowonganTerurut, // 58
    sekarangMs, // 59
    ukuranHalaman, // 60
    halaman, // 61
    dibukaTerakhir, // 62
    siap, // 63
    memuat, // 64
    busy, // 65
    setBusy, // 66
    sorotAktif, // 67
    setTanyaKirim, // 68
    penerimaDari, // 69
    pilih, // 70
    barisMaks, // 71
    setBarisMaks, // 72
    menuFor, // 73
    setMenuFor, // 74
    pemicuRef, // 75
    tolakFor, // 76
    setRincianFor, // 77
    waFor, // 78
    setWaFor, // 79
    waHari, // 80
    setWaHari, // 81
    waLewat, // 82
    setWaLewat, // 83
    waHasil, // 84
    setWaHasil, // 85
    waNaskah, // 86
    setWaNaskah, // 87
    waVersi, // 88
    setWaVersi, // 89
    waVersiId, // 90
    setWaVersiId, // 91
    jumlahDitampilkan, // 92
    totalHalaman, // 93
    pisahTindakan, // 94
    baruTerkirim, // 95
    setPerpanjangFor, // 96
    sebutanUntuk, // 97
    items, // 98
    penolakanMenyala, // 99
    adminSaya, // 100
    menuRef, // 101
    gandaFor, // 102
    setGandaFor, // 103
    gandaAwal, // 104
    setGandaAwal, // 105
    isiEmail, // 106
    sunting, // 107
    setSunting, // 108
    teleponUsulan, // 109
    setTeleponUsulan, // 110
    namaUsulan, // 111
    setNamaUsulan, // 112
    tindakanBaris, // 113
    rincianLamaran, // 114
    tinjauFor, // 115
    setTinjauFor, // 116
    tinjauBaris, // 117
    tinjauError, // 118
    bukaTinjauan, // 119
    hasilFor, // 120
    setHasilFor, // 121
    hasilKeNilai, // 122
    hasilKeForm, // 123
    hasilSesi, // 124
    hasilError, // 125
    hasilTab, // 126
    hasilKeputusan, // 127
    bukaHasil, // 128
    setUlangFor, // 129
    setCadanganFor, // 130
    act, // 131
    setDilewati, // 132
    tanyaTidakHadir, // 133
    setTanyaTidakHadir, // 134
    tanyaKirim, // 135
    tanyaKirimUlang, // 136
    jadwalBaru, // 137
    ulangFor, // 138
    kirimUlangFor, // 139
    setKirimUlangFor, // 140
    pindahFor, // 141
    tanyaCadangan, // 142
    kirimFor, // 143
    relinkFor, // 144
    setRelinkFor, // 145
    alamatLainFor, // 146
    setAlamatLainFor, // 147
    relinkSibuk, // 148
    setRelinkSibuk, // 149
    relinkGalat, // 150
    setRelinkGalat, // 151
    sesuaikanFor, // 152
    setSesuaikanFor, // 153
    tanyaPindah, // 154
    tanyaKeputusanTes, // 155
    tanyaOffering, // 156
    keluarFor, // 157
    mundurFor, // 158
    setMundurFor, // 159
    tolakTawaranFor, // 160
    setTolakTawaranFor, // 161
    batalTolakFor, // 162
    setBatalTolakFor, // 163
    setBaruTerkirim, // 164
    cadanganFor, // 165
    setAntrean, // 166
    nomorSamaAntrean, // 167
    diTabIni, // 168
    antreanMemuat, // 169
    penawaranFor, // 170
    setPenawaranFor, // 171
    perpanjangFor, // 172
    cekNamaUntuk, // 173
    ubahDataDariKirim, // 174
    nomorSamaUntukIds, // 175
    linkTesFor, // 176
    setLinkTesFor, // 177
    setLinkFor, // 178
    linkIsi, // 179
    linkError, // 180
    linkTersalin, // 181
    setLinkTersalin, // 182
    linkJenis, // 183
    linkTenggat, // 184
    linkLamaran, // 185
    kirimUlangUndangan, // 186
    ujianMassalFor, // 187
    setUjianMassalFor, // 188
    hasilMassalFor, // 189
    ujianMassalHari, // 190
    setUjianMassalHari, // 191
    undanganMassalFor, // 192
    setUndanganMassalFor, // 193
    undanganMassalHari, // 194
    setUndanganMassalHari, // 195
    kandidatPemetaan, // 196
    aksiSesi, // 197
    massal, // 198
    kirimFormMassal, // 199
    kirimUndanganMassal, // 200
    // 201 — Perlu dicek & daftar hitam (putaran 4), satu objek supaya posisi lain tidak bergeser.
    { perluDicekJumlah, dicekDipilih, dhFor, setDhFor, sudahDicek, sedangDicek },
    // 202 — penegasan tingkat 1 di tempat (putaran 6).
    { tanyaBaris, setTanyaBaris, isiTanyaBaris, isiTanyaBilah, tanyaKakiMassal, setTanyaKakiMassal },
    // 203 — jendela "Catat masuk kerja" (review HRD 9 Desember 2026).
    { masukKerjaFor, setMasukKerjaFor },
  ] as const;
}

/** Tuple nilai halaman Progress rekrutmen — urutannya lihat `return` di atas. */
export type KonteksLamaran = ReturnType<typeof useLamaranList>;
