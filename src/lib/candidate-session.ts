import { AttemptStatus, Prisma, ResultStatus, ScoringMethod, SessionStatus } from '@prisma/client';
import { prisma } from './prisma';
import { benihBaru } from './kraepelin-soal';
import { parsePublicToken, verifySignature, verifyTokenHash } from './candidate-token';
import { calculateAttemptResult } from './scoring/run';
import { isAttemptFinished } from './attempt-status';
import { alurGabung } from './alur-gabung';
import { namaUntukKandidat } from './nama-tes';
import { bukaRiwayat } from './riwayat-tahap';
import { TRANSAKSI_RIWAYAT } from './riwayat-aturan';

/**
 * Semua akses kandidat lewat sini. Tidak ada route kandidat yang boleh
 * membaca/menulis DB tanpa resolveCandidateSession() lolos lebih dulu.
 */

export type SessionGuardError =
  | 'INVALID_TOKEN'
  | 'NOT_FOUND'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'ALREADY_COMPLETED';

export type ResolvedSession = NonNullable<Awaited<ReturnType<typeof loadSession>>>;

// Guard dibaca ulang di setiap /time dan /answer. `config` & `instructions`
// sengaja TIDAK ikut: keduanya bagian terbesar barisnya (diukur 24 Okt: 77%
// byte database satu kandidat), dan route yang membutuhkannya — halaman tes,
// jawaban CFIT, mulai bagian, gambar — membacanya sendiri dari attempt-nya.
const DEFINISI_GUARD = {
  id: true,
  code: true,
  name: true,
  type: true,
  durationSeconds: true,
  scoringMethod: true,
} satisfies Prisma.TestDefinitionSelect;

function loadSession(tokenId: string) {
  return prisma.testSession.findUnique({
    where: { tokenId },
    include: {
      candidate: true,
      attempts: {
        orderBy: { sequence: 'asc' },
        include: { testDefinition: { select: DEFINISI_GUARD } },
      },
    },
  });
}

export type GuardResult =
  | { ok: true; session: ResolvedSession }
  | { ok: false; error: SessionGuardError };

/** Token publik yang tanda tangannya sah, atau null. Belum menyentuh database. */
function bacaTokenSah(publicToken: string) {
  const parsed = parsePublicToken(publicToken);
  if (!parsed) return null;
  if (!verifySignature(parsed.tokenId, parsed.signature)) return null;
  return parsed;
}

/**
 * Pemeriksaan sesi yang SAMA untuk guard penuh dan untuk /time — satu aturan,
 * dua bentuk muatan. Termasuk penandaan EXPIRED saat sesinya ditemukan lewat.
 */
async function periksaSesi(
  signature: string,
  session: { id: string; tokenHash: string; status: SessionStatus; expiresAt: Date } | null,
): Promise<SessionGuardError | null> {
  if (!session) return 'NOT_FOUND';
  if (!verifyTokenHash(signature, session.tokenHash)) return 'INVALID_TOKEN';

  if (session.status === SessionStatus.CANCELLED) return 'CANCELLED';
  if (session.status === SessionStatus.COMPLETED) return 'ALREADY_COMPLETED';

  // Expiry sesi dievaluasi terhadap waktu SERVER.
  if (session.expiresAt.getTime() <= Date.now()) {
    if (session.status !== SessionStatus.EXPIRED) {
      await prisma.testSession.update({
        where: { id: session.id },
        data: { status: SessionStatus.EXPIRED },
      });
    }
    return 'EXPIRED';
  }
  return null;
}

export async function resolveCandidateSession(publicToken: string): Promise<GuardResult> {
  const parsed = bacaTokenSah(publicToken);
  if (!parsed) return { ok: false, error: 'INVALID_TOKEN' };

  const session = await loadSession(parsed.tokenId);
  const galat = await periksaSesi(parsed.signature, session);
  if (galat || !session) return { ok: false, error: galat ?? 'NOT_FOUND' };

  return { ok: true, session };
}

/**
 * Guard untuk jawaban yang membawa TIKET (`tiket-jawaban.ts`, 17 November
 * 2026). Sama persis dengan `resolveCandidateSession()`, kecuali sesi yang
 * sudah COMPLETED diterima: kalau tes bertiket itu tes terakhir di sesinya,
 * penutupan karena waktu habis membuat sesinya selesai sebelum ulangan
 * bertiketnya tiba. Tiketnya sendiri diperiksa route — tanpa tiket sah,
 * jawaban tetap ditolak seperti biasa.
 */
