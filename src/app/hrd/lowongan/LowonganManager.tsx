'use client';

import { tombolJendelaKecil, KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA } from '@/app/hrd/_ui/PolaJendela';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useMemo, useState } from 'react';
import { PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';
import { fetchAman } from '@/lib/fetch-aman';
import { pisahLowongan } from '@/lib/lowongan-pilihan';
import { JENJANG_JABATAN, LABEL_STATUS_LOWONGAN, POSISI_BELUM_DIPETAKAN, namaLowongan, type StatusLowongan } from '@/lib/lowongan';
import type { DepartemenPilihan } from '@/lib/departemen';
import { IconCari } from '../_ui/Icons';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../_ui/Isian';
import Modal from '../_ui/Modal';
import { PilihDepartemen } from './PilihDepartemen';

/**
 * Satu lowongan sebagai ringkasan kartu (mockup `PL-Lowongan-Ditutup`).
 *
 * BACA-SAJA seluruhnya. Yang mengubahnya halaman Rincian lowongan — termasuk
 * buka/tutup, Gabungkan, dan Hapus sejak M1b (24 Oktober 2026, K-L).
 */
export type BarisLowongan = {
  id: string;
  nama: string;
  aktif: boolean;
  lamaran: number;
  sesi: number;
  /** Kandidat yang prosesnya MASIH BERJALAN — `hitungBerjalanPerLowongan()`. */
  berjalan: number;
  jabatan: string | null;
  posisi: string | null;
  departemen: string | null;
  /** Bentuk `YYYY-MM-DD`. */
  openAt: string | null;
  closeAt: string | null;
  kuota: number | null;
  sowUrl: string | null;
  /** Sebutan anggaran gaji, HANYA HRD. null = tidak diisi. */
  anggaran: string | null;
  status: StatusLowongan;
  prescreening: {
    mode: 'WHATSAPP' | 'APLIKASI';
    /** Menurut `memakaiPrescreening()` — aturan yang sama dengan corong. */
    dipakai: boolean;
    /** Mode WhatsApp tanpa template. */
    tanpaTemplate: boolean;
    /** Judul + versi soal prescreening yang dipasang. */
    judul: string[];
  };
  paket: { kode: string; nama: string; aktif: boolean }[];
  ujian: string[];
  user: { jumlah: number; ikutInterview: number };
};

/** Tanggal untuk dibaca orang, bukan untuk kotak isian. */
function tanggalTampil(iso: string | null): string {
  if (!iso) return '—';
  const [t, b, h] = iso.split('-');
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(b) - 1];
  return `${Number(h)} ${bulan} ${t}`;
}

const chip = 'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-label font-semibold';

/**
 * Daftar lowongan: kartu ringkas + "Buka lowongan baru" (M1b, 24 Oktober 2026,
 * keputusan K-L — mockup `PL-Lowongan-Ditutup`).
 *
 * Saklar buka/tutup, formulir lowongan, Gabungkan, dan Hapus PINDAH ke halaman
 * Rincian lowongan. Kartu cuma menjawab "lowongan ini sedang memakai apa dan
 * berapa yang berjalan" sambil memandang daftar.
 *
 * "Buka lowongan baru" = pop-up kecil: jenjang + posisi (nama dihitung dari
 * keduanya lewat `namaLowongan()`, kunci pencocokan subjek email) + departemen,
 * lalu langsung ke Rincian lowongan untuk sisanya. Satu permintaan membuat
 * barisnya; departemen (opsional) lewat `RINCI` — kalau yang kedua gagal,
 * lowongannya tetap terbentuk dan Rincian tetap dibuka.
 */
