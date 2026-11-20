/**
 * Nomor WhatsApp & naskah pesannya.
 *
 * MURNI — tanpa database, tanpa env, tanpa jaringan. Diuji
 * `npm run cek:whatsapp`.
 *
 * **Aplikasi tidak pernah mengirim WhatsApp sendiri.** Yang disiapkan di sini
 * hanya nomornya dan naskahnya; yang menekan kirim manusia. Cara resmi Meta
 * berbayar per percakapan dan butuh verifikasi bisnis, sementara gateway tidak
 * resmi menjalankan WhatsApp Web secara otomatis — dilarang Meta, dan nomor yang
 * ketahuan diblokir permanen beserta seluruh riwayat percakapan dengan kandidat.
 *
 * Satu aturan yang menentukan seluruh isi berkas ini: **nomor yang bentuknya
 * meragukan tidak ditebak.** Tombolnya dimatikan dan HRD diminta memeriksa.
 * Menebak berarti sesekali mengirim nama, posisi, dan tautan milik seorang
 * pelamar ke nomor orang lain — dan tidak ada error yang muncul saat itu
 * terjadi, karena yang menerima cuma diam.
 */

export type NomorTerbaca =
  | { ok: true; e164: string; tampil: string }
  | { ok: false; alasan: string };

/**
 * Yang dibuang sebelum nomor diperiksa: spasi (termasuk spasi tak terputus yang
 * ikut tersalin dari Word), tanda hubung, titik, dan tanda kurung. Semuanya
 * hiasan penulisan, bukan bagian nomornya.
 */
const HIASAN = /[\s ​().-]/g;

/** Pemisah yang menandakan ada LEBIH DARI SATU nomor di satu kotak. */
const PEMISAH_GANDA = /[,;/|]|\bdan\b|\batau\b/i;

/**
 * Membaca satu nomor ponsel Indonesia jadi bentuk yang dipakai `wa.me`.
 *
 * Yang diterima hanya nomor ponsel. Nomor telepon rumah atau kantor ditolak
 * dengan sengaja: WhatsApp memang bisa dipasang pada nomor tetap, tapi hampir
 * tidak pernah, dan mengirim ke sana berarti pesan yang tidak pernah terbaca
 * sementara HRD mengira sudah mengabari orangnya.
 */
export function bacaNomor(mentah: string | null | undefined): NomorTerbaca {
  const asli = (mentah ?? '').trim();
  if (asli === '') {
    return { ok: false, alasan: 'Nomor WhatsApp tidak tercatat pada lamaran ini.' };
  }

  if (PEMISAH_GANDA.test(asli)) {
    return {
      ok: false,
      alasan: 'Sepertinya ada lebih dari satu nomor di sini. Pilih satu dan tulis ulang.',
    };
  }

  const bersih = asli.replace(HIASAN, '');

  if (!/^\+?\d+$/.test(bersih)) {
    return {
      ok: false,
      alasan: 'Nomor memuat huruf atau tanda yang tidak dikenal. Tulis angkanya saja, misalnya 0812 3456 7890.',
    };
  }

  const angka = bersih.replace(/^\+/, '');

  let nasional: string;
  if (angka.startsWith('62')) {
    nasional = angka.slice(2);
  } else if (angka.startsWith('0')) {
    nasional = angka.replace(/^0+/, '');
  } else if (angka.startsWith('8')) {
    // Nomor yang ditulis tanpa awalan apa pun — sering terjadi kalau diketik
    // ulang dari kartu nama. Aman diterima karena nomor ponsel Indonesia selalu
    // dimulai dengan 8 setelah kode negaranya.
    nasional = angka;
  } else {
    return {
      ok: false,
      alasan: `Awalan nomornya tidak dikenal (${asli}). Nomor ponsel Indonesia diawali 08, +62, atau 62.`,
    };
  }

  if (!nasional.startsWith('8')) {
    return {
      ok: false,
      alasan:
        'Ini sepertinya bukan nomor ponsel. Nomor rumah atau kantor tidak bisa dikirimi WhatsApp.',
    };
  }

  // Nomor ponsel Indonesia: 8 diikuti 8–11 angka lagi (nasional 9–12 angka).
  // Batasnya disebut apa adanya di pesan supaya HRD tahu apa yang salah tanpa
  // harus menghitung sendiri.
  if (nasional.length < 9 || nasional.length > 12) {
    return {
      ok: false,
      alasan: 'Jumlah angkanya tidak pas. Nomor ponsel yang diawali 08 panjangnya 10–13 angka.',
    };
  }

  return { ok: true, e164: `62${nasional}`, tampil: tampilkanNomor(nasional) };
}

