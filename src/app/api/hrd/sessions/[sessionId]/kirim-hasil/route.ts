import { hasilAttempt } from '@/lib/hasil-rujukan-baca';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { muatSatu } from '@/lib/pengaturan-db';
import { lingkunganUji } from '@/lib/lingkungan';
import { PESAN_GAGAL_MENYIMPAN, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';
import {
  HasilLinkError,
  SCREENING_UNTUK_HASIL,
  bahanHasilDari,
  kirimHasilKeSatuUser,
} from '@/lib/hasil-link';
import {
  HARI_BAWAAN,
  LABEL_BAGIAN,
  MAX_HARI,
  MIN_HARI,
  URUTAN_BAGIAN,
  bagianBawaanUser,
  bagianIzin,
  bagianTersedia,
  keadaanTautan,
  punyaInterview,
  type BagianHasil,
} from '@/lib/hasil-user';

/**
 * Mengirim hasil tes satu kandidat ke user departemen pengguna.
 *
 * `GET`  — siapa saja user lowongan ini, apa yang sudah bisa dikirim, dan
 *          keadaan tautan tiap orang.
 * `POST` — kirim ke beberapa user sekaligus.
 *
 * ## Satu permintaan, beberapa penerima — tapi dikirim SATU PER SATU
 *
 * Aturan yang sama dengan tindakan massal di Progress rekrutmen: tiap surat
 * dikirim berurutan, dan yang gagal disebut NAMANYA. Satu pengiriman borongan
 * hanya bisa berhasil atau gagal seluruhnya, dan "1 dari 3 gagal" tanpa nama
 * berarti HRD menebak siapa yang perlu diulang.
 *
 * Kegagalan satu orang tidak menghentikan sisanya — tautannya sudah terbit, dan
 * pengiriman ulang tersedia dari daftar "Surat belum terkirim".
 */

const schema = z.object({
  userIds: z.array(z.string().min(1).max(60)).min(1).max(20),
  /** Tanpa = Pengaturan → Batas waktu (`tautanUser`). */
  hari: z.number().int().min(MIN_HARI).max(MAX_HARI).optional(),
  /**
   * Per user: bagian yang boleh dibaca lewat tautannya (Tahap H2). Tidak
   * disebut = bawaan dari "Terima hasil" user itu, jadi pemanggil lama tetap
   * jalan. Server memotongnya ke yang tersedia (`kirimHasilKeSatuUser`).
   */
  bagian: z
    .record(z.string().min(1).max(60), z.array(z.enum(URUTAN_BAGIAN as [BagianHasil, ...BagianHasil[]])).max(3))
    .optional(),
});

// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const hrd = await getApiHrdUser();
  if (!hrd) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const sesi = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: {
      id: true,
      positionId: true,
      candidate: { select: { fullName: true } },
      invitedEmail: true,
      position: { select: { name: true } },
      attempts: {
        select: {
          testDefinition: { select: { code: true, name: true } },
          result: { select: { id: true } },
          // Hasil psikotes lama dipakai (27 Nov 2026).
          hasilDari: { select: { result: { select: { id: true } } } },
        },
      },
      applications: { select: { screenings: SCREENING_UNTUK_HASIL } },
      resultLinks: {
        select: {
          positionUserId: true,
          bagian: true,
          expiresAt: true,
          revokedAt: true,
          firstAccessAt: true,
          lastSentAt: true,
          // Lembar Kandidat: penilai interview & pencabutan manual.
          berlakuIkutProses: true,
          dicabutOlehId: true,
          penilaian: { select: { dikirimPada: true } },
        },
      },
    },
  });
  if (!sesi) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });

  const bagian = bagianTersedia(bahanHasilDari({ ...sesi, attempts: sesi.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) }));

  /**
   * Daftar user diambil dari LOWONGAN sesi ini. Sesi tanpa lowongan tidak punya
   * daftar sama sekali — dan itu memang keadaan yang harus dikatakan, bukan
   * disembunyikan: tanpa lowongan, tidak ada yang bisa memutuskan siapa yang
   * berhak menerima hasil psikometri orang ini.
   */
  const users = sesi.positionId
    ? await prisma.positionUser.findMany({
        where: { positionId: sesi.positionId, isActive: true },
        orderBy: { nama: 'asc' },
        select: {
          id: true,
          nama: true,
          email: true,
          peran: true,
          terimaPrescreening: true,
          terimaPsikotes: true,
          terimaUjian: true,
        },
      })
    : [];

  const sekarang = new Date();
  const perTautan = new Map(sesi.resultLinks.map((t) => [t.positionUserId, t]));
  const idPencabut = [...new Set(sesi.resultLinks.map((t) => t.dicabutOlehId).filter((x): x is string => Boolean(x)))];
  const namaPencabut = new Map(
    idPencabut.length === 0
      ? []
      : (await prisma.hrdUser.findMany({ where: { id: { in: idPencabut } }, select: { id: true, name: true } })).map(
          (u) => [u.id, u.name] as const,
        ),
  );

  return NextResponse.json({
    ok: true,
    namaKandidat: sesi.candidate?.fullName ?? 'Kandidat',
    lowongan: sesi.position?.name ?? null,
    // Hanya id (putaran 4): tautan "Tambah user" membuka Rincian lowongan ini, bukan daftar.
    positionId: sesi.positionId,
    bagian,
    labelBagian: bagian.map((b) => LABEL_BAGIAN[b]),
    hariBawaan: (await muatSatu('BATAS_WAKTU')).tautanUser,
    // Cadangan kalau surat ke user tertahan — staging/preview saja (6 November 2026).
    salinTautan: lingkunganUji(),
    users: users.map((u) => {
      const t = perTautan.get(u.id) ?? null;
      return {
        id: u.id,
        nama: u.nama,
        email: u.email,
        peran: u.peran,
        // Centang bawaan per bagian, dari "Terima hasil" di Rincian lowongan.
        bawaan: bagianBawaanUser(u, bagian),
        // Yang sekarang terbaca lewat tautannya (kosong kalau belum pernah terbit).
        izin: t ? bagianIzin(t.bagian) : [],
        keadaan: keadaanTautan(t, sekarang),
        // Surat yang tertahan tidak mengisi lastSentAt, tapi tautannya sudah terbit.
        tautanAda: Boolean(t && !t.revokedAt),
        terakhirDikirim: t?.lastSentAt?.toISOString() ?? null,
        berlakuSampai: t?.expiresAt?.toISOString() ?? null,
        // Lembar Kandidat (Oktober 2026).
        penilai: t ? punyaInterview(t.bagian) : false,
        ikutProses: t?.berlakuIkutProses ?? false,
        mengisiPada: t?.penilaian?.dikirimPada.toISOString() ?? null,
        dicabut: t?.revokedAt
          ? { pada: t.revokedAt.toISOString(), oleh: t.dicabutOlehId ? (namaPencabut.get(t.dicabutOlehId) ?? null) : null }
          : null,
      };
    }),
  });
}

