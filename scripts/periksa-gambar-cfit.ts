/**
 * Memeriksa gambar soal CFIT di bucket Supabase — HANYA MEMBACA (Tahap H6).
 *
 *   npm run periksa:gambar-cfit
 *
 * Inilah syarat sebelum Deploy 2 (membuang cadangan berkas repo dan baris
 * `outputFileTracingIncludes`-nya): harus BERSIH di database produksi.
 *
 * Yang diperiksa: bucket ada & PRIVAT; setiap soal aktif bank asli dan contoh
 * punya tepat SATU gambar berlaku; berkasnya terunduh; sidik & lebarnya cocok
 * dengan barisnya. Soal yang gambarnya sudah diganti lewat layar disebut
 * sebagai keterangan (berbeda dari arsip repo itu memang wajar).
 */

import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
  const { prisma } = await import('../src/lib/prisma');
  const { storageGambar, bacaBucket, unduhGambar } = await import('../src/lib/cfit-gambar-storage');
  const { definisiBank, bacaBerkasRepo } = await import('../src/lib/cfit-gambar');
  const { ukuranJpeg, BUCKET_GAMBAR_CFIT, LEBAR_MIN_GANTI } = await import('../src/lib/cfit-gambar-aturan');
  const { sidikIsi } = await import('../src/lib/cfit-gambar-simpan');

  const cfg = storageGambar();
  if (!cfg) {
    console.error('✗ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum terbaca dari .env.');
    process.exit(1);
  }
  let masalah = 0;
  const bucket = await bacaBucket(cfg);
  if (!bucket.ada) {
    console.error(`✗ Bucket "${BUCKET_GAMBAR_CFIT}" tidak terbaca (${bucket.pesan}).`);
    process.exit(1);
  }
  if (bucket.publik) {
    console.error(`✗ Bucket "${BUCKET_GAMBAR_CFIT}" PUBLIK — jadikan privat sekarang juga.`);
    masalah++;
  } else {
    console.log(`✓ Bucket "${BUCKET_GAMBAR_CFIT}" privat.`);
  }

  for (const bank of ['ASLI', 'CONTOH'] as const) {
    const def = await definisiBank(bank);
    if (!def) {
      console.log(`\n• Bank ${bank}: definisi test belum ada.`);
      continue;
    }
    const soal = await prisma.testItem.findMany({
      where: { testDefinitionId: def.id, isActive: true },
      orderBy: { itemNumber: 'asc' },
      select: { itemNumber: true },
    });
    const baris = await prisma.gambarSoalCfit.findMany({
      where: { testDefinitionId: def.id, berlaku: true },
      select: { itemNumber: true, letak: true, sidik: true, lebar: true, asal: true },
    });
    console.log(`\nBank ${bank} (${def.code}) — ${soal.length} soal`);
    let baik = 0;
    let diganti = 0;
    let kecil = 0;
    for (const { itemNumber } of soal) {
      const b = baris.filter((x) => x.itemNumber === itemNumber);
      if (b.length !== 1) {
        console.log(`  ✗ soal ${itemNumber}: ${b.length} gambar berlaku (harus tepat 1)`);
        masalah++;
        continue;
      }
      const isi = await unduhGambar(b[0].letak, cfg);
      if (!isi) {
        console.log(`  ✗ soal ${itemNumber}: ${b[0].letak} tidak terunduh`);
        masalah++;
        continue;
      }
      if (sidikIsi(isi) !== b[0].sidik) {
        console.log(`  ✗ soal ${itemNumber}: sidik berkas di bucket berbeda dari barisnya`);
        masalah++;
        continue;
      }
      if (ukuranJpeg(isi)?.lebar !== b[0].lebar) {
        console.log(`  ✗ soal ${itemNumber}: lebar berkas berbeda dari barisnya`);
        masalah++;
        continue;
      }
      const repo = await bacaBerkasRepo(itemNumber, bank);
      if (b[0].asal === 'GANTI' || (repo && sidikIsi(repo.isi) !== b[0].sidik)) diganti++;
      if (b[0].lebar < LEBAR_MIN_GANTI) kecil++;
      baik++;
    }
    console.log(`  ${baik}/${soal.length} terbaca dari bucket · ${diganti} sudah diganti lewat layar (berbeda dari arsip repo) · ${kecil} di bawah ${LEBAR_MIN_GANTI} px`);
  }

  await prisma.$disconnect();
  if (masalah > 0) {
    console.error(`\n✗ ${masalah} masalah — JANGAN lanjut ke Deploy 2.`);
    process.exit(1);
  }
  console.log('\n✓ Bersih: semua gambar soal terbaca dari bucket.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
