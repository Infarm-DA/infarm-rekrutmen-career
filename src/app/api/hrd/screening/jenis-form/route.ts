import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { z } from 'zod';
import { getApiHrdUser } from '@/lib/guards';
import { ScreeningError, buatJenisForm, hapusJenisForm } from '@/lib/screening-store';
import { BATAS_NAMA_JENIS } from '@/lib/screening';

export const dynamic = 'force-dynamic';

/**
 * Jenis form screening — ditambah dan dihapus HRD lewat layar.
 *
 * Sebelum 24 Agustus 2026 ini `enum JenisForm` di Postgres, jadi menambah satu
 * jenis menuntut migrasi — artinya orang yang bisa membuka terminal. Aplikasi
 * ini dioperasikan HRD sepenuhnya lewat UI, dan yang perlu terminal untuk
 * mengubahnya tidak akan pernah diubah.
 *
 * Boleh HRD biasa, bukan hanya admin. Jenis form cuma label pengelompokan:
 * menambahnya tidak berakibat apa pun di luar aplikasi, tidak mengirim apa pun,
 * dan tidak mengubah satu pun form yang sudah ada. Yang dibatasi seharusnya
 * penerbitan, bukan penyusunan.
 *
 * Aturan namanya ada di `periksaNamaJenisForm()` — murni, dipakai layar DAN
 * server. Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang, dan
 * penyimpangannya muncul sebagai "sudah saya isi kok ditolak" dari orang yang
 * tidak bisa memperbaiki apa pun.
 */
const schema = z.object({
  nama: z.string().min(1).max(BATAS_NAMA_JENIS),
  keterangan: z.string().max(300).nullable().optional(),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });

  try {
    const jenis = await buatJenisForm(parsed.data.nama, parsed.data.keterangan);
    return NextResponse.json({ ok: true, id: jenis.id, nama: jenis.nama });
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
 * Menghapus satu jenis.
 *
 * Id-nya lewat query, bukan route tersendiri: tindakannya cuma satu, dan satu
 * berkas route lagi untuk satu DELETE hanya menambah tempat yang harus diingat.
 */
export async function DELETE(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ message: 'Jenis mana yang dihapus?' }, { status: 400 });

  try {
    const hasil = await hapusJenisForm(id);
    return NextResponse.json({ ok: true, nama: hasil.nama });
  } catch (error) {
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    return NextResponse.json({ message: PESAN_GALAT_SERVER }, { status: 400 });
  }
}
