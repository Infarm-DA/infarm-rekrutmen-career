import type { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { catatPengaturan } from '../catatan-pengaturan';
import { hasilAttempt } from '../hasil-rujukan-baca';
import { tafsirUntukHasil, kunciTafsir } from '../tafsir-simpan';
import {
  awalBulanDepan,
  bulanWib,
  FITUR_RINGKASAN,
  identitasBocor,
  KETERANGAN_PROMPT_SEMENTARA,
  NAMA_BERKAS_ATURAN_BAWAAN,
  statusBiaya,
  susunMasukanAi,
  teksMasukanAi,
  type MasukanAi,
  type StatusRingkasan,
  type TingkatBiaya,
} from './ai-aturan';
import { ATURAN_BAWAAN, PROMPT_SEMENTARA } from './bawaan';
import { bisaEnkripsi, dekripsiKunci } from './kunci-ai';
import { tesUntukAi } from './masukan-tes';
import { GalatPenyedia } from './galat-penyedia';
import { cariPenyedia, halanganNyala, penyediaTersedia, tarifModel } from './penyedia';
import { bacaModelLain, hitungUsd, senDariUsd, type ModelLain } from './tarif';

/**
 * Ringkasan psikotes AI — penyimpanan (putaran 5). HANYA SERVER.
 *
 * Setiap perubahan pengaturan tercatat di `catatan_pengaturan` (jenis `AI`) di
 * transaksi yang sama, pola tab Pengaturan lain. Kunci API TIDAK pernah ditulis
 * ke catatan — hanya empat huruf terakhirnya.
 */

const env = () => process.env as Record<string, string | undefined>;

export class AiError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

// ── Prompt ─────────────────────────────────────────────────────────────────

/**
 * Versi 1 = prompt SEMENTARA tulisan aplikasi (menunggu teks HRD/psikolog).
 * Dibuat sekali, idempoten (`skipDuplicates` atas fitur+versi).
 */
export async function pastikanPromptAwal(): Promise<void> {
  const ada = await prisma.promptAiVersi.count({ where: { fitur: FITUR_RINGKASAN } });
  if (ada > 0) return;
  await prisma.promptAiVersi.createMany({
    data: [{ fitur: FITUR_RINGKASAN, versi: 1, isi: PROMPT_SEMENTARA, keterangan: KETERANGAN_PROMPT_SEMENTARA, aktif: true, aktifSejak: new Date() }],
    skipDuplicates: true,
  });
}

export async function promptAktif() {
  return prisma.promptAiVersi.findFirst({ where: { fitur: FITUR_RINGKASAN, aktif: true }, orderBy: { versi: 'desc' } });
}

export async function daftarPrompt() {
  return prisma.promptAiVersi.findMany({ where: { fitur: FITUR_RINGKASAN }, orderBy: { versi: 'desc' } });
}

/** Setiap simpan = versi BARU dan langsung aktif; versi lama tetap tersimpan. */
export async function simpanPrompt(isi: string, keterangan: string | null, olehId: string): Promise<number> {
  return prisma.$transaction(async (tx) => {
    // Kunci baris pengaturan supaya dua admin yang menyimpan bersamaan tidak mendapat nomor sama.
    await tx.$executeRaw`SELECT 1 FROM prompt_ai_versi WHERE fitur = ${FITUR_RINGKASAN} FOR UPDATE`;
    const akhir = await tx.promptAiVersi.findFirst({ where: { fitur: FITUR_RINGKASAN }, orderBy: { versi: 'desc' }, select: { versi: true } });
    const versi = (akhir?.versi ?? 0) + 1;
    const lama = await tx.promptAiVersi.findFirst({ where: { fitur: FITUR_RINGKASAN, aktif: true }, select: { versi: true } });
    await tx.promptAiVersi.updateMany({ where: { fitur: FITUR_RINGKASAN, aktif: true }, data: { aktif: false } });
    await tx.promptAiVersi.create({
      data: { fitur: FITUR_RINGKASAN, versi, isi, keterangan: keterangan?.trim() || null, aktif: true, aktifSejak: new Date(), dibuatOlehId: olehId },
    });
    await catatPengaturan(tx, {
      jenis: 'AI',
      sasaran: `ai:${FITUR_RINGKASAN}:prompt`,
      sebelum: lama ? { versi: lama.versi } : null,
      sesudah: { versi },
      olehId,
    });
    return versi;
  });
}

// ── Pengaturan ─────────────────────────────────────────────────────────────

export async function barisPengaturan() {
  return prisma.pengaturanAi.findUnique({ where: { fitur: FITUR_RINGKASAN } });
}

/**
 * Baris PER PENYEDIA di tabel yang sama (7 Desember 2026, tanpa migrasi): `fitur` =
 * "PENYEDIA:<kode>". Isinya kunci API terenkripsi penyedia itu (`kunci_terenkripsi`,
 * `kunci_akhir`) dan model "Lainnya" + tarifnya (`aturan_isi`, JSON). Karena terpisah,
 * mengganti penyedia tidak menghapus kunci penyedia lain. Kolom kunci di baris fitur
 * utama TIDAK dibaca lagi.
 */
const barisUntuk = (kode: string) => `PENYEDIA:${kode}`;

type DataPenyedia = { kunciTerenkripsi: string | null; kunciAkhir: string | null; lain: ModelLain | null };

async function dataPenyedia(): Promise<Map<string, DataPenyedia>> {
  const baris = await prisma.pengaturanAi.findMany({
    where: { fitur: { startsWith: barisUntuk('') } },
    select: { fitur: true, kunciTerenkripsi: true, kunciAkhir: true, aturanIsi: true },
  });
  return new Map(
    baris.map((b) => [b.fitur.slice(barisUntuk('').length), { kunciTerenkripsi: b.kunciTerenkripsi, kunciAkhir: b.kunciAkhir, lain: bacaModelLain(b.aturanIsi) }]),
  );
}

export async function pemakaianBulan(bulan = bulanWib(new Date())): Promise<number> {
  const r = await prisma.pemakaianAi.aggregate({ where: { fitur: FITUR_RINGKASAN, bulan }, _sum: { biayaSen: true } });
  return r._sum.biayaSen ?? 0;
}

export type KeadaanAi = {
  nyala: boolean;
  penyedia: string | null;
  model: string | null;
  kunciAkhir: string | null;
  bisaEnkripsi: boolean;
  aturanNama: string;
  aturanBawaan: boolean;
  batasSen: number | null;
  terpakaiSen: number;
  tingkat: TingkatBiaya;
  persen: number;
  bulanDepan: string;
  /** Kenapa saklar tidak bisa dinyalakan — null = bisa. */
  halangan: string | null;
  /** Fitur benar-benar bisa dipakai menyusun sekarang (nyala, penyedia sah, biaya belum habis). */
  bolehSusun: boolean;
  sebabTidakSusun: string | null;
  penyediaPilihan: { kode: string; nama: string; model: string[]; tanpaKunci: boolean; kunciAkhir: string | null; lain: ModelLain | null }[];
  diubahPada: string | null;
  diubahOlehId: string | null;
};

/** Gagal membaca (migrasi belum jalan) = fitur MATI — Tinjau hasil & /u tetap seperti dulu. */
export async function keadaanAi(): Promise<KeadaanAi> {
  const sekarang = new Date();
  const [p, terpakai, per] = await Promise.all([
    barisPengaturan().catch(() => null),
    pemakaianBulan().catch(() => 0),
    dataPenyedia().catch(() => new Map<string, DataPenyedia>()),
  ]);
  const ini = per.get(p?.penyedia ?? '');
  const batas = p?.batasBiayaSen ?? null;
  const b = statusBiaya(terpakai, batas);
  const halangan = halanganNyala({ penyedia: p?.penyedia ?? null, model: p?.model ?? null, adaKunci: !!ini?.kunciTerenkripsi, lain: ini?.lain }, env());
  const nyala = !!p?.nyala;
  const sebabTidakSusun = !nyala
    ? 'Fitur AI sedang OFF.'
    : halangan
      ? halangan
      : b.tingkat === 'HABIS'
        ? `Batas biaya AI bulan ini sudah habis — tombol ini berhenti sampai ${awalBulanDepan(sekarang)}.`
        : null;
  return {
    nyala,
    penyedia: p?.penyedia ?? null,
    model: p?.model ?? null,
    kunciAkhir: ini?.kunciAkhir ?? null,
    bisaEnkripsi: bisaEnkripsi(env()),
    aturanNama: p?.aturanNama ?? NAMA_BERKAS_ATURAN_BAWAAN,
    aturanBawaan: !p?.aturanIsi,
    batasSen: batas,
    terpakaiSen: terpakai,
    tingkat: b.tingkat,
    persen: b.persen,
    bulanDepan: awalBulanDepan(sekarang),
    halangan,
    bolehSusun: sebabTidakSusun === null,
    sebabTidakSusun,
    penyediaPilihan: penyediaTersedia(env()).map((x) => ({ kode: x.kode, nama: x.nama, model: [...x.model], tanpaKunci: x.tanpaKunci, kunciAkhir: per.get(x.kode)?.kunciAkhir ?? null, lain: per.get(x.kode)?.lain ?? null })),
    diubahPada: p?.diubahPada.toISOString() ?? null,
    diubahOlehId: p?.diubahOlehId ?? null,
  };
}

/** Fitur menyala? Murah, dipakai /hasil & layout — gagal = mati. */
export async function aiNyala(): Promise<boolean> {
  const p = await prisma.pengaturanAi.findUnique({ where: { fitur: FITUR_RINGKASAN }, select: { nyala: true } }).catch(() => null);
  return !!p?.nyala;
}

export type UbahPengaturanAi =
  | { bagian: 'SAKLAR'; nyala: boolean }
  /** `lain` diisi = model diketik sendiri beserta tarifnya. */
  | { bagian: 'PENYEDIA'; penyedia: string; model: string; lain?: ModelLain | null }
  | { bagian: 'KUNCI'; penyedia: string; terenkripsi: string; akhir: string }
  | { bagian: 'ATURAN'; nama: string; isi: string | null }
  | { bagian: 'BATAS'; batasSen: number | null };

export async function ubahPengaturanAi(u: UbahPengaturanAi, olehId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const lama = await tx.pengaturanAi.findUnique({ where: { fitur: FITUR_RINGKASAN } });
    let data: Prisma.PengaturanAiUncheckedCreateInput = { fitur: FITUR_RINGKASAN };
    let sebelum: Prisma.InputJsonValue | null = null;
    let sesudah: Prisma.InputJsonValue | null = null;
    switch (u.bagian) {
      case 'SAKLAR': {
        if (u.nyala) {
          const ini = lama?.penyedia ? await tx.pengaturanAi.findUnique({ where: { fitur: barisUntuk(lama.penyedia) } }) : null;
          const h = halanganNyala({ penyedia: lama?.penyedia ?? null, model: lama?.model ?? null, adaKunci: !!ini?.kunciTerenkripsi, lain: bacaModelLain(ini?.aturanIsi) }, env());
          if (h) throw new AiError(h, 409);
        }
        data = { ...data, nyala: u.nyala };
        sebelum = { nyala: !!lama?.nyala };
        sesudah = { nyala: u.nyala };
        break;
      }
      case 'PENYEDIA': {
        const p = cariPenyedia(u.penyedia, env());
        const ini = await tx.pengaturanAi.findUnique({ where: { fitur: barisUntuk(u.penyedia) } });
        const lain = u.lain ?? bacaModelLain(ini?.aturanIsi);
        if (!p || !tarifModel(p, u.model, lain)) throw new AiError('Penyedia atau model tidak dikenal di lingkungan ini.');
        if (u.lain) {
          const isi = { penyedia: u.penyedia, model: u.lain.model, aturanIsi: JSON.stringify(u.lain), diubahOlehId: olehId, diubahPada: new Date() };
          await tx.pengaturanAi.upsert({ where: { fitur: barisUntuk(u.penyedia) }, create: { fitur: barisUntuk(u.penyedia), ...isi }, update: isi });
        }
        // Kunci penyedia lain TIDAK disentuh. Saklar dimatikan kalau penyedia baru belum punya kunci.
        data = { ...data, penyedia: u.penyedia, model: u.model, ...(!p.tanpaKunci && !ini?.kunciTerenkripsi ? { nyala: false } : {}) };
        sebelum = { penyedia: lama?.penyedia ?? null, model: lama?.model ?? null };
        sesudah = { penyedia: u.penyedia, model: u.model, ...(u.lain ? { tarifMasukan: u.lain.masukan, tarifKeluaran: u.lain.keluaran } : {}) };
        break;
      }
      case 'KUNCI': {
        const p = cariPenyedia(u.penyedia, env());
        if (!p || p.tanpaKunci) throw new AiError('Penyedia ini tidak memakai kunci API.');
        const ini = await tx.pengaturanAi.findUnique({ where: { fitur: barisUntuk(u.penyedia) }, select: { kunciAkhir: true } });
        const isi = { penyedia: u.penyedia, kunciTerenkripsi: u.terenkripsi, kunciAkhir: u.akhir, diubahOlehId: olehId, diubahPada: new Date() };
        await tx.pengaturanAi.upsert({ where: { fitur: barisUntuk(u.penyedia) }, create: { fitur: barisUntuk(u.penyedia), ...isi }, update: isi });
        sebelum = { penyedia: u.penyedia, kunciAkhir: ini?.kunciAkhir ?? null };
        sesudah = { penyedia: u.penyedia, kunciAkhir: u.akhir };
        break;
      }
      case 'ATURAN':
        data = { ...data, aturanNama: u.isi ? u.nama : null, aturanIsi: u.isi };
        sebelum = { nama: lama?.aturanNama ?? NAMA_BERKAS_ATURAN_BAWAAN, panjang: (lama?.aturanIsi ?? ATURAN_BAWAAN).length };
        sesudah = { nama: u.isi ? u.nama : NAMA_BERKAS_ATURAN_BAWAAN, panjang: (u.isi ?? ATURAN_BAWAAN).length };
        break;
      case 'BATAS':
        data = { ...data, batasBiayaSen: u.batasSen };
        sebelum = { batasSen: lama?.batasBiayaSen ?? null };
        sesudah = { batasSen: u.batasSen };
        break;
    }
    const { fitur: _f, ...ubah } = data;
    void _f;
    await tx.pengaturanAi.upsert({
      where: { fitur: FITUR_RINGKASAN },
      create: { ...data, diubahOlehId: olehId, diubahPada: new Date() },
      update: { ...ubah, diubahOlehId: olehId, diubahPada: new Date() },
    });
    await catatPengaturan(tx, { jenis: 'AI', sasaran: `ai:${FITUR_RINGKASAN}:${u.bagian.toLowerCase()}`, sebelum, sesudah, olehId });
  });
}

