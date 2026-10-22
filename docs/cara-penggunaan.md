# Cara penggunaan

Panduan memakai layarnya, urut dari nol sampai hasil psikotes selesai dibaca.
Untuk **HRD**, bukan pengembang.

> **USANG SEBAGIAN (diperiksa 22 Oktober 2026).** Panduan ini ditulis sebelum
> menu & alur Oktober 2026 dan belum ditulis ulang. Yang berlaku sekarang:
>
> - **Menu bilah atas:** Kandidat · Progress rekrutmen · Surat belum terkirim ·
>   **Pengaturan lowongan** (tab Lowongan · Dokumen, plus halaman Rincian tiap
>   lowongan — tempat paket tes, prescreening, SoW, tes teknis, dan formulir data
>   diri dipilih; tab "Pemetaan lowongan" sudah tidak ada) · **Template pesan**
>   (Prescreening WA · Undangan psikotes · Tidak lolos · Undangan interview) ·
>   **Psikotes** (Tes · Video instruksi · Simulasi). Bookmark lama tetap terbuka
>   dan dialihkan.
> - **Tab Progress rekrutmen:** Inbox · Lolos CV (prescreening + SoW) ·
>   Psikotes (link tes dikirim dari SINI) · Tes teknis · Interview · Hasil
>   interview · Offering · Bergabung, ditambah Cadangan · Mengundurkan diri ·
>   Tidak lolos. Tahap yang tidak dipakai lowongan dilewati sendiri.
> - Bahasa sehari-harinya: `perubahan-untuk-hrd-2026-10.md`; keputusannya:
>   `keputusan-alur-ui-2026-10.md`.

> **"Mode pencatatan" (22 September 2026) sudah tidak berbentuk seperti di
> bagian 7a.** Tombol "Jadwalkan interview" di tab Lolos CV dibuang 20 Oktober
> 2026: lowongan tanpa paket psikotes langsung melewati Psikotes, dan
> kandidatnya dijadwalkan dari tab **Interview** ("Atur jadwal & kirim").
> Template WhatsApp undangan interview sekarang di menu **Template pesan →
> Undangan interview**.

Berkas ini menjawab satu pertanyaan: *urutannya apa, dan tombolnya di mana*.
Ia **tidak** menjelaskan kenapa aturannya begitu — itu milik `../CLAUDE.md`, dan
mengulangnya di sini pasti menyimpang suatu hari. Kalau butuh alasannya, nama
bagiannya disebutkan supaya bisa dicari di sana.

---

## Gambaran seluruhnya

```mermaid
flowchart TD
    subgraph siap ["Sekali saja, di awal"]
        A1["Test & norma diimpor<br/>lalu diaktifkan"]
    end

    subgraph bahan ["Disusun sebelum ada pelamar"]
        B1["Buka lowongan"]
        B2["Naskah ketentuan<br/>opsional"]
        B3["Formulir kandidat"]
        B4["Ujian tulis<br/>opsional"]
        B5["Pemetaan lowongan"]
        B1 --> B5
        B2 --> B5
        B3 --> B5
        B4 --> B5
    end

    subgraph jalan ["Setiap pelamar"]
        C1["Lamaran masuk"]
        C2["Baca CV, tandai lolos"]
        C3["Kirim link tes"]
        C4["Kandidat mengerjakan"]
        C5["Tinjau hasil, putuskan"]
        C6["Ujian tulis"]
        C7["Interview + form kandidat"]
        C8["Penawaran, masuk kerja"]
        C1 --> C2 --> C3 --> C4 --> C5 --> C6 --> C7 --> C8
        C2 -.->|"mode pencatatan:<br/>Jadwalkan interview"| C7
    end

    A1 --> B1
    B5 --> C1
    C5 -.->|"kirim hasil"| D1["User departemen<br/>membaca tanpa login"]
```

Bahannya disusun **sekali per lowongan**. Bagian "setiap pelamar" yang
dikerjakan berulang.

---

## 0. Sekali saja: test & norma

Sebelum lowongan pertama dibuat, pastikan test yang mau dipakai sudah aktif.

