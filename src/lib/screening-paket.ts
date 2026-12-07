import { sebutanTesHrd } from './nama-tes';
import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { SEBUTAN_PERAN, type PeranForm } from './screening';
import { memakaiPrescreening, templatePrescreeningKurang, type PaketTahap } from './tahap';
import { statusLowongan, type StatusLowongan } from './lowongan';
import {
  ScreeningError,
  formAktifBanyak,
  kunciKeluarga,
  naskahAktif,
  type BarisForm,
  type BarisNaskah,
} from './screening-store';

/**
 * Naskah & form screening yang dipakai satu lowongan.
 *
 * Jembatan antara pustaka (`screening-store.ts`) dan penerbitan tautan
 * (`screening-link.ts`). Berdiri sendiri karena pertanyaan yang dijawabnya
 * berbeda dari keduanya: bukan "naskah apa saja yang ada" dan bukan "siapa yang
 * sudah menjawab", melainkan **"kalau tautan diterbitkan untuk lowongan ini,
 * apa yang akan diterima orangnya"**.
 *
 * Yang ditunjuk lowongan adalah baris AKAR, bukan versi tertentu. Versi yang
 * benar-benar dikirim diputuskan di sini, saat tautan diterbitkan, lalu
 * dibekukan — kalau lowongan menunjuk versi, menerbitkan naskah baru tidak akan
 * pernah sampai ke kandidat dan tidak ada layar yang menyebutkan kenapa.
 */

export type PaketScreening = {
  /**
   * Versi naskah yang akan dikirim. **Null adalah keadaan yang SAH**
   * (28 Agustus 2026): sebagian lowongan memang tidak memakai naskah
   * ketentuan, dan tautannya tetap terbit tanpa itu.
   *
   * Sebelumnya null berarti "ada yang menghalangi". Kalau ada kode lama yang
   * masih membacanya begitu, ia sekarang menolak tautan yang seharusnya boleh
   * terbit — periksa `halangan`, jangan periksa kolom ini.
   */
  naskah: BarisNaskah | null;
  /**
   * Versi form yang akan dikirim, urut sesuai paket — **ujian tulis IKUT di
   * sini**, di ekornya.
   *
   * Sengaja satu daftar, bukan `forms` + `ujian` yang terpisah. Inilah daftar
   * yang dibekukan `terbitkanTautan()`; kalau ujian jadi bidang tersendiri,
   * setiap pemanggil yang sudah ada terus bekerja seperti biasa sambil
   * diam-diam berhenti mengirimkan ujiannya — tanpa satu pun error. Yang
   * memisahkannya untuk keperluan layar adalah `pisahPaket()`.
   */
  forms: BarisForm[];
  /**
   * Apa yang menghalangi pengiriman, dalam kalimat yang bisa dibaca HRD.
   *
   * Kosong berarti tautan bisa diterbitkan. Sengaja daftar, bukan satu pesan:
   * HRD yang harus menekan tombolnya tiga kali untuk menemukan tiga kekurangan
   * akan berhenti membaca pesannya.
   *
   * **Sejak 28 Agustus 2026 tidak ada lagi yang mengisinya.** Naskah dulu
   * satu-satunya penghalang, dan sekarang ia opsional. Bidangnya sengaja
   * DIPERTAHANKAN, bukan dibuang: seluruh layar sudah membacanya dan
   * menampilkan isinya, jadi penghalang berikutnya — apa pun itu — punya
   * tempat yang sudah terpasang di mana-mana. Membuangnya lalu memasangnya
   * kembali nanti berarti ada satu layar yang akan tertinggal.
   */
  halangan: string[];
  /**
   * Yang ada di paket tapi belum punya versi terbit — form, ujian, **dan sejak
   * 28 Agustus 2026 naskah juga**. TIDAK menghalangi: ia dilewati, dan
   * dilewatinya disebutkan namanya.
   *
   * Naskah yang DIPILIH tapi belum terbit tetap disebut di sini, berbeda dari
   * lowongan yang memang tidak memilih naskah sama sekali. Yang pertama
   * pekerjaan setengah jadi — seseorang bermaksud mengirimkan naskah itu dan
   * naskahnya tidak akan sampai; yang kedua keputusan, dan tidak ada yang perlu
   * dikabarkan.
   */
  dilewati: string[];
};

