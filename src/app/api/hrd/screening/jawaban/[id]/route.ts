import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { HasilTinjauanScreening } from '@prisma/client';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError } from '@/lib/screening-store';
import { jawabanSatu, tinjauJawaban } from '@/lib/screening-link';
import { susunBarisJawaban } from '@/lib/screening-tampil';
import { prisma } from '@/lib/prisma';
import { keutuhanJawaban } from '@/lib/sidik-jawaban';

export const dynamic = 'force-dynamic';

/**
 * Mencatat keputusan HRD atas satu jawaban screening.
 *
 * Yang TIDAK dilakukan di sini, dan keduanya disengaja:
 *
 *  - **Tidak membuat link tes**, bahkan untuk LANJUT. Membuat link berarti
 *    memilih tes apa saja dan berapa lama masa berlakunya; kalau dijalankan
 *    diam-diam dari sini, kandidat menerima tes yang tidak pernah dipilih
 *    siapa pun.
 *  - **Tidak mengirim surat.** Sama seperti penandaan tahap lain di
 *    `pipeline.ts` — ini pencatatan atas keputusan, bukan pemberitahuan.
 *
 * **Sejak G2 (24 Oktober 2026) TIDAK menerima "Tidak lolos"** dan tidak
 * menimpa keputusan yang sudah ada. Tidak lolos selalu lewat jendela Tidak
 * lolos di Progress rekrutmen (route lamaran: alasan wajib, kabar, tahap
 * keluar, riwayat `tidak_lolos`); route ini dulu mencatatnya tanpa satu pun
 * dari itu. "Cadangan" di sini hanya untuk jawaban prescreening/form — tes
 * teknis memakai Cadangan umum dari menu ⋯. Mengubah keputusan = batalkan
 * dulu (Batalkan cadangan); Tidak lolos final sejak 9i.
 */
const schema = z.object({
  hasil: z.enum([
    HasilTinjauanScreening.LANJUT,
    HasilTinjauanScreening.CADANGAN,
    HasilTinjauanScreening.TIDAK_LOLOS,
  ]),
  catatan: z.string().max(2000).nullable().optional(),
});

/**
 * Satu jawaban screening, untuk jendela tinjauan di halaman Progress rekrutmen.
 *
 * Dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar lamaran —
 * lihat catatan pada `jawabanSatu()`. Pemetaannya lewat `susunBarisJawaban()`
 * yang sama dengan yang dipakai layar mana pun, supaya tidak ada dua versi.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const baris = await jawabanSatu(params.id);
  if (!baris) {
    return NextResponse.json({ message: 'Jawaban tidak ditemukan.' }, { status: 404 });
  }
  // Prescreening lewat WhatsApp tidak punya jawaban yang tersimpan — yang ada
  // hanya keputusan HRD (diambil dari baris tabel).
  if (baris.jenis === 'PRESCREENING_WA') {
    return NextResponse.json(
      { message: 'Prescreening ini lewat WhatsApp. Jawabannya ada di WhatsApp, tidak tercatat di aplikasi.' },
      { status: 404 },
    );
  }
  // Sidik dihitung ulang dari baris TERSIMPAN (3e): "jawaban utuh sejak dikirim".
  const s = await prisma.screeningSubmission.findUnique({
    where: { id: params.id },
    select: {
      jawaban: true,
      namaDiisi: true,
      emailDiisi: true,
      jabatanDiisi: true,
      posisiDiisi: true,
      teleponDiisi: true,
      agreedAt: true,
      jawabanSidik: true,
    },
  });
  const keutuhan = s ? keutuhanJawaban({ ...s, dikirimPada: s.agreedAt }) : null;
  return NextResponse.json({ ok: true, baris: { ...susunBarisJawaban({ ...baris, jenis: baris.jenis }, new Date()), keutuhan } });
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  if (parsed.data.hasil === HasilTinjauanScreening.TIDAK_LOLOS) {
    return NextResponse.json(
      { message: 'Tidak lolos dicatat lewat jendela Tidak lolos (menu ⋯ pada baris kandidat), bukan dari sini.' },
      { status: 409 },
    );
  }

  try {
    const out = await tinjauJawaban({
      id: params.id,
      hasil: parsed.data.hasil,
      catatan: parsed.data.catatan ?? null,
      olehId: user.id,
      satuKeputusan: true,
    });
    return NextResponse.json({ ok: true, hasil: out.hasilTinjauan });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
