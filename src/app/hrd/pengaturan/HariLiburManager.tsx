'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Modal from '../_ui/Modal';
import { KepalaModal } from '../_ui/Modal';
import Penegasan from '../_ui/Penegasan';
import { KELAS_CENTANG_JENDELA, KELAS_ISIAN_JENDELA, KELAS_LABEL_JENDELA } from '../_ui/PolaJendela';
import {
  JENIS_LIBUR,
  LABEL_JENIS_LIBUR,
  akhirPekan,
  jenisSah,
  kalimatTanggalKembar,
  namaHariLibur,
  periksaIsianLibur,
  ringkasanIsianLibur,
  sebutanSumber,
  tulisTanggalLibur,
  tulisTanggalPendek,
  type JenisLibur,
} from '@/lib/hari-libur';

/**
 * Pengaturan → Hari libur (fitur #8, 3 Desember 2026). Bentuknya PERSIS mockup
 * `mockup-hari-libur/Main` (halaman) dan `TambahHariLibur` (jendela; "Ubah" =
 * jendela yang sama berjudul "Ubah hari libur"). Pemeriksa isian
 * `periksaIsianLibur()` sama dengan route; route yang menjaga hak admin.
 */
export type BarisHariLibur = {
  id: string;
  tanggal: string;
  jenis: string;
  nama: string | null;
  kantorMasuk: boolean;
  sumber: string | null;
  asal: string;
};

const LENCANA_JENIS: Record<JenisLibur, string> = {
  NASIONAL: 'bg-jendela-hijau-muda text-jendela-hijau',
  CUTI_BERSAMA: 'bg-soil-100 text-soil-600',
  LIBUR_KANTOR: 'bg-zinc-100 text-zinc-700',
};
const PIL = 'rounded-full px-2.5 py-[3px] text-meta';
const TH = 'border-b border-jendela-garis-kepala px-3.5 py-2.5 text-left text-label font-semibold uppercase tracking-label text-jendela-abu';
const TD = 'border-b border-zinc-100 px-3.5 py-3 align-middle text-dasar text-jendela-teks';
const TOMBOL_UBAH = 'rounded-lg border border-jendela-garis-tutup bg-white px-3 py-1.5 text-isi text-jendela-teks transition hover:bg-jendela-latar';
const TOMBOL_HAPUS = 'rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-isi text-rose-700 transition hover:bg-rose-50';

type Isian = { id: string | null; tanggal: string; jenis: JenisLibur; nama: string; sumber: string; kantorMasuk: boolean };

