import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GALAT_SERVER, PESAN_SESI_HABIS, PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { JenisSurat, JenisTautan, Prisma, StatusKiriman } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { bolehUbahTemplate, PESAN_TEMPLATE_HANYA_ADMIN } from '@/lib/hak-template';
import { muatSatu } from '@/lib/pengaturan-db';
import { sebutanPosisi, tolakTesMati } from '@/lib/lowongan';
import { bacaNomor } from '@/lib/whatsapp';
import { namaUntukKandidat, sebutanTesHrd } from '@/lib/nama-tes';
import { paketScreening, pisahPaket, ringkasSemuaLowongan } from '@/lib/screening-paket';
import { cariHasilLama } from '@/lib/hasil-rujukan';
import { paketLowongan, tesBisaDikirim } from '@/lib/posisi';
import { jumlahPenerimaLink } from '@/lib/kunci-paket-db';
import { isiTesLowongan, isiTesSesi } from '@/lib/isi-tes-db';
import { terbitkanTautan } from '@/lib/screening-link';
import { ScreeningError } from '@/lib/screening-store';
import { kirimTautanScreening, kirimUndanganTest } from '@/lib/mailer';
import { rebuildCandidateLink } from '@/lib/candidate-token';
import { sesiBisaDikirimiTesTeknis } from '@/lib/undangan-tes-teknis';
import { catatKirim } from '@/lib/pengiriman';
import { AksiLamaranError, terbitkanLinkTes } from '@/lib/lamaran-aksi';
import { tandaiLinkBaruSampai, tesTerbukaSesi } from '@/lib/sessions';
import { bacaTabSatuLamaran } from '@/lib/hitung-tab';
import { bolehKirimPsikotes, PESAN_TAUTAN_TEKNIS_LAMA, punyaTautanTeknisLama, type PaketTahap } from '@/lib/tahap';
import { emailKandidat, nomorKandidat } from '@/lib/profil-kandidat';
import {
  antreanTersimpan,
  aturAktifVersi,
  hapusVersi,
  salinVersi,
  versiWaAktif,
  versiWaDipakai,
  catatKiriman,
  KirimanError,
  hapusTemplateLowongan,
  namaTesDb,
  jatahEmailHabis,
  periksaSebelumDibuka,
  sidikSaatIni,
  simpanTemplate,
  statusKirimSejak,
  tautanAntrean,
  tulisDibuka,
  statusDariHasil,
  templateUntuk,
  TAHAP_LINK_BARU,
  TAHAP_KIRIM_ULANG,
} from '@/lib/kiriman';
import { isiTemplateKiriman, periksaTemplateKiriman } from '@/lib/template-kiriman';
import { denganRiwayatLowongan } from '@/lib/riwayat-tahap';
import { catatInterviewDibuka, pesanInterviewWa } from '@/lib/antrean-interview';
import { nomorSamaUntuk } from '@/lib/nomor-sama-db';
import {
  bahanPesanWa,
  catatDisiapkanWa,
  catatWaDibuka,
  halanganKirimAplikasi,
  halanganKirimWa,
  pesanWaUntuk,
  PrescreeningWaError,
} from '@/lib/prescreening-wa';

export const dynamic = 'force-dynamic';
// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

/**
 * Jendela kirim — prescreening, link psikotes, dan kabar penolakan
 * (20 Oktober 2026, keputusan HRD bagian 6).
 *
 * Enam tindakan, dan hanya satu yang benar-benar mengirim:
 *
 *   SIAPKAN    baca saja — kandidat, isi tautan per lowongan, template
 *   TEMPLATE   simpan template — umum (psikotes, penolakan) atau milik satu
 *              lowongan (prescreening), menurut `cakupanTemplate()`. Dipakai
 *              halaman Template pesan DAN jendela kirim
 *   HAPUS_TEMPLATE  buang template prescreening WhatsApp satu lowongan
 *   KIRIM      SATU kandidat: terbitkan tautannya, lalu email atau siapkan WA
 *   DIBUKA_WA  catat bahwa HRD membuka WhatsApp (BUKAN "terkirim")
 *   ANTREAN    baca saja — antrean WhatsApp akun ini yang belum selesai, TANPA
 *              tautan, untuk dilanjutkan setelah halaman dimuat ulang
 *   TAUTAN_WA  tautan + teks SATU butir antrean itu, disusun ulang (bukan
 *              diterbitkan baru); link tes dicatat di review_logs
 *
 * KIRIM sengaja satu kandidat per permintaan, dipanggil berurutan dari layar —
 * aturan yang sama dengan tindakan massal lain: kegagalan disebut namanya, dan
 * tidak ada satu permintaan yang melewati batas umur function.
 */

