import { JenisSurat, JenisTautan } from '@prisma/client';
import { prisma } from './prisma';
import { muatSatu } from './pengaturan-db';
import { env, readSmtpEnv } from './env';
import { kirimJadwalInterview, penerimaInternalInterview, type HasilJadwal } from './mailer';
import { catatKirim, catatInternalInterview } from './pengiriman';
import { sebutanPosisi } from './lowongan';
import { terbitkanTautan } from './screening-link';
import { siapkanLembarPenilai, tandaiLembarTerkirim } from './hasil-link';
import { rebuildScreeningLink } from './screening-token';
import { emailKandidat, nomorKandidat } from './profil-kandidat';
import { catatKiriman, jatahEmailHabis, statusDariHasil } from './kiriman';
import { pesanJatahHabis } from './template-kiriman';
import { isiNaskahInterview, naskahEmailInterview, PESAN_TEMPLATE_EMAIL_BELUM } from './naskah-interview';

/**
 * Mengirim undangan interview beserta form kandidatnya.
 *
 * **Dipisah dari penetapan jadwalnya (29 Agustus 2026), dan itu bukan sekadar
 * kerapian.** Sejak HRD bisa menjadwalkan banyak orang dulu lalu mengirim
 * undangannya sekaligus, ada dua pemanggil untuk pekerjaan yang sama:
 *
 *   SCHEDULE_INTERVIEW      -> menyimpan jadwal, lalu (opsional) mengirim
 *   KIRIM_UNDANGAN          -> mengirim jadwal yang SUDAH tersimpan
 *
 * Kalau bagian kirimnya disalin ke dua tempat, salinan sepanjang seratus baris
 * ini pasti menyimpang suatu hari — dan yang menyimpang di sini bukan tampilan
 * melainkan **isi surat yang diterima pelamar**: satu jalur menyertakan form
 * kandidat, satu lagi lupa, tanpa ada yang memutuskannya begitu.
 *
 * **Yang TIDAK dikerjakan di sini: menyentuh jadwalnya.** Nomor revisi undangan
 * kalender tidak dinaikkan, dan `interviewAt` tidak disentuh. Itu batas yang
 * memisahkannya dari `setJadwalInterview()`, yang memang menaikkan revisi tiap
 * kali dipanggil. Kalau pengiriman massal lewat sana, kandidat yang jadwalnya
 * tidak berubah sedikit pun akan menerima surat berjudul **"Perubahan Jadwal
 * Interview"** beserta acara kalender bernomor revisi baru — dan yang
 * membacanya akan mencari-cari apa yang berubah.
 */
export type HasilUndangan = {
  /** null = tidak ada yang dikirim; `alasan` menerangkan kenapa. */
  terkirim: boolean | null;
  /** Kalimat untuk `review_logs` — apa adanya, bukan ringkasan program. */
  catatan: string;
  /** Untuk dikembalikan ke layar; bentuknya sama dengan yang sudah dipakai. */
  email: unknown;
  emailInternal: unknown;
};

type SesiUntukFormulir = {
  candidate: { fullName: string | null; email: string | null; phone: string | null } | null;
  invitedEmail: string | null;
  applications: {
    id: string;
    positionId: string | null;
    applicantName: string | null;
    applicantEmail: string | null;
    phone: string | null;
  }[];
};

/**
 * Formulir data diri untuk undangan interview (Lembar Kandidat, Oktober 2026)
 * — SELALU ikut, dan **tidak pernah mematikan tautan yang sudah dipegang
 * kandidat**. Dulu setiap pengiriman menerbitkan tautan baru yang mematikan
 * yang lama; begitu formulir selalu ikut, itu berarti setiap "Ubah jadwal"
 * mematikan tautan yang sedang diisi kandidat.
 *
 *   sudah dijawab          → tautan yang SAMA tetap ikut, kalimat surat tidak
 *                            berubah (keputusan pemilik 27 November 2026);
 *                            halaman kandidat menulis "Jawaban sudah terkirim"
 *   belum, masih berlaku   → tautan yang SAMA, disusun ulang
 *   belum, kedaluwarsa     → tautan yang sama, masa berlakunya dimajukan
 *   belum pernah ada       → diterbitkan
 *
 * Kegagalan tidak membatalkan undangannya: jadwal sudah tersimpan, dan
 * suratnya tetap berangkat tanpa formulir dengan sebab yang dicatat.
 */
