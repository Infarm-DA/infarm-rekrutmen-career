'use client';

import { useState } from 'react';
import { KepalaModal } from './Modal';
import { Pil } from './Panel';
import IsiJawabanScreening from './IsiJawabanScreening';
import { type BarisJawaban } from '@/lib/screening-tampil';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';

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
  LANJUT: { text: 'Lanjut', cls: 'bg-brand-100 text-brand-800' },
  CADANGAN: { text: 'Cadangan', cls: 'bg-soil-100 text-soil-600' },
  TIDAK_LOLOS: { text: 'Tidak lolos', cls: 'bg-zinc-100 text-zinc-600' },
};

const judulKecil = 'text-label font-semibold uppercase tracking-label text-soil';

export default function TinjauJawaban({
  baris,
  tutup,
  selesai,
  labelLanjut,
}: {
  baris: BarisJawaban;
  /**
   * Tulisan tombol lanjut, menurut tahap BERIKUTNYA dalam pemetaan lowongan
   * (20 Oktober 2026) — "Lanjut ke psikotes", "Lanjut ke tes teknis", atau
   * "Lanjut ke interview". Dihitung pemanggilnya lewat `tujuanSetelahLolosCv()`,
   * aturan yang sama dengan tab tujuan orangnya.
   */
  labelLanjut?: string;
  /** Menutup jendelanya dari tombol silang di kepala. */
  tutup: () => void;
  /** Dipanggil setelah keputusan tersimpan, supaya pemanggilnya menyegarkan. */
  selesai: (kabar: string) => void;
}) {
  const b = baris;
  const adaUjian = b.berjawaban && b.pertanyaan.some((p) => p.ujian);
  const tulisanLanjut =
    labelLanjut ??
    (b.jenis === 'PRESCREENING' ? 'Lanjut ke psikotes' : b.jenis === 'UJIAN' ? 'Lanjut ke interview' : 'Lanjutkan');
  const [catatan, setCatatan] = useState(b.tinjauan?.catatan ?? '');
  // Catatan WAJIB untuk Tidak lolos (keputusan HRD 20 Oktober 2026, bagian 4).
  // Dijaga di server juga.
  const catatanKosong = catatan.trim() === '';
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
          'Ditandai lanjut. Orangnya pindah ke tahap berikutnya — belum ada yang dikirim.'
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
      {/* Kepala baku pop-up (mockup Oktober 2026): judulnya NAMA orangnya,
          keterangannya posisi & alamat. Tombol silang ikut dari KepalaModal —
          Esc dan latar gelap memang menutup, tapi keduanya tidak terlihat. */}
      <KepalaModal
        judul={nama}
        tutup={tutup}
        keterangan={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {b.jenis === 'PRESCREENING'
                ? 'Jawaban prescreening'
                : b.jenis === 'UJIAN'
                  ? 'Jawaban tes teknis'
                  : 'Jawaban form'}
            </span>
            <span>
              · {posisiBaris} · {b.diisi.email ?? b.dikirimKe.email ?? '—'}
              {b.dikirimKe.telepon && ` · ${b.dikirimKe.telepon}`}
            </span>
            {b.tahap && <Pil text={b.tahap.text} cls={b.tahap.cls} />}
            {b.tinjauan && <Pil {...hasilLabel[b.tinjauan.hasil]} />}
          </span>
        }
      />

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
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-200 overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="min-h-0 overflow-y-auto px-6 py-5">
            <IsiJawabanScreening baris={b} bagian="FORM" />
          </div>
          <div className="min-h-0 overflow-y-auto bg-zinc-50/60 px-6 py-5">
            <h3 className={`${judulKecil} mb-3`}>Jawaban ujian tulis</h3>
            <IsiJawabanScreening baris={b} bagian="UJIAN" />
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <IsiJawabanScreening baris={b} bagian="FORM" />
        </div>
      )}

      {/* ------------------------------------------------ TOMBOL KEPUTUSAN */}
      {/* Hanya untuk yang sudah menjawab. Memutuskan atas tautan yang belum
          dijawab berarti memutuskan atas isian yang belum ada — dan jawaban yang
          datang belakangan tidak akan pernah dibaca siapa pun. Dijaga juga di
          server, bukan hanya dengan menyembunyikan tombolnya. */}
      <div className="shrink-0 border-t border-zinc-100 bg-zinc-50 px-6 py-4">
        {error && (
          <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {error}
          </p>
        )}

        {b.berjawaban ? (
          <>
            <label className="mb-1.5 block text-label font-semibold uppercase tracking-label text-soil" htmlFor="catatan-tinjau">
              Catatan <span className="font-normal text-zinc-500">(wajib untuk Tidak lolos)</span>
            </label>
            <input
              id="catatan-tinjau"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="mis. ekspektasi gaji di atas rentang, atau siap mulai bulan depan"
              maxLength={2000}
              className={`${KELAS_ISIAN} w-full`}
            />
            <p className="mt-2 text-meta text-zinc-500">
              Catatan ini <strong>tidak pernah sampai ke kandidat</strong>. Keputusan di sini tidak
              mengirim surat — <strong>“Lanjut” hanya memindahkan</strong> kandidat ke tab
              berikutnya, dan pengirimannya satu langkah tersendiri di sana.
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
                disabled={sibuk || catatanKosong}
                title={catatanKosong ? 'Isi catatan dulu — wajib untuk Tidak lolos.' : undefined}
                className={kelasTombol('bahaya', 'sedang')}
              >
                Tidak lolos
              </button>
              <button
                onClick={() => tinjau('CADANGAN')}
                disabled={sibuk}
                className={kelasTombol('cadangan', 'sedang')}
              >
                Cadangan
              </button>
              <button
                onClick={() => tinjau('LANJUT')}
                disabled={sibuk}
                className={kelasTombol('utama', 'sedang')}
              >
                {tulisanLanjut}
              </button>
            </div>
          </>
        ) : (
          <p className="text-isi text-zinc-600">
            {b.status === 'TIDAK_BERSEDIA'
              ? 'Kandidat ini menyatakan tidak bersedia tanpa mengirim jawaban, jadi tidak ada yang perlu ditinjau.'
              : 'Kandidat ini belum mengisi formnya. Tunggu jawabannya masuk dulu.'}
          </p>
        )}
      </div>
    </>
  );
}
