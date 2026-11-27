'use client';

import { KELAS_ISIAN_JENDELA, tombolJendela } from './PolaJendela';
import { useState } from 'react';
import { KepalaModal } from './Modal';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { Pil } from './Panel';
import IsiJawabanScreening, {
  CatatanTinjauan,
  KartuIsianBaku,
  KartuJawaban,
  KartuRingkasan,
  KeteranganTautan,
  KotakSow,
  PeringatanPosisi,
  saringBagian,
} from './IsiJawabanScreening';
import TampilanDataDiri from './TampilanDataDiri';
import { type BarisJawaban } from '@/lib/screening-tampil';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';
import { fetchAman } from '@/lib/fetch-aman';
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
 *
 * **Dua kolom untuk prescreening & form tanpa ujian** (21 Oktober 2026, mockup
 * `LolosCV-TinjauJawaban`): kiri SoW · Ringkasan · Isian baku, kanan kartu
 * jawaban. Potongannya dari `IsiJawabanScreening` — bukan penampil kedua.
 */

const hasilLabel: Record<'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS', { text: string; cls: string }> = {
  LANJUT: { text: 'Lanjut', cls: 'bg-brand-100 text-brand-800' },
  CADANGAN: { text: 'Cadangan', cls: 'bg-amber-300 text-amber-950' },
  TIDAK_LOLOS: { text: 'Tidak lolos', cls: 'bg-zinc-100 text-zinc-600' },
};

// Pola tampilan 20 November 2026: tanpa label HURUF KAPITAL kecil-kecil.
const judulKecil = 'text-isi font-semibold text-tinta';

