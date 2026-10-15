# Acuan teknis

Dokumen ini tentang **yang sudah berjalan** — cara kerjanya, keputusan yang
sudah diambil, dan hal yang perlu diketahui sebelum mengubahnya.

Untuk yang **belum dibangun**, lihat `rencana-pengembangan.md`.

| Bagian | Isi |
|---|---|
| A | Jalur masuk lamaran — email, ketik manual, CSV Glints |
| B | Keamanan — hasil pemeriksaan & yang tidak bisa diperbaiki lewat kode |
| C | Catatan psikometri PAPI |
| D | Folder berkas publik & logo |

---

# Bagian A — Jalur masuk lamaran

> Dipindahkan dari `rencana-lamaran-email.md`, 19 Agustus 2026. Isinya tidak
> diubah.


> Dokumen ini awalnya hanya tentang email. Sejak 10 Agustus 2026 cakupannya
> menjadi **multi-sumber** — lihat bagian "Glints" di bawah.

## Ringkasan tiga jalur masuk

| Jalur | Cara masuk | Otomatis? | CV-nya |
|---|---|---|---|
| My Webmail (Roundcube) | IMAP, ditarik aplikasi | Ya — tombol + cron harian | Diambil dari mailbox saat diunduh |
| Glints, paket dengan ekspor | Unduh CSV di dashboard → unggah ke aplikasi | Tidak | Tetap di Glints, dibuka lewat tautan |
| **Ketik manual** | HRD mengisi formulir "Catat lamaran" | Tidak | Ditautkan (Drive/Glints), tidak diunggah |

Jalur ketiga ditambahkan 10 Agustus 2026 setelah diketahui ekspor CSV Glints
berbayar. Ini jalur cadangan yang selalu bisa dipakai — juga untuk lamaran yang
datang lewat WhatsApp atau titipan langsung. Hanya email yang wajib diisi;
memaksa HRD melengkapi semua kolom justru membuat lamaran tidak jadi dicatat.

Karena data ketikan tidak punya jejak asal seperti email, dua hal ikut disimpan:
**siapa yang mengetiknya**, dan **peringatan kalau alamat email itu sudah pernah
tercatat**. Peringatannya bisa dilewati dengan sengaja — satu orang memang boleh
melamar dua posisi.

**Glints tidak menyediakan API employer.** Tidak ada dokumentasi developer untuk
menarik pelamar secara otomatis; yang ada hanya API pencarian lowongan, bukan
sisi employer. Jalur resminya adalah **Export CSV** di dashboard employer
(pilih lowongan → Kelola Kandidat → Export CSV), dan fitur itu **hanya tersedia
pada paket langganan tertentu** — perlu dipastikan paket Infarm termasuk.

Karena susunan kolom CSV-nya berbeda antar paket dan bisa berubah, **pemetaan
kolom dilakukan HRD di layar**, bukan ditebak program. Ada pratinjau tiga baris
sebelum disimpan, dan baris aslinya disimpan di `rawData` supaya kekeliruan
pemetaan bisa ditelusuri tanpa mengunduh ulang.

---



> **Keadaan 15 Oktober 2026:** jalur ini **sudah dipakai sungguhan** — database
> berisi 1.938 lamaran (sebagian besar ditarik dari mailbox pada September), dan
> penarikan berjalan **sampai habis** dalam satu penekanan tombol sejak
> 11 September 2026 (25 pesan per putaran, berulang sendiri). Tiga sumber di
> atas kini ditambah sumber **asal** kandidat (Referensi, Glints, JobStreet,
> Pintarnya, LinkedIn, Lainnya) yang terpisah dari cara masuknya — lihat
> `CLAUDE.md` "Sumber lamaran". Status di bawah ini adalah catatan 10 Agustus.

**Status per 10 Agustus 2026: Tahap 1 sudah ditulis, belum pernah dijalankan.**

Kode, skema database, dan halamannya sudah ada. Yang belum:

