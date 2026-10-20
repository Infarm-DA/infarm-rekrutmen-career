# CHANGELOG

Fitur dan keputusan yang sudah masuk, terbaru di atas. **Ringkas** — rincian
per baris kode ada di git; yang dicatat di sini adalah apa yang berubah bagi
pemakainya, dan aturan yang wajib dijaga sesudahnya.

---

## 20 Oktober 2026

### UI mengikuti mockup Oktober 2026 — Tahap 1, tampilan saja

Acuan: `docs/keputusan-alur-ui-2026-10.md` bagian 8 dan `docs/mockup/progress-rekrutmen/`.
**Tidak ada perilaku, alur, kueri, atau route yang berubah**; perubahan alur menyusul di Tahap 2.

- **Token**: seluruh hex di `src/lib/warna.ts`; `brand-*` dilengkapi skala mockup, tambah
  `soil` (cokelat tanah) dan `tinta`. Netral `slate` → `zinc`, merah `red` → `rose` di seluruh
  aplikasi (layar kandidat: warna saja). Grafik hasil tes dan HTML surat ikut mengambil dari
  token; abu grafik jadi zinc.
- **Tanpa biru**: Cadangan jadi cokelat (lencana & tombol); lencana sumber lamaran netral; kotak
  info biru di Dokumen & Form jadi netral.
- **Huruf**: Geist (paket `geist@1.7.2`, self-hosted) untuk teks dasar, Montserrat untuk judul;
  skala `text-label/meta/isi/dasar/judul-modal/judul`.
- **Komponen bersama baru**: Tombol, Lencana, ChipSaring, Kartu, Tabel, BilahTindakanMassal,
  MenuBaris, SaklarSegmen, KotakPeringatan, KELAS_ISIAN. Modal kini punya kepala (✕) dan kaki
  sendiri; BilahTab, Rincian, PageHeader, KonfirmasiKirim disesuaikan.
- **Bilah atas HRD** menggantikan sidebar (wordmark, menu pil, jam WIB, nama).
- **Progress rekrutmen**: saringan Posisi pindah ke baris di atas tabel, urutan kotak masuk jadi
  dua chip, centang semua di kepala kolom, tabel & kaki kartu baru, kolom Tindakan = satu tombol
  utama + menu ⋯, seluruh pop-up memakai kepala/kaki baku.
- `cek:surat` membaca warna kaki surat dari token, bukan hex. Semua `cek:*`, `verify:*`,
  `typecheck`, dan `build` lolos.

### Norma PAPI diganti lembar tafsir baru dari HRD (`0c32296`)

- `prisma/data/papi-norms.csv` diganti seluruhnya: **81 rentang** untuk 20
  faktor — tiga (A, T, V, S, B, O) sampai enam (L, P) per faktor — semuanya
  berkalimat, disalin apa adanya dari lembar HRD. Beberapa rentang satu angka
  saja (F=7, L=4, L=5, P=4, P=5).
- **Sudah diimpor** sebagai `PAPI_KATEGORI` v3; versi lama dinonaktifkan, tidak
  dihapus. Hasil yang dihitung sebelumnya tetap memakai kalimat lama sampai
  ditekan **"Hitung ulang"**.
- Ikut dirapikan teks yang masih menggambarkan aturan sebelum 11 Agustus
  (kategori Rendah/Sedang/Tinggi, teks pengganti "arti skor") di komentar
  norma, dua pesan peringatan engine, dan kepala `PapiProfile`. Rumus tidak
  berubah. `verify:papi`, `cek:papi-norms`, `typecheck` lolos.

---

## 15 Oktober 2026

### Dokumentasi diselaraskan dengan keadaan aplikasi — tanpa perubahan kode

Tidak ada commit kode sejak 25 September (`d285680`). Yang diperbarui:
`STATUS.md`, `TODO.md`, `cara-penggunaan.md`, `uji-manual.md` (bagian baru
**IL**), `rencana-pengembangan.md`, `docs/README.md`, `rencana-tampilan.md`,
`README.md`, `CLAUDE.md`, dan halaman Notion "Rekrutmen Infarm — Docs".

- **Sebelas tab, bukan lima belas.** Sejak 29 Agustus tab Progress rekrutmen
  tinggal sebelas, tapi beberapa dokumen masih menyebut lima belas — dibetulkan,
  dan entri 29 Agustus yang hilang dari berkas ini ditambahkan.
- Seluruh `verify:*` & `cek:*` dijalankan ulang: semuanya lolos, 997
  pemeriksaan bernomor di 17 skrip `cek:*`.
- Keadaan database dibaca (hitungan saja): 1.938 lamaran, 2 sesi kandidat
  sungguhan, 38 sesi simulasi, 2 template WA, 22 MB, 32 migrasi terpasang.
- **Video pembuka CFIT kembali ke Supabase** (satu-satunya perubahan berkas
  data hari ini, atas permintaan HRD). Tautan `cfit-pembuka` di
  `prisma/data/video-youtube.json` berisi video uji coba sejak 22 September;
  sekarang dikosongkan, jadi layar petunjuk CFIT kembali memutar
  `cfit/pembuka.mp4` dari Supabase Storage. Berlaku setelah deploy.
  `cek:video` 52 lolos.

---

## 22 September 2026

### Tolak massal lebih cepat, dan tidak terputus diam-diam

- Diproses **tiga sekaligus**, bukan satu per satu — tetap satu permintaan per
  lamaran, dan yang gagal tetap disebut namanya.
- Selama berjalan, berpindah tab/halaman, memuat ulang, atau menutup halaman
  **ditanyakan dulu**: pengulangannya hidup di halaman itu, dan yang ditinggal
  di tengah menyisakan kandidat yang tidak ikut diproses tanpa kabar apa pun.
  Membuka CV (tab baru) tetap bebas, dan layar mengatakannya.

### "Tidak lolos" di tab Lolos CV dan tab Psikotes

- **Lolos CV**: tombol "Tidak lolos" per baris sekarang muncul (tolak massalnya
  sudah bisa sejak dulu). Suratnya sama dengan tab Belum screening.
- **Psikotes**: "Tidak lolos" **hanya** untuk kandidat yang belum mengisi
  formulir data diri DAN belum memulai tes (`belumMenyentuhLinkTes()` di
  `attempt-status.ts`, dipakai layar dan server). Yang sudah mengisi formulir
  ditunggu sampai tesnya selesai, lalu diputuskan lewat "Tinjau hasil" —
  keputusan HRD. Aksi `TOLAK_SEBELUM_TES` pada route lamaran: keputusan
  REJECTED + **sesinya dibatalkan** (link mati), alasan wajib, tercatat di
  `review_logs`.
- Suratnya **surat penolakan tahap berkas**, bukan tahap tes — tidak ada tes
  yang ditelaah. Dicatat sebagai `PENOLAKAN_SCREENING` pada lamarannya, supaya
  "Kirim ulang" di Surat belum terkirim tidak menyusunnya ulang dengan kalimat
  "setelah menelaah hasil tes".

---

## 22–25 September 2026

Masuk repo dalam dua commit: `85c0ce0` (23 September) dan `d285680`
(25 September, butir "23 September" di bawah).

### Lolos CV langsung ke interview + template WhatsApp

Keputusan HRD: aplikasi dipakai untuk pencatatan dulu (menghindari akun Vercel
gratis ditangguhkan), jadi kandidat Lolos CV bisa dijadwalkan interview tanpa
psikotes.

- Tab **Lolos CV**: tombol utama **"Jadwalkan interview"** — tanggal, jam, lama,
  tempat/tautan, pewawancara. Kandidat pindah ke tab Interview; hasil
  interview, penawaran, dan masuk kerja dicatat seperti biasa.
- **Email ke user lowongan** dipilih dari daftar (semua tercentang), dengan
  undangan kalender. **Email ke kandidat hanya kalau dicentang.**
- **Kandidat lewat WhatsApp**: pilih template, lihat pratinjau yang sudah terisi
  nama/posisi/tanggal/jam/lokasi, lalu "Buka WhatsApp". Tombol **"Kirim WA
  undangan"** juga ada di tab Interview untuk kirim ulang.
- Tab Lolos CV juga punya tindakan **massal "Pindahkan ke Interview…"**:
  memindahkan beberapa kandidat sekaligus tanpa tanggal dan tanpa surat apa
  pun; jadwalnya diisi satu per satu sesudahnya.
- **Dokumen & Form → Template WhatsApp**: HRD menyusun template sendiri
  (penanda `{{nama}}`, `{{tanggal}}`, …). Tidak ada pergiliran otomatis.
- **23 September:** jam dipilih dalam 24 jam (bukan AM/PM); kandidat menerima
  "08.00 - Selesai" tanpa nama pewawancara dan tanpa perkiraan lama; pratinjau
  pesan WA tidak bisa disunting per pengiriman — yang diubah templatenya.
  Lampiran kalender hanya dikirim ke user, tidak lagi ke kandidat.
- Butuh migrasi `20260922120000_template_wa` (satu tabel baru).
- `cek:tahap` 147 · `cek:whatsapp` 71.

## 21 September 2026

### Video instruksi bisa diputar dari YouTube

Dihitung untuk 500 kandidat sebulan: video di Supabase menghabiskan kuota
gratis sebelum kandidat ke-60, dan proyek yang dibatasi ikut menghentikan
database. Keputusan HRD: video pindah ke YouTube ("Tidak publik").

- Tautannya ditempel di `prisma/data/video-youtube.json`. Kosong = tetap
  memakai berkas Supabase seperti sebelumnya, jadi terbit sekarang pun tidak
  mengubah apa-apa sampai tautannya diisi.
- Diputar lewat `youtube-nocookie.com`; alamat halaman kandidat tidak ikut
  terkirim (hanya nama domain — tanpa itu YouTube menolak memutar, "Error 153",
  sudah diuji).
- `cek:video` 52 pemeriksaan, termasuk menolak tautan Drive/rusak di berkasnya.

### Tindak lanjut masukan uji coba psikotes (15 September)

Dari tujuh penguji, dikerjakan butir yang disetujui HRD di halaman Notion
"Masukan Uji Coba Psikotes". Tidak ada yang mengubah penilaian.

- **CFIT: tombol "🔍 Perbesar gambar"** (juga dengan mengetuk gambarnya). Gambar
  dibuka memenuhi layar dengan pilihan 100–300%; di ponsel bawaannya 200%.
  Waktu bagian tetap berjalan. Gambarnya sama — untuk yang benar-benar jernih
  tetap perlu pindaian ulang dari HRD (sekarang hanya 740 piksel lebarnya).
- **CFIT: penegasan "Lanjut"/"Kirim jawaban" menyebut NOMOR soal yang belum
  lengkap**, dipisah "baru terisi 1 dari 2 huruf" dan "belum dijawab"; tiap
  nomor bisa ditekan untuk membuka soalnya. Menjawab laporan "bagian 2 macet" —
  penguji hampir pasti memilih satu huruf per soal. Hanya di penegasan, bukan di
  layar soal: HRD menetapkan tidak ada instruksi di atas soal.
- **Mode gelap paksa ditolak**: `color-scheme: only light` + meta
  `color-scheme`. Samsung Internet masih bisa memaksa gelap lewat pengaturan
  ponselnya — perlu dicek di HP penguji.
- **Halaman awal kandidat**: panel "Informasi Penting" pindah ke ATAS daftar tes
  di ponsel; kalimat "boleh dalam urutan mana pun" diganti "kerjakan secara
  berurutan"; ditambah permintaan tidak keluar-masuk aplikasi lain. Urutan
  tetap tidak dikunci aplikasi.
- **Halaman selesai**: "jawaban Anda sudah tersimpan" + tombol "Kembali ke
  halaman utama". Halaman utama sesi yang sudah selesai sekarang berjudul
  "Seluruh test sudah selesai", bukan "Tidak dapat melanjutkan".

- **Logo "infarm.id Career"** di halaman kandidat: halaman awal, formulir data
  diri, halaman selesai, dan layar "sudah selesai"/"tidak dapat melanjutkan".
  Berkas kiriman HRD (`public/logo-baru.jpg`, latar abu-abu) diubah jadi
  `public/logo-karier.png` berlatar transparan. Layar HRD tetap memakai
  `logo.png`.

Menunggu: tombol PINDAH & contoh bergambar Kraepelin (menunggu mbak Ulfa),
pindaian gambar CFIT.

## 17 September 2026

### Hasil Kraepelin: naskah interpretasi diganti versi HRD terbaru

Dokumen HRD "Panduan Interpretasi Hasil Tes Kraepelin Modifikasi" versi baru
menggantikan versi 15 September seluruhnya.

- **Seluruh 49 kombinasi berubah teksnya**, termasuk judulnya — misalnya
  "Cepat & Akurat — Profil Unggul" jadi "Sangat Cepat, Sangat Teliti — Profil
  Unggul". Berlaku juga untuk hasil lama, tanpa hitung ulang.
- **Dua kejanggalan versi lama beres:**
  - rekomendasi "performa lemah pada kedua aspek" dulu muncul di 11 kombinasi,
    termasuk yang berjudul "Profil Unggul" — sekarang hanya di kelompok yang
    memang lemah di keduanya (Ketelitian 1–3 × Kecepatan 1–3);
  - rentang di Profil umum sekarang ≥ 98, ≤ 59, ≥ 11 — **sama dengan norma yang
    dipakai aplikasi**.
- Catatan penting di bawah kartu hasil ikut berganti bunyi.
- Disalin lewat program dari `.docx`-nya, lalu dicocokkan balik ke PDF: 285 dari
  285 potongan teks cocok.
- Naskah baru juga memuat **ringkasan sembilan pola** dan **empat hal yang perlu
  dihindari saat membaca hasil**. Keduanya sudah tersimpan, tapi **belum
  ditampilkan** di layar.
- `cek:hasil` 59 → 65 pemeriksaan, termasuk pengunci kedua kejanggalan lama dan
  pemeriksaan bahwa judul tiap kombinasi sesuai dengan tabel ringkasannya.

## 16 September 2026

### Kirim hasil psikotes untuk beberapa kandidat sekaligus

Permintaan HRD, beserta ketiga batasnya.

- Tab **Psikotes** punya tindakan massal **"Kirim hasil ke user…"**. Saring
  kolom Posisi ke satu lowongan, centang kandidatnya, kirim.
- **Satu surat per kandidat**, seperti pengiriman satuan — bukan satu surat
  berisi daftar beberapa kandidat.
- **Dikunci satu lowongan.** Mencentang orang dari lowongan berbeda memunculkan
  pesan yang menyebut berapa lowongan tercampur; yang belum dipetakan disebut
  **namanya**.
- **Yang sudah pernah dikirimi dilewati** — tapi dasarnya **ada-tidaknya hasil
  baru**, bukan pernah-tidaknya dikirim. Kandidat yang dulu dikirimi hasil
  psikotesnya lalu ujian tulisnya baru masuk **tetap ikut terkirim**.
- Kandidat yang psikotesnya belum selesai dihitung juga dilewati, beserta
  alasannya. Keduanya disebut namanya sebelum tombolnya ditekan.
- Penegasan sebelum kirim menyebut surat apa, nama **dan alamat** penerimanya,
  jumlah suratnya, serta nama kandidatnya.
- Pengiriman berurutan dengan kemajuan `1/n`; hasilnya dilaporkan per pasangan
  kandidat → user, yang gagal disebut namanya.
- **Tautannya tetap satu per kandidat per orang dan tidak berganti.** Halaman
  `/u/…` tidak berubah, dan aturan "kiriman berikutnya ikut memuat yang
  sebelumnya" tetap berlaku.
- Panel kirim satuan di dalam jendela **"Tinjau hasil" tetap ada** dan tidak
  berubah.

Tanpa migrasi. Satu route baru yang **hanya membaca**
(`POST /api/hrd/hasil-massal`, menyusun ringkasannya); yang mengirim tetap
route per-sesi yang sudah ada. `cek:hasil-user` naik **41 → 73 pemeriksaan**;
butir ujinya bagian **LH** di `uji-manual.md`.

**Dua catatan lama sengaja dilewati**, dan keduanya ditulis di kode: tab
Psikotes tidak punya tindakan massal karena "meninjau borongan bukan meninjau"
(itu soal *memutuskan nasib orang*, bukan mengirim bacaan), dan panel kirim
diletakkan di dalam jendela tinjauan karena mengirim diputuskan sesudah membaca.
Keputusan lolos/tidak lolos **tetap** tidak punya tombol massal.

### Pengiriman email: DMARC PASS, dan batas kirim hosting diketahui

Bukan perubahan kode — dua fakta yang sejak 12 Agustus tercatat "belum
terjawab".

- **DMARC sudah dipasang dan diuji PASS.** SPF, DKIM, dan DMARC sekarang lulus
  ketiganya.
- **Batas kirim cPanel Cloud Standard: 2.400/hari, 200/jam, maksimal 20
  penerima per pesan**, gabungan SMTP + PHP dan bukan per mailbox. Dugaan
  terburuk ("sebagian hosting hanya 200/hari") tidak berlaku.
- Batas **20 penerima per pesan** dicatat sebagai pantangan di `CLAUDE.md`: ia
  tidak pernah tersentuh sekarang karena tiap surat dikirim ke satu penerima,
  jadi mudah dikira tidak ada.

### Dokumentasi disegarkan, dan 12 berkas duplikat di `src/` dibuang

- `STATUS.md` ditulis ulang (sebelumnya berhenti di 26 Agustus), `TODO.md` dan
  `README.md` dibetulkan — README masih menyebut tiga modul tes aktif padahal
  sudah lima, dan belum punya bagian alur perhitungan Kraepelin sama sekali.
- Folder `src/` memuat salinan `package.json`, `next.config.mjs`, dan sepuluh
  berkas lain yang **membeku sekitar 21 Agustus**. `src/next.config.mjs`
  kehilangan baris yang membuat gambar soal CFIT ikut terbit. Kedua belasnya
  dibuang; yang tinggal cuma kode aplikasinya.
- Tidak menyentuh database: menghapus berkas di repo tidak menjalankan migrasi.
  Dibuktikan dengan build penuh sebelum dibuang.

## 15 September 2026

### Progress rekrutmen: urutkan tab Lolos CV menurut CV terakhir dibuka

Permintaan HRD.

- Tab **Lolos CV** punya pilihan **Urutkan: Bawaan / Terakhir dibuka dulu /
  Paling lama dibuka dulu**, berlaku untuk seluruh isi tab (bukan hanya halaman
  yang tampil).
- Yang dihitung "dibuka" hanya **klik CV**, oleh **akun yang sedang masuk**.
- Kandidat yang belum pernah dibuka selalu di **paling bawah**, bertuliskan
  "belum dibuka".
- Penanda di kolom CV sekarang menulis tanggal kalau bukan hari ini:
  "✓ dibuka 14 Sep 10.32". Berlaku di semua tab.
- Riwayat baru tercatat sejak 15 September 2026.

### Hasil Kraepelin: interpretasi 49 kombinasi skor

Dari dokumen HRD "Panduan Interpretasi Hasil Tes Kraepelin Modifikasi".

- Kartu hasil Kraepelin sekarang menampilkan **judul, profil umum, pola kerja,
  implikasi, dan rekomendasi** sesuai pasangan skor Ketelitian × Kecepatan,
  beserta catatan penting dokumen itu.
- Tampil di halaman hasil, jendela Tinjau hasil, dan halaman hasil untuk user.
  Berlaku juga untuk hasil lama — tidak perlu hitung ulang.
- Teksnya disalin apa adanya dari PDF ke `prisma/data/kraepelin-interpretasi.json`.
- **Belum diputuskan HRD:** rekomendasi Ketelitian 5 (semua kecepatan) dan
  Kecepatan 5 (Ketelitian 1–4) berbunyi "performa lemah pada kedua aspek",
  termasuk kombinasi berjudul "Profil Unggul".

### Progress rekrutmen: penanda CV yang sudah dibuka

Permintaan HRD, untuk menjawab "tadi saya buka CV siapa".

- **Penanda "✓ dibuka 10.32"** di kolom CV untuk kandidat yang CV-nya sudah
  dibuka akun ini hari ini (WIB).
- Kotak "Baru saja Anda buka" di atas tabel sempat dipasang, lalu **dibuang di
  hari yang sama** atas permintaan HRD — penandanya sudah cukup.
- **Urutan tabel tidak berubah** — sengaja bukan urutan "terakhir dibuka".
- Dicatat **per akun HRD**, saat CV dibuka lewat aplikasi. Riwayat sebelum fitur
  ini ada tidak tersedia.
- **Butuh migrasi** `20260915120000_lamaran_dibuka` (satu tabel baru). Sebelum
  migrasi jalan, halaman tetap tampil — hanya tanpa kotak dan penanda.

### Kraepelin: aba-aba "pindah" tidak terpotong lagi saat kandidat menjawab

Kata "pindah" terputus di tengah kalau kandidat menekan jawaban selagi suaranya
berbunyi. Sebabnya: tiap penekanan menjalankan pembuka izin suara peramban, yang
membisukan lalu menghentikan pemutar — pemutar yang sama dengan aba-aba.
Sekarang pembuka izin hanya dijalankan sekali dan tidak pernah menyentuh suara
yang sedang berbunyi. Aba-aba tetap terdengar utuh walau kandidat terus menjawab.

### Halaman pembuka kandidat: panel "Informasi Penting Pelaksanaan Psikotest"

Naskah HRD dipasang apa adanya di sebelah kanan daftar tes (dua kolom di layar
lebar, bertumpuk di ponsel — panelnya di bawah daftar). Isinya enam poin soal
batas waktu yang tidak ditampilkan, waktu yang langsung berjalan setelah mulai,
dan tes yang tidak dapat diulang.

Sebutan tombol "Mulai Sekarang" di naskah diganti **"Mulai test sekarang" /
"Mulai bagian 1"** (permintaan HRD) — persis tulisan tombol yang menjalankan
waktu, supaya kandidat tidak mencari tombol yang tidak ada.

### Kirim link tes lewat WhatsApp: tombol "Buka WhatsApp" hilang — dibetulkan

Setelah link tes dibuat lewat WhatsApp, jendelanya menampilkan nama **"—"** dan
kabar **"Nomor WhatsApp tidak tercatat"** tanpa tombol "Buka WhatsApp", padahal
nomornya sudah diisi dan tersimpan.

