'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Pil } from '../../_ui/Panel';

/**
 * Daftar jawaban screening beserta tombol keputusannya.
 *
 * Jawabannya ditampilkan APA ADANYA, tanpa penilaian otomatis. Tidak ada
 * penyaring "gaji di atas anggaran" atau semacamnya: batasnya tidak pernah
 * diberikan HRD, dan menyusunnya sendiri berarti menggugurkan orang memakai
 * angka karangan.
 */

export type BarisJawaban = {
  id: string;
  tahap: { kunci: string; text: string; cls: string } | null;
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  dikirimKe: { nama: string | null; email: string | null; telepon: string | null };
  diisi: {
    nama: string | null;
    email: string | null;
    jabatan: string | null;
    posisi: string | null;
  };
  lowonganTerbaca: { nama: string; jabatan: string | null; posisi: string | null } | null;
  posisiDiketik: string | null;
  formVersi: number | null;
  pertanyaan: { id: string; nomor: number; label: string; wajib: boolean }[];
  jawaban: unknown[];
  dibuatPada: string;
  berlakuSampai: string;
  pertamaDibuka: string | null;
  dijawabPada: string | null;
  ditolakPada: string | null;
  alasanTolak: string | null;
  diterbitkanOleh: string | null;
  tinjauan: {
    hasil: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS';
    catatan: string | null;
    oleh: string | null;
    pada: string | null;
  } | null;
  lamaranId: string | null;
  sesiId: string | null;
};

const hasilLabel: Record<BarisJawaban['tinjauan'] extends null ? never : 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS', { text: string; cls: string }> = {
  LANJUT: { text: 'Lanjut ke tes', cls: 'bg-brand-100 text-brand-700' },
  CADANGAN: { text: 'Cadangan', cls: 'bg-sky-100 text-sky-700' },
  TIDAK_LOLOS: { text: 'Tidak lolos', cls: 'bg-slate-200 text-slate-600' },
};

const SARINGAN = [
  { key: 'MENUNGGU_TINJAUAN', label: 'Menunggu ditinjau' },
  { key: 'SEMUA', label: 'Semua' },
  { key: 'BELUM_DIJAWAB', label: 'Belum dijawab' },
  { key: 'SUDAH_DIPUTUSKAN', label: 'Sudah diputuskan' },
] as const;

type SaringanKey = (typeof SARINGAN)[number]['key'];

function waktu(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
}

/**
 * Membaca satu nilai jawaban dari JSONB.
 *
 * Bentuknya diperiksa, bukan dipercaya. Baris yang tersimpan sebelum bentuknya
 * berubah — atau yang disunting langsung di database — tidak boleh membuat
 * halaman ini gagal dibuka; yang tidak dikenali ditampilkan sebagai "tidak
 * terbaca" supaya kekeliruannya terlihat, bukan tersembunyi jadi kotak kosong.
 */
function bacaJawaban(jawaban: unknown[], questionId: string): string | null {
  for (const j of jawaban) {
    if (typeof j !== 'object' || j === null) continue;
    const baris = j as { questionId?: unknown; nilai?: unknown };
    if (baris.questionId !== questionId) continue;
    const nilai = baris.nilai;
    if (typeof nilai === 'string') return nilai;
    if (Array.isArray(nilai)) return nilai.filter((x) => typeof x === 'string').join(', ');
    return '(tidak terbaca)';
  }
  return null;
}

