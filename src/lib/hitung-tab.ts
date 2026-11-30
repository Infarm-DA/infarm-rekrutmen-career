import {
  ApplicationStatus,
  AttemptStatus,
  HasilTinjauanScreening,
  HiringDecision,
  InterviewOutcome,
  JenisTautan,
  OfferStatus,
  OnboardingStatus,
  Prisma,
  SessionStatus,
  StatusScreening,
} from '@prisma/client';
export { BUKAN_GANDA, SURAT_BUKAN_GANDA } from './ganda-saring';
import { prisma } from '@/lib/prisma';
import { paketTahapBanyak, paketTahapLowongan } from '@/lib/screening-paket';
import { belumMenyentuhLinkTes, isAttemptFinished } from '@/lib/attempt-status';
import type { DasarTidakLolos } from '@/lib/tidak-lolos';
import {
  keadaanBaris,
  keadaanMenungguHrd,
  masihBerjalan,
  modePrescreeningKandidat,
  tahapLamaran,
  urutanJadwalInterview,
  urutanKeadaan,
  type KeadaanBaris,
  type LamaranUntukTab,
  type PaketTahap,
  type TabLamaran,
} from '@/lib/tahap';
import { LENCANA_BERCHIP, lencanaPsikotesLamaran, type LencanaPsikotes } from '@/lib/lencana-tes';
import { sejakRekomendasi, tandaTidakHadir } from '@/lib/penilaian-interview';

/**
 * Kolom sesi untuk tanda TIDAK HADIR (9j butir 6) — dipakai SEMUA pemuat yang
 * menyusun `SesiUntukTahap` (corong di sini, dasbor `/hrd`, halaman sesi), lewat
 * `tidakHadirSesi()`. Penilaian dibatasi yang memilih "Kandidat tidak hadir":
 * yang lain tidak pernah menyalakan tanda, jadi tidak perlu dimuat.
 */
export const SELECT_TIDAK_HADIR = {
  tidakHadirPada: true,
  tidakHadirOlehId: true,
  tidakHadirDihapusPada: true,
  penilaianInterview: {
    where: { rekomendasi: 'NO_SHOW' },
    select: {
      rekomendasi: true,
      dikirimPada: true,
      riwayat: { where: { rekomendasiBaru: 'NO_SHOW' }, select: { rekomendasiLama: true, rekomendasiBaru: true, pada: true } },
    },
  },
} satisfies Prisma.TestSessionSelect;

/** Bentuk sesi hasil `SELECT_TIDAK_HADIR`. */
export type SesiTidakHadir = Prisma.TestSessionGetPayload<{ select: typeof SELECT_TIDAK_HADIR }>;

/** Sesi bertanda tidak hadir — satu aturan, `tandaTidakHadir()` (murni, `cek:hasil-user`). */
export function tidakHadirSesi(s: SesiTidakHadir): boolean {
  return (
    tandaTidakHadir(
      s,
      s.penilaianInterview.map((p) => ({
        nama: '',
        rekomendasi: p.rekomendasi,
        sejak: sejakRekomendasi(p.rekomendasi, p.dikirimPada, p.riwayat),
      })),
    ) !== null
  );
}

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
/**
 * Surat lamaran yang tertahan jatah (6 November 2026) — dipakai `keadaanBaris()`.
 *
 * Jenisnya DISEBUT, bukan semua: kode rilis 1 tidak mengenal nilai enum rilis 2
 * (`PEMBATALAN_INTERVIEW`). Tanpa saringan ini, satu baris jenis baru mematikan seluruh
 * Progress rekrutmen sesudah rollback — ditemukan uji 6 November 2026.
 */
export const SURAT_TERTAHAN_SELECT = {
  where: {
    status: 'GAGAL',
    sebab: 'JATAH',
    jenis: { in: ['UNDANGAN_TEST', 'TAUTAN_SCREENING', 'JADWAL_INTERVIEW', 'JADWAL_INTERVIEW_INTERNAL'] },
  },
  select: { jenis: true },
} satisfies Prisma.MailDeliveryFindManyArgs;

