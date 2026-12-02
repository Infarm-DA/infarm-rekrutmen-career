'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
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
 * Sejak T016 (17 November 2026) menutup tab/browser tetap ditanyakan dulu.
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

  // T016 (17 November 2026): SEMUA kiriman yang belum selesai ditanyakan dulu
  // sebelum tab/browser ditutup. Antrean B1 tersimpan di browser ini saja —
  // browser yang ditutup menghentikannya sampai halaman HRD dibuka lagi di
  // browser yang SAMA (uji massal M10: 2 dari 4 tidak diproses, tanpa nama).
  // Muat ulang tetap aman (dilanjutkan), tapi browser tidak bisa membedakan muat
  // ulang dari menutup tab, jadi keduanya ditanyakan.
  // Tindakan massal Progress rekrutmen tidak tersimpan: muat ulang & tutup tab
  // menghentikannya, jadi ditanyakan dulu selama masih berjalan.
  const tahan = daftar.some((k) => !k.hasil);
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
  // Selama ada jendela terbuka, notifikasi pindah ke pojok KIRI bawah (backlog
  // 2 Desember 2026): tombol kirim di kaki jendela & antrean WhatsApp rata kanan,
  // dan notifikasi di kanan menutupinya. Cukup CSS (`:has`), tanpa state; peramban
  // tanpa `:has` tetap di kanan seperti dulu. Lebarnya ikut menyempit (240 px)
  // supaya muat di celah kiri jendela biasa dan tidak menutup keterangan kakinya.
  // Jendela LEBAR (`data-lebar="lebar"`, ≥ 1024 px — Tinjau hasil dll.) tidak menyisakan
  // celah kiri: "+ Tambah catatan" di kakinya tertutup. Di sana notifikasi pindah ke
  // TENGAH ATAS, tempat kepala jendela biasanya kosong (backlog b, 2 Des 2026 sore).
  return (
    <div
      className="fixed bottom-4 right-4 z-[60] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2 [body:has([role=dialog][aria-modal=true]):not(:has([data-lebar=lebar]))_&]:left-4 [body:has([role=dialog][aria-modal=true]):not(:has([data-lebar=lebar]))_&]:right-auto [body:has([role=dialog][aria-modal=true])_&]:w-60 [body:has([data-lebar=lebar])_&]:bottom-auto [body:has([data-lebar=lebar])_&]:top-4 [body:has([data-lebar=lebar])_&]:right-auto [body:has([data-lebar=lebar])_&]:left-1/2 [body:has([data-lebar=lebar])_&]:-translate-x-1/2"
      aria-live="polite"
    >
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
              {/* T018: antrean WhatsApp bisa dibuka langsung dari sini. */}
              {k.antreanDi && (
                <Link href={k.antreanDi} className={`${kelasTombol('sekunder', 'kecil')} mt-2 inline-flex`}>
                  Buka antrean WhatsApp
                </Link>
              )}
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
                  {k.putus && !k.berhenti
                    ? 'Koneksi terputus. Mencoba lagi otomatis.'
                    : k.berhenti
                    ? 'Berhenti setelah kandidat ini.'
                    : k.tahanMuatUlang
                      ? 'Boleh pindah halaman. Jangan muat ulang.'
                      : 'Muat ulang aman. Jangan tutup browser sampai selesai.'}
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
