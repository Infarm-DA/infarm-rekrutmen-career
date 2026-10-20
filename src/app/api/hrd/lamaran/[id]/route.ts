import { NextResponse } from 'next/server';
import { ApplicationSource, ApplicationStatus, JenisSurat, ReviewAction, StatusKiriman } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { kirimPenolakan } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import {
  AksiLamaranError,
  jadwalkanInterviewLangsung,
  tandaiLolosCv,
  terbitkanLinkTes,
} from '@/lib/lamaran-aksi';
import { bacaTabSatuLamaran } from '@/lib/hitung-tab';
import { catatKiriman, KirimanError, periksaJatahEmail, statusDariHasil } from '@/lib/kiriman';
import { penolakanAktif } from '@/lib/env';
import { isiTemplateKiriman, periksaTemplateKiriman } from '@/lib/template-kiriman';
import { sebutanPosisi } from '@/lib/lowongan';
import { bacaNomor } from '@/lib/whatsapp';
import { TAB_PERJALANAN } from '@/lib/tahap';
import { catatanSunting, periksaSunting, ringkasPerubahan } from '@/lib/lamaran-sunting';
import { periksaNaskahUndangan, periksaPerihalUndangan } from '@/lib/naskah-undangan';
import { bacaWaktuWib, tanggalWibJamSimpan } from '@/lib/kalender';
import { tolakSebelumTes } from '@/lib/sessions';
import { emailKandidat } from '@/lib/profil-kandidat';

