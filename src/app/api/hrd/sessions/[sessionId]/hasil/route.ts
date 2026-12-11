import { bacaKejadian } from '@/lib/catatan-pengerjaan-db';
import { kalimatCatatanPengerjaan } from '@/lib/catatan-pengerjaan';
import { detikPengerjaanTes } from '@/lib/lama-tes';
import { NextResponse } from 'next/server';
import { detikDariCatatan, kalimatTerputus, ringkasTerputus } from '@/lib/koneksi-terputus';
import { labelVersiPaket } from '@/lib/kunci-paket';
import { sebutanVersi, sebutanVersiNorma } from '@/lib/norma';
import { kunciTafsir, tafsirUntukHasil } from '@/lib/tafsir-simpan';
import { Prisma, ResultStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { bolehDibandingkan, ringkasHasil } from '@/lib/hasil-ringkas';
import { sebutanPosisi } from '@/lib/lowongan';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';
import { bacaCatatanPerangkat } from '@/lib/perangkat-ganda-simpan';
import { bacaTabSatuLamaran, dasarTidakLolos } from '@/lib/hitung-tab';
import { bolehTambahTesTeknisDiPsikotes } from '@/lib/tahap';
import { keputusanHasilTes, pilihTidakLolos } from '@/lib/tidak-lolos';
import { hasilAttempt } from '@/lib/hasil-rujukan-baca';
import { adaRingkasan, aiNyala } from '@/lib/ai/ai-db';

export const dynamic = 'force-dynamic';

/**
 * Intisari hasil seluruh test satu kandidat, untuk jendela "Tinjau hasil
 * psikotes" di halaman Progress rekrutmen.
 *
 * **Dibaca saat jendelanya dibuka**, bukan ikut dimuat bersama daftar lamaran —
 * alasannya sama dengan jendela tinjau jawaban screening: satu hasil memuat
 * angka seluruh testnya, dan memuat itu untuk ratusan lamaran berarti
 * mengirimkan hampir semuanya ke browser tanpa ada yang membukanya.
 *
 * Halaman hasil gabungan (`/hrd/sessions/[id]/hasil`) TETAP ada dan tetap jadi
 * rujukan lengkap. Yang di sini cukup untuk memutuskan lanjut atau tidak;
 * begitu perlu lebih, tautannya ada di tiap baris.
 */
/** Hasil satu attempt — dipakai untuk attempt ini DAN attempt yang dirujuknya. */
const PILIH_RESULT = {
  select: {
    id: true,
    status: true,
    summary: true,
    warnings: true,
    tafsirVersiId: true,
    tafsirVersi: { select: { versi: true } },
    // Versi norma (21 Oktober 2026): jendela menyebut "dihitung dengan
    // norma versi …", dan salinan yang dilihat user kalau berbeda.
    normTableId: true,
    calculationRun: true,
    normTable: { select: { name: true, version: true, effectiveFrom: true, createdAt: true } },
    terkirim: {
      select: {
        normTableId: true,
        tafsirVersiId: true,
        calculationRun: true,
        normTable: { select: { name: true, version: true, effectiveFrom: true, createdAt: true } },
        resultLink: { select: { nama: true } },
      },
    },
  },
} satisfies { select: Prisma.TestResultSelect };

const isiHasil = {
  id: true,
  status: true,
  hiringDecision: true,
  decisionNote: true,
  decidedAt: true,
  completedAt: true,
  // R5: "masih mengerjakan" butuh tahu apakah linknya masih hidup.
  expiresAt: true,
  invitedEmail: true,
  // Tes disusun khusus (12 November 2026) — disebut di kepala Tinjau hasil.
  tesKhususPada: true,
  // Hasil psikotes lama dipakai (R-05, 27 Nov 2026).
  hasilDipakaiPada: true,
  candidate: { select: { fullName: true, email: true, positionApplied: true } },
  position: { select: { name: true, jabatan: true, posisi: true } },
  decidedBy: { select: { name: true } },
  // Alur gabung (9i Tahap 7): tab "Tes teknis" juga saat belum dijawab (terkunci / belum).
  alur: true,
  simulasi: true,
  tesTeknis: { where: { jenis: 'UJIAN' }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, status: true, agreedAt: true } },
  attempts: {
    orderBy: { sequence: 'asc' },
    select: {
      id: true,
      status: true,
      submittedAt: true,
      // Catatan pengerjaan (putaran 4): "lama N mnt dari M mnt".
      startedAt: true,
      durationSeconds: true,
      // `scoringMethod` ikut karena dua bentuk Kraepelin memakai `type` yang
      // sama — itulah satu-satunya yang membedakan kartu hasilnya, dan
      // angkanya tidak boleh saling dibandingkan.
      // `code` (21 Oktober 2026): label tab = nama asli + nama samaran, dan
      // samarannya dipetakan dari KODE (`nama-tes.ts`), bukan dari jenis.
      testDefinitionId: true,
      testDefinition: { select: { name: true, code: true, type: true, scoringMethod: true, config: true } },
      result: PILIH_RESULT,
      // Hasil psikotes LAMA dipakai (27 Nov 2026): hasilnya milik attempt yang dirujuk.
      hasilDari: {
        select: {
          submittedAt: true,
          startedAt: true,
          result: PILIH_RESULT,
          testSession: {
            select: { lamaranPemilik: { select: { receivedAt: true } }, position: { select: { name: true, jabatan: true, posisi: true } } },
          },
        },
      },
    },
  },
  // Jawaban form screening ikut ditautkan supaya jendela hasil punya tab
  // "Hasil form": keputusan setelah tes dibaca bersama apa yang orang itu
  // tuliskan di awal, dan membuka dua jendela untuk satu orang berarti salah
  // satunya ditutup sebelum sempat dibaca.
  applications: {
    orderBy: { receivedAt: 'desc' },
    take: 1,
    select: {
      // Aturan keputusan dihitung ulang untuk lamaran ini (lihat `keputusan` di bawah).
      id: true,
      // Nama untuk sesi tanpa tes (Lolos CV → langsung interview): kandidatnya
      // tidak pernah mengisi formulir data diri, jadi namanya hanya ada di sini.
      applicantName: true,
      /**
       * `take: 4`, BUKAN 1 (29 Agustus 2026).
       *
       * Sejak tautannya dipecah jadi FORM dan UJIAN, satu orang memegang dua
       * baris. `take: 1` mengambil yang paling akhir diterbitkan — dan karena
       * form kandidat sekarang berangkat bersama undangan interview, yang
       * paling akhir hampir selalu FORM. Akibatnya tab "Ujian tulis" menyaring
       * jawaban ujian dari baris yang tidak pernah memuat ujian, lalu tampil
       * kosong **tanpa satu pun error** — ujian yang sudah dikerjakan orang
       * terbaca seolah tidak pernah ada.
       *
       * Empat cukup untuk dua jenis beserta satu penerbitan ulang masing-masing.
       */
      // `take: 8` sejak ada tiga jenis tautan (20 Oktober 2026).
      screenings: {
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          status: true,
          jenis: true,
          namaDiisi: true,
          agreementId: true,
          // Prescreening lewat WhatsApp (20 Oktober 2026, siang): tidak ada
          // jawaban, yang dibaca keputusan HRD-nya.
          createdAt: true,
          // Catatan pengerjaan tes teknis alur lama (putaran 4).
          agreedAt: true,
          hasilTinjauan: true,
          reviewedAt: true,
          reviewedBy: { select: { name: true } },
          // Label versi paket (9i C4): form tes teknis yang DIBEKUKAN tautannya.
          forms: { orderBy: { sequence: 'asc' }, select: { form: { select: { judul: true, version: true } } } },
        },
      },
    },
  },
} satisfies Prisma.TestSessionSelect;

