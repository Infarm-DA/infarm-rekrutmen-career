# Rencana pengembangan

Dokumen ini menjawab satu pertanyaan: **apa yang dibangun berikutnya, dan kenapa
urutannya begitu?**

Isinya empat lapis, dari yang paling baru:

| Bagian | Isi | Tanggal |
|---|---|---|
| A | Alur rekrutmen ujung ke ujung — **rancangan yang berlaku** | 21 Agu 2026 |
| A-lama | Rancangan sebelumnya, sebagian sudah digantikan | 19 Agu 2026 |
| B | Rekrutmen massal — sebagian sudah selesai | 12 Agu 2026 |
| C | Perbaikan keadaan sekarang + undangan kalender | 11 & 19 Agu 2026 |

Untuk cara kerja yang **sudah berjalan** (jalur masuk lamaran, keamanan, catatan
psikometri), lihat `acuan-teknis.md`.

> **Keadaan 15 Oktober 2026 — baca ini sebelum bagian di bawah.**
>
> - **Urutan corong sudah dibalik** (29 Agustus 2026): lolos CV → psikotes →
>   tes teknis → interview (+ form kandidat). Tab Progress rekrutmen tinggal
>   **sebelas** — delapan berjajar + Cadangan, Mengundurkan diri, Tidak lolos.
>   Rancangan "13 sub-tab" di A3 dan urutan "form screening dulu" di Bagian A
>   adalah riwayat; daftar tab yang berlaku ada di `tabLamaranLabel`.
> - **Mode pencatatan sejak 22 September 2026.** Psikotes ditahan selama paket
>   hosting gratis; kandidat Lolos CV dijadwalkan **langsung ke interview** lewat
>   sesi tanpa tes, dengan undangan WhatsApp bertemplate. Rinciannya `CLAUDE.md`
>   "Lolos CV → langsung INTERVIEW". Yang membukanya kembali adalah **keputusan
>   paket hosting** (Vercel Pro ± Supabase Pro), bukan pekerjaan kode.
> - Ikutan yang mengubah rencana: **sesi tanpa tes sudah ada**, jadi "masuk di
>   tahap interview" (penghalang lama "menunggu sesi tes bisa berdiri tanpa
>   tes") tinggal pekerjaan layar. Dan **C2.1 Kirim pembatalan jadwal** makin
>   mendesak — hampir semua kandidat sekarang melewati jalur interview.

---

# Bagian A — Alur rekrutmen ujung ke ujung

> **Revisi 21 Agustus 2026.** Menggantikan rancangan 19 Agustus, yang tetap
> disimpan utuh sebagai **Lampiran A-lama** di bawah bagian ini. Yang berubah
> bukan arah alurnya, melainkan **berapa banyak yang harus disiapkan sebelum
> alurnya jalan** — dan itu perubahan yang cukup besar untuk menuntut tabel baru.

## Ringkasan perubahan dari rancangan 19 Agustus

| Hal | 19 Agustus | 21 Agustus |
|---|---|---|
| Nama halaman | "Lamaran masuk" | **"Progress rekrutmen"** |
| Jumlah sub-tab | 8 (rancangan) / 11 (yang jadi) | **13**, sampai kandidat masuk kerja |
| Naskah perjanjian | **satu** naskah, berversi | **pustaka naskah** — banyak judul, HRD memilih per lowongan |
| Pertanyaan screening | **satu** daftar, berversi | **pustaka form** — banyak form, satu lowongan boleh memakai beberapa |
| Penilaian kompetensi | belum ada | **ada**, sebagai form tersendiri di pustaka yang sama |
| Kirim form screening | satu per satu lewat WhatsApp | **massal**, lewat email; WhatsApp tetap satu per satu |
| Memilih tes saat buat link | HRD mencentang, paket sebagai usulan | **tidak ditanyakan** — dibaca dari paket lowongan |
| Link tes kedaluwarsa | terbitkan link baru | **sesinya dibuka kembali**, link lama tetap hidup, alasan wajib |
| Halaman "Jawaban screening" | halaman tersendiri | **dihapus**, ditinjau lewat jendela mengambang di sub-tab "Form masuk" |
| Kata "Cadangan" | Cadangan | **"Pertimbangkan"** di layar (nilai di database tetap) |
| Setelah tes | "sudah ada di aplikasi" | dipecah jadi 5 sub-tab: jadwal, hasil, offering, form offering, mengundurkan diri |

## Alur yang diinginkan, versi 21 Agustus

Penanda keadaan per **26 Agustus 2026**: ✅ jadi · ⚠️ jadi sebagian · ⛔ belum.

```
PERSIAPAN (sebelum ada kandidat mana pun)
✅ a. Lowongan   : jabatan, posisi, kebutuhan, tanggal buka–tutup,
                  paket TES, paket FORM, naskah perjanjian
✅ b. Pustaka    : naskah perjanjian (banyak judul)
                  form screening (banyak judul; pertanyaan utama /
                  lanjutan / penilaian kompetensi)

PROGRESS REKRUTMEN (satu kandidat, satu tab, berurutan)
✅  1 Belum screening       → HRD baca CV
✅  2 Lolos CV              → HRD isi jabatan + posisi (dropdown)
✅  3 Form dikirim          → massal lewat email; WhatsApp satu per satu
✅  4 Form masuk            → HRD tinjau di jendela mengambang
✅  5 Siap kirim tes        → satu klik, paket tes dari lowongan
✅  6 Dikirim tes           → kandidat mengerjakan; sesi bisa dibuka kembali
✅  7 Tes selesai           → HRD tinjau hasil di jendela mengambang
⚠️  8 Penjadwalan interview → dikirim satu per satu lewat email
⚠️  9 Hasil interview       → terbaca sendiri setelah tanggalnya lewat
⛔ 10 Offering              → dikirim lewat email + halaman untuk kandidat
⛔ 11 Form offering         → yang menerima, beserta dokumen tertandatangan
✅ 12 Mengundurkan diri     → yang menolak offering, atau menarik diri
✅ 13 Pertimbangkan · Tidak lolos
```

**Kandidat masuk ke tab 1 begitu lamarannya tercatat**, dari sumber mana pun —
email, ketik manual, atau CSV Glints. Tidak ada langkah antara.

**Baris (a) berpindah tempat 26 Agustus 2026, isinya tidak berubah.** Jabatan,
posisi, kebutuhan, dan masa buka tetap di halaman **Lowongan**; paket tes, paket
form, dan naskah perjanjian pindah ke halaman **Dokumen & Form**, tab "Pemetaan
lowongan" — memilih dari pustaka menuntut pustakanya ada di layar yang sama.

**Yang dimaksud ⚠️ pada 8 & 9:** tabnya berjalan penuh — kandidat berpindah
sendiri begitu tanggal interviewnya lewat, dan hasilnya bisa dicatat. Yang belum:
panel jadwal & hasilnya ada di **halaman sesi**, bukan sebagai jendela mengambang
di halaman Progress. Tombolnya mengantar ke sana. Itu pekerjaan tampilan
(`rencana-tampilan.md` Tahap 1), bukan kemampuan yang hilang.

**Yang dimaksud ⛔ pada 10 & 11:** kandidat belum punya halaman offering sendiri,
dan `OfferStatus.DIBICARAKAN` belum ada. Keduanya menunggu **penyimpanan berkas**
(nomor 12 pada tabel urutan), yang **dilewati atas keputusan HRD 24 Agustus
2026** — dokumen penawaran bertanda tangan tidak bisa diunggah selama itu belum
ada. Tab 10 & 11 sendiri **sudah ada** di layar dan sudah bisa dicatat HRD; yang
belum adalah kandidat mengisinya sendiri.

---

## A1. Pustaka naskah & pustaka form

**Dikerjakan pertama.** Ini yang menjawab empat pertanyaan terakhir HRD
sekaligus, dan sepuluh sub-tab di belakangnya tidak bisa berdiri tanpanya.

Keadaan sekarang: **hanya ada satu form screening di seluruh aplikasi.** Naskah
perjanjian dan daftar pertanyaan duduk di satu baris `screening_forms` yang sama,
berversi, dan hanya satu yang aktif. Itu cukup selama semua lowongan memakai
naskah dan pertanyaan yang sama — dan HRD sekarang mengatakan tidak.

