'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';

/**
 * Halaman masuk HRD.
 *
 * Logo diambil dari `public/logo.png`. Kalau berkasnya belum ada, gambarnya
 * disembunyikan dan judulnya berdiri sendiri — halaman tetap rapi, tidak ada
 * ikon gambar rusak yang terlihat pengguna.
 *
 * Pesan kesalahan sengaja tidak membedakan "email tidak terdaftar" dari
 * "password salah". Membedakannya akan memberi tahu orang luar alamat mana yang
 * punya akun di sini, dan itu separuh pekerjaan penebak password.
 */
export default function HrdLoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lihatSandi, setLihatSandi] = useState(false);
  const [logoGagal, setLogoGagal] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);

    const res = await signIn('credentials', {
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      redirect: false,
    });

    if (!res?.ok) {
      setError('Email atau password salah, atau akun tidak aktif.');
      setBusy(false);
      return;
    }

    // Pindah halaman penuh, BUKAN router.push().
    //
    // Halaman ini berbagi layout dengan seluruh /hrd, dan layout hanya digambar
    // sekali. Berpindah lewat router membuat layout tetap memakai keadaan
    // "belum login" yang digambar saat halaman masuk dibuka — sidebar tidak
    // muncul sampai halaman dimuat ulang. Muat penuh memaksa layout dihitung
    // ulang bersama sesi yang baru.
    window.location.assign('/hrd');
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-[420px]">
        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10"
        >
          {!logoGagal && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src="/logo.png"
              alt="Logo Infarm"
              className="mx-auto mb-5 h-20 w-auto"
              onError={() => setLogoGagal(true)}
            />
          )}

          <h1 className="text-center text-2xl font-bold tracking-tight text-slate-900">
            Infarm Rekrutmen
          </h1>
          <p className="mt-1.5 text-center text-sm text-slate-500">
            Masuk untuk melihat hasil test kandidat.
          </p>

          <div className="mt-8 space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="username"
                autoFocus
                placeholder="nama@infarm.co.id"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="password">
                Sandi
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={lihatSandi ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-3.5 pr-11 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
                />
                <button
                  type="button"
                  onClick={() => setLihatSandi((v) => !v)}
                  aria-label={lihatSandi ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition hover:text-slate-600"
                >
                  <MataIkon tertutup={lihatSandi} />
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-7 w-full rounded-lg bg-brand-600 px-4 py-3 font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {busy ? 'Memproses…' : 'Masuk'}
          </button>

          <p className="mt-6 text-center text-sm text-slate-400">
            Lupa sandi? <span className="font-medium text-slate-500">Hubungi administrator</span>{' '}
            untuk mengatur ulang.
          </p>
        </form>
      </div>
    </main>
  );
}

/** Ikon mata. Digambar langsung, bukan dari pustaka ikon — proyek ini tidak punya. */
function MataIkon({ tertutup }: { tertutup: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
      {tertutup && <path d="m3 3 18 18" />}
    </svg>
  );
}
