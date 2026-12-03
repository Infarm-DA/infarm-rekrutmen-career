/**
 * Pembaca lamaran lain dari orang yang sama (email ATAU nomor), dan letak satu lamaran di
 * Progress rekrutmen (13 November 2026). Server saja — aturannya di
 * `lamaran-ganda.ts`, tab dihitung `tahapLamaran()` lewat `hitung-tab.ts`.
 */
import { ApplicationStatus, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { KOTAK_MASUK, bacaCorongRingkas, dasarTidakLolos, ringkasTabCorong, untukTab, type CorongRingkas } from '@/lib/hitung-tab';
import { keadaanBaris, tahapLamaran, type PaketTahap, type TabLamaran } from '@/lib/tahap';
import { adaHasilDitinjau } from '@/lib/tidak-lolos';
import { kunciEmail, kunciNomorPendek, kunciPosisi, lamaranPemegangLink, pesanLinkKembar, type LamaranLain } from '@/lib/lamaran-ganda';
import { sebutanSumber } from '@/lib/sumber-lamaran';
import { isAttemptFinished } from '@/lib/attempt-status';
import { sebutanPosisi } from '@/lib/lowongan';
import { kodeTidakLolos, labelAlasan } from '@/lib/alasan-aturan';
import { muatAlasan } from '@/lib/alasan-db';

/**
 * Tab tiap lamaran dalam `ids`, dengan aturan yang SAMA dengan angka tab.
 *
 * Yang sudah masuk corong dihitung `tahapLamaran()`; sisanya kotak masuk, yang
 * tabnya pasti dari STATUS saja (NEW → Inbox, IGNORED → Tidak lolos) — jaminan
 * yang dikunci `cek:tahap`. Tidak memakai saringan layar apa pun: lamaran lain
 * bisa berada di luar saringan posisi yang sedang dipakai.
 *
 * Ikut dihitung: sudah punya hasil atau belum (`adaHasilDitinjau()`, aturan yang sama
 * dengan baris & route) — pada tahap yang sama, lamaran yang punya hasil diutamakan
 * (28 November 2026). Kotak masuk tidak punya tautan maupun sesi, jadi tidak punya hasil.
 */
async function tabUntuk(
  ids: string[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date,
  corongPenuh?: CorongRingkas,
): Promise<Map<string, { tab: TabLamaran; adaHasil: boolean }>> {
  const hasil = new Map<string, { tab: TabLamaran; adaHasil: boolean }>();
  if (ids.length === 0) return hasil;
  // Corong yang sudah dibaca permintaan ini (optimasi #1): disaring di memori — sama dengan
  // `bacaCorongRingkas({ id: { in: ids } })`.
  const cari = new Set(ids);
  const corong = corongPenuh ? corongPenuh.filter((a) => cari.has(a.id)) : await bacaCorongRingkas({ id: { in: ids } });
  for (const a of corong) {
    const l = untukTab(a, paketPer);
    const tab = tahapLamaran(l, sekarang);
    hasil.set(a.id, { tab, adaHasil: adaHasilDitinjau(dasarTidakLolos(l, tab, keadaanBaris(l, sekarang), false)) });
  }
  return hasil;
}

/**
 * Lamaran lain dari ORANG YANG SAMA per lamaran di halaman ini — `Map<idLamaran,
 * LamaranLain[]>`, terbaru dulu. Lamaran tanpa kembaran tidak punya entri.
 *
 * Dicocokkan lewat EMAIL (`lower(btrim(...))`) ATAU NOMOR (9 digit terakhir, dari nomor di
 * lamaran maupun data diri kandidat — cara yang sama dengan "Nomor sama") atas SELURUH
 * tabel, bukan hanya halaman ini: kembarannya hampir selalu di tab lain (27 November 2026,
 * keputusan pemilik: email ATAU nomor). Lamaran bertanda GANDA ikut, berlabel `ganda`.
 */
export async function bacaLamaranLain(
  baris: readonly { id: string }[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date,
  /** Corong penuh yang sudah dibaca permintaan ini (optimasi #1) — tanpanya dibaca sendiri. */
  corongPenuh?: CorongRingkas,
): Promise<Map<string, LamaranLain[]>> {
  const hasil = new Map<string, LamaranLain[]>();
  if (baris.length === 0) return hasil;
  const daftarAlasan = await muatAlasan();

  const PILIH_ORANG = {
    id: true,
    applicantEmail: true,
    phone: true,
    testSession: { select: { candidate: { select: { phone: true } } } },
  } satisfies Prisma.ApplicationSelect;
  type Orang = { id: string; email: string | null; nomor: string[] };
  const keOrang = (a: Prisma.ApplicationGetPayload<{ select: typeof PILIH_ORANG }>): Orang => ({
    id: a.id,
    email: kunciEmail(a.applicantEmail),
    nomor: [kunciNomorPendek(a.phone), kunciNomorPendek(a.testSession?.candidate?.phone)].filter((k): k is string => k !== null),
  });

  const sasaran = (await prisma.application.findMany({ where: { id: { in: baris.map((b) => b.id) } }, select: PILIH_ORANG })).map(keOrang);
  const kunciE = [...new Set(sasaran.map((s) => s.email).filter((k): k is string => k !== null))];
  const kunciN = [...new Set(sasaran.flatMap((s) => s.nomor))];
  if (kunciE.length === 0 && kunciN.length === 0) return hasil;

  const cocok = await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT a.id
    FROM applications a
    LEFT JOIN test_sessions s ON s.id = a.test_session_id
    LEFT JOIN candidates c ON c.id = s.candidate_id
    WHERE lower(btrim(a.applicant_email)) = ANY(${kunciE}::text[])
       OR right(regexp_replace(coalesce(a.phone, ''), '[^0-9]', '', 'g'), 9) = ANY(${kunciN}::text[])
       OR right(regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g'), 9) = ANY(${kunciN}::text[])
  `);
  const idCalon = [...new Set(cocok.map((c) => c.id))];
  if (idCalon.length < 2) return hasil;

  const [orang, rinci, tab] = await Promise.all([
    prisma.application.findMany({ where: { id: { in: idCalon } }, select: PILIH_ORANG }),
    prisma.application.findMany({
      where: { id: { in: idCalon } },
      select: {
        id: true,
        status: true,
        receivedAt: true,
        positionId: true,
        positionApplied: true,
        subject: true,
        source: true,
        sourceLain: true,
        tahapKeluar: true,
        keluarPada: true,
        tahapCadangan: true,
        alasanTidakLolos: true,
        alasanTidakLolosKode: true,
        gandaDariId: true,
        gandaPada: true,
        gandaOlehId: true,
        // Kolom sebutan saja — lowongan utuh membawa anggaran gaji.
        position: { select: { name: true, jabatan: true, posisi: true } },
        testSession: { select: { id: true, attempts: { select: { status: true, startedAt: true } } } },
      },
    }),
    tabUntuk(idCalon, paketPer, sekarang, corongPenuh),
  ]);
  const orangPer = new Map(orang.map((o) => [o.id, keOrang(o)]));
  // Nama HRD yang menandai ganda — untuk kalimat "… oleh {nama}" di Riwayat lamaran.
  const idOleh = [...new Set(rinci.map((r) => r.gandaOlehId).filter((x): x is string => x !== null))];
  const namaOleh = new Map(
    idOleh.length ? (await prisma.hrdUser.findMany({ where: { id: { in: idOleh } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]) : [],
  );
  const perId = new Map(
    rinci.map((r): [string, Omit<LamaranLain, 'dikenali'>] => {
      const s = sebutanPosisi(r.position, r.positionApplied ?? r.subject);
      const at = r.testSession?.attempts ?? [];
      const mulai = at.map((a) => a.startedAt).filter((d): d is Date => d !== null).sort((a, b) => a.getTime() - b.getTime());
      return [
        r.id,
        {
          id: r.id,
          tab: tab.get(r.id)?.tab ?? (r.status === ApplicationStatus.IGNORED ? 'TIDAK_LOLOS' : 'BELUM_SCREENING'),
          adaHasil: tab.get(r.id)?.adaHasil ?? false,
          receivedAt: r.receivedAt.toISOString(),
          posisi: s.teks,
          dipetakan: s.dipetakan,
          tahapKeluar: (r.tahapKeluar as TabLamaran | null) ?? null,
          alasan: labelAlasan(daftarAlasan, 'TIDAK_LOLOS', kodeTidakLolos(r)),
          ganda: r.status === ApplicationStatus.GANDA,
          gandaDariId: r.gandaDariId,
          gandaPada: r.gandaPada ? r.gandaPada.toISOString() : null,
          gandaOleh: r.gandaOlehId ? (namaOleh.get(r.gandaOlehId) ?? null) : null,
          kunciPosisi: kunciPosisi({ positionId: r.positionId, namaLowongan: r.position?.name, positionApplied: r.positionApplied }),
          sumber: sebutanSumber(r.source, r.sourceLain),
          keluarPada: r.keluarPada ? r.keluarPada.toISOString() : null,
          tahapCadangan: (r.tahapCadangan as TabLamaran | null) ?? null,
          psikotes:
            r.testSession && at.length > 0
              ? {
                  sesiId: r.testSession.id,
                  selesai: at.filter((a) => isAttemptFinished(a.status)).length,
                  total: at.length,
                  pada: mulai[0] ? mulai[0].toISOString() : null,
                }
              : null,
        },
      ];
    }),
  );

  for (const b of sasaran) {
    const lain: LamaranLain[] = [];
    for (const id of idCalon) {
      if (id === b.id) continue;
      const o = orangPer.get(id);
      const r = perId.get(id);
      if (!o || !r) continue;
      const lewatEmail = b.email !== null && b.email === o.email;
      const lewatNomor = b.nomor.some((n) => o.nomor.includes(n));
      if (!lewatEmail && !lewatNomor) continue;
      lain.push({ ...r, dikenali: lewatEmail && lewatNomor ? 'email & nomor' : lewatEmail ? 'email' : 'nomor' });
    }
    lain.sort((a, c) => c.receivedAt.localeCompare(a.receivedAt));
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

/**
 * U1 (27 November 2026): pesan penolakan kalau orang yang sama sudah memegang link
 * psikotes lewat lamaran lain di posisi yang sama — null = boleh. Aturannya
 * `lamaranPemegangLink()` (murni, `cek:tahap`).
 */
export async function halanganLinkKembar(lamaranId: string, paketPer: ReadonlyMap<string, PaketTahap>, sekarang: Date = new Date()): Promise<string | null> {
  const ini = await prisma.application.findUnique({
    where: { id: lamaranId },
    select: { positionId: true, positionApplied: true, position: { select: { name: true } } },
  });
  if (!ini) return null;
  const lain = (await bacaLamaranLain([{ id: lamaranId }], paketPer, sekarang)).get(lamaranId) ?? [];
  const l = lamaranPemegangLink(kunciPosisi({ positionId: ini.positionId, namaLowongan: ini.position?.name, positionApplied: ini.positionApplied }), lain);
  return l ? pesanLinkKembar(l) : null;
}
