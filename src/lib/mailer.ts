import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import nodemailer from 'nodemailer';
import type Mail from 'nodemailer/lib/mailer';
import MailComposer from 'nodemailer/lib/mail-composer';
import SMTPConnection from 'nodemailer/lib/smtp-connection';
import { BATAS_SMTP, bolehUlangSmtp, type FaseSmtp } from './smtp-ulang';
import { naskahUndanganTesEmail, pasangTautan, PERIHAL_UNDANGAN_TES } from './naskah-undangan';
import { tanpaFormat } from './format-pesan';
import { isiTemplateKiriman, type PenandaTes } from './template-kiriman';
import { penolakanAktif, readSmtpEnv, suratDitahan } from './env';
import { alasanDitahanUji, alihkanSurat, pesertaKalender, type SuratUji } from './surat-uji';
import { naskahPenolakan, naskahScreeningEmail } from './template-kiriman';
import { buatIcs, tulisWaktuWib } from './kalender';
import { suratHtml } from './surat-html';
import { alasanTujuanTidakAman } from './alamat-email';
import { PESAN_TEMPLATE_EMAIL_BELUM, suratUndanganInterview } from './surat-interview';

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
  | {
      terkirim: false;
      alasan: string;
      sebab: 'BELUM_DIATUR' | 'DIMATIKAN' | 'GAGAL' | 'JATAH' | 'DITAHAN_UJI' | 'ALAMAT_TIDAK_AMAN';
    };

type SmtpEnv = NonNullable<ReturnType<typeof readSmtpEnv>>;

/**
 * Pengaturan sambungan SMTP — SATU, dipakai pengiriman (`kirimLewatSmtp`) dan
 * `cekSmtp()`. Batas waktunya dari `BATAS_SMTP` (`smtp-ulang.ts`): server
 * cPanel bisa lambat, dan batas ini mencegah function Vercel tergantung sampai
 * dipotong paksa.
 */
function opsiSmtp(env: SmtpEnv) {
  return {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // Port 465 memakai TLS sejak awal sambungan; 587 memulai polos lalu
    // menaikkannya lewat STARTTLS. Menyalahkan salah satunya membuat
    // sambungan menggantung sampai timeout, bukan gagal dengan jelas.
    secure: env.SMTP_PORT === 465,
    connectionTimeout: BATAS_SMTP.sambungMs,
    greetingTimeout: BATAS_SMTP.salamMs,
    socketTimeout: BATAS_SMTP.soketMs,
  };
}

function transporter() {
  const env = readSmtpEnv();
  if (!env) return null;

  // Lingkungan uji yang suratnya ditahan: `jsonTransport` hanya menyusun
  // suratnya jadi JSON, tanpa membuka satu sambungan pun. SMTP sungguhan yang
  // kebetulan terisi di env staging tidak tersentuh sama sekali.
  if (suratDitahan()) return { env, ditahan: true as const, tx: nodemailer.createTransport({ jsonTransport: true }) };

  return {
    env,
    ditahan: false as const,
    // Hanya untuk `cekSmtp()` (verify). Pengiriman sungguhan lewat
    // `kirimLewatSmtp()` supaya fase kegagalannya terbaca — lihat di bawah.
    tx: nodemailer.createTransport({ ...opsiSmtp(env), auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }),
  };
}

/** Galat dengan kode nodemailer — dipakai untuk kegagalan yang kita picu sendiri. */
function galatSmtp(pesan: string, code: string) {
  return Object.assign(new Error(pesan), { code });
}

/**
 * Satu percobaan kirim, langkah demi langkah (22 Oktober 2026, temuan uji F1/F2).
 *
 * `sendMail()` menggabung sambung + login + kirim dalam satu galat, dan
 * nodemailer menandai SEMUA timeout soket sebagai `CONN` — termasuk yang
 * terjadi sesudah DATA. Jadi fasenya dicatat SENDIRI di `fase.nilai` sebelum
 * tiap langkah, memakai modul publik yang sama yang dipakai `sendMail()` di
 * dalamnya (`SMTPConnection`), supaya pemanggil tahu apakah surat mungkin sudah
 * diterima server (fase KIRIM) atau pasti belum (SAMBUNG/LOGIN).
 *
 * `batasAkhir`: sambungan ditutup paksa pada jam itu — satu surat tidak boleh
 * melewati `BATAS_SMTP.totalMs`.
 */
function satuPercobaan(
  env: SmtpEnv,
  envelope: { from: string | false; to: string[] },
  raw: Buffer,
  fase: { nilai: FaseSmtp },
  batasAkhir: number,
): Promise<void> {
  return new Promise((selesaikan, tolak) => {
    const conn = new SMTPConnection(opsiSmtp(env));
    let usai = false;
    const akhiri = (err?: unknown) => {
      if (usai) return;
      usai = true;
      clearTimeout(jam);
      try {
        conn.close();
      } catch {
        /* sudah tertutup */
      }
      if (err) tolak(err);
      else selesaikan();
    };
    const jam = setTimeout(
      () => akhiri(galatSmtp('Batas waktu kirim habis', 'ETIMEDOUT')),
      Math.max(1_000, batasAkhir - Date.now()),
    );
    // `on`, bukan `once`: galat kedua sesudah akhiri() tidak boleh jadi 'unhandled error'.
    conn.on('error', (e: unknown) => akhiri(e));
    conn.once('end', () => akhiri(galatSmtp('Sambungan ditutup server', 'ECONNECTION')));

    fase.nilai = 'SAMBUNG';
    conn.connect(() => {
      fase.nilai = 'LOGIN';
      conn.login({ user: env.SMTP_USER, pass: env.SMTP_PASSWORD }, (eLogin) => {
        if (eLogin) return akhiri(eLogin);
        fase.nilai = 'KIRIM';
        conn.send(envelope, raw, (eKirim) => {
          if (eKirim) return akhiri(eKirim);
          try {
            conn.quit();
          } catch {
            /* close di akhiri() yang menutup */
          }
          akhiri();
        });
      });
    });
  });
}

