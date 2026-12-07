import { NextResponse } from 'next/server';
import { z } from 'zod';
import { cekApiAdmin } from '@/lib/guards';
import { PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { bacaUsd, periksaAturan, periksaPrompt } from '@/lib/ai/ai-aturan';
import { AiError, pastikanPromptAwal, simpanPrompt, ubahPengaturanAi, ujiContoh } from '@/lib/ai/ai-db';
import { akhirKunci, bisaEnkripsi, enkripsiKunci } from '@/lib/ai/kunci-ai';
import { cariPenyedia } from '@/lib/ai/penyedia';
import { bacaTarif, periksaModelLain } from '@/lib/ai/tarif';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Pengaturan → AI (putaran 5). SELURUH tulisan HANYA ADMIN — peran dari database
 * lewat guard (403). HRD biasa melihat tabnya (baca saja) dari halaman server;
 * route ini tidak punya GET.
 *
 * POST — SAKLAR · PENYEDIA · KUNCI · PROMPT · ATURAN · BATAS · UJI.
 * Kunci API dienkripsi DI SINI lalu dibuang dari memori; tidak pernah dikembalikan.
 */
const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('SAKLAR'), nyala: z.boolean() }),
  z.object({
    action: z.literal('PENYEDIA'),
    penyedia: z.string().min(1).max(40),
    model: z.string().min(1).max(80),
    // "Lainnya — ketik ID model": kedua tarif WAJIB (USD per 1 juta token).
    lain: z.object({ masukan: z.string().max(12), keluaran: z.string().max(12) }).optional(),
  }),
  // Kunci per penyedia. Hanya huruf ASCII tanpa spasi — selain itu bukan kunci API mana pun.
  z.object({ action: z.literal('KUNCI'), penyedia: z.string().min(1).max(40), kunci: z.string().trim().min(8).max(500).regex(/^[\x21-\x7e]+$/) }),
  z.object({ action: z.literal('PROMPT'), isi: z.string().max(25_000), keterangan: z.string().max(200).nullish() }),
  // isi null = kembali ke berkas bawaan aplikasi.
  z.object({ action: z.literal('ATURAN'), nama: z.string().max(120), isi: z.string().max(60_000).nullable() }),
  // batas null = tanpa batas angka.
  z.object({ action: z.literal('BATAS'), batas: z.string().max(20).nullable() }),
  z.object({ action: z.literal('UJI') }),
]);

export async function POST(req: Request) {
  const cek = await cekApiAdmin();
  if (!cek.ok) {
    const message = cek.status === 401 ? PESAN_SESI_HABIS : 'Hanya admin yang bisa mengubah pengaturan AI.';
    return NextResponse.json({ message }, { status: cek.status });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const b = parsed.data;
  const oleh = cek.user.id;
  try {
    await pastikanPromptAwal();
    switch (b.action) {
      case 'SAKLAR':
        await ubahPengaturanAi({ bagian: 'SAKLAR', nyala: b.nyala }, oleh);
        return NextResponse.json({ ok: true });
      case 'PENYEDIA': {
        const model = b.model.trim();
        if (b.lain) {
          const p = cariPenyedia(b.penyedia, process.env);
          const salah = !p || p.tanpaKunci ? 'Penyedia ini tidak punya model lain.' : periksaModelLain({ model, ...b.lain }, p.model);
          if (salah) return NextResponse.json({ message: salah }, { status: 400 });
        }
        const lain = b.lain ? { model, masukan: bacaTarif(b.lain.masukan)!, keluaran: bacaTarif(b.lain.keluaran)! } : null;
        await ubahPengaturanAi({ bagian: 'PENYEDIA', penyedia: b.penyedia, model, lain }, oleh);
        return NextResponse.json({ ok: true });
      }
      case 'KUNCI': {
        if (!bisaEnkripsi()) return NextResponse.json({ message: 'Kunci enkripsi server belum diatur — kunci API tidak bisa disimpan.' }, { status: 409 });
        await ubahPengaturanAi({ bagian: 'KUNCI', penyedia: b.penyedia, terenkripsi: enkripsiKunci(b.kunci), akhir: akhirKunci(b.kunci) }, oleh);
        return NextResponse.json({ ok: true, akhir: akhirKunci(b.kunci) });
      }
      case 'PROMPT': {
        const salah = periksaPrompt(b.isi);
        if (salah) return NextResponse.json({ message: salah }, { status: 400 });
        const versi = await simpanPrompt(b.isi, b.keterangan ?? null, oleh);
        return NextResponse.json({ ok: true, versi });
      }
      case 'ATURAN': {
        if (b.isi !== null) {
          const salah = periksaAturan(b.nama, b.isi);
          if (salah) return NextResponse.json({ message: salah }, { status: 400 });
        }
        await ubahPengaturanAi({ bagian: 'ATURAN', nama: b.nama.trim(), isi: b.isi }, oleh);
        return NextResponse.json({ ok: true });
      }
      case 'BATAS': {
        const sen = b.batas === null ? null : bacaUsd(b.batas);
        if (b.batas !== null && sen === null) return NextResponse.json({ message: 'Batas biaya tidak terbaca — tulis angka dolar, mis. 20 atau 12,50.' }, { status: 400 });
        await ubahPengaturanAi({ bagian: 'BATAS', batasSen: sen }, oleh);
        return NextResponse.json({ ok: true });
      }
      case 'UJI':
        return NextResponse.json({ ok: true, ...(await ujiContoh(oleh)) });
    }
  } catch (e) {
    if (e instanceof AiError) return NextResponse.json({ message: e.message }, { status: e.status });
    console.error('[ai] gagal:', e);
    return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 500 });
  }
}