const RINGKAS_CORONG = {
  id: true,
  deliveries: SURAT_TERTAHAN_SELECT,
  status: true,
  positionId: true,
  /** Cadangan lewat jalur umum (21 Oktober 2026) — menang atas jejak. */
  tahapCadangan: true,
  /**
   * Dipakai MENGURUTKAN, bukan menghitung.
   *
   * Sejak baris tiap tab diambil per halaman, urutannya harus ditetapkan di
   * server — browser cuma menerima satu halaman, jadi ia tidak punya bahan untuk
   * mengurutkan apa pun. Kalau urutannya berbeda antara yang memotong halaman
   * dan yang menggambar, satu orang bisa muncul di dua halaman sementara orang
   * lain tidak muncul sama sekali.
   */
  receivedAt: true,
  /**
   * Cukup banyak untuk memuat tautan terbaru dari KETIGA jenis (prescreening,
   * ujian, form). Satu lamaran jarang punya lebih dari dua-tiga tautan; batas
   * ini jaring pengaman, dan yang dipakai selalu yang terbaru per jenis.
   */
  screenings: {
    orderBy: { createdAt: 'desc' },
    take: 8,
    select: { jenis: true, status: true, expiresAt: true, hasilTinjauan: true },
  },
  testSession: {
    select: {
      status: true,
      expiresAt: true,
      hiringDecision: true,
      attempts: { select: { status: true } },
      interviewAt: true,
      interviewMinutes: true,
      ujianSaatLolos: true,
      linkBaruSejak: true,
      alur: true,
      candidateId: true,
      deliveries: SURAT_TERTAHAN_SELECT,
      progress: {
        select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true },
      },
      ...SELECT_TIDAK_HADIR,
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
  // Lamaran GANDA (27 November 2026) tidak pernah masuk corong — tidak ada di tab mana
  // pun, tidak ada di angka mana pun. KOTAK_MASUK (NEW/IGNORED) juga tidak memuatnya,
  // jadi keduanya tetap saling melengkapi atas seluruh lamaran BUKAN ganda.
  status: { not: ApplicationStatus.GANDA },
  OR: [
    { testSessionId: { not: null } },
    { screenings: { some: {} } },
    { status: { notIn: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] } },
  ],
} satisfies Prisma.ApplicationWhereInput;

/**
 * Penjaga tipe: lamaran yang BUKAN ganda. Aturan tab (`tahapLamaran()`) tidak mengenal
 * GANDA — lamaran ganda tidak punya tab. Setiap baris yang menuju `untukTab()` lewat sini.
 */
export function bukanGanda<T extends { status: ApplicationStatus }>(a: T): a is T & { status: Exclude<ApplicationStatus, 'GANDA'> } {
  return a.status !== ApplicationStatus.GANDA;
}

/**
 * KOTAK MASUK — kebalikan tepat dari `SUDAH_MASUK_CORONG`: tanpa sesi, tanpa
 * tautan screening, status NEW/IGNORED. Pasti jatuh ke Inbox (NEW) atau Tidak
 * lolos (IGNORED) — dikunci `cek:tahap`. Dipakai Progress rekrutmen dan
 * halaman Kandidat (M2b), jadi angkanya sama.
 */
export const KOTAK_MASUK = {
  testSessionId: null,
  screenings: { none: {} },
  status: { in: [ApplicationStatus.NEW, ApplicationStatus.IGNORED] },
} satisfies Prisma.ApplicationWhereInput;

/**
 * Seluruh baris corong, TANPA BATAS.
 *
 * Tidak ada `take` di sini, dan itu inti perubahannya. Yang membuatnya aman
 * bukan keyakinan bahwa jumlahnya kecil, melainkan ukuran barisnya: lihat
 * `RINGKAS_CORONG`.
 */
export async function bacaCorongRingkas(
  tambahan: Prisma.ApplicationWhereInput = {},
  /** Client transaksi — dipakai riwayat tahap (M2a) supaya terbaca di transaksi aksinya. */
  db: Prisma.TransactionClient = prisma,
) {
  const baris = await db.application.findMany({
    /**
     * `tambahan` = saringan layar (posisi, 14 September 2026). Digabung lewat
     * `AND`, bukan disebar ke objeknya: `SUDAH_MASUK_CORONG` berisi `OR`, dan
     * saringan yang ikut masuk ke dalam `OR` itu akan MELONGGARKAN pencarian,
     * bukan mempersempitnya.
     */
    where: { AND: [SUDAH_MASUK_CORONG, tambahan] },
    select: RINGKAS_CORONG,
  });
  // Kuerinya sudah menolak GANDA; saringan ini mempersempit TIPE-nya.
  return baris.filter(bukanGanda);
}

