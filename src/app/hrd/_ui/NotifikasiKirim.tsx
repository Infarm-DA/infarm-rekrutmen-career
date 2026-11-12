'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { kelasTombol } from './Tombol';
import {
  bacaKiriman,
  bacaKirimanServer,
  buangKiriman,
  hentikanKiriman,
  langganKiriman,
  lanjutkanTersimpan,
} from './kiriman-berjalan';

/**
 * Notifikasi pengiriman berurutan di pojok kanan bawah (12 November 2026).
 * Dipasang di layout HRD, jadi tetap terlihat walau jendela kirimnya sudah
 * ditutup atau HRD pindah halaman di dalam aplikasi.
 *
 * Sejak B1 (hari yang sama) muat ulang tidak menghentikannya: komponen ini
 * melanjutkan kiriman tersimpan saat halaman HRD dibuka (`lanjutkanTersimpan`).
 * Karena itu tidak ada lagi pertanyaan sebelum muat ulang.
 */
export function NotifikasiKirim() {
  const daftar = useSyncExternalStore(langganKiriman, bacaKiriman, bacaKirimanServer);
  const router = useRouter();

  // Saat dibuka, lalu tiap 15 detik: tab lain yang ditutup di tengah
  // pengiriman diambil alih begitu detaknya basi.
  useEffect(() => {
    void lanjutkanTersimpan();
    const t = window.setInterval(() => void lanjutkanTersimpan(), 15_000);
    return () => window.clearInterval(t);
  }, []);

  // Tindakan massal Progress rekrutmen tidak tersimpan: muat ulang & tutup tab
  // menghentikannya, jadi ditanyakan dulu selama masih berjalan.
  const tahan = daftar.some((k) => k.tahanMuatUlang && !k.hasil);
  useEffect(() => {
    if (!tahan) return;
    const f = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [tahan]);

  // Kiriman yang DILANJUTKAN tidak punya jendela yang menyegarkan tabel saat
  // selesai, jadi disegarkan di sini.
  const selesaiLanjutan = daftar.filter((k) => k.dilanjutkan && k.hasil).length;
  const sebelum = useRef(0);
  useEffect(() => {
    if (selesaiLanjutan > sebelum.current) router.refresh();
    sebelum.current = selesaiLanjutan;
  }, [selesaiLanjutan, router]);

  if (daftar.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" aria-live="polite">
      {daftar.map((k) => (
        <div key={k.id} className="rounded-xl border border-zinc-200 bg-white p-3 text-isi text-tinta shadow-lg">
          {k.hasil ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">Selesai</p>
                <button
                  type="button"
                  onClick={() => buangKiriman(k.id)}
                  aria-label="Tutup notifikasi"
                  className="text-tinta-redup hover:text-tinta"
                >
                  ✕
                </button>
              </div>
              <p className="mt-1 text-meta text-tinta-redup">{k.hasil.teks}</p>
              {k.hasil.gagal.length > 0 && (
                <ul className="mt-1 max-h-28 list-disc overflow-y-auto pl-4 text-meta text-rose-700">
                  {k.hasil.gagal.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">
                  {k.judul}
                  {k.dilanjutkan && <span className="font-normal text-tinta-redup"> · dilanjutkan</span>}
                </p>
                <span className="tabular-nums text-meta text-tinta-redup">
                  {k.selesai}/{k.total}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full rounded-full bg-brand-600 transition-all"
                  style={{ width: `${k.total ? Math.round((k.selesai / k.total) * 100) : 0}%` }}
                />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <p className="text-meta text-tinta-redup">
                  {k.berhenti
                    ? 'Berhenti setelah kandidat ini.'
                    : k.tahanMuatUlang
                      ? 'Boleh pindah halaman. Jangan muat ulang.'
                      : 'Jendela boleh ditutup. Muat ulang tidak menghentikannya.'}
                </p>
                {!k.berhenti && (
                  <button type="button" onClick={() => hentikanKiriman(k.id)} className={kelasTombol('bahayaGaris', 'kecil')}>
                    Hentikan
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
