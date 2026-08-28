import { tahapKandidat } from './tahap';
import { tahapLabel } from './labels';
import { nomorPertanyaan, type BentukJawaban } from './screening';

/**
 * Bentuk satu jawaban screening SEBAGAIMANA DIBACA LAYAR, beserta cara
 * menyusunnya dari baris database.
 *
 * Berdiri di berkasnya sendiri karena dipakai dua tempat: route yang melayani
 * jendela tinjauan di halaman Progress rekrutmen, dan komponen yang
 * menggambarnya. Sebelum ini pemetaannya menempel di halaman
 * `/hrd/screening/jawaban` — dan begitu tinjauannya pindah ke jendela
 * mengambang, pemetaan yang sama akan ditulis dua kali. Dua pemetaan untuk satu
 * bentuk data pasti berselisih suatu hari, dan bedanya cuma tampak sebagai dua
 * layar yang tidak sepakat.
 *
 * **Modul ini MURNI** — tanpa database, tanpa env. Barisnya diterima sebagai
 * argumen. Itu pula yang membuatnya boleh diimpor komponen layar: yang
 * menyentuh Prisma tidak boleh ikut terbawa ke browser.
 */

export type BarisJawaban = {
  id: string;
  tahap: { kunci: string; text: string; cls: string } | null;
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  dikirimKe: { nama: string | null; email: string | null; telepon: string | null };
  diisi: {
    nama: string | null;
    email: string | null;
    jabatan: string | null;
    posisi: string | null;
  };
  lowonganTerbaca: { nama: string; jabatan: string | null; posisi: string | null } | null;
  posisiDiketik: string | null;
  formVersi: number | null;
  /**
   * Naskah perjanjian yang BENAR-BENAR dibaca orang ini, apa adanya.
   *
   * Dibekukan sejak tautannya diterbitkan, jadi ia tetap naskah yang sama walau
   * versi barunya sudah terbit sesudahnya. `labelSetuju` adalah tulisan pada
   * tombol yang dia tekan — bukan kalimat karangan layar ini.
   *
   * **NULL kalau tautannya memang tanpa naskah** (28 Agustus 2026). Di situ
   * `status = SETUJU` berarti "mengirim jawabannya", bukan "menyetujui
   * sesuatu" — layar yang menuliskan kata "menyetujui" harus memeriksa kolom
   * ini dulu.
   */
  naskah: { judul: string; versi: number | null; teks: string; labelSetuju: string } | null;
  /**
   * `formJudul` menyebut form asal tiap pertanyaan; `nomor` tetap dihitung
   * MENYELURUH, bukan diulang dari 1 tiap form. Nomor yang berulang membuat
   * pesan "pertanyaan 2 belum dijawab" menunjuk tiga kotak sekaligus.
   */
  pertanyaan: {
    id: string;
    /** `null` untuk judul bagian — judul tidak ikut dinomori. */
    nomor: number | null;
    label: string;
    bentuk: BentukJawaban;
    wajib: boolean;
    formJudul: string;
    formVersi: number | null;
    /**
     * Berasal dari UJIAN TULIS, bukan form screening.
     *
     * Dibawa per pertanyaan, bukan sebagai dua daftar terpisah, karena
     * penomorannya tetap MENYELURUH — satu deret untuk seluruh tautan. Kalau
     * dipisah jadi dua daftar, masing-masing menomori ulang dari 1, dan pesan
     * "pertanyaan 3 belum dijawab" menunjuk dua kotak sekaligus.
     */
    ujian: boolean;
  }[];
  jawaban: unknown[];
  dibuatPada: string;
  berlakuSampai: string;
  pertamaDibuka: string | null;
  dijawabPada: string | null;
  ditolakPada: string | null;
  alasanTolak: string | null;
  diterbitkanOleh: string | null;
  tinjauan: {
    hasil: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS';
    catatan: string | null;
    oleh: string | null;
    pada: string | null;
  } | null;
  lamaranId: string | null;
  sesiId: string | null;
};

/** Bentuk minimum baris database yang dibutuhkan `susunBarisJawaban()`. */
export type BarisMentah = {
  id: string;
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  expiresAt: Date;
  createdAt: Date;
  firstAccessAt: Date | null;
  agreedAt: Date | null;
  declinedAt: Date | null;
  alasanTolak: string | null;
  namaTujuan: string | null;
  emailTujuan: string | null;
  teleponTujuan: string | null;
  namaDiisi: string | null;
  emailDiisi: string | null;
  jabatanDiisi: string | null;
  posisiDiisi: string | null;
  jawaban: unknown;
  hasilTinjauan: 'LANJUT' | 'CADANGAN' | 'TIDAK_LOLOS' | null;
  catatanTinjauan: string | null;
  reviewedAt: Date | null;
  reviewedBy: { name: string } | null;
  issuedBy: { name: string } | null;
  position: { id: string; name: string; jabatan: string | null; posisi: string | null } | null;
  application: {
    id: string;
    positionApplied: string | null;
    testSessionId: string | null;
  } | null;
  agreement: {
    version: number | null;
    judul: string;
    naskah: string;
    labelSetuju: string;
  } | null;
  forms: {
    form: {
      judul: string;
      version: number | null;
      ujian: boolean;
      pertanyaan: { id: string; label: string; bentuk: BentukJawaban; wajib: boolean }[];
    };
  }[];
};

