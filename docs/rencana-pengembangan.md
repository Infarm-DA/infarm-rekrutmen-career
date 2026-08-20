# Rencana pengembangan

Dokumen ini menjawab satu pertanyaan: **apa yang dibangun berikutnya, dan kenapa
urutannya begitu?**

Isinya tiga lapis, dari yang paling baru:

| Bagian | Isi | Tanggal |
|---|---|---|
| A | Alur rekrutmen ujung ke ujung — rancangan besar | 19 Agu 2026 |
| B | Rekrutmen massal — sebagian sudah selesai | 12 Agu 2026 |
| C | Perbaikan keadaan sekarang + undangan kalender | 11 & 19 Agu 2026 |

Untuk cara kerja yang **sudah berjalan** (jalur masuk lamaran, keamanan, catatan
psikometri), lihat `acuan-teknis.md`.

---

# Bagian A — Alur rekrutmen ujung ke ujung

Dicatat 19 Agustus 2026, hasil pembahasan dengan HRD.

## Alur yang diinginkan

```
Lamaran masuk (email / ketik manual / CSV Glints)
        ↓
Screening CV oleh HRD
   ├─ tidak lolos → surat penolakan
   └─ lolos
        ↓
HRD kirim TAUTAN FORM lewat WhatsApp
   (perjanjian awal + pertanyaan screening)
        ↓
Kandidat mengisi & menyetujui
   ├─ tidak bersedia → tercatat, selesai
   └─ setuju
        ↓
HRD meninjau jawabannya
   ├─ tidak lolos → surat penolakan
   └─ lolos
        ↓
HRD kirim LINK TES lewat EMAIL
        ↓
Kandidat mengerjakan tes
        ↓
HRD meninjau hasilnya
   ├─ tidak lolos → surat penolakan
   └─ lolos
        ↓
Jadwal wawancara  →  hasil wawancara  →  penawaran  →  masuk kerja
        (bagian ini SUDAH ADA di aplikasi)
```

## Keputusan yang sudah diambil

| Pertanyaan | Keputusan | Tanggal |
|---|---|---|
| Tautan form screening dikirim lewat apa? | **WhatsApp**, dan email sebagai cadangan | 19 Agu 2026 |
| Link tes dikirim lewat apa? | **Email saja**, tidak pernah lewat WhatsApp | 19 Agu 2026 |
| Setelah kandidat setuju, tes langsung terbuka? | **Tidak** — HRD meninjau dulu | 19 Agu 2026 |
| Aplikasi mengirim WhatsApp sendiri? | **Tidak** — HRD yang menekan kirim | 19 Agu 2026 |
| Lamaran untuk lowongan tertutup ditolak otomatis? | **Ditandai** otomatis, suratnya tetap HRD yang kirim | 19 Agu 2026 |
| Tampilan halaman lamaran | **Sub-tab mengikuti urutan proses** | 19 Agu 2026 |

### Kenapa link tes hanya lewat email

Tiga alasan, dan ketiganya berdiri sendiri:

1. **Link tes itu semacam kunci.** Siapa pun yang memegangnya bisa mengerjakan
   tes atas nama orang lain. Alamat email sudah terverifikasi sejak melamar;
   nomor WhatsApp bisa salah ketik atau dipakai bersama.
2. **Email punya catatan pengiriman.** Aplikasi mencatat tiap surat: terkirim,
   gagal, kapan. WhatsApp tidak, karena yang menekan kirim manusia.
3. **Setuju belum tentu lolos.** Jawaban screening bisa menggugurkan — gaji jauh
   di atas anggaran, tidak bersedia ditempatkan, baru bisa mulai enam bulan
   lagi. Kalau tes langsung terbuka, slotnya terpakai sebelum ada yang membaca.

HRD tetap boleh mengirim pesan WhatsApp susulan, **asalkan tanpa tautannya**:

> "Halo Pak Budi, terima kasih atas kesediaannya. Link tes psikometri sudah kami
> kirim ke email budi@… Mohon dicek, termasuk folder spam. Berlaku 7 hari."

Aturannya terjaga, tingkat terbacanya tetap naik.

### Kenapa aplikasi tidak mengirim WhatsApp sendiri

Ada tiga cara menghubungi kandidat lewat WhatsApp:

| Cara | Aman? | Biaya | Waktu |
|---|---|---|---|
| Tombol buka WhatsApp — HRD yang kirim | **aman** | gratis | ± 1 hari |
| WhatsApp Business resmi (Meta) | aman | bayar per percakapan | ± 4–5 hari + verifikasi |
| Gateway tidak resmi | **berbahaya** | murah | cepat |

**Gateway tidak resmi jangan dipakai, apa pun alasannya.** Cara kerjanya
menjalankan WhatsApp Web secara otomatis, dan Meta melarangnya. Kalau ketahuan,
nomornya **diblokir permanen** tanpa peringatan — kalau itu nomor resmi Infarm,
seluruh riwayat percakapan dengan kandidat ikut hilang. Risiko keduanya: nomor
dan nama kandidat harus dititipkan ke server penyedia yang kita tidak tahu di
mana letaknya.

Cara pertama sudah menyelesaikan sebagian besar kerepotan — nomor tidak perlu
disalin, naskah tidak perlu diketik ulang, dan tautan tidak mungkin tertukar
antar kandidat. Yang terakhir itu yang paling berbahaya sekarang.

Cara kedua baru masuk akal kalau volumenya sudah ratusan sekali jalan.

## A1. Halaman lowongan yang rinci

**Dikerjakan pertama**, karena dua bagian berikutnya bergantung padanya.

Yang ditambahkan pada tiap lowongan:

| Kolom | Gunanya |
|---|---|
| Jabatan | Staff / Koordinator / SPV / Manajer / Direksi |
| Posisi | Data Analyst, AI Specialist, dst |
| Tanggal buka & tutup | penyaringan otomatis |
| Jumlah dibutuhkan | tahu kapan berhenti mencari |
| **Paket tes** | tes apa saja untuk lowongan ini |

Tiga akibat baiknya:

- **Paket tes per lowongan** menghapus satu langkah manual di tiap kandidat.
  HRD tidak lagi memilih tes satu per satu; sudah ditentukan sejak lowongan
  dibuat. Ini sekaligus menjawab kebutuhan lama: tes berbeda menurut jabatan.
- **Daftar pilihan di form WhatsApp** diambil dari sini, jadi kandidat memilih
  dari lowongan yang benar-benar dibuka.
- **Lamaran untuk lowongan tertutup ditandai sendiri.**

### Penolakan otomatis: berhenti setengah jalan

Sistem **menandai**, HRD **memutuskan mengirim**. Tidak ada surat yang keluar
tanpa ada orang yang menekan tombolnya.

Alasannya dua:

- Surat penolakan tidak bisa ditarik kembali. Salah ketik satu hari pada tanggal
  tutup berarti puluhan orang tertolak tanpa lamarannya pernah dibaca.
- Ada kandidat yang melamar posisi tertutup tapi cocok untuk lowongan lain yang
  masih buka. Kalau langsung ditolak mesin, dia hilang.

### Pekerjaan sekali di awal, dan itu tugas HRD

Daftar lowongan yang ada sekarang terbentuk sendiri dari ketikan bebas di subjek
email — isinya seperti "Staff IT", "IT Support". Memecahnya jadi jabatan +
posisi **tidak bisa otomatis**: hanya orang yang tahu keduanya sama atau bukan.

## A2. Form screening lewat WhatsApp

Dua halaman baru.

### Halaman untuk HRD — menyusun dokumen & pertanyaan

