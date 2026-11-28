import {
  AttemptStatus,
  HiringDecision,
  InterviewOutcome,
  OfferStatus,
  OnboardingStatus,
  SessionStatus,
} from '@prisma/client';

import { isAttemptFinished } from './attempt-status';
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
  /**
   * Bertanda TIDAK HADIR (9j butir 6) — dari HRD atau dari penilai, DIHITUNG
   * pemuatnya dengan `tandaTidakHadir()` (`penilaian-interview.ts`), bukan
   * dibaca dari satu kolom. Hanya tanda: kandidatnya tetap di tab Interview,
   * keadaan "Tidak hadir". WAJIB dimuat, alasan yang sama dengan interviewAt.
   */
  tidakHadir: boolean;
  /**
   * Masa berlaku link tes (20 Oktober 2026). Dipakai `keadaanBaris()` untuk
   * keadaan "Kedaluwarsa" di tab Psikotes: status `EXPIRED` baru ditulis server
   * saat seseorang membuka linknya, jadi link yang lewat masa berlakunya tanpa
   * pernah dibuka tetap berstatus PENDING — dan tanpa kolom ini terbaca
   * "menunggu kandidat" selamanya.
   */
  expiresAt: Date;
  /**
   * Lowongan sesi ini memakai tes teknis atau tidak SAAT keputusan "lanjut
   * interview" dicatat (H7c, temuan P10). NULL = keputusan sebelum kolomnya
   * ada. WAJIB dimuat, alasan yang sama dengan interviewAt.
   */
  ujianSaatLolos: boolean | null;
  /**
   * Link tes diganti dan link barunya belum sampai ke kandidat (H7c). Terisi =
   * keadaan "Link baru belum dikirim" di tab Psikotes. WAJIB dimuat.
   */
  linkBaruSejak: Date | null;
  /**
   * Alur gabung psikotes + tes teknis (9i Tahap 6): 'GABUNG' = tes teknis sudah ikut
   * link ini dan diputuskan bersama psikotesnya, jadi tahap Tes teknis lama
   * dilewati sesudah "Pindahkan ke Interview". WAJIB dimuat.
   */
  alur: string | null;
  /** Kandidat sudah mengisi data diri (lencana "Dibuka", 9h jawaban 4). WAJIB dimuat. */
  dataDiri: boolean;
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
// `dataDiri` hanya dibaca lencana — halaman sesi & dasbor memanggil fungsi ini dengan sesi utuh.
export function tahapRekrutmen(sesi: Omit<SesiUntukTahap, 'dataDiri' | 'tidakHadir'>): Tahap {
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

  // Sesi TANPA tes (langsung interview) yang DIBATALKAN HRD: batalnya menang atas
  // keputusan "interview" yang ditulis saat sesinya dibuat (B7, audit 4 November
  // 2026). Dulu ia tetap di tab Interview — dan tautan penilainya tetap hidup.
  // Sesi bertes tidak terkena: tombol Batalkan sudah hilang begitu tesnya selesai.
  if (sesi.status === SessionStatus.CANCELLED && sesi.attempts.length === 0) return 'DIBATALKAN';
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
  /**
   * Prescreening lewat WhatsApp (`JenisTautan.PRESCREENING_WA`, 20 Oktober
   * 2026, siang) — bukan tautan: tidak pernah "dijawab" di aplikasi dan tidak
   * pernah kedaluwarsa. Hanya bermakna pada bidang `prescreening`.
   */
  lewatWa?: boolean;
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
  // Tab "Hasil interview" DIGABUNG ke sini (9j butir 2, 4 November 2026): yang
  // dulu menunggu di sana kini keadaan "Perlu keputusan" di tab Interview. Kunci
  // `HASIL_INTERVIEW` yang tersimpan di riwayat lama dibaca lewat `bacaTabTersimpan()`.
  | 'INTERVIEW'
  | 'OFFERING'
  | 'BERGABUNG'
  // ---------------- TERTUTUP: di belakang satu tombol ----------------
  | 'CADANGAN'
  | 'MENGUNDURKAN_DIRI'
  | 'TIDAK_LOLOS';

/**
 * Tab tempat keputusan atas HASIL TES (DECIDE: lanjut interview, tidak lolos,
 * cadangan, atau mencabutnya) boleh diambil (BUG-006, keputusan HRD
 * 29 Oktober 2026). Di luar ini route DECIDE menolak. Belum ada jalur
 * pengecualian "koreksi admin beralasan".
 */
export const TAB_BOLEH_PUTUSKAN: readonly TabLamaran[] = ['PSIKOTES', 'TES_TEKNIS'];

/** Satu kalimat penolakan untuk server DAN panel keputusan di halaman sesi. */
export function pesanKeputusanTerkunci(namaTab: string): string {
  return (
    `Keputusan atas hasil tes hanya bisa diubah selama kandidat di tahap Psikotes atau Tes teknis. ` +
    `Kandidat ini sudah di tahap ${namaTab}. Kalau orangnya tidak dilanjutkan, pakai "Tidak lolos" di Progress rekrutmen.`
  );
}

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

/**
 * Kunci tab yang TERSIMPAN (baris `riwayat_tahap`, alamat lama) → tab sekarang.
 * "Hasil interview" dilebur ke "Interview" (9j butir 2, 4 November 2026); riwayat
 * dan alamat `?tab=HASIL_INTERVIEW` dari sebelum itu tetap terbaca. Kunci tak
 * dikenal → null (pemanggil memutuskan: abaikan, atau jatuh ke tab bawaan).
 */
export function bacaTabTersimpan(t: string | null | undefined): TabLamaran | null {
  if (!t) return null;
  if (t === 'HASIL_INTERVIEW') return 'INTERVIEW';
  return (TAB_PERJALANAN as readonly string[]).includes(t) || (TAB_TERTUTUP as readonly string[]).includes(t)
    ? (t as TabLamaran)
    : null;
}

/**
 * Kandidat yang prosesnya MASIH BERJALAN — dasar "N kandidat masih berjalan"
 * saat lowongan ditutup (keputusan HRD 21 Oktober 2026).
 *
 * Aturannya SAMA dengan `keadaanBaris() === 'TERTUTUP'`, dibalik: tab
 * perjalanan selain Bergabung. Yang sudah bergabung prosesnya selesai, dan
 * Cadangan sedang ditahan — keduanya tidak terpengaruh lowongan yang ditutup.
 * `cek:tahap` mengunci bahwa keduanya tidak pernah berselisih.
 */
export function masihBerjalan(tab: TabLamaran): boolean {
  return (TAB_PERJALANAN as readonly TabLamaran[]).includes(tab) && tab !== 'BERGABUNG';
}

/**
 * Tahap mana yang DIPAKAI lowongan seorang kandidat (20 Oktober 2026).
 *
 * Dasar "tahap yang tidak dipakai lowongan dilewati otomatis" — keputusan HRD,
 * `docs/keputusan-alur-ui-2026-10.md` bagian 2. **Diturunkan dari pemetaan
 * lowongan SAAT INI, tidak disimpan**, dan hanya menentukan selama belum ada
 * jejak pengiriman: begitu sesuatu sudah dikirim, jejaknya yang menentukan tab
 * (lihat `tabSesudahLolosCv()`). Kalau pemetaan yang menang atas jejak, HRD
 * yang mengubah paket satu lowongan memindahkan puluhan orang yang sedang
 * mengerjakan tesnya ke tab lain — tanpa satu pun error.
 */
export type PaketTahap = {
  // TIDAK ADA bidang SoW, dan itu disengaja (Tahap H2, 23 Oktober 2026). SoW
  // bukan syarat apa pun (keputusan bagian 4.5): hanya prescreening yang
  // menentukan Lolos CV dilewati atau tidak. Bidang `sow` yang dulu ada di sini
  // diisi dari pustaka naskah, tidak dibaca siapa pun, dan menunggu dibaca orang
  // berikutnya yang mengira SoW masih syarat — lalu SoW diam-diam jadi gerbang
  // lagi tanpa satu pun error. Jangan dikembalikan.
  /**
   * Lowongan MEMAKAI prescreening, mode apa pun — lihat `memakaiPrescreening()`:
   *  - mode WHATSAPP: lowongan memasang form prescreening ATAU punya template
   *    prescreening WhatsApp sendiri (H7b, 21 Oktober 2026);
   *  - mode APLIKASI: lowongan memasang form prescreening, terbit atau belum.
   */
  prescreening: boolean;
  /** Cara prescreening lowongan ini dikirim. */
  modePrescreening: 'WHATSAPP' | 'APLIKASI';
  /** Lowongan punya paket psikotes. */
  tes: boolean;
  /** Lowongan memasang ujian tulis / tes teknis. */
  ujian: boolean;
};

/**
 * Lowongan memakai prescreening atau tidak — SATU aturan untuk kedua pembaca
 * pemetaan (`paketTahapLowongan()` dan `ringkasSemuaLowongan()`).
 *
 * Mode WhatsApp: **form prescreening yang dipasang ATAU template-nya**
 * (keputusan HRD 21 Oktober 2026, H7b — temuan P7). Sebelumnya hanya template
 * yang dibaca, jadi lowongan yang MEMASANG prescreening tapi belum sempat
 * ditulis templatenya terbaca tanpa prescreening, dan kandidat barunya
 * melompati Lolos CV langsung ke Psikotes tanpa satu pun tanda. Sekarang
 * pemetaanlah yang menentukan; template yang belum ada cuma membuat
 * pengirimannya tertahan (`halanganPrescreeningWa()`), dan barisnya berlencana
 * "template prescreening belum ada".
 *
 * Template TANPA form tetap dihitung memakai: soalnya boleh ditulis langsung di
 * template (keputusan 20 Oktober 2026 malam). Tanpa keduanya = tanpa
 * prescreening, seperti dulu.
 */
export function memakaiPrescreening(p: {
  modePrescreening: 'WHATSAPP' | 'APLIKASI';
  adaTemplateWa: boolean;
  adaFormPrescreening: boolean;
}): boolean {
  return p.modePrescreening === 'WHATSAPP' ? p.adaTemplateWa || p.adaFormPrescreening : p.adaFormPrescreening;
}

/**
 * Lowongan mode WhatsApp yang memasang prescreening tapi BELUM punya template —
 * kandidatnya tertahan di Lolos CV sampai template ditulis (H7b). Dasar lencana
 * "template prescreening belum ada" di Progress rekrutmen.
 */
export function templatePrescreeningKurang(p: {
  modePrescreening: 'WHATSAPP' | 'APLIKASI';
  adaTemplateWa: boolean;
  adaFormPrescreening: boolean;
}): boolean {
  return p.modePrescreening === 'WHATSAPP' && p.adaFormPrescreening && !p.adaTemplateWa;
}

export type LamaranUntukTab = {
  status: 'NEW' | 'LINKED' | 'ON_HOLD' | 'IGNORED' | 'LOLOS_CV' | 'MENGUNDURKAN_DIRI';

  /**
   * Tab tempat lamaran ini dicadangkan lewat jalur umum (21 Oktober 2026),
   * atau null. Terisi = ON_HOLD menang atas jejak apa pun. WAJIB, bukan
   * opsional: pemanggil yang lupa memuatnya ditolak typecheck — kalau
   * opsional, orang yang dicadangkan di Interview diam-diam tetap tergambar di
   * Interview.
   */
  tahapCadangan: string | null;

  /**
   * Jenis surat lamaran ini yang tertahan jatah email (`mail_delivery` GAGAL/JATAH). WAJIB:
   * pemanggil yang lupa memuatnya ditolak typecheck — kalau opsional, baris diam-diam tetap
   * tertulis "Terkirim" untuk surat yang tidak pernah berangkat.
   */
  suratTertahan: readonly string[];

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

  /**
   * Tautan **prescreening** (SoW + form prescreening) — dikirim di tahap
   * Lolos CV (20 Oktober 2026). Bidang tersendiri dengan alasan yang sama
   * dengan `ujian`: jenisnya kolom, bukan ditebak dari isinya.
   */
  prescreening: ScreeningUntukTahap | null;

  /** Sesi PSIKOTES. Ia juga pembawa jadwal & keputusan interview. */
  sesi: SesiUntukTahap | null;

  /**
   * Tahap yang dipakai lowongannya — `null` kalau lamarannya belum
   * dipetakan ke lowongan. **Null berarti TIDAK ADA YANG DILEWATI**: tanpa
   * lowongan tidak ada dasar untuk menyimpulkan bahwa satu tahap tidak dipakai,
   * dan menebak di sini berarti orang lompat ke tab yang tombolnya lalu ditolak
   * server.
   *
   * Menggantikan `adaUjian` (20 Oktober 2026), yang artinya sekarang
   * `paket?.ujian ?? false`.
   */
  paket: PaketTahap | null;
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
 * Tab sesudah diputuskan lanjut interview (9j, 4 November 2026): **satu tab
 * Interview** sampai HRD memutuskan, lalu Offering.
 *
 * Dulu dua tab — Interview (belum dijadwalkan / harinya belum tiba) dan Hasil
 * interview (harinya lewat, hasil belum dicatat; atau lolos, penawaran belum
 * disiapkan). Sejak 9j butir 2 keduanya digabung, dan bedanya jadi KEADAAN
 * baris (`keadaanInterview()`): Belum dijadwalkan · Terjadwal · Perlu keputusan
 * · Tidak hadir. Hasil "Lolos" = "Pindahkan ke Offering" (9j butir 9) — langsung
 * ke Offering, penawaran disiapkan di sana; keadaan "lolos, penawaran belum
 * disiapkan" tidak ada lagi.
 *
 * Hasil lama `NEXT_ROUND` ("Perlu interview lanjutan", pilihan yang dihapus 9j
 * butir 1) tetap di Interview, keadaan "Perlu keputusan". Hasil `FAILED` &
 * `NO_SHOW` dari sebelum 9j tidak sampai ke sini — `tahapRekrutmen()` sudah
 * menaruhnya di Tidak lolos.
 */
function tabSekitarInterview(sesi: SesiUntukTahap): TabLamaran {
  if (sesi.progress?.interviewOutcome === InterviewOutcome.PASSED) return 'OFFERING';
  return 'INTERVIEW';
}

/** Keadaan baris di tab Interview gabungan (9j butir 2). */
export type KeadaanInterview = 'BELUM_DIJADWALKAN' | 'TERJADWAL' | 'SURAT_TERTAHAN' | 'PERLU_KEPUTUSAN' | 'TIDAK_HADIR';

/**
 * Keadaan satu kandidat di tab Interview. Urutan pemeriksaan yang menentukan:
 *
 *  1. belum ada jadwal → Belum dijadwalkan (hasil lama `NEXT_ROUND` tanpa jadwal
 *     pun di sini — tidak ada yang bisa diputuskan tanpa jadwal);
 *  2. bertanda tidak hadir → Tidak hadir (tanda menang atas jam);
 *  3. hasil lama `NEXT_ROUND` → Perlu keputusan;
 *  4. jadwal sudah BERAKHIR → Perlu keputusan; belum → Terjadwal.
 *
 * "Berakhir" dihitung dari **akhir** interview (`interviewAt` +
 * `interviewMinutes`), bukan dari awalnya — interview pukul 09.00 tidak menuntut
 * keputusan pada pukul 09.01, selagi orangnya masih di ruangan. Titik waktu
 * MUTLAK, tanpa digeser ke WIB (jamnya sudah pasti; menggesernya salah 7 jam).
 */
export function keadaanInterview(sesi: SesiUntukTahap, sekarang: Date): KeadaanInterview {
  if (sesi.interviewAt === null) return 'BELUM_DIJADWALKAN';
  if (sesi.tidakHadir) return 'TIDAK_HADIR';
  if (sesi.progress?.interviewOutcome === InterviewOutcome.NEXT_ROUND) return 'PERLU_KEPUTUSAN';
  const selesai = sesi.interviewAt.getTime() + sesi.interviewMinutes * 60_000;
  return selesai <= sekarang.getTime() ? 'PERLU_KEPUTUSAN' : 'TERJADWAL';
}

/**
 * Urutan baris di tab Interview (9j butir 2): yang belum dijadwalkan di atas,
 * lalu menurut jadwal interview (paling dekat dulu). Pembanding untuk `sort`.
 */
export function urutanJadwalInterview(a: Date | null, z: Date | null): number {
  if (a === null && z === null) return 0;
  if (a === null) return -1;
  if (z === null) return 1;
  return a.getTime() - z.getTime();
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
function tabTeknis(
  u: ScreeningUntukTahap | null,
  pakaiUjian: boolean,
  sekarang: Date,
): TabLamaran | null {
  // Lowongan tanpa ujian teknis melewati tahap ini seluruhnya. Diperiksa lebih
  // dulu supaya tautan ujian yang terlanjur terbit untuk lowongan yang
  // kemudian membuang ujiannya tidak menyangkutkan orangnya.
  if (!pakaiUjian) return null;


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

/**
 * Tab untuk kandidat yang sudah lolos CV dan BELUM punya sesi tes — gerbang
 * Lolos CV lalu tahap-tahap yang dilewati otomatis (20 Oktober 2026).
 *
 * Pola "pindah dulu, kirim di tab tujuan" (keputusan HRD, bagian 2): lolos dari
 * satu tahap cuma memindahkan orangnya, dan tombol kirim ada di tab tujuan.
 * Karena itu tab di sini dihitung dari dua sumber, dengan urutan yang tegas:
 *
 *  1. **Jejak pengiriman** — tautan prescreening, atau tautan ujian. Begitu ada,
 *     dialah yang menentukan, apa pun pemetaan lowongan sekarang.
 *  2. **Pemetaan lowongan saat ini** (`paket`) — hanya selama belum ada jejak.
 *
 * Kalau urutannya dibalik, HRD yang memasang prescreening ke satu lowongan
 * menarik kembali ke Lolos CV orang-orang yang tautan ujiannya sudah di tangan
 * mereka — tanpa satu pun error, cuma orang yang tiba-tiba pindah tab.
 */
function tabSesudahLolosCv(lamaran: LamaranUntukTab, sekarang: Date): TabLamaran {
  const paket = lamaran.paket;
  const p = lamaran.prescreening;
  const u = lamaran.ujian;

  // --- Gerbang Lolos CV: SoW + prescreening ---
  // Dilewati kalau sudah ada jejak SESUDAHNYA (tautan ujian): orangnya jelas
  // sudah melewati gerbang ini, entah lewat jalur mana.
  // Tautan FORM LAMA (sebelum 29 Agustus 2026) yang sudah diputuskan LANJUT
  // dihitung gerbang yang sudah dilewati — itu memang gerbang yang sama, di masa
  // alurnya masih begitu.
  const gerbangLama = lamaran.formKandidat?.hasilTinjauan === 'LANJUT';

  if (u === null && !gerbangLama) {
    if (p !== null) {
      // Dibaca dari yang paling jauh, seperti seluruh berkas ini.
      if (p.hasilTinjauan === 'CADANGAN') return 'CADANGAN';
      if (p.hasilTinjauan === 'TIDAK_LOLOS') return 'TIDAK_LOLOS';
      // MENUNGGU, SETUJU, TIDAK_BERSEDIA, dan kedaluwarsa semuanya TETAP di
      // Lolos CV. "SoW tidak disetujui" cuma keterangan — keputusannya tetap
      // di HRD (keputusan 20 Oktober 2026), jadi orangnya tidak boleh hilang
      // ke Tidak lolos sebelum ada yang membaca jawabannya. Tautan yang
      // kedaluwarsa tetap di sini juga, karena Perpanjang link-nya ada di sini.
      if (p.hasilTinjauan !== 'LANJUT') return 'LOLOS_CV';
    } else if (paket === null || paket.prescreening) {
      // Belum dikirim apa pun, dan lowongannya memakai gerbang ini — atau
      // lamarannya belum dipetakan, dan tanpa pemetaan tidak ada yang dilewati.
      //
      // SoW TIDAK ikut menentukan lagi (20 Oktober 2026, siang): SoW kini di
      // Google Docs, dan lowongan tanpa prescreening melewati Lolos CV apa pun
      // SoW-nya — termasuk mode aplikasi yang memilih SoW dari pustaka.
      return 'LOLOS_CV';
    }
  }

  // --- Psikotes ---
  // Belum ada sesi (fungsi ini hanya dipanggil tanpa sesi), jadi yang tampil
  // adalah "belum dikirim link". Lowongan yang belum dipetakan juga berhenti
  // di sini — paket tesnya memang tidak bisa dibaca, dan tombol kirim di tab
  // Psikotes yang akan menerangkannya.
  //
  // Alur gabung (9i butir 4 & 5): lowongan TES TEKNIS SAJA juga berangkat dari
  // tab "Psikotes & Tes teknis" — linknya satu link gabung (sesi tanpa tes
  // psikotes + tes teknis). Hanya tautan ujian bertoken LAMA (`u` terisi) yang
  // masih dibaca di tab Tes teknis (alur lama).
  if (u === null && (paket === null || paket.tes || paket.ujian)) return 'PSIKOTES';

  // --- Tes teknis, lalu interview ---
  // Tautan ujian yang SUDAH ADA tetap dibaca walau lowongannya kemudian
  // membuang ujiannya — jejak menang atas pemetaan.
  const teknis = tabTeknis(u, u !== null || (paket?.ujian ?? false), sekarang);
  if (teknis !== null) return teknis;
  return 'INTERVIEW';
}

/**
 * Ke tab mana kandidat yang BARU dipindahkan ke Lolos CV akan jatuh, menurut
 * pemetaan lowongannya (20 Oktober 2026).
 *
 * Dipakai jendela "Pindahkan ke Lolos CV" untuk kotak "Yang terjadi setelah
 * disimpan". Sengaja memanggil aturan yang SAMA dengan `tahapLamaran()`, bukan
 * menyalinnya: dua aturan untuk satu pertanyaan pasti menyimpang, dan yang
 * menyimpang muncul sebagai jendela yang menjanjikan "langsung ke Psikotes"
 * untuk orang yang lalu muncul di Lolos CV. `cek:tahap` menguncinya.
 */
export function tujuanSetelahLolosCv(paket: PaketTahap | null, sekarang: Date): TabLamaran {
  return tahapLamaran(
    { status: 'LOLOS_CV', tahapCadangan: null, suratTertahan: [], formKandidat: null, ujian: null, prescreening: null, sesi: null, paket },
    sekarang,
  );
}

/** Tahap yang disebut kartu "Perjalanan pelamar lowongan ini", urut. */
export type LangkahPerjalanan = {
  tahap: 'BELUM_SCREENING' | 'LOLOS_CV' | 'PSIKOTES' | 'TES_TEKNIS' | 'INTERVIEW';
  dipakai: boolean;
};

/**
 * Tahap mana yang dilalui pelamar satu lowongan, menurut pemetaannya (Tahap H2,
 * 23 Oktober 2026) — dasar kartu "Perjalanan pelamar" di Rincian lowongan.
 *
 * Tahap PERTAMA yang dipakai sesudah Lolos CV dibaca dari `tujuanSetelahLolosCv()`
 * — aturan corong yang sama, bukan salinannya — jadi kartu ini tidak mungkin
 * menjanjikan "langsung ke Psikotes" untuk lowongan yang pelamarnya lalu muncul
 * di Lolos CV. `cek:tahap` mengunci keduanya sepakat untuk seluruh kombinasi.
 * Tahap sesudahnya cukup dibaca dari paketnya: tanpa jejak apa pun, psikotes
 * dan tes teknis memang hanya bergantung pada `tes` dan `ujian`.
 */
export function perjalananLowongan(paket: PaketTahap, sekarang: Date): LangkahPerjalanan[] {
  const pertama = tujuanSetelahLolosCv(paket, sekarang);
  return [
    { tahap: 'BELUM_SCREENING', dipakai: true },
    { tahap: 'LOLOS_CV', dipakai: pertama === 'LOLOS_CV' },
    { tahap: 'PSIKOTES', dipakai: paket.tes },
    { tahap: 'TES_TEKNIS', dipakai: paket.ujian },
    { tahap: 'INTERVIEW', dipakai: true },
  ];
}

/**
 * Boleh-tidaknya link psikotes diterbitkan untuk satu lamaran (20 Oktober 2026).
 *
 * Keputusan HRD, bagian 4.5: link psikotes hanya boleh terbit kalau
 * prescreening sudah diputuskan LANJUT (mode apa pun — baris PRESCREENING_WA
 * memakai kolom keputusan yang sama), atau lowongannya memang tanpa
 * prescreening. **SoW bukan syarat** sejak 20 Oktober 2026 siang.
 * **Dijaga server** (`terbitkanLinkTes()`), bukan cuma tombolnya — dan
 * keduanya membaca fungsi ini, supaya tombol yang muncul tidak pernah ditolak
 * server dengan alasan yang tidak disebut layar.
 *
 * Tautan FORM LAMA (sebelum 29 Agustus 2026) yang diputuskan LANJUT ikut
 * diterima: itu gerbang yang sama di masa alurnya masih begitu, dan menolaknya
 * menyangkutkan orang yang dulu sudah diloloskan HRD.
 *
 * **Jejak menang atas pemetaan** (keputusan HRD 22 Oktober 2026, K3 — temuan
 * P6): kandidat yang SUDAH dikirimi prescreening (WhatsApp maupun `/s/`) tetap
 * butuh keputusan "Lanjut" yang tercatat, walau prescreening sudah dilepas dari
 * lowongannya. Sebelumnya `paket.prescreening = false` membuka gerbangnya —
 * orang yang sedang ditunggu jawabannya dikirimi psikotes tanpa keputusan
 * siapa pun, sementara tabnya sendiri (`tabSesudahLolosCv()`) menahannya di
 * Lolos CV. Tab dan gerbang sekarang membaca hal yang sama.
 */
export function bolehKirimPsikotes(l: {
  paket: PaketTahap | null;
  prescreening: Pick<ScreeningUntukTahap, 'hasilTinjauan'> | null;
  formKandidat: Pick<ScreeningUntukTahap, 'hasilTinjauan'> | null;
}): boolean {
  if (l.prescreening?.hasilTinjauan === 'LANJUT') return true;
  if (l.formKandidat?.hasilTinjauan === 'LANJUT') return true;
  if (l.prescreening !== null) return false; // sudah dikirimi, belum "Lanjut" — apa pun pemetaannya kini
  if (l.paket === null) return true; // tanpa lowongan, penolakannya datang dari paket tes yang kosong
  return !l.paket.prescreening;
}

/**
 * Mode prescreening SATU KANDIDAT (keputusan HRD 22 Oktober 2026, K3 — temuan
 * P2): jejak pengirimannya yang menentukan, bukan mode lowongannya sekarang.
 * Yang sudah dikirimi lewat WhatsApp tidak bisa dikirimi tautan `/s/` (dan
 * sebaliknya) walau mode lowongan diganti — kalau bisa, orang yang sudah
 * menjawab di WhatsApp diminta menjawab lagi, dan dua keputusan untuk satu
 * prescreening hidup berdampingan. Tanpa jejak: mode lowongan. Null = lowongan
 * belum dipetakan.
 *
 * Dipakai layar (tombol baris, pembagian massal) DAN server (`kiriman`,
 * `screening/tautan`, `halanganKirimWa()`), jadi tombol yang muncul tidak
 * ditolak server dengan alasan yang tidak disebut layar.
 */
export function modePrescreeningKandidat(l: {
  paket: Pick<PaketTahap, 'modePrescreening'> | null;
  prescreening: Pick<ScreeningUntukTahap, 'lewatWa'> | null;
}): 'WHATSAPP' | 'APLIKASI' | null {
  if (l.prescreening) return l.prescreening.lewatWa ? 'WHATSAPP' : 'APLIKASI';
  return l.paket?.modePrescreening ?? null;
}

export function tahapLamaran(lamaran: LamaranUntukTab, sekarang: Date): TabLamaran {
  if (lamaran.status === 'IGNORED') return 'TIDAK_LOLOS';

  // Mengundurkan diri di tahap mana pun (20 Oktober 2026). Menang atas jejak
  // apa pun — sama seperti IGNORED — karena yang memutuskannya justru orang
  // yang jejaknya sedang dibaca. Tahap tempat ia mundur tersimpan di
  // `applications.tahap_keluar`, bukan dihitung ulang dari sini.
  if (lamaran.status === 'MENGUNDURKAN_DIRI') return 'MENGUNDURKAN_DIRI';

  // Cadangan di tahap MANA PUN (21 Oktober 2026). Menang atas jejak, sama
  // seperti Mengundurkan diri: orang yang dicadangkan di tab Interview tidak
  // boleh tetap tergambar di Interview hanya karena jadwalnya masih tercatat.
  // Tahap tempat ia dicadangkan tersimpan di `applications.tahap_cadangan`.
  //
  // Hanya yang dicadangkan lewat jalur umum (`tahapCadangan` terisi). ON_HOLD
  // lama — "Pertimbangkan" di tahap CV sebelum tanggal ini — tetap dibaca di
  // bawah, sesudah jejaknya: tautan yang terlanjur terbit untuknya masih
  // menang, dan tabnya tidak berpindah diam-diam. Dikunci `cek:tahap`.
  if (lamaran.status === 'ON_HOLD' && lamaran.tahapCadangan !== null) return 'CADANGAN';

  // Tautan prescreening tanpa sesi: gerbang Lolos CV. Dibaca SEBELUM tautan
  // form lama — keduanya tidak mungkin ada bersamaan pada lamaran yang sama,
  // dan yang baru yang lebih mungkin.
  if (!lamaran.sesi && lamaran.prescreening !== null) {
    return tabSesudahLolosCv(lamaran, sekarang);
  }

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
        //
        // Dan perubahan pemetaan SESUDAH keputusan itu tidak menarik orangnya
        // mundur (H7c, 21 Oktober 2026 — temuan P10), aturan yang sama dengan
        // paket tes: lowongan yang BARU menambah tes teknis hanya berlaku untuk
        // yang belum melewati tahap itu. "Sudah melewati" = belum ada tautan
        // ujian DAN (sudah dijadwalkan interview, ATAU saat diputuskan lanjut
        // lowongannya memang tanpa tes teknis — `ujianSaatLolos`). Tautan ujian
        // yang sudah terkirim tetap menang: jejak menang atas pemetaan.
        const sesi = lamaran.sesi;
        // Alur gabung (9i Tahap 6): tes teknisnya sudah dikerjakan & diputuskan
        // bersama psikotes — tab Tes teknis lama tidak dipakai sama sekali.
        const teknisDilewati =
          sesi.alur === 'GABUNG' ||
          (lamaran.ujian === null && (sesi.interviewAt !== null || sesi.ujianSaatLolos === false));
        if (sesi.progress?.interviewOutcome == null && sesi.attempts.length > 0 && !teknisDilewati) {
          const teknis = tabTeknis(lamaran.ujian, lamaran.paket?.ujian ?? false, sekarang);
          if (teknis !== null) return teknis;
        }

        return tabSekitarInterview(lamaran.sesi);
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
      //
      // **Sejak 20 Oktober 2026 yang LANJUT diteruskan ke tahap sesudah Lolos
      // CV** (`tabSesudahLolosCv()`), bukan ditahan di Lolos CV. Tombol link
      // psikotes pindah ke tab Psikotes, jadi orang yang dulu sudah diloloskan
      // HRD tetapi tetap ditahan di Lolos CV tidak punya tombol apa pun lagi.
      // Keputusan LANJUT di tautan lama dihitung sebagai gerbang yang sudah
      // dilewati — lihat `bolehKirimPsikotes()`.
      case 'LOLOS_SCREENING':
        return tabSesudahLolosCv(lamaran, sekarang);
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
      case 'DIBATALKAN':
        return 'TIDAK_LOLOS';

      // Link psikotes yang kedaluwarsa TANPA keputusan HRD (20 Oktober 2026).
      // Sebelumnya jatuh ke Tidak lolos; keputusan HRD menaruhnya di tab
      // Psikotes dengan keadaan "Kedaluwarsa", karena tidak ada siapa pun yang
      // memutuskan orang ini gagal — dan tombol Perpanjang link memang ada di
      // tab Psikotes. Yang DIBATALKAN tetap di Tidak lolos: itu keputusan orang.
      case 'KEDALUWARSA':
        return 'PSIKOTES';
    }
  }

  // Belum ada tautan screening maupun sesi tes: yang menentukan tinggal
  // keputusan HRD atas CV-nya.
  // Ditahan di tahap CV (ON_HOLD lama, tanpa `tahapCadangan`). Sejak 29
  // Agustus 2026 ia jatuh ke CADANGAN, bukan tab Tunda tersendiri. Yang
  // dicadangkan lewat jalur umum sudah dibaca di atas.
  if (lamaran.status === 'ON_HOLD') return 'CADANGAN';
  // Lolos CV tanpa tautan apa pun (20 Oktober 2026): tahap yang tidak dipakai
  // lowongannya dilewati otomatis — lihat `tabSesudahLolosCv()`.
  if (lamaran.status === 'LOLOS_CV') return tabSesudahLolosCv(lamaran, sekarang);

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
  /** Tab Interview (9j): diputuskan lanjut interview, jadwalnya belum diatur. */
  | 'BELUM_DIJADWALKAN'
  /** Tab Interview (9j): jadwal sudah lewat (atau hasil lama "lanjutan") — HRD memutuskan. */
  | 'PERLU_KEPUTUSAN'
  /** Tab Interview (9j): bertanda tidak hadir — HRD menjadwalkan ulang atau memutuskan. */
  | 'TIDAK_HADIR'
  /** Bola di HRD, tapi bukan salah satu di atas. */
  | 'PERLU_TINDAKAN'
  /**
   * Tautan/link yang sudah dikirim habis masa berlakunya tanpa dijawab atau
   * dikerjakan (20 Oktober 2026). Menunggu HRD membukanya kembali — dipisah
   * dari MENUNGGU_KANDIDAT karena kandidatnya memang tidak bisa berbuat apa-apa
   * lagi, dan menagihnya hanya membuat dia menemukan halaman yang menolaknya.
   */
  | 'KEDALUWARSA'
  /**
   * Prescreening lewat WhatsApp sudah dibuka HRD, keputusannya belum dicatat
   * (20 Oktober 2026, siang). Dipisah dari MENUNGGU_KANDIDAT karena jawabannya
   * datang ke WhatsApp HRD, tidak pernah ke aplikasi — aplikasi tidak bisa
   * tahu kapan kandidat sudah membalas, jadi keadaan ini tidak pernah berubah
   * sendiri jadi "perlu ditinjau". Chipnya sendiri: "Menunggu jawaban WA".
   */
  | 'MENUNGGU_WA'
  /**
   * Link psikotes DIGANTI (Ganti link / Buat link baru) dan link barunya belum sampai ke
   * kandidat (H7c, 21 Oktober 2026). Link lama sudah mati, jadi kandidat yang
   * tampak "sedang ditunggu" sebenarnya memegang link yang tidak bisa dibuka.
   * Lencana MERAH; menggantikan aturan sementara HRD nomor 8 ("setelah
   * Sesuaikan tes, selalu kirim link barunya saat itu juga").
   */
  | 'LINK_BARU_BELUM_DIKIRIM'
  /**
   * Surat ke kandidat tertahan karena jatah email habis (6 November 2026, keputusan
   * pemilik). Linknya sudah terbit tapi kandidat belum menerima apa pun, jadi "menunggu
   * kandidat" menyesatkan: yang ditunggu HRD, lewat "Surat belum terkirim".
   */
  | 'SURAT_TERTAHAN'
  /** Prosesnya berhenti. */
  | 'TERTUTUP';

/** Keadaan yang berarti tidak akan bergerak sampai HRD membukanya. */
const KEADAAN_MENUNGGU_HRD: ReadonlySet<KeadaanBaris> = new Set<KeadaanBaris>([
  'BELUM_DIKIRIM',
  'SIAP_DITINJAU',
  'PERLU_TINDAKAN',
  'KEDALUWARSA',
  'LINK_BARU_BELUM_DIKIRIM',
  'BELUM_DIJADWALKAN',
  'PERLU_KEPUTUSAN',
  'TIDAK_HADIR',
  'SURAT_TERTAHAN',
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
  // Paling atas: kandidat memegang link mati, dan tiap jamnya ia bisa mencoba
  // membukanya lalu menyimpulkan seleksinya bermasalah.
  LINK_BARU_BELUM_DIKIRIM: -1,
  SIAP_DITINJAU: 0,
  SURAT_TERTAHAN: 1,
  BELUM_DIKIRIM: 1,
  KEDALUWARSA: 2,
  PERLU_TINDAKAN: 3,
  // Tab Interview diurutkan menurut JADWAL (`urutanJadwalInterview()`), bukan
  // menurut angka ini; angkanya hanya dipakai kalau ada pemanggil lain.
  BELUM_DIJADWALKAN: 1,
  TIDAK_HADIR: 2,
  PERLU_KEPUTUSAN: 2,
  TERJADWAL: 4,
  MENUNGGU_WA: 5,
  MENUNGGU_KANDIDAT: 5,
  TERTUTUP: 6,
};

export function urutanKeadaan(k: KeadaanBaris): number {
  return URUTAN_KEADAAN[k];
}

/**
 * Keadaan tautan screening/ujian, dibaca sebagai keadaan baris.
 *
 * TIDAK_BERSEDIA ikut "siap ditinjau" sejak 20 Oktober 2026: pada tautan
 * ber-SoW, kandidat yang tidak menyetujui SoW tetap mengirim jawabannya, dan
 * keputusannya tetap di HRD. Tautan yang sudah dijawab tidak pernah dianggap
 * kedaluwarsa — jawaban yang masuk tidak hilang karena masa berlakunya lewat.
 */
function keadaanTautan(t: ScreeningUntukTahap | null, sekarang: Date): KeadaanBaris {
  if (t === null) return 'BELUM_DIKIRIM';
  // Prescreening lewat WhatsApp: tidak ada jawaban di aplikasi dan tidak ada
  // masa berlaku. Fungsi ini hanya dipanggil untuk baris yang masih di tabnya,
  // jadi keputusannya pasti belum dicatat.
  if (t.lewatWa) return 'MENUNGGU_WA';
  if (t.status === 'SETUJU' || t.status === 'TIDAK_BERSEDIA') return 'SIAP_DITINJAU';
  if (t.expiresAt.getTime() <= sekarang.getTime()) return 'KEDALUWARSA';
  return 'MENUNGGU_KANDIDAT';
}

/**
 * Keadaan yang punya chip saringan di tab Lolos CV dan Psikotes (20 Oktober
 * 2026). Diekspor supaya `cek:tahap` bisa memastikan tidak ada baris di kedua
 * tab itu yang keadaannya tidak punya chip — baris seperti itu hanya muncul di
 * "Semua", dan hilang begitu HRD memilih chip mana pun.
 */
export const KEADAAN_BERCHIP = [
  'BELUM_DIKIRIM',
  'MENUNGGU_WA',
  'MENUNGGU_KANDIDAT',
  'SIAP_DITINJAU',
  'KEDALUWARSA',
  'LINK_BARU_BELUM_DIKIRIM',
  'SURAT_TERTAHAN',
] as const satisfies readonly KeadaanBaris[];

/** Tab yang memakai chip saringan keadaan. */
export const TAB_BERCHIP = ['LOLOS_CV', 'PSIKOTES'] as const satisfies readonly TabLamaran[];

/**
 * Chip tab Interview gabungan (9j butir 2): Belum dijadwalkan · Terjadwal ·
 * Perlu keputusan · Tidak hadir — setiap baris di tab itu masuk tepat satu
 * (`cek:tahap`). Dipasang ke layar di Tahap 4 rencana 9j.
 */
export const KEADAAN_BERCHIP_INTERVIEW = [
  'BELUM_DIJADWALKAN',
  'TERJADWAL',
  'SURAT_TERTAHAN',
  'PERLU_KEPUTUSAN',
  'TIDAK_HADIR',
] as const satisfies readonly KeadaanBaris[];

/**
 * Apa yang sedang ditunggu dari satu lamaran.
 *
 * MURNI, dan sengaja dihitung dari data yang sama dengan `tahapLamaran()` —
 * bukan diturunkan dari tabnya. Kalau diturunkan dari tab, tab gabungan hanya
 * bisa menjawab satu keadaan untuk seluruh isinya, dan itu persis masalah yang
 * hendak dihilangkan.
 */
/** Surat yang ditunggu kandidat di tiap tab — surat tahap lain tidak mengubah baris ini. */
const SURAT_TAB: Partial<Record<TabLamaran, readonly string[]>> = {
  LOLOS_CV: ['TAUTAN_SCREENING'],
  PSIKOTES: ['UNDANGAN_TEST'],
  TES_TEKNIS: ['TAUTAN_SCREENING'],
  INTERVIEW: ['JADWAL_INTERVIEW', 'JADWAL_INTERVIEW_INTERNAL'],
};

/**
 * Menimpa HANYA "sedang menunggu" (`MENUNGGU_KANDIDAT`, `TERJADWAL`). Yang sudah menjawab,
 * kedaluwarsa, atau link barunya belum dikirim tetap terbaca seperti itu: kandidat yang sudah
 * mengisi berarti tautannya sampai lewat jalan lain, dan suratnya tidak lagi ditunggu.
 */
export function keadaanBaris(lamaran: LamaranUntukTab, sekarang: Date): KeadaanBaris {
  const dasar = keadaanDasar(lamaran, sekarang);
  if (dasar !== 'MENUNGGU_KANDIDAT' && dasar !== 'TERJADWAL') return dasar;
  const surat = SURAT_TAB[tahapLamaran(lamaran, sekarang)];
  if (!surat || !lamaran.suratTertahan.some((j) => surat.includes(j))) return dasar;
  // Kandidat sudah mengisi data diri atau memulai tes: linknya sudah di tangannya.
  const s = lamaran.sesi;
  if (dasar === 'MENUNGGU_KANDIDAT' && s && (s.dataDiri || s.attempts.some((a) => a.status !== 'NOT_STARTED'))) return dasar;
  return 'SURAT_TERTAHAN';
}

function keadaanDasar(lamaran: LamaranUntukTab, sekarang: Date): KeadaanBaris {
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
    // Tautan prescreening (atau tautan form lama dari alur sebelum 29 Agustus
    // 2026) — belum dikirim, menunggu, dijawab, atau kedaluwarsa.
    case 'LOLOS_CV':
      return keadaanTautan(lamaran.prescreening ?? lamaran.formKandidat, sekarang);

    case 'PSIKOTES': {
      if (!lamaran.sesi) {
        // Sesi yang belum terbaca (`status = LINKED` tanpa relasinya) dianggap
        // sudah dikirim, sejalan dengan `tahapLamaran()` — kalau dianggap
        // belum, HRD akan mengirimkan link kedua untuk orang yang sama. Selain
        // itu, tanpa sesi berarti link psikotesnya memang belum dikirim:
        // orangnya baru dipindahkan ke sini (20 Oktober 2026).
        return lamaran.status === 'LINKED' ? 'MENUNGGU_KANDIDAT' : 'BELUM_DIKIRIM';
      }
      const s = lamaran.sesi;
      if (s.status === SessionStatus.COMPLETED) return 'SIAP_DITINJAU';
      // Kedaluwarsa: ditandai server (EXPIRED), atau masa berlakunya sudah
      // lewat tanpa ada yang membukanya — status EXPIRED baru ditulis saat
      // linknya dibuka, jadi yang tidak pernah dibuka tetap PENDING.
      if (s.status === SessionStatus.EXPIRED || s.expiresAt.getTime() <= sekarang.getTime()) {
        return 'KEDALUWARSA';
      }
      // Link diganti dan yang baru belum terkirim (H7c). Sesudah yang
      // selesai & kedaluwarsa: di sana link apa pun memang tidak ditunggu lagi.
      if (s.linkBaruSejak !== null) return 'LINK_BARU_BELUM_DIKIRIM';
      return 'MENUNGGU_KANDIDAT';
    }

    case 'TES_TEKNIS':
      return keadaanTautan(lamaran.ujian, sekarang);

    // Tab Interview gabungan (9j): empat keadaan dari `keadaanInterview()`.
    // Lamaran di tab ini tanpa sesi (data janggal) dibaca belum dijadwalkan —
    // tidak ada jadwal yang bisa dibaca.
    case 'INTERVIEW':
      return lamaran.sesi ? keadaanInterview(lamaran.sesi, sekarang) : 'BELUM_DIJADWALKAN';

    // Penawaran yang sudah dikirim menunggu KANDIDAT, dan inilah keadaan yang
    // paling mahal kalau didiamkan: orang di sini sedang menimbang tawaran
    // lain. Yang sudah diterima dan tinggal dicatat tanggal masuknya menunggu
    // HRD — begitu juga yang baru dipindahkan ke Offering dan penawarannya belum
    // disiapkan (9j butir 9).
    case 'OFFERING': {
      const tawaran = lamaran.sesi?.progress?.offerStatus ?? null;
      return tawaran === null || tawaran === OfferStatus.ACCEPTED ? 'PERLU_TINDAKAN' : 'MENUNGGU_KANDIDAT';
    }
  }
}

/**
 * P1 (24 November 2026, rilis 27 November): kandidat TANPA sesi tes yang sudah
 * memegang tautan tes teknis LAMA (`/s/`, bertoken — tautan tes teknis alur
 * gabung selalu menempel pada sesi). Link tes (gabung) untuknya membuat tes
 * teknis KEDUA, sementara tautan lamanya tetap hidup — atau meminta tes teknis
 * diulang kalau sudah dijawab. Yang benar: ditunggu, ditinjau, atau diperpanjang.
 * Satu-satunya yang dikecualikan: tautan yang sudah diputuskan Tidak lolos.
 * Dipakai tombol per baris, jendela kirim (SIAPKAN), dan `terbitkanLinkTes()`.
 */
export function punyaTautanTeknisLama(d: {
  adaSesi: boolean;
  ujian: Pick<ScreeningUntukTahap, 'hasilTinjauan'> | null;
}): boolean {
  return !d.adaSesi && d.ujian !== null && d.ujian.hasilTinjauan !== 'TIDAK_LOLOS';
}

export const PESAN_TAUTAN_TEKNIS_LAMA = 'Tes teknisnya sudah dikirim lewat tautan lama. Tinjau atau perpanjang tautan itu.';

/**
 * P3a (24 November 2026): kandidat di tab Tidak lolos HANYA karena tautan tes
 * teknis lamanya (`/s/`) kedaluwarsa tanpa dijawab — bukan karena keputusan HRD
 * (T011: Tidak lolos dari HRD tetap final). `tabTeknis()` sengaja TIDAK diubah;
 * pertanyaannya dijawab dengan aturan tab yang sama: tautan yang sama, kalau
 * masa berlakunya belum lewat, menaruh kandidat di tab Tes teknis (alur lama)?
 * Kalau ya, satu-satunya sebab ia di Tidak lolos adalah tanggal itu, dan
 * memperpanjangnya mengembalikan dia ke sana. Dipakai layar DAN server.
 */
export function tidakLolosKarenaTautanTeknisLewat(lamaran: LamaranUntukTab, sekarang: Date): boolean {
  const u = lamaran.ujian;
  if (!u || u.lewatWa || u.status !== 'MENUNGGU' || u.hasilTinjauan !== null) return false;
  if (u.expiresAt.getTime() > sekarang.getTime()) return false;
  if (tahapLamaran(lamaran, sekarang) !== 'TIDAK_LOLOS') return false;
  const hidup: LamaranUntukTab = { ...lamaran, ujian: { ...u, expiresAt: new Date(sekarang.getTime() + 24 * 60 * 60 * 1000) } };
  return tahapLamaran(hidup, sekarang) === 'TES_TEKNIS';
}

/**
 * "Tambahkan tes teknis ke link" LANGSUNG DI TAB PSIKOTES (24 November 2026 sore,
 * permintaan pemilik "jangan ribet"). Kandidat sesi LAMA (bukan gabung) yang,
 * kalau diloloskan sekarang, akan jatuh ke tab "Tes teknis (alur lama)" — artinya
 * lowongannya memakai tes teknis. Daripada dipindah ke sana lalu ditarik kembali
 * lewat tombol yang sama, tes teknisnya ditambahkan ke link lama dari sini dan
 * kandidatnya tetap di tab Psikotes & Tes teknis.
 *
 * Syarat: tab Psikotes, sesi lama, belum punya tautan tes teknis apa pun, sesi
 * tidak dibatalkan, belum diputuskan, tidak ada psikotes yang sedang dikerjakan,
 * dan minimal satu psikotes selesai. Link yang sudah kedaluwarsa BOLEH
 * (`tarikKeAlurGabung()` memperpanjangnya 7 hari). Tujuan "kalau diloloskan"
 * dihitung dengan `tahapLamaran()` apa adanya — aturan tab tidak disalin.
 * Dipakai baris, Tinjau hasil, aksi massal (lewat `keputusanHasilTes()`), dan
 * route TAMBAH_TES_TEKNIS / DECIDE.
 */
export function bolehTambahTesTeknisDiPsikotes(lamaran: LamaranUntukTab, tab: TabLamaran, sekarang: Date): boolean {
  const s = lamaran.sesi;
  if (tab !== 'PSIKOTES' || !s || s.alur === 'GABUNG' || lamaran.ujian !== null) return false;
  if (s.status === SessionStatus.CANCELLED || s.hiringDecision !== null) return false;
  if (s.attempts.some((a) => a.status === AttemptStatus.IN_PROGRESS)) return false;
  if (!s.attempts.some((a) => isAttemptFinished(a.status))) return false;
  return tahapLamaran({ ...lamaran, sesi: { ...s, hiringDecision: HiringDecision.INTERVIEW } }, sekarang) === 'TES_TEKNIS';
}

export const PESAN_PAKAI_TAMBAH_TES_TEKNIS =
  'Lowongan ini memakai tes teknis. Pakai “Tambahkan tes teknis ke link”, kandidat tetap di tab ini.';