/**
 * Kirim lewat SMTP sungguhan: surat disusun SEKALI (`MailComposer` — penyusun
 * yang sama dengan `sendMail()`), lalu dikirim dengan paling banyak SATU
 * percobaan ulang, hanya untuk gangguan sambungan sebelum DATA
 * (`bolehUlangSmtp()`). Galat dilempar apa adanya; `kirim()` yang mengubahnya
 * jadi `HasilKirim`.
 */
// Diekspor untuk uji dengan server SMTP palsu; pemanggil aplikasi tetap `kirim()`.
export async function kirimLewatSmtp(env: SmtpEnv, surat: Mail.Options): Promise<void> {
  const susunan = new MailComposer(surat).compile();
  const envelope = susunan.getEnvelope();
  const raw = await susunan.build();
  const mulai = Date.now();
  const batasAkhir = mulai + BATAS_SMTP.totalMs;
  for (let percobaan = 1; ; percobaan++) {
    const fase: { nilai: FaseSmtp } = { nilai: 'SAMBUNG' };
    try {
      await satuPercobaan(env, envelope, raw, fase, batasAkhir);
      if (percobaan > 1) console.info(`[mailer] terkirim pada percobaan ke-${percobaan}`);
      return;
    } catch (error) {
      const kode = (error as { code?: string }).code;
      if (bolehUlangSmtp({ fase: fase.nilai, kode, terpakaiMs: Date.now() - mulai, percobaan })) {
        console.warn(`[mailer] gagal di fase ${fase.nilai} (${kode}) — diulang sekali`);
        continue;
      }
      throw error;
    }
  }
}

/**
 * Catatan surat di lingkungan uji: ke log, dan — kalau `SURAT_UJI_BERKAS`
 * diisi — satu baris JSON per surat. Berkas itulah yang dibaca `uji:alur`
 * untuk memeriksa "surat apa, ke siapa" (tautan tes di dalamnya ikut, karena
 * staging tidak memuat pelamar sungguhan).
 */
