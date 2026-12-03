import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { bolehUbahTemplate, PESAN_TEMPLATE_HANYA_ADMIN } from '@/lib/hak-template';
import { JENIS_TEMPLATE_WA } from '@/lib/template-wa';
import {
  TemplateWaError,
  aturAktifTemplateWa,
  buatTemplateWa,
  daftarTemplateWa,
  jadikanBawaanTemplateWa,
} from '@/lib/template-wa-store';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

export const dynamic = 'force-dynamic';

/**
 * Template pesan WhatsApp (22 September 2026). Dulu boleh HRD biasa; sejak
 * putaran 3 (3 Desember 2026, keputusan #10) MENYIMPAN di sini admin saja —
 * satu-satunya jenisnya Undangan interview, dan HRD biasa hanya boleh mengubah
 * template prescreening (`bolehUbahTemplate()`). Membaca (GET) tetap semua HRD.
 */
const jenisSchema = z.enum(JENIS_TEMPLATE_WA);

export async function GET(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  const jenis = jenisSchema.safeParse(new URL(req.url).searchParams.get('jenis') ?? 'UNDANGAN_INTERVIEW');
  if (!jenis.success) return NextResponse.json({ message: 'Jenis tidak dikenal.' }, { status: 400 });
  return NextResponse.json({ templates: await daftarTemplateWa(jenis.data) });
}

const buatSchema = z.object({
  jenis: jenisSchema,
  judul: z.string().max(200),
  isi: z.string().max(8000),
});

/**
 * Menandai variasi default (Tahap H3). `id` null = lepaskan default. Dikirim
 * sebagai `action: 'BAWAAN'` lewat POST yang sama, supaya tidak ada route baru
 * untuk satu saklar.
 */
const bawaanSchema = z.object({
  action: z.literal('BAWAAN'),
  jenis: jenisSchema,
  id: z.string().min(1).max(60).nullable(),
});

/** Ikut rotasi atau tidak (27 Oktober 2026) — menggantikan default. */
const aktifSchema = z.object({
  action: z.literal('AKTIF'),
  id: z.string().min(1).max(60),
  aktif: z.boolean(),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  // Setiap aksi POST (buat, BAWAAN, AKTIF) menyimpan template Undangan interview.
  if (!bolehUbahTemplate(user.role, 'UNDANGAN_INTERVIEW')) {
    return NextResponse.json({ message: PESAN_TEMPLATE_HANYA_ADMIN }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  const aktif = aktifSchema.safeParse(body);
  if (aktif.success) {
    try {
      await aturAktifTemplateWa(aktif.data.id, aktif.data.aktif, user.id);
      return NextResponse.json({ ok: true });
    } catch (error) {
      if (error instanceof TemplateWaError) {
        return NextResponse.json({ message: error.message }, { status: 404 });
      }
      throw error;
    }
  }
  const bawaan = bawaanSchema.safeParse(body);
  if (bawaan.success) {
    try {
      await jadikanBawaanTemplateWa(bawaan.data.jenis, bawaan.data.id, user.id);
      return NextResponse.json({ ok: true });
    } catch (error) {
      if (error instanceof TemplateWaError) {
        return NextResponse.json({ message: error.message }, { status: 404 });
      }
      throw error;
    }
  }
  const parsed = buatSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  try {
    const t = await buatTemplateWa(parsed.data, user.id);
    return NextResponse.json({ ok: true, id: t.id });
  } catch (error) {
    if (error instanceof TemplateWaError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    throw error;
  }
}
