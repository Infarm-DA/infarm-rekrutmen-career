/**
 * Dua langkah pada satu lamaran: menandai lolos CV, dan menerbitkan link tes.
 *
 * Dipindahkan ke sini 31 Agustus 2026, dari dalam `switch` pada
 * `api/hrd/lamaran/[id]/route.ts`. Sebabnya bukan kerapian: sejak formulir
 * "Input lamaran" bisa memasukkan kandidat **langsung di tahap psikotes**, kedua
 * langkah ini punya DUA pemanggil — tombol per baris di Progress rekrutmen, dan
 * formulir yang menjalankan ketiga langkahnya sekaligus.
 *
 * Kalau pemanggil kedua menyalin isinya, dua jalan tulis untuk satu hal pasti
 * menyimpang suatu hari — dan yang menyimpang di sini tidak memunculkan error:
 * satu jalur berhenti menuliskan `positionId` pada sesinya, atau berhenti
 * mencatat di `review_logs`, dan yang menemukannya orang yang membaca corong per
 * lowongan berbulan-bulan kemudian.
 *
 * Tidak ada perubahan perilaku saat dipindahkan. Yang ditambahkan hanya
 * `AksiLamaranError`, supaya kode status HTTP-nya tetap milik aturannya sendiri
 * alih-alih diseragamkan jadi 400 oleh penangkap error di route.
 */

import { ApplicationStatus, JenisSurat, JenisTautan, ReviewAction, SessionStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { createSesiTanpaTes, createTestSession, setJadwalInterview, tandaiUndanganTerkirim } from '@/lib/sessions';
import { kirimUndanganInterview } from '@/lib/undangan-interview';
import { kirimUndanganTest } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import { cocokkanPosisi, paketLowongan, tesBisaDikirim } from '@/lib/posisi';
import { periksaTesKhusus, samaIsiTes, urutkanTesKhusus } from '@/lib/sesi-buka';
import { sebutanPosisi, tolakTesMati } from '@/lib/lowongan';
import { paketTahapLowongan, ringkasSemuaLowongan } from '@/lib/screening-paket';
import { halanganLinkKembar } from '@/lib/lamaran-ganda-baca';
import { rujukanUntuk, type AttemptAsal } from '@/lib/hasil-rujukan';
import { bolehKirimPsikotes, PESAN_TAUTAN_TEKNIS_LAMA, punyaTautanTeknisLama, type TabLamaran } from '@/lib/tahap';
import { bacaTabSatuLamaran } from '@/lib/hitung-tab';
import { halanganLolosCv } from '@/lib/masuk-tahap';
import { denganRiwayat } from '@/lib/riwayat-tahap';
import { ALUR_GABUNG } from '@/lib/alur-gabung';
import { penandaTes, type PenandaTes } from '@/lib/template-kiriman';
import { jatahEmailHabis } from '@/lib/kiriman';
import { buatTesTeknisSesi } from '@/lib/screening-link';
import { naskahEmailInterview, PESAN_TEMPLATE_EMAIL_BELUM } from '@/lib/naskah-interview';
import { MASA_FORMULIR_HARI } from '@/lib/jadwal-massal';

/** Tab tempat link psikotes boleh terbit (T009). Sama dengan tombol di layar. */
const TAB_KIRIM_LINK_TES: readonly TabLamaran[] = ['PSIKOTES', 'TES_TEKNIS'];

/** Bentuk hasil pengiriman dari `src/lib/mailer.ts`. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' | 'JATAH' | 'DITAHAN_UJI' };

/**
 * Kesalahan yang MEMBAWA kode statusnya sendiri.
 *
 * "Sudah pernah dibuatkan link" adalah 409 — keadaan, bukan bentuk kiriman yang
 * salah — sementara "lowongannya belum punya paket tes" adalah 400. Kalau
 * keduanya jatuh jadi 400, layar tidak punya cara membedakan "ulangi setelah
 * dibetulkan" dari "jangan diulang, orangnya sudah punya".
 */
export class AksiLamaranError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AksiLamaranError';
  }
}

/**
 * Lolos screening CV — belum dikirimi apa pun.
 *
 * Tidak mengirim surat. Pelamar yang baru lolos CV belum punya kabar yang layak
 * disampaikan, dan mengirim "mohon menunggu" hanya memancing pertanyaan susulan
 * yang tidak bisa dijawab HRD.
 *
 * Ketiga bidang opsional memakai `undefined` vs `null` dengan arti yang berbeda,
 * dan itu jangan disatukan:
 *
 *   tidak disebut (`undefined`)  -> jangan disentuh
 *   `null`                       -> kosongkan
 *   berisi                       -> ganti
 *
 * Yang paling menentukan `note`: HRD yang membuka jendela ini tanpa mengetik apa
 * pun tidak sedang menghapus catatan yang sudah tersimpan — dan pada jalur
 * "Input lamaran", catatan itu justru memuat penanda bahwa orangnya diproses di
 * luar aplikasi.
 */
