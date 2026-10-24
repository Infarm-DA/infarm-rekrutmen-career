/**
 * Menyusun daftar lowongan dari posisi yang selama ini diketik bebas, lalu
 * menyambungkan lamaran dan sesi ke lowongan yang sesuai.
 *
 * Dijalankan SEKALI setelah migrasi. Sesudah itu pemetaan terjadi sendiri di
 * halaman lamaran — tapi lamaran yang sudah tercatat sebelum kolomnya ada tidak
 * akan pernah ikut kalau tidak dirapikan dari sini.
 *
 *   npm run posisi:rapikan            # hanya melihat, tidak mengubah apa pun
 *   npm run posisi:rapikan -- --tulis # benar-benar menyimpan
 *
 * TEKS ASLI TIDAK PERNAH DIUBAH. `positionApplied` dibiarkan apa adanya; yang
 * ditambahkan hanya `positionId` di sebelahnya. Kalau pemetaannya ternyata
 * keliru, keduanya masih bisa dibandingkan — dan itu satu-satunya cara
 * menemukan kekeliruannya.
 *
 * Yang TIDAK dikerjakan skrip ini: menyatukan ejaan yang berbeda jauh.
 * "Staff IT" dan "IT Support" tetap jadi dua lowongan, karena hanya orang yang
 * tahu keduanya sama. Untuk itu ada tombol "Gabungkan" di halaman Lowongan.
 */

// Pengaman produksi (putaran 8, 24 Oktober 2026): skrip ini MENULIS ke database.
import { pastikanSasaran } from './_sasaran';
pastikanSasaran({ menulis: process.argv.includes('--tulis') });
import { PrismaClient } from '@prisma/client';
import { rapikanNama, slugPosisi } from '../src/lib/posisi';

const prisma = new PrismaClient();

const tulis = process.argv.includes('--tulis');

