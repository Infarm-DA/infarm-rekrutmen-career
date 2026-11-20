/**
 * Mengosongkan data KANDIDAT dan LOWONGAN di database STAGING saja (19 November
 * 2026, pekerjaan 11 — persiapan uji manual). Berbeda dari `staging:hapus-kandidat`,
 * yang membiarkan lowongan: di sini lowongan beserta seluruh turunannya ikut hilang.
 *
 *   npx tsx scripts/kosongkan-kandidat-staging.ts --periksa [--potret <berkas.json>]
 *       hitung saja, tanpa menghapus; --potret menulis jumlah baris + sidik isi
 *       setiap tabel yang DIPERTAHANKAN, untuk dibandingkan sesudahnya
 *   npx tsx scripts/kosongkan-kandidat-staging.ts --hapus [--potret <berkas.json>]
 *       hapus (minta ketik "staging" atau ref), satu transaksi
 *   npx tsx scripts/kosongkan-kandidat-staging.ts --banding <sebelum.json> <sesudah.json>
 *       bandingkan dua potret tanpa database
 *
 * Yang DIPERTAHANKAN: akun, norma & tafsir beserta versinya, definisi tes & bank
 * soal, gambar CFIT (baris; berkasnya di Storage dan TIDAK disentuh), video,
 * pustaka dokumen (SoW, form, pertanyaan, jenis form), departemen, template pesan
 * UMUM, template WA, catatan pengaturan yang bukan milik kandidat, penanda staging,
 * penanda mailbox, riwayat migrasi.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *  - **Setiap tabel wajib tergolong.** Tabel baru (migrasi sesudah skrip ini ditulis)
 *    membuat skrip berhenti, bukan ikut terhapus atau diam-diam tertinggal.
 *  - **Template prescreening WhatsApp PER LOWONGAN ikut terhapus** — kolomnya
 *    `onDelete: Cascade` ke lowongan, dan prescreening WA memang tidak punya
 *    template umum. Dihapus terang-terangan di transaksi, dihitung terpisah.
 *  - **DELETE, bukan TRUNCATE**: relasi RESTRICT yang tidak terduga membatalkan
 *    seluruh transaksi alih-alih menghapus berantai lebih jauh dari niatnya.
 */
import './_staging-env';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../src/lib/prisma';
import { PRODUKSI_REF } from '../src/lib/lingkungan';
import { pastikanPenanda } from './_staging';
import { tegaskanHapusStaging } from './_staging-env';

const PERIKSA = process.argv.includes('--periksa');
const HAPUS = process.argv.includes('--hapus');
const BANDING = process.argv.indexOf('--banding');
const POTRET = (() => {
  const i = process.argv.indexOf('--potret');
  return i > 0 ? process.argv[i + 1] : undefined;
})();

/** Catatan pengaturan yang menempel pada kandidat, sesi, atau lowongan. */
const CATATAN_KANDIDAT = [
  'BUKA_KUNCI_PAKET',
  'CADANGAN_PERANGKAT_DITOLAK',
  'JAWABAN_TIDAK_TERKIRIM',
  'KONEKSI_TERPUTUS',
  'LIHAT_LINK',
  'PERPANJANG_LINK',
  'HITUNG_ULANG_HASIL',
  // Putaran 2 (20 November 2026): catatan halaman tes kandidat.
  'GAMBAR_CFIT_GAGAL',
  'PERANGKAT_PERTAMA',
  'PERANGKAT_GANDA',
];

/** Form tes teknis buatan skenario uji: judul "UJI-…", peran UJIAN, beserta versinya. */
const FORM_UJI = `(judul LIKE 'UJI-%' AND peran = 'UJIAN' OR akar_id IN (SELECT id FROM screening_forms WHERE judul LIKE 'UJI-%' AND peran = 'UJIAN'))`;

/** Urutan = urutan hapus (daun dulu). `syarat` = hanya sebagian baris. */
const HAPUS_TABEL: { tabel: string; syarat?: string }[] = [
  { tabel: 'hasil_terkirim' },
  { tabel: 'penilaian_interview_riwayat' },
  { tabel: 'penilaian_interview' },
  { tabel: 'result_links' },
  { tabel: 'result_score_contributions' },
  { tabel: 'test_result_scores' },
  { tabel: 'review_logs' },
  { tabel: 'test_results' },
  { tabel: 'raw_responses' },
  { tabel: 'attempt_sections' },
  { tabel: 'test_attempts' },
  { tabel: 'hiring_progress' },
  { tabel: 'jadwal_interview_riwayat' },
  { tabel: 'mail_deliveries' },
  { tabel: 'kiriman_kandidat' },
  { tabel: 'riwayat_tahap' },
  { tabel: 'jendela_dibuka' },
  { tabel: 'lamaran_dibuka' },
  { tabel: 'application_attachments' },
  { tabel: 'screening_submission_forms' },
  { tabel: 'screening_submissions' },
  { tabel: 'applications' },
  { tabel: 'test_sessions' },
  { tabel: 'candidates' },
  { tabel: 'position_users' },
  { tabel: 'position_tests' },
  { tabel: 'position_screening_forms' },
  { tabel: 'template_kiriman', syarat: 'position_id IS NOT NULL' },
  { tabel: 'positions' },
  // D1 (20 November 2026): form TES TEKNIS sisa skenario uji (judul berawalan
  // "UJI-") ikut dibersihkan — dulu tertinggal di pustaka dan muncul di pilihan
  // Rincian lowongan. Pustaka lain (dan form UJI- berperan lain) tetap utuh.
  // Versi dihapus SEBELUM akarnya: `akar_id` RESTRICT diperiksa per baris.
  { tabel: 'screening_questions', syarat: `form_id IN (SELECT id FROM screening_forms WHERE ${FORM_UJI})` },
  { tabel: 'screening_forms', syarat: `${FORM_UJI} AND akar_id IS NOT NULL` },
  { tabel: 'screening_forms', syarat: `${FORM_UJI} AND akar_id IS NULL` },
  {
    tabel: 'catatan_pengaturan',
    syarat: `jenis IN (${CATATAN_KANDIDAT.map((j) => `'${j}'`).join(', ')})`,
  },
];

