import { Prisma, ResultStatus, ReviewAction } from '@prisma/client';
import { prisma } from './prisma';
import { calculateAttemptResult, hitungKeringBanyak, type SumberHitung } from './scoring/run';
import { bacaRentangHitungUlang, periksaAlasan } from './norma';
import { cariDefinisiTes } from './tafsir-simpan';
import { pilihTafsirHasil, type IsiTafsir, type KodeTafsir } from './tafsir';
import { interpretasiKraepelin } from './kraepelin-interpretasi';
import { bacaKategoriCfit } from './cfit-kategori';
import { perbaruiSalinanTerkirim } from './hasil-beku';
import { catatPengaturan, namaPengguna } from './catatan-pengaturan';

/**
 * Menghitung ulang hasil dari jawaban mentah — HANYA SERVER. Satu jalan untuk
 * tombol "Hitung ulang" di halaman hasil DAN hitung ulang massal setelah norma
 * diganti (Tahap H5). Snapshot hasil sebelumnya disimpan di `review_logs`
 * supaya angka lama tidak hilang.
 *
 * Sejak 1 November 2026 juga setelah TAFSIR diganti (kalimat atau aturan profil
 * DISC) — "belum terbaru" berarti norma ATAU tafsirnya bukan yang berlaku.
 *
 * Yang dihitung ulang selalu memakai norma AKTIF, tafsir aktif, dan rumus yang berlaku
 * sekarang (`calculateAttemptResult()`) — itu sebabnya jalur massal
 * MELEWATI hasil yang dihitung dengan rumus lain: menghitungnya ulang berarti
 * memindahkan hasil Kraepelin v2 ke rumus v3 tanpa ada yang memutuskannya.
 */
export async function hitungUlangHasil(
  resultId: string,
  reviewerId: string,
  /** Lihat `calculateAttemptResult()` — hanya dipakai `hitungUlangSatuHasil()`. */
  opsi: { normTableId?: string; formulaVersion?: string; tanpaNorma?: boolean } = {},
) {
  const before = await prisma.testResult.findUnique({
    where: { id: resultId },
    include: { scores: true },
  });
  if (!before) return null;

  const updated = await calculateAttemptResult(before.testAttemptId, opsi);

  await prisma.reviewLog.create({
    data: {
      testResultId: before.id,
      reviewerId,
      action: ReviewAction.RECALCULATED,
      previousStatus: before.status,
      newStatus: updated.status,
      snapshot: {
        summary: before.summary,
        formulaVersion: before.formulaVersion,
        normTableId: before.normTableId,
        calculationRun: before.calculationRun,
        scores: before.scores.map((s) => ({
          dimension: s.dimension,
          scoreSet: s.scoreSet,
          rawScore: s.rawScore,
          category: s.category,
        })),
      } as Prisma.InputJsonValue,
    },
  });
  return updated;
}

/**
 * "Hitung ulang" SATU hasil dari halaman hasil (H7b, 21 Oktober 2026 — temuan
 * I1). Sebelumnya terbuka untuk semua HRD dan selalu memakai norma aktif DAN
 * rumus yang berlaku: hasil Kraepelin v2 bisa pindah ke v3 tanpa ada yang
 * memutuskannya, dan sesi simulasi mendapat angka yang tampak sah.
 *
 * Sekarang:
 *  - hanya ADMIN (dijaga route-nya);
 *  - versi norma DIPILIH tegas — milik test yang sama, versi lama pun boleh;
 *  - rumusnya rumus HASIL ITU SENDIRI (`formulaVersion` yang tersimpan), jadi
 *    hasil tidak pernah pindah rumus lewat tombol ini. Hasil yang belum pernah
 *    berhasil dihitung (tanpa rumus tersimpan) memakai rumus yang berlaku;
 *  - sesi simulasi ditolak;
 *  - alasan WAJIB (`periksaAlasan()`), tercatat di `catatan_pengaturan` beserta
 *    norma & rumus sebelum/sesudah — snapshot angka lamanya tetap di
 *    `review_logs`;
 *  - salinan yang SUDAH DIKIRIM ke user (`hasil_terkirim`) TIDAK disentuh. Yang
 *    memperbaruinya hanya jalur hitung ulang norma dengan pilihan "perbarui
 *    juga" (`hitungUlangBatch()`).
 */
