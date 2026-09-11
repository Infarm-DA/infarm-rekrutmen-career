import { ApplicationStatus, JenisTautan, Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { tahapLamaran, type LamaranUntukTab, type TabLamaran } from '@/lib/tahap';

/**
 * Menghitung angka tab TANPA memuat barisnya.
 *
 * Ini jawaban atas batas yang selalu bisa kena. Sampai sekarang angka tab
 * diturunkan dari baris yang benar-benar dimuat halaman, jadi halaman WAJIB
 * memuat semua orang hanya supaya angkanya benar — dan begitu jumlahnya
 * melewati batas pemuatan, orang yang tidak termuat hilang dari angka tanpa
 * satu pun error. 300 sudah kena (49 lamaran `NEW` hilang), 1000 akan kena,
 * 5000 juga.
 *
 * Yang dipisah di sini: **menghitung** dan **menampilkan**.
 *
 * | | Yang dibaca | Bebannya |
 * |---|---|---|
 * | menghitung | hanya kolom yang dibaca `tahapLamaran()` | belasan angka per orang, tidak pernah keluar dari server |
 * | menampilkan | baris utuh | hanya satu halaman |
 *
 * **Aturannya tetap SATU.** Tidak ada terjemahan `tahapLamaran()` ke SQL di
 * sini — yang dikerjakan database cuma mengambil kolomnya; yang memutuskan
 * tabnya tetap fungsi yang sama, yang sama pula dipakai menggambar tiap baris
 * dan diuji `npm run cek:tahap`. Aturan kedua dalam bentuk kueri pasti
 * menyimpang suatu hari, dan yang menyimpang muncul sebagai orang yang pindah
 * tab sendiri.
 *
 * **Kotak masuk TIDAK ikut di sini.** Lamaran tanpa sesi, tanpa tautan, dan
 * berstatus `NEW`/`IGNORED` sudah dihitung `groupBy` status di `page.tsx` —
 * jaminan yang dikunci `cek:tahap` membuat statusnya sudah cukup menentukan
 * tabnya. Itu bagian yang benar-benar tumbuh tanpa batas, dan menghitungnya
 * lewat `COUNT` sama murahnya untuk 500 maupun 500.000 baris.
 */

/**
 * Kolom yang dibaca — sengaja jauh lebih sedikit daripada `ISI_LAMARAN`.
 *
 * Tidak ada lampiran, tidak ada isi surat, tidak ada nama kandidat, tidak ada
 * kode test. Yang tinggal cuma yang benar-benar dibaca `tahapLamaran()`, dan
 * itulah yang membuat batas pemuatannya bisa dibuang: satu baris di sini
 * berukuran belasan angka, bukan satu lamaran utuh beserta CV-nya.
 */
const RINGKAS_CORONG = {
  id: true,
  status: true,
  positionId: true,
  screenings: {
    orderBy: { createdAt: 'desc' },
    take: 4,
    select: { jenis: true, status: true, expiresAt: true, hasilTinjauan: true },
  },
  testSession: {
    select: {
      status: true,
      hiringDecision: true,
      attempts: { select: { status: true } },
      interviewAt: true,
      interviewMinutes: true,
      progress: {
        select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true },
      },
    },
  },
} satisfies Prisma.ApplicationSelect;

/**
 * Sama persis dengan `SUDAH_MASUK_CORONG` di `page.tsx`, dan keduanya WAJIB
 * tetap sepadan: yang satu memuat barisnya, yang satu menghitungnya, dan kalau
 * berselisih maka angka tabnya berbeda dari isi tabelnya — persis keadaan yang
 * hendak dihilangkan seluruh berkas ini.
 *
 * Ditulis ulang di sini, bukan diimpor dari `page.tsx`, karena halaman itu
 * server component yang menarik puluhan modul lain; mengimpornya dari sini
 * membuat rantai impor melingkar. Pemeriksaan diri di layar yang menjaga
 * keduanya tetap sepadan — kalau suatu hari menyimpang, selisihnya muncul
 * sebagai kotak merah, bukan sebagai orang yang hilang diam-diam.
 */
const SUDAH_MASUK_CORONG = {
  OR: [
    { testSessionId: { not: null } },
    { screenings: { some: {} } },
    { status: { notIn: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] } },
  ],
} satisfies Prisma.ApplicationWhereInput;

/**
 * Seluruh baris corong, TANPA BATAS.
 *
 * Tidak ada `take` di sini, dan itu inti perubahannya. Yang membuatnya aman
 * bukan keyakinan bahwa jumlahnya kecil, melainkan ukuran barisnya: lihat
 * `RINGKAS_CORONG`.
 */
export async function bacaCorongRingkas() {
  return prisma.application.findMany({
    where: SUDAH_MASUK_CORONG,
    select: RINGKAS_CORONG,
  });
}

/** Angka per tab, seluruh tab ada — tab yang kosong berisi 0, bukan hilang. */
export type HitunganTab = Record<TabLamaran, number>;

export function hitunganKosong(): HitunganTab {
  return {
    BELUM_SCREENING: 0,
    LOLOS_CV: 0,
    PSIKOTES: 0,
    TES_TEKNIS: 0,
    INTERVIEW: 0,
    HASIL_INTERVIEW: 0,
    OFFERING: 0,
    BERGABUNG: 0,
    CADANGAN: 0,
    MENGUNDURKAN_DIRI: 0,
    TIDAK_LOLOS: 0,
  };
}

/**
 * Menjalankan `tahapLamaran()` atas baris ringkas, lalu menjumlahkannya per tab.
 *
 * Dipisah dari pembacaannya supaya bagian yang memutuskan tidak menyentuh
 * database sama sekali — bentuk yang sama dengan seluruh aturan lain di
 * aplikasi ini, dan yang membuatnya bisa diperiksa tanpa koneksi.
 *
 * `lowonganBerujian` diterima sebagai argumen, tidak dibaca sendiri: halaman
 * sudah memuat ringkasan lowongan untuk keperluan lain, dan kueri kedua untuk
 * daftar yang sama bisa menjawab berbeda kalau ada yang mengubah paketnya di
 * antara keduanya.
 */
export function hitungTabCorong(
  baris: Awaited<ReturnType<typeof bacaCorongRingkas>>,
  lowonganBerujian: Set<string>,
  sekarang: Date,
): HitunganTab {
  const hasil = hitunganKosong();

  for (const a of baris) {
    const tautanForm = a.screenings.find((s) => s.jenis === JenisTautan.FORM) ?? null;
    const tautanUjian = a.screenings.find((s) => s.jenis === JenisTautan.UJIAN) ?? null;

    const untukTab: LamaranUntukTab = {
      status: a.status,
      formKandidat: tautanForm
        ? {
            status: tautanForm.status,
            expiresAt: tautanForm.expiresAt,
            hasilTinjauan: tautanForm.hasilTinjauan,
          }
        : null,
      ujian: tautanUjian
        ? {
            status: tautanUjian.status,
            expiresAt: tautanUjian.expiresAt,
            hasilTinjauan: tautanUjian.hasilTinjauan,
          }
        : null,
      adaUjian: a.positionId ? lowonganBerujian.has(a.positionId) : false,
      sesi: a.testSession
        ? {
            status: a.testSession.status,
            hiringDecision: a.testSession.hiringDecision,
            attempts: a.testSession.attempts,
            interviewAt: a.testSession.interviewAt,
            interviewMinutes: a.testSession.interviewMinutes,
            progress: a.testSession.progress,
          }
        : null,
    };

    hasil[tahapLamaran(untukTab, sekarang)] += 1;
  }

  return hasil;
}
