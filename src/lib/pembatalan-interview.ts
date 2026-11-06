import { JenisSurat } from '@prisma/client';
import { prisma } from './prisma';
import { readSmtpEnv } from './env';
import { kirimPembatalanInterview, penerimaInternalInterview } from './mailer';
import { catatKirim } from './pengiriman';
import { jatahEmailHabis } from './kiriman';
import { pesanJatahHabis } from './template-kiriman';
import { emailKandidat } from './profil-kandidat';
import { sebutanPosisi } from './lowongan';

/**
 * Pembatalan undangan kalender penilai (9j butir 11, Tahap 8) — kandidat keluar
 * dari tab Interview lewat Cadangkan, Tidak lolos, atau Mengundurkan diri.
 *
 * Dikirim HANYA kalau ketiganya benar:
 * - interviewnya BELUM berlangsung (jadwal di masa depan) — acara yang sudah
 *   lewat tidak perlu dibatalkan, dan surat "dibatalkan" untuk interview yang
 *   sudah terjadi menyesatkan;
 * - undangan kalender penilai PERNAH terkirim (ada \`JADWAL_INTERVIEW_INTERNAL\`
 *   TERKIRIM) — tidak ada acara yang perlu dihapus dari kalender siapa pun;
 * - belum pernah dibatalkan sesudah undangan terakhir — Cadangkan lalu Tidak
 *   lolos tidak mengirim pembatalan dua kali.
 *
 * Penerimanya penyusun yang SAMA dengan undangan (\`penerimaInternalInterview\`),
 * dicatat per penerima (\`PEMBATALAN_INTERVIEW:<sesi>:<email>\`) supaya yang gagal
 * tampil di "Surat belum terkirim" dan bisa dikirim ulang satu per satu.
 *
 * Tidak pernah melempar: keputusan atas kandidatnya sudah tersimpan, dan
 * pembatalan yang gagal tetap punya jejak di daftar surat gagal.
 */

const SELECT_SESI = {
  id: true,
  interviewAt: true,
  interviewMinutes: true,
  interviewLocation: true,
  interviewGuests: true,
  interviewUid: true,
  interviewRevision: true,
  invitedEmail: true,
  candidate: { select: { fullName: true, email: true } },
  position: { select: { name: true, jabatan: true, posisi: true } },
  applications: { select: { applicantName: true, positionApplied: true }, take: 1 },
} as const;

export type HasilPembatalan = {
  /** Penerima yang terkirim. */
  terkirim: string[];
  /** Penerima yang gagal — tercatat di "Surat belum terkirim". */
  gagal: string[];
  /** Terisi kalau tertahan jatah: jam jatahnya longgar lagi. */
  jatahPukul?: string | null;
  /** Kenapa tidak ada pembatalan yang dikirim (null = dikirim). */
  dilewati: string | null;
};