```
Dokumen & Form Screening

  Isi perjanjian awal
  ┌────────────────────────────────────┐
  │ (kotak tulis besar, bisa ditempel  │
  │  dari Word; tebal/miring/poin      │
  │  tetap terjaga)                    │
  └────────────────────────────────────┘

  Pertanyaan screening
   1. Ekspektasi gaji            [ angka    ] [ wajib ]
   2. Bersedia ditempatkan?      [ ya/tidak ] [ wajib ]
   3. Paling cepat bisa mulai    [ tanggal  ] [ wajib ]
   [ + tambah pertanyaan ]

  [ Lihat dulu tampilannya ]   [ Simpan ]
```

**Menyimpan tidak menimpa naskah lama, tapi membuat versi baru.** Kandidat yang
sudah terlanjur setuju tetap terhubung ke naskah yang benar-benar ia baca. Kalau
ditimpa, dan suatu hari ada yang membantah, kita tidak bisa membuktikan apa yang
dulu ditampilkan.

Naskahnya **disunting lewat layar, bukan berkas data** — berbeda dari soal dan
tabel norma. Alasannya sederhana: HRD tidak menjalankan perintah terminal.

### Halaman untuk kandidat — yang dibuka dari tautan WhatsApp

```
Halo Budi Santoso

  Konfirmasi data Anda
    Nama       [ Budi Santoso        ]
    Email      [ budi@email.com      ]  ← boleh diubah
    WhatsApp   [ 0812-3456-7890      ]
    Jabatan    [ Staff          ▾ ]
    Posisi     [ Data Analyst   ▾ ]

  Perjanjian Awal Kerja
    ┌──────────────────────────────┐
    │ (isi perjanjian, digulir)    │
    └──────────────────────────────┘
                        [ Cetak / simpan PDF ]

  Beberapa pertanyaan
    Ekspektasi gaji         [        ]
    Bersedia ditempatkan?   ( ) Ya  ( ) Tidak
    Paling cepat bisa mulai [        ]

  ☐ Saya sudah membaca dan menyetujui perjanjian di atas

         [ Kirim ]        [ Tidak bersedia ]
```

**Jabatan dan posisi berupa daftar pilihan, bukan ketikan bebas.** Ini
menyelesaikan masalah lama: posisi yang ditulis di tengah subjek email dengan
ejaan seenaknya. Kalau kandidat sendiri yang memilih, pemetaannya
**dikonfirmasi oleh orangnya**, bukan ditebak mesin. Kalau pilihannya berbeda
dari yang terbaca sistem, itu justru berguna — HRD melihat "melamar sebagai X,
memilih Y" dan bisa memeriksa.

**Email boleh diubah, dan perubahannya dicatat** (alamat lama + baru), karena ke
sanalah link tes dikirim.

### Yang JANGAN diminta di tahap ini

NIK, KTP, foto, alamat lengkap, data keluarga. Sebagian besar pengisi form ini
tidak akan diterima, dan menyimpan data pribadi mereka menimbulkan kewajiban
menjaganya tanpa manfaat apa pun. Minta itu nanti, saat orangnya benar-benar
akan bergabung.

### Aturan yang tidak boleh dilanggar

- **Gerbang ditahan di server**, bukan sekadar menyembunyikan tombol. Sama
  seperti test yang dimatikan: kalau hanya disembunyikan, tesnya tetap bisa
  dibuka lewat tautan langsung dan persetujuannya jadi tidak berarti.
- **Tautan screening dan tautan tes berbeda kunci.** Kalau tautan screening
  bocor, yang didapat hanya halaman perjanjian; halamannya tidak menyebut apa
  pun tentang tes.
- **Sekali dijawab, tidak bisa diubah.** Membuka ulang menampilkan "Anda sudah
  menjawab pada …". Kalau kandidat ingin mengubah, HRD menerbitkan tautan baru —
  supaya perubahannya ada jejaknya.
- **Tautannya kedaluwarsa.** Saran: 7 hari.

### Yang di luar kemampuan pengembang

Apakah menekan tombol "Saya setuju" **sah secara hukum** sebagai perjanjian —
itu pertanyaan untuk yang menyusun dokumennya. Yang bisa dijamin dari sisi
teknis hanya catatan yang andal tentang **apa yang ditampilkan, kepada siapa,
dan kapan**. Kalau ternyata menuntut tanda tangan sungguhan, rancangan ini tetap
berguna sebagai penyaring awal, tapi tanda tangannya di luar aplikasi.

## A3. Halaman lamaran: sub-tab mengikuti urutan proses

Satu kandidat hanya ada di satu tab. Selesai satu tab, dia pindah sendiri ke
berikutnya.

```
1. Belum screening (12)   2. Lolos CV (4)   3. Dikirim WA (7)   4. Form masuk (3)
5. Dikirim tes (11)   6. Tes selesai (2)   7. Cadangan (5)   8. Tidak lolos (31)
```

Tab yang **menunggu HRD** diberi tanda berbeda:

| Tab | Siapa yang ditunggu |
|---|---|
| 1. Belum screening | **HRD** |
| 2. Lolos CV | **HRD** — tinggal kirim WA |
| 3. Dikirim WA | kandidat |
| 4. Form masuk | **HRD** — tinjau jawabannya |
| 5. Dikirim tes | kandidat |
| 6. Tes selesai | **HRD** — tinjau hasilnya |
| 7. Cadangan | — |
| 8. Tidak lolos | — |

Pada tab 3 dan 5, yang **sudah lama diam** diberi tanda supaya bisa ditagih.

**"Cadangan" bukan tahap, melainkan penanda** yang bisa menempel di tahap mana
pun — setelah CV, setelah tes, atau setelah wawancara. Kalau dijadikan tahap,
ketiganya bercampur dan HRD kehilangan informasi di titik mana orang itu ditahan.

**"Tidak lolos" ditampung jadi satu**, dengan keterangan gugur di tahap mana dan
alasannya.

### Tindakan massal

Kotak centang di tiap baris, satu tombol untuk semua yang tercentang:

```
☑ Budi Santoso
☑ Siti Rahayu
☐ Andi Wijaya

   2 dipilih  →  [ Tandai lolos CV ]  [ Tidak lolos… ]  [ Buat link tes ]
```

WhatsApp **tidak bisa** massal — harus satu per satu, karena yang menekan kirim
manusia. Tapi menandai lolos/tidak, mengirim surat penolakan, dan membuat link
tes bisa sekaligus. Di situ hematnya.

Untuk yang mengirim surat, selalu ada konfirmasi: "Kirim surat penolakan ke 12
orang?" — surat tidak bisa ditarik kembali.

### "Catat lamaran" dan "Impor CSV Glints" jadi jendela mengambang

Muncul di atas tabel, tidak menggeser isinya. Sekarang keduanya mendorong tabel
ke bawah dan HRD kehilangan tempatnya membaca.

## A4. Halaman satu kandidat — dimajukan

Halaman ini **sudah ada**, tapi baru muncul setelah kandidat dibuatkan link tes.
Pada alur baru itu terlambat: sudah ada yang perlu dicatat sebelum tes — hasil
screening CV, jawaban form WA, alasan kalau ditolak di tengah jalan.

**Harus lahir saat lamaran masuk, bukan saat link tes dibuat.**

Isinya, untuk satu orang saja:

- Jawaban form screening beserta versi perjanjian yang ia setujui
- Hasil tiap tes beserta langkah perhitungannya
- Jadwal wawancara, penawaran, onboarding
- Semua surat yang pernah dikirim ke orang itu
- Siapa memutuskan apa, kapan

Ini yang dibuka saat pelamar menelepon bertanya kenapa tidak lolos. **Jangan
dihapus** — kalau dihapus, jejak itu tidak punya rumah.