export async function hitungUlangSatuHasil(a: {
  resultId: string;
  olehId: string;
  /**
   * `null` HANYA untuk tes yang tidak punya satu pun tabel norma (mis. Belbin —
   * produksi 24 Okt 2026: 0 tabel). Tanpa jalur ini hasil Belbin yang gagal
   * dihitung tidak bisa dipulihkan dari layar sama sekali. Engine-nya sama;
   * perhitungan pertamanya pun berjalan tanpa norma (`loadActiveNorm` = null).
   */
  normTableId: string | null;
  alasan: string;
}) {
  const masalah = periksaAlasan(a.alasan);
  if (masalah) throw new HitungUlangError(masalah);

  const hasil = await prisma.testResult.findUnique({
    where: { id: a.resultId },
    select: {
      id: true,
      formulaVersion: true,
      normTableId: true,
      calculationRun: true,
      testAttempt: {
        select: {
          testDefinitionId: true,
          testDefinition: { select: { formulaVersion: true, code: true } },
          testSession: { select: { simulasi: true } },
        },
      },
    },
  });
  if (!hasil) throw new HitungUlangError('Hasil tidak ditemukan.', 404);
  if (hasil.testAttempt.testSession.simulasi) {
    throw new HitungUlangError('Hasil simulasi tidak dihitung, jadi tidak bisa dihitung ulang.', 409);
  }
  const norma = a.normTableId
    ? await prisma.normTable.findUnique({
        where: { id: a.normTableId },
        select: { id: true, testDefinitionId: true, name: true, version: true },
      })
    : null;
  if (a.normTableId && (!norma || norma.testDefinitionId !== hasil.testAttempt.testDefinitionId)) {
    throw new HitungUlangError('Versi norma yang dipilih bukan milik tes hasil ini.', 409);
  }
  if (!a.normTableId) {
    // Tanpa norma hanya kalau tes ini memang TIDAK PUNYA norma — kalau punya,
    // versinya wajib dipilih, sama seperti sebelumnya.
    const ada = await prisma.normTable.count({ where: { testDefinitionId: hasil.testAttempt.testDefinitionId } });
    if (ada > 0) throw new HitungUlangError('Pilih versi norma, karena tes ini punya tabel norma.', 400);
  }
  const normaLama = hasil.normTableId
    ? await prisma.normTable.findUnique({ where: { id: hasil.normTableId }, select: { name: true, version: true } })
    : null;

  // Rumus hasil itu sendiri — tombol ini tidak pernah memindahkan rumus.
  const rumus = hasil.formulaVersion || hasil.testAttempt.testDefinition.formulaVersion;
  const updated = await hitungUlangHasil(
    a.resultId,
    a.olehId,
    norma ? { normTableId: norma.id, formulaVersion: rumus } : { tanpaNorma: true, formulaVersion: rumus },
  );
  if (!updated) throw new HitungUlangError('Hasil tidak ditemukan.', 404);

  await prisma.$transaction((tx) =>
    catatPengaturan(tx, {
      jenis: 'HITUNG_ULANG_HASIL',
      sasaran: a.resultId,
      sebelum: {
        tes: hasil.testAttempt.testDefinition.code,
        norma: normaLama ? `${normaLama.name} v${normaLama.version}` : null,
        normTableId: hasil.normTableId,
        rumus: hasil.formulaVersion,
        putaran: hasil.calculationRun,
      },
      sesudah: {
        norma: norma ? `${norma.name} v${norma.version}` : 'tanpa norma (tes ini tidak punya tabel norma)',
        normTableId: norma?.id ?? null,
        rumus,
        status: updated.status,
        alasan: a.alasan.trim(),
      },
      olehId: a.olehId,
    }),
  );
  return updated;
}

/** Rentang tanggal SELESAI DIKERJAKAN (`submittedAt`), kedua ujung termasuk. */
export type RentangSelesai = { mulai: Date; akhir: Date };

/**
 * Hasil yang IKUT hitung ulang massal: milik test itu, bukan simulasi, dihitung
 * dengan rumus yang berlaku sekarang, dan belum memakai norma aktif — serta,
 * sejak 21 Oktober 2026, selesai dikerjakan di dalam RENTANG yang dipilih HRD.
 */
