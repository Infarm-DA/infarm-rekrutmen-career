import { NextResponse } from 'next/server';
import { JenisTautan } from '@prisma/client';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import {
  kunciPenilaianSesi,
  namaTidakHadirSesi,
  penilaiSesi,
  perubahanBelumDilihat,
  tandaiPenilaianDilihat,
} from '@/lib/lembar-kandidat';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

/**
 * Penilaian interview para penilai untuk satu sesi — tab "Penilaian interview"
 * di jendela Tinjau hasil dan ringkasan di halaman sesi (Lembar Kandidat,
 * Oktober 2026). Dibaca saat tabnya dibuka, tidak ikut dimuat bersama daftar.
 *
 * Sejak 9j Tahap 7 (mockup papan 4) juga baris jadwalnya: jenis Online/Offline
 * (tidak ditebak kalau kosong — jawaban benturan 4), lokasi/link, status
 * formulir data diri, tanda tidak hadir, dan sebab penilaian dikunci.
 */
export const dynamic = 'force-dynamic';

export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: {
      interviewAt: true,
      interviewMinutes: true,
      interviewLocation: true,
      interviewJenis: true,
      applications: { select: { id: true }, take: 1 },
    },
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });
  const lamaranId = sesi.applications[0]?.id ?? null;
  const [penilai, perubahan, kunci, tidakHadir, form] = await Promise.all([
    penilaiSesi(params.sessionId),
    perubahanBelumDilihat(params.sessionId),
    kunciPenilaianSesi(params.sessionId),
    namaTidakHadirSesi([params.sessionId]),
    lamaranId
      ? prisma.screeningSubmission.findFirst({
          where: { applicationId: lamaranId, jenis: JenisTautan.FORM },
          orderBy: { createdAt: 'desc' },
          select: { status: true },
        })
      : null,
  ]);
  return NextResponse.json({
    interviewAt: sesi.interviewAt?.toISOString() ?? null,
    menit: sesi.interviewMinutes,
    lokasi: sesi.interviewLocation,
    jenis: sesi.interviewJenis,
    /** DIISI / BELUM; null = formulir tidak pernah dikirim. */
    formulir: form ? (form.status === 'MENUNGGU' ? 'BELUM' : 'DIISI') : null,
    /** Nama yang menandai tidak hadir (HRD/penilai); null = tidak bertanda. */
    tidakHadirOleh: tidakHadir.get(params.sessionId) ?? null,
    terkunci: kunci.terkunci,
    sebabTerkunci: kunci.sebab,
    adaHasilAkhir: kunci.hasilHrd !== null,
    penilai,
    perubahan,
  });
}

const schema = z.object({ action: z.literal('TANDAI_DILIHAT') });

export async function POST(req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const jumlah = await tandaiPenilaianDilihat(params.sessionId, user.id);
  return NextResponse.json({ ok: true, jumlah });
}
