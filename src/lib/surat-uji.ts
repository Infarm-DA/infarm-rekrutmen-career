import { alamatAlihan, kirimLangsungUji, lingkunganUji } from './lingkungan';

/**
 * Surat di lingkungan UJI (keputusan HRD 21 Oktober 2026).
 *
 * Murni — `npm run cek:lingkungan` mengujinya. `mailer.ts` memanggilnya tepat
 * sebelum `sendMail`, satu-satunya tempat surat meninggalkan aplikasi, jadi
 * tidak ada jalur kirim yang bisa melewatinya.
 *
 * | Pengaturan staging | Yang terjadi |
 * |---|---|
 * | `MAIL_UJI_KIRIM_LANGSUNG=true` (Preview dengan kotak uji "email B") | DIKIRIM langsung ke tujuannya, dari email B — kandidatnya tipu-tipu |
 * | `MAIL_ALIHKAN_KE` diisi | DIALIHKAN ke satu alamat uji; tujuan asli ditulis di perihal |
 * | keduanya kosong (bawaan, mis. `uji:alur` di laptop) | DITAHAN — `jsonTransport`, tidak ada sambungan SMTP; isinya dicatat |
 *
 * Kirim langsung aman karena dua hal yang dijaga boot (`periksaLingkungan`):
 * staging tidak bisa menarik lamaran dari kotak produksi, dan tidak bisa
 * mengirim atas nama kotak produksi — jadi yang dibalasnya hanya orang yang
 * melamar ke kotak uji.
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
  | { mode: 'LANGSUNG'; tujuanAsli: string[] }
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
  if (kirimLangsungUji(e)) return { mode: 'LANGSUNG', tujuanAsli: asli };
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
 * Peserta undangan kalender. Kirim langsung: apa adanya. Selebihnya di
 * lingkungan uji: alamat alihan saja, atau kosong — tidak pernah alamat asli.
 */
export function pesertaKalender<T extends { email: string }>(peserta: T[], e: Env = process.env): { email: string }[] {
  if (!lingkunganUji(e) || kirimLangsungUji(e)) return peserta;
  const alihan = alamatAlihan(e);
  return alihan ? [{ email: alihan }] : [];
}
