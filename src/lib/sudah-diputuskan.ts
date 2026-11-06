import { tabLamaranLabel } from './labels';
import type { TabLamaran } from './tahap';
import { pukulWib } from './template-kiriman';

/**
 * Kalimat untuk HRD kedua yang memutuskan kandidat di tab Interview sesudah HRD
 * pertama (keputusan pemilik 6 November 2026; ditemukan uji E2E: dua "Pindahkan ke
 * Offering" bersamaan sama-sama dijawab berhasil, jadi yang kedua tidak pernah tahu).
 * Murni — pembacanya `pesanSudahDiputuskan()` di `riwayat-tahap.ts`.
 */
const KATA: Partial<Record<TabLamaran, string>> = {
  OFFERING: 'dipindahkan',
  TIDAK_LOLOS: 'ditandai tidak lolos',
  CADANGAN: 'dicadangkan',
  MENGUNDURKAN_DIRI: 'dicatat mengundurkan diri',
};

export function kalimatSudahDiputuskan(k: { tujuan: TabLamaran; nama: string | null; pada: Date }): string {
  const kata = KATA[k.tujuan] ?? 'dipindahkan';
  return `Kandidat ini sudah ${kata} oleh ${k.nama ?? 'HRD lain'} pukul ${pukulWib(k.pada)} — sekarang di tab ${tabLamaranLabel[k.tujuan].text}.`;
}

export const KALIMAT_SUDAH_BERPINDAH = 'Kandidat ini sudah tidak di tab Interview. Muat ulang halaman.';
