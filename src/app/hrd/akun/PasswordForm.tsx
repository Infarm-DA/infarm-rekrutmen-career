'use client';

import { useState } from 'react';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';

/** Ganti password sendiri. Password lama wajib diisi dan diperiksa di server. */
export default function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const baru = String(data.get('newPassword') ?? '');
    const ulangi = String(data.get('repeatPassword') ?? '');

    // Diperiksa di sini supaya salah ketik ketahuan tanpa perlu ke server.
    if (baru !== ulangi) {
      setError('Password baru dan ulangannya tidak sama.');
      setDone(false);
      return;
    }

    setBusy(true);
    setError(null);
    const res = await fetch('/api/hrd/account/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentPassword: String(data.get('currentPassword') ?? ''),
        newPassword: baru,
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Gagal mengganti password.');
      setDone(false);
      return;
    }
    form.reset();
    setDone(true);
  }

  const field =
    'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';
  const label = 'mb-1 block text-sm font-medium text-slate-700';

  return (
    <form
      onSubmit={submit}
      className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div>
        <label className={label} htmlFor="currentPassword">Password sekarang</label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          className={field}
        />
      </div>

      <div>
        <label className={label} htmlFor="newPassword">Password baru</label>
        <input
          id="newPassword"
          name="newPassword"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          className={field}
        />
        <p className="mt-1 text-xs text-slate-500">Minimal {MIN_PASSWORD_LENGTH} karakter.</p>
      </div>

      <div>
        <label className={label} htmlFor="repeatPassword">Ulangi password baru</label>
        <input
          id="repeatPassword"
          name="repeatPassword"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete="new-password"
          className={field}
        />
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {done && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-700">
          Password berhasil diganti. Anda tetap bisa melanjutkan tanpa login ulang.
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
      >
        {busy ? 'Menyimpan…' : 'Ganti password'}
      </button>
    </form>
  );
}
