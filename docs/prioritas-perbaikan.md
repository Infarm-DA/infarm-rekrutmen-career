# Prioritas perbaikan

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

# Bagian 1 — Tiga yang harus didahulukan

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

# Bagian 2 — Hasil pemeriksaan keamanan

Diperiksa 10 Agustus 2026 terhadap kode yang berjalan, bukan daftar umum.

## Sudah diperbaiki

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

## Sudah kuat sejak awal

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

## Masih terbuka

**Halaman login tidak membatasi jumlah percobaan password.** Siapa pun bisa
menebak tanpa henti. Perhitungan bcrypt memperlambat (± ¼ detik per percobaan),
jadi password acak tetap tidak realistis ditebak — tapi **satu** akun berpassword
lemah atau berpassword ulangan dari situs lain yang pernah bocor akan ditemukan
dalam hitungan jam. Bisa juga dipakai membuat aplikasi lambat.

Rencananya: 5 kali gagal → akun terkunci 15 menit, setiap percobaan gagal
dicatat beserta alamat asalnya. Butuh satu tabel baru, artinya satu migrasi lagi.

## Peringatan `npm audit`

2 kerentanan tingkat tinggi pada `postcss`, bawaan Next.js. Setelah isinya
dibaca: ketiganya terjadi **saat aplikasi dirakit**, bukan saat melayani
pengguna, dan komponennya tidak berjalan di server sama sekali. **Tidak bisa
disalahgunakan dari internet.** Perbaikannya menuntut Next 16 — perubahan besar
yang berisiko. Layak dikerjakan saat ada waktu tenang, tidak menahan peluncuran.

---

# Bagian 3 — Yang tidak bisa diperbaiki lewat kode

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

## Tiga hal yang paling mungkin terjadi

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

---

# Riwayat

- **10 Agustus 2026** — migrasi `20260810000000_lamaran_email` dijalankan lewat
  SQL Editor Supabase dengan RLS dinyalakan pada 3 tabel baru; catatannya
  disusulkan dengan `prisma migrate resolve --applied`.
- **10 Agustus 2026** — pemeriksaan keamanan; 2 temuan diperbaiki, 1 masih
  terbuka (lihat Bagian 2).
- **11 Agustus 2026** — daftar ini dibuat.
