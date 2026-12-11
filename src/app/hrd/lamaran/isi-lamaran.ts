// Pecahan dari page.tsx (30 November 2026) — isi dipindah apa adanya.
import { Prisma } from '@prisma/client';
import { SELECT_TIDAK_HADIR, SURAT_TERTAHAN_SELECT } from '@/lib/hitung-tab';

/**
 * Nama pendek tes untuk kolom "Posisi & paket tes" (mockup 20 Oktober 2026) —
 * layar HRD, jadi nama asli boleh. Dari KODE, supaya tidak ada daftar nama kedua.
 */
export function sebutanTesPendek(kode: string): string {
  const dasar = kode.replace(/_KOTAK$/, '');
  return ['PAPI', 'DISC', 'CFIT'].includes(dasar)
    ? dasar
    : dasar.charAt(0) + dasar.slice(1).toLowerCase();
}

/**
 * MENGHITUNG dan MENAMPILKAN sekarang dipisah (11 September 2026).
 *
 * Kalimat lama di sini — "angka pada tab dihitung dari baris yang BENAR-BENAR
 * dimuat" — **sudah tidak berlaku**, dan yang membatalkannya bukan perubahan
 * pikiran melainkan kenyataan: selama angkanya diturunkan dari baris yang
 * dimuat, halaman wajib memuat semua orang hanya supaya angkanya benar, dan
 * batas pemuatan apa pun akan menelan orang begitu kena. 300 sudah kena.
 *
 * Keberatan yang melahirkan kalimat lama itu tetap dihormati penuh: aturan tab
 * TIDAK diterjemahkan ke SQL. `src/lib/hitung-tab.ts` cuma mengambil beberapa
 * kolom kecil, lalu menjalankan `tahapLamaran()` yang sama — satu aturan, dua
 * pemakai, tidak ada yang bisa menyimpang.
 *
 * Yang benar-benar tak terbatas adalah KOTAK MASUK: email lamaran datang terus
 * tanpa ada yang menyentuhnya. Yang sudah masuk corong — pernah dikirimi tautan
 * screening, pernah dibuatkan link tes, atau sudah ditandai HRD — jumlahnya
 * dibatasi oleh keputusan manusia, dan itu selalu kecil: seribu orang di tab
 * Interview berarti seribu orang yang benar-benar diwawancarai.
 *
 * ## RIWAYAT BATAS KOTAK MASUK, dan kenapa akhirnya dibuang
 *
 * Mula-mula 300 baris terbaru. Itu KELIRU, dan kekeliruannya baru terlihat
 * 11 September 2026 di layar HRD: tab "Belum screening" berbunyi **149**
 * sementara lamaran berstatus `NEW` sebenarnya **198**. Empat puluh sembilan
 * tidak pernah termuat — dan justru merekalah antrean screening.
 *
 * Sebabnya halus: lamaran dari email membawa **tanggal suratnya sendiri**,
 * bukan tanggal penarikannya. Menarik tumpukan email lama berarti menambah
 * baris yang langsung jatuh di luar "300 terbaru" — tabelnya bertambah untuk
 * yang barunya, angka tabnya diam untuk yang lamanya, tanpa satu pun error.
 *
 * Sempat dinaikkan jadi 1000. Itu cuma MENUNDA: 573 lamaran sudah tercatat dan
 * masih ada ~500 email yang belum ditarik, jadi batas itu akan kena hari itu
 * juga. 5000 pun akan kena suatu hari.
 *
 * Jadi yang dibuang bukan angkanya, melainkan **keharusan memuat semuanya**.
 * Sejak 11 September 2026 tidak ada satu pun batas pemuatan yang tersisa di
 * halaman ini: tiap tab mengambil satu halaman, dan angkanya dihitung
 * tersendiri. `BATAS_PROSES`/`BATAS_BARIS_CORONG` ikut dibuang bersamanya.
 */

/** Berapa baris yang ikut termuat saat halaman pertama kali dibuka. */
export const HALAMAN_AWAL = 20;

