import {
  AttemptStatus,
  HiringDecision,
  InterviewOutcome,
  OfferStatus,
  OnboardingStatus,
  SessionStatus,
} from '@prisma/client';

/**
 * Posisi satu kandidat di corong rekrutmen.
 *
 * Berdiri di berkasnya sendiri, terpisah dari `pipeline.ts`, karena fungsi ini
 * MURNI — tanpa database, tanpa env, tanpa I/O. Itulah yang membuat
 * `npm run cek:tahap` bisa mengujinya tanpa `.env` dan tanpa koneksi, prinsip
 * yang sama dengan engine scoring.
 *
 * SENGAJA TIDAK DISIMPAN sebagai kolom. Kalau disimpan, ia akan menyimpang dari
 * data yang menjadi dasarnya begitu ada satu jalur yang lupa memperbaruinya —
 * dan penyimpangan seperti itu tidak menimbulkan error, hanya angka yang salah.
 */
export type Tahap =
  // ----------------------------------------------------------------
  // Sebelum ada sesi tes: form screening lewat WhatsApp.
  //
  // Tanpa keenam nilai ini, kandidat yang sudah dikirimi tautan tapi belum
  // menjawab tidak muncul di mana pun — hilang di antara "lamaran masuk" dan
  // "link tes dibuat", dan tidak ada layar yang bisa menagihnya.
  // ----------------------------------------------------------------
  | 'MENUNGGU_PERSETUJUAN'
  | 'SCREENING_KEDALUWARSA'
  | 'TIDAK_BERSEDIA'
  | 'MENUNGGU_TINJAUAN'
  | 'LOLOS_SCREENING'
  | 'GAGAL_SCREENING'
  | 'BELUM_MULAI'
  | 'TEST_BERJALAN'
  | 'TEST_SELESAI'
  | 'KEDALUWARSA'
  | 'DIBATALKAN'
  | 'GAGAL_TEST'
  | 'CADANGAN'
  | 'INTERVIEW'
  | 'INTERVIEW_ULANG'
  | 'GAGAL_INTERVIEW'
  | 'MANGKIR_INTERVIEW'
  | 'PENAWARAN'
  | 'PENAWARAN_DITOLAK'
  | 'PENAWARAN_DITARIK'
  | 'DITERIMA'
  | 'BERGABUNG'
  | 'BATAL_MASUK';

/** Bentuk minimum yang dibutuhkan `tahapRekrutmen()`. */
export type SesiUntukTahap = {
  status: SessionStatus;
  hiringDecision: HiringDecision | null;
  attempts: { status: AttemptStatus }[];
  /**
   * Jadwal interview. Dipakai `tahapLamaran()` untuk memisahkan "belum
   * diwawancara" dari "sudah lewat, hasilnya belum dicatat" — dua keadaan yang
   * menuntut tindakan berbeda tapi sama-sama tampak sebagai kolom hasil kosong.
   *
   * Keduanya WAJIB diisi, bukan opsional. Pemanggil yang lupa memuatnya
   * ditolak typecheck; kalau opsional, ia diam-diam menaruh semua orang di tab
   * penjadwalan dan tidak ada yang gagal — hanya angka yang salah.
   */
  interviewAt: Date | null;
  interviewMinutes: number;
  progress: {
    interviewOutcome: InterviewOutcome | null;
    offerStatus: OfferStatus | null;
    onboardingStatus: OnboardingStatus | null;
  } | null;
};

/**
 * Dibaca dari tahap paling jauh ke tahap paling awal.
 *
 * Arahnya penting: kandidat yang sudah masuk kerja tetap punya sesi berstatus
 * COMPLETED dan keputusan INTERVIEW. Kalau dibaca dari awal, ia akan berhenti
 * di "sudah test" dan tidak pernah sampai ke "bergabung".
 */
