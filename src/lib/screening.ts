/**
 * Aturan penyusunan form screening.
 *
 * MURNI — tanpa database, tanpa env. Alasannya sama dengan `lowongan.ts` dan
 * `tahap.ts`: form yang cacat tidak memunculkan error saat disimpan. Yang
 * terjadi jauh lebih buruk — kandidat membuka tautan dan menemukan pertanyaan
 * pilihan tanpa satu pun pilihan, atau tombol setuju tanpa tulisan. Itu baru
 * ketahuan dari orang yang sedang dinilai, dan pada saat itu sudah terlambat.
 * Kemurnian inilah yang membuat `npm run cek:screening` bisa mengujinya.
 */

// `whatsapp.ts` sama-sama murni, jadi impor ini tidak merusak kemurnian di
// atas. Nomor telepon diperiksa dengan aturan yang SAMA seperti tombol
// WhatsApp — aturan kedua untuk hal yang sama pasti menyimpang suatu hari, dan
// yang menemukan selisihnya kandidat yang nomornya ditolak di satu layar tapi
// diterima di layar lain.
import { bacaNomor } from './whatsapp';
import { alamatEmailAman } from './alamat-email';
import {
  bersihkanTersembunyi,
  bisaJadiPemicu,
  NILAI_YA_TIDAK,
  tampilBaris,
  tampilDatar,
  type SyaratTampil,
  type SyaratTersimpan,
} from './syarat-tampil';
import { bacaTata, type Tata, kodeGanda } from './tata-isian';

// ============================================================
// ISIAN YANG SELALU ADA
// ============================================================

/**
 * Empat isian yang TIDAK boleh dihapus HRD.
 *
 * Keempatnya melekat pada kandidat dan lowongan, bukan jawaban lepas — jadi
 * tempatnya di kolom database. Kalau ikut jadi pertanyaan yang bisa disunting,
 * HRD bisa menghapusnya, dan form kehilangan satu-satunya cara mengenali siapa
 * yang mengisi. Penyunting menampilkannya sebagai baris beku, bukan sebagai
 * pertanyaan yang bisa diutak-atik.
 */
export const ISIAN_BAKU = [
  {
    kunci: 'nama',
    label: 'Nama lengkap',
    keterangan: 'Terisi dari lamaran, boleh dikoreksi kandidat.',
  },
  {
    kunci: 'jabatan',
    label: 'Jenjang jabatan yang dilamar',
    keterangan: 'Pilihan diambil dari halaman Lowongan.',
  },
  {
    kunci: 'posisi',
    label: 'Posisi yang dilamar',
    keterangan: 'Pilihan diambil dari halaman Lowongan.',
  },
  {
    kunci: 'email',
    label: 'Alamat email',
    keterangan: 'Terisi dari lamaran. Ke sinilah link tes nanti dikirim.',
  },
] as const;

/**
 * Isian baku KELIMA, khusus formulir data diri (M1b, 24 Oktober 2026, K-K).
 *
 * Terpisah dari `ISIAN_BAKU`, bukan ditambahkan ke sana: prescreening dan tes
 * teknis tidak menanyakannya, dan setiap layar yang melingkari `ISIAN_BAKU`
 * akan ikut menampilkannya. Isinya terisi dari lamaran (`nomorKandidat()`),
 * boleh dikoreksi kandidat — tapi koreksinya HANYA tersimpan di jawaban
 * (`teleponDiisi`) dan ditandai untuk HRD. Nomor yang dipakai antrean WA
 * baru berubah kalau HRD menekan "Pakai nomor ini" (jalur Sunting).
 */
export const ISIAN_BAKU_WHATSAPP = {
  kunci: 'telepon',
  label: 'Nomor WhatsApp',
  keterangan: 'Terisi dari lamaran, boleh dikoreksi kandidat. Nomor di lamaran baru berubah kalau HRD memakainya.',
} as const;

export type IsianBaku = { kunci: string; label: string; keterangan: string };

/**
 * Isian baku menurut peran — SATU daftar untuk penyunting, halaman kandidat,
 * dan layar tinjauan. Formulir data diri: nama, email, WhatsApp, jenjang,
 * posisi (lima, keputusan 24 Oktober 2026); peran lain empat seperti dulu.
 */
export function isianBakuUntuk(peran: PeranForm): IsianBaku[] {
  if (peran !== 'FORM') return [...ISIAN_BAKU];
  const [nama, jabatan, posisi, email] = ISIAN_BAKU;
  return [nama, email, ISIAN_BAKU_WHATSAPP, jabatan, posisi];
}

// ============================================================
// BENTUK JAWABAN
// ============================================================

export type BentukJawaban =
  | 'TEKS_SINGKAT'
  | 'TEKS_PANJANG'
  | 'ANGKA'
  | 'PILIHAN_SATU'
  | 'PILIHAN_BANYAK'
  | 'YA_TIDAK'
  | 'TANGGAL'
  | 'TAUTAN'
  | 'RUPIAH'
  | 'RENTANG_RUPIAH'
  | 'EMAIL'
  | 'TELEPON'
  | 'JUDUL_BAGIAN'
  | 'BULAN_TAHUN'
  | 'PERSETUJUAN';

export const LABEL_BENTUK: Record<BentukJawaban, string> = {
  TEKS_SINGKAT: 'Teks singkat',
  TEKS_PANJANG: 'Teks panjang',
  ANGKA: 'Angka',
  PILIHAN_SATU: 'Pilih satu',
  PILIHAN_BANYAK: 'Pilih beberapa',
  YA_TIDAK: 'Ya / Tidak',
  TANGGAL: 'Tanggal',
  TAUTAN: 'Link (portofolio)',
  RUPIAH: 'Rupiah',
  RENTANG_RUPIAH: 'Rentang rupiah (dari–sampai)',
  EMAIL: 'Alamat email',
  TELEPON: 'Nomor HP / WhatsApp',
  JUDUL_BAGIAN: 'Judul bagian (bukan pertanyaan)',
  BULAN_TAHUN: 'Bulan & tahun',
  PERSETUJUAN: 'Pernyataan (wajib dicentang)',
};

/** Keterangan yang muncul di layar HRD saat bentuknya dipilih. */
export const KETERANGAN_BENTUK: Partial<Record<BentukJawaban, string>> = {
  RUPIAH:
    'Kandidat mengetik angkanya saja; layar merapikannya jadi "Rp 15.000.000". Yang tersimpan angka bulat, supaya dua jawaban untuk jumlah yang sama tidak tersimpan berbeda.',
  RENTANG_RUPIAH:
    'Dua kotak, "dari" dan "sampai". Batas bawah tanpa batas atasnya bukan jawaban yang bisa dibaca, jadi keduanya diisi sekaligus.',
  TELEPON:
    'Diperiksa dengan aturan yang sama seperti tombol WhatsApp: hanya nomor ponsel Indonesia, satu nomor, tanpa huruf yang menempel.',
  JUDUL_BAGIAN:
    'Bukan pertanyaan, hanya judul pemisah, mis. "A. Data Pribadi". Tidak menyimpan jawaban dan tidak ikut dinomori.',
  TAUTAN:
    'Kandidat menempelkan satu alamat, mis. link Drive atau GitHub. Bukan unggah berkas.',
  BULAN_TAHUN:
    'Dua kotak pilihan, bulan dan tahun, tanpa tanggal. Untuk hal yang cuma diingat bulannya, mis. mulai dan selesai bekerja.',
  PERSETUJUAN:
    'Satu kotak centang. Tulis teks pernyataannya di kotak pertanyaan; kandidat tidak bisa mengirim formulir sebelum mencentangnya. Hanya formulir data diri.',
};

export const SEMUA_BENTUK = Object.keys(LABEL_BENTUK) as BentukJawaban[];

/**
 * Bentuk jawaban yang boleh dipakai UJIAN TULIS.
 *
 * Sengaja lebih sempit dari `SEMUA_BENTUK`, dan bukan karena bentuk lain tidak
 * bisa digambar — semuanya bisa, ujian memakai penampil yang sama.
 *
 * **Pilihan ganda BOLEH sejak 24 Oktober 2026** (keputusan pemilik, K-H) —
 * membatalkan larangan lama "pilihan ganda menghasilkan angka yang tampak
 * seperti nilai". Yang dijaga sekarang adalah ARTINYA, bukan bentuknya:
 * **tanpa kunci jawaban dan tanpa skor apa pun** — banyak soal kerja memang
 * tidak punya satu jawaban benar. Kunci di peran UJIAN dibuang `rapikanDraf()`
 * dan ditolak `periksaFormTerbit()`; ringkasan "benar X dari Y" tidak pernah
 * digambar untuk tes teknis. Pilihan kandidat ditampilkan apa adanya.
 *
 * `TAUTAN` ikut karena itulah yang diminta: tempat menempelkan tautan
 * portofolio. `JUDUL_BAGIAN` ikut karena ujian panjang pun perlu pemisah, dan
 * ia bukan pertanyaan.
 *
 * Diperiksa saat TERBIT, bukan saat draf disimpan — sama seperti aturan form
 * lainnya, HRD harus bisa menyimpan pekerjaan setengah jadi.
 */
export const BENTUK_UJIAN: BentukJawaban[] = [
  'TEKS_PANJANG',
  'TEKS_SINGKAT',
  'TAUTAN',
  'PILIHAN_SATU',
  'PILIHAN_BANYAK',
  'JUDUL_BAGIAN',
];

/**
 * Tempat sebuah form dikirim (20 Oktober 2026) — cermin `PeranForm` di skema.
 *
 * Ditulis ulang sebagai tipe teks, bukan diimpor dari `@prisma/client`: berkas
 * ini dipakai komponen `'use client'`, dan yang dibutuhkan di sana cuma tiga
 * kata ini.
 */
export type PeranForm = 'FORM' | 'UJIAN' | 'PRESCREENING';

export const SEMUA_PERAN: PeranForm[] = ['FORM', 'UJIAN', 'PRESCREENING'];

/** Sebutan peran di kalimat layar HRD — satu tempat, bukan ditulis ulang tiap pesan. */
export const SEBUTAN_PERAN: Record<PeranForm, string> = {
  FORM: 'form data diri',
  UJIAN: 'tes teknis',
  PRESCREENING: 'prescreening',
};

/** Bentuk yang ditawarkan penyusun, menurut peran formnya. */
export function bentukTersedia(peran: PeranForm): BentukJawaban[] {
  if (peran === 'UJIAN') return BENTUK_UJIAN;
  // Pernyataan wajib-centang hanya milik formulir data diri (26 Nov 2026).
  return peran === 'FORM' ? SEMUA_BENTUK : SEMUA_BENTUK.filter((b) => b !== 'PERSETUJUAN');
}

