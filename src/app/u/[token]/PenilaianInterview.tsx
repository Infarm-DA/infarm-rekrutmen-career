'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { IconGembok } from '@/app/hrd/_ui/Icons';
import {
  LABEL_REKOMENDASI,
  PILIHAN_REKOMENDASI,
  periksaPenilaian,
  type RekomendasiInterview,
} from '@/lib/penilaian-interview';

/**
 * Tab "Penilaian interview" di Lembar Kandidat (/u) — Oktober 2026.
 *
 * Isiannya = isian hasil wawancara HRD (4 pilihan + catatan, keputusan T1).
 * Tiga keadaan: belum mengisi · sudah mengisi (masih bisa diubah) · dikunci
 * (HRD sudah mencatat hasil akhir). Penilai lain baru terbaca sesudah penilai
 * ini mengirim — dan yang sampai ke sini sudah disaring server.
 *
 * Kotak keterangan abu, bukan amber: /u sengaja tanpa kotak kuning
 * (4 September 2026), dan ini keterangan, bukan peringatan.
 */

type Milik = { rekomendasi: RekomendasiInterview; catatan: string; dikirimPada: string; diubahPada: string } | null;
type Lain = {
  tautanId: string;
  nama: string;
  jabatan: string | null;
  penilaian: { rekomendasi: RekomendasiInterview; catatan: string } | null;
};

const jam = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(
    new Date(iso),
  );

