import { prisma } from './prisma';

/**
 * Riwayat CV yang DIBUKA tiap akun HRD (15 September 2026, permintaan HRD).
 *
 * Menjawab "tadi saya buka CV siapa": penanda "✓ dibuka 10.32" di kolom CV, dan
 * — di tab Lolos CV — pilihan urutan "terakhir dibuka" / "paling lama dibuka".
 * Urutan itu PILIHAN, bukan bawaan: baris yang melompat ke atas setiap kali
 * CV-nya dibuka membuat daftar bergeser selagi ditelusuri.
 *
 * Yang dihitung "dibuka" hanya KLIK CV (keputusan HRD), dan riwayatnya milik
 * akun yang sedang masuk — CV yang dibuka rekan kerja tidak menggeser daftar.
 *
 * **Setiap fungsi yang menyentuh database menelan kegagalannya.** Fitur ini
 * tambahan: kalau tabelnya bermasalah, CV tetap terbuka dan halaman Progress
 * rekrutmen tetap tampil — hanya tanpa penanda, dan urutannya jatuh ke bawaan.
 */

/** Mencatat bahwa akun ini baru saja membuka CV lamaran ini. Tidak pernah melempar. */
export async function catatCvDibuka(applicationId: string, userId: string): Promise<void> {
  try {
    const kini = new Date();
    await prisma.lamaranDibuka.upsert({
      where: { applicationId_userId: { applicationId, userId } },
      create: { applicationId, userId, dibukaPada: kini },
      update: { dibukaPada: kini },
    });
  } catch (e) {
    console.warn(`[lamaran-dibuka] gagal mencatat: ${e instanceof Error ? e.message : e}`);
  }
}

/**
 * Kapan akun ini TERAKHIR membuka CV tiap lamaran yang disebut, per id (ISO).
 * Yang belum pernah dibuka tidak ada di hasilnya. Kosong kalau gagal dibaca.
 */
export async function bacaDibukaTerakhir(
  userId: string,
  applicationIds: string[],
): Promise<Record<string, string>> {
  if (applicationIds.length === 0) return {};
  try {
    const baris = await prisma.lamaranDibuka.findMany({
      where: { userId, applicationId: { in: applicationIds } },
      select: { applicationId: true, dibukaPada: true },
    });
    return Object.fromEntries(baris.map((b) => [b.applicationId, b.dibukaPada.toISOString()]));
  } catch (e) {
    console.warn(`[lamaran-dibuka] gagal membaca: ${e instanceof Error ? e.message : e}`);
    return {};
  }
}

export type UrutDibuka = 'baru' | 'lama';

/**
 * Mengurutkan daftar id menurut kapan CV-nya terakhir dibuka. MURNI.
 *
 * `baru` = terakhir dibuka di atas, `lama` = paling lama dibuka di atas. Yang
 * BELUM PERNAH dibuka selalu di PALING BAWAH pada keduanya (keputusan HRD), dan
 * di antara mereka urutan bawaannya dipertahankan — `sort` JavaScript stabil,
 * jadi urutan keadaan dari `ringkasTabCorong()` tidak teracak.
 */
export function urutkanMenurutDibuka(
  ids: readonly string[],
  dibuka: Record<string, string>,
  urut: UrutDibuka,
): string[] {
  return [...ids].sort((a, b) => {
    const wa = dibuka[a];
    const wb = dibuka[b];
    if (!wa && !wb) return 0;
    if (!wa) return 1;
    if (!wb) return -1;
    const selisih = Date.parse(wb) - Date.parse(wa);
    return urut === 'baru' ? selisih : -selisih;
  });
}