export default function LowonganManager({
  baris,
  departemen,
  jumlahBelumDipetakan,
}: {
  baris: BarisLowongan[];
  departemen: DepartemenPilihan[];
  /** Lamaran yang belum dipetakan ke lowongan (`positionId` kosong) — sama dengan saringan tujuannya. */
  jumlahBelumDipetakan: number;
  admin?: boolean;
}) {
  const router = useRouter();
  const [cari, setCari] = useState('');
  const [tampilDitutup, setTampilDitutup] = useState(false);
  const [baru, setBaru] = useState(false);

  const tersaring = useMemo(() => {
    const k = cari.trim().toLowerCase();
    if (!k) return baris;
    return baris.filter(
      (b) =>
        b.nama.toLowerCase().includes(k) ||
        (b.jabatan ?? '').toLowerCase().includes(k) ||
        (b.posisi ?? '').toLowerCase().includes(k) ||
        (b.departemen ?? '').toLowerCase().includes(k),
    );
  }, [baris, cari]);

  // Lowongan ditutup disembunyikan secara bawaan (M1) — aturan bersama `pisahLowongan()`.
  const { dibuka, ditutup } = pisahLowongan(tersaring);

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <IconCari className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari lowongan, jenjang, posisi, atau departemen…"
            aria-label="Cari lowongan"
            className={`${KELAS_ISIAN} w-full pl-9`}
          />
        </div>
        <button type="button" onClick={() => setBaru(true)} className={kelasTombol('utama', 'sedang')}>
          Buka lowongan baru
        </button>
      </div>

      {baris.length === 0 ? (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-12 text-center text-meta text-tinta-redup">
          Belum ada lowongan. Buka satu lewat tombol “Buka lowongan baru”.
        </div>
      ) : tersaring.length === 0 ? (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-white p-12 text-center text-meta text-tinta-redup">
          Tidak ada lowongan yang cocok dengan “{cari}”.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
          {[...dibuka, ...(tampilDitutup ? ditutup : [])].map((b, i) => (
            <Fragment key={b.id}>
              {tampilDitutup && i === dibuka.length && (
                <div className="col-span-full mt-2 flex flex-wrap items-baseline gap-x-2">
                  <span className="text-label font-semibold uppercase tracking-label text-soil">Lowongan ditutup</span>
                  <span className="text-meta text-tinta-redup">
                    Tidak muncul di pilihan posisi, saringan, maupun daftar Dokumen.
                  </span>
                </div>
              )}
              <KartuLowongan b={b} />
            </Fragment>
          ))}
        </div>
      )}

      {ditutup.length > 0 && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setTampilDitutup((v) => !v)}
            aria-expanded={tampilDitutup}
            className="rounded-lg px-3 py-1.5 text-meta text-zinc-600 hover:bg-zinc-100"
          >
            {tampilDitutup ? (
              <span className="font-medium text-brand-700">Sembunyikan lowongan ditutup</span>
            ) : (
              <>
                {ditutup.length} lowongan ditutup tidak ditampilkan ·{' '}
                <span className="font-medium text-brand-700">Tampilkan</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Lamaran tanpa lowongan (26 Oktober 2026, keputusan A3) — satu baris
          tautan ke Progress rekrutmen, tempat memetakannya. Menggantikan kotak
          "Ketikan lama yang belum masuk daftar", yang menyuruh menjalankan
          `posisi:rapikan` di terminal — perintah yang membuat lowongan dari
          ketikan, bertentangan dengan keputusan 31 Agustus 2026. */}
      {jumlahBelumDipetakan > 0 && (
        <p className="mt-5 text-meta text-tinta-redup">
          <span className="tabular-nums font-semibold text-tinta">{jumlahBelumDipetakan}</span> lamaran belum dipetakan ke
          lowongan ·{' '}
          <Link href={`/hrd/lamaran?posisi=${POSISI_BELUM_DIPETAKAN}`} className={KELAS_TAUTAN}>
            Lihat di Progress rekrutmen
          </Link>
        </p>
      )}

      {baru && (
        <BukaLowonganBaru
          departemen={departemen}
          tutup={() => setBaru(false)}
          selesai={(id) => router.push(`/hrd/pengaturan-lowongan/${id}`)}
        />
      )}
    </>
  );
}

