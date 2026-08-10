'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SessionStatus } from '@prisma/client';

/**
 * Kendali HRD atas sesi yang sudah dibuat.
 *
 * Semua aksi di sini bisa dibatalkan efeknya kecuali satu: menerbitkan link
 * baru mematikan link lama seketika. Karena itu aksi tersebut minta konfirmasi
 * tersendiri, dan hasilnya ditampilkan dengan peringatan yang sama seperti saat
 * link pertama kali dibuat — signature-nya tidak disimpan dan tidak bisa
 * ditampilkan ulang.
 */

type Panel = 'extend' | 'relink' | 'cancel' | null;

export function SessionActions({
  sessionId,
  status,
  expiresAt,
}: {
  sessionId: string;
  status: SessionStatus;
  expiresAt: string;
}) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState('');
  const [newLink, setNewLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const cancelled = status === 'CANCELLED';
  const completed = status === 'COMPLETED';
  const expired = new Date(expiresAt).getTime() <= Date.now();

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Aksi gagal.');
      return null;
    }
    setPanel(null);
    setReason('');
    router.refresh();
    return json as Record<string, unknown>;
  }

  async function copy() {
    if (!newLink) return;
    try {
      await navigator.clipboard.writeText(newLink);
      setCopied(true);
    } catch {
      setError('Browser menolak menyalin otomatis — blok teksnya lalu salin manual.');
    }
  }

  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Kelola sesi
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {completed
              ? 'Sesi sudah selesai. Hasilnya tetap tersimpan dan bisa dihitung ulang.'
              : cancelled
                ? 'Sesi dibatalkan — link kandidat ditolak. Jawaban yang sudah masuk tidak dihapus.'
                : expired
                  ? 'Masa berlaku link sudah habis. Perpanjang supaya kandidat bisa masuk lagi.'
                  : 'Link masih aktif.'}
          </p>
        </div>

        {!completed && (
          <div className="flex flex-wrap gap-2">
            {cancelled ? (
              <button
                onClick={() => send({ action: 'REACTIVATE' })}
                disabled={busy}
                className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Aktifkan kembali
              </button>
            ) : (
              <>
                <button
                  onClick={() => setPanel(panel === 'extend' ? null : 'extend')}
                  disabled={busy}
                  className="rounded border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                >
                  Perpanjang masa berlaku
                </button>
                <button
                  onClick={() => setPanel(panel === 'relink' ? null : 'relink')}
                  disabled={busy}
                  className="rounded border border-slate-300 px-4 py-2 text-sm disabled:opacity-50"
                >
                  Buat link baru
                </button>
                <button
                  onClick={() => setPanel(panel === 'cancel' ? null : 'cancel')}
                  disabled={busy}
                  className="rounded border border-red-300 bg-red-50 px-4 py-2 text-sm text-red-700 disabled:opacity-50"
                >
                  Batalkan sesi
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {panel === 'extend' && (
        <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-4">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="extend-days">
            Tambah berapa lama?
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="extend-days"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={1}>1 hari</option>
              <option value={3}>3 hari</option>
              <option value={7}>7 hari</option>
              <option value={14}>14 hari</option>
              <option value={30}>30 hari</option>
            </select>
            <button
              onClick={() => send({ action: 'EXTEND', days })}
              disabled={busy}
              className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Menyimpan…' : 'Perpanjang'}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {expired
              ? 'Karena link sudah kedaluwarsa, tambahan waktu dihitung dari sekarang.'
              : 'Dihitung dari batas yang berlaku sekarang, bukan dari hari ini.'}{' '}
            Link kandidat tidak berubah.
          </p>
        </div>
      )}

      {panel === 'relink' && !newLink && (
        <div className="mt-4 rounded border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            Link yang sekarang akan <strong>langsung berhenti bekerja</strong>. Kalau kandidat
            menyimpannya, dia perlu link yang baru. Progres dan jawaban yang sudah masuk tidak
            hilang.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={async () => {
                const out = await send({ action: 'RELINK' });
                if (out?.link) {
                  setNewLink(String(out.link));
                  setCopied(false);
                }
              }}
              disabled={busy}
              className="rounded bg-amber-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Membuat…' : 'Ya, buat link baru'}
            </button>
            <button
              onClick={() => setPanel(null)}
              className="rounded border border-slate-300 px-4 py-2 text-sm"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {newLink && (
        <div className="mt-4 rounded border border-brand-500 bg-brand-50 p-4">
          <p className="mb-2 text-sm font-medium text-brand-700">
            Link baru dibuat. Salin sekarang — link ini tidak bisa ditampilkan lagi.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={newLink}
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
          <button
            onClick={() => setNewLink(null)}
            className="mt-3 text-xs text-brand-700 underline"
          >
            Sudah disalin, tutup
          </button>
        </div>
      )}

      {panel === 'cancel' && (
        <div className="mt-4 rounded border border-red-200 bg-red-50 p-4">
          <label className="mb-1 block text-sm font-medium text-red-900" htmlFor="cancel-reason">
            Alasan pembatalan <span className="font-normal text-red-700">(opsional, tercatat)</span>
          </label>
          <textarea
            id="cancel-reason"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="mis. kandidat mengundurkan diri"
            className="w-full rounded border border-red-200 px-3 py-2 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => send({ action: 'CANCEL', note: reason.trim() || undefined })}
              disabled={busy}
              className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Membatalkan…' : 'Batalkan sesi'}
            </button>
            <button
              onClick={() => setPanel(null)}
              className="rounded border border-slate-300 px-4 py-2 text-sm"
            >
              Jangan jadi
            </button>
          </div>
          <p className="mt-2 text-xs text-red-700">
            Bisa diaktifkan kembali kapan saja. Tidak ada data yang dihapus.
          </p>
        </div>
      )}

      {error && <p className="mt-3 rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}

/**
 * Tambah waktu untuk satu test. Ditempatkan per baris test, bukan di panel
 * sesi, karena yang perlu ditambah waktunya biasanya cuma satu.
 */
export function ExtraTimeButton({
  sessionId,
  attemptId,
  disabled,
  disabledReason,
}: {
  sessionId: string;
  attemptId: string;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'EXTRA_TIME', attemptId, minutes }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.message ?? 'Gagal menambah waktu.');
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (disabled) {
    return (
      <span className="text-xs text-slate-400" title={disabledReason}>
        {disabledReason}
      </span>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-700"
      >
        Tambah waktu
      </button>
    );
  }

  return (
    <div className="w-full rounded border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={minutes}
          onChange={(e) => setMinutes(Number(e.target.value))}
          aria-label="Tambahan waktu"
          className="rounded border border-slate-300 px-2 py-1.5 text-sm"
        >
          <option value={5}>5 menit</option>
          <option value={10}>10 menit</option>
          <option value={15}>15 menit</option>
          <option value={30}>30 menit</option>
          <option value={60}>60 menit</option>
        </select>
        <button
          onClick={submit}
          disabled={busy}
          className="rounded bg-brand-600 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Menyimpan…' : 'Tambahkan'}
        </button>
        <button
          onClick={() => setOpen(false)}
          className="rounded border border-slate-300 px-3 py-1.5 text-sm"
        >
          Batal
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Test yang sudah tertutup karena kehabisan waktu akan dibuka kembali, dan waktunya dihitung
        dari sekarang. Jawaban yang sudah masuk tetap tersimpan.
      </p>
      {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
    </div>
  );
}