/**
 * Versi yang BERLAKU untuk satu tes — pembanding "sudah terbaru". `pertama`:
 * versi tafsir aktif adalah versi 1, jadi hasil bertafsir kosong (= versi 1)
 * sudah terbaru.
 */
export type Pembanding = { normaId: string | null; tafsir: { id: string; pertama: boolean } | null };

/** Syarat "belum memakai versi berlaku" — norma ATAU tafsir. */
function belumTerbaru(p: Pembanding): Prisma.TestResultWhereInput {
  const atau: Prisma.TestResultWhereInput[] = [];
  if (p.normaId) atau.push({ normTableId: null }, { normTableId: { not: p.normaId } });
  if (p.tafsir) {
    atau.push({ tafsirVersiId: { not: p.tafsir.id } });
    if (!p.tafsir.pertama) atau.push({ tafsirVersiId: null });
  }
  // Tanpa norma DAN tanpa tafsir: tidak ada yang bisa "belum terbaru".
  return atau.length > 0 ? { OR: atau } : { id: { in: [] } };
}

function saringan(
  defId: string,
  formulaVersion: string,
  /** null = SEBELUM versi baru disimpan: seluruh hasil berumus ini ikut. */
  pembanding: Pembanding | null,
  rentang?: RentangSelesai,
): Prisma.TestResultWhereInput {
  return {
    testAttempt: {
      testDefinitionId: defId,
      testSession: { simulasi: false },
      ...(rentang ? { submittedAt: { gte: rentang.mulai, lte: rentang.akhir } } : {}),
    },
    formulaVersion,
    ...(pembanding ? belumTerbaru(pembanding) : {}),
  };
}

/** Norma & tafsir yang berlaku sekarang untuk satu definisi. */
async function pembandingBerlaku(defId: string): Promise<Pembanding & { normaVersi: number | null; tafsirVersi: number | null }> {
  const [norma, tafsir, pertama] = await Promise.all([
    normaAktif(defId),
    prisma.tafsirVersi.findFirst({ where: { testDefinitionId: defId, aktif: true }, select: { id: true, versi: true } }).catch(() => null),
    prisma.tafsirVersi.findFirst({ where: { testDefinitionId: defId }, orderBy: { versi: 'asc' }, select: { id: true } }).catch(() => null),
  ]);
  return {
    normaId: norma?.id ?? null,
    normaVersi: norma?.version ?? null,
    tafsir: tafsir ? { id: tafsir.id, pertama: pertama?.id === tafsir.id } : null,
    tafsirVersi: tafsir?.versi ?? null,
  };
}

const adaBerlaku = (p: Pembanding) => p.normaId !== null || p.tafsir !== null;

export type RingkasHitungUlang = {
  normaAktifId: string | null;
  /** Yang akan dihitung ulang. */
  sisa: number;
  /** Belum memakai norma aktif, tapi dihitung dengan rumus lain — dilewati. */
  rumusLain: number;
  /** Seluruh hasil berumus sekarang — perkiraan yang ikut dihitung ulang SETELAH versi baru disimpan. */
  semuaRumusIni: number;
  formulaVersion: string | null;
};

export async function ringkasHitungUlang(kode: KodeTafsir): Promise<RingkasHitungUlang> {
  const def = await cariDefinisiTes(kode);
  if (!def) return { normaAktifId: null, sisa: 0, rumusLain: 0, semuaRumusIni: 0, formulaVersion: null };
  const p = await pembandingBerlaku(def.id);
  const milikTes = { testDefinitionId: def.id, testSession: { simulasi: false } };
  const semuaRumusIni = await prisma.testResult.count({
    where: { testAttempt: milikTes, formulaVersion: def.formulaVersion },
  });
  if (!adaBerlaku(p)) return { normaAktifId: null, sisa: 0, rumusLain: 0, semuaRumusIni, formulaVersion: def.formulaVersion };
  const [sisa, rumusLain] = await Promise.all([
    prisma.testResult.count({ where: saringan(def.id, def.formulaVersion, p) }),
    prisma.testResult.count({
      where: { testAttempt: milikTes, formulaVersion: { not: def.formulaVersion }, ...belumTerbaru(p) },
    }),
  ]);
  return { normaAktifId: p.normaId, sisa, rumusLain, semuaRumusIni, formulaVersion: def.formulaVersion };
}

