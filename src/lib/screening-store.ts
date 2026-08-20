import { prisma } from './prisma';
import { periksaFormTerbit, rapikanDraf, type FormDraf } from './screening';

/**
 * Penyimpanan form screening.
 *
 * Aturannya di `screening.ts` (murni, bisa diuji tanpa database); yang di sini
 * hanya urusan menulis dan membaca. Pemisahan itu yang membuat `cek:screening`
 * bisa menguji aturannya tanpa Postgres menyala.
 *
 * Satu hal yang dijaga sepanjang berkas ini: **form yang sudah terbit tidak
 * pernah disunting dan tidak pernah dihapus.** Kandidat yang menekan "saya
 * setuju" terikat pada naskah yang dia baca; kalau naskah itu bisa berubah
 * sesudahnya, persetujuannya tidak membuktikan apa pun.
 */

export class ScreeningError extends Error {}

/** Bawaan untuk draf pertama. Naskahnya SENGAJA kosong — lihat catatan di bawah. */
const BAWAAN = {
  judul: 'Screening awal',
  /**
   * Kosong, bukan contoh naskah.
   *
   * Naskah perjanjian adalah dokumen yang mengikat orang. Mengisinya dengan
   * contoh berarti ada kemungkinan contoh itu terbit apa adanya — dan yang
   * terikat padanya orang sungguhan. Kalau kosong, penerbitan ditolak dan
   * tidak ada yang bisa lewat tanpa disengaja.
   */
  naskah: '',
  labelSetuju: 'Saya setuju dan bersedia lanjut',
  labelTolak: 'Saya tidak bersedia',
  pesanSelesai:
    'Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. ' +
    'Kalau lanjut, link tes akan kami kirim ke email Anda.',
};

