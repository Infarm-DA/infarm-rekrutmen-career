'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { HrdUserRow } from '@/lib/users';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { roleLabel } from '@/lib/labels';
import { Inisial, Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from '../_ui/Panel';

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
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-700">
          {notice}
        </p>
      )}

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

      <Panel>
        <PanelHead judul="Akun dashboard" hitung={`${users.length} akun`}>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-700"
          >
            {showAdd ? 'Tutup' : 'Tambah pengguna'}
          </button>
        </PanelHead>

        <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <TableHead>
            <tr>
              <th className={selKepala}>Nama</th>
              <th className={selKepala}>Peran</th>
              <th className={selKepala}>Status</th>
              <th className={selKepala}>Login terakhir</th>
              <th className={selKepala} />
            </tr>
          </TableHead>
          <tbody>
            {users.map((u) => {
              const saya = u.id === currentUserId;
              const busy = busyId === u.id;
              return (
                <tr
                  key={u.id}
                  className="border-b border-slate-100 align-top transition-colors last:border-0 hover:bg-brand-50/60"
                >
                  <td className={selIsi}>
                    <div className="flex items-center gap-3">
                      <Inisial nama={u.name} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {u.name}
                          {saya && <span className="ml-2 text-xs text-slate-400">(Anda)</span>}
                        </p>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className={selIsi}>
                    <select
                      value={u.role}
                      disabled={saya || busy}
                      aria-label={`Peran ${u.name}`}
                      onChange={(e) => act(u.id, { action: 'SET_ROLE', role: e.target.value })}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300 disabled:opacity-50"
                    >
                      <option value="ADMIN">{roleLabel.ADMIN}</option>
                      <option value="HRD">{roleLabel.HRD}</option>
                    </select>
                  </td>
                  <td className={selIsi}>
                    <Pil
                      text={u.isActive ? 'Aktif' : 'Nonaktif'}
                      cls={
                        u.isActive ? 'bg-brand-100 text-brand-700' : 'bg-slate-200 text-slate-600'
                      }
                    />
                  </td>
                  <td className={`${selIsi} text-slate-500`}>
                    {u.lastLoginAt
                      ? new Date(u.lastLoginAt).toLocaleString('id-ID', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          timeZone: 'Asia/Jakarta',
                        })
                      : 'belum pernah'}
                  </td>
                  <td className={selIsi}>
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        onClick={() => {
                          setResetFor(resetFor === u.id ? null : u.id);
                          setNewPassword('');
                        }}
                        disabled={busy}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-50"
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
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                          u.isActive
                            ? 'border-red-200 bg-red-50 text-red-700 hover:border-red-300'
                            : 'border-slate-200 text-slate-700 hover:border-brand-300 hover:text-brand-700'
                        }`}
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>

                    {resetFor === u.id && (
                      <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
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
                          className="w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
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
                            className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                          >
                            Simpan
                          </button>
                          <button
                            onClick={() => setResetFor(null)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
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
      </Panel>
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

  const field =
    'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';
  const label = 'mb-1 block text-sm font-medium text-slate-700';

  return (
    <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-500">
        Tambah pengguna
      </h2>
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
        className="mt-4 rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
      >
        {busy ? 'Menyimpan…' : 'Buat akun'}
      </button>
    </form>
  );
}
