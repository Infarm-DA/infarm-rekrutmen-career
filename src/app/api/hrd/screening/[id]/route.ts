import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, aktifkan, hapusDraf, simpanDraf, terbitkan } from '@/lib/screening-store';
import { SEMUA_BENTUK } from '@/lib/screening';

export const dynamic = 'force-dynamic';

const pertanyaan = z.object({
  label: z.string().max(400),
  // Dicocokkan ke daftar bentuk yang benar-benar ditangani layar kandidat.
  // Nilai enum yang lolos ke database tapi tidak dikenal layar akan muncul
  // sebagai pertanyaan kosong di depan kandidat, tanpa error di mana pun.
  bentuk: z.enum(SEMUA_BENTUK as [string, ...string[]]),
  hint: z.string().max(400).nullable().optional(),
  pilihan: z.array(z.string().max(200)).max(30),
  wajib: z.boolean(),
});

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SIMPAN'),
    judul: z.string().max(200),
    naskah: z.string().max(20000),
    labelSetuju: z.string().max(120),
    labelTolak: z.string().max(120),
    pesanSelesai: z.string().max(2000).nullable().optional(),
    pertanyaan: z.array(pertanyaan).max(40),
  }),
  z.object({ action: z.literal('TERBITKAN') }),
  z.object({ action: z.literal('PAKAI') }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  const body = parsed.data;

  try {
    switch (body.action) {
      case 'SIMPAN': {
        // Draf sengaja disimpan APA ADANYA, tanpa pemeriksaan penerbitan. HRD
        // harus bisa meninggalkan pekerjaan setengah jadi dan melanjutkannya
        // besok; yang dijaga ketat adalah tombol Terbitkan.
        const form = await simpanDraf(params.id, {
          judul: body.judul,
          naskah: body.naskah,
          labelSetuju: body.labelSetuju,
          labelTolak: body.labelTolak,
          pesanSelesai: body.pesanSelesai ?? null,
          pertanyaan: body.pertanyaan.map((p) => ({
            label: p.label,
            bentuk: p.bentuk as (typeof SEMUA_BENTUK)[number],
            hint: p.hint ?? null,
            pilihan: p.pilihan,
            wajib: p.wajib,
          })),
        });
        return NextResponse.json({ ok: true, updatedAt: form.updatedAt });
      }

      case 'TERBITKAN': {
        const form = await terbitkan(params.id);
        return NextResponse.json({ ok: true, versi: form.version });
      }

      case 'PAKAI': {
        const form = await aktifkan(params.id);
        return NextResponse.json({ ok: true, versi: form.version });
      }
    }
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}

/**
 * Membuang draf.
 *
 * Hanya draf. Form yang sudah terbit tidak pernah bisa dihapus — persetujuan
 * kandidat merujuknya, dan riwayat yang hilang tidak bisa dipulihkan. Penolakan
 * itu ditegakkan di `hapusDraf()`, bukan di sini, supaya jalan mana pun yang
 * dipakai tetap kena aturan yang sama.
 */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  try {
    await hapusDraf(params.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: 'Tindakan gagal.' }, { status: 400 });
  }
}
