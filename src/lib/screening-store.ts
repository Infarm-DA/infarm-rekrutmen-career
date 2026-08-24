import type { JenisForm as JenisFormDb } from '@prisma/client';
import { prisma } from './prisma';
import {
  periksaFormTerbit,
  periksaNaskahTerbit,
  rapikanDraf,
  rapikanNaskah,
  type FormDraf,
  type NaskahDraf,
} from './screening';

/**
 * Pustaka naskah perjanjian & pustaka form screening.
 *
 * Aturannya di `screening.ts` (murni, bisa diuji tanpa database); yang di sini
 * hanya urusan menulis dan membaca. Pemisahan itu yang membuat `cek:screening`
 * bisa menguji aturannya tanpa Postgres menyala.
 *
 * DUA PUSTAKA, bukan satu form tunggal (22 Agustus 2026). Sebelumnya naskah dan
 * daftar pertanyaan duduk di satu baris yang sama dan hanya satu yang aktif di
 * seluruh aplikasi — cukup selama semua lowongan memakai naskah yang sama.
 *
 * Dua hal dijaga sepanjang berkas ini, dan keduanya berlaku untuk kedua pustaka:
 *
 *  - **Versi yang sudah terbit tidak pernah disunting dan tidak pernah
 *    dihapus.** Kandidat yang menekan "saya setuju" terikat pada naskah yang dia
 *    baca; kalau naskah itu bisa berubah sesudahnya, persetujuannya tidak
 *    membuktikan apa pun.
 *  - **Draf paling banyak satu per naskah/form.** Dua draf berarti dua naskah
 *    yang kelihatan sama-sama siap, dan tidak ada layar yang bisa memberi tahu
 *    mana yang akan terbit.
 *
 * Satu naskah = satu "keluarga" baris: versi pertama jadi AKAR, versi
 * berikutnya menunjuk akar itu lewat `akarId`. Lowongan menunjuk akarnya, bukan
 * versinya — kalau menunjuk versi, menerbitkan naskah baru tidak akan pernah
 * sampai ke kandidat dan tidak ada layar yang menyebutkan kenapa.
 */

export class ScreeningError extends Error {}

/** Kunci keluarga satu baris: id akarnya, atau id barisnya sendiri kalau ia akar. */
export function kunciKeluarga(baris: { id: string; akarId: string | null }): string {
  return baris.akarId ?? baris.id;
}

/** Semua baris satu keluarga: akarnya sendiri + yang menunjuk akar itu. */
function seKeluarga(akarId: string) {
  return { OR: [{ id: akarId }, { akarId }] };
}

// ============================================================
// PUSTAKA NASKAH PERJANJIAN
// ============================================================

/**
 * Bawaan naskah baru. Isinya SENGAJA kosong — bukan contoh naskah.
 *
 * Naskah perjanjian adalah dokumen yang mengikat orang. Mengisinya dengan contoh
 * berarti ada kemungkinan contoh itu terbit apa adanya, dan yang terikat
 * padanya orang sungguhan. Kalau kosong, penerbitan ditolak dan tidak ada yang
 * bisa lewat tanpa disengaja.
 */
const BAWAAN_NASKAH = {
  judul: '',
  naskah: '',
  labelSetuju: 'Saya setuju dan bersedia lanjut',
  labelTolak: 'Saya tidak bersedia',
  pesanSelesai:
    'Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. ' +
    'Kalau lanjut, link tes akan kami kirim ke email Anda.',
};

const isiNaskah = {
  id: true,
  akarId: true,
  version: true,
  judul: true,
  naskah: true,
  labelSetuju: true,
  labelTolak: true,
  pesanSelesai: true,
  publishedAt: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true } },
  _count: { select: { submissions: true, lowongan: true } },
} as const;

export type BarisNaskah = Awaited<ReturnType<typeof daftarNaskah>>[number];

/** Seluruh versi naskah, terbaru di atas. Draf selalu di atas versi terbitnya. */
export async function daftarNaskah() {
  return prisma.agreementDoc.findMany({
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    select: isiNaskah,
  });
}