export default function TinjauJawaban({
  baris,
  lamaranId,
  tutup,
  selesai,
  labelLanjut,
  tidakLolos,
  sebabTanpaTidakLolos,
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
  /**
   * "Tidak lolos" lewat jendela kabar (21 Oktober 2026) — Email / WhatsApp /
   * Tidak dikabari, aksi `TOLAK_PRESCREENING`. Catatan yang sudah diketik di
   * sini ikut jadi alasannya. Tanpa prop ini (tautan ujian/form lama) tombolnya
   * tetap mencatat keputusan langsung, tanpa kabar — perilaku lama.
   */
  tidakLolos?: (catatan: string) => void;
  /**
   * Kalau `tidakLolos` tidak diberikan: kenapa Tidak lolos tidak bisa dari
   * sini. Sejak G2 (24 Oktober 2026) route jawaban tidak menerima Tidak lolos,
   * jadi tombolnya mati beserta sebabnya — tidak pernah berakhir galat.
   */
  sebabTanpaTidakLolos?: string;
  /** Lamaran pemilik jawaban ini — untuk peringatan dua HRD (H7c). */
  lamaranId?: string;
}) {
  const b = baris;
  const adaUjian = b.berjawaban && b.pertanyaan.some((p) => p.ujian);
  const tulisanLanjut =
    labelLanjut ??
    (b.jenis === 'PRESCREENING' ? 'Pindahkan ke Psikotes' : b.jenis === 'UJIAN' ? 'Pindahkan ke Interview' : 'Lanjutkan');
  const [catatan, setCatatan] = useState(b.tinjauan?.catatan ?? '');
  // Catatan WAJIB untuk Tidak lolos (keputusan HRD 20 Oktober 2026, bagian 4).
  // Dijaga di server juga.
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Cadangan dari jendela ini hanya untuk prescreening/form (G2).
  const bolehCadangan = b.jenis === 'PRESCREENING' || b.jenis === 'FORM';
  async function tinjau(hasil: 'LANJUT' | 'CADANGAN') {
    setSibuk(true);
    setError(null);
    // Prescreening (keputusan 9g, 30 Oktober 2026): keputusan dari jendela ini
    // memakai aksi yang SAMA dengan tombol baris dan aksi massal — Pindahkan
    // (`PINDAH_PSIKOTES`) dan Cadangkan umum (`CADANGAN`) di route lamaran.
    // Tautan form/ujian lama tetap lewat route jawaban.
    const lewatLamaran = b.jenis === 'PRESCREENING' && lamaranId;
    const res = lewatLamaran
      ? await fetchAman(`/api/hrd/lamaran/${lamaranId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            hasil === 'LANJUT'
              ? { action: 'PINDAH_PSIKOTES', catatan: catatan.trim() || null }
              : { action: 'CADANGAN', alasan: catatan.trim() || undefined },
          ),
        })
      : await fetchAman(`/api/hrd/screening/jawaban/${b.id}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hasil, catatan: catatan.trim() || null }),
        });
    setSibuk(false);
    if (!res) {
      setError(PESAN_KONEKSI_SIMPAN);
      return;
    }

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return;
    }

    selesai(
      hasil === 'LANJUT'
        ? // "Lanjut" TIDAK membuat link tes, dan kalimatnya harus mengatakannya:
          // mengirim surat adalah tindakan yang tidak bisa ditarik, dan
          // menggabungkannya dengan keputusan meninjau berarti ada email yang
          // meninggalkan server sebelum HRD sempat memeriksa daftarnya.
          // Menyebut tujuannya — tulisan yang sama dengan tombol yang ditekan.
          `${tulisanLanjut.startsWith('Pindahkan') ? tulisanLanjut.replace(/^Pindahkan/, 'Dipindahkan') : 'Diputuskan lanjut'}. Belum ada yang dikirim.`
        : 'Dicadangkan. Belum ada yang dikirim.',
    );
  }

  const nama = b.diisi.nama ?? b.dikirimKe.nama ?? b.dikirimKe.email ?? '(tanpa nama)';
  const posisiBaris =
    [b.diisi.jabatan ?? b.lowonganTerbaca?.jabatan, b.diisi.posisi ?? b.lowonganTerbaca?.posisi]
      .filter(Boolean)
      // T079: "Staff Gudang", bukan "Staff · Gudang" — sama dengan nama lowongan.
      .join(' ') || (b.lowonganTerbaca?.nama ?? b.posisiDiketik ?? '—');

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      {/* Kepala baku pop-up (mockup Oktober 2026): judulnya NAMA orangnya,
          keterangannya posisi & alamat. Tombol silang ikut dari KepalaModal —
          Esc dan latar gelap memang menutup, tapi keduanya tidak terlihat. */}
      {/* Pola tampilan 20 November 2026 (pola 2): judul pendek = jenis
          jawabannya; nama · lowongan di baris kecil di bawahnya. */}
      <KepalaModal
        judul={b.jenis === 'PRESCREENING' ? 'Jawaban prescreening' : b.jenis === 'UJIAN' ? 'Jawaban tes teknis' : 'Jawaban formulir'}
        tutup={tutup}
        keterangan={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="min-w-0 break-words">
              <span className="font-semibold text-tinta">{nama}</span> · {posisiBaris} ·{' '}
              <span className="break-all">{b.diisi.email ?? b.dikirimKe.email ?? '—'}</span>
              {b.dikirimKe.telepon && ` · ${b.dikirimKe.telepon}`}
            </span>
            {b.tahap && <Pil text={b.tahap.text} cls={b.tahap.cls} />}
            {b.tinjauan && <Pil {...hasilLabel[b.tinjauan.hasil]} />}
          </span>
        }
      />
      {lamaranId && <PeringatanDuaHrd lamaranIds={[lamaranId]} jendela="TINJAU_JAWABAN" className="mx-6 mt-3 shrink-0" />}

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
      {b.jenis === 'FORM' && b.berjawaban ? (
        // Formulir data diri (26 Nov 2026): tampilan yang SAMA dengan tab
        // "Formulir data diri" di Tinjau hasil — per bagian, dilipat, daftar isi.
        <div className="min-h-0 flex-1 overflow-y-auto bg-zinc-50 px-7 pb-5 pt-0">
          {/* pt-0: bilah alat TampilanDataDiri menempel di tepi atas (sama dengan Hasil kandidat). */}
          <TampilanDataDiri baris={b} />
        </div>
      ) : adaUjian ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-200 overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="min-h-0 overflow-y-auto px-7 py-5">
            <IsiJawabanScreening baris={b} bagian="FORM" />
          </div>
          <div className="min-h-0 overflow-y-auto bg-jendela-panel px-7 py-5">
            <h3 className={`${judulKecil} mb-3`}>Jawaban ujian tulis</h3>
            <IsiJawabanScreening baris={b} bagian="UJIAN" />
          </div>
        </div>
      ) : (
        /* Dua kolom (mockup): kiri dibaca sekilas, kanan dibaca kata per kata
           — lebih lebar. Satu gulungan untuk keduanya, sama dengan mockup:
           kolom kiri pendek dan tetap terlihat di awal. */
        <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-5 overflow-y-auto px-7 py-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
          <div className="flex flex-col gap-3.5">
            <PeringatanPosisi baris={b} />
            <KotakSow baris={b} tanpaNaskahTampil />
            {b.berjawaban && <KartuRingkasan baris={b} pertanyaan={saringBagian(b, 'FORM')} />}
            <KartuIsianBaku baris={b} />
            {b.alasanTolak && (
              <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-isi text-zinc-700">
                <strong>Alasan tidak bersedia:</strong> {b.alasanTolak}
              </p>
            )}
            <details className="rounded-xl border border-zinc-200 px-4 py-3">
              <summary className="cursor-pointer text-isi font-semibold text-tinta">Keterangan link</summary>
              <div className="mt-3">
                <KeteranganTautan baris={b} />
              </div>
            </details>
            <CatatanTinjauan baris={b} />
          </div>
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className={judulKecil}>Jawaban</span>
              <span className="text-meta text-tinta-redup">
                {saringBagian(b, 'FORM').filter((p) => p.bentuk !== 'JUDUL_BAGIAN').length} pertanyaan
              </span>
            </div>
            {b.berjawaban ? (
              <KartuJawaban baris={b} pertanyaan={saringBagian(b, 'FORM')} />
            ) : (
              <p className="text-isi text-zinc-600">Belum ada jawaban yang masuk.</p>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------ TOMBOL KEPUTUSAN */}
      {/* Hanya untuk yang sudah menjawab. Memutuskan atas tautan yang belum
          dijawab berarti memutuskan atas isian yang belum ada — dan jawaban yang
          datang belakangan tidak akan pernah dibaca siapa pun. Dijaga juga di
          server, bukan hanya dengan menyembunyikan tombolnya. */}
      <div className="shrink-0 border-t border-jendela-garis-kepala bg-white px-7 py-3.5">
        {error && (
          <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {error}
          </p>
        )}

        {b.jenis === 'FORM' && b.berjawaban ? (
          // Formulir data diri (26 Nov 2026): HANYA DIBACA. Tidak ada keputusan
          // atas formulir ini — tombol Lanjutkan/Cadangkan/Tidak lolos milik
          // tinjauan prescreening. Keputusan interview diambil di tab Interview /
          // Hasil interview (menu ⋯ baris kandidat).
          <p className="text-isi text-jendela-abu">
            Formulir data diri hanya dibaca — tidak ada keputusan di sini. Keputusan interview diambil di tab Interview / Hasil interview.
          </p>
        ) : b.berjawaban ? (
          <>
            <label className="mb-1.5 block text-isi font-semibold text-jendela-teks" htmlFor="catatan-tinjau">
              Catatan HRD{' '}
              <span className="font-normal text-jendela-abu">
                (opsional · tidak dikirim ke kandidat · alasan dipilih saat Tidak lolos)
              </span>
            </label>
            <input
              id="catatan-tinjau"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="mis. ekspektasi gaji di atas rentang, atau siap mulai bulan depan"
              maxLength={2000}
              className={`${KELAS_ISIAN_JENDELA} w-full`}
            />

            {/* Ketiganya berlatar penuh, bukan dua bergaris tepi seperti
                sebelumnya: tombol bergaris tepi hanya terbaca sebagai tombol
                kalau ada kartu putih di belakangnya. Keputusannya sendiri boleh
                diubah dan tidak mengirim apa pun, jadi tidak ada yang perlu
                diredupkan supaya tidak tertekan. Urutannya mengikuti
                `ui-reference`: yang menutup di kiri, yang melanjutkan di kanan. */}
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              <span className="min-w-[16rem] flex-1 text-meta text-jendela-abu">
                {tulisanLanjut} hanya memindahkan kandidat, tidak mengirim apa pun. Kirim dari tab
                tujuan.{tidakLolos && ' Tidak lolos membuka pilihan kabar lebih dulu.'}
              </span>
              <button
                onClick={() => tidakLolos?.(catatan.trim())}
                disabled={sibuk || !tidakLolos}
                title={
                  !tidakLolos
                    ? (sebabTanpaTidakLolos ?? 'Tidak lolos dicatat dari menu ⋯ pada baris kandidat.')
                    : undefined
                }
                className={tombolJendela('bahaya')}
              >
                Tidak lolos
              </button>
              {bolehCadangan && (
                <button
                  onClick={() => tinjau('CADANGAN')}
                  disabled={sibuk}
                  className={tombolJendela('cadangan')}
                >
                  Cadangkan
                </button>
              )}
              <button
                onClick={() => tinjau('LANJUT')}
                disabled={sibuk}
                className={tombolJendela('utama')}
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
