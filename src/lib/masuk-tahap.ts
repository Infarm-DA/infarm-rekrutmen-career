/**
 * Memasukkan kandidat langsung di tahap tertentu (31 Agustus 2026).
 *
 * MURNI — tanpa database, tanpa env, tanpa jaringan. Diuji `npm run cek:masuk`.
 *
 * Menjawab kebutuhan HRD: sebagian kandidat sudah diproses di LUAR aplikasi —
 * datang dari rekomendasi, sudah dibaca CV-nya, bahkan sudah diwawancara awal —
 * lalu perlu dimasukkan ke sini pada tahap tempat dia sekarang, bukan diulang
 * dari awal. Yang paling sering: langsung ke tahap psikotes, supaya tesnya
 * dikerjakan lewat tautan dan dinilai aplikasi alih-alih dihitung tangan.
 *
 * ## Yang dipilih HRD adalah PERINTAH, bukan nilai yang disimpan
 *
 * Ini yang menentukan seluruh bentuk berkas ini, dan jangan diubah tanpa
 * membacanya. Tahap di aplikasi ini **dihitung** dari jejak yang ada
 * (`tahapLamaran()`), tidak pernah disimpan sebagai kolom. Kalau pilihan di
 * layar ini ikut tersimpan sebagai "tahap sekarang", ia benar di hari pertama
 * lalu menyimpang: kandidat mengerjakan tesnya, hasilnya masuk, dan kolomnya
 * masih berbunyi "Psikotes" — di layar orangnya tidak pindah ke mana-mana, tanpa
 * satu pun error.
 *
 * Jadi `TahapMasuk` hidup selama satu permintaan saja. Yang dikerjakan sesudahnya
 * adalah **langkah-langkah biasa** yang sudah ada tombolnya masing-masing:
 *
 *   BELUM_SCREENING  catat lamaran
 *   LOLOS_CV         catat lamaran -> tandai lolos CV
 *   PSIKOTES         catat lamaran -> tandai lolos CV -> buat & kirim link tes
 *
 * Sesudah itu tabnya dihitung seperti kandidat lain, dan tidak ada satu baris
 * pun yang "memindahkan" orangnya.
 *
 * ## Kenapa berhenti di PSIKOTES
 *
 * Seluruh tahap sesudahnya menempel pada **sesi tes**: keputusan lolos, jadwal
 * interview, hasilnya, penawaran, tanggal masuk kerja. Untuk kandidat yang tidak
 * dites di sini, sesi itu tidak ada — jadi menaruhnya di tahap interview menuntut
 * sesi tes bisa berdiri tanpa tes sama sekali. Itu pekerjaan tersendiri
 * (keputusan HRD 31 Agustus 2026: kerjakan tiga dulu), dan kalau nanti dibuka,
 * pilihannya ditambah **di sini**, bukan di daftar kedua.
 */

/** Batas panjang catatan pada `POST /api/hrd/lamaran/manual`. */
import { awalHariWib } from './kalender';

const BATAS_CATATAN = 1000;

export type TahapMasuk = 'BELUM_SCREENING' | 'LOLOS_CV' | 'PSIKOTES';

export const TAHAP_MASUK: readonly {
  kunci: TahapMasuk;
  label: string;
  keterangan: string;
}[] = [
  {
    kunci: 'BELUM_SCREENING',
    // Label tab berganti jadi Inbox (20 Oktober 2026); kuncinya tetap.
    label: 'Inbox',
    keterangan: 'Hanya dicatat. CV-nya belum dibaca siapa pun.',
  },
  {
    kunci: 'LOLOS_CV',
    label: 'Lolos CV',
    keterangan: 'CV sudah dibaca dan diputuskan lanjut, tapi belum dikirimi apa pun.',
  },
  {
    kunci: 'PSIKOTES',
    label: 'Psikotes',
    keterangan: 'Link tes langsung diterbitkan dari paket lowongannya.',
  },
];