/**
 * Versi naskah yang dipakai tautan baru untuk satu keluarga.
 *
 * Yang diambil hanya versi TERBIT dan AKTIF — draf tidak boleh bisa dibuka
 * siapa pun, walau alamatnya ditebak.
 */
export async function naskahAktif(akarId: string) {
  return prisma.agreementDoc.findFirst({
    where: { ...seKeluarga(akarId), isActive: true, publishedAt: { not: null } },
    select: isiNaskah,
  });
}

/** Berapa naskah (bukan versi) yang punya versi aktif. Dipakai layar peringatan. */
export async function jumlahNaskahSiap() {
  const baris = await prisma.agreementDoc.findMany({
    where: { isActive: true, publishedAt: { not: null } },
    select: { id: true, akarId: true },
  });
  return new Set(baris.map(kunciKeluarga)).size;
}

/**
 * Membuat naskah BARU — keluarga baru, dimulai dari kosong.
 *
 * Berbeda dari `buatDrafNaskah()` yang menyalin naskah yang sudah ada. Dua
 * tombol yang berbeda karena maksudnya berbeda: yang ini "tambah naskah", yang
 * itu "ubah naskah yang sudah ada".
 */
export async function buatNaskah(olehId: string, judul?: string) {
  // Judul boleh ikut sejak awal — jendela "Tambah naskah" menanyakannya lebih
  // dulu. Naskah tanpa judul cuma bisa disebut "(belum diberi judul)" di daftar
  // dan di halaman Lowongan, dan yang harus memilihnya di sana tidak punya cara
  // membedakan dua di antaranya.
  return prisma.agreementDoc.create({
    data: { ...BAWAAN_NASKAH, judul: judul?.trim() || '', createdById: olehId },
    select: isiNaskah,
  });
}

/**
 * Membuat draf versi baru dari satu naskah, DISALIN dari versi yang aktif.
 *
 * Disalin, bukan dimulai dari kosong: perubahan naskah perjanjian hampir selalu
 * berupa penyesuaian satu-dua kalimat, dan mengetik ulang seluruhnya justru
 * mengundang bagian yang seharusnya tetap ikut berubah tanpa disengaja.
 *
 * Kalau keluarga itu sudah punya draf, draf itu yang dikembalikan.
 */
export async function buatDrafNaskah(akarId: string, olehId: string) {
  const ada = await prisma.agreementDoc.findFirst({
    where: { ...seKeluarga(akarId), publishedAt: null },
    select: isiNaskah,
  });
  if (ada) return ada;

  const sumber =
    (await naskahAktif(akarId)) ??
    (await prisma.agreementDoc.findFirst({
      where: seKeluarga(akarId),
      orderBy: { version: 'desc' },
      select: isiNaskah,
    }));
  if (!sumber) throw new ScreeningError('Naskah tidak ditemukan.');

  return prisma.agreementDoc.create({
    data: {
      akarId,
      judul: sumber.judul,
      naskah: sumber.naskah,
      labelSetuju: sumber.labelSetuju,
      labelTolak: sumber.labelTolak,
      pesanSelesai: sumber.pesanSelesai,
      createdById: olehId,
    },
    select: isiNaskah,
  });
}

async function ambilDrafNaskah(id: string) {
  const baris = await prisma.agreementDoc.findUnique({
    where: { id },
    select: { id: true, akarId: true, publishedAt: true, _count: { select: { versiLain: true } } },
  });
  if (!baris) throw new ScreeningError('Naskah tidak ditemukan.');
  if (baris.publishedAt !== null) {
    throw new ScreeningError(
      'Naskah ini sudah terbit dan tidak bisa disunting lagi. Kandidat yang menyetujuinya ' +
        'terikat pada naskah itu. Buat versi baru untuk mengubahnya.',
    );
  }
  return baris;
}

