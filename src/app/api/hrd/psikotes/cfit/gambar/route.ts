import { NextResponse } from 'next/server';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { UKURAN_MAKS_GANTI } from '@/lib/cfit-gambar-aturan';
import { GambarError, gantiGambarCfit } from '@/lib/cfit-gambar-simpan';

/** Unggah ke bucket — wajib runtime Node. */
export const runtime = 'nodejs';

/**
 * Ganti gambar satu soal CFIT (Tahap H6). HANYA ADMIN — peran dibaca dari
 * database lewat guard; tombol yang disembunyikan bukan penjaganya.
 *
 * Multipart: `berkas` (JPEG), `testDefinitionId`, `itemNumber`,
 * `dariGambarId`, `alasan`, `sama` ("ya"). Seluruh pemeriksaan diulang di
 * server dengan `periksaGambarBaru()` — fungsi yang sama dengan layar.
 */
export async function POST(req: Request) {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang boleh mengganti gambar soal.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const user = cekAdmin.user;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ message: 'Kiriman tidak terbaca.' }, { status: 400 });
  }
  const berkas = form.get('berkas');
  if (!(berkas instanceof Blob)) return NextResponse.json({ message: 'Berkas gambar belum dipilih.' }, { status: 400 });
  if (berkas.size > UKURAN_MAKS_GANTI) {
    return NextResponse.json({ message: 'Berkas terlalu besar (maksimal 4 MB).' }, { status: 400 });
  }
  const teks = (k: string) => {
    const v = form.get(k);
    return typeof v === 'string' ? v : '';
  };

  try {
    const hasil = await gantiGambarCfit({
      testDefinitionId: teks('testDefinitionId'),
      itemNumber: Number(teks('itemNumber')),
      dariGambarId: teks('dariGambarId'),
      isi: new Uint8Array(await berkas.arrayBuffer()),
      alasan: teks('alasan'),
      samaDikonfirmasi: teks('sama') === 'ya',
      olehId: user.id,
    });
    return NextResponse.json(hasil);
  } catch (e) {
    if (e instanceof GambarError) return NextResponse.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
