/**
 * Isi awal tabel `hari_libur` dari `prisma/data/kalender-kerja.json` (fitur #8,
 * 3 Desember 2026). SEKALI JALAN per database, aman diulang.
 *
 *   npm run libur:isi-awal -- --staging            rencana saja, ke staging
 *   npm run libur:isi-awal -- --staging --tulis    simpan, ke staging
 *   npm run libur:isi-awal -- --tulis --produksi   ke produksi — hanya setelah disetujui
 *                                                  (ref proyek diketik, `tolakTulisProduksi()`)
 *
 * Nama KOSONG (keputusan pemilik — diisi admin di layar), sumber = kalimat
 * `sumber` tahun itu di berkas, asal ISI_AWAL. Idempoten: `skipDuplicates` =
 * `ON CONFLICT DO NOTHING` atas tanggal yang unik — baris yang sudah ada (termasuk
 * yang sudah disunting admin) tidak pernah ditimpa.
 */
import { readFileSync } from 'node:fs';

async function utama() {
  const arg = new Set(process.argv.slice(2));
  const TULIS = arg.has('--tulis');
  // Env dimuat SEBELUM Prisma diimpor. Staging lewat pengamannya sendiri (menolak ref produksi);
  // selain itu pengaman umum: menulis ke produksi wajib --produksi + ref diketik.
  if (arg.has('--staging')) await import('./_staging-env');
  else {
    const { pastikanSasaran } = await import('./_sasaran');
    pastikanSasaran({ menulis: TULIS });
  }
  const { refSupabase } = await import('../src/lib/lingkungan');
  const { prisma } = await import('../src/lib/prisma');
  const data = JSON.parse(readFileSync('prisma/data/kalender-kerja.json', 'utf8')) as {
    libur: Record<string, { sumber: string; nasional: string[]; cutiBersama: string[] }>;
  };

  const baris: { tanggal: Date; jenis: string; nama: null; kantorMasuk: boolean; sumber: string; asal: string }[] = [];
  for (const [tahun, t] of Object.entries(data.libur)) {
    for (const x of t.nasional) baris.push({ tanggal: new Date(`${x}T00:00:00.000Z`), jenis: 'NASIONAL', nama: null, kantorMasuk: false, sumber: t.sumber, asal: 'ISI_AWAL' });
    for (const x of t.cutiBersama) baris.push({ tanggal: new Date(`${x}T00:00:00.000Z`), jenis: 'CUTI_BERSAMA', nama: null, kantorMasuk: false, sumber: t.sumber, asal: 'ISI_AWAL' });
    console.log(`${tahun}: ${t.nasional.length} nasional + ${t.cutiBersama.length} cuti bersama`);
  }

  console.log(`\nSasaran: ref ${refSupabase(process.env.DATABASE_URL) ?? 'tak dikenal'}${TULIS ? '' : ' — RENCANA SAJA (tambahkan --tulis)'}`);
  try {
    const sebelum = await prisma.hariLibur.count();
    console.log(`Di database sekarang: ${sebelum} baris. Dari berkas: ${baris.length} baris.`);
    if (!TULIS) return;
    const r = await prisma.$transaction(async (tx) => {
      const masuk = await tx.hariLibur.createMany({ data: baris, skipDuplicates: true });
      if (masuk.count > 0) {
        await tx.catatanPengaturan.create({
          data: { jenis: 'HARI_LIBUR', sasaran: 'isi-awal', sebelum: { jumlah: sebelum }, sesudah: { ditambah: masuk.count, dari: 'kalender-kerja.json' }, olehId: null },
        });
      }
      return masuk.count;
    });
    const sesudah = await prisma.hariLibur.count();
    console.log(`Ditulis: ${r} baris baru (yang sudah ada dilewati). Sekarang: ${sesudah} baris.`);
  } finally {
    await prisma.$disconnect();
  }
}

utama().catch((e) => {
  console.error(e);
  process.exit(1);
});
