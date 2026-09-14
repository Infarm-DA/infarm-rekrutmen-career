/**
 * Memeriksa sambungan video instruksi ke Supabase Storage — HANYA MEMBACA.
 *
 *   npm run periksa:video
 *
 * Butuh `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` di `.env` akar repo — isinya
 * sama dengan yang diisi di Vercel. Kuncinya TIDAK pernah dicetak.
 *
 * Kenapa ada: halaman tes sengaja diam kalau video gagal dimuat (tanpa video,
 * bukan error), jadi "video belum tersedia" bisa berarti kunci salah, bucket
 * salah nama, berkas salah nama, atau jenis kunci yang tidak cocok — dan layar
 * tidak bisa membedakan keempatnya. Skrip ini yang membedakannya.
 *
 * Tidak mengunggah, tidak menghapus, tidak mengubah apa pun. Tautan tertanda yang
 * dibuat untuk uji tidak dicetak.
 */

import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
  const { readVideoEnv } = await import('../src/lib/env');
  const { kepalaStorage, tautanVideo } = await import('../src/lib/video-storage');
  const { BUCKET_VIDEO, FOLDER_VIDEO, KUNCI_VIDEO, letakVideo } = await import(
    '../src/lib/video-instruksi'
  );

  const cfg = readVideoEnv();
  if (!cfg) {
    const url = process.env.SUPABASE_URL;
    const kunci = process.env.SUPABASE_SERVICE_ROLE_KEY;
    console.log('✗ Env belum terbaca.');
    console.log(`  SUPABASE_URL              : ${url ? 'ada, tapi bukan URL yang sah' : 'KOSONG'}`);
    console.log(
      `  SUPABASE_SERVICE_ROLE_KEY : ${kunci ? `ada, tapi terlalu pendek (${kunci.length} huruf)` : 'KOSONG'}`,
    );
    process.exit(1);
  }

  const kunci = cfg.SUPABASE_SERVICE_ROLE_KEY;
  const jenis = kunci.startsWith('eyJ')
    ? 'service_role lama (JWT)'
    : kunci.startsWith('sb_secret_')
      ? 'secret key baru (sb_secret_…)'
      : kunci.startsWith('sb_publishable_')
        ? 'PUBLISHABLE key — SALAH: yang dibutuhkan secret / service_role'
        : 'bentuk tidak dikenal';
  console.log('Env');
  console.log(`  proyek : ${new URL(cfg.SUPABASE_URL).host}`);
  console.log(`  kunci  : ${jenis}`);

  const dasar = cfg.SUPABASE_URL.replace(/\/+$/, '');

  // 1. Bucket-nya ada?
  console.log(`\nBucket "${BUCKET_VIDEO}"`);
  const bucket = await fetch(`${dasar}/storage/v1/bucket/${BUCKET_VIDEO}`, {
    headers: kepalaStorage(kunci),
  });
  const isiBucket = await bucket.text();
  if (!bucket.ok) {
    console.log(`  ✗ HTTP ${bucket.status}: ${isiBucket.slice(0, 300)}`);
    const semua = await fetch(`${dasar}/storage/v1/bucket`, { headers: kepalaStorage(kunci) });
    const teks = await semua.text();
    if (semua.ok) {
      const nama = (JSON.parse(teks) as Array<{ name: string }>).map((b) => b.name);
      console.log(`  Bucket yang ada di proyek ini: ${nama.length ? nama.join(', ') : '(tidak ada)'}`);
    } else {
      console.log(`  Daftar bucket juga gagal — HTTP ${semua.status}: ${teks.slice(0, 300)}`);
    }
    process.exit(1);
  }
  const b = JSON.parse(isiBucket) as { public?: boolean; file_size_limit?: number | null };
  console.log(`  ✓ ada · ${b.public ? 'PUBLIK (sebaiknya privat)' : 'privat'}`);

  // 2. Isi tiap folder, apa adanya.
  const ada = new Set<string>();
  for (const folder of FOLDER_VIDEO) {
    const res = await fetch(`${dasar}/storage/v1/object/list/${BUCKET_VIDEO}`, {
      method: 'POST',
      headers: kepalaStorage(kunci),
      body: JSON.stringify({ prefix: folder, limit: 100, offset: 0 }),
    });
    const teks = await res.text();
    console.log(`\nFolder "${folder}/"`);
    if (!res.ok) {
      console.log(`  ✗ HTTP ${res.status}: ${teks.slice(0, 300)}`);
      continue;
    }
    const isi = JSON.parse(teks) as Array<{ name: string }>;
    if (isi.length === 0) console.log('  (kosong, atau foldernya tidak ada)');
    for (const o of isi) {
      console.log(`  · ${o.name}`);
      ada.add(`${folder}/${o.name}`);
    }
  }

  // Isi akar bucket — berkas yang terunggah di luar folder terlihat di sini.
  const akar = await fetch(`${dasar}/storage/v1/object/list/${BUCKET_VIDEO}`, {
    method: 'POST',
    headers: kepalaStorage(kunci),
    body: JSON.stringify({ prefix: '', limit: 100, offset: 0 }),
  });
  if (akar.ok) {
    const isi = (await akar.json()) as Array<{ name: string }>;
    console.log(`\nAkar bucket: ${isi.map((o) => o.name).join(', ') || '(kosong)'}`);
  }

  // 3. Tiap video yang dicari aplikasi.
  console.log('\nVideo yang dicari aplikasi');
  let lengkap = true;
  for (const k of KUNCI_VIDEO) {
    const letak = letakVideo(k);
    if (!ada.has(letak)) {
      lengkap = false;
      console.log(`  ✗ ${letak} — TIDAK DITEMUKAN`);
      continue;
    }
    const tautan = await tautanVideo(k);
    console.log(`  ${tautan ? '✓' : '✗'} ${letak} — ${tautan ? 'tautan bisa dibuat' : 'ADA, tapi tautannya gagal dibuat'}`);
    if (!tautan) lengkap = false;
  }

  console.log(lengkap ? '\nSemua video siap.' : '\nAda yang belum siap — lihat tanda ✗ di atas.');
  if (!lengkap) process.exit(1);
}

main().catch((e) => {
  console.error('GAGAL:', e instanceof Error ? e.message : e);
  process.exit(1);
});
