'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AMBANG_PESAN_KONEKSI, PESAN_KONEKSI, jedaUlang } from '@/lib/waktu-sinkron';

/**
 * Percobaan ulang `/time` yang gagal sementara, untuk keenam runner (BUG-002).
 * Aturannya di `@/lib/waktu-sinkron`; di sini hanya jadwal ulang & pesannya.
 *
 * `gagal(ulang)` menjadwalkan SATU percobaan berikutnya dengan jeda yang
 * makin panjang — interval 15 detik runner tetap berjalan di sampingnya, jadi
 * yang ini cuma membuat pemulihan lebih cepat daripada menunggu interval.
 */
export function useKoneksiWaktu() {
  const [putus, setPutus] = useState(false);
  const gagalRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const gagal = useCallback((ulang: () => void) => {
    gagalRef.current += 1;
    if (gagalRef.current >= AMBANG_PESAN_KONEKSI) setPutus(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      ulang();
    }, jedaUlang(gagalRef.current));
  }, []);

  const tersambung = useCallback(() => {
    gagalRef.current = 0;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPutus(false);
  }, []);

  return { putus, gagal, tersambung };
}

/** Melayang di bawah layar supaya tata letak runner tidak bergeser. */
export function PesanKoneksi({ tampil }: { tampil: boolean }) {
  if (!tampil) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-isi text-amber-900 shadow-lg"
    >
      {PESAN_KONEKSI}
    </div>
  );
}
