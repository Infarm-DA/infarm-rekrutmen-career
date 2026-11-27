/**
 * Hasil psikotes LAMA dipakai untuk lamaran baru (27 November 2026, keputusan pemilik) —
 * server saja.
 *
 * Hasil lama adalah RUJUKAN, bukan salinan: sesi baru mendapat attempt yang menunjuk
 * attempt lamaran lama (`test_attempts.hasil_dari_attempt_id`). Tidak ada jawaban, skor,
 * maupun salinan beku yang disalin — hasil lama tetap terkunci dan sidiknya tidak berubah.
 * Setiap pembaca hasil mengikuti rujukan itu lewat `hasilAttempt()`.
 *
 * Ditawarkan hanya kalau LENGKAP (keputusan pemilik): hasil lama menyelesaikan SEMUA tes
 * psikotes di paket lowongan baru. Kalau tidak, hanya "Psikotes ulang", dengan menyebut tes
 * yang kurang.
 */
import { ResultStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { bacaLamaranLain } from '@/lib/lamaran-ganda-baca';
import { bunyiPernahMelamar, pernahMelamar } from '@/lib/lamaran-ganda';
import { isAttemptFinished } from '@/lib/attempt-status';
import { sebutanTesHrd } from '@/lib/nama-tes';
import type { PaketTahap } from '@/lib/tahap';

/** Hasil yang memang SIAP dibaca — skor sudah dihitung. */
const HASIL_SIAP: ResultStatus[] = [ResultStatus.CALCULATED, ResultStatus.CONFIRMED, ResultStatus.FLAGGED_FOR_PSYCHOLOGIST];

export { hasilAttempt } from '@/lib/hasil-rujukan-baca';

export type HasilLama = {
  sesiId: string;
  lamaranId: string;
  posisi: string | null;
  lamaranPada: string;
  /** Kapan tes pertama sesi lama dimulai. */
  dikerjakanPada: string | null;
  selesai: number;
  total: number;
  /** Nama tes (HRD) yang dipakai, urut paket baru. */
  namaTes: string[];
};
export type PilihanHasilLama = {
  /** Hasil lama yang lengkap untuk paket ini — boleh dipakai. */
  ada: HasilLama | null;
  /** Hasil lama terbaru yang TIDAK lengkap — disebut tes yang kurang. */
  kurang: { hasil: HasilLama; tesKurang: string[] } | null;
  /** Bunyi kapsul "Pernah melamar … lalu" untuk kepala jendela (R-04). */
  pernahMelamar: string | null;
};

export type AttemptAsal = {
  id: string;
  testDefinitionId: string;
  status: Awaited<ReturnType<typeof prisma.testAttempt.findFirstOrThrow>>['status'];
  durationSeconds: number;
  startedAt: Date | null;
  deadlineAt: Date | null;
  submittedAt: Date | null;
  autoSubmitted: boolean;
};

const PILIH_ASAL = {
  id: true,
  testDefinitionId: true,
  status: true,
  durationSeconds: true,
  startedAt: true,
  deadlineAt: true,
  submittedAt: true,
  autoSubmitted: true,
  testDefinition: { select: { code: true, name: true } },
  result: { select: { status: true } },
} as const;

/** Attempt asal per kode tes dari satu sesi (rujukan diikuti sampai asalnya). */
async function asalPerKode(sesiId: string) {
  const at = await prisma.testAttempt.findMany({
    where: { testSessionId: sesiId },
    select: { ...PILIH_ASAL, hasilDari: { select: PILIH_ASAL } },
  });
  const per = new Map<string, AttemptAsal & { nama: string }>();
  for (const a of at) {
    const e = a.hasilDari ?? a;
    if (!isAttemptFinished(e.status) || !e.result || !HASIL_SIAP.includes(e.result.status)) continue;
    per.set(e.testDefinition.code, { ...e, nama: sebutanTesHrd(e.testDefinition.name, e.testDefinition.code) });
  }
  return per;
}

/**
 * Hasil psikotes lama orang yang sama (email atau nomor, posisi APA PUN) untuk paket
 * `kodeTes`. Yang terbaru dulu. Lamaran GANDA tidak dihitung.
 */
export async function cariHasilLama(
  lamaranId: string,
  kodeTes: readonly string[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date = new Date(),
): Promise<PilihanHasilLama> {
  if (kodeTes.length === 0) return { ada: null, kurang: null, pernahMelamar: null };
  const lain = (await bacaLamaranLain([{ id: lamaranId }], paketPer, sekarang)).get(lamaranId) ?? [];
  const ini = await prisma.application.findUnique({ where: { id: lamaranId }, select: { receivedAt: true } });
  const sebelum = ini ? pernahMelamar({ id: lamaranId, receivedAt: ini.receivedAt.toISOString() }, lain) : null;
  const pm = sebelum ? bunyiPernahMelamar(sebelum.receivedAt, sekarang) : null;
  const calon = lain.filter((l) => !l.ganda && l.psikotes && l.psikotes.selesai > 0);
  let kurang: PilihanHasilLama['kurang'] = null;
  for (const l of calon) {
    const per = await asalPerKode(l.psikotes!.sesiId);
    if (per.size === 0) continue;
    const hasil: HasilLama = {
      sesiId: l.psikotes!.sesiId,
      lamaranId: l.id,
      posisi: l.posisi,
      lamaranPada: l.receivedAt,
      dikerjakanPada:
        [...per.values()]
          .map((a) => a.startedAt)
          .filter((d): d is Date => d !== null)
          .sort((a, b) => a.getTime() - b.getTime())[0]
          ?.toISOString() ?? l.psikotes!.pada,
      selesai: l.psikotes!.selesai,
      total: l.psikotes!.total,
      namaTes: kodeTes.filter((k) => per.has(k)).map((k) => per.get(k)!.nama),
    };
    const tidakAda = kodeTes.filter((k) => !per.has(k));
    if (tidakAda.length === 0) return { ada: hasil, kurang: null, pernahMelamar: pm };
    if (!kurang) {
      const nama = await prisma.testDefinition.findMany({ where: { code: { in: tidakAda } }, select: { code: true, name: true } });
      kurang = { hasil, tesKurang: tidakAda.map((k) => sebutanTesHrd(nama.find((n) => n.code === k)?.name ?? k, k)) };
    }
  }
  return { ada: null, kurang, pernahMelamar: pm };
}

/**
 * Rujukan per kode tes untuk `terbitkanLinkTes()` — diperiksa ULANG di server: sesi lama
 * harus memang hasil lama orang ini yang LENGKAP untuk paket `kodeTes`.
 */
export async function rujukanUntuk(
  lamaranId: string,
  sesiLamaId: string,
  kodeTes: readonly string[],
  paketPer: ReadonlyMap<string, PaketTahap>,
): Promise<Map<string, AttemptAsal> | string> {
  const pilihan = await cariHasilLama(lamaranId, kodeTes, paketPer);
  if (!pilihan.ada || pilihan.ada.sesiId !== sesiLamaId) {
    return pilihan.kurang
      ? `Hasil psikotes lama tidak lengkap untuk lowongan ini (kurang: ${pilihan.kurang.tesKurang.join(', ')}). Pilih "Psikotes ulang".`
      : 'Hasil psikotes lama itu tidak bisa dipakai lagi. Muat ulang halaman.';
  }
  const per = await asalPerKode(sesiLamaId);
  return new Map(kodeTes.map((k) => [k, per.get(k)!]));
}
