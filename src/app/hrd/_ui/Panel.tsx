import { Lencana } from './Lencana';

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
export const selKepala = 'px-5 py-2.5 font-semibold';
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
      className={`overflow-hidden rounded-xl border border-zinc-100 bg-white shadow-kartu ${className}`}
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
    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 bg-zinc-50 px-5 py-3.5">
      <div className="flex items-center gap-2.5">
        <h2 className="font-sans text-label font-semibold uppercase tracking-label text-soil">{judul}</h2>
        {hitung && (
          <span className="rounded-full bg-zinc-100 px-[7px] text-label font-semibold text-zinc-600">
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

/** Baris kepala tabel — HURUF BESAR abu, renggang (mockup Oktober 2026). */
export function TableHead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="border-b border-zinc-200 bg-zinc-50 text-left text-label uppercase tracking-kolom text-tinta-redup">
      {children}
    </thead>
  );
}

/**
 * Lencana status yang kelasnya datang dari `labels.ts`.
 *
 * Sejak mockup Oktober 2026 ini cuma pembungkus `Lencana` — satu bentuk untuk
 * semua lencana. Titik di depannya ikut dibuang (mockup menggambar lencana
 * tanpa titik), kecuali yang `denyut`: keadaan yang benar-benar sedang
 * berjalan tetap ditandai gerakan.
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
    <Lencana kelas={cls} denyut={denyut}>
      {text}
    </Lencana>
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
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-meta font-semibold ${
        bagian.length > 0 ? 'bg-brand-100 text-brand-800' : 'bg-zinc-100 text-zinc-400'
      } ${className}`}
      aria-hidden
    >
      {teks}
    </span>
  );
}
