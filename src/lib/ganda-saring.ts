import { ApplicationStatus, type Prisma } from '@prisma/client';

/**
 * Saringan bersama "bukan lamaran ganda" (27 November 2026) — untuk setiap kueri statistik,
 * ekspor, dan daftar yang tidak lewat corong. Lamaran GANDA tetap tersimpan & bisa dicari,
 * tapi tidak dihitung di mana pun.
 */
export const BUKAN_GANDA = { status: { not: ApplicationStatus.GANDA } } satisfies Prisma.ApplicationWhereInput;

/**
 * Surat milik lamaran GANDA disembunyikan dari "Surat belum terkirim" dan angka merahnya —
 * baik yang menempel pada lamaran maupun pada sesi tesnya.
 */
export const SURAT_BUKAN_GANDA = {
  NOT: [
    { application: { is: { status: ApplicationStatus.GANDA } } },
    { testSession: { is: { lamaranPemilik: { is: { status: ApplicationStatus.GANDA } } } } },
  ],
} satisfies Prisma.MailDeliveryWhereInput;
