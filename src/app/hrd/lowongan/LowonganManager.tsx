'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { JENJANG_JABATAN, LABEL_STATUS_LOWONGAN, type StatusLowongan } from '@/lib/lowongan';
import { Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from '../_ui/Panel';

export type PilihanTest = {
  kode: string;
  nama: string;
  aktif: boolean;
  menit: number;
};

export type BarisLowongan = {
  id: string;
  nama: string;
  aktif: boolean;
  lamaran: number;
  sesi: number;
  jabatan: string | null;
  posisi: string | null;
  /** Bentuk `YYYY-MM-DD`, siap dipakai `<input type="date">`. */
  openAt: string | null;
  closeAt: string | null;
  kuota: number | null;
  status: StatusLowongan;
  paket: { kode: string; nama: string; aktif: boolean }[];

  // ----------------------------------------------------------------
  // Naskah & form screening (22 Agustus 2026)
  //
  // Keduanya menunjuk baris AKAR di pustaka, bukan versi tertentu — jadi
  // menerbitkan versi baru langsung berlaku untuk semua lowongan yang
  // memakainya, tanpa ada yang harus kembali ke halaman ini.
  // ----------------------------------------------------------------

  /** Akar naskah yang dipakai, atau null kalau belum dipilih. */
  naskahId: string | null;
  /** Judul naskah yang berlaku sekarang — dibaca, bukan disimpan di sini. */
  naskahJudul: string | null;
  /** Naskahnya sudah punya versi terbit. Kalau tidak, tautan akan ditolak. */
  naskahSiap: boolean;
  /** Paket form, urut sesuai urutan tampil di halaman kandidat. */
  paketForm: { akarId: string; judul: string; siap: boolean }[];
};

/** Satu pilihan di pustaka: yang disimpan adalah `akarId`-nya. */
export type PilihanPustaka = {
  akarId: string;
  judul: string;
  /** Nomor versi yang sedang aktif; null berarti belum ada yang terbit. */
  versiAktif: number | null;
};

const WARNA_STATUS: Record<StatusLowongan, string> = {
  BUKA: 'bg-brand-100 text-brand-800',
  BELUM_BUKA: 'bg-slate-200 text-slate-600',
  LEWAT_TANGGAL: 'bg-amber-100 text-amber-800',
  DITUTUP: 'bg-slate-200 text-slate-500',
};

const tombolKecil =
  'rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50';
const kotakIsian =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300';
const labelIsian = 'block text-xs font-semibold uppercase tracking-wide text-slate-500';

/** Tanggal untuk dibaca orang, bukan untuk kotak isian. */
function tanggalTampil(iso: string | null): string {
  if (!iso) return '—';
  const [t, b, h] = iso.split('-');
  const bulan = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ][Number(b) - 1];
  return `${Number(h)} ${bulan} ${t}`;
}

type RincianDraft = {
  jabatan: string;
  posisi: string;
  openAt: string;
  closeAt: string;
  kuota: string;
  paket: string[];
  /** Akar naskah; kosong berarti belum dipilih. */
  naskahId: string;
  /** Akar form, urut. */
  paketForm: string[];
};

function draftDari(b: BarisLowongan): RincianDraft {
  return {
    jabatan: b.jabatan ?? '',
    posisi: b.posisi ?? '',
    openAt: b.openAt ?? '',
    closeAt: b.closeAt ?? '',
    kuota: b.kuota === null ? '' : String(b.kuota),
    paket: b.paket.map((p) => p.kode),
    naskahId: b.naskahId ?? '',
    paketForm: b.paketForm.map((f) => f.akarId),
  };
}

