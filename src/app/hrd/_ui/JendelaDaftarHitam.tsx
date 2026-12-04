'use client';

import { useEffect, useState } from 'react';
import Modal, { KepalaModal } from './Modal';
import { KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA } from './PolaJendela';
import {
  ALASAN_DAFTAR_HITAM,
  BERLAKU_BAWAAN,
  BERLAKU_DAFTAR_HITAM,
  hitungBerlakuSampai,
  kalimatSimpanDaftarHitam,
  KALIMAT_MINIMAL_IDENTITAS,
  KALIMAT_TANPA_BATAS,
  periksaIsianDaftarHitam,
  type BerlakuDaftarHitam,
} from '@/lib/daftar-hitam';

/**
 * Jendela "Masukkan ke blacklist" (putaran 4, mockup TambahDaftarHitam). Dari kandidat (lamaranId) = SEMUA HRD sejak K2 (4 Desember 2026); tambah manual & Ubah dari Pengaturan = admin.
 * Dari menu ⋯ / Detail kandidat: isian terisi dari lamaran (GET /api/hrd/daftar-hitam?lamaran=);
 * dari Pengaturan → Daftar hitam: diketik manual, atau "Ubah" satu entri. Kandidat TIDAK
 * pindah tab dan tidak diberi tahu. Pemeriksanya `periksaIsianDaftarHitam()` — sama dengan route.
 */

export type IsianAlasanDh = { alasan: string; catatan: string; berlaku: BerlakuDaftarHitam };
export const ISIAN_ALASAN_AWAL: IsianAlasanDh = { alasan: 'MANTAN_KARYAWAN', catatan: '', berlaku: BERLAKU_BAWAAN };

const TGL = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
export const tulisSampai = (b: BerlakuDaftarHitam) => {
  const d = hitungBerlakuSampai(b, new Date());
  return d ? TGL.format(d) : null;
};

/**
 * Alasan · Catatan · Berlaku — dipakai jendela ini DAN bagian "Masukkan juga ke daftar
 * hitam" di jendela Tidak lolos (mockup TidakLolosDaftarHitam). "Tanpa batas" hanya untuk
 * mantan karyawan: tombolnya mati untuk alasan lain, dan pilihan itu dilepas kalau alasan diganti.
 */
