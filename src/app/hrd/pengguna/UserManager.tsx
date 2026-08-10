'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { HrdUserRow } from '@/lib/users';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { roleLabel } from '@/lib/labels';

/**
 * Daftar akun HRD beserta tindakannya.
 *
 * Tombol yang tidak boleh dipakai memang disembunyikan/dimatikan di sini, tapi
 * itu hanya kenyamanan — penolakan yang sebenarnya ada di src/lib/users.ts.
 */
export default function UserManager({
  users,
  currentUserId,
}: {
  users: HrdUserRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resetFor, setResetFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  async function act(id: string, body: Record<string, unknown>, sukses?: string) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/hrd/users/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusyId(null);

    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return false;
    }
    if (sukses) setNotice(sukses);
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-4">
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="rounded bg-brand-50 p-3 text-sm text-brand-700">{notice}</p>}

      <div className="flex justify-end">
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white"
        >
          {showAdd ? 'Tutup' : 'Tambah pengguna'}
        </button>
      </div>

      {showAdd && (
        <AddUserForm
          onDone={() => {
            setShowAdd(false);
            setNotice('Akun baru dibuat. Sampaikan passwordnya langsung ke orangnya.');
            router.refresh();
          }}
          onError={setError}
        />
      )}

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Login terakhir</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const saya = u.id === currentUserId;
              const busy = busyId === u.id;
              return (
                <tr key={u.id} className="border-b border-slate-100 align-top last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-medium">
                      {u.name}
                      {saya && <span className="ml-2 text-xs text-slate-400">(Anda)</span>}
                    </p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={u.role}
                      disabled={saya || busy}
                      aria-label={`Peran ${u.name}`}
                      onChange={(e) => act(u.id, { action: 'SET_ROLE', role: e.target.value })}
                      className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-50"
                    >
                      <option value="ADMIN">{roleLabel.ADMIN}</option>
                      <option value="HRD">{roleLabel.HRD}</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${
                        u.isActive
                          ? 'bg-brand-100 text-brand-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {u.isActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {u.lastLoginAt
                      ? new Date(u.lastLoginAt).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : 'belum pernah'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        onClick={() => {
                          setResetFor(resetFor === u.id ? null : u.id);
                          setNewPassword('');
                        }}
                        disabled={busy}
                        className="rounded border border-slate-300 px-3 py-1.5 text-xs disabled:opacity-50"
                      >
                        Atur ulang password
                      </button>
                      <button
                        onClick={() =>
                          act(
                            u.id,
                            { action: 'SET_ACTIVE', isActive: !u.isActive },
                            u.isActive
                              ? `${u.name} dinonaktifkan dan langsung keluar dari aplikasi.`
                              : `${u.name} diaktifkan kembali.`,
                          )
                        }
                        disabled={saya || busy}
                        title={saya ? 'Akun sendiri tidak bisa dinonaktifkan' : undefined}
                        className={`rounded border px-3 py-1.5 text-xs disabled:opacity-50 ${
                          u.isActive
                            ? 'border-red-300 bg-red-50 text-red-700'
                            : 'border-slate-300'
                        }`}
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>

                    {resetFor === u.id && (
                      <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-3">
                        <label
                          className="mb-1 block text-xs font-medium text-slate-700"
                          htmlFor={`pw-${u.id}`}
                        >
                          Password baru untuk {u.name}
                        </label>
                        <input
                          id={`pw-${u.id}`}
                          type="text"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="off"
                          placeholder={`minimal ${MIN_PASSWORD_LENGTH} karakter`}
                          className="w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
                        />
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={async () => {
                              const ok = await act(
                                u.id,
                                { action: 'RESET_PASSWORD', password: newPassword },
                                `Password ${u.name} diganti. Sampaikan langsung ke orangnya.`,
                              );
                              if (ok) {
                                setResetFor(null);
                                setNewPassword('');
                              }
                            }}
                            disabled={busy}
                            className="rounded bg-brand-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                          >
                            Simpan
                          </button>
                          <button
                            onClick={() => setResetFor(null)}
                            className="rounded border border-slate-300 px-3 py-1.5 text-xs"
                          >
                            Batal
                          </button>
                        </div>
                        <p className="mt-2 text-xs text-slate-500">
                          Password sengaja terlihat supaya bisa disalin sekali lalu disampaikan
                          langsung. Ini <strong>tidak</strong> memutus sesi yang sedang berjalan —
                          untuk itu, nonaktifkan akunnya.
                        </p>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AddUserForm({
  onDone,
  onError,
}: {
  onDone: () => void;
  onError: (m: string) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);

    const res = await fetch('/api/hrd/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: String(form.get('name') ?? ''),
        email: String(form.get('email') ?? ''),
        role: String(form.get('role') ?? 'HRD'),
        password: String(form.get('password') ?? ''),
      }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      onError(json.message ?? 'Gagal membuat akun.');
      return;
    }
    onDone();
  }

  const field = 'w-full rounded border border-slate-300 px-3 py-2 text-sm';
  const label = 'mb-1 block text-sm font-medium text-slate-700';

  return (
    <form onSubmit={submit} className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="mb-3 font-semibold">Tambah pengguna</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="name">Nama lengkap</label>
          <input id="name" name="name" required minLength={3} className={field} />
        </div>
        <div>
          <label className={label} htmlFor="email">Email</label>
          <input id="email" name="email" type="email" required className={field} />
        </div>
        <div>
          <label className={label} htmlFor="role">Peran</label>
          <select id="role" name="role" defaultValue="HRD" className={field}>
            <option value="HRD">{roleLabel.HRD} — melihat & mereview hasil</option>
            <option value="ADMIN">{roleLabel.ADMIN} — termasuk mengelola pengguna</option>
          </select>
        </div>
        <div>
          <label className={label} htmlFor="password">Password awal</label>
          <input
            id="password"
            name="password"
            type="text"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="off"
            className={field}
          />
          <p className="mt-1 text-xs text-slate-500">
            Minimal {MIN_PASSWORD_LENGTH} karakter. Sampaikan langsung ke orangnya, lalu minta dia
            menggantinya sendiri lewat menu “Akun saya”.
          </p>
        </div>
      </div>
      <button
        type="submit"
        disabled={busy}
        className="mt-4 rounded bg-brand-600 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? 'Menyimpan…' : 'Buat akun'}
      </button>
    </form>
  );
}
