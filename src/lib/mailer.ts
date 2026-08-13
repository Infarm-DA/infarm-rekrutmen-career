import nodemailer from 'nodemailer';
import { penolakanAktif, readSmtpEnv } from './env';
import { buatIcs, tulisWaktuWib } from './kalender';

/**
 * Pengiriman email keluar.
 *
 * Servernya sama dengan mailbox lamaran — webmail Infarm sendiri — jadi tidak
 * ada layanan pihak ketiga yang perlu dibayar atau dipercayai isi suratnya.
 *
 * Tiga aturan yang dipegang berkas ini:
 *
 *  1. **Gagal kirim tidak pernah menggagalkan aksi HRD.** Fungsi di sini
 *     mengembalikan hasil, bukan melempar. Link test yang sudah dibuat harus
 *     tetap muncul di layar walau suratnya gagal terkirim — kalau tidak, link
 *     itu hilang selamanya (signature-nya tidak disimpan).
 *
 *  2. **Tidak ada surat yang terkirim kalau SMTP belum diisi.** Sama seperti
 *     IMAP: fitur tambahan tidak boleh mematikan yang pokok.
 *
 *  3. **Teks surat ditulis apa adanya, tanpa janji yang tidak bisa ditepati.**
 *     Tidak ada "kami akan menghubungi Anda dalam 3 hari" — aplikasi tidak tahu
 *     itu dan HRD belum tentu sanggup.
 */

export type HasilKirim =
  | { terkirim: true }
  | { terkirim: false; alasan: string; sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' };

function transporter() {
  const env = readSmtpEnv();
  if (!env) return null;

  return {
    env,
    tx: nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      // Port 465 memakai TLS sejak awal sambungan; 587 memulai polos lalu
      // menaikkannya lewat STARTTLS. Menyalahkan salah satunya membuat
      // sambungan menggantung sampai timeout, bukan gagal dengan jelas.
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
      // Server cPanel bisa lambat; batas ini mencegah function Vercel
      // tergantung sampai dipotong paksa.
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    }),
  };
}

async function kirim(args: {
  ke: string;
  /** Alamat lain yang ikut menerima surat yang sama, mis. pewawancara. */
  tembusan?: string[];
  perihal: string;
  teks: string;
  /** Lampiran undangan kalender, kalau suratnya membawa jadwal. */
  ics?: { isi: string; metode: 'REQUEST' | 'CANCEL' };
}): Promise<HasilKirim> {
  const t = transporter();
  if (!t) {
    return {
      terkirim: false,
      sebab: 'BELUM_DIATUR',
      alasan: 'Pengaturan pengiriman email (SMTP_*) belum diisi.',
    };
  }

  try {
    await t.tx.sendMail({
      from: { name: t.env.SMTP_FROM_NAME, address: t.env.SMTP_FROM_EMAIL },
      replyTo: t.env.SMTP_REPLY_TO ?? t.env.SMTP_FROM_EMAIL,
      to: args.ke,
      cc: args.tembusan?.length ? args.tembusan : undefined,
      subject: args.perihal,
      // Teks polos saja, bukan HTML. Lebih kecil kemungkinannya masuk folder
      // spam, terbaca di semua aplikasi email, dan tidak ada gambar yang gagal
      // muncul di koneksi lambat.
      text: args.teks,
      /**
       * Undangan kalender dikirim DUA KALI dalam satu surat, dan itu memang
       * yang benar:
       *
       *   - sebagai bagian isi (`alternatives`) supaya Gmail mengenalinya dan
       *     memunculkan kotak jadwal beserta tombol "Ya / Mungkin / Tidak"
       *     langsung di dalam suratnya;
       *   - sebagai lampiran berkas supaya aplikasi email yang tidak membaca
       *     bagian isi — sebagian Outlook lama, beberapa aplikasi ponsel —
       *     tetap bisa membukanya dengan satu ketukan.
       *
       * Penerima hanya melihat satu jadwal: keduanya memakai penanda acara yang
       * sama, jadi kalender menganggapnya satu.
       */
      alternatives: args.ics
        ? [
            {
              contentType: `text/calendar; charset=utf-8; method=${args.ics.metode}`,
              content: args.ics.isi,
            },
          ]
        : undefined,
      attachments: args.ics
        ? [
            {
              filename: 'jadwal-interview.ics',
              contentType: `text/calendar; charset=utf-8; method=${args.ics.metode}`,
              content: args.ics.isi,
            },
          ]
        : undefined,
    });
    return { terkirim: true };
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Penyebab tidak diketahui.';
    console.error('[mailer] gagal mengirim:', pesan);
    return { terkirim: false, sebab: 'GAGAL', alasan: pesan };
  }
}

