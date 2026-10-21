import { alamatAlihan, lingkunganUji } from './lingkungan';

/**
 * Surat di lingkungan UJI tidak pernah sampai ke orang sungguhan
 * (keputusan HRD 21 Oktober 2026).
 *
 * Murni — `npm run cek:lingkungan` mengujinya. `mailer.ts` memanggilnya tepat
 * sebelum `sendMail`, satu-satunya tempat surat meninggalkan aplikasi, jadi
 * tidak ada jalur kirim yang bisa melewatinya.
 *
 * Dua mode:
 *
 * | `MAIL_ALIHKAN_KE` | Yang terjadi |
 * |---|---|
 * | kosong (bawaan) | DITAHAN — transport `jsonTransport`, tidak ada sambungan SMTP; isinya dicatat |
 * | satu alamat | dikirim sungguhan, tapi HANYA ke alamat itu; tujuan aslinya ditulis di perihal |
 *
 * Yang diganti saat dialihkan bukan cuma `to`: tembusan dibuang, balasan ikut
 * alamat uji, dan peserta undangan kalender ikut alamat uji — aplikasi
 * kalender mengirim jawaban "Ya/Tidak" ke setiap peserta, jadi peserta asli
 * yang tertinggal di berkasnya tetap menerima surat dari staging.
 */

type Env = Record<string, string | undefined>;

/** Tujuan asli, dipecah satu-satu — undangan internal menulis semuanya di `to` dipisah koma. */
export function tujuanAsli(ke: string, tembusan?: string[]): string[] {
  return [...ke.split(','), ...(tembusan ?? [])].map((s) => s.trim()).filter(Boolean);
}

export type SuratUji =
  | { mode: 'BIASA' }
  | { mode: 'TAHAN'; tujuanAsli: string[] }
  | { mode: 'ALIHKAN'; tujuanAsli: string[]; ke: string; perihal: string };

/**
 * Keputusan untuk satu surat. `BIASA` hanya di produksi — di lingkungan uji
 * jawabannya selalu `TAHAN` atau `ALIHKAN`.
 */
export function alihkanSurat(
  surat: { ke: string; tembusan?: string[]; perihal: string },
  e: Env = process.env,
): SuratUji {
  if (!lingkunganUji(e)) return { mode: 'BIASA' };
  const asli = tujuanAsli(surat.ke, surat.tembusan);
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
 * Peserta undangan kalender. Di lingkungan uji: alamat uji saja (dialihkan)
 * atau kosong (ditahan) — tidak pernah alamat asli.
 */
export function pesertaKalender<T extends { email: string }>(peserta: T[], e: Env = process.env): { email: string }[] {
  if (!lingkunganUji(e)) return peserta;
  const alihan = alamatAlihan(e);
  return alihan ? [{ email: alihan }] : [];
}
