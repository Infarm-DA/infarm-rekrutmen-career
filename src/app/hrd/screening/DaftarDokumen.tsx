'use client';

import { tombolJendela, tombolJendelaKecil, KELAS_ISIAN_JENDELA } from '@/app/hrd/_ui/PolaJendela';
import { KELAS_KARTU_HALAMAN } from '@/app/hrd/_ui/PolaHalaman';

/**
 * Isi kolom "Dipakai di lowongan" (keputusan pemilik 28 November 2026): paling
 * banyak `TAMPIL_DIPAKAI` lencana, sisanya dilipat di balik "dan N lowongan
 * lainnya ▸". Tanpa batas ini, dokumen yang dipakai 100 lowongan membuat satu
 * baris setinggi ±3.000 px. Daftar lengkapnya terbuka di kotak bergulir sendiri
 * (maks. ±200 px), jadi barisnya tetap pendek. Hanya tampilan — jumlah, nama,
 * dan saringan Dipakai/Belum dipakai tidak berubah.
 */
const TAMPIL_DIPAKAI = 3;
function DipakaiDi({ daftar }: { daftar: { id: string; teks: string }[] }) {
  const [buka, setBuka] = useState(false);
  const sisa = daftar.length - TAMPIL_DIPAKAI;
  const lencana = (l: { id: string; teks: string }) => <Lencana key={l.id}>{l.teks}</Lencana>;
  return (
    <span className="block">
      <span className="flex flex-wrap gap-1 [&>*]:max-w-full [&>*]:whitespace-normal">
        {daftar.slice(0, TAMPIL_DIPAKAI).map(lencana)}
      </span>
      {sisa > 0 && (
        <>
          <button
            type="button"
            aria-expanded={buka}
            onClick={(e) => {
              // Baris tabelnya sendiri bisa diklik (memilih pratinjau).
              e.stopPropagation();
              setBuka((v) => !v);
            }}
            className="mt-1.5 text-meta font-semibold text-jendela-hijau hover:text-jendela-hijau-sentuh"
          >
            {buka ? `Sembunyikan ${sisa} lowongan ▾` : `dan ${sisa} lowongan lainnya ▸`}
          </button>
          {buka && (
            <span className="mt-1.5 flex max-h-[200px] flex-wrap gap-1 overflow-y-auto rounded-lg border border-jendela-garis-bagian p-1.5 [&>*]:max-w-full [&>*]:whitespace-normal">
              {daftar.slice(TAMPIL_DIPAKAI).map(lencana)}
            </span>
          )}
        </>
      )}
    </span>
  );
}

/** Kepala kolom tabel Dokumen: kapital 11/600 berjarak, tanpa latar (mockup H-08). */
const KEPALA_DOK =
  'border-b border-jendela-garis-kepala px-3.5 py-3 text-left text-label font-semibold uppercase tracking-label text-jendela-abu whitespace-nowrap';
/** Sel tabel Dokumen: padding 14, garis antarbaris tipis. */
const SEL_DOK = 'border-b border-jendela-garis-bagian px-3.5 py-3.5 align-top text-isi text-jendela-teks';
/** Tombol kecil mockup (`tb kecil`): 13/600, garis isian. */
const tombolKecilDok =
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-jendela-garis-isian bg-white px-2.5 py-[5px] text-isi font-semibold text-jendela-teks transition hover:bg-jendela-panel disabled:opacity-45';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  adalahJudul,
  nomorPertanyaan,
  periksaNamaJenisForm,
  teksPertanyaanWa,
  type JenisFormPilihan,
  type PeranForm,
} from '@/lib/screening';
import Modal, { KakiModal, KepalaModal } from '../_ui/Modal';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_TABEL } from '../_ui/Tabel';
import { Lencana } from '../_ui/Lencana';
import { KELAS_PANEL_MENU, PemisahMenu, TombolTitikTiga, kelasButirMenu } from '../_ui/MenuBaris';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { IconCari } from '../_ui/Icons';
import { kotakIsian, labelIsian, waktuTampil } from './_ui';

/**
 * Pil pilihan (mockup H-08, 28 November 2026): jenis dokumen dan saringan
 * Semua/Dipakai/Belum dipakai digambar sebagai lencana 12/600 — hijau muda
 * yang aktif, abu muda selebihnya. Perilakunya tidak berubah.
 */