export async function tandaiLolosCv(args: {
  lamaranId: string;
  olehId: string;
  note?: string | null;
  positionId?: string | null;
  telepon?: string | null;
}): Promise<void> {
  /**
   * Lowongan diperiksa ADA sebelum disimpan.
   *
   * Kalau tidak, id yang keliru tersimpan begitu saja lewat `onDelete: SetNull`
   * yang baru bekerja saat barisnya dihapus — dan yang terjadi bukan error,
   * melainkan pelamar yang tercatat pada lowongan yang tidak ada, lalu tertahan
   * saat tautannya hendak dikirim tanpa sebab yang bisa dibaca.
   */
  if (args.positionId) {
    const ada = await prisma.position.findUnique({
      where: { id: args.positionId },
      select: { id: true },
    });
    if (!ada) {
      throw new AksiLamaranError('Lowongan yang dipilih tidak ditemukan.', 400);
    }
  }

  // Riwayat tahap (M2a): satu transaksi dengan penandaannya.
  await denganRiwayat({ lamaranId: args.lamaranId }, async (tx, riwayat) => {
    // G5 (24 Oktober 2026): lamaran yang sudah keluar tidak ditarik kembali
    // diam-diam — dibaca di dalam transaksinya, sesudah barisnya terkunci.
    const kini = await tx.application.findUnique({
      where: { id: args.lamaranId },
      select: { status: true, testSessionId: true, tahapCadangan: true },
    });
    const asal = riwayat.sebelum.get(args.lamaranId);
    if (!kini || !asal) throw new AksiLamaranError('Lamaran tidak ditemukan.', 404);
    const halangan = halanganLolosCv({
      status: kini.status,
      adaSesi: Boolean(kini.testSessionId),
      tahapCadangan: kini.tahapCadangan,
      tab: asal.tab,
    });
    if (halangan) throw new AksiLamaranError(halangan, 409);
    await tx.application.update({
      where: { id: args.lamaranId },
      data: {
        status: ApplicationStatus.LOLOS_CV,
        // Dari Cadangan (21 Oktober 2026): penanda cadangannya ikut dibuang,
        // supaya baris tidak menyebut "dicadangkan di X" untuk orang yang
        // sedang diproses.
        statusSebelumCadangan: null,
        tahapCadangan: null,
        cadanganPada: null,
        cadanganAlasan: null,
        ...(args.note === undefined ? {} : { note: args.note || null }),
        ...(args.positionId === undefined ? {} : { positionId: args.positionId }),
        // Spasi berlebih dirapikan, tapi bentuk nomornya TIDAK dinilai di sini —
        // `bacaNomor()` yang menilainya saat tombol WhatsApp hendak dipakai. Nomor
        // yang bentuknya aneh tetap perlu tersimpan supaya bisa dibaca dan
        // diperbaiki orang, bukan hilang karena ditolak kotak isian.
        ...(args.telepon === undefined
          ? {}
          : { phone: args.telepon === null ? null : args.telepon.trim() || null }),
        handledById: args.olehId,
        handledAt: new Date(),
      },
    });
    await riwayat.catat({ keadaan: 'lolos_cv', olehId: args.olehId });
  });
}

export type HasilLinkTes = {
  sessionId: string;
  /** Hanya muncul di sini, sekali — signature-nya tidak pernah disimpan. */
  link: string;
  expiresAt: Date;
  /** `null` = memang tidak diminta dikirim, bukan gagal. */
  terkirim: boolean | null;
  /** Isi link (template gabungan, Tahap 8) — layar WhatsApp mengisi `{{isi_tes}}` dengannya. */
  isiTes: PenandaTes;
  email: HasilKirim | null;
  /**
   * Hasil psikotes lama dipakai DAN lowongan tanpa tes teknis (27 Nov 2026): tidak ada yang
   * dikerjakan kandidat, jadi tidak ada link yang dikirim — lamarannya langsung "hasil siap
   * ditinjau". Pemanggil tidak mengirim / menyiapkan WhatsApp apa pun.
   */
  tanpaKirim?: boolean;
};

/**
 * Membuat sesi tes untuk satu lamaran, lalu (kalau diminta) mengirim undangannya.
 *
 * Dipindahkan apa adanya dari `BUAT_LINK` (aksi itu sendiri dibuang 22 Oktober 2026). Seluruh catatan di dalamnya tetap
 * berlaku — terutama urutan "sesi tersimpan dulu, surat menyusul": kalau
 * dibalik, atau kalau errornya diteruskan, link yang sudah dibuat hilang
 * selamanya karena signature-nya tidak pernah disimpan.
 */
