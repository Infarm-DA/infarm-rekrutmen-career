import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { catatPengaturan } from './catatan-pengaturan';
import { cariDefinisiNorma } from './norma-simpan';
import { periksaAlasan } from './norma';
import { loadActiveNorm } from './scoring/norms';
import { periksaAturanDisc, vektorDiscMungkin, type VektorDisc } from './disc-aturan';
import {
  SPEK_TAFSIR,
  bacaBerkasTafsir,
  periksaTafsir,
  teksBakuTafsir,
  type AsalTafsir,
  type IsiTafsir,
  type KodeTafsir,
} from './tafsir';

/**
 * Menyimpan versi TAFSIR baru — HANYA SERVER (1 November 2026). Satu jalan
 * tulis untuk importer terminal (`BERKAS_REPO`), skrip versi awal, dan layar
 * Psikotes → Norma & tafsir. Pola `simpanVersiNorma()`:
 *
 *   - SELALU versi baru; yang lama dinonaktifkan, tidak pernah dihapus —
 *     `test_results.tafsir_versi_id` merujuknya.
 *   - Alasan wajib; siapa/kapan dicatat di versinya DAN `catatan_pengaturan`.
 *   - Dari layar: versi yang disalin harus MASIH yang berlaku (dua admin tidak
 *     diam-diam saling menimpa).
 *   - Pemeriksa isi `periksaTafsir()`; untuk perubahan aturan DISC juga
 *     `periksaAturanDisc()` atas kombinasi skor dari bank soal & norma yang
 *     berlaku — dijalankan DI SINI, bukan dipercaya dari layar.
 */

export class TafsirError extends Error {
  constructor(
    message: string,
    public status = 409,
    public masalah: string[] = [],
  ) {
    super(message);
  }
}

/** Definisi test pemilik tafsir — aturan yang sama dengan `cariDefinisiNorma()`. */
export async function cariDefinisiTes(kode: KodeTafsir) {
  if (kode === 'BELBIN') return prisma.testDefinition.findFirst({ where: { code: 'BELBIN' }, orderBy: { version: 'desc' } });
  return cariDefinisiNorma(kode);
}

export function sidikTafsir(isi: IsiTafsir): string {
  return createHash('sha256').update(teksBakuTafsir(isi)).digest('hex');
}

/** Sidik berkas tafsir di repo pada deploy ini; `null` kalau tidak terbaca/tidak lolos pemeriksa. */
export function sidikBerkasRepoTafsir(kode: KodeTafsir): string | null {
  try {
    const teks: Record<string, string> = {};
    for (const b of SPEK_TAFSIR[kode].berkas) teks[b.id] = readFileSync(resolve(b.path), 'utf8');
    const h = bacaBerkasTafsir(kode, teks);
    if (!h.isi || h.masalah.length > 0 || periksaTafsir(h.isi).masalah.length > 0) return null;
    return sidikTafsir(h.isi);
  } catch {
    return null;
  }
}

/** Versi tafsir yang dipakai perhitungan baru. Tidak pernah melempar karena tabelnya belum ada. */
export async function bacaTafsirAktif(kode: KodeTafsir) {
  const def = await cariDefinisiTes(kode);
  if (!def) return null;
  const versi = await prisma.tafsirVersi
    .findFirst({ where: { testDefinitionId: def.id, aktif: true } })
    .catch(() => null);
  return { def, versi, isi: versi ? (versi.isi as unknown as IsiTafsir) : null };
}

// ---------- kelas kombinasi skor DISC (untuk pemeriksa aturan) ----------

const simpananVektor = new Map<string, VektorDisc[]>();

/**
 * Kelas kombinasi skor DISC untuk bank soal & norma yang BERLAKU. Disimpan di
 * memori per (norma, jumlah soal) — enumerasinya ±4 detik dan hasilnya sama
 * selama keduanya tidak berganti.
 */
export async function vektorDiscBerlaku(): Promise<{ vektor: VektorDisc[]; normaId: string } | null> {
  const def = await cariDefinisiNorma('DISC');
  if (!def) return null;
  const norma = await prisma.normTable.findFirst({
    where: { testDefinitionId: def.id, isActive: true },
    orderBy: [{ version: 'desc' }],
    select: { id: true },
  });
  if (!norma) return null;
  const items = await prisma.testItem.findMany({
    where: { testDefinitionId: def.id, isActive: true },
    orderBy: { itemNumber: 'asc' },
    select: { options: { select: { dimension: true, scoreSets: true } } },
  });
  const kunci = `${norma.id}:${items.length}`;
  const ada = simpananVektor.get(kunci);
  if (ada) return { vektor: ada, normaId: norma.id };
  const lookup = await loadActiveNorm(def.id);
  if (!lookup) return null;
  const vektor = vektorDiscMungkin(items, lookup);
  simpananVektor.clear();
  simpananVektor.set(kunci, vektor);
  return { vektor, normaId: norma.id };
}

// ---------- simpan ----------