function Pil({ aktif, onClick, children }: { aktif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      onClick={onClick}
      className={`whitespace-nowrap rounded-full px-[9px] py-0.5 text-meta font-semibold leading-[18px] transition ${
        aktif ? 'bg-jendela-hijau-muda text-jendela-hijau' : 'bg-jendela-garis-bagian text-jendela-isi hover:bg-jendela-garis-kartu'
      }`}
    >
      {children}
    </button>
  );
}
import NaskahManager, { type KeluargaNaskah } from './NaskahManager';
import type { KeluargaForm, VersiForm } from './pustaka-dokumen';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Daftar dokumen per jenis — Prescreening · Tes teknis · Formulir data diri
 * (M1, 23 Oktober 2026, mockup `PL-Dokumen-Daftar`).
 *
 * Menggantikan penyunting yang menempel di halaman (`FormManager`). Yang di sini
 * tinggal MEMILIH dan MENGELOLA: menyunting satu dokumen pindah ke halaman
 * penuh `/hrd/pengaturan-lowongan/dokumen/[akarId]`, karena menyusun puluhan
 * pertanyaan adalah satu pekerjaan utuh, dan menaruhnya di sebelah daftar
 * memotong lebarnya jadi separuh.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 *  - **"Dipakai di lowongan" hanya lowongan yang DIBUKA** — penyaring bersama
 *    `lowongan-pilihan.ts`, dipasang di `susunPustakaDokumen()`. Penghapusan
 *    tetap menyebut SEMUA lowongan (`lowongan`), karena lowongan ditutup pun
 *    kehilangan dokumennya.
 *  - **Pratinjau teks WhatsApp = `teksPertanyaanWa()`**, penyusun yang sama
 *    dengan pesan sungguhan (`prescreening-wa.ts`). Bukan salinan — yang
 *    berbeda sedikit saja membuat HRD menyalin teks yang tidak pernah dikirim.
 *  - **SoW lewat aplikasi TIDAK dihapus** (keputusan 23 Okt 2026): tautan kecil
 *    di bawah saklar membuka pustakanya, untuk lowongan mode aplikasi.
 */

export type JenisDokumen = 'prescreening' | 'tes-teknis' | 'data-diri';

const PERAN: Record<JenisDokumen, PeranForm> = {
  prescreening: 'PRESCREENING',
  'tes-teknis': 'UJIAN',
  'data-diri': 'FORM',
};

const SEBUTAN: Record<JenisDokumen, { teks: string; buat: string; ini: string }> = {
  prescreening: { teks: 'Prescreening', buat: 'Buat prescreening', ini: 'prescreening' },
  'tes-teknis': { teks: 'Tes teknis', buat: 'Buat tes teknis', ini: 'tes teknis' },
  'data-diri': { teks: 'Formulir data diri', buat: 'Buat formulir data diri', ini: 'formulir data diri' },
};

type Saring = 'SEMUA' | 'DIPAKAI' | 'BELUM';

/** Penanda pratinjau WhatsApp yang gagal dimuat (optimasi #4). */
const GAGAL_PRATINJAU = '__PRATINJAU_GAGAL__';

/** Versi yang dibaca di daftar: yang berlaku, kalau belum ada yang terbit draf. */
function versiTampil(k: KeluargaForm): VersiForm | null {
  return k.versi.find((v) => v.dipakai && v.versi !== null) ?? k.versi.find((v) => v.versi === null) ?? k.versi[0] ?? null;
}

/** Baris yang paling akhir disimpan di keluarga itu — "Terakhir diubah". */
function terakhirDiubah(k: KeluargaForm): VersiForm | null {
  return [...k.versi].sort((a, b) => b.diubahPada.localeCompare(a.diubahPada))[0] ?? null;
}

function hitungIsi(v: VersiForm | null): { bagian: number; soal: number } {
  if (!v) return { bagian: 0, soal: 0 };
  // Tab Dokumen mengirim jumlahnya dari server, tanpa pertanyaan (optimasi #4).
  if (v.isi) return v.isi;
  return {
    bagian: v.pertanyaan.filter((p) => adalahJudul(p.bentuk)).length,
    soal: nomorPertanyaan(v.pertanyaan).filter((n) => n !== null).length,
  };
}

