import type { AttemptAsal } from '@/lib/hasil-rujukan';
import { AttemptStatus, HiringDecision, JenisTautan, Prisma as PrismaNS, SessionStatus, StatusScreening, type TestSession } from '@prisma/client';
import { prisma } from './prisma';
import { BAWAAN } from './pengaturan-aturan';
import { ALUR_GABUNG, PESAN_TES_TEKNIS_BELUM, alurGabung, sesiSelesai } from './alur-gabung';
import { buildCandidateLink, issueCandidateToken, rebuildCandidateLink } from './candidate-token';
import { catatPengaturan } from './catatan-pengaturan';
import { isAttemptFinished } from './candidate-session';
import { belumMenyentuhLinkTes, tambahWaktuDitolak } from './attempt-status';
import { uidInterview } from './kalender';
import {
  periksaAlasanBuka,
  periksaBukaKembali,
  periksaAlasanPerpanjang,
  periksaTanggalBuka,
  periksaTenggatBaru,
  periksaTesKhusus,
  rencanaSesuaikanTes,
  samaIsiTes,
  statusSesudahUbahTes,
  urutkanTesKhusus,
  versiTesSesi,
  berlakuTambahTes,
  PESAN_SUDAH_DIPUTUSKAN,
} from './sesi-buka';
import { paketLowongan, tesBisaDikirim } from './posisi';
import { paketTahapLowongan } from './screening-paket';
import { tolakTesMati } from './lowongan';
import { DURASI_SIMULASI_DETIK } from './simulasi-soal';
import { bukaRiwayat, denganRiwayat, type CatatanRiwayat, type Pencatat } from './riwayat-tahap';
import { SELECT_TIDAK_HADIR, tidakHadirSesi } from './hitung-tab';
import { aturJejakKeputusan, bersihkanKeluarSesi, catatKeluarSesi } from './jejak-keluar';
import { TRANSAKSI_RIWAYAT, type KeadaanRiwayat } from './riwayat-aturan';
import type { Prisma } from '@prisma/client';

/**
 * Penulisan satu sesi + riwayat tahap lamaran yang memegangnya (M2a), satu
 * transaksi. Sesi tanpa lamaran (link dari halaman Kandidat, simulasi) tidak
 * punya perjalanan rekrutmen — tidak ada baris yang ditulis untuknya.
 */
function denganRiwayatSesi<T>(
  sessionId: string,
  catatan: { keadaan: KeadaanRiwayat; olehId: string | null } & Omit<CatatanRiwayat, 'keadaan' | 'olehId'>,
  fn: (db: Prisma.TransactionClient, sebelum: Pencatat['sebelum']) => Promise<T>,
): Promise<T> {
  return denganRiwayat({ sessionId }, async (tx, riwayat) => {
    const hasil = await fn(tx, riwayat.sebelum);
    await riwayat.catat({ testSessionId: sessionId, ...catatan });
    return hasil;
  });
}

/**
 * Umur attempt simulasi REKAM VIDEO — definisinya pindah ke `simulasi-soal.ts`
 * (14 September 2026), karena sejak ada dua mode ia juga penanda modenya dan
 * pembacanya harus murni. Diekspor kembali supaya pemanggil lama tidak berubah.
 */
export { DURASI_SIMULASI_DETIK };

export type CreateSessionInput = {
  /** Kode test URUT sesuai urutan pengerjaan, mis. ["DISC", "HOLLAND", "PAPI"]. */
  testCodes: string[];
  invitedEmail?: string;
  /** Berapa hari link berlaku. */
  validForDays?: number;
  createdById?: string;
  /** Override durasi per test (detik), key = kode test. */
  durationOverrides?: Record<string, number>;
  /**
   * Lowongan yang dilamar. Boleh kosong, tapi sesi tanpa lowongan tidak akan
   * pernah muncul di laporan per lowongan — dan tidak ada tanda apa pun di
   * layar yang memberitahukannya.
   */
  positionId?: string | null;

  /**
   * Sesi LATIHAN milik HRD, bukan kandidat sungguhan.
   *
   * Bawaannya `false` supaya seluruh pemanggil lama tidak berubah artinya.
   * Yang mengisinya cuma halaman "Simulasi psikotes".
   */
  simulasi?: boolean;
  /** `'GABUNG'` = alur gabung psikotes + tes teknis (9i). Kosong = sesi lama/simulasi. */
  alur?: string | null;
  /**
   * Hasil psikotes LAMA dipakai (27 November 2026): per kode tes, attempt lamaran lama
   * yang hasilnya dirujuk. Attempt sesi baru untuk kode itu lahir SUDAH SELESAI (status,
   * jam, dan versi tes disalin dari asalnya) dan menunjuk asalnya — tanpa jawaban & skor.
   * Diperiksa pemanggil (`rujukanUntuk()`).
   */
  rujukan?: ReadonlyMap<string, AttemptAsal>;
  /**
   * Simulasi REKAM VIDEO: waktunya tidak berjalan. Hanya berarti kalau
   * `simulasi` juga `true` — kandidat tidak pernah bisa sampai ke sini.
   *
   * Bawaannya `false`: simulasi yang tidak menyebutnya berjalan SAMA PERSIS
   * dengan kandidat, dan itu arah yang aman — yang terburuk HRD kehabisan
   * waktu, bukan meninjau layar yang tidak pernah dilihat siapa pun.
   */
  rekamVideo?: boolean;
};

/**
 * Membuat sesi + attempt sesuai urutan yang diminta, lalu mengembalikan link
 * kandidat. Link (bagian signature-nya) HANYA dikembalikan di sini dan tidak
 * bisa diambil lagi setelahnya — kalau hilang, buat sesi baru.
 */
export async function createTestSession(
  input: CreateSessionInput,
  /** Transaksi pemanggil — penerbitan link dari lamaran mencatat riwayatnya (M2a). */
  q: Prisma.TransactionClient = prisma,
) {
  // Sesi gabung boleh TANPA psikotes (lowongan tes teknis saja, 9i butir 4):
  // tes teknisnya dibuat pemanggil di transaksi yang sama.
  if (input.testCodes.length === 0 && input.alur !== ALUR_GABUNG) throw new Error('Minimal satu test harus dipilih.');

  /**
   * `isActive` biasanya MENGIKAT: test yang dimatikan benar-benar tidak bisa
   * dikirim, termasuk lewat panggilan langsung ke API.
   *
   * Satu pengecualian, dan hanya satu — **sesi simulasi**. Bank soal CONTOH
   * CFIT (`CFIT_CONTOH`) sengaja tidak pernah aktif: ia tidak punya kunci
   * jawaban, jadi kandidat yang menerimanya akan dihitung salah pada setiap
   * soal tanpa satu pun error. Justru karena itu ia harus tetap bisa dipakai
   * dari halaman Simulasi psikotes, yang sesinya tidak pernah dikirim ke siapa
   * pun dan hasilnya tidak pernah dihitung.
   *
   * Pelonggaran ini menempel pada `simulasi`, bukan pada kodenya: yang menjaga
   * bukan daftar kode istimewa melainkan kenyataan bahwa sesi bertanda simulasi
   * hanya lahir di satu tempat, dari HRD yang sudah masuk.
   */
  const definitions = await q.testDefinition.findMany({
    where: {
      // Kode yang dirujuk memakai versi tes ASALNYA, aktif atau tidak.
      code: { in: input.testCodes.filter((c) => !input.rujukan?.has(c)) },
      ...(input.simulasi ? {} : { isActive: true }),
    },
  });

  const byCode = new Map(definitions.map((d) => [d.code, d]));
  const missing = input.testCodes.filter((c) => !byCode.has(c) && !input.rujukan?.has(c));
  if (missing.length > 0) {
    throw new Error(`Tes ini sedang dimatikan atau tidak ada: ${missing.join(', ')}. Nyalakan di Psikotes → Tes, lalu ulangi.`);
  }

  const token = issueCandidateToken();
  // Route membaca Pengaturan → Batas waktu lebih dulu; tanpa angka = bawaan (tanpa kueri — bisa di dalam transaksi).
  const validForDays = input.validForDays ?? BAWAAN.BATAS_WAKTU.linkTes;
  const expiresAt = new Date(Date.now() + validForDays * 24 * 60 * 60 * 1000);

  const session = await q.testSession.create({
    data: {
      tokenId: token.tokenId,
      tokenHash: token.tokenHash,
      tokenVersion: token.tokenVersion,
      invitedEmail: input.invitedEmail?.toLowerCase().trim() ?? null,
      invitedAt: input.invitedEmail ? new Date() : null,
      // Sementara. Dihitung ulang oleh tandaiUndanganTerkirim() begitu suratnya
      // benar-benar sampai — lihat catatan pada TestSession.expiresAt.
      expiresAt,
      validForDays,
      createdById: input.createdById ?? null,
      positionId: input.positionId ?? null,
      simulasi: input.simulasi ?? false,
      // Simulasi tidak pernah alur gabung — tanpa tes teknis (9i Tahap 6).
      alur: input.simulasi ? null : (input.alur ?? null),
      attempts: {
        create: input.testCodes.map((code, i) => {
          const asal = input.rujukan?.get(code);
          if (asal) {
            return {
              testDefinitionId: asal.testDefinitionId,
              sequence: i + 1,
              status: asal.status,
              durationSeconds: asal.durationSeconds,
              startedAt: asal.startedAt,
              deadlineAt: asal.deadlineAt,
              submittedAt: asal.submittedAt,
              autoSubmitted: asal.autoSubmitted,
              hasilDariAttemptId: asal.id,
            };
          }
          const def = byCode.get(code)!;
          return {
            testDefinitionId: def.id,
            sequence: i + 1,
            // Durasi disalin sekarang supaya perubahan di TestDefinition nanti
            // tidak mengubah attempt yang sudah dibuat.
            //
            // Pada simulasi REKAM VIDEO batasnya dibuat sepanjang mungkin: HRD
            // memakai layar itu untuk merekam video instruksi, dan rekaman yang
            // terpotong di tengah karena tesnya menutup sendiri harus diulang
            // dari awal. Batas ini sekaligus PENANDA modenya — lihat
            // simulasiRekamVideo(). Simulasi SAMA PERSIS memakai batas kandidat.
            durationSeconds: input.simulasi && input.rekamVideo
              ? DURASI_SIMULASI_DETIK
              : (input.durationOverrides?.[code] ?? def.durationSeconds),
          };
        }),
      },
    },
  });

  return { session, link: buildCandidateLink(token.publicToken), expiresAt };
}