function catatSuratUji(
  uji: Exclude<SuratUji, { mode: 'BIASA' }>,
  args: { perihal: string; teks: string; ics?: unknown },
) {
  const baris = {
    waktu: new Date().toISOString(),
    mode: uji.mode,
    tujuanAsli: uji.tujuanAsli,
    dikirimKe: uji.mode === 'ALIHKAN' ? uji.ke : uji.mode === 'LANGSUNG' ? uji.ke : null,
    /** Tujuan di luar daftar izin kirim langsung (K2) — tidak menerima apa pun. */
    ditahan: uji.mode === 'LANGSUNG' || uji.mode === 'TAHAN_TUJUAN' ? uji.ditahan : [],
    perihal: args.perihal,
    teks: args.teks,
    ics: Boolean(args.ics),
  };
  console.info(`[mailer:staging] ${uji.mode} → ${uji.tujuanAsli.join(', ')} · ${args.perihal}`);
  const berkas = process.env.SURAT_UJI_BERKAS;
  if (!berkas) return;
  try {
    mkdirSync(dirname(berkas), { recursive: true });
    appendFileSync(berkas, `${JSON.stringify(baris)}\n`, 'utf8');
  } catch (error) {
    console.error('[mailer:staging] gagal menulis berkas surat uji:', error);
  }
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
  /**
   * Penahan alamat tidak aman (1 Desember 2026, tambal pilah-advisory): pengurai
   * alamat nodemailer@7 bisa membaca tujuan yang berbeda dari yang terlihat, atau
   * macet pada alamat rakitan yang panjang. Semua jalur masuk sudah menolaknya,
   * kecuali lamaran IMAP — yang sengaja tetap dicatat (`alamatPengirimLamaran()`).
   * Diperiksa SEBELUM apa pun, jadi juga berlaku di lingkungan uji. Sebabnya
   * sendiri: bukan 'GAGAL' (tidak ada server yang menolak), tidak memakan jatah.
   */
  const tidakAman = alasanTujuanTidakAman(args.ke, args.tembusan);
  if (tidakAman) {
    console.warn('[mailer] surat ditahan: alamat tujuan tidak aman');
    return { terkirim: false, sebab: 'ALAMAT_TIDAK_AMAN', alasan: tidakAman };
  }

  const t = transporter();
  if (!t) {
    return {
      terkirim: false,
      sebab: 'BELUM_DIATUR',
      alasan: 'Pengaturan pengiriman email (SMTP_*) belum diisi.',
    };
  }

  /**
   * Lingkungan uji: tujuan ditentukan `alihkanSurat()`, bukan pemanggil.
   * Satu-satunya `sendMail` di aplikasi ada di bawah, jadi tidak ada jalur
   * kirim yang bisa melewati keputusan ini.
   */
  const uji = alihkanSurat({ ke: args.ke, tembusan: args.tembusan, perihal: args.perihal });
  if (uji.mode === 'TAHAN_TUJUAN') {
    // Kirim langsung staging ke tujuan di luar daftar izin (K2, 22 Oktober
    // 2026): tidak ada satu sambungan pun. Dicatat sebagai TIDAK terkirim,
    // beserta alasannya, supaya terbaca di "Surat belum terkirim" staging.
    // Sebabnya SENDIRI, bukan 'GAGAL' (A8, 20 November 2026): 'GAGAL' dibaca
    // layar sebagai "Server email menolak surat ini", padahal tidak ada server
    // yang disambungi. Daftar izinnya dibaca dari aturan yang berlaku — di
    // Preview domainnya kosong, jadi daftar yang ditulis tetap di sini menyesatkan.
    catatSuratUji(uji, args);
    return {
      terkirim: false,
      sebab: 'DITAHAN_UJI',
      alasan: alasanDitahanUji(uji.ditahan),
    };
  }
  const tujuan =
    uji.mode === 'ALIHKAN'
      ? { to: uji.ke, cc: undefined, replyTo: uji.ke, subject: uji.perihal }
      : uji.mode === 'LANGSUNG'
        ? {
            to: uji.ke,
            cc: uji.tembusan.length ? uji.tembusan : undefined,
            replyTo: t.env.SMTP_REPLY_TO ?? t.env.SMTP_FROM_EMAIL,
            subject: args.perihal,
          }
        : {
            to: args.ke,
            cc: args.tembusan?.length ? args.tembusan : undefined,
            replyTo: t.env.SMTP_REPLY_TO ?? t.env.SMTP_FROM_EMAIL,
            subject: args.perihal,
          };

  try {
    const surat: Mail.Options = {
      from: { name: t.env.SMTP_FROM_NAME, address: t.env.SMTP_FROM_EMAIL },
      ...tujuan,
      /**
       * DUA bentuk sekaligus (`multipart/alternative`): teks polos DAN HTML.
       *
       * Catatan lama di sini berbunyi "teks polos saja, bukan HTML", dengan
       * tiga alasan yang semuanya masih benar — dan semuanya tetap dipenuhi.
       * Teks polosnya tetap berangkat utuh, jadi aplikasi yang tidak mau
       * menggambar HTML membaca yang itu; tidak ada satu pun gambar yang bisa
       * gagal muncul; dan surat yang punya kedua bentuk bukan penanda spam —
       * yang justru mencurigakan adalah surat HTML tanpa versi teksnya.
       *
       * Yang membuatnya perlu: Gmail menggambar teks polos dengan huruf
       * PROPORSIONAL dan menghormati setiap `\n`. Paragraf yang dipotong tangan
       * jadi patah di tengah kalimat, dan blok rincian yang diratakan dengan
       * spasi jadi bergerigi. Yang membacanya kandidat dan user departemen.
       *
       * HTML-nya DITURUNKAN dari teksnya, tidak diketik terpisah — dua naskah
       * untuk satu surat pasti menyimpang, dan yang menyimpang tidak
       * memunculkan error, cuma dua penerima yang membaca kalimat berbeda.
       *
       * T030 (17 November 2026): bagian TEKS POLOS ikut tanpa penanda gaya
       * WhatsApp (`*tebal*`, `_miring_`) — HTML sudah menebalkannya, tapi
       * aplikasi email yang menampilkan teks polos memperlihatkan bintangnya
       * mentah. `tanpaFormat()` pengurai yang sama; tautan dilewati utuh.
       */
      text: tanpaFormat(args.teks),
      html: suratHtml(args.teks),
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
    };
    // Ditahan: `jsonTransport` (tanpa sambungan). Selebihnya SMTP sungguhan,
    // dengan satu percobaan ulang sebelum DATA — lihat `kirimLewatSmtp()`.
    if (t.ditahan) await t.tx.sendMail(surat);
    else await kirimLewatSmtp(t.env, surat);
    if (uji.mode !== 'BIASA') catatSuratUji(uji, args);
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
  /**
   * Sebutan lowongannya, dari `sebutanPosisi()`. Menggantikan `berlakuSampai`
   * dan `namaTest` (14 September 2026): naskah bawaannya sekarang sama dengan
   * WhatsApp, yang menyebut posisi dan tidak menyebut tanggal maupun nama tes.
   */
  posisi: string | null;
  /**
   * Naskah suntingan HRD, memuat `{{link}}`. Kosong = pakai naskah bawaan.
   *
   * Tautannya disisipkan DI SINI, bukan di browser: pada jalur email tautan itu
   * tidak pernah perlu singgah di layar siapa pun, dan yang singgah di layar
   * lebih mudah bocor.
   */
  teks?: string | null;
  /** Perihal suntingan HRD. Kosong = pakai perihal bawaan. */
  perihal?: string | null;
  /**
   * Isi link menurut lowongan/sesi (template gabungan, 9i Tahap 8) — WAJIB, supaya
   * `{{isi_tes}}` & `{{aturan_waktu}}` tidak pernah berangkat mentah.
   * `isi-tes-db.ts` yang menghitungnya.
   */
  isiTes: PenandaTes;
}): Promise<HasilKirim> {
  /**
   * Naskah bawaannya disusun `naskah-undangan.ts` — SATU sumber, dipakai juga
   * oleh pratinjau di layar HRD. Kalau di sini disusun sendiri, yang ditinjau
   * HRD berbeda dari yang benar-benar dikirim, dan selisihnya baru ketahuan
   * dari kandidat.
   */
  const isiTes = args.isiTes;
  const badan = args.teks?.trim()
    ? pasangTautan(isiTemplateKiriman(args.teks, isiTes).teks, args.link)
    : naskahUndanganTesEmail({
        nama: args.nama,
        posisi: args.posisi,
        tautan: args.link,
        isiTes: args.isiTes.isi_tes,
        aturanWaktu: args.isiTes.aturan_waktu,
      });

  return kirim({
    ke: args.ke,
    perihal: (args.perihal?.trim() ? isiTemplateKiriman(args.perihal, isiTes).teks : null) || PERIHAL_UNDANGAN_TES,
    teks: badan,
  });
}

