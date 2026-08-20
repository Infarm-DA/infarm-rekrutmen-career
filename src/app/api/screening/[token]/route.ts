import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  JawabanError,
  simpanPenolakan,
  simpanPersetujuan,
} from '@/lib/screening-link';
import { BATAS_ALASAN_TOLAK, BATAS_EMAIL, BATAS_NAMA } from '@/lib/screening';

export const dynamic = 'force-dynamic';

/**
 * Satu-satunya jalan mengubah keadaan satu tautan screening.
 *
 * TIDAK lewat `middleware.ts` — kandidat tidak punya akun. Yang menjaganya
 * tanda tangan pada tokennya, diperiksa ulang di dalam `simpanPersetujuan()` /
 * `simpanPenolakan()`, bukan di sini: gerbang yang berada di route bisa
 * dilewati route lain yang lupa memasangnya.
 *
 * Sengaja hanya POST. Kalau "tidak bersedia" bisa dicapai dengan MEMBUKA sebuah
 * alamat, pemindai antivirus dan penyaring spam yang membuka setiap tautan di
 * dalam pesan akan mematikan lamaran orang sebelum dia sempat membacanya.
 */

const jawaban = z.object({
  questionId: z.string().min(1).max(60),
  // Panjangnya dibatasi di sini juga, bukan hanya di pemeriksaan isian: yang di
  // sana memberi pesan yang enak dibaca, yang di sini menolak kiriman yang
  // ukurannya memang dimaksudkan untuk membebani.
  nilai: z.union([z.string().max(6000), z.array(z.string().max(300)).max(60), z.null()]),
});

const schema = z.discriminatedUnion('aksi', [
  z.object({
    aksi: z.literal('SETUJU'),
    nama: z.string().max(BATAS_NAMA + 50),
    email: z.string().max(BATAS_EMAIL + 50),
    jabatan: z.string().max(200),
    posisi: z.string().max(200),
    jawaban: z.array(jawaban).max(60),
  }),
  z.object({
    aksi: z.literal('TOLAK'),
    alasan: z.string().max(BATAS_ALASAN_TOLAK).nullable().optional(),
  }),
]);

export async function POST(req: Request, { params }: { params: { token: string } }) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Data yang dikirim tidak dikenali.' }, { status: 400 });
  }
  const body = parsed.data;

  // Jejak persetujuan diambil dari permintaan yang MENEKAN tombolnya, bukan dari
  // permintaan yang membuka halamannya — itu bedanya antara "dia menyetujui dari
  // sini" dan "halamannya pernah terbuka di sini".
  const jejak = {
    ip: req.headers.get('x-forwarded-for'),
    userAgent: req.headers.get('user-agent'),
  };

  try {
    if (body.aksi === 'TOLAK') {
      await simpanPenolakan(params.token, body.alasan ?? null, jejak);
      return NextResponse.json({ ok: true });
    }

    const hasil = await simpanPersetujuan(
      params.token,
      {
        nama: body.nama,
        email: body.email,
        jabatan: body.jabatan,
        posisi: body.posisi,
        jawaban: body.jawaban,
      },
      jejak,
    );

    return NextResponse.json({ ok: true, pesanSelesai: hasil.pesanSelesai });
  } catch (error) {
    if (error instanceof JawabanError) {
      // 409, bukan 400: yang salah bukan bentuk kiriman melainkan keadaannya —
      // tautannya sudah dijawab, sudah kedaluwarsa, atau isiannya belum lengkap.
      return NextResponse.json(
        { message: error.message, masalah: error.masalah },
        { status: 409 },
      );
    }
    // Sebabnya TIDAK diteruskan ke layar kandidat. Pesan error dari database
    // menyebut nama tabel dan kolom, dan yang membaca layar ini orang luar.
    console.error('[screening] gagal menyimpan jawaban', error);
    return NextResponse.json(
      { message: 'Terjadi gangguan di sisi kami. Coba lagi beberapa saat.' },
      { status: 500 },
    );
  }
}
