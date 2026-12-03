import { NextResponse } from 'next/server';
import { galatKlien, PESAN_GAGAL_MENYIMPAN, PESAN_SESI_HABIS, pesanIsian } from '@/lib/galat-klien';
import { ApplicationSource, Prisma } from '@prisma/client';
import { kunciEmail, kunciNomorPendek } from '@/lib/lamaran-ganda';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { muatSatu } from '@/lib/pengaturan-db';
import { DuplikatError, ImportError, createManualApplication } from '@/lib/applications';
import { tandaiLolosCv, terbitkanLinkTes } from '@/lib/lamaran-aksi';
import { catatanMasuk, halanganLolosCv, periksaMasukTahap, type TahapMasuk } from '@/lib/masuk-tahap';
import { bacaTabSatuLamaran } from '@/lib/hitung-tab';
import { periksaPerihalUndangan } from '@/lib/naskah-undangan';
import { periksaNaskahPsikotes } from '@/lib/template-kiriman';
import { catatKiriman, namaTesDb, statusDariHasil } from '@/lib/kiriman';
import { periksaSumber } from '@/lib/sumber-lamaran';
import { paketLowongan } from '@/lib/posisi';
import { tolakTesMati } from '@/lib/lowongan';
import { tabLamaranLabel } from '@/lib/labels';

export const dynamic = 'force-dynamic';
// Pengiriman surat: satu surat paling lama 45 dtk (BATAS_SMTP, smtp-ulang.ts) — 60 dtk sah di Vercel Hobby.
export const maxDuration = 60;

/**
 * Mencatat satu lamaran — dan, kalau diminta, langsung membawanya ke tahap
 * tempat kandidatnya sekarang (31 Agustus 2026).
 *
 * ## Kenapa ketiga langkahnya dijalankan DI SERVER
 *
 * Layar bisa saja memanggil tiga endpoint berurutan — dan itu bentuk pertamanya.
 * Yang menggagalkannya bukan keamanan (link tesnya toh dikembalikan ke layar
 * juga), melainkan dua hal:
 *
 *  - **Aturannya jadi hanya ada di layar.** `periksaMasukTahap()` memang murni
 *    dan dipakai keduanya, tapi kalau servernya tidak ikut memeriksa, panggilan
 *    langsung ke API bisa membuat lamaran tanpa tanggal masuk proses lalu
 *    menandainya lolos CV — dan tidak ada yang gagal.
 *  - **Penanda "diproses di luar aplikasi" jadi bisa hilang.** Kalau layar yang
 *    menyusunnya, permintaan yang tidak menyertakannya tetap berhasil, dan
 *    kandidat yang masuk di tengah tidak bisa dibedakan lagi dari yang
 *    benar-benar discreening di sini.
 *
 * ## Kegagalan langkah kedua/ketiga BUKAN error HTTP
 *
 * Lamarannya sudah terbentuk, dan itu hasil yang harus dilaporkan sebagai
 * berhasil-dengan-catatan. Membatalkan semuanya karena SMTP sedang mati berarti
 * HRD mengetik ulang seluruh isian; melaporkannya sebagai gagal membuat dia
 * mengulang dari awal lalu menemukan dua baris untuk satu orang.
 *
 * Karena itu `tahapTercapai` selalu dikembalikan, dan layar membaca ITU — bukan
 * tahap yang diminta.
 */

const TAHAP: readonly [TahapMasuk, ...TahapMasuk[]] = [
  'BELUM_SCREENING',
  'LOLOS_CV',
  'PSIKOTES',
];

