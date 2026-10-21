import { AttemptStatus, ResultStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireHrd } from '@/lib/guards';
import { tahapLamaran, tahapRekrutmen, type TabLamaran } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { untukTab } from '@/lib/hitung-tab';
import { ringkasSemuaLowongan } from '@/lib/screening-paket';
import { Corong } from './_ui/Corong';
import KandidatTable, { type BarisKandidat } from './KandidatTable';
import { PageHeader, StatTile } from './_ui/StatTile';
import { IconAkun, IconKandidat, IconKeluar, IconPeringatan, IconPeriksa } from './_ui/Icons';

export const dynamic = 'force-dynamic';

const BATAS_DAFTAR = 100;

export default async function HrdDashboardPage() {
  await requireHrd();

  /**
   * `totalSesi` dihitung dari SELURUH data, bukan dari 100 sesi yang dimuat —
   * kalau tidak, keterangan "menampilkan N dari M" di bawah daftar berhenti
   * benar begitu sesi melewati seratus.
   */
  const [totalSesi, sessions, lamaran] =
    await Promise.all([
    /**
     * SIMULASI HRD DISARING, di daftar maupun di angkanya (7 September 2026).
     *
     * Sesi latihan dari halaman "Simulasi psikotes" adalah sesi sungguhan —
     * itulah yang membuatnya berguna. Tapi ia bukan calon karyawan, dan
     * membiarkannya ikut terhitung membuat "N kandidat" salah tanpa satu pun
     * error. Angka itu dibaca orang untuk mengambil keputusan.
     *
     * Disaring di KEDUANYA, bukan cuma di daftarnya: kalau cuma daftarnya,
     * keterangan "menampilkan N dari M" menyebut M yang tidak akan pernah bisa
     * ditemukan orang di layar mana pun.
     */
    prisma.testSession.count({ where: { simulasi: false } }),
    prisma.testSession.findMany({
      where: { simulasi: false },
      orderBy: { createdAt: 'desc' },
      take: BATAS_DAFTAR,
      include: {
        candidate: true,
        position: { select: { name: true } },
        progress: {
          select: {
            interviewOutcome: true,
            offerStatus: true,
            onboardingStatus: true,
          },
        },
        attempts: {
          orderBy: { sequence: 'asc' },
          include: {
            testDefinition: { select: { code: true, name: true } },
            // `id` ikut dibaca supaya bidang rincian bisa menautkan langsung ke
            // lembar hasilnya. Tanpa itu, satu-satunya jalan ke sana adalah
            // membuka halaman sesi lebih dulu — dan itu satu ketukan tambahan
            // untuk tiap tes, tiap orang.
            result: { select: { id: true, status: true } },
          },
        },
      },
    }),

    /**
     * Bahan menghitung corong — kolomnya seminim mungkin.
     *
     * Yang dibaca hanya yang dibutuhkan `tahapLamaran()`, bukan seluruh isi
     * lamaran: halaman ini cuma menghitung, tidak menampilkan satu barisnya
     * pun. Membaca lampiran dan isi email untuk itu berarti menarik berkas
     * ratusan pelamar demi delapan angka.
     */
    prisma.application.findMany({
      select: {
        status: true,
        tahapCadangan: true,
        positionId: true,
        // Bentuk yang sama dengan `bacaCorongRingkas()` (20 Oktober 2026):
        // terbaru dulu, beberapa sekaligus supaya ketiga jenis tautan terbaca.
        // Dulu cuma satu tautan terbaru tanpa jenisnya — angka di sini lalu
        // berselisih dengan halaman Progress begitu ada tautan ujian.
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
            interviewAt: true,
            interviewMinutes: true,
            ujianSaatLolos: true,
            linkBaruSejak: true,
            attempts: { select: { status: true } },
            progress: {
              select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true },
            },
          },
        },
      },
    }),
  ]);

  /**
   * Jumlah orang per tahap.
   *
   * Dihitung dengan `tahapLamaran()` yang SAMA dengan halaman Progress
   * rekrutmen — bukan dengan kueri hitung per status. Dua aturan untuk satu
   * pertanyaan pasti menyimpang suatu hari, dan yang terjadi bukan error:
   * cuma dua halaman yang menyebut angka berbeda untuk hal yang sama, lalu
   * tidak ada yang tahu mana yang benar.
   */
  const sekarang = new Date();
  const jumlahTab = {} as Record<TabLamaran, number>;
  for (const k of Object.keys(tabLamaranLabel) as TabLamaran[]) jumlahTab[k] = 0;

  // Pemetaan lowongan — tahap yang tidak dipakai lowongan dilewati otomatis
  // (20 Oktober 2026), jadi tanpa ini angka di sini berselisih dengan halaman
  // Progress rekrutmen.
  const paketPer = new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai]));

  for (const a of lamaran) {
    // `untukTab()` yang sama dengan halaman Progress rekrutmen.
    const tab = tahapLamaran(untukTab(a, paketPer), sekarang);
    jumlahTab[tab] += 1;
  }

  /**
   * Kelima angka ringkasan, mengikuti `ui-reference`.
   *
   * Semuanya diturunkan dari `jumlahTab` — bukan dari kueri hitung tersendiri.
   * Kalau dihitung terpisah, "Total pelamar" bisa tidak sama dengan jumlah
   * seluruh kotak corong tepat di bawahnya, dan tidak ada yang bisa menerangkan
   * selisihnya.
   *
   * **Aktif = total dikurangi yang sudah keluar**, bukan daftar tahap yang
   * ditulis sendiri. Kalau ditulis sendiri, tiap tahap baru harus diingat untuk
   * ditambahkan ke sana — dan yang lupa ditambahkan tidak memunculkan error,
   * cuma angka yang diam-diam kurang.
   */
  const hired = jumlahTab.BERGABUNG;
  const gagal = jumlahTab.TIDAK_LOLOS;
  const mundur = jumlahTab.MENGUNDURKAN_DIRI;
  const totalPelamar = lamaran.length;
  const aktif = totalPelamar - hired - gagal - mundur;

  // Baris disiapkan di server: penyaringan di browser cukup membaca nilai jadi,
  // tidak perlu menelusuri ulang attempt tiap kali huruf pencarian diketik.
  const baris: BarisKandidat[] = sessions.map((s) => ({
    id: s.id,
    nama: s.candidate?.fullName ?? null,
    email: s.candidate?.email ?? s.invitedEmail ?? null,
    telepon: s.candidate?.phone ?? null,
    // Lowongan baku didahulukan atas ketikan kandidat: yang pertama itulah yang
    // dipakai menghitung, jadi kalau keduanya berbeda, yang terlihat di daftar
    // harus yang dipakai menghitung.
    posisi: s.position?.name ?? s.candidate?.positionApplied ?? null,
    status: s.status,
    hiringDecision: s.hiringDecision,
    tahap: tahapRekrutmen(s),
    perluReview: s.attempts.some((a) => a.result?.status === ResultStatus.CALCULATED),
    // Skor dihitung otomatis saat submit, jadi dua status ini berarti ada yang
    // tidak beres — bukan sekadar antrean yang belum digarap.
    skorBermasalah: s.attempts.some(
      (a) =>
        a.result?.status === ResultStatus.PENDING_CALCULATION ||
        a.result?.status === ResultStatus.CALCULATION_FAILED,
    ),
    selesai: s.attempts.filter(
      (a) => a.status !== AttemptStatus.NOT_STARTED && a.status !== AttemptStatus.IN_PROGRESS,
    ).length,
    total: s.attempts.length,
    kode: s.attempts.map((a) => a.testDefinition.code),
    terakhirAktif: s.lastAccessAt?.toISOString() ?? null,

    // --- Bahan bidang rincian ---
    dibuat: s.createdAt.toISOString(),
    mulai: s.startedAt?.toISOString() ?? null,
    /**
     * Tes yang benar-benar ada di sesi ini, urut.
     *
     * Diambil apa adanya, tidak dilengkapi daftar tes baku: paket tes berbeda
     * per lowongan, dan menampilkan tes yang tidak pernah diberikan kepada
     * orangnya membuat sesi yang utuh terbaca seolah ada yang belum dikerjakan.
     */
    tes: s.attempts.map((a) => ({
      kode: a.testDefinition.code,
      nama: a.testDefinition.name,
      status: a.status,
      dikirimPada: a.submittedAt?.toISOString() ?? null,
      hasilId: a.result?.id ?? null,
      hasilStatus: a.result?.status ?? null,
    })),
  }));

  return (
    <div>
      {/**
       * "Buat link kandidat" DIMATIKAN (29 Agustus 2026, keputusan HRD).
       *
       * Panelnya menerbitkan link tes langsung tanpa lewat lamaran — orang yang
       * dibuatkan begitu tidak muncul di halaman Progress rekrutmen sama sekali,
       * karena halaman itu berangkat dari lamaran. Hasilnya: dua daftar kandidat
       * yang tidak pernah sepakat jumlahnya.
       *
       * Halaman ini sekarang **hanya memantau**. Link tes diterbitkan dari satu
       * tempat saja: tombol "Kirim link tes" di tab Lolos CV pada Progress
       * rekrutmen, yang membaca paket tes dari lowongan orangnya.
       *
       * `CreateLinkPanel.tsx` sengaja TIDAK dihapus — HRD menyebutnya "dimatikan
       * dulu", dan rencananya ia dipakai lagi untuk **PHL**, bukan kandidat.
       * Kalau nanti dihidupkan, sebutannya ikut berganti: yang dibuatkan link di
       * sana bukan pelamar yang sedang diseleksi.
       */}
      <PageHeader
        judul="Kandidat"
        keterangan="Memantau sesi test yang sedang berjalan beserta hasilnya. Link tes dibuat dari halaman Progress rekrutmen."
      />

      {/**
       * Lima kotak ringkasan, mengikuti `ui-reference`.
       *
       * Menggantikan empat kotak lama (Total kandidat · Sedang mengerjakan ·
       * Perlu review · Skor belum jadi). Keempatnya menjawab pertanyaan yang
       * berbeda — **kesehatan sesi tes** — dan itu pertanyaan yang tidak dibaca
       * di halaman pantau: yang perlu diketahui di sini berapa orang ada di
       * corong dan berapa yang sudah keluar.
       *
       * **Warnanya tidak ikut mockup.** Di sana "Gagal / gugur" merah dan
       * "Mundur" abu sekadar sebagai hiasan; di aplikasi ini warna kotak hanya
       * boleh dipakai kalau angkanya memang bermakna keadaan (lihat catatan di
       * `StatTile.tsx`). Kandidat yang tidak lolos bukan kerusakan — itu hasil
       * yang wajar, dan mewarnainya merah membuat merah berhenti berarti
       * "ada yang perlu diperiksa".
       */}
      <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatTile
          label="Total pelamar"
          nilai={totalPelamar}
          keterangan="semua yang tercatat, apa pun tahapnya"
          icon={<IconKandidat />}
        />
        <StatTile
          label="Aktif di pipeline"
          nilai={aktif}
          keterangan="masih berjalan"
          icon={<IconPeriksa />}
          nada={aktif > 0 ? 'baik' : 'netral'}
        />
        <StatTile
          label="Kandidat hired"
          nilai={hired}
          keterangan="sudah masuk kerja"
          icon={<IconAkun />}
          nada={hired > 0 ? 'baik' : 'netral'}
        />
        <StatTile
          label="Gagal / gugur"
          nilai={gagal}
          keterangan="tidak dilanjutkan"
          icon={<IconPeringatan />}
        />
        <StatTile
          label="Mundur"
          nilai={mundur}
          // Sengaja dipisah dari "gagal": yang menolak penawaran adalah orang
          // yang KITA inginkan dan DIA yang tidak mau. Begitu dicampur, angka
          // yang paling perlu dibaca HRD tidak bisa dihitung lagi.
          keterangan="menolak penawaran"
          icon={<IconKeluar />}
        />
      </section>

      <div className="mt-5">
        <Corong jumlah={jumlahTab} />
      </div>

      <KandidatTable baris={baris} totalSesi={totalSesi} batasDaftar={BATAS_DAFTAR} />
    </div>
  );
}