export function HariLiburManager({
  baris,
  bolehUbah,
  hariIni,
  tahunAwal,
  bukaTambah,
  terakhir,
}: {
  baris: BarisHariLibur[];
  bolehUbah: boolean;
  hariIni: string;
  tahunAwal: string | null;
  bukaTambah: boolean;
  terakhir: string | null;
}) {
  const router = useRouter();
  const perTahun = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of baris) m.set(b.tanggal.slice(0, 4), (m.get(b.tanggal.slice(0, 4)) ?? 0) + 1);
    return m;
  }, [baris]);
  const tahunIni = hariIni.slice(0, 4);
  const [tahun, setTahun] = useState<string>(
    () => tahunAwal ?? (perTahun.has(tahunIni) ? tahunIni : ([...perTahun.keys()].sort().at(-1) ?? tahunIni)),
  );
  // Tahun yang diminta (pengingat "Isi hari libur 2028") tetap punya pil walau belum ada barisnya.
  const daftarTahun = useMemo(() => [...new Set([...perTahun.keys(), tahun])].sort(), [perTahun, tahun]);
  const tampil = baris.filter((b) => b.tanggal.startsWith(`${tahun}-`));

  const kosong = (): Isian => ({ id: null, tanggal: '', jenis: 'NASIONAL', nama: '', sumber: '', kantorMasuk: false });
  const [isian, setIsian] = useState<Isian | null>(() => (bukaTambah ? kosong() : null));
  const [hapus, setHapus] = useState<BarisHariLibur | null>(null);
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  async function kirim(body: Record<string, unknown>): Promise<boolean> {
    setSedang(true);
    setGalat(null);
    const res = await fetch('/api/hrd/hari-libur', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSedang(false);
    if (!res?.ok) {
      setGalat(json.message ?? 'Gagal menyimpan. Coba lagi.');
      return false;
    }
    router.refresh();
    return true;
  }

  return (
    <section className="overflow-hidden rounded-xl border border-jendela-garis-kepala bg-white shadow">
      <div className="flex flex-wrap items-center gap-3 border-b border-jendela-garis-bagian px-5 py-4">
        <div>
          <h2 className="m-0 font-sans text-[15px] font-semibold text-jendela-teks">Hari libur</h2>
          <p className="m-0 mt-1 text-isi text-jendela-abu">
            Tanggal di sini tidak dihitung sebagai hari kerja di Laporan, halaman Kandidat, dan tombol cepat jadwal.
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="mr-1 text-meta text-jendela-abu">Tahun</span>
          {daftarTahun.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTahun(t)}
              aria-pressed={t === tahun}
              className={`rounded-full border px-3 py-1.5 text-meta ${
                t === tahun ? 'border-jendela-hijau bg-jendela-hijau-muda font-semibold text-jendela-hijau' : 'border-jendela-garis-isian bg-white text-jendela-teks'
              }`}
            >
              {t} · {perTahun.get(t) ?? 0}
            </button>
          ))}
          {bolehUbah && (
            <button
              type="button"
              onClick={() => {
                setGalat(null);
                setIsian(kosong());
              }}
              className="ml-3 rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh"
            >
              + Tambah hari libur
            </button>
          )}
        </div>
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={TH}>Tanggal</th>
            <th className={TH}>Hari</th>
            <th className={TH}>Jenis</th>
            <th className={TH}>Nama</th>
            <th className={TH}>Kantor</th>
            <th className={TH}>Sumber</th>
            {bolehUbah && <th className={`${TH} !text-right`}>Tindakan</th>}
          </tr>
        </thead>
        <tbody>
          {tampil.length === 0 && (
            <tr>
              <td colSpan={bolehUbah ? 7 : 6} className={`${TD} text-jendela-samar`}>
                Belum ada hari libur untuk {tahun}.
              </td>
            </tr>
          )}
          {tampil.map((b) => {
            const jenis: JenisLibur = jenisSah(b.jenis) ? b.jenis : 'LIBUR_KANTOR';
            return (
              <tr key={b.id}>
                <td className={TD}>{tulisTanggalLibur(b.tanggal)}</td>
                <td className={`${TD} ${akhirPekan(b.tanggal) ? '!text-jendela-samar' : ''}`}>{namaHariLibur(b.tanggal)}</td>
                <td className={TD}>
                  <span className={`${PIL} ${LENCANA_JENIS[jenis]}`}>{LABEL_JENIS_LIBUR[jenis]}</span>
                </td>
                <td className={`${TD} ${b.nama ? '' : '!text-jendela-samar'}`}>{b.nama ?? '— belum diisi'}</td>
                <td className={TD}>
                  {jenis === 'CUTI_BERSAMA' && b.kantorMasuk ? <span className={`${PIL} bg-orange-50 text-orange-800`}>Kantor masuk</span> : 'Libur'}
                </td>
                <td className={`${TD} !text-jendela-abu`} title={b.sumber ?? undefined}>
                  {sebutanSumber(b)}
                </td>
                {bolehUbah && (
                  <td className={`${TD} whitespace-nowrap text-right`}>
                    <button
                      type="button"
                      className={TOMBOL_UBAH}
                      onClick={() => {
                        setGalat(null);
                        setIsian({ id: b.id, tanggal: b.tanggal, jenis, nama: b.nama ?? '', sumber: b.sumber ?? '', kantorMasuk: b.kantorMasuk });
                      }}
                    >
                      Ubah
                    </button>{' '}
                    <button
                      type="button"
                      className={TOMBOL_HAPUS}
                      onClick={() => {
                        setGalat(null);
                        setHapus(b);
                      }}
                    >
                      Hapus
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="flex justify-between gap-4 bg-zinc-50 px-5 py-3 text-meta text-jendela-abu">
        <span>
          Tanggal yang jatuh di Sabtu/Minggu tetap disimpan, tapi tidak mengubah hitungan. Mengubah tanggal yang sudah lewat ikut mengubah angka waktu
          periode itu.
        </span>
        {terakhir && <span className="whitespace-nowrap">Terakhir diubah {terakhir}</span>}
      </div>

      {isian && (
        <JendelaHariLibur
          awal={isian}
          tahun={isian.id ? isian.tanggal.slice(0, 4) : tahun}
          hariIni={hariIni}
          baris={baris}
          sedang={sedang}
          galat={galat}
          tutup={() => !sedang && setIsian(null)}
          simpan={async (x) => {
            const ok = await kirim(
              x.id
                ? { action: 'UBAH', id: x.id, tanggal: x.tanggal, jenis: x.jenis, nama: x.nama, sumber: x.sumber, kantorMasuk: x.kantorMasuk }
                : { action: 'TAMBAH', tanggal: x.tanggal, jenis: x.jenis, nama: x.nama, sumber: x.sumber, kantorMasuk: x.kantorMasuk },
            );
            if (ok) {
              if (!x.id) setTahun(x.tanggal.slice(0, 4));
              setIsian(null);
            }
          }}
        />
      )}

      {hapus && (
        <Penegasan
          judul="Hapus hari libur ini?"
          keterangan={`${tulisTanggalPendek(hapus.tanggal)} · ${LABEL_JENIS_LIBUR[jenisSah(hapus.jenis) ? hapus.jenis : 'LIBUR_KANTOR']}`}
          labelLanjut="Ya, hapus"
          varian="bahaya"
          sedang={sedang}
          galat={galat}
          onBatal={() => setHapus(null)}
          onLanjut={async () => {
            if (await kirim({ action: 'HAPUS', id: hapus.id })) setHapus(null);
          }}
        >
          <p className="m-0 text-isi text-jendela-isi">
            Tanggal ini kembali dihitung hari kerja.{hapus.tanggal < hariIni ? ' Angka waktu periode itu ikut berubah.' : ''}
          </p>
        </Penegasan>
      )}
    </section>
  );
}

/** Jendela Tambah / Ubah hari libur — mockup `TambahHariLibur`. */
function JendelaHariLibur({
  awal,
  tahun,
  hariIni,
  baris,
  sedang,
  galat,
  tutup,
  simpan,
}: {
  awal: Isian;
  tahun: string;
  hariIni: string;
  baris: BarisHariLibur[];
  sedang: boolean;
  galat: string | null;
  tutup: () => void;
  simpan: (x: Isian) => void;
}) {
  const [x, setX] = useState<Isian>(awal);
  const pemilih = useRef<HTMLInputElement>(null);
  const kembar = x.tanggal && baris.some((b) => b.tanggal === x.tanggal && b.id !== x.id) ? kalimatTanggalKembar(x.tanggal) : null;
  const cek = periksaIsianLibur(x);
  const ringkas = x.tanggal ? ringkasanIsianLibur({ tanggal: x.tanggal, jenis: x.jenis, kantorMasuk: x.kantorMasuk, hariIni }) : null;
  const bukaKalender = () => {
    const el = pemilih.current;
    if (!el) return;
    try {
      el.showPicker();
    } catch {
      el.focus();
      el.click();
    }
  };

  return (
    <Modal tutup={tutup} lebar="libur" label={x.id ? 'Ubah hari libur' : 'Tambah hari libur'}>
      <KepalaModal judul={x.id ? 'Ubah hari libur' : 'Tambah hari libur'} keterangan={`Tahun ${tahun}`} tutup={tutup} />
      <div className="flex flex-col gap-4 px-7 py-5">
        <div className="relative">
          <label className={KELAS_LABEL_JENDELA} htmlFor="libur-tanggal">
            Tanggal
          </label>
          {/* Kotak bertulisan "Jum, 24 Des 2027" (mockup; keputusan pemilik 3 Des 2026) — dipilih lewat kalender. */}
          <input
            id="libur-tanggal"
            readOnly
            value={x.tanggal ? tulisTanggalPendek(x.tanggal) : ''}
            placeholder="Pilih tanggal"
            onClick={bukaKalender}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                e.preventDefault();
                bukaKalender();
              }
            }}
            className={`${KELAS_ISIAN_JENDELA} w-full cursor-pointer`}
          />
          <input
            ref={pemilih}
            type="date"
            tabIndex={-1}
            aria-hidden
            value={x.tanggal}
            min={x.id ? undefined : `${tahun}-01-01`}
            max={x.id ? undefined : `${tahun}-12-31`}
            onChange={(e) => setX({ ...x, tanggal: e.target.value })}
            className="pointer-events-none absolute bottom-0 left-0 h-10 w-full opacity-0"
          />
        </div>
        <div>
          <span className={KELAS_LABEL_JENDELA}>Jenis</span>
          <div className="inline-flex overflow-hidden rounded-lg border border-jendela-garis-isian text-isi" role="radiogroup" aria-label="Jenis">
            {JENIS_LIBUR.map((j, i) => (
              <button
                key={j}
                type="button"
                role="radio"
                aria-checked={x.jenis === j}
                onClick={() => setX({ ...x, jenis: j, kantorMasuk: j === 'CUTI_BERSAMA' ? x.kantorMasuk : false })}
                className={`px-4 py-[9px] ${i > 0 ? 'border-l border-jendela-garis-isian' : ''} ${
                  x.jenis === j ? 'bg-jendela-hijau-muda font-semibold text-jendela-hijau' : 'bg-white text-jendela-teks'
                }`}
              >
                {LABEL_JENIS_LIBUR[j]}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={KELAS_LABEL_JENDELA} htmlFor="libur-nama">
              Nama (boleh kosong)
            </label>
            <input
              id="libur-nama"
              value={x.nama}
              onChange={(e) => setX({ ...x, nama: e.target.value })}
              placeholder="mis. Cuti bersama Natal"
              className={`${KELAS_ISIAN_JENDELA} w-full`}
            />
          </div>
          <div>
            <label className={KELAS_LABEL_JENDELA} htmlFor="libur-sumber">
              Sumber (boleh kosong)
            </label>
            <input
              id="libur-sumber"
              value={x.sumber}
              onChange={(e) => setX({ ...x, sumber: e.target.value })}
              placeholder="mis. SKB 3 Menteri"
              className={`${KELAS_ISIAN_JENDELA} w-full`}
            />
          </div>
        </div>
        <label className={`flex items-start gap-2.5 text-dasar ${x.jenis === 'CUTI_BERSAMA' ? '' : 'opacity-60'}`}>
          <input
            type="checkbox"
            checked={x.jenis === 'CUTI_BERSAMA' && x.kantorMasuk}
            disabled={x.jenis !== 'CUTI_BERSAMA'}
            onChange={(e) => setX({ ...x, kantorMasuk: e.target.checked })}
            className={`${KELAS_CENTANG_JENDELA} mt-px`}
          />
          <span>
            Kantor tetap masuk
            <br />
            <span className="text-meta text-jendela-abu">Hanya untuk cuti bersama. Dicentang = hari itu tetap dihitung hari kerja.</span>
          </span>
        </label>
        {(kembar || galat) && <p className="m-0 text-meta text-jendela-merah">{kembar ?? galat}</p>}
      </div>
      <div className="flex items-center gap-3 border-t border-jendela-garis-kepala bg-zinc-50 px-7 py-3.5">
        <span className="flex-1 text-meta text-jendela-abu">{ringkas}</span>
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
          onClick={() => simpan(x)}
          disabled={sedang || !cek.ok || kembar !== null}
          className="rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-45"
        >
          {sedang ? 'Menyimpan…' : 'Simpan'}
        </button>
      </div>
    </Modal>
  );
}
