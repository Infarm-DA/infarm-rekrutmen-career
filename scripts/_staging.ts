/**
 * Penanda database staging — lapis kedua sesudah `_staging-env.ts`.
 *
 * Ref di URL bisa saja benar sementara isi `.env.staging` disalin dari proyek
 * yang ternyata dipakai untuk hal lain. Karena itu database staging membawa
 * satu baris penanda di `catatan_pengaturan` (jenis `PENANDA_STAGING`) yang
 * ditulis `seed:staging`, dan `uji:alur` menolak database tanpanya. Produksi
 * tidak pernah punya baris itu — tidak ada kode aplikasi yang menulisnya.
 *
 * Tanpa migrasi: `catatan_pengaturan.jenis` sudah teks bebas.
 */
import type { PrismaClient } from '@prisma/client';

export const JENIS_PENANDA = 'PENANDA_STAGING';

/** Akun uji yang dibuat `seed:staging`; password-nya `UJI_PASSWORD`. */
export const AKUN_UJI = {
  admin: { email: 'uji.admin@contoh.test', name: 'Contoh Admin Uji' },
  hrd1: { email: 'uji.hrd1@contoh.test', name: 'Contoh HRD Satu' },
  hrd2: { email: 'uji.hrd2@contoh.test', name: 'Contoh HRD Dua' },
} as const;

/** Nama posisi tujuh lowongan contoh — dicari uji lewat namanya. */
export const LOWONGAN_UJI = {
  A: 'Contoh Analis Data',
  B: 'Contoh Admin Gudang',
  C: 'Contoh Sales',
  D: 'Contoh Teknisi',
  E: 'Contoh Kurir',
  F: 'Contoh Telemarketing',
  G: 'Contoh Desain',
} as const;

export async function adaPenanda(prisma: PrismaClient): Promise<boolean> {
  const n = await prisma.catatanPengaturan.count({ where: { jenis: JENIS_PENANDA } });
  return n > 0;
}

export async function pastikanPenanda(prisma: PrismaClient): Promise<void> {
  if (await adaPenanda(prisma)) return;
  console.error(
    `\n✗ DIHENTIKAN — database ini tidak bertanda staging (${JENIS_PENANDA}).\n` +
      '  Jalankan `npm run seed:staging -- --dari-nol` lebih dulu; seed menulis penandanya\n' +
      '  hanya setelah lolos pemeriksaan ref.\n',
  );
  process.exit(2);
}

export async function tulisPenanda(prisma: PrismaClient): Promise<void> {
  if (await adaPenanda(prisma)) return;
  await prisma.catatanPengaturan.create({
    data: {
      jenis: JENIS_PENANDA,
      sasaran: process.env.STAGING_PROJECT_REF ?? '-',
      sesudah: { keterangan: 'Database uji. Boleh dikosongkan kapan saja oleh seed:staging --dari-nol.' },
    },
  });
}

/** Argumen `--nama nilai`. */
export function arg(nama: string): string | undefined {
  const i = process.argv.indexOf(`--${nama}`);
  return i === -1 ? undefined : process.argv[i + 1];
}
