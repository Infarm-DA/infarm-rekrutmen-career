/**
 * M2a syarat C — kalau riwayat gagal ditulis, AKSINYA ikut batal dan pesannya
 * jelas. Dijalankan ke STAGING (impor pertama memuat .env.staging):
 *
 *   npx tsx uji/m2a/gagal-riwayat.ts
 *
 * Kegagalannya dipaksa dengan `olehId` yang tidak ada di hrd_users (foreign
 * key menolak baris riwayat), di dalam transaksi yang sama dengan penulisan
 * catatan lamaran. Yang diperiksa: galatnya RiwayatGagalError dengan pesan
 * untuk HRD, dan catatan lamarannya TIDAK berubah.
 */
import { prisma } from '../bantu/db';
import { denganRiwayat, RiwayatGagalError } from '../../src/lib/riwayat-tahap';
import { PESAN_RIWAYAT_GAGAL } from '../../src/lib/riwayat-aturan';

const AWALAN = process.env.UJI_AWALAN ?? 'UJI-M2A —';

async function main() {
  const l = await prisma.application.findFirst({
    where: { applicantName: { startsWith: AWALAN } },
    select: { id: true, note: true },
  });
  if (!l) throw new Error(`Tidak ada lamaran ${AWALAN} — jalankan uji/m2a dulu.`);
  const jumlahSebelum = await prisma.riwayatTahap.count({ where: { applicationId: l.id } });

  let galat: unknown = null;
  try {
    await denganRiwayat({ lamaranId: l.id }, async (tx, riwayat) => {
      await tx.application.update({ where: { id: l.id }, data: { note: 'HARUS BATAL (uji M2a)' } });
      await riwayat.catat({ keadaan: 'pemetaan_berubah', olehId: 'akun-yang-tidak-ada' });
    });
  } catch (e) {
    galat = e;
  }
  const sesudah = await prisma.application.findUniqueOrThrow({ where: { id: l.id }, select: { note: true } });
  const jumlahSesudah = await prisma.riwayatTahap.count({ where: { applicationId: l.id } });

  const cek = [
    ['galatnya RiwayatGagalError', galat instanceof RiwayatGagalError],
    ['pesannya kalimat untuk HRD, tanpa nama tabel', galat instanceof Error && galat.message === PESAN_RIWAYAT_GAGAL],
    ['catatan lamaran TIDAK berubah (aksi ikut batal)', sesudah.note === l.note],
    ['tidak ada baris riwayat baru', jumlahSesudah === jumlahSebelum],
  ] as const;
  for (const [judul, ok] of cek) console.log(`${ok ? '✓' : '✗'} ${judul}`);
  await prisma.$disconnect();
  process.exit(cek.every(([, ok]) => ok) ? 0 : 1);
}

void main();
