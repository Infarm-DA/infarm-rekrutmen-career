import { jatahEmailHabis } from './kiriman';
import { JenisSurat, Prisma, ReviewAction } from '@prisma/client';
import { prisma } from './prisma';
import { hasilAttempt } from './hasil-rujukan-baca';
import { issueResultToken, rebuildResultLink } from './hasil-token';
import { kirimHasilKeUser } from './mailer';
import { catatKirim } from './pengiriman';
import { bekukanHasilTautan, hitungBekuPerTautan } from './hasil-beku';
import { aiNyala, ringkasanDisetujui } from './ai/ai-db';
import { sebutanLowongan } from './lowongan';
import {
  BAGIAN_TERIMA,
  LABEL_BAGIAN,
  LABEL_BAGIAN_PENDEK,
  PERINGATAN_IPSATIF,
  sempitkanIzin,
  type TerimaHasil,
  BAGIAN_INTERVIEW,
  HARI_BATAS_LUAR_PENILAI,
  bagianKirimHasil,
  punyaInterview,
  bagianBawaanUser,
  bagianBaru,
  bagianIzin,
  bagianSudahSampai,
  bagianTersedia,
  bolehKirimHasil,
  periksaHari,
  satukanBagianTes,
  satukanTerima,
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

/**
 * Baris screening yang menentukan bagian UJIAN dan PRESCREENING (Tahap H2).
 *
 * Satu select untuk keduanya karena Prisma tidak bisa memilih relasi yang sama
 * dua kali. Yang dibaca CUMA keadaan dan waktunya — isi keputusan prescreening
 * dibaca halaman user dengan select-nya sendiri, dan catatan HRD tidak pernah
 * ikut dari sini.
 */
export const SCREENING_UNTUK_HASIL = {
  where: { jenis: { in: ['UJIAN', 'PRESCREENING', 'PRESCREENING_WA'] } },
  select: { jenis: true, status: true, hasilTinjauan: true, reviewedAt: true, agreedAt: true },
} satisfies Prisma.Application$screeningsArgs;

type BarisScreeningHasil = {
  jenis: string;
  status: string;
  hasilTinjauan: string | null;
  reviewedAt: Date | null;
  agreedAt: Date | null;
};

const ujianDijawab = (s: BarisScreeningHasil) => s.jenis === 'UJIAN' && s.status === 'SETUJU';
const prescreeningDiputuskan = (s: BarisScreeningHasil) =>
  (s.jenis === 'PRESCREENING' || s.jenis === 'PRESCREENING_WA') && s.hasilTinjauan !== null;

/** Sesi beserta yang dibutuhkan untuk menyusun surat & menilai isinya. */
async function bacaSesi(sessionId: string) {
  const sesi = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      positionId: true,
      interviewGuests: true,
      candidate: { select: { fullName: true, email: true } },
      invitedEmail: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
      attempts: {
        select: {
          testDefinition: { select: { code: true, name: true } },
          result: { select: { id: true, calculatedAt: true } },
          // Hasil psikotes lama dipakai (27 Nov 2026): hasilnya milik attempt asal.
          hasilDari: { select: { result: { select: { id: true, calculatedAt: true } } } },
        },
      },
      applications: { select: { applicantName: true, screenings: SCREENING_UNTUK_HASIL } },
    },
  });
  if (!sesi) throw new HasilLinkError('Sesi tesnya tidak ditemukan.', 404);
  return { ...sesi, attempts: sesi.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) };
}

/** Bahan untuk aturan murni — dipisah supaya aturannya bisa diuji tanpa database. */
export function bahanHasilDari(sesi: {
  attempts: { testDefinition: { code: string; name: string }; result: unknown }[];
  applications: { screenings: BarisScreeningHasil[] }[];
}) {
  const screenings = sesi.applications.flatMap((a) => a.screenings);
  return {
    prescreeningDiputuskan: screenings.some(prescreeningDiputuskan),
    hasilTes: sesi.attempts
      .filter((a) => a.result)
      .map((a) => ({ kode: a.testDefinition.code, nama: a.testDefinition.name })),
    ujianDijawab: screenings.some(ujianDijawab),
  };
}

