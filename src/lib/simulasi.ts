import { SessionStatus } from '@prisma/client';
import { prisma } from './prisma';
import { createTestSession } from './sessions';
import {
  KODE_CONTOH,
  periksaKodeSimulasi,
  simulasiKedaluwarsa,
  simulasiRekamVideo,
  UMUR_SIMULASI_JAM,
  type ModeSimulasi,
} from './simulasi-soal';

/**
 * Simulasi psikotes untuk HRD (7 September 2026).
 *
 * ## Kenapa sesi SUNGGUHAN, bukan halaman tiruan
 *
 * Gunanya HRD merasakan sendiri apa yang dialami kandidat: timer yang berjalan
 * sejak tombol Mulai, aba-aba "pindah" tiap 15 detik di Kraepelin, video dan
 * batas per bagian di CFIT, sampai tidak adanya tombol kirim. Halaman tiruan
 * pasti menyimpang dari yang asli suatu hari — dan yang menemukan selisihnya
 * HRD yang terlanjur menerangkan tesnya keliru kepada kandidat.
 *
 * Karena itu simulasi memakai **jalur kandidat yang sama persis**: sesi
 * sungguhan, attempt sungguhan, layar `/t/[token]` yang sama. Tidak ada satu
 * baris pun kode pengerjaan kandidat yang diubah demi fitur ini — dan itu
 * disengaja: berkas-berkas itu yang paling mahal kalau rusak, karena
 * kerusakannya baru terlihat dari kandidat yang sedang dinilai.
 *
 * ## Ongkosnya, dan bagaimana ditanggung
 *
 * Barisnya benar-benar ada di `test_sessions`. Yang membedakannya kolom
 * `simulasi`, dan **setiap tempat yang membaca sesi sebagai calon karyawan
 * wajib menyaringnya** — daftar kandidat, dan angka mana pun yang dibaca
 * sebagai jumlah pelamar. Simulasi yang ikut terhitung membuat angka rekrutmen
 * salah tanpa satu pun error.
 *
 * Halaman simulasi menyediakan tombol hapus supaya tidak menumpuk. Menghapus
 * simulasi aman — tidak ada lamaran, hasil, atau surat yang menunjuk ke sana.
 */

/** Berapa lama tautan simulasi berlaku. Pendek: ia tidak dikirim ke siapa pun. */
const BERLAKU_HARI = 7;

export class SimulasiError extends Error {}

/**
 * Membuat satu sesi latihan, lalu mengembalikan alamat yang tinggal dibuka.
 *
 * `invitedEmail` diisi alamat HRD-nya sendiri — bukan supaya ada surat yang
 * dikirim (tidak ada satu pun surat yang berangkat dari sini), melainkan supaya
 * baris ini bisa dikenali sebagai milik siapa saat dibaca berbulan-bulan
 * kemudian.
 */