async function normaAktif(defId: string) {
  return prisma.normTable.findFirst({
    where: { testDefinitionId: defId, isActive: true },
    orderBy: [{ version: 'desc' }],
    select: { id: true, version: true },
  });
}

// ============================================================
// PRATINJAU & JALAN HITUNG ULANG (keputusan HRD 21 Oktober 2026)
// ============================================================

export class HitungUlangError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = 'HitungUlangError';
  }
}

export type PratinjauHitungUlang = {
  /** Yang akan dihitung ulang di rentang itu. */
  jumlah: number;
  /** Rincian versi ASAL norma mereka — "versi 1: 12, tanpa norma: 2". */
  asal: { versi: number | null; jumlah: number }[];
  /** Belum memakai versi berlaku di rentang itu, tapi rumusnya lain — dilewati. */
  rumusLain: number;
  /** Berapa dari `jumlah` yang salinannya sudah dikirim ke user. */
  terkirim: number;
  /** Ke user siapa saja, beserta berapa hasil per orang. */
  user: { nama: string; email: string; jumlah: number }[];
};

/**
 * Yang akan terjadi SEBELUM tombol jalan ditekan: berapa hasil, dari versi
 * mana, berapa yang sudah dikirim ke user, dan ke siapa. Aturan saringannya
 * SAMA dengan yang dijalankan batch (`saringan()`).
 */
export async function pratinjauHitungUlang(
  kode: KodeTafsir,
  rentang: RentangSelesai,
  /**
   * true = dipanggil SEBELUM versi baru disimpan (jendela simpan): versi baru
   * belum ada, jadi seluruh hasil berumus ini di rentang itu akan ikut —
   * termasuk yang sekarang memakai versi berlaku.
   */
  sebelumSimpan = false,
): Promise<PratinjauHitungUlang> {
  const def = await cariDefinisiTes(kode);
  if (!def) throw new HitungUlangError('Definisi tes ini belum ada.', 404);
  const berlaku = await pembandingBerlaku(def.id);
  if (!sebelumSimpan && !adaBerlaku(berlaku)) throw new HitungUlangError('Belum ada versi norma atau tafsir yang berlaku.', 409);
  const pembanding = sebelumSimpan ? null : berlaku;

  const where = saringan(def.id, def.formulaVersion, pembanding, rentang);
  const [jumlah, perAsal, rumusLain, salinan] = await Promise.all([
    prisma.testResult.count({ where }),
    prisma.testResult.groupBy({ by: ['normTableId'], where, _count: { _all: true } }),
    prisma.testResult.count({
      where: {
        testAttempt: {
          testDefinitionId: def.id,
          testSession: { simulasi: false },
          submittedAt: { gte: rentang.mulai, lte: rentang.akhir },
        },
        formulaVersion: { not: def.formulaVersion },
        ...(pembanding ? belumTerbaru(pembanding) : {}),
      },
    }),
    prisma.hasilTerkirim.findMany({
      where: { testResult: where },
      select: { testResultId: true, resultLink: { select: { nama: true, email: true } } },
    }),
  ]);

  const versiPer = new Map(
    (
      await prisma.normTable.findMany({
        where: { id: { in: perAsal.map((a) => a.normTableId).filter((x): x is string => !!x) } },
        select: { id: true, version: true },
      })
    ).map((n) => [n.id, n.version]),
  );
  const userPer = new Map<string, { nama: string; email: string; jumlah: number }>();
  for (const s of salinan) {
    const u = userPer.get(s.resultLink.email) ?? { nama: s.resultLink.nama, email: s.resultLink.email, jumlah: 0 };
    u.jumlah += 1;
    userPer.set(s.resultLink.email, u);
  }
  return {
    jumlah,
    asal: perAsal
      .map((a) => ({ versi: a.normTableId ? (versiPer.get(a.normTableId) ?? null) : null, jumlah: a._count._all }))
      .sort((a, b) => (a.versi ?? -1) - (b.versi ?? -1)),
    rumusLain,
    terkirim: new Set(salinan.map((s) => s.testResultId)).size,
    user: [...userPer.values()].sort((a, b) => a.nama.localeCompare(b.nama)),
  };
}

