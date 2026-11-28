import { StatusScreening } from '@prisma/client';
import { resolveCandidateSession } from './candidate-session';
import { cariTesTeknisSesi } from './screening-link';
import { emailKandidat } from './profil-kandidat';
import {
  PESAN_TOLAK_TES_TEKNIS,
  alurGabung,
  gerbangTesTeknis,
  psikotesMenungguTesTeknis,
  isianBakuDariDataDiri,
  type TolakTesTeknis,
} from './alur-gabung';
import type { PilihanLowongan } from './screening';

/**
 * Psikotes tambahan sesi ini menunggu tes teknis dikirim (28 November 2026) —
 * `psikotesMenungguTesTeknis()` atas tes teknis sesi. Dipakai route start & halaman tes,
 * diteruskan ke `bolehBukaAttempt()`.
 */
export async function menungguTesTeknisSesi(sesi: {
  id: string;
  alur: string | null;
  attempts: readonly Parameters<typeof psikotesMenungguTesTeknis>[0][number][];
}): Promise<boolean> {
  if (!alurGabung(sesi)) return false;
  const tt = await cariTesTeknisSesi(sesi.id);
  return psikotesMenungguTesTeknis(sesi.attempts, tt ? { dijawab: tt.status !== StatusScreening.MENUNGGU } : null);
}

/**
 * Pintu tes teknis alur gabung untuk kandidat (9i Tahap 6) — halaman
 * `/t/[token]/tes-teknis` DAN route jawabannya lewat sini, jadi gerbangnya satu.
 * HANYA SERVER.
 *
 * Urutannya: tanda tangan & sesi (`resolveCandidateSession`, sama dengan halaman
 * tes), lalu `gerbangTesTeknis()` — data diri sudah, semua psikotes selesai,
 * belum dijawab, masa berlaku SESI belum lewat.
 *
 * Isian baku disusun dari data diri + lowongan sesi (9i butir 2: tidak ditanyakan
 * lagi). Pilihan jenjang/posisi = lowongan sesi itu sendiri, bukan daftar lowongan
 * yang dibuka: lowongan yang ditutup sesudah link terbit tidak boleh membuat tes
 * teknisnya tidak bisa dikirim.
 */
export async function bukaTesTeknisKandidat(token: string) {
  const guard = await resolveCandidateSession(token);
  if (!guard.ok) {
    const alasan: TolakTesTeknis =
      guard.error === 'EXPIRED' ? 'KEDALUWARSA' : guard.error === 'ALREADY_COMPLETED' ? 'SUDAH_DIJAWAB' : 'DIBATALKAN';
    return { ok: false as const, alasan, pesan: PESAN_TOLAK_TES_TEKNIS[alasan] };
  }
  const sesi = guard.session;
  const tautan = await cariTesTeknisSesi(sesi.id);
  const g = gerbangTesTeknis({
    sesiStatus: sesi.status,
    sesiExpiresAt: sesi.expiresAt,
    dataDiri: Boolean(sesi.candidateId),
    attempts: sesi.attempts,
    tautan: tautan ? { dijawab: tautan.status !== StatusScreening.MENUNGGU } : null,
    sekarang: new Date(),
  });
  if (!g.boleh || !tautan) {
    const alasan: TolakTesTeknis = g.boleh ? 'TIDAK_ADA' : g.alasan;
    return { ok: false as const, alasan, pesan: PESAN_TOLAK_TES_TEKNIS[alasan] };
  }
  const baku = isianBakuDariDataDiri({
    nama: sesi.candidate?.fullName ?? null,
    email: emailKandidat(sesi),
    jabatan: tautan.position?.jabatan ?? null,
    posisi: tautan.position?.posisi ?? null,
  });
  const pilihan: PilihanLowongan = {
    jabatan: baku.jabatan ? [baku.jabatan] : [],
    posisi: baku.posisi ? [baku.posisi] : [],
  };
  return { ok: true as const, sesi, tautan, baku, pilihan };
}
