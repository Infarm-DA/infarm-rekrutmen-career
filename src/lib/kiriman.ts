/**
 * Penyimpanan template kiriman dan teks yang benar-benar terkirim
 * (20 Oktober 2026). Aturannya di `template-kiriman.ts` (murni).
 *
 * Dipakai jendela kirim (`_ui/JendelaKirim.tsx`) lewat `api/hrd/kiriman`, dan
 * oleh "Kirim ulang" di halaman Surat belum terkirim — supaya surat yang dikirim
 * ulang berbunyi persis seperti yang dulu ditinjau HRD, bukan naskah bawaan.
 */

import {
  JenisKiriman as JenisKirimanDb,
  Prisma,
  ReviewAction,
  SaluranKiriman as SaluranKirimanDb,
  SessionStatus,
  StatusKiriman,
  StatusScreening,
} from '@prisma/client';
import { prisma } from './prisma';
import { rebuildCandidateLink } from './candidate-token';
import { rebuildScreeningLink } from './screening-token';
import { pasangTautan } from './naskah-undangan';
import { bacaNomor } from './whatsapp';
import { sebutanPosisi } from './lowongan';
import { sidikLink, tandaiLinkBaruSampai } from './sessions';
import { bacaTabSatuLamaran } from './hitung-tab';
import { tabLamaranLabel } from './labels';
import type { TabLamaran } from './tahap';
import {
  BATAS_EMAIL_SEKALI,
  cakupanTemplate,
  kunciSasaran,
  naskahBawaan,
  periksaTemplateKiriman,
  type JenisKiriman,
  type SaluranKiriman,
} from './template-kiriman';

export class KirimanError extends Error {}

export type TemplateTerpilih = {
  perihal: string | null;
  isi: string;
  /**
   * Dari mana teksnya. Jendela kirim MENYEBUTNYA — keputusan HRD bagian 6:
   * lowongan yang belum punya template sendiri memakai template umum, dan
   * jendela kirim mengatakan itu.
   */
  sumber: 'LOWONGAN' | 'UMUM' | 'BAWAAN';
};

/**
 * Template yang berlaku untuk satu jenis × saluran × lowongan: milik lowongan
 * itu, kalau tidak ada template umum, kalau tidak ada naskah bawaan di kode.
 */
export async function templateUntuk(t: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  tahap: string | null;
  positionId: string | null;
  adaSow?: boolean;
}): Promise<TemplateTerpilih> {
  // Cakupan menentukan kunci yang dicari (Tahap H3): psikotes & penolakan
  // hanya umum — baris per lowongan yang mungkin tertinggal dari sebelum H3
  // tidak dibaca, supaya yang tampil di halaman Template pesan memang yang
  // terkirim. Prescreening WA hanya per lowongan.
  const cakupan = cakupanTemplate(t.jenis);
  const kunci = [
    ...(t.positionId && cakupan !== 'UMUM' ? [kunciSasaran({ ...t })] : []),
    ...(cakupan !== 'LOWONGAN' ? [kunciSasaran({ ...t, positionId: null })] : []),
  ];
  const baris = await prisma.templateKiriman.findMany({
    where: { sasaran: { in: kunci } },
    select: { sasaran: true, perihal: true, isi: true, positionId: true },
  });
  const milikLowongan = baris.find((b) => b.positionId !== null);
  const umum = baris.find((b) => b.positionId === null);
  const pakai = milikLowongan ?? umum;
  if (pakai) {
    return { perihal: pakai.perihal, isi: pakai.isi, sumber: pakai.positionId ? 'LOWONGAN' : 'UMUM' };
  }
  return { ...naskahBawaan(t), sumber: 'BAWAAN' };
}

/**
 * `TestDefinition.name` seluruh test — bahan tambahan pemeriksa nama asli tes
 * (`periksaTemplateKiriman()` menerima daftarnya, karena ia murni). Gagal
 * membaca = daftar kosong; `NAMA_ASLI_TES` di `nama-tes.ts` tetap menjaga.
 */
export async function namaTesDb(): Promise<string[]> {
  try {
    const baris = await prisma.testDefinition.findMany({ select: { name: true } });
    return baris.map((b) => b.name);
  } catch {
    return [];
  }
}

/**
 * Menyimpan template — halaman Template pesan DAN pilihan "perbarui template …"
 * di jendela kirim. Diperiksa dengan pemeriksa yang SAMA dengan saat kirim,
 * jadi template yang tersimpan selalu bisa dikirim. Yang hanya diperingatkan
 * tetap tersimpan; peringatannya dikembalikan supaya layar bisa
 * mengatakannya.
 *
 * `positionId` mengikuti `cakupanTemplate()`: wajib null untuk psikotes &
 * penolakan (template umum), wajib terisi untuk prescreening WhatsApp.
 */
