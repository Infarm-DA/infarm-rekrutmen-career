/**
 * DATA CONTOH untuk database STAGING (keputusan HRD 21 Oktober 2026).
 *
 *   npm run seed:staging -- --dari-nol        # kosongkan lalu isi ulang
 *   npm run seed:staging -- --tambah-contoh   # hanya MENAMBAH lowongan Contoh A–G yang belum ada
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
import { slugDepartemen } from '../src/lib/departemen';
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
import { slugJenisForm, type PertanyaanDraf } from '../src/lib/screening';

const DARI_NOL = process.argv.includes('--dari-nol');
const TAMBAH = process.argv.includes('--tambah-contoh');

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

// ── Pustaka & lowongan contoh — dipakai seed penuh DAN `--tambah-contoh` ─────
// Satu susunan untuk keduanya: dua salinan tabel lowongan A–G pasti menyimpang,
// lalu `uji:alur` membaca susunan yang berbeda tergantung cara staging diisi.

type Kunci = keyof typeof LOWONGAN_UJI;
const SEMUA_KUNCI = Object.keys(LOWONGAN_UJI) as Kunci[];
type Dept = { operasional: { id: string }; komersial: { id: string } };
type Pustaka = { naskah: { id: string }; formDiri: { id: string }; prescreening: { id: string }; ujian: { id: string } };

const JUDUL = {
  naskah: 'Contoh SoW magang',
  formDiri: 'Contoh form data diri',
  prescreening: 'Contoh prescreening',
  ujian: 'Contoh tes teknis',
} as const;
const JENIS_DIRI = 'Data diri (contoh)';

async function buatNaskahContoh(adminId: string) {
  const naskah = await buatNaskah(adminId, JUDUL.naskah);
  await simpanDrafNaskah(naskah.id, {
    judul: JUDUL.naskah,
    naskah: 'Ini naskah CONTOH untuk lingkungan uji.\n\nKandidat menyetujui ketentuan contoh ini.',
    labelSetuju: 'Saya setuju',
    labelTolak: 'Saya tidak bersedia',
  });
  await terbitkanNaskah(naskah.id, true);
  return naskah;
}

async function buatFormDiriContoh(adminId: string, jenisId?: string) {
  const jenis = jenisId ? { id: jenisId } : await buatJenisForm(JENIS_DIRI);
  const formDiri = await buatForm(adminId, { jenisId: jenis.id, judul: JUDUL.formDiri, peran: 'FORM' });
  await simpanDrafForm(formDiri.id, {
    judul: JUDUL.formDiri,
    jenisId: jenis.id,
    pertanyaan: [teks('Alamat domisili'), teks('Tanggal bisa mulai bekerja', 'TANGGAL')],
  });
  await terbitkanForm(formDiri.id, true);
  return formDiri;
}

async function buatPrescreeningContoh(adminId: string) {
  const prescreening = await buatForm(adminId, { jenisId: null, judul: JUDUL.prescreening, peran: 'PRESCREENING' });
  await simpanDrafForm(prescreening.id, {
    judul: JUDUL.prescreening,
    jenisId: null,
    pertanyaan: [
      pilihan('Bersedia ditempatkan di luar kota?', ['Ya', 'Tidak'], ['Ya']),
      pilihan('Pengalaman kerja di bidang ini', ['Belum ada', '1–2 tahun', 'Lebih dari 2 tahun'], ['1–2 tahun']),
      teks('Ceritakan singkat pekerjaan terakhir Anda'),
    ],
  });
  await terbitkanForm(prescreening.id, true);
  return prescreening;
}

async function buatUjianContoh(adminId: string) {
  const ujian = await buatForm(adminId, { jenisId: null, judul: JUDUL.ujian, peran: 'UJIAN' });
  await simpanDrafForm(ujian.id, {
    judul: JUDUL.ujian,
    jenisId: null,
    pertanyaan: [teks('Jelaskan langkah Anda memeriksa data penjualan yang janggal.', 'TEKS_PANJANG')],
  });
  await terbitkanForm(ujian.id, true);
  return ujian;
}

/**
 * Membuat lowongan contoh untuk `kunci` saja, beserta paket psikotes, paket
 * screening, user peminta, dan template prescreening WA lowongan A. Hanya
 * MEMBUAT baris baru yang menempel pada lowongan baru — tidak menyentuh baris lain.
 */
