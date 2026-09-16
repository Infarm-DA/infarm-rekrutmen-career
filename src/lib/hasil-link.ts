import { JenisSurat } from '@prisma/client';
import { prisma } from './prisma';
import { issueResultToken, rebuildResultLink } from './hasil-token';
import { kirimHasilKeUser } from './mailer';
import { catatKirim } from './pengiriman';
import { sebutanLowongan } from './lowongan';
import {
  LABEL_BAGIAN,
  PERINGATAN_IPSATIF,
  bagianBaru,
  bagianSudahSampai,
  bagianTersedia,
  bolehKirimHasil,
  periksaHari,
  type BagianHasil,
} from './hasil-user';

/**
 * Menerbitkan & mengirimkan tautan hasil ke user departemen pengguna.
 *
 * Aturan yang murni ada di `hasil-user.ts` dan diuji `npm run cek:hasil-user`;
 * yang di sini pelaksanaannya — bagian yang menyentuh database dan mengirim
 * surat.
 *
 * ## Satu tautan, dikirim berkali-kali
 *
 * Inti rancangannya. `terbitkanTautanHasil()` memakai `upsert` pada pasangan
 * (sesi, user): kalau tautannya sudah ada, yang dipakai TAUTAN ITU JUGA — bukan
 * tautan baru yang mematikan yang lama.
 *
 * Bisa begitu karena tanda tangannya HMAC atas `tokenId` yang tersimpan, jadi
 * server bisa menyusunnya ulang kapan saja (`rebuildResultLink`). Itulah yang
 * membedakannya dari undangan tes, yang tanda tangannya memang tidak pernah
 * disimpan dan karena itu "kirim ulang" di sana berarti menerbitkan link baru.
 */

export class HasilLinkError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = 'HasilLinkError';
  }
}