- **Sebabnya:** sejak baris diambil per tab (11 September), membuat link
  memindahkan kandidat ke tab Psikotes, dan jendela itu mencari nama & nomornya
  dari baris tab yang sedang dimuat — yang sudah tidak memuat orangnya.
- **Perbaikannya:** nama & nomor disalin saat link dibuat, jadi jendelanya tidak
  bergantung pada tab mana yang sedang terbuka.
- Kalimat usang "link ini tidak bisa ditampilkan lagi" diganti petunjuk bahwa
  link masih bisa dilihat lewat **Lihat link tes** di tab Psikotes.

### Pemetaan lowongan: CFIT contoh disembunyikan, menit tes = lama pengerjaan

- Kartu **"Tes CFIT · 45 menit · sedang dimatikan"** hilang dari pilihan paket
  tes. Itu bank soal **contoh** khusus halaman Simulasi, bukan CFIT yang dipakai
  kandidat. Server ikut menolaknya masuk paket lowongan. Datanya tidak dihapus.
- Angka menit tiap tes kini **lama pengerjaan sebenarnya**, bukan batas luar
  server: **Kraepelin 8 menit** (dulu 11), **CFIT 12,5 menit** (dulu 45). Berlaku
  di Pemetaan lowongan dan halaman Test & norma (yang juga menyebut batas
  servernya).

## 14 September 2026

### Video instruksi dari Supabase Storage

- Enam video: **pembuka CFIT**, **bagian 1–4 CFIT**, dan **petunjuk Kraepelin**.
  Diunggah HRD lewat dashboard Supabase ke bucket privat `video-instruksi`
  dengan nama tetap (`cfit/pembuka.mp4`, `cfit/bagian-1.mp4` … `bagian-4.mp4`,
  `kraepelin/petunjuk.mp4`).
- Pembuka CFIT & Kraepelin tampil di halaman petunjuk sebelum "Mulai"; video
  bagian di layar instruksi tiap bagian. Menontonnya tidak memakan waktu tes.
- Video yang belum diunggah = layar tanpa video, seperti sebelumnya.
- Butuh env `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` di Vercel.
- Cara lama (berkas di repo, dikirim lewat server) ditinggalkan: tidak sanggup
  memikul video ±60 MB.

### Progress rekrutmen: saringan posisi di kolom Posisi

- Kepala kolom **Posisi** di setiap tab kini berupa pemilih: semua posisi, satu
  lowongan, atau **Belum dipetakan**.
- **Angka tiap tab dan jumlah halaman ikut tersaring**, karena saringannya
  dikerjakan server — bukan cuma baris yang terlihat.
- Saringan tetap berlaku saat berpindah tab, tersimpan di alamat (bisa disalin
  / di-bookmark). Mengganti saringan kembali ke halaman satu dan mengosongkan
  centangan tindakan massal.

### CFIT: ambang 90, kategori, dan interpretasi HRD

- IQ ditulis bersama ambangnya: **80/90**, disertai kategori (mis. *Low Average
  / Di bawah Rata-Rata*) dan kalimat interpretasinya.
- Empat **Catatan Penting untuk Pembaca Hasil (HRD & Leader)** tampil di kartu
  hasil — termasuk di halaman hasil yang dikirim ke user.
- IQ 170 masuk **Genius** (dikonfirmasi). Hasil "di bawah IQ 55" masuk kategori
  terbawah, "di atas IQ 183" masuk Genius.
- Isinya berkas data `prisma/data/cfit-kategori.json`; berlaku juga untuk
  hasil lama tanpa hitung ulang.

### Kraepelin: kotak soal mengikuti aturan lembar HRD (v2)

- **Angka 0 boleh muncul** di kotak.
- **Dua angka bergaris bawah tidak pernah bersebelahan** atas-bawah atau
  kiri-kanan (serong tetap boleh).
- Soal tetap diacak per kandidat; kunci tetap angka satuan dari jumlahnya.
- **Hanya untuk tes yang dimulai sesudah terbit.** Kandidat yang sudah memulai
  atau selesai tetap dinilai dari kotak lama yang mereka lihat — versinya
  ditandai tanda benih (negatif = v2), tanpa migrasi database.
- Belum dicocokkan: apakah tabel norma Kecepatan & Ketelitian masih sesuai
  dengan aturan baru.

### Layar tes kandidat: tanpa angka waktu, tanpa petunjuk ganda

Permintaan HRD.

- **Jam hitungan mundur dibuang** dari seluruh halaman pengerjaan (DISC, PAPI,
  Belbin, Kraepelin), begitu pula sisa waktu dan bilah kemajuan tiap bagian
  CFIT. **Waktunya tetap berjalan dan dijaga server**; tes tetap menutup sendiri
  saat habis.
- **"Baca ulang petunjuk"** di kaki Kraepelin dibuang.
- **CFIT**: butir catatan di bawah naskah petunjuk dibuang (naskahnya sudah
  memuat Ringkasan yang sama). Petunjuk umum tertulis di layar sebelum bagian 1
  **dibuang** — sempat dikembalikan, lalu dibuang lagi setelah videonya
  terpasang (keputusan akhir HRD).
- **CFIT: "Lanjut ke bagian N" berhenti di layar video bagian itu**, bukan
  langsung ke soalnya. Waktu bagian berikutnya baru berjalan saat kandidat
  menekan "Mulai bagian N" — sama dengan saat waktu bagiannya habis.
- **CFIT, layar soal**: keterangan di bawah gambar ("Angka 1 pada gambar…"),
  baris "Urutan bagian…", dan keterangan "Tekan pilihan yang sama… tetap
  dijawab" dibuang. Bagian satu jawaban kini berbunyi *"Pilih satu jawaban
  sesuai huruf yang tergambar. Tekan pilihan yang sama untuk membatalkan jawaban
  atau pilih jawaban lain untuk menghapusnya"* (naskah HRD); bagian dua huruf
  tidak lagi punya kalimat petunjuk di layar, dan peringatan "baru terisi 1 dari
  2 huruf" ikut dibuang. Soal yang terisi separuh tetap dihitung salah.
- **CFIT: tombol "Kirim jawaban" di bagian terakhir**, dengan penegasan dua
  langkah. Kandidat boleh mengakhiri tes lebih awal; bagian 1–3 tetap "Lanjut".
  Membatalkan catatan 11 September ("CFIT tidak punya tombol kirim").

### Simulasi psikotes: dua mode, bawaannya "sama persis dengan kandidat"

Diminta HRD supaya halaman simulasi bisa dipakai **meninjau apa yang
benar-benar dilihat kandidat**, tanpa ada yang terlewat.

| | Sama persis (bawaan) | Rekam video |
|---|---|---|
| Soal | seluruhnya, CFIT asli | dipotong, CFIT contoh |
| Waktu & aba-aba Kraepelin | berjalan, menyala | mati |
| Tombol tambahan | tidak ada | "Selesai latihan", "Lanjut ke bagian" |

Ditambah pilihan **isi formulir data diri** atau **langsung ke daftar tes**.
Kedua mode tetap tidak dihitung hasilnya dan tidak tercatat sebagai pelamar.

- **Tanpa migrasi database** — mode dibaca dari batas waktu tiap tes
  (`simulasiRekamVideo()`), jadi tidak ada urutan terbit yang bisa merusak
  halaman kandidat.
- Pilihan tes dijaga layar dan server (`periksaKodeSimulasi()`): mode sama
  persis menolak soal contoh, mode rekam video menolak CFIT asli.
- Simulasi lama tetap terbaca sebagai **rekam video**, persis seperti saat
  dibuat.

### Kraepelin: naskah petunjuk HRD, dan tombol "← Soal sebelumnya" dibuang

Petunjuk Kraepelin diganti **naskah HRD, apa adanya** (`prisma/seed.ts`). Satu
kalimatnya — *"Jawaban yang telah dipilih tidak dapat diubah, dan Anda tidak
dapat kembali ke soal sebelumnya"* — bertentangan dengan layar, yang sejak
2 September punya tombol kembali. HRD memilih **kalimatnya**.

- **Tombol "← Soal sebelumnya" dibuang.** Jawab dan PINDAH selalu maju tepat
  satu soal. Membatalkan catatan 2 September di bawah.
- **Server ikut menolak jawaban yang mengubah jawaban tersimpan** (409,
  `JAWABAN_TERKUNCI`). Kiriman ulang yang isinya sama tetap diterima.

Alasannya bukan kerapian: petunjuk dan layar yang saling membantah membuat
sebagian kandidat memakai tombolnya dan sebagian tidak, padahal skala 1–7
dibandingkan antar orang. **Kalau tombolnya diminta kembali**, kembalikan
keduanya bersama naskahnya, dan pertahankan batas "sebatas aba-aba terakhir".

Petunjuk di **database produksi** baru diperbarui sesudah perubahan layarnya
terbit — kalau lebih dulu, kandidat membaca "tidak dapat kembali" di layar yang
tombol kembalinya masih ada. **Sudah diperbarui 14 September 2026 pukul 15.13
WIB**, hanya kolom `instructions` pada `KRAEPELIN_KOTAK` v1, dibaca ulang sama
persis dengan `prisma/seed.ts`.

### Undangan psikotes: email dan WhatsApp satu bunyi

Naskah dari HRD. `naskahUndanganTesEmail()` sekarang memanggil `naskahTesWa()`
apa adanya, jadi keduanya tidak bisa menyimpang lagi.

- Email **berhenti menyebut nama asli tes** — kebocoran yang lama tercatat
  belum dibereskan.
- Tanggal batas diganti **"24 jam"** (arah selisih yang aman), dan **posisinya
  disebut** lewat `sebutanPosisi()`.
- `kirimUndanganTest()` menerima `posisi`, bukan `berlakuSampai`/`namaTest`.

### Progress rekrutmen: tidak ada lagi batas pemuatan (11 September 2026)

Angka tab dihitung server dari seluruh lamaran (`src/lib/hitung-tab.ts`), baris
tiap tab diambil per halaman, dan tab yang dibuka tinggal di alamat (`?tab=`).
`BATAS_BARU`, `BATAS_PROSES`, dan `BATAS_BARIS_CORONG` dibuang, bukan dinaikkan.
Berpindah tab jadi berpindah halaman — ditukar dengan sadar, dan dipilih HRD.
Rinciannya di `CLAUDE.md`.

---

## 4 September 2026

### Halaman hasil user: sub-tab, dan tanpa kotak kuning

Keputusan HRD: hasilnya **dibacakan bersama HRD**, bukan ditinggal untuk dibaca
sendiri.

- **Semua kotak kuning dibuang dari `/u/[token]`** — keterangan cara membaca
  angka ipsatif dan daftar peringatan perhitungan. Kalimat ipsatif **tetap** di
  suratnya (surat bisa diteruskan tanpa tautannya pernah dibuka) dan di jendela
  "Tinjau hasil" HRD; peringatan perhitungan tetap penuh di layar HRD.
  `PERINGATAN_IPSATIF` beserta pemeriksaannya tidak disentuh.
- **Isinya dipecah sub-tab**: satu tab per test + "Jawaban ujian tulis" kalau
  ada. Daftarnya diturunkan dari apa yang benar-benar ada. Alasannya sama
  dengan jendela tinjauan HRD — user membuka tautan ini berkali-kali dan yang
  dicarinya berbeda tiap kali, sementara masih banyak yang harus dilihatnya
  selain hasil hari itu.

Tabnya dirakit di server (`PanelTab` cuma menyimpan tab mana yang terbuka),
seluruh tab dirender sekaligus dan disembunyikan supaya gulungannya tidak
terlempar, dan bilahnya `BilahTab` yang sama dengan layar HRD.

### Hasil tes dikirim ke USER, tanpa login (4 September 2026)

Jalur otentikasi **KEEMPAT**, sesudah kandidat (`/t/**`), screening & ujian
(`/s/**`), dan HRD. Halamannya `/u/[token]`, di luar `middleware.ts`.

Yang dijawab: user departemen pengguna tidak punya akun dashboard, jadi hasil
tes selama ini disampaikan lewat **tangkapan layar** — yang tidak pernah
kedaluwarsa, tidak tercatat siapa membukanya, tinggal di galeri ponsel
selamanya, dan kehilangan peringatan bahwa skor DISC/Belbin/PAPI tidak boleh
dibandingkan antar orang.

#### Bertahap DAN kumulatif — dipenuhi dengan TIDAK membekukan isinya

Hasil dikirim per tahap: psikotes lebih dulu, ujian tulis menyusul. Kiriman
kedua **ikut memuat yang pertama**.

Aturan itu dipenuhi bukan dengan menjahit isi tiap kiriman, melainkan dengan
**membaca hasil terkini setiap kali halamannya dibuka**. Satu tautan per orang
per kandidat, diterbitkan sekali (`upsert` pada pasangan sesi+user), dikirim
berkali-kali; kiriman kedua cuma surat pemberitahuan yang berbunyi "ada hasil
tambahan".

**Menyimpang dari `ScreeningSubmission`, dan menyimpangnya beralasan.** Yang
dibekukan di sana **pertanyaan** — supaya jawaban dua pelamar bisa disandingkan.
Di sini yang ditampilkan **hasil**, dan hasil harus terbaca sebagaimana adanya
sekarang. Kalau dibekukan, "kumulatif" harus disusun tangan dan tiap pengiriman
jadi tautan baru yang mematikan yang lama — user yang membuka surat pertama
menemukan halaman mati tepat saat ia hendak membacanya.

Bisa begitu karena tanda tangannya HMAC atas `tokenId` yang tersimpan, jadi
server bisa menyusunnya ulang (`rebuildResultLink`). Bedanya dari undangan tes,
yang tanda tangannya memang tidak pernah disimpan — di sana "kirim ulang" berarti
menerbitkan link baru.

#### Penerimanya DIPILIH dari daftar, tidak diketik

Tabel baru `position_users`: nama, email, jabatan, melekat pada **lowongan**.
Dikelola di `/hrd/lowongan` → Rincian.

Melekat pada lowongan, bukan kandidat: yang menentukan siapa user-nya adalah
posisi yang dilamar. Kalau alamatnya diketik tiap kali hasil dikirim, ia diketik
puluhan kali untuk satu lowongan — dan alamat yang diketik berulang kali cepat
atau lambat salah ketik. Yang berangkat ke alamat yang salah di sini bukan
undangan melainkan **hasil psikometri seseorang**, dan tidak bisa ditarik
kembali.

Satu orang **satu baris per lowongan** (`@@unique([positionId, email])`). Alamat
kembar berarti dua tautan untuk orang yang sama, dan salah satunya pasti ada yang
lupa dibuka. Yang sudah ada tapi nonaktif **dihidupkan lagi**, bukan dibuatkan
baris kedua — tautan yang sudah terbit menunjuk baris itu.

**Dinonaktifkan, tidak dihapus** (`onDelete: Restrict` dari `result_links`).
Pertanyaan "waktu itu dikirim ke siapa" datang berbulan-bulan kemudian.

#### Enam hal yang jangan diubah tanpa membaca ini

- **Form kandidat TIDAK ikut**, dan saringannya di **kueri**, bukan di tampilan.
  Data pribadi, susunan keluarga, dan gaji terakhir tidak dibutuhkan siapa pun
  untuk menilai kecocokan kerja; yang tidak diambil tidak bisa bocor. Kalau
  suatu saat ada user yang memintanya, yang benar HRD memilih bagian mana yang
  ikut — bukan membuka seluruh formnya.
- **`IsiJawabanScreening` milik HRD TIDAK dipakai di halaman user**, walau
  tampilannya mirip. Komponen itu menerima seluruh baris kiriman, dan baris itu
  membawa `hasilTinjauan`, `catatanTinjauan`, serta nama peninjaunya —
  semuanya ikut terserialisasi ke halaman, tidak terlihat di layar tapi terbaca
  oleh siapa pun yang membuka sumbernya. Catatan internal HRD tentang seorang
  pelamar adalah hal terakhir yang boleh sampai ke user.
- **Peringatan ipsatif WAJIB, dan di ATAS angkanya.** Kalimatnya dari
  `PERINGATAN_IPSATIF` di `hasil-user.ts`, bukan diketik ulang — dan ia menyebut
  pengecualian IQ CFIT. User adalah pembaca yang paling mungkin menjajarkan dua
  kandidat. Peringatan itu ikut di **suratnya juga**: sebagian orang membaca
  surat lalu meneruskannya tanpa pernah membuka tautannya.
- **User harus milik lowongan sesi itu**, dijaga di server. Tanpa itu satu
  panggilan langsung ke API bisa mengirimkan hasil psikometri seorang pelamar ke
  manajer departemen yang tidak menangani lowongannya.
- **`lastSentAt` hanya diisi kalau suratnya BENAR-BENAR terkirim.** Kalau gagal,
  kiriman berikutnya harus tetap terbaca sebagai kiriman pertama — bukan
  "ada hasil tambahan" yang mengacu pada surat yang tidak pernah sampai.
- **Membuka tautan tidak mengubah apa pun** selain `firstAccessAt` /
  `lastAccessAt`. Pemindai antivirus membuka setiap tautan di dalam pesan sebelum
  orangnya sempat membaca.

#### Di layar

**Panelnya ada DI DALAM jendela "Tinjau hasil"**, bukan sebagai tombol
tersendiri di baris tabel (permintaan HRD, 4 September 2026 — bentuk pertamanya
memang jendela kedua yang dibuka dari baris).

Sebabnya bukan kerapian: mengirim hasil adalah hal yang diputuskan **sesudah
membacanya**. Tombol di baris tabel menuntut HRD memutuskan sebelum membuka apa
pun — atau membuka jendela tinjauan, menutupnya, lalu mencari tombol yang lain.

Bloknya **berdiri sendiri di atas tombol keputusan**, bukan berjajar sebagai
tombol keempat: mengirim hasil bukan keputusan atas nasib orangnya, dan
menaruhnya berdampingan dengan "Tidak lolos" membuat keduanya terbaca sebagai
pilihan yang setara.

**Tertutup secara bawaan**, dan **tersedia juga saat `bacaSaja`** — berbeda dari
tombol keputusan. Di tahap interview ke belakang hasilnya memang sudah lama
dikirim, tapi user baru bisa ditambahkan sesudahnya, dan tautan yang sama tetap
dipakai. Yang dilarang di tahap itu mengubah nasib orangnya, bukan mengirimkan
bacaan.

Isinya dibaca saat panelnya **dibuka**, bukan saat jendelanya dibuka: sebagian
besar peninjauan hasil tidak berujung pada pengiriman.

Panelnya menyebut **apa yang akan terbaca user** sebelum tombolnya ditekan,
menampilkan keadaan tautan tiap orang, dan mencentang lebih dulu yang **belum
pernah** dikirimi — mengirim ulang boleh tapi harus diminta.

"Terkirim, belum dibuka" ditandai **amber**, bukan hijau: itu pertanda paling
awal bahwa suratnya tidak sampai, dan hijau di situ membuatnya terbaca sebagai
beres.

Pengirimannya **satu per satu, berurutan**, dan yang gagal disebut **namanya** —
aturan yang sama dengan tindakan massal di Progress rekrutmen.

`JenisSurat.HASIL_KE_USER` ditambahkan di **ekor** daftar enum (urutan nilai enum
Postgres menentukan hasil `ORDER BY`), supaya kegagalannya punya tempat di
"Surat belum terkirim". Kirim ulang dari sana memakai **tautan yang sama**.

Aturannya `src/lib/hasil-user.ts`, **murni**, diuji `npm run cek:hasil-user`.
Migrasinya `20260904120000_tautan_hasil_user` — hanya menambah satu nilai enum
dan dua tabel.

#### Yang BELUM ada

Form penilaian interview di tautan yang sama — rancangannya di
`docs/rencana-tautan-pewawancara.md`, dan sekarang tinggal menempel pada tautan
ini alih-alih menjadi tautan kelima. Empat pertanyaan HRD di dokumen itu masih
menunggu jawaban.

### Tanggal lamaran dibaca sebagai WIB, bukan zona mesinnya

Tanggal yang diketik HRD dirakit lewat `new Date(y, m, d)` — tengah malam
menurut **zona mesin yang menjalankannya**. Vercel berjam UTC, jadi yang
tersimpan 00.00 UTC, dan itu terbaca **07.00 WIB** di kolom Diterima. Semua
lamaran ketikan jatuh ke jam yang sama persis karena semuanya dirakit dengan
cara yang sama.

Sekarang lewat `awalHariWib()` di `kalender.ts` — pasangan `akhirHariWib()`
yang sudah ada di `sesi-buka.ts`. Tanggal yang sama menghasilkan titik waktu
yang sama di mana pun aplikasinya berjalan, dan jamnya **00.00**: yang diketik
HRD memang cuma TANGGAL, jadi jam mana pun yang lain terbaca seperti waktu
sungguhan yang tidak pernah dikatakan siapa pun.

#### Akibat kedua, dan ini yang lebih tajam

Pemeriksa isian (`periksaMasukTahap()`) memakai jebakan yang sama, dan
akibatnya bukan sekadar tampilan:

```
sekarang       : 3 Sep 19.00 UTC  (= 4 Sep 02.00 WIB)
tengah malam UTC: 4 Sep 00.00 UTC  ->  ditolak "tidak boleh di masa depan"
awalHariWib     : 3 Sep 17.00 UTC  ->  diterima
```

Artinya formulir Input lamaran **menolak tanggal hari ini setiap kali dibuka
antara tengah malam dan pukul tujuh pagi WIB**. Tidak ada yang salah dengan
isiannya; yang salah zonanya, dan pesannya tidak memberi petunjuk apa pun.

`npm run cek:masuk` menguncinya sekarang: pada pukul 02.00 WIB, tanggal hari ini
harus diterima dan besok tetap ditolak.

#### Baris yang terlanjur tersimpan

`npm run rapikan:tanggal` (`-- --tulis` untuk menyimpan). Hanya menyentuh baris
yang jam UTC-nya tepat `00:00:00.000` — penanda pasti tanggal-tanpa-jam yang
dirakit di mesin ber-UTC. Lamaran email membawa jam sungguhan dari pesannya dan
mustahil jatuh persis pada milidetik nol, jadi tidak ikut tersaring.

