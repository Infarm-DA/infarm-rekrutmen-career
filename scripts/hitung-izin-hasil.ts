/**
 * HANYA MEMBACA — jumlah untuk aturan peralihan izin hasil 9i butir 8.
 *
 *   npx tsx scripts/hitung-izin-hasil.ts
 *
 * Menampilkan JUMLAH saja: tidak ada nama, email, lowongan, atau isi data.
 * Seluruh kueri berjalan di dalam transaksi `READ ONLY` — Postgres menolak
 * penulisan apa pun di sana, jadi skrip ini tidak bisa mengubah data walau
 * kuerinya keliru. Database sasarannya mengikuti `DATABASE_URL` (Prisma membaca
 * `.env`); yang dicetak hanya ref proyeknya, bukan alamat atau kata sandinya.
 *
 * "Masih berlaku" = belum dicabut, user peminta aktif, dan (berlaku ikut proses
 * ATAU belum lewat masa berlakunya). Tautan "ikut proses" yang lamarannya sudah
 * keluar lebih dari 3 hari ikut terhitung di sini — angka itu batas atas.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type Baris = Record<string, bigint | number>;
const angka = (b: Baris) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Number(v)]));

async function main() {
  const ref = (process.env.DATABASE_URL ?? '').match(/postgres\.([a-z0-9]+)[:@]/)?.[1] ?? '(tidak terbaca)';
  console.log(`Database (ref): ${ref}`);

  const [user, tautan] = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    const u = await tx.$queryRaw<Baris[]>`
      SELECT
        count(*)                                                          AS user_peminta,
        count(*) FILTER (WHERE is_active)                                 AS user_aktif,
        count(*) FILTER (WHERE terima_psikotes <> terima_ujian)           AS centang_berbeda,
        count(*) FILTER (WHERE is_active AND terima_psikotes <> terima_ujian) AS centang_berbeda_aktif,
        count(*) FILTER (WHERE is_active AND terima_psikotes AND NOT terima_ujian) AS aktif_psikotes_saja,
        count(*) FILTER (WHERE is_active AND terima_ujian AND NOT terima_psikotes) AS aktif_tes_teknis_saja
      FROM position_users`;
    const l = await tx.$queryRaw<Baris[]>`
      SELECT
        count(*)                                                                    AS tautan_masih_berlaku,
        count(*) FILTER (WHERE pu.terima_psikotes <> pu.terima_ujian)               AS milik_user_centang_berbeda,
        count(*) FILTER (WHERE cardinality(rl.bagian) = 0)                          AS bentuk_lama_tanpa_daftar_bagian,
        count(*) FILTER (WHERE cardinality(rl.bagian) > 0
          AND ('PSIKOTES' = ANY(rl.bagian)) <> ('UJIAN' = ANY(rl.bagian)))           AS berisi_salah_satu_saja,
        count(*) FILTER (WHERE rl.berlaku_ikut_proses)                              AS berlaku_ikut_proses
      FROM result_links rl
      JOIN position_users pu ON pu.id = rl.position_user_id
      WHERE rl.revoked_at IS NULL
        AND pu.is_active
        AND (rl.berlaku_ikut_proses OR rl.expires_at > now())`;
    return [u[0], l[0]] as const;
  });

  console.log('User peminta:', angka(user));
  console.log('Tautan /u masih berlaku:', angka(tautan));
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
