/**
 * Data uji MANUAL di STAGING (19 November 2026, pekerjaan 11). Menyiapkan
 * lowongan "Uji Manual – …" beserta kandidat yang SUDAH berada di keadaan yang
 * dibutuhkan tiap cerita di `docs/panduan-uji-manual.md`.
 *
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx scripts/siapkan-uji-manual.ts --semua
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx scripts/siapkan-uji-manual.ts --cerita=4
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx scripts/siapkan-uji-manual.ts --cerita=4,9
 *   … --hapus-saja --cerita=4      hapus data cerita itu tanpa membuat ulang
 *
 * Setiap cerita punya lowongan SENDIRI. Mereset satu cerita = menghapus
 * lowongannya beserta SELURUH yang menempel padanya (termasuk kandidat yang
 * Anda masukkan sendiri ke lowongan itu), lalu membuatnya ulang. Cerita lain
 * tidak tersentuh.
 *
 * Syarat, dan semuanya diperiksa sebelum satu baris pun ditulis:
 *  - database STAGING (impor pertama `_staging-env`; ref produksi ditolak dua kali);
 *  - surat DITAHAN (`suratDitahan()`) — skrip ini tidak boleh mengirim surat apa pun.
 *    Surat yang "dikirim" lewat fungsi aplikasi di sini dicatat terkirim TANPA
 *    sambungan SMTP; beberapa sengaja diubah jadi GAGAL untuk butir T003/T005;
 *  - server lokal http://127.0.0.1:3400 berjalan dengan env yang sama (bagian
 *    kandidat — data diri, mulai, jawab, kirim — dan "Tidak lolos" dijalankan
 *    lewat route sungguhan, seperti orang menekan tombolnya);
 *  - nomor WA asli dibaca dari berkas DI LUAR repo (`NOMOR_WA_BERKAS`, bawaan
 *    `../uji-manual-2026-11-19/nomor-wa.txt`). Tanpa berkas itu kandidat tidak
 *    diberi nomor sama sekali.
 *
 * Kandidat yang tidak memakai nomor asli dibiarkan TANPA nomor: nomor karangan
 * bisa saja milik orang sungguhan.
 */
import './_staging-env';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ApplicationSource, HiringDecision, OfferStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { PRODUKSI_REF } from '../src/lib/lingkungan';
import { suratDitahan } from '../src/lib/env';
import { pastikanPenanda } from './_staging';
import { namaLowongan } from '../src/lib/lowongan';
import { slugPosisi, simpanPaketLowongan } from '../src/lib/posisi';
import { simpanPaketScreening } from '../src/lib/screening-paket';
import { simpanTemplate } from '../src/lib/kiriman';
import { createManualApplication } from '../src/lib/applications';
import { tandaiLolosCv, terbitkanLinkTes, jadwalkanInterviewLangsung } from '../src/lib/lamaran-aksi';
import { putuskanPrescreeningWa } from '../src/lib/prescreening-wa';
import { reissueSessionLink, setHiringDecision, setJadwalInterview } from '../src/lib/sessions';
import { pindahKeOffering, setPenawaran } from '../src/lib/pipeline';
import { siapkanLembarPenilai } from '../src/lib/hasil-link';

const BASE = 'http://127.0.0.1:3400';
const PENANDA = 'Data uji manual (scripts/siapkan-uji-manual.ts)';

// ─────────────────────────────────────────────────────────────── pengaman ──

function berhenti(p: string): never {
  console.error(`\n✗ ${p}\n`);
  process.exit(2);
}
function pastikanStaging() {
  const ref = process.env.STAGING_PROJECT_REF ?? '';
  for (const k of ['DATABASE_URL', 'DIRECT_URL'] as const) {
    const u = process.env[k] ?? '';
    if (u.includes(PRODUKSI_REF)) berhenti(`${k} menunjuk PRODUKSI — tidak dijalankan.`);
    if (!ref || !u.includes(ref)) berhenti(`${k} tidak memuat ref staging — tidak dijalankan.`);
  }
  if (!suratDitahan()) berhenti('Surat TIDAK ditahan di env ini. Jalankan dengan STAGING_ENV_BERKAS=.env.staging.audit.');
}