/** Baris corong yang dikembalikan `bacaCorongRingkas()` — untuk menyaring corong yang sudah dibaca. */
export type CorongRingkas = Awaited<ReturnType<typeof bacaCorongRingkas>>;

/**
 * Tab SATU lamaran, dibaca server (20 Oktober 2026).
 *
 * Untuk tindakan yang perlu tahu di tahap mana orangnya sekarang — mencatat
 * "mengundurkan diri di tahap X", misalnya. Memakai select dan pemetaan yang
 * SAMA dengan angka tab, jadi tahap yang tercatat selalu tab tempat baris itu
 * tergambar saat tombolnya ditekan.
 */
export async function bacaTabSatuLamaran(
  id: string,
  sekarang = new Date(),
  /**
   * Client transaksi (M2a). Riwayat tahap membaca tab sebelum dan sesudah aksi
   * DI DALAM transaksi aksinya — dibaca lewat koneksi lain, perubahan yang
   * belum di-commit tidak terlihat dan tab "sesudah" sama dengan "sebelum".
   */
  db: Prisma.TransactionClient = prisma,
) {
  const a = await db.application.findUnique({ where: { id }, select: RINGKAS_CORONG });
  // Lamaran GANDA tidak punya tab: terbaca "tidak ada", jadi aksi tahap mana pun menolaknya.
  if (!a || !bukanGanda(a)) return null;
  const paket = await paketTahapLowongan(a.positionId, db);
  const paketPer = new Map<string, PaketTahap>();
  if (a.positionId && paket) paketPer.set(a.positionId, paket);
  const l = untukTab(a, paketPer);
  return { lamaran: l, tab: tahapLamaran(l, sekarang), keadaan: keadaanBaris(l, sekarang) };
}

/** `bacaTabSatuLamaran()` untuk banyak lamaran, tanpa kueri per baris — antrean WhatsApp. */
export async function bacaTabBanyakLamaran(ids: readonly string[], sekarang = new Date()) {
  const baris = (await prisma.application.findMany({ where: { id: { in: [...ids] } }, select: RINGKAS_CORONG })).filter(bukanGanda);
  const pos = [...new Set(baris.map((b) => b.positionId).filter((x): x is string => x !== null))];
  const paketPer = await paketTahapBanyak(pos);
  return new Map(
    baris.map((a) => {
      const l = untukTab(a, paketPer);
      return [a.id, { lamaran: l, tab: tahapLamaran(l, sekarang), keadaan: keadaanBaris(l, sekarang) }] as const;
    }),
  );
}

/**
 * Bahan aturan "Tidak lolos" (`tidak-lolos.ts`) dari satu lamaran yang sudah
 * dipetakan (21 Oktober 2026). SATU penyusun untuk halaman Progress rekrutmen
 * DAN route lamaran: kalau masing-masing menyusunnya sendiri, tombol yang
 * tampil di layar ditolak server tanpa ada yang bisa menerangkan kenapa.
 *
 * `sudahIsiFormulir` = sesi tesnya sudah punya kandidat (formulir data diri
 * terisi) — satu-satunya bahan yang tidak ada di `LamaranUntukTab`.
 */