export async function mulaiSimulasi(args: {
  testCodes: string[];
  olehId: string;
  email: string | null;
  /** Lihat `ModeSimulasi` di `simulasi-soal.ts`. */
  mode: ModeSimulasi;
  /**
   * `false` → formulir data diri DILEWATI: sesinya langsung dianggap sudah
   * mengisinya, jadi halaman pembuka tidak mengunci tesnya.
   *
   * Ada karena formulirnya bagian yang sama untuk semua tes — meninjaunya
   * sekali sudah cukup, dan mengetik data karangan setiap kali mencoba satu tes
   * cuma menambah langkah tanpa menambah satu keterangan pun.
   */
  isiFormulir: boolean;
}) {
  if (args.testCodes.length === 0) {
    throw new SimulasiError('Pilih dulu test yang ingin dicoba.');
  }

  await bersihkanSimulasiLama();

  const salahMode = periksaKodeSimulasi(args.mode, args.testCodes);
  if (salahMode) throw new SimulasiError(salahMode);

  /**
   * Yang boleh dicoba: test yang AKTIF, ditambah bank soal CONTOH.
   *
   * Bank soal contoh (`KODE_CONTOH`) sengaja selamanya tidak aktif — ia tidak
   * punya kunci jawaban, jadi kandidat yang menerimanya dihitung salah pada
   * setiap soal. Di simulasi justru ia yang benar: tidak ada yang dinilai, dan
   * layar ini dipakai merekam video instruksi, jadi soal aslinya tidak boleh
   * ikut terekam.
   */
  const ada = await prisma.testDefinition.findMany({
    where: {
      code: { in: args.testCodes },
      OR: [{ isActive: true }, { code: { in: KODE_CONTOH } }],
    },
    select: { code: true },
  });
  const hilang = args.testCodes.filter((c) => !ada.some((a) => a.code === c));
  if (hilang.length > 0) {
    throw new SimulasiError(
      `Tes berikut sedang dimatikan, jadi tidak bisa dicoba: ${hilang.join(', ')}. ` +
        'Nyalakan dulu di Psikotes → Tes.',
    );
  }

  const { session, link } = await createTestSession({
    testCodes: args.testCodes,
    invitedEmail: args.email ?? undefined,
    validForDays: BERLAKU_HARI,
    createdById: args.olehId,
    simulasi: true,
    rekamVideo: args.mode === 'REKAM_VIDEO',
  });

  /**
   * Formulir dilewati: baris kandidat PENGGANTI dipasang sekarang.
   *
   * Lewat `candidateId`, bukan pengecualian di halaman pembuka — halaman itu
   * dan halaman tes sama-sama mengunci tes sampai `candidateId` terisi, dan
   * menambah cabang "kecuali simulasi" di jalur kandidat berarti penjaga itu
   * punya jalan pintas. Baris ini tidak muncul di daftar mana pun: daftar
   * Kandidat dibaca dari sesi, dan sesinya bertanda `simulasi`.
   *
   * Namanya menyebut dirinya sendiri, supaya kalau suatu hari barisnya terbaca
   * di luar halaman ini, tidak ada yang mengira itu pelamar.
   */
  if (!args.isiFormulir) {
    const kandidat = await prisma.candidate.create({
      data: { fullName: 'Simulasi HRD (formulir dilewati)', email: args.email ?? '-' },
    });
    await prisma.testSession.update({
      where: { id: session.id },
      data: { candidateId: kandidat.id, status: SessionStatus.PROFILE_COMPLETED },
    });
  }

  return { sessionId: session.id, link };
}

/** Simulasi milik satu orang, terbaru dulu. */
export async function daftarSimulasi(olehId: string) {
  const baris = await prisma.testSession.findMany({
    where: { simulasi: true, createdById: olehId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      tokenId: true,
      status: true,
      expiresAt: true,
      createdAt: true,
      candidate: { select: { fullName: true } },
      attempts: {
        orderBy: { sequence: 'asc' },
        select: {
          status: true,
          durationSeconds: true,
          testDefinition: { select: { code: true, name: true } },
        },
      },
    },
  });

  return baris.map((s) => ({
    id: s.id,
    /** Dibaca dari batas waktunya — lihat `simulasiRekamVideo()`. */
    mode: (s.attempts.some((a) => simulasiRekamVideo(true, a.durationSeconds))
      ? 'REKAM_VIDEO'
      : 'SAMA_PERSIS') as ModeSimulasi,
    tokenId: s.tokenId,
    status: s.status,
    expiresAt: s.expiresAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
    nama: s.candidate?.fullName ?? null,
    tes: s.attempts.map((a) => ({
      kode: a.testDefinition.code,
      nama: a.testDefinition.name,
      status: a.status,
    })),
  }));
}

/**
 * Menghapus satu simulasi beserta seluruh jejaknya.
 *
 * Dijaga DUA syarat, dan keduanya perlu: barisnya harus bertanda `simulasi`,
 * **dan** harus dibuat oleh orang yang menghapusnya. Tanpa syarat pertama, satu
 * id yang salah ketik bisa menghapus sesi kandidat sungguhan beserta hasil
 * tesnya — dan itu tidak bisa dibatalkan. Syarat kedua menjaga supaya latihan
 * orang lain tidak hilang di tengah ia mengerjakannya.
 *
 * Attempt, jawaban, dan hasilnya ikut terhapus lewat `onDelete: Cascade`.
 */
export async function hapusSimulasi(args: { sessionId: string; olehId: string }) {
  const sesi = await prisma.testSession.findUnique({
    where: { id: args.sessionId },
    select: { id: true, simulasi: true, createdById: true },
  });
  if (!sesi) throw new SimulasiError('Simulasinya tidak ditemukan.');

  if (!sesi.simulasi) {
    throw new SimulasiError(
      'Sesi ini bukan simulasi, jadi tidak bisa dihapus dari sini. Sesi kandidat sungguhan ' +
        'dibatalkan lewat halaman sesinya, bukan dihapus.',
    );
  }
  if (sesi.createdById !== args.olehId) {
    throw new SimulasiError('Simulasi ini dibuat HRD lain. Hanya pembuatnya yang bisa menghapus.');
  }

  await hapusSesiSimulasi(args.sessionId);
}

