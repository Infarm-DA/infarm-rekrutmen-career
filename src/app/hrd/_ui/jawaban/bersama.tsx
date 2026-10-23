'use client';

import { useEffect, useState } from 'react';
import type { StatusHitungUlang } from '@/lib/hitung-ulang-banding';
import { kalimatHitungUlang } from '@/lib/hitung-ulang-banding';
import type { DataJawaban } from '@/lib/jawaban-audit';
import { IconCentang, IconPeringatan } from '../Icons';

/**
 * Potongan bersama tampilan Jawaban (M4, 23 Oktober 2026).
 *
 * Datanya dari SATU route, `GET /api/hrd/hasil/[resultId]/jawaban` — HRD login
 * saja. Baris status dibaca saat tab tes dibuka (`?isi=status`); isi soalnya
 * baru dimuat saat saklar "Jawaban" ditekan.
 */

type Muat<T> = { keadaan: 'memuat' } | { keadaan: 'galat'; pesan: string } | { keadaan: 'siap'; data: T };

function useMuat<T>(url: string | null): Muat<T> {
  const [m, setM] = useState<Muat<T>>({ keadaan: 'memuat' });
  useEffect(() => {
    if (!url) return;
    let batal = false;
    setM({ keadaan: 'memuat' });
    fetch(url)
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (batal) return;
        if (!r.ok || !j) setM({ keadaan: 'galat', pesan: j?.message ?? 'Datanya tidak bisa dibaca.' });
        else setM({ keadaan: 'siap', data: j as T });
      })
      .catch(() => !batal && setM({ keadaan: 'galat', pesan: 'Sambungan gagal. Tutup lalu buka lagi.' }));
    return () => {
      batal = true;
    };
  }, [url]);
  return m;
}

export function useStatusHitungUlang(resultId: string | null) {
  return useMuat<{ hitungUlang: StatusHitungUlang }>(resultId ? `/api/hrd/hasil/${resultId}/jawaban?isi=status` : null);
}

export function useDataJawaban(resultId: string) {
  return useMuat<DataJawaban>(`/api/hrd/hasil/${resultId}/jawaban`);
}

/**
 * Baris status hitung ulang. Hijau tua + centang hanya untuk COCOK — itu fakta
 * pemeriksaan, bukan penilaian kandidat; merah untuk TIDAK COCOK (galat data);
 * abu untuk tidak bisa dihitung. Selalu dengan kalimat, bukan warna saja.
 */
export function BarisHitungUlang({
  status,
  satuan = 'jawaban',
  ringkas = false,
}: {
  status: Muat<{ hitungUlang: StatusHitungUlang }>;
  satuan?: 'jawaban' | 'soal tersimpan';
  /**
   * Bentuk SINGKAT untuk bilah satu baris di Tinjau hasil (M3c, 23 Oktober
   * 2026): "Dihitung ulang: cocok", kalimat lengkapnya di tooltip. TIDAK COCOK
   * tetap merah dan bertulisan — yang disingkat cuma rinciannya.
   */
  ringkas?: boolean;
}) {
  if (ringkas) {
    if (status.keadaan === 'memuat') return <span className="text-meta text-tinta-redup">Menghitung ulang…</span>;
    if (status.keadaan === 'galat')
      return (
        <span className="text-meta text-tinta-redup" title={status.pesan}>
          Hitung ulang tidak terbaca
        </span>
      );
    const s = status.data.hitungUlang;
    const lengkap = kalimatHitungUlang(s, satuan);
    if (s.status === 'COCOK')
      return (
        <span className="inline-flex items-center gap-1.5 text-meta font-medium text-brand-800" title={lengkap}>
          <IconCentang className="h-4 w-4" />
          Dihitung ulang: cocok
        </span>
      );
    if (s.status === 'TIDAK_COCOK')
      return (
        <span
          className="inline-flex items-center gap-1.5 text-meta font-semibold text-rose-700"
          title={[lengkap, ...s.selisih].join('\n')}
        >
          <IconPeringatan className="h-4 w-4 shrink-0" />
          Dihitung ulang: TIDAK COCOK
        </span>
      );
    return (
      <span className="text-meta text-tinta-redup" title={lengkap}>
        Tidak bisa dihitung ulang
      </span>
    );
  }
  if (status.keadaan === 'memuat') return <span className="text-meta text-tinta-redup">Menghitung ulang dari jawaban tersimpan…</span>;
  if (status.keadaan === 'galat') return <span className="text-meta text-tinta-redup">Hitung ulang tidak terbaca: {status.pesan}</span>;
  const s = status.data.hitungUlang;
  if (s.status === 'COCOK')
    return (
      <span className="inline-flex items-center gap-1.5 text-meta font-medium text-brand-800">
        <IconCentang className="h-4 w-4" />
        {kalimatHitungUlang(s, satuan)}
      </span>
    );
  if (s.status === 'TIDAK_COCOK')
    return (
      <span className="inline-flex items-start gap-1.5 text-meta font-semibold text-rose-700" title={s.selisih.join('\n')}>
        <IconPeringatan className="mt-px h-4 w-4 shrink-0" />
        <span>
          {kalimatHitungUlang(s, satuan)}
          <span className="block font-normal">{s.selisih.join(' · ')}</span>
        </span>
      </span>
    );
  return <span className="text-meta text-tinta-redup">{kalimatHitungUlang(s, satuan)}</span>;
}

/** Jeda dari browser: "3,4 dtk". */
export function tulisJeda(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  if (ms >= 60_000) return `${Math.floor(ms / 60_000)} mnt ${Math.round((ms % 60_000) / 1000)} dtk`;
  return `${(ms / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} dtk`;
}

export function tulisDetik(detik: number | null): string {
  if (detik === null) return '—';
  const m = Math.floor(detik / 60);
  const d = detik % 60;
  return m === 0 ? `${d} detik` : d === 0 ? `${m} menit` : `${m} menit ${d} detik`;
}

export const jamWib = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso));

/** Judul kecil bagian, sama dengan kartu hasil. */
export const JUDUL_KECIL = 'text-label font-semibold uppercase tracking-label text-soil';

export const KELAS_KARTU_JAWABAN = 'rounded-xl border border-zinc-100 bg-white shadow-kartu';