// ============================================================
// PERBANDINGAN "LAMA vs BARU" SEBELUM MENYIMPAN (pilihan penerapan c)
// ============================================================

/** Paling banyak sekian hasil yang dihitung kering untuk satu pratinjau. */
export const BATAS_PRATINJAU = 400;

export type ContohPerubahan = {
  resultId: string;
  nama: string;
  selesai: string | null;
  lama: { summary: unknown; tafsir: IsiTafsir | null };
  baru: { summary: unknown; tafsir: IsiTafsir | null };
};

export type PerbandinganDraf = {
  /** Hasil di rentang (rumus berlaku, bukan simulasi). */
  diRentang: number;
  /** Yang benar-benar dihitung kering (paling banyak BATAS_PRATINJAU, terbaru dulu). */
  dihitung: number;
  /** Yang tampilannya akan BERUBAH kalau dihitung ulang dengan draf ini. */
  berubah: number;
  /** Yang berubah DAN sudah dikirim ke user. */
  berubahTerkirim: number;
  gagal: number;
  contoh: ContohPerubahan[];
};

/** Bacaan yang benar-benar tampil di layar — summary, plus kalimat Kraepelin/CFIT dari versinya. */
function bacaanTampil(summary: unknown, tafsir: IsiTafsir | null): string {
  const s = (summary ?? {}) as Record<string, unknown>;
  let kalimat: unknown = null;
  if (tafsir?.kode === 'KRAEPELIN') {
    const k = typeof s.skorKetelitian === 'number' ? s.skorKetelitian : null;
    const c = typeof s.skorKecepatan === 'number' ? s.skorKecepatan : null;
    kalimat = [interpretasiKraepelin(k, c, tafsir), tafsir.catatan];
  } else if (tafsir?.kode === 'CFIT') {
    const iq = typeof s.iq === 'number' ? s.iq : null;
    const iqTeks = s.iqBerupaBatas === true && typeof s.iqTeks === 'string' ? s.iqTeks : null;
    kalimat = [bacaKategoriCfit({ iq, iqTeks }, tafsir), tafsir.catatan];
  }
  return JSON.stringify(summary ?? null) + '|' + JSON.stringify(kalimat);
}

/**
 * Berapa hasil di rentang yang tampilannya berubah kalau dihitung ulang dengan
 * DRAF norma/tafsir — dihitung sungguhan (mesin yang sama, tanpa menyimpan),
 * bukan diperkirakan. Contoh lama vs baru diambil dari yang berubah.
 */
export async function bandingkanDraf(
  kode: KodeTafsir,
  rentang: RentangSelesai | null,
  draf: Pick<SumberHitung, 'normaDraf' | 'tafsirDraf'>,
  jumlahContoh = 3,
): Promise<PerbandinganDraf> {
  const def = await cariDefinisiTes(kode);
  if (!def) throw new HitungUlangError('Definisi tes ini belum ada.', 404);
  const where = saringan(def.id, def.formulaVersion, null, rentang ?? undefined);
  const [diRentang, baris, semuaTafsir] = await Promise.all([
    prisma.testResult.count({ where }),
    prisma.testResult.findMany({
      where: { ...where, summary: { not: Prisma.DbNull } },
      orderBy: { testAttempt: { submittedAt: 'desc' } },
      take: BATAS_PRATINJAU,
      select: {
        id: true,
        summary: true,
        tafsirVersiId: true,
        testAttemptId: true,
        _count: { select: { terkirim: true } },
        testAttempt: {
          select: { submittedAt: true, testSession: { select: { candidate: { select: { fullName: true } } } } },
        },
      },
    }),
    prisma.tafsirVersi
      .findMany({ where: { testDefinitionId: def.id }, select: { id: true, versi: true, isi: true } })
      .catch(() => []),
  ]);
  const { hasil, tafsir: tafsirBaru } = await hitungKeringBanyak(
    def.id,
    baris.map((b) => b.testAttemptId),
    { ...draf, formulaVersion: def.formulaVersion },
  );

  let berubah = 0;
  let berubahTerkirim = 0;
  let gagal = 0;
  const contoh: ContohPerubahan[] = [];
  for (const b of baris) {
    const k = hasil.get(b.testAttemptId);
    if (!k || k.galat) {
      gagal++;
      continue;
    }
    const tafsirLama = (pilihTafsirHasil(semuaTafsir, b.tafsirVersiId)?.isi ?? null) as IsiTafsir | null;
    const tafsirKini = draf.tafsirDraf ?? tafsirBaru;
    if (bacaanTampil(b.summary, tafsirLama) === bacaanTampil(k.summary, tafsirKini)) continue;
    berubah++;
    if (b._count.terkirim > 0) berubahTerkirim++;
    if (contoh.length < jumlahContoh) {
      contoh.push({
        resultId: b.id,
        nama: b.testAttempt.testSession.candidate?.fullName ?? '(tanpa nama)',
        selesai: b.testAttempt.submittedAt?.toISOString() ?? null,
        lama: { summary: b.summary, tafsir: tafsirLama },
        baru: { summary: k.summary, tafsir: tafsirKini },
      });
    }
  }
  return { diRentang, dihitung: baris.length, berubah, berubahTerkirim, gagal, contoh };
}