export async function simpanDrafNaskah(id: string, draf: NaskahDraf) {
  await ambilDrafNaskah(id);
  const bersih = rapikanNaskah(draf);

  return prisma.agreementDoc.update({
    where: { id },
    data: {
      judul: bersih.judul,
      naskah: bersih.naskah,
      labelSetuju: bersih.labelSetuju,
      labelTolak: bersih.labelTolak,
      pesanSelesai: bersih.pesanSelesai,
    },
    select: isiNaskah,
  });
}

/**
 * Menghapus SATU versi naskah — draf maupun yang sudah terbit.
 *
 * Sejak 24 Agustus 2026 versi terbit boleh dihapus, menyimpang dari aturan lama
 * "yang sudah terbit tidak pernah bisa dihapus". Yang sebenarnya dijaga aturan
 * itu bukan barisnya, melainkan **bukti persetujuan orang**: kandidat yang
 * menekan "saya setuju" terikat pada naskah yang dia baca, dan naskah itu harus
 * tetap bisa dibuka bertahun-tahun kemudian. Versi terbit yang **belum pernah
 * disetujui siapa pun** tidak menyimpan bukti apa-apa — ia cuma salah ketik yang
 * terlanjur diterbitkan, dan memaksanya tinggal selamanya membuat daftar versi
 * penuh baris yang tidak boleh dipakai tapi tidak bisa dibuang.
 *
 * TIGA PENOLAKAN, dan ketiganya soal rujukan yang akan putus:
 *
 *  1. **Sudah ada yang menyetujuinya.** Ini yang tidak pernah boleh ditawar.
 *  2. **Akar yang masih ditunjuk versi lain.** Seluruh keluarganya kehilangan
 *     penanda, dan versi-versi lain jadi yatim.
 *  3. **Akar yang masih dipakai lowongan.** Relasinya `onDelete: SetNull`, jadi
 *     database TIDAK akan menolak — ia justru diam-diam mengosongkan naskah
 *     lowongan itu, dan yang ketahuan belakangan adalah tautan screening yang
 *     berhenti bisa diterbitkan.
 *
 * Kalau yang dihapus versi yang sedang BERLAKU, versi terbit tertinggi yang
 * tersisa menggantikannya. Tanpa itu, keluarganya tidak punya versi berlaku
 * sama sekali — dan pertanyaan "versi mana yang diterima kandidat" dijawab
 * "tidak ada", yang tidak pernah merupakan jawaban yang berguna.
 */
export async function hapusVersiNaskah(id: string) {
  const baris = await prisma.agreementDoc.findUnique({
    where: { id },
    select: {
      id: true,
      akarId: true,
      version: true,
      publishedAt: true,
      isActive: true,
      _count: { select: { versiLain: true, submissions: true, lowongan: true } },
    },
  });
  if (!baris) throw new ScreeningError('Naskah tidak ditemukan.');

  if (baris._count.submissions > 0) {
    throw new ScreeningError(
      `Versi ini tidak bisa dihapus: ${baris._count.submissions} kandidat sudah menyetujuinya. ` +
        'Naskah yang mereka baca harus tetap bisa dibuka — itulah yang membuktikan apa yang ' +
        'mereka setujui. Kalau tidak dipakai lagi, berlakukan versi lain.',
    );
  }

  if (baris.akarId === null && baris._count.versiLain > 0) {
    throw new ScreeningError(
      'Versi pertama naskah ini tidak bisa dihapus karena sudah ada versi lanjutannya. ' +
        'Hapus versi lanjutannya lebih dulu, atau hapus seluruh naskahnya.',
    );
  }

  if (baris._count.lowongan > 0) {
    throw new ScreeningError(
      `Naskah ini masih dipakai ${baris._count.lowongan} lowongan. Lepaskan dulu di halaman ` +
        'Lowongan — kalau dihapus sekarang, lowongan itu kehilangan naskahnya tanpa ada yang ' +
        'memberi tahu, dan tautan screening-nya berhenti bisa diterbitkan.',
    );
  }

  const akar = kunciKeluarga(baris);

  return prisma.$transaction(async (tx) => {
    await tx.agreementDoc.delete({ where: { id } });

    if (!baris.isActive) return { versi: baris.version, gantinya: null as number | null };

    const sisa = await tx.agreementDoc.findFirst({
      where: { ...seKeluarga(akar), publishedAt: { not: null } },
      orderBy: { version: 'desc' },
      select: { id: true, version: true },
    });
    if (!sisa) return { versi: baris.version, gantinya: null as number | null };

    await tx.agreementDoc.update({ where: { id: sisa.id }, data: { isActive: true } });
    return { versi: baris.version, gantinya: sisa.version };
  });
}