/**
 * Memisahkan satu daftar paket menurut peran: prescreening, form data diri, dan
 * ujian tulis (20 Oktober 2026 — sebelumnya dua: form dan ujian).
 *
 * Dipakai layar yang perlu menyebut keduanya terpisah — jendela konfirmasi
 * pengiriman, ringkasan pemetaan, kartu lowongan. Satu fungsi, bukan
 * `.filter()` yang ditulis ulang di tiap layar: yang ditulis ulang suatu hari
 * ada satu yang memfilter terbalik, dan yang terbaca "tanpa ujian" adalah
 * lowongan yang justru punya ujian.
 */
export function pisahPaket<T extends { peran: PeranForm }>(daftar: T[]) {
  return {
    prescreening: daftar.filter((f) => f.peran === 'PRESCREENING'),
    form: daftar.filter((f) => f.peran === 'FORM'),
    ujian: daftar.filter((f) => f.peran === 'UJIAN'),
  };
}

/**
 * Membaca paket satu lowongan.
 *
 * `positionId` null terjadi untuk tautan yang diterbitkan tanpa lowongan —
 * lamaran yang posisinya belum terbaca. Ditangani terang-terangan, bukan dengan
 * menebak: kalau di seluruh pustaka hanya ada SATU naskah, itu yang dipakai;
 * kalau lebih dari satu, tidak ada dasar untuk memilih dan pengirimannya
 * dihalangi.
 */
export async function paketScreening(
  positionId: string | null,
  /** Client transaksi — wajib dioper kalau dipanggil di dalam transaksi (sambungan kedua = saling menunggu). */
  db: Prisma.TransactionClient = prisma,
): Promise<PaketScreening> {
  if (!positionId) return paketTanpaLowongan(db);

  const posisi = await db.position.findUnique({
    where: { id: positionId },
    select: {
      id: true,
      name: true,
      naskahId: true,
      screeningForms: {
        orderBy: { sequence: 'asc' },
        select: { formId: true, sequence: true },
      },
    },
  });
  if (!posisi) throw new ScreeningError('Lowongan tidak ditemukan.');

  const halangan: string[] = [];
  const dilewati: string[] = [];

  // Lowongan tanpa naskah TIDAK dihalangi (28 Agustus 2026). Sebagian lowongan
  // memang tidak memakai naskah ketentuan, dan formnya tetap harus bisa dikirim.
  // Tidak ada yang dikabarkan di sini pula: ia keputusan, bukan kelalaian, dan
  // peringatan yang muncul pada keadaan yang disengaja berhenti dibaca orang.
  let naskah: BarisNaskah | null = null;
  if (posisi.naskahId) {
    naskah = await naskahAktif(posisi.naskahId, db);
    if (!naskah) {
      // Ini yang tetap dikabarkan: ada yang BERMAKSUD mengirimkan naskah, dan
      // naskahnya tidak akan sampai. Dilewati, bukan menghalangi.
      const akar = await db.agreementDoc.findUnique({
        where: { id: posisi.naskahId },
        select: { judul: true },
      });
      dilewati.push(`${akar?.judul?.trim() || 'Naskah tanpa judul'} (naskah, belum terbit)`);
    }
  }

  const akarForm = posisi.screeningForms.map((f) => f.formId);
  const aktif = await formAktifBanyak(akarForm, db);
  const perKeluarga = new Map(aktif.map((f) => [kunciKeluarga(f), f]));

  const forms: BarisForm[] = [];
  for (const baris of posisi.screeningForms) {
    const versi = perKeluarga.get(baris.formId);
    if (versi) {
      forms.push(versi);
      continue;
    }
    // Judulnya dibaca dari baris akarnya, bukan dari versi aktif yang memang
    // tidak ada — tanpa judul, HRD hanya melihat "satu form dilewati" dan tidak
    // punya cara mengetahui form yang mana.
    const akar = await db.screeningForm.findUnique({
      where: { id: baris.formId },
      select: { judul: true, peran: true },
    });
    const sebutan = akar ? SEBUTAN_PERAN[akar.peran] : 'form';
    dilewati.push(akar?.judul?.trim() || `${sebutan} tanpa judul`);
  }

  return { naskah, forms, halangan, dilewati };
}

