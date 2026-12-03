import { prisma } from './prisma';
import { muatSatu } from './pengaturan-db';
import { bacaTabSatuLamaran } from './hitung-tab';
import { masihBerjalan, type TabLamaran } from './tahap';
import { BAGIAN_INTERVIEW, tautanIkutProsesHidup, tautanMasihHidup } from './hasil-user';
import {
  penilaianBerubah,
  penilaianTerkunci,
  penilaianDibuka,
  PESAN_PENILAIAN_BELUM_DIBUKA,
  sebabPenilaianTerkunci,
  sejakRekomendasi,
  tandaTidakHadir,
  type RekomendasiInterview,
} from './penilaian-interview';

/**
 * Lembar Kandidat (Oktober 2026) — bagian yang menyentuh database. Aturannya
 * murni di `hasil-user.ts` (masa berlaku) dan `penilaian-interview.ts`
 * (isian, kunci, keterlihatan).
 *
 * Berkas ini dibaca halaman /u (jalur tanpa login): select-nya sempit dan
 * TIDAK PERNAH memuat kontak kandidat, catatan HRD, atau kode alasan (aturan E).
 */

/**
 * Keadaan proses kandidat untuk masa berlaku tautan "ikut proses": masih
 * berjalan, atau sudah keluar dan sejak kapan. Jam keluar = kejadian riwayat
 * tahap terakhir lamaran itu (riwayat ditulis di transaksi setiap aksi).
 * Sesi tanpa lamaran (dibuat dari halaman Kandidat) dianggap berjalan — yang
 * membatasinya `expiresAt` sebagai batas luar.
 */
export async function keadaanProsesSesi(
  sessionId: string,
  sekarang = new Date(),
): Promise<{ berjalan: boolean; keluarPada: Date | null }> {
  const lamaran = await prisma.application.findFirst({
    where: { testSessionId: sessionId },
    select: { id: true, keluarPada: true, cadanganPada: true, handledAt: true, receivedAt: true },
  });
  if (!lamaran) return { berjalan: true, keluarPada: null };
  const tab = await bacaTabSatuLamaran(lamaran.id, sekarang);
  if (!tab || masihBerjalan(tab.tab)) return { berjalan: true, keluarPada: null };
  const terakhir = await prisma.riwayatTahap.findFirst({
    where: { applicationId: lamaran.id },
    orderBy: { terjadiPada: 'desc' },
    select: { terjadiPada: true },
  });
  // BUG-020: lamaran lama yang keluar SEBELUM riwayat tahap ada tidak punya
  // baris riwayat; dulu keluarPada = null dibaca "baru keluar sekarang" setiap
  // kali dibuka — tautannya hidup selamanya. Jatuh ke jam yang tercatat di
  // lamarannya sendiri: keluar / dicadangkan / terakhir ditangani / diterima.
  return {
    berjalan: false,
    keluarPada: terakhir?.terjadiPada ?? lamaran.keluarPada ?? lamaran.cadanganPada ?? lamaran.handledAt ?? lamaran.receivedAt,
  };
}

/**
 * SATU gerbang /u untuk halaman DAN route penilaian: tautan hidup menurut
 * aturan lama (`tautanMasihHidup` — dicabut, `expiresAt`), user peminta masih
 * aktif, dan — untuk tautan "ikut proses" — proses kandidat masih berjalan
 * atau belum lewat N hari sejak keluar (T7; N = Pengaturan → Batas waktu, bawaan 3).
 */
export async function tautanLembarHidup(
  tautan: {
    revokedAt: Date | null;
    expiresAt: Date;
    firstAccessAt: Date | null;
    berlakuIkutProses: boolean;
    testSessionId: string;
    positionUser: { isActive: boolean };
  },
  sekarang = new Date(),
): Promise<boolean> {
  if (!tautanMasihHidup(tautan, sekarang) || !tautan.positionUser.isActive) return false;
  if (!tautan.berlakuIkutProses) return true;
  const [proses, batas] = await Promise.all([keadaanProsesSesi(tautan.testSessionId, sekarang), muatSatu('BATAS_WAKTU')]);
  return tautanIkutProsesHidup({ ...proses, sekarang, hariSesudah: batas.lembarSesudahKeluar });
}

/**
 * Kunci penilaian satu sesi (9j, jawaban benturan 6) — SATU pembaca untuk route
 * penyimpan /u, halaman /u, dan tab Penilaian interview HRD: hasil wawancara
 * yang dicatat HRD ATAU kandidat sudah diputuskan keluar dari tab Interview
 * (Offering, Tidak lolos, Cadangan, Mengundurkan diri). Tab dibaca
 * `bacaTabSatuLamaran()` — aturan corong yang sama dengan tabel.
 */