export default function JawabanList({ items }: { items: BarisJawaban[] }) {
  const router = useRouter();
  const [saringan, setSaringan] = useState<SaringanKey>('MENUNGGU_TINJAUAN');
  const [buka, setBuka] = useState<string | null>(null);
  const [catatan, setCatatan] = useState('');
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  const cocok = (b: BarisJawaban, k: SaringanKey) => {
    if (k === 'SEMUA') return true;
    if (k === 'MENUNGGU_TINJAUAN') return b.status === 'SETUJU' && b.tinjauan === null;
    if (k === 'BELUM_DIJAWAB') return b.status === 'MENUNGGU';
    return b.tinjauan !== null;
  };

  const jumlah = useMemo(() => {
    const out: Record<string, number> = {};
    for (const s of SARINGAN) out[s.key] = items.filter((b) => cocok(b, s.key)).length;
    return out;
  }, [items]);

  const tampil = items.filter((b) => cocok(b, saringan));

  async function tinjau(id: string, hasil: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS') {
    setSibuk(id);
    setError(null);
    setKabar(null);
    try {
      const res = await fetch(`/api/hrd/screening/jawaban/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hasil, catatan: catatan.trim() || null }),
      });
      const out = await res.json().catch(() => null);
      if (!res.ok) {
        setError(out?.message ?? 'Keputusan gagal disimpan.');
        return;
      }
      setKabar(
        hasil === 'LANJUT'
          ? 'Ditandai lanjut. Link tesnya dibuat dari halaman Progress rekrutmen — belum ada yang dikirim.'
          : 'Keputusan tercatat. Tidak ada surat yang dikirim.',
      );
      setCatatan('');
      setBuka(null);
      router.refresh();
    } catch {
      setError('Sambungan terputus. Muat ulang halaman dan periksa sebelum menekan lagi.');
    } finally {
      setSibuk(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SARINGAN.map((s) => (
          <button
            key={s.key}
            onClick={() => setSaringan(s.key)}
            className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
              saringan === s.key
                ? 'border-brand-600 bg-brand-50 text-brand-700'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            {s.label}
            <span className="ml-1.5 tabular-nums text-slate-400">{jumlah[s.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {kabar && (
        <p className="rounded-xl border border-brand-300 bg-brand-50 p-3 text-sm text-brand-800">
          {kabar}
        </p>
      )}

      {tampil.length === 0 ? (
        <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 shadow-sm">
          Tidak ada yang cocok dengan saringan ini.
        </p>
      ) : (
        tampil.map((b) => {
          // "Melamar sebagai X, memilih Y" — bukan kesalahan, justru temuan.
          // Kalau pilihan kandidat berbeda dari yang terbaca sistem, salah satu
          // dari keduanya perlu diperiksa orang, dan hanya orang yang bisa.
          const bedaPosisi =
            b.diisi.posisi &&
            b.lowonganTerbaca?.posisi &&
            b.diisi.posisi.trim().toLowerCase() !==
              b.lowonganTerbaca.posisi.trim().toLowerCase();
          const bedaJabatan =
            b.diisi.jabatan &&
            b.lowonganTerbaca?.jabatan &&
            b.diisi.jabatan.trim().toLowerCase() !==
              b.lowonganTerbaca.jabatan.trim().toLowerCase();

          const nama = b.diisi.nama ?? b.dikirimKe.nama ?? b.dikirimKe.email ?? '(tanpa nama)';
          const sedang = sibuk === b.id;

          return (
            <article
              key={b.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                    {nama}
                    {b.tahap && <Pil text={b.tahap.text} cls={b.tahap.cls} />}
                    {b.tinjauan && <Pil {...hasilLabel[b.tinjauan.hasil]} />}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {b.diisi.email ?? b.dikirimKe.email ?? '—'}
                    {b.dikirimKe.telepon && ` · ${b.dikirimKe.telepon}`}
                    {b.formVersi !== null && ` · naskah versi ${b.formVersi}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {b.lamaranId && (
                    <Link
                      href="/hrd/lamaran"
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                    >
                      Buka lamaran
                    </Link>
                  )}
                  {b.sesiId && (
                    <Link
                      href={`/hrd/sessions/${b.sesiId}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700"
                    >
                      Buka sesi tesnya
                    </Link>
                  )}
                </div>
              </div>

              {(bedaPosisi || bedaJabatan) && (
                <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <strong>Pilihan kandidat berbeda dari yang tercatat.</strong>{' '}
                  {bedaJabatan &&
                    `Jenjang: tercatat “${b.lowonganTerbaca?.jabatan}”, dipilih “${b.diisi.jabatan}”. `}
                  {bedaPosisi &&
                    `Posisi: tercatat “${b.lowonganTerbaca?.posisi}”, dipilih “${b.diisi.posisi}”. `}
                  Bukan kesalahan — salah satu dari keduanya perlu diperiksa.
                </p>
              )}

              <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <Baris label="Tautan diterbitkan">
                  {waktu(b.dibuatPada)}
                  {b.diterbitkanOleh && (
                    <span className="text-slate-400"> · oleh {b.diterbitkanOleh}</span>
                  )}
                </Baris>
                <Baris label="Berlaku sampai">{waktu(b.berlakuSampai)}</Baris>
                <Baris label="Pertama dibuka">
                  {b.pertamaDibuka ? (
                    waktu(b.pertamaDibuka)
                  ) : (
                    <span className="text-amber-700">belum pernah dibuka</span>
                  )}
                </Baris>
                <Baris label={b.ditolakPada ? 'Menyatakan tidak bersedia' : 'Dijawab'}>
                  {waktu(b.ditolakPada ?? b.dijawabPada)}
                </Baris>
                {b.diisi.jabatan && <Baris label="Jenjang dipilih">{b.diisi.jabatan}</Baris>}
                {b.diisi.posisi && <Baris label="Posisi dipilih">{b.diisi.posisi}</Baris>}
                {b.posisiDiketik && (
                  <Baris label="Posisi pada lamaran">{b.posisiDiketik}</Baris>
                )}
              </dl>

              {b.alasanTolak && (
                <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  <strong>Alasan tidak bersedia:</strong> {b.alasanTolak}
                </p>
              )}

              {b.status === 'SETUJU' && b.pertanyaan.length > 0 && (
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-sm">
                    <tbody>
                      {b.pertanyaan.map((p) => {
                        const nilai = bacaJawaban(b.jawaban, p.id);
                        return (
                          <tr key={p.id} className="border-b border-slate-100 last:border-0">
                            <th
                              scope="row"
                              className="w-1/2 bg-slate-50 px-3 py-2 text-left align-top font-medium text-slate-700"
                            >
                              {p.nomor}. {p.label}
                            </th>
                            <td className="px-3 py-2 align-top text-slate-800">
                              {nilai !== null ? (
                                <span className="whitespace-pre-wrap">{nilai}</span>
                              ) : (
                                // Pertanyaan tidak wajib yang dilewati bukan
                                // kekeliruan; yang wajib tapi kosong berarti ada
                                // yang salah, dan bedanya harus terlihat.
                                <span className={p.wajib ? 'text-amber-700' : 'text-slate-400'}>
                                  {p.wajib ? 'wajib, tapi kosong' : 'tidak dijawab'}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {b.tinjauan && (
                <p className="mt-3 text-xs text-slate-500">
                  Diputuskan {waktu(b.tinjauan.pada)}
                  {b.tinjauan.oleh && ` oleh ${b.tinjauan.oleh}`}
                  {b.tinjauan.catatan && ` · catatan: ${b.tinjauan.catatan}`}
                </p>
              )}

              {/* Tombol keputusan hanya untuk yang sudah menjawab. Memutuskan
                  atas tautan yang belum dijawab berarti memutuskan atas isian
                  yang belum ada — dan jawaban yang datang belakangan tidak akan
                  pernah dibaca siapa pun. */}
              {b.status === 'SETUJU' && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  {buka === b.id ? (
                    <>
                      <label
                        className="mb-1 block text-sm font-medium text-slate-700"
                        htmlFor={`catatan-${b.id}`}
                      >
                        Catatan <span className="font-normal text-slate-500">(boleh kosong)</span>
                      </label>
                      <input
                        id={`catatan-${b.id}`}
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="mis. ekspektasi gaji di atas rentang, atau siap mulai bulan depan"
                        maxLength={2000}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
                      />
                      <p className="mt-2 text-xs text-slate-500">
                        Catatan ini <strong>tidak ikut dikirim ke kandidat</strong>. Keputusan di
                        sini tidak mengirim surat dan tidak membuat link tes.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => tinjau(b.id, 'LANJUT')}
                          disabled={sedang}
                          className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                        >
                          Lanjut ke tes
                        </button>
                        <button
                          onClick={() => tinjau(b.id, 'CADANGAN')}
                          disabled={sedang}
                          className="rounded-lg border border-sky-300 px-4 py-1.5 text-sm font-semibold text-sky-800 transition hover:bg-sky-50 disabled:opacity-50"
                        >
                          Cadangan
                        </button>
                        <button
                          onClick={() => tinjau(b.id, 'TIDAK_LOLOS')}
                          disabled={sedang}
                          className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                          Tidak lolos
                        </button>
                        <button
                          onClick={() => {
                            setBuka(null);
                            setCatatan('');
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600"
                        >
                          Batal
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        setBuka(b.id);
                        setCatatan(b.tinjauan?.catatan ?? '');
                      }}
                      disabled={sedang}
                      className="rounded-lg border border-brand-300 px-3 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                    >
                      {b.tinjauan ? 'Ubah keputusan' : 'Tinjau jawaban ini'}
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })
      )}
    </div>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="text-slate-800">{children}</dd>
    </div>
  );
}
