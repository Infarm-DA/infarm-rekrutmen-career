import { prisma } from './prisma';
import {
  BATAS_GAMBAR_GAGAL,
  BATAS_PERANGKAT_GANDA,
  bacaIdPerangkat,
  idDariCatatan,
  kalimatGambarGagal,
  kalimatPerangkatGanda,
  nomorDariCatatan,
} from './perangkat-ganda';

/**
 * Penyimpan catatan perangkat (A1 & A7, 20 November 2026) — HANYA SERVER.
 * Aturan & kalimatnya di `perangkat-ganda.ts`.
 *
 * Ditulis langsung lewat `prisma.catatanPengaturan.create`, bukan
 * `catatPengaturan()`: jenisnya baru (`PERANGKAT_PERTAMA`, `PERANGKAT_GANDA`,
 * `GAMBAR_CFIT_GAGAL`) dan kolomnya memang teks — tidak perlu migrasi.
 *
 * Tidak ada fungsi di sini yang melempar: catatan ini keterangan, dan
 * penyimpanan jawaban kandidat tidak boleh gagal karenanya.
 */

/**
 * Perangkat pertama per attempt, di memori instans. Aman disimpan: begitu
 * tercatat, perangkat pertama tidak pernah berubah. Inilah yang membuat
 * pemeriksaan per jawaban tidak menambah kueri sesudah jawaban pertama.
 */
const pertamaCache = new Map<string, string>();
/** Pasangan attempt|perangkat lain yang sudah dicatat instans ini. */
const gandaCache = new Set<string>();
const BATAS_CACHE = 5_000;

function ingat(attemptId: string, id: string) {
  if (pertamaCache.size >= BATAS_CACHE) pertamaCache.clear();
  pertamaCache.set(attemptId, id);
}

async function perangkatPertama(attemptId: string, id: string): Promise<string> {
  const ada = pertamaCache.get(attemptId);
  if (ada) return ada;
  const sasaran = `attempt:${attemptId}`;
  const cari = () =>
    prisma.catatanPengaturan.findFirst({
      where: { jenis: 'PERANGKAT_PERTAMA', sasaran },
      orderBy: { createdAt: 'asc' },
      select: { sesudah: true },
    });
  let pertama = idDariCatatan((await cari())?.sesudah);
  if (!pertama) {
    await prisma.catatanPengaturan.create({
      data: { jenis: 'PERANGKAT_PERTAMA', sasaran, sesudah: { perangkat: id }, olehId: null },
    });
    // Dua perangkat yang mulai bersamaan bisa sama-sama menulis; yang PALING
    // AWAL menang, yang lain terbaca perangkat lain pada kiriman berikutnya.
    pertama = idDariCatatan((await cari())?.sesudah) ?? id;
  }
  ingat(attemptId, pertama);
  return pertama;
}

/**
 * `true` = id ini BUKAN perangkat pertama attempt itu (dan sudah dicatat untuk
 * HRD). Tanpa id, atau sesi simulasi: selalu `false`. Dipanggil hanya saat
 * attempt terbuka.
 */
export async function periksaPerangkat(attemptId: string, idMentah: string | null, simulasi = false): Promise<boolean> {
  const id = bacaIdPerangkat(idMentah);
  if (!id || simulasi) return false;
  try {
    const pertama = await perangkatPertama(attemptId, id);
    if (pertama === id) return false;
    const kunci = `${attemptId}|${id}`;
    if (!gandaCache.has(kunci)) {
      const sasaran = `attempt:${attemptId}`;
      const daftar = await prisma.catatanPengaturan.findMany({
        where: { jenis: 'PERANGKAT_GANDA', sasaran },
        select: { sesudah: true },
      });
      const sudah = daftar.some((c) => idDariCatatan(c.sesudah) === id);
      if (!sudah && daftar.length < BATAS_PERANGKAT_GANDA) {
        await prisma.catatanPengaturan.create({
          data: { jenis: 'PERANGKAT_GANDA', sasaran, sesudah: { perangkat: id }, olehId: null },
        });
      }
      if (gandaCache.size >= BATAS_CACHE) gandaCache.clear();
      gandaCache.add(kunci);
    }
    return true;
  } catch (e) {
    console.error('[perangkat] gagal memeriksa perangkat:', e);
    return false;
  }
}

/** Gambar soal CFIT tidak termuat di perangkat kandidat — sekali per nomor. */
export async function catatGambarGagal(attemptId: string, nomor: number): Promise<void> {
  try {
    const sasaran = `attempt:${attemptId}`;
    const daftar = await prisma.catatanPengaturan.findMany({
      where: { jenis: 'GAMBAR_CFIT_GAGAL', sasaran },
      select: { sesudah: true },
    });
    if (daftar.length >= BATAS_GAMBAR_GAGAL) return;
    if (daftar.some((c) => nomorDariCatatan(c.sesudah) === nomor)) return;
    await prisma.catatanPengaturan.create({
      data: { jenis: 'GAMBAR_CFIT_GAGAL', sasaran, sesudah: { nomor }, olehId: null },
    });
  } catch (e) {
    console.error('[gambar-cfit] gagal mencatat gambar yang tidak termuat:', e);
  }
}

/**
 * Kalimat HRD per attempt: gambar CFIT yang tidak termuat, dan jumlah
 * perangkat. Satu kueri untuk banyak attempt. Gagal membaca = tanpa kalimat.
 */
export async function bacaCatatanPerangkat(
  attemptIds: readonly string[],
): Promise<Map<string, { gambarGagal: string | null; perangkatGanda: string | null; jumlahPerangkat: number }>> {
  const hasil = new Map<string, { gambarGagal: string | null; perangkatGanda: string | null; jumlahPerangkat: number }>();
  if (attemptIds.length === 0) return hasil;
  const baris = await prisma.catatanPengaturan
    .findMany({
      where: {
        jenis: { in: ['GAMBAR_CFIT_GAGAL', 'PERANGKAT_GANDA'] },
        sasaran: { in: attemptIds.map((id) => `attempt:${id}`) },
      },
      select: { jenis: true, sasaran: true, sesudah: true },
    })
    .catch(() => []);
  for (const id of attemptIds) {
    const milik = baris.filter((b) => b.sasaran === `attempt:${id}`);
    const nomor = milik
      .filter((b) => b.jenis === 'GAMBAR_CFIT_GAGAL')
      .map((b) => nomorDariCatatan(b.sesudah))
      .filter((n): n is number => n !== null);
    const lain = new Set(
      milik
        .filter((b) => b.jenis === 'PERANGKAT_GANDA')
        .map((b) => idDariCatatan(b.sesudah))
        .filter((x): x is string => x !== null),
    );
    hasil.set(id, {
      gambarGagal: kalimatGambarGagal(nomor),
      perangkatGanda: lain.size > 0 ? kalimatPerangkatGanda(1 + lain.size) : null,
      // Catatan pengerjaan (putaran 4): "dikerjakan dari N perangkat" digabung ke barisnya.
      jumlahPerangkat: 1 + lain.size,
    });
  }
  return hasil;
}
