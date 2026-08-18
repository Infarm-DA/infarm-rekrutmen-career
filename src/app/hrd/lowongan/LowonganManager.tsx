'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Panel, PanelHead, Pil, TableHead, selIsi, selKepala } from '../_ui/Panel';

export type BarisLowongan = {
  id: string;
  nama: string;
  aktif: boolean;
  lamaran: number;
  sesi: number;
};

/**
 * Kelola daftar lowongan: tambah, ganti nama, tutup, gabungkan, hapus.
 *
 * Empat tindakan yang mirip tapi akibatnya jauh berbeda, jadi masing-masing
 * dijelaskan di tempatnya:
 *
 *  - **Tutup** — lowongan tidak lagi diusulkan, data lama utuh. Bisa dibuka lagi.
 *  - **Ganti nama** — hanya tulisannya. Ditolak kalau bentrok dengan yang lain,
 *    karena "ganti nama sampai bertabrakan" sebenarnya penggabungan.
 *  - **Gabungkan** — dua baris jadi satu. TIDAK BISA DIBATALKAN.
 *  - **Hapus** — hanya untuk yang belum pernah dipakai sama sekali.
 */
export default function LowonganManager({
  baris,
  belumDipetakan,
  admin,
}: {
  baris: BarisLowongan[];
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
                <th className={selKepala}>Lamaran</th>
                <th className={selKepala}>Kandidat</th>
                <th className={`${selKepala} text-right`}>Aksi</th>
              </tr>
            </TableHead>
            <tbody>
              {baris.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-14 text-center text-slate-500">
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
                        {!b.aktif && <Pil text="Ditutup" cls="bg-slate-200 text-slate-500" />}
                      </div>
                    )}
                  </td>
                  <td className={`${selIsi} tabular-nums text-slate-600`}>{b.lamaran}</td>
                  <td className={`${selIsi} tabular-nums text-slate-600`}>{b.sesi}</td>
                  <td className={`${selIsi} text-right`}>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        onClick={() => {
                          setUbahId(b.id);
                          setUbahNama(b.nama);
                          setGabungId(null);
                        }}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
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
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        {b.aktif ? 'Tutup' : 'Buka lagi'}
                      </button>
                      {admin && baris.length > 1 && (
                        <button
                          onClick={() => {
                            setGabungId(gabungId === b.id ? null : b.id);
                            setGabungKe('');
                            setUbahId(null);
                          }}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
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
