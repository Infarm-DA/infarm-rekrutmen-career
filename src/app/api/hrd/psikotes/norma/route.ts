import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { KODE_NORMA, bacaBerkasNorma, bacaRentangHitungUlang, periksaNorma, type IsiNorma, type KodeNorma } from '@/lib/norma';
import { KODE_TAFSIR, bacaTinjauan } from '@/lib/tafsir';
import { NormaError, bacaNormaAktif, simpanVersiNorma } from '@/lib/norma-simpan';
import {
  HitungUlangError,
  bandingkanDraf,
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
 *   BANDINGKAN   baca saja — hasil yang tampilannya berubah dengan draf norma
 *                ini, beserta contoh lama vs baru (1 November 2026).
 *
 * Sejak 1 November 2026 ketiga aksi hitung ulang juga melayani TAFSIR (dan
 * Belbin, yang tanpa norma): "belum terbaru" = norma ATAU tafsir.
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
          kunciNama: z.string().max(200),
          kolom: z.array(
            z.object({
              kepala: z.string().max(200),
              scoreSet: z.string().max(200),
              dimensi: z.string().max(200),
              arah: z.enum(['naik', 'turun']),
            }),
          ).max(20),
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
    dariVersiId: z.string().max(100).nullable(),
    isi: isiSchema.optional(),
    berkas: z.record(z.string().max(300_000)).optional(),
    alasan: z.string().max(1000),
    hitungUlang: z.boolean(),
    ditinjauNama: z.string().max(200).optional(),
    ditinjauPada: z.string().max(20).optional(),
  }),
  z.object({
    aksi: z.literal('BANDINGKAN'),
    kode: z.enum(KODE_NORMA),
    asal: z.enum(['UBAH_SEL', 'UNGGAH']),
    isi: isiSchema.optional(),
    berkas: z.record(z.string().max(300_000)).optional(),
    dari: tanggal.optional(),
    sampai: tanggal.optional(),
  }),
  z.object({
    aksi: z.literal('PRATINJAU_HITUNG_ULANG'),
    kode: z.enum(KODE_TAFSIR),
    dari: tanggal,
    sampai: tanggal,
    /** Dari jendela simpan: versi baru belum ada, jadi semua hasil berumus ini ikut. */
    sebelumSimpan: z.boolean().optional(),
  }),
  z.object({
    aksi: z.literal('MULAI_HITUNG_ULANG'),
    kode: z.enum(KODE_TAFSIR),
    dari: tanggal,
    sampai: tanggal,
    perbaruiTerkirim: z.boolean(),
  }),
  z.object({
    aksi: z.literal('HITUNG_ULANG'),
    kode: z.enum(KODE_TAFSIR),
    jalanId: z.string().min(1).max(60),
    setelahId: z.string().max(100).nullable(),
  }),
]);

export async function POST(req: Request) {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah norma.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const admin = cekAdmin.user;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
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
  if (body.aksi !== 'SIMPAN' && body.aksi !== 'BANDINGKAN') {
    return NextResponse.json({ message: 'Tindakan tidak dikenal.' }, { status: 400 });
  }

  const calon = await isiDari(body);
  if ('masalah' in calon) {
    return NextResponse.json({ message: 'Berkas belum bisa dibaca.', masalah: calon.masalah }, { status: 400 });
  }
  const isi = calon.isi;

  if (body.aksi === 'BANDINGKAN') {
    const p = periksaNorma(body.kode, isi);
    if (p.masalah.length > 0) return NextResponse.json({ message: 'Perbaiki dulu isinya.', masalah: p.masalah }, { status: 400 });
    let rentang = null;
    if (body.dari && body.sampai) {
      const r = bacaRentangHitungUlang(body.dari, body.sampai);
      if (!r.ok) return NextResponse.json({ message: r.alasan }, { status: 400 });
      rentang = r;
    }
    try {
      return NextResponse.json({ ok: true, ...(await bandingkanDraf(body.kode, rentang, { normaDraf: { kode: body.kode, isi } })) });
    } catch (e) {
      if (e instanceof HitungUlangError) return NextResponse.json({ message: e.message }, { status: e.status });
      throw e;
    }
  }

  const tinjau = bacaTinjauan(body.ditinjauNama, body.ditinjauPada);
  if (!tinjau.ok) return NextResponse.json({ message: tinjau.alasan }, { status: 400 });

  try {
    const hasil = await simpanVersiNorma({
      kode: body.kode,
      isi,
      asal: body.asal,
      alasan: body.alasan,
      olehId: admin.id,
      dariVersiId: body.dariVersiId,
      hitungUlang: body.hitungUlang,
      ditinjau: tinjau.nama && tinjau.pada ? { nama: tinjau.nama, pada: tinjau.pada } : null,
    });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    if (e instanceof NormaError) {
      return NextResponse.json({ message: e.message, masalah: e.masalah }, { status: e.status });
    }
    throw e;
  }
}

/** Isi calon dari permintaan — unggah dibaca ULANG di server, bukan dipercaya dari browser. */
async function isiDari(b: {
  kode: KodeNorma;
  asal: 'UBAH_SEL' | 'UNGGAH';
  isi?: IsiNorma;
  berkas?: Record<string, string>;
}): Promise<{ isi: IsiNorma } | { masalah: string[] }> {
  if (b.asal === 'UNGGAH') {
    if (!b.berkas) return { masalah: ['Berkas belum dipilih.'] };
    const aktif = await bacaNormaAktif(b.kode);
    const hasil = bacaBerkasNorma(b.kode, b.berkas, aktif?.isi ?? null);
    if (!hasil.isi || hasil.masalah.length > 0) return { masalah: hasil.masalah.length ? hasil.masalah : ['Berkas belum bisa dibaca.'] };
    return { isi: hasil.isi };
  }
  if (!b.isi) return { masalah: ['Isi norma kosong.'] };
  return { isi: b.isi };
}

/** Pratinjau "bandingkan" menghitung sampai 400 hasil. */
export const maxDuration = 60;