export function tahapRekrutmen(sesi: SesiUntukTahap): Tahap {
  const p = sesi.progress;

  if (p?.onboardingStatus === OnboardingStatus.JOINED) return 'BERGABUNG';
  if (
    p?.onboardingStatus === OnboardingStatus.NO_SHOW ||
    p?.onboardingStatus === OnboardingStatus.CANCELLED
  ) {
    return 'BATAL_MASUK';
  }

  if (p?.offerStatus === OfferStatus.ACCEPTED) return 'DITERIMA';
  if (p?.offerStatus === OfferStatus.DECLINED) return 'PENAWARAN_DITOLAK';
  if (p?.offerStatus === OfferStatus.WITHDRAWN) return 'PENAWARAN_DITARIK';
  if (p?.offerStatus === OfferStatus.PREPARED || p?.offerStatus === OfferStatus.SENT) {
    return 'PENAWARAN';
  }

  if (p?.interviewOutcome === InterviewOutcome.FAILED) return 'GAGAL_INTERVIEW';
  if (p?.interviewOutcome === InterviewOutcome.NO_SHOW) return 'MANGKIR_INTERVIEW';
  if (p?.interviewOutcome === InterviewOutcome.NEXT_ROUND) return 'INTERVIEW_ULANG';
  // PASSED tanpa penawaran: sudah lolos, penawarannya belum disiapkan.
  if (p?.interviewOutcome === InterviewOutcome.PASSED) return 'INTERVIEW';

  if (sesi.hiringDecision === HiringDecision.INTERVIEW) return 'INTERVIEW';
  if (sesi.hiringDecision === HiringDecision.REJECTED) return 'GAGAL_TEST';
  if (sesi.hiringDecision === HiringDecision.RESERVE) return 'CADANGAN';

  // Sesi yang dibatalkan/kedaluwarsa diperiksa SETELAH keputusan: kandidat yang
  // sudah diputuskan lanjut tetap ada di corong walau masa berlaku linknya
  // sudah lewat — linknya memang tidak dibutuhkan lagi.
  if (sesi.status === SessionStatus.CANCELLED) return 'DIBATALKAN';
  if (sesi.status === SessionStatus.EXPIRED) return 'KEDALUWARSA';
  if (sesi.status === SessionStatus.COMPLETED) return 'TEST_SELESAI';
  if (sesi.attempts.some((a) => a.status !== AttemptStatus.NOT_STARTED)) return 'TEST_BERJALAN';
  return 'BELUM_MULAI';
}

// ============================================================
// SEBELUM ADA SESI TES: SCREENING LEWAT WHATSAPP
// ============================================================

/** Bentuk minimum tautan screening yang dibutuhkan `tahapKandidat()`. */
export type ScreeningUntukTahap = {
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  expiresAt: Date;
  hasilTinjauan: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS' | null;
};

/**
 * Tahap satu kandidat, termasuk bagian sebelum sesi tesnya ada.
 *
 * `tahapRekrutmen()` di atas berangkat dari `BELUM_MULAI`, yang artinya "link
 * tes sudah dibuat, belum dikerjakan" — jadi seluruh perjalanan sebelum itu
 * tidak terwakili. Fungsi ini yang menutupnya.
 *
 * Waktu sekarang diterima sebagai argumen, tidak diambil dari jam sistem: itu
 * yang membuatnya bisa diuji, dan yang mencegah dua bagian layar menyimpulkan
 * hal berbeda karena dihitung pada detik yang berbeda.
 *
 * **Sesi menang atas screening.** Begitu link tes dibuat, orangnya sudah lewat
 * dari tahap screening apa pun keadaan tautannya — termasuk kalau tautan
 * screening-nya kedaluwarsa tanpa pernah dijawab, yang memang terjadi kalau HRD
 * memutuskan melewatinya.
 */
export function tahapKandidat(
  input: { screening: ScreeningUntukTahap | null; sesi: SesiUntukTahap | null },
  sekarang: Date,
): Tahap | null {
  if (input.sesi) return tahapRekrutmen(input.sesi);
  if (!input.screening) return null;

  const s = input.screening;

  // Dibaca dari yang paling jauh, sama seperti tahapRekrutmen(): keputusan HRD
  // lebih jauh daripada jawaban kandidat, dan jawaban kandidat lebih jauh
  // daripada masa berlaku tautannya.
  if (s.hasilTinjauan === 'LANJUT') return 'LOLOS_SCREENING';
  if (s.hasilTinjauan === 'CADANGAN') return 'CADANGAN';
  if (s.hasilTinjauan === 'TIDAK_LOLOS') return 'GAGAL_SCREENING';

  if (s.status === 'TIDAK_BERSEDIA') return 'TIDAK_BERSEDIA';
  if (s.status === 'SETUJU') return 'MENUNGGU_TINJAUAN';

  // Kedaluwarsa diperiksa PALING AKHIR, dan hanya berlaku untuk tautan yang
  // belum dijawab. Jawaban yang sudah masuk tidak hilang karena masa berlaku
  // tautannya lewat.
  if (s.expiresAt.getTime() <= sekarang.getTime()) return 'SCREENING_KEDALUWARSA';
  return 'MENUNGGU_PERSETUJUAN';
}

/**
 * Tahap yang bolanya ada di tangan HRD, bukan kandidat.
 *
 * Dipakai menandai tab dan baris yang menunggu dikerjakan orang. Bedanya penting
 * karena keduanya sama-sama tampak "belum selesai": yang menunggu kandidat cukup
 * ditagih, yang menunggu HRD tidak akan bergerak sampai ada yang membukanya.
 */
const TAHAP_MENUNGGU_HRD: ReadonlySet<Tahap> = new Set<Tahap>([
  'MENUNGGU_TINJAUAN',
  'LOLOS_SCREENING',
  'TEST_SELESAI',
]);

