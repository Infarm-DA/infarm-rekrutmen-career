import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { KonflikDokumenError, ScreeningError, simpanDokumen } from '@/lib/screening-store';
import { BATAS_PERTANYAAN, BATAS_PETUNJUK, SEMUA_BENTUK } from '@/lib/screening';

export const dynamic = 'force-dynamic';

/**
 * Penyimpan penyunting dokumen halaman penuh (M1, 23 Oktober 2026).
 *
 * Satu tindakan, dua tombol: `terbitkan: true` = "Simpan sebagai versi N+1"
 * (terbit DAN berlaku), `false` = "Simpan draf". Isinya `simpanDokumen()`,
 * satu transaksi. Izin sama dengan Pengaturan lowongan: semua HRD.
 *
 * Batas tiap kolom sama dengan route form lama (`form/[id]`) — dua batas untuk
 * kolom yang sama pasti menyimpang, dan yang lebih ketat menolak isian yang
 * diterima jalur lain dengan pesan "Data tidak valid".
 */
const pertanyaan = z.object({
  label: z.string().max(400),
  bentuk: z.enum(SEMUA_BENTUK as [string, ...string[]]),
  hint: z.string().max(400).nullable().optional(),
  pilihan: z.array(z.string().max(200)).max(30),
  kunci: z.array(z.string().max(200)).max(30).default([]),
  wajib: z.boolean(),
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
  // Petunjuk tampilan (26 Nov 2026) — bentuknya disaring bacaTata() saat disimpan.
  tata: z.record(z.unknown()).nullish(),
});

const schema = z.object({
  judul: z.string().max(200),
  jenisId: z.string().min(1).max(60).nullish(),
  petunjuk: z.string().max(BATAS_PETUNJUK).nullish(),
  pertanyaan: z.array(pertanyaan).max(BATAS_PERTANYAAN),
  dariVersiId: z.string().min(1).max(60).nullable(),
  drafDiubahPada: z.number().int().nonnegative().nullable(),
  terbitkan: z.boolean(),
  /** Jalan darurat admin atas dokumen tes teknis terkunci (9i 6c, C5). */
  darurat: z.object({ alasan: z.string().max(2000) }).optional(),
});

export async function POST(req: Request, props: { params: Promise<{ akarId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const b = parsed.data;

  try {
    const hasil = await simpanDokumen(params.akarId, user.id, {
      draf: {
        judul: b.judul,
        jenisId: b.jenisId ?? null,
        petunjuk: b.petunjuk ?? null,
        pertanyaan: b.pertanyaan.map((p) => ({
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
      },
      dariVersiId: b.dariVersiId,
      drafDiubahPada: b.drafDiubahPada,
      terbitkan: b.terbitkan,
      // Peran dari guard (database), bukan dari layar.
      darurat: b.darurat ? { admin: user.role === 'ADMIN', alasan: b.darurat.alasan } : null,
    });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (error) {
    if (error instanceof KonflikDokumenError) {
      return NextResponse.json({ message: error.message, konflik: true }, { status: 409 });
    }
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
