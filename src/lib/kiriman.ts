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
  JenisTautan as JenisTautanDb,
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
}): Promise<{ peringatan: string[] }> {
  const cakupan = cakupanTemplate(t.jenis);
  if (cakupan === 'UMUM' && t.positionId) {
    throw new KirimanError('Template ini satu untuk semua lowongan — simpan sebagai template umum.');
  }
  if (cakupan === 'LOWONGAN' && !t.positionId) {
    throw new KirimanError('Template prescreening WhatsApp selalu milik satu lowongan — tidak ada template umum.');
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
  await prisma.templateKiriman.upsert({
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
 * prescreening WhatsApp ini berarti lowongan itu TIDAK LAGI memakai
 * prescreening — kandidat barunya melewati Lolos CV (`memakaiPrescreening()`).
 * Tombolnya di halaman Template pesan → Prescreening (WA), dan layar
 * mengatakan akibat itu sebelum ditekan.
 */
export async function hapusTemplateLowongan(t: { jenis: JenisKiriman; saluran: SaluranKiriman; positionId: string }) {
  await prisma.templateKiriman.deleteMany({ where: { sasaran: kunciSasaran({ ...t, tahap: null }) } });
}

/**
 * Mencatat teks yang dikirim ke satu kandidat. `isi` WAJIB masih memuat
 * `{{link}}` — lihat `KirimanKandidat` di skema.
 *
 * TIDAK PERNAH MELEMPAR, alasan yang sama dengan `catatKirim()`: pencatatan
 * yang gagal tidak boleh membatalkan pengiriman yang sudah terjadi.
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
}) {
  try {
    await prisma.kirimanKandidat.create({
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
      },
    });
  } catch (error) {
    console.error('[kiriman] gagal mencatat teks kiriman:', error);
  }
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
  /** Teks utuh — hanya untuk PENOLAKAN, yang memang tidak bertautan. */
  teks: string | null;
  /** Teks dengan {{link}} belum diganti. */
  teksBerpenanda: string;
};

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
} satisfies Prisma.KirimanKandidatSelect;

/**
 * Penanda `kiriman_kandidat.tahap` untuk kiriman link psikotes BARU sesudah
 * paket satu kandidat disesuaikan (keputusan HRD 21 Oktober 2026). Kolom
 * `tahap` dipakai karena jenis kirimannya tetap PSIKOTES — template dan
 * pemeriksanya sama persis — dan tidak ada kolom baru yang perlu dimigrasi.
 */
export const TAHAP_LINK_BARU = 'LINK_BARU';

/**
 * Masih layak dibuka atau tidak. Tautan yang sudah mati, sudah dibuka
 * kandidatnya, atau sudah dijawab tidak ditawarkan lagi: mengirim tautan mati
 * lebih buruk daripada tidak mengirim apa pun, dan tautan yang sudah dibuka
 * kandidat berarti sudah sampai lewat jalan lain.
 */
async function masihLayak(k: {
  applicationId: string;
  jenis: JenisKirimanDb;
  tahap: string | null;
  testSessionId: string | null;
  screeningId: string | null;
}): Promise<{ tokenId: string | null; sesiId: string | null } | null> {
  const sekarang = new Date();
  if (k.jenis === JenisKirimanDb.PRESCREENING_WA) {
    // Tanpa tautan. Gugur kalau keputusannya sudah dicatat, kalau kandidatnya
    // sudah memegang tautan aplikasi, atau sudah punya link psikotes — pesan
    // prescreening tidak ada gunanya lagi di sana.
    const l = await prisma.application.findUnique({
      where: { id: k.applicationId },
      select: {
        testSessionId: true,
        screenings: {
          where: {
            OR: [
              { jenis: JenisTautanDb.PRESCREENING },
              { jenis: JenisTautanDb.PRESCREENING_WA, hasilTinjauan: { not: null } },
            ],
          },
          select: { id: true },
          take: 1,
        },
      },
    });
    if (!l || l.testSessionId || l.screenings.length > 0) return null;
    return { tokenId: null, sesiId: null };
  }
  if (k.jenis === JenisKirimanDb.PSIKOTES) {
    if (!k.testSessionId) return null;
    const sesi = await prisma.testSession.findUnique({
      where: { id: k.testSessionId },
      select: { tokenId: true, status: true, expiresAt: true },
    });
    if (!sesi || sesi.expiresAt <= sekarang) return null;
    /**
     * Link BARU sesudah paket tes disesuaikan (21 Oktober 2026): kandidatnya
     * mungkin sudah membuka link LAMA dan mulai mengerjakan — justru dia yang
     * paling perlu menerima link barunya. Jadi butir bertanda `LINK_BARU`
     * tetap ditawarkan selama sesinya belum selesai/dibatalkan; butir biasa
     * tetap hanya selagi belum dibuka (sampai lewat jalan lain).
     */
    const statusLayak: SessionStatus[] =
      k.tahap === TAHAP_LINK_BARU
        ? [SessionStatus.PENDING, SessionStatus.PROFILE_COMPLETED, SessionStatus.IN_PROGRESS]
        : [SessionStatus.PENDING];
    if (!statusLayak.includes(sesi.status)) return null;
    return { tokenId: sesi.tokenId, sesiId: k.testSessionId };
  }
  if (k.jenis === JenisKirimanDb.PRESCREENING) {
    if (!k.screeningId) return null;
    const t = await prisma.screeningSubmission.findUnique({
      where: { id: k.screeningId },
      select: { tokenId: true, status: true, expiresAt: true },
    });
    if (!t || t.status !== StatusScreening.MENUNGGU || t.expiresAt <= sekarang) return null;
    return { tokenId: t.tokenId, sesiId: null };
  }
  return { tokenId: null, sesiId: null };
}

/**
 * Antrean WhatsApp milik satu akun yang belum selesai dibuka — disusun ulang
 * dari `kiriman_kandidat` setelah halaman dimuat ulang (20 Oktober 2026).
 *
 * Per pasangan lamaran × jenis, yang dihitung baris DISIAPKAN_WA terakhir milik
 * akun ini; ia gugur kalau sesudahnya ada DIBUKA_WA dari siapa pun. Per AKUN,
 * karena antrean adalah pekerjaan orang yang menyiapkannya.
 *
 * Tautannya TIDAK ikut di sini — tautan yang ikut dimuat bersama daftar terbaca
 * dari sumber halaman oleh siapa pun yang kebetulan membukanya. Ia disusun ulang
 * per butir lewat `tautanAntrean()`, saat tombolnya ditekan.
 *
 * Tidak pernah melempar: fitur ini tambahan, dan halaman Progress rekrutmen tidak
 * boleh ikut gagal karenanya (misalnya selama migrasinya belum dijalankan).
 */
export async function antreanTersimpan(olehId: string): Promise<ButirAntreanTersimpan[]> {
  try {
    const sejak = new Date(Date.now() - UMUR_ANTREAN_HARI * 24 * 60 * 60 * 1000);
    const baris = await prisma.kirimanKandidat.findMany({
      where: {
        saluran: SaluranKirimanDb.WHATSAPP,
        status: { in: [StatusKiriman.DISIAPKAN_WA, StatusKiriman.DIBUKA_WA] },
        pada: { gte: sejak },
      },
      orderBy: { pada: 'asc' },
      select: {
        ...selectKirimanAntrean,
        application: {
          select: {
            applicantName: true,
            applicantEmail: true,
            positionApplied: true,
            position: { select: { name: true, jabatan: true, posisi: true } },
          },
        },
      },
    });

    // Urutan naik: baris yang datang belakangan menimpa keadaan pasangan itu.
    const terakhir = new Map<string, (typeof baris)[number] | null>();
    for (const b of baris) {
      const kunci = `${b.applicationId}|${b.jenis}`;
      if (b.status === StatusKiriman.DIBUKA_WA) terakhir.set(kunci, null);
      else if (b.olehId === olehId) terakhir.set(kunci, b);
    }

    const hasil: ButirAntreanTersimpan[] = [];
    for (const b of terakhir.values()) {
      if (!b) continue;
      const nomor = bacaNomor(b.tujuan);
      if (!nomor.ok) continue;
      if (!(await masihLayak(b))) continue;
      hasil.push({
        kirimanId: b.id,
        lamaranId: b.applicationId,
        nama: b.application.applicantName ?? b.application.applicantEmail,
        posisi: sebutanPosisi(b.application.position, b.application.positionApplied).teks,
        jenis: b.jenis,
        tahap: b.tahap,
        e164: nomor.e164,
        tampil: nomor.tampil,
        teks: b.jenis === JenisKirimanDb.PENOLAKAN ? b.isi : null,
        teksBerpenanda: b.isi,
      });
    }
    return hasil;
  } catch (error) {
    console.error('[kiriman] gagal menyusun ulang antrean WhatsApp:', error);
    return [];
  }
}

/**
 * Tautan + teks untuk SATU butir antrean tersimpan — disusun ulang, tidak
 * diterbitkan baru, jadi tautan yang mungkin sudah dipegang kandidat tetap sah.
 *
 * Link tes DICATAT di `review_logs` beserta siapa yang membukanya — syarat yang
 * sama dengan "Lihat link tes" (`LIHAT_LINK`): kunci boleh muncul lagi di layar
 * asal setiap kemunculannya tercatat. Tautan prescreening tidak punya sesi
 * tempat mencatatnya; jejaknya baris DIBUKA_WA yang menyusul saat tombol
 * "Buka WhatsApp" ditekan.
 */
export async function tautanAntrean(
  kirimanId: string,
  olehId: string,
): Promise<{ e164: string; tampil: string; teks: string; prescreeningWa?: { lamaranId: string } }> {
  const b = await prisma.kirimanKandidat.findUnique({ where: { id: kirimanId }, select: selectKirimanAntrean });
  if (!b || b.status !== StatusKiriman.DISIAPKAN_WA) throw new KirimanError('Butir antrean tidak ditemukan.');
  const nomor = bacaNomor(b.tujuan);
  if (!nomor.ok) throw new KirimanError(nomor.alasan);
  const layak = await masihLayak(b);
  if (!layak) {
    throw new KirimanError(
      b.jenis === JenisKirimanDb.PRESCREENING_WA
        ? 'Keputusan prescreening kandidat ini sudah dicatat, atau ia sudah lewat dari Lolos CV — tidak ditampilkan lagi.'
        : 'Tautannya sudah tidak berlaku, sudah dibuka kandidat, atau sudah dijawab — tidak ditampilkan lagi.',
    );
  }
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
          'Menampilkan ulang link tes untuk antrean WhatsApp yang dilanjutkan. Tidak ada link baru ' +
          'yang diterbitkan, dan link lama tetap berlaku.',
      },
    });
  }
  return { e164: nomor.e164, tampil: nomor.tampil, teks: pasangTautan(b.isi, link) };
}
