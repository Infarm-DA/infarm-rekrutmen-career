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
  | 'TANGGAL';

export const LABEL_BENTUK: Record<BentukJawaban, string> = {
  TEKS_SINGKAT: 'Teks singkat',
  TEKS_PANJANG: 'Teks panjang',
  ANGKA: 'Angka',
  PILIHAN_SATU: 'Pilih satu',
  PILIHAN_BANYAK: 'Pilih beberapa',
  YA_TIDAK: 'Ya / Tidak',
  TANGGAL: 'Tanggal',
};

export const SEMUA_BENTUK = Object.keys(LABEL_BENTUK) as BentukJawaban[];

/** Bentuk yang isinya tidak ada artinya tanpa daftar pilihan. */
export function butuhPilihan(bentuk: BentukJawaban): boolean {
  return bentuk === 'PILIHAN_SATU' || bentuk === 'PILIHAN_BANYAK';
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

export type FormDraf = {
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai?: string | null;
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
export function periksaFormTerbit(form: FormDraf): Masalah[] {
  const masalah: Masalah[] = [];

  const judul = form.judul.trim();
  if (judul === '') masalah.push({ pertanyaan: null, pesan: 'Judul belum diisi.' });

  const naskah = form.naskah.trim();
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

  if (form.labelSetuju.trim() === '') {
    masalah.push({ pertanyaan: null, pesan: 'Tulisan tombol persetujuan belum diisi.' });
  }
  if (form.labelTolak.trim() === '') {
    masalah.push({
      pertanyaan: null,
      pesan: 'Tulisan tombol menolak belum diisi. Pilihan yang cuma satu arah bukan persetujuan.',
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
export function rapikanDraf(form: FormDraf): FormDraf {
  return {
    judul: form.judul.trim(),
    naskah: form.naskah.replace(/\r\n/g, '\n').trimEnd(),
    labelSetuju: form.labelSetuju.trim(),
    labelTolak: form.labelTolak.trim(),
    pesanSelesai: form.pesanSelesai?.trim() || null,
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