export default function DaftarDokumen({
  jenisAwal,
  prescreening,
  ujian,
  form,
  naskah,
  jenis,
  isianBaku,
}: {
  jenisAwal: JenisDokumen;
  prescreening: KeluargaForm[];
  ujian: KeluargaForm[];
  form: KeluargaForm[];
  naskah: KeluargaNaskah[];
  jenis: JenisFormPilihan[];
  isianBaku: { label: string; keterangan: string }[];
}) {
  const router = useRouter();
  const [jenisDok, setJenisDok] = useState<JenisDokumen>(jenisAwal);
  const [cari, setCari] = useState('');
  const [saring, setSaring] = useState<Saring>('SEMUA');
  const [pilih, setPilih] = useState<string | null>(null);
  const [tampilSow, setTampilSow] = useState(false);

  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const [buat, setBuat] = useState(false);
  const [judulBaru, setJudulBaru] = useState('');
  const [jenisBaru, setJenisBaru] = useState(jenis[0]?.id ?? '');

  const [menu, setMenu] = useState<{ akarId: string; x: number; y: number; atas?: number } | null>(null);
  const [riwayat, setRiwayat] = useState<KeluargaForm | null>(null);
  const [hapusVersi, setHapusVersi] = useState<VersiForm | null>(null);
  const [buang, setBuang] = useState<KeluargaForm | null>(null);
  const [kelolaJenis, setKelolaJenis] = useState(false);

  const daftar = jenisDok === 'prescreening' ? prescreening : jenisDok === 'tes-teknis' ? ujian : form;
  const kata = SEBUTAN[jenisDok];

  // Jenis dokumen ikut di alamat supaya "Batal" dari penyunting kembali ke
  // daftar yang sama. Tanpa memuat ulang — yang berubah cuma alamatnya.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get('jenis') === jenisDok) return;
    u.searchParams.set('tab', 'dokumen');
    u.searchParams.set('jenis', jenisDok);
    window.history.replaceState(null, '', u.toString());
  }, [jenisDok]);

  // Menu ⋯ digambar `fixed` di luar tabel (tabel bergulir mendatar dan akan
  // memotongnya); tertutup saat halaman digulir atau ukuran layar berubah.
  useEffect(() => {
    if (!menu) return;
    const tutup = () => setMenu(null);
    window.addEventListener('scroll', tutup, true);
    window.addEventListener('resize', tutup);
    return () => {
      window.removeEventListener('scroll', tutup, true);
      window.removeEventListener('resize', tutup);
    };
  }, [menu]);

  const tersaring = useMemo(() => {
    const k = cari.trim().toLowerCase();
    return daftar.filter((d) => {
      if (saring === 'DIPAKAI' && d.dipakaiDi.length === 0) return false;
      if (saring === 'BELUM' && d.dipakaiDi.length > 0) return false;
      return k === '' || d.judul.toLowerCase().includes(k);
    });
  }, [daftar, cari, saring]);

  const jumlahDipakai = daftar.filter((d) => d.dipakaiDi.length > 0).length;
  const dipilih = tersaring.find((d) => d.akarId === pilih) ?? tersaring[0] ?? null;
  const pratinjauWa = jenisDok === 'prescreening' && dipilih ? versiTampil(dipilih) : null;
  /**
   * Teks pratinjau WhatsApp (optimasi #4, 30 Nov 2026): daftar dari server tidak membawa
   * pertanyaan, jadi isinya diambil saat satu dokumen dipilih — sekali per versi, disimpan
   * selama halaman terbuka. Penyusunnya tetap `teksPertanyaanWa()`, sama dengan yang dikirim.
   * `null` = sedang dimuat; GAGAL_PRATINJAU = gagal dimuat.
   */
  const [teksPerVersi, setTeksPerVersi] = useState<Record<string, string>>({});
  const idPratinjau = pratinjauWa && pratinjauWa.isi ? pratinjauWa.id : null;
  useEffect(() => {
    if (!idPratinjau || teksPerVersi[idPratinjau] !== undefined) return;
    let batal = false;
    fetch(`/api/hrd/screening/form/${idPratinjau}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ pertanyaan?: Parameters<typeof teksPertanyaanWa>[0] }>) : null))
      .catch(() => null)
      .then((j) => {
        if (batal) return;
        setTeksPerVersi((t) => ({
          ...t,
          [idPratinjau]: j && Array.isArray(j.pertanyaan) ? teksPertanyaanWa(j.pertanyaan) : GAGAL_PRATINJAU,
        }));
      });
    return () => {
      batal = true;
    };
  }, [idPratinjau, teksPerVersi]);
  const teksWa: string | null = !pratinjauWa
    ? ''
    : idPratinjau
      ? (teksPerVersi[idPratinjau] ?? null)
      : teksPertanyaanWa(pratinjauWa.pertanyaan);
  const teksSiap = teksWa !== null && teksWa !== GAGAL_PRATINJAU;

  async function panggil(url: string, init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetchAtauGagal(url, { headers: { 'Content-Type': 'application/json' }, ...init });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  const peran = PERAN[jenisDok];
  const tanpaJenis = peran !== 'FORM';
  const adaJenis = tanpaJenis || jenis.length > 0;
  // Nilai awal `jenisBaru` diambil sekali saat halaman dibuka. Jenis yang
  // ditambah atau dihapus sesudahnya tidak mengubahnya, sementara dropdown
  // tanpa pilihan kosong menampilkan jenis pertama — yang terlihat lalu
  // berbeda dari yang dikirim, dan server menolaknya ("Data tidak valid",
  // 28 Oktober 2026). Yang dipakai karena itu selalu jenis yang ADA di daftar.
  const jenisTerpilih = jenis.some((j) => j.id === jenisBaru) ? jenisBaru : (jenis[0]?.id ?? '');

  async function buatBaru() {
    const out = await panggil(
      '/api/hrd/screening/form',
      {
        method: 'POST',
        body: JSON.stringify({ action: 'BARU', jenisId: tanpaJenis ? null : jenisTerpilih || null, judul: judulBaru, peran }),
      },
      'baru',
    );
    if (out && typeof out.id === 'string') {
      setBuat(false);
      setJudulBaru('');
      router.push(`/hrd/pengaturan-lowongan/dokumen/${out.id}`);
    }
  }

  async function salinTeks() {
    try {
      if (!teksSiap || teksWa === null) return;
      await navigator.clipboard.writeText(teksWa);
      setKabar('Teks pertanyaan disalin.');
    } catch {
      setError('Peramban menolak menyalin. Pilih teksnya lalu salin manual.');
    }
  }

  const menuK = menu ? daftar.find((d) => d.akarId === menu.akarId) ?? null : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Jenis dokumen" className="flex flex-wrap items-center gap-2.5">
          {(['prescreening', 'tes-teknis', 'data-diri'] as const).map((k) => (
            <Pil
              key={k}
              aktif={jenisDok === k}
              onClick={() => {
                setJenisDok(k);
                setPilih(null);
                setSaring('SEMUA');
                setTampilSow(false);
              }}
            >
              {SEBUTAN[k].teks} {(k === 'prescreening' ? prescreening : k === 'tes-teknis' ? ujian : form).length}
            </Pil>
          ))}
          {jenisDok === 'prescreening' && (
            <span className="text-meta text-jendela-abu">
              SoW lewat aplikasi ·{' '}
              <button
                type="button"
                onClick={() => setTampilSow((v) => !v)}
                aria-expanded={tampilSow}
                className="text-jendela-hijau underline hover:text-jendela-hijau-sentuh"
              >
                {tampilSow ? 'tutup' : 'buka'}
              </button>
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {jenisDok === 'data-diri' && (
            <button type="button" onClick={() => setKelolaJenis(true)} className={kelasTombol('sekunder')}>
              Jenis form ({jenis.length})
            </button>
          )}
          <button type="button" onClick={() => setBuat(true)} className={tombolJendela('utama')}>
            + {kata.buat}
          </button>
        </div>
      </div>

      <p className="m-0 mt-2.5 text-isi text-jendela-abu">
        {jenisDok === 'prescreening' ? (
          <>
            Prescreening disusun di sini, lalu dipasang di Rincian lowongan. Lowongan lewat WhatsApp
            mengirimnya sebagai teks lewat <code>{'{{pertanyaan}}'}</code>.
          </>
        ) : jenisDok === 'tes-teknis' ? (
          <>Tes teknis disusun di sini, lalu dipasang di Rincian lowongan. Kandidat mengerjakannya setelah psikotes.</>
        ) : (
          <>Formulir data diri dikirim bersama undangan interview dan tidak pernah ikut terkirim ke user peminta.</>
        )}
      </p>

      {error && (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">{error}</p>
      )}
      {kabar && (
        <p className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-3 text-isi text-brand-800">{kabar}</p>
      )}

      {tampilSow && jenisDok === 'prescreening' ? (
        <div className="mt-4">
          <p className="max-w-baca text-meta leading-relaxed text-tinta-redup">
            Pustaka SoW hanya dipakai lowongan yang prescreening-nya <strong>lewat aplikasi</strong>:
            kandidat membacanya di akhir link lalu menekan setuju atau tidak. Lowongan lewat WhatsApp
            memakai <strong>link Google Docs</strong> di Rincian lowongan.
          </p>
          <NaskahManager keluarga={naskah} isianBaku={isianBaku} />
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-start gap-5">
          <div className={`${KELAS_KARTU_HALAMAN} min-w-0 flex-[999_1_640px]`}>
            <div className="flex flex-wrap items-center gap-2 p-3.5">
              <div className="relative min-w-[12rem] flex-[0_1_280px]">
                <IconCari className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-jendela-samar" />
                <input
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari dokumen"
                  aria-label="Cari dokumen"
                  className={`${KELAS_ISIAN_JENDELA} w-full pl-9`}
                />
              </div>
              <Pil aktif={saring === 'SEMUA'} onClick={() => setSaring('SEMUA')}>
                Semua {daftar.length}
              </Pil>
              <Pil aktif={saring === 'DIPAKAI'} onClick={() => setSaring('DIPAKAI')}>
                Dipakai {jumlahDipakai}
              </Pil>
              <Pil aktif={saring === 'BELUM'} onClick={() => setSaring('BELUM')}>
                Belum dipakai {daftar.length - jumlahDipakai}
              </Pil>
            </div>

            {daftar.length === 0 ? (
              <p className="p-8 text-center text-meta text-tinta-redup">
                Belum ada {kata.ini}. Tekan “{kata.buat}” untuk menyusun yang pertama.
              </p>
            ) : tersaring.length === 0 ? (
              <p className="p-8 text-center text-meta text-tinta-redup">Tidak ada dokumen yang cocok.</p>
            ) : (
              <div className="overflow-x-auto">
                {/* Lebar kolom TETAP (mockup H-08, 28 November 2026): tanpa itu kolom
                    "Dipakai di lowongan" yang berisi banyak lencana merampas lebar, dan
                    tanggal "Terakhir diubah" patah jadi 5–6 baris. */}
                <table className="w-full min-w-[720px] table-fixed border-collapse text-isi">
                  <colgroup>
                    <col className="w-[34%]" />
                    <col className="w-[26%]" />
                    <col className="w-[8%]" />
                    <col className="w-[17%]" />
                    <col className="w-[15%]" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th className={KEPALA_DOK}>Dokumen</th>
                      <th className={KEPALA_DOK}>Dipakai di lowongan</th>
                      <th className={KEPALA_DOK}>Versi</th>
                      <th className={KEPALA_DOK}>Terakhir diubah</th>
                      <th className={KEPALA_DOK}>Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tersaring.map((d) => {
                      const v = versiTampil(d);
                      const isi = hitungIsi(v);
                      const ubah = terakhirDiubah(d);
                      const berlaku = d.versi.find((x) => x.dipakai && x.versi !== null) ?? null;
                      const draf = d.versi.find((x) => x.versi === null) ?? null;
                      const terpilih = jenisDok === 'prescreening' && dipilih?.akarId === d.akarId;
                      return (
                        <tr
                          key={d.akarId}
                          className={terpilih ? KELAS_TABEL.terpilih : ''}
                          onClick={() => setPilih(d.akarId)}
                        >
                          <td className={SEL_DOK}>
                            <span className="block text-dasar font-semibold text-jendela-teks">{d.judul || '(belum diberi judul)'}</span>
                            <span className="text-meta text-jendela-abu">
                              {isi.bagian} bagian · {isi.soal} pertanyaan
                              {d.jenisNama ? ` · ${d.jenisNama}` : ''}
                            </span>
                          </td>
                          <td className={SEL_DOK}>
                            {d.dipakaiDi.length === 0 ? (
                              <span className="text-meta text-jendela-abu">Belum dipakai lowongan yang dibuka</span>
                            ) : (
                              <DipakaiDi
                                daftar={d.dipakaiDi.map((l) => ({
                                  id: l.id,
                                  teks: `${l.sebutan}${jenisDok === 'prescreening' ? ` · ${l.mode === 'WHATSAPP' ? 'WA' : 'aplikasi'}` : ''}`,
                                }))}
                              />
                            )}
                          </td>
                          <td className={SEL_DOK}>
                            {berlaku ? (
                              <span className="font-bold tabular-nums text-jendela-teks">v{berlaku.versi}</span>
                            ) : (
                              <span className="text-meta text-amber-800">belum terbit</span>
                            )}
                            {draf && berlaku && (
                              <span className="ml-1.5">
                                <Lencana nada="amber">ada draf</Lencana>
                              </span>
                            )}
                          </td>
                          <td className={SEL_DOK}>
                            {ubah ? (
                              <>
                                {/* Tanggal + jam SATU baris; pengubah di baris kedua. */}
                                <span className="block whitespace-nowrap tabular-nums text-jendela-teks">{waktuTampil(ubah.diubahPada)}</span>
                                <span className="block truncate text-meta text-jendela-abu" title={ubah.diubahOleh ?? undefined}>
                                  {ubah.diubahOleh ?? '—'}
                                </span>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={SEL_DOK}>
                            <span className="inline-flex items-center gap-1.5">
                              <Link
                                href={`/hrd/pengaturan-lowongan/dokumen/${d.akarId}`}
                                onClick={(e) => e.stopPropagation()}
                                className={tombolKecilDok}
                              >
                                Sunting
                              </Link>
                              <TombolTitikTiga
                                label="Tindakan lain"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const r = e.currentTarget.getBoundingClientRect();
                                  // Dekat dasar layar: dibuka ke atas (putaran 7).
                                  const ke = window.innerHeight - r.bottom < 200 ? { atas: window.innerHeight - r.top + 4 } : {};
                                  setMenu(menu?.akarId === d.akarId ? null : { akarId: d.akarId, x: r.right, y: r.bottom, ...ke });
                                }}
                              />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pratinjau teks WhatsApp — prescreening saja; tes teknis & data diri
              dibaca di halaman penyuntingnya. */}
          {jenisDok === 'prescreening' && dipilih && (
            <aside className={`${KELAS_KARTU_HALAMAN} min-w-0 flex-[0_1_340px] px-6 py-5`}>
              <p className="m-0 text-meta font-semibold text-jendela-abu">Pratinjau teks WhatsApp</p>
              <p className="m-0 mt-1 text-dasar font-bold text-jendela-teks">
                {dipilih.judul || '(belum diberi judul)'}
                {pratinjauWa?.versi ? ` · v${pratinjauWa.versi}` : ' · draf'}
              </p>
              <p className="m-0 mt-3 text-meta text-jendela-abu">
                Isi penanda <code>{'{{pertanyaan}}'}</code> persis seperti yang dikirim.
              </p>
              <pre className="mt-2 max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-[10px] bg-jendela-latar p-3 font-sans text-isi text-jendela-teks">
                {teksWa === null
                  ? 'Memuat…'
                  : teksWa === GAGAL_PRATINJAU
                    ? 'Pratinjau gagal dimuat. Muat ulang halaman untuk mencoba lagi.'
                    : teksWa || '(belum ada pertanyaan)'}
              </pre>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-meta text-jendela-abu">Judul bagian tidak dinomori.</span>
                <button
                  type="button"
                  onClick={salinTeks}
                  disabled={!teksSiap || teksWa === ''}
                  className={tombolKecilDok}
                >
                  Salin teks
                </button>
              </div>
            </aside>
          )}
        </div>
      )}

      {/* ------------------------------------------------------- menu ⋯ */}
      {menu && menuK && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} aria-hidden />
          <div
            role="menu"
            className={`${KELAS_PANEL_MENU} fixed z-50 w-56`}
            style={{ ...(menu.atas !== undefined ? { bottom: menu.atas } : { top: menu.y + 4 }), left: Math.max(8, menu.x - 224) }}
          >
            <button
              type="button"
              role="menuitem"
              className={kelasButirMenu()}
              onClick={() => {
                setRiwayat(menuK);
                setMenu(null);
              }}
            >
              Riwayat versi
            </button>
            {menuK.peran === 'UJIAN' && (
              <button
                type="button"
                role="menuitem"
                className={kelasButirMenu()}
                onClick={async () => {
                  setMenu(null);
                  const out = await panggil(
                    '/api/hrd/screening/form',
                    { method: 'POST', body: JSON.stringify({ action: 'GANDAKAN', akarId: menuK.akarId }) },
                    `gandakan-${menuK.akarId}`,
                  );
                  if (out && typeof out.id === 'string') router.push(`/hrd/pengaturan-lowongan/dokumen/${out.id}`);
                }}
              >
                Gandakan dokumen
              </button>
            )}
            <PemisahMenu />
            <button
              type="button"
              role="menuitem"
              className={kelasButirMenu('bahaya')}
              onClick={() => {
                setBuang(menuK);
                setMenu(null);
              }}
            >
              Hapus dokumen
            </button>
          </div>
        </>
      )}

      {/* ------------------------------------------------ JENDELA: buat baru */}
      {buat && (
        <Modal
          tutup={() => setBuat(false)}
          judul={kata.buat}
          keterangan="Beri nama dulu. Pertanyaannya disusun di halaman berikutnya."
          kaki={
            <>
              <button type="button" onClick={() => setBuat(false)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                type="button"
                onClick={buatBaru}
                disabled={busy !== null || judulBaru.trim() === '' || !adaJenis}
                className={tombolJendela('utama')}
              >
                {busy === 'baru' ? 'Membuat…' : 'Buat & sunting'}
              </button>
            </>
          }
        >
          <div className="space-y-3">
            <div>
              <label className={labelIsian} htmlFor="judul-baru">
                Nama dokumen
              </label>
              <input
                id="judul-baru"
                value={judulBaru}
                onChange={(e) => setJudulBaru(e.target.value)}
                maxLength={200}
                autoFocus
                className={`mt-1 ${kotakIsian}`}
              />
              <p className="mt-1 text-meta text-jendela-abu">
                Muncul di pilihan Rincian lowongan
                {jenisDok === 'prescreening' ? '.' : ' dan jadi judul bagian di halaman kandidat.'}
              </p>
            </div>
            {!tanpaJenis && (
              <div>
                <label className={labelIsian} htmlFor="jenis-baru">
                  Jenis form
                </label>
                {jenis.length === 0 ? (
                  <p className="mt-1 text-isi text-jendela-amber-teks">
                    Belum ada jenis form. Tambahkan dulu lewat tombol “Jenis form”.
                  </p>
                ) : (
                  <Pilihan
                    id="jenis-baru"
                    value={jenisTerpilih}
                    onChange={(e) => setJenisBaru(e.target.value)}
                    className={`mt-1 ${kotakIsian}`}
                  >
                    {jenis.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.nama}
                      </option>
                    ))}
                  </Pilihan>
                )}
              </div>
            )}
            <p className="text-meta text-jendela-abu">
              Yang dibuat masih <strong>draf</strong> dan belum terpasang di lowongan mana pun.
            </p>
          </div>
        </Modal>
      )}

      {/* ---------------------------------------------- JENDELA: riwayat versi */}
      {riwayat && (
        <Modal
          tutup={() => setRiwayat(null)}
          judul={`Riwayat versi · ${riwayat.judul || '(belum diberi judul)'}`}
          keterangan="Versi yang sudah terbit tidak bisa disunting. Yang berlaku dipakai pengiriman berikutnya."
        >
          <ul className="divide-y divide-jendela-garis-bagian">
            {(daftar.find((d) => d.akarId === riwayat.akarId) ?? riwayat).versi.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0">
                  <span className="font-semibold text-jendela-teks">{v.versi === null ? 'Draf' : `v${v.versi}`}</span>
                  {v.dipakai && v.versi !== null && (
                    <span className="ml-1.5">
                      <Lencana nada="hijau">berlaku</Lencana>
                    </span>
                  )}
                  <span className="block text-meta text-jendela-abu">
                    {v.terbitPada ? `terbit ${waktuTampil(v.terbitPada)}` : `disimpan ${waktuTampil(v.diubahPada)}`}
                    {v.diubahOleh ? ` · ${v.diubahOleh}` : ''} ·{' '}
                    {v.terkirim > 0 ? `terkirim ke ${v.terkirim} kandidat` : 'belum dikirim ke siapa pun'}
                  </span>
                </span>
                <span className="flex gap-1.5">
                  {v.versi !== null && !v.dipakai && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      className={tombolJendelaKecil('sekunder')}
                      onClick={async () => {
                        const out = await panggil(
                          `/api/hrd/screening/form/${v.id}`,
                          { method: 'POST', body: JSON.stringify({ action: 'PAKAI' }) },
                          `pakai-${v.id}`,
                        );
                        if (out) setKabar(`Versi ${v.versi} sekarang berlaku.`);
                      }}
                    >
                      Berlakukan
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy !== null}
                    className={tombolJendelaKecil('bahayaGaris')}
                    onClick={() => setHapusVersi(v)}
                  >
                    {v.versi === null ? 'Buang draf' : 'Hapus'}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </Modal>
      )}

      {/* ------------------------------------------------ JENDELA: hapus versi */}
      {hapusVersi && (
        <Modal lebar="kecil" tutup={() => setHapusVersi(null)} label="Hapus versi">
          <KepalaModal
            judul={hapusVersi.versi === null ? 'Buang draf ini?' : `Hapus versi ${hapusVersi.versi}?`}
            tutup={() => setHapusVersi(null)}
          />
          <div className="space-y-4 px-7 py-5">
            {hapusVersi.terkirim > 0 && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                <strong>Versi ini sudah dikirim ke {hapusVersi.terkirim} kandidat, jadi tidak bisa dihapus.</strong>{' '}
                Kalau tidak dipakai lagi, berlakukan versi lain.
              </p>
            )}
            {hapusVersi.dipakai && hapusVersi.terkirim === 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                Ini versi yang <strong>sedang berlaku</strong>. Setelah dihapus, versi terbit tertinggi
                yang tersisa jadi berlaku.
              </p>
            )}
            <p className="text-isi text-jendela-abu">Penghapusan ini tidak bisa dibatalkan.</p>
            <KakiModal diDalamIsi>
              <button type="button" onClick={() => setHapusVersi(null)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                type="button"
                disabled={busy !== null}
                className={tombolJendela('bahaya')}
                onClick={async () => {
                  const v = hapusVersi;
                  const out = await panggil(`/api/hrd/screening/form/${v.id}`, { method: 'DELETE' }, `hapus-${v.id}`);
                  setHapusVersi(null);
                  if (out) {
                    setKabar(
                      v.versi === null
                        ? 'Draf dibuang. Versi yang terbit tidak ikut berubah.'
                        : `Versi ${v.versi} dihapus.` + (out.gantinya ? ` Versi ${out.gantinya} yang sekarang berlaku.` : ''),
                    );
                  }
                }}
              >
                {busy?.startsWith('hapus-') ? 'Menghapus…' : 'Hapus'}
              </button>
            </KakiModal>
          </div>
        </Modal>
      )}

      {/* ------------------------------------------- JENDELA: hapus dokumen */}
      {buang && (
        <Modal lebar="kecil" tutup={() => setBuang(null)} label="Hapus dokumen">
          <KepalaModal
            judul={`Hapus “${buang.judul || '(belum diberi judul)'}” beserta semua versinya?`}
            tutup={() => setBuang(null)}
          />
          <div className="space-y-4 px-7 py-5">
            {buang.versi.reduce((n, v) => n + v.terkirim, 0) > 0 ? (
              <p className="text-isi text-jendela-teks">
                <strong>Sudah dikirim ke {buang.versi.reduce((n, v) => n + v.terkirim, 0)} kandidat,</strong> jadi
                dokumen ini hanya dikeluarkan dari pustaka. Jawaban yang masuk tetap bisa dibaca.
              </p>
            ) : (
              <p className="text-isi text-jendela-teks">
                Belum pernah dikirim, jadi <strong>{buang.versi.length} versinya dihapus permanen</strong>.
              </p>
            )}
            {buang.lowongan > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                <strong>{buang.lowongan} lowongan memasang dokumen ini</strong> (termasuk yang ditutup) dan akan
                dilepaskan.
              </p>
            )}
            <KakiModal diDalamIsi>
              <button type="button" onClick={() => setBuang(null)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                type="button"
                disabled={busy !== null}
                className={tombolJendela('bahaya')}
                onClick={async () => {
                  const k = buang;
                  const out = await panggil(
                    `/api/hrd/screening/form/${k.akarId}?keluarga=1`,
                    { method: 'DELETE' },
                    `buang-${k.akarId}`,
                  );
                  setBuang(null);
                  if (!out) return;
                  const lowongan = Array.isArray(out.lowongan) ? (out.lowongan as string[]) : [];
                  setKabar(
                    (out.cara === 'ARSIP'
                      ? `"${out.judul}" dikeluarkan dari pustaka. Sudah dikirim ke ${out.dipakaiKandidat} kandidat, jadi pertanyaannya tidak dihapus. Jawaban yang sudah masuk tetap bisa dibaca lengkap.`
                      : `"${out.judul}" dihapus beserta ${out.versi} versinya.`) +
                      (lowongan.length > 0 ? ` Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')}.` : ''),
                  );
                }}
              >
                {busy?.startsWith('buang-') ? 'Memproses…' : 'Hapus dokumen'}
              </button>
            </KakiModal>
          </div>
        </Modal>
      )}

      {kelolaJenis && <KelolaJenis jenis={jenis} tutup={() => setKelolaJenis(false)} panggil={panggil} busy={busy} />}
    </div>
  );
}

