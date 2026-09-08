'use client';

import { useEffect, useRef, useState } from 'react';
import { Pil } from './Panel';
import { BilahTab, type ButirTab } from './Tab';
import { ProfilHasil, bacaDeskripsiKepribadian } from './ProfilHasil';
import IsiJawabanScreening from './IsiJawabanScreening';
import { PanelKirimUser } from './KirimHasilUser';
import KonfirmasiKirim from './KonfirmasiKirim';
import type { BarisJawaban } from '@/lib/screening-tampil';

/**
 * Hasil seluruh psikotes satu kandidat beserta tombol keputusannya.
 *
 * Jendela mengambang di tab **"Tes selesai"** pada Progress rekrutmen.
 * Sebelumnya tombol di tab itu **membawa HRD keluar** ke halaman sesi kandidat,
 * dan keluar dari daftar berarti kehilangan tempat: sesudah memutuskan satu
 * orang, yang berikutnya harus dicari lagi dari awal.
 *
 * **Isinya rincian penuh, bukan ringkasan** (27 Agustus 2026). Bentuk pertama
 * jendela ini cuma menampilkan beberapa angka per test lalu menautkan "Lihat
 * rincian" — dan tautan itu membawa HRD keluar lagi, persis masalah yang
 * hendak dihilangkan. Sekarang tiap test punya **tabnya sendiri** berisi kartu
 * profil yang sama persis dengan halaman hasil, grafiknya sekalian.
 *
 * **Grafiknya digambar `ProfilHasil`**, satu pemetaan yang juga dipakai halaman
 * hasil per test. Menyalin pemetaan itu ke sini berarti dua tempat yang membaca
 * satu bentuk data, dan keduanya pasti menyimpang — lalu HRD melihat angka
 * berbeda di dua layar untuk kandidat yang sama.
 *
 * **TIDAK ADA SATU PUN TAUTAN KELUAR.** Seluruh peninjauan selesai di jendela
 * ini; itulah gunanya ia dibuat.
 */

export type TesRingkas = {
  attemptId: string;
  nama: string;
  jenis: string;
  metodeScoring: string;
  summary: unknown;
  statusPengerjaan: string;
  dikirimPada: string | null;
  resultId: string | null;
  statusHasil: string;
  butir: { label: string; nilai: string }[];
  peringatan: string[];
  bolehDibandingkan: boolean;
};

export type HasilSesi = {
  sesiId: string;
  nama: string;
  email: string | null;
  posisi: string | null;
  selesaiPada: string | null;
  keputusan: string | null;
  catatanKeputusan: string | null;
  diputuskanOleh: string | null;
  diputuskanPada: string | null;
  /** Jawaban FORM kandidat yang sudah masuk. null = belum dijawab / tidak ada. */
  screeningId: string | null;
  /**
   * Jawaban UJIAN tulis yang sudah masuk — baris yang BERBEDA dari form.
   *
   * Dipisah sejak tautannya dipecah (29 Agustus 2026). Sebelumnya tab "Ujian
   * tulis" menyaring jawaban ujian dari baris form, dan sejak form tidak lagi
   * membawa ujian di dalamnya, tab itu selalu kosong — ujian yang sudah
   * dikerjakan orang terbaca seolah tidak pernah ada, tanpa satu pun error.
   */
  ujianId: string | null;
  tes: TesRingkas[];
};

const keputusanLabel: Record<string, { text: string; cls: string }> = {
  INTERVIEW: { text: 'Lanjut interview', cls: 'bg-brand-100 text-brand-700' },
  RESERVE: { text: 'Cadangan', cls: 'bg-sky-100 text-sky-700' },
  REJECTED: { text: 'Tidak lolos', cls: 'bg-slate-200 text-slate-600' },
};

const judulKecil = 'text-[11px] font-bold uppercase tracking-wider text-slate-500';

/** Kunci tab: `FORM` untuk jawaban screening, sisanya id attempt tiap test. */
const TAB_FORM = 'FORM';
/**
 * Tab ujian tulis, tepat setelah "Hasil form" dan sebelum test pertama.
 *
 * Di situ karena urutannya memang begitu: jawaban tulisan dibaca lebih dulu —
 * form, lalu ujiannya — dan angka psikotes dibaca sesudah tahu orang ini menulis
 * apa. Tabnya **selalu ada** kalau tautan screeningnya sudah dijawab, walau
 * kandidatnya tidak diuji: tab yang hilang tidak bisa membedakan "tidak diuji"
 * dari "ujiannya belum termuat", dan yang pertama itu keterangan yang justru
 * perlu dibaca sebelum memutuskan.
 */
