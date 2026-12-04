/**
 * Perombakan penegasan (putaran 6, 3 Desember 2026) — MURNI, dikunci `npm run
 * cek:penegasan`. Daftar 28 tindakan = mockup `PenegasanDaftar` (kolom Usulan),
 * beserta berkas tempat tombolnya berada. Satu sumber untuk pengunci & laporan.
 *
 * Tingkat:
 *   0 — tanpa: tidak mengirim ke luar DAN bisa dibatalkan dari layar. Langsung jalan.
 *   1 — ringkas di tempat: pertanyaan + "Ya, …" di baris / bilah massal / kaki
 *       jendela. TIDAK PERNAH pop-up.
 *   2 — kuat: pop-up daftar nama + kotak merah + centang wajib.
 *
 * Penjaga server TIDAK berubah karena daftar ini — hanya layar.
 */

import { bolehBatalMundur } from './tidak-lolos';

export type Tingkat = 0 | 1 | 2;

export type BarisPenegasan = {
  tombol: string;
  tempat: string;
  sekarang: string;
  /** Satu tingkat, atau dua bila bergantung keadaan (lihat `syarat`). */
  usulan: Tingkat | readonly [Tingkat, Tingkat];
  syarat?: string;
  /** Berkas tempat penegasannya dipasang (dikunci cek:penegasan). */
  berkas: readonly string[];
  /** Pola yang HARUS ada di salah satu berkas (bukti penegasan terpasang). */
  bukti: RegExp;
};

const L = 'src/app/hrd/lamaran/';
const U = 'src/app/hrd/_ui/';

