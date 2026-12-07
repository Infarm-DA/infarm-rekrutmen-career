import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { judulSalinan, periksaUbahDokumen, type DaruratPaket } from './kunci-paket';
import { lowonganTerkunciDokumen } from './kunci-paket-db';
import { catatPengaturan } from './catatan-pengaturan';
import { denganRiwayatLowongan } from './riwayat-tahap';
import { bacaSyarat } from './syarat-tampil';
import { bacaTata } from './tata-isian';

/** Tata (tersimpan atau dari draf) → nilai kolom JSON; kosong = NULL database. */
function jsonTata(v: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  const t = bacaTata(v);
  return t ? (t as unknown as Prisma.InputJsonValue) : Prisma.DbNull;
}

/** Syarat (tersimpan atau dari draf) → nilai kolom JSON; kosong = NULL database. */
function jsonSyarat(v: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  const s = bacaSyarat(v);
  return s ? (s as unknown as Prisma.InputJsonValue) : Prisma.DbNull;
}
import {
  periksaFormTerbit,
  periksaNaskahTerbit,
  periksaNamaJenisForm,
  rapikanDraf,
  rapikanNaskah,
  slugJenisForm,
  type FormDraf,
  type NaskahDraf,
  type PeranForm,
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

/**
 * Yang masih ada di pustaka.
 *
 * Naskah dan form yang sudah pernah dipakai kandidat tidak bisa dihapus —
 * persetujuan dan jawaban yang masuk merujuknya. Yang bisa dilakukan hanya
 * mengarsipkannya, dan sejak itu barisnya harus hilang dari setiap layar yang
 * menawarkan PILIHAN: pustaka, halaman Lowongan, penerbitan tautan.
 *
 * Kueri yang membaca apa yang SUDAH terkirim sengaja tidak memakai saringan ini
 * — di sana justru barisnya yang dicari, dan menyembunyikannya berarti jawaban
 * kandidat berhenti bisa dibaca.
 */
const belumDiarsipkan = { arsipPada: null } as const;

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
    'Kalau lolos, kami akan menghubungi Anda.',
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
} satisfies Prisma.AgreementDocSelect;

export type BarisNaskah = Awaited<ReturnType<typeof daftarNaskah>>[number];