## A5. Alasan tidak lolos di semua tahap

Setiap kali menekan "tidak lolos", di tahap mana pun:

```
Tidak lolos — Budi Santoso
Tahap: screening CV

  Alasan  [ Pengalaman belum sesuai      ▾ ]
  Catatan [ (boleh dikosongkan)            ]
  ☐ Simpan sebagai cadangan, bukan tidak lolos

           [ Batal ]   [ Simpan ]
```

Daftar alasannya **bisa ditambah dan diubah HRD sendiri** lewat halaman
pengaturan — alasan berubah seiring waktu, dan menunggu pengembang untuk
menambah satu baris pilihan itu tidak masuk akal.

**Yang dilihat kandidat tetap hanya "tidak lolos", tanpa alasan.**

Hasilnya bisa dibaca seperti ini:

```
Gugur di screening CV      31 orang
  Pengalaman belum sesuai      18
  Lowongan sudah ditutup        9
  Berkas tidak lengkap          4

Gugur setelah tes          12 orang
  Skor di bawah batas           9
  Tidak menyelesaikan tes       3
```

## A6. Enam kekurangan lain

### a. Nomor telepon tidak selalu terbaca

Tiga lapis:

1. Sistem membaca nomor dari isi email, termasuk tanda tangan di bawah.
2. Kalau tidak ketemu, HRD mengetik sendiri di baris kandidat itu.
3. Kalau tetap tidak ada, **kirim tautannya lewat email saja** — tautannya sama
   persis, hanya salurannya berbeda.

Lapis ketiga yang menyelesaikan: tidak ada nomor telepon **bukan penghalang**.

Nomor yang bentuknya meragukan **tidak ditebak** — tombol WhatsApp-nya mati dan
HRD diminta memeriksa. Menebak berarti sesekali mengirim data kandidat ke orang
asing. Membaca nomor dari berkas CV sengaja tidak dilakukan karena alasan yang
sama.

### b. Kandidat ganda

Orang yang sama melamar lewat email **dan** Glints, atau melamar dua posisi,
atau melamar lagi beberapa bulan kemudian. Alamat email **belum jadi penanda
unik**, jadi mereka masuk sebagai orang berbeda.

Pada 10 lamaran tidak terasa; pada 100 mulai kacau.

```
Budi Santoso   budi@email.com   ⚠ mirip dengan lamaran 3 Juli 2026
                                  [ orang yang sama ]  [ orang berbeda ]
```

HRD yang memutuskan, bukan sistem — nama sama belum tentu orang sama.

### c. Berapa lama tertahan

Kolom "sudah berapa lama" di tiap tab, dan tanda pada yang melewati batas.
Batasnya bisa diatur HRD.

### d. Berkas CV bisa hilang

CV tidak disimpan di aplikasi — diambil dari kotak surat saat diunduh. Kalau
emailnya terhapus atau dipindah folder, CV-nya tidak bisa dibuka lagi.

Pada alur baru HRD menyaring **tiga kali**, dan penyaringan terakhir bisa
terjadi berminggu-minggu setelah lamaran masuk. Karena itu CV perlu disalin ke
penyimpanan aplikasi saat lamaran ditarik.

Ruang: satu CV 0,5–2 MB, jatah gratis 1 GB — cukup untuk sekitar 1.000 pelamar.
Kalau penuh, CV pelamar lama yang tidak lolos bisa dihapus otomatis.

### e. Kapan lowongan dianggap selesai

Begitu jumlah yang bergabung mencapai jumlah yang dibutuhkan, muncul
pemberitahuan. **Tetap HRD yang menutup** — kadang ada yang mengundurkan diri di
menit terakhir.

### f. Tahap baru di corong rekrutmen

Tiga tahap antara "lolos screening CV" dan "tes berjalan":

| Tahap | Artinya |
|---|---|
| Menunggu persetujuan | tautan sudah dikirim, belum dijawab |
| Menunggu tinjauan | kandidat setuju, HRD belum memutuskan |
| Tidak bersedia | kandidat menolak |

Tanpa ini, kandidat yang sudah dikirimi tautan tapi belum menjawab tidak muncul
di mana pun — hilang di antara dua tahap.

## Urutan pengerjaan Bagian A

| # | Pekerjaan | Perkiraan |
|---|---|---|
| 1 | Lowongan rinci: jabatan, posisi, tanggal, paket tes | 1,5 hari |
| 2 | Halaman dokumen & form (HRD) + halaman kandidat (WA) | 3 hari |
| 3 | Sub-tab step by step + tindakan massal + jendela mengambang | 2 hari |
| 4 | Halaman satu kandidat, dimajukan sejak lamaran masuk | 1 hari |
| 5 | Alasan tidak lolos + penanda cadangan di semua tahap | 1 hari |
| 6 | Nomor telepon: tiga lapis penanganan | 0,5 hari |
| 7 | Penanda lama tertahan | 0,5 hari |
| 8 | Kandidat ganda | 1 hari |
| 9 | Simpan berkas CV | 1 hari |
| 10 | Lowongan terisi | 0,5 hari |

**Sekitar 12 hari kerja.**

Nomor 1 didahulukan bukan karena paling mendesak, tapi karena **nomor 2
bergantung padanya** — daftar pilihan jabatan dan posisi di form berasal dari
sana. Kalau dikerjakan terbalik, nomor 2 harus dibongkar lagi.

## Yang menghambat, dan bukan pekerjaan pengembang

1. **Naskah perjanjian awal** — versi yang benar-benar akan dipakai
2. **Daftar pertanyaan screening** beserta bentuk jawabannya
3. **Daftar alasan tidak lolos** untuk tiap tahap
4. **Merapikan daftar lowongan** jadi jabatan + posisi

---

# Bagian B — Rekrutmen massal

> Dipindahkan dari `rencana-rekrutmen-massal.md`, 19 Agustus 2026. Isinya tidak
> diubah. Sebagian sudah dikerjakan — lihat lampiran di bagian akhirnya.


Dicatat 12 Agustus 2026, hasil pembahasan dengan HRD.

Dokumen ini menjawab satu pertanyaan: **apa yang harus dibangun supaya aplikasi
ini sanggup dipakai saat rekrutmen massal, dan dalam urutan apa?**

Berbeda dari `prioritas-perbaikan.md` yang mendaftar hal-hal yang *kurang* dari
keadaan sekarang, dokumen ini tentang alur yang *belum ada*.

---

## Konteks

Sampai sekarang aplikasi dipakai untuk beberapa kandidat sekaligus. HRD
memperkirakan saat **rekrutmen massal** — ketika beberapa lowongan dibuka
bersamaan — undangan tes bisa dikirim ke **sekitar 100 orang**, dan semuanya
perlu dikabari pada hari yang sama.

Angka 100 itu **puncak, bukan rata-rata harian**. Bedanya penting: sebagian
masalah di bawah baru menggigit kalau volume itu terjadi terus-menerus.

Kabar ke kandidat disepakati lewat **email, bukan WhatsApp** — WhatsApp memakai
nomor pribadi seseorang, riwayatnya ikut kalau orangnya pindah kerja, dan
kandidat menyimpan nomor itu selamanya. Email perusahaan bisa dialihkan saat ada
pergantian staf dan jejaknya bisa diperiksa.

### Alur yang diinginkan HRD

```
buka lowongan → lamaran masuk → screening CV → kabari yang lolos
   → kandidat menyatakan bersedia → link tes → kandidat mengerjakan
```

### Keputusan yang sudah diambil

