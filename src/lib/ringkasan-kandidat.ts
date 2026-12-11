/**
 * Angka halaman Kandidat (M2b, 24 Oktober 2026) — mockup `Kandidat-Ringkasan`.
 *
 * Empat bagian, dan sumbernya disengaja:
 *
 *  - **Perlu tindakan** & **Posisi kandidat sekarang** — fungsi hitung yang SAMA
 *    dengan tab & chip Progress rekrutmen (`bacaCorongRingkas` +
 *    `ringkasTabCorong` + `KOTAK_MASUK`). Kotak di sini menaut ke tab + chip
 *    itu, jadi angkanya harus sama persis — karena itu data uji TIDAK disaring
 *    di dua bagian ini (Progress rekrutmen juga tidak).
 *  - **Keluar dari proses** — tab tertutup sekarang, dipecah menurut
 *    `tahap_keluar` / `tahap_cadangan`; yang kosong = "tahap tidak tercatat"
 *    (penolakan lama — memang perilaku yang benar). Data uji disaring.
 *  - **Waktu per tahap** — riwayat tahap lamaran yang punya kejadian dalam
 *    periode, dipasangkan `selangLamaran()` (SATU aturan dengan "Perjalanan
 *    kandidat" dan `cek:durasi`), lalu median/P90 di `ringkasWaktu()`. Data uji
 *    disaring. Riwayat utuh tidak pernah dimuat: hanya lima kolom ringkas
 *    lamaran yang punya kejadian dalam periode.
 *
 * Tidak ada metrik per HRD di mana pun — `oleh_id` tidak dibaca.
 */
import { ApplicationStatus, type Prisma } from '@prisma/client';
import { BUKAN_GANDA } from './ganda-saring';
import { cariAlasan, golonganTidakLolos, golonganUrut, kodeTidakLolos, labelAlasan } from './alasan-aturan';
import { muatAlasan } from './alasan-db';
import { prisma } from './prisma';
import { bacaCorongRingkas, KOTAK_MASUK, ringkasTabCorong } from './hitung-tab';
import { perluDitinjauDari, type PerluDitinjau } from './perlu-ditinjau';
import { corongPenuhSekali, ringkasLowonganSekali, suratGagalSekali } from './baca-sekali';
import { TAB_PERJALANAN, type KeadaanBaris, type TabLamaran } from './tahap';
import { dataUji, emailTerusanHrd } from './data-uji';
import { hariKerjaSejak, tahunTanpaLibur } from './kalender-kerja';
import { muatKalender } from './kalender-db';
import { muatSatu } from './pengaturan-db';
import type { BatasDiam } from './pengaturan-aturan';
import { ringkasWaktu, selangLamaran, sesiTesTeknisSaja, statistik, type BarisRiwayat, type RingkasTahap, type Statistik } from './durasi-tahap';

/** 'SEMUA' = sejak awal pencatatan (23 November 2026, laporan lama proses). */
export type Periode = '30' | '90' | 'TAHUN' | 'SEMUA';

export function awalPeriode(p: Periode, sekarang: Date): Date {
  if (p === 'SEMUA') return new Date(0);
  if (p === 'TAHUN') {
    const tahun = new Date(sekarang.getTime() + 7 * 3_600_000).getUTCFullYear();
    return new Date(`${tahun}-01-01T00:00:00.000+07:00`);
  }
  return new Date(sekarang.getTime() - Number(p) * 86_400_000);
}

/** `sertakanUji` (24 November 2026): Keluar dari proses ikut tombol "Sertakan data uji" tab Laporan. */
export type SaringKandidat = { periode: Periode; positionId: string | null; departemenId: string | null; sertakanUji?: boolean };

