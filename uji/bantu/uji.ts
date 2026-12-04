/**
 * Pembantu uji alur. Semua permintaan memakai route & bentuk badan yang SAMA
 * dengan yang dikirim layar — uji yang menembak jalan pintas menguji aplikasi
 * yang tidak dipakai siapa pun.
 */
import { readFileSync, existsSync } from 'node:fs';
import { test as dasar, expect, request as buatRequest, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { prisma, bacaTabSatuLamaran } from './db';
import { AKUN_UJI, LOWONGAN_UJI } from '../../scripts/_staging';
import { naskahBawaan, CONTOH_PRESCREENING_WA } from '../../src/lib/template-kiriman';
import type { TabLamaran } from '../../src/lib/tahap';

export { expect, prisma };
export const BASE = process.env.UJI_BASE_URL || 'http://localhost:3100';
/** Satu permintaan yang macet gagal dalam semenit, bukan menghabiskan waktu seluruh skenario. */
const BATAS_PERMINTAAN_MS = 60_000;

// ---------------------------------------------------------------------------
// HRD
// ---------------------------------------------------------------------------

export type Hrd = { api: APIRequestContext; page: Page; id: string; email: string };

/** Login NextAuth credentials — bentuk yang sama dengan `FormMasuk.tsx`. */
export async function masuk(api: APIRequestContext, email: string): Promise<void> {
  const csrf = (await (await api.get('/api/auth/csrf')).json()) as { csrfToken: string };
  const r = await api.post('/api/auth/callback/credentials', {
    form: { email, password: process.env.UJI_PASSWORD ?? '', csrfToken: csrf.csrfToken, callbackUrl: `${BASE}/hrd`, json: 'true' },
  });
  expect(r.status(), `login ${email}`).toBeLessThan(400);
  const sesi = (await (await api.get('/api/auth/session')).json()) as { user?: { email?: string } };
  expect(sesi.user?.email, `sesi ${email} terbentuk`).toBe(email);
}

async function bukaHrd(browser: Browser, email: string): Promise<{ hrd: Hrd; tutup: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL: BASE, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  await masuk(context.request, email);
  const user = await prisma.hrdUser.findUniqueOrThrow({ where: { email }, select: { id: true } });
  const page = await context.newPage();
  return { hrd: { api: context.request, page, id: user.id, email }, tutup: () => context.close() };
}

export const test = dasar.extend<{ admin: Hrd; hrd1: Hrd; hrd2: Hrd; anon: APIRequestContext }>({
  admin: async ({ browser }, use) => {
    const { hrd, tutup } = await bukaHrd(browser, AKUN_UJI.admin.email);
    await use(hrd);
    await tutup();
  },
  hrd1: async ({ browser }, use) => {
    const { hrd, tutup } = await bukaHrd(browser, AKUN_UJI.hrd1.email);
    await use(hrd);
    await tutup();
  },
  hrd2: async ({ browser }, use) => {
    const { hrd, tutup } = await bukaHrd(browser, AKUN_UJI.hrd2.email);
    await use(hrd);
    await tutup();
  },
  /** Kandidat / user departemen: tanpa cookie apa pun. */
  anon: async ({}, use) => {
    const api = await buatRequest.newContext({ baseURL: BASE });
    await use(api);
    await api.dispose();
  },
});

/** POST JSON, memastikan kodenya, mengembalikan badan jawaban. */
export async function kirim<T = Record<string, unknown>>(
  api: APIRequestContext,
  url: string,
  badan: unknown,
  harap: number = 200,
): Promise<T & { message?: string }> {
  const r = await api.post(url, { data: badan as Record<string, unknown>, timeout: BATAS_PERMINTAAN_MS });
  const teks = await r.text();
  let isi: unknown = {};
  try {
    isi = JSON.parse(teks);
  } catch {
    isi = { mentah: teks.slice(0, 300) };
  }
  expect(r.status(), `${url} ${JSON.stringify(badan).slice(0, 160)} → ${teks.slice(0, 300)}`).toBe(harap);
  return isi as T & { message?: string };
}

/** POST yang HARUS ditolak (400/401/403/409) — mengembalikan kode & pesannya. */
export async function ditolak(api: APIRequestContext, url: string, badan: unknown, kode: number[] = [400, 409]) {
  const r = await api.post(url, { data: badan as Record<string, unknown>, timeout: BATAS_PERMINTAAN_MS });
  const teks = await r.text();
  expect(kode, `${url} ${JSON.stringify(badan).slice(0, 160)} harus ditolak, dapat ${r.status()}: ${teks.slice(0, 200)}`).toContain(r.status());
  return { status: r.status(), teks };
}

export const aksiLamaran = (api: APIRequestContext, id: string, badan: Record<string, unknown>, harap = 200) =>
  kirim(api, `/api/hrd/lamaran/${id}`, badan, harap);
export const aksiSesi = (api: APIRequestContext, id: string, badan: Record<string, unknown>, harap = 200) =>
  kirim(api, `/api/hrd/sessions/${id}`, badan, harap);
/**
 * RINCI/PAKET/SCREENING wajib membawa `diubahPada` (penjaga dua HRD, 22 Oktober
 * 2026). Kalau badan tidak menyebutnya, dibaca dari database — sama dengan yang
 * dibaca halaman Rincian saat dibuka. Sebut `diubahPada` sendiri (termasuk
 * `null`) untuk menguji penjaganya.
 */
const DIJAGA_DUA_HRD = new Set(['RINCI', 'PAKET', 'SCREENING']);
export async function diubahPadaLowongan(id: string): Promise<string> {
  const p = await prisma.position.findUniqueOrThrow({ where: { id }, select: { updatedAt: true } });
  return p.updatedAt.toISOString();
}
export const aksiLowongan = async (api: APIRequestContext, id: string, badan: Record<string, unknown>, harap = 200) =>
  kirim(
    api,
    `/api/hrd/lowongan/${id}`,
    DIJAGA_DUA_HRD.has(String(badan.action)) && !('diubahPada' in badan)
      ? { ...badan, diubahPada: await diubahPadaLowongan(id) }
      : badan,
    harap,
  );

/** Catatan "temuan diketahui" — dibaca laporan `uji:alur`, ditandai kuning. */
export function temuanDiketahui(kode: string, keterangan: string) {
  test.info().annotations.push({ type: 'temuan-diketahui', description: `${kode} — ${keterangan}` });
}

// ---------------------------------------------------------------------------
// Lowongan & kandidat
// ---------------------------------------------------------------------------

export async function lowonganContoh(kunci: keyof typeof LOWONGAN_UJI) {
  return prisma.position.findFirstOrThrow({ where: { posisi: LOWONGAN_UJI[kunci] }, select: { id: true, name: true } });
}

let nomorUrut = 0;
function unik() {
  nomorUrut += 1;
  return `${Date.now().toString(36)}${nomorUrut}`;
}

/**
 * Lowongan uji sekali pakai, dibuat lewat API yang sama dengan formulir "Buka
 * lowongan baru" + halaman Rincian. Skenario yang MENGUBAH pengaturan memakai
 * ini, supaya tujuh lowongan contoh tetap seperti yang dijanjikan seed.
 */
export async function buatLowonganUji(
  admin: Hrd,
  o: {
    nama: string;
    tes?: string[];
    mode?: 'WHATSAPP' | 'APLIKASI';
    prescreening?: boolean;
    templateWa?: boolean;
    sow?: boolean;
    ujian?: boolean;
  },
) {
  const posisi = `Uji ${o.nama} ${unik()}`;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
  const id = r.posisi.id;
  await aksiLowongan(admin.api, id, { action: 'PAKET', testCodes: o.tes ?? [] });
  const pustaka = await pustakaContoh();
  await aksiLowongan(admin.api, id, {
    action: 'SCREENING',
    naskahId: o.sow ? pustaka.naskah : null,
    formIds: [],
    ujianIds: o.ujian ? [pustaka.ujian] : [],
    prescreeningIds: o.prescreening ? [pustaka.prescreening] : [],
    modePrescreening: o.mode ?? 'WHATSAPP',
  });
  if (o.templateWa) {
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'TEMPLATE',
      jenis: 'PRESCREENING_WA',
      saluran: 'WHATSAPP',
      positionId: id,
      isi: TEMPLATE_WA_UJI,
    });
  }
  return { id, posisi };
}