const bodySchema = z.object({
  /**
   * Dari mana kandidatnya datang.
   *
   * `EMAIL` sengaja **tidak** diterima di sini: ia ditetapkan mesin saat
   * lamarannya ditarik dari mailbox. Kalau boleh dipilih, lamaran ketikan bisa
   * tercatat "dari email" padahal tidak ada satu pun pesan yang pernah ditarik —
   * lalu tombol "buka di sumbernya" menunjuk pesan yang tidak ada.
   *
   * `MANUAL` juga tidak, walau nilainya masih ada di enum untuk baris lama:
   * "diketik manual" bukan sumber, itu cara masuk.
   */
  source: z.enum(['REFERENSI', 'GLINTS', 'JOBSTREET', 'PINTARNYA', 'LINKEDIN', 'LAINNYA']),
  /** Wajib kalau `source` = LAINNYA — dijaga `periksaSumber()`, bukan zod. */
  sourceLain: z.string().max(120).optional(),
  applicantEmail: z.string().min(3).max(200),
  applicantName: z.string().max(200).optional(),
  phone: z.string().max(50).optional(),
  receivedAt: z.string().max(30).optional(),
  sourceUrl: z.string().max(500).optional(),
  note: z.string().max(1000).optional(),
  /** Diisi setelah HRD melihat peringatan duplikat dan tetap ingin lanjut. */
  paksa: z.boolean().optional(),
  /**
   * Tahap tempat kandidat ini masuk. **Bawaannya titik awal**, supaya pemanggil
   * lama tidak berubah perilakunya karena kolom baru ditambahkan.
   */
  tahap: z.enum(TAHAP).default('BELUM_SCREENING'),
  /**
   * Lowongan yang ditetapkan HRD. Wajib untuk `PSIKOTES` — paket tesnya dibaca
   * dari sana. Yang menjaganya `periksaMasukTahap()`, bukan zod: aturannya
   * bergantung pada nilai `tahap`, dan itu bukan hal yang bisa dinyatakan
   * sebagai kolom wajib.
   */
  positionId: z.string().min(1).max(100).nullish(),
  /** Tanpa = Pengaturan → Batas waktu (`linkTes`). */
  validForDays: z.number().int().min(1).max(90).optional(),
  /**
   * `false` = HRD akan mengirimkan sendiri lewat WhatsApp. Linknya dikembalikan
   * ke layar dan **hanya di sana**; yang tidak dikirim aplikasi tidak dicatat
   * sebagai kegagalan surat.
   */
  kirimEmail: z.boolean().default(true),
  /**
   * Naskah undangan yang sudah ditinjau — dan kalau perlu disunting — HRD.
   *
   * Boleh kosong: pemanggil lama tidak mengirimkannya, dan naskah bawaannya
   * dipakai apa adanya. Kalau diisi, ia WAJIB memuat `{{link}}` — lihat
   * pemeriksaan di bawah.
   *
   * Hanya berarti pada jalur EMAIL. Pada jalur WhatsApp yang mengirim orangnya
   * dari layar, jadi naskahnya tidak pernah sampai ke server sama sekali.
   */
  pesan: z.string().max(8000).optional(),
  perihal: z.string().max(200).optional(),
  /**
   * "Pakai lamaran yang sudah ada" — jawaban HRD atas peringatan duplikat.
   *
   * Ada karena kandidat jalur luar **sering sudah pernah melamar lewat email
   * berbulan-bulan lalu**: orang yang direkomendasikan seseorang biasanya sudah
   * mencoba sendiri lebih dulu. Tanpa pilihan ini, satu orang jadi dua baris di
   * dua tab berbeda — dan dua-duanya kelihatan benar.
   *
   * Kalau diisi, langkah pertama DILEWATI: tidak ada lamaran baru yang dibuat,
   * dan nama/email/posisi yang diketik di formulir diabaikan. Baris yang sudah
   * ada lebih tepercaya daripada ketikan cepat di jendela ini.
   */
  pakaiLamaranId: z.string().min(1).max(100).optional(),
});

