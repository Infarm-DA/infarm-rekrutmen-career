import { NextResponse } from 'next/server';
import { ApplicationSource, ApplicationStatus, JenisSurat, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { kirimPenolakan } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import {
  AksiLamaranError,
  jadwalkanInterviewLangsung,
  pindahKeInterview,
  tandaiLolosCv,
  terbitkanLinkTes,
} from '@/lib/lamaran-aksi';
import { catatanSunting, periksaSunting, ringkasPerubahan } from '@/lib/lamaran-sunting';
import { periksaNaskahUndangan, periksaPerihalUndangan } from '@/lib/naskah-undangan';
import { bacaWaktuWib, tanggalWibJamSimpan } from '@/lib/kalender';
import { tolakSebelumTes } from '@/lib/sessions';
import { emailKandidat } from '@/lib/profil-kandidat';

export const dynamic = 'force-dynamic';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ABAIKAN'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BUKA_LAGI') }),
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
  z.object({ action: z.literal('TOLAK_SEBELUM_TES'), note: z.string().max(2000) }),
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
  /**
   * Pindah ke tab Interview TANPA jadwal dan tanpa surat (23 September 2026) —
   * dipakai tindakan massal di tab Lolos CV.
   */
  z.object({ action: z.literal('PINDAH_INTERVIEW') }),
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

  try {
    switch (body.action) {
      case 'ABAIKAN': {
        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.IGNORED,
            note: body.note || null,
            handledById: user.id,
            handledAt: new Date(),
          },
        });

        // Surat pemberitahuan masih DORMAN — selama saklarnya mati, fungsi ini
        // tidak mengirim apa pun dan hanya mengembalikan sebabnya. Alasan
        // internal tidak ikut dikirim ke pelamar.
        const email = await kirimPenolakan({
          ke: lamaran.applicantEmail,
          nama: lamaran.applicantName,
          tahap: 'SCREENING',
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
        return NextResponse.json({ ok: true, email });
      }

      case 'TOLAK_SEBELUM_TES': {
        if (!lamaran.testSessionId) {
          return NextResponse.json(
            { message: 'Lamaran ini belum punya link tes.' },
            { status: 400 },
          );
        }
        await tolakSebelumTes({
          sessionId: lamaran.testSessionId,
          note: body.note,
          olehId: user.id,
        });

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
        });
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
          data: { status: ApplicationStatus.NEW, handledById: user.id, handledAt: new Date() },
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

      case 'PINDAH_INTERVIEW': {
        const hasil = await pindahKeInterview({ lamaranId: lamaran.id, olehId: user.id });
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
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
