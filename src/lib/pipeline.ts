import {
  type AlasanTidakLolos,
  HiringDecision,
  InterviewOutcome,
  OfferDeclineReason,
  OfferStatus,
  OnboardingStatus,
  type Prisma,
} from '@prisma/client';
import { prisma } from './prisma';
import { SessionActionError } from './sessions';
import { denganRiwayat, pesanSudahDiputuskan } from './riwayat-tahap';
import { bersihkanKeluarSesi, catatKeluarSesi } from './jejak-keluar';
import { awalHariWib } from './kalender';
import type { KeadaanRiwayat } from './riwayat-aturan';
import type { TabLamaran } from './tahap';
import { teksAlasan } from './alasan-aturan';
import { muatAlasan } from './alasan-db';
import { SELECT_TIDAK_HADIR, tidakHadirSesi } from './hitung-tab';
import {
  PESAN_TAWARAN_BELUM_DIKIRIM,
  bolehHapusTidakHadir,
  bolehHasilInterview,
  bolehPindahOffering,
  bolehTandaiTidakHadir,
  bolehTolakTawaran,
} from './interview-aksi';

/**
 * Penulisan `hiring_progress` + riwayat tahap lamaran yang memegang sesinya
 * (M2a), satu transaksi. Simpan ulang tanpa perubahan status (menyunting
 * catatan, gaji) tidak meninggalkan baris: `hanyaJikaBerubah`.
 */
