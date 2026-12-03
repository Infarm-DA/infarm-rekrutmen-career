'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  RENTANG_DIAM,
  RENTANG_WAKTU,
  SINGKAT_HARI,
  URUTAN_DIAM,
  URUTAN_HARI,
  URUTAN_WAKTU,
  bacaJam,
  isianDariJamKerja,
  keteranganJamKerja,
  periksaBatasDiam,
  periksaBatasWaktu,
  periksaJamKerja,
  ringkasBatasDiam,
  ringkasBatasWaktu,
  ringkasJamKerja,
  type BatasDiam,
  type BatasWaktu,
  type IsianJamKerja,
  type JamKerja,
  type KunciPengaturan,
} from '@/lib/pengaturan-aturan';

/**
 * Pengaturan → Jam kerja · Batas waktu · Batas "diam" (3 Desember 2026). Bentuknya
 * PERSIS mockup `kajian-pengaturan-2026-12-02/mockup-jam-kerja` (Main, JamKerjaUbah,
 * BatasWaktu, BatasDiam, HrdBiasa). Mengubah isian → kotak bergaris amber + ringkasan
 * kuning di kaki kartu + Batal / Simpan perubahan, tanpa pop-up. Isian salah →
 * kalimat merah di bawah kotaknya dan Simpan tidak bisa ditekan; route menolak juga
 * (400, pemeriksa yang sama). HRD biasa melihat saja; route menjaga hak admin (403).
 */

const KARTU = 'overflow-hidden rounded-xl border border-jendela-garis-kepala bg-white shadow';
const KEPALA = 'border-b border-jendela-garis-bagian px-5 py-4';
const JUDUL = 'm-0 font-sans text-[15px] font-semibold text-jendela-teks';
const KET = 'm-0 mt-1 text-isi text-jendela-abu';
const LABEL = 'mb-1.5 block text-meta text-jendela-abu';
const TH = 'border-b border-jendela-garis-kepala px-3.5 py-2.5 text-left text-label font-semibold uppercase tracking-label text-jendela-abu';
const TD = 'border-b border-zinc-100 px-3.5 py-3 align-middle text-dasar text-jendela-teks';
const DS = '!text-isi !text-jendela-abu';
const KAKI_ABU = 'flex justify-between gap-4 bg-zinc-50 px-5 py-3 text-meta text-jendela-abu';
const KAKI_AMBER = 'flex items-center gap-3 border-t border-amber-200 bg-amber-50 px-5 py-3.5';
const TOMBOL_BATAL = 'rounded-lg border border-zinc-300 bg-white px-4 py-[9px] text-isi text-jendela-teks transition hover:bg-zinc-50 disabled:opacity-50';
const TOMBOL_SIMPAN =
  'rounded-lg bg-jendela-hijau px-4 py-[9px] text-isi font-semibold text-white transition hover:bg-jendela-hijau-sentuh disabled:cursor-not-allowed disabled:opacity-50';

/** Kotak isian: biasa · berubah (amber 2px) · salah (merah). */
function kelasIsian(lebar: string, berubah: boolean, salah: boolean, kanan = false): string {
  const dasar = `box-border rounded-lg px-3 text-dasar text-jendela-teks outline-none focus:ring-2 focus:ring-jendela-hijau/30 disabled:bg-zinc-50 disabled:text-jendela-abu ${lebar} ${kanan ? 'text-right' : ''}`;
  if (salah) return `${dasar} border border-rose-600 bg-white`;
  if (berubah) return `${dasar} border-2 border-amber-600 bg-amber-50`;
  return `${dasar} border border-jendela-garis-isian bg-white`;
}

function Terakhir({ teks }: { teks: string | null }) {
  return teks ? <span className="whitespace-nowrap">Terakhir diubah {teks}</span> : null;
}