async function main() {
  console.log(
    tulis
      ? '=== MERAPIKAN POSISI — menulis ke database ===\n'
      : '=== MERAPIKAN POSISI — hanya melihat (tambahkan --tulis untuk menyimpan) ===\n',
  );

  // --- 1. Kumpulkan semua ketikan posisi yang ada ---

  const [dariLamaran, dariKandidat] = await Promise.all([
    prisma.application.groupBy({
      by: ['positionApplied'],
      where: { positionApplied: { not: null } },
      _count: { _all: true },
    }),
    prisma.candidate.groupBy({
      by: ['positionApplied'],
      where: { positionApplied: { not: null } },
      _count: { _all: true },
    }),
  ]);

  /**
   * Ejaan digabungkan per bentuk baku. Yang dipilih jadi nama resmi adalah
   * ejaan yang PALING SERING dipakai — bukan yang pertama ditemukan. Ejaan yang
   * dipakai sekali karena salah ketik tidak pantas jadi nama lowongannya.
   */
  const perSlug = new Map<string, { ejaan: Map<string, number>; total: number }>();

  for (const baris of [...dariLamaran, ...dariKandidat]) {
    const nama = rapikanNama(baris.positionApplied ?? '');
    if (!nama) continue;
    const slug = slugPosisi(nama);
    if (!slug) continue;

    const jumlah = baris._count._all ?? 0;
    const masuk = perSlug.get(slug) ?? { ejaan: new Map(), total: 0 };
    masuk.ejaan.set(nama, (masuk.ejaan.get(nama) ?? 0) + jumlah);
    masuk.total += jumlah;
    perSlug.set(slug, masuk);
  }

  if (perSlug.size === 0) {
    console.log('Tidak ada posisi yang tercatat. Tidak ada yang perlu dirapikan.');
    return;
  }

  // --- 2. Laporkan apa yang akan terjadi ---

  const sudahAda = await prisma.position.findMany({ select: { slug: true, name: true } });
  const slugAda = new Map(sudahAda.map((p) => [p.slug, p.name]));

  console.log(`Ditemukan ${perSlug.size} lowongan dari ${jumlahEjaan(perSlug)} ejaan berbeda.\n`);

  const urut = [...perSlug.entries()].sort((a, b) => b[1].total - a[1].total);

  for (const [slug, isi] of urut) {
    const nama = ejaanTerbanyak(isi.ejaan);
    const lama = slugAda.get(slug);
    const tanda = lama ? 'sudah ada' : 'BARU';
    console.log(`  ${nama.padEnd(38)} ${String(isi.total).padStart(4)}×  [${tanda}]`);

    // Ejaan yang menyatu diumumkan satu per satu. Inilah bukti bahwa skrip ini
    // memang mengerjakan sesuatu — dan sekaligus kesempatan melihat kalau ada
    // dua hal berbeda yang keliru disatukan.
    if (isi.ejaan.size > 1) {
      const lain = [...isi.ejaan.entries()]
        .filter(([e]) => e !== nama)
        .map(([e, n]) => `“${e}” (${n}×)`)
        .join(', ');
      console.log(`      ↳ menyatu dengan: ${lain}`);
    }
  }

  if (!tulis) {
    console.log('\nTidak ada yang diubah. Jalankan ulang dengan --tulis untuk menyimpan.');
    return;
  }

  // --- 3. Simpan ---

  console.log('\nMenyimpan…');

  const idPerSlug = new Map<string, string>();
  for (const [slug, isi] of urut) {
    const nama = ejaanTerbanyak(isi.ejaan);
    const posisi = await prisma.position.upsert({
      where: { slug },
      update: {}, // nama yang sudah ada tidak ditimpa
      create: { name: nama, slug },
      select: { id: true },
    });
    idPerSlug.set(slug, posisi.id);
  }
  console.log(`  ${idPerSlug.size} lowongan tersimpan.`);

  // Lamaran: hanya yang belum punya lowongan. Yang sudah punya tidak disentuh —
  // bisa jadi sudah dibetulkan orang lewat halaman Lowongan, dan skrip ini tidak
  // boleh membatalkan koreksi manusia.
  let lamaranTersambung = 0;
  const lamaran = await prisma.application.findMany({
    where: { positionId: null, positionApplied: { not: null } },
    select: { id: true, positionApplied: true },
  });
  for (const a of lamaran) {
    const id = idPerSlug.get(slugPosisi(rapikanNama(a.positionApplied ?? '')));
    if (!id) continue;
    await prisma.application.update({ where: { id: a.id }, data: { positionId: id } });
    lamaranTersambung += 1;
  }
  console.log(`  ${lamaranTersambung} lamaran disambungkan.`);

  /**
   * Sesi mengambil lowongan dari LAMARANNYA lebih dulu, baru dari ketikan
   * kandidat.
   *
   * Urutannya penting: yang di lamaran ditulis HRD, yang di formulir ditulis
   * kandidat. Kalau keduanya berbeda, yang benar hampir selalu yang pertama —
   * kandidat kerap menulis jabatan yang diinginkannya, bukan lowongan yang
   * sedang dibuka.
   */
  let sesiTersambung = 0;
  const sesi = await prisma.testSession.findMany({
    where: { positionId: null },
    select: {
      id: true,
      candidate: { select: { positionApplied: true } },
      applications: { select: { positionApplied: true, positionId: true }, take: 1 },
    },
  });
  for (const s of sesi) {
    const dariLamaranSesi = s.applications[0];
    const id =
      dariLamaranSesi?.positionId ??
      idPerSlug.get(slugPosisi(rapikanNama(dariLamaranSesi?.positionApplied ?? ''))) ??
      idPerSlug.get(slugPosisi(rapikanNama(s.candidate?.positionApplied ?? '')));
    if (!id) continue;
    await prisma.testSession.update({ where: { id: s.id }, data: { positionId: id } });
    sesiTersambung += 1;
  }
  console.log(`  ${sesiTersambung} sesi kandidat disambungkan.`);

  const sisaLamaran = await prisma.application.count({
    where: { positionId: null, positionApplied: { not: null } },
  });
  const sisaSesi = await prisma.testSession.count({ where: { positionId: null } });

  console.log('\nSelesai.');
  if (sisaLamaran > 0 || sisaSesi > 0) {
    console.log(
      `Masih ada ${sisaLamaran} lamaran dan ${sisaSesi} sesi tanpa lowongan — ` +
        'itu yang memang tidak pernah punya keterangan posisi sama sekali. ' +
        'Isi sendiri dari halaman lamaran kalau perlu.',
    );
  }
}

function jumlahEjaan(peta: Map<string, { ejaan: Map<string, number> }>) {
  let n = 0;
  for (const isi of peta.values()) n += isi.ejaan.size;
  return n;
}

function ejaanTerbanyak(ejaan: Map<string, number>): string {
  let terbaik = '';
  let jumlah = -1;
  for (const [teks, n] of ejaan) {
    if (n > jumlah) {
      terbaik = teks;
      jumlah = n;
    }
  }
  return terbaik;
}

main()
  .catch((e) => {
    console.error('\nGagal:', e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
