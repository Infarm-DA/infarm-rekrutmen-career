import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENGIRIM } from '@/lib/galat-klien';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { JenisSurat } from '@prisma/client';
import { ScreeningError } from '@/lib/screening-store';
import { terbitkanTautan } from '@/lib/screening-link';
import { muatSatu } from '@/lib/pengaturan-db';
import { kirimTautanScreening } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import { catatKiriman, jatahEmailHabis, KirimanError, statusDariHasil, templateUntuk } from '@/lib/kiriman';
import { sebutanPosisi } from '@/lib/lowongan';
import { isiTemplateKiriman } from '@/lib/template-kiriman';

export const dynamic = 'force-dynamic';
// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

/**
 * Menerbitkan tautan screening untuk satu pelamar.
 *
 * Yang dikembalikan memuat tautannya, dan itu **satu-satunya kali** tautan itu
 * bisa dibaca: yang tersimpan di database hanya sidiknya. Tautan tidak bisa
 * "ditampilkan ulang", hanya diterbitkan ulang — dan menerbitkan ulang
 * mematikan yang lama.
 *
 * **Pengirimannya dua saluran, dan bedanya tegas.** Lewat WhatsApp, aplikasi
 * tidak mengirim apa pun: tautannya diserahkan ke layar dan HRD yang menekan
 * kirim dari WhatsApp-nya sendiri. Lewat email (`kirimEmail: true`), aplikasi
 * memang mengirim — dan hanya itu yang bisa dijalankan massal, karena tombol
 * kirim WhatsApp selalu ditekan manusia.
 *
 * **Tautannya SAMA, bukan dua tautan.** Satu orang yang memegang dua tautan
 * berarti satu di antaranya pasti ada yang lupa dibuka, dan yang gugur karena
 * itu bukan orang yang tidak memenuhi syarat.
 */
