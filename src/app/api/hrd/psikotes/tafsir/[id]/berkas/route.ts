import { NextResponse } from 'next/server';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { prisma } from '@/lib/prisma';
import { kodeTafsirUntukDef, sebutanAsalTafsir, tulisBerkasTafsir, type IsiTafsir } from '@/lib/tafsir';

/**
 * Unduh satu versi TAFSIR sebagai berkas berformat SAMA dengan `prisma/data/`
 * (1 November 2026) — pasangan unduh CSV norma. Versi yang dibuat di layar
 * harus bisa disamakan ke repo, kalau tidak `import:tafsir` berikutnya dari
 * terminal mengembalikan kalimat lama. DISC punya dua berkas: `?berkas=0`
 * (aturan) dan `?berkas=1` (profil).
 *
 * HANYA ADMIN, aturan yang sama dengan unduh CSV norma (K5).
 */
export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Unduh berkas tafsir khusus admin.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const user = cekAdmin.user;

  const v = await prisma.tafsirVersi.findUnique({
    where: { id: params.id },
    select: { versi: true, asal: true, sidik: true, isi: true, testDefinition: { select: { code: true, scoringMethod: true } } },
  });
  const kode = v ? kodeTafsirUntukDef(v.testDefinition) : null;
  if (!v || !kode) return NextResponse.json({ message: 'Versi tafsir tidak ditemukan.' }, { status: 404 });

  const berkas = tulisBerkasTafsir(v.isi as unknown as IsiTafsir, [
    `Diunduh dari aplikasi: tafsir ${kode} versi ${v.versi} (${sebutanAsalTafsir(v.asal)}).`,
    `Sidik isi: ${v.sidik}`,
  ]);
  const i = Number(new URL(req.url).searchParams.get('berkas') ?? '0');
  const pilih = berkas[Number.isInteger(i) && i >= 0 && i < berkas.length ? i : 0];
  const json = pilih.nama.endsWith('.json');

  return new NextResponse(pilih.teks, {
    headers: {
      'Content-Type': `${json ? 'application/json' : 'text/plain'}; charset=utf-8`,
      'Content-Disposition': `attachment; filename="${pilih.nama}"`,
      'Cache-Control': 'no-store',
    },
  });
}
