import { NextResponse } from 'next/server';
import { isiTesSesi } from '@/lib/isi-tes-db';
import { kirimUlangBerbunyiTesTeknis, naskahEmailTesTeknis, sesiTinggalTesTeknis } from '@/lib/undangan-tes-teknis';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN, pesanIsian } from '@/lib/galat-klien';
import { HiringDecision, JenisSurat, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import {
  SessionActionError,
  mintaPsikotesUlang,
  bukaKembaliSesi,
  perpanjangSesi,
  cancelSession,
  extendSession,
  grantExtraTime,
  reactivateSession,
  reissueSessionLink,
  ringkasBukaKembali,
  setHiringDecision,
  sesuaikanTesDenganLowongan,
  bacaSesuaikanTes,
  setJadwalInterview,
  tandaiLinkBaruSampai,
  sidikLink,
} from '@/lib/sessions';
import { aturTidakHadir, pindahKeOffering, setHasilInterview, setOnboarding, setPenawaran, tolakTawaran } from '@/lib/pipeline';
import { kirimPenolakan, kirimUndanganTest } from '@/lib/mailer';
import { bacaWaktuWib } from '@/lib/kalender';
import { catatKirim } from '@/lib/pengiriman';
import { catatSaluranUndangan, formulirDataDiriDiisi, jadwalPernahDikabarkan, kirimUndanganInterview } from '@/lib/undangan-interview';
import { siapkanAntreanInterview } from '@/lib/antrean-interview';
import { periksaTempat } from '@/lib/jadwal-massal';
import { alamatLainTerkirim, emailKandidat } from '@/lib/profil-kandidat';
import { denganRiwayat } from '@/lib/riwayat-tahap';
import { aturJejakKeputusan } from '@/lib/jejak-keluar';
import { bolehTambahTesTeknisDiPsikotes, pesanKeputusanTerkunci, TAB_BOLEH_PUTUSKAN } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { periksaPilihAlasan, teksAlasan } from '@/lib/alasan-aturan';
import { muatAlasan } from '@/lib/alasan-db';
import { keputusanHasilTes, PESAN_LOLOS_TES_TEKNIS, pilihTidakLolos } from '@/lib/tidak-lolos';
import { bacaTabSatuLamaran, dasarTidakLolos } from '@/lib/hitung-tab';
import { rebuildCandidateLink } from '@/lib/candidate-token';
import { sebutanPosisi } from '@/lib/lowongan';
import { catatKiriman, jatahEmailHabis, statusDariHasil, teksEmailTerakhir, templateUntuk } from '@/lib/kiriman';
import { penolakanAktif } from '@/lib/env';
import { isiTemplateKiriman, naskahPenolakan } from '@/lib/template-kiriman';
import { naskahEmailInterview, PESAN_TEMPLATE_EMAIL_BELUM } from '@/lib/naskah-interview';
import { POLA_JAM, POLA_TANGGAL, periksaGantiLink, periksaSesuaikanTes, periksaAlasanBuka } from '@/lib/sesi-buka';
import { isAttemptFinished } from '@/lib/attempt-status';
import { jamLampau, periksaJamInterview, PESAN_LAMPAU_TANPA_EMAIL } from '@/lib/jadwal-lampau';

// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

/**
 * Kendali HRD atas sesi yang sudah terlanjur dibuat: batalkan, aktifkan lagi,
 * perpanjang, terbitkan link baru, dan tambah waktu satu test.
 *
 * Semuanya tercatat di review_logs lewat testSessionId — kolom itu memang
 * disediakan schema untuk aksi tingkat sesi. Enum ReviewAction tidak ditambah
 * supaya tidak perlu migrasi; jenis aksinya dibedakan lewat teks `note`, yang
 * juga jadi kalimat yang dibaca HRD di riwayat.
 */
const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('CANCEL'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('REACTIVATE'), note: z.string().max(2000).optional() }),
  /**
   * `alasan` wajib (27 Oktober 2026, permintaan HRD) — aturan yang sama dengan
   * REOPEN: memperpanjang link berarti memberi satu orang kesempatan yang tidak
   * diberikan kepada yang lain, dan "kenapa dia boleh" ditanyakan belakangan.
   * Diperiksa `periksaAlasanBuka()` di case-nya, supaya pesannya sama dengan layar.
   */
  z.object({ action: z.literal('EXTEND'), days: z.number().int().min(1).max(90), alasan: z.string().max(2000).optional() }),
  /**
   * Membuka kembali sesi kedaluwarsa TANPA link baru.
   *
   * Tanggalnya mutlak, bukan "+N hari" seperti EXTEND: HRD menjanjikan tanggal
   * kepada orangnya, dan menuntutnya menghitung sendiri dari batas lama yang
   * tidak sedang dilihatnya hanya mengundang salah hitung.
   *
   * `alasan` tidak `.optional()`, dan panjangnya diperiksa lagi di
   * `periksaAlasanBuka()` — yang di sini menjaga bentuk, yang di sana menjaga
   * isinya.
   */
  z.object({
    action: z.literal('REOPEN'),
    tanggal: z.string().regex(POLA_TANGGAL),
    alasan: z.string().min(1).max(2000),
  }),
  /**
   * Perpanjang link (9h, 30 Oktober 2026) — menggantikan REOPEN di Progress
   * rekrutmen: tanggal + jam WIB, alasan opsional, link sama (dikembalikan untuk
   * disalin; pembukaannya tercatat).
   */
  z.object({
    action: z.literal('PERPANJANG'),
    tanggal: z.string().regex(POLA_TANGGAL),
    jam: z.string().regex(POLA_JAM),
    alasan: z.string().max(2000).optional(),
  }),
  // T010 (17 November 2026): RELINK sama dengan GANTI_LINK — khusus admin, alasan wajib.
  z.object({ action: z.literal('RELINK'), alasan: z.string().max(2000).optional() }),
  /** R-05 (27 Nov 2026): lepas rujukan hasil psikotes lama + link baru. */
  z.object({ action: z.literal('PSIKOTES_ULANG') }),
  /**
   * "Ganti link" dari Detail kandidat (9i butir 9) — RELINK dengan dua syarat
   * tambahan: KHUSUS ADMIN dan alasan wajib (masuk `review_logs`). Berbeda dari
   * RELINK, link barunya SELALU dikembalikan supaya bisa disalin; lencana "link
   * baru belum dikirim" tetap menyala sampai benar-benar terkirim.
   */
  z.object({ action: z.literal('GANTI_LINK'), alasan: z.string().max(2000) }),
  /**
   * Menampilkan ulang link yang SUDAH ADA — bukan menerbitkan yang baru.
   *
   * Dipisah tegas dari `RELINK`, dan itu bukan kerapian: `RELINK` **mematikan
   * link lama**, termasuk milik kandidat yang sedang mengerjakan tesnya.
   * Sebelum ini keduanya jadi satu pintu, jadi HRD yang cuma lupa menyalin
   * linknya tidak punya pilihan selain memutus tautan orang itu.
   */
  z.object({ action: z.literal('LIHAT_LINK') }),
  /**
   * Mengirim ULANG undangan tes — link yang sama, alamat yang terkini.
   *
   * Ada karena satu kegagalan yang tidak bisa dilihat siapa pun: alamat salah
   * ketik yang DOMAINNYA benar (`budii@gmail.com`) diterima server email, jadi
   * aplikasi mencatatnya **terkirim** dan ia tidak pernah muncul di "Surat
   * belum terkirim". Pantulannya datang belakangan ke kotak masuk Infarm, dan
   * aplikasi tidak pernah tahu.
   *
   * Sebelum ini satu-satunya jalan keluar adalah menyalin linknya lalu
   * mengirimkannya tangan — dan yang dikirim tangan tidak tercatat sama sekali,
   * jadi kegagalan yang kedua pun tidak akan terlihat.
   */
  z.object({ action: z.literal('KIRIM_ULANG_UNDANGAN'), tetapKirim: z.boolean().optional() }),
  /**
   * Menyesuaikan daftar tes sesi ini dengan paket lowongannya (7 September
   * 2026).
   *
   * Untuk satu keadaan yang tidak terlayani apa pun: lowongan yang keliru
   * dipetakan, linknya terlanjur dibuat, lalu lowongannya dibetulkan. Tesnya
   * tetap milik lowongan lama — "Buat link tes" menolak karena orangnya sudah
   * punya sesi, dan "Terbitkan link baru" cuma mengganti tautannya.
   *
   * Sejak 12 November 2026 (keputusan HRD) namanya "Ubah tes": LINK TETAP SAMA,
   * dan tesnya boleh disusun khusus (`kode`), bukan hanya disamakan dengan
   * paket lowongan (`kode` kosong). Tes yang sudah disentuh tetap tidak pernah
   * dibuang. `sidik` = sidik link yang dibaca jendela pratinjau; kalau sudah
   * berganti, ditolak (penjaga dua HRD).
   */
  z.object({
    action: z.literal('SESUAIKAN_TES'),
    /** Versi susunan tes yang dibaca jendela (`versiTesSesi()`) — penjaga dua admin. */
    versi: z.string().min(1).max(400).optional(),
    /** Susunan tes khusus; kosong/null = samakan dengan paket lowongan. */
    kode: z.array(z.string().min(1).max(40)).max(10).nullish(),
    /** Wajib (9i C7) — diperiksa `periksaSesuaikanTes()`. */
    alasan: z.string().max(2000).optional(),
    /** T012: tanggal berlaku baru, wajib kalau sesi selesai & linknya sudah lewat (`berlakuTambahTes()`). */
    berlakuSampai: z.string().regex(POLA_TANGGAL).nullish(),
  }),
  /** Pratinjau jendela "Ubah tes" — BACA saja, tidak tercatat. */
  z.object({ action: z.literal('PRATINJAU_SESUAIKAN'), kode: z.array(z.string().min(1).max(40)).max(10).nullish() }),
  z.object({
    action: z.literal('EXTRA_TIME'),
    attemptId: z.string().min(1).max(100),
    minutes: z.number().int().min(1).max(180),
    /** Wajib kalau tesnya sudah tertutup (dikirim / waktu habis) — lihat case-nya. */
    alasan: z.string().max(2000).optional(),
  }),
  z.object({
    action: z.literal('DECIDE'),
    // null = mencabut keputusan yang sudah tercatat.
    decision: z.enum(['INTERVIEW', 'REJECTED', 'RESERVE']).nullable(),
    note: z.string().max(2000).optional(),
    /** Wajib untuk REJECTED (26 Oktober 2026); `note` jadi catatan tambahan. Diperiksa terhadap Pengaturan → Alasan. */
    alasanKode: z.string().min(1).max(60).nullish(),
  }),
  z.object({
    action: z.literal('SCHEDULE_INTERVIEW'),
    /** "2026-08-20T14:00" — dibaca sebagai waktu WIB, lihat bacaWaktuWib(). */
    mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Format waktu tidak dikenali.'),
    menit: z.number().int().min(15).max(480).default(60),
    lokasi: z.string().max(500).optional(),
    pewawancara: z.string().max(200).optional(),
    catatan: z.string().max(2000).optional(),
    // 30: jendela "Atur jadwal & kirim" (26 Oktober 2026) menggabung user
    // lowongan yang dicentang dengan email tamu tambahan.
    tamu: z.array(z.string().max(254).email('Alamat pewawancara tidak sah.')).max(30).default([]),
    /**
     * Nomor WhatsApp kandidat (26 Oktober 2026), disimpan ke lamarannya.
     * Tidak disebut = jangan disentuh. Diabaikan kalau nomor yang dipakai
     * datang dari formulir kandidat — jendelanya mengunci kotaknya.
     */
    telepon: z.string().max(60).nullish(),
    /**
     * Kirim undangannya sekarang. Dimatikan berarti jadwalnya hanya disimpan —
     * berguna saat waktunya masih mungkin bergeser dan HRD belum mau kandidat
     * menerima undangan yang sebentar lagi ditarik lagi.
     */
    kirim: z.boolean().default(true),
    /**
     * Kabari kandidat lewat (26 Oktober 2026) — Email · WhatsApp · Tidak
     * dikabari, saklar yang sama dengan pop-up kirim lain. Menggantikan
     * `kirim` kalau disebut:
     *  - EMAIL    → surat kandidat (template) + surat internal;
     *  - WHATSAPP → surat internal saja; layar membuka panel WA sesudahnya;
     *  - TIDAK    → kandidat tidak dikabari; user/tamu yang dicentang TETAP
     *              menerima undangan email (26 Oktober 2026). `kirim: false`
     *              tanpa `kabar` (panel halaman sesi) tetap tidak mengirim apa pun.
     */
    kabar: z.enum(['EMAIL', 'WHATSAPP', 'TIDAK', 'LUAR', 'SIMPAN']).optional(),
    /**
     * Online/Offline (9j Tahap 5). Disebut → tempatnya diperiksa `periksaTempat()`
     * (Online = link http/https, Offline = alamat; keduanya wajib). Tidak disebut =
     * pemanggil lama, tempat bebas, jenis tidak disentuh.
     */
    jenis: z.enum(['ONLINE', 'OFFLINE']).optional(),
    /** Jadwalkan ulang (9j Tahap 6): alasan opsional, ke riwayat — tidak ke kandidat. */
    alasanUlang: z.string().trim().max(500).optional(),
    /**
     * Lembar Kandidat (Oktober 2026), menggantikan "Tidak dikabari" di jendela
     * Atur jadwal:
     *  - LUAR   → kandidat SUDAH dikabari di luar aplikasi; `keteranganLuar`
     *             wajib, dan formulir tetap dikirim lewat `formLewat`;
     *  - SIMPAN → "Simpan jadwalnya saja": tidak ada yang dikirim ke siapa pun.
     * `TIDAK` tetap diterima untuk pemanggil lama.
     */
    keteranganLuar: z.string().trim().max(200).optional(),
    formLewat: z.enum(['WHATSAPP', 'EMAIL']).optional(),
    /**
     * Terbitkan **form kandidat** sekalian, dan sertakan tautannya di undangan
     * yang sama (29 Agustus 2026).
     *
     * Ini yang membuat "atur jadwal" dan "kirim form kandidat" jadi SATU
     * tombol. Sebelumnya dua tindakan terpisah di menu yang sama, dan urutan
     * antar keduanya tidak dijaga apa pun — yang sering terjadi: jadwalnya
     * terkirim, formnya lupa. Kandidat datang wawancara tanpa data dirinya
     * pernah terisi, dan tidak ada layar yang menyebutkan itu sebelum harinya.
     *
     * Dikerjakan di SERVER, bukan dengan dua panggilan dari layar. Kalau layar
     * yang menjahitnya, tautannya harus melewati browser dulu supaya bisa
     * ditempel ke surat — dan tautan yang sudah singgah di layar lebih mudah
     * bocor daripada yang tidak pernah keluar dari server. Selain itu dua
     * panggilan bisa putus di tengah: yang tertinggal jadi tautan form yang
     * terbit tanpa ada satu pun surat yang menyebutkannya.
     *
     * Bawaannya **false** supaya pemanggil lama — panel jadwal di halaman
     * sesi — tidak berubah perilakunya.
     */
    sertakanForm: z.boolean().default(false),
    /** Masa berlaku form kandidat, hanya dipakai kalau `sertakanForm`. */
    formValidForDays: z.number().int().min(1).max(90).optional(),
  }),

  /**
   * Mengirim undangan interview yang jadwalnya SUDAH tersimpan (29 Agustus
   * 2026) — inilah yang membuat pengiriman massal mungkin.
   *
   * Alurnya yang diminta HRD: jadwalkan semua orang dulu satu per satu (jamnya
   * memang berbeda-beda), simpan tanpa mengirim, lalu kirim undangannya
   * sekaligus dari tab Interview.
   *
   * **Sengaja BUKAN memanggil `SCHEDULE_INTERVIEW` lagi.** Fungsi itu
   * menaikkan nomor revisi undangan kalender tiap kali dipanggil — jadi
   * kandidat yang jadwalnya tidak berubah sedikit pun akan menerima surat
   * berjudul "Perubahan Jadwal Interview" beserta acara kalender bernomor
   * revisi baru, lalu mencari-cari apa yang berubah. Yang di sini tidak
   * menyentuh jadwalnya sama sekali.
   *
   * Aturan "tidak ada dua jalan tulis untuk satu hal" tetap dijaga: yang
   * MENETAPKAN jadwal cuma `setJadwalInterview()`, dan yang MENGIRIM cuma
   * `kirimUndanganInterview()`. Kedua action di berkas ini memakai keduanya,
   * tidak ada yang menyalin.
   */
  z.object({
    action: z.literal('KIRIM_UNDANGAN'),
    sertakanForm: z.boolean().default(true),
    formValidForDays: z.number().int().min(1).max(90).optional(),
    /** "Kirim ulang undangan" (9j): hanya ke kandidat, penilai tidak dikirimi ulang. */
    hanyaKandidat: z.boolean().optional(),
  }),

  /**
   * Tiga tahap setelah wawancara. Semuanya MENCATAT saja — tidak satu pun
   * mengirim surat ke kandidat. Penawaran kerja disusun dan dirundingkan di
   * luar aplikasi ini.
   */
  z.object({
    action: z.literal('INTERVIEW_OUTCOME'),
    // null = mencabut catatan hasil wawancara.
    hasil: z.enum(['PASSED', 'FAILED', 'NEXT_ROUND', 'NO_SHOW']).nullable(),
    catatan: z.string().max(4000).optional(),
    /** Wajib untuk FAILED (26 Oktober 2026), bersama catatan pewawancara (`setHasilInterview`). */
    alasanKode: z.string().min(1).max(60).nullish(),
  }),
  /**
   * Tab Interview (9j, Tahap 4): tanda tidak hadir (bukan keputusan) dan
   * "Pindahkan ke Offering" (= hasil interview Lolos). Syaratnya murni di
   * `interview-aksi.ts`; yang tidak memenuhi dijawab 409 — aksi massal
   * menghitungnya "dilewati".
   */
  z.object({ action: z.literal('TANDAI_TIDAK_HADIR') }),
  z.object({ action: z.literal('HAPUS_TIDAK_HADIR') }),
  z.object({ action: z.literal('PINDAH_OFFERING') }),
  /** Kirim ulang undangan "di luar aplikasi" (9j Tahap 5): mencatat saluran LUAR. */
  // Keterangan boleh kosong (B2, 20 November 2026) — sama dengan SCHEDULE_INTERVIEW.
  z.object({ action: z.literal('CATAT_LUAR'), keteranganLuar: z.string().trim().max(200).default('') }),
  // "Kirim ulang undangan" lewat WhatsApp (9j): butir antrean baru, tidak ada yang terkirim.
  z.object({ action: z.literal('SIAPKAN_WA_INTERVIEW') }),
  /** T065: tab Offering, penawaran yang sudah dikirim — posisi & gaji dipertahankan. */
  z.object({
    action: z.literal('TOLAK_TAWARAN'),
    alasanTolak: z.enum(['SALARY', 'LOCATION', 'OTHER_OFFER', 'FAMILY', 'ROLE_MISMATCH', 'OTHER']),
    catatan: z.string().max(4000).optional(),
  }),
  z.object({
    action: z.literal('OFFER'),
    status: z.enum(['PREPARED', 'SENT', 'ACCEPTED', 'DECLINED', 'WITHDRAWN']).nullable(),
    posisi: z.string().max(200).optional(),
    /** Rupiah per bulan. Batas atas hanya penjaga salah ketik nol. */
    gaji: z.number().int().min(0).max(2_000_000_000).nullable().optional(),
    alasanTolak: z
      .enum(['SALARY', 'LOCATION', 'OTHER_OFFER', 'FAMILY', 'ROLE_MISMATCH', 'OTHER'])
      .nullable()
      .optional(),
    catatan: z.string().max(4000).optional(),
  }),
  z.object({
    action: z.literal('ONBOARDING'),
    status: z.enum(['SCHEDULED', 'JOINED', 'NO_SHOW', 'CANCELLED']).nullable(),
    rencanaMasuk: z.string().regex(POLA_TANGGAL).nullable().optional(),
    tanggalMasuk: z.string().regex(POLA_TANGGAL).nullable().optional(),
    catatan: z.string().max(4000).optional(),
  }),
]);

