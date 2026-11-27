import { JenisSurat, StatusKirim } from '@prisma/client';
import { SURAT_BUKAN_GANDA } from './ganda-saring';
import { sebabSuratGagal } from './sebab-surat';
import { prisma } from './prisma';
import { isiTesSesi } from './isi-tes-db';
import { env, readSmtpEnv } from './env';
import {
  type HasilJadwal,
  type HasilKirim,
  kirimJadwalInterview,
  penerimaInternalInterview,
  kirimPenolakan,
  kirimTautanScreening,
  kirimUndanganTest,
  kirimHasilKeUser,
} from './mailer';
import { reissueSessionLink, tandaiLinkBaruSampai, tandaiUndanganTerkirim } from './sessions';
import { tautanUntukKirimUlang } from './screening-link';
import { catatKiriman, jatahEmailHabis, statusDariHasil, teksEmailTerakhir } from './kiriman';
import { kirimUlangBerbunyiTesTeknis, naskahEmailTesTeknis } from './undangan-tes-teknis';
import { naskahUndanganTesEmail, PENANDA_LINK, PERIHAL_UNDANGAN_TES } from './naskah-undangan';
import { naskahPenolakan } from './template-kiriman';
import { emailKandidat, tujuanKirimUlang } from './profil-kandidat';
import { sebutanPosisi } from './lowongan';
import { bekukanSesudahTerkirim, tautanHasilUntukKirimUlang } from './hasil-link';
import { BAGIAN_INTERVIEW, LABEL_BAGIAN, PERINGATAN_IPSATIF } from './hasil-user';
import { rebuildResultLink } from './hasil-token';
import { isiNaskahInterview, naskahEmailInterview, PESAN_TEMPLATE_EMAIL_BELUM } from './naskah-interview';

/**
 * Catatan pengiriman surat, dan pengiriman ulangnya.
 *
 * Sebelum ini, kegagalan kirim hanya muncul sekali di layar lalu hilang. Pada
 * 100 undangan sekali jalan, kandidat yang suratnya tidak sampai tidak akan
 * mengeluh — dia hanya menghilang, dan dari layar tidak ada bedanya dengan
 * orang yang menerima surat lalu memilih diam.
 *
 * Modul ini menjawab satu pertanyaan saja: **siapa yang sampai sekarang belum
 * menerima suratnya**, dan menyediakan cara mengulanginya.
 */

export class PengirimanError extends Error {}

/**
 * Penanda satu tujuan pengiriman.
 *
 * Bukan sekadar penggabungan teks: inilah yang membuat percobaan kedua menimpa
 * baris yang sama alih-alih menumpuk. Karena itu sasarannya harus yang tidak
 * berubah — id sesi atau id lamaran, bukan alamat email yang bisa dibetulkan
 * HRD di tengah jalan.
 */
export function kunciSurat(jenis: JenisSurat, sasaranId: string): string {
  return `${jenis}:${sasaranId}`;
}

/**
 * Membaca kembali sasaran dari kuncinya.
 *
 * Sasarannya tidak disimpan sebagai kolom tersendiri — ia bagian dari `kunci`,
 * dan itu memang bentuk yang membuat pengiriman ulang menimpa baris yang sama
 * alih-alih menumpuk. Yang perlu dijaga: jenisnya dipotong dari DEPAN, bukan
 * dipecah pada tanda titik dua, karena id cuid bisa saja memuatnya.
 */
export function sasaranDariKunci(jenis: JenisSurat, kunci: string): string | null {
  const awalan = `${jenis}:`;
  return kunci.startsWith(awalan) ? kunci.slice(awalan.length) : null;
}

/**
 * Mencatat hasil satu percobaan kirim.
 *
 * TIDAK PERNAH MELEMPAR. Dipanggil tepat setelah pengiriman, di jalur yang
 * kegagalannya sudah sengaja tidak boleh menggagalkan tindakan HRD — kalau
 * pencatatannya sendiri yang meledak, keputusan yang sudah diambil manusia ikut
 * batal, dan itu jauh lebih buruk daripada satu baris catatan yang hilang.
 */
