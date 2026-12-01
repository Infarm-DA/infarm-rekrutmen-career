import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { namaPengguna } from '@/lib/catatan-pengaturan';

export const dynamic = 'force-dynamic';

/**
 * Garis waktu SATU lamaran dari `riwayat_tahap` untuk Detail kandidat → "Riwayat &
 * lainnya" (mockup M-05, 27 November 2026). BACA saja, semua HRD; dibaca saat
 * lipatannya dibuka, bukan ikut dimuat bersama daftar.
 *
 * NAMA HRD ikut dikirim (keputusan pemilik 27 November 2026): keputusan 9d hanya
 * melarang ANGKA per HRD, bukan nama pelaku di satu kejadian — sama dengan Riwayat
 * link di jendela yang sama. `oleh` = nama akun; null = kandidat/sistem, atau baris
 * "perkiraan" (isi awal data lama, pelakunya memang tidak tercatat), atau akun yang
 * sudah dihapus (`olehHrd` tetap benar, layar menulis "oleh HRD"). Jam "kandidat
 * menjawab" yang diketik HRD (baris `menjawab` ber-`oleh`) tetap disembunyikan
 * sejak 9g — saringan yang sama dengan `riwayatLamaran()`.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const ada = await prisma.application.findUnique({ where: { id: params.id }, select: { id: true } });
  if (!ada) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  const baris = await prisma.riwayatTahap.findMany({
    where: { applicationId: params.id, NOT: { keadaan: 'menjawab', olehId: { not: null } } },
    orderBy: [{ terjadiPada: 'desc' }, { dicatatPada: 'desc' }],
    take: 200,
    select: { keadaan: true, tahapAsal: true, tahapTujuan: true, terjadiPada: true, jadwalPada: true, olehId: true, sumber: true },
  });
  const nama = await namaPengguna(baris.map((r) => (r.sumber === 'perkiraan' ? null : r.olehId)));

  return NextResponse.json({
    ok: true,
    riwayat: baris.map((r) => ({
      keadaan: r.keadaan,
      asal: r.tahapAsal,
      tujuan: r.tahapTujuan,
      pada: r.terjadiPada.toISOString(),
      jadwal: r.jadwalPada ? r.jadwalPada.toISOString() : null,
      olehHrd: r.olehId !== null,
      oleh: r.sumber !== 'perkiraan' && r.olehId ? (nama.get(r.olehId) ?? null) : null,
      perkiraan: r.sumber === 'perkiraan',
    })),
  });
}