| Pertanyaan | Keputusan | Tanggal |
|---|---|---|
| Perlu konfirmasi kesediaan kandidat? | **Ya**, tapi lewat tombol di halaman, bukan balasan email | 12 Agu 2026 |
| Kandidat yang menolak boleh berubah pikiran? | **Tidak** — tautannya mati | 12 Agu 2026 |
| Tes harus langsung dikerjakan setelah menyatakan bersedia? | **Tidak** — boleh kembali lagi nanti | 12 Agu 2026 |
| Kabar ke kandidat lewat apa? | Email | 12 Agu 2026 |
| Surat sistem dikirim ke alamat mana? | Alamat lamaran, bukan alamat ketikan kandidat | 12 Agu 2026 |

---

## Ringkasan urutan yang direkomendasikan

| # | Pekerjaan | Siapa | Perkiraan | Kalau diabaikan |
|---|---|---|---|---|
| 1 | Pasang DMARC, tanya batas kirim, lepas blokir IP kantor | pemegang akun hosting | menunggu Niagahoster | Surat berisiko masuk spam pada volume besar; pengujian lokal terus tersendat |
| 2 | Daftar surat gagal terkirim + kirim ulang | pengembang | ± 1 hari + 1 migrasi | Kandidat hilang diam-diam pada 100 undangan |
| 3 | Konfirmasi kesediaan kandidat | pengembang | ± 1½ hari + 1 migrasi | Link terkirim ke orang yang sudah tidak berminat |
| 4 | Penanda "belum dibuka" di halaman Kandidat | pengembang | ± ½ hari | Undangan yang masuk spam tidak ketahuan |
| 5 | Nama kandidat menimpa tampilan di kartu lamaran | pengembang | ± 2 jam | HRD membaca nama versi header email |
| 6 | HRD bisa memperbaiki data diri kandidat | pengembang | ± ½ hari + 1 migrasi | Salah ketik kandidat permanen, tidak ada yang bisa membetulkan |
| 7 | Rencana kapasitas mailbox | HRD / IT | perlu keputusan | CV lama hilang atau mailbox penuh saat rekrutmen berjalan |

Nomor 1 dikerjakan pemegang akun hosting, bukan pengembang. Semula ditulis
sebagai penghambat yang mendahului semuanya; setelah uji hotspot 12 Agustus 2026
peringkatnya turun — lihat rinciannya di B1. Yang tersisa genting dari
butir itu hanya **batas kirim per hari**, karena kalau di bawah 100 maka bentuk
pekerjaan nomor 2 harus berubah.

Nomor 2 sudah bisa dimulai tanpa menunggu jawaban hosting.

---

## B1 — Di luar kode, tapi menentukan

## 1. Batas kirim hosting, SPF, DKIM, DMARC

**Ini yang paling menentukan dan paling sering terlewat.**

### Yang sudah diketahui — hasil pemeriksaan 12 Agustus 2026

Diperiksa lewat DNS dan uji sambungan langsung, tanpa perlu akses cPanel.

| Hal | Temuan |
|---|---|
| Penyedia hosting | **Niagahoster**, server `srv96.niagahoster.com` (45.130.230.151) |
| `mail.infarm.co.id` | 45.130.230.171 — IP berbeda dari server, tapi perilakunya sama |
| SPF | ✅ ada, dan **diuji PASS** oleh Gmail (relai MailChannels, 23.83.212.47) |
| DKIM | ✅ ada, dan **diuji PASS** dengan domain `infarm.co.id` |
| DMARC | ⚠️ tidak ada catatannya — Gmail melaporkan FAIL. Lihat catatan di bawah |
| Sampai ke Gmail | ✅ **kotak masuk, bukan spam** (uji 12 Agustus 2026) |
| IMAP 993 | ✅ stabil, tidak pernah bermasalah |
| SMTP 465 / 587 / 2525 | ❌ menerima sambungan TCP lalu **diam** sampai timeout |

**Dugaan "nama server SMTP-nya berbeda" sudah diuji dan salah.** Port 465, 587,
dan 2525 diuji langsung ke `srv96.niagahoster.com`, ketiganya sama-sama diam.
Jadi tidak perlu lagi memeriksa *Connect Devices* di cPanel.

Diam setelah sambungan diterima adalah tanda tangan firewall yang membuang paket.
Port tertutup akan menolak seketika; hanya paket yang sengaja dibuang yang
mendiamkan sampai penelepon menyerah.

**SMTP sempat berhasil sekali pada 12 Agustus 2026**, lalu gagal lagi dengan
pengaturan yang sama persis. Keberhasilan itu penting: kalau Niagahoster
memblokir SMTP dari luar sebagai kebijakan tetap, satu kali berhasil pun tidak
mungkin terjadi. Kesimpulan sementara: **IP kantor yang diblokir otomatis**
(CSF/cPHulk), dan blokirnya kedaluwarsa lalu terpicu lagi.

### TERJAWAB — uji hotspot, 12 Agustus 2026

Laptop yang sama, `.env` yang sama, kode yang sama. Hanya jaringannya berbeda:

| Jaringan | SMTP |
|---|---|
| Wi-Fi kantor | gagal terus (`Connection timeout`) |
| **Hotspot HP** | **berhasil — login SMTP diterima** |

**Kesimpulan: yang diblokir adalah alamat internet kantor, oleh firewall
server.** Niagahoster tidak memblokir SMTP dari luar sebagai kebijakan, dan tidak
ada yang keliru pada `.env` maupun kode.

### Akibatnya bagi urutan pekerjaan

Butir ini **turun peringkat**. Semula ditulis sebagai penghambat yang mematikan
seluruh rencana; ternyata bukan.

Aplikasi berjalan di **Vercel**, bukan dari jaringan kantor — IP-nya berbeda dan
berganti-ganti, jadi blokir terhadap kantor tidak mengenainya. Yang rusak hanya
pengujian pengiriman dari komputer pengembang, dan itu bisa diakali lewat
hotspot.

Satu hal yang belum terjawab: **apakah IP Vercel ikut terblokir.** Kemungkinannya
kecil, tapi hanya bisa dijawab dengan mencoba — dan itu alasan untuk menaikkan
aplikasi ke Vercel lebih cepat, sekadar untuk menjawab pertanyaan ini sebelum
rekrutmen massal dimulai.

### Yang masih perlu ditanyakan

Akses yang tersedia hanya email + password mailbox — **tidak ada akses cPanel dan
tidak ada tim IT di perusahaan**. Jadi ketiga hal di bawah harus lewat pemegang
akun hosting, yang membuka tiket ke Niagahoster:

1. **Lepaskan blokir IP kantor** di firewall server (CSF/cPHulk), dan masukkan ke
   daftar putih.
2. **Pasang catatan DMARC** untuk `infarm.co.id` — satu baris DNS:

   ```
   Nama : _dmarc.infarm.co.id
   Tipe : TXT
   Isi  : v=DMARC1; p=none
   ```

   `p=none` berarti "pantau saja, jangan tolak apa pun". Sengaja bukan
   `p=reject`: kalau ada sistem lain milik Infarm yang juga mengirim atas nama
   domain ini, kebijakan keras akan menolaknya, dan itu baru ketahuan setelah
   ada yang komplain.

   `rua=` (alamat laporan) sengaja tidak disertakan. Laporan DMARC datang harian
   dari Google, Microsoft, dan lainnya berupa lampiran XML — pada mailbox yang
   kuotanya sudah ketat itu tambahan yang tidak sepadan.

   **Ini perbaikan, bukan penghambat.** Google mewajibkan DMARC hanya untuk
   pengirim di atas 5.000 surat/hari ke Gmail; di bawah itu cukup SPF **atau**
   DKIM, dan Infarm punya keduanya dengan status PASS. Puncak 100 surat masih
   jauh di bawah ambang.

   Bagian yang biasanya jadi ganjalan sudah beres: DKIM lulus dengan domain yang
   sama dengan alamat pengirim, jadi syarat kesejajaran DMARC sudah terpenuhi.
   Begitu catatannya dipasang, statusnya langsung PASS tanpa perlu mengubah apa
   pun lagi.
