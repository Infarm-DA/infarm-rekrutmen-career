'use client';

/**
 * Id perangkat per TAB dan peringatan "dibuka di perangkat lain" (A7, uji
 * manual 20 November 2026) — untuk kelima runner. Aturan & kalimatnya di
 * `@/lib/perangkat-ganda`.
 *
 * Id-nya dikirim lewat header di SETIAP jawaban dan detak `/time`. Server
 * mencatat perangkat pertama per attempt dan menjawab `perangkatLain: true`
 * kalau id yang datang berbeda; jawabannya TETAP disimpan (kecuali aturan
 * Kraepelin kotak yang sudah ada). Mengubah jawaban dari tab yang sama tidak
 * pernah memicunya — id-nya sama.
 *
 * sessionStorage, bukan localStorage: localStorage dibagi seluruh tab peramban
 * yang sama, jadi dua tab akan terbaca satu perangkat. Kalau penyimpanannya
 * ditolak (mode penyamaran tertentu), id disimpan di memori halaman — sama
 * berlakunya sampai halaman dimuat ulang.
 */
import { useEffect, useState } from 'react';
import { HEADER_PERANGKAT, PESAN_PERANGKAT_LAIN } from '@/lib/perangkat-ganda';

const KUNCI = 'perangkat-tes';
let diMemori: string | null = null;

function buatId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // jatuh ke cara di bawah
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function idPerangkat(): string {
  try {
    const ada = window.sessionStorage.getItem(KUNCI);
    if (ada) return ada;
    const baru = diMemori ?? buatId();
    window.sessionStorage.setItem(KUNCI, baru);
    diMemori = baru;
    return baru;
  } catch {
    diMemori ??= buatId();
    return diMemori;
  }
}

/** Header untuk `fetch` jawaban & `/time`. */
export function headerPerangkat(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  return { [HEADER_PERANGKAT]: idPerangkat() };
}

const PERISTIWA = 'tes:perangkat-lain';
let sudahTerlihat = false;

/** Dipanggil saat jawaban server membawa `perangkatLain: true`. */
export function tandaiPerangkatLain() {
  if (sudahTerlihat) return;
  sudahTerlihat = true;
  try {
    window.dispatchEvent(new Event(PERISTIWA));
  } catch {
    // diam
  }
}

/** Membaca badan jawaban server (sudah di-parse) dan menandai kalau perlu. */
export function bacaPerangkatLain(body: unknown) {
  if ((body as { perangkatLain?: unknown } | null)?.perangkatLain === true) tandaiPerangkatLain();
}

/** Kotak peringatan — satu kalimat untuk kelima runner. */
export function PesanPerangkatLain() {
  const [tampil, setTampil] = useState(sudahTerlihat);
  useEffect(() => {
    if (sudahTerlihat) setTampil(true);
    const dengar = () => setTampil(true);
    window.addEventListener(PERISTIWA, dengar);
    return () => window.removeEventListener(PERISTIWA, dengar);
  }, []);
  if (!tampil) return null;
  return (
    <p role="alert" className="mb-3 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      {PESAN_PERANGKAT_LAIN}
    </p>
  );
}
