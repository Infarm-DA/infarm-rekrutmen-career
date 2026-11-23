/**
 * Id lamaran yang cocok dengan pencarian (F1, 23 November 2026). Aturannya
 * `bacaKataCari()` (murni). Satu kueri; yang dicocokkan: nama & email pelamar,
 * nama & email di formulir data diri, dan nomor HP (lamaran atau formulir),
 * nomor dibandingkan sebagai ANGKA saja supaya "0813-2222" = "0813 2222".
 */
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import type { KataCari } from '@/lib/cari-lamaran';

export async function idLamaranCocok(k: KataCari): Promise<string[]> {
  const nomor = k.angka
    ? Prisma.sql`
        OR regexp_replace(coalesce(a.phone, ''), '[^0-9]', '', 'g') LIKE ${`%${k.angka}%`}
        OR regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g') LIKE ${`%${k.angka}%`}`
    : Prisma.empty;
  const baris = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT a.id
    FROM applications a
    LEFT JOIN test_sessions s ON s.id = a.test_session_id
    LEFT JOIN candidates c ON c.id = s.candidate_id
    WHERE a.applicant_name ILIKE ${k.pola}
       OR a.applicant_email ILIKE ${k.pola}
       OR c.full_name ILIKE ${k.pola}
       OR c.email ILIKE ${k.pola}
       ${nomor}
  `);
  return baris.map((b) => b.id);
}
