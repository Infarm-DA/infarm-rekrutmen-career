import { NextResponse } from 'next/server';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { prisma } from '@/lib/prisma';
import { awalPeriode, type Periode } from '@/lib/ringkasan-kandidat';
import { bacaLamaProses, keteranganLamaProses, xlsxLamaProses } from '@/lib/laporan-lama-proses';
import { sebutanLowongan } from '@/lib/lowongan';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Unduh laporan lama proses kandidat sebagai .xlsx (23 November 2026).
 *
 * HANYA ADMIN (keputusan pemilik): berkas Excel mudah berpindah tangan.
 * Saringan = saringan tab Laporan (`?periode=&posisi=&departemen=&uji=1`),
 * pembacanya sama dengan tabel di layar (`bacaLamaProses`). BACA SAJA.
 */
export async function GET(req: Request) {
  const cek = await cekApiAdmin();
  if (!cek.ok) {
    const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Unduh laporan Excel khusus admin.';
    return NextResponse.json({ message }, { status: cek.status });
  }
  const q = new URL(req.url).searchParams;
  const p = q.get('periode');
  const periode: Periode = p === '30' || p === 'TAHUN' || p === 'SEMUA' ? p : '90';
  const sertakanUji = q.get('uji') === '1';
  const sekarang = new Date();

  const posisi = q.get('posisi')
    ? await prisma.position.findUnique({ where: { id: q.get('posisi') as string }, select: { id: true, name: true, jabatan: true, posisi: true } })
    : null;
  const departemen = !posisi && q.get('departemen')
    ? await prisma.departemen.findUnique({ where: { id: q.get('departemen') as string }, select: { id: true, nama: true } })
    : null;
  const where = posisi ? { positionId: posisi.id } : departemen ? { position: { departemenId: departemen.id } } : {};

  const { baris, ujiDisaring, kalimatLibur, jamKerja } = await bacaLamaProses({ where, dari: awalPeriode(periode, sekarang), sertakanUji, sekarang });
  const sebutPeriode = { '30': '30 hari terakhir', '90': '90 hari terakhir', TAHUN: 'Tahun ini', SEMUA: 'Semua periode' }[periode];
  const berkas = xlsxLamaProses(
    baris,
    keteranganLamaProses({
      periode: `${sebutPeriode} (menurut tanggal lamaran masuk)`,
      saringan: posisi ? `Lowongan: ${sebutanLowongan(posisi)}` : departemen ? `Departemen: ${departemen.nama}` : 'Semua lowongan',
      dibuat: sekarang,
      ujiDisaring,
      sertakanUji,
      kalimatLibur,
      jamKerja,
    }),
  );
  const tgl = new Date(sekarang.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(berkas), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="laporan-lama-proses-${tgl}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