/** Nilai tersimpan jawaban PERSETUJUAN yang dicentang. */
export const NILAI_SETUJU = 'SETUJU';

/**
 * Bentuk yang ditawarkan LEBIH DULU di penyunting halaman penuh (M1, 23 Okt
 * 2026), menurut peran. Hanya urutan tampil di pemilih — BUKAN aturan
 * penerbitan: bentuk lain yang sudah dipakai dokumen lama tetap sah, tetap
 * tampil apa adanya, dan tetap bisa dipilih di kelompok "Lainnya". Aturan yang
 * benar-benar membatasi tetap `bentukTersedia()` + `periksaFormTerbit()`.
 *
 * Pilihan ganda ditulis `PILIHAN_SATU`; centang "boleh memilih lebih dari satu"
 * mengubahnya jadi `PILIHAN_BANYAK` — dua nilai yang sudah ada, bukan baru.
 * Tes teknis menawarkan pilihan ganda TANPA kunci (keputusan 24 Okt 2026,
 * K-H — membatalkan larangan 23 Okt; lihat `BENTUK_UJIAN`).
 */
export const BENTUK_UTAMA: Record<PeranForm, BentukJawaban[]> = {
  PRESCREENING: ['TEKS_SINGKAT', 'TEKS_PANJANG', 'PILIHAN_SATU'],
  UJIAN: ['TEKS_SINGKAT', 'TEKS_PANJANG', 'PILIHAN_SATU', 'TAUTAN'],
  FORM: ['TEKS_SINGKAT', 'TEKS_PANJANG', 'TANGGAL', 'BULAN_TAHUN', 'ANGKA', 'PILIHAN_SATU'],
};

/**
 * Sebutan bentuk di penyunting halaman penuh — istilah mockup Oktober 2026.
 * `LABEL_BENTUK` tetap dipakai di tempat lain (layar tinjauan, pesan
 * pemeriksa); yang berbeda cuma kata yang dibaca HRD di pemilih jenis.
 */