export type SimpanTafsir = {
  kode: KodeTafsir;
  isi: IsiTafsir;
  /** `LAYAR` = sunting di layar; server menentukan UBAH_KALIMAT / UBAH_ATURAN dari isinya. */
  asal: AsalTafsir | 'LAYAR';
  alasan: string;
  olehId: string | null;
  /** `undefined` = jangan periksa (terminal); selain itu wajib sama dengan versi berlaku. */
  dariVersiId?: string | null;
  ditinjau?: { nama: string; pada: Date } | null;
  /**
   * Hanya `tafsir:awal`: simpan walau pemeriksa menemukan kalimat kosong —
   * versi awal mencatat keadaan yang SUDAH dipakai hasil, bukan keadaan baru.
   */
  terimaMasalah?: boolean;
};

export async function simpanVersiTafsir(p: SimpanTafsir): Promise<{ id: string; versi: number; asal: AsalTafsir }> {
  const salahAlasan = periksaAlasan(p.alasan);
  if (salahAlasan) throw new TafsirError(salahAlasan, 400);
  if (p.isi.kode !== p.kode) throw new TafsirError('Isi tafsir bukan milik tes ini.', 400);

  const { masalah } = periksaTafsir(p.isi);
  if (masalah.length > 0 && !p.terimaMasalah) {
    throw new TafsirError(`Tafsir belum bisa disimpan — ${masalah.length} masalah.`, 400, masalah);
  }

  const def = await cariDefinisiTes(p.kode);
  if (!def) throw new TafsirError('Definisi test ini belum ada. Jalankan npm run db:seed dulu.', 404);
  const sidik = sidikTafsir(p.isi);

  const aktifSekarang = await prisma.tafsirVersi.findFirst({ where: { testDefinitionId: def.id, aktif: true } });
  const lama = aktifSekarang ? (aktifSekarang.isi as unknown as IsiTafsir) : null;
  if (aktifSekarang && aktifSekarang.sidik === sidik && p.asal !== 'BERKAS_REPO') {
    throw new TafsirError('Isinya sama persis dengan versi yang berlaku — tidak ada yang perlu disimpan.', 400);
  }

  // Aturan DISC yang berubah: kombinasi yang kehilangan profil dan tumpang
  // tindih baru ditolak, juga untuk unggah berkas dan impor terminal.
  let asal: AsalTafsir = p.asal === 'LAYAR' ? 'UBAH_KALIMAT' : p.asal;
  if (p.isi.kode === 'DISC' && lama?.kode === 'DISC') {
    const aturanBerubah = JSON.stringify(lama.aturan) !== JSON.stringify(p.isi.aturan);
    if (aturanBerubah) {
      if (p.asal === 'LAYAR') asal = 'UBAH_ATURAN';
      const v = await vektorDiscBerlaku();
      if (!v) throw new TafsirError('Norma DISC yang berlaku belum ada — perubahan aturan tidak bisa diperiksa.', 409);
      const h = periksaAturanDisc(lama.aturan, p.isi.aturan, v.vektor);
      if (h.masalah.length > 0) throw new TafsirError(`Aturan profil belum bisa disimpan — ${h.masalah.length} masalah.`, 400, h.masalah);
    }
  }

  return prisma.$transaction(
    async (tx) => {
      const aktif = await tx.tafsirVersi.findFirst({
        where: { testDefinitionId: def.id, aktif: true },
        select: { id: true, versi: true },
      });
      if (p.dariVersiId !== undefined && (aktif?.id ?? null) !== p.dariVersiId) {
        throw new TafsirError(
          'Tafsir yang berlaku sudah berganti sejak halaman ini dibuka. Muat ulang halaman, lalu ulangi perubahannya di atas versi terbaru.',
        );
      }
      if ((aktif?.id ?? null) !== (aktifSekarang?.id ?? null)) {
        throw new TafsirError('Tafsir yang berlaku berganti selagi diperiksa. Ulangi.');
      }
      const terakhir = await tx.tafsirVersi.findFirst({
        where: { testDefinitionId: def.id },
        orderBy: { versi: 'desc' },
        select: { versi: true },
      });
      const versi = (terakhir?.versi ?? 0) + 1;
      await tx.tafsirVersi.updateMany({ where: { testDefinitionId: def.id, aktif: true }, data: { aktif: false } });
      const baru = await tx.tafsirVersi.create({
        data: {
          testDefinitionId: def.id,
          versi,
          aktif: true,
          isi: p.isi as unknown as Prisma.InputJsonValue,
          asal,
          alasan: p.alasan.trim(),
          dibuatOlehId: p.olehId,
          dariVersiId: aktif?.id ?? null,
          sidik,
          ditinjauPsikologNama: p.ditinjau?.nama ?? null,
          ditinjauPsikologPada: p.ditinjau?.pada ?? null,
        },
      });
      await catatPengaturan(tx, {
        jenis: 'TAFSIR',
        sasaran: p.kode,
        sebelum: aktif ? { versiId: aktif.id, versi: aktif.versi } : null,
        sesudah: {
          versiId: baru.id,
          versi,
          asal,
          alasan: p.alasan.trim(),
          sidik,
          ditinjau: p.ditinjau ? { nama: p.ditinjau.nama, pada: p.ditinjau.pada.toISOString().slice(0, 10) } : null,
          ...(masalah.length > 0 ? { masalahDiterima: masalah } : {}),
        },
        olehId: p.olehId,
      });
      return { id: baru.id, versi, asal };
    },
    { timeout: 60_000, maxWait: 30_000 },
  );
}