export function tahapMenungguHrd(tahap: Tahap): boolean {
  return TAHAP_MENUNGGU_HRD.has(tahap);
}

/**
 * Tahap yang berarti orang ini sudah keluar dari proses, apa pun sebabnya.
 * Dipakai memisahkan "sedang berjalan" dari "sudah selesai" tanpa menulis ulang
 * daftarnya di tiap halaman.
 */
const TAHAP_SELESAI: ReadonlySet<Tahap> = new Set<Tahap>([
  'TIDAK_BERSEDIA',
  'GAGAL_SCREENING',
  // Tautan screening yang kedaluwarsa tanpa dijawab IKUT di sini: prosesnya
  // memang berhenti. Yang membangunkannya kembali adalah HRD menerbitkan tautan
  // baru — dan itu baris baru, bukan baris ini yang berubah keadaan.
  'SCREENING_KEDALUWARSA',
  'KEDALUWARSA',
  'DIBATALKAN',
  'GAGAL_TEST',
  'GAGAL_INTERVIEW',
  'MANGKIR_INTERVIEW',
  'PENAWARAN_DITOLAK',
  'PENAWARAN_DITARIK',
  'BERGABUNG',
  'BATAL_MASUK',
]);

export function tahapSudahSelesai(tahap: Tahap): boolean {
  return TAHAP_SELESAI.has(tahap);
}

// ============================================================
// SATU LAMARAN ADA DI TAB MANA
// ============================================================

/**
 * Tab pada halaman Progress rekrutmen, mengikuti urutan proses.
 *
 * **Satu lamaran hanya boleh ada di satu tab.** Kalau satu orang bisa muncul di
 * dua tempat, jumlah di tab tidak lagi bisa dijumlahkan, dan HRD yang
 * mengerjakan tab satu per satu akan menemukan orang yang sama dua kali —
 * lalu berhenti memercayai angkanya.
 *
 * **URUTANNYA BERUBAH 29 Agustus 2026** (keputusan HRD). Yang berubah bukan
 * tampilan melainkan urutan corongnya sendiri:
 *
 * ```
 * dulu : lolos CV -> form screening -> psikotes -> interview
 * kini : lolos CV -> PSIKOTES -> TES TEKNIS -> interview (+ form kandidat)
 * ```
 *
 * Tiga akibatnya, dan ketiganya disengaja:
 *
 *  - **`DIKIRIM_WA`, `FORM_MASUK`, dan `SIAP_TES` hilang.** Form kandidat tidak
 *    lagi berdiri sebagai tahap tersendiri sebelum tes: ia dikirim bersama
 *    undangan interview, jadi tempatnya di dalam `PENJADWALAN`. Tab tersendiri
 *    untuk sesuatu yang selalu dikirim bersama hal lain hanya akan kosong terus.
 *  - **Tiga tab tes teknis menggantikannya**, dengan pembagian yang sama persis
 *    seperti psikotes: menunggu dikirim, menunggu dikerjakan, menunggu dibaca.
 *  - **`TUNDA` dibuang** (29 Agustus 2026, keputusan HRD). Lamaran yang ditahan
 *    di tahap CV sekarang jatuh ke `CADANGAN`. Keduanya menjawab hal yang sama —
 *    "ditahan, belum ditutup" — cuma di tahap yang berbeda, dan dua tab untuk
 *    satu keadaan menuntut orang memeriksa dua tempat tiap kali bertanya siapa
 *    yang sedang ditahan. Tombol **Tunda** sendiri TETAP ADA di tab "Belum
 *    screening"; yang berubah cuma ke mana orangnya pergi sesudah ditekan.
 *
 * `DIKIRIM_TES` dan `TES_SELESAI` **tidak diganti namanya di kode** walau di
 * layar keduanya sekarang berbunyi "psikotes". Menggantinya juga di sini berarti
 * menyentuh empat berkas yang tidak ada urusannya dengan keluhan ini — prinsip
 * yang sama dengan `VersiNaskah.dipakai`.
 *
 * **`SETELAH_TES` dibuang, isinya pecah jadi lima** (22 Agustus 2026). Satu tab
 * berisi "menunggu dijadwalkan", "menunggu hasil dicatat", "menunggu kandidat
 * menjawab penawaran", dan "sudah diterima" sekaligus berarti tab itu tidak
 * menunjuk satu pun tindakan — dan tab yang tidak menunjuk tindakan dibuka
 * sekali lalu tidak pernah dibuka lagi. Pecahannya mengikuti siapa yang
 * ditunggu, bukan sekadar urutan waktu.
 *
 * Yang sengaja TIDAK dipecah: semua yang menutup proses tetap menumpuk di
 * `TIDAK_LOLOS`, dengan sebab gugurnya dibaca dari tahapnya. Satu-satunya yang
 * dikeluarkan dari sana adalah **penolakan penawaran** — orang yang menolak
 * adalah orang yang kita inginkan dan dia yang tidak mau, dan mencampurnya
 * dengan yang kita gugurkan membuat angka itu tidak bisa dihitung lagi.
 */
