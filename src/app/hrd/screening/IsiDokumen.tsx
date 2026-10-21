import { requireHrd } from '@/lib/guards';
import { ISIAN_BAKU } from '@/lib/screening';
import CaraKerja from '../_ui/CaraKerja';
import PustakaScreening from './PustakaScreening';
import { susunPustakaDokumen } from './pustaka-dokumen';

/**
 * Tab Dokumen di Pengaturan lowongan: pustaka prescreening, tes teknis, dan
 * formulir data diri (SoW lewat aplikasi tersembunyi di chip redup).
 *
 * Halaman ini ada karena HRD mengoperasikan aplikasi ini sepenuhnya lewat layar.
 * Menaruh naskah dan pertanyaan sebagai berkas data yang masuk lewat importer —
 * seperti angka psikometri — berarti setiap perubahan satu kalimat menuntut
 * seseorang membuka terminal.
 *
 * **Tahap H2 (23 Oktober 2026):** pemetaan dokumen ke lowongan TIDAK lagi di
 * sini. Ia pindah ke halaman Rincian lowongan, tempat satu lowongan diatur
 * utuh — informasinya, user pemintanya, dan apa yang diterima pelamarnya.
 * Judul halaman juga tidak digambar di sini lagi: yang menggambarnya halaman
 * Pengaturan lowongan, dan dua h1 bertumpuk membuat orang mengira ada dua
 * halaman.
 *
 * Penyusun pustakanya `susunPustakaDokumen()`, satu-satunya, dipakai juga oleh
 * halaman Rincian lowongan.
 */
export default async function IsiDokumen() {
  await requireHrd();

  const pustaka = await susunPustakaDokumen();

  return (
    <div>
      <PustakaScreening
        naskah={pustaka.keluargaNaskah}
        form={pustaka.keluargaFormBiasa}
        ujian={pustaka.keluargaUjian}
        prescreening={pustaka.keluargaPrescreening}
        jenis={pustaka.pilihanJenis}
        isianBaku={ISIAN_BAKU.map((i) => ({ label: i.label, keterangan: i.keterangan }))}
      />
    </div>
  );
}

/**
 * Isi pop-up "Cara kerja" tab Dokumen — digambar di baris judul halaman
 * Pengaturan lowongan, bukan di atas pustaka (21 Oktober 2026).
 */
export function CaraKerjaDokumen() {
  return (
    <CaraKerja>
      <p>
        Di sini disusun <strong>soal prescreening</strong>, <strong>soal tes teknis</strong>, dan{' '}
        <strong>formulir data diri</strong>. Lowongan mana memakai yang mana dipilih di{' '}
        <strong>Rincian lowongan</strong> (tab Lowongan → tombol Rincian), bersama paket psikotes
        dan tautan SoW-nya.
      </p>
      <p>
        Prescreening lewat WhatsApp memakai soal dari sini lewat penanda{' '}
        <code>{'{{pertanyaan}}'}</code> di template pesan lowongan — pratinjaunya tampil di
        samping penyusun soal. Bunyi pesan lengkapnya diatur di halaman{' '}
        <strong>Template pesan</strong>.
      </p>
      <p>
        Versi yang sudah terbit <strong>tidak bisa diedit</strong>; pelamar yang sudah dikirimi
        tetap menerima bunyi lamanya. Untuk mengubahnya, buat versi baru.
      </p>
      <p>
        Menghapus dokumen <strong>tidak mengubah jawaban yang sudah masuk</strong>. Yang pernah
        dijawab kandidat disimpan, cuma tidak lagi muncul di pustaka ini.
      </p>
    </CaraKerja>
  );
}