export async function simpanTemplate(t: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  positionId: string | null;
  perihal: string | null;
  isi: string;
  olehId: string;
},
  /** Transaksi pemanggil — template prescreening WA bisa memindahkan kandidat (M2a). */
  db: Prisma.TransactionClient = prisma,
): Promise<{ peringatan: string[] }> {
  const cakupan = cakupanTemplate(t.jenis);
  if (cakupan === 'UMUM' && t.positionId) {
    throw new KirimanError('Template ini satu untuk semua lowongan — simpan sebagai template umum.');
  }
  if (cakupan === 'LOWONGAN' && !t.positionId) {
    throw new KirimanError('Template prescreening WhatsApp selalu milik satu lowongan — tidak ada template umum.');
  }
  // Versi WhatsApp undangan interview tinggal di wa_templates (beberapa variasi).
  if (t.jenis === 'UNDANGAN_INTERVIEW' && t.saluran !== 'EMAIL') {
    throw new KirimanError('Template undangan interview di sini hanya versi email — versi WhatsApp disusun di daftar variasinya.');
  }
  const tautanSow =
    t.jenis === 'PRESCREENING_WA' && t.positionId
      ? ((await prisma.position.findUnique({ where: { id: t.positionId }, select: { sowUrl: true } }))?.sowUrl ?? null)
      : undefined;
  const hasil = periksaTemplateKiriman(t, { tautanSow, namaTesTambahan: await namaTesDb() });
  if (hasil.tolak.length > 0) throw new KirimanError(hasil.tolak.join(' '));
  const sasaran = kunciSasaran({ ...t, tahap: null });
  const data = {
    jenis: t.jenis as JenisKirimanDb,
    saluran: t.saluran as SaluranKirimanDb,
    tahap: null,
    positionId: t.positionId,
    perihal: t.saluran === 'EMAIL' ? (t.perihal ?? '').trim() : null,
    isi: t.isi.replace(/\r\n/g, '\n').trimEnd(),
    diubahOlehId: t.olehId,
  };
  await db.templateKiriman.upsert({
    where: { sasaran },
    create: { sasaran, ...data },
    update: data,
  });
  return { peringatan: hasil.peringatan };
}

/** Satu template tersimpan, untuk halaman Template pesan. */
export type TemplatePesanTersimpan = {
  saluran: SaluranKiriman;
  positionId: string | null;
  perihal: string | null;
  isi: string;
  /** ISO. Kapan terakhir diubah. */
  diubahPada: string;
  /** Nama akun yang terakhir mengubah; null kalau akunnya sudah tidak ada. */
  diubahOleh: string | null;
};

/**
 * Template satu jenis yang BERLAKU — hanya baris yang memang dibaca
 * `templateUntuk()` menurut `cakupanTemplate()`. Baris per lowongan psikotes
 * yang tertinggal dari sebelum Tahap H3 tidak ditampilkan, karena tidak
 * terkirim ke siapa pun.
 *
 * `diubahOlehId` tidak punya relasi di skema; namanya dicari dengan satu
 * kueri sendiri.
 */
export async function daftarTemplatePesan(jenis: JenisKiriman): Promise<TemplatePesanTersimpan[]> {
  const cakupan = cakupanTemplate(jenis);
  const baris = await prisma.templateKiriman.findMany({
    where: {
      jenis: jenis as JenisKirimanDb,
      ...(cakupan === 'UMUM' ? { positionId: null } : cakupan === 'LOWONGAN' ? { positionId: { not: null } } : {}),
    },
    select: { sasaran: true, saluran: true, positionId: true, perihal: true, isi: true, updatedAt: true, diubahOlehId: true },
  });
  // Baris lama per tahap (sebelum 21 Oktober 2026) punya kunci yang tidak
  // dicari siapa pun lagi — saring lewat kuncinya, bukan lewat kolom `tahap`.
  const berlaku = baris.filter(
    (b) => b.sasaran === kunciSasaran({ jenis, saluran: b.saluran, tahap: null, positionId: b.positionId }),
  );
  const ids = [...new Set(berlaku.map((b) => b.diubahOlehId).filter((x): x is string => Boolean(x)))];
  const pengguna = ids.length
    ? await prisma.hrdUser.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const namaDari = new Map(pengguna.map((p) => [p.id, p.name]));
  return berlaku.map((b) => ({
    saluran: b.saluran,
    positionId: b.positionId,
    perihal: b.perihal,
    isi: b.isi,
    diubahPada: b.updatedAt.toISOString(),
    diubahOleh: b.diubahOlehId ? (namaDari.get(b.diubahOlehId) ?? null) : null,
  }));
}

