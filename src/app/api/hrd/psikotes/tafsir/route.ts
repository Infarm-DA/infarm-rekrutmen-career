import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { bacaRentangHitungUlang } from '@/lib/norma';
import { KODE_TAFSIR, bacaBerkasTafsir, bacaTinjauan, periksaTafsir, type IsiTafsir, type KodeTafsir } from '@/lib/tafsir';
import { TafsirError, bacaTafsirAktif, simpanVersiTafsir, tandaiDitinjau, vektorDiscBerlaku } from '@/lib/tafsir-simpan';
import { HitungUlangError, bandingkanDraf } from '@/lib/hitung-ulang';

/**
 * Psikotes → Norma & tafsir: KALIMAT TAFSIR dan ATURAN PROFIL DISC
 * (1 November 2026). HANYA ADMIN — peran dibaca dari database lewat guard.
 *
 *   SIMPAN          versi tafsir baru dari suntingan layar (`isi`) atau unggah
 *                   berkas (`berkas` — teks berkasnya, server MEMBACA ULANG).
 *                   Pemeriksanya `periksaTafsir()` + `periksaAturanDisc()`,
 *                   dijalankan di `simpanVersiTafsir()`.
 *   BANDINGKAN      baca saja — berapa hasil di rentang yang tampilannya berubah
 *                   kalau dihitung ulang dengan draf ini, beserta contoh lama vs
 *                   baru (pilihan penerapan c).
 *   KOMBINASI_DISC  kelas kombinasi skor DISC yang bisa dicapai, supaya layar
 *                   bisa memeriksa perubahan aturan selagi disunting. Server
 *                   tetap memeriksa ulang saat SIMPAN.
 *   TANDAI_DITINJAU penanda "ditinjau psikolog" pada versi norma/tafsir yang
 *                   sudah ada — isinya tidak berubah, jadi bukan versi baru.
 *
 * Hitung ulang rentang memakai route norma (`MULAI_HITUNG_ULANG`,
 * `HITUNG_ULANG`), yang membaca norma DAN tafsir.
 */
const tanggal = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const isiSchema = z.record(z.unknown());

const draf = {
  kode: z.enum(KODE_TAFSIR),
  asal: z.enum(['LAYAR', 'UNGGAH']),
  isi: isiSchema.optional(),
  berkas: z.record(z.string().max(500_000)).optional(),
};

const bodySchema = z.discriminatedUnion('aksi', [
  z.object({
    aksi: z.literal('SIMPAN'),
    ...draf,
    dariVersiId: z.string().max(100).nullable(),
    alasan: z.string().max(1000),
    ditinjauNama: z.string().max(200).optional(),
    ditinjauPada: z.string().max(20).optional(),
  }),
  z.object({ aksi: z.literal('BANDINGKAN'), ...draf, dari: tanggal.optional(), sampai: tanggal.optional() }),
  z.object({ aksi: z.literal('KOMBINASI_DISC') }),
  z.object({
    aksi: z.literal('TANDAI_DITINJAU'),
    jenis: z.enum(['NORMA', 'TAFSIR']),
    versiId: z.string().min(1).max(60),
    nama: z.string().max(200),
    tanggal: z.string().max(20),
  }),
]);

type Draf = { kode: KodeTafsir; asal: 'LAYAR' | 'UNGGAH'; isi?: Record<string, unknown>; berkas?: Record<string, string> };

/** Isi calon dari permintaan — unggah dibaca ULANG di server, bukan dipercaya dari browser. */
async function isiDari(d: Draf): Promise<{ isi: IsiTafsir } | { masalah: string[] }> {
  if (d.asal === 'UNGGAH') {
    if (!d.berkas) return { masalah: ['Berkas belum dipilih.'] };
    const aktif = await bacaTafsirAktif(d.kode);
    const h = bacaBerkasTafsir(d.kode, d.berkas, aktif?.isi ?? null);
    if (!h.isi || h.masalah.length > 0) return { masalah: h.masalah.length ? h.masalah : ['Berkas belum bisa dibaca.'] };
    return { isi: h.isi };
  }
  if (!d.isi) return { masalah: ['Isi tafsir kosong.'] };
  const isi = { ...d.isi, kode: d.kode } as unknown as IsiTafsir;
  return { isi };
}

export async function POST(req: Request) {
  const cekAdmin = await cekApiAdmin();
  if (!cekAdmin.ok) {
    const message = cekAdmin.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah tafsir.';
    return NextResponse.json({ message }, { status: cekAdmin.status });
  }
  const admin = cekAdmin.user;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const body = parsed.data;

  try {
    if (body.aksi === 'KOMBINASI_DISC') {
      const v = await vektorDiscBerlaku();
      if (!v) return NextResponse.json({ message: 'Norma DISC yang berlaku belum ada.' }, { status: 409 });
      return NextResponse.json({ ok: true, vektor: v.vektor });
    }

    if (body.aksi === 'TANDAI_DITINJAU') {
      const t = bacaTinjauan(body.nama, body.tanggal);
      if (!t.ok || !t.nama || !t.pada) {
        return NextResponse.json({ message: t.ok ? 'Nama psikolog dan tanggal wajib diisi.' : t.alasan }, { status: 400 });
      }
      await tandaiDitinjau({ jenis: body.jenis, versiId: body.versiId, nama: t.nama, pada: t.pada, olehId: admin.id });
      return NextResponse.json({ ok: true });
    }

    const calon = await isiDari(body);
    if ('masalah' in calon) {
      return NextResponse.json({ message: 'Isi belum bisa dibaca.', masalah: calon.masalah }, { status: 400 });
    }

    if (body.aksi === 'BANDINGKAN') {
      const p = periksaTafsir(calon.isi);
      if (p.masalah.length > 0) {
        return NextResponse.json({ message: 'Perbaiki dulu isinya.', masalah: p.masalah }, { status: 400 });
      }
      let rentang = null;
      if (body.dari && body.sampai) {
        const r = bacaRentangHitungUlang(body.dari, body.sampai);
        if (!r.ok) return NextResponse.json({ message: r.alasan }, { status: 400 });
        rentang = r;
      }
      return NextResponse.json({ ok: true, ...(await bandingkanDraf(body.kode, rentang, { tafsirDraf: calon.isi })) });
    }

    const t = bacaTinjauan(body.ditinjauNama, body.ditinjauPada);
    if (!t.ok) return NextResponse.json({ message: t.alasan }, { status: 400 });
    const hasil = await simpanVersiTafsir({
      kode: body.kode,
      isi: calon.isi,
      asal: body.asal === 'UNGGAH' ? 'UNGGAH' : 'LAYAR',
      alasan: body.alasan,
      olehId: admin.id,
      dariVersiId: body.dariVersiId,
      ditinjau: t.nama && t.pada ? { nama: t.nama, pada: t.pada } : null,
    });
    return NextResponse.json({ ok: true, ...hasil });
  } catch (e) {
    if (e instanceof TafsirError) {
      return NextResponse.json({ message: e.message, masalah: e.masalah }, { status: e.status });
    }
    if (e instanceof HitungUlangError) return NextResponse.json({ message: e.message }, { status: e.status });
    throw e;
  }
}

/** Pratinjau "bandingkan" menghitung sampai 400 hasil; enumerasi DISC ±4 detik. */
export const maxDuration = 60;
