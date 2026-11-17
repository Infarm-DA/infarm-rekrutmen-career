import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { resolveSesiTiket } from '@/lib/candidate-session';
import { catatPengaturan } from '@/lib/catatan-pengaturan';

/**
 * Laporan peramban kandidat: berapa jawaban yang TIDAK sampai ke server walau
 * sudah diulang (K05, 17 November 2026, keputusan pemilik "HRD harus tahu").
 *
 * KETERANGAN saja. Tidak mengubah skor, tidak memakai tiket, tidak menyimpan
 * jawabannya — server tidak bisa memastikan kapan jawaban yang tidak pernah
 * sampai itu dipilih. Dicatat di `catatan_pengaturan` (jenis
 * `JAWABAN_TIDAK_TERKIRIM`, sasaran `attempt:<id>`) supaya tidak perlu migrasi;
 * pembaca tabel itu menyaring menurut jenis, jadi baris ini tidak muncul di
 * daftar lain.
 *
 * Kalau laporan ini sendiri gagal terkirim (koneksi masih putus), tidak ada yang
 * mengulangnya — keterbatasan yang diterima. Guard-nya `resolveSesiTiket()`:
 * tes terakhir yang ditutup karena waktu membuat sesinya COMPLETED lebih dulu.
 */
const badan = z.object({ jumlah: z.number().int().min(1).max(500) });

/** Paling banyak sekian laporan per attempt — peramban yang macet tidak memenuhi tabel. */
const BATAS_LAPORAN = 5;

export async function POST(req: Request, { params }: { params: { token: string; attemptId: string } }) {
  const parsed = badan.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Payload tidak valid.' }, { status: 400 });

  const guard = await resolveSesiTiket(params.token);
  if (!guard.ok) return NextResponse.json({ message: 'Sesi tidak valid.', code: guard.error }, { status: 403 });
  if (!guard.session.attempts.some((a) => a.id === params.attemptId)) {
    return NextResponse.json({ message: 'Test tidak ditemukan.' }, { status: 404 });
  }
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    select: { status: true, testDefinition: { select: { _count: { select: { items: true } } } } },
  }).catch(() => null);
  if (!attempt || attempt.status === 'NOT_STARTED') {
    return NextResponse.json({ message: 'Test belum dimulai.' }, { status: 409 });
  }
  const jumlah = Math.min(parsed.data.jumlah, attempt.testDefinition._count.items);

  const sasaran = `attempt:${params.attemptId}`;
  const sudah = await prisma.catatanPengaturan.count({ where: { jenis: 'JAWABAN_TIDAK_TERKIRIM', sasaran } });
  if (sudah >= BATAS_LAPORAN) return NextResponse.json({ ok: true });

  await catatPengaturan(prisma, {
    jenis: 'JAWABAN_TIDAK_TERKIRIM',
    sasaran,
    sebelum: null,
    sesudah: { jumlah },
    olehId: null,
  });
  return NextResponse.json({ ok: true });
}