/**
 * Tautan form screening awal, lewat email.
 *
 * Ada karena pengiriman massal **tidak mungkin lewat WhatsApp**: aplikasi ini
 * tidak pernah mengirim WhatsApp sendiri — yang ada hanya tombol yang menyiapkan
 * nomor dan naskahnya lalu membuka WhatsApp milik HRD, dan tombol kirim
 * terakhirnya ditekan manusia. "Massal" untuk WhatsApp cuma berarti membuka tiga
 * puluh jendela sekaligus, dan itu cara paling mudah mengirim tautan ke orang
 * yang salah.
 *
 * **Tautan yang dikirim di sini SAMA dengan yang dibuka lewat WhatsApp.** Bukan
 * tautan kedua: satu orang yang memegang dua tautan berarti satu di antaranya
 * pasti ada yang lupa dibuka, dan yang gugur karena itu bukan orang yang tidak
 * memenuhi syarat.
 *
 * Tiga hal di dalam naskahnya disengaja, sama seperti naskah WhatsApp-nya:
 * pengirimnya jelas, tanggal batasnya ditulis terang-terangan, dan **tidak
 * menjanjikan tes** — menyetujui perjanjian belum berarti lolos, dan kalimat
 * yang menyiratkan sebaliknya membuat penolakan sesudahnya terasa seperti janji
 * yang ditarik.
 */
