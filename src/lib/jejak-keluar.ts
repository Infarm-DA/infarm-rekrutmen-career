/**
 * Tahap keluar & tahap cadangan untuk jalan keluar lewat SESI (G1, 24 Oktober
 * 2026): batalkan sesi, keputusan sesudah tes, hasil interview, penawaran,
 * masuk kerja.
 *
 * Jalur "Tidak lolos" / "Mengundurkan diri" / "Cadangan" di route lamaran
 * sudah menulis kolom ini sendiri. Jalur sesi dulu tidak — atau menulis
 * `'PSIKOTES'` apa pun tahapnya — jadi baris di tab Tidak lolos tidak bisa
 * menyebut di mana orangnya gugur.
 *
 * Tiga aturan yang jangan diubah tanpa membaca ini:
 *
 * - **Tahapnya dari `riwayat.sebelum`**, tab yang dihitung `tahapLamaran()`
 *   SEBELUM aksi, di transaksi yang sama — bukan ditulis tetap.
 * - **Hanya lamaran berstatus `LINKED`.** Status lain (IGNORED, ON_HOLD
 *   cadangan umum, MENGUNDURKAN_DIRI) adalah keputusan atas LAMARANNYA, yang
 *   menang atas sesi dan sudah mencatat tahapnya sendiri.
 * - **Kolom ini tidak mengubah tab hitungan** — `tahapLamaran()` hanya membaca
 *   `tahapCadangan` bersama status ON_HOLD. Jadi menulisnya tidak menggeser
 *   baris riwayat.
 */
import { ApplicationStatus } from '@prisma/client';
import { kolomAlasanTidakLolos } from './alasan-aturan';
import type { Pencatat, Tx } from './riwayat-tahap';

type Sebelum = Pencatat['sebelum'];

/** Tab yang sudah tertutup: tahap keluarnya sudah tercatat, jangan ditimpa. */
const TAB_TERTUTUP = new Set(['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI']);

/**
 * `kode` = alasan tidak lolos dari dropdown (26 Oktober 2026); null untuk
 * jalan keluar yang bukan "tidak lolos" (kandidat menolak penawaran).
 */
export async function catatKeluarSesi(
  tx: Tx,
  sebelum: Sebelum,
  alasan: string | null,
  kode: string | null = null,
): Promise<void> {
  const pada = new Date();
  for (const [id, asal] of sebelum) {
    if (TAB_TERTUTUP.has(asal.tab)) continue;
    await tx.application.updateMany({
      where: { id, status: ApplicationStatus.LINKED },
      data: { tahapKeluar: asal.tab, keluarPada: pada, keluarAlasan: alasan?.trim() || null, ...kolomAlasanTidakLolos(kode) },
    });
  }
}

/** Kebalikannya — keputusan dicabut, sesi diaktifkan lagi, hasil diganti. */
export async function bersihkanKeluarSesi(tx: Tx, sebelum: Sebelum): Promise<void> {
  const ids = [...sebelum.keys()];
  if (!ids.length) return;
  await tx.application.updateMany({
    where: { id: { in: ids }, status: ApplicationStatus.LINKED, tahapKeluar: { not: null } },
    data: { tahapKeluar: null, keluarPada: null, keluarAlasan: null, ...kolomAlasanTidakLolos(null) },
  });
}

/**
 * Keputusan "Cadangan" sesudah tes (RESERVE). Status lamaran TIDAK diubah —
 * tabnya tetap dihitung dari keputusan sesi seperti sebelumnya; kolom ini
 * cuma mencatat di tahap mana orangnya dicadangkan.
 */
export async function catatCadanganSesi(tx: Tx, sebelum: Sebelum, alasan: string | null): Promise<void> {
  const pada = new Date();
  for (const [id, asal] of sebelum) {
    if (asal.tab === 'CADANGAN' || TAB_TERTUTUP.has(asal.tab)) continue;
    await tx.application.updateMany({
      where: { id, status: ApplicationStatus.LINKED },
      data: { tahapCadangan: asal.tab, cadanganPada: pada, cadanganAlasan: alasan?.trim() || null },
    });
  }
}

export async function bersihkanCadanganSesi(tx: Tx, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await tx.application.updateMany({
    where: { id: { in: ids }, status: ApplicationStatus.LINKED, tahapCadangan: { not: null } },
    data: { tahapCadangan: null, cadanganPada: null, cadanganAlasan: null },
  });
}

/** Satu aturan untuk keputusan sesudah tes, dipakai route sesi & `setHiringDecision`. */
export async function aturJejakKeputusan(
  tx: Tx,
  sebelum: Sebelum,
  keputusan: 'INTERVIEW' | 'RESERVE' | 'REJECTED' | null,
  alasan: string | null,
  kode: string | null = null,
): Promise<void> {
  const ids = [...sebelum.keys()];
  if (keputusan === 'REJECTED') {
    await bersihkanCadanganSesi(tx, ids);
    await catatKeluarSesi(tx, sebelum, alasan, kode);
  } else if (keputusan === 'RESERVE') {
    await bersihkanKeluarSesi(tx, sebelum);
    await catatCadanganSesi(tx, sebelum, alasan);
  } else {
    await bersihkanKeluarSesi(tx, sebelum);
    await bersihkanCadanganSesi(tx, ids);
  }
}
