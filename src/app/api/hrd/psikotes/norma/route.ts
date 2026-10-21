import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getApiAdminUser } from '@/lib/guards';
import { KODE_NORMA, bacaBerkasNorma, bacaRentangHitungUlang, type IsiNorma } from '@/lib/norma';
import { NormaError, bacaNormaAktif, simpanVersiNorma } from '@/lib/norma-simpan';
import {
  HitungUlangError,
  hitungUlangBatch,
  mulaiHitungUlang,
  pratinjauHitungUlang,
} from '@/lib/hitung-ulang';

/**
 * Psikotes → Norma (Tahap H5). HANYA ADMIN — peran dibaca dari database lewat
 * guard. Semua HRD boleh melihat dan mengunduh (route `[id]/csv`).
 *
 *   SIMPAN       versi baru dari UBAH_SEL (`isi`) atau UNGGAH (`berkas`, teks
 *                berkasnya sendiri — server MEMBACA ULANG, tidak menerima hasil
 *                bacaan browser). Pemeriksanya `periksaNorma()`, sama dengan
 *                importer dan layar.
 *   PRATINJAU_HITUNG_ULANG  baca saja — berapa hasil di RENTANG tanggal selesai
 *                dikerjakan, dari versi mana, berapa yang sudah dikirim ke user
 *                dan ke siapa (keputusan HRD 21 Oktober 2026)
 *   MULAI_HITUNG_ULANG  mencatat satu jalan (siapa, kapan, versi asal → baru,
 *                rentang, pilihan "perbarui juga yang sudah dikirim") SEBELUM
 *                satu hasil pun dihitung
 *   HITUNG_ULANG satu putaran jalan itu (bertahap, bisa dilanjutkan). Rentang &
 *                pilihannya dibaca dari catatan jalannya, bukan dari browser.
 */
const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const angka = z.number().finite();
const isiSchema: z.ZodType<IsiNorma> = z.union([
  z.object({
    bentuk: z.literal('RENTANG'),
    baris: z
      .array(
        z.object({
          dimensi: z.string().max(40),
          min: angka,
          max: angka,
          skor: angka.nullable(),
          arah: z.string().max(20),
          deskripsi: z.string().max(4000).nullable(),
        }),
      )
      .max(2000),
  }),
  z.object({
    bentuk: z.literal('KISI'),
    tabel: z
      .array(
        z.object({
          id: z.enum(['LINE12', 'LINE3']),
          kunciNama: z.string(),
          kolom: z.array(
            z.object({
              kepala: z.string(),
              scoreSet: z.string(),
              dimensi: z.string(),
              arah: z.enum(['naik', 'turun']),
            }),
          ),
          kunci: z.array(angka).max(500),
          sel: z.array(z.array(angka.nullable()).max(20)).max(500),
        }),
      )
      .max(2),
  }),
]);

const bodySchema = z.discriminatedUnion('aksi', [
  z.object({
    aksi: z.literal('SIMPAN'),
    kode: z.enum(KODE_NORMA),
    asal: z.enum(['UBAH_SEL', 'UNGGAH']),
    dariVersiId: z.string().nullable(),
    isi: isiSchema.optional(),
    berkas: z.record(z.string().max(300_000)).optional(),
    alasan: z.string().max(1000),
    hitungUlang: z.boolean(),
  }),
  z.object({
    aksi: z.literal('PRATINJAU_HITUNG_ULANG'),
    kode: z.enum(KODE_NORMA),
    dari: tanggal,
    sampai: tanggal,
    /** Dari jendela simpan: versi baru belum ada, jadi semua hasil berumus ini ikut. */
    sebelumSimpan: z.boolean().optional(),
  }),
  z.object({
    aksi: z.literal('MULAI_HITUNG_ULANG'),
    kode: z.enum(KODE_NORMA),
    dari: tanggal,
    sampai: tanggal,
    perbaruiTerkirim: z.boolean(),
  }),
  z.object({
    aksi: z.literal('HITUNG_ULANG'),
    kode: z.enum(KODE_NORMA),
    jalanId: z.string().min(1).max(60),
    setelahId: z.string().nullable(),
  }),
]);

export async function POST(req: Request) {
  const admin = await getApiAdminUser();
  if (!admin) {
    return NextResponse.json({ message: 'Hanya admin yang bisa mengubah norma.' }, { status: 403 });
  }

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  const body = parsed.data;

  try {
    if (body.aksi === 'PRATINJAU_HITUNG_ULANG') {
      const rentang = bacaRentangHitungUlang(body.dari, body.sampai);
      if (!rentang.ok) return NextResponse.json({ message: rentang.alasan }, { status: 400 });
      return NextResponse.json({ ok: true, ...(await pratinjauHitungUlang(body.kode, rentang, body.sebelumSimpan === true)) });
    }
    if (body.aksi === 'MULAI_HITUNG_ULANG') {
      const jalan = await mulaiHitungUlang({
        kode: body.kode,
        dari: body.dari,
        sampai: body.sampai,
        perbaruiTerkirim: body.perbaruiTerkirim,
        olehId: admin.id,
      });
      return NextResponse.json({ ok: true, jalanId: jalan.id, sasaran: jalan.sasaran });
    }
    if (body.aksi === 'HITUNG_ULANG') {
      const hasil = await hitungUlangBatch(body.kode, admin.id, body.jalanId, body.setelahId);
      return NextResponse.json({ ok: true, ...hasil });
    }
  } catch (e) {
    if (e instanceof HitungUlangError) {
      return NextResponse.json({ message: e.message }, { status: e.status });
    }
    throw e;
  }
  if (body.aksi !== 'SIMPAN') return NextResponse.json({ message: 'Tindakan tidak dikenal.' }, { status: 400 });

  let isi: IsiNorma | null = null;
  if (body.asal === 'UNGGAH') {
    if (!body.berkas) return NextResponse.json({ message: 'Berkas belum dipilih.' }, { status: 400 });
    const aktif = await bacaNormaAktif(body.kode);
    const hasil = bacaBerkasNorma(body.kode, body.berkas, aktif?.isi ?? null);
    if (!hasil.isi || hasil.masalah.length > 0) {
      return NextResponse.json(
        { message: 'Berkas belum bisa dibaca.', masalah: hasil.masalah },
        { status: 400 },
      );
    }
    isi = hasil.isi;
  } else {
    if (!body.isi) return NextResponse.json({ message: 'Isi norma kosong.' }, { status: 400 });
    isi = body.isi;
  }

  try {
    const hasil = await simpanVersiNorma({
      kode: body.kode,
      isi,
      asal: body.asal,
      alasan: body.alasan,
      olehId: admin.id,
      dariVersiId: body.dariVersiId,
      hitungUlang: body.hitungUlang,
    });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    if (e instanceof NormaError) {
      return NextResponse.json({ message: e.message, masalah: e.masalah }, { status: e.status });
    }
    throw e;
  }
}