export function susunBarisJawaban(b: BarisMentah, sekarang: Date): BarisJawaban {
  /**
   * Tahapnya dihitung lewat fungsi yang sama yang dipakai halaman lain, bukan
   * disimpulkan sendiri dari kolom-kolomnya. Kesimpulan yang disusun dua kali
   * pasti berbeda suatu hari, dan bedanya cuma tampak sebagai dua layar yang
   * tidak sepakat.
   *
   * `sesi: null` disengaja: yang ditanyakan di sini adalah tahap TAUTANNYA.
   */
  const tahap = tahapKandidat(
    {
      screening: { status: b.status, expiresAt: b.expiresAt, hasilTinjauan: b.hasilTinjauan },
      sesi: null,
    },
    sekarang,
  );

  return {
    id: b.id,
    tahap: tahap ? { ...tahapLabel[tahap], kunci: tahap } : null,
    status: b.status,
    dikirimKe: { nama: b.namaTujuan, email: b.emailTujuan, telepon: b.teleponTujuan },
    diisi: {
      nama: b.namaDiisi,
      email: b.emailDiisi,
      jabatan: b.jabatanDiisi,
      posisi: b.posisiDiisi,
    },
    lowonganTerbaca: b.position
      ? { nama: b.position.name, jabatan: b.position.jabatan, posisi: b.position.posisi }
      : null,
    posisiDiketik: b.application?.positionApplied ?? null,
    formVersi: b.agreement?.version ?? null,
    naskah: b.agreement
      ? {
          judul: b.agreement.judul,
          versi: b.agreement.version,
          teks: b.agreement.naskah,
          labelSetuju: b.agreement.labelSetuju,
        }
      : null,
    // Pertanyaan dari SEMUA form yang ikut di tautan itu, urut. Nomornya
    // dihitung menyeluruh, bukan per form: nomor yang berulang membuat dua baris
    // jawaban tampak menjawab pertanyaan yang sama. Judul formnya ikut supaya
    // layar bisa mengelompokkannya tanpa menomori ulang.
    //
    // Penomorannya lewat `nomorPertanyaan()` — fungsi yang sama yang dipakai
    // layar kandidat dan server, supaya nomor yang dibaca HRD di sini adalah
    // nomor yang dilihat orang yang mengisinya. Judul bagian dilewati.
    pertanyaan: (() => {
      const datar = b.forms.flatMap((f) =>
        f.form.pertanyaan.map((p) => ({
          p,
          judul: f.form.judul,
          versi: f.form.version,
          ujian: f.form.ujian,
        })),
      );
      const nomor = nomorPertanyaan(datar.map((x) => x.p));
      return datar.map((x, i) => ({
        id: x.p.id,
        nomor: nomor[i],
        label: x.p.label,
        bentuk: x.p.bentuk,
        wajib: x.p.wajib,
        formJudul: x.judul,
        formVersi: x.versi,
        ujian: x.ujian,
      }));
    })(),
    // JSONB — bentuknya diperiksa di layar, bukan dipercaya.
    jawaban: Array.isArray(b.jawaban) ? (b.jawaban as unknown[]) : [],
    dibuatPada: b.createdAt.toISOString(),
    berlakuSampai: b.expiresAt.toISOString(),
    pertamaDibuka: b.firstAccessAt?.toISOString() ?? null,
    dijawabPada: b.agreedAt?.toISOString() ?? null,
    ditolakPada: b.declinedAt?.toISOString() ?? null,
    alasanTolak: b.alasanTolak,
    diterbitkanOleh: b.issuedBy?.name ?? null,
    tinjauan: b.hasilTinjauan
      ? {
          hasil: b.hasilTinjauan,
          catatan: b.catatanTinjauan,
          oleh: b.reviewedBy?.name ?? null,
          pada: b.reviewedAt?.toISOString() ?? null,
        }
      : null,
    lamaranId: b.application?.id ?? null,
    sesiId: b.application?.testSessionId ?? null,
  };
}

/**
 * Membaca satu nilai jawaban dari JSONB.
 *
 * Bentuknya diperiksa, bukan dipercaya. Baris yang tersimpan sebelum bentuknya
 * berubah — atau yang disunting langsung di database — tidak boleh membuat
 * layar gagal dibuka; yang tidak dikenali ditampilkan sebagai "tidak terbaca"
 * supaya kekeliruannya terlihat, bukan tersembunyi jadi kotak kosong.
 */
export function bacaNilaiJawaban(jawaban: unknown[], questionId: string): string | null {
  for (const j of jawaban) {
    if (typeof j !== 'object' || j === null) continue;
    const baris = j as { questionId?: unknown; nilai?: unknown };
    if (baris.questionId !== questionId) continue;
    const nilai = baris.nilai;
    if (typeof nilai === 'string') return nilai;
    if (Array.isArray(nilai)) return nilai.filter((x) => typeof x === 'string').join(', ');
    return '(tidak terbaca)';
  }
  return null;
}

/** Tanggal & jam dalam WIB. Jam peramban HRD boleh saja disetel ke zona lain. */
export function waktuWib(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  });
}