// UJIAN (24 November 2026): undangan TES TEKNIS untuk sesi gabung yang psikotesnya
// sudah selesai — link /t/ lama, template "Tes teknis". Lihat `undangan-tes-teknis.ts`.
const JENIS = z.enum(['PRESCREENING', 'PSIKOTES', 'PENOLAKAN', 'PRESCREENING_WA', 'UJIAN']);
const SALURAN = z.enum(['EMAIL', 'WHATSAPP']);

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('SIAPKAN'),
    jenis: JENIS,
    tahap: z.string().max(40).nullish(),
    lamaranIds: z.array(z.string().min(1).max(60)).min(1).max(200),
    /**
     * Link psikotes BARU untuk sesi yang SUDAH ADA — sesudah link diganti lewat
     * Ganti link / Buat link baru (aksi `GANTI_LINK` / `RELINK`) (keputusan HRD 21 Oktober 2026). Hanya untuk `PSIKOTES`. Kebalikan jalur
     * biasa: di sini sesi WAJIB ada, dan tidak ada yang diterbitkan — linknya
     * disusun ulang dari token yang berlaku.
     */
    ulang: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('TEMPLATE'),
    // + undangan interview versi EMAIL (26 Oktober 2026) — hanya disimpan di
    // sini; pengirimnya jalur jadwal interview, bukan aksi KIRIM.
    jenis: z.enum(['PRESCREENING', 'PSIKOTES', 'PENOLAKAN', 'PRESCREENING_WA', 'UNDANGAN_INTERVIEW', 'UJIAN']),
    saluran: SALURAN,
    /** Diterima untuk pemanggil lama, tidak dipakai — penolakan satu bunyi di tahap mana pun. */
    tahap: z.string().max(40).nullish(),
    /** Kosong = template umum. Aturannya di `simpanTemplate()`. */
    positionId: z.string().min(1).max(60).nullish(),
    perihal: z.string().max(300).nullish(),
    isi: z.string().max(9000),
    /** WhatsApp berversi: sunting versi ini / tambah versi baru. Lihat `simpanTemplate()`. */
    templateId: z.string().min(1).max(60).nullish(),
    baru: z.boolean().optional(),
    /** Judul versi; tidak disebut = tidak disentuh. */
    judul: z.string().max(60).nullish(),
  }),
  z.object({
    action: z.literal('HAPUS_TEMPLATE'),
    jenis: z.literal('PRESCREENING_WA'),
    positionId: z.string().min(1).max(60),
  }),
  /** Versi WhatsApp (27 Oktober 2026): nyalakan/matikan dalam rotasi. */
  z.object({ action: z.literal('VERSI_AKTIF'), templateId: z.string().min(1).max(60), aktif: z.boolean() }),
  z.object({ action: z.literal('HAPUS_VERSI'), templateId: z.string().min(1).max(60) }),
  /** Prescreening WA: salin versi lowongan lain ke lowongan ini — masuk NONAKTIF. */
  z.object({
    action: z.literal('SALIN_VERSI'),
    dariPositionId: z.string().min(1).max(60),
    kePositionId: z.string().min(1).max(60),
    ids: z.array(z.string().min(1).max(60)).min(1).max(10),
  }),
  z.object({
    action: z.literal('KIRIM'),
    jenis: z.enum(['PRESCREENING', 'PSIKOTES', 'PRESCREENING_WA', 'UJIAN']),
    lamaranId: z.string().min(1).max(60),
    saluran: SALURAN,
    /** Tanpa = Pengaturan → Batas waktu (PSIKOTES: `linkTes`; lainnya: `linkAplikasi`). */
    validForDays: z.number().int().min(1).max(90).optional(),
    perihal: z.string().max(300).nullish(),
    /** Teks BERPENANDA — {{nama}}, {{posisi}}, {{tenggat}} diisi server, {{link}} tetap. */
    isi: z.string().max(9000),
    /** Lihat `SIAPKAN.ulang`. */
    ulang: z.boolean().optional(),
    /**
     * Bersama `ulang`: kirim ULANG link yang SAMA (jendela "Link tes", 27 Nov 2026),
     * bukan link baru sesudah Ganti link / Buat link baru. Jalurnya sama; yang berbeda cuma
     * penanda catatannya (TAHAP_KIRIM_ULANG).
     */
    sama: z.boolean().optional(),
    /** Versi WhatsApp yang dipakai kandidat ini (rotasi atau pilihan HRD) — dicatat. */
    templateId: z.string().min(1).max(60).nullish(),
    /**
     * Tes psikotes disusun khusus untuk kandidat ini (12 November 2026) — hanya
     * link psikotes PERTAMA. Kosong/tidak disebut = paket lowongan.
     */
    tesKhusus: z.array(z.string().min(1).max(40)).max(10).nullish(),
    /** "Pakai hasil psikotes [tgl]" (R-04, 27 Nov 2026) — sesi lamaran lama yang hasilnya dirujuk. */
    hasilLamaSesiId: z.string().min(1).max(60).nullish(),
  }),
  /**
   * Sejak H7b (21 Oktober 2026) DIBUKA_WA merujuk BUTIR antrean lewat id-nya —
   * isi, nomor, dan jenisnya dibaca dari baris DISIAPKAN_WA, bukan dari
   * browser. Bentuk lama (lamaranId + isi) ditolak: tab yang dibuka sebelum
   * deploy harus dimuat ulang, karena bentuk itu yang membuat pesan dobel.
   */
  z.object({
    action: z.literal('DIBUKA_WA'),
    kirimanId: z.string().min(1).max(60),
    /** Prescreening WhatsApp: judul template pesan yang benar-benar dibuka. */
    judul: z.string().max(300).nullish(),
  }),
  z.object({
    action: z.literal('ANTREAN'),
    /** Id butir yang sedang dipegang layar — yang gugur disebut alasannya. */
    kenal: z.array(z.string().min(1).max(60)).max(500).optional(),
  }),
  /** Baca saja — siapa yang sudah diproses sejak pengiriman terputus (S5). */
  z.object({
    action: z.literal('STATUS_KIRIM'),
    jenis: JENIS,
    lamaranIds: z.array(z.string().min(1).max(60)).min(1).max(200),
    sejak: z.string().datetime(),
  }),
  z.object({ action: z.literal('TAUTAN_WA'), kirimanId: z.string().min(1).max(60) }),
  /**
   * Template Undangan psikotes untuk formulir Input lamaran (27 Oktober 2026) —
   * baca saja: email (template umum, atau naskah bawaan) dan versi WhatsApp aktif.
   */
  z.object({ action: z.literal('TEMPLATE_PSIKOTES'), jenis: z.enum(['PSIKOTES', 'UJIAN']).default('PSIKOTES') }),
]);

