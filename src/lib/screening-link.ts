import { nikDariJawaban } from './daftar-hitam';
import {
  HasilTinjauanScreening,
  JenisTautan,
  Prisma,
  SessionStatus,
  StatusScreening,
  type BentukJawaban as BentukJawabanDb,
} from '@prisma/client';
import { prisma } from './prisma';
import { BAWAAN } from './pengaturan-aturan';
import { ScreeningError } from './screening-store';
import { bukaRiwayat, denganRiwayat } from './riwayat-tahap';
import { jalurLolosTes } from './tidak-lolos';
import { TRANSAKSI_RIWAYAT } from './riwayat-aturan';
import { sesiSelesai } from './alur-gabung';
import { paketScreening, pisahPaket } from './screening-paket';
import { KUERI_LOWONGAN_DIBUKA } from './lowongan-pilihan';
import { bersihkanTersembunyi, syaratPerId } from './syarat-tampil';
import { sidikJawaban } from './sidik-jawaban';
import type { TabLamaran } from './tahap';
import { bacaTata } from './tata-isian';
import {
  buildScreeningLink,
  issueScreeningToken,
  rebuildScreeningLink,
  parseScreeningToken,
  sidikNaskah,
  verifyScreeningHash,
  verifyScreeningSignature,
} from './screening-token';
import {
  BATAS_ALASAN_TOLAK,
  periksaIsianKandidat,
  rapikanIsianKandidat,
  type IsianKandidat,
  type MasalahIsian,
  type PilihanLowongan,
} from './screening';

/**
 * Tautan screening: menerbitkan, membuka, dan menerima jawabannya.
 *
 * Terpisah dari `screening-store.ts` karena yang di sana mengurus NASKAH (siapa
 * menyusun, versi mana yang terbit) sementara yang di sini mengurus ORANG
 * (kepada siapa dikirim, siapa sudah menjawab). Keduanya berubah karena sebab
 * yang berbeda: naskah berubah kalau kebijakan berubah, tautan terbit tiap kali
 * ada pelamar lolos CV.
 *
 * Dua hal yang dijaga sepanjang berkas ini:
 *
 *  - **Membuka tautan tidak mengubah apa pun.** Hanya menekan tombol yang
 *    mengubah. Pemindai antivirus dan penyaring spam membuka setiap tautan di
 *    dalam pesan sebelum orangnya sempat membaca; kalau membuka saja sudah
 *    berakibat, satu klik mesin bisa mematikan lamaran orang tanpa ada yang tahu.
 *  - **Sekali dijawab, tidak bisa diubah.** Yang kedua ditolak, bukan ditimpa.
 */

const HARI = 24 * 60 * 60 * 1000;

/**
 * Bawaan masa berlaku tautan kalau pemanggil tidak menyebutnya. Route membaca angka
 * Pengaturan → Batas waktu (`linkAplikasi`) lebih dulu; ini cadangan saja (tidak
 * membaca database di sini — pemanggil bisa berada di dalam transaksi).
 */
export const MASA_BERLAKU_BAWAAN = BAWAAN.BATAS_WAKTU.linkAplikasi;

/**
 * Tautan prescreening/ujian yang baru diterbitkan kurang dari sekian detik
 * lalu tidak diterbitkan ulang (BUG-011): itu klik ganda atau dua HRD
 * bersamaan, bukan "kirim ulang" yang disengaja.
 */
export const JEDA_KIRIM_ULANG_DETIK = 60;

export type AlasanTolakTautan =
  | 'TOKEN_TIDAK_SAH'
  | 'TIDAK_DITEMUKAN'
  | 'KEDALUWARSA'
  | 'SUDAH_DIJAWAB'
  | 'FORM_TIDAK_LENGKAP';

/**
 * Bentuk yang dibaca dari satu baris tautan.
 *
 * `satisfies` BUKAN hiasan. Objek select yang berdiri sendiri seperti ini TIDAK
 * diperiksa TypeScript saat diserahkan ke Prisma — pemeriksaan kolom berlebih
 * hanya berlaku untuk objek yang ditulis langsung di tempatnya. Akibatnya kolom
 * yang sudah dihapus dari skema tetap lolos `npm run typecheck` dan baru gagal
 * saat halamannya dibuka KANDIDAT, sebagai layar putih tanpa keterangan. Itu
 * benar-benar terjadi pada kolom `jenis` (27 Agustus 2026).
 */
