'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Daftar user departemen pengguna pada satu lowongan.
 *
 * Merekalah yang menerima hasil tes kandidat lewat tautan tanpa login. Tempatnya
 * di jendela Rincian lowongan, bukan di halaman tersendiri: siapa user-nya
 * adalah keterangan tentang lowongannya — sama seperti jenjang, masa buka, dan
 * jumlah yang dicari — bukan tentang kandidatnya.
 *
 * ## Kenapa daftar, bukan kotak alamat saat mengirim
 *
 * Kalau alamatnya diketik setiap kali hasil dikirim, ia diketik puluhan kali
 * untuk satu lowongan — dan alamat yang diketik berulang kali cepat atau lambat
 * salah ketik. Yang berangkat ke alamat yang salah di sini bukan undangan
 * melainkan **hasil psikometri seseorang**, dan tidak ada cara menariknya
 * kembali.
 *
 * ## Dinonaktifkan, tidak dihapus
 *
 * Tautan hasil yang sudah terbit merujuk barisnya (`onDelete: Restrict`).
 * Pertanyaan "waktu itu dikirim ke siapa" datang berbulan-bulan kemudian, dan
 * baris yang hilang tidak bisa menjawabnya. Yang dinonaktifkan berhenti
 * ditawarkan saat mengirim, tapi jejaknya tinggal.
 */

export type UserLowonganBaris = {
  id: string;
  nama: string;
  email: string;
  peran: string | null;
  aktif: boolean;
};

const kotak =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none transition focus:border-brand-600';

export function UserLowongan({
  lowonganId,
  users,
}: {
  lowonganId: string;
  users: UserLowonganBaris[];
}) {
  const router = useRouter();
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [peran, setPeran] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function kirim(body: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/lowongan/${lowonganId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      setError(json.message ?? 'Tindakan gagal.');
      return false;
    }
    router.refresh();
    return true;
  }

  async function tambah() {
    const ok = await kirim({
      action: 'USER_TAMBAH',
      nama: nama.trim(),
      email: email.trim(),
      peran: peran.trim() || undefined,
    });
    if (ok) {
      setNama('');
      setEmail('');
      setPeran('');
    }
  }

  const bisaTambah = nama.trim().length >= 2 && /.+@.+\..+/.test(email.trim());
  const aktif = users.filter((u) => u.aktif);
  const mati = users.filter((u) => !u.aktif);

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        User departemen pengguna
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
        Yang berhak menerima hasil tes kandidat lowongan ini, lewat tautan tanpa login. Hasilnya
        dikirim dari tab Psikotes atau Tes teknis di Progress rekrutmen.
      </p>
      {/* Dikatakan terang-terangan: tombol "Simpan rincian" di atas TIDAK
          menyimpan bagian ini. Dua bagian yang tersimpan dengan cara berbeda di
          satu jendela adalah tempat paling mudah untuk mengira pekerjaan sudah
          tersimpan padahal belum. */}
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
        Tersimpan langsung saat ditambahkan — tidak ikut tombol “Simpan rincian” di atas.
      </p>

      {users.length === 0 ? (
        <p className="mt-2 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-400">
          Belum ada. Selama daftar ini kosong, hasil tes lowongan ini tidak bisa dikirim ke siapa
          pun.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {[...aktif, ...mati].map((u) => (
            <li
              key={u.id}
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
                u.aktif ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="min-w-0">
                <p className={`truncate text-xs font-medium ${u.aktif ? 'text-slate-800' : 'text-slate-400'}`}>
                  {u.nama}
                  {u.peran && <span className="font-normal text-slate-400"> · {u.peran}</span>}
                </p>
                <p className="truncate text-[11px] text-slate-500">{u.email}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void kirim({ action: 'USER_AKTIF', userId: u.id, aktif: !u.aktif })}
                className="shrink-0 rounded-md border border-slate-300 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 disabled:opacity-50"
              >
                {u.aktif ? 'Nonaktifkan' : 'Aktifkan lagi'}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <input
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Nama"
          className={kotak}
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          type="email"
          className={kotak}
        />
        <input
          value={peran}
          onChange={(e) => setPeran(e.target.value)}
          placeholder="Jabatan (boleh kosong)"
          className={kotak}
        />
      </div>

      <button
        type="button"
        disabled={!bisaTambah || busy}
        onClick={() => void tambah()}
        className="mt-2 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
      >
        {busy ? 'Menyimpan…' : 'Tambah user'}
      </button>

      {error && (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          {error}
        </p>
      )}
    </div>
  );
}