export async function resolveSesiTiket(publicToken: string): Promise<GuardResult> {
  const parsed = bacaTokenSah(publicToken);
  if (!parsed) return { ok: false, error: 'INVALID_TOKEN' };

  const session = await loadSession(parsed.tokenId);
  const galat = await periksaSesi(parsed.signature, session);
  if (galat === 'ALREADY_COMPLETED' && session) return { ok: true, session };
  if (galat || !session) return { ok: false, error: galat ?? 'NOT_FOUND' };

  return { ok: true, session };
}

/**
 * Guard untuk /time — dipanggil tiap 15 detik selama tes berjalan, jadi yang
 * dibaca hanya kolom sesi untuk pemeriksaan di atas plus SATU attempt yang
 * ditanyakan, dalam satu kueri. Pemeriksaannya `periksaSesi()` yang sama
 * dengan guard penuh.
 *
 * `attempt: null` = attempt itu bukan milik sesi ini.
 */
export async function bacaWaktuAttempt(publicToken: string, attemptId: string) {
  const parsed = bacaTokenSah(publicToken);
  if (!parsed) return { ok: false as const, error: 'INVALID_TOKEN' as SessionGuardError };

  const session = await prisma.testSession.findUnique({
    where: { tokenId: parsed.tokenId },
    select: {
      id: true,
      tokenHash: true,
      simulasi: true,
      status: true,
      expiresAt: true,
      attempts: {
        where: { id: attemptId },
        select: { id: true, status: true, deadlineAt: true, lastHeartbeatAt: true },
      },
    },
  });
  const galat = await periksaSesi(parsed.signature, session);
  if (galat || !session) return { ok: false as const, error: galat ?? 'NOT_FOUND' };

  return { ok: true as const, attempt: session.attempts[0] ?? null, simulasi: session.simulasi };
}

export async function touchAccess(sessionId: string, ip?: string | null, ua?: string | null) {
  await prisma.testSession.update({
    where: { id: sessionId },
    data: {
      lastAccessAt: new Date(),
      lastAccessIp: ip ?? undefined,
      lastAccessUserAgent: ua ?? undefined,
    },
  });
}

/** Attempt berikutnya yang harus dikerjakan, mengikuti urutan `sequence`. */
export function nextAttempt(session: ResolvedSession) {
  return (
    session.attempts.find(
      (a) => a.status === AttemptStatus.NOT_STARTED || a.status === AttemptStatus.IN_PROGRESS,
    ) ?? null
  );
}

/** Test yang timernya sedang berjalan, kalau ada. Paling banyak satu. */
export function attemptBerjalan(session: ResolvedSession) {
  return session.attempts.find((a) => a.status === AttemptStatus.IN_PROGRESS) ?? null;
}

export type IzinBuka =
  | { boleh: true }
  | { boleh: false; sebab: 'TIDAK_ADA' | 'SUDAH_SELESAI' | 'ADA_YANG_BERJALAN' | 'TUNGGU_TES_TEKNIS'; pesan: string };

/** Kalimat kunci psikotes tambahan yang menunggu tes teknis (28 November 2026). */
export const PESAN_TUNGGU_TES_TEKNIS = 'Tes ini terbuka setelah tes teknis dikirim.';

/**
 * Boleh atau tidak kandidat membuka satu test.
 *
 * Urutan test SENGAJA tidak dipaksakan: kandidat boleh memilih mau mengerjakan
 * yang mana dulu. Yang tetap dijaga hanya satu — **tidak boleh ada dua timer
 * berjalan bersamaan.**
 *
 * Alasannya bukan kerapian, melainkan waktu kandidat sendiri. Timer dipegang
 * server dan terus berjalan walau halamannya ditutup; kalau kandidat boleh
 * meninggalkan test yang sudah dimulai untuk membuka test lain, waktu test
 * pertama habis diam-diam tanpa ada yang mengerjakannya. Ia baru menyadarinya
 * ketika kembali dan mendapati testnya sudah tertutup.
 *
 * Jadi bebas memilih SEBELUM menekan "Mulai", terkunci setelahnya.
 */