Yang dibangun: **dua pustaka, satu halaman**, masing-masing dengan sub-tabnya.

```
Dokumen & Form                       [ + Tambah naskah ]  [ + Tambah form ]

  ┌ Naskah perjanjian ┬ Form ┐
  │
  │  Perjanjian Awal Kerja — Staff         v3   aktif    2 lowongan
  │  Perjanjian Awal Kerja — Koordinator   v1   aktif    1 lowongan
  │  Perjanjian Magang                     —    draf     —
  │
```

### Naskah perjanjian: judul + isi

Tombol **Tambah naskah** meminta dua hal saja:

| Isian | Gunanya |
|---|---|
| **Judul** | yang dibaca HRD saat memilih di halaman lowongan |
| **Isi naskah** | yang dibaca kandidat |

Judulnya **bukan hiasan** — ia satu-satunya cara HRD membedakan tiga naskah yang
isinya mirip saat memilih di halaman lowongan. Karena itu judul wajib, harus
unik, dan sebaiknya menyebut **untuk siapa** naskah itu, bukan "Perjanjian 2"
atau "Revisi final".

Aturan versi yang sudah berlaku sekarang **tidak berubah, hanya berlaku per
naskah**: draf boleh disunting bebas, versi terbit beku selamanya, draf paling
banyak satu per naskah, dan versi terbit tidak pernah dihapus. Alasannya tetap
yang itu — kandidat yang menekan "saya setuju" terikat pada naskah yang *dia*
baca, dan naskah yang bisa berubah sesudahnya tidak membuktikan apa pun.

### Form: judul + daftar pertanyaan

Tombol **Tambah form** meminta judul, jenis, dan pertanyaan-pertanyaannya. Satu
form berisi beberapa pertanyaan — itu memang bentuk yang diminta HRD.

Tiga jenis, dan bedanya bukan sekadar label:

| Jenis | Isinya | Catatan |
|---|---|---|
| **UTAMA** | nama, jenjang jabatan, posisi, email | **tidak dibuat HRD** — sudah baku, lihat di bawah |
| **LANJUTAN** | tanggal bisa bergabung, ekspektasi gaji, kesediaan penempatan luar kota, dan lain-lain | bebas disusun HRD |
| **KOMPETENSI** | pertanyaan yang wajib dijawab untuk menunjukkan kemampuan, termasuk tautan portofolio | bebas disusun HRD |

**Pertanyaan utama tidak masuk pustaka**, dan itu keputusan yang sudah berlaku
sekarang (`ISIAN_BAKU` di `src/lib/screening.ts`). Keempatnya melekat pada
kandidat dan lowongan, jadi tempatnya di kolom database. Kalau ikut jadi
pertanyaan yang bisa disunting, HRD bisa menghapusnya tanpa sengaja dan form
kehilangan satu-satunya cara mengenali siapa yang mengisi. Yang tampil di
pustaka hanyalah keterangan bahwa keempatnya **selalu ikut**, di paling atas,
pada form apa pun.

**Untuk tautan portofolio dibutuhkan satu bentuk jawaban baru: `TAUTAN`.** Bukan
teks singkat — tautan yang salah ketik baru ketahuan saat HRD mengekliknya dan
menemukan halaman kosong, dan pada saat itu kandidatnya sudah tidak bisa
memperbaiki. Bentuk `TAUTAN` memeriksa susunannya saat dikirim dan
menampilkannya sebagai tautan yang bisa diklik saat ditinjau.

**Yang TIDAK dikerjakan di sini: unggah berkas.** Portofolio berupa berkas
menuntut penyimpanan, dan penyimpanan itu belum ada — masalah yang sama dengan
"berkas CV bisa hilang" (A6d di lampiran) dan dengan dokumen offering
tertandatangan di A10. Ketiganya menunggu satu pekerjaan yang sama, dan
mengerjakannya tiga kali dengan tiga cara berbeda adalah cara paling cepat
membuat berkas kandidat hilang tanpa ada yang tahu.

### Perubahan database

| Tabel | Perubahan |
|---|---|
| `agreement_docs` | **baru** — judul + isi naskah, berversi, terbit beku |
| `screening_forms` | dapat `jenis`; **kehilangan** kolom `naskah` — naskah pindah ke tabel di atas |
| `position_screening` | **baru** — lowongan mana memakai naskah mana + form apa saja, beserta urutannya |
| `screening_submission_forms` | **baru** — salinan daftar form yang benar-benar dikirim ke satu kandidat |
| `BentukJawaban` | nilai baru `TAUTAN` |

Baris keempat yang paling mudah dilupakan dan paling mahal kalau dilupakan.
**Daftar form dibekukan saat tautan diterbitkan**, bukan dibaca ulang saat
dijawab — prinsip yang sudah dipakai `screening_submissions.form_id` sekarang.
Kalau dibaca ulang, kandidat yang menerima tautan hari ini bisa menjawab
pertanyaan yang baru ditambahkan besok, dan jawaban dua orang untuk lowongan
yang sama jadi tidak bisa disandingkan.

Kolom `naskah` yang dipindah menuntut **migrasi data**, bukan cuma migrasi
skema: tiap versi form yang sudah terbit harus jadi satu baris naskah, dan
persetujuan yang sudah tercatat harus tetap menunjuk naskah yang benar. Ini
bagian yang tidak boleh dikerjakan cepat-cepat, dan paling murah dikerjakan
**sekarang, selagi datanya masih sedikit.**

### Pustaka berangkat KOSONG, dan itu keputusan (22 Agustus 2026)

Pertanyaan kompetensi per posisi belum ada, dan **tidak perlu ada** sebelum
pekerjaan ini dimulai. Yang dibangun adalah **tempat menuliskannya**; HRD
mengisinya sendiri lewat layar, posisi per posisi, kapan pun ia siap.

Yang **tidak** dilakukan: mengisi pustaka dengan contoh pertanyaan bikinan
sendiri supaya layarnya "tidak kosong". Pertanyaan kompetensi adalah alat
penilaian — orang digugurkan berdasarkan jawabannya. Pertanyaan karangan yang
sudah terpasang di aplikasi akan dipakai apa adanya oleh orang yang menganggapnya
sudah disetujui seseorang, dan tidak ada error yang muncul saat itu terjadi.
Aturannya sama dengan angka psikometri: kalau sumbernya belum ada, biarkan
kosong dan katakan kosong.

Karena itu tiga hal harus benar sejak hari pertama:

- **Halaman pustaka yang kosong tetap bisa dibuka**, dan menjelaskan apa yang
  bisa dilakukan di sana — bukan tabel kosong tanpa keterangan.
- **Lowongan boleh belum punya form tambahan sama sekali.** Pertanyaan utama
  (nama, jenjang jabatan, posisi, email) selalu ikut, jadi form screening yang
  hanya berisi naskah perjanjian + empat isian baku **sudah sah dikirim**. Itu
  memang bentuk yang berlaku sekarang.
- **Form kompetensi boleh ditambahkan belakangan** tanpa menyentuh lowongan yang
  sudah jalan. Kandidat yang tautannya sudah terbit tetap menjawab paket yang
  dibekukan untuknya — yang baru berlaku untuk tautan yang diterbitkan sesudahnya.

---

## A2. Satu lowongan menunjuk paket tes DAN paket form

Ini jawaban langsung atas pertanyaan HRD: *bagaimana kalau lowongan A mengikuti
tes a, b, c dan form a, b, c?*

Halaman lowongan yang sudah ada (`/hrd/lowongan`, sejak Oktober 2026 Pengaturan lowongan → Lowongan) sudah menyimpan jenjang
jabatan, posisi, kebutuhan, tanggal buka–tutup, dan **paket tes**
(`position_tests`). Yang ditambahkan hanya dua baris lagi pada bentuk yang sama:

