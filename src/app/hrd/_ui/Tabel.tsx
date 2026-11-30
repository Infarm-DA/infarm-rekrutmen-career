/**
 * Tabel baku (mockup Oktober 2026, bagian 8.4).
 *
 * Kepala kolom HURUF BESAR abu dengan jarak huruf, latar zinc-50; baris bergaris
 * tipis zinc-100; baris yang dicentang berlatar hijau sangat muda.
 *
 * Disediakan sebagai KELAS sekaligus komponen: tabel Progress rekrutmen punya
 * colgroup, kepala lengket, dan sel yang isinya bersyarat panjang — di sana
 * kelasnya ditempel langsung; tabel sederhana cukup memakai komponennya.
 */
export const KELAS_TABEL = {
  tabel: 'w-full border-collapse text-isi',
  kepala:
    'border-b border-zinc-200 bg-zinc-50 px-3 py-2.5 text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup',
  sel: 'border-b border-zinc-100 px-3 py-3 align-top text-isi',
  baris: '',
  terpilih: 'bg-brand-25',
  /**
   * Tabel Progress rekrutmen ("tabel pakem", 9j — keputusan pemilik 5 November
   * 2026): angka mockup tab Interview papan 1. Kepala 11/600 berjarak .06em,
   * cokelat tanah, tanpa latar, padding 14×12 (tinggi 45). Sel 14px, padding
   * 14×12. Tabel lain di dashboard tetap memakai `kepala`/`sel` di atas.
   */
  kepalaPakem:
    'border-b border-zinc-200 bg-white px-3 py-3.5 text-left text-label font-semibold uppercase tracking-label text-soil-700',
  selPakem: 'border-b border-zinc-100 px-3 py-3.5 align-top text-dasar',
} as const;

/**
 * Kepala kolom POLA HALAMAN (28–30 November 2026): huruf biasa 12/600 abu, tanpa latar — sama
 * dengan kepala tabel Psikotes · Tes (H-11). Jarak kiri-kanan ditambah pemakainya menurut sel
 * tabelnya sendiri. Konstanta tersendiri (bukan kunci KELAS_TABEL) supaya tidak ikut terbawa
 * ke halaman yang tidak memakainya.
 */
export const KELAS_KEPALA_POLA =
  'whitespace-nowrap border-b border-jendela-garis-kepala py-3 text-left text-meta font-semibold text-jendela-abu';

export function KepalaKolom({
  children,
  className = '',
  ...sisa
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={`${KELAS_TABEL.kepala} ${className}`} {...sisa}>
      {children}
    </th>
  );
}

export function SelTabel({
  children,
  className = '',
  ...sisa
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`${KELAS_TABEL.sel} ${className}`} {...sisa}>
      {children}
    </td>
  );
}

export function BarisTabel({
  terpilih = false,
  className = '',
  children,
  ...sisa
}: React.HTMLAttributes<HTMLTableRowElement> & { terpilih?: boolean }) {
  return (
    <tr className={`${terpilih ? KELAS_TABEL.terpilih : ''} ${className}`} {...sisa}>
      {children}
    </tr>
  );
}