export async function POST(req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const hrd = await getApiHrdUser();
  if (!hrd) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) },
      { status: 400 },
    );
  }

  const hasil: {
    nama: string;
    email: string;
    terkirim: boolean;
    alasan: string | null;
  }[] = [];
  const gagalKeras: string[] = [];

  const batasUser = (await muatSatu('BATAS_WAKTU')).tautanUser;
  for (const userId of parsed.data.userIds) {
    try {
      const satu = await kirimHasilKeSatuUser({
        sessionId: params.sessionId,
        positionUserId: userId,
        hari: parsed.data.hari ?? batasUser,
        olehId: hrd.id,
        bagian: parsed.data.bagian?.[userId],
      });
      hasil.push({
        nama: satu.nama,
        email: satu.email,
        terkirim: satu.terkirim,
        alasan: satu.alasan,
      });
    } catch (error) {
      /**
       * Kegagalan satu orang TIDAK menghentikan sisanya, dan alasannya ikut
       * disebut. Kalau seluruh permintaan dibatalkan, HRD kehilangan pengiriman
       * yang sudah berhasil dan harus menebak mana yang perlu diulang.
       *
       * Yang gagal di sini bukan surat — surat yang gagal tetap masuk `hasil`
       * dengan `terkirim: false`. Ini kegagalan sebelum suratnya sempat
       * disusun: user yang bukan milik lowongan itu, atau tidak ada hasil sama
       * sekali.
       */
      // Hanya pesan domain (HasilLinkError) yang diteruskan apa adanya. Galat
      // lain bisa memuat pesan Prisma atau SMTP mentah (nama tabel, host,
      // perintah server), jadi cukup ditulis ke log server.
      if (error instanceof HasilLinkError) {
        gagalKeras.push(error.message);
      } else {
        console.error(
          '[kirim-hasil] gagal sebelum surat disusun:',
          error instanceof Error ? `${error.name}: ${error.message}` : error,
        );
        gagalKeras.push(PESAN_GALAT_SERVER);
      }
    }
  }

  /**
   * Seluruhnya gagal sebelum satu surat pun disusun = permintaannya sendiri
   * yang keliru, dan itu 400. Kalau sebagian berhasil, statusnya tetap 200
   * beserta rinciannya — layar yang menyampaikan apa yang terjadi.
   */
  if (hasil.length === 0 && gagalKeras.length > 0) {
    return NextResponse.json({ message: gagalKeras.join(' ') }, { status: 400 });
  }

  return NextResponse.json({ ok: true, hasil, gagal: gagalKeras });
}