export async function terbitkanLinkTes(args: {
  lamaranId: string;
  olehId: string;
  // `testCodes` DIBUANG (22 Oktober 2026, temuan audit 3): satu-satunya yang
  // mengisinya aksi lama BUAT_LINK, yang ikut dibuang. Tesnya SELALU paket
  // lowongan. (Pilihan tes satu per satu lewat `POST /api/hrd/sessions` &
  // `CreateLinkPanel` ikut dibuang 24 Oktober 2026 — tidak ada pemanggilnya.)
  validForDays: number;
  kirimEmail: boolean;
  // `positionApplied` (ketikan posisi dari layar) DIBUANG sejak H7b (21 Oktober
  // 2026, temuan P9): ketikan itu menang atas lowongan pilihan HRD, bisa
  // menimpanya, dan kalau tidak cocok membuat gerbang prescreening terlewati.
  // Lowongan dibaca dari lamarannya sendiri — selalu.
  /**
   * Naskah undangan suntingan HRD, memuat penanda `{{link}}`.
   *
   * Kosong berarti pakai naskah bawaan — itulah perilaku seluruh pemanggil lama,
   * dan tidak ada yang berubah untuk mereka. Bentuknya diperiksa PEMANGGIL
   * (route), bukan di sini: yang di sini tidak punya cara menyampaikan
   * kesalahannya ke layar tanpa membatalkan sesi yang sudah terbentuk.
   */
  pesan?: string | null;
  perihal?: string | null;
  /**
   * Nomor WhatsApp yang diketik HRD di jendela "Kirim link tes".
   *
   * Ada di sini karena jalur WhatsApp **tidak bisa berjalan tanpa nomor**, dan
   * satu-satunya tempat nomor itu ditanyakan sebelumnya — jendela "Tandai lolos
   * CV" — sudah lewat. Nomor yang dipakai mengirim ikut TERSIMPAN, bukan cuma
   * dipakai sekali lalu hilang: kalau tidak, orang berikutnya yang membuka
   * lamaran ini menemukan kolom nomor yang masih kosong dan mengetiknya lagi.
   *
   * Tidak disebut = jangan disentuh. Bentuknya TIDAK dinilai di sini —
   * `bacaNomor()` yang menilainya di layar, aturan yang sama dengan
   * `tandaiLolosCv()`.
   */
  telepon?: string | null;
  /**
   * Lewati gerbang Lolos CV (20 Oktober 2026). HANYA untuk formulir Input
   * lamaran yang memasukkan kandidat langsung di tahap Psikotes: di sana HRD
   * menyatakan tahap sebelumnya sudah diproses di luar aplikasi, dan catatan
   * lamaran memuat penandanya (`catatanMasuk()`). Tombol mana pun di Progress
   * rekrutmen TIDAK boleh mengirimnya.
   */
  lewatiGerbang?: boolean;
  /**
   * Tes psikotes DISUSUN KHUSUS untuk kandidat ini (12 November 2026, keputusan
   * HRD) — "Ubah tes" di jendela kirim. Kosong/tidak disebut = paket lowongan,
   * seperti seluruh pemanggil lama. Diperiksa `periksaTesKhusus()` atas tes yang
   * aktif; urutannya mengikuti paket lowongan, sisanya di ekor.
   */
  tesKhusus?: string[] | null;
  /**
   * "Pakai hasil psikotes [tgl]" (R-04, 27 November 2026): sesi lamaran LAMA orang yang
   * sama yang hasilnya dirujuk. Diperiksa ulang di sini (`rujukanUntuk()`): harus hasil
   * lama orang ini yang LENGKAP untuk paket lowongan. Tidak bisa digabung dengan tes khusus.
   */
  hasilLamaSesiId?: string | null;
}): Promise<HasilLinkTes> {
  const lamaran = await prisma.application.findUnique({ where: { id: args.lamaranId } });
  if (!lamaran) throw new AksiLamaranError('Lamaran tidak ditemukan.', 404);

  if (lamaran.testSessionId) {
    throw new AksiLamaranError(
      'Lamaran ini sudah punya link tes. Muat ulang halaman, lalu pakai Salin link di menu ⋯.',
      409,
    );
  }

  /**
   * U1 (27 November 2026, keputusan pemilik): orang yang SAMA (email atau nomor) di posisi
   * yang SAMA sudah memegang link psikotes lewat lamaran lain yang masih berjalan → link
   * kedua DITOLAK, berlaku untuk SEMUA jalur (satuan, massal, Input lamaran). Yang benar
   * menandai salah satunya sebagai ganda. Posisi berbeda = lamaran sah, tidak ditolak.
   */
  const kembar = await halanganLinkKembar(
    lamaran.id,
    new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai])),
  );
  if (kembar) throw new AksiLamaranError(kembar, 409);

  // P1 (24 November 2026): tautan tes teknis LAMA (`/s/`) sudah di tangan kandidat —
  // link tes di sini akan membuat tes teknis kedua. Berlaku juga untuk Input lamaran.
  const ujianLama = await prisma.screeningSubmission.findFirst({
    where: { applicationId: lamaran.id, jenis: JenisTautan.UJIAN },
    orderBy: { createdAt: 'desc' },
    select: { hasilTinjauan: true },
  });
  if (punyaTautanTeknisLama({ adaSesi: false, ujian: ujianLama })) {
    throw new AksiLamaranError(PESAN_TAUTAN_TEKNIS_LAMA, 409);
  }

  /**
   * T009 (17 November 2026): link psikotes hanya terbit untuk kandidat yang
   * TABNYA memang tempat tombol kirimnya — Psikotes, atau Tes teknis untuk alur
   * gabung (`TINDAKAN_TAB`/`MASSAL_TAB` di `LamaranList.tsx`). Dulu yang menjaga
   * cuma tombol di layar: panggilan langsung ke API menerbitkan link untuk
   * kandidat Tidak lolos dan memindahkannya lagi ke Psikotes. Tab dibaca dengan
   * aturan yang SAMA dengan layar (`bacaTabSatuLamaran()`), bukan aturan kedua.
   * Input lamaran (`lewatiGerbang`) memang memasukkan kandidat langsung di tahap
   * ini, jadi dilewati.
   */
  if (!args.lewatiGerbang) {
    const posisiTab = await bacaTabSatuLamaran(lamaran.id);
    if (!posisiTab || !TAB_KIRIM_LINK_TES.includes(posisiTab.tab)) {
      throw new AksiLamaranError('Kandidat ini tidak di tab Psikotes. Muat ulang halaman.', 409);
    }
  }

  /**
   * Lowongan yang berlaku untuk lamaran ini.
   *
   * Ketikan posisi dicocokkan ke daftar lowongan di sini — di titik yang SAMA
   * dengan tempat orangnya menekan tombol. Kalau pemetaannya ditunda ke
   * pekerjaan berkala, akan selalu ada jeda ketika lamaran sudah masuk tapi
   * belum terhitung di lowongan mana pun, dan angka corong yang dibaca pada
   * jeda itu salah tanpa tanda apa pun.
   *
   * **Yang sudah ditetapkan HRD menang atas ketikan bebasnya — SELALU** (H7b,
   * P9). `positionId` adalah keputusan orang, sedangkan `positionApplied` cuma
   * ejaan yang terlanjur ada di subjek email. Dulu ketikan dari layar menang di
   * sini, sehingga tombol lama "Buat link tes" di tab Cadangan bisa menimpa
   * lowongan kandidat, atau — kalau ketikannya tidak cocok dengan lowongan
   * mana pun — membuat `paketTahapLowongan(null)` menganggapnya tanpa
   * prescreening dan gerbangnya terlewati.
   */
  const positionId = lamaran.positionId ?? (await cocokkanPosisi(lamaran.positionApplied));
  // Tanpa lowongan, gerbang prescreening tidak bisa diperiksa — dan
  // `bolehKirimPsikotes({ paket: null })` membukanya. Ditolak, kecuali jalur
  // Input lamaran yang memang menyatakan tahap sebelumnya diproses di luar.
  if (!positionId && !args.lewatiGerbang) {
    throw new AksiLamaranError(
      'Lamaran ini belum dipetakan ke lowongan, jadi gerbang prescreening tidak bisa diperiksa. Petakan lowongannya dulu lewat "Detail kandidat → Edit".',
      409,
    );
  }

  /**
   * Tes yang dikerjakan: dari paket lowongan, kecuali kalau dipilih sendiri.
   *
   * Ditolak di sini, sebelum sesinya dibuat. Sesi tanpa tes bukan tes yang lebih
   * pendek — ia sesi yang tidak bisa diselesaikan siapa pun, dan kandidatnya
   * tersangkut di halaman yang tidak punya tombol lanjut.
   */
  /**
   * GERBANG LOLOS CV (20 Oktober 2026, keputusan HRD bagian 4). Link psikotes
   * hanya boleh terbit kalau prescreening sudah diputuskan LANJUT, atau
   * lowongannya memang tanpa prescreening (SoW bukan syarat sejak 20 Oktober
   * 2026 siang; keputusan lewat WhatsApp ikut dihitung). Dijaga di SINI, bukan
   * cuma dengan menyembunyikan tombolnya: panggilan langsung ke API tidak
   * melewati tombol mana pun, dan link yang terbit melewati gerbang ini
   * memindahkan orangnya ke Psikotes tanpa pernah menerima SoW-nya.
   *
   * Aturannya `bolehKirimPsikotes()` — fungsi yang sama dengan yang dibaca
   * layar, supaya tombol yang muncul tidak pernah ditolak dengan alasan yang
   * tidak disebut layar.
   */
  if (!args.lewatiGerbang) {
    const [paketTahap, tautan] = await Promise.all([
      paketTahapLowongan(positionId),
      prisma.screeningSubmission.findMany({
        where: {
          applicationId: lamaran.id,
          jenis: { in: [JenisTautan.PRESCREENING, JenisTautan.PRESCREENING_WA, JenisTautan.FORM] },
        },
        orderBy: { createdAt: 'desc' },
        select: { jenis: true, hasilTinjauan: true },
      }),
    ]);
    // Prescreening = yang terbaru di antara kedua mode (20 Oktober 2026, siang):
    // keputusan "Lanjut" yang dicatat lewat WhatsApp membuka gerbang yang sama.
    const pre =
      tautan.find((t) => t.jenis === JenisTautan.PRESCREENING || t.jenis === JenisTautan.PRESCREENING_WA) ?? null;
    const form = tautan.find((t) => t.jenis === JenisTautan.FORM) ?? null;
    if (!bolehKirimPsikotes({ paket: paketTahap, prescreening: pre, formKandidat: form })) {
      throw new AksiLamaranError(
        pre === null
          ? 'Keputusan prescreening kandidat ini belum dicatat. Kirim prescreening dari tab Lolos CV, lalu pilih “Lanjut ke psikotes”.'
          : 'Prescreening kandidat ini belum diputuskan lanjut. Pilih “Lanjut ke psikotes” di tab Lolos CV dulu.',
        409,
      );
    }
  }

  let kodeTes: string[] = [];
  /** Susunan khusus yang memang berbeda dari paket lowongan. */
  let tesKhusus = false;
  {
    if (!positionId) {
      throw new AksiLamaranError(
        'Lamaran ini belum terhubung ke lowongan, jadi paket tesnya belum bisa ditentukan. Pilih lowongannya lewat Detail kandidat → Edit, lalu kirim lagi.',
        400,
      );
    }
    const [paket, lowongan] = await Promise.all([
      paketLowongan(positionId),
      prisma.position.findUnique({ where: { id: positionId }, select: { name: true } }),
    ]);
    // Tes yang sedang dimatikan MENOLAK seluruh link (H7b, P3) — dulu dibuang
    // diam-diam, dan kandidat mengerjakan paket yang lebih pendek tanpa ada
    // layar yang menyebutnya. Diperiksa sebelum apa pun ditulis.
    if (args.tesKhusus && args.tesKhusus.length > 0) {
      const salah = periksaTesKhusus(args.tesKhusus, (await tesBisaDikirim()).map((t) => t.kode));
      if (salah) throw new AksiLamaranError(salah, 400);
      kodeTes = urutkanTesKhusus(args.tesKhusus, paket.map((t) => t.kode));
      tesKhusus = !samaIsiTes(kodeTes, paket.map((t) => t.kode));
    } else {
      const tolak = tolakTesMati(lowongan?.name ?? 'ini', paket);
      if (tolak) throw new AksiLamaranError(tolak, 409);
      kodeTes = paket.map((t) => t.kode);
    }
    // Lowongan tes teknis saja (9i butir 4): sesi tanpa tes bertanda GABUNG +
    // tautan tes teknis. Ditolak hanya kalau lowongannya juga tanpa tes teknis.
    if (kodeTes.length === 0 && !(await paketTahapLowongan(positionId))?.ujian) {
      throw new AksiLamaranError(
        'Lowongan kandidat ini belum punya paket psikotes maupun tes teknis. Susun paketnya di Rincian lowongan, lalu kirim lagi.',
        400,
      );
    }
  }

  // Hasil psikotes lama (R-04): rujukan per kode, diperiksa sebelum apa pun ditulis.
  let rujukan: Map<string, AttemptAsal> | null = null;
  if (args.hasilLamaSesiId) {
    if (tesKhusus) throw new AksiLamaranError('Hasil psikotes lama tidak bisa digabung dengan tes yang disusun khusus.', 400);
    const r = await rujukanUntuk(lamaran.id, args.hasilLamaSesiId, kodeTes, new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai])));
    if (typeof r === 'string') throw new AksiLamaranError(r, 409);
    rujukan = r;
  }

  // Riwayat tahap (M2a): sesi, penautan ke lamaran, dan baris `link_terbit`
  // satu transaksi. Surat menyusul SESUDAH transaksinya selesai.
  const { session, link, expiresAt, isiTes, tanpaKirim } = await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
    const terbit = await createTestSession(
      {
        testCodes: kodeTes,
        invitedEmail: lamaran.applicantEmail,
        validForDays: args.validForDays,
        createdById: args.olehId,
        // Setiap link baru = alur gabung (9i, strategi rilis A: tanpa masa peralihan).
        alur: ALUR_GABUNG,
        ...(rujukan ? { rujukan } : {}),
      },
      tx,
    );
    const session = terbit.session;

    // BUG-001 (audit 28 Oktober 2026): pemeriksaan `testSessionId` di atas
    // dibaca DI LUAR kunci baris, jadi dua penekanan serentak sama-sama lolos
    // dan lamaran mendapat dua sesi — yang pertama yatim dengan link yang tetap
    // sah. Penautannya bersyarat "belum punya sesi"; yang kalah membatalkan
    // seluruh transaksi, termasuk sesi yang barusan dibuatnya.
    const tertaut = await tx.application.updateMany({
      where: { id: lamaran.id, testSessionId: null },
      data: {
        status: ApplicationStatus.LINKED,
        testSessionId: session.id,
        handledById: args.olehId,
        handledAt: new Date(),
        // Hanya MENGISI lowongan yang kosong (hasil pencocokan ketikan lamarannya
        // sendiri) — tidak pernah mengganti yang sudah dipilih HRD.
        ...(positionId && !lamaran.positionId ? { positionId } : {}),
        ...(args.telepon === undefined || args.telepon === null
          ? {}
          : { phone: args.telepon.trim() || null }),
      },
    });
    if (tertaut.count === 0) {
      throw new AksiLamaranError(
        'Lamaran ini baru saja dibuatkan link, mungkin oleh HRD lain. Muat ulang halaman.',
        409,
      );
    }

    // Lowongan juga melekat pada SESI, bukan hanya lamaran. Sesi yang dibuat
    // manual tidak punya lamaran sama sekali; tanpa kolom ini, corong per lowongan
    // bocor persis pada kandidat yang dimasukkan HRD sendiri.
    // Sesi juga mencatat LAMARAN pemiliknya (BUG-001): indeks unik
    // `test_sessions_application_id_key` menolak sesi kedua untuk lamaran yang
    // sama, termasuk yang lolos dari penautan bersyarat di atas.
    await tx.testSession.update({
      where: { id: session.id },
      data: {
        applicationId: lamaran.id,
        ...(positionId ? { positionId } : {}),
        ...(tesKhusus ? { tesKhususPada: new Date(), tesKhususOlehId: args.olehId } : {}),
      },
    });
    // Tes teknis ikut link yang sama (9i butir 2), di transaksi yang sama: link
    // psikotes yang terbit tanpa tes teknisnya berarti kandidat tidak pernah
    // menerimanya, tanpa satu pun error.
    let adaTesTeknis = false;
    if (positionId) {
      adaTesTeknis = (await buatTesTeknisSesi(tx, {
        testSessionId: session.id,
        applicationId: lamaran.id,
        positionId,
        expiresAt: session.expiresAt,
        nama: lamaran.applicantName,
        email: lamaran.applicantEmail,
        telepon: args.telepon ?? lamaran.phone,
        olehId: args.olehId,
      })) !== null;
    }
    // Hasil lama dipakai: pilihan HRD dicatat di sesi & riwayat. Tanpa tes teknis, tidak
    // ada yang dikerjakan kandidat → sesi langsung SELESAI (hasil siap ditinjau).
    const tanpaKirim = rujukan !== null && !adaTesTeknis;
    if (rujukan) {
      await tx.testSession.update({
        where: { id: session.id },
        data: {
          hasilDipakaiPada: new Date(),
          hasilDipakaiOlehId: args.olehId,
          ...(tanpaKirim ? { status: SessionStatus.COMPLETED, completedAt: new Date() } : {}),
        },
      });
      await riwayat.catat({ keadaan: 'hasil_lama_dipakai', olehId: args.olehId, testSessionId: session.id, diAsal: true });
    }
    await riwayat.catat({ keadaan: 'link_terbit', olehId: args.olehId, testSessionId: session.id });
    return {
      ...terbit,
      tanpaKirim,
      // Psikotes yang dirujuk tidak dikerjakan lagi — {{isi_tes}} hanya menyebut tes teknis.
      isiTes: penandaTes({ psikotes: kodeTes.length > 0 && !rujukan, tesTeknis: adaTesTeknis }),
    };
  });

  // Undangan dikirim SETELAH sesi tersimpan, dan kegagalannya tidak membatalkan
  // apa pun — linknya tetap dikembalikan ke layar supaya HRD bisa menyalin dan
  // mengirimnya sendiri. Kalau urutannya dibalik atau errornya diteruskan, link
  // yang sudah dibuat akan hilang selamanya: signature-nya tidak pernah disimpan.
  /**
   * Sebutan lowongannya untuk naskah undangan — dari `sebutanPosisi()`, sumber
   * yang sama dengan kolom posisi di Progress rekrutmen. Kalau surat dan layar
   * menyusun sebutannya sendiri-sendiri, kandidat membaca "Data Analyst" di
   * suratnya sementara HRD melihat "Internship Data Analyst".
   *
   * Menggantikan pembacaan nama tes (14 September 2026): naskah undangannya
   * tidak lagi menyebut nama asli tes, yang memang disamarkan di layar kandidat.
   */
  const lowonganOrang = positionId
    ? await prisma.position.findUnique({
        where: { id: positionId },
        select: { name: true, jabatan: true, posisi: true },
      })
    : null;
  const sebutanLowonganOrang = sebutanPosisi(lowonganOrang, lamaran.positionApplied).teks;

  /**
   * `null` = memang tidak diminta dikirim; HRD mengirimkannya sendiri lewat
   * WhatsApp dari layar.
   *
   * Dibedakan dari kegagalan dengan sengaja: surat yang **sengaja tidak dikirim**
   * tidak boleh masuk daftar "Surat belum terkirim". Kalau dicampur, daftar itu
   * penuh oleh baris yang tidak menuntut tindakan apa pun, dan yang benar-benar
   * gagal tenggelam di antaranya.
   */
  const email = args.kirimEmail && !tanpaKirim
    ? ((await jatahEmailHabis(lamaran.applicantName ?? lamaran.applicantEmail)) ??
      (await kirimUndanganTest({
        ke: lamaran.applicantEmail,
        nama: lamaran.applicantName,
        link,
        posisi: sebutanLowonganOrang,
        teks: args.pesan ?? null,
        perihal: args.perihal ?? null,
        isiTes,
      })))
    : null;

  /**
   * Masa berlaku baru mulai berjalan sekarang, bukan sejak sesi dibuat.
   *
   * Kalau suratnya gagal, jamnya sengaja TIDAK dijalankan: batas sementara dari
   * waktu pembuatan tetap berlaku sebagai pengaman, dan hitungannya baru
   * diperbarui ketika undangan itu benar-benar terkirim.
   */
  const berlakuSampai = email?.terkirim
    ? ((await tandaiUndanganTerkirim(session.id)) ?? expiresAt)
    : expiresAt;

  if (email) {
    await catatKirim({
      jenis: JenisSurat.UNDANGAN_TEST,
      sasaranId: session.id,
      tujuan: lamaran.applicantEmail,
      hasil: email,
      testSessionId: session.id,
      applicationId: lamaran.id,
    });
  }

  await prisma.reviewLog.create({
    data: {
      testSessionId: session.id,
      reviewerId: args.olehId,
      action: ReviewAction.COMMENT,
      note: tanpaKirim
        ? 'Memakai hasil psikotes lamaran lama; lowongan tanpa tes teknis, jadi tidak ada link yang dikirim ke kandidat.'
        : !email
        ? // Dicatat terang-terangan bahwa aplikasi TIDAK mengirim apa pun. Kalau
          // tidak, jejaknya terbaca seolah undangannya sudah lewat jalur biasa —
          // padahal apakah pesannya sampai atau tidak, di jalur WhatsApp tidak
          // pernah ada yang tahu.
          `Link tes dibuat. Undangan tidak dikirim aplikasi, akan dikirim HRD lewat WhatsApp.`
        : email.terkirim
          ? `Undangan tes dikirim ke ${lamaran.applicantEmail}.`
          : `Undangan tes tidak terkirim ke ${lamaran.applicantEmail}: ${email.alasan}`,
    },
  });
  if (tesKhusus) {
    // Jejak susunan khusus (12 November 2026): pertanyaan "kenapa tes orang ini
    // beda dari kandidat lain di lowongan yang sama" dijawab di sini.
    await prisma.reviewLog.create({
      data: {
        testSessionId: session.id,
        reviewerId: args.olehId,
        action: ReviewAction.COMMENT,
        note: `Tes disusun khusus untuk kandidat ini saat link dibuat: ${kodeTes.join(', ')} (paket lowongan tidak diubah).`,
      },
    });
  }

  return {
    isiTes,
    sessionId: session.id,
    link,
    expiresAt: berlakuSampai,
    terkirim: email ? email.terkirim : null,
    email,
    tanpaKirim,
  };
}