const schema = z.object({
  applicationId: z.string().min(1).max(60).optional(),
  /** Tanpa = Pengaturan → Batas waktu (`linkAplikasi`). */
  validForDays: z.number().int().min(1).max(90).optional(),
  /**
   * Kirimkan tautannya lewat email sekalian.
   *
   * Bawaannya false: jalur WhatsApp yang sudah ada tidak boleh berubah perilaku
   * hanya karena kolom baru ditambahkan. Yang meminta pengiriman menyebutkannya.
   */
  kirimEmail: z.boolean().default(false),
  /**
   * Tautan ini membawa apa (29 Agustus 2026).
   *
   * Bawaannya `FORM` supaya pemanggil lama tidak berubah perilakunya. Yang
   * meminta tautan ujian menyebutkannya sendiri — dan sejak alurnya dipecah,
   * tautan `FORM` TIDAK lagi membawa ujian di dalamnya.
   */
  jenis: z.enum(['FORM', 'UJIAN']).default('FORM'),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENGIRIM }, { status: 400 });
  const body = parsed.data;

  try {
    // Data tujuan disalin dari lamarannya, bukan diketik ulang di layar: nomor
    // yang disalin tangan adalah cara paling mudah mengirim tautan satu orang
    // ke orang lain, dan kekeliruan itu tidak menimbulkan error di mana pun.
    let lamaran: {
      id: string;
      applicantName: string | null;
      applicantEmail: string;
      phone: string | null;
      positionId: string | null;
      positionApplied: string | null;
      position: { name: string; jabatan: string | null; posisi: string | null } | null;
    } | null = null;

    if (body.applicationId) {
      lamaran = await prisma.application.findUnique({
        where: { id: body.applicationId },
        select: {
          id: true,
          applicantName: true,
          applicantEmail: true,
          phone: true,
          positionId: true,
          positionApplied: true,
          // Hanya untuk satu kalimat sapaan pada suratnya. Isi formnya
          // sendiri ditentukan `positionId` di dalam terbitkanTautan().
          position: { select: { name: true, jabatan: true, posisi: true } },
        },
      });
      if (!lamaran) {
        return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
      }
    }

    const hasil = await terbitkanTautan({
      applicationId: lamaran?.id ?? null,
      positionId: lamaran?.positionId ?? null,
      nama: lamaran?.applicantName ?? null,
      email: lamaran?.applicantEmail ?? null,
      telepon: lamaran?.phone ?? null,
      validForDays: body.validForDays ?? (await muatSatu('BATAS_WAKTU')).linkAplikasi,
      olehId: user.id,
      jenis: body.jenis,
    });

    /**
     * Pengiriman lewat email, kalau diminta.
     *
     * Dijalankan SETELAH tautannya tersimpan, dan kegagalannya tidak
     * membatalkan apa pun — tautannya tetap dikembalikan ke layar supaya bisa
     * disalin dan dikirim lewat saluran lain. Kalau urutannya dibalik, tautan
     * yang sudah diterbitkan hilang begitu SMTP-nya bermasalah.
     *
     * Kegagalannya dicatat supaya muncul di "Surat belum terkirim". Itulah
     * gunanya `JenisSurat.TAUTAN_SCREENING`: tanpa nilai itu, kandidat yang
     * tautannya tidak sampai hanya menghilang.
     */
    let email = null;
    if (body.kirimEmail && lamaran?.applicantEmail) {
      // Satu penyusun sebutan posisi untuk tabel, jendela, dan surat (BUG-014).
      const posisi = sebutanPosisi(lamaran.position, lamaran.positionApplied).teks;
      /**
       * Tautan UJIAN (tes teknis) memakai template "Tes teknis" di Template
       * pesan (27 Oktober 2026) — sebelumnya selalu naskah prescreening kode.
       * `{{link}}` dibiarkan; `kirimTautanScreening()` yang memasangnya. Teks
       * yang berangkat dicatat, supaya "Kirim ulang" di Surat belum terkirim
       * mengirim bunyi yang sama.
       */
      const naskahUjian =
        body.jenis === 'UJIAN'
          ? await templateUntuk({ jenis: 'UJIAN', saluran: 'EMAIL', tahap: null, positionId: null }).then((t) => {
              const data = {
                nama: lamaran!.applicantName,
                posisi,
                tenggat: new Intl.DateTimeFormat('id-ID', {
                  dateStyle: 'full',
                  timeStyle: 'short',
                  timeZone: 'Asia/Jakarta',
                }).format(hasil.expiresAt),
              };
              return {
                perihal: isiTemplateKiriman(t.perihal ?? 'Formulir prescreening Infarm', data).teks,
                teks: isiTemplateKiriman(t.isi, data).teks,
              };
            })
          : null;
      // Jatah habis: tautannya tetap terbit dan suratnya menunggu di "Surat belum
      // terkirim" (6 November 2026, keputusan pemilik — membalik BUG-014).
      email = (await jatahEmailHabis(lamaran.applicantName ?? lamaran.applicantEmail)) ?? await kirimTautanScreening({
        ke: lamaran.applicantEmail,
        nama: lamaran.applicantName,
        posisi,
        link: hasil.link,
        berlakuSampai: hasil.expiresAt,
        adaNaskah: hasil.naskahJudul !== null,
        naskah: naskahUjian,
      });
      if (naskahUjian) {
        await catatKiriman({
          applicationId: lamaran.id,
          jenis: 'UJIAN',
          saluran: 'EMAIL',
          tujuan: lamaran.applicantEmail,
          perihal: naskahUjian.perihal,
          isi: naskahUjian.teks,
          status: statusDariHasil(email),
          olehId: user.id,
          screeningId: hasil.id,
        });
      }
      await catatKirim({
        jenis: JenisSurat.TAUTAN_SCREENING,
        sasaranId: hasil.id,
        tujuan: lamaran.applicantEmail,
        hasil: email,
        applicationId: lamaran.id,
      });
    }

    return NextResponse.json({
      ok: true,
      id: hasil.id,
      link: hasil.link,
      expiresAt: hasil.expiresAt,
      /** null = tidak diminta dikirim lewat email. */
      email,
      /** Apa yang benar-benar dikirim: naskah mana, versi berapa, dan form apa
       *  saja. "Tautan terkirim" tanpa keterangan isinya tidak bisa diperiksa
       *  siapa pun — dan sejak paketnya per lowongan, isinya memang berbeda
       *  antar kandidat. */
      /** null = tautannya memang tanpa naskah, dan itu sah. */
      naskahJudul: hasil.naskahJudul,
      naskahVersi: hasil.naskahVersi,
      formJudul: hasil.formJudul,
      ujianJudul: hasil.ujianJudul,
      formDilewati: hasil.formDilewati,
      /** Nomor tujuan dikembalikan apa adanya — belum dirapikan jadi format
       *  internasional. Perapihan nomor beserta penanganan nomor yang tidak
       *  terbaca ikut pekerjaan tombol WhatsApp, karena di sanalah akibatnya
       *  terasa: nomor yang ditebak berarti sesekali mengirim data kandidat ke
       *  orang asing. */
      telepon: lamaran?.phone ?? null,
    });
  } catch (error) {
    if (error instanceof ScreeningError || error instanceof KirimanError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
