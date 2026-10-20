/**
 * Tautan SoW (Google Docs) milik satu lowongan — 20 Oktober 2026, keputusan
 * bagian 4.2 & 9a, menggantikan "tautan SoW diketik HRD di template WA".
 *
 * MURNI — tanpa database, tanpa env — supaya `npm run cek:whatsapp` bisa
 * mengujinya, dan supaya layar (kotak Rincian lowongan) dan server (route
 * `RINCI`) membaca dengan aturan yang sama.
 *
 * Kenapa disimpan di lowongan, bukan diketik di template: satu SoW dipakai
 * semua pesan prescreening satu lowongan. Diketik di template berarti diketik
 * ulang tiap kali templatenya disunting sekali pakai, dan tautan yang berganti
 * harus dicari di setiap template yang memuatnya — yang terlewat tetap
 * mengirim SoW lama tanpa satu error pun.
 */
import { bacaTautan } from './screening';

/** Penanda di template prescreening WhatsApp yang diganti tautan ini. */
export const PENANDA_SOW = '{{sow}}';

/** Batas panjang — tautan Google Docs ±100 huruf; yang jauh lebih panjang hampir pasti salah tempel. */
export const BATAS_TAUTAN_SOW = 500;

export type HasilTautanSow = { ok: true; nilai: string | null } | { ok: false; alasan: string };

/**
 * Baca isian tautan SoW. Kosong = lowongan tidak memakai SoW (`nilai: null`) —
 * keadaan yang SAH, bukan kesalahan.
 *
 * Pemeriksanya `bacaTautan()` dari `screening.ts`, yang sama dengan jawaban
 * portofolio kandidat: hanya `http://`/`https://`, awalan yang tidak ditulis
 * dilengkapi. Tidak dibuat aturan kedua — dua pemeriksa tautan pasti
 * menyimpang suatu hari. Domain SENGAJA tidak dibatasi ke docs.google.com:
 * keputusan HRD menyebut Google Docs, tapi menolak tautan yang sah karena
 * hostnya lain hanya memindahkan masalahnya ke orang yang tidak bisa
 * mengubah aturan ini.
 *
 * `javascript:` dan sejenisnya ditolak — tautan ini masuk ke pesan yang
 * diklik kandidat, dan ke layar HRD sebagai tautan.
 */
export function bacaTautanSow(teks: string | null | undefined): HasilTautanSow {
  const bersih = (teks ?? '').trim();
  if (bersih === '') return { ok: true, nilai: null };
  if (bersih.length > BATAS_TAUTAN_SOW) {
    return { ok: false, alasan: `Tautan SoW terlalu panjang (lebih dari ${BATAS_TAUTAN_SOW} huruf) — periksa yang tertempel.` };
  }
  const tautan = bacaTautan(bersih);
  if (!tautan) {
    return {
      ok: false,
      alasan: 'Tautan SoW tidak terbaca. Tempel alamat lengkap dokumennya, diawali https:// — tanpa spasi.',
    };
  }
  return { ok: true, nilai: tautan };
}
