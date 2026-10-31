/** Pembuat data UJI-OTOMATIS — lewat route yang sama dengan layar. */
import { expect, type Page } from '@playwright/test';
import { prisma, kirim, aksiLowongan, aksiLamaran, type Hrd, type KandidatUji } from '../bantu/uji';
import { AWALAN } from './snapshot';

export { AWALAN };
let urut = 0;
export function kode() {
  urut += 1;
  return `${Date.now().toString(36)}${urut}`;
}

export const TEMPLATE = (label: string) =>
  `${AWALAN} ${label}\nHalo {{nama}}, ini prescreening untuk posisi {{posisi}}.\nSoal: (1) Berapa lama pengalaman Anda? (2) Bersedia bekerja di lokasi?\nSoW: {{sow}}\nTerima kasih.`;

/** Form PRESCREENING terbit di pustaka — dibuat sekali per putaran. */
let formPre: string | null = null;
export async function formPrescreening(admin: Hrd): Promise<string> {
  if (formPre) return formPre;
  const judul = `${AWALAN} Prescreening`;
  const ada = await prisma.screeningForm.findFirst({
    where: { judul, peran: 'PRESCREENING', akarId: null, arsipPada: null, publishedAt: { not: null } },
    select: { id: true },
  });
  if (ada) return (formPre = ada.id);
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/form', { action: 'BARU', judul, peran: 'PRESCREENING' });
  await kirim(admin.api, `/api/hrd/screening/form/${r.id}`, {
    action: 'SIMPAN',
    judul,
    jenisId: null,
    pertanyaan: [
      { label: 'Berapa lama pengalaman Anda? (UJI-OTOMATIS)', bentuk: 'TEKS_SINGKAT', pilihan: [], wajib: true },
      { label: 'Bersedia bekerja di lokasi? (UJI-OTOMATIS)', bentuk: 'YA_TIDAK', pilihan: [], wajib: true },
    ],
  });
  await kirim(admin.api, `/api/hrd/screening/form/${r.id}`, { action: 'TERBITKAN', berlakukan: true });
  return (formPre = r.id);
}

export type OpsiLowongan = {
  nama: string;
  tes?: string[];
  mode?: 'WHATSAPP' | 'APLIKASI';
  form?: boolean;
  template?: boolean;
  sowUrl?: string | null;
};

/** Lowongan "Staff UJI-OTOMATIS — <nama> <kode>" lewat formulir Buka lowongan + Rincian. */
export async function buatLowongan(admin: Hrd, o: OpsiLowongan) {
  const posisi = `${AWALAN} ${o.nama} ${kode()}`;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
  const id = r.posisi.id;
  if (o.sowUrl) {
    await aksiLowongan(admin.api, id, { action: 'RINCI', jabatan: 'Staff', posisi, openAt: null, closeAt: null, kuota: null, sowUrl: o.sowUrl });
  }
  await aksiLowongan(admin.api, id, { action: 'PAKET', testCodes: o.tes ?? [] });
  await aksiLowongan(admin.api, id, {
    action: 'SCREENING',
    naskahId: null,
    formIds: [],
    ujianIds: [],
    prescreeningIds: o.form ? [await formPrescreening(admin)] : [],
    modePrescreening: o.mode ?? 'WHATSAPP',
  });
  if (o.template) {
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'TEMPLATE',
      jenis: 'PRESCREENING_WA',
      saluran: 'WHATSAPP',
      positionId: id,
      isi: TEMPLATE(o.nama),
    });
  }
  const nama = (await prisma.position.findUniqueOrThrow({ where: { id }, select: { name: true } })).name;
  return { id, posisi, nama };
}