export function bolehBukaAttempt(
  session: ResolvedSession,
  attemptId: string,
  /** Psikotes tambahan menunggu tes teknis (`psikotesMenungguTesTeknis()`) — diisi pemanggil. */
  menungguTesTeknis = false,
): IzinBuka {
  const attempt = session.attempts.find((a) => a.id === attemptId);
  if (!attempt) {
    return { boleh: false, sebab: 'TIDAK_ADA', pesan: 'Test tidak ditemukan pada sesi ini.' };
  }
  if (isAttemptFinished(attempt.status)) {
    return { boleh: false, sebab: 'SUDAH_SELESAI', pesan: 'Test ini sudah selesai dikerjakan.' };
  }

  // Tes teknis dulu, psikotes tambahan menyusul (28 November 2026). Yang sudah
  // dimulai tidak dihentikan.
  if (menungguTesTeknis && attempt.status === AttemptStatus.NOT_STARTED) {
    return { boleh: false, sebab: 'TUNGGU_TES_TEKNIS', pesan: PESAN_TUNGGU_TES_TEKNIS };
  }

  const berjalan = attemptBerjalan(session);
  if (berjalan && berjalan.id !== attempt.id) {
    return {
      boleh: false,
      sebab: 'ADA_YANG_BERJALAN',
      pesan:
        // Nama SAMARAN, bukan testDefinition.name — nama asli tes tidak boleh
        // sampai ke layar kandidat (nama-tes.ts).
        `Selesaikan dulu ${namaUntukKandidat(berjalan.testDefinition.code, berjalan.sequence)}. ` +
        'Waktunya sedang berjalan dan tetap habis walau Anda tinggalkan.',
    };
  }

  return { boleh: true };
}

// Diekspor kembali — definisinya pindah ke `attempt-status.ts` supaya komponen
// browser bisa memakainya tanpa ikut menyeret `node:crypto`. Pemanggil lama
// tetap bisa mengimpornya dari sini.
export { isAttemptFinished };

/**
 * Mulai attempt. deadlineAt dihitung DI SERVER dari waktu server + durasi
 * yang tersimpan di attempt. Client tidak pernah mengirim durasi/deadline.
 * Idempoten: kalau sudah IN_PROGRESS, deadline yang lama dipertahankan
 * (reload halaman tidak mereset timer).
 */
