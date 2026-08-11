/**
 * Potongan tampilan yang dipakai berulang di seluruh dashboard HRD.
 *
 * Dikumpulkan di sini bukan demi rapi-rapian: sebelumnya bentuk kartu dan tabel
 * ditulis ulang di tiap halaman, dan setiap kali ada penyesuaian selalu ada satu
 * halaman yang tertinggal beda sendiri. Sekarang perubahan cukup di satu tempat.
 *
 * Semuanya komponen murni tanpa state — aman dipakai di server component maupun
 * client component.
 */

/** Kelas sel tabel. Dipakai lewat konstanta supaya jaraknya tidak menyimpang. */
export const selKepala = 'px-5 py-3 font-bold';
export const selIsi = 'px-5 py-4';

/** Kartu putih bersudut membulat — bungkus baku untuk tabel dan daftar. */
export function Panel({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Kepala kartu dengan alas abu tipis.
 *
 * Alas abu ini yang memisahkan "alat" (judul, pencarian, tombol) dari "isi",
 * jadi tidak perlu garis tambahan. Karena alasnya sudah abu, kepala tabel di
 * bawahnya dibuat putih — kalau dua-duanya abu, batasnya justru hilang.
 */
export function PanelHead({
  judul,
  hitung,
  children,
}: {
  judul: string;
  /** Angka kecil di sebelah judul, misal jumlah baris. */
  hitung?: string;
  /** Alat di sisi kanan: pencarian, saringan, tombol. */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
      <div className="flex items-center gap-2.5">
        <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{judul}</h2>
        {hitung && (
          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
            {hitung}
          </span>
        )}
      </div>
      {children && (
        <div className="flex flex-1 flex-wrap items-center justify-end gap-3">{children}</div>
      )}
    </div>
  );
}

/** Baris kepala tabel — huruf kecil, tebal, renggang. */
export function TableHead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="border-b border-slate-200 bg-white text-left text-[11px] uppercase tracking-wider text-slate-400">
      {children}
    </thead>
  );
}

/**
 * Lencana kecil dengan titik di depannya — bentuk yang sama untuk semua status.
 *
 * `denyut` hanya untuk keadaan yang benar-benar sedang berjalan. Gerakan menarik
 * mata, jadi kalau dipakai untuk status diam ia justru mengalihkan perhatian
 * dari baris yang perlu ditindak.
 */
export function Pil({
  text,
  cls,
  denyut = false,
}: {
  text: string;
  cls: string;
  denyut?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ring-black/5 ${cls}`}
    >
      <span className="relative flex h-1.5 w-1.5" aria-hidden>
        {denyut && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-75" />
        )}
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
      </span>
      {text}
    </span>
  );
}

/**
 * Ubin inisial di depan nama.
 *
 * Gunanya praktis: setelah menggulir, mata bisa kembali ke baris yang sama tanpa
 * membaca ulang namanya. Nama kosong mendapat ubin abu supaya ketahuan sekilas.
 */
export function Inisial({ nama, className = '' }: { nama: string | null; className?: string }) {
  const bagian = (nama ?? '').trim().split(/\s+/).filter(Boolean);
  const teks =
    bagian.length === 0 ? '–' : (bagian[0][0] + (bagian[1]?.[0] ?? '')).toUpperCase();

  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
        bagian.length > 0 ? 'bg-brand-100 text-brand-700' : 'bg-slate-100 text-slate-400'
      } ${className}`}
      aria-hidden
    >
      {teks}
    </span>
  );
}