const TAB_UJIAN = 'UJIAN';

function waktuWib(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
}

/**
 * Nama tab dipendekkan dari nama test.
 *
 * "Tes Kraepelin" jadi "Kraepelin". Dengan enam tab berjajar, kata "Tes" yang
 * berulang di tiap tab memakan lebar tanpa membedakan satu pun di antaranya.
 */
function namaTab(nama: string): string {
  return nama.replace(/^Tes\s+/i, '');
}

export default function TinjauHasilTes({
  hasil,
  tutup,
  selesai,
  bacaSaja = false,
}: {
  hasil: HasilSesi;
  tutup: () => void;
  /** Dipanggil setelah keputusan tersimpan, supaya pemanggilnya menyegarkan. */
  selesai: (kabar: string) => void;
  /**
   * Sembunyikan tombol keputusan; jendelanya jadi bahan bacaan saja
   * (29 Agustus 2026).
   *
   * Dipakai begitu "Tinjau hasil" bisa dibuka dari tahap mana pun. Keputusan
   * lanjut/cadangan/tidak-lolos adalah keputusan SETELAH TES, dan tempatnya di
   * tab Psikotes atau Tes teknis. Membiarkan tombolnya di tab Offering berarti
   * satu klik bisa **mengirim surat penolakan** kepada orang yang penawarannya
   * sedang ditunggu jawabannya, lalu memundurkannya melewati jadwal interview
   * yang sudah terkirim ke kalendernya — tanpa satu pun layar yang menanyakan
   * ulang.
   *
   * Kalau keputusannya memang harus dicabut, jalannya lewat halaman sesi, yang
   * memang menampilkan seluruh riwayatnya.
   */
  bacaSaja?: boolean;
}) {
  const [catatan, setCatatan] = useState(hasil.catatanKeputusan ?? '');
  /** Penegasan sebelum surat penolakan berangkat. Lihat `KonfirmasiKirim`. */
  const [tanyaTolak, setTanyaTolak] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  /**
   * Panelnya TERTUTUP secara bawaan. Yang dikerjakan di jendela ini hampir
   * selalu membaca hasilnya lalu memutuskan; panel yang terbuka sendiri
   * mendorong tombol keputusan ke bawah setiap kali jendelanya dibuka.
   */
  const [kirimTerbuka, setKirimTerbuka] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Tab pertama: jawaban form kalau ada, kalau tidak test pertama. Yang dibaca
  // HRD lebih dulu memang jawaban tulisannya — angka psikotes dibaca sesudah
  // tahu orang ini melamar dengan alasan apa.
  const [tab, setTab] = useState<string>(
    hasil.screeningId
      ? TAB_FORM
      : hasil.ujianId
        ? TAB_UJIAN
        : (hasil.tes[0]?.attemptId ?? TAB_FORM),
  );

  /**
   * Jawaban screening dibaca SAAT tabnya dibuka pertama kali, lalu disimpan.
   *
   * Bukan ikut dimuat bersama hasil testnya: satu jawaban memuat seluruh
   * pertanyaan beserta isian dan naskah perjanjiannya — pada form 130
   * pertanyaan itu bukan tambahan yang kecil, dan sebagian besar peninjauan
   * setelah tes tidak membukanya sama sekali.
   */
  const [jawaban, setJawaban] = useState<Record<string, BarisJawaban>>({});
  const [jawabanError, setJawabanError] = useState<string | null>(null);
  const [memuat, setMemuat] = useState<string | null>(null);

  /**
   * Tab jawaban mana yang SUDAH pernah diminta ke server.
   *
   * Disimpan di ref, bukan di state, karena ia cuma penjaga terhadap
   * permintaan ganda — bukan sesuatu yang digambar. Kalau di state, mengubahnya
   * memicu render ulang, dan render ulang memicu effect di bawah lagi.
   */
  const diminta = useRef<Set<string>>(new Set());

  /**
   * Pembacaannya dipicu EFFECT, bukan penangan klik (29 Agustus 2026).
   *
   * Sebelumnya hanya `onPilih` yang memanggilnya — padahal tab pertama sudah
   * "Hasil form" sejak jendelanya dibuka, dan tab itu **tidak pernah diklik
   * siapa pun**. Akibatnya jendelanya berhenti selamanya di "Membaca
   * jawabannya…", dan satu-satunya cara memunculkan isinya adalah pindah ke
   * tab lain lalu kembali. Tidak ada error yang muncul; yang terlihat cuma
   * jendela yang seolah lambat.
   *
   * Dengan effect, tab yang aktif SELALU dibaca — tidak peduli ia terpilih
   * karena diklik atau karena memang tab pertama. Satu jalur, bukan dua.
   *
   * Dibaca PER TAB dan disimpan menurut tabnya: satu kotak simpanan untuk dua
   * tautan berarti membuka tab Ujian setelah tab Form menampilkan isi form
   * lagi — barisnya sudah ada, jadi pembacaan keduanya dilewati, dan yang
   * terbaca jawaban orang di tempat yang salah.
   */
  useEffect(() => {
    if (tab !== TAB_FORM && tab !== TAB_UJIAN) return;
    const id = tab === TAB_UJIAN ? hasil.ujianId : hasil.screeningId;
    if (!id || diminta.current.has(tab)) return;

    diminta.current.add(tab);
    let batal = false;
    setMemuat(tab);
    setJawabanError(null);

    (async () => {
      const res = await fetch(`/api/hrd/screening/jawaban/${id}`);
      // Jendelanya bisa sudah ditutup sebelum jawabannya sampai. Menulis state
      // komponen yang sudah hilang tidak menampilkan apa pun, cuma peringatan
      // di konsol yang menutupi hal lain.
      if (batal) return;
      setMemuat(null);
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        // Penandanya dilepas supaya masih bisa dicoba lagi dengan berpindah
        // tab — kalau tetap ditandai, kegagalan sekali berarti tabnya mati
        // sampai jendelanya ditutup.
        diminta.current.delete(tab);
        setJawabanError(json.message ?? 'Gagal membaca jawabannya.');
        return;
      }
      const json = await res.json();
      setJawaban((lama) => ({ ...lama, [tab]: json.baris as BarisJawaban }));
    })();

    return () => {
      batal = true;
    };
  }, [tab, hasil.screeningId, hasil.ujianId]);

  /**
   * Yang ditekan tombolnya. Hanya "Tidak lolos" yang MENGIRIM surat, jadi hanya
   * ia yang ditahan penegasan — dua tombol lain tidak mengirim apa pun, dan
   * penegasan pada tindakan yang tidak berakibat ke luar membuat orang berhenti
   * membaca penegasan yang berakibat.
   */
  function mintaPutuskan(decision: 'INTERVIEW' | 'RESERVE' | 'REJECTED') {
    if (decision !== 'REJECTED') {
      void putuskan(decision);
      return;
    }
    // Alasannya diperiksa SEBELUM penegasan muncul: jendela yang terbuka lalu
    // ditutup lagi oleh pesan kesalahan cuma menambah satu langkah.
    if (catatan.trim() === '') {
      setError('Alasan wajib diisi untuk keputusan tidak lolos.');
      return;
    }
    setError(null);
    setTanyaTolak(true);
  }

  async function putuskan(decision: 'INTERVIEW' | 'RESERVE' | 'REJECTED') {
    // Alasan wajib untuk yang digugurkan. Dijaga juga di server
    // (`setHiringDecision`), tapi ditahan di sini supaya HRD tidak menekan
    // tombolnya lalu menerima penolakan tanpa tahu apa yang kurang.
    if (decision === 'REJECTED' && catatan.trim() === '') {
      setError('Alasan wajib diisi untuk keputusan tidak lolos.');
      return;
    }

    setSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${hasil.sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'DECIDE', decision, note: catatan.trim() || undefined }),
    });
    setSibuk(false);

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.message ?? 'Gagal menyimpan keputusan.');
      return;
    }

    selesai(
      decision === 'INTERVIEW'
        ? // Kalimatnya menyebut ke mana orangnya pindah. Tanpa itu, HRD yang
          // menekan "lanjut interview" akan mencarinya di tab yang sedang
          // dibuka dan menemukannya hilang.
          'Ditandai lanjut interview. Orangnya pindah ke tab “Penjadwalan” — jadwalnya belum dibuat.'
        : decision === 'RESERVE'
          ? 'Ditandai cadangan. Belum ada yang dikirim.'
          : 'Ditandai tidak lolos. Surat penolakan dikirim ke alamat emailnya.',
    );
  }

  const butirTab: ButirTab<string>[] = [
    // Masing-masing muncul kalau jawabannya memang MASUK. Tab yang tetap
    // digambar untuk tautan yang belum dijawab cuma mengajak orang membukanya
    // lalu menemukan tidak ada apa-apa.
    ...(hasil.screeningId ? [{ kunci: TAB_FORM, teks: 'Hasil form' }] : []),
    ...(hasil.ujianId ? [{ kunci: TAB_UJIAN, teks: 'Ujian tulis' }] : []),
    ...hasil.tes.map((t) => ({
      kunci: t.attemptId,
      teks: namaTab(t.nama),
      // Angka pada tab menandai test yang hasilnya belum bisa dibaca, supaya
      // HRD tahu ada yang perlu dibuka SEBELUM menekan tombol keputusan.
      perhatian: t.butir.length === 0 || t.peringatan.length > 0,
    })),
  ];

  const tesAktif = hasil.tes.find((t) => t.attemptId === tab) ?? null;
  const adaCfit = hasil.tes.some((t) => t.bolehDibandingkan);

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      <div className="shrink-0 border-b border-slate-100 px-4 pt-3">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className={judulKecil}>Hasil psikotes</h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-slate-900">
              {hasil.nama}
              {hasil.keputusan && keputusanLabel[hasil.keputusan] && (
                <Pil {...keputusanLabel[hasil.keputusan]} />
              )}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {[hasil.posisi, hasil.email].filter(Boolean).join(' · ') || '—'}
              {hasil.selesaiPada && ` · selesai ${waktuWib(hasil.selesaiPada)}`}
            </p>
          </div>
          <button
            onClick={tutup}
            aria-label="Tutup"
            className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-sm leading-none text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {/* Bilah filter. Komponen yang sama dengan sub-tab Dokumen & Form —
            bilah tab yang ditulis ulang tiap layar suatu hari ada satu yang
            beda sendiri. */}
        <div className="mt-2">
          <BilahTab
            label="Bagian hasil"
            butir={butirTab}
            aktif={tab}
            // Satu jalur untuk semua tab: yang membaca jawabannya effect di
            // atas, bukan penangan klik. Dua jalur berarti tab yang terpilih
            // tanpa diklik tidak pernah terbaca — persis bug yang barusan.
            onPilih={(k) => setTab(k)}
          />
        </div>
      </div>

      {/* -------------------------------------------------- ISI YANG BERGULIR */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50/50 px-4 py-3">
        {tab === TAB_FORM || tab === TAB_UJIAN ? (
          jawabanError ? (
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {jawabanError}
            </p>
          ) : jawaban[tab] ? (
            // `bagian` tetap disaring walau barisnya sudah jenis yang benar:
            // baris LAMA (sebelum tautannya dipecah) memuat form dan ujian
            // sekaligus, dan tanpa saringan keduanya tertumpuk di satu tab.
            <IsiJawabanScreening baris={jawaban[tab]} bagian={tab === TAB_UJIAN ? 'UJIAN' : 'FORM'} />
          ) : memuat === tab ? (
            <p className="py-8 text-center text-sm text-slate-500">Membaca jawabannya…</p>
          ) : (
            // Keadaan ketiga, dan sengaja dibedakan: bukan sedang dibaca, bukan
            // gagal, tapi juga tidak ada isinya. Kalau disatukan dengan yang
            // pertama, jendelanya berbunyi "Membaca jawabannya…" selamanya —
            // persis kekeliruan yang baru saja diperbaiki, dan tidak ada yang
            // bisa membedakannya dari sambungan yang lambat.
            <p className="py-8 text-center text-sm text-slate-400">
              Jawabannya belum bisa dibaca. Tutup jendelanya lalu buka lagi.
            </p>
          )
        ) : tesAktif ? (
          <div className="space-y-3">
            {tesAktif.peringatan.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-900">Perlu diperhatikan</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-amber-800">
                  {tesAktif.peringatan.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {tesAktif.summary ? (
              <>
                <ProfilHasil tes={tesAktif} />
                {bacaDeskripsiKepribadian(tesAktif.summary) && (
                  <section className="rounded-xl border border-slate-200 bg-white p-4">
                    <h3 className={judulKecil}>Deskripsi kepribadian</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                      {bacaDeskripsiKepribadian(tesAktif.summary)}
                    </p>
                  </section>
                )}
              </>
            ) : (
              // Kenapa angkanya belum ada dibedakan dari "sudah ada tapi
              // kosong" — yang pertama bisa diperbaiki dengan menghitung ulang,
              // yang kedua berarti datanya memang tidak lengkap.
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                {tesAktif.statusHasil === 'CALCULATION_FAILED'
                  ? 'Perhitungannya gagal. Buka halaman sesinya lalu tekan “Hitung ulang”.'
                  : tesAktif.statusHasil === 'PENDING_CALCULATION'
                    ? 'Hasilnya belum dihitung.'
                    : tesAktif.statusHasil === 'BELUM_ADA'
                      ? 'Test ini belum dikerjakan atau belum dikirim.'
                      : 'Belum ada angka yang bisa ditampilkan untuk test ini.'}
              </p>
            )}

            {/* Kalimat ipsatif ditempel di test yang bersangkutan, bukan satu
                kali untuk seluruh jendela: dengan tab, yang satu kali itu
                hanya terbaca di tab tempat ia kebetulan diletakkan. */}
            <p className="text-xs text-slate-400">
              {tesAktif.bolehDibandingkan
                ? 'IQ berasal dari tabel konversi, jadi angka ini BOLEH dibandingkan antar kandidat.'
                : 'Skor test ini bersifat ipsatif — bermakna sebagai perbandingan antar dimensi pada diri kandidat ini, bukan dengan kandidat lain.' +
                  (adaCfit ? ' IQ CFIT berbeda: ia boleh dibandingkan.' : '')}
            </p>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-400">
            Sesi ini tidak punya test maupun jawaban form yang bisa ditinjau.
          </p>
        )}
      </div>

      {/* ------------------------------------------------ TOMBOL KEPUTUSAN */}
      {/**
        * ── Kirim hasil ke user ────────────────────────────────────────────
        *
        * Disatukan ke jendela ini 4 September 2026 (permintaan HRD),
        * menggantikan tombol terpisah di baris tabel yang membuka jendela
        * kedua. Mengirim hasil adalah hal yang diputuskan SESUDAH membacanya;
        * tombol di baris tabel menuntut HRD memutuskan sebelum membuka apa pun.
        *
        * Berdiri di bloknya SENDIRI, di atas tombol keputusan — bukan berjajar
        * sebagai tombol keempat. Mengirim hasil bukan keputusan atas nasib
        * orangnya, dan menaruhnya berdampingan dengan "Tidak lolos" membuat
        * keduanya terbaca sebagai pilihan yang setara.
        *
        * TERSEDIA JUGA saat `bacaSaja` — berbeda dari tombol keputusan. Di tahap
        * interview ke belakang hasilnya memang sudah lama dikirim, tapi user
        * baru bisa saja ditambahkan sesudahnya, dan tautan yang sama tetap
        * dipakai. Yang dilarang di tahap itu mengubah nasib orangnya, bukan
        * mengirimkan bacaan.
        */}
      <div className="shrink-0 border-t border-slate-200 bg-white px-4 py-2">
        <button
          onClick={() => setKirimTerbuka((v) => !v)}
          aria-expanded={kirimTerbuka}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <span>Kirim hasil ke user departemen pengguna</span>
          <span className="text-xs text-slate-400">{kirimTerbuka ? 'Tutup ▲' : 'Buka ▼'}</span>
        </button>
        {/* Panelnya dibatasi tingginya dan bergulir sendiri: jendela ini sudah
            setinggi layar, dan panel yang tumbuh bebas akan mendorong tombol
            keputusan keluar layar — persis hal yang `tinggiTetap` hendak
            cegah. */}
        {kirimTerbuka && (
          <div className="mt-1 max-h-64 overflow-y-auto rounded-lg bg-slate-50/70 p-3">
            <PanelKirimUser sessionId={hasil.sesiId} />
          </div>
        )}
      </div>

      {/* Tetap terlihat di tab mana pun. Keputusannya diambil atas satu orang
          secara utuh, bukan per test — kalau tombolnya ikut berpindah tab, HRD
          harus kembali ke tab tertentu hanya untuk menekannya. */}
      {/* Keadaannya DIKATAKAN, bukan bidangnya dihilangkan diam-diam. Kalau
          tombolnya cuma hilang, yang membuka jendela ini dari tab Offering akan
          mengira jendelanya belum termuat penuh. */}
      {bacaSaja ? (
        <div className="shrink-0 border-t border-slate-200 bg-slate-50/70 px-4 py-3">
          <p className="text-xs text-slate-500">
            {hasil.keputusan && keputusanLabel[hasil.keputusan] && (
              <>
                Sudah diputuskan <strong>{keputusanLabel[hasil.keputusan].text}</strong> pada{' '}
                {waktuWib(hasil.diputuskanPada)}
                {hasil.diputuskanOleh && ` oleh ${hasil.diputuskanOleh}`}.{' '}
              </>
            )}
            Di tahap ini hasilnya <strong>hanya dibaca</strong> — keputusan setelah tes diambil di
            tab Psikotes atau Tes teknis. Kalau memang harus dicabut, buka halaman sesinya.
          </p>
          {hasil.catatanKeputusan && (
            <p className="mt-1 text-xs text-slate-600">
              Catatan waktu itu: {hasil.catatanKeputusan}
            </p>
          )}
        </div>
      ) : (
      <div className="shrink-0 border-t border-slate-200 bg-slate-50/70 px-4 py-3">
        {error && (
          <p className="mb-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {hasil.keputusan && (
          <p className="mb-2 text-xs text-slate-500">
            Sudah diputuskan {waktuWib(hasil.diputuskanPada)}
            {hasil.diputuskanOleh && ` oleh ${hasil.diputuskanOleh}`}. Menekan tombol lain akan
            menggantinya.
          </p>
        )}

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[16rem] flex-1">
            <label
              className="mb-0.5 block text-xs font-medium text-slate-700"
              htmlFor="catatan-hasil"
            >
              Catatan <span className="font-normal text-slate-500">(wajib kalau tidak lolos)</span>
            </label>
            <input
              id="catatan-hasil"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="mis. IQ di bawah kebutuhan posisi, atau ketelitian rendah untuk pekerjaan data"
              maxLength={2000}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => mintaPutuskan('REJECTED')}
              disabled={sibuk}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              Tidak lolos
            </button>
            <button
              onClick={() => putuskan('RESERVE')}
              disabled={sibuk}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
            >
              Cadangan
            </button>
            <button
              onClick={() => putuskan('INTERVIEW')}
              disabled={sibuk}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
            >
              Lolos, lanjut interview
            </button>
          </div>
        </div>

        <p className="mt-1.5 text-xs text-slate-500">
          Catatan ini <strong>tidak ikut dikirim ke kandidat</strong>. “Tidak lolos”{' '}
          <strong>mengirim surat penolakan</strong> ke alamat emailnya; dua tombol lain tidak
          mengirim apa pun.
        </p>
      </div>
      )}

      {/* Penegasan terakhir sebelum surat penolakan berangkat. Ia menyebut nama
          dan ALAMATNYA — itulah satu-satunya tempat alamat yang salah ketik
          masih bisa ketahuan sebelum suratnya tidak bisa ditarik lagi. */}
      {tanyaTolak && (
        <KonfirmasiKirim
          judul="Kirim surat penolakan?"
          jenisSurat="surat penolakan"
          penerima={[{ nama: hasil.nama, email: hasil.email }]}
          sedang={sibuk}
          labelLanjut="Ya, tandai tidak lolos & kirim"
          catatan={
            <>
              Keputusannya tercatat sebagai <strong>tidak lolos</strong>. Catatan alasan yang Anda
              tulis <strong>tidak</strong> ikut dikirim — ia hanya tersimpan untuk HRD.
            </>
          }
          onBatal={() => setTanyaTolak(false)}
          onLanjut={() => {
            setTanyaTolak(false);
            void putuskan('REJECTED');
          }}
        />
      )}
    </>
  );
}
