'use client';

import { useEffect } from 'react';
import { MS_MINIMAL_KELUAR } from '@/lib/catatan-pengerjaan';

/**
 * Pencatat pengerjaan (putaran 4) — tidak menggambar apa pun.
 *
 * - Keluar halaman / pindah tab: lama halaman tersembunyi dicatat saat kandidat KEMBALI
 *   (atau saat halaman ditutup selagi tersembunyi). Di bawah 1 detik diabaikan.
 * - Tempel teks (`tempel`): sekali per soal, dari pembungkus `[data-soal]`.
 * - `mulai`: tes teknis — kapan halamannya pertama dibuka (dasar "lama").
 *
 * Kiriman ke route-nya SENDIRI (`fetch` keepalive), tidak pernah ditunggu dan semua
 * galat ditelan: pencatatan tidak boleh memperlambat atau menggagalkan simpan jawaban.
 * Kandidat tidak melihat apa pun selain satu kalimat privasi di petunjuk tes.
 */
export default function PencatatPengerjaan({ alamat, tempel = false, mulai = false }: { alamat: string; tempel?: boolean; mulai?: boolean }) {
  useEffect(() => {
    const kirim = (badan: object) => {
      try {
        void fetch(alamat, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(badan),
        }).catch(() => {});
      } catch {
        // Peramban tanpa keepalive / fetch: tidak dicatat, tes tetap berjalan.
      }
    };
    let sejak: number | null = document.visibilityState === 'hidden' ? performance.now() : null;
    const tutupKejadian = () => {
      if (sejak === null) return;
      const ms = performance.now() - sejak;
      sejak = null;
      if (ms >= MS_MINIMAL_KELUAR) kirim({ jenis: 'KELUAR', ms: Math.round(ms) });
    };
    const ubahTampil = () => {
      if (document.visibilityState === 'hidden') {
        if (sejak === null) sejak = performance.now();
      } else tutupKejadian();
    };
    const sudahTempel = new Set<number>();
    const saatTempel = (e: Event) => {
      const t = e.target;
      const el = t instanceof Element ? t.closest('[data-soal]') : null;
      const n = Number(el ? el.getAttribute('data-soal') : NaN);
      if (Number.isInteger(n) && n > 0 && !sudahTempel.has(n)) {
        sudahTempel.add(n);
        kirim({ jenis: 'TEMPEL', soal: n });
      }
    };
    document.addEventListener('visibilitychange', ubahTampil);
    window.addEventListener('pagehide', tutupKejadian);
    if (tempel) document.addEventListener('paste', saatTempel, true);
    if (mulai) kirim({ jenis: 'MULAI' });
    return () => {
      document.removeEventListener('visibilitychange', ubahTampil);
      window.removeEventListener('pagehide', tutupKejadian);
      if (tempel) document.removeEventListener('paste', saatTempel, true);
    };
  }, [alamat, tempel, mulai]);
  return null;
}
