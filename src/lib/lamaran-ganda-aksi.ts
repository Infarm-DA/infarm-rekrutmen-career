/**
 * Aksi lamaran ganda (27 November 2026, keputusan pemilik) — server saja.
 *
 * Tandai: lamaran kedua dari orang yang sama di posisi yang sama disimpan utuh, tapi
 * hilang dari tab kerja dan statistik (status GANDA). Link yang masih hidup dibuat
 * KEDALUWARSA (tenggat = sekarang), bukan dibatalkan: kalau tandanya dibatalkan,
 * lamarannya kembali ke tab semula dengan keadaan "Kedaluwarsa" yang bisa diperpanjang —
 * sesi yang DIBATALKAN justru jatuh ke Tidak lolos. Tidak ada pesan ke kandidat.
 *
 * Syaratnya SATU aturan dengan layar: `sebabTidakBolehGanda()` di `lamaran-ganda.ts`.
 */
import { ApplicationStatus, SessionStatus, StatusScreening } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { bacaTabSatuLamaran, dasarTidakLolos } from '@/lib/hitung-tab';
import { bacaLamaranLain } from '@/lib/lamaran-ganda-baca';
import { kunciPosisi, sebabTidakBolehGanda, type LamaranIni } from '@/lib/lamaran-ganda';
import { adaHasilDitinjau, sebutanHasil } from '@/lib/tidak-lolos';
import { ringkasSemuaLowongan } from '@/lib/screening-paket';
import { denganRiwayat } from '@/lib/riwayat-tahap';
import { AksiLamaranError } from '@/lib/lamaran-aksi';

export async function tandaiGanda(lamaranId: string, utamaId: string, olehId: string) {
  const sekarang = new Date();
  const lowongan = await ringkasSemuaLowongan();
  const paketPer = new Map(lowongan.map((l) => [l.id, l.memakai]));
  const [posisi, letak, lainPer] = await Promise.all([
    prisma.application.findUnique({
      where: { id: lamaranId },
      select: { status: true, receivedAt: true, positionId: true, positionApplied: true, position: { select: { name: true } } },
    }),
    bacaTabSatuLamaran(lamaranId, sekarang),
    bacaLamaranLain([{ id: lamaranId }], paketPer, sekarang),
  ]);
  if (!posisi) throw new AksiLamaranError('Lamaran tidak ditemukan.', 404);
  if (posisi.status === ApplicationStatus.GANDA) throw new AksiLamaranError('Lamaran ini sudah bertanda ganda.', 409);
  if (!letak) throw new AksiLamaranError('Tahap lamaran ini tidak terbaca.', 409);

  const lain = lainPer.get(lamaranId) ?? [];
  const utama = lain.find((l) => l.id === utamaId) ?? null;
  const ini: LamaranIni = {
    id: lamaranId,
    tab: letak.tab,
    tahapCadangan: letak.lamaran.tahapCadangan as LamaranIni['tahapCadangan'],
    receivedAt: posisi.receivedAt.toISOString(),
    kunciPosisi: kunciPosisi({ positionId: posisi.positionId, namaLowongan: posisi.position?.name ?? null, positionApplied: posisi.positionApplied }),
    adaHasil: adaHasilDitinjau(dasarTidakLolos(letak.lamaran, letak.tab, letak.keadaan, false)),
    sebutanHasil: sebutanHasil(dasarTidakLolos(letak.lamaran, letak.tab, letak.keadaan, false)),
    sedangMengerjakan: Boolean(letak.lamaran.sesi?.attempts.some((a) => a.status === 'IN_PROGRESS')),
  };
  const sebab = sebabTidakBolehGanda(ini, utama, lain);
  if (sebab) throw new AksiLamaranError(sebab, 409);

  await denganRiwayat({ lamaranId }, async (tx, p) => {
    // Diperiksa ulang DI BAWAH KUNCI baris (dua HRD menekan bersamaan).
    const a = await tx.application.findUniqueOrThrow({ where: { id: lamaranId }, select: { status: true, testSessionId: true } });
    if (a.status === ApplicationStatus.GANDA) throw new AksiLamaranError('Lamaran ini sudah bertanda ganda.', 409);
    await tx.application.update({
      where: { id: lamaranId },
      data: {
        status: ApplicationStatus.GANDA,
        statusSebelumGanda: a.status,
        gandaDariId: utamaId,
        gandaPada: sekarang,
        gandaOlehId: olehId,
      },
    });
    // Link yang masih hidup → kedaluwarsa sekarang.
    if (a.testSessionId) {
      await tx.testSession.updateMany({
        where: {
          id: a.testSessionId,
          status: { in: [SessionStatus.PENDING, SessionStatus.PROFILE_COMPLETED, SessionStatus.IN_PROGRESS] },
          expiresAt: { gt: sekarang },
        },
        data: { expiresAt: sekarang },
      });
    }
    await tx.screeningSubmission.updateMany({
      where: {
        OR: [{ applicationId: lamaranId }, ...(a.testSessionId ? [{ testSessionId: a.testSessionId }] : [])],
        status: StatusScreening.MENUNGGU,
        expiresAt: { gt: sekarang },
      },
      data: { expiresAt: sekarang },
    });
    await p.catat({ keadaan: 'ditandai_ganda', olehId, tanpaTab: true });
  });
  return { utama: { id: utamaId, posisi: utama?.posisi ?? null } };
}

export async function batalGanda(lamaranId: string, olehId: string) {
  await denganRiwayat({ lamaranId }, async (tx, p) => {
    const a = await tx.application.findUnique({ where: { id: lamaranId }, select: { status: true, statusSebelumGanda: true } });
    if (!a) throw new AksiLamaranError('Lamaran tidak ditemukan.', 404);
    if (a.status !== ApplicationStatus.GANDA) throw new AksiLamaranError('Lamaran ini tidak bertanda ganda.', 409);
    await tx.application.update({
      where: { id: lamaranId },
      data: {
        // Link yang dimatikan saat ditandai TIDAK dihidupkan lagi — kalau perlu, HRD memperpanjangnya.
        status: a.statusSebelumGanda ?? ApplicationStatus.NEW,
        statusSebelumGanda: null,
        gandaDariId: null,
        gandaPada: null,
        gandaOlehId: null,
      },
    });
    await p.catat({ keadaan: 'batal_ganda', olehId, tanpaTab: true });
  });
}
