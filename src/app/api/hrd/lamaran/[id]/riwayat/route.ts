import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * Garis waktu SATU lamaran dari `riwayat_tahap` untuk Detail kandidat → "Riwayat &
 * lainnya" (mockup M-05, 27 November 2026). BACA saja, semua HRD; dibaca saat
 * lipatannya dibuka, bukan ikut dimuat bersama daftar.
 *
 * Aturan riwayat tahap tetap: `oleh_id` TIDAK dikirim per HRD — yang keluar hanya
 * "oleh HRD" vs "oleh kandidat / sistem" (sama dengan rincian di halaman
 * Kandidat). Jam "kandidat menjawab" yang diketik HRD (baris `menjawab`
 * ber-`oleh`) tetap disembunyikan sejak 9g — saringan yang sama dengan
 * `riwayatLamaran()`.
 */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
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

  return NextResponse.json({
    ok: true,
    riwayat: baris.map((r) => ({
      keadaan: r.keadaan,
      asal: r.tahapAsal,
      tujuan: r.tahapTujuan,
      pada: r.terjadiPada.toISOString(),
      jadwal: r.jadwalPada ? r.jadwalPada.toISOString() : null,
      olehHrd: r.olehId !== null,
      perkiraan: r.sumber === 'perkiraan',
    })),
  });
}
