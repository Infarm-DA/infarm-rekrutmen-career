'use client';

import { useCallback, useEffect, useState } from 'react';
import { PESAN_GAGAL_MEMUAT } from '@/lib/galat-klien';
import {
  LABEL_REKOMENDASI,
  NADA_REKOMENDASI,
  ringkasRekomendasi,
  type RekomendasiInterview,
} from '@/lib/penilaian-interview';
import { KotakPeringatan } from './KotakPeringatan';
import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';

/**
 * Penilaian interview para penilai (Lembar Kandidat, Oktober 2026) — isi tab
 * "Penilaian interview" di jendela Tinjau hasil, dan ringkasan satu baris di
 * halaman sesi (`ringkas`).
 *
 * Tata letak 9j Tahap 7 (mockup papan 4): baris jadwal (tanggal · Online/Offline
 * + lokasi · "N dari M penilai mengisi" · formulir data diri), empat kartu
 * jumlah per rekomendasi, lalu tabel penilai (rekomendasi, catatan, waktu,
 * "diubah N×"). Keputusannya diambil di kaki jendela Tinjau hasil, bukan di sini.
 *
 * Bahan bacaan, BUKAN keputusan. Penilaian dikunci begitu kandidat diputuskan
 * (Offering, Tidak lolos, Cadangan, Mengundurkan diri — jawaban benturan 6).
 * Perubahan penilaian ditampilkan nilai lama → baru sampai ada HRD yang menekan
 * "Tandai sudah dilihat" (berlaku untuk semua HRD).
 */

type Penilai = {
  tautanId: string;
  nama: string;
  jabatan: string | null;
  dicabut: boolean;
  penilaian: {
    rekomendasi: RekomendasiInterview;
    catatan: string;
    dikirimPada: string;
    diubahPada: string;
    diubah: number;
  } | null;
};
type Perubahan = {
  id: string;
  nama: string;
  rekomendasiLama: RekomendasiInterview;
  rekomendasiBaru: RekomendasiInterview;
  catatanLama: string;
  catatanBaru: string;
  pada: string;
};
type Data = {
  interviewAt: string | null;
  menit: number | null;
  lokasi: string | null;
  jenis: string | null;
  formulir: 'DIISI' | 'BELUM' | null;
  tidakHadirOleh: string | null;
  terkunci: boolean;
  sebabTerkunci: string | null;
  adaHasilAkhir: boolean;
  penilai: Penilai[];
  perubahan: Perubahan[];
};

const jam = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(
    new Date(iso),
  );

/** "Selasa, 3 Nov 2026 · 13.28 WIB" — selalu WIB, 24 jam. */
function jadwalTeks(iso: string): string {
  const d = new Date(iso);
  const tgl = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
  const j = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' })
    .format(d)
    .replace(':', '.');
  return `${tgl} · ${j} WIB`;
}

/** Warna angka kartu ringkasan — sama dengan nada lencana rekomendasinya. */
const WARNA_ANGKA: Record<RekomendasiInterview, string> = {
  PASSED: 'text-brand-700',
  NEXT_ROUND: 'text-amber-700',
  FAILED: 'text-rose-700',
  NO_SHOW: 'text-zinc-700',
};

const KOLOM = 'px-3.5 py-3 text-left text-label font-semibold uppercase tracking-kolom text-soil-700';

