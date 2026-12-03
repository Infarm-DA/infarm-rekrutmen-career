import { tandaiSudahDicek } from '@/lib/daftar-hitam-db';
import { jamLampau, periksaJamInterview, PESAN_LAMPAU_TANPA_EMAIL } from '@/lib/jadwal-lampau';
import { NextResponse } from 'next/server';
import { batalGanda, tandaiGanda } from '@/lib/lamaran-ganda-aksi';
import { catatSaluranUndangan } from '@/lib/undangan-interview';
import { siapkanAntreanInterview } from '@/lib/antrean-interview';
import { batalkanKalenderPenilai, catatanPembatalan, type HasilPembatalan } from '@/lib/pembatalan-interview';
import { periksaTempat } from '@/lib/jadwal-massal';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN, pesanIsian } from '@/lib/galat-klien';
import {
  ApplicationSource,
  ApplicationStatus,
  HasilTinjauanScreening,
  HiringDecision,
  JenisSurat,
  JenisTautan,
  ReviewAction,
  StatusKiriman,
  SessionStatus,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { kirimPenolakan } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import {
  AksiLamaranError,
  jadwalkanInterviewLangsung,
  tandaiLolosCv,
} from '@/lib/lamaran-aksi';
import { bacaTabSatuLamaran, dasarTidakLolos } from '@/lib/hitung-tab';
import { catatKiriman, jatahEmailHabis, KirimanError, namaTesDb, statusDariHasil, versiWaDipakai } from '@/lib/kiriman';
import { penolakanAktif } from '@/lib/env';
import { isiTemplateKiriman, periksaTemplateKiriman } from '@/lib/template-kiriman';
import { sebutanPosisi } from '@/lib/lowongan';
import { bacaNomor } from '@/lib/whatsapp';
import { bolehTambahTesTeknisDiPsikotes, TAB_PERJALANAN } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { catatanSunting, periksaSunting, ringkasPerubahan } from '@/lib/lamaran-sunting';
import { bacaWaktuWib, tanggalWibJamSimpan } from '@/lib/kalender';
import { SessionActionError, setHiringDecision, tolakSebelumTes } from '@/lib/sessions';
import { batalTolakTawaran } from '@/lib/pipeline';
import { periksaAlasan } from '@/lib/norma';
import { tinjauJawaban } from '@/lib/screening-link';
import { ScreeningError } from '@/lib/screening-store';
import { bolehBatalMundur, bolehCadangan, bolehPindahPsikotes, bolehTidakLolosMassal, pilihTidakLolos } from '@/lib/tidak-lolos';
import { kolomAlasanTidakLolos, periksaPilihAlasan, teksAlasan } from '@/lib/alasan-aturan';
import { muatAlasan } from '@/lib/alasan-db';
import { putuskanPrescreeningWa, PrescreeningWaError } from '@/lib/prescreening-wa';
import type { HasilKirim } from '@/lib/mailer';
import { emailKandidat } from '@/lib/profil-kandidat';
import { denganRiwayat, pesanSudahDiputuskan, RiwayatGagalError, type Tx } from '@/lib/riwayat-tahap';
import { bersihkanCadanganSesi } from '@/lib/jejak-keluar';
import { tarikKeAlurGabung } from '@/lib/screening-link';
import { bolehTambahTesTeknis } from '@/lib/alur-gabung';
import { isAttemptFinished } from '@/lib/attempt-status';
import { sesiBisaDikirimiTesTeknis } from '@/lib/undangan-tes-teknis';
import { PESAN_MUNDUR_DI_OFFERING, mundurLewatTolakTawaran } from '@/lib/interview-aksi';

export const dynamic = 'force-dynamic';
// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

/**
 * Kabar penolakan (20 Oktober 2026, keputusan HRD bagian 7): Email (bawaan,
 * perilaku lama) · WhatsApp (antrean yang dibuka HRD sendiri) · Tidak dikabari.
 * `isi`/`perihal` = teks berpenanda yang sudah ditinjau di jendela kirim; kosong
 * berarti template umum.
 */
const kabarPenolakan = {
  kabar: z.enum(['EMAIL', 'WHATSAPP', 'TIDAK']).default('EMAIL'),
  perihal: z.string().max(300).nullish(),
  isi: z.string().max(9000).nullish(),
  /** Versi WhatsApp yang dipakai (rotasi atau pilihan HRD) — dicatat di antreannya. */
  templateId: z.string().min(1).max(60).nullish(),
  /**
   * Alasan sebagai KODE, WAJIB di setiap jalan Tidak lolos (26 Oktober 2026,
   * keputusan HRD). `note` sekarang catatan TAMBAHAN — dari kotak catatan
   * jendela tinjauan — dan boleh kosong.
   */
  // Kode dari Pengaturan → Alasan (3 Desember 2026): diperiksa terhadap daftar gabungan
  // (aktif, catatan wajib) di handler — `periksaPilihAlasan()`, sama dengan layar.
  alasanKode: z.string().min(1).max(60),
  /**
   * Bagian dari aksi massal (keputusan 9g, 30 Oktober 2026). Server memeriksa
   * aturan massal (`bolehTidakLolosMassal()`) — panggilan langsung tidak
   * melewati layar yang menyaringnya.
   */
  massal: z.boolean().optional(),
};

/**
 * Tab yang sedang dilihat HRD saat menekan tombol. Diperiksa untuk keputusan di tab
 * Interview (6 November 2026): HRD kedua dikabari siapa yang sudah memutuskan, bukan
 * ikut menimpa keputusannya.
 */
const DARI_TAB = z.string().max(40).optional();

const bodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('ABAIKAN'),
    dariTab: DARI_TAB,
    note: z.string().max(2000).optional(),
    /** Wajib kalau dari Inbox (26 Oktober 2026): yang gugur di Inbox tetap dipetakan ke lowongan. */
    positionId: z.string().min(1).max(100).nullish(),
    ...kabarPenolakan,
  }),
  z.object({ action: z.literal('BUKA_LAGI') }),
  /**
   * Mengundurkan diri — di tahap MANA PUN (20 Oktober 2026, keputusan HRD
   * bagian 7). Sebelumnya satu-satunya jalan adalah menolak penawaran.
   * Tautan yang masih hidup TIDAK disentuh (keputusan HRD), jadi
   * `BATAL_MUNDUR` mengembalikan orangnya persis ke tempat semula.
   */
  /**
   * Alasan = KODE dari `prisma/data/alasan-mundur.json` (keputusan 9h, 30 Oktober
   * 2026), diperiksa `periksaAlasanMundur()` — wajib; "Lainnya" wajib catatan.
   */
  z.object({
    action: z.literal('MUNDUR'),
    dariTab: DARI_TAB,
    alasanKode: z.string().min(1).max(60),
    alasan: z.string().max(2000).optional(),
  }),
  z.object({ action: z.literal('BATAL_MUNDUR') }),
  /**
   * Batalkan penolakan penawaran (A4, 20 November 2026). Yang menolak tawaran
   * berstatus LINKED + penawaran DECLINED — bukan MENGUNDURKAN_DIRI — jadi
   * `BATAL_MUNDUR` tidak berlaku untuknya. Alasan wajib (`periksaAlasan()`).
   */
  z.object({ action: z.literal('BATAL_TOLAK_TAWARAN'), alasan: z.string().max(1000) }),
  /**
   * Tidak lolos di tab Psikotes, SEBELUM tesnya dikerjakan (22 September 2026).
   *
   * Lewat route LAMARAN, bukan route sesi, karena suratnya surat penolakan
   * tahap berkas (keputusan HRD: bunyinya sama dengan tab Belum screening) —
   * dan surat itu dicatat pada lamarannya. Kalau dicatat sebagai
   * PENOLAKAN_TEST, "Kirim ulang" di Surat belum terkirim menyusunnya ulang
   * dengan kalimat "setelah menelaah hasil tes", padahal tidak ada tes yang
   * dikerjakan.
   */
  z.object({ action: z.literal('TOLAK_SEBELUM_TES'), dariTab: DARI_TAB, note: z.string().max(2000).optional(), ...kabarPenolakan }),
  /**
   * Tidak lolos atas jawaban prescreening yang sudah masuk, dan atas hasil
   * psikotes yang sudah selesai (21 Oktober 2026). Lewat route LAMARAN — bukan
   * route jawaban/sesi — supaya keempat jalur "Tidak lolos" memakai satu
   * jendela kabar (Email / WhatsApp / Tidak dikabari) dan satu pencatatan
   * `tahapKeluar`. Jalurnya diperiksa ulang dengan `pilihTidakLolos()`.
   */
  z.object({ action: z.literal('TOLAK_PRESCREENING'), dariTab: DARI_TAB, note: z.string().max(2000).optional(), ...kabarPenolakan }),
  z.object({ action: z.literal('TOLAK_HASIL_TES'), dariTab: DARI_TAB, note: z.string().max(2000).optional(), ...kabarPenolakan }),
  /**
   * "Loloskan ke Psikotes" dari tab Lolos CV (keputusan 9g). Aturannya
   * `bolehPindahPsikotes()`, satu untuk tombol baris, aksi massal, dan server.
   * Tidak mengirim apa pun.
   */
  z.object({
    action: z.literal('PINDAH_PSIKOTES'),
    /** Catatan HRD dari jendela Tinjau jawaban (mode aplikasi) — tidak sampai ke kandidat. */
    catatan: z.string().max(2000).nullish(),
  }),
  /**
   * Cadangan di tahap mana pun (21 Oktober 2026, keputusan HRD). Tidak
   * mengirim apa pun dan tidak menyentuh tautan yang masih hidup.
   */
  z.object({ action: z.literal('CADANGAN'), dariTab: DARI_TAB, alasan: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BATAL_CADANGAN') }),
  /**
   * Lamaran ganda (27 November 2026, keputusan pemilik). TANDAI: lamaran ini disimpan utuh
   * tapi hilang dari tab kerja & statistik, link hidupnya dibuat kedaluwarsa, tanpa pesan
   * ke kandidat. Syaratnya `sebabTidakBolehGanda()` — satu aturan dengan layar.
   */
  z.object({ action: z.literal('TANDAI_GANDA'), utamaId: z.string().min(1).max(60) }),
  /** "Sudah dicek" (putaran 4) — semua HRD; kapsul tetap, hanya keluar dari chip Perlu dicek. */
  z.object({ action: z.literal('SUDAH_DICEK') }),
  z.object({ action: z.literal('BATAL_GANDA') }),
  /**
   * "Tambahkan tes teknis ke link" (keputusan pemilik 24 November 2026): kandidat
   * ALUR LAMA di tab Tes teknis yang belum pernah dikirimi tautan tes teknis — tes
   * teknis ditambahkan ke link /t/ lamanya (`tarikKeAlurGabung()`), tanpa lewat
   * Cadangan. Tidak mengirim apa pun; layar membuka jendela kirim sesudahnya.
   */
  z.object({ action: z.literal('TAMBAH_TES_TEKNIS') }),
  /**
   * Membetulkan data yang salah ketik (7 September 2026, permintaan HRD).
   *
   * Sebelum ini tidak ada cara membetulkan apa pun: satu-satunya jalan mencatat
   * lamaran BARU, yang meninggalkan dua baris untuk satu orang di dua tab
   * berbeda — dan dua-duanya kelihatan benar.
   *
   * Yang bisa disunting hanya keterangan yang memang DIKETIK orang. Status,
   * tahap, sesi tes, dan jawaban tidak ada di sini: itu jejak kejadian, bukan
   * ketikan, dan masing-masing sudah punya pintunya sendiri.
   */
  z.object({
    action: z.literal('SUNTING'),
    applicantName: z.string().max(200),
    applicantEmail: z.string().max(200),
    phone: z.string().max(100),
    positionId: z.string().max(100).nullable(),
    // Daftar yang sama dengan route 'manual'. EMAIL sengaja tidak ada: ia
    // ditetapkan mesin saat lamarannya ditarik dari mailbox, dan lamaran
    // ketikan yang tercatat "dari email" menunjuk pesan yang tidak pernah ada.
    source: z.enum(['REFERENSI', 'GLINTS', 'JOBSTREET', 'PINTARNYA', 'LINKEDIN', 'LAINNYA']),
    sourceLain: z.string().max(200),
    sourceUrl: z.string().max(2000),
    receivedAt: z.string().max(20),
    note: z.string().max(2000),
    /** F2: ikut menulis `Candidate.email` (alamat surat). Tidak disebut = tidak. */
    pakaiUntukSurat: z.boolean().optional(),
  }),
  /**
   * Ditahan dulu: CV sudah dibaca, keputusannya belum diambil.
   *
   * Tidak mengirim surat apa pun. Pelamar yang sedang dipertimbangkan belum
   * punya kabar yang layak disampaikan, dan mengirim "mohon menunggu" hanya
   * memancing pertanyaan susulan yang tidak bisa dijawab HRD.
   */
  z.object({ action: z.literal('TUNDA'), note: z.string().max(2000).optional() }),
  /**
   * Lolos screening CV — belum dikirimi apa pun.
   *
   * Sengaja BUKAN sekalian membuat link tes, yang dulu satu-satunya arti
   * "lolos". Pada alur sekarang masih ada dua langkah di antaranya: tautan
   * screening dikirim HRD lewat WhatsApp, lalu jawabannya ditinjau. Kalau
   * tombol ini langsung membuat link tes, kedua langkah itu terlewat dan
   * kandidat yang belum menyetujui apa pun sudah memegang tesnya.
   *
   * Tidak mengirim surat apa pun.
   */
  z.object({
    action: z.literal('LOLOS_CV'),
    note: z.string().max(2000).optional(),
    /**
     * Lowongan yang ditetapkan HRD untuk pelamar ini.
     *
     * Ditanyakan DI SINI, bukan nanti saat link tes dibuat, karena dari
     * pilihan inilah naskah, form screening, dan paket tes orang itu
     * ditentukan. Kalau ditunda, kandidat sudah menerima form yang salah
     * dan tidak ada cara memperbaikinya selain menerbitkan tautan baru.
     *
     * Boleh kosong: daftar lowongan belum tentu sudah dirinci HRD, dan
     * mewajibkannya berarti menutup tombol ini untuk semua orang sampai
     * perincian itu selesai. Yang kosong akan tertahan nanti, di tempat
     * yang bisa menerangkan sebabnya.
     */
    positionId: z.string().min(1).max(100).nullish(),
    /**
     * Nomor WhatsApp yang diketik HRD (27 Agustus 2026).
     *
     * Ditanyakan bersama lowongannya, bukan nanti saat tombol WhatsApp
     * ditekan, karena keduanya dibaca dari sumber yang sama: **CV yang baru
     * saja dibaca HRD**. Nomor di lamaran email sering tidak terbaca —
     * pengirimnya menaruhnya di badan surat, di lampiran, atau tidak sama
     * sekali — dan sebelum ini satu-satunya jalan adalah menyalinnya
     * tangan ke WhatsApp, yang berarti tautan bisa dikirim ke orang yang
     * salah tanpa ada yang menyadarinya.
     *
     * `nullish`, dan ketiga keadaannya berbeda arti — jangan disatukan:
     *   tidak disebut  -> jangan disentuh (jendela dibuka tanpa mengubah)
     *   null           -> kosongkan nomornya
     *   berisi         -> ganti dengan yang ini
     *
     * Bentuknya TIDAK diperiksa di sini. `bacaNomor()` yang menilainya saat
     * tombol WhatsApp hendak dipakai, dan penilaian itu sengaja tidak
     * menghalangi penyimpanan: nomor yang bentuknya aneh tetap perlu
     * tersimpan supaya bisa dibaca dan diperbaiki orang, bukan hilang
     * karena ditolak kotak isian.
     */
    telepon: z.string().max(60).nullish(),
  }),
  // Link psikotes TIDAK terbit dari route ini: satu jalan, `POST /api/hrd/kiriman`
  // (KIRIM jenis PSIKOTES) — batas email per jam, teks terkirim tercatat, paket dari
  // lowongan — plus formulir Input lamaran lewat `terbitkanLinkTes()`.
  /**
   * Lolos CV → langsung interview, tanpa psikotes (22 September 2026).
   * Isinya di `jadwalkanInterviewLangsung()`. Bentuk jadwalnya sama dengan
   * `SCHEDULE_INTERVIEW` pada route sesi — `mulai` dibaca sebagai WIB.
   */
  // PINDAH_INTERVIEW DIBUANG (20 Oktober 2026): perpindahannya sekarang
  // otomatis — lowongan tanpa psikotes melewati tahap itu dengan sendirinya.
  z.object({
    action: z.literal('INTERVIEW_LANGSUNG'),
    mulai: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    menit: z.number().int().min(15).max(480).default(60),
    /** Online/Offline (9j Tahap 5) — lihat SCHEDULE_INTERVIEW pada route sesi. */
    jenis: z.enum(['ONLINE', 'OFFLINE']).optional(),
    lokasi: z.string().max(500).optional(),
    pewawancara: z.string().max(200).optional(),
    catatan: z.string().max(2000).optional(),
    userIds: z.array(z.string().min(1).max(60)).max(30).default([]),
    /** Email tamu tambahan yang bukan user lowongan (26 Oktober 2026). */
    tamu: z.array(z.string().max(254).email('Alamat tamu tidak sah.')).max(10).default([]),
    kirimEmailKandidat: z.boolean().default(false),
    /**
     * Kabari kandidat lewat (26 Oktober 2026) — menggantikan
     * `kirimEmailKandidat` kalau disebut. User/tamu yang dicentang SELALU
     * menerima undangan email, termasuk saat "Tidak dikabari".
     */
    kabar: z.enum(['EMAIL', 'WHATSAPP', 'TIDAK', 'LUAR', 'SIMPAN']).optional(),
    /** Lembar Kandidat — sama dengan `SCHEDULE_INTERVIEW` di route sesi. */
    keteranganLuar: z.string().trim().max(200).optional(),
    formLewat: z.enum(['WHATSAPP', 'EMAIL']).optional(),
    sertakanForm: z.boolean().default(false),
    /** Tanpa = Pengaturan → Batas waktu (`formulir`), dibaca `kirimUndanganInterview()`. */
    formValidForDays: z.number().int().min(1).max(90).optional(),
    telepon: z.string().max(60).optional(),
  }),
]);

