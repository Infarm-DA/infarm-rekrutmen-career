import { ApplicationStatus, type Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { bacaCorongRingkas, bacaTabSatuLamaran, KOTAK_MASUK, ringkasTabCorong } from './hitung-tab';
import { ringkasSemuaLowongan } from './screening-paket';
import { idLamaranCocok } from './cari-lamaran-db';
import type { KataCari } from './cari-lamaran';
import { sebutanLowongan } from './lowongan';
import { namaPengguna } from './catatan-pengaturan';
import type { KeadaanBaris, TabLamaran } from './tahap';

/**
 * Tab "Pipeline" halaman Kandidat (23 November 2026, referensi "Mockup Alur
 * Rekrutmen HRD" yang disetujui pemilik — mockup D-02).
 *
 * BACA SAJA. Tab tiap lamaran = `ringkasTabCorong()` + kotak masuk, aturan yang
 * SAMA dengan Progress rekrutmen — tidak ada aturan tab kedua. Tindakan atas
 * kandidat tetap di Progress rekrutmen; rincian di sini menautkan ke sana.
 */

/** Tahap perjalanan, urut kartu "Alur rekrutmen". */
export const TAHAP_PIPELINE = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'INTERVIEW', 'OFFERING', 'BERGABUNG'] as const;
/** Kelompok tertutup di bawah kartu tahap. */
export const TERTUTUP_PIPELINE = ['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI', 'CADANGAN'] as const;
export type TahapPipeline = (typeof TAHAP_PIPELINE)[number] | (typeof TERTUTUP_PIPELINE)[number];

/** `TES_TEKNIS` (alur lama) dilebur ke kartu Psikotes & tes teknis — tabnya di Progress pun begitu (9i). */
function kartuDari(tab: TabLamaran): TahapPipeline {
  return tab === 'TES_TEKNIS' ? 'PSIKOTES' : (tab as TahapPipeline);
}

export type BarisPipeline = {
  id: string;
  nama: string | null;
  email: string;
  lowongan: string | null;
  sumber: string;
  tahap: TahapPipeline;
  tab: TabLamaran;
  keadaan: KeadaanBaris | null;
};

export type HasilPipeline = {
  jumlah: Record<TahapPipeline, number>;
  /** Yang menunggu HRD per kartu — sumber yang sama dengan titik hijau tab Progress. */
  perluTinjau: Record<TahapPipeline, number>;
  baris: BarisPipeline[];
  /** Jumlah baris yang cocok (sebelum dipotong `batas`). */
  cocok: number;
};

const kosong = (): Record<TahapPipeline, number> =>
  Object.fromEntries([...TAHAP_PIPELINE, ...TERTUTUP_PIPELINE].map((t) => [t, 0])) as Record<TahapPipeline, number>;

export async function bacaPipeline(opsi: {
  where: Prisma.ApplicationWhereInput;
  /** null = semua tahap perjalanan (bawaan). */
  tahap: TahapPipeline | null;
  /**
   * `tahap` null + `semua` = SELURUH tahap, termasuk Tidak lolos, Mengundurkan diri,
   * Cadangan (review lanjutan 2 Des 2026, #6: saat mencari). Tanpa `semua`: perjalanan saja.
   */
  semua?: boolean;
  cari: KataCari | null;
  batas: number;
  sekarang?: Date;
}): Promise<HasilPipeline> {
  const sekarang = opsi.sekarang ?? new Date();
  const [corong, kotak, lowongan] = await Promise.all([
    bacaCorongRingkas(opsi.where),
    prisma.application.findMany({
      where: { ...KOTAK_MASUK, ...opsi.where },
      orderBy: { receivedAt: 'desc' },
      select: { id: true, status: true },
    }),
    ringkasSemuaLowongan(),
  ]);
  const ringkas = ringkasTabCorong(corong, new Map(lowongan.map((l) => [l.id, l.memakai])), sekarang);

  // id → tab & keadaan. Kotak masuk: NEW = Inbox, IGNORED = Tidak lolos (sama dengan Progress).
  const tabPer = new Map<string, TabLamaran>();
  const keadaanPer = new Map<string, KeadaanBaris>();
  const urut: string[] = [];
  const tabs = Object.keys(ringkas.idPerTab) as TabLamaran[];
  for (const tab of tabs) for (const id of ringkas.idPerTab[tab]) tabPer.set(id, tab);
  for (const tab of tabs)
    for (const [k, ids] of Object.entries(ringkas.idPerKeadaan[tab] ?? {}))
      for (const id of ids ?? []) keadaanPer.set(id, k as KeadaanBaris);
  for (const k of kotak) tabPer.set(k.id, k.status === ApplicationStatus.NEW ? 'BELUM_SCREENING' : 'TIDAK_LOLOS');

  const jumlah = kosong();
  const perluTinjau = kosong();
  for (const [, tab] of tabPer) jumlah[kartuDari(tab)]++;
  for (const tab of tabs) perluTinjau[kartuDari(tab)] += ringkas.perluTinjau[tab] ?? 0;

  // Urutan daftar: per kartu tahap (urut alur), di dalamnya urutan Progress (yang menuntut tindakan dulu).
  const urutKartu = opsi.tahap ? [opsi.tahap] : opsi.semua ? [...TAHAP_PIPELINE, ...TERTUTUP_PIPELINE] : [...TAHAP_PIPELINE];
  for (const kartu of urutKartu) {
    const tabKartu = kartu === 'PSIKOTES' ? (['PSIKOTES', 'TES_TEKNIS'] as TabLamaran[]) : [kartu as TabLamaran];
    for (const tab of tabKartu) urut.push(...(ringkas.idPerTab[tab] ?? []));
    for (const k of kotak) {
      const t = tabPer.get(k.id);
      if (t && tabKartu.includes(t)) urut.push(k.id);
    }
  }

  const cocokCari = opsi.cari ? new Set(await idLamaranCocok(opsi.cari)) : null;
  const tersaring = cocokCari ? urut.filter((id) => cocokCari.has(id)) : urut;
  const potong = tersaring.slice(0, opsi.batas);
  const rows = potong.length
    ? await prisma.application.findMany({
        where: { id: { in: potong } },
        select: {
          id: true, applicantName: true, applicantEmail: true, source: true,
          position: { select: { name: true, jabatan: true, posisi: true } },
        },
      })
    : [];
  const per = new Map(rows.map((r) => [r.id, r]));
  const baris: BarisPipeline[] = potong.flatMap((id) => {
    const r = per.get(id);
    if (!r) return [];
    const tab = tabPer.get(id) ?? 'BELUM_SCREENING';
    return [{
      id, nama: r.applicantName, email: r.applicantEmail, sumber: r.source,
      lowongan: r.position ? sebutanLowongan(r.position) : null,
      tab, tahap: kartuDari(tab), keadaan: keadaanPer.get(id) ?? null,
    }];
  });
  return { jumlah, perluTinjau, baris, cocok: tersaring.length };
}

