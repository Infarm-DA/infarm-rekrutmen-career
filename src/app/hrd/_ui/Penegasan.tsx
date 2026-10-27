'use client';

import Modal from './Modal';
import { Tombol, type VarianTombol } from './Tombol';

/**
 * Penegasan sebelum keputusan yang tidak mengirim surat tapi akibatnya besar
 * (27 Oktober 2026, permintaan HRD): mencabut keputusan, menambah waktu tes
 * yang sudah dikirim, menonaktifkan akun, menghapus, dan sejenisnya.
 *
 * Pasangan `KonfirmasiKirim` — yang itu khusus surat (penerima + alamat), yang
 * ini untuk tindakan di dalam aplikasi. Alasan menolak `window.confirm` sama:
 * kotak bawaan peramban tidak bisa menyebut SIAPA dan APA yang berubah, dan
 * penegasan tanpa isi berhenti dibaca.
 *
 * Isinya (`children`) wajib menyebut sasarannya (nama orang / lowongan /
 * dokumen) dan akibatnya. Kalau tindakan butuh alasan, pemanggil menaruh kotak
 * isiannya di `children` dan mematikan tombol lewat `lanjutMati` — aturan
 * alasannya tetap dijaga server juga.
 */
export default function Penegasan({
  judul,
  keterangan,
  children,
  labelLanjut,
  varian = 'utama',
  sedang = false,
  lanjutMati = false,
  galat,
  onBatal,
  onLanjut,
}: {
  judul: string;
  keterangan?: React.ReactNode;
  children?: React.ReactNode;
  labelLanjut: string;
  varian?: VarianTombol;
  sedang?: boolean;
  lanjutMati?: boolean;
  galat?: string | null;
  onBatal: () => void;
  onLanjut: () => void;
}) {
  return (
    <Modal
      tutup={() => {
        if (!sedang) onBatal();
      }}
      tahan={sedang}
      judul={judul}
      keterangan={keterangan}
      kaki={
        <>
          <Tombol ukuran="sedang" onClick={onBatal} disabled={sedang}>
            Batal
          </Tombol>
          <Tombol varian={varian} ukuran="sedang" onClick={onLanjut} disabled={sedang || lanjutMati}>
            {sedang ? 'Menyimpan…' : labelLanjut}
          </Tombol>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-isi text-tinta">
        {children}
        {galat && <p className="m-0 text-meta font-semibold text-rose-700">{galat}</p>}
      </div>
    </Modal>
  );
}