/**
 * Lowongan wajib dipilih atau tidak.
 *
 * `PSIKOTES` wajib, dan itu bukan kerewelan: paket tesnya dibaca dari lowongan
 * orang itu. Tanpa lowongan, langkah ketiga gagal SETELAH lamarannya terbentuk —
 * dan yang tertinggal adalah orang di tab Lolos CV beserta pesan gagal yang tidak
 * menerangkan bahwa sebabnya ada di layar sebelumnya.
 *
 * `LOLOS_CV` sengaja TIDAK wajib, disamakan dengan tombol "Tandai lolos CV" yang
 * sudah ada — daftar lowongan belum tentu sudah dirinci HRD, dan mewajibkannya
 * di sini berarti dua layar yang aturannya berbeda untuk satu langkah yang sama.
 */
export function perluLowongan(tahap: TahapMasuk): boolean {
  return tahap === 'PSIKOTES';
}

/**
 * Tanggal masuk proses wajib diisi atau tidak.
 *
 * Wajib untuk dua tahap yang bukan titik awal (keputusan HRD 31 Agustus 2026).
 * Kalau dibiarkan kosong, aplikasi memakai hari ini — dan seluruh riwayat orang
 * yang sudah berminggu-minggu diproses di luar menumpuk di satu tanggal. Yang
 * rusak sesudahnya bukan satu layar: penanda "diam N hari" dihitung dari sana,
 * dan lama proses per lowongan jadi tidak bisa dibaca sama sekali.
 *
 * `BELUM_SCREENING` tetap boleh kosong — di sana "hari ini" memang jawaban yang
 * benar untuk lamaran yang baru saja masuk.
 */
export function perluTanggal(tahap: TahapMasuk): boolean {
  return tahap !== 'BELUM_SCREENING';
}

/** Langkah yang akan dijalankan, urut — untuk ditampilkan sebelum tombol ditekan. */
export function langkahMasuk(tahap: TahapMasuk): readonly string[] {
  const dasar = ['Catat lamaran'];
  if (tahap === 'BELUM_SCREENING') return dasar;
  const plusLolos = [...dasar, 'Tandai lolos CV'];
  if (tahap === 'LOLOS_CV') return plusLolos;
  return [...plusLolos, 'Buat & kirim link tes'];
}

export type IsianMasuk = {
  tahap: TahapMasuk;
  email: string;
  /** Id lowongan yang dipilih, atau null kalau belum dipilih. */
  positionId: string | null;
  /** `YYYY-MM-DD` apa adanya dari kotak isian, atau string kosong. */
  tanggal: string;
  catatan: string;
};

export type HasilPeriksaMasuk = {
  boleh: boolean;
  masalah: string[];
};

/**
 * Tanggal yang tidak ada di kalender ditolak, dan yang sah dibaca sebagai AWAL
 * HARI MENURUT WIB.
 *
 * `new Date('2026-02-31')` digeser diam-diam jadi 3 Maret. Kotak isian bertipe
 * `date` tidak bisa menghasilkannya, tapi panggilan langsung ke API bisa — jadi
 * hasilnya dibaca ulang dan dibandingkan dengan yang diketik. Aturan yang sama
 * dengan `periksaTanggalBuka()` di `sesi-buka.ts`.
 *
 * **WIB, bukan UTC** (4 September 2026). Sebelumnya tengah malam UTC, dan itu
 * menolak tanggal HARI INI setiap kali formulirnya dibuka antara 00.00 dan
 * 07.00 WIB: pada pukul 02.00 WIB tanggal 4, jam UTC masih tanggal 3, jadi
 * "4 September" terbaca sebagai masa depan lalu ditolak. Tidak ada yang salah
 * dengan isiannya; yang salah zonanya.
 *
 * Fungsinya `awalHariWib()` — sama dengan yang dipakai menyimpan tanggalnya di
 * `applications.ts`. Dua cara membaca tanggal yang sama pasti menyimpang suatu
 * hari, dan yang menyimpang di sini menolak isian yang benar.
 */
function tanggalNyata(teks: string): Date | null {
  return awalHariWib(teks);
}