/** Isi `sesudah` catatan HITUNG_ULANG_NORMA — dibaca ulang server tiap batch. */
type IsiJalan = {
  /** Versi NORMA berlaku saat jalan dimulai; null = tes tanpa norma (Belbin). */
  versiId: string | null;
  versi: number | null;
  /** Versi TAFSIR berlaku saat jalan dimulai (1 November 2026); kosong = tanpa versi. */
  tafsirVersiId?: string | null;
  tafsirVersi?: number | null;
  dari: string;
  sampai: string;
  perbaruiTerkirim: boolean;
  sasaran: number;
  terkirim: number;
};

export type JalanHitungUlang = IsiJalan & {
  id: string;
  olehId: string | null;
  mulaiPada: Date;
  /** Sisa yang belum memakai versi berlaku di rentang itu. */
  sisa: number;
};

/** Jalan ini masih untuk versi yang berlaku sekarang (norma DAN tafsir). */
function jalanMasihBerlaku(isi: IsiJalan, p: Pembanding): boolean {
  return (isi.versiId ?? null) === p.normaId && (isi.tafsirVersiId ?? null) === (p.tafsir?.id ?? null);
}

/**
 * Jalan hitung ulang yang BELUM SELESAI untuk tes ini — untuk "Lanjutkan" dan
 * untuk menolak jalan kedua (penjaga dua HRD). Jalan yang versinya sudah bukan
 * versi berlaku dianggap selesai: menghitung ulang ke versi yang sudah diganti
 * tidak ada artinya, dan versi baru punya pilihannya sendiri.
 *
 * TIDAK pernah melempar — halaman norma tidak boleh mati karena riwayatnya.
 */
export async function jalanTerbuka(kode: KodeTafsir): Promise<JalanHitungUlang | null> {
  try {
    const def = await cariDefinisiTes(kode);
    if (!def) return null;
    const p = await pembandingBerlaku(def.id);
    if (!adaBerlaku(p)) return null;
    const mulai = await prisma.catatanPengaturan.findFirst({
      where: { jenis: 'HITUNG_ULANG_NORMA', sasaran: kode },
      orderBy: { createdAt: 'desc' },
    });
    if (!mulai) return null;
    const isi = mulai.sesudah as IsiJalan | null;
    if (!isi || !jalanMasihBerlaku(isi, p)) return null;
    const selesai = await prisma.catatanPengaturan.findFirst({
      where: { jenis: 'HITUNG_ULANG_NORMA_SELESAI', sasaran: kode, createdAt: { gte: mulai.createdAt } },
      select: { sebelum: true },
      orderBy: { createdAt: 'desc' },
    });
    if (selesai && (selesai.sebelum as { jalanId?: string } | null)?.jalanId === mulai.id) return null;
    const rentang = bacaRentangHitungUlang(isi.dari, isi.sampai);
    if (!rentang.ok) return null;
    const sisa = await prisma.testResult.count({
      where: saringan(def.id, def.formulaVersion, p, rentang),
    });
    return { ...isi, id: mulai.id, olehId: mulai.olehId, mulaiPada: mulai.createdAt, sisa };
  } catch (e) {
    console.warn(`[hitung-ulang] ${e instanceof Error ? e.message : e}`);
    return null;
  }
}

