'use client';

import { AWALAN_CATATAN } from '@/lib/catatan-pengerjaan';
import { KELAS_ISIAN_JENDELA, tombolJendela } from './PolaJendela';
import { useEffect, useRef, useState } from 'react';
import Modal, { KepalaModal } from './Modal';
import { Lencana } from './Lencana';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { KotakPeringatan } from './KotakPeringatan';
import { Pil } from './Panel';
import { BilahTab, type ButirTab } from './Tab';
import { PanelRingkasanAi } from './PanelRingkasanAi';
import PanelPenilaian from './PanelPenilaian';
import { KALIMAT_IPSATIF, ProfilHasil, bacaDeskripsiKepribadian } from './ProfilHasil';
import type { IsiTafsir } from '@/lib/tafsir';
import IsiJawabanScreening from './IsiJawabanScreening';
import TampilanDataDiri from './TampilanDataDiri';
import { PanelKirimUser } from './KirimHasilUser';
import { JendelaKonfirmasiTidakLolos } from './JendelaKeluar';
import type { TabLamaran } from '@/lib/tahap';
import { jalurLolosTes, type BolehKeputusan } from '@/lib/tidak-lolos';
import { tesTeknisLamaMenungguKeputusan } from '@/lib/alur-gabung';
import { TanyaKaki } from './PenegasanTingkat';
import { JendelaCadangan } from './JendelaKeluar';
import type { BarisJawaban } from '@/lib/screening-tampil';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { PilihAlasanTidakLolos } from './PilihAlasanTidakLolos';
import type { KodeAlasanTidakLolos } from '@/lib/alasan-tidak-lolos';
import { namaUntukKandidat, punyaNamaKandidat } from '@/lib/nama-tes';
import { SaklarSegmen } from './SaklarSegmen';
import { BarisHitungUlang, useStatusHitungUlang } from './jawaban/bersama';
import { TampilanJawaban, type SaringAwal } from './jawaban/TampilanJawaban';
import { PESAN_GAGAL_MENYIMPAN, PESAN_KONEKSI_SIMPAN } from '@/lib/galat-klien';
import { fetchAman, fetchAtauGagal } from '@/lib/fetch-aman';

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
  /** R-05 (27 Nov 2026): hasil ini dari lamaran lama — tanggal lamaran itu. */
  dariLamaran?: string | null;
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
  /** K05: jawaban yang dilaporkan peramban kandidat tidak terkirim karena koneksi (0 = tidak ada). */
  tidakTerkirim?: number;
  /** J1: penyimpanan perangkat kandidat ditolak — jawaban tanpa cadangan. HRD saja. */
  tanpaCadangan?: boolean;
  /** T048: kalimat "Koneksi kandidat terputus …" (Kraepelin kotak), null = tidak ada. */
  terputus?: string | null;
  /** A1: "Gambar soal 3, 5 tidak termuat …" (CFIT), null = tidak ada. */
  gambarGagal?: string | null;
  /** A7: "Dikerjakan dari 2 perangkat.", null = satu perangkat / tidak tercatat. */
  perangkatGanda?: string | null;
  /** Putaran 4: "lama … · keluar halaman … · dikerjakan dari N perangkat" — HRD saja. */
  catatanPengerjaan?: string | null;
  bolehDibandingkan: boolean;
  /** "Dihitung dengan norma … versi … (tanggal)" — null kalau hasilnya belum siap. */
  versiNorma?: string | null;
  /** User yang membaca salinan berbeda (hasil ke user dibekukan saat dikirim). */
  userBeda?: string[];
  /** Versi tafsir hasil ini — kalimat Kraepelin & CFIT (1 November 2026). */
  tafsir?: IsiTafsir | null;
};

/**
 * Keputusan di tab Interview (9j Tahap 7, mockup papan 4) — kaki jendela Tinjau
 * hasil. Aturannya dihitung server per baris (`interview-aksi.ts`,
 * `pilihTidakLolos()`) dan diperiksa ulang route; tombol yang tidak berlaku
 * tetap tampil, mati, dan sebabnya DITULIS (tooltip tidak ada di layar sentuh).
 */
export type BolehAksiInterview = { boleh: true } | { boleh: false; sebab: string };
export type AksiInterviewTinjau = {
  jadwalTersimpan: boolean;
  tidakHadir: boolean;
  tandai: BolehAksiInterview;
  offering: BolehAksiInterview;
  tolak: BolehAksiInterview;
  jadwalkanUlang: () => void;
  /** Mengembalikan pesan galat, atau null kalau berhasil (pemanggil menutup & menyegarkan). */
  aturTidakHadir: (tandai: boolean) => Promise<string | null>;
  tidakLolos: () => void;
  cadangkan: () => void;
  pindahOffering: () => Promise<string | null>;
  /**
   * Formulir data diri (interview) — review lanjutan 2 Desember 2026 (#1): disebut
   * di penegasan "Pindahkan ke Offering", tidak memblokir. null = tidak ada link formulir.
   */
  formulir?: { belumDiisi: boolean; diAntreanWa: boolean } | null;
};

export type HasilSesi = {
  sesiId: string;
  nama: string;
  email: string | null;
  /** Sebutan lowongan dari `sebutanPosisi()` — atau ketikan pelamar kalau belum dipetakan. */
  posisi: string | null;
  /** `false` = `posisi` masih ketikan pelamar, ditandai "belum dipetakan". */
  posisiDipetakan?: boolean;
  /** Label versi paket dari isi yang dibekukan (9i C4) — `labelVersiPaket()`. */
  labelPaket?: string | null;
  /** Tes psikotes disusun khusus untuk kandidat ini (12 November 2026). */
  tesKhusus?: boolean;
  /** R-05: hasil psikotes lamaran lama dipakai. null = tidak. */
  rujukan?: {
    dipilihPada: string;
    dikerjakanPada: string | null;
    lamaranPada: string | null;
    posisiLama: string | null;
    bolehUlang: boolean;
  } | null;
  /** R5: link masih hidup dan ada tes yang belum selesai — kepala tidak menulis "Menunggu keputusan HRD". */
  masihMengerjakan?: boolean;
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
  /** Sesi alur gabung: tes teknis ikut link ini (9i Tahap 7). null = sesi lama / tanpa tes teknis. */
  tesTeknisGabung?: 'BELUM' | 'DIJAWAB' | null;
  /** Tab "Ringkasan untuk user" ada: fitur AI ON, atau OFF tapi sesi ini sudah punya ringkasan (baca saja). */
  tabRingkasanAi?: boolean;
  /** Catatan pengerjaan tab Tes teknis (putaran 4) — null kalau belum dijawab. */
  catatanTesTeknis?: string | null;
  /** Sesi alur gabung psikotes + tes teknis (9i). */
  alurGabung?: boolean;
  /** Jawaban PRESCREENING (tahap Lolos CV) yang sudah masuk (20 Oktober 2026). */
  prescreeningId: string | null;
  /** Prescreening dijawab tapi SoW-nya tidak disetujui — lencana amber pada tabnya. */
  prescreeningSowDitolak: boolean;
  /**
   * Prescreening lewat WhatsApp (20 Oktober 2026, siang) — null kalau
   * prescreening terakhir orang ini bukan lewat WhatsApp. Tidak ada jawaban
   * yang dibaca; yang tampil keputusan HRD-nya. Sikap SoW dan catatan baris
   * lama TIDAK dikirim lagi (keputusan 9g, 30 Oktober 2026 — disembunyikan).
   */
  prescreeningWa?: {
    keputusan: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS' | null;
    oleh: string | null;
    pada: string | null;
    /** null = WhatsApp tidak pernah dibuka lewat aplikasi (diloloskan tanpa WA). */
    waDibukaPada: string | null;
  } | null;
  tes: TesRingkas[];
};

const keputusanLabel: Record<string, { text: string; cls: string }> = {
  INTERVIEW: { text: 'Lanjut interview', cls: 'bg-brand-100 text-brand-800' },
  RESERVE: { text: 'Cadangan', cls: 'bg-amber-300 text-amber-950' },
  REJECTED: { text: 'Tidak lolos', cls: 'bg-zinc-100 text-zinc-600' },
};