/**
 * Jawaban terakhir yang benar-benar MASUK untuk satu jenis tautan.
 *
 * Ditulis sekali karena dipakai dua kali — form dan ujian. Kalau masing-masing
 * menyaringnya sendiri, suatu hari salah satunya lupa memeriksa `SETUJU`, dan
 * yang terjadi adalah tab yang mengajak dibuka lalu ternyata kosong.
 *
 * Daftarnya sudah urut terbaru dulu, jadi `find` yang pertama cocok memang yang
 * paling akhir diterbitkan.
 */
function jawabanTerakhir(
  daftar: { id: string; status: string; jenis: string; namaDiisi: string | null }[],
  jenis: 'FORM' | 'UJIAN' | 'PRESCREENING',
): string | null {
  // TIDAK_BERSEDIA yang berjawaban ikut (20 Oktober 2026): kandidat yang tidak
  // menyetujui SoW tetap mengirim jawabannya. Lihat `sudahDijawab()`.
  return (
    daftar.find(
      (s) =>
        s.jenis === jenis &&
        (s.status === 'SETUJU' || (s.status === 'TIDAK_BERSEDIA' && s.namaDiisi !== null)),
    )?.id ?? null
  );
}

export async function GET(_req: Request, props: { params: Promise<{ sessionId: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const mentah = await prisma.testSession.findUnique({
    where: { id: params.sessionId },
    select: isiHasil,
  });
  if (!mentah) return NextResponse.json({ message: 'Sesi tidak ditemukan.' }, { status: 404 });
  // Attempt RUJUKAN (hasil psikotes lama, 27 Nov 2026): hasilnya dibaca dari attempt asal —
  // satu tempat, supaya seluruh baris di bawah tetap membaca `a.result`.
  const sesi = { ...mentah, attempts: mentah.attempts.map((a) => ({ ...a, result: hasilAttempt(a) })) };

  const sasaranAttempt = sesi.attempts.map((a) => `attempt:${a.id}`);
  const lamaranId = sesi.applications[0]?.id ?? null;
  /**
   * Seluruh bacaan sesudah sesi diketahui DIJALANKAN BERSAMAAN (optimasi #3, 30 November
   * 2026) — keenamnya hanya bergantung pada sesi, tidak pada satu sama lain. Pemeriksaan
   * izin dan pembacaan sesi tetap paling depan. Penjelasan tiap bacaan ada di tempat hasilnya
   * dipakai di bawah.
   */
  /**
   * Catatan pengerjaan (putaran 4): sasaran tiap attempt + tautan tes teknis TERAKHIR
   * (alur gabung: milik sesi; alur lama: tautan UJIAN lamaran). KETERANGAN untuk HRD.
   */
  const tautanTeknis =
    sesi.alur === 'GABUNG'
      ? (sesi.tesTeknis[0] ?? null)
      : (sesi.applications[0]?.screenings.find((s) => s.jenis === 'UJIAN') ?? null);
  const [isiTafsir, laporanTidakTerkirim, barisTanpaCadangan, laporanTerputus, catatanPerangkat, keputusanSegar, kejadianKerja] = await Promise.all([
    // Kalimat Kraepelin & CFIT dari versi tafsir yang dipakai tiap hasil.
    tafsirUntukHasil(
      sesi.attempts.map((a) => ({
        tafsirVersiId: a.result?.tafsirVersiId ?? null,
        testDefinitionId: a.testDefinitionId,
        scoringMethod: a.testDefinition.scoringMethod,
      })),
    ),
    prisma.catatanPengaturan
      .findMany({
        where: { jenis: 'JAWABAN_TIDAK_TERKIRIM', sasaran: { in: sasaranAttempt } },
        select: { sasaran: true, sesudah: true },
      })
      .catch(() => []),
    prisma.catatanPengaturan
      .findMany({
        where: { jenis: 'CADANGAN_PERANGKAT_DITOLAK', sasaran: { in: sasaranAttempt } },
        select: { sasaran: true },
      })
      .catch(() => []),
    prisma.catatanPengaturan
      .findMany({
        where: { jenis: 'KONEKSI_TERPUTUS', sasaran: { in: sasaranAttempt } },
        select: { sasaran: true, sesudah: true },
      })
      .catch(() => []),
    bacaCatatanPerangkat(sesi.attempts.map((a) => a.id)),
    // (urutan Promise.all: catatanPerangkat, keputusanSegar, lalu kejadianKerja di ujung)
    lamaranId
      ? bacaTabSatuLamaran(lamaranId)
          .then((p) => {
            if (!p) return null;
            const dasar = dasarTidakLolos(p.lamaran, p.tab, p.keadaan, sesi.candidate !== null);
            // "Tambahkan tes teknis ke link" di tab Psikotes (24 November 2026 sore).
            const tambahTesTeknis = bolehTambahTesTeknisDiPsikotes(p.lamaran, p.tab, new Date());
            return { tes: keputusanHasilTes(dasar, { tambahTesTeknis }), tidakLolos: pilihTidakLolos(dasar), tambahTesTeknis };
          })
          .catch(() => null)
      : Promise.resolve(null),
    bacaKejadian([...sasaranAttempt, ...(tautanTeknis ? [`tes-teknis:${tautanTeknis.id}`] : [])]),
  ]);
  /** "Catatan pengerjaan: …" per attempt — null untuk hasil lama yang dirujuk (bukan pengerjaan sesi ini). */
  const catatanKerjaOf = (a: (typeof sesi.attempts)[number]): string | null => {
    if (a.hasilDari || !a.startedAt) return null;
    const k = kejadianKerja.get(`attempt:${a.id}`) ?? { keluar: [], tempel: [], mulai: null };
    return kalimatCatatanPengerjaan({
      lamaMs: a.submittedAt ? a.submittedAt.getTime() - a.startedAt.getTime() : null,
      batasMs: detikPengerjaanTes({ durationSeconds: a.durationSeconds, scoringMethod: a.testDefinition.scoringMethod, config: a.testDefinition.config }) * 1000,
      keluar: k.keluar,
      tempel: null,
      perangkat: catatanPerangkat.get(a.id)?.jumlahPerangkat ?? 1,
    });
  };
  const catatanTesTeknis = (() => {
    if (!tautanTeknis || tautanTeknis.status === 'MENUNGGU') return null;
    const k = kejadianKerja.get(`tes-teknis:${tautanTeknis.id}`) ?? { keluar: [], tempel: [], mulai: null };
    return kalimatCatatanPengerjaan({
      lamaMs: k.mulai && tautanTeknis.agreedAt ? Math.max(0, tautanTeknis.agreedAt.getTime() - k.mulai.getTime()) : null,
      batasMs: null,
      keluar: k.keluar,
      tempel: k.tempel,
      // Tes teknis belum punya pelacak perangkat — tidak disebut daripada ditebak.
      perangkat: null,
    });
  })();
  const tafsirCfitOf = (a: (typeof sesi.attempts)[number]) => {
    const t = isiTafsir.get(kunciTafsir({ tafsirVersiId: a.result?.tafsirVersiId ?? null, testDefinitionId: a.testDefinitionId }));
    return t?.kode === 'CFIT' ? t : undefined;
  };
  // K05 (17 November 2026): laporan peramban kandidat, jawaban yang tidak sampai
  // ke server. KETERANGAN untuk HRD — skornya tidak berubah. Tidak pernah ke /u.
  // (`laporanTidakTerkirim` dibaca bersama di atas.)
  // J1 (audit 18 November 2026): perangkat kandidat menolak salinan jawaban.
  const tanpaCadangan = new Set(barisTanpaCadangan.map((c) => c.sasaran));
  const tidakTerkirimOf = (attemptId: string) =>
    Math.max(
      0,
      ...laporanTidakTerkirim
        .filter((c) => c.sasaran === `attempt:${attemptId}`)
        .map((c) => Number((c.sesudah as { jumlah?: unknown } | null)?.jumlah) || 0),
    );
  // T048 (18 November 2026): Kraepelin kotak — koneksi terputus ≥15 dtk. HRD saja.
  // (`laporanTerputus` dibaca bersama di atas.)
  const terputusOf = (attemptId: string) => {
    const r = ringkasTerputus(
      laporanTerputus.filter((c) => c.sasaran === `attempt:${attemptId}`).map((c) => detikDariCatatan(c.sesudah)),
    );
    return r ? kalimatTerputus(r) : null;
  };
  // A1 & A7 (uji manual 20 November 2026): gambar CFIT yang tidak termuat dan
  // tes yang dikerjakan dari lebih dari satu perangkat. Keterangan HRD saja.
  // (`catatanPerangkat` dibaca bersama di atas.)
  /**
   * Aturan keputusan dihitung SEGAR di server (20 November 2026) — sumber yang
   * sama dengan baris Progress rekrutmen (`dasarTidakLolos()` →
   * `keputusanHasilTes()` & `pilihTidakLolos()`), supaya jendela Tinjau hasil
   * tidak memakai aturan yang basi dari daftar yang dimuat sebelumnya. Null kalau
   * sesi ini tidak bertaut ke lamaran, atau gagal dibaca.
   */
  // (`keputusanSegar` dibaca bersama di atas.)
  const tes = sesi.attempts.map((a) => {
    const hasilSiap =
      a.result !== null &&
      a.result.status !== ResultStatus.PENDING_CALCULATION &&
      a.result.status !== ResultStatus.CALCULATION_FAILED;

    return {
      attemptId: a.id,
      /** R-05: tes ini memakai hasil lamaran lama — tanggal lamaran itu. */
      dariLamaran: a.hasilDari?.testSession.lamaranPemilik?.receivedAt.toISOString() ?? null,
      nama: a.testDefinition.name,
      kode: a.testDefinition.code,
      jenis: a.testDefinition.type as string,
      metodeScoring: a.testDefinition.scoringMethod as string,
      // Summary UTUH, supaya jendelanya bisa menggambar grafik yang sama
      // persis dengan halaman hasil — lewat `ProfilHasil`, satu pemetaan.
      // Hanya dikirim kalau hasilnya siap; JSONB yang setengah jadi lebih
      // berbahaya daripada tidak ada, karena ia tetap tergambar.
      summary: hasilSiap ? a.result?.summary : null,
      statusPengerjaan: a.status as string,
      /** K05: jawaban yang dilaporkan peramban tidak terkirim (0 = tidak ada laporan). */
      tidakTerkirim: tidakTerkirimOf(a.id),
      tanpaCadangan: tanpaCadangan.has(`attempt:${a.id}`),
      terputus: terputusOf(a.id),
      gambarGagal: catatanPerangkat.get(a.id)?.gambarGagal ?? null,
      perangkatGanda: catatanPerangkat.get(a.id)?.perangkatGanda ?? null,
      /** Putaran 4: satu baris abu di atas isi tab — HRD saja, tidak ke /u. */
      catatanPengerjaan: catatanKerjaOf(a),
      dikirimPada: a.submittedAt?.toISOString() ?? null,
      resultId: a.result?.id ?? null,
      /** Kenapa angkanya belum ada — dibedakan dari "sudah ada tapi kosong". */
      statusHasil: (a.result?.status ?? 'BELUM_ADA') as string,
      // Angka dibaca APA ADANYA dari summary; tidak ada yang dihitung di sini.
      // Kalau hasilnya belum siap, daftarnya kosong — bukan diisi nol.
      butir: hasilSiap ? ringkasHasil(a.testDefinition.type, a.result?.summary, tafsirCfitOf(a)) : [],
      peringatan: Array.isArray(a.result?.warnings)
        ? (a.result.warnings as unknown[]).filter((w): w is string => typeof w === 'string')
        : [],
      // Ditandai per test, bukan satu kalimat untuk seluruh layar: menyamakan
      // keduanya membuat IQ berhenti dipakai semestinya dan skor ipsatif
      // dipakai untuk hal yang tidak bisa ditanggungnya.
      bolehDibandingkan: bolehDibandingkan(a.testDefinition.type),
      versiNorma: hasilSiap && a.result ? sebutanVersi(a.result.normTable, a.result.tafsirVersi?.versi ?? null) : null,
      tafsir: hasilSiap
        ? (isiTafsir.get(kunciTafsir({ tafsirVersiId: a.result?.tafsirVersiId ?? null, testDefinitionId: a.testDefinitionId })) ?? null)
        : null,
      // User yang membaca salinan BERBEDA dari hasil sekarang — hasil ke user
      // dibekukan saat dikirim. Disebut, tidak ditautkan: jendela ini tidak
      // punya tautan keluar; perbandingannya di halaman hasil.
      userBeda: hasilSiap && a.result
        ? a.result.terkirim
            .filter(
              (t) =>
                t.normTableId !== a.result!.normTableId ||
                t.tafsirVersiId !== a.result!.tafsirVersiId ||
                t.calculationRun !== a.result!.calculationRun,
            )
            .map((t) => `${t.resultLink.nama} — ${sebutanVersiNorma(t.normTable).replace(/^Dihitung dengan /, '')}`)
        : [],
    };
  });

  // Ringkasan AI (putaran 5): tab "Ringkasan untuk user" kalau fiturnya Nyala. OFF (7 Desember
  // 2026): tab tetap ada, BACA SAJA, hanya untuk sesi yang sudah punya ringkasan.
  const nyalaAi = !sesi.simulasi && (await aiNyala());
  const adaRingkasanAi = !sesi.simulasi && (nyalaAi || (await adaRingkasan(sesi.id)));
  return NextResponse.json({
    ok: true,
    hasil: {
      sesiId: sesi.id,
      tabRingkasanAi: adaRingkasanAi,
      nama: sesi.candidate?.fullName ?? sesi.applications[0]?.applicantName ?? sesi.invitedEmail ?? '(tanpa nama)',
      email: sesi.candidate?.email ?? sesi.invitedEmail ?? null,
      // `sebutanPosisi()` — sumber yang sama dengan kolom Posisi (23 Oktober
      // 2026, M3). Sebelumnya disusun di sini sebagai "jabatan · posisi", yang
      // terbaca "Staff · - Posisi untuk TRIAL" untuk lowongan bernama
      // "Staff - Posisi untuk TRIAL".
      ...(() => {
        const s = sebutanPosisi(sesi.position, sesi.candidate?.positionApplied);
        return { posisi: s.teks, posisiDipetakan: s.dipetakan };
      })(),
      // Label versi paket yang dipakai kandidat ini (9i C4) — dari isi beku:
      // tes per attempt + form tes teknis tautan UJIAN terakhir yang diterbitkan.
      labelPaket: labelVersiPaket({
        tes: sesi.attempts.map((a) => a.testDefinition.name),
        ujian: (sesi.applications[0]?.screenings.find((s) => s.jenis === 'UJIAN')?.forms ?? []).map((f) => ({
          judul: f.form.judul,
          versi: f.form.version,
        })),
      }),
      tesKhusus: sesi.tesKhususPada !== null,
      /**
       * Kotak R-05 "Memakai hasil psikotes dari lamaran lama": kapan HRD memilihnya, dan
       * lamaran mana yang hasilnya dipakai. null = tidak memakai hasil lama.
       */
      rujukan: (() => {
        const asal = sesi.attempts.find((a) => a.hasilDari)?.hasilDari;
        if (!sesi.hasilDipakaiPada || !asal) return null;
        const mulai = sesi.attempts
          .map((a) => a.hasilDari?.startedAt ?? null)
          .filter((d): d is Date => d !== null)
          .sort((x, y) => x.getTime() - y.getTime())[0];
        return {
          dipilihPada: sesi.hasilDipakaiPada.toISOString(),
          dikerjakanPada: (mulai ?? asal.submittedAt)?.toISOString() ?? null,
          lamaranPada: asal.testSession.lamaranPemilik?.receivedAt.toISOString() ?? null,
          posisiLama: asal.testSession.position ? sebutanPosisi(asal.testSession.position, null).teks : null,
          bolehUlang: !sesi.hiringDecision,
        };
      })(),
      /**
       * R5 (uji manual 20 November 2026): kandidat MASIH mengerjakan — link hidup
       * dan ada tes yang belum selesai. Jendela tidak menulis "Menunggu keputusan
       * HRD" maupun "perlu diperiksa" untuk tes yang memang belum dikerjakan.
       */
      masihMengerjakan:
        (sesi.status === 'PENDING' || sesi.status === 'PROFILE_COMPLETED' || sesi.status === 'IN_PROGRESS') &&
        sesi.expiresAt.getTime() > Date.now() &&
        sesi.attempts.some((a) => a.status === 'NOT_STARTED' || a.status === 'IN_PROGRESS'),
      selesaiPada: sesi.completedAt?.toISOString() ?? null,
      keputusan: sesi.hiringDecision as string | null,
      catatanKeputusan: sesi.decisionNote,
      diputuskanOleh: sesi.decidedBy?.name ?? null,
      diputuskanPada: sesi.decidedAt?.toISOString() ?? null,
      // Hanya jawaban yang benar-benar MASUK yang punya isi untuk dibaca.
      // Tautan yang belum dijawab tidak diberi tab — tab kosong mengajak orang
      // membukanya lalu menemukan tidak ada apa-apa.
      //
      // DUA id, bukan satu: form kandidat dan ujian tulis sekarang dua baris
      // yang berdiri sendiri, dan satu id berarti salah satunya tidak pernah
      // terbaca. Yang diambil selalu yang PALING AKHIR per jenis — penerbitan
      // ulang mematikan yang lama, jadi yang lama bukan jawaban yang dicari.
      screeningId: jawabanTerakhir(sesi.applications[0]?.screenings ?? [], 'FORM'),
      ujianId: jawabanTerakhir(sesi.applications[0]?.screenings ?? [], 'UJIAN'),
      // Sesi alur gabung: keadaan tes teknis yang ikut link ini — tab-nya selalu ada
      // (9i butir 7), termasuk saat masih terkunci / belum dijawab.
      alurGabung: sesi.alur === 'GABUNG',
      /** Catatan pengerjaan tab Tes teknis (putaran 4) — null kalau belum dijawab. */
      catatanTesTeknis,
      tesTeknisGabung: sesi.alur === 'GABUNG' && sesi.tesTeknis[0] ? (sesi.tesTeknis[0].status === 'MENUNGGU' ? 'BELUM' : 'DIJAWAB') : null,
      // Tab "Prescreening" (20 Oktober 2026, keputusan HRD bagian 5).
      prescreeningId: jawabanTerakhir(sesi.applications[0]?.screenings ?? [], 'PRESCREENING'),
      // Lencana amber "SoW tidak disetujui" pada tab Prescreening (mockup
      // `Psikotes-TinjauHasil`) — keterangan saja, keputusannya tetap di HRD.
      // Dibaca dari baris yang SAMA dengan tab Prescreening. Tanpa SoW,
      // "tidak bersedia" bukan menolak SoW — tidak ada yang ditolak.
      prescreeningSowDitolak: (() => {
        const id = jawabanTerakhir(sesi.applications[0]?.screenings ?? [], 'PRESCREENING');
        const s = sesi.applications[0]?.screenings.find((x) => x.id === id);
        return Boolean(s && s.status === 'TIDAK_BERSEDIA' && s.agreementId !== null);
      })(),
      // Tab Prescreening untuk mode WhatsApp: keputusan + siapa/kapan (SoW dan
      // catatan disembunyikan sejak 9g, 30 Oktober 2026) — jawabannya ada di WhatsApp.
      // Hanya kalau baris WhatsApp-lah prescreening TERAKHIR orang ini.
      prescreeningWa: (() => {
        const daftar = sesi.applications[0]?.screenings ?? [];
        const terakhir = daftar.find((s) => s.jenis === 'PRESCREENING' || s.jenis === 'PRESCREENING_WA');
        if (!terakhir || terakhir.jenis !== 'PRESCREENING_WA') return null;
        return {
          keputusan: terakhir.hasilTinjauan,
          oleh: terakhir.reviewedBy?.name ?? null,
          pada: terakhir.reviewedAt?.toISOString() ?? null,
          // Baris yang dibuat SAAT keputusan (createdAt = reviewedAt) = WhatsApp tidak
          // pernah dibuka lewat aplikasi; jam pembuatannya bukan jam WA dibuka
          // (review HRD 9 Desember 2026).
          waDibukaPada:
            terakhir.reviewedAt && terakhir.reviewedAt.getTime() === terakhir.createdAt.getTime()
              ? null
              : terakhir.createdAt.toISOString(),
        };
      })(),
      tes,
    },
    keputusan: keputusanSegar,
  });
}