export type RingkasanKandidat = {
  perluTindakan: {
    inbox: { jumlah: number; tertuaJam: number | null; lewat: number };
    wa: { jumlah: number; lewat: number };
    psikotes: { jumlah: number; lewat: number; belumMulaiLewat: number };
    hasilInterview: { jumlah: number; lewat: number };
    surat: number;
    pengaturan: number;
    /** Jumlah yang menunggu dibaca/diputuskan HRD — SATU hitungan dengan angka menu Progress rekrutmen (`perlu-ditinjau.ts`). */
    ditinjau: PerluDitinjau;
  };
  posisi: { tab: TabLamaran; jumlah: number; tertuaJam: number | null }[];
  berjalan: number;
  keluar: {
    kelompok: 'TIDAK_LOLOS' | 'MENGUNDURKAN_DIRI' | 'CADANGAN';
    total: number;
    perTahap: { tahap: TabLamaran | null; jumlah: number }[];
    /**
     * Per alasan tidak lolos (26 Oktober 2026) — hanya kelompok TIDAK_LOLOS,
     * digolongkan `golonganAlasan()` (sama dengan chip Progress rekrutmen).
     * Kosong untuk kelompok lain.
     */
    /** `label` = tulisan lengkap dari Pengaturan → Alasan (TANPA / SESI_DIBATALKAN: tulisan tetap). */
    perAlasan: { alasan: string; label: string; jumlah: number }[];
    /**
     * E1 (audit 18 November 2026) — hanya kelompok MENGUNDURKAN_DIRI: "Menolak
     * tawaran" (penawaran DECLINED, T065) dipisah dari yang mengundurkan diri,
     * masing-masing per alasannya. Kosong untuk kelompok lain.
     */
    rincianMundur: { judul: 'MENOLAK_TAWARAN' | 'MUNDUR'; jumlah: number; perAlasan: { label: string | null; jumlah: number }[] }[];
  }[];
  waktu: RingkasTahap[];
  /** Lamaran masuk → bergabung (jam kalender). */
  masukSampaiBergabung: Statistik;
  /** Lowongan dibuka → bergabung pertama (hanya kalau satu lowongan dipilih). */
  dibukaSampaiBergabungPertama: number | null;
  dataUjiDisaring: number;
  emailTerusanHrd: number;
  tahunTanpaLibur: string[];
  /** Pengaturan → Batas "diam" yang dipakai menghitung `lewat` — kalimat kartu menyebutnya. */
  batasDiam: BatasDiam;
};

const JAM_MS = 3_600_000;

