import { bacaKontakBerlaku } from '@/lib/kontak-hrd-simpan';
import { BarisKontak } from './BarisKontak';

/**
 * Baris kontak tim rekrutmen di halaman link mati /t, /s, /u (T044). Sumbernya
 * isian admin (Pengguna → Kontak tim rekrutmen), cadangannya berkas
 * `prisma/data/kontak-hrd.json` — `bacaKontakBerlaku()`, yang tidak pernah melempar.
 * Kontak kosong → kalimat netral tanpa alamat/nomor (25 November 2026).
 * Server component — tidak menambah JavaScript.
 */
export async function KontakHrd({ className = '', tanpaKueri = false }: { className?: string; tanpaKueri?: boolean }) {
  // tanpaKueri: cabang tautan yang tanda tangannya salah di /u — tautan karangan tidak
  // boleh memicu satu kueri pun. Kalimat di cabang itu sudah menyuruh membuka dari
  // email, jadi tidak ada yang digambar (kalimat netral di sana terbaca dobel).
  if (tanpaKueri) return null;
  const { kandidat } = await bacaKontakBerlaku();
  return <BarisKontak kontak={kandidat} className={className} />;
}
