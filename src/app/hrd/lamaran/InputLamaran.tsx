'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Modal from '../_ui/Modal';
import { BilahTab } from '../_ui/Tab';
import { IsiManual } from './TambahManual';
import { IsiGlints } from './ImporGlints';
import type { LowonganPilihan } from './LamaranList';

/**
 * SATU jendela untuk ketiga cara lamaran masuk (29 Agustus 2026).
 *
 * Sebelumnya tiga tombol berjajar di kepala halaman — "Tarik email sekarang",
 * "+ Catat lamaran", "Impor CSV Glints" — dan dua di antaranya membuka
 * jendelanya masing-masing. Tiga tombol untuk satu pekerjaan yang sama menuntut
 * orang memilih caranya sebelum tahu bedanya apa, dan ketiganya memakan satu
 * baris penuh di halaman yang sebenarnya dibuka untuk membaca daftar lamaran.
 *
 * Bentuknya mengikuti `ui-reference/src/components/AddCandidateModal.tsx`: satu
 * jendela, tiga tab di dalamnya.
 *
 * **Tabnya memakai `BilahTab` yang sama dengan halaman Dokumen & Form**, bukan
 * bentuk tombol berlatar penuh pada mockup. Satu bentuk sub-tab untuk seluruh
 * dashboard; yang ditulis ulang tiap layar suatu hari ada satu yang beda
 * sendiri, dan yang menemukannya orang yang mengira sedang membuka layar lain.
 */
type TabInput = 'EMAIL' | 'MANUAL' | 'CSV';

export default function InputLamaran({
  mailAktif,
  lowongan,
}: {
  mailAktif: boolean;
  /**
   * Daftar lowongan beserta paket tesnya.
   *
   * Sampai ke sini karena tab "Ketik manual" bisa memasukkan kandidat langsung
   * di tahap psikotes, dan paket tesnya dibaca dari lowongan orang itu. Dibaca
   * sekali di halaman, bukan dijemput jendela ini saat dibuka: isinya sudah
   * dimuat untuk daftar di bawah, dan satu perjalanan ke server lagi hanya
   * menunda jendelanya terbuka.
   */
  lowongan: LowonganPilihan[];
}) {
  const [buka, setBuka] = useState(false);
  // Tab pembuka mengikuti apa yang benar-benar bisa dikerjakan: kalau mailbox
  // belum diatur, membuka jendela di tab yang tombolnya mati membuat orang
  // mengira seluruh jendelanya rusak.
  const [tab, setTab] = useState<TabInput>(mailAktif ? 'EMAIL' : 'MANUAL');

  if (!buka) {
    return (
      <button
        onClick={() => setBuka(true)}
        className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
      >
        + Input lamaran
      </button>
    );
  }

  return (
    <Modal tutup={() => setBuka(false)} label="Input lamaran" lebar tinggiTetap>
      {/* Kepala dan bilah tab TIDAK ikut bergulir — pada tab CSV yang isinya
          bisa panjang (pratinjau puluhan baris), bilah tab yang ikut terdorong
          ke atas membuat jalan kembali ke tab lain hilang dari layar. */}
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Input lamaran</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Tiga cara memasukkan pelamar ke daftar. Hasilnya sama — yang berbeda cuma dari mana
            datanya datang.
          </p>
        </div>
        <button
          onClick={() => setBuka(false)}
          aria-label="Tutup"
          className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
        >
          ✕
        </button>
      </div>

      <div className="px-5">
        <BilahTab<TabInput>
          label="Cara memasukkan lamaran"
          aktif={tab}
          onPilih={setTab}
          butir={[
            { kunci: 'EMAIL', teks: 'Tarik email' },
            { kunci: 'MANUAL', teks: 'Ketik manual' },
            { kunci: 'CSV', teks: 'CSV Glints' },
          ]}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {tab === 'EMAIL' && <IsiTarikEmail aktif={mailAktif} />}
        {tab === 'MANUAL' && <IsiManual lowongan={lowongan} />}
        {tab === 'CSV' && <IsiGlints />}
      </div>
    </Modal>
  );
}

/**
 * Tab "Tarik email" — pemicu utama penarikan sehari-hari.
 *
 * Cron di Vercel paket Hobby hanya bisa sekali sehari, jadi tombol ini bukan
 * pelengkap: inilah cara HRD mendapatkan lamaran terbaru saat sedang bekerja.
 * Karena itu ia jadi tab PERTAMA, dan jendelanya membuka langsung di sini —
 * memindahkannya ke dalam jendela sudah menambah satu ketukan, dan menaruhnya
 * di tab kedua akan menambah satu lagi.
 */
function IsiTarikEmail({ aktif }: { aktif: boolean }) {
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
    <div>
      <p className="text-sm text-slate-500">
        Menarik lamaran baru dari mailbox rekrutmen. Aturan email mana yang ikut ditarik ada di
        keterangan “Aturan penarikan email” pada kepala halaman.
      </p>

      {!aktif && (
        <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Pengaturan mailbox belum diisi, jadi penarikan tidak bisa dijalankan. Isi{' '}
          <code>IMAP_HOST</code>, <code>IMAP_USER</code>, dan <code>IMAP_PASSWORD</code> lebih
          dulu. Dua cara lain di sebelah tetap bisa dipakai.
        </p>
      )}

      <button
        onClick={tarik}
        disabled={busy || !aktif}
        className="mt-4 rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
      >
        {busy ? 'Menarik…' : 'Tarik email sekarang'}
      </button>

      {pesan && <p className="mt-3 text-sm text-slate-600">{pesan}</p>}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