function bacaNomor(): { n1: string | null; n2: string | null; n3: string | null } {
  const berkas = resolve(process.env.NOMOR_WA_BERKAS ?? '../uji-manual-2026-11-19/nomor-wa.txt');
  if (!existsSync(berkas)) {
    console.log(`  (berkas nomor WA tidak ada: ${berkas} — kandidat tanpa nomor)`);
    return { n1: null, n2: null, n3: null };
  }
  const isi = Object.fromEntries(
    readFileSync(berkas, 'utf8')
      .split(/\r?\n/)
      .filter((b) => /^NOMOR_\d=/.test(b))
      .map((b) => b.split('=') as [string, string]),
  );
  return { n1: isi.NOMOR_1 ?? null, n2: isi.NOMOR_2 ?? null, n3: isi.NOMOR_3 ?? null };
}

// ─────────────────────────────────────────────────────── server & kandidat ──

type Hrd = (jalur: string, badan?: unknown) => Promise<{ status: number; json: Record<string, unknown> }>;

async function masukHrd(): Promise<Hrd> {
  const password = process.env.UJI_PASSWORD;
  if (!password) berhenti('UJI_PASSWORD kosong.');
  const kue = new Map<string, string>();
  const simpan = (res: Response) => {
    for (const c of res.headers.getSetCookie()) {
      const [pas] = c.split(';');
      const i = pas.indexOf('=');
      kue.set(pas.slice(0, i), pas.slice(i + 1));
    }
  };
  const header = () => [...kue].map(([k, v]) => `${k}=${v}`).join('; ');
  const csrf = await fetch(`${BASE}/api/auth/csrf`).catch(() => berhenti(`Server ${BASE} tidak menjawab.`));
  simpan(csrf);
  const { csrfToken } = (await csrf.json()) as { csrfToken: string };
  const masuk = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: header() },
    body: new URLSearchParams({ csrfToken, email: 'uji.admin@contoh.test', password: password!, json: 'true' }),
  });
  simpan(masuk);
  if (![...kue.keys()].some((k) => k.includes('session-token'))) berhenti('Login HRD uji ke server lokal gagal.');
  // Server lokal harus ber-lencana "surat ditahan".
  const html = await (await fetch(`${BASE}/hrd`, { headers: { Cookie: header() } })).text();
  if (!/surat ditahan/i.test(html)) berhenti('Server lokal tidak menampilkan lencana "surat ditahan" — berhenti.');
  return async (jalur, badan) => {
    const res = await fetch(BASE + jalur, {
      method: badan === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: header() },
      body: badan === undefined ? undefined : JSON.stringify(badan),
    });
    return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  };
}

async function kirimKandidat(jalur: string, badan: unknown) {
  const res = await fetch(BASE + jalur, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(badan) });
  if (!res.ok) throw new Error(`${jalur} → ${res.status} ${await res.text().catch(() => '')}`);
  return res.json().catch(() => ({}));
}

const tokenDari = (link: string) => link.split('/t/')[1].split(/[?#]/)[0];

async function isiProfil(link: string, nama: string, email: string, telepon: string | null) {
  await fetch(`${BASE}/t/${tokenDari(link)}`); // halaman pembuka, seperti kandidat membuka link
  await kirimKandidat(`/api/candidate/${tokenDari(link)}/profile`, {
    fullName: nama,
    email,
    phone: telepon ?? '00000000', // sengaja tidak terbaca sebagai nomor WA (bacaNomor menolaknya)
    birthDate: '1998-01-01',
    gender: 'FEMALE',
    address: '',
    major: '',
    positionApplied: '',
    lastEducation: 'S1/D4',
    lastEducationLainnya: '',
  });
}

/**
 * Mengerjakan tes lewat route kandidat. `selesai` = kode tes yang dikerjakan
 * sampai dikirim; `mulai` = kode tes yang dimulai lalu dijawab SEBAGIAN (sedang
 * mengerjakan). Hanya PAPI, DISC, Belbin.
 */
async function kerjakan(link: string, sessionId: string, o: { selesai?: string[]; mulai?: string[] }) {
  const api = `/api/candidate/${tokenDari(link)}`;
  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: sessionId },
    orderBy: { sequence: 'asc' },
    select: { id: true, testDefinitionId: true, testDefinition: { select: { code: true } } },
  });
  for (const a of attempts) {
    const kode = a.testDefinition.code;
    const penuh = o.selesai?.includes(kode);
    const sebagian = o.mulai?.includes(kode);
    if (!penuh && !sebagian) continue;
    const soal = await prisma.testItem.findMany({
      where: { testDefinitionId: a.testDefinitionId, isActive: true },
      orderBy: { itemNumber: 'asc' },
      select: { id: true, options: { select: { optionKey: true }, orderBy: { optionKey: 'asc' } } },
    });
    await kirimKandidat(`${api}/attempt/${a.id}/start`, {});
    const daftar = penuh ? soal : soal.slice(0, 3);
    // Dikirim 6 sekaligus (pola uji/bantu/uji.ts): satu jawaban ke Supabase
    // ±2,5 detik, dan 114 jawaban berurutan memakan ±5 menit per kandidat.
    // Server tidak memeriksa urutan jawaban PAPI/DISC/Belbin.
    const tugas = daftar.map((s, i) => async () => {
      const k = s.options.map((x) => x.optionKey);
      const geser = i % k.length;
      const answer =
        kode === 'PAPI'
          ? { choice: k[geser % 2] }
          : kode === 'DISC'
            ? { most: k[geser], least: k[(geser + 1) % k.length] }
            : kode === 'BELBIN'
              ? { allocations: { [k[geser]]: 4, [k[(geser + 1) % k.length]]: 3, [k[(geser + 2) % k.length]]: 2, [k[(geser + 3) % k.length]]: 1 } }
              : null;
      if (!answer) throw new Error(`Tes ${kode} tidak dikerjakan skrip ini.`);
      await kirimKandidat(`${api}/attempt/${a.id}/answer`, { testItemId: s.id, answer, timeSpentMs: 900 });
    });
    for (let j = 0; j < tugas.length; j += 6) await Promise.all(tugas.slice(j, j + 6).map((t) => t()));
    if (penuh) await kirimKandidat(`${api}/attempt/${a.id}/submit`, {});
  }
}

