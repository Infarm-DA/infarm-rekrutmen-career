/**
 * Bilah tindakan untuk baris yang dicentang — bentuk mockup tab Interview
 * (papan 1, 9j; keputusan pemilik 5 November 2026), dipakai SEMUA tab yang
 * punya aksi massal: latar hijau gelap, "N dipilih ·" lalu tombol-tombolnya di
 * kiri, keterangan di kanan.
 *
 * Menggantikan kartu putih bergaris hijau (mockup Oktober 2026). Latar gelap
 * juga menjawab alasan lama kartu putih itu: bilahnya tetap terpisah jelas dari
 * baris yang berlatar hijau muda saat dicentang.
 *
 * Tombol di atas latar gelap memakai `kelasTombolBilah()` — varian `kelasTombol`
 * biasa (putih/hijau muda) hilang batasnya di sini.
 */
export function BilahTindakanMassal({
  judul,
  keterangan,
  children,
}: {
  /** Biasanya "N dipilih". */
  judul: React.ReactNode;
  keterangan?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label="Tindakan untuk yang dipilih"
      className="flex h-[54px] flex-nowrap items-center gap-2.5 overflow-x-auto rounded-[10px] bg-bilah-latar px-3.5 text-dasar text-white shadow-kartu"
    >
      <strong className="shrink-0 font-bold">{judul}</strong>
      <span aria-hidden className="text-white/60">
        ·
      </span>
      <div className="flex shrink-0 items-center gap-2.5">{children}</div>
      <span className="flex-auto" />
      {keterangan && <span className="min-w-0 truncate text-isi text-white">{keterangan}</span>}
    </div>
  );
}

/**
 * Tombol di atas bilah gelap (ukuran & warna dari papan mockup: 7×12, sudut 8,
 * 14/600).
 *   putih    tindakan biasa — latar putih, tulisan arang
 *   utama    hijau terang
 *   cadangan bergaris oranye, tulisan kuning muda (23 November 2026)
 *   bahaya   bergaris merah, tulisan merah muda
 *   hantu    tanpa garis — "Batal pilih"
 */
export type VarianTombolBilah = 'putih' | 'utama' | 'cadangan' | 'bahaya' | 'hantu';

const VARIAN_BILAH: Record<VarianTombolBilah, string> = {
  putih: 'border-white bg-white text-arang hover:bg-zinc-100 hover:text-arang',
  utama:
    'border-bilah-hijau bg-bilah-hijau text-white hover:border-bilah-hijauSentuh hover:bg-bilah-hijauSentuh hover:text-white',
  cadangan:
    'border-bilah-cadanganGaris bg-transparent text-bilah-cadanganTeks hover:bg-white/10 hover:text-bilah-cadanganTeks',
  bahaya:
    'border-bilah-bahayaGaris bg-transparent text-bilah-bahayaTeks hover:bg-white/10 hover:text-bilah-bahayaTeks',
  hantu: 'border-transparent bg-transparent text-white/80 hover:bg-white/10 hover:text-white',
};

export function kelasTombolBilah(varian: VarianTombolBilah = 'putih'): string {
  return `inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-[7px] text-dasar font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${VARIAN_BILAH[varian]}`;
}