/** Undangan mengerjakan test, berisi link kandidat. */
export async function kirimUndanganTest(args: {
  ke: string;
  nama: string | null;
  link: string;
  berlakuSampai: Date;
  namaTest: string[];
}): Promise<HasilKirim> {
  const sapaan = args.nama ? `Yth. ${args.nama},` : 'Yth. Bapak/Ibu,';
  const batas = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(args.berlakuSampai);

  return kirim({
    ke: args.ke,
    perihal: 'Undangan Mengerjakan Tes Rekrutmen — Infarm',
    teks: [
      sapaan,
      '',
      'Terima kasih atas lamaran yang Bapak/Ibu kirimkan ke Infarm. Sebagai bagian',
      'dari proses seleksi, kami mengundang Bapak/Ibu untuk mengerjakan tes berikut:',
      '',
      ...args.namaTest.map((n) => `  - ${n}`),
      '',
      'Silakan buka tautan di bawah ini untuk memulai:',
      '',
      args.link,
      '',
      `Tautan berlaku sampai ${batas} WIB.`,
      '',
      'Beberapa hal yang perlu diperhatikan:',
      '',
      '  - Tautan ini khusus untuk Bapak/Ibu, mohon tidak dibagikan.',
      '  - Tes memiliki batas waktu yang berjalan sejak tombol "Mulai" ditekan,',
      '    jadi sebaiknya dikerjakan saat sedang tidak terganggu.',
      '  - Kerjakan di tempat dengan koneksi internet yang stabil.',
      '  - Tidak ada jawaban benar atau salah. Jawablah sesuai diri Bapak/Ibu',
      '    yang sebenarnya.',
      '',
      'Apabila tautan tidak dapat dibuka, silakan balas email ini.',
      '',
      'Hormat kami,',
      'Tim Rekrutmen Infarm',
      '',
      '---',
      'Email ini dikirim otomatis oleh sistem rekrutmen Infarm.',
    ].join('\n'),
  });
}

/**
 * Kabar bahwa pelamar tidak dilanjutkan.
 *
 * DORMAN. Selama `MAIL_PENOLAKAN_AKTIF` bukan "true", fungsi ini tidak mengirim
 * apa pun dan mengembalikan sebab 'DIMATIKAN'. Suratnya sudah jadi supaya bisa
 * dinyalakan kapan saja tanpa membangun ulang — tetapi menyalakannya adalah
 * keputusan kebijakan, bukan keputusan teknis.
 *
 * Alasan internal SENGAJA tidak ikut dikirim. Catatan seperti "pengalaman belum
 * mencukupi" ditulis untuk keperluan HRD, bukan untuk dibaca pelamar, dan
 * mengirimkannya apa adanya berisiko menyinggung sekaligus mengundang debat.
 */
