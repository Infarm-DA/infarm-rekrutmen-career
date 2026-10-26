import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Memeriksa pengaturan mailbox lamaran (IMAP) dan pengiriman email (SMTP).
 *
 *   npm run cek:mail
 *   npm run cek:mail -- --kirim nama@infarm.co.id
 *
 * Tanpa --kirim, skrip ini TIDAK mengirim surat apa pun: ia hanya menyambung dan
 * login, lalu memutus. Aman dijalankan berulang kali.
 *
 * Dibuat karena tanpa alat ini satu-satunya cara mengetahui pengaturan sudah
 * benar adalah menekan "Lolos — buat link test" pada pelamar sungguhan, dan
 * kalau ternyata salah, suratnya tidak terkirim ke orang yang sedang menunggu.
 *
 * TIDAK menyentuh database, jadi bisa dijalankan walau Supabase sedang mati.
 */

/**
 * Memuat .env sendiri.
 *
 * Next.js memuatnya otomatis, tapi skrip yang dijalankan tsx tidak. Ditulis
 * seadanya di sini supaya tidak perlu menambah dependensi hanya untuk ini.
 * Nilai yang sudah ada di environment tidak ditimpa — supaya bisa diuji dengan
 * `SMTP_HOST=... npm run cek:mail` tanpa mengubah berkas.
 */
function muatEnv() {
  let isi: string;
  try {
    isi = readFileSync(resolve(process.cwd(), '.env'), 'utf8');
  } catch {
    console.log('Catatan: berkas .env tidak ditemukan, memakai environment yang ada saja.\n');
    return;
  }

  for (const baris of isi.split(/\r?\n/)) {
    const cocok = baris.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!cocok) continue;
    const kunci = cocok[1];
    if (process.env[kunci] !== undefined) continue;

    let nilai = cocok[2].trim();
    // Buang tanda kutip pembungkus, kalau ada.
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1);
    }
    process.env[kunci] = nilai;
  }
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}

/** Menyamarkan password di layar — outputnya sering ikut disalin ke chat. */
function samar(nilai: string) {
  return nilai.length <= 2 ? '••' : `${nilai[0]}${'•'.repeat(6)}${nilai[nilai.length - 1]}`;
}

const OK = '  [ OK ]';
const GAGAL = '  [GAGAL]';

async function cekImap(): Promise<boolean> {
  // Import ditunda sampai .env termuat: modul env memvalidasi isinya saat dimuat.
  const { readMailEnv } = await import('../src/lib/env');
  const cfg = readMailEnv();

  console.log('IMAP — membaca mailbox lamaran');
  if (!cfg) {
    // Tanggal salah ketik membuat SELURUH pengaturan mailbox dianggap tidak
    // sah, dan pesan bawaannya akan menyesatkan ke arah host/password.
    const sejak = process.env.IMAP_SEJAK;
    if (sejak && !/^\d{4}-\d{2}-\d{2}$/.test(sejak)) {
      console.log(`${GAGAL} IMAP_SEJAK="${sejak}" bukan format tanggal yang benar.`);
      console.log('        Harus YYYY-MM-DD, misalnya 2026-08-13. Kosongkan untuk tanpa batas.\n');
      return false;
    }
    console.log(`${GAGAL} IMAP_HOST / IMAP_USER / IMAP_PASSWORD belum lengkap di .env.`);
    console.log('        Selama kosong, tombol "Tarik email sekarang" tidak bisa dipakai.\n');
    return false;
  }

  console.log(`        host     : ${cfg.IMAP_HOST}:${cfg.IMAP_PORT}`);
  console.log(`        pengguna : ${cfg.IMAP_USER}`);
  console.log(`        password : ${samar(cfg.IMAP_PASSWORD)}`);
  console.log(`        folder   : ${cfg.IMAP_MAILBOX}`);
  console.log(
    `        sejak    : ${
      cfg.IMAP_SEJAK
        ? cfg.IMAP_SEJAK.toISOString().slice(0, 10)
        : 'TANPA BATAS — seluruh isi folder, termasuk email lama'
    }`,
  );

  const { ImapFlow } = await import('imapflow');
  const client = new ImapFlow({
    host: cfg.IMAP_HOST,
    port: cfg.IMAP_PORT,
    secure: cfg.IMAP_PORT === 993,
    auth: { user: cfg.IMAP_USER, pass: cfg.IMAP_PASSWORD },
    logger: false,
    greetingTimeout: 10_000,
    socketTimeout: 30_000,
  });

  try {
    await client.connect();
    console.log(`${OK} tersambung dan login berhasil.`);

    // Daftar folder ikut ditampilkan: kalau IMAP_MAILBOX salah ketik, dari sini
    // ketahuan nama yang benar tanpa perlu membuka webmail.
    const folder = await client.list();
    console.log(`        folder tersedia: ${folder.map((f) => f.path).join(', ')}`);

    const lock = await client.getMailboxLock(cfg.IMAP_MAILBOX, { readOnly: true });
    try {
      const kotak = client.mailbox;
      const jumlah = typeof kotak === 'object' ? kotak.exists : 0;
      console.log(`${OK} folder "${cfg.IMAP_MAILBOX}" terbuka, berisi ${jumlah} email.`);

      // Angkanya dihitung DENGAN batas tanggal, supaya yang dilaporkan sama
      // persis dengan yang nanti benar-benar ditarik. Jumlah tanpa batas ikut
      // ditampilkan sebagai pembanding — selisihnya itulah warisan lama yang
      // sengaja tidak diambil.
      const sejak = cfg.IMAP_SEJAK ? { since: cfg.IMAP_SEJAK } : {};
      const semuaBertanda = await client.search({ flagged: true }, { uid: true });
      const bertanda = await client.search({ flagged: true, ...sejak }, { uid: true });
      const n = Array.isArray(bertanda) ? bertanda.length : 0;
      const nSemua = Array.isArray(semuaBertanda) ? semuaBertanda.length : 0;

      if (cfg.IMAP_HANYA_BERTANDA) {
        console.log(`${OK} mode bendera menyala — ${n} email bertanda akan ditarik.`);
        if (nSemua > n) {
          console.log(
            `        ${nSemua - n} email bertanda lainnya dilewati karena lebih tua dari batas.`,
          );
        }
        if (n === 0) {
          console.log('        Belum ada yang ditandai, jadi belum ada yang bisa ditarik.');
        }
      } else {
        console.log(`        Mode: seluruh email baru di folder ini (${n} di antaranya bertanda).`);
        console.log('        Isi IMAP_HANYA_BERTANDA="true" untuk menarik yang bertanda saja.');
      }

      await laporSubjek(client, cfg.IMAP_SUBJEK_LAMARAN, cfg.IMAP_SEJAK);
    } finally {
      lock.release();
    }

    await client.logout();
    console.log('');
    return true;
  } catch (error) {
    const pesan = error instanceof Error ? error.message : String(error);
    console.log(`${GAGAL} ${pesan}`);
    console.log(`${jelaskan(pesan)}\n`);
    try {
      await client.logout();
    } catch {
      // Sambungannya memang sudah tidak sehat; tidak ada yang perlu dibereskan.
    }
    return false;
  }
}

