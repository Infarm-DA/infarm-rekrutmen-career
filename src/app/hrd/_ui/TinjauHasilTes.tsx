'use client';

import { useEffect, useRef, useState } from 'react';
import { KepalaModal } from './Modal';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { Pil } from './Panel';
import { BilahTab, type ButirTab } from './Tab';
import { ProfilHasil, bacaDeskripsiKepribadian } from './ProfilHasil';
import type { IsiTafsir } from '@/lib/tafsir';
import IsiJawabanScreening from './IsiJawabanScreening';
import { PanelKirimUser } from './KirimHasilUser';
import KonfirmasiKirim from './KonfirmasiKirim';
import type { BarisJawaban } from '@/lib/screening-tampil';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { namaUntukKandidat, punyaNamaKandidat } from '@/lib/nama-tes';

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
  /** Kode test — sumber nama samaran di label tab (21 Oktober 2026). */
  kode: string;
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
  /** "Dihitung dengan norma … versi … (tanggal)" — null kalau hasilnya belum siap. */
  versiNorma?: string | null;
  /** User yang membaca salinan berbeda (hasil ke user dibekukan saat dikirim). */
  userBeda?: string[];
  /** Versi tafsir hasil ini — kalimat Kraepelin & CFIT (1 November 2026). */
  tafsir?: IsiTafsir | null;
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
  /** Jawaban PRESCREENING (tahap Lolos CV) yang sudah masuk (20 Oktober 2026). */
  prescreeningId: string | null;
  /** Prescreening dijawab tapi SoW-nya tidak disetujui — lencana amber pada tabnya. */
  prescreeningSowDitolak: boolean;
  /**
   * Prescreening lewat WhatsApp (20 Oktober 2026, siang) — null kalau
   * prescreening terakhir orang ini bukan lewat WhatsApp. Tidak ada jawaban
   * yang dibaca; yang tampil keputusan HRD-nya.
   */
  prescreeningWa?: {
    keputusan: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS' | null;
    oleh: string | null;
    pada: string | null;
    sow: 'SETUJU' | 'TIDAK_SETUJU' | null;
    catatan: string | null;
    waDibukaPada: string;
  } | null;
  tes: TesRingkas[];
};

const keputusanLabel: Record<string, { text: string; cls: string }> = {
  INTERVIEW: { text: 'Lanjut interview', cls: 'bg-brand-100 text-brand-800' },
  RESERVE: { text: 'Cadangan', cls: 'bg-soil-100 text-soil-600' },
  REJECTED: { text: 'Tidak lolos', cls: 'bg-zinc-100 text-zinc-600' },
};

const judulKecil = 'text-label font-semibold uppercase tracking-label text-soil';

const LABEL_KEPUTUSAN_PRE: Record<'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS', string> = {
  LANJUT: 'Lanjut ke psikotes',
  CADANGAN: 'Cadangan',
  TIDAK_LOLOS: 'Tidak lolos',
};

const fmtWaktu = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));

/**
 * Tab Prescreening untuk mode WhatsApp (keputusan HRD 20 Oktober 2026, siang,
 * bagian 5): keputusan & siapa/kapan, sikap SoW, catatan HRD — dan kalimat
 * yang mengatakan terang-terangan bahwa jawabannya tidak ada di sini.
 */