export type TabLamaran =
  // ---------------- PERJALANAN: delapan, dilihat tiap hari ----------------
  | 'BELUM_SCREENING'
  | 'LOLOS_CV'
  | 'PSIKOTES'
  | 'TES_TEKNIS'
  | 'INTERVIEW'
  | 'HASIL_INTERVIEW'
  | 'OFFERING'
  | 'BERGABUNG'
  // ---------------- TERTUTUP: di belakang satu tombol ----------------
  | 'CADANGAN'
  | 'MENGUNDURKAN_DIRI'
  | 'TIDAK_LOLOS';

/**
 * Tab yang menggambarkan perjalanan yang masih berjalan, urut.
 *
 * Dipisah dari yang tertutup karena keduanya dibaca dengan cara yang berbeda:
 * delapan ini dibuka tiap hari, empat sisanya dibuka waktu ada yang bertanya
 * "dulu orang ini kenapa". Menjajarkan keduanya di satu bilah membuat yang
 * dikerjakan tiap hari terdorong menyempit oleh yang jarang dibuka.
 */
export const TAB_PERJALANAN = [
  'BELUM_SCREENING',
  'LOLOS_CV',
  'PSIKOTES',
  'TES_TEKNIS',
  'INTERVIEW',
  'HASIL_INTERVIEW',
  'OFFERING',
  'BERGABUNG',
] as const satisfies readonly TabLamaran[];

/**
 * Tab yang prosesnya sudah berhenti.
 *
 * Keempatnya sengaja **tidak** dilebur jadi satu "Tidak lolos". Cadangan bukan
 * orang yang gagal — ia ditahan karena ada pembanding yang lebih dulu diproses.
 * Dan yang **menolak penawaran** adalah orang yang kita inginkan dan dia yang
 * tidak mau; begitu dicampur dengan yang kita gugurkan, angka itu tidak bisa
 * dipisahkan lagi.
 */
export const TAB_TERTUTUP = [
  'CADANGAN',
  'MENGUNDURKAN_DIRI',
  'TIDAK_LOLOS',
] as const satisfies readonly TabLamaran[];

export type LamaranUntukTab = {
  status: 'NEW' | 'LINKED' | 'ON_HOLD' | 'IGNORED' | 'LOLOS_CV';

  /**
   * Tautan **form kandidat** — dikirim bersama undangan interview.
   *
   * Namanya bukan `screening` lagi (29 Agustus 2026). Sejak urutannya berubah,
   * tautan ini bukan lagi penyaring di depan melainkan bahan bacaan sebelum
   * interview, dan nama lama membuat pemanggil mengira ia masih menahan orang
   * di tahap awal.
   */
  formKandidat: ScreeningUntukTahap | null;

  /**
   * Tautan **ujian teknis** — dikirim setelah lolos psikotes, terpisah dari
   * form kandidat.
   *
   * Dipisah jadi bidangnya sendiri, bukan dibedakan dengan menebak isi
   * tautannya: keduanya sama-sama `ScreeningSubmission`, dan menyaringnya
   * dengan "kalau semua formnya ujian berarti ini tautan teknis" berhenti
   * bekerja pada tautan yang isinya kebetulan kosong — tanpa error, cuma orang
   * yang tersangkut di tab yang salah.
   */
  ujian: ScreeningUntukTahap | null;

  /** Sesi PSIKOTES. Ia juga pembawa jadwal & keputusan interview. */
  sesi: SesiUntukTahap | null;

  /**
   * Lowongannya memang memakai ujian teknis atau tidak.
   *
   * **Diturunkan dari paket lowongan, tidak disimpan** — prinsip yang sama
   * dengan seluruh berkas ini. Tanpa bidang ini, kandidat pada lowongan yang
   * tidak memakai ujian akan tersangkut di "Siap kirim teknis" selamanya,
   * menunggu tautan yang memang tidak akan pernah ada.
   */
  adaUjian: boolean;
};

/**
 * Tab tempat satu lamaran berada.
 *
 * Dibaca dari tahap paling JAUH ke paling awal, sama seperti
 * `tahapRekrutmen()`. Arahnya menentukan: kandidat yang sudah bergabung tetap
 * berstatus lamaran `LINKED` dan tetap punya tautan screening yang sudah
 * disetujui. Kalau dibaca dari awal, ia akan berhenti di "form masuk" dan tidak
 * pernah sampai ke tab mana pun yang benar.
 *
 * Satu pengecualian yang dibaca lebih dulu: **`IGNORED` menang atas segalanya.**
 * HRD yang menandai satu lamaran tidak lolos sudah menutupnya, dan lamaran itu
 * tidak boleh muncul kembali di tab yang menuntut tindakan hanya karena
 * tautan screening lamanya masih tercatat.
 */
