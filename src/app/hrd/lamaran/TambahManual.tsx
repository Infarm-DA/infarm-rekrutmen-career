'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Modal from '../_ui/Modal';

/**
 * Mencatat lamaran satu per satu.
 *
 * Ini jalur utama untuk lamaran yang tidak bisa ditarik mesin: Glints tanpa
 * paket yang punya ekspor CSV, lamaran lewat WhatsApp, atau titipan langsung.
 *
 * Hanya email yang wajib, karena hanya itu yang benar-benar dibutuhkan untuk
 * mengirim link test. Sisanya boleh menyusul — memaksa HRD melengkapi semuanya
 * justru membuat lamaran tidak jadi dicatat.
 */

type Isian = {
  source: 'GLINTS' | 'MANUAL';
  applicantName: string;
  applicantEmail: string;
  phone: string;
  positionApplied: string;
  receivedAt: string;
  sourceUrl: string;
  note: string;
};

type Duplikat = {
  id: string;
  positionApplied: string | null;
  receivedAt: string;
  status: string;
};

const KOSONG: Isian = {
  source: 'GLINTS',
  applicantName: '',
  applicantEmail: '',
  phone: '',
  positionApplied: '',
  receivedAt: '',
  sourceUrl: '',
  note: '',
};

export default function TambahManual() {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [isi, setIsi] = useState<Isian>(KOSONG);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplikat, setDuplikat] = useState<{ pesan: string; daftar: Duplikat[] } | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  function ubah(key: keyof Isian, nilai: string) {
    setIsi((prev) => ({ ...prev, [key]: nilai }));
    setDuplikat(null);
  }

  async function simpan(paksa: boolean) {
    setBusy(true);
    setError(null);

    const res = await fetch('/api/hrd/lamaran/manual', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...isi, paksa }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (res.status === 409) {
      setDuplikat({ pesan: json.message ?? 'Sudah pernah tercatat.', daftar: json.duplikat ?? [] });
      return;
    }
    if (!res.ok) {
      setError(json.message ?? 'Gagal menyimpan.');
      return;
    }

    setSukses(`${isi.applicantName || isi.applicantEmail} tercatat.`);
    // Sumber dipertahankan supaya HRD bisa mencatat beberapa pelamar berturut-turut
    // dari sumber yang sama tanpa memilih ulang setiap kali.
    setIsi({ ...KOSONG, source: isi.source });
    setDuplikat(null);
    router.refresh();
  }

  if (!buka) {
    return (
      <button
        onClick={() => setBuka(true)}
        className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
      >
        + Catat lamaran
      </button>
    );
  }

  return (
    <Modal tutup={() => setBuka(false)} label="Catat lamaran">
    <div className="w-full rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Catat lamaran</h2>
          <p className="mt-1 text-sm text-slate-500">
            Untuk pelamar yang datanya tidak bisa ditarik otomatis. Hanya email yang wajib diisi —
            sisanya boleh menyusul.
          </p>
        </div>
        <button
          onClick={() => {
            setBuka(false);
            setIsi(KOSONG);
            setError(null);
            setDuplikat(null);
            setSukses(null);
          }}
          className="shrink-0 text-sm text-slate-500 underline"
        >
          Tutup
        </button>
      </div>

      {sukses && (
        <p className="mb-3 rounded border border-brand-500 bg-brand-50 p-3 text-sm text-brand-700">
          {sukses} Silakan isi pelamar berikutnya, atau tutup formulir ini.
        </p>
      )}
      {error && <p className="mb-3 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Bidang label="Nama pelamar">
          <input
            value={isi.applicantName}
            onChange={(e) => ubah('applicantName', e.target.value)}
            placeholder="Budi Santoso"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="Email" wajib petunjuk="link test dikirim ke alamat ini">
          <input
            type="email"
            value={isi.applicantEmail}
            onChange={(e) => ubah('applicantEmail', e.target.value)}
            placeholder="budi@gmail.com"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="No. HP">
          <input
            value={isi.phone}
            onChange={(e) => ubah('phone', e.target.value)}
            placeholder="0812…"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="Posisi dilamar">
          <input
            value={isi.positionApplied}
            onChange={(e) => ubah('positionApplied', e.target.value)}
            placeholder="Staf Administrasi"
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <Bidang label="Sumber lamaran">
          <select
            value={isi.source}
            onChange={(e) => ubah('source', e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="GLINTS">Glints</option>
            <option value="MANUAL">Lainnya (WhatsApp, titipan, dsb.)</option>
          </select>
        </Bidang>

        <Bidang label="Tanggal melamar" petunjuk="kosongkan kalau tidak tahu — dipakai hari ini">
          <input
            type="date"
            value={isi.receivedAt}
            onChange={(e) => ubah('receivedAt', e.target.value)}
            className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
          />
        </Bidang>

        <div className="sm:col-span-2">
          <Bidang label="Link CV atau profil" petunjuk="mis. tautan Google Drive, atau profil di Glints">
            <input
              value={isi.sourceUrl}
              onChange={(e) => ubah('sourceUrl', e.target.value)}
              placeholder="https://…"
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </Bidang>
        </div>

        <div className="sm:col-span-2">
          <Bidang label="Catatan">
            <textarea
              value={isi.note}
              onChange={(e) => ubah('note', e.target.value)}
              rows={2}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
          </Bidang>
        </div>
      </div>

      {duplikat && (
        <div className="mt-4 rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">{duplikat.pesan}</p>
          <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs">
            {duplikat.daftar.map((d) => (
              <li key={d.id}>
                {d.positionApplied ?? 'posisi tidak dicatat'} ·{' '}
                {new Date(d.receivedAt).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
              </li>
            ))}
          </ul>
          <p className="mt-2">
            Kalau ini lamaran baru untuk posisi lain, silakan lanjut. Kalau tidak, tutup formulir
            ini dan cari lamarannya di daftar di bawah.
          </p>
          <button
            onClick={() => simpan(true)}
            disabled={busy}
            className="mt-3 rounded border border-amber-500 bg-white px-4 py-1.5 text-sm font-medium text-amber-900 disabled:opacity-50"
          >
            Tetap simpan sebagai lamaran baru
          </button>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={() => simpan(false)}
          disabled={busy || isi.applicantEmail.trim() === ''}
          className="rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Menyimpan…' : 'Simpan'}
        </button>
        <button
          onClick={() => {
            setIsi({ ...KOSONG, source: isi.source });
            setError(null);
            setDuplikat(null);
          }}
          className="rounded border border-slate-300 px-4 py-2 text-sm"
        >
          Kosongkan
        </button>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Berkas CV tidak diunggah ke sini. Simpan CV-nya di tempat biasa, lalu tempelkan tautannya di
        kolom “Link CV atau profil”.
      </p>
    </div>
    </Modal>
  );
}

function Bidang({
  label,
  wajib,
  petunjuk,
  children,
}: {
  label: string;
  wajib?: boolean;
  petunjuk?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {wajib && <span className="text-status-critical"> *</span>}
      </label>
      {children}
      {petunjuk && <p className="mt-1 text-xs text-slate-500">{petunjuk}</p>}
    </div>
  );
}
