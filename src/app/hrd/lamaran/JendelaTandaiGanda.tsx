'use client';

/**
 * Penegasan "Tandai sebagai ganda" (mockup R-03, 27 November 2026). Lamaran utama terpilih
 * otomatis (posisi sama, tahap paling jauh — `calonUtama()`); kalau beberapa sama jauh,
 * HRD memilih. Server memeriksa ulang dengan aturan yang sama (`sebabTidakBolehGanda()`).
 */

import { useState } from 'react';
import Modal from '../_ui/Modal';
import { tabLamaranLabel } from '@/lib/labels';
import { HURUF, TOMBOL_BARIS, TOMBOL_STATUS } from '../_ui/SkalaHuruf';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import type { LamaranItem } from './LamaranList';

const WIB = 'Asia/Jakarta';
const tgl = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: WIB }).format(new Date(iso));
const tglJam = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: WIB }).format(new Date(iso));

export function JendelaTandaiGanda({
  it,
  posisi,
  awal = null,
  tutup,
  selesai,
}: {
  it: LamaranItem;
  /** Calon utama yang dipilih lebih dulu (Riwayat lamaran); bukan calon = diabaikan. */
  awal?: string | null;
  posisi: string | null;
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const calon = it.ganda.utama;
  const [pilih, setPilih] = useState(calon.find((c) => c.id === awal)?.id ?? calon[0]?.id ?? '');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const nama = it.applicantName ?? it.applicantEmail;
  const adaLink = Boolean(it.testSessionId || it.prescreening || it.screening || it.ujian);

  async function tandai() {
    setSibuk(true);
    setGalat(null);
    const res = await fetchAtauGagal(
      `/api/hrd/lamaran/${it.id}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'TANDAI_GANDA', utamaId: pilih }) },
      PESAN_KONEKSI_PUTUS,
    );
    const j = await res.json().catch(() => ({}));
    setSibuk(false);
    if (!res.ok) {
      setGalat(j.message ?? 'Gagal menandai lamaran ini.');
      return;
    }
    const u = calon.find((c) => c.id === pilih);
    selesai(`Lamaran ${nama} (${tgl(it.receivedAt)}) ditandai sebagai ganda dari lamaran ${u ? tgl(u.receivedAt) : 'utama'}. Tidak ada pesan ke kandidat.`);
  }

  return (
    <Modal
      lebar="link"
      skala="nama"
      tahan={sibuk}
      tutup={() => !sibuk && tutup()}
      label={`Tandai sebagai ganda · ${nama}`}
      judulKecil={<span className="text-amber-800">Tandai sebagai ganda</span>}
      judul={nama}
      keterangan={`Lamaran ${tglJam(it.receivedAt)} · ${posisi ?? it.positionApplied ?? 'posisi —'} · ${tabLamaranLabel[it.tab].text}`}
      kaki={
        <>
          <button type="button" onClick={tutup} disabled={sibuk} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
            Batal
          </button>
          <button type="button" onClick={() => void tandai()} disabled={sibuk || !pilih} className={`${TOMBOL_STATUS} !rounded-[9px] !py-2`}>
            {sibuk ? 'Menandai…' : 'Tandai sebagai ganda'}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <section>
          <h3 className={`${HURUF.judulBagian} mb-2`}>Lamaran utama</h3>
          <div className="flex flex-col gap-2">
            {calon.map((c) => {
              const aktif = pilih === c.id;
              return (
                <label
                  key={c.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-3.5 py-3 ${aktif ? 'border-brand-600 bg-brand-25' : 'border-zinc-200 bg-white hover:border-zinc-300'}`}
                >
                  <input type="radio" name="utama" checked={aktif} onChange={() => setPilih(c.id)} className="mt-1 accent-brand-600" />
                  <span className="min-w-0 flex-1">
                    <span className={`${HURUF.judulBaris} block`}>
                      {tgl(c.receivedAt)} · {c.posisi ?? 'posisi —'}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-zinc-600">
                      Sedang di {tabLamaranLabel[c.tab].text}
                      {c.psikotes ? ` · ${c.psikotes.selesai} dari ${c.psikotes.total} tes selesai` : ''} · dikenali dari {c.dikenali}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <p className={`${HURUF.keterangan} mt-1.5`}>
            {calon.length > 1 ? 'Beberapa lamaran setara — pilih satu.' : 'Dipilih otomatis: posisi sama, tahap paling jauh (pada tahap yang sama, yang sudah punya hasil).'}
          </p>
        </section>

        {/* Sudah punya hasil (28 Nov 2026): boleh ditandai, tapi HRD diberi tahu hasil apa. */}
        {it.ganda.catatan && (
          <p className="m-0 rounded-[10px] border border-amber-200 bg-amber-50 px-4 py-3 text-[13.5px] leading-relaxed text-amber-900">
            {it.ganda.catatan}
          </p>
        )}

        <p className="m-0 rounded-[10px] bg-zinc-50 px-4 py-3.5 text-justify text-[13.5px] leading-relaxed text-zinc-700">
          Lamaran {tgl(it.receivedAt)} disimpan utuh, tetapi hilang dari tab kerja dan dari semua angka statistik.
          {adaLink ? ' Link yang masih hidup di lamaran ini dibuat kedaluwarsa.' : ''} Tidak ada pesan yang dikirim ke kandidat.
          Tanda ini bisa dibatalkan kapan saja dari bagian &ldquo;Riwayat lamaran kandidat ini&rdquo; di Detail kandidat lamaran utama.
        </p>

        {galat && <p className="m-0 rounded-[10px] bg-rose-50 p-3 text-[13px] text-rose-700">{galat}</p>}
      </div>
    </Modal>
  );
}
