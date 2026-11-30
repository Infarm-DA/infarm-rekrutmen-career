/**
 * PENYIAP keadaan SAMARAN untuk uji 8 jendela (putaran 2, 30 November 2026) — STAGING, surat DITAHAN.
 *
 *   UJI_BASE=http://127.0.0.1:3600 STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/siapkan-8-jendela.ts siapkan
 *   UJI_BASE=http://127.0.0.1:3600 STAGING_ENV_BERKAS=.env.staging.tahan npx tsx uji/kecepatan/siapkan-8-jendela.ts tolak
 *
 * Semua langkah memanggil ROUTE APLIKASI yang sama dengan tombol di layar, dengan badan yang
 * sama — bukan `create` mentah ke database. Hanya lamaran SAMARAN yang disentuh:
 *
 *  siapkan
 *   1. "Samaran — Uji 8 Jendela" baru (Input lamaran → Ketik manual) di lowongan prescreening
 *      lewat aplikasi "Staff Contoh Admin Gudang" → Lolos CV → Kirim prescreening (Email, DITAHAN)
 *      → kandidat menjawab tautan /s/ (route kandidat) → tab Lolos CV, "Perlu ditinjau".
 *   2. "Samaran — Interview 02": Atur jadwal & kirim → "Simpan jadwalnya saja" untuk besok 10.00 WIB.
 *   3. "Samaran — Interview 03" (jadwal sudah lewat): Pindahkan ke Offering → penawaran "Dikirim".
 *  tolak
 *   4. "Samaran — Interview 03": status penawaran "Kandidat menolak tawaran" lewat panel Tahapan
 *      halaman sesi (aksi OFFER) — BUKAN jendela "Kandidat menolak tawaran" yang sedang diuji.
 *
 * Setiap tulisan dicatat ke `uji/hasil/kecepatan/tulisan-staging.jsonl`.
 */
import { pastikanStaging } from '../audit/_pengaman';
import { prisma } from '../../src/lib/prisma';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { SURAT } from './server';
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { request, type APIRequestContext } from 'playwright-core';

const BASE = process.env.UJI_BASE ?? 'http://127.0.0.1:3600';
const CATAT = resolve('uji', 'hasil', 'kecepatan', 'tulisan-staging.jsonl');
const NAMA_BARU = 'Samaran — Uji 8 Jendela';
const EMAIL_BARU = 'samaran-uji8@contoh.test';

function catat(apa: string, rinci: Record<string, unknown>) {
  mkdirSync(resolve('uji', 'hasil', 'kecepatan'), { recursive: true });
  appendFileSync(CATAT, JSON.stringify({ pada: new Date().toISOString(), apa, ...rinci }) + '\n');
  console.log(`✎ ${apa}`, JSON.stringify(rinci));
}

async function kirim(api: APIRequestContext, url: string, badan: Record<string, unknown>) {
  const r = await api.post(BASE + url, { data: badan, timeout: 120_000 });
  const isi = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok()) throw new Error(`${url} ${String(badan.action ?? badan.aksi ?? '')} → ${r.status()}: ${String(isi.message ?? '')}`);
  return isi;
}

function nilaiContoh(b: string, pilihan: string[], email: string): unknown {
  if (b === 'YA_TIDAK') return 'YA';
  if (pilihan.length) return b === 'PILIHAN_BANYAK' ? [pilihan[0]] : pilihan[0];
  if (b === 'TANGGAL') return '2026-11-01';
  if (b === 'ANGKA' || b === 'RUPIAH') return '5000000';
  if (b === 'RENTANG_RUPIAH') return '5000000-7000000';
  if (b === 'EMAIL') return email;
  if (b === 'TELEPON') return '081234567890';
  if (b === 'TAUTAN') return 'https://contoh.test/portofolio';
  if (b === 'BULAN_TAHUN') return '2024-05';
  return 'Jawaban contoh uji 8 jendela (Samaran).';
}

/** Tautan /s/ terakhir di surat DITAHAN untuk alamat ini. */
function tautanSurat(email: string): string {
  if (!existsSync(SURAT)) throw new Error(`Berkas surat tertahan ${SURAT} tidak ada.`);
  const baris = readFileSync(SURAT, 'utf8').split('\n').filter(Boolean).map((b) => JSON.parse(b) as { tujuanAsli: string[]; teks: string });
  for (const s of baris.reverse()) {
    if (!s.tujuanAsli.some((t) => t.toLowerCase() === email)) continue;
    const m = s.teks.match(/https?:\/\/[^\s)>"]+\/s\/[^\s)>"]+/g);
    if (m?.length) return m[m.length - 1];
  }
  throw new Error(`Tidak ada surat tertahan untuk ${email} yang memuat /s/.`);
}

async function samaran(nama: string) {
  const a = await prisma.application.findFirst({ where: { applicantName: nama }, select: { id: true, testSessionId: true } });
  if (!a) throw new Error(`Lamaran ${nama} tidak ada di staging.`);
  if (!/^Samaran/.test(nama)) throw new Error('Hanya lamaran Samaran yang boleh disentuh.');
  return a;
}

