import { cocokDaftarHitamLamaran, idPerluDicekInbox, keadaanDicek } from '@/lib/daftar-hitam-db';
import { kapsulDaftarHitam, perluDicek, sebabDaftarHitam } from '@/lib/daftar-hitam';
import { ApplicationStatus, JenisSurat, JenisTautan, Prisma, SessionStatus } from '@prisma/client';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { bacaLamaranLain, bacaLetakLamaran } from '@/lib/lamaran-ganda-baca';
import { bunyiPernahMelamar, calonUtama, catatanGanda, kunciPosisi, pasanganGanda, pernahMelamar, pilahRiwayat, sebabTidakBolehGanda, susunRiwayatLamaran, type LamaranIni } from '@/lib/lamaran-ganda';
import { nomorSamaUntuk } from '@/lib/nomor-sama-db';
import { bacaKataCari } from '@/lib/cari-lamaran';
import { idLamaranCocok } from '@/lib/cari-lamaran-db';
import { LENCANA_BERCHIP, lencanaPsikotesLamaran, type LencanaPsikotes } from '@/lib/lencana-tes';
import { namaTidakHadirSesi, ringkasPenilaianSesi } from '@/lib/lembar-kandidat';
import { bolehPindahOffering, bolehTandaiTidakHadir } from '@/lib/interview-aksi';
import { golonganTidakLolos, golonganUrut, kodeTidakLolos, labelGolongan, saringKodeTidakLolos } from '@/lib/alasan-aturan';
import { muatAlasan } from '@/lib/alasan-db';
import { requireHrd } from '@/lib/guards';
import { readMailEnv } from '@/lib/env';
import { statusPengiriman } from '@/lib/mailer';
import { formatDateTime, tabLamaranLabel } from '@/lib/labels';
import { isiKolomKhusus } from '@/lib/kerangka-tabel';
import { sebutanSumber } from '@/lib/sumber-lamaran';
import { keadaanBaris, modePrescreeningKandidat, tahapLamaran, KEADAAN_BERCHIP, KEADAAN_BERCHIP_INTERVIEW, TAB_BERCHIP, bacaTabTersimpan, punyaTautanTeknisLama, tidakLolosKarenaTautanTeknisLewat, bolehTambahTesTeknisDiPsikotes, type KeadaanBaris, type LamaranUntukTab, type TabLamaran } from '@/lib/tahap';
import { bunyiUndanganTesTeknis, linkBaruBerbunyiTesTeknis, tinggalTesTeknis, undanganSesudahTesTeknis } from '@/lib/alur-gabung';
import { bacaCorongRingkas, dasarTidakLolos, hitungBerjalanPerLowongan, ringkasTabCorong, untukTab as untukTabBersama, KOTAK_MASUK, bukanGanda, tidakHadirSesi } from '@/lib/hitung-tab';
import { KUERI_LOWONGAN_DIBUKA, POSISI_DITUTUP } from '@/lib/lowongan-pilihan';
import { adaHasilDitinjau, sebutanHasil, bolehPindahPsikotes, keputusanHasilTes, bolehTidakLolosMassal, pilihTidakLolos } from '@/lib/tidak-lolos';
import { nilaiPilihanGanda } from '@/lib/screening';
import { POSISI_BELUM_DIPETAKAN } from '@/lib/lowongan';
import { bacaDibukaTerakhir, urutkanMenurutDibuka } from '@/lib/lamaran-dibuka';
import { corongPenuhSekali, ringkasLowonganSekali } from '@/lib/baca-sekali';
import { daftarPosisi } from '@/lib/posisi';
import LamaranList, { type LamaranItem } from './LamaranList';
import InputLamaran from './InputLamaran';
import { emailKandidat, nomorKandidat } from '@/lib/profil-kandidat';
import { belumMenyentuhLinkTes } from '@/lib/attempt-status';
import CaraKerja from '../_ui/CaraKerja';
import { PageHeader } from '../_ui/StatTile';
import { sebutanTesPendek, HALAMAN_AWAL, ISI_LAMARAN, barisTautan } from './isi-lamaran';
import { UMUR_ANTREAN_MS } from '@/lib/kiriman';
import { muatKalender } from '@/lib/kalender-db';
import { muatSatu } from '@/lib/pengaturan-db';
import { hariKerjaSejak } from '@/lib/kalender-kerja';


export const dynamic = 'force-dynamic';