export async function startAttempt(attemptId: string) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: { testDefinition: { select: { scoringMethod: true } } },
  });

  if (attempt.status === AttemptStatus.IN_PROGRESS && attempt.deadlineAt) return attempt;
  if (isAttemptFinished(attempt.status)) return attempt;

  const startedAt = new Date();
  const deadlineAt = new Date(startedAt.getTime() + attempt.durationSeconds * 1000);

  /**
   * Benih penyusun soal, untuk test yang soalnya diacak per kandidat.
   *
   * Diberikan DI SINI dan hanya sekali — `attempt.soalSeed` yang sudah terisi
   * dipertahankan. Fungsi ini idempoten, dan itu memang syaratnya di sini:
   * benih baru di tengah pengerjaan berarti kandidat tiba-tiba melihat kotak
   * yang berbeda, sedangkan jawaban yang sudah masuk dinilai terhadap kotak
   * yang tidak pernah ia lihat. Tidak ada error yang muncul; hanya skor yang
   * salah untuk orang itu.
   *
   * Bercabang pada METODE SCORING, bukan pada `TestType` — kedua bentuk
   * Kraepelin memakai tipe yang sama, dan bentuk kolom soalnya justru tidak
   * boleh diacak.
   */
  const soalSeed =
    attempt.soalSeed ??
    (attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY
      ? benihBaru()
      : null);

  // Satu transaksi (M2a): status, jam mulai sesi, dan riwayat tahap `mulai`
  // — yang terakhir hanya untuk tes PERTAMA sesi itu (jam mulai sesi masih
  // kosong), karena yang diukur "link terbit → mulai mengerjakan".
  //
  // BUG-004 (audit 28 Oktober 2026): status di atas dibaca DI LUAR transaksi,
  // jadi dua "Mulai" serentak sama-sama lolos. Dulu keduanya menulis, dan yang
  // terakhir menimpa tenggat DAN benih — halaman yang dirender dari jawaban
  // pertama menampilkan kotak yang tidak pernah dinilai. Sekarang penulisannya
  // bersyarat NOT_STARTED: yang kalah tidak menulis apa pun dan menerima baris
  // pemenang, persis seperti memuat ulang halaman.
  try {
    return await prisma.$transaction(async (tx) => {
      const riwayat = await bukaRiwayat(tx, { sessionId: attempt.testSessionId });
      const menang = await tx.testAttempt.updateMany({
        where: { id: attemptId, status: AttemptStatus.NOT_STARTED },
        data: {
          status: AttemptStatus.IN_PROGRESS,
          startedAt,
          deadlineAt,
          soalSeed,
          // BUG-023: hanya attempt yang DIMULAI sesudah fitur ini terbit yang
          // dijaga urutan soalnya — yang sudah berjalan tetap `false`.
          urutanDijaga: attempt.testDefinition.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY,
        },
      });
      const updated = await tx.testAttempt.findUniqueOrThrow({ where: { id: attemptId } });
      if (menang.count === 0) return updated;

      await tx.testSession.update({
        where: { id: attempt.testSessionId },
        data: { status: SessionStatus.IN_PROGRESS },
      });
      const pertama = await tx.testSession.updateMany({
        where: { id: attempt.testSessionId, startedAt: null },
        data: { startedAt },
      });
      if (pertama.count === 1) {
        await riwayat.catat({
          keadaan: 'mulai',
          olehId: null,
          terjadiPada: startedAt,
          testSessionId: attempt.testSessionId,
        });
      }
      return updated;
    }, TRANSAKSI_RIWAYAT);
  } catch (e) {
    // Indeks `test_attempts_satu_berjalan_per_sesi`: attempt LAIN di sesi ini
    // baru saja dimulai (dua tab). Penolakan yang sama dengan bolehBukaAttempt(),
    // bukan galat mentah.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new MulaiDitolakError();
    }
    throw e;
  }
}

/**
 * Attempt lain di sesi yang sama sedang berjalan — dua "Mulai" serentak dari
 * dua tab yang sama-sama lolos `bolehBukaAttempt()`. Route menjawabnya 409
 * `ADA_YANG_BERJALAN`, kode yang sama dengan penolakan biasa.
 */
export class MulaiDitolakError extends Error {
  readonly sebab = 'ADA_YANG_BERJALAN' as const;
  constructor() {
    super('Ada tes lain yang sedang berjalan. Selesaikan dulu tes itu, lalu muat ulang halaman.');
    this.name = 'MulaiDitolakError';
  }
}

export type TimeState = {
  now: number;
  deadlineAt: number | null;
  remainingSeconds: number;
  expired: boolean;
};

/** Sisa waktu menurut server. Inilah angka yang dipercaya, bukan jam client. */
export function timeState(attempt: { deadlineAt: Date | null }): TimeState {
  const now = Date.now();
  if (!attempt.deadlineAt) {
    return { now, deadlineAt: null, remainingSeconds: 0, expired: false };
  }
  const deadline = attempt.deadlineAt.getTime();
  const remainingMs = deadline - now;
  return {
    now,
    deadlineAt: deadline,
    remainingSeconds: Math.max(0, Math.ceil(remainingMs / 1000)),
    expired: remainingMs <= 0,
  };
}

/**
 * Menutup attempt. Dipakai untuk submit manual, auto-submit karena waktu habis,
 * maupun penutupan paksa saat kandidat mencoba mengakses attempt yang deadline-nya
 * sudah lewat.
 *
 * Penutupan attempt dan perhitungan skor tetap DUA transaksi terpisah: yang
 * pertama menyimpan jawaban mentah dan status, yang kedua boleh gagal tanpa
 * merusak apa pun. Perhitungannya sendiri dijalankan otomatis di akhir fungsi
 * ini supaya HRD tidak perlu menekan "Hitung skor" satu per satu.
 */
