/**
 * Penyimpanan template kiriman dan teks yang benar-benar terkirim
 * (20 Oktober 2026). Aturannya di `template-kiriman.ts` (murni).
 *
 * Dipakai jendela kirim (`_ui/JendelaKirim.tsx`) lewat `api/hrd/kiriman`, dan
 * oleh "Kirim ulang" di halaman Surat belum terkirim — supaya surat yang dikirim
 * ulang berbunyi persis seperti yang dulu ditinjau HRD, bukan naskah bawaan.
 */

import { ALASAN_TERGANTIKAN } from './antrean-tab';
import {
  JenisSurat,
  ApplicationStatus,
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
import { bacaTabBanyakLamaran, bacaTabSatuLamaran } from './hitung-tab';
import { tabLamaranLabel } from './labels';
import type { TabLamaran } from './tahap';
import {
  BATAS_EMAIL_SEKALI,
  jamJatahLonggar,
  pesanJatahHabis,
  pukulWib,
  SEBAB_JATAH,
  BATAS_VERSI_WA,
  sebutanVersi,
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
  // WhatsApp berversi (27 Oktober 2026): "template" = versi aktif pertama.
  // Pengiriman memilih versinya per kandidat lewat `versiWaAktif()`; yang ini
  // tetap dipakai pemanggil yang cuma butuh satu teks.
  if (t.saluran === 'WHATSAPP') {
    const [v] = await versiWaAktif({ jenis: t.jenis, positionId: t.positionId });
    if (v) return { perihal: null, isi: v.isi, sumber: v.positionId ? 'LOWONGAN' : 'UMUM' };
    return { ...naskahBawaan(t), sumber: 'BAWAAN' };
  }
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

/** Satu versi WhatsApp yang ikut dirotasi. */
export type VersiWa = {
  id: string;
  varian: number;
  judul: string | null;
  /** "Versi B · Singkat". */
  sebutan: string;
  isi: string;
  positionId: string | null;
};

const selectVersi = {
  id: true,
  sasaran: true,
  jenis: true,
  saluran: true,
  positionId: true,
  varian: true,
  judul: true,
  aktif: true,
  isi: true,
} satisfies Prisma.TemplateKirimanSelect;

type BarisVersi = Prisma.TemplateKirimanGetPayload<{ select: typeof selectVersi }>;

/**
 * Baris yang memang berlaku — kuncinya sama dengan yang disusun
 * `kunciSasaran()` sekarang. Baris lama per tahap (penolakan sebelum 21 Oktober
 * 2026) punya kunci yang tidak dicari siapa pun lagi.
 */
function kunciBerlaku(b: BarisVersi): boolean {
  // Surat internal (3 Desember 2026) tidak berversi dan tidak pernah dibaca lewat jalur ini.
  return b.sasaran === kunciSasaran({ jenis: b.jenis as JenisKiriman, saluran: b.saluran, tahap: null, positionId: b.positionId, varian: b.varian });
}

function keVersi(b: BarisVersi): VersiWa {
  return { id: b.id, varian: b.varian, judul: b.judul, sebutan: sebutanVersi(b), isi: b.isi, positionId: b.positionId };
}

/**
 * Versi WhatsApp AKTIF satu jenis untuk satu lowongan, urut A, B, C — yang
 * dirotasi saat antrean disiapkan. Cakupannya mengikuti `cakupanTemplate()`:
 * umum (psikotes, penolakan), milik lowongan (prescreening WA), atau milik
 * lowongan lalu umum (prescreening aplikasi). Kosong = tidak ada versi
 * tersimpan; pemanggil jatuh ke naskah bawaan, atau — prescreening WA —
 * lowongannya belum bisa dikirimi.
 */
export async function versiWaAktif(t: { jenis: JenisKiriman; positionId: string | null }): Promise<VersiWa[]> {
  const cakupan = cakupanTemplate(t.jenis);
  const cari = (positionId: string | null) =>
    prisma.templateKiriman.findMany({
      where: { jenis: t.jenis as JenisKirimanDb, saluran: SaluranKirimanDb.WHATSAPP, aktif: true, positionId },
      orderBy: { varian: 'asc' },
      select: selectVersi,
    });
  const [baris, umum] = await Promise.all([
    t.positionId && cakupan !== 'UMUM' ? cari(t.positionId) : Promise.resolve([]),
    cakupan === 'LOWONGAN' ? Promise.resolve([]) : cari(null),
  ]);
  const milikLowongan = baris.filter(kunciBerlaku);
  const pakai = milikLowongan.length > 0 ? milikLowongan : umum.filter(kunciBerlaku);
  return pakai.map(keVersi);
}

/**
 * Versi yang dipakai satu kiriman — yang tercatat kalau masih ada (apa pun
 * keadaan aktifnya: kandidat ini sudah menerima bunyi itu), kalau tidak versi
 * aktif pertama. Null = tidak ada versi sama sekali.
 */
export async function versiWaDipakai(
  t: { jenis: JenisKiriman; positionId: string | null },
  templateId: string | null | undefined,
): Promise<VersiWa | null> {
  if (templateId) {
    const b = await prisma.templateKiriman.findUnique({ where: { id: templateId }, select: selectVersi });
    if (b && b.jenis === t.jenis && b.saluran === SaluranKirimanDb.WHATSAPP) return keVersi(b);
  }
  return (await versiWaAktif(t))[0] ?? null;
}

/**
 * `TestDefinition.name` seluruh test — bahan tambahan pemeriksa nama asli tes
 * (`periksaTemplateKiriman()` menerima daftarnya, karena ia murni). Gagal
 * membaca = daftar kosong; `NAMA_ASLI_TES` di `nama-tes.ts` tetap menjaga.
 */
export async function namaTesDb(db: Prisma.TransactionClient = prisma): Promise<string[]> {
  try {
    const baris = await db.testDefinition.findMany({ select: { name: true } });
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
  /**
   * WhatsApp berversi (27 Oktober 2026). `templateId` = menyunting versi itu;
   * `baru` = menambah versi; keduanya kosong = versi A (perilaku lama, mis.
   * template pertama sebuah lowongan). Email mengabaikan keduanya.
   */
  templateId?: string | null;
  baru?: boolean;
  /** Judul versi; undefined = jangan disentuh. */
  judul?: string | null;
},
  /** Transaksi pemanggil — template prescreening WA bisa memindahkan kandidat (M2a). */
  db: Prisma.TransactionClient = prisma,
): Promise<{ peringatan: string[]; id: string }> {
  const cakupan = cakupanTemplate(t.jenis);
  if (cakupan === 'UMUM' && t.positionId) {
    throw new KirimanError('Template ini satu untuk semua lowongan. Simpan sebagai template umum.');
  }
  if (cakupan === 'LOWONGAN' && !t.positionId) {
    throw new KirimanError('Template prescreening WhatsApp selalu milik satu lowongan. Tidak ada template umum.');
  }
  // Versi WhatsApp undangan interview tinggal di wa_templates (beberapa variasi).
  if (t.jenis === 'UNDANGAN_INTERVIEW' && t.saluran !== 'EMAIL') {
    throw new KirimanError('Template undangan interview di sini hanya versi email. Versi WhatsApp disusun di daftar variasinya.');
  }
  const tautanSow =
    t.jenis === 'PRESCREENING_WA' && t.positionId
      ? ((await db.position.findUnique({ where: { id: t.positionId }, select: { sowUrl: true } }))?.sowUrl ?? null)
      : undefined;
  const hasil = periksaTemplateKiriman(t, { tautanSow, namaTesTambahan: await namaTesDb(db) });
  if (hasil.tolak.length > 0) throw new KirimanError(hasil.tolak.join(' '));
  const judul = t.judul === undefined ? undefined : t.judul?.trim().slice(0, 60) || null;
  const data = {
    jenis: t.jenis as JenisKirimanDb,
    saluran: t.saluran as SaluranKirimanDb,
    tahap: null,
    positionId: t.positionId,
    perihal: t.saluran === 'EMAIL' ? (t.perihal ?? '').trim() : null,
    isi: t.isi.replace(/\r\n/g, '\n').trimEnd(),
    diubahOlehId: t.olehId,
    ...(judul !== undefined && t.saluran === 'WHATSAPP' ? { judul } : {}),
  };

  if (t.saluran === 'WHATSAPP' && t.templateId) {
    const lama = await db.templateKiriman.findUnique({ where: { id: t.templateId }, select: selectVersi });
    if (!lama || lama.jenis !== t.jenis || lama.saluran !== 'WHATSAPP' || lama.positionId !== t.positionId) {
      throw new KirimanError('Versi template ini tidak ditemukan. Muat ulang halaman.');
    }
    await db.templateKiriman.update({ where: { id: lama.id }, data });
    return { peringatan: hasil.peringatan, id: lama.id };
  }

  if (t.saluran === 'WHATSAPP' && t.baru) {
    const ada = (await semuaVersi({ jenis: t.jenis, positionId: t.positionId }, db)).map((v) => v.varian);
    if (ada.length >= BATAS_VERSI_WA) {
      throw new KirimanError(`Paling banyak ${BATAS_VERSI_WA} versi. Hapus atau sunting versi yang ada.`);
    }
    // Nomor terkecil yang kosong, supaya hurufnya tetap A–E walau ada yang dihapus.
    const varian = Array.from({ length: BATAS_VERSI_WA }, (_, i) => i + 1).find((n) => !ada.includes(n))!;
    const sasaran = kunciSasaran({ ...t, tahap: null, varian });
    const baris = await db.templateKiriman.create({ data: { sasaran, varian, ...data }, select: { id: true } });
    return { peringatan: hasil.peringatan, id: baris.id };
  }

  const sasaran = kunciSasaran({ ...t, tahap: null });
  const baris = await db.templateKiriman.upsert({
    where: { sasaran },
    create: { sasaran, ...data },
    update: data,
    select: { id: true },
  });
  return { peringatan: hasil.peringatan, id: baris.id };
}

/** Seluruh versi WhatsApp (aktif maupun tidak) satu jenis × lowongan, urut A, B, C. */
async function semuaVersi(
  t: { jenis: JenisKiriman; positionId: string | null },
  db: Prisma.TransactionClient = prisma,
): Promise<BarisVersi[]> {
  const baris = await db.templateKiriman.findMany({
    where: { jenis: t.jenis as JenisKirimanDb, saluran: SaluranKirimanDb.WHATSAPP, positionId: t.positionId },
    orderBy: { varian: 'asc' },
    select: selectVersi,
  });
  return baris.filter(kunciBerlaku);
}

async function bacaVersi(id: string, db: Prisma.TransactionClient = prisma): Promise<BarisVersi> {
  const b = await db.templateKiriman.findUnique({ where: { id }, select: selectVersi });
  if (!b || b.saluran !== 'WHATSAPP') throw new KirimanError('Versi template ini tidak ditemukan. Muat ulang halaman.');
  return b;
}

/**
 * Menyalakan/mematikan satu versi dalam rotasi. Menyalakan diperiksa dengan
 * pemeriksa yang SAMA dengan simpan & kirim — versi yang ditolak tidak boleh
 * ikut dirotasi, karena rotasi tidak bertanya lagi sebelum memakainya.
 *
 * Mematikan versi aktif TERAKHIR prescreening WA membuat lowongan itu
 * berhenti memakai prescreening (kalau soalnya tidak dipasang) — pemanggil
 * membungkusnya `denganRiwayatLowongan()`.
 */
export async function aturAktifVersi(
  id: string,
  aktif: boolean,
  olehId: string,
  db: Prisma.TransactionClient = prisma,
): Promise<{ peringatan: string[] }> {
  const b = await bacaVersi(id, db);
  let peringatan: string[] = [];
  if (aktif) {
    const tautanSow =
      b.jenis === 'PRESCREENING_WA' && b.positionId
        ? ((await db.position.findUnique({ where: { id: b.positionId }, select: { sowUrl: true } }))?.sowUrl ?? null)
        : undefined;
    const hasil = periksaTemplateKiriman(
      { jenis: b.jenis as JenisKiriman, saluran: 'WHATSAPP', perihal: null, isi: b.isi },
      { tautanSow, namaTesTambahan: await namaTesDb() },
    );
    if (hasil.tolak.length > 0) {
      throw new KirimanError(`${sebutanVersi(b)} belum bisa diaktifkan: ${hasil.tolak.join(' ')}`);
    }
    peringatan = hasil.peringatan;
  }
  await db.templateKiriman.update({ where: { id }, data: { aktif, diubahOlehId: olehId } });
  return { peringatan };
}

/** Membuang SATU versi. Riwayat kandidat menyimpan salinan judulnya, jadi tidak ada yang rusak. */
export async function hapusVersi(id: string, db: Prisma.TransactionClient = prisma): Promise<void> {
  await bacaVersi(id, db);
  await db.templateKiriman.delete({ where: { id } });
}

/**
 * "Salin dari lowongan lain" — prescreening WA (27 Oktober 2026). Versi yang
 * dipilih disalin ke lowongan tujuan sebagai versi BARU dalam keadaan
 * NONAKTIF: kalimat yang diketik langsung (bukan lewat penanda) ikut tersalin
 * apa adanya dan bisa menyebut lowongan sumbernya, jadi HRD membacanya dulu
 * sebelum mengaktifkannya. `{{pertanyaan}}` & `{{sow}}` dengan sendirinya
 * diisi dari lowongan tujuan.
 */
export async function salinVersi(a: {
  dariPositionId: string;
  kePositionId: string;
  ids: readonly string[];
  olehId: string;
}): Promise<{ jumlah: number }> {
  if (a.dariPositionId === a.kePositionId) throw new KirimanError('Pilih lowongan lain sebagai sumber.');
  return prisma.$transaction(async (tx) => {
    const sumber = (await semuaVersi({ jenis: 'PRESCREENING_WA', positionId: a.dariPositionId }, tx)).filter((v) =>
      a.ids.includes(v.id),
    );
    if (sumber.length === 0) throw new KirimanError('Tidak ada versi yang dipilih.');
    const ada = (await semuaVersi({ jenis: 'PRESCREENING_WA', positionId: a.kePositionId }, tx)).map((v) => v.varian);
    const kosong = Array.from({ length: BATAS_VERSI_WA }, (_, i) => i + 1).filter((n) => !ada.includes(n));
    if (sumber.length > kosong.length) {
      throw new KirimanError(
        `Lowongan tujuan hanya punya tempat untuk ${kosong.length} versi lagi (paling banyak ${BATAS_VERSI_WA}).`,
      );
    }
    for (const [i, v] of sumber.entries()) {
      const varian = kosong[i];
      await tx.templateKiriman.create({
        data: {
          sasaran: kunciSasaran({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', tahap: null, positionId: a.kePositionId, varian }),
          jenis: JenisKirimanDb.PRESCREENING_WA,
          saluran: SaluranKirimanDb.WHATSAPP,
          positionId: a.kePositionId,
          varian,
          judul: v.judul,
          aktif: false,
          isi: v.isi,
          diubahOlehId: a.olehId,
        },
      });
    }
    return { jumlah: sumber.length };
  });
}

/** Satu template tersimpan, untuk halaman Template pesan. */
export type TemplatePesanTersimpan = {
  id: string;
  /** Versi WhatsApp (1 = A); email selalu 1. */
  varian: number;
  judul: string | null;
  aktif: boolean;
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
    orderBy: { varian: 'asc' },
    select: {
      id: true,
      sasaran: true,
      saluran: true,
      positionId: true,
      varian: true,
      judul: true,
      aktif: true,
      perihal: true,
      isi: true,
      updatedAt: true,
      diubahOlehId: true,
    },
  });
  // Baris lama per tahap (sebelum 21 Oktober 2026) punya kunci yang tidak
  // dicari siapa pun lagi — saring lewat kuncinya, bukan lewat kolom `tahap`.
  const berlaku = baris.filter(
    (b) =>
      b.sasaran ===
      kunciSasaran({ jenis, saluran: b.saluran, tahap: null, positionId: b.positionId, varian: b.varian }),
  );
  const ids = [...new Set(berlaku.map((b) => b.diubahOlehId).filter((x): x is string => Boolean(x)))];
  const pengguna = ids.length
    ? await prisma.hrdUser.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
    : [];
  const namaDari = new Map(pengguna.map((p) => [p.id, p.name]));
  return berlaku.map((b) => ({
    id: b.id,
    varian: b.varian,
    judul: b.judul,
    aktif: b.aktif,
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
  // SEMUA versinya — lowongan tanpa template adalah lowongan tanpa versi apa pun.
  await db.templateKiriman.deleteMany({
    where: { jenis: t.jenis as JenisKirimanDb, saluran: t.saluran as SaluranKirimanDb, positionId: t.positionId },
  });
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
  /** Versi WhatsApp yang dipakai, dan sebutannya ("Versi B · Singkat"). */
  templateId?: string | null;
  judulTemplate?: string | null;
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
        templateId: k.templateId ?? null,
        judulTemplate: k.judulTemplate ?? null,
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
 * Jatah email per jam — SATU pemeriksa untuk SEMUA surat dari akun email aplikasi
 * (keputusan pemilik 6 November 2026: batas hosting berlaku per akun, bukan per jenis
 * surat). Menggantikan pemeriksa lama yang menolak di muka.
 *
 * Mengembalikan hasil gagal kalau jatah habis, null kalau masih ada. Pemanggil:
 * `(await jatahEmailHabis(nama)) ?? (await kirimX(...))`, lalu mencatatnya lewat
 * `catatKirim()` seperti kegagalan lain — jadi masuk "Surat belum terkirim" dan
 * bisa dikirim ulang. Akibat yang disengaja: tindakannya tetap jalan (link terbit,
 * keputusan tersimpan), hanya suratnya yang tertahan; tanpa baris sasaran tidak
 * ada yang bisa dikirim ulang. `cek:undangan` memeriksa setiap pemanggil pengirim surat.
 */
export async function jatahEmailHabis(
  sebutan: string,
): Promise<{ terkirim: false; alasan: string; sebab: typeof SEBAB_JATAH; pukul: string } | null> {
  const longgar = jamJatahLonggar(await waktuEmailSejamIni());
  if (!longgar) return null;
  const pukul = pukulWib(longgar);
  return { terkirim: false, sebab: SEBAB_JATAH, pukul, alasan: pesanJatahHabis(sebutan, pukul) };
}

/**
 * Jam tiap surat yang dicoba dalam 60 menit terakhir, dari `mail_delivery` — SATU-SATUNYA
 * sumber, karena setiap pengirim mencatat ke sana (dulu `kiriman_kandidat` ditambah jenis
 * tertentu: sebagian surat tidak terhitung, undangan interview terhitung dua kali).
 *
 * Yang dihitung: berhasil (`sebab` kosong) atau dicoba lalu ditolak server (`GAGAL`). Yang
 * tertahan jatah, dimatikan env, atau SMTP-nya belum diatur tidak pernah berangkat — menghitungnya
 * memperpanjang jatah yang menahannya.
 *
 * Batas bawah: satu baris = satu surat per tujuan, jadi surat yang dikirim ulang dalam jam yang
 * sama terhitung sekali. Selisih itu ditanggung oleh jarak 150 ke batas hosting 200.
 */
async function waktuEmailSejamIni(): Promise<Date[]> {
  const baris = await prisma.mailDelivery.findMany({
    where: {
      terakhirDicoba: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      OR: [{ sebab: null }, { sebab: 'GAGAL' }],
    },
    select: { terakhirDicoba: true },
  });
  return baris.map((x) => x.terakhirDicoba);
}

export async function emailTerpakaiSejamIni(): Promise<number> {
  return (await waktuEmailSejamIni()).length;
}

/** Sisa jatah email satu jam ini (`BATAS_EMAIL_SEKALI` − terpakai, tidak negatif). */
export async function sisaJatahEmail(): Promise<{ sisa: number; batas: number }> {
  const terpakai = await emailTerpakaiSejamIni();
  return { sisa: Math.max(0, BATAS_EMAIL_SEKALI - terpakai), batas: BATAS_EMAIL_SEKALI };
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
  /** Sebutan template/versi yang tercatat saat disiapkan, kalau ada. */
  judul: string | null;
};

/** Butir yang dikenal layar tapi sudah tidak layak — disebut beserta alasannya. */
export type ButirDilewati = { kirimanId: string; nama: string; alasan: string };

/**
 * Berapa lama antrean yang belum dibuka masih ditawarkan untuk dilanjutkan. Angka
 * TEKNIS, tetap di kode (bukan Pengaturan): satu konstanta untuk ketiga pemakainya
 * (`periksaButir`, `antreanTersimpan`, dan dua saringan di Progress rekrutmen) —
 * dulu ditulis ulang `7 * 24 * 60 * 60 * 1000` di `hrd/lamaran/page.tsx`.
 */
export const UMUR_ANTREAN_HARI = 7;
export const UMUR_ANTREAN_MS = UMUR_ANTREAN_HARI * 24 * 60 * 60 * 1000;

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
  templateId: true,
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
 * Penanda kiriman ULANG link psikotes yang SAMA lewat jendela kirim (27 November
 * 2026, jendela "Link tes" → WhatsApp). Tidak ada link baru; dibedakan dari
 * TAHAP_LINK_BARU supaya riwayat tidak menyebut link baru yang tidak pernah ada.
 * Di antrean diperlakukan sama: kandidat yang kehilangan linknya bisa saja
 * sudah membuka atau sedang mengerjakan.
 */
export const TAHAP_KIRIM_ULANG = 'KIRIM_ULANG';

/**
 * Tab tempat kandidat HARUS berada supaya butir jenis ini masih masuk akal.
 * Dibaca dengan `bacaTabSatuLamaran()` — aturan corong yang sama dengan tabel,
 * jadi yang ditolak, mengundurkan diri, dicadangkan, atau dibuka lagi sesudah
 * butirnya disiapkan langsung gugur, tanpa daftar status kedua di sini.
 */
// Surat internal (JADWAL_INTERNAL, PEMBATALAN_INTERVIEW, HASIL_KE_USER) tidak pernah jadi butir antrean.
const TAB_BUTIR: Record<Exclude<JenisKirimanDb, 'JADWAL_INTERNAL' | 'PEMBATALAN_INTERVIEW' | 'HASIL_KE_USER'>, TabLamaran> = {
  PSIKOTES: 'PSIKOTES',
  PRESCREENING: 'LOLOS_CV',
  PRESCREENING_WA: 'LOLOS_CV',
  PENOLAKAN: 'TIDAK_LOLOS',
  // WhatsApp undangan interview masuk antrean sejak 5 November 2026 (9j).
  UNDANGAN_INTERVIEW: 'INTERVIEW',
  // Tes teknis yang ditambahkan ke link /t/ lama (keputusan pemilik 24 November
  // 2026): kandidatnya sudah ditarik ke alur gabung, jadi ada di tab Psikotes &
  // Tes teknis. Tautan `/s/` tes teknis tidak pernah lewat antrean.
  UJIAN: 'PSIKOTES',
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
  const bahan = await muatBahanButir([b], sekarang);
  return nilaiButir(b, olehId, sekarang, bahan.get(b.id)!);
}

/** Yang dibaca dari database untuk menilai satu butir — dimuat sekaligus untuk banyak butir. */
type BahanButir = {
  dibuka: { pada: Date; nama: string | null } | null;
  posisi: Awaited<ReturnType<typeof bacaTabSatuLamaran>>;
  sesi: {
    tokenId: string;
    tokenHash: string;
    status: SessionStatus;
    expiresAt: Date;
    interviewAt: Date | null;
    undanganSaluran: string | null;
    undanganPada: Date | null;
  } | null;
  tautan: { tokenId: string | null; tokenHash: string | null; status: StatusScreening; expiresAt: Date } | null;
};

/** Baris "WA dibuka" untuk lamaran-lamaran ini, terbaru dulu. */
function bacaWaDibuka(lamaranIds: readonly string[]) {
  return prisma.kirimanKandidat.findMany({
    where: { applicationId: { in: [...lamaranIds] }, saluran: SaluranKirimanDb.WHATSAPP, status: StatusKiriman.DIBUKA_WA },
    orderBy: { pada: 'desc' },
    select: { applicationId: true, jenis: true, pada: true, olehId: true },
  });
}
type BarisWaDibuka = Awaited<ReturnType<typeof bacaWaDibuka>>[number];
const dibukaUntuk = (b: BarisAntrean, dibuka: readonly BarisWaDibuka[]) =>
  dibuka.find((d) => d.applicationId === b.applicationId && d.jenis === b.jenis && d.pada >= b.pada);

/**
 * Sekali jalan per jenis data, bukan per butir (6 November 2026): dulu satu butir beberapa
 * kueri, jadi 197 butir ±28 detik dari laptop. Target di bawah 3 detik untuk 200 butir.
 */
async function muatBahanButir(daftar: readonly BarisAntrean[], sekarang: Date): Promise<Map<string, BahanButir>> {
  const lamaranIds = [...new Set(daftar.map((b) => b.applicationId))];
  const sesiIds = [...new Set(daftar.flatMap((b) => (b.testSessionId ? [b.testSessionId] : [])))];
  const tautanIds = [...new Set(daftar.flatMap((b) => (b.screeningId ? [b.screeningId] : [])))];
  const [dibuka, posisi, sesi, tautan] = await Promise.all([
    bacaWaDibuka(lamaranIds),
    bacaTabBanyakLamaran(lamaranIds, sekarang),
    prisma.testSession.findMany({
      where: { id: { in: sesiIds } },
      select: { id: true, tokenId: true, tokenHash: true, status: true, expiresAt: true, interviewAt: true, undanganSaluran: true, undanganPada: true },
    }),
    prisma.screeningSubmission.findMany({
      where: { id: { in: tautanIds } },
      select: { id: true, tokenId: true, tokenHash: true, status: true, expiresAt: true },
    }),
  ]);
  const olehIds = [...new Set(dibuka.flatMap((d) => (d.olehId ? [d.olehId] : [])))];
  const nama = new Map(
    (await prisma.hrdUser.findMany({ where: { id: { in: olehIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]),
  );
  const sesiPer = new Map(sesi.map((s) => [s.id, s]));
  const tautanPer = new Map(tautan.map((t) => [t.id, t]));
  return new Map(
    daftar.map((b) => {
      const d = dibukaUntuk(b, dibuka);
      return [
        b.id,
        {
          dibuka: d ? { pada: d.pada, nama: d.olehId ? (nama.get(d.olehId) ?? null) : null } : null,
          posisi: posisi.get(b.applicationId) ?? null,
          sesi: b.testSessionId ? (sesiPer.get(b.testSessionId) ?? null) : null,
          tautan: b.screeningId ? (tautanPer.get(b.screeningId) ?? null) : null,
        },
      ] as const;
    }),
  );
}

function nilaiButir(b: BarisAntrean, olehId: string, sekarang: Date, bahan: BahanButir): Kelayakan {
  if (b.status !== StatusKiriman.DISIAPKAN_WA) return { ok: false, alasan: 'Butir antrean tidak ditemukan.' };
  if (b.olehId !== olehId) {
    return { ok: false, alasan: 'Butir ini disiapkan HRD lain. Hanya dia yang bisa mengirimnya.' };
  }
  if (b.pada.getTime() < sekarang.getTime() - UMUR_ANTREAN_MS) {
    return { ok: false, alasan: `Disiapkan lebih dari ${UMUR_ANTREAN_HARI} hari lalu. Kirim ulang dari tabnya.` };
  }

  const dibuka = bahan.dibuka;
  if (dibuka) {
    return { ok: false, alasan: `Sudah dibuka ${dibuka.nama ?? 'HRD lain'} pukul ${fmtJam(dibuka.pada)}. Jangan dikirim dua kali.` };
  }

  const posisiTab = bahan.posisi;
  if (!posisiTab) return { ok: false, alasan: 'Lamarannya sudah tidak ada.' };
  const harus = TAB_BUTIR[b.jenis as keyof typeof TAB_BUTIR];
  if (posisiTab.tab !== harus) {
    return {
      ok: false,
      alasan: `Kandidat ini sekarang di tab ${tabLamaranLabel[posisiTab.tab].text}, bukan ${tabLamaranLabel[harus].text}. Pesan ini tidak dikirim.`,
    };
  }

  if (b.jenis === JenisKirimanDb.PRESCREENING_WA) {
    const pre = posisiTab.lamaran.prescreening;
    if (pre && (!pre.lewatWa || pre.hasilTinjauan)) {
      return { ok: false, alasan: 'Keputusan prescreening kandidat ini sudah dicatat, atau ia memegang link aplikasi.' };
    }
    return { ok: true, tokenId: null, sesiId: null };
  }

  if (b.jenis === JenisKirimanDb.PSIKOTES) {
    if (!b.testSessionId) return { ok: false, alasan: 'Butir ini tidak menunjuk sesi tes mana pun.' };
    const sesi = bahan.sesi;
    if (!sesi) return { ok: false, alasan: 'Sesi tesnya sudah tidak ada.' };
    if (sesi.expiresAt <= sekarang) {
      return { ok: false, alasan: 'Link tesnya sudah kedaluwarsa. Perpanjang linknya dulu.' };
    }
    /**
     * Link BARU sesudah paket tes disesuaikan (21 Oktober 2026): kandidatnya
     * mungkin sudah membuka link LAMA dan mulai mengerjakan — justru dia yang
     * paling perlu menerima link barunya. Butir biasa tetap hanya selagi belum
     * dibuka kandidat (sampai lewat jalan lain).
     */
    const statusLayak: SessionStatus[] =
      b.tahap === TAHAP_LINK_BARU || b.tahap === TAHAP_KIRIM_ULANG
        ? [SessionStatus.PENDING, SessionStatus.PROFILE_COMPLETED, SessionStatus.IN_PROGRESS]
        : [SessionStatus.PENDING];
    if (!statusLayak.includes(sesi.status)) {
      return { ok: false, alasan: 'Link tesnya sudah dibuka kandidat, selesai, atau dibatalkan.' };
    }
    if (b.sidikLink && b.sidikLink !== sidikLink(sesi.tokenHash)) {
      return { ok: false, alasan: 'Link tesnya sudah diganti. Pakai butir link baru di antrean.' };
    }
    return { ok: true, tokenId: sesi.tokenId, sesiId: b.testSessionId };
  }

  // Tes teknis di link /t/ lama (keputusan pemilik 24 November 2026): link
  // sesinya harus masih hidup dan belum diganti. Status sesi tidak dibatasi
  // PENDING seperti psikotes — kandidatnya memang sudah pernah membuka link ini.
  if (b.jenis === JenisKirimanDb.UJIAN) {
    if (!b.testSessionId) return { ok: false, alasan: 'Butir ini tidak menunjuk link tes mana pun.' };
    const sesi = bahan.sesi;
    if (!sesi) return { ok: false, alasan: 'Sesi tesnya sudah tidak ada.' };
    if (sesi.status === SessionStatus.CANCELLED) return { ok: false, alasan: 'Sesi tesnya dibatalkan.' };
    if (sesi.status === SessionStatus.COMPLETED) return { ok: false, alasan: 'Tes teknisnya sudah dikerjakan.' };
    if (sesi.expiresAt <= sekarang) return { ok: false, alasan: 'Link tesnya sudah kedaluwarsa. Perpanjang linknya dulu.' };
    if (b.sidikLink && b.sidikLink !== sidikLink(sesi.tokenHash)) {
      return { ok: false, alasan: 'Link tesnya sudah diganti sesudah butir ini disiapkan.' };
    }
    return { ok: true, tokenId: sesi.tokenId, sesiId: b.testSessionId };
  }

  if (b.jenis === JenisKirimanDb.PRESCREENING) {
    if (!b.screeningId) return { ok: false, alasan: 'Butir ini tidak menunjuk link prescreening mana pun.' };
    const t = bahan.tautan;
    if (!t || !t.tokenId) return { ok: false, alasan: 'Link prescreeningnya sudah tidak ada.' };
    if (t.status !== StatusScreening.MENUNGGU) return { ok: false, alasan: 'Link prescreeningnya sudah dijawab.' };
    if (t.expiresAt <= sekarang) return { ok: false, alasan: 'Link prescreeningnya sudah kedaluwarsa.' };
    if (b.sidikLink && t.tokenHash && b.sidikLink !== sidikLink(t.tokenHash)) {
      return { ok: false, alasan: 'Link prescreeningnya sudah diganti sesudah butir ini disiapkan.' };
    }
    return { ok: true, tokenId: t.tokenId, sesiId: null };
  }

  if (b.jenis === JenisKirimanDb.UNDANGAN_INTERVIEW) {
    // Undangan interview (9j, keputusan 5 November 2026): pesannya disusun dari
    // jadwal yang BERLAKU saat dibuka, jadi jadwal yang diubah sesudahnya ikut.
    // Yang membuatnya basi: jadwalnya dihapus, atau undangannya sudah sampai
    // lewat email sesudah butir ini disiapkan.
    if (!b.testSessionId) return { ok: false, alasan: 'Butir ini tidak menunjuk sesi mana pun.' };
    const sesi = bahan.sesi;
    if (!sesi?.interviewAt) return { ok: false, alasan: 'Jadwal interviewnya sudah tidak ada.' };
    // Review HRD 9 Desember 2026: undangan untuk jadwal yang SUDAH LEWAT dulu tetap
    // bisa dibuka WhatsApp-nya tanpa peringatan — kandidat menerima ajakan datang
    // ke interview yang harinya sudah lewat. Ditahan; jadwal baru = undangan baru.
    if (sesi.interviewAt <= sekarang) {
      const kapan = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
      }).format(sesi.interviewAt);
      return { ok: false, alasan: `Jadwal interviewnya sudah lewat (${kapan} WIB). Atur jadwal baru dulu; pesan ini tidak dibuka.` };
    }
    if (sesi.undanganSaluran === 'EMAIL' && sesi.undanganPada && sesi.undanganPada > b.pada) {
      return { ok: false, alasan: 'Undangannya sudah terkirim lewat email sesudah butir ini disiapkan.' };
    }
    return { ok: true, tokenId: null, sesiId: b.testSessionId };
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
    const sejak = new Date(sekarang.getTime() - UMUR_ANTREAN_MS);
    const baris = await prisma.kirimanKandidat.findMany({
      where: {
        saluran: SaluranKirimanDb.WHATSAPP,
        status: StatusKiriman.DISIAPKAN_WA,
        olehId,
        // Hanya yang masih perlu dibuka (6 November 2026). Datanya tetap ada; butir yang kedaluwarsa
        // atau kandidatnya sudah keluar cuma tidak ikut dimuat — kecuali yang sedang dipegang layar
        // (`kenal`), yang perlu dijelaskan alasannya. Kabar penolakan justru untuk yang sudah keluar.
        OR: [
          {
            pada: { gte: sejak },
            OR: [
              { jenis: JenisKirimanDb.PENOLAKAN },
              { application: { status: { notIn: [ApplicationStatus.IGNORED, ApplicationStatus.MENGUNDURKAN_DIRI] } } },
            ],
          },
          ...(kenal.length > 0 ? [{ id: { in: [...kenal] } }] : []),
        ],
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
        dilewati.push({ kirimanId: b.id, nama: namaButir(b), alasan: ALASAN_TERGANTIKAN });
      }
    }
    // Yang sudah dibuka tidak dimuat lebih jauh, kecuali yang dipegang layar.
    const semua = [...terakhir.values()];
    const sudahDibuka = await bacaWaDibuka(semua.map((b) => b.applicationId));
    const daftar = semua.filter((b) => kenalSet.has(b.id) || !dibukaUntuk(b, sudahDibuka));
    const bahan = await muatBahanButir(daftar, sekarang);
    const hasilPeriksa = daftar.map((b) => {
      const nomor = bacaNomor(b.tujuan);
      const layak: Kelayakan = nomor.ok ? nilaiButir(b, olehId, sekarang, bahan.get(b.id)!) : { ok: false, alasan: nomor.alasan };
      return { b, nomor, layak };
    });
    for (const { b, nomor, layak } of hasilPeriksa) {
      if (layak.ok && nomor.ok) {
        butir.push({
          kirimanId: b.id,
          lamaranId: b.applicationId,
          nama: namaButir(b),
          posisi: sebutanPosisi(b.application.position, b.application.positionApplied).teks,
          jenis: b.jenis as JenisKiriman,
          tahap: b.tahap,
          e164: nomor.e164,
          tampil: nomor.tampil,
          judul: b.judulTemplate,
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
): Promise<{
  e164: string;
  tampil: string;
  teks: string;
  prescreeningWa?: { lamaranId: string; templateId: string | null };
  /** Undangan interview: teksnya disusun pemanggil dari template & jadwal yang berlaku. */
  interviewWa?: { sesiId: string };
}> {
  const b = await bacaButir(kirimanId);
  const nomor = bacaNomor(b.tujuan);
  if (!nomor.ok) throw new KirimanError(nomor.alasan);
  const layak = await periksaButir(b, olehId);
  if (!layak.ok) throw new KirimanError(layak.alasan);
  // Prescreening WhatsApp: teksnya tidak pernah disimpan. Pemanggil menyusunnya
  // ulang dari template lowongan yang berlaku sekarang (`pesanWaUntuk()`).
  if (b.jenis === JenisKirimanDb.PRESCREENING_WA) {
    return { e164: nomor.e164, tampil: nomor.tampil, teks: '', prescreeningWa: { lamaranId: b.applicationId, templateId: b.templateId } };
  }
  if (b.jenis === JenisKirimanDb.UNDANGAN_INTERVIEW && layak.sesiId) {
    return { e164: nomor.e164, tampil: nomor.tampil, teks: '', interviewWa: { sesiId: layak.sesiId } };
  }
  if (!layak.tokenId) return { e164: nomor.e164, tampil: nomor.tampil, teks: b.isi };

  const link =
    b.jenis === JenisKirimanDb.PSIKOTES || b.jenis === JenisKirimanDb.UJIAN
      ? rebuildCandidateLink(layak.tokenId)
      : rebuildScreeningLink(layak.tokenId);
  if (layak.sesiId) {
    await prisma.reviewLog.create({
      data: {
        testSessionId: layak.sesiId,
        reviewerId: olehId,
        action: ReviewAction.COMMENT,
        note:
          'Menampilkan link tes untuk antrean WhatsApp. Tidak ada link baru yang dibuat, dan ' +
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
      templateId: b.templateId,
      pada,
    },
  });
  // H7c: WhatsApp link psikotes dibuka = link itu sampai, KALAU sidiknya masih
  // link yang berlaku. Lencana "link baru belum dikirim" dilepas.
  // Tes teknis di link /t/ yang sama ikut (P5 sisa, 27 November 2026): "Kirim link
  // baru" untuk kandidat yang tinggal tes teknis memakai jenis UJIAN.
  if ((b.jenis === 'PSIKOTES' || b.jenis === 'UJIAN') && b.testSessionId) {
    await tandaiLinkBaruSampai(b.testSessionId, b.sidikLink);
  }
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