export function sebutanBentuk(peran: PeranForm, bentuk: BentukJawaban, rinci = false): string {
  /**
   * T109 (18 November 2026): `rinci` membedakan pilihan satu & banyak — dipakai
   * di tempat kedua bentuk tampil berdampingan (pemilih "Tempel banyak", lencana
   * pertanyaan). Pemilih utama tidak memakainya: di sana "banyak" adalah centang.
   */
  if (rinci && (bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK')) {
    const dasar = peran === 'FORM' ? 'Pilihan' : 'Pilihan ganda';
    return `${dasar} (${bentuk === 'PILIHAN_SATU' ? 'satu jawaban' : 'beberapa jawaban'})`;
  }
  if (peran === 'FORM') {
    if (bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK') return 'Pilihan';
    return LABEL_BENTUK[bentuk];
  }
  switch (bentuk) {
    case 'TEKS_SINGKAT':
      return 'Isian singkat';
    case 'TEKS_PANJANG':
      return 'Isian panjang';
    case 'PILIHAN_SATU':
    case 'PILIHAN_BANYAK':
      return 'Pilihan ganda';
    case 'TAUTAN':
      return peran === 'UJIAN' ? 'Link hasil kerja' : LABEL_BENTUK.TAUTAN;
    default:
      return LABEL_BENTUK[bentuk];
  }
}

/** Bentuk yang boleh membawa tautan bahan — hanya soal tes teknis, bukan judul. */
export function bisaBertautanBahan(peran: PeranForm, bentuk: BentukJawaban): boolean {
  return peran === 'UJIAN' && !adalahJudul(bentuk);
}

// ============================================================
// BULAN & TAHUN
// ============================================================

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/** Tahun yang diterima — jaring pengaman salah ketik, bukan aturan. */
export const TAHUN_BULAN_TAHUN = { dari: 1950, sampai: 2100 } as const;

/**
 * `"2024-03"` → sah atau tidak. Bulan & tahun disimpan apa adanya dalam bentuk
 * itu (bukan Date), alasan yang sama dengan TANGGAL: yang dijawab kandidat
 * bulan di kalendernya, bukan satu titik waktu.
 */
export function bulanTahunSah(teks: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(teks);
  if (!m) return false;
  const tahun = Number(m[1]);
  const bulan = Number(m[2]);
  return bulan >= 1 && bulan <= 12 && tahun >= TAHUN_BULAN_TAHUN.dari && tahun <= TAHUN_BULAN_TAHUN.sampai;
}

/** `"2024-03"` → "Maret 2024"; yang tidak sah dikembalikan apa adanya. */
export function tulisBulanTahun(teks: string): string {
  if (!bulanTahunSah(teks)) return teks;
  const [tahun, bulan] = teks.split('-');
  return `${NAMA_BULAN[Number(bulan) - 1]} ${tahun}`;
}

/**
 * Bentuk yang boleh punya kunci jawaban (20 Oktober 2026).
 *
 * Hanya yang jawabannya dipilih, bukan ditulis: kunci untuk jawaban tulisan
 * berarti mencocokkan huruf demi huruf, dan "benar 3 dari 5" yang lahir dari
 * situ menghukum ejaan, bukan jawaban.
 */
export function bisaBerkunci(bentuk: BentukJawaban): boolean {
  return bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK' || bentuk === 'YA_TIDAK';
}

/** Pilihan yang boleh jadi kunci — YA_TIDAK tidak menyimpan daftar pilihannya. */
export function pilihanKunci(p: { bentuk: BentukJawaban; pilihan: string[] }): string[] {
  return p.bentuk === 'YA_TIDAK' ? ['YA', 'TIDAK'] : p.pilihan;
}

/** Bentuk yang isinya tidak ada artinya tanpa daftar pilihan. */
export function butuhPilihan(bentuk: BentukJawaban): boolean {
  return bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK';
}

/**
 * Baris yang BUKAN pertanyaan — judul pemisah bagian.
 *
 * Dipakai di enam tempat (penomoran, pemeriksaan penerbitan, pemeriksaan
 * isian, layar kandidat, layar tinjauan HRD, penyusun form) dan sengaja satu
 * fungsi: `bentuk === 'JUDUL_BAGIAN'` yang ditulis ulang di enam tempat suatu
 * hari ada satu yang tertinggal, dan yang tertinggal itu akan meminta kandidat
 * "menjawab" sebuah judul.
 */
export function adalahJudul(bentuk: BentukJawaban): boolean {
  return bentuk === 'JUDUL_BAGIAN';
}

/**
 * Nomor tiap baris, dengan judul bagian DILEWATI (`null`).
 *
 * Satu tempat, dipakai layar kandidat, server, dan jendela tinjauan HRD.
 * Penomoran yang dihitung sendiri-sendiri di tiga tempat pasti menyimpang, dan
 * penyimpangannya muncul sebagai "pertanyaan 12 belum dijawab" yang menunjuk
 * kotak yang bertuliskan 11 — dari orang yang tidak bisa memperbaiki apa pun.
 */
export function nomorPertanyaan(daftar: { bentuk: BentukJawaban }[]): (number | null)[] {
  let n = 0;
  return daftar.map((p) => (adalahJudul(p.bentuk) ? null : ++n));
}

/** a, b, …, z, aa, ab, … — huruf pilihan di pesan WhatsApp. */
function hurufPilihan(i: number): string {
  let s = '';
  let n = i;
  do {
    s = String.fromCharCode(97 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
}

/**
 * Isi penanda `{{pertanyaan}}` pada prescreening lewat WhatsApp (20 Oktober
 * 2026, siang): soal dari pustaka prescreening lowongan jadi teks WA.
 *
 * - bernomor lewat `nomorPertanyaan()` — penomoran yang sama dengan layar
 *   lain, bukan penghitung kedua;
 * - judul bagian ditulis tebal ala WhatsApp (`*A. Pengalaman*`) dan tidak
 *   dinomori;
 * - soal berpilihan ditulis dengan pilihan a/b/c/… di baris sesudahnya.
 *   YA_TIDAK memakai "Ya" dan "Tidak".
 *
 * TIDAK menambah keterangan apa pun ("boleh lebih dari satu", "wajib") —
 * keputusan HRD: cara menjawabnya ditulis HRD sendiri di bunyi soal atau di
 * template. Teks polos, baris baru saja, tanpa HTML.
 */
export function teksPertanyaanWa(
  daftar: { label: string; bentuk: BentukJawaban; pilihan: string[] }[],
): string {
  const nomor = nomorPertanyaan(daftar);
  const blok: string[] = [];
  daftar.forEach((p, i) => {
    const label = p.label.trim();
    const n = nomor[i];
    if (n === null) {
      blok.push(`*${label}*`);
      return;
    }
    const pilihan = p.bentuk === 'YA_TIDAK' ? ['Ya', 'Tidak'] : butuhPilihan(p.bentuk) ? p.pilihan : [];
    const baris = [`${n}. ${label}`];
    if (pilihan.length > 0) {
      baris.push(pilihan.map((x, j) => `${hurufPilihan(j)}. ${x.trim()}`).join('  '));
    }
    blok.push(baris.join('\n'));
  });
  return blok.join('\n\n');
}

/**
 * Tulisan layar untuk tautan screening TANPA naskah ketentuan (28 Agu 2026).
 *
 * Bukan pelanggaran aturan "jangan mengarang teks": yang tidak boleh dikarang
 * adalah isi dokumen dan angka psikometri. Ini tulisan tombol dan judul
 * halaman — tanpa naskah, tidak ada `labelSetuju` yang bisa dibaca dari mana
 * pun, dan tombol tanpa tulisan tidak bisa ditekan siapa pun.
 *
 * Tulisannya sengaja **tidak menyiratkan persetujuan atas apa pun**: "Kirim
 * jawaban", bukan "Saya setuju". Di tautan ini kandidat memang tidak menyetujui
 * dokumen apa pun, dan tombol yang mengatakan sebaliknya membuat catatan
 * persetujuan yang tidak pernah terjadi.
 */
export const TANPA_NASKAH = {
  // T036: istilah yang sama dengan email & layar HRD.
  judul: 'Formulir prescreening',
  labelSetuju: 'Kirim jawaban',
  labelTolak: 'Saya tidak bersedia melanjutkan',
} as const;

// ============================================================
// RUPIAH
// ============================================================

/** Batas atas rupiah yang masuk akal — 999 miliar. Menahan salah ketik nol. */
export const BATAS_RUPIAH = 999_000_000_000;

/**
 * Membaca angka rupiah yang diketik orang jadi angka bulat.
 *
 * Menerima "15000000", "15.000.000", "15 000 000", dan "Rp 15.000.000".
 * Menolak yang berkoma, bernilai negatif, atau memuat huruf lain — rupiah
 * dalam gaji tidak pernah pecahan, dan "15jt" yang ditebak jadi 15.000.000
 * juga bisa ditebak jadi 15.
 *
 * Mengembalikan `null` kalau tidak terbaca. Tidak pernah menebak.
 */
/**
 * Peringatan untuk nominal rupiah yang terbaca terlalu kecil (review HRD
 * 9 Desember 2026): kotak rupiah formulir data diri membuang huruf selagi
 * diketik, jadi "5jt" tersimpan Rp 5 tanpa satu tanda pun. Ini PERINGATAN,
 * bukan penolakan — angkanya tetap boleh dikirim; batasnya cuma pemicu kalimat,
 * bukan aturan gaji.
 */
export const BATAS_RUPIAH_KECIL = 100_000;
export function peringatanRupiahKecil(n: number | null): string | null {
  if (n === null || n <= 0 || n >= BATAS_RUPIAH_KECIL) return null;
  return 'Angkanya kecil sekali. Tulis angka lengkap, mis. 5.000.000 — singkatan seperti "5jt" tidak terbaca.';
}

export function bacaRupiah(teks: string): number | null {
  const bersih = teks.trim().replace(/^Rp\.?\s*/i, '');
  if (bersih === '') return null;
  if (!/^[\d.\s]+$/.test(bersih)) return null;

  const angka = bersih.replace(/[.\s]/g, '');
  if (!/^\d+$/.test(angka)) return null;

  const nilai = Number(angka);
  if (!Number.isSafeInteger(nilai) || nilai > BATAS_RUPIAH) return null;
  return nilai;
}

/** "15000000" -> "Rp 15.000.000". Dipakai layar kandidat dan layar HRD. */
export function tulisRupiah(nilai: number): string {
  return 'Rp ' + nilai.toLocaleString('id-ID');
}

/**
 * Rupiah formulir data diri. ",00" (26 Nov 2026) DIBUANG 9 Desember 2026 atas
 * persetujuan HRD — rupiah di aplikasi ditulis satu cara: titik ribuan, tanpa
 * desimal. Fungsinya dipertahankan supaya pemanggilnya tetap satu tempat.
 */
export function tulisRupiahFormulir(nilai: number): string {
  return tulisRupiah(nilai);
}

/**
 * Satu jawaban sebagaimana dibaca orang — ringkasan "Periksa ulang" kandidat
 * DAN tampilan formulir data diri di layar HRD (26 Nov 2026). Satu penulis,
 * supaya yang dibaca HRD sama dengan yang diperiksa kandidat sebelum mengirim.
 */
export function tulisNilaiJawaban(bentuk: BentukJawaban, n: NilaiJawaban | undefined): string {
  if (n === null || n === undefined) return '—';
  if (Array.isArray(n)) return n.length ? n.join(', ') : '—';
  const t = n.trim();
  if (t === '') return '—';
  switch (bentuk) {
    case 'YA_TIDAK':
      return t === 'YA' ? 'Ya' : t === 'TIDAK' ? 'Tidak' : t;
    case 'PERSETUJUAN':
      return t === NILAI_SETUJU ? '✓ disetujui' : t;
    case 'TANGGAL': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
      return m ? `${Number(m[3])} ${NAMA_BULAN[Number(m[2]) - 1]} ${m[1]}` : t;
    }
    case 'BULAN_TAHUN':
      return tulisBulanTahun(t);
    case 'RUPIAH': {
      const a = bacaRupiah(t);
      return a === null ? t : tulisRupiahFormulir(a);
    }
    case 'RENTANG_RUPIAH': {
      const r = bacaRentangRupiah(t);
      return r ? `${tulisRupiahFormulir(r.dari)} – ${tulisRupiahFormulir(r.sampai)}` : t;
    }
    default:
      return t;
  }
}

/** Angka bulat → titik ribuan tanpa "Rp" ("15000000" → "15.000.000"); bukan angka = apa adanya. */
export function titikRibuan(digit: string): string {
  return /^\d+$/.test(digit) ? Number(digit).toLocaleString('id-ID') : digit;
}

/**
 * Membaca rentang rupiah `"<terendah>-<tertinggi>"`.
 *
 * Pemisahnya tanda hubung, dan itu tidak ambigu karena kedua sisinya hanya
 * boleh angka. Batas bawah yang lebih besar dari batas atas ditolak, bukan
 * ditukar diam-diam: kalau ditukar, kandidat yang keliru mengisi tidak pernah
 * tahu bahwa jawabannya berubah.
 */
export function bacaRentangRupiah(teks: string): { dari: number; sampai: number } | null {
  const bagian = teks.trim().split('-');
  if (bagian.length !== 2) return null;

  const dari = bacaRupiah(bagian[0]);
  const sampai = bacaRupiah(bagian[1]);
  if (dari === null || sampai === null) return null;
  if (dari > sampai) return null;

  return { dari, sampai };
}

/** Bentuk yang disimpan untuk `RENTANG_RUPIAH`. */
export function tulisRentangRupiah(dari: number, sampai: number): string {
  return `${dari}-${sampai}`;
}

/**
 * Susunan alamat email yang diterima.
 *
 * Sengaja longgar — satu `@`, ada titik di belakangnya, tanpa spasi. Aturan
 * email yang benar-benar lengkap (RFC 5322) menolak alamat yang sebenarnya
 * sah, dan yang ditolak di sini adalah orang yang tidak bisa memperbaiki
 * apa pun. Yang benar-benar membuktikan alamatnya hidup cuma surat yang
 * terkirim.
 */
export function emailSah(teks: string): boolean {
  const bersih = teks.trim();
  if (bersih.length > BATAS_EMAIL || /\s/.test(bersih)) return false;
  return /^[^@]+@[^@]+\.[^@.]+$/.test(bersih) && alamatEmailAman(bersih);
}

// ============================================================
// JENIS FORM
// ============================================================

/**
 * Jenis form yang bisa DISUSUN HRD.
 *
 * "Pertanyaan utama" tidak ada di sini dengan sengaja — lihat `ISIAN_BAKU` di
 * atas. Keempatnya selalu ikut di paling atas pada form apa pun, dan tidak bisa
 * dihapus, diubah urutannya, maupun disusun ulang HRD.
 */
/**
 * Satu jenis form, sebagaimana dibaca layar.
 *
 * Sejak 24 Agustus 2026 jenis form adalah DATA (tabel `screening_form_types`),
 * bukan enum. Sebabnya HRD perlu menambahnya sendiri lewat layar, dan nilai
 * enum Postgres hanya bisa ditambah lewat migrasi — artinya tiap jenis baru
 * menuntut orang yang bisa membuka terminal.
 */
export type JenisFormPilihan = {
  id: string;
  nama: string;
  keterangan: string | null;
  /** Bawaan aplikasi; tidak bisa dihapus. */
  bawaan: boolean;
};

export const BATAS_NAMA_JENIS = 60;

/**
 * Bentuk ternormalkan sebuah nama jenis, untuk mencegah jenis kembar.
 *
 * Hanya menyamakan besar-kecil huruf dan spasi berlebih — persis seperti
 * `slugPosisi()` pada daftar lowongan, dan dengan alasan yang sama. Perbedaan
 * yang lebih jauh ("Kompetensi" versus "Uji kompetensi") sengaja TIDAK
 * disatukan mesin: hanya orang yang tahu keduanya memang sama.
 */
export function slugJenisForm(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ').toLowerCase();
}

/**
 * Memeriksa nama jenis baru terhadap yang sudah ada.
 *
 * Murni — `sudahAda` diserahkan pemanggil — supaya bisa diuji `cek:screening`
 * tanpa database, dan supaya aturan yang sama dipakai layar DAN server.
 */
export function periksaNamaJenisForm(nama: string, sudahAda: string[]): Masalah[] {
  const masalah: Masalah[] = [];
  const bersih = nama.trim();

  if (bersih === '') {
    masalah.push({ pertanyaan: null, pesan: 'Nama jenis belum diisi.' });
    return masalah;
  }

  if (bersih.length > BATAS_NAMA_JENIS) {
    masalah.push({
      pertanyaan: null,
      pesan: `Nama jenis terlalu panjang (${bersih.length}). Batasnya ${BATAS_NAMA_JENIS} huruf.`,
    });
  }

  const slug = slugJenisForm(bersih);
  if (sudahAda.map(slugJenisForm).includes(slug)) {
    masalah.push({
      pertanyaan: null,
      pesan: `Jenis "${bersih}" sudah ada. Dua jenis yang namanya cuma beda besar-kecil huruf tidak bisa dibedakan siapa pun di daftar pilihan.`,
    });
  }

  return masalah;
}

// ============================================================
// PEMERIKSAAN
// ============================================================

export type PertanyaanDraf = {
  label: string;
  bentuk: BentukJawaban;
  hint?: string | null;
  pilihan: string[];
  /**
   * Kunci pilihan ganda, opsional. Kosong = tanpa kunci. Hanya untuk ditampilkan
   * ke HRD ("benar X dari Y") — tidak pernah menggugurkan, dan tidak pernah
   * dikirim ke halaman kandidat.
   */
  kunci: string[];
  wajib: boolean;
  /**
   * Tautan bahan soal tes teknis (M1). Opsional, hanya peran UJIAN, hanya
   * http/https. Tidak disebut = tidak ada — pemanggil lama tidak berubah.
   */
  tautanBahan?: string | null;
  /**
   * Kelompok berulang (M1b, K-J) — hanya pada JUDUL_BAGIAN formulir data diri.
   * Tidak disebut = kelompok biasa; pemanggil lama tidak berubah.
   */
  berulang?: boolean;
  maksBaris?: number | null;
  /**
   * "Tampil hanya jika…" (26 Nov 2026) — hanya formulir data diri. `pemicu` =
   * nomor urut (mulai 1) pertanyaan pemicu di form ini. Tidak disebut = selalu tampil.
   */
  syarat?: SyaratTersimpan | null;
  /** Judul bagian yang tidak memulai langkah baru (26 Nov 2026). */
  subBagian?: boolean;
  /** Petunjuk tampilan (26 Nov 2026) — hanya formulir data diri. Lihat `tata-isian.ts`. */
  tata?: Tata | null;
};

/** Bawaan & batas jumlah baris kelompok berulang (K-J). */
export const MAKS_BARIS_BAWAAN = 5;
export const BATAS_MAKS_BARIS = 20;

/**
 * Naskah perjanjian beserta tulisan kedua tombolnya.
 *
 * Terpisah dari `FormDraf` sejak 22 Agustus 2026, dan pemisahannya bukan
 * kerapian: satu lowongan memakai SATU naskah tapi boleh memakai BEBERAPA form.
 * Selama keduanya satu baris, memakai naskah yang sama untuk dua daftar
 * pertanyaan berarti menyalin naskahnya — dan salinan itu pasti menyimpang.
 */
export type NaskahDraf = {
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai?: string | null;
};

export type FormDraf = {
  judul: string;
  /**
   * Menunjuk satu baris `screening_form_types`. KOSONG untuk ujian tulis —
   * lihat catatan pada `ScreeningForm.jenisId` di skema.
   */
  jenisId: string | null;
  /**
   * Peran form: data diri, ujian tulis, atau prescreening (20 Oktober 2026 —
   * menggantikan boolean `ujian`).
   *
   * Ikut di draf karena aturan penerbitannya berbeda: hanya form data diri yang
   * menuntut jenis, bentuk jawaban ujian dibatasi `BENTUK_UJIAN`, dan kunci
   * jawaban hanya boleh di prescreening. Nilainya sendiri ditetapkan saat
   * barisnya dibuat dan TIDAK ikut disimpan lewat penyuntingan — form yang
   * berubah peran berpindah tab dan berpindah kotak pemetaan sendiri, dan
   * lowongan yang sudah memilihnya kehilangan pilihannya tanpa ada yang
   * menyebutkan ke mana perginya.
   */
  peran: PeranForm;
  /**
   * Petunjuk pengerjaan tes teknis, tampil sebelum soal (M1). Hanya peran
   * UJIAN; `rapikanDraf()` mengosongkannya untuk peran lain.
   */
  petunjuk?: string | null;
  pertanyaan: PertanyaanDraf[];
};

/** Batas petunjuk pengerjaan tes teknis. */
export const BATAS_PETUNJUK = 5000;

/** Satu masalah yang ditemukan. `pertanyaan` null berarti masalahnya di form. */
export type Masalah = {
  /** Nomor pertanyaan (mulai 1), atau null kalau bukan soal pertanyaan. */
  pertanyaan: number | null;
  pesan: string;
};

const BATAS_NASKAH = 20000;
/**
 * Batas jumlah baris satu form — pertanyaan beserta judul bagiannya.
 *
 * Dinaikkan dari 40 (27 Agustus 2026). Form kandidat Infarm yang sebenarnya
 * berisi sekitar 130 pertanyaan dalam sebelas bagian, dan batas lama menolak
 * form itu diterbitkan. Angkanya tetap ada sebagai jaring pengaman terhadap
 * salah tempel, bukan sebagai aturan psikometri.
 */
export const BATAS_PERTANYAAN = 250;

/**
 * Memeriksa form sebelum DITERBITKAN.
 *
 * Draf sengaja tidak diperiksa sekeras ini — HRD harus bisa menyimpan pekerjaan
 * setengah jadi dan melanjutkannya besok. Yang tidak boleh lewat adalah
 * penerbitan, karena sesudah itu kandidat yang menanggung akibatnya.
 *
 * Mengembalikan daftar masalah, kosong kalau bersih. Sengaja mengumpulkan
 * SEMUANYA, bukan berhenti di yang pertama: HRD yang harus menekan "terbitkan"
 * lima kali untuk menemukan lima kesalahan akan berhenti membaca pesannya.
 */
export function periksaNaskahTerbit(naskahDraf: NaskahDraf): Masalah[] {
  const masalah: Masalah[] = [];

  const judul = naskahDraf.judul.trim();
  if (judul === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Judul belum diisi. Judul dipakai untuk memilih naskah di Rincian lowongan.',
    });
  }

  const naskah = naskahDraf.naskah.trim();
  if (naskah === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Naskah perjanjian masih kosong. Isi naskah yang akan disetujui kandidat.',
    });
  } else if (naskah.length > BATAS_NASKAH) {
    masalah.push({
      pertanyaan: null,
      pesan: `Naskah perjanjian melebihi ${BATAS_NASKAH.toLocaleString('id-ID')} huruf.`,
    });
  }

  if (naskahDraf.labelSetuju.trim() === '') {
    masalah.push({ pertanyaan: null, pesan: 'Tulisan tombol persetujuan belum diisi.' });
  }
  if (naskahDraf.labelTolak.trim() === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Tulisan tombol menolak belum diisi. Pilihan yang cuma satu arah bukan persetujuan.',
    });
  }

  return masalah;
}

