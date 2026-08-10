'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

/**
 * Pemicu utama penarikan email sehari-hari.
 *
 * Cron di Vercel paket Hobby hanya bisa sekali sehari, jadi tombol ini bukan
 * pelengkap — inilah cara HRD mendapatkan lamaran terbaru saat sedang bekerja.
 */
export default function SyncButton({ aktif }: { aktif: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function tarik() {
    setBusy(true);
    setError(null);
    setPesan(null);

    const res = await fetch('/api/hrd/lamaran/sync', { method: 'POST' });
    const json = await res.json().catch(() => ({}));
    setBusy(false);

    if (!res.ok) {
      setError(json.message ?? 'Penarikan gagal.');
      return;
    }

    const bagian: string[] = [`${json.ditarik ?? 0} lamaran baru`];
    if (json.dilewati) bagian.push(`${json.dilewati} dilewati (sudah pernah tercatat)`);
    if (json.masihAda) bagian.push('masih ada sisa — tekan sekali lagi');
    if (json.uidValidityBerubah) {
      bagian.push('penomoran mailbox berubah, penarikan diulang dari awal');
    }
    setPesan(bagian.join(' · '));
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <button
        onClick={tarik}
        disabled={busy || !aktif}
        title={aktif ? undefined : 'Pengaturan mailbox belum diisi'}
        className="rounded bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {busy ? 'Menarik…' : 'Tarik email sekarang'}
      </button>
      {pesan && <p className="text-xs text-slate-600">{pesan}</p>}
      {error && <p className="max-w-md text-right text-xs text-red-700">{error}</p>}
    </div>
  );
}
