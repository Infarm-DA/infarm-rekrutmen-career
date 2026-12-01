import { NextResponse } from 'next/server';
import { getApiHrdUser } from '@/lib/guards';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { bacaGambarCfit, definisiBank, folderRepo, HEADER_GAMBAR_CFIT, namaBerkasRepo } from '@/lib/cfit-gambar';
import { lingkunganUji } from '@/lib/lingkungan';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

/** Diunduh dari bucket (berkas repo hanya di lingkungan uji, sejak Deploy 2), jadi wajib runtime Node. */
export const runtime = 'nodejs';

/**
 * Pelayan gambar soal CFIT BERLAKU untuk HRD, menurut nomor soal — dipakai
 * halaman hasil dan halaman bank soal (selama soalnya belum punya baris di
 * bucket).
 *
 * Tanpa ini, halaman hasil hanya bisa menampilkan "soal 23 dijawab C" — dan itu
 * tidak bisa ditelusuri siapa pun.
 *
 * `?bank=contoh` membuka bank soal CONTOH (Simulasi). Di sini bank boleh
 * datang dari URL, berbeda dari route kandidat: HRD memang berhak melihat
 * kedua bank, jadi URL tidak membuka apa pun yang tidak boleh dilihatnya.
 *
 * `middleware.ts` sudah menjaga seluruh `/api/hrd/**`, tapi penjagaannya tetap
 * diulang di sini lewat `getApiHrdUser()` — peran dan status akun dibaca dari
 * database, bukan dari isi token.
 */
export async function GET(req: Request, props: { params: Promise<{ nomor: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const sumber = new URL(req.url).searchParams.get('bank') === 'contoh' ? 'CONTOH' : 'ASLI';
  const def = await definisiBank(sumber);
  const gambar = def ? await bacaGambarCfit(def.id, Number(params.nomor), sumber) : null;
  if (!gambar) {
    // Lingkungan uji SAJA (P4, 20 November 2026): sebutkan sebabnya supaya satu
    // kali membuka alamat ini di Preview cukup untuk tahu apakah berkas arsip
    // ikut paket. Produksi tetap satu kalimat tanpa keterangan apa pun.
    if (lingkunganUji()) {
      const berkas = join(process.cwd(), folderRepo(sumber), namaBerkasRepo(Number(params.nomor) || 1));
      return NextResponse.json(
        {
          message: 'Gambar soal tidak ditemukan.',
          sebab: !def ? 'definisi tes CFIT tidak ada di database' : existsSync(berkas) ? 'berkas ada di paket, tapi tidak terbaca' : 'berkas arsip TIDAK ada di paket function',
          berkasDicari: berkas,
        },
        { status: 404 },
      );
    }
    return NextResponse.json({ message: 'Gambar soal tidak ditemukan.' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(gambar.isi), { headers: HEADER_GAMBAR_CFIT });
}