/**
 * Satu-satunya cara menghapus sesi simulasi — dipakai tombol Hapus DAN
 * pembersihan otomatis.
 *
 * `simulasi: true` ada di syarat perintah hapusnya sendiri, bukan cuma di
 * pemeriksaan pemanggil: inilah satu-satunya baris kode yang menghapus
 * `test_sessions`, dan id yang salah tidak boleh pernah mengenai sesi kandidat.
 *
 * Attempt, jawaban, waktu bagian, dan baris hasil ikut lewat `onDelete:
 * Cascade`. Baris KANDIDAT tidak ikut cascade (relasinya dari sesi ke kandidat),
 * jadi dihapus terpisah — hanya kalau tidak ada sesi lain yang memakainya.
 * Kandidat simulasi selalu dibuat khusus untuk sesi itu (pengganti "formulir
 * dilewati", atau formulir yang diisi HRD), jadi syarat itu selalu terpenuhi;
 * ia ada untuk berjaga kalau suatu hari tidak.
 */
async function hapusSesiSimulasi(sessionId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const sesi = await tx.testSession.findFirst({
      where: { id: sessionId, simulasi: true },
      select: { candidateId: true },
    });
    if (!sesi) return false;
    const hapus = await tx.testSession.deleteMany({ where: { id: sessionId, simulasi: true } });
    if (hapus.count === 0) return false;
    if (sesi.candidateId) {
      const masihDipakai = await tx.testSession.count({ where: { candidateId: sesi.candidateId } });
      if (masihDipakai === 0) {
        await tx.candidate.delete({ where: { id: sesi.candidateId } });
      }
    }
    return true;
  });
}

/** Paling banyak sekian simulasi dihapus per panggilan — sisanya di panggilan berikutnya. */
const BATAS_BERSIH = 50;

/**
 * Menghapus simulasi SIAPA PUN yang sudah tidak dipakai lebih dari
 * `UMUR_SIMULASI_JAM` (aturannya `simulasiKedaluwarsa()`, murni, `cek:simulasi`).
 *
 * Dipanggil saat halaman Simulasi dibuka, saat simulasi baru dibuat, dan oleh
 * cron harian (`/api/cron/simulasi-bersih`) sebagai jaring pengaman — cron paket
 * Hobby cuma sekali sehari, jadi kalau hanya lewat cron, simulasi bisa bertahan
 * sampai ±48 jam.
 *
 * **Tidak pernah melempar.** Ini pekerjaan rumah tangga: kalau gagal, halaman
 * Simulasi dan pembuatan simulasi tetap harus jalan.
 */
export async function bersihkanSimulasiLama(sekarang = new Date()): Promise<number> {
  try {
    const batasBuat = new Date(sekarang.getTime() - UMUR_SIMULASI_JAM * 3600 * 1000);
    const calon = await prisma.testSession.findMany({
      // Yang dibuat kurang dari 24 jam lalu mustahil kedaluwarsa — saringan murah.
      where: { simulasi: true, createdAt: { lt: batasBuat } },
      orderBy: { createdAt: 'asc' },
      take: BATAS_BERSIH,
      select: {
        id: true,
        createdAt: true,
        startedAt: true,
        completedAt: true,
        lastAccessAt: true,
        attempts: {
          select: {
            startedAt: true,
            submittedAt: true,
            lastHeartbeatAt: true,
            sections: { select: { startedAt: true } },
            responses: { select: { answeredAt: true }, orderBy: { answeredAt: 'desc' }, take: 1 },
          },
        },
      },
    });

    let terhapus = 0;
    for (const s of calon) {
      const jejak = [
        s.createdAt,
        s.startedAt,
        s.completedAt,
        s.lastAccessAt,
        ...s.attempts.flatMap((a) => [
          a.startedAt,
          a.submittedAt,
          a.lastHeartbeatAt,
          ...a.sections.map((x) => x.startedAt),
          ...a.responses.map((r) => r.answeredAt),
        ]),
      ];
      if (!simulasiKedaluwarsa(jejak, sekarang)) continue;
      if (await hapusSesiSimulasi(s.id)) terhapus += 1;
    }
    return terhapus;
  } catch (error) {
    console.error('[simulasi] gagal membersihkan simulasi lama:', error);
    return 0;
  }
}
