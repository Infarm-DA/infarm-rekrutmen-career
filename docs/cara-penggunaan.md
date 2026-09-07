# Cara penggunaan

Panduan memakai layarnya, urut dari nol sampai hasil psikotes selesai dibaca.
Untuk **HRD**, bukan pengembang.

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

Menu **Form screening** → sub-tab **Naskah ketentuan**.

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

**Tab 2 — Lolos CV.** Tombol **Kirim link tes**. Paket tesnya dibaca dari
lowongannya, tidak ditanya lagi. Bisa lewat **email** (tercatat) atau
**WhatsApp** (tidak ada catatan pengiriman sama sekali — Anda yang menekan
kirim). Bisa dijalankan massal lewat email.

**Tab 3 — Psikotes.** Yang sudah selesai naik ke atas. Tombol **Tinjau hasil**
membuka jendela lebar berisi grafik seluruh tesnya, jawaban formnya, dan tiga
tombol keputusan. Empat tombol lain di tab ini dipakai kalau ada yang perlu
dibetulkan — lihat bagian 9.

**Tab 4 — Tes teknis.** **Kirim tautan ujian**. Kalau lowongannya tidak memakai
ujian tulis, kandidat langsung lewat ke tab 5.

**Tab 5 — Interview & form.** **Atur jadwal & kirim** menyimpan jadwalnya,
mengirim undangan ke kandidat **dan** pewawancara, melampirkan berkas kalender,
serta menerbitkan **form kandidat** di surat yang sama. Ketiganya satu tombol
dengan sengaja — dipisah, yang sering terjadi jadwalnya terkirim dan formnya
lupa.

**Tab 6, 7, 8.** Mencatat hasil interview, penawaran, dan tanggal masuk kerja.
Aplikasi **tidak mengirim surat apa pun** dari ketiga tahap ini.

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

Urutan tesnya bebas; yang mengunci hanya formulir yang belum diisi dan tes lain
yang timernya sedang berjalan.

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

*Ditulis 7 September 2026. Kalau ada langkah di sini yang tidak cocok dengan
layar, layarnya yang benar — beri tahu supaya berkas ini diperbarui.*
