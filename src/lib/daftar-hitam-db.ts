/**
 * Daftar hitam & "Perlu dicek" — sisi server (putaran 4). Aturannya `daftar-hitam.ts`.
 * Membaca & menulis `daftar_hitam`, `applications.dicek_*`, dan catatan `DAFTAR_HITAM` /
 * `SUDAH_DICEK` di `catatan_pengaturan`. Tidak ada yang dikirim ke kandidat.
 */
import { ApplicationStatus, JenisTautan, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { catatPengaturan } from '@/lib/catatan-pengaturan';
import { bacaLamaranLain } from '@/lib/lamaran-ganda-baca';
import { kunciPosisi, pasanganGanda, pernahMelamar, type LamaranIni } from '@/lib/lamaran-ganda';
import { kunciEmail, kunciNomorPendek } from '@/lib/lamaran-ganda';
import type { CorongRingkas } from '@/lib/hitung-tab';
import type { PaketTahap, TabLamaran } from '@/lib/tahap';
import {
  cocokkan,
  hitungBerlakuSampai,
  kunciNik,
  kunciOrang,
  periksaIsianDaftarHitam,
  perluDicek,
  statusEntri,
  type BerlakuDaftarHitam,
  type CocokDaftarHitam,
  type EntriDaftarHitam,
  type IsianDaftarHitam,
} from '@/lib/daftar-hitam';

export class DaftarHitamError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

const PILIH_ENTRI = {
  id: true,
  email: true,
  nomorKunci: true,
  nik: true,
  berlakuSampai: true,
  dicabutPada: true,
  updatedAt: true,
} satisfies Prisma.DaftarHitamSelect;

/** Semua entri (tabelnya kecil) — status dihitung `statusEntri()`. Gagal = kosong (fitur tambahan). */
export async function muatEntriDaftarHitam(): Promise<EntriDaftarHitam[]> {
  try {
    return await prisma.daftarHitam.findMany({ select: PILIH_ENTRI });
  } catch (e) {
    console.error('[daftar-hitam] gagal membaca daftar:', e);
    return [];
  }
}

/** Kunci identitas per lamaran: email & nomor lamaran + data diri + NIK formulir terakhir. */
async function kunciLamaran(ids: readonly string[]) {
  const baris = await prisma.application.findMany({
    where: { id: { in: [...ids] } },
    select: {
      id: true,
      applicantEmail: true,
      phone: true,
      testSession: { select: { invitedEmail: true, candidate: { select: { email: true, phone: true } } } },
      screenings: {
        where: { jenis: JenisTautan.FORM, nik: { not: null } },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { nik: true, agreedAt: true },
      },
    },
  });
  return new Map(
    baris.map((a) => {
      const c = a.testSession?.candidate;
      const f = a.screenings[0];
      // Email: kunci email lamaran; email data diri dicocokkan juga (kunci kedua).
      const k = kunciOrang({ email: a.applicantEmail, nomor: [a.phone, c?.phone], nik: f?.nik ?? null, nikSejak: f?.agreedAt ?? null });
      return [a.id, { ...k, emailLain: kunciEmail(c?.email) }] as const;
    }),
  );
}

/** Kecocokan daftar hitam per lamaran (yang tidak cocok tidak punya entri). */
export async function cocokDaftarHitamLamaran(
  ids: readonly string[],
  sekarang: Date,
  entri?: EntriDaftarHitam[],
): Promise<Map<string, CocokDaftarHitam[]>> {
  const hasil = new Map<string, CocokDaftarHitam[]>();
  if (ids.length === 0) return hasil;
  const daftar = (entri ?? (await muatEntriDaftarHitam())).filter((e) => statusEntri(e, sekarang) === 'AKTIF');
  if (daftar.length === 0) return hasil;
  try {
    const kunci = await kunciLamaran(ids);
    for (const [id, k] of kunci) {
      const c = cocokkan(k, daftar, sekarang);
      if (k.emailLain && k.emailLain !== k.email) {
        for (const x of cocokkan({ email: k.emailLain, nomor: [], nik: null }, daftar, sekarang)) {
          if (!c.some((y) => y.id === x.id)) c.push(x);
        }
      }
      if (c.length) hasil.set(id, c);
    }
  } catch (e) {
    console.error('[daftar-hitam] gagal mencocokkan:', e);
  }
  return hasil;
}

export type KeadaanDicek = {
  cocok: CocokDaftarHitam[];
  ganda: boolean;
  pernahMelamar: boolean;
  dicekPada: Date | null;
  perlu: boolean;
};

/**
 * "Perlu dicek" untuk sekumpulan lamaran satu tab. Inbox: lamaran ganda + pernah
 * melamar + daftar hitam (aturan kapsul yang SAMA dengan baris: `pasanganGanda`,
 * `pernahMelamar`). Tab lain: daftar hitam saja (kecocokan NIK lewat formulir data diri
 * baru muncul di tab Interview).
 */
export async function keadaanDicek(a: {
  ids: readonly string[];
  tab: TabLamaran;
  paketPer: ReadonlyMap<string, PaketTahap>;
  sekarang: Date;
  corongPenuh?: CorongRingkas;
}): Promise<Map<string, KeadaanDicek>> {
  const hasil = new Map<string, KeadaanDicek>();
  if (a.ids.length === 0) return hasil;
  const [cocok, dicek] = await Promise.all([
    cocokDaftarHitamLamaran(a.ids, a.sekarang),
    prisma.application.findMany({
      where: { id: { in: [...a.ids] } },
      select: { id: true, dicekPada: true, receivedAt: true, positionId: true, positionApplied: true, position: { select: { name: true } } },
    }),
  ]);
  const inbox = a.tab === 'BELUM_SCREENING';
  const lain = inbox ? await bacaLamaranLain(a.ids.map((id) => ({ id })), a.paketPer, a.sekarang, a.corongPenuh) : new Map();
  for (const d of dicek) {
    let ganda = false;
    let pernah = false;
    if (inbox) {
      const daftarLain = lain.get(d.id) ?? [];
      if (daftarLain.length) {
        const ini: LamaranIni = {
          id: d.id,
          tab: 'BELUM_SCREENING',
          tahapCadangan: null,
          receivedAt: d.receivedAt.toISOString(),
          kunciPosisi: kunciPosisi({ positionId: d.positionId, namaLowongan: d.position?.name ?? null, positionApplied: d.positionApplied }),
          adaHasil: false,
          sebutanHasil: null,
          sedangMengerjakan: false,
        };
        ganda = pasanganGanda(ini, daftarLain).pasangan.length > 0;
        pernah = pernahMelamar(ini, daftarLain) !== null;
      }
    }
    const c = cocok.get(d.id) ?? [];
    hasil.set(d.id, { cocok: c, ganda, pernahMelamar: pernah, dicekPada: d.dicekPada, perlu: perluDicek({ dicekPada: d.dicekPada, ganda, pernahMelamar: pernah, cocok: c }) });
  }
  return hasil;
}

/** Id Inbox (NEW, saringan posisi) yang perlu dicek — urut terbaru dulu (urutan Inbox). */
export async function idPerluDicekInbox(a: {
  where: Prisma.ApplicationWhereInput;
  paketPer: ReadonlyMap<string, PaketTahap>;
  sekarang: Date;
  corongPenuh?: CorongRingkas;
}): Promise<string[]> {
  try {
    const ids = (
      await prisma.application.findMany({
        where: { AND: [a.where, { status: ApplicationStatus.NEW }] },
        select: { id: true },
        orderBy: { receivedAt: 'desc' },
      })
    ).map((x) => x.id);
    const k = await keadaanDicek({ ids, tab: 'BELUM_SCREENING', paketPer: a.paketPer, sekarang: a.sekarang, corongPenuh: a.corongPenuh });
    return ids.filter((id) => k.get(id)?.perlu);
  } catch (e) {
    console.error('[daftar-hitam] gagal menghitung Perlu dicek:', e);
    return [];
  }
}

/** "Sudah dicek" — siapa & kapan; kapsul tetap tampil. */
export async function tandaiSudahDicek(lamaranId: string, olehId: string): Promise<Date> {
  const pada = new Date();
  await prisma.$transaction(async (tx) => {
    const ada = await tx.application.findUnique({ where: { id: lamaranId }, select: { dicekPada: true } });
    if (!ada) throw new DaftarHitamError('Lamaran tidak ditemukan.', 404);
    await tx.application.update({ where: { id: lamaranId }, data: { dicekPada: pada, dicekOlehId: olehId } });
    await catatPengaturan(tx, {
      jenis: 'SUDAH_DICEK',
      sasaran: `lamaran:${lamaranId}`,
      sebelum: { dicekPada: ada.dicekPada?.toISOString() ?? null },
      sesudah: { dicekPada: pada.toISOString() },
      olehId,
    });
  });
  return pada;
}

const PILIH_TAMPIL = {
  id: true,
  nama: true,
  email: true,
  nomor: true,
  nik: true,
  alasan: true,
  catatan: true,
  berlakuSampai: true,
  lamaranId: true,
  dibuatOlehId: true,
  diubahOlehId: true,
  dicabutPada: true,
  dicabutOlehId: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.DaftarHitamSelect;

export async function daftarHitamTampil() {
  const baris = await prisma.daftarHitam.findMany({ select: PILIH_TAMPIL, orderBy: { createdAt: 'desc' } });
  const idOrang = [...new Set(baris.flatMap((b) => [b.dibuatOlehId, b.diubahOlehId, b.dicabutOlehId]).filter((x): x is string => !!x))];
  const nama = new Map(idOrang.length ? (await prisma.hrdUser.findMany({ where: { id: { in: idOrang } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]) : []);
  return baris.map((b) => ({ ...b, dibuatOleh: b.dibuatOlehId ? (nama.get(b.dibuatOlehId) ?? 'admin') : null, diubahOleh: b.diubahOlehId ? (nama.get(b.diubahOlehId) ?? 'admin') : null }));
}

/** Ringkasan untuk catatan — tanpa email/nomor/NIK utuh (yang tersimpan cukup jalurnya). */
function ringkasCatatan(x: { nama: string; email: string | null; nomorKunci: string | null; nik: string | null; alasan: string; catatan: string | null; berlakuSampai: Date | null; dicabutPada?: Date | null }) {
  return {
    nama: x.nama,
    lewat: [x.email && 'email', x.nomorKunci && 'nomor HP', x.nik && 'NIK'].filter(Boolean),
    alasan: x.alasan,
    catatan: x.catatan,
    berlakuSampai: x.berlakuSampai?.toISOString() ?? null,
    ...(x.dicabutPada !== undefined ? { dicabut: Boolean(x.dicabutPada) } : {}),
  };
}

/** Tambah (tanpa `id`) atau ubah. Pemeriksa yang sama dengan jendela. */
export async function simpanDaftarHitam(isian: IsianDaftarHitam & { id?: string | null; lamaranId?: string | null }, olehId: string, sekarang = new Date()) {
  const masalah = periksaIsianDaftarHitam(isian);
  if (masalah.length) throw new DaftarHitamError(masalah.join(' '));
  const email = (isian.email ?? '').trim() ? (isian.email ?? '').trim().toLowerCase() : null;
  const nomor = (isian.nomor ?? '').trim() || null;
  const data = {
    nama: isian.nama.trim(),
    email,
    nomor,
    nomorKunci: kunciNomorPendek(nomor),
    nik: kunciNik(isian.nik),
    alasan: isian.alasan,
    catatan: (isian.catatan ?? '').trim() || null,
    berlakuSampai: hitungBerlakuSampai(isian.berlaku as BerlakuDaftarHitam, sekarang),
  };
  return prisma.$transaction(async (tx) => {
    if (isian.id) {
      const lama = await tx.daftarHitam.findUnique({ where: { id: isian.id } });
      if (!lama) throw new DaftarHitamError('Entri tidak ditemukan. Muat ulang halaman.', 404);
      const baru = await tx.daftarHitam.update({ where: { id: isian.id }, data: { ...data, diubahOlehId: olehId } });
      await catatPengaturan(tx, { jenis: 'DAFTAR_HITAM', sasaran: `daftar-hitam:${baru.id}`, sebelum: ringkasCatatan(lama), sesudah: ringkasCatatan(baru), olehId });
      return baru.id;
    }
    const baru = await tx.daftarHitam.create({ data: { ...data, lamaranId: isian.lamaranId ?? null, dibuatOlehId: olehId } });
    await catatPengaturan(tx, { jenis: 'DAFTAR_HITAM', sasaran: `daftar-hitam:${baru.id}`, sebelum: null, sesudah: ringkasCatatan(baru), olehId });
    return baru.id;
  });
}

/** Cabut = tidak dicocokkan lagi; barisnya tetap (jejak). */
export async function cabutDaftarHitam(id: string, olehId: string) {
  await prisma.$transaction(async (tx) => {
    const lama = await tx.daftarHitam.findUnique({ where: { id } });
    if (!lama) throw new DaftarHitamError('Entri tidak ditemukan. Muat ulang halaman.', 404);
    if (lama.dicabutPada) return;
    const baru = await tx.daftarHitam.update({ where: { id }, data: { dicabutPada: new Date(), dicabutOlehId: olehId } });
    await catatPengaturan(tx, { jenis: 'DAFTAR_HITAM', sasaran: `daftar-hitam:${id}`, sebelum: ringkasCatatan({ ...lama, dicabutPada: null }), sesudah: ringkasCatatan(baru), olehId });
  });
}

/** Isian awal jendela dari satu lamaran (menu ⋯ / Detail kandidat / Tidak lolos). */
export async function isianDariLamaran(lamaranId: string) {
  const a = await prisma.application.findUnique({
    where: { id: lamaranId },
    select: {
      applicantName: true,
      applicantEmail: true,
      phone: true,
      testSession: { select: { candidate: { select: { fullName: true, phone: true } } } },
      screenings: { where: { jenis: JenisTautan.FORM, nik: { not: null } }, orderBy: { createdAt: 'desc' }, take: 1, select: { nik: true } },
    },
  });
  if (!a) return null;
  return {
    nama: a.applicantName ?? a.testSession?.candidate?.fullName ?? '',
    email: a.applicantEmail ?? '',
    nomor: a.testSession?.candidate?.phone ?? a.phone ?? '',
    nik: a.screenings[0]?.nik ?? '',
  };
}