/**
 * Membuang template satu lowongan (20 Oktober 2026, siang). Untuk
 * prescreening WhatsApp: lowongan yang memasang soal prescreening tetap
 * memakainya dan kandidat barunya tertahan di Lolos CV; yang tidak memasang
 * apa pun berhenti memakai prescreening (`memakaiPrescreening()`, H7b).
 * Tombolnya di halaman Template pesan → Prescreening (WA), dan layar
 * mengatakan akibat itu sebelum ditekan.
 */
export async function hapusTemplateLowongan(
  t: { jenis: JenisKiriman; saluran: SaluranKiriman; positionId: string },
  /** Transaksi pemanggil (M2a). */
  db: Prisma.TransactionClient = prisma,
) {
  await db.templateKiriman.deleteMany({ where: { sasaran: kunciSasaran({ ...t, tahap: null }) } });
}

/**
 * Mencatat teks yang dikirim ke satu kandidat. `isi` WAJIB masih memuat
 * `{{link}}` — lihat `KirimanKandidat` di skema.
 *
 * TIDAK PERNAH MELEMPAR, alasan yang sama dengan `catatKirim()`: pencatatan
 * yang gagal tidak boleh membatalkan pengiriman yang sudah terjadi.
 *
 * Mengembalikan id barisnya, atau null kalau gagal (H7b): butir antrean
 * WhatsApp dirujuk lewat id itu sejak saat disiapkan.
 */
export async function catatKiriman(k: {
  applicationId: string;
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  tahap?: string | null;
  tujuan: string | null;
  perihal: string | null;
  isi: string;
  status: StatusKiriman;
  olehId: string | null;
  testSessionId?: string | null;
  screeningId?: string | null;
  sidikLink?: string | null;
}): Promise<string | null> {
  try {
    const baris = await prisma.kirimanKandidat.create({
      data: {
        applicationId: k.applicationId,
        jenis: k.jenis as JenisKirimanDb,
        saluran: k.saluran as SaluranKirimanDb,
        tahap: k.tahap ?? null,
        tujuan: k.tujuan,
        perihal: k.perihal,
        isi: k.isi,
        status: k.status,
        olehId: k.olehId,
        testSessionId: k.testSessionId ?? null,
        screeningId: k.screeningId ?? null,
        sidikLink: k.sidikLink ?? null,
      },
      select: { id: true },
    });
    return baris.id;
  } catch (error) {
    console.error('[kiriman] gagal mencatat teks kiriman:', error);
    return null;
  }
}

/**
 * Sidik link yang BERLAKU sekarang untuk sesi tes / tautan screening — dicatat
 * pada butir antrean saat disiapkan, dan dibandingkan lagi saat dibuka (H7b).
 * Satu rumus (`sidikLink()` di `sessions.ts`) untuk kedua jenis.
 */
export async function sidikSaatIni(k: {
  testSessionId?: string | null;
  screeningId?: string | null;
}): Promise<string | null> {
  if (k.testSessionId) {
    const s = await prisma.testSession.findUnique({ where: { id: k.testSessionId }, select: { tokenHash: true } });
    return s ? sidikLink(s.tokenHash) : null;
  }
  if (k.screeningId) {
    const t = await prisma.screeningSubmission.findUnique({ where: { id: k.screeningId }, select: { tokenHash: true } });
    return t?.tokenHash ? sidikLink(t.tokenHash) : null;
  }
  return null;
}

/**
 * Teks email terakhir yang dikirim ke satu sasaran — untuk "Kirim ulang" di
 * Surat belum terkirim. Null kalau suratnya dulu dikirim sebelum pencatatan ini
 * ada; pemanggilnya lalu memakai naskah bawaan seperti sebelumnya.
 */
export async function teksEmailTerakhir(k: {
  applicationId: string;
  jenis: JenisKiriman;
  screeningId?: string;
  testSessionId?: string;
}): Promise<{ perihal: string; isi: string } | null> {
  const baris = await prisma.kirimanKandidat.findFirst({
    where: {
      applicationId: k.applicationId,
      jenis: k.jenis as JenisKirimanDb,
      saluran: SaluranKirimanDb.EMAIL,
      ...(k.screeningId ? { screeningId: k.screeningId } : {}),
      ...(k.testSessionId ? { testSessionId: k.testSessionId } : {}),
    },
    orderBy: { pada: 'desc' },
    select: { perihal: true, isi: true },
  });
  if (!baris || !baris.perihal) return null;
  return { perihal: baris.perihal, isi: baris.isi };
}

