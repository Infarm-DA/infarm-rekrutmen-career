'use client';

/**
 * Bilah sub-tab bergaris bawah.
 *
 * Bentuk ini diambil dari `ui-reference/` dan menggantikan tombol berlatar penuh
 * yang dipakai sebelumnya. Bukan soal selera: tombol berlatar penuh memakan
 * tinggi dua kali lipat dan membungkus jadi beberapa baris begitu tabnya lebih
 * dari empat — di layar 1366px, bilah tab halaman Progress rekrutmen memakan
 * seperempat tinggi layar sebelum satu baris data pun terlihat. Bilah bergaris
 * bawah tinggal satu baris, dan sisanya digulir mendatar.
 *
 * Dijadikan komponen karena empat halaman memakainya. Kalau ditulis ulang di
 * tiap halaman, suatu hari ada satu yang beda sendiri — dan yang menemukannya
 * adalah orang yang mengira sedang membuka halaman yang lain.
 *
 * Tiga hal yang TIDAK ada di mockup dan sengaja dipertahankan, karena ketiganya
 * menjawab masalah yang nyata:
 *
 *  - **angka per tab** — dipakai HRD membagi pekerjaan;
 *  - **titik hijau** (`menunggu`) — memisahkan yang bolanya di tangan kita dari
 *    yang sedang menunggu orang lain;
 *  - **latar amber pada angkanya** (`perhatian`) — untuk tab yang isinya menuntut
 *    tindakan, karena judul tab tidak bisa mengatakannya.
 */

export type ButirTab<K extends string> = {
  kunci: K;
  teks: string;
  /** Angka di sebelah judul. Dihilangkan kalau tidak diisi. */
  jumlah?: number;
  /** Ikon di kiri judul, ukurannya diserahkan ke pemanggil (`h-4 w-4`). */
  ikon?: React.ReactNode;
  /** Angka berlatar amber: ada yang perlu dikerjakan di tab ini. */
  perhatian?: boolean;
  /** Titik hijau: yang ditunggu di tab ini adalah HRD sendiri. */
  menunggu?: boolean;
};

export function BilahTab<K extends string>({
  butir,
  aktif,
  onPilih,
  label,
}: {
  butir: ButirTab<K>[];
  aktif: K;
  onPilih: (kunci: K) => void;
  /** Nama bilahnya untuk pembaca layar — "Sub-tab dokumen", misalnya. */
  label: string;
}) {
  return (
    // Garis bawahnya di WADAH, bukan di tiap tombol: kalau di tombol, tab
    // terakhir menyisakan potongan garis yang berhenti di tengah layar.
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto border-b border-slate-200"
    >
      {butir.map((b) => {
        const dipilih = b.kunci === aktif;
        return (
          <button
            key={b.kunci}
            role="tab"
            aria-selected={dipilih}
            onClick={() => onPilih(b.kunci)}
            className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-xs font-bold transition ${
              dipilih
                ? 'border-brand-600 text-brand-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {b.menunggu && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
                aria-label="menunggu tindakan"
              />
            )}
            {/* Tab tanpa angka tapi bertanda `perhatian` tetap perlu penanda.
                Tanpa ini, `perhatian` diam-diam tidak berakibat apa pun pada
                bilah yang tabnya tidak berangka — dan yang mengandalkannya
                (jendela hasil psikotes: test yang angkanya belum bisa dibaca)
                tampak baik-baik saja. */}
            {b.perhatian && b.jumlah === undefined && (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                aria-label="perlu diperiksa"
              />
            )}
            {b.ikon}
            <span className="whitespace-nowrap">{b.teks}</span>
            {b.jumlah !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                  dipilih
                    ? 'bg-brand-100 text-brand-800'
                    : b.perhatian
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {b.jumlah}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
