import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ScoringMethod } from '@prisma/client';
import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { KODE_CONTOH } from './simulasi-soal';
import {
  SPEK_NORMA,
  bacaBerkasNorma,
  dariBand,
  keBand,
  periksaAlasan,
  periksaNorma,
  teksBaku,
  type AsalNorma,
  type BandNorma,
  type BandTersimpan,
  type IsiNorma,
  type KodeNorma,
} from './norma';

/**
 * Menyimpan versi norma baru — HANYA SERVER (Tahap H5). Satu jalan tulis
 * untuk tiga asal: importer terminal (`BERKAS_REPO`), unggah berkas dan ubah
 * sel di layar. Pemeriksanya `periksaNorma()` yang sama di ketiganya.
 *
 * Yang dijaga di sini, dan tidak bisa ditawar:
 *   - SELALU versi baru. Versi lama dinonaktifkan, tidak pernah dihapus —
 *     `test_results.norm_table_id` merujuknya.
 *   - Alasan wajib, dan siapa/kapan dicatat (`norm_tables` + `catatan_pengaturan`).
 *   - Dari layar: versi yang disalin harus MASIH versi yang berlaku. Dua admin
 *     yang menyunting bersamaan tidak boleh diam-diam saling menimpa.
 */

export class NormaError extends Error {
  constructor(
    message: string,
    public status = 409,
    public masalah: string[] = [],
  ) {
    super(message);
  }
}

/** Definisi test pemilik norma — cara yang sama dengan importer lama. */
export async function cariDefinisiNorma(kode: KodeNorma) {
  if (kode === 'PAPI' || kode === 'DISC') {
    return prisma.testDefinition.findFirst({ where: { code: kode }, orderBy: { version: 'desc' } });
  }
  if (kode === 'KRAEPELIN') {
    return prisma.testDefinition.findFirst({
      where: { scoringMethod: ScoringMethod.KRAEPELIN_GRID_ACCURACY },
      orderBy: { version: 'desc' },
    });
  }
  // Bank soal contoh juga ber-CFIT_IQ; tanpa saringan ini norma bisa jatuh ke
  // definisi yang tidak pernah dinilai.
  return prisma.testDefinition.findFirst({
    where: { scoringMethod: ScoringMethod.CFIT_IQ, code: { notIn: KODE_CONTOH } },
    orderBy: { version: 'desc' },
  });
}

export function sidikBand(bands: Parameters<typeof teksBaku>[0]): string {
  return createHash('sha256').update(teksBaku(bands)).digest('hex');
}

const PILIH_BAND = {
  dimension: true,
  scoreSet: true,
  rawMin: true,
  rawMax: true,
  normedScore: true,
  label: true,
  description: true,
} as const;

/** Bentuk baku dari baris tersimpan — supaya sidik bisa dibandingkan dengan berkas. */
function bakuDariTersimpan(bands: BandTersimpan[]) {
  return bands.map((b) => ({
    dimension: b.dimension ?? '',
    scoreSet: b.scoreSet ?? '',
    rawMin: b.rawMin,
    rawMax: b.rawMax,
    normedScore: b.normedScore,
    label: b.label,
    description: b.description,
  }));
}

/**
 * Versi yang dipakai engine sekarang — aturan yang sama dengan
 * `loadActiveNorm()`: tabel aktif bernomor versi tertinggi untuk test itu.
 */
export async function bacaNormaAktif(kode: KodeNorma) {
  const def = await cariDefinisiNorma(kode);
  if (!def) return null;
  const tabel = await prisma.normTable.findFirst({
    where: { testDefinitionId: def.id, isActive: true },
    orderBy: [{ version: 'desc' }],
    include: { bands: { orderBy: { sortOrder: 'asc' }, select: PILIH_BAND } },
  });
  return { def, tabel, isi: tabel ? dariBand(kode, tabel.bands) : null };
}

/** Isi + sidik satu versi (untuk unduh dan perbandingan dengan repo). */
export async function bacaVersiNorma(id: string) {
  const tabel = await prisma.normTable.findUnique({
    where: { id },
    include: {
      bands: { orderBy: { sortOrder: 'asc' }, select: PILIH_BAND },
      testDefinition: { select: { code: true, scoringMethod: true, name: true } },
    },
  });
  return tabel;
}

export function sidikTersimpan(bands: BandTersimpan[]): string {
  return sidikBand(bakuDariTersimpan(bands));
}

/**
 * Sidik berkas norma di `prisma/data/` pada deploy yang sedang berjalan.
 * `null` kalau berkasnya tidak terbaca atau tidak lolos pemeriksa — layar
 * menulis "—", bukan menebak. Berkasnya disebut di `outputFileTracingIncludes`.
 */