/**
 * Paket untuk tautan tanpa lowongan.
 *
 * Sengaja tidak memilih sendiri di antara beberapa naskah. Naskah yang salah
 * kirim tidak memunculkan error — yang terjadi adalah orang menyetujui
 * perjanjian yang bukan untuk posisinya, dan itu baru ketahuan kalau ada yang
 * membandingkan.
 */
async function paketTanpaLowongan(db: Prisma.TransactionClient): Promise<PaketScreening> {
  const aktif = await db.agreementDoc.findMany({
    where: { arsipPada: null, isActive: true, publishedAt: { not: null } },
    select: { id: true, akarId: true },
  });
  const keluarga = [...new Set(aktif.map(kunciKeluarga))];

  // Satu naskah di seluruh pustaka: tidak ada yang bisa tertukar, jadi itu yang
  // dipakai. Formnya tetap kosong — paket form menempel pada lowongan, dan
  // lowongannya belum ada.
  if (keluarga.length === 1) {
    return { naskah: await naskahAktif(keluarga[0], db), forms: [], halangan: [], dilewati: [] };
  }

  // Tidak ada naskah, atau ada beberapa dan tidak ada dasar untuk memilih salah
  // satunya. Keduanya sekarang TANPA NASKAH, bukan ditolak (28 Agustus 2026).
  //
  // Sebelum naskah jadi opsional, menolak memang benar: satu-satunya alternatif
  // adalah menebak naskah mana, dan naskah yang salah kirim tidak memunculkan
  // error — orang menyetujui perjanjian yang bukan untuk posisinya. Sekarang
  // ada alternatif ketiga yang tidak menebak apa pun, yaitu tidak mengirimkan
  // naskah sama sekali. Yang diterima kandidat cuma empat isian baku, dan itu
  // memang seluruh isi tautan untuk lamaran yang lowongannya belum ditetapkan.
  return {
    naskah: null,
    forms: [],
    halangan: [],
    dilewati:
      keluarga.length > 1
        ? [
            `naskah — ada ${keluarga.length} di pustaka dan lamaran ini belum terhubung ke lowongan mana pun, ` +
              'jadi tidak ada dasar untuk memilih salah satunya. Tetapkan lowongannya di halaman Progress rekrutmen.',
          ]
        : [],
  };
}

/**
 * Menyimpan naskah & paket form satu lowongan.
 *
 * Paket ditulis ulang seluruhnya, bukan ditambal: urutannya bermakna (itu urutan
 * tampil di halaman kandidat) dan bisa diacak HRD, jadi menambal baris per baris
 * membuat nomor urut berlubang begitu ada satu yang dikeluarkan.
 */
