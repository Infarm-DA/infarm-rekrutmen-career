import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { bacaGambarCfit, HEADER_GAMBAR_CFIT } from '@/lib/cfit-gambar';

/** Berkasnya dibaca dari disk, jadi wajib runtime Node. */
export const runtime = 'nodejs';

/**
 * Pelayan gambar soal CFIT untuk HRD, dipakai halaman hasil.
 *
 * Tanpa ini, halaman hasil hanya bisa menampilkan "soal 23 dijawab C" — dan itu
 * tidak bisa ditelusuri siapa pun: HRD tidak punya cara melihat soal seperti apa
 * yang salah, sehingga hasil CFIT hanya bisa dipercaya atau tidak dipercaya,
 * tidak bisa diperiksa.
 *
 * `middleware.ts` sudah menjaga seluruh `/api/hrd/**`, tapi penjagaannya tetap
 * diulang di sini lewat `getApiHrdUser()` — peran dan status akun dibaca dari
 * database, bukan dari isi token, jadi akun yang dinonaktifkan berhenti seketika
 * dan bukan setelah tokennya kedaluwarsa.
 */
export async function GET(_req: Request, { params }: { params: { nomor: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak berhak.' }, { status: 401 });

  const gambar = await bacaGambarCfit(Number(params.nomor));
  if (!gambar) {
    return NextResponse.json({ message: 'Gambar soal tidak ditemukan.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(gambar.isi), { headers: HEADER_GAMBAR_CFIT });
}