function tulisProgress<T>(
  sessionId: string,
  catatan: {
    keadaan: KeadaanRiwayat;
    olehId: string;
    jadwalPada?: Date | null;
    statusSama: boolean;
    /**
     * G1 (24 Oktober 2026): `keluar` = jalan keluar (tidak lolos, mundur dari
     * penawaran) — tahapnya dicatat dari tab SEBELUM aksi; selain itu tahap
     * keluar yang mungkin tertinggal dibersihkan.
     */
    keluar: boolean;
    alasan?: string | null;
    /** Kode alasan tidak lolos (26 Oktober 2026) — hanya untuk hasil interview "tidak lolos". */
    kode?: string | null;
    /** Dijalankan DI BAWAH kunci baris lamaran, sebelum apa pun ditulis. */
    syarat?: (tx: Prisma.TransactionClient, sebelum: ReadonlyMap<string, { tab: TabLamaran }>) => Promise<void>;
  },
  fn: (db: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return denganRiwayat({ sessionId }, async (tx, riwayat) => {
    if (catatan.syarat) await catatan.syarat(tx, riwayat.sebelum);
    const hasil = await fn(tx);
    if (catatan.keluar) await catatKeluarSesi(tx, riwayat.sebelum, catatan.alasan ?? null, catatan.kode ?? null);
    else await bersihkanKeluarSesi(tx, riwayat.sebelum);
    await riwayat.catat({
      keadaan: catatan.keadaan,
      olehId: catatan.olehId,
      jadwalPada: catatan.jadwalPada ?? null,
      testSessionId: sessionId,
      hanyaJikaBerubah: catatan.statusSama,
    });
    return hasil;
  });
}

/**
 * Pencatatan tahap rekrutmen setelah wawancara: hasil interview, penawaran,
 * masuk kerja.
 *
 * Sebelum ini, aplikasi berhenti mencatat di "jadwal interview terkirim".
 * Akibatnya pertanyaan yang paling sering ditanyakan — dari sekian pelamar,
 * berapa yang akhirnya bekerja di sini — tidak bisa dijawab dari data mana pun,
 * karena datanya memang tidak ada.
 *
 * Yang penting dipahami sebelum menyentuh berkas ini: **aplikasi tidak mengirim
 * surat apa pun dari tahap-tahap di sini.** Penawaran kerja disusun, dikirim,
 * dan dirundingkan di luar sistem. Semua fungsi di bawah hanya MENCATAT apa yang
 * sudah terjadi. Menambahkan pengiriman surat penawaran adalah keputusan
 * kebijakan, bukan penyempurnaan teknis, dan harus dibicarakan dulu.
 *
 * Urutan tahapnya dijaga: penawaran hanya untuk yang lolos interview, masuk
 * kerja hanya untuk yang menerima penawaran. Bukan demi kerapian — corong yang
 * bisa dilompati menghasilkan angka "diterima" yang lebih besar daripada angka
 * "diwawancara", dan angka seperti itu diam-diam merusak kepercayaan pada
 * seluruh laporan.
 *
 * Pembacaan tahapnya sendiri ada di `tahap.ts`, terpisah supaya bisa diuji
 * tanpa database.
 */

/** Membaca `YYYY-MM-DD` sebagai tanggal murni, tanpa jam dan tanpa zona. */
export function bacaTanggal(teks: string | null | undefined): Date | null {
  if (!teks) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) return null;
  const d = new Date(`${teks}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** `YYYY-MM-DD` untuk kotak isian tanggal. Kolomnya @db.Date, jadi UTC apa adanya. */
export function tulisTanggal(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : '';
}

async function muatProgress(sessionId: string) {
  const sesi = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: { id: true, hiringDecision: true, interviewAt: true, progress: true },
  });
  if (!sesi) throw new SessionActionError('Sesi tidak ditemukan.');
  return sesi;
}

/**
 * Mencatat hasil wawancara.
 *
 * Sejak T087 (keputusan pemilik 16 November 2026) Lolos, Lanjut putaran, dan
 * Tidak hadir butuh jadwal yang jam mulainya sudah lewat — aturan yang sama
 * dengan tombol "Pindahkan ke Offering" (`bolehHasilInterview()`). Jadwal
 * interview di luar aplikasi dicatat dulu lewat "Sudah dikabari di luar
 * aplikasi". "Tidak lolos" tidak dijaga jamnya.
 *
 * Alasan wajib untuk hasil "tidak lolos" — prinsip yang sama dengan keputusan
 * setelah test: tanpa itu, pertanyaan "kenapa saya tidak lanjut" beberapa bulan
 * kemudian tidak ada yang bisa menjawab.
 */
export async function setHasilInterview(args: {
  sessionId: string;
  hasil: InterviewOutcome | null;
  catatan?: string;
  /**
   * Alasan tidak lolos dari dropdown — WAJIB untuk FAILED (26 Oktober 2026,
   * keputusan HRD), DI SAMPING catatan pewawancara yang juga tetap wajib.
   */
  alasanKode?: string | null;
  olehId: string;
  syarat?: (tx: Prisma.TransactionClient, sebelum: ReadonlyMap<string, { tab: TabLamaran }>) => Promise<void>;
}) {
  const { sessionId, hasil, catatan, olehId } = args;
  const sesi = await muatProgress(sessionId);

  if (sesi.hiringDecision !== HiringDecision.INTERVIEW) {
    throw new SessionActionError(
      'Hasil wawancara hanya bisa dicatat untuk kandidat yang keputusannya "Lanjut interview".',
    );
  }

  // Mencabut hasil wawancara sementara penawarannya sudah tercatat akan
  // meninggalkan penawaran yang menggantung tanpa dasar. Yang benar: batalkan
  // penawarannya dulu, supaya urutan pencabutannya kebalikan dari urutan
  // pencatatannya.
  if (hasil === null && sesi.progress?.offerStatus) {
    throw new SessionActionError(
      'Penawaran untuk kandidat ini sudah tercatat. Hapus dulu catatan penawarannya sebelum ' +
        'mencabut hasil wawancara.',
    );
  }

  // T087: hasil yang menyatakan interview sudah terjadi hanya sesudah jam mulai.
  const jam = bolehHasilInterview(hasil, sesi.interviewAt, new Date());
  if (!jam.boleh) throw new SessionActionError(jam.sebab);

  const alasan = (catatan ?? '').trim();
  const kode = hasil === InterviewOutcome.FAILED ? (args.alasanKode ?? null) : null;
  if (hasil === InterviewOutcome.FAILED && !kode) {
    throw new SessionActionError('Alasan tidak lolos wajib dipilih untuk hasil wawancara "tidak lolos".');
  }
  if (hasil === InterviewOutcome.FAILED && alasan === '') {
    throw new SessionActionError('Catatan pewawancara wajib diisi untuk hasil wawancara "tidak lolos".');
  }

  const isi = {
    interviewOutcome: hasil,
    interviewOutcomeNote: alasan || null,
    interviewOutcomeAt: hasil ? new Date() : null,
    updatedById: olehId,
  };

  const keadaan: KeadaanRiwayat =
    hasil === null
      ? 'dicabut'
      : hasil === InterviewOutcome.FAILED || hasil === InterviewOutcome.NO_SHOW
        ? 'tidak_lolos'
        : 'diputuskan';
  return tulisProgress(
    sessionId,
    {
      keadaan,
      olehId,
      statusSama: (sesi.progress?.interviewOutcome ?? null) === hasil,
      keluar: keadaan === 'tidak_lolos',
      alasan: kode ? teksAlasan(await muatAlasan(), 'TIDAK_LOLOS', kode, alasan) : alasan,
      kode,
      syarat: args.syarat,
    },
    (db) =>
      db.hiringProgress.upsert({
        where: { testSessionId: sessionId },
        create: { testSessionId: sessionId, ...isi },
        update: isi,
      }),
  );
}

/**
 * Mencatat penawaran kerja.
 *
 * Hanya untuk yang lolos wawancara. "Perlu putaran kedua" sengaja TIDAK
 * dihitung lolos: kalau ia diterima di sini, angka "lolos interview" akan
 * mencakup orang yang wawancaranya belum selesai.
 *
 * Tanggal kirim dan tanggal jawab diisi otomatis saat statusnya berpindah, dan
 * tidak pernah ditimpa sesudahnya. Selisih keduanya adalah satu-satunya cara
 * mengetahui berapa lama kandidat menggantung penawaran — kalau tanggal kirim
 * ikut bergeser setiap kali barisnya disunting, angka itu jadi omong kosong.
 */
export async function setPenawaran(args: {
  sessionId: string;
  status: OfferStatus | null;
  posisi?: string | null;
  gaji?: number | null;
  alasanTolak?: OfferDeclineReason | null;
  catatan?: string;
  olehId: string;
}) {
  const { sessionId, status, posisi, gaji, alasanTolak, catatan, olehId } = args;
  const sesi = await muatProgress(sessionId);
  const p = sesi.progress;

  if (status !== null && p?.interviewOutcome !== InterviewOutcome.PASSED) {
    throw new SessionActionError(
      'Penawaran hanya bisa dicatat untuk kandidat yang hasil wawancaranya "lolos". ' +
        'Catat dulu hasil wawancaranya.',
    );
  }

  // Tidak ada barisnya berarti tidak ada yang perlu dihapus. Diam-diam berhasil,
  // bukan error — HRD yang menekan "hapus" pada catatan kosong sudah mendapat
  // yang diinginkannya.
  if (status === null && !p) return null;

  if (status === null && p?.onboardingStatus) {
    throw new SessionActionError(
      'Kandidat ini sudah punya catatan masuk kerja. Hapus dulu catatan itu sebelum menghapus ' +
        'penawarannya.',
    );
  }

  if (status === OfferStatus.DECLINED && !alasanTolak) {
    throw new SessionActionError(
      'Pilih alasan kandidat menolak penawaran.',
    );
  }

  // T065 (keputusan pemilik 16 November 2026): "Kandidat menolak tawaran" HANYA
  // untuk penawaran yang sudah dikirim. Yang belum dikirim lalu mundur dicatat
  // lewat "Mengundurkan diri" — satu jalan untuk satu keadaan.
  if (!bolehTolakTawaran(status, p?.offerStatus ?? null)) {
    throw new SessionActionError(PESAN_TAWARAN_BELUM_DIKIRIM);
  }

  if (gaji !== undefined && gaji !== null && (!Number.isInteger(gaji) || gaji < 0)) {
    throw new SessionActionError('Gaji harus berupa angka bulat rupiah per bulan.');
  }

  const sekarang = new Date();
  const sudahDikirim =
    status === OfferStatus.SENT ||
    status === OfferStatus.ACCEPTED ||
    status === OfferStatus.DECLINED;
  const sudahDijawab = status === OfferStatus.ACCEPTED || status === OfferStatus.DECLINED;

  const isi = {
    offerStatus: status,
    offerPosition: status === null ? null : posisi?.trim() || null,
    offerSalary: status === null ? null : (gaji ?? null),
    // `??` bukan `||`: tanggal yang sudah ada dipertahankan apa adanya.
    offerSentAt: status === null ? null : sudahDikirim ? (p?.offerSentAt ?? sekarang) : null,
    offerRespondedAt:
      status === null ? null : sudahDijawab ? (p?.offerRespondedAt ?? sekarang) : null,
    // Alasan penolakan tidak masuk akal untuk status selain DECLINED, dan kalau
    // dibiarkan tertinggal ia akan ikut terhitung saat pola penolakan ditinjau.
    offerDeclineReason: status === OfferStatus.DECLINED ? (alasanTolak ?? null) : null,
    offerNote: status === null ? null : catatan?.trim() || null,
    updatedById: olehId,
  };

  const keadaan: KeadaanRiwayat =
    status === null
      ? 'dicabut'
      : status === OfferStatus.PREPARED
        ? 'penawaran_disiapkan'
        : status === OfferStatus.SENT
          ? 'penawaran_dikirim'
          : status === OfferStatus.WITHDRAWN
            ? 'tidak_lolos'
            : 'penawaran_dijawab';
  return tulisProgress(
    sessionId,
    {
      keadaan,
      olehId,
      statusSama: (p?.offerStatus ?? null) === status,
      // Menolak penawaran = Mengundurkan diri; ditarik perusahaan = Tidak lolos.
      keluar: status === OfferStatus.WITHDRAWN || status === OfferStatus.DECLINED,
      alasan: catatan ?? null,
    },
    (db) => db.hiringProgress.update({ where: { testSessionId: sessionId }, data: isi }),
  );
}

/**
 * "Kandidat menolak tawaran" dari tab Offering (T065). Memakai `setPenawaran()`
 * yang sama dengan halaman sesi; posisi, gaji, dan catatan lama DIPERTAHANKAN —
 * jendela ini hanya menanyakan alasannya, dan menimpanya dengan kosong akan
 * menghapus angka penawaran yang justru dibaca saat menakar alasan "gaji".
 */
export async function tolakTawaran(args: {
  sessionId: string;
  alasanTolak: OfferDeclineReason;
  catatan?: string;
  olehId: string;
}) {
  const sesi = await muatProgress(args.sessionId);
  const p = sesi.progress;
  return setPenawaran({
    sessionId: args.sessionId,
    status: OfferStatus.DECLINED,
    posisi: p?.offerPosition ?? null,
    gaji: p?.offerSalary ?? null,
    alasanTolak: args.alasanTolak,
    catatan: args.catatan?.trim() || p?.offerNote || undefined,
    olehId: args.olehId,
  });
}

/**
 * "Batalkan penolakan penawaran" dari tab Mengundurkan diri (uji manual
 * 20 November 2026, A4). Penolakan yang tercatat keliru — HRD salah tekan, atau
 * kandidat berubah pikiran sebelum posisinya diisi — dulu tidak punya jalan
 * kembali sama sekali, sedangkan mundur di tahap lain punya "Batalkan
 * mengundurkan diri".
 *
 * Penawarannya dikembalikan ke SENT, bukan ke PREPARED: penawaran itu memang
 * sudah dikirim, dan `offerSentAt` adalah jejak kejadian sungguhan. Yang dibuang
 * hanya jawaban kandidat (tanggal jawab + alasan menolak) — kalau alasan "gaji"
 * tertinggal, ia ikut terhitung saat pola penolakan ditinjau. Posisi, gaji, dan
 * catatan penawaran tidak disentuh. Alasan pembatalan WAJIB dan masuk
 * `review_logs` apa adanya: mengembalikan orang yang sudah menolak adalah
 * pengecualian, dan pertanyaan "kenapa" datang belakangan.
 *
 * Syaratnya diperiksa DI BAWAH kunci baris lamaran: penawaran masih DECLINED
 * dan lamarannya masih terbaca di tab Mengundurkan diri — HRD kedua yang
 * menekan bersamaan ditolak, bukan ikut menulis.
 */
export async function batalTolakTawaran(args: { sessionId: string; alasan: string; olehId: string }) {
  const { sessionId, olehId } = args;
  const alasan = args.alasan.trim();
  return tulisProgress(
    sessionId,
    {
      keadaan: 'batal_tolak_tawaran',
      olehId,
      statusSama: false,
      // Bukan jalan keluar: `tahap_keluar` yang ditulis saat menolak dibersihkan.
      keluar: false,
      syarat: async (tx, sebelum) => {
        const p = await tx.hiringProgress.findUnique({
          where: { testSessionId: sessionId },
          select: { offerStatus: true },
        });
        if (p?.offerStatus !== OfferStatus.DECLINED) {
          throw new SessionActionError('Penawaran kandidat ini tidak sedang tercatat ditolak. Muat ulang halaman.');
        }
        if (sebelum.size === 0 || [...sebelum.values()].some((s) => s.tab !== 'MENGUNDURKAN_DIRI')) {
          throw new SessionActionError('Kandidat ini sudah tidak di tab Mengundurkan diri. Muat ulang halaman.');
        }
      },
    },
    async (db) => {
      const hasil = await db.hiringProgress.update({
        where: { testSessionId: sessionId },
        data: { offerStatus: OfferStatus.SENT, offerRespondedAt: null, offerDeclineReason: null, updatedById: olehId },
      });
      await db.reviewLog.create({
        data: {
          testSessionId: sessionId,
          reviewerId: olehId,
          action: 'COMMENT',
          note: `Penolakan penawaran dibatalkan; kandidat kembali ke Offering (penawaran terkirim). Alasan: ${alasan}`,
        },
      });
      return hasil;
    },
  );
}

/**
 * Mencatat masuk kerja.
 *
 * Hanya untuk yang menerima penawaran. Tanggal masuk yang sebenarnya wajib
 * diisi kalau statusnya "sudah masuk": tanpa itu, satu-satunya angka yang
 * benar-benar penting dari seluruh corong — berapa lama dari lamaran sampai
 * orangnya bekerja — tidak bisa dihitung.
 */
export async function setOnboarding(args: {
  sessionId: string;
  status: OnboardingStatus | null;
  rencanaMasuk?: string | null;
  tanggalMasuk?: string | null;
  catatan?: string;
  olehId: string;
}) {
  const { sessionId, status, rencanaMasuk, tanggalMasuk, catatan, olehId } = args;
  const sesi = await muatProgress(sessionId);

  if (status !== null && sesi.progress?.offerStatus !== OfferStatus.ACCEPTED) {
    throw new SessionActionError(
      'Catatan masuk kerja hanya untuk kandidat yang sudah menerima penawaran.',
    );
  }
  if (status === null && !sesi.progress) return null;

  const rencana = bacaTanggal(rencanaMasuk);
  const masuk = bacaTanggal(tanggalMasuk);

  if (rencanaMasuk && !rencana) throw new SessionActionError('Tanggal rencana masuk tidak sah.');
  if (tanggalMasuk && !masuk) throw new SessionActionError('Tanggal masuk tidak sah.');

  if (status === OnboardingStatus.SCHEDULED && !rencana) {
    throw new SessionActionError('Isi tanggal mulai bekerja yang disepakati.');
  }
  if (status === OnboardingStatus.JOINED && !masuk) {
    throw new SessionActionError('Isi tanggal benar-benar masuk.');
  }
  // T083: tanggal benar-benar masuk adalah KEJADIAN — hanya ada kalau orangnya
  // sudah bergabung. Pada status lain ia terbaca sebagai hari pertama yang
  // tidak pernah terjadi, dan lama "lamaran sampai bekerja" ikut dihitung darinya.
  if (status !== OnboardingStatus.JOINED && masuk) {
    throw new SessionActionError('Tanggal benar-benar masuk hanya diisi kalau statusnya "Sudah bergabung".');
  }
  // T082: "Sudah bergabung" dengan tanggal yang belum tiba (WIB) bukan kejadian —
  // itu rencana, dan tab Bergabung menulisnya "Sudah masuk" sebelum terjadi.
  if (status === OnboardingStatus.JOINED && tanggalMasuk && (awalHariWib(tanggalMasuk)?.getTime() ?? 0) > Date.now()) {
    throw new SessionActionError('Tanggal masuk belum tiba. Pilih "Tanggal masuk disepakati" dulu.');
  }

  // Tanggal masuk hanya TANGGAL (diketik HRD); `jadwal_pada` = awal hari itu
  // menurut WIB, bukan tengah malam UTC.
  const keadaan: KeadaanRiwayat =
    status === null
      ? 'dicabut'
      : status === OnboardingStatus.SCHEDULED
        ? 'bergabung_dijadwalkan'
        : status === OnboardingStatus.JOINED
          ? 'bergabung'
          : 'tidak_lolos';
  const jadwalPada =
    status === OnboardingStatus.JOINED && tanggalMasuk
      ? awalHariWib(tanggalMasuk)
      : status === OnboardingStatus.SCHEDULED && rencanaMasuk
        ? awalHariWib(rencanaMasuk)
        : null;
  return tulisProgress(
    sessionId,
    {
      keadaan,
      olehId,
      jadwalPada,
      statusSama: (sesi.progress?.onboardingStatus ?? null) === status,
      keluar: keadaan === 'tidak_lolos',
      alasan: catatan ?? null,
    },
    (db) =>
      db.hiringProgress.update({
        where: { testSessionId: sessionId },
        data: {
          onboardingStatus: status,
          onboardingPlannedOn: status === null ? null : rencana,
          onboardingJoinedOn: status === null ? null : masuk,
          onboardingNote: status === null ? null : catatan?.trim() || null,
          updatedById: olehId,
        },
      }),
  );
}

/**
 * "Tandai tidak hadir" / "Hapus tanda tidak hadir" (9j, Tahap 4) — TANDA saja,
 * bukan keputusan: tab tetap Interview, keadaannya jadi "Tidak hadir".
 *
 * Aturannya `interview-aksi.ts` (murni, `cek:tahap`), diperiksa DI DALAM
 * transaksi yang mengunci lamarannya. Menghapus mengisi `tidakHadirDihapusPada`:
 * pilihan "Kandidat tidak hadir" penilai yang sudah ada sebelum jam itu tidak
 * menyalakan tandanya lagi (`tandaTidakHadir()`). Siapa & kapan tercatat di
 * riwayat tahap.
 */
export async function aturTidakHadir(args: { sessionId: string; olehId: string; tandai: boolean }) {
  const { sessionId, olehId, tandai } = args;
  return denganRiwayat({ sessionId }, async (tx, riwayat) => {
    const sesi = await tx.testSession.findUnique({
      where: { id: sessionId },
      select: { interviewAt: true, ...SELECT_TIDAK_HADIR },
    });
    if (!sesi) throw new SessionActionError('Sesi tidak ditemukan.');
    const tab = [...riwayat.sebelum.values()][0]?.tab;
    if (!tab) throw new SessionActionError('Sesi ini tidak punya lamaran.');
    if (tab !== 'INTERVIEW') throw new SessionActionError(await pesanSudahDiputuskan(tx, [...riwayat.sebelum.keys()][0]));
    const dasar = { tab, interviewAt: sesi.interviewAt, tidakHadir: tidakHadirSesi(sesi) };
    const sekarang = new Date();
    const cek = tandai ? bolehTandaiTidakHadir(dasar, sekarang) : bolehHapusTidakHadir(dasar);
    if (!cek.boleh) throw new SessionActionError(cek.sebab);
    await tx.testSession.update({
      where: { id: sessionId },
      data: tandai
        ? { tidakHadirPada: sekarang, tidakHadirOlehId: olehId }
        : { tidakHadirPada: null, tidakHadirOlehId: null, tidakHadirDihapusPada: sekarang },
    });
    await riwayat.catat({
      keadaan: tandai ? 'tidak_hadir' : 'tidak_hadir_dihapus',
      olehId,
      testSessionId: sessionId,
    });
  });
}

/**
 * "Pindahkan ke Offering" (9j butir 9) = mencatat lolos interview; tabnya
 * pindah sendiri (`tabSekitarInterview()`: PASSED → Offering). Syaratnya
 * `bolehPindahOffering()` — jadwal sudah dimulai, tidak bertanda tidak hadir —
 * diperiksa lebih dulu; jalan tulisnya tetap `setHasilInterview()` (riwayat
 * "diputuskan" ikut di sana).
 */
export async function pindahKeOffering(args: { sessionId: string; olehId: string }) {
  return setHasilInterview({
    sessionId: args.sessionId,
    hasil: InterviewOutcome.PASSED,
    olehId: args.olehId,
    // Di bawah kunci baris (6 November 2026): dua "Pindahkan" bersamaan dulu sama-sama
    // lolos pemeriksaan, jadi HRD kedua menerima "berhasil" untuk hal yang sudah terjadi.
    syarat: async (tx, sebelum) => {
      const [lamaranId, posisi] = [...sebelum.entries()][0] ?? [];
      if (!lamaranId || !posisi) throw new SessionActionError('Sesi ini tidak punya lamaran.');
      if (posisi.tab !== 'INTERVIEW') throw new SessionActionError(await pesanSudahDiputuskan(tx, lamaranId));
      const sesi = await tx.testSession.findUnique({
        where: { id: args.sessionId },
        select: { interviewAt: true, ...SELECT_TIDAK_HADIR },
      });
      if (!sesi) throw new SessionActionError('Sesi tidak ditemukan.');
      const cek = bolehPindahOffering(
        { tab: posisi.tab, interviewAt: sesi.interviewAt, tidakHadir: tidakHadirSesi(sesi) },
        new Date(),
      );
      if (!cek.boleh) throw new SessionActionError(cek.sebab);
    },
  });
}