3. **Berapa batas kirim per jam dan per hari** untuk akun ini? Hosting bersama
   umumnya 100–500 surat per jam, sebagian hanya 200 per hari. Kalau batasnya
   100/hari, undangan saja sudah menghabiskannya.

Kalau batas kirimnya tidak cukup, pilihannya: mencicil pengiriman ke beberapa
hari, atau memakai layanan pengirim lain. Keduanya mengubah bentuk pekerjaan
nomor 2, jadi jawabannya perlu didapat lebih dulu.

### Jalan pintas kalau tidak ada yang bisa dihubungi

**Gmail SMTP** tidak butuh akses hosting sama sekali, dan dari sisi kode hanya
mengganti empat baris di `.env`. Batas Gmail gratis ±500 penerima/hari — cukup
untuk puncak 100.

Rantai persiapannya: aktifkan verifikasi dua langkah → buat **App Password** 16
karakter (password Gmail biasa sudah tidak bisa dipakai aplikasi sejak 2022) →
daftarkan `karir@infarm.co.id` sebagai *"Send mail as"* supaya pengirimnya tidak
tampil sebagai alamat `@gmail.com` → tambahkan `include:_spf.google.com` ke SPF
domain.

Langkah terakhir tetap butuh akses DNS. Tanpa itu, surat yang mengaku dari
`@infarm.co.id` tapi dikirim server Google akan dicurigai dan masuk spam.

## 7. Kapasitas mailbox

Aplikasi ini **sengaja tidak menyimpan salinan CV** — berkasnya diambil dari
mailbox setiap kali diunduh. Keputusan itu benar untuk volume kecil: hemat
tempat, dan data pribadi tidak digandakan tanpa perlu.

Pada rekrutmen massal ia berbalik jadi beban. Konsekuensinya: **email lamaran
tidak boleh dihapus selamanya**, karena menghapusnya berarti menghapus CV-nya.

Dengan 100 lamaran per hari dan CV rata-rata 1 MB, mailbox tumbuh sekitar 3 GB
per bulan. Hosting Infarm sudah penuh kuota gratisnya dan menambah kapasitas
berbiaya.

Tiga pilihan, dan ini keputusan HRD/manajemen, bukan keputusan teknis:

| Pilihan | Konsekuensi |
|---|---|
| Tambah kapasitas mailbox | Berbiaya, tapi paling sederhana |
| Simpan CV di penyimpanan lain | Perlu pengembangan, dan menggandakan data pribadi — ada kewajiban PDP yang mengikutinya |
| Terima CV lama hilang setelah sekian bulan | Gratis, tapi aplikasi harus diubah supaya **berkata jujur ketika berkasnya sudah tidak ada**, bukan menampilkan error |

Yang ketiga paling murah dan paling jujur, asal batas waktunya disepakati dan
ditulis di layar.

---

## B2 — Pekerjaan pengembangan

## 2. Daftar surat gagal terkirim + tombol kirim ulang

**Paling mendesak dari sisi kode.**

Sekarang kalau satu surat gagal terkirim, HRD melihat peringatannya **satu kali**
di layar, lalu hilang saat halaman ditutup. Pada 5 kandidat sehari itu masih bisa
diingat. Pada 100, tidak ada manusia yang sanggup — dan kandidat yang tidak
menerima undangan **tidak akan mengeluh, dia hanya menghilang**.

Ini bukan kemungkinan teoretis: SMTP Infarm sekarang masih putus-nyambung, jadi
kegagalan pasti terjadi.

### Yang perlu dibangun

- Catatan tiap percobaan kirim: ke siapa, jenis suratnya, berhasil atau tidak,
  alasan gagalnya, kapan.
- Halaman atau panel **"Belum terkirim"** yang bertahan sampai dibereskan.
- Tombol **kirim ulang** per baris, dan sekaligus untuk semuanya.
- Kalau kirim ulang tetap gagal, alasannya ditulis apa adanya — jangan menelan
  error jadi "gagal" tanpa keterangan.

### Yang perlu diperhatikan

Pengiriman ulang berkelompok **tidak boleh dijalankan dalam satu permintaan**.
Seratus surat berurutan lewat SMTP butuh beberapa menit, jauh melewati batas umur
function di Vercel. Bentuknya harus dicicil dan bisa dilanjutkan — pola yang sama
dengan penarikan email sekarang: kerjakan sebagian, simpan posisinya, lanjutkan
pada panggilan berikutnya.

**Link tes tidak boleh dibuat ulang saat kirim ulang.** Tanda tangan link tidak
pernah disimpan, jadi surat yang dikirim ulang harus memakai link yang sama —
kalau tidak, mekanismenya berubah jadi menerbitkan link baru dan mematikan yang
lama, yang bukan itu maksudnya.

**Perkiraan:** ± 1 hari, satu migrasi (tabel catatan pengiriman).

---

## 3. Konfirmasi kesediaan kandidat

### Alur

```
Email (1 surat)  →  Halaman konfirmasi  →  Formulir data diri  →  Tes
                          │
                          └─ Belum bersedia → alasan → sesi ditutup
```

Satu email berisi kabar lolos berkas **sekaligus** tautannya. Tidak ada surat
pemberitahuan terpisah — itu akan menggandakan volume jadi 200 surat dan
menambah masa menunggu yang harus dilacak HRD.

### Aturan yang tidak boleh dilanggar

**Email hanya boleh memuat SATU tautan, menuju halaman biasa.** Pilihan
Ya/Tidak diambil di halaman itu lewat tombol, bukan lewat alamat yang bisa
dibuka sekadar dengan mengunjunginya.

Alasannya: pemindai antivirus, penyaring spam perusahaan, dan sebagian layanan
email **membuka setiap tautan di dalam surat** untuk memeriksanya sebelum
orangnya sempat membaca. Kalau "tidak bersedia" berupa tautan langsung, satu
klik mesin akan mematikan lamaran orang secara permanen, tanpa ada yang tahu.

Membuka halaman tidak boleh mengubah apa pun. Hanya menekan tombol yang
mengubah.

**Konfirmasi diletakkan sebelum formulir data diri.** Kandidat yang menolak jadi
tidak perlu menyerahkan NIK, tanggal lahir, dan alamat rumah sama sekali.
Mengumpulkan data pribadi dari orang yang batal ikut adalah pengumpulan yang
tidak ada gunanya — persis yang dilarang asas minimalisasi data UU PDP
No. 27/2022.

### Pengaman untuk keputusan yang tidak bisa dibatalkan

Karena menolak bersifat final bagi kandidat:

- **"Ya, saya bersedia"** jadi tombol utama yang besar.
- **"Belum bersedia"** jadi tautan teks biasa di bawahnya — bukan tombol merah
  sebesar yang satunya. Beda ukuran itu sendiri mengurangi salah tekan di HP.
- Tekanan pertama **tidak langsung mengeksekusi**: muncul dulu *"Setelah ini
  tautan tidak bisa dibuka lagi. Yakin?"* dengan pilihan mundur.

**HRD tetap punya jalan keluar.** "Tidak bisa akses lagi" berlaku untuk
kandidat, bukan untuk perusahaan — kalau ada yang mengabari salah pencet, HRD
menerbitkan link baru lewat halaman sesi, mekanismenya sudah ada. Final bagi
kandidat, tapi kekeliruan tetap bisa diperbaiki manusia.

