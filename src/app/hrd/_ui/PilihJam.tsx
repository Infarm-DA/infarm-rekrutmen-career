'use client';

import { KELAS_ISIAN } from './Isian';
import { Pilihan } from './Pilihan';

/**
 * Pemilih JAM 24 jam (00.00–23.55 WIB), dua dropdown (23 September 2026,
 * permintaan HRD).
 *
 * Menggantikan `<input type="time">` dan bagian jam `datetime-local`: kotak
 * bawaan peramban menampilkan AM/PM mengikuti bahasa perangkat, bukan bahasa
 * halaman, jadi di sebagian laptop HRD jam 13.00 tampil "01:00 PM". Jam
 * rekrutmen di aplikasi ini selalu ditulis 24 jam — "01.00" yang dibaca sebagai
 * siang membuat kandidat datang dua belas jam meleset, dan tidak ada error yang
 * muncul.
 *
 * Nilainya tetap `"HH:mm"`, bentuk yang sama dengan sebelumnya, jadi pemanggil
 * yang menyusun `YYYY-MM-DDTHH:mm` tidak berubah.
 */
const JAM = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
/** Kelipatan lima menit: cukup untuk jadwal interview, dan daftarnya tetap pendek. */
const MENIT = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

export default function PilihJam({
  nilai,
  onUbah,
  id,
  menitAkhir = false,
}: {
  /** `"HH:mm"`; kosong berarti belum dipilih. */
  nilai: string;
  onUbah: (nilai: string) => void;
  id?: string;
  /**
   * Tambah menit 59 — untuk tenggat Perpanjang link yang bawaannya 23.59
   * (9h jawaban 1). Jadwal interview tetap kelipatan lima.
   */
  menitAkhir?: boolean;
}) {
  const [jam = '', menit = ''] = nilai.split(':');
  const kelas = KELAS_ISIAN;

  function ubah(j: string, m: string) {
    // Salah satu kosong = belum lengkap; jangan menyusun jam separuh yang
    // nanti terbaca sebagai "00:00" oleh pemeriksa isian.
    onUbah(j && m ? `${j}:${m}` : '');
  }

  return (
    <span className="mt-1 flex items-center gap-1">
      <Pilihan id={id} value={jam} onChange={(e) => ubah(e.target.value, menit || '00')} className={kelas}>
        <option value="">--</option>
        {JAM.map((j) => (
          <option key={j} value={j}>
            {j}
          </option>
        ))}
      </Pilihan>
      <span className="text-isi text-tinta-redup">.</span>
      <Pilihan value={menit} onChange={(e) => ubah(jam || '09', e.target.value)} className={kelas}>
        <option value="">--</option>
        {(menitAkhir ? [...MENIT, '59'] : MENIT).map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </Pilihan>
      <span className="text-meta text-tinta-redup">WIB</span>
    </span>
  );
}