/**
 * Di antara "diputuskan lanjut interview" dan "penawaran disiapkan", ada dua
 * keadaan yang menuntut tindakan berbeda — dan keduanya sama-sama tampak
 * sebagai kolom hasil yang kosong:
 *
 *   PENJADWALAN      belum dijadwalkan, atau harinya belum tiba
 *   HASIL_INTERVIEW  harinya sudah lewat, hasilnya belum dicatat
 *
 * **Tidak ada tombol "tandai sudah interview".** Keadaan ini bisa dihitung dari
 * jadwalnya, dan keadaan yang bisa dihitung tidak disimpan — prinsip yang sama
 * dengan seluruh berkas ini.
 *
 * "Harinya sudah lewat" dihitung dari **akhir** interview (`interviewAt` +
 * `interviewMinutes`), bukan dari awalnya. Kalau dari awal, interview pukul
 * 09.00 sudah menuntut hasilnya dicatat pada pukul 09.01, selagi orangnya masih
 * duduk di ruangan.
 *
 * Perbandingannya memakai titik waktu MUTLAK, tanpa diubah ke WIB lebih dulu.
 * Ini berbeda dari tanggal buka/tutup lowongan di `lowongan.ts`, dan bedanya
 * beralasan: yang di sana kolom tanggal tanpa jam, yang di sini titik waktu
 * yang jamnya sudah pasti. Menggesernya ke WIB justru akan salah tujuh jam.
 */
function tabSekitarInterview(sesi: SesiUntukTahap, sekarang: Date): TabLamaran {
  const hasil = sesi.progress?.interviewOutcome ?? null;

  // Sudah diwawancara dan lolos, penawarannya belum disiapkan. Yang ditunggu
  // HRD menekan "Lanjutkan offering", bukan menjadwalkan apa pun lagi.
  if (hasil === InterviewOutcome.PASSED) return 'HASIL_INTERVIEW';

  // Putaran berikutnya menuntut jadwal BARU. Jadwal lama yang masih tercatat
  // sudah lewat, jadi tanpa cabang ini orangnya tersangkut di "Hasil interview"
  // padahal hasilnya justru sudah dicatat.
  if (hasil === InterviewOutcome.NEXT_ROUND) return 'INTERVIEW';

  if (sesi.interviewAt === null) return 'INTERVIEW';

  const selesai = sesi.interviewAt.getTime() + sesi.interviewMinutes * 60_000;
  return selesai <= sekarang.getTime() ? 'HASIL_INTERVIEW' : 'INTERVIEW';
}

/**
 * Tab tes teknis, atau `null` kalau tahap itu sudah lewat / tidak berlaku.
 *
 * Dipanggil hanya untuk orang yang **lolos psikotes dan belum diwawancara**.
 * Yang sudah punya `interviewOutcome` tidak boleh masuk ke sini: ia sudah lewat
 * dari teknis, dan menariknya kembali berarti orang yang sudah diinterview
 * muncul lagi di tab "Siap kirim teknis" — dengan tombol yang menerbitkan
 * tautan ujian kedua.
 *
 * `null` berarti "teruskan ke tahap interview", dan ada dua sebabnya yang
 * berbeda: lowongannya memang tidak memakai ujian, atau ujiannya sudah
 * diputuskan LANJUT. Keduanya sama-sama berarti tidak ada lagi yang ditunggu
 * di sini.
 */
function tabTeknis(lamaran: LamaranUntukTab, sekarang: Date): TabLamaran | null {
  // Lowongan tanpa ujian teknis melewati tahap ini seluruhnya. Diperiksa lebih
  // dulu supaya tautan ujian yang terlanjur terbit untuk lowongan yang
  // kemudian membuang ujiannya tidak menyangkutkan orangnya.
  if (!lamaran.adaUjian) return null;

  const u = lamaran.ujian;

  // Belum dikirim, sudah dikirim, dan sudah dijawab semuanya jatuh ke tab yang
  // SAMA (29 Agustus 2026). Ketiganya berurutan tanpa satu pun keputusan HRD di
  // antaranya — yang memindahkan orang dari "sudah dikirim" ke "sudah dijawab"
  // adalah kandidatnya sendiri. Bedanya tetap terbaca, tapi sebagai keterangan
  // per baris (`keadaanBaris()`), bukan sebagai tab tersendiri.
  if (u === null) return 'TES_TEKNIS';

  // Dibaca dari yang paling jauh, sama seperti seluruh berkas ini: keputusan
  // HRD lebih jauh daripada jawaban kandidat, dan jawaban kandidat lebih jauh
  // daripada masa berlaku tautannya.
  if (u.hasilTinjauan === 'LANJUT') return null;
  if (u.hasilTinjauan === 'CADANGAN') return 'CADANGAN';
  if (u.hasilTinjauan === 'TIDAK_LOLOS') return 'TIDAK_LOLOS';

  if (u.status === 'TIDAK_BERSEDIA') return 'TIDAK_LOLOS';
  if (u.status === 'SETUJU') return 'TES_TEKNIS';

  // Kedaluwarsa diperiksa PALING AKHIR, dan hanya untuk tautan yang belum
  // dijawab — jawaban yang sudah masuk tidak hilang karena masa berlakunya
  // lewat.
  if (u.expiresAt.getTime() <= sekarang.getTime()) return 'TIDAK_LOLOS';
  return 'TES_TEKNIS';
}