export async function pustakaContoh() {
  const form = (peran: 'FORM' | 'UJIAN' | 'PRESCREENING') =>
    prisma.screeningForm.findFirstOrThrow({ where: { peran, akarId: null, arsipPada: null }, select: { id: true } });
  const naskah = await prisma.agreementDoc.findFirstOrThrow({ where: { akarId: null }, select: { id: true } });
  return {
    naskah: naskah.id,
    form: (await form('FORM')).id,
    ujian: (await form('UJIAN')).id,
    prescreening: (await form('PRESCREENING')).id,
  };
}

export type KandidatUji = { id: string; nama: string; email: string; positionId: string };

/** Lamaran baru di Inbox, lewat "Input lamaran → Ketik manual". */
export async function buatKandidat(hrd: Hrd, positionId: string, label: string): Promise<KandidatUji> {
  const kode = unik();
  const nama = `Contoh ${label} ${kode}`;
  const email = `kandidat.${kode}@contoh.test`;
  const r = await kirim<{ id: string }>(hrd.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return { id: r.id, nama, email, positionId };
}

export async function lolosCv(hrd: Hrd, k: KandidatUji) {
  await aksiLamaran(hrd.api, k.id, { action: 'LOLOS_CV', positionId: k.positionId });
}

/** Prescreening WhatsApp: masuk antrean lalu "Buka WhatsApp" — jalur jendela kirim. */
export async function waDibuka(hrd: Hrd, k: KandidatUji) {
  const r = await kirim<{ wa: { kirimanId: string } }>(hrd.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PRESCREENING_WA',
    lamaranId: k.id,
    saluran: 'WHATSAPP',
    isi: TEMPLATE_WA_UJI,
  });
  await kirim(hrd.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: r.wa.kirimanId });
}

