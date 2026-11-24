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
import { JenisTautan, StatusScreening } from '@prisma/client';
import { prisma } from './prisma';
import { bolehKirimTesTeknisLama, tinggalTesTeknis } from './alur-gabung';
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