export async function siapkanFormulir(
  sesi: SesiUntukFormulir,
  validForDays: number,
  olehId: string,
): Promise<{ link: string | null; sampai: Date | null; catatan: string }> {
  const lamaran = sesi.applications[0] ?? null;
  if (!lamaran) {
    return { link: null, sampai: null, catatan: 'Formulir kandidat tidak dibuat: sesi ini tidak terhubung ke lamaran mana pun.' };
  }
  try {
    const lama = await prisma.screeningSubmission.findFirst({
      where: { applicationId: lamaran.id, jenis: JenisTautan.FORM, tokenId: { not: null } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, tokenId: true, status: true, expiresAt: true },
    });
    if (lama?.tokenId) {
      if (lama.status !== 'MENUNGGU') {
        // Masa berlakunya tidak dimajukan: `bukaTautan()` menolak tautan yang
        // sudah dijawab sebagai SUDAH_DIJAWAB sebelum tanggalnya dibaca.
        return {
          link: rebuildScreeningLink(lama.tokenId),
          sampai: lama.expiresAt,
          catatan: 'Formulir kandidat sudah diisi; link yang sama tetap disertakan.',
        };
      }
      let sampai = lama.expiresAt;
      if (sampai.getTime() <= Date.now()) {
        sampai = new Date(Date.now() + validForDays * 24 * 3600_000);
        await prisma.screeningSubmission.update({ where: { id: lama.id }, data: { expiresAt: sampai } });
      }
      return {
        link: rebuildScreeningLink(lama.tokenId),
        sampai,
        catatan: 'Formulir kandidat ikut, link yang sama dengan kiriman sebelumnya (belum diisi).',
      };
    }
    const baru = await terbitkanTautan({
      applicationId: lamaran.id,
      positionId: lamaran.positionId,
      nama: lamaran.applicantName,
      email: lamaran.applicantEmail,
      // Nomor yang dipakai sistem (`nomorKandidat()`), bukan kolom lamaran
      // apa adanya — formulir data diri menampilkannya untuk dikonfirmasi (K-K).
      telepon: nomorKandidat(sesi),
      validForDays,
      olehId,
      jenis: JenisTautan.FORM,
    });
    return {
      link: baru.link,
      sampai: baru.expiresAt,
      catatan: `Formulir kandidat dibuat bersama undangannya, berlaku ${validForDays} hari.`,
    };
  } catch (e) {
    return {
      link: null,
      sampai: null,
      catatan: `Formulir kandidat gagal dibuat: ${e instanceof Error ? e.message : 'sebabnya tidak terbaca'} Undangan interview tetap dikirim, tanpa form.`,
    };
  }
}

/**
 * Kandidat sesi ini sudah mengisi formulir data diri (tautan FORM terakhir
 * bukan MENUNGGU) — aturan yang sama dengan `siapkanFormulir()`. Dipakai
 * "Sudah dikabari di luar aplikasi": di sana satu-satunya yang dikirim aplikasi
 * adalah link formulir, jadi formulir yang sudah diisi berarti tidak ada yang
 * dikirim (review HRD 9 Desember 2026). Gagal membaca = dianggap belum diisi
 * (perilaku lama).
 */
export async function formulirDataDiriDiisi(sessionId: string): Promise<boolean> {
  try {
    const t = await prisma.screeningSubmission.findFirst({
      where: { jenis: JenisTautan.FORM, tokenId: { not: null }, application: { testSessionId: sessionId } },
      orderBy: { createdAt: 'desc' },
      select: { status: true },
    });
    return Boolean(t && t.status !== 'MENUNGGU');
  } catch {
    return false;
  }
}