// ──────────────────────────────────────────────────────────── pembangun ──

type Ctx = { adminId: string; hrd: Hrd; nomor: ReturnType<typeof bacaNomor>; deptId: string; pustaka: Pustaka };
type Pustaka = { sow: string | null; prescreening: string | null; formDiri: string | null };
type Lowongan = { id: string; name: string };
type Lamaran = { id: string; nama: string | null; email: string; telepon: string | null };

async function cariPustaka(): Promise<Pustaka> {
  const form = async (judul: string) =>
    (await prisma.screeningForm.findFirst({ where: { judul, akarId: null, arsipPada: null }, select: { id: true } }))?.id ?? null;
  const sow = (await prisma.agreementDoc.findFirst({ where: { judul: 'Contoh SoW magang', akarId: null, arsipPada: null }, select: { id: true } }))?.id ?? null;
  return { sow, prescreening: await form('Contoh prescreening'), formDiri: await form('Contoh form data diri') };
}

/** Template prescreening WhatsApp milik lowongan. Tanpa {{sow}}: lowongan uji tidak ber-SoW. */
const TEMPLATE_PRESCREENING_WA = [
  'Halo {{nama}}, terima kasih sudah melamar posisi {{posisi}} di Infarm.',
  '',
  'Sebelum lanjut, mohon balas pesan ini dengan jawaban singkat:',
  '1. Di kota mana Anda tinggal sekarang?',
  '2. Kapan Anda bisa mulai bekerja?',
  '3. Berapa gaji yang Anda harapkan?',
  '',
  'Terima kasih,',
  'Tim Rekrutmen Infarm',
].join('\n');

async function lowongan(
  c: Ctx,
  posisi: string,
  o: {
    tes?: string[];
    mode?: 'WHATSAPP' | 'APLIKASI';
    templateWa?: boolean;
    prescreeningAplikasi?: boolean;
    formDiri?: boolean;
    user?: { nama: string; email: string; jabatan: string; interview: boolean; psikotes: boolean }[];
    aktif?: boolean;
  },
): Promise<Lowongan> {
  const name = namaLowongan('Staff', posisi)!;
  const L = await prisma.position.create({
    data: {
      name,
      slug: slugPosisi(name),
      jabatan: 'Staff',
      posisi,
      departemenId: c.deptId,
      modePrescreening: o.mode ?? 'WHATSAPP',
      isActive: true,
      kuota: 2,
    },
    select: { id: true, name: true },
  });
  if (o.tes?.length) await simpanPaketLowongan(L.id, o.tes);
  const pakaiPrescreeningApp = o.prescreeningAplikasi && c.pustaka.prescreening;
  if (pakaiPrescreeningApp || o.formDiri) {
    await simpanPaketScreening(L.id, {
      naskahAkarId: o.prescreeningAplikasi ? c.pustaka.sow : null,
      formAkarIds: o.formDiri && c.pustaka.formDiri ? [c.pustaka.formDiri] : [],
      ujianAkarIds: [],
      prescreeningAkarIds: pakaiPrescreeningApp ? [c.pustaka.prescreening!] : [],
    });
  }
  if (o.templateWa) {
    await simpanTemplate({
      jenis: 'PRESCREENING_WA',
      saluran: 'WHATSAPP',
      positionId: L.id,
      perihal: null,
      isi: TEMPLATE_PRESCREENING_WA,
      olehId: c.adminId,
    });
  }
  for (const u of o.user ?? []) {
    await prisma.positionUser.create({
      data: {
        positionId: L.id,
        nama: u.nama,
        email: u.email,
        peran: u.jabatan,
        ikutInterview: u.interview,
        terimaPsikotes: u.psikotes,
        terimaUjian: false,
        terimaPrescreening: false,
        createdById: c.adminId,
      },
    });
  }
  if (o.aktif === false) await prisma.position.update({ where: { id: L.id }, data: { isActive: false } });
  console.log(`  • lowongan "${L.name}"`);
  return L;
}