export async function POST(req: Request) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { message: pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN, z.defaultErrorMap) },
      { status: 400 },
    );
  }

  const { paksa, source, tahap, positionId, validForDays, kirimEmail, pesan, perihal, pakaiLamaranId, ...isi } =
    parsed.data;

  /**
   * Aturannya diperiksa di layar DAN di sini.
   *
   * Yang di layar menunjukkan masalahnya sebelum tombol ditekan; yang di sini
   * yang benar-benar menjaga — panggilan langsung ke API tidak melewati tombol
   * mana pun. Fungsinya murni dan sama, jadi keduanya tidak mungkin menyimpang.
   */
  const periksa = periksaMasukTahap(
    {
      tahap,
      email: isi.applicantEmail,
      positionId: positionId ?? null,
      tanggal: isi.receivedAt ?? '',
      catatan: isi.note ?? '',
    },
    new Date(),
  );
  // Sumbernya diperiksa aturan yang sama dengan yang dipakai layar. "Lainnya"
  // tanpa menyebutkan apa tidak lebih berguna daripada tidak diisi sama sekali.
  const masalahSumber = periksaSumber(source, isi.sourceLain);

  /**
   * Naskah undangan — hanya kalau HRD memang menyuntingnya DAN suratnya memang
   * dikirim aplikasi.
   *
   * Pemeriksanya `periksaTemplateKiriman()` yang sama dengan jendela kirim dan
   * halaman Template pesan (Tahap H3) — yang ditolak: `{{link}}` hilang, nama
   * asli tes, dan tenggat dalam hari. Peringatan tidak menahan. Naskah tanpa
   * `{{link}}` adalah undangan tes tanpa satu pun cara membuka tesnya, dan
   * tidak ada error yang muncul di mana pun — kandidatnya cuma diam.
   *
   * Ditolak SEBELUM lamarannya dibuat, bukan sesudah: kalau diperiksa
   * belakangan, lamaran sudah terbentuk dan HRD harus membetulkan naskahnya
   * lewat layar lain.
   */
  const masalahNaskah =
    tahap === 'PSIKOTES' && kirimEmail && pesan !== undefined
      ? (periksaNaskahPsikotes(pesan, await namaTesDb(), true).tolak.join(' ') || null) ??
        (perihal !== undefined ? periksaPerihalUndangan(perihal) : null)
      : null;

  /**
   * Paket tes yang memuat tes yang SEDANG DIMATIKAN (H7b, P3) — diperiksa di
   * sini, SEBELUM lamarannya dibuat, dengan aturan yang sama dengan
   * `terbitkanLinkTes()`. Kalau baru ketahuan di langkah ketiga, lamaran sudah
   * terbentuk dan tertinggal di Lolos CV beserta pesan gagal.
   */
  let masalahPaket: string | null = null;
  if (tahap === 'PSIKOTES' && positionId) {
    const [paket, lowongan] = await Promise.all([
      paketLowongan(positionId),
      prisma.position.findUnique({ where: { id: positionId }, select: { name: true } }),
    ]);
    masalahPaket = tolakTesMati(lowongan?.name ?? 'ini', paket);
  }

  if (!periksa.boleh || masalahSumber || masalahNaskah || masalahPaket) {
    return NextResponse.json(
      { message: [...periksa.masalah, masalahSumber, masalahNaskah, masalahPaket].filter(Boolean).join(' ') },
      { status: 400 },
    );
  }

  /**
   * T062 (18 November 2026): "Buat lamaran baru terpisah" (paksa) di tahap
   * Psikotes untuk email yang sudah memegang link tes AKTIF ditolak — satu orang
   * dengan dua link tes hidup bisa mengerjakan tes yang sama dua kali. Yang
   * benar memakai lamaran yang sudah ada.
   */
  if (tahap === 'PSIKOTES' && paksa && !pakaiLamaranId) {
    // U3 (27 November 2026): EMAIL ATAU NOMOR (9 angka terakhir, lamaran atau data diri) —
    // cara mengenali orang yang sama dengan "Lamaran lain". Lamaran GANDA tidak dihitung.
    const email = kunciEmail(isi.applicantEmail);
    const nomor = kunciNomorPendek(isi.phone);
    const aktif =
      email || nomor
        ? (
            await prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
              SELECT a.id
              FROM applications a
              JOIN test_sessions s ON s.id = a.test_session_id
              LEFT JOIN candidates c ON c.id = s.candidate_id
              WHERE a.status <> 'GANDA'
                AND s.status IN ('PENDING', 'PROFILE_COMPLETED', 'IN_PROGRESS')
                AND s.expires_at > now()
                AND (
                  ${email ? Prisma.sql`lower(btrim(a.applicant_email)) = ${email}` : Prisma.sql`false`}
                  OR ${nomor ? Prisma.sql`right(regexp_replace(coalesce(a.phone, ''), '[^0-9]', '', 'g'), 9) = ${nomor}
                     OR right(regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g'), 9) = ${nomor}` : Prisma.sql`false`}
                )
              LIMIT 1
            `)
          )[0]
        : undefined;
    if (aktif) {
      return NextResponse.json(
        { message: 'Kandidat ini sudah punya link tes aktif. Pakai lamaran yang sudah ada.' },
        { status: 409 },
      );
    }
  }

  const catatan = catatanMasuk({
    tahap,
    tanggal: isi.receivedAt ?? '',
    catatan: isi.note ?? '',
    diteruskan: Boolean(pakaiLamaranId),
  });

  // ── Langkah 1: lamarannya ──────────────────────────────────────────────────
  let lamaranId: string;
  /**
   * Catatan untuk langkah kedua.
   *
   * `undefined` pada jalur lamaran baru — penandanya sudah ikut saat barisnya
   * dibuat, dan menuliskannya dua kali tidak menambah apa pun. Pada jalur "pakai
   * yang sudah ada", penandanya DISISIPKAN di atas catatan lama alih-alih
   * menimpanya: catatan itu bisa memuat hasil screening CV yang sudah ditulis
   * orang, dan menghapusnya berarti membuang keterangan yang tidak bisa
   * dikembalikan.
   */
  let catatanLangkahDua: string | undefined;

  if (pakaiLamaranId) {
    const ada = await prisma.application.findUnique({
      where: { id: pakaiLamaranId },
      select: { id: true, note: true, status: true },
    });
    if (!ada) {
      return NextResponse.json({ message: 'Lamaran yang dipilih tidak ditemukan.' }, { status: 404 });
    }
    if (ada.status === 'GANDA') {
      return NextResponse.json({ message: 'Lamaran yang dipilih bertanda ganda. Pakai lamaran utamanya.' }, { status: 409 });
    }
    // G5 (24 Oktober 2026): ditolak SEBELUM apa pun ditulis — lamaran yang
    // sudah keluar tidak ditarik kembali (Tidak lolos final sejak 9i; Mundur lewat
    // "Batalkan mengundurkan diri").
    const posisiTab = await bacaTabSatuLamaran(ada.id);
    const halangan = posisiTab
      ? halanganLolosCv({
          status: posisiTab.lamaran.status,
          adaSesi: posisiTab.lamaran.sesi !== null,
          tahapCadangan: posisiTab.lamaran.tahapCadangan,
          tab: posisiTab.tab,
        })
      : 'Lamaran yang dipilih tidak ditemukan.';
    if (halangan) return NextResponse.json({ message: halangan }, { status: 409 });
    lamaranId = ada.id;
    // Tanggal masuk proses TIDAK menimpa `receivedAt` yang sudah ada: tanggal
    // lamaran aslinya kejadian sungguhan, dan yang diketik HRD di jendela ini
    // menerangkan kapan proses di luar aplikasi dimulai. Keduanya benar, dan
    // yang kedua tempatnya di catatan.
    catatanLangkahDua = ada.note ? `${catatan}\n${ada.note}` : catatan;
  } else {
    try {
      const dibuat = await createManualApplication(
        {
          ...isi,
          note: catatan,
          source: source as ApplicationSource,
          // Lowongan tercatat sejak barisnya dibuat, bukan menunggu langkah
          // kedua. Pada tahap paling awal langkah kedua memang tidak dijalankan,
          // dan tanpa ini pelamarnya tidak terhitung di lowongan mana pun sampai
          // ia diloloskan — persis bias yang dihindari aturan "dipetakan sejak
          // lamaran masuk".
          positionId: positionId ?? null,
        },
        { olehId: user.id, paksa },
      );
      lamaranId = dibuat.id;
    } catch (error) {
      if (error instanceof DuplikatError) {
        // 409 dipakai supaya layar bisa membedakan "salah isi" dari "sudah ada" —
        // yang kedua bukan kesalahan, cuma butuh keputusan HRD.
        return NextResponse.json(
          {
            message: error.message,
            // T060: lowongan & tab dalam kata, bukan "posisi tidak dicatat · LINKED".
            duplikat: await Promise.all(
              error.serupa.map(async (s) => {
                const t = await bacaTabSatuLamaran(s.id).catch(() => null);
                return {
                  id: s.id,
                  positionApplied: s.positionApplied,
                  lowongan: s.position?.name ?? s.positionApplied ?? null,
                  tab: t ? tabLamaranLabel[t.tab].text : null,
                  receivedAt: s.receivedAt.toISOString(),
                  status: s.status,
                };
              }),
            ),
          },
          { status: 409 },
        );
      }
      if (error instanceof ImportError) {
        return NextResponse.json({ message: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  if (tahap === 'BELUM_SCREENING') {
    return NextResponse.json({ ok: true, id: lamaranId, tahapTercapai: 'BELUM_SCREENING' });
  }

  // ── Langkah 2: lolos CV ────────────────────────────────────────────────────
  try {
    await tandaiLolosCv({
      lamaranId,
      olehId: user.id,
      note: catatanLangkahDua,
      positionId: positionId ?? null,
      // Nomor yang baru saja dibaca dari CV ikut tersimpan. Kosong berarti
      // "jangan disentuh", bukan "kosongkan" — HRD yang membetulkan lowongannya
      // saja tidak sedang menghapus nomor yang sudah benar.
      telepon: isi.phone?.trim() ? isi.phone : undefined,
    });
  } catch (error) {
    // BUG-015: galat infrastruktur tidak diteruskan apa adanya.
    const pesan = galatKlien(error, 'Langkah kedua gagal.').pesan;
    return NextResponse.json({
      ok: true,
      id: lamaranId,
      tahapTercapai: 'BELUM_SCREENING',
      langkahGagal: `Lamaran sudah tercatat, tapi belum ditandai lolos CV. ${pesan}`,
    });
  }

  if (tahap === 'LOLOS_CV') {
    return NextResponse.json({ ok: true, id: lamaranId, tahapTercapai: 'LOLOS_CV' });
  }

  // ── Langkah 3: link tes ────────────────────────────────────────────────────
  try {
    const hasil = await terbitkanLinkTes({
      // Tahap sebelumnya dinyatakan HRD sudah diproses di luar aplikasi — lihat
      // catatan pada `lewatiGerbang`.
      lewatiGerbang: true,
      lamaranId,
      olehId: user.id,
      // Tesnya TIDAK dipilih di sini — dibaca dari paket lowongannya, seperti
      // tombol "Kirim link tes" di tab Lolos CV. Pilihan tes satu per satu tetap
      // ada, tapi tempatnya panel pembuatan link di halaman Kandidat.
      validForDays: validForDays ?? (await muatSatu('BATAS_WAKTU')).linkTes,
      kirimEmail,
      pesan,
      perihal,
    });
    // D3 (audit 18 November 2026): teks yang ditinjau HRD dan benar-benar dikirim
    // ikut dicatat (`{{link}}` belum diganti), supaya "Kirim ulang" membaca bunyi
    // yang sama. Tanpa naskah (pemanggil API lama) tidak ada teks untuk dicatat.
    if (kirimEmail && pesan && hasil.email) {
      const l = await prisma.application.findUnique({ where: { id: lamaranId }, select: { applicantEmail: true } });
      await catatKiriman({
        applicationId: lamaranId,
        jenis: 'PSIKOTES',
        saluran: 'EMAIL',
        tujuan: l?.applicantEmail ?? null,
        perihal: perihal ?? 'Undangan Mengerjakan Tes Rekrutmen — Infarm',
        isi: pesan,
        status: statusDariHasil(hasil.email),
        olehId: user.id,
        testSessionId: hasil.sessionId,
      });
    }
    return NextResponse.json({ ok: true, id: lamaranId, tahapTercapai: 'PSIKOTES', ...hasil });
  } catch (error) {
    // BUG-015: AksiLamaranError & pesan domain diteruskan; galat infrastruktur tidak.
    const pesan = galatKlien(error, 'Langkah ketiga gagal.').pesan;
    return NextResponse.json({
      ok: true,
      id: lamaranId,
      tahapTercapai: 'LOLOS_CV',
      langkahGagal: `Lamaran sudah tercatat dan ditandai lolos CV, tapi link tesnya belum dibuat. ${pesan}`,
    });
  }
}
