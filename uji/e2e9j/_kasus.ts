/**
 * Pembantu supaya setiap kasus E2E berdiri sendiri (6 November 2026): tidak bergantung pada
 * sisa jatah staging, dan membuat lowongan & kandidatnya sendiri ("UJI-E2E — <kode kasus> …").
 *
 * Hanya ada di skrip uji, tidak pernah di kode aplikasi.
 */
import { aksiLowongan, type Hrd } from '../bantu/uji';
import { PRODUKSI_REF, refSupabase } from '../../src/lib/lingkungan';
import { jatahEmailHabis } from '../../src/lib/kiriman';
import { buatLowongan, formPrescreening, tambahUser } from '../f1f2/bantu';
import { prisma, surel, type LowonganE2E } from './_e2e';

export const PENANDA_JATAH = 'UJI-E2E-JATAH';

/** Menolak apa pun selain database staging — dipanggil sebelum setiap penulisan di berkas ini. */
async function pastikanStagingUji() {
  const ref = refSupabase(process.env.DATABASE_URL);
  if (process.env.APP_LINGKUNGAN !== 'staging' || !ref || ref === PRODUKSI_REF || ref !== process.env.STAGING_PROJECT_REF) {
    throw new Error(`Bukan database staging (${ref}). Pembantu jatah uji ditolak.`);
  }
  const penanda = await prisma.catatanPengaturan.findFirst({ where: { jenis: 'PENANDA_STAGING' }, select: { id: true } });
  if (!penanda) throw new Error('Database tanpa penanda staging. Pembantu jatah uji ditolak.');
}

/**
 * Mengosongkan hitungan jatah sebelum setiap kasus: baris surat ber-penerima @contoh.test yang
 * dihitung jatah dibuang. Baris tertahan (`sebab = JATAH`) tidak dihitung, jadi dibiarkan.
 */
export async function kosongkanJatahUji() {
  await pastikanStagingUji();
  const batas = new Date(Date.now() - 2 * 3600_000);
  await prisma.mailDelivery.deleteMany({
    where: {
      terakhirDicoba: { gte: batas },
      tujuan: { endsWith: '@contoh.test', mode: 'insensitive' },
      OR: [{ sebab: null }, { sebab: { not: 'JATAH' } }],
    },
  });
  const sisa = await jatahEmailHabis('X');
  if (sisa) throw new Error(`Jatah staging masih habis sesudah dikosongkan (ada surat ke luar @contoh.test): ${sisa.alasan}`);
}

/** Kasus G: membuat sisa jatah 0 dengan 150 baris penanda. */
export async function isiJatahUji() {
  await pastikanStagingUji();
  const stempel = Date.now();
  await prisma.mailDelivery.createMany({
    data: Array.from({ length: 150 }, (_, i) => ({
      kunci: `${PENANDA_JATAH}:${stempel}:${i}`,
      jenis: 'UNDANGAN_TEST' as const,
      tujuan: 'uji-e2e.jatah@contoh.test',
      status: 'TERKIRIM' as const,
    })),
  });
}

export async function buangJatahUji() {
  await pastikanStagingUji();
  await prisma.mailDelivery.deleteMany({ where: { kunci: { startsWith: PENANDA_JATAH } } });
}

export type JenisLowongan = 'L1' | 'L2' | 'L3' | 'L4';
const OPSI: Record<JenisLowongan, { nama: string; tes: string[]; mode?: 'APLIKASI' | 'WHATSAPP'; form?: boolean; template?: boolean; ujian: boolean; sowUrl?: string }> = {
  L1: { nama: 'Form+Psikotes+Teknis', tes: ['PAPI'], mode: 'APLIKASI', form: true, ujian: true },
  // Template contoh memakai {{sow}}: tanpa tautan SoW, `cek:konsistensi` menandai lowongannya.
  L2: { nama: 'WA+Psikotes', tes: ['PAPI'], mode: 'WHATSAPP', template: true, ujian: false, sowUrl: 'https://contoh.test/sow' },
  L3: { nama: 'Teknis saja', tes: [], ujian: true },
  L4: { nama: 'Tanpa tes', tes: [], ujian: false },
};

/** Lowongan milik satu kasus: 2 penilai + 1 "hanya menerima hasil". */
export async function lowonganKasus(admin: Hrd, kode: string, jenis: JenisLowongan): Promise<LowonganE2E> {
  const o = OPSI[jenis];
  const L = await buatLowongan(admin, { ...o, nama: `${kode} ${o.nama}` });
  if (o.ujian) {
    const f = await prisma.screeningForm.findFirstOrThrow({ where: { peran: 'UJIAN', akarId: null, arsipPada: null }, select: { id: true } });
    await aksiLowongan(admin.api, L.id, {
      action: 'SCREENING',
      naskahId: null,
      formIds: [],
      ujianIds: [f.id],
      prescreeningIds: o.form ? [await formPrescreening(admin)] : [],
      modePrescreening: o.mode ?? 'WHATSAPP',
    });
  }
  const p1 = await tambahUser(admin, L.id, 'Penilai Satu', surel('penilai1'), { ikutInterview: true, terimaPsikotes: true, terimaUjian: true, terimaPrescreening: true });
  const p2 = await tambahUser(admin, L.id, 'Penilai Dua', surel('penilai2'), { ikutInterview: true, terimaPsikotes: true, terimaUjian: true });
  const h = await tambahUser(admin, L.id, 'Hanya Hasil', surel('hasil'), { ikutInterview: false, terimaPsikotes: true, terimaUjian: true });
  return { id: L.id, nama: L.nama, posisi: L.posisi, penilai: [p1.email, p2.email], hasilSaja: h.email, userIds: [p1.id, p2.id, h.id] };
}