export async function batalkanKalenderPenilai(sessionId: string, sekarang = new Date()): Promise<HasilPembatalan> {
  const kosong = (dilewati: string): HasilPembatalan => ({ terkirim: [], gagal: [], dilewati });
  try {
    const sesi = await prisma.testSession.findUnique({ where: { id: sessionId }, select: SELECT_SESI });
    if (!sesi?.interviewAt || !sesi.interviewUid) return kosong('belum ada jadwal interview');
    if (sesi.interviewAt.getTime() <= sekarang.getTime()) return kosong('interviewnya sudah berlangsung');
    // "Pernah terkirim", bukan status terakhir: jadwal ulang yang gagal/tertahan jatah
    // menimpa statusnya jadi GAGAL, padahal penilai masih memegang acara yang lama.
    const undangan = await prisma.mailDelivery.findFirst({
      where: { testSessionId: sessionId, jenis: JenisSurat.JADWAL_INTERVIEW_INTERNAL, terkirimPada: { not: null } },
      orderBy: { terkirimPada: 'desc' },
      select: { terkirimPada: true },
    });
    if (!undangan?.terkirimPada) return kosong('undangan kalender penilai belum pernah terkirim');
    const sudah = await prisma.mailDelivery.findFirst({
      where: {
        testSessionId: sessionId,
        jenis: JenisSurat.PEMBATALAN_INTERVIEW,
        terakhirDicoba: { gte: undangan.terkirimPada },
      },
      select: { id: true },
    });
    if (sudah) return kosong('pembatalan sudah dikirim sebelumnya');

    const peserta = penerimaInternalInterview(sesi.interviewGuests, readSmtpEnv()?.SMTP_FROM_EMAIL, emailKandidat(sesi));
    if (peserta.length === 0) return kosong('tidak ada penilai yang diundang');
    // Revisi NAIK: kalender hanya menerima pembatalan yang lebih baru dari undangan terakhirnya.
    const revisi = sesi.interviewRevision + 1;
    await prisma.testSession.update({ where: { id: sessionId }, data: { interviewRevision: revisi } });
    // Jatah habis: tiap penilai tercatat di "Surat belum terkirim", revisi yang sudah
    // naik dipakai saat dikirim ulang (6 November 2026).
    const jatah = await jatahEmailHabis(peserta[0]);
    const hasil = jatah
      ? peserta.map((ke) => ({ ke, hasil: { ...jatah, alasan: pesanJatahHabis(ke, jatah.pukul) } }))
      : await kirimPembatalanInterview({
          ke: peserta,
          peserta,
          ...bahan(sesi),
          revisi,
        });
    for (const h of hasil) {
      await catatKirim({
        jenis: JenisSurat.PEMBATALAN_INTERVIEW,
        sasaranId: `${sessionId}:${h.ke}`,
        tujuan: h.ke,
        hasil: h.hasil,
        testSessionId: sessionId,
      });
    }
    return {
      terkirim: hasil.filter((h) => h.hasil.terkirim).map((h) => h.ke),
      gagal: hasil.filter((h) => !h.hasil.terkirim).map((h) => h.ke),
      jatahPukul: jatah?.pukul ?? null,
      dilewati: null,
    };
  } catch (error) {
    console.error('[pembatalan-interview] gagal mengirim pembatalan kalender:', error);
    return kosong('pembatalan gagal disiapkan — lihat log server');
  }
}

/**
 * "Kirim ulang" satu baris pembatalan yang gagal (Surat belum terkirim) — ke
 * alamat baris itu saja, revisi yang SAMA dengan pembatalan semula (revisinya
 * sudah naik saat pembatalan pertama).
 */
export async function kirimUlangPembatalan(sessionId: string, ke: string) {
  const sesi = await prisma.testSession.findUnique({ where: { id: sessionId }, select: SELECT_SESI });
  if (!sesi?.interviewAt || !sesi.interviewUid) return null;
  const peserta = penerimaInternalInterview(sesi.interviewGuests, readSmtpEnv()?.SMTP_FROM_EMAIL, emailKandidat(sesi));
  const [h] = await kirimPembatalanInterview({ ke: [ke], peserta, ...bahan(sesi), revisi: sesi.interviewRevision });
  await catatKirim({
    jenis: JenisSurat.PEMBATALAN_INTERVIEW,
    sasaranId: `${sessionId}:${ke}`,
    tujuan: ke,
    hasil: h.hasil,
    testSessionId: sessionId,
  });
  return h.hasil;
}

/** Kalimat ringkas untuk catatan riwayat & kabar layar. */
export function catatanPembatalan(h: HasilPembatalan): string {
  if (h.dilewati) return '';
  if (h.jatahPukul) return ` ${pesanJatahHabis(`${h.gagal.length} penilai (pembatalan kalender)`, h.jatahPukul)} Tersimpan di Surat belum terkirim.`;
  if (h.gagal.length === 0) return ` Pembatalan kalender dikirim ke ${h.terkirim.length} penilai.`;
  return ` Pembatalan kalender gagal ke ${h.gagal.join(', ')} — kirim ulang dari Surat belum terkirim.`;
}

function bahan(sesi: {
  interviewAt: Date | null;
  interviewMinutes: number | null;
  interviewLocation: string | null;
  interviewUid: string | null;
  candidate: { fullName: string | null } | null;
  position: { name: string; jabatan: string | null; posisi: string | null } | null;
  applications: { applicantName: string | null; positionApplied: string | null }[];
}) {
  return {
    nama: sesi.candidate?.fullName ?? sesi.applications[0]?.applicantName ?? null,
    posisi: sebutanPosisi(sesi.position, sesi.applications[0]?.positionApplied).teks,
    mulai: sesi.interviewAt!,
    menit: sesi.interviewMinutes ?? 60,
    lokasi: sesi.interviewLocation,
    uid: sesi.interviewUid!,
  };
}
