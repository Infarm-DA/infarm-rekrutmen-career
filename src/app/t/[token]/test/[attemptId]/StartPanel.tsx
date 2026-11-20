'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { InstruksiTampil } from '@/app/_ui/InstruksiTampil';
import { PemutarVideo } from '@/app/_ui/PemutarVideo';
import type { SumberVideo } from '@/lib/video-youtube';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { useSiap } from '@/app/_ui/useSiap';
import { bersihkanKedaluwarsa } from './antrean-tersimpan';

/**
 * Tidak menyebut sisa waktu di layar pengerjaan — jam itu DIBUANG
 * (14 September 2026, keputusan HRD). Kalimat yang menjanjikan jam yang tidak
 * ada membuat kandidat mencarinya sepanjang tes.
 */
const CATATAN_BAWAAN = [
  'Waktu mulai berjalan begitu Anda menekan tombol di bawah.',
  'Menutup atau memuat ulang halaman tidak mereset waktu.',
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
  catatanTambahan,
  video,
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
   * Butir tambahan di ekor daftar catatan — cara memilih yang dulu diulang di
   * bawah SETIAP soal (PAPI, Belbin), dipindah ke sini 20 November 2026.
   */
  catatanTambahan?: string[];
  /**
   * Video petunjuk sebelum tes dimulai (CFIT pembuka, Kraepelin), atau null.
   * Diisi server: YouTube kalau tautannya ada, berkas Supabase kalau sudah
   * diunggah — lihat `src/lib/video-youtube.ts`. Menontonnya tidak memakan
   * waktu tes: waktunya baru berjalan saat tombol di bawah ditekan.
   */
  video?: SumberVideo | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const siap = useSiap();
  const [error, setError] = useState<string | null>(null);
  const daftarCatatan = [...(catatanTambahan ?? []), ...(catatan ?? CATATAN_BAWAAN)];

  // K8a: simpanan antrean Kraepelin yang batas luarnya sudah lewat dibuang di
  // sini juga — attempt yang ditutup server tidak membuka halaman tesnya lagi.
  useEffect(() => {
    bersihkanKedaluwarsa();
  }, []);

  async function start() {
    setBusy(true);
    setError(null);
    let res: Response;
    try {
      res = await fetch(`/api/candidate/${token}/attempt/${attemptId}/start`, { method: 'POST' });
    } catch {
      // BUG-024: offline = fetch melempar; tombolnya dulu macet "memulai".
      setError('Gagal memulai tes. Periksa koneksi Anda lalu coba lagi.');
      setBusy(false);
      return;
    }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? 'Gagal memulai tes. Muat ulang halaman, lalu coba lagi.');
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-2xl p-4 sm:p-6">
      <div className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu sm:p-6">
        <h1 className="text-judul-modal font-bold text-tinta">{name}</h1>
        {/* KOTAK "DURASI" DIBUANG (4 September 2026, keputusan HRD).
            Lamanya tes hanya muncul sebagai hitungan mundur di halaman
            pengerjaannya. Butir catatan di bawah tetap menerangkan CARA waktunya
            berjalan — itu aturan main, bukan angka.

            "Jumlah soal" jadi SATU BARIS di bawah judul, dan petunjuknya tidak
            lagi dibungkus kotak abu (20 November 2026): kotak di dalam kartu di
            HP 360 px memakan tepi dua kali dan membuat petunjuk terbaca seperti
            lampiran, bukan isi halaman. */}
        <p className="mt-1 text-meta text-tinta-redup">
          {itemCount} {itemLabel}
        </p>

        {video ? <PemutarVideo video={video} className="mt-4" /> : null}

        {instructions && (
          <InstruksiTampil teks={instructions} className="mt-4 text-dasar text-zinc-700" />
        )}

        {/* Daftar KOSONG berarti tidak ada butir sama sekali — dipakai CFIT, yang
            naskah petunjuknya sudah memuat ringkasannya sendiri (14 September
            2026). Dua daftar berisi hal yang sama membuat orang mengira ada
            aturan kedua yang berbeda. */}
        {daftarCatatan.length > 0 && (
          <ul className="mt-4 list-disc space-y-1 border-t border-zinc-100 pt-4 pl-5 text-dasar text-zinc-600">
            {daftarCatatan.map((baris, i) => (
              <li key={i}>{baris}</li>
            ))}
          </ul>
        )}

        {error && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-dasar text-rose-700">{error}</p>}

        {/* T052: klik sebelum halaman siap tidak diam — tombolnya mati bertulisan "Memuat…". */}
        <button
          onClick={start}
          disabled={busy || !siap}
          aria-busy={busy || !siap}
          className={kelasTombol('utama', 'besar', 'mt-6 w-full text-dasar')}
        >
          {!siap ? 'Memuat…' : busy ? 'Memulai…' : 'Mulai tes sekarang'}
        </button>
      </div>
    </main>
  );
}
