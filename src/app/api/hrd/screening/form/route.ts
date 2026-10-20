import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, buatDrafForm, buatForm } from '@/lib/screening-store';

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
 * kehilangan satu-satunya cara mengenali siapa yang mengisi. Itu tetap berlaku
 * setelah jenis form jadi data: HRD boleh menambah jenis apa pun, tapi keempat
 * isian baku selalu ikut di luar form, apa pun jenisnya.
 *
 * `jenisId` tidak dicocokkan ke daftar di sini. Yang memastikan barisnya ada
 * adalah foreign key-nya sendiri — memeriksanya dua kali berarti dua daftar
 * jenis yang pasti menyimpang suatu hari.
 */
const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('BARU'),
    // Ujian tulis TIDAK memakai jenis — lihat catatan pada
    // `ScreeningForm.jenisId` di skema. Karena itu boleh kosong di sini, dan
    // yang mewajibkannya untuk form biasa adalah `periksaFormTerbit()`, bukan
    // zod: aturannya bergantung pada isi kolom lain.
    jenisId: z.string().min(1).max(60).nullish(),
    judul: z.string().max(200).optional(),
    // Peran form (20 Oktober 2026 — menggantikan `ujian: boolean`). Bawaannya
    // FORM supaya pemanggil lama tidak berubah perilakunya.
    peran: z.enum(['FORM', 'UJIAN', 'PRESCREENING']).default('FORM'),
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
        ? await buatForm(user.id, {
            jenisId: parsed.data.jenisId ?? null,
            judul: parsed.data.judul,
            peran: parsed.data.peran,
          })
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
