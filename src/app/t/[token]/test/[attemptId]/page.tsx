import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AttemptStatus, ScoringMethod, TestType } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { assertAttemptOpen, bolehBukaAttempt, resolveCandidateSession, timeState } from '@/lib/candidate-session';
import { AlihWaktuHabis } from './kirim-jawaban';
import { bacaBagianCfit } from '@/lib/cfit';
import { namaUntukKandidat } from '@/lib/nama-tes';
import { terapkanSoalAcak } from '@/lib/kraepelin-soal';
import { batasiSoalSimulasi, simulasiRekamVideo } from '@/lib/simulasi-soal';
import { catatBukaUlangKraepelin } from '@/lib/koneksi-terputus-simpan';
import { alamatVideo, kunciVideoBagianCfit, kunciVideoPembuka } from '@/lib/video-instruksi';
import { videoTersedia } from '@/lib/video-storage';
import { bacaTautanVideo } from '@/lib/video-tautan';
import { idYoutubeDari, pilihSumberVideo, type SumberVideo } from '@/lib/video-youtube';
import BelbinRunner from './BelbinRunner';
import CfitRunner from './CfitRunner';
import DiscRunner from './DiscRunner';
import KraepelinGridRunner from './KraepelinGridRunner';
import KraepelinRunner from './KraepelinRunner';
import PapiRunner from './PapiRunner';
import StartPanel from './StartPanel';
import PemberitahuanVersi from '@/app/_ui/PemberitahuanVersi';
import SegarkanSaatKembali from '../../../SegarkanSaatKembali';

export const dynamic = 'force-dynamic';

