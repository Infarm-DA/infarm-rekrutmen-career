/**
 * DATA CONTOH untuk database STAGING (keputusan HRD 21 Oktober 2026).
 *
 *   npm run seed:staging -- --dari-nol     # kosongkan lalu isi ulang
 *
 * `_staging-env` (impor pertama) menghentikan proses sebelum menyambung kalau
 * sasarannya bukan staging. Sesudah itu satu lapis lagi: database yang SUDAH
 * berisi akun tapi tidak bertanda staging ditolak — ia bisa saja database lain
 * yang URL-nya kebetulan tertempel di `.env.staging`.
 *
 * Isinya disusun lewat fungsi aplikasi yang sama dengan layar (naskah, form,
 * paket, template, lamaran), bukan `prisma.create` mentah: data contoh yang
 * melewati aturan lain dari data sungguhan menguji aplikasi yang tidak ada.
 *
 * Semua nama berawalan "Contoh", semua alamat `@contoh.test` — tidak ada yang
 * bisa dikira pelamar sungguhan, dan surat ke sana tidak akan sampai ke mana pun
 * walau suatu hari pengaman suratnya lepas.
 *
 * Kandidat untuk UJI ALUR tidak dibuat di sini: tiap skenario `uji:alur`
 * membuat kandidatnya sendiri lewat API, supaya ia mulai dari keadaan yang
 * dikenalnya. Yang di sini cuma beberapa lamaran di Inbox untuk dilihat orang.
 */
import { ENV_STAGING } from './_staging-env';
import './_prisma-ulang.cjs';
import { spawnSync } from 'node:child_process';
import { ApplicationSource, UserRole } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { AKUN_UJI, LOWONGAN_UJI, adaPenanda, tulisPenanda } from './_staging';
import { createHrdUser } from '../src/lib/users';
import { buatDepartemen } from '../src/lib/departemen-store';
import {
  buatForm,
  buatJenisForm,
  buatNaskah,
  simpanDrafForm,
  simpanDrafNaskah,
  terbitkanForm,
  terbitkanNaskah,
} from '../src/lib/screening-store';
import { simpanPaketScreening } from '../src/lib/screening-paket';
import { simpanPaketLowongan, slugPosisi } from '../src/lib/posisi';
import { namaLowongan } from '../src/lib/lowongan';
import { simpanTemplate } from '../src/lib/kiriman';
import { CONTOH_PRESCREENING_WA, naskahBawaan } from '../src/lib/template-kiriman';
import { buatTemplateWa, jadikanBawaanTemplateWa } from '../src/lib/template-wa-store';
import { createManualApplication } from '../src/lib/applications';
import type { PertanyaanDraf } from '../src/lib/screening';

const DARI_NOL = process.argv.includes('--dari-nol');

const SEMUA_TES = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'];
const SEBAGIAN = ['PAPI', 'DISC'];

/** Galat sambungan ke Supabase yang aman diulang (lihat `_prisma-ulang.cjs`). */
export const GALAT_SAMBUNGAN = /Can't reach database server|P1001|P2024|Timed out fetching a new connection/;

function jalan(judul: string, perintah: string, envTambahan: Record<string, string> = {}) {
  process.stdout.write(`  • ${judul} … `);
  // Diulang hanya kalau gagalnya karena SAMBUNGAN: importer yang gagal karena
  // isinya (berkas data cacat) harus berhenti, bukan dicoba tiga kali.
  for (let coba = 1; ; coba++) {
    const r = spawnSync(perintah, {
      shell: true,
      encoding: 'utf8',
      env: { ...process.env, ...ENV_STAGING, ...envTambahan },
    });
    if (r.status === 0) break;
    const keluaran = `${r.stdout ?? ''}\n${r.stderr ?? ''}`;
    if (coba < 4 && GALAT_SAMBUNGAN.test(keluaran)) {
      process.stdout.write(`(sambungan putus, ulang ${coba}) … `);
      continue;
    }
    console.log('GAGAL');
    console.error(r.stdout?.slice(-2000), r.stderr?.slice(-2000));
    process.exit(r.status ?? 1);
  }
  console.log('beres');
}

