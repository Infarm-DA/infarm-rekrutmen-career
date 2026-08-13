import { compare } from 'bcryptjs';
import { prisma } from '../src/lib/prisma';

/**
 * Memeriksa keadaan akun HRD.
 *
 *   npm run cek:akun
 *
 * Hanya membaca — tidak mengubah password, peran, atau status siapa pun.
 *
 * Yang paling penting diperiksa: apakah masih ada akun yang memakai password
 * bawaan. Password bawaan hasil seed tertulis apa adanya di `.env.example`, yang
 * ikut terbawa ke mana pun repo ini disalin — jadi siapa pun yang menemukan
 * alamat aplikasinya bisa masuk tanpa menebak apa pun.
 *
 * Password sungguhannya tidak bisa dibaca dari sini dan memang tidak disimpan;
 * yang ada hanya hasil pengacakannya. Yang dilakukan skrip ini adalah mencoba
 * beberapa password bawaan yang umum dan melaporkan kalau ada yang cocok.
 */
const BAWAAN = ['ChangeMe123!', 'ChangeMe123', 'admin123', 'password', 'Password123!'];

function baris(label: string, nilai: string) {
  console.log(`    ${label.padEnd(14)}: ${nilai}`);
}

async function main() {
  const akun = await prisma.hrdUser.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      name: true,
      email: true,
      role: true,
      isActive: true,
      passwordHash: true,
      updatedAt: true,
    },
  });

  if (akun.length === 0) {
    console.log('\nBelum ada akun HRD sama sekali. Jalankan `npm run db:seed`.\n');
    return;
  }

  console.log(`\n${akun.length} akun HRD:\n`);

  let bahaya = 0;
  for (const a of akun) {
    let cocok: string | null = null;
    for (const p of BAWAAN) {
      if (await compare(p, a.passwordHash)) {
        cocok = p;
        break;
      }
    }
    if (cocok) bahaya += 1;

    console.log(`  ${a.name} <${a.email}>`);
    baris('peran', a.role);
    baris('status', a.isActive ? 'aktif' : 'NONAKTIF — tidak bisa login');
    baris('terakhir diubah', a.updatedAt.toISOString().slice(0, 16).replace('T', ' ') + ' UTC');
    baris('password', cocok ? `MASIH BAWAAN ("${cocok}")` : 'bukan password bawaan');
    console.log('');
  }

  const adminAktif = akun.filter((a) => a.role === 'ADMIN' && a.isActive).length;
  console.log(`Admin aktif: ${adminAktif}`);

  if (adminAktif === 0) {
    console.log(
      'PERINGATAN: tidak ada admin yang aktif. Tidak ada yang bisa mengelola\n' +
        'pengguna sampai salah satu diaktifkan lewat database.',
    );
  }

  if (bahaya > 0) {
    console.log(
      `\nPERINGATAN: ${bahaya} akun masih memakai password bawaan.\n` +
        'Ganti dengan: npm run set-password -- --email alamat@infarm.co.id\n',
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    '\nTidak ada akun yang memakai password bawaan yang dikenal skrip ini.\n' +
      '\nCatatan jujur: ini tidak membuktikan passwordnya kuat — hanya membuktikan\n' +
      'bukan salah satu bawaan yang tertulis di berkas contoh.\n',
  );
}

main()
  .catch((e) => {
    console.error(`\n${e instanceof Error ? e.message : e}\n`);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