/** Satu lowongan sebagai kartu ringkas (mockup `PL-Lowongan-Ditutup`). */
function KartuLowongan({ b }: { b: BarisLowongan }) {
  const ditutup = b.status === 'DITUTUP';
  const tesMati = b.paket.some((p) => !p.aktif);
  return (
    <div
      className={`flex flex-col gap-2.5 rounded-xl border p-4 ${
        ditutup ? 'border-zinc-200 bg-zinc-50' : 'border-zinc-200 bg-white shadow-kartu'
      }`}
    >
      <div>
        <h3 className={`text-dasar font-semibold leading-snug ${ditutup ? 'text-zinc-700' : 'text-tinta'}`}>{b.nama}</h3>
        <p className="mt-0.5 text-meta text-tinta-redup">
          {[
            b.departemen ?? 'departemen belum dipilih',
            ditutup
              ? b.closeAt
                ? `ditutup ${tanggalTampil(b.closeAt)}`
                : 'ditutup'
              : b.openAt
                ? `dibuka sejak ${tanggalTampil(b.openAt)}`
                : 'tanpa tanggal buka',
          ].join(' · ')}
        </p>
      </div>

      {!ditutup && (
        <div className="flex flex-wrap gap-1.5">
          {b.status !== 'BUKA' && (
            <span className={`${chip} ${b.status === 'LEWAT_TANGGAL' ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-zinc-600'}`}>
              {LABEL_STATUS_LOWONGAN[b.status]}
            </span>
          )}
          {b.prescreening.dipakai && (
            <span className={`${chip} bg-brand-100 text-brand-800`}>
              Prescreening lewat {b.prescreening.mode === 'WHATSAPP' ? 'WA' : 'aplikasi'}
            </span>
          )}
          {b.prescreening.dipakai && b.prescreening.tanpaTemplate && (
            <span className={`${chip} bg-amber-100 text-amber-800`}>template WA belum ada</span>
          )}
          <span className={`${chip} ${b.paket.length ? 'bg-brand-100 text-brand-800' : 'bg-zinc-100 text-zinc-600'}`}>
            {b.paket.length ? `Psikotes ${b.paket.length} tes` : 'Tanpa psikotes'}
          </span>
          {tesMati && <span className={`${chip} bg-amber-100 text-amber-800`}>ada tes dimatikan</span>}
          {b.ujian.length > 0 && <span className={`${chip} bg-brand-100 text-brand-800`}>Tes teknis</span>}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5">
        {ditutup ? (
          b.berjalan > 0 ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className={`${chip} bg-amber-100 text-amber-800`}>{b.berjalan} kandidat masih berjalan</span>
              <Link href={`/hrd/lamaran?posisi=${encodeURIComponent(b.id)}`} className={`text-meta ${KELAS_TAUTAN}`}>
                Lihat di Progress rekrutmen
              </Link>
            </span>
          ) : (
            <span className="text-meta text-tinta-redup">Tidak ada kandidat berjalan</span>
          )
        ) : (
          <span className="text-meta text-tinta-redup">
            <span className="tabular-nums">{b.berjalan}</span> kandidat berjalan
          </span>
        )}
        <Link href={`/hrd/pengaturan-lowongan/${b.id}`} className={kelasTombol('sekunder')}>
          Rincian lowongan
        </Link>
      </div>
    </div>
  );
}

/**
 * Pop-up "Buka lowongan baru" (K-L): jenjang + posisi (wajib — keduanya
 * menyusun namanya) + departemen. Sisanya diatur di Rincian lowongan, yang
 * langsung dibuka sesudah tersimpan.
 */
function BukaLowonganBaru({
  departemen,
  tutup,
  selesai,
}: {
  departemen: DepartemenPilihan[];
  tutup: () => void;
  selesai: (id: string) => void;
}) {
  const [jabatan, setJabatan] = useState('');
  const [posisi, setPosisi] = useState('');
  const [departemenId, setDepartemenId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nama = namaLowongan(jabatan, posisi);

  async function simpan() {
    if (!nama) return setError('Jenjang jabatan dan posisi wajib diisi.');
    setBusy(true);
    setError(null);
    const res = await fetchAman('/api/hrd/lowongan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jabatan: jabatan.trim(), posisi: posisi.trim() }),
    });
    if (!res) {
      setBusy(false);
      return setError(PESAN_KONEKSI_SIMPAN);
    }
    const json = await res.json().catch(() => ({}));
    const dibuat = (json as { posisi?: { id?: string; updatedAt?: string } }).posisi;
    if (!res.ok || !dibuat?.id) {
      setBusy(false);
      return setError((json as { message?: string }).message ?? 'Lowongan gagal dibuat.');
    }
    if (departemenId) {
      // RINCI menulis ulang jenjang & posisi apa adanya, jadi keduanya ikut;
      // kalau gagal, lowongannya tetap terbentuk dan Rincian tetap dibuka.
      await fetch(`/api/hrd/lowongan/${dibuat.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'RINCI',
          diubahPada: dibuat.updatedAt ?? null,
          jabatan: jabatan.trim(),
          posisi: posisi.trim(),
          openAt: null,
          closeAt: null,
          kuota: null,
          departemenId,
        }),
      }).catch(() => null);
    }
    selesai(dibuat.id);
  }

  return (
    <Modal
      tutup={tutup}
      judul="Buka lowongan baru"
      keterangan="Prescreening, SoW, psikotes, tes teknis, user, masa buka, dan anggaran diatur di Rincian lowongan sesudahnya."
      kaki={
        <>
          <button type="button" onClick={tutup} className={tombolJendelaKecil('sekunder')}>
            Batal
          </button>
          <button type="button" onClick={() => void simpan()} disabled={!nama || busy} className={tombolJendelaKecil('utama')}>
            {busy ? 'Menyimpan…' : 'Buka & atur rincian'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className={`block ${KELAS_LABEL_JENDELA}`}>
              Jenjang jabatan <span className="text-jendela-merah">*</span>
            </span>
            <input
              list="daftar-jenjang-baru"
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              placeholder="Internship / Magang"
              maxLength={80}
              className={`${KELAS_ISIAN_JENDELA} mt-1 w-full`}
            />
          </label>
          <label className="block">
            <span className={`block ${KELAS_LABEL_JENDELA}`}>
              Posisi <span className="text-jendela-merah">*</span>
            </span>
            <input
              value={posisi}
              onChange={(e) => setPosisi(e.target.value)}
              placeholder="Data Analyst"
              maxLength={120}
              className={`${KELAS_ISIAN_JENDELA} mt-1 w-full`}
            />
          </label>
        </div>
        {/* Nama hasil hitungan diperlihatkan sebelum disimpan — inilah yang
            dicocokkan dengan ketikan posisi di subjek email lamaran. */}
        <p className="rounded-lg border border-jendela-garis-kartu bg-jendela-latar px-3 py-2 text-isi">
          <span className={`block ${KELAS_LABEL_JENDELA}`}>Nama lowongan</span>
          <span className={nama ? 'font-bold text-jendela-teks' : 'text-zinc-400'}>{nama ?? 'terisi sendiri dari jenjang + posisi'}</span>
        </p>
        <div>
          <span className={`block ${KELAS_LABEL_JENDELA}`}>Departemen</span>
          <PilihDepartemen id="baru-departemen" daftar={departemen} nilai={departemenId} ubah={setDepartemenId} />
        </div>
        {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-meta text-jendela-merah">{error}</p>}
      </div>
      <datalist id="daftar-jenjang-baru">
        {JENJANG_JABATAN.map((j) => (
          <option key={j} value={j} />
        ))}
      </datalist>
    </Modal>
  );
}
