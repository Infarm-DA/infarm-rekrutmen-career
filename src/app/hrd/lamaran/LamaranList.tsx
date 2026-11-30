'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { PESAN_GAGAL_TINDAKAN, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { useRouter, useSearchParams } from 'next/navigation';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pil } from '../_ui/Panel';
import { KELAS_LENCANA, type NadaLencana } from '@/lib/lencana';
import { IconCari, IconCatatan, IconGanda, IconUnduh } from '../_ui/Icons';
import { lainBerjalan, lamaranSebelumnya, type LamaranLain } from '@/lib/lamaran-ganda';
import { JARAK, LEBAR_STATUS, lebarLencana, susunPenanda, type Penanda } from '@/lib/penanda-status';
import type { SasaranJadwal } from '../_ui/JendelaJadwal';
import { teksSaluran } from '@/lib/jadwal-massal';
import Modal, { KakiModal } from '../_ui/Modal';
import type { HasilSesi } from '../_ui/TinjauHasilTes';
import type { PenerimaSurat } from '../_ui/KonfirmasiKirim';
import Penegasan from '../_ui/Penegasan';
import { DaftarNamaMassal } from '../_ui/DaftarNamaMassal';
import { KELAS_PERINGATAN } from '../_ui/KotakPeringatan';
import { PeringatanDuaHrd } from '../_ui/PeringatanDuaHrd';
import type { KandidatPindah } from '../_ui/PindahLolosCv';
import type { KandidatPemetaan } from '../_ui/PemilihLowonganKandidat';
import { alasanCekNama, perluCekNama } from '@/lib/cek-nama';
import { PeringatanCekNama } from '../_ui/PeringatanCekNama';
import {
  LABEL_ALASAN_TIDAK_LOLOS,
  LABEL_SARING_ALASAN,
  SARING_ALASAN,
  type KodeAlasanTidakLolos,
  type SaringAlasan,
} from '@/lib/alasan-tidak-lolos';
import JendelaKirim, { AntreanWa, type Antrean, type ButirAntrean } from '../_ui/JendelaKirim';
import { bacaCatatanKirim, hapusCatatanKirim, type CatatanKirim } from '../_ui/catatan-kirim';
import {
  adaKirimanTersimpan,
  akhiriLacak,
  bacaKiriman,
  harusBerhentiLacak,
  majukanLacak,
  mulaiLacak,
} from '../_ui/kiriman-berjalan';
import { mundurLewatTolakTawaran } from '@/lib/interview-aksi';
import { bolehBatalMundur, type BolehKeputusan, type PilihanPindahPsikotes, type PilihanTidakLolos } from '@/lib/tidak-lolos';
import type { ButirAntreanTersimpan } from '@/lib/kiriman';
import { tabAntrean } from '@/lib/antrean-tab';
import { bedakanNamaKembar, satuLowonganSaja } from '@/lib/hasil-user';
import type { BarisJawaban } from '@/lib/screening-tampil';
import { keadaanScreening, type KeadaanScreening } from '@/lib/screening';
import {
  KEADAAN_BERCHIP,
  KEADAAN_BERCHIP_INTERVIEW,
  TAB_BERCHIP,
  TAB_BOLEH_PUTUSKAN,
  TAB_TERTUTUP,
  PESAN_TAUTAN_TEKNIS_LAMA,
  type KeadaanBaris,
  type KeadaanInterview,
  type PaketTahap,
  type TabLamaran,
} from '@/lib/tahap';
import type { SasaranPerpanjang } from '../_ui/JendelaPerpanjang';
import { JendelaKerja, sebutanPesan } from '../_ui/JendelaKerja';
import { Bagian, KELAS_ISI_BERBAGIAN, KELAS_ISIAN_JENDELA, SebabMati, YangAkanTerjadi, tombolJendela, tombolJendelaKecil } from '../_ui/PolaJendela';
import { kanalKirim, LABEL_LENCANA, LENCANA_BERCHIP, lencanaPsikotes, lencanaTautan, type LencanaPsikotes } from '@/lib/lencana-tes';
import { tabLamaranLabel } from '@/lib/labels';
import { bolehTambahTesTeknis, tesTeknisLamaMenungguKeputusan } from '@/lib/alur-gabung';
import { BilahTab } from '../_ui/Tab';
import { bacaNomor, naskahScreeningWa, tautanWa } from '@/lib/whatsapp';
import {
  POSISI_BELUM_DIPETAKAN,
  sebutanLowongan,
  sebutanPosisi,
  tandaLowonganTutup,
  type StatusLowongan,
} from '@/lib/lowongan';
import { POSISI_DITUTUP, lowonganDitutup, opsiLowongan } from '@/lib/lowongan-pilihan';
import { LABEL_SUMBER, sebutanSumber, type SumberLamaran } from '@/lib/sumber-lamaran';
import { kelasTombol } from '../_ui/Tombol';
import { BilahTindakanMassal, kelasTombolBilah } from '../_ui/BilahTindakanMassal';
import { JUDUL_KHUSUS, KOLOM_PAKEM, LEBAR_TABEL_CSS, kolomTab, lebarCss, tambahLebarStatus, TAB_TANPA_KHUSUS, type IsiKolomKhusus } from '@/lib/kerangka-tabel';
import { Lencana } from '../_ui/Lencana';
import { TOMBOL_BARIS, TOMBOL_STATUS, TOMBOL_STATUS_SEKUNDER } from '../_ui/SkalaHuruf';
import { ChipSaring } from '../_ui/Chip';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_TABEL } from '../_ui/Tabel';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../_ui/Isian';
import { KELAS_PANEL_MENU, PemisahMenu, TombolTitikTiga, kelasButirMenu } from '../_ui/MenuBaris';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { pasangTautan } from '@/lib/naskah-undangan';
import { isiTemplateKiriman, tulisGagalKirim } from '@/lib/template-kiriman';
import { useSiap } from '@/app/_ui/useSiap';
import type { NomorSama } from '@/lib/nomor-sama';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * JENDELA DIMUAT SAAT PERTAMA DIBUKA (optimasi kecepatan #5, 30 November 2026).
 *
 * Seluruh jendela di bawah hanya digambar selagi terbuka (`{xFor && <X …/>}`), jadi kodenya
 * tidak perlu ikut JS pertama halaman ini. `next/dynamic` memecahnya jadi potongan sendiri;
 * `pemuatJendela` memuat seluruh potongan itu di LATAR begitu peramban menganggur sesudah
 * halaman tampil (lihat efek di LamaranList), jadi pembukaan pertama biasanya tetap seketika.
 * Urutan JSX (= urutan tumpukan jendela & pengaman Esc) tidak berubah.
 *
 * Yang sengaja TETAP statis: JendelaKirim (modulnya juga memberi AntreanWa & pembantu yang
 * dipakai di luar jendela), JendelaKerja (`sebutanPesan`), Penegasan & DaftarNamaMassal (kecil).
 */
const pemuatJendela = {
  jadwal: () => import('../_ui/JendelaJadwal'),
  jadwalUlang: () => import('../_ui/JendelaJadwalUlang'),
  kirimUlang: () => import('../_ui/JendelaKirimUlang'),
  gantiLink: () => import('../_ui/GantiLink'),
  riwayatSesi: () => import('../_ui/RiwayatSesi'),
  tinjauJawaban: () => import('../_ui/TinjauJawaban'),
  tinjauHasil: () => import('../_ui/TinjauHasilTes'),
  konfirmasiKirim: () => import('../_ui/KonfirmasiKirim'),
  kirimHasilMassal: () => import('../_ui/KirimHasilMassal'),
  pindahLolosCv: () => import('../_ui/PindahLolosCv'),
  sesuaikanTes: () => import('../_ui/JendelaSesuaikanTes'),
  keluar: () => import('../_ui/JendelaKeluar'),
  perpanjang: () => import('../_ui/JendelaPerpanjang'),
  penawaran: () => import('../_ui/JendelaPenawaran'),
  sunting: () => import('./SuntingLamaran'),
  detail: () => import('./DetailKandidat'),
  tandaiGanda: () => import('./JendelaTandaiGanda'),
  riwayatLamaran: () => import('./RiwayatLamaranKandidat'),
  linkTes: () => import('../_ui/JendelaLinkTes'),
};
const JendelaJadwal = dynamic(() => import('../_ui/JendelaJadwal'));
const JendelaJadwalUlang = dynamic(() => import('../_ui/JendelaJadwalUlang'));
const JendelaKirimUlang = dynamic(() => import('../_ui/JendelaKirimUlang'));
const GantiLink = dynamic(() => import('../_ui/GantiLink').then((m) => m.GantiLink));
const RiwayatSesi = dynamic(() => import('../_ui/RiwayatSesi').then((m) => m.RiwayatSesi));
const TinjauJawaban = dynamic(() => import('../_ui/TinjauJawaban'));
const TinjauHasilTes = dynamic(() => import('../_ui/TinjauHasilTes'));
const KonfirmasiKirim = dynamic(() => import('../_ui/KonfirmasiKirim'));
const KirimHasilMassal = dynamic(() => import('../_ui/KirimHasilMassal'));
const PindahLolosCv = dynamic(() => import('../_ui/PindahLolosCv'));
const JendelaSesuaikanTes = dynamic(() => import('../_ui/JendelaSesuaikanTes'));
const JendelaTidakLolos = dynamic(() => import('../_ui/JendelaKeluar'));
const JendelaBatalTolakTawaran = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaBatalTolakTawaran));
const JendelaCadangan = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaCadangan));
const JendelaMundur = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaMundur));
const JendelaTolakTawaran = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaTolakTawaran));
const JendelaPerpanjang = dynamic(() => import('../_ui/JendelaPerpanjang'));
const JendelaPenawaran = dynamic(() => import('../_ui/JendelaPenawaran'));
const SuntingLamaran = dynamic(() => import('./SuntingLamaran').then((m) => m.SuntingLamaran));
const DetailKandidat = dynamic(() => import('./DetailKandidat').then((m) => m.DetailKandidat));
const JendelaTandaiGanda = dynamic(() => import('./JendelaTandaiGanda').then((m) => m.JendelaTandaiGanda));
const RiwayatLamaranKandidat = dynamic(() => import('./RiwayatLamaranKandidat').then((m) => m.RiwayatLamaranKandidat));
const JendelaLinkTes = dynamic(() => import('../_ui/JendelaLinkTes').then((m) => m.JendelaLinkTes));

export type LamaranItem = {
  id: string;
  source: SumberLamaran;
  /** Keterangan saluran kalau `source` = LAINNYA. */
  sourceLain: string | null;
  applicantEmail: string;
  /** Alamat yang benar-benar dituju surat berikutnya (`emailKandidat(sesi)`, cadangan email lamaran). */
  emailTujuan: string;
  applicantName: string | null;
  phone: string | null;
  positionApplied: string | null;
  subject: string | null;
  sourceUrl: string | null;
  receivedAt: string;
  /**
   * Baris ini datang dari kotak masuk (dimuat per halaman), bukan dari corong.
   *
   * Dipakai membetulkan angka tab "Tidak lolos", yang diisi DUA sumber — lihat
   * `jumlah()`.
   */
  dariKotakMasuk: boolean;
  status: 'NEW' | 'LINKED' | 'ON_HOLD' | 'IGNORED' | 'LOLOS_CV' | 'MENGUNDURKAN_DIRI';
  /**
   * Tautan PRESCREENING terakhir (SoW + prescreening, tahap Lolos CV —
   * 20 Oktober 2026), kalau ada.
   */
  prescreening: TautanBaris | null;
  /** Pilihan ganda berkunci pada prescreening: "benar X dari Y". Hanya bacaan. */
  pilihanGanda: { benar: number; dari: number } | null;
  /** Lowongan prescreening ini memakai SoW (tautannya membawa naskah). */
  adaSow: boolean;
  /** Kapan HRD terakhir membuka WhatsApp untuk kiriman tahap ini (bukan "terkirim"). */
  waDibukaPada: string | null;
  /** Email kiriman tahap ini TERKIRIM (kanal lencana, 9h butir 6). */
  emailTerkirim: boolean;
  /** T003: email link gagal terkirim dan tidak ada email lain yang sampai. */
  emailGagal: boolean;
  /**
   * Kiriman tahap ini pernah DISIAPKAN di antrean WhatsApp (13 November 2026) —
   * dasar lencana "Buka antrean WA" kalau belum dibuka dan tidak ada email.
   */
  waDisiapkan: boolean;
  /** Psikotes: data diri sudah diisi = "Dibuka" (9h jawaban 4). */
  dataDiriDiisi: boolean;
  /** Lencana tab "Psikotes & Tes teknis" dari server (9i Tahap 7); null di tab lain. */
  /** Sesi alur gabung psikotes + tes teknis (9i). */
  alurGabung: boolean;
  lencana: LencanaPsikotes | null;
  /** Psikotes: ada tes yang sudah dimulai = "Mengerjakan". */
  tesDimulai: boolean;
  /** Punya keputusan prescreening lewat WhatsApp (baris PRESCREENING_WA) — putaran 6. */
  prescreeningLewatWa: boolean;
  /**
   * Cara prescreening KANDIDAT INI dikirim (20 Oktober 2026, siang); null kalau
   * belum dipetakan. Menentukan tombol "Kirim prescreening" membuka jendela
   * WhatsApp atau tautan aplikasi. Sejak 22 Oktober 2026 (K3) jejak
   * pengirimannya menang atas mode lowongan — `modePrescreeningKandidat()`,
   * aturan yang sama dengan server.
   */
  modePrescreening: 'WHATSAPP' | 'APLIKASI' | null;
  /** "Loloskan ke Psikotes" dari Lolos CV — `bolehPindahPsikotes()` (keputusan 9g). */
  pindahPsikotes: PilihanPindahPsikotes;
  /** Pindahkan ke Interview & Cadangkan atas hasil tes (9g, `keputusanHasilTes()`). */
  keputusanTes: { pindah: BolehKeputusan; cadangkan: BolehKeputusan };
  /** Psikotes: berapa tes selesai dari berapa. */
  tesSelesai: number;
  tesTotal: number;
  /** Ringkasan paket tes lowongannya, untuk kolom "Posisi & paket tes". */
  paketTes: string | null;
  /** Kapan link psikotes dikirim (undangan pertama). */
  linkDikirimPada: string | null;
  /** Tab tempat orangnya gugur / mundur, dicatat server (20 Oktober 2026). */
  tahapKeluar: TabLamaran | null;
  keluarAlasan: string | null;
  /** Kode alasan tidak lolos (26 Oktober 2026); null pada baris lama. */
  alasanTidakLolos: KodeAlasanTidakLolos | null;
  /** Golongan untuk chip & Rincian — `golonganAlasan()`, sama dengan saringan server. */
  golonganAlasan: SaringAlasan;
  /** HRD sudah menyimpan Ubah data — tanda "cek nama" padam (26 Oktober 2026). */
  namaDicek: boolean;
  /** T05: nomor WhatsApp sama dengan lamaran aktif orang lain — peringatan, tidak memblokir. */
  nomorSama: NomorSama | null;
  /**
   * Tab tujuan kalau prescreening-nya diputuskan "Lanjut" — untuk tulisan tombol
   * "Lanjut ke …" di jendela tinjauan. Dihitung server dengan aturan tab.
   */
  tabSesudahLanjut: TabLamaran | null;
  /**
   * Tab tujuan kalau hasil psikotesnya diputuskan "Lolos" (21 Oktober 2026) —
   * "Lolos, lanjut tes teknis" atau "… interview", menurut pemetaan lowongan.
   * Dihitung server dengan aturan tab; null kalau belum ada yang bisa diputuskan.
   */
  tabSesudahLolosTes: TabLamaran | null;
  /**
   * "Tidak lolos" untuk baris ini (21 Oktober 2026): jalurnya, wajib-tidaknya
   * alasan, atau sebab tidak bisa. Dihitung server dengan `pilihTidakLolos()` —
   * aturan yang SAMA dengan yang memeriksa permintaannya.
   */
  tidakLolos: PilihanTidakLolos;
  /** Boleh ikut "Tidak lolos" massal — hanya yang belum punya hasil untuk ditinjau. */
  tidakLolosMassal: boolean;
  /** P1: tanpa sesi tes, sudah memegang tautan tes teknis lama (`/s`) — tidak ditawari link tes. */
  tautanTeknisLama: boolean;
  /** P3a: di Tidak lolos HANYA karena tautan tes teknis lama kedaluwarsa — boleh diperpanjang. */
  perpanjangTeknisLama: boolean;
  /** P4: sesi gabung yang tinggal tes teknis — "Kirim ulang undangan" berbunyi undangan tes teknis. */
  tinggalTesTeknis: boolean;
  /** P5 sisa (27 Nov 2026): "Kirim link baru" membuka jendela Tes teknis, bukan undangan psikotes. */
  linkBaruTesTeknis: boolean;
  /** Sesi lama di lowongan bertes teknis, tab Psikotes: "Tambahkan tes teknis ke link" menggantikan
   *  "Pindahkan ke Tes teknis" (`bolehTambahTesTeknisDiPsikotes()`, 24 November 2026 sore). */
  tambahTesTeknisPsikotes: boolean;
  /** Tab tempat dicadangkan lewat jalur umum (21 Oktober 2026), atau null. */
  tahapCadangan: TabLamaran | null;
  cadanganAlasan: string | null;
  /**
   * Tab tempat lamaran ini berada, dihitung server lewat `tahapLamaran()`.
   *
   * Dikirim sebagai kesimpulan, bukan dihitung ulang di layar: aturannya satu
   * tempat, dan layar tidak boleh punya versinya sendiri.
   */
  tab: TabLamaran;
  /** Apa yang sedang ditunggu dari orang ini — dihitung server, per baris. */
  keadaan: KeadaanBaris;
  /**
   * Sejak kapan bolanya di tangan kandidat, kalau memang sedang di tangannya.
   * null berarti yang ditunggu bukan kandidat — jadi tidak ada yang perlu
   * ditagih.
   */
  diamSejak: string | null;
  testSessionId: string | null;
  /** Paket tes sesinya sudah tidak cocok dengan lowongannya. */
  tesTidakCocok: boolean;
  /** Tes psikotes disusun khusus untuk kandidat ini (12 November 2026). */
  tesKhusus: boolean;
  /** Undangan tesnya pernah dikirim aplikasi (bukan lewat WhatsApp). */
  undanganPernahDikirim: boolean;
  /** T007: undangan tes dikirim N kali (percobaan), terakhir sampai ke server email pada. */
  riwayatUndangan: { kali: number; terakhir: string | null } | null;
  /** Sesi tanpa tes: langsung dari Lolos CV ke interview (22 September 2026). */
  tanpaTes: boolean;
  /** Boleh "Tidak lolos" di tab Psikotes: formulir belum diisi, tes belum dimulai. */
  bolehTolakSebelumTes: boolean;
  /** Lowongan yang sudah ditetapkan HRD untuk lamaran ini, kalau ada. */
  positionId: string | null;
  note: string | null;
  handledBy: string | null;
  /** Siapa yang memasukkan lamaran ini ke aplikasi. Kosong = penarikan cron. */
  importedBy: string | null;
  importedAt: string | null;
  /**
   * Data diri yang diisi kandidat sendiri sebelum mengerjakan tes.
   *
   * null berarti sesinya belum ada, atau kandidat belum membuka linknya. Isinya
   * BUKAN salinan dari data lamaran — kandidat mengetiknya sendiri, jadi boleh
   * berbeda, dan perbedaannya justru yang perlu terlihat.
   */
  kandidat: { nama: string; email: string } | null;
  attachments: {
    id: string;
    filename: string;
    sizeBytes: number | null;
    dariEmail: boolean;
    /** PDF — boleh dibuka langsung di tab baru, tidak perlu diunduh dulu. */
    bisaDilihat: boolean;
  }[];
  /**
   * Tahap sesudah tes, apa adanya dari database — bukan kesimpulan.
   *
   * Tabnya sudah dihitung server di `tab`; yang ini dipakai baris di tab
   * 8-12 untuk menerangkan keadaannya. Di tab Penjadwalan, "sudah punya
   * jadwal" dan "belum" menuntut tindakan yang berbeda, dan tanpa
   * keterangan ini keduanya terlihat persis sama.
   */
  sesudahTes: {
    interviewAt: string | null;
    interviewMinutes: number;
    interviewOutcome: 'PASSED' | 'FAILED' | 'NEXT_ROUND' | 'NO_SHOW' | null;
    offerStatus: 'PREPARED' | 'SENT' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | null;
    offerPosition: string | null;
    offerSalary: number | null;
    offerNote: string | null;
    onboardingStatus: 'SCHEDULED' | 'JOINED' | 'NO_SHOW' | 'CANCELLED' | null;
  } | null;
  /**
   * Penilaian interview dari penilai lewat Lembar Kandidat (Oktober 2026):
   * berapa penilai, berapa yang mengisi, berapa perubahan yang belum ditandai
   * dilihat HRD. null = belum ada penilai.
   */
  penilaian: { isi: number; total: number; berubah: number; olehBerubah: string[] } | null;
  /**
   * Lamaran lain dari EMAIL YANG SAMA (13 November 2026), terbaru dulu — dasar
   * keping "⧉ N" di baris nama dan daftar di Detail kandidat. Kosong = tidak
   * ada kembaran (atau alamatnya `hrd@infarm.co.id`, yang tidak dicocokkan).
   */
  lamaranLain: LamaranLain[];
  /**
   * Optimasi #6 (30 Nov 2026): `lamaranLain` di atas hanya butir yang TAMPIL di awal Riwayat
   * lamaran (+ lamaran utama yang disebut kalimat ganda). Jumlah sebenarnya di sini; sisanya
   * diambil `GET /api/hrd/lamaran/[id]/lain` saat lipatan "Tampilkan N lainnya" dibuka.
   */
  riwayatLain: { sebelum: number; lainnya: number; sembunyi: number };
  /**
   * Lamaran ganda (27 November 2026). `utama` = calon lamaran utama (posisi sama, masih
   * berjalan, tahap paling jauh) — tidak kosong = kapsul kuning "Lamaran ganda" + butir
   * menu "Tandai sebagai ganda". Lebih dari satu = sama jauh, HRD memilih. `sebab` = kenapa
   * belum boleh ditandai (mis. sudah punya hasil) — butir tetap tampil, mati, beserta sebabnya.
   */
  ganda: {
    utama: LamaranLain[];
    sebab: string | null;
    /** Lamaran ini sudah punya hasil — keterangan, BUKAN penghalang (`catatanGanda()`). */
    catatan: string | null;
    /** Pasangan kapsul (28 Nov 2026, `pasanganGanda()`): tidak kosong = kapsul tampil; satu = klik melompat ke sana. */
    pasangan: LamaranLain[];
    /** Lamaran ini yang lebih maju — pasangannya yang ditandai ganda, bukan lamaran ini. */
    lebihMaju: boolean;
  };
  /** Kapsul cokelat muda "Pernah melamar … lalu" — lamaran sebelumnya (posisi apa pun), bukan GANDA. */
  pernahMelamar: { bunyi: string; lamaranId: string } | null;
  /**
   * Tab Interview (9j, Tahap 4): kolom "Jadwal interview", keterangan undangan,
   * tanda tidak hadir, dan boleh-tidaknya aksi barunya — semua dihitung server
   * (`interview-aksi.ts`, aturan yang sama dengan route sesi). null di tab lain.
   */
  /** Isi kolom khusus tab (tabel pakem 9j) — dihitung server, `isiKolomKhusus()`. */
  khusus: IsiKolomKhusus;
  interview: {
    /** `ONLINE` / `OFFLINE`; null = tidak tercatat (tidak ditebak — jawaban benturan 4). */
    jenis: string | null;
    lokasi: string | null;
    /** Saluran undangan terakhir: EMAIL / WHATSAPP / LUAR; null = belum dikirim. */
    saluran: string | null;
    /** Nama yang menandai tidak hadir (HRD atau penilai); null = tidak bertanda. */
    tidakHadirOleh: string | null;
    tandaiTidakHadir: { boleh: true } | { boleh: false; sebab: string };
    pindahOffering: { boleh: true } | { boleh: false; sebab: string };
  } | null;
  /**
   * Tautan screening TERAKHIR untuk lamaran ini, kalau ada.
   *
   * Yang dikirim datanya, bukan kesimpulannya. Keadaannya dihitung
   * `keadaanScreening()` — satu tempat, sehingga tidak bisa menyimpang dari yang
   * diuji `npm run cek:screening`.
   */
  screening: TautanBaris | null;
  /**
   * Tautan UJIAN terakhir, kalau ada (29 Agustus 2026).
   *
   * Dipisah dari `screening` — bukan satu bidang yang isinya bergantung tab —
   * karena satu orang bisa memegang keduanya sekaligus: form kandidat yang
   * dikirim bersama undangan interview, dan ujian tulis yang dikirim sebelum
   * itu. Satu bidang berarti salah satunya hilang dari layar, dan yang hilang
   * tidak memunculkan error.
   */
  ujian: TautanBaris | null;
};

/** Keadaan satu tautan screening/ujian, apa adanya dari database. */
type TautanBaris = {
  /** Dipakai membuka jendela tinjauan jawabannya, dan membukanya kembali. */
  id: string;
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  expiresAt: string;
  firstAccessAt: string | null;
  agreedAt: string | null;
  declinedAt: string | null;
};

/**
 * Apa yang akan diterima orang kalau ditetapkan pada satu lowongan.
 *
 * Bentuknya sama persis dengan `RingkasLowongan` di `screening-paket.ts`,
 * ditulis ulang di sini karena berkas ini komponen layar dan tidak boleh
 * mengimpor apa pun yang menyentuh database.
 */
export type LowonganPilihan = {
  id: string;
  name: string;
  jabatan: string | null;
  posisi: string | null;
  isActive: boolean;
  /** `statusLowongan()` saat halaman disusun — dasar lencana "lowongan ditutup". */
  status: StatusLowongan;
  naskah: string | null;
  forms: string[];
  ujian: string[];
  /** Prescreening yang dikirim di tahap Lolos CV (20 Oktober 2026). */
  prescreening: string[];
  dilewati: string[];
  halangan: string[];
  tes: string[];
  tesMati: string[];
  /** Sebutan tes per kode (putaran 7). */
  namaTes: Record<string, string>;
  /** Mode WA, soal prescreening dipasang, template belum ada (H7b) — `templatePrescreeningKurang()`. */
  templatePrescreeningKurang: boolean;
  /** Mode WA: lowongan punya template prescreening sendiri (T2.8). */
  adaTemplateWa: boolean;
  /** Template prescreening WA memakai {{sow}} (panduan 20 Nov 2026). */
  templatePakaiSow: boolean;
  /** Tautan SoW Google Docs — isi `{{sow}}` mode WhatsApp (T2.8). */
  sowUrl: string | null;
  /** Tahap yang dipakai lowongan ini — dasar "tahap dilewati otomatis". */
  memakai: PaketTahap;
};

/** Bentuk hasil pengiriman dari server — lihat src/lib/mailer.ts. */
type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' | 'JATAH' };

const statusLabel: Record<LamaranItem['status'], { text: string; cls: string }> = {
  NEW: { text: 'Inbox', cls: 'bg-zinc-100 text-zinc-600' },
  LOLOS_CV: { text: 'Lolos CV', cls: 'bg-brand-100 text-brand-800' },
  LINKED: { text: 'Lolos, sudah dibuatkan link', cls: 'bg-brand-100 text-brand-800' },
  // Nilai enum di database tetap ON_HOLD; yang diganti tulisan di layarnya
  // (29 Agustus 2026). Mengganti nilai enum Postgres butuh migrasi dan memutus
  // baris lama yang sudah tercatat — dan tidak ada yang didapat dari itu.
  // Cokelat, satu warna dengan Cadangan di mana pun (mockup Oktober 2026).
  ON_HOLD: { text: 'Cadangan', cls: 'bg-amber-300 text-amber-950' },
  IGNORED: { text: 'Tidak lolos', cls: 'bg-zinc-100 text-zinc-600' },
  MENGUNDURKAN_DIRI: { text: 'Mengundurkan diri', cls: 'bg-zinc-100 text-zinc-600' },
};

/**
 * Setelah berapa hari diam satu baris ditandai.
 *
 * Tujuh hari, dan angkanya **sementara** — batas yang bisa diatur HRD sendiri
 * ada di rencana A6c. Sampai itu ada, angkanya ditulis di sini, bukan disebar
 * ke beberapa tempat.
 *
 * Penandanya hanya muncul di tab yang menunggu KANDIDAT. Di tab yang menunggu
 * HRD, yang diam bukan kandidatnya melainkan kita sendiri, dan menandainya
 * sebagai keterlambatan orang lain menyesatkan.
 */
const BATAS_DIAM_HARI = 7;

/**
 * Keadaan satu baris di tab sesudah tes, sebagai satu pil pendek.
 *
 * Tabnya sudah menyatakan tahapnya; yang ini menyatakan hal yang TIDAK
 * terbaca dari tab — terutama di Penjadwalan, tempat "sudah punya jadwal" dan
 * "belum dijadwalkan sama sekali" duduk berdampingan dan menuntut tindakan
 * yang berbeda.
 *
 * Jamnya ditulis dalam WIB terang-terangan. Jam peramban HRD boleh saja
 * disetel ke zona lain, dan jadwal interview yang meleset tujuh jam adalah
 * kesalahan yang baru ketahuan saat kandidatnya sudah datang.
 */
function keadaanSesudahTes(it: LamaranItem): { text: string; cls: string } | null {
  const s = it.sesudahTes;
  if (!s) return null;

  // Tab Interview (9j, Tahap 4): keadaannya lencana tersendiri dan jadwalnya
  // kolom "Jadwal interview" — tidak diulang sebagai pil di sini.
  if (it.tab === 'INTERVIEW') return null;

  // Tab Hasil interview digabung ke Interview (9j); hasil Lolos tanpa penawaran
  // kini di Offering — keadaannya "penawaran belum disiapkan".
  if (it.tab === 'OFFERING') {
    // Tabel pakem (9j): status = apa yang ditunggu; tanggal & keadaan penawaran
    // ada di kolom khusus "Penawaran".
    // T083: tanggal masuk sudah disepakati — kandidat tetap di Offering sampai
    // "Sudah bergabung", tapi tidak ada yang perlu dikerjakan sampai harinya.
    if (s.onboardingStatus === 'SCHEDULED') return { text: 'Menunggu hari masuk', cls: 'bg-zinc-100 text-zinc-600' };
    return s.offerStatus === 'SENT'
      ? { text: 'Menunggu jawaban kandidat', cls: 'bg-zinc-100 text-zinc-600' }
      : { text: 'Perlu ditindaklanjuti', cls: 'bg-amber-100 text-amber-800' };
  }

  if (it.tab === 'BERGABUNG') {
    if (s.onboardingStatus === 'JOINED') {
      return { text: 'Sudah masuk kerja', cls: 'bg-brand-100 text-brand-800' };
    }
    return s.onboardingStatus === 'SCHEDULED'
      ? { text: 'Menunggu hari masuk', cls: 'bg-zinc-100 text-zinc-600' }
      : { text: 'Perlu ditindaklanjuti', cls: 'bg-amber-100 text-amber-800' };
  }

  return null;
}

/**
 * `kini` = jam SERVER saat halaman disusun (BUG-030), bukan `Date.now()`
 * peramban: dihitung dua kali (server lalu hydration) dengan jam berbeda,
 * "diam N hari" bisa berselisih tepat di pergantian hari → hydration mismatch.
 */
function hariSejak(iso: string, kini: number): number {
  return Math.floor((kini - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

const keadaanLabel: Record<KeadaanScreening, { text: string; cls: string }> = {
  BELUM_DIKIRIM: { text: 'belum dikirim', cls: 'bg-zinc-100 text-zinc-600' },
  // Dua keadaan menunggu dibedakan warnanya karena tindakannya berbeda: yang
  // belum dibuka pertanda nomornya salah atau pesannya tidak pernah sampai, yang
  // sudah dibuka cuma orang yang masih ragu.
  TERKIRIM_BELUM_DIBUKA: { text: 'terkirim, belum dibuka', cls: 'bg-amber-100 text-amber-800' },
  DIBUKA_BELUM_DIJAWAB: { text: 'dibuka, belum dijawab', cls: 'bg-zinc-100 text-zinc-600' },
  SETUJU: { text: 'setuju', cls: 'bg-brand-100 text-brand-800' },
  TIDAK_BERSEDIA: { text: 'tidak bersedia', cls: 'bg-zinc-100 text-zinc-600' },
  KEDALUWARSA: { text: 'kedaluwarsa', cls: 'bg-zinc-100 text-zinc-600' },
};

/**
 * Tab mengikuti urutan proses, diurutkan dari `tabLamaranLabel`.
 *
 * Diambil dari sana, tidak ditulis ulang di sini: daftar tab dan aturan yang
 * menentukan isinya harus berasal dari satu tempat, atau suatu hari akan ada tab
 * yang tidak pernah terisi karena namanya tidak cocok dengan yang dihitung.
 */
const TABS = (Object.keys(tabLamaranLabel) as TabLamaran[]).sort(
  (a, b) => tabLamaranLabel[a].urut - tabLamaranLabel[b].urut,
);

/**
 * Tab yang prosesnya sudah berhenti.
 *
 * Sejak 21 Oktober 2026 (permintaan HRD) TIDAK lagi disembunyikan di belakang
 * tombol "Sudah tertutup" (keputusan 29 Agustus 2026): tab yang harus dibuka
 * dulu sering terlewat, dan tombolnya memakan satu sudut bilah sendiri. Ia
 * berjajar di ekor bilah, dipisah garis "|" dari tab perjalanan.
 */
const TERTUTUP: ReadonlySet<TabLamaran> = new Set(TAB_TERTUTUP);

/**
 * Jumlah kolom tabel lamaran — dipakai `colSpan` pada baris rincian.
 *
 * Ditulis sebagai tetapan, bukan angka yang diketik ulang di tempatnya:
 * `colSpan` yang tertinggal saat ada kolom ditambah tidak memunculkan error,
 * ia cuma membuat baris rincian berhenti sebelum ujung tabel — dan yang
 * melihatnya mengira ada kolom yang gagal tergambar.
 */

/**
 * Tindakan apa yang boleh muncul di tab mana. **Satu tab, satu tindakan utama.**
 *
 * Ini bukan soal kerapian. Tombol yang muncul di tempat yang salah DIPAKAI di
 * tempat yang salah: "Kirim form screening" yang masih terpampang di tab "Siap
 * kirim tes" akan menerbitkan tautan screening kedua untuk orang yang sudah
 * lolos screening — dan tautan itu tidak bisa ditarik kembali.
 *
 * Daftar ini dipakai DUA kali, oleh baris kandidat dan oleh bilah tindakan
 * massal. Kalau keduanya menyimpan daftarnya sendiri, suatu hari sebuah tombol
 * hilang dari baris tapi tetap ada di tindakan massal — dan yang massal justru
 * yang lebih berbahaya.
 *
 * Yang ada di sini hanya IZIN dari tabnya. Syarat keadaan lamarannya (misalnya
 * "Tunda cuma untuk yang belum diputuskan") tetap berlaku di tempatnya sendiri;
 * keduanya harus sama-sama terpenuhi.
 */
type Tindakan =
  | 'LOLOS_CV'
  | 'KIRIM_PRESCREENING'
  | 'TINJAU_PRESCREENING'
  | 'PINDAH_PSIKOTES'
  | 'PERPANJANG_PRE'
  | 'SALIN_PRE'
  | 'KIRIM_TES'
  | 'TINJAU_HASIL'
  | 'ATUR_JADWAL'
  | 'INTERVIEW_LANGSUNG'
  | 'BUKA_SESI'
  | 'PERPANJANG'
  | 'LIHAT_LINK'
  | 'KIRIM_ULANG'
  | 'SESUAIKAN_TES'
  | 'RELINK'
  | 'KIRIM_ULANG_INTERVIEW'
  | 'TANDA_TIDAK_HADIR'
  | 'TAMBAH_TES_TEKNIS';
// Cadangan · Mengundurkan diri · Tidak lolos TIDAK lagi diatur per tab di
// sini (21 Oktober 2026): ketiganya ada di SETIAP tab, dipilih `tidakLolos`
// per baris — lihat kelompok keputusan di `tindakanBaris()`.

/**
 * Satu tindakan di kolom Tindakan (mockup Oktober 2026) — lihat
 * `tindakanBaris()`. `gambar` menerima kelasnya dari tempat ia digambar: Tombol
 * di baris, atau butir menu ⋯.
 */
type ButirTindakan = {
  kunci: string;
  utama: boolean;
  /** Warna butir saat di menu: Tidak lolos merah. */
  nada: 'biasa' | 'bahaya' | 'cadangan';
  /**
   * Kelompok di menu ⋯ (21 Oktober 2026, mockup `LolosCV`): keputusan
   * (Cadangan · Mengundurkan diri · Tidak lolos) | rincian (Rincian lamaran ·
   * Ubah data & posisi) | tindakan tahap. Dipisah garis, urutan itu.
   */
  grup: 'keputusan' | 'rincian' | 'lain';
  gambar: (kelas: string) => React.ReactNode;
};

/**
 * Prescreening baris ini lewat WhatsApp. Kandidat yang sudah memegang tautan
 * aplikasi tetap mode aplikasi sampai diputuskan; yang WhatsApp-nya sudah
 * dibuka (`MENUNGGU_WA`) tetap mode WhatsApp walau sudah punya baris
 * prescreening. SATU definisi untuk tombol baris DAN tindakan massal — dulu
 * tindakan massal memakai `!prescreening` saja, sehingga kandidat
 * `MENUNGGU_WA` terbaca "lewat aplikasi" (temuan audit 30 Oktober 2026).
 */
function prescreeningLewatWa(it: LamaranItem): boolean {
  return it.modePrescreening === 'WHATSAPP' && (!it.prescreening || it.keadaan === 'MENUNGGU_WA');
}

/**
 * Sebutan tab TUJUAN (menurut pemetaan lowongan, `tujuanSetelahLolosCv()`) di tulisan
 * "Loloskan/Pindahkan ke …" — SATU pola untuk tombol baris, tindakan massal, jendela
 * penegasan, Tinjau jawaban, Tinjau hasil, dan kabarnya (13 November 2026). Kata
 * kerjanya `kataPindah()`.
 *
 * Sebutan pendek "Psikotes" (31 Oktober 2026): nama tab lengkap "Psikotes &
 * Tes teknis" mendorong tombol ⋯ keluar layar laptop 1280–1366 px. "Tes teknis"
 * tanpa "(alur lama)" — itu keterangan tab, bukan nama tujuan.
 */
function namaTujuan(t: TabLamaran): string {
  if (t === 'PSIKOTES') return 'Psikotes';
  if (t === 'TES_TEKNIS') return 'Tes teknis';
  return tabLamaranLabel[t].text;
}

/** Gabungan tujuan beberapa kandidat: "Psikotes", atau "Psikotes / Interview" kalau berbeda-beda. */
function gabungTujuan(tujuan: readonly string[], cadangan: string): string {
  const unik = [...new Set(tujuan)];
  return unik.length === 0 ? cadangan : unik.join(' / ');
}

function tujuanLanjut(it: LamaranItem): string {
  return it.tabSesudahLanjut ? namaTujuan(it.tabSesudahLanjut) : 'Psikotes';
}

function tujuanLolosTes(it: LamaranItem): string {
  return it.tabSesudahLolosTes ? namaTujuan(it.tabSesudahLolosTes) : 'Interview';
}

/**
 * Kata kerja tombol keluar dari Lolos CV (keputusan pemilik 27 November 2026):
 * "Loloskan ke Psikotes" — "Pindahkan" terbaca seolah link psikotesnya ikut
 * terkirim. Tujuan lain (Interview, Tes teknis, campuran) tetap "Pindahkan ke".
 */
function kataPindah(tujuan: string): string {
  return tujuan === 'Psikotes' ? 'Loloskan ke' : 'Pindahkan ke';
}

/**
 * Jendela "Kirim link baru" (sesudah Ganti link / Buat link baru): template Tes teknis
 * kalau kandidatnya tinggal tes teknis (P5 sisa, keputusan pemilik 27 November 2026),
 * selain itu undangan psikotes seperti dulu. Satu tempat untuk setiap pintu link baru,
 * supaya HRD tetap satu klik dan bunyinya sama dengan "Kirim ulang undangan".
 */
function kirimLinkBaru(it: LamaranItem): { jenis: 'PSIKOTES' | 'UJIAN'; ids: string[]; ulang: { nama: string } } {
  return { jenis: it.linkBaruTesTeknis ? 'UJIAN' : 'PSIKOTES', ids: [it.id], ulang: { nama: it.applicantName ?? it.applicantEmail } };
}

function labelPindah(it: LamaranItem): string {
  const tujuan = tujuanLanjut(it);
  return `${kataPindah(tujuan)} ${tujuan}`;
}

const TINDAKAN_TAB: Record<TabLamaran, readonly Tindakan[]> = {
  BELUM_SCREENING: ['LOLOS_CV'],
  /**
   * **20 OKTOBER 2026 — tab ini sekarang tahap PRESCREENING + SoW** (keputusan
   * HRD, `docs/keputusan-alur-ui-2026-10.md` bagian 4). Tombol kirim link
   * psikotes PINDAH ke tab Psikotes (pola "kirim di tab tujuan", bagian 2), dan
   * "Jadwalkan interview" dibuang — tahap yang tidak dipakai lowongan dilewati
   * otomatis. Catatan lama di bawah adalah RIWAYAT.
   *
   * "Kirim link tes" KEMBALI ke sini (29 Agustus 2026), dan larangan lama
   * hilang bukan karena diabaikan.
   *
   * Aturan lamanya: "urutannya form screening dulu — melewatinya berarti
   * kandidat memegang tes sebelum menyetujui apa pun." Sejak urutannya
   * berubah, tidak ada lagi yang harus disetujui lebih dulu: naskah ketentuan
   * jadi opsional (28 Agustus 2026), dan form kandidat pindah ke belakang,
   * dikirim bersama undangan interview.
   *
   * Satu tombol, tanpa memilih tes: paketnya dibaca dari lowongan orang itu.
   * Pertanyaan yang muncul seratus kali dengan jawaban yang sama seratus kali
   * bukan kehati-hatian — tiap kemunculannya menambah satu kemungkinan salah
   * centang yang baru ketahuan setelah kandidat mengerjakan tes yang keliru.
   */
  /**
   * "Jadwalkan interview" (22 September 2026, keputusan HRD): langsung ke
   * interview TANPA psikotes. Aplikasi sedang dipakai untuk pencatatan dulu,
   * supaya pemakaian paket gratis tidak melonjak. "Kirim link tes" tetap ada
   * untuk kandidat yang memang dites lewat aplikasi.
   */
  LOLOS_CV: [
    'KIRIM_PRESCREENING',
    'TINJAU_PRESCREENING',
    // Keputusan prescreening WhatsApp langsung dari baris (keputusan 9g).
    'PINDAH_PSIKOTES',
    'PERPANJANG_PRE',
    // "Salin link" tanpa mengubah tenggat (10 November 2026, permintaan HRD).
    'SALIN_PRE',
    // Tanpa pembatal lolos CV (9h): kandidat yang sudah dikirimi prescreening tetap
    // terbaca di Lolos CV walau statusnya kembali NEW. Tidak lolos final (9i).
  ],
  /**
   * Tab PSIKOTES memuat yang sedang mengerjakan DAN yang hasilnya menunggu
   * dibaca — dua keadaan, satu tab (29 Agustus 2026).
   *
   * Keduanya boleh berdampingan karena masing-masing sudah menjaga syarat
   * keadaannya sendiri: "Tinjau hasil" hanya muncul untuk yang hasilnya
   * benar-benar ada, dan "Perpanjang link" hanya selama tesnya belum selesai.
   * Izin dari tab dan syarat keadaan lamaran harus sama-sama terpenuhi.
   *
   * **'BUKA_SESI' sengaja DIBUANG dari sini** (29 Agustus 2026). Ia membawa
   * HRD keluar dari daftar, dan seluruh yang dikerjakan di halaman sesi pada
   * tahap ini sudah bisa dikerjakan dari jendela "Tinjau hasil". Dua tombol
   * yang mengarah ke hal yang sama — satu ke jendela, satu ke halaman lain —
   * membuat orang menekan yang mana saja lalu kehilangan antrean yang sedang
   * dikerjakannya.
   */
  /**
   * "Kirim hasil ke user" TIDAK ada di sini sebagai tindakan tersendiri
   * (4 September 2026, permintaan HRD). Ia pindah ke DALAM jendela "Tinjau
   * hasil", karena mengirim hasil adalah hal yang diputuskan sesudah
   * membacanya — bukan sebelum membuka apa pun.
   */
  /**
   * 'LIHAT_LINK' ada DI SINI SAJA, dan itu bukan kelalaian.
   *
   * Inilah satu-satunya tab tempat link tes masih jadi hal yang ditunggu:
   * orangnya sudah dikirimi tautan dan belum selesai mengerjakan. Di tab
   * sesudahnya tesnya sudah lewat, jadi menampilkan linknya cuma memunculkan
   * kunci yang tidak dibutuhkan siapa pun di layar yang bisa terpotret.
   */
  /**
   * 'TOLAK_SEBELUM_TES' (22 September 2026, keputusan HRD): kandidat yang gugur
   * karena hal di luar aplikasi SEBELUM menyentuh linknya. Tombolnya hanya
   * muncul kalau formulir data diri belum diisi dan belum ada tes yang dimulai
   * (`bolehTolakSebelumTes`); yang sudah mulai ditunggu sampai selesai, lalu
   * diputuskan lewat "Tinjau hasil".
   */
  /**
   * 20 Oktober 2026: "Kirim link psikotes" PINDAH KE SINI dari Lolos CV
   * (keputusan HRD bagian 2 — tombol kirim di tab tujuan). Kandidat tanpa sesi
   * di tab ini = "belum dikirim link". 'TIDAK_LOLOS' untuk yang belum dikirimi
   * link, 'TOLAK_SEBELUM_TES' untuk yang sudah dikirimi tapi belum mulai.
   */
  /**
   * 'BUKA_SESI' & 'RELINK' KEMBALI ke sini (24 Oktober 2026, putaran 3) —
   * keduanya di menu ⋯ (bukan tombol utama). "Buat link baru…" = jalur RELINK
   * yang sama dengan halaman sesi (penegasan → link lama mati → jendela kirim
   * link baru), riwayat `link_diganti` ditulis server.
   */
  // Tahap 4 rencana 9i (keputusan 9h butir 2, 31 Oktober 2026): "Buka sesi",
  // "Lihat link tes", dan "Buat link baru" DIBUANG dari layar tab ini. Gantinya:
  // keputusan & hasil di Tinjau hasil, link yang sama + Salin di Perpanjang link,
  // surat ulang lewat Kirim ulang undangan. Kode server (LIHAT_LINK, RELINK) dan
  // halaman sesi tetap ada. SESUAIKAN_TES tetap — kuncinya juga membuka
  // "Kirim link baru".
  PSIKOTES: [
    'KIRIM_TES',
    'TINJAU_HASIL',
    'PERPANJANG',
    // "Salin link" KEMBALI ke menu ⋯ (10 November 2026, permintaan HRD) — tanpa
    // itu menyalin link berarti "Perpanjang link", yang bisa memperpendek tenggat.
    'LIHAT_LINK',
    'KIRIM_ULANG',
    'SESUAIKAN_TES',
    // Sesi lama di lowongan bertes teknis (24 November 2026 sore) — `tambahTesTeknisPsikotes`.
    'TAMBAH_TES_TEKNIS',
  ],
  /**
   * Tab TES TEKNIS — TOMBOL KIRIM & TINJAUNYA MENYUSUL di langkah 2 & 3.
   *
   * Dibiarkan tanpa tombol pengiriman dengan sengaja, bukan diisi tombol yang
   * paling mirip: "Kirim form screening" di sini akan menerbitkan tautan form
   * kandidat, bukan tautan ujian — dan tautan yang salah tidak bisa ditarik
   * kembali setelah dikirim.
   *
   * Tabnya sendiri belum bisa dicapai siapa pun selama `adaUjian` masih
   * `false` di `lamaran/page.tsx`.
   */
  // Tautan ujian diterbitkan DI SINI, bukan ikut paket form.
  //
  // 'TINJAU_FORM' DIBUANG (29 Agustus 2026): ia membuka jawaban form kandidat,
  // dan form kandidat sekarang baru berangkat bersama undangan interview — jadi
  // di tab ini tautannya belum ada sama sekali. Yang menggantikannya
  // 'TINJAU_HASIL', yang memang memuat semuanya.
  // "Buka sesi" DIBUANG (Tahap 4 rencana 9i, 9h butir 2 & jawaban 8): keputusan
  // "Pindahkan ke Interview" sudah di Tinjau hasil (Tahap 0 & 3).
  // Alur gabung (9i Tahap 6): tautan tes teknis tidak dikirim terpisah lagi —
  // kandidat lowongan tes teknis saja dikirimi LINK (sesi GABUNG) dari sini.
  // "Tambahkan tes teknis ke link" (24 November 2026): kandidat alur lama yang
  // lolos psikotes tapi belum dikirimi tautan tes teknis — bolehTambahTesTeknis().
  TES_TEKNIS: ['KIRIM_TES', 'TAMBAH_TES_TEKNIS', 'PERPANJANG', 'TINJAU_HASIL'],
  /**
   * Tab INTERVIEW punya SATU tombol pengiriman, bukan dua (29 Agustus 2026).
   *
   * 'KIRIM_FORM' dibuang dari sini: menerbitkan form kandidat sekarang bagian
   * dari "Atur jadwal & kirim", dan tautannya ikut di undangan yang sama.
   * Sebelumnya dua tindakan terpisah di menu ini, dan urutan antar keduanya
   * tidak dijaga apa pun — yang sering terjadi jadwalnya terkirim, formnya
   * lupa. Kandidat datang wawancara tanpa data dirinya pernah terisi, dan
   * tidak ada layar yang menyebutkan itu sebelum harinya.
   *
   * Membiarkan keduanya berdampingan justru lebih buruk daripada dulu:
   * menerbitkan form dari tombol terpisah SESUDAH undangannya terkirim akan
   * mematikan tautan yang barusan dikirim di dalam undangan itu.
   *
   * 'BUKA_SESI' tetap ikut sebagai tombol sekunder — di situlah jadwal yang
   * sudah berjalan disunting dan hasil interviewnya dicatat.
   */
  /**
   * 'INTERVIEW_LANGSUNG' (20 Oktober 2026): kandidat yang SAMPAI di tab ini
   * tanpa sesi — lowongannya tanpa psikotes, jadi tahap itu dilewati otomatis.
   * Tombolnya "Atur jadwal & kirim"; sesinya dibuat saat jadwal disimpan.
   */
  // 9j (Tahap 4): "Ubah jadwal", "Kirim WA undangan", dan "Buka sesinya" DIBUANG
  // (jawaban benturan 16). Jadwal berubah hanya lewat "Jadwalkan ulang".
  INTERVIEW: ['ATUR_JADWAL', 'INTERVIEW_LANGSUNG', 'TINJAU_HASIL', 'KIRIM_ULANG_INTERVIEW', 'TANDA_TIDAK_HADIR'],
  OFFERING: ['TINJAU_HASIL', 'BUKA_SESI'],
  BERGABUNG: ['TINJAU_HASIL', 'BUKA_SESI'],
  MENGUNDURKAN_DIRI: ['TINJAU_HASIL', 'BUKA_SESI'],
  /**
   * Cadangan belum tertutup: yang ditahan bisa dipanggil kembali.
   *
   * Sejak tab "Tunda" dibuang (29 Agustus 2026), tab ini memuat DUA rombongan
   * yang ditahan di tahap berbeda — yang ditunda di screening CV, dan yang
   * disimpan sebagai pembanding sesudah tes. Tombolnya gabungan keduanya, dan
   * itu aman karena tiap tombol memeriksa syarat keadaan lamarannya sendiri:
   * "Tandai lolos CV" cuma muncul untuk yang berstatus NEW/ON_HOLD.
   *
   * "Buat link tes" DIBUANG (H7b, 21 Oktober 2026, temuan P9): ia mengirim
   * ketikan posisi + tes pilihan tangan, melewati gerbang prescreening, dan
   * bisa menimpa lowongan kandidat. Kandidat Cadangan kembali lewat alur
   * biasa — "Batalkan cadangan" mengembalikannya ke tab asalnya.
   */
  CADANGAN: ['LOLOS_CV', 'TINJAU_HASIL', 'BUKA_SESI'],
  // 'BUKA_SESI' tetap ada walau tab ini sudah tertutup: yang gugur setelah tes
  // tidak punya tombol lain sama sekali, dan pertanyaan "kenapa orang ini
  // tidak dilanjutkan" justru paling sering datang setelah lamarannya ditutup.
  TIDAK_LOLOS: ['TINJAU_HASIL', 'BUKA_SESI'],
};

/**
 * Tindakan massal yang boleh dijalankan di tab ini.
 *
 * Sengaja lebih sempit daripada tindakan per baris. Yang TIDAK pernah massal,
 * dan itu keputusan: WhatsApp (yang menekan kirim manusia) dan pembuatan link
 * tes (menuntut memilih tes untuk masing-masing orang; pilihan borongan berarti
 * sebagian mengerjakan tes yang tidak sesuai posisinya).
 */
const MASSAL_TAB: Record<
  TabLamaran,
  readonly (
    | 'LOLOS_CV'
    | 'TUNDA'
    | 'TIDAK_LOLOS'
    | 'KIRIM_TES'
    | 'KIRIM_HASIL'
    | 'KIRIM_PRESCREENING'
    | 'PINDAH_PSIKOTES'
    | 'PINDAH_INTERVIEW'
    | 'CADANGKAN_TES'
    | 'ATUR_JADWAL_MASSAL'
    | 'PINDAH_OFFERING'
  )[]
> = {
  // 'TUNDA' = "Cadangan" massal sejak 21 Oktober 2026 (aksi CADANGAN).
  BELUM_SCREENING: ['LOLOS_CV', 'TUNDA', 'TIDAK_LOLOS'],
  // Kirim form screening massal — lewat EMAIL. WhatsApp tetap satu per satu,
  // karena tombol kirim terakhirnya ditekan manusia.
  /**
   * Kirim link PSIKOTES boleh massal, dan sekarang di sinilah tempatnya —
   * pindah dari tab "Siap kirim tes" yang sudah tidak ada (29 Agustus 2026).
   *
   * Ini membalik aturan lama "pembuatan link tes tidak bisa massal", dan
   * sebabnya hilang bukan diabaikan: keberatannya dulu adalah pilihan
   * borongan membuat sebagian orang mengerjakan tes yang tidak sesuai
   * posisinya. Sekarang tidak ada pilihan borongan — tiap kandidat memakai
   * paket lowongannya sendiri, jadi dua belas orang bisa menerima dua belas
   * susunan tes yang berbeda dalam satu tindakan.
   */
  /**
   * "Pindahkan ke Interview" massal (23 September 2026, keputusan HRD):
   * memindahkan orangnya saja — TANPA tanggal dan TANPA surat. Jadwal interview
   * berbeda tiap orang, jadi satu tanggal yang dikenakan ke dua belas orang
   * berarti dua belas undangan untuk jam yang sama. Jadwalnya diisi satu per
   * satu di tab Interview, dan di situlah emailnya berangkat.
   */
  // 20 Oktober 2026: prescreening massal (email atau antrean WA).
  // 30 Oktober 2026 (keputusan 9g): HRD meninjau satu per satu, keputusannya
  // boleh massal — Loloskan ke Psikotes, Cadangkan, dan Tidak lolos, termasuk
  // yang sudah menjawab. Yang tidak memenuhi syarat dilewati beserta sebabnya;
  // server memeriksa aturan yang sama per kandidat.
  LOLOS_CV: ['KIRIM_PRESCREENING', 'PINDAH_PSIKOTES', 'TUNDA', 'TIDAK_LOLOS'],
  /**
   * Psikotes TIDAK punya tindakan massal, dan itu keputusan.
   *
   * Yang dikerjakan di tab ini meninjau hasil — dan meninjau borongan bukan
   * meninjau. Kalau tombolnya ada, dua belas orang bisa diputuskan sekaligus
   * tanpa satu pun angkanya dibaca.
   *
   * **`KIRIM_HASIL` adalah pengecualian, dan bukan pelanggaran** (16 September
   * 2026, keputusan HRD). Yang dilarang di atas adalah **memutuskan nasib
   * orang** tanpa membaca hasilnya. Mengirim hasil ke user departemen bukan
   * keputusan atas nasib siapa pun — yang membacanya justru user, dan HRD di
   * situ meneruskan. Keputusan lolos/tidak lolos tetap tidak punya tombol
   * massal di sini.
   *
   * Ikutannya yang diterima terang-terangan: yang tercentang dikirim tanpa satu
   * pun angkanya dibuka, padahal `PanelKirimUser` sengaja ditaruh di dalam
   * jendela "Tinjau hasil" karena mengirim diputuskan sesudah membaca. Panel
   * itu **tetap ada** — di sanalah pengiriman yang menuntut pertimbangan
   * dikerjakan.
   */
  // 20 Oktober 2026: "Kirim link psikotes" massal pindah ke sini, dan Tidak
  // lolos massal HANYA untuk yang belum mulai (aturan lama, tetap).
  // 9g (Tahap 3 rencana 9i): keputusan atas hasil tes juga massal — aturan,
  // tombol, dan route DECIDE sama dengan Tinjau hasil.
  PSIKOTES: ['KIRIM_TES', 'PINDAH_INTERVIEW', 'CADANGKAN_TES', 'TIDAK_LOLOS', 'KIRIM_HASIL'],
  TES_TEKNIS: ['KIRIM_TES'],
  /**
   * Undangan interview boleh dikirim massal — TAPI jadwalnya tidak.
   *
   * Jamnya berbeda-beda tiap orang, jadi menjadwalkan memang satu per satu.
   * Yang bisa diborong pengirimannya: HRD menjadwalkan semua orang dulu
   * (simpan tanpa kirim), lalu mengirimkan undangannya sekaligus dari sini.
   */
  // 9j butir 3 (Tahap 4): Atur jadwal & kirim undangan · Pindahkan ke Offering ·
  // Cadangkan · Tidak lolos. "Kirim undangan interview" massal yang lama
  // dilebur ke jendela jadwal massal (Tahap 5).
  INTERVIEW: ['ATUR_JADWAL_MASSAL', 'PINDAH_OFFERING', 'TUNDA', 'TIDAK_LOLOS'],
  OFFERING: [],
  BERGABUNG: [],
  MENGUNDURKAN_DIRI: [],
  // Gabungan tindakan massal tab Cadangan dan Tunda yang lama — "Tandai lolos
  // CV" ikut karena tab ini sekarang juga memuat yang ditunda di tahap CV.
  CADANGAN: ['LOLOS_CV', 'TIDAK_LOLOS'],
  TIDAK_LOLOS: [],
};

/**
 * Warna lencana per sumber. **Tulisannya** dari `LABEL_SUMBER`, bukan disalin
 * ke sini — dua daftar untuk satu hal pasti berselisih begitu ada saluran baru,
 * dan yang menyimpang muncul sebagai lencana bertulisan lama di satu layar saja.
 *
 * Semuanya NETRAL sejak 20 Oktober 2026. Warna merek tiap saluran (indigo,
 * biru) melanggar larangan biru di mockup Oktober, dan amber/hijau di sini
 * terbaca sebagai status — padahal sumber bukan keadaan yang menuntut apa pun.
 * Yang membedakan sumber adalah tulisannya. Peta ini tetap `Record` supaya
 * saluran baru gagal di typecheck, bukan tampil tanpa lencana.
 */
const warnaSumber: Record<SumberLamaran, string> = {
  EMAIL: KELAS_LENCANA.netral,
  REFERENSI: KELAS_LENCANA.netral,
  GLINTS: KELAS_LENCANA.netral,
  JOBSTREET: KELAS_LENCANA.netral,
  PINTARNYA: KELAS_LENCANA.netral,
  LINKEDIN: KELAS_LENCANA.netral,
  LAINNYA: KELAS_LENCANA.netral,
  MANUAL: KELAS_LENCANA.netral,
};

export default function LamaranList({
  items,
  sekarangMs,
  posisiTersedia,
  lowongan,
  penolakanMenyala,
  totalLamaran,
  jumlahTab,
  perluTinjauTab,
  tab,
  ukuranHalaman,
  halaman,
  urutKotak,
  posisiDipilih,
  cariDipilih,
  berjalanDitutup,
  sesiTanpaLamaran,
  gandaCocok,
  dibukaTerakhir,
  urutDibuka,
  perKeadaan,
  keadaanDipilih,
  perLencana = null,
  lencanaDipilih = null,
  perAlasan,
  alasanDipilih,
  adminSaya = false,
  sorot,
  dariTab,
}: {
  /** Pengguna ini admin — Ubah tes (aksi `SESUAIKAN_TES`) khusus admin (9i C7). */
  adminSaya?: boolean;
  /** Jam server saat halaman disusun (BUG-030) — dasar "diam N hari" & "dibuka hari ini". */
  sekarangMs: number;
  items: LamaranItem[];
  /**
   * Nama lowongan yang masih dibuka, untuk usulan pada kotak posisi.
   *
   * Ini bagian yang membereskan "AI Specialist" versus "Ai specialist":
   * ketikannya tetap bebas — lowongan baru memang muncul kapan saja — tapi
   * dengan usulan di depan mata, orang cenderung memilih daripada mengetik
   * ulang. Sisanya diselesaikan pencocokan di server, yang mengabaikan
   * besar-kecil huruf dan spasi berlebih.
   */
  posisiTersedia: string[];
  /**
   * Seluruh lowongan beserta naskah, form, dan paket tesnya.
   *
   * Sampai ke layar utuh, bukan dibaca per permintaan, supaya jendela
   * "Tandai lolos CV" bisa menampilkan akibat pilihannya **sebelum**
   * tombolnya ditekan. Menetapkan lowongan yang salah tidak memunculkan
   * error — yang terjadi adalah orangnya menerima form yang bukan untuk
   * posisinya, dan itu baru ketahuan kalau ada yang membandingkan.
   */
  lowongan: LowonganPilihan[];
  /**
   * Apakah surat penolakan sedang menyala.
   *
   * Wajib sampai ke layar ini: menandai "tidak lolos" berubah dari tindakan
   * internal jadi tindakan yang mengirim surat ke orang, dan surat tidak bisa
   * ditarik kembali. HRD harus tahu mana yang sedang berlaku SEBELUM menekan,
   * bukan sesudah.
   */
  penolakanMenyala: boolean;
  /**
   * Jumlah seluruh lamaran di database.
   *
   * Dipakai PEMERIKSAAN DIRI, bukan lagi untuk mengumumkan batas — batasnya
   * sudah tidak ada. Jumlah seluruh angka tab wajib sama dengan angka ini;
   * kalau meleset, ada lamaran yang tidak terhitung di tab mana pun.
   */
  totalLamaran: number;

  /**
   * Angka tiap tab, dan berapa di tiap tab yang menunggu HRD.
   *
   * KEDUANYA dari server, dan layar tidak menghitung apa pun sendiri lagi
   * (11 September 2026). Sejak barisnya diambil per halaman, yang ada di
   * browser cuma satu halaman satu tab — menghitung dari situ berarti seluruh
   * angka berhenti di 20, dan titik hijau padam untuk pekerjaan yang sebenarnya
   * masih menumpuk di halaman berikutnya.
   *
   * Dihitung  dari kolom ringkas SELURUH lamaran, lewat
   *  yang sama dengan yang menggambar tiap baris. Angkanya
   * tidak bisa lagi kurang karena ada batas yang kena — tidak ada lagi batas
   * yang bisa kena.
   */
  jumlahTab: Record<TabLamaran, number>;
  perluTinjauTab: Record<TabLamaran, number>;

  /**
   * Tab yang sedang dibuka — dari ALAMAT, bukan state browser.
   *
   * Pindahnya (11 September 2026) yang membuat pengambilan per halaman mungkin
   * sama sekali: selama tab cuma diketahui browser, server tidak punya cara tahu
   * baris mana yang perlu diambil, jadi ia terpaksa mengirim semuanya.
   *
   * Yang ditukar disebutkan ke HRD sebelum dikerjakan: berpindah tab jadi
   * berpindah halaman. Tabnya digambar sebagai TAUTAN supaya halaman tujuannya
   * disiapkan lebih dulu begitu tetikus mendekat.
   */
  tab: TabLamaran;
  /** Berapa baris per halaman, dari alamat. Jadi bawaan pemilih 20/50/100. */
  ukuranHalaman: 20 | 50 | 100;
  /** Halaman keberapa yang sedang dibuka, mulai dari 1. */
  halaman: number;
  /** Urutan baris kotak masuk yang sedang berlaku. */
  urutKotak: 'baru' | 'lama';
  /**
   * Saringan posisi yang sedang berlaku, dari alamat `?posisi=` — id lowongan,
   * `POSISI_BELUM_DIPETAKAN`, atau null (semua posisi). Sudah diperiksa server;
   * angka tab dan isi halaman yang diterima layar ini SUDAH tersaring.
   */
  posisiDipilih: string | null;
  /** Pencarian yang BERLAKU (F1) — dirapikan server; null = tidak mencari. */
  cariDipilih: string | null;
  /**
   * Kandidat yang masih berjalan pada lowongan DITUTUP (M1) — angka butir
   * "Lowongan ditutup (N kandidat)" di ujung saringan posisi. Nol = butirnya
   * tidak ditampilkan (kecuali sedang dipilih).
   */
  berjalanDitutup: number;
  /** Kapan akun ini terakhir membuka CV-nya (ISO), per id lamaran di halaman ini. */
  dibukaTerakhir: Record<string, string>;
  /** Urutan menurut CV dibuka yang sedang berlaku — hanya tab Lolos CV; null = bawaan. */
  urutDibuka: 'baru' | 'lama' | null;
  /**
   * Angka tiap keadaan di tab ini — untuk chip saringan Lolos CV & Psikotes
   * (20 Oktober 2026). Dihitung server dari baris yang sama dengan angka tab.
   * Null di tab yang tidak punya chip.
   */
  perKeadaan: Record<KeadaanBaris, number> | null;
  /** Chip keadaan yang sedang dipilih, dari alamat `?keadaan=`. */
  keadaanDipilih: KeadaanBaris | null;
  /** Tab "Psikotes & Tes teknis": angka per lencana (server) & chip lencana terpilih (`?lencana=`). */
  perLencana?: Record<LencanaPsikotes, number> | null;
  lencanaDipilih?: LencanaPsikotes | null;
  /** Angka per alasan tidak lolos (26 Oktober 2026) — tab Tidak lolos saja, dari server. */
  perAlasan: Record<SaringAlasan, number> | null;
  /** Saringan alasan yang sedang dipilih, dari alamat `?alasan=`. */
  alasanDipilih: SaringAlasan | null;
  /**
   * Sesi tes yang tidak punya lamaran sama sekali — dibuat langsung dari halaman
   * Kandidat. Orang-orang itu tidak muncul di halaman ini, dan itu harus
   * dikatakan, bukan dibiarkan sebagai angka yang kurang.
   */
  sesiTanpaLamaran: number;
  /** Lamaran GANDA yang cocok dengan pencarian (27 Nov 2026) — tidak punya tab, disebut di atas tabel. */
  gandaCocok: { id: string; nama: string; receivedAt: string; posisi: string | null; utama: { id: string; receivedAt: string } | null }[];
  /** Lamaran yang disorot sesudah lompatan `?ke=` (13 November 2026). */
  sorot: string | null;
  /** Tab asal lompatan — tautan "kembali". */
  dariTab: TabLamaran | null;
}) {
  const router = useRouter();

  // Optimasi #5: potongan JS jendela dimuat di LATAR saat peramban menganggur sesudah halaman
  // tampil, supaya pembukaan pertama tetap seketika. Gagal memuat diabaikan — jendelanya
  // tetap dimuat sendiri saat dibuka.
  useEffect(() => {
    const muat = () => {
      for (const f of Object.values(pemuatJendela)) void f().catch(() => {});
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(muat, { timeout: 4000 });
      return () => w.cancelIdleCallback?.(id);
    }
    const t = window.setTimeout(muat, 1500);
    return () => window.clearTimeout(t);
  }, []);
  /**
   * Tombol baris & kotak centang mati sampai halaman siap (17 November 2026, uji
   * klik di HP lambat). Halaman ini paling lama hidupnya (±4–5 dtk di HP murah):
   * klik tombol sebelum itu hilang tanpa tanda, dan centang tampak tercentang
   * tanpa masuk `pilih`, jadi bilah tindakan massal tidak muncul.
   */
  const siap = useSiap();
  /**
   * "Sedang memuat" (tabel pakem 9j): pindah tab, halaman, atau saringan
   * memuat ulang halaman dari server. Selama itu tabel menampilkan BARIS
   * KERANGKA setinggi baris biasa — kerangka tidak bergeser, yang berubah
   * hanya isinya. Padam sendiri begitu data baru tiba.
   */
  const [memuat, setMemuat] = useState(false);
  useEffect(() => setMemuat(false), [items]);
  // Jaring pengaman: alamat yang sama ditulis beda urutan tidak memuat apa pun.
  useEffect(() => {
    if (!memuat) return;
    const t = setTimeout(() => setMemuat(false), 15_000);
    return () => clearTimeout(t);
  }, [memuat]);
  const pindah = (alamat: string) => {
    if (typeof window !== 'undefined' && alamat === window.location.pathname + window.location.search) return;
    setMemuat(true);
    router.push(alamat);
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  /**
   * Lompatan ke lamaran lain dari email yang sama (13 November 2026).
   *
   * `?ke=` dibaca SERVER — ia mencari tab & halamannya lalu mengalihkan ke
   * alamat biasa dengan `sorot`. Di sini barisnya cuma digulir ke tengah dan
   * disorot beberapa detik, sekali per lompatan.
   */
  const alamatKe = (id: string, dari: TabLamaran) =>
    `/hrd/lamaran?ke=${encodeURIComponent(id)}&dari=${encodeURIComponent(dari)}`;
  const [sorotAktif, setSorotAktif] = useState<string | null>(null);
  const sudahDisorot = useRef<string | null>(null);
  useEffect(() => {
    if (!sorot || sudahDisorot.current === sorot) return;
    sudahDisorot.current = sorot;
    const el = document.getElementById(`lamaran-${sorot}`);
    if (el) {
      setSorotAktif(sorot);
      el.scrollIntoView({ block: 'center' });
    } else {
      setNotice(
        'Lamaran yang dituju tidak ada di halaman ini — mungkin baru saja pindah tahap. Muat ulang, atau cari namanya di tab lain.',
      );
    }
    const t = setTimeout(() => setSorotAktif(null), 6000);
    return () => clearTimeout(t);
  }, [sorot, items]);
  /** Ringkasan "dilewati" aksi massal — kotak AMBER, bukan merah (keputusan HRD 30 Oktober 2026, §8.2). */
  const [dilewati, setDilewati] = useState<string | null>(null);
  /**
   * Penegasan sebelum surat berangkat ke kandidat (8 September 2026, keputusan
   * HRD). SATU state untuk seluruh tombol di halaman ini, bukan satu per
   * tombol: yang ditulis ulang tiap tombol suatu hari ada satu yang tertinggal,
   * dan yang tertinggal itu mengirim surat tanpa bertanya.
   *
   * Isinya termasuk `jalankan` — tindakan yang ditunda sampai HRD menekan "Ya".
   */
  /** K4: penegasan "Tandai tidak hadir" (menyebut nama — menu ⋯ berdempetan antar baris). */
  const [tanyaTidakHadir, setTanyaTidakHadir] = useState<{ id: string; sid: string; nama: string } | null>(null);
  const [tanyaKirim, setTanyaKirim] = useState<{
    judul: string;
    jenisSurat: string;
    penerima: PenerimaSurat[];
    catatan?: React.ReactNode;
    labelLanjut?: string;
    jalankan: () => void;
  } | null>(null);

  /**
   * Satu lamaran jadi satu baris penerima di jendela penegasan.
   *
   * Alamat yang dipakai `applicantEmail` — yang sama dengan yang tampil di
   * tabel. Kalau namanya belum tercatat, alamatnya yang dipakai sebagai nama:
   * baris tanpa keterangan apa pun tidak bisa diperiksa siapa pun.
   */
  const penerimaDari = (it: LamaranItem): PenerimaSurat => ({
    nama: it.applicantName ?? it.applicantEmail,
    email: it.emailTujuan,
  });
  // `tab` sekarang PROP, dibaca server dari alamat halaman (?tab=…) — bukan
  // lagi state di sini. Lihat catatan pada propnya.
  //
  // Tautan dari corong di halaman Kandidat tetap bekerja seperti dulu: ia
  // memang sudah mengantar lewat `?tab=`, dan sekarang alamat itu yang jadi
  // satu-satunya sumbernya alih-alih cuma nilai pembuka.
  /** Baris yang tercentang untuk tindakan massal. Dikosongkan tiap ganti tab. */
  const [pilih, setPilih] = useState<string[]>([]);
  const [massalBusy, setMassalBusy] = useState<{ selesai: number; total: number } | null>(null);

  // Sejak 12 November 2026 kemajuan tindakan massal ada di notifikasi
  // (`mulaiLacak`), dan muat ulang ditanyakan di sana. Pindah halaman di dalam
  // aplikasi tidak menghentikannya, jadi tidak ditahan lagi.
  /**
   * Menu tindakan yang sedang terbuka, beserta letak tombolnya di layar.
   *
   * Letaknya ikut disimpan karena menunya digambar `position: fixed` di luar
   * tabel. Pembungkus tabel bergulir mendatar, dan wadah yang bergulir memotong
   * apa pun yang keluar dari batasnya — menu yang digambar di dalam sel akan
   * terpotong begitu isinya lebih tinggi daripada barisnya.
   */
  /**
   * Berapa baris yang ditampilkan per tab (permintaan HRD, 11 September 2026).
   *
   * **Bawaannya 20**, dan itu bukan angka asal: tabel yang membuka dengan dua
   * ratus baris membuat halaman ini berat dibuka setiap pagi, sementara yang
   * dikerjakan orang hampir selalu beberapa baris teratas.
   *
   * Pilihannya ukuran SATU MUATAN, bukan batas keras — tombol "Tampilkan lebih
   * banyak" menambah satu muatan lagi. Tanpa itu, tab "Belum screening" yang
   * isinya 198 baris tidak akan pernah bisa dibaca sampai habis walau 100
   * dipilih, dan yang tertinggal tidak kelihatan dari mana pun. Itu persis
   * kekeliruan yang baru saja dibetulkan pada `BATAS_BARU`.
   */
  const [barisMaks, setBarisMaks] = useState<20 | 50 | 100>(ukuranHalaman);
  /** `bawah`: menu dibuka KE ATAS (putaran 7) — jarak dari tepi bawah layar. */
  const [menuFor, setMenuFor] = useState<{ id: string; x: number; y: number; bawah?: number } | null>(null);
  /** Menu yang sedang tergambar & tombol yang membukanya — lihat `tutup()`. */
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pemicuRef = useRef<HTMLButtonElement | null>(null);

  /**
   * Menempelkan menu ⋯ ke tombol yang membukanya (putaran 3, 20 November 2026).
   *
   * Dulu letaknya ditebak SEKALI saat klik: "buka ke atas kalau sisa layar di
   * bawah < 280px", tanpa tahu tinggi menunya. Menu tiga kelompok setinggi
   * ±400px yang dibuka ke atas dari baris ke-4 merentang sampai baris pertama —
   * tepi atasnya (yang dibaca mata) jatuh di baris lain, dan terbaca sebagai
   * menu orang lain. Ditambah T057: klik ⋯ bisa menggulir tabel (peramban
   * membawa tombol ke dalam pandangan), sementara menunya tetap di koordinat
   * sebelum gulir.
   *
   * Sekarang diukur SESUDAH menunya tergambar: tinggi menu sebenarnya + letak
   * tombol saat itu. Ke bawah kalau muat; ke atas hanya kalau di bawah tidak
   * muat DAN di atas lebih lega. Ditulis langsung ke `style` elemennya (bukan
   * state) — React tidak menyentuh kunci gaya yang tidak pernah ia tulis.
   */
  const tempelMenu = useCallback(() => {
    const m = menuRef.current;
    const p = pemicuRef.current;
    if (!m || !p) return;
    const r = p.getBoundingClientRect();
    const tinggi = m.scrollHeight;
    const ruangBawah = window.innerHeight - r.bottom - 12;
    const ruangAtas = r.top - 12;
    const keAtas = tinggi > ruangBawah && ruangAtas > ruangBawah;
    m.style.left = `${Math.max(8, Math.min(r.right - 264, window.innerWidth - 272))}px`;
    if (keAtas) {
      m.style.top = '';
      m.style.bottom = `${window.innerHeight - r.top + 4}px`;
      m.style.maxHeight = `${Math.max(120, ruangAtas)}px`;
    } else {
      m.style.bottom = '';
      m.style.top = `${r.bottom + 4}px`;
      m.style.maxHeight = `${Math.max(120, ruangBawah)}px`;
    }
  }, []);
  useLayoutEffect(() => {
    if (menuFor) tempelMenu();
  }, [menuFor, tempelMenu]);

  /**
   * Menu ditutup saat menekan di luar, menekan Esc, atau menggulir.
   *
   * Menggulir ikut menutup karena letaknya dicatat SEKALI saat dibuka: kalau
   * halamannya digulir sementara menunya terbuka, menu itu tinggal menggantung
   * di tempat lamanya, jauh dari baris yang dimaksudnya — dan yang menekannya
   * mengira sedang menindak orang yang salah.
   */
  useEffect(() => {
    if (!menuFor) return;

    /**
     * Penekanan DI DALAM menu tidak boleh menutupnya.
     *
     * Diperiksa lewat `contains`, bukan `stopPropagation` di komponennya.
     * Sebabnya bukan selera — ini bug yang sempat terjadi (29 Agustus 2026) dan
     * membuat SELURUH tombol di menu tidak bekerja sama sekali:
     *
     * Penutup ini dipasang di `window` pada fase CAPTURE, sedangkan React
     * memasang penanganannya di akar dokumen. Jadi penutup ini selalu berjalan
     * LEBIH DULU daripada `onMouseDown` mana pun di dalam menu —
     * `stopPropagation` di sana tidak akan pernah sempat menahannya. Menunya
     * lenyap saat tombolnya baru ditekan, tombolnya hilang dari halaman, dan
     * peristiwa `click`-nya tidak pernah sampai ke mana-mana.
     *
     * Tombol pembuka menu ikut dikecualikan supaya penekanan keduanya kembali
     * menutup menu, bukan menutup lalu membukanya lagi seketika.
     */
    const tutup = (e?: Event) => {
      const t = e?.target;
      if (t instanceof Node && (menuRef.current?.contains(t) || pemicuRef.current?.contains(t))) {
        return;
      }
      setMenuFor(null);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuFor(null);
    };
    /**
     * T057: klik ⋯ bisa ikut menggulir tabel (peramban membawa tombol yang
     * ditekan ke dalam pandangan). Gulir dalam 300 ms pertama sesudah menu
     * terbuka adalah akibat klik itu sendiri, bukan HRD yang menggulir — tidak
     * menutup menu.
     */
    const dibukaPada = Date.now();
    const gulir = (e: Event) => {
      // Gulir akibat klik ⋯ sendiri: menunya ikut dipindah ke letak tombol yang
      // baru, bukan dibiarkan di koordinat lama (sebab bug menu "lepas" baris).
      if (Date.now() - dibukaPada < 300) {
        tempelMenu();
        return;
      }
      tutup(e);
    };

    window.addEventListener('mousedown', tutup, true);
    window.addEventListener('keydown', esc);
    window.addEventListener('scroll', gulir, true);
    window.addEventListener('resize', tutup);
    return () => {
      window.removeEventListener('mousedown', tutup, true);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', gulir, true);
      window.removeEventListener('resize', tutup);
    };
  }, [menuFor, tempelMenu]);
  const [tolakFor, setTolakFor] = useState<string | null>(null);
  /**
   * Jendela "Rincian lamaran": lamaran mana yang sedang dibuka.
   *
   * Hampir seluruh isinya sudah ikut termuat bersama daftarnya — subjek dan
   * keterangan penariknya ada di `LamaranItem`. Satu pengecualian: ISI EMAIL
   * dibaca saat jendelanya dibuka (Optimasi V10/S11, 24 Oktober 2026). Dulu
   * isi email setiap baris ikut terkirim ke browser bersama daftarnya, padahal
   * hanya baris yang dibuka yang membacanya.
   */
  const [rincianFor, setRincianFor] = useState<string | null>(null);
  /** Jendela "Tandai sebagai ganda" (R-03, 27 Nov 2026). */
  const [gandaFor, setGandaFor] = useState<LamaranItem | null>(null);
  /** Calon utama yang terpilih lebih dulu (dari Riwayat lamaran di Detail kandidat). */
  const [gandaAwal, setGandaAwal] = useState<string | null>(null);
  /** Isi email jendela Rincian: null / id lain = sedang dimuat, 'GAGAL' = gagal dimuat. */
  const [isiEmail, setIsiEmail] = useState<{ id: string; isi: string | null | 'GAGAL' } | null>(null);
  useEffect(() => {
    if (!rincianFor) return;
    let batal = false;
    setIsiEmail(null);
    fetch(`/api/hrd/lamaran/${rincianFor}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { bodyText: string | null }) => {
        if (!batal) setIsiEmail({ id: rincianFor, isi: d.bodyText });
      })
      .catch(() => {
        if (!batal) setIsiEmail({ id: rincianFor, isi: 'GAGAL' });
      });
    return () => {
      batal = true;
    };
  }, [rincianFor]);
  /** Jendela Rincian sedang menampilkan formulir suntingnya, bukan bacaannya. */
  const [sunting, setSunting] = useState(false);
  /** Nomor WhatsApp dari formulir data diri yang diusulkan "Pakai nomor ini" (K-K). */
  const [teleponUsulan, setTeleponUsulan] = useState<string | null>(null);
  /** Nama dari formulir data diri yang diusulkan "Pakai nama dari formulir" (26 Oktober 2026). */
  const [namaUsulan, setNamaUsulan] = useState<string | null>(null);
  const [waFor, setWaFor] = useState<string | null>(null);
  const [waHari, setWaHari] = useState(7);
  /**
   * Lewat mana tautan ujian dikirim (29 Agustus 2026).
   *
   * Bawaannya WhatsApp — itulah perilaku panel ini sejak awal, dan pemanggil
   * lama tidak boleh berubah artinya karena pilihannya baru ditambahkan.
   */
  const [waLewat, setWaLewat] = useState<'EMAIL' | 'WA'>('WA');
  /**
   * Hasil penerbitan tautan screening.
   *
   * Tautannya HANYA ada di sini. Di database cuma sidiknya, jadi begitu panel
   * ditutup tautan itu tidak bisa ditampilkan lagi — hanya diterbitkan ulang.
   */
  const [waHasil, setWaHasil] = useState<{
    id: string;
    link: string;
    berlakuSampai: string;
    /** null = memang tidak diminta dikirim lewat email, bukan gagal. */
    email: HasilKirim | null;
  } | null>(null);
  // Naskahnya boleh disunting sebelum dikirim. Yang menekan kirim manusia, jadi
  // kalimatnya juga harus boleh disesuaikan manusia.
  const [waNaskah, setWaNaskah] = useState('');
  /**
   * Versi WhatsApp template "Tes teknis" (27 Oktober 2026) untuk panel tautan
   * ujian: dibaca saat tautannya terbit, satu dipilih acak, boleh diganti.
   */
  const [waVersi, setWaVersi] = useState<{ id: string; sebutan: string; isi: string }[]>([]);
  const [waVersiId, setWaVersiId] = useState<string | null>(null);

  /**
   * Angka pada tab — SELURUHNYA dari hitungan server (11 September 2026).
   *
   * Sebelum ini angkanya diturunkan dari baris yang benar-benar DIMUAT halaman,
   * jadi halaman wajib memuat semua orang hanya supaya angkanya benar. Begitu
   * jumlahnya melewati batas pemuatan, yang tidak termuat hilang dari angka
   * **tanpa satu pun error** — 300 sudah kena dan menelan 49 lamaran; 1000 akan
   * kena; 5000 juga. Menaikkannya cuma menunda.
   *
   * Sekarang menghitung dan menampilkan dipisah: `src/lib/hitung-tab.ts`
   * membaca beberapa kolom kecil untuk SELURUH lamaran (tanpa batas, tidak
   * pernah keluar dari server), lalu menjalankan `tahapLamaran()` yang sama
   * dengan yang menggambar tiap baris. Yang dimuat utuh cuma yang digambar.
   *
   * Jadi angka di tab TIDAK LAGI BISA KURANG karena ada batas yang kena. Kalau
   * tabelnya belum menampilkan semuanya, itu keadaan yang berbeda dan ada
   * kotaknya sendiri — lihat `prosesTerpotong`.
   *
   * Dibuktikan sebelum yang lama dilepas: kedua cara dijalankan berdampingan
   * dan dibandingkan per tab di layar ini, dan pada data sungguhan (847 lamaran)
   * keduanya sepakat. Batasnya juga sengaja diturunkan jadi 10 untuk memastikan
   * kotak pembandingnya memang bisa bicara — di situ cara lama kehilangan 28
   * orang, cara baru tidak satu pun.
   */
  const jumlah = (k: TabLamaran) => jumlahTab[k];
  /** F1: isi kotak cari (diketik), dan apakah sesudah mencari perlu lompat ke tab berisi hasil. */
  const [teksCari, setTeksCari] = useState(cariDipilih ?? '');
  useEffect(() => setTeksCari(cariDipilih ?? ''), [cariDipilih]);
  const lompatKeHasil = useRef(false);
  const totalHasilCari = TABS.reduce((n, t) => n + (jumlahTab[t] ?? 0), 0);
  useEffect(() => {
    if (!lompatKeHasil.current || !cariDipilih) return;
    lompatKeHasil.current = false;
    if ((jumlahTab[tab] ?? 0) > 0) return;
    const tujuan = TABS.find((t) => (jumlahTab[t] ?? 0) > 0);
    if (tujuan) pindah(alamatDengan({ tab: tujuan }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cariDipilih, jumlahTab, tab]);

  /**
   * PEMERIKSAAN DIRI: jumlah seluruh tab harus sama dengan jumlah lamaran.
   *
   * Ditambahkan 11 September 2026 atas kekhawatiran HRD — "jaga-jaga kalau tab
   * lain mengalami hal yang sama". Ini jawabannya, dan ia menjaga SELURUH tab
   * sekaligus, termasuk tab yang belum ada hari ini.
   *
   * Dasarnya satu hal yang sudah dikunci `npm run cek:tahap`: **setiap lamaran
   * jatuh ke TEPAT SATU tab.** Kalau itu benar, maka jumlah seluruh angka tab
   * pasti sama dengan jumlah lamaran yang tercatat. Kalau tidak sama, ada yang
   * tidak terhitung di mana pun — dan itulah bentuk kekeliruan yang selama ini
   * tidak pernah memunculkan error:
   *
   *   - batas pemuatan corong kena, barisnya tidak ikut dimuat
   *   - satu tab menghitung dari sumber yang tidak lengkap (persis yang terjadi
   *     pada "Tidak lolos", yang diisi kotak masuk DAN corong)
   *   - tab baru ditambahkan, dan angkanya lupa disambungkan
   *
   * Ketiganya muncul sebagai selisih di sini, tanpa perlu ada yang curiga lebih
   * dulu. Inilah yang tidak ada waktu batas 300 menyembunyikan 49 orang.
   */
  const jumlahSeluruhTab = TABS.reduce((n, k) => n + jumlah(k), 0);
  const selisihHitungan = totalLamaran - jumlahSeluruhTab;

  /**
   * Berapa orang di tab ini yang benar-benar menunggu HRD.
   *
   * Inilah yang menggantikan titik hijau tingkat tab. Pada tab gabungan,
   * angka utuhnya tidak lagi memberi tahu apa pun — "Psikotes 12" bisa berarti
   * dua belas orang masih mengerjakan (tidak ada kerjaan) atau dua belas hasil
   * menunggu dibaca (setengah hari kerja). Angka kedua ini yang membedakannya.
   */
  const perluTinjau = (k: TabLamaran) => perluTinjauTab[k];

  /**
   * Yang menuntut tindakan naik ke atas.
   *
   * Tanpa ini, penggabungan tab menyembunyikan pekerjaan: hasil yang sudah
   * masuk tenggelam di antara orang-orang yang tesnya masih berjalan, dan HRD
   * harus menggulir mencarinya. Urutan di dalam satu keadaan dibiarkan seperti
   * datangnya — sudah terurut tanggal dari server.
   */
  /**
   * Baris yang digambar — SUDAH satu halaman satu tab, dari server.
   *
   * Browser tidak lagi menyaring per tab, tidak mengurutkan, dan tidak memotong
   * halaman (11 September 2026). Ketiganya pindah ke server begitu tab tinggal
   * di alamat, dan itulah yang menghapus batas pemuatan terakhir: yang dikirim
   * ke browser tidak lagi bergantung pada berapa banyak kandidat yang ada.
   *
   * Memotongnya sekali lagi di sini persis kekeliruan yang dulu membuat tombol
   * "tampilkan lebih banyak" harus ditekan dua kali: server sudah mengirim
   * barisnya, browser masih menahannya.
   */
  const tampil = items;

  /**
   * Tab ini isinya KOTAK MASUK.
   *
   * Bedanya sekarang tinggal satu, dan cuma soal cara memotongnya: dua tab ini
   * dipotong SQL (bisa, karena tabnya ditentukan status saja — dikunci
   * `cek:tahap`), tab lain dipotong daftar id hasil `tahapLamaran()`. Keduanya
   * sama-sama satu halaman, sama-sama dari server.
   */
  const tabKotakMasuk = tab === 'BELUM_SCREENING' || tab === 'TIDAK_LOLOS';

  /** Menyusun alamat halaman dengan satu nilai diganti. */
  const alamatDengan = (ubah: {
    tab?: TabLamaran;
    hal?: number;
    ukuran?: 20 | 50 | 100;
    urut?: 'baru' | 'lama';
    /** `null` = hapus saringan (semua posisi). */
    posisi?: string | null;
    /** Pencarian (F1). `null` = hapus; ikut terbawa saat pindah tab, seperti posisi. */
    cari?: string | null;
    /** Urutan menurut CV dibuka, tab Lolos CV saja. `null` = urutan bawaan. */
    dibuka?: 'baru' | 'lama' | null;
    /** Chip keadaan (20 Oktober 2026). `null` = Semua. */
    keadaan?: KeadaanBaris | null;
    /** Chip lencana tab "Psikotes & Tes teknis" (9i Tahap 7). `null` = Semua. */
    lencana?: LencanaPsikotes | null;
    /** Saringan alasan tidak lolos (26 Oktober 2026). `null` = Semua. */
    alasan?: SaringAlasan | null;
  }) => {
    const q = new URLSearchParams();
    /**
     * Saringan posisi IKUT TERBAWA saat berpindah tab — berbeda dari nomor
     * halaman. HRD yang sedang mengerjakan satu lowongan menelusurinya dari tab
     * ke tab; saringan yang lepas tiap pindah tab membuatnya memilih ulang di
     * setiap tab, dan sekali lupa, tindakan massal mengenai lowongan lain.
     */
    const posisiTujuan = ubah.posisi === undefined ? posisiDipilih : ubah.posisi;
    if (posisiTujuan) q.set('posisi', posisiTujuan);
    const cariTujuan = ubah.cari === undefined ? cariDipilih : ubah.cari;
    if (cariTujuan) q.set('cari', cariTujuan);
    /**
     * Berpindah tab SELALU kembali ke halaman satu.
     *
     * Kalau nomor halamannya ikut terbawa, menekan tab yang isinya tiga baris
     * dari halaman lima mendarat di daftar kosong — dan yang melihatnya mengira
     * tab itu memang kosong.
     */
    const tabTujuan = ubah.tab ?? tab;
    const hal = ubah.tab && ubah.tab !== tab ? 1 : (ubah.hal ?? halaman);
    const ukuran = ubah.ukuran ?? barisMaks;
    const urut = ubah.urut ?? urutKotak;
    if (tabTujuan !== 'BELUM_SCREENING') q.set('tab', tabTujuan);
    if (hal > 1) q.set('hal', String(hal));
    if (ukuran !== 20) q.set('ukuran', String(ukuran));
    if (urut === 'lama') q.set('urut', 'lama');
    // Hanya berarti di tab Lolos CV, jadi tidak ikut terbawa ke tab lain.
    const dibuka = ubah.dibuka === undefined ? urutDibuka : ubah.dibuka;
    if (tabTujuan === 'LOLOS_CV' && dibuka) q.set('dibuka', dibuka);
    /**
     * Chip keadaan TIDAK terbawa ke tab lain, dan ikut lepas saat posisi
     * diganti: "Perlu ditinjau" di tab Psikotes tidak berarti apa pun di tab
     * Interview, dan saringan yang tertinggal membuat tab terbaca kosong.
     */
    const keadaanTujuan =
      ubah.keadaan !== undefined
        ? ubah.keadaan
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? null
          : keadaanDipilih;
    // Tab Interview juga bersaringan keadaan (9j Tahap 4) — dulu terlewat di sini,
    // jadi pilihannya tidak pernah sampai ke alamat dan tabelnya tetap "Semua"
    // (temuan uji Preview 20 November 2026).
    if (keadaanTujuan && ((TAB_BERCHIP as readonly string[]).includes(tabTujuan) || tabTujuan === 'INTERVIEW')) {
      q.set('keadaan', keadaanTujuan);
    }
    // Chip lencana: aturan yang sama — tab "Psikotes & Tes teknis" saja.
    const lencanaTujuan =
      ubah.lencana !== undefined
        ? ubah.lencana
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? null
          : lencanaDipilih;
    if (lencanaTujuan && tabTujuan === 'PSIKOTES') q.set('lencana', lencanaTujuan);
    // Saringan alasan: aturan yang sama dengan chip keadaan — tidak terbawa ke
    // tab lain, lepas saat posisi diganti.
    const alasanTujuan =
      ubah.alasan !== undefined
        ? ubah.alasan
        : (ubah.tab && ubah.tab !== tab) || ubah.posisi !== undefined || ubah.cari !== undefined
          ? null
          : alasanDipilih;
    if (alasanTujuan && tabTujuan === 'TIDAK_LOLOS') q.set('alasan', alasanTujuan);
    const teks = q.toString();
    return teks ? `/hrd/lamaran?${teks}` : '/hrd/lamaran';
  };

  /**
   * Berapa halaman seluruhnya — dari ANGKA TAB, dan sekarang itu benar.
   *
   * Sebelum baris tiap tab diambil per halaman, angka tab dan panjang daftar
   * bisa berbeda (angka dari database, daftar dari yang termuat), jadi jumlah
   * halaman terpaksa diturunkan dari panjang daftar. Sekarang keduanya memakai
   * daftar yang sama persis, jadi angka tab yang benar.
   *
   * Baris "sudah diproses" yang kebetulan jatuh ke dua tab kotak masuk ikut di
   * halaman PERTAMA saja dan sengaja tidak menambah jumlah halaman — jumlahnya
   * sedikit, dan kalau ikut dihitung halaman terakhir bisa kosong.
   */
  const jumlahDitampilkan =
    lencanaDipilih && perLencana
      ? perLencana[lencanaDipilih]
      : keadaanDipilih && perKeadaan
      ? perKeadaan[keadaanDipilih]
      : alasanDipilih && perAlasan
        ? perAlasan[alasanDipilih]
        : jumlah(tab);
  const totalHalaman = Math.max(1, Math.ceil(jumlahDitampilkan / barisMaks));

  /**
   * `tampil` yang dipakai SELURUH layar sesudah ini, termasuk "Pilih semua yang
   * ditampilkan" dan tindakan massalnya.
   *
   * Sengaja begitu: centangan yang ikut mengenai baris yang sedang tidak
   * terlihat adalah cara paling mudah mengirim surat ke orang yang tidak
   * diniatkan — aturan yang sama sudah lama berlaku untuk "Pilih semua".
   */
  const terpilih = tampil.filter((i) => pilih.includes(i.id));

  /**
   * Daftar tindakan satu baris — tombol UTAMA di sel Tindakan, sisanya di menu ⋯.
   *
   * Bentuk ini mengikuti mockup Oktober 2026: satu tombol utama langsung di
   * baris, plus tombol ⋯ untuk sisanya. Sebelumnya (29 Agustus 2026) SEMUA
   * tindakan dikumpulkan di satu menu "Tindakan ▾" — alasannya waktu itu
   * deretan tombol yang panjangnya berbeda-beda membuat kolom terakhir berhenti
   * di tempat yang berlainan. Satu tombol + ⋯ tetap menjawab itu: lebarnya
   * hampir sama di tiap baris, dan tindakan utama tidak lagi butuh dua klik.
   *
   * Yang "utama" adalah tombol yang SEBELUMNYA berlatar penuh di menu — "satu
   * tab, satu tindakan utama" tidak berubah. Kalau dalam satu keadaan ada lebih
   * dari satu yang utama, yang PERTAMA menurut urutan di bawah yang naik ke
   * baris; sisanya tetap di menu. Kalau tidak ada satu pun, baris cuma berisi ⋯.
   *
   * Setiap butir menyimpan `gambar(kelas)`, bukan elemen jadi: tombol yang sama
   * digambar sebagai Tombol di baris atau sebagai butir menu, dan kelasnya
   * ditentukan tempatnya. Syarat dan penangan tiap tombol disalin APA ADANYA
   * dari menu lama.
   *
   * Aturan lamanya tetap: izin dari TAB diperiksa `bolehDiTab`, dan syarat
   * keadaan lamarannya diperiksa terpisah di tiap tombol. Keduanya harus
   * sama-sama terpenuhi — tombol yang muncul di tempat yang salah DIPAKAI di
   * tempat yang salah.
   */
  /** Penegasan "Kirim ulang undangan tes" — dipanggil jendela Link tes (sama dengan butir lama). */
  function tanyaKirimUlang(it: LamaranItem) {
    setTanyaKirim({
              judul: 'Kirim ulang undangan tes?',
              // P4 (24 November 2026): bunyi suratnya dipilih server dengan
              // `tinggalTesTeknis()` — penegasannya menyebut surat yang SAMA.
              jenisSurat: it.tinggalTesTeknis ? 'undangan tes teknis' : 'undangan psikotes',
              penerima: [penerimaDari(it)],
              catatan: (
                <>
                  <strong>Linknya tetap yang lama</strong>, tidak ada link baru. Surat dikirim ke
                  alamat yang tercatat sekarang, termasuk yang baru dibetulkan lewat “Detail kandidat → Edit”.
                  {it.riwayatUndangan && (
                    <span className="mt-1 block">
                      Undangan sudah dikirim {it.riwayatUndangan.kali} kali.
                      {it.riwayatUndangan.terakhir && ` Terakhir ${tanggalJamWib(it.riwayatUndangan.terakhir)} WIB.`}
                    </span>
                  )}
                </>
              ),
              jalankan: () => void kirimUlangUndangan(it),
            });
  }

  function tindakanBaris(it: LamaranItem): ButirTindakan[] {
    const sedang = busy === it.id;
    const bolehDiTab = (t: Tindakan) => TINDAKAN_TAB[it.tab].includes(t);
    const daftar: ButirTindakan[] = [];
    const tambah = (
      kunci: string,
      utama: boolean,
      gambar: (kelas: string) => React.ReactNode,
      nada: ButirTindakan['nada'] = 'biasa',
      grup: ButirTindakan['grup'] = 'lain',
    ) => daftar.push({ kunci, utama, nada, grup, gambar });

    /* Tulisan tindakan utama mengikuti tabnya, bukan satu kata "Buka sesinya"
       untuk tujuh keadaan yang berbeda: tombol yang tidak menyebut apa yang
       akan dikerjakan bikin orang membukanya sekadar untuk memeriksa, lalu
       menutupnya lagi. */

    /**
     * "Tinjau" ADA DI SETIAP TAHAP sejak psikotes (29 Agustus 2026), bukan
     * cuma di tab Psikotes.
     *
     * Jendela yang dibukanya memang menumpuk sendiri: tabnya bertambah
     * mengikuti sejauh mana orangnya sudah berjalan — Hasil form, Ujian tulis,
     * lalu satu tab per test. Jadi menjadwalkan interview, mencatat hasilnya,
     * dan menyiapkan penawaran semuanya bisa dikerjakan sambil membaca apa yang
     * sudah dikumpulkan orang itu.
     *
     * UTAMA HANYA di tab Psikotes, tempat meninjau memang tindakan utamanya. Di
     * tab lain ia tombol pendamping — dua tombol utama berdampingan membuat
     * orang menekan yang mana saja.
     */
    // Lembar Kandidat: kandidat tanpa psikotes tetap bisa dibuka kalau sudah
    // ada penilai — tab Penilaian interview-lah isinya.
    const adaPenilai = (it.penilaian?.total ?? 0) > 0;
    /**
     * TAB INTERVIEW (9j butir 2, Tahap 4 rencana 9j). Tombol utama per keadaan:
     * Belum dijadwalkan → "Atur jadwal & kirim"; Terjadwal / Tidak hadir →
     * "Jadwalkan ulang"; Perlu keputusan → "Tinjau hasil". Menu ⋯: Tinjau hasil ·
     * Kirim ulang undangan · Tandai tidak hadir, lalu keputusan, lalu Detail.
     *
     * Sementara (sampai Tahap 5–6): "Jadwalkan ulang" membuka jendela jadwal yang
     * ada, dan "Kirim ulang undangan" jendela kirim undangan (email) yang ada.
     */
    if (it.tab === 'INTERVIEW') {
      const k = it.keadaan;
      if (it.testSessionId && bolehDiTab('ATUR_JADWAL') && k !== 'PERLU_KEPUTUSAN') {
        tambah('ATUR_JADWAL', true, (kelas) => (
          <button onClick={() =>
              it.sesudahTes?.interviewAt
                ? setUlangFor(it)
                : setJadwalBaru({ sasaran: [{ id: it.testSessionId!, dari: 'sesi', nama: it.applicantName ?? it.applicantEmail }], posisi: posisiDari(it) })
            } disabled={sedang} className={kelas}>
            {it.sesudahTes?.interviewAt ? 'Jadwalkan ulang' : 'Atur jadwal & kirim'}
          </button>
        ));
      }
      // Tinjau hasil selalu ada di Interview — di sanalah penilaian penilai
      // dibaca dan (Tahap 7) keputusannya diambil, walau tanpa psikotes.
      if (it.testSessionId && bolehDiTab('TINJAU_HASIL')) {
        tambah('TINJAU_HASIL', k === 'PERLU_KEPUTUSAN', (kelas) => (
          <button onClick={() => bukaHasil(it.testSessionId!, it.tab, true)} className={kelas}>
            Tinjau hasil
          </button>
        ));
      }
      if (it.testSessionId && it.sesudahTes?.interviewAt && bolehDiTab('KIRIM_ULANG_INTERVIEW')) {
        tambah('KIRIM_ULANG_INTERVIEW', false, (kelas) => (
          <button onClick={() => setKirimUlangFor(it)} disabled={sedang} className={kelas}>
            Kirim ulang undangan
          </button>
        ));
      }
      // Tanda tidak hadir (jawaban benturan 5 & 7): hanya sesudah jam mulai.
      // Yang belum boleh TETAP tampil, mati, beserta sebabnya — pola Tidak lolos.
      if (it.testSessionId && it.interview && bolehDiTab('TANDA_TIDAK_HADIR')) {
        const sid = it.testSessionId;
        if (k === 'TIDAK_HADIR') {
          tambah('TANDA_TIDAK_HADIR', false, (kelas) => (
            <button
              onClick={() =>
                void aksiSesi(it.id, sid, { action: 'HAPUS_TIDAK_HADIR' }, 'Tanda tidak hadir dihapus.')
              }
              disabled={sedang}
              className={kelas}
            >
              Hapus tanda tidak hadir
            </button>
          ));
        } else {
          const b = it.interview.tandaiTidakHadir;
          tambah('TANDA_TIDAK_HADIR', false, (kelas) =>
            b.boleh ? (
              <button
                onClick={() => {
                  // K4 (20 November 2026): satu klik di menu dulu langsung menandai.
                  // Penegasan menyebut NAMA orangnya — menu ⋯ berdempetan antar baris.
                  // Putaran 5: Penegasan bergaya jendela, bukan window.confirm bawaan.
                  setTanyaTidakHadir({ id: it.id, sid, nama: it.applicantName ?? it.applicantEmail ?? 'kandidat' });
                }}
                disabled={sedang}
                className={kelas}
              >
                Tandai tidak hadir
              </button>
            ) : (
              <button disabled title={b.sebab} className={kelas}>
                Tandai tidak hadir
                <span className="mt-0.5 block text-label font-normal text-tinta-redup">{b.sebab}</span>
              </button>
            ),
          );
        }
      }
    }
    if (it.tab !== 'INTERVIEW' && it.testSessionId && (!it.tanpaTes || adaPenilai) && bolehDiTab('TINJAU_HASIL')) {
      // T063: link kedaluwarsa tanpa satu tes pun selesai — tidak ada hasil untuk
      // ditinjau; tombol utamanya "Perpanjang link".
      const kedaluwarsaKosong = it.keadaan === 'KEDALUWARSA' && it.tesSelesai === 0;
      // B5 (25 November 2026): tes teknis LAMA sudah dijawab dan menunggu
      // keputusan — ini tindakan utamanya, bukan "hasil sebelumnya". Jendelanya
      // terbuka di tab Tes teknis (TinjauHasilTes, tahap TES_TEKNIS + ujianId).
      const tesTeknisLama = tesTeknisLamaMenungguKeputusan({
        tab: it.tab,
        ujianStatus: it.ujian?.status ?? null,
        alurGabung: it.alurGabung,
      });
      const utamaHasil = (it.tab === 'PSIKOTES' && it.keadaan !== 'LINK_BARU_BELUM_DIKIRIM' && !kedaluwarsaKosong) || tesTeknisLama;
      tambah('TINJAU_HASIL', utamaHasil, (kelas) => (
        <button onClick={() => bukaHasil(it.testSessionId!, it.tab, false)} className={kelas}>
          {it.tab === 'PSIKOTES' || tesTeknisLama ? 'Tinjau hasil' : 'Tinjau hasil sebelumnya'}
        </button>
      ));
    }
    if (it.testSessionId && bolehDiTab('BUKA_SESI')) {
      // PENJADWALAN ikut jadi tombol sekunder sejak tab itu punya tombol
      // utamanya sendiri. Penjadwalan sudah punya jendela sendiri, jadi tautan
      // ini tinggal jadi jalan ke halaman sesi — dua tombol bertuliskan sama
      // persis di satu baris membuat orang menekan yang mana saja.
      tambah(
        'BUKA_SESI',
        !(it.tab === 'MENGUNDURKAN_DIRI' || it.tab === 'PSIKOTES'),
        (kelas) =>
          // UX5 (20 November 2026): penawaran yang BELUM tercatat disiapkan di
          // jendela, bukan di halaman sesi — antrean tab Offering tidak hilang.
          // "Catat jawaban" & "Catat masuk kerja" tetap ke halaman sesi (tepat di
          // panelnya). Putaran 3: "Catat jawaban" juga jendela — nilai lama
          // penawaran (posisi, gaji, catatan) kini ikut dimuat di baris, jadi
          // jendelanya tidak berangkat kosong dan tidak menghapus apa pun.
          it.tab === 'OFFERING' && it.sesudahTes?.offerStatus !== 'ACCEPTED' ? (
            <button type="button" onClick={() => setPenawaranFor(it)} className={kelas}>
              {it.sesudahTes?.offerStatus ? 'Catat jawaban' : 'Siapkan penawaran'}
            </button>
          ) : (
          <Link
            href={`/hrd/sessions/${it.testSessionId}?dari=lamaran${it.tab === 'OFFERING' ? '#tahapan' : ''}`}
            className={kelas}
          >
            {it.tab === 'OFFERING'
                  ? // Tab Offering memuat penawaran yang masih ditunggu
                    // jawabannya DAN yang sudah diterima. Tulisannya mengikuti
                    // mana yang sedang dilihat — tombol yang menyuruh "catat
                    // jawaban" pada orang yang sudah menjawab membuat orang
                    // mengira ada yang terlewat.
                    it.sesudahTes?.offerStatus === 'ACCEPTED'
                    ? 'Catat masuk kerja'
                    : 'Catat jawaban' // dipendekkan (tabel pakem 9j): lebar kolom Tindakan dihitung dari tombol terpanjang
                  : 'Buka sesinya'}
          </Link>
          ),
      );
    }
    // H11 (20 November 2026): "Tambah waktu" sudah lama ada di halaman sesi
    // (`grantExtraTime`), tapi tidak ada jalan yang terlihat dari tab Psikotes.
    // Butir ini cuma membuka halaman sesi TEPAT di daftar tesnya; aturannya
    // (tes mana boleh ditambah, CFIT/Kraepelin tidak) tetap di sana dan di server.
    if (it.tab === 'PSIKOTES' && it.testSessionId && it.tesDimulai && it.tesSelesai < it.tesTotal) {
      tambah('TAMBAH_WAKTU', false, (kelas) => (
        <Link href={`/hrd/sessions/${it.testSessionId}?dari=lamaran#tambah-waktu`} className={kelas}>
          Tambah waktu tes…
        </Link>
      ));
    }
    /* Tombolnya TIDAK disembunyikan walau nanti ditolak. Alasan penolakannya —
       tes mana yang sudah dikerjakan, sesi yang ternyata dibatalkan — justru
       yang perlu dibaca HRD, dan menyembunyikan tombolnya hanya menyembunyikan
       keterangan itu. Yang menjaga tetap server. */
    // Perpanjang link (9h butir 1, 30 Oktober 2026) — menggantikan "Buka
    // kembali": link aktif DAN kedaluwarsa, selama kandidat belum selesai.
    // Server yang menjaga (`perpanjangSesi()`); jendelanya menyebut sebabnya.
    /* "Link tes…" (mockup M-04, 27 Nov 2026) — SATU butir menggantikan Perpanjang
       link · Salin link · Kirim ulang undangan. Syarat tiap bagiannya sama persis
       dengan butir lamanya; jendelanya hanya menampilkan bagian yang berlaku. */
    const linkMenunggu = (it.keadaan === 'MENUNGGU_KANDIDAT' || it.keadaan === 'SURAT_TERTAHAN' || it.keadaan === 'KEDALUWARSA' || it.keadaan === 'LINK_BARU_BELUM_DIKIRIM');
    const bolehPerpanjangLink =
      Boolean(it.testSessionId) && bolehDiTab('PERPANJANG') && it.tab !== 'TES_TEKNIS' && linkMenunggu;
    const bolehSalinLink = Boolean(it.testSessionId) && bolehDiTab('LIHAT_LINK') && linkMenunggu;
    const bolehKirimUlangLink =
      Boolean(it.testSessionId) && it.undanganPernahDikirim && it.keadaan !== 'LINK_BARU_BELUM_DIKIRIM' && bolehDiTab('KIRIM_ULANG');
    if (bolehPerpanjangLink || bolehSalinLink || bolehKirimUlangLink) {
      tambah('LINK_TES', it.keadaan === 'KEDALUWARSA', (kelas) => (
        <button
          onClick={() => setLinkTesFor({ it, perpanjang: bolehPerpanjangLink, kirimUlang: bolehKirimUlangLink })}
          disabled={busy === `ulang-${it.id}`}
          className={kelas}
        >
          {busy === `ulang-${it.id}` ? 'Mengirim…' : it.keadaan === 'KEDALUWARSA' ? 'Perpanjang link' : 'Link tes…'}
        </button>
      ));
    }
    /* Tes teknis (alur lama), belum pernah dikirimi tautan tes teknis (24 November
       2026, keputusan pemilik): tautan /s/ tes teknis tidak bisa diterbitkan lagi,
       jadi tes teknisnya ditambahkan ke link /t/ lama (psikotes tidak diulang),
       lalu jendela kirim tes teknis terbuka. Aturannya sama dengan server. */
    /* Tab Psikotes (24 November 2026 sore): sesi lama di lowongan bertes teknis —
       tombol yang sama, kandidat TIDAK dipindah ke tab Tes teknis (alur lama).
       Tombol utamanya tetap "Tinjau hasil" (hasil dibaca dulu); tombol ini juga ada
       di dalam Tinjau hasil, menggantikan "Pindahkan ke Tes teknis". */
    if (
      bolehDiTab('TAMBAH_TES_TEKNIS') &&
      (it.tab === 'PSIKOTES'
        ? it.tambahTesTeknisPsikotes
        : bolehTambahTesTeknis({
            tab: it.tab,
            adaSesi: Boolean(it.testSessionId),
            alurGabung: it.alurGabung,
            adaTautanUjian: it.ujian !== null,
            tesSelesai: it.tesSelesai,
          }).boleh)
    ) {
      tambah('TAMBAH_TES_TEKNIS', true, (kelas) => (
        <button
          onClick={() =>
            void act(it.id, { action: 'TAMBAH_TES_TEKNIS' }).then((j) => {
              if (!j) return;
              setKirimFor({ jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama: it.applicantName ?? it.applicantEmail } });
            })
          }
          disabled={sedang}
          className={kelas}
        >
          Tambahkan tes teknis ke link
        </button>
      ));
    }
    // Tes teknis (alur lama): tautan ujian yang belum dijawab. P3a (24 November
    // 2026): juga di Tidak lolos, untuk kandidat yang jatuh ke sana HANYA karena
    // tautannya kedaluwarsa (`perpanjangTeknisLama`, aturan yang sama dengan server).
    // Tulisannya "Perpanjang tautan tes teknis" (P2), beda dari Perpanjang link sesi.
    if (
      it.ujian &&
      it.ujian.status === 'MENUNGGU' &&
      ((it.tab === 'TES_TEKNIS' && bolehDiTab('PERPANJANG')) || it.perpanjangTeknisLama)
    ) {
      const u = it.ujian;
      tambah('PERPANJANG_TAUTAN_TEKNIS', it.keadaan === 'KEDALUWARSA' || it.perpanjangTeknisLama, (kelas) => (
        <button
          onClick={() =>
            setPerpanjangFor({
              sasaran: { jenis: 'TAUTAN', tautanId: u.id, sebutan: 'tautan tes teknis' },
              nama: it.applicantName ?? it.applicantEmail,
              tenggatLama: u.expiresAt,
            })
          }
          className={kelas}
        >
          Perpanjang tautan tes teknis
        </button>
      ));
    }
    /**
     * "Lihat link tes" — MENAMPILKAN ULANG yang sudah ada, tidak menerbitkan
     * yang baru (7 September 2026).
     *
     * BUKAN tindakan utama: yang dikerjakan di tab ini meninjau hasil dan
     * membuka sesi; menyalin link cuma dibutuhkan saat kandidat kehilangan
     * pesannya. Link tes tidak perlu muncul di layar lebih sering daripada yang
     * benar-benar dibutuhkan.
     */
    // Hanya selama linknya masih ditunggu kandidat — keadaan yang sama dengan
    // "Perpanjang link" (10 November 2026).
    /* Link diganti lewat Ganti link / Buat link baru (aksi `GANTI_LINK` /
       `RELINK`) dan yang baru belum sampai (H7c): inilah tindakan utamanya,
       membuka jendela kirim link BARU (`kirimLinkBaru()`). Lencana merahnya lepas sendiri begitu
       email terkirim atau WhatsApp dibuka. */
    if (it.testSessionId && it.keadaan === 'LINK_BARU_BELUM_DIKIRIM' && bolehDiTab('SESUAIKAN_TES')) {
      tambah('KIRIM_LINK_BARU', true, (kelas) => (
        <button
          onClick={() =>
            setKirimFor(kirimLinkBaru(it))
          }
          className={kelas}
        >
          Kirim link baru
        </button>
      ));
    }
    if (it.testSessionId && bolehDiTab('RELINK') && it.status === 'LINKED') {
      tambah('RELINK', false, (kelas) => (
        <button onClick={() => setRelinkFor(it)} className={kelas}>
          Buat link baru…
        </button>
      ));
    }
    // "Ubah tes" (12 November 2026, menggantikan "Sesuaikan tes"): khusus admin
    // (9i C7), link tetap sama, aturan PER TES — selama masih ada tes yang belum
    // selesai; tes yang sudah dimulai terkunci di jendelanya. Muncul untuk setiap sesi
    // yang masih bisa diubah, bukan hanya yang "tidak cocok" — tesnya sekarang
    // boleh disusun khusus. Server menolak selainnya.
    // T012 (keputusan pemilik 16 November 2026): sesi yang SEMUA tesnya selesai
    // boleh ditambah tes selama kandidat masih di tab Psikotes (belum diputuskan).
    const semuaSelesai = it.tesTotal > 0 && it.tesSelesai >= it.tesTotal;
    if (
      it.testSessionId &&
      adminSaya &&
      (semuaSelesai || it.keadaan !== 'KEDALUWARSA') &&
      bolehDiTab('SESUAIKAN_TES')
    ) {
      tambah('SESUAIKAN_TES', false, (kelas) => (
        <button onClick={() => sesuaikanTes(it)} className={kelas}>
          {semuaSelesai ? 'Tambah tes' : it.tesTidakCocok ? 'Ubah tes (beda dari paket lowongan)' : 'Ubah tes'}
        </button>
      ));
    }
    /**
     * "Kirim ulang undangan" — link yang SAMA, alamat yang terkini.
     *
     * Bukan tindakan utama: yang dikerjakan di tab ini meninjau hasil, dan
     * mengirim ulang cuma perlu saat suratnya tidak sampai. Yang membuatnya
     * perlu ada: alamat salah ketik yang domainnya benar diterima server email,
     * jadi kegagalannya tidak pernah muncul di "Surat belum terkirim".
     */
    // Putaran 4: selama link baru BELUM dikirim, "Kirim ulang undangan" tidak
    // ditawarkan — link lamanya sudah mati, dan tombol utamanya "Kirim link baru".
    /* PRESCREENING (20 Oktober 2026) — tab Lolos CV. Kirim → menunggu →
       tinjau. "Kirim ulang" menerbitkan tautan baru dan mematikan yang lama;
       yang kedaluwarsa dibuka kembali tanpa tautan baru. */
    if (bolehDiTab('TINJAU_PRESCREENING') && it.prescreening && it.keadaan === 'SIAP_DITINJAU') {
      tambah('TINJAU_PRESCREENING', true, (kelas) => (
        <button onClick={() => bukaTinjauan(it.prescreening!.id)} className={kelas}>
          Tinjau jawaban
        </button>
      ));
    }
    // Perpanjang link prescreening mode aplikasi (9h): aktif maupun kedaluwarsa,
    // selama belum dijawab. Tidak untuk mode WhatsApp (tidak ada link).
    if (
      bolehDiTab('PERPANJANG_PRE') &&
      it.prescreening &&
      !prescreeningLewatWa(it) &&
      it.prescreening.status === 'MENUNGGU'
    ) {
      const p = it.prescreening;
      tambah('PERPANJANG_PRE', it.keadaan === 'KEDALUWARSA', (kelas) => (
        <button
          onClick={() =>
            setPerpanjangFor({
              sasaran: { jenis: 'TAUTAN', tautanId: p.id, sebutan: 'tautan prescreening' },
              nama: it.applicantName ?? it.applicantEmail,
              tenggatLama: p.expiresAt,
            })
          }
          className={kelas}
        >
          Perpanjang link
        </button>
      ));
    }
    // "Salin link" prescreening mode aplikasi (10 November 2026) — syarat sama
    // dengan Perpanjang link; tenggat tidak disentuh, pembukaannya dicatat server.
    if (bolehDiTab('SALIN_PRE') && it.prescreening && !prescreeningLewatWa(it) && it.prescreening.status === 'MENUNGGU') {
      const p = it.prescreening;
      tambah('SALIN_PRE', false, (kelas) => (
        <button onClick={() => bukaJendelaLink(it, p.id)} className={kelas}>
          Salin link
        </button>
      ));
    }
    /* PRESCREENING LEWAT WHATSAPP (20 Oktober 2026, siang). Kandidat yang
       sudah memegang tautan aplikasi tetap mode aplikasi sampai diputuskan. */
    const lewatWa = prescreeningLewatWa(it);
    /* "Loloskan ke Psikotes" (keputusan 9g). Yang tercatat hanya keputusannya
       (jawaban WA tidak disimpan di aplikasi). Utama begitu WA-nya sudah
       dibuka; sebelum itu "Kirim prescreening" yang utama. Penegasannya sama
       dengan aksi massal — satu jendela, bedanya cuma jumlah kandidat. */
    if (bolehDiTab('PINDAH_PSIKOTES') && it.pindahPsikotes.boleh) {
      tambah('PINDAH_PSIKOTES', it.keadaan === 'MENUNGGU_WA', (kelas) => (
        <button onClick={() => setTanyaPindah([it.id])} disabled={sedang} className={kelas}>
          {labelPindah(it)}
        </button>
      ));
    }
    if (
      bolehDiTab('KIRIM_PRESCREENING') &&
      lewatWa &&
      !it.testSessionId &&
      !baruTerkirim.has(it.id) &&
      (it.keadaan === 'BELUM_DIKIRIM' || it.keadaan === 'MENUNGGU_WA')
    ) {
      tambah('KIRIM_PRESCREENING', it.keadaan === 'BELUM_DIKIRIM', (kelas) => (
        <button
          onClick={() => setKirimFor({ jenis: 'PRESCREENING_WA', ids: [it.id] })}
          disabled={sedang}
          className={kelas}
        >
          {it.keadaan === 'BELUM_DIKIRIM' ? 'Kirim prescreening' : 'Kirim lagi lewat WA'}
        </button>
      ));
    }
    if (
      bolehDiTab('KIRIM_PRESCREENING') &&
      !lewatWa &&
      !it.testSessionId &&
      (it.keadaan === 'BELUM_DIKIRIM' || it.keadaan === 'MENUNGGU_KANDIDAT' || it.keadaan === 'SURAT_TERTAHAN' || it.keadaan === 'KEDALUWARSA')
    ) {
      tambah('KIRIM_PRESCREENING', it.keadaan === 'BELUM_DIKIRIM', (kelas) => (
        <button
          onClick={() => setKirimFor({ jenis: 'PRESCREENING', ids: [it.id] })}
          disabled={sedang}
          className={kelas}
        >
          {it.keadaan === 'BELUM_DIKIRIM' ? 'Kirim prescreening' : 'Kirim ulang'}
        </button>
      ));
    }
    /* Langkah pertama pada alur sekarang: menandai lolos CV tanpa mengirim apa
       pun. Dulu "lolos" berarti langsung membuat link tes; sekarang masih ada
       langkah di antaranya. */
    /* "Lolos CV" membuka pop-up Pindahkan (20 Oktober 2026) — komponen yang
       SAMA dengan tindakan massal. Tidak mengirim apa pun. */
    // Dari Cadangan hanya yang dicadangkan DI TAHAP CV ("Pertimbangkan" lama,
    // atau cadangan umum dari Inbox). Yang dicadangkan sesudahnya kembali lewat
    // "Batalkan cadangan" — menandainya lolos CV melempar orangnya mundur.
    if (
      bolehDiTab('LOLOS_CV') &&
      (it.status === 'NEW' ||
        (it.status === 'ON_HOLD' && (it.tahapCadangan === null || it.tahapCadangan === 'BELUM_SCREENING')))
    ) {
      tambah('LOLOS_CV', true, (kelas) => (
        <button
          onClick={() => {
            setPindahFor([it.id]);
            setTolakFor(null);
            setWaFor(null);
          }}
          disabled={sedang}
          className={kelas}
        >
          Pindahkan ke Lolos CV
        </button>
      ));
    }
    /* 20 Oktober 2026: hanya untuk kandidat yang tabnya MEMANG Interview tanpa
       sesi — lowongannya tanpa psikotes, jadi tahap itu dilewati otomatis.
       Server menjaganya juga (`siapkanPindahInterview()`). */
    if (bolehDiTab('INTERVIEW_LANGSUNG') && it.tab === 'INTERVIEW' && !it.testSessionId) {
      tambah('INTERVIEW_LANGSUNG', true, (kelas) => (
        <button
          onClick={() => {
            // SATU jendela "Atur jadwal & kirim" untuk semua kandidat (26 Oktober
            // 2026) — yang belum punya sesi membaca bahannya dari lamaran.
            setJadwalBaru({ sasaran: [{ id: it.id, dari: 'lamaran', nama: it.applicantName ?? it.applicantEmail }], posisi: posisiDari(it) });
            setTolakFor(null);
            setWaFor(null);
          }}
          disabled={sedang}
          className={kelas}
        >
          Atur jadwal &amp; kirim
        </button>
      ));
    }
    // BUKAN tindakan utama sejak 22 September 2026: jalur utamanya sekarang
    // "Jadwalkan interview" (aplikasi dipakai untuk pencatatan dulu). Dua
    // tombol utama berdampingan membuat orang menekan yang mana saja.
    /* "Kirim link psikotes" — di tab PSIKOTES sejak 20 Oktober 2026 (tombol
       kirim di tab tujuan). Tindakan utama untuk yang belum dikirimi link. */
    // P1 (24 November 2026): yang sudah memegang tautan tes teknis lama (`/s`)
    // tidak ditawari link tes — ditunggu, ditinjau, atau diperpanjang. Server ikut menolak.
    if (
      bolehDiTab('KIRIM_TES') &&
      !it.testSessionId &&
      !it.tautanTeknisLama &&
      it.status !== 'LINKED' &&
      !baruTerkirim.has(it.id)
    ) {
      tambah('KIRIM_TES', true, (kelas) => (
        <button
          onClick={() => setKirimFor({ jenis: 'PSIKOTES', ids: [it.id] })}
          disabled={sedang}
          className={kelas}
        >
          {/* Lowongan tes teknis saja (9i butir 4) kini juga di tab Psikotes & Tes teknis. */}
          {it.tab === 'TES_TEKNIS' ||
          (() => {
            const m = lowongan.find((l) => l.id === it.positionId)?.memakai;
            return m !== undefined && !m.tes && m.ujian;
          })()
            ? 'Kirim link tes teknis'
            : 'Kirim link psikotes'}
        </button>
      ));
    }

    /**
     * KELOMPOK KEPUTUSAN — di SETIAP tab (21 Oktober 2026, keputusan HRD
     * bagian 7, mockup `LolosCV`): Cadangan · Mengundurkan diri · Tidak lolos.
     * Di tab tertutup ketiganya berganti jadi pembatalnya masing-masing.
     *
     * Tidak lolos yang tidak berlaku TETAP TAMPIL, mati, beserta sebabnya
     * ("sedang mengerjakan psikotes") — aturan yang sama dengan tombol hapus
     * lowongan: penolakannya sendiri yang perlu dibaca.
     */
    const bolehCadang = it.tab !== 'CADANGAN' && it.tab !== 'TIDAK_LOLOS' && it.tab !== 'MENGUNDURKAN_DIRI';
    if (bolehCadang) {
      tambah(
        'CADANGAN',
        false,
        (kelas) => (
          <button
            onClick={() => setCadanganFor(it)}
            disabled={sedang}
            className={kelas}
          >
            Cadangkan
          </button>
        ),
        'biasa',
        'keputusan',
      );
    } else if (
      it.tab === 'CADANGAN' &&
      // Cadangan umum (ON_HOLD), ATAU cadangan keputusan prescreening yang belum
      // punya link tes (H7b) — keduanya kembali lewat tombol yang sama.
      (it.status === 'ON_HOLD' ||
        (it.status === 'LOLOS_CV' && !it.testSessionId) ||
        // Cadangan keputusan sesi dari tahap tes (9i butir 6): ditarik ke alur gabung.
        (it.status === 'LINKED' && Boolean(it.testSessionId)))
    ) {
      tambah(
        'BATAL_CADANGAN',
        false,
        (kelas) => (
          <button
            onClick={() =>
              void act(it.id, { action: 'BATAL_CADANGAN' }).then((j) => {
                // Cadangan dari tahap tes ditarik ke alur gabung dan tinggal tes
                // teknis (24 November 2026): jendela kirim tes teknis terbuka.
                if (j?.kirimTesTeknis) {
                  setKirimFor({ jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama: it.applicantName ?? it.applicantEmail } });
                }
              })
            }
            disabled={sedang}
            className={kelas}
          >
            Batalkan cadangan
          </button>
        ),
        'biasa',
        'keputusan',
      );
    }
    // Ditutup untuk yang mundur dari tahap tes (9i, `bolehBatalMundur()`) — tetap
    // TAMPIL, mati, beserta sebabnya (A4, 20 November 2026): tombol yang hilang
    // tidak bisa membedakan "tidak boleh" dari "tidak ada fiturnya".
    if (it.status === 'MENGUNDURKAN_DIRI') {
      const b = bolehBatalMundur(it.tahapKeluar);
      tambah(
        'BATAL_MUNDUR',
        false,
        (kelas) =>
          b.boleh ? (
            <button onClick={() => act(it.id, { action: 'BATAL_MUNDUR' })} disabled={sedang} className={kelas}>
              Batalkan mengundurkan diri
            </button>
          ) : (
            <button disabled title={b.sebab} className={kelas}>
              Batalkan mengundurkan diri
              <span className="mt-0.5 block text-label font-normal text-tinta-redup">{b.sebab}</span>
            </button>
          ),
        'biasa',
        'keputusan',
      );
    } else if (it.tab === 'MENGUNDURKAN_DIRI' && it.testSessionId && it.sesudahTes?.offerStatus === 'DECLINED') {
      // Menolak penawaran (LINKED + DECLINED) juga jatuh ke tab ini, tapi bukan
      // MENGUNDURKAN_DIRI — pembatalnya sendiri (A4). Menawarkan "Mengundurkan
      // diri" di sini (cabang terakhir di bawah) cuma berakhir 409.
      tambah(
        'BATAL_TOLAK_TAWARAN',
        false,
        (kelas) => (
          <button onClick={() => setBatalTolakFor(it)} disabled={sedang} className={kelas}>
            Batalkan penolakan penawaran…
          </button>
        ),
        'biasa',
        'keputusan',
      );
    } else if (
      // Status MENGUNDURKAN_DIRI sudah tertangkap cabang pertama.
      it.testSessionId &&
      mundurLewatTolakTawaran(it.tab, it.sesudahTes?.offerStatus ?? null)
    ) {
      // T065: penawaran yang sudah dikirim → satu jalan, "Kandidat menolak tawaran".
      tambah(
        'MUNDUR',
        false,
        (kelas) => (
          <button onClick={() => setTolakTawaranFor(it)} disabled={sedang} className={kelas}>
            Kandidat menolak tawaran…
          </button>
        ),
        'biasa',
        'keputusan',
      );
    } else if (
      it.status !== 'IGNORED' &&
      it.tab !== 'TIDAK_LOLOS' &&
      it.tab !== 'MENGUNDURKAN_DIRI'
    ) {
      tambah(
        'MUNDUR',
        false,
        (kelas) => (
          <button onClick={() => setMundurFor(it)} disabled={sedang} className={kelas}>
            Mengundurkan diri
          </button>
        ),
        'biasa',
        'keputusan',
      );
    }
    // "Buka lagi" lamaran sudah dibuang (9i): Tidak lolos final di semua tahap;
    // aksi `BUKA_LAGI` tinggal menjawab 409.
    if (it.status !== 'IGNORED' && it.tab !== 'TIDAK_LOLOS' && it.tab !== 'MENGUNDURKAN_DIRI') {
      const p = it.tidakLolos;
      tambah(
        'TIDAK_LOLOS',
        false,
        (kelas) =>
          p.boleh ? (
            <button
              onClick={() => setKeluarFor({ ids: [it.id], tahap: it.tab })}
              disabled={sedang}
              className={kelas}
            >
              Tidak lolos
            </button>
          ) : (
            <button disabled title={p.sebab} className={kelas}>
              Tidak lolos
              <span className="mt-0.5 block text-label font-normal text-tinta-redup">{p.sebab}</span>
            </button>
          ),
        'bahaya',
        'keputusan',
      );
    }

    /* DETAIL KANDIDAT — SATU tombol (keputusan 9h butir 4, 30 Oktober 2026),
       menggantikan tiga jalan ke jendela yang sama: "Rincian" di sel tanggal,
       "Rincian lamaran", dan "Ubah data & posisi" di menu ini. Menyunting
       data & posisi = tombol Edit di dalam panelnya. */
    tambah(
      'DETAIL',
      false,
      (kelas) => (
        <button onClick={() => setRincianFor(it.id)} className={kelas}>
          Detail kandidat
        </button>
      ),
      'biasa',
      'rincian',
    );

    /* TANDAI SEBAGAI GANDA (R-01, 27 November 2026) — hanya kalau ada calon lamaran utama
       (posisi sama, masih berjalan, tahap sama jauh/lebih jauh). Keterangan utamanya
       ditulis di bawah tulisannya. Kalau belum boleh (sudah punya hasil / sedang
       mengerjakan), butirnya tetap tampil, mati, beserta sebabnya. */
    const utama = it.ganda.utama[0];
    if (utama) {
      tambah(
        'TANDAI_GANDA',
        false,
        (kelas) => (
          <button
            onClick={() => {
              setGandaAwal(null);
              setGandaFor(it);
            }}
            disabled={Boolean(it.ganda.sebab)}
            title={it.ganda.sebab ?? undefined}
            className={`${kelas} !bg-amber-50 hover:!bg-amber-100`}
          >
            <span className="block font-semibold text-amber-800">Tandai sebagai ganda</span>
            <span className="mt-0.5 block text-label font-normal text-amber-800">
              {it.ganda.utama.length > 1
                ? `${it.ganda.utama.length} lamaran setara · pilih di jendela berikutnya`
                : `dari lamaran ${tanggalPendekWib(utama.receivedAt)} · ${utama.posisi ?? 'posisi —'} · ${tabLamaranLabel[utama.tab].text}`}
            </span>
            {it.ganda.sebab && <span className="mt-0.5 block text-label font-normal text-tinta-redup">{it.ganda.sebab}</span>}
            {!it.ganda.sebab && it.ganda.catatan && (
              <span className="mt-0.5 block text-label font-normal text-amber-800">{it.ganda.catatan}</span>
            )}
          </button>
        ),
        'biasa',
        'rincian',
      );
    }

    return daftar;
  }

  /** Pecahan `tindakanBaris()`: satu tombol utama untuk baris, sisanya ke menu ⋯. */
  function pisahTindakan(it: LamaranItem) {
    const daftar = tindakanBaris(it);
    const utama = daftar.find((b) => b.utama) ?? null;
    return { utama, lain: daftar.filter((b) => b !== utama) };
  }

  const rincianLamaran = items.find((i) => i.id === rincianFor) ?? null;

  // --- Jendela tinjauan jawaban screening ---
  //
  // Isinya dibaca saat jendelanya DIBUKA, bukan ikut dimuat bersama daftar
  // lamaran: satu jawaban memuat seluruh pertanyaan beserta isiannya, dan
  // memuat itu untuk 300 lamaran berarti mengirim ratusan jawaban ke browser
  // yang hampir semuanya tidak akan dibuka siapa pun.
  const [tinjauFor, setTinjauFor] = useState<string | null>(null);
  const [tinjauBaris, setTinjauBaris] = useState<BarisJawaban | null>(null);
  const [tinjauError, setTinjauError] = useState<string | null>(null);

  async function bukaTinjauan(screeningId: string) {
    setTinjauFor(screeningId);
    setTinjauBaris(null);
    setTinjauError(null);
    const res = await fetchAtauGagal(`/api/hrd/screening/jawaban/${screeningId}`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setTinjauError(json.message ?? 'Gagal membaca jawabannya.');
      return;
    }
    const json = await res.json();
    setTinjauBaris(json.baris as BarisJawaban);
  }

  // --- Jendela tinjauan HASIL PSIKOTES ---
  //
  // Menggantikan tautan yang MEMBAWA HRD KELUAR ke halaman sesi. Meninjau
  // setumpuk hasil adalah pekerjaan berturut-turut: begitu halamannya
  // berpindah, antrean yang sedang dikerjakan hilang dan orang berikutnya harus
  // dicari lagi dari awal. Alasan memuatnya saat dibuka sama dengan di atas.
  const [hasilFor, setHasilFor] = useState<string | null>(null);
  /** Lembar Kandidat: jendela Tinjau hasil dibuka langsung di tab Penilaian interview. */
  const [hasilKeNilai, setHasilKeNilai] = useState(false);
  /** Dibuka dari Detail kandidat → langsung di tab Formulir data diri (26 Nov 2026). */
  const [hasilKeForm, setHasilKeForm] = useState(false);
  const [hasilSesi, setHasilSesi] = useState<HasilSesi | null>(null);
  const [hasilError, setHasilError] = useState<string | null>(null);
  /**
   * Tab tempat jendela hasil dibuka — yang menentukan tombol keputusannya
   * hidup atau tidak (29 Agustus 2026).
   *
   * Dicatat saat tombolnya ditekan, bukan disimpulkan ulang dari isi hasilnya:
   * yang tahu orang ini sedang di tahap mana `tahapLamaran()`, dan aturan yang
   * ditulis dua kali pasti menyimpang.
   */
  const [hasilTab, setHasilTab] = useState<TabLamaran | null>(null);
  /**
   * Aturan tombol keputusan yang dihitung ulang server SAAT jendela dibuka
   * (A5, 20 November 2026). Baris tabel membawa aturan dari saat halamannya
   * dimuat — kandidat yang baru menyelesaikan tesnya terbaca "sedang
   * mengerjakan" dan tombolnya mati sampai halaman dimuat ulang. Kosong =
   * route belum mengirimnya; jatuh ke aturan baris.
   */
  const [hasilKeputusan, setHasilKeputusan] = useState<{
    tes: { pindah: BolehKeputusan; cadangkan: BolehKeputusan };
    tidakLolos: PilihanTidakLolos;
    /** Segar dari server: "Tambahkan tes teknis ke link" menggantikan Pindahkan. */
    tambahTesTeknis?: boolean;
  } | null>(null);

  async function bukaHasil(sessionId: string, dariTab: TabLamaran, keNilai = false, keForm = false) {
    setHasilFor(sessionId);
    setHasilTab(dariTab);
    setHasilKeNilai(keNilai);
    setHasilKeForm(keForm);
    setHasilSesi(null);
    setHasilKeputusan(null);
    setHasilError(null);
    const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}/hasil`);
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setHasilError(json.message ?? 'Gagal membaca hasil testnya.');
      return;
    }
    const json = await res.json();
    setHasilSesi(json.hasil as HasilSesi);
    const k = json.keputusan;
    if (k && typeof k === 'object' && k.tes && k.tidakLolos) setHasilKeputusan(k as NonNullable<typeof hasilKeputusan>);
    // Baris tabelnya ikut disegarkan: yang terbaca di jendela dan di baris
    // (tombol utama, lencana keadaan) tidak boleh berselisih.
    router.refresh();
  }

  // --- Jendela penjadwalan interview ---
  /** Jendela jadwal 9j (Tahap 5–6): atur (1..N), jadwalkan ulang, kirim ulang undangan. */
  const [jadwalBaru, setJadwalBaru] = useState<{ sasaran: SasaranJadwal[]; posisi: string | null } | null>(null);
  const [ulangFor, setUlangFor] = useState<LamaranItem | null>(null);
  const [kirimUlangFor, setKirimUlangFor] = useState<LamaranItem | null>(null);
  const posisiDari = (it: LamaranItem) => {
    const l = lowongan.find((x) => x.id === it.positionId);
    return l ? sebutanPosisi({ name: l.name, jabatan: l.jabatan, posisi: l.posisi }, null).teks : null;
  };
  /** Pop-up "Pindahkan ke Lolos CV" (20 Oktober 2026) — 1 atau banyak. */
  const [pindahFor, setPindahFor] = useState<string[] | null>(null);
  /**
   * Penegasan "Cadangan" massal (27 Oktober 2026, permintaan HRD): dulu langsung
   * jalan untuk semua yang dicentang — mudah salah centang. Menyebut nama-namanya.
   */
  const [tanyaCadangan, setTanyaCadangan] = useState<{ id: string; nama: string }[] | null>(null);
  /** Jendela kirim prescreening / link psikotes (20 Oktober 2026). */
  const [kirimFor, setKirimFor] = useState<{
    jenis: 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA' | 'UJIAN';
    ids: string[];
    /** Link BARU untuk sesi yang sudah ada — sesudah Ganti link / Buat link baru (`GANTI_LINK` / `RELINK`). */
    ulang?: { nama: string };
    /** Tes teknis barusan ditambahkan ke link lama (24 November 2026). */
    tesTeknis?: { nama: string };
    /** Kirim ULANG link yang SAMA lewat WhatsApp, dari jendela "Link tes" (27 Nov 2026). */
    sama?: boolean;
  } | null>(null);
  /** Penegasan "Buat link baru…" di menu ⋯ tab Psikotes (putaran 3). */
  const [relinkFor, setRelinkFor] = useState<LamaranItem | null>(null);
  const [alamatLainFor, setAlamatLainFor] = useState<{ it: LamaranItem; alamat: string[] } | null>(null);
  const [relinkSibuk, setRelinkSibuk] = useState(false);
  const [relinkGalat, setRelinkGalat] = useState<string | null>(null);
  /** Jendela "Ubah tes" (12 November 2026) — link tetap sama. */
  const [sesuaikanFor, setSesuaikanFor] = useState<{
    lamaranId: string;
    sesiId: string;
    nama: string;
    item: LamaranItem;
  } | null>(null);
  /**
   * Penegasan "Loloskan ke Psikotes" (keputusan 9g) — satu
   * jendela untuk tombol baris DAN aksi massal; bedanya cuma jumlah kandidat.
   */
  const [tanyaPindah, setTanyaPindah] = useState<string[] | null>(null);
  /** Pindahkan ke Interview / Cadangkan atas hasil tes, massal (9g) — tab Psikotes. */
  const [tanyaKeputusanTes, setTanyaKeputusanTes] = useState<{ jenis: 'INTERVIEW' | 'RESERVE'; ids: string[] } | null>(null);
  /** "Pindahkan ke Offering" massal di tab Interview (9j butir 3 & 9). */
  const [tanyaOffering, setTanyaOffering] = useState<string[] | null>(null);
  /** Jendela Tidak lolos dengan pilihan kabar (20 Oktober 2026). */
  /**
   * `alasanAwal` = catatan yang sudah diketik di jendela Tinjau jawaban /
   * Tinjau hasil (21 Oktober 2026), yang membuka jendela ini dari dalamnya —
   * dan ikut ditutup begitu penolakannya tercatat.
   */
  const [keluarFor, setKeluarFor] = useState<{
    ids: string[];
    tahap: TabLamaran;
    alasanAwal?: string;
    /** Massal: yang tidak memenuhi syarat — "nama: sebab", tidak ikut dikirim (9g). */
    dilewati?: string[];
  } | null>(null);
  /** Jendela Mengundurkan diri. */
  const [mundurFor, setMundurFor] = useState<LamaranItem | null>(null);
  const [tolakTawaranFor, setTolakTawaranFor] = useState<LamaranItem | null>(null);
  const [batalTolakFor, setBatalTolakFor] = useState<LamaranItem | null>(null);
  /**
   * T024: lamaran yang baru dikirimi lewat jendela kirim. Selama tabel belum
   * segar (router.refresh ±beberapa detik), barisnya berbunyi "Terkirim" dan
   * tombol kirimnya tidak ditawarkan lagi. Dikosongkan begitu data baru tiba.
   */
  const [baruTerkirim, setBaruTerkirim] = useState<Set<string>>(new Set());
  useEffect(() => {
    setBaruTerkirim((s) => (s.size === 0 ? s : new Set()));
  }, [items]);
  /** Jendela Cadangan — di tahap mana pun (21 Oktober 2026). */
  const [cadanganFor, setCadanganFor] = useState<LamaranItem | null>(null);
  /**
   * Antrean WhatsApp — disimpan DI SINI, bukan di jendelanya: menutup jendela
   * tidak menghilangkan antrean (keputusan HRD bagian 6).
   *
   * Sejak H7b (21 Oktober 2026) isinya SELALU dibaca dari server
   * (`muatAntrean()`): saat halaman dipasang, setiap kali antrean baru
   * disiapkan, dan setiap kali jendelanya dibuka lagi. Memori layar cuma
   * menyimpan yang tidak dimiliki server — "Dibuka jam" sesi ini, teks
   * prescreening WA yang disunting sekali pakai, dan butir yang tidak pernah
   * masuk antrean (nomor tidak terbaca). Dulu antrean di memori tidak pernah
   * dicocokkan ulang, jadi kandidat yang sudah ditolak tetap ditawari "Buka
   * WhatsApp" berisi link mati (S1), dan antrean baru menimpa yang belum
   * selesai (S1b).
   */
  const [antrean, setAntrean] = useState<Antrean | null>(null);
  /** T05: tanda "Nomor sama" untuk butir antrean yang barisnya tidak ada di halaman ini. */
  const [nomorSamaAntrean, setNomorSamaAntrean] = useState<Record<string, NomorSama>>({});
  const [antreanTerbuka, setAntreanTerbuka] = useState(false);
  const antreanRef = useRef<Antrean | null>(null);
  antreanRef.current = antrean;
  /**
   * Antrean DIPISAH PER TAB di layar (10 November 2026, permintaan HRD). Butir
   * yang baru disiapkan ditandai tab yang sedang dibuka; butir dari server lewat
   * `tabAntrean()`. Server tetap menyimpan satu antrean per akun.
   */
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const diTabIni = (b: ButirAntrean) => (b.tab ?? tab) === tab;
  const butirTab = antrean?.butir.filter(diTabIni) ?? [];
  const antreanTab: Antrean | null = antrean && butirTab.length > 0 ? { ...antrean, butir: butirTab } : null;
  // T13 (23 November 2026, keputusan pemilik): pengingat antrean tab LAIN (T018)
  // dibuang — satu sub-tab hanya menampilkan antreannya sendiri. Tombolnya mirip
  // tombol antrean tab ini tapi memindahkan halaman, dan itu membingungkan.
  const [antreanMemuat, setAntreanMemuat] = useState(false);

  /**
   * Tabel disegarkan saat tab peramban kembali terlihat (A5, 20 November 2026).
   * Aturan tombol tiap baris dihitung server saat halaman dimuat; HRD yang
   * kembali dari tab lain (kandidat baru saja menyelesaikan tesnya) melihat
   * tombol yang mati sampai menekan F5.
   *
   * Paling sering sekali per 60 detik, dan TIDAK selagi ada yang sedang
   * dikerjakan: jendela atau menu terbuka, tindakan massal / antrean berjalan,
   * atau kursor di kotak isian. Segarnya sendiri tidak membuang state layar,
   * tapi baris yang bergeser di bawah menu atau jendela yang terbuka membuat
   * orang menindak baris yang salah.
   */
  const sibukRef = useRef(false);
  sibukRef.current = Boolean(menuFor || massalBusy || busy || antreanMemuat || antreanTerbuka);
  useEffect(() => {
    let terakhir = Date.now();
    const segarkan = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - terakhir < 60_000) return;
      if (sibukRef.current) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const aktif = document.activeElement;
      if (aktif instanceof HTMLInputElement || aktif instanceof HTMLTextAreaElement || aktif instanceof HTMLSelectElement) return;
      if (aktif instanceof HTMLElement && aktif.isContentEditable) return;
      terakhir = Date.now();
      router.refresh();
    };
    document.addEventListener('visibilitychange', segarkan);
    return () => document.removeEventListener('visibilitychange', segarkan);
  }, [router]);

  const muatAntrean = useCallback(async (tambahan: ButirAntrean[] = []) => {
    setAntreanMemuat(true);
    try {
      await muatAntreanIsi(tambahan);
    } finally {
      setAntreanMemuat(false);
    }
  }, []);
  const muatAntreanIsi = async (tambahan: ButirAntrean[] = []) => {
    const baru = tambahan.map((b) => ({ ...b, tab: b.tab ?? tabRef.current, baru: true }));
    const lama = [...(antreanRef.current?.butir ?? []), ...baru];
    const kenal = lama.map((b) => b.kirimanId).filter((id): id is string => Boolean(id));
    const json = (await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ANTREAN', kenal }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)) as { butir?: ButirAntreanTersimpan[]; dilewati?: { kirimanId: string; alasan: string }[]; nomorSama?: Record<string, NomorSama> } | null;
    if (!json) {
      // Server tidak terjangkau: yang di memori dipertahankan apa adanya, dan
      // setiap butir tetap diperiksa server saat "Siapkan pesan" ditekan.
      if (baru.length > 0) setAntrean((a) => ({ judul: 'Antrean WhatsApp', butir: [...(a?.butir ?? []), ...baru] }));
      return;
    }
    if (json.nomorSama) setNomorSamaAntrean(json.nomorSama);
    const dariServer = new Map((json.butir ?? []).map((b) => [b.kirimanId, b]));
    const dilewati = new Map((json.dilewati ?? []).map((d) => [d.kirimanId, d.alasan]));
    const hasil: ButirAntrean[] = [];
    const sudah = new Set<string>();
    for (const b of lama) {
      if (b.kirimanId && sudah.has(b.kirimanId)) continue;
      if (b.kirimanId) sudah.add(b.kirimanId);
      if (!b.kirimanId || b.dibukaPada) {
        hasil.push(b);
        continue;
      }
      const s = dariServer.get(b.kirimanId);
      if (s) {
        // Teks bertautan dari memori DIBUANG — harus disiapkan ulang, karena
        // keadaan kandidat bisa berubah sejak ia disusun.
        hasil.push({ ...b, e164: s.e164, tampil: s.tampil, teks: null, alasan: null, tab: tabAntrean(s.jenis, s.tahap) });
        dariServer.delete(b.kirimanId);
      } else {
        hasil.push({ ...b, teks: null, alasan: dilewati.get(b.kirimanId) ?? 'Sudah tidak ada di antrean.' });
      }
    }
    for (const s of dariServer.values()) {
      hasil.push({
        kirimanId: s.kirimanId,
        lamaranId: s.lamaranId,
        jenis: s.jenis,
        nama: s.nama,
        posisi: s.posisi,
        tampil: s.tampil,
        e164: s.e164,
        teks: null,
        dibukaPada: null,
        alasan: null,
        tab: tabAntrean(s.jenis, s.tahap),
      });
    }
    setAntrean(hasil.length > 0 ? { judul: 'Antrean WhatsApp', butir: hasil } : null);
  };
  /** Dipasang sekali: antrean yang belum selesai dari muat sebelumnya. */
  useEffect(() => {
    void muatAntrean();
  }, [muatAntrean]);
  /**
   * T018: `?antrean=1` (dari notifikasi kirim atau tautan antrean tab lain)
   * langsung membuka jendela antrean tab ini. Dibaca dari alamat, bukan saat
   * dipasang: berpindah tab tidak memasang ulang komponen ini.
   */
  const mintaAntrean = useSearchParams().get('antrean') === '1';
  useEffect(() => {
    if (mintaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
  }, [mintaAntrean, tab, muatAntrean]);

  /**
   * Pengiriman berurutan yang TERPUTUS di tengah — tab ditutup, peramban mati,
   * koneksi putus (H7b, temuan S5). Jendela kirim meninggalkan catatan
   * (`catatan-kirim.ts`) selama perulangannya berjalan; kalau catatan itu masih
   * ada saat halaman ini dibuka, SERVER ditanya siapa yang sudah diproses, lalu
   * layar menyebut siapa yang sudah dan belum. Yang belum tetap "belum
   * dikirim" — tidak ada yang ditulis di sini.
   */
  const [terputus, setTerputus] = useState<{
    catatan: CatatanKirim;
    sudah: string[];
    belum: { id: string; nama: string }[];
  } | null>(null);
  useEffect(() => {
    // Masih berjalan, atau tersimpan dan dilanjutkan otomatis (B1): bukan terputus.
    if (bacaKiriman().some((k) => !k.hasil) || adaKirimanTersimpan()) return;
    const catatan = bacaCatatanKirim();
    if (!catatan || catatan.kandidat.length === 0) return;
    let batal = false;
    void fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'STATUS_KIRIM',
        jenis: catatan.jenis,
        lamaranIds: catatan.kandidat.map((k) => k.id).slice(0, 200),
        sejak: catatan.mulai,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { diproses?: string[] } | null) => {
        if (batal || !json?.diproses) return;
        const sudah = new Set(json.diproses);
        setTerputus({
          catatan,
          sudah: catatan.kandidat.filter((k) => sudah.has(k.id)).map((k) => k.nama),
          belum: catatan.kandidat.filter((k) => !sudah.has(k.id)),
        });
      })
      .catch(() => null);
    return () => {
      batal = true;
    };
  }, []);
  /** Perpanjang link (9h, 30 Oktober 2026) — sesi tes atau tautan /s/. */
  /** Jendela "Siapkan penawaran" (UX5) — hanya untuk penawaran yang belum tercatat. */
  const [penawaranFor, setPenawaranFor] = useState<LamaranItem | null>(null);
  const [perpanjangFor, setPerpanjangFor] = useState<{
    sasaran: SasaranPerpanjang;
    nama: string;
    tenggatLama: string | null;
  } | null>(null);

  /**
   * "Cek nama" di jendela kirim (26 Oktober 2026): penerima yang namanya tampak
   * seperti nama akun email. Aturannya `perluCekNama()` — sama dengan lencana
   * di kolom Pelamar.
   */
  function cekNamaUntuk(ids: (string | null | undefined)[]): { id: string; nama: string }[] {
    return ids
      .map((id) => items.find((i) => i.id === id))
      .filter((i): i is LamaranItem => Boolean(i))
      .filter((i) => perluCekNama({ nama: i.applicantName, email: i.applicantEmail, namaDicek: i.namaDicek }))
      .map((i) => ({ id: i.id, nama: i.applicantName || i.applicantEmail }));
  }
  /** Tautan "Ubah data": jendela kirim ditutup, Ubah data lamaran itu dibuka. */
  function ubahDataDariKirim(id: string) {
    setKirimFor(null);
    setKeluarFor(null);
    setRincianFor(id);
    setSunting(true);
  }
  /** T05: tanda "Nomor sama" per penerima jendela kirim — dari baris halaman ini. */
  function nomorSamaUntukIds(ids: (string | null | undefined)[]): Record<string, NomorSama> {
    const hasil: Record<string, NomorSama> = {};
    for (const id of ids) {
      const n = id ? items.find((i) => i.id === id)?.nomorSama : null;
      if (id && n) hasil[id] = n;
    }
    return hasil;
  }
  function peringatanCekNama(ids: (string | null | undefined)[]) {
    const d = cekNamaUntuk(ids);
    return d.length > 0 ? <PeringatanCekNama daftar={d} ubahData={ubahDataDariKirim} /> : null;
  }


  /**
   * Jendela "Lihat link tes" — MENAMPILKAN ULANG yang sudah ada.
   *
   * Isinya dibaca saat tombolnya ditekan, bukan ikut dimuat bersama daftar.
   * Bukan soal ukuran data: link tes semacam kunci, dan yang tidak pernah
   * dikirim ke browser tidak bisa terbaca dari sumber halaman oleh siapa pun
   * yang kebetulan membukanya.
   */
  /** Jendela "Link tes" (mockup M-04). */
  const [linkTesFor, setLinkTesFor] = useState<{ it: LamaranItem; perpanjang: boolean; kirimUlang: boolean } | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [linkIsi, setLinkIsi] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkTersalin, setLinkTersalin] = useState(false);
  const [linkJenis, setLinkJenis] = useState<'tes' | 'prescreening'>('tes');
  const [linkTenggat, setLinkTenggat] = useState<string | null>(null);

  const linkLamaran = items.find((i) => i.id === linkFor) ?? null;

  /**
   * Mengirim ulang undangan tes ke alamat yang TERKINI.
   *
   * **Sejak 8 September 2026 ada jendela penegasannya**, sama seperti seluruh
   * tombol yang mengirim surat — keputusan HRD. Catatan lama di sini ("tanpa
   * jendela penegasan: tindakannya tidak bisa merusak apa pun") masih benar
   * soal LINK-nya: yang lama dipakai lagi, tidak ada yang diterbitkan dan tidak
   * ada yang dimatikan. Yang tidak dijawabnya adalah alamatnya — dan tombol ini
   * dipakai justru karena alamatnya pernah salah. Jendelanya menyebut alamat
   * tujuan sebelum suratnya berangkat; itu satu-satunya tempat salah ketik yang
   * domainnya benar masih bisa ketahuan.
   *
   * Hasilnya DISEBUTKAN beserta alamat tujuannya. Itu bagian yang penting:
   * tombol ini dipakai justru karena alamatnya pernah salah, jadi yang perlu
   * dibaca HRD bukan "berhasil" melainkan *ke mana* perginya.
   */
  async function kirimUlangUndangan(it: LamaranItem, tetapKirim = false) {
    if (!it.testSessionId) return;
    setBusy(`ulang-${it.id}`);
    setError(null);
    setNotice(null);

    const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'KIRIM_ULANG_UNDANGAN', ...(tetapKirim ? { tetapKirim: true } : {}) }),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : { message: PESAN_KONEKSI_PUTUS };
    setBusy(null);

    // T002: link yang sama pernah terkirim ke alamat lain → HRD menegaskan
    // atau memakai Ganti link (admin). Server yang memutuskan, layar bertanya.
    if (res?.status === 409 && json.code === 'LINK_PERNAH_KE_ALAMAT_LAIN' && Array.isArray(json.alamat)) {
      setAlamatLainFor({ it, alamat: json.alamat as string[] });
      return;
    }
    if (!res?.ok) {
      setError(json.message ?? 'Gagal mengirim ulang undangannya.');
      return;
    }
    if (json.terkirim) {
      setNotice(
        `Undangan tes dikirim ulang ke ${json.tujuan}. Linknya tetap yang lama, jadi kedua surat membuka tes yang sama.`,
      );
    } else {
      setError(
        `Undangan ke ${json.tujuan} masih gagal terkirim. ${json.alasan ?? ''} Kirim ulang dari “Surat belum terkirim”.`,
      );
    }
    router.refresh();
  }

  /**
   * Menyesuaikan tes sesi dengan paket lowongannya — lewat JENDELA, bukan
   * langsung (keputusan HRD 21 Oktober 2026).
   *
   * Sejak keputusan itu penyesuaian menerbitkan LINK BARU dan mematikan yang
   * lama, jadi jendelanya menyebut apa yang berubah dan menuntut HRD menyatakan
   * akan memberi tahu kandidat. Sesudah berhasil, jendela kirim bersama terbuka
   * untuk link barunya (`ulang`).
   */
  function sesuaikanTes(it: LamaranItem) {
    if (!it.testSessionId) return;
    setError(null);
    setNotice(null);
    setSesuaikanFor({
      lamaranId: it.id,
      sesiId: it.testSessionId,
      nama: it.applicantName ?? it.applicantEmail,
      item: it,
    });
  }

  /**
   * "Salin link" — link tes (sesi) atau, kalau `tautanId` disebut, link
   * prescreening `/s/` (10 November 2026). Tenggat tidak disentuh.
   */
  async function bukaJendelaLink(it: LamaranItem, tautanId?: string) {
    setLinkFor(it.id);
    setLinkJenis(tautanId ? 'prescreening' : 'tes');
    setLinkIsi(null);
    setLinkTenggat(null);
    setLinkError(null);
    setLinkTersalin(false);

    if (!tautanId && !it.testSessionId) {
      setLinkError('Lamaran ini belum punya sesi tes.');
      return;
    }
    // POST, bukan GET: pembukaannya DICATAT (review_logs / catatan_pengaturan).
    // Link bisa dipakai mengerjakan tes atas nama orang lain, jadi pertanyaan
    // "siapa yang pernah membukanya" harus tetap bisa dijawab kemudian.
    const res = await fetchAtauGagal(tautanId ? `/api/hrd/screening/tautan/${tautanId}` : `/api/hrd/sessions/${it.testSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'LIHAT_LINK' }),
    }, PESAN_KONEKSI_PUTUS);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLinkError(json.message ?? 'Gagal membaca linknya.');
      return;
    }
    setLinkIsi(String(json.link));
    setLinkTenggat(json.expiresAt ? String(json.expiresAt) : null);
  }

  /** Kirim tautan ujian massal, dari tab Tes teknis. Lewat email saja. */
  const [ujianMassalFor, setUjianMassalFor] = useState<string[] | null>(null);
  /**
   * Sesi yang hasilnya akan dikirim ke user, massal. Berisi `testSessionId` —
   * bukan id lamaran seperti tindakan massal lain, karena yang dikirimi hasil
   * adalah SESI TES-nya.
   */
  const [hasilMassalFor, setHasilMassalFor] = useState<string[] | null>(null);
  const [ujianMassalHari, setUjianMassalHari] = useState(7);
  /** Kirim undangan interview massal, dari tab Interview. Lewat email saja. */
  const [undanganMassalFor, setUndanganMassalFor] = useState<string[] | null>(null);
  const [undanganMassalHari, setUndanganMassalHari] = useState(14);

  /**
   * Daftar pilihan posisi — SATU dropdown, urut menurut sebutannya.
   *
   * Kotak penyaring jenjang dibuang 31 Agustus 2026: sejak nama lowongan
   * dihitung dari jenjang + posisi, satu barisnya sudah menyebut keduanya
   * sekaligus, jadi penyaringnya cuma menambah satu ketukan tanpa menambah satu
   * keterangan pun. Urutan menurut sebutannya mengelompok sendiri menurut
   * jenjang, karena jenjangnya ada di depan nama.
   *
   * Lowongan yang belum dirinci tetap ikut, di bawah namanya sendiri —
   * menyembunyikannya berarti sebagian besar daftar lama hilang dari layar tanpa
   * ada yang menyebutkan ke mana.
   */
  const lowonganTerurut = [...lowongan].sort((a, b) =>
    sebutanLowongan(a).localeCompare(sebutanLowongan(b), 'id-ID'),
  );

  /**
   * Mencocokkan ketikan bebas ke satu lowongan, untuk memilihkan lebih dulu.
   *
   * Hanya menyamakan besar-kecil huruf dan spasi berlebih — persis seperti
   * `slugPosisi()` di server. Perbedaan yang lebih jauh ("Staff IT" versus "IT
   * Support") sengaja TIDAK disatukan mesin: hanya orang yang tahu keduanya
   * sama, dan tebakan yang salah di sini menetapkan naskah serta paket tes yang
   * keliru untuk orang itu.
   */
  /**
   * Sebutan posisi satu lamaran — untuk naskah surat & pesan WhatsApp.
   *
   * Fungsi yang SAMA dengan yang dipakai kolom di tabel (`sebutanPosisi()`).
   * Kalau naskah suratnya menyusun sendiri dari `positionApplied`, kandidat yang
   * dimasukkan lewat "Ketik manual" tidak punya ketikan apa pun — dan pesannya
   * berangkat tanpa menyebut posisi sama sekali, tanpa error.
   */
  function sebutanUntuk(o: { positionId: string | null; positionApplied: string | null }): string {
    const low = o.positionId ? (lowongan.find((l) => l.id === o.positionId) ?? null) : null;
    return (
      sebutanPosisi(
        low ? { name: low.name, jabatan: low.jabatan, posisi: low.posisi } : null,
        o.positionApplied,
      ).teks ?? ''
    );
  }

  function cocokLowongan(nama: string | null): LowonganPilihan | null {
    if (!nama) return null;
    const kunci = samakan(nama);
    if (!kunci) return null;
    return (
      lowongan.find((l) => samakan(l.name) === kunci) ??
      lowongan.find((l) => l.posisi !== null && samakan(l.posisi) === kunci) ??
      null
    );
  }

  /**
   * Bahan pemilih lowongan per kandidat — SATU penyusun untuk "Pindahkan ke
   * Lolos CV" dan "Tidak lolos" di Inbox (26 Oktober 2026). Lowongan ditutup
   * tidak diusulkan (M1): yang cocok dengan subjek tapi sudah ditutup dibaca
   * sebagai "tidak ada di daftar".
   */
  function kandidatPemetaan(i: LamaranItem): KandidatPemetaan {
    const ketikan = i.positionApplied ?? usulanPosisi(i.subject);
    const cocok = cocokLowongan(ketikan);
    const usulan = cocok && !lowonganDitutup(cocok) ? cocok : null;
    return {
      id: i.id,
      nama: i.applicantName ?? i.applicantEmail,
      subjek: i.subject,
      positionIdTercatat: i.positionId,
      usulanPositionId: usulan?.id ?? null,
      ketikanTakCocok: usulan ? null : ketikan || null,
    };
  }

  /** Aksi atas SESI dari baris (tab Interview, 9j): tanda tidak hadir. Pola `act()`. */
  async function aksiSesi(id: string, sessionId: string, body: Record<string, unknown>, kabar: string) {
    setBusy(id);
    setError(null);
    setNotice(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    setBusy(null);
    if (!res || !res.ok) {
      setError(json.message ?? PESAN_GAGAL_TINDAKAN);
      return;
    }
    setNotice(kabar);
    router.refresh();
  }

  async function act(id: string, body: Record<string, unknown>) {
    setBusy(id);
    setError(null);
    setNotice(null);
    const res = await fetchAtauGagal(`/api/hrd/lamaran/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? PESAN_GAGAL_TINDAKAN);
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  /**
   * Menjalankan satu tindakan untuk banyak lamaran sekaligus.
   *
   * **Satu permintaan per lamaran, berurutan, bukan satu permintaan untuk
   * semuanya.** Dua sebabnya:
   *
   *  - Menandai tidak lolos bisa mengirim surat. Dua belas surat lewat SMTP
   *    dalam satu permintaan butuh beberapa menit — jauh melewati batas umur
   *    function di Vercel, dan yang terpotong di tengah meninggalkan sebagian
   *    orang tertandai tanpa surat, sebagian bersurat tanpa tanda.
   *  - Kalau satu baris gagal, sisanya tetap jalan, dan yang gagal disebut
   *    namanya. Satu permintaan borongan hanya bisa berhasil atau gagal
   *    seluruhnya.
   *
   * Kemajuannya ditampilkan karena dua belas pengiriman berurutan memang lambat,
   * dan layar yang diam membuat orang menekan tombolnya dua kali.
   */
  async function massal(
    ids: string[],
    /** Satu badan untuk semua, atau per kandidat (pop-up Pindahkan — posisi per orang). */
    body: Record<string, unknown> | ((id: string) => Record<string, unknown>),
    kabar: (n: number) => string,
    /** Route per kandidat — bawaannya route lamaran; keputusan hasil tes memakai route sesi (DECIDE). */
    alamat: (id: string) => string = (id) => `/api/hrd/lamaran/${id}`,
    /** Sudah ditolak aturan sebelum dikirim ("nama: sebab") — ikut ringkasan "dilewati". */
    dilewatiAwal: string[] = [],
  ) {
    setError(null);
    setDilewati(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });
    // T022: nama kembar di ringkasan diberi email supaya bisa dibedakan.
    const namaMassal = new Map(
      bedakanNamaKembar(
        ids.map((id) => {
          const it = items.find((x) => x.id === id);
          return { id, nama: it?.applicantName ?? it?.applicantEmail ?? id, email: it?.applicantEmail ?? null };
        }),
        (x) => x.email,
      ).map((x) => [x.id, x.nama]),
    );
    const contoh = ids.length > 0 ? (typeof body === 'function' ? body(ids[0]) : body) : {};
    const judul =
      contoh.action === 'LOLOS_CV'
        ? 'Memindahkan ke Lolos CV'
        : contoh.action === 'CADANGAN' || contoh.decision === 'RESERVE'
          ? 'Mencadangkan kandidat'
          : contoh.action === 'PINDAH_OFFERING'
            ? 'Memindahkan ke Offering'
            : 'Memindahkan kandidat';
    const kid = mulaiLacak(judul, ids.length);

    /**
     * TIGA sekaligus, bukan satu per satu (22 September 2026, permintaan HRD).
     *
     * Tiap permintaan tetap satu lamaran — alasan di atas tidak berubah — yang
     * berubah cuma berapa yang berjalan bersamaan. Menolak 30 orang dulu
     * menunggu 30 surat berurutan; sekarang kira-kira sepertiganya. Batas
     * kirim hosting (200 surat/jam) masih jauh.
     *
     * Tidak lebih dari tiga: yang dipertaruhkan server email yang sama dengan
     * sistem Infarm lain, dan terlalu banyak sambungan sekaligus lebih mudah
     * ditolak di tengah jalan.
     */
    // "Dilewati" (keputusan 9g, 30 Oktober 2026) = server menolak karena aturan
    // (409) — kandidatnya memang tidak memenuhi syarat. "Gagal" = sisanya
    // (jaringan, galat server): yang itu perlu diulang, yang dilewati tidak.
    const gagal: string[] = [];
    const dilewati: string[] = [...dilewatiAwal];
    let selesai = 0;
    let berikut = 0;
    const pekerja = async () => {
      while (berikut < ids.length) {
        // Hentikan di notifikasi: kandidat berikutnya tidak diambil.
        if (harusBerhentiLacak(kid)) return;
        const id = ids[berikut++];
        const res = await fetch(alamat(id), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(typeof body === 'function' ? body(id) : body),
        }).catch(() => null);
        if (!res || !res.ok) {
          const json = res ? await res.json().catch(() => ({})) : {};
          (res?.status === 409 ? dilewati : gagal).push(
            `${namaMassal.get(id) ?? id}: ${json.message ?? (res ? 'gagal' : 'jaringan terputus')}`,
          );
        }
        selesai += 1;
        setMassalBusy({ selesai, total: ids.length });
        majukanLacak(kid, selesai);
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, ids.length) }, pekerja));

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    const berhasil = ids.length - gagal.length - (dilewati.length - dilewatiAwal.length);
    // Ringkasan "X berhasil, Y dilewati" — yang dilewati dan yang gagal disebut
    // satu per satu beserta sebabnya. "3 dari 12 gagal" tanpa nama berarti HRD
    // harus menebak siapa yang perlu diulang.
    // "Dilewati" di kotak AMBER (bukan galat — kandidatnya memang tidak memenuhi
    // syarat), "gagal" tetap merah (keputusan HRD 30 Oktober 2026, §8.2).
    if (dilewati.length > 0) {
      setDilewati(`${berhasil} berhasil, ${dilewati.length} dilewati: ${dilewati.join(' · ')}`);
    }
    if (gagal.length > 0) setError(`${gagal.length} gagal: ${gagal.join(' · ')}`);
    if (berhasil > 0) setNotice(kabar(berhasil));
    const belum = ids.length - selesai;
    akhiriLacak(
      kid,
      (berhasil > 0 ? kabar(berhasil) : 'Tidak ada yang diproses.') +
        (dilewati.length > 0 ? ` ${dilewati.length} dilewati.` : '') +
        (belum > 0 ? ` Dihentikan. ${belum} kandidat belum diproses.` : ''),
      [...gagal, ...dilewati],
    );
  }


  /**
   * Kirim tautan form screening lewat EMAIL, massal.
   *
   * Massalnya lewat email, bukan WhatsApp, dan itu bukan kemalasan: aplikasi ini
   * tidak pernah mengirim WhatsApp sendiri — tombol kirim terakhirnya ditekan
   * manusia. "Massal" untuk WhatsApp cuma berarti membuka tiga puluh jendela
   * sekaligus, dan itu cara paling mudah mengirim tautan ke orang yang salah.
   *
   * **Naskah & form dibaca dari lowongan masing-masing.** Satu tindakan boleh
   * mengirim dua belas tautan yang isinya berbeda-beda; yang tidak boleh adalah
   * satu naskah dipilih di layar lalu dikenakan ke dua belas orang yang
   * lowongannya berbeda.
   *
   * Satu permintaan per kandidat, berurutan — dua belas surat lewat SMTP dalam
   * satu permintaan melewati batas umur function di Vercel, dan yang terpotong
   * di tengah meninggalkan sebagian orang bertautan tanpa catatan dan sebagian
   * bercatatan tanpa tautan.
   */
  async function kirimFormMassal(ids: string[], hari: number, jenis: 'FORM' | 'UJIAN' = 'FORM') {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    let terkirim = 0;
    let terbitTanpaEmail = 0;

    for (const [i, id] of ids.entries()) {
      const orang = items.find((it) => it.id === id);
      const nama = orang?.applicantName ?? orang?.applicantEmail ?? id;

      const res = await fetchAtauGagal('/api/hrd/screening/tautan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId: id, validForDays: hari, kirimEmail: true, jenis }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        gagal.push(`${nama}: ${json.message ?? 'gagal'}`);
      } else {
        const json = await res.json();
        // Tautannya terbit walau suratnya gagal — dan bedanya harus terbaca.
        // "12 terkirim" yang sebenarnya 9 membuat tiga orang menunggu kabar
        // yang tidak pernah dikirim.
        if (json.email?.terkirim) terkirim += 1;
        else {
          terbitTanpaEmail += 1;
          gagal.push(tulisGagalKirim(nama, 'link dibuat, suratnya gagal', json.email));
        }
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    if (gagal.length > 0) setError(`${gagal.length} perlu diperiksa: ${gagal.join(' · ')}`);
    if (terkirim > 0) {
      setNotice(
        `${terkirim} ${jenis === 'UJIAN' ? 'link ujian' : 'link form kandidat'} dikirim lewat email.` +
          (terbitTanpaEmail > 0
            ? ` ${terbitTanpaEmail} link dibuat tapi emailnya gagal. Kirim ulang dari "Surat belum terkirim".`
            : ''),
      );
    }
  }

  /**
   * Kirim undangan interview + form kandidat, MASSAL, lewat email
   * (29 Agustus 2026).
   *
   * Alurnya yang diminta HRD: jadwalkan semua orang dulu satu per satu — jamnya
   * memang berbeda-beda dan tidak bisa diborong — lalu kirim undangannya
   * sekaligus dari sini.
   *
   * **Jadwalnya tidak disentuh sama sekali.** Yang dipanggil `KIRIM_UNDANGAN`,
   * bukan `SCHEDULE_INTERVIEW`: yang kedua menaikkan nomor revisi undangan
   * kalender tiap kali dipanggil, jadi kandidat yang jadwalnya tidak berubah
   * sedikit pun akan menerima surat berjudul "Perubahan Jadwal Interview"
   * beserta acara kalender baru — lalu mencari-cari apa yang berubah.
   *
   * Satu permintaan per orang, berurutan. Dua belas surat lewat SMTP dalam satu
   * permintaan melewati batas umur function di Vercel, dan yang terpotong di
   * tengah meninggalkan sebagian orang bersurat tanpa catatan.
   */
  async function kirimUndanganMassal(ids: string[], hari: number) {
    setError(null);
    setNotice(null);
    setMassalBusy({ selesai: 0, total: ids.length });

    const gagal: string[] = [];
    let terkirim = 0;

    for (const [i, id] of ids.entries()) {
      const orang = items.find((it) => it.id === id);
      const nama = orang?.applicantName ?? orang?.applicantEmail ?? id;

      // Tanpa sesi tidak ada jadwal yang bisa dikirim. Dilewati beserta
      // namanya, bukan diam-diam dianggap berhasil.
      if (!orang?.testSessionId) {
        gagal.push(`${nama}: belum punya sesi tes`);
        setMassalBusy({ selesai: i + 1, total: ids.length });
        continue;
      }

      const res = await fetchAtauGagal(`/api/hrd/sessions/${orang.testSessionId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'KIRIM_UNDANGAN',
          sertakanForm: true,
          formValidForDays: hari,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        gagal.push(`${nama}: ${json.message ?? 'gagal'}`);
      } else {
        const json = await res.json();
        // Surat yang gagal dibedakan dari yang terkirim, walau permintaannya
        // sendiri berhasil. "12 terkirim" yang sebenarnya 9 membuat tiga orang
        // menunggu jadwal yang tidak pernah sampai.
        if (json.email?.terkirim) terkirim += 1;
        else gagal.push(tulisGagalKirim(nama, 'undangannya gagal', json.email));
      }
      setMassalBusy({ selesai: i + 1, total: ids.length });
    }

    setMassalBusy(null);
    setPilih([]);
    router.refresh();

    if (gagal.length > 0) setError(`${gagal.length} perlu diperiksa: ${gagal.join(' · ')}`);
    if (terkirim > 0) {
      setNotice(`${terkirim} undangan interview beserta form kandidatnya dikirim lewat email.`);
    }
  }

  return (
    // Jarak antar-blok 14px, seperti mockup Oktober 2026.
    <div className="flex flex-col gap-3.5">
      {/* Satu daftar usulan untuk seluruh halaman, bukan satu per kartu lamaran.
          Dengan 200 lamaran, menggambarnya berulang berarti ratusan salinan
          daftar yang sama di dalam halaman. */}
      <datalist id="daftar-lowongan-lamaran">
        {posisiTersedia.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {/**
       * Bilah tab BERGARIS BAWAH, sama dengan halaman Dokumen & Form
       * (29 Agustus 2026). Sebelumnya tombol berlatar penuh di dalam kotak
       * putih — bentuk itu memakan tinggi dua kali lipat dan membungkus jadi
       * beberapa baris, persis masalah yang sudah dijawab `BilahTab`.
       *
       * Titik hijau + angka amber dihitung PER BARIS, bukan per tab: sejak tab
       * digabung, satu tab memuat orang yang sedang mengerjakan tesnya dan orang
       * yang hasilnya menunggu dibaca. Angka amber itulah yang membedakannya.
       */}
      {/* Garis bawah bilah digambar BilahTab sendiri; garis kedua di sini membuatnya dobel. */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <BilahTab<TabLamaran>
            label="Tahap rekrutmen"
            aktif={tab}
            /**
             * Tabnya berpindah lewat ALAMAT (lihat `href` di bawah), jadi yang
             * tinggal di sini cuma membereskan keadaan yang TIDAK ikut
             * berpindah bersama halaman.
             *
             * Centangan tindakan massal wajib dikosongkan: yang masih membawa
             * pilihan dari tab sebelumnya akan mengenai orang yang tidak sedang
             * dilihat siapa pun. Pilihan 20/50/100 justru TIDAK direset — itu
             * selera orangnya, dan mengembalikannya tiap pindah tab berarti ia
             * memilih ulang belasan kali sehari.
             */
            onPilih={(k) => {
              setPilih([]);
              if (k !== tab) setMemuat(true);
            }}
            /**
             * SEMUA tab ditampilkan (21 Oktober 2026, permintaan HRD) —
             * menggantikan tombol "Sudah tertutup" yang menyembunyikan tab
             * tertutup. Pemisah "|" di depan tab tertutup pertama yang
             * menjaga keduanya tetap terbaca sebagai dua kelompok.
             */
            // Tab Tes teknis lama hanya selama masih ada isinya (9i Tahap 7) —
            // sesi alur gabung tidak pernah masuk ke sana.
            butir={TABS.filter((k) => k !== 'TES_TEKNIS' || jumlah(k) > 0 || tab === k).map((k, i, daftar) => ({
              kunci: k,
              pemisahSebelum: TERTUTUP.has(k) && (i === 0 || !TERTUTUP.has(daftar[i - 1])),
              teks: tabLamaranLabel[k].text,
              judul: tabLamaranLabel[k].keterangan,
              href: alamatDengan({ tab: k }),
              jumlah: jumlah(k),
              menunggu: perluTinjau(k) > 0,
              // Latar amber pada angkanya hanya kalau SEBAGIAN isinya menunggu
              // dikerjakan. Kalau seluruhnya menunggu, angka utuhnya sudah
              // mengatakan itu — dan menandai semuanya membuat penandanya
              // berhenti berarti apa-apa.
              perhatian: perluTinjau(k) > 0 && perluTinjau(k) !== jumlah(k),
            }))}
          />
        </div>
      </div>

      {/**
        * TIDAK ADA LAGI KOTAK "BATAS KENA" — batasnya sendiri sudah tidak ada
        * (11 September 2026).
        *
        * Riwayatnya: kotak kotak-masuk dibuang saat barisnya diambil per
        * halaman, lalu kotak `BATAS_BARIS_CORONG` menyusul saat seluruh tab
        * ikut per halaman. Yang tersisa cuma pemeriksaan diri di bawah — dan ia
        * menjaga hal yang berbeda: bukan "ada yang belum termuat", melainkan
        * "ada yang tidak terhitung di tab mana pun".
        */}
      {/**
        * Selisih hitungan — pengaman terakhir, dan yang paling luas jangkauannya.
        *
        * Muncul kalau jumlah seluruh angka tab tidak sama dengan jumlah lamaran
        * tercatat. Apa pun sebabnya, artinya sama: **ada lamaran yang tidak
        * terhitung di tab mana pun**, jadi ia tidak bisa ditemukan siapa pun
        * lewat layar ini.
        *
        * Sengaja menyebut ANGKANYA, bukan cuma "ada yang tidak beres": selisih
        * 3 dan selisih 300 menuntut ketergesaan yang berbeda.
        */}
      {selisihHitungan !== 0 && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-800">
          <strong>
            {selisihHitungan > 0
              ? `${selisihHitungan} lamaran tidak terhitung di tab mana pun.`
              : `Ada ${Math.abs(selisihHitungan)} lamaran yang terhitung lebih dari sekali.`}
          </strong>{' '}
          Jumlah seluruh tab {jumlahSeluruhTab}, sementara yang tercatat {totalLamaran}. Angka
          pada tab tidak bisa dipercaya sampai ini dibereskan — sebutkan ke pengembang, dan
          sertakan kedua angka di atas.
        </p>
      )}

      {gandaCocok.length > 0 && (
        <div className={`${KELAS_KARTU} px-3.5 py-3 text-isi text-zinc-700`}>
          <p className="m-0">
            <strong>{gandaCocok.length}</strong> lamaran bertanda ganda cocok dengan pencarian ini. Lamaran ganda tidak muncul di tab mana
            pun.
          </p>
          <ul className="m-0 mt-1.5 list-none p-0">
            {gandaCocok.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
                <span className="font-medium text-zinc-900">{g.nama}</span>
                <span className="text-zinc-500">
                  · {tanggalPendekWib(g.receivedAt)} · {g.posisi ?? 'posisi —'}
                </span>
                <Lencana nada="amber">lamaran ganda dari {g.utama ? `lamaran ${tanggalPendekWib(g.utama.receivedAt)}` : 'lamaran yang sudah tidak ada'}</Lencana>
                {g.utama && (
                  <Link href={alamatKe(g.utama.id, tab)} className={KELAS_TAUTAN}>
                    Buka lamaran utama
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {sesiTanpaLamaran > 0 && (
        <p className={`${KELAS_KARTU} px-3.5 py-3 text-isi text-zinc-600`}>
          Ada <strong>{sesiTanpaLamaran}</strong> kandidat yang dibuatkan link tes tanpa lamaran.
          Mereka <strong>tidak muncul di halaman ini</strong>, tapi ada di{' '}
          <Link href="/hrd" className={KELAS_TAUTAN}>
            halaman Kandidat
          </Link>
          .
        </p>
      )}


      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">
          {error}
        </p>
      )}
      {dilewati && (
        <p className={`${KELAS_PERINGATAN} px-3.5 py-3 text-isi`} role="status">
          {dilewati}
        </p>
      )}
      {terputus && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900" role="alert">
          <p>
            <strong>
              Pengiriman {terputus.catatan.sebutan} yang dimulai{' '}
              {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(
                new Date(terputus.catatan.mulai),
              )}{' '}
              terputus di tengah.
            </strong>{' '}
            Menurut catatan server:
          </p>
          <p className="mt-1">
            Sudah diproses: {terputus.sudah.length > 0 ? terputus.sudah.join(', ') : 'belum ada'}.
          </p>
          <p className="mt-0.5">
            <strong>Belum</strong> (tetap “belum dikirim”):{' '}
            {terputus.belum.length > 0 ? terputus.belum.map((k) => k.nama).join(', ') : 'tidak ada'}.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {terputus.belum.length > 0 && terputus.catatan.jenis !== 'PENOLAKAN' && (
              <button
                type="button"
                onClick={() => {
                  const j = terputus.catatan.jenis as 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA';
                  setKirimFor({ jenis: j, ids: terputus.belum.map((k) => k.id) });
                  hapusCatatanKirim();
                  setTerputus(null);
                }}
                className={kelasTombol('utama', 'kecil')}
              >
                Kirim ke yang belum
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                hapusCatatanKirim();
                setTerputus(null);
              }}
              className={kelasTombol('sekunder', 'kecil')}
            >
              Tutup catatan
            </button>
          </div>
        </div>
      )}

      {/* Sesudah lompatan dari keping lamaran ganda: jalan pulang ke tab asal.
          `router.back()` mengembalikan halaman, saringan, dan urutannya persis —
          semuanya ada di alamat sebelumnya. */}
      {sorot && dariTab && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-isi text-amber-900">
          <span>Menampilkan lamaran lain dari email yang sama — barisnya disorot.</span>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push(`/hrd/lamaran?tab=${dariTab}`))}
            className="font-medium text-brand-600 underline transition hover:text-brand-750"
          >
            ← Kembali ke {tabLamaranLabel[dariTab].text}
          </button>
        </p>
      )}

      {notice && (
        <p className="rounded-xl border border-brand-200 bg-brand-25 px-3.5 py-3 text-isi text-brand-800">
          {notice}
        </p>
      )}

      {/**
       * Daftar lamaran berbentuk TABEL (29 Agustus 2026).
       *
       * Sebelumnya tiap lamaran satu kartu setinggi ±140px: nama beserta
       * lencananya di baris pertama, lalu delapan keterangan berlabel yang
       * mengalir memanjang, lalu tombolnya. Bentuk itu terbaca enak untuk SATU
       * orang — dan screening justru berarti membandingkan banyak orang
       * berturut-turut. Pada kartu, tiap keterangan berhenti di tempat yang
       * berbeda-beda tergantung panjang nama dan posisinya, jadi mata harus
       * mencari kolomnya lagi di tiap baris.
       *
       * Yang TIDAK muat jadi kolom tidak dibuang, melainkan pindah ke baris
       * rincian di bawah tiap baris: subjek email, siapa yang menarik, isi
       * emailnya, dan tautan ke sumbernya.
       *
       * Bergulir mendatar di layar sempit (`overflow-x-auto`) — bukan
       * membungkus. Kolom yang membungkus ke baris berikutnya berhenti jadi
       * kolom, dan tabel yang setengah membungkus lebih sulit dibaca daripada
       * kartu yang tidak pernah berpura-pura jadi tabel.
       *
       * **Tabelnya TETAP tergambar walau tabnya kosong** (29 Agustus 2026).
       * Sebelumnya seluruh tabel diganti satu kalimat di tengah kotak putih,
       * dan akibatnya tiap berpindah ke tab yang kosong, kepala kolomnya ikut
       * hilang — lalu muncul lagi di tab berikutnya. Bilah tab yang isinya
       * berganti-ganti bentuk membuat orang ragu apakah ia sedang melihat
       * layar yang sama.
       */}
      {/**
       * Pemilih jumlah baris (11 September 2026, permintaan HRD).
       *
       * Ditaruh DI ATAS tabel, bukan di bawahnya: yang memilih 100 melakukannya
       * sebelum membaca, bukan sesudah menggulir sampai habis.
       *
       * Angkanya disebut apa adanya — "20 dari 198" — supaya batasnya tidak
       * pernah terbaca sebagai "sudah semuanya". Itu kekeliruan yang persis sama
       * dengan yang baru dibetulkan pada jendela pemuatan halaman.
       */}
      {/**
       * BARIS SARINGAN di atas tabel (mockup Oktober 2026): Posisi, urutan, lalu
       * jumlah baris di ujung kanan. Penghitung "baris x–y dari z" pindah ke
       * kaki kartu tabel, tempat mockup menaruhnya.
       */}
      {/* SATU baris setinggi tetap (tabel pakem 9j): chip yang tidak muat
          digeser ke samping, tidak turun ke baris kedua — kalau turun, tabel di
          bawahnya bergeser setiap pindah tab. */}
      {/* SATU slot 54 px (23 November 2026, keputusan pemilik — mockup papan 2–3):
          tanpa centangan isinya baris saringan; begitu ada yang dicentang, bilah
          massal menggantikannya di tempat yang SAMA, jadi tabel tidak bergeser.
          Saringan memang mengosongkan centangan setiap kali diganti, jadi
          menyembunyikannya selagi mencentang tidak mengambil apa pun. Kalimat
          keterangan tab pindah ke tooltip nama sub-tab. 54 px juga memberi ruang
          bilah gulir di layar sempit tanpa memotong kotak isian. */}
      {terpilih.length > 0 ? (
      <div className="h-[54px]">
        <>
          {/* WhatsApp dan pembuatan link tes sengaja TIDAK ada di sini. Yang
              pertama harus satu per satu karena yang menekan kirim manusia; yang
              kedua menuntut memilih tes untuk masing-masing orang, dan pilihan
              borongan berarti sebagian mengerjakan tes yang tidak sesuai
              posisinya. Kalimatnya jadi keterangan bilah (mockup Oktober 2026). */}
          <BilahTindakanMassal
            judul={`${terpilih.length} dipilih`}
            keterangan={
              massalBusy ? (
                <>
                  <strong className="font-semibold text-white">
                    Mengerjakan… {massalBusy.selesai}/{massalBusy.total}
                  </strong>{' '}
                  Boleh membuka CV. Jangan pindah tab, muat ulang, atau menutup halaman ini
                  sampai selesai.
                </>
              ) : (
                tab === 'BELUM_SCREENING'
                  ? 'Jendelanya sama dengan tombol di baris, untuk banyak orang sekaligus.'
                  : tab === 'LOLOS_CV' || tab === 'PSIKOTES'
                    ? 'Masing-masing memakai isi dan template lowongannya sendiri. WhatsApp tampil sebagai antrean yang Anda buka satu per satu.'
                    : 'Yang tidak memenuhi syarat dilewati beserta alasannya'
              )
            }
          >
            {massalBusy ? null : (
              <>
                {MASSAL_TAB[tab].includes('KIRIM_PRESCREENING') && (
                  <button
                    onClick={() => {
                      // Mode campuran DITOLAK, bukan ditebak (20 Oktober 2026,
                      // siang): WhatsApp dan tautan aplikasi dua jendela yang
                      // berbeda. Penolakannya menyebut nama-namanya.
                      const wa = terpilih.filter(prescreeningLewatWa);
                      const aplikasi = terpilih.filter((i) => !prescreeningLewatWa(i));
                      if (wa.length > 0 && aplikasi.length > 0) {
                        setNotice(
                          `Yang dicentang mencampur dua cara prescreening. Kirim terpisah. Lewat WhatsApp: ${wa
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}. Lewat aplikasi: ${aplikasi
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}.`,
                        );
                        return;
                      }
                      setKirimFor({
                        jenis: wa.length > 0 ? 'PRESCREENING_WA' : 'PRESCREENING',
                        ids: terpilih.map((i) => i.id),
                      });
                    }}
                    className={kelasTombolBilah('utama')}
                  >
                    Kirim prescreening…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('KIRIM_TES') && (
                  <button
                    onClick={() => {
                      // P1 (24 November 2026): yang memegang tautan tes teknis lama
                      // DILEWATI beserta namanya — server ikut menolaknya.
                      const jalan = terpilih.filter((i) => !i.tautanTeknisLama);
                      const lewat = terpilih
                        .filter((i) => i.tautanTeknisLama)
                        .map((i) => i.applicantName ?? i.applicantEmail);
                      if (jalan.length === 0) {
                        setError(`${PESAN_TAUTAN_TEKNIS_LAMA} (${lewat.join(', ')})`);
                        return;
                      }
                      setError(null);
                      if (lewat.length > 0) setNotice(`Dilewati, sudah memegang tautan tes teknis lama: ${lewat.join(', ')}.`);
                      setKirimFor({ jenis: 'PSIKOTES', ids: jalan.map((i) => i.id) });
                    }}
                    className={kelasTombolBilah('utama')}
                  >
                    Kirim link psikotes…
                  </button>
                )}

                {/* Tab Interview (9j butir 3): "Atur jadwal & kirim undangan" = jendela
                    jadwal MASSAL (Tahap 5). Yang sudah dijadwalkan dilewati di dalamnya. */}
                {MASSAL_TAB[tab].includes('ATUR_JADWAL_MASSAL') && (
                  <button
                    onClick={() => {
                      // Satu lowongan saja: penilai & bagian "berlaku untuk semua" milik satu lowongan.
                      const l = satuLowonganSaja(
                        terpilih.map((i) => ({ nama: i.applicantName ?? i.applicantEmail, positionId: i.positionId })),
                      );
                      if (!l.ok) {
                        setError(l.alasan);
                        return;
                      }
                      setError(null);
                      setJadwalBaru({
                        sasaran: terpilih.map((i) =>
                          i.testSessionId
                            ? { id: i.testSessionId, dari: 'sesi' as const, nama: i.applicantName ?? i.applicantEmail }
                            : { id: i.id, dari: 'lamaran' as const, nama: i.applicantName ?? i.applicantEmail },
                        ),
                        posisi: posisiDari(terpilih[0]),
                      });
                    }}
                    className={kelasTombolBilah('putih')}
                  >
                    Atur jadwal &amp; kirim undangan…
                  </button>
                )}
                {MASSAL_TAB[tab].includes('PINDAH_OFFERING') && (
                  <button
                    onClick={() => setTanyaOffering(terpilih.map((i) => i.id))}
                    className={kelasTombolBilah('utama')}
                  >
                    Pindahkan ke Offering…
                  </button>
                )}

                {/* Tombolnya SELALU muncul, walau pilihannya nanti ditolak —
                    aturan yang sama dengan hapus lowongan, dan alasannya sama:
                    penolakannya sendiri yang perlu dibaca. Yang mencentang dua
                    lowongan lalu menemukan tombolnya hilang tidak punya cara
                    tahu kenapa. */}
                {MASSAL_TAB[tab].includes('KIRIM_HASIL') && (
                  <button
                    onClick={() => {
                      const lowongan = satuLowonganSaja(
                        terpilih.map((i) => ({
                          nama: i.applicantName ?? i.applicantEmail,
                          positionId: i.positionId,
                        })),
                      );
                      if (!lowongan.ok) {
                        setError(lowongan.alasan);
                        return;
                      }
                      /**
                       * Yang belum punya sesi tes tidak mungkin ada di tab ini,
                       * tapi dijaga juga: tanpa sesi tidak ada hasil apa pun
                       * untuk dikirim, dan yang lolos ke jendelanya cuma akan
                       * jadi baris "tidak ditemukan" yang tidak bisa dijelaskan.
                       */
                      const tanpaSesi = terpilih.filter((i) => !i.testSessionId);
                      if (tanpaSesi.length > 0) {
                        setError(
                          `Belum punya sesi tes: ${tanpaSesi
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}.`,
                        );
                        return;
                      }
                      setError(null);
                      setHasilMassalFor(terpilih.map((i) => i.testSessionId as string));
                    }}
                    className={kelasTombolBilah('utama')}
                  >
                    Kirim hasil ke user…
                  </button>
                )}

                {/* Lowongannya DITANYAKAN lebih dulu, sama seperti tombol per
                    baris. Tanpa itu, satu tekan bisa menandai dua puluh orang
                    lolos CV tanpa posisi — lalu masing-masingnya tetap harus
                    dibuka satu per satu untuk dipetakan. */}
                {MASSAL_TAB[tab].includes('LOLOS_CV') && (
                  <button
                    onClick={() => setPindahFor(terpilih.map((i) => i.id))}
                    className={kelasTombolBilah('utama')}
                  >
                    Pindahkan ke Lolos CV…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('PINDAH_PSIKOTES') && (
                  <button
                    onClick={() => setTanyaPindah(terpilih.map((i) => i.id))}
                    className={kelasTombolBilah('utama')}
                  >
                    {/* Tujuan dari kandidat yang memang bisa dipindah — beda lowongan
                        bisa beda tujuan ("Psikotes / Interview"). */}
                    {(() => {
                      const keMana = gabungTujuan(terpilih.filter((i) => i.pindahPsikotes.boleh).map(tujuanLanjut), 'Psikotes');
                      return `${kataPindah(keMana)} ${keMana}…`;
                    })()}
                  </button>
                )}
                {MASSAL_TAB[tab].includes('PINDAH_INTERVIEW') && (
                  <button
                    onClick={() => setTanyaKeputusanTes({ jenis: 'INTERVIEW', ids: terpilih.map((i) => i.id) })}
                    className={kelasTombolBilah('utama')}
                  >
                    Pindahkan ke {gabungTujuan(terpilih.filter((i) => i.keputusanTes.pindah.boleh).map(tujuanLolosTes), 'Interview')}…
                  </button>
                )}
                {MASSAL_TAB[tab].includes('CADANGKAN_TES') && (
                  <button
                    onClick={() => setTanyaKeputusanTes({ jenis: 'RESERVE', ids: terpilih.map((i) => i.id) })}
                    className={kelasTombolBilah('cadangan')}
                  >
                    Cadangkan…
                  </button>
                )}
                {MASSAL_TAB[tab].includes('TUNDA') && (
                  <button
                    onClick={() =>
                      setTanyaCadangan(terpilih.map((i) => ({ id: i.id, nama: i.applicantName ?? i.applicantEmail })))
                    }
                    className={kelasTombolBilah('cadangan')}
                  >
                    Cadangkan…
                  </button>
                )}

                {/* Tidak lolos massal HANYA untuk yang belum punya hasil untuk
                    ditinjau (keputusan HRD bagian 7) — Inbox, Lolos CV yang belum
                    menjawab, Psikotes yang belum mulai. Yang tidak memenuhi
                    disebut namanya, bukan diam-diam dilewati. */}
                {MASSAL_TAB[tab].includes('TIDAK_LOLOS') && (
                  <button
                    onClick={() => {
                      // Aturan yang SAMA dengan server (`bolehTidakLolosMassal()`),
                      // dihitung per baris di `page.tsx`.
                      // Yang tidak memenuhi syarat DILEWATI beserta sebabnya (9g),
                      // bukan menghentikan seluruh pilihan.
                      const jalan = terpilih.filter((i) => i.tidakLolosMassal);
                      const lewat = terpilih
                        .filter((i) => !i.tidakLolosMassal)
                        .map((i) => `${i.applicantName ?? i.applicantEmail}: ${i.tidakLolos.boleh ? 'tinjau satu per satu dulu' : i.tidakLolos.sebab}`);
                      if (jalan.length === 0) {
                        setError(`Tidak ada yang bisa ditandai tidak lolos: ${lewat.join(' · ')}`);
                        return;
                      }
                      setError(null);
                      setKeluarFor({ ids: jalan.map((i) => i.id), tahap: tab, dilewati: lewat });
                    }}
                    className={kelasTombolBilah('bahaya')}
                  >
                    Tidak lolos…
                  </button>
                )}

                <button onClick={() => setPilih([])} className={kelasTombolBilah('hantu')}>
                  Batal pilih
                </button>
              </>
            )}
          </BilahTindakanMassal>

          {/* Panel "Tidak lolos" massal lama DIGANTI jendela Tidak lolos berpilihan kabar (20 Oktober 2026). */}
        </>
      </div>
      ) : (
      <div className="flex h-[54px] flex-nowrap items-center gap-2 overflow-x-auto overflow-y-hidden [&>*]:shrink-0">
          {/* PENCARIAN (F1, 23 November 2026): nama, email, nomor HP — di SEMUA
              tab. Server yang menyaring (alamat `?cari=`), jadi angka tiap tab
              ikut berubah; sesudah mencari, halaman lompat ke tab pertama yang
              berisi hasil kalau tab ini kosong. */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const v = teksCari.trim();
              setPilih([]);
              lompatKeHasil.current = Boolean(v);
              pindah(alamatDengan({ cari: v || null, hal: 1 }));
            }}
            className="flex items-center gap-1"
          >
            <label className="relative flex items-center">
              <IconCari className="pointer-events-none absolute left-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                value={teksCari}
                onChange={(e) => setTeksCari(e.target.value)}
                placeholder="Cari nama, email, HP"
                aria-label="Cari kandidat (nama, email, atau nomor HP) — tekan Enter"
                title="Tekan Enter untuk mencari di semua tab"
                maxLength={80}
                className={`${KELAS_ISIAN} w-52 py-1.5 pl-8 ${cariDipilih ? 'border-brand-600 bg-brand-100' : ''}`}
              />
            </label>
            {cariDipilih && (
              <button
                type="button"
                onClick={() => {
                  setTeksCari('');
                  setPilih([]);
                  pindah(alamatDengan({ cari: null, hal: 1 }));
                }}
                className={kelasTombol('sekunder', 'kecil')}
                aria-label="Hapus pencarian"
              >
                ✕
              </button>
            )}
            {cariDipilih && totalHasilCari === 0 && (
              <span className="text-meta font-medium text-amber-800">Tidak ditemukan di tab mana pun</span>
            )}
          </form>
          <span aria-hidden className="h-6 w-px bg-zinc-200" />
          {/*
            SARINGAN POSISI (14 September 2026, permintaan HRD). Sejak mockup
            Oktober 2026 ia berdiri di baris ini, bukan di kepala kolom Posisi —
            aturannya tidak berubah. Bukan menyaring baris di browser — ia
            berpindah ALAMAT, dan server yang menyaring: angka tab dan halamannya
            harus ikut tersaring, sedangkan browser cuma memegang satu halaman.

            Kembali ke halaman satu, dan centangan dikosongkan: yang tercentang
            di bawah saringan lama bisa tidak terlihat lagi di bawah saringan
            baru, lalu ikut terkena tindakan massal.

            Selalu tampil, walau tabnya kosong: tab yang kosong KARENA saringan
            harus tetap punya jalan untuk melepasnya.
          */}
          <label htmlFor="saring-posisi" className="flex items-center gap-1.5 text-meta text-zinc-600">
            Posisi
            <Pilihan
              id="saring-posisi"
              value={posisiDipilih ?? ''}
              onChange={(e) => {
                setPilih([]);
                pindah(alamatDengan({ posisi: e.target.value || null, hal: 1 }));
              }}
              className={`${KELAS_ISIAN} max-w-[16rem] py-1.5 ${
                posisiDipilih ? 'border-brand-600 bg-brand-100 font-medium text-brand-800' : ''
              }`}
            >
              <option value="">Semua posisi</option>
              {/* Lowongan ditutup TIDAK ditawarkan satu per satu (M1) — kecuali
                  yang sedang dipilih (tautan "Lihat di Progress rekrutmen" dari
                  Rincian lowongan); semuanya terwakili SATU butir di ujung. */}
              {opsiLowongan(lowonganTerurut, [posisiDipilih]).map((l) => (
                <option key={l.id} value={l.id}>
                  {sebutanLowongan(l)}
                  {lowonganDitutup(l) ? ' (ditutup)' : ''}
                </option>
              ))}
              <option value={POSISI_BELUM_DIPETAKAN}>Belum dipetakan</option>
              {(berjalanDitutup > 0 || posisiDipilih === POSISI_DITUTUP) && (
                <option value={POSISI_DITUTUP}>Lowongan ditutup ({berjalanDitutup} kandidat)</option>
              )}
            </Pilihan>
          </label>
          {/* SARINGAN KEADAAN = DROPDOWN (12 November 2026, permintaan HRD) —
              menggantikan deretan chip yang membuat baris ini bergulir mendatar.
              Angkanya tetap dari server, memilih tetap berpindah ALAMAT. */}
          {perKeadaan && tab === 'LOLOS_CV' && (
            <SaringPilihan
              id="saring-keadaan"
              label="Keadaan"
              nilai={keadaanDipilih}
              semua={`Semua ${jumlah(tab)}`}
              opsi={KEADAAN_BERCHIP.filter((k) => chipTampil(tab, k, perKeadaan[k], keadaanDipilih)).map((k) => ({
                nilai: k,
                teks: `${LABEL_CHIP.LOLOS_CV[k]} ${perKeadaan[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ keadaan: v, hal: 1 }));
              }}
            />
          )}
          {perKeadaan && tab === 'INTERVIEW' && (
            <SaringPilihan
              id="saring-keadaan"
              label="Keadaan"
              nilai={keadaanDipilih}
              semua={`Semua ${jumlah(tab)}`}
              opsi={KEADAAN_BERCHIP_INTERVIEW.filter((k) => k !== 'SURAT_TERTAHAN' || perKeadaan[k] > 0 || keadaanDipilih === k).map((k) => ({
                nilai: k,
                teks: `${LABEL_KEADAAN_INTERVIEW[k].teks} ${perKeadaan[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ keadaan: v, hal: 1 }));
              }}
            />
          )}
          {perLencana && tab === 'PSIKOTES' && (
            <SaringPilihan
              id="saring-lencana"
              label="Keadaan"
              nilai={lencanaDipilih}
              semua={`Semua ${jumlah(tab)}`}
              opsi={LENCANA_BERCHIP.filter((k) => k !== 'LINK_BARU_BELUM_DIKIRIM' || perLencana[k] > 0 || lencanaDipilih === k).map((k) => ({
                nilai: k,
                teks: `${LABEL_LENCANA[k]} ${perLencana[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ lencana: v, hal: 1 }));
              }}
            />
          )}
          {perAlasan && tab === 'TIDAK_LOLOS' && (
            <SaringPilihan
              id="saring-alasan"
              label="Alasan"
              nilai={alasanDipilih}
              semua={`Semua alasan ${jumlah(tab)}`}
              opsi={SARING_ALASAN.filter((k) => perAlasan[k] > 0 || alasanDipilih === k).map((k) => ({
                nilai: k,
                teks: `${LABEL_SARING_ALASAN[k]} ${perAlasan[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ alasan: v, hal: 1 }));
              }}
            />
          )}
          {/* ANTREAN WHATSAPP tab ini, SEJAJAR saringan (T13, 23 November 2026,
              keputusan pemilik) — dulu baris sendiri di bawah saringan, yang
              mendorong tabel ke bawah. Hanya antrean tab ini; di layar sempit baris
              saringan bergulir mendatar (flex-nowrap), tombolnya tidak terpotong. */}
          {antreanTab && !antreanTerbuka && (
            <>
              <span aria-hidden className="h-6 w-px bg-zinc-200" />
              <button
                onClick={() => {
                  // Dibaca ulang dari server setiap kali dibuka lagi (H7b) —
                  // keadaan kandidat bisa berubah selama jendelanya tertutup.
                  void muatAntrean();
                  setAntreanTerbuka(true);
                }}
                className={kelasTombol('sekunder', 'kecil')}
              >
                Antrean WA: {antreanTab.butir.filter((b) => b.dibukaPada).length}/
                {antreanTab.butir.filter((b) => b.kirimanId && (b.dibukaPada || !b.alasan)).length} dibuka — lanjutkan
              </button>
            </>
          )}
          {tampil.length > 0 && (
          <>
          {/**
            * Pembalik urutan — HANYA di dua tab kotak masuk (11 September 2026,
            * permintaan HRD).
            *
            * Bawaannya "terbaru dulu", karena yang dikejar sehari-hari memang
            * lamaran yang baru datang. Tapi pada tumpukan 800 lamaran, itu juga
            * yang membuat email lama terus terdorong ke bawah dan tidak pernah
            * tersentuh — "terlama dulu" satu-satunya cara membereskan antrean
            * dari depan sampai habis.
            *
            * Tidak muncul di tab lain: isinya sudah diurutkan menurut KEADAAN
            * (yang menuntut tindakan naik ke atas), dan membalik urutannya di
            * sana justru menenggelamkan yang perlu dikerjakan.
            */}
          {/* Sepasang chip, bukan satu tombol pembalik (mockup Oktober 2026):
              keduanya terlihat, jadi urutan yang sedang berlaku terbaca tanpa
              menekan apa pun. Chip yang sudah aktif tidak memuat ulang apa pun. */}
          {tabKotakMasuk && (
            <>
              <ChipSaring
                aktif={urutKotak === 'baru'}
                title="Kembali ke halaman pertama"
                onClick={() => {
                  if (urutKotak !== 'baru') pindah(alamatDengan({ urut: 'baru', hal: 1 }));
                }}
              >
                Terbaru dulu
              </ChipSaring>
              <ChipSaring
                aktif={urutKotak === 'lama'}
                title="Kembali ke halaman pertama"
                onClick={() => {
                  if (urutKotak !== 'lama') pindah(alamatDengan({ urut: 'lama', hal: 1 }));
                }}
              >
                Terlama dulu
              </ChipSaring>
            </>
          )}
          <span className="flex-auto" />
          {/**
            * Urutan menurut CV dibuka — HANYA tab Lolos CV (15 September 2026,
            * permintaan HRD). Diurutkan server pada seluruh tab; yang belum pernah
            * dibuka akun ini selalu di paling bawah. Mengganti urutan kembali ke
            * halaman satu dan mengosongkan centangan: urutan baru menaruh orang
            * yang berbeda di layar.
            */}
          {tab === 'LOLOS_CV' && (
            <label className="flex items-center gap-1.5 text-meta text-zinc-600">
              Urutkan
              <Pilihan
                value={urutDibuka ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setPilih([]);
                  pindah(
                    alamatDengan({ dibuka: v === 'baru' || v === 'lama' ? v : null, hal: 1 }),
                  );
                }}
                className={`${KELAS_ISIAN} py-1.5`}
              >
                <option value="">Bawaan</option>
                <option value="baru">Terakhir dibuka dulu</option>
                <option value="lama">Paling lama dibuka dulu</option>
              </Pilihan>
            </label>
          )}
          {/* "Tampilkan … baris" pindah ke kaki tabel (23 November 2026): di sini
              ujungnya terpotong begitu tombol antrean WhatsApp ikut tampil. */}
          </>
          )}
      </div>
      )}


      {/**
       * Tingginya dibatasi ±20 baris lalu bergulir SENDIRI (permintaan HRD).
       *
       * Yang bergulir isinya, bukan halamannya — jadi bilah tab dan tombol
       * tindakan massal tetap terlihat selagi menelusuri daftar panjang. Kepala
       * kolomnya `sticky` supaya tidak ikut hilang saat digulir; tabel yang
       * kehilangan kepala kolom di baris ketujuh puluh berhenti bisa dibaca.
       *
       * Tingginya TETAP sejak tabel pakem (9j, 5 November 2026) — dulu `max-h`,
       * sehingga tab pendek membuat seluruh area di bawahnya melompat naik.
       */}
      <div className={`${KELAS_KARTU} overflow-hidden`}>
      {/* `scrollbar-gutter: stable` (26 Oktober 2026): scrollbar tegak wadah ini
          dulu hanya muncul kalau barisnya lebih dari ±20, dan di Windows ia
          memakan ±17px — kolom berlebar sisa ikut menyempit tiap pindah tab atau
          saringan. Ruangnya sekarang selalu disediakan. */}
      {/* TABEL PAKEM (9j, keputusan pemilik 5 November 2026) — SATU kerangka
          kolom untuk semua tab (`KOLOM_PAKEM`, kerangka-tabel.ts, dikunci
          cek:tahap). Lebar tetap; hanya Pelamar & Posisi yang melebar di layar
          > 1440 (satuan `cqw` wadah ini). Tinggi area tetap (kepala 45 + 8 baris
          × 78) dan ruang scrollbar selalu disediakan, jadi pindah tab, halaman,
          atau saringan tidak menggeser apa pun — yang berubah hanya isi. */}
      <div className="h-[669px] overflow-auto [container-type:inline-size] [scrollbar-gutter:stable]">
      <table className={`${KELAS_TABEL.tabel} table-fixed`} style={{ width: LEBAR_TABEL_CSS }}>
        <colgroup>
          {kolomTab(tab).map((k) => (
            <col key={k.kunci} style={{ width: lebarCss(k) }} />
          ))}
        </colgroup>
        {/* `sticky` supaya kepala kolom tetap terlihat selagi isinya digulir.
            `z-10` menahannya di atas isi baris. */}
        <thead className="sticky top-0 z-10">
          <tr>
            {/* Centang SELALU ada (tabel pakem): di tab tanpa aksi massal ia
                tampil mati, supaya kolom Pelamar tidak bergeser.
                Centang & Pelamar menempel di kiri hanya mulai `sm` (putaran 3):
                di HP 360px lebar keduanya + kolom Tindakan yang menempel di
                kanan melebihi layar, dan Pelamar menutupi tombol baris. */}
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} sm:sticky sm:left-0 z-20 pl-4`}>
              <input
                type="checkbox"
                aria-label={`Pilih semua yang ditampilkan (${tampil.length})`}
                title={
                  !siap
                    ? 'Memuat…'
                    : MASSAL_TAB[tab].length > 0
                      ? `Pilih semua yang ditampilkan (${tampil.length})`
                      : 'Tab ini tidak punya tindakan massal'
                }
                disabled={tampil.length === 0 || MASSAL_TAB[tab].length === 0 || memuat || !siap}
                checked={terpilih.length === tampil.length && tampil.length > 0}
                onChange={(e) => setPilih(e.target.checked ? tampil.map((i) => i.id) : [])}
                className="h-4 w-4 accent-brand-600 disabled:opacity-40"
              />
            </th>
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} sm:sticky sm:left-[44px] z-20`}>Pelamar</th>
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>Status</th>
            {TAB_TANPA_KHUSUS.includes(tab) ? null : (
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} truncate`}>
              {JUDUL_KHUSUS[tab]}
              {tab === 'INTERVIEW' && <span aria-hidden> ▲</span>}
            </th>
            )}
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>Posisi</th>
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>Diterima</th>
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>CV</th>
            {/* T055: di layar < 1440px (mis. 1366) Tindakan menempel di kanan, seperti
                Centang + Pelamar di kiri — lebar pakem kolom tidak diubah. */}
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} sticky right-0 z-20 pr-4 text-right`}>Tindakan</th>
          </tr>
        </thead>
        <tbody>
      {/* BARIS KERANGKA selama memuat (tabel pakem 9j) — setinggi baris biasa,
          kolom yang sama, jadi tidak ada yang melompat saat data tiba. */}
      {memuat ? (
        Array.from({ length: 8 }, (_, i) => (
          <tr key={`kerangka-${i}`} aria-hidden className="h-[78px] bg-white">
            {kolomTab(tab).map((k) => (
              <td key={k.kunci} className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {k.kunci === 'pilih' ? (
                  <span className="mt-0.5 block h-4 w-4 rounded bg-zinc-100" />
                ) : k.kunci === 'tindakan' ? (
                  <span className="ml-auto block h-9 w-40 animate-pulse rounded-lg bg-zinc-100" />
                ) : (
                  <>
                    <span className="block h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
                    <span className="mt-2 block h-3 w-1/2 animate-pulse rounded bg-zinc-100" />
                  </>
                )}
              </td>
            ))}
          </tr>
        ))
      ) : (
      <>
      {/* Kosongnya tab yang menunggu HRD adalah KABAR BAIK, dan kalimatnya
          sebaiknya mengatakan begitu — bukan "tidak ada data", yang terbaca
          seperti sesuatu yang hilang.

          Satu-satunya keadaan kosong di halaman ini (27 Oktober 2026): kartu
          kosong terpisah di atas tabel dibuang, karena mengulang baris ini.
          "Belum ada lamaran tercatat" hanya kalau SELURUH database kosong —
          `items` cuma berisi tab yang dibuka, jadi tab kosong biasa dulu ikut
          berbunyi begitu. */}
      {tampil.length === 0 && (
        <tr>
          <td colSpan={kolomTab(tab).length} className="px-4 py-12 text-center text-isi text-tinta-redup">
            {totalLamaran === 0
              ? 'Belum ada lamaran. Tekan “+ Input lamaran” untuk menarik email, mengetik manual, atau mengimpor CSV.'
              : tab === 'BELUM_SCREENING'
                ? 'Tidak ada lamaran yang menunggu diputuskan.'
                : `Belum ada lamaran di “${tabLamaranLabel[tab].text}”.`}
          </td>
        </tr>
      )}

      {tampil.map((it) => {
        const badge = statusLabel[it.status];
        const sedang = busy === it.id;
        // Lamaran dari email tidak membawa posisi; subjeknya ditebak di sini
        // hanya untuk ditampilkan, tidak pernah disimpan tanpa dilihat HRD.
        const usulan = it.positionApplied ? null : usulanPosisi(it.subject);

        /**
         * Sebutan posisinya, lewat SATU fungsi bersama (`sebutanPosisi()`).
         *
         * Dipakai kolom ini, jendela tinjauan, dan naskah surat. Kalau masing-
         * masing menyusunnya sendiri, penyimpangannya muncul sebagai kandidat
         * yang di tabel tertulis "Internship Data Analyst" sementara surat
         * undangannya menyebut "Data Analyst" — lalu orangnya bertanya mana yang
         * benar.
         */
        const lowonganTerpetakan = it.positionId
          ? (lowongan.find((l) => l.id === it.positionId) ?? null)
          : null;
        const sebutan = sebutanPosisi(
          lowonganTerpetakan
            ? {
                name: lowonganTerpetakan.name,
                jabatan: lowonganTerpetakan.jabatan,
                posisi: lowonganTerpetakan.posisi,
              }
            : null,
          it.positionApplied ?? usulan,
        );

        /**
         * Bagian mana dari data diri kandidat yang tidak cocok dengan lamarannya.
         *
         * Nama yang di lamaran memang kosong TIDAK dihitung berbeda — banyak
         * akun email tidak memasang nama tampilan, dan menandainya sebagai
         * "berbeda" akan menyalakan peringatan pada hampir semua pelamar sampai
         * peringatannya berhenti berarti apa-apa.
         */
        const beda: string[] = [];
        if (it.kandidat) {
          if (it.applicantName && samakan(it.kandidat.nama) !== samakan(it.applicantName)) {
            beda.push('nama');
          }
          if (samakan(it.kandidat.email) !== samakan(it.applicantEmail)) beda.push('email');
        }

        /**
         * Apakah baris kedua di bawah lamaran ini perlu digambar sama sekali.
         *
         * Baris itu hanya wadah untuk panel yang terbuka dari menu Tindakan —
         * kotak alasan, naskah WhatsApp, tautan yang baru terbit — beserta
         * catatan yang sudah tersimpan. Sejak "Rincian lamaran" pindah jadi
         * jendela mengambang, isinya kosong pada hampir semua baris, dan sel
         * kosong yang tetap digambar tetap memakan tinggi `pb-3`-nya: tiga
         * ratus lamaran berarti separuh daftar tergeser keluar layar tanpa satu
         * pun keterangan tambahan yang didapat.
         */
        const adaPanel =
          tolakFor === it.id ||
          waFor === it.id;

        return (
          <Fragment key={it.id}>
            {/* Baris yang dicentang berlatar hijau sangat muda (mockup Oktober
                2026) — yang akan terkena tindakan massal terbaca sekilas. */}
            <tr
              id={`lamaran-${it.id}`}
              className={`h-[78px] align-top transition-colors duration-700 ${
                sorotAktif === it.id
                  ? 'bg-amber-50 shadow-[inset_0_0_0_2px_theme(colors.amber.300)]'
                  : pilih.includes(it.id)
                    ? KELAS_TABEL.terpilih
                    : 'bg-white hover:bg-zinc-50'
              }`}
            >
              {/* Kolom centang selalu ada walau tabnya tidak punya tindakan
                  massal — kolom yang muncul-hilang membuat lebar seluruh tabel
                  bergeser tiap ganti tab, dan mata kehilangan tempat membaca. */}
              {/* Pilih + Pelamar menempel di kiri saat digulir menyamping;
                  latarnya `inherit` dari baris (putih / disentuh / terpilih). */}
              <td className={`${KELAS_TABEL.selPakem} sm:sticky sm:left-0 z-[1] bg-inherit pl-4`}>
                {/* Selalu ada (tabel pakem); mati di tab tanpa aksi massal. Fieldset
                    mati sampai siap: centang sebelum itu tampak tanpa masuk `pilih`. */}
                <fieldset disabled={!siap} className="contents">
                <input
                  type="checkbox"
                  aria-label={`Pilih ${it.applicantName ?? it.applicantEmail}`}
                  disabled={MASSAL_TAB[it.tab].length === 0}
                  title={
                    MASSAL_TAB[it.tab].length === 0
                      ? 'Tab ini tidak punya tindakan massal'
                      : !siap
                        ? 'Memuat…'
                        : undefined
                  }
                  checked={pilih.includes(it.id)}
                  onChange={(e) =>
                    setPilih((lama) =>
                      e.target.checked ? [...lama, it.id] : lama.filter((x) => x !== it.id),
                    )
                  }
                  className="mt-0.5 h-4 w-4 accent-brand-600 disabled:opacity-40"
                />
                </fieldset>
              </td>

              {/* PELAMAR — nama, alamat, nomor. Ketiganya satu kolom karena
                  ketiganya menjawab satu pertanyaan: ini siapa. */}
              <td className={`${KELAS_TABEL.selPakem} sm:sticky sm:left-[44px] z-[1] bg-inherit overflow-hidden`}>
                {/* Tanpa ubin inisial sejak mockup Oktober 2026: nama 13/600
                    di atas alamat 12px sudah cukup jadi jangkar mata, dan ubin
                    itu memakan lebar kolom yang justru dibutuhkan nama panjang. */}
                <div className="min-w-0">
                  {/* Nama boleh DUA baris (26 Oktober 2026), lalu dipotong;
                      utuhnya di tooltip dan Rincian. */}
                  {/* Ikon catatan (keputusan pemilik 5 November 2026): kandidat yang punya
                      catatan HRD diberi ikon kecil di samping namanya — isinya saat
                      disorot (dipotong), lengkapnya di Detail kandidat. Ikon 14px di
                      baris nama yang sama: tinggi baris & lebar kolom tidak berubah. */}
                  <p className="flex min-w-0 items-center gap-1 font-bold text-tinta">
                    <span className="truncate" title={it.applicantName ?? it.applicantEmail}>
                      {it.applicantName ?? it.applicantEmail}
                    </span>
                    {it.note && (
                      <span
                        className="shrink-0 text-tinta-redup"
                        title={`Catatan: ${it.note.length > 200 ? `${it.note.slice(0, 200)}…` : it.note}`}
                        aria-label="Ada catatan HRD"
                      >
                        <IconCatatan className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </p>
                  {/* Alamat dan nomor SATU baris (21 Oktober 2026): baris tabel
                      paling tinggi dua baris. Utuhnya di tooltip dan Rincian.
                      Kapsul "Lamaran ganda" / "Pernah melamar …" (R-01, 27 Nov 2026,
                      menggantikan keping ⧉) di AWAL baris ini, bukan sebaris nama:
                      kolom Pelamar pakem 214px (mockup 300px) — keputusan pemilik
                      27 Nov 2026. Nama utuh di baris 1; yang mengalah emailnya ("…"). */}
                  <p className="flex min-w-0 items-center gap-1.5 text-meta text-tinta-redup">
                    <KapsulOrang it={it} buka={() => setRincianFor(it.id)} lompat={(id) => router.push(alamatKe(id, it.tab))} />
                    <span className="truncate" title={[it.applicantEmail, it.phone].filter(Boolean).join(' · ')}>
                      {it.applicantEmail}
                      {it.phone && <> · {it.phone}</>}
                    </span>
                  </p>
                </div>
              </td>

              {/* KEADAAN — seluruh penanda dikumpulkan di satu kolom, paling tinggi
                  DUA baris. Sejak 13 November 2026 susunannya diputuskan
                  `susunStatus()` + `susunPenanda()`, bukan `flex-wrap`: yang
                  tidak muat dikumpulkan di "+N" bertooltip, bukan terpotong
                  diam-diam (dulu "Diam N hari", "Cek nama", dan "Penilaian
                  berubah" hilang tanpa tanda). */}
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                <SelStatus
                  s={susunStatus(
                    it,
                    beda,
                    sekarangMs,
                    baruTerkirim.has(it.id),
                    // Lowongan mode WhatsApp yang memasang prescreening tapi belum punya
                    // template (H7b): kandidatnya TERTAHAN di Lolos CV, dan yang menahannya
                    // perlu terbaca beserta jalan keluarnya. Sejak 27 Nov 2026 di kolom
                    // Status (baris 2) — di kolom Posisi yang sempit ia terpotong.
                    it.tab === 'LOLOS_CV' && it.keadaan === 'BELUM_DIKIRIM' && lowonganTerpetakan?.templatePrescreeningKurang
                      ? `/hrd/template-pesan?tab=prescreening&lowongan=${encodeURIComponent(lowonganTerpetakan.id)}`
                      : null,
                  )}
                />
              </td>
              {/* KOLOM KHUSUS TAB (tabel pakem 9j) — slot dan lebar yang sama di
                  semua tab; isinya dihitung server (`isiKolomKhusus()`): Sumber ·
                  Prescreening · Progres tes · Jadwal interview · Penawaran ·
                  Tanggal masuk · Dicadangkan · Mundur · Alasan. Dua baris, sisanya
                  "…" dengan teks lengkap saat disorot. */}
              {TAB_TANPA_KHUSUS.includes(it.tab) ? null : (
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {(() => {
                  const k = it.khusus;
                  const lengkap = [k.baris1, k.baris2, k.sorot].filter(Boolean).join(' — ');
                  return (
                    <div title={lengkap}>
                      <span className={`block truncate ${k.baris1 === '—' ? 'text-zinc-400' : 'text-tinta'}`}>{k.baris1}</span>
                      {(k.baris2 || k.titik) && (
                        <span className="flex min-w-0 items-center gap-1.5">
                          {k.titik && (
                            <span className="flex shrink-0 gap-[2px]" aria-hidden>
                              {Array.from({ length: k.titik.total }, (_, i) => (
                                <span
                                  key={i}
                                  className={`h-[5px] w-[6px] rounded-full ${i < k.titik!.selesai ? 'bg-brand-600' : 'bg-zinc-200'}`}
                                />
                              ))}
                            </span>
                          )}
                          {k.baris2 && <span className="truncate text-meta text-tinta-redup">{k.baris2}</span>}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </td>
              )}
              {/**
               * Kolom posisi menampilkan **PEMETAAN HRD**, bukan ketikan
               * pelamarnya (31 Agustus 2026, keputusan HRD).
               *
               * Bentuknya jenjang + posisi — "Internship Data Analyst" — karena
               * satu posisi bisa dibuka di dua jenjang sekaligus, dan "Data
               * Analyst" saja tidak bisa membedakannya.
               *
               * Yang BELUM dipetakan tidak dikosongkan: ketikan dari subjek email
               * tetap ditampilkan, dengan penanda supaya tidak tertukar dengan
               * keputusan orang. Kalau tidak dibedakan, kolom ini kadang berisi
               * pilihan HRD dan kadang berisi tulisan pelamar, tanpa cara
               * membedakan keduanya.
               */}
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {sebutan.teks ? (
                  <>
                    {/* Satu baris, lencananya di baris kedua (21 Oktober 2026). */}
                    <span
                      title={sebutan.teks}
                      className={`block truncate ${sebutan.dipetakan ? 'text-tinta' : 'text-meta text-tinta-redup'}`}
                    >
                      {sebutan.teks}
                    </span>
                    {!sebutan.dipetakan && (
                      <span className="mt-1 block">
                        <Lencana nada="amber">belum dipetakan</Lencana>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-zinc-400">—</span>
                )}
                {/* Keputusan HRD 21 Oktober 2026: lowongan yang ditutup tidak
                    menghentikan proses kandidatnya, tapi barisnya DITANDAI di
                    tab mana pun — yang menjadwalkan interview atau mengirim
                    penawaran perlu tahu lowongannya sudah tidak menerima orang. */}
                {(() => {
                  const tanda = lowonganTerpetakan ? tandaLowonganTutup(lowonganTerpetakan.status) : null;
                  return tanda ? (
                    <span className="mt-1 block">
                      <Lencana nada={tanda.nada}>{tanda.teks}</Lencana>
                    </span>
                  ) : null;
                })()}
              </td>

              <td className={`${KELAS_TABEL.selPakem} overflow-hidden whitespace-nowrap text-tinta`}>
                {/* Zonanya DIPASANG TEGAS ke WIB, bukan mengikuti jam laptop
                    yang membuka. Aturan yang sama dengan JamSekarang di bilah
                    atas, dan di kolom ini akibatnya bukan cuma jamnya: tanggal
                    lamaran ketikan tersimpan pukul 00.00 WIB, jadi di komputer
                    yang zonanya belum dibetulkan ia mundur satu HARI. */}
                {new Date(it.receivedAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Asia/Jakarta',
                })}

                {/* Tombol "Rincian" di sel ini DIBUANG (keputusan 9h butir 4, 30 Oktober
                    2026) — satu jalan ke panel Detail kandidat, lewat menu ⋯. */}
              </td>

              {/* `overflow-hidden` DI SEL-nya, bukan cuma di dalamnya.
                  Sel tabel bawaannya membiarkan isinya meluber walau tabelnya
                  `table-fixed`, dan yang meluber di sini menabrak kolom
                  Tindakan sampai tombolnya tidak bisa ditekan. */}
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {(() => {
                  /* Penanda CV yang sudah dibuka akun ini (15 September 2026).
                     Jam saja kalau hari ini, tanggal + jam kalau lebih lama.
                     Muncul setelah halaman dimuat ulang, bukan seketika saat CV
                     diklik: pencatatannya di server, saat berkasnya diambil.
                     "Belum dibuka" hanya saat urutan menurut CV dibuka aktif —
                     di sana ia menerangkan kenapa barisnya di bawah. */
                  const dibuka = dibukaTerakhir[it.id] ? (
                    // Diringkas "✓ 10.32" karena menumpang di baris berkas; kata
                    // "dibuka" ada di tooltipnya.
                    <span
                      className="text-meta text-tinta-redup"
                      title={`CV dibuka ${waktuDibuka(dibukaTerakhir[it.id], sekarangMs)}`}
                    >
                      ✓ {waktuDibuka(dibukaTerakhir[it.id], sekarangMs)}
                    </span>
                  ) : urutDibuka ? (
                    <span className="text-meta text-tinta-redup">belum dibuka</span>
                  ) : null;

                  if (it.attachments.length === 0) {
                    return (
                      <>
                        <span className="block text-meta text-tinta-redup">
                          {/* T067: "buka di sumbernya" hanya kalau memang ada link CV. */}
                          {it.source === 'EMAIL' ? 'tidak ada lampiran' : it.sourceUrl ? 'buka di sumbernya' : 'tanpa CV'}
                        </span>
                        {dibuka && <span className="mt-1 block">{dibuka}</span>}
                      </>
                    );
                  }

                  /* Lebih dari dua berkas: daftarnya di jendela Rincian saja
                     (21 Oktober 2026, permintaan HRD) — baris tabel paling
                     tinggi dua baris, dan tiga keping berkas sudah tiga baris. */
                  if (it.attachments.length > 2) {
                    return (
                      <>
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-isi text-tinta">
                            {it.attachments.length} berkas terlampir
                          </span>
                          {dibuka && <span className="shrink-0">{dibuka}</span>}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRincianFor(it.id)}
                          className="mt-1 block text-meta font-medium text-brand-600 transition hover:text-brand-750"
                        >
                          Lihat di Rincian
                        </button>
                      </>
                    );
                  }

                  /* Satu keping satu baris, dan penanda dibuka menumpang di ujung
                     baris pertama — dua berkas + penanda tetap dua baris.
                     `min-w-0 flex-1` pada kepingnya yang membuat nama panjang
                     terpotong alih-alih meluber ke kolom Tindakan. */
                  return (
                    <span className="flex w-full min-w-0 flex-col gap-1">
                      {it.attachments.map((a, i) => (
                        <span key={a.id} className="flex min-w-0 items-center gap-2">
                          <span className="flex min-w-0 flex-1">
                            <Lampiran lamaranId={it.id} berkas={a} />
                          </span>
                          {i === 0 && dibuka && <span className="shrink-0">{dibuka}</span>}
                        </span>
                      ))}
                    </span>
                  );
                })()}
              </td>

              <td className={`${KELAS_TABEL.selPakem} sticky right-0 z-[1] bg-inherit whitespace-nowrap pr-4 text-right`}>
                {/**
                 * Tombol utama + ⋯ (mockup Oktober 2026) — lihat
                 * `tindakanBaris()`. Menu ⋯ tetap digambar di luar tabel; yang
                 * berubah cuma pemicunya, dari "Tindakan ▾" jadi tombol ikon.
                 */}
                {(() => {
                  const { utama, lain } = pisahTindakan(it);
                  // Fieldset mati sampai siap mematikan SEMUA tombol baris sekaligus
                  // (±30 tombol utama di tindakanBaris()); tautan <Link> tidak ikut —
                  // tautan memang bekerja tanpa JavaScript. `contents`: tidak
                  // mengubah susunan sel.
                  return (
                    <fieldset disabled={!siap} className="contents">
                    <span
                      className="inline-flex items-center justify-end gap-1.5"
                      aria-busy={!siap || undefined}
                      title={siap ? undefined : 'Memuat…'}
                    >
                      {utama?.gambar(kelasTombol('utama', 'baris'))}
                      {lain.length > 0 && (
                <TombolTitikTiga
                  label={`Tindakan lain untuk ${it.applicantName ?? it.applicantEmail}`}
                  ref={menuFor?.id === it.id ? pemicuRef : null}
                  aria-haspopup="menu"
                  aria-expanded={menuFor?.id === it.id}
                  onClick={(e) => {
                    if (menuFor?.id === it.id) {
                      setMenuFor(null);
                      return;
                    }
                    // Letaknya dicatat dari tombolnya, dan menunya digambar
                    // `fixed` di luar tabel. Menu yang digambar di dalam sel
                    // akan TERPOTONG — pembungkus tabel ini bergulir mendatar,
                    // dan wadah yang bergulir memotong apa pun yang keluar dari
                    // batasnya, termasuk ke bawah.
                    const r = e.currentTarget.getBoundingClientRect();
                    // Dekat dasar layar: menu dibuka ke ATAS supaya tidak terpotong (putaran 7).
                    const ruangBawah = window.innerHeight - r.bottom;
                    setMenuFor(
                      ruangBawah < 280 && r.top > ruangBawah
                        ? { id: it.id, x: r.right, y: r.top, bawah: window.innerHeight - r.top + 4 }
                        : { id: it.id, x: r.right, y: r.bottom + 4 },
                    );
                  }}
                />
                      )}
                    </span>
                    </fieldset>
                  );
                })()}
              </td>
            </tr>

            {/* BARIS PANEL — selebar tabel, dan hanya digambar kalau memang
                ada isinya.

                Panel yang digambar di dalam satu sel akan menyempit seukuran
                kolomnya, dan kotak alasan selebar empat sentimeter tidak bisa
                diisi siapa pun. Karena itu ia baris tersendiri, bukan menumpang
                sel Tindakan. */}
            {adaPanel && (
            <tr>
              <td colSpan={kolomTab(tab).length} className={`${KELAS_TABEL.selPakem} px-4 pt-0`}>

            {/* Panel tolak di baris DIGANTI jendela Tidak lolos berpilihan kabar (20 Oktober 2026). */}

            {waFor === it.id && (
              <PanelWa
                it={it}
                hari={waHari}
                setHari={setWaHari}
                lewat={waLewat}
                setLewat={setWaLewat}
                hasil={waHasil?.id === it.id ? waHasil : null}
                naskah={waNaskah}
                setNaskah={setWaNaskah}
                versi={
                  waHasil?.id === it.id && waVersi.length > 0
                    ? {
                        daftar: waVersi,
                        id: waVersiId,
                        ganti: (id) => {
                          const v = waVersi.find((x) => x.id === id);
                          if (!v || !waHasil) return;
                          setWaVersiId(id);
                          setWaNaskah(
                            pasangTautan(
                              isiTemplateKiriman(v.isi, {
                                nama: it.applicantName,
                                posisi: sebutanUntuk(it),
                                tenggat: waHasil.berlakuSampai,
                              }).teks,
                              waHasil.link,
                            ),
                          );
                        },
                      }
                    : null
                }
                sedang={sedang}
                tutup={() => {
                  setWaFor(null);
                  setWaHasil(null);
                }}
                /**
                 * Lewat EMAIL, aplikasi yang mengirim — jadi ditegaskan dulu.
                 * Lewat WhatsApp tidak ada yang dikirim aplikasi: tautannya
                 * cuma disiapkan, dan yang menekan kirim terakhir HRD sendiri
                 * di WhatsApp-nya.
                 */
                minta={
                  waLewat === 'EMAIL'
                    ? (lanjut) =>
                        setTanyaKirim({
                          judul:
                            it.tab === 'TES_TEKNIS'
                              ? 'Kirim link ujian tulis?'
                              : 'Kirim link form?',
                          jenisSurat:
                            it.tab === 'TES_TEKNIS' ? 'link ujian tulis' : 'link form',
                          // Link ujian/form dikirim ke email LAMARAN (api/hrd/screening/tautan).
                          penerima: [{ ...penerimaDari(it), email: it.applicantEmail }],
                          labelLanjut: 'Ya, terbitkan dan kirim',
                          catatan: (
                            <>
                              Linknya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                              {waHari} hari. Kalau orang ini sudah pernah dikirimi link sejenis,{' '}
                              <strong>yang lama mati</strong>.
                            </>
                          ),
                          jalankan: lanjut,
                        })
                    : null
                }
                terbitkan={async () => {
                  setBusy(it.id);
                  setError(null);
                  setNotice(null);
                  try {
                    const res = await fetch('/api/hrd/screening/tautan', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      // Jenis tautan ditentukan TAB tempat orangnya berada — bukan
                      // pilihan di layar. Sejak form kandidat berangkat bersama
                      // undangan interview (29 Agustus 2026), panel ini cuma
                      // dipakai tab Tes teknis; percabangannya tetap ditulis
                      // supaya jenis ketiga nanti tidak diam-diam jadi FORM.
                      body: JSON.stringify({
                        applicationId: it.id,
                        validForDays: waHari,
                        jenis: it.tab === 'TES_TEKNIS' ? 'UJIAN' : 'FORM',
                        kirimEmail: waLewat === 'EMAIL',
                      }),
                    });
                    const out = await res.json().catch(() => null);
                    if (!res.ok) {
                      setError(out?.message ?? 'Link gagal dibuat.');
                      return;
                    }
                    const berlakuSampai = new Intl.DateTimeFormat('id-ID', {
                      dateStyle: 'long',
                      timeZone: 'Asia/Jakarta',
                    }).format(new Date(String(out.expiresAt)));
                    setWaHasil({
                      id: it.id,
                      link: String(out.link),
                      berlakuSampai,
                      // Apa adanya dari server: `null` kalau memang tidak
                      // diminta dikirim. Layar tidak menyimpulkan sendiri dari
                      // pilihan salurannya — yang tahu suratnya berangkat atau
                      // tidak cuma yang mencoba mengirimkannya.
                      email: (out.email as HasilKirim | null) ?? null,
                    });
                    let naskahWa = naskahScreeningWa({
                      nama: it.applicantName,
                      posisi: sebutanUntuk(it),
                      tautan: String(out.link),
                      berlakuSampai,
                      // Dari jawaban server, bukan tebakan layar: yang tahu
                      // naskah mana yang benar-benar ikut adalah yang
                      // membekukannya saat tautan diterbitkan.
                      adaNaskah: out.naskahJudul !== null,
                    });
                    // Tautan UJIAN (27 Oktober 2026): bunyinya dari template
                    // "Tes teknis" di Template pesan — satu versi WhatsApp aktif
                    // dipilih acak. Naskah kode di atas tinggal cadangan.
                    setWaVersi([]);
                    setWaVersiId(null);
                    if (it.tab === 'TES_TEKNIS') {
                      const tpl = (await fetch('/api/hrd/kiriman', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'TEMPLATE_PSIKOTES', jenis: 'UJIAN' }),
                      })
                        .then((r) => (r.ok ? r.json() : null))
                        .catch(() => null)) as { wa?: { id: string; sebutan: string; isi: string }[] } | null;
                      const versi = tpl?.wa ?? [];
                      if (versi.length > 0) {
                        const v = versi[Math.floor(Math.random() * versi.length)];
                        setWaVersi(versi);
                        setWaVersiId(v.id);
                        naskahWa = pasangTautan(
                          isiTemplateKiriman(v.isi, {
                            nama: it.applicantName,
                            posisi: sebutanUntuk(it),
                            tenggat: berlakuSampai,
                          }).teks,
                          String(out.link),
                        );
                      }
                    }
                    setWaNaskah(naskahWa);
                    // Kolom keadaan di kartu ikut berubah. Dimuat ulang supaya
                    // kartu tidak tetap menunjukkan keadaan sebelum tautan ini
                    // ada — HRD yang membaca layar basi akan menerbitkan dua kali.
                    router.refresh();
                  } catch {
                    setError(
                      'Koneksi terputus, tapi linknya mungkin sudah dibuat. Muat ulang halaman dan periksa dulu sebelum membuat lagi.',
                    );
                  } finally {
                    setBusy(null);
                  }
                }}
                perpanjang={() => {
                  // Tautan yang diperpanjang SELALU yang tersimpan di barisnya.
                  const target = it.ujian;
                  if (!target) return;
                  setWaFor(null);
                  setPerpanjangFor({
                    sasaran: { jenis: 'TAUTAN', tautanId: target.id, sebutan: 'tautan tes teknis' },
                    nama: it.applicantName ?? it.applicantEmail,
                    tenggatLama: target.expiresAt,
                  });
                }}
                salin={async (teks: string) => {
                  try {
                    await navigator.clipboard.writeText(teks);
                    setNotice('Tersalin.');
                  } catch {
                    setError('Browser menolak menyalin. Blok teksnya, lalu salin manual.');
                  }
                }}
              />
            )}

            {it.note && (
              <p className="mt-2 text-meta text-tinta-redup">
                {it.status === 'IGNORED' ? 'Alasan tidak lolos' : 'Catatan'}: {it.note}
              </p>
            )}
              </td>
            </tr>
            )}
          </Fragment>
        );
      })}
      </>
      )}
        </tbody>
      </table>
      </div>

      {/* Kaki kartu (mockup Oktober 2026): penghitung di kiri, navigasi
          halaman di kanan. Tetap DI LUAR wadah yang bergulir, jadi tidak perlu
          digulir sampai dasar untuk menemukannya.

          Penyebutnya angka TAB, bukan jumlah baris yang kebetulan sudah dimuat
          — di dua tab kotak masuk keduanya berbeda, dan yang benar selalu angka
          tab karena ia dihitung database. */}
      {tampil.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-zinc-100 px-3.5 py-3">
          <span className="text-meta text-tinta-redup">
            Menampilkan baris{' '}
            <strong className="font-semibold text-tinta">{(halaman - 1) * barisMaks + 1}</strong>–
            <strong className="font-semibold text-tinta">
              {(halaman - 1) * barisMaks + tampil.length}
            </strong>{' '}
            {/* Saringan aktif: penyebutnya jumlah HASIL SARINGAN, sama dengan angka di
                dropdown dan dengan pembagian halaman (temuan uji Preview 20 Nov 2026 —
                dulu tetap angka tab, jadi "1–3 dari 18" untuk saringan berisi 3). */}
            dari <strong className="font-semibold text-tinta">{jumlahDitampilkan}</strong>{' '}
            {jumlahDitampilkan !== jumlah(tab) ? `hasil saringan (${jumlah(tab)} di tab ini)` : 'di tab ini'}
          </span>
          <span className="flex-auto" />
          {/* Pindah dari baris saringan (23 November 2026) — di sana ujungnya
              terpotong saat tombol antrean WhatsApp ikut tampil. Letaknya di
              sebelah penomoran halaman, tempat ukuran halaman biasa dicari. */}
          <label className="flex items-center gap-1.5 text-meta text-zinc-600">
            Tampilkan
            <Pilihan
              value={barisMaks}
              onChange={(e) => {
                const n = Number(e.target.value) as 20 | 50 | 100;
                setBarisMaks(n);
                /**
                 * Pilihan ini menentukan berapa baris yang DIAMBIL SERVER —
                 * bukan cuma berapa yang digambar — dan sejak seluruh tab
                 * mengambil per halaman, itu berlaku di SEMUA tab, bukan lagi
                 * cuma dua tab kotak masuk.
                 *
                 * Selalu kembali ke halaman pertama: "halaman 7 dari 21"
                 * berubah artinya begitu ukurannya diganti, dan mendarat di
                 * tempat yang tidak diminta siapa pun.
                 */
                if (n !== ukuranHalaman) {
                  pindah(alamatDengan({ ukuran: n, hal: 1 }));
                }
                // Centangan ikut dikosongkan — baris yang tercentang lalu
                // terdorong keluar tampilan tetap ikut tindakan massal, dan itu
                // cara paling mudah mengenai orang yang tidak sedang dilihat.
                setPilih([]);
              }}
              className={`${KELAS_ISIAN} py-1.5`}
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </Pilihan>
            baris
          </label>
          {totalHalaman > 1 && (
            <div className="flex flex-wrap items-center gap-2.5">
              <TombolHalaman onMulai={() => setMemuat(true)}
                ke={halaman - 1}
                mati={halaman <= 1}
                alamat={alamatDengan({ hal: halaman - 1 })}
              >
                ‹ Sebelumnya
              </TombolHalaman>
              <span className="text-meta text-zinc-600">
                Halaman <strong className="font-semibold">{halaman}</strong> dari{' '}
                <strong className="font-semibold">{totalHalaman}</strong>
              </span>
              <TombolHalaman onMulai={() => setMemuat(true)}
                ke={halaman + 1}
                mati={halaman >= totalHalaman}
                alamat={alamatDengan({ hal: halaman + 1 })}
              >
                Berikutnya ›
              </TombolHalaman>
            </div>
          )}
        </div>
      )}
      </div>

      {/**
        * NAVIGASI HALAMAN — menggantikan "Tampilkan N baris lagi"
        * (11 September 2026, permintaan HRD).
        *
        * Tombol lama menumpuk: setelah lima kali tekan, seratus baris terkumpul
        * di layar dan semuanya ikut digambar ulang setiap kali ada yang berubah.
        * Navigasi halaman tidak pernah menumpuk — satu halaman, lalu diganti.
        *
        * Yang tidak boleh hilang bersamanya: **jalan menuju baris di atas 100**.
        * Kalau pemilih 20/50/100 berdiri sendiri tanpa navigasi, tab berisi 420
        * orang menyembunyikan 320 di antaranya tanpa satu pun jalan keluar —
        * kekeliruan yang sama persis dengan batas pemuatan yang baru dibuang.
        *
        * Ditaruh DI LUAR wadah yang bergulir, jadi tidak perlu digulir sampai
        * dasar untuk menemukannya.
        */}

      {/**
       * MENU TINDAKAN — digambar di luar tabel, `position: fixed`.
       *
       * Bukan di dalam selnya: pembungkus tabel bergulir mendatar, dan wadah
       * yang bergulir memotong apa pun yang keluar dari batasnya. Menu yang
       * digambar di dalam sel akan terpotong begitu isinya lebih tinggi
       * daripada barisnya — dan yang terpotong justru tindakan paling bawah,
       * yang di sebagian tab adalah "Tidak lolos".
       *
       * Digambar SEKALI untuk baris yang sedang dipilih, bukan satu menu per
       * baris yang disembunyikan. Dengan tiga ratus lamaran, tiga ratus menu
       * tersembunyi berarti tiga ratus kali tombol yang tidak pernah dilihat
       * siapa pun ikut digambar.
       */}
      {menuFor && (() => {
        const it = tampil.find((i) => i.id === menuFor.id);
        if (!it) return null;
        return (
          <div
            role="menu"
            // Dipakai `tutup()` untuk mengenali penekanan DI DALAM menu.
            // JANGAN diganti `onMouseDown` + `stopPropagation`: penutupnya
            // dipasang di window pada fase capture, jadi ia selalu berjalan
            // lebih dulu daripada penangan React mana pun di sini — dan
            // akibatnya seluruh tombol menu berhenti bekerja.
            ref={menuRef}
            // Menu ditutup SESUDAH tombolnya bekerja — `onClick` di wadah
            // berjalan setelah `onClick` tombol di dalamnya. Tanpa ini, menu
            // tetap menggantung di atas panel yang baru saja dibukanya (kotak
            // alasan tunda, naskah WhatsApp), menutupi persis hal yang harus
            // diisi berikutnya.
            onClick={() => setMenuFor(null)}
            style={{
              position: 'fixed',
              // top/bottom/left/maxHeight SENGAJA tidak ditulis di sini: diisi
              // `tempelMenu()` dari tinggi menu sebenarnya & letak tombolnya,
              // sebelum digambar. Ditarik dari tepi KANAN tombolnya, lebar 264px
              // (mockup papan 1, 9j); terlalu tinggi → bergulir di dalam.
              width: 264,
              overflowY: 'auto',
              zIndex: 50,
            }}
            className={KELAS_PANEL_MENU}
          >
            {/* Hanya yang TIDAK naik ke baris — tombol utama sudah ada di
                sebelah ⋯, dan menampilkannya dua kali membuat orang mengira
                keduanya berbeda. */}
            {/* Tiga kelompok, dipisah garis (mockup `LolosCV`, 21 Oktober
                2026): keputusan · rincian · tindakan tahap. Kelompok yang
                kosong tidak menyisakan garis. */}
            {(it.tab === 'INTERVIEW'
              ? // Mockup papan 1 (9j): tindakan tahap dulu, lalu keputusan, lalu Detail.
                (['lain', 'keputusan', 'rincian'] as const)
              : (['keputusan', 'rincian', 'lain'] as const))
              .map((g) => pisahTindakan(it).lain.filter((b) => b.grup === g))
              .filter((isi) => isi.length > 0)
              .map((isi, i) => (
                <Fragment key={isi[0].grup}>
                  {i > 0 && <PemisahMenu />}
                  {isi.map((b) => (
                    <Fragment key={b.kunci}>{b.gambar(kelasButirMenu(b.nada))}</Fragment>
                  ))}
                </Fragment>
              ))}
          </div>
        );
      })()}

      {/**
       * Jendela "Rincian lamaran" — menggantikan dua panah `<details>` yang
       * dulu menempel di bawah tiap baris (29 Agustus 2026).
       *
       * Digambar SEKALI di sini untuk baris yang sedang dibuka, bukan satu
       * jendela per baris yang disembunyikan: dengan 300 lamaran, itu berarti
       * 300 salinan isi email yang tidak pernah dilihat siapa pun ikut
       * digambar.
       *
       * Isinya tidak memanggil server sama sekali — semuanya sudah ikut
       * termuat bersama daftarnya.
       */}
      {gandaFor && (
        <JendelaTandaiGanda
          it={gandaFor}
          awal={gandaAwal}
          posisi={posisiDari(gandaFor)}
          tutup={() => setGandaFor(null)}
          selesai={(kabar) => {
            setGandaFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {rincianLamaran && (
        <Modal
          tutup={() => {
            setRincianFor(null);
            setSunting(false);
          }}
          label={`Detail kandidat · ${rincianLamaran.applicantName ?? rincianLamaran.applicantEmail}`}
          // Judulnya berganti selagi formulir sunting terbuka — jendelanya
          // sama, isinya yang berganti (lihat catatan di bawah).
          // Saat membaca: NAMA jadi judul besar dan "Rincian lamaran" sebutan
          // kecil di atasnya, dengan "Ubah data" sejajar di kepala (21 Oktober
          // 2026, permintaan HRD) — yang dicari di jendela ini orangnya.
          // Putaran 5 (20 November 2026): NAMA kembali jadi judul besar
          // (permintaan HRD 21 Oktober, sempat dibalik putaran 3), lowongan di
          // baris kecil. Saat menyunting judulnya "Edit data", nama turun ke
          // baris kecil — supaya jelas jendelanya sedang mengubah, bukan membaca.
          lebar={sunting ? 'kerja' : 'ulang'}
          skala={sunting ? undefined : 'nama'}
          judul={sunting ? 'Edit data' : (rincianLamaran.applicantName ?? rincianLamaran.applicantEmail ?? 'Detail kandidat')}
          keterangan={
            <>
              {sunting ? (
                [rincianLamaran.applicantName ?? rincianLamaran.applicantEmail, posisiDari(rincianLamaran)].filter(Boolean).join(' · ')
              ) : (
                // Kepala Detail kandidat (mockup M-02): posisi · tahap · sumber.
                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                  {posisiDari(rincianLamaran) ?? (
                    <>
                      <span className="text-amber-800">{rincianLamaran.positionApplied ?? 'posisi belum ada'}</span>
                      <Lencana nada="amber">belum dipetakan</Lencana>
                    </>
                  )}
                  <Lencana nada={['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI', 'CADANGAN'].includes(rincianLamaran.tab) ? 'netral' : 'hijau'}>
                    {tabLamaranLabel[rincianLamaran.tab].text}
                  </Lencana>
                  <Lencana nada="netral">{sebutanSumber(rincianLamaran.source, rincianLamaran.sourceLain)}</Lencana>
                  {rincianLamaran.pernahMelamar && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-soil-100 px-2 py-px text-[11.5px] font-semibold text-soil-600">
                      {rincianLamaran.pernahMelamar.bunyi}
                    </span>
                  )}
                </span>
              )}
              {sunting && <span className="block">Tahap, tes, dan jawaban kandidat tidak bisa diubah di sini.</span>}
            </>
          }
          aksiKepala={
            sunting ? undefined : (
              /* Tombol sunting ada DI SINI, di jendela yang memang dibuka untuk
                 membaca datanya — bukan sebagai tombol kesembilan di baris
                 tabel. Yang menyadari ada salah ketik menyadarinya sambil
                 membaca, dan di situlah tombolnya harus berada. */
              <button onClick={() => setSunting(true)} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
                Edit
              </button>
            )
          }
        >
          {/**
           * Formulir sunting MENGGANTI isi jendela ini, bukan jendela kedua.
           *
           * Membetulkan salah ketik selalu dimulai dari membaca datanya dulu —
           * dan itu memang isi jendela ini. Jendela kedua di atas jendela
           * pertama berarti dua lapis latar gelap, dan yang menutup salah
           * satunya kehilangan keduanya.
           */}
          {sunting ? (
            <SuntingLamaran
              lamaran={rincianLamaran}
              lowongan={lowongan}
              teleponUsulan={teleponUsulan}
              namaUsulan={namaUsulan}
              admin={adminSaya}
              batal={() => {
                setSunting(false);
                setTeleponUsulan(null);
                setNamaUsulan(null);
              }}
              selesai={(kabar) => {
                setSunting(false);
                setTeleponUsulan(null);
                setNamaUsulan(null);
                setRincianFor(null);
                if (kabar) setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            (() => {
              /* Detail kandidat (mockup M-02 · M-03 · M-05, 27 Nov 2026). Tombol tahap =
                 tombol utama baris tabel (`tindakanBaris`) — satu aturan "kapan boleh".
                 Jendela ini ditutup SESUDAH tombolnya bekerja (fase bubble) — kalau
                 ditutup di fase capture, React menggambar ulang lebih dulu dan tombolnya
                 hilang sebelum onClick-nya jalan (diuji 27 Nov 2026). */
              const it = rincianLamaran;
              const butir = tindakanBaris(it);
              const tutup = () => setRincianFor(null);
              const bungkus = (b: ButirTindakan | undefined, varian: 'utama' | 'sekunder') =>
                b ? (
                  <span onClick={tutup} className="contents">
                    {b.gambar(varian === 'utama' ? TOMBOL_STATUS : TOMBOL_STATUS_SEKUNDER)}
                  </span>
                ) : null;
              const tahap = butir.find((b) => b.utama && b.grup === 'lain');
              const pembatal = butir.find((b) => ['BATAL_CADANGAN', 'BATAL_MUNDUR', 'BATAL_TOLAK_TAWARAN'].includes(b.kunci));
              const sesi = it.testSessionId;
              return (
                <DetailKandidat
                  it={it}
                  isiEmail={isiEmail?.id === it.id ? isiEmail.isi : undefined}
                  tombolTahap={bungkus(tahap, 'utama')}
                  tombolStatus={bungkus(pembatal, 'sekunder')}
                  aksi={{
                    lihatFormulir:
                      it.screening?.status === 'SETUJU'
                        ? () => {
                            const tautanId = it.screening!.id;
                            tutup();
                            if (sesi) void bukaHasil(sesi, it.tab, false, true);
                            else void bukaTinjauan(tautanId);
                          }
                        : undefined,
                    lihatHasil: sesi
                      ? () => {
                          tutup();
                          void bukaHasil(sesi, it.tab);
                        }
                      : undefined,
                    lihatPenilaian: sesi
                      ? () => {
                          tutup();
                          void bukaHasil(sesi, it.tab, true);
                        }
                      : undefined,
                    lihatPrescreening: it.prescreening
                      ? () => {
                          const tautanId = it.prescreening!.id;
                          tutup();
                          void bukaTinjauan(tautanId);
                        }
                      : undefined,
                  }}
                  riwayatLamaran={
                    <RiwayatLamaranKandidat
                      nama={(it.applicantName ?? it.applicantEmail ?? 'Kandidat').trim().split(/\s+/)[0]}
                      ini={{ id: it.id, receivedAt: it.receivedAt }}
                      lain={it.lamaranLain}
                      jumlah={it.riwayatLain}
                      muatSemua={async () => {
                        const r = await fetch(`/api/hrd/lamaran/${it.id}/lain`).catch(() => null);
                        const j = r?.ok ? ((await r.json().catch(() => null)) as { lain?: LamaranLain[] } | null) : null;
                        return Array.isArray(j?.lain) ? j.lain : null;
                      }}
                      alamat={(id) => alamatKe(id, it.tab)}
                      tutup={tutup}
                      lihatHasil={(l) => {
                        tutup();
                        if (l.psikotes) void bukaHasil(l.psikotes.sesiId, l.tab);
                      }}
                      batalGanda={(id) => void act(id, { action: 'BATAL_GANDA' })}
                      sibukId={busy}
                      tandai={{
                        utama: it.ganda.utama.map((u) => u.id),
                        sebab: it.ganda.sebab,
                        buka: (utamaId) => {
                          tutup();
                          setGandaAwal(utamaId);
                          setGandaFor(it);
                        },
                      }}
                    />
                  }
                  riwayat={sesi ? <RiwayatSesi key={`riwayat-${sesi}`} sesiId={sesi} polos /> : null}
                  gantiLink={
                    adminSaya && sesi ? (
                      <section>
                        <GantiLink
                          key={sesi}
                          sesiId={sesi}
                          nama={it.applicantName ?? it.applicantEmail}
                          sesudah={() => router.refresh()}
                          kirimUlang={() => {
                            tutup();
                            setKirimFor(kirimLinkBaru(it));
                          }}
                        />
                      </section>
                    ) : null
                  }
                />
              );
            })()
          )}
        </Modal>
      )}

      {/* Jendela "Tandai lolos CV".

          Digambar sekali di sini, bukan di dalam tiap baris: dengan 300 lamaran,
          menggambarnya per baris berarti 300 salinan dropdown yang isinya sama.

          Yang ditanyakan cuma satu hal — lowongan mana — tapi dari jawabannya
          naskah, form screening, dan paket tes orang itu ditentukan. Menanyakannya
          nanti saat link tes dibuat berarti kandidat sudah menerima form yang salah,
          dan tidak ada cara memperbaikinya selain menerbitkan tautan baru. */}
      {/* Jendela "Tandai lolos CV" (satu baris) DIGANTI pop-up Pindahkan ke Lolos CV (20 Oktober 2026). */}

      {/* Jendela "Tandai lolos CV" MASSAL (10 September 2026).

          Bentuknya sengaja mengikuti jendela per baris di atas: satu dropdown
          lowongan, lalu ringkasan apa yang akan diterima orangnya. Yang berbeda
          cuma satu — pilihannya dikenakan ke SELURUH yang tercentang, dan itu
          disebutkan terang-terangan sebelum tombolnya ditekan.

          Nomor WhatsApp TIDAK ditanyakan di sini: ia berbeda tiap orang, dan
          satu kotak yang dikenakan ke dua puluh orang adalah nomor yang salah
          untuk sembilan belas di antaranya. */}
      {/* Jendela "Tandai lolos CV" massal DIGANTI pop-up Pindahkan ke Lolos CV — posisi per kandidat (20 Oktober 2026). */}

      {/* Jendela "Kirim link tes". Tesnya TIDAK ditanyakan — dibaca dari paket
          lowongan masing-masing orang. Yang ditanyakan tinggal masa berlakunya. */}
      {/* Jendela "Kirim link tes" lama DIGANTI jendela kirim per lowongan (JendelaKirim, 20 Oktober 2026). */}

      {/* Jendela tinjauan jawaban screening.

          Menggantikan halaman `/hrd/screening/jawaban` yang dihapus: halaman itu
          menampilkan daftar yang sama dengan yang sudah ada di tab "Form masuk",
          dan dua daftar yang menjawab pertanyaan yang sama pasti berselisih
          angkanya suatu hari. */}
      {tinjauFor && (
        // `tinggiTetap` hanya saat isinya sudah ada: kepala dan tombol keputusan
        // tidak boleh ikut bergulir, tapi jendela yang isinya baru satu kalimat
        // ("Membaca jawabannya…") akan jadi kotak setinggi layar yang kosong.
        <Modal
          tutup={() => setTinjauFor(null)}
          label="Jawaban screening"
          tinggiTetap={Boolean(tinjauBaris) && !tinjauError}
          // Formulir data diri dibaca selebar Tinjau hasil (mockup F-10).
          lebar={tinjauBaris?.jenis === 'FORM' && tinjauBaris.berjawaban ? 'hasil' : undefined}
        >
          {tinjauError ? (
            <p className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">
              {tinjauError}
            </p>
          ) : tinjauBaris ? (
            <TinjauJawaban
              baris={tinjauBaris}
              lamaranId={items.find((i) => i.prescreening?.id === tinjauFor || i.screening?.id === tinjauFor)?.id}
              labelLanjut={(() => {
                // Tahap BERIKUTNYA menurut pemetaan lowongan, dihitung server
                // dengan aturan tab (20 Oktober 2026).
                const it = items.find((i) => i.prescreening?.id === tinjauFor);
                return it?.tabSesudahLanjut
                  ? labelPindah(it)
                  : undefined;
              })()}
              tutup={() => setTinjauFor(null)}
              selesai={(kabar) => {
                setTinjauFor(null);
                setNotice(kabar);
                router.refresh();
              }}
              // "Tidak lolos" atas jawaban prescreening lewat jendela kabar
              // (21 Oktober 2026) — jendela ini tetap terbuka di belakangnya,
              // dan ikut ditutup begitu penolakannya tercatat.
              // G2 (24 Oktober 2026): Tidak lolos SELALU lewat jendela kabar —
              // route jawaban tidak menerimanya lagi. Jalurnya dihitung server
              // per baris (`tidakLolos`), jadi jawaban form/tes teknis ikut.
              tidakLolos={(() => {
                const it = items.find((i) => i.prescreening?.id === tinjauFor || i.screening?.id === tinjauFor);
                if (!it || !it.tidakLolos.boleh) return undefined;
                return (catatan: string) => setKeluarFor({ ids: [it.id], tahap: it.tab, alasanAwal: catatan });
              })()}
              sebabTanpaTidakLolos={(() => {
                const it = items.find((i) => i.prescreening?.id === tinjauFor || i.screening?.id === tinjauFor);
                return it && !it.tidakLolos.boleh ? it.tidakLolos.sebab : undefined;
              })()}
            />
          ) : (
            <p className="m-5 text-isi text-tinta-redup">Membaca jawabannya…</p>
          )}
        </Modal>
      )}

      {/* ------------------------------------ Jendela "Tinjau hasil psikotes" */}
      {hasilFor && (
        <Modal
          tutup={() => setHasilFor(null)}
          label="Hasil psikotes"
          lebar="hasil"
          tinggiTetap={Boolean(hasilSesi) && !hasilError}
          penuh={hasilTab === 'INTERVIEW' && Boolean(hasilSesi) && !hasilError}
        >
          {hasilError ? (
            <p className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">
              {hasilError}
            </p>
          ) : hasilSesi ? (
            <TinjauHasilTes
              hasil={hasilSesi}
              admin={adminSaya}
              penilai={items.find((i) => i.testSessionId === hasilFor)?.penilaian ?? null}
              keNilai={hasilKeNilai}
              keForm={hasilKeForm}
              segarkan={() => router.refresh()}
              lamaranId={items.find((i) => i.testSessionId === hasilFor)?.id}
              // K-K: nomor yang dikoreksi kandidat dipakai lewat jalur Sunting
              // biasa — jendela Ubah data terbuka dengan nomornya terisi, dan
              // HRD sendiri yang menekan Simpan. Tidak ada perubahan otomatis.
              pakaiNomor={(nomor) => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it) return;
                setHasilFor(null);
                setTeleponUsulan(nomor);
                setRincianFor(it.id);
                setSunting(true);
              }}
              // "Pakai nama dari formulir" (26 Oktober 2026): jalur yang sama —
              // Ubah data terbuka dengan namanya terisi, HRD yang menyimpan.
              pakaiNama={(nama) => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it) return;
                setHasilFor(null);
                setNamaUsulan(nama);
                setRincianFor(it.id);
                setSunting(true);
              }}
              /**
               * Tombol keputusannya hanya hidup SEBELUM interview dijadwalkan.
               *
               * Keputusan lanjut/cadangan/tidak-lolos adalah keputusan setelah
               * tes; tempatnya tab Psikotes (setelah psikotes) dan Tes teknis
               * (setelah ujiannya masuk). Dari tab Interview ke belakang,
               * jendela ini cuma bahan bacaan — satu klik "Tidak lolos" di tab
               * Offering akan mengirim surat penolakan kepada orang yang
               * penawarannya sedang ditunggu jawabannya, dan memundurkannya
               * melewati jadwal yang sudah masuk kalendernya.
               *
               * Dibaca dari tab baris yang membukanya, bukan dari isi
               * `hasilSesi`: yang tahu orang ini sedang di tahap mana adalah
               * `tahapLamaran()`, dan menyimpulkannya ulang di sini berarti dua
               * aturan yang pasti menyimpang.
               */
              bacaSaja={hasilTab !== null && !TAB_BOLEH_PUTUSKAN.includes(hasilTab)}
              /* Tujuan "Lolos" dan jalur "Tidak lolos" (21 Oktober 2026) — keduanya
                 dihitung server per baris (`tabSesudahLolosTes`, `tidakLolos`).
                 Tidak lolos membuka jendela kabar di atas jendela ini; yang
                 jalurnya tidak boleh tetap memakai jalur lama (DECIDE). */
              tujuanLolos={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                return it ? tujuanLolosTes(it) : undefined;
              })()}
              tidakLolos={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                // A5: aturan segar dari route hasil menang atas baris yang dimuat lebih dulu.
                const tl = hasilKeputusan?.tidakLolos ?? it?.tidakLolos;
                if (!it || !tl?.boleh) return undefined;
                return (catatan: string) => setKeluarFor({ ids: [it.id], tahap: it.tab, alasanAwal: catatan });
              })()}
              // Jalur lama (DECIDE): konfirmasi akhir yang sama, kalimatnya dari kabar dan tab.
              // Pindahkan / Cadangkan / Tidak lolos memakai aturan yang sama dengan aksi massal (9g).
              keputusan={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it) return undefined;
                const tl = hasilKeputusan?.tidakLolos ?? it.tidakLolos;
                return {
                  ...(hasilKeputusan?.tes ?? it.keputusanTes),
                  tolak: tl.boleh ? ({ boleh: true } as const) : ({ boleh: false, sebab: tl.sebab } as const),
                };
              })()}
              // Sesi lama di lowongan bertes teknis (24 November 2026 sore): "Tambahkan tes
              // teknis ke link" menggantikan "Pindahkan ke Tes teknis". Kandidat tetap di tab
              // Psikotes; jendela Kirim tes teknis terbuka sesudahnya. Server memeriksa ulang.
              tambahTesTeknis={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it || it.tab !== 'PSIKOTES') return undefined;
                if (!(hasilKeputusan ? Boolean(hasilKeputusan.tambahTesTeknis) : it.tambahTesTeknisPsikotes)) return undefined;
                return async () => {
                  const res = await fetchAtauGagal(`/api/hrd/lamaran/${it.id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'TAMBAH_TES_TEKNIS' }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) return (json.message as string | undefined) ?? PESAN_GAGAL_TINDAKAN;
                  setHasilFor(null);
                  router.refresh();
                  setKirimFor({ jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama: it.applicantName ?? it.applicantEmail } });
                  return null;
                };
              })()}
              mintaPsikotesUlang={(() => {
                // R-05 (27 Nov 2026): rujukan hasil lama dilepas + link baru, lalu jendela kirim link baru.
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it || !it.testSessionId) return undefined;
                const sid = it.testSessionId;
                return async () => {
                  const res = await fetchAtauGagal(`/api/hrd/sessions/${sid}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'PSIKOTES_ULANG' }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) return (json.message as string | undefined) ?? PESAN_GAGAL_TINDAKAN;
                  setHasilFor(null);
                  router.refresh();
                  setKirimFor({ jenis: 'PSIKOTES', ids: [it.id], ulang: { nama: it.applicantName ?? it.applicantEmail } });
                  return null;
                };
              })()}
              penolakanMenyala={penolakanMenyala}
              // Kaki keputusan tab Interview (9j Tahap 7, mockup papan 4). Aturannya
              // dihitung server per baris (`it.interview`, `it.tidakLolos`), route
              // memeriksanya ulang.
              interview={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it || it.tab !== 'INTERVIEW' || !it.testSessionId) return null;
                const sid = it.testSessionId;
                const belumJadwal = { boleh: false as const, sebab: 'Belum ada jadwal interview.' };
                const aksi = async (body: Record<string, unknown>, kabar: string | null): Promise<string | null> => {
                  const res = await fetch(`/api/hrd/sessions/${sid}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                  }).catch(() => null);
                  const json = res ? await res.json().catch(() => ({})) : {};
                  if (!res?.ok) return json.message ?? PESAN_GAGAL_TINDAKAN;
                  // Tanpa kabar = jendela tetap terbuka (tanda tidak hadir, 6 November
                  // 2026): lencana & tombolnya berganti di tempat.
                  if (kabar) {
                    setHasilFor(null);
                    setNotice(kabar);
                  }
                  router.refresh();
                  return null;
                };
                return {
                  jadwalTersimpan: Boolean(it.sesudahTes?.interviewAt),
                  tidakHadir: it.keadaan === 'TIDAK_HADIR',
                  tandai: it.interview?.tandaiTidakHadir ?? belumJadwal,
                  offering: it.interview?.pindahOffering ?? belumJadwal,
                  tolak: (() => {
                    const tl = hasilKeputusan?.tidakLolos ?? it.tidakLolos;
                    return tl.boleh ? ({ boleh: true } as const) : ({ boleh: false, sebab: tl.sebab } as const);
                  })(),
                  jadwalkanUlang: () => {
                    setHasilFor(null);
                    if (it.sesudahTes?.interviewAt) setUlangFor(it);
                    else
                      setJadwalBaru({
                        sasaran: [{ id: sid, dari: 'sesi', nama: it.applicantName ?? it.applicantEmail }],
                        posisi: posisiDari(it),
                      });
                  },
                  aturTidakHadir: (tandai: boolean) =>
                    aksi({ action: tandai ? 'TANDAI_TIDAK_HADIR' : 'HAPUS_TIDAK_HADIR' }, null),
                  tidakLolos: () => setKeluarFor({ ids: [it.id], tahap: it.tab, alasanAwal: '' }),
                  cadangkan: () => {
                    setHasilFor(null);
                    setCadanganFor(it);
                  },
                  pindahOffering: () =>
                    aksi({ action: 'PINDAH_OFFERING' }, `${it.applicantName ?? it.applicantEmail} dipindahkan ke Offering. Tidak ada pesan yang dikirim.`),
                };
              })()}
              tahap={items.find((i) => i.testSessionId === hasilFor)?.tab ?? null}
              tutup={() => setHasilFor(null)}
              selesai={(kabar) => {
                setHasilFor(null);
                setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            <p className="m-5 text-isi text-tinta-redup">Membaca hasil testnya…</p>
          )}
        </Modal>
      )}

      {/* --------------------------------- Jendela "Atur jadwal interview" */}
      {/* Jendela jadwal 9j (Tahap 5–6, mockup papan 2–3). */}
      {jadwalBaru && (
        <JendelaJadwal
          sasaran={jadwalBaru.sasaran}
          posisi={jadwalBaru.posisi}
          tutup={() => setJadwalBaru(null)}
          selesai={(kabar, bukaAntrean) => {
            setJadwalBaru(null);
            setPilih([]);
            setNotice(kabar);
            router.refresh();
            if (bukaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
          }}
        />
      )}
      {ulangFor && ulangFor.testSessionId && (
        <JendelaJadwalUlang
          sesiId={ulangFor.testSessionId}
          nama={ulangFor.applicantName ?? ulangFor.applicantEmail}
          posisi={posisiDari(ulangFor)}
          tidakHadirOleh={ulangFor.keadaan === 'TIDAK_HADIR' ? (ulangFor.interview?.tidakHadirOleh ?? 'HRD') : null}
          saluranTerakhir={ulangFor.interview?.saluran ?? null}
          tutup={() => setUlangFor(null)}
          selesai={(kabar, bukaAntrean) => {
            setUlangFor(null);
            setNotice(kabar);
            router.refresh();
            if (bukaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
          }}
        />
      )}
      {kirimUlangFor && kirimUlangFor.testSessionId && (
        <JendelaKirimUlang
          sesiId={kirimUlangFor.testSessionId}
          nama={kirimUlangFor.applicantName ?? kirimUlangFor.applicantEmail}
          saluranTerakhir={kirimUlangFor.interview?.saluran ?? null}
          tutup={() => setKirimUlangFor(null)}
          selesai={(kabar, bukaAntrean) => {
            setKirimUlangFor(null);
            setNotice(kabar);
            router.refresh();
            if (bukaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
          }}
        />
      )}

      {/* ------------------ Jendela "Pindahkan ke Interview" (massal, tanpa jadwal) */}
      {/* Jendela "Pindahkan ke Interview" DIBUANG (20 Oktober 2026): kandidat
          lowongan tanpa psikotes sekarang sampai di tab Interview dengan
          sendirinya. */}

      {/* ------------------- Pop-up "Pindahkan ke Lolos CV" (20 Oktober 2026) */}
      {tanyaTidakHadir && (
        <Penegasan
          judul="Tandai tidak hadir?"
          keterangan={tanyaTidakHadir.nama}
          labelLanjut="Ya, tandai tidak hadir"
          varian="bahaya"
          onBatal={() => setTanyaTidakHadir(null)}
          onLanjut={() => {
            const t = tanyaTidakHadir;
            setTanyaTidakHadir(null);
            void aksiSesi(t.id, t.sid, { action: 'TANDAI_TIDAK_HADIR' }, 'Kandidat ditandai tidak hadir.');
          }}
        >
          <p className="m-0">
            <strong>{tanyaTidakHadir.nama}</strong> dicatat tidak hadir di interview. Tanda ini bisa dihapus lagi lewat
            menu yang sama. Tidak ada pesan yang dikirim.
          </p>
        </Penegasan>
      )}
      {tanyaCadangan && (
        <Penegasan
          // Pola 2: judul tanpa angka; jumlahnya di baris kecil.
          judul="Cadangkan kandidat?"
          keterangan={`${tanyaCadangan.length} kandidat`}
          labelLanjut="Ya, cadangkan"
          varian="cadangan"
          onBatal={() => setTanyaCadangan(null)}
          onLanjut={() => {
            const ids = tanyaCadangan.map((x) => x.id);
            setTanyaCadangan(null);
            void massal(ids, { action: 'CADANGAN' }, (n) => `${n} kandidat dicadangkan. Tidak ada surat yang dikirim.`);
          }}
        >
          <ul className="m-0 max-h-60 list-none overflow-y-auto rounded-[10px] border border-zinc-200 px-3 py-2.5">
            {tanyaCadangan.slice(0, 12).map((x) => (
              <li key={x.id} className="py-0.5 font-semibold">
                {x.nama}
              </li>
            ))}
            {tanyaCadangan.length > 12 && (
              <li className="py-0.5 text-tinta-redup">…dan {tanyaCadangan.length - 12} lainnya</li>
            )}
          </ul>
          <p className="m-0 text-meta text-tinta-redup">
            Mereka pindah ke tab Cadangan. Tidak ada surat yang dikirim, dan bisa dikembalikan lewat
            “Batalkan cadangan” di menu ⋯.
          </p>
        </Penegasan>
      )}

      {pindahFor && (
        <PindahLolosCv
          kandidat={pindahFor
            .map((id) => items.find((i) => i.id === id))
            .filter((i): i is LamaranItem => Boolean(i))
            .map<KandidatPindah>((i) => ({ ...kandidatPemetaan(i), telepon: i.phone }))}
          lowongan={opsiLowongan(
            lowonganTerurut,
            pindahFor.map((id) => items.find((i) => i.id === id)?.positionId),
          ).map((l) => ({
            id: l.id,
            sebutan: sebutanLowongan(l),
            isActive: l.isActive,
            memakai: l.memakai,
            sow: l.naskah,
            prescreening: l.prescreening,
            adaTemplateWa: l.adaTemplateWa,
            templatePrescreeningKurang: l.templatePrescreeningKurang,
            templatePakaiSow: l.templatePakaiSow,
            sowUrl: l.sowUrl,
          }))}
          tutup={() => setPindahFor(null)}
          simpan={(isian) => {
            const per = new Map(isian.map((x) => [x.id, x]));
            setPindahFor(null);
            void massal(
              isian.map((x) => x.id),
              (id) => ({
                action: 'LOLOS_CV',
                positionId: per.get(id)!.positionId,
                telepon: per.get(id)!.telepon,
              }),
              (n) => `${n} kandidat dipindahkan. Belum ada pesan yang dikirim. Kirim dari tab tujuannya.`,
            );
          }}
        />
      )}

      {/* ------------------- Jendela kirim prescreening / link psikotes */}
      {relinkFor && (
        <Modal lebar="kecil"
          tutup={() => !relinkSibuk && (setRelinkFor(null), setRelinkGalat(null))}
          judul="Buat link baru?"
          keterangan={[relinkFor.applicantName ?? relinkFor.applicantEmail, posisiDari(relinkFor)].filter(Boolean).join(' · ')}
          kaki={
            <>
              <button
                type="button"
                onClick={() => (setRelinkFor(null), setRelinkGalat(null))}
                disabled={relinkSibuk}
                className={kelasTombol('sekunder')}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={relinkSibuk}
                onClick={async () => {
                  const it = relinkFor;
                  setRelinkSibuk(true);
                  setRelinkGalat(null);
                  const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'RELINK' }),
                  }).catch(() => null);
                  const json = res ? await res.json().catch(() => ({})) : {};
                  setRelinkSibuk(false);
                  if (!res?.ok) {
                    setRelinkGalat((json as { message?: string }).message ?? 'Link baru gagal dibuat.');
                    return;
                  }
                  setRelinkFor(null);
                  router.refresh();
                  // Jalur yang sama dengan halaman sesi: link baru langsung dikirim.
                  setKirimFor(kirimLinkBaru(it));
                }}
                className={kelasTombol('bahaya')}
              >
                {relinkSibuk ? 'Membuat…' : 'Ya, buat link baru'}
              </button>
            </>
          }
        >
          <p className="text-isi text-amber-900">
            Link yang sekarang <strong>langsung mati</strong>, tapi jawaban yang sudah masuk tetap tersimpan.
            Sesudah ini, kirim link barunya lewat jendela kirim yang terbuka.
          </p>
          {relinkGalat && <p className="mt-2 text-meta text-jendela-merah">{relinkGalat}</p>}
        </Modal>
      )}

      {/* T002 (17 November 2026): link yang sama pernah terkirim ke alamat lain. */}
      {alamatLainFor && (
        <Modal lebar="kecil"
          tutup={() => setAlamatLainFor(null)}
          judul="Kirim ulang undangan tes?"
          keterangan={[alamatLainFor.it.applicantName ?? alamatLainFor.it.applicantEmail, posisiDari(alamatLainFor.it)]
            .filter(Boolean)
            .join(' · ')}
          kaki={
            <>
              <button type="button" onClick={() => setAlamatLainFor(null)} className={kelasTombol('sekunder')}>
                Batal
              </button>
              {adminSaya && (
                <button
                  type="button"
                  onClick={() => {
                    const id = alamatLainFor.it.id;
                    setAlamatLainFor(null);
                    setRincianFor(id);
                  }}
                  className={kelasTombol('bahayaGaris')}
                >
                  Ganti link
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const it = alamatLainFor.it;
                  setAlamatLainFor(null);
                  void kirimUlangUndangan(it, true);
                }}
                className={kelasTombol('utama')}
              >
                Tetap kirim link yang sama
              </button>
            </>
          }
        >
          <div className="space-y-2 text-isi text-jendela-teks">
            {alamatLainFor.alamat.map((a) => (
              <p key={a} className="m-0">
                Link ini pernah terkirim ke <strong>{a}</strong>.
              </p>
            ))}
            <p className="m-0">Kalau alamat itu bukan milik kandidat, ganti link dulu.</p>
            {!adminSaya && <p className="m-0 text-meta text-jendela-abu">Ganti link khusus admin.</p>}
          </div>
        </Modal>
      )}

      {sesuaikanFor && (
        <JendelaSesuaikanTes
          sesiId={sesuaikanFor.sesiId}
          lamaranId={sesuaikanFor.lamaranId}
          nama={sesuaikanFor.nama}
          tutup={() => setSesuaikanFor(null)}
          berhasil={(hasil) => {
            const it = sesuaikanFor.item;
            const bagian = [
              hasil.ditambah.length ? `ditambahkan ${hasil.ditambah.join(', ')}` : null,
              hasil.dibuang.length ? `dikeluarkan ${hasil.dibuang.join(', ')}` : null,
            ].filter(Boolean);
            setNotice(
              hasil.berubah
                ? `Tes ${sesuaikanFor.nama} diubah (${bagian.join(' · ')})${hasil.khusus ? ', disusun khusus' : ''}. ` +
                    (hasil.selesai
                      ? 'Semua tes yang tersisa sudah dikerjakan, jadi sesinya selesai.'
                      : 'Linknya tetap sama. Kabari kandidat supaya membuka ulang linknya.')
                : `Tes ${sesuaikanFor.nama} ${hasil.khusus ? 'ditandai disusun khusus' : 'disamakan lagi dengan paket lowongan'}. Isi tesnya tidak berubah.`,
            );
            setSesuaikanFor(null);
            router.refresh();
            // Kabar ke kandidat lewat jalur yang sudah ada (keputusan HRD, nomor 5):
            // undangan yang sama, link yang sama. Hanya kalau undangannya memang
            // pernah dikirim aplikasi — aturan tombol "Kirim ulang undangan".
            if (hasil.berubah && !hasil.selesai && it.undanganPernahDikirim) {
              setTanyaKirim({
                judul: 'Kirim ulang undangan tes?',
                // P5 sisa (27 November 2026): bunyi dari server SESUDAH tesnya diubah —
                // `it` masih membaca keadaan sebelum Ubah tes.
                jenisSurat: hasil.tesTeknisSaja ? 'undangan tes teknis' : 'undangan psikotes',
                penerima: [penerimaDari(it)],
                catatan: (
                  <>
                    Tesnya baru saja diubah. <strong>Linknya tetap yang lama</strong>, dan begitu dibuka
                    kandidat langsung melihat daftar tes yang baru.
                  </>
                ),
                jalankan: () => void kirimUlangUndangan(it),
              });
            }
          }}
        />
      )}

      {kirimFor && (
        <JendelaKirim
          jenis={kirimFor.jenis}
          lamaranIds={kirimFor.ids}
          cekNama={cekNamaUntuk(kirimFor.ids)}
          nomorSama={nomorSamaUntukIds(kirimFor.ids)}
          ubahData={ubahDataDariKirim}
          ulang={kirimFor.ulang !== undefined}
          sama={kirimFor.sama === true}
          saluranAwal={kirimFor.sama ? 'WHATSAPP' : undefined}
          tutup={() => {
            // Jendela link baru ditutup tanpa mengirim: kandidatnya memegang
            // link yang sudah mati — dikatakan, tidak didiamkan.
            if (kirimFor.tesTeknis && !kirimFor.sama) {
              setError(null);
              setNotice(
                `Tes teknis sudah ditambahkan ke link ${kirimFor.tesTeknis.nama}, tapi undangannya belum dikirim. ` +
                  'Kirim lewat "Kirim ulang undangan" di tab Psikotes & Tes teknis, atau Salin link.',
              );
            }
            if (kirimFor.ulang && !kirimFor.sama) {
              setNotice(null);
              setError(
                `Link baru ${kirimFor.ulang.nama} belum dikirim, dan link lamanya sudah mati. ` +
                  'Kirim lewat tombol "Kirim link baru" di barisnya.',
              );
            }
            setKirimFor(null);
          }}
          selesai={(kabar, gagal, diproses) => {
            setKirimFor(null);
            setPilih([]);
            if (diproses?.length) setBaruTerkirim(new Set(diproses));
            setNotice(kabar);
            setError(gagal.length > 0 ? `${gagal.length} gagal: ${gagal.join(' · ')}` : null);
            router.refresh();
          }}
          onAntrean={(butir) => {
            setKirimFor(null);
            setPilih([]);
            void muatAntrean(butir);
            setAntreanTerbuka(true);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Loloskan ke Psikotes (keputusan 9g)
          Satu jendela untuk tombol baris dan aksi massal. Daftar namanya disebut;
          yang tidak memenuhi syarat ditandai "dilewati" beserta sebabnya, dan
          server memeriksanya ulang dengan aturan yang sama. */}
      {tanyaPindah && (() => {
        const daftar = tanyaPindah
          .map((id) => items.find((i) => i.id === id))
          .filter((i): i is LamaranItem => Boolean(i));
        const jalan = daftar.filter((i) => i.pindahPsikotes.boleh);
        const keMana = gabungTujuan(jalan.map(tujuanLanjut), 'Psikotes');
        const loloskan = kataPindah(keMana) === 'Loloskan ke';
        return (
          <Penegasan
            // Pola 2: judul tanpa angka; nama/jumlah di baris kecil.
            judul={daftar.length === 1 ? `${labelPindah(daftar[0])}?` : `${kataPindah(keMana)} ${keMana}?`}
            keterangan={
              daftar.length === 1
                ? (daftar[0].applicantName ?? daftar[0].applicantEmail)
                : `${jalan.length} dari ${daftar.length} kandidat bisa ${loloskan ? 'diloloskan' : 'dipindahkan'}`
            }
            labelLanjut={`Ya, ${loloskan ? 'loloskan' : 'pindahkan'}${daftar.length === 1 ? '' : ` ${jalan.length}`}`}
            varian="utama"
            lanjutMati={jalan.length === 0}
            onBatal={() => setTanyaPindah(null)}
            onLanjut={() => {
              setTanyaPindah(null);
              void massal(
                daftar.map((i) => i.id),
                { action: 'PINDAH_PSIKOTES' },
                (n) =>
                  `${n} kandidat ${loloskan ? 'diloloskan' : 'dipindahkan'} ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`,
              );
            }}
          >
            <PeringatanDuaHrd
              lamaranIds={daftar.map((i) => i.id)}
              jendela="PINDAH"
              namaKandidat={new Map(daftar.map((i) => [i.id, i.applicantName ?? i.applicantEmail]))}
            />
            <DaftarNamaMassal
              baris={daftar.map((i) => ({
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                sebab: i.pindahPsikotes.boleh ? null : i.pindahPsikotes.sebab,
                tujuan: i.pindahPsikotes.boleh ? tujuanLanjut(i) : null,
              }))}
            />
            <p className="m-0 text-meta text-tinta-redup">
              Hanya memindahkan, tanpa mengirim pesan. Prescreening lewat WhatsApp: jawabannya tidak
              dicatat di aplikasi, yang tercatat hanya keputusan ini.
            </p>
          </Penegasan>
        );
      })()}

      {/* Pindahkan ke Interview / Cadangkan atas hasil tes, MASSAL (9g, Tahap 3 rencana
          9i). Route yang sama dengan Tinjau hasil (sesi DECIDE). Yang tidak memenuhi
          syarat — sedang mengerjakan, belum menyelesaikan satu tes pun — ditandai
          "dilewati" beserta sebabnya; server memeriksanya ulang. */}
      {tanyaKeputusanTes && (() => {
        const daftar = tanyaKeputusanTes.ids
          .map((id) => items.find((i) => i.id === id))
          .filter((i): i is LamaranItem => Boolean(i));
        const pindah = tanyaKeputusanTes.jenis === 'INTERVIEW';
        const sebab = (i: LamaranItem) => {
          const b = pindah ? i.keputusanTes.pindah : i.keputusanTes.cadangkan;
          return b.boleh ? (i.testSessionId ? null : 'Belum punya sesi tes.') : b.sebab;
        };
        const tujuan = tujuanLolosTes;
        const jalan = daftar.filter((i) => sebab(i) === null);
        const lewat = daftar.filter((i) => sebab(i) !== null).map((i) => `${i.applicantName ?? i.applicantEmail}: ${sebab(i)}`);
        const keMana = gabungTujuan(jalan.map(tujuan), 'Interview');
        return (
          <Penegasan
            judul={
              // T027: tanpa kandidat yang memenuhi, judulnya tidak bertanya "… 0 kandidat?".
              jalan.length === 0
                ? pindah
                  ? 'Tidak ada kandidat yang bisa dipindahkan.'
                  : 'Tidak ada kandidat yang bisa dicadangkan.'
                : pindah
                  ? `Pindahkan ke ${keMana}?`
                  : 'Cadangkan kandidat?'
            }
            keterangan={`${jalan.length} dari ${daftar.length} kandidat`}
            labelLanjut={pindah ? `Ya, pindahkan ${jalan.length}` : `Ya, cadangkan ${jalan.length}`}
            varian={pindah ? 'utama' : 'cadangan'}
            lanjutMati={jalan.length === 0}
            onBatal={() => setTanyaKeputusanTes(null)}
            onLanjut={() => {
              setTanyaKeputusanTes(null);
              const sesiDari = new Map(jalan.map((i) => [i.id, i.testSessionId!]));
              void massal(
                jalan.map((i) => i.id),
                { action: 'DECIDE', decision: pindah ? 'INTERVIEW' : 'RESERVE' },
                (n) =>
                  pindah
                    ? `${n} kandidat dipindahkan ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`
                    : `${n} kandidat dicadangkan. Belum ada yang dikirim.`,
                (id) => `/api/hrd/sessions/${sesiDari.get(id)}`,
                lewat,
              );
            }}
          >
            <PeringatanDuaHrd
              lamaranIds={daftar.map((i) => i.id)}
              jendela="PINDAH"
              namaKandidat={new Map(daftar.map((i) => [i.id, i.applicantName ?? i.applicantEmail]))}
            />
            <DaftarNamaMassal
              baris={daftar.map((i) => ({
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                sebab: sebab(i),
                tujuan: sebab(i) === null ? (pindah ? tujuan(i) : 'Cadangan') : null,
              }))}
            />
            <p className="m-0 text-meta text-tinta-redup">
              {pindah && jalan.length > 0 && jalan.every((i) => i.alurGabung)
                ? // Alur gabung (9i butir 22): psikotes & tes teknis diputuskan bersama.
                  'Kandidat lolos psikotes dan tes teknis, lalu pindah ke tab Interview. Tidak ada pesan yang dikirim.'
                : 'Keputusan atas hasil tesnya. Tidak ada pesan yang dikirim.'}
            </p>
          </Penegasan>
        );
      })()}
      {/* Pindahkan ke Offering, MASSAL (9j butir 3 & 9; jawaban benturan 9) — =
          hasil interview "Lolos", lewat route sesi. Yang jadwalnya belum dimulai,
          belum dijadwalkan, atau bertanda tidak hadir DILEWATI beserta sebabnya
          (`bolehPindahOffering()`, aturan yang sama dengan server). */}
      {tanyaOffering && (() => {
        const daftar = tanyaOffering
          .map((id) => items.find((i) => i.id === id))
          .filter((i): i is LamaranItem => Boolean(i));
        const sebab = (i: LamaranItem) => {
          if (!i.testSessionId || !i.interview) return 'Belum dijadwalkan.';
          const b = i.interview.pindahOffering;
          return b.boleh ? null : b.sebab;
        };
        const jalan = daftar.filter((i) => sebab(i) === null);
        const lewat = daftar.filter((i) => sebab(i) !== null).map((i) => `${i.applicantName ?? i.applicantEmail}: ${sebab(i)}`);
        return (
          <Penegasan
            judul="Pindahkan ke Offering?"
            keterangan={`${jalan.length} dari ${daftar.length} kandidat`}
            labelLanjut={`Ya, pindahkan ${jalan.length}`}
            varian="utama"
            lanjutMati={jalan.length === 0}
            onBatal={() => setTanyaOffering(null)}
            onLanjut={() => {
              setTanyaOffering(null);
              const sesiDari = new Map(jalan.map((i) => [i.id, i.testSessionId!]));
              void massal(
                jalan.map((i) => i.id),
                { action: 'PINDAH_OFFERING' },
                (n) => `${n} kandidat dipindahkan ke Offering. Tidak ada pesan yang dikirim.`,
                (id) => `/api/hrd/sessions/${sesiDari.get(id)}`,
                lewat,
              );
            }}
          >
            <PeringatanDuaHrd
              lamaranIds={daftar.map((i) => i.id)}
              jendela="PINDAH"
              namaKandidat={new Map(daftar.map((i) => [i.id, i.applicantName ?? i.applicantEmail]))}
            />
            <DaftarNamaMassal
              baris={daftar.map((i) => ({
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                sebab: sebab(i),
                tujuan: sebab(i) === null ? 'Offering' : null,
              }))}
            />
            <p className="m-0 text-meta text-tinta-redup">
              Dicatat sebagai lolos interview, lalu pindah ke tab Offering. Penilaian penilai yang
              belum masuk tidak ditunggu. Tidak ada pesan yang dikirim.
            </p>
          </Penegasan>
        );
      })()}


      {/*
        URUTAN DI SINI = URUTAN TUMPUKAN (22 Oktober 2026, temuan uji F1/F2).
        `Modal` tidak memakai portal: setiap jendela `fixed z-50` tergambar di
        tempat JSX-nya, jadi yang ditulis BELAKANGAN berada di atas — dan pengaman
        Esc di `Modal` membaca urutan DOM yang sama ("dialog terakhir = paling
        atas"). Pop-up yang bisa membuka jendela kedua (Tinjau jawaban, Tinjau
        hasil → Tidak lolos) WAJIB ditulis SEBELUM jendela itu — kalau sesudahnya,
        jendela Tidak lolos tergambar di bawahnya dan tombolnya tidak bisa diklik.
      */}
      {/* ------------------- Jendela Tidak lolos (pilihan kabar) */}
      {keluarFor && (
        <JendelaTidakLolos
          cekNama={cekNamaUntuk(keluarFor.ids)}
          ubahData={ubahDataDariKirim}
          kandidat={keluarFor.ids
            .map((id) => items.find((i) => i.id === id))
            .filter((i): i is LamaranItem => Boolean(i))
            .map((i) => {
              // Dibuka dari Tinjau hasil: aturan segar jendela itu (A5) menang
              // atas baris yang mungkin belum ikut tersegarkan.
              const tl = hasilKeputusan && hasilFor && i.testSessionId === hasilFor ? hasilKeputusan.tidakLolos : i.tidakLolos;
              return {
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                email: i.applicantEmail,
                // Jalurnya dihitung server per baris (`pilihTidakLolos()`) dan
                // diperiksa ulang saat dikirim. Yang tidak boleh sudah disaring
                // pemanggil; `ABAIKAN` di sini cuma pengisi tipe.
                aksi: tl.boleh ? tl.jalur : ('ABAIKAN' as const),
              };
            })}
          tahap={keluarFor.tahap}
          alasanAwal={keluarFor.alasanAwal}
          // Inbox: posisi WAJIB per kandidat (26 Oktober 2026) — pemilih dan
          // usulan subjek yang sama dengan "Pindahkan ke Lolos CV".
          pemetaan={
            keluarFor.tahap === 'BELUM_SCREENING'
              ? {
                  kandidat: keluarFor.ids
                    .map((id) => items.find((i) => i.id === id))
                    .filter((i): i is LamaranItem => Boolean(i))
                    .map((i) => kandidatPemetaan(i)),
                  lowongan: opsiLowongan(
                    lowonganTerurut,
                    keluarFor.ids.map((id) => items.find((i) => i.id === id)?.positionId),
                  ).map((l) => ({ id: l.id, sebutan: sebutanLowongan(l), isActive: l.isActive })),
                }
              : undefined
          }
          penolakanMenyala={penolakanMenyala}
          tutup={() => setKeluarFor(null)}
          dilewati={keluarFor.dilewati}
          selesai={(kabar, gagal, dilewatiKeluar = []) => {
            const lewatAwal = keluarFor.dilewati ?? [];
            setKeluarFor(null);
            // Kalau dibuka dari jendela tinjauan, jendela itu ikut ditutup —
            // keputusannya sudah diambil di sini.
            setTinjauFor(null);
            setHasilFor(null);
            setPilih([]);
            setNotice(kabar);
            setError(gagal.length > 0 ? `${gagal.length} gagal: ${gagal.join(' · ')}` : null);
            const semuaLewat = [...lewatAwal, ...dilewatiKeluar];
            setDilewati(semuaLewat.length > 0 ? `${semuaLewat.length} dilewati: ${semuaLewat.join(' · ')}` : null);
            router.refresh();
          }}
          onAntrean={(butir) => {
            void muatAntrean(butir);
            setAntreanTerbuka(true);
          }}
        />
      )}

      {/* ------------------- Jendela Cadangan (tahap mana pun) */}
      {cadanganFor && (
        <JendelaCadangan
          kandidat={{ id: cadanganFor.id, nama: cadanganFor.applicantName ?? cadanganFor.applicantEmail }}
          tahap={cadanganFor.tab}
          tutup={() => setCadanganFor(null)}
          selesai={(kabar) => {
            setCadanganFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Jendela Mengundurkan diri */}
      {mundurFor && (
        <JendelaMundur
          kandidat={{ id: mundurFor.id, nama: mundurFor.applicantName ?? mundurFor.applicantEmail }}
          tahap={mundurFor.tab}
          tutup={() => setMundurFor(null)}
          selesai={(kabar) => {
            setMundurFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Kandidat menolak tawaran (T065) */}
      {tolakTawaranFor?.testSessionId && (
        <JendelaTolakTawaran
          kandidat={{
            sessionId: tolakTawaranFor.testSessionId,
            nama: tolakTawaranFor.applicantName ?? tolakTawaranFor.applicantEmail,
          }}
          tutup={() => setTolakTawaranFor(null)}
          selesai={(kabar) => {
            setTolakTawaranFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Batalkan penolakan penawaran (A4) */}
      {batalTolakFor && (
        <JendelaBatalTolakTawaran
          kandidat={{ id: batalTolakFor.id, nama: batalTolakFor.applicantName ?? batalTolakFor.applicantEmail }}
          tutup={() => setBatalTolakFor(null)}
          selesai={(kabar) => {
            setBatalTolakFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Antrean WhatsApp (bertahan walau ditutup) */}
      {antreanTab && antreanTerbuka && (
        <AntreanWa
          memuat={antreanMemuat}
          antrean={antreanTab}
          // T026: email pembeda nama kembar — dari baris yang termuat di halaman ini.
          emailButir={(id) => items.find((i) => i.id === id)?.applicantEmail ?? null}
          nomorSamaButir={(id) => items.find((i) => i.id === id)?.nomorSama ?? nomorSamaAntrean[id] ?? null}
          // Pembaru tetap untuk antrean UTUH — `AntreanWa` mengubah butir per
          // kunci, jadi butir tab lain tidak tersentuh.
          ubah={setAntrean}
          tutup={() => {
            setAntreanTerbuka(false);
            // Butir tab ini yang seluruhnya sudah dibuka atau dilewati tidak perlu
            // dibawa terus; butir tab lain tetap.
            if (antreanTab.butir.every((b) => !b.kirimanId || b.dibukaPada || b.alasan)) {
              setAntrean((a) => {
                const sisa = (a?.butir ?? []).filter((b) => !diTabIni(b));
                return sisa.length > 0 ? { judul: 'Antrean WhatsApp', butir: sisa } : null;
              });
            }
          }}
          // Prescreening WhatsApp dan penolakan tidak punya jalur email dari sini
          // (keputusan HRD 4.3) — `AntreanWa` hanya menawarkannya untuk
          // prescreening aplikasi & link psikotes.
          kirimLewatEmail={(b) => {
            if (b.jenis !== 'PRESCREENING' && b.jenis !== 'PSIKOTES') return;
            setAntreanTerbuka(false);
            // Butir link BARU (sesudah Ganti link / Buat link baru) dikirim lewat jalur link
            // baru — jalur biasa menolaknya karena link psikotesnya sudah ada.
            const it = items.find((i) => i.id === b.lamaranId);
            if (it && it.keadaan === 'LINK_BARU_BELUM_DIKIRIM') {
              setKirimFor(kirimLinkBaru(it));
              return;
            }
            setKirimFor({ jenis: b.jenis, ids: [b.lamaranId] });
          }}
          // Tabel di belakang jendela ikut berubah setelah setiap butir dibuka.
          onDibuka={() => router.refresh()}
        />
      )}

      {/* ------------------------------------------------ Link tes (M-04) */}
      {linkTesFor && linkTesFor.it.testSessionId && (() => {
        const it = linkTesFor.it;
        return (
          <JendelaLinkTes
            sesiId={it.testSessionId!}
            nama={it.applicantName ?? it.applicantEmail}
            sub={posisiDari(it) ?? '—'}
            tahap={tabLamaranLabel[it.tab].text}
            keadaan={it.lencana ? LABEL_LENCANA[it.lencana] : 'Menunggu kandidat'}
            ringkas={
              [
                it.tesTotal > 0 ? `${it.tesSelesai} dari ${it.tesTotal} tes selesai` : null,
                it.linkDikirimPada ? `dikirim ${tanggalJamWib(it.linkDikirimPada)} WIB` : null,
              ]
                .filter(Boolean)
                .join(' · ') || null
            }
            bolehPerpanjang={linkTesFor.perpanjang}
            kirimUlang={
              linkTesFor.kirimUlang
                ? () => {
                    setLinkTesFor(null);
                    tanyaKirimUlang(it);
                  }
                : null
            }
            kirimUlangWa={
              linkTesFor.kirimUlang
                ? () => {
                    // Link yang SAMA lewat antrean WhatsApp. Kandidat yang tinggal tes
                    // teknis menerima bunyi undangan tes teknis — sama dengan Email.
                    const nama = it.applicantName ?? it.applicantEmail;
                    setLinkTesFor(null);
                    setKirimFor(
                      it.tinggalTesTeknis
                        ? { jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama }, sama: true }
                        : { jenis: 'PSIKOTES', ids: [it.id], ulang: { nama }, sama: true },
                    );
                  }
                : null
            }
            tutup={(kabar) => {
              setLinkTesFor(null);
              if (kabar) {
                setNotice(kabar);
                router.refresh();
              }
            }}
          />
        );
      })()}
      {/* ------------------------------------------------ Perpanjang link (9h) */}
      {perpanjangFor && (
        <JendelaPerpanjang
          sasaran={perpanjangFor.sasaran}
          nama={perpanjangFor.nama}
          tenggatLama={perpanjangFor.tenggatLama}
          tutup={() => setPerpanjangFor(null)}
          selesai={(kabar) => {
            setPerpanjangFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}
      {/* ------------------------------------------ Siapkan penawaran (UX5) */}
      {penawaranFor?.testSessionId && (
        <JendelaPenawaran
          sessionId={penawaranFor.testSessionId}
          nama={penawaranFor.applicantName ?? penawaranFor.applicantEmail}
          posisi={posisiDari(penawaranFor)}
          awal={
            penawaranFor.sesudahTes?.offerStatus
              ? {
                  status: penawaranFor.sesudahTes.offerStatus,
                  posisi: penawaranFor.sesudahTes.offerPosition,
                  gaji: penawaranFor.sesudahTes.offerSalary,
                  catatan: penawaranFor.sesudahTes.offerNote,
                }
              : null
          }
          tutup={() => setPenawaranFor(null)}
          selesai={(kabar) => {
            setPenawaranFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}
      {/* Jendela "Jadwalkan interview" (tanpa psikotes) DIGABUNG ke "Atur jadwal
          & kirim" di atas (26 Oktober 2026). */}

      {/* Jendela "Kirim WA undangan interview" DIBUANG (9j Tahap 10): WhatsApp
          undangan interview lewat antrean server (keputusan 5 November 2026). */}

      {/* --------------------------------------- Jendela "Lihat link tes" */}
      {linkLamaran && (
        <Modal lebar="kecil"
          tutup={() => setLinkFor(null)}
          label="Salin link"
          // Pola 2: nama + lowongan di baris kecil, bukan di judul.
          judul={linkJenis === 'tes' ? 'Link tes' : 'Link prescreening'}
          keterangan={[linkLamaran.applicantName ?? linkLamaran.applicantEmail, posisiDari(linkLamaran)].filter(Boolean).join(' · ')}
        >
          <div>
            {/**
             * Dikatakan terang-terangan bahwa ini link LAMA.
             *
             * Tanpa kalimat ini, jendela yang memunculkan link akan dikira
             * menerbitkan yang baru — dan yang mengira begitu akan mengirim
             * ulang ke kandidat sambil menyangka tautan sebelumnya sudah mati.
             */}
            <p className="text-isi text-jendela-isi">
              Ini <strong className="text-jendela-teks">link yang sama</strong> dengan yang sudah
              dikirim, bukan link baru. Tidak ada link yang dimatikan.
            </p>

            {linkError && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-meta text-amber-900">
                {linkError}
              </p>
            )}

            {!linkError && !linkIsi && <p className="mt-4 text-meta text-jendela-abu">Memuat…</p>}

            {linkIsi && (
              <>
                <p className="mt-3 break-all rounded-lg bg-jendela-latar p-3 font-mono text-meta text-jendela-isi">
                  {linkIsi}
                </p>
                {linkTenggat &&
                  (new Date(linkTenggat).getTime() <= Date.now() ? (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-meta text-amber-900">
                      Link ini <strong>sudah kedaluwarsa</strong> sejak{' '}
                      {new Date(linkTenggat).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })}{' '}
                      WIB, jadi kandidat tidak bisa membukanya. Perpanjang lewat menu ⋯ → Perpanjang link.
                    </p>
                  ) : (
                    <p className="mt-3 text-meta text-jendela-abu">
                      Berlaku sampai{' '}
                      {new Date(linkTenggat).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })}{' '}
                      WIB. Tenggatnya tidak berubah.
                    </p>
                  ))}
                <KakiModal
                  diDalamIsi
                  keterangan="Pembukaan link ini tercatat beserta nama Anda."
                >
                  <button
                    onClick={() => setLinkFor(null)}
                    className={tombolJendela('sekunder')}
                  >
                    Tutup
                  </button>
                  <button
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(linkIsi)
                        .then(() => setLinkTersalin(true));
                    }}
                    className={tombolJendela('utama')}
                  >
                    {linkTersalin ? 'Tersalin' : 'Salin link'}
                  </button>
                </KakiModal>
                {/* Pembukaannya tercatat, dan itu DIKATAKAN. Catatan yang
                    diam-diam terasa seperti pengawasan; catatan yang disebutkan
                    terbaca sebagai apa adanya — jejak supaya pertanyaan "siapa
                    yang pernah membukanya" bisa dijawab nanti. */}
              </>
            )}
          </div>
        </Modal>
      )}

      {/**
       * Jendela kirim HASIL ke user, massal — dari tab Psikotes.
       *
       * Isinya dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar
       * lamaran: sebagian besar pembukaan tab Psikotes tidak berujung pada
       * pengiriman, dan keadaan tautan tiap user untuk tiap kandidat adalah
       * keterangan yang hanya dibutuhkan orang yang benar-benar mengirim.
       */}
      {hasilMassalFor && (
        <KirimHasilMassal
          sessionIds={hasilMassalFor}
          tutup={() => {
            setHasilMassalFor(null);
            setPilih([]);
            router.refresh();
          }}
          selesai={(kabar) => setNotice(kabar)}
        />
      )}

      {/* Jendela "Kirim form screening lewat email", massal. */}
      {/**
       * Jendela kirim TAUTAN UJIAN massal, dari tab Tes teknis.
       *
       * Lewat email saja, dan peringatannya ditulis terang-terangan — bukan
       * disembunyikan supaya pilihannya kelihatan tidak ada. Yang membaca layar
       * ini baru saja memakai tombol WhatsApp per orang di tab yang sama, jadi
       * pertanyaan "kenapa di sini tidak ada" pasti muncul.
       */}
      {ujianMassalFor && (
        // Pola jendela kerja (putaran 3): 900px, bagian bernomor, "Yang akan
        // terjadi", satu tombol berlabel akibatnya. Isinya & jalurnya tetap.
        <JendelaKerja
          tutup={() => setUjianMassalFor(null)}
          judul="Kirim link ujian"
          sub={`${ujianMassalFor.length} kandidat · lewat email`}
          kaki={
            <>
              <SebabMati>{massalBusy !== null ? 'Pengiriman lain masih berjalan.' : null}</SebabMati>
              <button onClick={() => setUjianMassalFor(null)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = ujianMassalFor;
                  setTanyaKirim({
                    judul: 'Kirim link ujian tulis?',
                    jenisSurat: 'link ujian tulis',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, terbitkan dan kirim',
                    catatan: (
                      <>
                        Linknya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                        {ujianMassalHari} hari. Dikirim satu per satu; yang gagal disebut namanya.
                      </>
                    ),
                    jalankan: () => {
                      setUjianMassalFor(null);
                      void kirimFormMassal(ids, ujianMassalHari, 'UJIAN');
                    },
                  });
                }}
                className={tombolJendela('utama')}
              >
                Kirim link ujian
              </button>
            </>
          }
        >
          <div className={KELAS_ISI_BERBAGIAN}>
            <Bagian nomor={1} judul="Masa berlaku" inti="Ujian bisa dikerjakan berapa hari sejak linknya terbit.">
              <label className="flex items-center gap-2 text-isi">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={ujianMassalHari}
                  onChange={(e) => setUjianMassalHari(Number(e.target.value))}
                  className={`${KELAS_ISIAN_JENDELA} w-28`}
                  aria-label="Masa berlaku link ujian, dalam hari"
                />
                hari
              </label>
            </Bagian>
            <PeringatanMassalWa />
            <YangAkanTerjadi>
              <li>Tiap kandidat menerima email berisi link ujian tulis lowongannya masing-masing.</li>
              <li>Yang lowongannya belum punya ujian gagal dan disebut namanya.</li>
              <li>Sebelum berangkat, daftar penerimanya ditampilkan sekali lagi.</li>
            </YangAkanTerjadi>
          </div>
        </JendelaKerja>
      )}

      {/**
       * Jendela kirim UNDANGAN INTERVIEW massal, dari tab Interview.
       *
       * Jadwalnya TIDAK disentuh di sini — yang dikirim jadwal yang sudah
       * tersimpan. Itulah alurnya: jadwalkan semua orang dulu satu per satu
       * (jamnya memang berbeda-beda), lalu kirim sekaligus.
       */}
      {undanganMassalFor && (
        <JendelaKerja
          tutup={() => setUndanganMassalFor(null)}
          judul="Kirim undangan interview"
          sub={`${undanganMassalFor.length} kandidat · lewat email`}
          kaki={
            <>
              <SebabMati>{massalBusy !== null ? 'Pengiriman lain masih berjalan.' : null}</SebabMati>
              <button onClick={() => setUndanganMassalFor(null)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = undanganMassalFor;
                  setTanyaKirim({
                    judul: 'Kirim undangan interview?',
                    jenisSurat: 'undangan interview beserta link form kandidat',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, kirim semua',
                    catatan: (
                      <>
                        Link baru berlaku {undanganMassalHari} hari. Yang sudah punya link menerima link
                        yang sama (diperpanjang kalau sudah kedaluwarsa). Yang sudah mengisi tidak
                        dikirimi lagi.
                      </>
                    ),
                    jalankan: () => {
                      setUndanganMassalFor(null);
                      void kirimUndanganMassal(ids, undanganMassalHari);
                    },
                  });
                }}
                className={tombolJendela('utama')}
              >
                Kirim undangan
              </button>
            </>
          }
        >
          <div className={KELAS_ISI_BERBAGIAN}>
            <Bagian nomor={1} judul="Masa berlaku formulir" inti="Formulir data diri bisa diisi berapa hari.">
              <label className="flex items-center gap-2 text-isi">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={undanganMassalHari}
                  onChange={(e) => setUndanganMassalHari(Number(e.target.value))}
                  className={`${KELAS_ISIAN_JENDELA} w-28`}
                  aria-label="Masa berlaku formulir data diri, dalam hari"
                />
                hari
              </label>
            </Bagian>
            <PeringatanMassalWa />
            <YangAkanTerjadi>
              <li>Tiap kandidat menerima email undangan dengan jadwal yang sudah tersimpan, beserta link formulir data diri.</li>
              {/* Alasannya perlu disebut supaya tidak dikira tombolnya rusak:
                  mengirim ulang lewat jalur ini TIDAK menaikkan nomor revisi
                  kalender, jadi yang jadwalnya tidak berubah tidak menerima surat
                  berjudul "Perubahan Jadwal". */}
              <li>Yang undangannya sudah pernah terkirim menerimanya lagi sebagai perubahan jadwal.</li>
              <li>Kandidat yang belum dijadwalkan gagal dan disebut namanya.</li>
            </YangAkanTerjadi>
          </div>
        </JendelaKerja>
      )}

      {/**
       * SATU jendela penegasan untuk seluruh halaman ini.
       *
       * Digambar paling akhir supaya ia berada di atas jendela lain yang sedang
       * terbuka — sebagian tombol yang mengirim surat memang duduk di dalam
       * jendela (Kirim link tes, tindakan massal).
       */}
      {tanyaKirim && (
        <KonfirmasiKirim
          judul={tanyaKirim.judul}
          jenisSurat={tanyaKirim.jenisSurat}
          penerima={tanyaKirim.penerima}
          catatan={tanyaKirim.catatan}
          labelLanjut={tanyaKirim.labelLanjut}
          sedang={busy !== null || massalBusy !== null}
          onBatal={() => setTanyaKirim(null)}
          onLanjut={() => {
            const aksi = tanyaKirim.jalankan;
            setTanyaKirim(null);
            aksi();
          }}
        />
      )}
    </div>
  );
}

/**
 * Menerbitkan tautan screening, lalu menyerahkannya ke WhatsApp milik HRD.
 *
 * **Aplikasi tidak mengirim apa pun dari sini.** Yang disiapkan hanya nomor dan
 * naskahnya; tombol terakhir membuka WhatsApp, dan yang menekan kirim manusia.
 * Cara resmi Meta berbayar per percakapan dan butuh verifikasi bisnis; gateway
 * tidak resmi dilarang Meta, dan nomor yang ketahuan diblokir permanen beserta
 * seluruh riwayat percakapan dengan kandidat.
 *
 * Yang tetap dihemat, dan itu sebagian besar kerepotannya: nomor tidak disalin
 * tangan, naskah tidak diketik ulang, dan tautan tidak mungkin tertukar antar
 * kandidat. Yang terakhir itu yang paling berbahaya sebelum tombol ini ada.
 */
/**
 * Keterangan di bawah kotak nomor WhatsApp di jendela "Tandai lolos CV".
 *
 * Memakai `bacaNomor()` — pemeriksa yang SAMA dengan tombol WhatsApp. Kalau
 * jendela ini memakai aturannya sendiri, keduanya pasti menyimpang suatu hari,
 * dan penyimpangannya muncul sebagai "sudah saya isi kok tombolnya mati" dari
 * orang yang tidak punya cara mengetahui bedanya.
 *
 * Nada penolakannya sengaja **abu, bukan merah**: menyimpan nomor yang bentuknya
 * aneh tidak merusak apa pun, dan yang benar-benar tertahan adalah tombol
 * WhatsApp nanti — di tempat yang bisa menerangkan sebabnya. Peringatan merah di
 * sini akan terbaca seolah tombol Simpan tidak akan bekerja.
 */
/**
 * Satu tombol pindah halaman.
 *
 * DUA bentuk, dan bedanya siapa yang mengerjakan:
 *
 *   tab kotak masuk → `<Link>`, karena barisnya harus diambil server. Bentuk
 *                     tautan membuat Next.js memuat halaman berikutnya lebih
 *                     dulu di latar begitu tetikus mendekat; `router.push()`
 *                     baru mulai memuat sesudah ditekan. (Pemuatan-dulu itu
 *                     mati di `npm run dev`.)
 *   tab lain        → tombol biasa. Barisnya sudah ada di browser, jadi memuat
 *                     ulang halaman cuma memperlambat tanpa menghemat apa pun.
 *
 * Yang MATI digambar sebagai `<span>`, bukan tautan yang tidak bisa ditekan:
 * tautan mati tetap bisa ditekan lewat papan ketik, dan yang menekannya
 * mendarat di halaman nol.
 */
/**
 * Tombol pindah halaman — SELALU berupa tautan (11 September 2026).
 *
 * Dulu bercabang: tautan di tab kotak masuk (halamannya di alamat), tombol di
 * tab lain (halamannya state browser). Sejak SELURUH tab mengambil barisnya
 * dari server, tidak ada lagi halaman yang berpindah tanpa alamat — jadi
 * cabangnya ikut dibuang.
 *
 * Bentuk tautan penting di sini: Next.js menyiapkan halaman berikutnya lebih
 * dulu begitu tetikus mendekat, sedangkan tombol baru mulai memuat sesudah
 * ditekan.
 *
 * `scroll={false}` supaya halaman tidak melompat ke atas tiap kali pindah —
 * yang sedang dibaca justru tabel di tengah layar.
 */
function TombolHalaman({
  ke,
  mati,
  alamat,
  onMulai,
  children,
}: {
  ke: number;
  mati: boolean;
  alamat: string;
  /** Tabel pakem: baris kerangka selama halaman berikutnya dimuat. */
  onMulai?: () => void;
  children: React.ReactNode;
}) {
  const gaya = kelasTombol('sekunder', 'kecil');

  if (mati || ke < 1) {
    return (
      <span className={`${gaya} cursor-not-allowed opacity-40`} aria-disabled>
        {children}
      </span>
    );
  }

  return (
    <Link href={alamat} scroll={false} onClick={onMulai} className={gaya}>
      {children}
    </Link>
  );
}

function PanelWa({
  it,
  hari,
  setHari,
  lewat,
  setLewat,
  hasil,
  naskah,
  setNaskah,
  sedang,
  tutup,
  minta,
  terbitkan,
  perpanjang,
  salin,
  versi,
}: {
  /** Versi WhatsApp template "Tes teknis" — null = tanpa versi tersimpan. */
  versi?: { daftar: { id: string; sebutan: string }[]; id: string | null; ganti: (id: string) => void } | null;
  it: LamaranItem;
  hari: number;
  setHari: (n: number) => void;
  /** Lewat mana tautannya dikirim setelah terbit. */
  lewat: 'EMAIL' | 'WA';
  setLewat: (v: 'EMAIL' | 'WA') => void;
  hasil: { id: string; link: string; berlakuSampai: string; email: HasilKirim | null } | null;
  naskah: string;
  setNaskah: (t: string) => void;
  sedang: boolean;
  tutup: () => void;
  /**
   * Penegasan sebelum tautannya dikirim lewat EMAIL.
   *
   * `null` berarti tidak perlu ditegaskan — itu jalur WhatsApp, tempat aplikasi
   * tidak mengirim apa pun. Dipisah dari `terbitkan` supaya panel ini tidak
   * perlu tahu apa-apa tentang bentuk jendelanya; ia cuma menyerahkan tindakan
   * yang ditunda.
   */
  minta: ((lanjut: () => void) => void) | null;
  terbitkan: () => void;
  /**
   * Memajukan masa berlaku tautan yang SUDAH ADA, tanpa menerbitkan yang baru.
   *
   * Dipisah dari `terbitkan` karena akibatnya berlawanan: menerbitkan ulang
   * MEMATIKAN tautan lama beserta isian yang sedang diketik kandidat, sedangkan
   * ini membiarkan tautan yang sudah dipegangnya tetap hidup.
   */
  /** Perpanjang link (9h) — membuka jendela Perpanjang link untuk tautan yang tersimpan. */
  perpanjang: () => void;
  salin: (teks: string) => void;
}) {
  const nomor = bacaNomor(it.phone);

  // Tautan yang ditangani panel ini SELALU ujian — lihat catatan pada tombol
  // pemanggilnya. Dibaca dari bidangnya sendiri, bukan dari `screening`, supaya
  // yang dibuka kembali tidak pernah tertukar dengan form kandidat.
  const lama = it.ujian;
  const kedaluwarsa =
    lama !== null && lama.status === 'MENUNGGU' && new Date(lama.expiresAt).getTime() <= Date.now();

  return (
    <div className="mt-3 rounded-xl border border-brand-300 bg-brand-50/60 p-4">
      {/* Panel ini TIDAK lagi dihalangi ketiadaan naskah (28 Agustus 2026).
          Sebelumnya seluruh isinya diganti peringatan "belum ada naskah
          perjanjian yang terbit", jadi tautan screening tidak bisa dikirim sama
          sekali sampai ada naskah — padahal sebagian lowongan memang tidak
          memakai naskah, dan formnya tetap harus sampai ke orangnya. */}
      {!hasil ? (
        <>
          <p className="text-isi text-zinc-700">
            Link ini membuka <strong>ujian tulis</strong> untuk orang ini. Soalnya diambil dari{' '}
            <strong>lowongan yang dilamar</strong>, jadi pelamar lowongan berbeda menerima soal
            berbeda.
          </p>

          {/* Keadaan nomornya ditunjukkan SEBELUM tautan diterbitkan. Kalau
              nomornya tidak terbaca, HRD perlu tahu sekarang — bukan setelah
              tautannya jadi dan ternyata tidak ada tempat mengirimnya. */}
          <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 text-isi">
            <span className="text-meta font-medium text-tinta-redup">Nomor WhatsApp</span>
            {nomor.ok ? (
              <p className="font-medium text-tinta">
                {nomor.tampil}
                <span className="ml-2 text-meta font-normal text-tinta-redup">
                  (tercatat: {it.phone})
                </span>
              </p>
            ) : (
              <>
                <p className="font-medium text-amber-800">{nomor.alasan}</p>
                <p className="mt-1 text-meta text-zinc-600">
                  Link tetap bisa dibuat, lalu salin dan kirim sendiri.
                </p>
              </>
            )}
          </div>

          {lama && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900">
              Pelamar ini <strong>sudah pernah</strong> dikirimi link ujian. Membuat link baru{' '}
              <strong>mematikan link lama</strong>, dan isian yang sedang dia ketik hilang.
            </p>
          )}

          {/**
           * BUKA KEMBALI — memajukan tanggalnya tanpa tautan baru
           * (29 Agustus 2026).
           *
           * Ditawarkan di atas tombol Terbitkan, bukan di bawahnya, karena
           * inilah yang benar hampir setiap kali tautannya cuma kedaluwarsa:
           * kandidat sudah memegang tautannya, dan menerbitkan yang baru
           * memaksanya mencari pesan yang mana yang berlaku sekarang.
           *
           * Tanggalnya MUTLAK, bukan "+N hari" — sama seperti membuka kembali
           * sesi tes. HRD menjanjikan tanggal kepada orangnya; "tambah 7 hari"
           * menuntut dia menghitung sendiri dari batas lama yang tidak sedang
           * dilihatnya.
           */}
          {kedaluwarsa && (
            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
              <p className="text-isi font-semibold text-tinta">
                Link lamanya cuma kedaluwarsa, bisa diperpanjang
              </p>
              <p className="mt-1 text-meta text-tinta-redup">
                Link yang dipegang kandidat tetap berlaku dengan tenggat baru, tanpa pesan baru.
              </p>
              <button onClick={perpanjang} disabled={sedang} className={`mt-2 ${kelasTombol('utama', 'sedang')}`}>
                Perpanjang link
              </button>
              <p className="mt-2 text-meta text-tinta-redup">
                Buat link baru hanya kalau soal ujiannya berubah.
              </p>
            </div>
          )}

          {/**
           * PILIHAN SALURAN (29 Agustus 2026).
           *
           * Sebelumnya panel ini selalu berakhir di WhatsApp. Sekarang
           * ditanyakan lebih dulu, dan yang ditukar tetap disebutkan — email
           * tercatat (gagal kirim masuk "Surat belum terkirim"), WhatsApp
           * tidak tercatat sama sekali karena yang menekan kirim orang.
           */}
          <fieldset className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
            <legend className="px-1 text-meta font-semibold text-zinc-700">Kirim lewat</legend>

            <label className="flex cursor-pointer items-start gap-2 text-isi">
              <input
                type="radio"
                name={`tautan-lewat-${it.id}`}
                checked={lewat === 'WA'}
                onChange={() => setLewat('WA')}
                className="mt-1 h-4 w-4 accent-brand-600"
              />
              <span>
                <strong>WhatsApp</strong> — naskahnya disiapkan, Anda yang menekan kirim.
                <span className="mt-0.5 block text-meta text-tinta-redup">
                  Tidak tercatat: aplikasi tidak pernah tahu pesannya sampai atau tidak.
                </span>
              </span>
            </label>

            <label
              className={`mt-2 flex items-start gap-2 text-isi ${
                it.applicantEmail ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
              }`}
            >
              <input
                type="radio"
                name={`tautan-lewat-${it.id}`}
                checked={lewat === 'EMAIL'}
                disabled={!it.applicantEmail}
                onChange={() => setLewat('EMAIL')}
                className="mt-1 h-4 w-4 accent-brand-600"
              />
              <span>
                <strong>Email</strong> — dikirim aplikasi sekarang juga ke {it.applicantEmail}.
                <span className="mt-0.5 block text-meta text-tinta-redup">
                  Tercatat: yang gagal masuk ke daftar “Surat belum terkirim” dan bisa dikirim
                  ulang dari sana.
                </span>
              </span>
            </label>
          </fieldset>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {/* Angka bebas, BUKAN daftar 3/7/14/30 lagi (29 Agustus 2026).
                Batas bawahnya 1 hari — HRD memang meminta tenggat sehari untuk
                ujian yang harus dikerjakan hari itu juga, dan daftar tetap
                memaksanya memilih tiga. Batas atas 90 tetap, sama dengan yang
                dijaga server. */}
            <label className="flex items-center gap-2 text-isi text-zinc-700">
              Berlaku
              <input
                type="number"
                min={1}
                max={90}
                value={hari}
                onChange={(e) => setHari(Number(e.target.value))}
                aria-label="Masa berlaku link, dalam hari"
                className={`${KELAS_ISIAN} w-20`}
              />
              hari
            </label>
            <button
              onClick={() => (minta ? minta(terbitkan) : terbitkan())}
              disabled={sedang}
              className={kelasTombol('utama', 'sedang')}
            >
              {sedang ? 'Membuat…' : 'Buat link'}
            </button>
            <button
              onClick={tutup}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Batal
            </button>
          </div>
        </>
      ) : (
        <>
          {/* Kabar pengirimannya menyebut apa yang BENAR-BENAR terjadi, dan
              ketiga keadaannya berbeda arti — terkirim, gagal, dan "memang
              tidak dikirim aplikasi". Menyatukan yang ketiga dengan yang
              pertama membuat HRD mengira tautannya sudah berangkat. */}
          {hasil.email ? (
            hasil.email.terkirim ? (
              <p className="rounded-xl border border-brand-300 bg-white p-3 text-isi text-brand-800">
                Link dibuat dan <strong>sudah dikirim lewat email</strong> ke{' '}
                {it.applicantEmail}. Berlaku sampai {hasil.berlakuSampai}.
              </p>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900">
                Link dibuat, tapi <strong>emailnya tidak terkirim</strong>:{' '}
                {hasil.email.alasan} Salin tautannya di bawah lalu kirim sendiri, atau kirim ulang
                dari{' '}
                <Link href="/hrd/surat" className={KELAS_TAUTAN}>
                  Surat belum terkirim
                </Link>
                .
              </p>
            )
          ) : (
            <p className="text-isi font-medium text-brand-800">
              Link sudah dibuat, berlaku sampai {hasil.berlakuSampai}. Belum ada yang
              dikirim. Langkah terakhir ada di WhatsApp Anda.
            </p>
          )}

          {/* Versi WhatsApp template "Tes teknis" (27 Oktober 2026): dipilih
              acak, boleh diganti — mengganti versi menimpa suntingan di kotak. */}
          {versi && versi.daftar.length > 1 && (
            <label className="mt-3 flex flex-wrap items-center gap-2 text-meta text-tinta-redup">
              Pesan (dipilih acak)
              <Pilihan
                value={versi.id ?? ''}
                onChange={(e) => versi.ganti(e.target.value)}
                className={`${KELAS_ISIAN} py-1`}
                aria-label="Pesan WhatsApp"
              >
                {/* UX7: "Pesan 1 / Pesan 2" — hanya tampilan; tidak dikirim ke server. */}
                {versi.daftar.map((v, i) => (
                  <option key={v.id} value={v.id}>
                    {sebutanPesan(v.sebutan, i)}
                  </option>
                ))}
              </Pilihan>
            </label>
          )}

          <label className={`mt-3 block ${KELAS_LABEL}`}>
            Naskah pesan (boleh disunting)
          </label>
          <textarea
            value={naskah}
            onChange={(e) => setNaskah(e.target.value)}
            rows={10}
            className={`${KELAS_ISIAN} mt-1 w-full`}
          />

          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={hasil.link}
              onFocus={(e) => e.currentTarget.select()}
              className={`${KELAS_ISIAN} w-full font-mono text-meta`}
            />
            <button
              onClick={() => salin(hasil.link)}
              className={kelasTombol('sekunder', 'sedang', 'shrink-0')}
            >
              Salin link
            </button>
          </div>
          <p className="mt-1 text-meta text-tinta-redup">
            Link ini <strong>tidak ditampilkan lagi</strong> setelah panel ditutup. Kalau hilang,
            buat link baru.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {nomor.ok ? (
              // Tautan sungguhan, bukan window.open: pemblokir jendela sembulan
              // menghentikan yang kedua tanpa pemberitahuan, dan yang tampak
              // rusak adalah tombolnya.
              <a
                href={tautanWa(nomor.e164, naskah)}
                target="_blank"
                rel="noreferrer noopener"
                className={kelasTombol('utama', 'sedang')}
              >
                Buka WhatsApp ke {nomor.tampil} ↗
              </a>
            ) : (
              // Petunjuknya menyebut jalur yang BENAR-BENAR ADA (27 Agu 2026).
              // Sebelumnya berbunyi "salin tautan lalu kirim lewat email", yang
              // sudah keliru sejak pengiriman lewat email masuk 22 Agustus:
              // menyuruh menyalin tangan berarti menyuruh mengerjakan sendiri
              // hal yang sudah bisa dikerjakan aplikasi — dan yang dikirim
              // tangan tidak tercatat di "Surat belum terkirim" kalau gagal.
              <p className="text-meta text-tinta-redup">
                Nomor ini tidak bisa dipakai untuk WhatsApp ({nomor.alasan}). Kirim lewat email
                dengan <strong>“Kirim link psikotes…”</strong> di bilah massal.
              </p>
            )}
            <button
              onClick={() => salin(naskah)}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Salin naskah
            </button>
            <button
              onClick={tutup}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Tutup
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Peringatan tetap pada setiap jendela pengiriman massal (29 Agustus 2026).
 *
 * **Ditulis terang-terangan, bukan dihilangkan diam-diam.** Yang membaca layar
 * ini baru saja memakai tombol WhatsApp per orang di tab yang sama, jadi
 * pertanyaan "kenapa di sini tidak ada pilihan WhatsApp" pasti muncul — dan
 * layar yang tidak menjawabnya membuat orang mengira fiturnya rusak, lalu
 * mencari-carinya.
 *
 * Sebabnya bukan kemalasan: aplikasi ini tidak pernah mengirim WhatsApp
 * sendiri. Tombol kirim terakhirnya ditekan manusia, jadi "massal" di sana cuma
 * berarti membuka puluhan jendela WhatsApp sekaligus — dan itu cara paling
 * mudah mengirim tautan ke orang yang salah.
 *
 * Satu komponen, dipakai semua jendela massal: kalimat yang ditulis ulang di
 * tiap jendela suatu hari ada satu yang berbeda, dan yang berbeda di sini
 * adalah keterangan tentang hal yang tidak tercatat di mana pun.
 */
function PeringatanMassalWa() {
  return (
    <p className="text-meta text-tinta-redup">
      <strong>Pengiriman massal hanya lewat email.</strong> Untuk WhatsApp, kirim dari baris
      masing-masing.
    </p>
  );
}

/**
 * Satu keterangan di jendela rincian: label kecil di atas, isi di bawahnya.
 *
 * Label tetap ditulis walau memakan tempat. Tanpa label, dua tanggal atau dua
 * nama yang berdampingan tidak bisa dibedakan artinya — pembaca harus menebak
 * mana "diterima" dan mana "ditinjau".
 *
 * Isinya **tidak dipotong** (`break-words`, bukan `truncate`), berbeda dari
 * bentuk lamanya yang menempel di bawah baris tabel. Di sana pemotongan memang
 * perlu supaya lebar kolom tidak berubah tiap baris; di dalam jendela tidak ada
 * yang bergeser, dan subjek email yang terpotong justru menghilangkan
 * satu-satunya tempat posisi yang dilamar bisa dibaca.
 */
function Baris({
  label,
  penuh = false,
  children,
}: {
  label: string;
  /** Melebar ke seluruh kisi — untuk isi panjang seperti subjek email. */
  penuh?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col ${penuh ? 'sm:col-span-2' : ''}`}>
      <dt className="text-meta font-medium text-tinta-redup">{label}</dt>
      <dd className="break-words text-zinc-700">{children}</dd>
    </div>
  );
}

/**
 * Lencana & chip tab Interview (9j butir 2). Warna sejak keputusan pemilik
 * 5 November 2026 mengikuti mockup papan 1: Perlu keputusan BIRU (satu-satunya
 * biru di aplikasi — supaya HRD langsung tahu bolanya di tangannya), Tidak hadir
 * BATA, Terjadwal HIJAU DAUN (keterangan "Formulir diisi" bergaris supaya beda),
 * Belum dijadwalkan kuning. Status selalu bertulisan.
 */
const LABEL_KEADAAN_INTERVIEW: Record<KeadaanInterview, { teks: string; nada: NadaLencana }> = {
  BELUM_DIJADWALKAN: { teks: 'Belum dijadwalkan', nada: 'amber' },
  TERJADWAL: { teks: 'Terjadwal', nada: 'daun' },
  SURAT_TERTAHAN: { teks: 'Surat tertahan · jatah habis', nada: 'amber' },
  PERLU_KEPUTUSAN: { teks: 'Perlu keputusan', nada: 'biru' },
  TIDAK_HADIR: { teks: 'Tidak hadir', nada: 'bata' },
};

/**
 * Tanda di kolom Status SELALU berhuruf awal besar (keputusan pemilik
 * 5 November 2026) — kalimatnya disusun di banyak tempat (label tahap, lencana
 * psikotes, "diam N hari", …), jadi dirapikan di sini, saat digambar.
 */
function besar(s: string): string {
  return s ? s.charAt(0).toLocaleUpperCase('id-ID') + s.slice(1) : s;
}

function PilStatus({ text, cls }: { text: string; cls: string }) {
  return <Pil text={besar(text)} cls={cls} />;
}

/** Satu lencana kolom Status sebelum dibagi baris. */
type LencanaSel = { kunci: string; teks: string; kelas: string; titik?: boolean; judul?: string; href?: string };

/** Isi kolom Status satu baris, sudah dibagi dua baris (13 November 2026). */
type SusunanSel = {
  /** Lencana TETAP baris 1 — lencana keadaan (+ formulir di Interview). */
  tetap1: LencanaSel[];
  /** Lencana TETAP baris 2 — keterangan Interview (undangan, penilai). */
  tetap2: LencanaSel[];
  /** Keterangan kecil baris 2, terpotong "…". */
  sub: { teks: string; judul?: string } | null;
  penanda: ReturnType<typeof susunPenanda>;
};

const nadaKelas = (n: NadaLencana) => KELAS_LENCANA[n];

/**
 * Kolom Status: lencana keadaan per tab (aturannya tidak berubah), lalu penanda
 * kecil URUT PRIORITAS — Diam (yang perlu ditagih) → Penilaian berubah → data
 * berbeda → Cek nama — dibagi `susunPenanda()`.
 */
function susunStatus(it: LamaranItem, beda: string[], kini: number, baruTerkirim = false, templateKurang: string | null = null): SusunanSel {
  const tetap1: LencanaSel[] = [];
  const tetap2: LencanaSel[] = [];
  let sub: SusunanSel['sub'] = null;
  const penanda: Penanda[] = [];

  if (it.tab === 'BELUM_SCREENING') {
    // Sebelum link tes ada, status lamaran memang jawabannya.
    const b = statusLabel[it.status];
    tetap1.push({ kunci: 'utama', teks: besar(b.text), kelas: b.cls });
  } else if (it.tab === 'INTERVIEW') {
    // Interview (9j, mockup papan 1): dua baris TEGAS — lencana keadaan (+
    // formulir) di baris 1, keterangan yang relevan untuk keadaan itu di baris 2.
    const k = it.keadaan as KeadaanInterview;
    const lbl = LABEL_KEADAAN_INTERVIEW[k] ?? null;
    const iv = it.interview;
    if (lbl) tetap1.push({ kunci: 'utama', teks: lbl.teks, kelas: nadaKelas(lbl.nada) });
    if (k === 'TERJADWAL' && it.screening) {
      const belum = it.screening.status === 'MENUNGGU';
      tetap1.push({
        kunci: 'formulir',
        teks: belum ? 'Formulir belum diisi' : 'Formulir diisi',
        kelas: nadaKelas(belum ? 'amber' : 'hijauGaris'),
      });
    }
    if (k === 'SURAT_TERTAHAN') sub = { teks: 'Kirim dari Surat belum terkirim' };
    if (k === 'TIDAK_HADIR' && iv?.tidakHadirOleh) sub = { teks: `Ditandai ${iv.tidakHadirOleh}` };
    if (k === 'TERJADWAL') {
      const und = sebutanUndangan(iv?.saluran ?? null);
      tetap2.push({ kunci: 'undangan', teks: und.teks, kelas: nadaKelas(und.nada) });
    }
    const p = it.penilaian;
    if (k === 'PERLU_KEPUTUSAN' && p) {
      // Penilai + "berubah" SATU keping — dua keping tidak muat bersama, dan
      // "Penilaian berubah" yang dulu hilang lebih dulu.
      tetap2.push({
        kunci: 'penilai',
        teks: `Penilai ${p.isi}/${p.total}${p.berubah > 0 ? ' · berubah' : ''}`,
        kelas: nadaKelas(p.berubah > 0 ? 'amber' : 'netral'),
        judul: `${p.isi} dari ${p.total} penilai mengisi${p.berubah > 0 ? ` · ${p.berubah} penilaian berubah — tandai sudah dilihat di Tinjau hasil` : ''}`,
      });
    } else if (p && p.berubah > 0) {
      penanda.push({
        kunci: 'berubah',
        teks: 'Penilaian berubah',
        kelas: nadaKelas('amber'),
        judul: `${p.berubah} penilaian berubah — tandai sudah dilihat di Tinjau hasil`,
      });
    }
    // T101 (18 November 2026): siapa yang mengubah ditulis di baris, bukan cuma tooltip.
    if (p && p.berubah > 0 && !sub && p.olehBerubah.length > 0) {
      sub = { teks: `${p.olehBerubah.join(', ')} mengubah penilaian.` };
    }
  } else if (it.tab === 'LOLOS_CV' || it.tab === 'PSIKOTES' || it.tab === 'TES_TEKNIS') {
    // Keadaan tautannya, dengan kata — bukan warna saja. Titik progres tes ada
    // di kolom khusus "Progres tes" (tabel pakem 9j).
    // T024: baru dikirimi, data tabel belum segar.
    const k =
      baruTerkirim && it.keadaan === 'BELUM_DIKIRIM'
        ? { teks: 'Terkirim', nada: 'netral' as const, sub: null, judul: undefined, penanda: undefined }
        : lencanaKeadaan(it);
    tetap1.push({
      kunci: 'utama',
      teks: besar(k.teks),
      kelas: nadaKelas(k.nada),
      titik: it.keadaan === 'SIAP_DITINJAU',
      judul: k.judul ? besar(k.judul) : undefined,
    });
    if (k.sub) sub = { teks: besar(k.sub), judul: k.judul ? besar(k.judul) : undefined };
    // Lolos CV TANPA kolom "Prescreening" (27 Nov 2026, keputusan pemilik): yang unik dari
    // kolom itu — cara kirim + tanggal & jam dikirim — pindah ke baris kedua Status.
    if (!sub && it.tab === 'LOLOS_CV' && it.khusus.baris1 !== 'Belum dikirim') {
      const cara = it.khusus.baris1.startsWith('Template') ? 'Template WA' : 'Form';
      const kapan = it.khusus.baris2 === 'belum dikirim' ? 'belum dikirim' : it.khusus.baris2 ? `dikirim ${it.khusus.baris2}` : null;
      sub = { teks: [cara, kapan].filter(Boolean).join(' · '), judul: it.khusus.sorot ?? undefined };
    }
    for (const x of k.penanda ?? []) penanda.push({ kunci: x.kunci, teks: x.teks, kelas: nadaKelas(x.nada), judul: x.judul });
    if (templateKurang) {
      tetap2.push({
        kunci: 'template',
        teks: 'Template prescreening belum ada',
        kelas: nadaKelas('amber'),
        judul: 'Tulis template prescreening WhatsApp lowongan ini di Template pesan',
        href: templateKurang,
      });
    }
  } else if (it.tab === 'CADANGAN') {
    // Tab tertutup: "di tahap mana, kapan, kenapa" ada di kolom khusus.
    tetap1.push({ kunci: 'utama', teks: 'Cadangan', kelas: nadaKelas('cokelat') });
  } else if (it.tab === 'TIDAK_LOLOS') {
    tetap1.push({ kunci: 'utama', teks: 'Tidak lolos', kelas: nadaKelas('merah') });
  } else if (it.tab === 'MENGUNDURKAN_DIRI') {
    tetap1.push({ kunci: 'utama', teks: 'Mengundurkan diri', kelas: nadaKelas('netral') });
  }

  // Sesudah tes (Offering, Bergabung): apa yang ditunggu.
  const st = keadaanSesudahTes(it);
  if (st) tetap1.push({ kunci: 'sesudah', teks: besar(st.text), kelas: st.cls });

  // ---- penanda kecil, urut prioritas ----
  // Diam hanya di baris yang menunggu kandidat; hari ke-0 tidak ditandai.
  if (it.diamSejak && hariSejak(it.diamSejak, kini) >= 1) {
    const n = hariSejak(it.diamSejak, kini);
    penanda.unshift({
      kunci: 'diam',
      teks: `Diam ${n} hari`,
      kelas: n >= BATAS_DIAM_HARI ? 'bg-amber-100 text-amber-800' : 'bg-zinc-100 text-tinta-redup',
      judul: `Belum ada tanggapan kandidat selama ${n} hari`,
    });
  }
  // Data diri kandidat yang berbeda dari lamarannya — temuan, bukan kesalahan.
  if (beda.length > 0) {
    penanda.push({
      kunci: 'beda',
      teks: besar(`${beda.join(' & ')} berbeda`),
      kelas: 'bg-amber-100 text-amber-800',
      judul: `Data diri yang diisi kandidat: ${beda.join(' & ')} berbeda dari lamarannya`,
    });
  }
  // "Nomor sama dengan …" (T05, 23 November 2026): peringatan saja, tidak memblokir.
  // Lencana TETAP baris 2, bukan penanda: teksnya memuat nama orang lain dan
  // sebagai penanda selalu terlipat ke "+N" — yang justru membuatnya tak terbaca.
  // Lencana tetap boleh mengalah ("…"), teks utuh + keterangan di tooltip.
  if (it.nomorSama) {
    tetap2.push({ kunci: 'nomorsama', teks: it.nomorSama.teks, kelas: 'bg-amber-100 text-amber-800', judul: it.nomorSama.judul });
  }
  // "Cek nama" (26 Oktober 2026): peringatan saja, padam setelah Edit disimpan.
  if (perluCekNama({ nama: it.applicantName, email: it.applicantEmail, namaDicek: it.namaDicek })) {
    penanda.push({
      kunci: 'ceknama',
      teks: 'Cek nama',
      kelas: 'bg-amber-100 text-amber-800',
      judul: `Nama tampak seperti nama akun: ${alasanCekNama(it.applicantName, it.applicantEmail).join(', ')}. Betulkan lewat Detail kandidat → Edit.`,
    });
  }

  const lebarTetap = (d: LencanaSel[]) =>
    d.length === 0 ? 0 : d.reduce((w, x) => w + lebarLencana(x.teks) + (x.titik ? 11 : 0), 0) + JARAK * (d.length - 1);
  return {
    tetap1,
    tetap2,
    sub,
    penanda: susunPenanda({ baris1: lebarTetap(tetap1), baris2: lebarTetap(tetap2), sub: Boolean(sub), penanda, tambahLebar: tambahLebarStatus(it.tab) }),
  };
}

/**
 * Lencana tetap BOLEH mengalah ("…", kalimat utuh di tooltip) — "+N" dan
 * penanda yang sudah dihitung muat tidak pernah. Begitulah "+N" selalu
 * terlihat walau perkiraan lebarnya meleset sedikit.
 */
function LencanaMengalah({ l }: { l: LencanaSel }) {
  return (
    <Lencana kelas={l.kelas} titik={l.titik} title={l.judul ?? l.teks} className="min-w-0 max-w-full">
      <span className="min-w-0 truncate">{l.teks}</span>
    </Lencana>
  );
}

function SelStatus({ s }: { s: SusunanSel }) {
  const { baris1, baris2, lebih } = s.penanda;
  const adaBaris2 = s.tetap2.length > 0 || Boolean(s.sub) || baris2.length > 0 || lebih.length > 0;
  return (
    <div
      // Sel utuh saat disorot (tabel pakem 9j) — tetap ada.
      onMouseEnter={(e) => {
        e.currentTarget.title = e.currentTarget.innerText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
          .join(' · ');
      }}
      className="flex max-h-[50px] flex-col gap-1.5 overflow-hidden"
    >
      {(s.tetap1.length > 0 || baris1.length > 0) && (
        <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
          {s.tetap1.map((l) => (
            <LencanaMengalah key={l.kunci} l={l} />
          ))}
          {baris1.map((p) => (
            <Lencana key={p.kunci} kelas={p.kelas} title={p.judul} className="shrink-0">
              {p.teks}
            </Lencana>
          ))}
        </div>
      )}
      {adaBaris2 && (
        <div className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
          {s.tetap2.map((l) =>
            l.href ? (
              <Link key={l.kunci} href={l.href} className="flex min-w-0 max-w-full">
                <LencanaMengalah l={l} />
              </Link>
            ) : (
              <LencanaMengalah key={l.kunci} l={l} />
            ),
          )}
          {s.sub && (
            <span className="min-w-0 flex-1 truncate text-meta text-tinta-redup" title={s.sub.judul ?? s.sub.teks}>
              {s.sub.teks}
            </span>
          )}
          {baris2.map((p) => (
            <Lencana key={p.kunci} kelas={p.kelas} title={p.judul} className="shrink-0">
              {p.teks}
            </Lencana>
          ))}
          {lebih.length > 0 && (
            <Lencana nada="amber" className="shrink-0" title={lebih.map((p) => p.judul ?? p.teks).join('\n')}>
              +{lebih.length}
            </Lencana>
          )}
        </div>
      )}
    </div>
  );
}

/** "12 Nov" — tanggal pendek WIB. */
function tanggalPendekWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
}

/** Satu baris ringkas lamaran lain — tooltip kapsul. */
function sebutLamaranLain(l: LamaranLain): string {
  const tgl = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date(l.receivedAt));
  return `${tgl} · ${l.posisi ?? 'posisi —'} · ${l.ganda ? 'lamaran ganda' : tabLamaranLabel[l.tab].text}`;
}

/**
 * Kapsul orang yang sama (R-01, 27 November 2026) — hanya penanda untuk HRD:
 *  - kuning "Lamaran ganda": lamaran lain di posisi sama masih berjalan. Sejak
 *    28 November 2026 (keputusan pemilik) ada di KEDUA lamaran (`pasanganGanda()`), dan
 *    ditekan MELOMPAT ke lamaran pasangannya — dari yang lebih maju ke yang tertinggal,
 *    dan sebaliknya. Pasangannya lebih dari satu → Detail kandidat (Riwayat lamaran).
 *  - cokelat muda "Pernah melamar … lalu": lamaran sebelumnya di posisi apa pun →
 *    Detail kandidat.
 */
function KapsulOrang({ it, buka, lompat }: { it: LamaranItem; buka: () => void; lompat: (id: string) => void }) {
  const { pasangan, lebihMaju } = it.ganda;
  const ganda = pasangan.length > 0;
  if (!ganda && !it.pernahMelamar) return null;
  const kelas = 'inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-px text-[11.5px] font-semibold transition';
  const daftar = pasangan.map((l) => `• ${sebutLamaranLain(l)}`).join('\n');
  const arah = lebihMaju
    ? `Lamaran ini yang lebih maju. Lamaran lain orang ini di posisi yang sama:\n${daftar}\nLamaran itu yang ditandai ganda (menu ⋯ di barisnya).`
    : `Lamaran lain orang ini di posisi yang sama lebih maju${pasangan.length > 1 ? ' (setara)' : ''}:\n${daftar}\nTandai lamaran INI lewat menu ⋯ → Tandai sebagai ganda.`;
  return (
    <>
      {ganda && (
        <button
          type="button"
          onClick={() => (pasangan.length === 1 ? lompat(pasangan[0].id) : buka())}
          className={`${kelas} bg-amber-100 text-amber-800 hover:bg-amber-200`}
          title={`${arah}${it.pernahMelamar ? `\n${it.pernahMelamar.bunyi}.` : ''}\nKlik untuk ${pasangan.length === 1 ? 'membuka lamaran itu' : 'melihat daftarnya di Detail kandidat'}.`}
        >
          Lamaran ganda
        </button>
      )}
      {/* Kolom Pelamar pakem cuma 214px dan barisnya tidak boleh turun: kalau dua-duanya
          berlaku, yang tampil hanya "Lamaran ganda"; "Pernah melamar" ditulis di
          tooltipnya, riwayat lengkapnya di Detail kandidat (R-02). */}
      {it.pernahMelamar && !ganda && (
        <button
          type="button"
          onClick={buka}
          className={`${kelas} bg-soil-100 text-soil-600 hover:bg-soil-100/70`}
          title={`${it.pernahMelamar.bunyi}. Riwayatnya di Detail kandidat.`}
        >
          {it.pernahMelamar.bunyi}
        </button>
      )}
    </>
  );
}

/** Keterangan undangan di baris tab Interview (jawaban benturan 2), dari `undangan_saluran`. */
function sebutanUndangan(saluran: string | null): { teks: string; nada: 'netral' | 'amber' } {
  // Satu sumber kata: `teksSaluran()` (jadwal-massal.ts, dikunci cek:jadwal).
  const t = teksSaluran(saluran);
  return t ? { teks: t, nada: 'netral' } : { teks: 'Undangan belum dikirim', nada: 'amber' };
}

/** "10.32" menurut WIB — penanda "✓ dibuka" di kolom CV. */
/**
 * Tulisan chip saringan per tab (20 Oktober 2026, mockup Lolos CV & Psikotes).
 * Keadaannya satu himpunan (`KEADAAN_BERCHIP`); yang berbeda cuma katanya.
 */
const LABEL_CHIP: Record<'LOLOS_CV' | 'PSIKOTES', Record<(typeof KEADAAN_BERCHIP)[number], string>> = {
  // Kata yang SAMA dengan lencana Status (13 November 2026) — chip & lencana
  // yang berbeda bunyi membuat orang mengira keduanya menyaring hal berbeda.
  LOLOS_CV: {
    BELUM_DIKIRIM: 'Perlu dikirim',
    MENUNGGU_WA: 'Cek balasan WA',
    MENUNGGU_KANDIDAT: 'Menunggu jawaban',
    SIAP_DITINJAU: 'Perlu ditinjau',
    KEDALUWARSA: 'Kedaluwarsa',
    // Tidak pernah terjadi di Lolos CV — hanya untuk melengkapi himpunannya.
    LINK_BARU_BELUM_DIKIRIM: 'Kirim link baru',
    SURAT_TERTAHAN: 'Surat tertahan',
  },
  PSIKOTES: {
    BELUM_DIKIRIM: 'Belum dikirim link',
    MENUNGGU_WA: 'Menunggu jawaban WA',
    MENUNGGU_KANDIDAT: 'Menunggu / mengerjakan',
    SIAP_DITINJAU: 'Perlu ditinjau',
    KEDALUWARSA: 'Kedaluwarsa',
    LINK_BARU_BELUM_DIKIRIM: 'Link baru belum dikirim',
    SURAT_TERTAHAN: 'Surat tertahan · jatah habis',
  },
};

/**
 * Chip mana yang digambar (20 Oktober 2026, siang). Di Lolos CV, mode WhatsApp
 * bawaannya — "Belum dikirim" dan "Menunggu jawaban WA" selalu ada; chip mode
 * aplikasi hanya muncul kalau ada isinya (atau sedang dipilih), supaya tab
 * yang seluruh lowongannya lewat WhatsApp tidak dipenuhi chip berangka nol.
 * Psikotes tidak punya keadaan WhatsApp.
 */
function chipTampil(
  tab: string,
  k: (typeof KEADAAN_BERCHIP)[number],
  jumlah: number,
  dipilih: string | null,
): boolean {
  // "Link baru belum dikirim" (H7c) hanya muncul kalau ada isinya — keadaan
  // langka, dan chip berangka nol yang merah cuma derau.
  if (k === 'LINK_BARU_BELUM_DIKIRIM') return tab === 'PSIKOTES' && (jumlah > 0 || dipilih === k);
  if (k === 'SURAT_TERTAHAN') return jumlah > 0 || dipilih === k;
  if (tab === 'PSIKOTES') return k !== 'MENUNGGU_WA';
  if (k === 'BELUM_DIKIRIM' || k === 'MENUNGGU_WA') return true;
  return jumlah > 0 || dipilih === k;
}

/**
 * Lencana keadaan baris di tab Lolos CV, Psikotes, dan Tes teknis.
 *
 * Tahapnya dari `lencana-tes.ts` (9h butir 6, 30 Oktober 2026; murni, `cek:tahap`):
 * Psikotes Belum dikirim · Terkirim · Dibuka · Mengerjakan · Selesai · Kedaluwarsa,
 * tautan `/s/` Belum dikirim · Terkirim · Dijawab · Kedaluwarsa — beserta kanalnya
 * (Email / WhatsApp) kalau tercatat. Keadaannya sendiri dihitung server
 * (`keadaanBaris()`); yang di sini cuma kalimatnya. Status selalu ditulis dengan kata.
 */
/*
 * Lencana kolom Status = APA YANG HARUS DIKERJAKAN HRD (13 November 2026,
 * permintaan user): Perlu dikirim · Menunggu jawaban · Cek balasan WA · Perlu
 * ditinjau · Kedaluwarsa · … — CARA kirimnya (Form · Email / Form · WA /
 * Template WA) ada di kolom khusus sebelahnya (`isiKolomKhusus()`). Kalimat
 * lengkapnya di `judul` (tooltip). Kata pendek (±18 huruf) supaya satu penanda
 * masih muat di sebelahnya. `penanda` = keterangan tambahan yang ikut dibagi
 * `susunPenanda()` (SoW ditolak, nilai pilihan ganda).
 */
function lencanaKeadaan(it: LamaranItem): {
  teks: string;
  nada: 'hijau' | 'netral' | 'amber' | 'merah';
  sub: string | null;
  judul?: string;
  penanda?: { kunci: string; teks: string; nada: 'netral' | 'amber'; judul?: string }[];
} {
  const tgl = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso))
      : '';
  // Link sudah DISIAPKAN di antrean WhatsApp tapi belum dibuka HRD, dan tidak ada
  // email yang terkirim: link-nya belum sampai ke siapa pun.
  const antreanTertunda = it.waDisiapkan && it.waDibukaPada === null && !it.emailTerkirim;
  // T003: yang satu-satunya email linknya GAGAL bukan "menunggu kandidat" — kandidat tidak pernah menerimanya.
  const emailGagalSaja = it.emailGagal && it.waDibukaPada === null && !antreanTertunda;
  const lencanaEmailGagal = {
    teks: 'Email gagal terkirim',
    nada: 'merah' as const,
    sub: null,
    judul: 'Email link gagal terkirim. Kirim ulang dari Surat belum terkirim.',
  };

  // Mendahului semuanya: surat belum berangkat.
  if (it.keadaan === 'SURAT_TERTAHAN') {
    return {
      teks: LABEL_LENCANA.SURAT_TERTAHAN,
      nada: 'amber',
      sub: null,
      judul: 'Surat tertahan karena jatah kirim habis — kirim dari Surat belum terkirim',
    };
  }

  /** Tautan /s/ (prescreening mode aplikasi, tes teknis): satu pola. */
  const tautan = (
    t: { status: string; expiresAt: string } | null,
    tambahan: () => ReturnType<typeof lencanaKeadaan> | null,
  ): ReturnType<typeof lencanaKeadaan> => {
    const l = lencanaTautan({ keadaan: it.keadaan, dijawab: t !== null && t.status !== 'MENUNGGU' });
    if (l === 'DIJAWAB') return tambahan() ?? { teks: LABEL_LENCANA.DIJAWAB, nada: 'hijau', sub: null };
    if (l === 'KEDALUWARSA') {
      return {
        teks: LABEL_LENCANA.KEDALUWARSA,
        nada: 'merah',
        sub: t ? `habis ${tgl(t.expiresAt)}` : null,
        judul: `Link kedaluwarsa${t ? ` · habis ${tgl(t.expiresAt)}` : ''} · belum dijawab — buka lagi atau kirim ulang`,
      };
    }
    if (l === 'BELUM_DIKIRIM') return { teks: LABEL_LENCANA.BELUM_DIKIRIM, nada: 'netral', sub: null };
    if (antreanTertunda) {
      return { teks: 'Buka antrean WA', nada: 'amber', sub: null, judul: 'Link sudah disiapkan di antrean WhatsApp tapi belum dibuka — lanjutkan antreannya' };
    }
    if (emailGagalSaja) return lencanaEmailGagal;
    // Akses halaman tidak dihitung (jawaban 9) — "belum dibuka" dan "masih
    // mengisi" tidak bisa dibedakan, jadi satu kata; "Diam N hari" menandai
    // yang perlu ditagih.
    return { teks: 'Menunggu jawaban', nada: 'amber', sub: null, judul: 'Link terkirim, kandidat belum menjawab' };
  };

  if (it.tab === 'LOLOS_CV') {
    const p = it.prescreening;
    // Prescreening TEMPLATE WhatsApp — jawabannya di WhatsApp HRD sendiri.
    if (it.keadaan === 'MENUNGGU_WA') {
      return {
        teks: 'Cek balasan WA',
        nada: 'netral',
        sub: null,
        judul: 'Template prescreening dikirim lewat WhatsApp — balasannya ada di WhatsApp, tidak tercatat di aplikasi. Baca, lalu Pindahkan atau Tidak lolos.',
      };
    }
    return tautan(p, () => {
      const penanda: NonNullable<ReturnType<typeof lencanaKeadaan>['penanda']> = [];
      if (p?.status === 'TIDAK_BERSEDIA') {
        penanda.push({ kunci: 'sow', teks: 'SoW ditolak', nada: 'amber', judul: 'Kandidat tidak menyetujui SoW — keputusan tetap di HRD' });
      }
      if (it.pilihanGanda) {
        penanda.push({
          kunci: 'pg',
          teks: `PG ${it.pilihanGanda.benar}/${it.pilihanGanda.dari}`,
          nada: 'netral',
          judul: `Pilihan ganda benar ${it.pilihanGanda.benar} dari ${it.pilihanGanda.dari}`,
        });
      }
      return {
        teks: LABEL_LENCANA.DIJAWAB,
        nada: 'hijau',
        sub: null,
        judul: ['Prescreening sudah dijawab — tinjau jawabannya', it.adaSow && p?.status !== 'TIDAK_BERSEDIA' ? 'SoW disetujui' : null]
          .filter(Boolean)
          .join(' · '),
        penanda,
      };
    });
  }

  if (it.tab === 'TES_TEKNIS') return tautan(it.ujian, () => null);

  // PSIKOTES
  const l = it.lencana ?? lencanaPsikotes({ keadaan: it.keadaan, dataDiriDiisi: it.dataDiriDiisi, tesDimulai: it.tesDimulai });
  switch (l) {
    case 'SURAT_TERTAHAN':
      return { teks: LABEL_LENCANA.SURAT_TERTAHAN, nada: 'amber', sub: null, judul: 'Surat tertahan karena jatah kirim habis — kirim dari Surat belum terkirim' };
    case 'BELUM_DIKIRIM':
      return {
        teks: LABEL_LENCANA.BELUM_DIKIRIM,
        nada: 'netral',
        // Putaran 6: yang lolos prescreening lewat WhatsApp tidak punya tautan
        // aplikasi — dulu terbaca "lowongan tanpa prescreening".
        sub: it.prescreening || it.prescreeningLewatWa ? 'Lolos prescreening' : 'Tanpa prescreening',
        judul:
          it.prescreening || it.prescreeningLewatWa
            ? 'Link psikotes perlu dikirim · lolos prescreening'
            : 'Link psikotes perlu dikirim · langsung dari Lolos CV (lowongan tanpa prescreening)',
      };
    case 'KEDALUWARSA':
      return {
        teks: LABEL_LENCANA.KEDALUWARSA,
        nada: 'merah',
        sub: it.tesSelesai > 0 ? 'Berhenti di tengah' : 'Belum mulai',
        judul: `Link kedaluwarsa · ${it.tesSelesai} dari ${it.tesTotal} tes selesai — buka kembali sesi, atau Tidak lolos`,
      };
    case 'SELESAI':
      return { teks: LABEL_LENCANA.SELESAI, nada: 'hijau', sub: null, judul: 'Semua tes selesai — tinjau hasilnya' };
    // H7c: menggantikan aturan sementara HRD nomor 8.
    case 'LINK_BARU_BELUM_DIKIRIM':
      return {
        teks: LABEL_LENCANA.LINK_BARU_BELUM_DIKIRIM,
        nada: 'merah',
        sub: null,
        judul: 'Link lama sudah mati — kirim link baru lewat email atau WhatsApp',
      };
    case 'MENGERJAKAN':
      return {
        teks: LABEL_LENCANA.MENGERJAKAN,
        nada: 'netral',
        sub: null,
        judul: `Mengerjakan psikotes · ${it.tesSelesai} dari ${it.tesTotal} selesai · tidak bisa ditolak sampai selesai`,
      };
    case 'PSIKOTES_SELESAI':
      return {
        teks: LABEL_LENCANA.PSIKOTES_SELESAI,
        nada: 'netral',
        sub: null,
        judul: 'Psikotes selesai, tes teknis belum dijawab — belum bisa diputuskan',
      };
    case 'DIBUKA':
      return { teks: LABEL_LENCANA.DIBUKA, nada: 'netral', sub: null, judul: 'Data diri sudah diisi, belum mulai tes' };
    case 'TERKIRIM':
      if (antreanTertunda) {
        return { teks: 'Buka antrean WA', nada: 'amber', sub: null, judul: 'Link sudah disiapkan di antrean WhatsApp tapi belum dibuka — lanjutkan antreannya' };
      }
      if (emailGagalSaja) return lencanaEmailGagal;
      return {
        teks: LABEL_LENCANA.TERKIRIM,
        nada: 'amber',
        sub: null,
        judul: `Link terkirim${it.linkDikirimPada ? ` ${tgl(it.linkDikirimPada)}` : ''}, kandidat belum mengisi data diri`,
      };
  }
}


function jamWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(iso))
    .replace(':', '.');
}

/** "10.32" kalau hari ini, "14 Sep 10.32" kalau lebih lama — menurut WIB. */
function waktuDibuka(iso: string, kini: number): string {
  const hari = (d: Date) =>
    new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'short' }).format(d);
  const d = new Date(iso);
  // Jam server (BUG-030) — "hari ini" tidak boleh berbeda antara server & hydration.
  if (hari(d) === hari(new Date(kini))) return jamWib(iso);
  const tanggal = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
  }).format(d);
  return `${tanggal} ${jamWib(iso)}`;
}

/**
 * Satu lampiran: nama berkas yang bisa diklik, plus tombol unduh terpisah.
 *
 * PDF dibuka di tab baru; sisanya langsung turun sebagai unduhan. Tab baru,
 * bukan jendela mengambang di halaman ini — berkas kiriman orang luar tidak
 * pernah digambar di dalam halaman aplikasi.
 */
/** Saringan berbentuk dropdown di baris atas tabel (12 November 2026). Gaya sama dengan saringan Posisi. */
function SaringPilihan<T extends string>({
  id,
  label,
  nilai,
  semua,
  opsi,
  onUbah,
}: {
  id: string;
  label: string;
  nilai: T | null;
  semua: string;
  opsi: { nilai: T; teks: string }[];
  onUbah: (nilai: T | null) => void;
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-1.5 text-meta text-zinc-600">
      {label}
      <Pilihan
        id={id}
        value={nilai ?? ''}
        onChange={(e) => onUbah((e.target.value || null) as T | null)}
        className={`${KELAS_ISIAN} max-w-[18rem] py-1.5 ${nilai ? 'border-brand-600 bg-brand-100 font-medium text-brand-800' : ''}`}
      >
        <option value="">{semua}</option>
        {opsi.map((o) => (
          <option key={o.nilai} value={o.nilai}>
            {o.teks}
          </option>
        ))}
      </Pilihan>
    </label>
  );
}

function Lampiran({
  lamaranId,
  berkas,
}: {
  lamaranId: string;
  berkas: LamaranItem['attachments'][number];
}) {
  // Hanya lampiran email yang bisa diambil aplikasi. Berkas di sumber lain butuh
  // login ke sana, jadi tidak ditawarkan.
  if (!berkas.dariEmail) {
    return (
      <span
        title={`${berkas.filename} — buka di sumbernya`}
        className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border border-dashed border-zinc-300 px-2 py-1 text-meta text-tinta-redup"
      >
        <span className="truncate">{berkas.filename}</span>
      </span>
    );
  }

  const alamat = `/api/hrd/lamaran/${lamaranId}/lampiran/${berkas.id}`;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1">
      <a
        href={berkas.bisaDilihat ? `${alamat}?tampil=1` : alamat}
        target={berkas.bisaDilihat ? '_blank' : undefined}
        rel={berkas.bisaDilihat ? 'noreferrer noopener' : undefined}
        /* Nama UTUH beserta ukurannya ada di tooltip. Nama yang dipotong tidak
           berguna kalau tidak ada cara membaca sisanya — dan satu pelamar bisa
           mengirim beberapa berkas yang dua puluh huruf pertamanya sama. */
        title={`${berkas.filename} · ${ukuran(berkas.sizeBytes)} — ${
          berkas.bisaDilihat ? 'buka di tab baru' : 'unduh'
        }`}
        className="inline-flex min-w-0 items-center text-isi text-brand-600 transition hover:text-brand-750"
      >
        <span className="truncate">{berkas.filename}</span>
      </a>
      {berkas.bisaDilihat && (
        <a
          href={alamat}
          title="Unduh berkas"
          aria-label={`Unduh ${berkas.filename}`}
          className="flex shrink-0 items-center rounded px-0.5 text-zinc-400 transition hover:text-brand-750"
        >
          <IconUnduh className="h-3.5 w-3.5" />
        </a>
      )}
    </span>
  );
}

/**
 * Menebak posisi dari subjek email — sebagai USULAN, bukan sebagai data.
 *
 * Hasilnya selalu muncul di kotak yang bisa diubah dan harus dilihat HRD sebelum
 * link dibuat. Sengaja tidak pernah disimpan diam-diam: subjek email formatnya
 * bebas, dan tebakan yang meleset akan mengotori riwayat posisi — padahal
 * riwayat itulah yang nanti menentukan test mana yang dikirim ke pelamar
 * berikutnya. Salah di situ berarti orang mengerjakan test yang tidak semestinya.
 *
 * Karena itu tebakannya sengaja dibuat sederhana. Yang tidak cocok dengan pola
 * umum dikembalikan kosong, bukan dipaksakan.
 */
function usulanPosisi(subject: string | null): string {
  let teks = (subject ?? '').trim();
  if (!teks) return '';

  /**
   * Buang pembuka yang lazim: "Lamaran Pekerjaan - Data Analyst", "CV - ...".
   *
   * `(?![a-z0-9])` menggantikan `\b` supaya **garis bawah** ikut terpotong:
   * `_` adalah huruf-kata bagi regex, jadi `\b` TIDAK ada di antara "Lamaran"
   * dan "_" — dan akibatnya "Lamaran_Data Analyst" dulu diusulkan apa adanya,
   * lengkap dengan kata "Lamaran" di depannya. Penjagaannya tetap sama: yang
   * diikuti huruf atau angka ("Lamaranku") tidak dipotong.
   */
  teks = teks.replace(
    /^(lamaran(\s+(pekerjaan|kerja))?|melamar(\s+(posisi|sebagai))?|application(\s+for)?|job\s+application|berkas\s+lamaran|cv)(?![a-z0-9])[\s:_–—-]*/i,
    '',
  );

  /**
   * Pola paling umum: "Posisi - Nama Pelamar". Ambil bagian sebelum pemisah.
   *
   * Yang BERSPASI dicoba lebih dulu, sama seperti `bacaSubjekLamaran()`: pada
   * "Data_Analyst - Ainur" pemisah sesungguhnya dikenali dari spasi di kedua
   * sisinya, jadi garis bawah di dalam posisinya tidak ikut memotong. Baru
   * kalau tidak ada pemisah berspasi sama sekali, garis bawah rapat dipakai —
   * itu bentuk "Lamaran_Posisi_Nama" yang sisanya tinggal "Posisi_Nama".
   */
  const berspasi = teks.split(/\s+[-–—|_]\s+/);
  const potong = berspasi.length > 1 ? berspasi[0] : (teks.split('_')[0] ?? '');
  const bersih = potong.replace(/\s+/g, ' ').trim();

  // Hanya panjangnya yang diperiksa. Sisa satu kata TIDAK dibuang, karena
  // "Programmer" dan "Akuntan" adalah posisi yang sah — sementara "Ainur" jelas
  // bukan, dan tidak ada cara memisahkan keduanya tanpa menebak. Itu bagian yang
  // sengaja diserahkan ke HRD lewat kotak yang bisa diubah.
  if (bersih.length < 3 || bersih.length > 120) return '';
  return bersih;
}

/**
 * Menyeragamkan teks sebelum dibandingkan.
 *
 * Beda huruf besar-kecil dan spasi ganda bukan perbedaan yang perlu diributkan —
 * "Bunga  Lestari" dan "bunga lestari" adalah orang yang sama.
 */
function samakan(teks: string) {
  return teks.trim().toLowerCase().replace(/\s+/g, ' ');
}

function ukuran(bytes: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Tanggal & jam yang dibaca HRD. Zona waktunya disebut — server berjam UTC. */
function waktuTampil(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

/** "12/11/2026 pukul 10.05" — WIB, dd/mm/yyyy (T007). */
function tanggalJamWib(iso: string): string {
  const d = new Date(iso);
  const tgl = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
  const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(d);
  return `${tgl} pukul ${jam.replace(':', '.')}`;
}