const fmtTenggat = (d: Date) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' }).format(d);

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: PESAN_GAGAL_MENYIMPAN }, { status: 400 });
  const body = parsed.data;

  /**
   * Hak ubah template (putaran 3, keputusan #10): HRD biasa hanya prescreening.
   * Dijaga DI SINI, sebelum apa pun ditulis — termasuk "Perbarui template …" dari
   * jendela kirim, yang memanggil aksi TEMPLATE yang sama.
   */
  const tolakTemplate = (jenis: string) =>
    bolehUbahTemplate(user.role, jenis) ? null : NextResponse.json({ message: PESAN_TEMPLATE_HANYA_ADMIN }, { status: 403 });

  try {
    switch (body.action) {
      case 'SIAPKAN':
        return NextResponse.json({
          ok: true,
          ...(await siapkan(body.jenis, body.tahap ?? null, body.lamaranIds, body.ulang === true, user.role === 'ADMIN')),
        });

      case 'TEMPLATE': {
        const ditolak = tolakTemplate(body.jenis);
        if (ditolak) return ditolak;
        const isiTemplate = {
          jenis: body.jenis,
          saluran: body.saluran,
          positionId: body.positionId ?? null,
          perihal: body.perihal ?? null,
          isi: body.isi,
          olehId: user.id,
          templateId: body.templateId ?? null,
          baru: body.baru === true,
          ...(body.judul !== undefined ? { judul: body.judul } : {}),
        };
        // Riwayat tahap (M2a): template prescreening WA per lowongan menentukan
        // apakah lowongan memakai prescreening — kandidat tanpa jejak bisa pindah
        // tab. Template umum tidak memindahkan siapa pun.
        const { peringatan, id } = isiTemplate.positionId
          ? await denganRiwayatLowongan([isiTemplate.positionId], user.id, (tx) => simpanTemplate(isiTemplate, tx))
          : await simpanTemplate(isiTemplate);
        return NextResponse.json({ ok: true, peringatan, id });
      }

      case 'HAPUS_TEMPLATE': {
        const ditolak = tolakTemplate(body.jenis);
        if (ditolak) return ditolak;
        await denganRiwayatLowongan([body.positionId], user.id, (tx) =>
          hapusTemplateLowongan({ jenis: body.jenis, saluran: 'WHATSAPP', positionId: body.positionId }, tx),
        );
        return NextResponse.json({ ok: true });
      }

      case 'VERSI_AKTIF':
      case 'HAPUS_VERSI': {
        // Versi prescreening WA milik lowongan: versi aktif terakhir yang mati
        // atau terhapus bisa membuat lowongan berhenti memakai prescreening —
        // dicatat lewat riwayat tahap, sama dengan HAPUS_TEMPLATE.
        const v = await prisma.templateKiriman.findUnique({
          where: { id: body.templateId },
          select: { positionId: true, jenis: true },
        });
        if (!v) throw new KirimanError('Versi template ini tidak ditemukan. Muat ulang halaman.');
        // Jenisnya dibaca dari BARIS-nya, bukan dari permintaan.
        const ditolak = tolakTemplate(v.jenis);
        if (ditolak) return ditolak;
        const jalankan = (tx?: Prisma.TransactionClient) =>
          body.action === 'VERSI_AKTIF'
            ? aturAktifVersi(body.templateId, body.aktif, user.id, tx)
            : hapusVersi(body.templateId, tx).then(() => ({ peringatan: [] as string[] }));
        const { peringatan } = v.positionId
          ? await denganRiwayatLowongan([v.positionId], user.id, (tx) => jalankan(tx))
          : await jalankan();
        return NextResponse.json({ ok: true, peringatan });
      }

      case 'SALIN_VERSI': {
        // Selalu prescreening WA (`salinVersi()` hanya membaca jenis itu) — diperiksa
        // dengan aturan yang sama supaya jenis baru yang suatu hari bisa disalin ikut terjaga.
        const ditolak = tolakTemplate('PRESCREENING_WA');
        if (ditolak) return ditolak;
        // Salinan masuk nonaktif, jadi tidak ada kandidat yang berpindah tab.
        return NextResponse.json({ ok: true, ...(await salinVersi({ ...body, olehId: user.id })) });
      }

      case 'DIBUKA_WA': {
        // Diperiksa ulang lebih dulu (kandidat bisa ditolak, atau butirnya dibuka
        // HRD lain, sejak "Siapkan pesan"); 409 beserta alasannya kalau tidak
        // layak. Kegagalan menulis TIDAK ditelan — layar baru menulis "Dibuka"
        // setelah jawaban ini berhasil (H7b, temuan S2).
        const { butir, sudahAda } = await periksaSebelumDibuka(body.kirimanId, user.id);
        if (sudahAda) return NextResponse.json({ ok: true, pada: sudahAda.toISOString() });
        // Prescreening WhatsApp: yang dicatat hanya jam & judul template —
        // teks pesannya TIDAK disimpan (keputusan HRD 20 Oktober 2026, siang).
        const pada =
          butir.jenis === 'PRESCREENING_WA'
            ? await catatWaDibuka({
                lamaranId: butir.applicationId,
                tujuan: butir.tujuan ?? '',
                judul: body.judul ?? butir.judulTemplate ?? 'Prescreening WA',
                olehId: user.id,
              })
            : await tulisDibuka({ ...butir, judulTemplate: body.judul ?? butir.judulTemplate }, user.id);
        if (butir.jenis === 'UNDANGAN_INTERVIEW' && butir.testSessionId) {
          await catatInterviewDibuka({
            sessionId: butir.testSessionId,
            olehId: user.id,
            nomor: butir.tujuan ?? '—',
            judul: body.judul ?? 'Undangan interview',
          });
        }
        return NextResponse.json({ ok: true, pada: pada.toISOString() });
      }

      case 'KIRIM':
        return NextResponse.json({ ok: true, ...(await kirimSatu(body, user.id)) });

      case 'ANTREAN': {
        const a = await antreanTersimpan(user.id, body.kenal ?? []);
        // T05: tanda "Nomor sama" untuk butir yang barisnya mungkin tidak sedang termuat di halaman.
        return NextResponse.json({ ok: true, ...a, nomorSama: await nomorSamaUntuk(a.butir.map((b) => b.lamaranId)) });
      }

      case 'STATUS_KIRIM': {
        // Penandaan tidak lolos bisa tanpa kabar sama sekali ("Tidak dikabari"),
        // jadi untuk PENOLAKAN yang dibaca TAB kandidatnya, bukan baris kiriman.
        if (body.jenis === 'PENOLAKAN') {
          const diproses: string[] = [];
          for (const id of body.lamaranIds) {
            if ((await bacaTabSatuLamaran(id))?.tab === 'TIDAK_LOLOS') diproses.push(id);
          }
          return NextResponse.json({ ok: true, diproses });
        }
        const status = await statusKirimSejak({
          jenis: body.jenis,
          lamaranIds: body.lamaranIds,
          sejak: new Date(body.sejak),
        });
        return NextResponse.json({ ok: true, diproses: Object.keys(status) });
      }

      case 'TAUTAN_WA': {
        const t = await tautanAntrean(body.kirimanId, user.id);
        if (t.interviewWa) {
          // Undangan interview: disusun dari jadwal & template yang berlaku sekarang.
          const pesan = await pesanInterviewWa(t.interviewWa.sesiId, user.id);
          return NextResponse.json({ ok: true, e164: t.e164, tampil: t.tampil, teks: pesan.teks, judul: pesan.judul });
        }
        if (t.prescreeningWa) {
          // Teksnya tidak pernah disimpan — disusun ulang dari template lowongan
          // yang berlaku sekarang.
          const h = await halanganKirimWa(t.prescreeningWa.lamaranId);
          if (h) throw new PrescreeningWaError(h);
          // Versi yang tercatat di butirnya — bukan rotasi baru.
          const pesan = await pesanWaUntuk(t.prescreeningWa.lamaranId, null, t.prescreeningWa.templateId);
          return NextResponse.json({ ok: true, e164: pesan.e164, tampil: pesan.tampil, teks: pesan.teks, judul: pesan.judul });
        }
        return NextResponse.json({ ok: true, ...t });
      }

      case 'TEMPLATE_PSIKOTES': {
        const email = await templateUntuk({ jenis: body.jenis, saluran: 'EMAIL', tahap: null, positionId: null });
        const wa = await versiWaAktif({ jenis: body.jenis, positionId: null });
        return NextResponse.json({
          ok: true,
          email: { perihal: email.perihal, isi: email.isi },
          wa: wa.map((v) => ({ id: v.id, sebutan: v.sebutan, isi: v.isi })),
        });
      }
    }
  } catch (error) {
    if (error instanceof AksiLamaranError || error instanceof PrescreeningWaError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof KirimanError || error instanceof ScreeningError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    // BUG-015: galat infrastruktur (Prisma, SMTP/IMAP) tidak diteruskan apa adanya.
    const galat = galatKlien(error, PESAN_GALAT_SERVER);
    return NextResponse.json({ message: galat.pesan }, { status: galat.internal ? 500 : 400 });
  }
}