/**
 * Waktu tiap bagian jadi ada — bahan `bagianSudahSampai()`. Satu tempat untuk
 * jalur per kandidat DAN jalur massal, supaya keduanya membaca waktu yang sama.
 */
export function waktuBagianDari(sesi: {
  attempts: { result: { calculatedAt: Date | null } | null }[];
  applications: { screenings: BarisScreeningHasil[] }[];
}) {
  const screenings = sesi.applications.flatMap((a) => a.screenings);
  return {
    prescreeningDiputuskanPada: screenings.filter(prescreeningDiputuskan).map((s) => s.reviewedAt),
    hasilDihitungPada: sesi.attempts.map((a) => a.result?.calculatedAt ?? null),
    ujianDijawabPada: screenings.filter(ujianDijawab).map((s) => s.agreedAt),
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
  /**
   * Bagian yang boleh dibaca user ini lewat tautannya (Tahap H2). Tidak disebut
   * = bawaan dari pengaturan "Terima hasil"-nya. Disaring ke yang TERSEDIA —
   * bagian yang belum ada isinya tidak ikut diizinkan lebih dulu.
   */
  bagian?: BagianHasil[];
}): Promise<HasilPengirimanUser> {
  const masalahHari = periksaHari(args.hari);
  if (masalahHari) throw new HasilLinkError(masalahHari);

  const sesi = await bacaSesi(args.sessionId);
  const izin = bolehKirimHasil(bahanHasilDari(sesi));
  if (!izin.boleh) throw new HasilLinkError(izin.alasan);

  const user = await prisma.positionUser.findUnique({
    where: { id: args.positionUserId },
    select: {
      id: true,
      nama: true,
      email: true,
      positionId: true,
      isActive: true,
      terimaPrescreening: true,
      terimaPsikotes: true,
      terimaUjian: true,
    },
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
      `${user.nama} bukan user pada lowongan kandidat ini. Tambahkan dia di Rincian lowongan kalau memang berhak menerima hasilnya.`,
    );
  }

  /**
   * Bagian yang diizinkan untuk orang ini. Dipilih HRD saat mengirim, atau —
   * kalau tidak disebut — bawaan dari "Terima hasil"-nya. Selalu dipotong ke
   * yang tersedia: izin atas bagian yang belum ada isinya bukan izin yang
   * pernah dilihat siapa pun saat menekan tombolnya.
   */
  const tersedia = bagianTersedia(bahanHasilDari(sesi));
  // Izin gabungan (9i butir 8): psikotes ATAU tes teknis dipilih = keduanya.
  const dipilih = args.bagian ? satukanBagianTes(args.bagian) : null;
  const bagian = dipilih ? tersedia.filter((b) => dipilih.includes(b)) : bagianBawaanUser(user, tersedia);
  if (bagian.length === 0) {
    throw new HasilLinkError(
      `Tidak ada hasil yang dipilih untuk ${user.nama}. Centang minimal satu bagian, atau atur "Terima hasil"-nya di Rincian lowongan.`,
    );
  }

  /**
   * Keadaan tautan SEBELUM ditulis ulang — "apa yang sudah sampai" harus dibaca
   * terhadap izin yang berlaku saat surat terakhir berangkat, bukan izin baru.
   */
  const lama = await prisma.resultLink.findUnique({
    where: { testSessionId_positionUserId: { testSessionId: sesi.id, positionUserId: user.id } },
    select: {
      id: true,
      testSessionId: true,
      lastSentAt: true,
      bagian: true,
      dibekukanPada: true,
      revokedAt: true,
      expiresAt: true,
      berlakuIkutProses: true,
    },
  });
  // Tautan yang sudah memakai pembekuan: "psikotes sudah sampai" dibaca dari
  // salinan yang beku, bukan dari waktu (lihat `bagianSudahSampai()`).
  const beku = lama ? (await hitungBekuPerTautan([lama])).get(lama.id) : undefined;

  const sekarang = new Date();
  // Tautan penilai ("ikut proses") tidak dipendekkan oleh angka hari kiriman
  // hasil: yang menentukan hidupnya proses kandidat, `expiresAt` cuma batas luar.
  const hariBiasa = new Date(sekarang.getTime() + args.hari * 24 * 60 * 60 * 1000);
  // Penilai yang dicabut lalu dikirimi hasil lagi tetap penilai selama masih
  // diundang (B5) — aturannya `bagianKirimHasil()`, murni, `cek:hasil-user`.
  const masihTamu = sesi.interviewGuests.some((e) => e.toLowerCase().trim() === user.email.toLowerCase().trim());
  const { bagian: tersimpanBaru, tetapPenilai } = bagianKirimHasil(
    bagian,
    lama ? { bagian: lama.bagian, dicabut: Boolean(lama.revokedAt) } : null,
    masihTamu,
  );
  const ikutProses = (!lama?.revokedAt || tetapPenilai) && lama?.berlakuIkutProses === true;
  const berlakuSampai = ikutProses && lama && lama.expiresAt > hariBiasa ? lama.expiresAt : hariBiasa;
  const token = issueResultToken();

  /**
   * `upsert`, bukan `create`: inilah yang membuat pengiriman kedua memakai
   * tautan yang sama. Yang diperbarui saat tautannya sudah ada cuma masa
   * berlakunya.
   *
   * `tokenId` dari `issueResultToken()` hanya terpakai pada cabang `create` —
   * KECUALI tautannya pernah DICABUT (H7b, 21 Oktober 2026). Pencabutan terjadi
   * karena user-nya dinonaktifkan, dan mengaktifkannya kembali tidak boleh
   * menghidupkan URL yang sudah ada di surat lamanya: yang dikirim sesudahnya
   * tautan BARU, dan yang lama tetap mati. Jejak bukanya ikut dikosongkan —
   * "sudah dibuka" milik URL yang sudah tidak berlaku.
   */
  const gantiToken = lama?.revokedAt
    ? {
        tokenId: token.tokenId,
        tokenHash: token.tokenHash,
        tokenVersion: token.tokenVersion,
        firstAccessAt: null,
        lastAccessAt: null,
      }
    : {};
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
      bagian,
      createdById: args.olehId,
    },
    // `bagian` ditulis ulang tiap kali dikirim: izinnya mengikuti pilihan HRD
    // yang terakhir, termasuk kalau ia mencabut satu bagian.
    update: {
      expiresAt: berlakuSampai,
      revokedAt: null,
      dicabutOlehId: null,
      bagian: tersimpanBaru,
      // Tautan yang dicabut lalu dikirim ulang kembali jadi tautan biasa —
      // kecuali penilai yang masih diundang (B5).
      ...(lama?.revokedAt && !tetapPenilai ? { berlakuIkutProses: false } : {}),
      ...gantiToken,
    },
    select: { id: true, tokenId: true, email: true, nama: true },
  });

  /**
   * Apa yang BARU sejak kiriman terakhir.
   *
   * Dihitung dari waktu surat terakhir yang berhasil, bukan dari kolom "bagian
   * yang sudah dikirim": kolom turunan menyimpang dari sumbernya begitu ada satu
   * jalur yang lupa memperbaruinya. Kalau belum pernah terkirim, semuanya baru.
   */
  const sudah = lama?.lastSentAt
    ? bagianSudahSampai({
        lastSentAt: lama.lastSentAt,
        ...waktuBagianDari(sesi),
        izin: bagianIzin(lama.bagian),
        psikotesBeku: beku,
      })
    : [];
  const baru = bagianBaru(bagian, sudah);

  const link = rebuildResultLink(tautan.tokenId);
  // Ikut jatah (6 November 2026): batas hosting berlaku per akun. Tertahan = baris
  // GAGAL/JATAH di Surat belum terkirim; `lastSentAt` dan salinan beku tidak berubah.
  const hasil = (await jatahEmailHabis(tautan.nama ?? tautan.email)) ?? await kirimHasilKeUser({
    ke: tautan.email,
    nama: tautan.nama,
    // Tanpa jatuh-balik ke email undangan: kontak kandidat tidak ikut ke user (aturan E).
    namaKandidat: sesi.candidate?.fullName ?? sesi.applications?.[0]?.applicantName ?? 'kandidat',
    posisi: sesi.position ? sebutanLowongan(sesi.position) : null,
    link,
    berlakuSampai,
    ikutProses,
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
    await bekukanSesudahTerkirim(tautan.id, sesi.id, bagian);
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
 * Menonaktifkan user peminta SEKALIGUS mencabut seluruh tautan hasilnya yang
 * masih berlaku (H7b, 21 Oktober 2026 — temuan P1).
 *
 * Sebelum ini menonaktifkan cuma membalik `isActive`, sementara halaman `/u/`
 * hanya membaca tautannya sendiri: orang yang sudah dicabut haknya tetap bisa
 * membuka hasil psikometri yang pernah dikirim kepadanya, selama tautannya
 * belum kedaluwarsa. Satu transaksi, supaya tidak ada keadaan "user nonaktif,
 * tautan masih hidup" walau sesaat.
 *
 * Yang SUDAH kedaluwarsa ikut dicap: kirim ulang memperpanjang `expiresAt`, dan
 * tautan kedaluwarsa yang tidak dicap akan hidup lagi dengan URL lamanya.
 * Mengaktifkan kembali TIDAK memulihkan apa pun — lihat `gantiToken` di
 * `kirimHasilKeSatuUser()`.
 */
export async function nonaktifkanUserPeminta(userId: string, olehId: string): Promise<number> {
  const sekarang = new Date();
  return prisma.$transaction(async (tx) => {
    const user = await tx.positionUser.update({
      where: { id: userId },
      data: { isActive: false },
      select: { nama: true },
    });
    const tautan = await tx.resultLink.findMany({
      where: { positionUserId: userId, revokedAt: null },
      select: { id: true, testSessionId: true },
    });
    if (tautan.length === 0) return 0;
    await tx.resultLink.updateMany({
      where: { id: { in: tautan.map((t) => t.id) } },
      data: { revokedAt: sekarang },
    });
    await tx.reviewLog.createMany({
      data: tautan.map((t) => ({
        testSessionId: t.testSessionId,
        reviewerId: olehId,
        action: ReviewAction.COMMENT,
        note:
          `Link hasil untuk ${user.nama} dicabut karena user itu dinonaktifkan dari lowongan. ` +
          'Mengaktifkannya kembali tidak memulihkan link ini. Hasilnya harus dikirim ulang.',
      })),
    });
    return tautan.length;
  });
}

/**
 * Menyimpan centang "Ikut interview" / "Terima …" satu user peminta, dan —
 * kalau ada izin bagian yang DICABUT — menyempitkan seluruh tautan hasilnya
 * yang belum dicabut, dalam transaksi yang sama (keputusan HRD 22 Oktober 2026,
 * K1 — temuan audit 8 / N2). Aturannya `sempitkanIzin()`.
 *
 * Yang sudah kedaluwarsa ikut disempitkan, alasan yang sama dengan
 * `nonaktifkanUserPeminta()`: kirim ulang dari "Surat belum terkirim" memakai
 * izin yang tersimpan di tautannya. Mencentang kembali hanya mengubah
 * centangnya — tautan lama tidak dilebarkan.
 */
export async function aturUserPeminta(
  userId: string,
  data: Partial<TerimaHasil> & { ikutInterview?: boolean },
  olehId: string,
): Promise<{ disempitkan: number; dicabut: number }> {
  const sekarang = new Date();
  // Izin gabungan (9i butir 8): mencabut "Hasil tes" menyempitkan psikotes DAN tes teknis.
  data = satukanTerima(data);
  return prisma.$transaction(async (tx) => {
    const lama = await tx.positionUser.findUniqueOrThrow({
      where: { id: userId },
      select: { nama: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true },
    });
    await tx.positionUser.update({ where: { id: userId }, data, select: { id: true } });

    const dicabutBagian = (Object.keys(BAGIAN_TERIMA) as (keyof TerimaHasil)[])
      .filter((k) => lama[k] && data[k] === false)
      .map((k) => BAGIAN_TERIMA[k]);
    if (dicabutBagian.length === 0) return { disempitkan: 0, dicabut: 0 };

    const tautan = await tx.resultLink.findMany({
      where: { positionUserId: userId, revokedAt: null },
      select: { id: true, testSessionId: true, bagian: true },
    });
    let disempitkan = 0;
    const sebutan = dicabutBagian.map((b) => LABEL_BAGIAN_PENDEK[b]).join(', ');
    // B2 (audit 18 November 2026): dulu 2 kueri per tautan. Pencabutan sekarang
    // satu updateMany, catatan riwayat satu createMany; hanya yang disempitkan
    // tetap per tautan (sisa bagiannya berbeda-beda).
    const idCabut: string[] = [];
    const log: Prisma.ReviewLogCreateManyInput[] = [];
    for (const t of tautan) {
      const hasil = sempitkanIzin(t.bagian, dicabutBagian);
      if (!hasil.berubah) continue;
      if (hasil.cabut) {
        idCabut.push(t.id);
      } else {
        disempitkan += 1;
        await tx.resultLink.update({ where: { id: t.id }, data: { bagian: hasil.bagian }, select: { id: true } });
      }
      log.push({
          testSessionId: t.testSessionId,
          reviewerId: olehId,
          action: ReviewAction.COMMENT,
          note: hasil.cabut
            ? `Izin ${sebutan} untuk ${lama.nama} dicabut. Link hasilnya tidak menyisakan bagian apa pun dan ikut dicabut.`
            : `Izin ${sebutan} untuk ${lama.nama} dicabut. Bagian itu dihapus dari link hasilnya ` +
              `(tersisa: ${
                hasil.bagian
                  .filter((b): b is BagianHasil => b in LABEL_BAGIAN_PENDEK)
                  .map((b) => LABEL_BAGIAN_PENDEK[b])
                  .join(', ') || 'tidak ada'
              }${punyaInterview(hasil.bagian) ? '; tetap penilai interview' : ''}). ` +
              'Mencentang kembali tidak mengembalikannya. Hasilnya harus dikirim ulang.',
      });
    }
    if (idCabut.length > 0) {
      await tx.resultLink.updateMany({ where: { id: { in: idCabut } }, data: { revokedAt: sekarang } });
    }
    if (log.length > 0) await tx.reviewLog.createMany({ data: log });
    return { disempitkan, dicabut: idCabut.length };
  }, { maxWait: 10_000, timeout: 30_000 });
}

/**
 * Membekukan hasil psikotes yang barusan BENAR-BENAR terkirim (keputusan HRD
 * 21 Oktober 2026) — titik yang sama dengan `lastSentAt`. Psikotes yang tidak
 * diizinkan untuk orang ini tidak dibekukan: ia memang tidak dibacanya, dan
 * akan dibekukan saat suatu hari dikirim dengan izin itu.
 *
 * Kegagalan di sini DITELAN dan dicatat: suratnya sudah berangkat, dan
 * melaporkannya sebagai gagal membuat HRD mengirim ulang surat yang sama.
 */
export async function bekukanSesudahTerkirim(
  resultLinkId: string,
  testSessionId: string,
  bagian: readonly BagianHasil[],
) {
  try {
    if (bagian.includes('PSIKOTES')) {
      await bekukanHasilTautan(prisma, { resultLinkId, testSessionId, sumber: 'KIRIM' });
      // Ringkasan AI (putaran 5): yang DISETUJUI terakhir ikut dibekukan ke tautan ini.
      // Baris disetujui tidak pernah disunting (Ubah = baris baru), jadi /u yang sudah
      // terkirim tidak berubah; perubahan sesudahnya baru ikut kiriman berikutnya.
      const ringkasan = (await aiNyala()) ? await ringkasanDisetujui(testSessionId) : null;
      if (ringkasan) await prisma.resultLink.update({ where: { id: resultLinkId }, data: { ringkasanAiId: ringkasan }, select: { id: true } });
    } else {
      await prisma.resultLink.updateMany({
        where: { id: resultLinkId, dibekukanPada: null },
        data: { dibekukanPada: new Date() },
      });
    }
  } catch (e) {
    console.error('[hasil-beku] gagal membekukan hasil terkirim:', e);
  }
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
      revokedAt: true,
      berlakuIkutProses: true,
      lastSentAt: true,
      bagian: true,
      positionUser: { select: { isActive: true } },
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
              hasilDari: { select: { result: { select: { id: true } } } },
            },
          },
          applications: { select: { screenings: SCREENING_UNTUK_HASIL } },
        },
      },
    },
  });
  if (!tautan) return null;

  // Yang disebut surat ulang = yang tersedia DAN diizinkan tautannya. Surat yang
  // menyebut bagian yang tidak bisa dibuka user membuatnya mencari halaman yang
  // tidak pernah ada.
  const izin = bagianIzin(tautan.bagian);
  const bagian = bagianTersedia(
    bahanHasilDari({ ...tautan.testSession, attempts: tautan.testSession.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) }),
  ).filter((b) => izin.includes(b));

  return {
    id: tautan.id,
    nama: tautan.nama,
    email: tautan.email,
    namaKandidat:
      tautan.testSession.candidate?.fullName ?? tautan.testSession.invitedEmail ?? 'kandidat',
    posisi: tautan.testSession.position ? sebutanLowongan(tautan.testSession.position) : null,
    link: rebuildResultLink(tautan.tokenId),
    berlakuSampai: tautan.expiresAt,
    ikutProses: tautan.berlakuIkutProses && !tautan.revokedAt,
    bagian,
    testSessionId: tautan.testSession.id,
    /**
     * Alasan kiriman ulang DITOLAK, atau null. Tautan yang dicabut — atau milik
     * user yang dinonaktifkan — tidak boleh berangkat lagi dari daftar "Surat
     * belum terkirim": suratnya akan membawa URL yang halamannya menolak, atau
     * lebih buruk, membuka hasil ke orang yang aksesnya sudah dicabut HRD.
     */
    ditolak:
      !tautan.positionUser.isActive || tautan.revokedAt
        ? `${tautan.nama} sudah dinonaktifkan dan link hasilnya dicabut. Aktifkan lagi di Rincian lowongan, lalu kirim dari jendela Tinjau hasil. Linknya akan dibuat baru.`
        : null,
  };
}