export async function simpanPaketScreening(
  positionId: string,
  input: {
    naskahAkarId: string | null;
    formAkarIds: string[];
    ujianAkarIds?: string[];
    prescreeningAkarIds?: string[];
  },
  /** Transaksi pemanggil — riwayat tahap aksi lowongan (M2a). */
  db?: Prisma.TransactionClient,
) {
  const q = db ?? prisma;
  // Rangkap dibuang, urutan pertama yang dipertahankan. Satu form dua kali di
  // satu halaman bukan pertanyaan yang ditanyakan dua kali — ia dua kotak
  // dengan id pertanyaan yang sama, dan jawabannya saling menimpa.
  //
  // Prescreening dulu, form data diri, lalu ujian di ekornya, dalam SATU deret
  // nomor urut (20 Oktober 2026 — prescreening ditambahkan di depan). Ketiganya
  // tidak pernah dikirim di tautan yang sama lagi, jadi urutan antarperan tidak
  // terbaca di mana pun; yang dijaga cuma satu deret, bukan tiga.
  //
  // Catatan lama: form dulu, ujian di ekornya, dalam SATU deret nomor urut. Itu urutan tampil
  // di halaman kandidat, dan urutannya memang begitu: orang membaca perjanjian,
  // mengisi keterangan dirinya, lalu baru mengerjakan ujiannya. Deret nomor
  // kedua yang berdiri sendiri berarti dua urutan yang harus tetap sepadan, dan
  // yang menyimpang tidak memunculkan error.
  const formIds = [...new Set(input.formAkarIds)];

  // `ujianAkarIds` yang TIDAK DISEBUT berarti "jangan sentuh ujiannya", bukan
  // "kosongkan". Paketnya ditulis ulang seluruhnya di bawah, jadi pemanggil
  // lama yang belum tahu soal ujian akan menghapus ujian lowongan itu setiap
  // kali ia menyimpan naskah — tanpa memunculkan error, dan yang ketahuan
  // belakangan adalah kandidat yang menerima tautan tanpa ujian di dalamnya.
  //
  // `prescreeningAkarIds` mengikuti aturan yang SAMA persis, dengan alasan yang
  // sama: tombol simpan lama di layar Pemetaan tidak tahu soal prescreening.
  const lamaPerPeran = async (peran: PeranForm) =>
    (
      await q.positionScreeningForm.findMany({
        where: { positionId, form: { peran } },
        orderBy: { sequence: 'asc' },
        select: { formId: true },
      })
    ).map((f) => f.formId);

  const ujianLama = input.ujianAkarIds === undefined ? await lamaPerPeran('UJIAN') : input.ujianAkarIds;
  const prescreeningLama =
    input.prescreeningAkarIds === undefined
      ? await lamaPerPeran('PRESCREENING')
      : input.prescreeningAkarIds;

  const prescreeningIds = [...new Set(prescreeningLama)];
  const tanpaPrescreening = formIds.filter((id) => !prescreeningIds.includes(id));
  const ujianIds = [...new Set(ujianLama)].filter(
    (id) => !formIds.includes(id) && !prescreeningIds.includes(id),
  );
  const semuaIds = [...prescreeningIds, ...tanpaPrescreening, ...ujianIds];

  if (input.naskahAkarId) {
    // `arsipPada` ikut disaring: naskah yang sudah dibuang tidak boleh bisa
    // dipasang kembali lewat panggilan langsung ke API. Layar memang tidak
    // menawarkannya lagi, tapi layar bukan yang menjaga.
    const naskah = await q.agreementDoc.findFirst({
      where: { id: input.naskahAkarId, arsipPada: null },
      select: { id: true, akarId: true },
    });
    if (!naskah) throw new ScreeningError('Naskah yang dipilih tidak ditemukan.');
    if (naskah.akarId !== null) {
      // Yang boleh ditunjuk hanya barisnya yang pertama. Menunjuk versi tertentu
      // berarti lowongan itu berhenti ikut versi baru, diam-diam.
      throw new ScreeningError('Yang dipilih harus naskahnya, bukan salah satu versinya.');
    }
  }

  if (semuaIds.length > 0) {
    const ada = await q.screeningForm.findMany({
      where: { id: { in: semuaIds }, arsipPada: null },
      select: { id: true, akarId: true, judul: true, peran: true },
    });
    if (ada.length !== semuaIds.length) throw new ScreeningError('Ada form yang tidak ditemukan.');
    if (ada.some((f) => f.akarId !== null)) {
      throw new ScreeningError('Yang dipilih harus formnya, bukan salah satu versinya.');
    }

    // Kotak yang salah isi ditolak, bukan diterima diam-diam. Layar memang tidak
    // menawarkan ujian di kotak form, tapi layar bukan yang menjaga — dan yang
    // salah kotak tidak gagal di mana pun: ia cuma disebut "form" di ringkasan
    // yang dibaca sebelum tautan dikirim, lalu jadi ujian yang tidak ada yang
    // menyangka sudah terkirim.
    const per = new Map(ada.map((f) => [f.id, f]));
    const kotak: [string[], PeranForm][] = [
      [prescreeningIds, 'PRESCREENING'],
      [tanpaPrescreening, 'FORM'],
      [ujianIds, 'UJIAN'],
    ];
    for (const [ids, peran] of kotak) {
      for (const id of ids) {
        const f = per.get(id);
        if (f && f.peran !== peran) {
          throw new ScreeningError(
            `“${f.judul.trim() || 'Tanpa judul'}” adalah ${SEBUTAN_PERAN[f.peran]}, bukan ${SEBUTAN_PERAN[peran]}. Pilih di kotaknya sendiri.`,
          );
        }
      }
    }
  }

  const tulis = async (tx: Prisma.TransactionClient) => {
    await tx.position.update({
      where: { id: positionId },
      data: { naskahId: input.naskahAkarId },
    });
    await tx.positionScreeningForm.deleteMany({ where: { positionId } });
    if (semuaIds.length > 0) {
      await tx.positionScreeningForm.createMany({
        data: semuaIds.map((formId, i) => ({ positionId, formId, sequence: i + 1 })),
      });
    }
  };
  if (db) await tulis(db);
  else await prisma.$transaction(tulis);

  return {
    naskahAkarId: input.naskahAkarId,
    formAkarIds: tanpaPrescreening,
    ujianAkarIds: ujianIds,
    prescreeningAkarIds: prescreeningIds,
  };
}

