'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { InstruksiTampil } from '@/app/_ui/InstruksiTampil';

/**
 * Tidak menyebut sisa waktu di layar pengerjaan — jam itu DIBUANG
 * (14 September 2026, keputusan HRD). Kalimat yang menjanjikan jam yang tidak
 * ada membuat kandidat mencarinya sepanjang tes.
 */
const CATATAN_BAWAAN = [
  'Waktu mulai berjalan begitu Anda menekan tombol di bawah dan dicatat di server.',
  'Menutup atau me-refresh halaman TIDAK mereset waktu.',
  'Saat waktu habis, jawaban Anda otomatis terkirim.',
];

export default function StartPanel({
  token,
  attemptId,
  name,
  itemCount,
  itemLabel,
  instructions,
  catatan,
  videoSrc,
}: {
  token: string;
  attemptId: string;
  /** Nama SAMARAN — "Tes A", "Tes Kerja B". Lihat `src/lib/nama-tes.ts`. */
  name: string;
  itemCount: number;
  /** Sebutan satuan soal: "blok" untuk DISC, "soal" untuk Belbin. */
  itemLabel: string;
  instructions: string | null;
  /** Menggantikan tiga butir bawaan di bawah, kalau aturan waktunya berbeda. */
  catatan?: string[];
  /**
   * Video petunjuk sebelum tes dimulai (CFIT pembuka, Kraepelin), atau null.
   * Diisi server hanya kalau berkasnya memang sudah diunggah — lihat
   * `src/lib/video-instruksi.ts`. Menontonnya tidak memakan waktu tes: waktunya
   * baru berjalan saat tombol di bawah ditekan.
   */
  videoSrc?: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/start`, {
      method: 'POST',
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? 'Gagal memulai test.');
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold">{name}</h1>
        {/* KOTAK "DURASI" DIBUANG (4 September 2026, keputusan HRD).
            Lamanya tes hanya muncul sebagai hitungan mundur di halaman
            pengerjaannya. Butir catatan di bawah tetap menerangkan CARA waktunya
            berjalan — itu aturan main, bukan angka. */}
        <dl className="mt-4 text-sm">
          <div className="rounded bg-slate-50 p-3">
            <dt className="text-slate-500">Jumlah soal</dt>
            <dd className="font-medium">
              {itemCount} {itemLabel}
            </dd>
          </div>
        </dl>

        {videoSrc ? (
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-black">
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video src={videoSrc} controls playsInline preload="metadata" className="w-full" />
          </div>
        ) : null}

        {instructions && (
          <InstruksiTampil
            teks={instructions}
            className="mt-4 rounded bg-slate-50 p-4 text-sm text-slate-700"
          />
        )}

        {/* Daftar KOSONG berarti tidak ada butir sama sekali — dipakai CFIT, yang
            naskah petunjuknya sudah memuat ringkasannya sendiri (14 September
            2026). Dua daftar berisi hal yang sama membuat orang mengira ada
            aturan kedua yang berbeda. */}
        {(catatan ?? CATATAN_BAWAAN).length > 0 && (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600">
            {(catatan ?? CATATAN_BAWAAN).map((baris, i) => (
              <li key={i}>{baris}</li>
            ))}
          </ul>
        )}

        {error && <p className="mt-4 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

        <button
          onClick={start}
          disabled={busy}
          className="mt-6 w-full rounded bg-brand-600 px-4 py-2.5 font-medium text-white disabled:opacity-60"
        >
          {busy ? 'Memulai…' : 'Mulai test sekarang'}
        </button>
      </div>
    </main>
  );
}
