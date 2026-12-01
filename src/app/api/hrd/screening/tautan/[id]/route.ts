import { NextResponse } from 'next/server';
import { Prisma, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { periksaTanggalBuka } from '@/lib/sesi-buka';
import { periksaBukaTautan, sebutanTautan } from '@/lib/tautan-buka';
import { denganRiwayat, RiwayatGagalError } from '@/lib/riwayat-tahap';
import { lihatTautan, perpanjangTautan, PerpanjangTautanError } from '@/lib/perpanjang-tautan';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';

export const dynamic = 'force-dynamic';

/**
 * Membuka kembali tautan screening/ujian yang sudah kedaluwarsa —
 * **TANPA menerbitkan tautan baru** (29 Agustus 2026).
 *
 * Ini pintu yang berbeda dari `POST /api/hrd/screening/tautan`, dan bedanya
 * bukan kerapian:
 *
 * | | Terbitkan | Perpanjang link (aksi `PERPANJANG`; dulu `BUKA_KEMBALI`) |
 * |---|---|---|
 * | Tautan lama | **mati** | tetap hidup |
 * | Isian yang sedang diketik kandidat | hilang | utuh |
 * | Naskah & daftar form | dibekukan ulang | tetap yang lama |
 * | Kandidat perlu tautan baru | ya | **tidak** |
 *
 * Yang disentuh **hanya `expiresAt`**. Isi tautannya tidak dibaca ulang dari
 * paket lowongan: kalau ikut diperbarui, orang yang menerima tautannya minggu
 * lalu tiba-tiba menjawab pertanyaan yang baru ditambahkan sesudahnya, dan
 * jawaban dua pelamar untuk lowongan yang sama berhenti bisa disandingkan.
 *
 * Tanggalnya MUTLAK, bukan "+N hari" — sama seperti `bukaKembaliSesi()`. HRD
 * menjanjikan tanggal kepada orangnya; "tambah 7 hari" menuntut dia menghitung
 * sendiri dari batas lama yang tidak sedang dilihatnya.
 */
const schema = z.object({
  action: z.literal('BUKA_KEMBALI'),
  /** `YYYY-MM-DD`, dibaca sebagai AKHIR hari itu menurut WIB. */
  berlakuSampai: z.string().min(10).max(10),
  /**
   * Catatan, BOLEH KOSONG — menyimpang dari `bukaKembaliSesi()` yang
   * mewajibkannya, dan menyimpangnya beralasan.
   *
   * Di sana alasannya wajib karena membuka kembali sesi tes berarti memberi
   * satu orang waktu tambahan pada angka yang disandingkan dengan orang lain.
   * Di sini tidak ada angka yang disandingkan: form screening dan ujian tulis
   * tidak dihitung waktunya. Yang tersisa cuma tenggat administratif, dan kotak
   * alasan wajib untuk hal yang tidak menuntut pembelaan hanya membuat orang
   * mengetik "perpanjang" seratus kali.
   */
  catatan: z.string().max(500).optional(),
});

/**
 * Perpanjang link (9h, 30 Oktober 2026) — menggantikan BUKA_KEMBALI di layar:
 * tanggal + jam WIB, alasan opsional, link sama dikembalikan untuk disalin.
 * Isinya di `perpanjangTautan()`; BUKA_KEMBALI di bawah dipertahankan untuk
 * pemanggil lama.
 */
const schemaPerpanjang = z.object({
  action: z.literal('PERPANJANG'),
  tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jam: z.string().regex(/^\d{2}:\d{2}$/),
  alasan: z.string().max(2000).optional(),
});

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const mentah: unknown = await req.json().catch(() => null);
  // "Salin link" (10 November 2026): tampilkan link yang sama, tenggat tidak disentuh.
  if (z.object({ action: z.literal('LIHAT_LINK') }).safeParse(mentah).success) {
    try {
      return NextResponse.json({ ok: true, ...(await lihatTautan({ tautanId: params.id, olehId: user.id })) });
    } catch (e) {
      if (e instanceof PerpanjangTautanError) return NextResponse.json({ message: e.message }, { status: e.status });
      throw e;
    }
  }
  const perpanjang = schemaPerpanjang.safeParse(mentah);
  if (perpanjang.success) {
    try {
      const out = await perpanjangTautan({
        tautanId: params.id,
        tanggal: perpanjang.data.tanggal,
        jam: perpanjang.data.jam,
        alasan: perpanjang.data.alasan ?? null,
        olehId: user.id,
      });
      return NextResponse.json({ ok: true, ...out });
    } catch (e) {
      if (e instanceof PerpanjangTautanError) return NextResponse.json({ message: e.message }, { status: e.status });
      if (e instanceof RiwayatGagalError) return NextResponse.json({ message: e.message }, { status: 500 });
      throw e;
    }
  }

  const parsed = schema.safeParse(mentah);
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const body = parsed.data;

  const tautan = await prisma.screeningSubmission.findUnique({
    where: { id: params.id },
    select: {
      id: true,
      status: true,
      jenis: true,
      expiresAt: true,
      applicationId: true,
      emailTujuan: true,
    },
  });
  if (!tautan) return NextResponse.json({ message: 'Link tidak ditemukan.' }, { status: 404 });

  const sekarang = new Date();

  // Aturan yang SAMA dengan yang dipakai layar. Kalau server memakai versinya
  // sendiri, keduanya pasti menyimpang — dan yang menemukan selisihnya HRD yang
  // melihat tombolnya menyala lalu ditolak tanpa tahu apa yang salah.
  const boleh = periksaBukaTautan(tautan, sekarang);
  if (!boleh.bisa) return NextResponse.json({ message: boleh.pesan }, { status: 409 });

  const tanggal = periksaTanggalBuka(body.berlakuSampai, sekarang);
  if (!tanggal.ok) return NextResponse.json({ message: tanggal.pesan }, { status: 400 });

  // Riwayat tahap (M2a): dicatat kalau tab/keadaan berubah (Kedaluwarsa →
  // Menunggu kandidat). Memajukan tenggat yang masih hidup tidak meninggalkan baris.
  const tulis = (q: Prisma.TransactionClient) =>
    q.screeningSubmission.update({
      where: { id: tautan.id },
      data: { expiresAt: tanggal.berlakuSampai },
    });
  try {
    if (tautan.applicationId) {
      await denganRiwayat({ lamaranId: tautan.applicationId }, async (tx, riwayat) => {
        await tulis(tx);
        await riwayat.catat({ keadaan: 'diperpanjang', olehId: user.id, hanyaJikaBerubah: true });
      });
    } else {
      await tulis(prisma);
    }
  } catch (e) {
    if (e instanceof RiwayatGagalError) {
      return NextResponse.json({ message: e.message }, { status: 500 });
    }
    throw e;
  }

  /**
   * Dicatat di `review_logs` beserta siapa yang membukanya.
   *
   * `ReviewAction` sengaja TIDAK ditambah nilai baru — seluruh aksi tingkat
   * sesi memakai `COMMENT` dan dibedakan lewat teks `note`, sesuai keputusan
   * yang sudah tercatat di kepala route sesi. Tanpa catatan ini, pertanyaan
   * "kenapa tenggat orang ini berbeda" tidak ada yang bisa menjawab.
   *
   * Hanya dicatat kalau lamarannya ada sesi tesnya — `review_logs` menempel di
   * sana. Tautan yang diterbitkan untuk orang tanpa sesi tidak punya tempat
   * mencatatnya, dan itu bukan alasan menggagalkan pembukaannya.
   */
  const sesi = tautan.applicationId
    ? await prisma.application.findUnique({
        where: { id: tautan.applicationId },
        select: { testSessionId: true },
      })
    : null;

  if (sesi?.testSessionId) {
    const kapan = new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeZone: 'Asia/Jakarta',
    }).format(tanggal.berlakuSampai);
    await prisma.reviewLog.create({
      data: {
        testSessionId: sesi.testSessionId,
        reviewerId: user.id,
        action: ReviewAction.COMMENT,
        note:
          `Membuka kembali ${sebutanTautan(tautan.jenis)} sampai ${kapan}, tanpa membuat ` +
          `link baru.${body.catatan?.trim() ? ` Catatan: ${body.catatan.trim()}` : ''}`,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    expiresAt: tanggal.berlakuSampai,
    /** Tautannya sendiri TIDAK dikembalikan: ia tidak berubah, dan yang
     *  tersimpan cuma sidiknya. Yang dipegang kandidat tetap berlaku. */
  });
}