export function tahapLamaran(lamaran: LamaranUntukTab, sekarang: Date): TabLamaran {
  if (lamaran.status === 'IGNORED') return 'TIDAK_LOLOS';

  const tahap = tahapKandidat(
    { screening: lamaran.formKandidat, sesi: lamaran.sesi },
    sekarang,
  );

  if (tahap !== null) {
    switch (tahap) {
      case 'CADANGAN':
        return 'CADANGAN';

      // Sudah lewat dari psikotes. Dipisahkan dari TES_SELESAI supaya tab itu
      // tetap berarti "menunggu HRD meninjau hasil", bukan campuran.
      case 'INTERVIEW':
      case 'INTERVIEW_ULANG': {
        // Sesi selalu ada di sini — kedua tahap ini hanya bisa datang dari
        // tahapRekrutmen(). Cabang tanpa sesi tetap ditulis supaya tidak perlu
        // tanda seru non-null, dan jatuhnya ke tab yang paling awal.
        if (!lamaran.sesi) return 'INTERVIEW';

        // TES TEKNIS duduk DI SINI, di antara "lolos psikotes" dan
        // "dijadwalkan" — bukan sebagai keputusan tersendiri di database.
        // `hiringDecision = INTERVIEW` sekarang berarti "lolos psikotes", dan
        // apa yang ditunggu sesudahnya ditentukan keadaan tautan ujiannya.
        //
        // Yang sudah punya `interviewOutcome` dilewatkan: ia sudah diwawancara,
        // jadi tahap teknisnya pasti sudah lewat. Tanpa penjagaan ini, orang
        // yang interviewnya diulang (`NEXT_ROUND`) akan dilempar kembali ke
        // "Siap kirim teknis" — dan tombol di sana menerbitkan tautan ujian
        // kedua untuk orang yang sudah mengerjakannya.
        //
        // Sesi TANPA TES (attempts kosong) juga dilewatkan (22 September 2026):
        // itu kandidat yang dipindah langsung dari Lolos CV ke interview oleh
        // HRD. Tanpa penjagaan ini, lowongan yang punya ujian teknis
        // menyangkutkan orangnya di tab Tes teknis — padahal HRD sudah
        // memutuskan melewati seluruh tahap tes.
        if (lamaran.sesi.progress?.interviewOutcome == null && lamaran.sesi.attempts.length > 0) {
          const teknis = tabTeknis(lamaran, sekarang);
          if (teknis !== null) return teknis;
        }

        return tabSekitarInterview(lamaran.sesi, sekarang);
      }

      case 'PENAWARAN':
        return 'OFFERING';

      // Penawaran diterima, tanggal masuknya belum dicatat. Tetap di Offering:
      // yang ditunggu memang masih rangkaian penawaran yang sama, dan tab
      // Bergabung disediakan untuk orang yang BENAR-BENAR sudah masuk kerja.
      case 'DITERIMA':
        return 'OFFERING';

      // Tab tersendiri sejak 29 Agustus 2026, atas keputusan HRD. Sebelumnya
      // orang yang sudah masuk kerja menumpang di tab penawaran karena
      // rancangan lamanya tidak pernah menyebut ke mana mereka pergi.
      case 'BERGABUNG':
        return 'BERGABUNG';

      // Kandidat yang menolak penawaran, TERPISAH dari yang kita gugurkan.
      case 'PENAWARAN_DITOLAK':
        return 'MENGUNDURKAN_DIRI';

      // Menunggu dikerjakan dan sudah dikerjakan jatuh ke tab yang SAMA.
      // Bedanya terbaca sebagai keterangan per baris, bukan sebagai tab —
      // lihat `keadaanBaris()`.
      case 'TEST_SELESAI':
      case 'BELUM_MULAI':
      case 'TEST_BERJALAN':
        return 'PSIKOTES';

      // Tautan FORM KANDIDAT tanpa sesi psikotes.
      //
      // Pada alur yang berlaku sejak 29 Agustus 2026 bentuk ini **tidak
      // seharusnya ada**: form kandidat baru dikirim bersama undangan
      // interview, dan pada saat itu sesi psikotesnya sudah lama ada — dan
      // "sesi menang atas screening" membuat cabang ini tidak terpakai.
      //
      // Yang bisa sampai ke sini cuma baris LAMA, dari masa form screening
      // masih dikirim di depan. Ketiganya dipulangkan ke `LOLOS_CV`, tab yang
      // menunggu link psikotes dikirimkan — bukan ke `TIDAK_LOLOS`, karena
      // orang-orang itu tidak digugurkan siapa pun; alurnya yang berubah di
      // belakang mereka.
      case 'LOLOS_SCREENING':
      case 'MENUNGGU_TINJAUAN':
      case 'MENUNGGU_PERSETUJUAN':
        return 'LOLOS_CV';

      // Semua yang menutup proses ditampung jadi satu, dengan keterangan gugur
      // di tahap mana dibaca dari tahapnya sendiri — bukan dari tabnya. Kalau
      // tiap sebab diberi tabnya sendiri, delapan tab pertama jadi berisi dua
      // tiga orang sementara sisanya menumpuk di ujung.
      case 'TIDAK_BERSEDIA':
      case 'GAGAL_SCREENING':
      case 'SCREENING_KEDALUWARSA':
      case 'GAGAL_TEST':
      case 'GAGAL_INTERVIEW':
      case 'MANGKIR_INTERVIEW':
      // PENAWARAN_DITARIK tetap di sini: yang menarik penawaran adalah
      // perusahaan, bukan kandidatnya. Menaruhnya di "Mengundurkan diri"
      // membuat angka penolakan kandidat memuat keputusan kita sendiri.
      case 'PENAWARAN_DITARIK':
      case 'BATAL_MASUK':
      case 'KEDALUWARSA':
      case 'DIBATALKAN':
        return 'TIDAK_LOLOS';
    }
  }

  // Belum ada tautan screening maupun sesi tes: yang menentukan tinggal
  // keputusan HRD atas CV-nya.
  // Ditahan di tahap CV. Sejak 29 Agustus 2026 ia jatuh ke CADANGAN, bukan tab
  // Tunda tersendiri — lihat catatan pada `TabLamaran`.
  if (lamaran.status === 'ON_HOLD') return 'CADANGAN';
  if (lamaran.status === 'LOLOS_CV') return 'LOLOS_CV';

  // LINKED tanpa sesi yang bisa dibaca terjadi kalau sesinya dihapus atau belum
  // ikut dimuat. Dianggap sudah dikirimi tes, bukan belum discreening — kalau
  // dianggap belum, HRD akan membuatkan link kedua untuk orang yang sama.
  if (lamaran.status === 'LINKED') return 'PSIKOTES';

  return 'BELUM_SCREENING';
}

