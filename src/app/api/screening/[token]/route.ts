import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  JawabanError,
  simpanPenolakan,
  simpanPersetujuan,
  simpanSementara,
} from '@/lib/screening-link';
import { BATAS_ALASAN_TOLAK } from '@/lib/screening';
import { isianSchema } from '@/lib/isian-kandidat-skema';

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

const schema = z.discriminatedUnion('aksi', [
  z.object({ aksi: z.literal('SETUJU'), ...isianSchema }),
  /**
   * Simpan sementara formulir data diri berlangkah (M1b, K-I) — BUKAN jawaban.
   * Bentuknya sama dengan isian lengkap (yang setengah kosong pun sah di
   * sini); `simpanSementara()` tidak memeriksa isinya dan tidak menyentuh
   * status, isian baku, maupun riwayat.
   */
  z.object({ aksi: z.literal('SIMPAN_SEMENTARA'), langkah: z.number().int().min(0).max(500), isian: z.object(isianSchema) }),
  z.object({
    aksi: z.literal('TOLAK'),
    alasan: z.string().max(BATAS_ALASAN_TOLAK).nullable().optional(),
    /**
     * Jawaban kandidat yang TIDAK menyetujui SoW (20 Oktober 2026, keputusan
     * HRD): tersimpan juga, karena keputusannya tetap di HRD. Wajib pada tautan
     * ber-SoW — `simpanPenolakan()` yang menolaknya kalau tidak ada.
     */
    isian: z.object(isianSchema).optional(),
  }),
]);

export async function POST(req: Request, props: { params: Promise<{ token: string }> }) {
  const params = await props.params;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    /**
     * Sebabnya DICATAT di server, walau tidak diteruskan ke layar kandidat.
     *
     * Tanpa ini, penolakan di sini tidak meninggalkan jejak di mana pun:
     * "Data yang dikirim tidak dikenali" muncul di layar orang luar, halamannya
     * ditutup, dan tidak ada satu pun tempat yang bisa ditengok untuk mengetahui
     * apa yang sebenarnya ditolak. Itulah yang terjadi 29 Agustus 2026, ketika
     * batas jumlah jawaban di sini tertinggal di 60 sementara form yang terbit
     * berisi ±130 pertanyaan.
     *
     * Yang dicatat cuma BENTUK masalahnya — jalur dan jenis kesalahannya, bukan
     * isi jawabannya: baris log ini menyangkut orang yang sedang dinilai.
     */
    console.error(
      '[screening] kiriman ditolak zod',
      parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.code}`).join(' · '),
    );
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
    if (body.aksi === 'SIMPAN_SEMENTARA') {
      await simpanSementara(params.token, body.isian, body.langkah);
      return NextResponse.json({ ok: true });
    }
    if (body.aksi === 'TOLAK') {
      await simpanPenolakan(params.token, body.alasan ?? null, jejak, body.isian ?? null);
      return NextResponse.json({ ok: true });
    }

    const hasil = await simpanPersetujuan(
      params.token,
      {
        nama: body.nama,
        email: body.email,
        jabatan: body.jabatan,
        posisi: body.posisi,
        ...(body.telepon !== undefined ? { telepon: body.telepon } : {}),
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
