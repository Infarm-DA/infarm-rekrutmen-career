import { pastikanSasaran } from './_sasaran';
// Pengaman produksi — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: process.argv.includes('--hapus') });
/**
 * Menghapus lamaran yang ada di tab TIDAK LOLOS dan masuk SEBELUM batas tanggal
 * (bawaan 19 Oktober 2026, 00.00 WIB) — keputusan user 26 Oktober 2026: aplikasi
 * mulai dipakai untuk pelamar sejak tanggal itu, dan tab Tidak lolos berisi
 * lamaran lama yang ditarik sebelum batas `IMAP_SEJAK` dimajukan.
 *
 *   npm run hapus:tidak-lolos                       lihat saja, TANPA menghapus
 *   npm run hapus:tidak-lolos -- --hapus            hapus (produksi: --produksi)
 *   npm run hapus:tidak-lolos -- --sebelum 2026-10-19
 *
 * TIDAK BISA DIBATALKAN. Bawaannya melihat saja.
 *
 * ## Yang dipilih
 *
 * Tab dihitung dengan aturan yang SAMA dengan halaman Progress rekrutmen —
 * `bacaCorongRingkas()` + `ringkasTabCorong()` untuk corong, `KOTAK_MASUK` +
 * IGNORED untuk kotak masuk — bukan ditebak dari status. Data uji di tab LAIN
 * tidak disentuh (keputusan user); data uji yang ada di Tidak lolos ikut.
 *
 * Lamaran Tidak lolos yang masuk SESUDAH batas tidak dihapus, dan disebut
 * namanya: itu pelamar periode baru yang sudah diputuskan, bukan data lama.
 *
 * ## Yang ikut terhapus
 *
 * Lamaran membawa lampiran, kiriman, riwayat tahap, penanda dibuka, dan catatan
 * suratnya (cascade). Tautan screening relasinya SetNull — dihapus eksplisit.
 * Sesi tes hanya dihapus kalau TIDAK dipakai lamaran lain yang tinggal; sesi
 * membawa attempt, jawaban, hasil, tautan hasil ke user, dan catatan tinjauannya
 * (cascade). Kandidat dihapus kalau tidak punya sesi lain yang tinggal.
 *
 * Lowongan, naskah, form, template, bank soal, norma, akun, dan penanda mailbox
 * TIDAK disentuh. Lowongan yang sesudahnya tidak dipakai siapa pun disebut,
 * supaya bisa dihapus lewat layar kalau memang lowongan percobaan.
 *
 * ## Urutan dengan env Vercel
 *
 * `IMAP_SEJAK` di Vercel harus SUDAH dimajukan ke batas yang sama dan
 * di-redeploy SEBELUM `--hapus`. Mode bendera memeriksa ulang setiap email
 * bertanda dan menyingkirkan yang sudah tercatat lewat UID — lamaran yang
 * barisnya dihapus akan ditarik lagi kalau batasnya masih lebih awal.
 */

import { ApplicationStatus, PrismaClient } from '@prisma/client';

const HAPUS = process.argv.includes('--hapus');

