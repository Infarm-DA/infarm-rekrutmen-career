import { StatusScreening } from '@prisma/client';
import { prisma } from './prisma';
import { ScreeningError, formAktif } from './screening-store';
import {
  buildScreeningLink,
  issueScreeningToken,
  parseScreeningToken,
  sidikNaskah,
  verifyScreeningHash,
  verifyScreeningSignature,
} from './screening-token';
import {
  BATAS_ALASAN_TOLAK,
  periksaIsianKandidat,
  rapikanIsianKandidat,
  type IsianKandidat,
  type MasalahIsian,
  type PilihanLowongan,
} from './screening';

/**
 * Tautan screening: menerbitkan, membuka, dan menerima jawabannya.
 *
 * Terpisah dari `screening-store.ts` karena yang di sana mengurus NASKAH (siapa
 * menyusun, versi mana yang terbit) sementara yang di sini mengurus ORANG
 * (kepada siapa dikirim, siapa sudah menjawab). Keduanya berubah karena sebab
 * yang berbeda: naskah berubah kalau kebijakan berubah, tautan terbit tiap kali
 * ada pelamar lolos CV.
 *
 * Dua hal yang dijaga sepanjang berkas ini:
 *
 *  - **Membuka tautan tidak mengubah apa pun.** Hanya menekan tombol yang
 *    mengubah. Pemindai antivirus dan penyaring spam membuka setiap tautan di
 *    dalam pesan sebelum orangnya sempat membaca; kalau membuka saja sudah
 *    berakibat, satu klik mesin bisa mematikan lamaran orang tanpa ada yang tahu.
 *  - **Sekali dijawab, tidak bisa diubah.** Yang kedua ditolak, bukan ditimpa.
 */

const HARI = 24 * 60 * 60 * 1000;

/** Bawaan masa berlaku tautan. HRD boleh mengubahnya saat menerbitkan. */
export const MASA_BERLAKU_BAWAAN = 7;

export type AlasanTolakTautan =
  | 'TOKEN_TIDAK_SAH'
  | 'TIDAK_DITEMUKAN'
  | 'KEDALUWARSA'
  | 'SUDAH_DIJAWAB'
  | 'FORM_TIDAK_LENGKAP';

const isiTautan = {
  id: true,
  status: true,
  expiresAt: true,
  namaTujuan: true,
  emailTujuan: true,
  teleponTujuan: true,
  namaDiisi: true,
  emailDiisi: true,
  jabatanDiisi: true,
  posisiDiisi: true,
  jawaban: true,
  agreedAt: true,
  declinedAt: true,
  alasanTolak: true,
  tokenHash: true,
  createdAt: true,
  position: { select: { id: true, name: true, jabatan: true, posisi: true } },
  form: {
    select: {
      id: true,
      version: true,
      judul: true,
      naskah: true,
      labelSetuju: true,
      labelTolak: true,
      pesanSelesai: true,
      pertanyaan: {
        orderBy: { sequence: 'asc' },
        select: {
          id: true,
          sequence: true,
          label: true,
          bentuk: true,
          hint: true,
          pilihan: true,
          wajib: true,
        },
      },
    },
  },
} as const;

export type TautanTerbuka = NonNullable<Awaited<ReturnType<typeof cariTautan>>>;

async function cariTautan(tokenId: string) {
  return prisma.screeningSubmission.findUnique({
    where: { tokenId },
    select: isiTautan,
  });
}

// ============================================================
// MENERBITKAN
// ============================================================

export type TerbitkanTautanInput = {
  applicationId?: string | null;
  positionId?: string | null;
  nama?: string | null;
  email?: string | null;
  telepon?: string | null;
  validForDays?: number;
  olehId?: string | null;
};

/**
 * Menerbitkan satu tautan screening.
 *
 * Naskahnya DIBEKUKAN di sini — `formId` disimpan saat tautan dibuat, bukan
 * dibaca ulang saat kandidat membukanya. Kalau dibaca ulang, orang yang menerima
 * tautan hari ini bisa membaca naskah yang baru terbit besok: naskah yang tidak
 * pernah dimaksudkan untuknya, dan yang tidak ada jejaknya pernah berganti.
 *
 * Tautannya HANYA dikembalikan sekali di sini. Yang tersimpan cuma sidiknya,
 * jadi tautan tidak bisa "ditampilkan ulang" — hanya bisa diterbitkan ulang.
 */