Buka menu **Test & norma**. Yang ditampilkan daftar test beserta status
aktifnya. Test yang tidak aktif **tidak bisa dikirim ke kandidat sama sekali**,
termasuk kalau namanya sudah terlanjur masuk paket lowongan.

Bank soal dan tabel normanya dimasukkan lewat terminal oleh pengembang
(`npm run import:*`). Kalau daftarnya kosong atau ada yang belum aktif,
hubungi pengembang — bukan sesuatu yang bisa diperbaiki dari layar.

---

## 1. Buka lowongan

Menu **Lowongan** → formulir **Buka lowongan baru** di kanan.

| Isian | Wajib | Catatan |
|---|---|---|
| Jenjang jabatan | ya | mis. Staff, Internship |
| Posisi | ya | mis. Data Analyst |
| Masa buka | tidak | tanggal tutup **termasuk** hari itu sendiri |
| Jumlah dicari | tidak | |

**Nama lowongannya tidak diketik** — ia disusun sendiri dari jenjang + posisi
("Internship Data Analyst"), dan diperlihatkan sebelum disimpan. Nama itu yang
dicocokkan dengan subjek email lamaran, jadi tulis posisinya seperti yang
tertulis di iklan lowongan Anda.

Sesudah tersimpan, tombol **Rincian** pada kartunya dipakai untuk:

- membetulkan jenjang, posisi, masa buka, jumlah dicari
- mendaftarkan **user departemen** yang nanti menerima hasil tes kandidat

Saklar di pojok kartu membuka atau menutup lowongan. Saklar menang atas
tanggal: lowongan yang sengaja ditutup tidak akan tampak dibuka hanya karena
tanggalnya masih berlaku.

> Mengganti jenjang atau posisi **ikut mengganti namanya**. Email baru yang
> subjeknya masih menulis nama lama berhenti cocok; yang sudah terhubung tidak
> terpengaruh.

---

## 2. Naskah ketentuan — opsional

Menu **Dokumen & Form** → sub-tab **Naskah ketentuan**.

Ini dokumen yang dibaca dan disetujui kandidat sebelum mengisi formulir.
**Boleh tidak dipakai sama sekali** — tautannya tetap terbit, kandidat langsung
menemukan isian datanya.

1. **+ Tambah naskah** → isi judulnya lebih dulu
2. Tulis naskahnya di penyunting; ada tombol tebal, miring, dan perataan
3. **Simpan draf** → masih draf, belum bisa dibuka kandidat
4. **Terbitkan** → dibekukan dan diberi nomor versi, tapi belum diterima kandidat
5. **Terbitkan & berlakukan** → mulai diterima kandidat

Naskah yang **sudah terbit tidak bisa disunting lagi, selamanya**. Untuk
mengubahnya: buat versi baru (isinya disalin dari yang berlaku), lalu terbitkan.

> Kalau naskahnya dipilih di Pemetaan tapi **masih draf**, tautannya tetap
> terbit — hanya tanpa naskah itu, dan namanya disebut sebagai "dilewati".

---

## 3. Formulir kandidat & ujian tulis

Sub-tab **Formulir screening** dan **Ujian tulis**, di halaman yang sama.

### Sebelum bisa membuat form: tambah jenis form

Daftar jenis form **berangkat kosong** — memang begitu. Panel **Jenis form** di
kanan dipakai menambahkannya (mis. "Data pribadi", "Pertanyaan kompetensi").
Tombol **Buat form** mati sampai ada minimal satu jenis.

Ujian tulis **tidak berjenis**, jadi tab itu bisa langsung dipakai.

### Menyusun pertanyaannya

1. **Buat form** → isi judulnya
2. Tambahkan pertanyaan lewat kotak cepat di bawah daftarnya — Enter sudah cukup
3. Pilih bentuk jawabannya per baris
4. Terbitkan, dengan cara yang sama seperti naskah

Untuk form panjang ada dua alat:

- **Tempel banyak pertanyaan sekaligus** — satu baris jadi satu pertanyaan;
  baris berawalan `#` jadi judul bagian
