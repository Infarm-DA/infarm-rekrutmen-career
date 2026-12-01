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
 * Sejak J2 (18 November 2026) halaman selesai MENGULANG laporannya sampai
 * diterima (`lapor-ulang.ts`); laporan ganda aman — HRD membaca jumlah terbesar.
 * J1: `{ tanpaCadangan: true }` = penyimpanan perangkat ditolak saat tes dimulai
 * (`CADANGAN_PERANGKAT_DITOLAK`, sekali per attempt). Guard-nya `resolveSesiTiket()`:
 * tes terakhir yang ditutup karena waktu membuat sesinya COMPLETED lebih dulu.
 */
const badan = z.union([
  z.object({ jumlah: z.number().int().min(1).max(500) }),
  z.object({ tanpaCadangan: z.literal(true) }),
]);

/** Paling banyak sekian laporan per attempt — peramban yang macet tidak memenuhi tabel. */
const BATAS_LAPORAN = 5;

export async function POST(
  req: Request,
  props: { params: Promise<{ token: string; attemptId: string }> }
) {
  const params = await props.params;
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
  const sasaran = `attempt:${params.attemptId}`;
  if ('tanpaCadangan' in parsed.data) {
    const ada = await prisma.catatanPengaturan.count({ where: { jenis: 'CADANGAN_PERANGKAT_DITOLAK', sasaran } });
    if (ada === 0) {
      await catatPengaturan(prisma, { jenis: 'CADANGAN_PERANGKAT_DITOLAK', sasaran, sebelum: null, sesudah: {}, olehId: null });
    }
    return NextResponse.json({ ok: true });
  }
  const jumlah = Math.min(parsed.data.jumlah, attempt.testDefinition._count.items);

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