/**
 * Menerbitkan draf naskah: diberi nomor versi dan dibekukan.
 *
 * Nomor versi dihitung PER NASKAH, bukan menyeluruh. Kalau menyeluruh, naskah
 * Staff bisa melompat dari v1 ke v5 hanya karena naskah lain ikut diterbitkan
 * di antaranya — dan lompatan itu akan ditanyakan orang setiap kali riwayat
 * persetujuan dibaca.
 *
 * TERBIT DAN BERLAKU DIPISAH (24 Agustus 2026). Sebelumnya menerbitkan selalu
 * sekaligus memberlakukan, jadi tidak ada cara menyiapkan naskah pengganti lebih
 * dulu: begitu tombolnya ditekan, seluruh kandidat lowongan itu langsung
 * menerima naskah baru — termasuk kalau HRD baru mau memakainya bulan depan.
 * Sekarang menerbitkan hanya membekukan; memberlakukan tindakan tersendiri.
 *
 * SATU PENGECUALIAN: kalau keluarganya belum punya satu pun versi berlaku,
 * penerbitan pertama LANGSUNG berlaku walau tidak diminta. "Berlaku" menjawab
 * pertanyaan *versi mana dari naskah ini yang diterima kandidat* — bukan
 * *apakah naskah ini dipakai*, yang ditentukan lowongan. Keluarga tanpa versi
 * berlaku menjawab pertanyaan itu dengan "tidak ada", dan itu tidak pernah
 * merupakan keadaan yang sengaja dituju siapa pun.
 */
export async function terbitkanNaskah(id: string, berlakukan: boolean) {
  await ambilDrafNaskah(id);

  const draf = await prisma.agreementDoc.findUniqueOrThrow({ where: { id }, select: isiNaskah });

  const masalah = periksaNaskahTerbit({
    judul: draf.judul,
    naskah: draf.naskah,
    labelSetuju: draf.labelSetuju,
    labelTolak: draf.labelTolak,
    pesanSelesai: draf.pesanSelesai,
  });
  if (masalah.length > 0) {
    throw new ScreeningError(`Naskah belum bisa diterbitkan. ${masalah.map((m) => m.pesan).join(' • ')}`);
  }

  const akar = kunciKeluarga(draf);

  return prisma.$transaction(async (tx) => {
    const tertinggi = await tx.agreementDoc.aggregate({
      where: seKeluarga(akar),
      _max: { version: true },
    });
    const versi = (tertinggi._max.version ?? 0) + 1;

    const sudahAda = await tx.agreementDoc.count({
      where: { ...seKeluarga(akar), isActive: true, publishedAt: { not: null } },
    });
    const jadiBerlaku = berlakukan || sudahAda === 0;

    if (jadiBerlaku) {
      // Yang lama dinonaktifkan, TIDAK dihapus: persetujuan yang sudah tercatat
      // merujuknya, dan riwayat yang hilang tidak bisa dipulihkan.
      await tx.agreementDoc.updateMany({
        where: { ...seKeluarga(akar), isActive: true },
        data: { isActive: false },
      });
    }

    const baris = await tx.agreementDoc.update({
      where: { id },
      data: { version: versi, publishedAt: new Date(), isActive: jadiBerlaku },
      select: isiNaskah,
    });
    return { baris, jadiBerlaku, dipaksaBerlaku: jadiBerlaku && !berlakukan };
  });
}

/**
 * Kembali memakai versi terbit yang lama dari naskah yang sama.
 *
 * Ada karena naskah baru bisa saja keliru dan sudah terbit. Yang tersedia bukan
 * "batalkan" — versi yang terbit tidak pernah ditarik — melainkan berpindah
 * kembali ke versi yang sebelumnya dipakai.
 */