async function lamaran(c: Ctx, L: Lowongan, nama: string | null, email: string, telepon: string | null = null): Promise<Lamaran> {
  const l = await createManualApplication(
    {
      source: ApplicationSource.REFERENSI,
      applicantName: nama,
      applicantEmail: email,
      phone: telepon,
      positionId: L.id,
      note: PENANDA,
    },
    { olehId: c.adminId, paksa: true },
  );
  return { id: l.id, nama, email, telepon };
}

const lolosCv = (c: Ctx, L: Lowongan, l: Lamaran) =>
  tandaiLolosCv({ lamaranId: l.id, olehId: c.adminId, positionId: L.id, telepon: l.telepon });

async function linkTes(c: Ctx, l: Lamaran, kirimEmail = true) {
  const h = await terbitkanLinkTes({ lamaranId: l.id, olehId: c.adminId, validForDays: 7, kirimEmail, lewatiGerbang: true });
  return h;
}

async function selesaiPsikotes(c: Ctx, L: Lowongan, l: Lamaran, kode: string[]) {
  await lolosCv(c, L, l);
  const h = await linkTes(c, l);
  await isiProfil(h.link, l.nama ?? 'Contoh Tanpa Nama', l.email, l.telepon);
  await kerjakan(h.link, h.sessionId, { selesai: kode });
  return h;
}

const jam = (menitDariSekarang: number) => new Date(Date.now() + menitDariSekarang * 60_000);
const besok = (jamWib: number) => {
  const d = new Date(Date.now() + 24 * 3600_000);
  d.setUTCHours(jamWib - 7, 0, 0, 0);
  return d;
};

async function keInterview(c: Ctx, sessionId: string, mulai: Date, tamu: string[] = []) {
  await setHiringDecision({ sessionId, decision: HiringDecision.INTERVIEW, olehId: c.adminId });
  await setJadwalInterview({
    sessionId,
    jadwal: { mulai, menit: 60, lokasi: 'Kantor Infarm (uji)', pewawancara: null, catatan: null, tamu, jenis: 'OFFLINE' },
    olehId: c.adminId,
  });
  if (tamu.length) await siapkanLembarPenilai(sessionId, tamu, c.adminId);
}

/** Interview yang jamnya SUDAH lewat: dijadwalkan dulu, lalu jamnya dimundurkan. */
async function mundurkanJadwal(sessionId: string, menitLalu: number) {
  const t = jam(-menitLalu);
  await prisma.$executeRaw`UPDATE "test_sessions" SET "interview_at" = ${t} WHERE "id" = ${sessionId}`;
  // Riwayat tahap ikut, supaya jam jadwal di riwayat sama dengan jam di sesi.
  await prisma.$executeRaw`UPDATE "riwayat_tahap" SET "jadwal_pada" = ${t}
    WHERE "jadwal_pada" IS NOT NULL AND "application_id" IN (SELECT "id" FROM "applications" WHERE "test_session_id" = ${sessionId})`;
}

/** Ubah catatan surat terakhir sesi/lamaran jadi GAGAL — tanpa SMTP, untuk T003/T005. */
async function jadikanGagal(where: { testSessionId?: string; applicationId?: string }) {
  const n = await prisma.mailDelivery.updateMany({
    where,
    data: {
      status: 'GAGAL',
      terkirimPada: null,
      alasan: 'Uji manual: surat ini sengaja dicatat gagal oleh skrip data uji (tidak ada surat yang berangkat).',
    },
  });
  await prisma.kirimanKandidat.updateMany({ where: where.applicationId ? { applicationId: where.applicationId } : { testSessionId: where.testSessionId }, data: { status: 'GAGAL' } });
  if (n.count === 0) throw new Error('Tidak ada catatan surat yang bisa dijadikan GAGAL.');
}

