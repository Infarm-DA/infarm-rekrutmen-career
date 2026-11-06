/**
 * Lingkungan UJI (staging) versus produksi — keputusan HRD 21 Oktober 2026.
 *
 * Murni: tidak membaca apa pun selain argumen yang diberikan (bawaannya
 * `process.env`), jadi `npm run cek:lingkungan` bisa mengujinya tanpa database.
 *
 * Dipakai di tiga tempat, dan ketiganya harus membaca aturan yang SAMA:
 *  - `env.ts` saat boot — aplikasi uji yang menunjuk database produksi menolak
 *    start, bukan diam-diam berjalan;
 *  - `mailer.ts` — di lingkungan uji tidak ada surat yang sampai ke orang
 *    sungguhan (lihat `surat-uji.ts`);
 *  - skrip staging (`scripts/_staging.ts`) — seed dan uji alur menolak
 *    produksi sebelum menyambung.
 *
 * Kenapa dipaksa kode, bukan "hati-hati": yang paling mungkin terjadi bukan
 * orang yang sengaja menguji di produksi, melainkan satu URL yang tertempel di
 * kotak yang salah. Itu tidak memunculkan error apa pun — yang muncul cuma
 * pelamar sungguhan yang menerima surat penolakan dari skenario uji.
 */

import { alamatEmailAman } from './alamat-email';

/**
 * Project ref Supabase PRODUKSI. Bukan rahasia — ia bagian dari setiap URL
 * proyeknya — dan ditulis tetap justru supaya pemeriksaannya tidak bergantung
 * pada variabel yang bisa lupa diisi.
 */
export const PRODUKSI_REF = 'aeadrpxrfyavguiemxpn';

/** Project ref Supabase STAGING — satu-satunya database yang boleh dipakai Preview Vercel. */
export const STAGING_REF = 'urckafwpgzgbvdyyjwjj';

/** Alamat aplikasi produksi. Link dari lingkungan uji yang menunjuk ke sini mendarat di produksi. */
export const HOST_PRODUKSI = ['infarm-rekrutmen.vercel.app'];

function hostProduksi(alamat: string | undefined): boolean {
  if (!alamat?.trim()) return false;
  try {
    return HOST_PRODUKSI.includes(new URL(alamat.trim()).hostname.toLowerCase());
  } catch {
    return false;
  }
}

type Env = Record<string, string | undefined>;

/**
 * Lingkungan uji = `APP_LINGKUNGAN=staging`, ATAU deployment Preview Vercel.
 *
 * Preview ikut dihitung walau variabelnya lupa diisi: kesalahan ke arah itu
 * cuma membuat surat Preview tertahan, sedangkan kesalahan ke arah sebaliknya
 * mengirim surat uji ke pelamar sungguhan.
 */
export function lingkunganUji(e: Env = process.env): boolean {
  return e.APP_LINGKUNGAN === 'staging' || e.VERCEL_ENV === 'preview';
}

/**
 * Project ref Supabase dari URL database atau URL proyek. Tiga bentuk yang
 * dipakai Supabase:
 *
 *   postgresql://postgres.<ref>:…@aws-0-….pooler.supabase.com:6543/postgres
 *   postgresql://postgres:…@db.<ref>.supabase.co:5432/postgres
 *   https://<ref>.supabase.co
 *
 * null = bukan URL Supabase yang dikenali (mis. Postgres lokal).
 */
export function refSupabase(url: string | undefined): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const nama = decodeURIComponent(u.username);
  const dariNama = /^postgres\.([a-z0-9]+)$/.exec(nama);
  if (dariNama) return dariNama[1];
  const host = u.hostname.toLowerCase();
  const dariHost = /^(?:db\.)?([a-z0-9]+)\.supabase\.co$/.exec(host);
  return dariHost ? dariHost[1] : null;
}

/** Alamat tujuan pengalihan surat uji, atau null kalau surat ditahan. */
export function alamatAlihan(e: Env = process.env): string | null {
  // Di Preview surat hanya boleh ke daftar izin (keputusan pemilik 6 November 2026);
  // alihan bisa menunjuk alamat apa saja, jadi tidak berlaku di sana.
  if (e.VERCEL_ENV === 'preview') return null;
  const v = e.MAIL_ALIHKAN_KE?.trim();
  return v ? v : null;
}

/**
 * Kotak surat PRODUKSI — tempat lamaran sungguhan masuk dan dari mana surat
 * ke pelamar sungguhan dikirim. Lingkungan uji tidak boleh menarik dari sini
 * maupun mengirim atas namanya (keputusan HRD 21 Oktober 2026: staging punya
 * kotak sendiri, "email B", dengan kandidat tipu-tipu).
 */