export async function closeAttempt(attemptId: string, reason: 'MANUAL' | 'TIMEOUT') {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      _count: { select: { responses: true } },
      // Untuk memutuskan dihitung atau tidak — lihat catatan sebelum
      // recalculateQuietly() di bawah.
      testSession: { select: { simulasi: true } },
    },
  });

  if (isAttemptFinished(attempt.status)) return attempt;

  /**
   * Penutupannya BERSYARAT di dalam perintah tulisnya sendiri (21 Oktober 2026).
   * Pemeriksaan `isAttemptFinished` di atas tidak cukup: dua kiriman yang datang
   * hampir bersamaan — tombol ditekan dua kali, atau kirim manual berbarengan
   * dengan penutupan karena waktu habis — sama-sama lolos, lalu yang kedua
   * menimpa status dan jam kirim yang pertama dan menghitung skornya dua kali.
   */
  const ditutup = await prisma.$transaction(async (tx) => {
    // Riwayat tahap (M2a): sesi selesai = baris `selesai`, satu transaksi.
    const riwayat = await bukaRiwayat(tx, { sessionId: attempt.testSessionId });
    // BUG-009: kunci baris attempt — route `answer` menulis di belakang kunci
    // yang sama — lalu hitung jawabannya DI BAWAH kunci itu. Dulu dihitung
    // sebelum transaksi, jadi attempt yang baru saja menerima jawaban bisa
    // tertutup sebagai EXPIRED ("tanpa jawaban").
    await tx.$queryRaw`SELECT id FROM test_attempts WHERE id = ${attemptId} FOR UPDATE`;
    const hasAnswers = (await tx.rawResponse.count({ where: { testAttemptId: attemptId } })) > 0;
    const status =
      reason === 'MANUAL'
        ? AttemptStatus.SUBMITTED
        : hasAnswers
          ? AttemptStatus.AUTO_SUBMITTED
          : AttemptStatus.EXPIRED;
    const tulis = await tx.testAttempt.updateMany({
      where: {
        id: attemptId,
        status: { in: [AttemptStatus.NOT_STARTED, AttemptStatus.IN_PROGRESS] },
      },
      data: { status, submittedAt: new Date(), autoSubmitted: reason === 'TIMEOUT' },
    });
    if (tulis.count === 0) return false;

    const definition = await tx.testDefinition.findUniqueOrThrow({
      where: { id: attempt.testDefinitionId },
      select: { formulaVersion: true, version: true },
    });

    await tx.testResult.upsert({
      where: { testAttemptId: attemptId },
      create: {
        testAttemptId: attemptId,
        status: ResultStatus.PENDING_CALCULATION,
        formulaVersion: definition.formulaVersion,
        itemVersion: definition.version,
      },
      update: {},
    });

    // Sesi dianggap selesai kalau tidak ada attempt lain yang tersisa.
    const remaining = await tx.testAttempt.count({
      where: {
        testSessionId: attempt.testSessionId,
        status: { in: [AttemptStatus.NOT_STARTED, AttemptStatus.IN_PROGRESS] },
      },
    });
    // Alur gabung (9i Tahap 6): psikotes selesai belum berarti sesinya selesai —
    // kandidat masih harus membuka link yang sama untuk tes teknis. Sesinya baru
    // COMPLETED saat tes teknisnya dijawab (`sesiSelesai()`).
    const sesiIni = await tx.testSession.findUniqueOrThrow({
      where: { id: attempt.testSessionId },
      select: { alur: true, tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { status: true } } },
    });
    const tt = sesiIni.tesTeknis[0];
    const menungguTesTeknis = alurGabung(sesiIni) && tt !== undefined && tt.status === 'MENUNGGU';
    if (remaining === 0 && !menungguTesTeknis) {
      const selesai = new Date();
      await tx.testSession.update({
        where: { id: attempt.testSessionId },
        data: { status: SessionStatus.COMPLETED, completedAt: selesai },
      });
      await riwayat.catat({ keadaan: 'selesai', olehId: null, terjadiPada: selesai, testSessionId: attempt.testSessionId });
    }
    return true;
  }, TRANSAKSI_RIWAYAT);

  /**
   * Hitung skor sekarang juga — SETELAH transaksi di atas commit.
   *
   * Sengaja best-effort dan tidak dibungkus transaksi yang sama: jawaban mentah
   * kandidat sudah aman tersimpan, jadi kegagalan scoring tidak boleh membuat
   * submit kandidat ikut gagal. Kalau gagal, hasilnya tetap PENDING_CALCULATION
   * (atau CALCULATION_FAILED bila engine yang menolak) dan tombol "Hitung skor"
   * di halaman HRD tetap jadi jaring pengaman.
   *
   * Perhitungan ulang dengan formula/norma baru tetap bisa dilakukan kapan pun —
   * itu sebabnya raw_responses tidak pernah disentuh di sini.
   *
   * ## Sesi SIMULASI tidak dihitung sama sekali
   *
   * Bukan penghematan, melainkan aturan "jangan mengarang angka psikometri".
   * Di simulasi, DISC/PAPI/Belbin dipotong lima soal dan CFIT memakai bank soal
   * contoh yang tidak punya kunci jawaban (lihat `src/lib/simulasi-soal.ts`).
   * Skor ipsatif dari lima blok, dan IQ dari nol jawaban benar, adalah angka
   * yang **tampak sah** padahal tidak diturunkan dari tes siapa pun — dan tidak
   * ada satu error pun yang muncul saat ada yang membacanya.
   *
   * Hasilnya tetap dibuat sebagai baris `PENDING_CALCULATION` oleh transaksi di
   * atas, jadi tidak ada bentuk data baru yang lahir dari sini; ia hanya tidak
   * pernah berisi angka. Kalau suatu saat simulasi memang perlu memperlihatkan
   * halaman hasil, yang benar memberinya soal LENGKAP lebih dulu — bukan
   * menghitung yang dipotong.
   */
  if (ditutup && !attempt.testSession.simulasi) {
    await recalculateQuietly(attemptId);
  }

  return prisma.testAttempt.findUniqueOrThrow({ where: { id: attemptId } });
}