async function kosongkan() {
  const ada = await prisma.hrdUser.count();
  if (ada > 0 && !(await adaPenanda(prisma))) {
    console.error(
      '\n✗ DIHENTIKAN — database ini sudah berisi akun tapi TIDAK bertanda staging.\n' +
        '  Bisa jadi ini database lain. Kosongkan sendiri lewat dashboard Supabase kalau\n' +
        '  memang database uji yang baru, lalu jalankan lagi.\n',
    );
    process.exit(2);
  }
  // `video_youtube` diisi migrasinya sendiri (satu baris per kunci) — dibiarkan.
  const tabel = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
     WHERE schemaname = 'public' AND tablename NOT IN ('_prisma_migrations', 'video_youtube')`;
  if (tabel.length) {
    await prisma.$executeRawUnsafe(
      `TRUNCATE TABLE ${tabel.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
    );
  }
  await prisma.$executeRawUnsafe(`UPDATE "video_youtube" SET "tautan" = NULL`).catch(() => undefined);
  console.log(`  • ${tabel.length} tabel dikosongkan`);
}

async function buatLowongan(d: {
  jabatan: string;
  posisi: string;
  departemenId: string;
  mode?: 'WHATSAPP' | 'APLIKASI';
  sowUrl?: string;
  aktif?: boolean;
}) {
  const name = namaLowongan(d.jabatan, d.posisi);
  if (!name) throw new Error(`Nama lowongan tidak tersusun: ${d.jabatan} ${d.posisi}`);
  return prisma.position.create({
    data: {
      name,
      slug: slugPosisi(name),
      jabatan: d.jabatan,
      posisi: d.posisi,
      departemenId: d.departemenId,
      modePrescreening: d.mode ?? 'WHATSAPP',
      sowUrl: d.sowUrl ?? null,
      isActive: d.aktif ?? true,
      kuota: 2,
      anggaranMin: 5_000_000,
      anggaranMax: 8_000_000,
    },
    select: { id: true, name: true },
  });
}

const pilihan = (label: string, opsi: string[], kunci: string[] = []): PertanyaanDraf => ({
  label,
  bentuk: 'PILIHAN_SATU',
  hint: null,
  pilihan: opsi,
  kunci,
  wajib: true,
});
const teks = (label: string, bentuk: PertanyaanDraf['bentuk'] = 'TEKS_SINGKAT'): PertanyaanDraf => ({
  label,
  bentuk,
  hint: null,
  pilihan: [],
  kunci: [],
  wajib: true,
});

