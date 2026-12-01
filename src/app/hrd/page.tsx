import Link from 'next/link';
import { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { opsiLowongan } from '@/lib/lowongan-pilihan';
import { statusLowongan } from '@/lib/lowongan';
import { daftarDepartemen } from '@/lib/departemen-store';
import { awalPeriode, bacaRingkasanKandidat, type Periode } from '@/lib/ringkasan-kandidat';
import { PageHeader } from './_ui/StatTile';
import { SaringKandidat } from './_kandidat/SaringKandidat';
import { Pipeline } from './_kandidat/Pipeline';
import { LamaProses } from './_kandidat/LamaProses';
import { KeluarProses } from './_kandidat/KeluarProses';

export const dynamic = 'force-dynamic';

/**
 * Halaman Kandidat — dua tab (23–24 November 2026, keputusan pemilik):
 *  - Pipeline (bawaan): angka, kartu Alur rekrutmen, daftar & rincian kandidat (`_kandidat/Pipeline.tsx`).
 *  - Laporan: Lama proses per kandidat (+ Excel, admin) dan Keluar dari proses.
 * "Waktu per tahap" dan "Perjalanan per kandidat" dibuang 24 November 2026 — isinya
 * tergantikan Lama proses per kandidat & rincian kandidat di Pipeline.
 *
 * Halaman ini tetap HANYA MEMANTAU — tidak ada tombol yang mengubah keadaan.
 */
export default async function HrdDashboardPage(
  props: {
    searchParams?: Promise<{ periode?: string; posisi?: string; departemen?: string; tampil?: string; tahap?: string; cari?: string; kandidat?: string; uji?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  // Dua tab (23 November 2026, keputusan pemilik — mockup D-02): Pipeline (bawaan) dan Laporan.
  const laporan = searchParams?.tampil === 'laporan';
  const pengguna = await requireHrd();
  const sekarang = new Date();
  const periode: Periode = searchParams?.periode === '30' || searchParams?.periode === 'TAHUN' || searchParams?.periode === 'SEMUA' ? searchParams.periode : '90';

  const [semuaLowongan, departemen] = await Promise.all([
    prisma.position.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true, isActive: true, openAt: true, closeAt: true } }),
    daftarDepartemen(),
  ]);
  const positionId = semuaLowongan.some((l) => l.id === searchParams?.posisi) ? (searchParams?.posisi ?? null) : null;
  const departemenId = !positionId && departemen.some((d) => d.id === searchParams?.departemen) ? (searchParams?.departemen ?? null) : null;

  const ringkasan = await bacaRingkasanKandidat({ periode, positionId, departemenId, sertakanUji: searchParams?.uji === '1' }, sekarang);
  const opsi = opsiLowongan(
    semuaLowongan.map((l) => ({
      id: l.id,
      nama: l.name,
      status: statusLowongan({ aktif: l.isActive, openAt: l.openAt, closeAt: l.closeAt }, sekarang),
    })),
    [positionId],
  );

  const whereLamaran = positionId ? { positionId } : departemenId ? { position: { departemenId } } : {};
  const kepalaHalaman = (
    <>
      <PageHeader
        judul="Kandidat"
        keterangan="Pantau seluruh proses rekrutmen: posisi tiap kandidat, yang perlu ditinjau, dan riwayatnya. Halaman ini tidak mengubah apa pun."
        aksi={
          <nav aria-label="Tampilan" className="flex gap-1 rounded-[10px] border border-jendela-garis-kartu bg-white p-1">
            {[
              { kunci: 'pipeline', teks: 'Pipeline', aktif: !laporan },
              { kunci: 'laporan', teks: 'Laporan', aktif: laporan },
            ].map((x) => {
              const q = new URLSearchParams();
              if (positionId) q.set('posisi', positionId);
              if (departemenId) q.set('departemen', departemenId);
              if (x.kunci === 'laporan') {
                q.set('tampil', 'laporan');
                if (searchParams?.periode) q.set('periode', searchParams.periode);
              }
              const s = q.toString();
              return (
                <Link
                  key={x.kunci}
                  href={`/hrd${s ? `?${s}` : ''}`}
                  aria-current={x.aktif ? 'page' : undefined}
                  className={`rounded-lg px-3.5 py-1.5 text-isi font-semibold no-underline ${
                    x.aktif ? 'bg-jendela-kartu-aktif text-brand-700' : 'text-jendela-abu hover:text-jendela-teks'
                  }`}
                >
                  {x.teks}
                </Link>
              );
            })}
          </nav>
        }
      />
      <SaringKandidat
        lowongan={opsi.map((o) => ({ id: o.id, nama: o.nama }))}
        departemen={departemen.map((d) => ({ id: d.id, nama: d.nama }))}
        periode={laporan}
      />
      {departemenId && (
        <p className="mt-2 text-meta text-tinta-redup">
          Saringan departemen tidak ikut ke Progress rekrutmen. Tautan ke sana membuka tab tanpa saringan.
        </p>
      )}
    </>
  );

  if (!laporan) {
    return (
      <div>
        {kepalaHalaman}
        <Pipeline where={whereLamaran} ringkasan={ringkasan} sp={{ posisi: positionId ?? undefined, departemen: departemenId ?? undefined, tahap: searchParams?.tahap, cari: searchParams?.cari, kandidat: searchParams?.kandidat }} />
      </div>
    );
  }

  return (
    <div>
      {kepalaHalaman}

      {/* Perlu tindakan & Posisi kandidat sekarang pindah ke tab Pipeline (kartu tahap). */}
      <LamaProses
        where={whereLamaran}
        dari={awalPeriode(periode, sekarang)}
        sertakanUji={searchParams?.uji === '1'}
        admin={pengguna.role === UserRole.ADMIN}
        alamat={(uji) => {
          const q = new URLSearchParams({ tampil: 'laporan' });
          if (searchParams?.periode) q.set('periode', searchParams.periode);
          if (positionId) q.set('posisi', positionId);
          if (departemenId) q.set('departemen', departemenId);
          if (uji) q.set('uji', '1');
          return `/hrd?${q.toString()}`;
        }}
        unduh={`/api/hrd/laporan/lama-proses?${new URLSearchParams({
          periode,
          ...(positionId ? { posisi: positionId } : {}),
          ...(departemenId ? { departemen: departemenId } : {}),
          ...(searchParams?.uji === '1' ? { uji: '1' } : {}),
        }).toString()}`}
      />
      <KeluarProses ringkasan={ringkasan} sertakanUji={searchParams?.uji === '1'} />
    </div>
  );
}