export function dasarTidakLolos(
  l: LamaranUntukTab,
  tab: TabLamaran,
  keadaan: KeadaanBaris,
  sudahIsiFormulir: boolean,
): DasarTidakLolos {
  const dijawab = (t: LamaranUntukTab['prescreening']) =>
    t !== null && (t.status === StatusScreening.SETUJU || t.status === StatusScreening.TIDAK_BERSEDIA);
  const s = l.sesi;
  return {
    tab,
    keadaan,
    adaSesi: s !== null,
    bolehTolakSebelumTes: Boolean(
      s &&
        !s.hiringDecision &&
        s.status !== SessionStatus.CANCELLED &&
        belumMenyentuhLinkTes({ sudahIsiFormulir, attempts: s.attempts }),
    ),
    tesSelesai: s ? s.attempts.filter((a) => isAttemptFinished(a.status)).length : 0,
    prescreeningDijawab: dijawab(l.prescreening),
    prescreeningWa: Boolean(l.prescreening?.lewatWa),
    prescreeningAplikasi: l.prescreening !== null && !l.prescreening.lewatWa,
    ujianDijawab: dijawab(l.ujian),
    modeWa: modePrescreeningKandidat(l) === 'WHATSAPP',
    dipetakan: l.paket !== null,
    alurGabung: s?.alur === 'GABUNG',
    psikotesSelesai: s ? s.attempts.every((a) => isAttemptFinished(a.status)) : false,
  };
}

/**
 * Berapa kandidat yang MASIH BERJALAN per lowongan (keputusan HRD 21 Oktober
 * 2026) — dipakai saat menutup lowongan dan di Rincian lowongan.
 *
 * Dua bagian, sama dengan angka tab Progress rekrutmen:
 * - corong (`bacaCorongRingkas`) dibaca lewat `tahapLamaran()` + `masihBerjalan()`
 *   — aturan yang SAMA dengan tab, bukan terjemahannya ke SQL;
 * - kotak masuk `NEW` (tanpa sesi, tanpa tautan) pasti jatuh ke Inbox — jaminan
 *   yang dikunci `cek:tahap` — jadi cukup dihitung `COUNT`. Yang `IGNORED` di
 *   sana pasti Tidak lolos, dan tidak ikut.
 *
 * `paketPer` diterima dari pemanggil, alasan yang sama dengan `ringkasTabCorong()`.
 */
export async function hitungBerjalanPerLowongan(
  positionIds: string[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang = new Date(),
  /**
   * Corong PENUH yang sudah dibaca permintaan ini (optimasi #1, 30 Nov 2026) — kalau ada,
   * disaring di memori; hasilnya sama dengan `bacaCorongRingkas({ positionId: { in } })`.
   */
  corongPenuh?: CorongRingkas,
): Promise<Map<string, number>> {
  const hasil = new Map<string, number>(positionIds.map((id) => [id, 0]));
  if (positionIds.length === 0) return hasil;

  const ids = new Set(positionIds);
  const [corong, inbox] = await Promise.all([
    corongPenuh
      ? corongPenuh.filter((a) => a.positionId !== null && ids.has(a.positionId))
      : bacaCorongRingkas({ positionId: { in: positionIds } }),
    prisma.application.groupBy({
      by: ['positionId'],
      where: {
        positionId: { in: positionIds },
        testSessionId: null,
        screenings: { none: {} },
        status: ApplicationStatus.NEW,
      },
      _count: { _all: true },
    }),
  ]);

  for (const a of corong) {
    if (!a.positionId) continue;
    if (masihBerjalan(tahapLamaran(untukTab(a, paketPer), sekarang))) {
      hasil.set(a.positionId, (hasil.get(a.positionId) ?? 0) + 1);
    }
  }
  for (const g of inbox) {
    if (!g.positionId) continue;
    hasil.set(g.positionId, (hasil.get(g.positionId) ?? 0) + g._count._all);
  }
  return hasil;
}

/**
 * Kandidat yang SEKARANG di tab Lolos CV, per lowongan (27 Oktober 2026) —
 * Template pesan → Prescreening menampilkan lowongan DITUTUP yang masih punya
 * kandidat di sana, karena pesan prescreeningnya masih terkirim. Aturan tab
 * yang sama dengan Progress rekrutmen (`tahapLamaran()`); lamaran Lolos CV
 * pasti sudah masuk corong (statusnya bukan NEW/IGNORED).
 */
export async function hitungLolosCvPerLowongan(
  positionIds: string[],
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang = new Date(),
): Promise<Map<string, number>> {
  const hasil = new Map<string, number>(positionIds.map((id) => [id, 0]));
  if (positionIds.length === 0) return hasil;
  for (const a of await bacaCorongRingkas({ positionId: { in: positionIds } })) {
    if (!a.positionId) continue;
    if (tahapLamaran(untukTab(a, paketPer), sekarang) === 'LOLOS_CV') {
      hasil.set(a.positionId, (hasil.get(a.positionId) ?? 0) + 1);
    }
  }
  return hasil;
}

/**
 * T033 (18 November 2026): berapa lamaran yang sekarang di tab "Tes teknis
 * (alur lama)". Template pesan alur lama hanya ditampilkan selama masih ada —
 * aturan tab yang sama dengan Progress rekrutmen (`tahapLamaran()`).
 */
export async function hitungTesTeknisLama(paketPer: ReadonlyMap<string, PaketTahap>, sekarang = new Date()): Promise<number> {
  let n = 0;
  for (const a of await bacaCorongRingkas()) {
    if (tahapLamaran(untukTab(a, paketPer), sekarang) === 'TES_TEKNIS') n += 1;
  }
  return n;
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
    OFFERING: 0,
    BERGABUNG: 0,
    CADANGAN: 0,
    MENGUNDURKAN_DIRI: 0,
    TIDAK_LOLOS: 0,
  };
}