export type HasilInterviewLangsung = {
  sessionId: string;
  /** Kalimat apa adanya dari pengiriman email (user & kandidat). */
  catatan: string;
  /** null = tidak ada email yang dikirim sama sekali. */
  terkirim: boolean | null;
  /** Hasil surat ke kandidat — layar membacanya untuk kabar sesudah menyimpan. */
  email: unknown;
  emailInternal: unknown;
};

/**
 * Lolos CV → langsung INTERVIEW, tanpa psikotes (22 September 2026, keputusan
 * HRD).
 *
 * Aplikasi sedang dipakai untuk PENCATATAN dulu: psikotes lewat aplikasi
 * ditahan supaya pemakaian paket gratis Vercel tidak melonjak. Yang tetap
 * dicatat di sini jadwal interviewnya, dan dari situ hasil interview, penawaran,
 * dan masuk kerja berjalan di jalur yang sudah ada.
 *
 * Urutannya: periksa semua dulu → buat sesi tanpa tes → simpan jadwal → kirim
 * email. Pemeriksaan jadwal dan penerima dikerjakan SEBELUM sesinya dibuat:
 * sesi yang sudah terbentuk memindahkan orangnya ke tab Interview, dan jadwal
 * yang ditolak sesudahnya meninggalkan orang di tab itu tanpa jadwal.
 *
 * - **Email ke user departemen** — hanya user AKTIF milik lowongan lamaran ini;
 *   user lowongan lain ditolak, sama seperti kirim hasil ke user.
 * - **Kandidat lewat WhatsApp**, dikirim HRD sendiri dari layar sesudahnya.
 *   Email kandidat hanya kalau dicentang.
 * - **Kegagalan email TIDAK membatalkan apa pun** — jadwal sudah tersimpan, dan
 *   yang gagal masuk "Surat belum terkirim".
 */