export async function terbitkanTautan(input: TerbitkanTautanInput) {
  const form = await formAktif();
  if (!form) {
    throw new ScreeningError(
      'Belum ada form screening yang terbit. Susun dan terbitkan dulu di halaman Form screening — ' +
        'tautan tanpa naskah tidak menyetujui apa pun.',
    );
  }

  const hari = input.validForDays ?? MASA_BERLAKU_BAWAAN;
  if (!Number.isInteger(hari) || hari < 1 || hari > 90) {
    throw new ScreeningError('Masa berlaku tautan harus 1–90 hari.');
  }

  const token = issueScreeningToken();
  const expiresAt = new Date(Date.now() + hari * HARI);

  const dibuat = await prisma.$transaction(async (tx) => {
    // Tautan lama yang belum dijawab dimatikan dengan memajukan masa
    // berlakunya, bukan dihapus: dua tautan hidup untuk satu orang berarti dua
    // jawaban yang sama-sama sah, dan tidak ada layar yang bisa memberi tahu
    // mana yang dimaksud. Barisnya tetap tinggal sebagai jejak bahwa pernah ada
    // tautan yang diterbitkan dan tidak terjawab.
    if (input.applicationId) {
      await tx.screeningSubmission.updateMany({
        where: {
          applicationId: input.applicationId,
          status: StatusScreening.MENUNGGU,
          expiresAt: { gt: new Date() },
        },
        data: { expiresAt: new Date() },
      });
    }

    return tx.screeningSubmission.create({
      data: {
        formId: form.id,
        tokenId: token.tokenId,
        tokenHash: token.tokenHash,
        tokenVersion: token.tokenVersion,
        applicationId: input.applicationId ?? null,
        positionId: input.positionId ?? null,
        namaTujuan: input.nama?.trim() || null,
        emailTujuan: input.email?.trim().toLowerCase() || null,
        teleponTujuan: input.telepon?.trim() || null,
        expiresAt,
        issuedById: input.olehId ?? null,
      },
      select: { id: true, expiresAt: true },
    });
  });

  return {
    id: dibuat.id,
    link: buildScreeningLink(token.publicToken),
    expiresAt: dibuat.expiresAt,
    formVersi: form.version,
  };
}

// ============================================================
// MEMBUKA
// ============================================================

export type HasilBuka =
  | { ok: true; tautan: TautanTerbuka }
  /** Tautan yang sudah dijawab tetap dikembalikan: halamannya perlu menuliskan
   *  kapan dijawabnya, bukan sekadar menolak. Orang yang membuka ulang tautannya
   *  sendiri berhak tahu bahwa jawabannya memang sudah masuk. */
  | { ok: false; alasan: AlasanTolakTautan; tautan?: TautanTerbuka };

/**
 * Membuka tautan. TIDAK mengubah apa pun kecuali catatan akses.
 *
 * Dua hal harus lolos: tanda tangannya sah (tautan tidak dikarang) DAN barisnya
 * ada serta masih hidup. Yang pertama diperiksa lebih dulu supaya tautan
 * karangan tidak sampai menyentuh database.
 */
export async function bukaTautan(publicToken: string): Promise<HasilBuka> {
  const parsed = parseScreeningToken(publicToken);
  if (!parsed) return { ok: false, alasan: 'TOKEN_TIDAK_SAH' };
  if (!verifyScreeningSignature(parsed.tokenId, parsed.signature)) {
    return { ok: false, alasan: 'TOKEN_TIDAK_SAH' };
  }

  const tautan = await cariTautan(parsed.tokenId);
  if (!tautan) return { ok: false, alasan: 'TIDAK_DITEMUKAN' };
  if (!verifyScreeningHash(parsed.signature, tautan.tokenHash)) {
    return { ok: false, alasan: 'TOKEN_TIDAK_SAH' };
  }

  if (tautan.status !== StatusScreening.MENUNGGU) {
    return { ok: false, alasan: 'SUDAH_DIJAWAB', tautan };
  }
  if (tautan.expiresAt.getTime() <= Date.now()) {
    return { ok: false, alasan: 'KEDALUWARSA', tautan };
  }

  return { ok: true, tautan };
}