export const dynamic = 'force-dynamic';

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
};

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ABAIKAN'), note: z.string().max(2000).optional(), ...kabarPenolakan }),
  z.object({ action: z.literal('BUKA_LAGI') }),
  /**
   * Mengundurkan diri — di tahap MANA PUN (20 Oktober 2026, keputusan HRD
   * bagian 7). Sebelumnya satu-satunya jalan adalah menolak penawaran.
   * Tautan yang masih hidup TIDAK disentuh (keputusan HRD), jadi
   * `BATAL_MUNDUR` mengembalikan orangnya persis ke tempat semula.
   */
  z.object({ action: z.literal('MUNDUR'), alasan: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BATAL_MUNDUR') }),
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
  z.object({ action: z.literal('TOLAK_SEBELUM_TES'), note: z.string().max(2000), ...kabarPenolakan }),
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
    positionId: z.string().nullable(),
    // Daftar yang sama dengan route 'manual'. EMAIL sengaja tidak ada: ia
    // ditetapkan mesin saat lamarannya ditarik dari mailbox, dan lamaran
    // ketikan yang tercatat "dari email" menunjuk pesan yang tidak pernah ada.
    source: z.enum(['REFERENSI', 'GLINTS', 'JOBSTREET', 'PINTARNYA', 'LINKEDIN', 'LAINNYA']),
    sourceLain: z.string().max(200),
    sourceUrl: z.string().max(2000),
    receivedAt: z.string().max(20),
    note: z.string().max(2000),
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
    positionId: z.string().min(1).nullish(),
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
  z.object({
    action: z.literal('BUAT_LINK'),
    /**
     * Tes yang akan dikerjakan. **Boleh kosong**, dan itu jalur utamanya.
     *
     * Kosong berarti "pakai paket lowongannya" — pertanyaan yang sudah
     * dijawab sekali di halaman Lowongan tidak ditanyakan lagi seratus kali,
     * dan setiap kali ditanyakan ada kemungkinan salah centang yang baru
     * ketahuan setelah kandidat mengerjakan tes yang keliru.
     *
     * Diisi hanya untuk pengecualian, dari panel pembuatan link di halaman
     * Kandidat. Konsekuensinya diterima terang-terangan: kalau paket
     * lowongannya salah, SELURUH kandidat lowongan itu menerima tes yang
     * salah, dan tidak ada layar yang menanyakan ulang.
     */
    testCodes: z.array(z.string().min(1)).min(1).optional(),
    validForDays: z.number().int().min(1).max(90).default(7),
    /**
     * Posisi yang dilamar, diketik/disetujui HRD saat membuat link.
     *
     * Lamaran dari email tidak membawa posisi — subjek email formatnya bebas dan
     * menebaknya berisiko mengotori riwayat, padahal riwayat itulah yang nanti
     * menentukan test apa yang diberikan ke pelamar berikutnya. Jadi nilainya
     * berasal dari orang, bukan dari tebakan mesin.
     */
    positionApplied: z.string().max(120).optional(),
    /**
     * Kirimkan undangan tesnya lewat email (29 Agustus 2026).
     *
     * Bawaannya **true**, berbeda dari `kirimEmail` pada tautan screening yang
     * bawaannya false: pengiriman lewat email sudah jadi perilaku jalur ini
     * sejak awal, dan pemanggil lama tidak boleh berubah artinya karena kolom
     * baru ditambahkan. Yang meminta jalur lain menyebutkannya.
     *
     * `false` berarti HRD akan mengirimkan sendiri lewat WhatsApp — linknya
     * dikembalikan ke layar dan **hanya di sana**, sama seperti biasa.
     *
     * **Ini menyimpang dari aturan lama "link tes hanya lewat email".** Yang
     * ditukar nyata dan harus tetap terbaca: email punya catatan pengiriman
     * (terkirim, gagal, kapan) dan alamatnya sudah terverifikasi sejak
     * melamar, sedangkan WhatsApp tidak punya keduanya — nomor bisa salah
     * ketik atau dipakai bersama, dan yang menekan kirim manusia, jadi
     * aplikasi tidak pernah tahu pesannya sampai atau tidak. Diminta HRD
     * secara eksplisit dan dikonfirmasi ulang setelah diangkat.
     *
     * Karena tidak tercatat, jalur WhatsApp **tidak bisa dijalankan massal** —
     * itu dijaga di layar, tempat tombol kirimnya memang ditekan satu-satu.
     */
    kirimEmail: z.boolean().default(true),
    /**
     * Naskah undangan suntingan HRD, memuat penanda `{{link}}` (10 September
     * 2026).
     *
     * Kolom yang sama sudah lama diterima route "Input lamaran"; yang ditambah
     * di sini cuma jalannya, supaya jendela "Kirim link tes" bisa menampilkan
     * naskah yang benar-benar akan berangkat — bukan mengirim naskah yang tidak
     * pernah dilihat siapa pun.
     *
     * Tidak disebut = pakai naskah bawaan, jadi pemanggil lama tidak berubah
     * perilakunya. Bentuknya diperiksa di bawah dengan fungsi yang sama dengan
     * yang dipakai layar — bukan aturan kedua.
     */
    pesan: z.string().max(8000).optional(),
    perihal: z.string().max(200).optional(),
    /**
     * Nomor WhatsApp, kalau tautannya hendak dikirim lewat sana.
     *
     * Ditanyakan di jendela itu karena jalur WhatsApp tidak bisa berjalan tanpa
     * nomor, sementara kotak nomornya di "Tandai lolos CV" boleh dikosongkan —
     * dan yang dikosongkan di sana baru ketahuan di sini.
     */
    telepon: z.string().max(60).optional(),
  }),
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
    lokasi: z.string().max(500).optional(),
    pewawancara: z.string().max(200).optional(),
    catatan: z.string().max(2000).optional(),
    userIds: z.array(z.string().min(1).max(60)).max(30).default([]),
    kirimEmailKandidat: z.boolean().default(false),
    telepon: z.string().max(60).optional(),
  }),
]);

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: 'Tidak diizinkan.' }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ message: 'Data tidak valid.' }, { status: 400 });
  }
  const body = parsed.data;

  const lamaran = await prisma.application.findUnique({ where: { id: params.id } });
  if (!lamaran) return NextResponse.json({ message: 'Lamaran tidak ditemukan.' }, { status: 404 });

  /**
   * Teks penolakan untuk satu kandidat, dari jendela kirim atau template umum.
   * Diperiksa SEBELUM statusnya diubah — penolakan yang teksnya ditolak tidak
   * boleh sudah terlanjur memindahkan orangnya.
   */
  async function teksPenolakan(
    b: { perihal?: string | null; isi?: string | null; kabar: 'EMAIL' | 'WHATSAPP' | 'TIDAK' },
    tahap: string,
  ) {
    // Jatah email per jam, juga SEBELUM statusnya diubah. Surat yang sedang
    // dimatikan lewat env tidak berangkat, jadi tidak memakan jatah apa pun.
    if (b.kabar === 'EMAIL' && penolakanAktif()) await periksaJatahEmail();
    if (!b.isi) return null;
    const masalah = periksaTemplateKiriman({
      jenis: 'PENOLAKAN',
      saluran: 'EMAIL',
      perihal: b.perihal ?? 'Pemberitahuan Hasil Seleksi — Infarm',
      isi: b.isi,
    });
    if (masalah.length > 0) throw new AksiLamaranError(masalah.join(' '), 400);
    const pos = lamaran!.positionId
      ? await prisma.position.findUnique({
          where: { id: lamaran!.positionId },
          select: { name: true, jabatan: true, posisi: true },
        })
      : null;
    const data = {
      nama: lamaran!.applicantName,
      posisi: sebutanPosisi(pos, lamaran!.positionApplied).teks,
    };
    return {
      perihal: isiTemplateKiriman(b.perihal ?? 'Pemberitahuan Hasil Seleksi — Infarm', data).teks,
      teks: isiTemplateKiriman(b.isi, data).teks,
      tahap,
    };
  }

  try {
    switch (body.action) {
      case 'ABAIKAN': {
        // Tahap tempat orangnya gugur, dibaca server SEBELUM statusnya
        // berubah (20 Oktober 2026) — sesudahnya tabnya sudah Tidak lolos.
        const posisiTab = await bacaTabSatuLamaran(lamaran.id);
        const tahapKeluar = posisiTab?.tab ?? 'BELUM_SCREENING';
        // Alasan WAJIB kalau sudah ada hasil yang ditinjau (keputusan HRD
        // bagian 7); opsional di Inbox. Dijaga di sini juga, bukan cuma di layar.
        if (tahapKeluar !== 'BELUM_SCREENING' && posisiTab?.keadaan === 'SIAP_DITINJAU' && !body.note?.trim()) {
          return NextResponse.json(
            { message: 'Alasan wajib diisi — kandidat ini sudah punya jawaban yang ditinjau.' },
            { status: 400 },
          );
        }
        const naskah = body.kabar === 'TIDAK' ? null : await teksPenolakan(body, tahapKeluar);

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.IGNORED,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
            tahapKeluar,
            keluarPada: new Date(),
            keluarAlasan: body.note?.trim() || null,
          },
        });

        if (body.kabar === 'TIDAK') return NextResponse.json({ ok: true, email: null, tahapKeluar });

        if (body.kabar === 'WHATSAPP') {
          // Tidak ada yang dikirim di sini. Teksnya kembali ke layar untuk
          // antrean WhatsApp; "Dibuka" dicatat saat tombolnya ditekan. Masuknya ke
          // antrean dicatat sekarang, supaya bisa dilanjutkan setelah muat ulang.
          const nomor = bacaNomor(lamaran.phone);
          if (nomor.ok && naskah) {
            await catatKiriman({
              applicationId: lamaran.id,
              jenis: 'PENOLAKAN',
              saluran: 'WHATSAPP',
              tahap: tahapKeluar,
              tujuan: nomor.e164,
              perihal: null,
              isi: naskah.teks,
              status: StatusKiriman.DISIAPKAN_WA,
              olehId: user.id,
            });
          }
          return NextResponse.json({
            ok: true,
            email: null,
            tahapKeluar,
            wa: nomor.ok && naskah ? { e164: nomor.e164, tampil: nomor.tampil, teks: naskah.teks } : null,
            waAlasan: nomor.ok ? null : nomor.alasan,
          });
        }

        // Surat pemberitahuan masih DORMAN — selama saklarnya mati, fungsi ini
        // tidak mengirim apa pun dan hanya mengembalikan sebabnya. Alasan
        // internal tidak ikut dikirim ke pelamar.
        const email = await kirimPenolakan({
          ke: lamaran.applicantEmail,
          nama: lamaran.applicantName,
          tahap: 'SCREENING',
          naskah,
        });
        // Surat yang sengaja dimatikan tidak dicatat sebagai kegagalan — tidak
        // ada yang perlu dibereskan, dan mencampurnya membuat daftar "belum
        // terkirim" penuh oleh baris yang tidak menuntut tindakan apa pun.
        if (email.terkirim || email.sebab !== 'DIMATIKAN') {
          await catatKirim({
            jenis: JenisSurat.PENOLAKAN_SCREENING,
            sasaranId: lamaran.id,
            tujuan: lamaran.applicantEmail,
            hasil: email,
            applicationId: lamaran.id,
          });
        }
        if (naskah) {
          await catatKiriman({
            applicationId: lamaran.id,
            jenis: 'PENOLAKAN',
            saluran: 'EMAIL',
            tahap: tahapKeluar,
            tujuan: lamaran.applicantEmail,
            perihal: naskah.perihal,
            isi: naskah.teks,
            status: statusDariHasil(email),
            olehId: user.id,
          });
        }
        return NextResponse.json({ ok: true, email, tahapKeluar });
      }

      case 'MUNDUR': {
        if (lamaran.status === ApplicationStatus.IGNORED || lamaran.status === ApplicationStatus.MENGUNDURKAN_DIRI) {
          return NextResponse.json(
            { message: 'Lamaran ini sudah ditutup — tidak lolos atau sudah mengundurkan diri.' },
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
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.MENGUNDURKAN_DIRI,
            statusSebelumMundur: lamaran.status,
            tahapKeluar,
            keluarPada: new Date(),
            keluarAlasan: body.alasan?.trim() || null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });
        if (lamaran.testSessionId) {
          await prisma.reviewLog.create({
            data: {
              testSessionId: lamaran.testSessionId,
              reviewerId: user.id,
              action: ReviewAction.COMMENT,
              note:
                `Kandidat mengundurkan diri di tahap ${tahapKeluar}.` +
                (body.alasan?.trim() ? ` Alasan: ${body.alasan.trim()}` : ''),
            },
          });
        }
        return NextResponse.json({ ok: true, tahapKeluar });
      }

      case 'BATAL_MUNDUR': {
        if (lamaran.status !== ApplicationStatus.MENGUNDURKAN_DIRI) {
          return NextResponse.json({ message: 'Lamaran ini tidak sedang tercatat mengundurkan diri.' }, { status: 409 });
        }
        // Dikembalikan PERSIS ke status sebelumnya — tautan tidak pernah
        // disentuh saat mundur dicatat, jadi tabnya kembali dihitung dari jejak
        // yang sama.
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: lamaran.statusSebelumMundur ?? (lamaran.testSessionId ? ApplicationStatus.LINKED : ApplicationStatus.LOLOS_CV),
            statusSebelumMundur: null,
            tahapKeluar: null,
            keluarPada: null,
            keluarAlasan: null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });
        return NextResponse.json({ ok: true });
      }

      case 'TOLAK_SEBELUM_TES': {
        if (!lamaran.testSessionId) {
          return NextResponse.json(
            { message: 'Lamaran ini belum punya link tes.' },
            { status: 400 },
          );
        }
        const naskahTolak = body.kabar === 'TIDAK' ? null : await teksPenolakan(body, 'PSIKOTES');
        await tolakSebelumTes({
          sessionId: lamaran.testSessionId,
          note: body.note,
          olehId: user.id,
        });
        await prisma.application.update({
          where: { id: lamaran.id },
          data: { tahapKeluar: 'PSIKOTES', keluarPada: new Date(), keluarAlasan: body.note.trim() || null },
        });
        if (body.kabar !== 'EMAIL') {
          const nomor = bacaNomor(lamaran.phone);
          if (body.kabar === 'WHATSAPP' && nomor.ok && naskahTolak) {
            await catatKiriman({
              applicationId: lamaran.id,
              jenis: 'PENOLAKAN',
              saluran: 'WHATSAPP',
              tahap: 'PSIKOTES',
              tujuan: nomor.e164,
              perihal: null,
              isi: naskahTolak.teks,
              status: StatusKiriman.DISIAPKAN_WA,
              olehId: user.id,
              testSessionId: lamaran.testSessionId,
            });
          }
          return NextResponse.json({
            ok: true,
            email: null,
            wa:
              body.kabar === 'WHATSAPP' && nomor.ok && naskahTolak
                ? { e164: nomor.e164, tampil: nomor.tampil, teks: naskahTolak.teks }
                : null,
            waAlasan: body.kabar === 'WHATSAPP' && !nomor.ok ? nomor.alasan : null,
          });
        }

        // Alamatnya dibaca sama seperti surat lain ke kandidat bersesi: yang
        // dikatakan kandidat menang atas yang diketik HRD.
        const sesi = await prisma.testSession.findUnique({
          where: { id: lamaran.testSessionId },
          select: { invitedEmail: true, candidate: { select: { fullName: true, email: true } } },
        });
        const ke = (sesi ? emailKandidat(sesi) : null) ?? lamaran.applicantEmail;
        const email = await kirimPenolakan({
          ke,
          nama: sesi?.candidate?.fullName ?? lamaran.applicantName,
          tahap: 'SCREENING',
          naskah: naskahTolak,
        });
        if (naskahTolak) {
          await catatKiriman({
            applicationId: lamaran.id,
            jenis: 'PENOLAKAN',
            saluran: 'EMAIL',
            tahap: 'PSIKOTES',
            tujuan: ke,
            perihal: naskahTolak.perihal,
            isi: naskahTolak.teks,
            status: statusDariHasil(email),
            olehId: user.id,
            testSessionId: lamaran.testSessionId,
          });
        }
        if (email.terkirim || email.sebab !== 'DIMATIKAN') {
          await catatKirim({
            jenis: JenisSurat.PENOLAKAN_SCREENING,
            sasaranId: lamaran.id,
            tujuan: ke,
            hasil: email,
            applicationId: lamaran.id,
          });
        }

        await prisma.reviewLog.create({
          data: {
            testSessionId: lamaran.testSessionId,
            testResultId: null,
            reviewerId: user.id,
            action: ReviewAction.COMMENT,
            note:
              `Tidak lolos sebelum tes dikerjakan; link tes dibatalkan. Alasan: ${body.note.trim()} ` +
              (email.terkirim
                ? `Pemberitahuan dikirim ke ${ke}.`
                : `Pemberitahuan TIDAK dikirim ke ${ke} — ${email.alasan}`),
          },
        });
        return NextResponse.json({ ok: true, email });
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
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.ON_HOLD,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
          },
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
            source: body.source,
            sourceLain: body.sourceLain.trim(),
            sourceUrl: body.sourceUrl.trim(),
            receivedAt: tglTeks(tanggalBaru),
            note: body.note.trim(),
          },
        );

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            applicantName: body.applicantName.trim() || null,
            applicantEmail: body.applicantEmail.trim().toLowerCase(),
            phone: body.phone.trim() || null,
            positionId: body.positionId,
            source: body.source as ApplicationSource,
            sourceLain: body.source === 'LAINNYA' ? body.sourceLain.trim() : null,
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
        const emailBerubah =
          lamaran.applicantEmail.trim().toLowerCase() !== body.applicantEmail.trim().toLowerCase();
        const posisiBerubah = (lamaran.positionId ?? null) !== body.positionId;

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
         * tersendiri — "Sesuaikan tes" di tab Psikotes — yang memang memeriksa
         * dulu apakah ada tes yang sudah disentuh.
         */
        if ((emailBerubah || posisiBerubah) && lamaran.testSessionId) {
          await prisma.testSession.update({
            where: { id: lamaran.testSessionId },
            data: {
              ...(emailBerubah ? { invitedEmail: body.applicantEmail.trim().toLowerCase() } : {}),
              ...(posisiBerubah ? { positionId: body.positionId } : {}),
            },
          });
        }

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
              (emailBerubah && lamaran.testSessionId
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
        });
      }

      case 'BUKA_LAGI':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.NEW,
            handledById: user.id,
            handledAt: new Date(),
            // Dibuka lagi = tidak lagi gugur; jejak tahap gugurnya dibuang
            // bersama statusnya, supaya baris tidak menyebut "gugur di X"
            // untuk orang yang sedang diproses.
            tahapKeluar: null,
            keluarPada: null,
            keluarAlasan: null,
          },
        });
        return NextResponse.json({ ok: true });

      case 'BUAT_LINK': {
        /**
         * Isinya di `src/lib/lamaran-aksi.ts`.
         *
         * Dipindahkan 31 Agustus 2026 karena pemanggilnya jadi dua: tombol per
         * baris di Progress rekrutmen, dan formulir "Input lamaran" yang bisa
         * memasukkan kandidat langsung di tahap psikotes. Salinan kedua akan
         * menyimpang suatu hari, dan yang menyimpang di sini tidak memunculkan
         * error — hanya satu jalur yang berhenti menuliskan `positionId` pada
         * sesinya, atau berhenti mencatat di `review_logs`.
         *
         * `link` hanya muncul di response ini, sekali — signature-nya tidak
         * pernah disimpan.
         */
        /**
         * Naskahnya diperiksa SEBELUM sesinya dibuat.
         *
         * Kalau diperiksa sesudahnya, link yang sudah terbit tidak bisa
         * dibatalkan lagi — signature-nya tidak pernah disimpan — dan yang
         * tertinggal adalah sesi hidup beserta pesan gagal. Fungsi pemeriksanya
         * sama dengan yang dipakai layar, bukan aturan kedua: aturan kedua
         * pasti menyimpang, dan yang menemukan selisihnya HRD yang naskahnya
         * diterima di satu layar lalu ditolak di layar lain.
         *
         * Hanya berarti pada jalur EMAIL. Di jalur WhatsApp server tidak
         * mengirim apa pun — naskahnya tinggal di browser sampai tombol
         * WhatsApp ditekan.
         */
        if (body.kirimEmail) {
          const salah =
            (body.pesan !== undefined ? periksaNaskahUndangan(body.pesan) : null) ??
            (body.perihal !== undefined ? periksaPerihalUndangan(body.perihal) : null);
          if (salah) return NextResponse.json({ message: salah }, { status: 400 });
        }

        const hasil = await terbitkanLinkTes({
          lamaranId: lamaran.id,
          olehId: user.id,
          testCodes: body.testCodes,
          validForDays: body.validForDays,
          kirimEmail: body.kirimEmail,
          positionApplied: body.positionApplied,
          pesan: body.pesan,
          perihal: body.perihal,
          telepon: body.telepon,
        });
        return NextResponse.json({ ok: true, ...hasil });
      }

      case 'INTERVIEW_LANGSUNG': {
        const mulai = bacaWaktuWib(body.mulai);
        if (!mulai) {
          return NextResponse.json({ message: 'Tanggal atau jam interview tidak terbaca.' }, { status: 400 });
        }
        const hasil = await jadwalkanInterviewLangsung({
          lamaranId: lamaran.id,
          olehId: user.id,
          mulai,
          menit: body.menit,
          lokasi: body.lokasi?.trim() || null,
          pewawancara: body.pewawancara?.trim() || null,
          catatan: body.catatan?.trim() || null,
          userIds: body.userIds,
          kirimEmailKandidat: body.kirimEmailKandidat,
          telepon: body.telepon,
        });
        return NextResponse.json({ ok: true, ...hasil });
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
    if (error instanceof AksiLamaranError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    if (error instanceof KirimanError) {
      return NextResponse.json({ message: error.message }, { status: 409 });
    }
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
