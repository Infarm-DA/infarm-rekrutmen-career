'use client';

import { KELAS_ISIAN, KELAS_LABEL } from './Isian';
import { KELAS_ISIAN_JENDELA, KELAS_ISIAN_KURANG } from './PolaJendela';
import { cariAlasan, pilihanAlasan } from '@/lib/alasan-aturan';
import { Pilihan } from './Pilihan';
import { useAlasan } from './AlasanKonteks';

/**
 * Dropdown alasan tidak lolos (26 Oktober 2026, keputusan HRD) — SATU
 * komponen untuk setiap jalan "Tidak lolos": jendela Tidak lolos di semua tab,
 * keputusan di halaman sesi, hasil interview, dan Tinjau hasil tanpa lamaran.
 * WAJIB; server menolak tanpa kode. Tidak pernah sampai ke kandidat.
 *
 * `label` diisi = bentuk POLA JENDELA (huruf biasa, 20 November 2026). Tanpa
 * `label` tetap label HURUF KAPITAL lama: jendela lain yang memakainya
 * (halaman sesi, Tinjau hasil) menyamakan jarak & label kotaknya dengan bentuk
 * ini, dan belum ikut pola — mengubahnya dari sini membuat mereka berselisih.
 *
 * Bentuk pola juga memakai isian 38px dan garis jingga untuk yang kosong
 * (mockup J03/J13, 20 November 2026). `tanpaLabel` = kotak saja, `label` jadi
 * nama aksesibelnya (baris "Untuk semua kandidat" di tabel — judul kolomnya
 * sudah menyebut "Alasan"); `tanpaBantuan` = kalimat "Hanya untuk HRD" sudah
 * ditulis di kalimat inti bagiannya, jadi tidak diulang di bawah kotak.
 *
 * Sejak 3 Desember 2026 pilihannya dari Pengaturan → Alasan (`useAlasan()`): yang
 * aktif saja; alasan bercatatan wajib menyebutnya di bawah kotak (server menolak
 * tanpa catatan — `periksaPilihAlasan()`).
 */
export function PilihAlasanTidakLolos({
  nilai,
  ubah,
  id = 'alasan-tidak-lolos',
  label,
  tanpaLabel,
  tanpaBantuan,
}: {
  nilai: string;
  ubah: (kode: string) => void;
  id?: string;
  label?: string;
  tanpaLabel?: boolean;
  tanpaBantuan?: boolean;
}) {
  const pola = Boolean(label);
  const daftar = useAlasan();
  const wajibCatatan = cariAlasan(daftar, 'TIDAK_LOLOS', nilai)?.catatanWajib ?? false;
  return (
    <div>
      {!tanpaLabel && (
        <label htmlFor={id} className={`block ${pola ? 'text-isi font-medium text-jendela-teks' : KELAS_LABEL}`}>
          {label ?? 'Alasan tidak lolos'} <span className="text-jendela-merah">*</span>
        </label>
      )}
      <Pilihan
        id={id}
        value={nilai}
        aria-label={tanpaLabel ? label : undefined}
        onChange={(e) => ubah(e.target.value)}
        className={
          pola
            ? `${KELAS_ISIAN_JENDELA} w-full ${tanpaLabel ? '' : 'mt-1'} ${nilai ? '' : KELAS_ISIAN_KURANG}`
            : `${KELAS_ISIAN} mt-1 w-full ${nilai ? '' : 'border-amber-400'}`
        }
      >
        <option value="">— Pilih alasan —</option>
        {pilihanAlasan(daftar, 'TIDAK_LOLOS', nilai).map((a) => (
          <option key={a.kode} value={a.kode}>
            {a.label}
          </option>
        ))}
      </Pilihan>
      {!tanpaBantuan && <p className="mt-1 text-meta text-jendela-abu">Hanya untuk HRD. Tidak ikut ke pesan kandidat.</p>}
      {wajibCatatan && <p className="mt-1 text-meta text-jendela-kurang">Alasan ini wajib disertai catatan.</p>}
    </div>
  );
}