/**
 * Lencana tab tes (23 Oktober 2026, M3) — menggantikan titik amber.
 *
 * Sumbernya SAMA dengan titik yang lama: peringatan engine, atau ringkasan yang
 * belum bisa dibaca. Yang berubah cuma bunyinya — titik tidak mengatakan berapa
 * yang perlu dibaca, dan warna saja bukan keterangan.
 */
function lencanaTes(t: TesRingkas): ButirTab<string>['lencana'] {
  // R5 (uji manual 20 November 2026): tes yang belum selesai bukan "perlu
  // diperiksa" — belum ada yang bisa diperiksa. Abu, dengan keadaannya.
  if (t.statusPengerjaan === 'NOT_STARTED') return { teks: 'belum dikerjakan', nada: 'abu' };
  if (t.statusPengerjaan === 'IN_PROGRESS') return { teks: 'sedang dikerjakan', nada: 'abu' };
  if (t.peringatan.length > 0) return { teks: `${t.peringatan.length} catatan`, nada: 'amber' };
  if (t.butir.length === 0) return { teks: 'perlu diperiksa', nada: 'amber' };
  return undefined;
}

// Pola tampilan 20 November 2026: tanpa label HURUF KAPITAL kecil-kecil —
// judul bagian di jendela kerja ditulis biasa, tebal.
const judulKecil = 'text-isi font-semibold text-tinta';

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
 * bagian 5): keputusan & siapa/kapan — dan kalimat yang mengatakan
 * terang-terangan bahwa jawabannya tidak ada di sini. Sikap SoW dan catatan HRD
 * dari pop-up lama disembunyikan (keputusan 9g, 30 Oktober 2026).
 */
