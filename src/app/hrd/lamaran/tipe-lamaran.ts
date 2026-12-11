// Pecahan dari LamaranList.tsx (30 November 2026) — isi dipindah apa adanya.
import { type LamaranLain } from '@/lib/lamaran-ganda';
import { type BolehKeputusan, type PilihanPindahPsikotes, type PilihanTidakLolos } from '@/lib/tidak-lolos';
import { type KeadaanBaris, type PaketTahap, type TabLamaran } from '@/lib/tahap';
import { type LencanaPsikotes } from '@/lib/lencana-tes';
import { type StatusLowongan } from '@/lib/lowongan';
import { type SumberLamaran } from '@/lib/sumber-lamaran';
import { type IsiKolomKhusus } from '@/lib/kerangka-tabel';
import type { NomorSama } from '@/lib/nomor-sama';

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
  /** Diloloskan tanpa WhatsApp prescreening pernah dibuka lewat aplikasi (review HRD 9 Desember 2026). */
  prescreeningWaTanpaBuka: boolean;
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
  alasanTidakLolos: string | null;
  /** Golongan untuk chip & Rincian — `golonganAlasan()`, sama dengan saringan server. */
  golonganAlasan: string;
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
  /**
   * Hari kerja (dibulatkan ke bawah) sejak `diamSejak` — jam kerja & hari libur
   * Pengaturan (3 Desember 2026; dulu hari kalender). Dihitung server.
   */
  diamHariKerja: number | null;
  /** Pengaturan → Batas "diam" (Progress rekrutmen): lencana amber mulai angka ini. */
  batasDiamHariKerja: number;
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
    /** "YYYY-MM-DD" — nilai lama untuk jendela Catat masuk kerja. */
    onboardingPlannedOn: string | null;
    onboardingJoinedOn: string | null;
    onboardingNote: string | null;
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
  /** Kapsul merah "Daftar hitam · cocok …" (putaran 4) — null kalau tidak cocok entri aktif. */
  daftarHitam: string | null;
  /** Sebab peringatan untuk kotak kuning Lolos CV: "Daftar hitam (cocok nomor HP), Lamaran ganda". */
  sebabDicek: string | null;
  /** Masuk chip "Perlu dicek" (Inbox & Interview) — tombol "Sudah dicek". */
  perluDicek: boolean;
  dicekPada: string | null;
  /** Nama HRD yang menandai "Sudah dicek" — tampil di Detail kandidat saja (K6). */
  dicekOleh: string | null;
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
   * Tab Interview: link formulir (undangan interview) masih di antrean WhatsApp,
   * belum dibuka (review lanjutan 2 Desember 2026, #1). `false` di tab lain.
   */
  formulirDiAntreanWa: boolean;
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
export type TautanBaris = {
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
export type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' | 'JATAH' };

/** Posisi objek "Perlu dicek & daftar hitam" di tuple `useLamaranList()` (putaran 4). */
export const DICEK = 201;
/** Posisi 202 — penegasan tingkat 1 di tempat (putaran 6). */
export const PENEGASAN = 202;
/** Posisi 203 — jendela "Catat masuk kerja" (review HRD 9 Desember 2026). */
export const MASUK_KERJA = 203;