/**
 * Mencatat bahwa tautannya dibuka. Sengaja tidak menyentuh status.
 *
 * "Belum pernah dibuka" adalah satu-satunya pertanda awal bahwa tautannya tidak
 * sampai — nomornya salah, atau pesannya tidak pernah dibaca. Tanpa catatan ini
 * HRD hanya melihat "belum menjawab", yang mencampur orang yang ragu dengan
 * orang yang tidak pernah menerima apa pun.
 */
export async function catatAkses(id: string) {
  const now = new Date();

  // Dua perintah, karena firstAccessAt hanya boleh ditulis kalau masih kosong
  // dan Prisma tidak punya "isi kalau null" dalam satu perintah. Yang pertama
  // dijalankan lebih dulu supaya kunjungan pertama tidak kehilangan firstAccessAt
  // kalau yang kedua gagal.
  await prisma.screeningSubmission.updateMany({
    where: { id, firstAccessAt: null },
    data: { firstAccessAt: now },
  });
  await prisma.screeningSubmission.updateMany({
    where: { id },
    data: { lastAccessAt: now },
  });
}

// ============================================================
// PILIHAN JENJANG & POSISI
// ============================================================

/**
 * Daftar jenjang jabatan & posisi untuk kotak pilihan di halaman kandidat.
 *
 * Diambil dari lowongan yang AKTIF saja: kandidat memilih dari yang benar-benar
 * dibuka, bukan dari seluruh riwayat lowongan sejak aplikasi ini dipakai.
 *
 * Boleh kosong. Daftar lowongan yang ada sekarang terbentuk dari ketikan bebas
 * di subjek email, dan memecahnya jadi jenjang + posisi hanya bisa dilakukan
 * orang — jadi halaman kandidat harus tetap bisa dibuka sebelum itu selesai.
 */
export async function pilihanLowongan(): Promise<PilihanLowongan> {
  const baris = await prisma.position.findMany({
    where: { isActive: true },
    select: { jabatan: true, posisi: true },
  });

  const rapikan = (nilai: (string | null)[]) =>
    [...new Set(nilai.map((x) => x?.trim()).filter((x): x is string => Boolean(x)))].sort((a, b) =>
      a.localeCompare(b, 'id-ID'),
    );

  return {
    jabatan: rapikan(baris.map((b) => b.jabatan)),
    posisi: rapikan(baris.map((b) => b.posisi)),
  };
}

// ============================================================
// MENJAWAB
// ============================================================

export class JawabanError extends Error {
  constructor(
    message: string,
    readonly masalah: MasalahIsian[] = [],
  ) {
    super(message);
  }
}

export type JejakPenekan = { ip?: string | null; userAgent?: string | null };

/**
 * Kandidat menyetujui naskah dan mengirim jawabannya.
 *
 * Pemeriksaannya dijalankan ulang di sini walau layar sudah memeriksanya.
 * Panggilan langsung ke API tidak melewati satu pun tombol, dan jawaban yang
 * bentuknya tidak dikenal tidak memunculkan error — ia hanya tampil sebagai
 * kotak kosong saat HRD membacanya berminggu-minggu kemudian.
 */