export function IsianAlasanDaftarHitam({
  x,
  ubah,
  idAwal,
  labelAlasan = 'Alasan',
  placeholderCatatan = 'mis. diberhentikan Maret 2025, divisi …',
  urutAlasan,
}: {
  x: IsianAlasanDh;
  ubah: (x: IsianAlasanDh) => void;
  idAwal: string;
  labelAlasan?: string;
  placeholderCatatan?: string;
  /** Urutan pilihan alasan (jendela Tidak lolos mendahulukan Kecurangan saat tes). */
  urutAlasan?: readonly string[];
}) {
  const daftar = urutAlasan ? urutAlasan.map((k) => ALASAN_DAFTAR_HITAM.find((a) => a.kode === k)!).filter(Boolean) : ALASAN_DAFTAR_HITAM;
  return (
    <>
      <div>
        <label className={KELAS_LABEL_JENDELA} htmlFor={`${idAwal}-alasan`}>
          {labelAlasan}
        </label>
        <select
          id={`${idAwal}-alasan`}
          value={x.alasan}
          onChange={(e) => ubah({ ...x, alasan: e.target.value, berlaku: x.berlaku === 'TANPA' && e.target.value !== 'MANTAN_KARYAWAN' ? BERLAKU_BAWAAN : x.berlaku })}
          className={`${KELAS_ISIAN_JENDELA} w-full`}
        >
          {daftar.map((a) => (
            <option key={a.kode} value={a.kode}>
              {a.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={KELAS_LABEL_JENDELA} htmlFor={`${idAwal}-catatan`}>
          Catatan (wajib untuk Lainnya)
        </label>
        <input
          id={`${idAwal}-catatan`}
          value={x.catatan}
          onChange={(e) => ubah({ ...x, catatan: e.target.value })}
          placeholder={placeholderCatatan}
          className={`${KELAS_ISIAN_JENDELA} w-full`}
        />
      </div>
      <div>
        <span className={KELAS_LABEL_JENDELA}>Berlaku</span>
        <div role="radiogroup" aria-label="Berlaku" className="inline-flex overflow-hidden rounded-lg border border-zinc-300">
          {BERLAKU_DAFTAR_HITAM.map((b, i) => {
            const aktif = x.berlaku === b.kode;
            const mati = b.kode === 'TANPA' && x.alasan !== 'MANTAN_KARYAWAN';
            return (
              <button
                key={b.kode}
                type="button"
                role="radio"
                aria-checked={aktif}
                disabled={mati}
                onClick={() => ubah({ ...x, berlaku: b.kode })}
                className={`px-3.5 py-[7px] text-isi transition ${i > 0 ? 'border-l border-zinc-300' : ''} ${
                  aktif ? 'bg-brand-100 font-semibold text-brand-700' : 'bg-white text-jendela-teks hover:bg-zinc-50'
                } disabled:cursor-not-allowed disabled:text-zinc-400 disabled:hover:bg-white`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
        <p className="m-0 mt-1.5 text-meta text-jendela-abu">{KALIMAT_TANPA_BATAS}</p>
      </div>
    </>
  );
}

export type AwalDaftarHitam = {
  id?: string;
  nama: string;
  email: string;
  nomor: string;
  nik: string;
} & Partial<IsianAlasanDh>;

export default function JendelaDaftarHitam({
  lamaranId = null,
  awal = null,
  tutup,
  selesai,
}: {
  /** Dari menu ⋯ / Detail kandidat — isian dibaca server dari lamaran ini. */
  lamaranId?: string | null;
  /** Dari Pengaturan: null = tambah manual; berisi = "Ubah". */
  awal?: AwalDaftarHitam | null;
  tutup: () => void;
  selesai: (kabar: string) => void;
}) {
  const [id, setId] = useState({ nama: awal?.nama ?? '', email: awal?.email ?? '', nomor: awal?.nomor ?? '', nik: awal?.nik ?? '' });
  const [x, setX] = useState<IsianAlasanDh>({
    alasan: awal?.alasan ?? ISIAN_ALASAN_AWAL.alasan,
    catatan: awal?.catatan ?? '',
    berlaku: awal?.berlaku ?? BERLAKU_BAWAAN,
  });
  const [memuat, setMemuat] = useState(Boolean(lamaranId));
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    if (!lamaranId) return;
    let batal = false;
    void fetch(`/api/hrd/daftar-hitam?lamaran=${encodeURIComponent(lamaranId)}`)
      .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) }))
      .then(({ ok, j }) => {
        if (batal) return;
        setMemuat(false);
        if (!ok) return setGalat(j.message ?? 'Data kandidat tidak terbaca.');
        setId({ nama: j.isian.nama ?? '', email: j.isian.email ?? '', nomor: j.isian.nomor ?? '', nik: j.isian.nik ?? '' });
      })
      .catch(() => !batal && (setMemuat(false), setGalat('Jaringan terputus. Coba lagi.')));
    return () => {
      batal = true;
    };
  }, [lamaranId]);

  const masalah = periksaIsianDaftarHitam({ ...id, ...x });
  const kalimat = kalimatSimpanDaftarHitam({
    email: id.email.trim() !== '',
    nomor: id.nomor.trim() !== '',
    nik: id.nik.trim() !== '',
    berlaku: x.berlaku,
    sampai: tulisSampai(x.berlaku),
  });

  async function simpan() {
    setSedang(true);
    setGalat(null);
    const res = await fetch('/api/hrd/daftar-hitam', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        awal?.id ? { action: 'UBAH', id: awal.id, ...id, ...x } : { action: 'TAMBAH', ...id, ...x, lamaranId },
      ),
    }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) : {};
    setSedang(false);
    if (!res?.ok) return setGalat(j.message ?? 'Gagal menyimpan. Coba lagi.');
    selesai(awal?.id ? `Entri blacklist ${id.nama} tersimpan.` : `${id.nama} dimasukkan ke blacklist.`);
  }

  const kotak = `${KELAS_ISIAN_JENDELA} w-full`;
  return (
    <Modal tutup={tutup} lebar="daftar" label="Masukkan ke blacklist" tahan={sedang}>
      <KepalaModal
        judul={awal?.id ? 'Ubah entri blacklist' : 'Masukkan ke blacklist'}
        keterangan={lamaranId ? 'Dari menu ⋯ kandidat: data terisi otomatis.' : awal?.id ? 'Entri yang sudah ada.' : 'Dari Pengaturan: diketik manual.'}
        tutup={tutup}
      />
      <div className="flex flex-col gap-4 px-7 py-5">
        {memuat ? (
          <p className="m-0 text-isi text-jendela-abu">Membaca data kandidat…</p>
        ) : (
          <>
            <div>
              <label className={KELAS_LABEL_JENDELA} htmlFor="dh-nama">
                Nama
              </label>
              <input id="dh-nama" value={id.nama} onChange={(e) => setId({ ...id, nama: e.target.value })} className={kotak} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={KELAS_LABEL_JENDELA} htmlFor="dh-email">
                  Email
                </label>
                <input id="dh-email" value={id.email} onChange={(e) => setId({ ...id, email: e.target.value })} placeholder="boleh kosong" className={kotak} />
              </div>
              <div>
                <label className={KELAS_LABEL_JENDELA} htmlFor="dh-nomor">
                  Nomor HP
                </label>
                <input id="dh-nomor" value={id.nomor} onChange={(e) => setId({ ...id, nomor: e.target.value })} placeholder="boleh kosong" className={kotak} />
              </div>
              <div>
                <label className={KELAS_LABEL_JENDELA} htmlFor="dh-nik">
                  NIK
                </label>
                <input id="dh-nik" value={id.nik} onChange={(e) => setId({ ...id, nik: e.target.value })} placeholder="boleh kosong" inputMode="numeric" className={kotak} />
              </div>
            </div>
            <p className="m-0 -mt-2 text-meta text-jendela-abu">{KALIMAT_MINIMAL_IDENTITAS}</p>
            <IsianAlasanDaftarHitam x={x} ubah={setX} idAwal="dh" />
            {galat && <p className="m-0 text-meta text-jendela-merah">{galat}</p>}
          </>
        )}
      </div>
      <div className="flex items-center gap-3 border-t border-jendela-garis-kepala bg-zinc-50 px-7 py-3.5">
        <span className="flex-1 text-meta text-jendela-abu" role="status">
          {!memuat && (masalah.length > 0 ? <span className="text-jendela-merah">{masalah[0]}</span> : kalimat)}
        </span>
        <button
          type="button"
          onClick={tutup}
          disabled={sedang}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-[9px] text-isi text-jendela-teks transition hover:bg-zinc-50"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={() => void simpan()}
          disabled={sedang || memuat || masalah.length > 0}
          className="rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-45"
        >
          {sedang ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </Modal>
  );
}