/**
 * Memeriksa satu form pertanyaan sebelum DITERBITKAN.
 *
 * Form yang pertanyaannya nol **ditolak**, berbeda dari keadaan sebelumnya. Dulu
 * form tanpa pertanyaan masih berarti sesuatu — isinya naskah perjanjian. Sejak
 * naskah pindah ke pustakanya sendiri, form tanpa pertanyaan tidak berisi apa
 * pun, dan yang memilihnya di halaman Lowongan akan mengira sudah menambahkan
 * pertanyaan.
 */
export function periksaFormTerbit(form: FormDraf): Masalah[] {
  const masalah: Masalah[] = [];

  const ujian = form.peran === 'UJIAN';
  const sebutan = ujian ? 'ujian' : form.peran === 'PRESCREENING' ? 'prescreening' : 'form';

  const judul = form.judul.trim();
  if (judul === '') {
    masalah.push({
      pertanyaan: null,
      pesan: `Judul belum diisi. Judul inilah yang dibaca HRD saat memilih ${sebutan}, dan yang dibaca kandidat sebagai kepala bagian.`,
    });
  }

  // Jenisnya hanya diperiksa "ada atau tidak" di sini. Apakah id-nya benar-benar
  // ada barisnya diperiksa database lewat foreign key — memeriksanya dua kali
  // berarti dua daftar jenis yang pasti menyimpang suatu hari.
  //
  // Ujian tulis dan prescreening TIDAK menuntutnya: "jenis" menjawab untuk apa
  // sebuah form disusun, dan keduanya sudah menjawabnya lewat perannya sendiri.
  if (form.peran === 'FORM' && (form.jenisId ?? '').trim() === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Jenis form belum dipilih. Jenis inilah yang menerangkan untuk apa form ini disusun saat dibaca enam bulan lagi.',
    });
  }

  if (form.pertanyaan.length === 0) {
    masalah.push({
      pertanyaan: null,
      pesan: ujian
        ? 'Belum ada satu soal pun.'
        : 'Belum ada satu pertanyaan pun.',
    });
  }

  // Kode tetap (tata.kode) unik per formulir: ringkasan merujuk isian lewat kode,
  // dan dua isian berkode sama membuat salah satunya tidak pernah terbaca.
  const ganda = kodeGanda(form.pertanyaan);
  if (ganda.length > 0) {
    masalah.push({ pertanyaan: null, pesan: `Kode isian dipakai lebih dari sekali: ${ganda.join(', ')}. Kode harus unik per formulir.` });
  }

  if (form.pertanyaan.length > BATAS_PERTANYAAN) {
    masalah.push({
      pertanyaan: null,
      pesan: `Terlalu banyak pertanyaan (${form.pertanyaan.length}). Batasnya ${BATAS_PERTANYAAN}.`,
    });
  }

  const petunjuk = (form.petunjuk ?? '').trim();
  if (petunjuk !== '' && !ujian) {
    masalah.push({ pertanyaan: null, pesan: 'Petunjuk pengerjaan hanya untuk tes teknis.' });
  } else if (petunjuk.length > BATAS_PETUNJUK) {
    masalah.push({
      pertanyaan: null,
      pesan: `Petunjuk pengerjaan melebihi ${BATAS_PETUNJUK.toLocaleString('id-ID')} huruf.`,
    });
  }

  // Pertanyaan yang bunyinya sama persis membuat jawabannya tidak bisa
  // dibedakan lagi saat dibaca HRD. Dibandingkan setelah huruf diturunkan,
  // karena beda besar-kecil huruf bukan beda pertanyaan.
  const terlihat = new Map<string, number>();

  const nomorBarisForm = nomorPertanyaan(form.pertanyaan);

  form.pertanyaan.forEach((p, i) => {
    const nomor = nomorBarisForm[i];
    const label = p.label.trim();

    if (!SEMUA_BENTUK.includes(p.bentuk)) {
      masalah.push({ pertanyaan: nomor, pesan: 'Bentuk jawabannya tidak dikenal.' });
      return;
    }

    // Tautan bahan (M1): hanya soal tes teknis, hanya alamat yang bisa dibuka.
    // Diperiksa di sini, bukan cuma disembunyikan kotaknya — tautan yang lolos
    // ke database tampil sebagai "Buka bahan soal" di halaman kandidat.
    const bahan = (p.tautanBahan ?? '').trim();
    if (bahan !== '') {
      if (!bisaBertautanBahan(form.peran, p.bentuk)) {
        masalah.push({ pertanyaan: nomor, pesan: 'Link bahan hanya bisa dipasang pada soal tes teknis.' });
      } else if (bahan.length > BATAS_TAUTAN || bacaTautan(bahan) === null) {
        masalah.push({
          pertanyaan: nomor,
          pesan: 'Link bahan belum bisa dibuka. Tempelkan alamat lengkapnya, mis. https://docs.google.com/… Satu link saja.',
        });
      }
    }

    // Ujian tulis hanya menerima bentuk yang kandidatnya MENULIS jawabannya.
    // Lihat catatan pada `BENTUK_UJIAN`. Diperiksa di sini, bukan cuma dengan
    // memperpendek daftar pilihan di layar: soal pilihan ganda yang masuk lewat
    // panggilan langsung ke API tampil sebagai soal biasa, dan yang menemukannya
    // kandidat yang sedang diuji.
    if (ujian && !BENTUK_UJIAN.includes(p.bentuk)) {
      masalah.push({
        pertanyaan: nomor,
        pesan: `“${LABEL_BENTUK[p.bentuk]}” tidak bisa dipakai di tes teknis. Yang bisa: ${BENTUK_UJIAN.map((b) => LABEL_BENTUK[b]).join(', ')}.`,
      });
      return;
    }

    // Kelompok berulang (K-J): hanya judul bagian formulir data diri, batas
    // baris yang masuk akal, dan minimal satu pertanyaan di dalamnya — kelompok
    // berulang kosong menggambar tombol "+ Tambah baris" yang tidak menambah
    // apa pun.
    if (p.berulang) {
      if (!adalahJudul(p.bentuk) || form.peran !== 'FORM') {
        masalah.push({ pertanyaan: nomor, pesan: 'Hanya judul bagian formulir data diri yang bisa dibuat berulang.' });
      } else {
        const maks = p.maksBaris ?? MAKS_BARIS_BAWAAN;
        if (!Number.isInteger(maks) || maks < 1 || maks > BATAS_MAKS_BARIS) {
          masalah.push({
            pertanyaan: null,
            pesan: `Bagian "${label || '(tanpa judul)'}": maksimal baris harus 1–${BATAS_MAKS_BARIS}.`,
          });
        }
        const sesudah = form.pertanyaan.slice(i + 1);
        const akhir = sesudah.findIndex((q) => adalahJudul(q.bentuk));
        const isi = akhir === -1 ? sesudah : sesudah.slice(0, akhir);
        if (isi.length === 0) {
          masalah.push({
            pertanyaan: null,
            pesan: `Bagian berulang "${label || '(tanpa judul)'}" belum punya pertanyaan.`,
          });
        }
      }
    }

    // Formulir data diri lengkap (26 Nov 2026): pernyataan, sub-bagian, dan
    // "tampil hanya jika…" — ketiganya hanya formulir data diri.
    if (p.bentuk === 'PERSETUJUAN' && form.peran !== 'FORM') {
      masalah.push({ pertanyaan: nomor, pesan: 'Pernyataan wajib-centang hanya untuk formulir data diri.' });
    }
    if (p.subBagian && (!adalahJudul(p.bentuk) || form.peran !== 'FORM')) {
      masalah.push({ pertanyaan: nomor, pesan: 'Hanya judul bagian formulir data diri yang bisa dijadikan sub-bagian.' });
    }
    const masalahSyarat = periksaSyaratDraf(form, i);
    if (masalahSyarat) {
      masalah.push({
        pertanyaan: nomor,
        pesan: adalahJudul(p.bentuk) ? `Bagian "${label || '(tanpa judul)'}": ${masalahSyarat}` : masalahSyarat,
      });
    }

    // Judul bagian diperiksa sendiri: yang berlaku untuknya cuma "ada
    // tulisannya". Judul yang berulang justru wajar — "Riwayat pekerjaan A"
    // dan "B" memang bersaudara, dan pada form panjang judul yang sama bisa
    // muncul dua kali dengan sengaja.
    if (adalahJudul(p.bentuk)) {
      if (label === '') {
        masalah.push({ pertanyaan: null, pesan: 'Ada judul bagian yang belum ditulis.' });
      }
      // Pemeriksaan pertanyaan kembar dimulai ulang tiap bagian. Pada form
      // panjang, "Nama perusahaan" memang muncul di Riwayat Pekerjaan A, B,
      // dan C — itu bukan salah salin, itu memang tiga pekerjaan. Yang tetap
      // tidak boleh dua pertanyaan berbunyi sama di SATU bagian: jawabannya
      // berjajar tanpa ada cara membedakannya.
      terlihat.clear();
      return;
    }

    if (label === '') {
      masalah.push({ pertanyaan: nomor, pesan: 'Pertanyaannya belum ditulis.' });
    } else {
      const kunci = label.toLowerCase().replace(/\s+/g, ' ');
      const sebelumnya = terlihat.get(kunci);
      if (sebelumnya) {
        masalah.push({
          pertanyaan: nomor,
          pesan: `Bunyinya sama dengan pertanyaan nomor ${sebelumnya}.`,
        });
      } else if (nomor !== null) {
        terlihat.set(kunci, nomor);
      }
    }

    if (butuhPilihan(p.bentuk)) {
      const bersih = p.pilihan.map((x) => x.trim()).filter((x) => x !== '');
      if (bersih.length < 2) {
        masalah.push({
          pertanyaan: nomor,
          pesan: 'Pertanyaan pilihan butuh minimal dua pilihan.',
        });
      }
      const unik = new Set(bersih.map((x) => x.toLowerCase()));
      if (unik.size !== bersih.length) {
        masalah.push({ pertanyaan: nomor, pesan: 'Ada pilihan yang tertulis dua kali.' });
      }
    } else if (p.pilihan.some((x) => x.trim() !== '')) {
      // Bukan kesalahan berat, tapi tetap disebut: pilihan yang tertinggal
      // setelah bentuknya diubah akan muncul lagi kalau bentuknya dikembalikan,
      // dan HRD mengira sudah menghapusnya.
      masalah.push({
        pertanyaan: nomor,
        pesan: `Bentuk "${LABEL_BENTUK[p.bentuk]}" tidak memakai daftar pilihan, tapi masih ada pilihan tersimpan.`,
      });
    }

    // Kunci jawaban (20 Oktober 2026). Opsional, dan hanya di prescreening:
    // form data diri tidak punya jawaban "benar", dan pilihan ganda tes teknis
    // memang TANPA kunci (K-H, 24 Oktober 2026).
    const kunci = (p.kunci ?? []).map((x) => x.trim()).filter((x) => x !== '');
    if (kunci.length > 0) {
      if (form.peran !== 'PRESCREENING') {
        masalah.push({
          pertanyaan: nomor,
          pesan: 'Kunci jawaban hanya bisa dipasang pada prescreening.',
        });
      } else if (!bisaBerkunci(p.bentuk)) {
        masalah.push({
          pertanyaan: nomor,
          pesan: `“${LABEL_BENTUK[p.bentuk]}” tidak bisa diberi kunci. Kunci hanya untuk pilihan satu, pilihan banyak, dan Ya/Tidak.`,
        });
      } else {
        // Kunci yang tidak ada di daftar pilihannya membuat soal itu mustahil
        // dijawab benar oleh siapa pun — tanpa satu pun error.
        const sah = pilihanKunci(p);
        const asing = kunci.filter((k) => !sah.includes(k));
        if (asing.length > 0) {
          masalah.push({
            pertanyaan: nomor,
            pesan: `Kunci “${asing.join('”, “')}” tidak ada di daftar pilihan.`,
          });
        }
        if (p.bentuk !== 'PILIHAN_BANYAK' && kunci.length > 1) {
          masalah.push({ pertanyaan: nomor, pesan: 'Soal pilihan satu hanya boleh punya satu kunci.' });
        }
      }
    }
  });

  return masalah;
}