/**
 * Melaporkan email mana yang lolos pola `Lamaran - Posisi - Nama`.
 *
 * Selalu dijalankan, bahkan saat modenya mati — supaya bisa dipastikan pelamar
 * memang sudah menulis subjek dengan format yang benar SEBELUM aturan itu
 * dinyalakan. Menyalakannya duluan lalu tidak ada yang tertarik cuma bikin
 * bingung.
 */
async function laporSubjek(
  client: { search: (q: object, o: object) => Promise<unknown>; fetch: (r: string, q: object, o: object) => AsyncIterable<{ envelope?: { subject?: string } }> },
  menyala: boolean,
  sejakTanggal: Date | null,
) {
  const { subjekLamaranDikenali } = await import('../src/lib/subjek-lamaran');

  const sejak = sejakTanggal ? { since: sejakTanggal } : {};
  const hasil = await client.search({ subject: 'Lamaran', ...sejak }, { uid: true });
  const uids = Array.isArray(hasil) ? (hasil as number[]) : [];

  if (uids.length === 0) {
    console.log(
      menyala
        ? '        Aturan subjek menyala, tapi belum ada email yang subjeknya memuat "Lamaran".'
        : '        Belum ada email yang subjeknya memuat "Lamaran".',
    );
    return;
  }

  const cocok: string[] = [];
  let tidakCocok = 0;
  for await (const msg of client.fetch(uids.join(','), { uid: true, envelope: true }, { uid: true })) {
    const subjek = msg.envelope?.subject ?? '';
    if (subjekLamaranDikenali(subjek)) cocok.push(subjek);
    else tidakCocok += 1;
  }

  if (menyala) {
    console.log(`${OK} aturan subjek menyala — ${cocok.length} email cocok pola akan ikut ditarik.`);
  } else {
    console.log(`        ${cocok.length} email cocok pola "Lamaran - Posisi - Nama" (aturannya MATI).`);
    console.log('        Isi IMAP_SUBJEK_LAMARAN="true" supaya ikut ditarik tanpa perlu bendera.');
  }
  for (const s of cocok.slice(0, 5)) console.log(`          cocok  : ${s}`);
  if (cocok.length > 5) console.log(`          … dan ${cocok.length - 5} lagi`);
  if (tidakCocok > 0) {
    console.log(`          ${tidakCocok} email memuat kata "Lamaran" tapi formatnya tidak cocok.`);
  }
}