export default async function LamaranPage(
  props: {
    searchParams?: Promise<{
      tab?: string;
      ukuran?: string;
      hal?: string;
      urut?: string;
      posisi?: string;
      /** Pencarian nama / email / nomor HP (F1, 23 November 2026). */
      cari?: string;
      dibuka?: string;
      keadaan?: string;
      lencana?: string;
      alasan?: string;
      /** Lompat ke lamaran ini (13 November 2026) — server mencari tab & halamannya lalu mengalihkan. */
      ke?: string;
      /** Baris yang disorot sesudah lompatan. */
      sorot?: string;
      /** Tab asal lompatan — untuk tautan "kembali". */
      dari?: string;
      /**
       * Bersama `ke`/`sorot`: buka jendela baris itu sesudah lompatan. Hanya `hasil`
       * (Tinjau hasil — "Tinjau hasil" di halaman Jadwal interview, putaran 3).
       */
      buka?: string;
      /** `perlu` = chip "Perlu dicek" (putaran 4) — Inbox & Interview saja. */
      dicek?: string;
    }>;
  }
) {
  const searchParams = await props.searchParams;
  // Akunnya disimpan: "Baru saja Anda buka" dibaca per akun.
  const pengguna = await requireHrd();

  const mail = readMailEnv();
  const mailAktif = mail !== null;
  const kirim = statusPengiriman();

  /**
   * Berapa baris kotak masuk yang dimuat, dan urutannya — keduanya dari alamat.
   *
   * `ukuran` = berapa baris per halaman (20/50/100), `hal` = halaman
   * keberapa. Keduanya dari alamat, bukan state: memuat ulang halaman tidak
   * mengembalikan HRD ke halaman pertama, tombol "kembali" peramban bekerja,
   * dan alamat halaman tertentu bisa disalin apa adanya.
   *
   * `ukuran` dicocokkan ke daftar yang memang ditawarkan layar — bukan diterima
   * apa adanya. Tanpa itu `?ukuran=999999` menarik seluruh tabel sekaligus.
   */
  const ukuranHalaman = ([20, 50, 100] as const).includes(
    Number(searchParams?.ukuran) as 20 | 50 | 100,
  )
    ? (Number(searchParams?.ukuran) as 20 | 50 | 100)
    : HALAMAN_AWAL;

  /**
   * Nomor halaman, mulai dari 1.
   *
   * Dibatasi bawah saja; batas atasnya tidak perlu dijaga di sini — halaman
   * melewati ujung menghasilkan daftar kosong, dan layar sudah menampilkan
   * "halaman berapa dari berapa" sehingga keadaan itu terbaca apa adanya.
   *
   * Kecuali tak-hingga (BUG-016): `?hal=Infinity` / `1e309` lolos `Math.floor`
   * sebagai Infinity, lalu `skip: Infinity` ditolak Prisma — halaman 500.
   * Angka yang bukan bilangan terhingga dianggap halaman 1; batas 100.000 cuma
   * menjaga perkalian `skip` tetap angka biasa.
   */
  const halMentah = Math.floor(Number(searchParams?.hal));
  const halaman = Number.isFinite(halMentah) ? Math.min(100_000, Math.max(1, halMentah)) : 1;

  /**
   * LOMPAT KE SATU LAMARAN (13 November 2026) — keping "lamaran lain dari email
   * yang sama" dan Detail kandidat menautkan `?ke=<id>&dari=<tab>`.
   *
   * Server yang mencari tab & halamannya (`bacaLetakLamaran()`, aturan tab yang
   * sama dengan angka tab), lalu MENGALIHKAN ke alamat biasa beserta `sorot`.
   * Saringan posisi, chip, alasan, dan urutan sengaja DILEPAS: yang tertinggal
   * bisa menyembunyikan baris yang dicari. Pengalihan, bukan menggambar
   * langsung, supaya alamat sesudahnya alamat biasa — muat ulang dan tombol
   * "kembali" peramban bekerja seperti di tab lain.
   */
  const dariTab = bacaTabTersimpan(searchParams?.dari);
  if (searchParams?.ke) {
    const paketKe = new Map((await ringkasLowonganSekali()).map((l) => [l.id, l.memakai]));
    const letak = await bacaLetakLamaran(searchParams.ke, paketKe, new Date(), ukuranHalaman);
    const q = new URLSearchParams();
    const tabKe = letak?.tab ?? dariTab;
    if (tabKe && tabKe !== 'BELUM_SCREENING') q.set('tab', tabKe);
    if (letak && letak.hal > 1) q.set('hal', String(letak.hal));
    if (ukuranHalaman !== HALAMAN_AWAL) q.set('ukuran', String(ukuranHalaman));
    q.set('sorot', searchParams.ke);
    if (dariTab) q.set('dari', dariTab);
    if (searchParams.buka === 'hasil') q.set('buka', 'hasil');
    redirect(`/hrd/lamaran?${q.toString()}`);
  }

  /**
   * `baru` (bawaan) atau `lama`.
   *
   * Terbaru dulu itu bawaannya karena yang dikejar sehari-hari memang lamaran
   * yang baru datang. Tapi pembaliknya perlu ada: pada tumpukan 800 lamaran,
   * "terlama dulu" satu-satunya cara membereskan antrean dari depan tanpa ada
   * yang terus-menerus terdorong ke bawah oleh email yang baru masuk.
   */
  const urutKotak: 'asc' | 'desc' = searchParams?.urut === 'lama' ? 'asc' : 'desc';

  /**
   * Saringan POSISI (14 September 2026, permintaan HRD) — dari alamat
   * `?posisi=`, berlaku di SEMUA tab.
   *
   * Disaring di SERVER, di keempat kueri yang menentukan isi halaman: kotak
   * masuk, hitungan total, hitungan per status, dan bahan hitungan tab. Kalau
   * cuma disaring di browser, yang tersaring satu halaman saja — sisanya di
   * halaman dua tetap ikut dihitung di angka tab, dan tab yang terbaca "12"
   * ternyata cuma berisi tiga orang.
   *
   * Yang dipakai `Application.positionId` — pemetaan HRD, bukan ketikan
   * pelamar. "Belum dipetakan" = `positionId` kosong.
   *
   * Id yang tidak dikenal (lowongan terhapus, alamat salah ketik) DIABAIKAN,
   * bukan dipakai menyaring: saringan atas id yang tidak ada menghasilkan
   * seluruh tab kosong, dan yang membukanya mengira pelamarnya hilang.
   */
  const posisiDiminta = searchParams?.posisi ?? '';
  /**
   * Lowongan DITUTUP (M1) — dasar butir "Lowongan ditutup (N kandidat)" di
   * saringan posisi. Kebalikan `KUERI_LOWONGAN_DIBUKA`, satu aturan dengan
   * `lowonganDitutup()` (`lowongan-pilihan.ts`, dikunci `cek:lowongan`).
   */
  const kataCari = bacaKataCari(searchParams?.cari);
  // Tiga bacaan yang tidak saling bergantung — lowongan ditutup, keberadaan posisi yang
  // diminta, dan hasil pencarian — dijalankan BERSAMAAN (optimasi #3, 30 Nov 2026).
  const [barisDitutup, posisiAda, idCari] = await Promise.all([
    prisma.position.findMany({ where: { NOT: KUERI_LOWONGAN_DIBUKA }, select: { id: true } }),
    posisiDiminta && posisiDiminta !== POSISI_BELUM_DIPETAKAN && posisiDiminta !== POSISI_DITUTUP
      ? prisma.position.findUnique({ where: { id: posisiDiminta }, select: { id: true } })
      : Promise.resolve(null),
    kataCari ? idLamaranCocok(kataCari) : Promise.resolve(null),
  ]);
  const idDitutup = barisDitutup.map((p) => p.id);
  const saringPosisi: string | null =
    posisiDiminta === POSISI_BELUM_DIPETAKAN || posisiDiminta === POSISI_DITUTUP
      ? posisiDiminta
      : posisiDiminta && posisiAda
        ? posisiDiminta
        : null;
  const bagianPosisi: { positionId?: string | null | { in: string[] } } =
    saringPosisi === null
      ? {}
      : saringPosisi === POSISI_DITUTUP
        ? { positionId: { in: idDitutup } }
        : { positionId: saringPosisi === POSISI_BELUM_DIPETAKAN ? null : saringPosisi };
  /**
   * PENCARIAN (F1, 23 November 2026, permintaan pemilik) — `?cari=`, nama /
   * email / nomor HP. Ikut jalur saringan Posisi (`wherePosisi` dipakai di
   * keempat kueri penentu isi halaman), jadi angka SETIAP tab ikut menghitung
   * hasil pencarian — HRD langsung melihat di tab mana orangnya — dan
   * pemeriksaan diri (jumlah tab = total) tetap membandingkan hal yang sama.
   * (`kataCari` & `idCari` dibaca bersama lowongan ditutup di atas.)
   */
  // Lamaran GANDA tidak punya tab, tapi tetap bisa DICARI (keputusan pemilik 27 Nov 2026):
  // yang cocok disebut di atas tabel, berlabel "lamaran ganda dari …".
  const gandaCocok =
    idCari && idCari.length > 0
      ? (
          await prisma.application.findMany({
            where: { id: { in: idCari }, status: ApplicationStatus.GANDA },
            orderBy: { receivedAt: 'desc' },
            take: 20,
            select: {
              id: true,
              applicantName: true,
              applicantEmail: true,
              receivedAt: true,
              positionApplied: true,
              position: { select: { name: true } },
              gandaDari: { select: { id: true, receivedAt: true } },
            },
          })
        ).map((g) => ({
          id: g.id,
          nama: g.applicantName ?? g.applicantEmail,
          receivedAt: g.receivedAt.toISOString(),
          posisi: g.position?.name ?? g.positionApplied ?? null,
          utama: g.gandaDari ? { id: g.gandaDari.id, receivedAt: g.gandaDari.receivedAt.toISOString() } : null,
        }))
      : [];
  const wherePosisi: Prisma.ApplicationWhereInput = idCari
    ? { AND: [bagianPosisi, { id: { in: idCari } }] }
    : bagianPosisi;

  /**
   * TAB YANG SEDANG DIBUKA — sekarang tinggal di alamat (11 September 2026).
   *
   * Sebelumnya ia state di browser, dan itulah yang menghalangi baris diambil
   * per halaman: server tidak punya cara tahu tab mana yang sedang dilihat,
   * jadi ia terpaksa mengirimkan SELURUH baris corong lalu membiarkan browser
   * memilah. Batas pemuatan yang tersisa lahir dari situ.
   *
   * Yang ditukar disebutkan terang-terangan ke HRD sebelum dikerjakan:
   * berpindah tab jadi berpindah halaman, tidak lagi seketika. Tabnya digambar
   * sebagai TAUTAN supaya Next.js menyiapkan halaman tujuan lebih dulu begitu
   * tetikus mendekat.
   *
   * Ikutannya menguntungkan, dan HRD memang memintanya: alamat tiap tab bisa
   * disalin, tombol "kembali" peramban berfungsi, dan memuat ulang halaman
   * mendarat di tab yang sama.
   *
   * Dicocokkan ke daftar tab yang memang ada, bukan diterima apa adanya:
   * `?tab=ngawur` harus mendarat di tab pertama, bukan menghasilkan halaman
   * kosong yang tidak bisa diterangkan siapa pun.
   */
  // `bacaTabTersimpan()`: alamat lama `?tab=HASIL_INTERVIEW` (tab yang digabung
  // ke Interview, 9j) tetap mendarat di Interview, bukan di tab pertama.
  const tab: TabLamaran = bacaTabTersimpan(searchParams?.tab) ?? 'BELUM_SCREENING';

  /**
   * Tab ini isinya KOTAK MASUK — barisnya dipotong SQL, bukan daftar id.
   *
   * Dua-duanya saja, dan itu bukan kebetulan: keduanya satu-satunya tab yang
   * bisa ditentukan dari STATUS saja, jaminan yang dikunci `cek:tahap`. Tab
   * lain menuntut `tahapLamaran()` dijalankan lebih dulu, dan itu yang
   * dikerjakan `ringkasTabCorong()`.
   */
  const tabKotakMasuk = tab === 'BELUM_SCREENING' || tab === 'TIDAK_LOLOS';
  /**
   * Chip "Perlu dicek" (putaran 4, mockup InboxPerluDicek) — Inbox dan Interview.
   * Di Inbox kueri kotak masuk biasa DILEWATI: barisnya diambil sesudah daftar id
   * "perlu dicek" dihitung (butuh paket lowongan, yang baru terbaca di bawah).
   */
  const dicekDipilih = searchParams?.dicek === 'perlu' && (tab === 'BELUM_SCREENING' || tab === 'INTERVIEW');

  /**
   * Saringan ALASAN tidak lolos (26 Oktober 2026) — hanya tab Tidak lolos.
   * `SESI_DIBATALKAN` = tanpa kode + sesinya dibatalkan ("Batalkan sesi" memang
   * tanpa dropdown); `TANPA` = selebihnya tanpa kode (data lama). Aturannya sama
   * dengan `golonganAlasan()`. Nilai lain diabaikan: saringan atas nilai
   * karangan mengosongkan tab.
   */
  // Daftar alasan gabungan (Pengaturan → Alasan, 3 Desember 2026): chip, label, Rincian.
  const daftarAlasan = await muatAlasan();
  const alasanDipilih: string | null =
    tab === 'TIDAK_LOLOS' && golonganUrut(daftarAlasan).includes(searchParams?.alasan ?? '') ? (searchParams!.alasan as string) : null;
  const SESI_BATAL = { testSession: { status: SessionStatus.CANCELLED } } satisfies Prisma.ApplicationWhereInput;
  // "Tanpa kode" = kedua kolom kosong (enum lama & kode baru).
  const TANPA_KODE = { alasanTidakLolos: null, alasanTidakLolosKode: null } satisfies Prisma.ApplicationWhereInput;
  const whereAlasan: Prisma.ApplicationWhereInput = !alasanDipilih
    ? {}
    : alasanDipilih === 'SESI_DIBATALKAN'
      ? { ...TANPA_KODE, ...SESI_BATAL }
      : alasanDipilih === 'TANPA'
        ? {
            ...TANPA_KODE,
            OR: [{ testSessionId: null }, { testSession: { status: { not: SessionStatus.CANCELLED } } }],
          }
        : saringKodeTidakLolos(alasanDipilih);

  const [
    lamaranKotak,
    totalLamaran,
    jumlahKotakMasuk,
    sesiTanpaLamaran,
    state,
    posisi,
    lowongan,
    corongRingkas,
    corongPenuh,
  ] = await Promise.all([
    /**
     * (1) Kotak masuk — HANYA SATU HALAMAN (11 September 2026).
     *
     * Dulu: `take: BATAS_BARU` baris terbaru, seluruhnya dikirim ke browser,
     * lalu browser yang memilah per tab. Itu yang membuat halaman ini
     * berbanding lurus dengan derasnya email — dan yang melahirkan dua
     * kekeliruan berturut-turut: angka tab yang kurang 49 pada batas 300, lalu
     * batas 1000 yang akan kena lagi begitu sisa email ditarik.
     *
     * Sekarang yang dimuat cuma **satu halaman** dari tab yang sedang dibuka.
     * Sisanya diambil saat diminta, lewat parameter alamat `?kotak=` —
     * halamannya digambar ulang server dengan muatan yang lebih besar.
     *
     * Sengaja lewat alamat, bukan route API baru: dengan begitu pemetaan baris
     * → bentuk layar tetap SATU, di berkas ini. Pemetaan kedua di route lain
     * pasti menyimpang suatu hari, dan yang menyimpang di sini muncul sebagai
     * baris yang tombolnya berbeda tergantung dari mana ia dimuat.
     *
     * Ikutannya menguntungkan: tombol "kembali" peramban berfungsi, dan alamat
     * halamannya bisa disalin apa adanya.
     *
     * Aman karena satu jaminan yang sudah dikunci `npm run cek:tahap`: lamaran
     * yang belum punya jejak apa pun — tanpa sesi, tanpa tautan screening,
     * berstatus `NEW`/`IGNORED` — **pasti** jatuh ke "Belum screening" atau
     * "Tidak lolos", tidak pernah ke tab lain. Jadi tabnya bisa ditentukan dari
     * STATUS saja, tanpa menjalankan `tahapLamaran()` atas seluruh barisnya.
     *
     * Sepuluh tab lain tidak ikut berubah: isinya dibatasi keputusan manusia,
     * dan itu selalu kecil. Seribu orang di tab Interview berarti seribu orang
     * yang benar-benar diwawancarai.
     */
    tabKotakMasuk && !(dicekDipilih && tab === 'BELUM_SCREENING')
      ? prisma.application.findMany({
          where: {
            ...KOTAK_MASUK,
            ...wherePosisi,
            ...(tab === 'TIDAK_LOLOS' ? whereAlasan : {}),
            // Satu status saja — tab yang sedang dibuka. Dulu keduanya selalu
            // diambil, dan yang tidak sedang dilihat siapa pun ikut dibayar
            // tiap kali halaman ini dibuka.
            status:
              tab === 'BELUM_SCREENING' ? ApplicationStatus.NEW : ApplicationStatus.IGNORED,
          },
          orderBy: { receivedAt: urutKotak },
          skip: (halaman - 1) * ukuranHalaman,
          take: ukuranHalaman,
          select: ISI_LAMARAN,
        })
      : [],
    // Ikut disaring posisi: pemeriksaan diri di layar membandingkan jumlah
    // seluruh tab dengan angka ini, dan keduanya harus menghitung hal yang sama.
    // Lamaran GANDA (27 Nov 2026) tidak punya tab — tidak ikut total, kalau ikut kotak merah menyala.
    prisma.application.count({ where: { AND: [wherePosisi, { status: { not: ApplicationStatus.GANDA } }] } }),
    /**
     * Jumlah kotak masuk per status — DIHITUNG DATABASE, bukan dari baris yang
     * dimuat.
     *
     * Inilah yang menggantikan "hitung baris yang termuat" untuk dua tab yang
     * tumbuh tanpa batas. Menghitung begini sama murahnya untuk 500 maupun
     * 500.000 baris, dan angkanya **selalu benar** — tidak bisa lagi kurang
     * karena ada batas yang kena.
     *
     * Bukan penerjemahan `tahapLamaran()` ke SQL: yang dihitung di sini cuma
     * STATUS, dan pemetaan status → tab untuk baris tanpa jejak itu justru yang
     * dikunci `npm run cek:tahap`. Lihat catatan pada `KOTAK_MASUK`.
     */
    prisma.application.groupBy({
      by: ['status'],
      where: { ...KOTAK_MASUK, ...wherePosisi },
      _count: { _all: true },
    }),
    /**
     * Sesi tes yang tidak punya lamaran sama sekali.
     *
     * Link tes bisa dibuat langsung dari halaman Kandidat, tanpa lewat lamaran.
     * Kandidat seperti itu TIDAK muncul di halaman ini — dan itu perlu dikatakan
     * apa adanya, karena tab yang jumlahnya kurang dari kenyataan lebih
     * menyesatkan daripada tab yang tidak ada sama sekali.
     */
    // `simulasi: false` — sesi latihan HRD memang tidak punya lamaran, jadi
    // tanpa saringan ini ia ikut terhitung sebagai "kandidat yang tidak muncul
    // di halaman ini", lalu memancing orang mencarinya.
    prisma.testSession.count({ where: { applications: { none: {} }, simulasi: false } }),
    prisma.mailSyncState.findUnique({ where: { id: 'default' } }),
    daftarPosisi(),
    // Apa yang akan diterima orang kalau ditetapkan pada tiap lowongan —
    // naskah, form, dan paket tesnya. Dibaca sekali di sini supaya jendela
    // "Tandai lolos CV" bisa menampilkannya seketika, tanpa satu perjalanan
    // ke server tiap kali dropdownnya digeser.
    ringkasLowonganSekali(),
    /**
     * Bahan HITUNGAN BARU — baris corong ringkas, TANPA BATAS.
     *
     * Bukan pengganti kueri (2) di atas, melainkan pendampingnya selama masa
     * pemeriksaan: yang itu memuat baris utuh untuk digambar, yang ini cuma
     * belasan kolom per orang untuk dihitung. Keduanya berjalan berdampingan
     * supaya angkanya bisa dibandingkan di layar sebelum yang lama dilepas —
     * lihat `hitunganBaru` di bawah.
     */
    // Tanpa saringan posisi & cari = corong penuh yang juga dibaca layout (lencana menu):
    // satu bacaan dibagi (optimasi #1, 30 Nov 2026). Dengan saringan tetap kueri sendiri.
    saringPosisi === null && idCari === null ? corongPenuhSekali() : bacaCorongRingkas(wherePosisi),
    // Corong penuh untuk "lowongan ditutup", "lamaran lain", dan "Nomor sama" — disaring di memori.
    corongPenuhSekali(),
  ]);

  /**
   * Lowongan mana yang memakai ujian teknis — dibaca di sini karena
   * `ringkasTabCorong()` membutuhkannya untuk menentukan tab.
   *
   * Ujian yang terdaftar tapi belum terbit TETAP dihitung memakai ujian:
   * tahapnya tetap ada, cuma isinya yang kosong, dan itu keadaan yang perlu
   * dilihat HRD di tab Tes teknis alih-alih dilewati diam-diam.
   */
  //
  // Sejak 20 Oktober 2026 bukan lagi himpunan "lowongan berujian", melainkan
  // pemetaan lengkap per lowongan (SoW, prescreening, psikotes, ujian) — dasar
  // "tahap yang tidak dipakai lowongan dilewati otomatis".
  const paketPer = new Map(lowongan.map((l) => [l.id, l.memakai]));

  const sekarang = new Date();

  // N pada "Lowongan ditutup (N kandidat)" — "berjalan" = aturan yang sama
  // dengan kartu lowongan (`hitungBerjalanPerLowongan()`), bukan hitungan kedua.
  const berjalanDitutup =
    idDitutup.length === 0
      ? 0
      : [...(await hitungBerjalanPerLowongan(idDitutup, paketPer, sekarang, corongPenuh)).values()].reduce((a, b) => a + b, 0);

  /**
   * SELURUH yang sudah diproses, dibaca ringkas lalu dipilah di sini.
   *
   * Dari sini keluar tiga hal: angka tiap tab, berapa yang menunggu HRD, dan
   * **urutan id tiap tab**. Yang ketiga itu yang membuat baris bisa diambil per
   * halaman tanpa pernah menyalin aturan tab ke SQL.
   */
  const ringkas = ringkasTabCorong(corongRingkas, paketPer, sekarang);

  /**
   * "Perlu dicek" (putaran 4). Inbox: lamaran ganda + pernah melamar + cocok daftar
   * hitam, dihitung atas SELURUH kotak masuk (saringan posisi ikut). Interview: cocok
   * daftar hitam (termasuk NIK formulir data diri). Aturan kapsulnya sama dengan baris.
   */
  const idPerluDicek: string[] | null =
    tab === 'BELUM_SCREENING'
      ? await idPerluDicekInbox({ where: { ...KOTAK_MASUK, ...wherePosisi }, paketPer, sekarang, corongPenuh })
      : tab === 'INTERVIEW'
        ? await (async () => {
            const k = await keadaanDicek({ ids: ringkas.idPerTab.INTERVIEW, tab, paketPer, sekarang, corongPenuh });
            return ringkas.idPerTab.INTERVIEW.filter((id) => k.get(id)?.perlu);
          })()
        : null;
  const kotakPerluDicek =
    dicekDipilih && tab === 'BELUM_SCREENING' && idPerluDicek
      ? (
          await prisma.application.findMany({
            where: { id: { in: idPerluDicek } },
            orderBy: { receivedAt: urutKotak },
            skip: (halaman - 1) * ukuranHalaman,
            take: ukuranHalaman,
            select: ISI_LAMARAN,
          })
        )
      : null;

  /**
   * Chip keadaan (20 Oktober 2026) — hanya di tab Lolos CV & Psikotes, dan
   * hanya nilai yang memang punya chip. Yang lain diabaikan, bukan dipakai
   * menyaring: saringan atas nilai karangan mengosongkan tabnya.
   */
  // Tab "Psikotes & Tes teknis" (9i Tahap 7): chipnya LENCANA, bukan keadaan.
  const lencanaDipilih: LencanaPsikotes | null =
    tab === 'PSIKOTES' && (LENCANA_BERCHIP as readonly string[]).includes(searchParams?.lencana ?? '')
      ? (searchParams!.lencana as LencanaPsikotes)
      : null;
  const keadaanDipilih: KeadaanBaris | null =
    // Tab Interview (9j, Tahap 4): chipnya empat keadaan interview.
    (
      tab === 'INTERVIEW'
        ? (KEADAAN_BERCHIP_INTERVIEW as readonly string[]).includes(searchParams?.keadaan ?? '')
        : (TAB_BERCHIP as readonly string[]).includes(tab) &&
          tab !== 'PSIKOTES' &&
          (KEADAAN_BERCHIP as readonly string[]).includes(searchParams?.keadaan ?? '')
    )
      ? (searchParams!.keadaan as KeadaanBaris)
      : null;

  /**
   * Id mana yang barisnya benar-benar perlu diambil utuh.
   *
   * Di tab kotak masuk, yang memotong halaman SQL; baris "sudah diproses" yang
   * kebetulan jatuh ke sana ikut di halaman PERTAMA saja — kalau ikut di tiap
   * halaman, orang yang sama muncul berulang kali.
   *
   * Di tab lain, daftar id inilah yang dipotong. Urutannya sudah ditetapkan
   * `ringkasTabCorong()`, jadi potongan halaman dan urutan gambar memakai
   * daftar yang sama persis — kalau berbeda, satu orang bisa muncul di dua
   * halaman sementara orang lain tidak muncul sama sekali.
   */
  /**
   * Urutan "terakhir dibuka" / "paling lama dibuka" — HANYA tab Lolos CV
   * (15 September 2026, permintaan HRD; tab lain menyusul kalau cocok).
   *
   * Diurutkan di SERVER, pada seluruh daftar id tab itu, SEBELUM dipotong per
   * halaman. Kalau diurutkan sesudahnya, yang terurut cuma dua puluh baris yang
   * sedang tampil, dan "paling lama dibuka" di halaman satu bukan yang paling
   * lama di seluruh tab.
   */
  const urutDibuka =
    tab === 'LOLOS_CV' && (searchParams?.dibuka === 'baru' || searchParams?.dibuka === 'lama')
      ? searchParams.dibuka
      : null;
  // Saringan chip dipotong dari daftar id SEBELUM dibagi per halaman — sama
  // seperti urutan "terakhir dibuka".
  const idDasarChip = lencanaDipilih
    ? (ringkas.idPerLencana[lencanaDipilih] ?? [])
    : keadaanDipilih
      ? (ringkas.idPerKeadaan[tab][keadaanDipilih] ?? [])
      : ringkas.idPerTab[tab];
  // Chip "Perlu dicek" di tab Interview — dipotong dari daftar id, urutan tetap.
  const idDasar =
    dicekDipilih && tab === 'INTERVIEW' && idPerluDicek
      ? idDasarChip.filter((id) => new Set(idPerluDicek).has(id))
      : idDasarChip;
  // Saringan alasan juga SEBELUM dipotong per halaman; urutannya tetap urutan
  // `ringkasTabCorong()`.
  const idLolosAlasan =
    alasanDipilih && idDasar.length > 0
      ? new Set(
          (
            await prisma.application.findMany({
              where: { id: { in: idDasar }, ...whereAlasan },
              select: { id: true },
            })
          ).map((x) => x.id),
        )
      : null;
  const idTersaring = idLolosAlasan ? idDasar.filter((id) => idLolosAlasan.has(id)) : idDasar;
  const idTab = urutDibuka
    ? urutkanMenurutDibuka(idTersaring, await bacaDibukaTerakhir(pengguna.id, idTersaring), urutDibuka)
    : idTersaring;

  /**
   * Angka chip alasan — kotak masuk IGNORED + yang gugur sesudah corong, dari
   * database (bukan dari baris yang dimuat).
   */
  const perAlasan: Record<string, number> | null =
    tab === 'TIDAK_LOLOS'
      ? await (async () => {
          const lingkup: Prisma.ApplicationWhereInput = {
            AND: [
              wherePosisi,
              {
                OR: [
                  { AND: [KOTAK_MASUK, { status: ApplicationStatus.IGNORED }] },
                  { id: { in: ringkas.idPerTab.TIDAK_LOLOS } },
                ],
              },
            ],
          };
          const [g, gKode, sesiBatal] = await Promise.all([
            prisma.application.groupBy({ by: ['alasanTidakLolos'], where: lingkup, _count: { _all: true } }),
            prisma.application.groupBy({ by: ['alasanTidakLolosKode'], where: { AND: [lingkup, { alasanTidakLolosKode: { not: null } }] }, _count: { _all: true } }),
            prisma.application.count({ where: { AND: [lingkup, { ...TANPA_KODE, ...SESI_BATAL }] } }),
          ]);
          const hasil: Record<string, number> = Object.fromEntries(golonganUrut(daftarAlasan).map((k) => [k, 0]));
          for (const x of g) hasil[x.alasanTidakLolos ?? 'TANPA'] = (hasil[x.alasanTidakLolos ?? 'TANPA'] ?? 0) + x._count._all;
          // Baris berkode baru (kolom enum kosong) ikut terhitung "TANPA" di atas — dipindah ke kodenya.
          for (const x of gKode) {
            if (!x.alasanTidakLolosKode) continue;
            hasil[x.alasanTidakLolosKode] = (hasil[x.alasanTidakLolosKode] ?? 0) + x._count._all;
            hasil.TANPA -= x._count._all;
          }
          // Yang tanpa kode dipecah: sesi dibatalkan vs alasan tidak tercatat.
          hasil.SESI_DIBATALKAN = sesiBatal;
          hasil.TANPA -= sesiBatal;
          return hasil;
        })()
      : null;
  const idDiambil = tabKotakMasuk
    ? halaman === 1 && !dicekDipilih
      ? idTab
      : []
    : idTab.slice((halaman - 1) * ukuranHalaman, halaman * ukuranHalaman);

  const barisDiproses =
    idDiambil.length === 0
      ? []
      : await prisma.application.findMany({
          where: { id: { in: idDiambil } },
          select: ISI_LAMARAN,
        });

  /**
   * Dikembalikan ke urutan `idDiambil`.
   *
   * `findMany` dengan `in` TIDAK menjamin urutan — ia mengembalikan apa adanya
   * dari database. Tanpa baris ini, urutan "yang menuntut tindakan di atas"
   * yang barusan disusun hilang begitu saja, dan tidak ada error yang muncul:
   * yang terlihat cuma daftar yang urutannya terasa acak.
   */
  const urutId = new Map(idDiambil.map((id, i) => [id, i]));
  const diproses = barisDiproses.sort(
    (a, b) => (urutId.get(a.id) ?? 0) - (urutId.get(b.id) ?? 0),
  );

  /**
   * Baris yang benar-benar digambar — satu halaman, satu tab.
   *
   * Di tab kotak masuk keduanya digabung lalu diurutkan menurut tanggal
   * mengikuti pilihan HRD (terbaru/terlama dulu). Mengurutkannya di sini, bukan
   * membiarkan hasil kueri apa adanya, memperbaiki satu kekeliruan lama:
   * dulu gabungannya selalu diurutkan terbaru-dulu, jadi "terlama dulu"
   * mengambil halaman yang benar tapi menggambarnya terbalik di dalam halaman
   * itu.
   */
  const applications = (
    tabKotakMasuk
      ? [...(kotakPerluDicek ?? lamaranKotak), ...diproses].sort((a, b) =>
          urutKotak === 'asc'
            ? a.receivedAt.getTime() - b.receivedAt.getTime()
            : b.receivedAt.getTime() - a.receivedAt.getTime(),
        )
      : diproses
  ).filter(bukanGanda); // kuerinya sudah menolak GANDA; ini mempersempit tipe


  /**
   * Paket tes tiap lowongan, untuk menandai sesi yang PAKETNYA SUDAH TIDAK
   * COCOK (7 September 2026).
   *
   * Dipakai memutuskan apakah tombol Ubah tes (aksi `SESUAIKAN_TES`) perlu muncul di baris ini.
   * Sebelumnya tombol itu muncul di SETIAP baris tab Psikotes — lima tombol
   * berjajar, dan yang benar-benar dikerjakan tiap hari (Tinjau hasil)
   * tenggelam di antara empat tombol perbaikan yang hampir tidak pernah
   * dipakai.
   *
   * Layar hanya MENANDAI, tidak memutuskan: perbandingannya sederhana — kode
   * tes yang sama atau tidak. Yang menentukan apa yang ditambah, apa yang
   * dibuang, dan kapan harus menolak tetap `sesuaikanTesDenganLowongan()` di
   * server. Kalau layar ikut memutuskan, dua aturan untuk satu hal pasti
   * menyimpang.
   */
  /**
   * Angka tab, dan berapa di tiap tab yang menunggu HRD.
   *
   * Yang sudah diproses dihitung dari baris ringkas (tanpa batas); kotak masuk
   * dari `COUNT` database. Keduanya tidak bisa saling menghitung dua kali karena
   * `KOTAK_MASUK` dan `SUDAH_MASUK_CORONG` kebalikan tepat.
   *
   * `perluTinjau` ikut dihitung di server sejak barisnya diambil per halaman —
   * dulu browser menghitungnya dari baris yang dimuat, dan begitu yang dimuat
   * tinggal satu halaman, titik hijaunya padam untuk pekerjaan yang sebenarnya
   * masih menumpuk di halaman dua.
   */
  const jumlahTab = ringkas.jumlah;
  const perluTinjauTab = ringkas.perluTinjau;
  const kotakNew =
    jumlahKotakMasuk.find((j) => j.status === ApplicationStatus.NEW)?._count._all ?? 0;
  const kotakIgnored =
    jumlahKotakMasuk.find((j) => j.status === ApplicationStatus.IGNORED)?._count._all ?? 0;
  jumlahTab.BELUM_SCREENING += kotakNew;
  jumlahTab.TIDAK_LOLOS += kotakIgnored;
  /**
   * Seluruh isi kotak masuk "Belum screening" memang menunggu HRD, dan seluruh
   * "Tidak lolos" memang sudah tertutup. Itu bukan tebakan — keduanya dikunci
   * `cek:tahap` lewat `keadaanBaris()`.
   */
  perluTinjauTab.BELUM_SCREENING += kotakNew;

  const paketLowongan = new Map(lowongan.map((l) => [l.id, [...l.tes].sort().join(',')]));

  /**
   * Ke mana undangan tes TERAKHIR benar-benar dikirim aplikasi.
   *
   * Dibaca sekali untuk seluruh baris yang dimuat, bukan per baris. Dipakai
   * memutuskan apakah tombol "Kirim ulang undangan" perlu muncul: tombolnya
   * hanya berarti kalau alamat tujuannya sekarang BERBEDA dari yang dulu
   * dikirimi, atau kalau pengirimannya memang gagal.
   *
   * Sesi yang linknya dikirim HRD lewat WhatsApp tidak punya baris di sini, dan
   * itu benar — aplikasi tidak pernah mengirim apa pun untuk mereka, jadi
   * "kirim ulang" bukan kata yang tepat. Untuk mereka yang berguna "Lihat link
   * tes".
   */
  const idSesi = applications.map((a) => a.testSessionId).filter((id): id is string => Boolean(id));
  /**
   * "Pilihan ganda X/Y" untuk prescreening yang sudah dijawab (20 Oktober 2026)
   * — HANYA baris di halaman ini. Kuncinya dibaca server dan tidak pernah sampai
   * ke halaman kandidat.
   */
  const idPre = applications
    .map((a) => a.screenings.find((s) => s.jenis === JenisTautan.PRESCREENING))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => s.id);
  const bacaKirimanTab = applications.length > 0 && (tab === 'LOLOS_CV' || tab === 'PSIKOTES' || tab === 'TES_TEKNIS');

  /**
   * Bacaan untuk baris di halaman ini — DIJALANKAN BERSAMAAN (optimasi #3, 30 November
   * 2026). Kedelapannya hanya bergantung pada baris halaman yang sudah dibaca di atas, tidak
   * pada satu sama lain; dulu ditunggu satu per satu. Pengolahan hasilnya di bawah tetap.
   */
  const [
    suratUndangan,
    bacaanUndangan,
    barisNilaiPre,
    barisKirimanTab,
    dibukaTerakhir,
    ringkasPenilaian,
    [lamaranLain, nomorSama],
    namaTidakHadir,
    barisAntreanInterview,
    kalenderDiam,
    batasDiam,
    cocokDaftarHitam,
    namaDicek,
  ] = await Promise.all([
    idSesi.length === 0
      ? Promise.resolve([])
      : prisma.mailDelivery.findMany({
          where: { jenis: JenisSurat.UNDANGAN_TEST, testSessionId: { in: idSesi } },
          // `tujuan` ikut dibaca supaya bisa disebut kalau suatu saat layar
          // perlu menampilkannya; `status` = saluran email di kolom Progres tes.
          select: { testSessionId: true, tujuan: true, status: true, percobaan: true, terkirimPada: true },
        }),
    idSesi.length === 0
      ? Promise.resolve(null)
      : Promise.all([
          prisma.kirimanKandidat.findMany({
            where: {
              testSessionId: { in: idSesi },
              jenis: { in: ['PSIKOTES', 'UJIAN'] },
              status: { in: ['TERKIRIM', 'GAGAL', 'DIMATIKAN', 'DIBUKA_WA'] },
            },
            select: { testSessionId: true, jenis: true, pada: true },
          }),
          prisma.screeningSubmission.findMany({
            where: { testSessionId: { in: idSesi }, jenis: 'UJIAN' },
            orderBy: { createdAt: 'desc' },
            select: { testSessionId: true, createdAt: true },
          }),
        ]),
    idPre.length === 0
      ? Promise.resolve([])
      : prisma.screeningSubmission.findMany({
          where: { id: { in: idPre } },
          select: {
            id: true,
            jawaban: true,
            forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, kunci: true } } } } } },
          },
        }),
    !bacaKirimanTab
      ? Promise.resolve([])
      : prisma.kirimanKandidat.findMany({
          where: {
            applicationId: { in: applications.map((a) => a.id) },
            status: { in: ['DIBUKA_WA', 'TERKIRIM', 'DISIAPKAN_WA', 'GAGAL'] },
            jenis:
              tab === 'LOLOS_CV' ? { in: ['PRESCREENING', 'PRESCREENING_WA'] } : tab === 'PSIKOTES' ? 'PSIKOTES' : 'UJIAN',
          },
          orderBy: { pada: 'desc' },
          select: { applicationId: true, pada: true, status: true, saluran: true, olehId: true },
        }),
    // Penanda "✓ dibuka" di kolom CV (15 September 2026): hanya untuk baris di
    // halaman ini, hanya yang dibuka akun ini. Tanggal ikut ditulis kalau bukan
    // hari ini — tanpa itu urutan "paling lama dibuka" tidak terbaca alasannya.
    bacaDibukaTerakhir(
      pengguna.id,
      applications.map((a) => a.id),
    ),
    // Lembar Kandidat: ringkasan penilaian penilai, hanya sesi di halaman ini.
    ringkasPenilaianSesi(idSesi),
    // Lamaran lain dari email yang sama (13 November 2026) — hanya baris di
    // halaman ini, tapi kembarannya dicari di SELURUH tabel dan tab mana pun.
    // T05 (23 November 2026): nomor WhatsApp sama dengan lamaran AKTIF orang lain —
    // sekali untuk seluruh baris halaman ini, pasangannya dicari di seluruh tabel.
    Promise.all([
      bacaLamaranLain(applications, paketPer, sekarang, corongPenuh),
      nomorSamaUntuk(applications.map((a) => a.id), paketPer, sekarang, corongPenuh),
    ]),
    // Tab Interview (9j): siapa yang menandai tidak hadir — hanya tab ini yang menampilkannya.
    tab === 'INTERVIEW' ? namaTidakHadirSesi(idSesi) : Promise.resolve(new Map<string, string>()),
    // Review lanjutan 2 Desember 2026 (#1): link formulir (undangan interview) yang
    // masih DISIAPKAN di antrean WA dan belum dibuka — disebut di penegasan Offering.
    tab === 'INTERVIEW' && applications.length > 0
      ? prisma.kirimanKandidat.findMany({
          where: {
            applicationId: { in: applications.map((a) => a.id) },
            jenis: 'UNDANGAN_INTERVIEW',
            status: { in: ['DISIAPKAN_WA', 'DIBUKA_WA', 'TERKIRIM'] },
          },
          orderBy: { pada: 'desc' },
          select: { applicationId: true, status: true, pada: true },
        })
      : Promise.resolve([]),
    // Lencana "diam N hari kerja" (3 Desember 2026): jam kerja & hari libur Pengaturan,
    // batasnya Pengaturan → Batas "diam" (Progress rekrutmen). Keduanya tidak pernah melempar.
    muatKalender().then((k) => k.k),
    muatSatu('BATAS_DIAM').then((b) => b.progress),
    // Daftar hitam (putaran 4): kapsul merah di baris mana pun yang cocok. Tidak pernah melempar.
    cocokDaftarHitamLamaran(applications.map((a) => a.id), sekarang),
    // K6 (4 Desember 2026): siapa yang menandai "Sudah dicek" — Detail kandidat saja.
    (async () => {
      const id = [...new Set(applications.map((a) => a.dicekOlehId).filter((x): x is string => Boolean(x)))];
      if (id.length === 0) return new Map<string, string>();
      const u = await prisma.hrdUser.findMany({ where: { id: { in: id } }, select: { id: true, name: true } }).catch(() => []);
      return new Map(u.map((x) => [x.id, x.name]));
    })(),
  ]);
  // T007: berapa kali undangan tes sudah dikirim & kapan terakhir sampai ke server email.
  const riwayatUndangan = new Map(
    suratUndangan.map((m) => [m.testSessionId ?? '', { kali: m.percobaan, terakhir: m.terkirimPada?.toISOString() ?? null }]),
  );
  const undanganTerkirim = new Map(suratUndangan.map((m) => [m.testSessionId ?? '', { tujuan: m.tujuan }]));
  // #1: kiriman undangan interview TERAKHIR per lamaran masih DISIAPKAN_WA, dan masih
  // dalam umur antrean (7 hari, `UMUR_ANTREAN_HARI`) — butir lebih tua tidak tampil di antrean.
  const formulirDiAntrean = new Set<string>();
  {
    const terakhir = new Map<string, { status: string; pada: Date }>();
    for (const b of barisAntreanInterview) if (!terakhir.has(b.applicationId)) terakhir.set(b.applicationId, b);
    const batas = sekarang.getTime() - UMUR_ANTREAN_MS;
    for (const [id, b] of terakhir) if (b.status === 'DISIAPKAN_WA' && b.pada.getTime() >= batas) formulirDiAntrean.add(id);
  }
  /**
   * Sesi yang undangan tesnya pernah BENAR-BENAR terkirim lewat email, menurut
   * catatan surat (13 November 2026). Sebagian jalur kirim (Input lamaran,
   * Kirim ulang undangan) mencatat surat tanpa baris `kiriman_kandidat` — tanpa
   * ini kolom Progres tes tidak bisa menyebut "Form · Email" untuk mereka.
   */
  const suratTerkirim = new Set(suratUndangan.filter((m) => m.status === 'TERKIRIM').map((m) => m.testSessionId ?? ''));
  const suratGagal = new Set(suratUndangan.filter((m) => m.status === 'GAGAL').map((m) => m.testSessionId ?? ''));
  /**
   * Jenis undangan TERAKHIR per sesi (25 November 2026, temuan A6u) — bahan bunyi
   * penegasan "Kirim ulang undangan". Saringannya SAMA dengan `undanganTerakhirSesi()`
   * di server, termasuk batasnya: hanya surat SESUDAH tes teknis ditambahkan ke sesi
   * (`undanganSesudahTesTeknis()`, waktu baris tes teknis sesi itu dibuat).
   */
  const undanganTerakhir = new Map<string, 'PSIKOTES' | 'UJIAN'>();
  if (bacaanUndangan) {
    const [baris, tesTeknisSesi] = bacaanUndangan;
    const sejak = new Map<string, Date>();
    for (const t of tesTeknisSesi) if (t.testSessionId && !sejak.has(t.testSessionId)) sejak.set(t.testSessionId, t.createdAt);
    const perSesi = new Map<string, { jenis: 'PSIKOTES' | 'UJIAN'; pada: Date }[]>();
    for (const b of baris) {
      if (!b.testSessionId) continue;
      const daftar = perSesi.get(b.testSessionId) ?? [];
      daftar.push({ jenis: b.jenis === 'UJIAN' ? 'UJIAN' : 'PSIKOTES', pada: b.pada });
      perSesi.set(b.testSessionId, daftar);
    }
    for (const [sesiId, daftar] of perSesi) {
      const j = undanganSesudahTesTeknis(daftar, sejak.get(sesiId) ?? null);
      if (j) undanganTerakhir.set(sesiId, j);
    }
  }

  /**
   * Baris mana yang datang dari KOTAK MASUK — dipakai membetulkan angka tab.
   *
   * Tab "Tidak lolos" diisi DUA sumber: yang digugurkan di screening CV (kotak
   * masuk, dihitung database) dan yang gugur SESUDAHNYA — tesnya tidak lolos,
   * sesinya dibatalkan, tautannya kedaluwarsa (corong, dimuat seluruhnya).
   * Tanpa penanda ini keduanya tidak bisa dipisahkan di layar, dan angkanya
   * cuma menghitung yang pertama.
   *
   * Belum pernah terlihat karena sampai hari ini belum ada satu pun kandidat
   * yang digugurkan sesudah tes — jadi ia akan muncul pertama kali justru saat
   * seseorang benar-benar ditolak, dan angkanya diam-diam kurang satu.
   */
  const idKotakMasuk = new Set(lamaranKotak.map((a) => a.id));

  // "Pilihan ganda X/Y" (20 Oktober 2026) — barisnya dibaca bersama di atas (`barisNilaiPre`).
  const nilaiPre = new Map<string, { benar: number; dari: number }>();
  {
    for (const b of barisNilaiPre) {
      const soal = b.forms.flatMap((f) => f.form.pertanyaan);
      const jawab = Array.isArray(b.jawaban)
        ? (b.jawaban as { questionId?: unknown; nilai?: unknown }[])
            .filter((j) => typeof j?.questionId === 'string')
            .map((j) => ({ questionId: j.questionId as string, nilai: j.nilai }))
        : [];
      const n = nilaiPilihanGanda(soal, jawab);
      if (n.dari > 0) nilaiPre.set(b.id, { benar: n.benar, dari: n.dari });
    }
  }

  /**
   * Kapan HRD terakhir membuka WhatsApp untuk kiriman tahap ini — "WhatsApp
   * dibuka HRD · tanpa catatan terkirim" (mockup). Baris di halaman ini saja.
   */
  const waDibuka = new Map<string, Date>();
  // Lencana kanal (9h butir 6, 30 Oktober 2026): email yang TERKIRIM juga dibaca,
  // bukan hanya WhatsApp — dan tab Tes teknis ikut (tautan ujian).
  const emailTerkirim = new Set<string>();
  // Pernah disiapkan di antrean WA (13 November 2026) — "Buka antrean WA" kalau
  // belum dibuka dan tidak ada email; juga dasar "Form · WA" di kolom khusus.
  const waDisiapkan = new Set<string>();
  // Backlog a (2 Des 2026): lencana "Buka antrean WA" hanya kalau antrean AKUN INI memang
  // memuat butirnya — milik akun ini dan ≤ 7 hari (`antreanTersimpan()`). Tanpa itu lencana
  // mengajak membuka antrean yang ternyata kosong. `waDisiapkan` di atas tetap untuk "Form · WA".
  const antreanAkun = new Set<string>();
  const batasAntrean = sekarang.getTime() - UMUR_ANTREAN_MS;
  const emailGagal = new Set<string>();
  if (bacaKirimanTab) {
    for (const b of barisKirimanTab) {
      if (b.status === 'DIBUKA_WA' && !waDibuka.has(b.applicationId)) waDibuka.set(b.applicationId, b.pada);
      if (b.status === 'TERKIRIM' && b.saluran === 'EMAIL') emailTerkirim.add(b.applicationId);
      if (b.status === 'DISIAPKAN_WA') waDisiapkan.add(b.applicationId);
      if (b.status === 'DISIAPKAN_WA' && b.olehId === pengguna.id && b.pada.getTime() >= batasAntrean) antreanAkun.add(b.applicationId);
      if (b.status === 'GAGAL' && b.saluran === 'EMAIL') emailGagal.add(b.applicationId);
    }
  }
  // Tab Psikotes: undangan tes yang tercatat TERKIRIM di catatan surat juga
  // dihitung email — sebagian jalur kirim tidak menulis `kiriman_kandidat`.
  if (tab === 'PSIKOTES') {
    for (const a of applications) {
      if (!a.testSessionId) continue;
      if (suratTerkirim.has(a.testSessionId)) emailTerkirim.add(a.id);
      if (suratGagal.has(a.testSessionId)) emailGagal.add(a.id);
    }
  }
  // Saluran link form satu lamaran — "Form · Email / WA" di kolom khusus.
  const saluranKirim = (id: string) => ({
    email: emailTerkirim.has(id),
    wa: waDibuka.has(id),
    antrean: waDisiapkan.has(id),
    emailGagal: emailGagal.has(id) && !emailTerkirim.has(id),
  });
  const lowonganPer = new Map(lowongan.map((l) => [l.id, l]));

  const items: LamaranItem[] = applications.map((a) => {
    // TERBARU per jenis. Tautan yang diterbitkan ulang membuat beberapa baris
    // sejenis; yang menentukan tahap selalu yang paling akhir diterbitkan —
    // yang lama sudah dimatikan saat penerbitan ulang.
    const tautanForm = a.screenings.find((s) => s.jenis === JenisTautan.FORM) ?? null;
    const tautanUjian = a.screenings.find((s) => s.jenis === JenisTautan.UJIAN) ?? null;
    const tautanPre = a.screenings.find((s) => s.jenis === JenisTautan.PRESCREENING) ?? null;
    // Prescreening lewat WhatsApp (20 Oktober 2026, siang) — baris tanpa
    // tautan; `createdAt`-nya = kapan WA pertama kali dibuka.
    const barisPreWa = a.screenings.find((s) => s.jenis === JenisTautan.PRESCREENING_WA) ?? null;
    // Kolom "Screening WA" dan penanda diam masih membaca tautan FORM — itulah
    // tautan yang dikirim HRD lewat WhatsApp.
    const screening = tautanForm;

    /**
     * Tab dihitung di satu tempat — `tahapLamaran()`, yang murni dan diuji
     * `npm run cek:tahap`. Layar tidak pernah menyimpulkan sendiri dari
     * kolom-kolom mentahnya: kesimpulan yang disusun dua kali pasti berbeda
     * suatu hari, dan bedanya hanya tampak sebagai dua angka yang tidak sepakat.
     */
    /**
     * `untukTab()` — pemetaan yang SAMA dengan angka tab (20 Oktober 2026).
     * Sebelumnya disusun ulang di sini, dan dua penyusun untuk satu bentuk
     * pasti menyimpang suatu hari: orangnya terhitung di satu tab, barisnya
     * tergambar di tab lain.
     */
    const untukTab: LamaranUntukTab = untukTabBersama(a, paketPer);

    const tab = tahapLamaran(untukTab, sekarang);
    // Tab tujuan kalau prescreening-nya diputuskan "Lanjut" — tulisan tombol.
    // Berlaku untuk kedua mode prescreening — keputusan WhatsApp memakai kolom
    // yang sama (20 Oktober 2026, siang).
    const tabSesudahLanjut =
      tab === 'LOLOS_CV'
        ? tahapLamaran(
            {
              ...untukTab,
              prescreening: { status: 'SETUJU', expiresAt: sekarang, hasilTinjauan: 'LANJUT' },
            },
            sekarang,
          )
        : null;
    const low = a.positionId ? lowonganPer.get(a.positionId) : undefined;

    /**
     * Apa yang sedang ditunggu dari orang ini — dihitung PER BARIS, bukan
     * diturunkan dari tabnya.
     *
     * Sejak tab digabung (29 Agustus 2026), satu tab memuat orang yang sedang
     * mengerjakan tesnya DAN orang yang hasilnya menunggu dibaca. Keterangan
     * tingkat tab tidak bisa membedakan keduanya; ini yang bisa.
     */
    const keadaan = keadaanBaris(untukTab, sekarang);

    // "Tidak lolos" di tab mana pun (21 Oktober 2026): jalurnya dipilih aturan
    // yang SAMA dengan route lamaran, dari bahan yang sama — `dasarTidakLolos()`.
    const dasarTolak = dasarTidakLolos(untukTab, tab, keadaan, Boolean(a.testSession?.candidate));

    // Tab tujuan kalau hasil psikotesnya diputuskan "Lolos" — tulisan tombol di
    // jendela Tinjau hasil ("Lolos, lanjut tes teknis / interview"). Dihitung
    // dengan aturan tab, pola yang sama dengan `tabSesudahLanjut`.
    // Hanya Tes teknis atau Interview yang bermakna sebagai tulisan tombol;
    // keadaan lain (sudah diwawancara, cadangan) tidak menyisakan tujuan.
    const tujuanLolosTes =
      untukTab.sesi && untukTab.sesi.attempts.length > 0
        ? tahapLamaran({ ...untukTab, sesi: { ...untukTab.sesi, hiringDecision: 'INTERVIEW' } }, sekarang)
        : null;
    // Sesi lama di lowongan bertes teknis: tes teknisnya ditambahkan ke link dari tab
    // Psikotes, tanpa memindahkan kandidat (24 November 2026 sore).
    const tambahTesTeknisPsikotes = bolehTambahTesTeknisDiPsikotes(untukTab, tab, sekarang);
    const tabSesudahLolosTes =
      tujuanLolosTes === 'TES_TEKNIS' || tujuanLolosTes === 'INTERVIEW' ? tujuanLolosTes : null;

    // Penanda "diam N hari" hanya masuk akal selama yang ditunggu kandidatnya.
    // Di baris yang menunggu HRD, yang diam bukan kandidatnya melainkan kita
    // sendiri — menandainya sebagai keterlambatan orang lain menyesatkan.
    const diamSejak =
      keadaan === 'MENUNGGU_KANDIDAT'
        ? (tab === 'TES_TEKNIS' ? (screening?.createdAt ?? null) : (a.handledAt ?? null))
        : keadaan === 'MENUNGGU_WA'
          ? (barisPreWa?.createdAt ?? null)
          : null;

    const tesTeknisSesi = untukTab.ujian ? { dijawab: untukTab.ujian.status !== 'MENUNGGU' } : null;

    return {
    id: a.id,
    tab,
    keadaan,
    prescreening: barisTautan(tautanPre),
    pilihanGanda: tautanPre ? (nilaiPre.get(tautanPre.id) ?? null) : null,
    adaSow: Boolean(tautanPre?.agreementId),
    waDibukaPada: waDibuka.get(a.id)?.toISOString() ?? null,
    emailTerkirim: emailTerkirim.has(a.id),
    // T003: email link gagal dan belum ada yang terkirim.
    emailGagal: emailGagal.has(a.id) && !emailTerkirim.has(a.id),
    waDisiapkan: antreanAkun.has(a.id),
    // "Dibuka" psikotes = data diri sudah diisi (9h jawaban 4); "Mengerjakan" =
    // ada tes yang sudah dimulai.
    dataDiriDiisi: Boolean(a.testSession?.candidate),
    // Lencana tab "Psikotes & Tes teknis" (9i Tahap 7) — penyusun yang sama dengan chipnya.
    lencana: tab === 'PSIKOTES' ? lencanaPsikotesLamaran(untukTab, keadaan) : null,
    alurGabung: untukTab.sesi?.alur === 'GABUNG',
    tesDimulai: a.testSession?.attempts.some((t) => t.status !== 'NOT_STARTED') ?? false,
    prescreeningLewatWa: Boolean(barisPreWa),
    prescreeningWaTanpaBuka: Boolean(
      barisPreWa?.reviewedAt && barisPreWa.reviewedAt.getTime() === barisPreWa.createdAt.getTime(),
    ),
    tesSelesai:
      a.testSession?.attempts.filter((t) => t.status === 'SUBMITTED' || t.status === 'AUTO_SUBMITTED').length ?? 0,
    tesTotal: a.testSession?.attempts.length ?? 0,
    paketTes: low
      ? low.tes.length === 0
        ? 'tanpa psikotes'
        : `${low.tes.length} tes · ${low.tes.map((k) => sebutanTesPendek(k)).join(', ')}`
      : null,
    linkDikirimPada: a.testSession?.invitedAt?.toISOString() ?? null,
    tahapKeluar: (a.tahapKeluar as TabLamaran | null) ?? null,
    keluarAlasan: a.keluarAlasan,
    alasanTidakLolos: kodeTidakLolos(a),
    golonganAlasan: golonganTidakLolos(kodeTidakLolos(a), a.testSession?.status),
    namaDicek: a.namaDicekPada !== null,
    nomorSama: nomorSama[a.id] ?? null,
    tabSesudahLanjut,
    tabSesudahLolosTes,
    tidakLolos: pilihTidakLolos(dasarTolak),
    tidakLolosMassal: bolehTidakLolosMassal(dasarTolak),
    // P1 / P3a / P4 (24 November 2026) — dihitung di sini dengan aturan yang sama
    // dengan server, supaya tombol yang tampil tidak ditolak tanpa sebab yang terbaca.
    tautanTeknisLama: punyaTautanTeknisLama({ adaSesi: untukTab.sesi !== null, ujian: untukTab.ujian }),
    perpanjangTeknisLama: tab === 'TIDAK_LOLOS' && tidakLolosKarenaTautanTeknisLewat(untukTab, sekarang),
    // Bunyi "Kirim ulang undangan" (25 November 2026): undangan TERAKHIR sesi ini
    // menang, baru `tinggalTesTeknis()` — `bunyiUndanganTesTeknis()`, sama dengan server.
    tinggalTesTeknis: untukTab.sesi
      ? bunyiUndanganTesTeknis({
          undanganTerakhir: (a.testSessionId && undanganTerakhir.get(a.testSessionId)) || null,
          tinggal: tinggalTesTeknis({
            alur: untukTab.sesi.alur,
            attempts: untukTab.sesi.attempts,
            tesTeknis: tesTeknisSesi,
          }),
        })
      : false,
    // "Kirim link baru" untuk kandidat yang tinggal tes teknis (P5 sisa, 27 November 2026).
    linkBaruTesTeknis: untukTab.sesi
      ? linkBaruBerbunyiTesTeknis({
          undanganTerakhir: (a.testSessionId && undanganTerakhir.get(a.testSessionId)) || null,
          alur: untukTab.sesi.alur,
          attempts: untukTab.sesi.attempts,
          tesTeknis: tesTeknisSesi,
        })
      : false,
    // Mode KANDIDAT, bukan mode lowongan: jejak pengirimannya menang (K3, 22 Oktober 2026).
    modePrescreening: modePrescreeningKandidat(untukTab),
    pindahPsikotes: bolehPindahPsikotes(dasarTolak),
    // Pindahkan ke Interview & Cadangkan atas hasil tes (9g) — aturan yang sama
    // dengan route DECIDE.
    keputusanTes: keputusanHasilTes(dasarTolak, { tambahTesTeknis: tambahTesTeknisPsikotes }),
    // "Tambahkan tes teknis ke link" langsung di tab Psikotes (24 November 2026 sore).
    tambahTesTeknisPsikotes,
    tahapCadangan: (a.tahapCadangan as TabLamaran | null) ?? null,
    cadanganAlasan: a.cadanganAlasan,
    diamSejak: diamSejak?.toISOString() ?? null,
    // Dihitung SERVER dengan jam server (BUG-030) dan kalender kerja Pengaturan.
    diamHariKerja: diamSejak ? Math.floor(hariKerjaSejak(diamSejak, sekarang, kalenderDiam)) : null,
    batasDiamHariKerja: batasDiam,
    source: a.source,
    sourceLain: a.sourceLain,
    applicantEmail: a.applicantEmail,
    // Uji akhir 21 Nov 2026 (T10): penegasan kirim menyebut alamat yang BENAR-BENAR dituju
    // server. Sesudah kandidat mengisi formulir, alamatnya di sana yang dipakai (aturan
    // 4 Sept 2026), bukan email lamaran yang diketik HRD.
    emailTujuan: (a.testSession ? emailKandidat(a.testSession) : null) ?? a.applicantEmail,
    applicantName: a.applicantName,
    /**
     * Nomor yang BERLAKU, bukan yang pertama kali dicatat.
     *
     * Kandidat boleh membetulkan nomornya sendiri di formulir data diri, dan
     * kalau yang tampil tetap ketikan HRD, tombol WhatsApp membuka percakapan
     * ke nomor yang sudah diketahui salah — tanpa satu pun catatan pengiriman
     * yang bisa memberi tahu bahwa pesannya sampai ke orang lain.
     * Aturannya , satu tempat untuk seluruh aplikasi.
     */
    phone: nomorKandidat({
      candidate: a.testSession?.candidate ?? null,
      applications: [{ phone: a.phone }],
    }),
    dariKotakMasuk: idKotakMasuk.has(a.id),
    positionApplied: a.positionApplied,
    subject: a.subject,
    sourceUrl: a.sourceUrl,
    receivedAt: a.receivedAt.toISOString(),
    status: a.status,
    testSessionId: a.testSessionId,

    /**
     * Paket tes sesinya sudah tidak cocok dengan lowongannya.
     *
     * Dibandingkan memakai lowongan yang tercatat di SESI, bukan di lamaran:
     * keduanya dijaga sejalan oleh "Ubah data", tapi baris lama bisa saja
     * berbeda — dan yang dibaca `sesuaikanTesDenganLowongan()` di server adalah
     * lowongan sesinya. Kalau layar membandingkan yang lain, tombolnya muncul
     * untuk pekerjaan yang tidak ada.
     *
     * Sesi tanpa lowongan tidak ditandai: paketnya memang tidak bisa dibaca,
     * dan tombolnya nanti menolak dengan kalimatnya sendiri.
     */
    // Tes yang SENGAJA disusun khusus (12 November 2026) tidak dianggap "tidak
    // cocok": tombol penyesuaian tidak boleh mengajak membetulkannya.
    tesKhusus: Boolean(a.testSession?.tesKhususPada),
    tesTidakCocok: Boolean(
      !a.testSession?.tesKhususPada &&
      a.testSession?.positionId &&
        paketLowongan.has(a.testSession.positionId) &&
        paketLowongan.get(a.testSession.positionId) !==
          [...new Set(a.testSession.attempts.map((t) => t.testDefinition.code))].sort().join(','),
    ),

    /**
     * Undangan tesnya PERNAH dikirim aplikasi — jadi mengirim ulang masuk akal.
     *
     * Syaratnya sengaja selonggar ini (7 September 2026, keputusan HRD).
     * Bentuk yang lebih ketat sempat dipakai — "hanya kalau alamatnya berubah
     * atau pengirimannya gagal" — dan ditolak karena menutup kasus yang justru
     * sering: kandidat yang alamatnya SUDAH BENAR tapi suratnya tidak pernah
     * dia baca, karena masuk folder spam. Di situ tidak ada yang berubah dan
     * tidak ada yang gagal, jadi tombolnya tidak pernah muncul — padahal itulah
     * saat ia paling dibutuhkan.
     *
     * Yang TIDAK ditandai: sesi yang linknya dikirim HRD lewat WhatsApp. Untuk
     * mereka aplikasi tidak pernah mengirim apa pun, jadi "kirim ulang" bukan
     * kata yang tepat — yang berguna di sana "Lihat link tes".
     */
    undanganPernahDikirim: Boolean(a.testSessionId && undanganTerkirim.has(a.testSessionId)),
    riwayatUndangan: (a.testSessionId && riwayatUndangan.get(a.testSessionId)) || null,

    // Sesi TANPA TES — langsung dari Lolos CV ke interview (22 September
    // 2026). Tidak ada hasil tes yang bisa ditinjau, jadi tombolnya disembunyikan.
    tanpaTes: Boolean(a.testSession && a.testSession.attempts.length === 0),

    // Boleh "Tidak lolos" tanpa hasil: formulir data diri belum diisi dan
    // belum ada tes yang dimulai. Aturannya satu, dipakai server juga.
    bolehTolakSebelumTes: Boolean(
      a.testSession &&
        !a.testSession.hiringDecision &&
        a.testSession.status !== 'CANCELLED' &&
        belumMenyentuhLinkTes({
          sudahIsiFormulir: a.testSession.candidate !== null,
          attempts: a.testSession.attempts,
        }),
    ),

    // Lowongan yang sudah ditetapkan HRD, kalau ada. Dipakai jendela
    // "Tandai lolos CV" untuk memilihkan yang sekarang berlaku, dan oleh
    // baris untuk menyebutkan naskah & tes apa yang akan dikirim.
    positionId: a.positionId,
    note: a.note,
    handledBy: a.handledBy?.name ?? null,
    importedBy: a.importedBy?.name ?? null,
    // Ada waktunya tapi tanpa nama = penarikan terjadwal. Tidak ada dua-duanya =
    // lamaran ini tercatat sebelum kolom penarik dibuat.
    importedAt: a.importedAt?.toISOString() ?? null,
    // null = sesi belum ada, atau kandidatnya belum mengisi formulir data diri.
    kandidat: a.testSession?.candidate
      ? { nama: a.testSession.candidate.fullName, email: a.testSession.candidate.email }
      : null,
    attachments: a.attachments.map((l) => ({
      id: l.id,
      filename: l.filename,
      sizeBytes: l.sizeBytes,
      // Hanya berkas yang punya alamat bagian MIME yang bisa diambil aplikasi.
      dariEmail: Boolean(l.imapPartId),
      // Hanya PDF yang boleh dibuka di dalam browser. Syaratnya disamakan persis
      // dengan yang dipakai route lampiran — kalau berbeda, tombol "Lihat" bisa
      // muncul untuk berkas yang ujungnya tetap terunduh.
      bisaDilihat:
        Boolean(l.imapPartId) &&
        (l.mimeType ?? '').toLowerCase().startsWith('application/pdf') &&
        /\.pdf$/i.test(l.filename),
    })),
    // Keadaannya TIDAK dihitung di sini, hanya datanya yang diteruskan.
    // Perhitungannya di keadaanScreening(), satu tempat, supaya layar HRD dan
    // pemeriksaan otomatis membaca aturan yang sama.
    screening: barisTautan(screening),
    formulirDiAntreanWa: formulirDiAntrean.has(a.id),
    // Dipisah dari `screening`: satu orang bisa memegang keduanya sekaligus,
    // dan satu bidang berarti salah satunya hilang dari layar tanpa error.
    ujian: barisTautan(tautanUjian),
    // Fakta tahap sesudah tes, apa adanya. Kesimpulan tabnya sudah
    // dihitung di atas; yang ini hanya untuk keterangan di tiap baris —
    // "sudah dijadwalkan" berbeda tindakannya dari "belum", padahal
    // keduanya duduk di tab yang sama.
    sesudahTes: a.testSession
      ? {
          interviewAt: a.testSession.interviewAt?.toISOString() ?? null,
          interviewMinutes: a.testSession.interviewMinutes,
          interviewOutcome: a.testSession.progress?.interviewOutcome ?? null,
          offerStatus: a.testSession.progress?.offerStatus ?? null,
          offerPosition: a.testSession.progress?.offerPosition ?? null,
          offerSalary: a.testSession.progress?.offerSalary ?? null,
          offerNote: a.testSession.progress?.offerNote ?? null,
          onboardingStatus: a.testSession.progress?.onboardingStatus ?? null,
          onboardingPlannedOn: a.testSession.progress?.onboardingPlannedOn?.toISOString().slice(0, 10) ?? null,
          onboardingJoinedOn: a.testSession.progress?.onboardingJoinedOn?.toISOString().slice(0, 10) ?? null,
          onboardingNote: a.testSession.progress?.onboardingNote ?? null,
        }
      : null,
    penilaian: (a.testSessionId && ringkasPenilaian.get(a.testSessionId)) || null,
    // Optimasi #6 (30 Nov 2026): ke peramban hanya butir yang TAMPIL di awal Riwayat lamaran
    // (`pilahRiwayat()`, aturan yang sama dengan komponennya) + lamaran utama yang disebut
    // kalimat ganda; jumlah lengkapnya ikut. Kapsul & "Tandai ganda" tetap dihitung di bawah
    // dari daftar LENGKAP. Sisanya diambil saat lipatan dibuka (`/api/hrd/lamaran/[id]/lain`).
    ...(() => {
      const lain = lamaranLain.get(a.id) ?? [];
      const baris = susunRiwayatLamaran({ id: a.id, receivedAt: a.receivedAt.toISOString() }, lain);
      const { tampil, sembunyi } = pilahRiwayat(baris);
      const kirim = new Set(tampil.map((b) => b.l.id));
      for (const b of tampil) if (b.l.gandaDariId) kirim.add(b.l.gandaDariId);
      const sebelum = baris.filter((b) => b.jenis === 'sebelum').length;
      return {
        lamaranLain: lain.filter((l) => kirim.has(l.id)),
        riwayatLain: { sebelum, lainnya: baris.length - sebelum, sembunyi: sembunyi.length },
      };
    })(),
    // Lamaran ganda & pernah melamar (27 Nov 2026) — aturan murni `lamaran-ganda.ts`, sama dengan server.
    ...(() => {
      const lain = lamaranLain.get(a.id) ?? [];
      const ini: LamaranIni = {
        id: a.id,
        tab,
        tahapCadangan: (a.tahapCadangan as TabLamaran | null) ?? null,
        receivedAt: a.receivedAt.toISOString(),
        kunciPosisi: kunciPosisi({ positionId: a.positionId, namaLowongan: low?.name ?? null, positionApplied: a.positionApplied }),
        adaHasil: adaHasilDitinjau(dasarTolak),
        sebutanHasil: sebutanHasil(dasarTolak),
        sedangMengerjakan: Boolean(untukTab.sesi?.attempts.some((x) => x.status === 'IN_PROGRESS')),
      };
      const utama = calonUtama(ini, lain);
      // Kapsul di KEDUA lamaran (28 Nov 2026): pasangan = utama, atau yang tertinggal.
      const pasangan = pasanganGanda(ini, lain);
      const dulu = pernahMelamar(ini, lain);
      return {
        ganda: {
          utama,
          sebab: utama.length ? sebabTidakBolehGanda(ini, utama[0], lain) : null,
          catatan: utama.length ? catatanGanda(ini) : null,
          pasangan: pasangan.pasangan,
          lebihMaju: pasangan.lebihMaju,
        },
        pernahMelamar: dulu ? { bunyi: bunyiPernahMelamar(dulu.receivedAt, sekarang), lamaranId: dulu.id } : null,
        // Perlu dicek (putaran 4): Inbox = ganda + pernah melamar + daftar hitam; tab lain = daftar hitam.
        ...(() => {
          const cocok = cocokDaftarHitam.get(a.id) ?? [];
          const inbox = tab === 'BELUM_SCREENING';
          return {
            daftarHitam: kapsulDaftarHitam(cocok),
            sebabDicek: [sebabDaftarHitam(cocok), pasangan.pasangan.length ? 'Lamaran ganda' : null, dulu ? bunyiPernahMelamar(dulu.receivedAt, sekarang) : null]
              .filter(Boolean)
              .join(', ') || null,
            perluDicek:
              (inbox || tab === 'INTERVIEW') &&
              perluDicek({ dicekPada: a.dicekPada, ganda: inbox && pasangan.pasangan.length > 0, pernahMelamar: inbox && dulu !== null, cocok }),
            dicekPada: a.dicekPada?.toISOString() ?? null,
            dicekOleh: a.dicekPada ? (a.dicekOlehId ? (namaDicek.get(a.dicekOlehId) ?? 'HRD') : 'HRD') : null,
          };
        })(),
      };
    })(),
    interview:
      tab === 'INTERVIEW' && a.testSession
        ? (() => {
            const s = a.testSession;
            const dasar = { tab, interviewAt: s.interviewAt, tidakHadir: tidakHadirSesi(s) };
            return {
              jenis: s.interviewJenis,
              lokasi: s.interviewLocation,
              // Undangan sebelum 9j tidak mencatat saluran: yang terkirim dibaca EMAIL.
              // Undangan sebelum 9j tidak mencatat saluran — yang terkirim dibaca EMAIL,
              // kecuali jadwalnya sudah diulang sesudah 9j (lihat select).
              saluran: s.undanganSaluran ?? (s.interviewSentAt && s._count.jadwalRiwayat === 0 ? 'EMAIL' : null),
              tidakHadirOleh: namaTidakHadir.get(s.id) ?? (dasar.tidakHadir ? 'HRD' : null),
              tandaiTidakHadir: bolehTandaiTidakHadir(dasar, sekarang),
              pindahOffering: bolehPindahOffering(dasar, sekarang),
            };
          })()
        : null,
    // Kolom khusus tab (tabel pakem 9j, disetujui pemilik 5 November 2026) — satu
    // aturan murni, `isiKolomKhusus()`; yang di sini cuma mengumpulkan faktanya.
    khusus: isiKolomKhusus(
      tab,
      {
        sumber: sebutanSumber(a.source, a.sourceLain),
        subjek: a.subject,
        diterimaPada: a.receivedAt.toISOString(),
        prescreening: barisPreWa
          ? { kanal: 'WHATSAPP', pada: (waDibuka.get(a.id) ?? barisPreWa.createdAt).toISOString() }
          : tautanPre
            ? { kanal: 'APLIKASI', pada: tautanPre.createdAt.toISOString(), saluran: saluranKirim(a.id) }
            : null,
        tes: a.testSession
          ? {
              selesai: a.testSession.attempts.filter((t) => t.status === 'SUBMITTED' || t.status === 'AUTO_SUBMITTED').length,
              total: a.testSession.attempts.length,
              linkDikirimPada: a.testSession.invitedAt?.toISOString() ?? null,
              saluran: saluranKirim(a.id),
            }
          : null,
        jadwal: a.testSession
          ? {
              pada: a.testSession.interviewAt?.toISOString() ?? null,
              jenis: a.testSession.interviewJenis,
              lokasi: a.testSession.interviewLocation,
            }
          : null,
        penawaran: a.testSession?.progress
          ? {
              status: a.testSession.progress.offerStatus,
              dikirimPada: a.testSession.progress.offerSentAt?.toISOString() ?? null,
              dijawabPada: a.testSession.progress.offerRespondedAt?.toISOString() ?? null,
            }
          : null,
        bergabung: a.testSession?.progress
          ? {
              status: a.testSession.progress.onboardingStatus,
              rencana: a.testSession.progress.onboardingPlannedOn?.toISOString() ?? null,
              masuk: a.testSession.progress.onboardingJoinedOn?.toISOString() ?? null,
            }
          : null,
        tahapCadangan: a.tahapCadangan,
        cadanganPada: a.cadanganPada?.toISOString() ?? null,
        cadanganAlasan: a.cadanganAlasan,
        tahapKeluar: a.tahapKeluar,
        keluarPada: a.keluarPada?.toISOString() ?? null,
        keluarAlasan: a.keluarAlasan,
        alasan: labelGolongan(daftarAlasan, golonganTidakLolos(kodeTidakLolos(a), a.testSession?.status)),
      },
      (t) => tabLamaranLabel[t as TabLamaran]?.text ?? t,
    ),
    };
  });

  const baru = items.filter((i) => i.status === 'NEW').length;

  /**
   * Keterangan yang SELALU BENAR — aturan penarikan email dan keadaan saklar
   * surat penolakan — di pop-up "Cara kerja" sejajar judul (21 Oktober 2026,
   * permintaan HRD), seperti Pengaturan lowongan. Sebelumnya dua ikon "i"
   * sebaris sendiri di bawah judul (29 Agustus 2026): lebih kecil daripada
   * kotak aslinya, tapi tetap mendorong tabel kandidat ke bawah.
   *
   * Yang TIDAK ikut dipindah: seluruh kotak amber di bawah judul. Itu
   * peringatan yang menuntut tindakan, dan peringatan yang harus ditekan dulu
   * untuk dibaca adalah peringatan yang tidak dibaca siapa pun.
   */
  const caraKerja = (
    <CaraKerja sebarisTombol>
        {mail && (
          <section className="space-y-1">
            <p className="m-0 text-meta font-medium text-tinta-redup">Aturan penarikan email</p>
            <div>
              {mail.IMAP_HANYA_BERTANDA ? (
                <>
                  Yang ditarik dari <strong>{mail.IMAP_MAILBOX}</strong> hanya email yang{' '}
                  <strong>diberi bendera</strong> di webmail
                  {mail.IMAP_SUBJEK_LAMARAN && (
                    <>
                      , atau yang subjeknya berformat <strong>Lamaran - Posisi - Nama</strong>{' '}
                      (pemisahnya boleh tanda hubung atau garis bawah, berspasi maupun rapat —{' '}
                      <code>Lamaran_Posisi_Nama</code> juga terbaca)
                    </>
                  )}
                  . Selebihnya diabaikan, jadi lamaran yang tidak lolos screening CV tidak perlu
                  ditandai apa pun. Bendera boleh dipasang kapan saja — termasuk pada email lama.
                  {mail.IMAP_SUBJEK_LAMARAN && (
                    <>
                      {' '}
                      Untuk yang lewat format subjek, posisinya ikut tercatat otomatis, dan
                      balasan (<code>Re:</code>, <code>Fwd:</code>) sengaja tidak ditarik.
                    </>
                  )}
                  {/* Batas tanggal wajib disebut: tanpa keterangan ini, HRD yang
                      menandai email lama lalu tidak melihatnya muncul akan
                      mengira aplikasinya rusak. */}
                  {mail.IMAP_SEJAK && (
                    <>
                      {' '}
                      Email yang diterima sebelum{' '}
                      <strong>
                        {new Intl.DateTimeFormat('id-ID', {
                          dateStyle: 'long',
                          timeZone: 'UTC',
                        }).format(mail.IMAP_SEJAK)}
                      </strong>{' '}
                      tidak ditarik walau diberi bendera.
                    </>
                  )}
                </>
              ) : (
                <>
                  Yang ditarik adalah <strong>seluruh email baru</strong> di folder{' '}
                  <strong>{mail.IMAP_MAILBOX}</strong>. Kalau ingin memilih sendiri mana yang
                  masuk, isi <code>IMAP_HANYA_BERTANDA=&quot;true&quot;</code> — aplikasi hanya
                  akan menarik email yang Anda beri bendera.
                </>
              )}
            </div>
          </section>
        )}

        {kirim.smtpSiap && !kirim.penolakanMenyala && (
          <section className="space-y-1">
            <p className="m-0 text-meta font-medium text-tinta-redup">Surat penolakan sedang dimatikan</p>
            <div>
              Surat email untuk pelamar <strong>tidak lolos</strong> sedang{' '}
              <strong>dimatikan</strong>. Pilihan Email di jendela Tidak lolos tidak bisa dipilih.
              Kalau kebijakannya sudah diputuskan, minta pengembang mengisi{' '}
              <code>MAIL_PENOLAKAN_AKTIF=&quot;true&quot;</code>.
            </div>
          </section>
        )}
    </CaraKerja>
  );

  return (
    <div>
      <PageHeader
        judul="Progress rekrutmen"
        /* "di halaman ini": `items` hanya satu halaman satu tab, jadi angka ini
           bukan jumlah seluruh Inbox — yang itu angka pada tabnya. */
        keterangan={
          state?.lastRunAt
            ? `${baru} belum ditangani di halaman ini · penarikan terakhir ${formatDateTime(state.lastRunAt)}${state.lastError ? ' (gagal)' : ''}`
            : `${baru} belum ditangani di halaman ini.`
        }
        /* `lowongan` ikut ke jendela input karena tab "Ketik manual" bisa
           memasukkan kandidat langsung di tahap psikotes — dan paket tesnya
           dibaca dari lowongan orang itu, bukan dicentang sendiri. */
        aksi={<InputLamaran mailAktif={mailAktif} lowongan={lowongan} />}
        bantuan={mail || (kirim.smtpSiap && !kirim.penolakanMenyala) ? caraKerja : undefined}
        /* Keadaan sebaliknya justru lebih perlu diumumkan: menandai "tidak
           lolos" berubah dari catatan internal jadi tindakan yang mengirim
           surat ke orang, dan surat tidak bisa ditarik kembali. Ringkas di
           baris tombol (27 Oktober 2026, permintaan HRD) — dulu kotak amber
           selebar halaman yang mendorong tabel ke bawah; kalimat lengkapnya
           di tooltip. */
        penanda={
          kirim.smtpSiap && kirim.penolakanMenyala ? (
            <span
              title="Kalau Tidak lolos dikabari lewat Email, suratnya langsung terkirim dan tidak bisa ditarik. Alasan yang dipilih tidak ikut dikirim."
              className="text-meta text-tinta-redup"
            >
              <strong>Surat penolakan menyala</strong> · Pilihan Email di Tidak lolos langsung mengirim surat
            </span>
          ) : undefined
        }
      />

      {!mailAktif && (
        <p className="mt-2 text-meta text-tinta-redup">
          <strong>Pengaturan mailbox belum diisi</strong>, jadi email lamaran belum bisa ditarik.
        </p>
      )}

      {!kirim.smtpSiap && (
        <div className="mt-3.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900">
          <p className="font-medium">Pengiriman email belum diatur</p>
          <p className="mt-1">
            Email tidak akan terkirim, tapi link tes tetap bisa disalin lewat Salin link di menu ⋯.
            Minta pengembang mengisi pengaturan SMTP (<code>SMTP_HOST</code>,{' '}
            <code>SMTP_USER</code>, <code>SMTP_PASSWORD</code>, <code>SMTP_FROM_EMAIL</code>).
          </p>
        </div>
      )}

      {state?.lastError && (
        <p className="mt-3.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-800">
          Penarikan terakhir gagal: {state.lastError}
        </p>
      )}

      <div className="mt-3.5">
        <LamaranList
          items={items}
          adminSaya={pengguna.role === 'ADMIN'}
          sekarangMs={sekarang.getTime()}
          // Hanya lowongan yang masih dibuka yang diusulkan. Yang sudah ditutup
          // tetap ada di database untuk laporan lama, tapi mengusulkannya di
          // sini justru mengundang lamaran baru masuk ke lowongan yang sudah
          // tidak dicari lagi.
          posisiTersedia={posisi.filter((p) => p.isActive).map((p) => p.name)}
          lowongan={lowongan}
          penolakanMenyala={kirim.penolakanMenyala}
          totalLamaran={totalLamaran}
          /**
           * Angka tiap tab & berapa yang menunggu HRD — dua-duanya dari server.
           *
           * Layar tidak lagi menghitung apa pun sendiri: sejak barisnya diambil
           * per halaman, yang ada di browser cuma satu halaman satu tab, dan
           * menghitung dari situ berarti seluruh angka berhenti di 20.
           */
          jumlahTab={jumlahTab}
          perluTinjauTab={perluTinjauTab}
          /**
           * Tab yang sedang dibuka, dari alamat — bukan lagi state browser.
           *
           * Inilah yang membuat server bisa memotong halamannya: sebelum ini ia
           * tidak punya cara tahu tab mana yang sedang dilihat.
           */
          tab={tab}
          ukuranHalaman={ukuranHalaman}
          halaman={halaman}
          urutKotak={urutKotak === 'asc' ? 'lama' : 'baru'}
          // Saringan posisi yang BERLAKU — sudah diperiksa server; id yang
          // tidak dikenal sampai di sini sebagai null.
          posisiDipilih={saringPosisi}
          cariDipilih={kataCari?.teks ?? null}
          berjalanDitutup={berjalanDitutup}
          sesiTanpaLamaran={sesiTanpaLamaran}
          gandaCocok={gandaCocok}
          dibukaTerakhir={dibukaTerakhir}
          urutDibuka={urutDibuka}
          perKeadaan={tab === 'INTERVIEW' || ((TAB_BERCHIP as readonly string[]).includes(tab) && tab !== 'PSIKOTES') ? ringkas.perKeadaan[tab] : null}
          keadaanDipilih={keadaanDipilih}
          perLencana={tab === 'PSIKOTES' ? ringkas.perLencana : null}
          lencanaDipilih={lencanaDipilih}
          perAlasan={perAlasan}
          alasanDipilih={alasanDipilih}
          sorot={searchParams?.sorot ?? null}
          perluDicekJumlah={idPerluDicek ? idPerluDicek.length : null}
          dicekDipilih={dicekDipilih}
          bukaSorot={searchParams?.buka === 'hasil' ? 'hasil' : null}
          dariTab={dariTab}
        />
      </div>

      <p className="mt-6 text-meta text-tinta-redup">
        Lampiran tidak disimpan di aplikasi. CV dibuka langsung dari mailbox, jadi{' '}
        <strong>jangan hapus email lamaran di webmail</strong>.
      </p>
    </div>
  );
}
