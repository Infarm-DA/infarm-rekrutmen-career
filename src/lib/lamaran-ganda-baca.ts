/**
 * Pembaca lamaran lain dari email yang sama, dan letak satu lamaran di
 * Progress rekrutmen (13 November 2026). Server saja — aturannya di
 * `lamaran-ganda.ts`, tab dihitung `tahapLamaran()` lewat `hitung-tab.ts`.
 */
import { ApplicationStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { KOTAK_MASUK, bacaCorongRingkas, ringkasTabCorong, untukTab } from '@/lib/hitung-tab';
import { tahapLamaran, type PaketTahap, type TabLamaran } from '@/lib/tahap';
import { kunciEmail, type LamaranLain } from '@/lib/lamaran-ganda';
import { sebutanPosisi } from '@/lib/lowongan';
import { LABEL_ALASAN_TIDAK_LOLOS } from '@/lib/alasan-tidak-lolos';

/**
 * Tab tiap lamaran dalam `ids`, dengan aturan yang SAMA dengan angka tab.
 *
 * Yang sudah masuk corong dihitung `tahapLamaran()`; sisanya kotak masuk, yang
 * tabnya pasti dari STATUS saja (NEW → Inbox, IGNORED → Tidak lolos) — jaminan
 * yang dikunci `cek:tahap`. Tidak memakai saringan layar apa pun: lamaran lain
 * bisa berada di luar saringan posisi yang sedang dipakai.
 */
async function tabUntuk(
  ids: string[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date,
): Promise<Map<string, TabLamaran>> {
  const hasil = new Map<string, TabLamaran>();
  if (ids.length === 0) return hasil;
  const corong = await bacaCorongRingkas({ id: { in: ids } });
  for (const a of corong) hasil.set(a.id, tahapLamaran(untukTab(a, paketPer), sekarang));
  return hasil;
}

/**
 * Lamaran lain per lamaran di halaman ini — `Map<idLamaran, LamaranLain[]>`,
 * terbaru dulu. Lamaran tanpa kembaran tidak punya entri.
 *
 * Dicocokkan lewat SQL `lower(btrim(...))` atas SELURUH tabel, bukan hanya
 * halaman ini: kembarannya hampir selalu di tab lain. Tanpa indeks fungsi —
 * tabelnya ribuan baris, dan kueri ini cuma jalan sekali per halaman.
 */
export async function bacaLamaranLain(
  baris: readonly { id: string; applicantEmail: string }[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date,
): Promise<Map<string, LamaranLain[]>> {
  const hasil = new Map<string, LamaranLain[]>();
  const kunci = [...new Set(baris.map((b) => kunciEmail(b.applicantEmail)).filter((k): k is string => k !== null))];
  if (kunci.length === 0) return hasil;

  const cocok = await prisma.$queryRaw<{ id: string; kunci: string }[]>(Prisma.sql`
    SELECT id, lower(btrim(applicant_email)) AS kunci
    FROM applications
    WHERE lower(btrim(applicant_email)) = ANY(${kunci}::text[])
  `);
  const perKunci = new Map<string, string[]>();
  for (const c of cocok) perKunci.set(c.kunci, [...(perKunci.get(c.kunci) ?? []), c.id]);
  // Hanya kunci yang punya lebih dari satu lamaran yang perlu dibaca rinci.
  const idRinci = [...perKunci.values()].filter((v) => v.length > 1).flat();
  if (idRinci.length === 0) return hasil;

  const [rinci, tab] = await Promise.all([
    prisma.application.findMany({
      where: { id: { in: idRinci } },
      select: {
        id: true,
        status: true,
        receivedAt: true,
        positionApplied: true,
        subject: true,
        tahapKeluar: true,
        alasanTidakLolos: true,
        // Kolom sebutan saja — lowongan utuh membawa anggaran gaji.
        position: { select: { name: true, jabatan: true, posisi: true } },
      },
    }),
    tabUntuk(idRinci, paketPer, sekarang),
  ]);
  const perId = new Map(
    rinci.map((r): [string, LamaranLain] => {
      const s = sebutanPosisi(r.position, r.positionApplied ?? r.subject);
      return [
        r.id,
        {
          id: r.id,
          tab: tab.get(r.id) ?? (r.status === ApplicationStatus.IGNORED ? 'TIDAK_LOLOS' : 'BELUM_SCREENING'),
          receivedAt: r.receivedAt.toISOString(),
          posisi: s.teks,
          dipetakan: s.dipetakan,
          tahapKeluar: (r.tahapKeluar as TabLamaran | null) ?? null,
          alasan: r.alasanTidakLolos ? LABEL_ALASAN_TIDAK_LOLOS[r.alasanTidakLolos] : null,
        },
      ];
    }),
  );

  for (const b of baris) {
    const k = kunciEmail(b.applicantEmail);
    const sekelompok = k ? (perKunci.get(k) ?? []) : [];
    const lain = sekelompok
      .filter((id) => id !== b.id)
      .map((id) => perId.get(id))
      .filter((x): x is LamaranLain => Boolean(x))
      .sort((a, c) => c.receivedAt.localeCompare(a.receivedAt));
    if (lain.length > 0) hasil.set(b.id, lain);
  }
  return hasil;
}

/**
 * Di tab & halaman mana satu lamaran tergambar — dasar lompatan `?ke=`.
 *
 * Dihitung dengan urutan BAWAAN (tanpa saringan, tanpa urutan "dibuka", kotak
 * masuk terbaru dulu), karena alamat tujuannya memang tanpa semua itu. Saringan
 * yang ikut terbawa bisa menyembunyikan barisnya, dan halaman yang terbuka
 * tanpa baris yang dicari lebih membingungkan daripada saringan yang lepas.
 */
export async function bacaLetakLamaran(
  id: string,
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date,
  ukuran: number,
): Promise<{ tab: TabLamaran; hal: number } | null> {
  const a = await prisma.application.findUnique({
    where: { id },
    select: { id: true, status: true, receivedAt: true },
  });
  if (!a) return null;

  const satu = await bacaCorongRingkas({ id });
  if (satu.length === 0) {
    // Kotak masuk: halamannya dipotong SQL (terbaru dulu), jadi posisinya =
    // berapa baris kotak masuk berstatus sama yang lebih baru.
    const tab: TabLamaran = a.status === ApplicationStatus.IGNORED ? 'TIDAK_LOLOS' : 'BELUM_SCREENING';
    const lebihBaru = await prisma.application.count({
      where: { ...KOTAK_MASUK, status: a.status, receivedAt: { gt: a.receivedAt } },
    });
    return { tab, hal: Math.floor(lebihBaru / ukuran) + 1 };
  }

  const tab = tahapLamaran(untukTab(satu[0], paketPer), sekarang);
  // Baris corong yang jatuh ke tab kotak masuk ikut di halaman PERTAMA saja.
  if (tab === 'BELUM_SCREENING' || tab === 'TIDAK_LOLOS') return { tab, hal: 1 };

  const ringkas = ringkasTabCorong(await bacaCorongRingkas(), paketPer, sekarang);
  const i = ringkas.idPerTab[tab].indexOf(id);
  return { tab, hal: i < 0 ? 1 : Math.floor(i / ukuran) + 1 };
}