async function IsiHalamanTes(
  props: {
    params: Promise<{ token: string; attemptId: string }>;
  }
) {
  const params = await props.params;
  const guard = await resolveCandidateSession(params.token);
  if (!guard.ok) redirect(`/t/${params.token}`);
  if (!guard.session.candidateId) redirect(`/t/${params.token}/profile`);

  const inSession = guard.session.attempts.find((a) => a.id === params.attemptId);
  // Tes yang sudah dikeluarkan lewat "Ubah tes" (12 November 2026, link tetap sama):
  // halaman lama kandidat masih menautkannya. Kembali ke daftar tes, yang dibaca
  // ulang dari database — bukan halaman 404 yang membuat kandidat mengira linknya rusak.
  if (!inSession) redirect(`/t/${params.token}`);

  // Urutan bebas; yang ditolak hanya test yang sudah selesai, dan berpindah
  // meninggalkan test yang timernya sedang berjalan. Lihat bolehBukaAttempt().
  if (!bolehBukaAttempt(guard.session, params.attemptId).boleh) {
    redirect(`/t/${params.token}`);
  }

  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: params.attemptId },
    include: {
      testDefinition: {
        include: {
          items: {
            where: { isActive: true },
            orderBy: { itemNumber: 'asc' },
            include: { options: { orderBy: { displayOrder: 'asc' } } },
          },
        },
      },
      responses: true,
      // Bagian yang sudah dimulai — hanya CFIT yang punya, dan runner-nya butuh
      // batas waktunya untuk tahu bagian mana yang sedang berjalan.
      sections: { orderBy: { bagian: 'asc' } },
    },
  });

  const def = attempt.testDefinition;

  /**
   * Simulasi REKAM VIDEO? Satu-satunya keadaan yang memotong soal, mematikan
   * waktu, dan mematikan aba-aba (14 September 2026).
   *
   * BUKAN `guard.session.simulasi` apa adanya: simulasi SAMA PERSIS harus
   * menampilkan layar kandidat tanpa satu pun penyimpangan — itulah gunanya
   * mode itu ada. Kandidat selalu `false`. Aturannya `simulasiRekamVideo()`.
   */
  const rekamVideo = simulasiRekamVideo(guard.session.simulasi, attempt.durationSeconds);

  /**
   * Soal yang benar-benar ditampilkan.
   *
   * Untuk KANDIDAT ini selalu `def.items` apa adanya — `batasiSoalSimulasi()`
   * mengembalikan daftar yang sama persis kalau sesinya bukan simulasi. Yang
   * dipotong hanya sesi latihan HRD, dan hanya pada DISC/PAPI/Belbin; aturan
   * beserta alasannya di `src/lib/simulasi-soal.ts`.
   *
   * Dipakai di SELURUH cabang di bawah, termasuk yang tidak pernah dipotong.
   * Kalau sebagian cabang membaca `def.items` sendiri, yang tertinggal suatu
   * hari adalah cabang yang menampilkan sembilan puluh soal di layar yang
   * mengatakan lima — tanpa satu pun error.
   */
  const soal = batasiSoalSimulasi(rekamVideo, def.code, def.items);

  /**
   * A12 (uji manual 20 November 2026): tes yang waktunya SUDAH habis tidak
   * digambar lagi. Dulu halaman ini cuma menghitung `timeState()` lalu
   * menggambar runner dengan sisa 0 — soal tetap tampil, kandidat (biasanya
   * dari tab ponsel yang dibekukan) sempat menekan jawaban, baru server
   * menolaknya. Sekarang gerbang tunggal `assertAttemptOpen()` menutupnya di
   * sini, dan kandidat dibawa ke halaman selesai lewat `AlihWaktuHabis` —
   * jawaban yang masih tersalin di perangkatnya dikirim dulu (bertiket).
   * Simulasi rekam video tidak pernah habis (batasnya 30 hari).
   */
  if (
    attempt.status === AttemptStatus.IN_PROGRESS &&
    !rekamVideo &&
    attempt.deadlineAt !== null &&
    attempt.deadlineAt.getTime() <= Date.now()
  ) {
    const keadaan = await assertAttemptOpen(attempt.id);
    if (!keadaan.open) return <AlihWaktuHabis token={params.token} attemptId={attempt.id} />;
  }

  /**
   * Nama yang DILIHAT KANDIDAT — bukan nama aslinya (4 September 2026).
   * Alasannya di `src/lib/nama-tes.ts`: nama asli tes psikometri bisa dicari,
   * dan yang menghafal kunci beredarnya menghasilkan angka yang tidak
   * menggambarkan dirinya, tanpa satu pun tanda bahwa itu terjadi.
   */
  const namaKandidat = namaUntukKandidat(def.code, attempt.sequence);

  if (attempt.status === AttemptStatus.NOT_STARTED) {
    /**
     * Daftar bagian CFIT dibaca bukan untuk menyebut angkanya — sejak
     * 4 September 2026 lamanya tes tidak ditampilkan sama sekali sebelum tes
     * dimulai — melainkan untuk memilih catatan mana yang muncul. Aturan waktu
     * CFIT memang berbeda: tiap bagian dimulai kandidat sendiri, dan yang sudah
     * lewat tertutup selamanya.
     */
    const bagianCfit = def.type === TestType.CFIT ? bacaBagianCfit(def.config) : [];

    /**
     * Video petunjuk sebelum "Mulai" — CFIT pembuka dan Kraepelin (14 September
     * 2026). Hanya dipasang kalau berkasnya memang sudah diunggah: `<video>`
     * yang menunjuk berkas kosong tampil sebagai kotak hitam yang tidak bisa
     * diputar, dan kandidat mengira halamannya rusak. Tes lain tidak memanggil
     * Supabase sama sekali.
     */
    const kunciPembuka = kunciVideoPembuka(def);
    // YouTube lebih dulu (21 September 2026); Supabase hanya ditanya kalau
    // tautan YouTube-nya kosong — lihat `src/lib/video-youtube.ts`. Tautannya
    // dibaca dari database tiap kali (Tahap H4), jadi gantinya berlaku tanpa
    // deploy; pembacanya tidak pernah melempar.
    const ytPembuka = kunciPembuka ? idYoutubeDari((await bacaTautanVideo())[kunciPembuka]) : null;
    const videoPembuka = kunciPembuka
      ? pilihSumberVideo(
          ytPembuka,
          !ytPembuka && (await videoTersedia()).has(kunciPembuka)
            ? alamatVideo(params.token, attempt.id, kunciPembuka)
            : null,
        )
      : null;

    // Pemberitahuan versi baru HANYA di petunjuk, tidak di runner: memuat ulang
    // di tengah tes tidak mereset waktunya, tapi perhatian yang terpecah selama
    // tes berjalan adalah hal yang justru diukur. Route API kandidat tetap
    // melayani bundel lama sampai tesnya selesai.
    return (
      <>
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <PemberitahuanVersi className="mt-6" />
        </div>
        <StartPanel
          video={videoPembuka}
          token={params.token}
          attemptId={attempt.id}
          name={namaKandidat}
          itemCount={soal.length}
          itemLabel={
            def.type === TestType.DISC
              ? 'blok'
              : def.scoringMethod === ScoringMethod.KRAEPELIN_SPEED_ACCURACY
                ? 'kolom'
                : 'soal'
          }
          instructions={def.instructions}
          // CFIT: TANPA butir catatan (14 September 2026, keputusan HRD). Naskah
          // petunjuknya sudah memuat "Ringkasan" berisi aturan yang sama persis,
          // dan dua daftar berjajar membuat orang mengira ada dua aturan.
          catatan={bagianCfit.length > 0 ? [] : undefined}
          // Cara memilih yang dulu diulang di bawah SETIAP soal (20 November 2026).
          // Ditulis di kode, bukan di petunjuk database: ia keterangan layar
          // (cara menekan tombolnya), bukan naskah tes HRD.
          catatanTambahan={
            def.type === TestType.PAPI_KOSTICK
              ? ['Kalau kedua pernyataan terasa sama-sama cocok atau sama-sama kurang cocok, pilih yang paling mendekati.']
              : def.type === TestType.BELBIN
                ? ['Tekan angka untuk memberi poin. Tekan angka yang sama untuk membatalkan.']
                : undefined
          }
        />
      </>
    );
  }

  const SUPPORTED: TestType[] = [
    TestType.DISC,
    TestType.BELBIN,
    TestType.PAPI_KOSTICK,
    TestType.KRAEPELIN,
    TestType.CFIT,
  ];
  if (!SUPPORTED.includes(def.type)) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p className="rounded-lg bg-amber-50 p-4 text-dasar text-amber-800">
          Modul test <strong>{namaKandidat}</strong> belum tersedia.{' '}
          <Link href={`/t/${params.token}`} className="underline">
            Kembali
          </Link>
        </p>
      </main>
    );
  }

  if (soal.length === 0) {
    return (
      <main className="mx-auto max-w-2xl p-6">
        <p className="rounded-lg bg-amber-50 p-4 text-dasar text-amber-800">
          Bank soal untuk test ini belum diisi. Hubungi tim rekrutmen.
        </p>
      </main>
    );
  }

  // Sisa waktu awal diambil dari SERVER, bukan dihitung di browser.
  const time = timeState(attempt);

  // Dua bentuk Kraepelin memakai TestType yang sama; yang membedakan runner-nya
  // adalah metode scoringnya.
  if (def.scoringMethod === ScoringMethod.KRAEPELIN_GRID_ACCURACY) {
    const config = (def.config as Record<string, unknown> | null) ?? {};
    const tempoDetik = typeof config.tempoDetik === 'number' ? config.tempoDetik : 15;
    const durasiTesDetik =
      typeof config.durasiTesDetik === 'number' ? config.durasiTesDetik : 8 * 60;
    // T048: dibuka ulang di tengah tes → selang sejak jawaban terakhir dicatat untuk HRD.
    if (attempt.status === AttemptStatus.IN_PROGRESS && !guard.session.simulasi) {
      await catatBukaUlangKraepelin(attempt.id);
    }

    return (
      <KraepelinGridRunner
        token={params.token}
        tanpaWaktu={rekamVideo}
        attemptId={attempt.id}
        testName={namaKandidat}
        instructions={def.instructions}
        tempoDetik={tempoDetik}
        durasiTesDetik={durasiTesDetik}
        /**
         * Waktu yang sudah berjalan menurut SERVER, bukan menurut browser.
         *
         * Kandidat yang menutup browsernya di tengah jalan melanjutkan dari
         * detik yang sama, bukan dari nol. Kalau dari nol, menutup browser jadi
         * cara mendapat waktu tambahan.
         */
        terpakaiDetik={Math.max(0, attempt.durationSeconds - time.remainingSeconds)}
        batasLuarDetik={attempt.durationSeconds}
        /* Kotak yang disusun dari benih attempt ini — bukan dari bank soal
           bersama. Fungsinya sama persis dengan yang dipakai `run.ts` saat
           menilai; kalau di sini disusun sendiri, kandidat mengerjakan kotak
           yang berbeda dari yang dinilai, tanpa satu pun error.

           Benihnya sendiri TIDAK ikut ke browser — yang dikirim kotak yang
           sudah jadi. Benih yang bocor lebih awal memungkinkan seluruh 130
           jawaban dihitung di muka. */
        soal={terapkanSoalAcak(soal, attempt.soalSeed).map((item) => {
          const p = item.payload as { kotak?: number[][]; tanda?: string[][] } | null;
          return {
            id: item.id,
            itemNumber: item.itemNumber,
            kotak: p?.kotak ?? [],
            tanda: p?.tanda ?? [],
          };
        })}
        // Soal yang jawabannya sudah tersimpan dilewati. Kandidat yang
        // browsernya mati di tengah jalan melanjutkan, bukan mengulang.
        sudahDijawab={attempt.responses.map((r) => r.itemNumber)}
      />
    );
  }

  if (def.type === TestType.KRAEPELIN) {
    const config = (def.config as Record<string, unknown> | null) ?? {};
    const tempoDetik = typeof config.tempoDetik === 'number' ? config.tempoDetik : 15;

    return (
      <KraepelinRunner
        token={params.token}
        attemptId={attempt.id}
        testName={namaKandidat}
        instructions={def.instructions}
        tempoDetik={tempoDetik}
        kolom={soal.map((item) => ({
          id: item.id,
          itemNumber: item.itemNumber,
          angka: ((item.payload as { angka?: number[] } | null)?.angka ?? []),
        }))}
        // Kolom yang jawabannya sudah tersimpan dilewati. Kandidat yang
        // browsernya mati di tengah jalan melanjutkan, bukan mengulang.
        sudahDikerjakan={attempt.responses.map((r) => r.itemNumber)}
      />
    );
  }

  if (def.type === TestType.CFIT) {
    /**
     * Video layar instruksi tiap bagian — dari Supabase Storage, hanya bagian
     * yang berkasnya sudah diunggah. Menggantikan kolom `video` di config
     * (`cfit-bagian.csv`), yang sekarang tidak dibaca lagi.
     */
    const bagianIni = bacaBagianCfit(def.config);
    const kunciBagian = bagianIni.map((b) => kunciVideoBagianCfit(b.nomor));
    // Supabase hanya ditanya kalau ada bagian yang tautan YouTube-nya kosong.
    const tautanYt = await bacaTautanVideo();
    const perluBerkas = kunciBagian.some((k) => k && !idYoutubeDari(tautanYt[k]));
    const tersedia = perluBerkas ? await videoTersedia() : new Set<string>();
    const videoBagian: Record<number, SumberVideo | null> = {};
    bagianIni.forEach((b, i) => {
      const kunci = kunciBagian[i];
      videoBagian[b.nomor] = kunci
        ? pilihSumberVideo(
            idYoutubeDari(tautanYt[kunci]),
            tersedia.has(kunci) ? alamatVideo(params.token, attempt.id, kunci) : null,
          )
        : null;
    });

    return (
      <CfitRunner
        videoBagian={videoBagian}
        token={params.token}
        tanpaWaktu={rekamVideo}
        attemptId={attempt.id}
        testName={namaKandidat}
        instructions={def.instructions}
        /**
         * Label DAN lamanya tiap bagian datang dari config, yang diisi importer
         * dari `prisma/data/cfit-bagian.csv`. Runner tidak punya angka bawaan:
         * kalau daftarnya kosong, ia menolak menjalankan tes alih-alih memakai
         * waktu yang dikarang program — waktu yang salah menghasilkan IQ yang
         * salah tanpa memunculkan error apa pun.
         */
        bagian={bacaBagianCfit(def.config)}
        soal={soal.map((item) => {
          const p = item.payload as { bagian?: number; nomorDiBagian?: number } | null;
          return {
            id: item.id,
            itemNumber: item.itemNumber,
            bagian: typeof p?.bagian === 'number' ? p.bagian : 0,
            nomorDiBagian:
              typeof p?.nomorDiBagian === 'number' ? p.nomorDiBagian : item.itemNumber,
            /**
             * HANYA huruf pilihannya yang dikirim ke browser.
             *
             * `TestItemOption.weight` ADALAH kunci jawaban CFIT, dan kolom itu
             * ikut terbaca di kueri ini. Mengirim seluruh objek pilihan ke
             * komponen client berarti mengirimkan kunci jawaban ke setiap
             * kandidat, tersembunyi di dalam data halaman — tidak terlihat di
             * layar, tapi terbaca oleh siapa pun yang membuka sumber halamannya.
             */
            opsi: item.options.map((o) => o.optionKey),
          };
        })}
        /**
         * Jawaban CFIT bisa berisi lebih dari satu huruf sejak 2 September 2026
         * (bagian klasifikasi meminta dua). Bentuk lamanya — satu huruf, bukan
         * daftar — tetap dibaca: attempt yang dikerjakan sebelum tanggal itu
         * masih bisa dilanjutkan, dan jawabannya tidak boleh hilang dari layar.
         */
        savedAnswers={Object.fromEntries(
          attempt.responses.map((r) => {
            const p = (r.answer as { pilihan?: string | string[] | null })?.pilihan ?? null;
            const daftar = p === null ? [] : Array.isArray(p) ? p : [p];
            return [r.testItemId, daftar.filter((h) => typeof h === 'string' && h !== '')];
          }),
        )}
        /**
         * Bagian yang SUDAH dimulai, beserta batasnya — dari server.
         *
         * Inilah yang membuat "menutup browser" tidak memberi waktu tambahan:
         * batas tiap bagian sudah tercatat sejak tombol Mulai ditekan, jadi
         * membuka ulang halaman melanjutkan pada batas yang sama, bukan mulai
         * hitungan baru. Bagian yang belum ada barisnya berarti belum dimulai, dan
         * kandidat akan menemukan layar instruksinya lagi.
         */
        sesiAwal={attempt.sections.map((s) => ({
          bagian: s.bagian,
          startedAt: s.startedAt.toISOString(),
          deadlineAt: s.deadlineAt.toISOString(),
        }))}
      />
    );
  }

  if (def.type === TestType.PAPI_KOSTICK) {
    const savedChoices = Object.fromEntries(
      attempt.responses.map((r) => [
        r.testItemId,
        (r.answer as { choice?: string | null })?.choice ?? null,
      ]),
    );

    return (
      <PapiRunner
        token={params.token}
        tanpaWaktu={rekamVideo}
        attemptId={attempt.id}
        testName={namaKandidat}
        instructions={def.instructions}
        initialRemainingSeconds={time.remainingSeconds}
        items={soal.map((item) => ({
          id: item.id,
          itemNumber: item.itemNumber,
          options: item.options.map((o) => ({
            optionKey: o.optionKey,
            statement: o.statement,
          })),
        }))}
        savedAnswers={savedChoices}
      />
    );
  }

  if (def.type === TestType.BELBIN) {
    const savedAllocations = Object.fromEntries(
      attempt.responses.map((r) => [
        r.testItemId,
        ((r.answer as { allocations?: Record<string, number> })?.allocations ?? {}),
      ]),
    );

    return (
      <BelbinRunner
        token={params.token}
        tanpaWaktu={rekamVideo}
        attemptId={attempt.id}
        testName={namaKandidat}
        instructions={def.instructions}
        initialRemainingSeconds={time.remainingSeconds}
        items={soal.map((item) => ({
          id: item.id,
          itemNumber: item.itemNumber,
          prompt: item.prompt,
          options: item.options.map((o) => ({
            optionKey: o.optionKey,
            statement: o.statement,
          })),
        }))}
        savedAnswers={savedAllocations}
      />
    );
  }

  const saved = Object.fromEntries(
    attempt.responses.map((r) => [
      r.testItemId,
      r.answer as { most: string | null; least: string | null },
    ]),
  );

  return (
    <DiscRunner
      token={params.token}
      tanpaWaktu={rekamVideo}
      attemptId={attempt.id}
      testName={namaKandidat}
      instructions={def.instructions}
      initialRemainingSeconds={time.remainingSeconds}
      items={soal.map((item) => ({
        id: item.id,
        itemNumber: item.itemNumber,
        options: item.options.map((o) => ({
          optionKey: o.optionKey,
          statement: o.statement,
        })),
      }))}
      savedAnswers={saved}
    />
  );
}

/** 150 detik -> "2,5". Dipakai layar Mulai; koma, bukan titik — ini bahasa Indonesia. */
function bulatkanMenit(detik: number): string {
  return String(Math.round((detik / 60) * 10) / 10).replace('.', ',');
}

/**
 * Pembungkus: isi halaman diberi id muatan baru di setiap render server, supaya
 * halaman yang dipasang ulang dari cache peramban/router (Back, Forward, tautan
 * "Lanjutkan" dalam 30 detik) dikenali lalu diambil ulang dari server — runner tidak
 * pernah dipasang dengan bagian & jawaban yang sudah lewat. Lihat SegarkanSaatKembali.
 */
export default async function TestPage(props: { params: Promise<{ token: string; attemptId: string }> }) {
  const isi = await IsiHalamanTes(props);
  return <SegarkanSaatKembali muatan={crypto.randomUUID()}>{isi}</SegarkanSaatKembali>;
}