/** Riwayat perubahan tab AI (terbaru dulu). */
export async function riwayatAi(take = 20) {
  const baris = await prisma.catatanPengaturan.findMany({
    where: { jenis: 'AI' },
    orderBy: { createdAt: 'desc' },
    take,
    select: { id: true, sasaran: true, sebelum: true, sesudah: true, olehId: true, createdAt: true },
  });
  const ids = [...new Set(baris.map((b) => b.olehId).filter((x): x is string => !!x))];
  const nama = new Map((await prisma.hrdUser.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  return baris.map((b) => ({ ...b, oleh: b.olehId ? (nama.get(b.olehId) ?? 'admin') : 'sistem' }));
}

// ── Memanggil penyedia ─────────────────────────────────────────────────────

/**
 * Memanggil penyedia dengan masukan yang SUDAH tersusun. Satu jalan untuk
 * Susun ringkasan dan Uji dengan contoh — keduanya memeriksa batas biaya.
 */
async function panggil(masukan: MasukanAi, jenis: 'SUSUN' | 'UJI', olehId: string, identitas: readonly (string | null | undefined)[]) {
  const k = await keadaanAi();
  if (jenis === 'SUSUN' && !k.bolehSusun) throw new AiError(k.sebabTidakSusun ?? 'Fitur AI tidak bisa dipakai.', 409);
  if (jenis === 'UJI') {
    if (k.halangan) throw new AiError(k.halangan, 409);
    if (k.tingkat === 'HABIS') throw new AiError(k.sebabTidakSusun ?? 'Batas biaya AI bulan ini sudah habis.', 409);
  }
  const p = cariPenyedia(k.penyedia, env());
  const ini = k.penyedia ? (await dataPenyedia()).get(k.penyedia) : undefined;
  const tarif = p ? tarifModel(p, k.model, ini?.lain ?? null) : null;
  if (!p || !k.model || !tarif) throw new AiError('Penyedia AI belum dipilih.', 409);
  let kunci: string | null = null;
  if (!p.tanpaKunci) {
    kunci = ini?.kunciTerenkripsi ? dekripsiKunci(ini.kunciTerenkripsi, env()) : null;
    if (!kunci) throw new AiError('Kunci API tidak bisa dibuka di lingkungan ini — ganti kunci di Pengaturan → AI.', 409);
  }
  const teksMasukan = teksMasukanAi(masukan);
  const bocor = identitasBocor(teksMasukan, identitas);
  if (bocor.length > 0) throw new AiError('Masukan memuat data pribadi kandidat — tidak dikirim ke AI.', 409);
  const [prompt, baris] = await Promise.all([promptAktif(), barisPengaturan()]);
  if (!prompt) throw new AiError('Prompt belum ada — buka Pengaturan → AI dulu.', 409);
  try {
    const jawab = await p.susun({ masukan, teksMasukan, prompt: prompt.isi, aturan: baris?.aturanIsi ?? ATURAN_BAWAAN, model: k.model, kunci, env: env() });
    const biayaUsd = hitungUsd(jawab.token, tarif);
    return { hasil: { ...jawab, biayaUsd, biayaSen: senDariUsd(biayaUsd) }, prompt, penyedia: p.kode, teksMasukan };
  } catch (e) {
    if (!(e instanceof GalatPenyedia)) {
      // Galat asing TIDAK diteruskan ke log route: bisa memuat header permintaan (kunci API).
      console.error('[ai] adaptor', p.kode, 'gagal:', e instanceof Error ? e.name : 'tidak dikenal');
      throw new AiError('Penyedia tidak bisa dihubungi, coba lagi.', 502);
    }
    // Jawaban yang ditolak/terpotong tetap ditagih penyedia — ikut dihitung ke batas biaya.
    const sen = e.token ? senDariUsd(hitungUsd(e.token, tarif)) : 0;
    if (sen > 0) {
      await prisma.pemakaianAi.create({ data: { fitur: FITUR_RINGKASAN, bulan: bulanWib(new Date()), jenis, biayaSen: sen, penyedia: p.kode, model: k.model, olehId } });
    }
    throw new AiError(e.message, 502);
  }
}

/** Contoh hasil TETAP — tidak menyentuh data kandidat mana pun. */
export const MASUKAN_CONTOH: MasukanAi = susunMasukanAi([
  { kode: 'CFIT', nama: 'Tes CFIT', skor: [{ label: 'IQ', nilai: '104/90 (Average / Rata-Rata)' }, { label: 'Benar', nilai: '30 dari 50' }], tafsir: ['[contoh tafsir kategori IQ]'] },
  { kode: 'KRAEPELIN_KOTAK', nama: 'Tes Kraepelin', skor: [{ label: 'Kecepatan', nilai: '5 dari 7' }, { label: 'Ketelitian', nilai: '4 dari 7' }], tafsir: ['[contoh interpretasi Kraepelin]'] },
  { kode: 'DISC', nama: 'Tes DISC', skor: [{ label: 'Profil', nilai: '[kode profil]' }], tafsir: ['[contoh deskripsi kepribadian]'] },
]);

export async function ujiContoh(olehId: string) {
  const r = await panggil(MASUKAN_CONTOH, 'UJI', olehId, []);
  await prisma.pemakaianAi.create({
    data: { fitur: FITUR_RINGKASAN, bulan: bulanWib(new Date()), jenis: 'UJI', biayaSen: r.hasil.biayaSen, penyedia: r.penyedia, model: r.hasil.model, olehId },
  });
  return { teks: r.hasil.teks, masukan: r.teksMasukan, model: r.hasil.model, promptVersi: r.prompt.versi, biayaUsd: r.hasil.biayaUsd, token: r.hasil.token };
}

// ── Ringkasan per sesi ─────────────────────────────────────────────────────

/** Masukan dari hasil sesi — HANYA skor & tafsir; identitas dibaca terpisah untuk pemeriksa. */
export async function masukanSesi(sessionId: string): Promise<{ masukan: MasukanAi; identitas: (string | null)[] } | null> {
  const sesi = await prisma.testSession.findUnique({
    where: { id: sessionId },
    select: {
      simulasi: true,
      invitedEmail: true,
      candidate: { select: { fullName: true, email: true, phone: true } },
      position: { select: { name: true } },
      applications: { take: 1, select: { applicantName: true, applicantEmail: true, phone: true } },
      attempts: {
        orderBy: { sequence: 'asc' },
        select: {
          testDefinitionId: true,
          testDefinition: { select: { name: true, code: true, type: true, scoringMethod: true } },
          result: { select: { status: true, summary: true, tafsirVersiId: true } },
          hasilDari: { select: { result: { select: { status: true, summary: true, tafsirVersiId: true } } } },
        },
      },
    },
  });
  if (!sesi || sesi.simulasi) return null;
  const attempts = sesi.attempts.map((a) => ({ ...a, result: hasilAttempt(a) }));
  const siap = attempts.filter((a) => a.result && ['CALCULATED', 'CONFIRMED', 'FLAGGED'].includes(a.result.status));
  const tafsir = await tafsirUntukHasil(
    siap.map((a) => ({ tafsirVersiId: a.result!.tafsirVersiId ?? null, testDefinitionId: a.testDefinitionId, scoringMethod: a.testDefinition.scoringMethod })),
  );
  const masukan = susunMasukanAi(
    siap.map((a) =>
      tesUntukAi({
        kode: a.testDefinition.code,
        nama: a.testDefinition.name,
        jenis: a.testDefinition.type,
        summary: a.result!.summary,
        tafsir: tafsir.get(kunciTafsir({ tafsirVersiId: a.result!.tafsirVersiId ?? null, testDefinitionId: a.testDefinitionId })) ?? null,
      }),
    ),
  );
  const l = sesi.applications[0];
  return {
    masukan,
    identitas: [sesi.candidate?.fullName ?? null, sesi.candidate?.email ?? null, sesi.candidate?.phone ?? null, sesi.invitedEmail, sesi.position?.name ?? null, l?.applicantName ?? null, l?.applicantEmail ?? null, l?.phone ?? null],
  };
}

const PILIH_RINGKASAN = {
  id: true,
  isi: true,
  status: true,
  penyedia: true,
  model: true,
  disusunPada: true,
  disetujuiPada: true,
  updatedAt: true,
  disusunOlehId: true,
  disetujuiOlehId: true,
  diubahOlehId: true,
  promptVersi: { select: { versi: true } },
} satisfies Prisma.RingkasanAiSelect;

export async function ringkasanSesi(sessionId: string) {
  const [terbaru, disetujui] = await Promise.all([
    prisma.ringkasanAi.findFirst({ where: { testSessionId: sessionId }, orderBy: { createdAt: 'desc' }, select: PILIH_RINGKASAN }),
    prisma.ringkasanAi.findFirst({ where: { testSessionId: sessionId, status: 'DISETUJUI' }, orderBy: { createdAt: 'desc' }, select: PILIH_RINGKASAN }),
  ]);
  const ids = [terbaru?.disusunOlehId, terbaru?.disetujuiOlehId, terbaru?.diubahOlehId].filter((x): x is string => !!x);
  const nama = new Map((await prisma.hrdUser.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const bentuk = (r: typeof terbaru) =>
    r && {
      id: r.id,
      isi: r.isi,
      status: r.status as StatusRingkasan,
      model: r.model,
      promptVersi: r.promptVersi?.versi ?? null,
      disusunPada: r.disusunPada?.toISOString() ?? null,
      disetujuiPada: r.disetujuiPada?.toISOString() ?? null,
      disetujuiOleh: r.disetujuiOlehId ? (nama.get(r.disetujuiOlehId) ?? 'HRD') : null,
      diubahPada: r.updatedAt.toISOString(),
    };
  return { terbaru: bentuk(terbaru), disetujuiId: disetujui?.id ?? null };
}

/** Sesi ini sudah punya ringkasan (draf / disetujui)? Gagal membaca = tidak. */
export async function adaRingkasan(sessionId: string): Promise<boolean> {
  return (await prisma.ringkasanAi.count({ where: { testSessionId: sessionId } }).catch(() => 0)) > 0;
}

export async function susunRingkasan(sessionId: string, olehId: string) {
  const m = await masukanSesi(sessionId);
  if (!m) throw new AiError('Sesi tidak ditemukan.', 404);
  if (m.masukan.tes.length === 0) throw new AiError('Belum ada hasil tes yang terhitung untuk diringkas.', 409);
  const r = await panggil(m.masukan, 'SUSUN', olehId, m.identitas);
  return prisma.$transaction(async (tx) => {
    const baris = await tx.ringkasanAi.create({
      data: {
        testSessionId: sessionId,
        isi: r.hasil.teks,
        status: 'DRAF',
        promptVersiId: r.prompt.id,
        penyedia: r.penyedia,
        model: r.hasil.model,
        disusunPada: new Date(),
        disusunOlehId: olehId,
      },
      select: { id: true },
    });
    await tx.pemakaianAi.create({
      data: { fitur: FITUR_RINGKASAN, bulan: bulanWib(new Date()), jenis: 'SUSUN', biayaSen: r.hasil.biayaSen, penyedia: r.penyedia, model: r.hasil.model, ringkasanAiId: baris.id, olehId },
    });
    await catatPengaturan(tx, { jenis: 'RINGKASAN_AI', sasaran: `sesi:${sessionId}`, sebelum: null, sesudah: { aksi: 'SUSUN', ringkasanId: baris.id, promptVersi: r.prompt.versi, model: r.hasil.model }, olehId });
    return { id: baris.id, teksMasukan: r.teksMasukan };
  });
}

/**
 * Simpan draf / Setujui / Ubah. Baris DISETUJUI tidak pernah disunting: Simpan
 * atas ringkasan yang sudah disetujui = draf BARU (salinannya), supaya yang
 * sudah dibekukan ke tautan /u tidak berubah diam-diam.
 */
export async function ubahRingkasan(sessionId: string, aksi: 'SIMPAN' | 'SETUJUI' | 'UBAH', isi: string | null, idDilihat: string | null, olehId: string) {
  return prisma.$transaction(async (tx) => {
    const terbaru = await tx.ringkasanAi.findFirst({ where: { testSessionId: sessionId }, orderBy: { createdAt: 'desc' } });
    if (!terbaru) throw new AiError('Belum ada ringkasan — tekan "Susun ringkasan (AI)" dulu.', 409);
    if (idDilihat && terbaru.id !== idDilihat) throw new AiError('Ringkasan ini sudah diubah HRD lain. Muat ulang jendelanya.', 409);
    const isiBaru = isi ?? terbaru.isi;
    let id = terbaru.id;
    if (terbaru.status === 'DISETUJUI') {
      if (aksi === 'SETUJUI' && isiBaru === terbaru.isi) return { id };
      const b = await tx.ringkasanAi.create({
        data: {
          testSessionId: sessionId,
          isi: isiBaru,
          status: aksi === 'SETUJUI' ? 'DISETUJUI' : 'DRAF',
          promptVersiId: terbaru.promptVersiId,
          penyedia: terbaru.penyedia,
          model: terbaru.model,
          disusunPada: terbaru.disusunPada,
          disusunOlehId: terbaru.disusunOlehId,
          diubahOlehId: olehId,
          ...(aksi === 'SETUJUI' ? { disetujuiPada: new Date(), disetujuiOlehId: olehId } : {}),
        },
        select: { id: true },
      });
      id = b.id;
    } else {
      await tx.ringkasanAi.update({
        where: { id: terbaru.id },
        data: {
          isi: isiBaru,
          diubahOlehId: olehId,
          ...(aksi === 'SETUJUI' ? { status: 'DISETUJUI', disetujuiPada: new Date(), disetujuiOlehId: olehId } : {}),
        },
      });
    }
    await catatPengaturan(tx, { jenis: 'RINGKASAN_AI', sasaran: `sesi:${sessionId}`, sebelum: { ringkasanId: terbaru.id, status: terbaru.status }, sesudah: { aksi, ringkasanId: id }, olehId });
    return { id };
  });
}

/** Ringkasan DISETUJUI terakhir sesi — yang dibekukan ke tautan saat Kirim hasil ke user. */
export async function ringkasanDisetujui(sessionId: string): Promise<string | null> {
  const r = await prisma.ringkasanAi
    .findFirst({ where: { testSessionId: sessionId, status: 'DISETUJUI' }, orderBy: { createdAt: 'desc' }, select: { id: true } })
    .catch(() => null);
  return r?.id ?? null;
}
