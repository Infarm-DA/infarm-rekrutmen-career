import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { slugPosisi } from '@/lib/posisi';
import { namaLowongan, rapikanJabatan } from '@/lib/lowongan';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { pastikanPenilaiHrd } from '@/lib/hrd-penilai';

export const dynamic = 'force-dynamic';

/**
 * Jenjang + posisi, bukan nama.
 *
 * Kotak "Nama lowongan" dibuang 31 Agustus 2026 (keputusan HRD): namanya memang
 * jenjang + posisi, jadi mengetiknya lagi di kotak ketiga cuma mengundang
 * selisih — nama "Staff IT" sementara pecahannya "Staff" + "IT Support", dan
 * tidak ada layar yang bisa memberi tahu mana yang benar.
 *
 * Keduanya jadi **wajib**, dan itu bukan pelanggaran aturan lama "hanya nama
 * yang wajib": ini bukan dua isian tambahan, melainkan satu isian yang dipecah
 * dua. Yang hilang justru kotak ketiga yang isinya pengulangan.
 */
const schema = z.object({
  jabatan: z.string().min(1).max(60),
  posisi: z.string().min(2).max(120),
});

/**
 * Menambah lowongan.
 *
 * Boleh dilakukan HRD biasa, bukan hanya admin. Lowongan baru muncul justru
 * saat rekrutmen sedang berjalan, dan memaksa menunggu admin akan membuat orang
 * kembali mengetik bebas — persis kebiasaan yang hendak dihentikan daftar ini.
 *
 * **Ini satu-satunya tempat lowongan lahir** (31 Agustus 2026). Penarikan email,
 * impor CSV, dan panel pembuatan link sekarang hanya MENCOCOKKAN ke daftar ini;
 * yang tidak cocok tinggal sebagai ketikan sampai HRD memetakannya. Lowongan
 * yang terbentuk sendiri di jalur lain tidak punya masa buka, jumlah dicari,
 * maupun paket tes — dan daftar inilah yang dipakai memilih tes, naskah, serta
 * ujian satu kandidat.
 */
export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: 'Jenjang jabatan dan posisi wajib diisi.' },
      { status: 400 },
    );
  }

  const jabatan = rapikanJabatan(parsed.data.jabatan);
  const nama = namaLowongan(jabatan, parsed.data.posisi);
  if (!jabatan || !nama) {
    return NextResponse.json(
      { message: 'Jenjang jabatan dan posisi wajib diisi.' },
      { status: 400 },
    );
  }
  const posisiBersih = parsed.data.posisi.trim().replace(/\s+/g, ' ');
  const slug = slugPosisi(nama);

  const ada = await prisma.position.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (ada) {
    return NextResponse.json(
      { message: `Sudah ada lowongan dengan nama itu: “${ada.name}”.` },
      { status: 409 },
    );
  }

  // Jenjang & posisi ikut tersimpan sejak barisnya dibuat, bukan menyusul lewat
  // tombol Rincian: keduanya yang menyusun namanya, jadi baris tanpa keduanya
  // adalah baris yang namanya tidak bisa dihitung ulang.
  const posisi = await prisma.position.create({
    data: { name: nama, slug, jabatan, posisi: posisiBersih },
    // Sempit dengan sengaja: baris penuh membawa seluruh kolom ke browser,
    // termasuk anggaran gaji (Tahap H2). Layar membaca id-nya, dan `updatedAt` untuk penjaga dua HRD langkah RINCI.
    select: { id: true, name: true, updatedAt: true },
  });
  // Kotak HRD sebagai penilai interview (27 November 2026). Gagal di sini tidak
  // membatalkan lowongannya — HRD bisa menambahkannya sendiri di Rincian.
  await pastikanPenilaiHrd(prisma, posisi.id, user.id).catch((e) => {
    console.error('[lowongan] penilai Tim HRD gagal dibuat', e);
  });
  return NextResponse.json({ ok: true, posisi });
}