/**
 * Isi email satu lamaran — dibaca jendela Rincian lamaran saat DIBUKA, bukan
 * ikut dimuat bersama daftar Progress rekrutmen (Optimasi V10/S11). `rawData`
 * tidak dikirim: tidak ada layar yang menampilkannya.
 */
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const lamaran = await prisma.application.findUnique({
    where: { id: params.id },
    select: { bodyText: true },
  });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
  return NextResponse.json({ bodyText: lamaran.bodyText });
}

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) }, { status: 400 });
  }
  const body = parsed.data;

  const lamaran = await prisma.application.findUnique({ where: { id: params.id } });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
  // Lamaran GANDA tidak bisa diproses apa pun selain dibatalkan tandanya (27 Nov 2026).
  if (lamaran.status === ApplicationStatus.GANDA && body.action !== 'BATAL_GANDA') {
    return NextResponse.json({ message: 'Lamaran ini bertanda ganda. Batalkan tandanya dulu (Detail kandidat lamaran utama → Riwayat lamaran kandidat ini → Batalkan tanda ganda).' }, { status: 409 });
  }

  /**
   * Teks penolakan untuk satu kandidat, dari jendela kirim atau template umum.
   * Diperiksa SEBELUM statusnya diubah — penolakan yang teksnya ditolak tidak
   * boleh sudah terlanjur memindahkan orangnya.
   */
  async function teksPenolakan(
    b: {
      perihal?: string | null;
      isi?: string | null;
      kabar: 'EMAIL' | 'WHATSAPP' | 'TIDAK';
      templateId?: string | null;
    },
    tahap: string,
    /** Lowongan yang baru dipilih di jendela Tidak lolos (Inbox) — menang atas yang tersimpan. */
    posisiId: string | null = null,
  ) {
    if (!b.isi) return null;
    const { tolak } = periksaTemplateKiriman(
      {
        jenis: 'PENOLAKAN',
        saluran: 'EMAIL',
        perihal: b.perihal ?? 'Pemberitahuan Hasil Seleksi — Infarm',
        isi: b.isi,
      },
      { namaTesTambahan: await namaTesDb(), untukKirim: true },
    );
    if (tolak.length > 0) throw new AksiLamaranError(tolak.join(' '), 400);
    const pidPesan = posisiId ?? lamaran!.positionId;
    const pos = pidPesan
      ? await prisma.position.findUnique({
          where: { id: pidPesan },
          select: { name: true, jabatan: true, posisi: true },
        })
      : null;
    const data = {
      nama: lamaran!.applicantName,
      posisi: sebutanPosisi(pos, lamaran!.positionApplied).teks,
    };
    // Versi WhatsApp (27 Oktober 2026): dicatat beserta butir antreannya.
    const versi =
      b.kabar === 'WHATSAPP' && b.templateId
        ? await versiWaDipakai({ jenis: 'PENOLAKAN', positionId: null }, b.templateId)
        : null;
    return {
      perihal: isiTemplateKiriman(b.perihal ?? 'Pemberitahuan Hasil Seleksi — Infarm', data).teks,
      teks: isiTemplateKiriman(b.isi, data).teks,
      tahap,
      versi: versi
        ? {
            templateId: versi.id,
            judulTemplate: `${versi.sebutan}${b.isi.trim() !== versi.isi.trim() ? ' (disunting untuk pengiriman ini)' : ''}`,
          }
        : null,
    };
  }

  /**
   * Kabar penolakan, SATU jalan untuk keempat jalur "Tidak lolos" (21 Oktober
   * 2026). Sebelumnya bagian ini disalin di dua aksi; begitu jalurnya empat,
   * salinan keempat pasti berhenti mencatat sesuatu tanpa ada yang tahu.
   *
   * Surat dicatat sebagai PENOLAKAN_SCREENING pada LAMARAN — apa pun tahapnya.
   * Templatenya satu bunyi sejak tanggal ini, dan "Kirim ulang" di Surat belum
   * terkirim membaca teks yang benar-benar terkirim dari `kiriman_kandidat`
   * lamaran itu.
   */
  async function kabariPenolakan(
    kabar: 'EMAIL' | 'WHATSAPP' | 'TIDAK',
    naskah: {
      perihal: string;
      teks: string;
      tahap: string;
      versi?: { templateId: string; judulTemplate: string } | null;
    } | null,
    tahapKeluar: string,
  ): Promise<{
    email: HasilKirim | null;
    wa: { kirimanId: string | null; e164: string; tampil: string } | null;
    waAlasan: string | null;
    catatan: string;
  }> {
    const l = lamaran!;
    if (kabar === 'TIDAK') return { email: null, wa: null, waAlasan: null, catatan: 'Kandidat tidak dikabari.' };

    if (kabar === 'WHATSAPP') {
      // Tidak ada yang dikirim di sini. Masuknya ke antrean dicatat sekarang;
      // teksnya TIDAK kembali ke layar (H7b) — butirnya disiapkan ulang lewat
      // TAUTAN_WA tepat sebelum WhatsApp dibuka, dan "Dibuka" dicatat sesudahnya.
      const nomor = bacaNomor(l.phone);
      let kirimanId: string | null = null;
      if (nomor.ok && naskah) {
        kirimanId = await catatKiriman({
          applicationId: l.id,
          jenis: 'PENOLAKAN',
          saluran: 'WHATSAPP',
          tahap: tahapKeluar,
          tujuan: nomor.e164,
          perihal: null,
          isi: naskah.teks,
          status: StatusKiriman.DISIAPKAN_WA,
          olehId: user!.id,
          testSessionId: l.testSessionId,
          ...(naskah.versi ?? {}),
        });
      }
      return {
        email: null,
        wa: nomor.ok && naskah ? { kirimanId, e164: nomor.e164, tampil: nomor.tampil } : null,
        waAlasan: nomor.ok ? null : nomor.alasan,
        catatan: 'Kabar lewat antrean WhatsApp, tanpa catatan terkirim.',
      };
    }

    // Alamatnya dibaca sama seperti surat lain ke kandidat bersesi: yang
    // dikatakan kandidat menang atas yang diketik HRD.
    const sesi = l.testSessionId
      ? await prisma.testSession.findUnique({
          where: { id: l.testSessionId },
          select: { invitedEmail: true, candidate: { select: { fullName: true, email: true } } },
        })
      : null;
    const ke = (sesi ? emailKandidat(sesi) : null) ?? l.applicantEmail;
    // Surat pemberitahuan bisa DORMAN — selama saklarnya mati, fungsi ini tidak
    // mengirim apa pun dan hanya mengembalikan sebabnya. Alasan internal tidak
    // pernah ikut dikirim ke pelamar.
    // Jatah habis: keputusannya tetap tercatat, suratnya menunggu di "Surat belum
    // terkirim" (6 November 2026). Surat yang dimatikan lewat env tidak ditahan jatah.
    const namaSurat = sesi?.candidate?.fullName ?? l.applicantName;
    const email =
      (penolakanAktif() ? await jatahEmailHabis(namaSurat ?? ke) : null) ??
      (await kirimPenolakan({ ke, nama: namaSurat, naskah }));
    // Surat yang sengaja dimatikan tidak dicatat sebagai kegagalan — tidak ada
    // yang perlu dibereskan.
    if (email.terkirim || email.sebab !== 'DIMATIKAN') {
      await catatKirim({
        jenis: JenisSurat.PENOLAKAN_SCREENING,
        sasaranId: l.id,
        tujuan: ke,
        hasil: email,
        applicationId: l.id,
      });
    }
    if (naskah) {
      await catatKiriman({
        applicationId: l.id,
        jenis: 'PENOLAKAN',
        saluran: 'EMAIL',
        tahap: tahapKeluar,
        tujuan: ke,
        perihal: naskah.perihal,
        isi: naskah.teks,
        status: statusDariHasil(email),
        olehId: user!.id,
        testSessionId: l.testSessionId,
      });
    }
    return {
      email,
      wa: null,
      waAlasan: null,
      catatan: email.terkirim
        ? `Pemberitahuan dikirim ke ${ke}.`
        : `Pemberitahuan tidak dikirim ke ${ke}: ${email.alasan}`,
    };
  }

  try {
    const dariTab = 'dariTab' in body ? body.dariTab : undefined;
    if (dariTab === 'INTERVIEW') {
      const posisiKini = await bacaTabSatuLamaran(lamaran.id);
      if (posisiKini && posisiKini.tab !== 'INTERVIEW') {
        return NextResponse.json({ message: await pesanSudahDiputuskan(prisma, lamaran.id) }, { status: 409 });
      }
    }
    /** Pemeriksaan yang sama DI BAWAH kunci baris — dua tombol bersamaan lolos yang di atas. */
    const jagaDariTab = async (tx: Tx, sebelum: ReadonlyMap<string, { tab: string }>) => {
      const tab = sebelum.get(lamaran.id)?.tab;
      if (dariTab === 'INTERVIEW' && tab && tab !== 'INTERVIEW') {
        throw new AksiLamaranError(await pesanSudahDiputuskan(tx, lamaran.id), 409);
      }
    };

    switch (body.action) {
      case 'ABAIKAN':
      case 'TOLAK_SEBELUM_TES':
      case 'TOLAK_PRESCREENING':
      case 'TOLAK_HASIL_TES': {
        // Tahap tempat orangnya gugur, dibaca server SEBELUM apa pun berubah
        // (20 Oktober 2026) — sesudahnya tabnya sudah Tidak lolos.
        const posisiTab = await bacaTabSatuLamaran(lamaran.id);
        if (!posisiTab) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
        const tahapKeluar = posisiTab.tab;

        // Jalurnya dipilih ATURAN YANG SAMA dengan layar (`tidak-lolos.ts`,
        // 21 Oktober 2026), lalu dibandingkan dengan yang diminta. Tanpa ini,
        // panggilan langsung bisa menutup lamaran orang yang sedang
        // mengerjakan psikotes — IGNORED menang atas jejak apa pun.
        const sesiForm = lamaran.testSessionId
          ? await prisma.testSession.findUnique({
              where: { id: lamaran.testSessionId },
              select: { candidateId: true },
            })
          : null;
        const dasarTolak = dasarTidakLolos(posisiTab.lamaran, posisiTab.tab, posisiTab.keadaan, Boolean(sesiForm?.candidateId));
        const pilihan = pilihTidakLolos(dasarTolak);
        if (!pilihan.boleh) return NextResponse.json({ message: pilihan.sebab }, { status: 409 });
        if (body.massal && !bolehTidakLolosMassal(dasarTolak)) {
          return NextResponse.json(
            { message: 'Tidak lolos massal tidak berlaku untuk kandidat ini. Putuskan lewat Tinjau hasil.' },
            { status: 409 },
          );
        }
        if (pilihan.jalur !== body.action) {
          return NextResponse.json(
            { message: 'Keadaan kandidat ini sudah berubah. Muat ulang halaman, lalu ulangi.' },
            { status: 409 },
          );
        }
        // Alasan = KODE dari dropdown, wajib di semua jalur (26 Oktober 2026,
        // keputusan HRD — dijaga zod). Teks yang diteruskan ke kolom catatan
        // lama = label + catatan tambahan, jadi tidak pernah kosong.
        const daftarAlasan = await muatAlasan();
        const salahAlasanTl = periksaPilihAlasan(daftarAlasan, 'TIDAK_LOLOS', body.alasanKode, body.note);
        if (salahAlasanTl) return NextResponse.json({ message: salahAlasanTl }, { status: 400 });
        const alasan = teksAlasan(daftarAlasan, 'TIDAK_LOLOS', body.alasanKode, body.note);

        // Yang gugur di Inbox WAJIB dipetakan ke lowongan (26 Oktober 2026),
        // sama seperti Lolos CV — dijaga di sini juga, bukan cuma di layar.
        let posisiInbox: string | null = null;
        if (tahapKeluar === 'BELUM_SCREENING' && body.action === 'ABAIKAN') {
          const pid = body.positionId ?? lamaran.positionId ?? null;
          if (!pid) {
            return NextResponse.json(
              { message: 'Posisi wajib dipilih sebelum menandai tidak lolos di Inbox.' },
              { status: 400 },
            );
          }
          const ada = await prisma.position.findUnique({ where: { id: pid }, select: { id: true } });
          if (!ada) return NextResponse.json({ message: 'Lowongan tidak ditemukan.' }, { status: 400 });
          posisiInbox = pid;
        }

        // Teks kabarnya diperiksa SEBELUM apa pun berubah — penolakan yang
        // teksnya ditolak tidak boleh sudah terlanjur memindahkan orangnya.
        const naskah = body.kabar === 'TIDAK' ? null : await teksPenolakan(body, tahapKeluar, posisiInbox);

        // Baris prescreening dan jam jawaban dibaca/diperiksa SEBELUM
        // transaksinya — penolakannya tidak boleh separuh jalan.
        const pre =
          body.action === 'TOLAK_PRESCREENING'
            ? await prisma.screeningSubmission.findFirst({
                where: { applicationId: lamaran.id, jenis: JenisTautan.PRESCREENING },
                orderBy: { createdAt: 'desc' },
                select: { id: true },
              })
            : null;
        if (body.action === 'TOLAK_PRESCREENING' && !pre) {
          return NextResponse.json({ message: 'Link prescreening tidak ditemukan.' }, { status: 404 });
        }

        // Riwayat tahap (M2a): keputusan, tahap keluar, dan baris `tidak_lolos`
        // SATU transaksi (dulu 2–5 tulisan terpisah). Kabar menyusul sesudahnya.
        let linkDimatikan = false;
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          await jagaDariTab(tx, riwayat.sebelum);
          // BUG-005 (audit 28 Oktober 2026): tab di atas dibaca DI LUAR kunci
          // baris, jadi dua "Tidak lolos" serentak sama-sama lolos — dua baris
          // riwayat, dan dua surat penolakan ke orang yang sama. Tab yang dibaca
          // DI BAWAH kunci harus masih tab yang sama; kalau tidak, permintaan
          // lain sudah mengubahnya, dan yang ini batal sebelum apa pun dikirim.
          if (riwayat.sebelum.get(lamaran.id)?.tab !== tahapKeluar) {
            throw new AksiLamaranError('Keadaan kandidat ini baru saja berubah. Muat ulang halaman, lalu ulangi.', 409);
          }
          switch (body.action) {
            case 'ABAIKAN':
              await tx.application.update({
                where: { id: lamaran.id },
                data: {
                  status: ApplicationStatus.IGNORED,
                  note: alasan,
                  ...(posisiInbox ? { positionId: posisiInbox } : {}),
                  handledById: user.id,
                  handledAt: new Date(),
                },
              });
              // D1 (audit 18 November 2026): link tes yang MASIH HIDUP ikut
              // dimatikan — mis. Tidak lolos dari Cadangan yang dicadangkan di
              // tengah psikotes. Tanpa ini kandidat yang sudah menerima surat
              // penolakan masih bisa mengerjakan tes, dan hasilnya masuk diam-diam
              // ke lamaran yang tertutup. Keputusan sesi tidak diisi; tes yang
              // sudah selesai tetap utuh.
              if (lamaran.testSessionId) {
                const mati = await tx.testSession.updateMany({
                  where: {
                    id: lamaran.testSessionId,
                    status: { in: [SessionStatus.PENDING, SessionStatus.PROFILE_COMPLETED, SessionStatus.IN_PROGRESS] },
                  },
                  data: { status: SessionStatus.CANCELLED },
                });
                linkDimatikan = mati.count > 0;
              }
              break;
            case 'TOLAK_SEBELUM_TES':
              await tolakSebelumTes({ sessionId: lamaran.testSessionId!, note: alasan, olehId: user.id }, tx);
              break;
            case 'TOLAK_PRESCREENING':
              await tinjauJawaban(
                { id: pre!.id, hasil: HasilTinjauanScreening.TIDAK_LOLOS, catatan: alasan, olehId: user.id },
                tx,
              );
              break;
            case 'TOLAK_HASIL_TES':
              await setHiringDecision(
                {
                  sessionId: lamaran.testSessionId!,
                  decision: HiringDecision.REJECTED,
                  note: alasan,
                  olehId: user.id,
                },
                tx,
              );
              // Keputusan "Cadangan" sesudah tes yang digantikan tidak boleh
              // meninggalkan tahap cadangannya (G1).
              await bersihkanCadanganSesi(tx, [lamaran.id]);
              break;
          }
          await tx.application.update({
            where: { id: lamaran.id },
            data: { tahapKeluar, keluarPada: new Date(), keluarAlasan: alasan, ...kolomAlasanTidakLolos(body.alasanKode) },
          });
          await riwayat.catat({ keadaan: 'tidak_lolos', olehId: user.id, testSessionId: lamaran.testSessionId });
        });

        const hasil = await kabariPenolakan(body.kabar, naskah, tahapKeluar);
        // 9j Tahap 8: keluar dari tab Interview → kalender penilai dibatalkan.
        const batal: HasilPembatalan | null =
          tahapKeluar === 'INTERVIEW' && lamaran.testSessionId ? await batalkanKalenderPenilai(lamaran.testSessionId) : null;
        if (lamaran.testSessionId) {
          await prisma.reviewLog.create({
            data: {
              testSessionId: lamaran.testSessionId,
              reviewerId: user.id,
              action: ReviewAction.COMMENT,
              note:
                `Tidak lolos di tahap ${tabLamaranLabel[tahapKeluar].text}` +
                (body.action === 'TOLAK_SEBELUM_TES' || linkDimatikan ? '; link tes dibatalkan' : '') +
                '.' +
                (alasan ? ` Alasan: ${alasan.replace(/[.!?]+$/, '')}.` : '') +
                ` ${hasil.catatan}` +
                (batal ? catatanPembatalan(batal) : ''),
            },
          });
        }
        return NextResponse.json({ ok: true, tahapKeluar, email: hasil.email, wa: hasil.wa, waAlasan: hasil.waAlasan, pembatalan: batal });
      }

      case 'PINDAH_PSIKOTES': {
        // Tidak mengirim apa pun — "pindah dulu, kirim di tab tujuan". Aturan
        // yang SAMA dengan tombol baris dan aksi massal; yang tidak memenuhi
        // ditolak 409 beserta sebabnya, dan aksi massal mencatatnya sebagai
        // "dilewati".
        const posisiTab = await bacaTabSatuLamaran(lamaran.id);
        if (!posisiTab) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });
        const pilihan = bolehPindahPsikotes(
          dasarTidakLolos(posisiTab.lamaran, posisiTab.tab, posisiTab.keadaan, false),
        );
        if (!pilihan.boleh) return NextResponse.json({ message: pilihan.sebab }, { status: 409 });
        // Mode aplikasi: pindahnya = keputusan "Lanjut" atas jawaban yang sudah
        // masuk — fungsi yang sama dengan jendela Tinjau jawaban dulu, dengan
        // pengaman satu keputusan per tautan.
        const preAplikasi =
          pilihan.jalur === 'APLIKASI'
            ? await prisma.screeningSubmission.findFirst({
                where: { applicationId: lamaran.id, jenis: JenisTautan.PRESCREENING },
                orderBy: { createdAt: 'desc' },
                select: { id: true },
              })
            : null;
        if (pilihan.jalur === 'APLIKASI' && !preAplikasi) {
          return NextResponse.json({ message: 'Link prescreening tidak ditemukan.' }, { status: 404 });
        }
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          if (riwayat.sebelum.get(lamaran.id)?.tab !== 'LOLOS_CV') {
            throw new AksiLamaranError('Keadaan kandidat ini baru saja berubah. Muat ulang halaman, lalu ulangi.', 409);
          }
          if (pilihan.jalur === 'WA') {
            await putuskanPrescreeningWa({ lamaranId: lamaran.id, olehId: user.id }, tx);
          } else {
            await tinjauJawaban(
              {
                id: preAplikasi!.id,
                hasil: HasilTinjauanScreening.LANJUT,
                catatan: body.catatan?.trim() || null,
                olehId: user.id,
                satuKeputusan: true,
              },
              tx,
            );
          }
          await riwayat.catat({ keadaan: 'diputuskan', olehId: user.id });
        });
        const sesudah = await bacaTabSatuLamaran(lamaran.id);
        return NextResponse.json({ ok: true, tab: sesudah?.tab ?? null });
      }

      case 'CADANGAN': {
        // Cadangan di tahap MANA PUN (21 Oktober 2026). Tahapnya dibaca server,
        // bukan dikirim layar; tautan yang masih hidup tidak disentuh, jadi
        // "Batalkan cadangan" mengembalikan orangnya persis ke tempat semula.
        const posisiTab = await bacaTabSatuLamaran(lamaran.id);
        const boleh = bolehCadangan(posisiTab?.tab ?? 'BELUM_SCREENING');
        if (!boleh.boleh) return NextResponse.json({ message: boleh.sebab }, { status: 409 });
        const tahapCadangan = posisiTab?.tab ?? 'BELUM_SCREENING';
        const alasan = body.alasan?.trim() || null;
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          await jagaDariTab(tx, riwayat.sebelum);
          await tx.application.update({
            where: { id: lamaran.id },
            data: {
              status: ApplicationStatus.ON_HOLD,
              statusSebelumCadangan: lamaran.status,
              tahapCadangan,
              cadanganPada: new Date(),
              cadanganAlasan: alasan,
              handledById: user.id,
              handledAt: new Date(),
            },
          });
          await riwayat.catat({ keadaan: 'cadangan', olehId: user.id });
        });
        const batal: HasilPembatalan | null =
          tahapCadangan === 'INTERVIEW' && lamaran.testSessionId ? await batalkanKalenderPenilai(lamaran.testSessionId) : null;
        if (lamaran.testSessionId) {
          await prisma.reviewLog.create({
            data: {
              testSessionId: lamaran.testSessionId,
              reviewerId: user.id,
              action: ReviewAction.COMMENT,
              note:
                `Dicadangkan di tahap ${tabLamaranLabel[tahapCadangan].text}.` +
                (alasan ? ` Alasan: ${alasan.replace(/[.!?]+$/, '')}.` : '') +
                (batal ? catatanPembatalan(batal) : ''),
            },
          });
        }
        return NextResponse.json({ ok: true, tahapCadangan, pembatalan: batal });
      }

      case 'SUDAH_DICEK': {
        const pada = await tandaiSudahDicek(lamaran.id, user.id);
        return NextResponse.json({ ok: true, dicekPada: pada.toISOString() });
      }

      case 'TANDAI_GANDA': {
        const h = await tandaiGanda(lamaran.id, body.utamaId, user.id);
        return NextResponse.json({ ok: true, ...h });
      }

      case 'BATAL_GANDA': {
        await batalGanda(lamaran.id, user.id);
        return NextResponse.json({ ok: true });
      }

      case 'BATAL_CADANGAN': {
        /**
         * CADANGAN KEPUTUSAN PRESCREENING (H7b, 21 Oktober 2026 — temuan P9).
         * Kandidat yang dicadangkan dari keputusan prescreening (Tinjau jawaban,
         * atau data lama) tetap berstatus LOLOS_CV. Membatalkannya MENGOSONGKAN
         * keputusan itu: orangnya kembali
         * ke Lolos CV dan diputuskan ulang lewat alur biasa. Catatannya tidak
         * dihapus; jejak pembatalan ditulis di depannya.
         */
        /**
         * CADANGAN KEPUTUSAN SESI dari tahap tes ("Cadangkan" di Tinjau hasil /
         * massal, hiringDecision RESERVE) — 9i butir 6: ditarik kembali ke alur
         * gabung; keputusannya dikosongkan di `tarikKeAlurGabung()`.
         */
        if (lamaran.status === ApplicationStatus.LINKED && lamaran.testSessionId) {
          const posisiTab = await bacaTabSatuLamaran(lamaran.id);
          if (posisiTab?.tab !== 'CADANGAN') {
            return NextResponse.json({ message: 'Lamaran ini tidak sedang cadangan.' }, { status: 409 });
          }
          const ditarik = await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
            const t = await tarikKeAlurGabung(tx, { lamaranId: lamaran.id, olehId: user.id });
            await bersihkanCadanganSesi(tx, [lamaran.id]);
            await riwayat.catat({ keadaan: 'batal_cadangan', olehId: user.id });
            return t.ditarik;
          });
          // Tes teknis baru ada di link lama: layar membuka jendela kirim tes
          // teknis (keputusan pemilik 24 November 2026).
          return NextResponse.json({
            ok: true,
            kirimTesTeknis: ditarik && lamaran.testSessionId ? await sesiBisaDikirimiTesTeknis(lamaran.testSessionId) : false,
          });
        }
        if (lamaran.status !== ApplicationStatus.ON_HOLD) {
          const posisiTab = await bacaTabSatuLamaran(lamaran.id);
          const keputusan =
            posisiTab?.tab === 'CADANGAN' && !lamaran.testSessionId
              ? await prisma.screeningSubmission.findFirst({
                  where: {
                    applicationId: lamaran.id,
                    jenis: { in: [JenisTautan.PRESCREENING, JenisTautan.PRESCREENING_WA, JenisTautan.FORM] },
                  },
                  orderBy: { createdAt: 'desc' },
                  select: { id: true, hasilTinjauan: true, catatanTinjauan: true },
                })
              : null;
          if (!keputusan || keputusan.hasilTinjauan !== 'CADANGAN') {
            return NextResponse.json({ message: 'Lamaran ini tidak sedang cadangan.' }, { status: 409 });
          }
          const tanggal = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date());
          await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
            await tx.screeningSubmission.update({
              where: { id: keputusan.id },
              data: {
                hasilTinjauan: null,
                reviewedAt: null,
                reviewedById: null,
                catatanTinjauan:
                  `[Cadangan dibatalkan ${tanggal} oleh ${user.name ?? user.email}, diputuskan ulang] ` +
                  (keputusan.catatanTinjauan ?? ''),
              },
            });
            await riwayat.catat({ keadaan: 'batal_cadangan', olehId: user.id });
          });
          return NextResponse.json({ ok: true });
        }
        // ON_HOLD lama ("Pertimbangkan", tanpa status sebelumnya) kembali ke
        // NEW — sama dengan "Batalkan pertimbangkan" yang sudah ada.
        const ditarikUmum = await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          await tx.application.update({
            where: { id: lamaran.id },
            data: {
              status: lamaran.statusSebelumCadangan ?? ApplicationStatus.NEW,
              statusSebelumCadangan: null,
              tahapCadangan: null,
              cadanganPada: null,
              cadanganAlasan: null,
              handledById: user.id,
              handledAt: new Date(),
            },
          });
          // Dicadangkan dari tahap tes (9i butir 6): sesi lama lanjut dengan alur gabung.
          let t = false;
          if (lamaran.tahapCadangan === 'PSIKOTES' || lamaran.tahapCadangan === 'TES_TEKNIS') {
            t = (await tarikKeAlurGabung(tx, { lamaranId: lamaran.id, olehId: user.id })).ditarik;
          }
          await riwayat.catat({ keadaan: 'batal_cadangan', olehId: user.id });
          return t;
        });
        return NextResponse.json({
          ok: true,
          kirimTesTeknis:
            ditarikUmum && lamaran.testSessionId ? await sesiBisaDikirimiTesTeknis(lamaran.testSessionId) : false,
        });
      }

      case 'TAMBAH_TES_TEKNIS': {
        /**
         * Kandidat ALUR LAMA (sesi tanpa `alur`) yang sudah lolos psikotes di tab
         * "Tes teknis (alur lama)" tetapi belum pernah dikirimi tautan tes teknis.
         * Tautan `/s/` tes teknis tidak bisa diterbitkan lagi (9i Tahap 6), jadi tes
         * teknisnya ditambahkan ke link /t/ lama. Tanpa Cadangan, tanpa jejak
         * cadangan (keputusan pemilik 24 November 2026). Aturan tombolnya
         * `bolehTambahTesTeknis()` — dibaca ulang di sini, di bawah kunci baris.
         */
        if (!lamaran.testSessionId) {
          return NextResponse.json({ message: 'Kandidat ini belum punya link tes.' }, { status: 409 });
        }
        const sesiId = lamaran.testSessionId;
        const tarik = await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          const posisi = riwayat.sebelum.get(lamaran.id);
          const s = await tx.testSession.findUnique({
            where: { id: sesiId },
            select: { alur: true, attempts: { select: { status: true } } },
          });
          const adaUjian = await tx.screeningSubmission.count({
            where: { applicationId: lamaran.id, jenis: JenisTautan.UJIAN },
          });
          if (posisi?.tab === 'PSIKOTES') {
            // Langsung dari tab Psikotes (24 November 2026 sore): sesi lama di lowongan
            // bertes teknis, belum diputuskan, tidak ada psikotes yang sedang dikerjakan.
            // Kandidat tetap di tab Psikotes sesudahnya. Dibaca di bawah kunci baris.
            const pos = await bacaTabSatuLamaran(lamaran.id, new Date(), tx);
            if (!pos || adaUjian > 0 || !bolehTambahTesTeknisDiPsikotes(pos.lamaran, pos.tab, new Date())) {
              throw new AksiLamaranError(
                'Tes teknis tidak bisa ditambahkan untuk kandidat ini sekarang: link tesnya sudah ikut tes teknis, ' +
                  'masih ada psikotes yang sedang dikerjakan, belum ada psikotes yang selesai, sudah diputuskan, ' +
                  'atau lowongannya tanpa tes teknis.',
                409,
              );
            }
          } else {
            const boleh = bolehTambahTesTeknis({
              tab: posisi?.tab ?? '',
              adaSesi: Boolean(s),
              alurGabung: s?.alur === 'GABUNG',
              adaTautanUjian: adaUjian > 0,
              tesSelesai: s ? s.attempts.filter((a) => isAttemptFinished(a.status)).length : 0,
            });
            if (!boleh.boleh) throw new AksiLamaranError(boleh.sebab, 409);
          }
          const t = await tarikKeAlurGabung(tx, {
            lamaranId: lamaran.id,
            olehId: user.id,
            pembuka: 'Tes teknis ditambahkan ke link tes lama (kandidat alur lama yang sudah lolos psikotes). ',
          });
          if (!t.ditarik || !t.tesTeknis || t.tesTeknis.dijawab) {
            throw new AksiLamaranError(
              'Lowongan kandidat ini belum punya form tes teknis yang terbit. Pasang dulu di Rincian lowongan.',
              409,
            );
          }
          await riwayat.catat({ keadaan: 'link_terbit', olehId: user.id, testSessionId: sesiId });
          return t;
        });
        return NextResponse.json({
          ok: true,
          berlakuSampai: tarik.ditarik ? tarik.expiresAt : null,
          diperpanjang: tarik.ditarik ? tarik.diperpanjang : false,
        });
      }

      case 'MUNDUR': {
        if (lamaran.status === ApplicationStatus.IGNORED || lamaran.status === ApplicationStatus.MENGUNDURKAN_DIRI) {
          return NextResponse.json(
            { message: 'Lamaran ini sudah ditutup karena tidak lolos atau mengundurkan diri.' },
            { status: 409 },
          );
        }
        const posisiTab = await bacaTabSatuLamaran(lamaran.id);
        const tahapKeluar = posisiTab?.tab ?? 'BELUM_SCREENING';
        if (!(TAB_PERJALANAN as readonly string[]).includes(tahapKeluar) && tahapKeluar !== 'CADANGAN') {
          return NextResponse.json(
            { message: 'Kandidat ini sudah tidak sedang diproses.' },
            { status: 409 },
          );
        }
        // T065: penawaran yang sudah dikirim ditolak lewat "Kandidat menolak
        // tawaran" (route sesi), bukan Mengundurkan diri — aturan yang sama dengan menu.
        if (tahapKeluar === 'OFFERING' && lamaran.testSessionId) {
          const tawaran = await prisma.hiringProgress.findUnique({
            where: { testSessionId: lamaran.testSessionId },
            select: { offerStatus: true },
          });
          if (mundurLewatTolakTawaran(tahapKeluar, tawaran?.offerStatus ?? null)) {
            return NextResponse.json({ message: PESAN_MUNDUR_DI_OFFERING }, { status: 409 });
          }
        }
        // Alasan dropdown wajib (9h) — aturan yang sama dengan layar.
        const daftarMundur = await muatAlasan();
        const salahAlasan = periksaPilihAlasan(daftarMundur, 'MUNDUR', body.alasanKode, body.alasan);
        if (salahAlasan) return NextResponse.json({ message: salahAlasan }, { status: 400 });
        const alasanMundurTeks = teksAlasan(daftarMundur, 'MUNDUR', body.alasanKode, body.alasan);
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          await jagaDariTab(tx, riwayat.sebelum);
          await tx.application.update({
            where: { id: lamaran.id },
            data: {
              status: ApplicationStatus.MENGUNDURKAN_DIRI,
              statusSebelumMundur: lamaran.status,
              tahapKeluar,
              keluarPada: new Date(),
              keluarAlasan: alasanMundurTeks,
              alasanMundur: body.alasanKode,
              handledById: user.id,
              handledAt: new Date(),
            },
          });
          await riwayat.catat({ keadaan: 'mundur', olehId: user.id });
        });
        const batal: HasilPembatalan | null =
          tahapKeluar === 'INTERVIEW' && lamaran.testSessionId ? await batalkanKalenderPenilai(lamaran.testSessionId) : null;
        if (lamaran.testSessionId) {
          await prisma.reviewLog.create({
            data: {
              testSessionId: lamaran.testSessionId,
              reviewerId: user.id,
              action: ReviewAction.COMMENT,
              note:
                `Kandidat mengundurkan diri di tahap ${tabLamaranLabel[tahapKeluar].text}. Alasan: ${alasanMundurTeks}` +
                (batal ? catatanPembatalan(batal) : ''),
            },
          });
        }
        return NextResponse.json({ ok: true, tahapKeluar, pembatalan: batal });
      }

      case 'BATAL_MUNDUR': {
        if (lamaran.status !== ApplicationStatus.MENGUNDURKAN_DIRI) {
          return NextResponse.json({ message: 'Lamaran ini tidak sedang tercatat mengundurkan diri.' }, { status: 409 });
        }
        const batal = bolehBatalMundur(lamaran.tahapKeluar);
        if (!batal.boleh) return NextResponse.json({ message: batal.sebab }, { status: 409 });
        // Dikembalikan PERSIS ke status sebelumnya — tautan tidak pernah
        // disentuh saat mundur dicatat, jadi tabnya kembali dihitung dari jejak
        // yang sama.
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          await tx.application.update({
            where: { id: lamaran.id },
            data: {
              status: lamaran.statusSebelumMundur ?? (lamaran.testSessionId ? ApplicationStatus.LINKED : ApplicationStatus.LOLOS_CV),
              statusSebelumMundur: null,
              tahapKeluar: null,
              keluarPada: null,
              keluarAlasan: null,
              alasanMundur: null,
              handledById: user.id,
              handledAt: new Date(),
            },
          });
          await riwayat.catat({ keadaan: 'batal_mundur', olehId: user.id });
        });
        return NextResponse.json({ ok: true });
      }

      case 'BATAL_TOLAK_TAWARAN': {
        const salah = periksaAlasan(body.alasan);
        if (salah) return NextResponse.json({ message: salah.replace('Alasan perubahan', 'Alasan pembatalan') }, { status: 400 });
        if (lamaran.status !== ApplicationStatus.LINKED || !lamaran.testSessionId) {
          return NextResponse.json({ message: 'Kandidat ini tidak tercatat menolak penawaran.' }, { status: 409 });
        }
        // Keadaan penawaran & tab diperiksa ulang di bawah kunci baris lamaran.
        try {
          await batalTolakTawaran({ sessionId: lamaran.testSessionId, alasan: body.alasan, olehId: user.id });
        } catch (e) {
          if (e instanceof SessionActionError) return NextResponse.json({ message: e.message }, { status: 409 });
          throw e;
        }
        return NextResponse.json({ ok: true });
      }

      case 'LOLOS_CV': {
        // Isinya di `src/lib/lamaran-aksi.ts` — dipakai juga oleh formulir
        // "Input lamaran" yang bisa memasukkan kandidat langsung di tahap
        // psikotes. Dua salinan untuk satu langkah pasti menyimpang, dan yang
        // menyimpang di sini tidak memunculkan error.
        //
        // `note` diteruskan APA ADANYA, termasuk `undefined`: jendela yang
        // dibuka tanpa mengetik apa pun tidak sedang menghapus catatan yang
        // sudah tersimpan.
        await tandaiLolosCv({
          lamaranId: lamaran.id,
          olehId: user.id,
          note: body.note,
          positionId: body.positionId,
          telepon: body.telepon,
        });
        return NextResponse.json({ ok: true });
      }

      case 'TUNDA':
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          await tx.application.update({
            where: { id: lamaran.id },
            data: {
              status: ApplicationStatus.ON_HOLD,
              note: body.note || null,
              handledById: user.id,
              handledAt: new Date(),
            },
          });
          await riwayat.catat({ keadaan: 'cadangan', olehId: user.id });
        });
        return NextResponse.json({ ok: true });

      case 'SUNTING': {
        const masalah = periksaSunting(
          {
            applicantName: body.applicantName,
            applicantEmail: body.applicantEmail,
            phone: body.phone,
            positionId: body.positionId,
            source: body.source,
            sourceLain: body.sourceLain,
            sourceUrl: body.sourceUrl,
            receivedAt: body.receivedAt,
            note: body.note,
          },
          new Date(),
        );
        // Layar memakai pemeriksa yang SAMA, tapi layar bukan yang menjaga:
        // panggilan langsung ke API tidak melewati kotak isian mana pun.
        if (masalah.length > 0) {
          return NextResponse.json({ message: masalah.join(' ') }, { status: 400 });
        }

        /**
         * Tanggalnya mempertahankan JAM yang sudah tersimpan.
         *
         * `tanggalWibJamSimpan()` mengambil jam dindingnya dari argumen kedua —
         * di sini baris lamanya sendiri, bukan jam sekarang. Untuk lamaran
         * EMAIL jam itu waktu sungguhan dari pesannya; membetulkan tanggal yang
         * salah ketik tidak boleh ikut membuang jamnya.
         */
        const tanggalBaru =
          tanggalWibJamSimpan(body.receivedAt.trim(), lamaran.receivedAt) ?? lamaran.receivedAt;

        /**
         * Lamaran yang DITARIK DARI MAILBOX tetap bersumber EMAIL (29 Oktober
         * 2026). Dulu kotak sumber di formulir — yang tidak punya pilihan Email —
         * menimpanya jadi Referensi: CV-nya berhenti bisa dibuka, dan "Tarik
         * email" berikutnya membuat lamaran KEMBAR dari pesan yang sama (kuncinya
         * EMAIL + Message-ID). Pilihan sumber dari layar diabaikan untuk mereka.
         * Yang terlanjur tertimpa ikut pulih saat disunting lagi — kecuali
         * kembarannya sudah ada (kunci unik), yang diselesaikan orang.
         */
        const dariMailbox = lamaran.source === ApplicationSource.EMAIL || lamaran.imapUid !== null;
        let sumberBaru = body.source as ApplicationSource;
        if (dariMailbox) {
          const kembar =
            lamaran.source !== ApplicationSource.EMAIL && lamaran.externalId
              ? await prisma.application.count({
                  where: { source: ApplicationSource.EMAIL, externalId: lamaran.externalId, id: { not: lamaran.id } },
                })
              : 0;
          sumberBaru = kembar > 0 ? lamaran.source : ApplicationSource.EMAIL;
        }

        const posisiLama = lamaran.positionId
          ? ((await prisma.position.findUnique({
              where: { id: lamaran.positionId },
              select: { name: true },
            })) ?? null)
          : null;
        const posisiBaru = body.positionId
          ? ((await prisma.position.findUnique({
              where: { id: body.positionId },
              select: { name: true },
            })) ?? null)
          : null;
        if (body.positionId && !posisiBaru) {
          return NextResponse.json({ message: 'Lowongannya tidak ditemukan.' }, { status: 400 });
        }

        const tglTeks = (d: Date) =>
          new Intl.DateTimeFormat('id-ID', {
            dateStyle: 'medium',
            timeZone: 'Asia/Jakarta',
          }).format(d);

        const perubahan = ringkasPerubahan(
          {
            applicantName: lamaran.applicantName,
            applicantEmail: lamaran.applicantEmail,
            phone: lamaran.phone,
            posisiLama: posisiLama?.name ?? null,
            source: lamaran.source,
            sourceLain: lamaran.sourceLain,
            sourceUrl: lamaran.sourceUrl,
            receivedAt: tglTeks(lamaran.receivedAt),
            note: lamaran.note,
          },
          {
            applicantName: body.applicantName.trim(),
            applicantEmail: body.applicantEmail.trim(),
            phone: body.phone.trim(),
            posisiBaru: posisiBaru?.name ?? null,
            source: sumberBaru,
            sourceLain: sumberBaru === 'LAINNYA' ? body.sourceLain.trim() : '',
            sourceUrl: body.sourceUrl.trim(),
            receivedAt: tglTeks(tanggalBaru),
            note: body.note.trim(),
          },
        );

        const emailBerubah =
          lamaran.applicantEmail.trim().toLowerCase() !== body.applicantEmail.trim().toLowerCase();
        const posisiBerubah = (lamaran.positionId ?? null) !== body.positionId;

        /**
         * F1/F2 (audit 18 November 2026). Surat ke kandidat yang sudah mengisi
         * formulir data diri berangkat ke `Candidate.email` (`emailKandidat()`),
         * bukan ke alamat lamaran. Dulu "Ubah data" tidak menyentuh kolom itu,
         * sementara riwayatnya menulis "alamat tujuan surat ikut dibetulkan".
         * Sekarang HRD memilih: "Pakai alamat ini juga untuk surat" ikut menulis
         * `Candidate.email` (tercatat lama → baru); tanpa itu layar dan riwayat
         * mengatakan ke mana surat tetap berangkat.
         */
        const emailBaru = body.applicantEmail.trim().toLowerCase();
        const sesiFormulir = lamaran.testSessionId
          ? await prisma.testSession.findUnique({
              where: { id: lamaran.testSessionId },
              select: { candidateId: true, candidate: { select: { email: true } } },
            })
          : null;
        const emailFormulir = sesiFormulir?.candidate?.email?.trim() || null;
        const formulirBeda = Boolean(emailFormulir && emailFormulir.toLowerCase() !== emailBaru);
        const gantiSurat = Boolean(body.pakaiUntukSurat && formulirBeda && sesiFormulir?.candidateId);

        // Riwayat tahap (M2a): lowongan yang dibetulkan bisa memindahkan
        // kandidat tanpa jejak ke tab lain (paket lowongan baru). Dicatat hanya
        // kalau tab atau keadaan barisnya memang berubah.
        await denganRiwayat({ lamaranId: lamaran.id }, async (tx, riwayat) => {
          if (gantiSurat) {
            await tx.candidate.update({ where: { id: sesiFormulir!.candidateId! }, data: { email: emailBaru } });
          }
          await tx.application.update({
            where: { id: lamaran.id },
            data: {
              applicantName: body.applicantName.trim() || null,
              // HRD sudah melihat namanya — tanda "cek nama" padam (26 Oktober 2026).
              namaDicekPada: new Date(),
              applicantEmail: body.applicantEmail.trim().toLowerCase(),
              phone: body.phone.trim() || null,
              positionId: body.positionId,
              source: sumberBaru,
              sourceLain: sumberBaru === 'LAINNYA' ? body.sourceLain.trim() : null,
              sourceUrl: body.sourceUrl.trim() || null,
              receivedAt: tanggalBaru,
              note: body.note.trim() || null,
              handledById: user.id,
              handledAt: new Date(),
            },
          });

          /**
           * SESI TES ikut dibetulkan alamatnya — kalau ada, dan kalau berubah.
           *
           * Ini menyimpang dari aturan "`invitedEmail` TIDAK ditimpa", dan
           * menyimpangnya beralasan. Aturan itu dibuat untuk kandidat yang
           * membetulkan alamatnya sendiri di formulir data diri: di sana
           * `invitedEmail` mencatat ke mana undangan DULU dikirim — kejadian
           * sungguhan yang menjawab "kok dia tidak pernah menerima linknya".
           *
           * Di sini yang dibetulkan SALAH KETIK HRD. Alamat yang tersimpan bukan
           * catatan pengiriman yang berhasil, melainkan catatan alamat yang tidak
           * pernah ada — dan membiarkannya berarti surat penolakan serta undangan
           * interview berikutnya ikut berangkat ke sana, karena `emailKandidat()`
           * membaca `invitedEmail` selama kandidat belum mengisi formulirnya.
           * Membetulkan satu kolom lalu membiarkan surat tetap salah alamat
           * bukan perbaikan.
           *
           * Alamat lamanya TIDAK hilang: ia tercatat di `review_logs` di bawah,
           * lengkap dengan alamat baru dan siapa yang mengubahnya. Itu tempat
           * yang benar untuk jejak, dan tidak bisa ditimpa penyuntingan berikutnya.
           */
          /**
           * LOWONGAN pada sesinya ikut dibetulkan — alasannya sama dengan email.
           *
           * `TestSession.positionId` bukan salinan yang boleh ketinggalan: ia yang
           * dipakai menghitung corong per lowongan. Kalau lamarannya sudah pindah
           * ke lowongan yang benar sementara sesinya tinggal di lowongan lama,
           * satu kandidat terhitung di dua tempat sekaligus — dan tidak ada layar
           * yang bisa menerangkan selisihnya.
           *
           * Yang TIDAK ikut berubah: paket tesnya. `test_attempts` sudah terbentuk
           * saat link dibuat, dan kandidat yang sudah mulai mengerjakan tidak
           * boleh menemukan daftar tes yang berbeda. Menyesuaikannya pintu
           * tersendiri — Ubah tes (aksi `SESUAIKAN_TES`, menu ⋯ tab Psikotes, khusus admin) — yang memang memeriksa
           * dulu apakah ada tes yang sudah disentuh.
           */
          if ((emailBerubah || posisiBerubah) && lamaran.testSessionId) {
            await tx.testSession.update({
              where: { id: lamaran.testSessionId },
              data: {
                ...(emailBerubah ? { invitedEmail: body.applicantEmail.trim().toLowerCase() } : {}),
                ...(posisiBerubah ? { positionId: body.positionId } : {}),
              },
            });
          }
          await riwayat.catat({
            keadaan: 'pemetaan_berubah',
            olehId: user.id,
            testSessionId: lamaran.testSessionId,
            hanyaJikaBerubah: true,
          });
        });

        /**
         * Dicatat WALAU tidak ada yang berubah.
         *
         * Membuka formulir lalu menyimpannya tanpa mengubah apa pun tetap
         * kejadian: seseorang memeriksa data orang ini pada tanggal itu.
         * `ReviewAction.COMMENT` dipakai apa adanya — seluruh aksi di aplikasi
         * ini dibedakan lewat teks `note`, bukan lewat nilai enum baru.
         */
        await prisma.reviewLog.create({
          data: {
            testSessionId: lamaran.testSessionId,
            testResultId: null,
            reviewerId: user.id,
            action: ReviewAction.COMMENT,
            note:
              catatanSunting(perubahan) +
              (gantiSurat
                ? ` Alamat surat diganti dari ${emailFormulir} ke ${emailBaru}.`
                : formulirBeda && emailBerubah
                  ? ` Alamat lamaran diubah ke ${emailBaru}. Surat tetap ke alamat dari formulir kandidat: ${emailFormulir}.`
                  : emailBerubah && lamaran.testSessionId
                    ? ' Alamat tujuan surat berikutnya ikut dibetulkan pada sesi tesnya.'
                    : ''),
          },
        });

        /**
         * `tesPerluDisesuaikan` dikembalikan supaya LAYAR bisa mengatakannya
         * seketika. Tanpa itu, HRD membetulkan lowongannya lalu mengira
         * selesai — dan kandidatnya mengerjakan paket tes lowongan yang lain,
         * tanpa satu pun tanda di mana pun.
         */
        return NextResponse.json({
          ok: true,
          perubahan,
          tesPerluDisesuaikan: posisiBerubah && Boolean(lamaran.testSessionId),
          // F1: surat tetap ke alamat formulir — layar menyebutnya.
          kabarSurat:
            formulirBeda && !gantiSurat ? `Surat tetap dikirim ke alamat dari formulir kandidat: ${emailFormulir}.` : null,
          alamatSuratDiganti: gantiSurat,
        });
      }

      case 'BUKA_LAGI':
        // "Buka lagi" lamaran sudah dibuang (9i): Tidak lolos final di semua tahap.
        // Aksi `BUKA_LAGI` tinggal menjawab 409 — pemanggil lama mendapat penolakan
        // yang terbaca, bukan "Data tidak valid"; tidak ada yang diubah.
        return NextResponse.json(
          { message: 'Keputusan Tidak lolos sudah final dan tidak bisa dibuka lagi.' },
          { status: 409 },
        );

      case 'INTERVIEW_LANGSUNG': {
        const mulai = bacaWaktuWib(body.mulai);
        if (!mulai) {
          return NextResponse.json({ message: 'Tanggal atau jam interview tidak terbaca.' }, { status: 400 });
        }
        // Jam lampau (review HRD #2) — aturan yang sama dengan route sesi.
        const cekJam = periksaJamInterview({ mulai, sekarang: new Date(), kabar: body.kabar, diterima: lamaran.receivedAt });
        if (!cekJam.ok) return NextResponse.json({ message: cekJam.sebab }, { status: 400 });
        if (jamLampau(mulai, new Date()) && body.formLewat === 'EMAIL') {
          return NextResponse.json({ message: PESAN_LAMPAU_TANPA_EMAIL }, { status: 400 });
        }
        // Keterangan "dikabari di luar aplikasi" BOLEH kosong (keputusan pemilik
        // 20 November 2026, B2). Yang kosong tetap meninggalkan jejak bahwa
        // kandidat dinyatakan sudah tahu — riwayatnya berbunyi "(tanpa keterangan)".
        let lokasiLangsung = body.lokasi?.trim() || null;
        if (body.jenis) {
          const tempat = periksaTempat(body.jenis, body.lokasi ?? '');
          if (!tempat.ok) return NextResponse.json({ message: tempat.sebab }, { status: 400 });
          lokasiLangsung = tempat.lokasi;
        }
        const emailKandidatLangsung =
          body.kabar === 'EMAIL' || (body.kabar === 'LUAR' && body.formLewat === 'EMAIL');
        const hasil = await jadwalkanInterviewLangsung({
          simpanSaja: body.kabar === 'SIMPAN',
          formSelaluIkut: body.kabar === 'EMAIL' || body.kabar === 'WHATSAPP' || body.kabar === 'LUAR',
          keteranganLuar: body.kabar === 'LUAR' ? body.keteranganLuar || '(tanpa keterangan)' : null,
          lamaranId: lamaran.id,
          olehId: user.id,
          mulai,
          menit: body.menit,
          lokasi: lokasiLangsung,
          jenis: body.jenis,
          pewawancara: body.pewawancara?.trim() || null,
          catatan: body.catatan?.trim() || null,
          userIds: body.userIds,
          tamu: body.tamu,
          kirimEmailKandidat: body.kabar ? emailKandidatLangsung : body.kirimEmailKandidat,
          sertakanForm: body.sertakanForm,
          formValidForDays: body.formValidForDays,
          telepon: body.telepon,
          // Sudah lolos `periksaJamInterview()` di atas: lampau hanya dengan kabar LUAR.
          bolehLampau: body.kabar === 'LUAR',
        });
        // Saluran LUAR (B4) — sesudah pengiriman formulir, sama dengan route sesi.
        if (body.kabar === 'LUAR') await catatSaluranUndangan(hasil.sessionId, 'LUAR');
        // Antrean WhatsApp interview disimpan di server (keputusan 5 November 2026).
        const lewatWa = body.kabar === 'WHATSAPP' || (body.kabar === 'LUAR' && body.formLewat !== 'EMAIL');
        const antrean = lewatWa ? await siapkanAntreanInterview(hasil.sessionId, user.id) : null;
        return NextResponse.json({ ok: true, ...hasil, antrean });
      }
    }
  } catch (error) {
    /**
     * Kesalahan yang membawa kode statusnya sendiri diteruskan apa adanya.
     *
     * Tanpa ini, "sudah pernah dibuatkan link" — yang dulu 409 — ikut jatuh jadi
     * 400 saat isinya dipindahkan ke `lamaran-aksi.ts`, dan layar kehilangan
     * cara membedakan "ulangi setelah dibetulkan" dari "jangan diulang, orangnya
     * sudah punya". Yang kedua itu yang berbahaya: mengulanginya membuat sesi
     * kedua untuk satu orang.
     */
    if (error instanceof AksiLamaranError || error instanceof PrescreeningWaError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    // Keputusan atas jawaban prescreening (Pindahkan / Tidak lolos mode aplikasi):
    // satu keputusan per tautan, belum dijawab — 409 beserta kalimatnya.
    if (error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    if (error instanceof KirimanError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // Riwayat tahap gagal ditulis — aksinya sudah dibatalkan bersama transaksinya.
    if (error instanceof RiwayatGagalError) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}