Pergeserannya tepat −7 jam, dan skripnya **membatalkan diri** kalau ada baris
yang berpindah HARI, bukan cuma jam: yang dibetulkan jamnya, dan hari yang ikut
bergeser membuat penanda "diam N hari" salah satu hari untuk setiap barisnya.

### Tanggal & jam sekarang di bilah atas HRD

`src/app/hrd/_ui/JamSekarang.tsx`, di sebelah nama yang sedang masuk. Hari,
tanggal, dan jam berjalan, berdetak tiap detik.

Gunanya bukan hiasan: hampir semua angka waktu di aplikasi ini WIB sementara
servernya berjam UTC, dan selisih tujuh jam itu sudah beberapa kali muncul
sebagai keluhan yang kelihatan seperti kerusakan lain — "kenapa jamnya 07.00
semua", "kenapa tanggal hari ini ditolak". Jam yang terpampang membuat selisih
semacam itu langsung terlihat.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Kosong dulu, terisi setelah komponennya terpasang di browser.** Jam tidak
  boleh dirender di server: yang tergambar di sana jam saat halamannya disusun,
  dan React mengeluh karena hasil server berbeda dari hasil browser. Ruangnya
  tetap disediakan supaya bilahnya tidak bergeser saat jamnya muncul.
- **Zonanya DIPASANG TEGAS ke WIB**, bukan mengikuti jam laptop yang membuka —
  dan tulisan "WIB" ikut ditampilkan. Jam yang mengikuti zona laptop akan
  berselisih dengan semua angka lain begitu ada satu komputer yang zonanya belum
  dibetulkan, dan yang membacanya tidak punya cara tahu mana yang benar.
- **Detiknya ditampilkan.** Jam yang cuma menampilkan menit terlihat menggantung
  selama satu menit penuh, dan yang melihatnya mengira layarnya berhenti memuat.

### Kolom CV di Progress rekrutmen: nama berkas dipotong

Nama berkas kiriman pelamar **meluber keluar selnya** sampai menimpa kolom
Tindakan — tombolnya jadi tidak bisa ditekan. Sebabnya halus: kepingnya sudah
punya `max-w-full`, tapi pembungkusnya `inline-flex` tanpa lebar yang pasti,
jadi batasnya mengacu ke lebar yang mengikuti isinya sendiri. Ditambah sel tabel
yang bawaannya membiarkan isinya meluber, walau tabelnya `table-fixed`.

Yang berubah: sel diberi `overflow-hidden`, pembungkusnya diberi lebar penuh,
kolom CV menyempit 17% → 14% (selisihnya ke kolom Tindakan), dan ukuran berkas
dilepas dari sel — dengan kolom selebar itu, nama + ukuran menyisakan enam huruf
untuk namanya.

**Nama utuhnya tetap ada tempat membacanya**, dan itu bagian dari perbaikannya,
bukan tambahan: nama yang dipotong tanpa cara membaca sisanya bukan penyempitan
melainkan keterangan yang hilang — satu pelamar bisa mengirim beberapa berkas
yang dua puluh huruf pertamanya sama persis. Tempatnya dua: tooltip di tabel
(nama + ukuran + tindakannya), dan baris **"Berkas terlampir"** di jendela
Rincian lamaran, dibungkus bukan dipotong. Tooltip saja tidak cukup — ia tidak
ada sama sekali di layar sentuh.

### Norma DISC Line 3: satu sel yang bolong, diisi 4,35

Tabel Line 3 tidak punya nilai untuk dimensi **S pada selisih 6** — barisnya
melompat dari 5 langsung ke 7. Akibatnya kandidat yang selisih S-nya tepat 6
mendapat titik kosong (`n/a`) di Graph 3, **dan** kotak "tidak ada rumus yang
cocok": ke-40 rumus profil diuji terhadap keempat skor sekaligus, jadi satu yang
kosong membuat tidak ada satu pun yang bisa bernilai benar. Satu sel, dua gejala.

Nilainya **4,35**, ditetapkan HRD 4 September 2026.

Aplikasi **tidak menebak** sel yang kosong — itu memang aturannya — jadi yang
tampil "—" beserta peringatan, bukan angka hasil interpolasi. Yang salah
datanya, dan perbaikannya di berkas datanya.

**Jalankan `npm run import:disc-norms` setelah mengubah berkas ini.** Impor
membuat tabel norma versi baru dan menonaktifkan yang lama; versi lama TIDAK
dihapus karena `test_results.norm_table_id` merujuknya. Hasil yang sudah
terlanjur dihitung tetap memakai versi lamanya sampai ada yang menekan "Hitung
ulang".

#### Celah yang membuatnya lolos berminggu-minggu

Sel ini sebenarnya sudah pernah diisi di berkasnya (commit `71fb98f`,
11 Agustus 2026), tapi **importernya tidak pernah dijalankan ulang sesudah itu**
— jadi berkas dan database berselisih hampir sebulan tanpa ada yang tahu.

Yang tidak menangkapnya: **`verify:disc` membaca berkas CSV, sedangkan aplikasi
membaca database, dan tidak ada yang membandingkan keduanya.** Verifier selalu
lolos walau isi database-nya bolong. Berlaku untuk keempat tes bernorma, bukan
cuma DISC.

### Pesan undangan ditinjau HRD sebelum dikirim

Kotak baru di kaki formulir **Input lamaran → Ketik manual**, muncul hanya pada
tahap Psikotes — hanya di sana ada tautan yang dikirim. Isinya naskah yang
benar-benar akan berangkat, dan HRD boleh menyuntingnya.

Sebelum ini naskahnya disusun aplikasi lalu berangkat **tanpa pernah dilihat
siapa pun**: satu-satunya cara HRD mengetahui bunyinya adalah menjadi kandidat
sendiri, dan surat yang sudah berangkat tidak bisa ditarik kembali.

Aturannya `src/lib/naskah-undangan.ts`, **murni**, diuji `npm run cek:undangan`.

#### Penanda `{{link}}` — dan kenapa harus ada

Tautan tesnya **belum ada** saat naskahnya ditinjau: ia baru diterbitkan server
setelah tombol Simpan ditekan, dan tanda tangannya tidak pernah disimpan sehingga
tidak bisa disusun lebih dulu di browser. Jadi yang disunting HRD adalah naskah
bertanda `{{link}}`, dan server menggantinya tepat sebelum mengirim.

Ikutan yang menguntungkan: pada jalur **email**, tautannya tidak pernah singgah
di layar siapa pun — dan yang singgah di layar lebih mudah bocor.

**Naskah tanpa penanda DITOLAK, bukan ditambal.** Ia undangan tes tanpa satu pun
cara membuka tesnya, dan tidak ada error yang muncul di mana pun: kandidatnya
cuma diam, lalu HRD mengira dia tidak berminat. Menambalnya sendiri — menempelkan
tautan di ekor naskah — sama buruknya, karena HRD mengira ia menghapusnya dengan
sengaja lalu kalimat penutupnya berbunyi ganjil.

Diperiksa di layar **dan** di server (`periksaNaskahUndangan()`), dengan fungsi
yang sama.

#### Empat hal lain yang jangan diubah tanpa membaca ini

- **Naskah bawaannya BUKAN salinan.** Jalur email memakai
  `naskahUndanganTesEmail()` — fungsi yang sama dengan yang dipakai
  `kirimUndanganTest()` di `mailer.ts`; jalur WhatsApp memakai `naskahTesWa()`
  yang sudah ada, hanya dengan penanda sebagai ganti tautannya. Kalau layar
  menyusun naskahnya sendiri, yang ditinjau HRD berbeda dari yang dikirim, dan
  selisihnya baru ketahuan dari kandidat.
- **Suntingan berhenti ditimpa begitu HRD mengetik satu huruf.** Selama belum
  disentuh, naskahnya dihitung ulang tiap kali nama, posisi, atau masa berlakunya
  berubah. Naskah yang berubah sendiri saat orang mengganti kotak lain adalah
  pekerjaan yang hilang tanpa peringatan.
- **Kaki surat "dikirim otomatis oleh sistem" tetap ditambahkan**, juga pada
  naskah suntingan. Yang membalas ke alamat pengirimnya perlu tahu ia tidak
  sedang membalas orang.
- **Jalur WhatsApp tidak mengirim naskahnya ke server sama sekali.** Di sana
  aplikasi tidak mengirim apa pun; naskahnya tinggal di browser sampai tombol
  WhatsApp ditekan, lalu tautannya disisipkan di sana. Layar sesudah berhasil
  memakai naskah yang **sudah ditinjau**, bukan menyusunnya ulang — kalau
  disusun ulang, suntingan yang barusan diketik hilang tanpa ada yang
  menyebutkannya.

Naskahnya **tidak disimpan** di mana pun: ia berlaku untuk satu pengiriman saja.
Pustaka template yang bisa dipakai ulang adalah pekerjaan tersendiri — lihat
`docs/rencana-pengembangan.md`.

### Nama test disamarkan di layar kandidat

Ditetapkan HRD 4 September 2026. Kandidat tidak lagi melihat nama aslinya:

| Kode | HRD | Kandidat |
|---|---|---|
| `PAPI` | Tes PAPI Kostick | **Tes A** |
| `DISC` | Tes DISC | **Tes B** |
| `BELBIN` | Tes Belbin Team Roles | **Tes C** |
| `KRAEPELIN_KOTAK` | Tes Kraepelin | **Tes Kerja A** |
| `CFIT` | Tes CFIT | **Tes Kerja B** |

Sebabnya: nama aslinya bisa dicari. "Kunci jawaban PAPI Kostick" dan "cara cepat
Kraepelin" benar-benar beredar, dan kandidat yang menghafalnya menghasilkan
angka yang tidak menggambarkan dirinya — **tanpa satu pun tanda bahwa itu
terjadi**. Yang paling terpengaruh CFIT, karena IQ-nya memang dibuat untuk
dibandingkan antar orang.

Ini **penyamaran, bukan pengamanan**: yang mengenali tesnya dari bentuk soalnya
tetap bisa. Yang dihalangi cuma jalan yang paling mudah, dan itu memang sudah
cukup untuk sebagian besar orang.

Aturannya `src/lib/nama-tes.ts`, **murni**, diuji `npm run cek:profil`.

Empat hal yang jangan diubah tanpa membaca ini:

- **`TestDefinition.name` TIDAK diubah.** Itu nama yang dipakai HRD di seluruh
  layarnya; menggantinya berarti HRD kehilangan cara menyebut tesnya sendiri.
  Yang ditambahkan cuma lapisan tampilan di sisi kandidat.
- **Di kode, bukan di database.** Ini pemetaan tetap dari KODE test — bukan
  angka psikometri, dan bukan sesuatu yang disusun HRD lewat layar. Kalau ia
  kolom di `test_definitions`, mengubahnya menuntut migrasi atau importer, dan
  yang paling mungkin terjadi adalah kolomnya kosong pada satu baris lalu nama
  aslinya bocor tanpa ada yang menyadarinya.
- **Kode yang belum didaftarkan TIDAK jatuh kembali ke nama aslinya** — itu
  justru kebocoran yang hendak dicegah. Gantinya nomor urutnya di dalam sesi
  ("Tes 4"). Test baru **wajib** didaftarkan namanya di `nama-tes.ts`.
- **Dua kode Kraepelin, satu nama samaran.** Keduanya memang bernama sama di
  layar HRD juga, dan hanya satu yang boleh aktif pada satu waktu.

#### Layar HRD menyebut KEDUANYA

`sebutanTesHrd()` menghasilkan "Tes Kraepelin (Tes Kerja A)". Dipakai di
pemilih tes (Pemetaan lowongan, panel pembuatan link, Progress rekrutmen),
`/hrd/tes`, halaman sesi, dan halaman hasil.

Keduanya disebut, bukan salah satu: HRD bekerja dengan nama aslinya, tapi
pertanyaan kandidat datang memakai nama samarannya — "Tes Kerja A saya
bagaimana?" — dan tanpa pemetaan di layar, pertanyaan itu tidak bisa dijawab
tanpa membuka kode.

### Lamanya tes hanya muncul di layar pengerjaan

Keputusan HRD 4 September 2026. Angka waktu sekarang **satu tempat saja**:
hitungan mundur di halaman pengerjaannya.

Yang dibuang:

| Layar | Dulu |
|---|---|
| Daftar test di halaman pembuka kandidat | "Durasi 25 menit" per test |
| Layar "Mulai test sekarang" | kotak **Durasi** |
| Layar instruksi tiap bagian CFIT | "waktu 3 menit", "Hitungan 3 menit baru mulai…" |

Sebelumnya angka itu muncul di tiga layar dengan tiga arti yang berbeda — dan
pada CFIT ia bahkan **bukan lama tesnya** melainkan batas luar 45 menit, sehingga
kandidat mengatur tempo untuk waktu yang tidak pernah ia punya.

**Yang TETAP dikatakan: CARA waktunya berjalan.** Itu aturan main, bukan angka —
waktu mulai saat tombol ditekan, menutup halaman tidak mereset, bagian CFIT yang
habis tertutup selamanya, dan tidak ada tombol kirim. Membuang keterangan itu
membuat kandidat kehilangan hal yang benar-benar perlu diketahuinya sebelum
mulai.

`durasiSebutan` pada `StartPanel` ikut dibuang — ia hanya ada untuk menyebut
angka CFIT yang sekarang tidak disebut sama sekali.

### Formulir data diri kandidat: terisi sendiri, dan perubahannya berakibat

Tiga isian pada `/t/[token]/profile` datang terisi dari apa yang sudah
diketahui aplikasi, dan **ketiganya berbeda perlakuan** — bedanya bukan
kerapian:

| Isian | Terisi dari | Boleh diubah kandidat |
|---|---|---|
| Email | alamat lamarannya (`TestSession.invitedEmail`) | **ya** |
| No. HP / WhatsApp | yang diketik HRD saat menandai lolos CV (`Application.phone`) | **ya** |
| Posisi yang dilamar | pemetaan HRD (`TestSession.position`) | **tidak** |

Email dan nomor milik kandidat: dialah yang paling tahu mana yang benar, dan
yang salah membuat kabar berikutnya tidak pernah sampai. Posisi adalah keputusan
HRD — kandidat yang menggantinya sendiri akan mengerjakan tes satu lowongan
sambil tercatat melamar lowongan lain, dan tidak ada layar yang bisa menerangkan
selisihnya. Ketidaksesuaian di sana diselesaikan orang, dan layar menyuruh
menghubungi tim rekrutmen **sebelum** tesnya dikerjakan.

**Posisi dibaca ulang di SERVER, bukan diterima dari browser.** Layar memang
mengunci kotaknya, tapi layar bukan yang menjaga: apa pun yang dikirim browser
bisa diganti sebelum dikirim. Ketikan kandidat baru dipakai kalau sesinya memang
belum punya lowongan — dan di situ kotaknya memang terbuka, beserta keterangan
bahwa posisinya belum dicatat.

#### Perubahan email/nomor BENAR-BENAR mengubah tujuan

Aturannya `emailKandidat()` dan `nomorKandidat()` di
`src/lib/profil-kandidat.ts`, **murni**, diuji `npm run cek:profil`. Keduanya
satu kalimat: **yang dikatakan kandidat menang atas yang diketik HRD.**

Sebelum 4 September 2026 arahnya terbalik — `invitedEmail ?? candidate.email` —
di keempat tempat yang mengirim surat. Akibatnya kandidat yang membetulkan
alamatnya di formulir tetap tidak pernah menerima surat berikutnya, dan tidak
ada satu layar pun yang menyebutkan kenapa. Lebih buruk lagi, layar HRD sudah
menampilkan `candidate.email` sebagai "Email", jadi **yang terbaca di layar
berbeda dari yang benar-benar dikirimi**.

Empat hal yang jangan diubah tanpa membaca ini:

- **`invitedEmail` TIDAK ditimpa** saat kandidat membetulkannya. Ia mencatat ke
  mana undangan tes dulu dikirim — kejadian sungguhan, dan pertanyaan "kok dia
  tidak pernah menerima linknya" cuma bisa dijawab kalau alamat itu masih ada.
  Yang berubah urutan bacanya, bukan isinya.
- **Tipenya dipecah dua** (`SesiUntukEmail`, `SesiUntukNomor`). Email dan nomor
  tidak berasal dari kolom yang sama, dan menyatukannya memaksa setiap pemanggil
  yang cuma mau mengirim surat ikut memuat daftar lamaran — join yang dibayar
  tanpa satu pun kegunaan.
- **Nomornya juga mengikat**, walau aplikasi tidak pernah mengirim WhatsApp
  sendiri. Nomor yang salah berarti pesan yang berangkat ke orang lain, dan di
  WhatsApp **tidak ada satu pun catatan pengiriman** yang bisa memberi tahu
  bahwa itu terjadi. Kolom nomor di Progress rekrutmen sekarang menampilkan hasil
  `nomorKandidat()`, bukan `Application.phone` apa adanya.
- **Akibatnya DIKATAKAN di layar, sebelum diubah.** Kandidat yang mengetik
  alamat asal-asalan supaya kotaknya terisi perlu tahu ke situlah surat
  penolakan dan undangan interviewnya berangkat.

#### Pendidikan terakhir: dropdown, bukan ketikan bebas

`SD · SMP · SMA/SMK · D1 · D2 · D3 · S1/D4 · S2 · S3 · Lainnya` — daftarnya
dari HRD (4 September 2026) dan **tidak ditambah sendiri**. Yang tidak tercantum
masuk lewat "Lainnya" beserta keterangannya, dan justru itulah gunanya pilihan
terakhir ada. `cek:profil` menguncinya.

**D4 digabung dengan S1, SMK digabung dengan SMA** — itu memang begitu di daftar
HRD, bukan penyederhanaan kami. Keduanya setara jenjangnya, dan memisahkannya
cuma membuat dua baris yang harus dijumlahkan lagi setiap kali ada yang
menghitung pelamar per jenjang.

Sebelumnya kotak isian bebas: "S1", "s1", "Sarjana", dan "Strata 1" jadi empat
nilai berbeda untuk satu hal yang sama, tanpa satu error pun — yang muncul cuma
daftar kandidat yang tidak bisa disaring menurut pendidikannya.

Tiga hal yang dijaga:

- **"Lainnya" WAJIB berketerangan**, aturan yang sama dengan sumber lamaran.
  "Lainnya" tanpa menyebutkan apa tidak lebih berguna daripada tidak diisi.
- **Yang tersimpan TEKSNYA, bukan kuncinya** (`bacaPendidikan()`). Kolomnya
  sudah berisi teks bebas dari kandidat lama, dan menyimpan "LAINNYA" di sebelah
  "S1" membuat kolom itu berisi dua jenis nilai yang tidak bisa dibedakan tanpa
  membaca kolom lain.
- **Diperiksa di layar DAN di server**, dengan fungsi yang sama. Kunci karangan
  yang dikirim lewat panggilan langsung ke API ditolak — nilai yang lolos ke
  database tampil sebagai pendidikan yang tidak ada di daftar mana pun.

Pendidikan tetap **boleh dikosongkan**; yang wajib cuma keterangannya kalau
"Lainnya" yang dipilih.

## 2 September 2026

### CFIT: soal klasifikasi minta DUA huruf, dan keduanya harus tepat

Keputusan HRD, dan ia **membalik** aturan sebelumnya. Sampai kemarin, soal
berkunci ganda — seluruh 14 soal bagian 2 — dihitung benar kalau kandidat
menjawab salah satu kuncinya, karena layarnya memang cuma bisa menerima satu
pilihan. Sekarang layarnya menerima dua, dan **menjawab satu huruf saja dihitung
salah**. Ini bukan pengetatan yang dikarang: lembar CFIT aslinya memang meminta
dua jawaban di bagian klasifikasi.

Yang berubah di layar kandidat:

- Kalimat di atas tombol huruf menyebut terang-terangan **"Pilih 2 huruf"**
  beserta akibat menjawab kurang.
- Soal yang baru terisi separuh diberi **kotak amber** dan lencana **amber** di
  peta nomor soal — dibedakan dari yang sudah lengkap (hijau) dan yang kosong
  (abu). Kalau warnanya disamakan, soal setengah jadi tidak akan pernah ketemu
  lagi, padahal ia dihitung salah.
- Kalau dua huruf sudah menyala dan kandidat menekan huruf ketiga, yang **paling
  awal dipilih dilepas**. Sengaja tidak diabaikan: tombol yang ditekan tapi tidak
  melakukan apa-apa terbaca sebagai aplikasi macet, dan waktu bagian sedang
  berjalan.
- Hitungan "N terjawab" di kepala halaman hanya menghitung yang **lengkap**.

Empat hal yang jangan diubah tanpa membaca ini:

- **Berapa huruf yang diminta DITURUNKAN dari kuncinya**, bukan ditulis sebagai
  kolom di berkas data. Importer menghitungnya dari `cfit-kunci.csv` dan
  menyimpannya di `config.bagian[].jumlahJawaban`. Kolom yang berdiri sendiri
  bisa berselisih dengan kuncinya, dan selisihnya tidak memunculkan error — yang
  muncul cuma soal yang tidak mungkin dijawab benar oleh siapa pun.
- **Yang sampai ke browser cuma ANGKA-nya**, tidak pernah huruf kuncinya. Angka
  itu per **bagian**, bukan per soal: angka per soal sama saja dengan
  mengirimkan bentuk kunci tiap soal ke halaman kandidat.
- **Dalam satu bagian, semua soal harus berkunci sama banyak.** Importer
  menolaknya kalau campur — tidak ada satu angka pun yang benar untuk bagian
  yang isinya campur.
- **Setengah benar tidak ada.** Tabel konversi IQ cuma punya satu kolom jumlah
  benar; nilai pecahan di sana menghasilkan angka yang bukan milik tabel siapa
  pun.

Bentuk jawaban di `raw_responses` sekarang boleh berupa daftar
(`{ pilihan: ["B","E"] }`) di samping bentuk lamanya (`{ pilihan: "B" }`).
Keduanya tetap dibaca — attempt lama harus tetap bisa dihitung ulang, dan
kandidat yang tesnya sedang berjalan tidak boleh kehilangan jawabannya.

**Hasil lama yang dihitung ulang akan turun** untuk kandidat yang menjawab satu
huruf di bagian 2. Itu memang konsekuensinya, dan angka lamanya tetap tersimpan
sampai ada yang menekan "Hitung ulang".