export const KOTAK_PRODUKSI = ['hrd@infarm.co.id'];

/**
 * Akun SMTP uji yang memakai kotak produksi. Dikenali dari ALAMATnya, tanpa rahasia apa pun
 * (dikonfirmasi pemilik 6 November 2026). Host tidak bisa dipakai: kotak uji Infarm memakai
 * server yang sama dengan produksi. Lapis kedua sesudah penolakan saat boot.
 */
export function smtpUjiKotakProduksi(e: Env = process.env): boolean {
  return lingkunganUji(e) && [e.SMTP_USER, e.SMTP_FROM_EMAIL, e.SMTP_REPLY_TO].some(kotakProduksi);
}

const kotakProduksi = (alamat: string | undefined) =>
  !!alamat && KOTAK_PRODUKSI.includes(alamat.trim().toLowerCase());

/**
 * Penarikan lamaran (IMAP) di lingkungan uji: boleh HANYA dari kotak yang
 * bukan produksi. Kotak produksi bahkan ditolak saat boot (lihat bawah); ini
 * lapis keduanya.
 */
export function imapUjiDiizinkan(e: Env = process.env): boolean {
  return lingkunganUji(e) && !!e.IMAP_USER?.trim() && !kotakProduksi(e.IMAP_USER);
}

/**
 * Preview dengan kotak uji sendiri ("email B", kandidat tipu-tipu — keputusan
 * HRD 21 Oktober 2026): surat dikirim LANGSUNG ke tujuannya, dari email B,
 * seperti produksi. Harus dinyalakan TEGAS lewat `MAIL_UJI_KIRIM_LANGSUNG=true`;
 * tanpa itu surat staging tetap ditahan/dialihkan. Pengirimnya dijamin bukan
 * kotak produksi oleh `periksaLingkungan()`.
 */
export function kirimLangsungUji(e: Env = process.env): boolean {
  return lingkunganUji(e) && e.MAIL_UJI_KIRIM_LANGSUNG === 'true';
}

const POLA_SATU_ALAMAT = /^[^\s,;@<>]+@[^\s,;@<>]+\.[^\s,;@<>]+$/;

/**
 * Daftar tujuan yang DIIZINKAN untuk kirim langsung staging (keputusan HRD
 * 22 Oktober 2026, K2 — temuan audit 4 / N4).
 *
 * Kirim langsung tanpa daftar membuat staging bisa mengirim ke alamat apa pun
 * yang diketik di sana — termasuk pelamar sungguhan yang kebetulan melamar ke
 * kotak uji, atau alamat user peminta yang tersalin dari produksi. Sekarang
 * hanya domain di bawah ini plus alamat di `MAIL_UJI_IZIN_TUJUAN` (dipisah
 * koma); tujuan lain DITAHAN dan dicatat (`alihkanSurat()`).
 *
 * Domainnya dicocokkan PERSIS, tanpa subdomain: `x@mail.infarm.co.id` bukan
 * kotak Infarm yang dikenal, dan "cocok akhiran" juga meloloskan
 * `x@bukaninfarm.co.id`.
 */
export const IZIN_DOMAIN_UJI = ['infarm.co.id', 'contoh.test'];

/**
 * Domain yang otomatis diizinkan. Di PREVIEW tidak ada (keputusan pemilik 6 November 2026, uji
 * end-to-end dengan surat sungguhan): hanya alamat yang disebut di `MAIL_UJI_IZIN_TUJUAN`.
 * `infarm.co.id` berisi karyawan sungguhan, dan `contoh.test` tidak punya kotak surat, jadi
 * mengirim ke sana cuma memakan jatah hosting yang dipakai bersama produksi. Daftar kosong =
 * semua surat ditahan. `dev:staging` di laptop tetap memakai aturan K2.
 */
export function domainIzinUji(e: Env = process.env): readonly string[] {
  return e.VERCEL_ENV === 'preview' ? [] : IZIN_DOMAIN_UJI;
}