```
Lowongan: Staff Data Analyst

  Jenjang jabatan   [ Staff        v ]
  Posisi            [ Data Analyst v ]
  Dibuka            [ 01/08/2026 ]  s.d. [ 31/08/2026 ]
  Dibutuhkan        [ 2 ] orang

  Naskah perjanjian [ Perjanjian Awal Kerja — Staff  v ]

  Form screening        (urutannya = urutan tampil di satu halaman)
    1. Pertanyaan utama            (selalu ikut, tidak bisa dihapus)
    2. Kesediaan & ekspektasi      [ ubah ]  [ hapus ]
    3. Kompetensi — Data Analyst   [ ubah ]  [ hapus ]
    [ + tambah form ]

  Paket tes
    1. CFIT      2. DISC      3. Kraepelin
    [ + tambah tes ]
```

**Satu tautan, bukan tiga.** Kandidat menerima satu tautan screening dan
menemukan ketiga form itu berurutan di satu halaman, dengan naskah perjanjian
dan kotak persetujuan di antaranya. Tiga tautan untuk satu orang berarti dua di
antaranya pasti ada yang lupa dibuka — dan yang gugur karena itu bukan orang
yang tidak memenuhi syarat.

Rujukannya lewat **id form**, bukan judul: judul boleh diperbaiki ejaannya tanpa
memutus lowongan yang memakainya. Ini berbeda dari `position_tests` yang merujuk
lewat **kode tes**, dan bedanya beralasan — kode tes tidak pernah berganti
sepanjang umur satu tes, sedangkan judul form dikarang orang dan pasti disunting.

**Lowongan tanpa paket tidak menghalangi lamaran masuk.** Ia menghalangi langkah
yang benar-benar membutuhkannya, dan mengatakan apa yang kurang:

| Yang kosong | Yang terhalang | Yang dikatakan di layar |
|---|---|---|
| Naskah perjanjian | mengirim form screening | "Lowongan ini belum punya naskah perjanjian" + tautan ke halaman lowongan |
| Paket tes | mengirim link tes | "Lowongan ini belum punya paket tes" + tautan ke halaman lowongan |

**Paket form yang kosong tidak menghalangi apa pun** (keputusan 22 Agustus
2026). Pertanyaan utama selalu ikut, jadi form screening yang hanya berisi
naskah + empat isian baku sudah sah dikirim — dan itu memang bentuk yang berlaku
sekarang. Kalau paket form ikut diwajibkan, seluruh alur berhenti sampai HRD
selesai menuliskan pertanyaan kompetensi untuk semua posisi, padahal dua-duanya
bisa berjalan berbarengan.

Menghalanginya di layar saja tidak cukup — pemeriksaannya di server. Aturan ini
sudah berlaku di seluruh aplikasi, dan alasannya selalu sama: menyembunyikan
tombol tidak menutup jalurnya.

---

## A3. Halaman "Progress rekrutmen" — 13 sub-tab

Nama "Lamaran masuk" diganti **"Progress rekrutmen"**. Alamatnya boleh tetap
`/hrd/lamaran` — mengubah alamat memutus tautan yang sudah disalin orang ke
catatannya sendiri, dan tidak ada gunanya.

Sebelas tab yang ada sekarang tinggal disusun ulang dan ditambah dua:

| # | Sub-tab | Yang ditunggu | Sudah ada? |
|---|---|---|---|
| 1 | Belum screening | **HRD** | ya |
| 2 | Lolos CV | **HRD** | ya |
| 3 | Form dikirim | kandidat | ya (nama lama "Dikirim WA") |
| 4 | Form masuk | **HRD** | ya |
| 5 | Siap kirim tes | **HRD** | ya (nama lama "Siap tes") |
| 6 | Dikirim tes | kandidat | ya |
| 7 | Tes selesai | **HRD** | ya |
| 8 | Penjadwalan interview | **HRD** | dipecah dari "Setelah tes" |
| 9 | Hasil interview | **HRD** | dipecah dari "Setelah tes" |
| 10 | Offering | kandidat | dipecah dari "Setelah tes" |
| 11 | Form offering | **HRD** | **baru** |
| 12 | Mengundurkan diri | — | **baru** |
| 13 | Pertimbangkan · Tidak lolos | — | ya (dua tab) |

Tab "Setelah tes" **hilang**, isinya pecah jadi tab 8–12. Tab "Tunda"
dipertahankan; menghapusnya membuat lamaran yang sedang ditahan hilang dari
layar tanpa ada yang tahu ke mana.

**Satu lamaran tetap hanya boleh ada di satu tab.** Aturan ini sudah dijaga
`tahapLamaran()` dan diuji `npm run cek:tahap` untuk 160 bentuk lamaran.
Menambah lima tab berarti daftar ujinya ikut tumbuh — dan itu justru bagian yang
paling tidak boleh dilewati: satu orang yang muncul di dua tab membuat seluruh
angka pada tab berhenti bisa dijumlahkan, lalu berhenti dipercaya.

### Hanya tombol yang perlu, per tab

Keluhan HRD tentang "terlalu banyak tombol yang tidak perlu" bukan soal rasa.
Tombol yang muncul di tempat yang salah **dipakai** di tempat yang salah:
"Kirim form screening" yang masih terpampang di tab "Siap kirim tes" akan
menerbitkan tautan screening kedua untuk orang yang sudah lolos screening — dan
tautan itu tidak bisa ditarik kembali.

Aturannya: **satu tab, satu tindakan utama.**

| Sub-tab | Tombol yang ada | Yang DIHILANGKAN dari tab ini |
|---|---|---|
| 1 Belum screening | Tandai lolos CV · Tidak lolos · Tunda | Kirim form · Buat link tes |
| 2 Lolos CV | **Kirim form screening** (massal) | Buat link tes · Tandai lolos CV |
| 3 Form dikirim | Buka WhatsApp · Salin tautan · Terbitkan ulang | semua tombol keputusan |
| 4 Form masuk | **Tinjau** (jendela mengambang) | Tandai lolos CV · Buat link tes |
| 5 Siap kirim tes | **Kirim link tes** | Kirim form screening · Batalkan lolos CV · pilihan tes |
| 6 Dikirim tes | Buka kembali sesi · Ingatkan | Buat link tes baru |
| 7 Tes selesai | **Tinjau hasil** (jendela mengambang) | — |
| 8 Penjadwalan | Atur jadwal & kirim | tindakan massal |
| 9 Hasil interview | Catat hasil · Lanjutkan offering | — |
| 10 Offering | Kirim offering · Lihat jawaban kandidat | — |
| 11 Form offering | Lihat dokumen · Catat masuk kerja | — |

**"Batalkan lolos CV" hilang dari tab 5,** dan HRD benar meminta itu: pada tab
itu kandidat sudah mengisi form dan sudah ditinjau. Membatalkan "lolos CV" di
titik itu tidak mengembalikan keadaan ke semula — ia meninggalkan orang yang
punya jawaban screening tapi tercatat belum lolos CV, dan tidak ada layar yang
bisa menjelaskan keadaan itu. Kalau HRD memang berubah pikiran, yang benar
adalah **Tidak lolos** beserta alasannya, di tahap tempat orangnya sekarang.

### Penanda yang tetap ada

- **Titik hijau pada tab yang menunggu HRD** (`tabMenungguHrd()`). Tiga belas
  angka berjajar tanpa penanda sama-sama terlihat seperti pekerjaan, padahal
  sebagian sedang menunggu orang lain.
- **"Diam N hari" hanya di tab yang menunggu kandidat** (3, 6, 10). Di tab yang
  menunggu HRD, yang diam bukan kandidatnya melainkan kita sendiri, dan
  menandainya sebagai keterlambatan orang lain menyesatkan.

### Batas 300 baris harus dibereskan sebelum tab ke-13

Halaman sekarang memuat 300 lamaran terbaru dan **menghitung angka pada tab dari
yang termuat**, lalu mengatakannya di layar kalau masih ada yang belum termuat.
Itu pilihan yang sengaja: tab ditentukan `tahapLamaran()`, dan menuliskan aturan
yang sama sebagai kueri SQL berarti dua aturan yang pasti menyimpang.

Dengan 13 tab, angka yang dihitung dari 300 terbaru jadi menyesatkan lebih
sering: kandidat yang sedang di tahap offering bisa saja lamarannya masuk empat
bulan lalu dan sudah lewat dari 300 baris terbaru — lalu **hilang dari layar
justru di tahap paling penting**. Dua jalan, dan yang kedua yang dipilih:

