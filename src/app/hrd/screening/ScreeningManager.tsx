'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  LABEL_BENTUK,
  SEMUA_BENTUK,
  butuhPilihan,
  periksaFormTerbit,
  type BentukJawaban,
  type PertanyaanDraf,
} from '@/lib/screening';
import { Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from '../_ui/Panel';

export type FormRingkas = {
  id: string;
  versi: number | null;
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai: string | null;
  terbitPada: string | null;
  dipakai: boolean;
  disusunOleh: string | null;
  diubahPada: string;
  pertanyaan: PertanyaanDraf[];
};

const kotakIsian =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';
const labelIsian = 'block text-xs font-semibold uppercase tracking-wide text-slate-500';
const tombolKecil =
  'rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50';

function waktuTampil(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

type Draf = {
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai: string;
  pertanyaan: PertanyaanDraf[];
};

function drafDari(f: FormRingkas): Draf {
  return {
    judul: f.judul,
    naskah: f.naskah,
    labelSetuju: f.labelSetuju,
    labelTolak: f.labelTolak,
    pesanSelesai: f.pesanSelesai ?? '',
    pertanyaan: f.pertanyaan.map((p) => ({ ...p, pilihan: [...p.pilihan] })),
  };
}

/**
 * Penyusun form screening.
 *
 * Dua keadaan, dan bedanya harus terlihat sekali pandang:
 *
 *  - **Draf** — bisa disunting bebas, belum bisa dibuka kandidat mana pun.
 *  - **Terbit** — beku. Yang tersedia bukan "sunting", melainkan "buat draf baru".
 *
 * Pemeriksaan penerbitan dijalankan di layar SEKALIGUS di server. Yang di layar
 * gunanya menunjukkan masalahnya sebelum orang menekan tombol; yang di server
 * yang benar-benar menjaga, karena panggilan langsung ke API tidak melewati
 * tombol mana pun.
 */
export default function ScreeningManager({
  baris,
  isianBaku,
}: {
  baris: FormRingkas[];
  /** Isian yang selalu ada dan tidak bisa dihapus. Ditampilkan sebagai baris beku. */
  isianBaku: { label: string; keterangan: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const drafAsli = baris.find((b) => b.terbitPada === null) ?? null;
  const terbit = baris.filter((b) => b.terbitPada !== null);
  const dipakai = terbit.find((b) => b.dipakai) ?? null;

  const [draf, setDraf] = useState<Draf | null>(drafAsli ? drafDari(drafAsli) : null);
  const [pratinjau, setPratinjau] = useState(false);
  const [lihatId, setLihatId] = useState<string | null>(null);

  const masalah = useMemo(
    () =>
      draf
        ? periksaFormTerbit({
            judul: draf.judul,
            naskah: draf.naskah,
            labelSetuju: draf.labelSetuju,
            labelTolak: draf.labelTolak,
            pesanSelesai: draf.pesanSelesai,
            pertanyaan: draf.pertanyaan,
          })
        : [],
    [draf],
  );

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

  async function simpan() {
    if (!drafAsli || !draf) return;
    const out = await panggil(
      `/api/hrd/screening/${drafAsli.id}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      'simpan',
    );
    if (out) setKabar('Draf tersimpan. Belum bisa dibuka kandidat — tekan Terbitkan untuk itu.');
  }

  async function terbitkan() {
    if (!drafAsli || !draf) return;
    // Disimpan lebih dulu supaya yang terbit persis yang terlihat di layar.
    // Tanpa ini, suntingan terakhir yang belum disimpan hilang tanpa jejak dan
    // yang terbit adalah naskah versi sebelumnya.
    const tersimpan = await panggil(
      `/api/hrd/screening/${drafAsli.id}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      'terbit',
    );
    if (!tersimpan) return;

    const out = await panggil(
      `/api/hrd/screening/${drafAsli.id}`,
      { method: 'POST', body: JSON.stringify({ action: 'TERBITKAN' }) },
      'terbit',
    );
    if (out) {
      setDraf(null);
      setKabar(`Terbit sebagai versi ${out.versi}. Sejak sekarang inilah yang dibuka kandidat.`);
    }
  }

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

      {/* ---------------------------------------------------------------- */}
      {/* Yang sedang dipakai                                             */}
      {/* ---------------------------------------------------------------- */}
      <Panel className="mt-5">
        <PanelHead
          judul="Yang sedang dipakai kandidat"
          hitung={dipakai ? `versi ${dipakai.versi}` : 'belum ada'}
        >
          {!drafAsli && (
            <button
              onClick={async () => {
                const out = await panggil('/api/hrd/screening', { method: 'POST' }, 'buat');
                if (out) setKabar('Draf baru dibuat, disalin dari versi yang sedang dipakai.');
              }}
              disabled={busy === 'buat'}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {busy === 'buat' ? 'Membuat…' : dipakai ? 'Buat draf baru' : 'Mulai susun form'}
            </button>
          )}
        </PanelHead>

        <div className="px-5 py-4 text-sm">
          {dipakai ? (
            <div className="space-y-1 text-slate-600">
              <p className="font-medium text-slate-900">{dipakai.judul}</p>
              <p>
                {dipakai.pertanyaan.length} pertanyaan tambahan · terbit{' '}
                {waktuTampil(dipakai.terbitPada!)}
                {dipakai.disusunOleh && ` · disusun ${dipakai.disusunOleh}`}
              </p>
            </div>
          ) : (
            <p className="text-slate-500">
              Belum ada form yang terbit, jadi <strong>tautan screening belum bisa dikirim ke
              siapa pun</strong>. Susun naskah perjanjian dan pertanyaannya lebih dulu.
            </p>
          )}
        </div>
      </Panel>

      {/* ---------------------------------------------------------------- */}
      {/* Penyunting draf                                                  */}
      {/* ---------------------------------------------------------------- */}
      {drafAsli && draf && (
        <Panel className="mt-5 border-brand-300">
          <PanelHead judul="Draf" hitung="belum bisa dibuka kandidat">
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setPratinjau((v) => !v)} className={tombolKecil}>
                {pratinjau ? 'Tutup pratinjau' : 'Pratinjau'}
              </button>
              <button
                onClick={simpan}
                disabled={busy !== null}
                className="rounded-lg border border-brand-600 px-3 py-1.5 text-xs font-semibold text-brand-700 disabled:opacity-50"
              >
                {busy === 'simpan' ? 'Menyimpan…' : 'Simpan draf'}
              </button>
              <button
                onClick={terbitkan}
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

          {pratinjau ? (
            <Pratinjau draf={draf} isianBaku={isianBaku} />
          ) : (
            <div className="space-y-6 px-5 py-5">
              {/* --- Naskah perjanjian --- */}
              <div className="space-y-3">
                <div>
                  <label className={labelIsian} htmlFor="judul">
                    Judul halaman
                  </label>
                  <input
                    id="judul"
                    value={draf.judul}
                    onChange={(e) => ubah({ judul: e.target.value })}
                    maxLength={200}
                    className={`mt-1 ${kotakIsian}`}
                  />
                </div>

                <div>
                  <label className={labelIsian} htmlFor="naskah">
                    Naskah perjanjian awal
                  </label>
                  <textarea
                    id="naskah"
                    value={draf.naskah}
                    onChange={(e) => ubah({ naskah: e.target.value })}
                    rows={14}
                    maxLength={20000}
                    placeholder="Tempelkan naskah perjanjian awal di sini."
                    className={`mt-1 ${kotakIsian} font-mono text-[13px] leading-relaxed`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Ditampilkan apa adanya, baris per baris — <strong>bukan</strong> HTML. Boleh
                    ditempel langsung dari Word; yang ikut cuma tulisannya, bukan formatnya.{' '}
                    <span className="tabular-nums">{draf.naskah.length.toLocaleString('id-ID')}</span>{' '}
                    huruf.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelIsian} htmlFor="setuju">
                      Tombol setuju
                    </label>
                    <input
                      id="setuju"
                      value={draf.labelSetuju}
                      onChange={(e) => ubah({ labelSetuju: e.target.value })}
                      maxLength={120}
                      className={`mt-1 ${kotakIsian}`}
                    />
                  </div>
                  <div>
                    <label className={labelIsian} htmlFor="tolak">
                      Tombol tidak bersedia
                    </label>
                    <input
                      id="tolak"
                      value={draf.labelTolak}
                      onChange={(e) => ubah({ labelTolak: e.target.value })}
                      maxLength={120}
                      className={`mt-1 ${kotakIsian}`}
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Harus ada. Pilihan yang cuma satu arah bukan persetujuan.
                    </p>
                  </div>
                </div>

                <div>
                  <label className={labelIsian} htmlFor="selesai">
                    Kalimat penutup setelah kandidat mengirim
                  </label>
                  <textarea
                    id="selesai"
                    value={draf.pesanSelesai}
                    onChange={(e) => ubah({ pesanSelesai: e.target.value })}
                    rows={3}
                    maxLength={2000}
                    className={`mt-1 ${kotakIsian}`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Jangan menjanjikan link tes langsung terkirim — HRD meninjau jawabannya dulu.
                  </p>
                </div>
              </div>

              {/* --- Isian baku --- */}
              <div>
                <p className={labelIsian}>Isian yang selalu ada</p>
                <p className="mt-1 text-xs text-slate-500">
                  Keempatnya tidak bisa dihapus atau diubah urutannya. Datanya melekat pada kandidat
                  dan lowongan — tanpa itu, jawaban yang masuk tidak bisa dikenali milik siapa.
                </p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {isianBaku.map((i) => (
                    <li
                      key={i.label}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
                    >
                      <span className="block text-sm font-medium text-slate-700">{i.label}</span>
                      <span className="text-xs text-slate-500">{i.keterangan}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* --- Pertanyaan tambahan --- */}
              <div>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className={labelIsian}>Pertanyaan tambahan</p>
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
                          { label: '', bentuk: 'TEKS_SINGKAT', hint: null, pilihan: [], wajib: true },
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
                    Belum ada pertanyaan tambahan. Form tanpa pertanyaan tetap sah — isinya cuma
                    perjanjian yang harus disetujui.
                  </p>
                ) : (
                  <ol className="mt-3 space-y-3">
                    {draf.pertanyaan.map((p, i) => (
                      <li
                        key={i}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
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

                        {butuhPilihan(p.bentuk) && (
                          <div className="mt-3 pl-8">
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
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-4">
            <span className="text-xs text-slate-400">
              Terakhir disimpan {waktuTampil(drafAsli.diubahPada)}
            </span>
            <button
              onClick={async () => {
                const out = await panggil(
                  `/api/hrd/screening/${drafAsli.id}`,
                  { method: 'DELETE' },
                  'buang',
                );
                if (out) {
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
        </Panel>
      )}

      {/* ---------------------------------------------------------------- */}
      {/* Riwayat versi terbit                                             */}
      {/* ---------------------------------------------------------------- */}
      {terbit.length > 0 && (
        <Panel className="mt-5">
          <PanelHead judul="Versi yang pernah terbit" hitung={`${terbit.length} versi`} />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TableHead>
                <tr>
                  <th className={selKepala}>Versi</th>
                  <th className={selKepala}>Judul</th>
                  <th className={selKepala}>Pertanyaan</th>
                  <th className={selKepala}>Terbit</th>
                  <th className={selKepala}>Disusun</th>
                  <th className={`${selKepala} text-right`}>Aksi</th>
                </tr>
              </TableHead>
              <tbody>
                {terbit.map((f) => (
                  <tr key={f.id} className="border-b border-slate-100 last:border-0">
                    <td className={`${selIsi} tabular-nums`}>
                      <span className="flex flex-wrap items-center gap-2">
                        v{f.versi}
                        {f.dipakai && <Pil text="Dipakai" cls="bg-brand-100 text-brand-800" />}
                      </span>
                    </td>
                    <td className={`${selIsi} text-slate-700`}>{f.judul}</td>
                    <td className={`${selIsi} tabular-nums text-slate-600`}>
                      {f.pertanyaan.length}
                    </td>
                    <td className={`${selIsi} whitespace-nowrap text-slate-600`}>
                      {waktuTampil(f.terbitPada!)}
                    </td>
                    <td className={`${selIsi} text-slate-600`}>{f.disusunOleh ?? '—'}</td>
                    <td className={`${selIsi} text-right`}>
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          onClick={() => setLihatId(lihatId === f.id ? null : f.id)}
                          className={tombolKecil}
                        >
                          {lihatId === f.id ? 'Tutup' : 'Lihat'}
                        </button>
                        {!f.dipakai && (
                          <button
                            onClick={async () => {
                              const out = await panggil(
                                `/api/hrd/screening/${f.id}`,
                                { method: 'POST', body: JSON.stringify({ action: 'PAKAI' }) },
                                `pakai-${f.id}`,
                              );
                              if (out) setKabar(`Kembali memakai versi ${out.versi}.`);
                            }}
                            disabled={busy !== null}
                            className={tombolKecil}
                          >
                            Pakai versi ini
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {lihatId && (
            <div className="border-t border-slate-100">
              <Pratinjau
                draf={drafDari(terbit.find((f) => f.id === lihatId)!)}
                isianBaku={isianBaku}
              />
            </div>
          )}
        </Panel>
      )}
    </>
  );
}

/**
 * Tampilan seperti yang dilihat kandidat.
 *
 * Ada karena halaman kandidatnya belum dibangun. Tanpa ini, HRD menyusun naskah
 * tanpa pernah melihat hasilnya sampai orang luar yang pertama membukanya — dan
 * yang mereka lihat pertama kali seharusnya bukan kekeliruan susunan.
 *
 * Kotaknya sengaja MATI. Ini pratinjau, bukan form yang bisa diisi.
 */
function Pratinjau({
  draf,
  isianBaku,
}: {
  draf: Draf;
  isianBaku: { label: string; keterangan: string }[];
}) {
  const mati =
    'mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400';

  return (
    <div className="bg-brand-50/40 px-5 py-6">
      <p className="mb-4 text-xs uppercase tracking-wide text-slate-400">
        Pratinjau — kotaknya tidak bisa diisi di sini
      </p>

      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900">{draf.judul || '(judul kosong)'}</h2>

        <div className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
          {draf.naskah.trim() || '(naskah perjanjian masih kosong)'}
        </div>

        <div className="space-y-3">
          {isianBaku.map((i) => (
            <div key={i.label}>
              <span className="text-sm font-medium text-slate-700">{i.label}</span>
              <div className={mati}>—</div>
            </div>
          ))}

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
                  <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-400">
                    Ya
                  </span>
                  <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-400">
                    Tidak
                  </span>
                </div>
              ) : p.bentuk === 'TEKS_PANJANG' ? (
                <div className={`${mati} h-20`}>—</div>
              ) : (
                <div className={mati}>
                  {p.bentuk === 'ANGKA' ? '0' : p.bentuk === 'TANGGAL' ? 'hh/bb/tttt' : '—'}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <span className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white opacity-60">
            {draf.labelSetuju || '(tombol setuju belum diberi tulisan)'}
          </span>
          <span className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-500">
            {draf.labelTolak || '(tombol tidak bersedia belum diberi tulisan)'}
          </span>
        </div>

        {draf.pesanSelesai.trim() && (
          <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-500">
            <strong className="text-slate-600">Setelah mengirim:</strong> {draf.pesanSelesai}
          </p>
        )}
      </div>
    </div>
  );
}
