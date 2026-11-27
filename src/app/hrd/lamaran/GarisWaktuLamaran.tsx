'use client';

/**
 * Garis waktu satu lamaran (mockup M-05, 27 November 2026) — dari `riwayat_tahap`,
 * terbaru di atas, enam kejadian lebih dulu. Kalimatnya `labelRiwayat()` yang sama
 * dengan rincian di halaman Kandidat. Penandanya "oleh HRD / oleh kandidat /
 * sistem", TIDAK nama HRD (aturan riwayat tahap); siapa yang menekan tombol
 * tercatat di "Catatan tindakan" di bawahnya.
 *
 * Digambar (dan dimuat) hanya saat lipatan "Riwayat & lainnya" dibuka.
 */

import { useEffect, useState } from 'react';
import { labelRiwayat } from '@/lib/label-riwayat';
import { tabLamaranLabel } from '@/lib/labels';
import type { TabLamaran } from '@/lib/tahap';

type Butir = {
  keadaan: string;
  asal: string | null;
  tujuan: string | null;
  pada: string;
  jadwal: string | null;
  olehHrd: boolean;
  perkiraan: boolean;
};

const AWAL = 6;
const WIB = 'Asia/Jakarta';
const waktu = (iso: string) =>
  `${new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: WIB }).format(new Date(iso))} · ${new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: WIB }).format(new Date(iso))}`;

/** Nama tab untuk lencana perpindahan; kunci lama yang sudah tidak ada (HASIL_INTERVIEW) tidak dilencanai. */
function namaTab(t: string | null): string | null {
  if (!t) return null;
  const l = (tabLamaranLabel as Record<string, { text: string } | undefined>)[t as TabLamaran];
  return l?.text ?? null;
}

export function GarisWaktuLamaran({ lamaranId }: { lamaranId: string }) {
  const [isi, setIsi] = useState<Butir[] | null>(null);
  const [galat, setGalat] = useState(false);
  const [semua, setSemua] = useState(false);

  async function muat() {
    setGalat(false);
    const r = await fetch(`/api/hrd/lamaran/${lamaranId}/riwayat`).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { riwayat?: Butir[] }) : {};
    if (!r?.ok || !j.riwayat) {
      setGalat(true);
      return;
    }
    setIsi(j.riwayat);
  }

  useEffect(() => {
    void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lamaranId]);

  if (galat) {
    return (
      <p className="m-0 text-meta text-rose-700">
        Riwayat gagal dimuat.{' '}
        <button type="button" onClick={() => void muat()} className="underline">
          Coba lagi
        </button>
      </p>
    );
  }
  if (!isi) return <p className="m-0 text-meta text-jendela-abu">Memuat riwayat…</p>;
  if (isi.length === 0) {
    return <p className="m-0 text-meta text-jendela-abu">Belum ada riwayat tercatat (lamaran sebelum 23 Oktober 2026).</p>;
  }

  const tampil = semua ? isi : isi.slice(0, AWAL);
  return (
    <div className="text-isi">
      <ol className="m-0 list-none p-0">
        {tampil.map((b, i) => {
          // Lencana tahap hanya kalau kejadiannya MEMINDAHKAN kandidat.
          const pindah = b.tujuan && b.tujuan !== b.asal ? namaTab(b.tujuan) : null;
          return (
            <li key={`${b.pada}-${i}`} className="relative pb-3 pl-6 last:pb-0">
              {i < tampil.length - 1 && <span className="absolute left-[6px] top-4 h-full w-px bg-jendela-garis-isian" aria-hidden />}
              <span
                className={`absolute left-0 top-1 h-3.5 w-3.5 rounded-full border-2 ${i === 0 ? 'border-jendela-hijau bg-jendela-hijau' : 'border-jendela-radio bg-white'}`}
                aria-hidden
              />
              <p className="m-0 text-meta text-jendela-abu">{waktu(b.pada)}</p>
              <p className="m-0 text-jendela-teks">
                {labelRiwayat(b)}
                {b.jadwal && (b.keadaan === 'dijadwalkan' || b.keadaan.startsWith('bergabung')) && (
                  <span className="text-jendela-abu"> — {waktu(b.jadwal)}</span>
                )}
                {pindah && (
                  <span className="ml-1.5 inline-block rounded-full bg-jendela-hijau-muda px-2 py-0.5 align-middle text-label font-medium text-jendela-hijau">
                    {pindah}
                  </span>
                )}
              </p>
              <p className="m-0 text-meta text-jendela-abu">
                {b.olehHrd ? 'oleh HRD' : 'oleh kandidat / sistem'}
                {b.perkiraan && ' · jam dari data lama'}
              </p>
            </li>
          );
        })}
      </ol>
      {isi.length > AWAL && (
        <button type="button" onClick={() => setSemua((v) => !v)} className="mt-2 text-isi text-jendela-hijau underline hover:text-jendela-hijau-sentuh">
          {semua ? 'Ringkas' : `Tampilkan ${isi.length - AWAL} kejadian sebelumnya`}
        </button>
      )}
    </div>
  );
}
