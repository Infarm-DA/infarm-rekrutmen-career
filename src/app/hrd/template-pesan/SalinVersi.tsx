'use client';

import { useState } from 'react';
import Modal from '../_ui/Modal';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { Lencana } from '../_ui/Lencana';

/** Satu lowongan lain yang versi prescreening WA-nya bisa disalin. */
export type SumberSalin = {
  positionId: string;
  nama: string;
  ditutup: boolean;
  versi: { id: string; sebutan: string; aktif: boolean; cuplikan: string }[];
};

/**
 * "Salin versi dari lowongan lain" — prescreening WA (27 Oktober 2026, mockup
 * TP-VersiWA-Prescreening). Lowongan yang DITUTUP tetap ditawarkan sebagai
 * sumber: kegunaan utamanya menyalin pesan periode lalu ke lowongan baru untuk
 * posisi yang sama.
 *
 * Salinan masuk NONAKTIF (`salinVersi()` di server): `{{pertanyaan}}` &
 * `{{sow}}` mengikuti lowongan tujuan dengan sendirinya, tapi kalimat yang
 * diketik langsung tersalin apa adanya — bisa menyebut posisi lowongan sumber.
 */
export default function SalinVersi({
  keNama,
  kePositionId,
  tempat,
  hurufBerikutnya,
  sumber,
  tutup,
  selesai,
}: {
  keNama: string;
  kePositionId: string;
  /** Sisa tempat versi di lowongan tujuan. */
  tempat: number;
  /** Huruf versi ke-i yang akan diberikan pada salinan (sama dengan server). */
  hurufBerikutnya: (i: number) => string;
  sumber: SumberSalin[];
  tutup: () => void;
  selesai: (jumlah: number) => void;
}) {
  const dibuka = sumber.filter((s) => !s.ditutup);
  const ditutup = sumber.filter((s) => s.ditutup);
  const [dari, setDari] = useState(sumber[0]?.positionId ?? '');
  const lowongan = sumber.find((s) => s.positionId === dari) ?? null;
  const [pilih, setPilih] = useState<string[]>(() =>
    (sumber[0]?.versi ?? []).filter((v) => v.aktif).slice(0, Math.max(0, tempat)).map((v) => v.id),
  );
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  function gantiSumber(id: string) {
    setDari(id);
    setGalat(null);
    const s = sumber.find((x) => x.positionId === id);
    setPilih((s?.versi ?? []).filter((v) => v.aktif).slice(0, Math.max(0, tempat)).map((v) => v.id));
  }

  async function salin() {
    setSibuk(true);
    setGalat(null);
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SALIN_VERSI', dariPositionId: dari, kePositionId, ids: pilih }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { message?: string; jumlah?: number } | null;
    setSibuk(false);
    if (!res?.ok) {
      setGalat(json?.message ?? 'Gagal menyalin versi.');
      return;
    }
    selesai(json?.jumlah ?? pilih.length);
  }

  const lewat = pilih.length > tempat;

  return (
    <Modal
      tutup={tutup}
      tahan={sibuk}
      judul="Salin versi dari lowongan lain"
      keterangan={`Ke: ${keNama} · tersisa ${tempat} tempat`}
      keteranganKaki={
        pilih.length > 0
          ? `${pilih.length} versi ditambahkan sebagai ${pilih.map((_, i) => `Versi ${hurufBerikutnya(i)}`).join(', ')}`
          : 'Pilih minimal satu versi'
      }
      kaki={
        <>
          <button type="button" onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button
            type="button"
            disabled={sibuk || pilih.length === 0 || lewat}
            onClick={() => void salin()}
            className={kelasTombol('utama', 'sedang')}
          >
            {sibuk ? 'Menyalin…' : `Salin ${pilih.length} versi`}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block">
          <span className="text-label font-semibold uppercase tracking-label text-soil">Dari lowongan</span>
          <select value={dari} onChange={(e) => gantiSumber(e.target.value)} className={`${KELAS_ISIAN} mt-1.5 w-full`}>
            {dibuka.length > 0 && (
              <optgroup label="Dibuka">
                {dibuka.map((s) => (
                  <option key={s.positionId} value={s.positionId}>
                    {s.nama} — {s.versi.length} versi
                  </option>
                ))}
              </optgroup>
            )}
            {ditutup.length > 0 && (
              <optgroup label="Ditutup">
                {ditutup.map((s) => (
                  <option key={s.positionId} value={s.positionId}>
                    {s.nama} (ditutup) — {s.versi.length} versi
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <span className="mt-1 block text-meta text-tinta-redup">
            Lowongan yang ditutup tetap bisa jadi sumber — mis. menyalin pesan periode lalu ke lowongan baru untuk
            posisi yang sama.
          </span>
        </label>

        <p className="text-label font-semibold uppercase tracking-label text-soil">Pilih versi yang disalin</p>
        <ul className="space-y-2">
          {(lowongan?.versi ?? []).map((v) => {
            const on = pilih.includes(v.id);
            return (
              <li key={v.id}>
                <label
                  className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-isi ${
                    on ? 'border-brand-600 bg-brand-50' : 'border-zinc-200'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={(e) =>
                      setPilih((p) => (e.target.checked ? [...p, v.id] : p.filter((x) => x !== v.id)))
                    }
                    className="mt-1 accent-brand-600"
                  />
                  <span className="min-w-0">
                    <strong>{v.sebutan}</strong> {!v.aktif && <Lencana nada="netral">nonaktif</Lencana>}
                    <span className="mt-0.5 block truncate text-meta text-tinta-redup">{v.cuplikan}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {lewat && (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-meta text-rose-800">
            Lowongan ini hanya punya tempat untuk {tempat} versi lagi.
          </p>
        )}
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-isi text-amber-900">
          Kalimat yang diketik langsung (bukan lewat penanda) ikut tersalin apa adanya —{' '}
          <strong>periksa kalau ada yang menyebut posisi atau soal lowongan sumber.</strong>{' '}
          {'{{pertanyaan}}'} dan {'{{sow}}'} otomatis mengikuti lowongan ini. Versi salinan masuk dalam keadaan{' '}
          <strong>nonaktif</strong> sampai Anda mengaktifkannya.
        </p>
        {galat && <p className="rounded-xl bg-rose-50 px-3 py-2 text-isi text-rose-800">{galat}</p>}
      </div>
    </Modal>
  );
}
