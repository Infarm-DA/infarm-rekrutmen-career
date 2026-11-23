/**
 * "Nomor sama dengan …" (T05, keputusan pemilik 23 November 2026).
 *
 * Dua kandidat BERBEDA yang memakai nomor WhatsApp yang sama berarti pesan
 * untuk satu orang bisa sampai ke orang lain — dan di WhatsApp tidak ada satu
 * pun catatan pengiriman yang akan memberitahukannya. Lencana ini peringatan
 * saja: pengiriman tidak pernah diblokir, karena nomor bersama (HP keluarga,
 * nomor kantor perekrut) kadang memang sah.
 *
 * Murni — dipakai server (`nomor-sama-db.ts`), diuji `npm run cek:whatsapp`.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 * - **Nomor dibandingkan sesudah dinormalkan `bacaNomor()`** (08… = +628… =
 *   628…), pembaca yang sama dengan tombol WhatsApp. Pembanding kedua pasti
 *   menyimpang, dan yang menyimpang di sini membuat dua nomor yang sama
 *   terbaca berbeda — persis yang hendak ditangkap. Nomor yang tidak terbaca
 *   tidak dibandingkan: tombol WhatsApp-nya memang sudah mati.
 * - **Orang yang sama tidak dihitung**: lamaran lain dengan EMAIL yang sama
 *   (huruf besar-kecil & spasi diabaikan) adalah orang yang sama yang melamar
 *   dua posisi. Lamaran tanpa email dianggap orang lain — tidak ada dasar
 *   untuk menyatakannya sama.
 * - **Yang disebut NAMA orang lainnya**, satu kali per orang (per email),
 *   bukan per lamaran.
 */
import { bacaNomor } from './whatsapp';

export type BarisNomor = {
  id: string;
  nama: string | null;
  email: string | null;
  nomor: string | null;
};

export type NomorSama = {
  /** Teks lencana, mis. "Nomor sama dengan Budi Santoso dan 1 lainnya". */
  teks: string;
  /** Tooltip / keterangan. */
  judul: string;
};

export const KETERANGAN_NOMOR_SAMA = 'Pastikan nomornya benar sebelum mengirim WhatsApp.';

/** Kunci pembanding: bentuk E.164 dari `bacaNomor()`, atau null kalau tidak terbaca. */
export function kunciNomor(nomor: string | null | undefined): string | null {
  const b = bacaNomor(nomor);
  return b.ok ? b.e164 : null;
}

function kunciEmail(email: string | null | undefined): string | null {
  const e = (email ?? '').trim().toLowerCase();
  return e === '' ? null : e;
}

/**
 * Untuk tiap baris `sasaran`, lamaran AKTIF lain (di `aktif`) yang nomornya
 * sama tapi orangnya berbeda. Hanya baris yang punya pasangan yang muncul di
 * hasil. `sasaran` boleh ikut termuat di `aktif`; dirinya sendiri dilewati.
 */
export function petaNomorSama(sasaran: readonly BarisNomor[], aktif: readonly BarisNomor[]): Record<string, NomorSama> {
  const perNomor = new Map<string, BarisNomor[]>();
  for (const b of aktif) {
    const k = kunciNomor(b.nomor);
    if (!k) continue;
    const d = perNomor.get(k);
    if (d) d.push(b);
    else perNomor.set(k, [b]);
  }
  const hasil: Record<string, NomorSama> = {};
  for (const s of sasaran) {
    const k = kunciNomor(s.nomor);
    if (!k) continue;
    const emailSaya = kunciEmail(s.email);
    // Satu nama per ORANG: dikelompokkan menurut email (tanpa email = per lamaran).
    const orang = new Map<string, string>();
    for (const o of perNomor.get(k) ?? []) {
      if (o.id === s.id) continue;
      const e = kunciEmail(o.email);
      if (emailSaya && e === emailSaya) continue;
      const kunciOrang = e ?? `id:${o.id}`;
      if (!orang.has(kunciOrang)) orang.set(kunciOrang, (o.nama ?? '').trim() || o.email || 'kandidat lain');
    }
    if (orang.size === 0) continue;
    const nama = [...orang.values()];
    const teks = `Nomor sama dengan ${nama[0]}${nama.length > 1 ? ` dan ${nama.length - 1} lainnya` : ''}`;
    hasil[s.id] = { teks, judul: `Nomor WhatsApp ini juga dipakai ${nama.join(', ')}. ${KETERANGAN_NOMOR_SAMA}` };
  }
  return hasil;
}
