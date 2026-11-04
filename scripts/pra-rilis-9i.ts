/**
 * PEMERIKSA PRA-RILIS 9i — HANYA MEMBACA, hanya JUMLAH.
 *
 *   npx tsx scripts/pra-rilis-9i.ts             database dari .env (produksi)
 *   npx tsx scripts/pra-rilis-9i.ts --staging   database staging (.env.staging)
 *
 * Syarat merge branch alur gabung psikotes + tes teknis (9i, keputusan HRD
 * 30 Oktober 2026, strategi rilis A): TIDAK ADA kandidat yang masih memakai alur
 * lama. Masa peralihan tidak dibangun, jadi kandidat yang masih di tengah alur
 * lama akan tertahan tanpa jalan memprosesnya setelah rilis.
 *
 * Keluar kode 1 kalau ada butir PENGHALANG yang tidak nol. Butir INFO tidak
 * menghalangi tetapi perlu dibaca (lihat keterangannya). Keputusan HRD
 * 30 Oktober 2026 (9i): Cadangan dan Mengundurkan diri dari tahap tes jadi INFO
 * (Cadangan ditarik ke alur baru; pembatal Mengundurkan diri ditutup), Tidak lolos
 * final ("Buka lagi" dihapus).
 *
 * Dua lapis baca saja, sama seperti `cek:konsistensi`: client Prisma yang
 * menolak setiap operasi tulis, dan fungsi pustaka yang dipanggil memakai client
 * itu lewat `globalThis.prisma`. Tab dihitung dengan aturan aplikasi yang sama
 * (`bacaCorongRingkas()` + `tahapLamaran()`), bukan terjemahan SQL kedua.
 * Tidak ada nama, email, atau isi data yang dicetak.
 */
if (process.argv.includes('--staging')) require('./_staging-env');

import { PrismaClient } from '@prisma/client';

const OPERASI_TULIS = new Set(['create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']);
class PenulisanDitolak extends Error {}

const bacaSaja = new PrismaClient({ log: ['error'] }).$extends({
  name: 'baca-saja',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (OPERASI_TULIS.has(operation)) throw new PenulisanDitolak(`menolak ${model}.${operation} — skrip ini baca saja`);
        return query(args);
      },
    },
  },
  client: {
    $executeRaw: () => {
      throw new PenulisanDitolak('menolak $executeRaw — skrip ini baca saja');
    },
    $executeRawUnsafe: () => {
      throw new PenulisanDitolak('menolak $executeRawUnsafe — skrip ini baca saja');
    },
  },
});
(globalThis as unknown as { prisma: unknown }).prisma = bacaSaja;
const prisma = bacaSaja as unknown as PrismaClient;

const TAHAP_TES = ['PSIKOTES', 'TES_TEKNIS'];

