/**
 * Pembuat berkas undangan kalender (format iCalendar / .ics).
 *
 * Dipakai mengirim jadwal interview. Gmail mengenali lampiran ini dan langsung
 * menampilkan kotak jadwal beserta tombol "Ya / Mungkin / Tidak" di dalam
 * suratnya, lalu memasukkannya ke Google Calendar penerima. Outlook, Apple
 * Calendar, dan aplikasi email ponsel memperlakukannya dengan cara yang sama.
 *
 * Dipilih daripada menulis langsung ke Google Calendar lewat API karena satu
 * alasan yang menentukan: cara ini juga masuk ke kalender KANDIDAT, apa pun
 * layanan email yang dia pakai. Sambungan langsung hanya menulis ke kalender
 * HRD, sehingga kandidat tetap harus diundang terpisah — pekerjaannya jadi dua
 * kali, dan yang paling perlu diingatkan justru tidak terbantu.
 *
 * Ditulis sendiri, bukan memakai pustaka: formatnya beberapa puluh baris teks
 * dan yang kita butuhkan hanya satu jenis acara.
 */

/** Zona waktu perusahaan. Seluruh jadwal dibaca dan ditulis dalam waktu ini. */
export const ZONA_WIB = 'Asia/Jakarta';

export type UndanganKalender = {
  /** Penanda tetap acara. Harus sama setiap kali jadwal yang sama dikirim ulang. */
  uid: string;
  /** Nomor revisi. Naik setiap jadwal diperbarui, supaya kalender mau menimpa. */
  revisi: number;
  judul: string;
  mulai: Date;
  menit: number;
  /** Alamat kantor atau tautan rapat daring. */
  lokasi?: string | null;
  keterangan?: string | null;
  penyelenggara: { nama: string; email: string };
  /** Kandidat dan siapa pun yang ikut diundang. */
  peserta: Array<{ nama?: string | null; email: string }>;
  /** True untuk membatalkan acara yang sudah pernah dikirim. */
  dibatalkan?: boolean;
};

/**
 * Waktu iCalendar dalam UTC, mis. 20260820T070000Z.
 *
 * Sengaja selalu UTC, bukan waktu lokal dengan penanda zona: bentuk ini tidak
 * membutuhkan definisi zona waktu di dalam berkas, dan setiap kalender
 * menampilkannya kembali menurut zona penerimanya sendiri — kandidat yang sedang
 * di luar negeri tetap melihat jam yang benar untuk dirinya.
 */
function waktuUtc(d: Date): string {
  return `${d.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
}

/**
 * Membersihkan teks agar aman ditaruh sebagai nilai properti.
 *
 * Titik koma, koma, dan garis miring terbalik adalah pemisah dalam format ini;
 * kalau ikut apa adanya, satu koma pada nama pewawancara sudah cukup membuat
 * seluruh undangan gagal dibaca. Baris baru harus jadi "\n" harfiah.
 */
function aman(teks: string): string {
  return teks
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    // BUG-025: CR tunggal juga pemutus baris bagi sebagian pembaca kalender —
    // dulu lolos apa adanya, dan teks sesudahnya terbaca sebagai properti baru.
    .replace(/\r\n|\r|\n/g, '\\n')
    // Karakter kontrol lain tidak punya arti di nilai teks (RFC 5545 3.3.11).
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
}

/**
 * Nilai PARAMETER (mis. `CN=`) ditulis dalam tanda kutip ganda (RFC 5545
 * 3.2) — escape `\;` tidak berlaku di sana, dan titik dua tanpa kutip memutus
 * parameter dari nilainya: "Budi: HRD" membuat `mailto:` hilang. Tanda kutip
 * dan karakter kontrol tidak boleh ada di dalamnya, jadi dibuang.
 */
function parameter(teks: string): string {
  // eslint-disable-next-line no-control-regex
  return `"${teks.replace(/["\x00-\x1f\x7f]/g, '')}"`;
}

/**
 * Melipat baris yang lebih dari 75 oktet, sesuai RFC 5545.
 *
 * Baris panjang yang tidak dilipat membuat sebagian aplikasi kalender menolak
 * seluruh berkasnya, bukan sekadar memotong barisnya. Perhitungannya memakai
 * oktet, bukan jumlah huruf — nama berhuruf non-ASCII memakan lebih dari satu.
 */
function lipat(baris: string): string {
  const buf = Buffer.from(baris, 'utf8');
  if (buf.length <= 75) return baris;

  const potongan: string[] = [];
  let mulai = 0;
  // Batas pertama 75 oktet, berikutnya 74 karena tiap sambungan diawali spasi.
  let batas = 75;
  while (mulai < buf.length) {
    let akhir = Math.min(mulai + batas, buf.length);
    // Jangan memotong di tengah satu huruf multi-oktet: mundur sampai awal huruf.
    while (akhir > mulai && akhir < buf.length && (buf[akhir] & 0xc0) === 0x80) akhir -= 1;
    potongan.push(buf.subarray(mulai, akhir).toString('utf8'));
    mulai = akhir;
    batas = 74;
  }
  return potongan.join('\r\n ');
}

