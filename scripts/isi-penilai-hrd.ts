/**
 * SEKALI JALAN (27 November 2026): pasang user "Tim HRD" (alamat pengirim
 * aplikasi) sebagai penilai interview di setiap lowongan yang BELUM punya baris
 * beralamat itu. Lowongan baru mendapatkannya sendiri saat dibuat
 * (`POST /api/hrd/lowongan`). Aturannya di `src/lib/hrd-penilai.ts`.
 *
 *   npm run isi:penilai-hrd                 # rencana saja, tidak menulis
 *   npm run isi:penilai-hrd -- --tulis      # menulis
 *   (produksi: tambah --produksi dan ketik ref proyek — pengaman umum)
 *
 * Baris yang sudah ada — termasuk yang DINONAKTIFKAN HRD — tidak disentuh.
 * Undangan interview yang sudah terkirim tidak berubah: HRD baru mendapat link
 * penilai pada undangan berikutnya (atau "Kirim ulang" ke penilai).
 */
import { pastikanSasaran } from './_sasaran';
pastikanSasaran({ menulis: process.argv.includes('--tulis') });
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const tulis = process.argv.includes('--tulis');

async function main() {
  // Dimuat SESUDAH pastikanSasaran(): hrd-penilai → env.ts memeriksa env saat
  // dimuat, dan impor biasa diangkat ke atas sebelum .env sempat terbaca.
  const { alamatPenilaiHrd, pastikanPenilaiHrd } = await import('../src/lib/hrd-penilai');
  const email = alamatPenilaiHrd();
  if (!email) {
    console.error('SMTP_FROM_EMAIL kosong — tidak tahu alamat kotak HRD. Tidak ada yang ditulis.');
    process.exit(2);
  }
  console.log(`${tulis ? 'MENULIS' : 'RENCANA (tanpa --tulis, tidak menulis)'} — alamat Tim HRD: ${email}\n`);
  const lowongan = await prisma.position.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true, isActive: true, users: { where: { email }, select: { isActive: true } } },
  });
  let dibuat = 0;
  for (const l of lowongan) {
    const ada = l.users[0];
    const ket = ada ? (ada.isActive ? 'sudah ada' : 'sudah ada (nonaktif — dibiarkan)') : tulis ? 'DIBUAT' : 'akan dibuat';
    console.log(`  ${l.isActive ? ' ' : '·'} ${l.name.padEnd(48)} ${ket}`);
    if (!ada && tulis) {
      const h = await pastikanPenilaiHrd(prisma, l.id, null);
      if (h === 'dibuat') dibuat++;
    } else if (!ada) dibuat++;
  }
  console.log(`\n${lowongan.length} lowongan · ${dibuat} ${tulis ? 'dibuat' : 'akan dibuat'} · (· = lowongan ditutup)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