/** Status kiriman dari hasil `mailer.ts`. Surat yang dimatikan BUKAN kegagalan. */
export function statusDariHasil(h: { terkirim: boolean; sebab?: string }): StatusKiriman {
  if (h.terkirim) return StatusKiriman.TERKIRIM;
  return h.sebab === 'DIMATIKAN' ? StatusKiriman.DIMATIKAN : StatusKiriman.GAGAL;
}

/**
 * Jatah email kiriman per jam (20 Oktober 2026, sementara — antrean per jam
 * menyusul di Tahap 5). Layar sudah menolak lebih dari `BATAS_EMAIL_SEKALI`
 * penerima sekaligus; yang ini penjaga di server, karena pengiriman berangkat
 * satu permintaan per kandidat dan server tidak pernah melihat "sekaligus".
 *
 * Yang dihitung baris `kiriman_kandidat` lewat email yang benar-benar dicoba
 * (terkirim atau gagal) dalam 60 menit terakhir, dari akun mana pun — batas
 * hosting dipakai bersama. Surat lain (undangan interview, hasil ke user) tidak
 * tercatat di sini, jadi angka ini batas bawah, bukan sisa jatah sebenarnya.
 *
 * Diperiksa SEBELUM apa pun ditulis: kandidat yang ditolak di sini tidak
 * kehilangan apa-apa — tautannya belum terbit, statusnya belum berubah.
 */
export async function periksaJatahEmail(): Promise<void> {
  const sejak = new Date(Date.now() - 60 * 60 * 1000);
  const terpakai = await prisma.kirimanKandidat.count({
    where: {
      saluran: SaluranKirimanDb.EMAIL,
      status: { in: [StatusKiriman.TERKIRIM, StatusKiriman.GAGAL] },
      pada: { gte: sejak },
    },
  });
  if (terpakai >= BATAS_EMAIL_SEKALI) {
    throw new KirimanError(
      `Sudah ${terpakai} email dikirim dalam satu jam terakhir — batasnya ${BATAS_EMAIL_SEKALI} ` +
        `(batas kirim hosting 200 per jam, dipakai bersama sistem Infarm lain). ` +
        `Coba lagi nanti, atau kirim lewat antrean WhatsApp.`,
    );
  }
}

/** Butir antrean WhatsApp yang disusun ulang dari database — TANPA tautan. */
export type ButirAntreanTersimpan = {
  kirimanId: string;
  lamaranId: string;
  nama: string;
  posisi: string | null;
  jenis: JenisKiriman;
  tahap: string | null;
  e164: string;
  tampil: string;
};

/** Butir yang dikenal layar tapi sudah tidak layak — disebut beserta alasannya. */
export type ButirDilewati = { kirimanId: string; nama: string; alasan: string };

/** Berapa lama antrean yang belum dibuka masih ditawarkan untuk dilanjutkan. */
const UMUR_ANTREAN_HARI = 7;

const selectKirimanAntrean = {
  id: true,
  applicationId: true,
  jenis: true,
  tahap: true,
  tujuan: true,
  isi: true,
  status: true,
  pada: true,
  olehId: true,
  testSessionId: true,
  screeningId: true,
  sidikLink: true,
  judulTemplate: true,
  application: {
    select: {
      applicantName: true,
      applicantEmail: true,
      positionApplied: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
    },
  },
} satisfies Prisma.KirimanKandidatSelect;

type BarisAntrean = Prisma.KirimanKandidatGetPayload<{ select: typeof selectKirimanAntrean }>;

/**
 * Penanda `kiriman_kandidat.tahap` untuk kiriman link psikotes BARU sesudah
 * paket satu kandidat disesuaikan (keputusan HRD 21 Oktober 2026). Kolom
 * `tahap` dipakai karena jenis kirimannya tetap PSIKOTES — template dan
 * pemeriksanya sama persis — dan tidak ada kolom baru yang perlu dimigrasi.
 */
export const TAHAP_LINK_BARU = 'LINK_BARU';