export async function kirimTautanScreening(args: {
  ke: string;
  nama: string | null;
  posisi: string | null;
  link: string;
  berlakuSampai: Date;
  /**
   * Apakah tautannya memuat naskah ketentuan (28 Agustus 2026).
   *
   * Bawaannya `true` supaya pemanggil lama tidak berubah perilakunya.
   * Perihal surat dan satu kalimat di dalamnya mengikutinya: menjanjikan
   * perjanjian yang tidak ada di dalam tautan membuat orang mencari-carinya,
   * lalu mengira tautannya rusak.
   */
  adaNaskah?: boolean;
  /**
   * Naskah yang sudah ditinjau HRD di jendela kirim (20 Oktober 2026), dengan
   * `{{link}}` belum diganti. Kosong = template umum (`naskahScreeningEmail()`).
   */
  naskah?: { perihal: string; teks: string } | null;
}): Promise<HasilKirim> {
  const batas = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(args.berlakuSampai);

  if (args.naskah) {
    return kirim({ ke: args.ke, perihal: args.naskah.perihal, teks: pasangTautan(args.naskah.teks, args.link) });
  }

  // Isinya pindah ke `template-kiriman.ts` (20 Oktober 2026) supaya bisa jadi
  // template umum jendela kirim tanpa disalin.
  return kirim({
    ke: args.ke,
    // T036: istilah yang sama dengan layar HRD ("Prescreening").
    perihal: args.adaNaskah === false ? 'Formulir prescreening Infarm' : 'SoW dan formulir prescreening Infarm',
    teks: naskahScreeningEmail({
      nama: args.nama,
      posisi: args.posisi,
      tautan: args.link,
      berlakuSampai: batas,
      adaNaskah: args.adaNaskah,
    }),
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
  /**
   * Naskah yang sudah ditinjau HRD di jendela kirim (20 Oktober 2026), penanda
   * sudah diisi. Kosong = template umum (`naskahPenolakan()`).
   */
  naskah?: { perihal: string; teks: string } | null;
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

  if (args.naskah) {
    return kirim({ ke: args.ke, perihal: args.naskah.perihal, teks: args.naskah.teks });
  }

  // Isinya pindah ke `template-kiriman.ts` (20 Oktober 2026) — lihat
  // `naskahPenolakan()`.
  return kirim({
    ke: args.ke,
    perihal: 'Pemberitahuan Hasil Seleksi — Infarm',
    teks: naskahPenolakan({ nama: args.nama }),
  });
}

/** Hasil pengiriman jadwal interview — dua surat, dilaporkan terpisah. */
export type HasilJadwal = {
  /**
   * Surat undangan untuk kandidat. null = memang tidak dikirim lewat email —
   * kandidat dikabari HRD lewat WhatsApp (22 September 2026).
   */
  kandidat: HasilKirim | null;
  /**
   * Surat pemberitahuan internal, DIGABUNG: terkirim hanya kalau seluruh
   * penerimanya terkirim. null = tidak ada penerima internal.
   */
  internal: HasilKirim | null;
  /**
   * Hasil per penerima internal (H7c, temuan P12) — satu pesan satu penerima,
   * jadi tiap alamat punya hasilnya sendiri dan dicatat per baris.
   */
  internalPer: { ke: string; hasil: HasilKirim }[];
};

/**
 * Penerima surat internal jadwal interview: tamu yang tercatat + alamat
 * pengirim aplikasi, huruf kecil, tanpa kembar, tanpa alamat kandidat.
 *
 * SATU penyusun untuk pengiriman pertama dan "Kirim ulang" (H7c). Dulu kirim
 * ulang memakai `interviewGuests` apa adanya, jadi peserta berkas kalendernya
 * berbeda dari pengiriman pertama.
 */
export function penerimaInternalInterview(
  tamu: readonly string[],
  alamatPengirim: string | null | undefined,
  emailKandidat: string | null | undefined,
): string[] {
  const kandidat = (emailKandidat ?? '').toLowerCase().trim();
  return Array.from(
    new Set(
      [...tamu, alamatPengirim ?? null]
        .filter((v): v is string => Boolean(v))
        .map((v) => v.toLowerCase().trim())
        .filter((v) => v !== '' && v !== kandidat),
    ),
  );
}

/**
 * Jadwal interview: DUA surat berbeda, dan berkas kalender HANYA untuk internal.
 *
 * Kandidat menerima undangan ("kami undang Bapak/Ibu untuk interview").
 * Pewawancara dan HRD menerima pemberitahuan penugasan ("Anda dijadwalkan
 * mewawancarai X"), beserta keterangan kandidatnya.
 *
 * Awalnya ini satu surat dengan tembusan, dan itu keliru: pewawancara menerima
 * surat yang berbunyi "Selamat, Bapak/Ibu kami undang untuk mengikuti tahap
 * interview" — kalimat yang ditujukan ke pelamar, bukan ke dirinya. Memisahkan
 * suratnya juga menutup satu kebocoran kecil: dengan tembusan, kandidat melihat
 * seluruh alamat internal yang ikut diundang.
 *
 * Kedua surat membawa berkas jadwal dengan PENANDA ACARA YANG SAMA. Itu yang
 * membuat kalender semua penerima menunjuk ke satu acara — bukan tiga acara
 * terpisah yang kebetulan berjam sama, dan perubahan jadwal nanti menimpa
 * ketiganya sekaligus.
 *
 * TIDAK ikut dimatikan oleh `MAIL_PENOLAKAN_AKTIF`. Saklar itu menjaga surat
 * penolakan, yang menyangkut kebijakan bagaimana kabar buruk disampaikan.
 * Undangan interview adalah kebalikannya: menahannya berarti kandidat tidak
 * datang.
 *
 * Kandidat yang ditandai CADANGAN tidak pernah sampai ke sini — pemanggilnya
 * hanya menjalankan fungsi ini untuk keputusan INTERVIEW.
 */
export async function kirimJadwalInterview(args: {
  ke: string;
  nama: string | null;
  /** Nomor HP kandidat, untuk surat internal saja. */
  telepon?: string | null;
  /** Pewawancara dan alamat HRD. Menerima surat internal, bukan tembusan. */
  tembusan: string[];
  mulai: Date;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  catatan: string | null;
  posisi: string | null;
  /** Alamat halaman sesi di dashboard, untuk membaca hasil tes sebelum bertemu. */
  tautanSesi?: string | null;
  /**
   * Tautan Lembar Kandidat per penilai (email huruf kecil → URL /u). Penilai
   * menerima tautan miliknya sendiri; `tautanSesi` hanya untuk kotak HRD.
   */
  lembar?: ReadonlyMap<string, string>;
  /**
   * Tautan **form kandidat**, kalau diterbitkan bersama undangan ini
   * (29 Agustus 2026). Null = tidak disertakan.
   *
   * Ikut di surat yang SAMA, bukan surat kedua. Dua surat untuk satu orang
   * berarti satu di antaranya pasti ada yang lupa dibuka — dan yang datang
   * wawancara tanpa data dirinya terisi bukan orang yang tidak memenuhi syarat.
   */
  tautanForm?: string | null;
  /** Sampai kapan form itu bisa diisi. Ditulis terang-terangan dalam WIB. */
  formSampai?: Date | null;
  /** Penanda tetap acara & nomor revisinya, dari sesi yang bersangkutan. */
  uid: string;
  revisi: number;
  /** True kalau ini jadwal yang diperbarui, bukan yang pertama. */
  perubahan: boolean;
  /** T034: jadwal sebelum diubah, disebut di surat perubahan (kandidat & internal). */
  jadwalLama?: Date | null;
  /**
   * Penerima internal yang BENAR-BENAR dikirimi kali ini (H7c) — bagian dari
   * `tembusan`. Kosong/tidak disebut = semuanya. Dipakai "Kirim ulang" satu
   * baris: peserta berkas kalendernya tetap seluruh `tembusan`, yang dikirimi
   * cuma alamat baris itu.
   */
  internalKe?: string[];
  /** False = surat internal tidak dikirim kali ini ("Kirim ulang" baris kandidat). */
  kirimInternal?: boolean;
  /**
   * False = surat KANDIDAT tidak dikirim kali ini ("Kirim ulang" baris
   * internal), tanpa mengubah bunyi surat internalnya — beda dari
   * `kirimKeKandidat`, yang berarti kandidat memang dikabari lewat WhatsApp.
   */
  kirimSuratKandidat?: boolean;
  /**
   * False = kandidat TIDAK dikirimi email; ia dikabari HRD lewat WhatsApp
   * (22 September 2026, jalur langsung-ke-interview). `ke` tetap dipakai untuk
   * menyebut alamatnya di surat internal. Kandidat juga tidak dicantumkan
   * sebagai peserta di berkas kalendernya — ia tidak menerima berkas itu.
   */
  kirimKeKandidat?: boolean;
  /**
   * PEMBUKA surat kandidat dari template email TERSIMPAN, penandanya sudah
   * diisi (26 Oktober 2026 — `naskahEmailInterview()`). Null/tidak disebut =
   * template belum dibuat: surat kandidat TIDAK dikirim (`BELUM_DIATUR`).
   */
  naskahKandidat?: { perihal: string; isi: string } | null;
}): Promise<HasilJadwal> {
  const keKandidat = args.kirimKeKandidat !== false;
  const tujuanInternal =
    args.kirimInternal === false
      ? []
      : args.internalKe && args.internalKe.length > 0
        ? args.internalKe
        : args.tembusan;
  const smtp = readSmtpEnv();
  if (!smtp) {
    const belum: HasilKirim = {
      terkirim: false,
      sebab: 'BELUM_DIATUR',
      alasan: 'Pengaturan pengiriman email (SMTP_*) belum diisi.',
    };
    return {
      kandidat: keKandidat && args.kirimSuratKandidat !== false ? belum : null,
      internal: tujuanInternal.length ? belum : null,
      internalPer: tujuanInternal.map((ke) => ({ ke, hasil: belum })),
    };
  }

  const waktu = tulisWaktuWib(args.mulai);
  const judul = args.posisi
    ? `Interview ${args.posisi} — Infarm`
    : 'Interview Rekrutmen — Infarm';

  /**
    * Berkas kalender HANYA ikut di surat internal (23 September 2026, keputusan
    * HRD). Kandidat tidak lagi menerimanya.
    *
    * Sebabnya jam berakhir: satu acara kalender wajib punya jam mulai DAN jam
    * selesai, jadi berkasnya selalu menyebutkan jam berakhir — sementara yang
    * dikatakan ke kandidat "08.00 - Selesai", tanpa janji kapan usainya. Dua
    * kabar yang berbeda di satu surat membuat kandidat mempercayai yang salah.
    *
    * Kandidat juga TIDAK lagi dicantumkan sebagai peserta: ia tidak menerima
    * berkasnya, jadi jawaban "Ya/Tidak" darinya tidak akan pernah ada — dan
    * nama yang tercantum tanpa pernah bisa menjawab terbaca sebagai orang yang
    * mengabaikan undangan.
    */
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
    // Lingkungan uji: alamat uji saja, atau kosong — peserta asli yang
    // tertinggal di berkas kalender tetap menerima jawaban "Ya/Tidak".
    peserta: pesertaKalender(args.tembusan.map((email) => ({ email }))),
  });
  const lampiran = { isi: ics, metode: 'REQUEST' as const };

  // ---- Surat 1: untuk kandidat ----

  /**
   * SATU penyusun (`suratUndanganInterview()`, 26 Oktober 2026): pembuka dari
   * template email HRD, lalu tabel Hari & waktu · Tempat · Catatan, tombol
   * formulir, dan penutup tetap. Jam mulai saja, tanpa perkiraan lama dan
   * tanpa nama pewawancara — keduanya di surat internal (23 September 2026).
   *
   * Tanpa template tersimpan TIDAK ada surat kandidat: bunyi bawaan aplikasi
   * maupun teks WhatsApp tidak pernah lagi dipakai sebagai cadangan.
   */
  const naskah = args.naskahKandidat;
  const kandidat =
    !keKandidat || args.kirimSuratKandidat === false
      ? null
      : !naskah
        ? ({ terkirim: false, sebab: 'BELUM_DIATUR', alasan: PESAN_TEMPLATE_EMAIL_BELUM } as const)
        : await kirim({
            ke: args.ke,
            ...suratUndanganInterview({
              pembuka: naskah,
              mulai: args.mulai,
              lokasi: args.lokasi,
              catatan: args.catatan,
              tautanForm: args.tautanForm ?? null,
              formSampai: args.formSampai ?? null,
              perubahan: args.perubahan,
              jadwalLama: args.jadwalLama ?? null,
            }),
          });

  if (tujuanInternal.length === 0) return { kandidat, internal: null, internalPer: [] };

  // ---- Surat 2: untuk pewawancara & HRD ----

  // Lembar Kandidat (Oktober 2026): data kandidat cukup nama & posisi — email dan
  // nomor HP tidak lagi dikirim ke user/pewawancara (aturan E).
  const namaKandidat = args.nama ?? 'kandidat';
  const rincianInternal = [
    `Kandidat: ${namaKandidat}`,
    ...(args.posisi ? [`Posisi: ${args.posisi}`] : []),
    '',
    `Hari & waktu: ${waktu}`,
    `Durasi: ${args.menit} menit`,
    ...(args.lokasi ? [`Tempat: ${args.lokasi}`] : []),
    ...(args.pewawancara ? [`Pewawancara: ${args.pewawancara}`] : []),
  ];

  // SATU PESAN SATU PENERIMA (H7c, temuan P12). Hosting membatasi 20 penerima
  // per pesan, dan daftar tamu bisa memuat seluruh user lowongan (sampai 30)
  // ditambah alamat HRD — satu pesan berisi semuanya ditolak server tepat di
  // lowongan yang paling ramai. Berkas kalendernya tetap SAMA untuk semua:
  // peserta acara bukan penerima amplop, jadi kalender semua orang tetap
  // menunjuk satu acara. Dikirim berurutan, bukan bersamaan — server email
  // dipakai bersama sistem Infarm lain.
  /**
   * Blok tautan PER PENERIMA (Lembar Kandidat):
   *  - penilai (user lowongan yang punya tautan /u) → tautan Lembar miliknya;
   *  - kotak HRD (alamat pengirim) → tautan dashboard, HRD memang login;
   *  - selebihnya (email ketikan bebas) → satu kalimat, tanpa tautan.
   */
  const pengirim = smtp.SMTP_FROM_EMAIL.toLowerCase();
  const blokTautan = (ke: string): string[] => {
    const lembar = args.lembar?.get(ke.toLowerCase());
    if (lembar) {
      return [
        'Lembar kandidat berisi hasil tes dan tempat Anda menilai sesudah interview:',
        '',
        lembar,
        '',
        'Link ini bisa dibuka tanpa login dan khusus untuk Anda. Penilaian yang diisi lewat link ini tercatat atas nama Anda. Mohon tidak diteruskan kepada orang lain.',
        '',
      ];
    }
    if (ke.toLowerCase() === pengirim && args.tautanSesi) {
      return ['Hasil tes kandidat ini bisa dibaca sebelum pertemuan di:', '', args.tautanSesi, '', '(perlu login dashboard rekrutmen)', ''];
    }
    return ['Hasil tes dan penilaian kandidat dibaca tim rekrutmen di aplikasi.', ''];
  };
  const suratInternalUntuk = (ke: string) => ({
    perihal: args.perubahan
      ? `Perubahan jadwal interview: ${namaKandidat}`
      : `Jadwal interview: ${namaKandidat}`,
    teks: [
      args.perubahan
        ? keKandidat
          ? 'Jadwal interview berikut berubah. Undangan dengan jadwal baru sudah dikirim ke kandidat.'
          : 'Jadwal interview berikut berubah. Tim rekrutmen mengabari kandidat secara terpisah.'
        : keKandidat
          ? 'Anda dijadwalkan mengikuti interview berikut. Undangannya sudah dikirim ke kandidat.'
          : 'Anda dijadwalkan mengikuti interview berikut. Kandidat dikabari tim rekrutmen secara terpisah.',
      ...(args.perubahan && args.jadwalLama ? [`Jadwal sebelumnya: ${tulisWaktuWib(args.jadwalLama)}.`] : []),
      '',
      ...rincianInternal,
      '',
      ...(args.catatan
        ? [keKandidat ? 'Catatan yang dikirim ke kandidat:' : 'Catatan:', args.catatan, '']
        : []),
      ...blokTautan(ke),
      'Jadwalnya terlampir sebagai undangan kalender. Tambahkan ke kalender Anda lewat tombol di atas pesan ini.',
      '',
      'Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.',
    ].join('\n'),
    ics: lampiran,
  });
  const internalPer: { ke: string; hasil: HasilKirim }[] = [];
  for (const ke of tujuanInternal) {
    internalPer.push({ ke, hasil: await kirim({ ke, ...suratInternalUntuk(ke) }) });
  }

  return { kandidat, internal: gabungHasil(internalPer), internalPer };
}

