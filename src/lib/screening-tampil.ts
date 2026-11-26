import { tahapKandidat } from './tahap';
import { tahapLabel } from './labels';
import {
  kelompokBerulang,
  nilaiPilihanGanda,
  nomorPertanyaan,
  type BentukJawaban,
  type PeranForm,
} from './screening';
import { bacaNomor } from './whatsapp';
import { syaratPerId, type SyaratTampil } from './syarat-tampil';
import { bacaTata, type Tata } from './tata-isian';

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
  /** Jenis tautannya — PRESCREENING, UJIAN, atau FORM (20 Oktober 2026). */
  jenis: 'FORM' | 'UJIAN' | 'PRESCREENING';
  tahap: { kunci: string; text: string; cls: string } | null;
  status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA';
  /**
   * Jawabannya sudah masuk (20 Oktober 2026). Bukan lagi `status === 'SETUJU'`:
   * kandidat yang tidak menyetujui SoW tetap mengirim jawabannya. Lihat
   * `sudahDijawab()` di screening-link.ts.
   */
  berjawaban: boolean;
  /**
   * "Benar X dari Y" untuk soal berkunci, atau null kalau tidak ada satu pun
   * soal berkunci / belum dijawab. **Hanya bacaan — tidak pernah menggugurkan.**
   */
  pilihanGanda: { benar: number; dari: number } | null;
  dikirimKe: { nama: string | null; email: string | null; telepon: string | null };
  diisi: {
    nama: string | null;
    email: string | null;
    jabatan: string | null;
    posisi: string | null;
    /** Nomor WhatsApp yang dikonfirmasi kandidat — formulir data diri saja (K-K). */
    telepon: string | null;
  };
  /**
   * K-K (24 Oktober 2026): kandidat mengoreksi nomor WhatsApp-nya di formulir
   * data diri — nomor yang diisinya berbeda dari nomor di LAMARAN sekarang.
   * Tidak ada yang berubah otomatis; HRD memakainya lewat "Ubah data".
   * `nomorProfil` = nomor di profil psikotes (`Candidate.phone`), yang MENANG
   * di `nomorKandidat()` selama masih ada — disebut supaya HRD tahu.
   */
  koreksiTelepon: { nomor: string; nomorLamaran: string | null; nomorProfil: string | null } | null;
  /**
   * 26 Oktober 2026: nama lengkap di formulir data diri BERBEDA dari nama di
   * lamaran — pola yang sama dengan `koreksiTelepon`. Nama tidak diganti
   * otomatis; HRD memakainya lewat "Ubah data" ("Pakai nama dari formulir").
   * Perbedaan besar-kecil huruf dan spasi saja juga dihitung berbeda: justru
   * itu yang paling sering (nama akun "dani pranayudha").
   */
  koreksiNama: { nama: string; namaLamaran: string | null } | null;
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
  naskah: { judul: string; versi: number | null; teks: string; labelSetuju: string; labelTolak: string } | null;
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
    /** Peran form asal pertanyaan ini (20 Oktober 2026). */
    peran: PeranForm;
    /** Kunci jawaban, kosong kalau tanpa kunci. Sisi HRD saja. */
    kunci: string[];
    /**
     * Daftar pilihan apa adanya (21 Oktober 2026) — kosong untuk bentuk yang
     * bukan pilihan. YA_TIDAK tidak menyimpan daftarnya; penampil memakai
     * `pilihanKunci()`.
     */
    pilihan: string[];
    /** Tautan bahan soal tes teknis (M1); null kalau tidak ada. */
    tautanBahan: string | null;
    /** Judul bagian berulang (K-J) — jawabannya per baris. */
    berulang: boolean;
    /** Id judul kelompok berulang tempat pertanyaan ini, kalau ada. */
    kelompok: string | null;
    /** Benar/salah menurut kunci; null kalau soalnya tanpa kunci. */
    benar: boolean | null;
    /**
     * Berasal dari UJIAN TULIS, bukan form screening. Diturunkan dari `peran`
     * dan dipertahankan supaya penampil yang sudah ada tidak perlu disentuh.
     *
     * Dibawa per pertanyaan, bukan sebagai dua daftar terpisah, karena
     * penomorannya tetap MENYELURUH — satu deret untuk seluruh tautan. Kalau
     * dipisah jadi dua daftar, masing-masing menomori ulang dari 1, dan pesan
     * "pertanyaan 3 belum dijawab" menunjuk dua kotak sekaligus.
     */
    ujian: boolean;
    /** "Tampil hanya jika…" (26 Nov 2026) — pemicunya sudah berupa id. */
    syarat: SyaratTampil | null;
    /** Judul yang tidak memulai langkah baru (26 Nov 2026). */
    subBagian: boolean;
    /** Keterangan pertanyaan — dibaca tampilan formulir data diri. */
    hint: string | null;
    /** Petunjuk tampilan (label pendek, sensitif, tandai "Ya"). */
    tata: Tata | null;
  }[];
  jawaban: unknown[];
  dibuatPada: string;
  berlakuSampai: string;
  pertamaDibuka: string | null;
  dijawabPada: string | null;
  /**
   * Sidik jawaban dihitung ulang SERVER (route jawaban, `sidik-jawaban.ts`):
   * UTUH = sama dengan saat dikirim; BERUBAH = ada yang mengubah baris sesudahnya;
   * null/undefined = jawaban lama tanpa sidik, atau disusun di layar (pratinjau).
   */
  keutuhan?: 'UTUH' | 'BERUBAH' | null;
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
  jenis: 'FORM' | 'UJIAN' | 'PRESCREENING';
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
  teleponDiisi?: string | null;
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
    phone?: string | null;
    applicantName?: string | null;
    testSession?: { candidate: { phone: string | null } | null } | null;
  } | null;
  agreement: {
    version: number | null;
    judul: string;
    naskah: string;
    labelSetuju: string;
    labelTolak: string;
  } | null;
  forms: {
    form: {
      judul: string;
      version: number | null;
      peran: PeranForm;
      pertanyaan: {
        id: string;
        label: string;
        bentuk: BentukJawaban;
        wajib: boolean;
        kunci: string[];
        pilihan: string[];
        tautanBahan?: string | null;
        berulang?: boolean;
        maksBaris?: number | null;
        sequence?: number;
        syarat?: unknown;
        subBagian?: boolean;
        hint?: string | null;
        tata?: unknown;
      }[];
    };
  }[];
};

