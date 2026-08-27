'use client';

import { useState } from 'react';
import { Pil } from './Panel';
import IsiJawabanScreening from './IsiJawabanScreening';
import { type BarisJawaban } from '@/lib/screening-tampil';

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
  const adaUjian = b.status === 'SETUJU' && b.pertanyaan.some((p) => p.ujian);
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
      {/*
        DUA BIDANG kalau kandidatnya diberi ujian tulis: kiri naskah + jawaban
        form, kanan jawaban ujiannya saja.

        Sebabnya bukan kerapian. Jawaban ujian adalah karangan panjang yang
        dibaca kata per kata, sedangkan jawaban form dibaca sambil dilewati —
        dan begitu ujian berada di ekor daftar yang sama, membacanya berarti
        menggulir melewati seratus tiga puluh kartu lebih dulu, setiap kali,
        untuk setiap orang.

        Masing-masing bidang bergulir SENDIRI. Kalau satu gulungan untuk
        keduanya, bidang yang pendek menyisakan ruang kosong sepanjang bidang
        yang panjang.

        Kalau tidak ada ujiannya, satu bidang penuh — bidang kanan yang isinya
        cuma "tidak ada ujian" mempersempit yang memang dibaca, tanpa menambah
        keterangan yang tidak sudah disebut di daftar keterangan tautannya.
      */}
      {adaUjian ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-slate-200 overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="min-h-0 overflow-y-auto px-5 py-4">
            <IsiJawabanScreening baris={b} bagian="FORM" />
          </div>
          <div className="min-h-0 overflow-y-auto bg-slate-50/60 px-5 py-4">
            <h3 className={`${judulKecil} mb-3`}>Jawaban ujian tulis</h3>
            <IsiJawabanScreening baris={b} bagian="UJIAN" />
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <IsiJawabanScreening baris={b} bagian="FORM" />
        </div>
      )}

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
