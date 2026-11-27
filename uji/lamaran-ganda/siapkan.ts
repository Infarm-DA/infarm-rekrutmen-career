/**
 * Data uji lamaran ganda, riwayat lamaran, & hasil psikotes lama (27 November 2026) — STAGING.
 *
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/siapkan.ts          lihat rencana
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/siapkan.ts --tulis  buat datanya
 *   STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/lamaran-ganda/siapkan.ts --hapus  buang SEMUA buatan skrip ini
 *
 * Semua lamaran berawalan nama "UJI-GANDA —"; yang dibuat ulang selalu dibuang dulu. Hasil
 * psikotes orang "Samaran"/"Panduan" yang sudah ada di staging hanya DIRUJUK, tidak diubah —
 * sidiknya dicatat sebelum & sesudah (`sidik.ts`).
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
import { riwayatDiterima } from '../../src/lib/riwayat-tahap';

const AWALAN = 'UJI-GANDA — ';
const TULIS = process.argv.includes('--tulis');
const HAPUS = process.argv.includes('--hapus');
const HARI = 86_400_000;

const LOW = {
  X: 'cmwohjs2z001bki5svih6o3b7', // Staff Contoh Telemarketing — prescreening (WA), PAPI+DISC
  Y: 'cmwohjrot0017ki5s5912wyno', // Staff Contoh Kurir — tanpa apa pun
  SKOR: 'cmwprb9v9000yea84ibhn42xn', // Staff Uji Akhir — Penilaian Skor — 5 tes, tanpa tes teknis
  SALES: 'cmwohjpk6000qki5saudq6ref', // Staff Contoh Sales — 5 tes + tes teknis
};

type Baru = {
  kunci: string;
  nama: string;
  email: string;
  phone?: string;
  positionId: string;
  hariLalu: number;
  status: 'NEW' | 'LOLOS_CV' | 'IGNORED';
  tujuan: 'BELUM_SCREENING' | 'LOLOS_CV' | 'PSIKOTES' | 'TIDAK_LOLOS';
  prescreeningDijawab?: boolean;
};

const RENCANA: Baru[] = [
  // S1 — dua lamaran, posisi sama: B di Inbox berkapsul "Lamaran ganda".
  { kunci: 'S1-A', nama: 'Satu Dua Lamaran', email: 'uji-ganda.satu@contoh.test', positionId: LOW.X, hariLalu: 12, status: 'LOLOS_CV', tujuan: 'LOLOS_CV' },
  { kunci: 'S1-B', nama: 'Satu Dua Lamaran', email: 'uji-ganda.satu@contoh.test', positionId: LOW.X, hariLalu: 0, status: 'NEW', tujuan: 'BELUM_SCREENING' },
  // S2 — tiga lamaran: dua sama jauh di Lolos CV, yang ketiga memilih.
  { kunci: 'S2-A', nama: 'Dua Tiga Lamaran', email: 'uji-ganda.dua@contoh.test', positionId: LOW.X, hariLalu: 30, status: 'LOLOS_CV', tujuan: 'LOLOS_CV' },
  { kunci: 'S2-B', nama: 'Dua Tiga Lamaran', email: 'uji-ganda.dua@contoh.test', positionId: LOW.X, hariLalu: 25, status: 'LOLOS_CV', tujuan: 'LOLOS_CV' },
  { kunci: 'S2-C', nama: 'Dua Tiga Lamaran', email: 'uji-ganda.dua@contoh.test', positionId: LOW.X, hariLalu: 0, status: 'NEW', tujuan: 'BELUM_SCREENING' },
  // S3 — posisi beda, dikenali dari NOMOR saja: "Pernah melamar 7 bulan lalu", bukan ganda.
  { kunci: 'S3-A', nama: 'Tiga Posisi Beda', email: 'uji-ganda.tiga-lama@contoh.test', phone: '0812 7700 3311', positionId: LOW.Y, hariLalu: 215, status: 'IGNORED', tujuan: 'TIDAK_LOLOS' },
  { kunci: 'S3-B', nama: 'Tiga Posisi Beda', email: 'uji-ganda.tiga@contoh.test', phone: '+62 812-7700-3311', positionId: LOW.X, hariLalu: 0, status: 'NEW', tujuan: 'BELUM_SCREENING' },
  // S4 — yang sudah punya hasil (prescreening dijawab) DITOLAK ditandai; "Pernah melamar 20 hari lalu".
  { kunci: 'S4-A', nama: 'Empat Sudah Ada Hasil', email: 'uji-ganda.empat@contoh.test', positionId: LOW.X, hariLalu: 20, status: 'LOLOS_CV', tujuan: 'LOLOS_CV' },
  { kunci: 'S4-B', nama: 'Empat Sudah Ada Hasil', email: 'uji-ganda.empat@contoh.test', positionId: LOW.X, hariLalu: 0, status: 'LOLOS_CV', tujuan: 'LOLOS_CV', prescreeningDijawab: true },
  // S8 — posisi beda, 20 hari lalu: kapsul cokelat "Pernah melamar 20 hari lalu".
  { kunci: 'S8-A', nama: 'Delapan Dua Puluh Hari', email: 'uji-ganda.delapan@contoh.test', positionId: LOW.Y, hariLalu: 20, status: 'IGNORED', tujuan: 'TIDAK_LOLOS' },
  { kunci: 'S8-B', nama: 'Delapan Dua Puluh Hari', email: 'uji-ganda.delapan@contoh.test', positionId: LOW.X, hariLalu: 0, status: 'NEW', tujuan: 'BELUM_SCREENING' },
  // S5 — pakai hasil lama, lowongan TANPA tes teknis (Samaran 26: 5 tes selesai).
  { kunci: 'S5', nama: 'Hasil Lama Tanpa Teknis', email: 'samaran-26@contoh.test', positionId: LOW.SKOR, hariLalu: 0, status: 'LOLOS_CV', tujuan: 'PSIKOTES' },
  // S6 — pakai hasil lama, lowongan DENGAN tes teknis, lalu "Minta psikotes ulang" (Samaran 27).
  { kunci: 'S6', nama: 'Hasil Lama Dengan Teknis', email: 'samaran-27@contoh.test', positionId: LOW.SALES, hariLalu: 0, status: 'LOLOS_CV', tujuan: 'PSIKOTES' },
  // S7 — hasil lama TIDAK lengkap (Panduan Gita: PAPI, DISC) untuk paket 5 tes → hanya psikotes ulang.
  { kunci: 'S7', nama: 'Hasil Lama Kurang', email: 'panduan.gita@contoh.test', positionId: LOW.SKOR, hariLalu: 0, status: 'LOLOS_CV', tujuan: 'PSIKOTES' },
];

async function hapus() {
  const ids = (await prisma.application.findMany({ where: { applicantName: { startsWith: AWALAN } }, select: { id: true, testSessionId: true } }));
  const sesi = ids.map((a) => a.testSessionId).filter((x): x is string => x !== null);
  await prisma.$transaction([
    prisma.screeningSubmission.deleteMany({ where: { OR: [{ applicationId: { in: ids.map((a) => a.id) } }, { testSessionId: { in: sesi } }] } }),
    prisma.application.updateMany({ where: { id: { in: ids.map((a) => a.id) } }, data: { testSessionId: null, gandaDariId: null } }),
    prisma.testSession.deleteMany({ where: { id: { in: sesi } } }),
    prisma.application.deleteMany({ where: { id: { in: ids.map((a) => a.id) } } }),
  ]);
  console.log(`dibuang: ${ids.length} lamaran, ${sesi.length} sesi`);
}

async function main() {
  await pastikanStaging();
  if (HAPUS) return hapus();
  for (const r of RENCANA) console.log(`${r.kunci.padEnd(5)} ${r.nama} <${r.email}> · ${r.status} · ${r.hariLalu} hari lalu`);
  if (!TULIS) return console.log('\n(rencana saja — tambah --tulis)');
  await hapus();
  const sekarang = Date.now();
  for (const r of RENCANA) {
    const pada = new Date(sekarang - r.hariLalu * HARI - 60 * 60_000);
    const a = await prisma.application.create({
      data: {
        source: 'MANUAL',
        externalId: `uji-ganda:${r.kunci}:${sekarang}`,
        applicantName: AWALAN + r.nama,
        applicantEmail: r.email,
        phone: r.phone ?? null,
        receivedAt: pada,
        positionId: r.positionId,
        status: r.status,
        ...(r.status === 'IGNORED'
          ? { tahapKeluar: 'BELUM_SCREENING', keluarPada: new Date(Math.min(pada.getTime() + HARI, sekarang - 40 * 60_000)), alasanTidakLolos: 'BERKAS_TIDAK_LENGKAP' }
          : {}),
        riwayat: riwayatDiterima({ terjadiPada: pada, olehId: null }),
      },
    });
    if (r.tujuan !== 'BELUM_SCREENING') {
      await prisma.riwayatTahap.create({
        data: {
          applicationId: a.id,
          tahapAsal: 'BELUM_SCREENING',
          tahapTujuan: r.tujuan,
          keadaan: r.tujuan === 'TIDAK_LOLOS' ? 'tidak_lolos' : 'lolos_cv',
          // Tidak pernah di masa depan: lamaran "hari ini" lolos CV beberapa menit sesudahnya.
          terjadiPada: new Date(Math.min(pada.getTime() + HARI, sekarang - 40 * 60_000)),
          sumber: 'aksi',
        },
      });
    }
    if (r.prescreeningDijawab) {
      await prisma.screeningSubmission.create({
        data: {
          applicationId: a.id,
          positionId: r.positionId,
          jenis: 'PRESCREENING',
          status: 'SETUJU',
          namaDiisi: r.nama,
          agreedAt: new Date(sekarang - 30 * 60_000),
          expiresAt: new Date(sekarang + 6 * HARI),
          jawaban: {},
        },
      });
      await prisma.riwayatTahap.create({
        data: { applicationId: a.id, tahapAsal: 'LOLOS_CV', tahapTujuan: 'LOLOS_CV', keadaan: 'menjawab', terjadiPada: new Date(sekarang - 30 * 60_000), sumber: 'aksi' },
      });
    }
    console.log(`dibuat ${r.kunci}: ${a.id}`);
  }
}

main().finally(() => prisma.$disconnect());