export async function kirimPenolakan(args: {
  ke: string;
  nama: string | null;
  /** Tahap saat pelamar tidak dilanjutkan — mengubah satu kalimat di surat. */
  tahap: 'SCREENING' | 'TEST';
}): Promise<HasilKirim> {
  if (!penolakanAktif()) {
    return {
      terkirim: false,
      sebab: 'DIMATIKAN',
      alasan:
        'Surat pemberitahuan penolakan sedang dimatikan. Nyalakan dengan mengisi ' +
        'MAIL_PENOLAKAN_AKTIF="true" kalau kebijakannya sudah diputuskan.',
    };
  }

  const sapaan = args.nama ? `Yth. ${args.nama},` : 'Yth. Bapak/Ibu,';
  const tahapKalimat =
    args.tahap === 'SCREENING'
      ? 'Setelah menelaah berkas lamaran yang Bapak/Ibu kirimkan,'
      : 'Setelah menelaah hasil tes yang Bapak/Ibu kerjakan,';

  return kirim({
    ke: args.ke,
    perihal: 'Pemberitahuan Hasil Seleksi — Infarm',
    teks: [
      sapaan,
      '',
      'Terima kasih atas minat dan waktu yang Bapak/Ibu berikan dalam proses',
      'rekrutmen di Infarm.',
      '',
      `${tahapKalimat} kami belum dapat melanjutkan proses seleksi Bapak/Ibu`,
      'untuk posisi yang dilamar saat ini.',
      '',
      'Keputusan ini tidak mengurangi penghargaan kami terhadap kemampuan dan',
      'pengalaman Bapak/Ibu. Data Bapak/Ibu tetap kami simpan, dan kami akan',
      'menghubungi kembali apabila ada posisi yang sesuai di kemudian hari.',
      '',
      'Kami mengucapkan terima kasih dan selamat berkarya.',
      '',
      'Hormat kami,',
      'Tim Rekrutmen Infarm',
      '',
      '---',
      'Email ini dikirim otomatis oleh sistem rekrutmen Infarm.',
    ].join('\n'),
  });
}

/**
 * Undangan interview, membawa jadwalnya sebagai lampiran kalender.
 *
 * TIDAK ikut dimatikan oleh `MAIL_PENOLAKAN_AKTIF`. Saklar itu menjaga surat
 * penolakan, yang menyangkut kebijakan bagaimana kabar buruk disampaikan.
 * Undangan interview adalah kebalikannya: kandidat memang harus diberi tahu,
 * dan menahannya berarti dia tidak datang.
 *
 * Kandidat yang ditandai CADANGAN tidak pernah sampai ke sini — pemanggilnya
 * hanya menjalankan fungsi ini untuk keputusan INTERVIEW.
 */
