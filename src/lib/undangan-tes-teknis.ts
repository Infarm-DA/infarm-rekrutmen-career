/**
 * Undangan TES TEKNIS untuk sesi gabung yang psikotesnya sudah selesai
 * (keputusan pemilik 24 November 2026).
 *
 * Kandidat alur lama yang tes teknisnya ditambahkan ke link `/t/` lamanya
 * (`tarikKeAlurGabung()` — tombol "Tambahkan tes teknis ke link" atau "Batalkan
 * cadangan") tinggal punya tes teknis. Undangan psikotes ("lolos ke tahap tes
 * psikotes … waktunya berjalan sejak Anda menekan Mulai") tidak cocok lagi untuk
 * mereka, jadi surat dan pesannya memakai template "Tes teknis" (`UJIAN`) di
 * Template pesan, dengan link `/t/` yang SAMA.
 *
 * SATU tempat untuk tiga pemakai — jendela kirim (route kiriman), "Kirim ulang
 * undangan" (route sesi), dan kirim ulang di "Surat belum terkirim" — supaya
 * ketiganya tidak berbunyi berbeda untuk orang yang sama.
 */
import { JenisKiriman, JenisTautan, StatusKiriman, StatusScreening } from '@prisma/client';
import { prisma } from './prisma';
import { bolehKirimTesTeknisLama, bunyiUndanganTesTeknis, tinggalTesTeknis, undanganSesudahTesTeknis } from './alur-gabung';
import { teksEmailTerakhir, templateUntuk } from './kiriman';
import { isiTemplateKiriman } from './template-kiriman';

/** Tanggal tenggat di template tes teknis — format yang sama dengan route kiriman. */
export const fmtTenggatTesTeknis = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(d);

/** Sesi ini tinggal menunggu tes teknis (psikotes selesai semua)? Penentu BUNYI kirim ulang. */
export async function sesiTinggalTesTeknis(sesiId: string): Promise<boolean> {
  const s = await bacaSesiTesTeknis(sesiId);
  return s !== null && tinggalTesTeknis(s);
}

/**
 * Jenis surat undangan TERAKHIR yang dikirim untuk sesi ini (kiriman_kandidat),
 * atau null kalau belum ada yang tercatat. Yang dihitung: email (terkirim, gagal,
 * atau dimatikan lewat env) dan WhatsApp yang SUDAH DIBUKA HRD. Antrean WhatsApp
 * yang belum dibuka (DISIAPKAN_WA) belum sampai ke siapa pun, jadi tidak dihitung.
 * Hanya surat SESUDAH tes teknis ditambahkan ke sesi (`undanganSesudahTesTeknis()`,
 * penyesuaian pemilik 25 November 2026) — batasnya waktu baris tes teknis sesi itu dibuat.
 */
export async function undanganTerakhirSesi(sesiId: string): Promise<'PSIKOTES' | 'UJIAN' | null> {
  const [tt, baris] = await Promise.all([
    prisma.screeningSubmission.findFirst({
      where: { testSessionId: sesiId, jenis: JenisTautan.UJIAN },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    }),
    prisma.kirimanKandidat.findMany({
      where: {
        testSessionId: sesiId,
        jenis: { in: [JenisKiriman.PSIKOTES, JenisKiriman.UJIAN] },
        status: { in: [StatusKiriman.TERKIRIM, StatusKiriman.GAGAL, StatusKiriman.DIMATIKAN, StatusKiriman.DIBUKA_WA] },
      },
      orderBy: { pada: 'desc' },
      take: 50,
      select: { jenis: true, pada: true },
    }),
  ]);
  return undanganSesudahTesTeknis(
    baris.map((b) => ({ jenis: b.jenis === JenisKiriman.UJIAN ? ('UJIAN' as const) : ('PSIKOTES' as const), pada: b.pada })),
    tt?.createdAt ?? null,
  );
}

/**
 * Bunyi kirim ulang untuk sesi ini (25 November 2026): undangan tes teknis atau
 * tidak — `bunyiUndanganTesTeknis()`, aturan yang sama dengan penegasan di layar.
 */
export async function kirimUlangBerbunyiTesTeknis(sesiId: string): Promise<boolean> {
  const [undanganTerakhir, tinggal] = await Promise.all([undanganTerakhirSesi(sesiId), sesiTinggalTesTeknis(sesiId)]);
  return bunyiUndanganTesTeknis({ undanganTerakhir, tinggal });
}

/** Jendela "Kirim tes teknis" boleh dipakai untuk sesi ini? Lihat `bolehKirimTesTeknisLama()`. */
export async function sesiBisaDikirimiTesTeknis(sesiId: string): Promise<boolean> {
  const s = await bacaSesiTesTeknis(sesiId);
  return s !== null && bolehKirimTesTeknisLama(s);
}

async function bacaSesiTesTeknis(sesiId: string) {
  const s = await prisma.testSession.findUnique({
    where: { id: sesiId },
    select: {
      alur: true,
      attempts: { select: { status: true } },
      tesTeknis: {
        where: { jenis: JenisTautan.UJIAN },
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { status: true },
      },
    },
  });
  if (!s) return null;
  const tt = s.tesTeknis[0];
  return {
    alur: s.alur,
    attempts: s.attempts,
    tesTeknis: tt ? { dijawab: tt.status !== StatusScreening.MENUNGGU } : null,
  };
}

/**
 * Perihal + isi EMAIL undangan tes teknis, `{{link}}` belum diganti.
 *
 * Urutannya sama dengan undangan psikotes: teks email tes teknis yang DULU
 * terkirim ke sesi ini (kandidat menerima bunyi yang sama dua kali), lalu
 * template "Tes teknis" di Template pesan (atau naskah bawaannya).
 */
export async function naskahEmailTesTeknis(d: {
  applicationId: string | null;
  sesiId: string;
  nama: string | null;
  posisi: string | null;
  tenggat: Date;
}): Promise<{ perihal: string; isi: string }> {
  const dulu = d.applicationId
    ? await teksEmailTerakhir({ applicationId: d.applicationId, jenis: 'UJIAN', testSessionId: d.sesiId })
    : null;
  if (dulu) return dulu;
  const t = await templateUntuk({ jenis: 'UJIAN', saluran: 'EMAIL', tahap: null, positionId: null });
  const data = { nama: d.nama, posisi: d.posisi, tenggat: fmtTenggatTesTeknis(d.tenggat) };
  return {
    perihal: isiTemplateKiriman(t.perihal ?? '', data).teks,
    isi: isiTemplateKiriman(t.isi, data).teks,
  };
}
