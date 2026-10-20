/**
 * Tombol baku dashboard HRD (mockup Oktober 2026, bagian 8.4).
 *
 * Kelasnya disusun `kelasTombol()` dan dipakai juga untuk `<Link>` yang tampil
 * sebagai tombol: dua bentuk untuk satu hal pasti menyimpang, dan yang
 * menyimpang muncul sebagai tautan yang sedikit lebih tinggi dari tombol di
 * sebelahnya.
 *
 * Lima varian, dan artinya tetap di seluruh aplikasi:
 *   utama        satu tindakan utama per tempat — hijau isi
 *   sekunder     putih bergaris
 *   bahaya       merah isi — keputusan yang mengirim surat penolakan, dsb.
 *   bahayaGaris  merah bergaris — tindakan merah yang bukan tujuan utama layar
 *   cadangan     cokelat isi — satu warna dengan lencana Cadangan
 *
 * Tanpa 'use client' dan tanpa state: aman di server component.
 */

export type VarianTombol = 'utama' | 'sekunder' | 'bahaya' | 'bahayaGaris' | 'cadangan';
/** kecil = 7×12 (tabel, bilah), sedang = 8×14 (pop-up), besar = 9×16 (keputusan). */
export type UkuranTombol = 'kecil' | 'sedang' | 'besar' | 'ikon';

const DASAR =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border text-isi font-medium transition disabled:cursor-not-allowed disabled:opacity-45';

const VARIAN: Record<VarianTombol, string> = {
  utama:
    'border-brand-600 bg-brand-600 text-white hover:border-brand-700 hover:bg-brand-700 hover:text-white',
  sekunder: 'border-zinc-300 bg-white text-tinta hover:bg-zinc-50 hover:text-tinta',
  bahaya:
    'border-rose-600 bg-rose-600 text-white hover:border-rose-700 hover:bg-rose-700 hover:text-white',
  bahayaGaris: 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50 hover:text-rose-700',
  cadangan:
    'border-soil-600 bg-soil-600 text-white hover:border-soil-700 hover:bg-soil-700 hover:text-white',
};

const UKURAN: Record<UkuranTombol, string> = {
  kecil: 'px-3 py-[7px]',
  sedang: 'px-3.5 py-2',
  besar: 'px-4 py-[9px]',
  ikon: 'p-[7px]',
};

export function kelasTombol(
  varian: VarianTombol = 'sekunder',
  ukuran: UkuranTombol = 'kecil',
  tambahan = '',
): string {
  return `${DASAR} ${VARIAN[varian]} ${UKURAN[ukuran]} ${tambahan}`.trim();
}

/**
 * `type` bawaannya "button", bukan "submit" seperti bawaan peramban: tombol di
 * dalam formulir yang lupa diberi `type` mengirim formulirnya saat ditekan.
 * Yang memang mengirim formulir menyebut `type="submit"` sendiri.
 */
export function Tombol({
  varian = 'sekunder',
  ukuran = 'kecil',
  className = '',
  type = 'button',
  ...sisa
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  varian?: VarianTombol;
  ukuran?: UkuranTombol;
}) {
  return <button type={type} className={kelasTombol(varian, ukuran, className)} {...sisa} />;
}