Bank soal CFIT sudah dipakai kandidat, jadi `npm run import:cfit` menolak
menimpanya — dan penolakan itu benar. Untuk mengisi angkanya pada definisi yang
sudah ada, ada `npm run cfit:jumlah-jawaban` (`-- --tulis` untuk menyimpan): ia
hanya menyentuh `config`, dan angkanya dihitung dari kunci yang **sudah**
tersimpan di database.

### Kraepelin: boleh menengok soal sebelumnya, dan tombol kirim dibuang

Dua permintaan HRD, keduanya di runner bentuk kotak.

**1. Kembali ke soal sebelumnya.** Sebelumnya jawaban sama sekali tidak bisa
diubah. Sekarang ada tombol "← Soal sebelumnya", dan menjawab ulang **menimpa**
jawaban lama — tidak dihitung dua kali.

Kembalinya **dibatasi sampai aba-aba terakhir**, dan batas itu bukan kerapian:

- Soal yang dipakai sebagai **penanda PINDAH** tidak boleh dijawab lagi. Ia
  mencatat kejadian sungguhan; penanda yang bisa dihapus belakangan membuat
  jumlah pindah berhenti menggambarkan apa yang terjadi — dan jumlah itulah yang
  mengoreksi skor Kecepatan dan Ketelitian.
- Kalau kembalinya bebas sampai soal 1, letak tiap penanda jadi terbaca di layar.
  Itu sama saja dengan menampilkan "sudah N kali menekan" — keterangan yang
  sengaja tidak diberikan kepada kandidat sejak 28 Agustus 2026.

Dari soal yang sedang ditengok ulang, menjawab membawa kandidat **langsung ke
soal terdepan**, bukan satu langkah. Kalau satu langkah, membetulkan satu
jawaban berarti menelusuri lagi seluruh soal yang sudah dikerjakan — dan waktu
itu terhitung sebagai waktu kerja pada tes yang mengukur kecepatan.

Tombolnya sengaja **berdiri sendiri di bawah**, tidak ikut di deret angka.
Deret itu berdempetan karena memilih di antara tombol yang mirip adalah bagian
dari yang diukur; menengok soal sebelumnya bukan bagian dari itu, dan salah
tekan di sana justru membuang soal yang sedang dikerjakan.

**2. Tidak ada tombol kirim lagi.** Menggantikan "Berhenti & kirim" yang selalu
tersedia. Tes berhenti sendiri saat waktunya habis, sama seperti CFIT — tombol
kirim berarti "buang sisa waktu saya", dan kandidat yang menekannya karena
mengira sudah selesai lalu dibandingkan dengan orang yang mengerjakan penuh.
Ketiadaannya **dikatakan** di layar, tidak didiamkan: yang mencari tombol kirim
dan tidak menemukannya akan mengira halamannya belum termuat penuh.

### Kraepelin: sorotan jawaban tidak lagi tertinggal di soal berikutnya

Keluhan HRD: menjawab satu soal lalu berpindah, dan tombol angka jawaban
sebelumnya masih menyala pada soal yang baru — terbaca seolah soal itu sudah
dijawab.

Sorotannya sekarang dibaca dari **jawaban yang tersimpan untuk soal yang sedang
terbuka**, bukan dari ingatan tentang penekanan terakhir. Bentuk lamanya
membandingkan nomor soal dan secara logika sudah benar; yang tersisa adalah
`hover:border-brand-600` — tetikus yang diam di atas tombol terakhir membuat
bingkainya tetap hijau setelah soalnya berganti. Warna sentuhnya diturunkan jadi
abu.

Cara barunya juga yang membuat "kembali ke soal sebelumnya" ada gunanya: soal
yang ditengok ulang menampilkan jawaban yang benar-benar tersimpan untuknya.

### Kode test tidak lagi tampil di Pemetaan lowongan

Kartu paket tes di tab Pemetaan berbunyi "Tes Kraepelin · KRAEPELIN_KOTAK ·
8 menit". Kode itu nama untuk mesin, dan "_KOTAK" tidak berarti apa pun bagi
yang memilih paket tes — bagi HRD memang cuma ada satu Tes Kraepelin. Sekarang
tinggal lamanya.

Kodenya **tetap** tampil di `/hrd/tes`: di sana ia memang dibutuhkan, karena
itulah argumen `npm run tes:aktif -- --kode`.

### Lama pengerjaan: sudah sesuai, tidak ada yang diubah

Dikonfirmasi terhadap database: Belbin 15 menit, DISC 15 menit, PAPI Kostick
25 menit — persis seperti yang diminta. CFIT 45 menit adalah **batas luar**,
bukan lama tesnya (12,5 menit mengerjakan, sisanya untuk menonton video
instruksi); Kraepelin 11 menit juga batas luar untuk tes 8 menit.

---

## 31 Agustus 2026 (sore)

### Lowongan hanya lahir di halaman Lowongan, dan namanya tidak diketik lagi

Dua perubahan yang saling mengikat, keduanya keputusan HRD.

**1. Tidak ada lagi lowongan yang terbentuk sendiri.**

Sebelum ini, ketikan posisi yang tidak cocok akan **membuat baris lowongan
baru** — dari subjek email, dari CSV Glints, dari kotak "Posisi dilamar", dan
dari panel pembuatan link. Baris seperti itu tidak punya masa buka, jumlah
dicari, maupun paket tes, dan tidak pernah diputuskan siapa pun. Daftar lowongan
itulah yang dipakai memilih tes, naskah, dan ujian, jadi barisnya bukan sekadar
sampah: ia bisa dipilih orang lalu menghasilkan kandidat tanpa tes.

Sekarang keempat jalur itu hanya **mencocokkan**. Yang tidak cocok tinggal
sebagai ketikan, dan lamarannya tampil **"belum dipetakan"** di kolom posisi
sampai HRD memilihnya — yang memang sudah ditanyakan saat menandai lolos CV.

Akibat yang perlu diketahui: sebagian lamaran email sekarang masuk **tanpa
lowongan**, jadi jumlah pelamar per lowongan tidak menghitung mereka sejak awal.
Itu lebih jujur daripada sebelumnya — dulu 12 pelamar terhitung ke lowongan hantu
"Data Analyst" sementara lowongan sungguhannya "Internship Data Analyst" berbunyi
0.

**2. Nama lowongan disusun dari jenjang + posisi.**

Kotak "Nama lowongan" dibuang dari formulir "Buka lowongan baru". Sekarang HRD
mengisi **jenjang jabatan** dan **posisi**, dan namanya terbentuk sendiri —
"Internship" + "Data Analyst" → **Internship Data Analyst**, ditampilkan di layar
sebelum disimpan.

Sebelumnya tiga kotak untuk dua keterangan: nama bisa berbunyi "Staff IT"
sementara pecahannya "Staff" + "IT Support", dan tidak ada layar yang bisa
memberi tahu mana yang benar.

Yang perlu diketahui HRD:

- **Jenjang & posisi jadi wajib.** Bukan isian tambahan — itu nama yang sama,
  cuma dipecah dua. Masa buka dan jumlah dicari tetap boleh kosong.
- **Jenjang bergaris miring dipendekkan** sampai sebelum garisnya:
  "Internship / Magang" jadi "Internship". Kalau tidak, namanya berbunyi
  "Internship / Magang Data Analyst" dan tidak akan pernah cocok dengan subjek
  email mana pun.
- **Tombol "Ganti nama" dihapus.** Namanya diganti lewat tombol **Rincian**,
  dengan mengubah jenjang atau posisinya. Kotak ketik tersendiri akan tertimpa
  sendiri pada penyimpanan rincian berikutnya.
- **Mengubah rincian ikut mengubah namanya**, dan layar mengatakannya. Email baru
  yang subjeknya masih menulis nama lama berhenti cocok; yang sudah terhubung
  tidak terpengaruh.

**3. Kolom posisi di Progress rekrutmen menampilkan pemetaan HRD.**

Bentuknya jenjang + posisi ("Internship Data Analyst"), bukan ketikan pelamarnya
— satu posisi bisa dibuka di dua jenjang, dan "Data Analyst" saja tidak bisa
membedakannya. Yang **belum** dipetakan tetap menampilkan ketikan pelamarnya,
dengan penanda **"belum dipetakan"** supaya tidak tertukar dengan keputusan
orang.

**4. Formulir "Ketik manual": tahap dipilih di paling atas.**

Pilihan tahap itulah yang menentukan isian mana yang wajib, jadi menaruhnya di
bawah berarti HRD mengisi seluruh formulir lalu menemukan bintang merah yang
tadinya tidak ada. Kotak ketikan **"Posisi dilamar" dibuang**; gantinya kotak
pilihan posisi yang muncul di ketiga tahap.

**5. Memilih posisi cukup SATU dropdown.**