export function sidikBerkasRepo(kode: KodeNorma): string | null {
  try {
    const teks: Record<string, string> = {};
    for (const b of SPEK_NORMA[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');
    const { isi, masalah } = bacaBerkasNorma(kode, teks);
    if (!isi || masalah.length > 0 || periksaNorma(kode, isi).masalah.length > 0) return null;
    return sidikBand(keBand(kode, isi));
  } catch {
    return null;
  }
}

export type SimpanNorma = {
  kode: KodeNorma;
  isi: IsiNorma;
  asal: AsalNorma;
  alasan: string;
  /** `null` = lewat terminal. */
  olehId: string | null;
  /**
   * Versi yang disalin. `undefined` = jangan periksa (importer terminal, yang
   * memang menggantikan apa pun yang berlaku); selain itu wajib sama dengan
   * versi berlaku saat disimpan, termasuk `null` = belum ada versi berlaku.
   */
  dariVersiId?: string | null;
  /** Hanya dicatat — hitung ulangnya sendiri dijalankan terpisah, bertahap. */
  hitungUlang?: boolean;
  source?: string;
  populationDesc?: string;
  /** Penanda opsional "ditinjau psikolog" — keterangan, tidak mengunci apa pun. */
  ditinjau?: { nama: string; pada: Date } | null;
};

export async function simpanVersiNorma(p: SimpanNorma): Promise<{ id: string; versi: number; baris: number }> {
  const salahAlasan = periksaAlasan(p.alasan);
  if (salahAlasan) throw new NormaError(salahAlasan, 400);

  const { masalah } = periksaNorma(p.kode, p.isi);
  if (masalah.length > 0) {
    throw new NormaError(`Norma belum bisa disimpan — ${masalah.length} masalah.`, 400, masalah);
  }

  const def = await cariDefinisiNorma(p.kode);
  if (!def) throw new NormaError('Definisi test ini belum ada. Jalankan npm run db:seed dulu.', 404);

  const spek = SPEK_NORMA[p.kode];
  const bands: BandNorma[] = keBand(p.kode, p.isi);
  const sidik = sidikBand(bands);

  // Batas waktu dinaikkan dari bawaan 5 detik: database Supabase di server
  // lain, dan DISC menulis ratusan baris sekaligus.
  return prisma.$transaction(
    async (tx) => {
      const aktif = await tx.normTable.findFirst({
        where: { testDefinitionId: def.id, isActive: true },
        orderBy: [{ version: 'desc' }],
        select: { id: true, version: true, populationDesc: true },
      });
      if (p.dariVersiId !== undefined && (aktif?.id ?? null) !== p.dariVersiId) {
        throw new NormaError(
          'Norma yang berlaku sudah berganti sejak halaman ini dibuka. Muat ulang halaman, lalu ulangi perubahannya ' +
            'di atas versi yang terbaru.',
        );
      }

      const terakhir = await tx.normTable.findFirst({
        where: { testDefinitionId: def.id, code: spek.kodeTabel },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const versi = (terakhir?.version ?? 0) + 1;

      // Versi lama dinonaktifkan, TIDAK dihapus — hasil lama merujuknya.
      await tx.normTable.updateMany({
        where: { testDefinitionId: def.id, isActive: true },
        data: { isActive: false },
      });

      const tabel = await tx.normTable.create({
        data: {
          testDefinitionId: def.id,
          code: spek.kodeTabel,
          name: spek.namaTabel,
          version: versi,
          source:
            p.source ??
            (p.asal === 'UNGGAH'
              ? 'Unggah berkas di layar Psikotes → Norma'
              : 'Ubah sel di layar Psikotes → Norma'),
          populationDesc: p.populationDesc ?? aktif?.populationDesc ?? null,
          isActive: true,
          effectiveFrom: new Date(),
          asal: p.asal,
          alasan: p.alasan.trim(),
          dibuatOlehId: p.olehId,
          dariVersiId: aktif?.id ?? null,
          sidik,
          ditinjauPsikologNama: p.ditinjau?.nama ?? null,
          ditinjauPsikologPada: p.ditinjau?.pada ?? null,
        },
      });

      await tx.normBand.createMany({
        data: bands.map((b) => ({ ...b, normTableId: tabel.id })),
      });

      await catatPengaturan(tx, {
        jenis: 'NORMA',
        sasaran: p.kode,
        sebelum: aktif ? { versiId: aktif.id, versi: aktif.version } : null,
        sesudah: {
          versiId: tabel.id,
          versi,
          asal: p.asal,
          alasan: p.alasan.trim(),
          hitungUlang: p.hitungUlang === true,
          sidik,
          ditinjau: p.ditinjau ? { nama: p.ditinjau.nama, pada: p.ditinjau.pada.toISOString().slice(0, 10) } : null,
        },
        olehId: p.olehId,
      });

      return { id: tabel.id, versi, baris: bands.length };
    },
    { timeout: 120_000, maxWait: 30_000 },
  );
}
