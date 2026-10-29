/**
 * Reproduksi & pengunci BUG-007 (BUG_AUDIT_REPORT.md) — STAGING SAJA, surat
 * DITAHAN, lewat login NextAuth sungguhan di `npm run dev:staging`.
 * Menggantikan login-waktu.ts.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npm run dev:staging      # terminal lain
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/login-batas.ts
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/bersihkan.ts --hapus
 *
 * Memakai akun HRD uji SENDIRI (`uji-audit.login.*@contoh.test`) — akun uji.*
 * tidak pernah dikunci. Di luar Vercel semua IP tercatat "lokal", jadi uji
 * batas IP sempat menahan semua login lokal; catatan percobaan milik skrip ini
 * dihapus di sela tiap bagian dan di akhir.
 *
 *   1. waktu jawab: email tidak terdaftar vs terdaftar-password-salah
 *   2. 5 gagal per email → ditahan, termasuk password BENAR; pesan & waktunya
 *      sama untuk email terdaftar maupun tidak
 *   3. login berhasil mereset hitungan email
 *   4. 20 gagal per IP (email berbeda-beda) → ditahan
 *   5. catatan lebih dari 24 jam dibuang
 * Keluar 1 kalau salah satu tidak sesuai.
 */
import { pastikanStaging } from './_pengaman';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { hash } from 'bcryptjs';
import { prisma } from '../../src/lib/prisma';
import { PESAN_LOGIN_DITAHAN } from '../../src/lib/batas-login';
import { BASE } from './_server';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; hrd?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.hrd ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};

let tidakSesuai = 0;
function hasil(nama: string, ok: boolean, rinci: string) {
  if (!ok) tidakSesuai++;
  console.log(`  ${ok ? 'sesuai ' : 'TIDAK  '} ${nama} — ${rinci}`);
}
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/** Sampel per sisi. Tiap login kini memuat 4–5 kueri ke Supabase dari laptop —
 * derau jaringannya ratusan ms, jadi sampel kecil tidak cukup. */
const SAMPEL = Number(process.env.SAMPEL ?? 20);

type Hasil = { ms: number; masuk: boolean; ditahan: boolean };
async function cobaMasuk(email: string, password: string): Promise<Hasil> {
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
  const badan = await res.text();
  const masuk = res.headers.getSetCookie().some((c) => c.includes('session-token='));
  const ditahan = decodeURIComponent(badan.replace(/\+/g, ' ')).includes(PESAN_LOGIN_DITAHAN);
  return { ms, masuk, ditahan };
}

/** milik skrip ini: hanya catatan percobaan beremail uji-audit.* */
const buangCatatanSendiri = () => prisma.percobaanLogin.deleteMany({ where: { email: { startsWith: 'uji-audit.' } } });

