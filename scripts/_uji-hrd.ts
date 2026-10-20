/**
 * UJI BEBAN — langkah 3: HRD bekerja di Progress rekrutmen. SEMENTARA, tidak di-commit.
 *
 *   npx tsx scripts/_uji-hrd.ts --base https://… --folder <folder> \
 *       --email <akun HRD uji> --password <…> --surat <alamat penerima surat uji>
 *
 * Yang dijalankan:
 *   1. login
 *   2. membuka kesebelas tab (HTML penuh sekali, sisanya navigasi RSC), lalu
 *      menelusuri seluruh halaman tab "Belum screening" dengan 100 baris
 *   3. membuka 20 CV lamaran sungguhan (hanya dihitung bytenya, tidak disimpan)
 *   4. tarik email sampai habis
 *   5. keputusan pada lamaran UJI buatan sendiri: LOLOS_CV, ABAIKAN (tidak
 *      lolos), BUAT_LINK tanpa email, PINDAH_INTERVIEW — masing-masing diikuti
 *      router.refresh() seperti layar aslinya. Tidak ada satu pun pelamar asli
 *      yang diputuskan. INTERVIEW_LANGSUNG sengaja tidak dipakai: ia selalu
 *      mengirim email internal.
 *
 * Id lamaran & sesi uji yang dibuat dicatat ke hrd-dibuat.json untuk dibersihkan.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pencatat, minta, tidur } from './_uji-http';

const arg = (n: string) => {
  const i = process.argv.indexOf(`--${n}`);
  return i === -1 ? undefined : process.argv[i + 1];
};
const BASE = (arg('base') ?? '').replace(/\/$/, '');
const FOLDER = arg('folder') ?? '';
const EMAIL = arg('email') ?? '';
const PASSWORD = arg('password') ?? '';
const SURAT = arg('surat') ?? '';
if (!BASE || !FOLDER || !EMAIL || !PASSWORD || !SURAT) throw new Error('--base --folder --email --password --surat wajib');

const bahan = JSON.parse(readFileSync(join(FOLDER, 'bahan.json'), 'utf8')) as {
  lampiran: { id: string; applicationId: string }[];
  posisi: { id: string; name: string } | null;
  jumlahBelumScreening: number;
};
const log = new Pencatat(join(FOLDER, 'hrd.jsonl'));
const kue = new Map<string, string>();

function simpanKue(setCookie: string[] | string | undefined) {
  for (const c of ([] as string[]).concat(setCookie ?? [])) {
    const [pasangan] = c.split(';');
    const i = pasangan.indexOf('=');
    kue.set(pasangan.slice(0, i), pasangan.slice(i + 1));
  }
}
const headerKue = () => [...kue].map(([k, v]) => `${k}=${v}`).join('; ');

async function req(jenis: string, url: string, o: Parameters<typeof minta>[1] = {}) {
  const j = await minta(url, { ...o, headers: { cookie: headerKue(), ...(o.headers ?? {}) } });
  simpanKue(j.headers['set-cookie']);
  log.tulis({
    t: new Date().toISOString(),
    siapa: 'HRD',
    jenis,
    metode: o.metode ?? 'GET',
    url: url.replace(BASE, ''),
    status: j.status,
    byteKabel: j.byteKabel,
    byteIsi: j.body.length,
    ms: Math.round(j.ms),
    vercelCache: (j.headers['x-vercel-cache'] as string) ?? undefined,
    tujuan: 'VERCEL',
  });
  return j;
}
const json = (body: unknown) => ({ metode: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const rsc = (jenis: string, path: string) => req(jenis, BASE + path, { headers: { RSC: '1' } });

const TAB = ['BELUM_SCREENING', 'LOLOS_CV', 'PSIKOTES', 'TES_TEKNIS', 'INTERVIEW', 'HASIL_INTERVIEW', 'OFFERING', 'BERGABUNG', 'CADANGAN', 'MENGUNDURKAN_DIRI', 'TIDAK_LOLOS'];

async function main() {
  // 1. Login
  const csrf = await req('login', `${BASE}/api/auth/csrf`);
  const { csrfToken } = JSON.parse(csrf.body.toString('utf8'));
  const masuk = await req('login', `${BASE}/api/auth/callback/credentials`, {
    metode: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email: EMAIL, password: PASSWORD, csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' }).toString(),
  });
  if (masuk.body.toString('utf8').includes('error=')) throw new Error('Login gagal');

  // 2. Tab & halaman
  await req('halaman-penuh', `${BASE}/hrd/lamaran`);
  for (const t of TAB) {
    await rsc(`tab:${t}`, `/hrd/lamaran?tab=${t}`);
    await tidur(2000);
  }
  const halaman = Math.max(1, Math.ceil(bahan.jumlahBelumScreening / 100));
  for (let h = 1; h <= halaman; h++) {
    await rsc('belum-screening-100', `/hrd/lamaran?tab=BELUM_SCREENING&ukuran=100&hal=${h}`);
    await tidur(1500);
  }
  if (bahan.posisi) await rsc('saring-posisi', `/hrd/lamaran?tab=BELUM_SCREENING&posisi=${bahan.posisi.id}`);

  // 3. Buka CV (lamaran sungguhan — hanya dihitung, tidak disimpan)
  for (const l of bahan.lampiran) {
    await req('buka-cv', `${BASE}/api/hrd/lamaran/${l.applicationId}/lampiran/${l.id}?tampil=1`, { bacaIsi: false });
    await tidur(1000);
  }

  // 4. Tarik email sampai habis
  for (let putaran = 0; putaran < 200; putaran++) {
    const r = await req('tarik-email', `${BASE}/api/hrd/lamaran/sync`, { metode: 'POST' });
    let masihAda = false;
    try {
      masihAda = JSON.parse(r.body.toString('utf8')).masihAda === true;
    } catch {
      /* respons bukan JSON */
    }
    if (!masihAda) break;
  }
  await rsc('refresh-sesudah-tarik', `/hrd/lamaran?tab=BELUM_SCREENING`);

  // 5. Keputusan pada lamaran UJI
  const [lokal, domain] = SURAT.split('@');
  const dibuat: { lamaran: string[] } = { lamaran: [] };
  for (let i = 1; i <= 8; i++) {
    const r = await req('buat-lamaran-uji', `${BASE}/api/hrd/lamaran/manual`, json({
      source: 'REFERENSI',
      applicantEmail: `${lokal}+ujibeban${i}@${domain}`,
      applicantName: `Uji Beban HRD ${i}`,
      note: 'Lamaran UJI BEBAN — akan dihapus',
      paksa: true,
      tahap: 'BELUM_SCREENING',
      kirimEmail: false,
    }));
    const id = JSON.parse(r.body.toString('utf8')).id as string;
    dibuat.lamaran.push(id);
    writeFileSync(join(FOLDER, 'hrd-dibuat.json'), JSON.stringify(dibuat, null, 2));
  }
  await rsc('refresh', `/hrd/lamaran?tab=BELUM_SCREENING`);

  const aksi = async (jenis: string, id: string, body: unknown, tab: string) => {
    await req(jenis, `${BASE}/api/hrd/lamaran/${id}`, json(body));
    await rsc(`refresh:${jenis}`, `/hrd/lamaran?tab=${tab}`);
    await tidur(1500);
  };
  const [a1, a2, a3, a4, a5, a6, a7, a8] = dibuat.lamaran;
  const pos = bahan.posisi?.id;
  for (const id of [a1, a2, a3, a4, a5, a6]) await aksi('lolos-cv', id, { action: 'LOLOS_CV', positionId: pos, note: 'uji beban' }, 'BELUM_SCREENING');
  for (const id of [a7, a8]) await aksi('tidak-lolos', id, { action: 'ABAIKAN', note: 'uji beban' }, 'BELUM_SCREENING');
  for (const id of [a1, a2]) await aksi('buat-link-tanpa-email', id, { action: 'BUAT_LINK', testCodes: ['DISC'], validForDays: 1, kirimEmail: false }, 'LOLOS_CV');
  for (const id of [a3, a4]) await aksi('pindah-interview', id, { action: 'PINDAH_INTERVIEW' }, 'LOLOS_CV');

  console.log(`Selesai. ${log.catatan.length} permintaan tercatat. Lamaran uji: ${dibuat.lamaran.join(', ')}`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
