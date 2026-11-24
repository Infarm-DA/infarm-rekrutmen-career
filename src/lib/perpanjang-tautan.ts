import { JenisTautan, type Prisma, ReviewAction } from '@prisma/client';
import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { denganRiwayat } from './riwayat-tahap';
import { rebuildScreeningLink } from './screening-token';
import { periksaAlasanPerpanjang, periksaTenggatBaru } from './sesi-buka';
import { periksaBukaTautan, sebutanTautan } from './tautan-buka';
import { bacaTabSatuLamaran } from './hitung-tab';
import { tidakLolosKarenaTautanTeknisLewat } from './tahap';

export class PerpanjangTautanError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409,
  ) {
    super(message);
  }
}

/**
 * "Salin link" untuk tautan `/s/` (10 November 2026, permintaan HRD) — link yang
 * SAMA ditampilkan untuk disalin, tenggat TIDAK disentuh. Sebelumnya satu-satunya
 * jalan menyalin adalah "Perpanjang link", yang memaksa memilih tenggat baru dan
 * bisa memperpendeknya tanpa sengaja.
 *
 * Link semacam kunci, jadi setiap pembukaan dicatat (`catatan_pengaturan`
 * LIHAT_LINK, plus `review_logs` kalau lamarannya punya sesi tes) sebelum linknya
 * dikembalikan. Tautan yang sudah dijawab atau milik prescreening WhatsApp ditolak.
 */
export async function lihatTautan(args: { tautanId: string; olehId: string }) {
  const tautan = await prisma.screeningSubmission.findUnique({
    where: { id: args.tautanId },
    select: { id: true, status: true, jenis: true, expiresAt: true, applicationId: true, tokenId: true, testSessionId: true },
  });
  if (!tautan) throw new PerpanjangTautanError('Link tidak ditemukan.', 404);
  if (tautan.testSessionId) {
    throw new PerpanjangTautanError('Tes teknis ini ikut link psikotes kandidat. Salin link psikotesnya.', 409);
  }
  if (tautan.jenis === JenisTautan.PRESCREENING_WA || !tautan.tokenId) {
    throw new PerpanjangTautanError('Prescreening lewat WhatsApp tidak punya link.', 409);
  }
  if (tautan.status !== 'MENUNGGU') {
    throw new PerpanjangTautanError('Kandidat sudah menjawab link ini, jadi linknya tidak dibutuhkan lagi.', 409);
  }
  const tokenId = tautan.tokenId;
  await prisma.$transaction((tx) =>
    catatPengaturan(tx, {
      jenis: 'LIHAT_LINK',
      sasaran: `tautan:${tautan.id}`,
      sebelum: null,
      sesudah: { tenggat: tautan.expiresAt.toISOString(), linkDitampilkan: true },
      olehId: args.olehId,
    }),
  );
  const sesi = tautan.applicationId
    ? await prisma.application.findUnique({ where: { id: tautan.applicationId }, select: { testSessionId: true } })
    : null;
  if (sesi?.testSessionId) {
    await prisma.reviewLog.create({
      data: {
        testSessionId: sesi.testSessionId,
        reviewerId: args.olehId,
        action: ReviewAction.COMMENT,
        note: `Menampilkan ${sebutanTautan(tautan.jenis)} untuk disalin. Link dan tenggatnya tidak berubah.`,
      },
    });
  }
  return { link: rebuildScreeningLink(tokenId), expiresAt: tautan.expiresAt };
}

/**
 * Perpanjang link untuk tautan `/s/` — prescreening mode aplikasi dan tes teknis
 * (keputusan HRD 30 Oktober 2026, 9h butir 1). Pasangan `perpanjangSesi()`.
 *
 * Yang disentuh hanya `expiresAt`; isi tautan tidak dibaca ulang dari paket
 * lowongan (alasannya di kepala route tautan). Link TIDAK berganti — yang
 * dikembalikan disusun ulang dari tokenId, dan karena ia tampil di layar,
 * pembukaannya dicatat di `catatan_pengaturan` (PERPANJANG_LINK) dalam transaksi
 * yang sama, plus `review_logs` kalau lamarannya punya sesi tes.
 *
 * Prescreening lewat WhatsApp tidak punya tautan (token kosong), jadi ditolak.
 */