/**
 * KOTAK MASUK MENTAH — lamaran yang belum punya jejak apa pun.
 *
 * Kebalikan tepat dari `SUDAH_MASUK_CORONG`: tidak punya sesi tes, tidak punya
 * tautan screening, dan statusnya masih `NEW` atau `IGNORED`.
 *
 * Inilah satu-satunya bagian yang tumbuh tanpa batas, dan `npm run cek:tahap`
 * mengunci satu jaminan atasnya: **baris seperti ini pasti jatuh ke "Belum
 * screening" (kalau `NEW`) atau "Tidak lolos" (kalau `IGNORED`), tidak pernah ke
 * tab lain.** Jaminan itu yang membuat tabnya bisa ditentukan dari status saja —
 * tanpa menjalankan `tahapLamaran()` atas seluruh barisnya, dan tanpa menyalin
 * aturannya ke SQL.
 *
 * Kalau jaminan itu suatu hari dilanggar, `cek:tahap` yang gagal lebih dulu —
 * bukan HRD yang menemukan orang hilang dari layar berbulan-bulan kemudian.
 */
// Definisinya di `hitung-tab.ts` (M2b) — dipakai juga halaman Kandidat.

/**
 * Kotak masuk lamaran.
 *
 * Yang diambil otomatis hanya nama & alamat dari header email — isi CV TIDAK
 * dibaca mesin. Bentuk CV terlalu beragam dan sebagian berupa hasil pindai yang
 * bagi komputer cuma gambar; hasil bacaan yang meleset lebih berbahaya daripada
 * tidak membaca sama sekali. CV tetap dibaca manusia.
 */
/**
 * Kolom yang dibaca untuk tiap lamaran.
 *
 * Dipakai DUA kueri, jadi ditulis sekali. Kalau masing-masing menyimpan
 * daftarnya sendiri, suatu hari satu kolom ditambahkan di salah satunya saja —
 * dan yang terjadi bukan error, melainkan sebagian baris yang tabnya dihitung
 * dari data yang kurang lengkap.
 */