/**
 * Jenis form data diri — dipindah apa adanya dari panel `FormManager` lama.
 * Jenis cuma label pengelompokan; yang masih dipakai form tidak bisa dihapus.
 */
function KelolaJenis({
  jenis,
  tutup,
  panggil,
  busy,
}: {
  jenis: JenisFormPilihan[];
  tutup: () => void;
  panggil: (url: string, init: RequestInit, tag: string) => Promise<Record<string, unknown> | null>;
  busy: string | null;
}) {
  const [nama, setNama] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [kabar, setKabar] = useState<string | null>(null);
  /** Hapus dua langkah (27 Oktober 2026, permintaan HRD) — satu klik dulu langsung menghapus. */
  const [yakinHapus, setYakinHapus] = useState<string | null>(null);
  const masalah = useMemo(
    () => (nama.trim() === '' ? [] : periksaNamaJenisForm(nama, jenis.map((j) => j.nama))),
    [nama, jenis],
  );
  const kotakNama = useRef<HTMLInputElement>(null);

  return (
    <Modal
      tutup={tutup}
      judul="Jenis form"
      keterangan="Jenis hanya label pengelompok. Pertanyaan ke kandidat tidak berubah."
    >
      <div className="space-y-3">
        {kabar && <p className="rounded-lg bg-brand-50 p-2 text-meta text-jendela-hijau">{kabar}</p>}
        {jenis.length === 0 ? (
          <p className="text-isi text-jendela-abu">Belum ada jenis. Tanpa satu pun jenis, formulir data diri tidak bisa dibuat.</p>
        ) : (
          <ul className="space-y-2">
            {jenis.map((j) => (
              <li key={j.id} className="flex items-start justify-between gap-2 rounded-xl border border-jendela-garis-kartu p-3">
                <span className="min-w-0">
                  <span className="block text-isi font-medium text-jendela-teks">{j.nama}</span>
                  {j.keterangan && <span className="text-meta text-jendela-abu">{j.keterangan}</span>}
                </span>
                {j.bawaan ? (
                  <span className="shrink-0 text-meta text-jendela-abu">bawaan</span>
                ) : yakinHapus === j.id ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="text-meta text-jendela-merah">Hapus jenis ini?</span>
                    <button
                      type="button"
                      disabled={busy !== null}
                      className={tombolJendelaKecil('bahaya')}
                      onClick={async () => {
                        const out = await panggil(
                          `/api/hrd/screening/jenis-form?id=${encodeURIComponent(j.id)}`,
                          { method: 'DELETE' },
                          `hapus-jenis-${j.id}`,
                        );
                        setYakinHapus(null);
                        if (out) setKabar(`Jenis "${out.nama}" dihapus.`);
                      }}
                    >
                      Ya, hapus
                    </button>
                    <button type="button" onClick={() => setYakinHapus(null)} className={tombolJendelaKecil('sekunder')}>
                      Batal
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy !== null}
                    aria-label={`Hapus jenis ${j.nama}`}
                    className={kelasTombol('bahayaGaris', 'kecil', 'shrink-0')}
                    onClick={() => setYakinHapus(j.id)}
                  >
                    Hapus
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2 border-t border-jendela-garis-bagian pt-3">
          <label className={labelIsian} htmlFor="nama-jenis">
            Tambah jenis
          </label>
          <input
            ref={kotakNama}
            id="nama-jenis"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            maxLength={60}
            placeholder="Nama jenis"
            className={kotakIsian}
          />
          <input
            value={keterangan}
            onChange={(e) => setKeterangan(e.target.value)}
            maxLength={300}
            placeholder="Keterangan (boleh kosong)"
            aria-label="Keterangan jenis"
            className={kotakIsian}
          />
          {masalah.length > 0 && (
            <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
              {masalah.map((m, i) => (
                <li key={i}>• {m.pesan}</li>
              ))}
            </ul>
          )}
          <button
            type="button"
            disabled={busy !== null || nama.trim() === '' || masalah.length > 0}
            className={tombolJendela('utama')}
            onClick={async () => {
              const out = await panggil(
                '/api/hrd/screening/jenis-form',
                { method: 'POST', body: JSON.stringify({ nama, keterangan }) },
                'jenis-baru',
              );
              if (out) {
                setNama('');
                setKeterangan('');
                setKabar(`Jenis "${out.nama}" ditambahkan.`);
                kotakNama.current?.focus();
              }
            }}
          >
            {busy === 'jenis-baru' ? 'Menambahkan…' : 'Tambah jenis'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