// ---------------------------------------------------------------------------
// Lembar Kandidat — tautan penilai interview (Oktober 2026)
// ---------------------------------------------------------------------------

export type LembarPenilai = { tautanId: string; url: string; bagian: BagianHasil[] };

/**
 * Menerbitkan (atau memakai ulang) tautan /u untuk setiap PENILAI interview:
 * user lowongan yang aktif dan tercantum sebagai tamu undangan. Tautannya
 * yang SAMA dengan "Kirim hasil ke user" — satu per kandidat × penerima.
 *
 * - Bagian yang diizinkan = izin lama ∪ "Terima hasil" user itu atas hasil
 *   yang TERSEDIA (keputusan HRD T2), ditambah penanda penilai.
 * - `berlaku_ikut_proses` dinyalakan; `expiresAt` hanya batas luar.
 * - Tautan yang DICABUT tidak dihidupkan lagi dari sini: pencabutan keputusan
 *   orang. Penilai itu menerima undangan tanpa Lembar Kandidat.
 * - Email ketikan bebas tidak punya baris user lowongan, jadi tidak pernah
 *   mendapat tautan.
 *
 * Tidak mengirim surat apa pun; tautannya dimuat di email undangan internal
 * oleh pemanggil. Kegagalan per orang ditelan — undangan tetap berangkat,
 * hanya tanpa tautan untuk orang itu.
 */
