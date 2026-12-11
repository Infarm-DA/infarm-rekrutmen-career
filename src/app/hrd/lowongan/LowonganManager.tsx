'use client';

import { tombolJendela, tombolJendelaKecil, KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA } from '@/app/hrd/_ui/PolaJendela';
import { BagianHalaman, KELAS_KARTU_HALAMAN, KosongHalaman } from '@/app/hrd/_ui/PolaHalaman';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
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
  /** Dibuat dalam 24 jam terakhir. */
  baru: boolean;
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

/** Lencana kartu: 11px, 600, padding 2×9 (mockup H-06 `.lc`). */
const chip = 'inline-flex items-center whitespace-nowrap rounded-full px-[9px] py-0.5 text-label leading-[18px] font-semibold';
const CHIP_HIJAU = 'bg-jendela-hijau-muda text-jendela-hijau';
const CHIP_ABU = 'bg-jendela-garis-bagian text-jendela-isi';
const CHIP_AMBER = 'bg-jendela-amber-muda text-jendela-amber-tua';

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
  const [bukaTanpa, setBukaTanpa] = useState(false);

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

  // Tiga kelompok (mockup H-06 Pilihan A, 28 November 2026). Hanya mengelompokkan
  // angka yang sudah dihitung server — tidak ada aturan baru.
  // "Perlu dilengkapi" = aturan yang sama dengan kotak lama "punya soal
  // prescreening tapi belum punya template WhatsApp" (pelamarnya tertahan di Lolos CV).
  const perluLengkap = (b: BarisLowongan) => b.prescreening.tanpaTemplate && b.prescreening.judul.length > 0;
  // Lowongan yang BARU dibuat (≤ 24 jam) tampil paling atas (review HRD 9 Desember
  // 2026): tanpa kandidat ia jatuh ke kelompok terlipat "Tanpa kandidat berjalan",
  // dan HRD yang baru membuatnya tidak menemukannya lagi untuk dilengkapi.
  const baruDibuat = dibuka.filter((b) => b.baru);
  const perlu = dibuka.filter((b) => !b.baru && perluLengkap(b));
  // Urut kandidat berjalan terbanyak; yang sama tetap dalam urutan nama (sort stabil).
  const berjalan = dibuka.filter((b) => !b.baru && !perluLengkap(b) && b.berjalan > 0).sort((x, y) => y.berjalan - x.berjalan);
  const tanpa = dibuka.filter((b) => !b.baru && !perluLengkap(b) && b.berjalan === 0);
  // Kelompok terlipat ikut terbuka selama ada pencarian — yang cocok tidak boleh tersembunyi.
  const mencari = cari.trim() !== '';
  const tanpaTerbuka = bukaTanpa || mencari;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-[520px]">
          <IconCari className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-jendela-samar" />
          <input
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari lowongan, jenjang, posisi, atau departemen…"
            aria-label="Cari lowongan"
            className={`${KELAS_ISIAN_JENDELA} w-full pl-9`}
          />
        </div>
        <button type="button" onClick={() => setBaru(true)} className={tombolJendela('utama')}>
          Buka lowongan baru
        </button>
      </div>

      {baris.length === 0 ? (
        <div className={`${KELAS_KARTU_HALAMAN} mt-6`}>
          <KosongHalaman>Belum ada lowongan. Buka satu lewat tombol “Buka lowongan baru”.</KosongHalaman>
        </div>
      ) : tersaring.length === 0 ? (
        <div className={`${KELAS_KARTU_HALAMAN} mt-6`}>
          <KosongHalaman>Tidak ada lowongan yang cocok dengan “{cari}”.</KosongHalaman>
        </div>
      ) : (
        <>
          {baruDibuat.length > 0 && (
            <BagianHalaman skala="s05" judul="Baru dibuat" kanan={<span>{baruDibuat.length} lowongan · lengkapi di Rincian</span>}>
              <KisiKartu daftar={baruDibuat} />
            </BagianHalaman>
          )}
          {perlu.length > 0 && (
            <BagianHalaman
              skala="s05"
              judul="Perlu dilengkapi"
              kanan={
                <span>
                  <b className="font-bold text-jendela-kurang">{perlu.length}</b> lowongan
                </span>
              }
            >
              <KisiKartu daftar={perlu} perlu />
            </BagianHalaman>
          )}
          {berjalan.length > 0 && (
            <BagianHalaman
              skala="s05"
              judul="Berjalan"
              kanan={
                <span>
                  <b className="font-bold text-jendela-teks">{berjalan.length}</b> lowongan · urut menurut kandidat berjalan
                </span>
              }
            >
              <KisiKartu daftar={berjalan} />
            </BagianHalaman>
          )}
          {tanpa.length > 0 && (
            <BagianHalaman skala="s05" judul="Tanpa kandidat berjalan" kanan={<span>{tanpa.length} lowongan</span>}>
              {tanpaTerbuka ? (
                <>
                  {!mencari && (
                    <button type="button" onClick={() => setBukaTanpa(false)} aria-expanded className={`${tombolJendela('sekunder')} mb-3`}>
                      ▾ Sembunyikan {tanpa.length} lowongan
                    </button>
                  )}
                  <KisiKartu daftar={tanpa} />
                </>
              ) : (
                <div className={`${KELAS_KARTU_HALAMAN} px-6 py-5`}>
                  <button type="button" onClick={() => setBukaTanpa(true)} aria-expanded={false} className={tombolJendela('sekunder')}>
                    ▸ Tampilkan {tanpa.length} lowongan
                  </button>
                </div>
              )}
            </BagianHalaman>
          )}
          {tampilDitutup && ditutup.length > 0 && (
            <BagianHalaman
              skala="s05"
              judul="Lowongan ditutup"
              inti="Tidak muncul di pilihan posisi, saringan, maupun daftar Dokumen."
              kanan={<span>{ditutup.length} lowongan</span>}
            >
              <KisiKartu daftar={ditutup} />
            </BagianHalaman>
          )}
        </>
      )}

      {ditutup.length > 0 && (
        <p className="m-0 mt-5 text-meta text-jendela-abu">
          {tampilDitutup ? (
            <button type="button" onClick={() => setTampilDitutup(false)} aria-expanded className="text-jendela-hijau hover:underline">
              Sembunyikan lowongan ditutup
            </button>
          ) : (
            <>
              {ditutup.length} lowongan ditutup tidak ditampilkan ·{' '}
              <button type="button" onClick={() => setTampilDitutup(true)} aria-expanded={false} className="text-jendela-hijau hover:underline">
                Tampilkan
              </button>
            </>
          )}
        </p>
      )}

      {/* Lamaran tanpa lowongan (26 Oktober 2026, keputusan A3) — satu baris
          tautan ke Progress rekrutmen, tempat memetakannya. Menggantikan kotak
          "Ketikan lama yang belum masuk daftar", yang menyuruh menjalankan
          `posisi:rapikan` di terminal — perintah yang membuat lowongan dari
          ketikan, bertentangan dengan keputusan 31 Agustus 2026. */}
      {jumlahBelumDipetakan > 0 && (
        <p className="m-0 mt-4 text-meta text-jendela-abu">
          <span className="tabular-nums">{jumlahBelumDipetakan}</span> lamaran belum dipetakan ke lowongan ·{' '}
          <Link href={`/hrd/lamaran?posisi=${POSISI_BELUM_DIPETAKAN}`} className="text-jendela-hijau underline hover:text-jendela-hijau-sentuh">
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

/** Kisi kartu satu kelompok: empat kolom di 1440, celah 14px (mockup H-06). */
function KisiKartu({ daftar, perlu = false }: { daftar: BarisLowongan[]; perlu?: boolean }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
      {daftar.map((b) => (
        <KartuLowongan key={b.id} b={b} perlu={perlu} />
      ))}
    </div>
  );
}

/**
 * Satu lowongan sebagai kartu ringkas (mockup H-06, 28 November 2026 — dulu
 * `PL-Lowongan-Ditutup`). Isinya tidak berubah; yang berubah bentuknya.
 * `perlu` = kelompok "Perlu dilengkapi": garis kiri jingga + satu kalimat sebabnya.
 */
function KartuLowongan({ b, perlu }: { b: BarisLowongan; perlu: boolean }) {
  const ditutup = b.status === 'DITUTUP';
  const tesMati = b.paket.some((p) => !p.aktif);
  return (
    <div
      className={`flex flex-col rounded-xl border border-jendela-garis-kartu px-4 py-3.5 ${
        ditutup ? 'bg-jendela-panel' : 'bg-white'
      } ${perlu ? 'border-l-[3px] border-l-jendela-kurang' : ''}`}
    >
      <h3 className="m-0 font-sans text-dasar font-semibold leading-5 text-jendela-teks">{b.nama}</h3>
      <p className="m-0 text-meta text-jendela-abu">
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

      {!ditutup && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {b.status !== 'BUKA' && (
            <span className={`${chip} ${b.status === 'LEWAT_TANGGAL' ? CHIP_AMBER : CHIP_ABU}`}>
              {LABEL_STATUS_LOWONGAN[b.status]}
            </span>
          )}
          {b.prescreening.dipakai && (
            <span className={`${chip} ${CHIP_HIJAU}`}>
              Prescreening lewat {b.prescreening.mode === 'WHATSAPP' ? 'WA' : 'aplikasi'}
            </span>
          )}
          {b.prescreening.dipakai && b.prescreening.tanpaTemplate && (
            <span className={`${chip} ${CHIP_AMBER}`}>template WA belum ada</span>
          )}
          <span className={`${chip} ${b.paket.length ? CHIP_HIJAU : CHIP_ABU}`}>
            {b.paket.length ? `Psikotes ${b.paket.length} tes` : 'Tanpa psikotes'}
          </span>
          {tesMati && <span className={`${chip} ${CHIP_AMBER}`}>ada tes dimatikan</span>}
          {b.ujian.length > 0 && <span className={`${chip} ${CHIP_HIJAU}`}>Tes teknis</span>}
        </div>
      )}

      {perlu && (
        <p className="m-0 mt-1.5 text-meta text-jendela-kurang">Punya soal prescreening tapi belum punya template WhatsApp.</p>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
        {ditutup ? (
          b.berjalan > 0 ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className={`${chip} ${CHIP_AMBER}`}>{b.berjalan} kandidat masih berjalan</span>
              <Link href={`/hrd/lamaran?posisi=${encodeURIComponent(b.id)}`} className={`text-meta ${KELAS_TAUTAN}`}>
                Lihat di Progress rekrutmen
              </Link>
            </span>
          ) : (
            <span className="text-meta text-jendela-samar">Tidak ada kandidat berjalan</span>
          )
        ) : (
          <span className={`text-meta ${b.berjalan > 0 ? 'text-jendela-abu' : 'text-jendela-samar'}`}>
            <span className="tabular-nums">{b.berjalan}</span> kandidat berjalan
          </span>
        )}
        <Link
          href={`/hrd/pengaturan-lowongan/${b.id}`}
          className="inline-flex items-center whitespace-nowrap rounded-lg border border-jendela-garis-isian bg-white px-2.5 py-[5px] text-isi font-semibold text-jendela-teks transition hover:bg-jendela-panel"
        >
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
