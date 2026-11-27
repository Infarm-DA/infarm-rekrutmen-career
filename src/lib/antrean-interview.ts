import { JenisTautan, ReviewAction, StatusKiriman } from '@prisma/client';
import { prisma } from './prisma';
import { rebuildScreeningLink } from './screening-token';
import { sebutanPosisi } from './lowongan';
import { nomorKandidat } from './profil-kandidat';
import { bacaNomor } from './whatsapp';
import { catatKiriman, KirimanError, namaTesDb } from './kiriman';
import { dataUndanganInterview, isiTemplate, periksaTemplate } from './template-wa';

/**
 * Antrean WhatsApp UNDANGAN INTERVIEW (9j, keputusan pemilik 5 November 2026) —
 * DISIMPAN di server seperti antrean psikotes, masuk ke bilah "Antrean
 * WhatsApp: N dari M dibuka — lanjutkan" yang sama, bertahan walau halaman
 * dimuat ulang. Pemeriksa kelayakan butirnya `periksaButir()` di `kiriman.ts`.
 *
 * - **Disiapkan** = satu baris `kiriman_kandidat` DISIAPKAN_WA jenis
 *   UNDANGAN_INTERVIEW saat jadwal disimpan lewat WhatsApp (atau "Kirim ulang
 *   undangan" lewat WhatsApp). Teksnya TIDAK disimpan.
 * - **Pesannya disusun saat "Siapkan pesan"** dari jadwal yang BERLAKU dan
 *   template Undangan interview yang aktif — jadwal yang diubah sesudah butir
 *   disiapkan ikut terbaca, tidak ada jam basi di pesan.
 * - **Keterangan baris "Undangan dibuka · WhatsApp" hanya saat dibuka**
 *   (`catatInterviewDibuka()`), tidak saat disiapkan.
 */

const SELECT_SESI = {
  interviewAt: true,
  interviewLocation: true,
  undanganSaluran: true,
  candidate: { select: { fullName: true, phone: true } },
  position: { select: { name: true, jabatan: true, posisi: true } },
  applications: { select: { id: true, applicantName: true, phone: true, positionApplied: true }, take: 1 },
} as const;

/**
 * Mencatat butir antrean untuk satu sesi. Mengembalikan null kalau sesinya tidak
 * punya lamaran (antrean menempel pada lamaran). `nomorTerbaca` false = butirnya
 * tersimpan tapi tidak ditawarkan antrean sampai nomornya dibetulkan.
 */
export async function siapkanAntreanInterview(
  sessionId: string,
  olehId: string,
): Promise<{ kirimanId: string | null; nomorTerbaca: boolean } | null> {
  const sesi = await prisma.testSession.findUnique({ where: { id: sessionId }, select: SELECT_SESI });
  const lamaran = sesi?.applications[0];
  if (!sesi || !lamaran) return null;
  const nomor = nomorKandidat(sesi);
  const kirimanId = await catatKiriman({
    applicationId: lamaran.id,
    jenis: 'UNDANGAN_INTERVIEW',
    saluran: 'WHATSAPP',
    tujuan: nomor,
    perihal: null,
    isi: '',
    status: StatusKiriman.DISIAPKAN_WA,
    olehId,
    testSessionId: sessionId,
  });
  return { kirimanId, nomorTerbaca: Boolean(nomor && bacaNomor(nomor).ok) };
}

/**
 * Teks pesan WhatsApp undangan interview untuk SATU butir, disusun di server
 * dari template aktif (acak, menghindari yang terakhir dibuka akun ini) dan
 * jadwal yang berlaku. Template yang tidak lolos `periksaTemplate()` (mis. nama
 * asli tes, K4) tidak dipakai.
 */
