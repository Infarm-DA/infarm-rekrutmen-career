'use client';

import { useState } from 'react';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from '../_ui/Isian';
import { useSiap } from '@/app/_ui/useSiap';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { KELAS_KARTU_HALAMAN } from '../_ui/pola-kelas';

/** Ganti password sendiri. Password lama wajib diisi dan diperiksa di server. */
export default function PasswordForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // Sama dengan halaman masuk (16 November 2026): sebelum siap, kiriman bawaan
  // peramban membawa password ke alamat halaman.
  const siap = useSiap();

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
    const res = await fetchAtauGagal('/api/hrd/account/password', {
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

  const field = `${KELAS_ISIAN} w-full`;
  const label = `mb-1 block ${KELAS_LABEL}`;

  return (
    <form
      method="post"
      onSubmit={submit}
      // Kartu pola halaman (mockup H-17, 30 November 2026).
      className={`${KELAS_KARTU_HALAMAN} max-w-md space-y-4 px-6 py-5`}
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
        <p className="mt-1 text-meta text-tinta-redup">Minimal {MIN_PASSWORD_LENGTH} karakter.</p>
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
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
          {error}
        </p>
      )}
      {done && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-isi text-brand-800">
          Password berhasil diganti. Anda tetap bisa melanjutkan tanpa login ulang.
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !siap}
        aria-busy={!siap || busy}
        className={kelasTombol('utama', 'sedang')}
      >
        {!siap ? 'Memuat…' : busy ? 'Menyimpan…' : 'Ganti password'}
      </button>
    </form>
  );
}