/**
 * Memulai satu jalan hitung ulang — mencatat SIAPA, KAPAN, versi ASAL → versi
 * BARU (norma & tafsir), RENTANG, jumlah sasaran, dan pilihan "perbarui juga
 * yang sudah dikirim" di `catatan_pengaturan` SEBELUM satu hasil pun dihitung.
 * Batch membaca rentang & pilihannya dari catatan ini, bukan dari browser.
 *
 * Satu jalan terbuka per tes: jalan kedua (HRD lain, tab lain) ditolak beserta
 * nama yang menjalankannya — dua jalan bersamaan menghitung hasil yang sama dua
 * kali dan mencatat dua jumlah yang sama-sama salah.
 */
export async function mulaiHitungUlang(args: {
  kode: KodeTafsir;
  dari: string;
  sampai: string;
  perbaruiTerkirim: boolean;
  olehId: string;
}): Promise<JalanHitungUlang> {
  const rentang = bacaRentangHitungUlang(args.dari, args.sampai);
  if (!rentang.ok) throw new HitungUlangError(rentang.alasan);
  const def = await cariDefinisiTes(args.kode);
  if (!def) throw new HitungUlangError('Definisi tes ini belum ada.', 404);
  const p = await pembandingBerlaku(def.id);
  if (!adaBerlaku(p)) throw new HitungUlangError('Belum ada versi norma atau tafsir yang berlaku.', 409);

  const terbuka = await jalanTerbuka(args.kode);
  if (terbuka && terbuka.sisa > 0) {
    const nama = (await namaPengguna([terbuka.olehId])).get(terbuka.olehId ?? '') ?? 'akun lain';
    throw new HitungUlangError(
      `Hitung ulang oleh ${nama} (rentang ${terbuka.dari} s.d. ${terbuka.sampai}) belum selesai. ` +
        'Tekan “Lanjutkan hitung ulang”, atau tunggu sampai selesai.',
      409,
    );
  }

  const pr = await pratinjauHitungUlang(args.kode, rentang);
  const isi: IsiJalan = {
    versiId: p.normaId,
    versi: p.normaVersi,
    tafsirVersiId: p.tafsir?.id ?? null,
    tafsirVersi: p.tafsirVersi,
    dari: args.dari,
    sampai: args.sampai,
    perbaruiTerkirim: args.perbaruiTerkirim,
    sasaran: pr.jumlah,
    terkirim: pr.terkirim,
  };
  const catatan = await prisma.catatanPengaturan.create({
    data: {
      jenis: 'HITUNG_ULANG_NORMA',
      sasaran: args.kode,
      // Versi ASAL, dengan rinciannya — satu jalan bisa memindahkan hasil dari
      // beberapa versi lama sekaligus.
      sebelum: { asal: pr.asal } as Prisma.InputJsonValue,
      sesudah: isi as unknown as Prisma.InputJsonValue,
      olehId: args.olehId,
    },
  });
  return { ...isi, id: catatan.id, olehId: args.olehId, mulaiPada: catatan.createdAt, sisa: pr.jumlah };
}

/** Berapa hasil per panggilan — function Vercel Hobby berumur pendek. */
export const BATCH_HITUNG_ULANG = 10;

/**
 * Satu putaran hitung ulang massal untuk SATU jalan. Bisa dilanjutkan: yang
 * sudah dihitung ulang memakai versi aktif dan keluar sendiri dari saringan,
 * dan `setelahId` memastikan yang GAGAL dalam satu putaran berjalan tidak
 * diulang terus. Kalau halaman ditutup di tengah, "Lanjutkan" mengambil sisanya.
 *
 * Rentang dan pilihan "perbarui juga yang sudah dikirim" dibaca dari CATATAN
 * jalannya, tidak pernah dari browser.
 */