async function main() {
  // Impor SESUDAH globalThis.prisma dipasang.
  const { bacaCorongRingkas, untukTab } = await import('../src/lib/hitung-tab');
  const { ringkasSemuaLowongan } = await import('../src/lib/screening-paket');
  const { tahapLamaran } = await import('../src/lib/tahap');
  const { isAttemptFinished } = await import('../src/lib/attempt-status');

  const ref = (process.env.DATABASE_URL ?? '').match(/postgres\.([a-z0-9]+)[:@]/)?.[1] ?? '(tidak terbaca)';
  console.log(`Database (ref): ${ref}\n`);
  // Kode branch ini membaca kolom test_sessions.alur — migrasinya dipasang lebih dulu.
  console.log('Butuh migrasi alasan_mundur & alur_gabung sudah terpasang (aman dipasang sebelum kode).\n');

  const sekarang = new Date();
  const paketPer = new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai]));
  const corong = await bacaCorongRingkas();
  const tab = new Map(corong.map((a) => [a.id, tahapLamaran(untukTab(a, paketPer), sekarang)]));
  // Sesi ALUR BARU (gabung) bukan alur lama — tidak menghalangi. Di produksi sebelum
  // rilis jumlahnya 0; dikecualikan supaya skrip ini juga benar untuk gladi di staging.
  const gabung = new Set(corong.filter((a) => untukTab(a, paketPer).sesi?.alur === 'GABUNG').map((a) => a.id));
  // "Belum dikirim" di tab Psikotes (keputusan 31 Oktober 2026): tanpa sesi tes dan
  // tanpa tautan /s/ — tidak membawa data alur lama, sesudah rilis cukup dikirimi link
  // gabung. INFO, bukan penghalang, supaya HRD tetap bisa memindahkan kandidat selama
  // jeda. LINKED tanpa sesi terbaca (janggal: dulu sudah dikirimi link) TETAP penghalang.
  // Tes teknis (alur lama) tidak dikecualikan.
  const belumDikirim = new Set(
    corong
      .filter((a) => {
        const u = untukTab(a, paketPer);
        return u.sesi === null && u.ujian === null && u.status !== 'LINKED';
      })
      .map((a) => a.id),
  );
  const hitungTab = (t: string) => [...tab].filter(([id, x]) => x === t && !gabung.has(id)).length;
  const psikotesLama = [...tab].filter(([id, x]) => x === 'PSIKOTES' && !gabung.has(id) && !belumDikirim.has(id)).length;
  const psikotesBelumDikirim = [...tab].filter(([id, x]) => x === 'PSIKOTES' && belumDikirim.has(id)).length;

  // Cadangan dari tahap tes: cadangan umum di tab Psikotes/Tes teknis, keputusan
  // sesi RESERVE, atau keputusan CADANGAN atas jawaban tes teknis.
  const cadanganIds = [...tab].filter(([, t]) => t === 'CADANGAN').map(([id]) => id);
  const cadangan = cadanganIds.length
    ? await prisma.application.findMany({
        where: { id: { in: cadanganIds } },
        select: {
          tahapCadangan: true,
          testSession: { select: { hiringDecision: true } },
          screenings: { where: { jenis: 'UJIAN' }, select: { hasilTinjauan: true } },
        },
      })
    : [];
  const cadanganTes = cadangan.filter(
    (a) =>
      (a.tahapCadangan !== null && TAHAP_TES.includes(a.tahapCadangan)) ||
      a.testSession?.hiringDecision === 'RESERVE' ||
      a.screenings.some((s) => s.hasilTinjauan === 'CADANGAN'),
  ).length;

  // Link psikotes yang sudah dibuat dan belum selesai (bukan simulasi, tidak
  // dibatalkan, masih ada tes yang belum tertutup) — apa pun tab lamarannya.
  const sesi = await prisma.testSession.findMany({
    where: { simulasi: false, status: { not: 'CANCELLED' }, OR: [{ alur: null }, { alur: { not: 'GABUNG' } }] },
    select: { expiresAt: true, attempts: { select: { status: true } }, applications: { select: { id: true } } },
  });
  const sesiBelumSelesai = sesi.filter((s) => s.attempts.length > 0 && s.attempts.some((a) => !isAttemptFinished(a.status)));
  const sesiBelumSelesaiHidup = sesiBelumSelesai.filter((s) => s.expiresAt > sekarang).length;
  const sesiBelumSelesaiLuar = sesiBelumSelesai.filter((s) => {
    const id = s.applications[0]?.id;
    const t = id ? tab.get(id) : undefined;
    return !t || !TAHAP_TES.includes(t);
  }).length;

  // Tautan tes teknis /s/ yang masih bisa dibuka kandidat, dan yang sudah dijawab
  // tapi belum diputuskan.
  const ujianHidup = await prisma.screeningSubmission.count({
    where: { jenis: 'UJIAN', status: 'MENUNGGU', expiresAt: { gt: sekarang }, tokenId: { not: null } },
  });
  const ujianBelumDiputuskan = await prisma.screeningSubmission.count({
    // Tes teknis bersesi (alur gabung) diputuskan lewat sesinya — bukan alur lama.
    where: { jenis: 'UJIAN', status: 'SETUJU', hasilTinjauan: null, testSessionId: null },
  });

  // Antrean WhatsApp undangan psikotes / tes teknis yang disiapkan tapi belum dibuka (7 hari).
  const tujuhHari = new Date(sekarang.getTime() - 7 * 86_400_000);
  const antreanWa = await prisma.kirimanKandidat.count({
    where: { jenis: { in: ['PSIKOTES', 'UJIAN'] }, status: 'DISIAPKAN_WA', pada: { gt: tujuhHari } },
  });

  // Keluar dari tahap Psikotes / Tes teknis — INFO: pembatal Mengundurkan diri
  // ditutup sesudah rilis, "Buka lagi" dihapus.
  const mundurTes = await prisma.application.count({
    where: { status: 'MENGUNDURKAN_DIRI', tahapKeluar: { in: TAHAP_TES } },
  });
  const ignoredTes = await prisma.application.count({
    where: { status: 'IGNORED', tahapKeluar: { in: TAHAP_TES } },
  });

  // B7 (4 November 2026): sesi tanpa tes yang dibatalkan dulu tetap di tab Interview;
  // sesudah rilis pindah ke Tidak lolos. INFO — tidak ada data yang diubah.
  const batalTanpaTes = await prisma.testSession.count({
    where: { simulasi: false, status: 'CANCELLED', hiringDecision: 'INTERVIEW', attempts: { none: {} }, applications: { some: {} } },
  });

  const penghalang: [string, number][] = [
    ['Tab Psikotes (alur lama: sudah punya link/sesi)', psikotesLama],
    ['Tab Tes teknis (alur lama)', hitungTab('TES_TEKNIS')],
    ['Link psikotes sudah dibuat, belum selesai, masih berlaku', sesiBelumSelesaiHidup],
    ['Tautan tes teknis /s/ masih bisa dibuka (belum dijawab, belum kedaluwarsa)', ujianHidup],
    ['Jawaban tes teknis masuk, belum diputuskan', ujianBelumDiputuskan],
    ['Antrean WhatsApp undangan psikotes / tes teknis yang belum dibuka (7 hari)', antreanWa],
  ];
  const info: [string, number, string][] = [
    [
      'Tab Psikotes — Belum dikirim (tanpa sesi & tanpa tautan /s/)',
      psikotesBelumDikirim,
      'tidak membawa data alur lama — sesudah rilis cukup dikirimi link gabung',
    ],
    [
      'Link psikotes belum selesai di tab LAIN (Tidak lolos, Interview, …)',
      sesiBelumSelesaiLuar,
      'kandidatnya sudah diputuskan; link-nya mungkin masih bisa dibuka sampai kedaluwarsa',
    ],
    [
      'Cadangan yang dicadangkan dari tahap Psikotes / Tes teknis',
      cadanganTes,
      'tetap bisa ditarik kembali sesudah rilis — masuk "Psikotes & Tes teknis" sebagai Belum dikirim (9i, keputusan 3)',
    ],
    [
      'Mengundurkan diri dari Psikotes / Tes teknis',
      mundurTes,
      'pembatalnya ditutup sesudah rilis (9i, keputusan 3) — tidak bisa kembali ke alur lama',
    ],
    [
      'Tidak lolos (IGNORED) dari Psikotes / Tes teknis',
      ignoredTes,
      '"Buka lagi" dihapus (9i) — Tidak lolos final, tidak bisa kembali ke alur lama',
    ],
    [
      'Sesi langsung-interview (tanpa tes) yang sudah DIBATALKAN',
      batalTanpaTes,
      'perbaikan B7: dulu tetap di tab Interview, sesudah rilis pindah ke Tidak lolos — periksa bahwa memang sudah dibatalkan HRD',
    ],
  ];

  console.log('PENGHALANG — harus 0 sebelum merge:');
  for (const [judul, n] of penghalang) console.log(`  ${n === 0 ? '✓' : '✗'} ${judul}: ${n}`);
  console.log('\nINFO — dibaca, tidak menghalangi:');
  for (const [judul, n, ket] of info) console.log(`  · ${judul}: ${n}${n > 0 ? `  (${ket})` : ''}`);

  const ada = penghalang.filter(([, n]) => n > 0).length;
  console.log(ada === 0 ? '\nAMAN: tidak ada kandidat alur lama yang masih berjalan.' : `\nBELUM AMAN: ${ada} butir penghalang tidak nol.`);
  if (ada > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e instanceof PenulisanDitolak ? `Dihentikan: ${e.message}` : e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
