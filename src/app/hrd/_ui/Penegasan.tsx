'use client';

import Modal from './Modal';
import type { VarianTombol } from './Tombol';
import { tombolJendela, type VarianTombolJendela } from './PolaJendela';

/** Varian tombol lama → tombol pop-up gaya mockup (putaran 5). */
const VARIAN_KE_JENDELA: Record<VarianTombol, VarianTombolJendela> = {
  utama: 'utama',
  sekunder: 'sekunder',
  bahaya: 'bahaya',
  bahayaGaris: 'bahayaGaris',
  cadangan: 'cadangan',
  cadanganGaris: 'cadanganGaris',
};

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
      lebar="kecil"
      tutup={() => {
        if (!sedang) onBatal();
      }}
      tahan={sedang}
      judul={judul}
      keterangan={keterangan}
      kaki={
        <>
          <button type="button" className={tombolJendela('sekunder')} onClick={onBatal} disabled={sedang}>
            Batal
          </button>
          <button type="button" className={tombolJendela(VARIAN_KE_JENDELA[varian])} onClick={onLanjut} disabled={sedang || lanjutMati}>
            {sedang ? 'Menyimpan…' : labelLanjut}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-dasar text-jendela-teks">
        {children}
        {galat && <p className="m-0 text-meta font-semibold text-jendela-merah">{galat}</p>}
      </div>
    </Modal>
  );
}
