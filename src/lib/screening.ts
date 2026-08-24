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
  | 'TAUTAN';

export const LABEL_BENTUK: Record<BentukJawaban, string> = {
  TEKS_SINGKAT: 'Teks singkat',
  TEKS_PANJANG: 'Teks panjang',
  ANGKA: 'Angka',
  PILIHAN_SATU: 'Pilih satu',
  PILIHAN_BANYAK: 'Pilih beberapa',
  YA_TIDAK: 'Ya / Tidak',
  TANGGAL: 'Tanggal',
  TAUTAN: 'Tautan (portofolio)',
};

export const SEMUA_BENTUK = Object.keys(LABEL_BENTUK) as BentukJawaban[];

/** Bentuk yang isinya tidak ada artinya tanpa daftar pilihan. */
export function butuhPilihan(bentuk: BentukJawaban): boolean {
  return bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK';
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
      pesan: `Nama jenis terlalu panjang (${bersih.length}). Batasnya ${BATAS_NAMA_JENIS} huruf — ia cuma label pengelompokan, bukan keterangan.`,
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
  wajib: boolean;
};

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
  /** Menunjuk satu baris `screening_form_types`. */
  jenisId: string;
  pertanyaan: PertanyaanDraf[];
};

/** Satu masalah yang ditemukan. `pertanyaan` null berarti masalahnya di form. */
export type Masalah = {
  /** Nomor pertanyaan (mulai 1), atau null kalau bukan soal pertanyaan. */
  pertanyaan: number | null;
  pesan: string;
};

const BATAS_NASKAH = 20000;
const BATAS_PERTANYAAN = 40;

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
      pesan: 'Judul belum diisi. Judul inilah yang dibaca HRD saat memilih naskah di halaman Lowongan — tanpa itu, tiga naskah yang isinya mirip tidak bisa dibedakan.',
    });
  }

  const naskah = naskahDraf.naskah.trim();
  if (naskah === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Naskah perjanjian masih kosong. Inilah yang disetujui kandidat — tanpa naskah, tombol "setuju" tidak menyetujui apa pun.',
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

  const judul = form.judul.trim();
  if (judul === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Judul belum diisi. Judul inilah yang dibaca HRD saat memilih form, dan yang dibaca kandidat sebagai kepala bagian.',
    });
  }

  // Jenisnya hanya diperiksa "ada atau tidak" di sini. Apakah id-nya benar-benar
  // ada barisnya diperiksa database lewat foreign key — memeriksanya dua kali
  // berarti dua daftar jenis yang pasti menyimpang suatu hari.
  if (form.jenisId.trim() === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Jenis form belum dipilih. Jenis inilah yang menerangkan untuk apa form ini disusun saat dibaca enam bulan lagi.',
    });
  }

  if (form.pertanyaan.length === 0) {
    masalah.push({
      pertanyaan: null,
      pesan: 'Belum ada satu pertanyaan pun. Form tanpa pertanyaan tidak menanyakan apa pun — kalau yang dibutuhkan cuma perjanjian, lowongan tidak perlu memakai form sama sekali.',
    });
  }

  if (form.pertanyaan.length > BATAS_PERTANYAAN) {
    masalah.push({
      pertanyaan: null,
      pesan: `Terlalu banyak pertanyaan (${form.pertanyaan.length}). Batasnya ${BATAS_PERTANYAAN}.`,
    });
  }

  // Pertanyaan yang bunyinya sama persis membuat jawabannya tidak bisa
  // dibedakan lagi saat dibaca HRD. Dibandingkan setelah huruf diturunkan,
  // karena beda besar-kecil huruf bukan beda pertanyaan.
  const terlihat = new Map<string, number>();

  form.pertanyaan.forEach((p, i) => {
    const nomor = i + 1;
    const label = p.label.trim();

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
      } else {
        terlihat.set(kunci, nomor);
      }
    }

    if (!SEMUA_BENTUK.includes(p.bentuk)) {
      masalah.push({ pertanyaan: nomor, pesan: 'Bentuk jawabannya tidak dikenal.' });
      return;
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
  });

  return masalah;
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
    jenisId: form.jenisId,
    pertanyaan: form.pertanyaan.map((p) => ({
      label: p.label.trim(),
      bentuk: p.bentuk,
      hint: p.hint?.trim() || null,
      pilihan: butuhPilihan(p.bentuk)
        ? p.pilihan.map((x) => x.trim()).filter((x) => x !== '')
        : [],
      wajib: p.wajib,
    })),
  };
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

export type IsianKandidat = {
  nama: string;
  email: string;
  jabatan: string;
  posisi: string;
  jawaban: { questionId: string; nilai: NilaiJawaban }[];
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
  isian: IsianKandidat,
  pilihan: PilihanLowongan,
): MasalahIsian[] {
  const masalah: MasalahIsian[] = [];

  const nama = isian.nama.trim();
  if (nama === '') {
    masalah.push({ kunci: 'nama', nomor: null, pesan: 'Nama lengkap belum diisi.' });
  } else if (nama.length > BATAS_NAMA) {
    masalah.push({ kunci: 'nama', nomor: null, pesan: 'Nama terlalu panjang.' });
  }

  const email = isian.email.trim();
  if (email === '') {
    masalah.push({ kunci: 'email', nomor: null, pesan: 'Alamat email belum diisi.' });
  } else if (email.length > BATAS_EMAIL || !POLA_EMAIL.test(email)) {
    masalah.push({
      kunci: 'email',
      nomor: null,
      pesan: 'Alamat email sepertinya belum benar. Ke alamat inilah link tes nanti dikirim.',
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

  const nomorPer = new Map<string, number>();
  pertanyaan.forEach((p, i) => nomorPer.set(p.id, i + 1));

  const terjawab = new Set<string>();
  for (const j of isian.jawaban) {
    const nomor = nomorPer.get(j.questionId);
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

  pertanyaan.forEach((p, i) => {
    const nomor = i + 1;
    const nilai = jawabanPer.get(p.id) ?? null;
    const tulis = (pesan: string) => masalah.push({ kunci: null, nomor, pesan });

    if (kosong(nilai)) {
      if (p.wajib) tulis('Belum dijawab.');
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
      case 'YA_TIDAK':
        if (teks !== 'YA' && teks !== 'TIDAK') tulis('Jawabannya harus Ya atau Tidak.');
        break;
      case 'PILIHAN_SATU':
        if (!p.pilihan.includes(teks)) tulis('Pilihan tidak dikenal: ' + teks + '.');
        break;
      case 'TAUTAN':
        if (teks.length > BATAS_TAUTAN) {
          tulis('Tautannya terlalu panjang.');
        } else if (bacaTautan(teks) === null) {
          tulis(
            'Tautannya belum bisa dibuka. Tempelkan alamat lengkapnya, mis. https://drive.google.com/… — satu tautan saja, tanpa keterangan tambahan.',
          );
        }
        break;
    }
  });

  return masalah;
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
  return {
    nama: isian.nama.trim(),
    email: isian.email.trim(),
    jabatan: isian.jabatan.trim(),
    posisi: isian.posisi.trim(),
    jawaban: isian.jawaban
      .map((j) => ({
        questionId: j.questionId,
        nilai: Array.isArray(j.nilai)
          ? j.nilai.map((x) => x.trim()).filter((x) => x !== '')
          : typeof j.nilai === 'string'
            ? j.nilai.trim()
            : null,
      }))
      .filter((j) => !kosong(j.nilai)),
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
