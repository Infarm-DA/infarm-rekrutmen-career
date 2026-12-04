'use client';

/**
 * Gambar soal CFIT yang TIDAK boleh gagal diam-diam (A1, uji manual
 * 20 November 2026).
 *
 * Dulu `<img>` tanpa `onError`: kalau Supabase tidak menjawab atau satu berkas
 * hilang, kandidat melihat kotak rusak dan tetap menjawab — IQ dihitung dari
 * soal yang tidak pernah terlihat, tanpa satu pun tanda. Sekarang:
 *
 *  1. gagal → diulang otomatis 2× (jeda ±2 dan ±5 detik), alamatnya diberi
 *     `?coba=n` supaya peramban tidak menyajikan kegagalan yang sama dari cache;
 *  2. masih gagal → kotak "Gambar soal tidak termuat." + tombol "Muat ulang
 *     gambar", dan runner melapor SEKALI per soal untuk HRD;
 *  3. selama gambar belum tampil (`onSiap` belum dipanggil), runner mengunci
 *     tombol huruf soal itu.
 *
 * Gambar yang sudah termuat sebelum React terpasang (halaman digambar server,
 * berkas dari cache) tidak memicu `onLoad` — karena itu `complete` diperiksa
 * saat elemennya terpasang.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

const JEDA_ULANG_GAMBAR_MS = [2_000, 5_000] as const;

/** Kalimatnya dari pemilik (uji Preview 19, 4 Desember 2026). */
export const GAMBAR_TIDAK_TERMUAT = 'Gambar soal tidak termuat — muat ulang halaman.';

export function GambarSoalCfit({
  src,
  alt,
  className,
  style,
  onClick,
  pasang,
  onSiap,
  onGagal,
}: {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  /** Ref tambahan (pengukur tinggi bidang gambar di runner). */
  pasang?: (el: HTMLImageElement | null) => void;
  onSiap?: () => void;
  /** Dipanggil SEKALI sesudah percobaan ulang otomatis habis. */
  onGagal?: () => void;
}) {
  const [coba, setCoba] = useState(0);
  const [gagal, setGagal] = useState(false);
  const jam = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sudahLapor = useRef(false);

  // Soal berganti (key di runner) memasang ulang komponen ini; jam ulang yang
  // tertinggal dibersihkan saat dilepas.
  useEffect(
    () => () => {
      if (jam.current) clearTimeout(jam.current);
    },
    [],
  );

  const alamat = coba === 0 ? src : `${src}${src.includes('?') ? '&' : '?'}coba=${coba}`;

  // Penangan dari runner ditulis sebagai fungsi panah baru tiap render (runner
  // CFIT menggambar ulang 4× sedetik). Disimpan di ref supaya ref `<img>` tidak
  // dipasang-lepas setiap render.
  const panggil = useRef({ onSiap, onGagal });
  panggil.current = { onSiap, onGagal };

  const saatGagal = useCallback(() => {
    if (jam.current) return;
    const ke = coba; // percobaan ulang otomatis yang sudah dipakai, kalau < 2
    if (ke < JEDA_ULANG_GAMBAR_MS.length) {
      jam.current = setTimeout(() => {
        jam.current = null;
        setCoba((c) => c + 1);
      }, JEDA_ULANG_GAMBAR_MS[ke]);
      return;
    }
    setGagal(true);
    if (!sudahLapor.current) {
      sudahLapor.current = true;
      panggil.current.onGagal?.();
    }
  }, [coba]);

  const ref = useCallback(
    (el: HTMLImageElement | null) => {
      pasang?.(el);
      if (!el || !el.complete) return;
      if (el.naturalWidth > 0) panggil.current.onSiap?.();
      else if (el.currentSrc || el.src) saatGagal();
    },
    [pasang, saatGagal],
  );

  if (gagal) {
    return (
      <div role="alert" className="mx-auto w-full rounded border border-amber-300 bg-amber-50 p-4 text-center">
        <p className="m-0 text-sm font-semibold text-amber-900">{GAMBAR_TIDAK_TERMUAT}</p>
        <button
          type="button"
          onClick={() => {
            setGagal(false);
            // Lanjut dari nomor percobaan terakhir — alamatnya selalu baru.
            setCoba((c) => c + 1);
          }}
          className="mt-2 rounded border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
        >
          Muat ulang gambar
        </button>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={alamat}
      ref={ref}
      src={alamat}
      alt={alt}
      style={style}
      onClick={onClick}
      onLoad={() => onSiap?.()}
      onError={saatGagal}
      className={className}
    />
  );
}
