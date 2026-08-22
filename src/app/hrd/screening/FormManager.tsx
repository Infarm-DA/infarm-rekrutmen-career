'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  KETERANGAN_JENIS_FORM,
  LABEL_BENTUK,
  LABEL_JENIS_FORM,
  SEMUA_BENTUK,
  SEMUA_JENIS_FORM,
  butuhPilihan,
  periksaFormTerbit,
  type BentukJawaban,
  type JenisForm,
  type PertanyaanDraf,
} from '@/lib/screening';
import { Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from '../_ui/Panel';
import { kotakIsian, labelIsian, tombolKecil, tombolUtama, waktuTampil } from './_ui';

export type VersiForm = {
  id: string;
  versi: number | null;
  judul: string;
  jenis: JenisForm;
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
  jenis: JenisForm;
  /** Berapa lowongan memakai form ini. */
  lowongan: number;
  versi: VersiForm[];
};

type Draf = {
  judul: string;
  jenis: JenisForm;
  pertanyaan: PertanyaanDraf[];
};

function drafDari(v: VersiForm): Draf {
  return {
    judul: v.judul,
    jenis: v.jenis,
    pertanyaan: v.pertanyaan.map((p) => ({ ...p, pilihan: [...p.pilihan] })),
  };
}

/**
 * Pustaka form pertanyaan screening.
 *
 * Aturan versinya sama persis dengan pustaka naskah, dan itu disengaja: dua
 * pustaka yang aturannya sama sebaiknya juga sama cara memakainya, supaya
 * perbedaan perilaku di antara keduanya tidak muncul dari kelalaian.
 *
 * Yang TIDAK ada di sini: empat isian baku (nama, jenjang jabatan, posisi,
 * email). Keempatnya selalu ikut di paling atas pada form apa pun dan tidak
 * bisa disunting — kalau bisa, HRD dapat menghapusnya tanpa sengaja dan form
 * kehilangan satu-satunya cara mengenali siapa yang mengisi.
 */
export default function FormManager({ keluarga }: { keluarga: KeluargaForm[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const [sunting, setSunting] = useState<string | null>(null);
  const [draf, setDraf] = useState<Draf | null>(null);
  const [lihatId, setLihatId] = useState<string | null>(null);
  const [jenisBaru, setJenisBaru] = useState<JenisForm>('LANJUTAN');

  const masalah = useMemo(() => (draf ? periksaFormTerbit(draf) : []), [draf]);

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

  async function simpan(terbitkanSetelahnya: boolean) {
    if (!sunting || !draf) return;

    const tersimpan = await panggil(
      `/api/hrd/screening/form/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      terbitkanSetelahnya ? 'terbit' : 'simpan',
    );
    if (!tersimpan) return;

    if (!terbitkanSetelahnya) {
      setKabar('Draf tersimpan. Belum bisa dipakai lowongan — tekan Terbitkan untuk itu.');
      return;
    }

    const out = await panggil(
      `/api/hrd/screening/form/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'TERBITKAN' }) },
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

  const versiPer = new Map(keluarga.flatMap((k) => k.versi).map((v) => [v.id, v]));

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

      <Panel className="mt-5">
        <PanelHead
          judul="Form pertanyaan"
          hitung={keluarga.length === 0 ? 'belum ada' : `${keluarga.length} form`}
        >
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={jenisBaru}
              onChange={(e) => setJenisBaru(e.target.value as JenisForm)}
              aria-label="Jenis form baru"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {SEMUA_JENIS_FORM.map((j) => (
                <option key={j} value={j}>
                  {LABEL_JENIS_FORM[j]}
                </option>
              ))}
            </select>
            <button
              onClick={async () => {
                const out = await panggil(
                  '/api/hrd/screening/form',
                  { method: 'POST', body: JSON.stringify({ action: 'BARU', jenis: jenisBaru }) },
                  'baru',
                );
                if (out && typeof out.id === 'string') {
                  setSunting(out.id);
                  setDraf({ judul: '', jenis: jenisBaru, pertanyaan: [] });
                  setKabar('Form baru dibuat. Beri judul, lalu tambahkan pertanyaannya.');
                }
              }}
              disabled={busy !== null}
              className={tombolUtama}
            >
              {busy === 'baru' ? 'Membuat…' : '+ Tambah form'}
            </button>
          </div>
        </PanelHead>

        {keluarga.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-600">Pustaka form masih kosong.</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Empat isian baku — <strong>nama, jenjang jabatan, posisi, email</strong> — selalu ikut
              di setiap tautan screening, jadi <strong>alurnya tetap jalan tanpa satu form pun</strong>.
              Tambahkan form di sini kalau ada yang perlu ditanyakan lebih dari itu.
            </p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Satu lowongan boleh memakai <strong>beberapa</strong> form sekaligus — misalnya satu
              berisi kesediaan &amp; ekspektasi, satu lagi penilaian kompetensi untuk posisi itu.
              Kandidat tetap menerima <strong>satu</strong> tautan.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TableHead>
                <tr>
                  <th className={selKepala}>Form</th>
                  <th className={selKepala}>Jenis</th>
                  <th className={selKepala}>Versi</th>
                  <th className={selKepala}>Pertanyaan</th>
                  <th className={selKepala}>Dipakai</th>
                  <th className={`${selKepala} text-right`}>Aksi</th>
                </tr>
              </TableHead>
              <tbody>
                {keluarga.map((k) =>
                  k.versi.map((v, i) => (
                    <tr key={v.id} className="border-b border-slate-100 last:border-0">
                      <td className={`${selIsi} text-slate-700`}>
                        {i === 0 ? (
                          <span className="font-medium text-slate-900">
                            {k.judul || '(belum diberi judul)'}
                          </span>
                        ) : (
                          <span className="text-slate-400">↳ {v.judul || '(tanpa judul)'}</span>
                        )}
                      </td>
                      <td className={`${selIsi} text-slate-600`}>
                        {i === 0 ? LABEL_JENIS_FORM[k.jenis] : ''}
                      </td>
                      <td className={`${selIsi} tabular-nums`}>
                        <span className="flex flex-wrap items-center gap-2">
                          {v.versi === null ? (
                            <Pil text="Draf" cls="bg-amber-100 text-amber-800" />
                          ) : (
                            `v${v.versi}`
                          )}
                          {v.dipakai && <Pil text="Dipakai" cls="bg-brand-100 text-brand-800" />}
                        </span>
                      </td>
                      <td className={`${selIsi} tabular-nums text-slate-600`}>
                        {v.pertanyaan.length}
                      </td>
                      <td className={`${selIsi} text-slate-600`}>
                        {i === 0 && `${k.lowongan} lowongan`}
                        {v.terkirim > 0 && `${i === 0 ? ' · ' : ''}${v.terkirim} terkirim`}
                      </td>
                      <td className={`${selIsi} text-right`}>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {v.terbitPada === null ? (
                            <button
                              onClick={() => {
                                setSunting(v.id);
                                setDraf(drafDari(v));
                                setLihatId(null);
                              }}
                              className={tombolKecil}
                            >
                              Sunting draf
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => setLihatId(lihatId === v.id ? null : v.id)}
                                className={tombolKecil}
                              >
                                {lihatId === v.id ? 'Tutup' : 'Lihat'}
                              </button>
                              {!v.dipakai && (
                                <button
                                  onClick={async () => {
                                    const out = await panggil(
                                      `/api/hrd/screening/form/${v.id}`,
                                      { method: 'POST', body: JSON.stringify({ action: 'PAKAI' }) },
                                      `pakai-${v.id}`,
                                    );
                                    if (out) setKabar(`Kembali memakai versi ${out.versi}.`);
                                  }}
                                  disabled={busy !== null}
                                  className={tombolKecil}
                                >
                                  Pakai versi ini
                                </button>
                              )}
                            </>
                          )}
                          {i === 0 && !k.versi.some((x) => x.terbitPada === null) && (
                            <button
                              onClick={async () => {
                                const out = await panggil(
                                  '/api/hrd/screening/form',
                                  {
                                    method: 'POST',
                                    body: JSON.stringify({ action: 'VERSI', akarId: k.akarId }),
                                  },
                                  `versi-${k.akarId}`,
                                );
                                if (out && typeof out.id === 'string') {
                                  const sumber = k.versi.find((x) => x.dipakai) ?? k.versi[0];
                                  setSunting(out.id);
                                  setDraf(drafDari(sumber));
                                  setKabar('Draf baru dibuat, disalin dari versi yang sedang dipakai.');
                                }
                              }}
                              disabled={busy !== null}
                              className={tombolKecil}
                            >
                              Buat versi baru
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        )}

        {lihatId && versiPer.get(lihatId) && (
          <div className="border-t border-slate-100 bg-brand-50/40 px-5 py-5">
            <Pratinjau draf={drafDari(versiPer.get(lihatId)!)} />
          </div>
        )}
      </Panel>

      {sunting && draf && (
        <Panel className="mt-5 border-brand-300">
          <PanelHead judul="Draf form" hitung="belum bisa dipakai lowongan">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => simpan(false)}
                disabled={busy !== null}
                className="rounded-lg border border-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-700 disabled:opacity-50"
              >
                {busy === 'simpan' ? 'Menyimpan…' : 'Simpan draf'}
              </button>
              <button
                onClick={() => simpan(true)}
                disabled={busy !== null || masalah.length > 0}
                title={
                  masalah.length > 0
                    ? 'Masih ada yang perlu dibereskan — daftarnya di bawah.'
                    : undefined
                }
                className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                {busy === 'terbit' ? 'Menerbitkan…' : 'Terbitkan'}
              </button>
            </div>
          </PanelHead>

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

          <div className="space-y-5 px-5 py-5">
            <div className="grid gap-3 sm:grid-cols-[2fr,1fr]">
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
                <p className="mt-1 text-xs text-slate-500">
                  Dibaca kandidat sebagai kepala bagian, dan Anda saat memilih di halaman Lowongan.
                </p>
              </div>
              <div>
                <label className={labelIsian} htmlFor="jenis-form">
                  Jenis
                </label>
                <select
                  id="jenis-form"
                  value={draf.jenis}
                  onChange={(e) => ubah({ jenis: e.target.value as JenisForm })}
                  className={`mt-1 ${kotakIsian}`}
                >
                  {SEMUA_JENIS_FORM.map((j) => (
                    <option key={j} value={j}>
                      {LABEL_JENIS_FORM[j]}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">{KETERANGAN_JENIS_FORM[draf.jenis]}</p>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className={labelIsian}>Pertanyaan</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Yang jawabannya bisa menggugurkan sebaiknya ditaruh di atas — gaji yang
                    diharapkan, kesediaan ditempatkan, kapan bisa mulai.
                  </p>
                </div>
                <button
                  onClick={() =>
                    ubah({
                      pertanyaan: [
                        ...draf.pertanyaan,
                        {
                          label: '',
                          bentuk: draf.jenis === 'KOMPETENSI' ? 'TEKS_PANJANG' : 'TEKS_SINGKAT',
                          hint: null,
                          pilihan: [],
                          wajib: true,
                        },
                      ],
                    })
                  }
                  disabled={draf.pertanyaan.length >= 40}
                  className={tombolKecil}
                >
                  + Tambah pertanyaan
                </button>
              </div>

              {draf.pertanyaan.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-400">
                  Belum ada pertanyaan. Form tanpa pertanyaan tidak bisa diterbitkan — kalau yang
                  dibutuhkan cuma perjanjian, lowongan tidak perlu memakai form sama sekali.
                </p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {draf.pertanyaan.map((p, i) => (
                    <li key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="flex flex-wrap items-start gap-2">
                        <span className="mt-2 w-6 shrink-0 tabular-nums text-sm font-semibold text-slate-400">
                          {i + 1}.
                        </span>
                        <input
                          value={p.label}
                          onChange={(e) => ubahPertanyaan(i, { label: e.target.value })}
                          placeholder="Tulis pertanyaannya"
                          maxLength={400}
                          aria-label={`Pertanyaan ${i + 1}`}
                          className={`min-w-0 flex-1 ${kotakIsian}`}
                        />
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
                            disabled={i === draf.pertanyaan.length - 1}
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
                            className="rounded-lg border border-slate-200 px-2 py-2 text-xs text-slate-500"
                          >
                            ✕
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 grid gap-3 pl-8 sm:grid-cols-[auto,1fr,auto]">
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

                      {p.bentuk === 'TAUTAN' && (
                        <p className="mt-2 pl-8 text-xs text-slate-500">
                          Kandidat menempelkan satu alamat, mis. tautan Drive atau GitHub.{' '}
                          <strong>Bukan unggah berkas</strong> — penyimpanan berkas belum ada di
                          aplikasi ini.
                        </p>
                      )}

                      {butuhPilihan(p.bentuk) && (
                        <div className="mt-3 pl-8">
                          <label className={labelIsian} htmlFor={`pilihan-${i}`}>
                            Daftar pilihan — satu per baris
                          </label>
                          <textarea
                            id={`pilihan-${i}`}
                            value={p.pilihan.join('\n')}
                            onChange={(e) => ubahPertanyaan(i, { pilihan: e.target.value.split('\n') })}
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-4">
            <span className="text-xs text-slate-400">
              {versiPer.get(sunting)
                ? `Terakhir disimpan ${waktuTampil(versiPer.get(sunting)!.diubahPada)}`
                : 'Belum pernah disimpan'}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setSunting(null);
                  setDraf(null);
                }}
                className={tombolKecil}
              >
                Tutup penyunting
              </button>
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
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-500 disabled:opacity-50"
              >
                {busy === 'buang' ? 'Membuang…' : 'Buang draf'}
              </button>
            </div>
          </div>
        </Panel>
      )}
    </>
  );
}

/** Pertanyaan seperti yang dilihat kandidat. Kotaknya MATI — ini pratinjau. */
function Pratinjau({ draf }: { draf: Draf }) {
  const mati =
    'mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400';

  return (
    <div className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {draf.judul || '(judul kosong)'}
        </h3>
        <p className="text-xs text-slate-400">{LABEL_JENIS_FORM[draf.jenis]}</p>
      </div>

      {draf.pertanyaan.map((p, i) => (
        <div key={i}>
          <span className="text-sm font-medium text-slate-700">
            {p.label || `(pertanyaan ${i + 1} belum ditulis)`}
            {p.wajib && <span className="ml-1 text-red-500">*</span>}
          </span>
          {p.hint && <span className="block text-xs text-slate-500">{p.hint}</span>}

          {butuhPilihan(p.bentuk) ? (
            <ul className="mt-1 space-y-1">
              {p.pilihan.filter((x) => x.trim() !== '').length === 0 ? (
                <li className="text-sm text-amber-700">(belum ada pilihan)</li>
              ) : (
                p.pilihan
                  .filter((x) => x.trim() !== '')
                  .map((x) => (
                    <li key={x} className="flex items-center gap-2 text-sm text-slate-600">
                      <span
                        className={`inline-block h-3.5 w-3.5 border border-slate-300 ${
                          p.bentuk === 'PILIHAN_SATU' ? 'rounded-full' : 'rounded'
                        }`}
                      />
                      {x}
                    </li>
                  ))
              )}
            </ul>
          ) : p.bentuk === 'YA_TIDAK' ? (
            <div className="mt-1 flex gap-2">
              {['Ya', 'Tidak'].map((x) => (
                <span
                  key={x}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-400"
                >
                  {x}
                </span>
              ))}
            </div>
          ) : p.bentuk === 'TEKS_PANJANG' ? (
            <div className={`${mati} h-20`}>—</div>
          ) : (
            <div className={mati}>
              {p.bentuk === 'ANGKA'
                ? '0'
                : p.bentuk === 'TANGGAL'
                  ? 'hh/bb/tttt'
                  : p.bentuk === 'TAUTAN'
                    ? 'https://…'
                    : '—'}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
