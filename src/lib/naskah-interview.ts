import { prisma } from './prisma';
import { templateUntuk } from './kiriman';
import { isiTemplateKiriman } from './template-kiriman';
import { dataUndanganInterview } from './template-wa';

/**
 * Naskah email undangan interview (26 Oktober 2026), urutannya:
 *
 * 1. template EMAIL tersimpan (Template pesan → Undangan interview → Email);
 * 2. belum ada → template WHATSAPP interview yang default (atau yang pertama)
 *    — keputusan HRD: email diisi dari versi WhatsApp yang sudah ada;
 * 3. belum ada keduanya → naskah bawaan aplikasi (`NASKAH_UNDANGAN_INTERVIEW_EMAIL`).
 *
 * Halaman Template pesan menampilkan sumber yang SAMA, jadi yang terlihat di
 * sana = yang terkirim. Catatan jadwal dan tautan form ditempel di bawahnya oleh
 * `kirimJadwalInterview()`, bukan lewat penanda.
 */
export async function naskahEmailInterview(): Promise<{
  perihal: string;
  isi: string;
  sumber: 'TERSIMPAN' | 'WHATSAPP' | 'BAWAAN';
}> {
  const t = await templateUntuk({ jenis: 'UNDANGAN_INTERVIEW', saluran: 'EMAIL', tahap: null, positionId: null });
  if (t.sumber !== 'BAWAAN') return { perihal: t.perihal ?? PERIHAL_INTERVIEW, isi: t.isi, sumber: 'TERSIMPAN' };
  const wa = await prisma.templateWa
    .findFirst({
      where: { jenis: 'UNDANGAN_INTERVIEW' },
      orderBy: [{ bawaan: 'desc' }, { urut: 'asc' }, { createdAt: 'asc' }],
      select: { isi: true },
    })
    .catch(() => null);
  if (wa) return { perihal: PERIHAL_INTERVIEW, isi: wa.isi, sumber: 'WHATSAPP' };
  return { perihal: t.perihal ?? PERIHAL_INTERVIEW, isi: t.isi, sumber: 'BAWAAN' };
}

const PERIHAL_INTERVIEW = 'Undangan Interview — Infarm';

/**
 * Mengisi penanda naskah interview. Baris rincian yang isinya kosong
 * ("Tempat:" tanpa lokasi) dibuang, bukan dikirim setengah — pola surat lama.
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