async function cekSmtpKoneksi(kirimKe?: string): Promise<boolean> {
  const { readSmtpEnv, penolakanAktif } = await import('../src/lib/env');
  const { cekSmtp, kirimUji } = await import('../src/lib/mailer');
  const cfg = readSmtpEnv();

  console.log('SMTP — mengirim undangan tes');
  if (!cfg) {
    console.log(`${GAGAL} SMTP_HOST / SMTP_USER / SMTP_PASSWORD / SMTP_FROM_EMAIL belum lengkap.`);
    console.log('        Link tes tetap dibuat dan muncul di layar, hanya tidak terkirim.\n');
    return false;
  }

  console.log(`        host     : ${cfg.SMTP_HOST}:${cfg.SMTP_PORT}`);
  console.log(`        pengguna : ${cfg.SMTP_USER}`);
  console.log(`        password : ${samar(cfg.SMTP_PASSWORD)}`);
  console.log(`        pengirim : ${cfg.SMTP_FROM_NAME} <${cfg.SMTP_FROM_EMAIL}>`);
  console.log(`        balas ke : ${cfg.SMTP_REPLY_TO ?? cfg.SMTP_FROM_EMAIL}`);

  // Alamat pengirim beda domain hampir pasti ditolak server atau masuk spam,
  // dan itu baru ketahuan setelah pelamar tidak menerima apa-apa.
  const domainUser = cfg.SMTP_USER.split('@')[1]?.toLowerCase();
  const domainFrom = cfg.SMTP_FROM_EMAIL.split('@')[1]?.toLowerCase();
  if (domainUser && domainFrom && domainUser !== domainFrom) {
    console.log(
      `  [PERIKSA] SMTP_FROM_EMAIL memakai domain "${domainFrom}", sedangkan akun ` +
        `pengirimnya "${domainUser}". Server biasanya menolak ini.`,
    );
  }

  const hasil = await cekSmtp();
  if (!hasil.terkirim) {
    console.log(`${GAGAL} ${hasil.alasan}`);
    console.log(`${jelaskan(hasil.alasan)}\n`);
    return false;
  }
  console.log(`${OK} tersambung dan login berhasil (belum ada surat yang dikirim).`);

  if (kirimKe) {
    const uji = await kirimUji(kirimKe);
    if (uji.terkirim) {
      console.log(`${OK} surat percobaan dikirim ke ${kirimKe} — periksa kotak masuknya.`);
      console.log('        Kalau tidak ada, lihat juga folder spam.');
    } else {
      console.log(`${GAGAL} surat percobaan gagal: ${uji.alasan}`);
      console.log('');
      return false;
    }
  } else {
    console.log('        Tambahkan --kirim alamat@anda untuk benar-benar mengirim percobaan.');
  }

  console.log(
    penolakanAktif()
      ? '        Surat penolakan: MENYALA — pelamar yang tidak lolos akan dikirimi kabar.'
      : '        Surat penolakan: dimatikan (MAIL_PENOLAKAN_AKTIF bukan "true").',
  );
  console.log('');
  return true;
}

/** Menerjemahkan pesan error server jadi langkah yang bisa ditindaklanjuti. */
function jelaskan(pesan: string): string {
  const p = pesan.toLowerCase();

  if (p.includes('authentication') || p.includes('login') || p.includes('535')) {
    return (
      '        Sambungan ke server berhasil, tetapi pengguna/password ditolak.\n' +
      '        Coba login ke webmail dengan pasangan yang sama untuk memastikan.\n' +
      '        Kalau berulang kali salah, cPanel bisa memblokir alamat internet Anda —\n' +
      '        buka cPanel > IP Blocker untuk melepasnya.'
    );
  }
  if (p.includes('enotfound') || p.includes('getaddrinfo')) {
    return '        Nama host tidak dikenali. Periksa ejaan IMAP_HOST / SMTP_HOST.';
  }
  if (p.includes('timeout') || p.includes('etimedout')) {
    return (
      '        Server tidak menjawab. Biasanya port salah, atau jaringan kantor\n' +
      '        memblokir port tersebut. Coba dari jaringan lain.'
    );
  }
  if (p.includes('econnrefused')) {
    return '        Server menolak sambungan di port itu. Periksa nomor portnya.';
  }
  if (p.includes('certificate') || p.includes('self signed')) {
    return (
      '        Sertifikat keamanan server tidak cocok dengan nama host.\n' +
      '        Pakai nama host yang tertera di sertifikat (mis. mail.infarm.co.id).'
    );
  }
  if (p.includes('nonexistent') || p.includes('does not exist')) {
    return '        Nama folder tidak ada. Lihat daftar folder yang tercetak di atas.';
  }
  return '        Salin pesan di atas apa adanya kalau perlu ditanyakan ke penyedia hosting.';
}

async function main() {
  muatEnv();
  const kirimKe = arg('kirim');

  console.log('Memeriksa pengaturan email sistem rekrutmen Infarm\n');

  const imapOk = await cekImap();
  const smtpOk = await cekSmtpKoneksi(kirimKe);

  if (imapOk && smtpOk) {
    console.log('Keduanya siap dipakai.');
    return;
  }

  console.log('Ada yang belum siap — lihat keterangan di atas.');
  console.log('Panduan pengisian ada di .env.example.');
  // Sengaja tidak keluar dengan kode error: bagian yang belum diisi adalah
  // keadaan yang wajar, bukan kerusakan.
}

main().catch((e) => {
  console.error('Pemeriksaan berhenti karena kesalahan tak terduga:');
  console.error(e);
  process.exit(1);
});
