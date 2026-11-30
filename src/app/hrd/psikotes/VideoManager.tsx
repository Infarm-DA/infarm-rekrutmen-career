'use client';

import { useState } from 'react';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { useRouter } from 'next/navigation';
import type { NadaLencana } from '@/lib/lencana';
import type { KunciVideo } from '@/lib/video-instruksi';
import { periksaTautanVideo } from '@/lib/video-youtube';
import { KELAS_JUDUL_BAGIAN_S05, KELAS_KARTU_HALAMAN } from '../_ui/pola-kelas';
import { Lencana } from '../_ui/Lencana';
import { Tombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';

/** Kepala kolom pola halaman: huruf biasa 12/600 abu (sama dengan tabel Psikotes · Tes). */
const KEPALA = 'text-meta font-semibold text-jendela-abu';

export type BarisVideo = {
  kunci: KunciVideo;
  judul: string;
  tempat: string;
  letak: string;
  /** Yang tersimpan sekarang ('' = kosong). */
  tautan: string;
  /** Yang SEBENARNYA diputar sekarang, dihitung server. */
  diputar: { nada: NadaLencana; teks: string };
  /** Dipakai test yang sedang aktif. */
  dipakai: boolean;
  diubah: string | null;
};

/**
 * Penyunting enam tautan YouTube (Psikotes → Video instruksi, Tahap H4).
 *
 * Setiap isian dinilai SELAGI DIKETIK dengan `periksaTautanVideo()` — pemeriksa
 * yang sama dengan route-nya — jadi tautan Drive atau tempelan yang keliru
 * sudah terlihat "belum bisa disimpan" sebelum tombolnya ditekan. Selama ada
 * satu yang ditolak, Simpan mati: route-nya juga menolak semuanya sekaligus.
 *
 * Yang dikirim hanya baris yang BERUBAH, supaya catatan perubahannya tidak
 * penuh baris "diubah" yang isinya sama.
 */
export default function VideoManager({ baris, bolehUbah }: { baris: BarisVideo[]; bolehUbah: boolean }) {
  const router = useRouter();
  const awal = Object.fromEntries(baris.map((b) => [b.kunci, b.tautan])) as Record<KunciVideo, string>;
  const [isian, setIsian] = useState<Record<KunciVideo, string>>(awal);
  const [sibuk, setSibuk] = useState(false);
  const [kabar, setKabar] = useState<{ nada: 'baik' | 'galat'; teks: string } | null>(null);

  const berubah = baris.filter((b) => isian[b.kunci].trim() !== b.tautan.trim());
  const ditolak = baris.filter((b) => {
    const h = periksaTautanVideo(isian[b.kunci]);
    return !h.kosong && h.id === null;
  });

  async function simpan() {
    setSibuk(true);
    setKabar(null);
    try {
      const res = await fetch('/api/hrd/psikotes/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tautan: Object.fromEntries(berubah.map((b) => [b.kunci, isian[b.kunci]])) }),
      });
      const data = (await res.json().catch(() => null)) as { message?: string; berubah?: string[] } | null;
      if (!res.ok) {
        setKabar({ nada: 'galat', teks: data?.message ?? PESAN_GAGAL_MENYIMPAN });
        return;
      }
      setKabar({
        nada: 'baik',
        teks: `${data?.berubah?.length ?? 0} link tersimpan. Berlaku untuk kandidat berikutnya.`,
      });
      router.refresh();
    } catch {
      setKabar({ nada: 'galat', teks: 'Tidak tersambung ke server. Coba lagi.' });
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
      {/* Pola halaman (mockup H-14, 30 November 2026): kartu & kepala kolom huruf biasa tanpa latar. */}
      <div className={`${KELAS_KARTU_HALAMAN} overflow-hidden`}>
        <div className="hidden gap-3.5 border-b border-jendela-garis-kepala px-4 py-3 md:grid md:grid-cols-[minmax(180px,240px)_minmax(0,1fr)_minmax(180px,260px)]">
          <span className={KEPALA}>Video</span>
          <span className={KEPALA}>Link YouTube</span>
          <span className={KEPALA}>Yang diputar sekarang</span>
        </div>
        {baris.map((b) => {
          const h = periksaTautanVideo(isian[b.kunci]);
          const tolak = !h.kosong && h.id === null ? h.tolak : null;
          const disunting = isian[b.kunci].trim() !== b.tautan.trim();
          return (
            <div
              key={b.kunci}
              className="grid gap-2 border-b border-zinc-100 px-4 py-3 md:grid-cols-[minmax(180px,240px)_minmax(0,1fr)_minmax(180px,260px)] md:items-center md:gap-3.5"
            >
              <div>
                <strong className="text-isi font-semibold text-tinta">{b.judul}</strong>
                <div className="text-meta text-tinta-redup">{b.tempat}</div>
                <div className="font-mono text-meta text-zinc-400" title="Nama berkas cadangan di Supabase">
                  {b.letak}
                </div>
                {!b.dipakai && <div className="text-meta text-tinta-redup">tesnya sedang mati</div>}
              </div>
              <div>
                <input
                  type="text"
                  value={isian[b.kunci]}
                  onChange={(e) => setIsian((s) => ({ ...s, [b.kunci]: e.target.value }))}
                  placeholder="https://youtu.be/…"
                  aria-label={`Link YouTube ${b.judul}`}
                  disabled={!bolehUbah || sibuk}
                  className={`${KELAS_ISIAN} w-full ${tolak ? 'border-rose-400' : ''}`}
                />
                {tolak && <div className="mt-1 text-meta text-rose-700">{tolak}</div>}
                {b.diubah && !disunting && (
                  <div className="mt-1 text-meta text-tinta-redup">diubah {b.diubah}</div>
                )}
              </div>
              <div>
                {tolak ? (
                  <Lencana nada="merah">belum bisa disimpan</Lencana>
                ) : disunting ? (
                  <Lencana nada="netral">{h.kosong ? 'akan kembali ke berkas Supabase' : 'akan memakai YouTube'}</Lencana>
                ) : (
                  <Lencana nada={b.diputar.nada}>{b.diputar.teks}</Lencana>
                )}
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap items-center gap-2 bg-zinc-50 px-4 py-3">
          <span className="mr-auto text-meta text-tinta-redup">
            {bolehUbah
              ? 'Berlaku seketika untuk kandidat berikutnya. Setiap perubahan dicatat beserta siapa dan kapan.'
              : 'Hanya admin yang bisa mengubah link video.'}
          </span>
          {kabar && (
            <span className={`text-meta ${kabar.nada === 'baik' ? 'text-brand-700' : 'text-rose-700'}`}>{kabar.teks}</span>
          )}
          {bolehUbah && (
            <>
              <Tombol disabled={sibuk || berubah.length === 0} onClick={() => setIsian(awal)}>
                Batal
              </Tombol>
              <Tombol
                varian="utama"
                disabled={sibuk || berubah.length === 0 || ditolak.length > 0}
                onClick={simpan}
              >
                {sibuk ? 'Menyimpan…' : 'Simpan link'}
              </Tombol>
            </>
          )}
        </div>
      </div>
      <aside>
        <div className={`${KELAS_KARTU_HALAMAN} px-5 py-4 text-isi text-tinta`}>
          <h3 className={KELAS_JUDUL_BAGIAN_S05}>Syarat video</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              Diunggah di <strong>channel khusus rekrutmen</strong> dengan status <strong>&quot;Tidak publik&quot;</strong>.
            </li>
            <li>
              Video CFIT direkam dari <strong>Simulasi mode rekam video</strong>, dengan soal contoh.
              Siapa pun yang memegang linknya bisa menonton.
            </li>
            <li>Link Google Drive ditolak.</li>
            <li>Kosong = diputar dari berkas Supabase kalau ada, dan itu memakan kuota pengiriman data.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}
