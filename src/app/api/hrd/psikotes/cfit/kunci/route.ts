import { NextResponse } from 'next/server';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { prisma } from '@/lib/prisma';
import { catatPengaturan } from '@/lib/catatan-pengaturan';
import { definisiBank } from '@/lib/cfit-gambar';

/**
 * Membuka kunci jawaban CFIT di halaman bank soal (Tahap H6). HANYA ADMIN.
 *
 * Kunci TIDAK PERNAH ikut dimuat bersama halaman — ia hanya keluar lewat sini,
 * setelah tombolnya ditekan, dan setiap pembukaan DICATAT (siapa, kapan) di
 * `catatan_pengaturan` sebelum kuncinya dikirim. Pola yang sama dengan "Lihat
 * link tes": kunci yang ikut terserialisasi ke halaman terbaca dari sumber
 * halaman oleh siapa pun yang kebetulan membukanya.
 *
 * Hanya bank ASLI — bank contoh tidak punya kunci (seluruh `weight` = 0).
 * Route kandidat tidak pernah memilih `weight`; `npm run cek:gambar-cfit`
 * memindainya.
 */
export async function POST() {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang boleh membuka kunci jawaban.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const user = cekAdmin.user;

  const def = await definisiBank('ASLI');
  if (!def) return NextResponse.json({ message: 'Bank soal CFIT tidak ditemukan.' }, { status: 404 });

  const kunci = await prisma.$transaction(async (tx) => {
    await catatPengaturan(tx, {
      jenis: 'KUNCI_CFIT_DIBUKA',
      sasaran: def.code,
      sebelum: null,
      sesudah: { bank: 'ASLI' },
      olehId: user.id,
    });
    return tx.testItem.findMany({
      where: { testDefinitionId: def.id, isActive: true },
      orderBy: { itemNumber: 'asc' },
      select: {
        itemNumber: true,
        options: { where: { weight: { gt: 0 } }, orderBy: { displayOrder: 'asc' }, select: { optionKey: true } },
      },
    });
  });

  return NextResponse.json(
    { kunci: Object.fromEntries(kunci.map((s) => [s.itemNumber, s.options.map((o) => o.optionKey)])) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
