'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { sebutanTesHrd } from '@/lib/nama-tes';

export type TestOption = { code: string; name: string; durationSeconds: number };

/**
 * Pembuat link undangan kandidat.
 *
 * Link hanya ditampilkan SEKALI di sini: yang tersimpan di database cuma
 * sidik jarinya, bukan tanda tangannya. Karena itu panelnya sengaja tidak
 * menutup sendiri setelah berhasil, dan ada peringatan untuk menyalin dulu.
 */
export default function CreateLinkPanel({
  tests,
  posisiTersedia,
}: {
  tests: TestOption[];
  /** Nama lowongan yang sudah ada, untuk usulan ketikan. */
  posisiTersedia: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(tests.map((t) => t.code).slice(0, 1));
  const [email, setEmail] = useState('');
  const [posisi, setPosisi] = useState('');
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ link: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  function toggle(code: string) {
    setSelected((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await fetch('/api/hrd/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        testCodes: selected,
        invitedEmail: email.trim() || undefined,
        validForDays: days,
        posisi: posisi.trim() || undefined,
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.message ?? 'Gagal membuat link.');
      setBusy(false);
      return;
    }

    const body = (await res.json()) as { link: string; expiresAt: string };
    setResult(body);
    setCopied(false);
    setBusy(false);
    setEmail('');
    router.refresh();
  }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.link);
      setCopied(true);
    } catch {
      setError('Browser menolak menyalin otomatis — silakan blok teksnya lalu salin manual.');
    }
  }

  /**
   * Link dibangun server dari APP_BASE_URL. Kalau env itu salah di produksi,
   * link yang dikirim ke kandidat menunjuk alamat yang tidak bisa dibuka —
   * dan baru ketahuan setelah kandidat komplain. Dibandingkan di sini selagi
   * masih di layar HRD.
   */
  const hostMismatch = (() => {
    if (!result || typeof window === 'undefined') return null;
    try {
      const linkHost = new URL(result.link).host;
      return linkHost === window.location.host ? null : linkHost;
    } catch {
      return null;
    }
  })();

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
      >
        Buat link kandidat
      </button>
    );
  }

  return (
    <div className="w-full rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Buat link kandidat</h2>
          <p className="text-sm text-slate-500">
            Kandidat cukup membuka link ini — tidak perlu akun atau password.
          </p>
        </div>
        <button
          onClick={() => {
            setOpen(false);
            setResult(null);
            setError(null);
          }}
          className="text-sm text-slate-500 underline"
        >
          Tutup
        </button>
      </div>

      {result ? (
        <div className="space-y-3">
          <div className="rounded border border-brand-500 bg-brand-50 p-4">
            <p className="mb-2 text-sm font-medium text-brand-700">
              Link berhasil dibuat. Salin sekarang — link ini tidak bisa ditampilkan lagi.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={result.link}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
              />
              <button
                onClick={copy}
                className="shrink-0 rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
              >
                {copied ? 'Tersalin' : 'Salin'}
              </button>
            </div>
            <p className="mt-2 text-xs text-brand-700">
              Berlaku sampai {new Date(result.expiresAt).toLocaleString('id-ID')}
            </p>
          </div>

          {hostMismatch && (
            <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
              Link ini mengarah ke <strong>{hostMismatch}</strong>, bukan alamat yang sedang Anda
              buka. Kandidat kemungkinan besar tidak bisa membukanya. Periksa pengaturan{' '}
              <code>APP_BASE_URL</code> di server sebelum mengirimkannya.
            </p>
          )}

          <p className="text-xs text-slate-500">
            Kalau link ini hilang sebelum dikirim, buat link baru — sistem sengaja tidak
            menyimpannya dalam bentuk yang bisa dibaca ulang, supaya bocornya isi database
            tidak cukup untuk membuka test siapa pun.
          </p>

          <button
            onClick={() => setResult(null)}
            className="rounded border border-slate-300 px-4 py-2 text-sm"
          >
            Buat link lagi
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <fieldset>
            <legend className="mb-1 block text-sm font-medium text-slate-700">
              Test yang dikerjakan
            </legend>
            <div className="space-y-1">
              {tests.map((t) => (
                <label key={t.code} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.includes(t.code)}
                    onChange={() => toggle(t.code)}
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span>
                    {sebutanTesHrd(t.name, t.code)}{' '}
                    <span className="text-slate-500">
                      ({Math.round(t.durationSeconds / 60)} menit)
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {selected.length > 1 && (
              <p className="mt-1 text-xs text-slate-500">
                Urutan pengerjaan mengikuti urutan daftar di atas.
              </p>
            )}
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="email">
                Email kandidat <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kandidat@email.com"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-slate-500">
                Hanya sebagai penanda di daftar. Sistem tidak mengirim email.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="days">
                Link berlaku
              </label>
              <select
                id="days"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              >
                <option value={1}>1 hari</option>
                <option value={3}>3 hari</option>
                <option value={7}>7 hari</option>
                <option value={14}>14 hari</option>
                <option value={30}>30 hari</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Lewat batas ini link tidak bisa dipakai lagi.
              </p>
            </div>
          </div>

          {/* Lowongan diisi di sini, bukan diserahkan ke formulir kandidat.
              Yang kandidat ketik adalah apa yang dia kira dilamarnya; yang
              dipakai menghitung laporan harus berasal dari HRD. */}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="posisi-link">
              Lowongan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              id="posisi-link"
              list="daftar-lowongan"
              value={posisi}
              onChange={(e) => setPosisi(e.target.value)}
              placeholder="mis. Data Analyst"
              maxLength={120}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm sm:max-w-sm"
            />
            <datalist id="daftar-lowongan">
              {posisiTersedia.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-slate-500">
              Pilih dari daftar kalau ada — ejaan yang seragam yang membuat laporan per lowongan
              bisa dipercaya. Lowongan baru boleh langsung diketik; aplikasi mencatatnya sendiri.
            </p>
          </div>

          {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={busy || selected.length === 0}
            className="rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? 'Membuat…' : 'Buat link'}
          </button>
        </form>
      )}
    </div>
  );
}