export async function catatKirim(args: {
  jenis: JenisSurat;
  sasaranId: string;
  tujuan: string;
  hasil: HasilKirim;
  testSessionId?: string | null;
  applicationId?: string | null;
}): Promise<void> {
  const { jenis, tujuan, hasil } = args;
  const kunci = kunciSurat(jenis, args.sasaranId);
  const sekarang = new Date();

  const berhasil = hasil.terkirim;
  const isi = {
    jenis,
    tujuan,
    status: berhasil ? StatusKirim.TERKIRIM : StatusKirim.GAGAL,
    alasan: berhasil ? null : hasil.alasan,
    sebab: berhasil ? null : hasil.sebab,
    testSessionId: args.testSessionId ?? null,
    applicationId: args.applicationId ?? null,
    terakhirDicoba: sekarang,
  };

  try {
    await prisma.mailDelivery.upsert({
      where: { kunci },
      create: { kunci, ...isi, percobaan: 1, terkirimPada: berhasil ? sekarang : null },
      update: {
        ...isi,
        percobaan: { increment: 1 },
        // Waktu berhasil hanya ditulis saat benar-benar berhasil. Percobaan
        // gagal berikutnya tidak boleh menghapus jejak keberhasilan sebelumnya.
        ...(berhasil ? { terkirimPada: sekarang } : {}),
      },
    });
  } catch (error) {
    console.error('[pengiriman] gagal mencatat hasil kirim:', error);
  }
}

/**
 * Mencatat surat internal jadwal interview, SATU BARIS PER PENERIMA (H7c,
 * temuan P12) — kuncinya `JADWAL_INTERVIEW_INTERNAL:<sesi>:<email>`, jadi
 * "Kirim ulang" satu baris hanya mengirim ke alamat itu.
 *
 * Baris LAMA berkunci sesi saja (sebelum 21 Oktober 2026, satu pesan untuk
 * semua tamu) ikut diperbarui dengan hasil gabungannya kalau masih ada —
 * kalau tidak, baris gagal lama tertinggal di "Surat belum terkirim" padahal
 * jadwalnya sudah terkirim ulang ke semua orang.
 */
export async function catatInternalInterview(
  sessionId: string,
  hasil: HasilJadwal,
  /** False = yang dikirim cuma sebagian tamu; baris lama gabungan tidak disentuh. */
  perbaruiBarisLama = true,
): Promise<void> {
  for (const p of hasil.internalPer) {
    await catatKirim({
      jenis: JenisSurat.JADWAL_INTERVIEW_INTERNAL,
      sasaranId: `${sessionId}:${p.ke}`,
      tujuan: p.ke,
      hasil: p.hasil,
      testSessionId: sessionId,
    });
  }
  if (!hasil.internal || !perbaruiBarisLama) return;
  const lama = await prisma.mailDelivery
    .findUnique({
      where: { kunci: `${JenisSurat.JADWAL_INTERVIEW_INTERNAL}:${sessionId}` },
      select: { id: true, tujuan: true },
    })
    .catch(() => null);
  if (lama) {
    await catatKirim({
      jenis: JenisSurat.JADWAL_INTERVIEW_INTERNAL,
      sasaranId: sessionId,
      tujuan: lama.tujuan,
      hasil: hasil.internal,
      testSessionId: sessionId,
    });
  }
}

/**
 * Surat yang sampai sekarang belum sampai ke tujuannya.
 *
 * Sengaja tanpa batas waktu: kegagalan dari minggu lalu yang belum dibereskan
 * sama pentingnya dengan yang tadi pagi. Yang membuat baris hilang dari daftar
 * ini hanya satu hal — pengiriman yang akhirnya berhasil.
 */