- **Tombol ⧉** menyalin satu baris; pada baris **judul bagian** ia menyalin
  **seluruh bagian** beserta isinya

Empat isian baku (nama, jenjang, posisi, email) **selalu ikut** pada form apa
pun — tidak perlu, dan tidak bisa, ditambahkan sendiri.

Ujian tulis hanya menawarkan empat bentuk jawaban: teks panjang, teks singkat,
tautan, dan judul bagian. **Tidak ada satu pun perhitungan otomatis** di jalur
ini — jawabannya dibaca orang.

> Menambah pertanyaan pada form yang sudah terbit **membuat versi baru lebih
> dulu**, otomatis. Tautan yang sudah dikirim tidak ikut berubah isinya.

### Template WhatsApp undangan interview

Sub-tab **Template WhatsApp** di halaman yang sama. Isinya pesan undangan
interview yang nanti dipilih saat mengirim WA ke kandidat. **Berangkat kosong**
— isinya ditulis HRD sendiri.

1. Tambah template → isi **judul** dan **isi pesan**
2. Pakai penanda yang diganti otomatis saat mengirim:

| Penanda | Diganti dengan | Wajib |
|---|---|---|
| `{{nama}}` | nama kandidat | tidak |
| `{{posisi}}` | posisi yang dilamar | tidak |
| `{{tanggal}}` | hari & tanggal, mis. Senin, 28 September 2026 | **ya** |
| `{{jam}}` | jam mulai, mis. **08.00 - Selesai** | **ya** |
| `{{lokasi}}` | tempat atau tautan rapat daring | tidak |

Penanda lain ditolak saat disimpan. Siapkan **beberapa** template dengan bunyi
berbeda (rencananya lima) — pesan yang bunyinya sama persis berulang-ulang
membuat nomor WhatsApp lebih mudah diblokir. Aplikasi tidak menggilirnya
sendiri; Anda yang memilih saat mengirim.

> Template **tidak berversi** dan boleh disunting kapan pun. Pesan yang sudah
> dikirim tidak ikut berubah — ia memang tidak disimpan di mana pun.

---

## 4. Pemetaan lowongan

Sub-tab **Pemetaan lowongan** — inilah yang menyambungkan semuanya.

Pilih lowongannya (chip di kiri), lalu tentukan empat hal:

| Kotak | Berapa | Dipakai kapan |
|---|---|---|
| Naskah ketentuan | satu, boleh kosong | ikut tautan form kandidat |
| Formulir kandidat | beberapa, urut | dikirim bersama undangan interview |
| Ujian tulis | beberapa, urut | dikirim setelah lolos psikotes |
| Paket tes | beberapa, urut | dikirim setelah lolos CV |

Bidang kanan menampilkan **ringkasan apa yang akan diterima pelamar** lowongan
itu. Baca sebelum menyimpan.

> **Paket tes mengikat.** Tombol "Kirim link tes" nanti membacanya dari
> lowongan orang itu dan **tidak menanyakannya lagi**. Kalau paketnya salah,
> seluruh kandidat lowongan itu menerima tes yang salah.

Draf pilihan disimpan **per lowongan**, jadi Anda bisa membandingkan dua
lowongan tanpa kehilangan yang sedang disusun. Chip yang punya draf ditandai
titik.

---

## 5. Lamaran masuk

Menu **Progress rekrutmen** → tombol **Input lamaran**. Tiga cara, hasilnya
sama:

| Cara | Untuk |
|---|---|
| **Tarik email** | lamaran yang masuk ke mailbox Infarm |
| **Ketik manual** | referensi, titipan, atau yang sudah diproses di luar |
| **CSV Glints** | ekspor dari papan lowongan |

### Ketik manual

Kotak **Masuk di tahap** ada di paling atas, dan pilihannya menentukan isian
mana yang wajib:

| Pilihan | Yang dijalankan aplikasi |
|---|---|
| Belum screening | catat lamarannya saja |
| Lolos CV | catat + tandai lolos CV |
| **Psikotes** | catat + tandai lolos CV + buat & kirim link tes |