### Alasan menolak — daftar tertutup

Kolom bebas tidak bisa dihitung. Usul isinya, mengikuti pola daftar alasan tidak
lolos yang sudah ada:

- Sudah diterima di tempat lain
- Tidak jadi melamar
- Waktunya tidak memungkinkan
- Posisi tidak sesuai harapan
- Lainnya (boleh diisi sendiri)

Ini data rekrutmen yang berguna. Kalau ternyata separuh menolak karena "sudah
diterima di tempat lain", artinya prosesnya kelamaan — temuan yang tidak akan
pernah muncul kalau alasannya tidak dicatat.

### "Boleh nanti" — batasnya harus disebut

Kandidat boleh pulang dan kembali, tapi tetap dibatasi masa berlaku link (3/7/14/
30 hari, dipilih HRD). Layar konfirmasi **wajib** menuliskan tanggalnya
terang-terangan: *"Tautan berlaku sampai 19 Agustus 2026."*

Tanpa itu, "boleh nanti" terbaca sebagai "kapan saja", dan yang kecewa adalah
orang yang kembali di hari kedelapan.

Timer tes tetap baru berjalan saat menekan "Mulai" — tidak ada yang berubah di
sana.

### Perubahan database

Semuanya penambahan, tidak ada yang dihapus:

1. Satu nilai status sesi baru: `DECLINED`
2. Kolom di `test_sessions`: kapan menyatakan bersedia, kapan menolak, alasannya
3. Tidak ada perubahan pada tabel jawaban, hasil, maupun norma

**Perkiraan:** ± 1½ hari, satu migrasi.

---

## 4. Penanda "belum dibuka" di halaman Kandidat

Setelah konfirmasi ada, tiga keadaan yang sekarang tercampur jadi terpisah:

| Status | Artinya bagi HRD |
|---|---|
| **Belum dibuka** | Surat mungkin tidak sampai — periksa alamatnya |
| **Dibuka, belum menjawab** | Sampai, tapi ragu — mungkin perlu diingatkan |
| **Bersedia, belum mulai** | Aman, tinggal menunggu |
| Sedang mengerjakan | — |
| Selesai | — |
| **Menolak** | Beserta alasannya |
| Kedaluwarsa | Tidak ada tanggapan sampai batas waktu |

**"Belum dibuka" yang paling berharga saat rekrutmen 100 orang** — itu
satu-satunya pertanda awal bahwa undangan masuk spam atau alamatnya salah,
sebelum kandidatnya telanjur hilang.

Datanya sudah ada di aplikasi sekarang (`test_sessions.last_access_at`), hanya
belum ditampilkan sebagai penanda. Saringan di halaman Kandidat perlu ditambah.

**Perkiraan:** ± ½ hari, tanpa migrasi.

---

## 5. Nama kandidat menimpa tampilan di kartu lamaran

Sekarang kartu di halaman Lamaran masuk membeku di nama versi header email.
Kandidat yang mengisi `Bunga Lestari` tetap tampil sebagai `bunga`.

**Aturannya: ubah yang ditampilkan, jangan timpa yang tersimpan.** Data lamaran
adalah catatan tentang *apa yang datang*; menimpanya menghilangkan kemampuan
menjawab "email itu aslinya dari siapa".

Jadi judul kartu memakai nama dari kandidat begitu tersedia, dengan nama versi
email turun jadi keterangan kecil.

Kolom **"Data diri kandidat"** beserta penanda kuning saat nama/email berbeda
**sudah dibangun 12 Agustus 2026**. Yang tersisa hanya memindahkan namanya ke
judul kartu.

**Perkiraan:** ± 2 jam, tanpa migrasi.

---

## 6. HRD bisa memperbaiki data diri kandidat

Formulir data diri hanya bisa diisi **sekali**. Setelah tersimpan, kandidat tidak
bisa mengubahnya, dan HRD juga tidak — tidak ada layar untuk itu sama sekali.

Artinya kalau kandidat salah ketik emailnya sendiri, kesalahan itu permanen.

Selama surat sistem dikirim ke **alamat lamaran** (keputusan 12 Agustus), ini
belum genting. Ia jadi wajib kalau suatu saat alamat ketikan kandidat dipakai
untuk berkorespondensi — kalau tidak, kita membangun jalur yang bisa rusak
permanen tanpa alat perbaikan.

Perlu dicatat juga: `Candidate.email` **belum unik** (hanya `@@index`), jadi
kandidat yang memakai alamat berbeda dari alamat lamarannya membuat pencocokan
antar sesi makin tidak bisa diandalkan.

**Perkiraan:** ± ½ hari, satu migrasi (jejak siapa mengubah apa).

---

## B3 — Keputusan yang masih terbuka

| Pertanyaan | Kenapa perlu dijawab |
|---|---|
| Apakah pelamar yang **tidak lolos screening CV** diberi kabar? | Suratnya sudah jadi tapi dorman (`MAIL_PENOLAKAN_AKTIF`). Ini keputusan kebijakan, bukan teknis. |
| Apakah pelamar yang **tidak lolos tes** diberi kabar? | Sama, dan menambah ±100 surat lagi pada rekrutmen massal — berpengaruh ke batas kirim hosting. |
| Berapa lama CV disimpan sebelum boleh dihapus dari mailbox? | Menentukan pilihan kapasitas di nomor 7. |
| Apakah kolom email di formulir kandidat diisikan otomatis dari alamat lamaran? | Mengurangi salah ketik. Tetap bisa diubah — mengunci akan melarang orang memberi tahu kalau alamatnya keliru. |
| Apakah halaman detail sesi menampilkan **kedua** alamat kalau berbeda? | Sekarang hanya satu yang tampil, jadi ketidakcocokan tidak terlihat sama sekali. |

---

## B4 — Yang tidak jadi masalah, dan kenapa

Dicatat supaya tidak dibahas ulang.

**Membaca balasan email kandidat — dibatalkan.** Mencocokkan balasan dengan
orangnya bisa dilakukan lewat header `In-Reply-To`. Yang tidak bisa adalah
menafsirkan isinya: *"Terima kasih atas informasinya"* itu bersedia atau menolak?
Salah baca berarti kandidat yang sebenarnya bersedia ditandai menolak lalu
**hilang dari proses tanpa ada yang tahu** — dia tidak akan mengeluh, dia hanya
menganggap tidak diterima. Ini kategori kesalahan yang sama dengan mengarang
angka psikometri. Diganti tombol di halaman.

**Pengiriman per klik.** Undangan dikirim satu per satu saat HRD menekan
"Lolos", bukan seratus sekaligus. Tidak ada permintaan berumur panjang dan tidak
ada risiko terpotong Vercel. Ini baru berubah kalau ada tombol "kirim semua" —
lihat catatan pencicilan di nomor 2.

**Balasan kandidat mengotori daftar lamaran.** Tidak terjadi. Penarikan sekarang
hanya mengambil email yang **diberi bendera** di webmail
(`IMAP_HANYA_BERTANDA="true"`), jadi balasan biasa tidak ikut masuk.

**Skor psikometri terkirim lewat email.** Tidak, dan jangan pernah. Isi surat
sekarang tidak memuat angka apa pun — hanya kabar tahapan. Skor DISC/PAPI adalah
data pribadi sensitif; begitu terkirim ia hidup di kotak surat orang lain
selamanya dan bisa diteruskan ke mana saja.

---

## B5 — Lampiran: keadaan per 12 Agustus 2026

Supaya jelas apa yang sudah ada saat rencana ini disusun.

**Sudah jalan:**

