import { forwardRef } from 'react';
import { IconTitikTiga } from './Icons';
import { kelasTombol } from './Tombol';
import { useSiap } from '@/app/_ui/useSiap';

/**
 * Tampilan menu ⋯ di kolom Tindakan (mockup Oktober 2026).
 *
 * HANYA tampilan. Siapa yang membuka menu, di mana ia digambar, dan kapan ia
 * tertutup tetap diurus pemakainya — di Progress rekrutmen menunya digambar
 * `position: fixed` di luar tabel supaya tidak terpotong pembungkus yang
 * bergulir mendatar, dan aturan itu tidak boleh pindah ke sini diam-diam.
 */

/**
 * Tombol ikon ⋯. `label` wajib: tombol tanpa tulisan harus punya nama.
 *
 * Mati (redup, `aria-busy`, keterangan "Memuat…") sampai halaman siap
 * (16 November 2026). Tombol `type="button"` tidak punya perilaku bawaan, jadi
 * klik sebelum JavaScript hidup hilang tanpa tanda — di HP lambat Progress
 * rekrutmen butuh ±4–5 detik. `aria-label` sengaja TIDAK ikut berubah: uji dan
 * pembaca layar mencari tombol ini lewat namanya.
 *
 * Tanpa `'use client'` di berkas ini dengan sengaja: semua pemakainya komponen
 * klien, dan direktif itu akan merusak diam-diam konstanta yang diekspor di
 * bawah kalau suatu hari diimpor server component.
 */
export const TombolTitikTiga = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
>(function TombolTitikTiga({ label, className = '', disabled, ...sisa }, ref) {
  const siap = useSiap();
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={siap ? label : 'Memuat…'}
      // Mockup papan 1 (keputusan pemilik 5 November 2026): 36×38, sudut 8, garis 1px.
      className={kelasTombol('sekunder', 'ikon', `h-[38px] w-9 !p-0 ${className}`)}
      {...sisa}
      disabled={!siap || disabled}
      aria-busy={!siap || undefined}
    >
      <IconTitikTiga className="h-4 w-4" />
    </button>
  );
});

/** Panel menu: putih, sudut 12px, bayangan besar, butir selebar panel. */
export const KELAS_PANEL_MENU =
  // Mockup papan 1: sudut 10, padding 6, garis 1px; butir 14/400, tinggi 36.
  'flex flex-col rounded-[10px] border border-zinc-200 bg-white p-1.5 text-left shadow-lg';

/**
 * Garis pemisah antar kelompok butir (mockup Oktober 2026: keputusan · rincian
 * · tindakan tahap). Garis, bukan judul kelompok — menu tiga butir dengan judul
 * di atas tiap kelompok lebih panjang daripada isinya.
 */
export function PemisahMenu() {
  return <div role="separator" className="mx-1 my-1 h-px bg-zinc-100" />;
}

/**
 * Butir menu. `bahaya` untuk tindakan yang menggugurkan atau mengirim surat
 * penolakan — tetap dibedakan walau tinggal di dalam menu.
 */
export function kelasButirMenu(nada: 'biasa' | 'bahaya' | 'cadangan' = 'biasa'): string {
  const warna =
    nada === 'bahaya'
      ? 'text-rose-700 hover:bg-rose-50 hover:text-rose-700'
      : nada === 'cadangan'
        ? 'text-amber-800 hover:bg-amber-50 hover:text-amber-800'
        : 'text-tinta hover:bg-zinc-100 hover:text-tinta';
  return `block w-full rounded-lg px-3 py-2 text-left text-dasar font-normal transition disabled:cursor-not-allowed disabled:opacity-45 ${warna}`;
}