function PrescreeningWa({ p }: { p: NonNullable<HasilSesi['prescreeningWa']> }) {
  return (
    <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 text-isi">
      <p className="text-meta text-tinta-redup">
        Jawaban prescreening ada di WhatsApp, tidak tercatat di aplikasi.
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
          <dt className="text-tinta-redup">WA pertama dibuka</dt>
          <dd className="text-right text-tinta">
            {p.waDibukaPada ? (
              `${fmtWaktu(p.waDibukaPada)} WIB`
            ) : (
              <>
                <strong>Tidak pernah</strong> lewat aplikasi
                <span className="block text-meta font-normal text-tinta-redup">diloloskan tanpa WA prescreening</span>
              </>
            )}
          </dd>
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
/** Lembar Kandidat (Oktober 2026): penilaian interview para penilai. */
const TAB_NILAI = 'PENILAIAN_INTERVIEW';
/** Putaran 5: tab "Ringkasan untuk user" (AI) — fitur ON, atau OFF dengan ringkasan yang sudah ada. */
const TAB_AI = 'RINGKASAN_AI';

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
/**
 * Tombol kecil yang membuka KARTU MELAYANG putih (23 November 2026, tampilan
 * bersih — ⓘ Rincian dan Perhitungan memakai gaya yang sama). Tanpa panah;
 * ditekan lagi, Esc, atau klik di luar menutupnya.
 */
function KartuMelayang({
  teks,
  kelasTombol,
  rata = 'kanan',
  children,
}: {
  teks: string;
  kelasTombol: string;
  rata?: 'kiri' | 'kanan';
  children: React.ReactNode;
}) {
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!buka) return;
    const luar = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setBuka(false);
      }
    };
    document.addEventListener('mousedown', luar);
    document.addEventListener('keydown', esc, true);
    return () => {
      document.removeEventListener('mousedown', luar);
      document.removeEventListener('keydown', esc, true);
    };
  }, [buka]);
  return (
    <span ref={ref} className="relative z-30 inline-flex">
      <button type="button" aria-expanded={buka} onClick={() => setBuka((b) => !b)} className={`rounded-md px-1.5 py-0.5 font-medium ${kelasTombol}`}>
        {teks}
      </button>
      {buka && (
        <span
          className={`absolute top-full mt-1.5 flex w-[26rem] max-w-[80vw] flex-col gap-2 whitespace-normal rounded-xl border border-zinc-200 bg-white p-3.5 text-left text-isi font-normal text-tinta shadow-lg ${
            rata === 'kiri' ? 'left-0' : 'right-0'
          }`}
        >
          {children}
        </span>
      )}
    </span>
  );
}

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
  pakaiNomor,
  pakaiNama,
  penilai = null,
  keNilai = false,
  keForm = false,
  segarkan,
  penolakanMenyala = true,
  keputusan,
  tahap = null,
  admin = false,
  interview = null,
  tambahTesTeknis,
  mintaPsikotesUlang,
}: {
  /**
   * R-05 "Minta psikotes ulang" (27 Nov 2026): rujukan hasil lama dilepas dan LINK BARU
   * terbit (link lama mati). Pemanggilnya menjalankan aksinya, menutup jendela ini, lalu
   * membuka jendela kirim link baru. Mengembalikan pesan galat, atau null kalau berhasil.
   */
  mintaPsikotesUlang?: () => Promise<string | null>;
  /**
   * Sesi lama di lowongan bertes teknis (24 November 2026 sore,
   * `bolehTambahTesTeknisDiPsikotes()`): tombol "Pindahkan ke Tes teknis" DIGANTI
   * "Tambahkan tes teknis ke link". Pemanggilnya menjalankan aksinya, menutup
   * jendela ini, dan membuka jendela Kirim tes teknis. Mengembalikan pesan galat,
   * atau null kalau berhasil.
   */
  tambahTesTeknis?: () => Promise<string | null>;
  /** Kandidat di tab Interview: kaki keputusan interview (9j Tahap 7) menggantikan bilah keputusan tes. */
  interview?: AksiInterviewTinjau | null;
  /**
   * Peran dari guard (diteruskan halaman). Admin melihat tautan "Hitung ulang" ke
   * halaman hasil (9i butir 11) — pengecualian sadar atas "tanpa tautan keluar";
   * dibuka di tab baru supaya antrean peninjauan tidak hilang. Route hitung ulang
   * tetap menolak non-admin (403).
   */
  admin?: boolean;
  /**
   * Jalur lama (DECIDE) saja: surat penolakan menyala? Untuk kalimat konfirmasi
   * akhir. Bawaan `true` — yang tidak menyebutnya diperlakukan "akan dikabari",
   * arah salah yang aman.
   */
  penolakanMenyala?: boolean;
  /**
   * Aturan keputusan dari baris Progress rekrutmen (9g, `keputusanHasilTes()` +
   * `pilihTidakLolos()`) — yang sedang mengerjakan dikunci, yang belum
   * menyelesaikan satu tes pun tidak bisa dipindahkan / dicadangkan. Server
   * memeriksanya ulang. Tidak disebut = seperti dulu.
   */
  keputusan?: { pindah: BolehKeputusan; cadangkan: BolehKeputusan; tolak: BolehKeputusan };
  /** Jalur lama saja: tab kandidatnya, untuk kalimat konfirmasi akhir. */
  tahap?: TabLamaran | null;
  hasil: HasilSesi;
  /** Ringkasan penilai dari baris Progress rekrutmen — tab muncul kalau ada penilai. */
  penilai?: { isi: number; total: number; berubah: number } | null;
  /** Buka langsung di tab Penilaian interview (dari tab Interview / Hasil interview). */
  keNilai?: boolean;
  /** Dibuka dari Detail kandidat: langsung di tab Formulir data diri (26 Nov 2026). */
  keForm?: boolean;
  /** Menyegarkan daftar sesudah "Tandai sudah dilihat". */
  segarkan?: () => void;
  /** "Pakai nama dari formulir" (26 Oktober 2026) — membuka Ubah data. */
  pakaiNama?: (nama: string) => void;
  /** "Pakai nomor ini" dari jawaban formulir data diri (K-K) — membuka Ubah data. */
  pakaiNomor?: (nomor: string) => void;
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
  /**
   * Alasan tidak lolos (26 Oktober 2026) — dipilih DI SINI hanya untuk jalur
   * tanpa jendela kabar (sesi tanpa lamaran → DECIDE langsung). Kalau ada
   * jendela kabar (`tidakLolos`), alasannya dipilih di sana.
   */
  const [alasanKode, setAlasanKode] = useState<string>('');
  /** Konfirmasi akhir "tidak lolos" jalur lama — yang sama dengan jendela Tidak lolos (9h). */
  const [tanyaTolak, setTanyaTolak] = useState(false);
  /** #9 (review lanjutan 2 Des 2026): penegasan "Pindahkan ke Interview", pola Offering. */
  const [tanyaPindah, setTanyaPindah] = useState(false);
  /** Putaran 6: Cadangkan = jendela isian (sama dengan menu ⋯), tanpa pop-up penegasan. */
  const [jendelaCadang, setJendelaCadang] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  /**
   * Panelnya TERTUTUP secara bawaan. Yang dikerjakan di jendela ini hampir
   * selalu membaca hasilnya lalu memutuskan; panel yang terbuka sendiri
   * mendorong tombol keputusan ke bawah setiap kali jendelanya dibuka.
   */
  const [kirimTerbuka, setKirimTerbuka] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // T088 (18 November 2026): tab pertama = TES PERTAMA. Yang dibuka HRD dari
  // "Tinjau hasil" adalah hasil tesnya; prescreening & form tetap satu ketukan.
  // Dibuka dari tab Tes teknis → jawaban tes teknis dulu. Di tab Interview tab
  // Penilaian SELALU ada (walau belum ada penilai) dan jadi tab pertama.
  const adaPenilai = (penilai?.total ?? 0) > 0 || interview !== null;
  const [tab, setTab] = useState<string>(
    keForm && hasil.screeningId
      ? TAB_FORM
      : (keNilai || interview) && adaPenilai
      ? TAB_NILAI
      : tahap === 'TES_TEKNIS' && hasil.ujianId && !hasil.tesTeknisGabung
        ? TAB_UJIAN
        : (hasil.tes[0]?.attemptId ??
          (hasil.prescreeningId || hasil.prescreeningWa
            ? TAB_PRE
            : hasil.screeningId
              ? TAB_FORM
              : hasil.ujianId && !hasil.tesTeknisGabung
                ? TAB_UJIAN
                : TAB_FORM)),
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
    let rampung = false;
    setMemuat(tab);
    setJawabanError(null);

    (async () => {
      const res = await fetchAtauGagal(`/api/hrd/screening/jawaban/${id}`);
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
        setJawabanError(json.message ?? 'Jawaban gagal dibaca. Pindah ke tab lain, lalu kembali untuk mencoba lagi.');
        return;
      }
      const json = await res.json();
      rampung = true;
      setJawaban((lama) => ({ ...lama, [tab]: json.baris as BarisJawaban }));
    })();

    // Pembacaan yang dibatalkan sebelum selesai melepas penandanya (26 Oktober
    // 2026). Tanpa itu, effect yang dijalankan dua kali di mode pengembangan
    // membatalkan bacaan pertama lalu melewati yang kedua — jendela macet di
    // "Membaca jawabannya…".
    return () => {
      batal = true;
      if (!rampung) diminta.current.delete(tab);
    };
  }, [tab, hasil.screeningId, hasil.ujianId, hasil.prescreeningId]);

  /**
   * Yang ditekan tombolnya. Hanya "Tidak lolos" yang MENGIRIM surat, jadi hanya
   * ia yang ditahan penegasan — dua tombol lain tidak mengirim apa pun, dan
   * penegasan pada tindakan yang tidak berakibat ke luar membuat orang berhenti
   * membaca penegasan yang berakibat.
   */
  /**
   * Jalan "Lolos" menurut tab kandidatnya (`jalurLolosTes()`, aturan yang sama
   * dengan kedua route). Tanpa tab (sesi tanpa lamaran) = keputusan sesi seperti dulu.
   */
  const jalurLolos = tahap ? jalurLolosTes({ tab: tahap, ujianDijawab: Boolean(hasil.ujianId) }) : null;
  /**
   * B5 (25 November 2026): tes teknis LAMA sudah dijawab, menunggu keputusan di
   * tab Tes teknis. Keputusan sesi yang tersimpan milik psikotes lama — lencana
   * "Lanjut interview" dan "Keputusan sudah tercatat" di sini terbaca seolah tes
   * teknisnya sudah diputuskan, jadi keduanya tidak ditampilkan. `ujianId` hanya
   * terisi untuk jawaban yang sudah masuk (`jawabanTerakhir()` di route hasil).
   */
  const tesTeknisLama = tesTeknisLamaMenungguKeputusan({
    tab: tahap ?? null,
    ujianStatus: hasil.ujianId ? 'SETUJU' : null,
    alurGabung: Boolean(hasil.tesTeknisGabung),
  });
  /** Tes teknis yang diloloskan selalu menuju Interview. */
  const tujuanTampil =
    jalurLolos?.boleh && jalurLolos.jalur === 'JAWABAN_UJIAN' ? 'Interview' : (tujuanLolos ?? 'Interview');

  function mintaPutuskan(decision: 'INTERVIEW' | 'RESERVE' | 'REJECTED') {
    if (decision !== 'REJECTED') {
      void putuskan(decision);
      return;
    }
    setError(null);
    // Jendela kabar: alasannya dipilih di sana, catatan ini ikut sebagai
    // catatan tambahan (26 Oktober 2026).
    if (tidakLolos) {
      tidakLolos(catatan.trim());
      return;
    }
    // Alasannya diperiksa SEBELUM penegasan muncul: jendela yang terbuka lalu
    // ditutup lagi oleh pesan kesalahan cuma menambah satu langkah.
    if (!alasanKode) {
      // Kotak alasan dilipat (tampilan bersih, 23 November 2026): dibuka sendiri di sini.
      setCatatanBuka(true);
      setError('Pilih alasan tidak lolos dulu.');
      return;
    }
    setTanyaTolak(true);
  }

  async function putuskan(decision: 'INTERVIEW' | 'RESERVE' | 'REJECTED', catatanLain?: string | null): Promise<boolean> {
    // Alasan wajib untuk yang digugurkan. Dijaga juga di server
    // (`setHiringDecision`), tapi ditahan di sini supaya HRD tidak menekan
    // tombolnya lalu menerima penolakan tanpa tahu apa yang kurang.
    if (decision === 'REJECTED' && !alasanKode) {
      setError('Alasan tidak lolos wajib dipilih.');
      return false;
    }

    // 9i butir 13: di tab Tes teknis "lolos" dicatat atas JAWABAN tes teknis —
    // keputusan sesi "lanjut interview" sudah ada sejak lolos psikotes.
    const lewatUjian = decision === 'INTERVIEW' && jalurLolos?.boleh && jalurLolos.jalur === 'JAWABAN_UJIAN';
    if (decision === 'INTERVIEW' && jalurLolos && !jalurLolos.boleh) {
      setError(jalurLolos.sebab);
      return false;
    }

    setSibuk(true);
    setError(null);
    const res = lewatUjian
      ? await fetchAman(`/api/hrd/screening/jawaban/${hasil.ujianId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hasil: 'LANJUT', catatan: catatan.trim() || null }),
        })
      : await fetchAman(`/api/hrd/sessions/${hasil.sesiId}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'DECIDE',
            decision,
            note: (catatanLain ?? catatan).trim() || undefined,
            ...(decision === 'REJECTED' ? { alasanKode } : {}),
          }),
        });
    setSibuk(false);
    if (!res) {
      setError(PESAN_KONEKSI_SIMPAN);
      return false;
    }

    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.message ?? PESAN_GAGAL_MENYIMPAN);
      return false;
    }

    selesai(
      decision === 'INTERVIEW'
        ? // Kalimatnya menyebut ke mana orangnya pindah. Tanpa itu, HRD yang
          // menekan "lanjut interview" akan mencarinya di tab yang sedang
          // dibuka dan menemukannya hilang.
          `Ditandai lolos dan pindah ke tab “${tujuanTampil}”. Belum ada yang dikirim.`
        : decision === 'RESERVE'
          ? 'Ditandai cadangan. Belum ada yang dikirim.'
          : penolakanMenyala && hasil.email
            ? 'Ditandai tidak lolos. Surat penolakan dikirim ke alamat emailnya.'
            : 'Ditandai tidak lolos. Tidak ada kabar yang dikirim.',
    );
    return true;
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
              !hasil.prescreeningWa && hasil.prescreeningSowDitolak
                ? { teks: 'SoW tidak disetujui', nada: 'amber' as const }
                : undefined,
          },
        ]
      : []),
    ...(hasil.screeningId ? [{ kunci: TAB_FORM, teks: 'Formulir data diri' }] : []),
    // Sesi lama: tab tes teknis di depan (seperti dulu). Alur gabung: di BELAKANG tab
    // psikotes — urutan pengerjaannya — dan selalu ada, juga saat belum dijawab.
    ...(hasil.ujianId && !hasil.tesTeknisGabung ? [{ kunci: TAB_UJIAN, teks: 'Tes teknis' }] : []),
    ...hasil.tes.map((t, i) => ({
      kunci: t.attemptId,
      teks: t.nama,
      // Samaran di TOOLTIP saja (23 November 2026, keputusan pemilik) — tab
      // memakai nama asli; pertanyaan kandidat bernama samaran tetap bisa dicocokkan.
      judul: samaranTab(t.kode, i + 1) ? `Di layar kandidat: ${samaranTab(t.kode, i + 1)}` : undefined,
      // Lencana menandai test yang perlu dibaca SEBELUM menekan tombol
      // keputusan — catatan engine, atau hasil yang belum bisa dibaca.
      // R-05: SETIAP tes yang dirujuk bertanda "dari lamaran …" — digabung dengan lencana
      // catatan kalau ada (satu tab hanya punya satu lencana).
      lencana: (() => {
        const l = lencanaTes(t);
        if (!t.dariLamaran) return l;
        const dari = `dari lamaran ${tglPendekTes(t.dariLamaran)}`;
        return l ? { ...l, teks: `${dari} · ${l.teks}` } : { teks: dari, nada: 'abu' as const };
      })(),
    })),
    ...(hasil.tesTeknisGabung
      ? [
          {
            kunci: TAB_UJIAN,
            teks: 'Tes teknis',
            lencana: hasil.tesTeknisGabung === 'BELUM' ? { teks: 'belum dijawab', nada: 'amber' as const } : undefined,
          },
        ]
      : []),
    ...(adaPenilai
      ? [
          {
            kunci: TAB_NILAI,
            teks: 'Penilaian interview',
            // Papan 4: "3/3" — berapa penilai yang mengisi; perubahan yang belum dilihat lebih penting.
            lencana:
              penilai && penilai.berubah > 0
                ? { teks: `${penilai.berubah} berubah`, nada: 'amber' as const }
                : penilai && penilai.total > 0
                  ? { teks: `${penilai.isi}/${penilai.total}`, nada: penilai.isi === penilai.total ? ('hijau' as const) : ('abu' as const) }
                  : undefined,
          },
        ]
      : []),
    // Putaran 5 (mockup AiTinjauRingkasan): tab TERAKHIR, hanya kalau ada psikotes.
    ...(hasil.tabRingkasanAi && hasil.tes.length > 0 ? [{ kunci: TAB_AI, teks: 'Ringkasan untuk user' }] : []),
  ];

  const tesAktif = hasil.tes.find((t) => t.attemptId === tab) ?? null;

  /**
   * Saklar Ringkasan | Jawaban (M4, 23 Oktober 2026) di bilah bawah tab tes.
   * Bawaannya Ringkasan, dan kembali ke sana setiap kali tab tes berganti.
   * Status hitung ulang dibaca saat tab dibuka; isi soalnya baru dimuat saat
   * "Jawaban" ditekan.
   */
  const [tampilan, setTampilan] = useState<'RINGKASAN' | 'JAWABAN'>('RINGKASAN');
  /** Tampilan bersih (23 November 2026): kotak catatan dilipat. */
  const [catatanBuka, setCatatanBuka] = useState(false);
  const [saringAwal, setSaringAwal] = useState<SaringAwal | undefined>(undefined);
  useEffect(() => {
    setTampilan('RINGKASAN');
    setSaringAwal(undefined);
  }, [tab]);
  const statusHitungUlang = useStatusHitungUlang(tesAktif?.resultId ?? null);
  const bukaJawaban = (s?: SaringAwal) => {
    setSaringAwal(s);
    setTampilan('JAWABAN');
  };
  const kurangHurufCfit =
    tesAktif?.metodeScoring === 'CFIT_IQ' ? Number((tesAktif.summary as { jawabanKurangLengkap?: unknown } | null)?.jawabanKurangLengkap ?? 0) : 0;

  return (
    <>
      {/* ---------------------------------------------------------- KEPALA */}
      {/* Kepala baku pop-up (mockup Oktober 2026): judulnya NAMA orangnya. */}
      {/* Kepala mockup `Hasil-*` (23 Oktober 2026, M3): label kecil, NAMA
          sebagai judul, baris berlabel, lalu keadaan keputusannya. Kepala ini di
          luar bidang yang bergulir, jadi tetap terlihat saat isi digulir.
          TIDAK ada tautan ke halaman sesi — jendela ini tidak punya tautan
          keluar (keputusan HRD 23 Oktober 2026). */}
      {/* Pola tampilan 20 November 2026 (pola 2): judul pendek = jenis
          jendelanya, nama · lowongan di baris kecil di bawahnya. Label kapital
          kecil di atas judul dibuang. */}
      {/* Kepala BERSIH (23 November 2026, keputusan pemilik — mockup papan 6):
          jenis jendela kecil di atas, NAMA sebagai judul, lalu satu baris
          lowongan · selesai · keputusan. Email & paket tes dilipat di ⓘ Rincian;
          lencana yang menuntut perhatian (belum dipetakan, tes disusun khusus)
          tetap terlihat di baris itu. */}
      <KepalaModal
        judulKecil={
          interview || tab === TAB_FORM ? 'Hasil kandidat' : tesTeknisLama ? 'Hasil tes teknis & psikotes' : 'Hasil psikotes'
        }
        judul={hasil.nama}
        tutup={tutup}
        // Skala huruf S-05 (27 Nov 2026): nama Montserrat 22/700, jenis jendela jadi penanda kecil.
        skala="nama"
        aksi={
          <button
            type="button"
            onClick={() => setKirimTerbuka(true)}
            className={tombolJendela('sekunder')}
          >
            Kirim hasil ke user
          </button>
        }
        keterangan={
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-isi text-zinc-700">
              <span>
                {hasil.posisi ?? 'lowongan belum tercatat'}
                {hasil.selesaiPada && <span className="text-tinta-redup"> · selesai {waktuWib(hasil.selesaiPada)}</span>}
              </span>
              {hasil.posisi && hasil.posisiDipetakan === false && <Lencana nada="amber">belum dipetakan</Lencana>}
              {hasil.tesKhusus && (
                <Lencana nada="amber" title="Berbeda dari paket lowongannya. Diubah lewat Ubah tes.">
                  Tes disusun khusus
                </Lencana>
              )}
              {hasil.keputusan && keputusanLabel[hasil.keputusan] && !tesTeknisLama ? (
                <span className="flex items-center gap-1.5 whitespace-nowrap text-meta text-tinta-redup">
                  <span title={bacaSaja ? 'Sudah diputuskan. Di tahap ini hanya bisa dibaca.' : 'Diputuskan'}>
                    <Pil {...keputusanLabel[hasil.keputusan]} />
                  </span>
                  <span>
                    {waktuWib(hasil.diputuskanPada)}
                    {hasil.diputuskanOleh && ` · ${hasil.diputuskanOleh}`}
                  </span>
                </span>
              ) : (
                <Lencana nada="netral">{hasil.masihMengerjakan ? 'Masih mengerjakan tes' : 'Menunggu keputusan HRD'}</Lencana>
              )}
              {(hasil.email || hasil.labelPaket) && (
                <KartuMelayang teks="ⓘ Rincian" kelasTombol="text-brand-700 hover:bg-brand-100" rata="kiri">
                  {hasil.email && (
                    <span className="break-all">
                      <span className="block text-meta text-tinta-redup">Email</span>
                      {hasil.email}
                    </span>
                  )}
                  {hasil.labelPaket && (
                    <span>
                      <span className="block text-meta text-tinta-redup">Paket tes (tidak berubah walau paket lowongannya diubah)</span>
                      {hasil.labelPaket}
                    </span>
                  )}
                  {hasil.selesaiPada && (
                    <span>
                      <span className="block text-meta text-tinta-redup">Selesai</span>
                      {waktuWib(hasil.selesaiPada)} WIB
                    </span>
                  )}
                </KartuMelayang>
              )}
            </div>
            {/* Baris "Catatan keputusan: …" DIBUANG dari kepala (27 Nov 2026, permintaan pemilik). */}
          </div>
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
      {/* Bilah di bawah tab tes — SATU baris (M3c, 23 Oktober 2026): saklar
          Ringkasan | Jawaban di kiri; versi norma + "Dihitung ulang: cocok"
          di kanan (kalimat lengkapnya di tooltip). Di layar sempit turun jadi
          dua baris. Kalimat ipsatif pindah ke bawah judul kartu PAPI/Belbin
          dan di atas grafik DISC (`KALIMAT_IPSATIF`) — TETAP ada di jendela
          keputusan dan tetap menyebut pengecualian CFIT. */}
      {tesAktif && (tesAktif.resultId || tesAktif.versiNorma) && (
        <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-jendela-garis-bagian bg-jendela-latar px-7 py-2 text-meta text-jendela-abu">
          <div>
            {tesAktif.resultId && (
              <SaklarSegmen
                label="Tampilan hasil tes"
                nilai={tampilan}
                onPilih={(k) => (k === 'JAWABAN' ? bukaJawaban() : setTampilan('RINGKASAN'))}
                pilihan={[
                  { kunci: 'RINGKASAN', teks: 'Ringkasan' },
                  { kunci: 'JAWABAN', teks: 'Jawaban' },
                ]}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
            {tampilan === 'JAWABAN' && <span>Hanya untuk HRD. Jawaban mentah tidak ikut terkirim ke user.</span>}
            {/* Satu tombol "Perhitungan" berkartu melayang (23 November 2026, tanpa
                panah). Tulisannya keadaan hitung ulang: TIDAK COCOK merah dan
                bertulisan di tombolnya sendiri — tidak pernah tersembunyi. */}
            {(() => {
              const s =
                tesAktif.resultId && statusHitungUlang.keadaan !== 'memuat' && statusHitungUlang.keadaan !== 'galat'
                  ? statusHitungUlang.data.hitungUlang.status
                  : null;
              const [teks, kelas] =
                tesAktif.resultId && statusHitungUlang.keadaan === 'memuat'
                  ? ['Menghitung ulang…', 'border-zinc-200 text-tinta-redup']
                  : s === 'TIDAK_COCOK'
                    ? ['⚠ Hitung ulang: TIDAK COCOK', 'border-rose-300 bg-rose-50 font-semibold text-rose-700']
                    : s === 'COCOK'
                      ? ['✓ Perhitungan cocok', 'border-brand-200 bg-white font-semibold text-brand-800']
                      : ['Perhitungan', 'border-zinc-200 bg-white text-zinc-700'];
              return (
                <KartuMelayang teks={teks} kelasTombol={`rounded-full border px-3 py-1 text-meta ${kelas}`}>
                  {tesAktif.versiNorma && <span>{tesAktif.versiNorma}</span>}
                  {tesAktif.resultId && (
                    <BarisHitungUlang
                      status={statusHitungUlang}
                      satuan={tesAktif.metodeScoring === 'KRAEPELIN_GRID_ACCURACY' ? 'soal tersimpan' : 'jawaban'}
                    />
                  )}
                  {admin && tesAktif.resultId && !tesAktif.dariLamaran && (
                    <a
                      href={`/hrd/results/${tesAktif.resultId}`}
                      target="_blank"
                      rel="noreferrer noopener"
                      title="Khusus admin. Pilih versi norma dan tulis alasannya di halaman hasil."
                      className="self-end font-medium text-brand-700 hover:text-brand-750"
                    >
                      Hitung ulang ↗
                    </a>
                  )}
                </KartuMelayang>
              );
            })()}
          </div>
        </div>
      )}
      {lamaranId && <PeringatanDuaHrd lamaranIds={[lamaranId]} jendela="TINJAU_HASIL" className="mx-6 mt-3 shrink-0" />}

      {/* -------------------------------------------------- ISI YANG BERGULIR */}
      {/* Formulir data diri: kartu putih per bagian di atas latar abu #fafafa (S-06); tab hasil tes tetap kartu di atas latar. */}
      {tab === TAB_AI ? <PanelRingkasanAi sesiId={hasil.sesiId} /> : (
      <div
        className={`min-h-0 flex-1 overflow-y-auto px-7 pb-5 ${tab === TAB_FORM && jawaban[tab]?.jenis === 'FORM' ? 'bg-zinc-50 pt-0' : 'bg-jendela-latar pt-3'}`}
      >
        {tab === TAB_NILAI ? (
          <PanelPenilaian sesiId={hasil.sesiId} onDilihat={segarkan} />
        ) : tab === TAB_UJIAN && hasil.tesTeknisGabung === 'BELUM' ? (
          <p className="rounded-xl border border-zinc-200 bg-white p-4 text-isi text-tinta-redup">
            Tes teknis belum dikerjakan kandidat. Tes ini terbuka setelah semua psikotes selesai, lewat link
            yang sama. Keputusan baru bisa diambil setelah tes teknisnya dijawab, kecuali link kedaluwarsa.
          </p>
        ) : tab === TAB_PRE && hasil.prescreeningWa ? (
          <PrescreeningWa p={hasil.prescreeningWa} />
        ) : tab === TAB_FORM || tab === TAB_UJIAN || tab === TAB_PRE ? (
          jawabanError ? (
            <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
              {jawabanError}
            </p>
          ) : jawaban[tab] ? (
            <>
            {tab === TAB_UJIAN && hasil.catatanTesTeknis && <BarisCatatanPengerjaan teks={hasil.catatanTesTeknis} />}
            {/* `bagian` tetap disaring walau barisnya sudah jenis yang benar:
                baris LAMA (sebelum tautannya dipecah) memuat form dan ujian
                sekaligus, dan tanpa saringan keduanya tertumpuk di satu tab. */}
            {tab === TAB_FORM && jawaban[tab].jenis === 'FORM' ? (
              // Formulir data diri (mockup M-01): semua bagian terbuka, chip
              // bagian + cari, "Ya" di Latar belakang ditandai.
              <TampilanDataDiri baris={jawaban[tab]} pakaiNomor={pakaiNomor} pakaiNama={pakaiNama} />
            ) : (
              <IsiJawabanScreening
                baris={jawaban[tab]}
                bagian={tab === TAB_UJIAN ? 'UJIAN' : tab === TAB_PRE ? 'SEMUA' : 'FORM'}
                pakaiNomor={pakaiNomor}
                pakaiNama={pakaiNama}
              />
            )}
            </>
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
        ) : tesAktif && tampilan === 'JAWABAN' && tesAktif.resultId ? (
          <TampilanJawaban
            key={`${tesAktif.resultId}-${JSON.stringify(saringAwal ?? {})}`}
            resultId={tesAktif.resultId}
            saringAwal={saringAwal}
            summary={tesAktif.summary}
            versiNorma={tesAktif.versiNorma}
          />
        ) : tesAktif ? (
          <div className="space-y-3">
            {/* Catatan pengerjaan (putaran 4, mockup TinjauCatatan): SATU baris abu di atas isi
                tab — "dikerjakan dari N perangkat" yang dulu kotak sendiri ikut di baris ini. */}
            {tesAktif.catatanPengerjaan && <BarisCatatanPengerjaan teks={tesAktif.catatanPengerjaan} />}
            {hasil.rujukan && tesAktif.dariLamaran && (
              <KotakHasilLama rujukan={hasil.rujukan} posisiKini={hasil.posisi} minta={bacaSaja ? undefined : mintaPsikotesUlang} galat={setError} />
            )}
            {/* K05 (17 November 2026): laporan peramban kandidat — HRD saja, tidak ke /u. */}
            {/* T048: catatan koneksi terputus — skor tidak diubah, HRD saja. */}
            {/* Kuning + kalimat utama tebal (23 November 2026, pemilik): kotak abu terbaca seperti
                keterangan biasa dan terlewat. Kalimat "Skor tidak diubah." tetap biasa — itu
                penjelasan, bukan temuan. */}
            {tesAktif.terputus && (
              <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
                <span className="font-semibold">{tesAktif.terputus.replace(/\s*Skor tidak diubah\.$/, '')}</span>
                {/Skor tidak diubah\.$/.test(tesAktif.terputus) ? ' Skor tidak diubah.' : null}
              </p>
            )}
            {tesAktif.gambarGagal && (
              <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">{tesAktif.gambarGagal}</p>
            )}
            {/* Hasil lama yang dirujuk tidak punya catatan pengerjaan — kalimat perangkatnya tetap. */}
            {!tesAktif.catatanPengerjaan && tesAktif.perangkatGanda && (
              <p className="m-0 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-meta text-zinc-700">{tesAktif.perangkatGanda}</p>
            )}
            {(tesAktif.tidakTerkirim ?? 0) > 0 && (
              <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
                {tesAktif.tidakTerkirim} jawaban tidak terkirim karena koneksi.
              </p>
            )}
            {tesAktif.tanpaCadangan && (
              <p className="m-0 rounded-xl border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
                Perangkat kandidat tidak bisa menyimpan cadangan jawaban.
              </p>
            )}
            {tesAktif.peringatan.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-meta font-semibold text-amber-900">Perlu diperhatikan</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-meta text-amber-800">
                  {tesAktif.peringatan.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
                {/* "Lihat N soal ini" (mockup Hasil-CFIT, M4): membuka Jawaban
                    tersaring ke soal berkunci ganda yang hurufnya kurang. N dari
                    summary engine — angka yang sama dengan peringatannya. */}
                {kurangHurufCfit > 0 && tesAktif.resultId && (
                  <button type="button" onClick={() => bukaJawaban({ cfit: 'KURANG' })} className={`${kelasTombol('sekunder')} mt-2`}>
                    Lihat {kurangHurufCfit} soal ini
                  </button>
                )}
              </div>
            )}

            {(tesAktif.userBeda?.length ?? 0) > 0 && (
              <p className="text-meta text-tinta-redup">
                User melihat versi lain hasil ini, sesuai saat dikirim: {tesAktif.userBeda!.join(' · ')}.
                Bandingkan di halaman hasil tes.
              </p>
            )}
            {tesAktif.summary ? (
              <>
                <ProfilHasil
                  tes={tesAktif}
                  onPilihFaktorPapi={tesAktif.resultId ? (kode) => bukaJawaban({ papiFaktor: kode }) : undefined}
                  peringatanTampil={tesAktif.peringatan.some((w) => w.includes('PINDAH'))}
                  tanpaKakiNorma
                />
                {/* Kalimat ipsatif TETAP di jendela keputusan (aturan M3), sejak
                    23 November 2026 sebagai catatan kecil di bawah kartu, bukan di
                    atasnya — tetap menyebut pengecualian IQ CFIT. */}
                {!tesAktif.bolehDibandingkan && ['PAPI_KOSTICK', 'BELBIN', 'DISC'].includes(tesAktif.jenis) && (
                  <p className="m-0 text-meta text-tinta-redup">{KALIMAT_IPSATIF}</p>
                )}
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
              // Hanya "gagal" yang menuntut tindakan, jadi hanya ia yang berkotak
              // (audit copy batch 2). Tiga keadaan lain teks abu biasa.
              tesAktif.statusHasil === 'CALCULATION_FAILED' ? (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-800">
                  Perhitungannya gagal. Minta admin membuka hasil tes ini dari halaman sesi, lalu menekan “Hitung skor”.
                </p>
              ) : (
                <p className="text-isi text-tinta-redup">
                  {tesAktif.statusPengerjaan === 'IN_PROGRESS'
                    ? 'Kandidat sedang mengerjakan tes ini.'
                    : tesAktif.statusHasil === 'PENDING_CALCULATION'
                    ? 'Hasilnya belum dihitung.'
                    : tesAktif.statusHasil === 'BELUM_ADA'
                      ? 'Tes ini belum dikerjakan atau belum dikirim.'
                      : 'Belum ada angka untuk tes ini.'}
                </p>
              )
            )}

          </div>
        ) : (
          <p className="py-8 text-center text-isi text-tinta-redup">
            Belum ada tes atau jawaban formulir untuk ditinjau.
          </p>
        )}
      </div>
      )}

      {/* ------------------------------------------------ TOMBOL KEPUTUSAN */}
      {/**
        * ── Kirim hasil ke user ────────────────────────────────────────────
        *
        * Sejak M3 (23 Oktober 2026) tombolnya di KEPALA jendela dan panelnya
        * terbuka sebagai pop-up di atas jendela ini — fungsinya sama persis
        * (`PanelKirimUser`). Tetap di dalam jendela ini, bukan halaman lain:
        * mengirim hasil diputuskan sesudah membacanya.
        *
        * TERSEDIA JUGA saat `bacaSaja` — berbeda dari tombol keputusan. User
        * baru bisa saja ditambahkan sesudah interview, dan tautan yang sama
        * tetap dipakai. Yang dilarang di tahap itu mengubah nasib orangnya,
        * bukan mengirimkan bacaan.
        */}
      {kirimTerbuka && (
        // Jendela kerja 900px (pola 1); kepala & kaki digambar panelnya sendiri
        // supaya tombol kirim duduk di kaki bersama sebab matinya.
        <Modal tutup={() => setKirimTerbuka(false)} lebar="kerja" tinggiTetap label="Kirim hasil ke user">
          <PanelKirimUser sessionId={hasil.sesiId} namaKandidat={hasil.nama} tutup={() => setKirimTerbuka(false)} />
        </Modal>
      )}

      {/* Bilah keputusan hanya di tempat keputusan memang bisa diambil (tab
          Psikotes & Tes teknis). Di tempat baca-saja keadaannya sudah DIKATAKAN
          di kepala jendela ("Diputuskan … · hanya dibaca di tahap ini"). */}
      {!bacaSaja && (
      <div className="shrink-0 border-t border-jendela-garis-kepala bg-white px-7 py-3.5">
        {error && (
          <p className="mb-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
            {error}
          </p>
        )}

        {hasil.keputusan && !tesTeknisLama && (
          <p className="mb-2 text-meta text-jendela-abu">
            Keputusan sudah tercatat. Menekan tombol lain akan menggantinya.
          </p>
        )}

        {/* Catatan & alasan BERJAJAR (27 Oktober 2026, permintaan HRD): satu
            baris isian lebih sedikit = area hasil tes di atasnya lebih tinggi.
            Label & jarak kotaknya sama dengan PilihAlasanTidakLolos supaya
            kedua kotak sejajar; di layar sempit keduanya kembali bertumpuk. */}
        {/* Tampilan bersih (23 November 2026): kotak catatan (dan alasan, di
            jalur tanpa jendela Tidak lolos) DILIPAT jadi "+ Tambah catatan"
            selama kosong. Menekan Tidak lolos tanpa alasan membukanya sendiri. */}
        {(catatanBuka || catatan || alasanKode) && (
        <div className={`mb-2.5 grid gap-x-4 gap-y-2.5 ${tidakLolos ? '' : 'md:grid-cols-2'}`}>
          <div>
            <label className="block text-meta text-jendela-abu" htmlFor="catatan-hasil">
              Catatan{' '}
              <span className="text-jendela-abu">
                (opsional · {tidakLolos ? 'alasan Tidak lolos dipilih di langkah berikutnya' : 'tidak sampai ke kandidat'})
              </span>
            </label>
            <input
              id="catatan-hasil"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan HRD, tidak dikirim ke kandidat"
              maxLength={2000}
              className={`${KELAS_ISIAN_JENDELA} mt-1 w-full`}
            />
          </div>
          {!tidakLolos && <PilihAlasanTidakLolos id="alasan-hasil" nilai={alasanKode} ubah={setAlasanKode} />}
        </div>
        )}

        {tanyaPindah ? (
          // Tingkat 1 di KAKI (putaran 6, mockup PenegasanContoh): tanpa pop-up kedua.
          <div className="flex flex-wrap items-center gap-2.5">
            <TanyaKaki
              pertanyaan={`Pindahkan ${hasil.nama} ke ${tujuanTampil}?`}
              keterangan={hasil.tesTeknisGabung ? 'Psikotes & tes teknis selesai; tahap tidak bisa dikembalikan.' : 'Psikotes selesai; tahap tidak bisa dikembalikan.'}
              labelYa="Ya, pindahkan"
              sedang={sibuk}
              onBatal={() => setTanyaPindah(false)}
              onYa={async () => {
                if (await putuskan('INTERVIEW')) setTanyaPindah(false);
              }}
            />
          </div>
        ) : (
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Kalimat penjelas pindah ke tooltip tombolnya; yang tersisa cuma ajakan menulis catatan. */}
          <div className="min-w-[10rem] flex-1">
            {!(catatanBuka || catatan || alasanKode) && (
              <button
                type="button"
                onClick={() => setCatatanBuka(true)}
                className="text-isi font-medium text-brand-700 hover:text-brand-750"
              >
                {tidakLolos ? '+ Tambah catatan' : '+ Catatan / alasan tidak lolos'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => mintaPutuskan('REJECTED')}
              disabled={sibuk || (keputusan !== undefined && !keputusan.tolak.boleh)}
              title={
                tidakLolos
                  ? 'Membuka jendela Tidak lolos: alasan dan cara mengabari kandidat.'
                  : 'Mengirim surat penolakan ke alamat emailnya (ada penegasan dulu). Alasan wajib dipilih.'
              }
              className={tombolJendela('bahaya')}
            >
              Tidak lolos
            </button>
            <button
              onClick={() => setJendelaCadang(true)}
              disabled={sibuk || (keputusan !== undefined && !keputusan.cadangkan.boleh)}
              className={tombolJendela('cadangan')}
            >
              Cadangkan
            </button>
            {tambahTesTeknis ? (
              <button
                onClick={() => {
                  setError(null);
                  setSibuk(true);
                  void tambahTesTeknis().then((galat) => {
                    setSibuk(false);
                    if (galat) setError(galat);
                  });
                }}
                disabled={sibuk}
                title="Tes teknis ditambahkan ke link tes yang sama. Kandidat tetap di tab ini, lalu jendela Kirim tes teknis terbuka."
                className={tombolJendela('utama')}
              >
                Tambahkan tes teknis ke link
              </button>
            ) : (
              <button
                onClick={() => {
                  setError(null);
                  setTanyaPindah(true);
                }}
                disabled={sibuk || (jalurLolos !== null && !jalurLolos.boleh) || (keputusan !== undefined && !keputusan.pindah.boleh)}
                title={
                  jalurLolos && !jalurLolos.boleh
                    ? jalurLolos.sebab
                    : `Hanya memindahkan kandidat ke tab ${tujuanTampil}, tidak mengirim apa pun.`
                }
                className={tombolJendela('utama')}
              >
                Pindahkan ke {tujuanTampil}
              </button>
            )}
          </div>
        </div>
        )}
        {/* Sebab "Lolos" mati ditulis, bukan cuma tooltip — tooltip tidak ada di layar sentuh. */}
        {(() => {
          // Satu kalimat sebab untuk tombol yang mati (9g): sedang mengerjakan,
          // belum ada tes selesai, atau jawaban tes teknis belum masuk. Kalau tombol
          // Tambahkan tes teknis yang tampil, sebab "Pindahkan" tidak relevan.
          const sebab =
            (jalurLolos && !jalurLolos.boleh ? jalurLolos.sebab : null) ??
            (keputusan && !keputusan.pindah.boleh && !tambahTesTeknis ? keputusan.pindah.sebab : null) ??
            (keputusan && !keputusan.tolak.boleh ? keputusan.tolak.sebab : null);
          return sebab ? <p className="mt-2 text-meta text-jendela-amber-teks">{sebab}</p> : null;
        })()}
      </div>
      )}

      {interview && <KakiInterview aksi={interview} nama={hasil.nama} />}

      {/* Penegasan "Pindahkan ke …" — DIKEMBALIKAN 2 Desember 2026 (review lanjutan #9,
          permintaan pemilik; membalik T086 18 November 2026). Pola sama dengan Offering. */}
      {jendelaCadang && (
        <JendelaCadangan
          kandidat={{ id: hasil.sesiId, nama: hasil.nama }}
          tahap={tahap ?? 'PSIKOTES'}
          tutup={() => setJendelaCadang(false)}
          selesai={() => setJendelaCadang(false)}
          banyak={{
            daftar: [{ id: hasil.sesiId, nama: hasil.nama }],
            jalankan: (alasan) => {
              setJendelaCadang(false);
              void putuskan('RESERVE', alasan ?? catatan);
            },
          }}
        />
      )}

      {tanyaTolak && (
        <JendelaKonfirmasiTidakLolos
          kandidat={{ id: hasil.sesiId, nama: hasil.nama, email: hasil.email }}
          alasanKode={alasanKode}
          tahap={tahap}
          penolakanMenyala={penolakanMenyala}
          catatanTambahan={catatan.trim()}
          sibuk={sibuk}
          error={error}
          onBatal={() => setTanyaTolak(false)}
          onLanjut={async () => {
            if (await putuskan('REJECTED')) setTanyaTolak(false);
          }}
        />
      )}
    </>
  );
}

/**
 * Kaki keputusan tab Interview (9j Tahap 7, mockup papan 4): kiri Jadwalkan
 * ulang · Tandai tidak hadir / Hapus tanda; kanan Tidak lolos… · Cadangkan ·
 * Pindahkan ke Offering. Aturan 9j: Offering & tanda tidak hadir hanya sesudah
 * jadwal dimulai; yang bertanda tidak hadir tidak bisa ke Offering; penilaian
 * terkunci begitu diputuskan (dihitung server dari tab kandidat).
 */
function KakiInterview({ aksi, nama }: { aksi: AksiInterviewTinjau; nama: string }) {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [tanyaOffering, setTanyaOffering] = useState(false);

  // Tanda tidak hadir berganti SEKETIKA di tempat (6 November 2026): baris dari server
  // baru menyusul sesudah halaman disegarkan, dan bisa keluar dari chip yang sedang
  // dibuka. Nilai lokal dipakai sampai server menyamainya.
  const [tandaLokal, setTandaLokal] = useState<boolean | null>(null);
  const [tanyaTidakHadir, setTanyaTidakHadir] = useState(false);
  const tidakHadir = tandaLokal ?? aksi.tidakHadir;
  useEffect(() => {
    if (tandaLokal === aksi.tidakHadir) setTandaLokal(null);
  }, [tandaLokal, aksi.tidakHadir]);
  const offering: BolehAksiInterview = tidakHadir
    ? { boleh: false, sebab: 'Kandidat bertanda tidak hadir. Hapus tandanya dulu.' }
    : aksi.offering;

  // Sebab tombol yang mati, dikelompokkan supaya kalimat yang sama tidak ditulis dua kali.
  const mati: [string, BolehAksiInterview][] = [
    ...(tidakHadir ? [] : [['Tandai tidak hadir', aksi.tandai] as [string, BolehAksiInterview]]),
    ['Tidak lolos', aksi.tolak],
    ['Pindahkan ke Offering', offering],
  ];
  const sebab = new Map<string, string[]>();
  for (const [label, b] of mati) {
    if (!b.boleh) sebab.set(b.sebab, [...(sebab.get(b.sebab) ?? []), label]);
  }

  async function jalan(f: () => Promise<string | null>) {
    setSibuk(true);
    setGalat(null);
    const g = await f();
    setSibuk(false);
    if (g) setGalat(g);
    return g;
  }
  async function aturTanda(tandai: boolean, sudahDitegaskan = false) {
    // K4 (20 November 2026): menandai TIDAK HADIR ditegaskan dulu — dulu satu
    // klik langsung tercatat. Menghapus tanda tidak perlu ditanyakan. Putaran 5:
    // penegasannya `Penegasan` bergaya jendela, bukan window.confirm bawaan.
    if (tandai && !sudahDitegaskan) {
      setTanyaTidakHadir(true);
      return;
    }
    const g = await jalan(() => aksi.aturTidakHadir(tandai));
    if (!g) setTandaLokal(tandai);
    setTanyaTidakHadir(false);
  }

  return (
    <div className="shrink-0 border-t border-jendela-garis-kepala bg-white px-7 py-3.5">
      {galat && <p className="mb-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{galat}</p>}
      {sebab.size > 0 && (
        <ul className="mb-2.5 space-y-0.5 text-meta text-jendela-amber-teks">
          {[...sebab.entries()].map(([s, label]) => (
            <li key={s}>
              <strong>{label.join(' & ')}:</strong> {s}
            </li>
          ))}
        </ul>
      )}
      {tanyaTidakHadir || tanyaOffering ? (
        // Tingkat 1 di KAKI (putaran 6): Tandai tidak hadir / Pindahkan ke Offering tanpa pop-up.
        <div className="flex flex-wrap items-center gap-2.5">
          {tanyaTidakHadir ? (
            <TanyaKaki
              pertanyaan={`Tandai ${nama} tidak hadir?`}
              keterangan="Tanda ini bisa dihapus lagi. Tidak ada pesan yang dikirim."
              labelYa="Ya, tandai"
              varian="bahaya"
              sedang={sibuk}
              onBatal={() => setTanyaTidakHadir(false)}
              onYa={() => void aturTanda(true, true)}
            />
          ) : (
            <TanyaKaki
              pertanyaan={`Pindahkan ${nama} ke Offering?`}
              keterangan={`Dicatat lolos interview; penilaian yang belum masuk tidak ditunggu.${aksi.formulir?.belumDiisi ? ' Formulir data diri belum diisi kandidat.' : ''}`}
              labelYa="Ya, pindahkan"
              sedang={sibuk}
              onBatal={() => setTanyaOffering(false)}
              onYa={async () => {
                if (!(await jalan(aksi.pindahOffering))) setTanyaOffering(false);
              }}
            />
          )}
        </div>
      ) : (
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={aksi.jadwalkanUlang} disabled={sibuk} className={tombolJendela('sekunder')}>
          {aksi.jadwalTersimpan ? 'Jadwalkan ulang' : 'Atur jadwal & kirim'}
        </button>
        {tidakHadir && <Lencana nada="amber">Tidak hadir</Lencana>}
        {tidakHadir ? (
          <button
            type="button"
            onClick={() => void aturTanda(false)}
            disabled={sibuk}
            className={tombolJendela('sekunder')}
          >
            Hapus tanda tidak hadir
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void aturTanda(true)}
            disabled={sibuk || !aksi.tandai.boleh}
            title={aksi.tandai.boleh ? undefined : aksi.tandai.sebab}
            className={tombolJendela('sekunder')}
          >
            Tandai tidak hadir
          </button>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={aksi.tidakLolos}
          disabled={sibuk || !aksi.tolak.boleh}
          title={aksi.tolak.boleh ? undefined : aksi.tolak.sebab}
          className={tombolJendela('bahaya')}
        >
          Tidak lolos…
        </button>
        <button type="button" onClick={aksi.cadangkan} disabled={sibuk} className={tombolJendela('cadangan')}>
          Cadangkan
        </button>
        <button
          type="button"
          onClick={() => setTanyaOffering(true)}
          disabled={sibuk || !offering.boleh}
          title={offering.boleh ? undefined : offering.sebab}
          className={tombolJendela('utama')}
        >
          Pindahkan ke Offering
        </button>
      </div>
      )}
    </div>
  );
}

/** "18 Apr 2026" — tanda "dari lamaran …" (R-05). */
function tglPendekTes(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
}
const tglPanjangTes = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

/**
 * Kotak "Memakai hasil psikotes dari lamaran lama" (mockup R-05, 27 November 2026) di atas
 * tiap tes yang hasilnya dirujuk. "Minta psikotes ulang" ditegaskan dulu: rujukannya
 * dilepas dan link BARU terbit — link lama mati.
 */
function KotakHasilLama({
  rujukan,
  posisiKini,
  minta,
  galat,
}: {
  rujukan: NonNullable<HasilSesi['rujukan']>;
  posisiKini: string | null;
  minta?: () => Promise<string | null>;
  galat: (pesan: string | null) => void;
}) {
  const [tanya, setTanya] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const bisa = Boolean(minta) && rujukan.bolehUlang;
  return (
    <div className="flex flex-wrap items-start gap-3.5 rounded-xl border border-soil-200 bg-soil-25 px-[18px] py-4">
      <div className="min-w-0 flex-1 basis-[320px]">
        <p className="m-0 text-[15px] font-semibold text-soil-700">Memakai hasil psikotes dari lamaran lama</p>
        <p className="m-0 mt-1 text-justify text-[13.5px] leading-relaxed text-soil-700">
          Hasil di bawah dikerjakan{rujukan.dikerjakanPada ? ` pada ${tglPanjangTes(rujukan.dikerjakanPada)}` : ''} untuk lamaran{' '}
          {rujukan.posisiLama ?? 'lain'}. HRD memilih memakai hasil ini pada {tglPanjangTes(rujukan.dipilihPada)}, jadi kandidat tidak
          mengerjakan psikotes lagi{posisiKini ? ` untuk lamaran ${posisiKini}` : ''}.
        </p>
        {tanya && (
          <p className="m-0 mt-2 text-[13px] text-zinc-700">
            Hasil lama dilepas dari lamaran ini dan <b>link baru</b> diterbitkan — link yang dipegang kandidat sekarang mati. Sesudahnya
            jendela kirim link baru terbuka. Hasil lama tetap tersimpan di lamaran lama.
          </p>
        )}
      </div>
      {bisa && (
        <div className="flex shrink-0 gap-2">
          {tanya && (
            <button type="button" onClick={() => setTanya(false)} disabled={sibuk} className={kelasTombol('sekunder')}>
              Batal
            </button>
          )}
          <button
            type="button"
            disabled={sibuk}
            className={kelasTombol(tanya ? 'utama' : 'sekunder')}
            onClick={async () => {
              if (!tanya) return setTanya(true);
              setSibuk(true);
              galat(null);
              const p = await minta!();
              setSibuk(false);
              if (p) galat(p);
            }}
          >
            {sibuk ? 'Memproses…' : tanya ? 'Ya, minta psikotes ulang' : 'Minta psikotes ulang'}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * "Catatan pengerjaan: …" (putaran 4, mockup TinjauCatatan) — abu NETRAL, bukan merah/kuning:
 * keterangan, tanpa skor kejanggalan, tanpa perbandingan dengan kandidat lain. Tidak pernah
 * tampil di /u maupun ke kandidat.
 */
function BarisCatatanPengerjaan({ teks }: { teks: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg bg-zinc-100 px-3.5 py-2.5 text-isi leading-normal text-zinc-700" data-catatan-pengerjaan>
      <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 shrink-0 text-zinc-600">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      <span>
        <span className="font-semibold">{AWALAN_CATATAN}</span> {teks}
      </span>
    </div>
  );
}
