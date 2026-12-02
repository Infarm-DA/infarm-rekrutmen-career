import { IconSegitigaPeringatan } from './Icons';

/**
 * Kotak kuning "{tanggal} hari libur (…). Jadwal tetap bisa disimpan." — mockup
 * PeringatanJadwal (fitur #8, 3 Desember 2026). Hanya memberi tahu: TIDAK
 * menahan tombol simpan. Kalimatnya dari `peringatanJadwalLibur()`.
 */
export function KotakLibur({ kalimat }: { kalimat: string }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-3 text-isi text-amber-800">
      <IconSegitigaPeringatan className="mt-px h-[18px] w-[18px] flex-none" />
      <span>{kalimat}</span>
    </div>
  );
}

/** Garis amber kotak Tanggal yang jatuh di hari libur (mockup PeringatanJadwal: #f59e0b = amber-500). */
export const KELAS_ISIAN_LIBUR = '!border-amber-500';
