import { templateUntuk } from './kiriman';
import { isianBelumDiganti, isiTemplateKiriman } from './template-kiriman';
import { dataUndanganInterview } from './template-wa';
import { rapikanTemplateInterviewLama } from './surat-interview';

/**
 * Pembuka email undangan interview (26 Oktober 2026).
 *
 * Email ke kandidat hanya terkirim kalau template EMAIL interview SUDAH
 * DISIMPAN (Template pesan → Undangan interview → Email) — `siap`. Teks
 * WhatsApp TIDAK lagi jadi cadangan isi email (keputusan HRD): dua saluran
 * dengan gaya tulis berbeda, dan surat yang diam-diam memakai teks WhatsApp
 * terbaca seperti pesan yang salah kirim. Naskah bawaan hanya isi awal kotak
 * penyunting, tidak pernah dikirim.
 *
 * Yang ditulis HRD hanya PEMBUKA; rincian jadwal, formulir, dan penutup
 * disusun `suratUndanganInterview()` (`surat-interview.ts`).
 */
export async function naskahEmailInterview(): Promise<{
  perihal: string;
  isi: string;
  siap: boolean;
  /** Kenapa belum siap — template belum ada, atau (T031) masih berisi "[isi …]". */
  alasan: string | null;
}> {
  const t = await templateUntuk({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', tahap: null, positionId: null });
  // Template lama tanpa {{rincian}} dirapikan di sini (27 Oktober 2026) — SATU
  // pembaca untuk pengirim dan halaman Template pesan, jadi yang tampil di
  // kotak tulis persis yang terkirim.
  const perihal = t.perihal ?? PERIHAL_INTERVIEW;
  const isi = rapikanTemplateInterviewLama(t.isi);
  // T031: isian pengganti yang tertinggal tidak boleh sampai ke kandidat.
  const belum = isianBelumDiganti(`${perihal}
${isi}`);
  const alasan =
    t.sumber === 'BAWAAN'
      ? PESAN_TEMPLATE_EMAIL_BELUM
      : belum.length > 0
        ? `Naskah email undangan interview masih berisi isian yang belum diganti: ${belum.join(', ')}. Ganti dulu di Template pesan → Undangan interview → Email.`
        : null;
  return { perihal, isi, siap: alasan === null, alasan };
}

const PERIHAL_INTERVIEW = 'Undangan Interview — Infarm';

export { PESAN_TEMPLATE_EMAIL_BELUM } from './surat-interview';
import { PESAN_TEMPLATE_EMAIL_BELUM } from './surat-interview';

/**
 * Mengisi penanda pembuka. Baris "Label:" yang isinya kosong dibuang, bukan
 * dikirim setengah.
 */
export function isiNaskahInterview(
  n: { perihal: string; isi: string },
  j: { nama: string | null; posisi: string | null; mulai: Date; lokasi: string | null },
): { perihal: string; isi: string } {
  const data = dataUndanganInterview(j);
  const isi = isiTemplateKiriman(n.isi, data);
  const teks =
    isi.kosong.length > 0 ? isi.teks.split('\n').filter((b) => !/^[^:\n]{1,30}:\s*$/.test(b)).join('\n') : isi.teks;
  return { perihal: isiTemplateKiriman(n.perihal, data).teks.trim() || PERIHAL_INTERVIEW, isi: teks };
}