Pilihan **Psikotes** untuk kandidat yang CV-nya sudah dibaca di luar aplikasi.
Lowongan dan tanggal masuk proses jadi wajib di situ.

Sebelum menekan Simpan, baca kotak **"Periksa lagi sebelum disimpan"** — ia
membacakan ulang nama, email, nomor, lowongan, dan tanggalnya. Salah ketik
masih bisa dibetulkan sesudahnya (lihat bagian 9), tapi jauh lebih murah
dibetulkan sekarang.

---

## 6. Sebelas tab, dan artinya

Halaman **Progress rekrutmen** tidak disaring menurut status, melainkan dibagi
tab yang mengikuti perjalanan satu lamaran. **Satu lamaran hanya ada di satu
tab.**

Delapan tab perjalanan, berjajar di bilah:

| # | Tab | Isinya | Yang ditunggu |
|---|---|---|---|
| 1 | Belum screening | belum diputuskan | HRD |
| 2 | Lolos CV | lolos, belum dikirimi apa pun | HRD |
| 3 | Psikotes | link tes sudah dikirim | kandidat, lalu HRD |
| 4 | Tes teknis | lolos psikotes | HRD |
| 5 | Interview & form | lolos tes teknis | HRD |
| 6 | Hasil interview | jadwalnya sudah lewat | HRD |
| 7 | Offering | penawaran disiapkan atau dikirim | kandidat |
| 8 | Bergabung | sudah masuk kerja | — |

Tiga tab tertutup, di belakang satu tombol: **Cadangan**, **Mengundurkan
diri**, dan **Tidak lolos**.

Titik hijau pada tab menandai yang **menunggu HRD**. Tanpa itu semua angka
terlihat sama-sama seperti pekerjaan, padahal sebagian sedang menunggu orang
lain.

---

## 7. Perjalanan satu kandidat

```mermaid
flowchart TD
    T1["Tab 1 · Belum screening"] -->|"Tandai lolos CV<br/>pilih lowongan + nomor WA"| T2["Tab 2 · Lolos CV"]
    T1 -->|"Tidak lolos"| X["Tidak lolos"]
    T1 -->|"Tunda"| C["Cadangan"]

    T2 -->|"Jadwalkan interview<br/>(mode pencatatan)"| T5
    T2 -->|"Tidak lolos"| X
    T2 -->|"Kirim link tes"| T3["Tab 3 · Psikotes"]
    T3 -->|"kandidat mengerjakan"| T3b["Hasil naik ke atas"]
    T3b -->|"Tinjau hasil → Lolos"| T4["Tab 4 · Tes teknis"]
    T3b -->|"Tinjau hasil → Tidak lolos"| X
    T3b -->|"Tinjau hasil → Cadangan"| C

    T4 -->|"Kirim tautan ujian"| T4b["Kandidat mengerjakan ujian"]
    T4b --> T5["Tab 5 · Interview & form"]
    T5 -->|"Atur jadwal & kirim"| T6["Tab 6 · Hasil interview"]
    T6 -->|"Lolos"| T7["Tab 7 · Offering"]
    T6 -->|"Tidak"| X
    T7 -->|"Diterima kandidat"| T8["Tab 8 · Bergabung"]
    T7 -->|"Ditolak kandidat"| M["Mengundurkan diri"]
```

Perpindahan tabnya **dihitung sendiri** dari jejak yang ada. Tidak ada tombol
"pindahkan ke tab lain", dan memang tidak perlu.

### Yang dikerjakan di tiap tab

**Tab 1 — Belum screening.** Baca CV-nya (tombol **Rincian** memperlihatkan
isi lamaran dan berkas terlampir), lalu **Tandai lolos CV**. Jendela itu
menanyakan **lowongan** dan **nomor WhatsApp** sekaligus — keduanya dibaca dari
CV yang baru saja Anda baca, dan dari lowongan itulah paket tesnya ditentukan.

