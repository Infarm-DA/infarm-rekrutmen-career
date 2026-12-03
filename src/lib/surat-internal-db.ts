import { prisma } from './prisma';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';
import { bacaTemplateSurat, periksaTemplateSurat, sasaranSurat, type JenisSuratInternal, type TemplateSurat } from './surat-internal';

/**
 * Template surat internal (3 Desember 2026) — HANYA SERVER. Satu baris
 * `template_kiriman` per surat (umum, saluran EMAIL, `isi` = JSON bidang template).
 * Tidak ada baris, isi rusak, atau gagal dibaca → null = BAWAAN aplikasi (surat lama
 * apa adanya), TANPA melempar: surat jadwal & hasil tidak boleh gagal berangkat
 * karena template.
 */
export async function muatTemplateSurat(jenis: JenisSuratInternal): Promise<TemplateSurat | null> {
  try {
    const b = await prisma.templateKiriman.findUnique({ where: { sasaran: sasaranSurat(jenis) }, select: { isi: true } });
    return bacaTemplateSurat(jenis, b?.isi);
  } catch (e) {
    console.error('[surat-internal] template gagal dibaca, memakai bawaan:', e);
    return null;
  }
}

export class SuratInternalError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Simpan (admin) + catatan SURAT_INTERNAL (sebelum → sesudah), satu transaksi. */
export async function simpanTemplateSurat(jenis: JenisSuratInternal, isian: TemplateSurat, olehId: string): Promise<void> {
  const p = periksaTemplateSurat(jenis, isian);
  if (!p.ok) throw new SuratInternalError(Object.values(p.galat).join(' '), 400);
  const isi = JSON.stringify(p.nilai);
  await prisma.$transaction(async (tx) => {
    const lama = await tx.templateKiriman.findUnique({ where: { sasaran: sasaranSurat(jenis) }, select: { isi: true } });
    if (lama?.isi === isi) return;
    await tx.templateKiriman.upsert({
      where: { sasaran: sasaranSurat(jenis) },
      create: { jenis, saluran: 'EMAIL', positionId: null, isi, sasaran: sasaranSurat(jenis), judul: 'Surat internal', diubahOlehId: olehId },
      update: { isi, diubahOlehId: olehId },
    });
    await catatPengaturan(tx, {
      jenis: 'SURAT_INTERNAL',
      sasaran: jenis,
      sebelum: lama ? (JSON.parse(lama.isi) as Record<string, string>) : null,
      sesudah: p.nilai as Record<string, string>,
      olehId,
    });
  });
}

/** Template tersimpan + "Terakhir diubah" per surat, untuk Template pesan. */
export async function bacaSuratInternalTersimpan(): Promise<Record<JenisSuratInternal, { template: TemplateSurat | null; oleh: string | null; pada: Date | null }>> {
  const hasil = {
    JADWAL_INTERNAL: { template: null, oleh: null, pada: null },
    PEMBATALAN_INTERVIEW: { template: null, oleh: null, pada: null },
    HASIL_KE_USER: { template: null, oleh: null, pada: null },
  } as Record<JenisSuratInternal, { template: TemplateSurat | null; oleh: string | null; pada: Date | null }>;
  try {
    const baris = await prisma.templateKiriman.findMany({
      where: { sasaran: { in: (Object.keys(hasil) as JenisSuratInternal[]).map(sasaranSurat) } },
      select: { jenis: true, isi: true, diubahOlehId: true, updatedAt: true },
    });
    const nama = await namaPengguna(baris.map((b) => b.diubahOlehId));
    for (const b of baris) {
      const j = b.jenis as JenisSuratInternal;
      hasil[j] = { template: bacaTemplateSurat(j, b.isi), oleh: b.diubahOlehId ? (nama.get(b.diubahOlehId) ?? null) : null, pada: b.updatedAt };
    }
  } catch (e) {
    console.error('[surat-internal] gagal dibaca:', e);
  }
  return hasil;
}