/**
 * `+62 812-3456-7890` — dikelompokkan supaya bisa dibaca sekali lihat.
 *
 * Ditampilkan dalam bentuk internasional, bukan `08…`, karena inilah bentuk yang
 * benar-benar dipakai membuka WhatsApp. Kalau layar menampilkan `08…` sementara
 * yang dikirim `62…`, HRD tidak punya cara memeriksa apakah nomornya tertukar.
 */
function tampilkanNomor(nasional: string): string {
  const a = nasional.slice(0, 3);
  const b = nasional.slice(3, 7);
  const c = nasional.slice(7);
  return `+62 ${[a, b, c].filter(Boolean).join('-')}`;
}

/**
 * Naskah pesan bawaan. HRD masih boleh menyuntingnya sebelum kirim.
 *
 * Tiga hal yang sengaja ada di dalamnya:
 *
 *  - **Nama pengirimnya jelas.** Pesan dari nomor tak dikenal yang memuat tautan
 *    adalah bentuk penipuan yang paling umum; tanpa nama perusahaan dan alasan
 *    menghubungi, pelamar yang berhati-hati justru tidak akan membukanya.
 *  - **Tanggal batas ditulis terang-terangan.** "Boleh diisi nanti" tanpa
 *    tanggal terbaca sebagai "kapan saja", dan yang kecewa adalah orang yang
 *    membuka di hari kedelapan.
 *  - **TIDAK menjanjikan tes.** Menyetujui perjanjian belum berarti lolos —
 *    jawabannya ditinjau HRD dulu. Kalimat yang menyiratkan sebaliknya membuat
 *    penolakan sesudahnya terasa seperti janji yang ditarik.
 */
export function naskahScreeningWa(args: {
  nama: string | null;
  posisi: string | null;
  tautan: string;
  berlakuSampai: string;
  /**
   * Apakah tautannya memuat SoW (naskah ketentuan) (28 Agustus 2026).
   *
   * Bawaannya `true` supaya pemanggil lama tidak berubah perilakunya. Kalau
   * `false`, kalimat "membaca ketentuan kerja (SoW)" dibuang — menjanjikan
   * dokumen yang tidak ada di dalam tautan membuat orang mencari-carinya, lalu
   * mengira tautannya rusak.
   *
   * Sejak 20 Oktober 2026 kalimatnya menyebut "ketentuan kerja (SoW)", bukan
   * "perjanjian awal kerja" — nama baru dari HRD, dipakai sama di layar HRD,
   * halaman kandidat, dan pesan. `cek:whatsapp` menguncinya.
   */
  adaNaskah?: boolean;
}): string {
  const sapaan = args.nama?.trim() ? `Halo ${args.nama.trim()},` : 'Halo,';
  const posisi = args.posisi?.trim() ? ` untuk posisi ${args.posisi.trim()}` : '';

  return [
    sapaan,
    '',
    `Terima kasih sudah mengirimkan lamaran${posisi} ke Infarm. Lamaran Anda sudah kami baca, dan kami ingin melanjutkan ke tahap berikutnya.`,
    '',
    args.adaNaskah === false
      ? 'Mohon luangkan waktu untuk mengisi beberapa pertanyaan singkat di link berikut:'
      : 'Mohon luangkan waktu untuk membaca ketentuan kerja (SoW) dan mengisi beberapa pertanyaan singkat di link berikut:',
    args.tautan,
    '',
    `Link berlaku sampai ${args.berlakuSampai}.`,
    '',
    'Setelah jawaban Anda masuk, tim kami akan meninjaunya dan mengabari langkah selanjutnya lewat email.',
    '',
    'Terima kasih,',
    'Tim Rekrutmen Infarm',
  ].join('\n');
}