const PERTAHANKAN = [
  '_prisma_migrations',
  'agreement_docs',
  'departments',
  'dimension_references',
  'gambar_soal_cfit',
  'hrd_users',
  'mail_sync_state',
  'norm_bands',
  'norm_tables',
  'percobaan_login',
  'profile_references',
  'profile_rules',
  'screening_form_types',
  'tafsir_versi',
  'test_definitions',
  'test_item_options',
  'test_items',
  'video_youtube',
  'wa_templates',
];
/** Tabel yang sebagian barisnya dipertahankan: sisa barisnya ikut dipotret. */
const SEBAGIAN = HAPUS_TABEL.filter((h) => h.syarat);

type Potret = {
  waktu: string;
  baris: Record<string, number>;
  /** md5 isi utuh (baris diurutkan) — sama berarti isinya tidak berubah satu huruf pun. */
  sidikIsi: Record<string, string>;
  normaAktif: { kode: string; versi: number; sidik: string | null }[];
  tafsirAktif: { kode: string; versi: number; sidik: string | null }[];
  akun: string[];
};

function berhenti(pesan: string): never {
  console.error(`\n✗ ${pesan}\n`);
  process.exit(2);
}

function pastikanStaging() {
  const ref = process.env.STAGING_PROJECT_REF ?? '';
  for (const k of ['DATABASE_URL', 'DIRECT_URL'] as const) {
    const u = process.env[k] ?? '';
    if (u.includes(PRODUKSI_REF)) berhenti(`${k} menunjuk PRODUKSI — tidak dijalankan.`);
    if (!ref || !u.includes(ref)) berhenti(`${k} tidak memuat ref staging ${ref} — tidak dijalankan.`);
  }
}

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;

async function jumlah(tabel: string, syarat?: string): Promise<number> {
  const r = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
    `SELECT count(*)::bigint AS n FROM ${q(tabel)}${syarat ? ` WHERE ${syarat}` : ''}`,
  );
  return Number(r[0].n);
}

async function sidikTabel(tabel: string, syarat?: string): Promise<string> {
  const r = await prisma.$queryRawUnsafe<{ s: string | null }[]>(
    `SELECT md5(coalesce(string_agg(t::text, E'\\n' ORDER BY t::text), '')) AS s FROM ${q(tabel)} t${syarat ? ` WHERE ${syarat}` : ''}`,
  );
  return r[0].s ?? '';
}

