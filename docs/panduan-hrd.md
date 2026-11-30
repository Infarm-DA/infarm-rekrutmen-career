# Panduan pemakaian Infarm Rekrutmen untuk HRD

Panduan ini mengikuti perjalanan seorang pelamar: dari lowongan dibuka sampai
hasil psikotesnya dikirim ke user yang meminta. Nama tombol, tab, dan menu
ditulis **tebal**, persis seperti di layar.

Semua gambar diambil dari server percobaan, dengan nama dan alamat contoh
(berawalan "UJI-PANDUAN —"). Di layar Anda, isinya data pelamar sungguhan.

Keadaan sesudah rilis **psikotes & tes teknis satu link** (keputusan HRD 9g–9i,
disusun 31 Oktober 2026).

> **Yang baru di rilis ini, ringkasnya:**
>
> - Psikotes dan tes teknis dikirim dalam **satu link**, di satu tab **Psikotes & Tes
>   teknis**, dan diputuskan **sekali**: Pindahkan ke Interview · Cadangkan · Tidak lolos
>   (bagian 5–6).
> - Prescreening WhatsApp **tidak dicatat lagi** — langsung Pindahkan ke Psikotes ·
>   Cadangkan · Tidak lolos, juga untuk banyak kandidat sekaligus (bagian 4).
> - **Tidak lolos final**: "Buka lagi" tidak ada lagi, dan ada langkah konfirmasi akhir
>   (bagian 8).
> - **Perpanjang link** menggantikan "Buka kembali" dan "Lihat link tes" (bagian 5).
> - **Paket tes lowongan terkunci** setelah link pertama terkirim (bagian 1).
> - **Detail kandidat** menggantikan Rincian / Rincian lamaran / Ubah data & posisi.
> - **Mengundurkan diri** wajib memilih alasan; tombol Cadangan menjadi **Cadangkan**.
> - Template undangan perlu disunting sekali dengan `{{isi_tes}}` dan `{{aturan_waktu}}`
>   (bagian 2).
>
> Sebagian gambar di panduan ini masih menunjukkan layar sebelum rilis; yang sudah tidak
> berlaku dibuang, dan gambar baru menyusul.