// ============================================================
// KEADAAN SATU BARIS — penanda pindah dari TAB ke ORANGNYA
//
// Sampai 28 Agustus 2026 penandanya melekat pada tab: satu daftar tab yang
// "menunggu HRD", satu lagi yang "menunggu kandidat". Itu bisa selama tiap
// tahap punya dua tab terpisah — satu untuk yang sedang dikerjakan kandidat,
// satu untuk yang menunggu dibaca HRD.
//
// Sejak tabnya digabung (29 Agustus 2026), satu tab memuat KEDUA keadaan itu
// sekaligus. Penanda tingkat tab jadi tidak bisa benar: menandai seluruh tab
// "menunggu HRD" membuat sepuluh orang yang sedang mengerjakan tesnya terbaca
// seperti pekerjaan yang menumpuk, dan sebaliknya.
//
// Menghitungnya per orang justru MEMPERBAIKI hal yang selama ini salah: tab
// Penjadwalan seluruhnya ditandai menunggu HRD, padahal sebagian isinya sudah
// dijadwalkan dan tinggal menunggu harinya tiba.
// ============================================================

/**
 * Apa yang sedang ditunggu satu baris.
 *
 * Ini yang digambar sebagai keterangan di tabel, yang menentukan urutan baris,
 * dan yang dihitung jadi angka "N perlu ditinjau" di sebelah nama tab.
 */
export type KeadaanBaris =
  /** HRD belum mengirimkan tautan/link yang jadi langkah berikutnya. */
  | 'BELUM_DIKIRIM'
  /** Sudah dikirim, sedang di tangan kandidat. */
  | 'MENUNGGU_KANDIDAT'
  /** Kandidat sudah mengirimkan; menunggu dibaca HRD. */
  | 'SIAP_DITINJAU'
  /** Interview sudah dijadwalkan, harinya belum tiba. */
  | 'TERJADWAL'
  /** Bola di HRD, tapi bukan salah satu di atas. */
  | 'PERLU_TINDAKAN'
  /** Prosesnya berhenti. */
  | 'TERTUTUP';

