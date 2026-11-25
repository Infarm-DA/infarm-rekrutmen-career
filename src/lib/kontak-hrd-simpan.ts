import { prisma } from './prisma';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';
import { KONTAK_BERKAS, kontakUntukKandidat, type KontakHrd } from './kontak-hrd';

/**
 * Kontak tim rekrutmen yang BERLAKU (25 November 2026) — HANYA SERVER.
 *
 * TANPA MIGRASI: disimpan sebagai baris `catatan_pengaturan` jenis KONTAK_HRD,
 * sasaran `kontak-hrd`. Baris TERBARU = isian yang berlaku; baris lama sekaligus
 * jadi riwayat siapa-kapan. Database menang atas berkas `prisma/data/kontak-hrd.json`
 * begitu admin pernah menyimpan — termasuk simpanan KOSONG (kandidat lalu membaca
 * kalimat netral, bukan alamat cadangan di berkas).
 */
const JENIS = 'KONTAK_HRD' as const;
const SASARAN = 'kontak-hrd';

export type KontakBerlaku = {
  /** Yang tampil ke kandidat (email saja selama TAMPILKAN_WHATSAPP mati). */
  kandidat: KontakHrd;
  /** Isian email yang tersimpan (null = kosong / belum pernah). */
  email: string | null;
  sumber: 'ADMIN' | 'BERKAS';
  diubah: { oleh: string; pada: Date } | null;
};

function emailDari(sesudah: unknown): string | null {
  const e = sesudah && typeof sesudah === 'object' ? (sesudah as { email?: unknown }).email : null;
  return typeof e === 'string' ? e : null;
}

/**
 * TIDAK PERNAH melempar: halaman link mati tetap terbuka walau database tersendat —
 * gagal membaca = jatuh ke berkas cadangan.
 */
export async function bacaKontakBerlaku(): Promise<KontakBerlaku> {
  try {
    const b = await prisma.catatanPengaturan.findFirst({
      where: { jenis: JENIS, sasaran: SASARAN },
      orderBy: { createdAt: 'desc' },
      select: { sesudah: true, olehId: true, createdAt: true },
    });
    if (b) {
      const email = emailDari(b.sesudah);
      const nama = await namaPengguna([b.olehId]);
      return {
        kandidat: kontakUntukKandidat({ email }),
        email,
        sumber: 'ADMIN',
        diubah: { oleh: (b.olehId && nama.get(b.olehId)) || 'akun yang sudah dihapus', pada: b.createdAt },
      };
    }
  } catch (e) {
    console.warn(`[kontak-hrd] ${e instanceof Error ? e.message : e}`);
  }
  const k = kontakUntukKandidat(KONTAK_BERKAS);
  return { kandidat: k, email: k.email, sumber: 'BERKAS', diubah: null };
}

/** Simpan isian admin (sudah lolos `periksaEmailKontak`). Satu transaksi + catatan. */
export async function simpanKontakHrd(email: string | null, olehId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const lama = await tx.catatanPengaturan.findFirst({
      where: { jenis: JENIS, sasaran: SASARAN },
      orderBy: { createdAt: 'desc' },
      select: { sesudah: true },
    });
    await catatPengaturan(tx, {
      jenis: JENIS,
      sasaran: SASARAN,
      sebelum: lama ? { email: emailDari(lama.sesudah) } : null,
      sesudah: { email },
      olehId,
    });
  });
}