export default function PanelPenilaian({
  sesiId,
  ringkas = false,
  onDilihat,
}: {
  sesiId: string;
  /** Satu baris ringkasan (halaman sesi). */
  ringkas?: boolean;
  /** Dipanggil sesudah "Tandai sudah dilihat" — pemanggil menyegarkan daftar. */
  onDilihat?: () => void;
}) {
  const [data, setData] = useState<Data | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    const res = await fetch(`/api/hrd/sessions/${sesiId}/penilaian`).catch(() => null);
    const json = (await res?.json().catch(() => null)) as (Data & { message?: string }) | null;
    if (!res?.ok || !json) {
      setGalat(json?.message ?? PESAN_GAGAL_MEMUAT);
      return;
    }
    setData(json);
  }, [sesiId]);

  useEffect(() => {
    void muat();
  }, [muat]);

  async function tandaiDilihat() {
    setSibuk(true);
    await fetch(`/api/hrd/sessions/${sesiId}/penilaian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TANDAI_DILIHAT' }),
    }).catch(() => null);
    setSibuk(false);
    await muat();
    onDilihat?.();
  }

  if (galat) return <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{galat}</p>;
  if (!data) return <p className="text-meta text-tinta-redup">Memuat penilaian…</p>;

  const isi = data.penilai.filter((p) => p.penilaian).length;
  const total = data.penilai.length;
  const berubahNama = new Set(data.perubahan.map((p) => p.nama));

  if (ringkas) {
    if (total === 0) return null;
    return (
      <p className="rounded-lg bg-zinc-50 px-3 py-2 text-isi text-zinc-700">
        Penilaian penilai: <strong>{isi} dari {total} mengisi</strong>
        {' — '}
        {data.penilai
          .map((p) => `${p.nama}: ${p.penilaian ? LABEL_REKOMENDASI[p.penilaian.rekomendasi] : 'belum'}`)
          .join(' · ')}
        {data.perubahan.length > 0 && (
          <>
            {' '}
            <Lencana nada="amber" titik>
              penilaian berubah
            </Lencana>
          </>
        )}
        <span className="block text-meta text-tinta-redup">
          Baca lengkap lewat Progress rekrutmen → Tinjau hasil.
        </span>
      </p>
    );
  }

  const jumlah = ringkasRekomendasi(data.penilai);
  // Jenis yang tidak tercatat tidak ditebak (jawaban benturan 4): lokasinya saja.
  const tempat = [data.jenis === 'ONLINE' ? 'Online' : data.jenis === 'OFFLINE' ? 'Tatap muka' : null, data.lokasi]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-4">
      {/* ── Baris jadwal ── */}
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-1 text-dasar font-semibold text-tinta">
          {data.interviewAt ? `Interview ${jadwalTeks(data.interviewAt)}` : 'Interview belum dijadwalkan'}
        </p>
        {tempat && <Lencana nada="netral">{tempat}</Lencana>}
        {total > 0 && (
          <Lencana nada={isi === total ? 'hijau' : 'amber'}>
            {isi} dari {total} penilai mengisi
          </Lencana>
        )}
        {data.formulir && (
          <Lencana nada={data.formulir === 'DIISI' ? 'hijau' : 'amber'}>
            {data.formulir === 'DIISI' ? 'formulir data diri (interview) diisi' : 'formulir data diri (interview) belum diisi'}
          </Lencana>
        )}
        {data.tidakHadirOleh && <Lencana nada="bata">Tidak hadir · ditandai {data.tidakHadirOleh}</Lencana>}
      </div>

      {data.sebabTerkunci && (
        <p className="rounded-lg bg-zinc-100 px-3 py-2 text-meta text-zinc-700">{data.sebabTerkunci} Penilai tidak bisa mengubah komentarnya lagi.</p>
      )}

      {data.perubahan.length > 0 && (
        <KotakPeringatan>
          <div className="flex-1">
            <p className="font-semibold">Penilaian berubah sejak terakhir dilihat</p>
            <ul className="mt-2 space-y-2 text-isi text-tinta">
              {data.perubahan.map((p) => (
                <li key={p.id}>
                  <strong>{p.nama}</strong> · {jam(p.pada)} WIB
                  {p.rekomendasiLama !== p.rekomendasiBaru && (
                    <span className="block">
                      Rekomendasi: <s className="text-tinta-redup">{LABEL_REKOMENDASI[p.rekomendasiLama]}</s> →{' '}
                      <strong>{LABEL_REKOMENDASI[p.rekomendasiBaru]}</strong>
                    </span>
                  )}
                  {p.catatanLama.trim() !== p.catatanBaru.trim() && (
                    <span className="block whitespace-pre-line">
                      Catatan: <s className="text-tinta-redup">{p.catatanLama || '—'}</s> → {p.catatanBaru || '—'}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3 text-right">
              <button type="button" onClick={() => void tandaiDilihat()} disabled={sibuk} className={kelasTombol('sekunder', 'kecil')}>
                {sibuk ? 'Menandai…' : 'Tandai sudah dilihat'}
              </button>
            </div>
          </div>
        </KotakPeringatan>
      )}

      {total === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-white p-4 text-isi text-tinta-redup">
          Belum ada penilai. Penilai adalah user yang dicentang di Atur jadwal, dan mendapat link saat jadwal
          interview disimpan.
        </p>
      ) : (
        <>
          {/* ── Empat kartu jumlah per rekomendasi ── */}
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {(['PASSED', 'NEXT_ROUND', 'FAILED', 'NO_SHOW'] as const).map((k) => (
              <div key={k} className="rounded-xl border border-zinc-200 bg-white px-3.5 py-3">
                <p className="text-meta text-zinc-600">{LABEL_REKOMENDASI[k]}</p>
                <p className={`mt-0.5 text-[20px] font-bold leading-tight tabular-nums ${WARNA_ANGKA[k]}`}>{jumlah[k]}</p>
              </div>
            ))}
          </div>

          {/* ── Tabel penilai ── */}
          <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <table className="w-full border-collapse text-isi">
              <thead>
                <tr className="border-b border-zinc-200">
                  <th className={`${KOLOM} w-[24%]`}>Penilai</th>
                  <th className={`${KOLOM} w-[16%]`}>Rekomendasi</th>
                  <th className={KOLOM}>Catatan</th>
                  <th className={`${KOLOM} w-[15%]`}>Dikirim</th>
                </tr>
              </thead>
              <tbody>
                {data.penilai.map((p) => (
                  <tr key={p.tautanId} className="border-t border-zinc-100 align-top">
                    <td className="px-3.5 py-3">
                      <span className="block font-semibold text-tinta">{p.nama}</span>
                      {p.jabatan && <span className="block text-meta text-tinta-redup">{p.jabatan}</span>}
                      {p.dicabut && <span className="block text-meta text-rose-700">link dicabut</span>}
                    </td>
                    <td className="px-3.5 py-3">
                      {p.penilaian ? (
                        <span className="inline-flex flex-wrap gap-1">
                          <Lencana nada={NADA_REKOMENDASI[p.penilaian.rekomendasi]}>
                            {LABEL_REKOMENDASI[p.penilaian.rekomendasi]}
                          </Lencana>
                          {berubahNama.has(p.nama) && <Lencana nada="amber">berubah</Lencana>}
                        </span>
                      ) : (
                        <span className="text-tinta-redup">Belum mengisi</span>
                      )}
                    </td>
                    <td className="whitespace-pre-line px-3.5 py-3 text-tinta">{p.penilaian?.catatan || '—'}</td>
                    <td className="px-3.5 py-3 text-meta text-tinta-redup">
                      {p.penilaian ? (
                        <>
                          {jam(p.penilaian.diubahPada)}
                          {p.penilaian.diubah > 0 && <span className="block">diubah {p.penilaian.diubah}×</span>}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="text-meta text-tinta-redup">
        Rekomendasi penilai adalah bahan bacaan. Anda boleh memutuskan sebelum semua penilai mengisi. Begitu diputuskan,
        penilai tidak bisa mengubah komentarnya lagi.
      </p>
    </div>
  );
}