/**
 * Sesi TANPA TES untuk kandidat yang dipindah langsung dari Lolos CV ke
 * interview (22 September 2026, keputusan HRD).
 *
 * ## Kenapa sesi, bukan kolom baru di lamaran
 *
 * Jadwal interview, hasilnya, penawaran, dan masuk kerja semuanya menempel pada
 * `TestSession` (dan `HiringProgress`). Menyalinnya ke lamaran berarti dua
 * tempat untuk satu jadwal, dan corong yang membaca salah satunya saja. Sesi
 * tanpa attempt memakai seluruh jalur yang sudah ada apa adanya.
 *
 * ## Yang dijaga
 *
 * - **Keputusannya langsung INTERVIEW**, ditulis di sini — bukan lewat
 *   `setHiringDecision()`, yang memang menolak memutuskan sebelum ada tes yang
 *   selesai (dan penolakan itu benar untuk sesi ber-tes).
 * - **Tanda "tanpa tes" DIHITUNG dari attempt yang kosong**, tidak disimpan
 *   sebagai kolom — `tahap.ts` membacanya untuk melewati tahap tes teknis.
 * - **Link kandidatnya tidak dikembalikan.** Tidak ada tes yang bisa dikerjakan
 *   di sana; menampilkannya cuma mengundang orang mengirimkannya.
 */
export async function createSesiTanpaTes(input: {
  invitedEmail: string;
  positionId: string | null;
  createdById: string;
  catatan: string;
  /**
   * Alamat yang akan menerima undangan interview internal (user lowongan).
   *
   * Disimpan SEKARANG walau jadwalnya belum ada — jalur massal memindahkan
   * orang tanpa tanggal, dan saat jadwalnya diisi nanti, layar penjadwalan
   * membaca daftar ini. Tanpa itu HRD harus mengetik ulang alamat user satu
   * per satu di kotak tamu.
   */
  tamu?: string[];
  },
  /** Transaksi pemanggil — interview langsung mencatat riwayatnya (M2a). */
  q: Prisma.TransactionClient = prisma,
) {
  const token = issueCandidateToken();
  const validForDays = 30;
  return q.testSession.create({
    data: {
      tokenId: token.tokenId,
      tokenHash: token.tokenHash,
      tokenVersion: token.tokenVersion,
      invitedEmail: input.invitedEmail.toLowerCase().trim(),
      invitedAt: null,
      expiresAt: new Date(Date.now() + validForDays * 24 * 60 * 60 * 1000),
      validForDays,
      createdById: input.createdById,
      positionId: input.positionId,
      hiringDecision: HiringDecision.INTERVIEW,
      decisionNote: input.catatan,
      decidedById: input.createdById,
      decidedAt: new Date(),
      interviewGuests: input.tamu ?? [],
    },
  });
}

// ============================================================
// KONTROL SESI SETELAH LINK DIBUAT
// ============================================================

/**
 * Setiap fungsi di bawah ini melempar `SessionActionError` kalau aksinya tidak
 * masuk akal untuk keadaan sesi saat itu. Pesannya ditulis untuk dibaca HRD
 * langsung di layar, bukan untuk developer.
 */
export class SessionActionError extends Error {}

type SessionForAction = {
  id: string;
  status: SessionStatus;
  candidateId: string | null;
  expiresAt: Date;
  attempts: { status: AttemptStatus }[];
  /** Alur gabung (9i) — sesi baru COMPLETED kalau tes teknisnya juga dijawab. */
  alur: string | null;
  tesTeknis: { status: StatusScreening }[];
};

/** Tautan tes teknis terbaru sesi gabung → `{ dijawab }` untuk `sesiSelesai()`; null = tidak ada. */
function ringkasTesTeknis(t: readonly { status: StatusScreening }[]): { dijawab: boolean } | null {
  return t[0] ? { dijawab: t[0].status !== StatusScreening.MENUNGGU } : null;
}

/**
 * Tes teknis sesi gabung yang BELUM dijawab dibaca sebagai satu pengerjaan yang
 * belum selesai (9i Tahap 6) — supaya `periksaBukaKembali()` tidak menganggap sesi
 * yang psikotesnya selesai sebagai "seluruh tesnya selesai", dan Perpanjang link
 * tetap bisa untuk tes teknis yang tertinggal.
 */
function pengerjaanGabung<T extends { nama: string; status: AttemptStatus }>(
  pengerjaan: T[],
  sesi: { alur: string | null; tesTeknis: readonly { status: StatusScreening }[] },
): { nama: string; status: AttemptStatus }[] {
  const tt = ringkasTesTeknis(sesi.tesTeknis);
  if (sesi.alur !== ALUR_GABUNG || !tt || tt.dijawab) return pengerjaan;
  return [...pengerjaan, { nama: 'Tes teknis', status: AttemptStatus.NOT_STARTED }];
}

/**
 * Tes mana yang terbuka & tetap tertutup bagi kandidat di link sesinya — aturan
 * yang SAMA dengan Perpanjang link (periksaBukaKembali + pengerjaanGabung).
 * Dipakai jendela "Kirim tes teknis" (keputusan pemilik 24 November 2026): kalau
 * ada psikotes yang belum pernah dimulai, HRD perlu tahu tes itu ikut terbuka.
 * null = sesi tidak ada / tidak ada yang terbuka.
 */
export async function tesTerbukaSesi(
  sessionId: string,
): Promise<{ akanTerbuka: string[]; tetapTertutup: string[] } | null> {
  const s = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      status: true,
      alur: true,
      attempts: { orderBy: { sequence: 'asc' }, select: { status: true, testDefinition: { select: { name: true } } } },
      tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
    },
  });
  if (!s) return null;
  const p = periksaBukaKembali({
    status: s.status,
    pengerjaan: pengerjaanGabung(
      s.attempts.map((a) => ({ nama: a.testDefinition.name, status: a.status })),
      s,
    ),
  });
  return p.bisa ? { akanTerbuka: p.akanTerbuka, tetapTertutup: p.tetapTertutup } : null;
}

/** Satu masa berlaku (9i butir 3): tautan tes teknis yang belum dijawab ikut tanggal sesinya. */
async function samakanMasaTesTeknis(db: Prisma.TransactionClient, sessionId: string, expiresAt: Date) {
  await db.screeningSubmission.updateMany({
    where: { testSessionId: sessionId, jenis: JenisTautan.UJIAN, status: StatusScreening.MENUNGGU },
    data: { expiresAt },
  });
}

async function loadForAction(sessionId: string): Promise<SessionForAction> {
  const session = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      candidateId: true,
      expiresAt: true,
      attempts: { select: { status: true } },
      alur: true,
      tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');
  return session;
}

/**
 * Status yang benar untuk sesi yang dihidupkan kembali — dihitung ulang dari
 * keadaan attempt-nya, bukan dikembalikan ke status sebelum dibatalkan.
 * Status sebelumnya bisa saja sudah basi.
 */
function statusFromAttempts(session: {
  candidateId: string | null;
  attempts: { status: AttemptStatus }[];
  alur: string | null;
  tesTeknis: { dijawab: boolean } | SessionForAction['tesTeknis'] | null;
}): SessionStatus {
  const attempts = session.attempts;
  const tt = Array.isArray(session.tesTeknis) ? ringkasTesTeknis(session.tesTeknis) : session.tesTeknis;
  // Alur gabung: selesai = psikotes DAN tes teknis (`sesiSelesai()`, 9i Tahap 6).
  if (sesiSelesai({ gabung: session.alur === ALUR_GABUNG, attempts, tesTeknis: tt })) {
    return SessionStatus.COMPLETED;
  }
  if (attempts.some((a) => a.status !== AttemptStatus.NOT_STARTED)) {
    return SessionStatus.IN_PROGRESS;
  }
  return session.candidateId ? SessionStatus.PROFILE_COMPLETED : SessionStatus.PENDING;
}

/**
 * Membatalkan sesi. Link langsung berhenti bekerja, tetapi jawaban dan hasil
 * yang sudah ada TIDAK dihapus — sesi yang dibatalkan tetap bisa diaudit dan
 * bisa diaktifkan kembali.
 */
export async function cancelSession(sessionId: string, olehId: string | null = null, alasan?: string | null) {
  const session = await loadForAction(sessionId);
  if (session.status === SessionStatus.CANCELLED) {
    throw new SessionActionError('Sesi ini sudah dibatalkan.');
  }
  if (session.status === SessionStatus.COMPLETED) {
    throw new SessionActionError(
      'Sesi ini sudah selesai dikerjakan. Tidak ada yang bisa dibatalkan. ' +
        'Hasilnya tetap tersimpan.',
    );
  }
  return denganRiwayatSesi(sessionId, { keadaan: 'sesi_dibatalkan', olehId }, async (db, sebelum) => {
    const s = await db.testSession.update({
      where: { id: sessionId },
      data: { status: SessionStatus.CANCELLED },
    });
    // G1: sesi yang dibatalkan terbaca di Tidak lolos — tahapnya dicatat.
    await catatKeluarSesi(db, sebelum, alasan ?? null);
    return s;
  });
}

