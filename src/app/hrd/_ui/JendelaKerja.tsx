'use client';

import Modal, { IsiModal } from './Modal';
import { Kaki, Kepala } from './PolaJendela';

/**
 * Bingkai JENDELA KERJA (pola tampilan, disetujui pemilik 20 November 2026):
 * `Modal lebar="kerja"` (900px) + `Kepala` + isi bergulir + `Kaki`.
 *
 * Dirangkai sekali di sini karena belasan jendela memakainya — yang menyusun
 * bingkainya sendiri suatu hari lupa `tinggiTetap`, lalu tombol keputusannya
 * terdorong keluar layar pada daftar kandidat yang panjang.
 */
export function JendelaKerja({
  judul,
  sub,
  tutup,
  tahan,
  kaki,
  children,
}: {
  /** Pendek, tanpa "&" dan tanpa angka. */
  judul: string;
  /** Nama kandidat atau jumlahnya beserta lowongan ("3 kandidat · Staff Gudang"). */
  sub?: React.ReactNode;
  tutup: () => void;
  tahan?: boolean;
  /** Isi kaki: `SebabMati` (kiri) lalu tombol (kanan). */
  kaki?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Modal tutup={tutup} label={judul} lebar="kerja" tinggiTetap tahan={tahan}>
      <Kepala judul={judul} sub={sub} tutup={tutup} />
      <IsiModal bergulir className="!px-7">
        {children}
      </IsiModal>
      {kaki && <Kaki>{kaki}</Kaki>}
    </Modal>
  );
}

/**
 * Sebutan versi pesan WhatsApp di LAYAR (UX7, 20 November 2026): "Pesan 1",
 * "Pesan 2 · Singkat" — bukan "Versi A · Versi 1". Hanya tampilan: sebutan
 * yang disalin ke riwayat kandidat (`judul_template`) tetap disusun server
 * dengan `sebutanVersi()` apa adanya.
 *
 * Nomornya urutan di daftar versi aktif (bukan huruf varian), supaya tidak ada
 * lubang ("Pesan 1, Pesan 3") saat satu versi dimatikan. Judul yang cuma
 * mengulang nama versi ("Versi B", "Versi 2") dibuang — itu judul pengisi yang
 * disimpan untuk versi tanpa judul.
 */
export function sebutanPesan(sebutanServer: string | null | undefined, urutan: number): string {
  const judul = (sebutanServer ?? '')
    .replace(/^Versi\s+[A-Z](\s*·\s*)?/, '')
    .trim();
  const pengisi = /^(versi|pesan)\s*[a-z0-9]{1,2}$/i.test(judul);
  return `Pesan ${urutan + 1}${judul && !pengisi ? ` · ${judul}` : ''}`;
}
