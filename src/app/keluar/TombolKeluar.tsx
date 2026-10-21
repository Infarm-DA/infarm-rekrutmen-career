'use client';

import { signOut } from 'next-auth/react';
import { useState } from 'react';
import { kelasTombol } from '../hrd/_ui/Tombol';

/**
 * `signOut()` dari next-auth/react — ia mengambil token CSRF sendiri lalu
 * memanggil POST /api/auth/signout, jadi halaman ini tidak perlu menyusun
 * formulirnya. Sesudahnya langsung ke halaman masuk.
 */
export function TombolKeluar() {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        void signOut({ callbackUrl: '/hrd/login' });
      }}
      className={kelasTombol('utama', 'besar', 'w-full text-dasar')}
    >
      {busy ? 'Memproses…' : 'Keluar'}
    </button>
  );
}