/** Scoring yang tidak pernah melempar. Kegagalannya dicatat, bukan diteruskan. */
export async function recalculateQuietly(attemptId: string) {
  try {
    await calculateAttemptResult(attemptId);
  } catch (error) {
    console.error(`[scoring] gagal menghitung attempt ${attemptId}:`, error);
  }
}

/**
 * Gerbang tunggal untuk setiap request kandidat ke attempt yang sedang berjalan.
 * Kalau deadline server sudah lewat, attempt langsung ditutup di sini —
 * jadi tidak ada jalan bagi client untuk terus mengirim jawaban dengan
 * memanipulasi jam lokal atau mem-bypass timer di browser.
 */
export async function assertAttemptOpen(attemptId: string) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({ where: { id: attemptId } });

  const sebab = sebabAttemptTertutup(attempt);
  if (sebab === 'TIME_UP') {
    const closed = await closeAttempt(attemptId, 'TIMEOUT');
    return { open: false as const, attempt: closed, reason: 'TIME_UP' as const };
  }
  if (sebab) return { open: false as const, attempt, reason: sebab };
  return { open: true as const, attempt, reason: null };
}

/**
 * Kenapa attempt tidak terbuka, atau null kalau terbuka. Satu aturan untuk
 * `assertAttemptOpen()` dan /time; yang MENUTUP attempt saat TIME_UP tetap
 * hanya `assertAttemptOpen()`.
 */
export function sebabAttemptTertutup(attempt: {
  status: AttemptStatus;
  deadlineAt: Date | null;
}): 'ALREADY_CLOSED' | 'NOT_STARTED' | 'TIME_UP' | null {
  if (isAttemptFinished(attempt.status)) return 'ALREADY_CLOSED';
  if (attempt.status !== AttemptStatus.IN_PROGRESS || !attempt.deadlineAt) return 'NOT_STARTED';
  if (attempt.deadlineAt.getTime() <= Date.now()) return 'TIME_UP';
  return null;
}

/**
 * `lastHeartbeatAt` cukup sampai ketelitian satu menit: satu-satunya pembacanya
 * pembersih simulasi 24 jam (`simulasi.ts`). Menulisnya tiap 15 detik cuma
 * menambah tulisan pada baris `test_attempts` yang sama sepanjang tes.
 */
export const SELANG_DETAK_MS = 60_000;

export function perluTulisDetak(terakhir: Date | null, sekarang: number): boolean {
  return !terakhir || sekarang - terakhir.getTime() >= SELANG_DETAK_MS;
}