/** Data satu lamaran untuk jendela kirim. */
async function bacaLamaran(id: string) {
  return prisma.application.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      applicantName: true,
      applicantEmail: true,
      phone: true,
      positionId: true,
      positionApplied: true,
      testSessionId: true,
      position: { select: { id: true, name: true, jabatan: true, posisi: true } },
      testSession: {
        select: {
          invitedEmail: true,
          candidate: { select: { fullName: true, email: true, phone: true } },
        },
      },
    },
  });
}

/**
 * Bahan jendela kirim — BACA SAJA.
 *
 * Per kandidat: nama, alamat & nomor yang benar-benar dipakai (lewat
 * `emailKandidat()`/`nomorKandidat()`, aturan yang sama dengan surat lain), dan
 * halangan kalau ada. Per lowongan: isi tautannya dan template email & WA.
 */
async function siapkan(
  jenis: 'PRESCREENING' | 'PSIKOTES' | 'PENOLAKAN' | 'PRESCREENING_WA' | 'UJIAN',
  tahap: string | null,
  ids: string[],
  ulang = false,
  admin = false,
) {
  // UJIAN ikut (P5 sisa, 27 November 2026): "Kirim link baru" untuk kandidat yang
  // tinggal tes teknis memakai template Tes teknis. Link-nya tetap link sesi yang berlaku.
  if (ulang && jenis !== 'PSIKOTES' && jenis !== 'UJIAN') throw new KirimanError('Link baru hanya untuk link tes.');
  const kandidat = [];
  const lowonganIds = new Set<string>();
  let paketPerLowongan: Map<string, PaketTahap> | null = null;
  for (const id of ids) {
    const l = await bacaLamaran(id);
    if (!l) continue;
    const posisi = sebutanPosisi(l.position, l.positionApplied).teks;
    const sesi = l.testSession;
    const email = (sesi ? emailKandidat(sesi) : null) ?? l.applicantEmail;
    const nomorMentah = sesi
      ? nomorKandidat({ ...sesi, applications: [{ phone: l.phone }] })
      : l.phone;
    const nomor = bacaNomor(nomorMentah);

    let halangan: string | null = null;
    if (jenis === 'PRESCREENING') {
      if (l.testSessionId) halangan = 'Sudah punya link psikotes, jadi prescreening tidak dikirim lagi.';
      else halangan = await halanganKirimAplikasi(l.id);
    }
    if (jenis === 'PRESCREENING_WA') {
      halangan = l.positionId ? await halanganKirimWa(l.id) : 'Belum terhubung ke lowongan. Pilih lowongannya lewat “Ubah data & posisi” di menu ⋯.';
    }
    if (jenis === 'UJIAN') {
      halangan = await halanganTesTeknisSesi(l.testSessionId);
    }
    if (jenis === 'PSIKOTES' && ulang) {
      halangan = await halanganLinkBaru(l.testSessionId);
    } else if (jenis === 'PSIKOTES') {
      if (l.testSessionId) {
        // T025: link yang baru diganti dan belum dikirim punya jalannya sendiri.
        const lb = await prisma.testSession.findUnique({ where: { id: l.testSessionId }, select: { linkBaruSejak: true } });
        halangan = lb?.linkBaruSejak
          ? 'Link baru belum dikirim. Pakai "Kirim link baru" di barisnya.'
          : 'Link psikotesnya sudah pernah dibuat. Pakai "Kirim ulang" atau "Lihat link" di barisnya.';
      } else if (!l.positionId) {
        halangan = 'Belum terhubung ke lowongan, jadi paket tesnya belum bisa ditentukan. Pilih lowongannya lewat “Ubah data & posisi” di menu ⋯.';
      } else {
        const t = await bacaTabSatuLamaran(l.id);
        if (t && punyaTautanTeknisLama({ adaSesi: false, ujian: t.lamaran.ujian })) {
          // P1 (24 November 2026): tautan tes teknis lama sudah di tangan kandidat.
          halangan = PESAN_TAUTAN_TEKNIS_LAMA;
        } else if (t && !bolehKirimPsikotes(t.lamaran)) {
          // SoW bukan syarat (sejak 20 Oktober 2026) — kalimatnya tidak boleh
          // menyiratkan sebaliknya (T2.8, 22 Oktober 2026).
          halangan = 'Keputusan prescreening-nya belum dicatat "Lanjut". Catat dulu di tab Lolos CV.';
        } else {
          // Tes mati di paket menolak link (H7b, P3) — disebut di sini, sebelum
          // tombolnya ditekan, dengan kalimat yang sama dengan penolakan server.
          const pos = await prisma.position.findUnique({ where: { id: l.positionId }, select: { name: true } });
          halangan = tolakTesMati(pos?.name ?? 'ini', await paketLowongan(l.positionId));
        }
      }
    }
    if (l.positionId) lowonganIds.add(l.positionId);
    // Hasil psikotes lama (R-04, 27 Nov 2026) — hanya link psikotes PERTAMA yang boleh dikirim.
    const hasilLama =
      jenis === 'PSIKOTES' && !ulang && !halangan && l.positionId
        ? await cariHasilLama(
            l.id,
            (await paketLowongan(l.positionId)).map((t) => t.kode),
            paketPerLowongan ?? (paketPerLowongan = new Map((await ringkasSemuaLowongan()).map((x) => [x.id, x.memakai]))),
          )
        : null;
    kandidat.push({
      hasilLama,
      id: l.id,
      nama: sesi?.candidate?.fullName ?? l.applicantName ?? '(tanpa nama)',
      /** T021: pesan untuk kandidat ini dibuka "Halo," saja. */
      tanpaNama: !(sesi?.candidate?.fullName ?? l.applicantName ?? '').trim(),
      email,
      nomor: nomor.ok ? { e164: nomor.e164, tampil: nomor.tampil } : null,
      nomorAlasan: nomor.ok ? null : nomor.alasan,
      nomorMentah: nomorMentah ?? null,
      posisi,
      positionId: l.positionId,
      halangan,
      // Tes teknis di link lama (24 November 2026): tes mana yang terbuka bagi
      // kandidat — aturan yang sama dengan Perpanjang link.
      ...(jenis === 'UJIAN' && l.testSessionId ? { tesTerbuka: await tesTerbukaSesi(l.testSessionId) } : {}),
    });
  }

  const lowongan = [];
  for (const pid of [...lowonganIds, ...(kandidat.some((k) => !k.positionId) ? [null] : [])]) {
    let isiTautan: { sow: string | null; prescreening: string[]; dilewati: string[] } | null = null;
    let paketTes: { kode: string; nama: string; samaran: string; aktif: boolean }[] | null = null;
    // Link PERTAMA lowongan ini (9i 6a): jendela kirim menampilkan ringkasan paket
    // psikotes + tes teknis dan bahwa sesudahnya paket terkunci.
    let linkPertama: { ujian: string[] } | null = null;
    // "Ubah tes" (12 November 2026): kunci paket & penjaga dua HRD untuk
    // "Jadikan paket lowongan".
    let jumlahPenerima = 0;
    let diubahPada: string | null = null;
    // Alur gabung (9i Tahap 6): tes teknis ikut link ini.
    let tesTeknis: string[] = [];
    let nama = 'Belum dipetakan';
    if (pid) {
      const pos = await prisma.position.findUnique({
        where: { id: pid },
        select: { id: true, name: true, jabatan: true, posisi: true },
      });
      nama = pos ? sebutanPosisi(pos, null).teks ?? pos.name : nama;
    }
    if (jenis === 'PRESCREENING') {
      const paket = await paketScreening(pid);
      isiTautan = {
        sow: paket.naskah ? `${paket.naskah.judul} v${paket.naskah.version ?? '?'}` : null,
        prescreening: pisahPaket(paket.forms).prescreening.map(
          (f) => `${f.judul} v${f.version ?? '?'} · ${f.pertanyaan.filter((p) => p.bentuk !== 'JUDUL_BAGIAN').length} soal`,
        ),
        dilewati: paket.dilewati,
      };
    }
    if (jenis === 'PSIKOTES' && pid) {
      const paket = await paketLowongan(pid);
      paketTes = paket.map((t, i) => ({
        kode: t.kode,
        nama: sebutanTesHrd(t.nama, t.kode),
        samaran: namaUntukKandidat(t.kode, i + 1),
        aktif: t.aktif,
      }));
      const ujian = pisahPaket((await paketScreening(pid)).forms).ujian;
      tesTeknis = ujian.map((f) => `${f.judul || '(tanpa judul)'} v${f.version ?? '?'}`);
      jumlahPenerima = await jumlahPenerimaLink(pid);
      if (!ulang && jumlahPenerima === 0) {
        linkPertama = { ujian: tesTeknis };
      }
      diubahPada =
        (await prisma.position.findUnique({ where: { id: pid }, select: { updatedAt: true } }))?.updatedAt.toISOString() ??
        null;
    }
    const adaSow = isiTautan ? isiTautan.sow !== null : true;
    const prescreeningWa =
      jenis === 'PRESCREENING_WA'
        ? await bahanPesanWa(pid).then((b) => ({ pertanyaan: b.pertanyaan, jumlahSoal: b.jumlahSoal, sow: b.sow }))
        : undefined;
    lowongan.push({
      positionId: pid,
      nama,
      isiTautan,
      paketTes,
      tesTeknis,
      linkPertama,
      jumlahPenerima,
      diubahPada,
      prescreeningWa,
      /**
       * Versi WhatsApp aktif (27 Oktober 2026) — jendela kirim membaginya ke
       * kandidat lewat `bagiVersi()`. Kosong = tanpa versi tersimpan; jendela
       * memakai `template.WHATSAPP` (naskah bawaan / contoh awal) apa adanya.
       */
      versiWa: (await versiWaAktif({ jenis, positionId: pid })).map((v) => ({
        id: v.id,
        varian: v.varian,
        sebutan: v.sebutan,
        isi: v.isi,
      })),
      template: {
        EMAIL: await templateUntuk({ jenis, saluran: 'EMAIL', tahap, positionId: pid, adaSow }),
        WHATSAPP: await templateUntuk({ jenis, saluran: 'WHATSAPP', tahap, positionId: pid, adaSow }),
      },
    });
  }
  // Nama asli tes dari database — supaya pemeriksa di layar menolak hal yang
  // sama dengan server, bukan cuma daftar tetap di `nama-tes.ts`.
  // Pemilih "Ubah tes" (12 November 2026): tes yang aktif dan boleh dikirim,
  // dengan sebutan HRD & samaran — hanya untuk link psikotes pertama.
  const tesPilihan =
    jenis === 'PSIKOTES' && !ulang
      ? (await tesBisaDikirim()).map((t, i) => ({
          kode: t.kode,
          nama: sebutanTesHrd(t.nama, t.kode),
          samaran: namaUntukKandidat(t.kode, i + 1),
        }))
      : [];
  return { kandidat, lowongan, namaTes: await namaTesDb(), tesPilihan, admin };
}

