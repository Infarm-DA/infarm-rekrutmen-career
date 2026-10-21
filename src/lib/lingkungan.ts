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

/**
 * Project ref Supabase PRODUKSI. Bukan rahasia — ia bagian dari setiap URL
 * proyeknya — dan ditulis tetap justru supaya pemeriksaannya tidak bergantung
 * pada variabel yang bisa lupa diisi.
 */
export const PRODUKSI_REF = 'aeadrpxrfyavguiemxpn';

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
  const v = e.MAIL_ALIHKAN_KE?.trim();
  return v ? v : null;
}

/**
 * Kotak surat PRODUKSI — tempat lamaran sungguhan masuk dan dari mana surat
 * ke pelamar sungguhan dikirim. Lingkungan uji tidak boleh menarik dari sini
 * maupun mengirim atas namanya (keputusan HRD 21 Oktober 2026: staging punya
 * kotak sendiri, "email B", dengan kandidat tipu-tipu).
 */
export const KOTAK_PRODUKSI = ['dataanalyst@infarm.co.id'];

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
 * Daftar penolakan untuk lingkungan uji. Kosong = boleh jalan. Di produksi
 * selalu kosong: pemeriksaan ini hanya mempersempit lingkungan uji.
 */
export function periksaLingkungan(e: Env = process.env): string[] {
  if (!lingkunganUji(e)) return [];
  const tolak: string[] = [];
  for (const kunci of ['DATABASE_URL', 'DIRECT_URL', 'SUPABASE_URL'] as const) {
    if (refSupabase(e[kunci]) === PRODUKSI_REF) {
      tolak.push(`${kunci} menunjuk proyek Supabase PRODUKSI (${PRODUKSI_REF}) padahal ini lingkungan uji.`);
    }
  }
  const alihan = alamatAlihan(e);
  if (alihan !== null && !POLA_SATU_ALAMAT.test(alihan)) {
    tolak.push('MAIL_ALIHKAN_KE harus SATU alamat email (tanpa koma, titik koma, atau nama).');
  }
  if (kotakProduksi(e.IMAP_USER)) {
    tolak.push(`IMAP_USER adalah kotak surat PRODUKSI (${e.IMAP_USER}) — staging menarik lamaran dari kotak ujinya sendiri.`);
  }
  for (const k of ['SMTP_USER', 'SMTP_FROM_EMAIL'] as const) {
    if (kotakProduksi(e[k])) {
      tolak.push(`${k} adalah kotak surat PRODUKSI (${e[k]}) — surat uji dikirim dari kotak ujinya sendiri.`);
    }
  }
  return tolak;
}