function PrescreeningWa({ p }: { p: NonNullable<HasilSesi['prescreeningWa']> }) {
  return (
    <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 text-isi">
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
        Prescreening lewat WhatsApp — jawaban ada di WhatsApp, tidak tercatat di aplikasi.
      </p>
      <dl className="divide-y divide-zinc-100">
        <div className="flex justify-between gap-3 py-2">
          <dt className="text-tinta-redup">Keputusan</dt>
          <dd className="text-right font-semibold text-tinta">
            {p.keputusan ? LABEL_KEPUTUSAN_PRE[p.keputusan] : 'belum dicatat'}
            {p.pada && (
              <span className="block text-meta font-normal text-tinta-redup">
                {fmtWaktu(p.pada)} WIB{p.oleh ? ` · oleh ${p.oleh}` : ''}
              </span>
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-3 py-2">
          <dt className="text-tinta-redup">SoW (Google Docs)</dt>
          <dd className="text-right">
            {p.sow === 'SETUJU' ? (
              'Setuju'
            ) : p.sow === 'TIDAK_SETUJU' ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-label font-semibold text-amber-800">
                Tidak setuju
              </span>
            ) : (
              'Belum menjawab'
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-3 py-2">
          <dt className="text-tinta-redup">WA pertama dibuka</dt>
          <dd className="text-right text-tinta">{fmtWaktu(p.waDibukaPada)} WIB</dd>
        </div>
        <div className="py-2">
          <dt className="text-tinta-redup">Catatan HRD</dt>
          <dd className="mt-1 whitespace-pre-wrap text-tinta">{p.catatan?.trim() || '—'}</dd>
        </div>
      </dl>
    </div>
  );
}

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
/**
 * Tab Prescreening (20 Oktober 2026, keputusan HRD bagian 5) — paling depan:
 * itulah jawaban pertama yang dikirim orang ini, sebelum psikotes.
 */
const TAB_PRE = 'PRESCREENING';

function waktuWib(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
}

/**
 * Nama samaran tes untuk label tab (21 Oktober 2026, mockup
 * `Psikotes-TinjauHasil`): "Tes PAPI Kostick" + redup "Tes A". Pertanyaan
 * kandidat datang memakai samarannya. Kode yang belum didaftarkan tidak diberi
 * samaran — "Tes 4" di sini cuma menebak urutan yang dilihat kandidat.
 */
function samaranTab(kode: string, urutan: number): string | undefined {
  return punyaNamaKandidat(kode) ? namaUntukKandidat(kode, urutan) : undefined;
}

export default function TinjauHasilTes({
  hasil,
  lamaranId,
  tutup,
  selesai,
  bacaSaja = false,
  tujuanLolos,
  tidakLolos,
}: {
  hasil: HasilSesi;
  /**
   * Tab tujuan kalau "Lolos" ditekan, menurut pemetaan lowongan (21 Oktober
   * 2026) — "Tes teknis" atau "Interview". Dihitung server dengan aturan tab;
   * kosong = "interview", tulisan lama.
   */
  tujuanLolos?: string;
  /**
   * "Tidak lolos" lewat jendela kabar (Email / WhatsApp / Tidak dikabari),
   * aksi `TOLAK_HASIL_TES` — keputusan HRD bagian 5. Tanpa prop ini tombolnya
   * memakai jalur lama (`DECIDE` + surat langsung).
   */
  tidakLolos?: (catatan: string) => void;
  /** Lamaran pemilik sesi ini — untuk peringatan dua HRD (H7c). */
  lamaranId?: string;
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
    hasil.prescreeningId || hasil.prescreeningWa
      ? TAB_PRE
      : hasil.screeningId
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
    if (tab !== TAB_FORM && tab !== TAB_UJIAN && tab !== TAB_PRE) return;
    // Prescreening WhatsApp tidak punya jawaban untuk dibaca.
    if (tab === TAB_PRE && hasil.prescreeningWa) return;
    const id = tab === TAB_UJIAN ? hasil.ujianId : tab === TAB_PRE ? hasil.prescreeningId : hasil.screeningId;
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
  }, [tab, hasil.screeningId, hasil.ujianId, hasil.prescreeningId]);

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
    if (tidakLolos) {
      tidakLolos(catatan.trim());
      return;
    }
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
          `Ditandai lolos. Orangnya pindah ke tab “${tujuanLolos ?? 'Interview'}” — belum ada yang dikirim.`
        : decision === 'RESERVE'
          ? 'Ditandai cadangan. Belum ada yang dikirim.'
          : 'Ditandai tidak lolos. Surat penolakan dikirim ke alamat emailnya.',
    );
  }

  const butirTab: ButirTab<string>[] = [
    // Masing-masing muncul kalau jawabannya memang MASUK. Tab yang tetap
    // digambar untuk tautan yang belum dijawab cuma mengajak orang membukanya
    // lalu menemukan tidak ada apa-apa.
    ...(hasil.prescreeningId || hasil.prescreeningWa
      ? [
          {
            kunci: TAB_PRE,
            teks: 'Prescreening',
            lencana:
              hasil.prescreeningWa?.sow === 'TIDAK_SETUJU' || (!hasil.prescreeningWa && hasil.prescreeningSowDitolak)
                ? { teks: 'SoW tidak disetujui', nada: 'amber' as const }
                : undefined,
          },
        ]
      : []),
    ...(hasil.screeningId ? [{ kunci: TAB_FORM, teks: 'Hasil form' }] : []),
    ...(hasil.ujianId ? [{ kunci: TAB_UJIAN, teks: 'Ujian tulis' }] : []),
    ...hasil.tes.map((t, i) => ({
      kunci: t.attemptId,
      teks: t.nama,
      samping: samaranTab(t.kode, i + 1),
      // Angka pada tab menandai test yang hasilnya belum bisa dibaca, supaya
      // HRD tahu ada yang perlu dibuka SEBELUM menekan tombol keputusan.
      perhatian: t.butir.length === 0 || t.peringatan.length > 0,
    })),
  ];

  const tesAktif = hasil.tes.find((t) => t.attemptId === tab) ?? null;

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      {/* Kepala baku pop-up (mockup Oktober 2026): judulnya NAMA orangnya. */}
      <KepalaModal
        judul={hasil.nama}
        tutup={tutup}
        keterangan={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              Hasil psikotes · {[hasil.posisi, hasil.email].filter(Boolean).join(' · ') || '—'}
              {hasil.selesaiPada && ` · selesai ${waktuWib(hasil.selesaiPada)}`}
            </span>
            {hasil.keputusan && keputusanLabel[hasil.keputusan] && (
              <Pil {...keputusanLabel[hasil.keputusan]} />
            )}
          </span>
        }
      >
        {/* Bilah filter. Komponen yang sama dengan sub-tab Dokumen & Form —
            bilah tab yang ditulis ulang tiap layar suatu hari ada satu yang
            beda sendiri. Menempel di dasar kepala, garisnya menggantikan garis
            kepala. */}
        <div className="-mb-5 mt-3">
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
      </KepalaModal>
      {lamaranId && <PeringatanDuaHrd lamaranIds={[lamaranId]} jendela="TINJAU_HASIL" className="mx-6 mt-3 shrink-0" />}

      {/* -------------------------------------------------- ISI YANG BERGULIR */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-zinc-50 px-6 py-5">
        {tab === TAB_PRE && hasil.prescreeningWa ? (
          <PrescreeningWa p={hasil.prescreeningWa} />
        ) : tab === TAB_FORM || tab === TAB_UJIAN || tab === TAB_PRE ? (
          jawabanError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
              {jawabanError}
            </p>
          ) : jawaban[tab] ? (
            // `bagian` tetap disaring walau barisnya sudah jenis yang benar:
            // baris LAMA (sebelum tautannya dipecah) memuat form dan ujian
            // sekaligus, dan tanpa saringan keduanya tertumpuk di satu tab.
            <IsiJawabanScreening
              baris={jawaban[tab]}
              bagian={tab === TAB_UJIAN ? 'UJIAN' : tab === TAB_PRE ? 'SEMUA' : 'FORM'}
            />
          ) : memuat === tab ? (
            <p className="py-8 text-center text-isi text-tinta-redup">Membaca jawabannya…</p>
          ) : (
            // Keadaan ketiga, dan sengaja dibedakan: bukan sedang dibaca, bukan
            // gagal, tapi juga tidak ada isinya. Kalau disatukan dengan yang
            // pertama, jendelanya berbunyi "Membaca jawabannya…" selamanya —
            // persis kekeliruan yang baru saja diperbaiki, dan tidak ada yang
            // bisa membedakannya dari sambungan yang lambat.
            <p className="py-8 text-center text-isi text-tinta-redup">
              Jawabannya belum bisa dibaca. Tutup jendelanya lalu buka lagi.
            </p>
          )
        ) : tesAktif ? (
          <div className="space-y-3">
            {/* Di ATAS kartunya (mockup), bukan catatan kecil di bawah: di jendela
                keputusan godaan membandingkan paling besar. Tetap per test, dan
                tetap menyebut pengecualian CFIT. */}
            <p className="rounded-[10px] bg-brand-50 px-3.5 py-2.5 text-isi text-tinta">
              {tesAktif.bolehDibandingkan ? (
                <>
                  IQ berasal dari tabel konversi — <strong>angka ini BOLEH dibandingkan</strong> antar
                  kandidat.
                </>
              ) : (
                <>
                  Skor DISC, PAPI, dan Belbin hanya bermakna di dalam diri satu orang — jangan
                  dibandingkan antar kandidat. <strong>IQ CFIT pengecualian</strong>: memang dibuat
                  untuk dibandingkan.
                </>
              )}
            </p>
            {tesAktif.peringatan.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-meta font-semibold text-amber-900">Perlu diperhatikan</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-meta text-amber-800">
                  {tesAktif.peringatan.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {tesAktif.versiNorma && (
              <p className="text-meta text-tinta-redup">{tesAktif.versiNorma}</p>
            )}
            {(tesAktif.userBeda?.length ?? 0) > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
                User melihat versi lain dari hasil ini (dibekukan saat dikirim):{' '}
                {tesAktif.userBeda!.join('; ')}. Perbandingannya ada di halaman hasil tes ini.
              </p>
            )}
            {tesAktif.summary ? (
              <>
                <ProfilHasil tes={tesAktif} />
                {bacaDeskripsiKepribadian(tesAktif.summary) && (
                  <section className="rounded-xl border border-zinc-200 bg-white p-4">
                    <h3 className={judulKecil}>Deskripsi kepribadian</h3>
                    <p className="mt-1.5 text-isi leading-relaxed text-tinta">
                      {bacaDeskripsiKepribadian(tesAktif.summary)}
                    </p>
                  </section>
                )}
              </>
            ) : (
              // Kenapa angkanya belum ada dibedakan dari "sudah ada tapi
              // kosong" — yang pertama bisa diperbaiki dengan menghitung ulang,
              // yang kedua berarti datanya memang tidak lengkap.
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-800">
                {tesAktif.statusHasil === 'CALCULATION_FAILED'
                  ? 'Perhitungannya gagal. Buka halaman sesinya lalu tekan “Hitung ulang”.'
                  : tesAktif.statusHasil === 'PENDING_CALCULATION'
                    ? 'Hasilnya belum dihitung.'
                    : tesAktif.statusHasil === 'BELUM_ADA'
                      ? 'Test ini belum dikerjakan atau belum dikirim.'
                      : 'Belum ada angka yang bisa ditampilkan untuk test ini.'}
              </p>
            )}

          </div>
        ) : (
          <p className="py-8 text-center text-isi text-tinta-redup">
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
      <div className="shrink-0 border-t border-zinc-100 bg-white px-6 py-2.5">
        <button
          onClick={() => setKirimTerbuka((v) => !v)}
          aria-expanded={kirimTerbuka}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-isi font-medium text-zinc-700 transition hover:bg-zinc-50"
        >
          <span>Kirim hasil ke user departemen pengguna</span>
          <span className="text-meta text-tinta-redup">{kirimTerbuka ? 'Tutup ▲' : 'Buka ▼'}</span>
        </button>
        {/* Panelnya dibatasi tingginya dan bergulir sendiri: jendela ini sudah
            setinggi layar, dan panel yang tumbuh bebas akan mendorong tombol
            keputusan keluar layar — persis hal yang `tinggiTetap` hendak
            cegah. */}
        {kirimTerbuka && (
          <div className="mt-1 max-h-64 overflow-y-auto rounded-lg bg-zinc-50/70 p-3">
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
        <div className="shrink-0 border-t border-zinc-100 bg-zinc-50 px-6 py-4">
          <p className="text-meta text-tinta-redup">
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
            <p className="mt-1 text-meta text-zinc-600">
              Catatan waktu itu: {hasil.catatanKeputusan}
            </p>
          )}
        </div>
      ) : (
      <div className="shrink-0 border-t border-zinc-100 bg-zinc-50 px-6 py-4">
        {error && (
          <p className="mb-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {error}
          </p>
        )}

        {hasil.keputusan && (
          <p className="mb-2 text-meta text-tinta-redup">
            Sudah diputuskan {waktuWib(hasil.diputuskanPada)}
            {hasil.diputuskanOleh && ` oleh ${hasil.diputuskanOleh}`}. Menekan tombol lain akan
            menggantinya.
          </p>
        )}

        <label className="mb-1.5 block text-label font-semibold uppercase tracking-label text-soil" htmlFor="catatan-hasil">
          Alasan / catatan{' '}
          <span className="font-normal normal-case tracking-normal text-tinta-redup">(wajib untuk Tidak lolos)</span>
        </label>
        <input
          id="catatan-hasil"
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Catatan HRD — tidak sampai ke kandidat"
          maxLength={2000}
          className={`${KELAS_ISIAN} w-full`}
        />

        <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
          <p className="min-w-[18rem] flex-1 text-meta text-tinta-redup">
            “Lolos” memindahkan kandidat ke tab <strong>{tujuanLolos ?? 'Interview'}</strong>, tidak
            mengirim apa pun.{' '}
            {tidakLolos
              ? 'Tidak lolos mengirim kabar sesuai saluran yang dipilih.'
              : 'Tidak lolos mengirim surat penolakan ke alamat emailnya.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => mintaPutuskan('REJECTED')}
              disabled={sibuk}
              className={kelasTombol('bahaya', 'sedang')}
            >
              Tidak lolos
            </button>
            <button
              onClick={() => putuskan('RESERVE')}
              disabled={sibuk}
              className={kelasTombol('cadangan', 'sedang')}
            >
              Cadangan
            </button>
            <button
              onClick={() => putuskan('INTERVIEW')}
              disabled={sibuk}
              className={kelasTombol('utama', 'sedang')}
            >
              Lolos, lanjut {(tujuanLolos ?? 'Interview').toLowerCase()}
            </button>
          </div>
        </div>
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