export async function perpanjangTautan(args: {
  tautanId: string;
  tanggal: string;
  jam: string;
  alasan?: string | null;
  olehId: string;
}) {
  const masalahAlasan = periksaAlasanPerpanjang(args.alasan);
  if (masalahAlasan) throw new PerpanjangTautanError(masalahAlasan, 400);

  const tautan = await prisma.screeningSubmission.findUnique({
    where: { id: args.tautanId },
    select: { id: true, status: true, jenis: true, expiresAt: true, applicationId: true, tokenId: true, testSessionId: true },
  });
  if (!tautan) throw new PerpanjangTautanError('Link tidak ditemukan.', 404);
  // Tes teknis alur gabung (9i Tahap 6): satu masa berlaku dengan link psikotesnya.
  if (tautan.testSessionId) {
    throw new PerpanjangTautanError('Tes teknis ini ikut link psikotes kandidat. Perpanjang link psikotesnya.', 409);
  }
  if (tautan.jenis === JenisTautan.PRESCREENING_WA || !tautan.tokenId) {
    throw new PerpanjangTautanError('Prescreening lewat WhatsApp tidak punya link untuk diperpanjang.', 409);
  }
  const tokenId = tautan.tokenId;

  const sekarang = new Date();
  const boleh = periksaBukaTautan(tautan, sekarang);
  if (!boleh.bisa) throw new PerpanjangTautanError(boleh.pesan, 409);
  const tenggat = periksaTenggatBaru(args.tanggal, args.jam, sekarang);
  if (!tenggat.ok) throw new PerpanjangTautanError(tenggat.pesan, 400);

  const tulis = async (tx: Prisma.TransactionClient) => {
    // Bersyarat tenggat LAMA dan belum dijawab: dua HRD bersamaan, atau kandidat
    // yang menjawab tepat saat itu — yang kalah ditolak, tidak menimpa diam-diam.
    const n = await tx.screeningSubmission.updateMany({
      where: { id: tautan.id, expiresAt: tautan.expiresAt, status: tautan.status },
      data: { expiresAt: tenggat.berlakuSampai },
    });
    if (n.count === 0) {
      throw new PerpanjangTautanError('Link ini baru saja berubah. Muat ulang lalu coba lagi.', 409);
    }
    await catatPengaturan(tx, {
      jenis: 'PERPANJANG_LINK',
      sasaran: `tautan:${tautan.id}`,
      sebelum: { tenggat: tautan.expiresAt.toISOString() },
      sesudah: { tenggat: tenggat.berlakuSampai.toISOString(), alasan: args.alasan?.trim() || null, linkDitampilkan: true },
      olehId: args.olehId,
    });
  };

  if (tautan.applicationId) {
    // Riwayat tahap (M2a): dicatat kalau tab/keadaan berubah (Kedaluwarsa →
    // Menunggu kandidat). Memajukan tenggat yang masih hidup tidak meninggalkan baris.
    const lamaranId = tautan.applicationId;
    await denganRiwayat({ lamaranId }, async (tx, riwayat) => {
      // Tes teknis LAMA (P3a, 24 November 2026): hanya dari tab Tes teknis (alur
      // lama), ATAU dari Tidak lolos kalau satu-satunya sebabnya tautan ini
      // kedaluwarsa. Tidak lolos karena keputusan HRD tetap final (T011).
      if (tautan.jenis === JenisTautan.UJIAN) {
        const tab = riwayat.sebelum.get(lamaranId)?.tab ?? null;
        if (tab !== 'TES_TEKNIS') {
          const terbaru = await tx.screeningSubmission.findFirst({
            where: { applicationId: lamaranId, jenis: JenisTautan.UJIAN },
            orderBy: { createdAt: 'desc' },
            select: { id: true },
          });
          const posisi = await bacaTabSatuLamaran(lamaranId, sekarang, tx);
          const boleh =
            tab === 'TIDAK_LOLOS' &&
            terbaru?.id === tautan.id &&
            posisi !== null &&
            tidakLolosKarenaTautanTeknisLewat(posisi.lamaran, sekarang);
          if (!boleh) {
            throw new PerpanjangTautanError(
              'Tautan tes teknis ini tidak bisa diperpanjang dari tahap kandidat sekarang. Kandidat yang dinyatakan tidak lolos tetap tidak lolos.',
              409,
            );
          }
        }
      }
      await tulis(tx);
      await riwayat.catat({ keadaan: 'diperpanjang', olehId: args.olehId, hanyaJikaBerubah: true });
    });
  } else {
    await prisma.$transaction((tx) => tulis(tx));
  }

  const sesi = tautan.applicationId
    ? await prisma.application.findUnique({ where: { id: tautan.applicationId }, select: { testSessionId: true } })
    : null;
  if (sesi?.testSessionId) {
    const f = (d: Date) =>
      new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(d);
    await prisma.reviewLog.create({
      data: {
        testSessionId: sesi.testSessionId,
        reviewerId: args.olehId,
        action: ReviewAction.COMMENT,
        note:
          `Memperpanjang ${sebutanTautan(tautan.jenis)} sampai ${f(tenggat.berlakuSampai)} ` +
          `(sebelumnya ${f(tautan.expiresAt)}), link tetap sama dan ditampilkan untuk disalin.` +
          (args.alasan?.trim() ? ` Alasan: ${args.alasan.trim()}` : ''),
      },
    });
  }

  return {
    expiresAt: tenggat.berlakuSampai,
    tenggatLama: tautan.expiresAt,
    link: rebuildScreeningLink(tokenId),
  };
}
