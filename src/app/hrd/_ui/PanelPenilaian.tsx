'use client';

import { useCallback, useEffect, useState } from 'react';
import { LABEL_REKOMENDASI, type RekomendasiInterview } from '@/lib/penilaian-interview';
import { KotakPeringatan } from './KotakPeringatan';
import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';

/**
 * Penilaian interview para penilai (Lembar Kandidat, Oktober 2026) — isi tab
 * "Penilaian interview" di jendela Tinjau hasil, dan ringkasan satu baris di
 * halaman sesi (`ringkas`).
 *
 * Bahan bacaan, BUKAN keputusan: hasil akhir tetap dicatat HRD di halaman sesi,
 * dan begitu dicatat (Lolos, Tidak lolos, Kandidat tidak hadir) penilaian
 * dikunci. Perubahan penilaian ditampilkan nilai lama → baru sampai ada HRD
 * yang menekan "Tandai sudah dilihat" (berlaku untuk semua HRD).
 */

type Penilai = {
  tautanId: string;
  nama: string;
  jabatan: string | null;
  dicabut: boolean;
  penilaian: { rekomendasi: RekomendasiInterview; catatan: string; dikirimPada: string; diubahPada: string } | null;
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
  lokasi: string | null;
  terkunci: boolean;
  adaHasilAkhir: boolean;
  penilai: Penilai[];
  perubahan: Perubahan[];
};

const jam = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(
    new Date(iso),
  );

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
      setGalat(json?.message ?? 'Penilaian gagal dibaca.');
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
  const berubahNama = new Set(data.perubahan.map((p) => p.nama));

  if (ringkas) {
    if (data.penilai.length === 0) return null;
    return (
      <p className="rounded-lg bg-zinc-50 px-3 py-2 text-isi text-zinc-700">
        Penilaian penilai: <strong>{isi} dari {data.penilai.length} mengisi</strong>
        {data.penilai.length > 0 && ' — '}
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
          Baca lengkap lewat Progress rekrutmen → Tinjau penilaian &amp; hasil.
        </span>
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-isi text-zinc-700">
        {data.interviewAt && <>Interview {jam(data.interviewAt)} WIB · </>}
        {isi} dari {data.penilai.length} penilai mengisi ·{' '}
        {data.terkunci ? 'hasil akhir sudah dicatat — penilaian dikunci' : 'belum ada hasil akhir'}
      </p>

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

      {data.penilai.length === 0 ? (
        <p className="rounded-xl border border-zinc-200 bg-white p-4 text-isi text-tinta-redup">
          Belum ada penilai. Penilai = user lowongan yang dicentang di jendela Atur jadwal; tautan Lembar Kandidat
          mereka terbit saat undangan interview dikirim.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
          <table className="w-full border-collapse text-isi">
            <thead className="bg-zinc-50">
              <tr>
                {['Penilai', 'Rekomendasi', 'Catatan', 'Dikirim'].map((k) => (
                  <th key={k} className="px-3 py-2 text-left text-label font-semibold uppercase tracking-kolom text-soil">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.penilai.map((p) => (
                <tr key={p.tautanId} className="border-t border-zinc-100 align-top">
                  <td className="px-3 py-2.5">
                    <span className="block font-semibold text-tinta">{p.nama}</span>
                    {p.jabatan && <span className="block text-meta text-tinta-redup">{p.jabatan}</span>}
                    {p.dicabut && <span className="block text-meta text-rose-700">tautan dicabut</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    {p.penilaian ? (
                      <span className="inline-flex flex-wrap gap-1">
                        <Lencana nada="netral">{LABEL_REKOMENDASI[p.penilaian.rekomendasi]}</Lencana>
                        {berubahNama.has(p.nama) && <Lencana nada="amber">berubah</Lencana>}
                      </span>
                    ) : (
                      <span className="text-tinta-redup">belum mengisi</span>
                    )}
                  </td>
                  <td className="whitespace-pre-line px-3 py-2.5 text-zinc-700">{p.penilaian?.catatan || '—'}</td>
                  <td className="px-3 py-2.5 text-meta text-tinta-redup">
                    {p.penilaian ? (
                      <>
                        {jam(p.penilaian.diubahPada)}
                        {p.penilaian.diubahPada !== p.penilaian.dikirimPada && (
                          <span className="block">(pertama {jam(p.penilaian.dikirimPada)})</span>
                        )}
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
      )}
      <p className="text-meta text-tinta-redup">
        Penilaian penilai adalah bahan bacaan. Hasil akhir dicatat HRD lewat “Catat hasil interview” di halaman sesi —
        begitu Lolos, Tidak lolos, atau Kandidat tidak hadir dicatat, penilaian dikunci.
      </p>
    </div>
  );
}