/**
 * Naskah pesan pengantar **link psikotes** (29 Agustus 2026).
 *
 * Ada karena HRD meminta setiap tautan punya pilihan WhatsApp atau email — dan
 * pesan yang ditulis ulang tiap kali adalah pesan yang suatu hari lupa menyebut
 * tenggatnya.
 *
 * Yang ditukar dengan memakai jalur ini harus tetap terbaca oleh yang
 * memutuskan: WhatsApp **tidak punya catatan pengiriman**. Aplikasi tidak
 * pernah tahu pesannya sampai atau tidak, jadi kandidat yang tautannya tidak
 * masuk tidak akan pernah muncul di daftar "Surat belum terkirim". Lewat email,
 * kegagalannya tercatat.
 *
 * Tiga hal di dalamnya disengaja, dan ketiganya sama dengan naskah screening:
 * nama pengirimnya jelas, **lamanya tautan berlaku** ditulis terang-terangan,
 * dan **tautannya disebut hanya untuk orang itu** — link tes semacam kunci,
 * siapa pun yang memegangnya bisa mengerjakan tes atas nama orang lain.
 *
 * Yang kedua dulu berupa TANGGAL batas ("berlaku sampai 3 September 2026"),
 * diganti jadi lamanya ("24 jam") atas permintaan HRD 7 September 2026, lalu
 * DIKEMBALIKAN ke tanggal oleh keputusan pemilik 20 November 2026 (membalik
 * keputusan HRD 7/14 September). Lihat `batasLink` di bawah.
 */
/**
 * Kalimat aturan waktu untuk link yang memuat psikotes — keputusan HRD atas
 * laporan Tahap 8 (31 Oktober 2026). Isi `{{aturan_waktu}}`; tes teknis saja = kosong.
 */
export const KALIMAT_ATURAN_WAKTU =
  'Setiap tes psikotes memiliki batas waktu yang berjalan sejak Anda menekan tombol Mulai.';

