'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Pil } from './Panel';
import { bacaNilaiJawaban, waktuWib, type BarisJawaban } from '@/lib/screening-tampil';

/**
 * Satu jawaban screening beserta tombol keputusannya.
 *
 * Dipakai di dalam jendela mengambang pada tab "Form masuk" di halaman Progress
 * rekrutmen. Sebelumnya isinya halaman tersendiri (`/hrd/screening/jawaban`) —
 * dan halaman itu menampilkan daftar yang sama dengan yang sudah ada di tab
 * tersebut. Dua daftar yang menjawab pertanyaan yang sama pasti berselisih
 * angkanya suatu hari, dan yang membacanya tidak punya cara tahu mana yang
 * benar.
 *
 * **Jawabannya ditampilkan apa adanya, tanpa penilaian otomatis.** Tidak ada
 * penyaring "gaji di atas anggaran" atau semacamnya: batasnya tidak pernah
 * diberikan HRD, dan menyusunnya sendiri berarti menggugurkan orang memakai
 * angka karangan.
 */

const hasilLabel: Record<'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS', { text: string; cls: string }> = {
  LANJUT: { text: 'Lanjut ke tes', cls: 'bg-brand-100 text-brand-700' },
  CADANGAN: { text: 'Cadangan', cls: 'bg-sky-100 text-sky-700' },
  TIDAK_LOLOS: { text: 'Tidak lolos', cls: 'bg-slate-200 text-slate-600' },
};

