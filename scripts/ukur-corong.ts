/**
 * UKUR BEBAN halaman Progress rekrutmen — BACA SAJA, tidak menulis apa pun.
 *
 *   npx tsx scripts/ukur-corong.ts                 # 5 putaran
 *   npx tsx scripts/ukur-corong.ts --putaran 10
 *
 * Yang diukur adalah kueri yang dijalankan `page.tsx` setiap kali halaman
 * dimuat ulang — termasuk setiap `router.refresh()` sesudah HRD menekan tombol
 * keputusan:
 *
 *  1. `bacaCorongRingkas()` — seluruh baris corong, tanpa batas
 *  2. `ringkasTabCorong()` — `tahapLamaran()` atas setiap baris (CPU saja)
 *  3. baris satu halaman dengan `ISI_LAMARAN` (include, termasuk `bodyText` &
 *     `rawData`) — dibandingkan dengan versi tanpa kedua kolom itu
 *  4. `berlink` (take 300) dan `groupBy applicantEmail`
 *
 * "Byte" di sini = panjang JSON hasilnya, perkiraan muatan yang sampai ke
 * aplikasi. Bukan angka tagihan persis — protokol Postgres punya kepala per
 * baris — tapi polanya (tumbuh lurus mengikuti jumlah baris) yang dicari.
 *
 * Skrip ini dipakai SEBELUM dan SESUDAH perbaikan supaya bisa dibandingkan.
 */
import { PrismaClient, ApplicationStatus, Prisma } from '@prisma/client';

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const PUTARAN = Math.max(1, Number(arg('putaran')) || 5);

// Klien yang mencatat setiap kueri, dipasang SEBELUM modul aplikasi diimpor:
// `src/lib/prisma.ts` memakai `globalThis.prisma` kalau sudah ada.
const klien = new PrismaClient({ log: [{ emit: 'event', level: 'query' }] });
let jumlahKueri = 0;
let msKueri = 0;
klien.$on('query', (e) => {
  jumlahKueri += 1;
  msKueri += e.duration;
});
(globalThis as unknown as { prisma: PrismaClient }).prisma = klien;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const kb = (b: number) => `${(b / 1024).toFixed(1)} KB`;

async function ukur<T>(label: string, kerja: () => Promise<T>) {
  const waktu: number[] = [];
  const kueri: number[] = [];
  let hasil!: T;
  for (let i = 0; i < PUTARAN; i++) {
    jumlahKueri = 0;
    msKueri = 0;
    const t0 = performance.now();
    hasil = await kerja();
    waktu.push(performance.now() - t0);
    kueri.push(jumlahKueri);
  }
  const byte = Buffer.byteLength(JSON.stringify(hasil ?? null));
  console.log(
    `  ${label.padEnd(44)} ${String(Math.round(median(waktu))).padStart(6)} ms   ${kb(byte).padStart(10)}   ${median(kueri)} kueri`,
  );
  return hasil;
}

