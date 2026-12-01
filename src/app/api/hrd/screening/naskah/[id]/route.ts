import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import {
  ScreeningError,
  aktifkanNaskah,
  hapusKeluargaNaskah,
  hapusVersiNaskah,
  simpanDrafNaskah,
  terbitkanNaskah,
} from '@/lib/screening-store';

export const dynamic = 'force-dynamic';

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SIMPAN'),
    judul: z.string().max(200),
    naskah: z.string().max(20000),
    labelSetuju: z.string().max(120),
    labelTolak: z.string().max(120),
    pesanSelesai: z.string().max(2000).nullable().optional(),
  }),
  // `berlakukan` sengaja BUKAN default true. Menerbitkan berarti membekukan;
  // memberlakukan berarti seluruh kandidat lowongan itu langsung menerima
  // naskah baru. Yang kedua harus diminta, bukan terjadi karena tidak disebut.
  z.object({ action: z.literal('TERBITKAN'), berlakukan: z.boolean().default(false) }),
  z.object({ action: z.literal('PAKAI') }),
]);

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const body = parsed.data;

  try {
    switch (body.action) {
      case 'SIMPAN': {
        // Draf sengaja disimpan APA ADANYA, tanpa pemeriksaan penerbitan. HRD
        // harus bisa meninggalkan pekerjaan setengah jadi dan melanjutkannya
        // besok; yang dijaga ketat adalah tombol Terbitkan.
        const naskah = await simpanDrafNaskah(params.id, {
          judul: body.judul,
          naskah: body.naskah,
          labelSetuju: body.labelSetuju,
          labelTolak: body.labelTolak,
          pesanSelesai: body.pesanSelesai ?? null,
        });
        return NextResponse.json({ ok: true, updatedAt: naskah.updatedAt });
      }

      case 'TERBITKAN': {
        const hasil = await terbitkanNaskah(params.id, body.berlakukan);
        return NextResponse.json({
          ok: true,
          versi: hasil.baris.version,
          berlaku: hasil.jadiBerlaku,
          // Penerbitan pertama berlaku sendiri walau tidak diminta. Layar harus
          // bisa mengatakannya, bukan diam-diam menampilkan hasil yang berbeda
          // dari tombol yang barusan ditekan.
          dipaksaBerlaku: hasil.dipaksaBerlaku,
        });
      }

      case 'PAKAI': {
        const naskah = await aktifkanNaskah(params.id);
        return NextResponse.json({ ok: true, versi: naskah.version });
      }
    }
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}

/**
 * Menghapus satu versi, atau seluruh naskah beserta semua versinya.
 *
 * DUA TINDAKAN yang dibedakan `?keluarga=1`, bukan dua route: yang dikerjakan
 * sama — membuang naskah — dan yang berbeda cuma cakupannya. Dua alamat untuk
 * satu maksud berarti dua tempat yang harus sama-sama diingat saat aturannya
 * berubah.
 *
 * Menghapus satu versi menolak kalau ada rujukan yang akan putus: persetujuan
 * kandidat, versi lanjutan, atau lowongan yang memakainya. Menghapus seluruh
 * naskah tidak menolak lowongan — di situ HRD memang menyatakan naskah ini tidak
 * dipakai lagi — dan naskah yang sudah pernah disetujui diarsipkan, bukan
 * dihapus. Semuanya ditegakkan di `screening-store.ts`, bukan di sini, supaya
 * jalan mana pun yang dipakai tetap kena aturan yang sama.
 */
export async function DELETE(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const keluarga = new URL(req.url).searchParams.get('keluarga') === '1';

  try {
    if (keluarga) {
      const hasil = await hapusKeluargaNaskah(params.id);
      return NextResponse.json({ ok: true, ...hasil });
    }
    const hasil = await hapusVersiNaskah(params.id);
    return NextResponse.json({ ok: true, versi: hasil.versi, gantinya: hasil.gantinya });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: PESAN_GALAT_SERVER }, { status: 400 });
  }
}