/** Kebalikan cancelSession. Status dihitung ulang dari keadaan attempt. */
export async function reactivateSession(sessionId: string, olehId: string | null = null) {
  const session = await loadForAction(sessionId);
  if (session.status !== SessionStatus.CANCELLED) {
    throw new SessionActionError('Sesi ini tidak sedang dibatalkan.');
  }
  const expired = session.expiresAt.getTime() <= Date.now();
  return denganRiwayatSesi(sessionId, { keadaan: 'dibuka_lagi', olehId }, async (db, sebelum) => {
    const s = await db.testSession.update({
      where: { id: sessionId },
      data: { status: expired ? SessionStatus.EXPIRED : statusFromAttempts(session) },
    });
    // Tahap keluar dari pembatalan (atau dari "Tidak lolos" sebelum tes) basi
    // begitu sesinya hidup lagi.
    await bersihkanKeluarSesi(db, sebelum);
    return s;
  });
}

/**
 * Memperpanjang masa berlaku link. Dihitung dari batas yang sekarang, atau dari
 * sekarang kalau sudah lewat — supaya "tambah 7 hari" pada link yang sudah mati
 * seminggu lalu benar-benar memberi 7 hari ke depan, bukan langsung mati lagi.
 */
export async function extendSession(sessionId: string, days: number, olehId: string | null = null) {
  const session = await loadForAction(sessionId);
  if (session.status === SessionStatus.CANCELLED) {
    throw new SessionActionError(
      'Sesi ini dibatalkan. Aktifkan kembali dulu sebelum memperpanjang masa berlakunya.',
    );
  }
  if (session.status === SessionStatus.COMPLETED) {
    throw new SessionActionError('Sesi ini sudah selesai. Linknya tidak perlu diperpanjang.');
  }

  const base = Math.max(Date.now(), session.expiresAt.getTime());
  const expiresAt = new Date(base + days * 24 * 60 * 60 * 1000);

  return denganRiwayatSesi(sessionId, { keadaan: 'diperpanjang', olehId, hanyaJikaBerubah: true }, async (db) => {
    await samakanMasaTesTeknis(db, sessionId, expiresAt);
    return db.testSession.update({
      where: { id: sessionId },
      data: {
        expiresAt,
        // Sesi yang tadinya mati karena lewat tanggal perlu dihidupkan lagi,
        // kalau tidak link barunya tetap ditolak resolveCandidateSession().
        status:
          session.status === SessionStatus.EXPIRED ? statusFromAttempts(session) : session.status,
      },
    });
  });
}

/**
 * Keadaan satu sesi untuk jendela Perpanjang link (dulu "Buka kembali") — dibaca saat jendelanya
 * dibuka, bukan ikut dimuat bersama daftar lamaran.
 *
 * Dibaca saat dibuka karena dua sebab. Yang pertama sama dengan tinjauan
 * jawaban: memuat ini untuk 300 lamaran berarti mengirim ratusan keterangan ke
 * browser yang hampir semuanya tidak akan dibuka siapa pun. Yang kedua lebih
 * penting — **isinya bergantung pada jam**. Sesi yang masih hidup saat halaman
 * dimuat bisa sudah mati saat tombolnya ditekan, dan angka yang ikut dimuat di
 * awal akan menampilkan keadaan yang sudah tidak berlaku.
 */
export async function ringkasBukaKembali(sessionId: string) {
  const session = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      expiresAt: true,
      invitedEmail: true,
      candidate: { select: { fullName: true } },
      alur: true,
      tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
      attempts: {
        orderBy: { sequence: 'asc' },
        select: { status: true, testDefinition: { select: { name: true } } },
      },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');

  const pengerjaan = pengerjaanGabung(
    session.attempts.map((a) => ({ nama: a.testDefinition.name, status: a.status })),
    session,
  );

  return {
    nama: session.candidate?.fullName ?? session.invitedEmail,
    expiresAt: session.expiresAt,
    kedaluwarsa: session.expiresAt.getTime() <= Date.now(),
    periksa: periksaBukaKembali({ status: session.status, pengerjaan }),
  };
}

/**
 * Membuka kembali sesi yang kedaluwarsa TANPA menerbitkan link baru.
 *
 * Bedanya dari `extendSession()` ada tiga, dan ketiganya disengaja:
 *
 *  - **Tanggalnya mutlak, bukan "+N hari".** HRD menjanjikan tanggal kepada
 *    orangnya lewat WhatsApp; "tambah 7 hari" menuntut dia menghitung sendiri
 *    dari batas lama yang tidak sedang dilihatnya.
 *  - **Alasan wajib**, dan tercatat di `review_logs` beserta siapa yang
 *    membukanya. Lihat `periksaAlasanBuka()`.
 *  - **Menolak kalau tidak ada yang bisa dibuka.** `extendSession()` dengan
 *    senang hati memajukan masa berlaku sesi yang seluruh tesnya sudah dikirim —
 *    hasilnya link yang hidup lagi tapi tidak membuka apa pun, dan kandidat yang
 *    membukanya menemukan halaman yang mengatakan semuanya sudah selesai.
 *
 * Yang TIDAK dilakukan fungsi ini: menyentuh `test_attempts`. Pengerjaan yang
 * sudah tertutup tetap tertutup, dan itu bukan kelalaian melainkan justru
 * jaminannya — lihat catatan panjang di `sesi-buka.ts`. Menambah waktu satu tes
 * yang sudah tertutup tetap bisa, tapi lewat pintu lain (`grantExtraTime`), yang
 * memang meminta HRD menyebut tes mana.
 */
export async function bukaKembaliSesi(args: {
  sessionId: string;
  /** `YYYY-MM-DD`. Dibaca sebagai akhir hari itu menurut WIB. */
  tanggal: string;
  alasan: string;
  /** Untuk riwayat tahap (M2a). */
  olehId?: string | null;
}) {
  const { sessionId, tanggal, alasan } = args;

  const session = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      candidateId: true,
      expiresAt: true,
      attempts: {
        orderBy: { sequence: 'asc' },
        select: { status: true, testDefinition: { select: { name: true } } },
      },
      alur: true,
      tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');

  const masalahAlasan = periksaAlasanBuka(alasan);
  if (masalahAlasan) throw new SessionActionError(masalahAlasan);

  const periksa = periksaBukaKembali({
    status: session.status,
    pengerjaan: pengerjaanGabung(
      session.attempts.map((a) => ({ nama: a.testDefinition.name, status: a.status })),
      session,
    ),
  });
  if (!periksa.bisa) throw new SessionActionError(periksa.pesan);

  const sekarang = new Date();
  const tanggalnya = periksaTanggalBuka(tanggal, sekarang);
  if (!tanggalnya.ok) throw new SessionActionError(tanggalnya.pesan);

  const tadinyaMati = session.expiresAt.getTime() <= sekarang.getTime();

  const updated = await denganRiwayatSesi(
    sessionId,
    { keadaan: 'diperpanjang', olehId: args.olehId ?? null, hanyaJikaBerubah: true },
    async (db) => {
      await samakanMasaTesTeknis(db, sessionId, tanggalnya.berlakuSampai);
      return db.testSession.update({
        where: { id: sessionId },
        data: {
          expiresAt: tanggalnya.berlakuSampai,
          // Status dihitung ULANG dari keadaan attempt, bukan dikembalikan ke status
          // sebelum mati — status sebelumnya bisa saja sudah basi.
          status:
            session.status === SessionStatus.EXPIRED
              ? statusFromAttempts({
                  candidateId: session.candidateId,
                  attempts: session.attempts.map((a) => ({ status: a.status })),
                  alur: session.alur,
                  tesTeknis: ringkasTesTeknis(session.tesTeknis),
                })
              : session.status,
        },
      });
    },
  );

  return {
    session: updated,
    tadinyaMati,
    akanTerbuka: periksa.akanTerbuka,
    tetapTertutup: periksa.tetapTertutup,
  };
}

/**
 * Perpanjang link sesi tes (keputusan HRD 30 Oktober 2026, 9h butir 1) —
 * menggantikan "Buka kembali" di Progress rekrutmen.
 *
 * Aturan buka yang sama dengan `bukaKembaliSesi()` (dibatalkan, tanpa tes, atau
 * semua tes selesai = ditolak; `test_attempts` tidak disentuh), tetapi tenggat
 * berupa tanggal + jam WIB, alasan opsional, dan link yang masih aktif juga
 * boleh. Link TIDAK berganti: yang dikembalikan link yang sama, disusun ulang
 * dari tokenId — dan karena ia tampil di layar, pembukaannya ikut tercatat
 * (`catatan_pengaturan` jenis PERPANJANG_LINK, satu transaksi dengan
 * perubahannya; route juga menulis `review_logs`).
 *
 * Alur gabung 9i (Tahap 6) menambah tautan tes teknis yang terkait di transaksi
 * yang sama, supaya keduanya selalu satu masa berlaku.
 */
