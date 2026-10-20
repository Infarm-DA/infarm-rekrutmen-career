/**
 * Bilah tindakan untuk baris yang dicentang (mockup Oktober 2026): kartu putih
 * bergaris hijau 1px, "N kandidat dipilih" + keterangan di kiri, tombol di kanan.
 *
 * Bergaris hijau, bukan berlatar hijau: bilah ini muncul di atas tabel yang
 * barisnya sudah berlatar hijau muda saat dicentang, dan dua bidang hijau yang
 * bersentuhan membuat batas keduanya hilang.
 */
export function BilahTindakanMassal({
  judul,
  keterangan,
  children,
}: {
  /** Biasanya "N kandidat dipilih". */
  judul: React.ReactNode;
  keterangan?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label="Tindakan untuk yang dipilih"
      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-brand-600 bg-white px-3.5 py-2.5 shadow-kartu"
    >
      <strong className="text-isi font-semibold">{judul}</strong>
      {keterangan && <span className="text-meta text-tinta-redup">{keterangan}</span>}
      <span className="flex-auto" />
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}
