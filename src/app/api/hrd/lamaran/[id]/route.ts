import { NextResponse } from 'next/server';
import { ApplicationStatus, JenisSurat } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { kirimPenolakan } from '@/lib/mailer';
import { catatKirim } from '@/lib/pengiriman';
import { AksiLamaranError, tandaiLolosCv, terbitkanLinkTes } from '@/lib/lamaran-aksi';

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
        const hasil = await terbitkanLinkTes({
          lamaranId: lamaran.id,
          olehId: user.id,
          testCodes: body.testCodes,
          validForDays: body.validForDays,
          kirimEmail: body.kirimEmail,
          positionApplied: body.positionApplied,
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