/** Seluruh versi naskah, terbaru di atas. Draf selalu di atas versi terbitnya. */
export async function daftarNaskah() {
  return prisma.agreementDoc.findMany({
    where: belumDiarsipkan,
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
export async function naskahAktif(akarId: string, db: Prisma.TransactionClient = prisma) {
  return db.agreementDoc.findFirst({
    where: {
      ...seKeluarga(akarId),
      ...belumDiarsipkan,
      isActive: true,
      publishedAt: { not: null },
    },
    select: isiNaskah,
  });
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
      `SoW ini masih dipakai ${baris._count.lowongan} lowongan. Lepaskan dulu di Rincian lowongan, atau pakai “Hapus naskah”.`,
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

/** Hasil membuang satu keluarga naskah/form dari pustaka. */
export type HasilBuang = {
  /** `HAPUS` = barisnya benar-benar hilang. `ARSIP` = tinggal, cuma disembunyikan. */
  cara: 'HAPUS' | 'ARSIP';
  judul: string;
  versi: number;
  /** Berapa kandidat sudah menyetujui / menjawab. Nol berarti barisnya boleh hilang. */
  dipakaiKandidat: number;
  /** Lowongan yang tadinya memakainya, sudah dilepaskan. Namanya disebut. */
  lowongan: string[];
};

/**
 * Membuang SELURUH naskah — semua versinya sekaligus.
 *
 * DUA CARA, dan yang menentukan bukan pilihan HRD melainkan keadaannya:
 *
 *  - **Belum pernah disetujui siapa pun** → barisnya benar-benar dihapus. Yang
 *    hilang cuma naskah yang tidak pernah sampai ke orang.
 *  - **Sudah pernah disetujui** → barisnya TINGGAL, hanya ditandai arsip.
 *    Persetujuan kandidat merujuk versi yang dia baca, dan itulah satu-satunya
 *    bukti apa yang dia setujui. Menghapusnya berarti hasil yang sudah dikirim
 *    kandidat berhenti bisa dibuka — jadi yang dibuang cuma tempatnya di layar,
 *    bukan isinya.
 *
 * Caranya tidak ditanyakan ke HRD karena tidak ada jawaban yang boleh dipilih:
 * yang punya persetujuan tidak boleh hilang, dan yang tidak punya tidak ada
 * gunanya disimpan. Yang ditampilkan layar adalah cara mana yang akan dipakai,
 * sebelum tombolnya ditekan.
 *
 * **Lowongan yang memakainya DILEPASKAN, bukan menghalangi.** Berbeda dari
 * `hapusVersiNaskah()` yang menolaknya: di sana menghapus satu versi hampir
 * selalu keliru kalau lowongan masih memakainya, sedangkan di sini HRD memang
 * menyatakan naskah ini tidak dipakai lagi. Yang wajib adalah **menyebut nama
 * lowongannya** — sebelum dan sesudah — karena relasinya `onDelete: SetNull`:
 * database akan mengosongkannya diam-diam, dan yang ketahuan belakangan adalah
 * tautan screening yang berhenti bisa diterbitkan.
 */
export async function hapusKeluargaNaskah(akarId: string): Promise<HasilBuang> {
  const versi = await prisma.agreementDoc.findMany({
    where: { ...seKeluarga(akarId), ...belumDiarsipkan },
    orderBy: { version: 'asc' },
    select: {
      id: true,
      judul: true,
      isActive: true,
      _count: { select: { submissions: true } },
    },
  });
  if (versi.length === 0) throw new ScreeningError('Naskah tidak ditemukan.');

  const judul = (versi.find((v) => v.isActive) ?? versi[versi.length - 1]).judul;
  const dipakaiKandidat = versi.reduce((n, v) => n + v._count.submissions, 0);

  const lowongan = await prisma.position.findMany({
    where: { naskahId: akarId },
    select: { name: true },
  });
  const namaLowongan = lowongan.map((l) => l.name);

  return prisma.$transaction(async (tx) => {
    // Dilepaskan LEBIH DULU. Kalau barisnya dihapus duluan, `SetNull` sudah
    // mengosongkannya sendiri dan tidak ada lagi yang bisa disebutkan namanya.
    if (namaLowongan.length > 0) {
      await tx.position.updateMany({ where: { naskahId: akarId }, data: { naskahId: null } });
    }

    if (dipakaiKandidat > 0) {
      await tx.agreementDoc.updateMany({
        where: seKeluarga(akarId),
        data: { arsipPada: new Date(), isActive: false },
      });
      return {
        cara: 'ARSIP' as const,
        judul,
        versi: versi.length,
        dipakaiKandidat,
        lowongan: namaLowongan,
      };
    }

    // Versi lanjutan dulu, akarnya terakhir: `akar` berelasi `Restrict`, jadi
    // menghapus akar selagi versi lain masih menunjuknya akan ditolak database.
    await tx.agreementDoc.deleteMany({ where: { akarId } });
    await tx.agreementDoc.delete({ where: { id: akarId } });
    return {
      cara: 'HAPUS' as const,
      judul,
      versi: versi.length,
      dipakaiKandidat: 0,
      lowongan: namaLowongan,
    };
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

// ------------------------------------------------------------
// JENIS FORM — data, bukan enum (24 Agustus 2026)
// ------------------------------------------------------------

/** Seluruh jenis form, urut proses lalu abjad. */
export async function daftarJenisForm() {
  return prisma.jenisFormScreening.findMany({
    orderBy: [{ urut: 'asc' }, { nama: 'asc' }],
    select: {
      id: true,
      nama: true,
      keterangan: true,
      bawaan: true,
      _count: { select: { forms: true } },
    },
  });
}

/**
 * Menambah jenis form.
 *
 * Nama diperiksa terhadap yang sudah ada memakai aturan yang SAMA dengan yang
 * dipakai layar (`periksaNamaJenisForm`, murni). Kalau layar memakai aturannya
 * sendiri, keduanya pasti menyimpang — dan penyimpangannya muncul sebagai
 * "sudah saya isi kok ditolak".
 *
 * `urut` diletakkan di belakang yang sudah ada: jenis yang ditambah belakangan
 * hampir selalu lebih khusus daripada yang bawaan, dan menaruhnya di atas
 * membuat daftar pilihan berubah urutan setiap kali ada tambahan.
 */
export async function buatJenisForm(nama: string, keterangan?: string | null) {
  const ada = await prisma.jenisFormScreening.findMany({ select: { nama: true } });
  const masalah = periksaNamaJenisForm(nama, ada.map((x) => x.nama));
  if (masalah.length > 0) throw new ScreeningError(masalah.map((m) => m.pesan).join(' • '));

  const terakhir = await prisma.jenisFormScreening.aggregate({ _max: { urut: true } });

  return prisma.jenisFormScreening.create({
    data: {
      nama: nama.trim().replace(/\s+/g, ' '),
      slug: slugJenisForm(nama),
      keterangan: keterangan?.trim() || null,
      urut: (terakhir._max.urut ?? 0) + 1,
    },
    select: { id: true, nama: true },
  });
}

/**
 * Menghapus jenis form.
 *
 * DUA PENOLAKAN, dan keduanya soal keterangan yang hilang bersamanya:
 *
 *  - **Masih dipakai form.** Relasinya `RESTRICT`, jadi database ikut menolak —
 *    tapi pesannya tidak bisa dibaca HRD, dan yang perlu dibaca justru berapa
 *    form yang memakainya.
 *  - **Jenis bawaan.** Ia rujukan bentuk yang benar bagi jenis yang disusun
 *    sendiri; pustaka jenis yang bisa dikosongkan sampai habis membuat form
 *    berikutnya tidak bisa dibuat sama sekali.
 */
export async function hapusJenisForm(id: string) {
  const baris = await prisma.jenisFormScreening.findUnique({
    where: { id },
    select: { id: true, nama: true, bawaan: true, _count: { select: { forms: true } } },
  });
  if (!baris) throw new ScreeningError('Jenis form tidak ditemukan.');

  if (baris.bawaan) {
    throw new ScreeningError(
      `"${baris.nama}" jenis bawaan aplikasi dan tidak bisa dihapus. Jenis yang Anda tambahkan sendiri bisa.`,
    );
  }

  if (baris._count.forms > 0) {
    throw new ScreeningError(
      `"${baris.nama}" masih dipakai ${baris._count.forms} form. Pindahkan form itu ke jenis lain dulu.`,
    );
  }

  await prisma.jenisFormScreening.delete({ where: { id } });
  return { nama: baris.nama };
}

const isiForm = {
  id: true,
  akarId: true,
  version: true,
  judul: true,
  jenisId: true,
  jenisRef: { select: { id: true, nama: true, keterangan: true, bawaan: true } },
  peran: true,
  publishedAt: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { name: true } },
  diubahOlehId: true,
  petunjuk: true,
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
      // Kunci ikut di sini karena ini select sisi HRD (pustaka & penerbitan).
      // Halaman kandidat memakai `isiTautan` di screening-link.ts, yang
      // sengaja tidak memuatnya.
      kunci: true,
      wajib: true,
      tautanBahan: true,
      berulang: true,
      maksBaris: true,
      syarat: true,
      subBagian: true,
      tata: true,
    },
  },
} satisfies Prisma.ScreeningFormSelect;

export type BarisForm = Awaited<ReturnType<typeof daftarForm>>[number];

/**
 * Seluruh baris pustaka — form screening DAN ujian tulis — dalam satu kueri.
 *
 * Sengaja tidak dipecah jadi dua fungsi walau layarnya memang dua tab: yang
 * memisahkan cuma satu kolom boolean, dan dua kueri yang hampir sama akan
 * menyimpang begitu ada kolom baru yang lupa ditambahkan ke salah satunya.
 * Yang memisahkannya adalah halaman yang membacanya.
 */
export async function daftarForm() {
  return prisma.screeningForm.findMany({
    where: belumDiarsipkan,
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
    select: isiForm,
  });
}

export async function formAktif(akarId: string) {
  return prisma.screeningForm.findFirst({
    where: {
      ...seKeluarga(akarId),
      ...belumDiarsipkan,
      isActive: true,
      publishedAt: { not: null },
    },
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
export async function formAktifBanyak(akarIds: string[], db: Prisma.TransactionClient = prisma) {
  if (akarIds.length === 0) return [];
  return db.screeningForm.findMany({
    where: {
      ...belumDiarsipkan,
      isActive: true,
      publishedAt: { not: null },
      OR: [{ id: { in: akarIds } }, { akarId: { in: akarIds } }],
    },
    select: isiForm,
  });
}

/**
 * Membuat baris pustaka baru — form screening atau ujian tulis.
 *
 * `peran` ditetapkan DI SINI dan tidak pernah bisa diubah sesudahnya; lihat
 * catatan pada `ScreeningForm.peran` di skema.
 */
export async function buatForm(
  olehId: string,
  input: { jenisId: string | null; judul?: string; peran: PeranForm },
) {
  // Judul boleh ikut sejak awal, sama seperti naskah: form tanpa judul cuma
  // bisa disebut "(belum diberi judul)" di halaman Lowongan, dan yang harus
  // memilihnya di sana tidak punya cara membedakan dua di antaranya.
  return prisma.screeningForm.create({
    data: {
      judul: input.judul?.trim() || '',
      jenisId: input.peran === 'FORM' ? input.jenisId : null,
      peran: input.peran,
      createdById: olehId,
    },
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
      jenisId: sumber.jenisId,
      // Disalin dari versi sumbernya, bukan diterima dari pemanggil: versi baru
      // satu ujian tetap ujian, dan tidak ada layar yang menawarkan sebaliknya.
      peran: sumber.peran,
      petunjuk: sumber.petunjuk,
      createdById: olehId,
      diubahOlehId: olehId,
      pertanyaan: {
        create: sumber.pertanyaan.map((p) => ({
          sequence: p.sequence,
          label: p.label,
          bentuk: p.bentuk,
          hint: p.hint,
          pilihan: p.pilihan,
          kunci: p.kunci,
          wajib: p.wajib,
          tautanBahan: p.tautanBahan,
          berulang: p.berulang ?? false,
          maksBaris: p.maksBaris ?? null,
          // Syarat menunjuk NOMOR URUT, dan nomor urutnya ikut tersalin apa adanya.
          syarat: jsonSyarat(p.syarat),
          subBagian: p.subBagian ?? false,
          tata: jsonTata(p.tata),
        })),
      },
    },
    select: isiForm,
  });
}

/**
 * "Gandakan dokumen" (9i C3, 31 Oktober 2026) — HANYA tes teknis. Isi versi yang
 * berlaku (atau versi tertinggi kalau belum ada yang berlaku) disalin jadi
 * KELUARGA BARU berupa draf: bebas disunting dan dipasang di lowongan yang belum
 * terkunci. Dokumen sumbernya tidak disentuh, jadi kandidat yang sudah menerima
 * link tetap memakai isi yang beku.
 */
export async function gandakanForm(akarId: string, olehId: string) {
  const akar = await prisma.screeningForm.findUnique({
    where: { id: akarId },
    select: { akarId: true, peran: true, arsipPada: true },
  });
  if (!akar || akar.akarId !== null) throw new ScreeningError('Dokumen tidak ditemukan.');
  if (akar.peran !== 'UJIAN') throw new ScreeningError('Gandakan dokumen hanya untuk tes teknis.');
  if (akar.arsipPada !== null) throw new ScreeningError('Dokumen ini sudah dihapus dari pustaka.');

  const sumber =
    (await formAktif(akarId)) ??
    (await prisma.screeningForm.findFirst({
      where: seKeluarga(akarId),
      orderBy: [{ version: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }],
      select: isiForm,
    }));
  if (!sumber) throw new ScreeningError('Dokumen tidak ditemukan.');

  return prisma.screeningForm.create({
    data: {
      judul: judulSalinan(sumber.judul),
      jenisId: null,
      peran: 'UJIAN',
      petunjuk: sumber.petunjuk,
      createdById: olehId,
      diubahOlehId: olehId,
      pertanyaan: {
        create: sumber.pertanyaan.map((p) => ({
          sequence: p.sequence,
          label: p.label,
          bentuk: p.bentuk,
          hint: p.hint,
          pilihan: p.pilihan,
          kunci: p.kunci,
          wajib: p.wajib,
          tautanBahan: p.tautanBahan,
          berulang: p.berulang ?? false,
          maksBaris: p.maksBaris ?? null,
          // Syarat menunjuk NOMOR URUT, dan nomor urutnya ikut tersalin apa adanya.
          syarat: jsonSyarat(p.syarat),
          subBagian: p.subBagian ?? false,
          tata: jsonTata(p.tata),
        })),
      },
    },
    select: { id: true },
  });
}

async function ambilDrafForm(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: {
      id: true,
      akarId: true,
      publishedAt: true,
      peran: true,
      _count: { select: { versiLain: true } },
    },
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
export async function simpanDrafForm(
  id: string,
  draf: Omit<FormDraf, 'peran'>,
  /** Siapa yang menyimpan (M1). Tidak disebut = kolomnya tidak disentuh. */
  olehId?: string,
) {
  const baris = await ambilDrafForm(id);
  // `peran` dibaca dari barisnya sendiri, TIDAK diterima dari pemanggil.
  // Menyimpan draf adalah menyunting isinya; kalau kolom ini ikut bisa dikirim,
  // satu permintaan yang menyebutkannya memindahkan form ke tab lain — beserta
  // seluruh lowongan yang sudah memilihnya di kotak pemetaan yang lama.
  const bersih = rapikanDraf({ ...draf, peran: baris.peran });

  return prisma.$transaction(async (tx) => {
    await tx.screeningQuestion.deleteMany({ where: { formId: id } });
    await tx.screeningForm.update({
      where: { id },
      data: {
        judul: bersih.judul,
        jenisId: bersih.jenisId,
        // Petunjuk TIDAK disentuh kalau pemanggil tidak menyebutnya — penyimpan
        // lama (sebelum M1) tidak tahu kolom ini, dan menyimpan lewat sana tidak
        // boleh menghapus petunjuk yang ditulis di penyunting baru.
        ...(draf.petunjuk !== undefined ? { petunjuk: bersih.petunjuk } : {}),
        ...(olehId ? { diubahOlehId: olehId } : {}),
        pertanyaan: {
          create: bersih.pertanyaan.map((p, i) => ({
            sequence: i + 1,
            label: p.label,
            bentuk: p.bentuk,
            hint: p.hint,
            pilihan: p.pilihan,
            kunci: p.kunci,
            wajib: p.wajib,
            tautanBahan: p.tautanBahan,
            berulang: p.berulang ?? false,
            maksBaris: p.maksBaris ?? null,
            syarat: jsonSyarat(p.syarat ?? null),
            subBagian: p.subBagian ?? false,
            tata: jsonTata(p.tata ?? null),
          })),
        },
      },
    });
    return tx.screeningForm.findUniqueOrThrow({ where: { id }, select: isiForm });
  });
}

/**
 * Menghapus SATU versi form — draf maupun yang sudah terbit.
 *
 * Menggantikan `hapusDrafForm()`, dan disamakan dengan `hapusVersiNaskah()`
 * dengan sengaja: dua pustaka yang aturannya sama sebaiknya juga sama cara
 * memakainya, supaya perbedaan perilaku di antara keduanya tidak muncul dari
 * kelalaian. Bacalah catatan di sana — ketiga penolakannya sama persis, cuma
 * "sudah menyetujui" di sini berarti "sudah menerima pertanyaan ini".
 *
 * Yang dihitung `_count.terkirim` adalah tautan yang benar-benar MEMBAWA versi
 * ini, bukan yang sudah dijawab. Itu memang lebih ketat, dan sengaja: kandidat
 * yang tautannya masih terbuka sedang membaca pertanyaan ini sekarang, dan
 * jawabannya masuk beberapa menit lagi.
 */
export async function hapusVersiForm(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: {
      id: true,
      akarId: true,
      version: true,
      isActive: true,
      _count: { select: { versiLain: true, terkirim: true, paketLowongan: true } },
    },
  });
  if (!form) throw new ScreeningError('Form tidak ditemukan.');

  if (form._count.terkirim > 0) {
    throw new ScreeningError(
      `Versi ini tidak bisa dihapus: sudah dikirim ke ${form._count.terkirim} kandidat. ` +
        'Pertanyaan yang mereka baca harus tetap bisa dibuka — itulah yang menerangkan jawaban ' +
        'mereka. Kalau tidak dipakai lagi, berlakukan versi lain.',
    );
  }

  if (form.akarId === null && form._count.versiLain > 0) {
    throw new ScreeningError(
      'Versi pertama form ini tidak bisa dihapus karena sudah ada versi lanjutannya. ' +
        'Hapus versi lanjutannya lebih dulu, atau hapus seluruh formnya.',
    );
  }

  if (form._count.paketLowongan > 0) {
    throw new ScreeningError(
      `Dokumen ini masih dipakai ${form._count.paketLowongan} lowongan. Lepaskan dulu di Rincian lowongan, atau pakai “Hapus dokumen”.`,
    );
  }

  const akar = kunciKeluarga(form);

  return prisma.$transaction(async (tx) => {
    await tx.screeningForm.delete({ where: { id } });

    if (!form.isActive) return { versi: form.version, gantinya: null as number | null };

    const sisa = await tx.screeningForm.findFirst({
      where: { ...seKeluarga(akar), publishedAt: { not: null } },
      orderBy: { version: 'desc' },
      select: { id: true, version: true },
    });
    if (!sisa) return { versi: form.version, gantinya: null as number | null };

    await tx.screeningForm.update({ where: { id: sisa.id }, data: { isActive: true } });
    return { versi: form.version, gantinya: sisa.version };
  });
}

/**
 * Membuang SELURUH form — semua versinya sekaligus.
 *
 * Cerminan `hapusKeluargaNaskah()`; bacalah catatan di sana. Bedanya cuma dua,
 * dan keduanya karena bentuk relasinya:
 *
 *  - Yang menandai "sudah dipakai kandidat" adalah `terkirim` — tautan yang
 *    benar-benar membawa versi ini ke seseorang.
 *  - Melepaskan dari lowongan berarti membuang baris `position_screening_forms`,
 *    bukan mengosongkan kolom. Paket form yang KOSONG bukan kelalaian: empat
 *    isian baku selalu ikut, jadi lowongan yang kehilangan seluruh formnya tetap
 *    bisa menerbitkan tautan. Itu sebabnya di sini pelepasannya tidak menghalangi
 *    apa pun — beda dari naskah, yang tanpa itu tautannya berhenti bisa terbit.
 */
export async function hapusKeluargaForm(akarId: string, olehId: string | null = null): Promise<HasilBuang> {
  const versi = await prisma.screeningForm.findMany({
    where: { ...seKeluarga(akarId), ...belumDiarsipkan },
    orderBy: { version: 'asc' },
    select: {
      id: true,
      judul: true,
      isActive: true,
      _count: { select: { terkirim: true } },
    },
  });
  if (versi.length === 0) throw new ScreeningError('Form tidak ditemukan.');

  const judul = (versi.find((v) => v.isActive) ?? versi[versi.length - 1]).judul;
  const dipakaiKandidat = versi.reduce((n, v) => n + v._count.terkirim, 0);

  const paket = await prisma.positionScreeningForm.findMany({
    where: { formId: akarId },
    select: { positionId: true, position: { select: { name: true } } },
  });
  const namaLowongan = paket.map((p) => p.position.name);

  // Riwayat tahap (M2a): melepas form prescreening/ujian dari lowongan bisa
  // memindahkan kandidat tanpa jejak — `pemetaan_berubah`, satu transaksi.
  return denganRiwayatLowongan(paket.map((p) => p.positionId), olehId, async (tx) => {
    if (namaLowongan.length > 0) {
      await tx.positionScreeningForm.deleteMany({ where: { formId: akarId } });
    }

    if (dipakaiKandidat > 0) {
      await tx.screeningForm.updateMany({
        where: seKeluarga(akarId),
        data: { arsipPada: new Date(), isActive: false },
      });
      return {
        cara: 'ARSIP' as const,
        judul,
        versi: versi.length,
        dipakaiKandidat,
        lowongan: namaLowongan,
      };
    }

    // Pertanyaannya ikut lewat `onDelete: Cascade`; versi lanjutan dulu karena
    // `akar` berelasi `Restrict`.
    await tx.screeningForm.deleteMany({ where: { akarId } });
    await tx.screeningForm.delete({ where: { id: akarId } });
    return {
      cara: 'HAPUS' as const,
      judul,
      versi: versi.length,
      dipakaiKandidat: 0,
      lowongan: namaLowongan,
    };
  });
}

/**
 * Menerbitkan draf form: diberi nomor versi dan dibekukan.
 *
 * TERBIT DAN BERLAKU DIPISAH, sama seperti naskah (24 Agustus 2026) — dan
 * disamakan dengan sengaja: dua pustaka yang aturannya sama sebaiknya juga sama
 * cara memakainya, supaya perbedaan perilaku di antara keduanya tidak muncul
 * dari kelalaian. Kalau keluarganya belum punya versi berlaku, penerbitan
 * pertama langsung berlaku walau tidak diminta.
 */
export async function terbitkanForm(id: string, berlakukan: boolean, olehId?: string) {
  await ambilDrafForm(id);

  const draf = await prisma.screeningForm.findUniqueOrThrow({ where: { id }, select: isiForm });

  const masalah = periksaFormTerbit({
    judul: draf.judul,
    jenisId: draf.jenisId,
    peran: draf.peran,
    petunjuk: draf.petunjuk,
    pertanyaan: draf.pertanyaan.map((p) => ({
      label: p.label,
      bentuk: p.bentuk,
      hint: p.hint,
      pilihan: p.pilihan,
      kunci: p.kunci,
      wajib: p.wajib,
      tautanBahan: p.tautanBahan,
      berulang: p.berulang ?? false,
      maksBaris: p.maksBaris ?? null,
      syarat: bacaSyarat(p.syarat),
      subBagian: p.subBagian ?? false,
      tata: bacaTata(p.tata),
    })),
  });

  if (masalah.length > 0) {
    const daftar = masalah
      .map((m) => (m.pertanyaan ? `Pertanyaan ${m.pertanyaan}: ${m.pesan}` : m.pesan))
      .join(' • ');
    throw new ScreeningError(
      `${draf.peran === 'UJIAN' ? 'Ujian' : draf.peran === 'PRESCREENING' ? 'Prescreening' : 'Form'} belum bisa diterbitkan. ${daftar}`,
    );
  }

  const akar = kunciKeluarga(draf);

  return prisma.$transaction(async (tx) => {
    const tertinggi = await tx.screeningForm.aggregate({
      where: seKeluarga(akar),
      _max: { version: true },
    });
    const versi = (tertinggi._max.version ?? 0) + 1;

    const sudahAda = await tx.screeningForm.count({
      where: { ...seKeluarga(akar), isActive: true, publishedAt: { not: null } },
    });
    const jadiBerlaku = berlakukan || sudahAda === 0;
    if (jadiBerlaku && draf.peran === 'UJIAN') {
      const salah = periksaUbahDokumen({ lowongan: await lowonganTerkunciDokumen(akar, tx), darurat: null });
      if (salah) throw new ScreeningError(salah);
    }

    if (jadiBerlaku) {
      await tx.screeningForm.updateMany({
        where: { ...seKeluarga(akar), isActive: true },
        data: { isActive: false },
      });
    }

    const baris = await tx.screeningForm.update({
      where: { id },
      data: {
        version: versi,
        publishedAt: new Date(),
        isActive: jadiBerlaku,
        ...(olehId ? { diubahOlehId: olehId } : {}),
      },
      select: isiForm,
    });
    return { baris, jadiBerlaku, dipaksaBerlaku: jadiBerlaku && !berlakukan };
  });
}

/**
 * Penyimpan penyunting halaman penuh (M1, 23 Oktober 2026) — SATU transaksi.
 *
 * `terbitkan: true` = "Simpan sebagai versi N+1": isi draf ditulis, langsung
 * diterbitkan DAN diberlakukan. `terbitkan: false` = "Simpan draf": isi ditulis
 * ke draf keluarga itu (dibuat kalau belum ada), tanpa nomor versi.
 *
 * Kenapa bukan memanggil `buatDrafForm` → `simpanDrafForm` → `terbitkanForm`
 * berurutan: ketiganya transaksi sendiri-sendiri, dan yang putus di tengah
 * meninggalkan draf separuh tersimpan atau versi terbit yang isinya belum
 * ditulis. Aturannya tetap SATU — `rapikanDraf()` dan `periksaFormTerbit()`.
 *
 * Penjaga dua HRD: baris akar dikunci `FOR UPDATE`, lalu versi berlaku dan
 * waktu simpan draf yang DILIHAT layar saat dibuka dibandingkan dengan yang
 * ada sekarang. Berbeda = 409 — yang menyimpan belakangan tidak menimpa diam-diam.
 *
 * Tidak menyentuh `position_screening_forms`, jadi tidak ada tab kandidat yang
 * berubah dan tidak ada riwayat tahap yang perlu ditulis (lowongan menunjuk
 * AKAR; versi berlaku baru dibaca saat dikirim).
 */
export async function simpanDokumen(
  akarId: string,
  olehId: string,
  input: {
    draf: Omit<FormDraf, 'peran'>;
    /** Versi berlaku yang dilihat layar saat dibuka; null = belum ada yang berlaku. */
    dariVersiId: string | null;
    /** `updatedAt` draf yang dilihat layar (ms); null = layar tidak melihat draf. */
    drafDiubahPada: number | null;
    terbitkan: boolean;
    /** Jalan darurat admin atas dokumen tes teknis yang terkunci (9i 6c, C5). */
    darurat?: DaruratPaket | null;
  },
) {
  return prisma.$transaction(
    async (tx) => {
      const terkunci = await tx.$queryRaw<{ id: string; peran: PeranForm; akar_id: string | null; arsip_pada: Date | null }[]>`
        SELECT id, peran, akar_id, arsip_pada FROM screening_forms WHERE id = ${akarId} FOR UPDATE`;
      const akar = terkunci[0];
      if (!akar || akar.akar_id !== null) throw new ScreeningError('Dokumen tidak ditemukan.');
      if (akar.arsip_pada !== null) throw new ScreeningError('Dokumen ini sudah dihapus dari pustaka.');

      const berlaku = await tx.screeningForm.findFirst({
        where: { ...seKeluarga(akarId), isActive: true, publishedAt: { not: null } },
        select: { id: true },
      });
      const draf = await tx.screeningForm.findFirst({
        where: { ...seKeluarga(akarId), publishedAt: null },
        select: { id: true, updatedAt: true },
      });
      const BERUBAH =
        'Dokumen ini sudah diubah orang lain sejak halaman ini dibuka. Muat ulang halaman, lalu ulangi perubahan Anda.';
      if ((berlaku?.id ?? null) !== input.dariVersiId) throw new KonflikDokumenError(BERUBAH);
      if ((draf ? draf.updatedAt.getTime() : null) !== input.drafDiubahPada) throw new KonflikDokumenError(BERUBAH);

      const bersih = rapikanDraf({ ...input.draf, peran: akar.peran });

      // Kunci dokumen tes teknis (9i 6c) — dibaca di transaksi yang sama, sesudah baris akar dikunci.
      const terkunciDi = input.terbitkan && akar.peran === 'UJIAN' ? await lowonganTerkunciDokumen(akarId, tx) : [];
      const salahKunci = periksaUbahDokumen({ lowongan: terkunciDi, darurat: input.darurat ?? null });
      if (salahKunci) throw new ScreeningError(salahKunci);

      if (input.terbitkan) {
        const masalah = periksaFormTerbit(bersih);
        if (masalah.length > 0) {
          throw new ScreeningError(
            'Belum bisa disimpan sebagai versi baru. ' +
              masalah.map((m) => (m.pertanyaan ? `Pertanyaan ${m.pertanyaan}: ${m.pesan}` : m.pesan)).join(' • '),
          );
        }
      }

      const isi = {
        judul: bersih.judul,
        jenisId: bersih.jenisId,
        petunjuk: bersih.petunjuk ?? null,
        diubahOlehId: olehId,
      };
      const soal = bersih.pertanyaan.map((p, i) => ({
        sequence: i + 1,
        label: p.label,
        bentuk: p.bentuk,
        hint: p.hint,
        pilihan: p.pilihan,
        kunci: p.kunci,
        wajib: p.wajib,
        tautanBahan: p.tautanBahan ?? null,
        berulang: p.berulang ?? false,
        maksBaris: p.maksBaris ?? null,
        syarat: jsonSyarat(p.syarat ?? null),
        subBagian: p.subBagian ?? false,
        tata: jsonTata(p.tata ?? null),
      }));

      let id: string;
      if (draf) {
        id = draf.id;
        await tx.screeningQuestion.deleteMany({ where: { formId: id } });
        await tx.screeningForm.update({ where: { id }, data: { ...isi, pertanyaan: { create: soal } } });
      } else {
        const baru = await tx.screeningForm.create({
          data: { ...isi, akarId, peran: akar.peran, createdById: olehId, pertanyaan: { create: soal } },
          select: { id: true },
        });
        id = baru.id;
      }

      if (!input.terbitkan) {
        const baris = await tx.screeningForm.findUniqueOrThrow({ where: { id }, select: { updatedAt: true } });
        return { id, versi: null as number | null, drafDiubahPada: baris.updatedAt.getTime() };
      }

      const tertinggi = await tx.screeningForm.aggregate({ where: seKeluarga(akarId), _max: { version: true } });
      const versi = (tertinggi._max.version ?? 0) + 1;
      await tx.screeningForm.updateMany({
        where: { ...seKeluarga(akarId), isActive: true },
        data: { isActive: false },
      });
      await tx.screeningForm.update({
        where: { id },
        data: { version: versi, publishedAt: new Date(), isActive: true },
      });
      if (terkunciDi.length > 0 && input.darurat) {
        await catatPengaturan(tx, {
          jenis: 'BUKA_KUNCI_PAKET',
          sasaran: `dokumen:${akarId}`,
          sebelum: { berlakuId: berlaku?.id ?? null, lowongan: terkunciDi },
          sesudah: { versi, alasan: input.darurat.alasan.trim() },
          olehId,
        });
      }
      return { id, versi, drafDiubahPada: null as number | null };
    },
    { timeout: 20_000 },
  );
}

/** Dokumen diubah orang lain sejak penyunting dibuka — route menjawab 409. */
export class KonflikDokumenError extends ScreeningError {}

export async function aktifkanForm(id: string) {
  const form = await prisma.screeningForm.findUnique({
    where: { id },
    select: { id: true, akarId: true, publishedAt: true, isActive: true, peran: true },
  });
  if (!form) throw new ScreeningError('Form tidak ditemukan.');
  if (form.publishedAt === null) throw new ScreeningError('Draf belum bisa dipakai. Terbitkan dulu.');
  if (form.isActive) throw new ScreeningError('Versi ini memang yang sedang dipakai.');

  const akar = kunciKeluarga(form);

  return prisma.$transaction(async (tx) => {
    // Memakai versi lama = isi lain yang dikirim; dokumen tes teknis terkunci menolaknya (9i 6c).
    if (form.peran === 'UJIAN') {
      const salah = periksaUbahDokumen({ lowongan: await lowonganTerkunciDokumen(akar, tx), darurat: null });
      if (salah) throw new ScreeningError(salah);
    }
    await tx.screeningForm.updateMany({
      where: { ...seKeluarga(akar), isActive: true },
      data: { isActive: false },
    });
    return tx.screeningForm.update({ where: { id }, data: { isActive: true }, select: isiForm });
  });
}
