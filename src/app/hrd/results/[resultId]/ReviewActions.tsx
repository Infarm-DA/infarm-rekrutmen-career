'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ResultStatus } from '@prisma/client';
import { kelasTombol } from '../../_ui/Tombol';
import { KELAS_ISIAN } from '../../_ui/Isian';
import { ALASAN_MIN } from '@/lib/norma';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';

/**
 * Tindakan atas satu hasil.
 *
 * "Hitung ulang" HANYA untuk admin sejak H7b (21 Oktober 2026, temuan I1), dan
 * tidak lagi satu tekan: versi norma DIPILIH tegas (tanpa pilihan bawaan),
 * alasan wajib, rumusnya rumus hasil ini sendiri, dan salinan yang sudah
 * dikirim ke user tidak berubah. Non-admin tidak melihat tombolnya — route-nya
 * tetap yang menjaga (403).
 */
export default function ReviewActions({
  resultId,
  status,
  bolehHitungUlang,
  simulasi,
  rumus,
  pilihanNorma,
}: {
  resultId: string;
  status: ResultStatus;
  bolehHitungUlang: boolean;
  /** Sesi simulasi HRD — hasilnya memang tidak pernah dihitung. */
  simulasi: boolean;
  /** Rumus yang dipakai hitung ulang — rumus hasil ini sendiri. */
  rumus: string;
  pilihanNorma: { id: string; sebutan: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hitungBuka, setHitungBuka] = useState(false);
  const [normaId, setNormaId] = useState('');
  const [alasan, setAlasan] = useState('');

  async function act(action: 'CONFIRMED_CORRECT' | 'FLAGGED_FOR_PSYCHOLOGIST') {
    const note =
      action === 'FLAGGED_FOR_PSYCHOLOGIST'
        ? window.prompt('Catatan untuk SPV HRD (opsional):') ?? ''
        : '';

    setBusy(action);
    setError(null);
    const res = await fetch(`/api/hrd/results/${resultId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, note }),
    }).catch(() => null);

    if (!res || !res.ok) {
      const body = res ? await res.json().catch(() => ({})) : {};
      setError(body.message ?? 'Gagal menyimpan tindakan.');
      setBusy(null);
      return;
    }
    setBusy(null);
    router.refresh();
  }

  async function hitungUlang() {
    setBusy('RECALCULATED');
    setError(null);
    const res = await fetch(`/api/hrd/results/${resultId}/recalculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ normTableId: tanpaNorma ? null : normaId, alasan: alasan.trim() }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => ({})) : {};
    setBusy(null);
    if (!res || !res.ok) {
      setError(body.message ?? 'Jaringan terputus — hitung ulang belum tentu berjalan. Muat ulang halaman untuk memeriksa.');
      return;
    }
    setHitungBuka(false);
    setNormaId('');
    setAlasan('');
    router.refresh();
  }

  const alasanCukup = alasan.trim().length >= ALASAN_MIN;
  /** Tes tanpa satu pun tabel norma (mis. Belbin): dihitung tanpa norma, seperti perhitungan pertamanya. */
  const tanpaNorma = pilihanNorma.length === 0;
  const label = status === 'PENDING_CALCULATION' || status === 'CALCULATION_FAILED' ? 'Hitung skor' : 'Hitung ulang';

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => act('CONFIRMED_CORRECT')}
          disabled={busy !== null || status === 'CONFIRMED'}
          className={kelasTombol('utama', 'sedang')}
        >
          {status === 'CONFIRMED' ? 'Sudah dikonfirmasi' : 'Konfirmasi hasil benar'}
        </button>
        <button
          onClick={() => act('FLAGGED_FOR_PSYCHOLOGIST')}
          disabled={busy !== null || status === 'FLAGGED_FOR_PSYCHOLOGIST'}
          className={kelasTombol('sekunder', 'sedang')}
        >
          Tandai untuk review SPV HRD
        </button>
        {bolehHitungUlang && !simulasi && (
          <button
            onClick={() => setHitungBuka((b) => !b)}
            disabled={busy !== null}
            className={kelasTombol('sekunder', 'sedang')}
          >
            {label}…
          </button>
        )}
      </div>
      {!bolehHitungUlang && <p className="text-meta text-tinta-redup">Hitung ulang hanya oleh admin.</p>}

      {hitungBuka && bolehHitungUlang && !simulasi && (
        <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi">
          {tanpaNorma ? (
            <p className="text-meta text-tinta">
              Tes ini <strong>tidak punya tabel norma</strong> — dihitung tanpa norma, sama dengan perhitungan
              pertamanya.
            </p>
          ) : (
          <label className="block text-meta font-semibold text-tinta">
            Versi norma
            <Pilihan
              value={normaId}
              onChange={(e) => setNormaId(e.target.value)}
              className={`${KELAS_ISIAN} mt-1 w-full`}
            >
              {/* Tanpa pilihan bawaan, dengan sengaja: versi norma yang dipakai
                  menentukan angka orang, dan itu harus dipilih, bukan terjadi. */}
              <option value="">— pilih versi norma —</option>
              {pilihanNorma.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.sebutan}
                </option>
              ))}
            </Pilihan>
          </label>
          )}
          <p className="mt-1.5 text-meta text-tinta-redup">
            Rumus: <strong>{rumus}</strong> — rumus hasil ini sendiri; hitung ulang tidak pernah memindahkannya.
            Salinan yang sudah dikirim ke user <strong>tidak berubah</strong>.
          </p>
          <label className="mt-2 block text-meta font-semibold text-tinta">
            Alasan (wajib, minimal {ALASAN_MIN} huruf)
            <textarea
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              rows={2}
              className={`${KELAS_ISIAN} mt-1 w-full`}
            />
          </label>
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setHitungBuka(false)} className={kelasTombol('sekunder', 'kecil')}>
              Batal
            </button>
            <button
              type="button"
              onClick={() => void hitungUlang()}
              disabled={busy !== null || (!tanpaNorma && !normaId) || !alasanCukup}
              className={kelasTombol('utama', 'kecil')}
            >
              {busy === 'RECALCULATED' ? 'Menghitung…' : label}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-isi text-rose-700">{error}</p>}
    </div>
  );
}