/**
 * Kenapa link psikotes sesi yang SUDAH ADA tidak bisa dikirim (null = bisa).
 *
 * Mengirim link yang tidak bisa dibuka lebih buruk daripada tidak mengirim apa
 * pun — kandidat mencobanya, gagal, lalu menyimpulkan seleksinya yang
 * bermasalah. Aturannya sama dengan "Kirim ulang undangan".
 */
async function halanganLinkBaru(sesiId: string | null): Promise<string | null> {
  if (!sesiId) return 'Belum punya link psikotes. Kirim lewat "Kirim link psikotes" biasa.';
  const s = await prisma.testSession.findUnique({
    where: { id: sesiId },
    select: { status: true, expiresAt: true },
  });
  if (!s) return 'Sesinya tidak ditemukan.';
  if (s.status === 'CANCELLED') return 'Sesinya dibatalkan. Aktifkan dulu.';
  if (s.status === 'COMPLETED') return 'Seluruh tesnya sudah selesai. Tidak ada yang perlu dikerjakan lagi.';
  if (s.status === 'EXPIRED' || s.expiresAt.getTime() <= Date.now()) {
    return 'Masa berlaku linknya sudah lewat. Perpanjang linknya dulu.';
  }
  return null;
}

/**
 * Kenapa undangan TES TEKNIS ke link /t/ lama tidak bisa dikirim (null = bisa) —
 * keputusan pemilik 24 November 2026. Hanya untuk sesi gabung yang psikotesnya
 * sudah selesai dan tes teknisnya belum dijawab; link yang mati tidak dikirim.
 */