/**
 * Menyusun isi berkas .ics untuk satu acara.
 *
 * METHOD:REQUEST menandai berkas ini sebagai undangan yang meminta jawaban —
 * itulah yang memunculkan tombol "Ya / Mungkin / Tidak" di Gmail. Tanpa itu,
 * jadwalnya hanya tampil sebagai lampiran biasa yang harus dibuka sendiri.
 */
export function buatIcs(u: UndanganKalender): string {
  const selesai = new Date(u.mulai.getTime() + u.menit * 60 * 1000);
  const metode = u.dibatalkan ? 'CANCEL' : 'REQUEST';

  const baris: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Infarm//Sistem Rekrutmen//ID',
    'CALSCALE:GREGORIAN',
    `METHOD:${metode}`,
    'BEGIN:VEVENT',
    `UID:${u.uid}`,
    `SEQUENCE:${u.revisi}`,
    // DTSTAMP = kapan undangan ini disusun, bukan kapan acaranya. Wajib ada.
    `DTSTAMP:${waktuUtc(new Date())}`,
    `DTSTART:${waktuUtc(u.mulai)}`,
    `DTEND:${waktuUtc(selesai)}`,
    `SUMMARY:${aman(u.judul)}`,
    `STATUS:${u.dibatalkan ? 'CANCELLED' : 'CONFIRMED'}`,
    `ORGANIZER;CN=${parameter(u.penyelenggara.nama)}:mailto:${u.penyelenggara.email}`,
  ];

  if (u.lokasi) baris.push(`LOCATION:${aman(u.lokasi)}`);
  if (u.keterangan) baris.push(`DESCRIPTION:${aman(u.keterangan)}`);

  for (const p of u.peserta) {
    const nama = p.nama ? `;CN=${parameter(p.nama)}` : '';
    // RSVP=TRUE meminta jawaban; tanpa ini sebagian kalender memasukkan acara
    // tanpa pernah menanyakan kesediaan penerimanya.
    baris.push(
      `ATTENDEE${nama};ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE:mailto:${p.email}`,
    );
  }

  if (!u.dibatalkan) {
    // Pengingat 1 jam sebelum acara, dipasang di sisi penerima.
    baris.push(
      'BEGIN:VALARM',
      'TRIGGER:-PT1H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${aman(u.judul)}`,
      'END:VALARM',
    );
  }

  baris.push('END:VEVENT', 'END:VCALENDAR');

  // Akhir baris WAJIB CRLF. Sebagian aplikasi kalender menolak berkas yang
  // hanya memakai LF, dan penolakannya tidak memberi pesan apa pun.
  return `${baris.map(lipat).join('\r\n')}\r\n`;
}

/** Penanda tetap satu acara interview, diturunkan dari id sesinya. */
export function uidInterview(sessionId: string, domain: string): string {
  return `interview-${sessionId}@${domain}`;
}

/**
 * Membaca isian tanggal-dan-jam dari formulir sebagai waktu WIB.
 *
 * Kotak isian di browser mengirim "2026-08-20T14:00" tanpa keterangan zona.
 * Kalau langsung diserahkan ke `new Date()`, server Vercel yang berjalan di UTC
 * akan membacanya sebagai jam 14:00 UTC — jadwal kandidat meleset tujuh jam.
 * Karena itu zonanya dipasang di sini secara tegas.
 */
export function bacaWaktuWib(teks: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(teks)) return null;
  const d = new Date(`${teks}:00+07:00`);
  if (Number.isNaN(d.getTime())) return null;
  // BUG-021: `Date` menggeser tanggal yang tidak ada (31 Februari → 3 Maret,
  // T24:00 → hari berikutnya) tanpa galat. Hasilnya dibaca ulang dalam WIB dan
  // harus sama persis dengan yang diketik — aturan `periksaTanggalBuka()`.
  const wib = new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 16);
  return wib === teks ? d : null;
}