// ============================================================
// DAFTAR PILIHAN UNTUK HALAMAN LOWONGAN
// ============================================================

export type PilihanPustaka = {
  /** Id baris akar — inilah yang disimpan lowongan. */
  akarId: string;
  judul: string;
  /** Nomor versi yang sedang aktif; null berarti belum ada yang terbit. */
  versiAktif: number | null;
};

/**
 * Naskah & form yang bisa dipilih di halaman Lowongan.
 *
 * Yang belum punya versi terbit IKUT ditampilkan, dengan penandanya. HRD sering
 * menyiapkan lowongan dan naskahnya berbarengan, dan menyembunyikan yang masih
 * draf berarti ia harus mengingat sendiri untuk kembali ke sini setelah
 * menerbitkannya — pekerjaan yang paling mudah terlupakan justru karena tidak
 * ada yang mengingatkannya.
 */
export async function pilihanPustaka() {
  const [naskah, form] = await Promise.all([
    prisma.agreementDoc.findMany({
      where: { arsipPada: null },
      orderBy: [{ createdAt: 'asc' }],
      select: { id: true, akarId: true, judul: true, version: true, isActive: true, publishedAt: true },
    }),
    prisma.screeningForm.findMany({
      where: { arsipPada: null },
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        akarId: true,
        judul: true,
        jenisRef: { select: { nama: true } },
        peran: true,
        version: true,
        isActive: true,
        publishedAt: true,
      },
    }),
  ]);

  type Baris = {
    id: string;
    akarId: string | null;
    judul: string;
    version: number | null;
    isActive: boolean;
    publishedAt: Date | null;
  };

  /**
   * Judul keluarga diambil dari versi AKTIF kalau ada, kalau tidak dari versi
   * terbaru. Judul akarnya sendiri bisa jadi sudah diperbaiki ejaannya di versi
   * berikutnya, dan yang harus dibaca HRD adalah judul yang berlaku sekarang.
   */
  const perKeluarga = (baris: Baris[]) => {
    const kelompok = new Map<string, Baris[]>();
    for (const b of baris) {
      const kunci = kunciKeluarga(b);
      const daftar = kelompok.get(kunci) ?? [];
      daftar.push(b);
      kelompok.set(kunci, daftar);
    }

    const hasil: PilihanPustaka[] = [];
    for (const [akarId, daftar] of kelompok) {
      const aktif = daftar.find((d) => d.isActive && d.publishedAt !== null);
      const terbaru = [...daftar].sort((a, b) => (b.version ?? 0) - (a.version ?? 0))[0];
      const dipakai = aktif ?? terbaru;
      hasil.push({
        akarId,
        judul: dipakai.judul.trim() || '(belum diberi judul)',
        versiAktif: aktif?.version ?? null,
      });
    }
    return hasil.sort((a, b) => a.judul.localeCompare(b.judul, 'id-ID'));
  };

  // Jenis dibaca dari baris AKAR, bukan dari versi yang kebetulan terpilih:
  // itulah yang dilihat HRD sebagai "jenis form ini".
  const jenisPer = new Map<string, string>();
  // Ujian tulis tidak berjenis, jadi barisnya memang tidak menyumbang apa pun
  // ke peta ini — dan pembacanya sudah menuliskannya sebagai teks kosong.
  for (const f of form) if (f.jenisRef) jenisPer.set(kunciKeluarga(f), f.jenisRef.nama);

  return {
    naskah: perKeluarga(naskah),
    form: perKeluarga(form).map((f) => ({ ...f, jenis: jenisPer.get(f.akarId) ?? '' })),
  };
}

// ============================================================
// TAHAP YANG DIPAKAI SATU LOWONGAN (20 Oktober 2026)
// ============================================================

