import { JenisTautan } from '@prisma/client';
import { prisma } from './prisma';
import { paketLowongan } from './posisi';
import { paketScreening, pisahPaket } from './screening-paket';
import { penandaTes, type PenandaTes } from './template-kiriman';

/**
 * Isi `{{isi_tes}}` + `{{aturan_waktu}}` template gabungan (9i butir 9, Tahap 8;
 * aturan waktu 31 Oktober 2026) — HANYA SERVER. Keduanya dihitung dari satu
 * bahan (`penandaTes()`), jadi tidak bisa berselisih.
 *
 * Dua sumber, dan bedanya disengaja:
 *  - **lowongan** — untuk link yang AKAN terbit: paket psikotes + form tes teknis
 *    yang berlaku, aturan yang sama dengan `terbitkanLinkTes()` / `buatTesTeknisSesi()`;
 *  - **sesi** — untuk Kirim ulang / link baru: yang BENAR-BENAR ada di link itu
 *    (attempt + tautan tes teknis milik sesi), bukan paket lowongan sekarang.
 */
export async function isiTesLowongan(
  positionId: string | null,
  /** Tes disusun khusus (12 November 2026): selalu memuat psikotes, apa pun paket lowongannya. */
  opsi: { tesKhusus?: boolean; tanpaPsikotes?: boolean } = {},
): Promise<PenandaTes> {
  if (!positionId) return penandaTes({ psikotes: true, tesTeknis: false });
  const [tes, paket] = await Promise.all([paketLowongan(positionId), paketScreening(positionId)]);
  return penandaTes({
    // Hasil psikotes lama dipakai (R-04): psikotes tidak dikerjakan lagi, tidak disebut.
    psikotes: !opsi.tanpaPsikotes && (opsi.tesKhusus === true || tes.length > 0),
    tesTeknis: pisahPaket(paket.forms).ujian.length > 0,
  });
}

export async function isiTesSesi(sessionId: string): Promise<PenandaTes> {
  const s = await prisma.testSession.findUnique({
    where: { id: sessionId },
    // Attempt RUJUKAN hasil lama (27 Nov 2026) tidak dikerjakan lagi — tidak disebut.
    select: { _count: { select: { attempts: { where: { hasilDariAttemptId: null } }, tesTeknis: { where: { jenis: JenisTautan.UJIAN } } } } },
  });
  return penandaTes({ psikotes: s ? s._count.attempts > 0 : true, tesTeknis: (s?._count.tesTeknis ?? 0) > 0 });
}