1. ~~Migrasi belum dijalankan~~ — **sudah, 10 Agustus 2026**, lewat SQL Editor
   Supabase dengan RLS dinyalakan pada ketiga tabel baru. Karena tidak lewat
   Prisma, catatannya disusulkan dengan `prisma migrate resolve --applied`.
2. **Kredensial IMAP belum diisi** — lihat `.env.example` bagian "Mailbox lamaran".
3. **Belum pernah diuji terhadap mailbox sungguhan.** Daftar ujinya di
   `docs/uji-manual.md` bagian G.

Selama env IMAP kosong, aplikasi tetap berjalan penuh — halaman lamaran hanya
menampilkan petunjuk pengisian.

Dicatat 8 Agustus 2026, diperbarui 10 Agustus 2026.

Dokumen ini punya dua bagian. Bagian pertama untuk dibaca siapa saja termasuk
HRD dan manajemen; bagian kedua untuk yang mengerjakan kodenya.

---

## A1 — Penjelasan untuk semua orang

### Intinya: bisa

Bayangkan email perusahaan itu **gudang surat**. Halaman webmail yang dibuka di
browser bukan gudangnya — itu cuma **satu pintu** untuk melihat isinya.

Yang akan dibuat: **pintu kedua** ke gudang yang sama, khusus untuk aplikasi
rekrutmen. Aplikasi masuk lewat pintu itu, melihat surat lamaran yang datang,
lalu menyalin keterangannya ke dashboard HRD.

Pintu kedua itu dipastikan tersedia — penjelasannya di A2.

### Kendalanya bukan email, tapi paket langganan server

Aplikasi ini menumpang di layanan bernama Vercel, memakai paket gratis. Di paket
itu **robot pengecek email hanya boleh jalan sekali sehari**. Kalau hanya
mengandalkan robot, lamaran yang masuk pagi ini baru muncul besok.

Jalan keluarnya sederhana: sediakan tombol **"Tarik email sekarang"** di
dashboard. Begitu HRD mau bekerja, tinggal pencet, lamaran masuk saat itu juga.
Robot harian tetap dipasang sebagai cadangan kalau lupa dipencet.

Untuk 500 lamaran sebulan (±17 sehari), cara ini sudah lebih dari cukup. Tidak
perlu naik paket berbayar.

### CV sebaiknya tidak disimpan

> ### ⚠️ SUDAH TIDAK BERLAKU — dibalik 19 Agustus 2026
>
> Yang berlaku sekarang: **CV disalin ke penyimpanan aplikasi saat lamaran
> ditarik.** Lihat [rencana-pengembangan.md](rencana-pengembangan.md) bagian
> *A6d — Berkas CV bisa hilang*, dan [TODO.md](TODO.md) bagian A6.
>
> **Kenapa dibalik:** alurnya yang berubah, bukan hitungan ruangnya yang salah.
> Dulu HRD menyaring **sekali** — CV dibaca beberapa hari setelah lamaran masuk,
> jadi mengambilnya dari email saat itu aman. Pada alur baru HRD menyaring **tiga
> kali** (CV → jawaban screening → hasil tes), dan penyaringan terakhir bisa
> terjadi berminggu-minggu kemudian. Satu email yang terhapus atau terpindah
> folder dalam jeda itu membuat CV-nya tidak bisa dibuka lagi.
>
> Hitungan ruang di bawah **tetap benar dan tetap perlu dibaca** — itu sebabnya
> bagian ini tidak dihapus. Angka pembandingnya: satu CV 0,5–2 MB, jatah gratis
> 1 GB, cukup untuk sekitar 1.000 pelamar. Kalau penuh, CV pelamar lama yang
> tidak lolos dihapus otomatis.

Kalau semua CV disimpan, jatah penyimpanan gratis habis dalam **sekitar 6
minggu** dan harus mulai bayar.

Padahal CV-nya toh sudah ada di email. Jadi:

> Aplikasi hanya mencatat **daftarnya** — siapa pengirimnya, kapan, apa judul
> emailnya. Ringan sekali, seperti buku tamu.
>
> Saat HRD menekan "Unduh CV", aplikasi baru mengambilkannya dari email saat itu
> juga.

Ibaratnya: tidak memfotokopi semua berkas lalu menumpuknya di lemari, melainkan
membuat **daftar isi** dan mengambilkan berkas aslinya kalau memang mau dibaca.

Bedanya cuma mengunduh CV butuh 2–5 detik, bukan langsung. Konsekuensinya satu
dan perlu diingat: **email lamaran jangan dihapus dari webmail**, karena CV-nya
ikut hilang.

### Yang diisi otomatis hanya nama dan email

Ini sengaja dibatasi.

Aplikasi mengambil **nama pengirim dan alamat emailnya** — dua hal yang tertulis
rapi di setiap email, jadi hampir tidak mungkin salah.

Isi CV **tidak** dibaca otomatis. Alasannya: bentuk CV orang berbeda-beda, dan
sebagian mengirim CV hasil foto atau scan yang bagi komputer isinya cuma gambar,
tidak terbaca sama sekali. Kalaupun dipaksakan, hasilnya sering meleset.

Jadi CV tetap dibaca manusia. Yang dihemat bukan waktu membaca CV, melainkan
**pekerjaan menyalin-nempel** yang selama ini melelahkan.

Aturan yang tidak boleh dilanggar: hasil pembacaan otomatis apa pun **tidak
boleh dipakai untuk menyaring atau menolak pelamar**. Kesalahan baca akan
berubah jadi kandidat bagus yang tersingkir tanpa ada yang tahu.

### Alur kerja HRD nanti

1. Buka menu **Lamaran Masuk**
2. Pencet **Tarik email sekarang**
3. Daftar pelamar muncul — nama, email, tanggal kirim
4. Klik untuk **mengunduh dan membaca CV**
5. Kalau cocok, pencet **"Jadikan kandidat & buat link test"**
6. Link tes langsung jadi, tinggal dikirim ke pelamar

Sekarang langkah 1–5 dikerjakan manual satu per satu. Langkah 6 sudah otomatis
di aplikasi yang ada.

---

## A2 — Rancangan teknis

### Temuan

**Webmail-nya Roundcube.** URL yang dipakai HRD berbentuk
`rc.ds.network/?_task=mail&_mbox=INBOX`; parameter `_task` / `_mbox` itu ciri
khas Roundcube. Roundcube sendiri hanyalah klien IMAP, jadi **IMAP dipastikan
aktif** — aplikasi ini cukup jadi klien kedua di server yang sama.

**Bukan Google Workspace, bukan Microsoft 365.** Catatan DNS per 8 Agustus 2026:

```
infarm.co.id.        MX     0 infarm.co.id.
mail.infarm.co.id.   CNAME  infarm.co.id.
infarm.co.id.        A      45.130.230.171
```

MX menunjuk ke domain itu sendiri — pola khas hosting/cPanel. Kalau di baliknya
Google, MX-nya `aspmx.l.google.com`; kalau Microsoft,
`*.mail.protection.outlook.com`.

Konsekuensinya: **tidak ada Gmail API maupun Microsoft Graph**. Tidak ada OAuth,
tidak ada token ber-scope terbatas, tidak ada webhook "ada email baru". Jalan
masuknya IMAP dengan username + password biasa.

**Host IMAP yang dicoba lebih dulu:** `mail.infarm.co.id` port **993** (SSL/TLS).
Belum diverifikasi — angka pastinya ada di panel hosting atau di konfigurasi
Roundcube.

### Keadaan yang membatasi rancangan