/** Angka per keadaan baris — untuk chip saringan (20 Oktober 2026). */
export type HitunganKeadaan = Record<KeadaanBaris, number>;

export function keadaanKosong(): HitunganKeadaan {
  return {
    BELUM_DIKIRIM: 0,
    MENUNGGU_KANDIDAT: 0,
    MENUNGGU_WA: 0,
    SIAP_DITINJAU: 0,
    TERJADWAL: 0,
    PERLU_TINDAKAN: 0,
    KEDALUWARSA: 0,
    LINK_BARU_BELUM_DIKIRIM: 0,
    BELUM_DIJADWALKAN: 0,
    PERLU_KEPUTUSAN: 0,
    TIDAK_HADIR: 0,
    SURAT_TERTAHAN: 0,
    TERTUTUP: 0,
  };
}

/** Bentuk minimum satu baris yang bisa dibaca `untukTab()`. */
export type BarisUntukTab = {
  status: LamaranUntukTab['status'];
  tahapCadangan: string | null;
  positionId: string | null;
  deliveries: { jenis: string }[];
  /** WAJIB terurut terbaru dulu — `untukTab()` mengambil yang pertama per jenis. */
  screenings: {
    jenis: JenisTautan;
    status: StatusScreening;
    expiresAt: Date;
    hasilTinjauan: HasilTinjauanScreening | null;
  }[];
  testSession:
    | ({
        status: SessionStatus;
        expiresAt: Date;
        hiringDecision: HiringDecision | null;
        attempts: { status: AttemptStatus }[];
        interviewAt: Date | null;
        interviewMinutes: number;
        ujianSaatLolos: boolean | null;
        linkBaruSejak: Date | null;
        alur: string | null;
        candidateId: string | null;
        deliveries: { jenis: string }[];
        progress: {
          interviewOutcome: InterviewOutcome | null;
          offerStatus: OfferStatus | null;
          onboardingStatus: OnboardingStatus | null;
        } | null;
      } & SesiTidakHadir)
    | null;
};

/**
 * Baris ringkas → bentuk yang dibaca `tahapLamaran()`.
 *
 * Satu tempat untuk ketiga pemakainya — perhitungan tab di sini, baris yang
 * digambar `page.tsx`, dan tindakan server yang perlu tahu tab satu lamaran
 * (mengundurkan diri, link psikotes). Pemetaan yang ditulis ulang di tiap
 * tempat pasti menyimpang, dan yang menyimpang muncul sebagai orang yang
 * angkanya terhitung di satu tab tapi barisnya tergambar di tab lain.
 *
 * `paketPer` = pemetaan lowongan saat ini, per id lowongan. Lowongan yang
 * tidak ada di peta (terhapus) dianggap belum dipetakan — tidak ada yang
 * dilewati.
 */