export async function hitungUlangBatch(
  kode: KodeTafsir,
  olehId: string,
  jalanId: string,
  setelahId: string | null,
): Promise<{
  diproses: number;
  gagal: string[];
  salinanDiperbarui: number;
  setelahId: string | null;
  selesai: boolean;
}> {
  const def = await cariDefinisiTes(kode);
  const p = def ? await pembandingBerlaku(def.id) : null;
  const jalan = await prisma.catatanPengaturan.findUnique({ where: { id: jalanId } });
  const isi = jalan?.jenis === 'HITUNG_ULANG_NORMA' && jalan.sasaran === kode ? (jalan.sesudah as IsiJalan) : null;
  if (!def || !p || !adaBerlaku(p) || !isi) throw new HitungUlangError('Jalan hitung ulang ini tidak ditemukan.', 404);
  if (!jalanMasihBerlaku(isi, p)) {
    throw new HitungUlangError(
      'Versi norma atau tafsir yang berlaku sudah berganti sejak jalan ini dimulai. Mulai jalan baru untuk versi sekarang.',
      409,
    );
  }
  const rentang = bacaRentangHitungUlang(isi.dari, isi.sampai);
  if (!rentang.ok) throw new HitungUlangError(rentang.alasan);

  const baris = await prisma.testResult.findMany({
    where: {
      ...saringan(def.id, def.formulaVersion, p, rentang),
      ...(setelahId ? { id: { gt: setelahId } } : {}),
    },
    orderBy: { id: 'asc' },
    take: BATCH_HITUNG_ULANG,
    select: { id: true, testAttempt: { select: { testSession: { select: { candidate: { select: { fullName: true } } } } } } },
  });

  const gagal: string[] = [];
  let salinanDiperbarui = 0;
  for (const b of baris) {
    const nama = b.testAttempt.testSession.candidate?.fullName ?? '(tanpa nama)';
    try {
      const hasil = await hitungUlangHasil(b.id, olehId);
      if (!hasil || hasil.status === ResultStatus.CALCULATION_FAILED) {
        gagal.push(nama);
        continue;
      }
      // Bawaannya TIDAK: salinan user tetap versi saat dikirim, dan HRD melihat
      // keduanya berdampingan di halaman hasil. Hanya diperbarui kalau dipilih.
      if (isi.perbaruiTerkirim) salinanDiperbarui += await perbaruiSalinanTerkirim(b.id, olehId);
    } catch (e) {
      console.warn(`[hitung-ulang] ${b.id}: ${e instanceof Error ? e.message : e}`);
      gagal.push(nama);
    }
  }
  const selesai = baris.length < BATCH_HITUNG_ULANG;
  if (selesai) await tutupJalan(kode, jalanId, olehId, rentang, def.id, p, def.formulaVersion);
  return {
    diproses: baris.length,
    gagal,
    salinanDiperbarui,
    setelahId: baris.length > 0 ? baris[baris.length - 1].id : setelahId,
    selesai,
  };
}

/**
 * Catatan SELESAI satu jalan. Angkanya dihitung dari DATABASE saat itu, bukan
 * dari penghitung di browser — jalan yang dihentikan lalu dilanjutkan dari tab
 * lain tetap tercatat utuh.
 */
async function tutupJalan(
  kode: KodeTafsir,
  jalanId: string,
  olehId: string,
  rentang: RentangSelesai,
  defId: string,
  p: Pembanding,
  formulaVersion: string,
) {
  const jalan = await prisma.catatanPengaturan.findUnique({ where: { id: jalanId }, select: { createdAt: true } });
  if (!jalan) return;
  const [sudahBaru, sisa, salinan] = await Promise.all([
    prisma.testResult.count({
      where: {
        testAttempt: {
          testDefinitionId: defId,
          testSession: { simulasi: false },
          submittedAt: { gte: rentang.mulai, lte: rentang.akhir },
        },
        ...(p.normaId ? { normTableId: p.normaId } : {}),
        ...(p.tafsir ? { tafsirVersiId: p.tafsir.id } : {}),
        calculatedAt: { gte: jalan.createdAt },
      },
    }),
    prisma.testResult.count({ where: saringan(defId, formulaVersion, p, rentang) }),
    prisma.hasilTerkirim.count({
      where: {
        sumber: 'HITUNG_ULANG',
        diperbaruiPada: { gte: jalan.createdAt },
        testResult: { testAttempt: { testDefinitionId: defId } },
      },
    }),
  ]);
  await prisma.catatanPengaturan.create({
    data: {
      jenis: 'HITUNG_ULANG_NORMA_SELESAI',
      sasaran: kode,
      sebelum: { jalanId } as Prisma.InputJsonValue,
      sesudah: { dihitungUlang: sudahBaru, gagalTersisa: sisa, salinanUserDiperbarui: salinan } as Prisma.InputJsonValue,
      olehId,
    },
  });
}