export async function pesanInterviewWa(sessionId: string, olehId: string): Promise<{ teks: string; judul: string }> {
  const sesi = await prisma.testSession.findUnique({ where: { id: sessionId }, select: SELECT_SESI });
  if (!sesi?.interviewAt) throw new KirimanError('Jadwal interviewnya belum diatur.');
  const lamaran = sesi.applications[0] ?? null;

  const namaTes = await namaTesDb();
  const semua = await prisma.templateWa.findMany({
    where: { jenis: 'UNDANGAN_INTERVIEW', aktif: true },
    orderBy: [{ urut: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, judul: true, isi: true },
  });
  const layak = semua.filter(
    (t) =>
      periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: t.judul, isi: t.isi }, { namaTesTambahan: namaTes, untukKirim: true })
        .length === 0,
  );
  if (layak.length === 0) {
    throw new KirimanError(
      'Belum ada template WhatsApp undangan interview yang aktif. Buat di Template pesan → Undangan interview.',
    );
  }
  // Rotasi: hindari judul yang terakhir dibuka akun ini, kalau ada pilihan lain.
  const terakhir = await prisma.kirimanKandidat.findFirst({
    where: { jenis: 'UNDANGAN_INTERVIEW', status: StatusKiriman.DIBUKA_WA, olehId },
    orderBy: { pada: 'desc' },
    select: { judulTemplate: true },
  });
  const calon = layak.length > 1 ? layak.filter((t) => t.judul !== terakhir?.judulTemplate) : layak;
  const t = calon[Math.floor(Math.random() * calon.length)];

  const form = lamaran
    ? await prisma.screeningSubmission.findFirst({
        where: { applicationId: lamaran.id, jenis: JenisTautan.FORM, tokenId: { not: null } },
        orderBy: { createdAt: 'desc' },
        select: { tokenId: true, status: true, expiresAt: true },
      })
    : null;
  // Yang sudah diisi tetap memakai link yang sama (keputusan pemilik 27 November
  // 2026), sama dengan surat email (`siapkanFormulir()`).
  const formulir = form?.tokenId ? { link: rebuildScreeningLink(form.tokenId), sampai: form.expiresAt } : null;

  const isian = dataUndanganInterview({
    nama: sesi.candidate?.fullName ?? lamaran?.applicantName ?? null,
    posisi: sebutanPosisi(sesi.position, lamaran?.positionApplied).teks,
    mulai: sesi.interviewAt,
    lokasi: sesi.interviewLocation,
    formulir,
  });
  return { teks: isiTemplate(t.isi, isian).teks, judul: t.judul };
}

/**
 * WhatsApp undangan interview DIBUKA — dari antrean maupun panel WA halaman
 * sesi. Mencatat `review_logs` dan saluran "Undangan dibuka · WhatsApp".
 * Saluran LUAR ("dikabari di luar aplikasi", formulir lewat WhatsApp) tidak
 * ditimpa: kandidat memang sudah dikabari di luar.
 */
export async function catatInterviewDibuka(args: {
  sessionId: string;
  olehId: string;
  nomor: string;
  judul: string;
}): Promise<void> {
  await prisma.reviewLog.create({
    data: {
      testSessionId: args.sessionId,
      reviewerId: args.olehId,
      action: ReviewAction.COMMENT,
      note: `WhatsApp undangan interview dibuka ke ${args.nomor} memakai template "${args.judul}". Terkirim atau tidaknya pesan tidak tercatat.`,
    },
  });
  const sesi = await prisma.testSession.findUnique({ where: { id: args.sessionId }, select: { undanganSaluran: true } });
  if (sesi?.undanganSaluran === 'LUAR') return;
  await prisma.testSession.update({
    where: { id: args.sessionId },
    data: { undanganSaluran: 'WHATSAPP', undanganPada: new Date() },
  });
}

/**
 * Panel WA di luar antrean (halaman sesi) membuka WhatsApp: butir antrean yang
 * masih menunggu untuk lamaran ini ikut gugur — ditulis satu baris DIBUKA_WA,
 * pola yang sama dengan antrean.
 */
export async function catatDibukaDiLuarAntrean(sessionId: string, olehId: string, judul: string): Promise<void> {
  const sesi = await prisma.testSession.findUnique({ where: { id: sessionId }, select: SELECT_SESI });
  const lamaran = sesi?.applications[0];
  if (!sesi || !lamaran) return;
  await catatKiriman({
    applicationId: lamaran.id,
    jenis: 'UNDANGAN_INTERVIEW',
    saluran: 'WHATSAPP',
    tujuan: nomorKandidat(sesi),
    perihal: null,
    isi: '',
    status: StatusKiriman.DIBUKA_WA,
    olehId,
    testSessionId: sessionId,
    judulTemplate: judul,
  });
}