/**
 * `PaketTahap` satu lowongan — untuk tindakan server yang perlu tahu tab satu
 * lamaran (gerbang link psikotes, mengundurkan diri).
 *
 * Aturannya SAMA dengan `memakai` di `ringkasSemuaLowongan()`: dihitung dari
 * yang DIPILIH, terbit atau belum; tes yang dimatikan ikut dihitung. Dua
 * pembaca untuk satu pertanyaan memang ada di sini — yang satu untuk seluruh
 * lowongan sekaligus, yang satu untuk satu baris — dan keduanya ditulis
 * berdampingan supaya yang menyunting satu melihat yang lain.
 */
const PILIH_PAKET_TAHAP = {
  id: true,
  naskahId: true,
  modePrescreening: true,
  screeningForms: { select: { form: { select: { peran: true } } } },
  templateKiriman: { where: { jenis: 'PRESCREENING_WA', aktif: true }, select: { id: true } },
  _count: { select: { tests: true } },
} satisfies Prisma.PositionSelect;

function paketDariBaris(p: Prisma.PositionGetPayload<{ select: typeof PILIH_PAKET_TAHAP }>): PaketTahap {
  return {
    prescreening: memakaiPrescreening({
      modePrescreening: p.modePrescreening,
      adaTemplateWa: p.templateKiriman.length > 0,
      adaFormPrescreening: p.screeningForms.some((f) => f.form.peran === 'PRESCREENING'),
    }),
    modePrescreening: p.modePrescreening,
    tes: p._count.tests > 0,
    ujian: p.screeningForms.some((f) => f.form.peran === 'UJIAN'),
  };
}

export async function paketTahapLowongan(
  positionId: string | null,
  /** Client transaksi — riwayat tahap membaca paket sebelum & sesudah aksi lowongan (M2a). */
  db: Prisma.TransactionClient = prisma,
): Promise<PaketTahap | null> {
  if (!positionId) return null;
  const p = await db.position.findUnique({ where: { id: positionId }, select: PILIH_PAKET_TAHAP });
  return p ? paketDariBaris(p) : null;
}

/** Banyak lowongan, satu kueri — pembaca antrean WhatsApp. */
export async function paketTahapBanyak(positionIds: readonly string[]): Promise<Map<string, PaketTahap>> {
  const baris = await prisma.position.findMany({ where: { id: { in: [...positionIds] } }, select: PILIH_PAKET_TAHAP });
  return new Map(baris.map((p) => [p.id, paketDariBaris(p)]));
}

// ============================================================
// RINGKASAN PAKET SELURUH LOWONGAN, SEKALI BACA
// ============================================================

export type RingkasLowongan = {
  id: string;
  /** Ejaan yang jadi jangkar seluruh lamaran lama. */
  name: string;
  /** Pecahannya. Boleh kosong — lowongan lama belum dirinci HRD. */
  jabatan: string | null;
  posisi: string | null;
  isActive: boolean;
  /**
   * Keadaan lowongan saat halaman disusun — `statusLowongan()`, aturan yang sama
   * dengan kartu lowongan. Dipakai menandai baris kandidat "lowongan ditutup"
   * (keputusan HRD 21 Oktober 2026): prosesnya tetap jalan, tapi yang membaca
   * baris itu perlu tahu lowongannya sudah tidak menerima orang.
   */
  status: StatusLowongan;
  /** Judul naskah yang akan dikirim; null berarti ada yang menghalangi. */
  naskah: string | null;
  /** Judul form yang akan dikirim, urut. Boleh kosong — itu sah. */
  forms: string[];
  /** Judul ujian tulis yang akan dikirim, urut. Kosong = lowongan ini tanpa ujian. */
  ujian: string[];
  /** Judul prescreening yang akan dikirim di tahap Lolos CV, urut (20 Oktober 2026). */
  prescreening: string[];
  /**
   * Tahap mana yang DIPAKAI lowongan ini — dasar "tahap yang tidak dipakai
   * dilewati otomatis" di `tahap.ts` (20 Oktober 2026).
   *
   * Dihitung dari yang DIPILIH di pemetaan, terbit atau belum. Yang dipilih
   * tapi belum terbit tetap dihitung memakai: tahapnya tetap ada, cuma isinya
   * yang kosong, dan itu keadaan yang perlu dilihat HRD di tabnya alih-alih
   * dilewati diam-diam (alasan yang sama dengan `lowonganBerujian` dulu).
   * Tes yang sedang dimatikan ikut dihitung untuk alasan yang sama.
   */
  memakai: PaketTahap;
  /** Form yang ada di paket tapi belum terbit. Dilewati, bukan menghalangi. */
  dilewati: string[];
  /** Apa yang membuat tautan screening tidak bisa diterbitkan. */
  halangan: string[];
  /** Kode tes yang akan dikirim, urut. Hanya yang aktif. */
  tes: string[];
  /** Tes di paket yang sedang dimatikan — disebutkan, tidak didiamkan. */
  tesMati: string[];
  /** Sebutan tes untuk layar HRD (`sebutanTesHrd`) per kode — putaran 7: kode mentah tidak tampil. */
  namaTes: Record<string, string>;
  /**
   * Mode WhatsApp, soal prescreening dipasang, template belum ada — kandidatnya
   * tertahan di Lolos CV (H7b). Dasar lencana "template prescreening belum ada".
   */
  templatePrescreeningKurang: boolean;
  /**
   * Mode WhatsApp: lowongan ini punya template prescreening sendiri. Dibaca kotak
   * "Yang terjadi setelah disimpan" (T2.8, 22 Oktober 2026).
   */
  adaTemplateWa: boolean;
  /**
   * Salah satu versi aktif template prescreening WA memakai `{{sow}}`. Tanpa itu,
   * lowongan tanpa link SoW bukan kekurangan (panduan HRD, 20 November 2026).
   */
  templatePakaiSow: boolean;
  /** Tautan SoW Google Docs (`positions.sow_url`) — isi `{{sow}}` mode WhatsApp. */
  sowUrl: string | null;
};

