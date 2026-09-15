import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { susunPaket } from './lowongan';
import { KODE_CONTOH } from './simulasi-soal';

/**
 * Daftar lowongan sebagai data.
 *
 * Masalah yang diselesaikan di sini kecil kelihatannya tapi merusak semua
 * laporan: selama posisi hanya berupa ketikan bebas, "AI Specialist",
 * "Ai specialist", dan "AI  Specialist" terhitung tiga lowongan berbeda.
 * Angka per lowongan jadi salah, dan tidak ada di layar mana pun yang
 * memberi tahu bahwa angkanya salah.
 *
 * Cara mengatasinya sengaja BUKAN dengan melarang ketikan bebas. Lowongan baru
 * memang muncul kapan saja, dan memaksa HRD membuat lowongan dulu sebelum bisa
 * menangani satu lamaran akan membuat halaman lamaran macet di saat paling
 * sibuk. Yang dipakai: ketikan tetap diterima, lalu dicocokkan ke bentuk baku
 * lewat `slugPosisi()`. Ejaan yang berbeda jatuh ke baris yang sama dengan
 * sendirinya.
 */

/**
 * Bentuk baku satu nama lowongan.
 *
 * Yang disamakan hanya hal yang jelas-jelas bukan perbedaan makna: besar-kecil
 * huruf, spasi berlebih, dan tanda baca di ujung. Yang TIDAK disamakan: salah
 * ketik, singkatan, dan sinonim — "Staff IT" dan "IT Support" tetap dua
 * lowongan, dan memang seharusnya begitu. Untuk kasus seperti itu ada
 * penggabungan manual di halaman lowongan, yang dilakukan orang karena hanya
 * orang yang tahu keduanya memang satu.
 */