async function potret(): Promise<Potret> {
  const semua = (
    await prisma.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1`
  ).map((t) => t.tablename);
  const dikenal = new Set([...PERTAHANKAN, ...HAPUS_TABEL.map((h) => h.tabel)]);
  const asing = semua.filter((t) => !dikenal.has(t));
  if (asing.length) berhenti(`Tabel belum tergolong (perbarui skrip ini dulu): ${asing.join(', ')}`);
  const hilang = [...dikenal].filter((t) => !semua.includes(t));
  if (hilang.length) berhenti(`Tabel di daftar skrip tidak ada di database: ${hilang.join(', ')}`);

  const baris: Record<string, number> = {};
  for (const t of semua) baris[t] = await jumlah(t);
  const sidikIsi: Record<string, string> = {};
  for (const t of PERTAHANKAN) sidikIsi[t] = await sidikTabel(t);
  // Sisa baris tabel yang dihapus sebagian: yang TIDAK memenuhi syarat hapus.
  // Satu tabel bisa punya beberapa syarat (form UJI-: versi lalu akar) — sisanya = bukan SALAH SATU syarat.
  for (const t of [...new Set(SEBAGIAN.map((h) => h.tabel))]) {
    const syarat = SEBAGIAN.filter((h) => h.tabel === t).map((h) => `(${h.syarat})`).join(" OR ");
    sidikIsi[`${t} (sisa)`] = await sidikTabel(t, `NOT (${syarat})`);
  }

  const norma = await prisma.normTable.findMany({
    where: { isActive: true },
    select: { version: true, sidik: true, testDefinition: { select: { code: true } } },
    orderBy: { testDefinition: { code: 'asc' } },
  });
  const tafsir = await prisma.tafsirVersi.findMany({
    where: { aktif: true },
    select: { versi: true, sidik: true, testDefinition: { select: { code: true } } },
    orderBy: { testDefinition: { code: 'asc' } },
  });
  const akun = (await prisma.hrdUser.findMany({ select: { email: true, name: true, role: true }, orderBy: { email: 'asc' } })).map(
    (a) => `${a.email} · ${a.name} · ${a.role}`,
  );
  return {
    waktu: new Date().toISOString(),
    baris,
    sidikIsi,
    normaAktif: norma.map((n) => ({ kode: n.testDefinition.code, versi: n.version, sidik: n.sidik })),
    tafsirAktif: tafsir.map((t) => ({ kode: t.testDefinition.code, versi: t.versi, sidik: t.sidik })),
    akun,
  };
}

async function rencana(): Promise<Record<string, number>> {
  const r: Record<string, number> = {};
  for (const h of HAPUS_TABEL) r[h.tabel] = (r[h.tabel] ?? 0) + (await jumlah(h.tabel, h.syarat));
  return r;
}

function banding(a: Potret, b: Potret): number {
  let beda = 0;
  const lapor = (ok: boolean, teks: string) => {
    if (!ok) beda++;
    console.log(`  ${ok ? '✓' : '✗'} ${teks}`);
  };
  console.log('Tabel dipertahankan — jumlah baris & sidik isi:');
  for (const k of Object.keys(a.sidikIsi)) {
    const t = k.replace(' (sisa)', '');
    const nA = k.endsWith('(sisa)') ? '' : ` ${a.baris[t]} → ${b.baris[t]}`;
    lapor(a.sidikIsi[k] === b.sidikIsi[k] && (nA === '' || a.baris[t] === b.baris[t]), `${k}${nA}`);
  }
  lapor(JSON.stringify(a.normaAktif) === JSON.stringify(b.normaAktif), 'norma aktif (versi & sidik)');
  lapor(JSON.stringify(a.tafsirAktif) === JSON.stringify(b.tafsirAktif), 'tafsir aktif (versi & sidik)');
  lapor(JSON.stringify(a.akun) === JSON.stringify(b.akun), `akun (${b.akun.length})`);
  console.log(beda ? `\n✗ ${beda} berbeda.` : '\n✓ Semua yang dipertahankan sama persis.');
  return beda;
}

async function main() {
  if (BANDING > 0) {
    const [fa, fb] = process.argv.slice(BANDING + 1, BANDING + 3);
    const beda = banding(JSON.parse(readFileSync(fa, 'utf8')), JSON.parse(readFileSync(fb, 'utf8')));
    process.exit(beda ? 1 : 0);
  }
  if (PERIKSA === HAPUS) berhenti('Pilih tepat satu: --periksa atau --hapus.');
  pastikanStaging();
  await pastikanPenanda(prisma);
  console.log(`Sasaran: database STAGING ${process.env.STAGING_PROJECT_REF}`);

  const p = await potret();
  if (POTRET) writeFileSync(POTRET, JSON.stringify(p, null, 2));
  const akan = await rencana();

  console.log('\ntabel | kelompok | baris sekarang | akan dihapus');
  for (const t of Object.keys(p.baris)) {
    const h = HAPUS_TABEL.find((x) => x.tabel === t);
    const kel = h ? (h.syarat ? 'hapus sebagian' : 'hapus') : 'pertahankan';
    console.log(`${t} | ${kel} | ${p.baris[t]} | ${h ? akan[t] : 0}`);
  }
  console.log('\nNorma aktif:', p.normaAktif.map((n) => `${n.kode} v${n.versi} ${n.sidik?.slice(0, 12) ?? '-'}`).join(' · '));
  console.log('Tafsir aktif:', p.tafsirAktif.map((n) => `${n.kode} v${n.versi} ${n.sidik?.slice(0, 12) ?? '-'}`).join(' · '));
  console.log(`Akun: ${p.akun.length}`);
  console.log(`Sidik isi tabel dipertahankan: ${createHash('md5').update(JSON.stringify(p.sidikIsi)).digest('hex')}`);

  if (PERIKSA) {
    console.log('\nBELUM ADA YANG DIHAPUS (--periksa).');
    return;
  }
  if (!(await tegaskanHapusStaging('Menghapus SELURUH kandidat, lamaran, dan lowongan'))) return;

  const hasil: Record<string, number> = {};
  await prisma.$transaction(
    async (tx) => {
      for (const h of HAPUS_TABEL) {
        hasil[h.tabel] = (hasil[h.tabel] ?? 0) + await tx.$executeRawUnsafe(`DELETE FROM ${q(h.tabel)}${h.syarat ? ` WHERE ${h.syarat}` : ''}`);
      }
    },
    { timeout: 120_000, maxWait: 20_000 },
  );
  console.log('\nTerhapus:');
  for (const [t, n] of Object.entries(hasil)) console.log(`  ${t.padEnd(30)} ${n}`);
  console.log('\n✓ Selesai. Bandingkan potret sebelum & sesudah dengan --banding.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
