/**
 * Mengisi STAGING dengan kandidat "Contoh SS …" (@contoh.test) untuk setiap
 * keadaan yang dibutuhkan katalog screenshot. Lewat route yang sama dengan
 * layar (pembantu uji/bantu/uji.ts); surat DITAHAN, tautan dibaca dari berkas
 * surat tertahan dev:staging.
 *
 *   UJI_BASE_URL=http://localhost:3200 SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/screenshot/isi-data.ts
 *
 * Bisa diulang: label yang sudah ada di _data.json dilewati. Semua yang dibuat
 * dicatat ke _data.json dan _data-ditambahkan.jsonl (untuk LAPORAN.md).
 */
import { catatData, mulai, selesai } from './_bersama';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from '@playwright/test';
import {
  aksiLamaran,
  aksiLowongan,
  aksiSesi,
  buatKandidat,
  buatLinkTes,
  buatLowonganUji,
  isiProfil,
  kerjakanTes,
  kirim,
  kirimPsikotesEmail,
  lolosCv,
  masuk,
  prisma,
  sesiDari,
  tabDari,
  tautanTerakhir,
  waDibuka,
  type Hrd,
  type KandidatUji,
} from '../bantu/uji';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { buatNaskah, simpanDrafNaskah, terbitkanNaskah } from '../../src/lib/screening-store';
import { rebuildCandidateLink } from '../../src/lib/candidate-token';

const BERKAS = 'uji/hasil/screenshot/_data.json';
type Rekam = { label: string; selesai?: boolean; ttLink?: string; lamaranId?: string; nama?: string; email?: string; sessionId?: string; link?: string; sLink?: string; uLink?: string; lowongan?: string; tab?: string; keadaan?: string; galat?: string };
const data: { lowongan: Record<string, { id: string; posisi: string }>; kandidat: Record<string, Rekam> } = existsSync(BERKAS)
  ? JSON.parse(readFileSync(BERKAS, 'utf8'))
  : { lowongan: {}, kandidat: {} };
const simpan = () => writeFileSync(BERKAS, JSON.stringify(data, null, 2));

const TES5 = ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT'];
let admin: Hrd;
let anon: Awaited<ReturnType<typeof request.newContext>>;

async function lowongan(kunci: string, o: Parameters<typeof buatLowonganUji>[1]) {
  if (data.lowongan[kunci]) return data.lowongan[kunci];
  const l = await buatLowonganUji(admin, { ...o, nama: `SS ${o.nama}` });
  data.lowongan[kunci] = l;
  simpan();
  catatData('lowongan', { kunci, ...l, opsi: o });
  console.log(`lowongan ${kunci}: ${l.posisi}`);
  return l;
}

/**
 * Label dianggap SELESAI hanya kalau langkahnya benar-benar tuntas (T119,
 * 16 November 2026): `selesai: true`, atau — untuk catatan lama sebelum bidang
 * itu ada — sudah punya tab dan tanpa galat. Dulu label dicatat SEBELUM
 * langkahnya jalan, jadi lari yang terpotong meninggalkan label "selesai" palsu.
 */
const selesaiDicatat = (r: Rekam | undefined) => Boolean(r && (r.selesai ?? (Boolean(r.tab) && !r.galat)));

/**
 * Satu kandidat: dibuat di Inbox lalu dijalankan `jalan` sampai keadaannya.
 *
 * Label yang dulu BERHENTI DI TENGAH (galat / terpotong) TIDAK dibuatkan lamaran
 * baru (T119): lamarannya dipakai ulang lewat `lanjut` — langkah yang meneruskan
 * dari keadaan lamaran itu. Tanpa `lanjut`, label dilewati dan ditandai, bukan
 * dibuat ganda seperti dulu (7 lamaran "Contoh SS tt-…" pada 14 November).
 */