export async function kirimUndanganInterview(args: {
  sessionId: string;
  olehId: string;
  /** Terbitkan form kandidat sekalian dan sertakan tautannya di surat yang sama. */
  sertakanForm: boolean;
  /** Tanpa = Pengaturan → Batas waktu (`formulir`). */
  formValidForDays?: number;
  /**
   * True kalau ini undangan yang DIPERBARUI, bukan yang pertama.
   *
   * Dibaca pemanggil dari `interviewSentAt` SEBELUM jadwalnya disimpan — di
   * sini sudah terlambat, karena jalur SCHEDULE_INTERVIEW menulis lebih dulu.
   */
  perubahan: boolean;
  /** T034: jadwal sebelum diubah — disebut di surat perubahan. Null = tidak disebut. */
  jadwalLama?: Date | null;
  /**
   * Kirim email ke kandidat? Tidak disebut = dibaca dari sesinya:
   *
   * - sesi ber-TES → ya, seperti sebelumnya;
   * - sesi TANPA TES (langsung dari Lolos CV, 22 September 2026) → hanya kalau
   *   kandidatnya pernah dikirimi email undangan interview. Jalur itu mengabari
   *   kandidat lewat WhatsApp; email kandidat cuma pilihan tambahan saat pertama
   *   dijadwalkan. Tanpa pembacaan ini, mengubah jadwal atau "Kirim undangan"
   *   massal diam-diam mengirim email ke kandidat yang tidak pernah memintanya.
   */
  kirimKeKandidat?: boolean;
  /**
   * False = surat internal (penilai & HRD) TIDAK dikirim — "Kirim ulang
   * undangan" hanya ke kandidat (keputusan pemilik 5 November 2026; ditemukan
   * uji E2E: jendelanya menjanjikan itu, servernya tetap mengirim ke penilai).
   */
  kirimInternal?: boolean;
}): Promise<HasilUndangan> {
  const sesi = await prisma.testSession.findUnique({
    where: { id: args.sessionId },
    select: {
      interviewAt: true,
      interviewMinutes: true,
      interviewLocation: true,
      interviewHost: true,
      interviewNote: true,
      interviewGuests: true,
      interviewUid: true,
      interviewRevision: true,
      invitedEmail: true,
      _count: { select: { attempts: true } },
      // Nama LOWONGAN, bukan ketikan pelamar (H7c, temuan P11). Select sempit:
      // berkas ini dipindai `cek:lowongan` — anggaran tidak boleh termuat.
      position: { select: { name: true, jabatan: true, posisi: true } },
      candidate: { select: { fullName: true, email: true, phone: true, positionApplied: true } },
      applications: {
        select: {
          id: true,
          positionApplied: true,
          positionId: true,
          applicantName: true,
          applicantEmail: true,
          phone: true,
        },
        take: 1,
      },
    },
  });

  if (!sesi) {
    return { terkirim: null, catatan: 'Sesi tidak ditemukan.', email: null, emailInternal: null };
  }

  // Jadwal dibaca dari BARISNYA, bukan diterima dari pemanggil. Kalau diterima,
  // pengiriman massal bisa mengirimkan jam yang berbeda dari yang tersimpan —
  // dan yang datang salah jam kandidatnya.
  if (!sesi.interviewAt || !sesi.interviewUid) {
    return {
      terkirim: null,
      catatan: 'Undangan tidak dikirim: jadwalnya belum diatur.',
      email: null,
      emailInternal: null,
    };
  }

  const tanpaTes = sesi._count.attempts === 0;
  const keKandidat =
    args.kirimKeKandidat ??
    (!tanpaTes ||
      (await prisma.mailDelivery.count({
        where: { jenis: JenisSurat.JADWAL_INTERVIEW, testSessionId: args.sessionId },
      })) > 0);

  const ke = emailKandidat(sesi) ?? sesi.applications[0]?.applicantEmail ?? null;
  if (!ke && keKandidat) {
    return {
      terkirim: null,
      catatan: 'Undangan tidak dikirim: kandidat tidak punya alamat email.',
      email: null,
      emailInternal: null,
    };
  }

  let catatan = '';

  /**
   * Form kandidat diterbitkan SEBELUM suratnya disusun.
   *
   * Urutannya begitu karena tautannya harus ikut di dalam surat itu — satu
   * tautan, satu surat. Kalau formnya diterbitkan sesudah, kandidat menerima
   * undangan yang tidak menyebut formnya, lalu formnya menggantung tanpa ada
   * yang pernah mengabarkannya.
   *
   * Kegagalannya **tidak** membatalkan apa pun: jadwalnya sudah tersimpan, dan
   * membatalkan pengiriman karena paket form lowongannya bermasalah berarti
   * kandidat kehilangan undangan karena hal yang tidak ada hubungannya. Yang
   * terjadi: suratnya tetap berangkat tanpa form, dan sebabnya disebutkan.
   */
  let formTautan: string | null = null;
  let formSampai: Date | null = null;

  if (args.sertakanForm) {
    const f = await siapkanFormulir(sesi, args.formValidForDays ?? (await muatSatu('BATAS_WAKTU')).formulir, args.olehId);
    formTautan = f.link;
    formSampai = f.sampai;
    catatan += ` ${f.catatan}`;
  }

  /**
   * Penerima surat internal: pewawancara yang tercatat, ditambah alamat
   * pengirim aplikasi sendiri.
   *
   * Alamat sendiri disertakan bukan sekadar sebagai arsip — ia ikut tercatat
   * sebagai peserta pada undangan kalendernya, sehingga jadwal yang sama muncul
   * di kalender kotak surat HRD. Tanpa itu, satu-satunya yang memegang
   * jadwalnya di kalender adalah kandidat.
   */
  const smtp = readSmtpEnv();
  // Kandidat sudah menerima suratnya sendiri; jangan sampai dobel. Penyusunnya
  // satu dengan "Kirim ulang" (`pengiriman.ts`).
  const tembusan = penerimaInternalInterview(sesi.interviewGuests, smtp?.SMTP_FROM_EMAIL, ke);

  // Tanpa kandidat dan tanpa penerima internal tidak ada yang bisa dikirimi.
  if (!keKandidat && tembusan.length === 0) {
    return {
      terkirim: null,
      catatan: 'Tidak ada email yang dikirim: tidak ada penerima internal, dan kandidat dikabari lewat WhatsApp.',
      email: null,
      emailInternal: null,
    };
  }

  const nama = sesi.candidate?.fullName ?? sesi.applications[0]?.applicantName ?? null;
  const posisi = sebutanPosisi(
    sesi.position,
    sesi.candidate?.positionApplied ?? sesi.applications[0]?.positionApplied ?? null,
  ).teks;

  /**
   * Badan surat kandidat dari TEMPLATE (26 Oktober 2026) — `naskahEmailInterview()`.
   * Jatah email per jam diperiksa lebih dulu (6 November 2026 — dulu surat kandidat
   * dilewati tanpa jejak, sehingga "Kirim ulang" terbaca berhasil). Yang melewatinya
   * tidak mengirim apa pun: jadwal tetap tersimpan, surat kandidat DAN penilai masuk
   * "Surat belum terkirim" per penerima. Surat penilai ikut memakan jatah (9j butir
   * 11), jadi ikut tertahan.
   */
  let sebabTanpaEmail: string | null = null;
  const adaPenerima = Boolean(keKandidat && ke) || (args.kirimInternal !== false && tembusan.length > 0);
  const jatah = adaPenerima ? await jatahEmailHabis(nama ?? ke ?? 'kandidat') : null;
  let naskahKandidat: { perihal: string; isi: string } | null = null;
  // Template email belum dibuat → surat kandidat tidak dikirim (keputusan HRD
  // 26 Oktober 2026), surat internal tetap. Jalur layar sudah menolaknya lebih
  // dulu; ini untuk "Kirim undangan" yang membaca sesi lama.
  const pembuka = keKandidat && ke ? await naskahEmailInterview() : null;
  if (pembuka && !pembuka.siap) {
    sebabTanpaEmail = pembuka.alasan ?? PESAN_TEMPLATE_EMAIL_BELUM;
  } else if (pembuka && !jatah) {
    naskahKandidat = isiNaskahInterview(pembuka, {
      nama,
      posisi,
      mulai: sesi.interviewAt,
      lokasi: sesi.interviewLocation,
    });
  }

  // Lembar Kandidat: tautan /u milik setiap penilai, dimuat di surat internalnya.
  const lembar = await siapkanLembarPenilai(args.sessionId, sesi.interviewGuests, args.olehId);

  const perPenilai =
    jatah && args.kirimInternal !== false
      ? tembusan.map((t) => ({ ke: t, hasil: { ...jatah, alasan: pesanJatahHabis(t, jatah.pukul) } }))
      : [];
  const hasil: HasilJadwal = jatah
    ? {
        kandidat: keKandidat && ke ? jatah : null,
        internal: perPenilai.length > 0 ? jatah : null,
        internalPer: perPenilai,
      }
    : await kirimJadwalInterview({
    ke: ke ?? '',
    kirimKeKandidat: keKandidat,
    ...(args.kirimInternal === false ? { kirimInternal: false } : {}),
    kirimSuratKandidat: sebabTanpaEmail ? false : undefined,
    naskahKandidat,
    // Kandidat tanpa psikotes belum pernah mengisi formulir data diri, jadi
    // namanya dibaca dari lamarannya.
    nama,
    telepon: sesi.candidate?.phone ?? sesi.applications[0]?.phone ?? null,
    tembusan,
    mulai: sesi.interviewAt,
    menit: sesi.interviewMinutes,
    lokasi: sesi.interviewLocation,
    pewawancara: sesi.interviewHost,
    catatan: sesi.interviewNote,
    // Sebutan yang sama dengan kolom Posisi di layar: nama lowongan kalau
    // sudah dipetakan, ketikan pelamar kalau belum (H7c, temuan P11).
    posisi,
    // Tautan "hasil tes kandidat" tidak berarti apa-apa untuk sesi tanpa tes.
    tautanSesi: tanpaTes ? null : `${env.APP_BASE_URL}/hrd/sessions/${args.sessionId}`,
    lembar: new Map([...lembar].map(([e, l]) => [e, l.url])),
    tautanForm: formTautan,
    formSampai,
    // Dipakai APA ADANYA — tidak dinaikkan. Lihat catatan di kepala berkas.
    uid: sesi.interviewUid,
    revisi: sesi.interviewRevision,
    perubahan: args.perubahan,
    jadwalLama: args.jadwalLama ?? null,
  });

  for (const p of hasil.internalPer) {
    const l = lembar.get(p.ke.toLowerCase());
    if (l && p.hasil.terkirim) await tandaiLembarTerkirim(args.sessionId, l);
  }

  // Ditandai terkirim kalau KANDIDAT menerimanya. Surat internal yang gagal
  // merepotkan, tapi tidak membuat kandidat kehilangan jadwalnya.
  // Saluran undangan (B4, 9j): email yang TERKIRIM ke kandidat tercatat EMAIL —
  // keterangan baris "Undangan terkirim · Email". Yang gagal tidak mencatat apa pun.
  if (hasil.kandidat?.terkirim) {
    const kini = new Date();
    await prisma.testSession.update({
      where: { id: args.sessionId },
      data: { interviewSentAt: kini, undanganSaluran: 'EMAIL', undanganPada: kini },
    });
  }

  const hasilKandidat = hasil.kandidat;
  if (hasilKandidat && ke) {
    await catatKirim({
      jenis: JenisSurat.JADWAL_INTERVIEW,
      sasaranId: args.sessionId,
      tujuan: ke,
      hasil: hasilKandidat,
      testSessionId: args.sessionId,
    });
    // Teks yang benar-benar berangkat, per kandidat — ikut jatah email per
    // jam dan riwayat kiriman (26 Oktober 2026).
    const lamaranId = sesi.applications[0]?.id;
    if (lamaranId && naskahKandidat && hasilKandidat) {
      await catatKiriman({
        applicationId: lamaranId,
        jenis: 'UNDANGAN_INTERVIEW',
        saluran: 'EMAIL',
        tujuan: ke,
        perihal: naskahKandidat.perihal,
        isi: naskahKandidat.isi,
        status: statusDariHasil(hasilKandidat),
        olehId: args.olehId,
        testSessionId: args.sessionId,
      });
    }
  }
  await catatInternalInterview(args.sessionId, hasil);

  catatan +=
    ' ' +
    (sebabTanpaEmail
      ? `Undangan email ke kandidat tidak dikirim: ${sebabTanpaEmail}`
      : !hasil.kandidat
      ? 'Kandidat tidak dikirimi email, dikabari lewat WhatsApp.'
      : hasil.kandidat.terkirim
        ? `Undangan dikirim ke ${ke}.`
        : `Undangan tidak terkirim ke ${ke}: ${hasil.kandidat.alasan}`);
  if (hasil.internal) {
    // Disebut per penerima (A8, 20 November 2026): dulu satu kegagalan membuat
    // kalimatnya berbunyi "tidak terkirim ke" SEMUA penerima, padahal yang lain
    // sudah menerima suratnya — dan riwayat inilah yang dibaca saat menelusuri.
    const per = hasil.internalPer;
    if (per.length === 0) {
      catatan +=
        ' ' +
        (hasil.internal.terkirim
          ? `Pemberitahuan internal dikirim ke ${tembusan.join(', ')}.`
          : `Pemberitahuan internal tidak terkirim ke ${tembusan.join(', ')}: ${hasil.internal.alasan}`);
    } else {
      const sampai = per.filter((p) => p.hasil.terkirim).map((p) => p.ke);
      const gagal = per.flatMap((p) => (p.hasil.terkirim ? [] : [`${p.ke} (${p.hasil.alasan})`]));
      if (sampai.length > 0) catatan += ` Pemberitahuan internal dikirim ke ${sampai.join(', ')}.`;
      if (gagal.length > 0) catatan += ` Pemberitahuan internal tidak terkirim ke ${gagal.join('; ')}.`;
    }
  }

  return {
    // Tanpa email kandidat, yang dilaporkan surat internalnya.
    terkirim: hasilKandidat ? hasilKandidat.terkirim : (hasil.internal?.terkirim ?? null),
    catatan: catatan.trim(),
    email: hasilKandidat,
    emailInternal: hasil.internal,
  };
}