export function daftarGagal() {
  return prisma.mailDelivery.findMany({
    // Jenisnya disebut dari enum yang dikenal kode ini: sesudah rollback rilis 2, satu baris
    // jenis baru (PEMBATALAN_INTERVIEW) mematikan seluruh halaman ini kalau ikut terbaca.
    where: { status: StatusKirim.GAGAL, jenis: { in: Object.values(JenisSurat) }, ...SURAT_BUKAN_GANDA },
    orderBy: { terakhirDicoba: 'desc' },
    include: {
      testSession: {
        select: {
          id: true,
          status: true,
          expiresAt: true,
          hiringDecision: true,
          interviewAt: true,
          interviewMinutes: true,
          interviewLocation: true,
          interviewHost: true,
          interviewNote: true,
          interviewGuests: true,
          interviewUid: true,
          interviewRevision: true,
          invitedEmail: true,
          candidate: { select: { fullName: true, email: true, phone: true, positionApplied: true } },
          attempts: {
            orderBy: { sequence: 'asc' },
            select: { testDefinition: { select: { name: true } } },
          },
        },
      },
      application: {
        select: {
          id: true,
          applicantName: true,
          applicantEmail: true,
          positionApplied: true,
          // Untuk `tujuanKirimUlang()` — alamat yang benar-benar akan dipakai.
          testSession: { select: { invitedEmail: true, candidate: { select: { email: true } } } },
        },
      },
    },
  });
}

export type BarisGagal = Awaited<ReturnType<typeof daftarGagal>>[number];

export type HasilUlang = {
  hasil: HasilKirim;
  /**
   * T006: link baru sudah terbit tapi suratnya gagal. Linknya TIDAK dikirim ke
   * layar — link tes adalah kunci; HRD mengirimnya dari tab Psikotes ("Kirim link
   * baru" / Salin link yang tercatat).
   */
  linkBaruGagal?: boolean;
  catatan: string;
};

/**
 * Mengirim ulang satu surat yang gagal.
 *
 * PERLU DIKETAHUI SOAL UNDANGAN TES: isinya tidak bisa disusun ulang apa
 * adanya, karena tanda tangan link tidak pernah disimpan — itu disengaja sejak
 * awal supaya bocornya isi database tidak cukup untuk menyusun link yang sah.
 * Jadi "kirim ulang undangan" sebenarnya MENERBITKAN LINK BARU dan mematikan
 * yang lama.
 *
 * Untuk kasus ini justru aman: yang tercatat gagal berarti kandidat tidak
 * pernah memegang linknya. Tetapi layar wajib mengatakannya terang-terangan,
 * bukan berpura-pura mengulang kiriman yang sama.
 */
