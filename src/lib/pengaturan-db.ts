import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';
import {
  BAWAAN,
  KUNCI_PENGATURAN,
  nilaiDariDb,
  periksaBatasDiam,
  periksaBatasWaktu,
  periksaJamKerja,
  samaNilai,
  type IsianJamKerja,
  type KunciPengaturan,
  type NilaiPengaturan,
} from './pengaturan-aturan';

/**
 * Pengaturan yang BERLAKU (3 Desember 2026) — HANYA SERVER.
 *
 * Database menang: tabel `pengaturan`. Tidak ada baris, atau gagal dibaca
 * (migrasi belum jalan, database tersendat) → nilai bawaan `pengaturan-aturan.ts`,
 * TANPA melempar: halaman Kandidat, Progress rekrutmen, jendela kirim, dan /u
 * tidak boleh mati karena pengaturan.
 */
export type PengaturanBerlaku = NilaiPengaturan & {
  /** Perubahan terakhir per kunci (`null` = belum pernah diubah = bawaan). */
  diubah: Record<KunciPengaturan, { olehId: string | null; pada: Date } | null>;
};

function bawaanSemua(): PengaturanBerlaku {
  return { ...BAWAAN, diubah: { JAM_KERJA: null, BATAS_WAKTU: null, BATAS_DIAM: null } };
}

export async function muatPengaturan(): Promise<PengaturanBerlaku> {
  try {
    const baris = await prisma.pengaturan.findMany({ select: { kunci: true, nilai: true, diubahOlehId: true, diubahPada: true } });
    const hasil = bawaanSemua();
    for (const b of baris) {
      if (!(KUNCI_PENGATURAN as readonly string[]).includes(b.kunci)) continue;
      const k = b.kunci as KunciPengaturan;
      (hasil as Record<KunciPengaturan, unknown>)[k] = nilaiDariDb(k, b.nilai);
      hasil.diubah[k] = { olehId: b.diubahOlehId, pada: b.diubahPada };
    }
    return hasil;
  } catch (e) {
    console.error('[pengaturan] gagal dibaca, memakai nilai bawaan:', e);
    return bawaanSemua();
  }
}

/** Satu kunci saja (route kirim & jendela yang hanya butuh satu angka). */
export async function muatSatu<K extends KunciPengaturan>(kunci: K): Promise<NilaiPengaturan[K]> {
  return (await muatPengaturan())[kunci];
}

/** "Terakhir diubah {nama} · {waktu}" per kunci, untuk halaman Pengaturan. */
export async function namaPengubah(p: PengaturanBerlaku): Promise<Record<KunciPengaturan, { nama: string | null; pada: Date } | null>> {
  const ids = KUNCI_PENGATURAN.map((k) => p.diubah[k]?.olehId ?? null);
  const nama = await namaPengguna(ids).catch(() => new Map<string, string>());
  const hasil = {} as Record<KunciPengaturan, { nama: string | null; pada: Date } | null>;
  for (const k of KUNCI_PENGATURAN) {
    const d = p.diubah[k];
    hasil[k] = d ? { nama: d.olehId ? (nama.get(d.olehId) ?? null) : null, pada: d.pada } : null;
  }
  return hasil;
}

export class PengaturanError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Isian dari route → nilai; pemeriksa SAMA dengan layar. Galat → 400 beserta kalimat per kotak. */
export function periksaIsian(kunci: KunciPengaturan, isian: unknown): NilaiPengaturan[KunciPengaturan] {
  if (kunci === 'JAM_KERJA') {
    const p = periksaJamKerja(isian as IsianJamKerja);
    if (!p.ok) throw new PengaturanError(Object.values(p.galat).join(' '), 400);
    return p.nilai;
  }
  const p = kunci === 'BATAS_WAKTU' ? periksaBatasWaktu(isian as Record<string, string>) : periksaBatasDiam(isian as Record<string, string>);
  if (!p.ok) throw new PengaturanError(Object.values(p.galat as Record<string, string>).join(' '), 400);
  return p.nilai;
}

/**
 * Simpan satu kunci + catatannya (`catatan_pengaturan` jenis PENGATURAN: siapa,
 * kapan, sebelum → sesudah) dalam SATU transaksi. Nilai yang sama dengan yang
 * berlaku tidak menulis apa pun (`berubah: false`).
 */
export async function simpanPengaturan(kunci: KunciPengaturan, isian: unknown, olehId: string): Promise<{ berubah: boolean }> {
  const nilai = periksaIsian(kunci, isian);
  return prisma.$transaction(async (tx) => {
    const lama = await tx.pengaturan.findUnique({ where: { kunci }, select: { nilai: true } });
    const berlaku = lama ? nilaiDariDb(kunci, lama.nilai) : BAWAAN[kunci];
    if (samaNilai(berlaku, nilai)) return { berubah: false };
    const json = nilai as unknown as Prisma.InputJsonValue;
    await tx.pengaturan.upsert({
      where: { kunci },
      create: { kunci, nilai: json, diubahOlehId: olehId },
      update: { nilai: json, diubahOlehId: olehId, diubahPada: new Date() },
    });
    await catatPengaturan(tx, {
      jenis: 'PENGATURAN',
      sasaran: kunci,
      // Belum pernah diubah → yang tercatat sebagai "sebelum" nilai bawaan yang berlaku saat itu.
      sebelum: berlaku as unknown as Prisma.InputJsonValue,
      sesudah: json,
      olehId,
    });
    return { berubah: true };
  });
}
