/**
 * PEMERIKSA PRA-RILIS 9j (rilis 2, tab Interview digabung) — HANYA MEMBACA, hanya JUMLAH.
 *
 *   npx tsx scripts/pra-rilis-9j.ts             database dari .env (produksi)
 *   npx tsx scripts/pra-rilis-9j.ts --staging   database staging (.env.staging)
 *
 * Menghitung kandidat yang SEDANG BERJALAN di tahap interview, per kondisi yang
 * berubah bacaannya saat rilis 2 (peringatan rilis e, pemilik 4 November 2026):
 * hasil "Lolos" tanpa penawaran pindah ke Offering, "Perlu interview lanjutan"
 * jadi "Perlu keputusan", rekomendasi penilai lama dibaca dengan pilihan baru.
 * Tidak ada yang menghalangi rilis — semua INFO, dibaca sebelum memberi tahu HRD.
 *
 * Dibaca langsung dari kolom (bukan lewat aturan tab), supaya angkanya sama
 * walau dijalankan sebelum atau sesudah kode baru. Satu-satunya syarat: migrasi
 * `20261112090000_interview_gabung` SUDAH terpasang (skrip membaca kolomnya).
 * Client Prisma menolak setiap operasi tulis. Tidak ada nama atau email dicetak.
 */
if (process.argv.includes('--staging')) require('./_staging-env');

import { PrismaClient } from '@prisma/client';

const OPERASI_TULIS = new Set(['create', 'createMany', 'createManyAndReturn', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']);
class PenulisanDitolak extends Error {}

const prisma = new PrismaClient({ log: ['error'] }).$extends({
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
}) as unknown as PrismaClient;

/** Label pilihan penilai sesudah rilis 2 (9j butir 8, jawaban benturan 8). */
const LABEL_BARU: Record<string, string> = {
  PASSED: 'Lanjut',
  NEXT_ROUND: 'Ragu-ragu',
  FAILED: 'Tidak lanjut',
  NO_SHOW: 'Kandidat tidak hadir',
};

async function main() {
  const ref = (process.env.DATABASE_URL ?? '').match(/postgres\.([a-z0-9]+)[:@]/)?.[1] ?? '(tidak terbaca)';
  console.log(`Database (ref): ${ref}\n`);
  const sekarang = new Date();

  // Sesi interview yang lamarannya MASIH BERJALAN: diputuskan lanjut interview,
  // bukan simulasi, belum dibatalkan, lamarannya masih LINKED (bukan Tidak lolos,
  // Mengundurkan diri, atau Cadangan umum).
  const sesi = await prisma.testSession.findMany({
    where: {
      simulasi: false,
      hiringDecision: 'INTERVIEW',
      status: { not: 'CANCELLED' },
      applications: { some: { status: 'LINKED' } },
    },
    select: {
      interviewAt: true,
      interviewMinutes: true,
      interviewSentAt: true,
      interviewJenis: true,
      progress: { select: { interviewOutcome: true, offerStatus: true } },
    },
  });

  const tanpaHasil = sesi.filter((s) => !s.progress?.interviewOutcome);
  const belumDijadwalkan = tanpaHasil.filter((s) => !s.interviewAt).length;
  const terjadwal = tanpaHasil.filter(
    (s) => s.interviewAt && s.interviewAt.getTime() + (s.interviewMinutes ?? 60) * 60_000 > sekarang.getTime(),
  ).length;
  const lewatBelumDicatat = tanpaHasil.filter(
    (s) => s.interviewAt && s.interviewAt.getTime() + (s.interviewMinutes ?? 60) * 60_000 <= sekarang.getTime(),
  ).length;
  const lanjutan = sesi.filter((s) => s.progress?.interviewOutcome === 'NEXT_ROUND').length;
  const lolosTanpaTawaran = sesi.filter((s) => s.progress?.interviewOutcome === 'PASSED' && !s.progress.offerStatus).length;
  const tanpaJenis = sesi.filter((s) => s.interviewAt && !s.interviewJenis).length;
  const undanganEmailLama = sesi.filter((s) => s.interviewSentAt).length;

  // Hasil "Kandidat tidak hadir" yang SUDAH tercatat HRD: tetap Tidak lolos.
  const tidakHadirLama = await prisma.hiringProgress.count({ where: { interviewOutcome: 'NO_SHOW' } });

  // Penilaian penilai yang sudah masuk, per kode tersimpan → label baru.
  const rek = await prisma.penilaianInterview.groupBy({ by: ['rekomendasi'], _count: true });
  const penilaiAktif = await prisma.resultLink.count({
    where: { revokedAt: null, bagian: { has: 'INTERVIEW' }, testSession: { applications: { some: { status: 'LINKED' } } } },
  });

  console.log('Kandidat yang SEDANG BERJALAN di tahap interview — apa yang terjadi saat rilis 2:');
  const baris: [string, number, string][] = [
    ['Belum dijadwalkan', belumDijadwalkan, 'tab Interview, keadaan "Belum dijadwalkan" — tidak berubah'],
    ['Terjadwal, jadwal belum lewat', terjadwal, 'tab Interview, keadaan "Terjadwal" — tidak berubah'],
    ['Jadwal sudah lewat, hasil belum dicatat (dulu tab Hasil interview)', lewatBelumDicatat, 'tab Interview, keadaan "Perlu keputusan"'],
    ['Hasil "Perlu interview lanjutan"', lanjutan, 'tab Interview, keadaan "Perlu keputusan" (pilihan itu tidak ada lagi)'],
    ['Hasil "Lolos", penawaran belum disiapkan', lolosTanpaTawaran, 'PINDAH ke tab Offering'],
    ['Berjadwal tanpa isian Online/Offline', tanpaJenis, 'kolom jadwal tampil tanpa Online/Offline (tidak ditebak)'],
    ['Undangan email lama tercatat terkirim', undanganEmailLama, 'terbaca "undangan terkirim · Email"'],
  ];
  for (const [judul, n, ket] of baris) console.log(`  · ${judul}: ${n}${n > 0 ? `  → ${ket}` : ''}`);

  console.log('\nTercatat sebelumnya, tidak berubah tab:');
  console.log(`  · Hasil "Kandidat tidak hadir" (semua lamaran): ${tidakHadirLama}${tidakHadirLama > 0 ? '  → tetap Tidak lolos (sudah diputuskan)' : ''}`);

  console.log('\nPenilaian penilai yang sudah masuk (semua lamaran) — dibaca dengan pilihan baru:');
  if (rek.length === 0) console.log('  · (belum ada)');
  for (const r of rek) console.log(`  · ${r.rekomendasi} → "${LABEL_BARU[r.rekomendasi] ?? '(tidak dikenal)'}": ${r._count}`);
  console.log(`  · Tautan penilai aktif pada lamaran yang masih berjalan: ${penilaiAktif}  (formulirnya berganti pilihan sesudah rilis)`);
}

main()
  .catch((e) => {
    console.error(e instanceof PenulisanDitolak ? `Dihentikan: ${e.message}` : e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