/**
 * Kelola daftar lowongan: tambah, rinci, ganti nama, tutup, gabungkan, hapus.
 *
 * Tindakan yang mirip tapi akibatnya jauh berbeda, jadi masing-masing dijelaskan
 * di tempatnya:
 *
 *  - **Rincian** — jenjang, posisi, masa buka, dan paket tes. Bisa diubah kapan saja.
 *  - **Tutup** — lowongan tidak lagi diusulkan, data lama utuh. Bisa dibuka lagi.
 *  - **Ganti nama** — hanya tulisannya. Ditolak kalau bentrok dengan yang lain,
 *    karena "ganti nama sampai bertabrakan" sebenarnya penggabungan.
 *  - **Gabungkan** — dua baris jadi satu. TIDAK BISA DIBATALKAN.
 *  - **Hapus** — hanya untuk yang belum pernah dipakai sama sekali.
 */
export default function LowonganManager({
  baris,
  pilihanTest,
  pilihanNaskah,
  pilihanForm,
  belumDipetakan,
  admin,
}: {
  baris: BarisLowongan[];
  /** Seluruh test yang terdaftar, yang dimatikan sekalipun. */
  pilihanTest: PilihanTest[];
  /**
   * Isi pustaka naskah & form — yang belum terbit IKUT, dengan penandanya.
   *
   * HRD sering menyiapkan lowongan dan naskahnya berbarengan, dan
   * menyembunyikan yang masih draf berarti ia harus mengingat sendiri untuk
   * kembali ke sini setelah menerbitkannya.
   */
  pilihanNaskah: PilihanPustaka[];
  pilihanForm: PilihanPustaka[];
  /** Ketikan bebas dari lamaran lama yang belum punya lowongan bakunya. */
  belumDipetakan: { teks: string; jumlah: number }[];
  admin: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);
  const [namaBaru, setNamaBaru] = useState('');
  const [ubahId, setUbahId] = useState<string | null>(null);
  const [ubahNama, setUbahNama] = useState('');
  const [gabungId, setGabungId] = useState<string | null>(null);
  const [gabungKe, setGabungKe] = useState('');
  const [rinciId, setRinciId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RincianDraft | null>(null);

  async function panggil(url: string, init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  function bukaRincian(b: BarisLowongan) {
    setRinciId(rinciId === b.id ? null : b.id);
    setDraft(draftDari(b));
    setUbahId(null);
    setGabungId(null);
  }

  function ubahDraft(bagian: Partial<RincianDraft>) {
    setDraft((d) => (d ? { ...d, ...bagian } : d));
  }

  /**
   * Menyimpan rincian dan paket sebagai DUA permintaan berurutan.
   *
   * Dipisah karena keduanya menyentuh hal yang berbeda dan salah satunya bisa
   * ditolak sendiri — kode test yang tidak dikenal, misalnya. Kalau digabung,
   * satu penolakan membuang juga isian tanggal yang sudah benar.
   */
  async function simpanRincian(b: BarisLowongan) {
    if (!draft) return;

    const kuota = draft.kuota.trim() === '' ? null : Number(draft.kuota);
    if (kuota !== null && (!Number.isInteger(kuota) || kuota < 1)) {
      setError('Jumlah yang dicari harus bilangan bulat minimal 1.');
      return;
    }

    const out = await panggil(
      `/api/hrd/lowongan/${b.id}`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'RINCI',
          jabatan: draft.jabatan.trim() || null,
          posisi: draft.posisi.trim() || null,
          openAt: draft.openAt || null,
          closeAt: draft.closeAt || null,
          kuota,
        }),
      },
      `rinci-${b.id}`,
    );
    if (!out) return;

    const paketOut = await panggil(
      `/api/hrd/lowongan/${b.id}`,
      { method: 'POST', body: JSON.stringify({ action: 'PAKET', testCodes: draft.paket }) },
      `paket-${b.id}`,
    );
    if (!paketOut) return;

    // Naskah & form screening: permintaan ketiga, alasan yang sama seperti
    // pemisahan di atas — pilihan naskah bisa ditolak sendiri (naskah yang
    // dipilih ternyata sudah tidak ada), dan penolakannya tidak boleh ikut
    // membuang tanggal yang sudah benar.
    const screeningOut = await panggil(
      `/api/hrd/lowongan/${b.id}`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'SCREENING',
          naskahId: draft.naskahId || null,
          formIds: draft.paketForm,
        }),
      },
      `screening-${b.id}`,
    );
    if (!screeningOut) return;

    setRinciId(null);
    setKabar(`Rincian “${b.nama}” tersimpan.`);
  }

  return (
    <>
      <Panel className="mt-5">
        <PanelHead judul="Daftar lowongan" hitung={`${baris.length} lowongan`}>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={namaBaru}
              onChange={(e) => setNamaBaru(e.target.value)}
              placeholder="Nama lowongan baru"
              maxLength={120}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
            <button
              onClick={async () => {
                const out = await panggil(
                  '/api/hrd/lowongan',
                  { method: 'POST', body: JSON.stringify({ nama: namaBaru.trim() }) },
                  'tambah',
                );
                if (out) setNamaBaru('');
              }}
              disabled={namaBaru.trim().length < 2 || busy === 'tambah'}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              {busy === 'tambah' ? 'Menyimpan…' : 'Tambah'}
            </button>
          </div>
        </PanelHead>

        {error && <p className="border-b border-red-100 bg-red-50 px-5 py-3 text-sm text-red-700">{error}</p>}
        {kabar && (
          <p className="border-b border-brand-100 bg-brand-50 px-5 py-3 text-sm text-brand-700">
            {kabar}
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <TableHead>
              <tr>
                <th className={selKepala}>Lowongan</th>
                <th className={selKepala}>Jenjang &amp; posisi</th>
                <th className={selKepala}>Masa buka</th>
                <th className={selKepala}>Paket tes</th>
                <th className={selKepala}>Lamaran</th>
                <th className={selKepala}>Kandidat</th>
                <th className={`${selKepala} text-right`}>Aksi</th>
              </tr>
            </TableHead>
            <tbody>
              {baris.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center text-slate-500">
                    Belum ada lowongan. Tambahkan di atas, atau jalankan{' '}
                    <code>npm run posisi:rapikan</code> untuk menyusunnya dari lamaran yang sudah
                    tercatat.
                  </td>
                </tr>
              )}

              {baris.map((b) => (
                <tr key={b.id} className="border-b border-slate-100 last:border-0 hover:bg-brand-50/60">
                  <td className={selIsi}>
                    {ubahId === b.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={ubahNama}
                          onChange={(e) => setUbahNama(e.target.value)}
                          maxLength={120}
                          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                        />
                        <button
                          onClick={async () => {
                            const out = await panggil(
                              `/api/hrd/lowongan/${b.id}`,
                              {
                                method: 'POST',
                                body: JSON.stringify({ action: 'RENAME', nama: ubahNama.trim() }),
                              },
                              `rename-${b.id}`,
                            );
                            if (out) setUbahId(null);
                          }}
                          disabled={ubahNama.trim().length < 2}
                          className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Simpan
                        </button>
                        <button
                          onClick={() => setUbahId(null)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900">{b.nama}</span>
                        <Pil text={LABEL_STATUS_LOWONGAN[b.status]} cls={WARNA_STATUS[b.status]} />
                      </div>
                    )}
                  </td>

                  <td className={selIsi}>
                    {b.jabatan || b.posisi ? (
                      <span className="text-slate-700">
                        {b.jabatan ?? '—'} · {b.posisi ?? '—'}
                      </span>
                    ) : (
                      <span className="text-slate-400">belum dirinci</span>
                    )}
                  </td>

                  <td className={`${selIsi} whitespace-nowrap text-slate-600`}>
                    {b.openAt || b.closeAt ? (
                      <>
                        {tanggalTampil(b.openAt)} – {tanggalTampil(b.closeAt)}
                      </>
                    ) : (
                      <span className="text-slate-400">tanpa batas</span>
                    )}
                    {b.kuota !== null && (
                      <span className="ml-2 tabular-nums text-slate-400">· cari {b.kuota}</span>
                    )}
                  </td>

                  <td className={selIsi}>
                    {b.paket.length === 0 ? (
                      <span className="text-slate-400">belum diatur</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {b.paket.map((p, i) => (
                          <span
                            key={p.kode}
                            title={p.aktif ? p.nama : `${p.nama} — test ini sedang dimatikan`}
                            className={`rounded-full px-2 py-0.5 text-xs ${
                              p.aktif ? 'bg-brand-100 text-brand-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {i + 1}. {p.nama}
                            {!p.aktif && ' ⚠'}
                          </span>
                        ))}
                      </span>
                    )}

                    {/* Naskah & form screening ditaruh di sel yang sama dengan
                        paket tes, bukan di kolom sendiri: ketiganya menjawab
                        satu pertanyaan — "apa yang diterima kandidat lowongan
                        ini" — dan memisahkannya membuat HRD harus menyandingkan
                        dua kolom untuk tahu apakah lowongannya sudah siap. */}
                    <span className="mt-1.5 block text-xs">
                      {b.naskahId === null ? (
                        <span className="text-amber-700">⚠ naskah belum dipilih</span>
                      ) : (
                        <span className={b.naskahSiap ? 'text-slate-500' : 'text-amber-700'}>
                          Naskah: {b.naskahJudul ?? '(tanpa judul)'}
                          {!b.naskahSiap && ' ⚠ belum terbit'}
                        </span>
                      )}
                      {b.paketForm.length > 0 && (
                        <span className="mt-0.5 block text-slate-400">
                          Form: {b.paketForm.map((f) => f.judul + (f.siap ? '' : ' ⚠')).join(' · ')}
                        </span>
                      )}
                    </span>
                  </td>

                  <td className={`${selIsi} tabular-nums text-slate-600`}>{b.lamaran}</td>
                  <td className={`${selIsi} tabular-nums text-slate-600`}>{b.sesi}</td>
                  <td className={`${selIsi} text-right`}>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        onClick={() => bukaRincian(b)}
                        className={
                          rinciId === b.id
                            ? 'rounded-lg border border-brand-600 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700'
                            : tombolKecil
                        }
                      >
                        Rincian
                      </button>
                      <button
                        onClick={() => {
                          setUbahId(b.id);
                          setUbahNama(b.nama);
                          setGabungId(null);
                          setRinciId(null);
                        }}
                        className={tombolKecil}
                      >
                        Ganti nama
                      </button>
                      <button
                        onClick={() =>
                          panggil(
                            `/api/hrd/lowongan/${b.id}`,
                            {
                              method: 'POST',
                              body: JSON.stringify({ action: 'AKTIF', aktif: !b.aktif }),
                            },
                            `aktif-${b.id}`,
                          )
                        }
                        className={tombolKecil}
                      >
                        {b.aktif ? 'Tutup' : 'Buka lagi'}
                      </button>
                      {admin && baris.length > 1 && (
                        <button
                          onClick={() => {
                            setGabungId(gabungId === b.id ? null : b.id);
                            setGabungKe('');
                            setUbahId(null);
                            setRinciId(null);
                          }}
                          className={tombolKecil}
                        >
                          Gabungkan
                        </button>
                      )}
                      {admin && b.lamaran + b.sesi === 0 && (
                        <button
                          onClick={() =>
                            panggil(`/api/hrd/lowongan/${b.id}`, { method: 'DELETE' }, `hapus-${b.id}`)
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500"
                        >
                          Hapus
                        </button>
                      )}
                    </div>

                    {gabungId === b.id && (
                      <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-left">
                        <p className="text-xs text-amber-900">
                          Seluruh lamaran dan kandidat <strong>{b.nama}</strong> dipindahkan ke
                          lowongan yang dipilih, lalu <strong>{b.nama}</strong> dihapus.{' '}
                          <strong>Tidak bisa dibatalkan.</strong>
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <select
                            value={gabungKe}
                            onChange={(e) => setGabungKe(e.target.value)}
                            aria-label="Gabungkan ke lowongan"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                          >
                            <option value="">— pilih lowongan tujuan —</option>
                            {baris
                              .filter((o) => o.id !== b.id)
                              .map((o) => (
                                <option key={o.id} value={o.id}>
                                  {o.nama}
                                </option>
                              ))}
                          </select>
                          <button
                            onClick={async () => {
                              const out = await panggil(
                                `/api/hrd/lowongan/${b.id}`,
                                {
                                  method: 'POST',
                                  body: JSON.stringify({ action: 'GABUNG', keId: gabungKe }),
                                },
                                `gabung-${b.id}`,
                              );
                              if (out) {
                                setGabungId(null);
                                setKabar(
                                  `“${out.dari}” digabungkan ke “${out.ke}” — ${out.lamaran} lamaran dan ${out.sesi} kandidat dipindahkan.`,
                                );
                              }
                            }}
                            disabled={!gabungKe || busy === `gabung-${b.id}`}
                            className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                          >
                            {busy === `gabung-${b.id}` ? 'Menggabungkan…' : 'Gabungkan sekarang'}
                          </button>
                          <button
                            onClick={() => setGabungId(null)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                          >
                            Batal
                          </button>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {rinciId !== null && draft !== null && (
        <EditorRincian
          lowongan={baris.find((b) => b.id === rinciId)!}
          draft={draft}
          ubahDraft={ubahDraft}
          pilihanTest={pilihanTest}
          pilihanNaskah={pilihanNaskah}
          pilihanForm={pilihanForm}
          menyimpan={
            busy?.startsWith('rinci-') ||
            busy?.startsWith('paket-') ||
            busy?.startsWith('screening-') ||
            false
          }
          onSimpan={() => simpanRincian(baris.find((b) => b.id === rinciId)!)}
          onBatal={() => setRinciId(null)}
        />
      )}

      {belumDipetakan.length > 0 && (
        <Panel className="mt-5">
          <PanelHead
            judul="Ketikan lama yang belum masuk daftar"
            hitung={`${belumDipetakan.length} ketikan`}
          />
          <div className="px-5 py-4">
            <p className="mb-3 text-sm text-slate-600">
              Lamaran ini tercatat sebelum daftar lowongan ada, jadi posisinya masih berupa ketikan
              lepas dan <strong>belum ikut terhitung</strong> di laporan per lowongan. Jalankan{' '}
              <code>npm run posisi:rapikan</code> sekali untuk memasukkan semuanya — perintah itu
              menyusun daftar lowongan dari ketikan yang sudah ada, tanpa mengubah teks aslinya.
            </p>
            <ul className="flex flex-wrap gap-2">
              {belumDipetakan.map((b) => (
                <li
                  key={b.teks}
                  className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600"
                >
                  {b.teks}{' '}
                  <span className="tabular-nums font-semibold text-slate-500">×{b.jumlah}</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      )}
    </>
  );
}

/**
 * Editor rincian satu lowongan.
 *
 * Ditaruh di panel tersendiri di bawah tabel, bukan disisipkan sebagai baris di
 * dalamnya. Isinya terlalu lebar untuk satu sel, dan menyisipkannya membuat
 * seluruh kolom tabel bergeser tiap kali dibuka — persis keluhan yang membuat
 * "catat lamaran" nanti dijadikan jendela mengambang.
 */
function EditorRincian({
  lowongan,
  draft,
  ubahDraft,
  pilihanTest,
  pilihanNaskah,
  pilihanForm,
  menyimpan,
  onSimpan,
  onBatal,
}: {
  lowongan: BarisLowongan;
  draft: RincianDraft;
  ubahDraft: (bagian: Partial<RincianDraft>) => void;
  pilihanTest: PilihanTest[];
  pilihanNaskah: PilihanPustaka[];
  pilihanForm: PilihanPustaka[];
  menyimpan: boolean;
  onSimpan: () => void;
  onBatal: () => void;
}) {
  const terpilih = draft.paket;
  const belumDipilih = pilihanTest.filter((t) => !terpilih.includes(t.kode));

  const naskahDipilih = pilihanNaskah.find((n) => n.akarId === draft.naskahId) ?? null;
  const formTerpilih = draft.paketForm;
  const formBelumDipilih = pilihanForm.filter((f) => !formTerpilih.includes(f.akarId));

  function geserForm(dari: number, ke: number) {
    if (ke < 0 || ke >= formTerpilih.length) return;
    const salinan = [...formTerpilih];
    const [diambil] = salinan.splice(dari, 1);
    salinan.splice(ke, 0, diambil);
    ubahDraft({ paketForm: salinan });
  }

  const totalMenit = terpilih.reduce(
    (n, kode) => n + (pilihanTest.find((t) => t.kode === kode)?.menit ?? 0),
    0,
  );

  function geser(dari: number, ke: number) {
    if (ke < 0 || ke >= terpilih.length) return;
    const salinan = [...terpilih];
    const [diambil] = salinan.splice(dari, 1);
    salinan.splice(ke, 0, diambil);
    ubahDraft({ paket: salinan });
  }

  return (
    <Panel className="mt-5 border-brand-300">
      <PanelHead judul={`Rincian — ${lowongan.nama}`} hitung="tersimpan saat ditekan Simpan" />

      <div className="grid gap-5 px-5 py-5 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelIsian} htmlFor={`jabatan-${lowongan.id}`}>
                Jenjang jabatan
              </label>
              <input
                id={`jabatan-${lowongan.id}`}
                list="daftar-jenjang"
                value={draft.jabatan}
                onChange={(e) => ubahDraft({ jabatan: e.target.value })}
                placeholder="Staff"
                maxLength={80}
                className={`mt-1 ${kotakIsian}`}
              />
              {/* Daftar usulan, bukan daftar tertutup — jenjang di luar kelima
                  ini tetap boleh diketik. */}
              <datalist id="daftar-jenjang">
                {JENJANG_JABATAN.map((j) => (
                  <option key={j} value={j} />
                ))}
              </datalist>
            </div>

            <div>
              <label className={labelIsian} htmlFor={`posisi-${lowongan.id}`}>
                Posisi
              </label>
              <input
                id={`posisi-${lowongan.id}`}
                value={draft.posisi}
                onChange={(e) => ubahDraft({ posisi: e.target.value })}
                placeholder="Data Analyst"
                maxLength={120}
                className={`mt-1 ${kotakIsian}`}
              />
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Nama lowongan <strong>{lowongan.nama}</strong> tidak ikut berubah. Ia jangkar seluruh
            lamaran yang sudah tercatat — yang dirinci di sini adalah pecahannya, supaya bisa
            ditampilkan sebagai daftar pilihan di form screening.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelIsian} htmlFor={`buka-${lowongan.id}`}>
                Tanggal buka
              </label>
              <input
                id={`buka-${lowongan.id}`}
                type="date"
                value={draft.openAt}
                onChange={(e) => ubahDraft({ openAt: e.target.value })}
                className={`mt-1 ${kotakIsian}`}
              />
            </div>
            <div>
              <label className={labelIsian} htmlFor={`tutup-${lowongan.id}`}>
                Tanggal tutup
              </label>
              <input
                id={`tutup-${lowongan.id}`}
                type="date"
                value={draft.closeAt}
                onChange={(e) => ubahDraft({ closeAt: e.target.value })}
                className={`mt-1 ${kotakIsian}`}
              />
            </div>
            <div>
              <label className={labelIsian} htmlFor={`kuota-${lowongan.id}`}>
                Dicari
              </label>
              <input
                id={`kuota-${lowongan.id}`}
                type="number"
                min={1}
                max={999}
                value={draft.kuota}
                onChange={(e) => ubahDraft({ kuota: e.target.value })}
                placeholder="—"
                className={`mt-1 ${kotakIsian} tabular-nums`}
              />
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Tanggal tutup <strong>termasuk hari itu sendiri</strong> — lowongan yang ditutup 20
            Agustus masih menerima lamaran sepanjang tanggal 20, menurut waktu Indonesia Barat.
            Dikosongkan berarti tanpa batas.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <p className={labelIsian}>Paket tes</p>
            <p className="mt-1 text-xs text-slate-500">
              Tes yang harus dikerjakan pelamar lowongan ini, beserta urutannya. Ini{' '}
              <strong>usulan</strong>: layar pembuatan link mengisinya lebih dulu, dan HRD masih
              boleh mengubahnya sebelum mengirim.
            </p>
          </div>

          {terpilih.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-400">
              Belum ada tes dipilih.
            </p>
          ) : (
            <ol className="space-y-1.5">
              {terpilih.map((kode, i) => {
                const t = pilihanTest.find((x) => x.kode === kode);
                return (
                  <li
                    key={kode}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <span className="w-5 shrink-0 tabular-nums text-sm font-semibold text-slate-400">
                      {i + 1}.
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-slate-800">
                        {t?.nama ?? kode}
                      </span>
                      <span className="text-xs text-slate-400">
                        {kode}
                        {t && ` · ${t.menit} menit`}
                        {t && !t.aktif && ' · sedang dimatikan'}
                      </span>
                    </span>
                    <span className="flex shrink-0 gap-1">
                      <button
                        onClick={() => geser(i, i - 1)}
                        disabled={i === 0}
                        aria-label={`Naikkan ${t?.nama ?? kode}`}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs disabled:opacity-30"
                      >
                        ▲
                      </button>
                      <button
                        onClick={() => geser(i, i + 1)}
                        disabled={i === terpilih.length - 1}
                        aria-label={`Turunkan ${t?.nama ?? kode}`}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs disabled:opacity-30"
                      >
                        ▼
                      </button>
                      <button
                        onClick={() => ubahDraft({ paket: terpilih.filter((k) => k !== kode) })}
                        aria-label={`Keluarkan ${t?.nama ?? kode}`}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500"
                      >
                        ✕
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {terpilih.length > 0 && (
            <p className="text-xs text-slate-500">
              Perkiraan total pengerjaan{' '}
              <strong className="tabular-nums">{totalMenit} menit</strong>.
            </p>
          )}

          {belumDipilih.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {belumDipilih.map((t) => (
                <button
                  key={t.kode}
                  onClick={() => ubahDraft({ paket: [...terpilih, t.kode] })}
                  className={tombolKecil}
                  title={t.aktif ? `${t.menit} menit` : 'Test ini sedang dimatikan'}
                >
                  + {t.nama}
                  {!t.aktif && ' ⚠'}
                </button>
              ))}
            </div>
          )}

          {terpilih.some((k) => pilihanTest.find((t) => t.kode === k)?.aktif === false) && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Ada tes di paket ini yang sedang <strong>dimatikan</strong>. Tes yang dimatikan tidak
              bisa dikirim ke kandidat — pembuatan link akan menolaknya. Nyalakan tesnya, atau
              keluarkan dari paket.
            </p>
          )}
        </div>

        {/* --- Naskah & form screening --- */}
        <div className="space-y-3">
          <div>
            <p className={labelIsian}>Naskah perjanjian</p>
            <p className="mt-1 text-xs text-slate-500">
              Yang disetujui kandidat sebelum tes. <strong>Satu</strong> per lowongan — kalau jenjang
              yang berbeda memakai naskah berbeda, buat naskahnya di halaman{' '}
              <strong>Dokumen &amp; Form</strong>.
            </p>
            <select
              value={draft.naskahId}
              onChange={(e) => ubahDraft({ naskahId: e.target.value })}
              aria-label="Naskah perjanjian"
              className={`mt-2 ${kotakIsian}`}
            >
              <option value="">— belum dipilih —</option>
              {pilihanNaskah.map((n) => (
                <option key={n.akarId} value={n.akarId}>
                  {n.judul}
                  {n.versiAktif === null ? ' (belum terbit)' : ` (v${n.versiAktif})`}
                </option>
              ))}
            </select>

            {draft.naskahId === '' && (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Tanpa naskah, <strong>tautan screening untuk lowongan ini akan ditolak</strong>
                beserta keterangannya. Lamaran tetap bisa masuk seperti biasa.
              </p>
            )}

            {naskahDipilih && naskahDipilih.versiAktif === null && (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Naskah ini <strong>belum punya versi yang terbit</strong> — masih draf, dan draf
                tidak bisa dibuka kandidat mana pun. Terbitkan dulu di halaman Dokumen &amp; Form.
              </p>
            )}
          </div>

          <div>
            <p className={labelIsian}>Form pertanyaan</p>
            <p className="mt-1 text-xs text-slate-500">
              Boleh <strong>beberapa</strong>, dan boleh <strong>kosong</strong>: empat isian baku —
              nama, jenjang jabatan, posisi, email — selalu ikut. Kandidat tetap menerima{' '}
              <strong>satu tautan</strong>; urutan di bawah ini urutan tampilnya.
            </p>

            {formTerpilih.length === 0 ? (
              <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-400">
                Belum ada form. Tautannya tetap sah — isinya naskah perjanjian dan empat isian baku.
              </p>
            ) : (
              <ol className="mt-2 space-y-1.5">
                {formTerpilih.map((akarId, i) => {
                  const f = pilihanForm.find((x) => x.akarId === akarId);
                  return (
                    <li
                      key={akarId}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                    >
                      <span className="w-5 shrink-0 tabular-nums text-sm font-semibold text-slate-400">
                        {i + 1}.
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-slate-800">
                          {f?.judul ?? akarId}
                        </span>
                        <span className="text-xs text-slate-400">
                          {f?.versiAktif === null
                            ? 'belum terbit — akan dilewati'
                            : `v${f?.versiAktif}`}
                        </span>
                      </span>
                      <span className="flex shrink-0 gap-1">
                        <button
                          onClick={() => geserForm(i, i - 1)}
                          disabled={i === 0}
                          aria-label={`Naikkan ${f?.judul ?? akarId}`}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs disabled:opacity-30"
                        >
                          ▲
                        </button>
                        <button
                          onClick={() => geserForm(i, i + 1)}
                          disabled={i === formTerpilih.length - 1}
                          aria-label={`Turunkan ${f?.judul ?? akarId}`}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs disabled:opacity-30"
                        >
                          ▼
                        </button>
                        <button
                          onClick={() =>
                            ubahDraft({ paketForm: formTerpilih.filter((x) => x !== akarId) })
                          }
                          aria-label={`Keluarkan ${f?.judul ?? akarId}`}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-500"
                        >
                          ✕
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {formBelumDipilih.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {formBelumDipilih.map((f) => (
                  <button
                    key={f.akarId}
                    onClick={() => ubahDraft({ paketForm: [...formTerpilih, f.akarId] })}
                    className={tombolKecil}
                    title={f.versiAktif === null ? 'Belum terbit — akan dilewati' : undefined}
                  >
                    + {f.judul}
                    {f.versiAktif === null && ' ⚠'}
                  </button>
                ))}
              </div>
            )}

            {formTerpilih.some(
              (a) => pilihanForm.find((x) => x.akarId === a)?.versiAktif === null,
            ) && (
              <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Ada form yang <strong>belum punya versi terbit</strong>. Form itu{' '}
                <strong>dilewati</strong>, bukan menghalangi — tautannya tetap terbit, dan yang
                dilewati disebutkan namanya saat tautan dibuat.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-5 py-4">
        <button onClick={onBatal} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">
          Batal
        </button>
        <button
          onClick={onSimpan}
          disabled={menyimpan}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
        >
          {menyimpan ? 'Menyimpan…' : 'Simpan rincian'}
        </button>
      </div>
    </Panel>
  );
}