/**
 * Nilai yang boleh dipakai syarat untuk satu pemicu — Ya/Tidak menyimpan "YA"/"TIDAK".
 */
export function nilaiPemicu(p: { bentuk: BentukJawaban; pilihan: string[] }): string[] {
  return p.bentuk === 'YA_TIDAK' ? [...NILAI_YA_TIDAK] : p.pilihan.map((x) => x.trim()).filter((x) => x !== '');
}

/** Id judul kelompok berulang tiap baris DRAF (indeks), null kalau di luar kelompok. */
export function kelompokDraf(daftar: { bentuk: BentukJawaban; berulang?: boolean }[]): (number | null)[] {
  let aktif: number | null = null;
  return daftar.map((p, i) => {
    if (adalahJudul(p.bentuk)) {
      aktif = p.berulang ? i : null;
      return null;
    }
    return aktif;
  });
}

/**
 * Masalah syarat satu baris draf (indeks `i`), atau null. Satu aturan untuk
 * penyunting (kotak "Tampil hanya jika…") dan penerbitan.
 */
export function periksaSyaratDraf(form: FormDraf, i: number): string | null {
  const p = form.pertanyaan[i];
  const s = p?.syarat;
  if (!s) return null;
  if (form.peran !== 'FORM') return '"Tampil hanya jika" hanya untuk formulir data diri.';
  if (adalahJudul(p.bentuk) && !p.subBagian) {
    return '"Tampil hanya jika" pada judul hanya bisa untuk sub-bagian (judul yang tidak memulai langkah baru).';
  }
  const ip = s.pemicu - 1;
  if (!Number.isInteger(s.pemicu) || ip < 0 || ip >= i) {
    return '"Tampil hanya jika" harus menunjuk pertanyaan yang letaknya SEBELUM pertanyaan ini.';
  }
  const pemicu = form.pertanyaan[ip];
  if (!bisaJadiPemicu(pemicu.bentuk)) return 'Pemicu "tampil hanya jika" harus pertanyaan Ya/Tidak atau pilihan.';
  const nilai = (s.nilai ?? []).map((x) => x.trim()).filter((x) => x !== '');
  if (nilai.length === 0) return '"Tampil hanya jika" belum memilih jawaban pemicunya.';
  const sah = nilaiPemicu(pemicu);
  const asing = nilai.filter((x) => !sah.includes(x));
  if (asing.length > 0) return `Jawaban pemicu "${asing.join('", "')}" tidak ada di pilihan pertanyaan pemicunya.`;
  const grup = kelompokDraf(form.pertanyaan);
  if (grup[ip] !== null && grup[ip] !== grup[i]) {
    return 'Pemicu di dalam bagian berulang hanya bisa dipakai pertanyaan di bagian berulang yang sama.';
  }
  return null;
}

/**
 * Hasil pilihan ganda satu kiriman — "benar X dari Y" (20 Oktober 2026).
 *
 * **Hanya bacaan untuk HRD. Tidak pernah dipakai menggugurkan siapa pun**, dan
 * tidak ada perhitungan lain yang memakainya. Soal tanpa kunci tidak ikut
 * dihitung sama sekali, jadi `dari` = jumlah soal BERKUNCI, bukan jumlah soal.
 *
 * PILIHAN_BANYAK benar hanya kalau himpunan jawabannya SAMA PERSIS dengan
 * kuncinya — aturan yang sama dengan soal berkunci ganda CFIT. Setengah benar
 * tidak ada.
 *
 * Soal berkunci yang tidak dijawab dihitung salah: ia ada di penyebut, dan
 * menghilangkannya membuat orang yang melewati soal sulit tampak lebih baik
 * daripada yang mencoba lalu keliru.
 */
export function nilaiPilihanGanda(
  pertanyaan: { id: string; bentuk: BentukJawaban; kunci: string[] }[],
  jawaban: { questionId: string; nilai: unknown }[],
): { benar: number; dari: number; perSoal: Map<string, boolean> } {
  const perSoal = new Map<string, boolean>();
  const nilaiPer = new Map(jawaban.map((j) => [j.questionId, j.nilai]));
  let benar = 0;
  let dari = 0;
  for (const p of pertanyaan) {
    const kunci = p.kunci.filter((k) => k.trim() !== '');
    if (kunci.length === 0 || !bisaBerkunci(p.bentuk)) continue;
    dari += 1;
    const nilai = nilaiPer.get(p.id);
    const dipilih = Array.isArray(nilai)
      ? nilai.filter((x): x is string => typeof x === 'string')
      : typeof nilai === 'string' && nilai !== ''
        ? [nilai]
        : [];
    const cocok =
      dipilih.length === kunci.length && kunci.every((k) => dipilih.includes(k));
    perSoal.set(p.id, cocok);
    if (cocok) benar += 1;
  }
  return { benar, dari, perSoal };
}

/**
 * Rapikan draf sebelum disimpan.
 *
 * Yang dibuang hanya yang jelas sampah: spasi di ujung, pilihan kosong, dan
 * daftar pilihan pada bentuk yang tidak memakainya. Pertanyaan yang labelnya
 * masih kosong TIDAK dibuang — HRD mungkin sedang menyusunnya, dan menghapus
 * baris yang sedang diketik orang adalah cara tercepat membuat orang berhenti
 * memakai satu halaman.
 */