async function pasangLowonganContoh(adminId: string, dept: Dept, p: Pustaka, kunci: readonly Kunci[]) {
  const SOW_DOCS = 'https://docs.google.com/document/d/contoh-sow-staging/edit';
  const susunan: Record<
    Kunci,
    {
      departemenId: string;
      mode?: 'WHATSAPP' | 'APLIKASI';
      sowUrl?: string;
      aktif?: boolean;
      tes?: string[];
      screening?: { naskahAkarId: string | null; formAkarIds: string[]; ujianAkarIds: string[]; prescreeningAkarIds: string[] };
      user?: [nama: string, email: string, interview: boolean, prescr: boolean][];
    }
  > = {
    A: {
      departemenId: dept.komersial.id,
      sowUrl: SOW_DOCS,
      tes: SEMUA_TES,
      screening: { naskahAkarId: null, formAkarIds: [p.formDiri.id], ujianAkarIds: [p.ujian.id], prescreeningAkarIds: [p.prescreening.id] },
      user: [
        ['Contoh User Analitik', 'user.analitik@contoh.test', true, true],
        ['Contoh Manajer Komersial', 'manajer.komersial@contoh.test', false, false],
      ],
    },
    B: {
      departemenId: dept.operasional.id,
      mode: 'APLIKASI',
      tes: SEBAGIAN,
      screening: { naskahAkarId: p.naskah.id, formAkarIds: [], ujianAkarIds: [], prescreeningAkarIds: [p.prescreening.id] },
    },
    C: {
      departemenId: dept.komersial.id,
      tes: SEMUA_TES,
      screening: { naskahAkarId: null, formAkarIds: [p.formDiri.id], ujianAkarIds: [p.ujian.id], prescreeningAkarIds: [] },
      user: [['Contoh User Sales', 'user.sales@contoh.test', true, false]],
    },
    D: {
      departemenId: dept.operasional.id,
      screening: { naskahAkarId: null, formAkarIds: [], ujianAkarIds: [p.ujian.id], prescreeningAkarIds: [] },
    },
    E: { departemenId: dept.operasional.id, user: [['Contoh User Kurir', 'user.kurir@contoh.test', true, false]] },
    // F: mode WhatsApp + form prescreening, SENGAJA tanpa template (temuan P7).
    F: {
      departemenId: dept.komersial.id,
      tes: SEBAGIAN,
      screening: { naskahAkarId: null, formAkarIds: [], ujianAkarIds: [], prescreeningAkarIds: [p.prescreening.id] },
    },
    G: { departemenId: dept.komersial.id, aktif: false, tes: SEMUA_TES },
  };

  const dibuat: Partial<Record<Kunci, { id: string; name: string }>> = {};
  for (const k of kunci) {
    const s = susunan[k];
    const L = await buatLowongan({ jabatan: 'Staff', posisi: LOWONGAN_UJI[k], departemenId: s.departemenId, mode: s.mode, sowUrl: s.sowUrl, aktif: s.aktif });
    dibuat[k] = L;
    if (s.tes) await simpanPaketLowongan(L.id, s.tes);
    if (s.screening) await simpanPaketScreening(L.id, s.screening);
    for (const [nama, email, interview, prescr] of s.user ?? []) {
      await prisma.positionUser.create({
        data: { positionId: L.id, nama, email, ikutInterview: interview, terimaPrescreening: prescr, createdById: adminId },
      });
    }
    if (k === 'A') {
      await simpanTemplate({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', positionId: L.id, perihal: null, isi: CONTOH_PRESCREENING_WA, olehId: adminId });
    }
    console.log(`  • lowongan ${k} "${L.name}" → ${L.id}`);
  }
  return dibuat;
}

/**
 * `--tambah-contoh` (16 November 2026, T116): mengisi lowongan Contoh A–G yang
 * BELUM ADA tanpa mengosongkan staging. Tidak mengubah atau menghapus baris yang
 * sudah ada: tidak menjalankan importer, tidak menulis template umum maupun
 * template interview, tidak membuat lamaran Inbox, tidak menulis penanda.
 * Pustaka & departemen "Contoh …" yang sudah ada dipakai ulang (dicari dari
 * judul/slug), yang belum ada dibuat. Contoh A–G yang sudah ada = tidak ada apa
 * pun yang dibuat ulang.
 */
async function tambahContoh(password: string) {
  console.log(`\nSeed staging --tambah-contoh (${process.env.STAGING_PROJECT_REF}) — hanya MENAMBAH\n`);
  if (!(await adaPenanda(prisma))) {
    console.error('✗ Database ini tidak bertanda staging. --tambah-contoh hanya untuk staging yang sudah disiapkan.');
    process.exit(2);
  }
  const admin = await prisma.hrdUser.findUnique({ where: { email: AKUN_UJI.admin.email }, select: { id: true } });
  if (!admin) {
    console.error(`✗ Akun ${AKUN_UJI.admin.email} tidak ada — --tambah-contoh tidak membuat admin (itu bagian seed penuh).`);
    process.exit(2);
  }
  const catatan: string[] = [];

  const kurang: Kunci[] = [];
  for (const k of SEMUA_KUNCI) {
    const ada = await prisma.position.findFirst({ where: { posisi: LOWONGAN_UJI[k] }, select: { id: true } });
    if (ada) console.log(`  • lowongan ${k} "${LOWONGAN_UJI[k]}" sudah ada (${ada.id}) — dilewati`);
    else kurang.push(k);
  }

  for (const a of [AKUN_UJI.hrd1, AKUN_UJI.hrd2]) {
    if (await prisma.hrdUser.findUnique({ where: { email: a.email }, select: { id: true } })) continue;
    const u = await createHrdUser({ ...a, role: UserRole.HRD, password });
    catatan.push(`akun HRD ${a.email} → ${u.id}`);
  }

  if (kurang.length === 0) {
    console.log('\n✓ Lowongan Contoh A–G sudah lengkap. Tidak ada yang dibuat.');
    for (const c of catatan) console.log(`  DIBUAT: ${c}`);
    return;
  }

  const dept = async (nama: string) => {
    const ada = await prisma.departemen.findUnique({ where: { slug: slugDepartemen(nama) }, select: { id: true } });
    if (ada) return ada;
    const d = await buatDepartemen(nama);
    catatan.push(`departemen "${nama}" → ${d.id}`);
    return d;
  };
  const departemen = { operasional: await dept('Contoh Operasional'), komersial: await dept('Contoh Komersial') };

  const akarForm = (judul: string, peran: 'FORM' | 'PRESCREENING' | 'UJIAN') =>
    prisma.screeningForm.findFirst({
      where: { judul, peran, akarId: null, arsipPada: null, publishedAt: { not: null } },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
  const pakaiAtauBuat = async (nama: string, cari: () => Promise<{ id: string } | null>, buat: () => Promise<{ id: string }>) => {
    const ada = await cari();
    if (ada) return ada;
    const b = await buat();
    catatan.push(`${nama} → ${b.id}`);
    return b;
  };
  const pustaka = {
    naskah: await pakaiAtauBuat(
      `naskah SoW "${JUDUL.naskah}"`,
      () => prisma.agreementDoc.findFirst({ where: { judul: JUDUL.naskah, akarId: null, arsipPada: null, publishedAt: { not: null } }, orderBy: { createdAt: 'asc' }, select: { id: true } }),
      () => buatNaskahContoh(admin.id),
    ),
    formDiri: await pakaiAtauBuat(
      `form data diri "${JUDUL.formDiri}"`,
      () => akarForm(JUDUL.formDiri, 'FORM'),
      async () => {
        const jenis = await prisma.jenisFormScreening.findUnique({ where: { slug: slugJenisForm(JENIS_DIRI) }, select: { id: true } });
        if (!jenis) catatan.push(`jenis form "${JENIS_DIRI}" (baru)`);
        return buatFormDiriContoh(admin.id, jenis?.id);
      },
    ),
    prescreening: await pakaiAtauBuat(`form prescreening "${JUDUL.prescreening}"`, () => akarForm(JUDUL.prescreening, 'PRESCREENING'), () => buatPrescreeningContoh(admin.id)),
    ujian: await pakaiAtauBuat(`tes teknis "${JUDUL.ujian}"`, () => akarForm(JUDUL.ujian, 'UJIAN'), () => buatUjianContoh(admin.id)),
  };

  console.log(`\nLowongan yang dibuat: ${kurang.join(', ')}`);
  const L = await pasangLowonganContoh(admin.id, departemen, pustaka, kurang);
  for (const [k, l] of Object.entries(L)) catatan.push(`lowongan ${k} "${l!.name}" → ${l!.id} (+ paket, user peminta${k === 'A' ? ', template prescreening WA' : ''})`);
  console.log('\nDIBUAT (catat di daftar data uji):');
  for (const c of catatan) console.log(`  DIBUAT: ${c}`);
}

async function main() {
  const password = process.env.UJI_PASSWORD ?? '';
  if (password.length < 12 || /^changeme/i.test(password)) {
    console.error('✗ UJI_PASSWORD di .env.staging wajib minimal 12 huruf dan tidak berawalan "changeme".');
    process.exit(2);
  }

  if (TAMBAH && DARI_NOL) {
    console.error('✗ --tambah-contoh dan --dari-nol tidak boleh bersamaan.');
    process.exit(2);
  }
  if (TAMBAH) return tambahContoh(password);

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
  const departemen = { operasional: await buatDepartemen('Contoh Operasional'), komersial: await buatDepartemen('Contoh Komersial') };
  const pustaka = {
    naskah: await buatNaskahContoh(admin.id),
    formDiri: await buatFormDiriContoh(admin.id),
    prescreening: await buatPrescreeningContoh(admin.id),
    ujian: await buatUjianContoh(admin.id),
  };

  console.log('\nLowongan (A–G)');
  const L = await pasangLowonganContoh(admin.id, departemen, pustaka, SEMUA_KUNCI);

  console.log('\nTemplate pesan');
  for (const jenis of ['PSIKOTES', 'PENOLAKAN'] as const) {
    for (const saluran of ['EMAIL', 'WHATSAPP'] as const) {
      const n = naskahBawaan({ jenis, saluran });
      await simpanTemplate({ jenis, saluran, positionId: null, perihal: n.perihal, isi: n.isi, olehId: admin.id });
    }
  }
  // Tanpa template email undangan interview, jadwal interview lewat email ditolak
  // (gladi rilis 18 Nov 2026). Naskahnya bawaan kode, sudah memuat {{rincian}}.
  {
    const n = naskahBawaan({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL' });
    await simpanTemplate({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', positionId: null, perihal: n.perihal, isi: n.isi, olehId: admin.id });
  }
  // {{link_formulir}} wajib di WA undangan interview (template-wa.ts, keputusan T10).
  const wa = await buatTemplateWa(
    {
      jenis: 'UNDANGAN_INTERVIEW',
      judul: 'Contoh undangan interview',
      isi: 'Halo {{nama}}, ini contoh undangan interview {{posisi}} pada {{tanggal}} pukul {{jam}} di {{lokasi}}.\n\nIsi data diri: {{link_formulir}}',
    },
    admin.id,
  );
  await jadikanBawaanTemplateWa('UNDANGAN_INTERVIEW', wa.id, admin.id);

  console.log('\nLamaran contoh di Inbox');
  const contoh = [
    ['Contoh Ani Lestari', L.A!.id],
    ['Contoh Budi Santoso', L.B!.id],
    ['Contoh Citra Dewi', L.C!.id],
    ['Contoh Dodi Pratama', L.D!.id],
    ['Contoh Eka Putri', L.E!.id],
    ['Contoh Fajar Nugroho', L.F!.id],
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