async function halanganTesTeknisSesi(sesiId: string | null): Promise<string | null> {
  if (!sesiId) return 'Belum punya link tes.';
  const s = await prisma.testSession.findUnique({ where: { id: sesiId }, select: { status: true, expiresAt: true } });
  if (!s) return 'Sesinya tidak ditemukan.';
  if (s.status === 'CANCELLED') return 'Sesinya dibatalkan. Aktifkan dulu.';
  if (!(await sesiBisaDikirimiTesTeknis(sesiId))) return 'Kandidat ini tidak sedang menunggu tes teknis di link tesnya.';
  if (s.status === 'EXPIRED' || s.expiresAt.getTime() <= Date.now()) {
    return 'Masa berlaku linknya sudah lewat. Perpanjang linknya dulu.';
  }
  return null;
}

/**
 * Mengirim ke SATU kandidat: terbitkan tautannya, lalu email atau siapkan WA.
 *
 * Template diperiksa SEBELUM tautannya terbit. Kalau sesudahnya, tautan yang
 * sudah diterbitkan tidak bisa dibatalkan lagi dan yang tertinggal adalah
 * tautan hidup beserta pesan yang ditolak.
 */
async function kirimSatu(
  b: {
    jenis: 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA' | 'UJIAN';
    lamaranId: string;
    saluran: 'EMAIL' | 'WHATSAPP';
    validForDays?: number;
    perihal?: string | null;
    isi: string;
    ulang?: boolean;
    sama?: boolean;
    templateId?: string | null;
    tesKhusus?: string[] | null;
    hasilLamaSesiId?: string | null;
  },
  olehId: string,
) {
  if (b.ulang && b.jenis !== 'PSIKOTES' && b.jenis !== 'UJIAN') throw new KirimanError('Link baru hanya untuk link tes.');
  // Hanya yang DITOLAK yang menahan; peringatan sudah dibaca HRD di jendelanya.
  const { tolak } = periksaTemplateKiriman(
    { jenis: b.jenis, saluran: b.saluran, perihal: b.perihal ?? null, isi: b.isi },
    { namaTesTambahan: await namaTesDb(), untukKirim: true },
  );
  if (tolak.length > 0) throw new KirimanError(tolak.join(' '));

  const l = await bacaLamaran(b.lamaranId);
  if (!l) throw new KirimanError('Lamaran tidak ditemukan.');
  const nama = l.testSession?.candidate?.fullName ?? l.applicantName ?? null;
  const posisi = sebutanPosisi(l.position, l.positionApplied).teks;
  const nomor = bacaNomor(l.phone);
  if (b.saluran === 'WHATSAPP' && !nomor.ok) throw new KirimanError(nomor.alasan);

  // Versi WhatsApp yang dipakai kandidat ini (27 Oktober 2026) — dicatat di
  // butir antreannya, supaya riwayat menyebut bunyi mana yang dikirim dan
  // "Buka lagi" memakai versi yang sama.
  const versi =
    b.saluran === 'WHATSAPP' && b.templateId
      ? await versiWaDipakai({ jenis: b.jenis, positionId: l.positionId }, b.templateId)
      : null;
  const catatVersi = versi
    ? {
        templateId: versi.id,
        judulTemplate: `${versi.sebutan}${b.isi.trim() !== versi.isi.trim() ? ' (disunting untuk pengiriman ini)' : ''}`,
      }
    : {};

  // ---- PRESCREENING lewat WHATSAPP (20 Oktober 2026, siang) ----
  // Tidak ada yang diterbitkan dan tidak ada teks yang disimpan: hanya masuk
  // antrean (judul template + nomor). "Dibuka" dicatat saat tombolnya ditekan.
  if (b.jenis === 'PRESCREENING_WA') {
    if (b.saluran !== 'WHATSAPP') throw new KirimanError('Prescreening ini hanya bisa dikirim lewat WhatsApp.');
    const h = await halanganKirimWa(l.id);
    if (h) throw new KirimanError(h);
    const pesan = await pesanWaUntuk(l.id, b.isi, b.templateId);
    const kirimanId = await catatDisiapkanWa({
      lamaranId: l.id,
      tujuan: pesan.e164,
      judul: pesan.judul,
      olehId,
      templateId: pesan.templateId,
    });
    // `teksLokal` hanya untuk jenis ini: teksnya (tanpa tautan) tidak pernah
    // disimpan, jadi suntingan sekali pakai cuma bisa tinggal di layar. Butirnya
    // tetap diperiksa ulang lewat TAUTAN_WA sebelum WhatsApp dibuka.
    return { wa: { kirimanId, e164: pesan.e164, tampil: pesan.tampil, teksLokal: pesan.teks, judul: pesan.judul } };
  }

  // ---- TES TEKNIS di link /t/ LAMA (keputusan pemilik 24 November 2026) ----
  // Untuk kandidat alur lama yang tes teknisnya ditambahkan ke link sesinya
  // (`tarikKeAlurGabung()`). Tidak ada yang diterbitkan: link disusun ulang dari
  // token yang BERLAKU. Bunyinya template "Tes teknis" (UJIAN) — `{{tenggat}}` =
  // masa berlaku sesi. Surat dicatat sebagai UNDANGAN_TEST milik sesi (pola yang
  // sama dengan "Kirim ulang undangan"); kirimannya berjenis UJIAN.
  if (b.jenis === 'UJIAN') {
    const h = await halanganTesTeknisSesi(l.testSessionId);
    if (h || !l.testSessionId) throw new KirimanError(h ?? 'Belum punya link tes.');
    const sesi = await prisma.testSession.findUniqueOrThrow({
      where: { id: l.testSessionId },
      select: { id: true, tokenId: true, expiresAt: true },
    });
    const data = { nama, posisi, tenggat: fmtTenggat(sesi.expiresAt) };
    const terisi = isiTemplateKiriman(b.isi, data);
    const perihal = b.perihal ? isiTemplateKiriman(b.perihal, data).teks : null;
    if (b.saluran === 'EMAIL') {
      const link = rebuildCandidateLink(sesi.tokenId);
      const tujuan = (l.testSession ? emailKandidat(l.testSession) : null) ?? l.applicantEmail;
      const email =
        (await jatahEmailHabis(nama ?? tujuan)) ??
        (await kirimUndanganTest({ ke: tujuan, nama, link, posisi, teks: terisi.teks, perihal, isiTes: await isiTesSesi(sesi.id) }));
      // `testSessionId` WAJIB ikut: baris surat ini menimpa baris undangan yang
      // sudah ada (kunci = jenis + sesi), dan kirim ulang di "Surat belum terkirim"
      // mencari sesinya lewat kolom itu.
      await catatKirim({
        jenis: JenisSurat.UNDANGAN_TEST,
        sasaranId: sesi.id,
        tujuan,
        hasil: email,
        testSessionId: sesi.id,
        applicationId: l.id,
      });
      await catatKiriman({
        applicationId: l.id,
        jenis: 'UJIAN',
        saluran: 'EMAIL',
        tujuan,
        perihal,
        isi: terisi.teks,
        status: statusDariHasil(email),
        olehId,
        testSessionId: sesi.id,
        sidikLink: await sidikSaatIni({ testSessionId: sesi.id }),
      });
      // Link yang BERLAKU sampai ke kandidat — lencana "Link baru belum dikirim"
      // (sesudah Ganti link) dilepas, sama dengan jalur link baru psikotes
      // (P5 sisa, 27 November 2026). Tanpa tanda link baru, fungsi ini tidak berbuat apa-apa.
      if (email.terkirim) await tandaiLinkBaruSampai(sesi.id);
      return { email, tujuan };
    }
    const kirimanId = await catatKiriman({
      applicationId: l.id,
      jenis: 'UJIAN',
      saluran: 'WHATSAPP',
      // Tab tempat butirnya disiapkan — `tabAntrean()` menampilkannya di sana.
      tahap: 'PSIKOTES',
      tujuan: nomor.ok ? nomor.e164 : null,
      perihal: null,
      isi: terisi.teks,
      status: StatusKiriman.DISIAPKAN_WA,
      ...catatVersi,
      olehId,
      testSessionId: sesi.id,
      sidikLink: await sidikSaatIni({ testSessionId: sesi.id }),
    });
    return { wa: { kirimanId, e164: nomor.ok ? nomor.e164 : '', tampil: nomor.ok ? nomor.tampil : '' } };
  }

  if (b.jenis === 'PRESCREENING') {
    if (l.testSessionId) throw new KirimanError('Kandidat ini sudah punya link psikotes.');
    // Jejak menang atas mode lowongan (K3, 22 Oktober 2026 — temuan P2).
    const halanganAplikasi = await halanganKirimAplikasi(l.id);
    if (halanganAplikasi) throw new KirimanError(halanganAplikasi);

    const hasil = await terbitkanTautan({
      applicationId: l.id,
      positionId: l.positionId,
      nama: l.applicantName,
      email: l.applicantEmail,
      telepon: l.phone,
      validForDays: b.validForDays ?? (await muatSatu('BATAS_WAKTU')).linkAplikasi,
      olehId,
      jenis: JenisTautan.PRESCREENING,
    });
    const terisi = isiTemplateKiriman(b.isi, { nama, posisi, tenggat: fmtTenggat(hasil.expiresAt) });
    const perihal = b.perihal
      ? isiTemplateKiriman(b.perihal, { nama, posisi, tenggat: fmtTenggat(hasil.expiresAt) }).teks
      : null;

    if (b.saluran === 'EMAIL') {
      const email = (await jatahEmailHabis(nama ?? l.applicantEmail)) ?? await kirimTautanScreening({
        ke: l.applicantEmail,
        nama: l.applicantName,
        posisi,
        link: hasil.link,
        berlakuSampai: hasil.expiresAt,
        naskah: { perihal: perihal ?? '', teks: terisi.teks },
      });
      await catatKirim({
        jenis: JenisSurat.TAUTAN_SCREENING,
        sasaranId: hasil.id,
        tujuan: l.applicantEmail,
        hasil: email,
        applicationId: l.id,
      });
      await catatKiriman({
        applicationId: l.id,
        jenis: 'PRESCREENING',
        saluran: 'EMAIL',
        tujuan: l.applicantEmail,
        perihal,
        isi: terisi.teks,
        status: statusDariHasil(email),
        olehId,
        screeningId: hasil.id,
      });
      return { email, tujuan: l.applicantEmail };
    }
    // WhatsApp: tidak ada yang dikirim di sini, dan tautannya TIDAK kembali ke
    // layar (H7b). Yang dicatat cuma bahwa ia masuk antrean, beserta sidik
    // tautannya; butirnya disiapkan lewat TAUTAN_WA tepat sebelum dibuka.
    const kirimanId = await catatKiriman({
      applicationId: l.id,
      jenis: 'PRESCREENING',
      saluran: 'WHATSAPP',
      tujuan: nomor.ok ? nomor.e164 : null,
      perihal: null,
      isi: terisi.teks,
      status: StatusKiriman.DISIAPKAN_WA,
      ...catatVersi,
      olehId,
      screeningId: hasil.id,
      sidikLink: await sidikSaatIni({ screeningId: hasil.id }),
    });
    return { wa: { kirimanId, e164: nomor.ok ? nomor.e164 : '', tampil: nomor.ok ? nomor.tampil : '' } };
  }

  // ---- PSIKOTES ----
  // Isinya diisi lebih dulu (nama & posisi), {{link}} tetap — `terbitkanLinkTes()`
  // yang memasang tautannya. Gerbang Lolos CV dijaga di sana.
  // Template gabungan (9i Tahap 8): {{isi_tes}} diisi server — link baru dari sesi
  // yang sudah ada membaca SESINYA, link pertama membaca paket lowongan.
  const isiTes =
    b.ulang && l.testSessionId
      ? await isiTesSesi(l.testSessionId)
      : await isiTesLowongan(l.positionId, { tesKhusus: (b.tesKhusus ?? []).length > 0, tanpaPsikotes: Boolean(b.hasilLamaSesiId) });
  const terisi = isiTemplateKiriman(b.isi, { nama, posisi, ...isiTes });
  const perihal = b.perihal ? isiTemplateKiriman(b.perihal, { nama, posisi, ...isiTes }).teks : null;

  // ---- PSIKOTES, LINK BARU untuk sesi yang sudah ada (21 Oktober 2026) ----
  // Tidak ada yang diterbitkan di sini: link barunya sudah diterbitkan
  // Ganti link / Buat link baru (aksi `GANTI_LINK` / `RELINK`), dan disusun ulang dari token yang BERLAKU — jadi yang
  // terkirim selalu link yang hidup, bukan salinan yang mungkin sudah mati.
  if (b.ulang) {
    const h = await halanganLinkBaru(l.testSessionId);
    if (h || !l.testSessionId) throw new KirimanError(h ?? 'Belum punya link psikotes.');
    const sesi = await prisma.testSession.findUniqueOrThrow({
      where: { id: l.testSessionId },
      select: { id: true, tokenId: true },
    });
    const link = rebuildCandidateLink(sesi.tokenId);
    if (b.saluran === 'EMAIL') {
      // Alamat yang benar-benar dipakai — aturan yang sama dengan jendela ini
      // menampilkannya: yang dikatakan kandidat menang atas yang diketik HRD.
      const tujuan = (l.testSession ? emailKandidat(l.testSession) : null) ?? l.applicantEmail;
      const email =
        (await jatahEmailHabis(nama ?? tujuan)) ??
        (await kirimUndanganTest({ ke: tujuan, nama, link, posisi, teks: terisi.teks, perihal, isiTes }));
      // `testSessionId` WAJIB ikut (24 November 2026): baris ini menimpa baris
      // undangan sesi yang sama (kunci = jenis + sesi), dan kirim ulang di "Surat
      // belum terkirim" mencari sesinya lewat kolom itu. Dulu kolomnya terhapus.
      await catatKirim({
        jenis: JenisSurat.UNDANGAN_TEST,
        sasaranId: sesi.id,
        tujuan,
        hasil: email,
        testSessionId: sesi.id,
        applicationId: l.id,
      });
      await catatKiriman({
        applicationId: l.id,
        jenis: 'PSIKOTES',
        saluran: 'EMAIL',
        tahap: b.sama ? TAHAP_KIRIM_ULANG : TAHAP_LINK_BARU,
        tujuan,
        perihal,
        isi: terisi.teks,
        status: statusDariHasil(email),
        olehId,
        testSessionId: sesi.id,
        // H7c: baris email ikut menyimpan sidik link yang dikirimnya.
        sidikLink: await sidikSaatIni({ testSessionId: sesi.id }),
      });
      if (email.terkirim && !b.sama) await tandaiLinkBaruSampai(sesi.id);
      return { email, tujuan };
    }
    const kirimanId = await catatKiriman({
      applicationId: l.id,
      jenis: 'PSIKOTES',
      saluran: 'WHATSAPP',
      tahap: b.sama ? TAHAP_KIRIM_ULANG : TAHAP_LINK_BARU,
      tujuan: nomor.ok ? nomor.e164 : null,
      perihal: null,
      isi: terisi.teks,
      status: StatusKiriman.DISIAPKAN_WA,
      ...catatVersi,
      olehId,
      testSessionId: sesi.id,
      sidikLink: await sidikSaatIni({ testSessionId: sesi.id }),
    });
    return { wa: { kirimanId, e164: nomor.ok ? nomor.e164 : '', tampil: nomor.ok ? nomor.tampil : '' } };
  }
  const hasil = await terbitkanLinkTes({
    lamaranId: l.id,
    olehId,
    validForDays: b.validForDays ?? (await muatSatu('BATAS_WAKTU')).linkTes,
    kirimEmail: b.saluran === 'EMAIL',
    pesan: terisi.teks,
    perihal,
    ...(b.saluran === 'WHATSAPP' ? { telepon: l.phone } : {}),
    tesKhusus: b.tesKhusus ?? null,
    hasilLamaSesiId: b.ulang ? null : (b.hasilLamaSesiId ?? null),
  });
  // Hasil lama dipakai & tanpa tes teknis: tidak ada yang dikirim ke kandidat (R-04).
  if (hasil.tanpaKirim) return { tanpaKirim: true };
  if (b.saluran === 'EMAIL') {
    const tujuan = l.applicantEmail;
    await catatKiriman({
      applicationId: l.id,
      jenis: 'PSIKOTES',
      saluran: 'EMAIL',
      tujuan,
      perihal,
      isi: terisi.teks,
      status: hasil.email ? statusDariHasil(hasil.email) : StatusKiriman.GAGAL,
      olehId,
      testSessionId: hasil.sessionId,
    });
    return { email: hasil.email, tujuan };
  }
  const kirimanId = await catatKiriman({
    applicationId: l.id,
    jenis: 'PSIKOTES',
    saluran: 'WHATSAPP',
    tujuan: nomor.ok ? nomor.e164 : null,
    perihal: null,
    isi: terisi.teks,
    status: StatusKiriman.DISIAPKAN_WA,
    ...catatVersi,
    olehId,
    testSessionId: hasil.sessionId,
    sidikLink: await sidikSaatIni({ testSessionId: hasil.sessionId }),
  });
  return { wa: { kirimanId, e164: nomor.ok ? nomor.e164 : '', tampil: nomor.ok ? nomor.tampil : '' } };
}