**Tab 2 — Lolos CV.** Tombol utamanya sekarang **Jadwalkan interview** — lihat
bagian 7a. **Kirim link tes** tetap ada sebagai tombol kedua: paket tesnya
dibaca dari lowongannya, tidak ditanya lagi, dan bisa lewat **email**
(tercatat) atau **WhatsApp** (tidak ada catatan pengiriman sama sekali — Anda
yang menekan kirim). Tombol **Tidak lolos** juga ada di sini, dengan surat
penolakan yang sama seperti di tab 1.

Tindakan massal di tab ini: **Pindahkan ke Interview…**, kirim link tes lewat
email, dan tidak lolos.

**Tab 3 — Psikotes.** Yang sudah selesai naik ke atas. Tombol **Tinjau hasil**
membuka jendela lebar berisi grafik seluruh tesnya, jawaban formnya, dan tiga
tombol keputusan. Empat tombol lain di tab ini dipakai kalau ada yang perlu
dibetulkan — lihat bagian 9.

**Tidak lolos** di tab ini hanya muncul untuk kandidat yang **belum mengisi
formulir data diri dan belum memulai tes** — link tesnya ikut dimatikan, dan
suratnya surat penolakan tahap berkas. Yang sudah mulai ditunggu sampai
selesai, lalu diputuskan lewat Tinjau hasil.

**Tab 4 — Tes teknis.** **Kirim tautan ujian**. Kalau lowongannya tidak memakai
ujian tulis, kandidat langsung lewat ke tab 5.

**Tab 5 — Interview & form.** **Atur jadwal & kirim** menyimpan jadwalnya,
mengirim undangan ke kandidat **dan** pewawancara, melampirkan berkas kalender,
serta menerbitkan **form kandidat** di surat yang sama. Ketiganya satu tombol
dengan sengaja — dipisah, yang sering terjadi jadwalnya terkirim dan formnya
lupa.

Jamnya dipilih dengan **dua kotak 24 jam** (jam dan menit), bukan AM/PM.
Kandidat menerima jamnya sebagai **"08.00 - Selesai"** — tanpa jam berakhir,
tanpa perkiraan lama, tanpa nama pewawancara, dan tanpa berkas kalender.
Pewawancara/user tetap menerima semuanya beserta undangan kalendernya.

Untuk kandidat yang datang lewat jalur interview langsung, tab ini juga punya
tombol **Kirim WA undangan** (kirim ulang lewat template).

**Tab 6, 7, 8.** Mencatat hasil interview, penawaran, dan tanggal masuk kerja.
Aplikasi **tidak mengirim surat apa pun** dari ketiga tahap ini.

---

## 7a. Mode pencatatan: Lolos CV langsung ke interview

Dipakai sejak 22 September 2026, selama psikotes ditahan.

### Satu kandidat — "Jadwalkan interview"

Tab **Lolos CV** → tombol **Jadwalkan interview** pada barisnya.

| Isian | Catatan |
|---|---|
| Tanggal, Jam mulai | **wajib**; jam 24 jam |
| Perkiraan (menit) | hanya untuk user/pewawancara |
| Tempat / tautan rapat daring | masuk ke `{{lokasi}}` di pesan WA |
| Pewawancara | hanya disebut di email untuk user, **tidak** ke kandidat |
| Catatan di email | opsional |
| Undangan email ke user lowongan | user lowongan itu, **semua tercentang lebih dulu** — hapus centang yang tidak ikut |
| No. HP kandidat | dibacakan kembali dalam bentuk internasional |
| Kirim juga undangan lewat email ke kandidat | **hanya kalau dicentang** |

Lamarannya harus **sudah dipetakan ke lowongan** — daftar user dibaca dari
sana. Kalau belum, tetapkan dulu lewat Rincian → Ubah data. Kalau lowongannya
belum punya user, tambahkan di Lowongan → Rincian; jadwal tetap bisa disimpan
tanpa email ke user.

Sesudah disimpan, jendelanya berganti ke **Kirim undangan lewat WhatsApp**:

1. Pilih template — **tidak ada yang terpilih lebih dulu**
2. Baca pratinjaunya; nama, posisi, tanggal, jam, dan lokasi sudah terisi.
   Penanda yang kosong disebutkan di bawah pratinjau