1. Memuat lebih banyak. Menunda masalahnya, tidak menyelesaikan.
2. **Memuat menurut tab.** Tab 8–12 isinya sedikit dan bisa dimuat seluruhnya
   lewat sesi tesnya, bukan lewat lamarannya. Tab 1–3 yang isinya banyak tetap
   dibatasi, dan batasnya tetap diumumkan.

> **✅ SELESAI 24 Agustus 2026.** Bentuk akhirnya sedikit berbeda dari rencana di
> atas, dan bedanya beralasan. Yang dipisahkan bukan "per tab" melainkan
> **"sudah masuk corong atau belum"** — punya sesi tes, punya tautan screening,
> atau statusnya sudah disentuh HRD. Memilah per tab berarti menerjemahkan
> `tahapLamaran()` jadi kueri SQL, dan itu persis dua-aturan-yang-menyimpang yang
> dihindari di paragraf pertama. Syarat corongnya sengaja **superset**: memuat
> lebih banyak dari perlu tidak berbahaya, memuat kurang justru yang
> menghilangkan orang. Rinciannya di `CLAUDE.md` "Pemuatan dipecah DUA kueri",
> dan syaratnya dikunci `npm run cek:tahap`.

---

## A4. Menandai lolos CV: jabatan & posisi diisi HRD

Sekarang tombol **Tandai lolos CV** hanya mengubah status. Pada alur baru ia
meminta dua hal lebih dulu:

```
Tandai lolos CV — Budi Santoso
  melamar: "Staff IT"   (ketikan dari subjek email)

  Jenjang jabatan  [ Staff       v ]
  Posisi           [ IT Support  v ]

  Naskah & form yang akan dikirim:
    Perjanjian Awal Kerja — Staff
    Kesediaan & ekspektasi · Kompetensi — IT Support

          [ Batal ]   [ Simpan ]
```

**Kenapa di sini, bukan nanti:** dari pilihan inilah naskah, form, dan paket tes
orang itu ditentukan. Kalau ditunda sampai link tes dibuat, kandidat sudah
menerima form yang salah dan tidak ada cara memperbaikinya selain mengirim
tautan baru.

**Kandidat tetap boleh mengubahnya lewat form screening**, dan perubahannya
**tidak dianggap kesalahan.** Ini sudah berlaku sekarang dan ditandai kuning
("melamar sebagai X, memilih Y"); yang ditambahkan hanya membuat penanda itu
muncul juga di baris tab, bukan cuma di dalam jendela tinjauan — HRD yang
mengerjakan tab satu per satu tidak akan membuka semuanya.

Yang **tidak** ikut berubah kalau kandidat mengganti pilihannya: naskah, form,
dan paket tes yang sudah dikirim. Semuanya dibekukan saat tautan diterbitkan.
Kalau perbedaannya penting, HRD menerbitkan tautan baru — dengan jejaknya.
Mengganti isi tautan yang sudah dipegang orang berarti mengubah pertanyaan
setelah orangnya mulai menjawab.

---

## A5. Kirim form screening massal — dan kenapa WhatsApp tetap satu per satu

HRD meminta pengiriman form screening **secara massal**. Itu bisa, tapi tidak
lewat WhatsApp, dan alasannya bukan kemalasan pengembang:

**Aplikasi tidak pernah mengirim WhatsApp sendiri.** Yang ada sekarang adalah
tombol yang menyiapkan nomor dan naskahnya lalu membuka WhatsApp milik HRD;
tombol kirim terakhir ditekan manusia. Selama itu masih benar, "massal" untuk
WhatsApp hanya berarti membuka 30 jendela WhatsApp sekaligus — bukan
penghematan, melainkan cara paling mudah mengirim tautan ke orang yang salah.

Jadi massalnya lewat **email**, dan yang dikirim tetap tautan yang sama:

```
  12 kandidat dipilih   ->   [ Kirim form screening lewat email ]

  Naskah & form dibaca dari lowongan masing-masing.
  3 kandidat tidak bisa dikirim:
    Andi Wijaya    — lowongan "Staff IT" belum punya paket form
    Rina Kartika   — sudah punya tautan yang masih berlaku
    Dewi Lestari   — alamat email tidak terbaca
```

**Setiap kandidat menerima form yang sesuai lowongan yang dilamarnya** — itu
permintaan HRD, dan itu sebabnya paket form menempel pada lowongan dan bukan
pada tombolnya. Satu tindakan massal boleh mengirim dua belas tautan yang isinya
berbeda-beda; yang tidak boleh adalah satu naskah dipilih di layar lalu
dikenakan ke dua belas orang yang lowongannya berbeda.

Tiga hal yang mengikat, semuanya sudah jadi aturan di aplikasi ini:

- **Satu permintaan per kandidat, berurutan** — bukan satu permintaan untuk
  semuanya. Dua belas surat lewat SMTP dalam satu permintaan melewati batas umur
  function di Vercel, dan yang terpotong di tengah meninggalkan sebagian orang
  bertautan tanpa catatan dan sebagian bercatatan tanpa tautan.
- **Yang gagal disebut namanya.** "3 dari 12 gagal" tanpa nama berarti HRD
  menebak siapa yang perlu diulang.
- **Kegagalan masuk ke halaman "Surat belum terkirim".** Itu menuntut satu nilai
  `JenisSurat` baru — **`TAUTAN_SCREENING`**. Tanpa nilai itu, surat yang gagal
  tidak punya tempat, dan kandidat yang tautannya tidak sampai hanya menghilang.

Tombol WhatsApp **tetap ada** di tab "Form dikirim", satu per satu, untuk yang
emailnya tidak terbaca atau yang memang lebih mudah dihubungi lewat sana. Tautan
yang dibuka lewat WhatsApp dan lewat email adalah tautan yang sama.

---

## A6. Meninjau jawaban screening: jendela mengambang, halaman lama dihapus

Halaman `/hrd/screening/jawaban` **dihapus**, dan tinjauannya pindah ke jendela
mengambang di sub-tab "Form masuk". HRD benar bahwa halaman itu tidak
diperlukan: ia menampilkan daftar yang sama dengan yang sudah ada di tab "Form
masuk", dan dua daftar yang menjawab pertanyaan yang sama pasti berselisih
angkanya suatu hari.

```
Jawaban screening — Budi Santoso                          [ tutup ]

  Melamar "Staff IT"  ·  memilih Staff / IT Support   (!) berbeda
  Dijawab 20 Agu 2026 14:12  ·  Perjanjian Awal Kerja — Staff v3

  Kesediaan & ekspektasi
    Ekspektasi gaji            Rp 7.000.000
    Bersedia ke luar kota?     Ya
    Paling cepat bergabung     1 September 2026

  Kompetensi — IT Support
    Ceritakan satu masalah …   (jawaban panjang)
    Tautan portofolio          github.com/…

       [ Tidak lolos ]  [ Pertimbangkan ]  [ Lanjutkan psikotes ]
```

**"Lanjutkan psikotes" tidak membuat link tes.** Ia memindahkan orangnya ke tab
"Siap kirim tes", dan di sana ada satu tombol yang mengirim. Bedanya penting:
mengirim surat adalah tindakan yang tidak bisa ditarik, dan menggabungkannya
dengan keputusan meninjau berarti setiap kali HRD menekan "lanjut", ada email
yang meninggalkan server sebelum ia sempat memeriksa daftarnya.

**"Pertimbangkan" adalah nama layar untuk nilai yang sudah ada** —
`HasilTinjauanScreening.CADANGAN`, dan `HiringDecision.RESERVE` untuk tahap
setelah tes. Nilainya **tidak diganti**: mengganti nama nilai enum Postgres
menuntut migrasi beserta seluruh kolom yang memakainya, dan hasilnya persis sama
dengan mengganti satu tulisan di layar. Yang perlu dijaga adalah **satu kata
dipakai di semua layar** — sekarang ada tab bernama "Cadangan", tombol bernama
"Cadangan", dan `HiringDecision.RESERVE`; ketiganya jadi "Pertimbangkan" di
layar sekaligus, atau tidak sama sekali.

