import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  JawabanError,
  simpanPenolakan,
  simpanPersetujuan,
  simpanSementara,
} from '@/lib/screening-link';
import {
  BATAS_ALASAN_TOLAK,
  BATAS_EMAIL,
  BATAS_NAMA,
  BATAS_PERTANYAAN,
  BATAS_TEKS_PANJANG,
  BATAS_MAKS_BARIS,
} from '@/lib/screening';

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

const nilaiSatu = z.object({
  questionId: z.string().min(1).max(60),
  nilai: z.union([z.string().max(BATAS_TEKS_PANJANG + 1000), z.array(z.string().max(300)).max(100), z.null()]),
});

const jawaban = z.object({
  /**
   * Kelompok berulang (M1b, K-J): entri ber-id judul bagiannya, tiap baris
   * daftar jawaban biasa. Batasnya diturunkan dari `BATAS_MAKS_BARIS`; yang
   * memberi pesan terbaca tetap `periksaIsianKandidat()`.
   */
  baris: z.array(z.array(nilaiSatu).max(BATAS_PERTANYAAN)).max(BATAS_MAKS_BARIS + 5).optional(),
  questionId: z.string().min(1).max(60),
  // Panjangnya dibatasi di sini juga, bukan hanya di pemeriksaan isian: yang di
  // sana memberi pesan yang enak dibaca, yang di sini menolak kiriman yang
  // ukurannya memang dimaksudkan untuk membebani.
  //
  // Angkanya DITURUNKAN dari `BATAS_TEKS_PANJANG`, bukan angka bulat yang
  // kebetulan cukup — alasannya sama dengan `jawaban` di bawah. Kelonggarannya
  // disengaja: yang menolak dengan pesan yang bisa dibaca orang
  // `periksaIsianKandidat()`, dan pemeriksaan itu harus sempat berjalan.
  nilai: z.union([
    z.string().max(BATAS_TEKS_PANJANG + 1000),
    z.array(z.string().max(300)).max(100),
    z.null(),
  ]),
});

/** Isian kandidat — sama untuk SETUJU dan, sejak 20 Oktober 2026, TOLAK ber-SoW. */
const isianSchema = {
    nama: z.string().max(BATAS_NAMA + 50),
    email: z.string().max(BATAS_EMAIL + 50),
    jabatan: z.string().max(200),
    posisi: z.string().max(200),
    /** Nomor WhatsApp — formulir data diri saja (K-K). */
    telepon: z.string().max(60).optional(),
    /**
     * Batasnya diturunkan dari `BATAS_PERTANYAAN`, BUKAN angka tersendiri
     * (29 Agustus 2026).
     *
     * Sebelumnya `.max(60)`, ditulis waktu form paling panjang masih belasan
     * pertanyaan. Batas penyusunan form dinaikkan 40 → 250 pada 27 Agustus
     * supaya form kandidat Infarm yang ±130 pertanyaan bisa diterbitkan —
     * tetapi angka di sini ikut tertinggal. Akibatnya form itu **bisa disusun,
     * bisa diterbitkan, bisa dibuka kandidat, lalu ditolak saat dikirim**,
     * dengan pesan "Data yang dikirim tidak dikenali" yang tidak menerangkan
     * apa pun dan tidak bisa diperbaiki orang yang membacanya.
     *
     * Tidak ada error di sisi HRD saat itu terjadi: yang menemukannya kandidat,
     * setelah mengisi seratus tiga puluh kotak.
     *
     * Karena itu angkanya sekarang DITURUNKAN dari sumber yang sama. Dua angka
     * untuk satu batas pasti menyimpang lagi suatu hari — dan penyimpangannya
     * muncul persis di titik ini, di tangan orang yang sedang dinilai.
     *
     * Kelonggaran sedikit di atasnya disengaja: tautan yang membawa beberapa
     * form sekaligus (formulir + ujian) menghasilkan jawaban sebanyak jumlah
     * seluruh pertanyaannya, bukan satu form saja.
     */
    jawaban: z.array(jawaban).max(BATAS_PERTANYAAN * 4),
};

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

export async function POST(req: Request, { params }: { params: { token: string } }) {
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
