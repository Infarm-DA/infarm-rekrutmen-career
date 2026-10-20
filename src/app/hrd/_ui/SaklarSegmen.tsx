/**
 * Kelompok tombol bersegmen (mockup Oktober 2026) — dipakai untuk saluran
 * Email | WhatsApp.
 *
 * Bukan radio biasa: dua saluran itu berbeda akibatnya (catatan pengiriman ada
 * atau tidak sama sekali), dan saklar yang menampilkan keduanya berdampingan
 * membuat pilihan yang sedang berlaku terbaca sekilas.
 *
 * Segmen yang `mati` tetap digambar, bukan dibuang: pilihan yang hilang tanpa
 * keterangan membuat orang mencari-carinya. Alasannya ditulis pemanggil.
 */
export function SaklarSegmen<K extends string>({
  pilihan,
  nilai,
  onPilih,
  label,
}: {
  pilihan: { kunci: K; teks: string; mati?: boolean; title?: string }[];
  nilai: K;
  onPilih: (kunci: K) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex gap-[3px] rounded-[10px] border border-zinc-300 bg-zinc-50 p-[3px]"
    >
      {pilihan.map((p) => {
        const aktif = p.kunci === nilai;
        return (
          <button
            key={p.kunci}
            type="button"
            aria-pressed={aktif}
            disabled={p.mati}
            title={p.title}
            onClick={() => onPilih(p.kunci)}
            className={`rounded-[7px] px-3.5 py-1.5 text-isi transition disabled:cursor-not-allowed disabled:opacity-45 ${
              aktif
                ? 'bg-white font-semibold text-brand-800 shadow-[0_1px_2px_rgb(0_0_0/0.08)]'
                : 'font-medium text-zinc-600 hover:text-tinta'
            }`}
          >
            {p.teks}
          </button>
        );
      })}
    </div>
  );
}