export async function kunciPenilaianSesi(
  sessionId: string,
  sekarang = new Date(),
): Promise<{ terkunci: boolean; sebab: string | null; hasilHrd: string | null; tab: TabLamaran | null }> {
  const [hasilHrd, lamaran] = await Promise.all([
    hasilHrdSesi(sessionId),
    prisma.application.findFirst({ where: { testSessionId: sessionId }, select: { id: true } }),
  ]);
  const tab = lamaran ? ((await bacaTabSatuLamaran(lamaran.id, sekarang))?.tab ?? null) : null;
  return {
    terkunci: penilaianTerkunci(hasilHrd, tab),
    sebab: sebabPenilaianTerkunci(hasilHrd, tab),
    hasilHrd,
    tab,
  };
}

/** Hasil wawancara yang dicatat HRD — dipakai untuk mengunci penilaian. Tanpa catatannya. */
export async function hasilHrdSesi(sessionId: string): Promise<string | null> {
  const p = await prisma.hiringProgress.findUnique({
    where: { testSessionId: sessionId },
    select: { interviewOutcome: true },
  });
  return p?.interviewOutcome ?? null;
}

export type PenilaiTampil = {
  tautanId: string;
  nama: string;
  jabatan: string | null;
  dicabut: boolean;
  penilaian: {
    rekomendasi: RekomendasiInterview;
    catatan: string;
    dikirimPada: string;
    diubahPada: string;
    /** Berapa kali penilaian ini diubah sesudah dikirim ("diubah N×", papan 4). */
    diubah: number;
  } | null;
};

/**
 * Seluruh penilai satu sesi (tautan berpenanda penilai) beserta penilaiannya.
 * Tautan yang dicabut tetap ikut kalau penilaiannya sudah ada — penilaian yang
 * sudah diisi tetap tersimpan. Begitu juga tautan yang PENANDANYA hilang (B5/B6,
 * audit 4 November 2026): penilaian yang sudah masuk tidak boleh hilang dari
 * layar HRD hanya karena kolom `bagian` ditulis ulang.
 */
export async function penilaiSesi(sessionId: string): Promise<PenilaiTampil[]> {
  const baris = await prisma.resultLink.findMany({
    where: { testSessionId: sessionId, OR: [{ bagian: { has: BAGIAN_INTERVIEW } }, { penilaian: { isNot: null } }] },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      nama: true,
      revokedAt: true,
      positionUser: { select: { nama: true, peran: true } },
      penilaian: {
        select: { rekomendasi: true, catatan: true, dikirimPada: true, diubahPada: true, _count: { select: { riwayat: true } } },
      },
    },
  });
  return baris
    .filter((b) => !b.revokedAt || b.penilaian)
    .map((b) => ({
      tautanId: b.id,
      nama: b.positionUser.nama ?? b.nama,
      jabatan: b.positionUser.peran,
      dicabut: Boolean(b.revokedAt),
      penilaian: b.penilaian
        ? {
            rekomendasi: b.penilaian.rekomendasi as RekomendasiInterview,
            catatan: b.penilaian.catatan,
            dikirimPada: b.penilaian.dikirimPada.toISOString(),
            diubahPada: b.penilaian.diubahPada.toISOString(),
            diubah: b.penilaian._count.riwayat,
          }
        : null,
    }));
}

export class PenilaianError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}

/**
 * Menyimpan penilaian satu penilai. Yang pertama = baris baru; berikutnya =
 * perbarui + satu baris riwayat (nilai lama → baru) yang ditandai "berubah"
 * di layar HRD sampai ada yang menandainya dilihat. Kiriman yang isinya sama
 * persis tidak meninggalkan riwayat.
 *
 * Kunci diperiksa DI DALAM transaksi: HRD yang mencatat hasil akhir sesaat
 * sebelumnya menutup penilaian, walau halaman penilai masih terbuka.
 */