export async function perpanjangSesi(args: {
  sessionId: string;
  /** `YYYY-MM-DD` + `HH:mm`, WIB. */
  tanggal: string;
  jam: string;
  alasan?: string | null;
  olehId: string;
}) {
  const masalahAlasan = periksaAlasanPerpanjang(args.alasan);
  if (masalahAlasan) throw new SessionActionError(masalahAlasan);
  const sekarang = new Date();
  const tenggat = periksaTenggatBaru(args.tanggal, args.jam, sekarang);
  if (!tenggat.ok) throw new SessionActionError(tenggat.pesan);

  const session = await prisma.testSession.findUnique({
    where: { id: args.sessionId },
    select: {
      id: true,
      status: true,
      candidateId: true,
      expiresAt: true,
      tokenId: true,
      simulasi: true,
      attempts: { orderBy: { sequence: 'asc' }, select: { status: true, testDefinition: { select: { name: true } } } },
      alur: true,
      tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');
  if (session.simulasi) throw new SessionActionError('Sesi simulasi tidak diperpanjang dari sini.');

  const periksa = periksaBukaKembali({
    status: session.status,
    pengerjaan: pengerjaanGabung(
      session.attempts.map((a) => ({ nama: a.testDefinition.name, status: a.status })),
      session,
    ),
  });
  if (!periksa.bisa) throw new SessionActionError(periksa.pesan);

  const updated = await denganRiwayatSesi(
    args.sessionId,
    { keadaan: 'diperpanjang', olehId: args.olehId, hanyaJikaBerubah: true },
    async (db) => {
      // Bersyarat tenggat LAMA: dua HRD yang memperpanjang bersamaan — yang kedua
      // ditolak, bukan menimpa tenggat yang barusan disimpan tanpa terlihat.
      const tertulis = await db.testSession.updateMany({
        where: { id: args.sessionId, expiresAt: session.expiresAt },
        data: {
          expiresAt: tenggat.berlakuSampai,
          status:
            session.status === SessionStatus.EXPIRED
              ? statusFromAttempts({
                  candidateId: session.candidateId,
                  attempts: session.attempts.map((a) => ({ status: a.status })),
                  alur: session.alur,
                  tesTeknis: ringkasTesTeknis(session.tesTeknis),
                })
              : session.status,
        },
      });
      if (tertulis.count === 0) {
        throw new SessionActionError('Tenggat link ini baru saja diubah orang lain. Muat ulang lalu coba lagi.');
      }
      // Satu masa berlaku (9i butir 3): tes teknis sesi gabung ikut diperpanjang.
      await samakanMasaTesTeknis(db, args.sessionId, tenggat.berlakuSampai);
      await catatPengaturan(db, {
        jenis: 'PERPANJANG_LINK',
        sasaran: `sesi:${args.sessionId}`,
        sebelum: { tenggat: session.expiresAt.toISOString() },
        sesudah: {
          tenggat: tenggat.berlakuSampai.toISOString(),
          alasan: args.alasan?.trim() || null,
          linkDitampilkan: true,
        },
        olehId: args.olehId,
      });
      return db.testSession.findUniqueOrThrow({ where: { id: args.sessionId } });
    },
  );

  return {
    session: updated,
    tenggatLama: session.expiresAt,
    tadinyaMati: session.expiresAt.getTime() <= sekarang.getTime(),
    akanTerbuka: periksa.akanTerbuka,
    tetapTertutup: periksa.tetapTertutup,
    link: rebuildCandidateLink(session.tokenId),
  };
}

/**
 * Menerbitkan token baru untuk sesi yang sama. Dipakai saat link telanjur
 * hilang atau salah kirim.
 *
 * Link LAMA langsung mati begitu fungsi ini jalan — tokenId-nya tidak ada lagi
 * di database, jadi bukan sekadar tidak dianjurkan, memang tidak bisa dipakai.
 * Progres kandidat tidak hilang: yang diganti hanya pintu masuknya.
 *
 * Sejak 22 Oktober 2026 (temuan audit 2 / N1) ia juga mengisi `linkBaruSejak`
 * di perintah tulis yang SAMA, persis Ganti link: link lama mati, yang
 * baru belum sampai ke siapa pun, jadi lencana merah "link baru belum dikirim"
 * menyala sampai email terkirim / WhatsApp dibuka (`tandaiLinkBaruSampai`).
 * Sebelumnya barisnya terbaca "menunggu kandidat" sementara kandidatnya
 * memegang link mati. Penulisannya bersyarat `tokenId` lama — dua HRD yang
 * menekan bersamaan: yang kedua ditolak, bukan mematikan link yang barusan
 * terbit.
 */
export async function reissueSessionLink(sessionId: string, olehId: string | null = null) {
  const session = await loadForAction(sessionId);
  if (session.status === SessionStatus.CANCELLED) {
    throw new SessionActionError(
      'Sesi ini dibatalkan. Aktifkan kembali dulu sebelum membuat link baru.',
    );
  }
  if (session.status === SessionStatus.COMPLETED) {
    throw new SessionActionError('Sesi ini sudah selesai. Link baru tidak bisa dipakai lagi.');
  }

  const lama = await prisma.testSession.findUniqueOrThrow({ where: { id: sessionId }, select: { tokenId: true } });
  const token = issueCandidateToken();
  // Riwayat tahap (M2a): link diganti = baris Menunggu kandidat → Link baru
  // belum dikirim, satu transaksi dengan penggantian tokennya.
  await denganRiwayatSesi(sessionId, { keadaan: 'link_diganti', olehId }, async (db) => {
    const kunci = await db.testSession.updateMany({
      where: { id: sessionId, tokenId: lama.tokenId },
      data: {
        tokenId: token.tokenId,
        tokenHash: token.tokenHash,
        tokenVersion: token.tokenVersion,
        linkBaruSejak: new Date(),
      },
  });
    if (kunci.count === 0) {
      throw new SessionActionError('Link kandidat ini baru saja diganti orang lain. Muat ulang halaman lalu periksa lagi.');
    }
  });
  const updated = await prisma.testSession.findUniqueOrThrow({ where: { id: sessionId } });

  return {
    session: updated,
    link: buildCandidateLink(token.publicToken),
    expiresAt: updated.expiresAt,
    /// Link yang kedaluwarsa tidak bisa dibuka walau tokennya baru.
    expired: updated.expiresAt.getTime() <= Date.now(),
  };
}

/**
 * Menambah waktu pengerjaan satu test. Tiga keadaan, tiga perlakuan:
 *
 *  - Belum dimulai  -> durasi yang ditambah, bukan deadline (timer baru mulai
 *                      saat kandidat menekan "Mulai").
 *  - Sedang berjalan-> deadline digeser maju dari deadline yang sekarang.
 *  - Sudah tertutup -> attempt dibuka kembali, deadline dihitung dari sekarang.
 *
 * Jawaban yang sudah tersimpan tidak pernah dihapus. Hasil yang terlanjur
 * dihitung dibiarkan apa adanya dan akan dihitung ulang otomatis begitu
 * kandidat submit lagi.
 */
export async function grantExtraTime(attemptId: string, minutes: number, olehId: string | null = null) {
  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      testSession: { select: { id: true, status: true, expiresAt: true } },
      testDefinition: { select: { scoringMethod: true } },
    },
  });
  if (!attempt) throw new SessionActionError('Tes tidak ditemukan di sesi ini. Muat ulang halaman.');

  // BUG-010: tes berwaktu baku per bagian tidak bisa ditambah waktunya.
  const ditolak = tambahWaktuDitolak(attempt.testDefinition.scoringMethod);
  if (ditolak) throw new SessionActionError(ditolak);

  const session = attempt.testSession;
  if (session.status === SessionStatus.CANCELLED) {
    throw new SessionActionError(
      'Sesi ini dibatalkan. Aktifkan kembali dulu sebelum menambah waktu.',
    );
  }
  if (session.expiresAt.getTime() <= Date.now()) {
    throw new SessionActionError(
      'Masa berlaku link sudah habis, jadi kandidat tetap tidak bisa masuk. ' +
        'Perpanjang link dulu lewat “Perpanjang link” di Progress rekrutmen.',
    );
  }

  const ms = minutes * 60 * 1000;

  if (attempt.status === AttemptStatus.NOT_STARTED) {
    const updated = await prisma.testAttempt.update({
      where: { id: attemptId },
      data: { durationSeconds: attempt.durationSeconds + minutes * 60 },
    });
    return { attempt: updated, mode: 'DURATION' as const };
  }

  const wasClosed = isAttemptFinished(attempt.status);
  const now = Date.now();
  const stillRunning = !wasClosed && attempt.deadlineAt && attempt.deadlineAt.getTime() > now;
  const deadlineAt = new Date((stillRunning ? attempt.deadlineAt!.getTime() : now) + ms);

  const buka = () => prisma.$transaction(async (tx) => {
    // Riwayat tahap (M2a): membuka kembali tes yang sudah selesai memindahkan
    // baris dari Perlu ditinjau ke Menunggu kandidat.
    const riwayat = wasClosed ? await bukaRiwayat(tx, { sessionId: session.id }) : null;
    const a = await tx.testAttempt.update({
      where: { id: attemptId },
      data: {
        deadlineAt,
        status: AttemptStatus.IN_PROGRESS,
        // Attempt yang dibuka kembali bukan lagi hasil auto-submit.
        submittedAt: wasClosed ? null : undefined,
        autoSubmitted: wasClosed ? false : undefined,
      },
    });
    if (wasClosed) {
      // Sesi mungkin sudah ditandai selesai oleh closeAttempt().
      await tx.testSession.update({
        where: { id: session.id },
        data: { status: SessionStatus.IN_PROGRESS, completedAt: null },
      });
    }
    await riwayat?.catat({ keadaan: 'tes_dibuka_lagi', olehId, testSessionId: session.id });
    return a;
  }, TRANSAKSI_RIWAYAT);

  let updated: Awaited<ReturnType<typeof buka>>;
  try {
    updated = await buka();
  } catch (e) {
    // Indeks `test_attempts_satu_berjalan_per_sesi` (BUG-004, 28 Oktober
    // 2026): membuka kembali tes ini selagi tes LAIN di sesi yang sama
    // berjalan berarti dua jam berjalan sekaligus — ditolak, bukan galat 500.
    if (e instanceof PrismaNS.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new SessionActionError(
        'Ada test lain di sesi ini yang sedang dikerjakan kandidat. Tunggu test itu selesai, lalu tambah waktu lagi.',
      );
    }
    throw e;
  }

  return { attempt: updated, mode: wasClosed ? ('REOPENED' as const) : ('DEADLINE' as const) };
}