async function main() {
  const password = process.env.UJI_PASSWORD ?? '';
  if (password.length < 12 || /^changeme/i.test(password)) {
    console.error('✗ UJI_PASSWORD di .env.staging wajib minimal 12 huruf dan tidak berawalan "changeme".');
    process.exit(2);
  }

  console.log(`\nSeed staging (${process.env.STAGING_PROJECT_REF})\n`);
  if (DARI_NOL) await kosongkan();
  else if ((await prisma.position.count()) > 0) {
    console.error('✗ Database staging sudah berisi lowongan. Jalankan dengan `-- --dari-nol` untuk mengisi ulang.');
    process.exit(2);
  }
  await tulisPenanda(prisma);

  console.log('\nDefinisi tes, bank soal, norma');
  jalan('definisi tes & admin', 'npx tsx prisma/seed.ts', {
    SEED_ADMIN_EMAIL: AKUN_UJI.admin.email,
    SEED_ADMIN_PASSWORD: password,
    SEED_ADMIN_NAME: AKUN_UJI.admin.name,
  });
  const alasan = '--alasan "Seed staging — data contoh"';
  for (const [judul, perintah] of [
    ['norma DISC', `npx tsx prisma/import-disc-norms.ts ${alasan}`],
    ['soal DISC', 'npx tsx prisma/import-disc-items.ts'],
    ['soal Belbin', 'npx tsx prisma/import-belbin.ts'],
    ['soal PAPI', 'npx tsx prisma/import-papi.ts'],
    ['norma PAPI', `npx tsx prisma/import-papi-norms.ts ${alasan}`],
    ['soal Kraepelin kotak', 'npx tsx prisma/import-kraepelin-grid.ts'],
    ['norma Kraepelin kotak', `npx tsx prisma/import-kraepelin-norma.ts ${alasan}`],
    ['soal CFIT', 'npx tsx prisma/import-cfit.ts'],
    ['norma CFIT', `npx tsx prisma/import-cfit-norma.ts ${alasan}`],
    ['soal contoh CFIT', 'npx tsx prisma/import-cfit-contoh.ts'],
    ['tafsir (5 tes)', `npx tsx prisma/import-tafsir.ts --kode SEMUA ${alasan}`],
    ['nyalakan Kraepelin kotak', 'npx tsx scripts/aktifkan-test.ts --kode KRAEPELIN_KOTAK'],
    ['nyalakan CFIT', 'npx tsx scripts/aktifkan-test.ts --kode CFIT'],
  ] as const) {
    jalan(judul, perintah);
  }

  console.log('\nAkun, departemen, pustaka');
  const admin = await prisma.hrdUser.findUniqueOrThrow({ where: { email: AKUN_UJI.admin.email } });
  await createHrdUser({ ...AKUN_UJI.hrd1, role: UserRole.HRD, password });
  await createHrdUser({ ...AKUN_UJI.hrd2, role: UserRole.HRD, password });
  const operasional = await buatDepartemen('Contoh Operasional');
  const komersial = await buatDepartemen('Contoh Komersial');

  const naskah = await buatNaskah(admin.id, 'Contoh SoW magang');
  await simpanDrafNaskah(naskah.id, {
    judul: 'Contoh SoW magang',
    naskah: 'Ini naskah CONTOH untuk lingkungan uji.\n\nKandidat menyetujui ketentuan contoh ini.',
    labelSetuju: 'Saya setuju',
    labelTolak: 'Saya tidak bersedia',
  });
  await terbitkanNaskah(naskah.id, true);

  const jenis = await buatJenisForm('Data diri (contoh)');
  const formDiri = await buatForm(admin.id, { jenisId: jenis.id, judul: 'Contoh form data diri', peran: 'FORM' });
  await simpanDrafForm(formDiri.id, {
    judul: 'Contoh form data diri',
    jenisId: jenis.id,
    pertanyaan: [teks('Alamat domisili'), teks('Tanggal bisa mulai bekerja', 'TANGGAL')],
  });
  await terbitkanForm(formDiri.id, true);

  const prescreening = await buatForm(admin.id, { jenisId: null, judul: 'Contoh prescreening', peran: 'PRESCREENING' });
  await simpanDrafForm(prescreening.id, {
    judul: 'Contoh prescreening',
    jenisId: null,
    pertanyaan: [
      pilihan('Bersedia ditempatkan di luar kota?', ['Ya', 'Tidak'], ['Ya']),
      pilihan('Pengalaman kerja di bidang ini', ['Belum ada', '1–2 tahun', 'Lebih dari 2 tahun'], ['1–2 tahun']),
      teks('Ceritakan singkat pekerjaan terakhir Anda'),
    ],
  });
  await terbitkanForm(prescreening.id, true);

  const ujian = await buatForm(admin.id, { jenisId: null, judul: 'Contoh tes teknis', peran: 'UJIAN' });
  await simpanDrafForm(ujian.id, {
    judul: 'Contoh tes teknis',
    jenisId: null,
    pertanyaan: [teks('Jelaskan langkah Anda memeriksa data penjualan yang janggal.', 'TEKS_PANJANG')],
  });
  await terbitkanForm(ujian.id, true);

  console.log('\nLowongan (A–G)');
  const SOW_DOCS = 'https://docs.google.com/document/d/contoh-sow-staging/edit';
  const L = {
    A: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.A, departemenId: komersial.id, sowUrl: SOW_DOCS }),
    B: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.B, departemenId: operasional.id, mode: 'APLIKASI' }),
    C: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.C, departemenId: komersial.id }),
    D: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.D, departemenId: operasional.id }),
    E: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.E, departemenId: operasional.id }),
    F: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.F, departemenId: komersial.id }),
    G: await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI.G, departemenId: komersial.id, aktif: false }),
  };

  // Paket psikotes.
  await simpanPaketLowongan(L.A.id, SEMUA_TES);
  await simpanPaketLowongan(L.B.id, SEBAGIAN);
  await simpanPaketLowongan(L.C.id, SEMUA_TES);
  await simpanPaketLowongan(L.F.id, SEBAGIAN);
  await simpanPaketLowongan(L.G.id, SEMUA_TES);

  // Prescreening, SoW pustaka, form data diri, tes teknis.
  await simpanPaketScreening(L.A.id, {
    naskahAkarId: null,
    formAkarIds: [formDiri.id],
    ujianAkarIds: [ujian.id],
    prescreeningAkarIds: [prescreening.id],
  });
  await simpanPaketScreening(L.B.id, {
    naskahAkarId: naskah.id,
    formAkarIds: [],
    ujianAkarIds: [],
    prescreeningAkarIds: [prescreening.id],
  });
  await simpanPaketScreening(L.C.id, { naskahAkarId: null, formAkarIds: [formDiri.id], ujianAkarIds: [ujian.id], prescreeningAkarIds: [] });
  await simpanPaketScreening(L.D.id, { naskahAkarId: null, formAkarIds: [], ujianAkarIds: [ujian.id], prescreeningAkarIds: [] });
  // F: mode WhatsApp + form prescreening, SENGAJA tanpa template (temuan P7).
  await simpanPaketScreening(L.F.id, { naskahAkarId: null, formAkarIds: [], ujianAkarIds: [], prescreeningAkarIds: [prescreening.id] });

  // User peminta.
  for (const [pos, nama, email, interview, prescr] of [
    [L.A.id, 'Contoh User Analitik', 'user.analitik@contoh.test', true, true],
    [L.A.id, 'Contoh Manajer Komersial', 'manajer.komersial@contoh.test', false, false],
    [L.C.id, 'Contoh User Sales', 'user.sales@contoh.test', true, false],
    [L.E.id, 'Contoh User Kurir', 'user.kurir@contoh.test', true, false],
  ] as const) {
    await prisma.positionUser.create({
      data: {
        positionId: pos,
        nama,
        email,
        ikutInterview: interview,
        terimaPrescreening: prescr,
        createdById: admin.id,
      },
    });
  }

  console.log('\nTemplate pesan');
  await simpanTemplate({
    jenis: 'PRESCREENING_WA',
    saluran: 'WHATSAPP',
    positionId: L.A.id,
    perihal: null,
    isi: CONTOH_PRESCREENING_WA,
    olehId: admin.id,
  });
  for (const jenis of ['PSIKOTES', 'PENOLAKAN'] as const) {
    for (const saluran of ['EMAIL', 'WHATSAPP'] as const) {
      const n = naskahBawaan({ jenis, saluran });
      await simpanTemplate({ jenis, saluran, positionId: null, perihal: n.perihal, isi: n.isi, olehId: admin.id });
    }
  }
  const wa = await buatTemplateWa(
    {
      jenis: 'UNDANGAN_INTERVIEW',
      judul: 'Contoh undangan interview',
      isi: 'Halo {{nama}}, ini contoh undangan interview {{posisi}} pada {{tanggal}} pukul {{jam}} di {{lokasi}}.',
    },
    admin.id,
  );
  await jadikanBawaanTemplateWa('UNDANGAN_INTERVIEW', wa.id, admin.id);

  console.log('\nLamaran contoh di Inbox');
  const contoh = [
    ['Contoh Ani Lestari', L.A.id],
    ['Contoh Budi Santoso', L.B.id],
    ['Contoh Citra Dewi', L.C.id],
    ['Contoh Dodi Pratama', L.D.id],
    ['Contoh Eka Putri', L.E.id],
    ['Contoh Fajar Nugroho', L.F.id],
  ] as const;
  for (const [i, [nama, positionId]] of contoh.entries()) {
    await createManualApplication(
      {
        source: ApplicationSource.REFERENSI,
        applicantName: nama,
        applicantEmail: `${nama.split(' ')[1].toLowerCase()}.inbox@contoh.test`,
        phone: `0812000000${String(i + 1).padStart(2, '0')}`,
        positionId,
        note: 'Data contoh staging.',
      },
      { olehId: admin.id },
    );
  }

  const ringkas: Record<string, number> = {
    'akun HRD': await prisma.hrdUser.count(),
    lowongan: await prisma.position.count(),
    'user peminta': await prisma.positionUser.count(),
    'tes aktif': await prisma.testDefinition.count({ where: { isActive: true } }),
    'versi norma aktif': await prisma.normTable.count({ where: { isActive: true } }),
    template: await prisma.templateKiriman.count(),
    lamaran: await prisma.application.count(),
  };
  console.log('\nRingkasan');
  for (const [k, v] of Object.entries(ringkas)) console.log(`  ${k.padEnd(20)} ${v}`);
  console.log(`\n✓ Staging terisi. Masuk sebagai ${AKUN_UJI.admin.email} (password = UJI_PASSWORD).\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