export async function simpanPenilaian(args: {
  resultLinkId: string;
  sessionId: string;
  positionUserId: string;
  rekomendasi: RekomendasiInterview;
  catatan: string;
}): Promise<{ berubah: boolean }> {
  const catatan = args.catatan.trim();
  return prisma.$transaction(async (tx) => {
    // BUG-020: dua simpanan PERTAMA serentak sama-sama tidak menemukan baris
    // lalu sama-sama create — yang kedua P2002 → 500 di halaman penilai. Baris
    // tautannya dikunci dulu, jadi keduanya bergiliran dan yang kedua menjadi
    // perubahan biasa.
    await tx.$queryRaw`SELECT id FROM result_links WHERE id = ${args.resultLinkId} FOR UPDATE`;
    const hasil = await tx.hiringProgress.findUnique({
      where: { testSessionId: args.sessionId },
      select: { interviewOutcome: true },
    });
    // 9j (jawaban benturan 6): keputusan yang memindahkan kandidat keluar dari
    // tab Interview juga mengunci — "Tidak lolos" & "Cadangkan" tidak mencatat
    // hasil wawancara. Tab dibaca aturan corong yang sama dengan tabel.
    const lamaran = await tx.application.findFirst({ where: { testSessionId: args.sessionId }, select: { id: true } });
    const tab = lamaran ? ((await bacaTabSatuLamaran(lamaran.id))?.tab ?? null) : null;
    if (penilaianTerkunci(hasil?.interviewOutcome, tab)) {
      throw new PenilaianError('Penilaian sudah ditutup karena tim rekrutmen sudah memutuskan kelanjutan kandidat ini.');
    }
    // T013: baru terbuka setelah jam mulai interview (jadwal terkini, di dalam transaksi).
    const jadwal = await tx.testSession.findUnique({ where: { id: args.sessionId }, select: { interviewAt: true } });
    if (!penilaianDibuka(jadwal?.interviewAt ?? null, new Date())) {
      throw new PenilaianError(PESAN_PENILAIAN_BELUM_DIBUKA);
    }
    const lama = await tx.penilaianInterview.findUnique({
      where: { resultLinkId: args.resultLinkId },
      select: { id: true, rekomendasi: true, catatan: true },
    });
    if (!lama) {
      await tx.penilaianInterview.create({
        data: {
          resultLinkId: args.resultLinkId,
          testSessionId: args.sessionId,
          positionUserId: args.positionUserId,
          rekomendasi: args.rekomendasi,
          catatan,
        },
      });
      return { berubah: false };
    }
    if (!penilaianBerubah(lama, { rekomendasi: args.rekomendasi, catatan })) return { berubah: false };
    await tx.penilaianInterview.update({
      where: { id: lama.id },
      data: { rekomendasi: args.rekomendasi, catatan, diubahPada: new Date() },
    });
    await tx.penilaianInterviewRiwayat.create({
      data: {
        penilaianId: lama.id,
        rekomendasiLama: lama.rekomendasi,
        rekomendasiBaru: args.rekomendasi,
        catatanLama: lama.catatan,
        catatanBaru: catatan,
      },
    });
    return { berubah: true };
  });
}

export type PerubahanPenilaian = {
  id: string;
  nama: string;
  rekomendasiLama: RekomendasiInterview;
  rekomendasiBaru: RekomendasiInterview;
  catatanLama: string;
  catatanBaru: string;
  pada: string;
};

/** Perubahan penilaian yang belum ditandai dilihat HRD — HRD saja, tidak pernah /u. */
export async function perubahanBelumDilihat(sessionId: string): Promise<PerubahanPenilaian[]> {
  const baris = await prisma.penilaianInterviewRiwayat.findMany({
    where: { dilihatPada: null, penilaian: { testSessionId: sessionId } },
    orderBy: { pada: 'asc' },
    select: {
      id: true,
      rekomendasiLama: true,
      rekomendasiBaru: true,
      catatanLama: true,
      catatanBaru: true,
      pada: true,
      penilaian: { select: { resultLink: { select: { nama: true, positionUser: { select: { nama: true } } } } } },
    },
  });
  return baris.map((b) => ({
    id: b.id,
    nama: b.penilaian.resultLink.positionUser.nama ?? b.penilaian.resultLink.nama,
    rekomendasiLama: b.rekomendasiLama as RekomendasiInterview,
    rekomendasiBaru: b.rekomendasiBaru as RekomendasiInterview,
    catatanLama: b.catatanLama,
    catatanBaru: b.catatanBaru,
    pada: b.pada.toISOString(),
  }));
}

/** "Tandai sudah dilihat" — berlaku untuk semua HRD, mencatat siapa yang menandai. */
export async function tandaiPenilaianDilihat(sessionId: string, olehId: string): Promise<number> {
  const r = await prisma.penilaianInterviewRiwayat.updateMany({
    where: { dilihatPada: null, penilaian: { testSessionId: sessionId } },
    data: { dilihatPada: new Date(), dilihatOlehId: olehId },
  });
  return r.count;
}

/**
 * Ringkasan penilaian per sesi untuk baris Progress rekrutmen: berapa penilai,
 * berapa yang mengisi, ada perubahan yang belum dilihat. Satu kueri untuk
 * banyak sesi — hanya sesi di halaman yang sedang tampil.
 */