/**
 * Mencatat keputusan rekrutmen setelah hasil test dibaca.
 *
 * Terpisah dari review hasil (`ResultStatus`) dengan sengaja: yang itu menjawab
 * "apakah perhitungannya benar", yang ini menjawab "apakah orangnya
 * dilanjutkan". Satu hasil bisa sudah dikonfirmasi benar tetapi orangnya tetap
 * tidak diteruskan — dan sebaliknya, keputusan bisa diambil atas hasil yang
 * masih ditandai untuk SPV.
 *
 * Alasan wajib diisi untuk keputusan menolak. Bukan formalitas: tanpa itu,
 * pertanyaan "kenapa saya tidak lanjut" beberapa bulan kemudian tidak ada yang
 * bisa menjawab, dan pola penolakan tidak bisa ditinjau.
 */
export async function setHiringDecision(
  args: {
    sessionId: string;
    decision: HiringDecision | null;
    note?: string;
    olehId: string;
  },
  /**
   * Transaksi pemanggil (M2a). Diberikan = pemanggil yang mencatat riwayatnya
   * (jalur Tidak lolos, yang ikut menulis tahap keluar). Tidak diberikan =
   * transaksi sendiri + riwayat `diputuskan`.
   */
  db?: Prisma.TransactionClient,
): Promise<TestSession> {
  if (!db) {
    const keadaan: KeadaanRiwayat =
      args.decision === HiringDecision.REJECTED
        ? 'tidak_lolos'
        : args.decision === HiringDecision.RESERVE
          ? 'cadangan'
          : 'diputuskan';
    return denganRiwayatSesi(args.sessionId, { keadaan, olehId: args.olehId }, async (tx, sebelum) => {
      const s = await setHiringDecision(args, tx);
      await aturJejakKeputusan(tx, sebelum, args.decision, args.note ?? null);
      return s;
    });
  }
  const q = db;
  const { sessionId, decision, note, olehId } = args;

  const session = await q.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      status: true,
      positionId: true,
      expiresAt: true,
      attempts: { select: { status: true } },
      alur: true,
      tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');

  // Mencabut keputusan selalu boleh — HRD bisa salah tekan.
  if (decision === null) {
    // Alur gabung (9i butir 22): "Pindahkan" meloloskan tes teknis sekaligus, jadi
    // mencabutnya ikut mengosongkan keputusan tes teknis — keduanya diputuskan ulang.
    if (session.alur === ALUR_GABUNG) {
      await q.screeningSubmission.updateMany({
        where: { testSessionId: sessionId, jenis: JenisTautan.UJIAN, hasilTinjauan: 'LANJUT' },
        data: { hasilTinjauan: null, reviewedAt: null, reviewedById: null },
      });
    }
    return q.testSession.update({
      where: { id: sessionId },
      data: { hiringDecision: null, decisionNote: null, decidedById: olehId, decidedAt: new Date() },
    });
  }

  const gabung = session.alur === ALUR_GABUNG;
  const tt = ringkasTesTeknis(session.tesTeknis);
  const kedaluwarsa = session.status === SessionStatus.EXPIRED || session.expiresAt.getTime() <= Date.now();
  // Alur gabung (9i butir 2 & 17), dijaga di SERVER juga: "Pindahkan ke Interview"
  // hanya kalau psikotes DAN tes teknis selesai.
  if (gabung && decision === HiringDecision.INTERVIEW) {
    const psikotesBeres = session.attempts.every((a) => isAttemptFinished(a.status));
    if (!psikotesBeres || (tt !== null && !tt.dijawab)) {
      throw new SessionActionError(
        !psikotesBeres ? 'Sedang mengerjakan psikotes. Tunggu selesai.' : PESAN_TES_TEKNIS_BELUM,
      );
    }
  }
  // Hasil yang bisa dibaca: tes yang selesai, tes teknis yang dijawab (sesi gabung
  // tes teknis saja), ATAU sesi gabung yang kedaluwarsa (Cadangkan / Tidak lolos
  // boleh walau belum ada tes yang selesai, 9i butir 2).
  const adaYangSelesai =
    session.attempts.some((a) => isAttemptFinished(a.status)) ||
    (gabung && tt?.dijawab === true) ||
    (gabung && kedaluwarsa && decision !== HiringDecision.INTERVIEW);
  if (!adaYangSelesai) {
    throw new SessionActionError(
      'Kandidat ini belum menyelesaikan satu tes pun. Keputusan baru bisa diambil setelah ada hasilnya.',
    );
  }

  const alasan = (note ?? '').trim();
  if (decision === HiringDecision.REJECTED && alasan === '') {
    throw new SessionActionError('Alasan wajib diisi untuk keputusan tidak lolos.');
  }

  // H7c (temuan P10): "lanjut interview" menyalin apakah lowongannya memakai
  // tes teknis SAAT INI. Lowongan yang menambah tes teknis sesudahnya tidak
  // menarik orang ini mundur dari Interview — `tahap.ts` membaca salinannya.
  // Keputusan lain mengosongkannya: ia hanya berarti untuk "lanjut interview".
  const ujianSaatLolos =
    decision === HiringDecision.INTERVIEW
      ? ((await paketTahapLowongan(session.positionId, q))?.ujian ?? null)
      : null;

  // BUG-005 (audit 28 Oktober 2026): keputusan yang SAMA dengan yang sudah
  // tercatat ditolak, bersyarat di perintah tulisnya sendiri — UPDATE yang
  // serentak menunggu kunci baris lalu menilai ulang syaratnya. Dulu "Tidak
  // lolos" yang ditekan dua kali tercatat dua kali dan mengirim surat
  // penolakan kedua ke orang yang sama.
  const tertulis = await q.testSession.updateMany({
    where: { id: sessionId, OR: [{ hiringDecision: null }, { hiringDecision: { not: decision } }] },
    data: {
      hiringDecision: decision,
      decisionNote: alasan || null,
      decidedById: olehId,
      decidedAt: new Date(),
      ujianSaatLolos,
    },
  });
  if (tertulis.count === 0) {
    throw new SessionActionError('Keputusan ini sudah tercatat. Muat ulang halaman untuk melihat keadaan terbarunya.');
  }
  // "Pindahkan ke Interview" sekaligus meloloskan tes teknis (9i Tahap 7): satu
  // keputusan atas keduanya, di transaksi yang sama — tautan tes teknis sesi gabung
  // yang sudah dijawab dicatat LANJUT atas nama yang memutuskan.
  if (gabung && decision === HiringDecision.INTERVIEW) {
    await q.screeningSubmission.updateMany({
      where: { testSessionId: sessionId, jenis: JenisTautan.UJIAN, status: { not: StatusScreening.MENUNGGU } },
      data: { hasilTinjauan: 'LANJUT', reviewedAt: new Date(), reviewedById: olehId },
    });
  }
  return q.testSession.findUniqueOrThrow({ where: { id: sessionId } });
}

/**
 * Tidak lolos SEBELUM psikotes dikerjakan (22 September 2026, permintaan HRD).
 *
 * Untuk kandidat yang gugur karena hal di luar aplikasi selagi linknya masih
 * di tangannya. `setHiringDecision()` sengaja menolak keadaan ini — keputusan
 * atas hasil tes diambil setelah hasilnya ada — jadi jalurnya dipisah, bukan
 * aturannya yang dilonggarkan: "lanjut interview" dan "cadangan" tanpa satu
 * pun hasil tetap tidak mungkin.
 *
 * **Hanya yang BELUM MENYENTUH linknya** (`belumMenyentuhLinkTes`), keputusan
 * HRD. Begitu kandidat mengisi formulir data diri, HRD menunggu sampai tesnya
 * selesai lalu memutuskan lewat "Tinjau hasil" — orang yang sudah mulai
 * mengerjakan tidak dihentikan di tengah jalan.
 *
 * **Satu pengecualian (2 November 2026, permintaan HRD): sesi yang sudah
 * KEDALUWARSA tanpa satu pun tes selesai** — termasuk yang formulirnya sudah
 * diisi atau tesnya sempat dimulai. Linknya sudah mati, jadi tidak ada yang
 * dihentikan; tanpa ini satu-satunya pintu adalah Perpanjang link. Yang punya
 * tes selesai tetap diputuskan atas hasilnya (`setHiringDecision`).
 *
 * Sesinya DIBATALKAN sekalian. Kalau tidak, kandidat yang sudah menerima surat
 * penolakan masih bisa membuka linknya dan mengerjakan tes yang tidak akan
 * dibaca siapa pun.
 */