export async function siapkanLembarPenilai(
  sessionId: string,
  emailTamu: readonly string[],
  olehId: string,
): Promise<Map<string, LembarPenilai>> {
  const hasil = new Map<string, LembarPenilai>();
  const kecil = [...new Set(emailTamu.map((e) => e.toLowerCase().trim()).filter(Boolean))];
  if (kecil.length === 0) return hasil;
  try {
    const sesi = await bacaSesi(sessionId);
    if (!sesi.positionId) return hasil;
    const users = await prisma.positionUser.findMany({
      where: { positionId: sesi.positionId, isActive: true, email: { in: kecil, mode: 'insensitive' } },
      select: { id: true, nama: true, email: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true },
    });
    const tersedia = bagianTersedia(bahanHasilDari(sesi));
    const sekarang = new Date();
    const batasLuar = new Date(sekarang.getTime() + HARI_BATAS_LUAR_PENILAI * 24 * 3600_000);
    for (const user of users) {
      try {
        const lama = await prisma.resultLink.findUnique({
          where: { testSessionId_positionUserId: { testSessionId: sesi.id, positionUserId: user.id } },
          select: { bagian: true, revokedAt: true, expiresAt: true, lastSentAt: true },
        });
        if (lama?.revokedAt) continue;
        const izinLama = lama ? (lama.bagian.length === 0 && !lama.lastSentAt ? [] : bagianIzin(lama.bagian)) : [];
        const izin = URUTAN_SEMUA.filter((b) => izinLama.includes(b) || bagianBawaanUser(user, tersedia).includes(b));
        const token = issueResultToken();
        const tautan = await prisma.resultLink.upsert({
          where: { testSessionId_positionUserId: { testSessionId: sesi.id, positionUserId: user.id } },
          create: {
            testSessionId: sesi.id,
            positionUserId: user.id,
            email: user.email,
            nama: user.nama,
            tokenId: token.tokenId,
            tokenHash: token.tokenHash,
            tokenVersion: token.tokenVersion,
            expiresAt: batasLuar,
            bagian: [...izin, BAGIAN_INTERVIEW],
            berlakuIkutProses: true,
            createdById: olehId,
          },
          update: {
            bagian: [...izin, BAGIAN_INTERVIEW],
            berlakuIkutProses: true,
            ...(lama && lama.expiresAt < batasLuar ? { expiresAt: batasLuar } : {}),
          },
          select: { id: true, tokenId: true, email: true },
        });
        hasil.set(tautan.email.toLowerCase(), { tautanId: tautan.id, url: rebuildResultLink(tautan.tokenId), bagian: izin });
      } catch (e) {
        console.error('[lembar-kandidat] tautan penilai gagal disiapkan:', user.email, e);
      }
    }
  } catch (e) {
    console.error('[lembar-kandidat] gagal menyiapkan tautan penilai:', e);
  }
  return hasil;
}

