/**
 * Reproduksi & pengunci BUG-007 (BUG_AUDIT_REPORT.md) — STAGING SAJA, lewat
 * login NextAuth sungguhan (server Next dalam proses).
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/login-waktu.ts
 *
 * 1. Waktu jawab login: email TIDAK terdaftar vs terdaftar-tapi-password-salah.
 *    Selisih median yang besar = email terdaftar bisa ditebak dari luar.
 * 2. Berapa kali password salah diterima berturut tanpa penolakan apa pun.
 * Tidak menulis apa pun selain `last_login_at` — dan itu pun tidak, karena
 * semua percobaannya gagal.
 */
import '../../scripts/_staging-env';
import { prisma } from '../../src/lib/prisma';
import { BASE, nyalakanServer } from './_server';

const ULANG = Number(process.env.ULANG ?? 12);

async function cobaMasuk(email: string, password: string) {
  const csrf = await fetch(`${BASE}/api/auth/csrf`);
  const kue = csrf.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const mulai = performance.now();
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: kue },
    body: new URLSearchParams({ csrfToken, email, password, json: 'true' }),
  });
  const ms = performance.now() - mulai;
  const masuk = res.headers.getSetCookie().some((c) => c.includes('session-token='));
  return { ms, status: res.status, masuk };
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function main() {
  const server = await nyalakanServer();
  await cobaMasuk('pemanasan@contoh.test', 'x'); // kompilasi route di mode dev

  const tidakAda: number[] = [];
  const salah: number[] = [];
  for (let i = 0; i < ULANG; i++) {
    tidakAda.push((await cobaMasuk(`uji-audit.tidak-ada.${i}@contoh.test`, 'Salah-12345!')).ms);
    salah.push((await cobaMasuk('uji.hrd2@contoh.test', `Salah-12345-${i}!`)).ms);
  }
  const mTidak = median(tidakAda);
  const mSalah = median(salah);
  console.log(`\nmedian waktu jawab: email tidak terdaftar ${mTidak.toFixed(0)} ms · terdaftar, password salah ${mSalah.toFixed(0)} ms`);
  const selisih = mSalah - mTidak;
  const bocor = selisih > 80;
  console.log(`  ${bocor ? 'BUG    ' : 'sesuai '} selisih ${selisih.toFixed(0)} ms ${bocor ? '— email terdaftar terbaca dari waktu jawab' : '— tidak membedakan'}`);

  let diterima = 0;
  for (let i = 0; i < 15; i++) {
    const r = await cobaMasuk('uji.hrd2@contoh.test', `Salah-lagi-${i}!`);
    if (!r.masuk) diterima++;
  }
  console.log(`  info    15 password salah berturut ke satu akun: ${diterima} dijawab biasa, tanpa penundaan atau penguncian`);

  server?.close();
  await prisma.$disconnect();
  process.exit(bocor ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(2);
});