export async function tabDari(id: string): Promise<{ tab: TabLamaran; keadaan: string }> {
  const r = await bacaTabSatuLamaran(id);
  if (!r) throw new Error(`lamaran ${id} tidak ditemukan`);
  return { tab: r.tab, keadaan: String(r.keadaan) };
}

export async function harapTab(id: string, tab: TabLamaran, pesan?: string) {
  expect((await tabDari(id)).tab, pesan ?? `tab lamaran ${id}`).toBe(tab);
}

/**
 * Link psikotes tanpa email — jalur WhatsApp jendela kirim yang SAMA dengan
 * layar: KIRIM (link terbit, butir antrean tersimpan) lalu TAUTAN_WA (pesan
 * berisi link, disusun ulang dari token yang berlaku). Menggantikan aksi lama
 * BUAT_LINK yang dibuang 22 Oktober 2026 (temuan audit 3). Penolakan gerbang
 * tetap datang dari `terbitkanLinkTes()` dengan kode yang sama (409/400).
 */
export async function buatLinkTes(
  hrd: Hrd,
  k: KandidatUji,
  harap = 200,
): Promise<{ link?: string; sessionId?: string; message?: string }> {
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'WHATSAPP' });
  const r = await kirim<{ wa?: { kirimanId: string } }>(
    hrd.api,
    '/api/hrd/kiriman',
    { action: 'KIRIM', jenis: 'PSIKOTES', lamaranId: k.id, saluran: 'WHATSAPP', isi: n.isi },
    harap,
  );
  if (harap !== 200) return { message: r.message };
  expect(r.wa?.kirimanId, 'butir antrean WhatsApp').toBeTruthy();
  const t = await kirim<{ teks: string }>(hrd.api, '/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId: r.wa!.kirimanId });
  const link = /https?:\/\/[^\s)>"]+\/t\/[^\s)>"]+/.exec(t.teks)?.[0];
  expect(link, 'link tes di pesan WhatsApp').toBeTruthy();
  return { link, sessionId: await sesiDari(k.id) };
}

/** Link psikotes LEWAT EMAIL — jendela kirim, template umum. Surat ditahan; tautan dibaca dari berkasnya. */
export async function kirimPsikotesEmail(hrd: Hrd, k: KandidatUji, opsi: { ulang?: boolean } = {}) {
  const n = naskahBawaan({ jenis: 'PSIKOTES', saluran: 'EMAIL' });
  await kirim(hrd.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PSIKOTES',
    lamaranId: k.id,
    saluran: 'EMAIL',
    perihal: n.perihal,
    isi: n.isi,
    ...(opsi.ulang ? { ulang: true } : {}),
  });
  return tautanTerakhir(k.email, '/t/');
}