export function rapikanNaskah(naskahDraf: NaskahDraf): NaskahDraf {
  return {
    judul: naskahDraf.judul.trim(),
    naskah: naskahDraf.naskah.replace(/\r\n/g, '\n').trimEnd(),
    labelSetuju: naskahDraf.labelSetuju.trim(),
    labelTolak: naskahDraf.labelTolak.trim(),
    pesanSelesai: naskahDraf.pesanSelesai?.trim() || null,
  };
}

export function rapikanDraf(form: FormDraf): FormDraf {
  return {
    judul: form.judul.trim(),
    // Ujian & prescreening tidak pernah menyimpan jenis, walau pemanggilnya
    // terlanjur mengirimkannya. Jenis yang menempel di sana akan tampil sebagai
    // lencana di daftar form — di tab yang sama sekali tidak menampilkannya.
    jenisId: form.peran === 'FORM' ? form.jenisId : null,
    peran: form.peran,
    // Petunjuk hanya milik tes teknis; peran lain tidak punya tempat
    // menampilkannya, jadi yang tertinggal di sana tidak pernah terbaca.
    petunjuk: form.peran === 'UJIAN' ? form.petunjuk?.replace(/\r\n/g, '\n').trim() || null : null,
    pertanyaan: form.pertanyaan.map((p) => ({
      label: p.label.trim(),
      bentuk: p.bentuk,
      hint: p.hint?.trim() || null,
      pilihan: butuhPilihan(p.bentuk)
        ? p.pilihan.map((x) => x.trim()).filter((x) => x !== '')
        : [],
      // Kunci dibuang di luar prescreening dan pada bentuk yang tidak bisa
      // berkunci — yang tertinggal tidak terlihat di layar mana pun, tapi
      // muncul lagi sebagai "benar X dari Y" kalau bentuknya dikembalikan.
      kunci:
        form.peran === 'PRESCREENING' && bisaBerkunci(p.bentuk)
          ? [...new Set((p.kunci ?? []).map((x) => x.trim()).filter((x) => x !== ''))]
          : [],
      // Judul bagian tidak pernah wajib, dan itu dipaksakan di sini — bukan
      // sekadar disembunyikan tombolnya di layar. Judul bertanda wajib yang
      // lolos ke database tidak memunculkan error; ia cuma membuat form itu
      // tidak bisa dikirim siapa pun, dan yang menemukannya kandidat.
      // Pernyataan wajib-centang selalu wajib — pernyataan yang boleh dilewati
      // tidak menyatakan apa pun.
      wajib: adalahJudul(p.bentuk) ? false : p.bentuk === 'PERSETUJUAN' ? true : p.wajib,
      // Tautan bahan: dilengkapi awalannya kalau terbaca, dibiarkan apa adanya
      // kalau tidak — supaya pemeriksa penerbitan yang menyebutnya, bukan
      // hilang diam-diam saat draf disimpan.
      tautanBahan: bisaBertautanBahan(form.peran, p.bentuk)
        ? (() => {
            const t = (p.tautanBahan ?? '').trim();
            return t === '' ? null : (bacaTautan(t) ?? t);
          })()
        : null,
      // Kelompok berulang hanya milik judul bagian formulir data diri.
      ...(() => {
        const boleh = form.peran === 'FORM' && adalahJudul(p.bentuk) && p.berulang === true;
        return {
          berulang: boleh,
          maksBaris: boleh ? (p.maksBaris ?? MAKS_BARIS_BAWAAN) : null,
        };
      })(),
      // "Tampil hanya jika…" & sub-bagian (26 Nov 2026) — hanya formulir data
      // diri. Syarat yang setengah jadi DIBIARKAN (pemeriksa terbit yang
      // menyebutnya), kecuali di peran lain: di sana tidak ada tempat menampilkannya.
      syarat:
        form.peran === 'FORM' && p.syarat
          ? {
              pemicu: p.syarat.pemicu,
              cara: p.syarat.cara === 'TIDAK_SAMA' ? 'TIDAK_SAMA' : 'SAMA',
              nilai: [...new Set((p.syarat.nilai ?? []).map((x) => x.trim()).filter((x) => x !== ''))],
            }
          : null,
      subBagian: form.peran === 'FORM' && adalahJudul(p.bentuk) && p.subBagian === true,
      // Petunjuk tampilan hanya milik formulir data diri; yang rusak = kosong.
      tata: form.peran === 'FORM' ? bacaTata(p.tata) : null,
    })),
  };
}

// ============================================================
// KELOMPOK BERULANG & LANGKAH (M1b, 24 Oktober 2026)
// ============================================================

/**
 * Pertanyaan yang termasuk kelompok berulang: id judul → anggota & batas.
 * SATU pembaca untuk halaman kandidat, pemeriksa isian, dan layar tinjauan —
 * batas kelompok (judul berikutnya) yang dihitung sendiri-sendiri pasti
 * menyimpang di satu tempat.
 */
export function kelompokBerulang(
  daftar: { id: string; bentuk: BentukJawaban; berulang?: boolean | null; maksBaris?: number | null }[],
): Map<string, { maks: number; anggota: string[] }> {
  const hasil = new Map<string, { maks: number; anggota: string[] }>();
  let aktif: { maks: number; anggota: string[] } | null = null;
  for (const p of daftar) {
    if (adalahJudul(p.bentuk)) {
      aktif = p.berulang ? { maks: p.maksBaris ?? MAKS_BARIS_BAWAAN, anggota: [] } : null;
      if (aktif) hasil.set(p.id, aktif);
      continue;
    }
    if (aktif) aktif.anggota.push(p.id);
  }
  return hasil;
}

/**
 * Langkah formulir data diri (K-I): satu langkah = satu kelompok, dipotong di
 * setiap JUDUL_BAGIAN. Pertanyaan sebelum judul pertama ikut langkah pertama
 * bersama isian baku ("Identitas"). Indeks menunjuk daftar pertanyaan rata.
 */
export function langkahForm(daftar: { bentuk: BentukJawaban; label: string; subBagian?: boolean }[]): {
  judul: string | null;
  dari: number;
  sampai: number;
}[] {
  const langkah: { judul: string | null; dari: number; sampai: number }[] = [{ judul: null, dari: 0, sampai: 0 }];
  daftar.forEach((p, i) => {
    // Sub-bagian (26 Nov 2026) tetap di langkah yang sama — judul lama selalu
    // `subBagian` false, jadi langkah formulir lama tidak berubah.
    if (adalahJudul(p.bentuk) && !p.subBagian) {
      langkah[langkah.length - 1].sampai = i;
      langkah.push({ judul: p.label.trim() || null, dari: i, sampai: i });
    }
  });
  langkah[langkah.length - 1].sampai = daftar.length;
  return langkah;
}

// ============================================================
// JAWABAN KANDIDAT
// ============================================================

/**
 * Pemeriksaan di bawah ini berjalan di layar kandidat DAN di server, sengaja
 * dua kali.
 *
 * Yang di layar menunjukkan masalahnya sebelum tombol ditekan. Yang di server
 * yang benar-benar menjaga: panggilan langsung ke API tidak melewati tombol
 * mana pun, dan jawaban yang lolos ke database dalam bentuk yang tidak dikenal
 * tidak memunculkan error — ia hanya tampil sebagai kotak kosong saat HRD
 * membacanya berminggu-minggu kemudian, tanpa cara memulihkannya.
 *
 * Murni, seperti sisa berkas ini, jadi `npm run cek:screening` bisa mengujinya.
 */

export const BATAS_TEKS_SINGKAT = 500;
export const BATAS_TAUTAN = 500;
export const BATAS_TEKS_PANJANG = 5000;
export const BATAS_ALASAN_TOLAK = 2000;
export const BATAS_NAMA = 200;
export const BATAS_EMAIL = 254;

/** Bentuk pertanyaan yang sudah terbit, sebagaimana dibaca halaman kandidat. */
export type PertanyaanTerbit = {
  id: string;
  label: string;
  bentuk: BentukJawaban;
  pilihan: string[];
  wajib: boolean;
  /** Kelompok berulang (K-J) — hanya pada judul bagian formulir data diri. */
  berulang?: boolean;
  maksBaris?: number | null;
  /** "Tampil hanya jika…" — pemicunya sudah berupa id (`syaratPerId`). */
  syarat?: SyaratTampil | null;
  /** Judul bagian yang tidak memulai langkah baru. */
  subBagian?: boolean;
  /** Keterangan pertanyaan. */
  hint?: string | null;
  /** Petunjuk tampilan & pemeriksaan khusus (mis. KTP 16 angka). */
  tata?: Tata | null;
};

/**
 * Satu jawaban. Daftar untuk PILIHAN_BANYAK, teks untuk sisanya.
 *
 * Tanggal disimpan sebagai teks `YYYY-MM-DD`, bukan Date: yang dijawab kandidat
 * adalah tanggal di kalendernya, bukan satu titik waktu. Mengubahnya jadi Date
 * menempelkan jam dan zona waktu yang tidak pernah dia sebutkan, dan
 * "1 Agustus" bisa berbalik jadi 31 Juli saat dibaca di zona lain.
 */
export type NilaiJawaban = string | string[] | null;

/**
 * Satu jawaban tersimpan. Pertanyaan biasa: `{ questionId, nilai }`.
 *
 * Kelompok berulang (K-J, 24 Oktober 2026): SATU entri ber-id JUDUL bagiannya,
 * `nilai: null`, dan `baris` = daftar baris, tiap baris daftar jawaban biasa.
 * Pertanyaan di dalam kelompok berulang tidak punya entri datar. Jawaban lama
 * dan kelompok biasa tetap berbentuk datar — versi form dibekukan per tautan,
 * jadi kiriman lama selalu dibaca dengan versi tanpa kelompok berulang.
 */
export type JawabanSatu = { questionId: string; nilai: NilaiJawaban };
export type JawabanKandidat = JawabanSatu & { baris?: JawabanSatu[][] };

export type IsianKandidat = {
  nama: string;
  email: string;
  jabatan: string;
  posisi: string;
  /** Nomor WhatsApp — hanya formulir data diri (K-K). */
  telepon?: string;
  jawaban: JawabanKandidat[];
};

/**
 * Pilihan jenjang jabatan & posisi yang tersedia, diambil dari daftar lowongan.
 *
 * BOLEH KOSONG, dan halaman kandidat memperingatkannya. Form bisa terbit
 * sebelum HRD memecah daftar lowongan jadi jenjang + posisi — kalau kosong
 * dianggap kesalahan kandidat, yang menanggungnya orang yang tidak bisa berbuat
 * apa-apa.
 */