- Penarikan lamaran lewat IMAP, mode bendera (`INBOX`,
  `IMAP_HANYA_BERTANDA="true"`). Diuji dan berhasil.
- Pratinjau CV di tab baru untuk PDF; jenis lain tetap unduhan.
- Kolom posisi diketik/disetujui HRD saat membuat link, dengan usulan dari subjek
  email. Riwayat posisi mencocokkan test otomatis untuk pelamar berikutnya.
- Kolom "Ditarik oleh" mencatat siapa memasukkan lamaran (migrasi
  `20260812000000_pencatat_penarik_lamaran` — **jalankan `npx prisma migrate
  deploy` kalau belum**).
- Kolom "Data diri kandidat" dengan penanda kuning saat berbeda dari lamaran.
- Keputusan hasil tes (lanjut interview / cadangan / tidak lolos) di halaman sesi.

- Pengiriman email **terbukti sampai ke Gmail di kotak masuk** (12 Agustus 2026),
  dengan SPF dan DKIM lulus. Nama pengirim, alamat balasan, judul, dan isi teks
  polos semuanya tampil benar.

**Belum jalan:**

- SMTP gagal dari jaringan kantor (IP terblokir firewall server). Berhasil dari
  jaringan lain — lihat nomor 1.
- Surat penolakan sudah dibangun tapi dorman.
- Daftar uji manual `docs/uji-manual.md` (A–J, 117 butir) belum pernah dijalankan
  terhadap data sungguhan.

**Berkas terkait:** `prioritas-perbaikan.md` (perbaikan keadaan sekarang),
`rencana-lamaran-email.md` (rancangan awal fitur lamaran email),
`uji-manual.md` (daftar uji).

---

# Bagian C — Perbaikan keadaan sekarang

> Dipindahkan dari `prioritas-perbaikan.md`, 19 Agustus 2026. Bagian keamanannya
> pindah ke `acuan-teknis.md`.

Dicatat 11 Agustus 2026.

Daftar ini menjawab satu pertanyaan: **kalau harus memilih, kerjakan yang mana
dulu?** Urutannya ditentukan dengan pertanyaan lanjutan — *kalau ini diabaikan,
apa yang rusak?*

Dokumen ini juga merangkum hasil pemeriksaan keamanan 10 Agustus 2026, supaya
temuannya tidak tercecer di riwayat percakapan.

> **Catatan 12 Agustus 2026.** Daftar ini tentang memperbaiki keadaan sekarang.
> Untuk alur yang **belum ada** — konfirmasi kesediaan kandidat, penanganan ±100
> undangan sekali jalan, batas kirim hosting, kapasitas mailbox — lihat
> `rencana-rekrutmen-massal.md`. Beberapa butir di bawah sudah selesai sejak
> dokumen ini ditulis (kredensial IMAP, norma PAPI); lampiran di dokumen itu
> mencatat keadaan terkini.

---

## Ringkasan urutan

| # | Pekerjaan | Siapa | Perkiraan | Kalau diabaikan |
|---|---|---|---|---|
| 1 | Lengkapi angka psikometri yang kosong | HRD / psikolog | menunggu jawaban | Hasil tes tidak lengkap — **proyeknya tidak menyelesaikan apa pun** |
| 2 | Jalankan daftar uji manual | HRD | 1–2 jam | Kandidat pertama yang menemukan kerusakannya |
| 3 | Ganti password semua akun HRD | HRD | 5 menit | Satu password lemah membuka semuanya |
| 4 | Pembatas percobaan login | pengembang | ± ½ hari + 1 migrasi | Password bisa ditebak tanpa henti |
| 5 | Isi kredensial IMAP | HRD / IT | 15 menit | Lamaran email tetap dicatat manual |
| 6 | Nyalakan RLS di 13 tabel lama | HRD | 10 menit | Satu jalur terbuka kalau kunci Supabase bocor |
| 7 | Pemantau error | pengembang | ± ½ hari | Kegagalan di server tidak ada yang tahu |
| 8 | Penyapu sesi terbengkalai | pengembang | ± ½ hari | Sesi menggantung menumpuk |
| 9 | Perlindungan halaman tingkat lanjut (CSP) | pengembang | ± 1 hari | Lapisan terakhir tidak ada |
| 10 | Naik ke Next 16 | pengembang | ± 1 hari, berisiko | Peringatan `postcss` tetap muncul |

Tiga teratas semuanya pekerjaan HRD, bukan pengembang. Itu memang gambaran
keadaan sekarang: sisi kodenya sudah lebih jauh daripada sisi datanya.

---

## C1 — Tiga yang harus didahulukan

## 1. Angka psikometri yang masih kosong

Aplikasi sudah bisa mengirim link, menerima jawaban, dan menghitung skor. Tapi
beberapa angka penentu belum pernah diberikan HRD/psikolog, dan aplikasi
**sengaja menampilkan "—" daripada menebak**.

### Sudah dijawab HRD, 11 Agustus 2026

| Bagian | Pertanyaan | Jawaban |
|---|---|---|
| DISC | Batas kategori tinggi/sedang/rendah | **Tidak ada** — DISC memang tidak memakai pengelompokan itu. Kolom kategori sengaja kosong; bukan data yang kurang. Peringatan di halaman hasil sudah dihapus. |
| DISC | Sel kosong Line 3, dimensi S pada selisih +6 | **4,3** — sudah diisi di `prisma/data/disc-norms-line3.csv` baris 30 |
| PAPI | Batas kategori Rendah/Sedang/Tinggi | **Dihapus.** HRD mengirim lembar tafsir yang sesungguhnya: jumlah rentang berbeda-beda tiap faktor (A dan G punya 2, K dan Z punya 5), jadi tiga kategori tidak bisa memuatnya. Hasil kini menampilkan skor 0–9 + kalimat penjelasan rentangnya. |
| PAPI | 40 dari 60 teks deskripsi kosong | **Selesai** — lembar tafsir baru mengisi keenam puluh rentang. |
| Durasi | 15 / 15 / 25 menit | Dibiarkan seperti sekarang untuk sementara |

### Masih menunggu jawaban

| Bagian | Yang belum ada | Akibatnya di layar |
|---|---|---|
| DISC | Aturan untuk 2 kombinasi tanda yang belum tercakup 40 rumus | Sebagian kandidat tidak dapat rujukan kepribadian |
| PAPI | **13 rentang yang bertindih atau berlubang** | Import ditolak — norma PAPI belum bisa diperbarui sama sekali |

### PAPI: rentang yang harus dirapikan dulu

Lembar tafsir yang dikirim HRD 11 Agustus 2026 lengkap isinya (60 rentang, semua
ada kalimatnya), tetapi batas angkanya belum bisa dipakai apa adanya. Jalankan:

```bash
npm run cek:papi-norms
```

Perkakas itu menyebut baris mana saja yang bermasalah. Dua jenisnya:

**Bertindih** — satu skor masuk dua rentang sekaligus, jadi penjelasan yang
dipakai ditentukan urutan baris. Tidak akan pernah disadari saat membaca CSV.
Terjadi pada 11 faktor: N, G, V, F, I, S, O, X, E, K, Z. Contoh N: rentangnya
`0-3, 3-4, 4-6, 6-9` — skor 3, 4, dan 6 masing-masing muncul dua kali.

**Berlubang** — ada skor yang tidak masuk rentang mana pun, jadi kandidatnya
tidak dapat penjelasan apa pun:

| Faktor | Skor tanpa rentang | Yang terlihat di berkas |
|---|---|---|
| I | 8, 9 | baris 54 dan 55 sama-sama tertulis `5,7` |
| S | 7, 8, 9 | barisnya tertulis `0,6` dan `6,6` |

