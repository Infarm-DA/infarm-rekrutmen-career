import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, buatDrafForm, buatForm, gandakanForm } from '@/lib/screening-store';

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
    // Teks kosong dibaca sebagai "belum dipilih", bukan ditolak zod: dulu
    // tolakannya berbunyi "Data tidak valid" dan HRD tidak tahu apa yang
    // kurang (28 Oktober 2026). Yang belum memilih jenis ditolak di bawah,
    // dengan kalimat yang menyebutnya.
    jenisId: z
      .string()
      .max(60)
      .nullish()
      .transform((v) => (v ? v : null)),
    judul: z.string().max(200).optional(),
    // Peran form (20 Oktober 2026 — menggantikan `ujian: boolean`). Bawaannya
    // FORM supaya pemanggil lama tidak berubah perilakunya.
    peran: z.enum(['FORM', 'UJIAN', 'PRESCREENING']).default('FORM'),
  }),
  z.object({ action: z.literal('VERSI'), akarId: z.string().min(1).max(60) }),
  // "Gandakan dokumen" tes teknis (9i C3) — salinan jadi keluarga baru berupa draf.
  z.object({ action: z.literal('GANDAKAN'), akarId: z.string().min(1).max(60) }),
]);

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  // Layar mematikan "Buat" tanpa jenis; ini menjaga panggilan yang tetap
  // sampai ke sini tanpa jenis (mis. halaman lama yang belum dimuat ulang).
  if (parsed.data.action === 'BARU' && parsed.data.peran === 'FORM' && !parsed.data.jenisId) {
    return NextResponse.json(
      { message: 'Pilih jenis form dulu. Kalau daftarnya kosong, tambahkan lewat tombol “Jenis form”.' },
      { status: 400 },
    );
  }

  try {
    const form =
      parsed.data.action === 'BARU'
        ? await buatForm(user.id, {
            jenisId: parsed.data.jenisId,
            judul: parsed.data.judul,
            peran: parsed.data.peran,
          })
        : parsed.data.action === 'GANDAKAN'
          ? await gandakanForm(parsed.data.akarId, user.id)
          : await buatDrafForm(parsed.data.akarId, user.id);
    return NextResponse.json({ ok: true, id: form.id });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // Jenis yang dipilih sudah dihapus orang lain (foreign key `jenisId`).
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return NextResponse.json(
        { message: 'Jenis form yang dipilih sudah dihapus. Muat ulang halaman, lalu pilih jenis lagi.' },
        { status: 409 },
      );
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