export async function sesiDari(lamaranId: string) {
  const a = await prisma.application.findUniqueOrThrow({ where: { id: lamaranId }, select: { testSessionId: true } });
  if (!a.testSessionId) throw new Error('lamaran belum punya sesi tes');
  return a.testSessionId;
}

// ---------------------------------------------------------------------------
// Surat tertahan
// ---------------------------------------------------------------------------

export type SuratTertahan = { waktu: string; mode: string; tujuanAsli: string[]; dikirimKe: string | null; perihal: string; teks: string };

export function suratTertahan(): SuratTertahan[] {
  const berkas = process.env.SURAT_UJI_BERKAS;
  if (!berkas || !existsSync(berkas)) return [];
  return readFileSync(berkas, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((b) => JSON.parse(b) as SuratTertahan);
}

export function suratUntuk(email: string) {
  return suratTertahan().filter((s) => s.tujuanAsli.some((t) => t.toLowerCase() === email.toLowerCase()));
}

/** Tautan terakhir berawalan `jalur` (`/t/`, `/s/`, `/u/`) di surat untuk alamat itu. */
export function tautanTerakhir(email: string, jalur: '/t/' | '/s/' | '/u/'): string {
  const pola = new RegExp(`https?://[^\\s)>"]+${jalur.replace(/\//g, '\\/')}[^\\s)>"]+`, 'g');
  const surat = suratUntuk(email).reverse();
  for (const s of surat) {
    const ketemu = s.teks.match(pola);
    if (ketemu?.length) return ketemu[ketemu.length - 1];
  }
  throw new Error(`Tidak ada surat tertahan untuk ${email} yang memuat ${jalur}`);
}

// ---------------------------------------------------------------------------
// Kandidat mengerjakan tes (jawaban otomatis lewat API kandidat)
// ---------------------------------------------------------------------------

const acak = <T>(xs: T[]): T => xs[Math.floor(Math.random() * xs.length)];

/** Menjalankan `fn` atas semua butir, paling banyak `lebar` bersamaan. */
async function serentak<T>(butir: T[], fn: (b: T) => Promise<unknown>, lebar = 6): Promise<void> {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(lebar, butir.length) }, async () => {
      while (i < butir.length) await fn(butir[i++]);
    }),
  );
}

type Soal = { id: string; nomor: number; bagian: number | null; opsi: string[] };

async function soalTes(testDefinitionId: string): Promise<Soal[]> {
  const items = await prisma.testItem.findMany({
    where: { testDefinitionId },
    select: { id: true, itemNumber: true, payload: true, options: { select: { optionKey: true } } },
    orderBy: { itemNumber: 'asc' },
  });
  return items.map((it) => ({
    id: it.id,
    nomor: it.itemNumber,
    bagian: (it.payload as { bagian?: number } | null)?.bagian ?? null,
    opsi: it.options.map((o) => o.optionKey),
  }));
}