// ──────────────────────────────────────────────────────────────── cerita ──

const em = (nn: string) => `contoh${nn}@contoh.test`;
const izin = (n: number) => `infarmdataanalyst+kandidat${String(n).padStart(2, '0')}@gmail.com`;
const user = (n: number) => `infarmdataanalyst+user${String(n).padStart(2, '0')}@gmail.com`;
const nm = (nn: string, kode: string, tujuan: string) => `Contoh ${nn} – ${kode} ${tujuan}`;

type Cerita = { nomor: number; judul: string; lowongan: string[]; buat: (c: Ctx) => Promise<void> };

const PSIKO_PENDEK = ['PAPI', 'DISC'];

const CERITA: Cerita[] = [
  {
    nomor: 1,
    judul: 'Lamaran masuk lewat email',
    lowongan: ['Uji Manual C1 Email'],
    buat: async (c) => {
      await lowongan(c, 'Uji Manual C1 Email', { tes: PSIKO_PENDEK });
    },
  },
  {
    nomor: 2,
    judul: 'Perjalanan penuh — prescreening lewat aplikasi (A1)',
    lowongan: ['Uji Manual – C2 Aplikasi'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C2 Aplikasi', {
        mode: 'APLIKASI',
        prescreeningAplikasi: true,
        formDiri: true,
        tes: PSIKO_PENDEK,
      });
      const l = await lamaran(c, L, nm('01', 'A1', 'perjalanan aplikasi'), izin(2), c.nomor.n3);
      await lolosCv(c, L, l);
    },
  },
  {
    nomor: 3,
    judul: 'Perjalanan penuh — prescreening WhatsApp, psikotes di HP, user menilai',
    lowongan: ['Uji Manual – C3 WhatsApp'],
    buat: async (c) => {
      await lowongan(c, 'Uji Manual – C3 WhatsApp', {
        templateWa: true,
        formDiri: true,
        tes: ['PAPI', 'DISC', 'KRAEPELIN_KOTAK', 'CFIT'],
        user: [
          { nama: 'Contoh User Satu', email: user(1), jabatan: 'Manajer Gudang', interview: true, psikotes: true },
          { nama: 'Contoh Atasan Dua', email: user(2), jabatan: 'Kepala Operasional', interview: false, psikotes: true },
        ],
      });
    },
  },
  {
    nomor: 4,
    judul: 'Surat & link bermasalah',
    lowongan: ['Uji Manual – C4 Surat'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C4 Surat', { tes: PSIKO_PENDEK });
      // T005: "Tidak lolos" lewat Email di Inbox → suratnya dicatat GAGAL.
      const a = await lamaran(c, L, nm('02', 'T005', 'surat tidak lolos gagal'), em('02'));
      const r = await c.hrd(`/api/hrd/lamaran/${a.id}`, {
        action: 'ABAIKAN',
        alasanKode: 'BERKAS_TIDAK_LENGKAP',
        kabar: 'EMAIL',
        positionId: L.id,
      });
      if (r.status !== 200) throw new Error(`ABAIKAN ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
      await jadikanGagal({ applicationId: a.id });
      // T003: email link psikotes GAGAL.
      const b = await lamaran(c, L, nm('03', 'T003', 'email link gagal'), em('03'));
      await lolosCv(c, L, b);
      const hb = await linkTes(c, b);
      await jadikanGagal({ testSessionId: hb.sessionId });
      // T063/T072/K1: link kedaluwarsa, belum disentuh.
      const d = await lamaran(c, L, nm('04', 'K1', 'link kedaluwarsa'), izin(3));
      await lolosCv(c, L, d);
      const hd = await linkTes(c, d);
      await prisma.testSession.update({ where: { id: hd.sessionId }, data: { expiresAt: jam(-60 * 24) } });
      // K3/T007/M6: email salah ketik, undangan "terkirim" ke alamat salah.
      const e = await lamaran(c, L, nm('05', 'K3', 'email salah ketik'), 'contoh05.salahketik@contoh.test');
      await lolosCv(c, L, e);
      await linkTes(c, e);
    },
  },
  {
    nomor: 5,
    judul: 'Ubah tes, dua admin, HRD lain, tambah waktu',
    lowongan: ['Uji Manual – C5 Ubah Tes'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C5 Ubah Tes', { tes: PSIKO_PENDEK });
      for (const [nn, kode, tujuan] of [
        ['06', 'H1', 'ubah tes belum mulai'],
        ['07', 'H4', 'dua admin ubah tes'],
        ['08', 'H2', 'HRD biasa link baru'],
      ] as const) {
        const l = await lamaran(c, L, nm(nn, kode, tujuan), em(nn));
        await lolosCv(c, L, l);
        await linkTes(c, l);
      }
      // H3: PAPI selesai, DISC sedang dikerjakan.
      const h3 = await lamaran(c, L, nm('09', 'H3', 'satu selesai satu berjalan'), em('09'));
      await lolosCv(c, L, h3);
      const k3 = await linkTes(c, h3);
      await isiProfil(k3.link, h3.nama!, h3.email, null);
      await kerjakan(k3.link, k3.sessionId, { selesai: ['PAPI'], mulai: ['DISC'] });
      // H11: sedang mengerjakan PAPI.
      const h11 = await lamaran(c, L, nm('10', 'H11', 'tambah waktu'), em('10'));
      await lolosCv(c, L, h11);
      const k11 = await linkTes(c, h11);
      await isiProfil(k11.link, h11.nama!, h11.email, null);
      await kerjakan(k11.link, k11.sessionId, { mulai: ['PAPI'] });
      // U1: semua tes selesai.
      await selesaiPsikotes(c, L, await lamaran(c, L, nm('11', 'U1', 'tes tambahan sesudah selesai'), em('11')), PSIKO_PENDEK);
    },
  },
  {
    nomor: 6,
    judul: 'Lowongan ditutup & paket diubah saat kandidat mengerjakan',
    lowongan: ['Uji Manual – C6 Ditutup', 'Uji Manual – C6 Paket'],
    buat: async (c) => {
      for (const [posisi, nn, kode, tujuan] of [
        ['Uji Manual – C6 Ditutup', '12', 'H9', 'lowongan ditutup'],
        ['Uji Manual – C6 Paket', '13', 'H10', 'paket diubah'],
      ] as const) {
        const L = await lowongan(c, posisi, { tes: PSIKO_PENDEK });
        const l = await lamaran(c, L, nm(nn, kode, tujuan), em(nn));
        await lolosCv(c, L, l);
        const h = await linkTes(c, l);
        await isiProfil(h.link, l.nama!, l.email, null);
        await kerjakan(h.link, h.sessionId, { mulai: ['PAPI'] });
      }
    },
  },
  {
    nomor: 7,
    judul: 'Input lamaran: ganda, nomor sama, langsung ke Psikotes',
    lowongan: ['Uji Manual – C7 Input'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C7 Input', { tes: PSIKO_PENDEK });
      await lamaran(c, L, nm('14', 'K6', 'pendaftar ganda'), em('14'), c.nomor.n1);
    },
  },
  {
    nomor: 8,
    judul: 'Klik ganda & sesi login habis',
    lowongan: ['Uji Manual – C8 Klik'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C8 Klik', { tes: PSIKO_PENDEK });
      await lamaran(c, L, nm('15', 'H5', 'klik ganda'), em('15'));
      await lamaran(c, L, nm('16', 'H6', 'sesi login habis'), em('16'));
    },
  },
  {
    nomor: 9,
    judul: 'Mundur, jadwal berubah, tidak hadir, cadangan',
    lowongan: ['Uji Manual – C9 Interview'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C9 Interview', {
        tes: PSIKO_PENDEK,
        user: [{ nama: 'Contoh User Tiga', email: user(3), jabatan: 'Supervisor', interview: true, psikotes: true }],
      });
      await selesaiPsikotes(c, L, await lamaran(c, L, nm('17', 'K5', 'mundur sesudah tes'), em('17')), PSIKO_PENDEK);
      const off = await selesaiPsikotes(c, L, await lamaran(c, L, nm('18', 'K5', 'mundur di Offering'), em('18')), PSIKO_PENDEK);
      await keInterview(c, off.sessionId, besok(10));
      await mundurkanJadwal(off.sessionId, 120);
      await pindahKeOffering({ sessionId: off.sessionId, olehId: c.adminId });
      await setPenawaran({ sessionId: off.sessionId, status: OfferStatus.SENT, olehId: c.adminId });
      const k4 = await selesaiPsikotes(c, L, await lamaran(c, L, nm('19', 'K4', 'jadwal diubah lalu tidak hadir'), em('19')), PSIKO_PENDEK);
      await keInterview(c, k4.sessionId, besok(9));
      const t102 = await selesaiPsikotes(c, L, await lamaran(c, L, nm('20', 'T102', 'dicadangkan sebelum interview'), em('20')), PSIKO_PENDEK);
      await keInterview(c, t102.sessionId, besok(14), [user(3)]);
    },
  },
  {
    nomor: 10,
    judul: 'Laporan Keluar dari proses (E1)',
    lowongan: ['Uji Manual – C10 Keluar'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C10 Keluar', {});
      const rahmat = await lamaran(c, L, 'Rahmat Hidayat E1', 'rahmat.e1@example.com');
      const sinta = await lamaran(c, L, 'Sinta Wulan E1', 'sinta.e1@example.com');
      for (const l of [rahmat, sinta]) await lolosCv(c, L, l);
      await jadwalkanInterviewLangsung({
        lamaranId: rahmat.id,
        olehId: c.adminId,
        mulai: besok(10),
        menit: 30,
        lokasi: 'Kantor Infarm (uji)',
        pewawancara: null,
        catatan: null,
        userIds: [],
        kirimEmailKandidat: false,
        simpanSaja: true,
      });
      const s = await prisma.application.findUniqueOrThrow({ where: { id: rahmat.id }, select: { testSessionId: true } });
      await mundurkanJadwal(s.testSessionId!, 90);
    },
  },
  {
    nomor: 11,
    judul: 'Kirim massal (email & WhatsApp), pilihan campuran, Tidak lolos massal',
    lowongan: ['Uji Manual – C11 Massal', 'Uji Manual – C11 Massal Ditutup'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C11 Massal', { templateWa: true, tes: PSIKO_PENDEK });
      // Lolos CV, prescreening WA belum dikirim: 3 nomor asli + nama kosong + nama kembar (tanpa nomor).
      const nomor = [c.nomor.n1, c.nomor.n2, c.nomor.n3];
      for (const [i, n] of nomor.entries()) {
        const nn = String(21 + i);
        await lolosCv(c, L, await lamaran(c, L, nm(nn, 'M3', `WA nomor ${i + 1}`), em(nn), n));
      }
      await lolosCv(c, L, await lamaran(c, L, null, 'contoh24.tanpanama@contoh.test'));
      await lolosCv(c, L, await lamaran(c, L, 'Contoh 25 – M3 nama kembar', 'contoh25a@contoh.test'));
      await lolosCv(c, L, await lamaran(c, L, 'Contoh 25 – M3 nama kembar', 'contoh25b@contoh.test'));
      // Psikotes, link BELUM dikirim: 10 alamat izin + 2 alamat .test (ditahan).
      for (let i = 1; i <= 12; i++) {
        const nn = String(25 + i);
        const email = i <= 10 ? izin(i) : em(nn);
        const tel = i <= 3 ? nomor[i - 1] : null;
        const l = await lamaran(c, L, nm(nn, 'M1', i <= 10 ? `kirim massal izin ${i}` : 'kirim massal ditahan'), email, tel);
        await lolosCv(c, L, l);
        await putuskanPrescreeningWa({ lamaranId: l.id, olehId: c.adminId });
      }
      // M2: pilihan campuran.
      const sudah = await lamaran(c, L, nm('38', 'M2', 'sudah punya link'), em('38'));
      await lolosCv(c, L, sudah);
      await putuskanPrescreeningWa({ lamaranId: sudah.id, olehId: c.adminId });
      await linkTes(c, sudah);
      const jalan = await lamaran(c, L, nm('39', 'M2', 'sedang mengerjakan'), em('39'));
      await lolosCv(c, L, jalan);
      await putuskanPrescreeningWa({ lamaranId: jalan.id, olehId: c.adminId });
      const hj = await linkTes(c, jalan);
      await isiProfil(hj.link, jalan.nama!, jalan.email, null);
      await kerjakan(hj.link, hj.sessionId, { mulai: ['PAPI'] });
      const beres = await lamaran(c, L, nm('40', 'M2', 'tes selesai'), em('40'));
      await lolosCv(c, L, beres);
      await putuskanPrescreeningWa({ lamaranId: beres.id, olehId: c.adminId });
      const hs = await linkTes(c, beres);
      await isiProfil(hs.link, beres.nama!, beres.email, null);
      await kerjakan(hs.link, hs.sessionId, { selesai: PSIKO_PENDEK });
      const baru = await lamaran(c, L, nm('41', 'M2', 'link baru belum dikirim'), em('41'));
      await lolosCv(c, L, baru);
      await putuskanPrescreeningWa({ lamaranId: baru.id, olehId: c.adminId });
      const hb = await linkTes(c, baru);
      await reissueSessionLink(hb.sessionId, c.adminId);
      const T = await lowongan(c, 'Uji Manual – C11 Massal Ditutup', { tes: PSIKO_PENDEK });
      await lolosCv(c, T, await lamaran(c, T, nm('42', 'M2', 'lowongan ditutup'), em('42')));
      await prisma.position.update({ where: { id: T.id }, data: { isActive: false } });
    },
  },
  {
    nomor: 12,
    judul: 'Psikotes di HP: kendala koneksi, dua perangkat, mode penyamaran',
    lowongan: ['Uji Manual – C12 HP'],
    buat: async (c) => {
      const L = await lowongan(c, 'Uji Manual – C12 HP', { tes: ['PAPI', 'DISC', 'KRAEPELIN_KOTAK', 'CFIT'] });
      for (const [nn, kode, tujuan, n] of [
        ['43', 'B4', 'mode penyamaran', 4],
        ['44', 'B5', 'dua perangkat', 5],
        ['45', 'T041', 'koneksi lambat Tes B', 6],
      ] as const) {
        const l = await lamaran(c, L, nm(nn, kode, tujuan), izin(n));
        await lolosCv(c, L, l);
        await linkTes(c, l);
      }
    },
  },
];

// ───────────────────────────────────────────────────────────── hapus ──

async function hapusLowongan(nama: string) {
  const name = namaLowongan('Staff', nama)!;
  const L = await prisma.position.findMany({ where: { slug: slugPosisi(name) }, select: { id: true } });
  for (const { id } of L) {
    const apps = (await prisma.application.findMany({ where: { positionId: id }, select: { id: true, testSessionId: true } }));
    const sesi = await prisma.testSession.findMany({
      where: { OR: [{ positionId: id }, { id: { in: apps.map((a) => a.testSessionId).filter((x): x is string => !!x) } }] },
      select: { id: true, candidateId: true },
    });
    const sesiIds = sesi.map((s) => s.id);
    const appIds = apps.map((a) => a.id);
    const pola = [id, ...sesiIds, ...appIds].map((x) => `%${x}%`);
    await prisma.$transaction(
      async (tx) => {
        await tx.screeningSubmission.deleteMany({ where: { OR: [{ applicationId: { in: appIds } }, { positionId: id }, { testSessionId: { in: sesiIds } }] } });
        await tx.testSession.deleteMany({ where: { id: { in: sesiIds } } });
        await tx.application.deleteMany({ where: { id: { in: appIds } } });
        const kand = sesi.map((s) => s.candidateId).filter((x): x is string => !!x);
        if (kand.length) await tx.candidate.deleteMany({ where: { id: { in: kand }, sessions: { none: {} } } });
        await tx.position.delete({ where: { id } });
        if (pola.length) await tx.$executeRaw`DELETE FROM "catatan_pengaturan" WHERE "sasaran" LIKE ANY (${pola}::text[])`;
      },
      { timeout: 60_000, maxWait: 20_000 },
    );
    console.log(`  − "${name}": ${appIds.length} lamaran, ${sesiIds.length} sesi dihapus`);
  }
}

// ────────────────────────────────────────────────────────────── utama ──

async function main() {
  pastikanStaging();
  await pastikanPenanda(prisma);
  const semua = process.argv.includes('--semua');
  const arg = process.argv.find((a) => a.startsWith('--cerita='));
  const pilih = semua ? CERITA.map((c) => c.nomor) : (arg?.slice(9).split(',').map(Number) ?? []);
  if (!pilih.length || pilih.some((n) => !CERITA.find((c) => c.nomor === n))) {
    berhenti(`Sebut --semua atau --cerita=N[,M] (N: ${CERITA.map((c) => c.nomor).join(', ')}).`);
  }
  const hapusSaja = process.argv.includes('--hapus-saja');
  console.log(`Sasaran: STAGING ${process.env.STAGING_PROJECT_REF} · surat ditahan · cerita ${pilih.join(', ')}`);

  const admin = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  const dept = await prisma.departemen.findFirst({ where: { nama: { startsWith: 'Contoh' } }, select: { id: true } });
  if (!dept) berhenti('Departemen "Contoh …" tidak ada di staging.');
  const c: Ctx = {
    adminId: admin.id,
    hrd: hapusSaja ? (async () => ({ status: 0, json: {} })) : await masukHrd(),
    nomor: bacaNomor(),
    deptId: dept!.id,
    pustaka: await cariPustaka(),
  };
  for (const n of pilih) {
    const cerita = CERITA.find((x) => x.nomor === n)!;
    console.log(`\nCerita ${n} — ${cerita.judul}`);
    for (const nama of cerita.lowongan) await hapusLowongan(nama);
    if (!hapusSaja) await cerita.buat(c);
  }
  console.log('\n✓ Selesai. Jalankan cek:konsistensi staging sesudahnya.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
