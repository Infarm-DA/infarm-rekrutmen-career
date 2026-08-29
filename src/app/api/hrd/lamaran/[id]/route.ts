import { NextResponse } from 'next/server';
import { ApplicationStatus, JenisSurat, ReviewAction } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { createTestSession, tandaiUndanganTerkirim } from '@/lib/sessions';
import { kirimPenolakan, kirimUndanganTest } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import { paketLowongan, pastikanPosisi } from '@/lib/posisi';

export const dynamic = 'force-dynamic';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ABAIKAN'), note: z.string().max(2000).optional() }),
  z.object({ action: z.literal('BUKA_LAGI') }),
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

      case 'LOLOS_CV': {
        /**
         * Lowongan diperiksa ADA sebelum disimpan.
         *
         * Kalau tidak, id yang keliru tersimpan begitu saja lewat
         * `onDelete: SetNull` yang baru bekerja saat barisnya dihapus —
         * dan yang terjadi bukan error, melainkan pelamar yang tercatat
         * pada lowongan yang tidak ada, lalu tertahan saat tautannya
         * hendak dikirim tanpa sebab yang bisa dibaca.
         */
        if (body.positionId) {
          const ada = await prisma.position.findUnique({
            where: { id: body.positionId },
            select: { id: true },
          });
          if (!ada) {
            return NextResponse.json(
              { message: 'Lowongan yang dipilih tidak ditemukan.' },
              { status: 400 },
            );
          }
        }

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.LOLOS_CV,
            note: body.note || null,
            // `undefined` = jangan disentuh. Membedakannya dari `null`
            // penting: HRD yang membuka jendela ini tanpa memilih apa pun
            // tidak sedang menghapus lowongan yang sudah tercatat.
            ...(body.positionId === undefined ? {} : { positionId: body.positionId }),
            // Alasan `undefined` vs `null` sama seperti lowongan di atas.
            // Spasi berlebih dirapikan, tapi bentuknya tidak dinilai — lihat
            // catatan pada skemanya.
            ...(body.telepon === undefined
              ? {}
              : { phone: body.telepon === null ? null : body.telepon.trim() || null }),
            handledById: user.id,
            handledAt: new Date(),
          },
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

      case 'BUKA_LAGI':
        await prisma.application.update({
          where: { id: lamaran.id },
          data: { status: ApplicationStatus.NEW, handledById: user.id, handledAt: new Date() },
        });
        return NextResponse.json({ ok: true });

      case 'BUAT_LINK': {
        if (lamaran.testSessionId) {
          return NextResponse.json(
            {
              message:
                'Lamaran ini sudah pernah dibuatkan link. Kalau linknya hilang, terbitkan link ' +
                'baru dari halaman sesinya — jangan membuat sesi kedua untuk orang yang sama.',
            },
            { status: 409 },
          );
        }

        // Posisi yang kosong tidak menimpa yang sudah ada — lamaran dari CSV
        // sudah membawa posisinya sendiri, dan kotak yang tidak sengaja
        // dikosongkan tidak boleh menghapusnya.
        const posisi = body.positionApplied?.trim();

        /**
         * Lowongan yang berlaku untuk lamaran ini.
         *
         * Ketikan posisi dicocokkan ke daftar lowongan di sini — di titik yang
         * SAMA dengan tempat orangnya menekan tombol. Kalau pemetaannya ditunda
         * ke pekerjaan berkala, akan selalu ada jeda ketika lamaran sudah masuk
         * tapi belum terhitung di lowongan mana pun, dan angka corong yang dibaca
         * pada jeda itu salah tanpa tanda apa pun.
         *
         * **Yang sudah ditetapkan HRD menang atas ketikan bebasnya.** Sejak
         * "Tandai lolos CV" menanyakan lowongannya, `positionId` adalah keputusan
         * orang, sedangkan `positionApplied` cuma ejaan yang terlanjur ada di
         * subjek email. Kalau ketikan yang menang, naskah dan paket tes yang
         * sudah dipilih HRD bisa tertimpa baris lowongan lain yang namanya
         * kebetulan mirip — tanpa memunculkan error.
         */
        const positionId = posisi
          ? await pastikanPosisi(posisi)
          : (lamaran.positionId ?? (await pastikanPosisi(lamaran.positionApplied)));

        /**
         * Tes yang dikerjakan: dari paket lowongan, kecuali kalau dipilih sendiri.
         *
         * Ditolak di sini, sebelum sesinya dibuat. Sesi tanpa tes bukan tes yang
         * lebih pendek — ia sesi yang tidak bisa diselesaikan siapa pun, dan
         * kandidatnya tersangkut di halaman yang tidak punya tombol lanjut.
         */
        let kodeTes = body.testCodes ?? [];
        if (kodeTes.length === 0) {
          if (!positionId) {
            return NextResponse.json(
              {
                message:
                  'Lamaran ini belum terhubung ke lowongan mana pun, jadi paket tesnya tidak bisa dibaca. Tetapkan lowongannya lewat “Tandai lolos CV”, atau pilih tesnya sendiri dari halaman Kandidat.',
              },
              { status: 400 },
            );
          }
          const paket = await paketLowongan(positionId);
          // Tes yang sedang dimatikan dikeluarkan — createTestSession() akan
          // menolaknya juga, tapi di sini pesannya bisa menyebut lowongannya.
          kodeTes = paket.filter((t) => t.aktif).map((t) => t.kode);
          if (kodeTes.length === 0) {
            return NextResponse.json(
              {
                message:
                  'Lowongan untuk lamaran ini belum punya paket tes yang aktif. Susun paketnya di halaman Lowongan — link tanpa tes adalah sesi yang tidak bisa diselesaikan siapa pun.',
              },
              { status: 400 },
            );
          }
        }

        const { session, link, expiresAt } = await createTestSession({
          testCodes: kodeTes,
          invitedEmail: lamaran.applicantEmail,
          validForDays: body.validForDays,
          createdById: user.id,
        });

        await prisma.application.update({
          where: { id: lamaran.id },
          data: {
            status: ApplicationStatus.LINKED,
            testSessionId: session.id,
            handledById: user.id,
            handledAt: new Date(),
            ...(posisi ? { positionApplied: posisi } : {}),
            ...(positionId ? { positionId } : {}),
          },
        });

        // Lowongan juga melekat pada SESI, bukan hanya lamaran. Sesi yang dibuat
        // manual tidak punya lamaran sama sekali; tanpa kolom ini, corong per
        // lowongan bocor persis pada kandidat yang dimasukkan HRD sendiri.
        if (positionId) {
          await prisma.testSession.update({
            where: { id: session.id },
            data: { positionId },
          });
        }

        // Undangan dikirim SETELAH sesi tersimpan, dan kegagalannya tidak
        // membatalkan apa pun — linknya tetap dikembalikan ke layar supaya HRD
        // bisa menyalin dan mengirimnya sendiri. Kalau urutannya dibalik atau
        // errornya diteruskan, link yang sudah dibuat akan hilang selamanya:
        // signature-nya tidak pernah disimpan.
        const namaTest = await prisma.testDefinition.findMany({
          where: { code: { in: kodeTes }, isActive: true },
          orderBy: [{ code: 'asc' }, { version: 'desc' }],
          distinct: ['code'],
          select: { name: true },
        });
        /**
         * `null` = memang tidak diminta dikirim; HRD mengirimkannya sendiri
         * lewat WhatsApp dari layar.
         *
         * Dibedakan dari kegagalan dengan sengaja: surat yang **sengaja tidak
         * dikirim** tidak boleh masuk daftar "Surat belum terkirim". Kalau
         * dicampur, daftar itu penuh oleh baris yang tidak menuntut tindakan
         * apa pun, dan yang benar-benar gagal tenggelam di antaranya.
         */
        const email = body.kirimEmail
          ? await kirimUndanganTest({
              ke: lamaran.applicantEmail,
              nama: lamaran.applicantName,
              link,
              berlakuSampai: expiresAt,
              namaTest: namaTest.map((t) => t.name),
            })
          : null;

        /**
         * Masa berlaku baru mulai berjalan sekarang, bukan sejak sesi dibuat.
         *
         * Kalau suratnya gagal, jamnya sengaja TIDAK dijalankan: batas sementara
         * dari waktu pembuatan tetap berlaku sebagai pengaman, dan hitungannya
         * baru diperbarui ketika undangan itu benar-benar terkirim.
         */
        const berlakuSampai = email?.terkirim
          ? ((await tandaiUndanganTerkirim(session.id)) ?? expiresAt)
          : expiresAt;

        if (email) {
          await catatKirim({
            jenis: JenisSurat.UNDANGAN_TEST,
            sasaranId: session.id,
            tujuan: lamaran.applicantEmail,
            hasil: email,
            testSessionId: session.id,
            applicationId: lamaran.id,
          });
        }

        await prisma.reviewLog.create({
          data: {
            testSessionId: session.id,
            reviewerId: user.id,
            action: ReviewAction.COMMENT,
            note: !email
              ? // Dicatat terang-terangan bahwa aplikasi TIDAK mengirim apa pun.
                // Kalau tidak, jejaknya terbaca seolah undangannya sudah lewat
                // jalur biasa — padahal apakah pesannya sampai atau tidak, di
                // jalur WhatsApp tidak pernah ada yang tahu.
                `Link test dibuat, undangan TIDAK dikirim aplikasi — akan dikirim HRD lewat WhatsApp.`
              : email.terkirim
                ? `Undangan test dikirim ke ${lamaran.applicantEmail}.`
                : `Undangan test TIDAK terkirim ke ${lamaran.applicantEmail} — ${email.alasan}`,
          },
        });

        // `link` hanya muncul di response ini — sama seperti pembuatan sesi biasa.
        return NextResponse.json({
          ok: true,
          sessionId: session.id,
          link,
          expiresAt: berlakuSampai,
          /** `null` = memang tidak diminta dikirim, bukan gagal. */
          terkirim: email ? email.terkirim : null,
          email,
        });
      }
    }
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Tindakan gagal.';
    return NextResponse.json({ message: pesan }, { status: 400 });
  }
}
