import { NextResponse } from 'next/server';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { dariBand, kodeNormaUntukDef, tulisCsvNorma, sebutanAsal } from '@/lib/norma';
import { bacaVersiNorma, sidikTersimpan } from '@/lib/norma-simpan';

/**
 * Unduh satu versi norma sebagai CSV berformat SAMA dengan `prisma/data/`
 * (Tahap H5) — supaya berkas di repo bisa disamakan dengan versi yang dibuat
 * dari layar, lalu di-commit. DISC punya dua berkas: `?berkas=0` dan `?berkas=1`.
 *
 * HANYA ADMIN (keputusan HRD 22 Oktober 2026, K5 — H5.6). Berkas norma yang
 * diunduh tidak lagi terikat pada layar mana pun; yang menyamakannya ke repo
 * memang admin. Melihat tabelnya di halaman tetap untuk semua HRD.
 *
 * Nama berkasnya sama dengan nama di repo, jadi bisa langsung menggantikannya.
 * Komentar `#` di berkas repo tidak ikut — yang tersimpan di database hanya
 * datanya; versi & sidiknya ditulis sebagai komentar baru (kecuali DISC, yang
 * pembacanya tidak menerima komentar).
 */
export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Unduh CSV norma khusus admin.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const user = cekAdmin.user;

  const tabel = await bacaVersiNorma(params.id);
  const kode = tabel ? kodeNormaUntukDef(tabel.testDefinition) : null;
  if (!tabel || !kode) return NextResponse.json({ message: 'Norma tidak ditemukan.' }, { status: 404 });

  const isi = dariBand(kode, tabel.bands);
  const sidik = tabel.sidik ?? sidikTersimpan(tabel.bands);
  const berkas = tulisCsvNorma(kode, isi, [
    `Diunduh dari aplikasi: ${tabel.name} versi ${tabel.version} (${sebutanAsal(tabel.asal)}).`,
    `Sidik isi: ${sidik}`,
    'Komentar berkas repo tidak ikut — salin baris datanya ke berkas di prisma/data/.',
  ]);
  const i = Number(new URL(req.url).searchParams.get('berkas') ?? '0');
  const pilih = berkas[Number.isInteger(i) && i >= 0 && i < berkas.length ? i : 0];

  return new NextResponse(pilih.teks, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${pilih.nama}"`,
      'Cache-Control': 'no-store',
    },
  });
}