/** Nomor dalam bentuk +62… untuk dibandingkan; yang tidak terbaca dibandingkan apa adanya. */
function nomorSama(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = a ? bacaNomor(a) : null;
  const y = b ? bacaNomor(b) : null;
  const kx = x?.ok ? x.e164 : (a ?? '').trim();
  const ky = y?.ok ? y.e164 : (b ?? '').trim();
  return kx === ky;
}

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

  const jawaban = Array.isArray(b.jawaban) ? (b.jawaban as unknown[]) : [];
  const berjawaban =
    b.status === 'SETUJU' || (b.status === 'TIDAK_BERSEDIA' && b.namaDiisi !== null);
  const semuaSoal = b.forms.flatMap((f) => f.form.pertanyaan);
  // Bentuk jawaban diperiksa, bukan dipercaya — sama seperti penampilnya.
  const jawabanRapi = jawaban.flatMap((j) =>
    j && typeof j === 'object' && 'questionId' in j && typeof (j as { questionId: unknown }).questionId === 'string'
      ? [{ questionId: (j as { questionId: string }).questionId, nilai: (j as { nilai?: unknown }).nilai }]
      : [],
  );
  const nilai = berjawaban ? nilaiPilihanGanda(semuaSoal, jawabanRapi) : null;

  return {
    id: b.id,
    jenis: b.jenis,
    tahap: tahap ? { ...tahapLabel[tahap], kunci: tahap } : null,
    status: b.status,
    berjawaban,
    pilihanGanda: nilai && nilai.dari > 0 ? { benar: nilai.benar, dari: nilai.dari } : null,
    dikirimKe: { nama: b.namaTujuan, email: b.emailTujuan, telepon: b.teleponTujuan },
    diisi: {
      nama: b.namaDiisi,
      email: b.emailDiisi,
      jabatan: b.jabatanDiisi,
      posisi: b.posisiDiisi,
      telepon: b.teleponDiisi ?? null,
    },
    koreksiTelepon:
      b.jenis === 'FORM' && b.teleponDiisi && !nomorSama(b.teleponDiisi, b.application?.phone ?? b.teleponTujuan)
        ? {
            nomor: b.teleponDiisi,
            nomorLamaran: b.application?.phone ?? null,
            nomorProfil:
              b.application?.testSession?.candidate?.phone &&
              !nomorSama(b.application.testSession.candidate.phone, b.teleponDiisi)
                ? b.application.testSession.candidate.phone
                : null,
          }
        : null,
    koreksiNama:
      b.jenis === 'FORM' &&
      b.namaDiisi?.trim() &&
      b.application &&
      b.namaDiisi.replace(/\s+/g, ' ').trim() !== (b.application.applicantName ?? '').replace(/\s+/g, ' ').trim()
        ? { nama: b.namaDiisi.replace(/\s+/g, ' ').trim(), namaLamaran: b.application.applicantName ?? null }
        : null,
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
          labelTolak: b.agreement.labelTolak,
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
      const datar = b.forms.flatMap((f) => {
        // Syarat menunjuk nomor urut DI FORM-nya — diselesaikan jadi id per form.
        const syarat = syaratPerId(
          f.form.pertanyaan.map((p, i) => ({ id: p.id, sequence: p.sequence ?? i + 1, syarat: p.syarat })),
        );
        return f.form.pertanyaan.map((p) => ({
          p,
          judul: f.form.judul,
          versi: f.form.version,
          peran: f.form.peran,
          syarat: syarat.get(p.id) ?? null,
        }));
      });
      const nomor = nomorPertanyaan(datar.map((x) => x.p));
      const kelompok = kelompokBerulang(datar.map((x) => x.p));
      const kelompokPer = new Map<string, string>();
      for (const [judulId, k] of kelompok) for (const id of k.anggota) kelompokPer.set(id, judulId);
      return datar.map((x, i) => ({
        id: x.p.id,
        nomor: nomor[i],
        label: x.p.label,
        bentuk: x.p.bentuk,
        wajib: x.p.wajib,
        formJudul: x.judul,
        formVersi: x.versi,
        peran: x.peran,
        kunci: x.p.kunci,
        pilihan: x.p.pilihan,
        tautanBahan: x.p.tautanBahan ?? null,
        berulang: kelompok.has(x.p.id),
        kelompok: kelompokPer.get(x.p.id) ?? null,
        benar: nilai?.perSoal.get(x.p.id) ?? null,
        ujian: x.peran === 'UJIAN',
        syarat: x.syarat,
        subBagian: x.p.subBagian ?? false,
        hint: x.p.hint ?? null,
        tata: bacaTata(x.p.tata),
      }));
    })(),
    // JSONB — bentuknya diperiksa di layar, bukan dipercaya.
    jawaban,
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