**Yang tidak berubah:** jawaban ditampilkan apa adanya, tanpa penilaian
otomatis. Tidak ada penyaring "gaji di atas anggaran" — batasnya tidak pernah
diberikan HRD, dan menyusunnya sendiri berarti menggugurkan orang memakai angka
karangan.

---

## A7. Mengirim link tes: satu klik, tanpa memilih tes

Pada tab "Siap kirim tes", tombolnya satu: **Kirim link tes**. Tesnya dibaca
dari paket lowongan dan tidak ditanyakan lagi — HRD benar bahwa pertanyaan itu
sudah dijawab di halaman lowongan.

**Ini menyimpang dari keputusan 19 Agustus** yang menyebut paket tes sebagai
"usulan, bukan paksaan", dan penyimpangannya sengaja. Alasan lama masih ada tapi
bobotnya berubah: kandidat yang memang perlu perlakuan berbeda tetap bisa
dilayani, hanya tidak dari tab ini. Panel pembuatan link di `/hrd/sessions`
tetap memperbolehkan memilih tes satu per satu, dan di situlah pengecualian
dikerjakan. Yang dihilangkan hanyalah **pertanyaan yang muncul 100 kali dan
jawabannya sama 100 kali** — dan setiap kali muncul, ada kemungkinan salah
centang yang baru ketahuan setelah kandidat mengerjakan tes yang keliru.

Konsekuensinya harus diterima terang-terangan: **kalau paket lowongannya salah,
seluruh kandidat lowongan itu menerima tes yang salah,** dan tidak ada layar
yang menanyakan ulang. Karena itu jendela konfirmasinya menyebut isi paketnya:

```
Kirim link tes ke 12 kandidat?

  Staff Data Analyst (7 orang)   CFIT · DISC · Kraepelin
  Staff IT (5 orang)             CFIT · Kraepelin

  Link dikirim lewat email. Surat yang gagal masuk ke
  "Surat belum terkirim" dan bisa dikirim ulang dari sana.

          [ Batal ]   [ Kirim ]
```

Satu permintaan per kandidat, berurutan, dan yang gagal disebut namanya —
aturan yang sama dengan A5. `CLAUDE.md` harus ikut diperbarui saat ini
dikerjakan: kalimat "paket itu usulan, bukan paksaan" tidak lagi berlaku untuk
jalur utama.

---

## A8. Membuka kembali sesi tes tanpa link baru

> **✅ SELESAI 24 Agustus 2026**, persis seperti rancangan di bawah. Aturannya di
> `src/lib/sesi-buka.ts` (murni, diuji `npm run cek:sesi`), tombolnya di tab
> "Dikirim tes". Tanpa migrasi. Satu tambahan yang tidak ada di rancangan:
> tanggal yang tidak ada di kalender (`2026-02-31`) ditolak — `Date` menggesernya
> diam-diam jadi 3 Maret, dan skrip ujinya yang menemukannya.

Permintaan HRD, dan jawabannya: **bisa, dan memang itu yang benar.**

Link kandidat **tidak diturunkan dari isi database** — yang tersimpan hanya
`tokenId` dan SHA-256 dari tanda tangannya. Itu sebabnya link tidak bisa
ditampilkan ulang. Tapi justru karena itu pula, **link lama tetap sah selama
barisnya masih ada**: yang membuat sesi kedaluwarsa hanyalah perbandingan
`expiresAt` dengan jam sekarang, beserta status `EXPIRED` yang ditulis
`resolveCandidateSession()` saat menemukannya. Memajukan masa berlaku dan
mengembalikan statusnya membuat tautan yang sudah dipegang kandidat hidup lagi,
tanpa satu pun surat baru — dan itu memang yang diminta: HRD tidak perlu
mengirim link berkali-kali, kandidat tidak perlu bingung link mana yang dipakai.

```
Buka kembali sesi — Budi Santoso                        [ tutup ]

  Kedaluwarsa 18 Agu 2026. Belum ada tes yang dikerjakan.

  Berlaku sampai   [ 28/08/2026 ]
  Alasan  *wajib   [ Kandidat sakit, minta perpanjangan lewat WA ]

          [ Batal ]   [ Buka kembali ]
```

**Alasan wajib, dan tercatat di `review_logs`** beserta siapa yang membukanya.
Membuka kembali sesi berarti memberi satu orang kesempatan yang tidak diberikan
kepada yang lain; tanpa catatan, tidak ada yang bisa menjawab kenapa. Kotak
alasan yang boleh dikosongkan sama saja dengan tidak ada.

**Yang dibuka kembali hanya tes yang belum dikerjakan.** Ini batasnya, dan tidak
bisa dilonggarkan:

| Keadaan | Bisa dibuka kembali? |
|---|---|
| Sesi kedaluwarsa, tes belum disentuh | **ya** |
| Sesi kedaluwarsa, sebagian tes sudah dikirim | ya — hanya yang belum dikerjakan |
| Satu tes yang sudah dikirim atau waktunya habis | **tidak** |
| Sesi yang sudah `COMPLETED` | tidak — semua tesnya sudah dikirim |

Alasannya psikometri, bukan teknis. Skor CFIT adalah IQ dan **memang dibuat
untuk dibandingkan antar orang**; membuka kembali tes yang sudah dikirim berarti
memberi satu orang waktu tambahan pada angka yang disandingkan dengan orang
lain. Kraepelin sama: seluruh skala 1–7-nya diturunkan dari pengerjaan 8 menit.
Tes yang sudah tertutup **tidak dibuka lagi dan tidak dinilai ulang.** Kalau HRD
memang ingin kandidat mengerjakan ulang satu tes dari awal, yang benar adalah
sesi baru — hasil lamanya tetap tersimpan dan tetap bisa dibaca, karena hasil
yang hilang saat diulang menghapus jejak bahwa pengulangan itu pernah terjadi.

---

## A9. Penjadwalan interview & hasilnya

Tab **8 Penjadwalan interview** dan **9 Hasil interview** memecah tab "Setelah
tes" yang sekarang.

Penjadwalan **satu per satu**, bukan massal, dan bukan karena belum dikerjakan:
jam interview berbeda untuk setiap orang, dan tindakan massal untuk sesuatu yang
isinya berbeda tiap baris hanya memindahkan pekerjaan ke dalam jendela yang
lebih sempit. Yang dikirim tetap lewat email, dan **yang gagal masuk ke "Surat
belum terkirim"** — `JenisSurat.JADWAL_INTERVIEW` sudah ada, jadi bagian ini
tidak menuntut nilai baru.

**Tab 9 terisi sendiri begitu tanggal interviewnya lewat.** Tidak ada tombol
"tandai sudah interview": itu keadaan yang bisa dihitung, dan keadaan yang bisa
dihitung tidak disimpan — prinsip yang sama dengan `tahap.ts` dan
`keadaanScreening()`. Kolom turunan menyimpang dari sumbernya begitu ada satu
jalur yang lupa memperbaruinya, dan penyimpangannya tidak menimbulkan error.

Yang perlu diperhatikan: **"tanggalnya lewat" bukan berarti interviewnya
terjadi.** Kandidat bisa tidak datang. Karena itu tab 9 sebenarnya berarti
*"menunggu hasil dicatat"*, dan pilihan di dalamnya termasuk **mangkir** —
`InterviewOutcome.NO_SHOW` sudah ada. Catatan hasil interview berupa teks bebas;
daftar penilaian baku belum diberikan HRD, dan menyusunnya sendiri berarti
mengarang instrumen penilaian.

**Perbandingan tanggal memakai WIB, bukan UTC.** Vercel berjam UTC; interview
pukul 09.00 WIB akan terbaca "sudah lewat" pukul 02.00 dini hari kalau jam UTC
dipakai apa adanya. Aturannya sama dengan tanggal tutup lowongan di
`src/lib/lowongan.ts`.

---

## A10. Offering, form offering, dan mengundurkan diri

Tiga tab terakhir, dan **yang paling banyak pekerjaan barunya** — di sini
kandidat kembali punya halaman sendiri, untuk pertama kalinya sejak form
screening.

### Tab 10 — Offering