> **Pembaruan 30 November 2026 — rilis 3 + versi kecepatan.** Panduan lengkap yang
> diperbarui ada di Notion: "Panduan HRD — Rekrutmen Infarm" (bagian 00–18, 98, 99).
> Ringkasnya:
>
> - **Lamaran ganda.** Kapsul kuning **Lamaran ganda** muncul di kedua lamaran orang yang
>   sama di posisi yang sama; tekan kapsulnya untuk pindah ke pasangannya. Tandai lamaran
>   yang **tertinggal** lewat **⋯ → Tandai sebagai ganda** (2 klik). Lamaran itu hilang dari
>   tab, tidak dihapus, linknya dimatikan, kandidat tidak diberi tahu. Batalkan lewat
>   **Detail kandidat** lamaran utama → **Riwayat lamaran kandidat ini** → **Batalkan tanda
>   ganda**. Lamaran yang sedang mengerjakan tes tidak bisa ditandai.
> - **Pernah melamar … lalu** (kapsul cokelat muda) + bagian **Riwayat lamaran kandidat
>   ini** di Detail kandidat. HRD yang memutuskan; kandidat tidak diberi tahu.
> - **Pakai hasil psikotes lama** atau **Psikotes ulang** — ditanyakan di jendela Kirim link
>   psikotes untuk orang yang pernah ikut psikotes. **Minta psikotes ulang** di Tinjau hasil
>   menerbitkan link baru (link lama mati).
> - **Link psikotes kedua ditolak** untuk orang yang sama di posisi yang sama. **Input
>   lamaran** mencocokkan **nomor HP** juga, bukan hanya email.
> - Tombol **Loloskan ke Psikotes** (dulu Pindahkan ke Psikotes). Garis waktu menulis
>   pelakunya: **oleh {nama HRD}**, **oleh kandidat**, atau **oleh sistem**.
> - **Ubah tes / Tambah tes** saat tes teknis sudah terbuka: tes teknis tetap jalan, tes baru
>   langsung bisa dikerjakan, kandidat bebas urutan. **HRD wajib mengabari kandidat sendiri**
>   (WhatsApp/email).
> - **⋯ → Link tes…** menggantikan Perpanjang link · Salin link · Kirim ulang undangan di tab
>   Psikotes & Tes teknis (link kedaluwarsa: tombol **Perpanjang link** di baris).
> - Template pesan tidak lagi menawarkan `{{tenggat}}` (Tes teknis, Tidak lolos) dan
>   `{{link}}` (Tidak lolos).
> - Tampilan baru: Pengaturan lowongan (tiga kelompok), Dokumen (maks. 3 lowongan + "dan N
>   lowongan lainnya"), Template pesan, Surat belum terkirim, Psikotes → Tes, halaman sesi.
>   Keterangan panjang di tanda **ⓘ**.
> - Versi kecepatan: kadang muncul **Memuat…** sebentar. Jendela tidak muncul → muat ulang
>   halaman (F5).

---

## Daftar isi

0. [Sebelum mulai](#0-sebelum-mulai)
1. [Sebelum memproses lowongan pertama](#sebelum-memproses-lowongan-pertama)
2. [Membuka lowongan dan mengatur rinciannya](#1-membuka-lowongan-dan-mengatur-rinciannya)
3. [Menyiapkan soal prescreening dan template pesan](#2-menyiapkan-soal-prescreening-dan-template-pesan)
4. [Lamaran masuk dan Inbox](#3-lamaran-masuk-dan-inbox)
5. [Lolos CV: prescreening lewat WhatsApp](#4-lolos-cv-prescreening-lewat-whatsapp)
6. [Psikotes & Tes teknis: mengirim link dan membantu kandidat](#5-psikotes--tes-teknis-mengirim-link-dan-membantu-kandidat)
7. [Membaca hasil psikotes & tes teknis dan memutuskan](#6-membaca-hasil-psikotes--tes-teknis-dan-memutuskan)
   - [Interview: menjadwalkan, penilai, dan memutuskan](#6a-interview-menjadwalkan-penilai-dan-memutuskan)
8. [Mengirim hasil ke user peminta](#7-mengirim-hasil-ke-user-peminta)
   - [Norma & tafsir (administrator)](#7a-norma--tafsir-administrator)
9. [Tidak lolos, Mengundurkan diri, Cadangan](#8-tidak-lolos-mengundurkan-diri-cadangan)
   - [Halaman Kandidat: yang perlu dikerjakan & waktu per tahap](#8a-halaman-kandidat-yang-perlu-dikerjakan--waktu-per-tahap)
   - [Formulir data diri yang baru](#8b-formulir-data-diri-yang-baru)
10. [Yang sering ditanyakan & kalau ada masalah](#9-yang-sering-ditanyakan--kalau-ada-masalah)
11. [Yang tidak boleh dilakukan](#10-yang-tidak-boleh-dilakukan)

---

## 0. Sebelum mulai

### Masuk

Buka alamat aplikasi, isi **Email** dan **Password**, lalu tekan **Masuk**. Lupa
password? Hubungi administrator, karena password tidak bisa diatur ulang sendiri.

![Halaman masuk](panduan/gambar/00-masuk.png)
*Halaman masuk.*

### Menu di bilah atas

| Menu | Untuk apa |
|---|---|
| **Kandidat** | Ringkasan: yang perlu dikerjakan, posisi kandidat, waktu per tahap, dan daftar orang yang pernah dikirimi link tes |
| **Progress rekrutmen** | Tempat kerja sehari-hari: semua pelamar, dibagi per tahap |
| **Surat belum terkirim** | Email yang gagal berangkat. Angka merah = ada yang perlu dikirim ulang |
| **Pengaturan lowongan** | Membuka lowongan, mengatur rinciannya, menyusun soal |
| **Template pesan** | Bunyi bawaan pesan WhatsApp dan email |
| **Psikotes** | Daftar tes, video instruksi, dan simulasi |

Di pojok kanan ada nama Anda. Tekan nama itu untuk membuka **Akun saya**
(ganti sandi) dan **Keluar**. Administrator juga melihat **Pengguna** di sana.

> **Perlu diingat — menu terpotong di layar kecil.** Pada laptop berlayar
> sempit, **Template pesan** dan **Psikotes** bisa tidak terlihat.
> **Cara mengatasi:** geser deretan menu ke kanan (gulir dengan touchpad), atau
> perkecil tampilan peramban (Ctrl + tanda minus).

### Kebiasaan harian

1. **Pagi, saat mulai kerja:** buka **Progress rekrutmen**, lalu tekan **Tarik
   email**. Lamaran yang masuk ke email HRD sejak kemarin akan muncul di tab
   **Inbox**.
2. **Siang hari:** tekan **Tarik email** sekali lagi.
3. Lihat angka merah di menu **Surat belum terkirim**. Kalau ada, buka dan kirim
   ulang (lihat bagian 9).

> **Perlu diingat — penarikan otomatis sedang diperbaiki.** Seharusnya aplikasi
> menarik email sendiri setiap pagi. Saat ini fitur itu belum berjalan, jadi
> lamaran *hanya masuk kalau ada yang menekan Tarik email*.
> **Cara mengatasi:** jadikan dua kali sehari (pagi dan siang) kebiasaan, sampai
> ada kabar bahwa penarikan otomatis sudah jalan.

---

## Sebelum memproses lowongan pertama

Kerjakan daftar ini sekali, sebelum meloloskan pelamar pertama.

- [ ] *Bereskan lowongan yang sudah lewat tanggal tutup.* Saat ini ada tiga
  lowongan yang tanggal tutupnya sudah lewat tapi saklarnya masih menyala (Data
  Analyst Internship, Freelance Telemarketing, Staff Content Creator). Buka
  **Pengaturan lowongan** → **Lowongan**. Kalau sudah tidak dipakai, matikan
  saklarnya (**Tutup lowongan**). Kalau masih dipakai, tekan **Rincian** dan
  ubah tanggal tutupnya.
- [ ] *Buka lowongan yang sungguhan dibutuhkan* (bagian 1).
- [ ] *Tentukan prescreening tiap lowongan.* Mau ditanya dulu lewat WhatsApp
  sebelum psikotes? Kalau ya, susun soalnya (bagian 2) **dan** tulis template
  WhatsApp-nya. Kalau tidak, biarkan keduanya kosong — pelamar lowongan itu
  langsung masuk tahap Psikotes.
- [ ] *Tulis template prescreening WhatsApp* untuk setiap lowongan yang memakai
  prescreening. Saat ini baru lowongan TRIAL yang punya.
- [ ] *Isi link SoW* (Google Docs) di Rincian lowongan kalau pelamar perlu
  membaca ketentuan kerja. Pastikan akses dokumennya "Siapa saja yang memiliki
  link".
- [ ] *Isi user peminta* di setiap lowongan: siapa yang ikut interview dan
  siapa yang menerima hasil — dan hasil apa saja (**Prescreening**, **Hasil tes**). Tanpa user peminta, hasil tes tidak bisa dikirim ke siapa pun. Di
  lowongan TRIAL, baru satu dari tiga user yang dicentang menerima hasil
  psikotes.
- [ ] *Satu akun per orang.* Saat ini HRD memakai akun bersama. Minta
  administrator membuatkan akun untuk tiap orang, supaya catatan "siapa yang
  mengirim/memutuskan" benar dan peringatan "sedang dibuka HRD lain" bekerja.
- [ ] (Opsional) Isi **Departemen** lowongan.

---

## 1. Membuka lowongan dan mengatur rinciannya

### Membuka lowongan

1. Buka **Pengaturan lowongan** → tab **Lowongan**.
2. Tekan **+ Buka lowongan baru**. Di jendela yang muncul isi **Jenjang
   jabatan** dan **Posisi** (keduanya wajib) dan, kalau sudah tahu,
   **Departemen**. Nama lowongan tersusun sendiri dari jenjang + posisi.
3. Tekan **Buka lowongan** — Anda dibawa ke halaman **Rincian** lowongan itu
   untuk mengisi sisanya: jumlah dicari, tanggal buka/tutup, anggaran gaji
   (hanya terlihat HRD), dan paketnya.

> **Sejak 24 Oktober 2026** kartu lowongan lebih ringkas. Saklar buka/tutup,
> **Gabungkan**, dan **Hapus** ada di halaman **Rincian**, bukan di kartu.

![Formulir Buka lowongan baru](panduan/gambar/01-buka-lowongan.png)
*Formulir di kanan. Nama lowongan terbentuk dari jenjang + posisi.*

> **Perlu diingat — nama lowongan dicocokkan dengan subjek email.** Pelamar yang
> menulis subjek "Lamaran - Staff Analis Data - Nama" otomatis terpetakan ke
> lowongan bernama sama. Tulis nama lowongan persis seperti di iklan.

> **Perlu diingat — kartu baru kadang tampak kosong.** Sesaat setelah dibuat,
> kartu lowongan bisa menulis "departemen belum dipilih · dibuka tanpa batas"
> padahal sudah diisi.
> **Cara mengatasi:** muat ulang halaman (F5). Isinya sudah tersimpan.

![Kartu lowongan](panduan/gambar/01-kartu-lowongan.png)
*Kartu lowongan: saklar buka/tutup di pojok, ringkasan isi, tombol Rincian.*

### Mengatur Rincian lowongan

Tekan **Rincian** di kartu lowongan. Semua pengaturan lowongan ada di satu
halaman ini, dan baru tersimpan setelah Anda menekan **Simpan perubahan**
(kecuali bagian user peminta, yang tersimpan setiap kali dicentang).

![Halaman Rincian lowongan](panduan/gambar/02-rincian-lowongan.png)
*Halaman Rincian lowongan. Kotak kanan "Perjalanan pelamar lowongan ini"
menunjukkan tahap mana yang akan dilalui pelamar.*

**User peminta.** Tekan **+ Tambah user**, isi nama, email, jabatan, lalu tekan
**Tambah user**. Atur centangnya:

- **Ikut interview** — otomatis diundang sebagai tamu interview.
- **Terima hasil**: **Prescreening** / **Hasil tes** — bagian mana yang boleh dibaca
  orang itu. **Hasil tes** mencakup psikotes dan tes teknis sekaligus.

**Yang diterima pelamar**, urut sesuai tahapnya:

1. **Prescreening** — pilih **Lewat WhatsApp — jawaban tidak disimpan** (yang
   dipakai sehari-hari), lalu centang soal prescreening dari pustaka kalau ada.
2. **Link SoW (Google Docs)** — tempel link dokumennya. Kosong = tidak
   memakai SoW.
3. **Paket psikotes** — tekan tes yang dipakai, sesuai urutan dikerjakan.
4. **Tes teknis** — dikerjakan lewat **link yang sama** dengan psikotes, dan baru terbuka
   setelah semua psikotesnya selesai. Opsional. Lowongan boleh memakai psikotes saja, tes
   teknis saja, atau keduanya. Tanpa keduanya, tahap Psikotes & Tes teknis dilewati.
5. **Formulir data diri** — ikut undangan interview. Opsional.

Tekan **Simpan perubahan**. Tunggu sampai muncul tulisan "Perubahan
tersimpan."

> **Perlu diingat — kapan pelamar tertahan, kapan dilewati.**
> - Tidak ada soal prescreening **dan** tidak ada template WhatsApp → tahap
>   Lolos CV **dilewati**: pelamar langsung ke tab Psikotes.
> - Ada soal prescreening tapi **belum** ada template WhatsApp → pelamar
>   **tertahan** di Lolos CV dengan tanda "template prescreening belum ada".
>
> Sebagian tulisan di layar (Template pesan dan Dokumen) masih menyebut aturan
> lama "tanpa template langsung ke Psikotes" — yang benar adalah dua butir di
> atas.
> **Cara mengatasi:** setiap kali memasang soal prescreening, langsung tulis
> templatenya juga (bagian 2).

> **Perlu diingat — paket tes terkunci setelah link pertama terkirim.** Sebelum link
> pertama lowongan dikirim, jendela kirim menampilkan ringkasan paket psikotes dan tes
> teknisnya. Sesudahnya, isian tes di halaman ini terkunci dengan keterangan "Dikunci
> karena N kandidat sudah menerima link". Kalau benar-benar perlu diubah, minta
> administrator — perubahannya hanya berlaku untuk kandidat berikutnya; yang sudah
> menerima link tetap memakai isi lama. Tinjau hasil menyebut versi paket yang dipakai
> tiap kandidat.

---

## 2. Menyiapkan soal prescreening dan template pesan

### Menyusun soal prescreening (opsional)

Soal bisa ditulis langsung di template WhatsApp. Pustaka soal berguna kalau Anda
ingin soal yang sama dipakai banyak lowongan dan tersusun rapi bernomor.

1. **Pengaturan lowongan** → tab **Dokumen** → pilih **Prescreening**.
2. Di kanan, isi **Judul prescreening**, tekan **+ Buat prescreening**.
3. Tulis soal di kotak **Teks pertanyaan baru**, pilih bentuk jawabannya, tekan
   **+ Tambah pertanyaan**. Ulangi untuk soal berikutnya.
4. Tekan **Terbitkan & berlakukan**.
5. Kembali ke Rincian lowongan dan centang prescreening ini.

![Menyusun soal prescreening](panduan/gambar/03-prescreening-soal.png)
*Kotak "Pratinjau {{pertanyaan}} di WhatsApp" menunjukkan bunyi soal saat
dikirim.*

**Tes teknis** dan **Formulir data diri** disusun dengan cara yang sama, lewat
tombol **Tes teknis** dan **Formulir data diri** di tab Dokumen. Untuk formulir
data diri, jenis form harus ada lebih dulu (**+ Tambah jenis**).

> **Perlu diingat — versi yang sudah terbit tidak bisa disunting.** Mengubah
> soal yang sudah terbit membuat versi baru. Pelamar yang sudah dikirimi tetap
> memakai versi lama.

> **Perlu diingat — dokumen tes teknis ikut terkunci.** Dokumen tes teknis yang dipakai
> lowongan yang sudah mengirim link tidak bisa disimpan sebagai versi baru. Pakai
> **Gandakan dokumen**, sunting salinannya, lalu pasang di lowongan lain.

### Template prescreening WhatsApp (wajib kalau memakai prescreening)

1. **Template pesan** → **Prescreening** → pilih lowongannya di kiri.
2. Tekan **Buat template**. Kotak terisi contoh awal.
3. Sunting bunyinya. Penanda yang bisa disisipkan:
   - `{{nama}}` — nama pelamar
   - `{{posisi}}` — nama lowongan
   - `{{pertanyaan}}` — soal dari pustaka (opsional)
   - `{{sow}}` — link SoW dari Rincian lowongan
4. Periksa kotak **Pemeriksaan sebelum disimpan** dan pratinjau di kanan.
5. Tekan **Simpan template**.

![Template prescreening WhatsApp](panduan/gambar/03-template-prescreening.png)
*Pratinjau di kanan sudah terisi soal dan link SoW lowongan itu.*

### Template undangan psikotes & tes teknis, dan Tidak lolos (opsional)

Keduanya satu bunyi untuk semua lowongan, terpisah untuk **Email** dan
**WhatsApp** (WhatsApp boleh beberapa versi, dipakai bergiliran). Kalau belum
disimpan, aplikasi memakai naskah bawaan — dan naskah itu sudah sah dipakai.

![Template undangan psikotes](panduan/gambar/03-template-psikotes.png)
*Template undangan. Baris `{{link}}` wajib ada. (Gambar sebelum rilis; penanda baru
belum tampil.)*

Aturan template **Undangan psikotes & tes teknis**:

- `{{link}}` **wajib ada** — di situlah link kandidat disisipkan.
- `{{isi_tes}}` — diisi otomatis menurut lowongan kandidat: "tes psikotes dan tes
  teknis", "tes psikotes", atau "tes teknis". Pakai di kalimat "lolos ke tahap
  `{{isi_tes}}`".
- `{{aturan_waktu}}` — diisi "Setiap tes psikotes memiliki batas waktu yang berjalan
  sejak Anda menekan tombol Mulai." kalau link memuat psikotes; untuk tes teknis saja
  barisnya hilang. Tulis di barisnya sendiri.
- **Nama asli tes tidak boleh disebut** (PAPI, DISC, CFIT, dan seterusnya).
  Kandidat hanya melihat nama samaran "Tes A", "Tes Kerja B".
- **Jangan menulis lama berlaku dalam hari/minggu.** Tulis "24 jam". Link
  sebenarnya berlaku lebih lama; kalimat 24 jam sengaja supaya kandidat tidak
  mengulur.
- Pertahankan kalimat "mohon tidak diteruskan kepada orang lain".

Di pratinjau, pilih **Lowongan kandidat contoh** (Psikotes + tes teknis · Psikotes saja ·
Tes teknis saja) untuk melihat bunyi ketiganya.

> **Sesaat setelah rilis — sunting template yang tersimpan.** Template lama tidak
> berubah sendiri dan masih berbunyi "tes psikotes" untuk semua lowongan. Di saluran
> **Email** dan **setiap versi WhatsApp**: ganti "tes psikotes" pada kalimat "lolos ke
> tahap …" dengan `{{isi_tes}}`; potong kalimat "… pastikan sambungan internet stabil,
> karena waktunya berjalan sejak Anda menekan tombol Mulai." menjadi "… pastikan
> sambungan internet stabil." lalu tulis `{{aturan_waktu}}` di baris baru; periksa
> pratinjau ketiga kombinasi; simpan. **Kirim ulang undangan** untuk kandidat lama tetap
> memakai bunyi surat yang dulu terkirim.

> **Perlu diingat — jangan menulis `{{tenggat}}`.** Tombol sisipannya sudah tidak
> ditawarkan (30 November 2026). Tulis "24 jam" sebagai kalimat biasa.

![Template Tidak lolos](panduan/gambar/03-template-tidak-lolos.png)
*Template Tidak lolos: satu bunyi untuk semua tahap.*

---

## 3. Lamaran masuk dan Inbox

Semua pelamar ada di **Progress rekrutmen**. Tab di bagian atas adalah tahapnya:

**Inbox** · **Lolos CV** · **Psikotes & Tes teknis** · **Interview** ·
**Offering** · **Bergabung**, lalu tab penutup
**Cadangan** · **Mengundurkan diri** · **Tidak lolos**.

Tab **Tes teknis (alur lama)** hanya muncul kalau masih ada kandidat dari sebelum rilis
di sana.

Titik hijau di depan nama tab = ada yang menunggu Anda. Kotak **Posisi** di atas
tabel menyaring satu lowongan.

### Cara lamaran masuk

- **Tarik email** — mengambil lamaran dari email HRD (lihat kebiasaan harian).
- **+ Input lamaran** → **Ketik manual** — untuk pelamar dari referensi, job
  fair, dan lain-lain. Hanya email yang wajib. Ada juga tab **CSV Glints** untuk
  impor dari Glints.

![Input lamaran — Ketik manual](panduan/gambar/04-input-lamaran.png)
*Kotak "Periksa lagi sebelum disimpan" di bawah membacakan ulang isian.*

**Memasukkan kandidat yang sudah diproses di luar aplikasi.** Di **Masuk di
tahap**, pilih **Lolos CV** atau **Psikotes**. Dengan pilihan **Psikotes**, link
tes langsung terbit dan dikirim setelah Anda menekan **Simpan & jalankan** lalu
**Ya, simpan & kirim**. Isi **Tanggal masuk proses** dengan tanggal sebenarnya.

![Input lamaran langsung di tahap Psikotes](panduan/gambar/04-input-tahap-psikotes.png)
*Pilihan "Psikotes" menjalankan tiga langkah sekaligus.*

> **Perlu diingat — beda nama tombol.** Saat tabel Inbox kosong, tulisan di
> layar menyebut "Catat lamaran" dan "Tarik email sekarang". Tombol yang
> dimaksud sekarang bernama **+ Input lamaran** dan **Tarik email**.

> **Perlu diingat — daftar tes tampil berupa kode.** Di Input lamaran tahap
> Psikotes, paket tes tertulis sebagai kode (mis. `KRAEPELIN_KOTAK`). Itu sama
> dengan Tes Kraepelin. Tidak perlu diubah.

> **Perlu diingat — salah ketik bisa dibetulkan.** Jangan mencatat lamaran
> baru. Buka menu **⋯** di baris orangnya → **Detail kandidat** → **Edit**.

![Tab Inbox](panduan/gambar/04-inbox.png)
*Tab Inbox. Tombol utama tiap baris: Pindahkan ke Lolos CV.*

---

## 4. Lolos CV: prescreening lewat WhatsApp

### Memindahkan pelamar ke Lolos CV

- **Satu orang:** tekan **Pindahkan ke Lolos CV** di barisnya.
- **Banyak orang:** centang barisnya, lalu tekan **Pindahkan ke Lolos CV…** di bilah
  yang muncul.

Di jendela **Pindahkan ke Lolos CV**, pastikan **Posisi** tiap orang benar dan
nomor WhatsApp-nya terbaca (di bawah kotak tertulis "terbaca +62 …"). Kotak
**Yang terjadi setelah disimpan** menerangkan ke tab mana orangnya akan pindah.
Tekan **Simpan & pindahkan**. **Tidak ada pesan yang dikirim** dari langkah ini.

![Pindahkan ke Lolos CV](panduan/gambar/05-pindah-lolos-cv.png)
*Posisi wajib dipilih. Nomor dibacakan dalam bentuk internasional.*

![Memilih banyak pelamar](panduan/gambar/05-pilih-massal.png)
*Centang beberapa baris → bilah tindakan muncul di atas tabel.*

### Mengirim prescreening lewat WhatsApp

1. Tab **Lolos CV**. Centang pelamar yang akan dikirimi (atau tekan **Kirim
   prescreening** di satu baris). Dari bilah tindakan, tekan **Kirim
   prescreening…**.
2. Periksa penerima dan pratinjau pesannya. Kalau perlu, **Sunting pesan** untuk
   pengiriman ini saja.
3. Tekan **Siapkan antrean N WhatsApp**. Tunggu sampai selesai.
4. Di jendela **Antrean WhatsApp**, untuk tiap orang: tekan **Siapkan pesan**,
   lalu **Buka WhatsApp**. WhatsApp terbuka dengan pesan sudah terisi — tekan
   kirim di WhatsApp.

![Jendela kirim prescreening](panduan/gambar/06-kirim-prescreening.png)
*Pratinjau memakai data kandidat pertama.*

![Antrean WhatsApp](panduan/gambar/06-antrean-wa.png)
*Antrean: satu per satu, Anda yang menekan kirim di WhatsApp.*

> **Perlu diingat — aplikasi tidak pernah mengirim WhatsApp sendiri.** Yang
> tercatat hanya jam Anda membuka WhatsApp. Beri jeda antar pesan supaya nomor
> HRD tidak ditandai spam.

> **Perlu diingat — tunggu antrean selesai dimuat.** Kalau **Siapkan pesan**
> ditekan terlalu cepat setelah jendela antrean terbuka, pesannya bisa hilang
> lagi.
> **Cara mengatasi:** tunggu sekitar 3 detik sampai daftar lengkap tampil, atau
> tekan **Siapkan pesan** sekali lagi.

> **Perlu diingat — jangan pindah halaman saat "Menyiapkan…".** Kalau halaman
> ditinggal di tengah, sisa antrean berhenti disiapkan.
> **Cara mengatasi:** tunggu sampai selesai. Kalau terlanjur, centang lagi yang
> belum masuk antrean dan siapkan ulang. Antrean yang sudah tersimpan bisa
> dilanjutkan lewat tombol **Antrean WhatsApp: … lanjutkan** di atas tabel.

### Memutuskan setelah prescreening

Setelah WhatsApp dibuka, barisnya berbunyi "Dikirim lewat WA · menunggu
jawaban". Baca jawaban kandidat di WhatsApp, lalu putuskan langsung dari barisnya
— atau centang banyak kandidat dan pakai bilah tindakan:

- **Loloskan ke Psikotes** — kandidat pindah ke tab **Psikotes & Tes teknis**. Tidak
  mengirim apa pun.
- **Cadangkan** — ditahan dulu (bagian 8).
- **Tidak lolos** — alasan dari daftar, cara mengabari, lalu konfirmasi akhir (bagian 8).

Jawaban, sikap SoW, dan catatan **tidak dicatat** di aplikasi; jawabannya tetap ada di
WhatsApp. Keputusan massal boleh untuk siapa saja, termasuk yang sudah menjawab.

Untuk prescreening **lewat aplikasi**, jawabannya tersimpan: tekan **Tinjau hasil**, baca
jawabannya, lalu pakai tombol keputusan yang sama di bawah jendela. Kalau linknya
kedaluwarsa sebelum dijawab, pakai **Perpanjang link** (bagian 5). "Batalkan lolos CV"
tidak ada lagi.

---

## 5. Psikotes & Tes teknis: mengirim link dan membantu kandidat

Satu kandidat menerima **satu link** untuk psikotes dan tes teknis lowongannya, dengan
**satu masa berlaku**. Urutan di dalam link: data diri (sekali saja) → psikotes → tes
teknis. Tes teknis terkunci sampai semua psikotes selesai.

### Mengirim link

1. Tab **Psikotes & Tes teknis**. Chip **Belum dikirim** menyaring yang belum dikirimi.
2. Tekan **Kirim link psikotes** di barisnya (untuk lowongan tes teknis saja tombolnya
   **Kirim link tes teknis**), atau centang banyak orang.
3. Pilih saluran:
   - **Email** (bawaan) — tercatat terkirim/gagal, yang gagal muncul di
     **Surat belum terkirim**.
   - **WhatsApp** — antrean seperti prescreening, tanpa catatan terkirim.
4. Kalau ini **link pertama** lowongan itu, jendelanya menampilkan ringkasan paket
   psikotes dan tes teknis beserta keterangan "Setelah link pertama terkirim, isian ini
   dikunci". Periksa paketnya sungguh-sungguh.
5. Periksa pesannya. Tekan **Kirim 1 email**, lalu pada penegasan, periksa nama dan
   alamat sekali lagi dan tekan **Ya, kirim sekarang**.

![Kirim link psikotes](panduan/gambar/07-kirim-link-psikotes.png)
*Paket tes mengikuti Rincian lowongan. Kandidat hanya melihat nama samaran. (Gambar
sebelum rilis.)*

![Penegasan sebelum email berangkat](panduan/gambar/07-penegasan-email.png)
*Penegasan menyebut siapa dan ke alamat mana.*

> **Perlu diingat — link berlaku 7 hari, pesan menyebut 24 jam.** Disengaja,
> supaya kandidat tidak menunda. Kandidat yang terlambat sehari masih bisa
> mengerjakan. Halaman kandidat sengaja tidak menyebut tanggal berlakunya.

### Yang dilihat kandidat

Kandidat membuka link, mengisi data diri, lalu mengerjakan tes satu per satu dari
daftar tes. Waktu tiap tes psikotes baru berjalan saat kandidat menekan **Mulai tes
sekarang**. Pada Tes Kerja B (CFIT), tiap bagian punya video instruksi dan baru dimulai
saat kandidat menekan **Mulai bagian 1**, **Mulai bagian 2**, dan seterusnya.

Setelah psikotes terakhir selesai, kandidat kembali ke daftar tes. Tes teknis sekarang
terbuka dengan tombol **Lanjut ke Tes teknis** dan keterangan "Satu tes lagi: Tes
teknis. Selesaikan sebelum masa berlaku link habis." Tes teknis tidak punya batas waktu
selain masa berlaku link, jawabannya tersimpan otomatis selama diketik, dan hanya bisa
dikirim satu kali. Namanya di layar kandidat tetap "Tes teknis".

Panel informasi di daftar tes menyesuaikan lowongannya: psikotes saja, psikotes + tes
teknis ("Informasi penting pelaksanaan tes"), atau tes teknis saja ("Informasi penting
pelaksanaan tes teknis", tanpa poin batas waktu).

![Halaman pembuka kandidat](panduan/gambar/08-kandidat-pembuka.png)
*Kandidat melihat "Tes A", "Tes B", … bukan nama asli tesnya. (Gambar sebelum rilis.)*

![Formulir data diri kandidat](panduan/gambar/08-kandidat-data-diri.png)
*Email dan nomor sudah terisi dari lamaran; posisi tidak bisa diubah kandidat.*

![Soal Tes Kerja A](panduan/gambar/08-tes-kraepelin_kotak-soal.png)
*Tes Kerja A (Kraepelin): aba-aba "pindah" diucapkan, tidak ada jam di layar.*

![Layar bagian CFIT](panduan/gambar/08-tes-cfit-bagian.png)
*Layar bagian Tes Kerja B: video instruksi, waktu belum berjalan.*

![Soal CFIT](panduan/gambar/08-tes-cfit-soal.png)
*Soal bergambar, dengan tombol Perbesar gambar.*

### Memantau

Setiap baris berlencana keadaan, beserta kanal pengirimannya (Email/WA):

**Belum dikirim** · **Terkirim** · **Dibuka** · **Mengerjakan psikotes** · **Psikotes
selesai, tes teknis belum** · **Selesai** · **Kedaluwarsa**.

"Dibuka" berarti kandidat sudah **mengisi data diri** — sekadar membuka halaman tidak
dihitung, karena pemindai antivirus juga membuka link. Chip di atas tabel menyaring
menurut lencana yang sama.

### Membantu kandidat yang bermasalah

Tombol bantuan ada di menu **⋯** pada baris kandidat. Buka sesi, Lihat link tes, Buat
link baru, Batalkan sesi, dan Tambah waktu **tidak ada lagi** di tab ini.

| Masalah | Tombol | Yang terjadi |
|---|---|---|
| Kandidat kehilangan pesannya | **⋯ → Link tes…** → **Salin link** | Link yang **sama** ditampilkan untuk dikirim ulang lewat WhatsApp. Pembukaannya tercatat atas nama Anda |
| Link hampir/sudah kedaluwarsa, tes belum selesai | **Perpanjang link** | Pilih tanggal + jam baru (bawaan 23.59 WIB), alasan boleh kosong. Psikotes dan tes teknis diperpanjang sekaligus, linknya tetap sama. Tidak ada surat — kabari kandidat sendiri |
| Email tidak sampai / alamat salah ketik | **Detail kandidat** → **Edit** (betulkan alamat), lalu **⋯ → Link tes…** → **Email** | Email dikirim ulang dengan link yang sama dan bunyi surat yang dulu |
| Link diduga bocor ke orang lain | **Ganti link** di **Detail kandidat** — **khusus administrator**, alasan wajib | Link lama **langsung mati**; link baru ditampilkan dengan **Salin** dan pilihan kirim ulang |

> **Perlu diingat — Perpanjang link hanya untuk yang belum selesai.** Tes yang sudah
> dikirim kandidat tidak bisa diulang, supaya waktunya sama untuk semua kandidat.

> **Perlu diingat — lencana merah "Link baru belum dikirim".** Muncul kalau link
> sudah diganti tetapi link barunya belum dikirim ke kandidat. Link lama sudah
> mati, jadi kandidat tidak bisa masuk.
> **Cara mengatasi:** tekan **Kirim link baru** di barisnya. Lencananya hilang sendiri
> setelah email terkirim atau WhatsApp dibuka.

---

## 6. Membaca hasil psikotes & tes teknis dan memutuskan

Begitu kandidat menyelesaikan psikotes **dan** tes teknisnya, lencananya **Selesai**.
Tekan **Tinjau hasil**.

### Cara membaca jendela Tinjau hasil

- **Bagian atas jendela** (tetap terlihat saat digulir): nama kandidat,
  **Lowongan**, email, dan kapan tesnya **Selesai**. Di bawahnya keadaan
  keputusan — "Menunggu keputusan HRD", atau "Diputuskan **Lanjut interview** ·
  tanggal · nama". Di kanan: tombol **Kirim hasil ke user** dan ✕.
- **Tab:** **Prescreening**, lalu satu tab per tes psikotes, dengan nama asli dan nama
  samarannya ("Tes CFIT Tes Kerja B"), lalu tab **Tes teknis** berisi jawabannya.
  Lencana kuning **"1 catatan"** (atau "perlu diperiksa") di sebelah nama tab = ada
  catatan yang perlu dibaca di tab itu.
- **Label versi paket** menyebut paket yang dipakai kandidat itu, misalnya "PAPI · DISC ·
  CFIT + Tes teknis 'Excel dasar' v2".
- **Bilah tipis di bawah tab** menyebut tabel penilaian yang dipakai
  ("Dihitung dengan norma … versi …") dan mengingatkan: skor DISC, PAPI, dan
  Belbin hanya bermakna untuk orang itu sendiri — *jangan dibandingkan antar
  kandidat*. IQ CFIT pengecualian: catatan "boleh dibandingkan antar kandidat"
  ada di bawah angka IQ.
- *Kotak kuning* **Perlu diperhatikan** berisi catatan perhitungan. Bacalah
  sebelum memutuskan.
- **Bagian yang terlipat** (tanda ▶) cukup ditekan untuk dibuka. Isinya tidak
  hilang — hanya dilipat supaya halaman tidak terlalu panjang.

Yang perlu diketahui per tes:

- **PAPI** — tabel dua puluh faktor per area (bilah abu-abu: PAPI tidak punya
  skor baik/buruk). Radar ada di balik **Tampilkan radar**. Di bawahnya rincian
  per area; area pertama dan faktor pertamanya terbuka. **"Kalau skornya
  rendah"** dan **"Kalau skornya tinggi"** keduanya terlipat: PAPI tidak punya
  batas rendah/tinggi, jadi aplikasi tidak memilihkan salah satunya — baca
  keduanya bersama skornya.
- **CFIT** — IQ besar (ditulis "angka/90", 90 = ambang HRD), jumlah benar,
  kategori beserta penjelasannya, lalu tabel per bagian (benar, salah, kosong,
  persen).
- **Kraepelin** — skala Kecepatan & Ketelitian 1–7, penjelasan kombinasinya,
  dan grafik per bagian: abu tua = benar, merah muda = salah.
- **DISC** — tiga grafik dengan nilai tertulis di setiap titik; kartu profil
  tepat di bawah grafiknya.
- **Belbin** — radar sembilan peran (garis lurus antar sumbu), tabel skor, dan
  tiga peran terkuat.

![Tinjau hasil — tab Prescreening](panduan/gambar/09-tinjau-hasil.png)
*Tab Prescreening: keputusan, sikap SoW, catatan.*

![Tinjau hasil — tab CFIT](panduan/gambar/09-tinjau-cfit.png)
*Tab CFIT: IQ, kategori, dan penjelasannya.*

> **Perlu diingat — tafsir PAPI sedang diperbaiki.** Saat ini tab PAPI
> menampilkan grafik dan skor tiap faktor, tetapi *kalimat penjelasan per
> faktor belum muncul*, dan ada catatan kuning "tidak punya rentang yang
> cocok". Gambar contoh tab PAPI menyusul setelah perbaikan.
> **Cara mengatasi:** sementara itu, baca PAPI dari skor dan grafiknya saja,
> atau tunda keputusan yang bergantung pada tafsir PAPI sampai perbaikan
> selesai.

### Memeriksa jawaban kandidat (saklar Ringkasan | Jawaban)

Di bilah tipis bawah tab tes ada saklar **Ringkasan | Jawaban**. Jendela selalu
dibuka di **Ringkasan**. Tekan **Jawaban** untuk melihat soal dan jawaban
kandidat satu per satu. Jawaban ini **hanya untuk HRD** — tidak ikut terkirim ke
user peminta, dan tidak pernah tampil di halaman user.

Di bilah yang sama ada **baris pemeriksaan**. Saat tab dibuka, aplikasi
menghitung ulang skornya dari jawaban yang tersimpan:

- **"Dihitung ulang dari N jawaban: cocok dengan hasil tersimpan"** (hijau,
  bertanda centang) — skor yang tampil memang hasil perhitungan aplikasi atas
  jawaban kandidat itu.
- **"… TIDAK COCOK …"** (merah) — ada yang tidak beres pada datanya.
  **Jangan memutuskan memakai hasil ini**; laporkan ke administrator beserta
  nama kandidat dan tesnya.
- **"Tidak bisa dihitung ulang: …"** (abu-abu) — misalnya sesi simulasi, atau
  hasil yang belum dihitung. Sebabnya ditulis di sana.

Yang terlihat per tes:

- **CFIT** — daftar 50 soal dengan gambar kecilnya (tekan untuk memperbesar),
  kunci, jawaban kandidat, dan statusnya. Saringan di atas: Benar, Salah, Kunci
  ganda kurang huruf, Tidak dijawab, dan per bagian. Tombol **"Lihat N soal
  ini"** di kotak kuning langsung membuka soal-soal berkunci ganda yang hanya
  dijawab satu huruf.
- **Kraepelin** — kotak bernomor untuk setiap soal, dikelompokkan per bagian.
  Satu bagian = jarak antara dua kali menekan PINDAH, jadi panjangnya
  berbeda-beda. Abu tua = benar, merah muda = salah, bergaris = dilewati saat
  pindah bagian, bergaris putus = tidak dicapai. Tekan satu kotak untuk melihat
  soalnya persis seperti di layar kandidat, beserta kunci, jawaban, dan jedanya.
  Di bawahnya ada daftar "Hanya salah & dilewati".
- **PAPI** — 90 pasang pernyataan dengan pilihan kandidat ditandai, dan faktor
  yang mendapat poin. Di Ringkasan, nama faktor bisa ditekan untuk langsung
  melihat soal-soal yang menyumbang skor faktor itu.
- **DISC** — tiap blok: kata-katanya, pilihan Paling/Kurang, dan poin yang
  benar-benar dihitung. Di atasnya jumlah per Line.
- **Belbin** — tabel poin per bagian dan peran, dan kalimat lengkap tiap bagian.

> **Perlu diingat.** Soal Kraepelin berbeda untuk setiap kandidat dan tidak
> disimpan satu per satu; yang tampil disusun ulang dari kode soal kandidat
> itu. Itu hanya ditampilkan kalau pemeriksaannya **cocok**. Kalau tidak,
> tertulis "Soal sesi ini tidak tersimpan — tidak bisa diaudit per soal", dan
> Ringkasannya tetap bisa dibaca.

Tampilan yang sama ada di halaman hasil satu tes (bagian **Jawaban kandidat**,
tombol **Tampilkan jawaban per soal**).

### Memutuskan

Satu keputusan untuk psikotes dan tes teknis sekaligus. Di bagian bawah jendela, tulis
catatan bila perlu, lalu pilih:

- **Pindahkan ke Interview** — kandidat dinyatakan lolos psikotes dan tes teknis, dan
  pindah ke tab Interview. Tidak mengirim apa pun.
- **Cadangkan** — ditahan dulu.
- **Tidak lolos** — alasan dari daftar, cara mengabari, lalu konfirmasi akhir (bagian 8).

Keputusan yang sama bisa dijalankan untuk **banyak kandidat** dari daftar: centang
barisnya, lalu pakai bilah tindakan. Dialog konfirmasinya menyebut nama semua kandidat
yang dipilih.

> **Perlu diingat — keputusan baru bisa diambil setelah psikotes DAN tes teknis
> selesai.** Kandidat yang sedang mengerjakan tidak bisa diputuskan; pada aksi massal ia
> dilewati, dan nama serta alasannya disebut dalam kotak kuning. Pengecualiannya link yang
> sudah **kedaluwarsa**: kandidat boleh Tidak lolos, Cadangkan, atau Anda perpanjang
> linknya. Mengundurkan diri tetap bisa kapan saja.

> **Perlu diingat — keputusan atas hasil tes hanya di tab Psikotes & Tes teknis.**
> Sesudah kandidat pindah ke Interview, keputusannya tidak bisa diubah dari halaman sesi.
> Kalau orangnya ternyata tidak dilanjutkan, pakai **Tidak lolos** di Progress
> rekrutmen.

Sebaiknya kirim hasil ke user peminta (bagian 7) **sebelum** memindahkan, selagi
jendelanya terbuka. Dari tab lain (Interview, Offering, …) hasilnya **hanya dibaca**.

---

---

## 6a. Interview: menjadwalkan, penilai, dan memutuskan

Semua yang terjadi di tahap interview dikerjakan di **Progress rekrutmen → tab Interview**.
Tab **Hasil interview** sudah tidak ada: kandidat yang interviewnya sudah lewat tetap di tab
Interview, dengan keadaan **Perlu keputusan**.

### Isi tab Interview

Chip di atas tabel menyaring keadaan kandidat:

| Keadaan | Artinya | Tombol utama di barisnya |
|---|---|---|
| **Belum dijadwalkan** | lolos tes, jadwal belum dibuat | Atur jadwal & kirim |
| **Terjadwal** | jadwal sudah dibuat, interview belum berlangsung | Jadwalkan ulang |
| **Perlu keputusan** | jam interview sudah lewat, belum diputuskan | Tinjau hasil |
| **Tidak hadir** | ditandai tidak hadir (oleh Anda atau penilai) | Jadwalkan ulang |

Kolom **Jadwal interview** menunjukkan tanggal, jam (WIB), Online/Offline, dan tempat atau
link-nya. Di bawah status tertulis bagaimana kandidat dikabari:
**Undangan terkirim · Email**, **Undangan dibuka · WhatsApp**, atau
**Dikabari di luar aplikasi**. Kalau tertulis **Undangan belum dikirim**, kandidat belum
dikabari.

### Menjadwalkan satu atau banyak kandidat

1. Satu kandidat: tombol **Atur jadwal & kirim** di barisnya. Banyak kandidat: centang
   beberapa (harus **satu lowongan**), lalu **Atur jadwal & kirim undangan…** di bilah hitam.
2. Bagian **Berlaku untuk semua kandidat**: pilih **Offline** (isi alamat/ruangan) atau
   **Online** (tempel link meeting yang Anda buat sendiri), lama interview, dan catatan untuk
   kandidat. Tempat wajib diisi.
3. Bagian **Jadwal per kandidat**: isi tanggal dan jam tiap orang. Jam dipilih dari dua kotak
   (jam dan menit, 24 jam). Untuk banyak orang, pakai **Isi otomatis**: tanggal, jam mulai, dan
   jaraknya (mis. tiap 60 menit), lalu **Terapkan**.
   Kalau tiap kandidat punya link meeting berbeda, isi di baris **Link meeting** di bawah
   jamnya. Yang dikosongkan memakai link di bagian atas.
4. Bagian **Penilai**: user lowongan yang dicentang "ikut interview" sudah tercentang.
   Penilai lain? Tambahkan dulu sebagai user di **Pengaturan lowongan**.
5. Bagian **Kabari kandidat lewat**: **Email**, **WhatsApp (antrean)**, atau **Sudah
   dikabari di luar aplikasi** (tulis caranya, mis. "ditelepon 5/11 pukul 10.15").
6. **Simpan & kirim…**. Sebelum email berangkat, aplikasi menulis **"Akan mengirim N surat,
   sisa jatah M per jam"**. Kalau lebih dari jatahnya, pengiriman ditolak — bagi pilihannya.
   **Simpan jadwalnya saja** menyimpan tanpa mengirim apa pun.

Penilai selalu menerima email beserta undangan kalender dan **Lembar Kandidat** (link untuk
membaca hasil tes dan mengisi penilaian), apa pun cara kandidat dikabari. Formulir data diri
selalu ikut ke kandidat kalau belum diisi.

### Lewat WhatsApp: antrean

Kalau memilih WhatsApp, kandidatnya masuk **antrean WhatsApp** — tombol
**"Antrean WhatsApp: N dari M dibuka — lanjutkan"** di atas tabel. Antrean tetap ada walau
halaman dimuat ulang atau ditutup.

- Tekan **Siapkan pesan** → aplikasi menyusun pesan dari template Undangan interview dan
  jadwal terbaru → **Buka WhatsApp** → Anda sendiri yang menekan Kirim.
- Keterangan baris baru berubah jadi **Undangan dibuka · WhatsApp** saat WhatsApp dibuka.
- Kandidat keluar sendiri dari antrean kalau jadwalnya hilang atau undangannya sudah terkirim
  lewat email.

### Jadwalkan ulang dan Kirim ulang undangan

- **Jadwalkan ulang** (tombol baris atau menu ⋯): jadwal lama tampil dicoret, isi jadwal baru,
  alasan boleh diisi. Jadwal lama dan tanda tidak hadir masuk riwayat, tandanya dihapus, dan
  penilai menerima email **"Perubahan jadwal"** dengan kalender yang diperbarui.
- **Kirim ulang undangan** (menu ⋯): jadwal tidak berubah, hanya kabarnya dikirim lagi ke
  kandidat — lewat email, antrean WhatsApp, atau dicatat "di luar aplikasi". Penilai tidak
  dikirimi ulang.

### Tanda tidak hadir

- **Tandai tidak hadir** (menu ⋯ atau kaki jendela Tinjau hasil) hanya bisa **sesudah jam
  interview mulai**.
- Penilai yang memilih **Kandidat tidak hadir** di Lembar Kandidat juga memberi tanda.
- **Hapus tanda tidak hadir** kalau tandanya keliru. Kandidat bertanda tidak hadir **tidak bisa
  dipindahkan ke Offering** — jadwalkan ulang, atau hapus tandanya dulu.

### Memutuskan: Tinjau hasil → Penilaian interview

Tombol **Tinjau hasil** membuka jendela langsung di tab **Penilaian interview**:

- baris jadwal (tanggal, Online/Offline, tempat), **"N dari M penilai mengisi"**, dan status
  formulir data diri;
- jumlah per rekomendasi: **Lanjut · Ragu-ragu · Tidak lanjut · Kandidat tidak hadir**;
- tabel penilai: rekomendasi, catatan, waktu kirim, dan **"diubah N×"** kalau penilai mengubah
  penilaiannya. Perubahan yang belum Anda lihat ditandai sampai Anda menekan
  **Tandai sudah dilihat**.

Rekomendasi penilai adalah bahan bacaan — Anda boleh memutuskan sebelum semua mengisi.
Tombol di bawah jendela:

| Tombol | Akibatnya |
|---|---|
| **Jadwalkan ulang** | membuka jendela Jadwalkan ulang |
| **Tandai tidak hadir / Hapus tanda** | seperti di atas |
| **Tidak lolos…** | jendela Tidak lolos (alasan dari daftar, kabar Email/WhatsApp/tidak dikabari) |
| **Cadangkan** | kandidat ke tab Cadangan |
| **Pindahkan ke Offering** | dicatat lolos interview, kandidat ke tab Offering. Hanya bisa sesudah jam interview mulai. |

Tombol yang belum bisa ditekan menuliskan sebabnya di atas tombol.

**Begitu Anda memutuskan, penilai tidak bisa mengubah penilaiannya lagi.** Kalau kandidat
dikembalikan dari Cadangan ke Interview, penilaian terbuka lagi.

### Keluar dari Interview membatalkan kalender penilai

Kalau kandidat yang interviewnya **belum berlangsung** ditandai **Tidak lolos**,
**Cadangkan**, atau **Mengundurkan diri**, setiap penilai menerima email
**"Interview dibatalkan"** dan acaranya terhapus dari kalender mereka. Kandidat tidak
menerima email pembatalan ini (kabarnya mengikuti jendela Tidak lolos / Cadangan
masing-masing). Alasan keluar tidak disebut ke penilai.

Kalau pembatalan gagal terkirim, ia muncul di **Surat belum terkirim** sebagai
"Pembatalan interview untuk penilai" dan bisa dikirim ulang dari sana.

### Halaman sesi

Halaman sesi sekarang untuk **Offering** dan **Bergabung** (mencatat penawaran dan tanggal
masuk kerja). Dari tab Interview, jadwal dan keputusan tidak lagi diatur di halaman sesi, dan
tombol **Batalkan sesi** tidak muncul. Halaman sesi tetap bisa dibuka lewat
**Detail kandidat → Buka halaman sesi**.

---

## 7. Mengirim hasil ke user peminta

1. Di jendela **Tinjau hasil**, tekan **Kirim hasil ke user** di kanan atas.
   Jendela kecil **Kirim hasil ke user departemen pengguna** terbuka di atasnya.
2. Centang user yang akan dikirimi, dan bagian yang boleh dibacanya
   (**Prescreening**, **Hasil tes (psikotes & tes teknis)**). Centangnya terisi dari
   pengaturan Rincian lowongan.
3. Atur **Link berlaku** (bawaan 30 hari).
4. Tekan **Kirim ke 1 user** (angkanya sesuai jumlah yang dicentang).

![Kirim hasil ke user](panduan/gambar/10-kirim-hasil-user.png)
*Yang dicentang lebih dulu: user yang belum pernah dikirimi.*

User menerima email berisi link. Link itu dibuka tanpa login, dan isinya
hanya bagian yang diizinkan.

![Halaman yang dibaca user](panduan/gambar/10-halaman-user.png)
*Halaman user: satu tab per bagian.*

Halaman user berlogo **infarm.id Career**. Di bagian atas: nama kandidat,
lowongan, tanggal tes selesai, dan tiga keterangan — **Untuk <nama user>**,
**Rahasia — mohon tidak diteruskan**, dan **Link berlaku sampai <tanggal>**.
Bilah tab tetap terlihat saat digulir. Kalau user mencetak halamannya (Ctrl+P),
semua tes tercetak berurutan, bagian yang terlipat ikut tercetak terbuka, dan
setiap halaman kertas memuat nama kandidat serta tulisan "Rahasia".
*(Gambar contoh halaman user diperbarui menyusul.)*

> **Perlu diingat — yang tidak pernah sampai ke user.** Formulir data diri,
> catatan HRD, dan jawaban prescreening tidak ikut. Dari prescreening, user
> hanya membaca keputusan dan sikap SoW.

> **Perlu diingat — hasil yang sudah dikirim membeku**, termasuk jawaban tes teknis.
> User membaca hasil persis seperti saat dikirim. Tes teknis yang dijawab sesudah
> kiriman terakhir baru tampil setelah Anda mengirim lagi — jadi kirim hasil sesudah
> psikotes dan tes teknis lengkap. Linknya tetap sama.

> **Perlu diingat — banyak kandidat sekaligus.** Di tab Psikotes & Tes teknis, saring satu
> lowongan lewat **Posisi**, centang kandidatnya, lalu pakai **Kirim hasil ke
> user…** di bilah tindakan. Yang sudah pernah menerima semuanya dilewati.

---

## 7a. Norma & tafsir (administrator)

Angka norma, kalimat tafsir, dan aturan profil DISC bisa diubah dari layar,
**hanya oleh administrator**. HRD lain bisa membaca halamannya, tapi tidak bisa
mengubah apa pun. Isinya tetap dari dokumen psikolog/HRD — layar ini cuma jalan
memasukkannya, bukan tempat mengarang kalimat atau angka.

Buka **Psikotes** → tab **Tes** → tombol **Norma & tafsir** di baris tesnya
(PAPI, DISC, Belbin, Kraepelin, CFIT). Halamannya punya empat bagian:
**Norma (angka)**, **Tafsir (kalimat)**, **Aturan profil** (khusus DISC), dan
**Riwayat versi**.

Setiap kali disimpan, aplikasi membuat **versi baru** dan langsung
memberlakukannya. Versi lama tidak dihapus — hasil yang dihitung dengannya
tetap terbaca seperti saat dihitung.

### Mengubah kalimat

1. Buka **Tafsir (kalimat)**, pilih **Ubah kalimat di layar**.
2. Ubah kalimatnya. Kalimat yang dikosongkan **ditolak** — setiap keadaan yang
   bisa dialami kandidat harus punya kalimat.
3. Isi **Alasan perubahan** (wajib, minimal 10 huruf). Kalau kalimatnya sudah
   ditinjau psikolog, centang **Sudah ditinjau psikolog** dan isi nama serta
   tanggalnya. Centang ini cuma keterangan; tanpa centang pun versi tetap
   berlaku.
4. Pilih penerapan (di bawah), lalu **Simpan sebagai versi baru**.

Untuk perubahan banyak sekaligus, pilih **Unggah berkas · format repo**. Berkas
yang sama bisa diunduh per versi di **Riwayat versi**.

> **Perlu diingat — kalimat baru TIDAK mengubah hasil yang sudah ada**, di
> kelima tes, selama Anda memakai pilihan bawaan. Setiap hasil mencatat versi
> kalimat yang dipakainya, dan tetap menampilkan versi itu — di halaman hasil,
> Tinjau hasil, dan halaman user.
>
> | Tes | Di mana kalimatnya disimpan | Hasil yang sudah ada |
> |---|---|---|
> | PAPI, DISC, Belbin | disalin ke dalam hasil saat dihitung | tetap kalimat lama |
> | Kraepelin, CFIT | dipilih saat tampil, dari versi yang tercatat di hasil | tetap kalimat lama |
>
> Cara penyimpanannya berbeda, akibatnya sama. Supaya hasil lama ikut memakai
> kalimat baru, pilih **Perbarui juga hasil yang sudah dihitung, dalam rentang
> waktu** — berlaku untuk kelima tes. Hasil yang dihitung sebelum fitur ini ada
> dibaca sebagai versi 1.

### Mengubah aturan profil DISC

Ada 40 aturan, dan jumlahnya **tetap 40**: aturan bisa diubah, tapi tidak bisa
ditambah atau dihapus. Selagi Anda mengubah, aplikasi memeriksa semua kombinasi
jawaban yang mungkin terjadi, lalu:

- **menolak** perubahan yang membuat suatu kombinasi kehilangan profil;
- **menolak** perubahan yang membuat dua aturan bertumpang tindih, kalau
  sebelumnya keduanya tidak bertumpang tindih;
- **menyebut** kombinasi yang No Profil-nya berubah, per Line, sebelum Anda
  menyimpan.

Pola tanpa profil yang sudah ada sejak dulu (`++++` dan `−−−−`) tetap tanpa
profil sampai psikolog memberi aturannya.

### Tiga pilihan penerapan

| Pilihan | Yang terjadi |
|---|---|
| **Hanya hasil yang dihitung sesudah versi ini berlaku** (bawaan) | Hasil lama tidak berubah — angka dan kalimatnya tetap versi saat dihitung. |
| **Perbarui juga hasil yang sudah dihitung, dalam rentang waktu** | Hasil yang *selesai dikerjakan* di rentang tanggal itu dihitung ulang, bertahap. Hasil yang sudah dikirim ke user **tetap beku**, kecuali Anda memilih **Perbarui juga yang sudah dikirim ke user** (tanpa surat pemberitahuan). |
| **Bandingkan dulu: lama vs baru** | Sebelum menyimpan: aplikasi menghitung hasil di rentang itu dengan versi baru *tanpa menyimpan apa pun*, lalu menyebut berapa yang tampilannya berubah, berapa yang sudah dikirim ke user, dan contoh lama vs baru. |

Kalau ragu, pakai **Bandingkan dulu**, lalu simpan dengan pilihan bawaan.

> **Untuk sementara, sub-pilihan "Perbarui juga yang sudah dikirim ke user"
> TIDAK dipakai.** Kalau dicentang, halaman hasil yang sudah dipegang user
> berubah isinya tanpa penanda apa pun di halaman itu dan tanpa surat — user
> yang membukanya lagi membaca angka atau kalimat lain dari yang dulu
> dibicarakan, tanpa tahu ada yang berubah. Biarkan tidak tercentang. Mengirim
> ulang hasil juga tidak mengganti yang sudah dikirim — kalau user memang perlu
> membaca versi baru, bicarakan dulu dengan admin.

### "Bandingkan dengan versi terbaru" di halaman hasil

Halaman hasil satu tes menyebut versi yang dipakai, misalnya *"Dihitung dengan
norma … versi 4 · tafsir versi 1"*. Kalau versi itu bukan yang berlaku
sekarang, ada tombol **Bandingkan dengan versi terbaru**: hasil yang sama
ditampilkan berdampingan — versi saat dihitung dan versi terbaru. Perbandingan
ini hanya tampilan; hasilnya tidak diubah.

> **Perlu diingat — berkas repo.** Versi yang dibuat lewat layar memang boleh
> berbeda dari berkas di repo. Beri tahu pengembang supaya berkas reponya
> disamakan (unduh dari **Riwayat versi**). Tanpa itu, impor berikutnya dari
> terminal mengembalikan isi lama.

---

## 8. Tidak lolos, Mengundurkan diri, Cadangan

Ketiganya ada di menu **⋯** di setiap tab, dan Tidak lolos serta Cadangkan juga di bilah
tindakan massal.

![Menu tindakan](panduan/gambar/05-menu-tindakan.png)
*Menu ⋯: kelompok pertama berisi Cadangkan · Mengundurkan diri · Tidak lolos. (Gambar
sebelum rilis.)*

### Tidak lolos

**Tidak lolos final, di semua tab.** Tombol "Buka lagi" tidak ada lagi.

Jendela **Tidak lolos** meminta:

- **Alasan** — wajib dipilih dari daftar, di semua tahap; catatan tambahan boleh.
  Alasan tidak pernah sampai ke kandidat. Untuk banyak kandidat, alasan boleh satu
  untuk semua atau ditentukan per kandidat. Di Inbox, posisi tiap kandidat wajib
  dipilih.
- **Kabari kandidat lewat**:
  - **Email** — surat penolakan dikirim aplikasi, tercatat terkirim atau gagal.
  - **WhatsApp** — masuk antrean, Anda yang mengirim.
  - **Tidak dikabari** — hanya dicatat.

Lalu **konfirmasi akhir**: daftar nama, alasan masing-masing, dan cara mengabari, dengan
kotak peringatan (mis. "Kabar penolakan akan langsung dikirim ke N kandidat dan tidak bisa
ditarik kembali."). Centang **Saya sudah memeriksa daftar ini**, lalu tekan **Tidak
loloskan N kandidat**.

![Tidak lolos di Inbox](panduan/gambar/08-tidak-lolos-inbox.png)
*Tidak lolos di Inbox. (Gambar sebelum rilis — konfirmasi akhir belum tampil.)*

> **Perlu diingat — kandidat yang sedang mengerjakan tes tidak bisa ditolak.**
> Tunggu sampai selesai, lalu putuskan lewat **Tinjau hasil**.

> **Perlu diingat — keputusan ini tidak bisa dibatalkan, dan surat penolakan tidak
> bisa ditarik.** Periksa daftar konfirmasinya sungguh-sungguh, terutama pada pilihan
> massal.

### Mengundurkan diri

Untuk kandidat yang menyatakan tidak melanjutkan. Pilih **Mengundurkan diri**, pilih
**alasan** (wajib): Menerima tawaran kerja lain · Gaji/benefit tidak sesuai · Lokasi atau
jarak · Jadwal tidak bisa diikuti · Alasan pribadi/keluarga · Lainnya. Untuk "Lainnya"
catatan wajib diisi; untuk yang lain boleh kosong. Tekan **Catat mengundurkan diri**.
Tidak ada kabar yang dikirim, dan link yang masih hidup tidak dimatikan.

Salah tekan? Buka tab **Mengundurkan diri**, menu **⋯** → **Batalkan
mengundurkan diri**. Kandidat kembali ke tempat semula — **kecuali** yang mundur dari
tahap **Psikotes & Tes teknis**: untuk mereka pembatalannya tidak tersedia.

![Mengundurkan diri](panduan/gambar/11-mengundurkan-diri.png)
*Mengundurkan diri: tidak ada kabar yang dikirim. (Gambar sebelum rilis — daftar alasan
belum tampil.)*

### Cadangan

Untuk kandidat yang ditahan dulu (mis. kuota sudah penuh). Pilih **Cadangkan**, isi
alasan, tekan **Cadangkan**. Kandidat pindah ke tab **Cadangan** (nama tab tetap) dan
tidak menerima kabar apa pun. Bisa untuk banyak kandidat sekaligus di Lolos CV dan
Psikotes & Tes teknis.

Untuk mengembalikannya: tab **Cadangan**, menu **⋯** → **Batalkan cadangan**.
Kandidat kembali ke tahap asalnya. Kandidat yang dicadangkan dari tahap tes kembali ke
tab Psikotes & Tes teknis dengan link lamanya: psikotes **tidak diulang**, tes teknis
ditambahkan kalau belum dikerjakan, dan lencananya mengikuti keadaan sebenarnya. Kalau
linknya sudah kedaluwarsa, pakai **Perpanjang link**.

![Tab Cadangan](panduan/gambar/11-tab-cadangan.png)
*Tab Cadangan.*

---

## 8a. Halaman Kandidat: yang perlu dikerjakan & waktu per tahap

Menu **Kandidat** sekarang membuka ringkasan:

- **Perlu tindakan** — berapa kandidat yang sudah terlalu lama diam di tiap
  tahap (mis. Inbox lebih dari 3 hari kerja). Tekan angkanya untuk langsung
  membuka tab yang tepat di Progress rekrutmen.
- **Posisi sekarang** — jumlah kandidat per tahap.
- **Keluar dari proses** — di tahap mana orang gugur atau mengundurkan diri.
  Lamaran lama tertulis "tahap tidak tercatat"; itu wajar.
- **Waktu per tahap** — median dan P90 (9 dari 10 kandidat selesai dalam
  waktu ini). Waktu HRD dihitung dalam hari kerja (Senin–Jumat 08.00–17.00,
  tanpa hari libur); waktu kandidat dalam hari kalender. Angka baru muncul
  kalau datanya minimal 5. Kandidat sesudah rilis dihitung dalam satu tahap
  **Psikotes & Tes teknis**; angka kandidat lama tidak berubah.
- **Perjalanan kandidat** — urutan kejadian satu orang, dari lamaran sampai
  sekarang.

Data uji (nama berawalan Uji/Contoh, alamat internal) tidak ikut di angka
waktu.

## 8b. Formulir data diri yang baru

- Kandidat mengisinya **per langkah**, dan isiannya tersimpan sendiri. Kalau
  halaman tertutup, kandidat melanjutkan dari langkah terakhir.
- Di penyunting dokumen, judul bagian bisa dicentang **Boleh berulang**
  (mis. riwayat pekerjaan), dengan batas jumlah baris.
- Formulir memuat **Nomor WhatsApp**. Kalau kandidat mengoreksi nomornya, di
  Tinjau hasil muncul tanda **"kandidat mengoreksi nomor"**. Tekan **Pakai
  nomor ini…** untuk membuka **Edit** di Detail kandidat — nomornya baru berubah
  setelah Anda menyimpan.

## 9. Yang sering ditanyakan & kalau ada masalah

**Email gagal terkirim.**
Menu **Surat belum terkirim** menampilkan angka merah. Buka, periksa alamatnya,
lalu tekan **Kirim ulang** (satu) atau **Kirim ulang semua**.

**Lencana "Surat tertahan · jatah habis".**
Aplikasi mengirim paling banyak 150 email per jam, semua jenis surat dihitung bersama.
Kalau jatahnya habis, tindakan Anda tetap tersimpan, tapi suratnya belum berangkat dan
kandidatnya belum menerima apa pun. Buka **Surat belum terkirim** sesudah jam yang disebut,
lalu tekan **Kirim ulang**. Lencananya hilang sendiri begitu suratnya terkirim.

![Surat belum terkirim](panduan/gambar/09-surat-belum-terkirim.png)
*Keterangan di kepala halaman Surat belum terkirim.*

**Kandidat bilang tidak menerima link, padahal tercatat terkirim.**
"Terkirim" artinya diterima server email tujuan, belum tentu dibaca. Alamat
salah ketik dengan domain yang benar (mis. `budii@gmail.com`) tetap tercatat
terkirim. Periksa ejaan alamat lewat **Detail kandidat** → **Edit**, lalu **⋯ → Link tes…** →
**Email**. Atau **⋯ → Link tes…** → **Salin link**, kirim lewat WhatsApp.

**Kandidat tertahan di Lolos CV dengan tanda "template prescreening belum
ada".**
Lowongannya memasang soal prescreening tapi belum punya template WhatsApp.
Tulis templatenya di **Template pesan** → **Prescreening** (bagian 2).

*Dua HRD membuka kandidat yang sama.*
Jendela tindakan menampilkan kotak kuning "sedang dibuka HRD lain". Bicarakan
dulu siapa yang menangani. Aplikasi tidak mengunci, tetapi menolak keputusan
kedua yang bertabrakan. Peringatan ini hanya bekerja kalau tiap orang memakai
akunnya sendiri.

**Lencana merah "Link baru belum dikirim".**
Lihat bagian 5 — tekan **Kirim link baru** di barisnya.

**Link kandidat kedaluwarsa.**
Selama kandidat belum selesai → **Perpanjang link**. Psikotes dan tes teknis
diperpanjang sekaligus; yang sudah dikirim tidak dibuka lagi.

**Tombol keputusan tidak bisa ditekan, atau kandidat "dilewati".**
Psikotes atau tes teknisnya belum selesai. Tunggu sampai lencananya **Selesai**, atau
— kalau linknya sudah kedaluwarsa — Tidak lolos, Cadangkan, atau Perpanjang link.

**Isian tes di Rincian lowongan tidak bisa diubah.**
Paketnya terkunci karena link pertama sudah terkirim. Minta administrator kalau memang
harus diubah (bagian 1).

**Lamaran baru tidak muncul.**
Tekan **Tarik email**. Penarikan otomatis belum berjalan (bagian 0).

**Posisi pelamar "belum dipetakan".**
Subjek emailnya tidak cocok dengan nama lowongan mana pun. Posisinya dipilih
saat Anda menekan **Pindahkan ke Lolos CV**.

**Salah ketik nama/email/nomor.**
Menu **⋯** → **Detail kandidat** → **Edit**. Jangan mencatat lamaran baru.

---

## 10. Yang tidak boleh dilakukan

### Hanya administrator

- Menyalakan/mematikan tes, mengubah norma, kalimat tafsir, dan aturan profil
  DISC (lihat [7a](#7a-norma--tafsir-administrator)), mengganti gambar soal, dan menyunting
  link video (menu **Psikotes**). HRD biasa bisa melihat, tapi tidak bisa
  mengubah.
- Mengelola akun di **Pengguna**.
- **Ganti link** kandidat, **Sesuaikan tes** per kandidat (hanya yang belum mulai), dan
  membuka kunci paket tes lowongan — semuanya beralasan dan tercatat.

![Psikotes — tab Tes](panduan/gambar/12-psikotes-tes.png)
*Menu Psikotes: saklar aktif dan panel Kelengkapan hanya bisa diubah
administrator.*

### Tidak bisa ditarik kembali — periksa sebelum menekan

- *Semua tombol yang mengirim email*: **Kirim … email**, **Ya, kirim
  sekarang**, **Ya, tandai & kirim**, **Ya, simpan & kirim**, **Kirim ulang
  undangan**, **Kirim ke … user**. Email yang sudah berangkat tidak bisa ditarik.
  Aplikasi selalu menampilkan penegasan berisi nama dan alamat — bacalah.
- **Tidak lolos** — final di semua tab; dengan kabar Email surat penolakan langsung
  berangkat.
- **Ganti link** (administrator) — link lama langsung mati, termasuk kalau kandidat
  sedang mengerjakan. Pakai hanya kalau link benar-benar bocor.
- **Mengirim link pertama sebuah lowongan** — paket tesnya terkunci sesudahnya.
- **Mengirim hasil ke user** — hasil psikometri seseorang sudah terbaca orang
  lain. Pastikan user dan lowongannya benar.

### Kebiasaan yang perlu dihindari

- Membandingkan skor DISC, PAPI, atau Belbin antar kandidat. Hanya IQ CFIT yang
  boleh dibandingkan.
- Menyebut nama asli tes (PAPI, DISC, Kraepelin, CFIT) kepada kandidat. Kandidat
  hanya mengenal "Tes A", "Tes Kerja B", dan seterusnya.
- Mencatat ulang pelamar karena salah ketik. Pakai **Detail kandidat** → **Edit**.
- Memakai satu akun bersama.