export type PilihanLowongan = { jabatan: string[]; posisi: string[] };

export type MasalahIsian = {
  /** Kunci isian baku yang bermasalah, atau null kalau soal pertanyaan. */
  kunci: string | null;
  /** Nomor pertanyaan (mulai 1), atau null. */
  nomor: number | null;
  pesan: string;
};

/**
 * Cukup untuk menangkap salah ketik yang sesungguhnya (spasi, koma, domain
 * tanpa titik) tanpa berpura-pura tahu alamat mana yang benar-benar ada.
 * Menolak alamat yang sah karena polanya tidak biasa jauh lebih merugikan
 * daripada menerima alamat yang nanti gagal terkirim — kegagalan kirim tercatat
 * dan bisa ditindaklanjuti, penolakan di layar tidak.
 */
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function kosong(nilai: NilaiJawaban): boolean {
  if (nilai === null) return true;
  if (Array.isArray(nilai)) return nilai.length === 0;
  return nilai.trim() === '';
}

function tanggalSah(teks: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) return false;
  const [y, m, d] = teks.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  // Menolak 31 Februari: dibangun lalu dibandingkan kembali, karena Date
  // menggulung tanggal yang tidak ada ke bulan berikutnya tanpa mengeluh.
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/**
 * Membuang pemisah ribuan sebelum angka diperiksa.
 *
 * Ekspektasi gaji ditulis orang dengan cara yang berbeda-beda — 8.500.000,
 * 8 500 000, atau 8500000 — dan ketiganya menyebut angka yang sama. Menolak dua
 * di antaranya hanya memindahkan pekerjaan merapikan format ke orang yang
 * sedang dinilai.
 */
function tanpaPemisahRibuan(teks: string): string {
  return teks.replace(/[.\s](?=\d{3}(?:\D|$))/g, '');
}

/**
 * Tautan portofolio yang bisa benar-benar dibuka HRD.
 *
 * Yang diterima hanya `http://` dan `https://`. Bentuk lain — `javascript:`,
 * `data:`, `file:` — ditolak, dan itu bukan kehati-hatian yang berlebihan:
 * jawaban ini ditampilkan sebagai tautan yang bisa diklik di layar HRD, dan
 * `javascript:` yang diklik di sana berjalan di halaman yang sudah login.
 *
 * Alamat tanpa awalan (`github.com/nama`) DITERIMA dan dilengkapi jadi
 * `https://` saat ditampilkan. Menolaknya berarti memindahkan pekerjaan
 * mengetik "https://" ke orang yang sedang dinilai, padahal maksudnya sudah
 * jelas. Yang tidak dilakukan: menebak apa pun selain awalannya.
 */