export function slugPosisi(nama: string): string {
  return nama
    .trim()
    .toLowerCase()
    .replace(/[.,;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

/** Rapikan tampilan nama: buang spasi ganda, biarkan huruf besar-kecilnya. */
export function rapikanNama(nama: string): string {
  return nama.trim().replace(/\s+/g, ' ');
}

/**
 * Cari lowongan yang cocok. **TIDAK PERNAH membuat yang baru.**
 *
 * Menggantikan `pastikanPosisi()` yang meng-upsert (31 Agustus 2026, keputusan
 * HRD). Yang lama membuat baris lowongan diam-diam setiap kali ada ketikan yang
 * tidak cocok — dari subjek email, dari CSV Glints, dari kotak posisi di panel
 * pembuatan link. Akibatnya daftar lowongan perlahan penuh baris yang **tidak
 * punya masa buka, tidak punya jumlah dicari, tidak punya paket tes, dan tidak
 * pernah diputuskan siapa pun** — padahal daftar itulah yang dipakai memilih
 * paket tes, naskah, dan ujian satu kandidat.
 *
 * Tidak ada error yang muncul saat itu terjadi. Yang terjadi: "12 pelamar"
 * terhitung ke lowongan hantu "Data Analyst" sementara lowongan sungguhannya
 * "Internship Data Analyst" berbunyi 0 — dan tidak ada layar yang bisa
 * menerangkan selisihnya.
 *
 * **Lowongan baru sekarang HANYA lahir di halaman Lowongan.** Ketikan yang tidak
 * cocok tidak hilang: ia tetap tersimpan di `Application.positionApplied`, dan
 * lamarannya tampil sebagai **belum dipetakan** sampai HRD memilih lowongannya —
 * yang memang sudah ditanyakan saat menandai lolos CV.
 *
 * `tx` diterima supaya pemanggilnya bisa memasukkan ini ke dalam transaksi yang
 * sudah berjalan.
 */
export async function cocokkanPosisi(
  nama: string | null | undefined,
  tx: Prisma.TransactionClient = prisma,
): Promise<string | null> {
  const bersih = rapikanNama(nama ?? '');
  if (!bersih) return null;

  const slug = slugPosisi(bersih);
  if (!slug) return null;

  const posisi = await tx.position.findUnique({ where: { slug }, select: { id: true } });
  return posisi?.id ?? null;
}

export type PosisiRingkas = { id: string; name: string; isActive: boolean };

/**
 * Menyimpan paket tes satu lowongan.
 *
 * Ditulis ulang seluruhnya, bukan ditambal: paket adalah satu kesatuan yang
 * urutannya bermakna, dan menambal baris per baris membuat nomor urut berlubang
 * begitu ada satu tes yang dikeluarkan. Nomornya disusun ulang rapat dari 1 oleh
 * `susunPaket()`.
 *
 * Kode yang tidak dikenal DITOLAK di sini, bukan dibiarkan lewat dan gagal nanti
 * saat link dibuat. Kalau lolos sampai ke sana, yang melihat kegagalannya adalah
 * orang yang sedang mengundang kandidat — bukan orang yang salah menyusun paket.
 */
export async function simpanPaketLowongan(positionId: string, kodeUrut: string[]) {
  const paket = susunPaket(kodeUrut);

  /**
   * Bank soal CONTOH tidak pernah boleh masuk paket lowongan (15 September 2026).
   * Ia tidak punya kunci jawaban — kandidat yang menerimanya dihitung salah pada
   * setiap soal, tanpa satu pun error. Layar Pemetaan memang tidak menawarkannya
   * lagi, tapi layar bukan yang menjaga: panggilan langsung ke API tidak melewati
   * kartu mana pun.
   */
  const contoh = paket.filter((p) => KODE_CONTOH.includes(p.testCode)).map((p) => p.testCode);
  if (contoh.length > 0) {
    throw new PosisiError(
      `Bank soal contoh tidak bisa dipakai di paket lowongan: ${contoh.join(', ')}. ` +
        'Ia hanya untuk halaman Simulasi psikotes.',
    );
  }

  if (paket.length > 0) {
    const ada = await prisma.testDefinition.findMany({
      where: { code: { in: paket.map((p) => p.testCode) } },
      select: { code: true },
    });
    const dikenal = new Set(ada.map((t) => t.code));
    const asing = paket.filter((p) => !dikenal.has(p.testCode)).map((p) => p.testCode);
    if (asing.length > 0) {
      throw new PosisiError(`Test tidak dikenal: ${asing.join(', ')}`);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.positionTest.deleteMany({ where: { positionId } });
    if (paket.length > 0) {
      await tx.positionTest.createMany({
        data: paket.map((p) => ({ positionId, testCode: p.testCode, sequence: p.sequence })),
      });
    }
  });

  return paket;
}

/**
 * Paket tes satu lowongan, urut sesuai urutan pengerjaan.
 *
 * Tes yang sudah dimatikan tetap dikembalikan, dengan penanda. Menyembunyikannya
 * akan membuat paket menyusut diam-diam — HRD menekan "buat link" dan mendapat
 * dua tes padahal paketnya berisi tiga, tanpa satu pun layar yang menyebutkan
 * yang ketiga ke mana.
 */
export async function paketLowongan(positionId: string) {
  const baris = await prisma.positionTest.findMany({
    where: { positionId },
    orderBy: { sequence: 'asc' },
    select: {
      testCode: true,
      sequence: true,
      test: { select: { name: true, isActive: true, durationSeconds: true } },
    },
  });

  return baris.map((b) => ({
    kode: b.testCode,
    urutan: b.sequence,
    nama: b.test.name,
    aktif: b.test.isActive,
    durasiDetik: b.test.durationSeconds,
  }));
}

export type ButirPaketLowongan = Awaited<ReturnType<typeof paketLowongan>>[number];

/** Daftar lowongan untuk kotak pilihan. Yang aktif didahulukan. */
export async function daftarPosisi(): Promise<PosisiRingkas[]> {
  return prisma.position.findMany({
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    select: { id: true, name: true, isActive: true },
  });
}

export class PosisiError extends Error {}

/**
 * Menggabungkan dua lowongan yang ternyata satu.
 *
 * Ini yang membereskan sisa-sisa masa sebelum daftar lowongan ada: "Staff IT"
 * dan "IT Support" yang sebenarnya sama, atau salah ketik yang terlanjur
 * tersimpan sebagai lowongan tersendiri.
 *
 * Lamaran dan sesi dipindahkan lebih dulu, baru barisnya dihapus — kalau
 * urutannya dibalik, `onDelete: SetNull` akan memutus keduanya dan lamaran itu
 * kehilangan lowongannya tanpa ada yang menyadari.
 */
export async function gabungPosisi(dariId: string, keId: string) {
  if (dariId === keId) throw new PosisiError('Lowongan asal dan tujuan sama.');

  const [dari, ke] = await Promise.all([
    prisma.position.findUnique({ where: { id: dariId }, select: { id: true, name: true } }),
    prisma.position.findUnique({ where: { id: keId }, select: { id: true, name: true } }),
  ]);
  if (!dari) throw new PosisiError('Lowongan yang akan digabung tidak ditemukan.');
  if (!ke) throw new PosisiError('Lowongan tujuan tidak ditemukan.');

  return prisma.$transaction(async (tx) => {
    const lamaran = await tx.application.updateMany({
      where: { positionId: dariId },
      data: { positionId: keId },
    });
    const sesi = await tx.testSession.updateMany({
      where: { positionId: dariId },
      data: { positionId: keId },
    });
    await tx.position.delete({ where: { id: dariId } });
    return { dari: dari.name, ke: ke.name, lamaran: lamaran.count, sesi: sesi.count };
  });
}

/**
 * Paket tes tiap lowongan, siap dikirim ke layar.
 *
 * Kuncinya nama lowongan yang sudah diturunkan huruf besar-kecilnya — bentuk
 * yang SAMA dengan yang dipakai `riwayatPosisi` di halaman lamaran. Disamakan
 * dengan sengaja: dua cara mencocokkan nama pada satu layar akan menyimpang
 * cepat atau lambat, dan yang terjadi bukan error melainkan paket yang diam-diam
 * tidak terisi untuk lowongan yang ejaannya sedikit berbeda.
 *
 * Test yang sedang dimatikan DIKELUARKAN di sini. Pembuatan link menolaknya, dan
 * mencentangnya lebih dulu hanya memindahkan kegagalan ke orang yang sedang
 * mengundang kandidat.
 */
export async function daftarPaketPosisi(): Promise<Record<string, string[]>> {
  const baris = await prisma.position.findMany({
    where: { tests: { some: {} } },
    select: {
      name: true,
      tests: {
        orderBy: { sequence: 'asc' },
        select: { testCode: true, test: { select: { isActive: true } } },
      },
    },
  });

  const hasil: Record<string, string[]> = {};
  for (const p of baris) {
    const kode = p.tests.filter((t) => t.test.isActive).map((t) => t.testCode);
    if (kode.length > 0) hasil[p.name.trim().toLowerCase()] = kode;
  }
  return hasil;
}