export async function tolakSebelumTes(
  args: { sessionId: string; note: string; olehId: string },
  /** Transaksi pemanggil — jalur Tidak lolos yang mencatat riwayatnya (M2a). */
  db: Prisma.TransactionClient = prisma,
) {
  const q = db;
  const session = await q.testSession.findUnique({
    where: { id: args.sessionId },
    select: {
      id: true,
      status: true,
      hiringDecision: true,
      candidateId: true,
      expiresAt: true,
      attempts: { select: { status: true } },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');
  if (session.hiringDecision) {
    throw new SessionActionError('Kandidat ini sudah punya keputusan hasil test.');
  }
  if (session.status === SessionStatus.CANCELLED) {
    throw new SessionActionError('Sesi ini sudah dibatalkan.');
  }
  const kedaluwarsaTanpaHasil =
    (session.status === SessionStatus.EXPIRED || session.expiresAt.getTime() <= Date.now()) &&
    !session.attempts.some((a) => isAttemptFinished(a.status));
  if (
    !kedaluwarsaTanpaHasil &&
    !belumMenyentuhLinkTes({ sudahIsiFormulir: session.candidateId !== null, attempts: session.attempts })
  ) {
    throw new SessionActionError(
      'Kandidat ini sudah mengisi formulir data diri atau mulai mengerjakan tes. Tunggu sampai ' +
        'tesnya selesai, lalu putuskan lewat "Tinjau hasil".',
    );
  }
  const alasan = args.note.trim();
  if (alasan.length < 3) throw new SessionActionError('Alasan wajib diisi.');

  return q.testSession.update({
    where: { id: session.id },
    data: {
      hiringDecision: HiringDecision.REJECTED,
      decisionNote: alasan,
      decidedById: args.olehId,
      decidedAt: new Date(),
      status: SessionStatus.CANCELLED,
    },
  });
}

/**
 * Menandai bahwa undangan test benar-benar sampai ke kandidat, lalu menghitung
 * ulang masa berlakunya dari saat itu.
 *
 * Dipanggil setelah pengiriman BERHASIL. Kalau surat gagal, fungsi ini tidak
 * dijalankan dan sesi tetap memakai batas sementara dari waktu pembuatan — itu
 * disengaja: link yang tidak pernah sampai ke siapa pun tidak boleh berlaku
 * selamanya hanya karena jamnya belum mulai berjalan.
 *
 * Idempoten dan hanya berlaku sekali. Kiriman kedua atas sesi yang sama tidak
 * menggeser apa pun; kalau ia ikut menggeser, tombol "kirim ulang" berubah
 * menjadi perpanjangan tanpa batas yang tidak terlihat di layar mana pun.
 * Memperpanjang dengan sengaja tetap bisa lewat extendSession().
 */
export async function tandaiUndanganTerkirim(sessionId: string) {
  const sekarang = new Date();

  const hasil = await prisma.testSession.updateMany({
    where: { id: sessionId, linkSentAt: null },
    data: { linkSentAt: sekarang },
  });
  if (hasil.count === 0) return null;

  const session = await prisma.testSession.findUniqueOrThrow({
    where: { id: sessionId },
    select: { validForDays: true },
  });

  const expiresAt = new Date(sekarang.getTime() + session.validForDays * 24 * 60 * 60 * 1000);
  await prisma.$transaction(async (tx) => {
    await tx.testSession.update({ where: { id: sessionId }, data: { expiresAt } });
    // Satu masa berlaku (9i butir 3): tes teknis sesi gabung ikut tanggal ini.
    await samakanMasaTesTeknis(tx, sessionId, expiresAt);
  });

  return expiresAt;
}

export type JadwalInterview = {
  mulai: Date;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  catatan: string | null;
  tamu: string[];
  /**
   * Online/Offline (9j). Tidak disebut = jangan disentuh (panel lama); null =
   * tidak tercatat — tidak pernah ditebak (jawaban benturan 4).
   */
  jenis?: 'ONLINE' | 'OFFLINE' | null;
};

/**
 * Menyimpan jadwal interview.
 *
 * Hanya boleh untuk sesi yang keputusannya INTERVIEW. Menjadwalkan kandidat yang
 * belum diputuskan — atau yang justru sudah ditolak — berarti mengirim undangan
 * yang tidak pernah dimaksudkan siapa pun.
 *
 * Nomor revisi dinaikkan setiap kali disimpan, sedangkan penanda acaranya
 * dipertahankan. Itulah yang membuat kalender kandidat MENIMPA jadwal lama alih-
 * alih menambah acara kedua di jam yang berbeda.
 */
export async function setJadwalInterview(
  args: {
    sessionId: string;
    jadwal: JadwalInterview;
    olehId: string;
    /**
     * Jadwalkan ulang (9j Tahap 6): alasan OPSIONAL, dicatat di
     * `jadwal_interview_riwayat` bersama jadwal lamanya — tidak dikirim ke
     * kandidat.
     */
    alasanUlang?: string | null;
    /**
     * Jam lampau boleh (review HRD 1 Desember 2026, #2) — HANYA diberikan route
     * sesudah `periksaJamInterview()` lolos dengan kabar "di luar aplikasi".
     */
    bolehLampau?: boolean;
  },
  /**
   * Transaksi pemanggil (M2a) — dipakai jalur interview langsung yang mencatat
   * riwayatnya sendiri. Tidak diberikan = transaksi sendiri + riwayat
   * `dijadwalkan` dengan `jadwal_pada` = jam interview.
   */
  db?: Prisma.TransactionClient,
): Promise<TestSession> {
  if (!db) {
    return denganRiwayatSesi(
      args.sessionId,
      { keadaan: 'dijadwalkan', olehId: args.olehId, jadwalPada: args.jadwal.mulai },
      (tx) => setJadwalInterview(args, tx),
    );
  }
  const q = db;
  const { sessionId, jadwal } = args;

  const session = await q.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      hiringDecision: true,
      interviewUid: true,
      interviewRevision: true,
      // Jadwal lama — disimpan ke riwayat sebelum ditimpa (9j Tahap 6).
      interviewAt: true,
      interviewMinutes: true,
      interviewJenis: true,
      interviewLocation: true,
      interviewGuests: true,
      ...SELECT_TIDAK_HADIR,
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');

  if (session.hiringDecision !== HiringDecision.INTERVIEW) {
    throw new SessionActionError(
      'Jadwal interview hanya bisa diatur untuk kandidat yang keputusannya "Lanjut ke interview".',
    );
  }

  if (jadwal.menit < 15 || jadwal.menit > 480) {
    throw new SessionActionError('Perkiraan durasi interview antara 15 dan 480 menit.');
  }

  // Jadwal di masa lalu ditolak: undangannya akan sampai ke kalender kandidat
  // sebagai acara yang sudah lewat, dan tidak ada yang melihatnya.
  // Kecuali interview yang sudah terjadi dicatat lewat "Sudah dikabari di luar
  // aplikasi" (`bolehLampau`, review HRD #2) — di situ tidak ada undangan ke kandidat.
  if (!args.bolehLampau && jadwal.mulai.getTime() <= Date.now()) {
    throw new SessionActionError('Waktu interview harus setelah saat ini.');
  }

  const pertamaKali = session.interviewUid === null;

  /**
   * JADWALKAN ULANG (9j Tahap 6) — di transaksi yang SAMA dengan jadwal baru:
   * jadwal lama (beserta tanda tidak hadirnya) masuk `jadwal_interview_riwayat`,
   * lalu tanda tidak hadir dihapus (`tidakHadirDihapusPada` = sekarang, jadi
   * pilihan "Kandidat tidak hadir" penilai atas jadwal lama ikut gugur).
   * Penilaian jadwal pertama DIBIARKAN (jawaban benturan 14).
   */
  const adaJadwalLama = session.interviewAt !== null;
  if (adaJadwalLama) {
    await q.jadwalInterviewRiwayat.create({
      data: {
        testSessionId: sessionId,
        mulai: session.interviewAt!,
        menit: session.interviewMinutes,
        jenis: session.interviewJenis,
        lokasi: session.interviewLocation,
        tamu: session.interviewGuests,
        tidakHadir: tidakHadirSesi(session),
        alasan: args.alasanUlang?.trim() || null,
        olehId: args.olehId,
      },
    });
  }

  return q.testSession.update({
    where: { id: sessionId },
    data: {
      ...(jadwal.jenis !== undefined ? { interviewJenis: jadwal.jenis } : {}),
      // Undangan untuk jadwal lama tidak berlaku lagi: salurannya dicatat ulang
      // saat undangan jadwal ini dikirim / dibuka / dikabari (B4).
      undanganSaluran: null,
      undanganPada: null,
      ...(adaJadwalLama
        ? { tidakHadirPada: null, tidakHadirOlehId: null, tidakHadirDihapusPada: new Date() }
        : {}),
      interviewAt: jadwal.mulai,
      interviewMinutes: jadwal.menit,
      interviewLocation: jadwal.lokasi,
      interviewHost: jadwal.pewawancara,
      interviewNote: jadwal.catatan,
      interviewGuests: jadwal.tamu,
      // Penanda acara dibuat sekali saja dan tidak pernah berganti sesudahnya.
      interviewUid: session.interviewUid ?? uidInterview(sessionId, 'infarm.co.id'),
      interviewRevision: pertamaKali ? 0 : session.interviewRevision + 1,
    },
  });
}

/**
 * Menyesuaikan tes pada sesi yang sudah ada dengan paket lowongannya
 * (7 September 2026; diubah 21 Oktober 2026).
 *
 * ## Kenapa perlu
 *
 * Paket tes dibekukan sebagai `test_attempts` saat link dibuat — dan itu memang
 * benar: kandidat yang sudah mulai mengerjakan tidak boleh tiba-tiba menemukan
 * daftar tes yang berbeda. Tapi ada keadaan yang tidak terlayani: HRD memetakan
 * lowongan yang KELIRU (atau paket lowongannya diubah) sesudah linknya terbit.
 *
 * Terjadi sungguhan: satu kandidat dipetakan ke Data Analyst Internship
 * (PAPI, DISC, BELBIN), lowongannya dibetulkan jadi Freelance Telemarketing
 * (yang juga memuat CFIT & Kraepelin), dan undangan yang dikirim ulang tetap
 * menyebut tiga tes yang lama.
 *
 * ## Yang dijaga
 *
 * **LINK TETAP SAMA** (keputusan HRD 12 November 2026 — membatalkan "link baru
 * diterbitkan" dari 21 Oktober 2026, sesuai catatan HRD hari itu: link baru
 * terlalu berat untuk kasus umum). Daftar tes dibaca dari database setiap kali
 * halaman kandidat dibuka, jadi kandidat cukup memuat ulang linknya. Yang harus
 * SAMPAI ke orangnya tetap kabarnya: jendelanya menawarkan "Kirim ulang
 * undangan" (link yang sama). Tesnya boleh DISUSUN KHUSUS, bukan hanya
 * disamakan dengan paket lowongan; sesinya lalu bertanda `tesKhususPada`.
 * Hanya untuk kandidat yang BELUM MULAI satu tes pun, khusus admin (9i C7).
 *
 * **Tes yang SUDAH DISENTUH tidak pernah dibuang.** Kalau paket barunya tidak
 * memuat tes yang sudah dikerjakan, fungsi ini MENOLAK seluruhnya — aturannya
 * `rencanaSesuaikanTes()` di `sesi-buka.ts`, murni, diuji `cek:sesi`.
 *
 * **Dua HRD**: sidik link (`sidikLink()`) yang dibaca jendela pratinjau dikirim
 * balik; kalau linknya sudah diganti orang lain sejak itu, ditolak sebelum apa pun
 * ditulis. Bukan `tokenVersion` — kolom itu versi FORMAT token, bukan penghitung.
 */
/**
 * Sidik pendek link yang sedang berlaku — dua belas huruf awal SHA-256 tanda
 * tangannya. Cukup untuk tahu "linknya sudah diganti sejak jendela dibuka",
 * dan tidak cukup untuk menyusun link apa pun (tanda tangannya butuh kunci env).
 */
export function sidikLink(tokenHash: string): string {
  return tokenHash.slice(0, 12);
}

/**
 * Link BERLAKU sudah sampai ke kandidat — lencana "link baru belum dikirim"
 * dilepas (H7c). Dipanggil hanya oleh pengiriman yang sungguh terjadi: email
 * terkirim, atau WhatsApp dibuka di antrean. `sidik` (butir WhatsApp) harus
 * sama dengan link yang berlaku SEKARANG — pesan berisi link yang sudah mati
 * tidak melepas apa pun.
 *
 * TIDAK PERNAH MELEMPAR: pengirimannya sudah terjadi, dan lencana yang
 * tertinggal lebih ringan daripada tindakan HRD yang gagal.
 */
export async function tandaiLinkBaruSampai(sessionId: string, sidik?: string | null): Promise<void> {
  try {
    if (sidik !== undefined) {
      const s = await prisma.testSession.findUnique({ where: { id: sessionId }, select: { tokenHash: true } });
      if (!s || !sidik || sidik !== sidikLink(s.tokenHash)) return;
    }
    // Riwayat tahap (M2a): link baru sampai = Link baru belum dikirim →
    // Menunggu kandidat. Suratnya SUDAH berangkat saat fungsi ini dipanggil,
    // jadi kegagalan riwayat tidak menggagalkan permintaannya — tandanya ikut
    // batal (satu transaksi), dan cek:konsistensi menyebut barisnya.
    await denganRiwayatSesi(sessionId, { keadaan: 'link_terkirim', olehId: null, hanyaJikaBerubah: true }, (db) =>
      db.testSession.updateMany({
        where: { id: sessionId, linkBaruSejak: { not: null } },
        data: { linkBaruSejak: null },
      }),
    );
  } catch (error) {
    console.warn('[sessions] gagal melepas tanda link baru:', error);
  }
}

/**
 * Membaca bahan "Ubah tes" satu sesi. `kodeTarget` null = samakan dengan paket
 * lowongan; berisi = susunan khusus (urutannya dirapikan di sini). Pemeriksaan
 * keadaan sesi di sini untuk pratinjau; yang MENJAGA ada di dalam transaksi
 * pelaksananya.
 */
export async function bacaSesuaikanTes(sessionId: string, kodeTarget: string[] | null = null) {
  const session = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      status: true,
      expiresAt: true,
      candidateId: true,
      tokenId: true,
      tokenHash: true,
      positionId: true,
      tesKhususPada: true,
      hiringDecision: true,
      position: { select: { name: true } },
      attempts: {
        orderBy: { sequence: 'asc' },
        select: {
          id: true,
          status: true,
          testDefinition: { select: { id: true, code: true, name: true } },
        },
      },
    },
  });
  if (!session) throw new SessionActionError('Sesi tidak ditemukan.');
  periksaSesiBisaDiubah(session);
  if (!session.positionId) {
    throw new SessionActionError(
      'Sesi ini belum terhubung ke lowongan mana pun, jadi paket tesnya belum bisa ditentukan. Tetapkan lowongannya dulu lewat Detail kandidat → Edit pada lamarannya.',
    );
  }

  const [paket, bisa] = await Promise.all([paketLowongan(session.positionId), tesBisaDikirim()]);
  const kodePaket = paket.map((t) => t.kode);
  const namaDari = new Map([
    ...paket.map((t) => [t.kode, t.nama] as const),
    ...bisa.map((t) => [t.kode, t.nama] as const),
    ...session.attempts.map((a) => [a.testDefinition.code, a.testDefinition.name] as const),
  ]);

  let target: { kode: string; nama: string }[];
  if (kodeTarget === null) {
    // Tes yang sedang dimatikan MENOLAK, sama seperti saat link dibuat (H7b, P3).
    const tolak = tolakTesMati(session.position?.name ?? '—', paket);
    if (tolak) throw new SessionActionError(tolak);
    if (paket.length === 0) {
      throw new SessionActionError(`Lowongan “${session.position?.name ?? '—'}” belum punya paket tes yang aktif.`);
    }
    target = paket.map((t) => ({ kode: t.kode, nama: t.nama }));
  } else {
    // Tes yang SUDAH ADA di sesi boleh tetap dicentang walau sedang dimatikan —
    // ia tidak dibuat baru, cuma dibiarkan. Yang ditambah harus aktif.
    const kodeSesi = session.attempts.map((a) => a.testDefinition.code);
    const salah = periksaTesKhusus(kodeTarget, [...new Set([...bisa.map((t) => t.kode), ...kodeSesi])]);
    if (salah) throw new SessionActionError(salah);
    target = urutkanTesKhusus(kodeTarget, kodePaket).map((k) => ({ kode: k, nama: namaDari.get(k) ?? k }));
  }

  const rencana = rencanaSesuaikanTes(
    session.attempts.map((a) => ({ kode: a.testDefinition.code, nama: a.testDefinition.name, status: a.status })),
    target,
  );
  return {
    session,
    paket,
    target,
    rencana,
    bisaDikirim: bisa,
    /** Susunan target sama isinya dengan paket lowongan — penanda khusus dilepas. */
    samaDenganPaket: samaIsiTes(target.map((t) => t.kode), kodePaket),
    /** Penjaga dua admin: dikirim balik saat menyimpan. */
    versi: versiTesSesi(session.attempts.map((a) => a.testDefinition.code), session.tesKhususPada),
    /** Tes yang sudah dimulai/selesai — terkunci, tidak bisa dibuang. */
    terkunci: session.attempts.filter((a) => a.status !== AttemptStatus.NOT_STARTED).map((a) => a.testDefinition.code),
    lowongan: session.position?.name ?? '—',
  };
}