**Angkanya tidak diubah program.** Keduanya terlihat seperti salah ketik, dan
tafsiran yang masuk akal ada — tapi menebak batas skor psikometri sama saja
memalsukan hasil tes orang. Ini keputusan psikolog.

Selama belum dirapikan, `npm run verify:papi` menyisakan **3 pemeriksaan gagal**
yang semuanya menunjuk masalah di atas. Itu memang tugasnya. Aplikasi tetap
berjalan memakai norma lama di database sampai import berhasil.

Tiga salah ketik kecil pada teksnya juga belum dibetulkan, menunggu persetujuan:
`bertanggun jawab` (N 4-6), `Sanagt tergantung` (O 6-9), `Mudh gelisah` (Z 8-9).

**Kenapa ini nomor satu.** Aplikasi yang bocor tapi hasilnya benar masih bisa
dipakai sambil ditambal. Aplikasi yang aman tapi hasilnya setengah kosong tidak
menyelesaikan masalah apa pun — HRD tetap menghitung manual, padahal justru itu
yang hendak dihapus proyek ini.

Ini juga pekerjaan yang **paling lama menunggu orang lain**. Angkanya tidak
boleh dikarang: menebak di sini sama saja memalsukan hasil tes orang. Semua item
lain di daftar ini bisa dikerjakan sambil menunggu jawabannya.

**Langkah konkret:** kirim enam baris di tabel atas sebagai daftar pertanyaan ke
psikolog/HRD. Setelah jawabannya datang, memasukkannya hanya mengedit berkas di
`prisma/data/` lalu menjalankan `import:*` — tidak menyentuh kode.

## 2. Jalankan daftar uji manual

**Belum ada satu pun bagian aplikasi ini yang pernah benar-benar dijalankan.**
Yang sudah lolos baru pemeriksaan otomatis, dan itu hanya membuktikan kodenya
tidak salah tulis — bukan bahwa alurnya masuk akal dipakai orang.

Daftarnya di [uji-manual.md](uji-manual.md), bagian A–H. Yang paling penting
bagian **B**: satu putaran penuh dari sisi kandidat, dari membuka link sampai
hasilnya muncul di dashboard.

Kerjakan sendiri sebagai kandidat palsu dulu, sebelum ada pelamar sungguhan yang
jadi kelinci percobaan.

## 3. Ganti password semua akun HRD

Lima menit, gratis, dan menutup lubang yang lebih besar daripada semua pekerjaan
teknis di bawahnya. Syaratnya dua: panjang, dan **tidak sama dengan password di
layanan lain**.

Ini juga mengubah bobot item nomor 4. Penebakan password tanpa batas hanya
berbahaya kalau ada password yang lemah; begitu semuanya kuat, pembatas login
jadi lapis kedua, bukan penambal darurat.

---


---

## C2 — Undangan interview & kalender

Dicatat 19 Agustus 2026, setelah menelusuri fitur undangan kalender yang sudah
berjalan.

Undangan interview dikirim sebagai **lampiran jadwal** pada email, bukan lewat
sambungan ke Google Calendar. Itu keputusan yang benar dan tidak perlu diubah:
lampiran masuk ke kalender **kandidat** juga, apa pun layanan emailnya, sedangkan
sambungan langsung hanya menulis ke kalender Infarm. Rinciannya di
`src/lib/kalender.ts`.

Empat hal yang belum ditangani, urut menurut akibatnya kalau diabaikan.

| # | Pekerjaan | Perkiraan | Kalau diabaikan |
|---|---|---|---|
| 1 | Kirim pembatalan jadwal | ± ½ hari | **Kandidat datang ke interview yang sudah batal** |
| 2 | Jawaban Ya/Tidak masuk ke aplikasi | ± 1 hari | HRD membuka email satu per satu untuk tahu siapa bersedia |
| 3 | Peringatan bentrok jadwal | ± ½ hari | Satu pewawancara dijadwalkan dua interview di jam yang sama |
| 4 | Tautan rapat tetap per pewawancara | ± ½ hari | Salin-tempel tautan tiap kali, dan salah tempel tidak ketahuan |

## 1. Kirim pembatalan jadwal

Kemampuannya **sudah ada** di `buatIcs()` (parameter `dibatalkan`) dan pada tipe
`ics` di `mailer.ts` (`metode: 'CANCEL'`), tapi belum ada tombol yang
memanggilnya. Yang kurang: tombol di panel interview, satu nilai `JenisSurat`
untuk pencatatannya, dan menaikkan `interviewRevision` seperti saat jadwal
diubah.

Sampai itu ada, acara yang dibatalkan **tetap tertinggal di kalender kandidat**
beserta pengingat 1 jam sebelumnya. Pembatalan harus dikabari manual.

## 2. Jawaban Ya/Tidak masuk ke aplikasi

Sekarang jawaban kandidat terkirim sebagai email biasa ke kotak surat rekrutmen,
dan tidak ada jejaknya di halaman kandidat.

Aplikasi **sudah bisa membaca kotak surat itu** — kemampuan yang dipakai menarik
lamaran. Yang perlu ditambah: mengenali surat yang berisi jawaban undangan,
mencocokkannya lewat `TestSession.interviewUid` yang sudah kita simpan, lalu
mencatat siapa menjawab apa dan kapan.

Dua batasnya harus disebutkan sejak awal, jangan dijanjikan lebih:

- **Tidak seketika** — mengikuti irama penarikan surat yang sama seperti lamaran.
- **Tidak semua tertangkap** — kandidat yang membalas dengan kata-kata, bukan
  dengan tombol, tidak terbaca otomatis.

Mekanismenya sama dengan rencana konfirmasi kesediaan kandidat di
`rencana-rekrutmen-massal.md`, jadi keduanya sebaiknya dikerjakan sekaligus.

## 3. Peringatan bentrok jadwal

**Hanya terhadap jadwal yang dibuat aplikasi ini sendiri.** Membaca kalender asli
pewawancara sengaja tidak dilakukan: itu menuntut setiap pewawancara memberi izin
membuka kalender pribadinya, dan isinya jauh melampaui urusan rekrutmen.

Bentrok yang benar-benar sering terjadi adalah bentrok dengan interview lain, dan
semua itu ada di database ini.

## 4. Tautan rapat tetap per pewawancara

Aplikasi **tidak** membuatkan tautan Google Meet, dan sebaiknya tetap begitu.
Membuat tautan sendiri menuntut sambungan berizin ke akun Google Infarm beserta
kunci akses yang harus diperbarui berkala — kalau kuncinya kedaluwarsa atau
dicabut, penjadwalan berhenti bekerja tanpa pemberitahuan. Perkiraan 2–3 hari,
ditambah kerapuhan yang menetap.

Yang murah dan cukup: simpan satu tautan rapat tetap milik tiap pewawancara,
lalu isi otomatis begitu pewawancaranya dipilih.

---

# Riwayat

- **10 Agustus 2026** — migrasi `20260810000000_lamaran_email` dijalankan lewat
  SQL Editor Supabase dengan RLS dinyalakan pada 3 tabel baru; catatannya
  disusulkan dengan `prisma migrate resolve --applied`.
- **10 Agustus 2026** — pemeriksaan keamanan; 2 temuan diperbaiki, 1 masih
  terbuka (lihat acuan-teknis.md Bagian B).
- **11 Agustus 2026** — daftar ini dibuat.
- **19 Agustus 2026** — C2 ditambahkan: empat kekurangan pada undangan
  interview & kalender, beserta alasan kenapa sambungan penuh ke Google Calendar
  sengaja tidak dikerjakan.
