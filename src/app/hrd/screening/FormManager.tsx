'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  LABEL_BENTUK,
  SEMUA_BENTUK,
  butuhPilihan,
  periksaFormTerbit,
  periksaNamaJenisForm,
  type BentukJawaban,
  type JenisFormPilihan,
  type PertanyaanDraf,
} from '@/lib/screening';
import Modal from '../_ui/Modal';
import { Panel, PanelHead, Pil } from '../_ui/Panel';
import { kotakIsian, labelIsian, tombolKecil, tombolUtama, waktuTampil } from './_ui';

export type VersiForm = {
  id: string;
  versi: number | null;
  judul: string;
  jenisId: string;
  jenisNama: string;
  terbitPada: string | null;
  dipakai: boolean;
  disusunOleh: string | null;
  diubahPada: string;
  /** Berapa tautan yang benar-benar mengirim versi ini. */
  terkirim: number;
  pertanyaan: PertanyaanDraf[];
};

export type KeluargaForm = {
  akarId: string;
  judul: string;
  jenisId: string;
  jenisNama: string;
  /** Berapa lowongan memakai form ini. */
  lowongan: number;
  versi: VersiForm[];
};

type Draf = {
  judul: string;
  jenisId: string;
  pertanyaan: PertanyaanDraf[];
};

function drafDari(v: VersiForm): Draf {
  return {
    judul: v.judul,
    jenisId: v.jenisId,
    pertanyaan: v.pertanyaan.map((p) => ({ ...p, pilihan: [...p.pilihan] })),
  };
}

function versiBerlaku(k: KeluargaForm): VersiForm | null {
  return (
    k.versi.find((v) => v.dipakai) ?? k.versi.find((v) => v.terbitPada !== null) ?? k.versi[0] ?? null
  );
}

function drafnya(k: KeluargaForm): VersiForm | undefined {
  return k.versi.find((v) => v.terbitPada === null);
}

/**
 * Pustaka form pertanyaan screening.
 *
 * BENTUKNYA "pilih form dulu, lalu kelola pertanyaannya" (24 Agustus 2026),
 * menggantikan tabel yang menampilkan seluruh versi seluruh form sekaligus.
 * Yang dikerjakan HRD di halaman ini hampir selalu satu form pada satu waktu —
 * menambah pertanyaan, mengubah urutannya — dan tabel yang memuat semuanya
 * membuat pekerjaan itu dimulai dengan mencari barisnya lebih dulu.
 *
 * Aturan versinya sama persis dengan pustaka naskah, dan itu disengaja: dua
 * pustaka yang aturannya sama sebaiknya juga sama cara memakainya, supaya
 * perbedaan perilaku di antara keduanya tidak muncul dari kelalaian.
 *
 * Yang TIDAK ada di sini: empat isian baku (nama, jenjang jabatan, posisi,
 * email). Keempatnya selalu ikut di paling atas pada form apa pun — apa pun
 * jenisnya — dan tidak bisa disunting. Kalau bisa, HRD dapat menghapusnya tanpa
 * sengaja dan form kehilangan satu-satunya cara mengenali siapa yang mengisi.
 * Itu tetap berlaku setelah jenis form bisa ditambah sendiri.
 */