/**
 * Sesi dibatalkan, sudah diputuskan, atau lewat masa berlaku — tidak bisa
 * diubah tesnya. Sejak T012 sesi SELESAI boleh (tambah tes); kalau linknya
 * sudah lewat masa berlaku, tanggal berlaku baru wajib (`berlakuTambahTes()`),
 * bukan "Perpanjang link" — Perpanjang menolak sesi yang selesai.
 */
function periksaSesiBisaDiubah(s: { status: SessionStatus; expiresAt: Date; hiringDecision: unknown }) {
  if (s.status === SessionStatus.CANCELLED) {
    throw new SessionActionError('Sesi ini dibatalkan. Aktifkan kembali dulu sebelum mengubah tesnya.');
  }
  if (s.hiringDecision) throw new SessionActionError(PESAN_SUDAH_DIPUTUSKAN);
  if (s.status === SessionStatus.COMPLETED) return;
  if (s.status === SessionStatus.EXPIRED || s.expiresAt.getTime() <= Date.now()) {
    throw new SessionActionError('Masa berlaku link ini sudah lewat. Perpanjang link dulu, baru ubah tesnya.');
  }
}

/**
 * "Ubah tes" satu sesi — LINK TETAP SAMA, aturan PER TES (keputusan HRD
 * 12 November 2026). Lihat kepala bagian ini untuk alasannya.
 *
 * Seluruh keputusan diambil DI DALAM transaksi, dengan baris sesi terkunci
 * (`FOR UPDATE`) dan tes dibaca ulang di sana:
 *  - **dua admin**: `versi` yang dibaca jendela harus masih sama; kalau admin
 *    lain sudah menyimpan, ditolak — tidak ada susunan yang tertimpa diam-diam;
 *  - **kandidat keburu mulai**: rencana dihitung ulang dari status terkini, dan
 *    yang dihapus hanya baris `NOT_STARTED` — kalau jumlahnya meleset, seluruh
 *    transaksi dibatalkan;
 *  - **masa berlaku / batal / selesai** diperiksa ulang di bawah kunci.
 * Statusnya dihitung ulang dari tes yang tersisa (`statusSesudahUbahTes()`):
 * membuang semua tes yang belum dimulai bisa membuat sesinya SELESAI.
 */
