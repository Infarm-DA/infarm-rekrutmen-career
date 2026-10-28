import { alamatAlihan, alamatSaja, kirimLangsungUji, lingkunganUji, tujuanUjiDiizinkan } from './lingkungan';

/**
 * Surat di lingkungan UJI (keputusan HRD 21 Oktober 2026).
 *
 * Murni — `npm run cek:lingkungan` mengujinya. `mailer.ts` memanggilnya tepat
 * sebelum `sendMail`, satu-satunya tempat surat meninggalkan aplikasi, jadi
 * tidak ada jalur kirim yang bisa melewatinya.
 *
 * | Pengaturan staging | Yang terjadi |
 * |---|---|
 * | `MAIL_UJI_KIRIM_LANGSUNG=true` (Preview dengan kotak uji "email B") | DIKIRIM langsung ke tujuannya, dari email B — **hanya tujuan yang diizinkan** (K2, lihat bawah) |
 * | `MAIL_ALIHKAN_KE` diisi | DIALIHKAN ke satu alamat uji; tujuan asli ditulis di perihal |
 * | keduanya kosong (bawaan, mis. `uji:alur` di laptop) | DITAHAN — `jsonTransport`, tidak ada sambungan SMTP; isinya dicatat |
 *
 * Kirim langsung dijaga TIGA hal. Dua dijaga boot (`periksaLingkungan`):
 * staging tidak bisa menarik lamaran dari kotak produksi, dan tidak bisa
 * mengirim atas nama kotak produksi. Yang ketiga di sini (keputusan HRD
 * 22 Oktober 2026, K2): tujuan di luar `tujuanUjiDiizinkan()` — domain
 * infarm.co.id & contoh.test, plus `MAIL_UJI_IZIN_TUJUAN` — DIBUANG dari
 * surat. Kalau `to`-nya tidak menyisakan satu pun, suratnya DITAHAN
 * (`TAHAN_TUJUAN`) dan dicatat tidak terkirim beserta alasannya; tembusan
 * yang diizinkan tidak menerima surat yang tujuan utamanya ditahan.
 *
 * Saat dialihkan, yang dibelokkan bukan cuma `to`: tembusan, balasan, dan
 * peserta undangan kalender ikut — aplikasi kalender mengirim jawaban
 * "Ya/Tidak" ke setiap peserta di berkasnya.
 */

type Env = Record<string, string | undefined>;

/** Tujuan asli, dipecah satu-satu — undangan internal menulis semuanya di `to` dipisah koma. */
export function tujuanAsli(ke: string, tembusan?: string[]): string[] {
  return [...ke.split(','), ...(tembusan ?? [])].map((s) => s.trim()).filter(Boolean);
}

export type SuratUji =
  | { mode: 'BIASA' }
  | { mode: 'LANGSUNG'; tujuanAsli: string[]; ke: string; tembusan: string[]; ditahan: string[] }
  | { mode: 'TAHAN_TUJUAN'; tujuanAsli: string[]; ditahan: string[] }
  | { mode: 'TAHAN'; tujuanAsli: string[] }
  | { mode: 'ALIHKAN'; tujuanAsli: string[]; ke: string; perihal: string };

/**
 * Keputusan untuk satu surat. `BIASA` hanya di produksi — di lingkungan uji
 * jawabannya `LANGSUNG`, `ALIHKAN`, atau `TAHAN`.
 */
export function alihkanSurat(
  surat: { ke: string; tembusan?: string[]; perihal: string },
  e: Env = process.env,
): SuratUji {
  if (!lingkunganUji(e)) return { mode: 'BIASA' };
  const asli = tujuanAsli(surat.ke, surat.tembusan);
  if (kirimLangsungUji(e)) {
    const izin = (a: string) => tujuanUjiDiizinkan(a, e);
    const ke = tujuanAsli(surat.ke).filter(izin);
    const ditahan = asli.filter((a) => !izin(a));
    if (ke.length === 0) return { mode: 'TAHAN_TUJUAN', tujuanAsli: asli, ditahan };
    // Yang diserahkan ke nodemailer ALAMAT YANG DIPERIKSA, bukan teks aslinya:
    // pengurai nodemailer bisa membaca tujuan lain dari teks yang sama
    // (GHSA-cc9r-2j5m-2m83 dkk., 28 Oktober 2026).
    return {
      mode: 'LANGSUNG',
      tujuanAsli: asli,
      ke: ke.map(alamatSaja).join(', '),
      tembusan: (surat.tembusan ?? []).filter(izin).map(alamatSaja),
      ditahan,
    };
  }
  const alihan = alamatAlihan(e);
  if (!alihan) return { mode: 'TAHAN', tujuanAsli: asli };
  return {
    mode: 'ALIHKAN',
    tujuanAsli: asli,
    ke: alihan,
    perihal: `[STAGING → tujuan asli: ${asli.join(', ')}] ${surat.perihal}`,
  };
}

/**
 * Peserta undangan kalender. Kirim langsung: hanya yang diizinkan (K2).
 * Selebihnya di lingkungan uji: alamat alihan saja, atau kosong — tidak pernah
 * alamat asli.
 */
export function pesertaKalender<T extends { email: string }>(peserta: T[], e: Env = process.env): { email: string }[] {
  if (!lingkunganUji(e)) return peserta;
  if (kirimLangsungUji(e)) return peserta.filter((p) => tujuanUjiDiizinkan(p.email, e));
  const alihan = alamatAlihan(e);
  return alihan ? [{ email: alihan }] : [];
}