const decisionLabel: Record<HiringDecision, string> = {
  INTERVIEW: 'lanjut ke interview',
  REJECTED: 'tidak lolos test',
  RESERVE: 'disimpan sebagai cadangan',
};

/**
 * Kalimat untuk riwayat tindakan. Sengaja ditulis di sini, bukan diambil dari
 * `src/lib/labels.ts`: yang di sana adalah teks lencana di layar dan boleh
 * berubah kapan saja mengikuti tampilan. Yang di sini ikut tersimpan permanen
 * di review_logs, jadi harus berupa kalimat yang tetap terbaca bertahun-tahun
 * kemudian tanpa bergantung pada tampilan versi mana pun.
 */
const hasilInterviewLabel: Record<'PASSED' | 'FAILED' | 'NEXT_ROUND' | 'NO_SHOW', string> = {
  PASSED: 'lolos',
  FAILED: 'tidak lolos',
  NEXT_ROUND: 'perlu interview lanjutan',
  NO_SHOW: 'kandidat tidak hadir',
};

const penawaranLabel: Record<
  'PREPARED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN',
  string
> = {
  PREPARED: 'sedang disiapkan',
  SENT: 'sudah dikirim ke kandidat',
  ACCEPTED: 'diterima kandidat',
  DECLINED: 'ditolak kandidat',
  WITHDRAWN: 'ditarik perusahaan',
};

