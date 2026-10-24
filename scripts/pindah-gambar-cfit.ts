/**
 * Memindahkan gambar soal CFIT (asli + contoh) dari repo ke bucket PRIVAT
 * Supabase `soal-cfit` — SEKALI JALAN, Tahap H6.
 *
 *   npm run cfit:pindah-gambar             # rencana saja, tanpa menulis apa pun
 *   npm run cfit:pindah-gambar -- --tulis  # benar-benar mengunggah & mencatat
 *
 * Butuh DATABASE_URL + SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY di `.env` akar.
 *
 * Untuk tiap soal aktif yang BELUM punya gambar berlaku:
 *   1. unggah berkas repo ke jalur baru (`asli/14/<id>.jpg`, tidak pernah menimpa),
 *   2. UNDUH BALIK dan bandingkan sidiknya,
 *   3. baru sesudah itu tulis baris `gambar_soal_cfit` berlaku (asal BERKAS_REPO).
 *
 * Aman dijalankan ulang: soal yang sudah punya gambar berlaku dilewati.
 * Bucket dibuat PRIVAT kalau belum ada; skrip menolak berjalan kalau bucket-nya
 * publik. Kunci tidak pernah dicetak.
 */

// Pengaman produksi (putaran 8, 24 Oktober 2026): skrip ini MENULIS ke database.
import { pastikanSasaran } from './_sasaran';
pastikanSasaran({ menulis: process.argv.includes('--tulis') });
import { randomUUID } from 'node:crypto';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
  const tulis = process.argv.includes('--tulis');
  const { prisma } = await import('../src/lib/prisma');
  const { storageGambar, bacaBucket, buatBucket, unggahGambar, unduhGambar, SUDAH_ADA_SETELAH_ULANG } = await import(
    '../src/lib/cfit-gambar-storage'
  );
  /**
   * Penulisan database diulang kalau sambungannya putus. Aman: `id` dan `letak`
   * unik, jadi percobaan ulang atas tulisan yang ternyata sudah masuk ditolak
   * (P2002) — dan itu dibaca sebagai berhasil.
   */
  const ulangi = async (kerja: () => Promise<unknown>) => {
    for (let coba = 1; ; coba++) {
      try {
        await kerja();
        return;
      } catch (e) {
        if ((e as { code?: string }).code === 'P2002') return;
        if (coba >= 4) throw e;
        await new Promise((r) => setTimeout(r, 3000 * coba));
      }
    }
  };
  const { definisiBank, bacaBerkasRepo, folderRepo, namaBerkasRepo } = await import('../src/lib/cfit-gambar');
  const { letakGambarCfit, ukuranJpeg, BUCKET_GAMBAR_CFIT } = await import('../src/lib/cfit-gambar-aturan');
  const { sidikIsi } = await import('../src/lib/cfit-gambar-simpan');
  const { catatPengaturan } = await import('../src/lib/catatan-pengaturan');

  const cfg = storageGambar();
  if (!cfg) {
    console.error('✗ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum terbaca dari .env.');
    process.exit(1);
  }

  const bucket = await bacaBucket(cfg);
  if (!bucket.ada && bucket.tidakMenjawab) {
    console.error(`✗ Supabase Storage tidak menjawab (${bucket.pesan}). Periksa sambungan internet lalu jalankan ulang — tidak ada yang ditulis.`);
    process.exit(1);
  }
  if (bucket.ada && bucket.publik) {
    console.error(`✗ Bucket "${BUCKET_GAMBAR_CFIT}" PUBLIK. Jadikan privat di dashboard Supabase dulu — bank soal tidak boleh punya alamat publik.`);
    process.exit(1);
  }
  if (!bucket.ada) {
    if (!tulis) {
      console.log(`• Bucket "${BUCKET_GAMBAR_CFIT}" belum ada — akan dibuat PRIVAT saat --tulis.`);
    } else {
      const gagal = await buatBucket(cfg);
      if (gagal) {
        console.error(`✗ Gagal membuat bucket: ${gagal}`);
        process.exit(1);
      }
      console.log(`✓ Bucket "${BUCKET_GAMBAR_CFIT}" dibuat (privat, hanya JPEG).`);
    }
  } else {
    console.log(`✓ Bucket "${BUCKET_GAMBAR_CFIT}" ada dan privat.`);
  }

  let masalah = 0;
  for (const bank of ['ASLI', 'CONTOH'] as const) {
    const def = await definisiBank(bank);
    if (!def) {
      console.log(`\n• Bank ${bank}: definisi test belum ada — dilewati.`);
      continue;
    }
    const soal = await prisma.testItem.findMany({
      where: { testDefinitionId: def.id, isActive: true },
      orderBy: { itemNumber: 'asc' },
      select: { itemNumber: true },
    });
    const sudah = new Set(
      (
        await prisma.gambarSoalCfit.findMany({
          where: { testDefinitionId: def.id, berlaku: true },
          select: { itemNumber: true },
        })
      ).map((g) => g.itemNumber),
    );
    console.log(`\nBank ${bank} (${def.code}) — ${soal.length} soal, ${sudah.size} sudah di bucket, sumber ${folderRepo(bank)}/`);

    let dipindah = 0;
    for (const { itemNumber } of soal) {
      if (sudah.has(itemNumber)) continue;
      const repo = await bacaBerkasRepo(itemNumber, bank);
      const ukuran = repo ? ukuranJpeg(repo.isi) : null;
      if (!repo || !ukuran) {
        console.log(`  ✗ soal ${itemNumber}: ${folderRepo(bank)}/${namaBerkasRepo(itemNumber)} tidak ada atau bukan JPEG`);
        masalah++;
        continue;
      }
      const sidik = sidikIsi(repo.isi);
      if (!tulis) {
        console.log(`  • soal ${itemNumber}: akan dipindah (${ukuran.lebar}×${ukuran.tinggi}, ${repo.isi.length} byte)`);
        continue;
      }
      // Satu soal yang gagal (sambungan putus) tidak menghentikan sisanya — jalankan
      // ulang skripnya; soal yang sudah berhasil dilewati.
      try {
        const id = randomUUID();
        const letak = letakGambarCfit(bank, itemNumber, id);
        const gagal = await unggahGambar(letak, repo.isi, cfg);
        if (gagal && gagal !== SUDAH_ADA_SETELAH_ULANG) {
          console.log(`  ✗ soal ${itemNumber}: ${gagal}`);
          masalah++;
          continue;
        }
        const balik = await unduhGambar(letak, cfg, 4);
        if (!balik || sidikIsi(balik) !== sidik) {
          console.log(`  ✗ soal ${itemNumber}: berkas di bucket tidak terbaca balik sama persis — baris TIDAK ditulis`);
          masalah++;
          continue;
        }
        await ulangi(() =>
          prisma.gambarSoalCfit.create({
            data: {
              id,
              testDefinitionId: def.id,
              itemNumber,
              letak,
              lebar: ukuran.lebar,
              tinggi: ukuran.tinggi,
              ukuran: repo.isi.length,
              sidik,
              berlaku: true,
              asal: 'BERKAS_REPO',
              alasan: `Dipindah dari ${folderRepo(bank)}/${namaBerkasRepo(itemNumber)} (Tahap H6)`,
              dibuatOlehId: null,
            },
          }),
        );
        dipindah++;
        console.log(`  ✓ soal ${itemNumber} → ${letak}`);
      } catch (e) {
        console.log(`  ✗ soal ${itemNumber}: ${e instanceof Error ? e.message.split('\n').pop() : e}`);
        masalah++;
      }
    }
    if (tulis && dipindah > 0) {
      await prisma.$transaction((tx) =>
        catatPengaturan(tx, {
          jenis: 'GAMBAR_CFIT',
          sasaran: def.code,
          sebelum: null,
          sesudah: { dipindahDariRepo: dipindah },
          olehId: null,
        }),
      );
    }
    console.log(`  ${tulis ? `${dipindah} dipindah` : 'rencana saja'}.`);
  }

  await prisma.$disconnect();
  if (!tulis) console.log('\nBelum ada yang ditulis. Jalankan dengan -- --tulis untuk memindahkan.');
  if (masalah > 0) {
    console.error(`\n✗ ${masalah} soal bermasalah.`);
    process.exit(1);
  }
  if (tulis) console.log('\nLanjutkan dengan: npm run periksa:gambar-cfit');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
