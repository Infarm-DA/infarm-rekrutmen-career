'use client';

import { useRouter } from 'next/navigation';
import { PESAN_GAGAL_TINDAKAN } from '@/lib/galat-klien';
import { useState } from 'react';
import { useSiap } from '@/app/_ui/useSiap';
import type { HrdUserRow } from '@/lib/users';
import { MIN_PASSWORD_LENGTH } from '@/lib/validation';
import { roleLabel } from '@/lib/labels';
import { Inisial, Pil, selIsi } from '../_ui/Panel';
import { BagianHalaman } from '../_ui/PolaHalaman';
import { KELAS_JUDUL_BAGIAN_S05, KELAS_KARTU_HALAMAN } from '../_ui/pola-kelas';
import { KELAS_KEPALA_POLA } from '../_ui/Tabel';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL } from '../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import Penegasan from '../_ui/Penegasan';
import { fetchAtauGagal } from '@/lib/fetch-aman';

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
  /**
   * Penegasan menonaktifkan akun (27 Oktober 2026, permintaan HRD): berlaku
   * SEKETIKA — orangnya terputus walau sedang mengisi sesuatu. Mengaktifkan
   * kembali tidak ditanya: tidak ada yang hilang karenanya.
   */
  const [tanyaNonaktif, setTanyaNonaktif] = useState<HrdUserRow | null>(null);

  async function act(id: string, body: Record<string, unknown>, sukses?: string) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    const res = await fetchAtauGagal(`/api/hrd/users/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusyId(null);

    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_TINDAKAN);
      return false;
    }
    if (sukses) setNotice(sukses);
    router.refresh();
    return true;
  }

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-isi text-brand-800">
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

      {/* Pola halaman (mockup H-16, 30 November 2026): judul bagian skala S-05 + jumlah akun di
          kanan, kartu tanpa kepala abu, kepala kolom huruf biasa. Isi & tombolnya tidak berubah. */}
      <BagianHalaman
        skala="s05"
        className=""
        judul="Akun dashboard"
        kanan={
          <>
            <span>
              <b className="font-semibold text-jendela-teks">{users.length}</b> akun
            </span>
            <button
              onClick={() => setShowAdd((v) => !v)}
              className={kelasTombol('utama', 'sedang')}
            >
              {showAdd ? 'Tutup' : 'Tambah pengguna'}
            </button>
          </>
        }
      >
      <div className={`${KELAS_KARTU_HALAMAN} overflow-hidden`}>
        <div className="overflow-x-auto">
        <table className="w-full text-isi">
          <thead>
            <tr>
              <th className={`${KELAS_KEPALA_POLA} px-5`}>Nama</th>
              <th className={`${KELAS_KEPALA_POLA} px-5`}>Peran</th>
              <th className={`${KELAS_KEPALA_POLA} px-5`}>Status</th>
              <th className={`${KELAS_KEPALA_POLA} px-5`}>Login terakhir</th>
              <th className={`${KELAS_KEPALA_POLA} px-5`} />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const saya = u.id === currentUserId;
              const busy = busyId === u.id;
              return (
                <tr
                  key={u.id}
                  className="border-b border-zinc-100 align-top transition-colors last:border-0 hover:bg-brand-25"
                >
                  <td className={selIsi}>
                    <div className="flex items-center gap-3">
                      <Inisial nama={u.name} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-tinta">
                          {u.name}
                          {saya && <span className="ml-2 text-meta text-tinta-redup">(Anda)</span>}
                        </p>
                        <p className="truncate text-meta text-tinta-redup">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className={selIsi}>
                    <Pilihan
                      value={u.role}
                      disabled={saya || busy}
                      aria-label={`Peran ${u.name}`}
                      onChange={(e) => act(u.id, { action: 'SET_ROLE', role: e.target.value })}
                      className={KELAS_ISIAN}
                    >
                      <option value="ADMIN">{roleLabel.ADMIN}</option>
                      <option value="HRD">{roleLabel.HRD}</option>
                    </Pilihan>
                  </td>
                  <td className={selIsi}>
                    <Pil
                      text={u.isActive ? 'Aktif' : 'Nonaktif'}
                      cls={
                        u.isActive ? 'bg-brand-100 text-brand-800' : 'bg-zinc-200 text-zinc-600'
                      }
                    />
                  </td>
                  <td className={`${selIsi} text-tinta-redup`}>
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
                        className={kelasTombol('sekunder')}
                      >
                        Atur ulang password
                      </button>
                      <button
                        onClick={() =>
                          u.isActive
                            ? setTanyaNonaktif(u)
                            : act(u.id, { action: 'SET_ACTIVE', isActive: true }, `${u.name} diaktifkan kembali.`)
                        }
                        disabled={saya || busy}
                        title={saya ? 'Akun sendiri tidak bisa dinonaktifkan' : undefined}
                        className={kelasTombol(u.isActive ? 'bahayaGaris' : 'sekunder')}
                      >
                        {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </div>

                    {resetFor === u.id && (
                      <div className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                        <label
                          className={`mb-1 block ${KELAS_LABEL}`}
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
                          className={`${KELAS_ISIAN} w-full`}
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
                            className={kelasTombol('utama')}
                          >
                            Simpan
                          </button>
                          <button
                            onClick={() => setResetFor(null)}
                            className={kelasTombol('sekunder')}
                          >
                            Batal
                          </button>
                        </div>
                        <p className="mt-2 text-meta text-tinta-redup">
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
      </BagianHalaman>

      {tanyaNonaktif && (
        <Penegasan
          judul="Nonaktifkan akun ini?"
          keterangan={`${tanyaNonaktif.name} · ${tanyaNonaktif.email}`}
          labelLanjut="Ya, nonaktifkan"
          varian="bahaya"
          sedang={busyId === tanyaNonaktif.id}
          onBatal={() => setTanyaNonaktif(null)}
          onLanjut={async () => {
            const ok = await act(
              tanyaNonaktif.id,
              { action: 'SET_ACTIVE', isActive: false },
              `${tanyaNonaktif.name} dinonaktifkan dan langsung keluar dari aplikasi.`,
            );
            if (ok) setTanyaNonaktif(null);
          }}
        >
          <p className="m-0">
            <strong>{tanyaNonaktif.name}</strong> langsung keluar dan tidak bisa masuk lagi. Yang
            sedang dia isi tidak akan tersimpan.
          </p>
          <p className="m-0 text-meta text-jendela-abu">
            Data dan catatan yang pernah ia buat tetap tersimpan. Akunnya bisa diaktifkan lagi kapan
            saja.
          </p>
        </Penegasan>
      )}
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
  // C4 (audit 18 November 2026): sebelum halaman siap, kiriman bawaan peramban
  // memuat ulang halaman tanpa membuat akun dan tanpa pesan — pola PasswordForm.
  const siap = useSiap();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);

    const res = await fetchAtauGagal('/api/hrd/users', {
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

  const field = `${KELAS_ISIAN} w-full`;
  const label = `mb-1 block ${KELAS_LABEL}`;

  // method="post": pengaman kedua (16 November 2026). Formulir ini baru tampil
  // sesudah tombol diklik, jadi selalu sudah siap; tapi kalau sampai terkirim
  // dengan cara bawaan peramban, password awal tidak boleh masuk ke alamat.
  return (
    <form method="post" onSubmit={submit} className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
      <h2 className={`${KELAS_JUDUL_BAGIAN_S05} mb-3`}>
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
          <Pilihan id="role" name="role" defaultValue="HRD" className={field}>
            <option value="HRD">{roleLabel.HRD} — melihat & mereview hasil</option>
            <option value="ADMIN">{roleLabel.ADMIN} — termasuk mengelola pengguna</option>
          </Pilihan>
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
          <p className="mt-1 text-meta text-tinta-redup">
            Minimal {MIN_PASSWORD_LENGTH} karakter. Sampaikan langsung ke orangnya, lalu minta dia
            menggantinya sendiri lewat menu “Akun saya”.
          </p>
        </div>
      </div>
      <button
        type="submit"
        disabled={busy || !siap}
        aria-busy={!siap || busy}
        className={kelasTombol('utama', 'sedang', 'mt-4')}
      >
        {!siap ? 'Memuat…' : busy ? 'Menyimpan…' : 'Buat akun'}
      </button>
    </form>
  );
}