/**
 * Memeriksa isian sebelum satu pun langkah dijalankan.
 *
 * Dipakai layar DAN server. Kalau layar memakai aturannya sendiri, keduanya
 * pasti menyimpang — dan penyimpangannya muncul sebagai lamaran yang sudah
 * terbentuk lalu tertahan di langkah kedua, tanpa cara membatalkannya.
 *
 * Seluruh masalah dikembalikan sekaligus, bukan yang pertama saja: formulir ini
 * punya banyak kotak, dan menyebut satu kesalahan per penekanan tombol berarti
 * HRD menekannya empat kali untuk mengetahui apa saja yang kurang.
 */
export function periksaMasukTahap(isi: IsianMasuk, sekarang: Date): HasilPeriksaMasuk {
  const masalah: string[] = [];

  if (isi.email.trim() === '') {
    masalah.push('Email wajib diisi — ke alamat itulah link tes dikirim.');
  }

  if (perluLowongan(isi.tahap) && !isi.positionId) {
    masalah.push(
      'Lowongan wajib dipilih untuk tahap Psikotes — paket tesnya dibaca dari sana.',
    );
  }

  const teksTanggal = isi.tanggal.trim();
  if (teksTanggal === '') {
    if (perluTanggal(isi.tahap)) {
      masalah.push(
        'Tanggal masuk proses wajib diisi — kalau dikosongkan, aplikasi memakai hari ini dan lama prosesnya jadi salah.',
      );
    }
  } else {
    const tanggal = tanggalNyata(teksTanggal);
    if (!tanggal) {
      masalah.push('Tanggal masuk proses tidak ada di kalender.');
    } else if (tanggal.getTime() > sekarang.getTime()) {
      // Tanggal di depan bukan salah ketik yang tidak berbahaya: penanda "diam
      // N hari" jadi angka negatif, dan barisnya berhenti muncul sebagai
      // pekerjaan yang tertunda selama tanggal itu belum tiba.
      masalah.push('Tanggal masuk proses tidak boleh di masa depan.');
    }
  }

  if (catatanMasuk(isi).length > BATAS_CATATAN) {
    masalah.push(
      `Catatan terlalu panjang — sisakan tempat untuk keterangan tahap masuknya (batas ${BATAS_CATATAN} huruf).`,
    );
  }

  return { boleh: masalah.length === 0, masalah };
}

/**
 * Catatan yang benar-benar tersimpan di lamaran.
 *
 * **Penandanya wajib ada, dan bukan demi kerapian.** Tanpa itu, kandidat yang
 * dimasukkan di tahap psikotes tampil persis seperti kandidat yang melamar lewat
 * email lalu discreening di aplikasi — padahal tidak ada satu pun jejak
 * screening, dan tanggal lamarannya ditetapkan orang. Pertanyaan "kok bisa
 * begitu?" pasti datang, dan tanpa baris ini tidak ada layar yang bisa
 * menjawabnya.
 *
 * `BELUM_SCREENING` tidak diberi penanda: di sana tidak ada tahap yang dilewati,
 * dan penanda pada keadaan yang memang biasa membuat orang berhenti membaca
 * penanda.
 *
 * Catatan HRD ditaruh SESUDAH penandanya, apa adanya — tidak dirapikan, tidak
 * dipotong. Yang dipotong berhenti bisa dibaca justru pada bagian yang
 * menerangkan asal-usul orangnya.
 */
export function catatanMasuk(isi: Pick<IsianMasuk, 'tahap' | 'tanggal' | 'catatan'>): string {
  const catatan = isi.catatan.trim();
  if (isi.tahap === 'BELUM_SCREENING') return catatan;

  const label = TAHAP_MASUK.find((t) => t.kunci === isi.tahap)?.label ?? isi.tahap;
  const tanggal = tanggalNyata(isi.tanggal.trim());
  const kapan = tanggal
    ? ` sejak ${new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'long',
        timeZone: 'Asia/Jakarta',
      }).format(tanggal)}`
    : '';

  const penanda = `Dimasukkan langsung di tahap ${label} — tahap sebelumnya diproses di luar aplikasi${kapan}.`;
  return catatan ? `${penanda}\n${catatan}` : penanda;
}