export async function ringkasPenilaianSesi(
  sessionIds: readonly string[],
): Promise<Map<string, { isi: number; total: number; berubah: number; olehBerubah: string[] }>> {
  const peta = new Map<string, { isi: number; total: number; berubah: number; olehBerubah: string[] }>();
  if (sessionIds.length === 0) return peta;
  try {
    const baris = await prisma.resultLink.findMany({
      // Saringan yang SAMA dengan `penilaiSesi()` — "N dari M" di baris tabel
      // dan daftar di Tinjau hasil tidak boleh berselisih.
      where: { testSessionId: { in: [...sessionIds] }, OR: [{ bagian: { has: BAGIAN_INTERVIEW } }, { penilaian: { isNot: null } }] },
      select: {
        testSessionId: true,
        revokedAt: true,
        nama: true,
        penilaian: { select: { riwayat: { where: { dilihatPada: null }, select: { id: true } } } },
      },
    });
    for (const b of baris) {
      if (b.revokedAt && !b.penilaian) continue;
      const r = peta.get(b.testSessionId) ?? { isi: 0, total: 0, berubah: 0, olehBerubah: [] };
      r.total += 1;
      if (b.penilaian) r.isi += 1;
      r.berubah += b.penilaian?.riwayat.length ?? 0;
      // T101: SIAPA yang mengubah, untuk keterangan yang terbaca di baris.
      if ((b.penilaian?.riwayat.length ?? 0) > 0) r.olehBerubah.push(b.nama);
      peta.set(b.testSessionId, r);
    }
  } catch (e) {
    // Fitur tambahan: kegagalan (mis. migrasi belum jalan) tidak boleh mematikan Progress rekrutmen.
    console.error('[lembar-kandidat] ringkasan penilaian gagal dibaca:', e);
  }
  return peta;
}

/**
 * SIAPA yang menandai tidak hadir, per sesi — keterangan "ditandai {nama}" di
 * baris tab Interview (9j). Aturan tandanya SATU, `tandaTidakHadir()`; yang di
 * sini cuma mencari namanya (HRD dari `hrd_users`, penilai dari
 * `position_users`). Sesi tanpa tanda tidak masuk peta. Tidak pernah melempar.
 */
export async function namaTidakHadirSesi(sessionIds: readonly string[]): Promise<Map<string, string>> {
  const peta = new Map<string, string>();
  if (sessionIds.length === 0) return peta;
  try {
    const sesi = await prisma.testSession.findMany({
      where: { id: { in: [...sessionIds] } },
      select: {
        id: true,
        tidakHadirPada: true,
        tidakHadirOlehId: true,
        tidakHadirDihapusPada: true,
        penilaianInterview: {
          where: { rekomendasi: 'NO_SHOW' },
          select: {
            positionUserId: true,
            rekomendasi: true,
            dikirimPada: true,
            riwayat: { where: { rekomendasiBaru: 'NO_SHOW' }, select: { rekomendasiLama: true, rekomendasiBaru: true, pada: true } },
          },
        },
      },
    });
    const idUser = [...new Set(sesi.flatMap((s) => s.penilaianInterview.map((p) => p.positionUserId)))];
    const idHrd = [...new Set(sesi.map((s) => s.tidakHadirOlehId).filter((x): x is string => Boolean(x)))];
    const [users, hrd] = await Promise.all([
      idUser.length ? prisma.positionUser.findMany({ where: { id: { in: idUser } }, select: { id: true, nama: true } }) : [],
      idHrd.length ? prisma.hrdUser.findMany({ where: { id: { in: idHrd } }, select: { id: true, name: true } }) : [],
    ]);
    const namaUser = new Map(users.map((u) => [u.id, u.nama]));
    const namaHrd = new Map(hrd.map((u) => [u.id, u.name]));
    for (const s of sesi) {
      const t = tandaTidakHadir(
        s,
        s.penilaianInterview.map((p) => ({
          nama: namaUser.get(p.positionUserId) ?? 'penilai',
          rekomendasi: p.rekomendasi,
          sejak: sejakRekomendasi(p.rekomendasi, p.dikirimPada, p.riwayat),
        })),
      );
      if (!t) continue;
      peta.set(s.id, t.sumber === 'HRD' ? ((t.olehId && namaHrd.get(t.olehId)) || 'HRD') : t.nama);
    }
  } catch (e) {
    console.error('[lembar-kandidat] tanda tidak hadir gagal dibaca:', e);
  }
  return peta;
}