3. **Buka WhatsApp** → periksa sekali lagi di WhatsApp, lalu Anda yang menekan
   kirim

Pratinjau **tidak bisa disunting** per pengiriman. Kalau bunyinya perlu
diubah, ubah templatenya di Dokumen & Form → Template WhatsApp.

Kandidatnya pindah ke tab **Interview & form**. Hasil interview, penawaran, dan
masuk kerja dicatat seperti biasa.

### Banyak kandidat — "Pindahkan ke Interview…"

Centang beberapa kandidat di tab Lolos CV → tindakan massal **Pindahkan ke
Interview…**. Ini **hanya memindahkan**: tanpa tanggal, tanpa satu pun surat.
Jadwalnya diisi **satu per satu** sesudahnya lewat **Atur jadwal & kirim** di
tab Interview — jadwal tiap orang memang berbeda, jadi tidak bisa massal.

Syaratnya sama: sudah dipetakan ke lowongan, dan belum punya sesi.

> Yang dicatat aplikasi saat **Buka WhatsApp** ditekan adalah "WA dibuka"
> beserta judul templatenya — **bukan** "terkirim". Aplikasi tidak bisa tahu
> apakah pesannya benar-benar Anda kirim.

---

## 8. Yang dikerjakan kandidat

```mermaid
flowchart LR
    K1["Buka link<br/>dari email atau WA"] --> K2["Isi formulir<br/>data diri"]
    K2 --> K3["Daftar tes terbuka"]
    K3 --> K4["Tekan Mulai<br/>pada satu tes"]
    K4 --> K5["Kerjakan"]
    K5 -->|"waktu habis atau selesai"| K3
    K3 -->|"semua tes selesai"| K6["Halaman penutup"]
```

Tiga hal yang perlu Anda tahu saat kandidat bertanya:

- **Formulir data diri wajib lebih dulu.** Selama belum diisi, semua tombol
  Mulai terkunci.
- **Waktu berjalan sejak tombol Mulai ditekan**, dan dicatat server. Menutup
  atau me-refresh halaman **tidak** mereset waktu.
- **Nama tesnya disamarkan** di layar kandidat — dia melihat "Tes A", "Tes B",
  "Tes Kerja A". Layar HRD menyebut keduanya, mis. "Tes Kraepelin (Tes Kerja
  A)", supaya pertanyaan kandidat bisa dijawab.

Halaman awal meminta tesnya **dikerjakan berurutan**, tapi aplikasi tidak
menguncinya; yang benar-benar mengunci hanya formulir yang belum diisi dan tes
lain yang timernya sedang berjalan.

Sejak 14 September 2026 layar kandidat **tidak menampilkan angka waktu sama
sekali** — waktunya tetap berjalan dan tetap dijaga server. Video instruksi
(pembuka CFIT, empat bagian CFIT, petunjuk Kraepelin) diputar di halaman
petunjuk, sebelum waktu berjalan; sumbernya YouTube "Tidak publik".

---

## 9. Kalau ada yang salah

```mermaid
flowchart TD
    Q{"Apa yang salah?"}
    Q -->|"Email"| E1["Rincian → Ubah data"]
    E1 --> E2["Tab Psikotes →<br/>Kirim ulang undangan"]

    Q -->|"Lowongan"| L1["Rincian → Ubah data"]
    L1 --> L2["Tab Psikotes →<br/>Sesuaikan tes"]
    L2 --> L3["Tab Psikotes →<br/>Kirim ulang undangan"]

    Q -->|"Nama, nomor,<br/>tanggal, catatan"| N1["Rincian → Ubah data"]
    N1 --> N2["Selesai"]

    Q -->|"Linknya hilang"| H1["Tab Psikotes →<br/>Lihat link tes"]

    Q -->|"Masa berlaku habis"| M1["Tab Psikotes →<br/>Buka kembali"]
    M1 --> M2["Kabari kandidat lewat WA.<br/>Link lamanya hidup lagi."]
```