/**
 * PEMBATALAN undangan kalender ke penilai (9j butir 11, Tahap 8) — kandidat
 * keluar dari tab Interview (Cadangkan, Tidak lolos, Mengundurkan diri) sebelum
 * interviewnya berlangsung.
 *
 * Berkasnya `METHOD:CANCEL` dengan PENANDA ACARA YANG SAMA dan revisi yang
 * dinaikkan pemanggil — itu yang membuat kalender penerima menghapus acara yang
 * sudah ada, bukan menambah acara baru. Satu pesan satu penerima (aturan 20
 * penerima per pesan, H7c). Kandidat TIDAK dikirimi: ia tidak pernah menerima
 * berkas kalender (23 September 2026), dan kabar untuknya lewat jalur
 * penolakan/cadangan masing-masing. Alasan keluar TIDAK disebut — itu catatan
 * internal HRD.
 */
export async function kirimPembatalanInterview(args: {
  /** Penerima yang dikirimi kali ini (satu alamat untuk "Kirim ulang"). */
  ke: string[];
  /** Seluruh peserta berkas kalender — sama dengan undangannya. */
  peserta: string[];
  nama: string | null;
  posisi: string | null;
  mulai: Date;
  menit: number;
  lokasi: string | null;
  uid: string;
  revisi: number;
}): Promise<{ ke: string; hasil: HasilKirim }[]> {
  const smtp = readSmtpEnv();
  if (!smtp) {
    const belum: HasilKirim = { terkirim: false, sebab: 'BELUM_DIATUR', alasan: 'Pengaturan pengiriman email (SMTP_*) belum diisi.' };
    return args.ke.map((ke) => ({ ke, hasil: belum }));
  }
  const judul = args.posisi ? `Interview ${args.posisi} — Infarm` : 'Interview Rekrutmen — Infarm';
  const ics = buatIcs({
    uid: args.uid,
    revisi: args.revisi,
    judul,
    mulai: args.mulai,
    menit: args.menit,
    lokasi: args.lokasi,
    keterangan: null,
    penyelenggara: { nama: smtp.SMTP_FROM_NAME, email: smtp.SMTP_FROM_EMAIL },
    peserta: pesertaKalender(args.peserta.map((email) => ({ email }))),
    dibatalkan: true,
  });
  const namaKandidat = args.nama ?? 'kandidat';
  const teks = [
    'Interview berikut DIBATALKAN — kandidat tidak melanjutkan ke tahap ini.',
    '',
    `Kandidat: ${namaKandidat}`,
    ...(args.posisi ? [`Posisi: ${args.posisi}`] : []),
    `Jadwal semula: ${tulisWaktuWib(args.mulai)}`,
    ...(args.lokasi ? [`Tempat: ${args.lokasi}`] : []),
    '',
    'Acaranya akan terhapus dari kalender Anda lewat berkas pembatalan terlampir. Tidak ada yang perlu Anda lakukan.',
  ].join('\n');
  const hasil: { ke: string; hasil: HasilKirim }[] = [];
  for (const ke of args.ke) {
    hasil.push({
      ke,
      hasil: await kirim({
        ke,
        perihal: `Interview dibatalkan: ${namaKandidat}`,
        teks,
        ics: { isi: ics, metode: 'CANCEL' as const },
      }),
    });
  }
  return hasil;
}