export async function kirimUlang(deliveryId: string, olehId: string | null = null): Promise<HasilUlang> {
  const baris = await prisma.mailDelivery.findUnique({
    where: { id: deliveryId },
    include: {
      testSession: {
        include: {
          candidate: true,
          // Sebutan lowongannya, untuk naskah undangan yang sejak 14 September
          // 2026 menyebut posisi alih-alih daftar nama tes.
          position: { select: { name: true, jabatan: true, posisi: true } },
          attempts: {
            orderBy: { sequence: 'asc' },
            include: { testDefinition: { select: { name: true } } },
          },
        },
      },
      application: {
        include: { testSession: { select: { invitedEmail: true, candidate: { select: { email: true } } } } },
      },
    },
  });
  if (!baris) throw new PengirimanError('Catatan pengiriman tidak ditemukan.');
  if (baris.status === StatusKirim.TERKIRIM) {
    throw new PengirimanError('Surat ini sudah terkirim. Tidak perlu diulang.');
  }

  const sesi = baris.testSession;
  const lamaran = baris.application;
  // Alamat TERKINI, bukan alamat yang dulu gagal (hotfix T001). Halaman Surat
  // belum terkirim menampilkan hasil fungsi yang sama.
  const ke = tujuanKirimUlang(baris);

  // Jatah habis: tidak ada yang dicoba — termasuk menerbitkan link baru, yang
  // mematikan link lama. Barisnya tetap di daftar sampai berhasil.
  const jatah = await jatahEmailHabis(sesi?.candidate?.fullName ?? lamaran?.applicantName ?? baris.tujuan);
  if (jatah) throw new PengirimanError(jatah.alasan);

  switch (baris.jenis) {
    case JenisSurat.UNDANGAN_TEST: {
      if (!sesi) throw new PengirimanError('Sesi test-nya sudah tidak ada.');

      // Melempar SessionActionError kalau sesinya dibatalkan atau sudah selesai.
      // Dibiarkan naik: keduanya berarti undangan ini memang tidak boleh dikirim.
      const terbit = await reissueSessionLink(sesi.id, olehId);

      // Sesi gabung yang tinggal TES TEKNIS (24 November 2026): bunyinya template
      // "Tes teknis", sama dengan jendela kirim dan "Kirim ulang undangan".
      const tesTeknisSaja = await kirimUlangBerbunyiTesTeknis(sesi.id);
      const naskahTT = tesTeknisSaja
        ? await naskahEmailTesTeknis({
            applicationId: lamaran?.id ?? null,
            sesiId: sesi.id,
            nama: sesi.candidate?.fullName ?? lamaran?.applicantName ?? null,
            posisi: sebutanPosisi(sesi.position, lamaran?.positionApplied).teks,
            tenggat: terbit.expiresAt,
          })
        : null;
      // Teks yang dulu DITINJAU HRD di jendela kirim (20 Oktober 2026), kalau
      // tercatat — surat ulang tidak boleh berbunyi lain dari yang disetujui.
      const dulu =
        naskahTT ??
        (lamaran ? await teksEmailTerakhir({ applicationId: lamaran.id, jenis: 'PSIKOTES', testSessionId: sesi.id }) : null);
      const hasil = await kirimUndanganTest({
        ke,
        nama: sesi.candidate?.fullName ?? null,
        link: terbit.link,
        posisi: sebutanPosisi(sesi.position, lamaran?.positionApplied).teks,
        // `teks`, bukan `pesan` (galat lama, ditemukan Tahap 8): dulu teks yang ditinjau
        // HRD diam-diam tidak dipakai dan surat ulang selalu naskah bawaan kode.
        ...(dulu ? { teks: dulu.isi, perihal: dulu.perihal } : {}),
        isiTes: await isiTesSesi(sesi.id),
      });

      // Masa berlaku baru mulai berjalan sekarang — sama seperti pengiriman
      // pertama. Hanya berlaku sekali; kalau dulu sudah pernah sampai, tidak
      // ada yang bergeser.
      const berlaku = hasil.terkirim ? await tandaiUndanganTerkirim(sesi.id) : null;
      if (hasil.terkirim) await tandaiLinkBaruSampai(sesi.id);

      await catatKirim({
        jenis: baris.jenis,
        sasaranId: sesi.id,
        tujuan: ke,
        hasil,
        testSessionId: sesi.id,
        applicationId: lamaran?.id ?? null,
      });
      // D3 (audit 18 November 2026): surat pertama yang tidak meninggalkan teks
      // (jalur lama) — naskah bawaan yang barusan berangkat dicatat, supaya kirim
      // ulang berikutnya dan riwayat kiriman membaca bunyi yang sama.
      if (lamaran && !dulu) {
        const tes = await isiTesSesi(sesi.id);
        await catatKiriman({
          applicationId: lamaran.id,
          jenis: 'PSIKOTES',
          saluran: 'EMAIL',
          tujuan: ke,
          perihal: PERIHAL_UNDANGAN_TES,
          isi: naskahUndanganTesEmail({
            nama: sesi.candidate?.fullName ?? null,
            posisi: sebutanPosisi(sesi.position, lamaran.positionApplied).teks,
            tautan: PENANDA_LINK,
            isiTes: tes.isi_tes,
            aturanWaktu: tes.aturan_waktu,
          }),
          status: statusDariHasil(hasil),
          olehId,
          testSessionId: sesi.id,
        });
      }

      return {
        hasil,
        linkBaruGagal: hasil.terkirim ? undefined : true,
        catatan: hasil.terkirim
          ? `Link baru dibuat dan undangan dikirim ulang ke ${ke}` +
            (berlaku ? `, berlaku sampai ${fmt(berlaku)}` : '') +
            '. Link lama tidak berlaku lagi.'
          : `Link baru dibuat, tapi undangan tetap gagal terkirim ke ${ke}: ${sebabSuratGagal(hasil.alasan, hasil.sebab).ringkas}`,
      };
    }

    /**
     * Tautan form screening.
     *
     * Dikirim ULANG apa adanya — tautan yang sama, bukan tautan baru. Ini
     * berbeda dari undangan tes di atas, dan bedanya beralasan: tanda tangan
     * link tes memang tidak pernah disimpan, sedangkan tautan screening bisa
     * disusun ulang dari barisnya. Menerbitkan tautan baru di sini justru
     * merugikan — kalau ternyata yang pertama sampai juga, orangnya memegang
     * dua tautan dan yang satu pasti ada yang lupa dibuka.
     */
    case JenisSurat.TAUTAN_SCREENING: {
      const sasaranId = sasaranDariKunci(baris.jenis, baris.kunci);
      const tautan = sasaranId ? await tautanUntukKirimUlang(sasaranId) : null;
      if (!sasaranId || !tautan) {
        throw new PengirimanError(
          'Link screening-nya sudah tidak ada. Buat link baru dari halaman Progress rekrutmen.',
        );
      }

      // Tautan ujian (tes teknis) dicatat sebagai jenis UJIAN sejak 27 Oktober
      // 2026 — `screeningId` yang sama memisahkan keduanya.
      const dulu = lamaran
        ? ((await teksEmailTerakhir({ applicationId: lamaran.id, jenis: 'PRESCREENING', screeningId: sasaranId })) ??
          (await teksEmailTerakhir({ applicationId: lamaran.id, jenis: 'UJIAN', screeningId: sasaranId })))
        : null;
      const hasil = await kirimTautanScreening({
        ke,
        nama: tautan.nama,
        posisi: tautan.posisi,
        link: tautan.link,
        berlakuSampai: tautan.berlakuSampai,
        adaNaskah: tautan.adaNaskah,
        naskah: dulu ? { perihal: dulu.perihal, teks: dulu.isi } : null,
      });

      await catatKirim({
        jenis: baris.jenis,
        sasaranId,
        tujuan: ke,
        hasil,
        applicationId: lamaran?.id ?? null,
      });
      return { hasil, catatan: pesanUmum(hasil, ke) };
    }

    /**
     * Hasil tes untuk user departemen pengguna.
     *
     * Tautannya DISUSUN ULANG dari tokenId yang tersimpan, bukan diterbitkan
     * baru — pola yang sama dengan TAUTAN_SCREENING, dan sebabnya sama:
     * tanda tangannya HMAC atas tokenId, jadi server bisa menyusunnya kembali.
     * Menerbitkan tautan baru justru merugikan di sini, karena kalau surat
     * pertama ternyata sampai juga, user memegang dua tautan.
     */
    case JenisSurat.HASIL_KE_USER: {
      const sasaranId = sasaranDariKunci(baris.jenis, baris.kunci);
      const tautan = sasaranId ? await tautanHasilUntukKirimUlang(sasaranId) : null;
      if (!sasaranId || !tautan) {
        throw new PengirimanError(
          'Link hasilnya sudah tidak ada. Kirim ulang dari tab Psikotes atau Tes teknis.',
        );
      }
      if (tautan.ditolak) throw new PengirimanError(tautan.ditolak);
      if (tautan.bagian.length === 0) {
        throw new PengirimanError(
          'Belum ada hasil yang bisa dikirim lewat link ini. Psikotesnya belum dihitung dan ujiannya belum dijawab.',
        );
      }

      const hasil = await kirimHasilKeUser({
        ke: baris.tujuan,
        nama: tautan.nama,
        namaKandidat: tautan.namaKandidat,
        posisi: tautan.posisi,
        link: tautan.link,
        berlakuSampai: tautan.berlakuSampai,
        ikutProses: tautan.ikutProses,
        bagian: tautan.bagian.map((b) => LABEL_BAGIAN[b]),
        /**
         * Kosong dengan sengaja: ini kiriman ULANG dari surat yang gagal, jadi
         * user belum pernah menerima apa pun. Menyebutnya "ada hasil tambahan"
         * mengacu pada surat yang tidak pernah sampai.
         */
        bagianBaru: [],
        peringatan: PERINGATAN_IPSATIF,
      });

      await catatKirim({
        jenis: baris.jenis,
        sasaranId,
        tujuan: baris.tujuan,
        hasil,
        testSessionId: tautan.testSessionId,
      });
      // Yang barusan sampai ke user dibekukan, sama dengan jalur kirim biasa.
      if (hasil.terkirim) await bekukanSesudahTerkirim(sasaranId, tautan.testSessionId, tautan.bagian);
      return { hasil, catatan: pesanUmum(hasil, baris.tujuan) };
    }

    case JenisSurat.PENOLAKAN_SCREENING: {
      if (!lamaran) throw new PengirimanError('Lamarannya sudah tidak ada.');
      const dulu = await teksEmailTerakhir({ applicationId: lamaran.id, jenis: 'PENOLAKAN' });
      const hasil = await kirimPenolakan({
        ke,
        nama: lamaran.applicantName,
        naskah: dulu ? { perihal: dulu.perihal, teks: dulu.isi } : null,
      });
      await catatKirim({
        jenis: baris.jenis,
        sasaranId: lamaran.id,
        tujuan: ke,
        hasil,
        applicationId: lamaran.id,
      });
      // D3: naskah bawaan yang berangkat dicatat kalau belum ada teks lama.
      if (!dulu) await catatPenolakanBawaan(lamaran.id, ke, lamaran.applicantName, hasil, olehId, null);
      return { hasil, catatan: pesanUmum(hasil, ke) };
    }

    case JenisSurat.PENOLAKAN_TEST: {
      if (!sesi) throw new PengirimanError('Sesi test-nya sudah tidak ada.');
      const hasil = await kirimPenolakan({
        ke,
        nama: sesi.candidate?.fullName ?? null,
      });
      // D3 (20 November 2026): baris PENOLAKAN_TEST lama tidak membawa
      // applicationId, jadi kirim ulangnya tidak tercatat di kiriman_kandidat —
      // dan catatKirim tanpa applicationId menghapus jejaknya lagi pada
      // percobaan berikutnya. Lamarannya dicari lewat sesinya.
      const lamaranTes =
        lamaran ?? (await prisma.application.findFirst({ where: { testSessionId: sesi.id }, select: { id: true } }));
      await catatKirim({
        jenis: baris.jenis,
        sasaranId: sesi.id,
        tujuan: ke,
        hasil,
        testSessionId: sesi.id,
        ...(lamaranTes ? { applicationId: lamaranTes.id } : {}),
      });
      if (lamaranTes) await catatPenolakanBawaan(lamaranTes.id, ke, sesi.candidate?.fullName ?? null, hasil, olehId, sesi.id);
      return { hasil, catatan: pesanUmum(hasil, ke) };
    }

    case JenisSurat.JADWAL_INTERVIEW:
    case JenisSurat.JADWAL_INTERVIEW_INTERNAL: {
      if (!sesi) throw new PengirimanError('Sesi test-nya sudah tidak ada.');
      if (!sesi.interviewAt || !sesi.interviewUid) {
        throw new PengirimanError('Jadwal interviewnya sudah dihapus atau belum pernah diatur.');
      }

      const keKandidat = emailKandidat(sesi);
      const internal = baris.jenis === JenisSurat.JADWAL_INTERVIEW_INTERNAL;

      // Yang dikirim ulang HANYA surat milik baris yang diklik (H7c): baris
      // kandidat → surat kandidat; baris internal → alamat baris itu saja
      // (baris lama berisi semua tamu → semua tamu, satu pesan per penerima).
      // Dulu keduanya selalu disusun ulang, jadi kandidat menerima undangan
      // dobel setiap kali surat pewawancara yang gagal dikirim ulang. Berkas
      // kalendernya tetap SAMA — peserta disusun dari seluruh daftar tamu oleh
      // `penerimaInternalInterview()`, penyusun yang sama dengan pengiriman
      // pertama — jadi daftar peserta tidak berbeda antar penerima.
      /**
       * Sesi TANPA TES (langsung dari Lolos CV, 22 September 2026) mengabari
       * kandidatnya lewat WhatsApp; email kandidat hanya ikut kalau dulu memang
       * dipilih. Pengiriman ulang tidak boleh diam-diam menambahkannya — aturan
       * yang sama dengan `kirimUndanganInterview()`.
       */
      const jumlahTes = await prisma.testAttempt.count({ where: { testSessionId: sesi.id } });
      const kirimKeKandidat =
        jumlahTes > 0 ||
        (await prisma.mailDelivery.count({
          where: { jenis: JenisSurat.JADWAL_INTERVIEW, testSessionId: sesi.id },
        })) > 0;
      // Baris surat interview menyimpan testSessionId, belum tentu lamarannya —
      // nama & nomor kandidat tanpa psikotes dibaca dari lamaran sesinya.
      const lamaranSesi = await prisma.application.findFirst({
        where: { testSessionId: sesi.id },
        select: { applicantName: true, applicantEmail: true, phone: true, positionApplied: true },
      });
      if (!internal && !keKandidat && kirimKeKandidat) {
        throw new PengirimanError('Kandidat tidak punya alamat email.');
      }

      /**
       * Form kandidat ikut lagi pada pengiriman ulang (29 Agustus 2026).
       *
       * Tanpa ini, undangan yang gagal lalu dikirim ulang berangkat **tanpa
       * tautan formnya** — padahal formnya sudah terbit dan masa berlakunya
       * sudah mulai berjalan. Tidak ada error yang muncul; kandidat cuma
       * menerima undangan yang tidak menyebutkan form apa pun, lalu datang
       * wawancara tanpa data dirinya pernah terisi. Terjadi 29 Agustus 2026,
       * ditemukan HRD dari isi surat yang diterima kandidat.
       *
       * Bisa disusun ulang karena tanda tangan tautan screening adalah HMAC
       * atas `tokenId` yang tersimpan — berbeda dari link tes, yang tanda
       * tangannya memang tidak pernah disimpan. Jadi yang dikirim ulang
       * **tautan yang sama**, bukan tautan baru: menerbitkan yang baru akan
       * mematikan yang lama, dan kandidat yang terlanjur membuka tautan dari
       * surat pertama menemukan halaman mati.
       *
       * Tautan yang SUDAH dijawab ikut juga (keputusan pemilik 27 November
       * 2026), sama dengan `siapkanFormulir()`: undangan interview selalu
       * memuat link formulirnya; yang sudah dijawab membuka "Jawaban sudah
       * terkirim".
       */
      const barisForm = await prisma.screeningSubmission.findFirst({
        // Dicari lewat lamaran yang menempel pada sesi ini, bukan lewat
        // `lamaran` di atas: baris surat undangan interview menyimpan
        // `testSessionId`, dan belum tentu ikut membawa lamarannya.
        where: {
          application: { testSessionId: sesi.id },
          jenis: 'FORM',
          tokenId: { not: null },
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });
      const formKirim = barisForm ? await tautanUntukKirimUlang(barisForm.id) : null;

      const ke = keKandidat ?? lamaranSesi?.applicantEmail ?? '';
      const tembusan = penerimaInternalInterview(sesi.interviewGuests, readSmtpEnv()?.SMTP_FROM_EMAIL, ke);
      // Baris internal berformat baru menyimpan SATU alamat (kunci
      // `…:<sesi>:<email>`); baris lama menyimpan seluruh tamu.
      const satuAlamat =
        internal && sasaranDariKunci(baris.jenis, baris.kunci) !== sesi.id ? baris.tujuan.toLowerCase().trim() : null;
      if (internal && tembusan.length === 0) {
        throw new PengirimanError('Tidak ada penerima internal untuk undangan ini.');
      }

      const nama = sesi.candidate?.fullName ?? lamaranSesi?.applicantName ?? null;
      const posisi = sebutanPosisi(sesi.position, sesi.candidate?.positionApplied ?? lamaranSesi?.positionApplied ?? null).teks;
      // Kirim ulang surat kandidat tanpa template email tersimpan DITOLAK
      // (keputusan HRD 26 Oktober 2026) — tidak ada bunyi cadangan lagi.
      const pembuka = internal ? null : await naskahEmailInterview();
      if (pembuka && !pembuka.siap) throw new PengirimanError(PESAN_TEMPLATE_EMAIL_BELUM);
      // Lembar Kandidat: kirim ulang memakai tautan penilai yang SUDAH ada —
      // tidak menerbitkan apa pun, dan tautan yang dicabut tidak disebut.
      const lembar = internal
        ? new Map(
            (
              await prisma.resultLink.findMany({
                where: { testSessionId: sesi.id, revokedAt: null, bagian: { has: BAGIAN_INTERVIEW } },
                select: { email: true, tokenId: true },
              })
            ).map((r) => [r.email.toLowerCase(), rebuildResultLink(r.tokenId)] as const),
          )
        : undefined;
      const hasilPenuh = await kirimJadwalInterview({
        lembar,
        ke,
        kirimKeKandidat,
        kirimSuratKandidat: !internal,
        // Surat kandidat dari template yang SAMA dengan pengiriman pertama
        // (26 Oktober 2026) — template yang berlaku sekarang.
        naskahKandidat: !pembuka
          ? null
          : isiNaskahInterview(pembuka, {
              nama,
              posisi,
              mulai: sesi.interviewAt,
              lokasi: sesi.interviewLocation,
            }),
        kirimInternal: internal,
        internalKe: satuAlamat ? [satuAlamat] : undefined,
        nama,
        telepon: sesi.candidate?.phone ?? lamaranSesi?.phone ?? null,
        tembusan: satuAlamat && !tembusan.includes(satuAlamat) ? [...tembusan, satuAlamat] : tembusan,
        mulai: sesi.interviewAt,
        menit: sesi.interviewMinutes,
        lokasi: sesi.interviewLocation,
        pewawancara: sesi.interviewHost,
        catatan: sesi.interviewNote,
        // Nama lowongan, bukan ketikan pelamar (H7c, temuan P11).
        posisi,
        tautanSesi: jumlahTes > 0 ? `${env.APP_BASE_URL}/hrd/sessions/${sesi.id}` : null,
        tautanForm: formKirim?.link ?? null,
        formSampai: formKirim?.berlakuSampai ?? null,
        uid: sesi.interviewUid,
        revisi: sesi.interviewRevision,
        perubahan: false,
      });

      if (hasilPenuh.kandidat && keKandidat) {
        await catatKirim({
          jenis: JenisSurat.JADWAL_INTERVIEW,
          sasaranId: sesi.id,
          tujuan: keKandidat,
          hasil: hasilPenuh.kandidat,
          testSessionId: sesi.id,
        });
      }
      if (internal) await catatInternalInterview(sesi.id, hasilPenuh, satuAlamat === null);

      const hasil = internal ? hasilPenuh.internal : hasilPenuh.kandidat;
      if (!hasil) throw new PengirimanError('Tidak ada penerima untuk undangan ini.');
      return { hasil, catatan: pesanUmum(hasil, internal ? baris.tujuan : ke) };
    }

    // Pembatalan kalender ke penilai (9j butir 11, Tahap 8): ke alamat baris
    // ini saja, revisi yang sama dengan pembatalan semula.
    case JenisSurat.PEMBATALAN_INTERVIEW: {
      if (!sesi) throw new PengirimanError('Sesi test-nya sudah tidak ada.');
      const { kirimUlangPembatalan } = await import('./pembatalan-interview');
      const hasil = await kirimUlangPembatalan(sesi.id, baris.tujuan);
      if (!hasil) throw new PengirimanError('Jadwal interviewnya sudah tidak ada. Tidak ada acara yang perlu dibatalkan.');
      return { hasil, catatan: pesanUmum(hasil, baris.tujuan) };
    }
  }
}

function pesanUmum(hasil: HasilKirim, tujuan: string): string {
  return hasil.terkirim
    ? `Surat dikirim ulang ke ${tujuan}.`
    : `Pengiriman ulang ke ${tujuan} tetap gagal: ${sebabSuratGagal(hasil.alasan, hasil.sebab).ringkas}`;
}

/** Server Vercel berjalan di UTC — zonanya wajib disebut. */
function fmt(d: Date) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

/**
 * D3 (audit 18 November 2026): surat penolakan yang dikirim ulang dengan naskah
 * BAWAAN (tidak ada teks lama tercatat) ikut dicatat di `kiriman_kandidat`.
 * Tidak pernah melempar — `catatKiriman()` sendiri menelan galatnya.
 */
async function catatPenolakanBawaan(
  applicationId: string,
  ke: string,
  nama: string | null,
  hasil: { terkirim: boolean; sebab?: string },
  olehId: string | null,
  testSessionId: string | null,
) {
  await catatKiriman({
    applicationId,
    jenis: 'PENOLAKAN',
    saluran: 'EMAIL',
    tujuan: ke,
    perihal: 'Pemberitahuan Hasil Seleksi — Infarm',
    isi: naskahPenolakan({ nama }),
    status: statusDariHasil(hasil),
    olehId,
    testSessionId,
  });
}
