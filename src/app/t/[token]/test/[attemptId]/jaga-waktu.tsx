'use client';

/**
 * Memeriksa jam server saat halaman tes KEMBALI terlihat (A12, uji manual
 * 20 November 2026) — untuk kelima runner.
 *
 * Di ponsel, tab yang ditinggal dibekukan peramban: hitungan lokal berhenti,
 * dan begitu dibuka lagi soal masih tampil walau batas servernya sudah lewat.
 * Kandidat sempat menekan jawaban, server menolak (TIME_UP), baru sesudahnya
 * layar "Waktu habis". Sekarang, setiap `visibilitychange` (terlihat),
 * `pageshow` dari cache, dan `online`, jam server ditanya LEBIH DULU dan tombol
 * jawaban dikunci dengan tulisan "Memeriksa waktu…" sampai ada jawaban.
 *
 * Kuncinya dilepas:
 *  - saat sinkron berhasil (runner memanggil `tersinkron()`), atau
 *  - sesudah `BATAS_PERIKSA_MS` kalau tab tersembunyi sebentar saja — koneksi
 *    yang lambat tidak boleh menahan kandidat yang baru membuka pemberitahuan.
 * Kalau tab tersembunyi ≥ `LAMA_TERSEMBUNYI_MS`, kunci bertahan sampai server
 * benar-benar menjawab: waktunya bisa sudah habis, dan jawaban yang ditekan di
 * situ hanya akan ditolak.
 *
 * Waktunya sendiri tetap dipegang server — ini cuma urutan bertanya.
 */
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';

export const PESAN_MEMERIKSA_WAKTU = 'Memeriksa waktu…';
const BATAS_PERIKSA_MS = 8_000;
const LAMA_TERSEMBUNYI_MS = 60_000;

export function useJagaWaktu(): {
  memeriksa: boolean;
  /** Dipanggil runner setiap kali `/time` dijawab server (2xx). */
  tersinkron: () => void;
  /** Fungsi sinkron runner — diisi saat render, sesudah fungsinya didefinisikan. */
  sinkron: MutableRefObject<(() => unknown) | null>;
} {
  const [memeriksa, setMemeriksa] = useState(false);
  const sinkron = useRef<(() => unknown) | null>(null);
  const jamLepas = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tersembunyiPada = useRef<number | null>(null);

  const tersinkron = useCallback(() => {
    if (jamLepas.current) clearTimeout(jamLepas.current);
    jamLepas.current = null;
    setMemeriksa(false);
  }, []);

  useEffect(() => {
    const periksa = () => {
      const lama = tersembunyiPada.current === null ? 0 : Date.now() - tersembunyiPada.current;
      tersembunyiPada.current = null;
      setMemeriksa(true);
      if (jamLepas.current) clearTimeout(jamLepas.current);
      jamLepas.current =
        lama >= LAMA_TERSEMBUNYI_MS
          ? null
          : setTimeout(() => {
              jamLepas.current = null;
              setMemeriksa(false);
            }, BATAS_PERIKSA_MS);
      try {
        void sinkron.current?.();
      } catch {
        // sinkron runner menangani galatnya sendiri
      }
    };
    const terlihat = () => {
      if (document.visibilityState === 'hidden') {
        tersembunyiPada.current ??= Date.now();
        return;
      }
      periksa();
    };
    // Hanya halaman yang dipulihkan dari cache maju-mundur; muatan pertama
    // sudah bertanya sendiri.
    const tampil = (e: PageTransitionEvent) => {
      if (e.persisted) periksa();
    };
    const sembunyi = () => {
      tersembunyiPada.current ??= Date.now();
    };
    document.addEventListener('visibilitychange', terlihat);
    window.addEventListener('pageshow', tampil);
    window.addEventListener('pagehide', sembunyi);
    window.addEventListener('online', periksa);
    return () => {
      document.removeEventListener('visibilitychange', terlihat);
      window.removeEventListener('pageshow', tampil);
      window.removeEventListener('pagehide', sembunyi);
      window.removeEventListener('online', periksa);
      if (jamLepas.current) clearTimeout(jamLepas.current);
    };
  }, []);

  return { memeriksa, tersinkron, sinkron };
}

/** Tulisan di samping tombol jawaban selama kunci berlaku. */
export function TandaMemeriksaWaktu({ tampil }: { tampil: boolean }) {
  if (!tampil) return null;
  return (
    <p role="status" aria-live="polite" className="mb-2 text-sm font-medium text-amber-800">
      {PESAN_MEMERIKSA_WAKTU}
    </p>
  );
}