/** Terkirim hanya kalau semuanya terkirim; yang gagal disebut alamatnya. */
function gabungHasil(per: { ke: string; hasil: HasilKirim }[]): HasilKirim | null {
  if (per.length === 0) return null;
  const gagal = per.filter((p) => !p.hasil.terkirim);
  if (gagal.length === 0) return { terkirim: true };
  const pertama = gagal[0].hasil as Extract<HasilKirim, { terkirim: false }>;
  return {
    terkirim: false,
    sebab: pertama.sebab,
    alasan:
      gagal.length === per.length
        ? pertama.alasan
        : `${gagal.length} dari ${per.length} penerima gagal (${gagal.map((g) => g.ke).join(', ')}) — ${pertama.alasan}`,
  };
}

/**
 * Uji sambungan dan login SMTP TANPA mengirim surat apa pun.
 *
 * Dipakai `npm run cek:mail`. Sengaja memakai transporter() yang sama dengan
 * pengiriman sungguhan — kalau ujinya memakai konfigurasi sendiri, ia bisa lulus
 * sementara pengiriman aslinya tetap gagal.
 */
export async function cekSmtp(): Promise<HasilKirim> {
  if (suratDitahan()) {
    return { terkirim: false, sebab: 'DIMATIKAN', alasan: 'Lingkungan uji: surat ditahan, SMTP tidak disambungi.' };
  }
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
      'Kalau surat ini sampai, berarti pengaturan pengiriman sudah benar dan undangan tes bisa terkirim otomatis ke pelamar.',
      '',
      // Blok rincian dipasang sengaja: surat percobaan inilah cara memeriksa
      // bahwa tabel dua lajur dan daftar berbutir benar-benar tergambar rapi di
      // aplikasi email penerimanya, bukan cuma di layar yang mengarangnya.
      'Susunan yang dipakai surat-surat lain:',
      '',
      'Hari & waktu: Senin, 1 Januari 2027 pukul 08.00 WIB',
      'Durasi: 60 menit',
      'Tempat: Kantor Infarm',
      '',
      'Yang perlu diperhatikan:',
      '',
      '- Baris ini butir daftar.',
      '- Butir yang panjang akan melipat sendiri mengikuti lebar jendela pembacanya, bukan dipotong di tengah kalimat seperti sebelumnya.',
      '',
      'Tidak ada tindakan yang perlu dilakukan atas surat ini.',
    ].join('\n'),
  });
}