export default function PenilaianInterview({
  token,
  milik,
  lain,
  terkunci,
}: {
  token: string;
  milik: Milik;
  /** Kosong selama penilai ini belum mengirim — disaring server. */
  lain: Lain[];
  terkunci: boolean;
}) {
  const router = useRouter();
  const [ubah, setUbah] = useState(milik === null);
  const [rekomendasi, setRekomendasi] = useState<RekomendasiInterview | ''>(milik?.rekomendasi ?? '');
  const [catatan, setCatatan] = useState(milik?.catatan ?? '');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const masalah = periksaPenilaian({ rekomendasi, catatan });

  async function kirim() {
    setSibuk(true);
    setGalat(null);
    const res = await fetch(`/api/u/${token}/penilaian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rekomendasi, catatan }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { message?: string } | undefined;
    setSibuk(false);
    if (!res?.ok) {
      setGalat(json?.message ?? 'Penilaian gagal dikirim. Coba lagi sebentar lagi.');
      return;
    }
    setUbah(false);
    router.refresh();
  }

  return (
    <section className="rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 className="text-dasar font-semibold text-tinta">Penilaian interview Anda</h2>
        {terkunci ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-600">
            <IconGembok className="h-3 w-3" /> dikunci
          </span>
        ) : (
          milik && (
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-label font-semibold text-brand-800">
              terkirim {jam(milik.diubahPada)}
            </span>
          )
        )}
        {milik && !ubah && !terkunci && (
          <button
            type="button"
            onClick={() => setUbah(true)}
            className="ml-auto rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-isi text-tinta hover:bg-zinc-50 print:hidden"
          >
            Ubah penilaian
          </button>
        )}
      </div>

      {terkunci && (
        <p className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
          Penilaian ditutup — tim rekrutmen sudah menetapkan hasil akhir interview. Penilaian di bawah tetap bisa
          dibaca sampai tautan ini berhenti berlaku.
        </p>
      )}

      {ubah && !terkunci ? (
        <div className="mt-2 print:hidden">
          <p className="text-meta text-tinta-redup">
            Isi sesudah interview. Penilaian Anda dibaca tim rekrutmen sebelum hasil akhir ditetapkan, dan bisa diubah
            sampai saat itu. Penilaian penilai lain baru terlihat setelah Anda mengirim penilaian.
          </p>
          <p className="mb-2 mt-4 text-label font-semibold uppercase tracking-label text-soil">
            Rekomendasi <span className="text-rose-600">*</span>
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PILIHAN_REKOMENDASI.map((p) => (
              <label
                key={p.key}
                className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 ${
                  rekomendasi === p.key ? 'border-brand-600 bg-brand-25' : 'border-zinc-200'
                }`}
              >
                <input
                  type="radio"
                  name="rekomendasi"
                  checked={rekomendasi === p.key}
                  onChange={() => setRekomendasi(p.key)}
                  className="mt-0.5 h-4 w-4 accent-brand-600"
                />
                <span>
                  <span className="block text-dasar font-semibold text-tinta">{p.label}</span>
                  <span className="block text-meta text-tinta-redup">{p.keterangan}</span>
                </span>
              </label>
            ))}
          </div>
          <label className="mt-4 block">
            <span className="text-label font-semibold uppercase tracking-label text-soil">
              Catatan penilaian{rekomendasi === 'FAILED' && <span className="text-rose-600"> *</span>}
            </span>
            <textarea
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              rows={4}
              placeholder="Apa yang menonjol, apa yang jadi pertimbangan."
              className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-dasar outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
            <span className="mt-1 block text-meta text-tinta-redup">Catatan ini tidak pernah dikirim ke kandidat.</span>
          </label>
          {galat && <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{galat}</p>}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {milik && (
              <button
                type="button"
                onClick={() => {
                  setUbah(false);
                  setRekomendasi(milik.rekomendasi);
                  setCatatan(milik.catatan);
                }}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-dasar text-tinta hover:bg-zinc-50"
              >
                Batal
              </button>
            )}
            <button
              type="button"
              onClick={() => void kirim()}
              disabled={sibuk || masalah.length > 0}
              title={masalah.join(' ')}
              className="rounded-lg bg-brand-600 px-4 py-2 text-dasar font-medium text-white hover:bg-brand-700 disabled:opacity-45"
            >
              {sibuk ? 'Mengirim…' : milik ? 'Simpan perubahan' : 'Kirim penilaian'}
            </button>
          </div>
        </div>
      ) : (
        milik && (
          <>
            <dl className="mt-4 grid grid-cols-[140px_1fr] gap-x-3 gap-y-1.5 text-dasar">
              <dt className="text-meta text-tinta-redup">Rekomendasi</dt>
              <dd className="font-semibold text-tinta">{LABEL_REKOMENDASI[milik.rekomendasi]}</dd>
              <dt className="text-meta text-tinta-redup">Catatan</dt>
              <dd className="whitespace-pre-line text-tinta">{milik.catatan || '—'}</dd>
            </dl>
            {!terkunci && (
              <p className="mt-3 text-meta text-tinta-redup">
                Bisa diubah sampai tim rekrutmen menetapkan hasil akhir. Perubahan terlihat oleh tim rekrutmen beserta
                nilai sebelumnya.
              </p>
            )}
          </>
        )
      )}

      {milik && lain.length > 0 && (
        <div className="mt-5 border-t border-zinc-100 pt-4">
          <p className="mb-2 text-label font-semibold uppercase tracking-label text-soil">
            Penilai lain · {lain.filter((l) => l.penilaian).length} dari {lain.length} sudah mengisi
          </p>
          <ul>
            {lain.map((l) => (
              <li key={l.tautanId} className="flex flex-wrap items-start gap-3 border-b border-zinc-50 py-2 last:border-0">
                <span className="w-44 shrink-0">
                  <span className="block text-dasar font-semibold text-tinta">{l.nama}</span>
                  {l.jabatan && <span className="block text-meta text-tinta-redup">{l.jabatan}</span>}
                </span>
                {l.penilaian ? (
                  <>
                    <span className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-label font-semibold text-zinc-600">
                      {LABEL_REKOMENDASI[l.penilaian.rekomendasi]}
                    </span>
                    <span className="min-w-0 flex-1 whitespace-pre-line text-isi text-zinc-700">
                      {l.penilaian.catatan || '—'}
                    </span>
                  </>
                ) : (
                  <span className="text-meta text-tinta-redup">{terkunci ? 'tidak mengisi' : 'belum mengisi'}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