export async function sesuaikanTesDenganLowongan(
  sessionId: string,
  opsi: {
    kode?: string[] | null;
    versi?: string;
    olehId?: string | null;
    /** T012: tanggal berlaku baru (YYYY-MM-DD) — wajib kalau sesi selesai & linknya sudah lewat. */
    berlakuSampai?: string | null;
  } = {},
) {
  const { target, samaDenganPaket } = await bacaSesuaikanTes(sessionId, opsi.kode ?? null);
  const kodeTarget = target.map((t) => t.kode);
  const tandaBaru = samaDenganPaket ? null : new Date();
  const SEMENTARA = 1000;

  // Riwayat tahap (M2a): hanya kalau tabnya berubah — yaitu sesinya jadi SELESAI.
  return denganRiwayatSesi(
    sessionId,
    { keadaan: 'selesai', olehId: opsi.olehId ?? null, hanyaJikaBerubah: true },
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM test_sessions WHERE id = ${sessionId} FOR UPDATE`;
      const s = await tx.testSession.findUniqueOrThrow({
        where: { id: sessionId },
        select: {
          status: true,
          expiresAt: true,
          candidateId: true,
          tesKhususPada: true,
          hiringDecision: true,
          alur: true,
          tesTeknis: { where: { jenis: JenisTautan.UJIAN }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } },
          attempts: {
            orderBy: { sequence: 'asc' },
            select: { id: true, status: true, testDefinition: { select: { code: true, name: true } } },
          },
        },
      });
      const versiKini = versiTesSesi(s.attempts.map((a) => a.testDefinition.code), s.tesKhususPada);
      if (opsi.versi !== undefined && opsi.versi !== versiKini) {
        throw new SessionActionError('Tes kandidat ini baru saja diubah orang lain. Tutup jendelanya dan buka lagi.');
      }
      periksaSesiBisaDiubah(s);

      const rencana = rencanaSesuaikanTes(
        s.attempts.map((a) => ({ kode: a.testDefinition.code, nama: a.testDefinition.name, status: a.status })),
        target,
      );
      if (rencana.tertahan.length > 0) {
        throw new SessionActionError(
          `Tidak bisa diubah: ${rencana.tertahan.join(', ')} sudah dimulai atau selesai, jadi terkunci. Biarkan tercentang.`,
        );
      }
      if (rencana.sudahCocok) {
        // Isinya sudah sama; yang mungkin berubah cuma penandanya.
        if (Boolean(s.tesKhususPada) !== Boolean(tandaBaru)) {
          await tx.testSession.update({
            where: { id: sessionId },
            data: { tesKhususPada: tandaBaru, tesKhususOlehId: tandaBaru ? (opsi.olehId ?? null) : null },
          });
        }
        return {
          ditambah: [] as string[],
          dibuang: [] as string[],
          sudahCocok: true,
          khusus: tandaBaru !== null,
          selesai: false,
          berlakuSampai: null as Date | null,
        };
      }

      // T012: tambah tes ke sesi selesai yang linknya sudah lewat → tanggal baru wajib.
      const berlaku = berlakuTambahTes({
        selesai: s.status === SessionStatus.COMPLETED,
        expiresAt: s.expiresAt,
        berlakuSampai: opsi.berlakuSampai,
        sekarang: new Date(),
      });
      if (!berlaku.ok) throw new SessionActionError(berlaku.pesan);


      const defs = await tx.testDefinition.findMany({
        where: { code: { in: rencana.ditambah.map((t) => t.kode) }, isActive: true },
        select: { id: true, code: true, durationSeconds: true },
      });
      if (defs.length !== rencana.ditambah.length) {
        throw new SessionActionError('Daftar tes yang aktif baru saja berubah. Tutup jendelanya dan buka lagi.');
      }

      const kodeDibuang = rencana.dibuang.map((t) => t.kode);
      if (kodeDibuang.length > 0) {
        const hapus = await tx.testAttempt.deleteMany({
          where: { testSessionId: sessionId, status: AttemptStatus.NOT_STARTED, testDefinition: { code: { in: kodeDibuang } } },
        });
        // Kandidat menekan "Mulai" pada tes yang hendak dibuang, di antara baca dan
        // hapus: barisnya tidak lagi NOT_STARTED dan tidak terhapus. Batalkan
        // seluruhnya — tes yang sudah dimulai tidak pernah dibuang.
        if (hapus.count !== kodeDibuang.length) {
          throw new SessionActionError('Kandidat baru saja mulai mengerjakan tes yang hendak dibuang. Muat ulang halaman.');
        }
      }

      // `@@unique([test_session_id, sequence])`: pindahkan dulu ke rentang
      // sementara yang pasti kosong (1000+), baru turunkan ke nomor akhirnya.
      const tinggal = s.attempts.filter((a) => !kodeDibuang.includes(a.testDefinition.code));
      for (const [i, a] of tinggal.entries()) {
        await tx.testAttempt.update({ where: { id: a.id }, data: { sequence: SEMENTARA + i } });
      }
      for (const [i, t] of defs.entries()) {
        await tx.testAttempt.create({
          data: {
            testSessionId: sessionId,
            testDefinitionId: t.id,
            sequence: SEMENTARA + tinggal.length + i,
            // Durasi DISALIN, sama seperti saat sesi dibuat.
            durationSeconds: t.durationSeconds,
          },
        });
      }
      const sisa = await tx.testAttempt.findMany({
        where: { testSessionId: sessionId },
        select: { id: true, status: true, testDefinition: { select: { code: true } } },
      });
      for (const a of sisa) {
        await tx.testAttempt.update({
          where: { id: a.id },
          data: { sequence: kodeTarget.indexOf(a.testDefinition.code) + 1 },
        });
      }

      const tt = s.tesTeknis[0];
      const status = statusSesudahUbahTes({
        sisa,
        gabung: alurGabung(s),
        tesTeknis: tt ? { dijawab: tt.status !== 'MENUNGGU' } : null,
        dataDiriDiisi: Boolean(s.candidateId),
      });
      await tx.testSession.update({
        where: { id: sessionId },
        data: {
          status,
          completedAt: status === SessionStatus.COMPLETED ? new Date() : null,
          tesKhususPada: tandaBaru,
          tesKhususOlehId: tandaBaru ? (opsi.olehId ?? null) : null,
          ...(berlaku.berlakuSampai ? { expiresAt: berlaku.berlakuSampai } : {}),
        },
      });

      return {
        ditambah: rencana.ditambah.map((t) => t.nama),
        dibuang: rencana.dibuang.map((t) => t.nama),
        sudahCocok: false,
        khusus: tandaBaru !== null,
        selesai: status === SessionStatus.COMPLETED,
        berlakuSampai: berlaku.berlakuSampai,
      };
    },
  );
}

/**
 * "Minta psikotes ulang" (mockup R-05, 27 November 2026, keputusan pemilik "Link baru"):
 * rujukan hasil psikotes LAMA dilepas — attempt rujukan kembali BELUM DIMULAI dengan versi
 * tes yang berlaku — dan LINK BARU terbit (link lama mati, lencana "link baru belum dikirim"), berisi
 * psikotes + tes teknis yang belum dijawab. Hasil lama tidak disentuh sama sekali.
 *
 * Hanya sebelum ada keputusan atas sesi ini. Sesudahnya pemanggil membuka jendela kirim
 * link baru (JendelaKirim `ulang`).
 */
export async function mintaPsikotesUlang(sessionId: string, olehId: string) {
  const s = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      status: true,
      hiringDecision: true,
      hasilDipakaiPada: true,
      expiresAt: true,
      validForDays: true,
      candidateId: true,
      tokenId: true,
      attempts: { where: { hasilDariAttemptId: { not: null } }, select: { id: true, testDefinition: { select: { code: true } } } },
    },
  });
  if (!s) throw new SessionActionError('Sesi tidak ditemukan.');
  if (!s.hasilDipakaiPada || s.attempts.length === 0) throw new SessionActionError('Sesi ini tidak memakai hasil psikotes lama.');
  if (s.hiringDecision) throw new SessionActionError('Sesi ini sudah diputuskan. Psikotes ulang tidak bisa diminta lagi.');
  if (s.status === SessionStatus.CANCELLED) throw new SessionActionError('Sesi ini dibatalkan. Aktifkan dulu.');

  const kode = s.attempts.map((a) => a.testDefinition.code);
  const def = await prisma.testDefinition.findMany({ where: { code: { in: kode }, isActive: true } });
  const mati = kode.filter((k) => !def.some((d) => d.code === k));
  if (mati.length > 0) throw new SessionActionError(`Tes ini sedang dimatikan: ${mati.join(', ')}. Nyalakan di Psikotes → Tes, lalu ulangi.`);

  const sekarang = new Date();
  const token = issueCandidateToken();
  const expiresAt = s.expiresAt.getTime() > sekarang.getTime() ? s.expiresAt : new Date(sekarang.getTime() + s.validForDays * 86_400_000);
  await denganRiwayatSesi(sessionId, { keadaan: 'psikotes_ulang', olehId }, async (db) => {
    const kunci = await db.testSession.updateMany({
      where: { id: sessionId, tokenId: s.tokenId, hiringDecision: null },
      data: {
        tokenId: token.tokenId,
        tokenHash: token.tokenHash,
        tokenVersion: token.tokenVersion,
        linkBaruSejak: sekarang,
        hasilDipakaiPada: null,
        hasilDipakaiOlehId: null,
        expiresAt,
        ...(s.status === SessionStatus.COMPLETED || s.status === SessionStatus.EXPIRED
          ? { status: s.candidateId ? SessionStatus.PROFILE_COMPLETED : SessionStatus.PENDING, completedAt: null }
          : {}),
      },
    });
    if (kunci.count === 0) throw new SessionActionError('Sesi ini baru saja diubah orang lain. Muat ulang halaman.');
    for (const a of s.attempts) {
      const d = def.find((x) => x.code === a.testDefinition.code)!;
      await db.testAttempt.update({
        where: { id: a.id },
        data: {
          hasilDariAttemptId: null,
          testDefinitionId: d.id,
          status: AttemptStatus.NOT_STARTED,
          durationSeconds: d.durationSeconds,
          startedAt: null,
          deadlineAt: null,
          submittedAt: null,
          autoSubmitted: false,
        },
      });
    }
    // Masa berlaku tes teknis disamakan dengan sesi (9i Tahap 6).
    await db.screeningSubmission.updateMany({
      where: { testSessionId: sessionId, jenis: JenisTautan.UJIAN, status: StatusScreening.MENUNGGU },
      data: { expiresAt },
    });
  });
}
