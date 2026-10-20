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
  SaluranKiriman as SaluranKirimanDb,
  StatusKiriman,
} from '@prisma/client';
import { prisma } from './prisma';
import {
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
  const kunci = [
    ...(t.positionId ? [kunciSasaran({ ...t })] : []),
    kunciSasaran({ ...t, positionId: null }),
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
 * "Perbarui template default lowongan ini". Diperiksa dengan pemeriksa yang
 * SAMA dengan saat kirim, jadi template yang tersimpan selalu bisa dikirim.
 */
export async function simpanTemplateLowongan(t: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  tahap: string | null;
  positionId: string;
  perihal: string | null;
  isi: string;
  olehId: string;
}) {
  const masalah = periksaTemplateKiriman(t);
  if (masalah.length > 0) throw new KirimanError(masalah.join(' '));
  const sasaran = kunciSasaran(t);
  const data = {
    jenis: t.jenis as JenisKirimanDb,
    saluran: t.saluran as SaluranKirimanDb,
    tahap: t.jenis === 'PENOLAKAN' ? t.tahap : null,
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