const alasanTolakLabel: Record<
  'SALARY' | 'LOCATION' | 'OTHER_OFFER' | 'FAMILY' | 'ROLE_MISMATCH' | 'OTHER',
  string
> = {
  SALARY: 'gaji tidak sesuai',
  LOCATION: 'lokasi kerja',
  OTHER_OFFER: 'menerima tawaran lain',
  FAMILY: 'alasan keluarga',
  ROLE_MISMATCH: 'lingkup pekerjaan tidak sesuai',
  OTHER: 'lainnya',
};

const onboardingLabel: Record<'SCHEDULED' | 'JOINED' | 'NO_SHOW' | 'CANCELLED', string> = {
  SCHEDULED: 'tanggal masuk disepakati',
  JOINED: 'sudah bergabung',
  NO_SHOW: 'tidak masuk di hari pertama',
  CANCELLED: 'batal sebelum masuk',
};

function rupiah(n: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);
}

/**
 * Keadaan sesi untuk jendela Perpanjang link (dulu "Buka kembali", aksi lama `REOPEN`).
 *
 * Dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar lamaran —
 * alasannya di `ringkasBukaKembali()`, dan yang kedua di sana yang penting:
 * isinya bergantung pada jam, jadi angka yang dimuat di awal halaman bisa sudah
 * tidak berlaku saat tombolnya ditekan.
 */
export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  try {
    const ringkas = await ringkasBukaKembali(params.sessionId);
    return NextResponse.json({
      nama: ringkas.nama,
      expiresAt: ringkas.expiresAt,
      kedaluwarsa: ringkas.kedaluwarsa,
      ...ringkas.periksa,
    });
  } catch (error) {
    if (error instanceof SessionActionError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    return NextResponse.json({ message: 'Gagal membaca sesi.' }, { status: 400 });
  }
}

