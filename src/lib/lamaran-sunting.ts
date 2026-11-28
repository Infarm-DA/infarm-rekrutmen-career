/**
 * Menyunting data lamaran yang sudah tercatat (7 September 2026).
 *
 * ## Kenapa ada
 *
 * HRD mengetik data pelamar sendiri di "Input lamaran", dan ketikan selalu
 * sesekali keliru — nama tertukar, satu huruf hilang dari alamat email, nomor
 * kurang satu angka. Sebelum ini **tidak ada cara membetulkannya sama sekali**:
 * satu-satunya jalan mencatat lamaran BARU, yang meninggalkan dua baris untuk
 * satu orang di dua tab berbeda, dan dua-duanya kelihatan benar.
 *
 * ## Yang boleh disunting, dan yang tidak
 *
 * Yang boleh: keterangan yang memang diketik orang. Yang TIDAK ikut ke sini —
 * status, tahap, sesi tes, jawaban — bukan ketikan melainkan jejak kejadian,
 * dan mengubahnya lewat formulir data berarti menulis ulang riwayat orang.
 * Masing-masing sudah punya pintunya sendiri (Pindahkan ke Lolos CV, Perpanjang
 * link, Ubah tes, dan seterusnya).
 *
 * MURNI — tanpa database, tanpa env. Diuji `npm run cek:masuk`.
 */

import { bacaNomor } from './whatsapp';
import { periksaSumber, type SumberPilihan } from './sumber-lamaran';
import { awalHariWib } from './kalender';
import { alamatEmailAman } from './alamat-email';

export type IsianSunting = {
  applicantName: string;
  applicantEmail: string;
  phone: string;
  /** Lowongan yang ditetapkan HRD. Kosong = biarkan belum dipetakan. */
  positionId: string | null;
  source: SumberPilihan;
  sourceLain: string;
  sourceUrl: string;
  /** `YYYY-MM-DD`. */
  receivedAt: string;
  note: string;
};

/** Bentuk alamat email yang paling longgar tapi masih menolak yang jelas keliru. */
const POLA_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Seluruh masalah isian sekaligus, bukan yang pertama saja.
 *
 * Alasannya sama dengan `periksaMasukTahap()`: formulir ini punya banyak kotak,
 * dan menyebut satu kesalahan per penekanan tombol berarti HRD menekannya empat
 * kali untuk mengetahui apa saja yang kurang.
 */
export function periksaSunting(isian: IsianSunting, sekarang: Date): string[] {
  const masalah: string[] = [];

  if (isian.applicantEmail.trim() === '') {
    masalah.push('Email wajib diisi.');
  } else if (!POLA_EMAIL.test(isian.applicantEmail.trim()) || !alamatEmailAman(isian.applicantEmail)) {
    masalah.push('Bentuk alamat emailnya tidak dikenali — periksa lagi ejaannya.');
  }

  /**
   * Nomor yang meragukan DIPERINGATKAN, bukan ditolak — berbeda dari formulir
   * kirim lewat WhatsApp.
   *
   * Di sini nomornya tidak sedang dipakai mengirim apa pun. Nomor aneh yang
   * tersimpan masih bisa dibaca dan diperbaiki orang; yang ditolak kotak isian
   * hilang begitu saja, dan yang hilang di sini justru satu-satunya cara
   * menghubungi orangnya.
   */
  const nomor = bacaNomor(isian.phone);
  if (isian.phone.trim() !== '' && !nomor.ok) {
    masalah.push(`Nomornya belum bisa dipakai membuka WhatsApp — ${nomor.alasan}`);
  }

  const sumber = periksaSumber(isian.source, isian.sourceLain);
  if (sumber) masalah.push(sumber);

  if (isian.sourceUrl.trim() !== '' && !/^https?:\/\//i.test(isian.sourceUrl.trim())) {
    masalah.push('Link CV harus diawali http:// atau https://.');
  }

  /**
   * Tanggal dibaca lewat `awalHariWib()` — pemeriksa yang sama dengan formulir
   * input. Yang ditolak di sana: bentuk yang bukan tanggal, dan tanggal yang
   * tidak ada di kalender (`new Date('2026-02-31')` digeser diam-diam jadi
   * 3 Maret, dan kotak isian memang tidak bisa menghasilkannya — tapi panggilan
   * langsung ke API bisa).
   */
  if (isian.receivedAt.trim() === '') {
    masalah.push('Tanggal lamaran wajib diisi.');
  } else {
    const tanggal = awalHariWib(isian.receivedAt.trim());
    if (!tanggal) {
      masalah.push('Tanggal lamarannya tidak ada di kalender — periksa lagi.');
    } else if (tanggal.getTime() > sekarang.getTime()) {
      masalah.push('Tanggal lamaran tidak boleh di masa depan.');
    }
  }

  return masalah;
}