async function kandidat(
  label: string,
  low: { id: string; posisi: string },
  jalan: (k: KandidatUji, r: Rekam) => Promise<void>,
  lanjut?: (k: KandidatUji, r: Rekam) => Promise<void>,
) {
  const lama = data.kandidat[label];
  if (selesaiDicatat(lama)) return lama;
  let k: KandidatUji;
  let r: Rekam;
  let langkah = jalan;
  if (lama?.lamaranId) {
    if (!lanjut) {
      lama.galat = `${lama.galat ?? 'berhenti di tengah'} — TIDAK dibuat ulang (lamaran ${lama.lamaranId} dipakai ulang hanya lewat langkah lanjut)`;
      simpan();
      console.log(`  – ${label}: berhenti di tengah, tanpa langkah lanjut — dilewati`);
      return lama;
    }
    k = { id: lama.lamaranId, nama: lama.nama ?? '', email: lama.email ?? '', positionId: low.id };
    r = lama;
    delete r.galat;
    langkah = lanjut;
    console.log(`  ↻ ${label}: memakai ulang lamaran ${k.id}`);
  } else {
    k = await buatKandidat(admin, low.id, `SS ${label}`);
    r = { label, lamaranId: k.id, nama: k.nama, email: k.email, lowongan: low.posisi };
  }
  r.selesai = false;
  data.kandidat[label] = r;
  simpan();
  try {
    await langkah(k, r);
    r.selesai = true;
  } catch (e) {
    r.galat = String(e instanceof Error ? e.message : e).slice(0, 400);
    console.log(`  ✗ ${label}: ${r.galat}`);
  }
  try {
    const t = await tabDari(k.id);
    r.tab = t.tab;
    r.keadaan = t.keadaan;
    if (!r.sessionId) r.sessionId = await sesiDari(k.id).catch(() => undefined);
  } catch {
    /* lamaran hilang? biarkan */
  }
  simpan();
  catatData('kandidat', { ...r });
  console.log(`kandidat ${label.padEnd(26)} → ${r.tab}/${r.keadaan}${r.galat ? ' (GALAT)' : ''}`);
  return r;
}

function jawabanUntuk(q: { id: string; bentuk: string; pilihan: string[] }): string | string[] | null {
  switch (q.bentuk) {
    case 'ANGKA': return '3';
    case 'YA_TIDAK': return 'YA';
    case 'PILIHAN_BANYAK': return q.pilihan.slice(0, 2);
    case 'PILIHAN_SATU': return q.pilihan[0] ?? '';
    case 'RUPIAH': return '6500000';
    case 'RENTANG_RUPIAH': return '6000000-8000000';
    case 'TANGGAL': return '2026-11-16';
    case 'BULAN_TAHUN': return '2024-03';
    case 'TAUTAN': return 'https://contoh.test/portofolio';
    case 'EMAIL': return 'kandidat@contoh.test';
    case 'TELEPON': return '081234567890';
    case 'TEKS_PANJANG': return 'Contoh jawaban uraian untuk dokumentasi tampilan. Saya memeriksa stok setiap pagi, mencocokkan dengan catatan sistem, lalu melaporkan selisihnya kepada atasan sebelum pukul sepuluh.';
    default: return 'Contoh jawaban singkat';
  }
}

/** Kandidat mengisi tautan /s (SETUJU) lewat API kandidat. */
async function jawabTautan(link: string, k: KandidatUji, low: { posisi: string }, tolak = false) {
  const token = link.split('/s/')[1].split(/[?#]/)[0];
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id },
    orderBy: { createdAt: 'desc' },
    select: { forms: { orderBy: { sequence: 'asc' }, select: { form: { select: { pertanyaan: { orderBy: { sequence: 'asc' }, select: { id: true, bentuk: true, pilihan: true } } } } } } },
  });
  const jawaban = sub.forms.flatMap((f) => f.form.pertanyaan).filter((q) => q.bentuk !== 'JUDUL_BAGIAN').map((q) => ({ questionId: q.id, nilai: jawabanUntuk(q) }));
  const isian = { nama: k.nama, email: k.email, jabatan: 'Staff', posisi: low.posisi, jawaban };
  await kirim(anon, `/api/screening/${token}`, tolak ? { aksi: 'TOLAK', alasan: 'Contoh: lokasi terlalu jauh.', isian } : { aksi: 'SETUJU', ...isian });
}