const isiForm = {
  id: true,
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

/** Seluruh form, yang terbaru di atas. Draf selalu paling atas. */
export async function daftarForm() {
  return prisma.screeningForm.findMany({
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    select: isiForm,
  });
}

/**
 * Form yang dipakai tautan baru. Null kalau HRD belum menerbitkan satu pun.
 *
 * Dipakai halaman kandidat nanti. Yang diambil hanya form TERBIT dan AKTIF —
 * draf tidak boleh bisa dibuka siapa pun, walau alamatnya ditebak.
 */
export async function formAktif() {
  return prisma.screeningForm.findFirst({
    where: { isActive: true, publishedAt: { not: null } },
    select: isiForm,
  });
}

/**
 * Draf yang sedang dikerjakan. Paling banyak SATU pada satu waktu.
 *
 * Dibatasi satu dengan sengaja: dua draf berarti dua naskah yang kelihatan
 * sama-sama siap, dan tidak ada di layar mana pun yang memberi tahu mana yang
 * sebenarnya akan terbit.
 */
export async function drafBerjalan() {
  return prisma.screeningForm.findFirst({
    where: { publishedAt: null },
    select: isiForm,
  });
}

/**
 * Membuat draf baru, disalin dari versi yang sedang aktif.
 *
 * Disalin, bukan dimulai dari kosong: perubahan naskah perjanjian hampir selalu
 * berupa penyesuaian satu-dua kalimat, dan mengetik ulang seluruhnya justru
 * mengundang bagian yang seharusnya tetap ikut berubah tanpa disengaja.
 *
 * Kalau sudah ada draf, draf itu yang dikembalikan — bukan dibuat yang kedua.
 */
export async function buatDraf(olehId: string) {
  const ada = await drafBerjalan();
  if (ada) return ada;

  const sumber = await formAktif();

  const dibuat = await prisma.screeningForm.create({
    data: {
      judul: sumber?.judul ?? BAWAAN.judul,
      naskah: sumber?.naskah ?? BAWAAN.naskah,
      labelSetuju: sumber?.labelSetuju ?? BAWAAN.labelSetuju,
      labelTolak: sumber?.labelTolak ?? BAWAAN.labelTolak,
      pesanSelesai: sumber?.pesanSelesai ?? BAWAAN.pesanSelesai,
      createdById: olehId,
      pertanyaan: {
        create: (sumber?.pertanyaan ?? []).map((p) => ({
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

  return dibuat;
}

async function ambilDraf(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: { id: true, publishedAt: true },
  });
  if (!form) throw new ScreeningError('Form tidak ditemukan.');
  if (form.publishedAt !== null) {
    throw new ScreeningError(
      'Form ini sudah terbit dan tidak bisa disunting lagi. Kandidat yang menyetujuinya ' +
        'terikat pada naskah itu. Buat draf baru untuk mengubahnya.',
    );
  }
  return form;
}

/**
 * Menyimpan draf. Pertanyaannya ditulis ulang seluruhnya, bukan ditambal.
 *
 * Ditulis ulang karena urutan pertanyaan bermakna dan bisa diacak HRD; menambal
 * baris per baris membuat nomor urut berlubang begitu ada satu yang dikeluarkan.
 * Aman dilakukan karena draf belum pernah dijawab siapa pun.
 */
export async function simpanDraf(id: string, draf: FormDraf) {
  await ambilDraf(id);
  const bersih = rapikanDraf(draf);

  return prisma.$transaction(async (tx) => {
    await tx.screeningQuestion.deleteMany({ where: { formId: id } });
    await tx.screeningForm.update({
      where: { id },
      data: {
        judul: bersih.judul,
        naskah: bersih.naskah,
        labelSetuju: bersih.labelSetuju,
        labelTolak: bersih.labelTolak,
        pesanSelesai: bersih.pesanSelesai,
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

/** Membuang draf. Yang sudah terbit tidak pernah bisa dihapus. */
export async function hapusDraf(id: string) {
  await ambilDraf(id);
  await prisma.screeningForm.delete({ where: { id } });
}

/**
 * Menerbitkan draf: diberi nomor versi, dibekukan, dan langsung dipakai.
 *
 * Pemeriksaannya dijalankan di sini juga, bukan hanya di layar. Layar bisa
 * dilewati — panggilan langsung ke API tidak melewati satu pun tombol — dan yang
 * menanggung akibat form cacat adalah kandidat.
 */
export async function terbitkan(id: string) {
  await ambilDraf(id);

  const draf = await prisma.screeningForm.findUniqueOrThrow({
    where: { id },
    select: isiForm,
  });

  const masalah = periksaFormTerbit({
    judul: draf.judul,
    naskah: draf.naskah,
    labelSetuju: draf.labelSetuju,
    labelTolak: draf.labelTolak,
    pesanSelesai: draf.pesanSelesai,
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

  return prisma.$transaction(async (tx) => {
    const tertinggi = await tx.screeningForm.aggregate({ _max: { version: true } });
    const versi = (tertinggi._max.version ?? 0) + 1;

    // Yang lama dinonaktifkan, TIDAK dihapus: persetujuan yang sudah tercatat
    // merujuknya, dan riwayat yang hilang tidak bisa dipulihkan.
    await tx.screeningForm.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    return tx.screeningForm.update({
      where: { id },
      data: { version: versi, publishedAt: new Date(), isActive: true },
      select: isiForm,
    });
  });
}

/**
 * Kembali memakai versi terbit yang lama.
 *
 * Ada karena naskah baru bisa saja keliru dan sudah terbit. Yang tersedia
 * bukan "batalkan" — form yang terbit tidak pernah ditarik — melainkan berpindah
 * kembali ke versi yang sebelumnya dipakai.
 */
export async function aktifkan(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: { id: true, publishedAt: true, isActive: true },
  });
  if (!form) throw new ScreeningError('Form tidak ditemukan.');
  if (form.publishedAt === null) {
    throw new ScreeningError('Draf belum bisa dipakai. Terbitkan dulu.');
  }
  if (form.isActive) throw new ScreeningError('Versi ini memang yang sedang dipakai.');

  return prisma.$transaction(async (tx) => {
    await tx.screeningForm.updateMany({ where: { isActive: true }, data: { isActive: false } });
    return tx.screeningForm.update({
      where: { id },
      data: { isActive: true },
      select: isiForm,
    });
  });
}

export type FormScreening = Awaited<ReturnType<typeof daftarForm>>[number];