HRD mengirim surat penawaran lewat email beserta **tautan halaman offering**.
Ini tautan ketiga yang dipegang kandidat, setelah tautan screening dan link tes,
dan kuncinya **diturunkan tersendiri** — satu lapis HMAC berlabel tetap dari
`CANDIDATE_TOKEN_SECRET`, sama seperti `screening-token.ts`. Tautan offering
yang bocor tidak boleh sah sebagai link tes, dan sebaliknya.

Di halaman itu kandidat punya tiga pilihan, dan ketiganya harus ada:

| Pilihan | Akibatnya |
|---|---|
| **Terima** | mengunggah dokumen offering yang sudah ditandatangani → tab 11 |
| **Tolak** | tab 12, beserta alasan kalau ia mau menuliskannya |
| **Ingin membicarakan dulu** | **tetap di tab 10**, ditandai, HRD menghubunginya |

Pilihan ketiga yang paling mudah dilupakan dan paling sering dibutuhkan. Tanpa
itu, kandidat yang cuma ingin menanyakan satu hal tentang gajinya harus memilih
antara menerima sesuatu yang belum ia pahami atau menolaknya — dan sebagian akan
menolak. `OfferStatus` butuh satu nilai baru untuk ini, **`DIBICARAKAN`**, dan
ia bukan penolakan.

### Tab 11 — Form offering

Yang menerima, beserta dokumen tertandatangan yang ia unggah. Dari sini HRD
mencatat tanggal masuk kerja, dan tab ini tempat terakhir sebelum orangnya
keluar dari corong sebagai **bergabung**.

**Unggah berkas belum ada di aplikasi ini, sama sekali.** Ini pekerjaan
tersendiri, dan yang paling besar di Bagian A. Empat hal yang harus diputuskan
sebelum satu baris kodenya ditulis:

- **Di mana disimpan.** Bukan di `public/` — apa pun di sana terbit ke internet
  tanpa login, dan ini dokumen bertanda tangan. Alasan yang sama membuat gambar
  soal CFIT dipindahkan keluar dari sana.
- **Berapa besar yang diterima**, dan apa yang terjadi kalau lebih. Hasil pindai
  satu halaman bisa 8 MB.
- **Jenis berkas apa saja.** PDF dan gambar — bukan apa pun yang bisa diunggah.
- **Berapa lama disimpan.** Ini dokumen bertanda tangan orang; menyimpannya
  selamanya tanpa alasan adalah kewajiban yang tidak perlu dipikul.

#### Masa simpan: angka sementara, dan tidak ada yang dihapus (22 Agustus 2026)

HRD belum menentukan berapa lama dokumen offering disimpan. Angka sementaranya
**12 bulan sejak kandidat mengunggahnya**, dan angka itu dipakai untuk satu hal
saja: **ditampilkan** di halaman kandidat dan di layar HRD, supaya kalimatnya
sudah ada di tempatnya dan tinggal diganti angkanya.

**Tidak ada satu berkas pun yang dihapus sendiri.** Ini bagian yang tidak boleh
disalahpahami sebagai kehati-hatian yang berlebihan: penghapusan otomatis
berdasarkan angka karangan berarti dokumen bertanda tangan orang hilang pada
tanggal yang tidak pernah diputuskan siapa pun, dan **kehilangannya tidak
memunculkan error** — yang terjadi hanya HRD membuka berkas suatu hari dan
menemukannya tidak ada.

Tiga hal yang mengikat angka sementara ini:

- **Satu tempat, bukan tersebar.** Angkanya satu nilai yang bisa diubah HRD dari
  layar pengaturan, bukan angka yang ditulis ulang di setiap halaman yang
  menyebutnya. Kalau tersebar, mengubahnya nanti berarti mencari semua tempatnya
  — dan yang terlewat akan menampilkan janji yang berbeda kepada kandidat.
- **Diberi tanda "sementara" di layar HRD**, bukan di halaman kandidat. Kandidat
  tidak perlu tahu bahwa kebijakannya belum ditetapkan; HRD perlu.
- **Penghapusannya pekerjaan tersendiri**, dikerjakan setelah angkanya
  ditetapkan, dan **selalu bisa dibatalkan** — daftar "akan dihapus" yang
  ditinjau orang, bukan tugas berkala yang berjalan diam-diam.

Pekerjaan yang sama menyelesaikan tiga hal sekaligus: dokumen offering,
portofolio di form kompetensi (A1), dan berkas CV yang sekarang bisa hilang
kalau emailnya terhapus (A6d di lampiran). **Kerjakan sekali, untuk ketiganya.**

### Tab 12 — Mengundurkan diri

Yang menolak offering. Terpisah dari "Tidak lolos", dan itu bukan kerapian:
orang yang menolak penawaran adalah orang yang **kita** inginkan dan **dia**
yang tidak mau. Mencampurnya dengan yang kita gugurkan membuat satu angka yang
paling perlu dibaca HRD — berapa banyak yang kita tawari lalu menolak, dan
kenapa — tidak bisa dihitung lagi.

Tab ini juga menampung yang menarik diri di tahap lebih awal, kalau HRD
menandainya: ada kandidat yang memberi tahu bahwa ia sudah menerima tempat lain
saat masih di tahap tes.

---

## Urutan pengerjaan Bagian A (revisi 21 Agustus 2026)

| # | Pekerjaan | Perkiraan | Bergantung pada | Keadaan |
|---|---|---|---|---|
| 1 | Pustaka naskah + pustaka form + jenis form + bentuk `TAUTAN` | 3 hari | — | ✅ 22 Agu |
| 2 | Migrasi data: `screening_forms.naskah` → `agreement_docs` | 1 hari | 1 | ✅ 22 Agu |
| 3 | Lowongan menunjuk naskah + paket form | 1 hari | 1 | ✅ 22 Agu |
| 4 | Halaman kandidat: beberapa form dalam satu tautan | 1,5 hari | 1, 3 | ✅ 22 Agu |
| 5 | Ganti nama halaman + susun ulang 13 sub-tab + rapikan tombol | 2 hari | — | ✅ 22 Agu |
| 6 | Tandai lolos CV dengan dropdown jabatan + posisi | 0,5 hari | 3 | ✅ 22 Agu |
| 7 | Kirim form screening massal + `JenisSurat.TAUTAN_SCREENING` | 1,5 hari | 3, 4 | ✅ 22 Agu |
| 8 | Tinjauan jawaban jadi jendela mengambang; halaman lama dihapus | 1 hari | 5 | ✅ 22 Agu |
| 9 | Kirim link tes tanpa memilih tes | 0,5 hari | 5 | ✅ 22 Agu |
| 10 | Buka kembali sesi + alasan wajib + catatan | 1 hari | 5 | ✅ 24 Agu |
| 11 | Tab penjadwalan & hasil interview | 1,5 hari | 5 | ✅ 22 Agu (tab) · panelnya di halaman sesi |
| 12 | **Penyimpanan berkas** (dokumen offering, portofolio, CV) | 2 hari | — | ⛔ **dilewati** 24 Agu |
| 13 | Halaman offering untuk kandidat + `OfferStatus.DIBICARAKAN` | 2 hari | 12 | 🔒 terkunci 12 |
| 14 | Tab form offering & mengundurkan diri | 1 hari | 13 | 🔒 terkunci 13 |
| 15 | Memuat menurut tab, batas 300 baris | 1 hari | 5 | ✅ 24 Agu |

**Sekitar 20 hari kerja.** Per 24 Agustus 2026: **12 dari 15 selesai**, dan tiga
sisanya bukan menunggu pengerjaan melainkan menunggu keputusan.

**Nomor 12 dilewati atas keputusan HRD (24 Agustus 2026).** Akibatnya dua, dan
keduanya diterima terang-terangan:

- **Nomor 13 & 14 ikut terkunci** — kandidat yang menerima penawaran harus
  mengunggah dokumen bertanda tangan, dan unggah berkas belum ada sama sekali di
  aplikasi ini. Nomor 13 **bisa** dikerjakan sebagian (pilihan **Tolak** dan
  **Ingin membicarakan dulu** tidak butuh unggah), tapi itu mengubah arti tab 11
  dari "yang menerima beserta dokumen tertandatangan" jadi "yang menerima" — dan
  itu keputusan HRD, bukan pengembang.