/**
 * Ringkasan "apa yang akan diterima orang" untuk SELURUH lowongan sekaligus.
 *
 * Ada karena layar butuh menjawab pertanyaan itu **sebelum** HRD menekan apa
 * pun: begitu jenjang & posisi dipilih di jendela "Tandai lolos CV", naskah,
 * form, dan paket tesnya harus langsung terbaca. Memanggil `paketScreening()`
 * per lowongan berarti satu perjalanan ke server tiap kali dropdown digeser.
 *
 * Dibaca sekali dengan empat kueri, bukan tiga kueri dikali jumlah lowongan.
 * Aturannya sendiri **tidak diduplikasi** — yang menentukan versi mana yang
 * terbit tetap syarat yang sama dengan `naskahAktif()` dan `formAktifBanyak()`,
 * dan kalimat halangannya sengaja disamakan dengan `paketScreening()`. Kalau
 * suatu saat keduanya berselisih, yang dipercaya adalah `paketScreening()`:
 * dialah yang benar-benar dipakai saat tautan diterbitkan, sedangkan yang di
 * sini hanya menampilkan.
 */
export async function ringkasSemuaLowongan(): Promise<RingkasLowongan[]> {
  const [posisi, naskahTerbit, formTerbit, judulAkarForm, judulAkarNaskah] = await Promise.all([
    prisma.position.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        jabatan: true,
        posisi: true,
        isActive: true,
        openAt: true,
        closeAt: true,
        naskahId: true,
        modePrescreening: true,
        sowUrl: true,
        // isi ikut dibaca (panduan 20 Nov 2026): peringatan {{sow}} kosong hanya untuk template yang memakainya.
        templateKiriman: { where: { jenis: 'PRESCREENING_WA', aktif: true }, select: { id: true, isi: true } },
        screeningForms: {
          orderBy: { sequence: 'asc' },
          select: { formId: true },
        },
        tests: {
          orderBy: { sequence: 'asc' },
          select: { testCode: true, test: { select: { isActive: true, name: true } } },
        },
      },
    }),
    prisma.agreementDoc.findMany({
      where: { arsipPada: null, isActive: true, publishedAt: { not: null } },
      select: { id: true, akarId: true, judul: true },
    }),
    prisma.screeningForm.findMany({
      where: { arsipPada: null, isActive: true, publishedAt: { not: null } },
      select: { id: true, akarId: true, judul: true, peran: true },
    }),
    // Judul baris AKAR, untuk form yang belum punya versi terbit. Tanpa ini HRD
    // hanya melihat "satu form dilewati" tanpa cara mengetahui yang mana.
    prisma.screeningForm.findMany({
      where: { akarId: null },
      select: { id: true, judul: true, peran: true },
    }),
    // Judul baris AKAR naskah, untuk naskah yang dipilih tapi belum terbit.
    prisma.agreementDoc.findMany({ where: { akarId: null }, select: { id: true, judul: true } }),
  ]);

  const naskahPer = new Map(naskahTerbit.map((n) => [kunciKeluarga(n), n.judul]));
  const akarNaskahPer = new Map(judulAkarNaskah.map((n) => [n.id, n.judul]));
  const formPer = new Map(formTerbit.map((f) => [kunciKeluarga(f), f]));
  const akarPer = new Map(judulAkarForm.map((f) => [f.id, f]));

  const bersih = (teks: string | null | undefined, ganti: string) => teks?.trim() || ganti;
  const sekarang = new Date();

  return posisi.map((p) => {
    const halangan: string[] = [];

    // Ujian dipisahkan dari form di sini, bukan dibiarkan tercampur: yang
    // dibaca HRD sebelum menekan kirim adalah "orang ini akan menerima form apa
    // dan ujian apa", dan satu daftar gabungan tidak bisa menjawabnya. Yang
    // DILEWATI sengaja tidak ikut dipisah — sebabnya sama untuk ketiganya (belum
    // ada versi yang terbit) dan tindakannya juga sama.
    const forms: string[] = [];
    const ujian: string[] = [];
    const prescreening: string[] = [];
    const dilewati: string[] = [];
    let pakaiPrescreening = false;
    let pakaiUjian = false;

    // Sejalan dengan `paketScreening()`: tanpa naskah bukan halangan, sedangkan
    // naskah yang dipilih tapi belum terbit tetap disebut sebagai dilewati.
    let naskah: string | null = null;
    if (p.naskahId) {
      const judul = naskahPer.get(p.naskahId);
      if (judul === undefined) {
        dilewati.push(
          `${bersih(akarNaskahPer.get(p.naskahId), 'Naskah tanpa judul')} (naskah, belum terbit)`,
        );
      } else {
        naskah = bersih(judul, '(belum diberi judul)');
      }
    }

    for (const f of p.screeningForms) {
      // Peran dibaca dari AKAR-nya: peran tidak pernah berubah antarversi, dan
      // akar selalu ada walau belum ada versi yang terbit.
      const akar = akarPer.get(f.formId);
      if (akar?.peran === 'PRESCREENING') pakaiPrescreening = true;
      if (akar?.peran === 'UJIAN') pakaiUjian = true;
      const terbit = formPer.get(f.formId);
      if (terbit === undefined) {
        dilewati.push(bersih(akar?.judul, `${akar ? SEBUTAN_PERAN[akar.peran] : 'form'} tanpa judul`));
      } else {
        const tujuan =
          terbit.peran === 'UJIAN' ? ujian : terbit.peran === 'PRESCREENING' ? prescreening : forms;
        tujuan.push(bersih(terbit.judul, '(belum diberi judul)'));
      }
    }

    return {
      id: p.id,
      name: p.name,
      jabatan: p.jabatan?.trim() || null,
      posisi: p.posisi?.trim() || null,
      isActive: p.isActive,
      status: statusLowongan({ aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt }, sekarang),
      naskah,
      forms,
      ujian,
      prescreening,
      dilewati,
      halangan,
      memakai: {
        prescreening: memakaiPrescreening({
          modePrescreening: p.modePrescreening,
          adaTemplateWa: p.templateKiriman.length > 0,
          adaFormPrescreening: pakaiPrescreening,
        }),
        modePrescreening: p.modePrescreening,
        tes: p.tests.length > 0,
        ujian: pakaiUjian,
      },
      tes: p.tests.filter((t) => t.test.isActive).map((t) => t.testCode),
      tesMati: p.tests.filter((t) => !t.test.isActive).map((t) => t.testCode),
      namaTes: Object.fromEntries(p.tests.map((t) => [t.testCode, sebutanTesHrd(t.test.name, t.testCode)])),
      templatePrescreeningKurang: templatePrescreeningKurang({
        modePrescreening: p.modePrescreening,
        adaTemplateWa: p.templateKiriman.length > 0,
        adaFormPrescreening: pakaiPrescreening,
      }),
      adaTemplateWa: p.templateKiriman.length > 0,
      templatePakaiSow: p.templateKiriman.some((t) => t.isi.includes('{{sow}}')),
      sowUrl: p.sowUrl,
    };
  });
}
