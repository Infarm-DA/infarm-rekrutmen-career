import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { periksaAlasan } from './norma';
import { letakGambarCfit, periksaGambarBaru } from './cfit-gambar-aturan';
import { SUDAH_ADA_SETELAH_ULANG, unduhGambar, unggahGambar } from './cfit-gambar-storage';
import { bankDariKode } from './cfit-gambar';

/**
 * Jalan tulis SATU-SATUNYA untuk gambar soal CFIT (Tahap H6) — HANYA SERVER.
 *
 * Urutannya disengaja: unggah ke bucket LEBIH DULU, baru transaksi database.
 * Kalau database gagal sesudahnya, yang tertinggal berkas di bucket yang tidak
 * dirujuk siapa pun — tidak berbahaya. Kebalikannya (baris dulu) bisa
 * meninggalkan baris BERLAKU yang menunjuk berkas yang tidak ada, dan itu
 * tampil sebagai soal kosong di tengah tes kandidat.
 */

export class GambarError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function sidikIsi(isi: Uint8Array): string {
  return createHash('sha256').update(isi).digest('hex');
}

/**
 * Mengganti gambar BERLAKU satu soal dengan pindaian baru.
 *
 * - `samaDikonfirmasi` WAJIB: program tidak bisa memastikan isinya soal yang
 *   sama, jadi orangnya yang menyatakan — dan pernyataan itu yang membuat
 *   penggantian ini tidak menuntut versi bank soal baru.
 * - `dariGambarId` = versi yang sedang dilihat orangnya. Kalau sementara itu
 *   ada yang lebih dulu mengganti, ditolak (409) — dua pengganti yang saling
 *   menimpa tanpa sadar sama dengan satu yang hilang.
 * - Soal yang belum punya baris di bucket DITOLAK: gambar lamanya harus sudah
 *   tersimpan di bucket dulu (`npm run cfit:pindah-gambar`), supaya janji
 *   "gambar lama tetap tersimpan" tidak bergantung pada berkas repo.
 */
export async function gantiGambarCfit(input: {
  testDefinitionId: string;
  itemNumber: number;
  dariGambarId: string;
  isi: Uint8Array;
  alasan: string;
  samaDikonfirmasi: boolean;
  olehId: string;
}): Promise<{ id: string; peringatan: string[] }> {
  if (!input.samaDikonfirmasi) {
    throw new GambarError('Konfirmasi bahwa gambar baru berisi soal yang SAMA wajib dicentang.', 400);
  }
  const salahAlasan = periksaAlasan(input.alasan);
  if (salahAlasan) throw new GambarError(salahAlasan, 400);

  const def = await prisma.testDefinition.findUnique({
    where: { id: input.testDefinitionId },
    select: { id: true, code: true, scoringMethod: true },
  });
  if (!def || def.scoringMethod !== 'CFIT_IQ') throw new GambarError('Bank soal CFIT tidak ditemukan.', 404);

  const soal = await prisma.testItem.findFirst({
    where: { testDefinitionId: def.id, itemNumber: input.itemNumber, isActive: true },
    select: { id: true },
  });
  if (!soal) throw new GambarError(`Soal ${input.itemNumber} tidak ada di bank soal ini.`, 404);

  const lama = await prisma.gambarSoalCfit.findFirst({
    where: { testDefinitionId: def.id, itemNumber: input.itemNumber, berlaku: true },
    select: { id: true, lebar: true, tinggi: true, sidik: true },
  });
  if (!lama) {
    throw new GambarError(
      'Gambar soal ini belum dipindah ke penyimpanan Supabase, jadi gambar lamanya belum tersimpan di sana. ' +
        'Jalankan `npm run cfit:pindah-gambar -- --tulis` lebih dulu.',
      409,
    );
  }
  if (lama.id !== input.dariGambarId) {
    throw new GambarError('Gambar soal ini sudah diganti orang lain sejak halamannya dibuka. Muat ulang halamannya.', 409);
  }

  const cek = periksaGambarBaru(input.isi, { lebar: lama.lebar, tinggi: lama.tinggi });
  if (cek.tolak.length > 0 || !cek.ukuran) throw new GambarError(cek.tolak.join(' '), 400);
  const sidik = sidikIsi(input.isi);
  if (sidik === lama.sidik) throw new GambarError('Berkasnya sama persis dengan gambar yang sedang berlaku.', 400);

  const id = randomUUID();
  const letak = letakGambarCfit(bankDariKode(def.code), input.itemNumber, id);
  const gagal = await unggahGambar(letak, input.isi);
  if (gagal === SUDAH_ADA_SETELAH_ULANG) {
    const balik = await unduhGambar(letak);
    if (!balik || sidikIsi(balik) !== sidik) throw new GambarError('Unggahan ke Supabase tidak bisa dipastikan. Coba lagi.', 502);
  } else if (gagal) {
    throw new GambarError(gagal, 502);
  }

  const alasan = input.alasan.trim();
  try {
    await prisma.$transaction(async (tx) => {
      // Dilepas dengan syarat MASIH berlaku — kalau sudah tidak, ada yang lebih dulu.
      const lepas = await tx.gambarSoalCfit.updateMany({
        where: { id: lama.id, berlaku: true },
        data: { berlaku: false },
      });
      if (lepas.count !== 1) {
        throw new GambarError('Gambar soal ini sudah diganti orang lain. Muat ulang halamannya.', 409);
      }
      await tx.gambarSoalCfit.create({
        data: {
          id,
          testDefinitionId: def.id,
          itemNumber: input.itemNumber,
          letak,
          lebar: cek.ukuran!.lebar,
          tinggi: cek.ukuran!.tinggi,
          ukuran: input.isi.length,
          sidik,
          berlaku: true,
          asal: 'GANTI',
          alasan,
          dibuatOlehId: input.olehId,
          dariGambarId: lama.id,
        },
      });
      await catatPengaturan(tx, {
        jenis: 'GAMBAR_CFIT',
        sasaran: `${def.code}#${input.itemNumber}`,
        sebelum: { gambarId: lama.id, lebar: lama.lebar, tinggi: lama.tinggi },
        sesudah: { gambarId: id, lebar: cek.ukuran!.lebar, tinggi: cek.ukuran!.tinggi, alasan },
        olehId: input.olehId,
      });
    });
  } catch (e) {
    // Unik parsial "satu berlaku" — dua unggahan bersamaan.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new GambarError('Gambar soal ini sedang diganti orang lain. Muat ulang halamannya.', 409);
    }
    throw e;
  }
  return { id, peringatan: cek.peringatan };
}