/**
 * `pindahKeInterview()` DIBUANG (20 Oktober 2026). Ia memindahkan kandidat Lolos
 * CV ke tab Interview tanpa psikotes lewat tindakan massal (23 September 2026).
 * Sekarang perpindahan itu OTOMATIS: lowongan tanpa paket psikotes melewati
 * tahap itu dengan sendirinya (`tahap.ts`, keputusan HRD bagian 2), jadi tidak
 * ada lagi yang perlu dipindahkan tangan. Sesi tanpa tes yang sudah terbentuk
 * lewatnya tetap terbaca benar.
 */

/**
 * Syarat menjadwalkan interview untuk kandidat yang BELUM punya sesi.
 *
 * Sejak 20 Oktober 2026 jalur ini bukan lagi "lompat dari Lolos CV": kandidat
 * hanya bisa dijadwalkan di sini kalau tabnya memang sudah terhitung INTERVIEW
 * — lowongannya tanpa psikotes, dan gerbang Lolos CV serta tes teknisnya sudah
 * lewat atau tidak dipakai. Kalau tidak dijaga, satu panggilan langsung ke API
 * melompatkan orang melewati prescreening dan psikotes yang dipakai
 * lowongannya.
 */
async function siapkanPindahInterview(lamaranId: string) {
  const lamaran = await prisma.application.findUnique({ where: { id: lamaranId } });
  if (!lamaran) throw new AksiLamaranError('Lamaran tidak ditemukan.', 404);
  if (lamaran.testSessionId) {
    throw new AksiLamaranError(
      'Lamaran ini sudah punya sesi (link tes atau jadwal interview). Atur jadwalnya dari tab tempat orangnya sekarang.',
      409,
    );
  }
  if (lamaran.status !== ApplicationStatus.LOLOS_CV) {
    throw new AksiLamaranError('Hanya kandidat yang sudah lolos CV yang bisa langsung dijadwalkan interview.', 409);
  }
  const posisiTab = await bacaTabSatuLamaran(lamaran.id);
  if (posisiTab?.tab !== 'INTERVIEW') {
    throw new AksiLamaranError(
      'Kandidat ini belum sampai di tahap interview. Prescreening, psikotes, atau tes teknisnya belum dilewati. Kirim dari tab tempat orangnya sekarang.',
      409,
    );
  }
  if (!lamaran.positionId) {
    throw new AksiLamaranError(
      'Lamaran ini belum dipetakan ke lowongan. Tetapkan lowongannya dulu. Daftar user yang dikirimi undangan dibaca dari sana.',
      400,
    );
  }
  // positionId sudah dipastikan ada di atas; dipersempit tipenya di sini supaya
  // pemanggil tidak perlu tanda seru.
  return { ...lamaran, positionId: lamaran.positionId };
}