async function main() {
  const fase = process.argv[2];
  if (fase !== 'siapkan' && fase !== 'tolak') throw new Error('Pakai: siapkan | tolak');
  await pastikanStaging({ server: BASE });

  const api = await request.newContext();
  const csrf = (await (await api.get(`${BASE}/api/auth/csrf`)).json()) as { csrfToken: string };
  await api.post(`${BASE}/api/auth/callback/credentials`, {
    form: { email: 'uji.admin@contoh.test', password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
  });
  catat('login', { akun: 'uji.admin@contoh.test' });

  if (fase === 'siapkan') {
    // 1. Samaran baru untuk "Tinjau jawaban" (prescreening lewat aplikasi).
    const pos = await prisma.position.findFirstOrThrow({ where: { name: 'Staff Contoh Admin Gudang' }, select: { id: true, jabatan: true, posisi: true } });
    let lamaran = await prisma.application.findFirst({ where: { applicantEmail: EMAIL_BARU }, select: { id: true } });
    if (!lamaran) {
      const r = await kirim(api, '/api/hrd/lamaran/manual', {
        source: 'REFERENSI',
        applicantName: NAMA_BARU,
        applicantEmail: EMAIL_BARU,
        phone: '081200008888',
        positionId: pos.id,
        tahap: 'BELUM_SCREENING',
        paksa: true,
      });
      lamaran = { id: String(r.id) };
      catat('lamaran baru (Input lamaran → Ketik manual)', { nama: NAMA_BARU, lamaranId: lamaran.id });
      await kirim(api, `/api/hrd/lamaran/${lamaran.id}`, { action: 'LOLOS_CV', positionId: pos.id });
      catat('Pindahkan ke Lolos CV', { nama: NAMA_BARU });
    }
    const sudahDijawab = await prisma.screeningSubmission.findFirst({
      where: { applicationId: lamaran.id, jenis: 'PRESCREENING', status: { not: 'MENUNGGU' } },
      select: { id: true },
    });
    if (!sudahDijawab) {
      const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: true });
      await kirim(api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: lamaran.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi });
      catat('Kirim prescreening (Email, DITAHAN)', { nama: NAMA_BARU });
      const tautan = tautanSurat(EMAIL_BARU);
      const sub = await prisma.screeningSubmission.findFirstOrThrow({
        where: { applicationId: lamaran.id, jenis: 'PRESCREENING' },
        orderBy: { createdAt: 'desc' },
        select: { forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, pilihan: true } } } } } } },
      });
      const jawaban = sub.forms
        .flatMap((f) => f.form.pertanyaan)
        .filter((p) => p.bentuk !== 'JUDUL_BAGIAN')
        .map((p) => ({ questionId: p.id, nilai: nilaiContoh(p.bentuk, p.pilihan, EMAIL_BARU) }));
      const token = tautan.split('/s/')[1].split(/[?#]/)[0];
      const anon = await request.newContext();
      await anon.get(`${BASE}/s/${token}`);
      const r = await anon.post(`${BASE}/api/screening/${token}`, {
        data: { aksi: 'SETUJU', nama: NAMA_BARU, email: EMAIL_BARU, jabatan: pos.jabatan ?? '', posisi: pos.posisi ?? '', jawaban },
      });
      if (!r.ok()) throw new Error(`jawab prescreening → ${r.status()} ${await r.text()}`);
      catat('kandidat menjawab prescreening /s/ (SETUJU)', { nama: NAMA_BARU, soal: jawaban.length });
      await anon.dispose();
    }

    // 2. Interview 02 terjadwal besok 10.00 WIB, tanpa mengabari siapa pun.
    const i2 = await samaran('Samaran — Interview 02');
    const besok = new Date(Date.now() + 7 * 3600_000 + 24 * 3600_000).toISOString().slice(0, 10);
    await kirim(api, `/api/hrd/sessions/${i2.testSessionId}`, { action: 'SCHEDULE_INTERVIEW', mulai: `${besok}T10:00`, menit: 60, kabar: 'SIMPAN', tamu: [] });
    catat('Atur jadwal → Simpan jadwalnya saja', { nama: 'Samaran — Interview 02', mulai: `${besok}T10:00 WIB` });

    // 3. Interview 03 → Offering, penawaran dikirim.
    const i3 = await samaran('Samaran — Interview 03');
    const prog = await prisma.hiringProgress.findUnique({ where: { testSessionId: i3.testSessionId! }, select: { offerStatus: true } });
    if (!prog?.offerStatus) {
      await kirim(api, `/api/hrd/sessions/${i3.testSessionId}`, { action: 'PINDAH_OFFERING' });
      catat('Pindahkan ke Offering', { nama: 'Samaran — Interview 03' });
    }
    if (prog?.offerStatus !== 'SENT') {
      await kirim(api, `/api/hrd/sessions/${i3.testSessionId}`, { action: 'OFFER', status: 'SENT', posisi: 'Staff Samaran — Admin Gudang', gaji: 5_000_000 });
      catat('Penawaran: Dikirim (aksi OFFER)', { nama: 'Samaran — Interview 03' });
    }
  } else {
    const i3 = await samaran('Samaran — Interview 03');
    await kirim(api, `/api/hrd/sessions/${i3.testSessionId}`, {
      action: 'OFFER',
      status: 'DECLINED',
      posisi: 'Staff Samaran — Admin Gudang',
      gaji: 5_000_000,
      alasanTolak: 'OTHER',
      catatan: 'Uji 8 jendela (Samaran) — diset dari panel Tahapan.',
    });
    catat('Penawaran: Kandidat menolak tawaran (panel Tahapan, aksi OFFER)', { nama: 'Samaran — Interview 03' });
  }
  await api.dispose();
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
