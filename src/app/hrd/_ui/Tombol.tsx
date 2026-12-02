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
 *   cadangan     oranye isi (amber-500, tulisan gelap) — satu warna dengan lencana Cadangan (23 November 2026)
 *   cadanganGaris oranye bergaris — Cadangkan yang bukan tindakan utama (kaki Tinjau hasil Interview berlatar penuh sejak 2 Des 2026, permintaan HRD)
 *
 * Tanpa 'use client' dan tanpa state: aman di server component.
 */

export type VarianTombol = 'utama' | 'sekunder' | 'bahaya' | 'bahayaGaris' | 'cadangan' | 'cadanganGaris';
/** kecil = 7×12 (tabel, bilah), sedang = 8×14 (pop-up), besar = 9×16 (keputusan), baris = tombol utama baris Progress rekrutmen (36px, 14/600). */
export type UkuranTombol = 'kecil' | 'sedang' | 'besar' | 'ikon' | 'baris' | 'jendela';

const DASAR =
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border transition disabled:cursor-not-allowed disabled:opacity-45';

const VARIAN: Record<VarianTombol, string> = {
  utama:
    'border-brand-600 bg-brand-600 text-white hover:border-brand-700 hover:bg-brand-700 hover:text-white',
  sekunder: 'border-zinc-300 bg-white text-tinta hover:bg-zinc-50 hover:text-tinta',
  bahaya:
    'border-rose-600 bg-rose-600 text-white hover:border-rose-700 hover:bg-rose-700 hover:text-white',
  bahayaGaris: 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50 hover:text-rose-700',
  cadangan:
    'border-amber-500 bg-amber-500 text-amber-950 hover:border-amber-400 hover:bg-amber-400 hover:text-amber-950',
  cadanganGaris: 'border-amber-400 bg-white text-amber-800 hover:bg-amber-50 hover:text-amber-800',
};

const UKURAN: Record<UkuranTombol, string> = {
  kecil: 'px-3 py-[7px] text-isi font-medium',
  sedang: 'px-3.5 py-2 text-isi font-medium',
  besar: 'px-4 py-[9px] text-isi font-medium',
  ikon: 'p-[7px] text-isi font-medium',
  // Tombol utama di BARIS tabel Progress rekrutmen — angka mockup papan 1 (keputusan
  // pemilik 5 November 2026): tinggi 36, padding 7×13 (+garis 1px = 14), 14px tebal 600.
  baris: 'px-[13px] py-[7px] text-dasar font-semibold',
  // Kaki jendela jadwal interview (mockup 9j papan 2–3): tinggi 40, 14/600.
  jendela: 'px-[15px] py-[9px] text-dasar font-semibold',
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