/**
 * Menandai versi norma atau tafsir yang SUDAH ada sebagai "ditinjau psikolog".
 * Isinya tidak berubah, jadi tidak ada versi baru — yang berubah cuma
 * keterangannya, dan perubahan itu dicatat.
 */
export async function tandaiDitinjau(a: {
  jenis: 'NORMA' | 'TAFSIR';
  versiId: string;
  nama: string;
  pada: Date;
  olehId: string;
}) {
  return prisma.$transaction(async (tx) => {
    const data = { ditinjauPsikologNama: a.nama, ditinjauPsikologPada: a.pada };
    const lama =
      a.jenis === 'NORMA'
        ? await tx.normTable.findUnique({ where: { id: a.versiId }, select: { version: true, ditinjauPsikologNama: true, ditinjauPsikologPada: true } })
        : await tx.tafsirVersi.findUnique({ where: { id: a.versiId }, select: { versi: true, ditinjauPsikologNama: true, ditinjauPsikologPada: true } });
    if (!lama) throw new TafsirError('Versi tidak ditemukan.', 404);
    if (a.jenis === 'NORMA') await tx.normTable.update({ where: { id: a.versiId }, data });
    else await tx.tafsirVersi.update({ where: { id: a.versiId }, data });
    await catatPengaturan(tx, {
      jenis: 'DITINJAU_PSIKOLOG',
      sasaran: a.versiId,
      sebelum: { jenis: a.jenis, nama: lama.ditinjauPsikologNama, pada: lama.ditinjauPsikologPada?.toISOString().slice(0, 10) ?? null },
      sesudah: { jenis: a.jenis, nama: a.nama, pada: a.pada.toISOString().slice(0, 10) },
      olehId: a.olehId,
    });
  });
}

/** Seluruh versi tafsir satu definisi tes. Tidak pernah melempar — gagal = daftar kosong. */
export async function daftarTafsir(testDefinitionId: string) {
  return prisma.tafsirVersi
    .findMany({
      where: { testDefinitionId },
      orderBy: { versi: 'desc' },
      select: {
        id: true,
        versi: true,
        aktif: true,
        isi: true,
        asal: true,
        alasan: true,
        sidik: true,
        dibuatOlehId: true,
        dariVersiId: true,
        ditinjauPsikologNama: true,
        ditinjauPsikologPada: true,
        createdAt: true,
        _count: { select: { hasil: true } },
      },
    })
    .catch(() => []);
}

/**
 * Isi tafsir per versi untuk sekumpulan hasil — `null` pada hasil berarti versi
 * PERTAMA tes itu (hasil sebelum tafsir berversi). Hanya Kraepelin & CFIT yang
 * perlu (kalimatnya dibaca saat tampil); PAPI, DISC, Belbin sudah tersalin ke
 * `summary` saat dihitung. Tidak pernah melempar: gagal = bawaan berkas.
 */
export async function tafsirUntukHasil(
  daftar: readonly { tafsirVersiId: string | null; testDefinitionId: string; scoringMethod: string }[],
): Promise<Map<string, IsiTafsir>> {
  const hasil = new Map<string, IsiTafsir>();
  const perlu = daftar.filter((d) => d.scoringMethod === 'KRAEPELIN_GRID_ACCURACY' || d.scoringMethod === 'CFIT_IQ');
  if (perlu.length === 0) return hasil;
  try {
    const ids = [...new Set(perlu.map((d) => d.tafsirVersiId).filter((x): x is string => !!x))];
    const defTanpa = [...new Set(perlu.filter((d) => !d.tafsirVersiId).map((d) => d.testDefinitionId))];
    const [punya, pertama] = await Promise.all([
      ids.length ? prisma.tafsirVersi.findMany({ where: { id: { in: ids } }, select: { id: true, isi: true } }) : [],
      defTanpa.length
        ? prisma.tafsirVersi.findMany({
            where: { testDefinitionId: { in: defTanpa } },
            orderBy: { versi: 'asc' },
            distinct: ['testDefinitionId'],
            select: { testDefinitionId: true, isi: true },
          })
        : [],
    ]);
    for (const v of punya) hasil.set(v.id, v.isi as unknown as IsiTafsir);
    for (const v of pertama) hasil.set(`awal:${v.testDefinitionId}`, v.isi as unknown as IsiTafsir);
  } catch (e) {
    console.warn(`[tafsir] ${e instanceof Error ? e.message : e}`);
  }
  return hasil;
}

/** Kunci peta `tafsirUntukHasil()` untuk satu hasil. */
export function kunciTafsir(d: { tafsirVersiId: string | null; testDefinitionId: string }): string {
  return d.tafsirVersiId ?? `awal:${d.testDefinitionId}`;
}