export async function POST(req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) }, { status: 400 });
  }
  const body = parsed.data;

  const exists = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: { id: true },
  });
  if (!exists) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  // Pratinjau hanya membaca — tidak menulis apa pun, jadi tidak ikut tercatat
  // di review_logs seperti tindakan lain di bawah.
  // Ubah tes (aksi `SESUAIKAN_TES`) KHUSUS ADMIN, hanya untuk yang belum mulai (9i C7, 31 Oktober
  // 2026). Peran dibaca dari guard (database), bukan dari layar.
  // Ganti link KHUSUS ADMIN, alasan wajib (9i butir 9) — sebelum apa pun ditulis.
  if (body.action === 'GANTI_LINK' || body.action === 'RELINK') {
    const salah = periksaGantiLink({ admin: user.role === 'ADMIN', alasan: body.alasan });
    if (salah) return NextResponse.json({ message: salah }, { status: user.role === 'ADMIN' ? 400 : 403 });
  }
  if (body.action === 'PRATINJAU_SESUAIKAN' || body.action === 'SESUAIKAN_TES') {
    const sesiCek = await prisma.testSession.findUniqueOrThrow({
      where: { id: params.sessionId },
      select: { status: true, hiringDecision: true, applications: { select: { id: true }, take: 1 } },
    });
    // T012: hanya selama kandidat belum diputuskan (masih di tab Psikotes).
    const lamaranCek = sesiCek.applications[0];
    const tabCek = lamaranCek ? ((await bacaTabSatuLamaran(lamaranCek.id))?.tab ?? null) : null;
    const salah = periksaSesuaikanTes({
      admin: user.role === 'ADMIN',
      statusSesi: sesiCek.status,
      sudahDiputuskan: Boolean(sesiCek.hiringDecision) || (lamaranCek !== undefined && tabCek !== 'PSIKOTES'),
      alasan: body.action === 'SESUAIKAN_TES' ? body.alasan : 'pratinjau, alasan diisi saat menyimpan',
    });
    if (salah) return NextResponse.json({ message: salah }, { status: user.role === 'ADMIN' ? 409 : 403 });
  }
  if (body.action === 'PRATINJAU_SESUAIKAN') {
    try {
      const kode = body.kode && body.kode.length > 0 ? body.kode : null;
      const { session, rencana, lowongan, paket, bisaDikirim, samaDenganPaket, versi, terkunci } = await bacaSesuaikanTes(
        params.sessionId,
        kode,
      );
      return NextResponse.json({
        ok: true,
        lowongan,
        rencana,
        versi,
        terkunci,
        /** Bahan pemilih jendela "Ubah tes". */
        kini: session.attempts.map((a) => a.testDefinition.code),
        paket: paket.map((t) => ({ kode: t.kode, nama: t.nama })),
        bisaDikirim,
        samaDenganPaket,
        khusus: session.tesKhususPada !== null,
        /** T012: semua tes selesai → jendela "Tambah tes"; linknya lewat → tanggal baru wajib. */
        selesai: session.status === 'COMPLETED',
        kedaluwarsa: session.expiresAt.getTime() <= Date.now(),
        /** P6 (27 November 2026): tes teknis sedang ditunggu — psikotes tambahan menguncinya lagi. */
        tesTeknisMenunggu: await sesiTinggalTesTeknis(params.sessionId),
      });
    } catch (error) {
      if (error instanceof SessionActionError) {
        return NextResponse.json({ message: error.message }, { status: 409 });
      }
      return NextResponse.json({ message: 'Gagal membaca paket tes.' }, { status: 400 });
    }
  }

  try {
    let note: string;
    let payload: Record<string, unknown> = {};

    switch (body.action) {
      case 'CANCEL': {
        await cancelSession(params.sessionId, user.id, body.note ?? null);
        note = 'Membatalkan sesi.' + (body.note ? ` ${body.note}` : '');
        break;
      }
      case 'REACTIVATE': {
        const session = await reactivateSession(params.sessionId, user.id);
        note = 'Mengaktifkan kembali sesi yang dibatalkan.' + (body.note ? ` ${body.note}` : '');
        payload = { status: session.status };
        break;
      }
      case 'EXTEND': {
        const salahAlasan = periksaAlasanBuka(body.alasan ?? '');
        if (salahAlasan) return NextResponse.json({ message: salahAlasan }, { status: 400 });
        const session = await extendSession(params.sessionId, body.days, user.id);
        note = `Memperpanjang masa berlaku link ${body.days} hari, sampai ${fmt(session.expiresAt)}. Alasan: ${(body.alasan ?? '').trim()}`;
        payload = { expiresAt: session.expiresAt, status: session.status };
        break;
      }
      case 'REOPEN': {
        const out = await bukaKembaliSesi({
          sessionId: params.sessionId,
          tanggal: body.tanggal,
          alasan: body.alasan,
          olehId: user.id,
        });

        // Alasannya masuk ke catatan APA ADANYA, bukan diringkas. Yang membaca
        // riwayat ini beberapa bulan lagi menanyakan "kenapa dia boleh", dan
        // ringkasan buatan program tidak menjawab itu.
        const apa = out.tadinyaMati ? 'Membuka kembali sesi yang kedaluwarsa' : 'Memajukan masa berlaku sesi';
        note =
          `${apa} sampai ${fmt(out.session.expiresAt)}. ` +
          `Yang bisa dikerjakan lagi: ${out.akanTerbuka.join(', ')}.` +
          (out.tetapTertutup.length > 0
            ? ` Tetap tertutup: ${out.tetapTertutup.join(', ')}.`
            : '') +
          ` Alasan: ${body.alasan.trim()}`;

        payload = {
          expiresAt: out.session.expiresAt,
          status: out.session.status,
          akanTerbuka: out.akanTerbuka,
          tetapTertutup: out.tetapTertutup,
        };
        break;
      }
      case 'PERPANJANG': {
        const out = await perpanjangSesi({
          sessionId: params.sessionId,
          tanggal: body.tanggal,
          jam: body.jam,
          alasan: body.alasan ?? null,
          olehId: user.id,
        });
        note =
          `Memperpanjang link sampai ${fmt(out.session.expiresAt)} (sebelumnya ${fmt(out.tenggatLama)}), ` +
          'link tetap sama dan ditampilkan untuk disalin.' +
          (body.alasan?.trim() ? ` Alasan: ${body.alasan.trim()}` : '');
        payload = {
          expiresAt: out.session.expiresAt,
          status: out.session.status,
          tadinyaMati: out.tadinyaMati,
          akanTerbuka: out.akanTerbuka,
          tetapTertutup: out.tetapTertutup,
          link: out.link,
        };
        break;
      }
      case 'RELINK': {
        const out = await reissueSessionLink(params.sessionId, user.id);
        note = `Membuat link baru. Link lama tidak berlaku lagi. Alasan: ${(body.alasan ?? '').trim()}`;
        // Sesi yang punya lamaran: link TIDAK dikembalikan — layar langsung
        // membuka jendela kirim (email / antrean WA), yang menyusunnya ulang
        // dari token yang berlaku (temuan audit 2). Link yang disalin lalu
        // dikirim sendiri tidak melepas lencana "link baru belum dikirim".
        // Sesi tanpa lamaran (dibuat dari halaman Kandidat) tidak punya baris
        // lencana, jadi linknya tetap ditampilkan untuk disalin.
        const lamaran = await prisma.application.findFirst({
          where: { testSessionId: params.sessionId },
          select: { id: true },
        });
        payload = lamaran
          ? { lamaranId: lamaran.id, expiresAt: out.expiresAt, expired: out.expired }
          : { link: out.link, expiresAt: out.expiresAt, expired: out.expired };
        break;
      }
      case 'PSIKOTES_ULANG': {
        await mintaPsikotesUlang(params.sessionId, user.id);
        note = 'Hasil psikotes lamaran lama dilepas; kandidat diminta psikotes ulang lewat link baru (link lama tidak berlaku lagi).';
        const lamaran = await prisma.application.findFirst({ where: { testSessionId: params.sessionId }, select: { id: true } });
        payload = { lamaranId: lamaran?.id ?? null };
        break;
      }
      case 'GANTI_LINK': {
        const out = await reissueSessionLink(params.sessionId, user.id);
        note = `Mengganti link (link lama tidak berlaku lagi). Alasan: ${body.alasan.trim()}`;
        const lamaran = await prisma.application.findFirst({
          where: { testSessionId: params.sessionId },
          select: { id: true },
        });
        payload = { link: out.link, lamaranId: lamaran?.id ?? null, expiresAt: out.expiresAt };
        break;
      }
      case 'LIHAT_LINK': {
        // Barisnya sudah dipastikan ada oleh pemeriksaan `exists` di atas.
        // `findUniqueOrThrow` dipakai supaya TypeScript ikut tahu itu, tanpa
        // menambah jalan keluar kedua yang artinya sama.
        const sesi = await prisma.testSession.findUniqueOrThrow({
          where: { id: params.sessionId },
          select: { tokenId: true, expiresAt: true, status: true },
        });

        /**
         * LINK LAMA disusun ulang — tidak ada yang diterbitkan, tidak ada yang
         * dimatikan. Kandidat tetap memakai tautan yang sudah dipegangnya.
         *
         * Aman karena tanda tangannya deterministik dari `tokenId` + kunci di
         * env; alasan lengkapnya di `rebuildCandidateLink()`.
         */
        note =
          'Menampilkan ulang link tes yang sudah ada. Tidak ada link baru yang ' +
          'diterbitkan, dan link lama tetap berlaku.';
        payload = {
          link: rebuildCandidateLink(sesi.tokenId),
          expiresAt: sesi.expiresAt,
          status: sesi.status,
        };
        break;
      }
      case 'KIRIM_ULANG_UNDANGAN': {
        const sesi = await prisma.testSession.findUniqueOrThrow({
          where: { id: params.sessionId },
          select: {
            tokenId: true,
            tokenHash: true,
            expiresAt: true,
            status: true,
            invitedEmail: true,
            candidate: { select: { email: true, fullName: true } },
            applications: { select: { id: true, applicantName: true, positionApplied: true }, take: 1 },
            // Sebutan lowongannya, untuk naskah undangan yang sejak 14 September
            // 2026 menyebut posisi alih-alih daftar nama tes.
            position: { select: { name: true, jabatan: true, posisi: true } },
          },
        });

        /**
         * Sesi yang sudah MATI tidak dikirim ulang.
         *
         * Mengirimkan tautan yang tidak bisa dibuka lebih buruk daripada tidak
         * mengirim apa pun: kandidat mencobanya, gagal, lalu menyimpulkan
         * seleksinya yang bermasalah — dan HRD mengira suratnya sudah beres.
         * Yang benar membuka kembali sesinya dulu, lewat pintu yang memang
         * meminta tanggal dan alasannya.
         */
        if (sesi.status === 'CANCELLED') {
          return NextResponse.json(
            { message: 'Sesi ini dibatalkan. Aktifkan dulu sebelum undangannya dikirim ulang.' },
            { status: 409 },
          );
        }
        if (sesi.expiresAt.getTime() <= Date.now()) {
          return NextResponse.json(
            {
              message:
                'Masa berlaku link ini sudah lewat, jadi kandidat tidak bisa membukanya. Perpanjang dulu lewat menu ⋯ → Perpanjang link, baru kirim ulang undangannya.',
            },
            { status: 409 },
          );
        }

        /**
         * Alamatnya dibaca ULANG lewat `emailKandidat()`, bukan disalin dari
         * undangan yang dulu. Itulah inti tombol ini: yang dibetulkan HRD lewat
         * "Ubah data" — atau yang dibetulkan kandidat sendiri di formulir data
         * diri — harus jadi tujuan kiriman kali ini.
         */
        const tujuan = emailKandidat(sesi);
        if (!tujuan) {
          return NextResponse.json(
            { message: 'Sesi ini tidak punya alamat email tujuan. Betulkan lewat Detail kandidat → Edit.' },
            { status: 400 },
          );
        }

        /**
         * T002 (17 November 2026): link yang SAMA pernah TERKIRIM ke alamat
         * lain? Alamat itu bisa milik orang lain, dan link tes adalah kunci —
         * ditolak sampai HRD menegaskan (`tetapKirim`) atau memakai Ganti link.
         * Sumbernya `kiriman_kandidat` yang sidik linknya = link berlaku (baris
         * lama tanpa sidik ikut dihitung, arah salahnya cuma satu penegasan),
         * ditambah baris `mail_delivery` terakhir surat ini, yang ditulis tombol
         * ini sendiri.
         */
        if (!body.tetapKirim) {
          const sidikKini = sidikLink(sesi.tokenHash);
          const [kiriman, surat] = await Promise.all([
            prisma.kirimanKandidat.findMany({
              where: {
                testSessionId: params.sessionId,
                // UJIAN: undangan tes teknis ke link yang SAMA (24 November 2026).
                jenis: { in: ['PSIKOTES', 'UJIAN'] },
                saluran: 'EMAIL',
                status: 'TERKIRIM',
                OR: [{ sidikLink: sidikKini }, { sidikLink: null }],
              },
              select: { tujuan: true },
            }),
            prisma.mailDelivery.findFirst({
              where: { jenis: JenisSurat.UNDANGAN_TEST, testSessionId: params.sessionId, status: 'TERKIRIM' },
              select: { tujuan: true },
            }),
          ]);
          const lain = alamatLainTerkirim(
            [...kiriman.map((k) => ({ tujuan: k.tujuan, terkirim: true })), ...(surat ? [{ tujuan: surat.tujuan, terkirim: true }] : [])],
            tujuan,
          );
          if (lain.length > 0) {
            return NextResponse.json(
              {
                message: 'Link ini pernah terkirim ke alamat lain. Tegaskan dulu di jendela kirim.',
                code: 'LINK_PERNAH_KE_ALAMAT_LAIN',
                alamat: lain,
              },
              { status: 409 },
            );
          }
        }

        const namaUlang = sesi.candidate?.fullName ?? sesi.applications[0]?.applicantName ?? null;
        const posisiUlang = sebutanPosisi(sesi.position, sesi.applications[0]?.positionApplied).teks;
        /**
         * Bunyinya (27 Oktober 2026): teks email yang DULU benar-benar dikirim
         * ke kandidat ini — kandidat menerima surat yang sama dua kali, bukan
         * dua bunyi berbeda — lalu template Undangan psikotes email di Template
         * pesan, baru naskah bawaan kode. Sebelumnya selalu naskah kode, jadi
         * suntingan HRD di Template pesan tidak pernah sampai ke surat ulang.
         * `{{link}}` tetap di teksnya; `kirimUndanganTest()` yang memasangnya.
         */
        /**
         * Sesi gabung yang tinggal TES TEKNIS (psikotes selesai semua, keputusan
         * pemilik 24 November 2026): bunyinya template "Tes teknis", bukan
         * undangan psikotes — psikotesnya tidak dikerjakan lagi. Satu sumber
         * dengan jendela kirim: `naskahEmailTesTeknis()`.
         */
        const tesTeknisSaja = await kirimUlangBerbunyiTesTeknis(params.sessionId);
        const dulu =
          sesi.applications[0] && !tesTeknisSaja
            ? await teksEmailTerakhir({
                applicationId: sesi.applications[0].id,
                jenis: 'PSIKOTES',
                testSessionId: params.sessionId,
              })
            : null;
        // Template gabungan (Tahap 8): isi link dari yang BENAR-BENAR ada di sesi ini.
        const isiTesUlang = await isiTesSesi(params.sessionId);
        let naskahUlang: { perihal: string; isi: string };
        if (tesTeknisSaja) {
          naskahUlang = await naskahEmailTesTeknis({
            applicationId: sesi.applications[0]?.id ?? null,
            sesiId: params.sessionId,
            nama: namaUlang,
            posisi: posisiUlang,
            tenggat: sesi.expiresAt,
          });
        } else if (dulu) {
          naskahUlang = dulu;
        } else {
          const t = await templateUntuk({ jenis: 'PSIKOTES', saluran: 'EMAIL', tahap: null, positionId: null });
          const data = { nama: namaUlang, posisi: posisiUlang, ...isiTesUlang };
          naskahUlang = {
            perihal: isiTemplateKiriman(t.perihal ?? '', data).teks,
            isi: isiTemplateKiriman(t.isi, data).teks,
          };
        }

        const hasil = (await jatahEmailHabis(namaUlang ?? tujuan)) ?? (await kirimUndanganTest({
          ke: tujuan,
          nama: namaUlang,
          // Link LAMA disusun ulang — tidak ada yang diterbitkan, tidak ada
          // yang dimatikan. Kandidat yang terlanjur menerima yang pertama tetap
          // bisa memakainya.
          link: rebuildCandidateLink(sesi.tokenId),
          posisi: posisiUlang,
          isiTes: isiTesUlang,
          teks: naskahUlang.isi,
          perihal: naskahUlang.perihal || null,
        }));

        /**
         * Dicatat lewat `catatKirim()` yang sama dengan pengiriman pertama.
         *
         * Kuncinya pasangan (jenis, sesi), jadi barisnya DITIMPA, bukan
         * bertambah — `percobaan` naik dan `terakhirDicoba` diperbarui. Itu
         * yang benar: yang perlu dibaca HRD keadaan TERAKHIR surat ini, bukan
         * daftar setiap kali tombolnya ditekan.
         */
        await catatKirim({
          jenis: JenisSurat.UNDANGAN_TEST,
          sasaranId: params.sessionId,
          tujuan,
          hasil,
          testSessionId: params.sessionId,
        });
        // Link berlaku sampai ke kandidat — lencana "link baru belum dikirim" lepas.
        if (hasil.terkirim) await tandaiLinkBaruSampai(params.sessionId);

        note = hasil.terkirim
          ? `Mengirim ulang undangan tes ke ${tujuan}. Link lama dipakai lagi, tidak ada link baru.`
          : `Gagal mengirim ulang undangan tes ke ${tujuan}. ${hasil.alasan}`;
        payload = {
          terkirim: hasil.terkirim,
          tujuan,
          alasan: hasil.terkirim ? null : hasil.alasan,
          expiresAt: sesi.expiresAt,
        };
        break;
      }

      case 'SESUAIKAN_TES': {
        const out = await sesuaikanTesDenganLowongan(params.sessionId, {
          kode: body.kode && body.kode.length > 0 ? body.kode : null,
          versi: body.versi,
          olehId: user.id,
          berlakuSampai: body.berlakuSampai ?? null,
        });
        note =
          (out.sudahCocok
            ? out.khusus
              ? 'Menandai tes sesi ini sebagai susunan khusus. Isi tesnya tidak berubah.'
              : 'Memeriksa tes sesi ini. Sudah sama dengan paket lowongan.'
            : (out.khusus ? 'Mengubah tes kandidat ini (susunan khusus, berbeda dari paket lowongan).' : 'Menyamakan tes kandidat ini dengan paket lowongan.') +
              ' Link tetap sama.' +
              (out.ditambah.length > 0 ? ` Ditambahkan: ${out.ditambah.join(', ')}.` : '') +
              (out.dibuang.length > 0 ? ` Dikeluarkan: ${out.dibuang.join(', ')}.` : '') +
              (out.selesai ? ' Semua tes yang tersisa sudah dikerjakan, jadi sesinya selesai.' : '') +
              (out.berlakuSampai ? ` Link berlaku sampai ${fmt(out.berlakuSampai)}.` : '')) +
          ` Alasan (admin): ${(body.alasan ?? '').trim()}`;
        payload = {
          ditambah: out.ditambah,
          dibuang: out.dibuang,
          sudahCocok: out.sudahCocok,
          khusus: out.khusus,
          selesai: out.selesai,
          // P5 sisa (27 November 2026): penegasan "Kirim ulang undangan" yang muncul
          // sesudahnya menyebut surat yang SAMA dengan yang akan berangkat — dibaca
          // SESUDAH tesnya berubah, aturan yang sama dengan KIRIM_ULANG_UNDANGAN.
          tesTeknisSaja: out.sudahCocok || out.selesai ? false : await kirimUlangBerbunyiTesTeknis(params.sessionId),
        };
        break;
      }

      case 'EXTRA_TIME': {
        // Attempt harus benar-benar milik sesi ini — id di URL yang menentukan
        // hak akses, bukan id di body.
        const attempt = await prisma.testAttempt.findFirst({
          where: { id: body.attemptId, testSessionId: params.sessionId },
          include: { testDefinition: { select: { name: true } } },
        });
        if (!attempt) {
          return NextResponse.json(
            { message: 'Tes tidak ditemukan di sesi ini. Muat ulang halaman.' },
            { status: 404 },
          );
        }

        // Tes yang sudah tertutup (dikirim kandidat atau waktunya habis) dibuka
        // lagi oleh tambahan waktu, dan hasilnya tidak lagi setara dengan
        // kandidat lain (IQ CFIT & skala Kraepelin dibandingkan antar orang).
        // Alasan WAJIB di sana (27 Oktober 2026, permintaan HRD) — aturan yang
        // sama dengan aksi lama `REOPEN` ("Buka kembali", kini tanpa tombol).
        if (isAttemptFinished(attempt.status)) {
          const salahAlasan = periksaAlasanBuka(body.alasan ?? '');
          if (salahAlasan) return NextResponse.json({ message: salahAlasan }, { status: 400 });
        }
        const out = await grantExtraTime(body.attemptId, body.minutes, user.id);
        const how =
          out.mode === 'DURATION'
            ? 'ditambahkan ke durasi (test belum dimulai)'
            : out.mode === 'REOPENED'
              ? 'test dibuka kembali dan dihitung dari sekarang'
              : 'ditambahkan ke sisa waktu yang sedang berjalan';
        note =
          `Menambah waktu ${body.minutes} menit untuk ${attempt.testDefinition.name}, ${how}.` +
          (body.alasan?.trim() ? ` Alasan: ${body.alasan.trim()}` : '');
        payload = { mode: out.mode, deadlineAt: out.attempt.deadlineAt };
        break;
      }
      case 'DECIDE': {
        // Alasan tidak lolos = KODE dari dropdown, wajib untuk REJECTED
        // (26 Oktober 2026). Teks yang ditulis ke catatan keputusan = label +
        // catatan tambahan.
        if (body.decision === 'REJECTED' && !body.alasanKode) {
          return NextResponse.json({ message: 'Alasan tidak lolos wajib dipilih.' }, { status: 400 });
        }
        const daftarAlasan = await muatAlasan();
        if (body.decision === 'REJECTED') {
          const salah = periksaPilihAlasan(daftarAlasan, 'TIDAK_LOLOS', body.alasanKode, body.note);
          if (salah) return NextResponse.json({ message: salah }, { status: 400 });
        }
        const catatanKeputusan =
          body.decision === 'REJECTED' && body.alasanKode ? teksAlasan(daftarAlasan, 'TIDAK_LOLOS', body.alasanKode, body.note) : body.note;
        // Riwayat tahap (M2a): keputusan dan tahap keluarnya satu transaksi
        // dengan barisnya. Surat penolakan menyusul sesudahnya.
        const session = await denganRiwayat({ sessionId: params.sessionId }, async (tx, riwayat) => {
          // BUG-006 (keputusan HRD 29 Oktober 2026): keputusan atas hasil tes
          // hanya boleh diambil, diubah, atau dicabut selama kandidatnya di
          // tab Psikotes atau Tes teknis — dibaca DI BAWAH kunci baris. Di
          // tahap sesudahnya (Interview, Offering, Bergabung, …) nasib orangnya
          // sudah diputuskan di tempat lain; mengubahnya dari sini memindahkan
          // dan menyurati kandidat diam-diam. Sesi tanpa lamaran tidak punya
          // tab, jadi tidak dibatasi. Jalur pengecualian (koreksi admin
          // beralasan) BELUM ada — lihat BUG_AUDIT_REPORT.md.
          for (const posisi of riwayat.sebelum.values()) {
            if (!TAB_BOLEH_PUTUSKAN.includes(posisi.tab)) {
              throw new SessionActionError(pesanKeputusanTerkunci(tabLamaranLabel[posisi.tab].text));
            }
            // 9i butir 13: di tab Tes teknis "lanjut interview" sudah tercatat
            // sejak lolos psikotes; yang meloloskan tes teknis adalah keputusan
            // atas jawabannya (route jawaban screening), bukan DECIDE ulang.
            if (posisi.tab === 'TES_TEKNIS' && body.decision === 'INTERVIEW') {
              throw new SessionActionError(PESAN_LOLOS_TES_TEKNIS);
            }
          }
          // 9g (Tahap 3 rencana 9i): "Pindahkan ke Interview" & "Cadangkan" memakai
          // aturan yang sama dengan tombol dan aksi massal — yang sedang
          // mengerjakan dikunci, yang belum menyelesaikan satu tes pun ditolak
          // (massal: dilewati). Dibaca di bawah kunci baris yang sama.
          if (body.decision === 'INTERVIEW' || body.decision === 'RESERVE' || body.decision === 'REJECTED') {
            const sesiForm = await tx.testSession.findUnique({
              where: { id: params.sessionId },
              select: { candidateId: true },
            });
            for (const lamaranId of riwayat.sebelum.keys()) {
              const pos = await bacaTabSatuLamaran(lamaranId, new Date(), tx);
              if (!pos) continue;
              const dasar = dasarTidakLolos(pos.lamaran, pos.tab, pos.keadaan, Boolean(sesiForm?.candidateId));
              if (body.decision === 'REJECTED') {
                // Yang sedang mengerjakan tidak bisa ditolak (9g) — aturan yang
                // sama dengan menu Tidak lolos (pilihTidakLolos()).
                const p = pilihTidakLolos(dasar);
                if (!p.boleh) throw new SessionActionError(p.sebab);
                continue;
              }
              const k = keputusanHasilTes(dasar, {
                tambahTesTeknis: bolehTambahTesTeknisDiPsikotes(pos.lamaran, pos.tab, new Date()),
              });
              const b = body.decision === 'INTERVIEW' ? k.pindah : k.cadangkan;
              if (!b.boleh) throw new SessionActionError(b.sebab);
            }
          }
          const s = await setHiringDecision(
            {
              sessionId: params.sessionId,
              decision: body.decision as HiringDecision | null,
              note: catatanKeputusan,
              olehId: user.id,
            },
            tx,
          );
          // Tahap gugur / tahap cadangan dicatat pada lamarannya, dari tab
          // SEBELUM keputusan (G1, 24 Oktober 2026 — dulu selalu 'PSIKOTES').
          await aturJejakKeputusan(
            tx,
            riwayat.sebelum,
            (body.decision as HiringDecision | null) ?? null,
            catatanKeputusan ?? null,
            body.decision === 'REJECTED' ? (body.alasanKode ?? null) : null,
          );
          await riwayat.catat({
            keadaan:
              body.decision === 'REJECTED' ? 'tidak_lolos' : body.decision === 'RESERVE' ? 'cadangan' : 'diputuskan',
            olehId: user.id,
            testSessionId: params.sessionId,
          });
          return s;
        });
        note = body.decision
          ? `Memutuskan: ${decisionLabel[body.decision]}.` + (catatanKeputusan ? ` Alasan: ${catatanKeputusan}` : '')
          : 'Mencabut keputusan hasil test.';
        payload = { hiringDecision: session.hiringDecision };

        /**
         * Kabar untuk pelamar yang tidak dilanjutkan setelah tes.
         *
         * Dikirim SETELAH keputusan tersimpan, dan kegagalannya tidak
         * membatalkan apa pun — pola yang sama dengan undangan tes. Keputusan
         * HRD adalah catatan resmi; surat hanyalah pemberitahuannya. Kalau
         * urutannya dibalik, gangguan pada server email bisa menggagalkan
         * pencatatan keputusan yang sudah diambil manusia.
         *
         * Hanya REJECTED. Kandidat yang lolos ke interview dihubungi HRD
         * sendiri — jadwal dan tempatnya tidak diketahui aplikasi, dan surat
         * otomatis yang berkata "kami akan menghubungi" tanpa kepastian justru
         * lebih buruk daripada tidak berkirim sama sekali.
         *
         * Alasan internal TIDAK ikut dikirim; lihat catatan di kirimPenolakan().
         */
        if (body.decision === 'REJECTED') {
          // Tahap gugurnya dicatat pada lamarannya (21 Oktober 2026), sama
          // dengan "Tidak lolos" dari Progress rekrutmen — tanpa itu baris di
          // tab Tidak lolos tidak menyebut "gugur di Psikotes". Ditulis di
          // transaksi keputusannya di atas (M2a).
          const tujuan = await prisma.testSession.findUnique({
            where: { id: params.sessionId },
            select: {
              invitedEmail: true,
              candidate: { select: { fullName: true, email: true } },
            },
          });

          // Alamat lamaran didahulukan atas alamat ketikan kandidat: ke sanalah
          // undangan dulu dikirim, jadi alamat itu sudah terbukti dipakai.
          const ke = tujuan ? emailKandidat(tujuan) : null;

          if (ke) {
            // Surat yang dimatikan lewat env tidak berangkat, jadi tidak ditahan jatah.
            const email =
              (penolakanAktif() ? await jatahEmailHabis(tujuan?.candidate?.fullName ?? ke) : null) ??
              (await kirimPenolakan({
                ke,
                nama: tujuan?.candidate?.fullName ?? null,
              }));
            // Surat yang sengaja dimatikan bukan kegagalan yang perlu dibereskan.
            if (email.terkirim || email.sebab !== 'DIMATIKAN') {
              // D3 (audit 18 November 2026): teks yang benar-benar berangkat ikut
              // dicatat, supaya "Kirim ulang" dan riwayat kiriman membaca bunyi
              // yang sama. Sesi tanpa lamaran tidak punya tempat mencatatnya.
              const lamaranSesi = await prisma.application.findFirst({
                where: { testSessionId: params.sessionId },
                select: { id: true },
              });
              await catatKirim({
                jenis: JenisSurat.PENOLAKAN_TEST,
                sasaranId: params.sessionId,
                tujuan: ke,
                hasil: email,
                testSessionId: params.sessionId,
                // D3 (temuan uji ulang 19 November 2026): tanpa lamaran di baris
                // surat, "Kirim ulang" dari Surat belum terkirim tidak tahu kiriman
                // siapa yang dicatat — pengiriman ulangnya hilang dari riwayat
                // kiriman kandidat.
                applicationId: lamaranSesi?.id ?? null,
              });
              if (lamaranSesi) {
                await catatKiriman({
                  applicationId: lamaranSesi.id,
                  jenis: 'PENOLAKAN',
                  saluran: 'EMAIL',
                  tujuan: ke,
                  perihal: 'Pemberitahuan Hasil Seleksi — Infarm',
                  isi: naskahPenolakan({ nama: tujuan?.candidate?.fullName ?? null }),
                  status: statusDariHasil(email),
                  olehId: user.id,
                  testSessionId: params.sessionId,
                });
              }
            }

            payload = { ...payload, email };
            note +=
              ' ' +
              (email.terkirim
                ? `Pemberitahuan dikirim ke ${ke}.`
                : `Pemberitahuan tidak dikirim ke ${ke}: ${email.alasan}`);
          } else {
            note += ' Pemberitahuan tidak dikirim: kandidat tidak punya alamat email.';
          }
        }
        break;
      }
      case 'SCHEDULE_INTERVIEW': {
        const mulai = bacaWaktuWib(body.mulai);
        if (!mulai) {
          return NextResponse.json({ message: 'Waktu interview tidak sah.' }, { status: 400 });
        }

        const sebelum = await prisma.testSession.findUnique({
          where: { id: params.sessionId },
          select: {
            interviewSentAt: true,
            interviewAt: true,
            undanganSaluran: true,
            candidate: { select: { phone: true } },
            applications: { select: { id: true, receivedAt: true }, take: 1 },
          },
        });
        // Jam lampau (review HRD #2): hanya "Sudah dikabari di luar aplikasi", tidak
        // sebelum tanggal lamaran masuk, dan tanpa email ke kandidat. Dulu server
        // tidak memeriksa jam sama sekali — yang menolak hanya layar.
        const cekJam = periksaJamInterview({
          mulai,
          sekarang: new Date(),
          kabar: body.kabar,
          diterima: sebelum?.applications[0]?.receivedAt ?? null,
        });
        if (!cekJam.ok) return NextResponse.json({ message: cekJam.sebab }, { status: 400 });
        if (jamLampau(mulai, new Date()) && body.formLewat === 'EMAIL') {
          return NextResponse.json({ message: PESAN_LAMPAU_TANPA_EMAIL }, { status: 400 });
        }
        // Temuan 5.1: bukan cuma email kandidat — kabar WhatsApp / di luar aplikasi
        // dan surat kalender penilai juga membuat jadwal lama "sudah diketahui".
        const perubahan = await jadwalPernahDikabarkan(params.sessionId, sebelum);
        // T034: surat perubahan menyebut jadwal lama — dibaca SEBELUM disimpan.
        const jadwalLama = perubahan ? (sebelum?.interviewAt ?? null) : null;

        // Keterangan "dikabari di luar aplikasi" BOLEH kosong (keputusan pemilik
        // 20 November 2026, B2). Jejaknya tetap ada: riwayat menulis "(tanpa
        // keterangan)", jadi pernyataan bahwa kandidat sudah tahu tidak hilang.
        // Email kandidat tanpa template email tersimpan DITOLAK sebelum jadwal
        // disimpan (26 Oktober 2026) — tidak ada lagi bunyi cadangan.
        const lewatEmail = body.kabar === 'EMAIL' || (body.kabar === 'LUAR' && body.formLewat === 'EMAIL');
        const naskahIv = lewatEmail ? await naskahEmailInterview() : null;
        if (naskahIv && !naskahIv.siap) {
          return NextResponse.json({ message: naskahIv.alasan ?? PESAN_TEMPLATE_EMAIL_BELUM }, { status: 409 });
        }

        let lokasiJadwal = body.lokasi?.trim() || null;
        if (body.jenis) {
          const tempat = periksaTempat(body.jenis, body.lokasi ?? '');
          if (!tempat.ok) return NextResponse.json({ message: tempat.sebab }, { status: 400 });
          lokasiJadwal = tempat.lokasi;
        }
        const session = await setJadwalInterview({
          sessionId: params.sessionId,
          alasanUlang: body.alasanUlang ?? null,
          // Sudah lolos `periksaJamInterview()` di atas: lampau hanya dengan kabar LUAR.
          bolehLampau: body.kabar === 'LUAR',
          jadwal: {
            mulai,
            menit: body.menit,
            lokasi: lokasiJadwal,
            ...(body.jenis ? { jenis: body.jenis } : {}),
            pewawancara: body.pewawancara?.trim() || null,
            catatan: body.catatan?.trim() || null,
            tamu: body.tamu.map((t) => t.toLowerCase().trim()),
          },
          olehId: user.id,
        });

        note = `${perubahan ? 'Mengubah' : 'Mengatur'} jadwal interview: ${fmt(mulai)}, ${body.menit} menit` +
          (body.lokasi ? ` di ${body.lokasi.trim()}` : '') + '.';

        // Nomor WA kandidat — hanya kalau nomor yang dipakai pesan WA memang
        // nomor lamaran (`nomorKandidat()` mendahulukan formulir kandidat).
        const lamaranSesi = sebelum?.applications[0]?.id;
        if (body.telepon !== undefined && lamaranSesi && !sebelum?.candidate?.phone?.trim()) {
          await prisma.application.update({
            where: { id: lamaranSesi },
            data: { phone: body.telepon?.trim() || null },
          });
        }
        payload = {
          interviewAt: session.interviewAt,
          interviewMinutes: session.interviewMinutes,
        };

        const kabar = body.kabar ?? (body.kirim ? null : 'TIDAK');
        // "Simpan jadwalnya saja" (keputusan HRD T8): tidak ada yang dikirim ke
        // siapa pun, tanpa formulir dan tanpa Lembar Kandidat. Begitu pula
        // panel lama (`kirim: false`) dan "Tidak dikabari" tanpa tamu.
        if (kabar === 'SIMPAN' || (kabar === 'TIDAK' && (body.kabar !== 'TIDAK' || body.tamu.length === 0))) {
          note += ' Undangan belum dikirim, jadwal baru disimpan.';
          break;
        }
        if (kabar === 'LUAR') {
          note += ` Kandidat sudah dikabari di luar aplikasi${body.keteranganLuar ? `: ${body.keteranganLuar}` : ' (tanpa keterangan)'}. Tautan formulir dikirim lewat ${
            body.formLewat === 'EMAIL' ? 'email' : 'WhatsApp'
          }.`;
        }

        // Bagian KIRIMNYA dipisah ke satu fungsi supaya jalur massal memakai
        // yang persis sama. Salinan sepanjang seratus baris pasti menyimpang,
        // dan yang menyimpang di sini adalah isi surat yang diterima pelamar.
        // "Sudah dikabari di luar aplikasi" mengirim lewat aplikasi HANYA link
        // formulir data diri. Kalau kandidat sudah mengisinya, tidak ada yang
        // perlu dikirim (review HRD 9 Desember 2026) — dulu tetap masuk antrean
        // WhatsApp dan kabarnya berbunyi "Link formulir masuk antrean".
        const formulirDiisi =
          kabar === 'LUAR' ? await formulirDataDiriDiisi(params.sessionId) : false;
        const lewatWa = kabar === 'WHATSAPP' || (kabar === 'LUAR' && body.formLewat !== 'EMAIL' && !formulirDiisi);
        const kirimHasil = await kirimUndanganInterview({
          sessionId: params.sessionId,
          olehId: user.id,
          // Lembar Kandidat: formulir data diri SELALU ikut, lewat saluran mana
          // pun — di WhatsApp lewat {{link_formulir}}, jadi tautannya tetap
          // diterbitkan walau tidak ada email ke kandidat. `TIDAK` (pemanggil
          // lama) dan panel halaman sesi (null) tetap memakai `sertakanForm`.
          sertakanForm: kabar === 'TIDAK' ? false : kabar === null ? body.sertakanForm : true,
          formValidForDays: body.formValidForDays,
          perubahan,
          jadwalLama,
          // null = perilaku lama (dibaca dari sesinya).
          kirimKeKandidat: kabar === null ? undefined : !lewatWa && kabar !== 'TIDAK' && !formulirDiisi,
        });
        // Saluran LUAR dicatat SESUDAH pengiriman: formulir yang ikut lewat email
        // tidak boleh menimpanya jadi "terkirim · Email" (B4).
        if (kabar === 'LUAR') await catatSaluranUndangan(params.sessionId, 'LUAR');
        if (body.alasanUlang) note += ` Alasan jadwal ulang: ${body.alasanUlang.replace(/[.!?]+$/, '')}.`; // T094: tanpa titik ganda
        note += ' ' + kirimHasil.catatan;
        // Antrean WhatsApp interview DISIMPAN di server (keputusan 5 November
        // 2026) — "Undangan dibuka · WhatsApp" baru tercatat saat dibuka.
        const antrean = lewatWa ? await siapkanAntreanInterview(params.sessionId, user.id) : null;
        if (antrean) note += ' Masuk antrean WhatsApp, belum ada pesan yang dibuka.';
        if (formulirDiisi) note += ' Formulir data diri sudah diisi kandidat; tidak ada yang dikirim ke kandidat.';
        payload = { ...payload, email: kirimHasil.email, emailInternal: kirimHasil.emailInternal, antrean, formulirDiisi };
        break;
      }

      case 'SIAPKAN_WA_INTERVIEW': {
        const s = await prisma.testSession.findUnique({ where: { id: params.sessionId }, select: { interviewAt: true } });
        if (!s?.interviewAt) {
          return NextResponse.json({ message: 'Jadwal interviewnya belum diatur.' }, { status: 409 });
        }
        const antrean = await siapkanAntreanInterview(params.sessionId, user.id);
        if (!antrean) {
          return NextResponse.json({ message: 'Sesi ini tidak punya lamaran. Buka WhatsApp dari halaman sesi.' }, { status: 409 });
        }
        note = 'Undangan interview disiapkan ulang di antrean WhatsApp.';
        payload = { antrean };
        break;
      }

      case 'CATAT_LUAR': {
        // "Kirim ulang undangan" lewat di luar aplikasi (9j, jawaban benturan 3).
        await catatSaluranUndangan(params.sessionId, 'LUAR');
        note = `Kandidat dikabari ulang di luar aplikasi${body.keteranganLuar ? `: ${body.keteranganLuar}` : " (tanpa keterangan)"}.`;
        break;
      }

      case 'KIRIM_UNDANGAN': {
        // `perubahan` dibaca dari apakah undangannya PERNAH terkirim. Pada
        // pengiriman massal ini hampir selalu false — jadwalnya baru disimpan
        // tanpa dikirim — tapi tombolnya juga dipakai mengirim ulang, dan di
        // situ suratnya memang harus berjudul "Perubahan Jadwal".
        const sebelumKirim = await prisma.testSession.findUnique({
          where: { id: params.sessionId },
          select: { interviewSentAt: true, interviewAt: true },
        });
        if (!sebelumKirim?.interviewAt) {
          return NextResponse.json(
            {
              message:
                'Jadwal interviewnya belum diatur, jadi belum ada undangan yang bisa dikirim. ' +
                'Atur jadwalnya dulu lewat tombol “Atur jadwal”.',
            },
            { status: 409 },
          );
        }

        const kirim = await kirimUndanganInterview({
          sessionId: params.sessionId,
          olehId: user.id,
          sertakanForm: body.sertakanForm,
          formValidForDays: body.formValidForDays,
          perubahan: sebelumKirim.interviewSentAt !== null,
          ...(body.hanyaKandidat ? { kirimInternal: false } : {}),
        });

        // Kegagalan kirim TIDAK dijadikan error HTTP: pada pengiriman massal,
        // satu surat yang gagal tidak boleh menghentikan sisanya, dan yang
        // gagal sudah tercatat di "Surat belum terkirim". Yang benar-benar
        // menghentikan cuma keadaan yang tidak bisa dikirim sama sekali —
        // jadwal yang belum ada, di atas.
        note = kirim.catatan;
        payload = { email: kirim.email, emailInternal: kirim.emailInternal };
        break;
      }

      case 'TANDAI_TIDAK_HADIR':
      case 'HAPUS_TIDAK_HADIR': {
        const tandai = body.action === 'TANDAI_TIDAK_HADIR';
        await aturTidakHadir({ sessionId: params.sessionId, olehId: user.id, tandai });
        note = tandai ? 'Menandai kandidat tidak hadir interview.' : 'Menghapus tanda tidak hadir interview.';
        break;
      }

      case 'PINDAH_OFFERING': {
        await pindahKeOffering({ sessionId: params.sessionId, olehId: user.id });
        note = `Hasil wawancara: ${hasilInterviewLabel.PASSED}. Dipindahkan ke Offering.`;
        payload = { interviewOutcome: 'PASSED' };
        break;
      }

      case 'INTERVIEW_OUTCOME': {
        const daftarAlasanHasil = await muatAlasan();
        if (body.hasil === 'FAILED') {
          const salah = periksaPilihAlasan(daftarAlasanHasil, 'TIDAK_LOLOS', body.alasanKode, body.catatan);
          if (salah) return NextResponse.json({ message: salah }, { status: 400 });
        }
        await setHasilInterview({
          sessionId: params.sessionId,
          hasil: body.hasil,
          catatan: body.catatan,
          alasanKode: body.alasanKode ?? null,
          olehId: user.id,
        });
        note = body.hasil
          ? `Hasil wawancara: ${hasilInterviewLabel[body.hasil]}.` +
            (body.hasil === 'FAILED' && body.alasanKode ? ` Alasan: ${teksAlasan(daftarAlasanHasil, 'TIDAK_LOLOS', body.alasanKode)}.` : '') +
            (body.catatan?.trim() ? ` Catatan: ${body.catatan.trim()}` : '')
          : 'Mencabut catatan hasil wawancara.';
        payload = { interviewOutcome: body.hasil };
        break;
      }

      case 'OFFER': {
        await setPenawaran({
          sessionId: params.sessionId,
          status: body.status,
          posisi: body.posisi,
          gaji: body.gaji ?? null,
          alasanTolak: body.alasanTolak ?? null,
          catatan: body.catatan,
          olehId: user.id,
        });
        note = body.status
          ? `Penawaran kerja: ${penawaranLabel[body.status]}.` +
            (body.posisi?.trim() ? ` Posisi: ${body.posisi.trim()}.` : '') +
            (body.gaji ? ` Gaji: ${rupiah(body.gaji)}.` : '') +
            (body.alasanTolak ? ` Alasan menolak: ${alasanTolakLabel[body.alasanTolak]}.` : '')
          : 'Menghapus catatan penawaran kerja.';
        payload = { offerStatus: body.status };
        break;
      }

      case 'TOLAK_TAWARAN': {
        await tolakTawaran({
          sessionId: params.sessionId,
          alasanTolak: body.alasanTolak,
          catatan: body.catatan,
          olehId: user.id,
        });
        note =
          `Penawaran kerja: ${penawaranLabel.DECLINED}. Alasan menolak: ${alasanTolakLabel[body.alasanTolak]}.` +
          (body.catatan?.trim() ? ` Catatan: ${body.catatan.trim()}` : '');
        payload = { offerStatus: 'DECLINED' };
        break;
      }

      case 'ONBOARDING': {
        await setOnboarding({
          sessionId: params.sessionId,
          status: body.status,
          rencanaMasuk: body.rencanaMasuk ?? null,
          tanggalMasuk: body.tanggalMasuk ?? null,
          catatan: body.catatan,
          olehId: user.id,
        });
        note = body.status
          ? `Masuk kerja: ${onboardingLabel[body.status]}.` +
            // T084: riwayat menulis dd/mm/yyyy.
            (body.tanggalMasuk ? ` Tanggal benar-benar masuk ${body.tanggalMasuk.split('-').reverse().join('/')}.` : '') +
            (body.rencanaMasuk && !body.tanggalMasuk
              ? ` Tanggal mulai bekerja disepakati ${body.rencanaMasuk.split('-').reverse().join('/')}.`
              : '')
          : 'Menghapus catatan masuk kerja.';
        payload = { onboardingStatus: body.status };
        break;
      }
    }

    await prisma.reviewLog.create({
      data: {
        testSessionId: params.sessionId,
        testResultId: null,
        reviewerId: user.id,
        action: ReviewAction.COMMENT,
        note,
      },
    });

    return NextResponse.json({ ok: true, ...payload });
  } catch (error) {
    if (error instanceof SessionActionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}

/** Server Vercel berjalan di UTC — zona waktunya wajib disebut, sama seperti formatDateTime(). */
function fmt(d: Date) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}