- **A6d tetap berlaku.** CV tidak disimpan di aplikasi; ia diambil dari mailbox
  setiap kali diunduh. Kalau emailnya terhapus atau dipindah folder, CV-nya tidak
  bisa dibuka lagi — dan pada alur baru penyaringan terakhir bisa berminggu-minggu
  setelah lamaran masuk.

**Nomor 11 sudah selesai lebih jauh dari yang tampak.** Tab 8 & 9 sudah berjalan
sejak 22 Agustus, dan panel jadwal/hasil/penawaran memang sudah ada di halaman
sesi. Yang tersisa cuma **memindahkannya jadi jendela mengambang** di halaman
Progress — itu pekerjaan tampilan, dan tempatnya `rencana-tampilan.md` Tahap 1,
bukan di sini.

Nomor 1 dan 2 didahulukan bukan karena paling mendesak, melainkan karena
**semuanya duduk di atasnya**, dan karena nomor 2 satu-satunya pekerjaan di
daftar ini yang **memindahkan data yang sudah ada** — pekerjaan seperti itu
paling murah dikerjakan selagi datanya masih sedikit.

Nomor 12 bisa dikerjakan kapan saja dan **sebaiknya lebih awal**: tiga pekerjaan
lain menunggunya, dan salah satunya (berkas CV yang bisa hilang) sudah merugikan
sekarang, bukan nanti.

## Yang masih menunggu keputusan HRD

**Tidak ada satu pun di sini yang bisa ditebak pengembang.** Tapi hanya dua yang
benar-benar **menghambat** — sisanya diisi HRD sambil jalan.

| # | Yang dibutuhkan | Menghambat | Keadaan |
|---|---|---|---|
| 1 | Naskah perjanjian yang dipakai beserta **judulnya** — berapa versi, untuk jenjang apa saja | 1, 3 | **menghambat** |
| 2 | Paket tes tiap lowongan | 9 | **menghambat** |
| 3 | Pertanyaan lanjutan: apa saja, bentuk jawabannya, mana yang wajib | — | diisi HRD di layar, kapan pun |
| 4 | Pertanyaan kompetensi **per posisi** | — | diisi HRD di layar, kapan pun |
| 5 | Berapa lama dokumen offering disimpan | — | angka sementara 12 bulan, tidak ada yang dihapus |
| 6 | Daftar alasan tidak lolos, per tahap | A5 lampiran | menunggu |
| 7 | Apakah "saya setuju" di layar sah sebagai perjanjian — pertanyaan untuk yang menyusun dokumennya, bukan untuk pengembang | 4 | menunggu |

Nomor 3 dan 4 **berhenti menjadi penghambat** pada 22 Agustus 2026: yang
dibangun adalah tempat menuliskannya, dan pustaka yang kosong tetap membuat
seluruh alur berjalan. Lihat "Pustaka berangkat kosong" di A1 — termasuk alasan
kenapa pustakanya **tidak** diisi contoh pertanyaan bikinan sendiri.

Nomor 4 tetap layak disebut tersendiri sebagai **pekerjaan HRD**: satu form
kompetensi per posisi berarti sebanyak posisi yang dibuka, sebanyak itu pula form
yang harus ditulis. Itu pekerjaan menulis, bukan pekerjaan mengetik ke aplikasi,
dan tidak ada bagian aplikasi yang bisa mempercepatnya. Yang bisa dilakukan
aplikasi hanyalah memastikan form yang sudah ditulis **tidak perlu ditulis dua
kali** — itu guna pustaka di A1.

Nomor 1 dan 2 tetap menghambat, dan bedanya dari nomor 3–5 jelas: keduanya
**tidak punya bentuk kosong yang masih sah.** Form screening tanpa naskah
perjanjian bukan form screening yang belum lengkap, melainkan bukan form
screening; link tes tanpa paket tes bukan tes yang lebih pendek, melainkan tidak
ada tes sama sekali.

---

# Lampiran A-lama — rancangan 19 Agustus 2026

Dicatat 19 Agustus 2026, hasil pembahasan dengan HRD. **Sebagian sudah
digantikan** oleh Bagian A di atas (revisi 21 Agustus) — lihat tabel ringkasan
perubahan di sana.

Disimpan utuh, tidak dipangkas, karena dua hal:

- **Alasan** di bawah ini sebagian besar masih berlaku, dan yang berubah
  biasanya hanya bobotnya. Kalau alasannya dibuang, penggantinya akan diperdebatkan
  ulang dari nol enam bulan lagi.
- Beberapa bagian **belum digantikan sama sekali** dan masih menjadi rencana
  yang sah: A5 (alasan tidak lolos di semua tahap), A6a (nomor telepon tidak
  terbaca), A6b (kandidat ganda), A6c (berapa lama tertahan), A6d (berkas CV bisa
  hilang), A6e (kapan lowongan dianggap selesai).

Penomoran A1–A6 di bawah ini **milik lampiran ini sendiri** dan tidak sama
dengan A1–A10 pada Bagian A yang baru.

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

## Urutan pengerjaan menurut rancangan lama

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

## Yang menghambat menurut rancangan lama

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
| 1 | ~~Pasang DMARC~~ ✅ · ~~tanya batas kirim~~ ✅ · lepas blokir IP kantor | pemegang akun hosting | **dua dari tiga selesai 16 Sep 2026** | Yang tersisa cuma blokir IP kantor: pengujian kirim dari komputer pengembang terus tersendat. Keterkiriman ke kandidat sudah tidak berisiko |
| 2 | Daftar surat gagal terkirim + kirim ulang | pengembang | ± 1 hari + 1 migrasi | Kandidat hilang diam-diam pada 100 undangan |
| 3 | Konfirmasi kesediaan kandidat | pengembang | ± 1½ hari + 1 migrasi | Link terkirim ke orang yang sudah tidak berminat |
| 4 | Penanda "belum dibuka" di halaman Kandidat | pengembang | ± ½ hari | Undangan yang masuk spam tidak ketahuan |
| 5 | Nama kandidat menimpa tampilan di kartu lamaran | pengembang | ± 2 jam | HRD membaca nama versi header email |
| 6 | HRD bisa memperbaiki data diri kandidat | pengembang | ± ½ hari + 1 migrasi | Salah ketik kandidat permanen, tidak ada yang bisa membetulkan |
| 7 | Rencana kapasitas mailbox | HRD / IT | perlu keputusan | CV lama hilang atau mailbox penuh saat rekrutmen berjalan |

Nomor 1 dikerjakan pemegang akun hosting, bukan pengembang. Semula ditulis
sebagai penghambat yang mendahului semuanya; setelah uji hotspot 12 Agustus 2026
peringkatnya turun — lihat rinciannya di B1.

**Per 16 September 2026 butir itu praktis selesai.** DMARC sudah dipasang dan
diuji PASS, dan batas kirimnya terjawab: **2.400/hari, 200/jam** — jauh di atas
dugaan terburuk. Bentuk pekerjaan nomor 2 **tidak perlu berubah**. Yang tersisa
cuma blokir IP kantor, dan itu hanya menyulitkan pengujian dari komputer
pengembang, bukan pengiriman ke kandidat.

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
| DMARC | ✅ **sudah dipasang, dan diuji PASS** (16 September 2026) — sebelumnya FAIL |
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

### TERJAWAB — batas kirim & DMARC, 16 September 2026

Dua dari tiga pertanyaan di bawah sudah dijawab pemegang akun hosting. Paket
yang dipakai **cPanel Cloud Standard** pada domain `infarm.co.id`:

| | Angka | Artinya bagi aplikasi |
|---|---|---|
| Per hari | **2.400 surat** | praktis tidak akan kena |
| **Per jam** | **200 surat** | **ini yang mengikat** |
| Penerima per pesan | **20** | batas cPanel, bukan batas jumlah surat |
| Berlakunya | SMTP **+** PHP digabung, **bukan per mailbox** | jatahnya dipakai bersama seluruh sistem Infarm di hosting itu |