/** Sesi beserta yang dibutuhkan untuk menyusun surat & menilai isinya. */
async function bacaSesi(sessionId: string) {
  const sesi = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      positionId: true,
      candidate: { select: { fullName: true, email: true } },
      invitedEmail: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
      attempts: {
        select: {
          testDefinition: { select: { code: true, name: true } },
          result: { select: { id: true } },
        },
      },
      applications: {
        select: {
          screenings: {
            where: { jenis: 'UJIAN', status: 'SETUJU' },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  });
  if (!sesi) throw new HasilLinkError('Sesi tesnya tidak ditemukan.', 404);
  return sesi;
}

type SesiHasil = Awaited<ReturnType<typeof bacaSesi>>;

/** Bahan untuk aturan murni — dipisah supaya aturannya bisa diuji tanpa database. */
function bahanDari(sesi: SesiHasil) {
  return {
    hasilTes: sesi.attempts
      .filter((a) => a.result)
      .map((a) => ({ kode: a.testDefinition.code, nama: a.testDefinition.name })),
    ujianDijawab: sesi.applications.some((a) => a.screenings.length > 0),
  };
}

export type HasilPengirimanUser = {
  /** Nama user yang dikirimi, untuk kabar di layar. */
  nama: string;
  email: string;
  terkirim: boolean;
  alasan: string | null;
  /** Bagian yang bisa dibaca di tautan sekarang. */
  bagian: BagianHasil[];
  /** Yang baru sejak kiriman terakhir ke orang ini. Kosong = tidak ada yang baru. */
  baru: BagianHasil[];
};

/**
 * Mengirim hasil ke satu user.
 *
 * Tautannya diterbitkan kalau belum ada, dipakai ulang kalau sudah. Kegagalan
 * kirim TIDAK membatalkan penerbitannya: barisnya tetap ada, dan pengiriman
 * ulang dari daftar "Surat belum terkirim" memakai tautan yang sama.
 */
export async function kirimHasilKeSatuUser(args: {
  sessionId: string;
  positionUserId: string;
  hari: number;
  olehId: string;
}): Promise<HasilPengirimanUser> {
  const masalahHari = periksaHari(args.hari);
  if (masalahHari) throw new HasilLinkError(masalahHari);

  const sesi = await bacaSesi(args.sessionId);
  const izin = bolehKirimHasil(bahanDari(sesi));
  if (!izin.boleh) throw new HasilLinkError(izin.alasan);

  const user = await prisma.positionUser.findUnique({
    where: { id: args.positionUserId },
    select: { id: true, nama: true, email: true, positionId: true, isActive: true },
  });
  if (!user) throw new HasilLinkError('User yang dituju tidak ditemukan.', 404);
  if (!user.isActive) {
    throw new HasilLinkError(`${user.nama} sudah dinonaktifkan dari daftar user lowongan ini.`);
  }
  /**
   * User harus milik lowongan sesi ini. Kalau tidak dijaga, satu panggilan
   * langsung ke API bisa mengirimkan hasil psikometri seorang pelamar ke
   * manajer departemen yang sama sekali tidak menangani lowongannya.
   */
  if (!sesi.positionId || user.positionId !== sesi.positionId) {
    throw new HasilLinkError(
      `${user.nama} bukan user pada lowongan kandidat ini. Tambahkan dia di halaman Lowongan kalau memang berhak menerima hasilnya.`,
    );
  }

  const sekarang = new Date();
  const berlakuSampai = new Date(sekarang.getTime() + args.hari * 24 * 60 * 60 * 1000);
  const token = issueResultToken();

  /**
   * `upsert`, bukan `create`: inilah yang membuat pengiriman kedua memakai
   * tautan yang sama. Yang diperbarui saat tautannya sudah ada cuma masa
   * berlakunya — dan `revokedAt` dikosongkan, karena mengirim ulang berarti
   * menghidupkannya kembali dengan sengaja.
   *
   * `tokenId` dari `issueResultToken()` hanya terpakai pada cabang `create`;
   * pada cabang `update` ia dibuang, dan tautan lamanya tetap sah.
   */
  const tautan = await prisma.resultLink.upsert({
    where: {
      testSessionId_positionUserId: {
        testSessionId: sesi.id,
        positionUserId: user.id,
      },
    },
    create: {
      testSessionId: sesi.id,
      positionUserId: user.id,
      email: user.email,
      nama: user.nama,
      tokenId: token.tokenId,
      tokenHash: token.tokenHash,
      tokenVersion: token.tokenVersion,
      expiresAt: berlakuSampai,
      createdById: args.olehId,
    },
    update: { expiresAt: berlakuSampai, revokedAt: null },
    select: { id: true, tokenId: true, email: true, nama: true, lastSentAt: true },
  });

  /**
   * Apa yang BARU sejak kiriman terakhir.
   *
   * Dihitung dari catatan surat yang berhasil, bukan dari kolom "bagian yang
   * sudah dikirim": kolom turunan menyimpang dari sumbernya begitu ada satu
   * jalur yang lupa memperbaruinya. Kalau belum pernah terkirim, semuanya baru.
   */
  const bagian = bagianTersedia(bahanDari(sesi));
  const sudah = tautan.lastSentAt ? await bagianYangSudahDikirim(tautan.id) : [];
  const baru = bagianBaru(bagian, sudah);

  const link = rebuildResultLink(tautan.tokenId);
  const hasil = await kirimHasilKeUser({
    ke: tautan.email,
    nama: tautan.nama,
    namaKandidat: sesi.candidate?.fullName ?? sesi.invitedEmail ?? 'kandidat',
    posisi: sesi.position ? sebutanLowongan(sesi.position) : null,
    link,
    berlakuSampai,
    bagian: bagian.map((b) => LABEL_BAGIAN[b]),
    bagianBaru: baru.map((b) => LABEL_BAGIAN[b]),
    peringatan: PERINGATAN_IPSATIF,
  });

  await catatKirim({
    jenis: JenisSurat.HASIL_KE_USER,
    sasaranId: tautan.id,
    tujuan: tautan.email,
    hasil,
    testSessionId: sesi.id,
  });

  /**
   * `lastSentAt` hanya diisi kalau suratnya BENAR-BENAR terkirim. Kalau gagal,
   * kiriman berikutnya harus tetap terbaca sebagai kiriman pertama — bukan
   * sebagai susulan yang menyebut "ada hasil tambahan" padahal yang pertama
   * tidak pernah sampai.
   */
  if (hasil.terkirim) {
    await prisma.resultLink.update({
      where: { id: tautan.id },
      data: { lastSentAt: new Date() },
    });
  }

  return {
    nama: tautan.nama,
    email: tautan.email,
    terkirim: hasil.terkirim,
    alasan: hasil.terkirim ? null : hasil.alasan,
    bagian,
    baru,
  };
}

/**
 * Bagian yang sudah pernah SAMPAI lewat tautan ini.
 *
 * Diturunkan dari waktu kirim terakhir yang berhasil dibandingkan dengan kapan
 * tiap bagian jadi ada — bukan disimpan sebagai daftar. Penyederhanaannya
 * disengaja dan disebutkan terang-terangan: yang dipakai cuma "sudah pernah
 * terkirim atau belum", jadi kiriman kedua menyebut sebagai baru apa pun yang
 * belum ada saat kiriman pertama berhasil.
 */
async function bagianYangSudahDikirim(resultLinkId: string): Promise<BagianHasil[]> {
  const tautan = await prisma.resultLink.findUnique({
    where: { id: resultLinkId },
    select: {
      lastSentAt: true,
      testSession: {
        select: {
          attempts: { select: { result: { select: { calculatedAt: true } } } },
          applications: {
            select: {
              screenings: {
                where: { jenis: 'UJIAN', status: 'SETUJU' },
                select: { agreedAt: true },
              },
            },
          },
        },
      },
    },
  });
  if (!tautan) return [];

  /**
   * Perhitungannya sendiri ada di `bagianSudahSampai()` — murni, dan dipakai
   * jalur massal juga (16 September 2026). Dua perhitungan untuk satu
   * pertanyaan pasti menyimpang, dan yang menyimpang muncul sebagai user yang
   * menerima surat "ada hasil tambahan" padahal tidak ada tambahan apa pun.
   */
  return bagianSudahSampai({
    lastSentAt: tautan.lastSentAt,
    hasilDihitungPada: tautan.testSession.attempts.map((a) => a.result?.calculatedAt ?? null),
    ujianDijawabPada: tautan.testSession.applications.flatMap((a) =>
      a.screenings.map((s) => s.agreedAt),
    ),
  });
}

/**
 * Bahan untuk mengirim ULANG dari daftar "Surat belum terkirim".
 *
 * Tautannya TIDAK diterbitkan ulang — disusun kembali dari `tokenId` yang
 * tersimpan. Menyimpang dari undangan tes, dan menyimpangnya beralasan: tanda
 * tangan link tes memang tidak bisa disusun ulang, sedangkan yang ini bisa.
 * Menerbitkan yang baru justru merugikan — kalau surat pertama ternyata sampai
 * juga, user memegang dua tautan dan yang satu pasti ada yang lupa dibuka.
 */
export async function tautanHasilUntukKirimUlang(resultLinkId: string) {
  const tautan = await prisma.resultLink.findUnique({
    where: { id: resultLinkId },
    select: {
      id: true,
      tokenId: true,
      nama: true,
      email: true,
      expiresAt: true,
      lastSentAt: true,
      testSession: {
        select: {
          id: true,
          candidate: { select: { fullName: true } },
          invitedEmail: true,
          position: { select: { name: true, jabatan: true, posisi: true } },
          attempts: {
            select: {
              testDefinition: { select: { code: true, name: true } },
              result: { select: { id: true } },
            },
          },
          applications: {
            select: {
              screenings: {
                where: { jenis: 'UJIAN', status: 'SETUJU' },
                select: { id: true },
                take: 1,
              },
            },
          },
        },
      },
    },
  });
  if (!tautan) return null;

  const bagian = bagianTersedia({
    hasilTes: tautan.testSession.attempts
      .filter((a) => a.result)
      .map((a) => ({ kode: a.testDefinition.code, nama: a.testDefinition.name })),
    ujianDijawab: tautan.testSession.applications.some((a) => a.screenings.length > 0),
  });

  return {
    id: tautan.id,
    nama: tautan.nama,
    email: tautan.email,
    namaKandidat:
      tautan.testSession.candidate?.fullName ?? tautan.testSession.invitedEmail ?? 'kandidat',
    posisi: tautan.testSession.position ? sebutanLowongan(tautan.testSession.position) : null,
    link: rebuildResultLink(tautan.tokenId),
    berlakuSampai: tautan.expiresAt,
    bagian,
    testSessionId: tautan.testSession.id,
  };
}
