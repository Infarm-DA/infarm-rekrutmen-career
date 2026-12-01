import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import {
  ScreeningError,
  aktifkanForm,
  hapusKeluargaForm,
  hapusVersiForm,
  simpanDrafForm,
  terbitkanForm,
} from '@/lib/screening-store';
import { BATAS_PERTANYAAN, BATAS_PETUNJUK, SEMUA_BENTUK } from '@/lib/screening';

export const dynamic = 'force-dynamic';

const pertanyaan = z.object({
  label: z.string().max(400),
  // Dicocokkan ke daftar bentuk yang benar-benar ditangani layar kandidat.
  // Nilai enum yang lolos ke database tapi tidak dikenal layar akan muncul
  // sebagai pertanyaan kosong di depan kandidat, tanpa error di mana pun.
  bentuk: z.enum(SEMUA_BENTUK as [string, ...string[]]),
  hint: z.string().max(400).nullable().optional(),
  pilihan: z.array(z.string().max(200)).max(30),
  // Kunci pilihan ganda, opsional (20 Oktober 2026). Aturannya — hanya
  // prescreening, hanya bentuk pilihan, harus ada di daftar pilihan — diperiksa
  // `periksaFormTerbit()` saat terbit, dan dirapikan `rapikanDraf()` saat simpan.
  kunci: z.array(z.string().max(200)).max(30).default([]),
  wajib: z.boolean(),
  // Tautan bahan soal tes teknis (M1). Tidak disebut = tidak ada.
  tautanBahan: z.string().max(500).nullish(),
  // Kelompok berulang (M1b, K-J) — batasnya diperiksa periksaFormTerbit().
  berulang: z.boolean().optional(),
  maksBaris: z.number().int().min(0).max(999).nullish(),
  // "Tampil hanya jika…" & sub-bagian (26 Nov 2026) — aturannya di periksaFormTerbit().
  syarat: z
    .object({
      pemicu: z.number().int().min(1).max(999),
      cara: z.enum(['SAMA', 'TIDAK_SAMA']),
      nilai: z.array(z.string().max(200)).max(30),
    })
    .nullish(),
  subBagian: z.boolean().optional(),
  tata: z.record(z.unknown()).nullish(),
});

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SIMPAN'),
    judul: z.string().max(200),
    // Tidak dicocokkan ke daftar jenis di sini: yang memastikan barisnya ada
    // adalah foreign key-nya sendiri. Dua daftar jenis pasti menyimpang.
    //
    // Boleh kosong sejak ada ujian tulis, yang memang tidak berjenis. Yang
    // mewajibkannya untuk form biasa `periksaFormTerbit()`.
    jenisId: z.string().min(1).max(60).nullish(),
    // Batasnya dibaca dari `BATAS_PERTANYAAN`, bukan angka yang ditulis lagi di
    // sini. Sebelum ini tertulis 40 sementara aturannya sudah 250 — form 130
    // pertanyaan ditolak di batas sistem, jauh sebelum aturan yang sebenarnya
    // sempat membacanya, dan pesannya cuma "Data tidak valid."
    pertanyaan: z.array(pertanyaan).max(BATAS_PERTANYAAN),
    // Petunjuk tes teknis (M1). TIDAK disebut = petunjuk yang ada dibiarkan.
    petunjuk: z.string().max(BATAS_PETUNJUK).nullish(),
  }),
  // Sama seperti naskah: memberlakukan harus diminta, bukan terjadi karena
  // tidak disebut.
  z.object({ action: z.literal('TERBITKAN'), berlakukan: z.boolean().default(false) }),
  z.object({ action: z.literal('PAKAI') }),
]);

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const body = parsed.data;

  try {
    switch (body.action) {
      case 'SIMPAN': {
        const form = await simpanDrafForm(params.id, {
          judul: body.judul,
          jenisId: body.jenisId ?? null,
          pertanyaan: body.pertanyaan.map((p) => ({
            label: p.label,
            bentuk: p.bentuk as (typeof SEMUA_BENTUK)[number],
            hint: p.hint ?? null,
            pilihan: p.pilihan,
            kunci: p.kunci,
            wajib: p.wajib,
            tautanBahan: p.tautanBahan ?? null,
            berulang: p.berulang ?? false,
            maksBaris: p.maksBaris ?? null,
            syarat: p.syarat ?? null,
            subBagian: p.subBagian ?? false,
            tata: p.tata ?? null,
          })),
          ...(body.petunjuk !== undefined ? { petunjuk: body.petunjuk } : {}),
        }, user.id);
        return NextResponse.json({ ok: true, updatedAt: form.updatedAt });
      }

      case 'TERBITKAN': {
        const hasil = await terbitkanForm(params.id, body.berlakukan, user.id);
        return NextResponse.json({
          ok: true,
          versi: hasil.baris.version,
          berlaku: hasil.jadiBerlaku,
          dipaksaBerlaku: hasil.dipaksaBerlaku,
        });
      }

      case 'PAKAI': {
        const form = await aktifkanForm(params.id);
        return NextResponse.json({ ok: true, versi: form.version });
      }
    }
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}

/**
 * Pertanyaan SATU versi form — bahan pratinjau WhatsApp di tab Dokumen (optimasi #4,
 * 30 November 2026). Daftar dokumen tidak lagi membawa seluruh pertanyaan ke peramban;
 * pratinjau mengambilnya saat satu dokumen dibuka. Hanya membaca; urutannya sama dengan
 * pustaka (`sequence`), kolomnya hanya yang dibaca `teksPertanyaanWa()`.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const pertanyaan = await prisma.screeningQuestion.findMany({
    where: { formId: params.id },
    orderBy: { sequence: 'asc' },
    select: { label: true, bentuk: true, pilihan: true },
  });
  return NextResponse.json({ pertanyaan });
}

/** Lihat catatan yang sama pada route naskah — aturannya disamakan dengan sengaja. */
export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const keluarga = new URL(req.url).searchParams.get('keluarga') === '1';

  try {
    if (keluarga) {
      const hasil = await hapusKeluargaForm(params.id, user.id);
      return NextResponse.json({ ok: true, ...hasil });
    }
    const hasil = await hapusVersiForm(params.id);
    return NextResponse.json({ ok: true, versi: hasil.versi, gantinya: hasil.gantinya });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: PESAN_GALAT_SERVER }, { status: 400 });
  }
}