export function tokenDari(link: string) {
  return link.split('/t/')[1].split(/[?#]/)[0];
}

/**
 * Nomor HP profil UNIK per kandidat (4 Desember 2026) — pola 0899… (nomor uji, bukan
 * milik siapa pun). Dulu selalu 081234567890: semua kandidat uji terbaca satu orang oleh
 * pencocok lamaran ganda & blacklist (9 digit terakhir), dan chip "Perlu dicek" penuh.
 */
export function nomorHpUji(): string {
  return `0899${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
}

export async function isiProfil(anon: APIRequestContext, link: string, nama: string, email: string) {
  await kirim(anon, `/api/candidate/${tokenDari(link)}/profile`, {
    fullName: nama,
    email,
    phone: nomorHpUji(),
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
 * Mengerjakan seluruh tes satu sesi lewat API kandidat, secepatnya. Tidak ada
 * video yang diputar. `berhentiSetelahMulai` = mulai tes pertama, jawab satu
 * soal, lalu berhenti (kandidat "sedang mengerjakan").
 */
export async function kerjakanTes(
  anon: APIRequestContext,
  link: string,
  o: { nama: string; email: string; berhentiSetelahMulai?: boolean; isiProfil?: boolean },
) {
  const token = tokenDari(link);
  const api = `/api/candidate/${token}`;
  expect((await anon.get(`/t/${token}`)).status(), 'halaman pembuka kandidat').toBe(200);
  if (o.isiProfil !== false) await isiProfil(anon, link, o.nama, o.email);

  const sesi = await prisma.testSession.findFirstOrThrow({
    where: { candidate: { email: o.email.toLowerCase() } },
    orderBy: { createdAt: 'desc' },
    select: {
      attempts: {
        orderBy: { sequence: 'asc' },
        select: { id: true, status: true, testDefinitionId: true, testDefinition: { select: { code: true, config: true } } },
      },
    },
  });

  for (const a of sesi.attempts) {
    if (a.status !== 'NOT_STARTED' && a.status !== 'IN_PROGRESS') continue;
    const kode = a.testDefinition.code;
    const soal = await soalTes(a.testDefinitionId);
    await kirim(anon, `${api}/attempt/${a.id}/start`, {});
    const jawab = (testItemId: string, answer: unknown) =>
      kirim(anon, `${api}/attempt/${a.id}/answer`, { testItemId, answer, timeSpentMs: 400 });

    if (o.berhentiSetelahMulai) {
      if (kode === 'CFIT') await kirim(anon, `${api}/attempt/${a.id}/bagian/1`, { lanjut: false });
      const s = soal[0];
      if (kode === 'PAPI') await jawab(s.id, { choice: s.opsi[0] });
      else if (kode === 'DISC') await jawab(s.id, { most: s.opsi[0], least: s.opsi[1] });
      else if (kode === 'BELBIN') await jawab(s.id, { allocations: { [s.opsi[0]]: 10 } });
      else if (kode === 'KRAEPELIN_KOTAK') await jawab(s.id, { angka: 3 });
      else if (kode === 'CFIT') await jawab(s.id, { pilihan: s.opsi[0] });
      return;
    }

    // Jawaban dikirim SERENTAK, bukan satu-satu: ke Supabase lewat internet satu
    // jawaban ±2,5 detik, dan 400 jawaban berurutan melewati batas waktu skenario.
    // Server tidak memeriksa urutan jawaban — KECUALI Kraepelin kotak sejak
    // BUG-023 (soal berikutnya saja), yang karena itu dijawab berurutan.
    if (kode === 'PAPI') await serentak(soal, (s) => jawab(s.id, { choice: acak(s.opsi) }));
    else if (kode === 'DISC')
      await serentak(soal, (s) => {
        const [most, least] = [...s.opsi].sort(() => Math.random() - 0.5);
        return jawab(s.id, { most, least });
      });
    else if (kode === 'BELBIN')
      await serentak(soal, (s) => {
        const pilih = [...s.opsi].sort(() => Math.random() - 0.5).slice(0, 4);
        return jawab(s.id, { allocations: Object.fromEntries(pilih.map((k, i) => [k, [4, 3, 2, 1][i]])) });
      });
    else if (kode === 'KRAEPELIN_KOTAK') {
      let pindah = 0;
      const rencana = soal.map((s, k) => {
        const harusPindah = pindah < 31 && (k + 1) % 4 === 0;
        if (harusPindah) pindah++;
        return { s, answer: harusPindah ? { pindah: true } : { angka: Math.floor(Math.random() * 10) } };
      });
      // BUG-023 (29 Oktober 2026): server kini hanya menerima soal BERIKUTNYA
      // pada attempt Kraepelin kotak yang baru — jadi dijawab berurutan.
      for (const r of rencana) await jawab(r.s.id, r.answer);
    } else if (kode === 'CFIT') {
      const cfg = a.testDefinition.config as { bagian: { nomor: number; jumlahJawaban?: number }[] };
      for (const b of cfg.bagian) {
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { lanjut: false });
        await serentak(
          soal.filter((x) => x.bagian === b.nomor),
          (s) => {
            const n = b.jumlahJawaban ?? 1;
            const huruf = [...s.opsi].sort(() => Math.random() - 0.5).slice(0, n);
            return jawab(s.id, { pilihan: n === 1 ? huruf[0] : huruf });
          },
        );
        await kirim(anon, `${api}/attempt/${a.id}/bagian/${b.nomor}`, { tutup: true });
      }
    }
    await kirim(anon, `${api}/attempt/${a.id}/submit`, {});
  }
}

/**
 * Tes teknis ALUR GABUNG (9i): dijawab lewat link psikotes yang SAMA
 * (`/api/candidate/<token>/tes-teknis`), terbuka sesudah semua psikotes selesai.
 * Nama/email/posisi diisi server dari data diri. Ditambahkan 16 November 2026 —
 * skenario lama memakai keputusan "lanjut interview" lalu tautan UJIAN /s/, yang
 * ditolak sejak alur gabung (src/lib/sessions.ts, PESAN_TES_TEKNIS_BELUM).
 */
export async function jawabTesTeknis(anon: APIRequestContext, link: string, sessionId: string) {
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { testSessionId: sessionId, jenis: 'UJIAN' },
    orderBy: { createdAt: 'desc' },
    select: { forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, pilihan: true } } } } } } },
  });
  const jawaban = sub.forms
    .flatMap((f) => f.form.pertanyaan)
    .filter((q) => q.bentuk !== 'JUDUL_BAGIAN')
    .map((q) => ({
      questionId: q.id,
      nilai:
        q.bentuk === 'YA_TIDAK'
          ? 'YA'
          : q.bentuk === 'PILIHAN_BANYAK'
            ? q.pilihan.slice(0, 1)
            : q.pilihan.length
              ? q.pilihan[0]
              : q.bentuk === 'TAUTAN'
                ? 'https://contoh.test/portofolio'
                : 'Jawaban tes teknis dari uji alur.',
    }));
  await kirim(anon, `/api/candidate/${tokenDari(link)}/tes-teknis`, { aksi: 'SETUJU', nama: '', email: '', jabatan: '', posisi: '', jawaban });
}

/** Hasil tes sesi itu — menunggu penilaian otomatis (dua transaksi, best-effort) selesai. */
export async function hasilSesi(sessionId: string) {
  await expect
    .poll(
      async () =>
        prisma.testResult.count({
          where: { testAttempt: { testSessionId: sessionId }, status: { in: ['CALCULATED', 'CONFIRMED', 'FLAGGED_FOR_PSYCHOLOGIST'] } },
        }),
      { timeout: 180_000, message: 'hasil tes terhitung' },
    )
    .toBeGreaterThan(0);
  return prisma.testResult.findMany({
    where: { testAttempt: { testSessionId: sessionId } },
    select: { id: true, status: true, normTableId: true, testAttempt: { select: { testDefinition: { select: { code: true } } } } },
  });
}

/**
 * Template prescreening WA untuk lowongan UJI (yang tidak punya tautan SoW):
 * contoh bawaan tanpa baris `{{sow}}` — kalau tidak, `cek:konsistensi`
 * (benar) melaporkan template ber-{{sow}} di lowongan tanpa SoW.
 */
export const TEMPLATE_WA_UJI = CONTOH_PRESCREENING_WA.split('\n')
  .filter((b) => !b.includes('{{sow}}'))
  .join('\n');

/**
 * Konfirmasi terakhir jendela Tidak lolos (keputusan HRD 30 Oktober 2026):
 * "Periksa sebelum menandai…" → centang "Saya sudah memeriksa daftar ini" →
 * tombol "Tidak loloskan N kandidat" (dikembalikan, belum ditekan).
 */
// Pola B (mockup J03, 20 Nov 2026): tombol akhir "Tandai N tidak lolos[ & kirim N email]"; bentuk lama tetap diterima.
export async function periksaTidakLolos(page: Page, dlg: import('@playwright/test').Locator, jumlah: number) {
  await dlg.getByRole('button', { name: /^Periksa sebelum menandai/ }).click();
  const tombol = dlg.getByRole('button', { name: new RegExp(`^(Tidak loloskan ${jumlah} kandidat|Tandai (${jumlah} (kandidat )?)?tidak lolos.*)$`) });
  await expect(tombol, 'mati sebelum dicentang').toBeDisabled();
  await dlg.getByLabel('Saya sudah memeriksa daftar ini').check();
  await expect(tombol).toBeEnabled();
  void page;
  return tombol;
}