/**
 * Mencatat saluran undangan interview (B4, 9j Tahap 5): `WHATSAPP` saat HRD
 * MEMBUKA WhatsApp untuk undangan ini (tidak pernah "terkirim" — aplikasi tidak
 * tahu tombol kirimnya ditekan), `LUAR` saat HRD menyatakan kandidat sudah
 * dikabari di luar aplikasi. `EMAIL` dicatat `kirimUndanganInterview()` hanya
 * kalau suratnya terkirim. Satu saluran terakhir — keterangan baris membacanya.
 */
export async function catatSaluranUndangan(sessionId: string, saluran: 'WHATSAPP' | 'LUAR'): Promise<void> {
  await prisma.testSession.update({
    where: { id: sessionId },
    data: { undanganSaluran: saluran, undanganPada: new Date() },
  });
}

/**
 * Apakah jadwal yang SEKARANG tersimpan pernah dikabarkan ke siapa pun — dasar
 * "perubahan jadwal" saat HRD menjadwalkan ulang (temuan 5.1, 18 November 2026).
 * `interviewSentAt` saja tidak cukup: ia hanya terisi kalau EMAIL kandidat
 * terkirim, jadi jadwal yang dikabarkan lewat WhatsApp atau di luar aplikasi —
 * dengan surat kalender ke penilai yang sudah berangkat — terbaca seperti
 * undangan baru, tanpa "Jadwal sebelumnya". Yang dihitung dikabarkan: email
 * kandidat terkirim, saluran undangan tercatat (WA dibuka / di luar aplikasi),
 * undangan WA kandidat sudah disiapkan di antrean, atau surat kalender penilai
 * pernah terkirim. "Simpan jadwalnya saja" tidak meninggalkan satu pun.
 */
export async function jadwalPernahDikabarkan(
  sessionId: string,
  sesi: { interviewAt: Date | null; interviewSentAt: Date | null; undanganSaluran: string | null } | null,
): Promise<boolean> {
  if (!sesi?.interviewAt) return false;
  if (sesi.interviewSentAt !== null || sesi.undanganSaluran !== null) return true;
  const [wa, internal] = await Promise.all([
    prisma.kirimanKandidat.count({ where: { testSessionId: sessionId, jenis: 'UNDANGAN_INTERVIEW', saluran: 'WHATSAPP' } }),
    prisma.mailDelivery.count({
      where: { testSessionId: sessionId, jenis: JenisSurat.JADWAL_INTERVIEW_INTERNAL, terkirimPada: { not: null } },
    }),
  ]);
  return wa > 0 || internal > 0;
}