/** Simpan satu kunci lewat route admin; berhasil → muat ulang data server. */
function useSimpan(kunci: KunciPengaturan) {
  const router = useRouter();
  const [sedang, setSedang] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  async function simpan(isian: unknown): Promise<boolean> {
    setSedang(true);
    setGalat(null);
    const res = await fetch('/api/hrd/pengaturan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kunci, isian }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setSedang(false);
    if (!res?.ok) {
      setGalat((json as { message?: string }).message ?? 'Gagal menyimpan. Coba lagi.');
      return false;
    }
    router.refresh();
    return true;
  }
  return { sedang, galat, setGalat, simpan };
}

/** Kaki kuning: ringkasan "sebelum → sesudah" + Batal / Simpan perubahan (mockup JamKerjaUbah & BatasWaktu). */
function KakiUbah({
  ringkas,
  galat,
  sedang,
  bolehSimpan,
  batal,
  simpan,
}: {
  ringkas: { tebal: string; sisa: React.ReactNode } | null;
  galat: string | null;
  sedang: boolean;
  bolehSimpan: boolean;
  batal: () => void;
  simpan: () => void;
}) {
  return (
    <div className={KAKI_AMBER}>
      <div className="flex-1 text-isi leading-normal text-amber-800">
        {ringkas ? (
          <>
            <strong className="font-semibold">{ringkas.tebal}</strong> {ringkas.sisa}
          </>
        ) : (
          'Perbaiki isian yang ditandai merah sebelum menyimpan.'
        )}
        {galat && <span className="mt-1 block text-jendela-merah">{galat}</span>}
      </div>
      <button type="button" className={TOMBOL_BATAL} onClick={batal} disabled={sedang}>
        Batal
      </button>
      <button type="button" className={TOMBOL_SIMPAN} onClick={simpan} disabled={!bolehSimpan || sedang}>
        {sedang ? 'Menyimpan…' : 'Simpan perubahan'}
      </button>
    </div>
  );
}

// ================================================================= Jam kerja

export function JamKerjaManager({ nilai, bolehUbah, terakhir }: { nilai: JamKerja; bolehUbah: boolean; terakhir: string | null }) {
  const awal = useMemo(() => isianDariJamKerja(nilai), [nilai]);
  const [isian, setIsian] = useState<IsianJamKerja>(awal);
  const { sedang, galat, setGalat, simpan } = useSimpan('JAM_KERJA');

  const p = periksaJamKerja(isian);
  const salah = p.ok ? {} : p.galat;
  const samaJam = (a: string, b: string) => (bacaJam(a) ?? a.trim()) === (bacaJam(b) ?? b.trim());
  const ubah = {
    hari: [...isian.hari].sort().join() !== [...awal.hari].sort().join(),
    mulai: !samaJam(isian.mulai, awal.mulai),
    selesai: !samaJam(isian.selesai, awal.selesai),
    istirahatMulai: !samaJam(isian.istirahatMulai, awal.istirahatMulai),
    istirahatSelesai: !samaJam(isian.istirahatSelesai, awal.istirahatSelesai),
  };
  const kotor = Object.values(ubah).some(Boolean);
  const r = p.ok ? ringkasJamKerja(nilai, p.nilai) : null;
  const ket = keteranganJamKerja(p.ok ? p.nilai : nilai);
  const atur = (x: Partial<IsianJamKerja>) => {
    setGalat(null);
    setIsian((s) => ({ ...s, ...x }));
  };

  return (
    <section className={`${KARTU} max-w-[960px]`}>
      <div className={KEPALA}>
        <h2 className={JUDUL}>Jam kerja</h2>
        <p className={KET}>
          Dipakai untuk menghitung jam kerja dan hari kerja di halaman Kandidat, Laporan lama proses, Excel, tombol cepat jadwal, dan batas &quot;diam&quot;.
        </p>
      </div>
      <div className="flex flex-col gap-5 p-5">
        <div>
          <span className={LABEL}>Hari kerja</span>
          <div className={`inline-flex overflow-hidden rounded-lg ${ubah.hari ? 'border-2 border-amber-600' : salah.hari ? 'border border-rose-600' : 'border border-jendela-garis-isian'}`}>
            {URUTAN_HARI.map((h, i) => {
              const on = isian.hari.includes(h);
              return (
                <button
                  key={h}
                  type="button"
                  aria-pressed={on}
                  disabled={!bolehUbah}
                  onClick={() => atur({ hari: on ? isian.hari.filter((x) => x !== h) : [...isian.hari, h] })}
                  className={`w-[52px] py-[9px] text-isi ${i > 0 ? 'border-l border-jendela-garis-isian' : ''} ${
                    on ? 'bg-jendela-hijau-muda font-semibold text-jendela-hijau' : 'bg-white text-jendela-abu'
                  } disabled:cursor-default`}
                >
                  {SINGKAT_HARI[h]}
                </button>
              );
            })}
          </div>
          {salah.hari && <p className="m-0 mt-1.5 text-meta text-jendela-merah">{salah.hari}</p>}
        </div>
        <div className="flex flex-wrap gap-8">
          <div className="flex gap-3">
            <div>
              <label className={LABEL} htmlFor="jk-mulai">
                Jam mulai
              </label>
              <input
                id="jk-mulai"
                inputMode="numeric"
                className={`${kelasIsian('h-10 w-[120px]', ubah.mulai, Boolean(salah.mulai))}`}
                value={isian.mulai}
                disabled={!bolehUbah}
                onChange={(e) => atur({ mulai: e.target.value })}
              />
              {salah.mulai && <p className="m-0 mt-1.5 max-w-[120px] text-meta text-jendela-merah">{salah.mulai}</p>}
            </div>
            <div>
              <label className={LABEL} htmlFor="jk-selesai">
                Jam selesai
              </label>
              <input
                id="jk-selesai"
                inputMode="numeric"
                className={`${kelasIsian('h-10 w-[120px]', ubah.selesai, Boolean(salah.selesai))}`}
                value={isian.selesai}
                disabled={!bolehUbah}
                onChange={(e) => atur({ selesai: e.target.value })}
              />
              {salah.selesai && <p className="m-0 mt-1.5 max-w-[160px] text-meta text-jendela-merah">{salah.selesai}</p>}
            </div>
          </div>
          <div>
            <span className={LABEL}>Istirahat (tidak dihitung)</span>
            <div className="flex items-center gap-2">
              <input
                aria-label="Istirahat mulai"
                inputMode="numeric"
                className={`${kelasIsian('h-10 w-[120px]', ubah.istirahatMulai, Boolean(salah.istirahat))}`}
                value={isian.istirahatMulai}
                disabled={!bolehUbah}
                onChange={(e) => atur({ istirahatMulai: e.target.value })}
              />
              <span className="text-jendela-abu">–</span>
              <input
                aria-label="Istirahat selesai"
                inputMode="numeric"
                className={`${kelasIsian('h-10 w-[120px]', ubah.istirahatSelesai, Boolean(salah.istirahat))}`}
                value={isian.istirahatSelesai}
                disabled={!bolehUbah}
                onChange={(e) => atur({ istirahatSelesai: e.target.value })}
              />
            </div>
            {salah.istirahat && <p className="m-0 mt-1.5 text-meta text-jendela-merah">{salah.istirahat}</p>}
          </div>
        </div>
        <div className="rounded-lg border border-jendela-garis-hijau-muda bg-jendela-kartu-aktif px-4 py-3 text-dasar text-jendela-teks">
          <strong className="font-semibold">{ket.tebal}</strong> <span className="text-jendela-abu">{ket.sisa}</span>
        </div>
      </div>
      {bolehUbah && kotor ? (
        <KakiUbah
          ringkas={r ? { tebal: r.tebal, sisa: <>{r.baris1}<br />{r.baris2}</> } : null}
          galat={galat}
          sedang={sedang}
          bolehSimpan={p.ok && r !== null}
          batal={() => {
            setGalat(null);
            setIsian(awal);
          }}
          simpan={() => p.ok && void simpan(isian)}
        />
      ) : (
        <div className={KAKI_ABU}>
          <span>Mengubah jam kerja ikut mengubah angka waktu periode lama di Laporan dan Excel.</span>
          <Terakhir teks={terakhir} />
        </div>
      )}
    </section>
  );
}

// ================================================================= tabel angka bersama

type BarisAngka<K extends string> = { kunci: K; nama: string; tampil: React.ReactNode; rentang: { min: number; max: number } };

function TabelAngka<K extends string>({
  baris,
  nilai,
  isian,
  setIsian,
  salah,
  bolehUbah,
  satuan,
  kolom,
}: {
  baris: BarisAngka<K>[];
  nilai: Record<K, number>;
  isian: Record<K, string>;
  setIsian: (k: K, v: string) => void;
  salah: Partial<Record<K, string>>;
  bolehUbah: boolean;
  satuan: string;
  kolom: [string, string, string];
}) {
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>
          <th className={TH}>{kolom[0]}</th>
          <th className={TH}>{kolom[1]}</th>
          <th className={`${TH} !text-right`}>{kolom[2]}</th>
          {bolehUbah && <th className={TH}>Boleh</th>}
        </tr>
      </thead>
      <tbody>
        {baris.map((b) => {
          const berubah = isian[b.kunci].trim() !== String(nilai[b.kunci]);
          const g = salah[b.kunci];
          return (
            <tr key={b.kunci} className={bolehUbah && berubah ? 'bg-amber-50' : ''}>
              <td className={TD}>{b.nama}</td>
              <td className={`${TD} ${DS}`}>{b.tampil}</td>
              <td className={`${TD} whitespace-nowrap text-right`}>
                {bolehUbah ? (
                  <>
                    <input
                      aria-label={b.nama}
                      inputMode="numeric"
                      className={kelasIsian('h-[38px] w-[72px] px-2.5', berubah, Boolean(g), true)}
                      value={isian[b.kunci]}
                      onChange={(e) => setIsian(b.kunci, e.target.value)}
                    />{' '}
                    {satuan}
                    {g && <p className="m-0 mt-1 text-meta text-jendela-merah">{g}</p>}
                  </>
                ) : (
                  `${nilai[b.kunci]} ${satuan}`
                )}
              </td>
              {bolehUbah && (
                <td className={`${TD} ${DS}`}>
                  {b.rentang.min}–{b.rentang.max}
                  {satuan === 'hari' ? ' hari' : ''}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function keTeks<T extends object>(n: T): Record<keyof T, string> {
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, String(v)])) as Record<keyof T, string>;
}

// ================================================================= Batas waktu

const BARIS_WAKTU: Record<keyof BatasWaktu, { nama: string; tampil: string }> = {
  linkTes: { nama: 'Link tes (psikotes & tes teknis)', tampil: 'Kirim link tes · Input lamaran → Ketik manual' },
  linkAplikasi: { nama: 'Link prescreening & tes teknis lewat aplikasi', tampil: 'Kirim prescreening (aplikasi) · Kirim tes teknis' },
  formulir: { nama: 'Formulir data diri', tampil: 'Atur jadwal & kirim (undangan interview)' },
  tautanUser: { nama: 'Tautan hasil untuk user', tampil: 'Kirim hasil ke user' },
  lembarSesudahKeluar: { nama: 'Lembar kandidat sesudah keluar proses', tampil: 'Tautan Lembar untuk penilai, sesudah Tidak lolos / mundur / bergabung' },
};

export function BatasWaktuManager({ nilai, bolehUbah, terakhir }: { nilai: BatasWaktu; bolehUbah: boolean; terakhir: string | null }) {
  const awal = useMemo(() => keTeks(nilai), [nilai]);
  const [isian, setIsian] = useState<Record<keyof BatasWaktu, string>>(awal);
  const { sedang, galat, setGalat, simpan } = useSimpan('BATAS_WAKTU');
  const p = periksaBatasWaktu(isian);
  const salah = p.ok ? {} : p.galat;
  const kotor = URUTAN_WAKTU.some((k) => isian[k].trim() !== awal[k]);
  const r = p.ok ? ringkasBatasWaktu(nilai, p.nilai) : null;

  return (
    <section className={KARTU}>
      <div className={KEPALA}>
        <h2 className={JUDUL}>Masa berlaku bawaan</h2>
        <p className={KET}>
          Angka yang muncul pertama kali di jendela kirim. HRD tetap bisa menggantinya per kiriman. Link yang sudah terkirim tidak berubah, kecuali Lembar kandidat.
        </p>
      </div>
      <TabelAngka
        baris={URUTAN_WAKTU.map((k) => ({ kunci: k, ...BARIS_WAKTU[k], rentang: RENTANG_WAKTU[k] }))}
        nilai={nilai}
        isian={isian}
        setIsian={(k, v) => {
          setGalat(null);
          setIsian((s) => ({ ...s, [k]: v }));
        }}
        salah={salah}
        bolehUbah={bolehUbah}
        satuan="hari"
        kolom={['Yang diatur', 'Muncul di', 'Angka bawaan']}
      />
      {bolehUbah && kotor && (
        <KakiUbah
          ringkas={r ? { tebal: r.tebal, sisa: r.sisa } : null}
          galat={galat}
          sedang={sedang}
          bolehSimpan={p.ok && r !== null}
          batal={() => {
            setGalat(null);
            setIsian(awal);
          }}
          simpan={() => p.ok && void simpan(isian)}
        />
      )}
      {bolehUbah ? (
        terakhir && (
          <div className="flex justify-end bg-zinc-50 px-5 py-2.5 text-meta text-jendela-abu">
            <Terakhir teks={terakhir} />
          </div>
        )
      ) : (
        <div className={KAKI_ABU}>
          <span>Perlu angka lain? Minta admin mengubahnya di sini.</span>
          <Terakhir teks={terakhir} />
        </div>
      )}
    </section>
  );
}

// ================================================================= Batas "diam"

const BARIS_DIAM: Record<keyof BatasDiam, { nama: string; tampil: string }> = {
  inbox: { nama: 'Lamaran di Inbox belum ditangani', tampil: 'Kandidat · kartu Perlu tindakan' },
  prescreeningWa: { nama: 'Prescreening WA belum ada kabar', tampil: 'Kandidat · kartu Perlu tindakan' },
  psikotesBelumMulai: { nama: 'Psikotes belum dimulai', tampil: 'Kandidat · kartu Perlu tindakan' },
  hasilMenungguKeputusan: { nama: 'Hasil menunggu keputusan', tampil: 'Kandidat · kartu Perlu tindakan' },
  progress: { nama: 'Baris tanpa kemajuan', tampil: 'Progress rekrutmen · lencana' },
};

export function BatasDiamManager({ nilai, bolehUbah, terakhir }: { nilai: BatasDiam; bolehUbah: boolean; terakhir: string | null }) {
  const awal = useMemo(() => keTeks(nilai), [nilai]);
  const [isian, setIsian] = useState<Record<keyof BatasDiam, string>>(awal);
  const { sedang, galat, setGalat, simpan } = useSimpan('BATAS_DIAM');
  const p = periksaBatasDiam(isian);
  const salah = p.ok ? {} : p.galat;
  const kotor = URUTAN_DIAM.some((k) => isian[k].trim() !== awal[k]);
  const r = p.ok ? ringkasBatasDiam(nilai, p.nilai) : null;
  const contohProgress = p.ok ? p.nilai.progress : nilai.progress;

  return (
    <section className={KARTU}>
      <div className={KEPALA}>
        <h2 className={JUDUL}>Batas &quot;diam&quot;</h2>
        <p className={KET}>Kandidat ditandai diam kalau tidak ada kemajuan selama sekian hari kerja. Hari kerja mengikuti tab Jam kerja dan Hari libur.</p>
      </div>
      <TabelAngka
        baris={URUTAN_DIAM.map((k) => ({
          kunci: k,
          nama: BARIS_DIAM[k].nama,
          tampil:
            k === 'progress' ? (
              <>
                {BARIS_DIAM[k].tampil}{' '}
                <span className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-meta text-amber-800">diam {contohProgress} hari kerja</span>
              </>
            ) : (
              BARIS_DIAM[k].tampil
            ),
          rentang: RENTANG_DIAM,
        }))}
        nilai={nilai}
        isian={isian}
        setIsian={(k, v) => {
          setGalat(null);
          setIsian((s) => ({ ...s, [k]: v }));
        }}
        salah={salah}
        bolehUbah={bolehUbah}
        satuan="hari kerja"
        kolom={['Keadaan', 'Tampil di', 'Batas']}
      />
      {bolehUbah && kotor && (
        <KakiUbah
          ringkas={r ? { tebal: r.tebal, sisa: r.sisa } : null}
          galat={galat}
          sedang={sedang}
          bolehSimpan={p.ok && r !== null}
          batal={() => {
            setGalat(null);
            setIsian(awal);
          }}
          simpan={() => p.ok && void simpan(isian)}
        />
      )}
      <div className={KAKI_ABU}>
        <span>Progress rekrutmen sebelumnya memakai 7 hari kalender; sekarang sama-sama hari kerja.</span>
        <Terakhir teks={terakhir} />
      </div>
    </section>
  );
}