let nomor = 0;
/** Kandidat di Inbox lewat Input lamaran → Ketik manual. */
export async function buatKandidat(hrd: Hrd, positionId: string, label: string, email?: string): Promise<KandidatUji> {
  const k = kode();
  nomor += 1;
  const nama = `${AWALAN} ${label} ${k}`;
  const surel = email ?? `uji-otomatis.${k}@contoh.test`;
  const r = await kirim<{ id: string }>(hrd.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: surel,
    phone: `081200000${String(100 + nomor).slice(-3)}`,
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  return { id: r.id, nama, email: surel, positionId };
}

export async function tambahUser(admin: Hrd, positionId: string, label: string, email: string, atur: Record<string, boolean> = {}) {
  await aksiLowongan(admin.api, positionId, { action: 'USER_TAMBAH', nama: `${AWALAN} User ${label}`, email, ...atur });
  return prisma.positionUser.findFirstOrThrow({ where: { positionId, email }, select: { id: true, nama: true, email: true } });
}

export async function lolosCv(hrd: Hrd, k: KandidatUji) {
  await aksiLamaran(hrd.api, k.id, { action: 'LOLOS_CV', positionId: k.positionId });
}

/**
 * Prescreening WA: masuk antrean (KIRIM), lalu tautan wa.me DIPERIKSA (TAUTAN_WA)
 * tanpa dibuka, dan "Dibuka" dicatat lewat panggilan yang sama dengan onClick
 * tombol "Buka WhatsApp". WhatsApp sungguhan tidak pernah dibuka.
 */
export async function waDibuka(hrd: Hrd, k: KandidatUji, isi: string) {
  const r = await kirim<{ wa: { kirimanId: string; e164: string } }>(hrd.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PRESCREENING_WA',
    lamaranId: k.id,
    saluran: 'WHATSAPP',
    isi,
  });
  expect(r.wa.e164, 'nomor fiktif 6281200000…').toMatch(/^6281200000\d{3}$/);
  await kirim(hrd.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: r.wa.kirimanId });
  return r.wa;
}

/** Menunggu jawaban POST ke `potongan` URL dari sebuah klik. */
export async function klikDanTunggu(page: Page, potongan: string, klik: () => Promise<void>) {
  const tunggu = page.waitForResponse((res) => res.url().includes(potongan) && res.request().method() === 'POST');
  await klik();
  return tunggu;
}

/** Tindakan baris di Progress rekrutmen: tombol di baris kalau ada, kalau tidak lewat menu ⋯. */
export async function tindakanBaris(page: Page, nama: string, teks: string | RegExp) {
  const baris = page.getByRole('row').filter({ hasText: nama });
  await expect(baris, `baris ${nama}`).toHaveCount(1);
  // exact: nama tombol ⋯ memuat nama kandidat (mis. "… Tidak Lolos Layar") — tanpa ini
  // pencocokan sebagian mengira tombol ⋯ adalah tombol "Tidak lolos".
  const tombol = baris.getByRole('button', { name: teks, exact: typeof teks === 'string' });
  if ((await tombol.count()) > 0) {
    await tombol.first().click();
    return;
  }
  await baris.getByRole('button', { name: `Tindakan lain untuk ${nama}` }).click();
  await page.getByRole('menu').getByRole('button', { name: teks }).first().click();
}

export async function bukaLamaran(page: Page, tab: string, positionId: string) {
  const q = new URLSearchParams({ posisi: positionId });
  if (tab !== 'BELUM_SCREENING') q.set('tab', tab);
  await page.goto(`/hrd/lamaran?${q}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Isi lamaran apa adanya untuk SUNTING ("Ubah data"), lowongannya diganti. */
export async function suntingLowongan(hrd: Hrd, lamaranId: string, positionId: string) {
  const a = await prisma.application.findUniqueOrThrow({ where: { id: lamaranId } });
  const tgl = new Date(a.receivedAt.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  await aksiLamaran(hrd.api, lamaranId, {
    action: 'SUNTING',
    applicantName: a.applicantName ?? '',
    applicantEmail: a.applicantEmail ?? '',
    phone: a.phone ?? '',
    positionId,
    source: 'REFERENSI',
    sourceLain: '',
    sourceUrl: '',
    receivedAt: tgl,
    note: a.note ?? '',
  });
}

/** Tekan "Simpan perubahan" di Rincian lowongan dan pastikan tersimpan. */
export async function simpanRincian(page: Page) {
  const r = page.waitForResponse((x) => x.url().includes('/api/hrd/lowongan/') && x.request().method() === 'POST');
  await page.getByRole('button', { name: 'Simpan perubahan' }).click();
  expect((await r).status()).toBe(200);
  await expect(page.getByText('Perubahan tersimpan.', { exact: true })).toBeVisible();
}