export function untukTab(a: BarisUntukTab, paketPer: ReadonlyMap<string, PaketTahap>): LamaranUntukTab {
  const tautan = (...jenis: JenisTautan[]) => {
    const t = a.screenings.find((s) => jenis.includes(s.jenis));
    return t
      ? {
          status: t.status,
          expiresAt: t.expiresAt,
          hasilTinjauan: t.hasilTinjauan,
          lewatWa: t.jenis === JenisTautan.PRESCREENING_WA,
        }
      : null;
  };
  return {
    status: a.status,
    tahapCadangan: a.tahapCadangan,
    suratTertahan: [...a.deliveries, ...(a.testSession?.deliveries ?? [])].map((d) => d.jenis),
    formKandidat: tautan(JenisTautan.FORM),
    ujian: tautan(JenisTautan.UJIAN),
    // Prescreening = yang TERBARU di antara kedua mode (20 Oktober 2026,
    // siang). Satu bidang, supaya `tahap.ts` dan gerbang psikotes membaca satu
    // keputusan untuk kedua mode; `lewatWa` yang membedakan keadaan barisnya.
    prescreening: tautan(JenisTautan.PRESCREENING, JenisTautan.PRESCREENING_WA),
    paket: a.positionId ? (paketPer.get(a.positionId) ?? null) : null,
    sesi: a.testSession
      ? {
          status: a.testSession.status,
          expiresAt: a.testSession.expiresAt,
          hiringDecision: a.testSession.hiringDecision,
          attempts: a.testSession.attempts,
          interviewAt: a.testSession.interviewAt,
          interviewMinutes: a.testSession.interviewMinutes,
          ujianSaatLolos: a.testSession.ujianSaatLolos,
          linkBaruSejak: a.testSession.linkBaruSejak,
          alur: a.testSession.alur,
          dataDiri: a.testSession.candidateId !== null,
          tidakHadir: tidakHadirSesi(a.testSession),
          progress: a.testSession.progress,
        }
      : null,
  };
}

/** Hasil pembacaan satu tumpukan baris ringkas. */
export type RingkasTab = {
  /** Angka tiap tab. */
  jumlah: HitunganTab;
  /**
   * Angka tiap keadaan di tiap tab — untuk chip saringan (20 Oktober 2026).
   * Dihitung dari baris yang sama dengan angka tab, jadi jumlah seluruh chip
   * satu tab selalu sama dengan angka tabnya.
   */
  perKeadaan: Record<TabLamaran, HitunganKeadaan>;
  /**
   * Id tiap tab per keadaan, SUDAH URUT — saringan chip dipotong per halaman
   * dari daftar ini, bukan dari daftar tab lalu disaring di browser (yang cuma
   * menerima satu halaman).
   */
  idPerKeadaan: Record<TabLamaran, Partial<Record<KeadaanBaris, string[]>>>;
  /**
   * Tab "Psikotes & Tes teknis" (9i Tahap 7): angka & id per LENCANA, sudah urut —
   * chip penyaringnya mengikuti lencana baris (`lencanaPsikotesLamaran()`).
   */
  perLencana: Record<LencanaPsikotes, number>;
  idPerLencana: Partial<Record<LencanaPsikotes, string[]>>;
  /** Berapa di tiap tab yang benar-benar menunggu HRD — untuk titik hijau. */
  perluTinjau: HitunganTab;
  /**
   * Id tiap tab, SUDAH URUT — yang menuntut tindakan lebih dulu, sesudahnya
   * yang terbaru.
   *
   * Inilah yang membuat baris bisa diambil per halaman tanpa menyalin aturan
   * tab ke SQL: server memotong daftar id ini, lalu mengambil baris utuh
   * hanya untuk id yang terpotong.
   */
  idPerTab: Record<TabLamaran, string[]>;
};

/**
 * Menjalankan `tahapLamaran()` atas baris ringkas: menghitung, menandai yang
 * menunggu HRD, dan menyusun urutannya.
 *
 * Dipisah dari pembacaannya supaya bagian yang memutuskan tidak menyentuh
 * database sama sekali — bentuk yang sama dengan seluruh aturan lain di
 * aplikasi ini, dan yang membuatnya bisa diperiksa tanpa koneksi.
 *
 * `paketPer` (pemetaan lowongan, pengganti `lowonganBerujian` sejak 20 Oktober
 * 2026) diterima sebagai argumen, tidak dibaca sendiri: halaman sudah memuat
 * ringkasan lowongan untuk keperluan lain, dan kueri kedua untuk daftar yang
 * sama bisa menjawab berbeda kalau ada yang mengubah paketnya di antara
 * keduanya.
 */
