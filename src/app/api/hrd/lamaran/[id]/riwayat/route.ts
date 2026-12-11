import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { namaPengguna } from '@/lib/catatan-pengaturan';
import { AWALAN_GAGAL_KIRIM_ULANG, AWALAN_KIRIM_ULANG, teksKejadianLink } from '@/lib/riwayat-sesi';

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

  const ada = await prisma.application.findUnique({
    where: { id: params.id },
    select: { id: true, testSessionId: true, screenings: { select: { id: true } } },
  });
  if (!ada) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  const baris = await prisma.riwayatTahap.findMany({
    where: { applicationId: params.id, NOT: { keadaan: 'menjawab', olehId: { not: null } } },
    orderBy: [{ terjadiPada: 'desc' }, { dicatatPada: 'desc' }],
    take: 200,
    select: { keadaan: true, tahapAsal: true, tahapTujuan: true, terjadiPada: true, jadwalPada: true, olehId: true, sumber: true },
  });
  // Perpanjang link & kirim ulang undangan (review HRD 10 Desember 2026) — lihat
  // `teksKejadianLink()`. Gagal membaca = garis waktu tetap tampil tanpa keduanya.
  const sasaran = [
    ...(ada.testSessionId ? [`sesi:${ada.testSessionId}`] : []),
    ...ada.screenings.map((s) => `tautan:${s.id}`),
  ];
  const [perpanjang, kirimUlang] = await Promise.all([
    sasaran.length
      ? prisma.catatanPengaturan
          .findMany({
            where: { jenis: 'PERPANJANG_LINK', sasaran: { in: sasaran } },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { createdAt: true, olehId: true, sasaran: true, sesudah: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
    ada.testSessionId
      ? prisma.reviewLog
          .findMany({
            where: {
              testSessionId: ada.testSessionId,
              OR: [{ note: { startsWith: AWALAN_KIRIM_ULANG } }, { note: { startsWith: AWALAN_GAGAL_KIRIM_ULANG } }],
            },
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { createdAt: true, reviewerId: true, note: true },
          })
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const nama = await namaPengguna([
    ...baris.map((r) => (r.sumber === 'perkiraan' ? null : r.olehId)),
    ...perpanjang.map((p) => p.olehId),
    ...kirimUlang.map((k) => k.reviewerId),
  ]);

  const tambahan = [
    ...perpanjang.map((p) => ({
      pada: p.createdAt,
      teks: teksKejadianLink({ jenis: 'PERPANJANG', sasaran: p.sasaran, sesudah: p.sesudah }),
      olehId: p.olehId,
    })),
    ...kirimUlang.map((k) => ({
      pada: k.createdAt,
      teks: teksKejadianLink({ jenis: 'LOG', note: k.note }),
      olehId: k.reviewerId as string | null,
    })),
  ].flatMap((t) =>
    t.teks
      ? [
          {
            keadaan: 'kejadian_link',
            asal: null,
            tujuan: null,
            pada: t.pada.toISOString(),
            jadwal: null,
            olehHrd: t.olehId !== null,
            oleh: t.olehId ? (nama.get(t.olehId) ?? null) : null,
            perkiraan: false,
            teks: t.teks,
          },
        ]
      : [],
  );

  const tahap = baris.map((r) => ({
    keadaan: r.keadaan,
    asal: r.tahapAsal,
    tujuan: r.tahapTujuan,
    pada: r.terjadiPada.toISOString(),
    jadwal: r.jadwalPada ? r.jadwalPada.toISOString() : null,
    olehHrd: r.olehId !== null,
    oleh: r.sumber !== 'perkiraan' && r.olehId ? (nama.get(r.olehId) ?? null) : null,
    perkiraan: r.sumber === 'perkiraan',
    teks: null as string | null,
  }));

  return NextResponse.json({
    ok: true,
    // Terbaru dulu, sama dengan urutan kueri riwayat_tahap.
    riwayat: [...tahap, ...tambahan].sort((a, b) => b.pada.localeCompare(a.pada)).slice(0, 200),
  });
}
