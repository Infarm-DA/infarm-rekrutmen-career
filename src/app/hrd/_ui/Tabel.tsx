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
} as const;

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