| Fakta | Akibatnya pada rancangan |
|---|---|
| Vercel paket **Hobby** | Cron hanya 1×/hari → pemicu utama harus tombol manual |
| Function Vercel berumur pendek | Tidak bisa IMAP IDLE. Wajib polling, dan wajib batch yang bisa dilanjutkan |
| Volume **500 lamaran/bulan** | ±17/hari. Tarik manual sudah memadai |
| Supabase gratis 1 GB | 500 × ~1,5 MB ≈ 750 MB/bulan → **jangan simpan lampiran** |
| Sudah ada alamat khusus lamaran | Risiko kredensial jauh berkurang |

Kalau nanti butuh lebih sering dari sekali sehari tanpa naik paket: cron
eksternal gratis (mis. GitHub Actions) memanggil endpoint yang sama tiap 15
menit, dilindungi `CRON_SECRET`.

### Pemicu

| Pemicu | Kapan | Butuh apa |
|---|---|---|
| Tombol "Tarik email sekarang" | Saat HRD sedang mengurus rekrutmen | Endpoint + sesi HRD |
| Cron harian | Jaring pengaman | `vercel.json` + `CRON_SECRET` |

Endpoint harus **batch dan bisa dilanjutkan**: proses maksimal ±10 email per
panggilan, simpan posisi terakhir, sisanya dikerjakan panggilan berikutnya. Ini
bukan optimasi — 500 email tidak akan selesai dalam satu jalan di dalam batas
waktu function.

### Lampiran: diambil saat diminta, bukan disimpan

| | Simpan lampiran | Ambil saat diminta |
|---|---|---|
| Biaya storage | ~750 MB/bulan, tembus batas | ~0 |
| Kecepatan unduh | Instan | 2–5 detik |
| Kalau email dihapus dari mailbox | Aman | CV ikut hilang |
| Beban keamanan berkas | Penuh | Jauh lebih kecil |

Untuk paket dan volume sekarang, kolom kanan yang dipilih. Kalau nanti butuh
arsip permanen, tinggal menambah tahap penyimpanan tanpa mengubah bagian lain.

Yang disimpan di database cukup metadata plus, bila perlu, teks polos badan
email — hitungan kilobyte.

### Berkas yang akan dibuat

```
prisma/
  + model Application             satu email lamaran
  + model ApplicationAttachment   metadata lampiran (tanpa isi berkas)
  + model MailSyncState           posisi UID terakhir + uidValidity
src/lib/mailbox.ts                koneksi IMAP + parse + dedupe
src/app/api/hrd/mailbox/sync                          tarik batch
src/app/api/hrd/mailbox/[id]/attachment/[part]        alirkan lampiran dari IMAP
src/app/hrd/lamaran/                                  daftar lamaran masuk
```

Dependency baru: `imapflow` (klien IMAP) + `mailparser` (bongkar MIME). Keduanya
JavaScript murni. **Wajib Node runtime, bukan Edge** — Edge tidak bisa membuka
koneksi TCP ke port 993.

### Keputusan teknis yang sudah ditetapkan

- **Dedupe pakai `Message-ID`**, bukan nomor urut pesan. Nomor urut bisa berubah;
  `Message-ID` tetap.
- **Simpan `uidValidity`** bersama UID terakhir. Kalau server mereset
  `uidValidity`, seluruh UID lama tidak berlaku dan sinkronisasi harus mulai dari
  awal — tanpa ini, lamaran bisa terlewat diam-diam.
- **Mailbox tidak dimodifikasi sama sekali** — tidak ditandai terbaca, tidak
  dipindah folder. Tampilan Roundcube HRD tidak boleh terganggu oleh aplikasi.
- **Lampiran selalu disajikan sebagai unduhan** (`Content-Disposition:
  attachment`), tidak pernah ditampilkan langsung di browser. HTML/SVG kiriman
  orang luar yang dibuka inline dari domain sendiri adalah lubang XSS.
- **Nama berkas dari email tidak pernah dipakai sebagai path**, untuk mencegah
  path traversal.

### Keamanan & privasi

