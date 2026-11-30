/**
 * Pembaca server untuk "Nomor sama dengan …" (T05, 23 November 2026). Aturannya
 * di `nomor-sama.ts` (murni); di sini hanya mencari pasangannya di SELURUH
 * lamaran, sekali per halaman — bukan per baris.
 *
 * Tiga langkah, supaya tabel penuh tidak pernah dibaca rinci:
 * 1. SQL menyaring KASAR: 9 angka terakhir nomor (lamaran ATAU formulir data
 *    diri) sama dengan salah satu sasaran. Itu superset — `bacaNomor()` yang
 *    memastikan sesudahnya, jadi tidak ada aturan normalisasi kedua.
 * 2. Nomor yang BERLAKU = `nomorKandidat()` (formulir data diri menang atas
 *    ketikan HRD) — nomor yang sama dengan yang dibuka tombol WhatsApp.
 * 3. Hanya lamaran yang MASIH BERJALAN (`masihBerjalan()`, aturan kartu
 *    lowongan) yang dihitung sebagai pasangan; tab dihitung `tahapLamaran()`
 *    untuk baris yang cocok saja.
 *
 * Tidak pernah melempar: ini peringatan tambahan, dan kegagalannya tidak boleh
 * mematikan Progress rekrutmen atau antrean WhatsApp.
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { bacaCorongRingkas, untukTab, type CorongRingkas } from '@/lib/hitung-tab';
import { masihBerjalan, tahapLamaran, type PaketTahap } from '@/lib/tahap';
import { nomorKandidat } from '@/lib/profil-kandidat';
import { ringkasSemuaLowongan } from '@/lib/screening-paket';
import { kunciNomor, petaNomorSama, type BarisNomor, type NomorSama } from '@/lib/nomor-sama';

const ekor = (e164: string) => e164.slice(-9);

export async function nomorSamaUntuk(
  sasaranIds: readonly string[],
  /** Pemetaan paket per lowongan kalau pemanggil sudah punya (halaman Progress). */
  paketPer?: ReadonlyMap<string, PaketTahap>,
  sekarang: Date = new Date(),
  /** Corong penuh yang sudah dibaca permintaan ini (optimasi #1) — disaring di memori. */
  corongPenuh?: CorongRingkas,
): Promise<Record<string, NomorSama>> {
  try {
    if (sasaranIds.length === 0) return {};
    const pilih = {
      id: true,
      status: true,
      applicantName: true,
      applicantEmail: true,
      phone: true,
      testSession: { select: { candidate: { select: { phone: true } } } },
    } satisfies Prisma.ApplicationSelect;
    const keBaris = (a: Prisma.ApplicationGetPayload<{ select: typeof pilih }>): BarisNomor => ({
      id: a.id,
      nama: a.applicantName,
      email: a.applicantEmail,
      nomor: nomorKandidat({ candidate: a.testSession?.candidate ?? null, applications: [{ phone: a.phone }] }),
    });

    const sasaran = (await prisma.application.findMany({ where: { id: { in: [...sasaranIds] } }, select: pilih })).map(keBaris);
    const ekorSasaran = [...new Set(sasaran.map((s) => kunciNomor(s.nomor)).filter((k): k is string => k !== null).map(ekor))];
    if (ekorSasaran.length === 0) return {};

    const calon = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT a.id
      FROM applications a
      LEFT JOIN test_sessions s ON s.id = a.test_session_id
      LEFT JOIN candidates c ON c.id = s.candidate_id
      WHERE right(regexp_replace(coalesce(a.phone, ''), '[^0-9]', '', 'g'), 9) = ANY(${ekorSasaran}::text[])
         OR right(regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g'), 9) = ANY(${ekorSasaran}::text[])
    `);
    // Sasaran sendiri TIDAK disaring dari calon: dua pasangan bisa sama-sama
    // termuat di satu halaman. Dirinya sendiri dilewati `petaNomorSama()`.
    const idCalon = calon.map((c) => c.id);
    if (idCalon.length < 2) return {};

    const [rinci, corong, paket] = await Promise.all([
      prisma.application.findMany({ where: { id: { in: idCalon } }, select: pilih }),
      corongPenuh
        ? Promise.resolve(corongPenuh.filter((a) => idCalon.includes(a.id)))
        : bacaCorongRingkas({ id: { in: idCalon } }),
      paketPer ? Promise.resolve(paketPer) : ringkasSemuaLowongan().then((l) => new Map(l.map((x) => [x.id, x.memakai]))),
    ]);
    const tab = new Map(corong.map((a) => [a.id, tahapLamaran(untukTab(a, paket), sekarang)]));
    // Di luar corong = kotak masuk: NEW → Inbox (berjalan), IGNORED → Tidak lolos.
    const aktif = rinci
      .filter((a) => masihBerjalan(tab.get(a.id) ?? (a.status === 'NEW' ? 'BELUM_SCREENING' : 'TIDAK_LOLOS')))
      .map(keBaris);
    return petaNomorSama(sasaran, aktif);
  } catch (e) {
    console.error('[nomor-sama] gagal dibaca — lencana tidak ditampilkan', e);
    return {};
  }
}