export async function aktifkanNaskah(id: string) {
  const baris = await prisma.agreementDoc.findUnique({
    where: { id },
    select: { id: true, akarId: true, publishedAt: true, isActive: true },
  });
  if (!baris) throw new ScreeningError('Naskah tidak ditemukan.');
  if (baris.publishedAt === null) throw new ScreeningError('Draf belum bisa dipakai. Terbitkan dulu.');
  if (baris.isActive) throw new ScreeningError('Versi ini memang yang sedang dipakai.');

  const akar = kunciKeluarga(baris);

  return prisma.$transaction(async (tx) => {
    await tx.agreementDoc.updateMany({
      where: { ...seKeluarga(akar), isActive: true },
      data: { isActive: false },
    });
    return tx.agreementDoc.update({
      where: { id },
      data: { isActive: true },
      select: isiNaskah,
    });
  });
}

// ============================================================
// PUSTAKA FORM PERTANYAAN
// ============================================================

const isiForm = {
  id: true,
  akarId: true,
  version: true,
  judul: true,
  jenis: true,
  publishedAt: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true } },
  _count: { select: { terkirim: true, paketLowongan: true } },
  pertanyaan: {
    orderBy: { sequence: 'asc' },
    select: {
      id: true,
      sequence: true,
      label: true,
      bentuk: true,
      hint: true,
      pilihan: true,
      wajib: true,
    },
  },
} as const;

export type BarisForm = Awaited<ReturnType<typeof daftarForm>>[number];

export async function daftarForm() {
  return prisma.screeningForm.findMany({
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    select: isiForm,
  });
}

export async function formAktif(akarId: string) {
  return prisma.screeningForm.findFirst({
    where: { ...seKeluarga(akarId), isActive: true, publishedAt: { not: null } },
    select: isiForm,
  });
}

/**
 * Versi aktif dari beberapa keluarga form sekaligus.
 *
 * Satu kueri untuk seluruh paket, bukan satu kueri per form: paket bisa berisi
 * tiga form, dan tiga kueri berurutan di jalur "terbitkan tautan" akan terasa
 * saat pengiriman massal 100 orang.
 */
export async function formAktifBanyak(akarIds: string[]) {
  if (akarIds.length === 0) return [];
  return prisma.screeningForm.findMany({
    where: {
      isActive: true,
      publishedAt: { not: null },
      OR: [{ id: { in: akarIds } }, { akarId: { in: akarIds } }],
    },
    select: isiForm,
  });
}

export async function buatForm(olehId: string, jenis: JenisFormDb) {
  return prisma.screeningForm.create({
    data: { judul: '', jenis, createdById: olehId },
    select: isiForm,
  });
}

/** Draf versi baru satu form, disalin dari versi aktifnya. Lihat `buatDrafNaskah()`. */
export async function buatDrafForm(akarId: string, olehId: string) {
  const ada = await prisma.screeningForm.findFirst({
    where: { ...seKeluarga(akarId), publishedAt: null },
    select: isiForm,
  });
  if (ada) return ada;

  const sumber =
    (await formAktif(akarId)) ??
    (await prisma.screeningForm.findFirst({
      where: seKeluarga(akarId),
      orderBy: { version: 'desc' },
      select: isiForm,
    }));
  if (!sumber) throw new ScreeningError('Form tidak ditemukan.');

  return prisma.screeningForm.create({
    data: {
      akarId,
      judul: sumber.judul,
      jenis: sumber.jenis,
      createdById: olehId,
      pertanyaan: {
        create: sumber.pertanyaan.map((p) => ({
          sequence: p.sequence,
          label: p.label,
          bentuk: p.bentuk,
          hint: p.hint,
          pilihan: p.pilihan,
          wajib: p.wajib,
        })),
      },
    },
    select: isiForm,
  });
}