const URUTAN_SEMUA: readonly BagianHasil[] = ['PRESCREENING', 'PSIKOTES', 'UJIAN'];

/**
 * Sesudah undangan internal BENAR-BENAR sampai ke seorang penilai: tautannya
 * tercatat terkirim (`lastSentAt`, keadaan "Terkirim, belum dibuka" di panel
 * Kirim hasil), dan hasil yang diizinkan dibekukan — sama dengan kiriman hasil.
 */
export async function tandaiLembarTerkirim(sessionId: string, lembar: LembarPenilai): Promise<void> {
  try {
    await prisma.resultLink.update({ where: { id: lembar.tautanId }, data: { lastSentAt: new Date() } });
    await bekukanSesudahTerkirim(lembar.tautanId, sessionId, lembar.bagian);
  } catch (e) {
    console.error('[lembar-kandidat] gagal menandai terkirim:', e);
  }
}

/**
 * Tombol "Cabut tautan" di panel Kirim hasil (Lembar Kandidat). Penilaian yang
 * sudah diisi tetap tersimpan; mengirim lagi menerbitkan token baru (pola
 * pencabutan H7b), jadi URL lama tetap mati.
 */
export async function cabutTautanHasil(args: { sessionId: string; positionUserId: string; olehId: string }) {
  const tautan = await prisma.resultLink.findUnique({
    where: { testSessionId_positionUserId: { testSessionId: args.sessionId, positionUserId: args.positionUserId } },
    select: { id: true, nama: true, revokedAt: true },
  });
  if (!tautan) throw new HasilLinkError('Link untuk user ini belum pernah dibuat.', 404);
  if (tautan.revokedAt) throw new HasilLinkError(`Link ${tautan.nama} sudah dicabut.`, 409);
  await prisma.$transaction([
    prisma.resultLink.update({
      where: { id: tautan.id },
      data: { revokedAt: new Date(), dicabutOlehId: args.olehId },
    }),
    prisma.reviewLog.create({
      data: {
        testSessionId: args.sessionId,
        testResultId: null,
        reviewerId: args.olehId,
        action: ReviewAction.COMMENT,
        note: `Link Lembar Kandidat untuk ${tautan.nama} dicabut. Penilaian yang sudah diisi tetap tersimpan. Mengirim lagi membuat link baru.`,
      },
    }),
  ]);
  return { nama: tautan.nama };
}
