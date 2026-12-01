import { NextResponse } from 'next/server';
import { galatKlien, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { ReviewAction } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { PengirimanError, kirimUlang } from '@/lib/pengiriman';
import { SessionActionError } from '@/lib/sessions';

export const dynamic = 'force-dynamic';
// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

/**
 * Mengirim ulang satu surat yang gagal.
 *
 * Sengaja satu baris per permintaan, bukan sekaligus semuanya dalam satu
 * panggilan: pengiriman lewat SMTP bisa memakan beberapa detik per surat, dan
 * function di Vercel punya batas umur. Pengiriman berkelompok dicicil dari sisi
 * layar — satu permintaan per baris, berurutan — sehingga sebanyak apa pun
 * antreannya tidak pernah terpotong di tengah jalan.
 */
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  try {
    const out = await kirimUlang(params.id, user.id);

    const baris = await prisma.mailDelivery.findUnique({
      where: { id: params.id },
      select: { testSessionId: true },
    });

    // Jejak tetapnya di riwayat sesi, sama seperti pengiriman pertama.
    if (baris?.testSessionId) {
      await prisma.reviewLog.create({
        data: {
          testSessionId: baris.testSessionId,
          reviewerId: user.id,
          action: ReviewAction.COMMENT,
          note: `Kirim ulang surat. ${out.catatan}`,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      terkirim: out.hasil.terkirim,
      catatan: out.catatan,
      // Muncul hanya kalau link baru sudah terbit tapi suratnya tetap gagal —
      // satu-satunya kesempatan HRD menyalinnya sebelum hilang selamanya.
      linkBaruGagal: out.linkBaruGagal,
    });
  } catch (error) {
    if (error instanceof PengirimanError || error instanceof SessionActionError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, 'Pengiriman ulang gagal.');
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