/** Untuk layar: apakah pengiriman siap dipakai, dan surat penolakan menyala. */
export function statusPengiriman() {
  return { smtpSiap: readSmtpEnv() !== null, penolakanMenyala: penolakanAktif() };
}

/**
 * Hasil tes kandidat untuk USER departemen pengguna.
 *
 * Dikirim bertahap: psikotes lebih dulu, ujian tulis menyusul. Tautannya SAMA
 * setiap kali — halamannya membaca hasil terkini, jadi kiriman kedua otomatis
 * ikut memuat yang pertama. Karena itu surat ini menyebutkan apa yang BARU,
 * bukan berpura-pura ini kiriman pertama.
 *
 * Peringatan ipsatif ikut DI SURATNYA, tidak cuma di halamannya. Sebagian orang
 * membaca surat lalu meneruskannya tanpa pernah membuka tautannya, dan
 * peringatan yang cuma ada di balik tautan tidak menolong siapa pun di situ.
 */
export async function kirimHasilKeUser(args: {
  ke: string;
  /** Nama user penerimanya, bukan nama kandidat. */
  nama: string | null;
  namaKandidat: string;
  posisi: string | null;
  link: string;
  berlakuSampai: Date;
  /**
   * T097 (18 November 2026): tautan penilai interview (`berlakuIkutProses`)
   * hidup selama proses kandidat berjalan — tanggal `berlakuSampai` di sana
   * cuma batas luar pengaman, jadi tidak disebut.
   */
  ikutProses?: boolean;
  /** Bagian yang sudah bisa dibaca sekarang, mis. ["Hasil psikotes"]. */
  bagian: string[];
  /** Bagian yang BARU sejak kiriman terakhir. Kosong = kiriman pertama. */
  bagianBaru: string[];
  /** Peringatan ipsatif, dari `src/lib/hasil-user.ts` — bukan diketik ulang. */
  peringatan: string;
}): Promise<HasilKirim> {
  const sapaan = args.nama?.trim() ? `Yth. ${args.nama.trim()},` : 'Yth. Bapak/Ibu,';
  const posisi = args.posisi?.trim() ? ` untuk posisi ${args.posisi.trim()}` : '';
  const batas = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(args.berlakuSampai);

  const susulan = args.bagianBaru.length > 0 && args.bagianBaru.length < args.bagian.length;

  return kirim({
    ke: args.ke,
    perihal: `Hasil Tes Kandidat: ${args.namaKandidat} — Infarm`,
    teks: [
      sapaan,
      '',
      susulan
        ? `Ada hasil tambahan kandidat ${args.namaKandidat}${posisi}:`
        : `Berikut hasil tes kandidat ${args.namaKandidat}${posisi}:`,
      '',
      ...(susulan ? args.bagianBaru : args.bagian).map((b) => `- ${b}`),
      '',
      susulan
        ? 'Linknya sama dengan sebelumnya, dan sekarang memuat semua hasil, termasuk yang lama:'
        : 'Silakan buka link berikut untuk membacanya:',
      '',
      args.link,
      '',
      'Link ini bisa dibuka langsung tanpa login.',
      '',
      args.ikutProses
        ? 'Link ini berlaku selama proses kandidat berjalan. Kalau ada hasil tahap berikutnya, kami kirimkan lagi lewat link yang sama.'
        : `Berlaku sampai ${batas} WIB. Kalau ada hasil tahap berikutnya, kami kirimkan lagi lewat link yang sama.`,
      '',
      'Cara membaca angkanya (penting):',
      '',
      // Peringatannya TIDAK dipotong-potong lagi. Ia satu paragraf utuh, dan
      // memotongnya tangan pada 72 huruf membuatnya patah di tengah kalimat
      // persis di bagian surat yang paling perlu dibaca sampai habis.
      args.peringatan,
      '',
      'Link ini berisi data pribadi pelamar dan khusus untuk Bapak/Ibu. Mohon tidak diteruskan kepada orang lain.',
      '',
      'Hormat kami,',
      'Tim Rekrutmen Infarm',
    ].join('\n'),
  });
}

/**
 * `bungkus()` DIBUANG (7 September 2026).
 *
 * Ia memotong paragraf pada 72 huruf supaya tidak "menggantung jauh ke kanan".
 * Kekhawatiran itu tidak terbukti — aplikasi email arus utama melipat sendiri —
 * sementara akibat buruknya terlihat di setiap surat yang terkirim: kalimat
 * patah di tengah, dan sisa lebar jendela pembacanya dibiarkan kosong.
 *
 * Yang menggantikannya bukan fungsi lain, melainkan tidak memotong sama sekali:
 * satu paragraf ditulis satu baris, dan yang melipat aplikasi email pembacanya
 * — pas dengan lebar yang benar-benar ia pakai.
 */
