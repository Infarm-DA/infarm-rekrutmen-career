// Pecahan dari LamaranList.tsx (30 November 2026) — isi dipindah apa adanya.
import dynamic from 'next/dynamic';

/**
 * JENDELA DIMUAT SAAT PERTAMA DIBUKA (optimasi kecepatan #5, 30 November 2026).
 *
 * Seluruh jendela di bawah hanya digambar selagi terbuka (`{xFor && <X …/>}`), jadi kodenya
 * tidak perlu ikut JS pertama halaman ini. `next/dynamic` memecahnya jadi potongan sendiri;
 * `pemuatJendela` memuat seluruh potongan itu di LATAR begitu peramban menganggur sesudah
 * halaman tampil (lihat efek di LamaranList), jadi pembukaan pertama biasanya tetap seketika.
 * Urutan JSX (= urutan tumpukan jendela & pengaman Esc) tidak berubah.
 *
 * Yang sengaja TETAP statis: JendelaKirim (modulnya juga memberi AntreanWa & pembantu yang
 * dipakai di luar jendela), JendelaKerja (`sebutanPesan`), Penegasan & DaftarNamaMassal (kecil).
 */
export const pemuatJendela = {
  jadwal: () => import('../_ui/JendelaJadwal'),
  jadwalUlang: () => import('../_ui/JendelaJadwalUlang'),
  kirimUlang: () => import('../_ui/JendelaKirimUlang'),
  gantiLink: () => import('../_ui/GantiLink'),
  riwayatSesi: () => import('../_ui/RiwayatSesi'),
  tinjauJawaban: () => import('../_ui/TinjauJawaban'),
  tinjauHasil: () => import('../_ui/TinjauHasilTes'),
  konfirmasiKirim: () => import('../_ui/KonfirmasiKirim'),
  kirimHasilMassal: () => import('../_ui/KirimHasilMassal'),
  pindahLolosCv: () => import('../_ui/PindahLolosCv'),
  sesuaikanTes: () => import('../_ui/JendelaSesuaikanTes'),
  keluar: () => import('../_ui/JendelaKeluar'),
  perpanjang: () => import('../_ui/JendelaPerpanjang'),
  penawaran: () => import('../_ui/JendelaPenawaran'),
  masukKerja: () => import('../_ui/JendelaMasukKerja'),
  sunting: () => import('./SuntingLamaran'),
  detail: () => import('./DetailKandidat'),
  tandaiGanda: () => import('./JendelaTandaiGanda'),
  riwayatLamaran: () => import('./RiwayatLamaranKandidat'),
  linkTes: () => import('../_ui/JendelaLinkTes'),
};

export const JendelaJadwal = dynamic(() => import('../_ui/JendelaJadwal'));

export const JendelaJadwalUlang = dynamic(() => import('../_ui/JendelaJadwalUlang'));

export const JendelaKirimUlang = dynamic(() => import('../_ui/JendelaKirimUlang'));

export const GantiLink = dynamic(() => import('../_ui/GantiLink').then((m) => m.GantiLink));

export const RiwayatSesi = dynamic(() => import('../_ui/RiwayatSesi').then((m) => m.RiwayatSesi));

export const TinjauJawaban = dynamic(() => import('../_ui/TinjauJawaban'));

export const TinjauHasilTes = dynamic(() => import('../_ui/TinjauHasilTes'));

export const KonfirmasiKirim = dynamic(() => import('../_ui/KonfirmasiKirim'));

export const KirimHasilMassal = dynamic(() => import('../_ui/KirimHasilMassal'));

export const PindahLolosCv = dynamic(() => import('../_ui/PindahLolosCv'));

export const JendelaSesuaikanTes = dynamic(() => import('../_ui/JendelaSesuaikanTes'));

export const JendelaTidakLolos = dynamic(() => import('../_ui/JendelaKeluar'));

export const JendelaBatalTolakTawaran = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaBatalTolakTawaran));

export const JendelaCadangan = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaCadangan));

export const JendelaMundur = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaMundur));

export const JendelaTolakTawaran = dynamic(() => import('../_ui/JendelaKeluar').then((m) => m.JendelaTolakTawaran));

export const JendelaPerpanjang = dynamic(() => import('../_ui/JendelaPerpanjang'));

export const JendelaPenawaran = dynamic(() => import('../_ui/JendelaPenawaran'));

export const JendelaMasukKerja = dynamic(() => import('../_ui/JendelaMasukKerja'));

export const SuntingLamaran = dynamic(() => import('./SuntingLamaran').then((m) => m.SuntingLamaran));

export const DetailKandidat = dynamic(() => import('./DetailKandidat').then((m) => m.DetailKandidat));

export const JendelaTandaiGanda = dynamic(() => import('./JendelaTandaiGanda').then((m) => m.JendelaTandaiGanda));

export const RiwayatLamaranKandidat = dynamic(() => import('./RiwayatLamaranKandidat').then((m) => m.RiwayatLamaranKandidat));

export const JendelaLinkTes = dynamic(() => import('../_ui/JendelaLinkTes').then((m) => m.JendelaLinkTes));