export function ringkasTabCorong(
  baris: Awaited<ReturnType<typeof bacaCorongRingkas>>,
  paketPer: ReadonlyMap<string, PaketTahap>,
  sekarang: Date,
): RingkasTab {
  const hasil = hitunganKosong();
  const menunggu = hitunganKosong();

  /**
   * Dikumpulkan dulu beserta bahan urutannya, baru diurutkan sekali per tab.
   *
   * Urutannya SAMA PERSIS dengan yang dulu dikerjakan browser: yang menuntut
   * tindakan naik ke atas (`urutanKeadaan`), sisanya terbaru dulu. Kalau
   * berbeda, orang yang paling perlu dikerjakan bisa terdorong ke halaman dua —
   * dan halaman dua adalah halaman yang tidak dibuka siapa pun.
   */
  const kumpul: Record<
    TabLamaran,
    {
      id: string;
      urut: number;
      pada: number;
      keadaan: KeadaanBaris;
      lencana: LencanaPsikotes | null;
      /** Tab Interview diurutkan menurut jadwal (9j butir 2). */
      jadwal: Date | null;
    }[]
  > = {
    BELUM_SCREENING: [],
    LOLOS_CV: [],
    PSIKOTES: [],
    TES_TEKNIS: [],
    INTERVIEW: [],
    OFFERING: [],
    BERGABUNG: [],
    CADANGAN: [],
    MENGUNDURKAN_DIRI: [],
    TIDAK_LOLOS: [],
  };

  for (const a of baris) {
    const l = untukTab(a, paketPer);
    const tab = tahapLamaran(l, sekarang);
    const keadaan = keadaanBaris(l, sekarang);

    hasil[tab] += 1;
    if (keadaanMenungguHrd(keadaan)) menunggu[tab] += 1;
    kumpul[tab].push({
      id: a.id,
      urut: urutanKeadaan(keadaan),
      pada: a.receivedAt.getTime(),
      keadaan,
      lencana: tab === 'PSIKOTES' ? lencanaPsikotesLamaran(l, keadaan) : null,
      jadwal: l.sesi?.interviewAt ?? null,
    });
  }

  const idPerTab = {} as Record<TabLamaran, string[]>;
  const perKeadaan = {} as Record<TabLamaran, HitunganKeadaan>;
  const idPerKeadaan = {} as Record<TabLamaran, Partial<Record<KeadaanBaris, string[]>>>;
  for (const [tab, isi] of Object.entries(kumpul) as [TabLamaran, typeof kumpul[TabLamaran]][]) {
    // Tab Interview (9j butir 2): belum dijadwalkan di atas, lalu menurut jadwal
    // interview — bukan menurut keadaan. Tab lain: aturan lama.
    const urut =
      tab === 'INTERVIEW'
        ? isi.sort((a, b) => urutanJadwalInterview(a.jadwal, b.jadwal) || b.pada - a.pada)
        : isi.sort((a, b) => a.urut - b.urut || b.pada - a.pada);
    idPerTab[tab] = urut.map((x) => x.id);
    perKeadaan[tab] = keadaanKosong();
    idPerKeadaan[tab] = {};
    for (const x of urut) {
      perKeadaan[tab][x.keadaan] += 1;
      (idPerKeadaan[tab][x.keadaan] ??= []).push(x.id);
    }
  }

  const perLencana = Object.fromEntries(LENCANA_BERCHIP.map((k) => [k, 0])) as Record<LencanaPsikotes, number>;
  const idPerLencana: Partial<Record<LencanaPsikotes, string[]>> = {};
  for (const x of kumpul.PSIKOTES.sort((a, b) => a.urut - b.urut || b.pada - a.pada)) {
    if (!x.lencana) continue;
    perLencana[x.lencana] = (perLencana[x.lencana] ?? 0) + 1;
    (idPerLencana[x.lencana] ??= []).push(x.id);
  }

  return { jumlah: hasil, perluTinjau: menunggu, idPerTab, perKeadaan, idPerKeadaan, perLencana, idPerLencana };
}