/**
 * `YYYY-MM-DD` -> titik waktu AWAL hari itu menurut WIB.
 *
 * Pasangan `akhirHariWib()` di `sesi-buka.ts`, dan bedanya bukan gaya: yang itu
 * untuk batas berlaku ("sampai tanggal 28" harus mencakup seluruh tanggal 28),
 * yang ini untuk tanggal kejadian yang jamnya memang tidak diketahui.
 *
 * Kenapa perlu ada: `new Date(2026, 8, 4)` menghasilkan tengah malam menurut
 * **zona mesin yang menjalankannya**. Di laptop ber-WIB hasilnya 00.00 WIB; di
 * Vercel yang berjam UTC hasilnya 00.00 UTC — yang terbaca **07.00 WIB** di
 * layar. Tanggal yang sama yang diketik orang yang sama menghasilkan dua titik
 * waktu berbeda tergantung di mana ia disimpan, dan tidak ada error yang muncul
 * saat itu terjadi.
 *
 * Jam 00.00 dipilih dengan sengaja, bukan jam kerja: HRD hanya mengetik
 * TANGGAL, jadi jamnya memang tidak diketahui. 00.00 terbaca sebagai "tidak ada
 * jamnya"; jam mana pun yang lain terbaca seperti waktu sungguhan yang tidak
 * pernah dikatakan siapa pun.
 *
 * Tanggal yang tidak ada di kalender dikembalikan `null` — `new Date` menggeser
 * "2026-02-31" jadi 3 Maret tanpa satu pun keluhan.
 */
export function awalHariWib(tanggal: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
  const d = new Date(`${tanggal}T00:00:00.000+07:00`);
  if (Number.isNaN(d.getTime())) return null;

  const kembali = new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return kembali === tanggal ? d : null;
}

/**
 * `YYYY-MM-DD` + JAM SAAT INI menurut WIB (7 September 2026, permintaan HRD).
 *
 * Menggantikan `awalHariWib()` pada jalur yang MENYIMPAN tanggal lamaran. Kolom
 * Diterima dulu berbunyi "00.00" untuk setiap lamaran ketikan — jujur secara
 * teknis (yang diketik HRD memang cuma tanggal), tapi di layar ia terbaca
 * seperti jam sungguhan yang mustahil: tidak ada lamaran yang benar-benar masuk
 * tengah malam, apalagi seluruhnya.
 *
 * Yang ditukar disebutkan terang-terangan: pada lamaran yang ditanggali MUNDUR,
 * jam yang tersimpan adalah jam HRD mengetiknya, bukan jam kejadiannya.
 * Tanggalnya tetap yang diketik HRD — dan tanggal itulah yang dipakai menghitung
 * "diam N hari" serta lama proses per lowongan, jadi tidak ada angka yang
 * berubah artinya.
 *
 * `sekarang` DITERIMA sebagai argumen, tidak dibaca sendiri dari jam mesin:
 * fungsinya harus murni supaya bisa diuji, dan satu impor bisa memberikan jam
 * yang sama untuk seluruh barisnya — ratusan lamaran yang masuk dalam satu
 * penekanan tombol memang satu kejadian, bukan ratusan.
 *
 * Milidetiknya SENGAJA ikut. Tanpa itu, menyimpan tepat pukul 07.00.00 WIB
 * menghasilkan `00:00:00.000` UTC — penanda yang dipakai `npm run
 * rapikan:tanggal` untuk mengenali baris lama yang perlu digeser. Dengan
 * milidetik ikut, kebetulan itu praktis tidak mungkin.
 */
export function tanggalWibJamSimpan(tanggal: string, sekarang: Date): Date | null {
  const awal = awalHariWib(tanggal);
  if (!awal) return null;

  // WIB tidak pernah punya waktu musim panas, jadi menggeser +7 jam lalu membaca
  // bagian UTC-nya sama persis dengan membaca jam dindingnya. Cara yang sama
  // dipakai `awalHariWib()` di atas.
  const wib = new Date(sekarang.getTime() + 7 * 60 * 60 * 1000);
  const sejakTengahMalam =
    wib.getUTCHours() * 3_600_000 +
    wib.getUTCMinutes() * 60_000 +
    wib.getUTCSeconds() * 1_000 +
    wib.getUTCMilliseconds();

  return new Date(awal.getTime() + sejakTengahMalam);
}

/** Tanggal & jam untuk dibaca manusia, selalu dalam WIB. */
export function tulisWaktuWib(d: Date): string {
  const teks = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: ZONA_WIB,
  }).format(d);
  return `${teks} WIB`;
}

/** Isian kotak tanggal-dan-jam di browser, dikembalikan dalam WIB. */
export function untukKotakIsian(d: Date): string {
  const bagian = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: ZONA_WIB,
  }).formatToParts(d);
  const ambil = (jenis: string) => bagian.find((p) => p.type === jenis)?.value ?? '';
  // Tengah malam dilaporkan "24" oleh sebagian mesin; kotak isian menolaknya.
  const jam = ambil('hour') === '24' ? '00' : ambil('hour');
  return `${ambil('year')}-${ambil('month')}-${ambil('day')}T${jam}:${ambil('minute')}`;
}