/** Alamat tambahan dari env, huruf kecil. Isian yang bukan alamat ditolak saat boot. */
export function alamatIzinUji(e: Env = process.env): string[] {
  return (e.MAIL_UJI_IZIN_TUJUAN ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * `Nama <a@b.c>` → `a@b.c`, huruf kecil. Kosong kalau bentuknya tidak bisa
 * dibaca dengan SATU cara saja.
 *
 * Bagian nama boleh ada, tapi tanpa karakter yang dibaca khusus pengurai
 * alamat nodemailer (`< > @ " ( ) , ; :`) — kalau tidak, kita dan nodemailer
 * bisa membaca tujuan yang berbeda dari teks yang sama (GHSA-cc9r-2j5m-2m83,
 * -8c8m-p3m8-cjg8, -85x2-q946-cp5h, 28 Oktober 2026).
 */
export function alamatSaja(tujuan: string): string {
  const s = tujuan.trim();
  const m = /^([^<>@"(),;:]*)<([^<>]+)>$/.exec(s);
  const alamat = m ? m[2] : s;
  return alamatEmailAman(alamat) ? alamat.trim().toLowerCase() : '';
}

/**
 * Keterangan lencana STAGING di bilah atas, mengikuti mode surat yang SEDANG
 * menyala (22 Oktober 2026, temuan uji F1/F2 — sebelumnya selalu berbunyi
 * "dialihkan" walau kirim langsung menyala). Urutannya sama dengan
 * `alihkanSurat()` + `suratDitahan()`: tanpa SMTP sungguhan apa pun = ditahan.
 * Alamat di daftar izin tidak ditampilkan, hanya jumlahnya.
 */
export function keteranganLencanaUji(e: Env, smtpAda: boolean): string {
  if (smtpAda && kirimLangsungUji(e)) {
    const dari = e.SMTP_FROM_EMAIL?.trim() || 'kotak uji';
    const n = alamatIzinUji(e).length;
    const domain = domainIzinUji(e);
    if (domain.length === 0 && n === 0) return 'Lingkungan uji — daftar izin kosong, semua surat ditahan.';
    return (
      `Lingkungan uji — surat dikirim langsung dari ${dari}, hanya ke ${domain.length > 0 ? domain.join(', ') : `${n} alamat di MAIL_UJI_IZIN_TUJUAN`}` +
      `${domain.length > 0 && n > 0 ? `, dan ${n} alamat di MAIL_UJI_IZIN_TUJUAN` : ''}; tujuan lain ditahan.`
    );
  }
  const alihan = alamatAlihan(e);
  if (smtpAda && alihan) return `Lingkungan uji — semua surat dialihkan ke ${alihan}.`;
  return 'Lingkungan uji — surat ditahan, tidak ada yang terkirim.';
}

export function tujuanUjiDiizinkan(tujuan: string, e: Env = process.env): boolean {
  const alamat = alamatSaja(tujuan);
  if (!POLA_SATU_ALAMAT.test(alamat)) return false;
  const domain = alamat.slice(alamat.lastIndexOf('@') + 1);
  return domainIzinUji(e).includes(domain) || alamatIzinUji(e).includes(alamat);
}

/**
 * Daftar penolakan untuk lingkungan uji. Kosong = boleh jalan. Di produksi
 * selalu kosong: pemeriksaan ini hanya mempersempit lingkungan uji.
 */
export function periksaLingkungan(e: Env = process.env): string[] {
  if (!lingkunganUji(e)) return [];
  const tolak: string[] = [];
  for (const kunci of ['DATABASE_URL', 'DIRECT_URL', 'SUPABASE_URL'] as const) {
    if (refSupabase(e[kunci]) === PRODUKSI_REF) {
      tolak.push(`${kunci} menunjuk proyek Supabase PRODUKSI (${PRODUKSI_REF}) padahal ini lingkungan uji.`);
    } else if (e.VERCEL_ENV === 'preview' && e[kunci]?.trim() && refSupabase(e[kunci]) !== STAGING_REF) {
      // Daftar yang diizinkan, bukan yang dilarang: alamat yang refnya tidak terbaca ikut ditolak.
      tolak.push(`${kunci} bukan database staging (${STAGING_REF.slice(0, 6)}…): Preview hanya boleh memakai staging.`);
    }
  }
  for (const kunci of ['APP_BASE_URL', 'NEXTAUTH_URL'] as const) {
    if (hostProduksi(e[kunci])) {
      tolak.push(`${kunci} beralamat PRODUKSI padahal ini lingkungan uji — link dan login akan mendarat di produksi.`);
    }
  }
  const alihan = alamatAlihan(e);
  if (alihan !== null && (!POLA_SATU_ALAMAT.test(alihan) || !alamatEmailAman(alihan))) {
    tolak.push('MAIL_ALIHKAN_KE harus SATU alamat email (tanpa koma, titik koma, atau nama).');
  }
  const izinSalah = alamatIzinUji(e).filter((a) => !POLA_SATU_ALAMAT.test(a) || !alamatEmailAman(a));
  if (izinSalah.length > 0) {
    tolak.push(`MAIL_UJI_IZIN_TUJUAN harus daftar alamat email dipisah koma — tidak terbaca: ${izinSalah.join(', ')}.`);
  }
  if (kotakProduksi(e.IMAP_USER)) {
    tolak.push(`IMAP_USER adalah kotak surat PRODUKSI (${e.IMAP_USER}) — staging menarik lamaran dari kotak ujinya sendiri.`);
  }
  for (const k of ['SMTP_USER', 'SMTP_FROM_EMAIL', 'SMTP_REPLY_TO'] as const) {
    if (kotakProduksi(e[k])) {
      tolak.push(`${k} adalah kotak surat PRODUKSI (${e[k]}) — surat uji dikirim dari kotak ujinya sendiri.`);
    }
  }
  return tolak;
}

/**
 * Importer & seed yang MENULIS ke database (23 Oktober 2026). Mereka membaca
 * `.env` apa adanya — dan `.env` di laptop HRD adalah PRODUKSI — jadi
 * `npm run import:tafsir -- --kode CFIT --alasan "coba"` yang diketik untuk
 * mencoba langsung menjadi versi berlaku bagi seluruh pelamar.
 *
 * Aturannya sama dengan `tafsir:awal`: ke produksi harus disebut tegas
 * (`--produksi`). Sebaliknya juga ditolak — `--produksi` ke database yang
 * BUKAN produksi berarti orangnya mengira sedang menulis ke tempat lain.
 * `produksiDilarang` (skrip `reset:*`, 23 Oktober 2026): produksi ditolak TANPA
 * pengecualian.
 *
 * **Putaran 8 (24 Oktober 2026):**
 *  - `--periksa` HANYA meloloskan skrip yang memang mendukungnya
 *    (`dukungPeriksa` — importer norma & tafsir, yang tidak menyambung ke
 *    database saat `--periksa`). Dulu ia meloloskan SEMUA skrip, termasuk yang
 *    tidak membaca `--periksa` sama sekali — lalu menulis ke produksi tanpa
 *    `--produksi`.
 *  - Ke produksi butuh `--produksi` DAN ref proyek: `--produksi=<ref>`, atau
 *    `--produksi` lalu ref diketik di terminal (`perluKetikRef()`,
 *    `pastikanSasaran()`). Ref yang keliru ditolak.
 *
 * null = boleh jalan.
 */
export function tolakTulisProduksi(
  e: Env,
  argv: readonly string[],
  opsi: { produksiDilarang?: boolean; dukungPeriksa?: boolean } = {},
): string | null {
  const keProduksi = ['DATABASE_URL', 'DIRECT_URL'].some((k) => refSupabase(e[k]) === PRODUKSI_REF);
  // Skrip pengosong (reset:*) tidak pernah ke produksi — --produksi pun tidak
  // membukanya, dan --periksa tidak berlaku di sana.
  if (opsi.produksiDilarang && keProduksi) {
    return (
      `Database sasaran adalah PRODUKSI (ref ${PRODUKSI_REF}). Skrip ini mengosongkan data dan TIDAK PERNAH ` +
      'boleh dijalankan ke produksi — juga dengan --produksi. Pakai staging (npm run staging:hapus-kandidat).'
    );
  }
  if (opsi.dukungPeriksa && argv.includes('--periksa')) return null;
  const bendera = argv.find((a) => a === '--produksi' || a.startsWith('--produksi='));
  if (keProduksi && !bendera) {
    return (
      `Database sasaran adalah PRODUKSI (ref ${PRODUKSI_REF}), dan skrip ini MENULIS ke database.\n` +
      'Kalau memang disengaja dan sudah disetujui, ulangi dengan --produksi (lalu ketik ref proyeknya) ' +
      'atau --produksi=<ref>. Untuk mencoba, pakai staging (npm run seed:staging / dev:staging).'
    );
  }
  if (keProduksi && bendera?.startsWith('--produksi=') && bendera.slice('--produksi='.length) !== PRODUKSI_REF) {
    return '--produksi=<ref> tidak cocok dengan ref proyek produksi. Tidak dijalankan.';
  }
  if (!keProduksi && bendera) {
    return `--produksi disebut, tetapi DATABASE_URL bukan proyek produksi (ref ${refSupabase(e.DATABASE_URL) ?? 'tak dikenal'}). Tidak dijalankan.`;
  }
  return null;
}

/** Ke produksi dengan `--produksi` polos → ref proyek wajib diketik dulu (putaran 8). */
export function perluKetikRef(e: Env, argv: readonly string[]): boolean {
  const keProduksi = ['DATABASE_URL', 'DIRECT_URL'].some((k) => refSupabase(e[k]) === PRODUKSI_REF);
  return keProduksi && argv.includes('--produksi');
}

/** Ref yang diketik sama dengan ref proyek produksi. */
export function refKetikanCocok(teks: string): boolean {
  return teks.trim() === PRODUKSI_REF;
}
