import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { JenisForm } from '@prisma/client';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, buatDrafForm, buatForm } from '@/lib/screening-store';
import { SEMUA_JENIS_FORM } from '@/lib/screening';

export const dynamic = 'force-dynamic';

/**
 * Menambah form baru, atau membuat versi baru dari form yang sudah ada.
 *
 * Bentuknya sama dengan route naskah, dan itu disengaja: dua pustaka yang
 * aturannya sama sebaiknya juga sama cara memanggilnya, supaya perbedaan
 * perilaku di antara keduanya tidak muncul dari kelalaian.
 *
 * "Pertanyaan utama" TIDAK ada di daftar jenis — empat isian baku melekat pada
 * kandidat dan lowongan, dan kalau HRD bisa menyusun versinya sendiri, form
 * kehilangan satu-satunya cara mengenali siapa yang mengisi.
 */
const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('BARU'),
    jenis: z.enum(SEMUA_JENIS_FORM as [string, ...string[]]),
  }),
  z.object({ action: z.literal('VERSI'), akarId: z.string().min(1).max(60) }),
]);

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });

  try {
    const form =
      parsed.data.action === 'BARU'
        ? await buatForm(user.id, parsed.data.jenis as JenisForm)
        : await buatDrafForm(parsed.data.akarId, user.id);
    return NextResponse.json({ ok: true, id: form.id });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