export type RincianPipeline = {
  id: string;
  nama: string | null;
  email: string;
  telepon: string | null;
  sumber: string;
  sumberLain: string | null;
  lowongan: string | null;
  diterima: string;
  tab: TabLamaran;
  keadaan: KeadaanBaris | null;
  lampiran: { id: string; nama: string }[];
  tes: { selesai: number; total: number } | null;
  /**
   * Terbaru dulu. `oleh` = nama HRD pelakunya (27 November 2026, keputusan pemilik:
   * 9d hanya melarang ANGKA per HRD); null untuk kandidat/sistem, baris "perkiraan",
   * dan akun terhapus — layar menulisnya lewat `tulisOleh()`.
   */
  riwayat: { keadaan: string; asal: string | null; tujuan: string | null; pada: string; olehHrd: boolean; oleh: string | null }[];
};

export async function bacaRincianPipeline(id: string, sekarang = new Date()): Promise<RincianPipeline | null> {
  const a = await prisma.application.findUnique({
    where: { id },
    select: {
      id: true, applicantName: true, applicantEmail: true, phone: true, source: true, sourceLain: true, receivedAt: true,
      position: { select: { name: true, jabatan: true, posisi: true } },
      attachments: { select: { id: true, filename: true } },
      testSession: { select: { attempts: { select: { status: true } } } },
      // Jam "kandidat menjawab" yang DIKETIK HRD (baris `menjawab` ber-`oleh`, data lama dari
      // pop-up yang dibuang 9g) disembunyikan — saringan yang sama dengan garis waktu Detail
      // kandidat (`api/hrd/lamaran/[id]/riwayat`).
      riwayat: {
        where: { NOT: { keadaan: 'menjawab', olehId: { not: null } } },
        orderBy: { terjadiPada: 'desc' },
        select: { keadaan: true, tahapAsal: true, tahapTujuan: true, terjadiPada: true, olehId: true, sumber: true },
      },
    },
  });
  if (!a) return null;
  const t = await bacaTabSatuLamaran(id, sekarang).catch(() => null);
  const attempts = a.testSession?.attempts ?? [];
  const namaHrd = await namaPengguna(a.riwayat.map((r) => (r.sumber === 'perkiraan' ? null : r.olehId)));
  return {
    id: a.id, nama: a.applicantName, email: a.applicantEmail, telepon: a.phone, sumber: a.source, sumberLain: a.sourceLain,
    lowongan: a.position ? sebutanLowongan(a.position) : null, diterima: a.receivedAt.toISOString(),
    tab: t?.tab ?? 'BELUM_SCREENING', keadaan: t?.keadaan ?? null,
    lampiran: a.attachments.map((x) => ({ id: x.id, nama: x.filename })),
    tes: attempts.length
      ? { selesai: attempts.filter((x) => x.status !== 'NOT_STARTED' && x.status !== 'IN_PROGRESS').length, total: attempts.length }
      : null,
    riwayat: a.riwayat.map((r) => ({
      keadaan: r.keadaan,
      asal: r.tahapAsal,
      tujuan: r.tahapTujuan,
      pada: r.terjadiPada.toISOString(),
      olehHrd: r.olehId !== null,
      oleh: r.sumber !== 'perkiraan' && r.olehId ? (namaHrd.get(r.olehId) ?? null) : null,
    })),
  };
}
