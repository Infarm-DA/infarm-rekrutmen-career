'use client';

import { signIn } from 'next-auth/react';
import { useState } from 'react';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { KELAS_ISIAN } from '@/app/hrd/_ui/Isian';
import { KartuAkses } from './KartuAkses';
import { PESAN_LOGIN_DITAHAN } from '@/lib/batas-login';
import { useSiap } from '@/app/_ui/useSiap';

/**
 * Halaman masuk HRD.
 *
 * Kerangka & logonya dari `KartuAkses` — logo infarm.id Career di tengah
 * (21 Oktober 2026), sama dengan halaman keluar.
 *
 * Pesan kesalahan sengaja tidak membedakan "email tidak terdaftar" dari
 * "password salah". Membedakannya akan memberi tahu orang luar alamat mana yang
 * punya akun di sini, dan itu separuh pekerjaan penebak password.
 */
export function FormMasuk() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [lihatSandi, setLihatSandi] = useState(false);
  const siap = useSiap();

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
      // Penahanan karena terlalu sering gagal (BUG-007) menyebut dirinya; galat
      // lain tetap satu kalimat yang tidak membedakan email terdaftar.
      setError(
        res?.error === PESAN_LOGIN_DITAHAN
          ? PESAN_LOGIN_DITAHAN
          : 'Email atau password salah, atau akun tidak aktif.',
      );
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
    //
    // H6 (20 November 2026): kembali ke halaman tempat sesi habis
    // (`?callbackUrl=`), bukan selalu ke /hrd. Hanya alamat /hrd di situs ini
    // sendiri — alamat luar diabaikan, supaya tautan login tidak bisa dipakai
    // mengalihkan orang ke situs lain.
    window.location.assign(alamatKembali());
  }

  return (
    <KartuAkses>
        {/* method="post" + tombol mati sampai siap (16 November 2026). Sebelum
            JavaScript hidup, formulir tanpa method dikirim peramban sebagai GET
            dan password masuk ke alamat halaman. Tombol kirim bawaan yang mati
            juga menahan Enter (aturan HTML), jadi Enter tidak mengirim apa pun
            sebelum siap; POST tetap dipasang sebagai pengaman kedua. */}
        <form method="post" onSubmit={onSubmit}>
          <h1 className="text-center text-judul font-bold tracking-tight text-tinta">
            Infarm Rekrutmen
          </h1>
          <p className="mt-1.5 text-center text-dasar text-tinta-redup">
            Masuk ke dashboard rekrutmen.
          </p>

          <div className="mt-8 space-y-5">
            <div>
              <label className="mb-1.5 block text-dasar font-medium text-zinc-700" htmlFor="email">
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
                className={`${KELAS_ISIAN} w-full text-dasar`}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-dasar font-medium text-zinc-700" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={lihatSandi ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  className={`${KELAS_ISIAN} w-full pr-11 text-dasar`}
                />
                <button
                  type="button"
                  onClick={() => setLihatSandi((v) => !v)}
                  aria-label={lihatSandi ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-zinc-400 transition hover:text-zinc-600"
                >
                  <MataIkon tertutup={lihatSandi} />
                </button>
              </div>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-dasar text-rose-700"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !siap}
            aria-busy={!siap || busy}
            className={kelasTombol('utama', 'besar', 'mt-7 w-full text-dasar')}
          >
            {!siap ? 'Memuat…' : busy ? 'Memproses…' : 'Masuk'}
          </button>

          <p className="mt-6 text-center text-meta text-tinta-redup">
            Lupa password? <span className="font-medium text-tinta-redup">Hubungi administrator</span>{' '}
            untuk mengatur ulang.
          </p>
        </form>
    </KartuAkses>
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

/** Tujuan sesudah masuk: `callbackUrl` kalau menunjuk /hrd di situs ini, selain itu /hrd. */
function alamatKembali(): string {
  try {
    const minta = new URLSearchParams(window.location.search).get('callbackUrl');
    if (!minta) return '/hrd';
    const u = new URL(minta, window.location.origin);
    if (u.origin !== window.location.origin) return '/hrd';
    if (!u.pathname.startsWith('/hrd') || u.pathname.startsWith('/hrd/login')) return '/hrd';
    return u.pathname + u.search;
  } catch {
    return '/hrd';
  }
}
