/**
 * Menyusun uji/hasil/screenshot/manifest.json dari KODE (dibaca 30 Oktober 2026),
 * bukan dari mengeklik. Satu butir = satu gambar yang harus ada, atau ditandai
 * TIDAK TERSEDIA + sebab di LAPORAN.md.
 *
 *   node uji/screenshot/susun-manifest.mjs
 *
 * Bidang tiap butir:
 *   id       kunci unik (dipakai skrip pemotret & LAPORAN.md)
 *   folder   folder tujuan di uji/hasil/screenshot/
 *   jenis    halaman | chip | baris | menu | massal | popup | tegas | tooltip | kosong | galat
 *   url      alamat (token/id diganti {..})
 *   pemicu   tombol/langkah untuk sampai ke sana
 *   keadaan  data yang dibutuhkan
 *   jangan   tombol AKHIR yang tidak boleh ditekan di layar itu
 *   peran    admin (bawaan) | hrd | keduanya
 *   efek     efek samping yang terjadi walau hanya membuka (kalau ada)
 *   sumber   berkas:baris
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const M = [];
const b = (folder, jenis, id, o = {}) => M.push({ id, folder, jenis, peran: 'admin', ...o });

// ── 00-umum ────────────────────────────────────────────────────────────────
const U = '00-umum';
b(U, 'halaman', 'akar', { url: '/', sumber: 'app/page.tsx' });
b(U, 'halaman', 'login', { url: '/hrd/login', sumber: 'hrd/login/page.tsx' });
b(U, 'galat', 'login-salah', { url: '/hrd/login', pemicu: 'Masuk dengan sandi salah', jangan: [], efek: 'menambah hitungan batas login (bukan akun uji yang dipakai)', sumber: 'login/page.tsx:191' });
b(U, 'halaman', 'login-sandi-terlihat', { url: '/hrd/login', pemicu: 'ikon mata' });
b(U, 'halaman', 'bilah-atas', { url: '/hrd', keadaan: 'lencana STAGING tampil', sumber: 'hrd/layout.tsx:151-189' });
b(U, 'tooltip', 'lencana-staging', { url: '/hrd', pemicu: 'hover lencana STAGING', sumber: 'lib/lingkungan.ts:155' });
b(U, 'tooltip', 'nav-lencana-merah', { url: '/hrd', keadaan: 'ada jawaban screening menunggu / surat gagal', sumber: 'Nav.tsx:142' });
b(U, 'menu', 'menu-pengguna-admin', { url: '/hrd', pemicu: 'tombol nama · peran', sumber: '_ui/MenuPengguna.tsx:85' });
b(U, 'tooltip', 'menu-pengguna-email', { url: '/hrd', pemicu: 'hover tombol nama' });
b(U, 'halaman', 'keluar', { url: '/keluar', jangan: ['Keluar'], sumber: 'keluar/page.tsx' });
b(U, 'halaman', 'banner-versi-baru', { url: '/hrd', keadaan: 'NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA + /api/versi lebih baru', catatan: 'tidak muncul di localhost tanpa env sementara', sumber: '_ui/BannerVersi.tsx:42' });
b(U, 'halaman', 'halaman-404', { url: '/hrd/sessions/tidak-ada' });

// ── 01-kandidat (/hrd) ─────────────────────────────────────────────────────
const K = '01-kandidat';
b(K, 'halaman', 'kandidat-bawaan', { url: '/hrd', sumber: 'hrd/page.tsx' });
for (const p of ['30', 'TAHUN']) b(K, 'chip', `kandidat-periode-${p}`, { url: `/hrd?periode=${p}` });
b(K, 'chip', 'kandidat-saring-lowongan', { url: '/hrd?posisi={positionId}' });
b(K, 'chip', 'kandidat-saring-departemen', { url: '/hrd?departemen={id}', keadaan: 'ada departemen', catatan: 'menampilkan catatan "Saringan departemen tidak terbawa…"' });
b(K, 'halaman', 'kandidat-waktu-p90', { url: '/hrd', pemicu: 'saklar Median|P90 → P90', sumber: '_kandidat/WaktuTahap.tsx:33' });
b(K, 'halaman', 'kandidat-rincian-bagian', { url: '/hrd', pemicu: 'buka <details> "Rincian bagian"' });
b(K, 'halaman', 'kandidat-terpilih', { url: '/hrd', pemicu: 'klik satu kandidat di daftar', sumber: 'KandidatTable.tsx' });
b(K, 'halaman', 'kandidat-terpilih-skor-belum-jadi', { url: '/hrd', keadaan: 'hasil PENDING/FAILED', sumber: 'KandidatTable.tsx:342' });
b(K, 'kosong', 'kandidat-cari-tidak-cocok', { url: '/hrd', pemicu: 'cari "zzzz"' });

// ── 02-progress-rekrutmen ──────────────────────────────────────────────────
const P = '02-progress-rekrutmen';
const P0 = `${P}/00-halaman`;
b(P0, 'halaman', 'progress-kepala', { url: '/hrd/lamaran', sumber: 'lamaran/page.tsx:1226' });
b(P0, 'tooltip', 'pil-surat-penolakan-menyala', { url: '/hrd/lamaran', keadaan: 'SMTP siap + MAIL_PENOLAKAN_AKTIF', catatan: 'di staging surat ditahan → SMTP dianggap siap' });
b(P0, 'popup', 'cara-kerja', { url: '/hrd/lamaran', pemicu: 'Cara kerja', sumber: '_ui/CaraKerja.tsx' });
b(P0, 'halaman', 'banner-smtp-belum-diatur', { keadaan: '!smtpSiap', catatan: 'staging menahan surat → smtpSiap=true; hampir pasti TIDAK TERSEDIA', sumber: 'page.tsx:1259' });
b(P0, 'halaman', 'banner-imap-belum-diisi', { keadaan: 'IMAP_USER kosong', sumber: 'page.tsx:1271' });
b(P0, 'halaman', 'banner-penarikan-gagal', { keadaan: 'state.lastError', sumber: 'page.tsx:1282' });
b(P0, 'halaman', 'kotak-selisih-hitungan', { keadaan: 'jumlah tab ≠ total', catatan: 'pengaman; normalnya TIDAK TERSEDIA', sumber: 'LamaranList.tsx:2713' });
b(P0, 'halaman', 'catatan-sesi-tanpa-lamaran', { keadaan: 'sesiTanpaLamaran > 0', sumber: 'LamaranList.tsx:2726' });
b(P0, 'halaman', 'kotak-pengiriman-terputus', { keadaan: 'catatan localStorage pengiriman terputus', catatan: 'bisa ditanam lewat localStorage di konteks peramban uji (tanpa menulis server)', sumber: 'LamaranList.tsx:2944' });
b(P0, 'popup', 'input-lamaran-tarik-email', { url: '/hrd/lamaran', pemicu: '+ Input lamaran → tab Tarik email', jangan: ['Tarik email sekarang'], sumber: 'InputLamaran.tsx:132' });
b(P0, 'popup', 'input-lamaran-ketik-inbox', { pemicu: 'tab Ketik manual, tahap Inbox', jangan: ['Simpan'] });
b(P0, 'popup', 'input-lamaran-ketik-lolos-cv', { pemicu: 'tahap Lolos CV', jangan: ['Simpan & jalankan'] });
b(P0, 'popup', 'input-lamaran-ketik-psikotes-email', { pemicu: 'tahap Psikotes, lewat Email, posisi dipilih', jangan: ['Simpan & jalankan'] });
b(P0, 'popup', 'input-lamaran-ketik-psikotes-wa', { pemicu: 'tahap Psikotes, lewat WhatsApp', jangan: ['Simpan & siapkan pesan WhatsApp'] });
b(P0, 'popup', 'input-lamaran-sumber-lainnya', { pemicu: 'Sumber = Lainnya' });
b(P0, 'galat', 'input-lamaran-validasi', { pemicu: 'tahap Psikotes, isian kosong → daftar masalah', sumber: 'TambahManual.tsx:308' });
b(P0, 'galat', 'input-lamaran-nomor-tak-terbaca', { pemicu: 'Psikotes+WA, nomor "0812 (WA)"' });
b(P0, 'popup', 'input-lamaran-periksa-lagi', { pemicu: 'isian lengkap → kotak "Periksa lagi"' });
b(P0, 'tegas', 'input-lamaran-duplikat', { pemicu: 'Simpan dengan email yang sudah ada', jangan: ['Pakai lamaran ini', 'Buat lamaran baru terpisah'], catatan: 'kotak duplikat muncul dari respons 409 — Simpan TIDAK menulis kalau duplikat; tetap harus dipastikan dulu lewat data', sumber: 'TambahManual.tsx:882' });
b(P0, 'tegas', 'input-lamaran-konfirmasi-kirim', { pemicu: 'Psikotes+Email lengkap → Simpan & jalankan', jangan: ['Ya, simpan & kirim'] });
b(P0, 'popup', 'input-lamaran-csv-glints', { pemicu: 'tab CSV Glints', jangan: ['Impor N baris'], sumber: 'ImporGlints.tsx' });
b(P0, 'popup', 'input-lamaran-csv-pemetaan', { pemicu: 'pilih berkas CSV contoh (lokal, tidak diunggah sampai Impor)' });
b(P0, 'galat', 'input-lamaran-csv-tak-terbaca', { pemicu: 'pilih berkas bukan CSV' });

const TAB = [
  ['01-inbox', 'BELUM_SCREENING'], ['02-lolos-cv', 'LOLOS_CV'], ['03-psikotes', 'PSIKOTES'],
  ['04-tes-teknis', 'TES_TEKNIS'], ['05-interview', 'INTERVIEW'], ['06-hasil-interview', 'HASIL_INTERVIEW'],
  ['07-offering', 'OFFERING'], ['08-bergabung', 'BERGABUNG'], ['09-cadangan', 'CADANGAN'],
  ['10-mengundurkan-diri', 'MENGUNDURKAN_DIRI'], ['11-tidak-lolos', 'TIDAK_LOLOS'],
];
for (const [f, t] of TAB) {
  const F = `${P}/${f}`;
  const url = t === 'BELUM_SCREENING' ? '/hrd/lamaran' : `/hrd/lamaran?tab=${t}`;
  b(F, 'halaman', `${t}-halaman`, { url });
  b(F, 'kosong', `${t}-kosong`, { url: `${url}${url.includes('?') ? '&' : '?'}posisi={lowongan tanpa kandidat di tab ini}`, catatan: 'kosong lewat saringan posisi' });
  b(F, 'chip', `${t}-saring-belum-dipetakan`, { url: `${url}${url.includes('?') ? '&' : '?'}posisi=belum-dipetakan` });
  b(F, 'chip', `${t}-saring-lowongan-ditutup`, { url: `${url}${url.includes('?') ? '&' : '?'}posisi=lowongan-ditutup`, keadaan: 'berjalanDitutup > 0' });
  b(F, 'chip', `${t}-ukuran-50`, { url: `${url}${url.includes('?') ? '&' : '?'}ukuran=50` });
  b(F, 'halaman', `${t}-halaman-2`, { url: `${url}${url.includes('?') ? '&' : '?'}hal=2`, keadaan: '>20 baris di tab' });
}
// urut & dibuka
for (const t of ['BELUM_SCREENING', 'TIDAK_LOLOS']) {
  const F = `${P}/${t === 'BELUM_SCREENING' ? '01-inbox' : '11-tidak-lolos'}`;
  b(F, 'chip', `${t}-urut-lama`, { url: `/hrd/lamaran?${t === 'BELUM_SCREENING' ? '' : `tab=${t}&`}urut=lama` });
  b(F, 'tooltip', `${t}-urut-tooltip`, { pemicu: 'hover "Terlama dulu"', catatan: 'title "Kembali ke halaman pertama"' });
}
for (const d of ['baru', 'lama']) b(`${P}/02-lolos-cv`, 'chip', `LOLOS_CV-dibuka-${d}`, { url: `/hrd/lamaran?tab=LOLOS_CV&dibuka=${d}` });
// chip keadaan
const KEA = {
  LOLOS_CV: ['BELUM_DIKIRIM', 'MENUNGGU_WA', 'MENUNGGU_KANDIDAT', 'SIAP_DITINJAU', 'KEDALUWARSA'],
  PSIKOTES: ['BELUM_DIKIRIM', 'MENUNGGU_KANDIDAT', 'SIAP_DITINJAU', 'KEDALUWARSA', 'LINK_BARU_BELUM_DIKIRIM'],
};
for (const [t, ks] of Object.entries(KEA)) for (const k of ks)
  b(`${P}/${t === 'LOLOS_CV' ? '02-lolos-cv' : '03-psikotes'}`, 'chip', `${t}-chip-${k}`, { url: `/hrd/lamaran?tab=${t}&keadaan=${k}`, sumber: 'lib/tahap.ts:1077; LamaranList.tsx:6147' });
for (const a of ['TEKNIS_BELUM_SESUAI', 'PERNAH_MENDAFTAR', 'BERKAS_TIDAK_LENGKAP', 'SESI_DIBATALKAN', 'TANPA'])
  b(`${P}/11-tidak-lolos`, 'chip', `TIDAK_LOLOS-alasan-${a}`, { url: `/hrd/lamaran?tab=TIDAK_LOLOS&alasan=${a}`, sumber: 'lib/alasan-tidak-lolos.ts:42' });

// menu ⋯ per kombinasi keadaan (LamaranList.tsx:1308-1813)
const MENU = {
  '01-inbox': ['NEW'],
  '02-lolos-cv': ['belum-dikirim-aplikasi', 'belum-dikirim-wa', 'menunggu-wa', 'menunggu-kandidat-aplikasi', 'siap-ditinjau', 'kedaluwarsa', 'tanpa-posisi-template-belum-ada'],
  '03-psikotes': ['belum-dikirim-link', 'menunggu-belum-mulai', 'mengerjakan-tidak-lolos-mati', 'perlu-ditinjau', 'kedaluwarsa-belum-mulai', 'kedaluwarsa-sesudah-mulai', 'link-baru-belum-dikirim', 'tes-tidak-cocok-lowongan'],
  '04-tes-teknis': ['belum-dikirim', 'sudah-dikirim'],
  '05-interview': ['tanpa-sesi', 'belum-dijadwalkan', 'terjadwal', 'terjadwal-dengan-penilai'],
  '06-hasil-interview': ['belum-dicatat', 'lolos'],
  '07-offering': ['menunggu-jawaban', 'diterima'],
  '08-bergabung': ['bergabung'],
  '09-cadangan': ['dari-inbox', 'dari-hasil-tes'],
  '10-mengundurkan-diri': ['mundur'],
  '11-tidak-lolos': ['dengan-sesi', 'ignored-dari-inbox'],
};
for (const [f, ks] of Object.entries(MENU)) for (const k of ks) {
  b(`${P}/${f}`, 'baris', `${f}-baris-${k}`, { keadaan: k, catatan: 'baris + tombol utama + lencana' });
  b(`${P}/${f}`, 'menu', `${f}-menu-${k}`, { keadaan: k, pemicu: 'tombol ⋯', catatan: 'satu gambar per KOMBINASI isi menu' });
}
b(`${P}/03-psikotes`, 'tooltip', 'psikotes-tidak-lolos-mati', { keadaan: 'sedang mengerjakan', pemicu: 'hover "Tidak lolos" yang mati di menu ⋯', sumber: 'lib/tidak-lolos.ts' });
b(`${P}/02-lolos-cv`, 'tooltip', 'lolos-cv-template-belum-ada', { keadaan: 'mode WA + form dipasang, tanpa template' });
b(`${P}/01-inbox`, 'tooltip', 'cv-nama-terpotong', { pemicu: 'hover nama berkas CV', keadaan: 'lampiran bernama panjang' });
b(`${P}/02-lolos-cv`, 'baris', 'lolos-cv-cv-dibuka', { keadaan: 'CV sudah dibuka (✓ HH.MM)', catatan: 'dibaca dari lamaran_dibuka yang sudah ada — saya tidak membuka CV' });
b(`${P}/01-inbox`, 'tooltip', 'lencana-cek-nama', { keadaan: 'nama & email berbeda' });

// massal (MASSAL_TAB, LamaranList.tsx:656)
const MAS = {
  '01-inbox': ['pindah-lolos-cv', 'cadangan', 'tidak-lolos'],
  '02-lolos-cv': ['kirim-prescreening', 'tidak-lolos', 'campur-mode-galat'],
  '03-psikotes': ['kirim-link-psikotes', 'tidak-lolos', 'tidak-lolos-sudah-ada-hasil-galat', 'kirim-hasil-ke-user', 'kirim-hasil-campur-lowongan-galat'],
  '04-tes-teknis': ['kirim-tautan-ujian'],
  '05-interview': ['kirim-undangan-interview'],
  '09-cadangan': ['pindah-lolos-cv', 'tidak-lolos'],
};
for (const [f, ks] of Object.entries(MAS)) {
  b(`${P}/${f}`, 'massal', `${f}-bilah-massal`, { pemicu: 'centang 2 baris' });
  for (const k of ks) b(`${P}/${f}`, k.endsWith('galat') ? 'galat' : 'popup', `${f}-massal-${k}`, { pemicu: `centang → ${k}` });
}

// pop-up (LamaranList.tsx:4252-6076 + _ui/)
const PO = (f, id, o) => b(`${P}/${f}`, o.jenis ?? 'popup', id, o);
PO('01-inbox', 'rincian-lamaran', { pemicu: 'Rincian (kolom Diterima)', jangan: [] });
PO('01-inbox', 'rincian-lamaran-ubah-data', { pemicu: 'Rincian → Ubah data', jangan: ['Simpan perubahan'] });
PO('01-inbox', 'pindah-lolos-cv-satu', { pemicu: 'Pindahkan ke Lolos CV', jangan: ['Simpan & pindahkan'] });
PO('01-inbox', 'pindah-lolos-cv-banyak', { pemicu: 'massal Pindahkan', jangan: ['Simpan & pindahkan N kandidat'] });
PO('01-inbox', 'tegas-cadangan-massal', { jenis: 'tegas', jangan: ['Ya, jadikan cadangan'] });
PO('01-inbox', 'tidak-lolos-inbox', { pemicu: '⋯ Tidak lolos', jangan: ['Tidak lolos & kirim N email', 'Tandai N tidak lolos', 'Tidak lolos & siapkan antrean WhatsApp'] });
PO('01-inbox', 'tidak-lolos-kabar-wa', { pemicu: 'Kabari lewat WhatsApp' });
PO('01-inbox', 'tidak-lolos-kabar-tidak', { pemicu: 'Tidak dikabari' });
PO('01-inbox', 'tidak-lolos-galat-alasan', { jenis: 'galat', pemicu: 'tanpa alasan → kaki "Alasan belum dipilih"' });
PO('01-inbox', 'tegas-tidak-lolos-email', { jenis: 'tegas', pemicu: 'isi alasan+posisi, Email → Tidak lolos & kirim', jangan: ['Ya, tandai & kirim'] });
PO('01-inbox', 'cadangan', { pemicu: '⋯ Cadangan', jangan: ['Jadikan cadangan'] });
PO('01-inbox', 'mengundurkan-diri', { pemicu: '⋯ Mengundurkan diri', jangan: ['Catat mengundurkan diri'] });
PO('02-lolos-cv', 'kirim-prescreening-aplikasi', { jangan: ['Kirim N email', 'Siapkan antrean'] });
PO('02-lolos-cv', 'kirim-prescreening-aplikasi-sunting', { pemicu: 'Sunting pesan' });
PO('02-lolos-cv', 'tegas-kirim-prescreening-email', { jenis: 'tegas', jangan: ['Ya, kirim sekarang'] });
PO('02-lolos-cv', 'kirim-prescreening-wa', { keadaan: 'mode WA', jangan: ['Siapkan antrean N WhatsApp'] });
PO('02-lolos-cv', 'tinjau-jawaban', { keadaan: 'SIAP_DITINJAU', jangan: ['Tidak lolos', 'Cadangan', 'Lanjut ke …'] });
PO('02-lolos-cv', 'tinjau-jawaban-gulir', { pemicu: 'gulir isi' });
PO('02-lolos-cv', 'tinjau-jawaban-tidak-lolos-di-atas', { jenis: 'tegas', pemicu: 'Tinjau jawaban → Tidak lolos', jangan: ['Tidak lolos & kirim', 'Tandai tidak lolos'] });
PO('02-lolos-cv', 'catat-keputusan-wa', { keadaan: 'MENUNGGU_WA', jangan: ['Tidak lolos', 'Cadangan', 'Lanjut ke X'] });
PO('02-lolos-cv', 'catat-keputusan-wa-galat-jam', { jenis: 'galat', pemicu: 'jam menjawab di masa depan' });
PO('02-lolos-cv', 'tegas-catat-keputusan-lanjut', { jenis: 'tegas', pemicu: 'Lanjut ke X', jangan: ['Ya, lanjut ke X'] });
PO('02-lolos-cv', 'catat-keputusan-tidak-lolos-di-atas', { jenis: 'tegas', pemicu: 'Catat keputusan → Tidak lolos' });
PO('02-lolos-cv', 'buka-kembali-tautan-prescreening', { keadaan: 'KEDALUWARSA', jangan: ['Buka kembali'] });
PO('02-lolos-cv', 'antrean-wa', { keadaan: 'antrean WA tersimpan (DISIAPKAN_WA) milik akun', catatan: 'hanya kalau sudah ada; Siapkan pesan/Buka WhatsApp/Catat menulis', jangan: ['Siapkan pesan', 'Buka WhatsApp', 'Catat sebagai dibuka'] });
PO('03-psikotes', 'kirim-link-psikotes', { keadaan: 'belum dikirim link', jangan: ['Kirim N email', 'Siapkan antrean'] });
PO('03-psikotes', 'kirim-link-psikotes-wa', { pemicu: 'Saluran WhatsApp' });
PO('03-psikotes', 'tegas-kirim-link-psikotes', { jenis: 'tegas', jangan: ['Ya, kirim sekarang'] });
PO('03-psikotes', 'tinjau-hasil', { keadaan: 'SIAP_DITINJAU', pemicu: 'Tinjau hasil' });
for (const tab of ['prescreening', 'hasil-form', 'ujian-tulis', 'papi', 'disc', 'belbin', 'kraepelin', 'cfit']) {
  PO('03-psikotes/popup-tinjau-hasil', `tinjau-hasil-tab-${tab}-ringkasan`, { pemicu: `tab ${tab}` });
  if (!['prescreening', 'hasil-form', 'ujian-tulis'].includes(tab)) PO('03-psikotes/popup-tinjau-hasil', `tinjau-hasil-tab-${tab}-jawaban`, { pemicu: `tab ${tab} → Jawaban` });
}
PO('03-psikotes/popup-tinjau-hasil', 'tinjau-hasil-cfit-lihat-soal-kunci-ganda', { pemicu: 'Lihat N soal ini' });
PO('03-psikotes/popup-tinjau-hasil', 'tinjau-hasil-kraepelin-panel-soal', { pemicu: 'Jawaban → klik satu soal' });
PO('03-psikotes/popup-tinjau-hasil', 'tinjau-hasil-papi-saring-faktor', { pemicu: 'klik nama faktor' });
PO('03-psikotes/popup-tinjau-hasil', 'tinjau-hasil-prescreening-wa', { keadaan: 'prescreening lewat WA' });
PO('03-psikotes/popup-tinjau-hasil', 'tinjau-hasil-kirim-ke-user', { pemicu: 'Kirim hasil ke user', jangan: ['Kirim ke N user', 'Cabut'] });
PO('03-psikotes/popup-tinjau-hasil', 'tegas-kirim-hasil-ke-user', { jenis: 'tegas', jangan: ['Ya, kirim ke N user'] });
PO('03-psikotes/popup-tinjau-hasil', 'tegas-lolos-lanjut', { jenis: 'tegas', pemicu: 'Lolos, lanjut X', jangan: ['Ya, lanjut X'] });
PO('03-psikotes/popup-tinjau-hasil', 'tidak-lolos-dari-tinjau-hasil', { jenis: 'tegas', pemicu: 'Tidak lolos', jangan: ['Tidak lolos & kirim', 'Tandai tidak lolos'] });
PO('03-psikotes', 'buka-kembali-sesi', { keadaan: 'kedaluwarsa', jangan: ['Buka kembali'] });
PO('03-psikotes', 'buka-kembali-sesi-tidak-bisa', { keadaan: 'semua tes sudah selesai' });
PO('03-psikotes', 'lihat-link-tes', { efek: 'membuka link DICATAT di review_logs (sama seperti HRD)', catatan: 'perlu persetujuan' });
PO('03-psikotes', 'buat-link-baru', { jangan: ['Ya, buat link baru'] });
PO('03-psikotes', 'sesuaikan-tes', { keadaan: 'tesTidakCocok', jangan: ['Sesuaikan & terbitkan link baru'] });
PO('03-psikotes', 'tegas-kirim-ulang-undangan', { jenis: 'tegas', jangan: ['Ya, kirim sekarang'] });
PO('03-psikotes', 'kirim-link-baru', { keadaan: 'LINK_BARU_BELUM_DIKIRIM', jangan: ['Kirim N email'] });
PO('03-psikotes', 'kirim-hasil-massal', { jangan: ['Kirim N surat', 'Ya, kirim sekarang'] });
PO('04-tes-teknis', 'panel-wa-ujian', { pemicu: 'Kirim tautan ujian (baris terlipat)', jangan: ['Terbitkan tautan', 'Buka kembali sampai tanggal ini'] });
PO('04-tes-teknis', 'ujian-massal', { jangan: ['Kirim ke N kandidat', 'Ya, terbitkan & kirim semua'] });
PO('05-interview', 'jadwal-interview-email', { jangan: ['Simpan jadwalnya saja', 'Simpan & kirim undangan'] });
PO('05-interview', 'jadwal-interview-wa', { pemicu: 'Kabari: WhatsApp', jangan: ['Simpan & buka WhatsApp'] });
PO('05-interview', 'jadwal-interview-luar', { pemicu: 'Sudah dikabari di luar aplikasi' });
PO('05-interview', 'tegas-jadwal-interview', { jenis: 'tegas', jangan: ['Ya, simpan & kirim'] });
PO('05-interview', 'jadwal-interview-tanpa-sesi', { keadaan: 'Interview tanpa sesi' });
PO('05-interview', 'panel-wa-interview', { keadaan: 'terjadwal', jangan: ['Buka WhatsApp'] });
PO('05-interview', 'undangan-massal', { jangan: ['Kirim ke N kandidat', 'Ya, kirim semua'] });
PO('05-interview', 'tinjau-penilaian-tab-penilaian', { keadaan: 'ada penilai', pemicu: 'Tinjau penilaian & hasil', jangan: ['Tandai sudah dilihat'] });

// ── 03-halaman-sesi ─────────────────────────────────────────────────────────
const S = '03-halaman-sesi';
for (const k of ['aktif', 'kedaluwarsa', 'dibatalkan', 'selesai', 'tanpa-hasil', 'keputusan-terkunci', 'interview-belum-dijadwalkan', 'interview-terjadwal-penilai', 'interview-lolos-penawaran', 'penawaran-diterima-bergabung'])
  b(S, 'halaman', `sesi-${k}`, { url: '/hrd/sessions/{id}', keadaan: k });
b(S, 'tegas', 'sesi-perpanjang', { pemicu: 'Perpanjang masa berlaku', jangan: ['Perpanjang'] });
b(S, 'tegas', 'sesi-buat-link-baru', { pemicu: 'Buat link baru', jangan: ['Ya, buat link baru'] });
b(S, 'tegas', 'sesi-batalkan', { pemicu: 'Batalkan sesi', jangan: ['Batalkan sesi'] });
b(S, 'tegas', 'sesi-aktifkan-kembali', { keadaan: 'dibatalkan', jangan: ['Ya, aktifkan kembali'] });
b(S, 'halaman', 'sesi-keputusan-form-tidak-lolos', { pemicu: 'pilih Tidak lolos test' });
b(S, 'tegas', 'sesi-keputusan-kirim-penolakan', { jangan: ['Ya, simpan & kirim'] });
b(S, 'tegas', 'sesi-cabut-keputusan', { jangan: ['Ya, cabut keputusan'] });
b(S, 'tegas', 'sesi-tambah-waktu', { keadaan: 'tes DISC/PAPI/Belbin', jangan: ['Tambahkan', 'Ya, buka lagi & tambah waktu'] });
b(S, 'tooltip', 'sesi-tambah-waktu-mati', { keadaan: 'CFIT/Kraepelin' });
b(S, 'popup', 'sesi-jadwal-interview', { jangan: ['Simpan jadwalnya saja', 'Simpan & kirim undangan'] });
b(S, 'halaman', 'sesi-tahapan-hasil-wawancara-form', { pemicu: 'Ubah/isi hasil wawancara', jangan: ['Simpan', 'Hapus catatan'] });
b(S, 'halaman', 'sesi-hasil-cetak', { url: '/hrd/sessions/{id}/hasil' });
for (const t of ['disc', 'papi', 'belbin', 'cfit', 'kraepelin-kotak']) {
  b(S, 'halaman', `hasil-${t}`, { url: '/hrd/results/{id}' });
  b(S, 'halaman', `hasil-${t}-jawaban`, { url: '/hrd/results/{id}', pemicu: 'Tampilkan jawaban per soal' });
}
b(S, 'halaman', 'hasil-banding', { url: '/hrd/results/{id}?banding=1', keadaan: 'hasil dengan norma/tafsir lama' });
b(S, 'halaman', 'hasil-dua-kolom-user', { keadaan: 'salinan beku berbeda dari sekarang' });
b(S, 'halaman', 'hasil-gagal-dihitung', { keadaan: 'CALCULATION_FAILED' });
b(S, 'tegas', 'hasil-hitung-ulang-admin', { pemicu: 'Hitung ulang…', jangan: ['Hitung ulang'] });
b(S, 'tegas', 'hasil-tandai-review', { pemicu: 'Tandai untuk review', jangan: ['Ya, tandai'] });
b(S, 'halaman', 'hasil-audit-trail', { pemicu: 'buka "Audit trail perhitungan"' });

// ── 04-surat-belum-terkirim ────────────────────────────────────────────────
const SU = '04-surat-belum-terkirim';
b(SU, 'halaman', 'surat-daftar', { url: '/hrd/surat' });
b(SU, 'kosong', 'surat-kosong', { keadaan: 'tidak ada surat gagal' });
b(SU, 'tegas', 'surat-kirim-ulang-satu', { jangan: ['Ya, kirim ulang'] });
b(SU, 'tegas', 'surat-kirim-ulang-semua', { jangan: ['Ya, kirim ulang semua'] });

// ── 05-pengaturan-lowongan ─────────────────────────────────────────────────
const L1 = '05-pengaturan-lowongan/01-lowongan';
b(L1, 'halaman', 'lowongan-daftar', { url: '/hrd/pengaturan-lowongan?tab=lowongan' });
b(L1, 'halaman', 'lowongan-tampilkan-ditutup', { pemicu: 'Tampilkan lowongan ditutup' });
b(L1, 'kosong', 'lowongan-cari-tidak-cocok', { pemicu: 'cari "zzzz"' });
b(L1, 'popup', 'lowongan-cara-kerja', { pemicu: 'Cara kerja' });
b(L1, 'popup', 'lowongan-buka-baru', { pemicu: 'Buka lowongan baru', jangan: ['Buka & atur rincian'] });
b(L1, 'galat', 'lowongan-buka-baru-galat', { pemicu: 'tekan tanpa jenjang/posisi' });
b(L1, 'popup', 'lowongan-kelola-departemen', { pemicu: 'Kelola', jangan: ['Tambah', 'Hapus', 'Ya, hapus'] });
b(L1, 'tegas', 'lowongan-departemen-hapus', { keadaan: 'departemen tak dipakai', jangan: ['Ya, hapus'] });
b(L1, 'halaman', 'lowongan-peringatan-terbuka', { pemicu: 'buka <details> peringatan' });
const L2 = '05-pengaturan-lowongan/02-dokumen';
for (const j of ['prescreening', 'tes-teknis', 'data-diri']) {
  b(L2, 'halaman', `dokumen-${j}`, { url: `/hrd/pengaturan-lowongan?tab=dokumen&jenis=${j}` });
  b(L2, 'popup', `dokumen-${j}-buat`, { pemicu: '+ Buat …', jangan: ['Buat & sunting'] });
  b(L2, 'menu', `dokumen-${j}-menu`, { pemicu: '⋯' });
  b(L2, 'popup', `dokumen-${j}-riwayat-versi`, { pemicu: '⋯ Riwayat versi', jangan: ['Berlakukan', 'Hapus'] });
  b(L2, 'tegas', `dokumen-${j}-hapus-versi`, { jangan: ['Hapus'] });
  b(L2, 'tegas', `dokumen-${j}-hapus-dokumen`, { jangan: ['Hapus dokumen'] });
  b(L2, 'popup', `penyunting-${j}`, { url: '/hrd/pengaturan-lowongan/dokumen/{akarId}', jangan: ['Simpan draf', 'Simpan sebagai versi N'] });
  b(L2, 'popup', `penyunting-${j}-kartu-terbuka`, { pemicu: 'buka satu kartu pertanyaan' });
  b(L2, 'popup', `penyunting-${j}-coba-ponsel`, { pemicu: 'Coba isi seperti kandidat', catatan: 'tanpa API' });
  b(L2, 'popup', `penyunting-${j}-coba-laptop`, { pemicu: 'Laptop' });
  b(L2, 'galat', `penyunting-${j}-coba-galat`, { pemicu: 'Lanjut/Kirim tanpa isi' });
  b(L2, 'popup', `penyunting-${j}-coba-ringkasan`, { pemicu: 'isi lalu Kirim jawaban (lokal saja)' });
}
b(L2, 'chip', 'dokumen-saring-dipakai', { pemicu: 'chip Dipakai' });
b(L2, 'chip', 'dokumen-saring-belum-dipakai', { pemicu: 'chip Belum dipakai' });
b(L2, 'popup', 'dokumen-cara-kerja', { pemicu: 'Cara kerja' });
b(L2, 'popup', 'dokumen-jenis-form', { pemicu: 'Jenis form (n)', jangan: ['Tambah jenis', 'Ya, hapus'] });
b(L2, 'halaman', 'dokumen-sow-aplikasi', { pemicu: 'SoW lewat aplikasi · buka', jangan: ['Buat versi baru', 'Berlakukan versi ini'] });
b(L2, 'popup', 'dokumen-sow-tambah', { pemicu: 'Tambah SoW', jangan: ['Buat draf'] });
b(L2, 'popup', 'dokumen-sow-draf', { pemicu: 'Sunting draf', keadaan: 'ada draf SoW', jangan: ['Simpan draf', 'Terbitkan', 'Terbitkan & berlakukan'] });
b(L2, 'popup', 'dokumen-sow-draf-pratinjau', { pemicu: 'Pratinjau' });
b(L2, 'tegas', 'dokumen-sow-hapus-naskah', { jangan: ['Hapus naskah'] });
b(L2, 'popup', 'penyunting-prescreening-tempel-banyak', { pemicu: '<details> Tempel banyak' });
b(L2, 'popup', 'penyunting-prescreening-pratinjau-aplikasi', { pemicu: 'pratinjau: Lewat aplikasi' });
b(L2, 'galat', 'penyunting-validasi', { pemicu: 'kosongkan bunyi soal → kotak masalah' });
const L3 = '05-pengaturan-lowongan/03-rincian-lowongan';
b(L3, 'halaman', 'rincian-wa', { url: '/hrd/pengaturan-lowongan/{id}', keadaan: 'mode WA dengan template' });
b(L3, 'halaman', 'rincian-wa-tanpa-template', { keadaan: 'mode WA tanpa template' });
b(L3, 'halaman', 'rincian-aplikasi', { pemicu: 'saklar ke Lewat aplikasi (lokal)', jangan: ['Simpan perubahan'] });
b(L3, 'halaman', 'rincian-ditutup', { keadaan: 'lowongan ditutup dengan kandidat berjalan' });
b(L3, 'halaman', 'rincian-ada-perubahan', { pemicu: 'ubah satu isian (lokal) → bilah "belum disimpan"' });
b(L3, 'galat', 'rincian-galat-kuota-anggaran', { pemicu: 'kuota 0, anggaran min>maks' });
b(L3, 'tegas', 'rincian-tutup-lowongan', { pemicu: 'saklar', jangan: ['Tutup lowongan', 'Buka lagi'] });
b(L3, 'tegas', 'rincian-gabungkan', { pemicu: 'Gabungkan… + pilih tujuan (pratinjau baca saja)', jangan: ['Gabungkan'] });
b(L3, 'tegas', 'rincian-hapus-belum-dipakai', { keadaan: 'lowongan tak dipakai', jangan: ['Hapus sekarang'] });
b(L3, 'tegas', 'rincian-hapus-sudah-dipakai', {});
b(L3, 'halaman', 'rincian-user-tambah', { pemicu: '+ Tambah user', jangan: ['Tambah user'] });
b(L3, 'tegas', 'rincian-user-nonaktifkan', { jangan: ['Ya, nonaktifkan'] });
b(L3, 'tegas', 'rincian-user-cabut-izin', { keadaan: 'user dengan tautan hasil', pemicu: 'hapus centang Terima psikotes', jangan: ['Ya, cabut izinnya'], catatan: 'centang tanpa tautan terdampak MENULIS LANGSUNG — hanya pada user bertautan' });
b(L3, 'tegas', 'rincian-simpan-paket-berubah', { keadaan: 'kandidat sedang tes', pemicu: 'ubah paket → Simpan perubahan (membuka modal, belum menulis)', jangan: ['Simpan perubahan (kaki modal)'] });

// ── 06-template-pesan ─────────────────────────────────────────────────────
for (const [f, tab] of [['01-prescreening', 'prescreening'], ['02-undangan-psikotes', 'psikotes'], ['03-tes-teknis', 'tes-teknis'], ['04-undangan-interview', 'interview'], ['05-tidak-lolos', 'tidak-lolos']]) {
  const T = `06-template-pesan/${f}`;
  b(T, 'halaman', `tp-${tab}`, { url: `/hrd/template-pesan?tab=${tab}` });
  if (tab !== 'prescreening') b(T, 'halaman', `tp-${tab}-wa`, { pemicu: 'Email|WhatsApp → WhatsApp', url: tab === 'interview' ? '/hrd/template-pesan?tab=interview&kanal=wa' : undefined });
  b(T, 'halaman', `tp-${tab}-tambah-versi`, { pemicu: '+ Tambah versi (lokal)', jangan: ['Simpan versi baru'] });
  b(T, 'galat', `tp-${tab}-pemeriksaan-tolak`, { pemicu: 'hapus {{link}}/sisipkan nama asli tes (lokal)' });
  b(T, 'tegas', `tp-${tab}-hapus-versi`, { pemicu: 'Hapus versi', jangan: ['Hapus versi'] });
  b(T, 'tooltip', `tp-${tab}-penanda`, { pemicu: 'hover chip penanda' });
}
b('06-template-pesan/01-prescreening', 'halaman', 'tp-prescreening-tanpa-template', { keadaan: 'lowongan WA tanpa template' });
b('06-template-pesan/01-prescreening', 'halaman', 'tp-prescreening-ditutup', { url: '/hrd/template-pesan?tab=prescreening&ditutup=1' });
b('06-template-pesan/01-prescreening', 'popup', 'tp-prescreening-salin', { pemicu: 'Salin dari lowongan lain…', jangan: ['Salin N versi'] });

// ── 07-psikotes ────────────────────────────────────────────────────────────
const PT = '07-psikotes';
b(`${PT}/01-tes`, 'halaman', 'psikotes-tes', { url: '/hrd/psikotes?tab=tes' });
b(`${PT}/01-tes`, 'tegas', 'psikotes-tes-matikan', { pemicu: 'saklar Aktif → mati', jangan: ['Ya, matikan'], catatan: 'menyalakan MENULIS tanpa tegas — hanya klik saklar yang menyala' });
b(`${PT}/01-tes`, 'tooltip', 'psikotes-kelengkapan-tooltip', {});
b(`${PT}/01-tes`, 'halaman', 'psikotes-riwayat-terbuka', { pemicu: '<details> Riwayat perubahan & Riwayat norma' });
b(`${PT}/02-video-instruksi`, 'halaman', 'psikotes-video', { url: '/hrd/psikotes?tab=video' });
b(`${PT}/02-video-instruksi`, 'galat', 'psikotes-video-tautan-ditolak', { pemicu: 'ketik tautan Drive (lokal)', jangan: ['Simpan tautan'] });
b(`${PT}/03-simulasi`, 'halaman', 'psikotes-simulasi', { url: '/hrd/psikotes?tab=simulasi', efek: 'membuka tab ini menghapus simulasi SIAPA PUN yang tak dipakai >24 jam (bersihkanSimulasiLama)' });
b(`${PT}/03-simulasi`, 'halaman', 'psikotes-simulasi-rekam-video', { pemicu: 'pilih Rekam video (lokal)', jangan: ['Mulai simulasi'] });
b(`${PT}/03-simulasi`, 'tegas', 'psikotes-simulasi-hapus', { keadaan: 'ada simulasi milik akun', jangan: ['Ya, hapus'] });
for (const k of ['papi', 'disc', 'belbin', 'kraepelin', 'cfit']) {
  const tabs = k === 'belbin' ? ['tafsir', 'riwayat'] : k === 'disc' ? ['norma', 'tafsir', 'aturan', 'riwayat'] : ['norma', 'tafsir', 'riwayat'];
  for (const t of tabs) b(`${PT}/04-norma`, 'halaman', `norma-${k}-${t}`, { url: `/hrd/psikotes/norma/${k}?tab=${t}` });
  if (k !== 'belbin') b(`${PT}/04-norma`, 'popup', `norma-${k}-unggah`, { pemicu: 'Unggah berkas (tanpa memilih berkas)', jangan: ['Simpan sebagai versi baru'] });
  b(`${PT}/04-norma`, 'halaman', `norma-${k}-tafsir-ubah`, { url: `/hrd/psikotes/norma/${k}?tab=tafsir`, pemicu: 'ubah satu kalimat (lokal) → panel Pemeriksaan', jangan: ['Simpan sebagai versi baru'] });
}
b(`${PT}/04-norma`, 'halaman', 'norma-disc-aturan-tanpa-aturan', { url: '/hrd/psikotes/norma/disc?tab=aturan&saring=tanpa-aturan#tanpa-aturan' });
b(`${PT}/04-norma`, 'halaman', 'norma-papi-sel-berubah', { pemicu: 'ubah satu sel (lokal) → amber "semula X"' });
b(`${PT}/04-norma`, 'popup', 'norma-bandingkan', { pemicu: 'ubah sel + rentang → Bandingkan dulu (baca saja)', jangan: ['Simpan sebagai versi baru'] });
b(`${PT}/04-norma`, 'halaman', 'norma-tandai-ditinjau', { pemicu: 'Riwayat → Tandai ditinjau', jangan: ['Simpan'] });
b(`${PT}/05-cfit`, 'halaman', 'cfit-bagian-1', { url: '/hrd/psikotes/cfit?bagian=1' });
for (const n of [2, 3, 4]) b(`${PT}/05-cfit`, 'halaman', `cfit-bagian-${n}`, { url: `/hrd/psikotes/cfit?bagian=${n}` });
b(`${PT}/05-cfit`, 'halaman', 'cfit-contoh', { url: '/hrd/psikotes/cfit?bank=contoh' });
b(`${PT}/05-cfit`, 'popup', 'cfit-perbesar', { pemicu: 'Perbesar' });
b(`${PT}/05-cfit`, 'popup', 'cfit-ganti-gambar', { pemicu: 'Ganti gambar', jangan: ['Ganti gambar'] });
b(`${PT}/05-cfit`, 'tooltip', 'cfit-versi-baru-mati', { pemicu: 'hover "+ Versi baru bank soal"' });
b(`${PT}/05-cfit`, 'halaman', 'cfit-kunci-tampil', { pemicu: 'saklar Tampilkan kunci', efek: 'MENULIS catatan audit KUNCI_CFIT_DIBUKA tanpa tegas', catatan: 'perlu persetujuan' });

// ── 08-pengguna, 09-akun-saya ──────────────────────────────────────────────
b('08-pengguna', 'halaman', 'pengguna', { url: '/hrd/pengguna' });
b('08-pengguna', 'popup', 'pengguna-tambah', { pemicu: 'Tambah pengguna', jangan: ['Buat akun'] });
b('08-pengguna', 'tegas', 'pengguna-atur-ulang-password', { jangan: ['Simpan'] });
b('08-pengguna', 'tegas', 'pengguna-nonaktifkan', { jangan: ['Ya, nonaktifkan'] });
b('08-pengguna', 'tooltip', 'pengguna-nonaktifkan-diri-mati', {});
b('09-akun-saya', 'halaman', 'akun', { url: '/hrd/akun' });
b('09-akun-saya', 'galat', 'akun-password-tidak-sama', { pemicu: 'isi dua sandi berbeda → Ganti password', catatan: 'galat sisi klien, tidak menulis' });

// ── 10-kandidat-tes (/t) ───────────────────────────────────────────────────
const T = '10-kandidat-tes';
const efT = 'membuka /t mencatat jam akses; sesi lewat batas diubah jadi EXPIRED';
for (const k of ['tidak-sah', 'tidak-ditemukan', 'kedaluwarsa', 'dibatalkan', 'selesai-semua'])
  b(T, 'galat', `t-${k}`, { url: '/t/{token}', keadaan: k, efek: efT });
for (const k of ['belum-isi-profil', 'siap', 'satu-berjalan', 'campuran']) b(T, 'halaman', `t-pembuka-${k}`, { url: '/t/{token}', keadaan: k, efek: efT });
b(T, 'halaman', 't-profil', { url: '/t/{token}/profile', jangan: ['Simpan & lanjut'] });
b(T, 'halaman', 't-profil-posisi-belum-dicatat', { keadaan: 'sesi tanpa lowongan' });
b(T, 'galat', 't-profil-validasi', { pemicu: 'Pendidikan Lainnya tanpa keterangan → Simpan', catatan: 'ditolak di klien, tidak menulis' });
for (const t of ['papi', 'disc', 'belbin', 'kraepelin', 'cfit']) b(T, 'halaman', `t-petunjuk-${t}`, { url: '/t/{token}/test/{attemptId}', keadaan: 'NOT_STARTED', jangan: ['Mulai test sekarang'] });
const sim = 'sesi SIMULASI (Psikotes → Simulasi); "Mulai" ditekan di simulasi';
for (const t of ['papi', 'disc', 'belbin']) {
  b(T, 'halaman', `t-soal-${t}`, { keadaan: sim, jangan: ['pilihan jawaban (menulis)', 'Selesai & kirim'] });
  b(T, 'halaman', `t-soal-${t}-lengkap`, { keadaan: `${sim}; semua terjawab`, jangan: ['Selesai & kirim'] });
}
b(T, 'halaman', 't-soal-kraepelin', { keadaan: sim, catatan: 'tombol angka/papan ketik menulis jawaban' });
b(T, 'halaman', 't-soal-kraepelin-rekam-video', { keadaan: 'simulasi rekam video (LATIHAN, Selesai latihan)' });
b(T, 'halaman', 't-kraepelin-aktifkan-suara', { keadaan: 'peramban memblokir suara', catatan: 'headless biasanya memblokir → muncul' });
b(T, 'halaman', 't-kraepelin-semua-dikerjakan', { keadaan: '130 soal terjawab', jangan: ['Kirim jawaban'], catatan: 'butuh 130 jawaban di simulasi sama persis' });
b(T, 'halaman', 't-cfit-layar-bagian-1', { keadaan: sim, jangan: ['Mulai bagian 1'] });
b(T, 'halaman', 't-cfit-soal-bagian-1', { keadaan: sim });
b(T, 'halaman', 't-cfit-soal-bagian-2-dua-huruf', { keadaan: sim });
b(T, 'popup', 't-cfit-perbesar', {});
b(T, 'tegas', 't-cfit-tegas-lanjut', { pemicu: 'soal terakhir bagian → Lanjut ke bagian 2', jangan: ['Ya, lanjut ke bagian 2'] });
b(T, 'tegas', 't-cfit-tegas-kirim', { keadaan: 'bagian terakhir', jangan: ['Ya, kirim jawaban'] });
b(T, 'halaman', 't-cfit-layar-bagian-2', { keadaan: 'bagian 1 ditutup (simulasi)' });
b(T, 'halaman', 't-cfit-rekam-video', { keadaan: 'simulasi rekam video' });
b(T, 'halaman', 't-selesai-terkirim', { url: '/t/{token}/done' });
b(T, 'halaman', 't-selesai-waktu-habis', { url: '/t/{token}/done?reason=timeup' });
b(T, 'halaman', 't-koneksi-terganggu', { pemicu: 'peramban offline di runner', catatan: 'context.setOffline' });

// ── 11-kandidat-screening (/s) ────────────────────────────────────────────
const SS = '11-kandidat-screening';
const efS = 'membuka /s mencatat jam akses (catatAkses)';
for (const k of ['tidak-sah', 'tidak-ditemukan', 'kedaluwarsa', 'sudah-setuju', 'sudah-tidak-bersedia']) b(SS, 'galat', `s-${k}`, { url: '/s/{token}', keadaan: k, efek: efS });
b(SS, 'halaman', 's-prescreening', { efek: efS, jangan: ['Kirim jawaban / labelSetuju', 'Ya, saya tidak bersedia'] });
b(SS, 'halaman', 's-prescreening-sow', { keadaan: 'tautan ber-SoW' });
b(SS, 'galat', 's-prescreening-galat', { pemicu: 'Kirim tanpa isi (ditolak di klien, tidak menulis)' });
b(SS, 'tegas', 's-tidak-bersedia', { pemicu: 'tautan "tidak bersedia"', jangan: ['Ya, saya tidak bersedia'] });
b(SS, 'halaman', 's-ujian', { keadaan: 'tautan UJIAN' });
b(SS, 'halaman', 's-data-diri-langkah-1', { keadaan: 'tautan FORM' });
b(SS, 'galat', 's-data-diri-galat-langkah', { pemicu: 'Lanjut tanpa isi (tidak menulis)' });
b(SS, 'halaman', 's-data-diri-langkah-2', { catatan: 'Lanjut MENYIMPAN sementara — hanya di tautan "Contoh SS"', efek: 'SIMPAN_SEMENTARA' });
b(SS, 'halaman', 's-data-diri-kelompok-berulang', { pemicu: '+ Tambah baris (lokal)' });
b(SS, 'halaman', 's-terkirim', { catatan: 'butuh kiriman — hanya di tautan "Contoh SS"', efek: 'menulis jawaban' });

// ── 12-user-hasil (/u) ────────────────────────────────────────────────────
const UU = '12-user-hasil';
const efU = 'membuka /u mencatat firstAccessAt/lastAccessAt';
for (const k of ['tidak-dikenali', 'tidak-ada', 'tidak-berlaku']) b(UU, 'galat', `u-${k}`, { url: '/u/{token}', keadaan: k, efek: efU });
b(UU, 'halaman', 'u-hasil', { url: '/u/{token}', efek: efU });
for (const t of ['prescreening', 'papi', 'disc', 'belbin', 'kraepelin', 'cfit', 'ujian']) b(UU, 'halaman', `u-tab-${t}`, { pemicu: `tab ${t}` });
b(UU, 'kosong', 'u-kosong', { keadaan: 'tautan tanpa bagian yang ada' });
b(UU, 'halaman', 'u-penilaian-form', { keadaan: 'tautan penilai, interview terjadwal', jangan: ['Kirim penilaian'] });
b(UU, 'tooltip', 'u-penilaian-tombol-mati', { pemicu: 'hover Kirim penilaian yang mati' });
b(UU, 'halaman', 'u-penilaian-terkirim', { keadaan: 'penilaian sudah ada' });
b(UU, 'halaman', 'u-penilaian-terkunci', { keadaan: 'hasil akhir HRD dicatat' });

// ── _peran-hrd ────────────────────────────────────────────────────────────
for (const [id, url] of [
  ['hrd-menu-pengguna', '/hrd'], ['hrd-pengguna-dialihkan', '/hrd/pengguna'], ['hrd-psikotes-tes', '/hrd/psikotes?tab=tes'],
  ['hrd-psikotes-video', '/hrd/psikotes?tab=video'], ['hrd-norma-papi', '/hrd/psikotes/norma/papi?tab=norma'],
  ['hrd-norma-disc-riwayat', '/hrd/psikotes/norma/disc?tab=riwayat'], ['hrd-cfit', '/hrd/psikotes/cfit'],
  ['hrd-hasil', '/hrd/results/{id}'], ['hrd-rincian-lowongan', '/hrd/pengaturan-lowongan/{id}'],
  ['hrd-lowongan-cara-kerja', '/hrd/pengaturan-lowongan?tab=lowongan'],
]) b('_peran-hrd', 'halaman', id, { url, peran: 'hrd' });
b('_peran-hrd', 'tooltip', 'hrd-cfit-kunci-mati', { peran: 'hrd' });

// ── _ponsel (390×844) ─────────────────────────────────────────────────────
for (const [id, url] of [
  ['ponsel-kandidat', '/hrd'], ['ponsel-progress', '/hrd/lamaran'], ['ponsel-surat', '/hrd/surat'],
  ['ponsel-pengaturan-lowongan', '/hrd/pengaturan-lowongan'], ['ponsel-template-pesan', '/hrd/template-pesan'],
  ['ponsel-psikotes', '/hrd/psikotes'], ['ponsel-login', '/hrd/login'], ['ponsel-menu-pengguna', '/hrd'],
]) b('_ponsel', 'halaman', id, { url, catatan: '390×844' });

// nomor urut per folder → nama berkas
const nomor = {};
for (const it of M) {
  nomor[it.folder] = (nomor[it.folder] ?? 0) + 1;
  it.berkas = `${String(nomor[it.folder]).padStart(2, '0')}-${it.jenis}-${it.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
}
const ids = new Set();
for (const it of M) { if (ids.has(it.id)) throw new Error(`id kembar ${it.id}`); ids.add(it.id); }

const ringkas = {};
for (const it of M) {
  const akar = it.folder.split('/')[0];
  ringkas[akar] ??= {};
  ringkas[akar][it.jenis] = (ringkas[akar][it.jenis] ?? 0) + 1;
}
mkdirSync('uji/hasil/screenshot', { recursive: true });
writeFileSync('uji/hasil/screenshot/manifest.json', JSON.stringify({ disusun: '2026-10-30', sumber: 'kode (lihat bidang sumber)', jumlah: M.length, ringkas, butir: M }, null, 2));
console.log(`manifest: ${M.length} butir`);
const total = {};
for (const it of M) total[it.jenis] = (total[it.jenis] ?? 0) + 1;
console.log('per jenis:', total);
for (const [k, v] of Object.entries(ringkas)) console.log(k.padEnd(28), Object.values(v).reduce((a, x) => a + x, 0), JSON.stringify(v));