async function main() {
  await pastikanStaging({ server: BASE });
  const stamp = Date.now();
  const SANDI = `Uji-Audit-${stamp}!`;
  const emailAkun = `uji-audit.login.${stamp}@contoh.test`;
  const akun = await prisma.hrdUser.create({
    data: { email: emailAkun, name: 'UJI-AUDIT — Login', role: 'HRD', passwordHash: await hash(SANDI, 12), isActive: true },
  });
  id.hrd!.push(akun.id);
  simpanId();
  const lainLokal = await prisma.percobaanLogin.count({
    where: { ip: 'lokal', email: { not: { startsWith: 'uji-audit.' } }, waktu: { gt: new Date(Date.now() - 15 * 60_000) } },
  });
  console.log(`catatan gagal "lokal" 15 menit terakhir di luar skrip ini: ${lainLokal}`);
  if (lainLokal > 0) throw new Error('Ada percobaan login lain dari "lokal" — uji batas IP akan bercampur. Tunggu 15 menit.');

  await cobaMasuk(`uji-audit.pemanasan.${stamp}@contoh.test`, 'x'); // kompilasi route di mode dev
  await buangCatatanSendiri();

  console.log('\n1. waktu jawab (belum ditahan)');
  {
    const tidakAda: number[] = [];
    const salah: number[] = [];
    for (let i = 0; i < SAMPEL; i++) {
      tidakAda.push((await cobaMasuk(`uji-audit.tidak-ada.${stamp}.${i}@contoh.test`, 'Salah-12345!')).ms);
      salah.push((await cobaMasuk(emailAkun, `Salah-${i}!`)).ms);
      if (i % 2 === 1) await buangCatatanSendiri(); // tetap di bawah batas email & IP
    }
    await buangCatatanSendiri();
    const selisih = median(salah) - median(tidakAda);
    hasil('email terdaftar tidak terbaca dari waktu jawab', Math.abs(selisih) <= 80, `median ${median(tidakAda).toFixed(0)} vs ${median(salah).toFixed(0)} ms (selisih ${selisih.toFixed(0)})`);
  }

  console.log('\n2. batas per email (5 gagal / 15 menit)');
  {
    const emailHantu = `uji-audit.hantu.${stamp}@contoh.test`;
    const gagalAkun: boolean[] = [];
    for (let i = 0; i < 5; i++) gagalAkun.push((await cobaMasuk(emailAkun, `Salah-${i}!`)).ditahan);
    hasil('lima percobaan pertama dijawab biasa', gagalAkun.every((d) => !d), JSON.stringify(gagalAkun));
    const benar = await cobaMasuk(emailAkun, SANDI);
    hasil('percobaan ke-6 dengan password BENAR ditahan', benar.ditahan && !benar.masuk, `ditahan=${benar.ditahan} masuk=${benar.masuk}`);
    for (let i = 0; i < 5; i++) await cobaMasuk(emailHantu, `Salah-${i}!`);
    const tahanAkun: number[] = [];
    const tahanHantu: number[] = [];
    let pesanSama = true;
    for (let i = 0; i < SAMPEL; i++) {
      const a = await cobaMasuk(emailAkun, 'Salah!');
      const h = await cobaMasuk(emailHantu, 'Salah!');
      tahanAkun.push(a.ms);
      tahanHantu.push(h.ms);
      pesanSama &&= a.ditahan && h.ditahan;
    }
    hasil('pesan ditahan sama untuk email terdaftar & tidak', pesanSama, String(pesanSama));
    const s = median(tahanAkun) - median(tahanHantu);
    hasil('waktu jawab saat ditahan sama', Math.abs(s) <= 80, `median ${median(tahanAkun).toFixed(0)} vs ${median(tahanHantu).toFixed(0)} ms (selisih ${s.toFixed(0)})`);
    const lain = await cobaMasuk('uji.hrd2@contoh.test', 'Salah!');
    hasil('email lain tidak ikut ditahan', !lain.ditahan, `ditahan=${lain.ditahan}`);
    // milik skrip ini: percobaan salah yang barusan ke akun uji.hrd2 (satu baris).
    await prisma.percobaanLogin.deleteMany({ where: { email: 'uji.hrd2@contoh.test', waktu: { gt: new Date(stamp) } } });
    await buangCatatanSendiri();
  }

  console.log('\n3. login berhasil mereset hitungan email');
  {
    for (let i = 0; i < 4; i++) await cobaMasuk(emailAkun, `Salah-${i}!`);
    const ok = await cobaMasuk(emailAkun, SANDI);
    const sisa = await prisma.percobaanLogin.count({ where: { email: emailAkun } });
    hasil('login benar sesudah 4 gagal berhasil', ok.masuk, `masuk=${ok.masuk}`);
    hasil('hitungan email kembali nol', sisa === 0, `${sisa} catatan`);
    await buangCatatanSendiri();
  }

  console.log('\n4. batas per IP (20 gagal / 15 menit, email berbeda-beda)');
  {
    for (let i = 0; i < 20; i++) await cobaMasuk(`uji-audit.ip.${stamp}.${i}@contoh.test`, 'Salah!');
    const benar = await cobaMasuk(emailAkun, SANDI);
    hasil('percobaan ke-21 (akun lain, password benar) ditahan', benar.ditahan && !benar.masuk, `ditahan=${benar.ditahan} masuk=${benar.masuk}`);
    await buangCatatanSendiri();
    const pulih = await cobaMasuk(emailAkun, SANDI);
    hasil('setelah catatan dibuang, login kembali bisa', pulih.masuk, `masuk=${pulih.masuk}`);
  }

  console.log('\n5. catatan lebih dari 24 jam dibuang');
  {
    const lama = await prisma.percobaanLogin.create({
      data: { email: `uji-audit.lama.${stamp}@contoh.test`, ip: 'lokal', waktu: new Date(Date.now() - 25 * 3_600_000) },
    });
    await cobaMasuk(`uji-audit.pemicu.${stamp}@contoh.test`, 'Salah!');
    const masih = await prisma.percobaanLogin.count({ where: { id: lama.id } });
    hasil('catatan 25 jam lalu terhapus saat ada login', masih === 0, `${masih} tersisa`);
    await buangCatatanSendiri();
  }

  console.log(`\nakun uji dicatat di ${BERKAS_ID}; buang dengan bersihkan.ts --hapus`);
  console.log(tidakSesuai ? `\n${tidakSesuai} pemeriksaan TIDAK SESUAI.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(tidakSesuai ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  simpanId();
  await buangCatatanSendiri().catch(() => undefined);
  await prisma.$disconnect();
  process.exit(2);
});
