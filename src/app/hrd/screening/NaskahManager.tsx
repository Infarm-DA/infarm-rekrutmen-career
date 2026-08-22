'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { periksaNaskahTerbit } from '@/lib/screening';
import { Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from '../_ui/Panel';
import { kotakIsian, labelIsian, tombolKecil, tombolUtama, waktuTampil } from './_ui';

export type VersiNaskah = {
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
  /** Berapa persetujuan yang merujuk versi ini. Yang > 0 tidak pernah dihapus. */
  persetujuan: number;
};

export type KeluargaNaskah = {
  /** Id baris pertama — inilah yang disimpan lowongan. */
  akarId: string;
  /** Judul versi yang berlaku sekarang. */
  judul: string;
  /** Berapa lowongan memakai naskah ini. */
  lowongan: number;
  versi: VersiNaskah[];
};

type Draf = {
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai: string;
};

function drafDari(v: VersiNaskah): Draf {
  return {
    judul: v.judul,
    naskah: v.naskah,
    labelSetuju: v.labelSetuju,
    labelTolak: v.labelTolak,
    pesanSelesai: v.pesanSelesai ?? '',
  };
}

/**
 * Pustaka naskah perjanjian.
 *
 * Satu naskah = satu keluarga baris berversi. Dua keadaan, dan bedanya harus
 * terlihat sekali pandang:
 *
 *  - **Draf** — bisa disunting bebas, belum bisa dibuka kandidat mana pun.
 *  - **Terbit** — beku. Yang tersedia bukan "sunting", melainkan "buat versi baru".
 *
 * Pemeriksaan penerbitan dijalankan di layar SEKALIGUS di server. Yang di layar
 * gunanya menunjukkan masalahnya sebelum orang menekan tombol; yang di server
 * yang benar-benar menjaga, karena panggilan langsung ke API tidak melewati
 * tombol mana pun.
 */
export default function NaskahManager({
  keluarga,
  isianBaku,
}: {
  keluarga: KeluargaNaskah[];
  isianBaku: { label: string; keterangan: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  /** Id draf yang sedang dibuka penyuntingnya. */
  const [sunting, setSunting] = useState<string | null>(null);
  const [draf, setDraf] = useState<Draf | null>(null);
  const [pratinjau, setPratinjau] = useState(false);
  const [lihatId, setLihatId] = useState<string | null>(null);

  const masalah = useMemo(
    () =>
      draf
        ? periksaNaskahTerbit({
            judul: draf.judul,
            naskah: draf.naskah,
            labelSetuju: draf.labelSetuju,
            labelTolak: draf.labelTolak,
            pesanSelesai: draf.pesanSelesai,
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

  function buka(v: VersiNaskah) {
    setSunting(v.id);
    setDraf(drafDari(v));
    setPratinjau(false);
    setLihatId(null);
  }

  async function simpan(terbitkanSetelahnya: boolean) {
    if (!sunting || !draf) return;

    // Disimpan lebih dulu supaya yang terbit persis yang terlihat di layar.
    // Tanpa ini, suntingan terakhir yang belum disimpan hilang tanpa jejak dan
    // yang terbit adalah naskah versi sebelumnya.
    const tersimpan = await panggil(
      `/api/hrd/screening/naskah/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      terbitkanSetelahnya ? 'terbit' : 'simpan',
    );
    if (!tersimpan) return;

    if (!terbitkanSetelahnya) {
      setKabar('Draf tersimpan. Belum bisa dibuka kandidat — tekan Terbitkan untuk itu.');
      return;
    }

    const out = await panggil(
      `/api/hrd/screening/naskah/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'TERBITKAN' }) },
      'terbit',
    );
    if (out) {
      setSunting(null);
      setDraf(null);
      setKabar(
        `Terbit sebagai versi ${out.versi}. Sejak sekarang inilah yang dibaca kandidat pada lowongan yang memakai naskah ini.`,
      );
    }
  }

  const semuaVersi = keluarga.flatMap((k) => k.versi);
  const versiPer = new Map(semuaVersi.map((v) => [v.id, v]));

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
          judul="Naskah perjanjian"
          hitung={keluarga.length === 0 ? 'belum ada' : `${keluarga.length} naskah`}
        >
          <button
            onClick={async () => {
              const out = await panggil(
                '/api/hrd/screening/naskah',
                { method: 'POST', body: JSON.stringify({ action: 'BARU' }) },
                'baru',
              );
              if (out && typeof out.id === 'string') {
                setSunting(out.id);
                setDraf({
                  judul: '',
                  naskah: '',
                  labelSetuju: 'Saya setuju dan bersedia lanjut',
                  labelTolak: 'Saya tidak bersedia',
                  pesanSelesai: '',
                });
                setKabar('Naskah baru dibuat. Beri judul yang menyebut untuk siapa naskah ini.');
              }
            }}
            disabled={busy !== null}
            className={tombolUtama}
          >
            {busy === 'baru' ? 'Membuat…' : '+ Tambah naskah'}
          </button>
        </PanelHead>

        {keluarga.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-600">Pustaka naskah masih kosong.</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Naskah perjanjian adalah yang disetujui kandidat sebelum tes. Satu naskah bisa dipakai
              beberapa lowongan, dan satu lowongan memakai <strong>satu</strong> naskah — jadi kalau
              jenjang Staff dan Koordinator memakai naskah berbeda, buat dua di sini.
            </p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Isinya <strong>tidak</strong> kami isi dengan contoh: naskah perjanjian mengikat orang,
              dan contoh yang sudah terpasang cepat atau lambat terbit apa adanya.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <TableHead>
                <tr>
                  <th className={selKepala}>Naskah</th>
                  <th className={selKepala}>Versi</th>
                  <th className={selKepala}>Dipakai</th>
                  <th className={selKepala}>Terbit</th>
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
                      <td className={`${selIsi} text-slate-600`}>
                        {i === 0 && (
                          <>
                            {k.lowongan} lowongan
                            {v.persetujuan > 0 && ` · ${v.persetujuan} persetujuan`}
                          </>
                        )}
                        {i > 0 && v.persetujuan > 0 && `${v.persetujuan} persetujuan`}
                      </td>
                      <td className={`${selIsi} whitespace-nowrap text-slate-600`}>
                        {v.terbitPada ? waktuTampil(v.terbitPada) : '—'}
                      </td>
                      <td className={`${selIsi} text-right`}>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {v.terbitPada === null ? (
                            <button onClick={() => buka(v)} className={tombolKecil}>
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
                                      `/api/hrd/screening/naskah/${v.id}`,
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
                                  '/api/hrd/screening/naskah',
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
          <div className="border-t border-slate-100">
            <Pratinjau draf={drafDari(versiPer.get(lihatId)!)} isianBaku={isianBaku} />
          </div>
        )}
      </Panel>

      {sunting && draf && (
        <Panel className="mt-5 border-brand-300">
          <PanelHead judul="Draf naskah" hitung="belum bisa dibuka kandidat">
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setPratinjau((v) => !v)} className={tombolKecil}>
                {pratinjau ? 'Tutup pratinjau' : 'Pratinjau'}
              </button>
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
                  <li key={i}>• {m.pesan}</li>
                ))}
              </ul>
            </div>
          )}

          {pratinjau ? (
            <Pratinjau draf={draf} isianBaku={isianBaku} />
          ) : (
            <div className="space-y-4 px-5 py-5">
              <div>
                <label className={labelIsian} htmlFor="judul-naskah">
                  Judul naskah
                </label>
                <input
                  id="judul-naskah"
                  value={draf.judul}
                  onChange={(e) => setDraf({ ...draf, judul: e.target.value })}
                  maxLength={200}
                  placeholder="Perjanjian Awal Kerja — Staff"
                  className={`mt-1 ${kotakIsian}`}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Inilah yang Anda baca saat memilih naskah di halaman <strong>Lowongan</strong>.
                  Sebutkan untuk siapa naskah ini — “Perjanjian 2” tidak bisa dibedakan dari yang
                  lain enam bulan lagi.
                </p>
              </div>

              <div>
                <label className={labelIsian} htmlFor="naskah">
                  Isi naskah
                </label>
                <textarea
                  id="naskah"
                  value={draf.naskah}
                  onChange={(e) => setDraf({ ...draf, naskah: e.target.value })}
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
                    onChange={(e) => setDraf({ ...draf, labelSetuju: e.target.value })}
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
                    onChange={(e) => setDraf({ ...draf, labelTolak: e.target.value })}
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
                  onChange={(e) => setDraf({ ...draf, pesanSelesai: e.target.value })}
                  rows={3}
                  maxLength={2000}
                  className={`mt-1 ${kotakIsian}`}
                />
                <p className="mt-1 text-xs text-slate-500">
                  Jangan menjanjikan link tes langsung terkirim — jawabannya ditinjau dulu.
                </p>
              </div>
            </div>
          )}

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
                    `/api/hrd/screening/naskah/${sunting}`,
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

/**
 * Tampilan naskah seperti yang dilihat kandidat.
 *
 * Ada supaya naskah yang keliru susunannya ditemukan HRD, bukan orang luar yang
 * sedang dinilai. Kotaknya sengaja MATI — ini pratinjau, bukan form yang bisa
 * diisi.
 *
 * SENGAJA bukan komponen yang sama dengan halaman kandidat: perubahan kecil pada
 * layar HRD tidak boleh merembet ke halaman yang dibaca pelamar.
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
        Pratinjau — kotaknya tidak bisa diisi di sini. Pertanyaan tambahan datang dari form yang
        dipilih di halaman Lowongan.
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