/**
 * Baris kelompok berulang (K-J) dari JSONB: tiap baris = peta id pertanyaan →
 * nilai terbaca (sama dengan `bacaNilaiJawaban`). `null` = tidak ada entri.
 * Bentuknya diperiksa, bukan dipercaya.
 */
export function bacaBarisKelompok(jawaban: unknown[], judulId: string): Map<string, string>[] | null {
  for (const j of jawaban) {
    if (typeof j !== 'object' || j === null) continue;
    const e = j as { questionId?: unknown; baris?: unknown };
    if (e.questionId !== judulId) continue;
    if (!Array.isArray(e.baris)) return [];
    return e.baris.map((b) => {
      const peta = new Map<string, string>();
      if (Array.isArray(b)) {
        for (const x of b) {
          if (typeof x !== 'object' || x === null) continue;
          const s = x as { questionId?: unknown; nilai?: unknown };
          if (typeof s.questionId !== 'string') continue;
          peta.set(
            s.questionId,
            typeof s.nilai === 'string'
              ? s.nilai
              : Array.isArray(s.nilai)
                ? s.nilai.filter((y) => typeof y === 'string').join(', ')
                : '(tidak terbaca)',
          );
        }
      }
      return peta;
    });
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

/**
 * Pilihan yang dipilih kandidat, sebagai DAFTAR (21 Oktober 2026) — untuk
 * menyorot opsi satu per satu. `bacaNilaiJawaban()` menggabungkannya dengan
 * koma, dan pilihan yang memuat koma tidak bisa dipecah balik dari situ.
 * `null` = tidak dijawab; bentuk yang tidak dikenali = daftar kosong.
 */
export function bacaPilihanJawaban(jawaban: unknown[], questionId: string): string[] | null {
  for (const j of jawaban) {
    if (typeof j !== 'object' || j === null) continue;
    const baris = j as { questionId?: unknown; nilai?: unknown };
    if (baris.questionId !== questionId) continue;
    if (typeof baris.nilai === 'string') return baris.nilai.trim() === '' ? null : [baris.nilai];
    if (Array.isArray(baris.nilai)) {
      const isi = baris.nilai.filter((x): x is string => typeof x === 'string');
      return isi.length === 0 ? null : isi;
    }
    return [];
  }
  return null;
}

/**
 * Ringkasan jawaban di kolom kiri jendela Tinjau jawaban (21 Oktober 2026,
 * mockup `LolosCV-TinjauJawaban`). MURNI dan dihitung dari baris yang sama
 * dengan kartu jawabannya — ringkasan yang dihitung terpisah suatu hari
 * menyebut "0 wajib tapi kosong" di atas kartu yang bertanda kosong.
 *
 * Pilihan ganda tetap dari `nilaiPilihanGanda()` (sudah ada di baris), bukan
 * dihitung ulang di sini. **Hanya bacaan — tidak pernah menggugurkan.**
 */
export function ringkasJawaban(
  pertanyaan: BarisJawaban['pertanyaan'],
  jawaban: unknown[],
): { uraianDijawab: number; tautanDilampirkan: number; wajibKosong: number } {
  let uraianDijawab = 0;
  let tautanDilampirkan = 0;
  let wajibKosong = 0;
  for (const p of pertanyaan) {
    // Kelompok berulang (K-J): dihitung dari barisnya, bukan entri datar.
    if (p.berulang) {
      const wajib = pertanyaan.some((q) => q.kelompok === p.id && q.wajib);
      if (wajib && (bacaBarisKelompok(jawaban, p.id)?.length ?? 0) === 0) wajibKosong += 1;
      continue;
    }
    if (p.kelompok) continue;
    if (p.bentuk === 'JUDUL_BAGIAN') continue;
    const nilai = bacaNilaiJawaban(jawaban, p.id);
    const kosong = nilai === null || nilai.trim() === '';
    if (kosong) {
      if (p.wajib) wajibKosong += 1;
      continue;
    }
    if (p.bentuk === 'TEKS_PANJANG' || p.bentuk === 'TEKS_SINGKAT') uraianDijawab += 1;
    if (p.bentuk === 'TAUTAN') tautanDilampirkan += 1;
  }
  return { uraianDijawab, tautanDilampirkan, wajibKosong };
}

/**
 * Tautan jawaban yang boleh dibuka di tab baru — hanya http/https, aturan yang
 * sama dengan saat dikirim kandidat. Selain itu (mis. `javascript:`) tampil
 * sebagai teks, bukan tautan: jawabannya digambar di layar yang sudah login.
 */
export function tautanAman(nilai: string): string | null {
  try {
    const u = new URL(nilai.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}
