// Pengaman produksi (putaran 8, 24 Oktober 2026): skrip ini MENULIS ke database.
import { pastikanSasaran } from './_sasaran';
pastikanSasaran({ menulis: true });
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { hash } from 'bcryptjs';
import { prisma } from '../src/lib/prisma';

/**
 * Mengganti password akun HRD/admin.
 *
 *   npm run set-password -- --email admin@infarm.co.id
 *
 * Password diminta lewat prompt, bukan lewat argumen perintah — argumen
 * tersimpan di riwayat terminal dan bisa terbaca orang lain.
 *
 * Wajib dijalankan sebelum aplikasi punya alamat publik: password bawaan
 * hasil seed tertulis apa adanya di .env.example, jadi siapa pun yang
 * menemukan alamatnya bisa masuk.
 */

const MIN_LENGTH = 12;

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

async function main() {
  const email = (arg('email') ?? process.env.SEED_ADMIN_EMAIL ?? '').toLowerCase().trim();
  if (!email) {
    throw new Error('Sertakan email. Contoh: npm run set-password -- --email admin@infarm.co.id');
  }

  const user = await prisma.hrdUser.findUnique({ where: { email } });
  if (!user) throw new Error(`Akun dengan email ${email} tidak ditemukan.`);

  const rl = createInterface({ input: stdin, output: stdout });
  console.log(`\nMengganti password untuk: ${user.name} <${user.email}> (${user.role})`);
  console.log(`Minimal ${MIN_LENGTH} karakter. Ketikan Anda akan terlihat di layar.\n`);

  const password = (await rl.question('Password baru      : ')).trim();
  const confirm = (await rl.question('Ulangi password    : ')).trim();
  rl.close();

  if (password !== confirm) throw new Error('Kedua password tidak sama. Tidak ada yang diubah.');
  if (password.length < MIN_LENGTH) {
    throw new Error(`Password terlalu pendek — minimal ${MIN_LENGTH} karakter.`);
  }
  if (/^changeme/i.test(password)) {
    throw new Error('Jangan pakai password bawaan.');
  }

  await prisma.hrdUser.update({
    where: { id: user.id },
    data: { passwordHash: await hash(password, 12) },
  });

  console.log('\nPassword berhasil diganti.');
  // Sesi yang sedang berjalan TIDAK ikut putus: token NextAuth tidak menyimpan
  // jejak password, jadi tidak ada yang bisa dibandingkan saat request masuk.
  console.log('Password lama tidak bisa dipakai untuk login baru.');
  console.log(
    'Sesi yang sedang aktif tetap berjalan sampai kedaluwarsa. Kalau tujuannya\n' +
      'mengusir seseorang yang sedang masuk, nonaktifkan akunnya lewat menu\n' +
      'Pengguna — itu berlaku seketika.\n',
  );
}

main()
  .catch((e) => {
    console.error(`\n${e instanceof Error ? e.message : e}\n`);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
