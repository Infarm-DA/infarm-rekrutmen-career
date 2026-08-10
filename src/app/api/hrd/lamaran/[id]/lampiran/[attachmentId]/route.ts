import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { MailboxError, ambilLampiran } from '@/lib/mailbox';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Mengalirkan satu lampiran dari mailbox ke browser HRD.
 *
 * Berkas ini berasal dari orang luar, jadi diperlakukan sebagai data tidak
 * tepercaya:
 *   - selalu dikirim sebagai UNDUHAN, tidak pernah ditampilkan di dalam halaman.
 *     HTML/SVG kiriman orang yang dibuka inline dari domain sendiri adalah
 *     lubang XSS;
 *   - tipe isinya dipaksa octet-stream, tidak memakai tipe yang diakui pengirim;
 *   - nama berkasnya dibersihkan sebelum masuk header.
 */
export async function GET(
  _req: Request,
  { params }: { params: { id: string; attachmentId: string } },
) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  // Lampiran harus benar-benar milik lamaran di URL — id di path yang
  // menentukan, bukan sekadar id lampiran yang ditebak.
  const lampiran = await prisma.applicationAttachment.findFirst({
    where: { id: params.attachmentId, applicationId: params.id },
    select: { id: true },
  });
  if (!lampiran) {
    return NextResponse.json({ message: 'Lampiran tidak ditemukan.' }, { status: 404 });
  }

  try {
    const berkas = await ambilLampiran(lampiran.id);
    const aman = namaAman(berkas.filename);

    return new NextResponse(new Uint8Array(berkas.data), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': String(berkas.data.length),
        'Content-Disposition': `attachment; filename="${aman.ascii}"; filename*=UTF-8''${aman.utf8}`,
        // Isinya diambil dari mailbox setiap kali; jangan sampai tersimpan di
        // cache bersama atau di proxy.
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    if (error instanceof MailboxError) {
      return NextResponse.json({ message: error.message }, { status: 502 });
    }
    throw error;
  }
}

/**
 * Membersihkan nama berkas kiriman orang luar sebelum masuk header HTTP.
 * Membuang pemisah path, tanda kutip, dan karakter kendali — ketiganya bisa
 * dipakai memalsukan header atau menulis ke luar folder tujuan.
 */
function namaAman(nama: string) {
  const dasar = nama.split(/[/\\]/).pop() ?? 'lampiran';
  // eslint-disable-next-line no-control-regex
  const bersih = dasar.replace(/[\u0000-\u001f"\\]/g, '').trim() || 'lampiran';
  const ascii = bersih.replace(/[^\x20-\x7e]/g, '_');
  return { ascii, utf8: encodeURIComponent(bersih) };
}
