import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { bolehUbahTemplate, PESAN_TEMPLATE_HANYA_ADMIN } from '@/lib/hak-template';
import { TemplateWaError, hapusTemplateWa, ubahTemplateWa } from '@/lib/template-wa-store';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

export const dynamic = 'force-dynamic';

const ubahSchema = z.object({ judul: z.string().max(200), isi: z.string().max(8000) });

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  if (!bolehUbahTemplate(user.role, 'UNDANGAN_INTERVIEW')) {
    return NextResponse.json({ message: PESAN_TEMPLATE_HANYA_ADMIN }, { status: 403 });
  }
  const parsed = ubahSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  try {
    await ubahTemplateWa(params.id, parsed.data, user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof TemplateWaError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    throw error;
  }
}

export async function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });
  if (!bolehUbahTemplate(user.role, 'UNDANGAN_INTERVIEW')) {
    return NextResponse.json({ message: PESAN_TEMPLATE_HANYA_ADMIN }, { status: 403 });
  }
  try {
    await hapusTemplateWa(params.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof TemplateWaError) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    throw error;
  }
}