/** Satu bidang yang berubah, untuk dicatat apa adanya di `review_logs`. */
export type Perubahan = { label: string; dari: string; ke: string };

const KOSONG = '(kosong)';

function bandingkan(label: string, lama: string | null, baru: string | null): Perubahan | null {
  const a = (lama ?? '').trim();
  const b = (baru ?? '').trim();
  if (a === b) return null;
  return { label, dari: a === '' ? KOSONG : a, ke: b === '' ? KOSONG : b };
}

/**
 * Apa saja yang berubah — untuk ditulis di catatan tinjauan.
 *
 * DUA-DUANYA disebut, yang lama DAN yang baru. Catatan yang cuma berbunyi
 * "data lamaran disunting" tidak menjawab pertanyaan yang benar-benar datang
 * nanti: *dulu alamatnya apa, dan kenapa suratnya tidak pernah sampai*. Yang
 * lama justru bagian yang tidak bisa dibaca dari mana pun lagi setelah
 * disunting — barisnya sudah ditimpa.
 *
 * Yang tidak berubah TIDAK ikut disebut. Catatan yang mendaftar seluruh bidang
 * setiap kali membuat yang benar-benar berubah tenggelam di antaranya.
 */
export function ringkasPerubahan(
  lama: {
    applicantName: string | null;
    applicantEmail: string;
    phone: string | null;
    posisiLama: string | null;
    source: string;
    sourceLain: string | null;
    sourceUrl: string | null;
    receivedAt: string;
    note: string | null;
  },
  baru: {
    applicantName: string;
    applicantEmail: string;
    phone: string;
    posisiBaru: string | null;
    source: string;
    sourceLain: string;
    sourceUrl: string;
    receivedAt: string;
    note: string;
  },
): Perubahan[] {
  return [
    bandingkan('Nama', lama.applicantName, baru.applicantName),
    bandingkan('Email', lama.applicantEmail, baru.applicantEmail),
    bandingkan('No. HP', lama.phone, baru.phone),
    bandingkan('Lowongan', lama.posisiLama, baru.posisiBaru),
    bandingkan('Sumber', lama.source, baru.source),
    bandingkan('Keterangan sumber', lama.sourceLain, baru.sourceLain),
    bandingkan('Link CV', lama.sourceUrl, baru.sourceUrl),
    bandingkan('Tanggal lamaran', lama.receivedAt, baru.receivedAt),
    bandingkan('Catatan', lama.note, baru.note),
  ].filter((p): p is Perubahan => p !== null);
}

/** Catatan `review_logs`, disusun dari daftar perubahannya. */
export function catatanSunting(perubahan: Perubahan[]): string {
  if (perubahan.length === 0) return 'Menyimpan data lamaran tanpa ada yang berubah.';
  return (
    'Menyunting data lamaran. ' +
    perubahan.map((p) => `${p.label}: ${p.dari} → ${p.ke}`).join('; ') +
    '.'
  );
}