Semua langkah di atas **memakai link yang sama**. Yang mematikan link lama
hanya **Terbitkan link baru** — jangan memakainya untuk membetulkan salah ketik.

Dua hal yang paling sering menjebak:

**"Terkirim" bukan berarti sampai.** Artinya suratnya diterima server email
tujuan. Alamat salah ketik yang domainnya benar tetap diterima, jadi
kegagalannya **tidak muncul** di menu "Surat belum terkirim". Kalau kandidat
diam berhari-hari, periksa lagi ejaan alamatnya.

**Buka kembali tidak mengembalikan waktu tes yang sudah habis.** Yang terbuka
lagi hanya tes yang belum disentuh dan yang sedang dikerjakan. Tes yang sudah
dikirim, atau yang timernya sendiri sudah habis, tetap tertutup — dan kalau
semuanya sudah begitu, tombolnya menolak.

---

## 10. Membaca hasil & mengirimnya ke user

Tombol **Tinjau hasil** (tab Psikotes dan sesudahnya) membuka satu jendela
berisi semuanya: jawaban form, jawaban ujian tulis, dan grafik tiap test.
Tidak ada tautan yang membawa Anda keluar dari situ.

Tiga tombol keputusan di bawahnya:

| Tombol | Akibatnya |
|---|---|
| **Lolos, lanjut interview** | pindah ke tab berikutnya |
| **Cadangan** | ditahan, bisa dibuka kembali kapan pun |
| **Tidak lolos** | **mengirim surat penolakan**, dan alasannya wajib diisi |

Hanya tombol ketiga yang mengirim surat.

### Mengirim hasil ke user departemen

Di dalam jendela yang sama, di atas tombol keputusan, ada panel **Kirim hasil
ke user**. Tertutup secara bawaan.

Penerimanya **dipilih dari daftar**, bukan diketik — daftarnya didaftarkan di
**Lowongan → Rincian**. User membuka hasilnya lewat tautan tanpa login.

- Satu tautan per orang per kandidat, dipakai berkali-kali
- Kiriman berikutnya memakai **tautan yang sama** dan ikut memuat hasil
  terdahulu
- Yang **belum pernah** dikirimi tercentang lebih dulu; mengirim ulang boleh,
  tapi harus diminta
- "Terkirim, belum dibuka" ditandai **amber** — itu pertanda paling awal
  suratnya tidak sampai

> Form kandidat **tidak ikut** dikirim ke user. Data pribadi, susunan keluarga,
> dan gaji terakhir tidak dibutuhkan untuk menilai kecocokan kerja.

---

## Yang belum bisa dikerjakan dari layar

| Keadaan | Yang harus dilakukan |
|---|---|
| Kandidat harus **mengulang** tes yang sudah dikerjakan | hubungi pengembang — sesi tes baru |
| Paket lowongan yang benar **kehilangan** tes yang sudah dikerjakan | "Sesuaikan tes" menolak; hubungi pengembang |
| Menghapus kandidat | tidak ada, dan sengaja — pakai "Tidak lolos" |
| Bank soal & tabel norma | lewat terminal, oleh pengembang |

---

## Istilah

| Kata di layar | Artinya |
|---|---|
| **Sesi tes** | satu paket tes untuk satu kandidat, beserta linknya |
| **Attempt** | satu tes di dalam sesi itu |
| **Naskah** | dokumen ketentuan yang disetujui kandidat |
| **Form kandidat** | formulir data diri, dikirim bersama undangan interview |
| **Ujian tulis** | soal uraian, dikirim setelah lolos psikotes |
| **Paket tes** | daftar test psikometri milik satu lowongan |
| **Pemetaan** | menyambungkan lowongan dengan naskah, form, ujian, dan paket tes |

---

*Ditulis 7 September 2026, diperbarui 15 Oktober 2026 (mode pencatatan,
template WhatsApp, tidak lolos di tab Lolos CV & Psikotes). Kalau ada langkah di
sini yang tidak cocok dengan layar, layarnya yang benar — beri tahu supaya berkas
ini diperbarui.*