- Password IMAP disimpan sebagai environment variable di Vercel. Tidak ada cara
  membatasi aksesnya hanya ke email lamaran — siapa pun yang bisa membaca env
  Vercel bisa membaca **seluruh** isi kotak surat itu. Karena itu wajib memakai
  akun khusus lamaran, bukan kredensial inbox pribadi HRD. **Syarat ini sudah
  terpenuhi.**
- Lampiran dari internet adalah data tidak tepercaya: batasi tipe dan ukuran,
  idealnya dipindai antivirus.
- CV adalah data pribadi dan UU PDP No. 27/2022 sudah berlaku. Menyimpan CV
  dalam jumlah besar memunculkan kewajiban soal dasar pemrosesan, masa retensi,
  dan hak penghapusan. Bukan nasihat hukum — hanya penanda bahwa keputusannya
  tidak semata teknis. Rancangan "tidak menyimpan lampiran" kebetulan juga
  memperkecil persoalan ini.

---

## A3 — Yang masih perlu diputuskan

1. **Kalau orang yang sama melamar dua kali, dianggap apa?** Satu kandidat dengan
   banyak lamaran, atau dua kandidat terpisah? `Candidate.email` sekarang
   **belum unik** — [schema.prisma:161](../prisma/schema.prisma#L161) hanya
   `@@index([email])`. Ini memengaruhi skema, jadi harus diputuskan sebelum
   migrasi dibuat.
2. **Konfirmasi host & port IMAP** di panel hosting.
3. **Paket Hobby Vercel resminya untuk keperluan non-komersial** menurut
   ketentuan layanan mereka. Sistem rekrutmen perusahaan kemungkinan termasuk
   komersial. Layak dicek sebelum dipakai produksi.

## A4 — Tahap berikutnya (belum diputuskan, jangan dikerjakan dulu)

- **Tahap 2** — baca teks CV untuk mengisi *draf* form data diri, yang tetap
  dikoreksi HRD.
- **Tahap 3** — pakai LLM untuk menstrukturkan pengalaman kerja & pendidikan.

Sebaiknya berhenti di Tahap 1, lihat pemakaian nyatanya sebulan, baru putuskan
Tahap 2 perlu atau tidak.

---

# Bagian B — Keamanan

> Dipindahkan dari `prioritas-perbaikan.md`, 19 Agustus 2026. Isinya tidak
> diubah. Daftar pekerjaannya pindah ke `rencana-pengembangan.md`.

## B1 — Hasil pemeriksaan keamanan

Diperiksa 10 Agustus 2026 terhadap kode yang berjalan, bukan daftar umum.

### Sudah diperbaiki

**Kolom "Link CV" bisa dititipi jebakan.** Kolom itu menerima alamat apa saja,
padahal ada bentuk "alamat" yang sebenarnya perintah menyamar. Kalau HRD
menekannya, perintah itu berjalan **di dalam sesi HRD yang sudah login** — bisa
membaca semua kandidat, membuat link tes, bahkan membuat akun admin baru.

Sekarang disaring di dua tempat: saat disimpan, dan sekali lagi saat
ditampilkan. Alamat tanpa `http://`/`https://` ditolak dengan pemberitahuan,
bukan dibuang diam-diam.

**Tidak ada satu pun header keamanan HTTP.** Sudah ditambahkan di
`next.config.mjs`. Yang paling relevan: **link tes kandidat mengandung kuncinya
di dalam alamat URL**. Sebelumnya, begitu kandidat mengeklik tautan apa pun dari
halaman tes, alamat lengkap itu ikut terkirim ke situs tujuan. Sekarang browser
diperintahkan tidak memberitahukan apa-apa.

### Sudah kuat sejak awal

- **Password tidak tersimpan**, hanya sidik jarinya. Database yang dicuri tidak
  memberi password siapa pun.
- **Link kandidat tidak bisa dipalsukan dari isi database.** Yang tersimpan cuma
  potongan kecilnya. Itu sebabnya link hanya muncul sekali — konsekuensi
  perlindungan, bukan kelalaian.
- **Akun yang dinonaktifkan langsung kehilangan akses**; aplikasi memeriksa ulang
  ke database setiap kali, tidak percaya kartu akses lama.
- **Lampiran CV selalu diunduh, tidak pernah dibuka di dalam halaman.** Ada
  berkas yang tampak seperti CV tapi berisi perintah; karena selalu diunduh,
  perintahnya tidak pernah berjalan.
- **Lampiran diverifikasi kepemilikannya** — tidak bisa mengambil CV orang lain
  dengan menebak nomor.
- **Timer tes dipegang server.** Kandidat tidak bisa memperpanjang waktunya
  sendiri lewat browser.
- **`.env` tidak ikut masuk Git.** Diperiksa: hanya `.env.example` yang tercatat.

### Masih terbuka

**Halaman login tidak membatasi jumlah percobaan password.** Siapa pun bisa
menebak tanpa henti. Perhitungan bcrypt memperlambat (± ¼ detik per percobaan),
jadi password acak tetap tidak realistis ditebak — tapi **satu** akun berpassword
lemah atau berpassword ulangan dari situs lain yang pernah bocor akan ditemukan
dalam hitungan jam. Bisa juga dipakai membuat aplikasi lambat.

Rencananya: 5 kali gagal → akun terkunci 15 menit, setiap percobaan gagal
dicatat beserta alamat asalnya. Butuh satu tabel baru, artinya satu migrasi lagi.

### Peringatan `npm audit`

2 kerentanan tingkat tinggi pada `postcss`, bawaan Next.js. Setelah isinya
dibaca: ketiganya terjadi **saat aplikasi dirakit**, bukan saat melayani
pengguna, dan komponennya tidak berjalan di server sama sekali. **Tidak bisa
disalahgunakan dari internet.** Perbaikannya menuntut Next 16 — perubahan besar
yang berisiko. Layak dikerjakan saat ada waktu tenang, tidak menahan peluncuran.

---

## B2 — Yang tidak bisa diperbaiki lewat kode

Bagian ini paling menentukan, dan tidak ada urusannya dengan pemrograman.

**Nonaktifkan akun orang yang sudah keluar — jangan cuma ganti passwordnya.**
Ini yang paling sering disalahpahami: mengganti password **tidak** mengusir orang
yang sedang membuka aplikasi; ia tetap bisa mengakses sampai 8 jam ke depan. Yang
mengusir seketika adalah menonaktifkan akunnya.

**Akun email lamaran harus akun khusus, bukan email pribadi siapa pun.** Sandinya
tersimpan di pengaturan, dan siapa pun yang bisa membuka pengaturan itu bisa
membaca seluruh isi kotak surat tersebut.

**Periksa siapa saja yang bisa masuk ke Vercel dan Supabase.** Semua perlindungan
di atas dilewati begitu saja oleh mereka — pemegang kunci gedung, bukan kunci
pintu. Pastikan keduanya memakai verifikasi dua langkah.

### Tiga hal yang paling mungkin terjadi

Lebih mungkin daripada serangan sungguhan, dan tak satu pun bisa dicegah kode:

1. **Kandidat meneruskan link tesnya ke orang lain yang lebih pintar.** Link tidak
   terikat perangkat maupun orang. Tidak ada cara teknis yang benar-benar
   menutupnya. Yang membantu: perpendek masa berlaku (3 hari, bukan 30) dan kirim
   satu per satu.
2. **Satu akun HRD dipakai bertiga.** Begitu itu terjadi, catatan "siapa yang
   memutuskan" tidak ada artinya — padahal itu justru yang dibutuhkan saat ada
   pelamar komplain kenapa ia tidak lolos.
3. **Laptop ditinggal terbuka** dengan aplikasi masih menyala.

Yang mahal biasanya bukan orang yang membobol dari luar, melainkan kelalaian
kecil dari dalam.

### Ditambahkan 15 Oktober 2026 — risiko dari paket & saluran yang dipakai sekarang

- **Paket gratis Vercel (Hobby) hanya untuk pemakaian pribadi.** Aplikasi
  perusahaan melanggar aturannya, dan Vercel berhak menghentikan akunnya tanpa
  menunggu jatah habis. Supabase gratis **tidak punya cadangan data** dan
  **tidur setelah seminggu tanpa aktivitas**. Inilah alasan mode pencatatan
  sejak 22 September; yang menutupnya keputusan paket, bukan kode.
- **Video instruksi lewat YouTube** mengirim data teknis peserta (IP, jenis
  perangkat) ke Google. Alamat halaman tes yang memuat tanda tangan sesi **tidak**
  ikut terkirim (`referrerPolicy="strict-origin"`). Siapa pun yang memegang
  tautan video "Tidak publik" bisa menontonnya — karena itu video CFIT wajib
  memakai soal contoh.
- **Undangan interview lewat WhatsApp tidak meninggalkan catatan pengiriman.**
  Aplikasi hanya mencatat "WA dibuka". Nomor yang salah berarti undangan
  berangkat ke orang lain tanpa tanda apa pun.

---


---

# Bagian C — Catatan psikometri PAPI

> Dipindahkan dari `prisma/data/papi-items-review.md`, 19 Agustus 2026.

Bagian ini soal **riwayat koreksinya** — apa yang keliru pada dokumen HRD yang
pertama, dan apa yang masih perlu dikonfirmasi. Untuk **format berkas dan cara
importernya bekerja**, lihat [../README.md](../README.md) bagian "Alur perhitungan
PAPI Kostick". Keduanya sengaja tidak saling mengulang.

## Kunci faktor

Kolom `faktor` di `papi-items.csv` memakai **kunci koreksi dari HRD (7 Agustus 2026)**,
menggantikan huruf pada dokumen pertama yang ternyata banyak tertukar antara
pernyataan A dan B.

Struktur datanya diperiksa otomatis setiap kali `npm run import:papi` dan
`npm run verify:papi` dijalankan:

- 90 soal, 180 pernyataan, tidak ada yang kosong;
- kedua puluh faktor muncul **tepat 9 kali**, jadi skor maksimal tiap faktor
  sama (9) dan jumlah seluruh faktor selalu 90;
- kedua pernyataan dalam satu soal tidak pernah berfaktor sama.

Import akan **ditolak** kalau salah satu syarat itu tidak terpenuhi.

## Tabel "jumlah x" pada dokumen awal sudah tidak berlaku

Dokumen pertama memuat contoh: 90 tanda x beserta tabel jumlah per huruf.
Tanda x-nya sama pada kedua dokumen, tetapi karena kunci faktornya berubah,
jumlah hurufnya ikut berubah untuk **16 dari 20 huruf**:

| Huruf | Tabel dokumen lama | Kunci yang berlaku |
|---|---|---|
| A | 4 | 4 |
| B | 5 | 5 |
| C | 2 | 2 |
| D | 6 | 6 |
| E | 4 | **5** |
| F | 4 | **6** |
| G | 4 | **5** |
| I | 5 | **4** |
| K | 3 | **2** |
| L | 8 | **6** |
| N | 6 | **4** |
| O | 4 | **5** |
| P | 2 | **6** |
| R | 5 | **4** |
| S | 3 | **2** |
| T | 6 | **5** |
| V | 2 | **6** |
| W | 5 | **6** |
| X | 6 | **3** |
| Z | 6 | **4** |

Keduanya sama-sama berjumlah 90. Kolom kanan itulah yang dihasilkan aplikasi
sekarang, dan yang diuji `npm run verify:papi`.

**Perlu dikonfirmasi:** kalau HRD masih menyimpan lembar hitung manual untuk pola
x tersebut, angkanya seharusnya sama dengan kolom kanan. Kalau ternyata sama
dengan kolom kiri, berarti kunci faktornya yang perlu ditinjau lagi — bukan
programnya.

## Tiga soal yang mungkin masih perlu dilihat sekali lagi

Bukan temuan mesin, hanya pembacaan isi pernyataannya. Silakan diabaikan kalau
memang sudah sesuai lembar kunci:

| Soal | A | B |
|---|---|---|
| 24 | "lebih suka diam" (X) | "beberapa pekerjaan bersamaan" (N) |
| 70 | "sesuai peraturan yang ada" (P) | "mengambil keputusan untuk kelompok" (W) |
| 85 | "cepat merasa lelah" (S) | "tidak suka bertemu orang" (V) |

## Yang masih menunggu keputusan

1. ~~**Batas kategori.**~~ **Sudah diputuskan 11 Agustus 2026.** Dokumen sumber
   tidak menyebut batas Rendah/Sedang/Tinggi, dan HRD menegaskan memang tidak ada
   dokumen resminya. Batas **0–3 / 4–6 / 7–9** tetap dipakai sebagai keputusan
   internal Infarm — dipilih karena kedua puluh deskripsi pada contoh jatuh
   konsisten di dalamnya. Bukan standar baku PAPI; ingat itu kalau hasilnya
   dibandingkan dengan lembar pihak lain. Mengubahnya cukup lewat
   `papi-norms.csv`.

2. **Deskripsi hasil.** Dokumen memuat satu deskripsi per faktor — 20 dari 60
   rentang. Untuk rentang Rendah dan Tinggi yang kosong, halaman hasil memakai
   teks "arti skor rendah/tinggi" sebagai pengganti. Untuk rentang Sedang yang
   kosong, halaman hasil menulis apa adanya bahwa teksnya belum tersedia —
   dokumen tidak memuat "arti skor sedang" dan tafsirannya tidak dikarang.

3. **Durasi 25 menit** untuk 90 soal adalah asumsi, belum dikonfirmasi.

---

# Bagian D — Folder berkas publik & logo

> Dipindahkan dari `public/LETAKKAN-LOGO-DI-SINI.md`, 19 Agustus 2026. Berkas
> aslinya dihapus karena apa pun di folder `public/` ikut terbit ke internet.


Berkas di folder ini bisa dibuka siapa saja lewat alamat aplikasi, tanpa login.
Jangan menaruh apa pun yang bersifat rahasia di sini.

## Logo

Letakkan logo Infarm di folder ini dengan nama **`logo.png`**:

```
public/logo.png
```

Halaman masuk HRD akan memakainya secara otomatis — tidak ada kode yang perlu
diubah. Selama berkasnya belum ada, gambarnya disembunyikan dan judul
"Infarm Rekrutmen" berdiri sendiri; halaman tetap rapi, tidak ada ikon gambar
rusak yang terlihat.

Saran bentuk berkas:

| Hal | Saran |
|---|---|
| Nama | `logo.png` (huruf kecil semua) |
| Tinggi | minimal 160 piksel — di layar tampil 80 piksel, dua kali lipat supaya tajam di layar beresolusi tinggi |
| Latar | transparan, supaya menyatu dengan kartu putih |
| Ukuran berkas | di bawah 100 KB |

Kalau logonya berbentuk SVG, ganti juga nama berkas pada
`src/app/hrd/login/page.tsx` dari `/logo.png` menjadi `/logo.svg`.

### Logo halaman kandidat (21 September 2026)

Halaman kandidat memakai logo **"infarm.id Career"**, berkas yang berbeda dari
`logo.png` di layar HRD:

| Berkas | Isinya |
|---|---|
| `public/logo-baru.jpg` | kiriman HRD apa adanya — latar abu-abu muda, disimpan untuk diolah ulang |
| `public/logo-karier.png` | salinan berlatar transparan, **yang dipakai** (`src/app/_ui/LogoKandidat.tsx`) |

Latar abu-abu itu tampil sebagai kotak di atas latar hijau muda halaman
kandidat, jadi yang dipasang salinannya. Kalau HRD mengirim versi baru, yang
paling mudah minta PNG berlatar transparan lalu timpa `logo-karier.png`.
