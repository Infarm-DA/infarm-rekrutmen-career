import {
  STAGING_REF,
  alamatIzinUji,
  alamatSaja,
  keteranganLencanaUji,
  kirimLangsungUji,
  lingkunganUji,
  refSupabase,
} from './lingkungan';

/**
 * Isi halaman diagnosis lingkungan (6 November 2026, keputusan pemilik): nilai variabel di Vercel
 * tidak bisa dibaca lagi sesudah disimpan, jadi inilah satu-satunya cara memastikan preview
 * benar-benar memakai staging sebelum uji dimulai.
 *
 * Murni, dan hanya mengembalikan yang disebut di bawah. Variabel tidak pernah disalin utuh: tanpa
 * itu, satu alamat database yang tertempel di kotak yang salah ikut terbaca di layar.
 */
type Env = Record<string, string | undefined>;

export type DiagnosisLingkungan = {
  refDatabase: string | null;
  databaseStaging: boolean;
  modeSurat: 'KIRIM_LANGSUNG' | 'DITAHAN';
  keteranganSurat: string;
  izinTujuan: string[];
  smtpPengirim: string | null;
  smtpAkun: string | null;
  imapHost: string | null;
  imapAkun: string | null;
  appBaseUrl: string | null;
  nextauthUrlTerisi: boolean;
  cronSecretTerisi: boolean;
  vercelEnv: string | null;
  cabang: string | null;
  commit: string | null;
  peringatan: string[];
};

const alamat = (v: string | undefined) => (v?.trim() ? alamatSaja(v) || '(bukan alamat email)' : null);

function asal(v: string | undefined): string | null {
  if (!v?.trim()) return null;
  try {
    return new URL(v.trim()).origin;
  } catch {
    return '(bukan alamat)';
  }
}

function namaHost(v: string | undefined): string | null {
  const s = v?.trim();
  if (!s) return null;
  return /^[a-z0-9.-]+$/i.test(s) ? s : '(bukan nama host)';
}

/** null = bukan lingkungan uji: halamannya tidak ada, dan tidak ada apa pun yang dibaca. */
export function diagnosisLingkungan(e: Env, smtpAda: boolean): DiagnosisLingkungan | null {
  if (!lingkunganUji(e)) return null;
  const ref = refSupabase(e.DATABASE_URL);
  const izin = alamatIzinUji(e).map((a) => alamatSaja(a) || '(bukan alamat email)');
  const appBaseUrl = asal(e.APP_BASE_URL);
  const langsung = smtpAda && kirimLangsungUji(e);
  const peringatan: string[] = [];
  if (ref !== STAGING_REF) peringatan.push('Database bukan staging. Jangan mulai uji.');
  if (!kirimLangsungUji(e)) peringatan.push('MAIL_UJI_KIRIM_LANGSUNG bukan "true": semua surat ditahan.');
  else if (!smtpAda) peringatan.push('SMTP belum lengkap: semua surat ditahan.');
  if (izin.length === 0) peringatan.push('Daftar izin kosong: semua surat ditahan.');
  if (!e.IMAP_USER?.trim()) peringatan.push('IMAP belum diisi: Tarik email tidak menarik apa pun.');
  if (!appBaseUrl || /localhost|127\.0\.0\.1/.test(appBaseUrl)) peringatan.push('APP_BASE_URL belum alamat preview: link di surat tidak bisa dibuka.');
  if (e.NEXTAUTH_URL?.trim()) peringatan.push('NEXTAUTH_URL masih terisi: hapus dari Preview.');
  if (e.CRON_SECRET?.trim()) peringatan.push('CRON_SECRET masih terisi: hapus dari Preview.');
  return {
    refDatabase: ref ? ref.slice(0, 6) : null,
    databaseStaging: ref === STAGING_REF,
    modeSurat: langsung ? 'KIRIM_LANGSUNG' : 'DITAHAN',
    keteranganSurat: keteranganLencanaUji(e, smtpAda),
    izinTujuan: izin,
    smtpPengirim: alamat(e.SMTP_FROM_EMAIL),
    smtpAkun: alamat(e.SMTP_USER),
    imapHost: namaHost(e.IMAP_HOST),
    imapAkun: alamat(e.IMAP_USER),
    appBaseUrl,
    nextauthUrlTerisi: Boolean(e.NEXTAUTH_URL?.trim()),
    cronSecretTerisi: Boolean(e.CRON_SECRET?.trim()),
    vercelEnv: e.VERCEL_ENV?.trim() || null,
    cabang: e.VERCEL_GIT_COMMIT_REF?.trim() || null,
    commit: e.VERCEL_GIT_COMMIT_SHA?.trim().slice(0, 7) || null,
    peringatan,
  };
}