async function ambilDrafForm(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: { id: true, akarId: true, publishedAt: true, _count: { select: { versiLain: true } } },
  });
  if (!form) throw new ScreeningError('Form tidak ditemukan.');
  if (form.publishedAt !== null) {
    throw new ScreeningError(
      'Form ini sudah terbit dan tidak bisa disunting lagi. Kandidat yang menjawabnya menjawab ' +
        'pertanyaan itu. Buat versi baru untuk mengubahnya.',
    );
  }
  return form;
}

/**
 * Menyimpan draf form. Pertanyaannya ditulis ulang seluruhnya, bukan ditambal.
 *
 * Ditulis ulang karena urutan pertanyaan bermakna dan bisa diacak HRD; menambal
 * baris per baris membuat nomor urut berlubang begitu ada satu yang dikeluarkan.
 * Aman dilakukan karena draf belum pernah dijawab siapa pun.
 */
export async function simpanDrafForm(id: string, draf: FormDraf) {
  await ambilDrafForm(id);
  const bersih = rapikanDraf(draf);

  return prisma.$transaction(async (tx) => {
    await tx.screeningQuestion.deleteMany({ where: { formId: id } });
    await tx.screeningForm.update({
      where: { id },
      data: {
        judul: bersih.judul,
        jenis: bersih.jenis,
        pertanyaan: {
          create: bersih.pertanyaan.map((p, i) => ({
            sequence: i + 1,
            label: p.label,
            bentuk: p.bentuk,
            hint: p.hint,
            pilihan: p.pilihan,
            wajib: p.wajib,
          })),
        },
      },
    });
    return tx.screeningForm.findUniqueOrThrow({ where: { id }, select: isiForm });
  });
}

export async function hapusDrafForm(id: string) {
  const form = await ambilDrafForm(id);
  if (form.akarId === null && form._count.versiLain > 0) {
    throw new ScreeningError('Versi pertama form ini tidak bisa dibuang karena sudah ada versi lanjutannya.');
  }
  await prisma.screeningForm.delete({ where: { id } });
}

export async function terbitkanForm(id: string) {
  await ambilDrafForm(id);

  const draf = await prisma.screeningForm.findUniqueOrThrow({ where: { id }, select: isiForm });

  const masalah = periksaFormTerbit({
    judul: draf.judul,
    jenis: draf.jenis,
    pertanyaan: draf.pertanyaan.map((p) => ({
      label: p.label,
      bentuk: p.bentuk,
      hint: p.hint,
      pilihan: p.pilihan,
      wajib: p.wajib,
    })),
  });

  if (masalah.length > 0) {
    const daftar = masalah
      .map((m) => (m.pertanyaan ? `Pertanyaan ${m.pertanyaan}: ${m.pesan}` : m.pesan))
      .join(' • ');
    throw new ScreeningError(`Form belum bisa diterbitkan. ${daftar}`);
  }

  const akar = kunciKeluarga(draf);

  return prisma.$transaction(async (tx) => {
    const tertinggi = await tx.screeningForm.aggregate({
      where: seKeluarga(akar),
      _max: { version: true },
    });
    const versi = (tertinggi._max.version ?? 0) + 1;

    await tx.screeningForm.updateMany({
      where: { ...seKeluarga(akar), isActive: true },
      data: { isActive: false },
    });

    return tx.screeningForm.update({
      where: { id },
      data: { version: versi, publishedAt: new Date(), isActive: true },
      select: isiForm,
    });
  });
}

export async function aktifkanForm(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: { id: true, akarId: true, publishedAt: true, isActive: true },
  });
  if (!form) throw new ScreeningError('Form tidak ditemukan.');
  if (form.publishedAt === null) throw new ScreeningError('Draf belum bisa dipakai. Terbitkan dulu.');
  if (form.isActive) throw new ScreeningError('Versi ini memang yang sedang dipakai.');

  const akar = kunciKeluarga(form);

  return prisma.$transaction(async (tx) => {
    await tx.screeningForm.updateMany({
      where: { ...seKeluarga(akar), isActive: true },
      data: { isActive: false },
    });
    return tx.screeningForm.update({ where: { id }, data: { isActive: true }, select: isiForm });
  });
}