export const ISI_LAMARAN = {
  // Kolom skalar ditulis satu per satu (Optimasi V10/S11, 24 Okt 2026).
  // `bodyText` & `rawData` sengaja TIDAK ikut: isi email (±0,8 KB) dan data
  // mentah impor (±1,5 KB) per baris dulu terbawa ke setiap halaman dan ke
  // browser, padahal yang membacanya cuma jendela Rincian lamaran — ia
  // memuatnya sendiri lewat GET /api/hrd/lamaran/[id] saat dibuka.
  id: true,
  source: true,
  sourceLain: true,
  applicantEmail: true,
  applicantName: true,
  phone: true,
  positionApplied: true,
  positionId: true,
  receivedAt: true,
  // "Sudah dicek" (putaran 4).
  dicekPada: true,
  dicekOlehId: true,
  subject: true,
  sourceUrl: true,
  status: true,
  testSessionId: true,
  handledAt: true,
  note: true,
  importedAt: true,
  tahapKeluar: true,
  keluarPada: true,
  keluarAlasan: true,
  alasanTidakLolos: true,
  alasanTidakLolosKode: true,
  namaDicekPada: true,
  tahapCadangan: true,
  deliveries: SURAT_TERTAHAN_SELECT,
  cadanganPada: true,
  cadanganAlasan: true,
  attachments: {
    select: { id: true, filename: true, sizeBytes: true, imapPartId: true, mimeType: true },
  },
  handledBy: { select: { name: true } },
  importedBy: { select: { name: true } },
  // Data diri yang diisi kandidat sendiri ikut dibaca supaya kartu lamaran
  // tidak membeku di nama versi header email. HRD sering kembali ke halaman ini
  // setelah kandidat mengerjakan tes, dan tanpa ini ia tidak punya cara tahu
  // bahwa namanya sudah terisi lebih lengkap — atau ternyata milik orang lain.
  //
  // Dibaca lebih lengkap daripada sebelumnya karena tab dihitung dari tahap, dan
  // tahap butuh keputusan hasil tes, attempt, serta kemajuan sesudahnya. Tanpa
  // ini, kandidat yang sudah interview akan tertinggal di tab "Tes selesai"
  // selamanya.
  testSession: {
    select: {
      id: true,
      // Uji akhir 21 Nov 2026 (T10): alamat tujuan surat = `emailKandidat(sesi)`.
      invitedEmail: true,
      deliveries: SURAT_TERTAHAN_SELECT,
      status: true,
      hiringDecision: true,
      /**
       * `positionId` dibaca untuk menentukan apakah tombol Ubah tes (aksi
       * `SESUAIKAN_TES`) perlu MUNCUL — lihat "tesTidakCocok" di bawah. Yang dipakai lowongan pada
       * SESI, bukan pada lamaran: keduanya dijaga sejalan, tapi yang dibaca
       * server saat menyesuaikan adalah milik sesinya.
       */
      positionId: true,
      // Kode testnya ikut dibaca supaya paket sesi bisa dibandingkan dengan
      // paket lowongannya. `status` tetap dipakai menghitung tahap.
      attempts: { select: { status: true, testDefinition: { select: { code: true } } } },
      // Jadwal interview: inilah yang memisahkan tab "Penjadwalan interview"
      // dari "Hasil interview". Tanpa keduanya, semua yang sudah diputuskan
      // lanjut menumpuk di tab penjadwalan — termasuk yang interviewnya sudah
      // lewat seminggu lalu.
      interviewAt: true,
      interviewMinutes: true,
      // Kolom "Jadwal interview" & keterangan undangan (9j, Tahap 4).
      interviewJenis: true,
      interviewLocation: true,
      interviewSentAt: true,
      undanganSaluran: true,
      // Jadwal yang pernah DIULANG (riwayat ada) sudah sesudah 9j: saluran kosong
      // di sana berarti undangan jadwal baru belum dikirim — bukan email lama.
      _count: { select: { jadwalRiwayat: true } },
      // H7c — P10 & lencana "link baru belum dikirim"; dibaca tahap.ts.
      ujianSaatLolos: true,
      linkBaruSejak: true,
      // Tes disusun khusus (12 November 2026) — bukan "tidak cocok" dengan paket lowongan.
      tesKhususPada: true,
      // Alur gabung (9i Tahap 6) — dibaca tahap.ts.
      alur: true,
      candidateId: true,
      // Masa berlaku link — keadaan "Kedaluwarsa" di tab Psikotes (20 Oktober
      // 2026). Link yang tidak pernah dibuka tetap PENDING walau sudah lewat.
      expiresAt: true,
      invitedAt: true,
      progress: {
        select: {
          interviewOutcome: true,
          offerStatus: true,
          onboardingStatus: true,
          // Kolom khusus tab Offering         select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true }, Bergabung (tabel pakem 9j).
          offerSentAt: true,
          offerRespondedAt: true,
          // UX5 (20 Nov 2026): nilai lama penawaran untuk jendela "Catat jawaban" —
          // OFFER menulis ulang ketiganya, jendela yang berangkat kosong menghapusnya.
          offerPosition: true,
          offerSalary: true,
          offerNote: true,
          onboardingPlannedOn: true,
          onboardingJoinedOn: true,
          // Jendela "Catat masuk kerja" (review HRD 9 Desember 2026): ONBOARDING menulis
          // ulang catatannya, jadi nilai lamanya ikut supaya tidak terhapus.
          onboardingNote: true,
        },
      },
      // Tanda tidak hadir (9j) — kolom yang SAMA dengan penghitung tab.
      ...SELECT_TIDAK_HADIR,
      candidate: { select: { fullName: true, email: true, phone: true } },
    },
  },
  // Hanya tautan screening TERAKHIR yang dibaca. Yang lama tetap tersimpan
  // sebagai jejak, tapi menampilkan semuanya di kartu lamaran membuat keadaan
  // sekarang tenggelam di antara keadaan yang sudah lewat — dan yang perlu
  // diputuskan HRD selalu yang terakhir.
  /**
   * Tautan screening — DUA jenis, dan keduanya perlu dibaca (29 Agustus 2026).
   *
   * `take: 1` tidak lagi cukup: satu orang bisa memegang tautan ujian dan
   * tautan form kandidat pada waktu yang berbeda. Kalau cuma yang terbaru yang
   * dibaca, tautan ujian yang masih ditunggu jawabannya hilang dari layar
   * begitu form kandidatnya dikirim.
   *
   * `take: 4` — dua jenis, dan tiap jenis bisa diterbitkan ulang sekali dua
   * kali. Yang dipakai tetap yang TERBARU per jenis; sisanya jejak.
   */
  // `take: 8` sejak ada tiga jenis tautan (20 Oktober 2026) — angka yang sama
  // dengan `bacaCorongRingkas()`, supaya baris yang digambar dan angka tabnya
  // membaca tautan yang sama.
  screenings: {
    orderBy: { createdAt: 'desc' },
    take: 8,
    select: {
      id: true,
      jenis: true,
      status: true,
      expiresAt: true,
      firstAccessAt: true,
      agreedAt: true,
      declinedAt: true,
      hasilTinjauan: true,
      createdAt: true,
      // Lolos tanpa WA prescreening (review HRD 9 Desember 2026): baris WA yang
      // dibuat SAAT keputusan (createdAt = reviewedAt) berarti WhatsApp-nya
      // tidak pernah dibuka lewat aplikasi — lihat `putuskanPrescreeningWa()`.
      reviewedAt: true,
      namaDiisi: true,
      agreementId: true,
    },
  },
} satisfies Prisma.ApplicationSelect;

