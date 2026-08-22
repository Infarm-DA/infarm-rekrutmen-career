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
 * Tidak persis delapan seperti rancangan aslinya, dan bedanya disengaja:
 *
 *  - `SIAP_TES` dipisah dari `FORM_MASUK` karena tindakannya berbeda. Yang
 *    pertama menunggu dibuatkan link; yang kedua menunggu dibaca.
 *  - `TUNDA` dipertahankan karena sudah ada sebelum tab ini dibuat, dan
 *    menghapusnya akan membuat lamaran yang sedang ditahan hilang dari layar.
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
  | 'BELUM_SCREENING'
  | 'LOLOS_CV'
  | 'DIKIRIM_WA'
  | 'FORM_MASUK'
  | 'SIAP_TES'
  | 'DIKIRIM_TES'
  | 'TES_SELESAI'
  // --- Sesudah tes: pecahan dari tab lama 'SETELAH_TES' ---
  | 'PENJADWALAN'
  | 'HASIL_INTERVIEW'
  | 'OFFERING'
  | 'FORM_OFFERING'
  | 'MENGUNDURKAN_DIRI'
  // --- Yang menutup, atau menahan ---
  | 'CADANGAN'
  | 'TUNDA'
  | 'TIDAK_LOLOS';

export type LamaranUntukTab = {
  status: 'NEW' | 'LINKED' | 'ON_HOLD' | 'IGNORED' | 'LOLOS_CV';
  screening: ScreeningUntukTahap | null;
  sesi: SesiUntukTahap | null;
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
  if (hasil === InterviewOutcome.NEXT_ROUND) return 'PENJADWALAN';

  if (sesi.interviewAt === null) return 'PENJADWALAN';

  const selesai = sesi.interviewAt.getTime() + sesi.interviewMinutes * 60_000;
  return selesai <= sekarang.getTime() ? 'HASIL_INTERVIEW' : 'PENJADWALAN';
}

export function tahapLamaran(lamaran: LamaranUntukTab, sekarang: Date): TabLamaran {
  if (lamaran.status === 'IGNORED') return 'TIDAK_LOLOS';

  const tahap = tahapKandidat({ screening: lamaran.screening, sesi: lamaran.sesi }, sekarang);

  if (tahap !== null) {
    switch (tahap) {
      case 'CADANGAN':
        return 'CADANGAN';

      // Sudah lewat dari tes. Dipisahkan dari TES_SELESAI supaya tab itu tetap
      // berarti "menunggu HRD meninjau hasil", bukan campuran.
      case 'INTERVIEW':
      case 'INTERVIEW_ULANG':
        // Sesi selalu ada di sini — kedua tahap ini hanya bisa datang dari
        // tahapRekrutmen(). Cabang tanpa sesi tetap ditulis supaya tidak perlu
        // tanda seru non-null, dan jatuhnya ke tab yang paling awal.
        return lamaran.sesi ? tabSekitarInterview(lamaran.sesi, sekarang) : 'PENJADWALAN';

      case 'PENAWARAN':
        return 'OFFERING';

      // Sudah menerima penawaran. BERGABUNG ikut di sini, bukan di tab penutup:
      // menaruh orang yang berhasil direkrut di "Tidak lolos" salah arti, dan
      // rancangannya belum menyebut tab "Bergabung" tersendiri. Kalau HRD
      // menginginkannya, itu tab ke-16 dan keputusannya milik HRD.
      case 'DITERIMA':
      case 'BERGABUNG':
        return 'FORM_OFFERING';

      // Kandidat yang menolak penawaran, TERPISAH dari yang kita gugurkan.
      case 'PENAWARAN_DITOLAK':
        return 'MENGUNDURKAN_DIRI';

      case 'TEST_SELESAI':
        return 'TES_SELESAI';
      case 'BELUM_MULAI':
      case 'TEST_BERJALAN':
        return 'DIKIRIM_TES';

      case 'LOLOS_SCREENING':
        return 'SIAP_TES';
      case 'MENUNGGU_TINJAUAN':
        return 'FORM_MASUK';
      case 'MENUNGGU_PERSETUJUAN':
        return 'DIKIRIM_WA';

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
  if (lamaran.status === 'ON_HOLD') return 'TUNDA';
  if (lamaran.status === 'LOLOS_CV') return 'LOLOS_CV';

  // LINKED tanpa sesi yang bisa dibaca terjadi kalau sesinya dihapus atau belum
  // ikut dimuat. Dianggap sudah dikirimi tes, bukan belum discreening — kalau
  // dianggap belum, HRD akan membuatkan link kedua untuk orang yang sama.
  if (lamaran.status === 'LINKED') return 'DIKIRIM_TES';

  return 'BELUM_SCREENING';
}

/** Tab yang bolanya di tangan HRD. Sisanya menunggu kandidat, atau sudah tutup. */
const TAB_MENUNGGU_HRD: ReadonlySet<TabLamaran> = new Set<TabLamaran>([
  'BELUM_SCREENING',
  'LOLOS_CV',
  'FORM_MASUK',
  'SIAP_TES',
  'TES_SELESAI',
  // Penjadwalan ikut walau sebagian isinya sudah dijadwalkan dan tinggal
  // menunggu harinya: yang belum dijadwalkan tidak akan bergerak sampai HRD
  // membukanya, dan itu yang perlu terlihat. Barisnya sendiri menyebutkan mana
  // yang sudah punya jadwal.
  'PENJADWALAN',
  'HASIL_INTERVIEW',
  'FORM_OFFERING',
]);

export function tabMenungguHrd(tab: TabLamaran): boolean {
  return TAB_MENUNGGU_HRD.has(tab);
}

/**
 * Tab yang menunggu KANDIDAT, dan karena itu bisa "diam terlalu lama".
 *
 * Hanya di kedua tab ini penanda lama-diam ada gunanya: di tab yang menunggu
 * HRD, yang diam bukan kandidatnya melainkan kita sendiri, dan menandainya
 * sebagai keterlambatan orang lain menyesatkan.
 */
const TAB_MENUNGGU_KANDIDAT: ReadonlySet<TabLamaran> = new Set<TabLamaran>([
  'DIKIRIM_WA',
  'DIKIRIM_TES',
  // Penawaran yang sudah dikirim dan belum dijawab. Inilah tab yang paling
  // mahal kalau didiamkan: kandidat di sini sedang menimbang tawaran lain.
  'OFFERING',
]);

export function tabMenungguKandidat(tab: TabLamaran): boolean {
  return TAB_MENUNGGU_KANDIDAT.has(tab);
}