export async function simpanPersetujuan(
  publicToken: string,
  isian: IsianKandidat,
  jejak: JejakPenekan,
) {
  const buka = await bukaTautan(publicToken);
  if (!buka.ok) throw new JawabanError(pesanTolak(buka.alasan));

  const { tautan } = buka;
  const bersih = rapikanIsianKandidat(isian);
  const pilihan = await pilihanLowongan();

  const masalah = periksaIsianKandidat(
    tautan.form.pertanyaan.map((p) => ({
      id: p.id,
      label: p.label,
      bentuk: p.bentuk,
      pilihan: p.pilihan,
      wajib: p.wajib,
    })),
    bersih,
    pilihan,
  );

  if (masalah.length > 0) {
    throw new JawabanError('Ada isian yang belum benar.', masalah);
  }

  // Dijaga dengan syarat status di dalam perintahnya sendiri, bukan dengan
  // memeriksa lebih dulu lalu menulis. Dua kiriman yang datang hampir bersamaan
  // — tombol ditekan dua kali, atau halaman dibuka di dua tab — sama-sama lolos
  // pemeriksaan terpisah, dan yang kedua akan menimpa jawaban pertama tanpa
  // jejak.
  const hasil = await prisma.screeningSubmission.updateMany({
    where: { id: tautan.id, status: StatusScreening.MENUNGGU },
    data: {
      status: StatusScreening.SETUJU,
      namaDiisi: bersih.nama,
      emailDiisi: bersih.email,
      jabatanDiisi: bersih.jabatan || null,
      posisiDiisi: bersih.posisi || null,
      jawaban: bersih.jawaban,
      agreedAt: new Date(),
      agreedIp: jejak.ip?.slice(0, 100) ?? null,
      agreedUserAgent: jejak.userAgent?.slice(0, 300) ?? null,
      naskahHash: sidikNaskah(tautan.form.naskah),
    },
  });

  if (hasil.count === 0) throw new JawabanError(pesanTolak('SUDAH_DIJAWAB'));

  return { pesanSelesai: tautan.form.pesanSelesai };
}

/**
 * Kandidat menyatakan tidak bersedia melanjutkan.
 *
 * Alasannya teks bebas dan boleh kosong. Daftar alasan baku untuk tahap ini
 * belum ditetapkan HRD, dan mengarang pilihannya berarti mengarang data
 * rekrutmen — angka "separuh menolak karena X" yang X-nya kita sendiri yang
 * menyusun tidak menjawab apa pun.
 */
export async function simpanPenolakan(
  publicToken: string,
  alasan: string | null,
  jejak: JejakPenekan,
) {
  const buka = await bukaTautan(publicToken);
  if (!buka.ok) throw new JawabanError(pesanTolak(buka.alasan));

  const hasil = await prisma.screeningSubmission.updateMany({
    where: { id: buka.tautan.id, status: StatusScreening.MENUNGGU },
    data: {
      status: StatusScreening.TIDAK_BERSEDIA,
      declinedAt: new Date(),
      alasanTolak: alasan?.trim().slice(0, BATAS_ALASAN_TOLAK) || null,
      agreedIp: jejak.ip?.slice(0, 100) ?? null,
      agreedUserAgent: jejak.userAgent?.slice(0, 300) ?? null,
    },
  });

  if (hasil.count === 0) throw new JawabanError(pesanTolak('SUDAH_DIJAWAB'));
}

// ============================================================
// KALIMAT UNTUK LAYAR
// ============================================================

/**
 * Yang dibaca kandidat saat tautannya tidak bisa dipakai.
 *
 * Sengaja tidak menyebut sebabnya secara teknis: orang yang menerima tautan
 * tidak bisa berbuat apa pun dengan "tanda tangan tidak sah", dan yang dia
 * butuhkan cuma tahu harus menghubungi siapa.
 */
export function pesanTolak(alasan: AlasanTolakTautan): string {
  switch (alasan) {
    case 'TOKEN_TIDAK_SAH':
      return 'Tautan ini tidak lengkap atau tidak sah. Pastikan Anda membuka seluruh tautan yang dikirim tim rekrutmen Infarm.';
    case 'TIDAK_DITEMUKAN':
      return 'Tautan ini tidak ditemukan. Silakan hubungi tim rekrutmen Infarm.';
    case 'KEDALUWARSA':
      return 'Masa berlaku tautan ini sudah habis. Silakan hubungi tim rekrutmen Infarm kalau Anda masih berminat.';
    case 'SUDAH_DIJAWAB':
      return 'Jawaban Anda sudah kami terima. Isian yang sudah dikirim tidak bisa diubah dari halaman ini.';
    case 'FORM_TIDAK_LENGKAP':
      return 'Form screening belum siap dipakai. Silakan hubungi tim rekrutmen Infarm.';
  }
}
