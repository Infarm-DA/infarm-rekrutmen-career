'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { SessionStatus } from '@prisma/client';
import type { Tahap } from '@/lib/tahap';
import { formatDateTime, sessionStatusLabel, tahapLabel } from '@/lib/labels';
import { IconCari } from './_ui/Icons';
import { Inisial, Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from './_ui/Panel';

/**
 * Daftar kandidat beserta pencarian dan saringannya.
 *
 * Penyaringan dilakukan di browser atas baris yang sudah dimuat, bukan lewat
 * permintaan baru ke server. Untuk seratus baris ini jauh lebih enak dipakai —
 * hasilnya berubah seketika saat mengetik. Konsekuensinya disebut terang-terangan
 * di bawah tabel begitu jumlah sesi melewati batas yang dimuat, supaya HRD tidak
 * mengira sudah mencari seluruh data padahal belum.
 */

export type BarisKandidat = {
  id: string;
  nama: string | null;
  email: string | null;
  posisi: string | null;
  status: SessionStatus;
  /** Tahap di corong rekrutmen — dihitung, tidak disimpan. Lihat src/lib/pipeline.ts. */
  tahap: Tahap;
  perluReview: boolean;
  skorBermasalah: boolean;
  selesai: number;
  total: number;
  kode: string[];
  terakhirAktif: string | null;
};

const SARINGAN = [
  { key: 'SEMUA', label: 'Semua', status: [] as SessionStatus[] },
  { key: 'BELUM', label: 'Belum mulai', status: ['PENDING', 'PROFILE_COMPLETED'] as SessionStatus[] },
  { key: 'JALAN', label: 'Sedang test', status: ['IN_PROGRESS'] as SessionStatus[] },
  { key: 'SELESAI', label: 'Selesai', status: ['COMPLETED'] as SessionStatus[] },
  { key: 'KEDALUWARSA', label: 'Kedaluwarsa', status: ['EXPIRED'] as SessionStatus[] },
  { key: 'BATAL', label: 'Dibatalkan', status: ['CANCELLED'] as SessionStatus[] },
] as const;

type SaringanKey = (typeof SARINGAN)[number]['key'];

/**
 * Tahap yang isinya sudah tergambar oleh lencana status sesi di sebelahnya.
 * Untuk yang ini lencana tahapnya tidak digambar — bukan disembunyikan, memang
 * tidak menambah kabar apa pun.
 */
const TAHAP_SEIRAMA_STATUS: ReadonlySet<Tahap> = new Set<Tahap>([
  'BELUM_MULAI',
  'TEST_BERJALAN',
  'TEST_SELESAI',
  'KEDALUWARSA',
  'DIBATALKAN',
]);

export default function KandidatTable({
  baris,
  totalSesi,
  batasDaftar,
}: {
  baris: BarisKandidat[];
  /** Jumlah sesi di database, bisa lebih banyak dari yang dimuat. */
  totalSesi: number;
  batasDaftar: number;
}) {
  const [cari, setCari] = useState('');
  const [saringan, setSaringan] = useState<SaringanKey>('SEMUA');

  const jumlah = useMemo(() => {
    const out: Record<string, number> = { SEMUA: baris.length };
    for (const s of SARINGAN) {
      if (s.key === 'SEMUA') continue;
      out[s.key] = baris.filter((b) => s.status.includes(b.status)).length;
    }
    return out;
  }, [baris]);

  const tampil = useMemo(() => {
    const kunci = cari.trim().toLowerCase();
    const daftarStatus = SARINGAN.find((s) => s.key === saringan)?.status ?? [];
    return baris.filter((b) => {
      if (daftarStatus.length > 0 && !daftarStatus.includes(b.status)) return false;
      if (!kunci) return true;
      return [b.nama, b.email, b.posisi].some((v) => v?.toLowerCase().includes(kunci));
    });
  }, [baris, cari, saringan]);

  const adaYangTidakDimuat = totalSesi > batasDaftar;

  return (
    <Panel className="mt-5">
      <PanelHead
        judul="Daftar kandidat"
        hitung={
          tampil.length === baris.length
            ? `${baris.length} sesi`
            : `${tampil.length} dari ${baris.length}`
        }
      >
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-0 flex w-9 items-center justify-center text-slate-400">
              <IconCari className="h-4 w-4" />
            </span>
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              type="search"
              aria-label="Cari kandidat"
              placeholder="Cari kandidat, email, posisi…"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
          </div>

          {/* Saringan dikurung dalam satu kotak supaya terbaca sebagai satu
              pilihan berganti-ganti, bukan enam tombol tindakan yang berdiri
              sendiri-sendiri. */}
          <div className="flex flex-wrap gap-0.5 rounded-xl border border-slate-200 bg-white p-1">
            {SARINGAN.map((s) => (
              <button
                key={s.key}
                onClick={() => setSaringan(s.key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs transition ${
                  saringan === s.key
                    ? 'bg-brand-600 font-semibold text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s.label}
                <span
                  className={`ml-1.5 tabular-nums ${
                    saringan === s.key ? 'text-brand-100' : 'text-slate-400'
                  }`}
                >
                  {jumlah[s.key] ?? 0}
                </span>
              </button>
            ))}
          </div>
      </PanelHead>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <TableHead>
            <tr>
              <th className={selKepala}>Kandidat</th>
              <th className={selKepala}>Posisi</th>
              <th className={selKepala}>Status sesi</th>
              <th className={selKepala}>Progres test</th>
              <th className={selKepala}>Terakhir aktif</th>
              <th className={`${selKepala} text-right`}>Aksi</th>
            </tr>
          </TableHead>
          <tbody>
            {baris.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center text-slate-500">
                  Belum ada sesi test. Tekan “Buat link kandidat” di atas untuk memulai.
                </td>
              </tr>
            )}

            {baris.length > 0 && tampil.length === 0 && (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center text-slate-500">
                  Tidak ada kandidat yang cocok.
                  {cari.trim() && adaYangTidakDimuat && (
                    <span className="mt-1 block text-xs text-slate-400">
                      Pencarian hanya mencakup {batasDaftar} sesi terbaru dari {totalSesi}.
                    </span>
                  )}
                </td>
              </tr>
            )}

            {tampil.map((b) => (
              <tr
                key={b.id}
                className="border-b border-slate-100 transition-colors last:border-0 hover:bg-brand-50/60"
              >
                <td className={selIsi}>
                  <div className="flex items-center gap-3">
                    <Inisial nama={b.nama} />
                    <div className="min-w-0">
                      <p
                        className={`truncate font-medium ${b.nama ? 'text-slate-900' : 'italic text-slate-400'}`}
                      >
                        {b.nama ?? '— belum isi data —'}
                      </p>
                      <p className="truncate text-xs text-slate-500">{b.email ?? '—'}</p>
                    </div>
                  </div>
                </td>
                <td className={`${selIsi} text-slate-600`}>{b.posisi ?? '—'}</td>
                <td className={selIsi}>
                  <div className="flex flex-wrap gap-1.5">
                    <Pil {...sessionStatusLabel[b.status]} denyut={b.status === 'IN_PROGRESS'} />
                    {b.perluReview && <Pil text="Perlu review" cls="bg-amber-100 text-amber-800" />}
                    {/* Tahap corong hanya digambar kalau ia mengatakan sesuatu
                        yang belum dikatakan status sesi. "Sedang test" dua kali
                        berdampingan bukan penekanan — ia hanya mengaburkan
                        lencana lain yang benar-benar perlu dibaca. */}
                    {!TAHAP_SEIRAMA_STATUS.has(b.tahap) && <Pil {...tahapLabel[b.tahap]} />}
                    {b.skorBermasalah && (
                      <Pil text="Skor belum jadi" cls="bg-red-100 text-status-critical" />
                    )}
                  </div>
                </td>
                <td className={selIsi}>
                  <p className="text-slate-700">
                    <span className="tabular-nums font-medium">
                      {b.selesai}/{b.total}
                    </span>{' '}
                    <span className="text-xs text-slate-400">({b.kode.join(', ') || '—'})</span>
                  </p>
                  {/* Bilah progres: panjangnya SAJA yang bermakna, warnanya tidak.
                      Jadi angka di atasnya tetap ditulis — pembaca tidak perlu
                      menaksir panjang batang untuk tahu sudah berapa. */}
                  <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-brand-600"
                      style={{ width: b.total > 0 ? `${(b.selesai / b.total) * 100}%` : '0%' }}
                    />
                  </div>
                </td>
                <td className={`${selIsi} text-slate-500`}>
                  {b.terakhirAktif ? formatDateTime(new Date(b.terakhirAktif)) : '—'}
                </td>
                <td className={`${selIsi} text-right`}>
                  <Link
                    href={`/hrd/sessions/${b.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-white hover:text-brand-700"
                  >
                    Detail
                    <span aria-hidden>›</span>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {adaYangTidakDimuat && (
        <p className="border-t border-slate-100 bg-slate-50/70 px-5 py-3 text-xs text-slate-400">
          Menampilkan {batasDaftar} sesi terbaru dari {totalSesi}. Pencarian dan saringan di atas
          hanya berlaku untuk yang sedang dimuat.
        </p>
      )}
    </Panel>
  );
}