/**
 * Lamaran yang sudah MASUK CORONG — apa pun umurnya.
 *
 * Sengaja SUPERSET dari "sedang menunggu tindakan", bukan terjemahan
 * `tahapLamaran()` ke SQL. Menerjemahkannya berarti dua aturan yang pasti
 * menyimpang, dan penyimpangannya muncul sebagai orang yang hilang dari tab
 * tanpa ada yang menyadarinya. Yang aman adalah memuat lebih banyak daripada
 * perlu, lalu membiarkan `tahapLamaran()` yang memilah.
 *
 * Tiga cabangnya, dan masing-masing dibatasi keputusan manusia — bukan oleh
 * derasnya email masuk:
 *
 *  - pernah dibuatkan link tes  -> seluruh tab sesudah "Siap kirim tes"
 *  - pernah dikirimi tautan screening -> tab Form dikirim/masuk, dan yang gugur
 *    sesudahnya
 *  - statusnya SUDAH DISENTUH HRD, apa pun itu selain `NEW` dan `IGNORED`
 *
 * Cabang ketiga sengaja ditulis sebagai `notIn`, bukan daftar status yang
 * diizinkan. Bedanya baru terasa saat ada nilai status baru ditambahkan: dengan
 * `notIn`, status baru itu otomatis ikut termuat, dan yang terburuk terjadi cuma
 * memuat lebih banyak dari perlu. Dengan daftar `in`, status baru itu diam-diam
 * tidak ikut — dan orang di tab yang bersangkutan hilang dari layar tanpa satu
 * pun error. `npm run cek:tahap` mengunci syarat ini.
 *
 * `LINKED` masuk lewat cabang ketiga, bukan cuma lewat `testSessionId`: keduanya
 * memang selalu diisi bersamaan oleh kode, tapi tidak ada yang memaksanya di
 * database, dan yang dijaga di sini justru bentuk yang tidak seharusnya ada.
 */
/**
 * Satu baris tautan jadi bentuk yang dikirim ke layar.
 *
 * Untuk barisnya di tabel: membawa `id` beserta tanggal dalam bentuk teks
 * (bentuk untuk `tahapLamaran()` disusun `untukTab()` di hitung-tab.ts).
 * Ditulis sekali karena dipakai dua kali — tautan form dan tautan ujian.
 *
 * **Keadaannya TIDAK dihitung di sini**, hanya datanya yang diteruskan.
 * Perhitungannya di `keadaanScreening()`, satu tempat, supaya layar HRD dan
 * pemeriksaan otomatis membaca aturan yang sama.
 */
export function barisTautan(
  t: {
    id: string;
    status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
    expiresAt: Date;
    firstAccessAt: Date | null;
    agreedAt: Date | null;
    declinedAt: Date | null;
  } | null,
) {
  return t
    ? {
        id: t.id,
        status: t.status,
        expiresAt: t.expiresAt.toISOString(),
        firstAccessAt: t.firstAccessAt?.toISOString() ?? null,
        agreedAt: t.agreedAt?.toISOString() ?? null,
        declinedAt: t.declinedAt?.toISOString() ?? null,
      }
    : null;
}
