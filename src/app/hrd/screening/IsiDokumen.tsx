import { requireHrd } from '@/lib/guards';
import { ISIAN_BAKU, adalahJudul, nomorPertanyaan } from '@/lib/screening';
import CaraKerja from '../_ui/CaraKerja';
import DaftarDokumen, { type JenisDokumen } from './DaftarDokumen';
import { susunPustakaDokumen, type KeluargaForm } from './pustaka-dokumen';

const JENIS: JenisDokumen[] = ['prescreening', 'tes-teknis', 'data-diri'];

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
 *
 * **M1 (23 Oktober 2026):** daftar per jenis (`DaftarDokumen`, mockup
 * `PL-Dokumen-Daftar`); penyuntingnya halaman penuh
 * `/hrd/pengaturan-lowongan/dokumen/[akarId]`. Jenis yang dibuka tinggal di
 * alamat (`?jenis=`) supaya kembali dari penyunting mendarat di jenis yang sama.
 */
export default async function IsiDokumen({ jenis }: { jenis?: string }) {
  await requireHrd();

  const pustaka = await susunPustakaDokumen();
  // Optimasi #4 (30 Nov 2026): daftar hanya memakai JUMLAH bagian & soal — seluruh pertanyaan
  // semua versi tidak ikut dikirim ke peramban. Pratinjau WhatsApp mengambil isinya saat dibuka.
  const ringkas = (daftar: KeluargaForm[]): KeluargaForm[] =>
    daftar.map((k) => ({
      ...k,
      versi: k.versi.map((v) => ({
        ...v,
        isi: {
          bagian: v.pertanyaan.filter((p) => adalahJudul(p.bentuk)).length,
          soal: nomorPertanyaan(v.pertanyaan).filter((n) => n !== null).length,
        },
        pertanyaan: [],
      })),
    }));
  const jenisAwal = JENIS.includes(jenis as JenisDokumen) ? (jenis as JenisDokumen) : 'prescreening';

  return (
    <div>
      <DaftarDokumen
        jenisAwal={jenisAwal}
        naskah={pustaka.keluargaNaskah}
        form={ringkas(pustaka.keluargaFormBiasa)}
        ujian={ringkas(pustaka.keluargaUjian)}
        prescreening={ringkas(pustaka.keluargaPrescreening)}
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
        Di sini disusun soal <strong>prescreening</strong>, <strong>tes teknis</strong>, dan{' '}
        <strong>formulir data diri</strong>. Lowongan mana memakai yang mana dipilih di{' '}
        <strong>Rincian lowongan</strong>.
      </p>
      <p>
        Prescreening lewat WhatsApp memakai soal ini lewat penanda <code>{'{{pertanyaan}}'}</code>.
        Bunyi pesannya diatur di <strong>Template pesan</strong>.
      </p>
      <p>
        Tombol <strong>Sunting</strong> membuka halaman penyunting. <strong>Simpan sebagai versi
        baru</strong> langsung berlaku untuk pengiriman berikutnya; pelamar yang sudah dikirimi
        tetap menerima bunyi lamanya. <strong>Simpan draf</strong> menyimpan pekerjaan yang belum
        selesai tanpa mengubah apa pun yang dikirim.
      </p>
      <p>
        Kolom <strong>Dipakai di lowongan</strong> hanya menyebut lowongan yang dibuka; lowongan
        yang ditutup tidak ditampilkan di daftar pilihan mana pun.
      </p>
      <p>
        Menghapus dokumen <strong>tidak mengubah jawaban yang sudah masuk</strong>. Yang pernah
        dijawab kandidat disimpan, cuma tidak lagi muncul di pustaka ini.
      </p>
    </CaraKerja>
  );
}
