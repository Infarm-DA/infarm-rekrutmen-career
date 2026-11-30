// Pecahan dari LamaranList.tsx (30 November 2026) — isi dipindah apa adanya.
import { KELAS_LENCANA } from '@/lib/lencana';
import { type KeadaanScreening } from '@/lib/screening';
import { TAB_TERTUTUP, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { type SumberLamaran } from '@/lib/sumber-lamaran';
import type { LamaranItem } from './tipe-lamaran';

export const statusLabel: Record<LamaranItem['status'], { text: string; cls: string }> = {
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
export const BATAS_DIAM_HARI = 7;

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
export function keadaanSesudahTes(it: LamaranItem): { text: string; cls: string } | null {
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
export function hariSejak(iso: string, kini: number): number {
  return Math.floor((kini - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
}

export const keadaanLabel: Record<KeadaanScreening, { text: string; cls: string }> = {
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
export const TABS = (Object.keys(tabLamaranLabel) as TabLamaran[]).sort(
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
export const TERTUTUP: ReadonlySet<TabLamaran> = new Set(TAB_TERTUTUP);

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
export type Tindakan =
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
export type ButirTindakan = {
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
export function prescreeningLewatWa(it: LamaranItem): boolean {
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
export function namaTujuan(t: TabLamaran): string {
  if (t === 'PSIKOTES') return 'Psikotes';
  if (t === 'TES_TEKNIS') return 'Tes teknis';
  return tabLamaranLabel[t].text;
}

/** Gabungan tujuan beberapa kandidat: "Psikotes", atau "Psikotes / Interview" kalau berbeda-beda. */
export function gabungTujuan(tujuan: readonly string[], cadangan: string): string {
  const unik = [...new Set(tujuan)];
  return unik.length === 0 ? cadangan : unik.join(' / ');
}

export function tujuanLanjut(it: LamaranItem): string {
  return it.tabSesudahLanjut ? namaTujuan(it.tabSesudahLanjut) : 'Psikotes';
}

export function tujuanLolosTes(it: LamaranItem): string {
  return it.tabSesudahLolosTes ? namaTujuan(it.tabSesudahLolosTes) : 'Interview';
}

/**
 * Kata kerja tombol keluar dari Lolos CV (keputusan pemilik 27 November 2026):
 * "Loloskan ke Psikotes" — "Pindahkan" terbaca seolah link psikotesnya ikut
 * terkirim. Tujuan lain (Interview, Tes teknis, campuran) tetap "Pindahkan ke".
 */
export function kataPindah(tujuan: string): string {
  return tujuan === 'Psikotes' ? 'Loloskan ke' : 'Pindahkan ke';
}

/**
 * Jendela "Kirim link baru" (sesudah Ganti link / Buat link baru): template Tes teknis
 * kalau kandidatnya tinggal tes teknis (P5 sisa, keputusan pemilik 27 November 2026),
 * selain itu undangan psikotes seperti dulu. Satu tempat untuk setiap pintu link baru,
 * supaya HRD tetap satu klik dan bunyinya sama dengan "Kirim ulang undangan".
 */
export function kirimLinkBaru(it: LamaranItem): { jenis: 'PSIKOTES' | 'UJIAN'; ids: string[]; ulang: { nama: string } } {
  return { jenis: it.linkBaruTesTeknis ? 'UJIAN' : 'PSIKOTES', ids: [it.id], ulang: { nama: it.applicantName ?? it.applicantEmail } };
}

export function labelPindah(it: LamaranItem): string {
  const tujuan = tujuanLanjut(it);
  return `${kataPindah(tujuan)} ${tujuan}`;
}

export const TINDAKAN_TAB: Record<TabLamaran, readonly Tindakan[]> = {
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
export const MASSAL_TAB: Record<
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
export const warnaSumber: Record<SumberLamaran, string> = {
  EMAIL: KELAS_LENCANA.netral,
  REFERENSI: KELAS_LENCANA.netral,
  GLINTS: KELAS_LENCANA.netral,
  JOBSTREET: KELAS_LENCANA.netral,
  PINTARNYA: KELAS_LENCANA.netral,
  LINKEDIN: KELAS_LENCANA.netral,
  LAINNYA: KELAS_LENCANA.netral,
  MANUAL: KELAS_LENCANA.netral,
};
