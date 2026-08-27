'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Pil } from './Panel';
import { NaskahTampil } from '@/app/_ui/NaskahTampil';
import { adalahJudul, bacaRentangRupiah, bacaRupiah, tulisRupiah } from '@/lib/screening';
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
 * angka karangan. Tidak ada pula nilai bawaan untuk isian yang kosong —
 * `ui-reference` memasang "Rp 10.000.000" dan "Ya" sebagai cadangan, dan itu
 * berarti mengarang jawaban orang tanpa memunculkan satu error pun.
 *
 * **Susunannya tiga bagian: kepala, isi yang bergulir, tombol keputusan.**
 * Kepala dan tombolnya tidak ikut bergulir — pada jawaban panjang, tombol yang
 * terdorong ke bawah membuat orang mengira keputusannya belum bisa diambil.
 * Karena itu pemanggilnya harus memakai `tinggiTetap` pada `Modal`.
 */

const hasilLabel: Record<'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS', { text: string; cls: string }> = {
  LANJUT: { text: 'Lanjut ke tes', cls: 'bg-brand-100 text-brand-700' },
  CADANGAN: { text: 'Cadangan', cls: 'bg-sky-100 text-sky-700' },
  TIDAK_LOLOS: { text: 'Tidak lolos', cls: 'bg-slate-200 text-slate-600' },
};

const judulKecil = 'text-[11px] font-bold uppercase tracking-wider text-slate-500';