/**
 * Tab tempat kandidat HARUS berada supaya butir jenis ini masih masuk akal.
 * Dibaca dengan `bacaTabSatuLamaran()` — aturan corong yang sama dengan tabel,
 * jadi yang ditolak, mengundurkan diri, dicadangkan, atau dibuka lagi sesudah
 * butirnya disiapkan langsung gugur, tanpa daftar status kedua di sini.
 */
const TAB_BUTIR: Record<JenisKirimanDb, TabLamaran> = {
  PSIKOTES: 'PSIKOTES',
  PRESCREENING: 'LOLOS_CV',
  PRESCREENING_WA: 'LOLOS_CV',
  PENOLAKAN: 'TIDAK_LOLOS',
  // Email saja, tidak pernah masuk antrean WhatsApp — pengisi tipe.
  UNDANGAN_INTERVIEW: 'INTERVIEW',
};

type Kelayakan =
  | { ok: true; tokenId: string | null; sesiId: string | null }
  | { ok: false; alasan: string };

const fmtJam = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { timeStyle: 'short', dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(d);

/**
 * Masih boleh dibuka atau tidak — SATU pemeriksa untuk memuat antrean, menyiapkan
 * satu butir, dan mencatat "dibuka" (H7b, 21 Oktober 2026; temuan S1, S2, S3,
 * I3). Setiap penolakan membawa alasan yang bisa dibaca HRD.
 *
 * Urutannya: milik akun ini → umur → sudah dibuka siapa pun → tab kandidat
 * sekarang → tautannya masih hidup → linknya belum diganti. Mengirim tautan
 * mati, atau pesan kedua ke orang yang sama, lebih buruk daripada tidak
 * mengirim apa pun.
 */
async function periksaButir(b: BarisAntrean, olehId: string, sekarang = new Date()): Promise<Kelayakan> {
  if (b.status !== StatusKiriman.DISIAPKAN_WA) return { ok: false, alasan: 'Butir antrean tidak ditemukan.' };
  if (b.olehId !== olehId) {
    return { ok: false, alasan: 'Butir ini disiapkan akun HRD lain — antrean adalah pekerjaan orang yang menyiapkannya.' };
  }
  if (b.pada.getTime() < sekarang.getTime() - UMUR_ANTREAN_HARI * 24 * 60 * 60 * 1000) {
    return { ok: false, alasan: `Disiapkan lebih dari ${UMUR_ANTREAN_HARI} hari lalu — kirim ulang dari tabnya.` };
  }

  const dibuka = await prisma.kirimanKandidat.findFirst({
    where: {
      applicationId: b.applicationId,
      jenis: b.jenis,
      saluran: SaluranKirimanDb.WHATSAPP,
      status: StatusKiriman.DIBUKA_WA,
      pada: { gte: b.pada },
    },
    orderBy: { pada: 'desc' },
    select: { pada: true, olehId: true },
  });
  if (dibuka) {
    const oleh = dibuka.olehId
      ? (await prisma.hrdUser.findUnique({ where: { id: dibuka.olehId }, select: { name: true } }))?.name
      : null;
    return { ok: false, alasan: `Sudah dibuka ${oleh ?? 'HRD lain'} pada ${fmtJam(dibuka.pada)} — jangan dikirim dua kali.` };
  }

  const posisiTab = await bacaTabSatuLamaran(b.applicationId, sekarang);
  if (!posisiTab) return { ok: false, alasan: 'Lamarannya sudah tidak ada.' };
  const harus = TAB_BUTIR[b.jenis];
  if (posisiTab.tab !== harus) {
    return {
      ok: false,
      alasan: `Kandidat ini sekarang di tab ${tabLamaranLabel[posisiTab.tab].text}, bukan ${tabLamaranLabel[harus].text} — pesan ini tidak dikirim.`,
    };
  }

  if (b.jenis === JenisKirimanDb.PRESCREENING_WA) {
    const pre = posisiTab.lamaran.prescreening;
    if (pre && (!pre.lewatWa || pre.hasilTinjauan)) {
      return { ok: false, alasan: 'Keputusan prescreening kandidat ini sudah dicatat, atau ia memegang tautan aplikasi.' };
    }
    return { ok: true, tokenId: null, sesiId: null };
  }

  if (b.jenis === JenisKirimanDb.PSIKOTES) {
    if (!b.testSessionId) return { ok: false, alasan: 'Butir ini tidak menunjuk sesi tes mana pun.' };
    const sesi = await prisma.testSession.findUnique({
      where: { id: b.testSessionId },
      select: { tokenId: true, tokenHash: true, status: true, expiresAt: true },
    });
    if (!sesi) return { ok: false, alasan: 'Sesi tesnya sudah tidak ada.' };
    if (sesi.expiresAt <= sekarang) {
      return { ok: false, alasan: 'Link tesnya sudah kedaluwarsa — buka kembali sesinya dulu.' };
    }
    /**
     * Link BARU sesudah paket tes disesuaikan (21 Oktober 2026): kandidatnya
     * mungkin sudah membuka link LAMA dan mulai mengerjakan — justru dia yang
     * paling perlu menerima link barunya. Butir biasa tetap hanya selagi belum
     * dibuka kandidat (sampai lewat jalan lain).
     */
    const statusLayak: SessionStatus[] =
      b.tahap === TAHAP_LINK_BARU
        ? [SessionStatus.PENDING, SessionStatus.PROFILE_COMPLETED, SessionStatus.IN_PROGRESS]
        : [SessionStatus.PENDING];
    if (!statusLayak.includes(sesi.status)) {
      return { ok: false, alasan: 'Link tesnya sudah dibuka kandidat, selesai, atau dibatalkan.' };
    }
    if (b.sidikLink && b.sidikLink !== sidikLink(sesi.tokenHash)) {
      return { ok: false, alasan: 'Link tesnya sudah diganti sesudah butir ini disiapkan — pakai butir link baru.' };
    }
    return { ok: true, tokenId: sesi.tokenId, sesiId: b.testSessionId };
  }

  if (b.jenis === JenisKirimanDb.PRESCREENING) {
    if (!b.screeningId) return { ok: false, alasan: 'Butir ini tidak menunjuk tautan prescreening mana pun.' };
    const t = await prisma.screeningSubmission.findUnique({
      where: { id: b.screeningId },
      select: { tokenId: true, tokenHash: true, status: true, expiresAt: true },
    });
    if (!t || !t.tokenId) return { ok: false, alasan: 'Tautan prescreeningnya sudah tidak ada.' };
    if (t.status !== StatusScreening.MENUNGGU) return { ok: false, alasan: 'Tautan prescreeningnya sudah dijawab.' };
    if (t.expiresAt <= sekarang) return { ok: false, alasan: 'Tautan prescreeningnya sudah kedaluwarsa.' };
    if (b.sidikLink && t.tokenHash && b.sidikLink !== sidikLink(t.tokenHash)) {
      return { ok: false, alasan: 'Tautan prescreeningnya sudah diganti sesudah butir ini disiapkan.' };
    }
    return { ok: true, tokenId: t.tokenId, sesiId: null };
  }

  // PENOLAKAN — tanpa tautan; cukup kandidatnya masih di Tidak lolos.
  return { ok: true, tokenId: null, sesiId: null };
}

function namaButir(b: BarisAntrean): string {
  return b.application.applicantName ?? b.application.applicantEmail;
}

/**
 * Antrean WhatsApp milik satu akun yang belum selesai dibuka — selalu dibaca
 * dari `kiriman_kandidat` (20 Oktober 2026; sejak H7b juga tiap kali jendela
 * antrean dibuka, bukan dari memori layar).
 *
 * Per pasangan lamaran × jenis, yang dihitung baris DISIAPKAN_WA terakhir milik
 * akun ini; layak-tidaknya diperiksa `periksaButir()`.
 *
 * `kenal` = id butir yang sedang dipegang layar. Yang di antaranya sudah tidak
 * layak dikembalikan sebagai `dilewati` beserta alasannya — butir yang hilang
 * diam-diam dari antrean terbaca seperti sudah dikirim.
 *
 * Tautannya TIDAK ikut di sini — tautan yang ikut dimuat bersama daftar terbaca
 * dari sumber halaman oleh siapa pun yang kebetulan membukanya. Ia disusun ulang
 * per butir lewat `tautanAntrean()`, saat tombolnya ditekan.
 *
 * Tidak pernah melempar: fitur ini tambahan, dan halaman Progress rekrutmen tidak
 * boleh ikut gagal karenanya.
 */
export async function antreanTersimpan(
  olehId: string,
  kenal: readonly string[] = [],
): Promise<{ butir: ButirAntreanTersimpan[]; dilewati: ButirDilewati[] }> {
  try {
    const sekarang = new Date();
    const sejak = new Date(sekarang.getTime() - UMUR_ANTREAN_HARI * 24 * 60 * 60 * 1000);
    const baris = await prisma.kirimanKandidat.findMany({
      where: {
        saluran: SaluranKirimanDb.WHATSAPP,
        status: StatusKiriman.DISIAPKAN_WA,
        olehId,
        OR: [{ pada: { gte: sejak } }, ...(kenal.length > 0 ? [{ id: { in: [...kenal] } }] : [])],
      },
      orderBy: { pada: 'asc' },
      select: selectKirimanAntrean,
    });

    // Urutan naik: yang disiapkan belakangan menggantikan yang lama untuk
    // pasangan lamaran × jenis yang sama.
    const terakhir = new Map<string, BarisAntrean>();
    const tergantikan: BarisAntrean[] = [];
    for (const b of baris) {
      const kunci = `${b.applicationId}|${b.jenis}`;
      const lama = terakhir.get(kunci);
      if (lama) tergantikan.push(lama);
      terakhir.set(kunci, b);
    }

    const butir: ButirAntreanTersimpan[] = [];
    const dilewati: ButirDilewati[] = [];
    const kenalSet = new Set(kenal);
    for (const b of tergantikan) {
      if (kenalSet.has(b.id)) {
        dilewati.push({ kirimanId: b.id, nama: namaButir(b), alasan: 'Sudah digantikan butir yang lebih baru.' });
      }
    }
    for (const b of terakhir.values()) {
      const nomor = bacaNomor(b.tujuan);
      const layak: Kelayakan = nomor.ok ? await periksaButir(b, olehId, sekarang) : { ok: false, alasan: nomor.alasan };
      if (layak.ok && nomor.ok) {
        butir.push({
          kirimanId: b.id,
          lamaranId: b.applicationId,
          nama: namaButir(b),
          posisi: sebutanPosisi(b.application.position, b.application.positionApplied).teks,
          jenis: b.jenis,
          tahap: b.tahap,
          e164: nomor.e164,
          tampil: nomor.tampil,
        });
      } else if (!layak.ok && kenalSet.has(b.id)) {
        dilewati.push({ kirimanId: b.id, nama: namaButir(b), alasan: layak.alasan });
      }
    }
    return { butir, dilewati };
  } catch (error) {
    console.error('[kiriman] gagal menyusun ulang antrean WhatsApp:', error);
    return { butir: [], dilewati: [] };
  }
}

async function bacaButir(kirimanId: string): Promise<BarisAntrean> {
  const b = await prisma.kirimanKandidat.findUnique({ where: { id: kirimanId }, select: selectKirimanAntrean });
  if (!b) throw new KirimanError('Butir antrean tidak ditemukan.');
  return b;
}

/**
 * Tautan + teks untuk SATU butir antrean — disusun ulang dari token yang
 * BERLAKU, tidak diterbitkan baru, tepat sebelum WhatsApp dibuka. Sejak H7b
 * setiap butir lewat sini (juga yang barusan disiapkan), jadi keadaan kandidat
 * selalu diperiksa ulang sesaat sebelum pesannya berangkat.
 *
 * Link tes DICATAT di `review_logs` beserta siapa yang membukanya — syarat yang
 * sama dengan "Lihat link tes" (`LIHAT_LINK`): kunci boleh muncul lagi di layar
 * asal setiap kemunculannya tercatat.
 */
export async function tautanAntrean(
  kirimanId: string,
  olehId: string,
): Promise<{ e164: string; tampil: string; teks: string; prescreeningWa?: { lamaranId: string } }> {
  const b = await bacaButir(kirimanId);
  const nomor = bacaNomor(b.tujuan);
  if (!nomor.ok) throw new KirimanError(nomor.alasan);
  const layak = await periksaButir(b, olehId);
  if (!layak.ok) throw new KirimanError(layak.alasan);
  // Prescreening WhatsApp: teksnya tidak pernah disimpan. Pemanggil menyusunnya
  // ulang dari template lowongan yang berlaku sekarang (`pesanWaUntuk()`).
  if (b.jenis === JenisKirimanDb.PRESCREENING_WA) {
    return { e164: nomor.e164, tampil: nomor.tampil, teks: '', prescreeningWa: { lamaranId: b.applicationId } };
  }
  if (!layak.tokenId) return { e164: nomor.e164, tampil: nomor.tampil, teks: b.isi };

  const link =
    b.jenis === JenisKirimanDb.PSIKOTES ? rebuildCandidateLink(layak.tokenId) : rebuildScreeningLink(layak.tokenId);
  if (layak.sesiId) {
    await prisma.reviewLog.create({
      data: {
        testSessionId: layak.sesiId,
        reviewerId: olehId,
        action: ReviewAction.COMMENT,
        note:
          'Menampilkan link tes untuk antrean WhatsApp. Tidak ada link baru yang diterbitkan, dan ' +
          'link yang berlaku tidak berubah.',
      },
    });
  }
  return { e164: nomor.e164, tampil: nomor.tampil, teks: pasangTautan(b.isi, link) };
}

/**
 * Pemeriksaan sebelum mencatat bahwa HRD MEMBUKA WhatsApp untuk satu butir
 * (bukan "terkirim").
 *
 * Diperiksa ulang — kandidat bisa ditolak, atau butirnya dibuka HRD lain, di
 * antara "Siapkan pesan" dan tombol ini (H7b, temuan S2). Layar hanya menulis
 * "Dibuka" setelah pencatatannya berhasil; dulu ia menulisnya lebih dulu dan
 * menelan kegagalan, sehingga butir yang tidak tercatat muncul lagi dan
 * kandidatnya dikirimi dua kali.
 *
 * Idempoten untuk orang yang sama: "Catat sebagai dibuka" yang diulang setelah
 * jaringan putus tidak membuat baris kedua (`sudahAda`).
 */
export async function periksaSebelumDibuka(
  kirimanId: string,
  olehId: string,
): Promise<{ butir: BarisAntrean; sudahAda: Date | null }> {
  const b = await bacaButir(kirimanId);
  const sudah = await prisma.kirimanKandidat.findFirst({
    where: {
      applicationId: b.applicationId,
      jenis: b.jenis,
      saluran: SaluranKirimanDb.WHATSAPP,
      status: StatusKiriman.DIBUKA_WA,
      olehId,
      pada: { gte: b.pada },
    },
    orderBy: { pada: 'desc' },
    select: { pada: true },
  });
  if (sudah) return { butir: b, sudahAda: sudah.pada };
  const layak = await periksaButir(b, olehId);
  if (!layak.ok) throw new KirimanError(layak.alasan);
  return { butir: b, sudahAda: null };
}

/**
 * Baris DIBUKA_WA untuk butir yang bukan prescreening WA. MELEMPAR kalau gagal
 * — kebalikan `catatKiriman()`, karena di sini kegagalan justru yang harus
 * terbaca di layar.
 */
export async function tulisDibuka(b: BarisAntrean, olehId: string): Promise<Date> {
  const pada = new Date();
  await prisma.kirimanKandidat.create({
    data: {
      applicationId: b.applicationId,
      jenis: b.jenis,
      saluran: SaluranKirimanDb.WHATSAPP,
      tahap: b.tahap,
      tujuan: b.tujuan,
      perihal: null,
      isi: b.isi,
      status: StatusKiriman.DIBUKA_WA,
      olehId,
      testSessionId: b.testSessionId,
      screeningId: b.screeningId,
      sidikLink: b.sidikLink,
      judulTemplate: b.judulTemplate,
      pada,
    },
  });
  // H7c: WhatsApp link psikotes dibuka = link itu sampai, KALAU sidiknya masih
  // link yang berlaku. Lencana "link baru belum dikirim" dilepas.
  if (b.jenis === 'PSIKOTES' && b.testSessionId) await tandaiLinkBaruSampai(b.testSessionId, b.sidikLink);
  return pada;
}

export type StatusDiproses = 'TERKIRIM' | 'GAGAL' | 'DISIAPKAN_WA' | 'DIMATIKAN';

/**
 * Siapa yang SUDAH diproses sejak `sejak` — untuk pengiriman yang terputus di
 * tengah (H7b, temuan S5). Jawaban server yang menentukan, bukan catatan yang
 * ditinggalkan peramban: permintaan terakhir mungkin sudah sampai ke server
 * walau jawabannya tidak pernah kembali.
 */
export async function statusKirimSejak(k: {
  jenis: JenisKirimanDb;
  lamaranIds: readonly string[];
  sejak: Date;
}): Promise<Record<string, StatusDiproses>> {
  const baris = await prisma.kirimanKandidat.findMany({
    where: {
      applicationId: { in: [...k.lamaranIds] },
      jenis: k.jenis,
      pada: { gte: k.sejak },
      status: { in: [StatusKiriman.TERKIRIM, StatusKiriman.GAGAL, StatusKiriman.DISIAPKAN_WA, StatusKiriman.DIMATIKAN] },
    },
    orderBy: { pada: 'asc' },
    select: { applicationId: true, status: true },
  });
  const hasil: Record<string, StatusDiproses> = {};
  for (const b of baris) hasil[b.applicationId] = b.status as StatusDiproses;
  return hasil;
}