export async function kirimJadwalInterview(args: {
  ke: string;
  nama: string | null;
  /** Pewawancara dan alamat HRD, ikut menerima surat dan undangan yang sama. */
  tembusan: string[];
  mulai: Date;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  catatan: string | null;
  posisi: string | null;
  /** Penanda tetap acara & nomor revisinya, dari sesi yang bersangkutan. */
  uid: string;
  revisi: number;
  /** True kalau ini jadwal yang diperbarui, bukan yang pertama. */
  perubahan: boolean;
}): Promise<HasilKirim> {
  const smtp = readSmtpEnv();
  if (!smtp) {
    return {
      terkirim: false,
      sebab: 'BELUM_DIATUR',
      alasan: 'Pengaturan pengiriman email (SMTP_*) belum diisi.',
    };
  }

  const sapaan = args.nama ? `Yth. ${args.nama},` : 'Yth. Bapak/Ibu,';
  const waktu = tulisWaktuWib(args.mulai);
  const judul = args.posisi
    ? `Interview ${args.posisi} — Infarm`
    : 'Interview Rekrutmen — Infarm';

  const rincian = [
    `  Hari & waktu : ${waktu}`,
    `  Perkiraan    : ${args.menit} menit`,
    ...(args.lokasi ? [`  Tempat       : ${args.lokasi}`] : []),
    ...(args.pewawancara ? [`  Bertemu      : ${args.pewawancara}`] : []),
  ];

  const teks = [
    sapaan,
    '',
    args.perubahan
      ? 'Jadwal interview Bapak/Ibu di Infarm mengalami perubahan. Berikut jadwal'
      : 'Selamat, Bapak/Ibu kami undang untuk mengikuti tahap interview di Infarm.',
    args.perubahan ? 'yang berlaku sekarang:' : 'Berikut rinciannya:',
    '',
    ...rincian,
    '',
    ...(args.catatan ? [args.catatan, ''] : []),
    'Undangan ini disertai berkas jadwal. Apabila Bapak/Ibu membuka email melalui',
    'Gmail, jadwalnya dapat langsung ditambahkan ke Google Calendar lewat tombol',
    'yang muncul di atas pesan ini.',
    '',
    'Mohon balas email ini apabila waktu tersebut berhalangan, agar dapat kami',
    'jadwalkan ulang.',
    '',
    'Hormat kami,',
    'Tim Rekrutmen Infarm',
    '',
    '---',
    'Email ini dikirim otomatis oleh sistem rekrutmen Infarm.',
  ].join('\n');

  const ics = buatIcs({
    uid: args.uid,
    revisi: args.revisi,
    judul,
    mulai: args.mulai,
    menit: args.menit,
    lokasi: args.lokasi,
    // Keterangan acara sengaja ringkas: isinya ikut terbaca siapa pun yang
    // melihat kalender penerima, termasuk di layar yang sedang dibagikan.
    keterangan: args.catatan,
    penyelenggara: { nama: smtp.SMTP_FROM_NAME, email: smtp.SMTP_FROM_EMAIL },
    peserta: [
      { nama: args.nama, email: args.ke },
      ...args.tembusan.map((email) => ({ email })),
    ],
  });

  return kirim({
    ke: args.ke,
    tembusan: args.tembusan,
    perihal: args.perubahan
      ? `Perubahan Jadwal Interview — Infarm`
      : `Undangan Interview — Infarm`,
    teks,
    ics: { isi: ics, metode: 'REQUEST' },
  });
}

/**
 * Uji sambungan dan login SMTP TANPA mengirim surat apa pun.
 *
 * Dipakai `npm run cek:mail`. Sengaja memakai transporter() yang sama dengan
 * pengiriman sungguhan — kalau ujinya memakai konfigurasi sendiri, ia bisa lulus
 * sementara pengiriman aslinya tetap gagal.
 */
export async function cekSmtp(): Promise<HasilKirim> {
  const t = transporter();
  if (!t) {
    return {
      terkirim: false,
      sebab: 'BELUM_DIATUR',
      alasan: 'Pengaturan pengiriman email (SMTP_*) belum diisi.',
    };
  }

  try {
    await t.tx.verify();
    return { terkirim: true };
  } catch (error) {
    const pesan = error instanceof Error ? error.message : 'Penyebab tidak diketahui.';
    return { terkirim: false, sebab: 'GAGAL', alasan: pesan };
  }
}

/** Surat percobaan untuk memastikan suratnya benar-benar sampai. */
export function kirimUji(ke: string): Promise<HasilKirim> {
  return kirim({
    ke,
    perihal: 'Uji coba pengiriman — Sistem Rekrutmen Infarm',
    teks: [
      'Ini surat percobaan dari sistem rekrutmen Infarm.',
      '',
      'Kalau surat ini sampai, berarti pengaturan pengiriman sudah benar dan',
      'undangan tes bisa terkirim otomatis ke pelamar.',
      '',
      'Tidak ada tindakan yang perlu dilakukan atas surat ini.',
    ].join('\n'),
  });
}

/** Untuk layar: apakah pengiriman siap dipakai, dan surat penolakan menyala. */
export function statusPengiriman() {
  return { smtpSiap: readSmtpEnv() !== null, penolakanMenyala: penolakanAktif() };
}