export function naskahTesWa(args: {
  nama: string | null;
  posisi: string | null;
  tautan: string;
  /**
   * Isi link menurut lowongan (alur gabung 9i, Tahap 8): "tes psikotes", "tes
   * teknis", atau "tes psikotes dan tes teknis" — `isiTesUntuk()`. Template
   * gabungan memakai penanda `{{isi_tes}}` di sini. Bawaannya "tes psikotes",
   * jadi bunyi lamanya tidak berubah untuk pemanggil yang tidak menyebutnya.
   */
  isiTes?: string;
  /**
   * Kalimat aturan waktu (keputusan HRD atas laporan Tahap 8, 31 Oktober 2026):
   * `KALIMAT_ATURAN_WAKTU` kalau link memuat psikotes, KOSONG untuk tes teknis
   * saja (tidak dihitung waktunya) — barisnya lalu tidak ditulis. Template
   * gabungan memakai penanda `{{aturan_waktu}}`. Bawaannya kalimat psikotes.
   */
  aturanWaktu?: string;
  /**
   * Tanggal terakhir link bisa dibuka, bentuk panjang WIB ("Jumat, 27 November
   * 2026") — `tulisBatasLink()` atas `expiresAt` sesi, dihitung SERVER. Naskah
   * bawaan template mengisinya `{{batas_link}}`. WAJIB, bukan opsional: pemanggil
   * yang lupa menyebut tanggalnya tidak boleh lolos typecheck.
   */
  batasLink: string;
}): string {
  const aturan = args.aturanWaktu === undefined ? KALIMAT_ATURAN_WAKTU : args.aturanWaktu.trim();
  const sapaan = args.nama?.trim() ? `Halo ${args.nama.trim()},` : 'Halo,';
  /**
   * TEBAL lewat `*…*` (21 Oktober 2026, permintaan HRD): posisi, tenggat, dan
   * larangan meneruskan — tiga hal yang paling sering terlewat dibaca.
   * Bentuknya bentuk tebal WhatsApp, dan surat email menggambarnya tebal juga
   * (`surat-html.ts`), jadi naskah ini tetap SATU untuk kedua saluran. Bintang
   * mengapit kalimat utuh, bukan menyela di tengahnya: kalimat batas link dan
   * "mohon tidak diteruskan" tetap utuh hurufnya, dan pemeriksa template
   * (`periksaTemplateKiriman()`) serta `cek:whatsapp` tetap menemukannya.
   */
  const posisi = args.posisi?.trim() ? ` untuk posisi *${args.posisi.trim()}*` : '';

  return [
    sapaan,
    '',
    `Selamat, lamaran Anda${posisi} di Infarm lolos ke tahap ${args.isiTes?.trim() || 'tes psikotes'}.`,
    '',
    /**
     * BARIS "Tes yang dikerjakan: …" DIBUANG (7 September 2026).
     *
     * Diminta HRD, dan kebetulan menutup satu kebocoran: yang disebut di situ
     * `TestDefinition.name` — nama ASLINYA ("Tes PAPI Kostick", "Tes Kraepelin")
     * — sementara sejak 4 September 2026 layar kandidat sengaja menyamarkannya
     * jadi "Tes A" dan "Tes Kerja A". Nama asli yang bocor lewat WhatsApp
     * membuat penyamaran itu tidak ada artinya: yang dicari orang justru
     * "kunci jawaban PAPI Kostick".
     *
     * Naskah undangan lewat EMAIL ikut berhenti menyebutnya sejak 14 September
     * 2026: `naskahUndanganTesEmail()` sekarang memanggil fungsi ini apa adanya.
     * Mengubah naskah ini berarti mengubah keduanya.
     */
    'Silakan kerjakan lewat link berikut:',
    args.tautan,
    '',
    /**
     * TANGGAL BATAS YANG SEBENARNYA (keputusan pemilik 20 November 2026, membalik
     * keputusan HRD 7 & 14 September 2026 yang menulis "24 jam" tetap).
     *
     * "24 jam" dulu sengaja lebih pendek dari masa berlaku link supaya kandidat
     * tidak mengulur. Yang ditukar ternyata lebih mahal: kandidat dan HRD
     * membaca dua batas yang berbeda, dan HRD tidak bisa menjawab "sampai kapan
     * sebenarnya". Sekarang pesan menyebut tanggal yang SAMA dengan `expiresAt`
     * link — dihitung server dari `validForDays`, tidak pernah dari browser.
     *
     * Arah selisih tetap dijaga: pesan tidak boleh menyebut batas LEBIH PANJANG
     * daripada yang sebenarnya. Tanggal yang sebenarnya tidak melanggarnya; yang
     * tetap DITOLAK pemeriksa adalah `{{tenggat}}` dan lama berlaku dalam
     * hari/minggu/bulan yang diketik tangan (`periksaTemplateKiriman()`).
     *
     * "Link", bukan "Tautan": seluruh naskah ini memakai "link" sejak keputusan
     * HRD 12 November 2026.
     */
    `*Link berlaku sampai ${args.batasLink}.*`,
    '',
    '*Link ini hanya untuk Anda, mohon tidak diteruskan kepada orang lain.* Kerjakan di tempat yang tenang dan pastikan sambungan internet stabil.',
    '',
    // Aturan waktu berdiri di barisnya sendiri (31 Oktober 2026): untuk tes teknis
    // saja ia tidak berlaku, dan barisnya hilang tanpa menyisakan baris kosong.
    ...(aturan ? [aturan, ''] : []),
    'Terima kasih,',
    'Tim Rekrutmen Infarm',
  ].join('\n');
}

/**
 * Alamat yang membuka percakapan WhatsApp dengan naskah sudah terisi.
 *
 * `wa.me`, bukan `api.whatsapp.com`: keduanya milik Meta dan sama-sama sah, tapi
 * `wa.me` yang dibuka aplikasi WhatsApp di ponsel tanpa mampir ke peramban.
 */
export function tautanWa(e164: string, naskah: string): string {
  return `https://wa.me/${e164}?text=${encodeURIComponent(naskah)}`;
}