export const DAFTAR_PENEGASAN: readonly BarisPenegasan[] = [
  { tombol: 'Lolos CV', tempat: 'Inbox → jendela Pindahkan ke Lolos CV', sekarang: 'jendela', usulan: 0, berkas: [`${U}PindahLolosCv.tsx`], bukti: /export/ },
  { tombol: 'Kirim prescreening (WA)', tempat: 'Lolos CV → jendela kirim', sekarang: 'tanpa', usulan: 0, berkas: [`${U}JendelaKirim.tsx`], bukti: /Buka antrean WhatsApp/ },
  { tombol: 'Kirim prescreening (email)', tempat: 'jendela kirim', sekarang: 'pop-up', usulan: 1, berkas: [`${U}JendelaKirim.tsx`], bukti: /<TanyaKaki[\s\S]{0,80}Kirim email ke/ },
  { tombol: 'Loloskan ke Psikotes', tempat: 'Lolos CV, baris & massal', sekarang: 'pop-up', usulan: 1, berkas: [`${L}useLamaranList.tsx`], bukti: /jenis === 'PINDAH_PSIKOTES'[\s\S]{0,200}<TanyaBaris/ },
  { tombol: 'Kirim link tes (email)', tempat: 'jendela kirim', sekarang: 'pop-up', usulan: 1, berkas: [`${U}JendelaKirim.tsx`], bukti: /Undangan psikotes/ },
  { tombol: 'Kirim ulang undangan', tempat: 'tab Psikotes', sekarang: 'pop-up', usulan: 1, berkas: [`${L}useLamaranList.tsx`], bukti: /jenis === 'KIRIM_ULANG'[\s\S]{0,200}<TanyaBaris/ },
  { tombol: 'Buat link baru', tempat: 'halaman sesi (di tab Psikotes dibuang sejak 9i)', sekarang: 'pop-up', usulan: 2, berkas: ['src/app/hrd/sessions/[sessionId]/SessionActions.tsx', `${L}JendelaTindakan.tsx`], bukti: /<PenegasanKuat\s+judul="Buat link baru\?"/ },
  { tombol: 'Ganti link (admin)', tempat: 'Detail kandidat', sekarang: 'alasan + pop-up', usulan: 2, berkas: [`${U}GantiLink.tsx`], bukti: /<PenegasanKuat/ },
  { tombol: 'Perpanjang link', tempat: 'Lolos CV / Psikotes', sekarang: 'jendela', usulan: 0, berkas: [`${U}JendelaPerpanjang.tsx`], bukti: /export/ },
  { tombol: 'Sesuaikan tes (admin)', tempat: 'tab Psikotes', sekarang: 'centang wajib', usulan: 2, berkas: [`${U}JendelaSesuaikanTes.tsx`], bukti: /type="checkbox"/ },
  { tombol: 'Pindahkan ke Interview', tempat: 'Tinjau hasil', sekarang: 'pop-up', usulan: 1, berkas: [`${U}TinjauHasilTes.tsx`, `${L}useLamaranList.tsx`], bukti: /<TanyaKaki\s+pertanyaan=\{`Pindahkan \$\{hasil\.nama\}/ },
  { tombol: 'Atur jadwal & kirim', tempat: 'jendela jadwal', sekarang: 'kaki (sudah)', usulan: 1, berkas: [`${U}JendelaJadwal.tsx`], bukti: /Ya, kirim/ },
  { tombol: 'Jadwal ulang', tempat: 'jendela jadwal ulang', sekarang: 'kaki (sudah)', usulan: 1, berkas: [`${U}JendelaJadwalUlang.tsx`], bukti: /Ya, kirim/ },
  { tombol: 'Tandai tidak hadir', tempat: 'Interview / Tinjau hasil', sekarang: 'pop-up', usulan: 1, berkas: [`${U}TinjauHasilTes.tsx`, `${L}useLamaranList.tsx`], bukti: /tidak hadir\?`/ },
  { tombol: 'Pindahkan ke Offering', tempat: 'Interview / Tinjau hasil', sekarang: 'pop-up', usulan: 1, berkas: [`${U}TinjauHasilTes.tsx`, `${L}useLamaranList.tsx`], bukti: /ke Offering\?`/ },
  { tombol: 'Penawaran dikirim / diterima', tempat: 'halaman sesi', sekarang: 'tanpa', usulan: 0, berkas: ['src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx'], bukti: /action: 'OFFER'/ },
  { tombol: 'Penawaran ditolak', tempat: 'halaman sesi', sekarang: 'tanpa', usulan: 1, berkas: ['src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx'], bukti: /Catat kandidat menolak tawaran\?/ },
  { tombol: 'Masuk kerja (bergabung)', tempat: 'halaman sesi', sekarang: 'tanpa', usulan: 1, berkas: ['src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx'], bukti: /Catat kandidat sudah bergabung\?/ },
  { tombol: 'Cadangkan', tempat: 'menu ⋯ / Tinjau hasil / massal', sekarang: 'jendela / pop-up', usulan: 0, syarat: 'selalu jendela isian', berkas: [`${L}JendelaTindakan.tsx`, `${U}TinjauHasilTes.tsx`], bukti: /banyak=\{\{/ },
  { tombol: 'Batalkan cadangan / mundur', tempat: 'menu ⋯', sekarang: 'tanpa', usulan: 0, berkas: [`${L}useLamaranList.tsx`], bukti: /BATAL_CADANGAN/ },
  { tombol: 'Mengundurkan diri', tempat: 'menu ⋯', sekarang: 'jendela', usulan: [0, 1], syarat: '1 bila dari Psikotes/Tes teknis', berkas: [`${U}JendelaKeluar.tsx`], bukti: /tingkatMundur\(tahap\)/ },
  { tombol: 'Tidak lolos', tempat: 'semua tab, satu & massal', sekarang: 'kuat', usulan: 2, berkas: [`${U}JendelaKeluar.tsx`], bukti: /Saya sudah memeriksa daftar ini/ },
  { tombol: 'Cabut keputusan', tempat: 'halaman sesi', sekarang: 'pop-up', usulan: 2, berkas: ['src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx'], bukti: /<PenegasanKuat/ },
  { tombol: 'Aktifkan kembali sesi', tempat: 'halaman sesi', sekarang: 'pop-up', usulan: 1, berkas: ['src/app/hrd/sessions/[sessionId]/SessionActions.tsx'], bukti: /<TanyaBaris|<TanyaKaki/ },
  { tombol: 'Kirim hasil ke user', tempat: 'Tinjau hasil / Psikotes', sekarang: 'pop-up', usulan: [1, 2], syarat: '2 bila lebih dari 20 email', berkas: [`${U}KirimHasilUser.tsx`, `${U}KirimHasilMassal.tsx`], bukti: /tingkatKirimHasil\(/ },
  { tombol: 'Kirim ulang surat', tempat: 'Surat belum terkirim', sekarang: 'pop-up', usulan: 1, berkas: ['src/app/hrd/surat/SuratList.tsx'], bukti: /<TanyaBaris/ },
  { tombol: 'Simpan & kirim undangan', tempat: 'Input lamaran → Ketik manual', sekarang: 'pop-up', usulan: 1, berkas: [`${L}TambahManual.tsx`], bukti: /<TanyaKaki/ },
  { tombol: 'Nonaktifkan akun / Hapus dokumen / Hapus simulasi', tempat: 'Pengguna / Pengaturan lowongan / Psikotes', sekarang: 'pop-up', usulan: 2, berkas: ['src/app/hrd/pengguna/UserManager.tsx', 'src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx', 'src/app/hrd/simulasi/SimulasiPanel.tsx'], bukti: /<PenegasanKuat/ },
];

/** Mengundurkan diri: tingkat 1 bila TIDAK bisa dibatalkan (Psikotes / Tes teknis), selain itu 0. */
export function tingkatMundur(tahap: string): 0 | 1 {
  return bolehBatalMundur(tahap).boleh ? 0 : 1;
}

/** Ambang "kirim hasil ke user" naik ke tingkat 2 — mockup: "2 bila lebih dari 20 email". */
export const AMBANG_KUAT_KIRIM_HASIL = 20;

export function tingkatKirimHasil(jumlahEmail: number): 1 | 2 {
  return jumlahEmail > AMBANG_KUAT_KIRIM_HASIL ? 2 : 1;
}

export function sebutanTingkat(t: BarisPenegasan['usulan']): string {
  const nama = (x: Tingkat) => (x === 0 ? '0 · tanpa' : x === 1 ? '1 · ringkas' : '2 · kuat');
  return typeof t === 'number' ? nama(t) : `${nama(t[0])} / ${nama(t[1])}`;
}

/**
 * Bilah massal tingkat 1 menyebut yang DILEWATI sebagai jumlah, bukan nama (keputusan
 * pemilik K5, 4 Desember 2026). Nama & sebabnya disebut ringkasan `massal()` sesudah
 * selesai — server yang memutuskan dilewati (409), jadi daftar di sana yang pasti.
 */
export function kalimatDilewatiBilah(n: number): string {
  return `${n} kandidat dilewati — nama & sebabnya disebut sesudah selesai.`;
}