export default function TinjauJawaban({
  baris,
  tutup,
  selesai,
}: {
  baris: BarisJawaban;
  /** Menutup jendelanya dari tombol silang di kepala. */
  tutup: () => void;
  /** Dipanggil setelah keputusan tersimpan, supaya pemanggilnya menyegarkan. */
  selesai: (kabar: string) => void;
}) {
  const b = baris;
  const [catatan, setCatatan] = useState(b.tinjauan?.catatan ?? '');
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [naskahTerbuka, setNaskahTerbuka] = useState(false);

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
  const posisiBaris =
    [b.diisi.jabatan ?? b.lowonganTerbaca?.jabatan, b.diisi.posisi ?? b.lowonganTerbaca?.posisi]
      .filter(Boolean)
      .join(' · ') || (b.lowonganTerbaca?.nama ?? b.posisiDiketik ?? '—');

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2 className={judulKecil}>Jawaban form screening</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 font-semibold text-slate-900">
            {nama}
            {b.tahap && <Pil text={b.tahap.text} cls={b.tahap.cls} />}
            {b.tinjauan && <Pil {...hasilLabel[b.tinjauan.hasil]} />}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {posisiBaris} · {b.diisi.email ?? b.dikirimKe.email ?? '—'}
            {b.dikirimKe.telepon && ` · ${b.dikirimKe.telepon}`}
          </p>
        </div>
        {/* Esc dan latar gelap sudah menutup, tapi keduanya tidak terlihat.
            Jendela tanpa silang membuat orang mencari-cari jalan keluarnya. */}
        <button
          onClick={tutup}
          aria-label="Tutup"
          className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-sm leading-none text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
        >
          ✕
        </button>
      </div>

      {/* -------------------------------------------------- ISI YANG BERGULIR */}
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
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

        {/* Naskah yang BENAR-BENAR dibaca orang ini. Tertutup secara bawaan:
            yang dikerjakan di jendela ini hampir selalu membaca jawabannya,
            sedangkan naskahnya sama untuk semua pelamar satu lowongan. Yang
            menuntutnya ada adalah pertanyaan "dia menyetujui apa" yang datang
            berbulan-bulan kemudian — dan sebelum ini tidak ada layar mana pun
            yang bisa menjawabnya. */}
        {b.status === 'SETUJU' && (
          <div className="overflow-hidden rounded-xl border border-brand-200 bg-brand-50">
            <button
              onClick={() => setNaskahTerbuka((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-brand-100/50"
            >
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">
                  Perjanjian yang disetujui
                </span>
                <span className="mt-0.5 block truncate text-sm font-semibold text-brand-900">
                  {b.naskah.judul}
                  {b.naskah.versi !== null && (
                    <span className="font-normal text-brand-700"> · versi {b.naskah.versi}</span>
                  )}
                </span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-brand-700">
                {naskahTerbuka ? 'Tutup' : 'Baca naskahnya'}
              </span>
            </button>

            {naskahTerbuka && (
              <div className="border-t border-brand-200 bg-white px-4 py-3">
                <NaskahTampil naskah={b.naskah.teks} className="text-sm text-slate-800" />
              </div>
            )}

            {/* Tulisan tombol yang benar-benar dia tekan, bukan kalimat
                karangan layar ini — naskah dan tombolnya dibekukan bersama. */}
            <p className="border-t border-brand-200 px-4 py-2 text-xs font-semibold text-brand-800">
              ✓ “{b.naskah.labelSetuju}” · {waktuWib(b.dijawabPada)}
            </p>
          </div>
        )}

        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Baris label="Tautan diterbitkan">
            {waktuWib(b.dibuatPada)}
            {b.diterbitkanOleh && (
              <span className="text-slate-400"> · oleh {b.diterbitkanOleh}</span>
            )}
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

        {/* Satu pertanyaan = satu kartu, bukan satu baris tabel. Pada tabel dua
            kolom, pertanyaan memakan separuh lebar dan jawaban panjang terjepit
            di separuh sisanya — padahal justru jawabannya yang dibaca. */}
        {b.status === 'SETUJU' && b.pertanyaan.length > 0 && (
          <div className="space-y-3">
            <h3 className={judulKecil}>
              Jawaban pertanyaan ({b.pertanyaan.filter((p) => !adalahJudul(p.bentuk)).length})
            </h3>
            {b.pertanyaan.map((p, i) => {
              // Judul bagian ditampilkan sebagai judul, bukan sebagai kartu
              // pertanyaan yang jawabannya kosong — kalau jadi kartu, tiap
              // bagian menambah satu baris "tidak dijawab" yang terbaca seperti
              // kelalaian kandidat.
              if (adalahJudul(p.bentuk)) {
                return (
                  <h4
                    key={p.id}
                    className="border-t border-slate-200 pt-3 text-sm font-bold text-slate-800"
                  >
                    {p.label}
                  </h4>
                );
              }

              const nilai = bacaNilaiJawaban(b.jawaban, p.id);
              // Judul form disebut sekali di kartu pertama tiap form. Menuliskan
              // "Form: X" di dua belas kartu berturut-turut hanya jadi derau,
              // sedangkan yang perlu terlihat adalah tempat pergantiannya.
              const formBaru = i === 0 || b.pertanyaan[i - 1].formJudul !== p.formJudul;
              return (
                <div key={p.id}>
                  {formBaru && (
                    <p className="mb-1.5 mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Form: {p.formJudul}
                      {p.formVersi !== null && ` · v${p.formVersi}`}
                    </p>
                  )}
                  <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-sm font-semibold text-slate-800">
                      <span className="text-slate-400">{p.nomor}.</span> {p.label}
                      {p.wajib && <span className="ml-1 text-xs text-slate-400">(wajib)</span>}
                    </p>
                    {nilai !== null ? (
                      <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-2.5 text-sm text-slate-900">
                        {tampilkanNilai(p.bentuk, nilai)}
                      </p>
                    ) : (
                      // Pertanyaan tidak wajib yang dilewati bukan kekeliruan;
                      // yang wajib tapi kosong berarti ada yang salah, dan
                      // bedanya harus terlihat.
                      <p
                        className={`mt-2 text-sm italic ${
                          p.wajib ? 'text-amber-700' : 'text-slate-400'
                        }`}
                      >
                        {p.wajib ? 'wajib, tapi kosong' : 'tidak dijawab'}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {b.tinjauan && (
          <p className="text-xs text-slate-500">
            Diputuskan {waktuWib(b.tinjauan.pada)}
            {b.tinjauan.oleh && ` oleh ${b.tinjauan.oleh}`}
            {b.tinjauan.catatan && ` · catatan: ${b.tinjauan.catatan}`}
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

      {/* ------------------------------------------------ TOMBOL KEPUTUSAN */}
      {/* Hanya untuk yang sudah menjawab. Memutuskan atas tautan yang belum
          dijawab berarti memutuskan atas isian yang belum ada — dan jawaban yang
          datang belakangan tidak akan pernah dibaca siapa pun. Dijaga juga di
          server, bukan hanya dengan menyembunyikan tombolnya. */}
      <div className="shrink-0 border-t border-slate-200 bg-slate-50/70 px-5 py-4">
        {error && (
          <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {b.status === 'SETUJU' ? (
          <>
            <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="catatan-tinjau">
              Catatan <span className="font-normal text-slate-500">(boleh kosong)</span>
            </label>
            <input
              id="catatan-tinjau"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="mis. ekspektasi gaji di atas rentang, atau siap mulai bulan depan"
              maxLength={2000}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
            <p className="mt-2 text-xs text-slate-500">
              Catatan ini <strong>tidak ikut dikirim ke kandidat</strong>. Keputusan di sini tidak
              mengirim surat dan <strong>tidak membuat link tes</strong> — yang lanjut pindah ke tab
              “Siap kirim tes”, dan pengirimannya satu langkah tersendiri di sana.
            </p>

            {/* Ketiganya berlatar penuh, bukan dua bergaris tepi seperti
                sebelumnya: tombol bergaris tepi hanya terbaca sebagai tombol
                kalau ada kartu putih di belakangnya. Keputusannya sendiri boleh
                diubah dan tidak mengirim apa pun, jadi tidak ada yang perlu
                diredupkan supaya tidak tertekan. Urutannya mengikuti
                `ui-reference`: yang menutup di kiri, yang melanjutkan di kanan. */}
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => tinjau('TIDAK_LOLOS')}
                disabled={sibuk}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                Tidak lolos
              </button>
              <button
                onClick={() => tinjau('CADANGAN')}
                disabled={sibuk}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
              >
                Cadangan
              </button>
              <button
                onClick={() => tinjau('LANJUT')}
                disabled={sibuk}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
              >
                Lanjutkan psikotes
              </button>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-600">
            {b.status === 'TIDAK_BERSEDIA'
              ? 'Kandidat ini menyatakan tidak bersedia, jadi tidak ada jawaban yang perlu ditinjau.'
              : 'Kandidat ini belum mengisi formnya. Tunggu jawabannya masuk dulu.'}
          </p>
        )}
      </div>
    </>
  );
}

/**
 * Nilai jawaban sebagaimana dibaca HRD.
 *
 * Rupiah dirapikan jadi "Rp 15.000.000" — yang tersimpan angka bulat, dan
 * deretan angka tanpa pemisah adalah cara paling mudah salah membaca satu nol.
 *
 * Nilai yang **tidak terbaca ditampilkan apa adanya**, bukan disembunyikan atau
 * diganti tanda hubung: baris yang tersimpan sebelum bentuknya berubah adalah
 * hal yang perlu dilihat HRD, bukan hal yang perlu dirapikan dari layarnya.
 */
function tampilkanNilai(bentuk: BarisJawaban['pertanyaan'][number]['bentuk'], nilai: string) {
  if (bentuk === 'RUPIAH') {
    const angka = bacaRupiah(nilai);
    return angka === null ? nilai : tulisRupiah(angka);
  }
  if (bentuk === 'RENTANG_RUPIAH') {
    const rentang = bacaRentangRupiah(nilai);
    return rentang === null
      ? nilai
      : `${tulisRupiah(rentang.dari)} – ${tulisRupiah(rentang.sampai)}`;
  }
  if (bentuk === 'YA_TIDAK') return nilai === 'YA' ? 'Ya' : nilai === 'TIDAK' ? 'Tidak' : nilai;
  return nilai;
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="text-slate-800">{children}</dd>
    </div>
  );
}
