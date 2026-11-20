'use client';

import { useState } from 'react';
import type { OfferStatus } from '@prisma/client';
import { formatRupiah } from '@/lib/labels';
import { bolehTolakTawaran } from '@/lib/interview-aksi';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { JendelaKerja } from './JendelaKerja';
import { Bagian, Info, KartuPilih, SebabMati, tombolJendela, KELAS_ISIAN_JENDELA, KELAS_AREA_JENDELA, KELAS_LABEL_JENDELA, KELAS_ISI_BERBAGIAN } from './PolaJendela';
import { kelasTombol } from './Tombol';

/**
 * Jendela "Siapkan penawaran" dari baris tab Offering (UX5, 20 November 2026).
 *
 * Dulu tombolnya membawa HRD ke halaman sesi yang panjang, lalu antrean tab
 * Offering hilang. Isinya formulir penawaran yang SAMA dengan `TahapanPanel`
 * di halaman sesi, dikirim ke route yang sama (`POST /api/hrd/sessions/[id]`,
 * `action: 'OFFER'`) dengan badan yang sama — tidak ada jalan tulis baru.
 *
 * Putaran 3: juga "Catat jawaban" (penawaran yang sudah tercatat). `OFFER`
 * menulis ulang posisi, gaji, dan catatan apa adanya, jadi nilai lamanya WAJIB
 * ikut (`awal`, dibaca dari baris Progress rekrutmen) — jendela yang berangkat
 * kosong akan menghapus gaji yang sudah dicatat tanpa satu pun error. "Kandidat
 * menolak" tidak ada di sini: jalannya "Kandidat menolak tawaran" di menu ⋯
 * (alasan wajib), sama seperti sebelumnya.
 */

const STATUS: { key: OfferStatus; judul: string; ket: string }[] = [
  { key: 'PREPARED', judul: 'Masih disiapkan', ket: 'Penawarannya belum sampai ke kandidat.' },
  { key: 'SENT', judul: 'Sudah dikirim', ket: 'Kandidat sudah menerima penawaran, jawabannya ditunggu.' },
  { key: 'ACCEPTED', judul: 'Diterima kandidat', ket: 'Kandidat sudah menyetujui. Berikutnya catat tanggal masuk.' },
  { key: 'WITHDRAWN', judul: 'Ditarik perusahaan', ket: 'Kandidat pindah ke Tidak lolos.' },
];

export default function JendelaPenawaran({
  sessionId,
  nama,
  posisi,
  awal = null,
  tutup,
  selesai,
}: {
  sessionId: string;
  nama: string;
  /** Sebutan lowongan untuk baris kecil di bawah judul. */
  posisi: string | null;
  /** Penawaran yang sudah tercatat ("Catat jawaban"); null = belum ada. */
  awal?: { status: OfferStatus; posisi: string | null; gaji: number | null; catatan: string | null } | null;
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const [status, setStatus] = useState<OfferStatus | null>(awal?.status ?? null);
  const [posisiTawar, setPosisiTawar] = useState(awal?.posisi ?? '');
  const [gaji, setGaji] = useState(awal?.gaji != null ? String(awal.gaji) : '');
  const [catatan, setCatatan] = useState(awal?.catatan ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gajiAngka = gaji.replace(/\D/g, '');

  async function simpan() {
    if (!status) return;
    setBusy(true);
    setError(null);
    // Badan SAMA dengan `TahapanPanel` (halaman sesi) — satu aturan di server.
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'OFFER',
        status,
        posisi: posisiTawar.trim() || undefined,
        gaji: gajiAngka ? Number(gajiAngka) : null,
        alasanTolak: null,
        catatan: catatan.trim() || undefined,
      }),
    }).catch(() => null);
    const json: { message?: string } = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res) {
      setError(PESAN_KONEKSI_PUTUS);
      return;
    }
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }
    selesai(`Penawaran ${nama} tercatat: ${STATUS.find((s) => s.key === status)?.judul.toLowerCase()}. Tidak ada pesan yang dikirim.`);
  }

  return (
    <JendelaKerja
      judul={awal ? "Catat jawaban penawaran" : "Siapkan penawaran"}
      sub={[nama, posisi].filter(Boolean).join(' · ')}
      tutup={tutup}
      tahan={busy}
      kaki={
        <>
          <SebabMati>{!status ? 'Pilih status penawarannya dulu.' : null}</SebabMati>
          <button type="button" onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button
            type="button"
            onClick={() => void simpan()}
            disabled={!status || busy}
            className={tombolJendela('utama')}
          >
            {busy ? "Menyimpan…" : awal ? "Simpan jawaban" : "Catat penawaran"}
          </button>
        </>
      }
    >
      <div className={KELAS_ISI_BERBAGIAN}>
        <Bagian nomor={1} judul="Status penawaran" inti="Pilih yang sedang terjadi sekarang.">
          <div role="radiogroup" aria-label="Status penawaran" className="grid gap-2 sm:grid-cols-2">
            {/* Aturan yang sama dengan pemilih di halaman sesi: "menolak" hanya
                untuk penawaran yang sudah dikirim, jadi tidak ditawarkan di sini. */}
            {STATUS.filter((s) => bolehTolakTawaran(s.key, awal?.status ?? null)).map((s) => (
              <KartuPilih
                key={s.key}
                aktif={status === s.key}
                onPilih={() => setStatus(s.key)}
                judul={s.judul}
                ket={s.ket}
              />
            ))}
          </div>
        </Bagian>

        <Bagian nomor={2} judul="Isi penawaran" inti="Boleh dikosongkan kalau belum ada angkanya.">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={`mb-1 block ${KELAS_LABEL_JENDELA}`} htmlFor="jp-posisi">
                Posisi yang ditawarkan
              </label>
              <input
                id="jp-posisi"
                value={posisiTawar}
                onChange={(e) => setPosisiTawar(e.target.value)}
                maxLength={200}
                placeholder="Kosongkan kalau sama dengan yang dilamar"
                className={`${KELAS_ISIAN_JENDELA} w-full`}
              />
            </div>
            <div>
              <label className={`mb-1 block ${KELAS_LABEL_JENDELA}`} htmlFor="jp-gaji">
                Gaji per bulan
              </label>
              <input
                id="jp-gaji"
                inputMode="numeric"
                value={gaji}
                onChange={(e) => setGaji(e.target.value)}
                placeholder="mis. 6000000"
                className={`${KELAS_ISIAN_JENDELA} w-full tabular-nums`}
              />
              {gajiAngka && <p className="mt-1 text-meta text-jendela-abu">{formatRupiah(Number(gajiAngka))}</p>}
            </div>
          </div>
          <label className={`mb-1 mt-3 block ${KELAS_LABEL_JENDELA}`} htmlFor="jp-catatan">
            Catatan
          </label>
          <textarea
            id="jp-catatan"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            rows={2}
            className={`${KELAS_AREA_JENDELA} w-full`}
          />
          {/* Kalimat ini menentukan apakah tombol ditekan dengan tenang: tanpa
              itu "Sudah dikirim" terbaca seolah aplikasinya yang mengirim. */}
          <Info>Aplikasi tidak mengirim apa pun ke kandidat. Anda hanya mencatat penawarannya.</Info>
          {awal && <Info>Kandidat menolak? Pakai “Kandidat menolak tawaran” di menu ⋯ baris ini — alasannya wajib dicatat.</Info>}
        </Bagian>

        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah" role="alert">
            {error}
          </p>
        )}
      </div>
    </JendelaKerja>
  );
}