/** Keadaan yang berarti tidak akan bergerak sampai HRD membukanya. */
const KEADAAN_MENUNGGU_HRD: ReadonlySet<KeadaanBaris> = new Set<KeadaanBaris>([
  'BELUM_DIKIRIM',
  'SIAP_DITINJAU',
  'PERLU_TINDAKAN',
]);

export function keadaanMenungguHrd(k: KeadaanBaris): boolean {
  return KEADAAN_MENUNGGU_HRD.has(k);
}

/**
 * Urutan tampil: yang menuntut tindakan naik ke atas.
 *
 * Angka kecil lebih dulu. `SIAP_DITINJAU` paling atas karena itulah pekerjaan
 * yang benar-benar menumpuk — pada tab gabungan, yang sudah selesai dikerjakan
 * kandidat harus langsung terlihat tanpa HRD menggulir melewati orang-orang
 * yang tesnya masih berjalan.
 */
const URUTAN_KEADAAN: Record<KeadaanBaris, number> = {
  SIAP_DITINJAU: 0,
  BELUM_DIKIRIM: 1,
  PERLU_TINDAKAN: 2,
  TERJADWAL: 3,
  MENUNGGU_KANDIDAT: 4,
  TERTUTUP: 5,
};

export function urutanKeadaan(k: KeadaanBaris): number {
  return URUTAN_KEADAAN[k];
}

/** Keadaan tautan screening/ujian, dibaca sebagai keadaan baris. */
function keadaanTautan(t: ScreeningUntukTahap | null): KeadaanBaris {
  if (t === null) return 'BELUM_DIKIRIM';
  if (t.status === 'SETUJU') return 'SIAP_DITINJAU';
  return 'MENUNGGU_KANDIDAT';
}

/**
 * Apa yang sedang ditunggu dari satu lamaran.
 *
 * MURNI, dan sengaja dihitung dari data yang sama dengan `tahapLamaran()` —
 * bukan diturunkan dari tabnya. Kalau diturunkan dari tab, tab gabungan hanya
 * bisa menjawab satu keadaan untuk seluruh isinya, dan itu persis masalah yang
 * hendak dihilangkan.
 */
export function keadaanBaris(lamaran: LamaranUntukTab, sekarang: Date): KeadaanBaris {
  const tab = tahapLamaran(lamaran, sekarang);

  switch (tab) {
    case 'CADANGAN':
    case 'MENGUNDURKAN_DIRI':
    case 'TIDAK_LOLOS':
    case 'BERGABUNG':
      return 'TERTUTUP';

    // CV-nya menunggu dibaca, dan link psikotesnya menunggu dikirim.
    case 'BELUM_SCREENING':
      return 'PERLU_TINDAKAN';
    case 'LOLOS_CV':
      return 'BELUM_DIKIRIM';

    case 'PSIKOTES': {
      // Sesi yang belum terbaca (`status = LINKED` tanpa relasinya) dianggap
      // sudah dikirim, sejalan dengan `tahapLamaran()` — kalau dianggap belum,
      // HRD akan mengirimkan link kedua untuk orang yang sama.
      if (!lamaran.sesi) return 'MENUNGGU_KANDIDAT';
      return lamaran.sesi.status === SessionStatus.COMPLETED
        ? 'SIAP_DITINJAU'
        : 'MENUNGGU_KANDIDAT';
    }

    case 'TES_TEKNIS':
      return keadaanTautan(lamaran.ujian);

    case 'INTERVIEW': {
      // Sudah dijadwalkan tapi harinya belum tiba: tidak ada yang bisa
      // dikerjakan siapa pun sampai harinya. Dibedakan dari yang belum
      // dijadwalkan sama sekali — yang itu tidak akan bergerak sampai HRD
      // mengaturnya.
      if (lamaran.sesi?.interviewAt) return 'TERJADWAL';
      return 'PERLU_TINDAKAN';
    }

    // Jadwalnya sudah lewat dan hasilnya menunggu dicatat, atau penawarannya
    // menunggu disiapkan. Keduanya menunggu HRD.
    case 'HASIL_INTERVIEW':
      return 'PERLU_TINDAKAN';

    // Penawaran yang sudah dikirim menunggu KANDIDAT, dan inilah keadaan yang
    // paling mahal kalau didiamkan: orang di sini sedang menimbang tawaran
    // lain. Yang sudah diterima dan tinggal dicatat tanggal masuknya menunggu
    // HRD.
    case 'OFFERING':
      return lamaran.sesi?.progress?.offerStatus === OfferStatus.ACCEPTED
        ? 'PERLU_TINDAKAN'
        : 'MENUNGGU_KANDIDAT';
  }
}