**Dugaan terburuk di dokumen ini — "sebagian hosting hanya 200 per hari" —
ternyata tidak berlaku.** Puncak 100 undangan sekali jalan muat dalam satu jam
dengan sisa separuh, jadi bentuk pekerjaan nomor 2 **tidak perlu berubah**, dan
kalimat "kalau batasnya di bawah 100 maka bentuknya harus berubah" di ringkasan
urutan sudah tidak berlaku.

Yang tetap perlu diperhatikan: **200/jam itu jatah bersama.** Pada jam sibuk
rekrutmen — undangan tes massal, surat penolakan, dan kiriman hasil ke user
dalam jam yang sama — angka itu bisa tersentuh. Bukan penghambat, tapi alasan
untuk tidak memboroskan surat.

**Batas 20 penerima per pesan tidak mengenai satu pun jalur yang ada sekarang**,
karena seluruh surat aplikasi ini dikirim satu pesan satu penerima. Ia jadi
pantangan untuk yang akan datang — lihat "Jebakan yang sudah ditemukan" di
`CLAUDE.md`.

**DMARC sudah dipasang dan diuji PASS** pada tanggal yang sama, jadi butir 2 di
bawah selesai. Ketiga pemeriksaan Gmail — SPF, DKIM, DMARC — sekarang lulus
semua.

### Yang masih perlu ditanyakan

Akses yang tersedia hanya email + password mailbox — **tidak ada akses cPanel dan
tidak ada tim IT di perusahaan**. Jadi hal di bawah harus lewat pemegang akun
hosting, yang membuka tiket ke Niagahoster. **Butir 2 dan 3 sudah terjawab
16 September 2026** dan ditinggalkan di sini supaya riwayatnya terbaca; yang
tersisa cuma butir 1:

1. **Lepaskan blokir IP kantor** di firewall server (CSF/cPHulk), dan masukkan ke
   daftar putih.
2. ✅ **SUDAH DIPASANG 16 September 2026, diuji PASS.** **Pasang catatan DMARC**
   untuk `infarm.co.id` — satu baris DNS:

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
3. ✅ **SUDAH DIJAWAB 16 September 2026: 2.400/hari, 200/jam, 20 penerima per
   pesan.** **Berapa batas kirim per jam dan per hari** untuk akun ini? Hosting
   bersama umumnya 100–500 surat per jam, sebagian hanya 200 per hari. Kalau
   batasnya 100/hari, undangan saja sudah menghabiskannya.

Kekhawatiran di paragraf berikut **tidak jadi kenyataan** — batasnya lega, dan
tidak ada bentuk pekerjaan yang perlu diubah. Dibiarkan tertulis supaya jelas
apa yang dulu dipertimbangkan:

> Kalau batas kirimnya tidak cukup, pilihannya: mencicil pengiriman ke beberapa
> hari, atau memakai layanan pengirim lain. Keduanya mengubah bentuk pekerjaan
> nomor 2, jadi jawabannya perlu didapat lebih dulu.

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
| 6 | ~~Nyalakan RLS di 13 tabel lama~~ — **selesai 21 Oktober 2026**, seluruh tabel (lihat CLAUDE.md "Data API Supabase ditutup") | — | — | — |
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
| PAPI | 13 rentang bertindih/berlubang pada lembar 11 Agustus | **Selesai (20 Oktober 2026)** — HRD mengirim lembar tafsir pengganti (19 Oktober): 81 rentang, tiga sampai enam per faktor, tanpa tindih maupun lubang. Diimpor sebagai `PAPI_KATEGORI` v3. |
| Durasi | 15 / 15 / 25 menit | Dibiarkan seperti sekarang untuk sementara |

### Masih menunggu jawaban

| Bagian | Yang belum ada | Akibatnya di layar |
|---|---|---|
| DISC | Aturan untuk 2 kombinasi tanda yang belum tercakup 40 rumus | Sebagian kandidat tidak dapat rujukan kepribadian |
### PAPI: rentang yang harus dirapikan dulu — SUDAH BERES (20 Oktober 2026)

> Bagian ini **riwayat**. Lembar 11 Agustus di bawah tidak pernah diimpor;
> yang berlaku sekarang lembar pengganti 19 Oktober 2026 (81 rentang, diimpor 20 Oktober), lihat
> README "Norma PAPI". `verify:papi` dan `cek:papi-norms` lolos seluruhnya.
> Tiga salah ketik yang disebut di bawah tidak ada di lembar pengganti.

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
- **21 Agustus 2026** — Bagian A ditulis ulang dari pembahasan dengan HRD.
  Rancangan 19 Agustus dipindah ke bawahnya sebagai Lampiran A-lama, utuh.
  Lima hal yang berubah dan menuntut tabel atau nilai enum baru: pustaka naskah
  & form yang bisa dipilih per lowongan, pengiriman form screening massal lewat
  email, membuka kembali sesi tes tanpa link baru, halaman offering untuk
  kandidat, dan penyimpanan berkas. Tiga hal yang berubah tanpa menyentuh
  database: nama halaman jadi "Progress rekrutmen", tombol dirapikan jadi satu
  tindakan utama per tab, dan halaman "Jawaban screening" dihapus.
- **22 Agustus 2026** — dua penghambat di Bagian A dilepas. Pertanyaan
  kompetensi: yang dibangun hanya **tempat menuliskannya**, pustaka berangkat
  kosong, dan paket form yang kosong tidak menghalangi pengiriman form screening.
  Masa simpan dokumen offering: angka sementara **12 bulan**, hanya untuk
  ditampilkan — **tidak ada berkas yang dihapus sendiri** sampai HRD
  menetapkannya.
- **29 Agustus 2026** — urutan corong dibalik (psikotes sebelum form kandidat),
  tab Progress rekrutmen jadi sebelas, tiga tautan berangkat terpisah. Catatan
  ini disusulkan 15 Oktober 2026.
- **22 September 2026** — mode pencatatan: Lolos CV langsung ke interview,
  template WhatsApp. Alasannya kuota & aturan paket gratis Vercel — rinciannya
  di Notion "Kapasitas & Kuota Supabase + Vercel".
- **15 Oktober 2026** — catatan keadaan di kepala berkas ditambahkan.
- **21 Oktober 2026** — Supabase Advisors: `rls_disabled_in_public` (KRITIS).
  Produksi ditutup lewat `docs/darurat-rls.sql` (RLS di seluruh tabel + cabut
  hak anon/authenticated), disusul migrasi `20261029120000_rls_semua_tabel` dan
  `npm run cek:rls`. Butir 6 ringkasan urutan selesai.

## C3 — Staging yang tidak dikosongkan uji (dicatat 22 Oktober 2026, F1)

Keputusan HRD 22 Oktober 2026: database staging diisi sendiri lewat UI Preview,
dan uji tidak boleh mengosongkannya. Dua pekerjaan, **belum dikerjakan** —
sampai keduanya ada, spek `uji:alur` baru ditulis dan di-typecheck, tapi tidak
dijalankan.

1. **`seed:staging --hanya-psikotes`** — hanya mengisi data psikotes: definisi
   tes, norma, bank soal (termasuk CFIT & gambarnya), dan video. Tidak menyentuh
   lowongan, template, dokumen, departemen, user peminta, maupun kandidat.
   Bawaan `seed:staging --dari-nol` yang sekarang mengosongkan semuanya.
2. **`uji:alur` di atas data staging yang ada** — tanpa seed ulang dan tanpa
   server di localhost (sasarannya Preview Vercel lewat `UJI_BASE_URL`), lalu
   **membersihkan sendiri** seluruh baris "Uji …"/`@contoh.test` yang dibuatnya
   (lowongan, kandidat, sesi, tautan, user peminta, template, surat tertahan).
   `--tanpa-seed` yang sekarang tetap meninggalkan semuanya.

## C4 — Kasus uji E2E berdiri sendiri (dicatat 6 November 2026, sesudah rilis)

Kasus D, G, dan W di `uji/e2e9j` sudah membuat lowongan & kandidatnya sendiri. Kasus **A, B, C, E, F, P**
masih berbagi data antarkasus, jadi menjalankan satu kasus saja lewat `--hanya` bisa gagal. Dibuat
berdiri sendiri seperti D, G, W. Keputusan pemilik: **sesudah rilis, tidak dikerjakan sekarang.**
