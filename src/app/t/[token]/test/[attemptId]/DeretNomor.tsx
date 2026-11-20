'use client';

/**
 * Deret nomor soal yang DILIPAT — dipakai PAPI, DISC, Belbin, dan CFIT
 * (20 November 2026, contoh tampilan B2 yang diterapkan ke semua tes).
 *
 * Di HP 360 px, 90 kotak nomor PAPI memakan dua layar penuh di bawah SETIAP
 * soal, padahal hampir selalu tidak dipakai. Ringkasannya ("12 belum diisi")
 * selalu terlihat; kotaknya dibuka hanya kalau kandidat mau melompat.
 *
 * Ringkasan inilah SATU-SATUNYA tempat jumlah yang belum diisi disebut. Baris
 * keadaan di `AksiKirim` sengaja tidak mengulang angkanya — dua angka yang sama
 * di dua tempat terbaca seperti dua hal yang berbeda.
 *
 * Kisi `auto-fill … 1fr`, bukan `flex-wrap`: kotak melebar sampai baris penuh,
 * jadi tidak ada celah kosong di kanan pada lebar layar apa pun. Kotak minimal
 * 36 px supaya mudah disentuh jari.
 */
export type ButirNomor = {
  kunci: string;
  nomor: number;
  aktif: boolean;
  /** "separuh" = sudah disentuh tapi belum lengkap (CFIT dua huruf, Belbin < 10 poin). */
  keadaan: 'sudah' | 'separuh' | 'belum';
  /** Keterangan untuk pembaca layar, mis. "sudah dijawab". */
  ket: string;
  pilih: () => void;
};

export function DeretNomor({
  label,
  daftar,
  satuan = 'soal',
}: {
  label: string;
  daftar: ButirNomor[];
  /** "soal", atau "blok" untuk DISC. */
  satuan?: string;
}) {
  const belum = daftar.filter((d) => d.keadaan !== 'sudah').length;
  return (
    <details className="group mt-5 rounded-lg border border-zinc-200 bg-white">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-isi text-tinta [&::-webkit-details-marker]:hidden">
        <span>
          Semua nomor {satuan} ·{' '}
          <span className={belum > 0 ? 'text-amber-800' : 'text-brand-800'}>
            {belum > 0 ? `${belum} belum diisi` : 'semua sudah diisi'}
          </span>
        </span>
        <span className="text-tinta-redup transition group-open:rotate-180" aria-hidden>
          ▾
        </span>
      </summary>
      <nav
        className="grid grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1 border-t border-zinc-100 p-3"
        aria-label={label}
      >
        {daftar.map((d) => (
          <button
            key={d.kunci}
            type="button"
            onClick={d.pilih}
            aria-label={`${satuan[0].toUpperCase()}${satuan.slice(1)} ${d.nomor}, ${d.ket}`}
            aria-current={d.aktif ? 'true' : undefined}
            className={`h-9 rounded text-[12px] font-medium tabular-nums ${
              d.aktif
                ? 'bg-zinc-900 text-white'
                : d.keadaan === 'sudah'
                  ? 'bg-brand-100 text-brand-700'
                  : d.keadaan === 'separuh'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-zinc-100 text-zinc-600'
            }`}
          >
            {d.nomor}
          </button>
        ))}
      </nav>
    </details>
  );
}