export async function jadwalkanInterviewLangsung(args: {
  lamaranId: string;
  olehId: string;
  mulai: Date;
  menit: number;
  lokasi: string | null;
  /** Online/Offline (9j Tahap 5); tidak disebut = tidak tercatat. */
  jenis?: 'ONLINE' | 'OFFLINE';
  pewawancara: string | null;
  catatan: string | null;
  /** Id `position_users` yang dikirimi undangan email. Boleh kosong. */
  userIds: string[];
  /** Email tamu tambahan yang bukan user lowongan. */
  tamu?: string[];
  kirimEmailKandidat: boolean;
  /** Form kandidat ikut di email kandidat (hanya kalau `kirimEmailKandidat`). */
  sertakanForm?: boolean;
  /** Lembar Kandidat: formulir selalu ikut, lewat saluran apa pun. */
  formSelaluIkut?: boolean;
  /** "Simpan jadwalnya saja" — sesi & jadwal dibuat, tidak ada yang dikirim. */
  simpanSaja?: boolean;
  /** "Sudah dikabari di luar aplikasi" — keterangannya, dicatat apa adanya. */
  keteranganLuar?: string | null;
  formValidForDays?: number;
  /** Tidak disebut = jangan disentuh; lihat `tandaiLolosCv()`. */
  telepon?: string | null;
}): Promise<HasilInterviewLangsung> {
  const lamaran = await siapkanPindahInterview(args.lamaranId);

  // Email kandidat tanpa template email tersimpan DITOLAK sebelum apa pun
  // ditulis (26 Oktober 2026): sesi yang sudah terbentuk memindahkan orangnya,
  // lalu email yang tidak bisa dikirim meninggalkan kandidat tanpa kabar.
  if (args.kirimEmailKandidat) {
    const n = await naskahEmailInterview();
    if (!n.siap) throw new AksiLamaranError(n.alasan ?? PESAN_TEMPLATE_EMAIL_BELUM, 409);
  }

  if (args.menit < 15 || args.menit > 480) {
    throw new AksiLamaranError('Perkiraan durasi interview antara 15 dan 480 menit.', 400);
  }
  if (args.mulai.getTime() <= Date.now()) {
    throw new AksiLamaranError('Waktu interview harus setelah saat ini.', 400);
  }

  const idUnik = [...new Set(args.userIds)];
  const users = idUnik.length
    ? await prisma.positionUser.findMany({
        where: { id: { in: idUnik }, positionId: lamaran.positionId, isActive: true },
        select: { id: true, email: true, nama: true },
      })
    : [];
  if (users.length !== idUnik.length) {
    throw new AksiLamaranError(
      'Sebagian user yang dipilih bukan user aktif lowongan ini. Muat ulang halaman lalu pilih lagi.',
      400,
    );
  }

  // Riwayat tahap (M2a): sesi tanpa tes, penautan, dan jadwal satu transaksi
  // dengan baris `dijadwalkan` (jadwal_pada = jam interview). Surat menyusul.
  const sesi = await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
    const sesi = await createSesiTanpaTes(
      {
        invitedEmail: lamaran.applicantEmail,
        positionId: lamaran.positionId,
        createdById: args.olehId,
        catatan: 'Langsung ke interview dari Lolos CV, tanpa psikotes.',
      },
      tx,
    );

    // BUG-001: penautan bersyarat, alasan yang sama dengan terbitkanLinkTes().
    const tertaut = await tx.application.updateMany({
      where: { id: lamaran.id, testSessionId: null },
      data: {
        status: ApplicationStatus.LINKED,
        testSessionId: sesi.id,
        handledById: args.olehId,
        handledAt: new Date(),
        ...(args.telepon === undefined || args.telepon === null
          ? {}
          : { phone: args.telepon.trim() || null }),
      },
    });
    if (tertaut.count === 0) {
      throw new AksiLamaranError(
        'Lamaran ini baru saja dijadwalkan, mungkin oleh HRD lain. Muat ulang halaman.',
        409,
      );
    }
    // BUG-001: sesi mencatat lamaran pemiliknya — lihat terbitkanLinkTes().
    await tx.testSession.update({ where: { id: sesi.id }, data: { applicationId: lamaran.id } });

    await setJadwalInterview({
      sessionId: sesi.id,
      olehId: args.olehId,
      jadwal: {
        mulai: args.mulai,
        menit: args.menit,
        lokasi: args.lokasi,
        jenis: args.jenis ?? null,
        pewawancara: args.pewawancara,
        catatan: args.catatan,
        // User yang dipilih disimpan sebagai tamu undangan: dari sinilah
        // pengubahan jadwal dan pengiriman ulang tahu siapa penerimanya.
        tamu: [...new Set([...users.map((u) => u.email), ...(args.tamu ?? [])].map((e) => e.toLowerCase().trim()))],
      },
    }, tx);
    await riwayat.catat({
      keadaan: 'dijadwalkan',
      olehId: args.olehId,
      jadwalPada: args.mulai,
      testSessionId: sesi.id,
    });
    return sesi;
  });

  // "Simpan jadwalnya saja" (keputusan HRD T8): sesi & jadwal terbentuk, tidak
  // ada yang dikirim — undangannya menyusul lewat "Ubah jadwal".
  const kirim = args.simpanSaja
    ? { catatan: 'Undangan belum dikirim, jadwal baru disimpan.', terkirim: null, email: null, emailInternal: null }
    : await kirimUndanganInterview({
        sessionId: sesi.id,
        olehId: args.olehId,
        // Lembar Kandidat: formulir selalu ikut kalau saluran disebut (WhatsApp
        // lewat {{link_formulir}}); pemanggil lama tetap memakai centangnya.
        sertakanForm: args.formSelaluIkut ? true : Boolean(args.sertakanForm) && args.kirimEmailKandidat,
        formValidForDays: args.formValidForDays ?? MASA_FORMULIR_HARI,
        perubahan: false,
        kirimKeKandidat: args.kirimEmailKandidat,
      });

  await prisma.reviewLog.create({
    data: {
      testSessionId: sesi.id,
      reviewerId: args.olehId,
      action: ReviewAction.COMMENT,
      note:
        'Dipindah langsung dari Lolos CV ke interview, tanpa psikotes. ' +
        (args.keteranganLuar ? `Kandidat sudah dikabari di luar aplikasi: ${args.keteranganLuar}. ` : '') +
        (users.length && !args.simpanSaja ? `Undangan email untuk user: ${users.map((u) => u.nama).join(', ')}. ` : '') +
        kirim.catatan,
    },
  });

  // `email` ikut, supaya layar tidak menulis "terkirim" untuk surat yang tertahan.
  return { sessionId: sesi.id, catatan: kirim.catatan, terkirim: kirim.terkirim, email: kirim.email, emailInternal: kirim.emailInternal };
}