async function kirimPrescreeningAplikasi(k: KandidatUji) {
  const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL' });
  await kirim(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: k.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi });
  return tautanTerakhir(k.email, '/s/');
}

async function lanjutPrescreening(k: KandidatUji) {
  const sub = await prisma.screeningSubmission.findFirstOrThrow({ where: { applicationId: k.id, jenis: 'PRESCREENING' }, orderBy: { createdAt: 'desc' }, select: { id: true } });
  await kirim(admin.api, `/api/hrd/screening/jawaban/${sub.id}`, { hasil: 'LANJUT', catatan: 'Contoh catatan HRD untuk dokumentasi.' });
}

const kemarin = (hari: number) => new Date(Date.now() - hari * 86_400_000);
function jamWib(hariLagi: number, jam = '10:00') {
  const d = new Date(Date.now() + 7 * 3600_000 + hariLagi * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${jam}`;
}

async function main() {
  await mulai();
  anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  const apiAdmin = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(apiAdmin, 'uji.admin@contoh.test');
  const u = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  admin = { api: apiAdmin, page: null as never, id: u.id, email: 'uji.admin@contoh.test' };

  // ── SoW pustaka (staging kosong) ─────────────────────────────────────────
  if (!(await prisma.agreementDoc.findFirst({ where: { akarId: null } }))) {
    const n = await buatNaskah(admin.id, 'Contoh SS — SoW Staff Gudang');
    await simpanDrafNaskah(n.id, {
      judul: 'Contoh SS — SoW Staff Gudang',
      naskah: '::tengah:: **PERJANJIAN AWAL (CONTOH)**\n\nNaskah ini contoh untuk dokumentasi tampilan, bukan perjanjian sungguhan.\n\n::rata:: Kandidat bersedia bekerja _shift_ pagi dan malam bergantian, ditempatkan di gudang Bogor, dengan masa percobaan tiga bulan.',
      labelSetuju: 'Saya setuju dan bersedia lanjut',
      labelTolak: 'Saya tidak bersedia',
    });
    await terbitkanNaskah(n.id, true);
    catatData('SoW pustaka', { id: n.id, judul: 'Contoh SS — SoW Staff Gudang' });
    console.log('SoW pustaka dibuat & diterbitkan');
  }

  // ── Lowongan ─────────────────────────────────────────────────────────────
  const LA = await lowongan('aplikasi', { nama: 'Prescreening Aplikasi', mode: 'APLIKASI', prescreening: true, sow: true, tes: TES5 });
  const LW = await lowongan('wa', { nama: 'Prescreening WA', mode: 'WHATSAPP', prescreening: true, templateWa: true, tes: ['PAPI', 'DISC'] });
  const LWT = await lowongan('wa-tanpa-template', { nama: 'WA Tanpa Template', mode: 'WHATSAPP', prescreening: true, templateWa: false, tes: ['PAPI'] });
  const LP = await lowongan('psikotes', { nama: 'Psikotes Lima Tes', tes: TES5 });
  const LQ = await lowongan('psikotes-papi', { nama: 'Psikotes Satu Tes', tes: ['PAPI'] });
  const LU = await lowongan('tes-teknis', { nama: 'Dengan Tes Teknis', tes: ['PAPI'], ujian: true });
  const LI = await lowongan('interview', { nama: 'Interview', tes: ['PAPI'] });
  const LT = await lowongan('tanpa-tes', { nama: 'Tanpa Psikotes', tes: [] });
  const LC = await lowongan('ditutup', { nama: 'Lowongan Ditutup', tes: ['PAPI'] });

  // Formulir data diri ikut undangan interview (LI) + user peminta (penilai).
  if (!data.lowongan.interview.posisi.includes('#form')) {
    const form = await prisma.screeningForm.findFirstOrThrow({ where: { peran: 'FORM', akarId: null, arsipPada: null }, select: { id: true } });
    await aksiLowongan(admin.api, LI.id, { action: 'SCREENING', naskahId: null, formIds: [form.id], ujianIds: [], prescreeningIds: [], modePrescreening: 'WHATSAPP' });
    for (const [nama, peran] of [['Contoh SS Penilai Satu', 'Manajer Gudang'], ['Contoh SS Penilai Dua', 'Supervisor Produksi']]) {
      await aksiLowongan(admin.api, LI.id, { action: 'USER_TAMBAH', nama, email: `ss.${nama.split(' ').pop()!.toLowerCase()}.${Date.now().toString(36)}@contoh.test`, peran, ikutInterview: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true });
    }
    for (const [nama, peran] of [['Contoh SS User Hasil', 'Manajer Pemasaran']]) {
      for (const low of [LP, LU]) await aksiLowongan(admin.api, low.id, { action: 'USER_TAMBAH', nama, email: `ss.userhasil.${Date.now().toString(36)}@contoh.test`, peran, ikutInterview: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true });
    }
    data.lowongan.interview.posisi += ' #form';
    simpan();
    catatData('formulir data diri + user peminta', { lowongan: [LI.posisi, LP.posisi, LU.posisi] });
  }
  const posLI = { ...LI, posisi: LI.posisi.replace(' #form', '') };

  // ── Inbox ────────────────────────────────────────────────────────────────
  await kandidat('inbox-baru', LA, async () => {});
  await kandidat('inbox-belum-dipetakan', LA, async (k) => {
    await prisma.application.update({ where: { id: k.id }, data: { positionId: null, positionApplied: 'Admin Gudang Malam' } });
  });

  // ── Lolos CV ─────────────────────────────────────────────────────────────
  await kandidat('lcv-aplikasi-belum', LA, async (k) => lolosCv(admin, k));
  await kandidat('lcv-aplikasi-menunggu', LA, async (k, r) => {
    await lolosCv(admin, k);
    r.sLink = await kirimPrescreeningAplikasi(k);
  });
  await kandidat('lcv-aplikasi-siap', LA, async (k, r) => {
    await lolosCv(admin, k);
    r.sLink = await kirimPrescreeningAplikasi(k);
    await jawabTautan(r.sLink, k, LA);
  });
  await kandidat('lcv-aplikasi-kedaluwarsa', LA, async (k, r) => {
    await lolosCv(admin, k);
    r.sLink = await kirimPrescreeningAplikasi(k);
    await prisma.screeningSubmission.updateMany({ where: { applicationId: k.id }, data: { expiresAt: kemarin(1) } });
  });
  await kandidat('lcv-aplikasi-tidak-bersedia', LA, async (k, r) => {
    await lolosCv(admin, k);
    r.sLink = await kirimPrescreeningAplikasi(k);
    await jawabTautan(r.sLink, k, LA, true);
  });
  await kandidat('lcv-wa-belum', LW, async (k) => lolosCv(admin, k));
  await kandidat('lcv-wa-menunggu', LW, async (k) => {
    await lolosCv(admin, k);
    await waDibuka(admin, k);
  });
  await kandidat('lcv-wa-tanpa-template', LWT, async (k) => lolosCv(admin, k));

  // ── Psikotes ─────────────────────────────────────────────────────────────
  await kandidat('psi-belum-dikirim', LP, async (k) => lolosCv(admin, k));
  await kandidat('psi-menunggu', LP, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
  });
  await kandidat('psi-profil-diisi', LP, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await isiProfil(anon, r.link, k.nama, k.email);
  });
  await kandidat('psi-mengerjakan', LP, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email, berhentiSetelahMulai: true });
  });
  await kandidat('psi-siap-ditinjau-lengkap', LA, async (k, r) => {
    await lolosCv(admin, k);
    r.sLink = await kirimPrescreeningAplikasi(k);
    await jawabTautan(r.sLink, k, LA);
    await lanjutPrescreening(k);
    r.link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email });
  });
  await kandidat('psi-kedaluwarsa-belum-mulai', LP, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await prisma.testSession.update({ where: { id: await sesiDari(k.id) }, data: { expiresAt: kemarin(2) } });
  });
  await kandidat('psi-kedaluwarsa-sesudah-mulai', LQ, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email, berhentiSetelahMulai: true });
    await prisma.testSession.update({ where: { id: await sesiDari(k.id) }, data: { expiresAt: kemarin(1) } });
  });
  await kandidat('psi-link-baru', LQ, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await aksiSesi(admin.api, await sesiDari(k.id), { action: 'RELINK', alasan: 'Isi data layar: link lama dianggap bocor.' });
  });
  await kandidat('psi-wa-link', LQ, async (k, r) => {
    await lolosCv(admin, k);
    r.link = (await buatLinkTes(admin, k)).link;
  });
  await kandidat('psi-tes-tidak-cocok', LQ, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
  });
  await kandidat('psi-selesai-papi', LQ, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email });
  });
  await kandidat('psi-lowongan-ditutup', LC, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
  });

  // ── Tes teknis ───────────────────────────────────────────────────────────
  const selesaiPapi = async (k: KandidatUji, r: Rekam) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email });
    r.sessionId = await sesiDari(k.id);
  };
  // Alur gabung (9i): tes teknis ada di link /t/ YANG SAMA dan terbuka sesudah
  // psikotes selesai; "lanjut interview" ditolak sebelum dijawab
  // (src/lib/sessions.ts, PESAN_TES_TEKNIS_BELUM). Dulu skrip memutuskan dulu lalu
  // menerbitkan tautan UJIAN /s/ terpisah — 409 sejak 9i (T119, 16 November 2026).
  // Nama label tetap supaya manifest katalog tidak berubah; artinya kini:
  //   tt-belum-dikirim  psikotes selesai, tes teknis belum dibuka kandidat
  //   tt-dikirim        tes teknis sedang diisi (simpan sementara), belum dikirim
  //   tt-dijawab        tes teknis dikirim → menunggu tinjauan HRD
  const pastikanSesi = async (k: KandidatUji, r: Rekam) => {
    r.sessionId ??= await sesiDari(k.id);
    if (!r.link) {
      const s = await prisma.testSession.findUniqueOrThrow({ where: { id: r.sessionId }, select: { tokenId: true } });
      r.link = rebuildCandidateLink(s.tokenId);
    }
    r.ttLink = `${r.link.replace(/\/$/, '')}/tes-teknis`;
    const belum = await prisma.testAttempt.count({ where: { testSessionId: r.sessionId, status: { in: ['NOT_STARTED', 'IN_PROGRESS'] } } });
    if (belum > 0) throw new Error(`psikotes belum selesai (${belum} tes) — tidak dilanjutkan otomatis`);
  };
  const tesTeknis = async (k: KandidatUji, r: Rekam, aksi: 'SIMPAN_SEMENTARA' | 'SETUJU') => {
    const sub = await prisma.screeningSubmission.findFirstOrThrow({
      where: { testSessionId: r.sessionId, jenis: 'UJIAN' },
      orderBy: { createdAt: 'desc' },
      select: { status: true, forms: { orderBy: { sequence: 'asc' }, select: { form: { select: { pertanyaan: { orderBy: { sequence: 'asc' }, select: { id: true, bentuk: true, pilihan: true } } } } } } },
    });
    if (sub.status !== 'MENUNGGU') return; // sudah dikirim — tidak ada yang perlu dilakukan
    const jawaban = sub.forms.flatMap((f) => f.form.pertanyaan).filter((q) => q.bentuk !== 'JUDUL_BAGIAN').map((q) => ({ questionId: q.id, nilai: jawabanUntuk(q) }));
    const isian = { nama: k.nama, email: k.email, jabatan: 'Staff', posisi: LU.posisi, jawaban };
    const token = r.link!.split('/t/')[1].split(/[/?#]/)[0];
    await kirim(anon, `/api/candidate/${token}/tes-teknis`, aksi === 'SETUJU' ? { aksi, ...isian } : { aksi, langkah: 0, isian });
  };
  await kandidat('tt-belum-dikirim', LU, async (k, r) => {
    await selesaiPapi(k, r);
    await pastikanSesi(k, r);
  }, pastikanSesi);
  await kandidat('tt-dikirim', LU, async (k, r) => {
    await selesaiPapi(k, r);
    await pastikanSesi(k, r);
    await tesTeknis(k, r, 'SIMPAN_SEMENTARA');
  }, async (k, r) => {
    await pastikanSesi(k, r);
    await tesTeknis(k, r, 'SIMPAN_SEMENTARA');
  });
  await kandidat('tt-dijawab', LU, async (k, r) => {
    await selesaiPapi(k, r);
    await pastikanSesi(k, r);
    await tesTeknis(k, r, 'SETUJU');
  }, async (k, r) => {
    await pastikanSesi(k, r);
    await tesTeknis(k, r, 'SETUJU');
  });

  // ── Interview & sesudahnya ──────────────────────────────────────────────
  const userLI = await prisma.positionUser.findMany({ where: { positionId: LI.id, isActive: true }, select: { email: true } });
  const keInterview = async (k: KandidatUji, r: Rekam) => {
    await selesaiPapi(k, r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Contoh: lanjut interview.' });
  };
  const jadwal = async (r: Rekam, hari: number, kabar: 'EMAIL' | 'SIMPAN' = 'EMAIL') =>
    aksiSesi(admin.api, r.sessionId!, {
      action: 'SCHEDULE_INTERVIEW',
      mulai: jamWib(hari),
      menit: 60,
      lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2 (contoh)',
      pewawancara: 'Contoh SS Penilai Satu',
      catatan: 'Contoh catatan jadwal untuk dokumentasi.',
      tamu: userLI.map((x) => x.email),
      kabar,
    });
  await kandidat('int-tanpa-sesi', LT, async (k) => lolosCv(admin, k));
  await kandidat('int-belum-dijadwalkan', posLI, keInterview);
  await kandidat('int-terjadwal', posLI, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 3);
    r.sLink = tautanTerakhir(k.email, '/s/');
  });
  await kandidat('int-terjadwal-dinilai', posLI, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 4);
    const tautan = await prisma.resultLink.findMany({ where: { testSessionId: r.sessionId }, select: { positionUser: { select: { email: true } } } });
    const p1 = tautan[0]?.positionUser.email;
    if (p1) {
      r.uLink = tautanTerakhir(p1, '/u/');
      const tok = r.uLink.split('/u/')[1];
      await kirim(anon, `/api/u/${tok}/penilaian`, { rekomendasi: 'PASSED', catatan: 'Contoh penilaian: komunikasi jelas, paham FIFO/FEFO.' });
    }
  });
  await kandidat('int-dinilai-terkunci', posLI, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 2);
    const t = await prisma.resultLink.findFirst({ where: { testSessionId: r.sessionId }, select: { positionUser: { select: { email: true } } } });
    if (t) {
      r.uLink = tautanTerakhir(t.positionUser.email, '/u/');
      await kirim(anon, `/api/u/${r.uLink.split('/u/')[1]}/penilaian`, { rekomendasi: 'NEXT_ROUND', catatan: 'Contoh: perlu interview lanjutan dengan manajer.' });
    }
    await prisma.testSession.update({ where: { id: r.sessionId! }, data: { interviewAt: kemarin(1) } });
    await aksiSesi(admin.api, r.sessionId!, { action: 'PINDAH_OFFERING' }); // 9j: menggantikan INTERVIEW_OUTCOME PASSED
  });
  const sudahInterview = async (k: KandidatUji, r: Rekam) => {
    await keInterview(k, r);
    await jadwal(r, 2, 'SIMPAN');
    await prisma.testSession.update({ where: { id: r.sessionId! }, data: { interviewAt: kemarin(1) } });
  };
  await kandidat('hi-belum-dicatat', posLI, sudahInterview);
  await kandidat('hi-lolos', posLI, async (k, r) => {
    await sudahInterview(k, r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'PINDAH_OFFERING' }); // 9j: menggantikan INTERVIEW_OUTCOME PASSED
  });
  await kandidat('of-menunggu', posLI, async (k, r) => {
    await sudahInterview(k, r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'PINDAH_OFFERING' }); // 9j: menggantikan INTERVIEW_OUTCOME PASSED
    await aksiSesi(admin.api, r.sessionId!, { action: 'OFFER', status: 'SENT', posisi: 'Staff Gudang', gaji: 5_500_000, catatan: 'Contoh penawaran.' });
  });
  await kandidat('of-diterima', posLI, async (k, r) => {
    await sudahInterview(k, r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'PINDAH_OFFERING' }); // 9j: menggantikan INTERVIEW_OUTCOME PASSED
    await aksiSesi(admin.api, r.sessionId!, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff Gudang', gaji: 5_500_000 });
  });
  await kandidat('bergabung', posLI, async (k, r) => {
    await sudahInterview(k, r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'PINDAH_OFFERING' }); // 9j: menggantikan INTERVIEW_OUTCOME PASSED
    await aksiSesi(admin.api, r.sessionId!, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff Gudang', gaji: 5_500_000 });
    await aksiSesi(admin.api, r.sessionId!, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: new Date().toISOString().slice(0, 10) });
  }, async (k, r) => {
    // Lanjut dari lamaran yang terpotong di tengah PAPI (14 November): PAPI
    // diselesaikan lewat link yang sama, baru jalan biasa. Keadaan lain → galat.
    r.sessionId ??= await sesiDari(k.id);
    const s = await prisma.testSession.findUniqueOrThrow({ where: { id: r.sessionId }, select: { tokenId: true, hiringDecision: true } });
    if (s.hiringDecision) throw new Error(`sesi sudah berkeputusan ${s.hiringDecision} — tidak dilanjutkan otomatis`);
    r.link ??= rebuildCandidateLink(s.tokenId);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email, isiProfil: false });
    await aksiSesi(admin.api, r.sessionId, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Contoh: lanjut interview.' });
    await jadwal(r, 2, 'SIMPAN');
    await prisma.testSession.update({ where: { id: r.sessionId }, data: { interviewAt: kemarin(1) } });
    await aksiSesi(admin.api, r.sessionId, { action: 'PINDAH_OFFERING' });
    await aksiSesi(admin.api, r.sessionId, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff Gudang', gaji: 5_500_000 });
    await aksiSesi(admin.api, r.sessionId, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: new Date().toISOString().slice(0, 10) });
  });

  // ── Cadangan, mundur, tidak lolos ───────────────────────────────────────
  await kandidat('cad-dari-inbox', LA, async (k) => void await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'Contoh: kuota bulan ini penuh.' }));
  await kandidat('cad-dari-hasil-tes', LQ, async (k, r) => {
    await selesaiPapi(k, r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'DECIDE', decision: 'RESERVE', note: 'Contoh: cadangan.' });
  });
  await kandidat('mundur-dari-lolos-cv', LP, async (k) => {
    await lolosCv(admin, k);
    await aksiLamaran(admin.api, k.id, { action: 'MUNDUR', alasanKode: 'TAWARAN_LAIN', alasan: 'Contoh: sudah diterima di tempat lain.' });
  });
  await kandidat('tl-inbox', LA, async (k) => void await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', positionId: LA.id, alasanKode: 'BERKAS_TIDAK_LENGKAP', kabar: 'TIDAK' }));
  await kandidat('tl-pernah-mendaftar', LA, async (k) => void await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', positionId: LA.id, alasanKode: 'PERNAH_MENDAFTAR', kabar: 'EMAIL' }));
  await kandidat('tl-hasil-tes', LQ, async (k, r) => {
    await selesaiPapi(k, r);
    await aksiLamaran(admin.api, k.id, { action: 'TOLAK_HASIL_TES', alasanKode: 'TEKNIS_BELUM_SESUAI', note: 'Contoh catatan tambahan.', kabar: 'EMAIL' });
  });
  await kandidat('tl-sesi-dibatalkan', LQ, async (k, r) => {
    await lolosCv(admin, k);
    r.link = await kirimPsikotesEmail(admin, k);
    await aksiSesi(admin.api, await sesiDari(k.id), { action: 'CANCEL', note: 'Contoh: sesi dibatalkan.' });
  });

  // ── Sesudah semua: ubah paket LQ (tes tidak cocok) & tutup LC ───────────
  if (!data.lowongan['psikotes-papi'].posisi.includes('#ubah')) {
    await aksiLowongan(admin.api, LQ.id, { action: 'PAKET', testCodes: ['PAPI', 'DISC'], darurat: { alasan: 'contoh: paket diubah sesudah link terbit' } });
    await aksiLowongan(admin.api, LC.id, { action: 'AKTIF', aktif: false });
    data.lowongan['psikotes-papi'].posisi += ' #ubah';
    simpan();
    catatData('paket LQ diubah PAPI→PAPI+DISC, lowongan LC ditutup', { LQ: LQ.id, LC: LC.id });
  }

  // ── /u: hasil psikotes dikirim ke user (LP lengkap & LU dijawab) ────────
  for (const label of ['psi-siap-ditinjau-lengkap', 'tt-dijawab']) {
    const r = data.kandidat[label];
    if (!r?.sessionId || r.uLink) continue;
    const s = await prisma.testSession.findUniqueOrThrow({ where: { id: r.sessionId }, select: { positionId: true } });
    let user = await prisma.positionUser.findFirst({ where: { positionId: s.positionId!, isActive: true, nama: 'Contoh SS User Hasil' }, select: { id: true, email: true } });
    if (!user) {
      await aksiLowongan(admin.api, s.positionId!, { action: 'USER_TAMBAH', nama: 'Contoh SS User Hasil', email: `ss.userhasil.${Date.now().toString(36)}@contoh.test`, peran: 'Manajer Gudang', ikutInterview: true, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true });
      catatData('user peminta ditambahkan', { label });
      user = await prisma.positionUser.findFirst({ where: { positionId: s.positionId!, isActive: true, nama: 'Contoh SS User Hasil' }, select: { id: true, email: true } });
    }
    if (!user) continue;
    try {
      await kirim(admin.api, `/api/hrd/sessions/${r.sessionId}/kirim-hasil`, { userIds: [user.id], hari: 14 });
      r.uLink = tautanTerakhir(user.email, '/u/');
      simpan();
      catatData('hasil dikirim ke user', { label, user: user.email });
    } catch (e) {
      console.log(`  ✗ kirim hasil ${label}: ${String(e).slice(0, 200)}`);
    }
  }

  console.log('\nRINGKAS:');
  for (const r of Object.values(data.kandidat)) console.log(`  ${r.label.padEnd(30)} ${String(r.tab).padEnd(18)} ${String(r.keadaan).padEnd(24)} ${r.galat ? 'GALAT ' + r.galat.slice(0, 120) : ''}`);
  await anon.dispose();
  await apiAdmin.dispose();
  await selesai();
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  simpan();
  await selesai();
  process.exit(1);
});