Kotak penyaring "jenjang jabatan" di sebelahnya dibuang — di formulir Input
lamaran **dan** di jendela "Tandai lolos CV". Sejak nama lowongan dihitung dari
jenjang + posisi, satu barisnya sudah menyebut keduanya ("Internship Data
Analyst"), jadi penyaringnya cuma menambah satu ketukan tanpa menambah satu
keterangan pun. Urutannya menurut nama, yang sudah mengelompok sendiri menurut
jenjang.

**6. Sumber lamaran: dari mana kandidatnya datang.**

Daftar lamanya cuma dua — "Glints" dan "Lainnya (WhatsApp, titipan, dsb.)" — dan
yang kedua tersimpan sebagai nilai yang artinya "diketik manual". Akibatnya
seluruh lamaran ketikan tercatat berasal dari tempat yang sama, padahal justru
merekalah yang paling beragam asalnya. Pertanyaan "saluran mana yang layak
dibayar" tidak bisa dijawab sama sekali.

Sekarang pilihannya: **Referensi · Glints · Jobstreet · Pintarnya · LinkedIn ·
Lainnya**. Kalau "Lainnya" dipilih, ada kotak isian yang **wajib** — "Lainnya"
tanpa menyebutkan apa tidak lebih berguna daripada tidak diisi sama sekali.

**Email tidak ada di daftar**, dan itu disengaja: ia ditetapkan sendiri saat
lamarannya ditarik dari mailbox. Kalau boleh dipilih, lamaran ketikan bisa
tercatat "dari email" padahal tidak ada satu pun pesan yang pernah ditarik.

Sumbernya terbaca di jendela **Rincian lamaran** — bukan sebagai kolom tabel,
karena pertanyaannya dibaca sesekali sambil menelusuri satu orang, bukan sambil
memindai daftar.

**Butuh migrasi database** (`20260831160000_sumber_lamaran`): menambah lima nilai
enum dan satu kolom keterangan. Hanya menambah — tidak menghapus apa pun, dan
baris lama tetap utuh.

---

## 31 Agustus 2026

### Kandidat bisa dimasukkan langsung di tahap psikotes

Untuk kandidat yang sudah diproses di **luar** aplikasi — dari rekomendasi, CV
sudah dibaca, kadang sudah diwawancara awal. Sebelum ini bisa, tapi lewat tiga
tombol di tiga tempat (Catat lamaran → Tandai lolos CV → Kirim link tes); tiga
tombol berturut-turut untuk satu pekerjaan utuh adalah tiga kesempatan untuk lupa
di tengah jalan.

Sekarang satu kotak di tab **"Ketik manual"** pada jendela Input lamaran:

| Masuk di tahap | Yang dijalankan |
|---|---|
| Belum screening | catat lamaran |
| Lolos CV | catat lamaran → tandai lolos CV |
| **Psikotes** | catat lamaran → tandai lolos CV → buat & kirim link tes |

Berhenti di psikotes atas keputusan HRD. Tahap sesudahnya (interview, offering)
menempel pada sesi tes, jadi menaruh orang di sana menuntut sesi tes bisa berdiri
tanpa tes — pekerjaan tersendiri, dikerjakan kalau memang dibutuhkan.

**Yang perlu diketahui HRD:**

- **Lowongan wajib dipilih untuk tahap Psikotes** — paket tesnya dibaca dari
  sana, dan isinya disebutkan di layar sebelum tombolnya ditekan.
- **Tanggal masuk proses wajib diisi** untuk dua tahap yang bukan awal. Kalau
  dikosongkan, aplikasi memakai hari ini dan lama prosesnya jadi salah.
- **Email tetap wajib.** Jangan mengarang alamat palsu: surat penolakan nanti
  berangkat ke alamat yang tidak ada, atau ke orang lain yang memilikinya.
- **Link tesnya bisa lewat email atau WhatsApp**, seperti tombol "Kirim link
  tes". Lewat WhatsApp aplikasi tidak mengirim apa pun — tidak ada catatan
  terkirim/gagal.
- **Kalau namanya sudah pernah tercatat**, ada tombol **"Pakai lamaran ini"**.
  Pakai itu — kandidat rekomendasi sering sudah pernah melamar lewat email
  berbulan-bulan lalu, dan membuat baris baru berarti satu orang jadi dua data di
  dua tab berbeda.
- **Ada penanda di catatannya**: "Dimasukkan langsung di tahap … — tahap
  sebelumnya diproses di luar aplikasi sejak …". Jangan dihapus; itu satu-satunya
  jawaban atas pertanyaan "kok orang ini tidak punya jejak screening".

**Aturan yang wajib dijaga:** pilihan tahapnya **perintah, bukan nilai yang
disimpan** — tidak ada kolom "tahap sekarang" di mana pun, dan jangan
menambahkannya. Rinciannya beserta alasannya di `CLAUDE.md`, bagian "Memasukkan
kandidat DI TAHAP TERTENTU"; aturannya di `src/lib/masuk-tahap.ts`, diuji
`npm run cek:masuk` (41 pemeriksaan).

### Dua langkah dipindahkan ke `src/lib/lamaran-aksi.ts`

`tandaiLolosCv()` dan `terbitkanLinkTes()` keluar dari `switch` pada route
lamaran, karena pemanggilnya jadi dua. **Tanpa perubahan perilaku.** Satu
tambahan: `AksiLamaranError` membawa kode statusnya sendiri, supaya "sudah pernah
dibuatkan link" tetap 409 dan tidak jatuh jadi 400.

### Satu kalimat di `CLAUDE.md` yang sudah tidak benar, diperbaiki

Berkas itu masih menulis bahwa tombol "Buat link tes" **dihilangkan** dari tab
Lolos CV. Tombolnya kembali 29 Agustus 2026 — larangan lamanya hilang karena
naskah jadi opsional dan form kandidat pindah ke belakang.

---

## 29 Agustus 2026

*Entri ini ditambahkan 15 Oktober 2026 dari riwayat git — pada harinya ia tidak
tercatat di sini, sehingga beberapa dokumen terus menyebut "lima belas tab".*

### Urutan corong berubah, dan tab Progress rekrutmen tinggal SEBELAS

Keputusan HRD (`bf2cf22`, `7222216`):

```
dulu : lolos CV -> form screening -> psikotes -> interview
kini : lolos CV -> PSIKOTES -> TES TEKNIS -> interview (+ form kandidat)
```

- **Delapan tab perjalanan** berjajar — Belum screening · Lolos CV · Psikotes ·
  Tes teknis · Interview & form · Hasil interview · Offering · Bergabung — dan
  **tiga tab tertutup** di belakang satu tombol: Cadangan · Mengundurkan diri ·
  Tidak lolos. Disembunyikan, bukan dihapus: setiap lamaran tetap tepat satu tab.
- **Tab Tunda dilebur ke Cadangan.** Tombol Tunda tetap di Belum screening; yang
  berubah cuma ke mana orangnya pergi. "Buat link tes" tidak muncul untuk yang
  ditunda — belum ada lowongan yang ditetapkan untuknya.
- Penanda "menunggu dikerjakan" pindah dari tab ke **barisnya** (`keadaanBaris`).
- Daftar lamaran jadi **tabel** dengan lebar kolom dikunci; kolom Status satu
  lencana; tindakan jadi satu menu; tiga tombol Input lamaran jadi satu jendela
  bertab.

### Tiga tautan yang berangkat terpisah

`35e3cda`, `10554e0`. Psikotes setelah lolos CV, ujian tulis setelah lolos
psikotes, dan form kandidat **bersama undangan interview** — kolom baru
`screening_submissions.jenis` (`FORM`/`UJIAN`), migrasi
`20260829120000_jenis_tautan`. Link psikotes dan tautan ujian **boleh lewat
WhatsApp** (per orang); massal hanya lewat email. Tautan bisa dibuka kembali
tanpa menerbitkan yang baru, dan masa berlakunya bebas 1–90 hari. Rinciannya di
`CLAUDE.md` "Tiga tautan yang berangkat terpisah".

---

## 28 Agustus 2026

### Kraepelin: aba-aba berupa kata "pindah" yang diucapkan, layar tidak lagi menghitungnya

Empat penyesuaian atas layar pengerjaan, semuanya keputusan HRD sore hari ini —
menggantikan bentuk yang dipasang pagi tadi.

- **Aba-abanya kata "PINDAH" yang diucapkan.** Persis seperti tes manual:
  pengawas mengucapkannya, dan peserta tidak melihat stopwatch siapa pun. Kata,
  bukan nada — nada perlu dihafal artinya lebih dulu, dan yang salah
  menghafalnya menekan pada waktu yang salah selama delapan menit penuh.

  **Rekaman HRD dipakai kalau ada.** Taruh berkasnya di
  **`public/suara/pindah.mp3`** — begitu ada, itulah yang terdengar. Isinya satu
  kata "pindah", dan harus **pendek, di bawah satu detik**: aba-abanya datang
  tiap 15 detik, dan rekaman panjang masih terdengar saat kandidat sudah kembali
  mengerjakan soal.

  Kalau berkasnya belum ada, aplikasi memakai pengucap bawaan peramban. Cadangan
  itu sengaja dipertahankan: tes yang berjalan tanpa satu aba-aba pun jauh lebih
  buruk daripada tes beraksen aneh — kandidat tidak akan menekan PINDAH sama
  sekali, lalu nilainya turun karena hal yang bukan salahnya. Suara yang
  tersimpan di perangkat diutamakan, karena sebagian peramban mengambil suaranya
  dari server pembuatnya.

  **Petunjuk tesnya sekarang meminta kandidat menyalakan suara lebih dulu.**
  Kalau peramban menahan suaranya, tombol **"Aktifkan suara aba-aba"** muncul —
  bukan diam-diam diganti tulisan. Kandidat yang tidak mendengar apa pun tanpa
  diberi tahu akan menekan menurut tebakannya sendiri, lalu nilainya turun
  karena hal yang tidak pernah diberitahukan kepadanya.

- **Layar tidak mengatakan apa pun soal perpindahan.** Hitungan mundur,
  penghitung "sudah N dari 31 kali", kabar "soal 24 dilewati", dan nomor bagian
  di kepala halaman — keempatnya dihapus. Nomor bagian ikut karena ia cara lain
  mengatakan hal yang sama: "bagian 8" berarti sudah tujuh kali menekan.

  Semuanya memberi kandidat cara memeriksa apakah penekanannya "masuk", lalu
  perhatiannya berpindah ke situ setiap 15 detik — padahal yang diukur tes ini
  adalah apa yang dikerjakannya di antara aba-aba. Yang tinggal di kepala
  halaman cuma nomor soal dan sisa waktu tes.

- **Tombol PINDAH pindah ke samping angka 9, satu deret dengan 0–9**, dan
  **pintasan spasi dibuang** — PINDAH hanya lewat tombolnya. Sebelumnya ia
  tombol besar yang terpisah jauh di bawah. Tombol yang berdiri sendiri di
  tempat yang tidak mungkin salah tekan membuat perpindahan jadi gerakan yang
  berbeda sama sekali dari menjawab, dan spasi lebih jauh lagi — padahal yang
  diukur tes ini justru ketelitian memilih di antara pilihan yang berdempetan.
  Angka 0–9 tetap bisa ditekan lewat papan ketik untuk menjawab.

- **Sorotan jawaban tidak lagi tertinggal saat soal berganti.** Dua sebabnya
  diperbaiki sekaligus: sorotan sekarang terikat pada nomor soalnya, dan latar
  hijau yang muncul saat tetikus berada di atas tombol dibuang — pada tetikus
  yang diam di tempat, tombol yang barusan ditekan tetap tersorot walau soalnya
  sudah berganti.

Perlu dijalankan: `npm run db:seed` (petunjuk tesnya berubah — yang lama
menjanjikan hitungan mundur yang sudah tidak ada).

### Kraepelin: tombol PINDAH ditekan kandidat, dan soalnya diacak per orang

Dua perubahan sekaligus pada Kraepelin bentuk kotak, keduanya keputusan HRD
28 Agustus 2026.

**1 · Perpindahan jadi MANUAL.** Sebelumnya sistem memindahkan sendiri tiap 15
detik. Sekarang aba-abanya tetap dari mesin, tapi yang menekan kandidat —
persis seperti tes manual, tempat pengawas mengucapkan "pindah" dan peserta
memindahkan penanya sendiri.

Di layar kandidat: hitungan mundur ke aba-aba berikutnya, tulisan **"TEKAN
PINDAH SEKARANG"** saat waktunya tiba, tombol PINDAH besar terpisah dari
deretan angka (bisa juga spasi), dan penghitung **"sudah N dari 31 kali"**
beserta penanda kalau tertinggal.

Hitungan mundurnya sengaja **ditampilkan** — kebalikan dari rancangan
18 Agustus yang menyembunyikannya. Kalau kandidat harus menekan sendiri, ia
harus tahu kapan; menyembunyikannya berarti meminta orang menebak waktu lalu
menghukumnya karena tebakannya meleset.

**2 · Selisih pindah ikut menentukan nilai.** Sasarannya 31 kali. Kurang
maupun lebih sama-sama dihitung sebagai jawaban salah:

| Jumlah pindah | Jumlah benar | Jumlah salah |
|---|---|---|
| tepat 31 | apa adanya | apa adanya |
| **kurang** dari 31 | dikurangi sebanyak kekurangannya | ditambah sebanyak itu |
| **lebih** dari 31 | tidak dikurangi | ditambah sebanyak kelebihannya |

Contoh yang diminta HRD: kandidat menjawab seluruh 130 soal dengan benar tanpa
menekan pindah sama sekali → **Kecepatan tetap berhenti di 99**, dan 31 jadi
jawaban salah. Batas 99 terjaga persis seperti orang yang menekan 31 kali.

Kekurangan mengurangi jumlah benar karena soal yang terjawab akibat tidak
menekan pindah memang tidak pernah jadi haknya. Kelebihan tidak: soal yang bisa
dijawab sudah berkurang dengan sendirinya, jadi menguranginya lagi berarti
menghukum dua kali. *Pembagian arah itu bacaan kami atas instruksi HRD —
kalau kelebihan juga harus mengurangi jumlah benar, sebutkan; yang diubah satu
baris.*

**3 · Tiap kandidat mendapat kotak angkanya sendiri.** Sebelumnya semua orang
mengerjakan 130 kotak yang sama persis — jawabannya bisa dihafal dan diedarkan,
tanpa satu pun tanda saat itu terjadi.

Yang disimpan cuma **satu angka benih** per kandidat, bukan 130 baris soal.
Kotaknya disusun ulang dari benih itu setiap kali dibutuhkan. Menyusun 130
kotak makan **1 milidetik** — jadi tidak, ini tidak membebani sistem sama
sekali.

Kuncinya tetap **tidak pernah disimpan**: sistem menjumlahkan dua angka
bergaris bawah lalu mengambil satuannya, dihitung ulang dari kotaknya setiap
kali menilai. Itu sudah begitu sejak awal dan tidak berubah.

**Halaman hasil HRD ikut menyesuaikan.** Kalau nilainya terkoreksi, kartunya
menyebut angka yang benar-benar dinilai ("99 jawaban benar dari 130, dikoreksi
jumlah pindah") beserta kotak keterangan yang menyebut berapa kali PINDAH
ditekan. Angka mentahnya tetap terbaca di tabel bawah — yang turun bukan
hitungannya, melainkan jumlah pindahnya.

**Yang wajib dijaga:**

- **Ini formula v2; v1 ditinggalkan, tidak dihapus.** Hasil yang pernah
  dihitung dengan v1 harus tetap bisa dihitung ulang persis sama —
  `verify:kraepelin-grid` menguncinya, termasuk bahwa angka pembanding di
  rincian v1 tidak ikut berubah artinya.
- **Tiga angka yang saling mengikat tetap 130 soal · 8 menit · 15 detik.**
  Yang menjaga batas 99 sekarang bukan mesin melainkan koreksi di engine.
- **Benihnya tidak pernah dikirim ke browser** — yang dikirim kotak yang sudah
  jadi. Benih yang bocor lebih awal memungkinkan seluruh 130 jawaban dihitung
  di muka.
- **Penyusun kotaknya satu**, dipakai layar kandidat, engine penilaian, dan
  skrip pembangkit berkas soal. Kalau ada yang menyusun sendiri, kandidat
  mengerjakan kotak yang berbeda dari yang dinilai — tanpa satu pun error.

Perlu dijalankan setelah menarik perubahan ini: `npm run db:seed` (memperbarui
petunjuk tes & versi formula — petunjuk lama menjanjikan perpindahan otomatis
yang tidak akan pernah datang).

`npm run verify:kraepelin-grid` naik dari 116 jadi **153** pemeriksaan.

### Naskah ketentuan jadi opsional — form tetap terkirim tanpanya

Sebelum ini naskah adalah **satu-satunya** hal yang bisa menghalangi tautan
screening terbit. Lowongan yang belum memilih naskah, atau yang naskahnya masih
draf, tidak bisa mengirim form ke siapa pun. Sekarang bisa.

| Keadaan | Dulu | Sekarang |
|---|---|---|
| Lowongan tanpa naskah | tautan **ditolak** | **terbit**, tanpa halaman perjanjian |
| Naskah dipilih tapi masih draf | tautan **ditolak** | **terbit**, naskahnya dilewati + disebut namanya |
| Lamaran tanpa lowongan, pustaka punya >1 naskah | tautan **ditolak** | **terbit**, tanpa naskah |

Yang diterima kandidat pada tautan tanpa naskah: langsung isian datanya dan
formnya. Tidak ada halaman perjanjian, tidak ada centangan persetujuan, dan
tombol kirimnya berbunyi **"Kirim jawaban"** — bukan "Saya setuju".

**Aturan barunya satu kalimat: tidak memilih naskah itu SAH, memilih naskah yang
belum terbit tetap diperingatkan.** Yang pertama keputusan; yang kedua pekerjaan
setengah jadi — seseorang bermaksud mengirimkan naskah itu dan naskahnya tidak
akan sampai. Semua peringatan di layar mengikuti pembagian ini:

- Kartu lowongan: **"Naskah: tidak dipakai"**, kotak abu — bukan amber, bukan ⚠.
- Tab Pemetaan: angka ambernya sekarang menghitung lowongan yang naskahnya
  **belum terbit**, bukan yang tidak punya naskah.
- Halaman Dokumen & Form: peringatan "belum ada naskah yang terbit" **dihapus**
  (sudah tidak benar), diganti peringatan naskah-belum-terbit.
- Panel WhatsApp: **tidak lagi terkunci**. Sebelumnya seluruh isinya diganti
  peringatan, jadi tautan screening tidak bisa dikirim sama sekali sampai ada
  naskah.

**Pesan WhatsApp dan surat emailnya ikut menyesuaikan.** Kalimat "membaca
perjanjian awal kerja" dibuang kalau tautannya memang tanpa naskah, dan perihal
suratnya jadi "Form Screening — Infarm". Menjanjikan dokumen yang tidak ada di
dalam tautan membuat orang mencari-carinya, lalu mengira tautannya rusak.

**Yang berubah artinya, dan harus diingat:** pada tautan tanpa naskah,
`status = SETUJU` berarti **"mengirim jawabannya"**, bukan "menyetujui sesuatu".
Tidak ada dokumen yang disetujui, jadi `naskah_hash` juga kosong. Jendela Tinjau
jawaban menuliskannya apa adanya — **"Perjanjian awal: tidak ada"** — bukan
menghilangkan barisnya, karena pertanyaan "orang ini menyetujui apa" tetap
datang berbulan-bulan kemudian dan jawabannya harus bisa dibaca.

### Bug lama: tombol "tidak bersedia" di halaman kandidat tanpa tulisan

Ditemukan sambil mengerjakan yang di atas. `labelTolak` disimpan HRD, dibekukan
saat tautan diterbitkan, lalu **tidak pernah digambar** — yang tampil di halaman
kandidat cuma garis bawah tanpa satu huruf pun. Tidak ada error; yang
menemukannya kandidat yang mencari cara menyatakan tidak bersedia.

Sudah diperbaiki. Tulisannya diambil dari naskah yang dibekukan, sama seperti
tombol setuju.

`npm run cek:whatsapp` naik dari 43 jadi **50** pemeriksaan.

---

## 27 Agustus 2026

### Ujian tulis: pustaka keempat, dikirim bersama form screening

HRD sekarang bisa menyusun **ujian tulis** untuk lowongan tertentu. Tab
**Ujian tulis** di halaman Dokumen & Form, jadi sub-tabnya empat: Naskah
ketentuan · Formulir screening · **Ujian tulis** · Pemetaan lowongan.

Bedanya dari form screening, dan cuma inilah bedanya:

| | Form screening | Ujian tulis |
|---|---|---|
| Bentuk jawaban | tiga belas bentuk | **empat**: teks panjang, teks singkat, tautan, judul bagian |
| Jenis form | wajib | **tidak ada** — ujian tidak berjenis |
| Kotak di Pemetaan | nomor 2 | nomor 3, terpisah |
| Saat ditinjau | bidang kiri | **bidang kanan sendiri** |

Kandidat menulis jawabannya sendiri; tidak ada pilihan yang tinggal dicentang,
dan **tidak ada nilai apa pun yang dihitung aplikasi** — jawabannya dibaca orang.

**Tetap SATU tautan untuk kandidat.** Ujian ikut di tautan screening yang sama,
di bagian paling bawah, dengan kepala bagian yang menyebut bahwa itu ujian.
Bukan tautan kedua: satu orang yang memegang dua tautan berarti satu di
antaranya pasti ada yang lupa dibuka.

**Ujian bersifat tambahan.** Lowongan yang tidak memasangnya tetap berjalan
seperti biasa, dan kandidatnya tercatat **"tidak diberi ujian tulis"** —
ditulis apa adanya di layar, bukan dibiarkan kosong. Baris kosong tidak bisa
membedakan "tidak diuji" dari "ujiannya belum termuat".

Membacanya, dua tempat:

- **Tinjau jawaban** di tab "Form masuk" — jendelanya kini **dua bidang**: kiri
  naskah + jawaban form, kanan jawaban ujiannya saja, masing-masing bergulir
  sendiri. Kalau kandidatnya tidak diuji, satu bidang penuh seperti sebelumnya.
- **Jendela hasil psikotes** di tab "Tes selesai" — tab **Ujian tulis**, tepat
  setelah "Hasil form" dan sebelum DISC.

Kenapa dibelah dua, bukan disambung di bawah form: jawaban ujian adalah
karangan panjang yang dibaca kata per kata, sedangkan jawaban form dibaca sambil
dilewati. Di ekor daftar yang sama, membacanya berarti menggulir melewati
seratus tiga puluh kartu lebih dulu — setiap kali, untuk setiap orang.

**Yang wajib dijaga:**

- **Ujian memakai TABEL YANG SAMA dengan form** (`screening_forms`), dibedakan
  satu kolom `ujian`. Bentuk datanya memang sama persis; tabel kedua berarti
  mesin versi kedua, jalur pembekuan kedua, dan pemeriksa jawaban kedua — dan
  yang kedua pasti menyimpang dari yang pertama, tanpa memunculkan error.
- **`ujian` kolom skema, BUKAN salah satu jenis form.** Tiga layar bercabang
  padanya; kalau ia baris data yang bisa diganti nama atau dihapus HRD, ketiga
  percabangan itu berhenti bekerja diam-diam.
- **Tidak bisa diubah setelah dibuat.** Form yang berubah jadi ujian berpindah
  tab dan berpindah kotak pemetaan sendiri, dan lowongan yang memilihnya di
  kotak lama tidak punya cara menyebutkan ke mana perginya. Karena itu
  `simpanDrafForm()` membaca kolomnya dari barisnya sendiri, tidak dari
  pemanggil.
- **Nomor soal tetap MENYELURUH** — satu deret untuk seluruh tautan, walau di
  layar tinjauan ia berdiri di bidang yang terpisah. Nomor yang diulang dari 1
  di bidang kanan membuat "pertanyaan 3 belum dijawab" menunjuk dua kotak.
- **`ujianIds` yang tidak disebut = jangan disentuh**, bukan "kosongkan".
  Paketnya ditulis ulang seluruhnya, jadi pemanggil lama akan menghapus ujian
  lowongan itu setiap kali menyimpan naskah — dan yang ketahuan belakangan
  adalah kandidat yang menerima tautan tanpa ujian di dalamnya.
- **Salah kotak ditolak di server**, bukan cuma tidak ditawarkan di layar.

Ikutannya, satu bug lama yang ikut terbetulkan: batas jumlah pertanyaan di
route penyimpanan form masih tertulis **40** sementara aturannya sudah **250**
sejak pagi ini. Form 130 pertanyaan ditolak di batas sistem — jauh sebelum
aturan yang sebenarnya sempat membacanya — dan pesannya cuma "Data tidak valid."

`npm run cek:screening` naik dari 167 jadi **192** pemeriksaan.

### Jendela hasil psikotes: lebar, berfilter, lengkap dengan grafiknya

Bentuk pertamanya (lihat di bawah) cuma menampilkan beberapa angka per test lalu
menautkan **"Lihat rincian"** — dan tautan itu membawa HRD keluar lagi, persis
masalah yang hendak dihilangkan.

Sekarang:

- **Jendelanya lebar**, jarak tepinya tipis. Radar Belbin dan PAPI serta tiga
  grafik DISC yang bersebelahan butuh lebar; terjepit, yang hilang justru bentuk
  sebarannya.
- **Ada bilah filter di atasnya**: **Hasil form · DISC · Belbin · PAPI ·
  CFIT · Kraepelin**. Daftarnya mengikuti test yang benar-benar ada di sesi itu,
  jadi lowongan dengan paket berbeda menampilkan tab yang berbeda pula.
- **Tiap tab berisi rincian penuh beserta grafiknya** — sama persis dengan
  halaman hasil, karena keduanya sekarang digambar satu komponen yang sama.
- **Tab pertama "Hasil form"**: jawaban screening yang orang itu tulis di awal,
  beserta naskah yang disetujuinya. Dibaca dulu sebelum angkanya.
- Tab yang hasilnya belum bisa dibaca ditandai **titik amber**, supaya
  ketahuan sebelum tombol keputusan ditekan.

**Tidak ada lagi satu pun tautan keluar dari jendela ini.** Seluruh peninjauan
selesai di tempat.

Yang **masih** menautkan ke halaman sesi: baris di tab Hasil interview,
Offering, dan Form offering — ketiganya belum punya jendelanya sendiri.

### Meninjau hasil psikotes tidak lagi membawa keluar dari daftar

Tombol **Tinjau hasil** di tab "Tes selesai" dulu membuka halaman sesi
kandidat — HRD keluar dari daftar, dan sesudah memutuskan satu orang harus
mencari yang berikutnya dari awal.

Sekarang jendela mengambang: hasil **tiap psikotesnya** berjajar (IQ CFIT,
Kecepatan & Ketelitian Kraepelin, profil DISC, peran Belbin, faktor tertinggi &
terendah PAPI), lalu **tiga tombol keputusan** — Tidak lolos · Cadangan ·
Lolos, lanjut interview.

Angkanya **dibaca apa adanya** dari hasil yang sudah dihitung; tidak ada satu
pun perhitungan di jendela itu. Kalau angkanya belum ada, disebutkan **kenapa**
— belum dikerjakan, belum dihitung, atau perhitungannya gagal — bukan
ditampilkan sebagai nol.

Yang memilih **Lolos** langsung pindah ke tab **Penjadwalan**, dan kabarnya
menyebutkan itu. Yang **Tidak lolos** tetap mengirim surat penolakan, dan
alasannya wajib diisi.

Lembar hasil lengkapnya **tetap ada** — tautannya di bawah jendela, dan tiap
test menautkan rinciannya sendiri.

### Menjadwalkan interview langsung dari tab Penjadwalan

Jendela kedua, di tab "Penjadwalan": waktu, lama, tempat atau tautan rapat, nama
pewawancara, email pewawancara yang ikut diundang, dan pesan untuk kandidat.

Bisa **simpan tanpa kirim** — berguna saat waktunya masih mungkin bergeser;
undangan yang sebentar lagi ditarik lagi lebih buruk daripada belum ada
undangan. Kalau jadwalnya tersimpan tapi undangannya gagal terkirim, kabarnya
**mengatakan itu** dan meminta HRD mengabari sendiri.

Panel di halaman sesi tetap ada untuk menyunting jadwal yang sudah berjalan dan
mencatat hasil interviewnya.

### Bentuk jawaban baru + judul bagian, untuk form kandidat yang panjang

Form kandidat Infarm yang sebenarnya berisi sekitar **130 pertanyaan dalam
sebelas bagian**, dan delapan bentuk jawaban yang ada tidak cukup.

**Lima bentuk baru:**

| Bentuk | Untuk |
|---|---|
| Rupiah | "Jumlah Gaji Terakhir" — layar merapikannya jadi Rp 15.000.000 |
| Rentang rupiah | "Ekspektasi Gaji" — dua kotak, dari dan sampai |
| Alamat email | |
| Nomor HP / WhatsApp | diperiksa aturan yang sama seperti tombol WhatsApp |
| **Judul bagian** | "A. Data Pribadi" — bukan pertanyaan |

Yang tersimpan untuk rupiah adalah **angka bulatnya**, bukan seperti diketik:
`15.000.000` dan `15000000` untuk jumlah yang sama harus tersimpan sama, kalau
tidak keduanya tidak bisa dibandingkan lagi. Singkatan seperti `15jt` **tidak
ditebak** — yang bisa ditebak jadi 15 juta juga bisa ditebak jadi 15.

Rentang yang terbalik **ditolak, bukan ditukar diam-diam**: kandidat yang keliru
mengisi tidak akan pernah tahu jawabannya berubah.

**Judul bagian tidak menyimpan jawaban, tidak pernah wajib, dan tidak ikut
dinomori.** Batas jumlah pertanyaan dinaikkan 40 → 250.

**Pertanyaan kembar sekarang diperiksa per bagian.** "Nama perusahaan" pada
Riwayat Pekerjaan A, B, dan C bukan salah salin — itu memang tiga pekerjaan.

### Menyusun form panjang jadi jauh lebih cepat

- **"Tempel banyak pertanyaan sekaligus"** di bawah daftar pertanyaan: satu
  baris jadi satu pertanyaan, baris berawalan `#` jadi judul bagian. 130
  pertanyaan bisa ditempel sekali dari dokumen HRD.
- **Tombol duplikat (⧉)** di tiap baris. Pada baris judul ia menyalin **seluruh
  bagian beserta isinya** — untuk Riwayat Pekerjaan A/B/C dan Training 1–4.

Bentuk jawabannya **tidak ditebak** dari bunyi pertanyaan: semua baris yang
ditempel memakai satu bentuk yang dipilih di muka, lalu dibetulkan per baris.

**Yang belum ada, dan terlihat di form contoh HRD:** kelompok berulang yang
kandidat sendiri menambah barisnya, tombol "sama seperti KTP" pada alamat,
"Jika Ya, sebutkan…" yang muncul mengikuti jawaban, dan satu pertanyaan berisi
beberapa kotak ("Identitas Ayah": nama, usia, pendidikan, pekerjaan). Keempatnya
menuntut perubahan bentuk data pertanyaan, bukan satu nilai enum baru.

### Jendela mengambang tembus pandang — diperbaiki

Isi jendela tergambar langsung di atas lapisan gelap yang buram: tulisannya
nyaris tidak terbaca, dan tombol bergaris tepi berhenti kelihatan seperti
tombol.

Sebabnya `Modal.tsx` tidak menyediakan kartu putih apa pun — tiap pemakai harus
menyusunnya sendiri, dan **lima lupa**: Tinjau jawaban, Tandai lolos CV, Kirim
link tes, Buka kembali sesi, dan Kirim form lewat email. Semuanya di halaman
Progress rekrutmen. Tidak ada error yang muncul.

Kartu putihnya sekarang di `Modal` sendiri, dan yang punya kartu ganda sudah
dilepaskan. **Jangan mengembalikannya ke isinya** — bentuk yang ditulis ulang
di tiap pemakai cepat atau lambat ada satu yang tertinggal, dan yang tertinggal
itu tidak gagal, ia cuma tidak terbaca.

### Jendela Tinjau jawaban disusun ulang

Mengikuti `ui-reference`. Yang berubah bagi HRD:

- **Kepala dan tombol keputusan tidak lagi ikut bergulir.** Pada jawaban
  panjang, tombolnya dulu terdorong ke bawah dan terbaca seperti belum bisa
  ditekan.
- **Ada tombol silang.** Esc dan latar gelap memang sudah menutup, tapi
  keduanya tidak terlihat.
- **Naskah perjanjian yang disetujui bisa dibaca di situ**, beserta tulisan
  tombol yang benar-benar ditekan kandidat. Sebelumnya hanya tertulis "naskah
  versi 1" — pertanyaan *"orang ini menyetujui apa"* tidak bisa dijawab layar
  mana pun.
- **Jawaban berupa kartu, bukan tabel dua kolom**, dan tiap pertanyaan disebut
  berasal dari form yang mana. Penomorannya tetap menyeluruh.
- **Ketiga tombol keputusan berlatar penuh** — merah, biru, hijau.

Tiga hal di mockup sengaja tidak diambil: isian bawaan karangan
("Rp 10.000.000", "Ya"), empat pertanyaan tetap yang belum tentu ditanyakan
formnya, dan `window.confirm` sebelum "Tidak lolos". Alasannya di `CLAUDE.md`.

### Halaman screening kandidat GAGAL DIBUKA — diperbaiki

Kandidat yang mengeklik tautan screening mendapat layar putih:
*"Application error: a server-side exception has occurred."* Sejak kapan tidak
diketahui pasti, tetapi sejak **24 Agustus** — saat jenis form dipindah jadi
tabel tersendiri.

Sebabnya satu baris: `screening-link.ts` masih meminta kolom `jenis` pada form,
padahal kolom itu sudah tidak ada lagi (yang tersisa `jenisId` + relasi
`jenisRef`). Prisma menolak kuerinya, dan halamannya gagal sebelum sempat
menampilkan apa pun.

**Ikut rusak, dan belum sempat ketahuan:** jendela **Tinjau jawaban** di tab
"Form masuk" memakai kueri yang sama.

**Kenapa lolos dari `npm run typecheck`** — dan ini yang lebih penting daripada
kesalahannya sendiri: objek `select` yang ditulis sebagai variabel tersendiri
**tidak diperiksa** TypeScript saat diserahkan ke Prisma. Pemeriksaan kolom
berlebih hanya berlaku untuk objek yang ditulis langsung di tempatnya. Jadi
kolom yang sudah dihapus dari skema tetap lolos seluruh pemeriksa, dan gagalnya
baru muncul di layar orang yang sedang dinilai.

Keempat objek `select` seperti itu di `screening-link.ts` dan
`screening-store.ts` sekarang memakai **`satisfies Prisma.…Select`**. Diuji:
menyisipkan kembali kolom `jenis` sekarang membuat `typecheck` gagal beserta
sarannya (*"Did you mean to write 'jenisId'?"*). Sebelumnya lolos tanpa suara.

### Nomor WhatsApp diisi HRD saat menandai lolos CV

Jendela **Tandai lolos CV** sekarang punya kotak **Nomor WhatsApp**, di samping
jenjang jabatan dan posisi.

Sebabnya: nomor pada lamaran email sering tidak terbaca sama sekali —
pengirimnya menaruhnya di badan surat, di lampiran, atau memang tidak
mencantumkannya. Sebelum ini satu-satunya jalan adalah menyalinnya tangan ke
WhatsApp, dan itu cara paling mudah mengirim tautan ke orang yang salah.

Ditanyakan **di sini** karena sumbernya sama dengan lowongannya: CV yang baru
saja dibaca HRD.

- **Boleh kosong.** Tanpa nomor, tautannya tetap bisa diterbitkan lalu dikirim
  lewat email.
- **Bentuk yang meragukan tidak menghalangi penyimpanan.** Yang menilai
  `bacaNomor()` — pemeriksa yang sama dengan tombol WhatsApp — dan hasilnya
  tampil di bawah kotaknya sebagai keterangan, bukan penolakan. Nomor aneh yang
  tersimpan masih bisa diperbaiki orang; nomor yang ditolak kotak isian hilang.
- **Terisi dari yang sudah tercatat**, bukan dikosongkan — kalau kosong, HRD
  yang cuma membetulkan lowongannya akan menghapus nomor yang sudah benar.

### Petunjuk "kirim lewat email" tidak lagi menyesatkan

Panel WhatsApp berbunyi *"salin tautan lalu kirim lewat email"* saat nomornya
tidak terpakai. Itu sudah keliru sejak **22 Agustus**, ketika pengiriman tautan
lewat email masuk: menyalinnya tangan berarti mengerjakan sendiri hal yang sudah
bisa dikerjakan aplikasi — **dan yang dikirim tangan tidak tercatat** di "Surat
belum terkirim" kalau gagal.

Sekarang petunjuknya menyebut jalur yang benar-benar ada: centang barisnya, lalu
**"Kirim form screening lewat email…"**.

---

## 26 Agustus 2026

### Pemetaan lowongan pindah ke halaman Dokumen & Form

Memilih **naskah**, **form screening**, dan **paket tes** untuk satu lowongan
sekarang dikerjakan di halaman **Dokumen & Form**, tab baru **“Pemetaan
lowongan”** — bukan lagi lewat tombol *Rinci* di halaman Lowongan.

Alasannya satu: memilih dari pustaka menuntut pustakanya ada di layar yang sama.
Menyusun naskah lalu memasangkannya ke lowongan adalah satu pekerjaan yang utuh,
dan memotongnya jadi dua halaman berarti bagian keduanya sering terlupakan —
naskah terbit, tapi tidak ada satu lowongan pun yang memakainya, dan tidak ada
error yang muncul saat itu terjadi.

Bentuknya mengikuti `ui-reference`: pilih lowongan lewat chip di kiri, tiga
bagian bernomor (naskah → form → tes) di bawahnya, dan **ringkasan “yang
diterima pelamar”** yang ikut menggulir di kanan.

Yang berubah bagi pemakainya:

| | Sebelum | Sekarang |
|---|---|---|
| Memilih naskah, form, tes | Lowongan → Rinci | **Dokumen & Form → Pemetaan lowongan** |
| Menambah & merinci lowongan | Lowongan | Lowongan — tidak berubah |
| Melihat pemetaan yang berlaku | Lowongan | **keduanya** — di Lowongan baca-saja |

**Halaman Lowongan tetap menampilkan hasilnya.** Kolom “Paket tes” diganti
“Dokumen & tes”, berisi naskah + form + tes yang terpasang beserta tanda ⚠ dan
tautan ke tab barunya. “Lowongan ini sudah siap dikirimi pelamar atau belum”
adalah pertanyaan yang dibaca sambil memandang daftar lowongan, bukan sambil
menyusun naskah.

Aturan yang dijaga di layar barunya:

- **Draf disimpan per lowongan.** Berpindah chip tidak membuang pilihan yang
  belum disimpan; yang punya perubahan ditandai `•`.
- **Lowongan yang sudah ditutup ikut ditampilkan** — pertanyaan “waktu itu dia
  menerima form yang mana” datang justru sesudahnya.
- **Angka pada tab berubah amber** kalau ada lowongan yang masih dibuka tapi
  belum memilih naskah, karena tautan screening lowongan itu akan ditolak.
- **Tidak ada API baru.** Disimpan lewat route lowongan yang sudah ada, dua
  permintaan berurutan, supaya paket tes yang ditolak tidak ikut membuang
  pilihan naskah yang sudah benar.

Ini menjawab pertanyaan terbuka nomor 1 pada `rencana-tampilan.md` (Tahap 3c).

### Bilah sub-tab bergaris bawah

Tampilan halaman Dokumen & Form disamakan dengan `ui-reference/`:

- **Sub-tabnya bergaris bawah**, bukan tombol berlatar penuh — tinggi bilahnya
  separuh, dan tabnya digulir mendatar alih-alih membungkus jadi beberapa baris.
  Komponennya baru dan **dipakai bersama**, `src/app/hrd/_ui/Tab.tsx`, supaya
  halaman lain tidak menulis ulang bentuknya sendiri-sendiri.
- **Judul halaman boleh membawa lencana** — "Dokumen & Form · penyiapan".
  Menyebut peran halamannya, bukan mengulang judulnya.
- **Tab Pemetaan lowongan memakai kepadatan mockup**: kartu putih, label huruf
  besar 10px, isi `text-xs`, dan kartu ringkasan **hijau tua** di kanan yang
  ikut menggulir.

Tiga hal di mockup yang **sengaja tidak diikuti**: penimpaan warna amber/merah
jadi hijau (peringatan harus tetap terbaca sebagai peringatan), kotak centang
tanpa urutan (urutan form dan tes benar-benar menentukan apa yang dilihat
kandidat, jadi nomornya tampil di dalam kotaknya), dan pustaka ikon
`lucide-react` (tiga ikon yang dibutuhkan sudah ada, jadi belum ada gunanya
menambah dependensi).

**Layar Naskah dan Form belum ikut** — keduanya 1.150 baris dan masih memakai
kartu gaya lama. Bentuknya tidak berubah, cuma kepadatan tulisannya. Dicatat
sebagai Tahap 3b di `rencana-tampilan.md`.

### Halaman Lowongan jadi kartu + formulir menetap

Tabel tujuh kolom diganti **kisi kartu 2/3 dengan formulir "Buka lowongan baru"
menetap di 1/3 kanan**, mengikuti `ui-reference`. Sejak pemetaan naskah/form/tes
pindah, yang dikerjakan orang di halaman ini hampir selalu membuka lowongan
baru — dan pada bentuk tabel, isiannya cuma satu kotak sempit yang menumpang di
kepala panel dan hanya muat nama.

Formulir barunya menerima **nama, jenjang jabatan, posisi, jumlah dicari, dan
masa buka** sekaligus. **Hanya nama yang wajib**: lowongan baru muncul justru
saat rekrutmen sedang berjalan, dan formulir yang menuntut enam isian akan
dilewati orang. Kalau rinciannya ditolak, lowongannya **tetap terbentuk** dan
kabarnya menyebutkan itu — membatalkan pembuatan karena satu tanggal keliru
berarti mengetik ulang namanya.

Tiap kartu memuat lencana status + jenjang, nama, posisi, masa buka, jumlah
dicari, jumlah lamaran & kandidat, dan ringkasan naskah/form/tes yang baca-saja.
Kotaknya **berubah amber** kalau naskahnya belum dipilih atau belum terbit.

Tiga hal yang berubah cara pakainya:

- **Ada kotak pencarian** beserta "Menampilkan N dari M". Sebelumnya tidak ada
  sama sekali.
- **Buka/tutup jadi saklar** di pojok kartu. Inilah tindakan yang paling sering
  dipakai pada satu lowongan; di tabel ia tenggelam di antara lima tombol
  seukuran.
- **Rincian jadi jendela mengambang.** Pada kisi kartu, panel di bawah berarti
  kartu yang sedang disunting bisa berada di luar layar, dan yang mengetik tidak
  punya cara memastikan sedang menyunting lowongan yang mana.

**Departemen dan anggaran gaji tidak ikut diambil** dari mockup — kolomnya belum
ada di database, dan menambahkannya adalah migrasi, bukan penyelarasan tampilan.
Masih jadi pertanyaan terbuka nomor 3.

### Hapus lowongan: tombolnya tidak lagi disembunyikan, dan tidak lagi seketika

Dua perbaikan pada fitur yang sebenarnya sudah ada tapi hampir tidak bisa
ditemukan.

**Tombol Hapus sekarang selalu muncul untuk administrator.** Sebelumnya ia hanya
tampil kalau lowongannya belum pernah dipakai sama sekali — jadi HRD tidak punya
cara mengetahui bahwa fiturnya ada, apalagi kenapa lowongan ini tidak bisa
dihapus sementara yang di sebelahnya bisa. Aturannya sekarang sama dengan hapus
versi naskah di Dokumen & Form: **penolakannya sendiri yang perlu dibaca.**

| Keadaan lowongan | Yang muncul saat Hapus ditekan |
|---|---|
| Belum pernah dipakai | kotak **merah** + tombol "Hapus sekarang" |
| Sudah ada lamaran / kandidat | kotak **amber** yang menyebut berapa lamaran dan berapa kandidat, lalu menyarankan **Tutup** atau **Gabungkan** — tanpa tombol hapus |

**Menekan Hapus tidak lagi langsung menghapus.** Sebelumnya tombolnya memanggil
penghapusan seketika: satu salah klik menghapus satu lowongan, dan itu tidak
bisa dibatalkan. Sekarang ada penegasan di kartunya sendiri — bukan kotak bawaan
peramban seperti mockup, karena kotak bawaan tidak bisa menyebutkan berapa
lamaran yang terpengaruh.

Aturannya sendiri **tidak berubah**: lowongan yang sudah dipakai tetap tidak bisa
dihapus, dan yang menolaknya tetap server. Yang berubah cuma kapan alasannya
sampai ke orang yang membacanya.

---

## 24 Agustus 2026

### Kandidat di tahap akhir tidak lagi hilang dari layar

Halaman Progress rekrutmen dulu memuat **300 lamaran terbaru** dan menghitung
angka tab dari situ. Dengan lima belas tab itu punya akibat yang tidak terlihat:
kandidat di tahap **offering** yang lamarannya masuk empat bulan lalu sudah lewat
dari 300 terbaru, lalu **hilang dari layar justru di tahap paling penting**.
Tanpa error, tanpa tanda apa pun — angkanya cuma kurang.

Sekarang pemuatannya **dipecah dua**, dan yang dibatasi ketat hanya kotak masuk
mentah:

| Yang dimuat | Batas |
|---|---|
| Lamaran terbaru (kotak masuk) | 300 |
| **Semua yang sudah masuk corong**, berapa pun umurnya | 1000, jaring pengaman |

"Sudah masuk corong" = pernah dibuatkan link tes, pernah dikirimi tautan
screening, atau statusnya sudah disentuh HRD. Jumlahnya dibatasi keputusan
manusia, jadi selalu kecil — berbeda dari email masuk yang datang terus tanpa
ada yang menyentuhnya.

Keterangan di layar sekarang **membedakan dua keadaan** yang dulu disatukan.
Yang biasa (abu): email lama yang belum disentuh atau yang digugurkan di
screening CV belum termuat — tidak ada yang menunggu di sana. Yang genting
(merah): jaring pengamannya kena, artinya ada orang yang **sedang menunggu
tindakan** bisa tidak muncul.

Syaratnya dikunci `npm run cek:tahap`. Pemeriksaan itu langsung menemukan satu
kebocoran: lamaran berstatus `LINKED` tanpa relasi sesi jatuh ke tab "Dikirim
tes" — bentuk yang tidak seharusnya ada di database, tapi tidak ada yang
memaksanya di sana.

### Sesi tes yang kedaluwarsa bisa dibuka kembali — tanpa link baru

Permintaan HRD (rencana A8). Tombol **"Buka kembali"** di tab **Dikirim tes**
pada Progress rekrutmen. **Link yang sudah dipegang kandidat berlaku lagi** —
tidak ada link kedua, tidak ada surat yang dikirim aplikasi, dan kandidat tidak
perlu menebak link mana yang dipakai. Kabari sendiri lewat WhatsApp atau email;
jendelanya mengatakan itu sebelum tombolnya ditekan.

**Yang dibuka hanya tes yang belum dikerjakan.** Tes yang sudah dikirim atau
waktunya sudah habis **tetap tertutup**, dan jendelanya menyebutkan namanya satu
per satu. Ini tidak bisa dilonggarkan: IQ CFIT dan skala Kraepelin dibandingkan
antar kandidat, jadi waktu tambahan mengubah angkanya tanpa memunculkan error
apa pun. Kalau kandidat memang perlu mengulang dari awal, yang benar **sesi
baru** — hasil lamanya tetap tersimpan.

Ditolak juga: sesi yang seluruh tesnya sudah selesai, dan sesi yang
**dibatalkan** (itu keputusan seseorang, bukan tanggal yang lewat — aktifkan
dulu di halaman sesinya).

**Alasan wajib**, minimal 10 huruf, tercatat apa adanya beserta nama yang
membukanya. Membuka kembali sesi berarti memberi satu orang kesempatan yang
tidak diberikan kepada yang lain; pertanyaan "kenapa dia boleh" datang
berbulan-bulan kemudian, dan catatan itu satu-satunya yang menjawabnya.

Tanggalnya diisi **mutlak** ("berlaku sampai 28 Agustus"), bukan "+N hari" —
HRD menjanjikan tanggal kepada orangnya, bukan selisih hari. Dibaca sebagai
**akhir hari itu waktu Jakarta**, paling lama 90 hari.

Aturannya di `src/lib/sesi-buka.ts`, murni, diuji `npm run cek:sesi`
(28 pemeriksaan). Tanpa migrasi.

### Daftar jenis form dikosongkan

Tiga jenis yang ikut terpasang saat migrasi — Screening awal, Pertanyaan
lanjutan, Pertanyaan kompetensi — **dibuang**. Nama dan keterangannya disusun
saat membangun aplikasi, bukan diambil dari dokumen siapa pun; begitu HRD
memakai kata yang berbeda, dua kosakata untuk satu hal hidup berdampingan tanpa
ada yang menyadarinya. Aturannya sama dengan pustaka naskah dan pertanyaan:
kalau sumbernya belum ada, biarkan kosong.

Halaman Dokumen & Form sekarang meminta jenis ditambahkan lebih dulu sebelum
form pertama bisa dibuat — tombol "Buat form" mati sampai ada satu.

Skrip barunya `npm run reset:jenis-form` (menghitung saja), `-- --hapus`
(mengosongkan; yang masih dipakai form ditolak beserta namanya), dan
`-- --pulihkan` (mengembalikan ketiganya kalau ternyata dibutuhkan).

### Naskah & form bisa dibuang seutuhnya — tanpa mengubah jawaban yang sudah masuk

Sebelumnya yang bisa dihapus cuma satu versi pada satu waktu, dan naskah yang
sudah pernah dipakai kandidat tidak bisa dibuang sama sekali. Sekarang ada
**"Hapus naskah"** dan **"Hapus form"** yang membuang seluruh versinya
sekaligus.

**Caranya ditentukan keadaannya, bukan ditanyakan ke HRD** — karena tidak ada
jawaban yang boleh dipilih:

| Keadaan | Yang terjadi |
|---|---|
| Belum ada kandidat yang menyetujui / menerimanya | barisnya benar-benar dihapus |
| Sudah pernah | barisnya **tinggal**, cuma dikeluarkan dari pustaka |

Yang kedua inti perubahannya: **hasil yang sudah dikirim kandidat tidak
terpengaruh.** Persetujuan merujuk versi naskah yang orang itu baca, dan jawaban
merujuk pertanyaan yang dia jawab — jadi yang dibuang cuma tempatnya di layar.
Jendela konfirmasinya menyebutkan cara mana yang akan dipakai **sebelum**
tombolnya ditekan.

**Lowongan yang memakainya dilepaskan, tidak menghalangi**, dan namanya
disebutkan sesudahnya. Untuk naskah itu berarti tautan screening lowongan itu
berhenti bisa diterbitkan sampai dipilihkan naskah lain; untuk form tidak —
empat isian baku selalu ikut, jadi tautannya tetap terbit, hanya tanpa bagian
pertanyaan itu.

Ikutannya: **hapus per versi sekarang ada juga di form**, disamakan dengan
naskah. Riwayat versinya ada di layar form, tertutup secara bawaan.

Kolom baru `arsip_pada` di `agreement_docs` dan `screening_forms`.

### Keterangan di kepala halaman Dokumen & Form bisa ditutup

Empat paragraf yang selalu benar menggeser daftar naskah — hal yang sebenarnya
dibuka orang di halaman itu — ke bawah layar. Sekarang tertutup secara bawaan.
**Peringatan tidak ikut ditutup**: kalimat yang menyebutkan apa yang harus
dikerjakan tetap terbaca, dan yang bisa dilipat cuma alasannya.

### Jenis form bisa ditambah HRD, dan layar form disusun ulang

**`JenisForm` berhenti jadi enum Postgres.** Dulu dua nilai tetap (`LANJUTAN`,
`KOMPETENSI`) yang hanya bisa ditambah lewat migrasi — artinya tiap jenis baru
menuntut orang yang bisa membuka terminal, dan yang perlu terminal untuk
mengubahnya tidak akan pernah diubah. Sekarang tabel `screening_form_types`,
diisi HRD lewat layar.

Tiga jenis bawaan yang tidak bisa dihapus: **Screening awal**, **Pertanyaan
lanjutan**, **Pertanyaan kompetensi**. Ini bukan pelanggaran "pustaka berangkat
kosong, tidak diisi contoh" — yang dilarang di sana **pertanyaan**, alat
penilaian yang menggugurkan orang. Ini label pengelompokan, dan tanpa satu pun
baris di sini form pertama tidak bisa dibuat sama sekali.

Sengaja **bukan teks bebas**: "Kompetensi" dan "kompetensi" akan jadi dua baris
yang kelihatan sama di daftar pilihan, tanpa error apa pun. `slug` yang unik
mencegahnya lewat `slugJenisForm()` — prinsip dan batas yang sama dengan
`slugPosisi()`: yang disamakan cuma besar-kecil huruf dan spasi berlebih,
sedangkan "Kompetensi" versus "Uji kompetensi" tidak disatukan mesin.

Jenis yang masih dipakai form **tidak bisa dihapus**, dan pesannya menyebut
berapa form yang memakainya. "Pertanyaan utama" tetap bukan salah satu jenisnya:
empat isian baku selalu ikut pada form apa pun jenisnya.

**Layar form disusun ulang** jadi "pilih form dulu, lalu kelola pertanyaannya",
menggantikan tabel yang menampilkan seluruh versi seluruh form sekaligus. Yang
dikerjakan HRD hampir selalu satu form pada satu waktu, dan tabel yang memuat
semuanya membuat pekerjaan itu dimulai dengan mencari barisnya lebih dulu.
Judul ditanyakan di muka; pertanyaan baru bisa diisi setelah formnya punya
judul.

**Menambah pertanyaan pada form yang sudah terbit membuat versi baru lebih
dulu**, otomatis, dan layar mengatakannya sebelum tombolnya ditekan — tanpa itu,
tautan yang sudah dikirim ikut berubah isinya. Form juga ikut memakai **terbit
vs berlaku yang dipisah**, disamakan dengan naskah.

**Migrasi `20260824090000_jenis_form_jadi_tabel`** ditulis tangan supaya urutan
pemindahan datanya terkendali: baris lama harus sudah punya `jenis_id` sebelum
kolomnya jadi NOT NULL, dan kolom enum lama baru dibuang setelah itu. Kolom lama
**dibuang**, tidak ditinggal — kolom yang tidak dibaca siapa pun cepat atau
lambat menyimpang dari yang dibaca.

**File:** `prisma/schema.prisma` · migrasi baru ·
`src/lib/screening.ts` (`slugJenisForm`, `periksaNamaJenisForm`) ·
`src/lib/screening-store.ts` · `src/lib/screening-paket.ts` ·
`src/app/api/hrd/screening/jenis-form/route.ts` (baru) ·
`src/app/hrd/screening/FormManager.tsx` · `page.tsx` · `PustakaScreening.tsx`

### Naskah: terbit dan berlaku dipisah, dan versi boleh dihapus

Berlaku untuk **naskah perjanjian** saja. Form pertanyaan belum diubah.

**Menerbitkan tidak lagi selalu memberlakukan.** Sebelumnya sekali tekan
"Terbitkan", seluruh kandidat lowongan yang memakai naskah itu langsung menerima
naskah baru — termasuk kalau HRD baru mau memakainya bulan depan. Tidak ada cara
menyiapkan naskah pengganti lebih dulu. Sekarang tiga tombol:

| Tombol | Akibatnya |
|---|---|
| **Simpan draf** | tetap draf; tidak berakibat apa pun di luar layar |
| **Terbitkan** | dibekukan + diberi nomor versi, **belum** diterima kandidat |
| **Terbitkan & berlakukan** | dibekukan + langsung diterima kandidat |

`berlakukan` di API sengaja **bukan** `default(true)`: memberlakukan harus
diminta, bukan terjadi karena tidak disebut. Satu pengecualian — kalau naskah itu
belum punya versi berlaku sama sekali, penerbitan pertama langsung berlaku walau
tidak diminta, **dan layar mengatakannya**. "Berlaku" menjawab *versi mana dari
naskah ini yang diterima kandidat*, bukan *apakah naskah ini dipakai* (itu urusan
lowongan); keluarga tanpa versi berlaku menjawab pertanyaan itu dengan "tidak
ada", dan itu tidak pernah keadaan yang sengaja dituju siapa pun.

**Versi terbit sekarang boleh dihapus — kalau belum ada yang menyetujuinya.**
Menyimpang dari aturan lama "yang sudah terbit tidak pernah bisa dihapus". Yang
sebenarnya dijaga aturan itu bukan barisnya melainkan **bukti persetujuan
orang**; versi terbit yang belum pernah disetujui siapa pun tidak menyimpan bukti
apa-apa — ia cuma salah ketik yang terlanjur diterbitkan, dan memaksanya tinggal
selamanya membuat daftar versi penuh baris yang tidak boleh dipakai tapi tidak
bisa dibuang.

Tiga penolakan, semuanya soal rujukan yang akan putus:

1. **Sudah ada yang menyetujuinya** — tidak pernah boleh ditawar.
2. **Versi pertama yang masih punya versi lanjutan** — sisanya jadi yatim.
3. **Masih dipakai lowongan.** Relasinya `onDelete: SetNull`, jadi database
   **tidak** menolak: ia diam-diam mengosongkan naskah lowongan itu, dan yang
   ketahuan belakangan adalah tautan screening yang berhenti bisa diterbitkan.
   Ini satu-satunya dari ketiganya yang tidak dijaga skema.

Menghapus versi yang sedang berlaku memindahkan status berlaku ke versi terbit
tertinggi yang tersisa — kalau tidak, keluarganya kehilangan versi berlaku tanpa
ada yang menyebutkannya.

Tombol hapusnya **tetap muncul walau nanti ditolak**: alasan penolakannya —
berapa orang sudah menyetujui, lowongan mana yang memakainya — justru yang perlu
dibaca HRD.

**Penyunting draf pindah ke jendela mengambang**, menyusul "Tambah naskah".
Menyusun naskah adalah satu pekerjaan utuh: daftar naskah lain di belakangnya
tidak menambah keterangan apa pun, sedangkan lebar yang terpotong bidang kiri
mempersempit tempat membaca kalimat panjang. Bidang kanan halaman tinggal satu
tugas — pratinjau.

**Versi terbit yang belum berlaku ditandai di kartunya** ("v3 terbit, belum
berlaku"). Tanpa itu, HRD menerbitkan v3 lalu kartunya tetap berbunyi "v2
berlaku" — terbaca seolah tombolnya tidak bekerja.

**File:** `src/lib/screening-store.ts` (`terbitkanNaskah` bertambah argumen,
`hapusDrafNaskah` → `hapusVersiNaskah`) ·
`src/app/api/hrd/screening/naskah/[id]/route.ts` ·
`src/app/hrd/screening/NaskahManager.tsx`

### Pustaka naskah disusun ulang: daftar di kiri, pratinjau di kanan

Bentuknya **dua bidang**, bukan satu tabel. Gunanya pustaka ini mengumpulkan
banyak naskah supaya HRD bisa memilih yang mana untuk tiap lowongan — dan
memilih menuntut membaca isinya, bukan cuma judulnya. Pada bentuk tabel,
membuka satu naskah mendorong seluruh daftar ke bawah, jadi membandingkan dua
naskah berarti buka-tutup bergantian sambil mengingat isi yang barusan hilang
dari layar.

Bidang kanan punya tiga keadaan dan hanya satu tampil pada satu waktu:
pratinjau, penyunting draf, atau ajakan memilih. Membuka salah satunya menutup
yang lain **dengan sengaja** — dua isi di satu bidang berarti salah satunya
tertutup tanpa disadari, dan yang tertutup diam-diam adalah draf yang sedang
diketik.

**Pemilih versi pindah ke bidang kanan**, jadi versi lama bisa dibaca apa
adanya. Pertanyaan "apa yang sebenarnya disetujui orang ini" datang
berbulan-bulan setelah versinya diganti.

**Kata "dipakai" berhenti menunjuk dua hal sekaligus.** Sebelumnya satu baris
menampilkan lencana hijau "Dipakai" bersebelahan dengan kolom "0 lowongan" —
yang pertama berarti "versi ini yang berlaku di keluarganya", yang kedua "belum
ada lowongan yang memilih naskah ini". Dua arti yang terbaca berlawanan di satu
baris membuat orang berhenti memercayai keduanya.

| Sekarang di layar | Artinya |
|---|---|
| **v2 berlaku** | versi inilah yang diterima kandidat |
| **Ada draf** | ada versi yang belum terbit |
| **Belum dipakai lowongan mana pun** | belum ada lowongan yang memilih naskah ini |
| **Dipakai N lowongan** | N lowongan mengirimkan naskah ini |

Nama bidang `VersiNaskah.dipakai` **tetap** begitu di kode; yang diganti
tulisan di layarnya. Menggantinya juga di data berarti menyentuh route dan
halaman yang tidak ada urusannya dengan keluhan ini.

**"+ Tambah naskah" jadi jendela mengambang** yang menanyakan judulnya lebih
dulu — `buatNaskah()` dan route `BARU` sekarang menerima `judul`. Naskah tanpa
judul cuma bisa disebut "(belum diberi judul)" di daftar dan di halaman
Lowongan, dan yang harus memilihnya di sana tidak punya cara membedakan dua di
antaranya. Jendelanya menyebut dua hal yang paling sering dikira sudah beres:
yang dibuat masih **draf**, dan belum terpasang di lowongan mana pun.

**File:** `src/app/hrd/screening/NaskahManager.tsx` ·
`src/lib/screening-store.ts` · `src/app/api/hrd/screening/naskah/route.ts`

### Naskah perjanjian bisa diatur tebal, miring, dan perataannya

Bilah tombol di atas kotak naskah: **B**, **I**, dan empat perataan (kiri,
tengah, kanan, kiri-kanan). Menekan tombol yang sedang berlaku melepasnya.
Sorotan yang menyentuh tiga paragraf mengenai ketiganya — perataan sifatnya
per baris.

**Aturan "naskah adalah teks, bukan HTML" TIDAK berubah**, dan itu yang
menentukan bentuk fiturnya. Tombolnya cuma menaruh penanda di dalam teksnya
(`**tebal**`, `_miring_`, `::tengah::` di awal baris); yang menerjemahkannya
jadi elemen React adalah `src/lib/naskah-format.ts`. **Tidak ada
`dangerouslySetInnerHTML` di jalur naskah, dan jangan ditambahkan** — itulah
satu-satunya hal yang membuat penanda ini sama amannya dengan teks polos.
`<script>` yang ikut tertempel saat menyalin dari Word tampil sebagai tulisan,
bukan dijalankan.

**Tiga hal yang dijaga `npm run cek:naskah` (52 pemeriksaan):**

- **Naskah tanpa penanda terbaca persis seperti sebelumnya.** Versi terbit
  dibekukan dan tidak bisa disunting lagi, jadi tampilannya tidak boleh berubah
  di belakang HRD yang menerbitkannya.
- **Penanda menggantung dibiarkan apa adanya.** Naskah hukum memakai `*)` untuk
  catatan kaki dan `nama_lengkap` untuk isian — `**` hanya berlaku kalau ada
  pasangannya di baris yang sama, `_` hanya kalau berdiri di batas kata. Kalau
  ikut dimakan, tulisan HRD hilang tanpa ada yang memberitahunya.
- **Gaya tidak menyeberang baris.** Satu bintang yang lupa ditutup merusak
  barisnya sendiri, bukan menebalkan sisa perjanjiannya.

**Halaman kandidat dan pratinjau HRD sekarang memakai penampil yang SAMA**
(`src/app/_ui/NaskahTampil.tsx`). Ini tidak melanggar aturan "layar HRD dan
halaman kandidat bukan satu komponen": yang dipisah di sana adalah formnya —
kotak isian, tombol, penanganan kiriman. Yang disatukan cuma cara membaca
naskah, dan justru itulah bagian yang wajib sama persis. Gunanya pratinjau
adalah memperlihatkan apa yang akan dibaca pelamar.

Tombolnya **tidak menyimpan keadaan sendiri** — ia membaca sorotan dari
kotaknya tiap kali ditekan. Kalau menyimpan "sedang tebal", keadaan itu
menyimpang begitu HRD menyunting langsung di kotaknya, dan yang terlihat cuma
tombol menyala padahal tulisannya tidak tebal.

**File:** `src/lib/naskah-format.ts` (baru, murni) ·
`src/app/_ui/NaskahTampil.tsx` (baru) · `scripts/cek-naskah.ts` (baru) ·
`src/app/hrd/screening/NaskahManager.tsx` ·
`src/app/s/[token]/FormScreeningKandidat.tsx`

### Kraepelin bentuk KOLOM dihapus — tinggal 5 test

`TestDefinition` berkode `KRAEPELIN` (bentuk kolom, `KRAEPELIN_SPEED_ACCURACY`)
dihapus beserta 50 soalnya, dan **dicabut dari `prisma/seed.ts`** — tanpa itu
`npm run db:seed` memunculkannya lagi lewat upsert, dan penghapusannya jadi
sia-sia.

Alasan lama menyimpannya adalah "hasil lama harus tetap bisa dibuka". Alasan itu
habis: pengerjaannya nol, tabel normanya nol, tidak ada lowongan yang memakainya.
Skrip penghapusnya memeriksa ketiganya dan **membatalkan diri** kalau salah satu
tidak nol — hasil test orang tidak boleh hilang karena definisinya dirapikan.

Sisa **5 test, semuanya aktif**: DISC (24 soal), Belbin (7), PAPI (90),
Kraepelin bentuk KOTAK (130), CFIT (50).

**Yang sengaja TIDAK ikut dihapus:** engine `KRAEPELIN_SPEED_ACCURACY` beserta
pendaftarannya di registry, `npm run import:kraepelin`, berkas deret angkanya di
`prisma/data/`, `npm run buat:kolom-kraepelin`, dan `npm run verify:kraepelin`
(31 pemeriksaan, masih lolos). Kalau bentuk kolom dibutuhkan lagi, yang perlu
dikembalikan hanya satu blok `upsert` di seed.

Aturan **"dua test aktif dengan nama layar yang sama ditolak"** tetap berlaku di
`npm run tes:aktif` walau sekarang tidak punya lawan — supaya ia langsung
bekerja lagi kalau bentuk kolom dikembalikan, tanpa perlu diingat siapa pun.

**File:** `prisma/seed.ts`

### Lowongan, naskah, form, dan dua akun HRD dihapus

Menyusul pengosongan data kandidat: 4 lowongan (+4 baris paket tes), 4 naskah
perjanjian, 1 form screening draf, dan 2 akun HRD (`budi@pusat.com`,
`usher@trial.com`). Sisa satu akun: `admin@infarm.co.id`.

Urutan hapusnya dijaga karena dua sebab: `positions.naskah_id` menunjuk naskah,
jadi naskahnya tidak bisa dihapus lebih dulu; dan `akar_id` pada naskah/form
menunjuk baris di tabel yang sama, jadi turunannya dihapus sebelum akarnya.

**Akibatnya alur screening tertutup sampai diisi ulang lewat layar.** Tanpa
lowongan, jendela "Tandai lolos CV" berisi daftar kosong; tanpa naskah,
`terbitkanTautan()` menolak. Itu penjagaan yang memang dirancang begitu, bukan
kerusakan. Urutan mengisinya: **Dokumen & Form** (naskah lalu form, keduanya
harus **diterbitkan** — draf tidak terbaca kandidat) → **Lowongan**.

### `reset:data` meninggalkan tautan screening — diperbaiki

Database dikosongkan dari sisa uji coba: 17 lamaran, 7 kandidat, 10 sesi tes,
470 jawaban mentah, 10 hasil, 24 jejak tinjauan, dan posisi penarikan email.
Bank soal, tabel norma, rumus profil, lowongan, naskah perjanjian, form
screening, dan akun HRD **tidak disentuh**.

Saat memeriksa hasilnya, **3 tautan form screening tertinggal**. Skripnya dibuat
sebelum modul screening ada, jadi `screening_submissions` tidak pernah masuk
daftar hapusnya — dan relasinya ke lamaran `onDelete: SetNull`, bukan cascade.
Akibatnya menghapus lamaran cuma memutus penunjuknya: tautannya tetap ada,
**dan masih bisa dibuka orang** yang memegang alamatnya.

Yang diperbaiki: `scripts/reset-data.ts` sekarang menghitung dan menghapus
tautan screening, **sebelum** lamarannya. Urutannya penting karena SetNull tadi.

`SetNull`-nya sendiri **benar dan jangan diubah jadi cascade**: pada pemakaian
sehari-hari, persetujuan yang sudah ditandatangani kandidat tidak boleh ikut
lenyap hanya karena lamarannya dirapikan. Yang perlu tahu soal itu adalah skrip
resetnya, bukan skemanya.

**File:** `scripts/reset-data.ts`

---

## 22 Agustus 2026

### Empat penyederhanaan alur — Tahap 3 Bagian A

Nomor 6, 7, 8, dan 9 pada tabel urutan Bagian A.

| Yang berubah bagi HRD | |
|---|---|
| **Tandai lolos CV** | menanyakan lowongannya (jenjang + posisi), dan menampilkan naskah, form, serta tes yang akan diterima |
| **Kirim form screening** | bisa **massal, lewat email**, di tab "Lolos CV" |
| **Tinjau jawaban** | jendela mengambang di tab "Form masuk"; halaman tersendiri dihapus |
| **Kirim link tes** | satu tombol, tesnya dari paket lowongan — tidak ditanyakan lagi |

**Tandai lolos CV menanyakan lowongannya.** Dua kotak pilihan yang **menyaring
satu daftar** — jenjang dulu, lalu posisi — bukan dua daftar yang berdiri
sendiri; kalau berdiri sendiri, HRD bisa memilih pasangan yang tidak punya baris
di daftar lowongan. Ditanyakan di sini karena dari pilihan itulah naskah, form
screening, dan paket tes orang itu ditentukan; kalau ditunda sampai link tes
dibuat, kandidat sudah menerima form yang salah dan tidak ada cara
memperbaikinya selain menerbitkan tautan baru. Jendelanya menampilkan akibat
pilihannya **sebelum** tombolnya ditekan.

**Kirim form screening massal — lewat email, bukan WhatsApp.** Aplikasi ini
tidak pernah mengirim WhatsApp sendiri: tombol kirim terakhirnya ditekan
manusia, jadi "massal" di sana cuma berarti membuka tiga puluh jendela sekaligus.
Naskah dan formnya dibaca dari **lowongan masing-masing**, jadi satu tindakan
boleh mengirim dua belas tautan yang isinya berbeda-beda. **Tautannya sama**
dengan yang dibuka lewat tombol WhatsApp, bukan tautan kedua.

Nilai baru **`JenisSurat.TAUTAN_SCREENING`** supaya kegagalannya punya tempat di
"Surat belum terkirim" — tanpa itu, kandidat yang tautannya tidak sampai hanya
menghilang. Mengirim ulang dari sana memakai **tautan yang sama**, menyimpang
dari undangan tes yang justru menerbitkan link baru; sebabnya tanda tangan link
tes memang tidak pernah disimpan, sedangkan tanda tangan tautan screening adalah
HMAC atas `tokenId` yang tersimpan. Kuncinya tetap dari env, bukan dari database.

**Tinjauan jawaban jadi jendela mengambang**, dan halaman
`/hrd/screening/jawaban` **dihapus**. Ia menampilkan daftar yang sama dengan yang
sudah ada di tab "Form masuk", dan dua daftar yang menjawab pertanyaan yang sama
pasti berselisih angkanya suatu hari. Lencana merahnya pindah ke menu Progress
rekrutmen. Isi jawabannya dibaca saat jendelanya dibuka, bukan ikut dimuat
bersama 300 lamaran.

**Kirim link tes satu klik.** Tesnya dibaca dari paket lowongan dan tidak
ditanyakan lagi — pertanyaan yang muncul seratus kali dengan jawaban yang sama
seratus kali bukan kehati-hatian, karena tiap kemunculannya menambah satu
kemungkinan salah centang. Boleh **massal**, dan keberatan lamanya hilang bukan
diabaikan: tidak ada pilihan borongan sama sekali, tiap orang memakai paketnya
sendiri.

**Yang harus dijaga sesudah ini:**

- **Paket tes berhenti jadi "usulan" pada jalur utama.** Konsekuensinya diterima
  terang-terangan: kalau paket lowongannya salah, seluruh kandidat lowongan itu
  menerima tes yang salah, dan tidak ada layar yang menanyakan ulang — karena itu
  jendela konfirmasinya menyebut isi paketnya per lowongan. Pengecualian
  dikerjakan dari panel pembuatan link di halaman **Kandidat**, yang masih
  memperbolehkan memilih tes satu per satu.
- **`positionId` yang ditetapkan HRD menang atas ketikan `positionApplied`.**
  Sejak lowongan ditanyakan di muka, yang pertama keputusan orang dan yang kedua
  cuma ejaan yang terlanjur ada di subjek email.
- **Pemetaan jawaban screening ke bentuk yang dibaca layar cuma di satu tempat**
  (`src/lib/screening-tampil.ts`, murni). Dua pemetaan untuk satu bentuk data
  pasti berselisih suatu hari.

**Satu migrasi menunggu:** `20260822120000_tautan_screening_surat` — satu nilai
enum, `ALTER TYPE … ADD VALUE`, tidak menyentuh satu baris data pun. Sampai
dijalankan, pengiriman form screening lewat email gagal.

**File utama:** `src/lib/screening-tampil.ts` (baru, murni) ·
`src/app/hrd/_ui/TinjauJawaban.tsx` (baru) · `src/lib/screening-paket.ts`
(`ringkasSemuaLowongan()`) · `src/lib/screening-token.ts`
(`rebuildScreeningLink()`) · `src/lib/mailer.ts` (`kirimTautanScreening()`) ·
`src/lib/pengiriman.ts` (`sasaranDariKunci()`) ·
`src/app/api/hrd/lamaran/[id]/route.ts` · `src/app/api/hrd/screening/tautan/route.ts` ·
`src/app/hrd/lamaran/LamaranList.tsx` · **dihapus:** `src/app/hrd/screening/jawaban/`

---
### Progress rekrutmen: lima belas tab, satu tindakan per tab — Tahap 2 Bagian A

Halaman **Lamaran masuk** berganti nama jadi **Progress rekrutmen** — ia sudah
lama bukan kotak masuk, melainkan seluruh perjalanan satu lamaran sampai orangnya
masuk kerja. **Alamatnya tetap `/hrd/lamaran`**: mengubahnya memutus tautan yang
sudah disalin orang ke catatannya sendiri.

| Yang berubah bagi HRD | |
|---|---|
| Nama halaman & menu | **Progress rekrutmen** |
| Jumlah tab | 11 → **15** |
| Tab "Interview & sesudahnya" | **hilang**, pecah jadi lima |
| Tombol per baris | hanya yang masuk akal di tab itu |
| Kotak centang massal | hanya di tab yang punya tindakan massal |
| Tiap tab | membawa satu kalimat keterangan |

**Tab "Interview & sesudahnya" pecah jadi lima.** Satu tab yang berisi "menunggu
dijadwalkan", "menunggu hasil dicatat", "menunggu kandidat menjawab penawaran",
dan "sudah diterima" sekaligus tidak menunjuk satu pun tindakan — dan tab yang
tidak menunjuk tindakan dibuka sekali lalu tidak pernah dibuka lagi. Sekarang:
Penjadwalan interview · Hasil interview · Offering · Form offering · Mengundurkan
diri.

**Tab "Hasil interview" terisi sendiri begitu jadwalnya lewat.** Tidak ada tombol
"tandai sudah interview": itu keadaan yang bisa dihitung, dan keadaan yang bisa
dihitung tidak disimpan. Batasnya **akhir** interview (`interviewAt` +
`interviewMinutes`), bukan awalnya — kalau dari awal, interview pukul 09.00 sudah
menuntut hasilnya dicatat pada pukul 09.01, selagi orangnya masih duduk di
ruangan.

**Yang menolak penawaran keluar dari "Tidak lolos".** Orang yang menolak adalah
orang yang *kita* inginkan dan *dia* yang tidak mau; mencampurnya dengan yang kita
gugurkan membuat angka yang paling perlu dibaca HRD tidak bisa dihitung lagi.
Sebaliknya penawaran yang **ditarik perusahaan** tetap di "Tidak lolos".

**Satu tab, satu tindakan utama.** Tombol yang muncul di tempat yang salah
*dipakai* di tempat yang salah: "Kirim form screening" yang masih terpampang di
tab "Siap kirim tes" akan menerbitkan tautan screening kedua untuk orang yang
sudah lolos screening — dan tautan itu tidak bisa ditarik kembali. Yang
dihilangkan: "Buat link tes" dari tab Lolos CV, semua tombol keputusan dari tab
Form dikirim, dan "Batalkan lolos CV" dari tab Siap kirim tes.

Tombol utama tab 8–12 **mengarah ke halaman sesi**, dengan tulisan yang mengikuti
tabnya ("Atur jadwal & kirim", "Catat hasil interview", "Catat masuk kerja").
Panelnya memang sudah ada di sana; memindahkannya jadi jendela mengambang di
halaman ini pekerjaan tersendiri.

**Yang harus dijaga sesudah ini:**

- **Satu lamaran hanya boleh ada di satu tab.** `cek:tahap` menguji **560** bentuk
  lamaran yang mungkin (dari 160) dan memastikan tiap satunya jatuh ke tepat satu
  tab yang punya label — **dan** bahwa setiap tab benar-benar bisa dicapai.
- **`SesiUntukTahap` sekarang mewajibkan `interviewAt` & `interviewMinutes`.**
  Pemanggil yang lupa memuatnya ditolak typecheck; kalau opsional, ia diam-diam
  menaruh semua orang di tab penjadwalan dan tidak ada yang gagal.
- **Perbandingan jadwal memakai titik waktu mutlak, tidak digeser ke WIB** —
  menyimpang dari catatan pada `rencana-pengembangan.md` A9, dan menyimpangnya
  benar: `interviewAt` titik waktu yang jamnya sudah pasti, bukan kolom tanggal
  tanpa jam.

**Dua penyimpangan dari rancangan, beserta sebabnya:** tab `CADANGAN` tetap
bernama "Cadangan" (bukan "Pertimbangkan") supaya sebutannya sama dengan dua
tempat lain yang memakai kata itu; dan `BERGABUNG` ditaruh di tab "Form offering"
karena rancangannya tidak menyebut ke mana orang yang sudah masuk kerja pergi,
sementara setiap lamaran wajib punya tab. Tab "Bergabung" tersendiri = tab ke-16,
keputusannya milik HRD.

**File utama:** `src/lib/tahap.ts` (`tabSekitarInterview()`, murni) ·
`src/lib/labels.ts` (`tabLamaranLabel`, kini dengan `keterangan`) ·
`src/app/hrd/lamaran/LamaranList.tsx` (`TINDAKAN_TAB`, `MASSAL_TAB`) ·
`src/app/hrd/lamaran/page.tsx` · `src/app/hrd/layout.tsx` ·
`scripts/cek-tahap.ts` (105 → 124 pemeriksaan) · `docs/uji-manual.md` bagian L
(22 → 39 butir)

---

### Pustaka naskah & form screening — Tahap 1 Bagian A

Naskah perjanjian dan pertanyaan screening **berhenti jadi satu form tunggal**.
Sekarang dua pustaka yang berdiri sendiri, dan tiap lowongan memilih
kombinasinya: **satu naskah + beberapa form**. Ini yang menjawab kebutuhan HRD
"lowongan A memakai tes a,b,c dan form a,b,c".

| Yang berubah bagi HRD | |
|---|---|
| Halaman `/hrd/screening` | jadi **Dokumen & Form**, dua sub-tab: naskah dan form |
| Tombol baru | **+ Tambah naskah** dan **+ Tambah form** (judul + isi / pertanyaan) |
| Halaman Lowongan | memilih **naskah perjanjian** + **paket form**, urut |
| Halaman kandidat `/s/[token]` | satu tautan, beberapa bagian pertanyaan berurutan |
| Bentuk jawaban baru | **Tautan (portofolio)** — memeriksa alamatnya, bukan teks bebas |

**Yang menghalangi pengiriman tautan hanya naskah.** Paket form yang kosong sah:
empat isian baku (nama, jenjang, posisi, email) selalu ikut, jadi tautan berisi
naskah + empat isian sudah bisa dikirim. Form yang ada di paket tapi belum
terbit **dilewati**, dan yang dilewati disebutkan namanya — bukan menggagalkan
pengiriman.

**Pustaka berangkat kosong, dan sengaja tidak diisi contoh.** Pertanyaan
kompetensi adalah alat penilaian; contoh yang sudah terpasang akan dipakai apa
adanya oleh orang yang menganggapnya sudah disetujui seseorang.

**Migrasi `20260822000000_pustaka_naskah_form` memindahkan data yang sudah ada** —
satu-satunya migrasi Bagian A yang begitu. Naskah pada tiap versi `screening_forms`
dipindahkan ke `agreement_docs` dengan **id yang sama**, jadi persetujuan yang
sudah tercatat langsung menunjuk naskah yang benar tanpa tabel pemetaan. Versi
form yang isinya cuma naskah dibuang dari pustaka form; seluruh lowongan yang
sudah ada langsung memakai naskah yang tadinya aktif menyeluruh, supaya
pengiriman tidak berhenti untuk semua orang pada saat migrasi dijalankan.

Aturan versi **tidak berubah, hanya jadi per naskah/form**: draf bebas disunting,
versi terbit beku selamanya, draf paling banyak satu, nomor versi diberikan saat
terbit. `cek:screening` 119 pemeriksaan, semuanya lolos.

---

## 21 Agustus 2026

### Modul CFIT — tes ke-lima

50 soal **gambar**, empat bagian, keluarannya satu angka **IQ**. Kandidat memilih
satu huruf per soal; jumlah jawaban benar diubah jadi IQ lewat tabel konversi HRD.

**Empat bagian, masing-masing punya video instruksi dan waktunya sendiri**
(keputusan HRD, 21 Agu 2026): 3 / 4 / 3 / 2,5 menit — 12,5 menit mengerjakan.

**Tidak ada perpindahan otomatis antar bagian.** Sebelum tiap bagian ada layar
instruksi berisi videonya, dan selama di layar itu **tidak ada waktu yang
berjalan**. Waktu bagian mulai tepat saat kandidat menekan "Mulai bagian ini";
begitu habis, bagian itu **tertutup selamanya** dan kandidat dibawa ke layar
instruksi berikutnya — berhenti di situ sampai ia menekan tombolnya lagi. Tidak
ada tombol kirim: tes berhenti sendiri setelah bagian terakhir habis.

Rancangan pertama hari itu memindahkan bagian sendiri pada detik ke-180, 420, dan
600. Begitu tiap bagian punya videonya, itu berarti video diputar sementara waktu
mengerjakan sudah berjalan — jadi diganti.

**Tabel baru `attempt_sections`.** Karena jeda antar bagian ditentukan
kandidatnya sendiri, batas tiap bagian tidak bisa dihitung dari waktu mulai
attempt; ia dicatat saat tombol Mulai ditekan. `UNIQUE (test_attempt_id, bagian)`
yang membuatnya idempoten — memuat ulang halaman tidak memberi waktu baru, dan
yang menjaganya database. Ini **satu-satunya tempat skema berubah karena satu
jenis test**, dan yang berubah bukan bentuk soalnya melainkan bentuk waktunya.

**Video dilayani dari server sendiri, bukan ditanam dari YouTube** — halaman
kandidat tidak melakukan satu pun permintaan ke server luar, alasan yang sama
seperti font yang berkasnya ikut terbit. Kolomnya masih kosong: videonya belum
ada, dan layar instruksinya tetap muncul tanpa videonya.

**`durationSeconds` CFIT jadi 45 menit**, jauh di atas 12,5 menit mengerjakan.
Selisihnya untuk menonton video — tidak dihitung waktu bagian, tapi tetap memakan
umur attempt. Ia juga satu-satunya yang membatasi berapa lama kandidat berhenti di
layar instruksi.

**Sebagian soal punya dua kunci.** Seluruh 14 soal bagian 2 (klasifikasi);
menjawab salah satunya sudah dihitung benar (aturan HRD).

**Kedua ujung tabel IQ berupa BATAS, bukan angka**: 0–6 benar "di bawah IQ 55",
50 benar "di atas IQ 183". Keduanya tersimpan **tanpa angka** dan tampil sebagai
keterangan apa adanya — kalau ditulis sebagai angka, "di bawah 55" akan ikut
terhitung sebagai 55 begitu ada yang merata-ratakan IQ sekelompok kandidat.

**Gambar soal dipindahkan keluar dari `public/`.** Sebelumnya 50 berkas ada di
`public/CFIT/` **dengan kunci jawaban pada nama berkasnya** (`14 B E.jpg`), dan
apa pun di `public/` terbit ke internet tanpa login. Sekarang berkasnya di
`prisma/data/cfit/` bernama angka saja dan dilayani lewat route yang memeriksa
token kandidat atau sesi HRD. Nama-nama lama **tetap ada di riwayat git**
(commit `c6dd3e7`) — itu tidak bisa diperbaiki lewat kode.

**IQ CFIT satu-satunya angka normatif di aplikasi ini.** Skor DISC, Belbin, dan
PAPI ipsatif — bermakna antar dimensi pada satu orang. IQ justru dibuat untuk
dibandingkan antar orang, dan kalimat "skor test ini ipsatif" di halaman hasil
gabungan sudah diperbaiki supaya menyebut pengecualian itu.

**File utama:** `src/lib/cfit.ts` (bagian, keadaannya, aturan memulainya — murni) ·
`src/lib/cfit-gambar.ts` · `src/lib/cfit-video.ts` · `src/lib/scoring/cfit.ts` ·
`prisma/import-cfit.ts` · `prisma/import-cfit-norma.ts` ·
`src/app/t/[token]/test/[attemptId]/CfitRunner.tsx` ·
`src/app/hrd/results/[resultId]/CfitProfile.tsx` ·
`scripts/verify-cfit-scoring.ts` (142 pemeriksaan)

**Route baru:** `POST …/attempt/[attemptId]/bagian/[nomor]` (memulai bagian,
idempoten) · `GET …/attempt/[attemptId]/gambar/[nomor]` ·
`GET …/attempt/[attemptId]/video/[nama]` · `GET /api/hrd/cfit/gambar/[nomor]`

**Data:** `prisma/data/cfit-kunci.csv` · `cfit-bagian.csv` · `cfit-norma.csv` ·
`cfit/01.jpg`…`50.jpg` · `cfit-video/` (masih kosong)

**Migrasi:** `20260821000000_cfit` (nilai baru `TestType.CFIT` dan
`ScoringMethod.CFIT_IQ`) · `20260821120000_bagian_dimulai` (tabel
`attempt_sections`).

**Perubahan yang menyentuh modul lain:** `resolveScale()` pada kontrak norma
sekarang mengembalikan `label` juga — ada baris norma yang bicara tanpa memberi
angka. Engine lain mengabaikannya dan menyusun labelnya sendiri; tiruan norma di
`verify:disc` dan `verify:kraepelin-grid` ikut disesuaikan.

**Invariant:** delapan, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"CFIT:
soalnya gambar"* — gambar & video tidak boleh di `public/` · kunci jawaban
(`TestItemOption.weight`) tidak boleh terkirim ke browser · lamanya bagian ada di
berkas data, bukan kode · **tidak ada perpindahan otomatis antar bagian** · batas
bagian dicatat server dan "mulai bagian" idempoten lewat UNIQUE · route jawaban
menolak bagian yang belum dimulai maupun yang sudah lewat · baris batas norma
tidak menyimpan angka · tidak ada denda/bobot/penyesuaian waktu pada
perhitungannya.

**Layar "Mulai" tidak lagi menyebut batas luar sebagai durasi.** Untuk CFIT ia
menyebut "12,5 menit, dibagi 4 bagian (3 / 4 / 3 / 2,5 menit)", bukan 45 menit.
Angka batas luar akan membuat kandidat mengatur tempo untuk waktu yang tidak pernah
ia punya — dan tempo adalah hal yang sedang diukur. `StartPanel` kini menerima
sebutan durasi dan daftar catatan yang bisa diganti per jenis test.

**Belum, dan keduanya tidak menghalangi uji coba:**

(a) **Berkas videonya sendiri.** Kolomnya sudah ada dan importer sudah
memeriksanya. Tapi sebelum videonya dipasang, penyimpanannya perlu dipindah ke
Supabase Storage — membungkus video ke dalam fungsi Vercel bisa membuat seluruh
aplikasi gagal terbit, dan berkas besar masuk riwayat git selamanya. Lihat
`TODO.md` bagian "CFIT: video instruksi".

(b) **Batas kategori IQ** (mis. mana yang disebut "rata-rata") belum diberikan
HRD, jadi halaman hasil menampilkan angkanya tanpa sebutan tingkatan.

---

## 20 Agustus 2026

### Halaman lamaran: tab mengikuti urutan proses (A3)

`/hrd/lamaran` tidak lagi disaring menurut status, melainkan dibagi **sebelas tab
yang mengikuti perjalanan satu lamaran**: Belum screening · Lolos CV · Dikirim WA ·
Form masuk · Siap dikirim tes · Dikirim tes · Tes selesai · Interview &
sesudahnya · Cadangan · Tunda · Tidak lolos.

Titik hijau menandai tab yang menunggu HRD. Baris yang sudah lama diam diberi
penanda "diam N hari", hanya di tab yang menunggu kandidat.

**Tindakan massal**: centang beberapa baris lalu tandai lolos CV, tunda, atau
tidak lolos sekaligus — termasuk mengirim surat penolakannya. WhatsApp dan
pembuatan link tes tetap satu per satu.

**"Catat lamaran" dan "Impor CSV Glints" jadi jendela mengambang**, tidak lagi
mendorong tabel ke bawah.

**File utama:** `src/lib/tahap.ts` (`tahapLamaran()`, murni) · `src/lib/labels.ts`
(`tabLamaranLabel`) · `src/app/hrd/lamaran/` · `src/app/hrd/_ui/Modal.tsx` ·
`scripts/cek-tahap.ts` (68 → 105 pemeriksaan)

**Migrasi:** `20260820160000_lolos_cv` — nilai baru `ApplicationStatus.LOLOS_CV`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Halaman
lamaran: tab mengikuti urutan proses"* — satu lamaran hanya ada di satu tab ·
tindakan massal satu permintaan per lamaran, bukan borongan · WhatsApp dan link
tes tidak bisa massal · centangan dikosongkan tiap ganti tab dan "pilih semua"
hanya yang ditampilkan · penanda diam hanya di tab yang menunggu kandidat · batas
pemuatan dan sesi tanpa lamaran diumumkan di layar.

**Belum:** penanda "cadangan" di tahap screening CV (bagian A5).

### Meninjau jawaban screening + tahap sebelum tes

Halaman baru **`/hrd/screening/jawaban`**: HRD membaca jawaban yang masuk lalu
memutuskan **lanjut ke tes**, **cadangan**, atau **tidak lolos**, beserta catatan.
Menunya berlencana merah berisi jumlah yang belum ditinjau — sama seperti surat
gagal terkirim, karena kandidat di tahap ini sudah menyetujui perjanjian dan
sedang menunggu kabar.

Dengan ini **A2 tuntas**: alur berjalan penuh dari lamaran masuk sampai link tes,
tanpa langkah yang dilewati.

`tahap.ts` mendapat fungsi kedua, **`tahapKandidat()`**, beserta enam tahap yang
sebelumnya tidak terwakili sama sekali: menunggu persetujuan, menunggu tinjauan,
lolos screening, cadangan, gugur setelah screening, dan tautan screening
kedaluwarsa. Sebelum ini, kandidat yang sudah dikirimi tautan tapi belum menjawab
tidak muncul di mana pun.

**File utama:** `src/lib/tahap.ts` (murni) · `src/lib/labels.ts` ·
`src/lib/screening-link.ts` (`daftarJawaban()`, `tinjauJawaban()`) ·
`src/app/hrd/screening/jawaban/` · `src/app/api/hrd/screening/jawaban/[id]/` ·
`scripts/cek-tahap.ts` (41 → 68 pemeriksaan)

**Migrasi:** `20260820140000_tinjauan_screening` — enum `HasilTinjauanScreening`,
empat kolom pada `screening_submissions`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Meninjau
jawaban screening"* dan *"Corong rekrutmen"* — sesi tes selalu menang atas tahap
screening · keputusan tinjauan disimpan pada baris tautannya, bukan menumpang
catatan lamaran · keputusan LANJUT tidak membuat link tes · tidak ada surat yang
dikirim dari halaman ini · hanya jawaban yang benar-benar masuk yang bisa
ditinjau, dijaga di server · jawaban ditampilkan apa adanya, tanpa penilaian
otomatis.

**Belum:** pengiriman tautan screening lewat email dari aplikasi.

### Tombol "buka WhatsApp" di sisi HRD

Tombol **Kirim form screening** di kartu lamaran: menerbitkan tautan, menyusun
naskah pesannya, lalu membuka WhatsApp milik HRD dengan naskah sudah terisi.

Aplikasi tetap **tidak mengirim WhatsApp sendiri**. Yang hilang dari pekerjaan
HRD: menyalin nomor, mengetik ulang naskah, dan — yang paling berbahaya —
kemungkinan tautan satu orang tertempel ke percakapan orang lain.

Nomor yang bentuknya meragukan **tidak ditebak**: tombolnya tidak muncul, dan
alasannya ditulis apa adanya. Tautannya tetap terbit dan bisa disalin untuk
dikirim lewat saluran lain — tidak ada nomor bukan penghalang.

Kartu lamaran juga mendapat kolom **Screening WA** berisi keadaan tautan
terakhir: belum dikirim · terkirim, belum dibuka · dibuka, belum dijawab ·
setuju · tidak bersedia · kedaluwarsa.

**File utama:** `src/lib/whatsapp.ts` (murni) · `src/lib/screening.ts`
(`keadaanScreening()`) · `src/app/hrd/lamaran/LamaranList.tsx` (`PanelWa`) ·
`src/app/hrd/lamaran/page.tsx` · `scripts/cek-whatsapp.ts` (43 pemeriksaan baru)

**Migrasi:** tidak ada.

**Invariant:** lima, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Tombol
buka WhatsApp"* — aplikasi tidak pernah mengirim WhatsApp sendiri · nomor
meragukan tidak ditebak, tombolnya mati beserta alasannya · nomor ditampilkan
dalam bentuk internasional, bukan `08…` · naskah tidak menjanjikan tes karena
setuju belum berarti lolos · keadaan tautan dihitung, bukan disimpan sebagai
status lamaran.

**Belum:** penampung jawaban untuk ditinjau HRD (jawabannya sudah tersimpan,
layarnya belum ada), tiga tahap baru di `tahap.ts`, dan pengiriman tautan
screening lewat email dari aplikasi.

### Form screening — sisi kandidat

Halaman baru **`/s/[token]`**, di luar `middleware.ts` seperti `/t/**`. Kandidat
membaca naskah perjanjian, mengoreksi empat isian bakunya, menjawab pertanyaan
screening, lalu menekan setuju — atau menyatakan tidak bersedia, lewat tautan
teks yang minta konfirmasi dulu.

Ini menyambung rantai yang selama ini patah: antara "lolos screening CV" dan
"kirim link tes" tidak ada jalan bagi kandidat menyetujui apa pun, jadi kedua
langkah itu dilewati.

**File utama:** `src/lib/screening.ts` (`periksaIsianKandidat()`, murni) ·
`src/lib/screening-link.ts` · `src/lib/screening-token.ts` · `src/app/s/[token]/` ·
`src/app/api/screening/[token]/route.ts` ·
`src/app/api/hrd/screening/tautan/route.ts` · `scripts/cek-screening.ts`
(32 → 81 pemeriksaan)

**Migrasi:** `20260820120000_jawaban_screening` — enum `StatusScreening`, tabel
`screening_submissions`

**Invariant:** delapan, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian
*"Tautan screening & jawaban kandidat"* — kunci tautan screening diturunkan
terpisah dari kunci sesi tes · membuka tautan tidak mengubah apa pun, hanya
tombol yang mengubah · naskah dibekukan saat tautan diterbitkan, bukan saat
dijawab · sekali dijawab tidak bisa diubah, kiriman kedua ditolak bukan menimpa ·
`KEDALUWARSA` dihitung, bukan disimpan · jenjang & posisi hanya diwajibkan kalau
daftarnya ada isinya · isian diperiksa fungsi murni yang sama di layar dan di
server · alasan menolak teks bebas, bukan daftar pilihan karangan.

**Belum:** tombol "buka WhatsApp" di sisi HRD (endpointnya sudah ada, tombolnya
belum), penampung jawaban untuk ditinjau HRD, dan tiga tahap baru di `tahap.ts`.
Alurnya juga **belum pernah dijalankan terhadap database** — tiga migrasi masih
menunggu.


### Form screening — sisi HRD

Halaman baru **`/hrd/screening`**. HRD menyusun naskah perjanjian awal beserta
pertanyaan screening lewat layar, tanpa perintah terminal. Tujuh bentuk jawaban,
bisa diurutkan, dengan tombol Pratinjau yang menampilkan hasilnya seperti yang
akan dilihat kandidat.

**File utama:** `src/lib/screening.ts` (aturan, murni) · `src/lib/screening-store.ts`
(penyimpanan) · `src/app/hrd/screening/` · `src/app/api/hrd/screening/` ·
`scripts/cek-screening.ts`

**Migrasi:** `20260820000000_form_screening` — enum `BentukJawaban`, tabel
`screening_forms` & `screening_questions`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Form
screening berversi, dan versi terbit tidak pernah disunting"* — versi terbit
dibekukan · nomor versi diberikan saat terbit · draf maksimal satu · empat isian
baku bukan pertanyaan · naskah disimpan sebagai teks bukan HTML · pemeriksaan
penerbitan jalan di server, bukan hanya di layar.

**Pengecualian yang disengaja:** ini menyimpang dari aturan "data psikometri
adalah berkas, bukan kode". HRD mengoperasikan aplikasi ini sepenuhnya lewat UI;
naskah yang perlu terminal untuk memperbaruinya tidak akan pernah diperbarui.

### Lowongan rinci

`positions` kini menyimpan **jenjang jabatan**, **posisi**, **tanggal buka/tutup**,
**jumlah dicari**, dan **paket tes**. Penyuntingnya di `/hrd/lowongan`.

Akibat praktisnya: saat HRD membuat link, tes **terisi otomatis** dari paket
lowongan — menghapus satu langkah manual yang berulang di tiap kandidat.

**File utama:** `src/lib/lowongan.ts` (aturan, murni) · `src/lib/posisi.ts` ·
`src/app/hrd/lowongan/` · `src/app/api/hrd/lowongan/[id]/route.ts` ·
`src/app/hrd/lamaran/` (pengisian otomatis) · `scripts/cek-lowongan.ts`

**Migrasi:** `20260819000000_lowongan_rinci` — lima kolom pada `positions`,
tabel `position_tests`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Rincian
lowongan"* — perbandingan tanggal memakai WIB bukan UTC (tanggal tutup termasuk
hari itu sendiri) · `isActive` menang atas tanggal · semua kolom baru boleh
kosong · `Position.name` tidak ikut dirinci · paket dirujuk lewat kode test
bukan id · paket adalah usulan, bukan paksaan.

### Penataan dokumen

Tujuh masalah dibereskan. Rinciannya di [README.md](README.md) bagian *Riwayat
penataan*; yang perlu diingat tiga:

- **`CLAUDE.md` jadi pemilik tunggal seluruh invariant.** Berkas lain merujuk
  namanya, tidak menuliskan isinya. Isi yang sama di dua tempat pasti menyimpang,
  dan penyimpangannya tidak menimbulkan error — hanya dua dokumen yang
  sama-sama terlihat benar.
- **Pernyataan basi diperbaiki.** `CLAUDE.md` menyebut "tidak ada pengiriman
  email", padahal `src/lib/mailer.ts` memakai nodemailer dan benar-benar
  mengirim. Yang tetap benar: aplikasi tidak pernah mengirim WhatsApp, dan link
  tes hanya lewat email.
- **Pertentangan soal CV ditandai.** `acuan-teknis.md` memutuskan CV *tidak*
  disimpan; rencana yang lebih baru memutuskan sebaliknya, karena HRD kini
  menyaring tiga kali. Bagian lama diberi tanda tidak berlaku, tidak dihapus —
  hitungan ruangnya masih dipakai.

---

## Sebelum 20 Agustus 2026

Riwayat lengkapnya ada di git log dan di `rencana-pengembangan.md`. Tonggak
yang perlu diingat:

| Tanggal | Yang masuk |
|---|---|
| 19 Agu 2026 | Kraepelin bentuk kotak: skor hanya dari benar & salah, tanpa koreksi selisih pindah (keputusan HRD) |
| 19 Agu 2026 | Tujuh berkas `.md` dirapikan jadi empat di `docs/` |
| 18 Agu 2026 | Kraepelin bentuk kotak dipilih HRD sebagai yang dipakai; norma Kecepatan & Ketelitian 1–7 masuk |
| 14 Agu 2026 | Corong rekrutmen dihitung, tidak disimpan (`src/lib/tahap.ts`); daftar lowongan jadi data |
| 13 Agu 2026 | Catatan pengiriman surat + daftar gagal terkirim |