export default function TinjauJawaban({
  baris,
  selesai,
}: {
  baris: BarisJawaban;
  /** Dipanggil setelah keputusan tersimpan, supaya pemanggilnya menyegarkan. */
  selesai: (kabar: string) => void;
}) {
  const b = baris;
  const [catatan, setCatatan] = useState(b.tinjauan?.catatan ?? '');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function tinjau(hasil: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS') {
    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/screening/jawaban/${b.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hasil, catatan: catatan.trim() || null }),
    });
    setSibuk(false);

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.message ?? 'Gagal menyimpan keputusan.');
      return;
    }

    selesai(
      hasil === 'LANJUT'
        ? // "Lanjut" TIDAK membuat link tes, dan kalimatnya harus mengatakannya:
          // mengirim surat adalah tindakan yang tidak bisa ditarik, dan
          // menggabungkannya dengan keputusan meninjau berarti ada email yang
          // meninggalkan server sebelum HRD sempat memeriksa daftarnya.
          'Ditandai lanjut. Orangnya pindah ke tab “Siap kirim tes” — belum ada yang dikirim.'
        : hasil === 'CADANGAN'
          ? 'Ditandai cadangan. Belum ada yang dikirim.'
          : 'Ditandai tidak lolos. Tidak ada surat yang dikirim dari sini.',
    );
  }

  // Pilihan kandidat yang berbeda dari yang tercatat BUKAN kesalahan — itu
  // justru temuan yang perlu diperiksa orang.
  const bedaPosisi =
    b.diisi.posisi &&
    b.lowonganTerbaca?.posisi &&
    b.diisi.posisi.trim().toLowerCase() !== b.lowonganTerbaca.posisi.trim().toLowerCase();
  const bedaJabatan =
    b.diisi.jabatan &&
    b.lowonganTerbaca?.jabatan &&
    b.diisi.jabatan.trim().toLowerCase() !== b.lowonganTerbaca.jabatan.trim().toLowerCase();

  const nama = b.diisi.nama ?? b.dikirimKe.nama ?? b.dikirimKe.email ?? '(tanpa nama)';

  return (
    <div className="space-y-3 p-5">
      <div>
        <h2 className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
          {nama}
          {b.tahap && <Pil text={b.tahap.text} cls={b.tahap.cls} />}
          {b.tinjauan && <Pil {...hasilLabel[b.tinjauan.hasil]} />}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {b.diisi.email ?? b.dikirimKe.email ?? '—'}
          {b.dikirimKe.telepon && ` · ${b.dikirimKe.telepon}`}
          {b.formVersi !== null && ` · naskah versi ${b.formVersi}`}
        </p>
      </div>

      {(bedaPosisi || bedaJabatan) && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <strong>Pilihan kandidat berbeda dari yang tercatat.</strong>{' '}
          {bedaJabatan &&
            `Jenjang: tercatat “${b.lowonganTerbaca?.jabatan}”, dipilih “${b.diisi.jabatan}”. `}
          {bedaPosisi &&
            `Posisi: tercatat “${b.lowonganTerbaca?.posisi}”, dipilih “${b.diisi.posisi}”. `}
          Bukan kesalahan — salah satu dari keduanya perlu diperiksa.
        </p>
      )}

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Baris label="Tautan diterbitkan">
          {waktuWib(b.dibuatPada)}
          {b.diterbitkanOleh && <span className="text-slate-400"> · oleh {b.diterbitkanOleh}</span>}
        </Baris>
        <Baris label="Berlaku sampai">{waktuWib(b.berlakuSampai)}</Baris>
        <Baris label="Pertama dibuka">
          {b.pertamaDibuka ? (
            waktuWib(b.pertamaDibuka)
          ) : (
            <span className="text-amber-700">belum pernah dibuka</span>
          )}
        </Baris>
        <Baris label={b.ditolakPada ? 'Menyatakan tidak bersedia' : 'Dijawab'}>
          {waktuWib(b.ditolakPada ?? b.dijawabPada)}
        </Baris>
        {b.diisi.jabatan && <Baris label="Jenjang dipilih">{b.diisi.jabatan}</Baris>}
        {b.diisi.posisi && <Baris label="Posisi dipilih">{b.diisi.posisi}</Baris>}
        {b.posisiDiketik && <Baris label="Posisi pada lamaran">{b.posisiDiketik}</Baris>}
      </dl>

      {b.alasanTolak && (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <strong>Alasan tidak bersedia:</strong> {b.alasanTolak}
        </p>
      )}

      {b.status === 'SETUJU' && b.pertanyaan.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-sm">
            <tbody>
              {b.pertanyaan.map((p) => {
                const nilai = bacaNilaiJawaban(b.jawaban, p.id);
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
                        // Pertanyaan tidak wajib yang dilewati bukan kekeliruan;
                        // yang wajib tapi kosong berarti ada yang salah, dan
                        // bedanya harus terlihat.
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
        <p className="text-xs text-slate-500">
          Diputuskan {waktuWib(b.tinjauan.pada)}
          {b.tinjauan.oleh && ` oleh ${b.tinjauan.oleh}`}
          {b.tinjauan.catatan && ` · catatan: ${b.tinjauan.catatan}`}
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* Tombol keputusan hanya untuk yang sudah menjawab. Memutuskan atas tautan
          yang belum dijawab berarti memutuskan atas isian yang belum ada — dan
          jawaban yang datang belakangan tidak akan pernah dibaca siapa pun.
          Dijaga juga di server, bukan hanya dengan menyembunyikan tombolnya. */}
      {b.status === 'SETUJU' ? (
        <div className="border-t border-slate-100 pt-3">
          <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="catatan-tinjau">
            Catatan <span className="font-normal text-slate-500">(boleh kosong)</span>
          </label>
          <input
            id="catatan-tinjau"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="mis. ekspektasi gaji di atas rentang, atau siap mulai bulan depan"
            maxLength={2000}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
          />
          <p className="mt-2 text-xs text-slate-500">
            Catatan ini <strong>tidak ikut dikirim ke kandidat</strong>. Keputusan di sini tidak
            mengirim surat dan <strong>tidak membuat link tes</strong> — yang lanjut pindah ke tab
            “Siap kirim tes”, dan pengirimannya satu langkah tersendiri di sana.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => tinjau('LANJUT')}
              disabled={sibuk}
              className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              Lanjutkan psikotes
            </button>
            <button
              onClick={() => tinjau('CADANGAN')}
              disabled={sibuk}
              className="rounded-lg border border-sky-300 px-4 py-1.5 text-sm font-semibold text-sky-800 transition hover:bg-sky-50 disabled:opacity-50"
            >
              Cadangan
            </button>
            <button
              onClick={() => tinjau('TIDAK_LOLOS')}
              disabled={sibuk}
              className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Tidak lolos
            </button>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          {b.status === 'TIDAK_BERSEDIA'
            ? 'Kandidat ini menyatakan tidak bersedia, jadi tidak ada jawaban yang perlu ditinjau.'
            : 'Kandidat ini belum mengisi formnya. Tunggu jawabannya masuk dulu.'}
        </p>
      )}

      {b.sesiId && (
        <p className="text-xs">
          <Link href={`/hrd/sessions/${b.sesiId}`} className="text-brand-700 underline">
            Buka sesi tesnya
          </Link>
        </p>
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