async function main() {
  const { bacaCorongRingkas, ringkasTabCorong } = await import('../src/lib/hitung-tab');
  const { ringkasSemuaLowongan } = await import('../src/lib/screening-paket');

  console.log(`\nPutaran per pengukuran: ${PUTARAN} (yang dilaporkan median)\n`);

  // ---------- Ukuran data ----------
  const [total, corong, kotak] = await Promise.all([
    klien.application.count(),
    klien.application.count({
      where: {
        OR: [
          { testSessionId: { not: null } },
          { screenings: { some: {} } },
          { status: { notIn: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] } },
        ],
      },
    }),
    klien.application.count({
      where: {
        testSessionId: null,
        screenings: { none: {} },
        status: { in: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] },
      },
    }),
  ]);
  const [kolomBesar] = await klien.$queryRawUnsafe<
    { body: number; raw: number; baris: number }[]
  >(
    `select coalesce(avg(octet_length(body_text)),0)::float8 body,
            coalesce(avg(pg_column_size(raw_data)),0)::float8 raw,
            coalesce(avg(pg_column_size(a.*)),0)::float8 baris
       from applications a`,
  );
  console.log('Data sekarang');
  console.log(`  seluruh lamaran        : ${total}`);
  console.log(`  di kotak masuk (COUNT) : ${kotak}`);
  console.log(`  di CORONG (dibaca utuh): ${corong}`);
  console.log(
    `  rata-rata per lamaran  : baris ${kb(kolomBesar.baris)}, body_text ${kb(kolomBesar.body)}, raw_data ${kb(kolomBesar.raw)}`,
  );

  // Pertumbuhan corong per bulan (menurut tanggal lamaran masuk).
  const perBulan = await klien.$queryRawUnsafe<{ bulan: string; corong: number; semua: number }[]>(
    `select to_char(date_trunc('month', received_at), 'YYYY-MM') bulan,
            count(*) filter (where test_session_id is not null
                               or status not in ('NEW','IGNORED')
                               or exists (select 1 from screening_submissions s where s.application_id = a.id))::int corong,
            count(*)::int semua
       from applications a group by 1 order by 1`,
  );
  console.log('\nLamaran per bulan masuk (corong / semua)');
  for (const r of perBulan) console.log(`  ${r.bulan}  ${String(r.corong).padStart(6)} / ${r.semua}`);

  // ---------- Kueri per muat ulang ----------
  console.log('\nPer muat ulang halaman                         waktu       muatan   kueri');
  const lowongan = await ringkasSemuaLowongan();
  const lowonganBerujian = new Set(
    lowongan.filter((l) => l.ujian.length > 0 || l.dilewati.length > 0).map((l) => l.id),
  );

  const baris = await ukur('bacaCorongRingkas()', () => bacaCorongRingkas());

  // CPU tahapLamaran — tanpa database.
  const cpu: number[] = [];
  let ringkas!: ReturnType<typeof ringkasTabCorong>;
  for (let i = 0; i < PUTARAN; i++) {
    const t0 = performance.now();
    ringkas = ringkasTabCorong(baris, lowonganBerujian, new Date());
    cpu.push(performance.now() - t0);
  }
  console.log(`  ${'ringkasTabCorong() — CPU'.padEnd(44)} ${median(cpu).toFixed(1).padStart(6)} ms`);
  console.log('    angka tab corong:', JSON.stringify(ringkas.jumlah));

  // Proyeksi CPU: baris corong yang ada digandakan sampai N, lalu dihitung.
  // Tanpa database — yang diukur cuma `tahapLamaran()` + pengurutan.
  if (baris.length > 0) {
    for (const n of [10_000, 50_000, 250_000]) {
      const sintetis = Array.from({ length: n }, (_, i) => ({ ...baris[i % baris.length], id: `x${i}` }));
      const t0 = performance.now();
      ringkasTabCorong(sintetis, lowonganBerujian, new Date());
      const ms = performance.now() - t0;
      const byte = Buffer.byteLength(JSON.stringify(sintetis));
      console.log(
        `    proyeksi ${String(n).padStart(7)} baris corong: CPU ${ms.toFixed(0).padStart(5)} ms, muatan ±${(byte / 1024 / 1024).toFixed(1)} MB`,
      );
    }
  }

  const id20 = ringkas.idPerTab.LOLOS_CV.slice(0, 20);
  const id20lain = id20.length ? id20 : baris.slice(0, 20).map((b) => b.id);

  const ISI = {
    attachments: {
      select: { id: true, filename: true, sizeBytes: true, imapPartId: true, mimeType: true },
    },
    handledBy: { select: { name: true } },
    importedBy: { select: { name: true } },
    testSession: {
      select: {
        id: true,
        status: true,
        hiringDecision: true,
        positionId: true,
        attempts: { select: { status: true, testDefinition: { select: { code: true } } } },
        interviewAt: true,
        interviewMinutes: true,
        progress: {
          select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true },
        },
        candidate: { select: { fullName: true, email: true, phone: true } },
      },
    },
    screenings: {
      orderBy: { createdAt: 'desc' as const },
      take: 4,
      select: {
        id: true,
        jenis: true,
        status: true,
        expiresAt: true,
        firstAccessAt: true,
        agreedAt: true,
        declinedAt: true,
        hasilTinjauan: true,
        createdAt: true,
      },
    },
  } as const;

  // Seluruh kolom skalar KECUALI dua yang besar.
  const TANPA_BESAR = Object.fromEntries(
    Object.values(Prisma.ApplicationScalarFieldEnum)
      .filter((k) => k !== 'bodyText' && k !== 'rawData')
      .map((k) => [k, true]),
  ) as Record<string, true>;

  await ukur('20 baris, include (sekarang)', () =>
    klien.application.findMany({ where: { id: { in: id20lain } }, include: ISI }),
  );
  await ukur('20 baris kotak masuk, include (sekarang)', () =>
    klien.application.findMany({
      where: { status: { in: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] }, testSessionId: null, screenings: { none: {} } },
      orderBy: { receivedAt: 'desc' },
      take: 20,
      include: ISI,
    }),
  );
  await ukur('20 baris kotak masuk, tanpa body/raw', () =>
    klien.application.findMany({
      where: { status: { in: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] }, testSessionId: null, screenings: { none: {} } },
      orderBy: { receivedAt: 'desc' },
      take: 20,
      select: { ...TANPA_BESAR, ...ISI },
    }),
  );
  await ukur('groupBy applicantEmail (LINKED)', () =>
    klien.application.groupBy({
      by: ['applicantEmail'],
      where: { status: ApplicationStatus.LINKED },
      _count: { _all: true },
    }),
  );
  await ukur('berlink (take 300)', () =>
    klien.application.findMany({
      where: {
        status: ApplicationStatus.LINKED,
        testSessionId: { not: null },
        positionApplied: { not: null },
      },
      orderBy: { handledAt: 'desc' },
      take: 300,
      select: {
        positionApplied: true,
        handledAt: true,
        testSession: {
          select: { attempts: { select: { testDefinition: { select: { code: true } } } } },
        },
      },
    }),
  );
  await ukur('ringkasSemuaLowongan()', () => ringkasSemuaLowongan());

  console.log(
    `\nPer baris corong: ±${kb(Buffer.byteLength(JSON.stringify(baris)) / Math.max(1, baris.length))} JSON`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => klien.$disconnect());