const isiTautan = {
  // Server saja (riwayat tes teknis alur gabung) — tidak ikut ke props halaman.
  applicationId: true,
  id: true,
  // Jenis tautan (M1b): formulir data diri berlangkah, ber-WhatsApp, dan boleh
  // disimpan sementara — dibedakan dari sini, bukan dari peran form-nya.
  jenis: true,
  status: true,
  expiresAt: true,
  namaTujuan: true,
  emailTujuan: true,
  teleponTujuan: true,
  namaDiisi: true,
  emailDiisi: true,
  jabatanDiisi: true,
  posisiDiisi: true,
  teleponDiisi: true,
  jawaban: true,
  // Isian sementara milik kandidat yang memegang tautan ini sendiri (K-I).
  isianSementara: true,
  langkahTerakhir: true,
  agreedAt: true,
  declinedAt: true,
  alasanTolak: true,
  tokenHash: true,
  createdAt: true,
  position: { select: { id: true, name: true, jabatan: true, posisi: true } },
  agreement: {
    select: {
      id: true,
      version: true,
      judul: true,
      naskah: true,
      labelSetuju: true,
      labelTolak: true,
      pesanSelesai: true,
    },
  },
  forms: {
    orderBy: { sequence: 'asc' },
    select: {
      sequence: true,
      form: {
        select: {
          id: true,
          version: true,
          judul: true,
          // Ujian tulis ikut lewat tautan yang sama dan dibekukan dengan cara
          // yang sama; yang membedakannya cuma kolom ini, dan halaman kandidat
          // memakainya untuk menyebut bagiannya "Ujian tulis" alih-alih
          // membiarkannya tampak seperti pertanyaan screening berikutnya.
          // (Sejak 20 Oktober 2026 kolomnya `peran`, bukan boolean `ujian`.)
          peran: true,
          // Petunjuk pengerjaan tes teknis (M1) — tampil sebelum soal.
          petunjuk: true,
          // `jenis` TIDAK diminta di sini, dan itu bukan kelalaian: sejak jenis
          // form jadi tabel tersendiri (24 Agu 2026) kolomnya tidak ada lagi —
          // yang tersisa `jenisId` + relasi `jenisRef`. Halaman kandidat memang
          // tidak menampilkan jenisnya; yang dibacanya cuma judul dan
          // pertanyaannya.
          pertanyaan: {
            orderBy: { sequence: 'asc' },
            select: {
              id: true,
              sequence: true,
              label: true,
              bentuk: true,
              hint: true,
              pilihan: true,
              // `kunci` SENGAJA TIDAK DIMINTA (20 Oktober 2026). Select ini
              // yang dipakai halaman kandidat `/s/[token]`; kunci pilihan ganda
              // yang ikut termuat di sini akan terserialisasi ke browser —
              // tidak terlihat di layar, tapi terbaca oleh siapa pun yang
              // membuka sumber halamannya. Alasan yang sama dengan kunci CFIT.
              wajib: true,
              // Tautan bahan soal tes teknis (M1) — memang untuk kandidat.
              tautanBahan: true,
              berulang: true,
              maksBaris: true,
              // "Tampil hanya jika…", sub-bagian, tata tampilan (26 Nov 2026) — memang untuk kandidat.
              syarat: true,
              subBagian: true,
              tata: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ScreeningSubmissionSelect;

/**
 * Seluruh pertanyaan satu tautan, dari semua formnya, dalam satu urutan.
 *
 * Nomor urut yang dipakai memeriksa isian dihitung MENYELURUH, bukan per form.
 * Kalau per form, pesan "pertanyaan 2 belum dijawab" muncul untuk tiga
 * pertanyaan berbeda di satu halaman, dan yang membacanya tidak punya cara
 * mengetahui yang mana.
 */
export function pertanyaanTautan(tautan: {
  forms: {
    form: {
      pertanyaan: {
        id: string;
        label: string;
        bentuk: BentukJawabanDb;
        pilihan: string[];
        wajib: boolean;
        berulang?: boolean;
        maksBaris?: number | null;
        sequence?: number;
        syarat?: unknown;
        subBagian?: boolean;
        hint?: string | null;
        tata?: unknown;
      }[];
    };
  }[];
}) {
  return tautan.forms.flatMap((f) => {
    // Syarat menunjuk nomor urut DI FORM INI — diselesaikan jadi id per form.
    const syarat = syaratPerId(
      f.form.pertanyaan.map((p, i) => ({ id: p.id, sequence: p.sequence ?? i + 1, syarat: p.syarat })),
    );
    return f.form.pertanyaan.map((p) => ({
      id: p.id,
      label: p.label,
      bentuk: p.bentuk,
      pilihan: p.pilihan,
      wajib: p.wajib,
      berulang: p.berulang ?? false,
      maksBaris: p.maksBaris ?? null,
      syarat: syarat.get(p.id) ?? null,
      subBagian: p.subBagian ?? false,
      hint: p.hint ?? null,
      tata: bacaTata(p.tata),
    }));
  });
}

/** Formulir data diri (K-I, K-K): berlangkah, ber-WhatsApp, boleh disimpan sementara. */
export function tautanFormulirDataDiri(t: { jenis: JenisTautan }): boolean {
  return t.jenis === JenisTautan.FORM;
}

/**
 * Simpan sementara formulir data diri berlangkah (M1b, K-I).
 *
 * **Bukan menjawab.** Status, isian baku (`namaDiisi` = tanda "sudah dijawab"),
 * `jawaban`, dan riwayat `menjawab` TIDAK disentuh — yang berubah cuma
 * salinan sementara milik kandidat dan langkah terakhirnya, supaya membuka lagi
 * tautannya melanjutkan dari sana. Isinya tidak diperiksa `periksaIsianKandidat`
 * (setengah isian memang belum lengkap); batas ukurannya dijaga zod di route.
 * Hanya selama tautannya hidup dan belum dijawab — syaratnya di perintah tulis
 * yang sama, jadi kiriman sementara yang terlambat tidak menimpa apa pun.
 */
export async function simpanSementara(publicToken: string, isian: unknown, langkah: number) {
  const buka = await bukaTautan(publicToken);
  if (!buka.ok) throw new JawabanError(pesanTolak(buka.alasan));
  if (!tautanFormulirDataDiri(buka.tautan)) throw new JawabanError('Link ini tidak bisa disimpan sementara.');
  const hasil = await prisma.screeningSubmission.updateMany({
    where: { id: buka.tautan.id, status: StatusScreening.MENUNGGU, expiresAt: { gt: new Date() } },
    data: {
      isianSementara: isian as Prisma.InputJsonValue,
      langkahTerakhir: langkah,
      disimpanSementaraPada: new Date(),
    },
  });
  if (hasil.count === 0) throw new JawabanError(pesanTolak('SUDAH_DIJAWAB'));
}

export type TautanTerbuka = NonNullable<Awaited<ReturnType<typeof cariTautan>>>;

async function cariTautan(tokenId: string) {
  return prisma.screeningSubmission.findUnique({
    where: { tokenId },
    select: isiTautan,
  });
}

// ============================================================
// MENERBITKAN
// ============================================================

export type TerbitkanTautanInput = {
  applicationId?: string | null;
  positionId?: string | null;
  nama?: string | null;
  email?: string | null;
  telepon?: string | null;
  validForDays?: number;
  olehId?: string | null;
  /**
   * Tautan ini membawa apa (29 Agustus 2026).
   *
   * Bawaannya `FORM` supaya seluruh pemanggil lama tidak berubah perilakunya —
   * kecuali satu hal: tautan form sekarang TIDAK lagi membawa ujian tulis.
   * Ujiannya diterbitkan sendiri, di tahapnya sendiri.
   *
   * Sejak 20 Oktober 2026 tautan FORM juga tidak lagi membawa naskah — SoW
   * pindah ke tautan PRESCREENING.
   */
  jenis?: JenisTautan;
};

/**
 * Menerbitkan satu tautan screening.
 *
 * Naskah DAN daftar formnya DIBEKUKAN di sini — `agreementId` beserta baris
 * `screening_submission_forms` disimpan saat tautan dibuat, bukan dibaca ulang
 * dari paket lowongan saat kandidat membukanya. Kalau dibaca ulang, orang yang
 * menerima tautan hari ini bisa membaca naskah yang baru terbit besok, dan
 * menjawab pertanyaan yang baru ditambahkan sesudah tautannya dikirim.
 *
 * Tautannya HANYA dikembalikan sekali di sini. Yang tersimpan cuma sidiknya,
 * jadi tautan tidak bisa "ditampilkan ulang" — hanya bisa diterbitkan ulang.
 */
export async function terbitkanTautan(input: TerbitkanTautanInput) {
  // Naskah DAN daftar form dibaca dari lowongannya, lalu dibekukan di barisnya
  // sendiri. Sejak 22 Agustus 2026 tidak ada lagi "form yang aktif" menyeluruh:
  // tiap lowongan punya naskah dan paketnya sendiri, dan yang menentukan isi
  // tautan ini adalah lowongan yang dilamar orangnya.
  const paket = await paketScreening(input.positionId ?? null);
  // Naskah TIDAK lagi diperiksa di sini (28 Agustus 2026). Lowongan yang memang
  // tidak memakai naskah ketentuan tetap boleh mengirim formnya; yang menahan
  // hanya `halangan`, dan sekarang tidak ada satu pun yang mengisinya.
  if (paket.halangan.length > 0) {
    throw new ScreeningError(paket.halangan.join(' '));
  }

  const hari = input.validForDays ?? MASA_BERLAKU_BAWAAN;
  if (!Number.isInteger(hari) || hari < 1 || hari > 90) {
    throw new ScreeningError('Masa berlaku link harus 1–90 hari.');
  }

  /**
   * Isi tautan ditentukan JENISNYA (29 Agustus 2026).
   *
   * Sebelum ini satu tautan membawa naskah, formulir, dan ujian sekaligus.
   * Sejak alurnya dipecah, keduanya berangkat di waktu yang berbeda:
   *
   *   UJIAN -> ujian tulis saja, tanpa naskah. Dikirim setelah lolos psikotes.
   *   FORM  -> naskah + formulir. Dikirim bersama undangan interview.
   *
   * Naskah sengaja TIDAK ikut di tautan ujian. Tautan ujian datang di tengah
   * seleksi, sedangkan naskah ketentuan adalah perjanjian awal kerja — menaruh
   * persetujuan kerja di lembar ujian membuat orang menyetujuinya sambil
   * mengira itu bagian dari soal.
   */
  //
  // **20 Oktober 2026 — tiga jenis, dan naskah pindah.** Keputusan HRD
  // (`docs/keputusan-alur-ui-2026-10.md` bagian 4):
  //
  //   PRESCREENING -> SoW + form prescreening. Dikirim di tahap Lolos CV.
  //   UJIAN        -> ujian tulis saja. Dikirim setelah lolos psikotes.
  //   FORM         -> form data diri saja, TANPA naskah. Ikut undangan interview.
  //
  // Lowongan yang punya SoW tanpa prescreening tetap menerbitkan tautan
  // PRESCREENING — isinya SoW saja. Tautan FORM yang terbit sebelum tanggal itu
  // tetap memegang naskahnya yang dibekukan; yang berubah cuma tautan baru.
  // Diperlebar lagi sesudah penolakan UJIAN di bawah: cabang UJIAN yang tersisa di
  // fungsi ini tinggal untuk dibaca, bukan dijalankan.
  const jenis = input.jenis ?? JenisTautan.FORM;
  // Alur gabung (9i Tahap 6): tes teknis ikut link psikotes, tanpa token sendiri.
  // Tautan tes teknis bertoken (`/s/`) tidak diterbitkan lagi.
  if (jenis === JenisTautan.UJIAN) {
    throw new ScreeningError('Tes teknis sekarang ikut link psikotes kandidat, tidak dikirim terpisah lagi.');
  }
  const naskah = jenis === JenisTautan.PRESCREENING ? paket.naskah : null;
  const bagian = pisahPaket(paket.forms);
  const isiKiriman =
    jenis === JenisTautan.PRESCREENING ? bagian.prescreening : bagian.form;

  const token = issueScreeningToken();
  const expiresAt = new Date(Date.now() + hari * HARI);

  const dibuat = await prisma.$transaction(async (tx) => {
    // Riwayat tahap (M2a): satu transaksi dengan penerbitannya.
    const riwayat = input.applicationId ? await bukaRiwayat(tx, { lamaranId: input.applicationId }) : null;
    // G3 & G4 (24 Oktober 2026): tautan yang MEMINDAHKAN tab hanya untuk
    // kandidat yang memang sedang di tab penerbitnya — dibaca dari tab SEBELUM
    // aksi, di transaksi yang sama, jadi dua HRD bersamaan pun tidak lolos.
    // Dulu pemeriksanya STATUS lamaran: kandidat Psikotes di lowongan tanpa
    // prescreening bisa ditarik kembali ke Lolos CV, dan tautan ujian bisa
    // memindahkan orang dari Interview atau Lolos CV ke Tes teknis.
    const tabWajib = jenis === JenisTautan.PRESCREENING ? 'LOLOS_CV' : null;
    // Formulir data diri (26 Nov 2026): diisi kandidat di TAHAP INTERVIEW — ikut
    // undangan interview (`siapkanFormulir()`); jadwal ulang juga di tab Interview.
    // Dulu jenis FORM tidak dijaga tab sama sekali, sehingga
    // panggilan langsung ke route tautan bisa menerbitkannya untuk kandidat
    // Lolos CV (ditemukan di Preview, 26 Nov 2026).
    if (jenis === JenisTautan.FORM && input.applicationId) {
      const asal = riwayat?.sebelum.get(input.applicationId);
      // Dan SESI interviewnya harus sudah ada: kandidat lowongan tanpa
      // prescreening/psikotes terbaca di tab Interview sejak Lolos CV, tapi
      // tautan FORM yang terbit tanpa sesi dibaca aturan corong lama sebagai
      // "form kandidat sesudah lolos CV" dan MENARIK orangnya kembali ke Lolos CV
      // (temuan uji 26 Nov 2026). `siapkanFormulir()` selalu dipanggil sesudah
      // jadwal interview tersimpan, jadi sesinya selalu ada di jalur resmi.
      const sesi = await tx.application.findUnique({ where: { id: input.applicationId }, select: { testSessionId: true } });
      if (!asal || !TAB_FORMULIR_DATA_DIRI.includes(asal.tab) || !sesi?.testSessionId) {
        throw new ScreeningError('Formulir data diri hanya dikirim bersama undangan interview — atur jadwal interview kandidat ini dulu.');
      }
    }
    if (tabWajib) {
      const asal = input.applicationId ? riwayat?.sebelum.get(input.applicationId) : undefined;
      if (!asal || asal.tab !== tabWajib) {
        throw new ScreeningError('Prescreening hanya dikirim ke kandidat di tab Lolos CV.');
      }
    }
    // BUG-011 (audit 28 Oktober 2026): dua "Kirim prescreening" serentak —
    // klik ganda, atau dua HRD — sama-sama lolos pemeriksaan tab di atas
    // (sesudah yang pertama, tabnya masih Lolos CV). Yang kedua lalu mematikan
    // tautan yang barusan diterbitkan yang pertama dan mengirim surat kedua:
    // kandidat memegang dua surat, satu di antaranya berisi tautan mati.
    // Baris lamaran sudah terkunci di sini, jadi yang kedua MELIHAT tautan
    // yang pertama. "Kirim ulang" yang disengaja tetap bisa sesudah jedanya.
    if (input.applicationId && tabWajib) {
      const baruSaja = await tx.screeningSubmission.findFirst({
        where: {
          applicationId: input.applicationId,
          jenis,
          status: StatusScreening.MENUNGGU,
          expiresAt: { gt: new Date() },
          createdAt: { gt: new Date(Date.now() - JEDA_KIRIM_ULANG_DETIK * 1000) },
        },
        select: { id: true },
      });
      if (baruSaja) {
        throw new ScreeningError(
          `Link ini baru saja dikirim ke kandidat yang sama (kurang dari ${JEDA_KIRIM_ULANG_DETIK} detik lalu). ` +
            'Muat ulang halaman. Kalau ingin mengirim ulang, tunggu sebentar.',
        );
      }
    }

    // Tautan lama yang belum dijawab dimatikan dengan memajukan masa
    // berlakunya, bukan dihapus: dua tautan hidup untuk satu orang berarti dua
    // jawaban yang sama-sama sah, dan tidak ada layar yang bisa memberi tahu
    // mana yang dimaksud. Barisnya tetap tinggal sebagai jejak bahwa pernah ada
    // tautan yang diterbitkan dan tidak terjawab.
    if (input.applicationId) {
      await tx.screeningSubmission.updateMany({
        where: {
          applicationId: input.applicationId,
          // HANYA tautan sejenis yang dimatikan (29 Agustus 2026). Tanpa syarat
          // ini, menerbitkan form kandidat menjelang interview akan mematikan
          // tautan ujian yang mungkin masih terbuka — dan yang menemukannya
          // kandidat yang tautannya tiba-tiba kedaluwarsa di tengah pengerjaan.
          jenis,
          status: StatusScreening.MENUNGGU,
          expiresAt: { gt: new Date() },
        },
        data: { expiresAt: new Date() },
      });
    }

    const baru = await tx.screeningSubmission.create({
      data: {
        jenis,
        agreementId: naskah?.id ?? null,
        // Nomor urut dihitung ulang dari 1 untuk tautan ini sendiri. Kalau
        // meneruskan deret paket lowongan, ujian yang di sana bernomor 4 akan
        // tampil sebagai "bagian 4" di tautan yang isinya cuma ujian.
        forms: {
          create: isiKiriman.map((f, i) => ({ formId: f.id, sequence: i + 1 })),
        },
        tokenId: token.tokenId,
        tokenHash: token.tokenHash,
        tokenVersion: token.tokenVersion,
        applicationId: input.applicationId ?? null,
        positionId: input.positionId ?? null,
        namaTujuan: input.nama?.trim() || null,
        emailTujuan: input.email?.trim().toLowerCase() || null,
        teleponTujuan: input.telepon?.trim() || null,
        expiresAt,
        issuedById: input.olehId ?? null,
      },
      select: { id: true, expiresAt: true },
    });
    // Form data diri ikut undangan interview dan tidak memindahkan siapa pun —
    // hanya dicatat kalau memang mengubah tab atau keadaan baris.
    await riwayat?.catat({
      keadaan: 'link_terbit',
      olehId: input.olehId ?? null,
      hanyaJikaBerubah: jenis === JenisTautan.FORM,
    });
    return baru;
  }, TRANSAKSI_RIWAYAT);

  return {
    id: dibuat.id,
    jenis,
    link: buildScreeningLink(token.publicToken),
    expiresAt: dibuat.expiresAt,
    /** Judul naskah yang ikut terkirim; null berarti tautannya tanpa naskah. */
    naskahJudul: naskah?.judul ?? null,
    naskahVersi: naskah?.version ?? null,
    /** Judul form yang ikut terkirim. Dipakai layar HRD menuliskan apa yang
     *  benar-benar diterima orangnya — "tautan terkirim" tanpa keterangan isinya
     *  tidak bisa diperiksa siapa pun. */
    formJudul: isiKiriman.map((f) => f.judul),
    /** Judul ujian tulis yang ikut terkirim. Disebut terpisah dari form karena
     *  itulah yang ditanyakan HRD sesudahnya: "orang ini dapat ujian atau
     *  tidak". Kosong berarti lowongannya memang tidak memakai ujian. */
    ujianJudul: [] as string[],
    /** Form yang ada di paket tapi belum punya versi terbit, jadi DILEWATI. */
    formDilewati: paket.dilewati,
  };
}

/**
 * Tautan TES TEKNIS milik sesi gabung (9i Tahap 6, 31 Oktober 2026).
 *
 * Dibuat di transaksi PENERBITAN LINK psikotes (`tx` milik pemanggil), dan
 * berbeda dari `terbitkanTautan()` dalam tiga hal yang disengaja:
 *  - **tanpa token** — dibuka lewat link `/t/` sesinya, tidak pernah lewat `/s/`;
 *  - **masa berlakunya disalin dari sesi** dan ikut dimajukan setiap kali masa
 *    berlaku sesi berubah (satu masa berlaku, 9i butir 3);
 *  - tidak mencatat riwayat sendiri — `link_terbit` sesinya sudah mewakili.
 *
 * Isinya DIBEKUKAN dari paket lowongan saat ini, sama seperti tautan biasa.
 * Lowongan tanpa form tes teknis yang terbit = `null` (tidak ada yang dibuat).
 */
export async function buatTesTeknisSesi(
  tx: Prisma.TransactionClient,
  d: {
    testSessionId: string;
    applicationId: string | null;
    positionId: string | null;
    expiresAt: Date;
    nama: string | null;
    email: string | null;
    telepon?: string | null;
    olehId: string | null;
  },
): Promise<{ id: string; judul: string[] } | null> {
  const ujian = pisahPaket((await paketScreening(d.positionId, tx)).forms).ujian;
  if (ujian.length === 0) return null;
  const baru = await tx.screeningSubmission.create({
    data: {
      jenis: JenisTautan.UJIAN,
      forms: { create: ujian.map((f, i) => ({ formId: f.id, sequence: i + 1 })) },
      testSessionId: d.testSessionId,
      applicationId: d.applicationId,
      positionId: d.positionId,
      namaTujuan: d.nama?.trim() || null,
      emailTujuan: d.email?.trim().toLowerCase() || null,
      teleponTujuan: d.telepon?.trim() || null,
      expiresAt: d.expiresAt,
      issuedById: d.olehId,
    },
    select: { id: true },
  });
  return { id: baru.id, judul: ujian.map((f) => f.judul) };
}

/**
 * CADANGAN DARI TAHAP TES DITARIK KEMBALI (9i butir 6, pilihan a) — sesi LAMA
 * dilanjutkan dengan alur gabung. Psikotes TIDAK diulang. Dipanggil di transaksi
 * "Batalkan cadangan" (`tx` milik pemanggil).
 *
 *  - Sesi ditandai GABUNG; keputusan sesi lama (lanjut interview / cadangan) DIKOSONGKAN
 *    — keduanya diputuskan bersama sekarang, lalu dicatat di `review_logs`.
 *  - Tes teknis lama yang sudah DIJAWAB dikaitkan ke sesi. Yang BELUM dijawab
 *    (bertoken `/s/`) dimatikan, lalu tes teknis tanpa token dibuat di link lama
 *    (masa berlaku = sesi; kedaluwarsa → HRD memakai Perpanjang link).
 *  - Status sesi dihitung ulang dengan `sesiSelesai()`: psikotes & tes teknis
 *    selesai → siap diputuskan; tes teknis belum → sesi terbuka lagi.
 *
 * Sesi yang sudah GABUNG, atau tanpa sesi sama sekali, tidak disentuh.
 *
 * Dipakai juga tombol "Tambahkan tes teknis ke link" (kandidat alur lama di tab
 * Tes teknis, keputusan pemilik 24 November 2026) — `pembuka` mengganti awal
 * catatan review log, karena di sana tidak ada cadangan yang dibatalkan.
 *
 * Masa berlaku (keputusan pemilik 24 November 2026): kalau tes teknis BARU
 * ditambahkan dan sisa masa berlaku sesi kurang dari `MASA_TES_TEKNIS_LAMA_HARI`
 * (atau sudah lewat), sesinya diperpanjang sampai sekian hari dari sekarang.
 * Attempt tidak disentuh: tes yang sudah selesai tetap tertutup.
 */
export const MASA_TES_TEKNIS_LAMA_HARI = 7;

export type HasilTarikGabung =
  | { ditarik: false }
  | {
      ditarik: true;
      sesiId: string;
      /** null = lowongannya tanpa form tes teknis yang terbit. */
      tesTeknis: { dijawab: boolean } | null;
      expiresAt: Date;
      diperpanjang: boolean;
    };

export async function tarikKeAlurGabung(
  tx: Prisma.TransactionClient,
  d: { lamaranId: string; olehId: string; pembuka?: string },
): Promise<HasilTarikGabung> {
  const lamaran = await tx.application.findUnique({
    where: { id: d.lamaranId },
    select: { id: true, applicantName: true, applicantEmail: true, phone: true, positionId: true, testSessionId: true },
  });
  if (!lamaran?.testSessionId) return { ditarik: false };
  const sesi = await tx.testSession.findUnique({
    where: { id: lamaran.testSessionId },
    select: {
      id: true, alur: true, status: true, candidateId: true, expiresAt: true, positionId: true,
      hiringDecision: true, attempts: { select: { status: true } },
    },
  });
  if (!sesi || sesi.alur === 'GABUNG') return { ditarik: false };

  const lama = await tx.screeningSubmission.findFirst({
    where: { applicationId: lamaran.id, jenis: JenisTautan.UJIAN },
    orderBy: { createdAt: 'desc' },
    select: { id: true, status: true, expiresAt: true },
  });
  let tesTeknis: { dijawab: boolean } | null = null;
  let expiresAt = sesi.expiresAt;
  let diperpanjang = false;
  if (lama && lama.status !== StatusScreening.MENUNGGU) {
    await tx.screeningSubmission.update({ where: { id: lama.id }, data: { testSessionId: sesi.id } });
    tesTeknis = { dijawab: true };
  } else {
    if (lama && lama.expiresAt.getTime() > Date.now()) {
      await tx.screeningSubmission.update({ where: { id: lama.id }, data: { expiresAt: new Date() } });
    }
    // Perpanjang dulu (kalau perlu), supaya tes teknis yang dibuat langsung
    // memakai masa berlaku barunya. Hanya kalau lowongannya memang punya tes teknis.
    const adaUjian = pisahPaket((await paketScreening(sesi.positionId ?? lamaran.positionId, tx)).forms).ujian.length > 0;
    const minimal = Date.now() + MASA_TES_TEKNIS_LAMA_HARI * HARI;
    if (adaUjian && sesi.status !== SessionStatus.CANCELLED && sesi.expiresAt.getTime() < minimal) {
      expiresAt = new Date(minimal);
      diperpanjang = true;
    }
    const baru = await buatTesTeknisSesi(tx, {
      testSessionId: sesi.id,
      applicationId: lamaran.id,
      positionId: sesi.positionId ?? lamaran.positionId,
      expiresAt,
      nama: lamaran.applicantName,
      email: lamaran.applicantEmail,
      telepon: lamaran.phone,
      olehId: d.olehId,
    });
    if (baru) tesTeknis = { dijawab: false };
    else {
      expiresAt = sesi.expiresAt;
      diperpanjang = false;
    }
  }

  const selesai = sesiSelesai({ gabung: true, attempts: sesi.attempts, tesTeknis });
  const lewat = expiresAt.getTime() <= Date.now() || (sesi.status === SessionStatus.EXPIRED && !diperpanjang);
  const status =
    sesi.status === SessionStatus.CANCELLED
      ? SessionStatus.CANCELLED
      : selesai
        ? SessionStatus.COMPLETED
        : lewat
          ? SessionStatus.EXPIRED
          : sesi.attempts.some((a) => a.status !== 'NOT_STARTED')
            ? SessionStatus.IN_PROGRESS
            : sesi.candidateId
              ? SessionStatus.PROFILE_COMPLETED
              : SessionStatus.PENDING;
  await tx.testSession.update({
    where: { id: sesi.id },
    data: {
      alur: 'GABUNG',
      status,
      ...(selesai ? {} : { completedAt: null }),
      hiringDecision: null,
      decisionNote: null,
      decidedById: null,
      decidedAt: null,
      ujianSaatLolos: null,
      ...(diperpanjang ? { expiresAt } : {}),
    },
  });
  const fmtBatas = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' });
  await tx.reviewLog.create({
    data: {
      testSessionId: sesi.id,
      reviewerId: d.olehId,
      action: 'COMMENT',
      note:
        (d.pembuka ?? 'Cadangan dibatalkan, dilanjutkan dengan psikotes + tes teknis dalam satu link. ') +
        (sesi.hiringDecision ? `Keputusan lama "${sesi.hiringDecision}" dikosongkan, diputuskan bersama tes teknis. ` : '') +
        (tesTeknis === null ? 'Lowongannya tanpa tes teknis.' : tesTeknis.dijawab ? 'Tes teknis lama yang sudah dijawab dikaitkan.' : 'Tes teknis ditambahkan ke link yang sama.') +
        (diperpanjang ? ` Masa berlaku link diperpanjang sampai ${fmtBatas.format(expiresAt)} WIB.` : ''),
    },
  });
  return { ditarik: true, sesiId: sesi.id, tesTeknis, expiresAt, diperpanjang };
}

// ============================================================
// MEMBUKA
// ============================================================

export type HasilBuka =
  | { ok: true; tautan: TautanTerbuka }
  /** Tautan yang sudah dijawab tetap dikembalikan: halamannya perlu menuliskan
   *  kapan dijawabnya, bukan sekadar menolak. Orang yang membuka ulang tautannya
   *  sendiri berhak tahu bahwa jawabannya memang sudah masuk. */
  | { ok: false; alasan: AlasanTolakTautan; tautan?: TautanTerbuka };

/**
 * Membuka tautan. TIDAK mengubah apa pun kecuali catatan akses.
 *
 * Dua hal harus lolos: tanda tangannya sah (tautan tidak dikarang) DAN barisnya
 * ada serta masih hidup. Yang pertama diperiksa lebih dulu supaya tautan
 * karangan tidak sampai menyentuh database.
 */
export async function bukaTautan(publicToken: string): Promise<HasilBuka> {
  const parsed = parseScreeningToken(publicToken);
  if (!parsed) return { ok: false, alasan: 'TOKEN_TIDAK_SAH' };
  if (!verifyScreeningSignature(parsed.tokenId, parsed.signature)) {
    return { ok: false, alasan: 'TOKEN_TIDAK_SAH' };
  }

  const tautan = await cariTautan(parsed.tokenId);
  if (!tautan) return { ok: false, alasan: 'TIDAK_DITEMUKAN' };
  // Baris PRESCREENING_WA tidak punya token, jadi pencarian lewat tokenId
  // memang tidak akan menemukannya. Ini lapis kedua: tanpa sidik yang
  // tersimpan, tidak ada tanda tangan yang dianggap sah.
  if (!tautan.tokenHash || !verifyScreeningHash(parsed.signature, tautan.tokenHash)) {
    return { ok: false, alasan: 'TOKEN_TIDAK_SAH' };
  }

  if (tautan.status !== StatusScreening.MENUNGGU) {
    return { ok: false, alasan: 'SUDAH_DIJAWAB', tautan };
  }
  if (tautan.expiresAt.getTime() <= Date.now()) {
    return { ok: false, alasan: 'KEDALUWARSA', tautan };
  }

  return { ok: true, tautan };
}

/**
 * Mencatat bahwa tautannya dibuka. Sengaja tidak menyentuh status.
 *
 * "Belum pernah dibuka" adalah satu-satunya pertanda awal bahwa tautannya tidak
 * sampai — nomornya salah, atau pesannya tidak pernah dibaca. Tanpa catatan ini
 * HRD hanya melihat "belum menjawab", yang mencampur orang yang ragu dengan
 * orang yang tidak pernah menerima apa pun.
 */
export async function catatAkses(id: string) {
  const now = new Date();

  // Dua perintah, karena firstAccessAt hanya boleh ditulis kalau masih kosong
  // dan Prisma tidak punya "isi kalau null" dalam satu perintah. Yang pertama
  // dijalankan lebih dulu supaya kunjungan pertama tidak kehilangan firstAccessAt
  // kalau yang kedua gagal.
  await prisma.screeningSubmission.updateMany({
    where: { id, firstAccessAt: null },
    data: { firstAccessAt: now },
  });
  await prisma.screeningSubmission.updateMany({
    where: { id },
    data: { lastAccessAt: now },
  });
}

// ============================================================
// PILIHAN JENJANG & POSISI
// ============================================================

/**
 * Daftar jenjang jabatan & posisi untuk kotak pilihan di halaman kandidat.
 *
 * Diambil dari lowongan yang AKTIF saja: kandidat memilih dari yang benar-benar
 * dibuka, bukan dari seluruh riwayat lowongan sejak aplikasi ini dipakai.
 *
 * Boleh kosong. Daftar lowongan yang ada sekarang terbentuk dari ketikan bebas
 * di subjek email, dan memecahnya jadi jenjang + posisi hanya bisa dilakukan
 * orang — jadi halaman kandidat harus tetap bisa dibuka sebelum itu selesai.
 */
export async function pilihanLowongan(): Promise<PilihanLowongan> {
  const baris = await prisma.position.findMany({
    // Penyaring bersama lowongan ditutup (M1) — `lowongan-pilihan.ts`.
    where: KUERI_LOWONGAN_DIBUKA,
    select: { jabatan: true, posisi: true },
  });

  const rapikan = (nilai: (string | null)[]) =>
    [...new Set(nilai.map((x) => x?.trim()).filter((x): x is string => Boolean(x)))].sort((a, b) =>
      a.localeCompare(b, 'id-ID'),
    );

  return {
    jabatan: rapikan(baris.map((b) => b.jabatan)),
    posisi: rapikan(baris.map((b) => b.posisi)),
  };
}

// ============================================================
// MENJAWAB
// ============================================================

/** Tab tempat formulir data diri boleh diterbitkan (ikut undangan interview; jadwal ulang & hasil interview juga di tab ini sejak 9j). */
export const TAB_FORMULIR_DATA_DIRI: readonly TabLamaran[] = ['INTERVIEW'];

export class JawabanError extends Error {
  constructor(
    message: string,
    readonly masalah: MasalahIsian[] = [],
  ) {
    super(message);
  }
}

export type JejakPenekan = { ip?: string | null; userAgent?: string | null };

/**
 * V2 (keputusan pemilik 20 November 2026): di formulir data diri LENGKAP,
 * jenjang & posisi DIKUNCI ke lowongan tautannya — sama seperti formulir
 * psikotes. Posisi adalah keputusan HRD; kandidat yang menggantinya sendiri
 * tercatat melamar lowongan lain tanpa ada layar yang bisa menerangkannya.
 * Kiriman kosong diisi dari lowongan; kiriman yang BERBEDA ditolak (panggilan
 * langsung ke API tidak melewati kotak yang terkunci di layar).
 */
export function kunciLowonganDataDiri<T extends { jabatan: string; posisi: string }>(
  lowongan: { jabatan: string | null; posisi: string | null } | null,
  isian: T,
  dataDiri: boolean,
): T {
  if (!dataDiri || !lowongan?.jabatan || !lowongan.posisi) return isian;
  const beda = (kirim: string, tetap: string) => kirim.trim() !== '' && kirim.trim() !== tetap;
  if (beda(isian.jabatan, lowongan.jabatan) || beda(isian.posisi, lowongan.posisi)) {
    throw new JawabanError(
      'Jenjang dan posisi tidak bisa diubah — keduanya diisi dari lamaran Anda. Kalau keliru, hubungi tim rekrutmen.',
    );
  }
  return { ...isian, jabatan: lowongan.jabatan, posisi: lowongan.posisi };
}

/**
 * Kandidat menyetujui naskah dan mengirim jawabannya.
 *
 * Pemeriksaannya dijalankan ulang di sini walau layar sudah memeriksanya.
 * Panggilan langsung ke API tidak melewati satu pun tombol, dan jawaban yang
 * bentuknya tidak dikenal tidak memunculkan error — ia hanya tampil sebagai
 * kotak kosong saat HRD membacanya berminggu-minggu kemudian.
 */
export async function simpanPersetujuan(
  publicToken: string,
  isian: IsianKandidat,
  jejak: JejakPenekan,
) {
  const buka = await bukaTautan(publicToken);
  if (!buka.ok) throw new JawabanError(pesanTolak(buka.alasan));

  const { tautan } = buka;
  const dataDiri = tautanFormulirDataDiri(tautan);
  const pertanyaan = pertanyaanTautan(tautan);
  const rapi = kunciLowonganDataDiri(tautan.position, rapikanIsianKandidat(isian), dataDiri);
  // Jawaban pertanyaan yang tersembunyi ("tampil hanya jika…") tidak disimpan.
  const bersih = { ...rapi, jawaban: bersihkanTersembunyi(pertanyaan, rapi.jawaban) };
  const pilihan = await pilihanLowongan();

  const masalah = periksaIsianKandidat(pertanyaan, bersih, pilihan, { telepon: dataDiri });

  if (masalah.length > 0) {
    throw new JawabanError('Ada isian yang belum benar.', masalah);
  }

  // Dijaga dengan syarat status di dalam perintahnya sendiri, bukan dengan
  // memeriksa lebih dulu lalu menulis. Dua kiriman yang datang hampir bersamaan
  // — tombol ditekan dua kali, atau halaman dibuka di dua tab — sama-sama lolos
  // pemeriksaan terpisah, dan yang kedua akan menimpa jawaban pertama tanpa
  // jejak.
  // `expiresAt` ikut di syarat yang sama (21 Oktober 2026): tautan yang mati di
  // antara pemeriksaan di atas dan baris ini tidak boleh masih menerima jawaban.
  // Satu titik waktu untuk agreedAt DAN sidiknya — sidik dihitung ulang dari baris tersimpan.
  const dikirimPada = new Date();
  const teleponDiisi = dataDiri ? (bersih.telepon ?? null) : null;
  const jawabanSidik = sidikJawaban({
    jawaban: bersih.jawaban,
    namaDiisi: bersih.nama,
    emailDiisi: bersih.email,
    jabatanDiisi: bersih.jabatan || null,
    posisiDiisi: bersih.posisi || null,
    teleponDiisi,
    dikirimPada,
  });
  const hasil = await tulisJawabanKandidat(tautan.id, (tx) =>
    tx.screeningSubmission.updateMany({
      where: { id: tautan.id, status: StatusScreening.MENUNGGU, expiresAt: { gt: new Date() } },
      data: {
        status: StatusScreening.SETUJU,
        jawabanSidik,
        namaDiisi: bersih.nama,
        emailDiisi: bersih.email,
        jabatanDiisi: bersih.jabatan || null,
        posisiDiisi: bersih.posisi || null,
        // K-K: nomor yang DIKONFIRMASI kandidat — data lamaran tidak berubah.
        teleponDiisi,
        jawaban: bersih.jawaban,
        // Salinan sementara tidak diperlukan lagi sesudah jawaban masuk.
        isianSementara: Prisma.DbNull,
        // Daftar hitam (putaran 4): NIK formulir data diri disalin untuk dicocokkan.
        ...(dataDiri ? { nik: nikDariJawaban(pertanyaan, bersih.jawaban) } : {}),
        agreedAt: dikirimPada,
        agreedIp: jejak.ip?.slice(0, 100) ?? null,
        agreedUserAgent: jejak.userAgent?.slice(0, 300) ?? null,
        // Null kalau tautannya tanpa naskah — tidak ada dokumen yang bisa disidik,
        // dan sidik atas teks kosong akan terbaca seolah ada naskahnya.
        naskahHash: tautan.agreement ? sidikNaskah(tautan.agreement.naskah) : null,
      },
    }),
  );

  if (hasil.count === 0) {
    throw new JawabanError(
      pesanTolak(tautan.expiresAt.getTime() <= Date.now() ? 'KEDALUWARSA' : 'SUDAH_DIJAWAB'),
    );
  }

  return { pesanSelesai: tautan.agreement?.pesanSelesai ?? null };
}

/**
 * Kandidat menyatakan tidak bersedia melanjutkan.
 *
 * Alasannya teks bebas dan boleh kosong. Daftar alasan baku untuk tahap ini
 * belum ditetapkan HRD, dan mengarang pilihannya berarti mengarang data
 * rekrutmen — angka "separuh menolak karena X" yang X-nya kita sendiri yang
 * menyusun tidak menjawab apa pun.
 *
 * **Tautan ber-SoW: jawabannya IKUT TERSIMPAN** (20 Oktober 2026, keputusan
 * HRD). Kandidat mengisi seluruh jawaban dulu, baru di akhir memilih setuju
 * atau tidak bersedia atas SoW — dan "tidak menyetujui SoW" cuma keterangan,
 * keputusannya tetap di HRD. Jawaban yang dibuang di sini tidak bisa diminta
 * ulang tanpa menerbitkan tautan baru, jadi isiannya diperiksa dengan
 * pemeriksa yang SAMA dengan persetujuan.
 *
 * Tautan TANPA SoW tidak berubah: tombol "tidak bersedia" di sana tetap berarti
 * berhenti, tanpa jawaban.
 */
export async function simpanPenolakan(
  publicToken: string,
  alasan: string | null,
  jejak: JejakPenekan,
  isian?: IsianKandidat | null,
) {
  const buka = await bukaTautan(publicToken);
  if (!buka.ok) throw new JawabanError(pesanTolak(buka.alasan));

  const { tautan } = buka;
  let jawab: Prisma.ScreeningSubmissionUpdateManyMutationInput = {};
  if (tautan.agreement) {
    if (!isian) throw new JawabanError('Isi seluruh jawaban lebih dulu, lalu pilih di bagian SoW.');
    const bersih = rapikanIsianKandidat(isian);
    const masalah = periksaIsianKandidat(pertanyaanTautan(tautan), bersih, await pilihanLowongan());
    if (masalah.length > 0) throw new JawabanError('Ada isian yang belum benar.', masalah);
    jawab = {
      namaDiisi: bersih.nama,
      emailDiisi: bersih.email,
      jabatanDiisi: bersih.jabatan || null,
      posisiDiisi: bersih.posisi || null,
      jawaban: bersih.jawaban,
      // Sidik naskah yang DITOLAK juga disimpan: pertanyaan "dia tidak
      // menyetujui versi yang mana" datang sama seringnya dengan yang setuju.
      naskahHash: sidikNaskah(tautan.agreement.naskah),
    };
  }

  const hasil = await tulisJawabanKandidat(tautan.id, (tx) =>
    tx.screeningSubmission.updateMany({
      where: { id: tautan.id, status: StatusScreening.MENUNGGU, expiresAt: { gt: new Date() } },
      data: {
        ...jawab,
        status: StatusScreening.TIDAK_BERSEDIA,
        declinedAt: new Date(),
        alasanTolak: alasan?.trim().slice(0, BATAS_ALASAN_TOLAK) || null,
        agreedIp: jejak.ip?.slice(0, 100) ?? null,
        agreedUserAgent: jejak.userAgent?.slice(0, 300) ?? null,
      },
    }),
  );

  if (hasil.count === 0) {
    throw new JawabanError(
      pesanTolak(tautan.expiresAt.getTime() <= Date.now() ? 'KEDALUWARSA' : 'SUDAH_DIJAWAB'),
    );
  }
}

/**
 * Penulisan jawaban kandidat + riwayat tahap `menjawab` (M2a), satu transaksi.
 *
 * Lamarannya dibaca di sini, bukan dari `isiTautan` — select itu sampai ke
 * halaman kandidat, dan id lamaran tidak ada urusannya di sana. Riwayat hanya
 * ditulis kalau jawabannya memang tersimpan (count 1); kiriman kedua yang
 * ditolak tidak meninggalkan jejak apa pun.
 */
async function tulisJawabanKandidat(
  id: string,
  tulis: (tx: Prisma.TransactionClient) => Promise<{ count: number }>,
): Promise<{ count: number }> {
  return prisma.$transaction(async (tx) => {
    const s = await tx.screeningSubmission.findUnique({ where: { id }, select: { applicationId: true } });
    const riwayat = s?.applicationId ? await bukaRiwayat(tx, { lamaranId: s.applicationId }) : null;
    const hasil = await tulis(tx);
    if (hasil.count === 1) await riwayat?.catat({ keadaan: 'menjawab', olehId: null });
    return hasil;
  }, TRANSAKSI_RIWAYAT);
}

// ============================================================
// TES TEKNIS ALUR GABUNG (9i Tahap 6) — lewat link `/t/` sesinya
// ============================================================

/**
 * Tautan tes teknis TERBARU milik sesi gabung, dengan isi yang sama dengan
 * halaman `/s/` (`isiTautan`). Null = sesinya tidak punya tes teknis.
 */
export async function cariTesTeknisSesi(testSessionId: string) {
  return prisma.screeningSubmission.findFirst({
    where: { testSessionId, jenis: JenisTautan.UJIAN },
    orderBy: { createdAt: 'desc' },
    select: isiTautan,
  });
}

/** Simpan sementara tes teknis (9i butir 18) — BUKAN mengirim; status tidak berubah. */
export async function simpanTesTeknisSementara(tautanId: string, isian: unknown) {
  const hasil = await prisma.screeningSubmission.updateMany({
    where: { id: tautanId, status: StatusScreening.MENUNGGU },
    data: { isianSementara: isian as Prisma.InputJsonValue, disimpanSementaraPada: new Date() },
  });
  if (hasil.count === 0) throw new JawabanError('Tes teknis sudah dikirim.');
}

/**
 * Mengirim tes teknis sesi gabung — SATU kali kirim. Isian baku datang dari data
 * diri (disusun route), diperiksa `periksaIsianKandidat()` yang sama dengan `/s/`.
 *
 * Satu transaksi: jawaban, lalu sesinya ditutup COMPLETED kalau psikotesnya sudah
 * selesai semua (`sesiSelesai()`). Riwayat tahap mencatat SATU kejadian: `selesai`
 * kalau sesinya selesai (alur gabung diukur sebagai satu tahap, 9i butir 11),
 * selain itu `menjawab`.
 */
export async function kirimTesTeknisSesi(d: {
  tautan: TautanTerbuka;
  testSessionId: string;
  isian: IsianKandidat;
  pilihan: PilihanLowongan;
  jejak: JejakPenekan;
}) {
  const bersih = rapikanIsianKandidat(d.isian);
  const masalah = periksaIsianKandidat(pertanyaanTautan(d.tautan), bersih, d.pilihan);
  if (masalah.length > 0) throw new JawabanError('Ada isian yang belum benar.', masalah);

  return prisma.$transaction(async (tx) => {
    const riwayat = d.tautan.applicationId ? await bukaRiwayat(tx, { lamaranId: d.tautan.applicationId }) : null;
    const sekarang = new Date();
    const tulis = await tx.screeningSubmission.updateMany({
      where: { id: d.tautan.id, testSessionId: d.testSessionId, status: StatusScreening.MENUNGGU },
      data: {
        status: StatusScreening.SETUJU,
        namaDiisi: bersih.nama,
        emailDiisi: bersih.email,
        jabatanDiisi: bersih.jabatan || null,
        posisiDiisi: bersih.posisi || null,
        jawaban: bersih.jawaban,
        isianSementara: Prisma.DbNull,
        agreedAt: sekarang,
        agreedIp: d.jejak.ip?.slice(0, 100) ?? null,
        agreedUserAgent: d.jejak.userAgent?.slice(0, 300) ?? null,
      },
    });
    if (tulis.count === 0) throw new JawabanError('Tes teknis sudah dikirim.');
    const sesi = await tx.testSession.findUniqueOrThrow({
      where: { id: d.testSessionId },
      select: { status: true, attempts: { select: { status: true } } },
    });
    const selesai =
      sesi.status !== SessionStatus.CANCELLED &&
      sesiSelesai({ gabung: true, attempts: sesi.attempts, tesTeknis: { dijawab: true } });
    if (selesai) {
      await tx.testSession.update({
        where: { id: d.testSessionId },
        data: { status: SessionStatus.COMPLETED, completedAt: sekarang },
      });
      await riwayat?.catat({ keadaan: 'selesai', olehId: null, terjadiPada: sekarang, testSessionId: d.testSessionId });
    } else {
      await riwayat?.catat({ keadaan: 'menjawab', olehId: null });
    }
    return { selesai };
  }, TRANSAKSI_RIWAYAT);
}
// ============================================================
// KALIMAT UNTUK LAYAR
// ============================================================

/**
 * Yang dibaca kandidat saat tautannya tidak bisa dipakai.
 *
 * Sengaja tidak menyebut sebabnya secara teknis: orang yang menerima tautan
 * tidak bisa berbuat apa pun dengan "tanda tangan tidak sah", dan yang dia
 * butuhkan cuma tahu harus menghubungi siapa.
 */
export function pesanTolak(alasan: AlasanTolakTautan): string {
  switch (alasan) {
    case 'TOKEN_TIDAK_SAH':
      return 'Link ini tidak bisa dibuka. Pastikan Anda membuka link lengkap dari pesan tim rekrutmen Infarm.';
    case 'TIDAK_DITEMUKAN':
      return 'Link ini tidak ditemukan. Hubungi tim rekrutmen Infarm.';
    case 'KEDALUWARSA':
      return 'Masa berlaku link ini sudah habis. Hubungi tim rekrutmen Infarm kalau Anda masih berminat.';
    case 'SUDAH_DIJAWAB':
      return 'Jawaban Anda sudah kami terima. Isian yang sudah dikirim tidak bisa diubah dari halaman ini.';
    case 'FORM_TIDAK_LENGKAP':
      return 'Formulir ini belum siap diisi. Hubungi tim rekrutmen Infarm.';
  }
}

// ============================================================
// MEMBACA JAWABAN & MENINJAUNYA
// ============================================================

/**
 * Tautan yang JAWABANNYA SUDAH MASUK (20 Oktober 2026).
 *
 * Dulu cukup `status = SETUJU`. Sejak kandidat yang tidak menyetujui SoW tetap
 * mengirim jawabannya, TIDAK_BERSEDIA bisa berjawaban juga — dan yang
 * menandainya `namaDiisi`: isian baku wajib diisi setiap jawaban yang masuk,
 * dan penolakan TANPA jawaban (tautan tanpa SoW, atau baris lama) tidak pernah
 * mengisinya. Satu syarat, dipakai di semua tempat yang bertanya "sudah
 * dijawab?", supaya tidak ada yang tertinggal membaca SETUJU saja.
 */
export const SUDAH_DIJAWAB = {
  OR: [
    { status: StatusScreening.SETUJU },
    { status: StatusScreening.TIDAK_BERSEDIA, namaDiisi: { not: null } },
  ],
} satisfies Prisma.ScreeningSubmissionWhereInput;

/** Versi murni `SUDAH_DIJAWAB` untuk baris yang sudah dimuat. */
export function sudahDijawab(b: { status: StatusScreening; namaDiisi: string | null }): boolean {
  return b.status === StatusScreening.SETUJU || (b.status === StatusScreening.TIDAK_BERSEDIA && b.namaDiisi !== null);
}

const isiJawaban = {
  id: true,
  jenis: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  firstAccessAt: true,
  lastAccessAt: true,
  agreedAt: true,
  declinedAt: true,
  alasanTolak: true,
  namaTujuan: true,
  emailTujuan: true,
  teleponTujuan: true,
  namaDiisi: true,
  emailDiisi: true,
  jabatanDiisi: true,
  posisiDiisi: true,
  // Nomor WhatsApp yang dikonfirmasi kandidat (K-K) — dibandingkan dengan
  // nomor lamaran & profil di layar tinjauan.
  teleponDiisi: true,
  jawaban: true,
  naskahHash: true,
  agreedIp: true,
  hasilTinjauan: true,
  catatanTinjauan: true,
  reviewedAt: true,
  reviewedBy: { select: { name: true } },
  issuedBy: { select: { name: true } },
  position: { select: { id: true, name: true, jabatan: true, posisi: true } },
  application: {
    select: {
      id: true,
      applicantName: true,
      applicantEmail: true,
      phone: true,
      positionApplied: true,
      status: true,
      testSessionId: true,
      testSession: { select: { candidate: { select: { phone: true } } } },
    },
  },
  // `naskah` dan `labelSetuju` ikut supaya jendela tinjauan bisa menampilkan
  // apa yang orang ini SEBENARNYA setujui, bukan cuma nomor versinya.
  // Pertanyaan "dia menyetujui apa" datang berbulan-bulan setelah versinya
  // diganti, dan baris inilah satu-satunya yang menyimpan jawabannya —
  // versi terbit dibekukan justru untuk itu.
  agreement: {
    // `labelTolak` (21 Oktober 2026): kandidat yang tidak menyetujui SoW
    // menekan tombol bertulisan itu — jendela tinjauan menyebutnya apa adanya.
    select: { id: true, version: true, judul: true, naskah: true, labelSetuju: true, labelTolak: true },
  },
  forms: {
    orderBy: { sequence: 'asc' },
    select: {
      sequence: true,
      form: {
        select: {
          id: true,
          version: true,
          judul: true,
          // Yang memisahkan jawaban ujian dari jawaban form di jendela tinjauan.
          peran: true,
          // Lihat catatan pada `isiTautan` — kolom `jenis` sudah tidak ada.
          pertanyaan: {
            orderBy: { sequence: 'asc' },
            // `kunci` boleh di sini: ini select sisi HRD (jendela tinjauan),
            // untuk "benar X dari Y". Halaman kandidat memakai `isiTautan`.
            select: {
              id: true,
              sequence: true,
              label: true,
              bentuk: true,
              wajib: true,
              kunci: true,
              // Tautan bahan tes teknis (M1) — HRD membaca soal beserta bahannya.
              tautanBahan: true,
              berulang: true,
              maksBaris: true,
              syarat: true,
              subBagian: true,
              hint: true,
              tata: true,
              // Daftar pilihan (21 Oktober 2026): jendela tinjauan menggambar
              // SEMUA opsi beserta jawaban kandidat dan kuncinya, bukan cuma
              // jawabannya — "salah" tanpa melihat pilihan lainnya tidak bisa
              // dibantah siapa pun.
              pilihan: true,
            },
          },
        },
      },
    },
  },
} satisfies Prisma.ScreeningSubmissionSelect;

export type JawabanScreening = Awaited<ReturnType<typeof daftarJawaban>>[number];

/**
 * Seluruh tautan yang sudah dijawab atau sedang menunggu, yang terbaru di atas.
 *
 * Yang MENUNGGU TINJAUAN dinaikkan ke atas, bukan diurutkan murni menurut
 * tanggal: baris yang menuntut tindakan tidak boleh tenggelam di antara baris
 * yang sudah selesai. Kandidat di tahap ini sudah menyetujui perjanjian dan
 * sedang menunggu kabar — keterlambatan di sini yang paling mahal.
 */
export async function daftarJawaban(batas = 200) {
  const baris = await prisma.screeningSubmission.findMany({
    orderBy: { createdAt: 'desc' },
    take: batas,
    select: isiJawaban,
  });

  const menunggu = (b: (typeof baris)[number]) =>
    sudahDijawab(b) && b.hasilTinjauan === null ? 0 : 1;

  return [...baris].sort((a, b) => menunggu(a) - menunggu(b));
}

/**
 * Tautan satu kiriman screening, disusun ulang untuk dikirim ULANG lewat email.
 *
 * Mengembalikan null kalau barisnya sudah tidak ada. Tautan yang masa
 * berlakunya sudah lewat TETAP dikembalikan: yang memutuskan boleh atau tidak
 * adalah pemanggilnya, dan halaman "Surat belum terkirim" perlu bisa
 * menerangkan bedanya — "tautannya sudah kedaluwarsa" beda tindakan dari
 * "barisnya sudah tidak ada".
 */
export async function tautanUntukKirimUlang(submissionId: string) {
  const baris = await prisma.screeningSubmission.findUnique({
    where: { id: submissionId },
    select: {
      tokenId: true,
      expiresAt: true,
      namaTujuan: true,
      // Cukup id-nya: yang ditanyakan surat cuma "tautan ini memuat naskah atau
      // tidak", bukan naskah yang mana.
      agreementId: true,
      position: { select: { name: true } },
      application: { select: { positionApplied: true } },
    },
  });
  // Tanpa token = prescreening lewat WhatsApp: tidak ada tautan untuk dikirim.
  if (!baris || !baris.tokenId) return null;

  return {
    link: rebuildScreeningLink(baris.tokenId),
    berlakuSampai: baris.expiresAt,
    nama: baris.namaTujuan,
    // Nama lowongan yang tercatat dipakai lebih dulu; ketikan bebasnya jadi
    // cadangan. Yang masuk ke surat cuma satu kalimat sapaan, jadi keliru di
    // sini tidak mengubah isi formnya — form-nya sudah dibekukan sejak tautan
    // ini diterbitkan.
    posisi: baris.position?.name ?? baris.application?.positionApplied ?? null,
    /** Dibaca dari baris tautannya sendiri — naskah dibekukan di sana saat terbit. */
    adaNaskah: baris.agreementId !== null,
  };
}

/**
 * Satu jawaban screening, untuk jendela tinjauan di halaman Progress rekrutmen.
 *
 * Dibaca satu per satu, bukan ikut dimuat bersama daftar lamaran: isinya
 * seluruh pertanyaan beserta jawabannya, dan memuat itu untuk 300 lamaran
 * sekaligus berarti mengirim ratusan jawaban ke browser yang hampir semuanya
 * tidak akan dibuka siapa pun.
 */
export function jawabanSatu(id: string) {
  return prisma.screeningSubmission.findUnique({ where: { id }, select: isiJawaban });
}

/**
 * Berapa jawaban yang sudah masuk tapi belum ditinjau siapa pun.
 *
 * Formulir data diri (`FORM`) TIDAK dihitung (A10, 20 November 2026): ia tidak
 * punya tombol tinjau, jadi `hasilTinjauan`-nya tidak pernah terisi — angka
 * merah di bilah atas hanya bisa naik dan tidak ada yang bisa menurunkannya.
 */
export function hitungMenungguTinjauan() {
  return prisma.screeningSubmission.count({
    where: { ...SUDAH_DIJAWAB, hasilTinjauan: null, jenis: { not: JenisTautan.FORM } },
  });
}

/**
 * Mencatat keputusan HRD atas satu jawaban.
 *
 * **Tidak** membuat link tes, bahkan untuk LANJUT. Membuat link berarti memilih
 * tes apa saja dan berapa lama masa berlakunya — keputusan tersendiri yang
 * tempatnya di panel pembuatan link, dan yang kalau dijalankan diam-diam dari
 * sini akan mengirim tes yang tidak pernah dipilih siapa pun.
 *
 * **Tidak** mengirim surat apa pun. Sama seperti penandaan tahap lain di
 * `pipeline.ts`: ini pencatatan atas keputusan, bukan pemberitahuan.
 */
export async function tinjauJawaban(
  args: {
    id: string;
    hasil: HasilTinjauanScreening;
    catatan?: string | null;
    olehId: string;
    /**
     * G2 (24 Oktober 2026): keputusan yang sudah tercatat tidak ditimpa, dan
     * Cadangan hanya untuk prescreening/form. Dipasang route jawaban; jalur
     * "Tidak lolos" route lamaran memeriksa jalurnya sendiri.
     */
    satuKeputusan?: boolean;
  },
  /**
   * Transaksi pemanggil (M2a). Diberikan = pemanggil yang mencatat riwayatnya
   * (jalur "Tidak lolos", yang ikut menulis tahap keluar). Tidak diberikan =
   * fungsi ini membuka transaksinya sendiri dan mencatat `diputuskan`.
   */
  db?: Prisma.TransactionClient,
): Promise<{ id: string; hasilTinjauan: HasilTinjauanScreening | null }> {
  if (!db) {
    const lamaran = await prisma.screeningSubmission.findUnique({
      where: { id: args.id },
      select: { applicationId: true, jenis: true },
    });
    if (lamaran?.applicationId) {
      return denganRiwayat({ lamaranId: lamaran.applicationId }, async (tx, riwayat) => {
        // 9i butir 13: "lolos tes teknis" hanya dari tab Tes teknis — dibaca di
        // bawah kunci baris lamaran, aturan yang sama dengan tombolnya.
        if (lamaran.jenis === JenisTautan.UJIAN && args.hasil === HasilTinjauanScreening.LANJUT) {
          for (const posisi of riwayat.sebelum.values()) {
            const j = jalurLolosTes({ tab: posisi.tab, ujianDijawab: true });
            if (!j.boleh || j.jalur !== 'JAWABAN_UJIAN') {
              throw new ScreeningError('Tes teknis hanya bisa diloloskan selagi kandidatnya di tab Tes teknis.');
            }
          }
        }
        const hasil = await tinjauJawaban(args, tx);
        await riwayat.catat({
          keadaan: args.hasil === HasilTinjauanScreening.CADANGAN ? 'cadangan' : 'diputuskan',
          olehId: args.olehId,
        });
        return hasil;
      });
    }
  }
  const q = db ?? prisma;
  const baris = await q.screeningSubmission.findUnique({
    where: { id: args.id },
    select: { id: true, status: true, hasilTinjauan: true, namaDiisi: true, jenis: true },
  });
  if (!baris) throw new ScreeningError('Jawaban tidak ditemukan.');
  if (args.satuKeputusan) {
    if (baris.hasilTinjauan !== null) {
      throw new ScreeningError(
        'Keputusan atas jawaban ini sudah tercatat. Kalau kandidatnya dicadangkan, batalkan dulu lewat ' +
          'menu ⋯ → Batalkan cadangan. Tidak lolos tidak bisa dibatalkan.',
      );
    }
    if (
      args.hasil === HasilTinjauanScreening.CADANGAN &&
      baris.jenis !== JenisTautan.PRESCREENING &&
      baris.jenis !== JenisTautan.FORM
    ) {
      throw new ScreeningError('Cadangan untuk tes teknis dicatat lewat Cadangan di menu ⋯.');
    }
  }

  // Yang ditinjau harus jawaban yang benar-benar masuk. Meninjau tautan yang
  // belum dijawab berarti memutuskan atas isian yang belum ada — dan sesudahnya
  // jawaban kandidat yang datang belakangan tidak akan pernah dibaca siapa pun.
  //
  // Penolakan SoW yang berjawaban BOLEH ditinjau (20 Oktober 2026): "SoW tidak
  // disetujui" cuma keterangan, keputusannya tetap di HRD.
  if (args.hasil === HasilTinjauanScreening.TIDAK_LOLOS && !args.catatan?.trim()) {
    // Keputusan HRD 20 Oktober 2026 (bagian 4 & 7): alasan WAJIB kalau sudah
    // ada hasil yang ditinjau. Dijaga di sini juga, bukan cuma tombolnya.
    throw new ScreeningError('Catatan wajib diisi untuk keputusan Tidak lolos.');
  }
  if (!sudahDijawab(baris)) {
    throw new ScreeningError(
      baris.status === StatusScreening.TIDAK_BERSEDIA
        ? 'Kandidat ini menyatakan tidak bersedia, jadi tidak ada jawaban yang perlu ditinjau.'
        : 'Kandidat ini belum mengisi formnya. Tunggu jawabannya masuk dulu.',
    );
  }

  return q.screeningSubmission.update({
    where: { id: args.id },
    data: {
      hasilTinjauan: args.hasil,
      // Catatan lama tidak dihapus kalau yang baru dikosongkan — keputusan boleh
      // diubah, tapi keterangan yang pernah ditulis orang jangan hilang tanpa
      // ada yang meminta.
      catatanTinjauan: args.catatan?.trim() || undefined,
      reviewedAt: new Date(),
      reviewedById: args.olehId,
    },
    select: { id: true, hasilTinjauan: true },
  });
}