export default function FormManager({
  keluarga,
  jenis,
}: {
  keluarga: KeluargaForm[];
  jenis: JenisFormPilihan[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  /** Form yang sedang dikelola. */
  const [pilih, setPilih] = useState<string | null>(keluarga[0]?.akarId ?? null);

  /** Draf yang sedang disunting; null berarti yang tampil versi terbit. */
  const [sunting, setSunting] = useState<string | null>(null);
  const [draf, setDraf] = useState<Draf | null>(null);

  /** Kotak "tambah pertanyaan" di bawah daftar. */
  const [teksBaru, setTeksBaru] = useState('');
  const [bentukBaru, setBentukBaru] = useState<BentukJawaban>('TEKS_SINGKAT');

  /** Jendela "Buat form baru". */
  const [judulBaru, setJudulBaru] = useState('');
  const [jenisBaru, setJenisBaru] = useState(jenis[0]?.id ?? '');

  /** Versi yang sedang dikonfirmasi penghapusannya. */
  const [hapus, setHapus] = useState<VersiForm | null>(null);
  /** Form UTUH yang sedang dikonfirmasi pembuangannya — seluruh versinya. */
  const [buang, setBuang] = useState<KeluargaForm | null>(null);

  /** Jendela "Tambah jenis form". */
  const [tambahJenis, setTambahJenis] = useState(false);
  const [namaJenis, setNamaJenis] = useState('');
  const [keteranganJenis, setKeteranganJenis] = useState('');

  const masalah = useMemo(() => (draf ? periksaFormTerbit(draf) : []), [draf]);
  const masalahJenis = useMemo(
    () => (namaJenis.trim() === '' ? [] : periksaNamaJenisForm(namaJenis, jenis.map((j) => j.nama))),
    [namaJenis, jenis],
  );

  const versiPer = new Map(keluarga.flatMap((k) => k.versi).map((v) => [v.id, v]));
  const jenisPer = new Map(jenis.map((j) => [j.id, j]));

  const dipilih = keluarga.find((k) => k.akarId === pilih) ?? null;
  const berlaku = dipilih ? versiBerlaku(dipilih) : null;
  const drafDipilih = dipilih ? drafnya(dipilih) : undefined;

  /** Yang sedang ditampilkan daftar pertanyaannya. */
  const tampil: Draf | null = draf ?? (berlaku ? drafDari(berlaku) : null);

  async function panggil(url: string, init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  function ubah(bagian: Partial<Draf>) {
    setDraf((d) => (d ? { ...d, ...bagian } : d));
  }

  function ubahPertanyaan(i: number, bagian: Partial<PertanyaanDraf>) {
    setDraf((d) => {
      if (!d) return d;
      const daftar = [...d.pertanyaan];
      daftar[i] = { ...daftar[i], ...bagian };
      return { ...d, pertanyaan: daftar };
    });
  }

  function geser(dari: number, ke: number) {
    setDraf((d) => {
      if (!d || ke < 0 || ke >= d.pertanyaan.length) return d;
      const daftar = [...d.pertanyaan];
      const [diambil] = daftar.splice(dari, 1);
      daftar.splice(ke, 0, diambil);
      return { ...d, pertanyaan: daftar };
    });
  }

  /**
   * Membuka draf form yang sedang dipilih untuk disunting.
   *
   * Kalau belum ada drafnya, satu dibuat dulu — disalin dari versi berlaku.
   * Tanpa langkah ini, "tambah pertanyaan" akan menyunting versi yang sudah
   * terbit, dan tautan yang sudah dikirim ikut berubah isinya.
   */
  async function bukaDraf(k: KeluargaForm): Promise<boolean> {
    const ada = drafnya(k);
    if (ada) {
      setSunting(ada.id);
      setDraf(drafDari(ada));
      return true;
    }

    const out = await panggil(
      '/api/hrd/screening/form',
      { method: 'POST', body: JSON.stringify({ action: 'VERSI', akarId: k.akarId }) },
      `versi-${k.akarId}`,
    );
    if (!out || typeof out.id !== 'string') return false;

    const sumber = versiBerlaku(k);
    if (!sumber) return false;
    setSunting(out.id);
    setDraf(drafDari(sumber));
    setKabar(
      'Draf baru dibuat, disalin dari versi yang berlaku. Versi yang sudah terkirim tidak ikut berubah.',
    );
    return true;
  }

  async function tambahPertanyaan() {
    if (!dipilih || teksBaru.trim() === '') return;

    // Drafnya dibuka lebih dulu kalau belum ada. Ini yang membuat "ketik lalu
    // tekan tambah" tetap aman pada form yang sudah terbit.
    if (!draf) {
      const siap = await bukaDraf(dipilih);
      if (!siap) return;
    }

    setDraf((d) =>
      d
        ? {
            ...d,
            pertanyaan: [
              ...d.pertanyaan,
              { label: teksBaru.trim(), bentuk: bentukBaru, hint: null, pilihan: [], wajib: true },
            ],
          }
        : d,
    );
    setTeksBaru('');
  }

  async function simpan(mode: 'SIMPAN' | 'TERBIT' | 'TERBIT_BERLAKU') {
    if (!sunting || !draf) return;

    const tersimpan = await panggil(
      `/api/hrd/screening/form/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      mode === 'SIMPAN' ? 'simpan' : 'terbit',
    );
    if (!tersimpan) return;

    if (mode === 'SIMPAN') {
      setKabar('Draf tersimpan. Belum bisa dipakai lowongan — tekan Terbitkan untuk itu.');
      return;
    }

    const out = await panggil(
      `/api/hrd/screening/form/${sunting}`,
      {
        method: 'POST',
        body: JSON.stringify({ action: 'TERBITKAN', berlakukan: mode === 'TERBIT_BERLAKU' }),
      },
      'terbit',
    );
    if (out) {
      setSunting(null);
      setDraf(null);
      setKabar(
        `Terbit sebagai versi ${out.versi}. Pilih form ini di halaman Lowongan supaya ikut terkirim.`,
      );
    }
  }

  async function hapusVersi(v: VersiForm) {
    const out = await panggil(`/api/hrd/screening/form/${v.id}`, { method: 'DELETE' }, `hapus-${v.id}`);
    setHapus(null);
    if (!out) return;

    if (sunting === v.id) {
      setSunting(null);
      setDraf(null);
    }
    setKabar(
      v.versi === null
        ? 'Draf dibuang. Versi yang terbit tidak ikut berubah.'
        : `Versi ${v.versi} dihapus.` +
          (out.gantinya ? ` Versi ${out.gantinya} yang sekarang berlaku.` : ''),
    );
  }

  /**
   * Membuang seluruh form. Caranya ditentukan server, bukan di sini.
   *
   * Berbeda dari naskah, lowongan yang kehilangan formnya TIDAK berhenti bisa
   * menerbitkan tautan: empat isian baku selalu ikut, jadi paket form yang
   * kosong tetap sah. Yang tetap harus disebutkan adalah nama lowongannya —
   * pertanyaan yang hilang dari sana tidak memunculkan error apa pun, dan yang
   * menemukannya belakangan cuma orang yang membaca jawaban dan bertanya ke mana
   * perginya satu bagian.
   */
  async function buangForm(k: KeluargaForm) {
    const out = await panggil(
      `/api/hrd/screening/form/${k.akarId}?keluarga=1`,
      { method: 'DELETE' },
      `buang-${k.akarId}`,
    );
    setBuang(null);
    if (!out) return;

    if (pilih === k.akarId) setPilih(keluarga.find((x) => x.akarId !== k.akarId)?.akarId ?? null);
    setSunting(null);
    setDraf(null);

    const lowongan = Array.isArray(out.lowongan) ? (out.lowongan as string[]) : [];
    setKabar(
      (out.cara === 'ARSIP'
        ? `"${out.judul}" dikeluarkan dari pustaka. Form ini sudah dikirim ke ${out.dipakaiKandidat} kandidat, jadi pertanyaannya TIDAK dihapus — jawaban yang sudah masuk tetap bisa dibaca lengkap. Yang hilang hanya tempatnya di daftar ini dan di halaman Lowongan.`
        : `"${out.judul}" dihapus beserta ${out.versi} versinya. Belum pernah dikirim ke siapa pun, jadi tidak ada jawaban yang terpengaruh.`) +
        (lowongan.length > 0
          ? ` Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')} — tautan screening lowongan itu tetap bisa diterbitkan, hanya tanpa bagian pertanyaan ini.`
          : ''),
    );
  }

  const adaJenis = jenis.length > 0;

  return (
    <>
      {error && (
        <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      {kabar && (
        <p className="mt-4 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
          {kabar}
        </p>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        {/* ============================================ KIRI: kelola satu form */}
        <Panel>
          <div className="border-b border-slate-100 px-5 py-4">
            <p className={labelIsian}>Pilih form untuk dikelola pertanyaannya</p>

            {keluarga.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                Belum ada form. Empat isian baku — <strong>nama, jenjang jabatan, posisi,
                email</strong> — selalu ikut di setiap tautan screening, jadi{' '}
                <strong>alurnya tetap jalan tanpa satu form pun</strong>. Buat form di sebelah kanan
                kalau ada yang perlu ditanyakan lebih dari itu.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {keluarga.map((k) => {
                  const aktif = k.akarId === pilih;
                  const jml = (versiBerlaku(k)?.pertanyaan.length ?? 0);
                  return (
                    <button
                      key={k.akarId}
                      onClick={() => {
                        // Draf yang sedang diketik ditutup saat pindah form —
                        // membawanya ke form lain berarti menyimpan pertanyaan
                        // ke tempat yang tidak sedang dilihat siapa pun.
                        setSunting(null);
                        setDraf(null);
                        setTeksBaru('');
                        setPilih(k.akarId);
                      }}
                      className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
                        aktif
                          ? 'bg-brand-600 text-white shadow-sm'
                          : 'bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {k.judul || '(belum diberi judul)'}
                      <span
                        className={`ml-2 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                          aktif ? 'bg-white/20' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {jml}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {dipilih && tampil && (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="min-w-0">
                  <h3 className="font-semibold text-slate-900">
                    Butir pertanyaan: {dipilih.judul || '(belum diberi judul)'}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Daftar pertanyaan yang harus dijawab pelamar kalau form ini dipakai lowongannya.
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Pil text={dipilih.jenisNama} cls="bg-slate-100 text-slate-700" />
                    {berlaku && berlaku.terbitPada !== null ? (
                      <Pil text={`v${berlaku.versi} berlaku`} cls="bg-brand-100 text-brand-800" />
                    ) : (
                      <Pil text="Belum pernah terbit" cls="bg-slate-100 text-slate-600" />
                    )}
                    {drafDipilih && <Pil text="Ada draf" cls="bg-amber-100 text-amber-800" />}
                    <span className="text-xs text-slate-500">
                      {dipilih.lowongan === 0 ? (
                        <span className="text-amber-700">Belum dipakai lowongan mana pun</span>
                      ) : (
                        `Dipakai ${dipilih.lowongan} lowongan`
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {!draf && (
                    <button
                      onClick={() => bukaDraf(dipilih)}
                      disabled={busy !== null}
                      className={tombolKecil}
                    >
                      {drafDipilih ? 'Sunting draf' : 'Buat versi baru'}
                    </button>
                  )}
                  {draf && (
                    <button
                      onClick={() => {
                        setSunting(null);
                        setDraf(null);
                      }}
                      className={tombolKecil}
                    >
                      Tutup tanpa menyimpan
                    </button>
                  )}
                  <button
                    onClick={() => setBuang(dipilih)}
                    disabled={busy !== null}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    Hapus form
                  </button>
                </div>
              </div>

              {/* Riwayat versi DITUTUP secara bawaan. Yang dikerjakan di halaman
                  ini hampir selalu versi yang berlaku; daftar versi lama cuma
                  dibuka saat ada yang perlu dibuang atau ditelusuri, dan kalau
                  selalu terbentang ia mendorong daftar pertanyaan ke bawah. */}
              <details className="group border-b border-slate-100 px-5 py-2">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-xs font-medium text-slate-500 transition hover:text-slate-800">
                  <span aria-hidden className="text-[10px] transition group-open:rotate-90">
                    ▶
                  </span>
                  Riwayat versi ({dipilih.versi.length})
                </summary>
                <ul className="mt-2 space-y-1">
                  {dipilih.versi.map((v) => (
                    <li
                      key={v.id}
                      className="flex flex-wrap items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
                    >
                      <span className="font-medium tabular-nums text-slate-700">
                        {v.versi === null ? 'Draf' : `v${v.versi}`}
                      </span>
                      {v.dipakai && v.terbitPada !== null && (
                        <Pil text="berlaku" cls="bg-brand-100 text-brand-800" />
                      )}
                      <span className="text-slate-500">
                        {v.terkirim === 0
                          ? 'belum dikirim ke siapa pun'
                          : `terkirim ke ${v.terkirim} kandidat`}
                      </span>
                      <span className="ml-auto flex gap-1.5">
                        {v.terbitPada !== null && !v.dipakai && (
                          <button
                            onClick={async () => {
                              const out = await panggil(
                                `/api/hrd/screening/form/${v.id}`,
                                { method: 'POST', body: JSON.stringify({ action: 'PAKAI' }) },
                                `pakai-${v.id}`,
                              );
                              if (out) setKabar(`Versi ${out.versi} sekarang yang berlaku.`);
                            }}
                            disabled={busy !== null}
                            className="rounded px-2 py-1 font-medium text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                          >
                            Berlakukan
                          </button>
                        )}
                        {/* Tombolnya tetap muncul walau nanti ditolak: alasan
                            penolakannya — berapa kandidat sudah menerimanya —
                            justru yang perlu dibaca HRD. */}
                        <button
                          onClick={() => setHapus(v)}
                          disabled={busy !== null}
                          className="rounded px-2 py-1 font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          Hapus
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              </details>

              {draf && (
                <div className="grid gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-4 sm:grid-cols-[2fr,1fr]">
                  <div>
                    <label className={labelIsian} htmlFor="judul-form">
                      Judul form
                    </label>
                    <input
                      id="judul-form"
                      value={draf.judul}
                      onChange={(e) => ubah({ judul: e.target.value })}
                      maxLength={200}
                      placeholder="Kompetensi — Data Analyst"
                      className={`mt-1 ${kotakIsian}`}
                    />
                  </div>
                  <div>
                    <label className={labelIsian} htmlFor="jenis-form">
                      Jenis form
                    </label>
                    <select
                      id="jenis-form"
                      value={draf.jenisId}
                      onChange={(e) => ubah({ jenisId: e.target.value })}
                      className={`mt-1 ${kotakIsian}`}
                    >
                      {jenis.map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.nama}
                        </option>
                      ))}
                    </select>
                    {jenisPer.get(draf.jenisId)?.keterangan && (
                      <p className="mt-1 text-xs text-slate-500">
                        {jenisPer.get(draf.jenisId)!.keterangan}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {masalah.length > 0 && (
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-3">
                  <p className="text-sm font-semibold text-amber-900">
                    Belum bisa diterbitkan — {masalah.length} hal perlu dibereskan:
                  </p>
                  <ul className="mt-1.5 space-y-0.5 text-sm text-amber-900">
                    {masalah.map((m, i) => (
                      <li key={i}>
                        • {m.pertanyaan !== null && <strong>Pertanyaan {m.pertanyaan}: </strong>}
                        {m.pesan}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-3 px-5 py-4">
                {tampil.pertanyaan.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-400">
                    Belum ada pertanyaan. Form tanpa pertanyaan tidak bisa diterbitkan — kalau yang
                    dibutuhkan cuma perjanjian, lowongan tidak perlu memakai form sama sekali.
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {tampil.pertanyaan.map((p, i) => (
                      <li
                        key={i}
                        className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm"
                      >
                        <div className="flex flex-wrap items-start gap-2">
                          <span className="mt-2 w-5 shrink-0 tabular-nums text-sm font-semibold text-slate-400">
                            {i + 1}.
                          </span>

                          {draf ? (
                            <input
                              value={p.label}
                              onChange={(e) => ubahPertanyaan(i, { label: e.target.value })}
                              placeholder="Tulis pertanyaannya"
                              maxLength={400}
                              aria-label={`Pertanyaan ${i + 1}`}
                              className={`min-w-0 flex-1 ${kotakIsian}`}
                            />
                          ) : (
                            <span className="min-w-0 flex-1 py-2 text-sm font-medium text-slate-800">
                              {p.label || `(pertanyaan ${i + 1} belum ditulis)`}
                            </span>
                          )}

                          {draf && (
                            <div className="flex shrink-0 gap-1">
                              <button
                                onClick={() => geser(i, i - 1)}
                                disabled={i === 0}
                                aria-label={`Naikkan pertanyaan ${i + 1}`}
                                className="rounded-lg border border-slate-200 px-2 py-2 text-xs disabled:opacity-30"
                              >
                                ▲
                              </button>
                              <button
                                onClick={() => geser(i, i + 1)}
                                disabled={i === tampil.pertanyaan.length - 1}
                                aria-label={`Turunkan pertanyaan ${i + 1}`}
                                className="rounded-lg border border-slate-200 px-2 py-2 text-xs disabled:opacity-30"
                              >
                                ▼
                              </button>
                              <button
                                onClick={() =>
                                  ubah({ pertanyaan: draf.pertanyaan.filter((_, j) => j !== i) })
                                }
                                aria-label={`Hapus pertanyaan ${i + 1}`}
                                className="rounded-lg border border-red-200 px-2 py-2 text-xs text-red-600 transition hover:bg-red-50"
                              >
                                ✕
                              </button>
                            </div>
                          )}
                        </div>

                        {draf ? (
                          <div className="mt-2 grid gap-2 pl-7 sm:grid-cols-[auto,1fr,auto]">
                            <div>
                              <label className={labelIsian} htmlFor={`bentuk-${i}`}>
                                Bentuk jawaban
                              </label>
                              <select
                                id={`bentuk-${i}`}
                                value={p.bentuk}
                                onChange={(e) =>
                                  ubahPertanyaan(i, { bentuk: e.target.value as BentukJawaban })
                                }
                                className={`mt-1 ${kotakIsian}`}
                              >
                                {SEMUA_BENTUK.map((b) => (
                                  <option key={b} value={b}>
                                    {LABEL_BENTUK[b]}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className={labelIsian} htmlFor={`hint-${i}`}>
                                Keterangan kecil (boleh kosong)
                              </label>
                              <input
                                id={`hint-${i}`}
                                value={p.hint ?? ''}
                                onChange={(e) => ubahPertanyaan(i, { hint: e.target.value })}
                                maxLength={400}
                                className={`mt-1 ${kotakIsian}`}
                              />
                            </div>

                            <div className="self-end">
                              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={p.wajib}
                                  onChange={(e) => ubahPertanyaan(i, { wajib: e.target.checked })}
                                  className="h-4 w-4 accent-brand-600"
                                />
                                Wajib
                              </label>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-1 pl-7 text-xs text-slate-500">
                            {LABEL_BENTUK[p.bentuk]}
                            {p.wajib ? ' · wajib' : ' · boleh dilewati'}
                            {p.hint ? ` · ${p.hint}` : ''}
                          </p>
                        )}

                        {draf && p.bentuk === 'TAUTAN' && (
                          <p className="mt-2 pl-7 text-xs text-slate-500">
                            Kandidat menempelkan satu alamat, mis. tautan Drive atau GitHub.{' '}
                            <strong>Bukan unggah berkas</strong> — penyimpanan berkas belum ada di
                            aplikasi ini.
                          </p>
                        )}

                        {draf && butuhPilihan(p.bentuk) && (
                          <div className="mt-2 pl-7">
                            <label className={labelIsian} htmlFor={`pilihan-${i}`}>
                              Daftar pilihan — satu per baris
                            </label>
                            <textarea
                              id={`pilihan-${i}`}
                              value={p.pilihan.join('\n')}
                              onChange={(e) =>
                                ubahPertanyaan(i, { pilihan: e.target.value.split('\n') })
                              }
                              rows={Math.max(3, Math.min(10, p.pilihan.length + 1))}
                              placeholder={'Bersedia\nTidak bersedia'}
                              className={`mt-1 ${kotakIsian}`}
                            />
                            <p className="mt-1 text-xs text-slate-500">
                              Minimal dua. Baris kosong dibuang saat disimpan.
                            </p>
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Kotak tambah cepat. Mengetik lalu menekan Enter sudah cukup —
                  menyusun daftar pertanyaan berarti mengetik belasan baris
                  berturut-turut, dan mengharuskan tangan pindah ke tetikus tiap
                  baris membuat pekerjaan itu terasa jauh lebih panjang. */}
              <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
                <p className={labelIsian}>Tambah pertanyaan baru ke form ini</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={teksBaru}
                    onChange={(e) => setTeksBaru(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && teksBaru.trim() !== '' && busy === null) {
                        tambahPertanyaan();
                      }
                    }}
                    maxLength={400}
                    placeholder="Teks butir pertanyaan…"
                    aria-label="Teks pertanyaan baru"
                    className={`min-w-0 flex-1 ${kotakIsian}`}
                  />
                  <select
                    value={bentukBaru}
                    onChange={(e) => setBentukBaru(e.target.value as BentukJawaban)}
                    aria-label="Bentuk jawaban pertanyaan baru"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {SEMUA_BENTUK.map((b) => (
                      <option key={b} value={b}>
                        {LABEL_BENTUK[b]}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={tambahPertanyaan}
                    disabled={busy !== null || teksBaru.trim() === ''}
                    className={tombolUtama}
                  >
                    + Tambah pertanyaan
                  </button>
                </div>
                {!draf && (
                  <p className="mt-2 text-xs text-slate-500">
                    Form ini sudah terbit dan tidak bisa disunting. Menambah pertanyaan akan{' '}
                    <strong>membuat versi baru</strong> lebih dulu — tautan yang sudah dikirim tidak
                    ikut berubah.
                  </p>
                )}
              </div>

              {draf && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-4">
                  <span className="mr-auto text-xs text-slate-400">
                    {sunting && versiPer.get(sunting)
                      ? `Terakhir disimpan ${waktuTampil(versiPer.get(sunting)!.diubahPada)}`
                      : 'Belum pernah disimpan'}
                  </span>

                  <button
                    onClick={async () => {
                      const out = await panggil(
                        `/api/hrd/screening/form/${sunting}`,
                        { method: 'DELETE' },
                        'buang',
                      );
                      if (out) {
                        setSunting(null);
                        setDraf(null);
                        setKabar('Draf dibuang. Versi yang terbit tidak ikut berubah.');
                      }
                    }}
                    disabled={busy !== null}
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    {busy === 'buang' ? 'Membuang…' : 'Buang draf'}
                  </button>

                  <button
                    onClick={() => simpan('SIMPAN')}
                    disabled={busy !== null}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {busy === 'simpan' ? 'Menyimpan…' : 'Simpan draf'}
                  </button>

                  <button
                    onClick={() => simpan('TERBIT')}
                    disabled={busy !== null || masalah.length > 0}
                    title={
                      masalah.length > 0
                        ? 'Masih ada yang perlu dibereskan — daftarnya di atas.'
                        : 'Dibekukan dan diberi nomor versi, tapi lowongan masih memakai versi yang berlaku sekarang.'
                    }
                    className="rounded-lg border border-brand-600 px-3 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                  >
                    Terbitkan
                  </button>

                  <button
                    onClick={() => simpan('TERBIT_BERLAKU')}
                    disabled={busy !== null || masalah.length > 0}
                    className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                  >
                    {busy === 'terbit' ? 'Menerbitkan…' : 'Terbitkan & berlakukan'}
                  </button>
                </div>
              )}
            </>
          )}
        </Panel>

        {/* ============================================ KANAN: buat form & jenis */}
        <div className="space-y-5 lg:sticky lg:top-4">
          <Panel>
            <PanelHead judul="Buat form baru" hitung={`${keluarga.length} form`} />
            <div className="space-y-3 px-5 py-4">
              <p className="text-sm text-slate-600">
                Satu lowongan boleh memakai <strong>beberapa</strong> form sekaligus. Kandidat tetap
                menerima <strong>satu</strong> tautan.
              </p>

              <div>
                <label className={labelIsian} htmlFor="judul-baru">
                  Judul form
                </label>
                <input
                  id="judul-baru"
                  value={judulBaru}
                  onChange={(e) => setJudulBaru(e.target.value)}
                  maxLength={200}
                  placeholder="Kompetensi — Data Analyst"
                  className={`mt-1 ${kotakIsian}`}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Dibaca kandidat sebagai kepala bagian, dan Anda saat memilih di halaman Lowongan.
                </p>
              </div>

              <div>
                <label className={labelIsian} htmlFor="jenis-baru">
                  Jenis form
                </label>
                <select
                  id="jenis-baru"
                  value={jenisBaru}
                  onChange={(e) => setJenisBaru(e.target.value)}
                  disabled={!adaJenis}
                  className={`mt-1 ${kotakIsian}`}
                >
                  {jenis.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.nama}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={async () => {
                  const out = await panggil(
                    '/api/hrd/screening/form',
                    {
                      method: 'POST',
                      body: JSON.stringify({
                        action: 'BARU',
                        jenisId: jenisBaru,
                        judul: judulBaru,
                      }),
                    },
                    'baru',
                  );
                  if (out && typeof out.id === 'string') {
                    setSunting(out.id);
                    setDraf({ judul: judulBaru.trim(), jenisId: jenisBaru, pertanyaan: [] });
                    setPilih(out.id);
                    setJudulBaru('');
                    setKabar('Form baru dibuat. Tambahkan pertanyaannya di sebelah kiri.');
                  }
                }}
                disabled={busy !== null || judulBaru.trim() === '' || !adaJenis}
                title={
                  judulBaru.trim() === ''
                    ? 'Beri judul dulu — pertanyaan baru bisa diisi setelah formnya punya judul.'
                    : undefined
                }
                className={`w-full ${tombolUtama}`}
              >
                {busy === 'baru' ? 'Membuat…' : '+ Buat form'}
              </button>
            </div>
          </Panel>

          <Panel>
            <PanelHead judul="Jenis form" hitung={`${jenis.length} jenis`}>
              <button onClick={() => setTambahJenis(true)} className={tombolKecil}>
                + Tambah jenis
              </button>
            </PanelHead>
            <div className="space-y-2 px-5 py-4">
              {jenis.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Belum ada jenis. Tanpa satu pun jenis, form tidak bisa dibuat — tambahkan dulu.
                </p>
              ) : (
                jenis.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800">{j.nama}</p>
                      {j.keterangan && (
                        <p className="mt-0.5 text-xs text-slate-500">{j.keterangan}</p>
                      )}
                    </div>
                    {j.bawaan ? (
                      <span className="shrink-0 text-xs text-slate-400">bawaan</span>
                    ) : (
                      <button
                        onClick={async () => {
                          const out = await panggil(
                            `/api/hrd/screening/jenis-form?id=${encodeURIComponent(j.id)}`,
                            { method: 'DELETE' },
                            `hapus-jenis-${j.id}`,
                          );
                          if (out) setKabar(`Jenis "${out.nama}" dihapus.`);
                        }}
                        disabled={busy !== null}
                        aria-label={`Hapus jenis ${j.nama}`}
                        className="shrink-0 rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                ))
              )}

              <p className="pt-1 text-xs text-slate-500">
                Jenis cuma <strong>label pengelompokan</strong>. Empat isian baku — nama, jenjang
                jabatan, posisi, email — selalu ikut di setiap tautan, apa pun jenis formnya.
              </p>
            </div>
          </Panel>
        </div>
      </div>

      {/* ------------------------------------------------ JENDELA: hapus versi */}
      {hapus && (
        <Modal tutup={() => setHapus(null)} label="Hapus versi form">
          <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="font-semibold text-slate-900">
              {hapus.versi === null ? 'Buang draf ini?' : `Hapus versi ${hapus.versi}?`}
            </h2>

            <p className="text-sm text-slate-600">
              {hapus.judul || '(belum diberi judul)'} — {hapus.pertanyaan.length} pertanyaan.
            </p>

            {hapus.terkirim > 0 && (
              <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <strong>Versi ini sudah dikirim ke {hapus.terkirim} kandidat.</strong> Server akan
                menolak menghapusnya. Pertanyaan yang mereka baca harus tetap bisa dibuka — itulah
                yang menerangkan jawaban mereka. Kalau tidak dipakai lagi, berlakukan versi lain.
              </p>
            )}

            {hapus.dipakai && hapus.terkirim === 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Ini versi yang <strong>sedang berlaku</strong>. Setelah dihapus, versi terbit
                tertinggi yang tersisa otomatis menggantikannya. Kalau tidak ada yang tersisa, form
                ini tidak lagi ikut di tautan mana pun — tautannya tetap terbit, hanya tanpa bagian
                pertanyaan ini.
              </p>
            )}

            <p className="text-sm text-slate-500">Penghapusan ini tidak bisa dibatalkan.</p>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setHapus(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={() => hapusVersi(hapus)}
                disabled={busy !== null}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {busy?.startsWith('hapus-') ? 'Menghapus…' : 'Hapus'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ----------------------------------------- JENDELA: buang seluruh form */}
      {buang && (
        <Modal tutup={() => setBuang(null)} label="Hapus form">
          <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="font-semibold text-slate-900">
              Hapus “{buang.judul || '(belum diberi judul)'}” beserta semua versinya?
            </h2>

            {(() => {
              const terkirim = buang.versi.reduce((n, v) => n + v.terkirim, 0);
              return terkirim > 0 ? (
                <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                  <strong>Form ini sudah dikirim ke {terkirim} kandidat,</strong> jadi
                  pertanyaannya tidak dihapus — hanya dikeluarkan dari pustaka. Jawaban yang sudah
                  masuk tetap bisa dibaca lengkap dengan pertanyaannya. Yang hilang cuma tempatnya
                  di daftar ini dan pilihannya di halaman <strong>Lowongan</strong>.
                </p>
              ) : (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  Belum pernah dikirim ke siapa pun, jadi{' '}
                  <strong>
                    {buang.versi.length} versinya benar-benar dihapus dan tidak bisa dikembalikan
                  </strong>
                  .
                </p>
              );
            })()}

            {buang.lowongan > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <strong>{buang.lowongan} lowongan memakai form ini</strong> dan akan dilepaskan.
                Tautan screening lowongan itu <strong>tetap bisa diterbitkan</strong> — empat isian
                baku selalu ikut — hanya tanpa bagian pertanyaan ini. Namanya kami sebutkan setelah
                ini.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setBuang(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={() => buangForm(buang)}
                disabled={busy !== null}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {busy?.startsWith('buang-') ? 'Memproses…' : 'Hapus form'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* -------------------------------------------- JENDELA: tambah jenis form */}
      {tambahJenis && (
        <Modal tutup={() => setTambahJenis(false)} label="Tambah jenis form">
          <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="font-semibold text-slate-900">Tambah jenis form</h2>

            <p className="text-sm text-slate-600">
              Jenis dipakai mengelompokkan form supaya enam bulan lagi masih terbaca untuk apa satu
              form disusun. Ia <strong>tidak</strong> mengubah apa yang ditanyakan ke kandidat.
            </p>

            <div>
              <label className={labelIsian} htmlFor="nama-jenis">
                Nama jenis
              </label>
              <input
                id="nama-jenis"
                value={namaJenis}
                onChange={(e) => setNamaJenis(e.target.value)}
                maxLength={60}
                autoFocus
                placeholder="Kesesuaian & gaji"
                className={`mt-1 ${kotakIsian}`}
              />
            </div>

            <div>
              <label className={labelIsian} htmlFor="ket-jenis">
                Keterangan (boleh kosong)
              </label>
              <input
                id="ket-jenis"
                value={keteranganJenis}
                onChange={(e) => setKeteranganJenis(e.target.value)}
                maxLength={300}
                placeholder="Satu kalimat: isinya kira-kira apa."
                className={`mt-1 ${kotakIsian}`}
              />
            </div>

            {masalahJenis.length > 0 && (
              <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                {masalahJenis.map((m, i) => (
                  <li key={i}>• {m.pesan}</li>
                ))}
              </ul>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setTambahJenis(false)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={async () => {
                  const out = await panggil(
                    '/api/hrd/screening/jenis-form',
                    {
                      method: 'POST',
                      body: JSON.stringify({ nama: namaJenis, keterangan: keteranganJenis }),
                    },
                    'jenis-baru',
                  );
                  if (out) {
                    setTambahJenis(false);
                    setNamaJenis('');
                    setKeteranganJenis('');
                    if (typeof out.id === 'string') setJenisBaru(out.id);
                    setKabar(`Jenis "${out.nama}" ditambahkan.`);
                  }
                }}
                disabled={busy !== null || namaJenis.trim() === '' || masalahJenis.length > 0}
                className={tombolUtama}
              >
                {busy === 'jenis-baru' ? 'Menambahkan…' : 'Tambah jenis'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