function arg(nama: string): string | undefined {
  const i = process.argv.indexOf(`--${nama}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

/** Tanggal YYYY-MM-DD dibaca sebagai 00.00 WIB hari itu. */
function bacaBatas(): Date {
  const teks = arg('sebelum') ?? '2026-10-19';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(teks)) throw new Error(`--sebelum harus YYYY-MM-DD, bukan "${teks}"`);
  // Tanggal yang tidak ada di kalender (31 Februari) digeser diam-diam oleh Date.
  const siang = new Date(`${teks}T12:00:00Z`);
  if (Number.isNaN(siang.getTime()) || siang.toISOString().slice(0, 10) !== teks) {
    throw new Error(`--sebelum bukan tanggal yang ada: ${teks}`);
  }
  return new Date(`${teks}T00:00:00+07:00`);
}

// Klien dipasang SEBELUM modul aplikasi diimpor: `src/lib/prisma.ts` memakai
// `globalThis.prisma` kalau sudah ada (pola `ukur-corong.ts`).
const prisma = new PrismaClient();
(globalThis as unknown as { prisma: PrismaClient }).prisma = prisma;

const fmt = (d: Date) =>
  d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

function cetak(judul: string, isi: Record<string, number>) {
  console.log(`\n${judul}`);
  const lebar = Math.max(...Object.keys(isi).map((k) => k.length));
  for (const [nama, jumlah] of Object.entries(isi)) console.log(`  ${nama.padEnd(lebar)}  ${String(jumlah).padStart(6)}`);
}

async function main() {
  const batas = bacaBatas();
  const { bacaCorongRingkas, ringkasTabCorong, KOTAK_MASUK } = await import('../src/lib/hitung-tab');
  const { ringkasSemuaLowongan } = await import('../src/lib/screening-paket');
  const { dataUji } = await import('../src/lib/data-uji');

  const sekarang = new Date();
  const [lowongan, corong, kotakTolak] = await Promise.all([
    ringkasSemuaLowongan(),
    bacaCorongRingkas(),
    prisma.application.findMany({
      where: { ...KOTAK_MASUK, status: ApplicationStatus.IGNORED },
      select: { id: true },
    }),
  ]);
  const paketPer = new Map(lowongan.map((l) => [l.id, l.memakai]));
  const ringkas = ringkasTabCorong(corong, paketPer, sekarang);
  const idTab = [...kotakTolak.map((a) => a.id), ...ringkas.idPerTab.TIDAK_LOLOS];

  const baris = await prisma.application.findMany({
    where: { id: { in: idTab } },
    select: {
      id: true,
      applicantName: true,
      applicantEmail: true,
      receivedAt: true,
      source: true,
      testSessionId: true,
      position: { select: { name: true, isActive: true } },
      positionApplied: true,
    },
  });

  const lama = baris.filter((a) => a.receivedAt < batas);
  const baru = baris.filter((a) => a.receivedAt >= batas);
  const idHapus = lama.map((a) => a.id);

  const uji = lama.filter((a) =>
    dataUji({ nama: a.applicantName, email: a.applicantEmail, lowongan: a.position?.name ?? a.positionApplied }),
  );
  const perSumber = new Map<string, number>();
  for (const a of lama) perSumber.set(a.source, (perSumber.get(a.source) ?? 0) + 1);
  const perLowongan = new Map<string, number>();
  for (const a of lama) {
    const k = a.position ? `${a.position.name}${a.position.isActive ? '' : ' (ditutup)'}` : '(belum dipetakan)';
    perLowongan.set(k, (perLowongan.get(k) ?? 0) + 1);
  }
  const tglLama = lama.map((a) => a.receivedAt.getTime());

  console.log(`Batas: lamaran masuk SEBELUM ${fmt(batas)} WIB`);
  console.log(`Tab Tidak lolos sekarang: ${baris.length} lamaran (kotak masuk ${kotakTolak.length}, corong ${ringkas.idPerTab.TIDAK_LOLOS.length})`);
  if (lama.length > 0) {
    console.log(`Rentang tanggal yang akan dihapus: ${fmt(new Date(Math.min(...tglLama)))} — ${fmt(new Date(Math.max(...tglLama)))}`);
  }

  if (baru.length > 0) {
    console.log(`\nTIDAK DIHAPUS — Tidak lolos yang masuk SESUDAH batas (${baru.length}):`);
    for (const a of baru) console.log(`  ${fmt(a.receivedAt)}  ${a.applicantName ?? '(tanpa nama)'} <${a.applicantEmail}>`);
  }

  cetak('Per sumber', Object.fromEntries(perSumber));
  cetak('Per lowongan', Object.fromEntries([...perLowongan].sort((x, y) => y[1] - x[1])));
  console.log(`\nDi antaranya data uji: ${uji.length}`);

  // Sesi: hanya yang tidak dipakai lamaran lain yang tinggal.
  const idSesiCalon = [...new Set(lama.map((a) => a.testSessionId).filter((x): x is string => !!x))];
  const dipakaiLain = await prisma.application.findMany({
    where: { testSessionId: { in: idSesiCalon }, id: { notIn: idHapus } },
    select: { testSessionId: true },
  });
  const sesiTinggal = new Set(dipakaiLain.map((a) => a.testSessionId));
  const idSesiHapus = idSesiCalon.filter((id) => !sesiTinggal.has(id));

  const sesi = await prisma.testSession.findMany({ where: { id: { in: idSesiHapus } }, select: { candidateId: true } });
  const idKandidatCalon = [...new Set(sesi.map((s) => s.candidateId).filter((x): x is string => !!x))];
  const kandidatPunyaLain = await prisma.testSession.findMany({
    where: { candidateId: { in: idKandidatCalon }, id: { notIn: idSesiHapus } },
    select: { candidateId: true },
  });
  const kandidatTinggal = new Set(kandidatPunyaLain.map((s) => s.candidateId));
  const idKandidatHapus = idKandidatCalon.filter((id) => !kandidatTinggal.has(id));

  const [tautan, hasil, tautanUser, surat, riwayat, lainSebelum] = await prisma.$transaction([
    prisma.screeningSubmission.count({ where: { applicationId: { in: idHapus } } }),
    prisma.testResult.count({ where: { testAttempt: { testSessionId: { in: idSesiHapus } } } }),
    prisma.resultLink.count({ where: { testSessionId: { in: idSesiHapus } } }),
    prisma.mailDelivery.count({ where: { OR: [{ applicationId: { in: idHapus } }, { testSessionId: { in: idSesiHapus } }] } }),
    prisma.riwayatTahap.count({ where: { applicationId: { in: idHapus } } }),
    prisma.application.count({ where: { id: { notIn: idHapus } } }),
  ]);

  cetak('AKAN DIHAPUS', {
    Lamaran: idHapus.length,
    'Tautan screening': tautan,
    'Sesi tes': idSesiHapus.length,
    '  hasil tes': hasil,
    '  tautan hasil ke user': tautanUser,
    Kandidat: idKandidatHapus.length,
    'Catatan surat': surat,
    'Riwayat tahap': riwayat,
  });
  console.log(`\nLamaran lain yang TETAP (semua tab selain ini): ${lainSebelum}`);
  if (idSesiCalon.length > idSesiHapus.length) {
    console.log(`Sesi yang dipakai lamaran lain dan dibiarkan: ${idSesiCalon.length - idSesiHapus.length}`);
  }

  if (!HAPUS) {
    console.log(
      '\nBELUM ADA YANG DIHAPUS.\n' +
        'Sebelum --hapus: majukan IMAP_SEJAK di Vercel ke batas yang sama, redeploy, dan backup database.',
    );
    return;
  }

  console.log('\nMenghapus…');
  await prisma.$transaction(
    async (tx) => {
      await tx.screeningSubmission.deleteMany({ where: { applicationId: { in: idHapus } } });
      await tx.application.deleteMany({ where: { id: { in: idHapus } } });
      await tx.testSession.deleteMany({ where: { id: { in: idSesiHapus } } });
      await tx.candidate.deleteMany({ where: { id: { in: idKandidatHapus } } });
    },
    { timeout: 120_000 },
  );

  const [sisaTarget, lainSesudah] = await prisma.$transaction([
    prisma.application.count({ where: { id: { in: idHapus } } }),
    prisma.application.count({ where: { id: { notIn: idHapus } } }),
  ]);
  if (sisaTarget !== 0 || lainSesudah !== lainSebelum) {
    console.error(`\nTIDAK COCOK: sisa sasaran ${sisaTarget}, lamaran lain ${lainSebelum} → ${lainSesudah}.`);
    process.exitCode = 1;
    return;
  }

  const kosong = await prisma.position.findMany({
    where: { applications: { none: {} }, sessions: { none: {} } },
    select: { name: true, isActive: true },
  });
  console.log(`\nSelesai. ${idHapus.length} lamaran dihapus; ${lainSesudah} lamaran lain utuh.`);
  if (kosong.length > 0) {
    console.log('Lowongan yang kini tidak dipakai lamaran/sesi mana pun (hapus lewat layar kalau memang percobaan):');
    for (const p of kosong) console.log(`  ${p.name}${p.isActive ? '' : ' (ditutup)'}`);
  }
  console.log('Lanjutkan dengan: npm run cek:konsistensi');
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
