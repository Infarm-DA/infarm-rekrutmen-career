import { prisma } from './prisma';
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
  /** Versi naskah yang akan dikirim. Null berarti ada yang menghalangi. */
  naskah: BarisNaskah | null;
  /** Versi form yang akan dikirim, urut sesuai paket. Boleh kosong. */
  forms: BarisForm[];
  /**
   * Apa yang menghalangi pengiriman, dalam kalimat yang bisa dibaca HRD.
   *
   * Kosong berarti tautan bisa diterbitkan. Sengaja daftar, bukan satu pesan:
   * HRD yang harus menekan tombolnya tiga kali untuk menemukan tiga kekurangan
   * akan berhenti membaca pesannya.
   */
  halangan: string[];
  /**
   * Form yang ada di paket tapi belum punya versi terbit. TIDAK menghalangi —
   * ia dilewati, dan dilewatinya disebutkan.
   *
   * Dibedakan dari `halangan` karena tindakannya berbeda: yang di sini boleh
   * dibiarkan (HRD masih menyusun pertanyaannya) sementara yang di halangan
   * membuat tautannya tidak berarti apa pun.
   */
  dilewati: string[];
};

/**
 * Membaca paket satu lowongan.
 *
 * `positionId` null terjadi untuk tautan yang diterbitkan tanpa lowongan —
 * lamaran yang posisinya belum terbaca. Ditangani terang-terangan, bukan dengan
 * menebak: kalau di seluruh pustaka hanya ada SATU naskah, itu yang dipakai;
 * kalau lebih dari satu, tidak ada dasar untuk memilih dan pengirimannya
 * dihalangi.
 */
export async function paketScreening(positionId: string | null): Promise<PaketScreening> {
  if (!positionId) return paketTanpaLowongan();

  const posisi = await prisma.position.findUnique({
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

  let naskah: BarisNaskah | null = null;
  if (!posisi.naskahId) {
    halangan.push(
      `Lowongan “${posisi.name}” belum punya naskah perjanjian. Pilih naskahnya di halaman Lowongan — ` +
        'form tanpa naskah tidak menyetujui apa pun.',
    );
  } else {
    naskah = await naskahAktif(posisi.naskahId);
    if (!naskah) {
      halangan.push(
        `Naskah perjanjian untuk lowongan “${posisi.name}” belum punya versi yang terbit. ` +
          'Terbitkan dulu di halaman Dokumen & Form — draf tidak bisa dibuka kandidat mana pun.',
      );
    }
  }

  const akarForm = posisi.screeningForms.map((f) => f.formId);
  const aktif = await formAktifBanyak(akarForm);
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
    const akar = await prisma.screeningForm.findUnique({
      where: { id: baris.formId },
      select: { judul: true },
    });
    dilewati.push(akar?.judul?.trim() || 'form tanpa judul');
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
async function paketTanpaLowongan(): Promise<PaketScreening> {
  const aktif = await prisma.agreementDoc.findMany({
    where: { isActive: true, publishedAt: { not: null } },
    select: { id: true, akarId: true },
  });
  const keluarga = [...new Set(aktif.map(kunciKeluarga))];

  if (keluarga.length === 0) {
    return {
      naskah: null,
      forms: [],
      halangan: [
        'Belum ada naskah perjanjian yang terbit. Susun dan terbitkan dulu di halaman Dokumen & Form.',
      ],
      dilewati: [],
    };
  }

  if (keluarga.length > 1) {
    return {
      naskah: null,
      forms: [],
      halangan: [
        'Lamaran ini belum terhubung ke lowongan mana pun, dan di pustaka ada ' +
          `${keluarga.length} naskah perjanjian — tidak ada dasar untuk memilih salah satunya. ` +
          'Tetapkan lowongannya dulu di halaman Progress rekrutmen.',
      ],
      dilewati: [],
    };
  }

  // Satu naskah di seluruh pustaka: tidak ada yang bisa tertukar. Formnya tetap
  // kosong — paket form menempel pada lowongan, dan lowongannya belum ada.
  return { naskah: await naskahAktif(keluarga[0]), forms: [], halangan: [], dilewati: [] };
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
  input: { naskahAkarId: string | null; formAkarIds: string[] },
) {
  // Rangkap dibuang, urutan pertama yang dipertahankan. Satu form dua kali di
  // satu halaman bukan pertanyaan yang ditanyakan dua kali — ia dua kotak
  // dengan id pertanyaan yang sama, dan jawabannya saling menimpa.
  const formIds = [...new Set(input.formAkarIds)];

  if (input.naskahAkarId) {
    const naskah = await prisma.agreementDoc.findUnique({
      where: { id: input.naskahAkarId },
      select: { id: true, akarId: true },
    });
    if (!naskah) throw new ScreeningError('Naskah yang dipilih tidak ditemukan.');
    if (naskah.akarId !== null) {
      // Yang boleh ditunjuk hanya barisnya yang pertama. Menunjuk versi tertentu
      // berarti lowongan itu berhenti ikut versi baru, diam-diam.
      throw new ScreeningError('Yang dipilih harus naskahnya, bukan salah satu versinya.');
    }
  }

  if (formIds.length > 0) {
    const ada = await prisma.screeningForm.findMany({
      where: { id: { in: formIds } },
      select: { id: true, akarId: true },
    });
    if (ada.length !== formIds.length) throw new ScreeningError('Ada form yang tidak ditemukan.');
    if (ada.some((f) => f.akarId !== null)) {
      throw new ScreeningError('Yang dipilih harus formnya, bukan salah satu versinya.');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.position.update({
      where: { id: positionId },
      data: { naskahId: input.naskahAkarId },
    });
    await tx.positionScreeningForm.deleteMany({ where: { positionId } });
    if (formIds.length > 0) {
      await tx.positionScreeningForm.createMany({
        data: formIds.map((formId, i) => ({ positionId, formId, sequence: i + 1 })),
      });
    }
  });

  return { naskahAkarId: input.naskahAkarId, formAkarIds: formIds };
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
      orderBy: [{ createdAt: 'asc' }],
      select: { id: true, akarId: true, judul: true, version: true, isActive: true, publishedAt: true },
    }),
    prisma.screeningForm.findMany({
      orderBy: [{ createdAt: 'asc' }],
      select: {
        id: true,
        akarId: true,
        judul: true,
        jenis: true,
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

  const jenisPer = new Map<string, string>();
  for (const f of form) jenisPer.set(kunciKeluarga(f), f.jenis);

  return {
    naskah: perKeluarga(naskah),
    form: perKeluarga(form).map((f) => ({ ...f, jenis: jenisPer.get(f.akarId) ?? 'LANJUTAN' })),
  };
}