export async function bacaRingkasanKandidat(s: SaringKandidat, sekarang: Date = new Date()): Promise<RingkasanKandidat> {
  const dari = awalPeriode(s.periode, sekarang);
  // Hari libur yang BERLAKU (database menang, berkas cadangan) — fitur #8.
  // Jam kerja & batas "diam" dari Pengaturan (3 Desember 2026); gagal dibaca = bawaan.
  const [kalender, BATAS_DIAM, daftarAlasan] = await Promise.all([muatKalender().then((k) => k.k), muatSatu('BATAS_DIAM'), muatAlasan()]);
  // Saringan lowongan/departemen untuk SELURUH bagian.
  // Lamaran GANDA (27 Nov 2026) tidak dihitung di bagian mana pun — saringan ini dibawa
  // `where` ke seluruh kueri di bawah.
  const where: Prisma.ApplicationWhereInput = {
    AND: [
      BUKAN_GANDA,
      s.positionId ? { positionId: s.positionId } : s.departemenId ? { position: { departemenId: s.departemenId } } : {},
    ],
  };

  // Optimasi #3 (30 Nov 2026): bacaan yang hanya bergantung pada SARINGAN ikut gelombang
  // pertama; yang bergantung pada tab digabung jadi gelombang kedua. Dulu ±10 langkah berurutan.
  const [corong, kotak, lowongan, surat, aktifDalamPeriode, emailHrd, lamaranPertama, posisiBuka] = await Promise.all([
    // Tanpa saringan lowongan/departemen = corong penuh yang juga dibaca layout (optimasi #1).
    // Corong memang sudah menolak GANDA, jadi BUKAN_GANDA tidak mengubah isinya.
    !s.positionId && !s.departemenId ? corongPenuhSekali() : bacaCorongRingkas(where),
    prisma.application.findMany({
      where: { ...KOTAK_MASUK, ...where },
      select: { id: true, status: true, receivedAt: true },
    }),
    ringkasLowonganSekali(),
    suratGagalSekali(),
    // Waktu per tahap: lamaran yang punya kejadian dalam periode.
    prisma.riwayatTahap.groupBy({
      by: ['applicationId'],
      where: { terjadiPada: { gte: dari }, application: where },
    }),
    prisma.application.count({
      where: { ...where, applicantEmail: { equals: 'hrd@infarm.co.id', mode: 'insensitive' } },
    }),
    // 'Semua periode' berawal 1970 — rentang libur dibatasi ke tahun lamaran pertama yang ada.
    s.periode === 'SEMUA'
      ? prisma.application.findFirst({ where, orderBy: { receivedAt: 'asc' }, select: { receivedAt: true } })
      : Promise.resolve(null),
    // Tanggal buka lowongan — dipakai hanya kalau ada yang bergabung (lihat di bawah).
    s.positionId
      ? prisma.position.findUnique({ where: { id: s.positionId }, select: { openAt: true, createdAt: true } })
      : Promise.resolve(null),
  ]);
  const paketPer = new Map(lowongan.map((l) => [l.id, l.memakai]));
  const ringkas = ringkasTabCorong(corong, paketPer, sekarang);
  const kotakNew = kotak.filter((k) => k.status === ApplicationStatus.NEW);
  const kotakIgnored = kotak.filter((k) => k.status === ApplicationStatus.IGNORED);

  const id = (tab: TabLamaran) => ringkas.idPerTab[tab] ?? [];
  const idKeadaan = (tab: TabLamaran, k: KeadaanBaris): string[] => ringkas.idPerKeadaan[tab]?.[k] ?? [];
  const jumlahTab = (tab: TabLamaran) =>
    (ringkas.jumlah[tab] ?? 0) + (tab === 'BELUM_SCREENING' ? kotakNew.length : tab === 'TIDAK_LOLOS' ? kotakIgnored.length : 0);

  // ---------- jam-jam penanda "diam" (satu kueri per jenis, hanya id yang perlu) ----------
  const idWa = idKeadaan('LOLOS_CV', 'MENUNGGU_WA');
  const idSiap = idKeadaan('PSIKOTES', 'SIAP_DITINJAU');
  const idBelumMulai = idKeadaan('PSIKOTES', 'MENUNGGU_KANDIDAT');
  // Tab Hasil interview digabung (9j): yang menunggu keputusan = keadaan Perlu keputusan.
  const idHasil = idKeadaan('INTERVIEW', 'PERLU_KEPUTUSAN');
  const idInboxCorong = id('BELUM_SCREENING');
  const idBerjalan = TAB_PERJALANAN.filter((t) => t !== 'BELUM_SCREENING').flatMap((t) => id(t));
  const idKeluar = [...id('TIDAK_LOLOS'), ...id('MENGUNDURKAN_DIRI'), ...id('CADANGAN')];
  const idWaktu = aktifDalamPeriode.map((x) => x.applicationId);
  const [waRows, sesiRows, inboxCorong, masukTab, keluarRows, barisWaktu, infoWaktu] = await Promise.all([
    idWa.length
      ? prisma.screeningSubmission.findMany({
          where: { applicationId: { in: idWa }, jenis: 'PRESCREENING_WA' },
          select: { applicationId: true, createdAt: true },
        })
      : [],
    [...idSiap, ...idBelumMulai, ...idHasil].length
      ? prisma.application.findMany({
          where: { id: { in: [...idSiap, ...idBelumMulai, ...idHasil] } },
          select: {
            id: true,
            testSession: { select: { createdAt: true, completedAt: true, interviewAt: true, interviewMinutes: true } },
          },
        })
      : [],
    idInboxCorong.length
      ? prisma.application.findMany({ where: { id: { in: idInboxCorong } }, select: { receivedAt: true } })
      : [],
    // Posisi sekarang: tertua per tab, dari riwayat (DB: MAX per lamaran × tab).
    idBerjalan.length
      ? prisma.riwayatTahap.groupBy({
          by: ['applicationId', 'tahapTujuan'],
          where: { applicationId: { in: idBerjalan } },
          _max: { terjadiPada: true },
        })
      : Promise.resolve([]),
    // Keluar dari proses.
    prisma.application.findMany({
      where: {
        OR: [{ id: { in: idKeluar } }, { ...KOTAK_MASUK, ...where, status: ApplicationStatus.IGNORED }],
      },
      select: {
        id: true,
        tahapKeluar: true,
        tahapCadangan: true,
        alasanTidakLolos: true,
        alasanTidakLolosKode: true,
        alasanMundur: true,
        testSession: { select: { status: true, progress: { select: { offerStatus: true, offerDeclineReason: true } } } },
        applicantName: true,
        applicantEmail: true,
        position: { select: { name: true } },
      },
    }),
    // Waktu per tahap: seluruh riwayat lamaran yang aktif dalam periode.
    idWaktu.length
      ? prisma.riwayatTahap.findMany({
          where: { applicationId: { in: idWaktu } },
          orderBy: [{ applicationId: 'asc' }, { terjadiPada: 'asc' }, { dicatatPada: 'asc' }],
          select: { applicationId: true, keadaan: true, tahapAsal: true, tahapTujuan: true, terjadiPada: true, jadwalPada: true },
        })
      : Promise.resolve([]),
    idWaktu.length
      ? prisma.application.findMany({
          where: { id: { in: idWaktu } },
          select: {
            id: true,
            applicantName: true,
            applicantEmail: true,
            position: { select: { name: true } },
            // Lowongan tes teknis saja (9i Tahap 10): bagian waktunya dibaca dari sesinya.
            testSession: { select: { alur: true, _count: { select: { attempts: true } } } },
          },
        })
      : Promise.resolve([]),
  ]);
  const lewatHari = (t: Date | null | undefined, batas: number) => (t ? hariKerjaSejak(t, sekarang, kalender) > batas : false);
  const sesiPer = new Map(sesiRows.map((r) => [r.id, r.testSession]));
  const inboxJam = [...kotakNew.map((k) => k.receivedAt), ...inboxCorong.map((k) => k.receivedAt)];

  // ---------- Posisi sekarang: tertua per tab, dari riwayat (`masukTab`, dibaca di atas) ----------
  const masukPer = new Map(masukTab.map((m) => [`${m.applicationId}|${m.tahapTujuan}`, m._max.terjadiPada]));
  const tertuaJam = (tab: TabLamaran): number | null => {
    if (tab === 'BELUM_SCREENING') {
      const t = inboxJam.length ? Math.min(...inboxJam.map((x) => x.getTime())) : null;
      return t === null ? null : (sekarang.getTime() - t) / JAM_MS;
    }
    const jam = id(tab)
      .map((x) => masukPer.get(`${x}|${tab}`))
      .filter((x): x is Date => x instanceof Date)
      .map((x) => (sekarang.getTime() - x.getTime()) / JAM_MS);
    return jam.length ? Math.max(...jam) : null;
  };

  // ---------- Keluar dari proses (data uji disaring; `keluarRows` dibaca di atas) ----------
  const tabPer = new Map<string, 'TIDAK_LOLOS' | 'MENGUNDURKAN_DIRI' | 'CADANGAN'>();
  for (const t of ['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI', 'CADANGAN'] as const) for (const x of id(t)) tabPer.set(x, t);
  for (const k of kotakIgnored) tabPer.set(k.id, 'TIDAK_LOLOS');
  // Id, bukan hitungan (review HRD 10 Desember 2026): satu lamaran uji bisa ada di
  // Keluar DAN Waktu, dan menjumlahkan keduanya membuat angkanya lebih besar dari
  // jumlah lamaran ujinya sendiri.
  const ujiDisaring = new Set<string>();
  const keluarHitung = new Map<string, Map<string | null, number>>();
  const alasanHitung = new Map<string, number>();
  const mundurHitung = { MENOLAK_TAWARAN: new Map<string | null, number>(), MUNDUR: new Map<string | null, number>() };
  for (const r of keluarRows) {
    if (!s.sertakanUji && dataUji({ nama: r.applicantName, email: r.applicantEmail, lowongan: r.position?.name ?? null })) {
      ujiDisaring.add(r.id);
      continue;
    }
    const k = tabPer.get(r.id);
    if (!k) continue;
    const tahap = k === 'CADANGAN' ? r.tahapCadangan : r.tahapKeluar;
    const m = keluarHitung.get(k) ?? new Map<string | null, number>();
    m.set(tahap ?? null, (m.get(tahap ?? null) ?? 0) + 1);
    keluarHitung.set(k, m);
    if (k === 'TIDAK_LOLOS') {
      const g = golonganTidakLolos(kodeTidakLolos(r), r.testSession?.status);
      alasanHitung.set(g, (alasanHitung.get(g) ?? 0) + 1);
    }
    if (k === 'MENGUNDURKAN_DIRI') {
      const p = r.testSession?.progress;
      const tolak = p?.offerStatus === 'DECLINED';
      const label = tolak
        ? p?.offerDeclineReason
          ? labelAlasan(daftarAlasan, 'TOLAK_TAWARAN', p.offerDeclineReason)
          : null
        : (cariAlasan(daftarAlasan, 'MUNDUR', r.alasanMundur)?.label ?? null);
      const m = mundurHitung[tolak ? 'MENOLAK_TAWARAN' : 'MUNDUR'];
      m.set(label, (m.get(label) ?? 0) + 1);
    }
  }
  const keluar = (['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI', 'CADANGAN'] as const).map((kelompok) => {
    const m = keluarHitung.get(kelompok) ?? new Map();
    const perTahap = [...m.entries()]
      .map(([tahap, jumlah]) => ({ tahap: tahap as TabLamaran | null, jumlah }))
      .sort((a, b) => (TAB_PERJALANAN.indexOf(a.tahap as never) + 99 * Number(a.tahap === null)) - (TAB_PERJALANAN.indexOf(b.tahap as never) + 99 * Number(b.tahap === null)));
    const perAlasan =
      kelompok === 'TIDAK_LOLOS'
        ? [...new Set([...golonganUrut(daftarAlasan), ...alasanHitung.keys()])]
            .map((alasan) => ({
              alasan,
              label: alasan === 'TANPA' ? 'alasan tidak tercatat' : alasan === 'SESI_DIBATALKAN' ? 'Sesi dibatalkan' : (labelAlasan(daftarAlasan, 'TIDAK_LOLOS', alasan) ?? alasan),
              jumlah: alasanHitung.get(alasan) ?? 0,
            }))
            .filter((x) => x.jumlah > 0)
        : [];
    const rincianMundur =
      kelompok === 'MENGUNDURKAN_DIRI'
        ? (['MENOLAK_TAWARAN', 'MUNDUR'] as const)
            .map((judul) => {
              const perAlasan = [...mundurHitung[judul].entries()]
                .map(([label, jumlah]) => ({ label, jumlah }))
                .sort((a, b) => b.jumlah - a.jumlah);
              return { judul, jumlah: perAlasan.reduce((a, x) => a + x.jumlah, 0), perAlasan };
            })
            .filter((x) => x.jumlah > 0)
        : [];
    return { kelompok, total: perTahap.reduce((a, x) => a + x.jumlah, 0), perTahap, perAlasan, rincianMundur };
  });

  // ---------- Waktu per tahap ----------
  // (`aktifDalamPeriode`, `barisWaktu`, `infoWaktu` dibaca di atas.)
  const ujiWaktu = new Set(
    infoWaktu.filter((a) => dataUji({ nama: a.applicantName, email: a.applicantEmail, lowongan: a.position?.name ?? null })).map((a) => a.id),
  );
  const perLamaran = new Map<string, BarisRiwayat[]>();
  for (const b of barisWaktu) {
    if (ujiWaktu.has(b.applicationId)) continue;
    perLamaran.set(b.applicationId, [...(perLamaran.get(b.applicationId) ?? []), b]);
  }
  const teknisSaja = new Set(
    infoWaktu
      .filter((a) => sesiTesTeknisSaja(a.testSession ? { alur: a.testSession.alur, jumlahTes: a.testSession._count.attempts } : null))
      .map((a) => a.id),
  );
  const hasilSelang = [...perLamaran.entries()].map(([id, b]) =>
    selangLamaran(b, sekarang, kalender, { tesTeknisSaja: teknisSaja.has(id) }),
  );
  const waktu = ringkasWaktu(hasilSelang, dari, sekarang);

  // Lamaran masuk → bergabung (jadwal bergabung dalam periode), jam kalender.
  const masukBergabung: number[] = [];
  let bergabungPertama: number | null = null;
  for (const b of perLamaran.values()) {
    const diterima = b.find((x) => x.keadaan === 'diterima');
    const gabung = b.find((x) => x.keadaan === 'bergabung' && x.jadwalPada);
    if (diterima && gabung?.jadwalPada && gabung.jadwalPada >= dari && gabung.jadwalPada <= sekarang) {
      masukBergabung.push(Math.max(0, (gabung.jadwalPada.getTime() - diterima.terjadiPada.getTime()) / JAM_MS));
      if (bergabungPertama === null || gabung.jadwalPada.getTime() < bergabungPertama) bergabungPertama = gabung.jadwalPada.getTime();
    }
  }
  let dibukaSampaiBergabungPertama: number | null = null;
  if (s.positionId && bergabungPertama !== null) {
    const buka = posisiBuka?.openAt ?? posisiBuka?.createdAt ?? null;
    if (buka) dibukaSampaiBergabungPertama = Math.max(0, (bergabungPertama - buka.getTime()) / JAM_MS);
  }


  const posisi = TAB_PERJALANAN.map((tab) => ({ tab, jumlah: jumlahTab(tab), tertuaJam: tab === 'BERGABUNG' ? null : tertuaJam(tab) }));

  return {
    perluTindakan: {
      inbox: {
        jumlah: jumlahTab('BELUM_SCREENING'),
        tertuaJam: tertuaJam('BELUM_SCREENING'),
        lewat: inboxJam.filter((t) => lewatHari(t, BATAS_DIAM.inbox)).length,
      },
      wa: {
        jumlah: idWa.length,
        lewat: idWa.filter((x) => lewatHari(waRows.find((w) => w.applicationId === x)?.createdAt, BATAS_DIAM.prescreeningWa)).length,
      },
      psikotes: {
        jumlah: idSiap.length,
        lewat: idSiap.filter((x) => lewatHari(sesiPer.get(x)?.completedAt, BATAS_DIAM.hasilMenungguKeputusan)).length,
        belumMulaiLewat: idBelumMulai.filter((x) => lewatHari(sesiPer.get(x)?.createdAt, BATAS_DIAM.psikotesBelumMulai)).length,
      },
      hasilInterview: {
        jumlah: idHasil.length,
        lewat: idHasil.filter((x) => {
          const sesi = sesiPer.get(x);
          if (!sesi?.interviewAt) return false;
          return lewatHari(new Date(sesi.interviewAt.getTime() + (sesi.interviewMinutes ?? 0) * 60_000), BATAS_DIAM.hasilMenungguKeputusan);
        }).length,
      },
      surat,
      pengaturan: lowongan.filter((l) => l.status !== 'DITUTUP' && l.templatePrescreeningKurang).length,
      ditinjau: perluDitinjauDari(ringkas.perKeadaan),
    },
    posisi,
    berjalan: posisi.filter((p) => p.tab !== 'BERGABUNG').reduce((a, p) => a + p.jumlah, 0),
    keluar,
    waktu,
    masukSampaiBergabung: statistik(masukBergabung),
    dibukaSampaiBergabungPertama,
    dataUjiDisaring: s.sertakanUji ? 0 : new Set([...ujiDisaring, ...ujiWaktu]).size,
    emailTerusanHrd: emailHrd,
    // 'Semua periode' berawal 1970 — rentang libur dibatasi ke tahun lamaran pertama yang ada.
    tahunTanpaLibur: tahunTanpaLibur(s.periode === 'SEMUA' ? (lamaranPertama?.receivedAt ?? sekarang) : dari, sekarang, kalender),
    batasDiam: BATAS_DIAM,
  };
}

/** Riwayat beberapa lamaran untuk "Perjalanan kandidat" di rincian daftar. */
export async function riwayatLamaran(ids: string[]): Promise<Map<string, BarisRiwayat[]>> {
  if (!ids.length) return new Map();
  const baris = await prisma.riwayatTahap.findMany({
    where: {
      applicationId: { in: ids },
      // Jam "kandidat menjawab" yang dulu diketik HRD (baris `menjawab` ber-`oleh`,
      // data sebelum 9g) disembunyikan. Barisnya tetap tersimpan; `menjawab` dari kandidat
      // sendiri (tautan /s/, tanpa `oleh`) tetap tampil.
      NOT: { keadaan: 'menjawab', olehId: { not: null } },
    },
    orderBy: [{ terjadiPada: 'asc' }, { dicatatPada: 'asc' }],
    select: { applicationId: true, keadaan: true, tahapAsal: true, tahapTujuan: true, terjadiPada: true, jadwalPada: true },
  });
  const per = new Map<string, BarisRiwayat[]>();
  for (const b of baris) per.set(b.applicationId, [...(per.get(b.applicationId) ?? []), b]);
  return per;
}

export { emailTerusanHrd };