export function bacaTautan(teks: string): string | null {
  const bersih = teks.trim();
  if (bersih === '' || /\s/.test(bersih)) return null;

  const berawalan = /^https?:\/\//i.test(bersih) ? bersih : `https://${bersih}`;

  let url: URL;
  try {
    url = new URL(berawalan);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  // Nama host harus punya titik. Tanpa ini, "portofolio" apa adanya lolos
  // sebagai https://portofolio — tautan yang tidak mengarah ke mana pun.
  if (!url.hostname.includes('.') || url.hostname.endsWith('.')) return null;

  return url.toString();
}

export function periksaIsianKandidat(
  pertanyaan: PertanyaanTerbit[],
  isianMentah: IsianKandidat,
  pilihan: PilihanLowongan,
  /** Formulir data diri: nomor WhatsApp wajib & diperiksa (K-K). */
  opsi: { telepon?: boolean } = {},
): MasalahIsian[] {
  const masalah: MasalahIsian[] = [];

  // "Tampil hanya jika…" (26 Nov 2026): jawaban pertanyaan yang tersembunyi
  // dibuang lebih dulu, dan yang tersembunyi tidak diperiksa sama sekali (tidak
  // wajib). Form tanpa syarat: tidak ada yang berubah.
  const isian: IsianKandidat = { ...isianMentah, jawaban: bersihkanTersembunyi(pertanyaan, isianMentah.jawaban) };
  const tampil = tampilDatar(
    pertanyaan,
    new Map(isian.jawaban.filter((j) => j.baris === undefined).map((j) => [j.questionId, j.nilai])),
  );

  if (opsi.telepon) {
    const t = (isian.telepon ?? '').trim();
    if (t === '') {
      masalah.push({ kunci: 'telepon', nomor: null, pesan: 'Nomor WhatsApp belum diisi.' });
    } else {
      const n = bacaNomor(t);
      if (!n.ok) masalah.push({ kunci: 'telepon', nomor: null, pesan: n.alasan });
    }
  }

  const nama = isian.nama.trim();
  if (nama === '') {
    masalah.push({ kunci: 'nama', nomor: null, pesan: 'Nama lengkap belum diisi.' });
  } else if (nama.length > BATAS_NAMA) {
    masalah.push({ kunci: 'nama', nomor: null, pesan: 'Nama terlalu panjang.' });
  }

  const email = isian.email.trim();
  if (email === '') {
    masalah.push({ kunci: 'email', nomor: null, pesan: 'Alamat email belum diisi.' });
  } else if (email.length > BATAS_EMAIL || !POLA_EMAIL.test(email) || !alamatEmailAman(email)) {
    masalah.push({
      kunci: 'email',
      nomor: null,
      pesan: 'Alamat email belum benar. Periksa lagi penulisannya.',
    });
  }

  // Jenjang & posisi hanya diwajibkan kalau daftarnya memang ada isinya.
  // Mewajibkan pilihan dari daftar kosong berarti menutup form untuk semua
  // orang, dan yang bisa membukanya kembali cuma HRD.
  const baku = [
    { kunci: 'jabatan', nilai: isian.jabatan.trim(), daftar: pilihan.jabatan, sebutan: 'Jenjang jabatan' },
    { kunci: 'posisi', nilai: isian.posisi.trim(), daftar: pilihan.posisi, sebutan: 'Posisi' },
  ];

  for (const b of baku) {
    if (b.daftar.length === 0) continue;
    if (b.nilai === '') {
      masalah.push({ kunci: b.kunci, nomor: null, pesan: b.sebutan + ' belum dipilih.' });
    } else if (!b.daftar.includes(b.nilai)) {
      masalah.push({
        kunci: b.kunci,
        nomor: null,
        pesan: b.sebutan + ' "' + b.nilai + '" tidak ada di daftar lowongan.',
      });
    }
  }

  // Judul bagian tidak ikut dinomori — lihat `nomorPertanyaan()`.
  const nomorBaris = nomorPertanyaan(pertanyaan);
  const nomorPer = new Map<string, number | null>();
  pertanyaan.forEach((p, i) => nomorPer.set(p.id, nomorBaris[i]));

  const kelompok = kelompokBerulang(pertanyaan);
  const dalamKelompok = new Map<string, string>();
  for (const [judulId, k] of kelompok) for (const id of k.anggota) dalamKelompok.set(id, judulId);

  const terjawab = new Set<string>();
  for (const j of isian.jawaban) {
    const nomor = nomorPer.get(j.questionId);
    if (j.baris !== undefined && !kelompok.has(j.questionId)) {
      masalah.push({ kunci: null, nomor: null, pesan: 'Ada jawaban berbaris untuk bagian yang tidak berulang.' });
      continue;
    }
    if (dalamKelompok.has(j.questionId)) {
      masalah.push({ kunci: null, nomor: nomor ?? null, pesan: 'Jawaban bagian berulang harus dikirim per baris.' });
      continue;
    }
    if (nomor === undefined) {
      masalah.push({
        kunci: null,
        nomor: null,
        pesan: 'Ada jawaban untuk pertanyaan yang tidak ada di form ini.',
      });
      continue;
    }
    if (terjawab.has(j.questionId)) {
      masalah.push({ kunci: null, nomor, pesan: 'Terkirim dua kali dengan jawaban berbeda.' });
    }
    terjawab.add(j.questionId);
  }

  const jawabanPer = new Map(isian.jawaban.map((j) => [j.questionId, j.nilai]));
  const barisPer = new Map(isian.jawaban.filter((j) => j.baris !== undefined).map((j) => [j.questionId, j.baris ?? []]));
  const indeksPer = new Map(pertanyaan.map((p, i) => [p.id, i]));

  // Kelompok berulang: tiap baris diperiksa dengan aturan pertanyaan biasa.
  for (const [judulId, k] of kelompok) {
    if (!tampil.has(judulId)) continue;
    const baris = barisPer.get(judulId) ?? [];
    const anggota = k.anggota.map((id) => pertanyaan[indeksPer.get(id)!]);
    const nomorPertama = nomorPer.get(k.anggota[0]) ?? null;
    if (baris.length > k.maks) {
      masalah.push({ kunci: null, nomor: nomorPertama, pesan: `Paling banyak ${k.maks} baris.` });
    }
    // `bolehKosong`: nol kartu sah walau isiannya wajib (Saudara, Anak, Pelatihan) —
    // wajibnya berlaku untuk kartu yang DITAMBAH.
    const judulK = pertanyaan[indeksPer.get(judulId)!];
    if (baris.length === 0 && anggota.some((p) => p.wajib) && !judulK?.tata?.bolehKosong) {
      masalah.push({ kunci: null, nomor: nomorPertama, pesan: 'Isi minimal satu baris.' });
    }
    baris.slice(0, k.maks).forEach((isiBaris, b) => {
      const per = new Map(isiBaris.map((j) => [j.questionId, j.nilai]));
      for (const j of isiBaris) {
        if (!k.anggota.includes(j.questionId)) {
          masalah.push({ kunci: null, nomor: nomorPertama, pesan: `Baris ${b + 1}: ada jawaban di luar bagian ini.` });
        }
      }
      const terlihat = tampilBaris(anggota, per, tampil);
      for (const p of anggota) {
        if (!terlihat.has(p.id)) continue;
        periksaSatuJawaban(p, per.get(p.id) ?? null, (pesan) =>
          masalah.push({ kunci: null, nomor: nomorPer.get(p.id) ?? null, pesan: `Baris ${b + 1}: ${pesan}` }),
        );
      }
    });
  }

  pertanyaan.forEach((p, i) => {
    const nomor = nomorBaris[i];
    const nilai = jawabanPer.get(p.id) ?? null;
    const tulis = (pesan: string) => masalah.push({ kunci: null, nomor, pesan });
    if (dalamKelompok.has(p.id)) return;
    if (!tampil.has(p.id)) return;

    // Judul bagian tidak punya kotak isian di layar, jadi jawaban untuknya
    // hanya bisa datang dari panggilan langsung ke API. `wajib` diabaikan di
    // sini dengan sengaja: kalau ikut diperiksa, satu judul yang tertinggal
    // bertanda wajib membuat SELURUH form tidak bisa dikirim siapa pun, dan
    // yang menemukannya kandidat yang tidak bisa memperbaiki apa-apa.
    if (adalahJudul(p.bentuk)) {
      if (!kosong(nilai)) tulis('Ini judul bagian, bukan pertanyaan.');
      return;
    }
    periksaSatuJawaban(p, nilai, tulis);
  });

  return masalah;
}

/**
 * Isian Nomor KTP (26 Nov 2026): teks singkat bertanda `tata.format = 'ktp'` —
 * DATA, bukan tebakan dari bunyi atau keterangan pertanyaan. Formulir lama
 * (tanpa tata) tidak berubah perilakunya.
 */
export function minta16Angka(p: { bentuk: BentukJawaban; tata?: Tata | null }): boolean {
  return p.bentuk === 'TEKS_SINGKAT' && p.tata?.format === 'ktp';
}

/** Aturan satu jawaban satu pertanyaan — dipakai pertanyaan biasa DAN tiap baris kelompok berulang. */
function periksaSatuJawaban(p: PertanyaanTerbit, nilai: NilaiJawaban, tulis: (pesan: string) => void): void {
  {
    if (kosong(nilai)) {
      if (p.wajib) tulis(p.bentuk === 'PERSETUJUAN' ? 'Mohon centang pernyataan ini.' : 'Belum dijawab.');
      return;
    }
    // Sudah dipastikan tidak kosong di atas; ditegaskan supaya pemeriksa tipe
    // ikut mengetahuinya.
    if (nilai === null) return;

    const banyak = p.bentuk === 'PILIHAN_BANYAK';
    if (Array.isArray(nilai) !== banyak) {
      tulis(
        banyak
          ? 'Pertanyaan ini bisa dijawab lebih dari satu, tapi jawabannya bukan daftar.'
          : 'Pertanyaan ini hanya boleh satu jawaban.',
      );
      return;
    }

    if (Array.isArray(nilai)) {
      const bersih = nilai.map((x) => x.trim());
      const asing = bersih.filter((x) => !p.pilihan.includes(x));
      if (asing.length > 0) tulis('Pilihan tidak dikenal: ' + asing.join(', ') + '.');
      if (new Set(bersih).size !== bersih.length) tulis('Ada pilihan yang terkirim dua kali.');
      return;
    }

    const teks = nilai.trim();

    switch (p.bentuk) {
      case 'TEKS_SINGKAT':
        if (teks.length > BATAS_TEKS_SINGKAT) tulis('Jawabannya terlalu panjang.');
        else if (minta16Angka(p)) {
          const angka = teks.replace(/[\s.-]/g, '');
          if (!/^\d+$/.test(angka)) tulis('Nomor KTP hanya berisi angka.');
          else if (angka.length !== 16) {
            tulis(`Nomor KTP terdiri dari 16 angka. Yang terisi baru ${angka.length} angka — mohon periksa kembali.`);
          }
        }
        break;
      case 'TEKS_PANJANG':
        if (teks.length > BATAS_TEKS_PANJANG) tulis('Jawabannya terlalu panjang.');
        break;
      case 'ANGKA':
        if (!/^-?\d+(?:[.,]\d+)?$/.test(tanpaPemisahRibuan(teks))) tulis('Harus berupa angka.');
        break;
      case 'TANGGAL':
        if (!tanggalSah(teks)) tulis('Tanggalnya belum benar.');
        break;
      case 'BULAN_TAHUN':
        if (!bulanTahunSah(teks)) tulis('Pilih bulan dan tahunnya.');
        break;
      case 'YA_TIDAK':
        if (teks !== 'YA' && teks !== 'TIDAK') tulis('Jawabannya harus Ya atau Tidak.');
        break;
      case 'PERSETUJUAN':
        if (teks !== NILAI_SETUJU) tulis('Mohon centang pernyataan ini.');
        break;
      case 'PILIHAN_SATU':
        if (!p.pilihan.includes(teks)) tulis('Pilihan tidak dikenal: ' + teks + '.');
        break;
      case 'TAUTAN':
        if (teks.length > BATAS_TAUTAN) {
          tulis('Linknya terlalu panjang.');
        } else if (bacaTautan(teks) === null) {
          tulis(
            'Alamat linknya belum benar. Tempelkan satu alamat lengkap, mis. https://drive.google.com/…, tanpa keterangan tambahan.',
          );
        }
        break;
      case 'RUPIAH':
        if (bacaRupiah(teks) === null) {
          tulis('Isi angkanya saja, mis. 15000000. Tanpa koma dan tanpa huruf.');
        }
        break;
      case 'RENTANG_RUPIAH':
        if (bacaRentangRupiah(teks) === null) {
          // Dua sebab, dan bedanya perlu terbaca: yang satu salah ketik, yang
          // lain isian yang tertukar.
          const bagian = teks.split('-');
          tulis(
            bagian.length === 2 &&
              bacaRupiah(bagian[0]) !== null &&
              bacaRupiah(bagian[1]) !== null
              ? 'Angka "dari" lebih besar daripada "sampai".'
              : 'Isi kedua kotaknya dengan angka saja, mis. 8000000 dan 12000000.',
          );
        }
        break;
      case 'EMAIL':
        if (!emailSah(teks)) tulis('Alamat emailnya belum benar.');
        break;
      case 'TELEPON': {
        const nomor = bacaNomor(teks);
        // Alasannya diambil apa adanya dari `bacaNomor()`, bukan disusun ulang
        // di sini: kalimat kedua untuk penolakan yang sama pasti menyimpang
        // dari yang dibaca HRD di panel WhatsApp.
        if (!nomor.ok) tulis(nomor.alasan);
        break;
      }
    }
  }
}

/**
 * Rapikan isian kandidat sebelum disimpan.
 *
 * Yang dibuang hanya spasi di ujung dan jawaban yang benar-benar kosong.
 * Jawaban kosong tidak disimpan sebagai teks kosong: nanti tidak ada cara
 * membedakan "tidak dijawab" dari "dijawab dengan spasi", dan bedanya penting
 * saat HRD membaca pertanyaan yang tidak wajib.
 */
export function rapikanIsianKandidat(isian: IsianKandidat): IsianKandidat {
  const rapikanSatu = (j: JawabanSatu): JawabanSatu => ({
    questionId: j.questionId,
    nilai: Array.isArray(j.nilai)
      ? j.nilai.map((x) => x.trim()).filter((x) => x !== '')
      : typeof j.nilai === 'string'
        ? j.nilai.trim()
        : null,
  });
  return {
    nama: isian.nama.trim(),
    email: isian.email.trim(),
    jabatan: isian.jabatan.trim(),
    posisi: isian.posisi.trim(),
    ...(isian.telepon !== undefined ? { telepon: isian.telepon.trim() } : {}),
    jawaban: isian.jawaban.flatMap((j): JawabanKandidat[] => {
      if (j.baris !== undefined) {
        // Baris yang seluruh isinya kosong dibuang; kelompok tanpa baris tidak
        // disimpan sama sekali — sama dengan jawaban kosong biasa.
        const baris = j.baris
          .map((b) => b.map(rapikanSatu).filter((x) => !kosong(x.nilai)))
          .filter((b) => b.length > 0);
        return baris.length ? [{ questionId: j.questionId, nilai: null, baris }] : [];
      }
      const r = rapikanSatu(j);
      return kosong(r.nilai) ? [] : [r];
    }),
  };
}

// ============================================================
// KEADAAN SATU TAUTAN SCREENING
// ============================================================

/**
 * Dibaca HRD di daftar lamaran. Bukan kolom database — diturunkan dari tautannya
 * setiap kali dibaca, prinsip yang sama dengan `tahap.ts`: keadaan yang disimpan
 * akan menyimpang dari sumbernya begitu ada satu jalur yang lupa
 * memperbaruinya, dan penyimpangan itu tidak menimbulkan error.
 */
export type KeadaanScreening =
  | 'BELUM_DIKIRIM'
  | 'TERKIRIM_BELUM_DIBUKA'
  | 'DIBUKA_BELUM_DIJAWAB'
  | 'SETUJU'
  | 'TIDAK_BERSEDIA'
  | 'KEDALUWARSA';

/** Bentuk minimum yang dibutuhkan `keadaanScreening()`. */
export type TautanUntukKeadaan = {
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  expiresAt: Date;
  firstAccessAt: Date | null;
};

export const LABEL_KEADAAN_SCREENING: Record<KeadaanScreening, string> = {
  BELUM_DIKIRIM: 'belum dikirim',
  TERKIRIM_BELUM_DIBUKA: 'terkirim, belum dibuka',
  DIBUKA_BELUM_DIJAWAB: 'dibuka, belum dijawab',
  SETUJU: 'setuju',
  TIDAK_BERSEDIA: 'tidak bersedia',
  KEDALUWARSA: 'kedaluwarsa',
};

/**
 * Waktu sekarang selalu diterima sebagai argumen, tidak diambil dari jam
 * sistem — itulah yang membuat fungsi ini bisa diuji, dan yang mencegah dua
 * bagian layar menampilkan keadaan berbeda karena dihitung pada detik yang
 * berbeda.
 *
 * Urutan pembacaannya penting: **yang sudah dijawab menang atas kedaluwarsa.**
 * Tautan yang dijawab minggu lalu tetap "setuju", bukan berubah jadi
 * "kedaluwarsa" hanya karena masa berlakunya lewat — jawabannya sudah masuk dan
 * tidak hilang.
 *
 * "Terkirim, belum dibuka" dipisahkan dari "dibuka, belum dijawab" karena
 * keduanya menuntut tindakan berbeda: yang pertama pertanda nomornya salah atau
 * pesannya tidak pernah sampai, yang kedua orang yang masih ragu dan mungkin
 * cukup diingatkan.
 */
export function keadaanScreening(
  tautan: TautanUntukKeadaan | null,
  sekarang: Date,
): KeadaanScreening {
  if (!tautan) return 'BELUM_DIKIRIM';
  if (tautan.status === 'SETUJU') return 'SETUJU';
  if (tautan.status === 'TIDAK_BERSEDIA') return 'TIDAK_BERSEDIA';
  if (tautan.expiresAt.getTime() <= sekarang.getTime()) return 'KEDALUWARSA';
  return tautan.firstAccessAt ? 'DIBUKA_BELUM_DIJAWAB' : 'TERKIRIM_BELUM_DIBUKA';
}

/** Keadaan yang masih menunggu kandidat — dipakai memisahkan yang perlu ditagih. */
export function menungguKandidat(keadaan: KeadaanScreening): boolean {
  return keadaan === 'TERKIRIM_BELUM_DIBUKA' || keadaan === 'DIBUKA_BELUM_DIJAWAB';
}
