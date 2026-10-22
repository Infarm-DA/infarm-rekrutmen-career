# Rencana penyelarasan tampilan

Disusun 24 Agustus 2026, setelah membaca `ui-reference/`.

Dokumen ini **hanya soal tampilan**. Yang mengubah cara kerja aplikasi —
menambah fitur, mengubah aturan, mengganti alur — bukan di sini; tempatnya
`rencana-pengembangan.md`. Pemisahan itu disengaja: perubahan tampilan bisa
dikerjakan kapan saja dan mudah ditarik kembali, sedangkan perubahan aturan
tidak.

> **Catatan 22 Oktober 2026:** alamat di judul tahap (`/hrd/screening`,
> `/hrd/lowongan`, `/hrd/tes`) adalah alamat saat dokumen ini disusun. Sekarang
> dua yang pertama ada di Pengaturan lowongan (`?tab=dokumen` /
> `?tab=lowongan`), Test & norma di Psikotes (`?tab=tes`), dan alamat lamanya
> dialihkan permanen (308).

> **Catatan 15 Oktober 2026:** angka "lima belas tab" di bawah adalah keadaan
> saat dokumen ini disusun. Sejak 29 Agustus 2026 tab Progress rekrutmen
> tinggal **sebelas** — delapan berjajar, tiga tertutup di belakang satu tombol
> — dan daftar lamarannya sudah jadi **tabel**, bukan kartu. Pertanyaan terbuka
> nomor 2 (bagan corong) sebaiknya dibaca ulang menurut jumlah itu.

---

## Aturan main soal `ui-reference/`

Folder itu **mockup dari Google AI Studio**, bukan bagian aplikasi. Ia berdiri
sendiri sebagai SPA Vite + React 19 tanpa database — seluruh datanya di
`localStorage`, dan ada tombol yang menghapusnya sekali tekan.

Empat hal yang berlaku selama folder itu masih ada di repo:

- **Tidak diimpor dari `src/`, tidak pernah.** Ia memakai React 19, Tailwind v4,
  dan `lucide-react`; satu impor saja menyeret ketiganya ke dalam build.
- **Dikecualikan dari `tsconfig.json`** (`exclude: ["ui-reference"]`). Tanpa itu
  `npm run typecheck` — pemeriksa utama kita — gagal oleh 21 error dari berkas
  yang bahkan tidak dipakai, dan yang berhenti bekerja adalah satu-satunya
  pengaman otomatis di luar scoring.
- **Yang disalin adalah bentuknya, bukan kodenya.** Menyalin komponennya utuh
  berarti ikut membawa `any`, `window.confirm()`, dan `localStorage` sebagai
  penyimpanan.
- **Kalau nanti dihapus, tidak ada yang rusak.** Dokumen ini yang menyimpan
  hasil bacaannya.

---

## Yang diambil, dan yang tidak

| Diambil | Tidak diambil |
|---|---|
| Susunan sidebar & kanvas | Model data & penyimpanannya |
| Sub-tab bergaris bawah + pil angka | Penimpaan warna `!important` di `index.css` |
| Kepadatan tulisan (`text-xs`, label 10–11px) | Montserrat dari Google Fonts |
| Pola dua bidang 2:1 | Naskah & pertanyaan contoh yang sudah terisi |
| Bagan corong yang bisa diklik | Naskah/form tanpa versi |
| Ikon `lucide-react` | "Norma kelulusan" yang bisa disetel di layar |
| Kotak pencarian + "Menampilkan N" | Model outbox (draf ditahan lalu dikirim) |

---

## Tahap 0 — Fondasi

Dikerjakan lebih dulu karena semua tahap sesudahnya memakainya.

**0a. `tsconfig.json` mengecualikan `ui-reference`** — sudah dikerjakan
24 Agustus 2026. Lihat alasannya di atas.

**0b. Pasang `lucide-react` — ⬜ BELUM, dan sengaja ditunda.** Tiga ikon pertama
yang dibutuhkan (`IconPerjanjian`, `IconJawaban`, `IconLowongan`) ternyata sudah
ada di `Icons.tsx`, jadi menambah dependensi belum ada gunanya. Kerjakan saat
ada layar yang benar-benar menuntut ikon yang belum digambar — bukan sebelum
itu. Sekarang ikon digambar sendiri di
`src/app/hrd/_ui/Icons.tsx`. Itu cukup selama ikonnya belasan; rencana ini
menambah banyak layar, dan menggambar ikon satu per satu adalah pekerjaan tanpa
akhir yang hasilnya tidak pernah seragam. `lucide-react` ikut ter-*tree-shake*,
jadi yang terbit hanya yang benar-benar dipakai.

`Icons.tsx` **tidak dihapus sekaligus** — ia diisi ulang jadi pembungkus tipis
di atas lucide. Dengan begitu belasan halaman yang sudah memakainya tidak perlu
disentuh satu-satu, dan kalau lucide ternyata tidak cocok, yang diubah cuma satu
berkas.

**0c. Komponen bersama baru di `src/app/hrd/_ui/`:**

| Komponen | Isinya | Keadaan |
|---|---|---|
| `Tab.tsx` | bilah sub-tab bergaris bawah, pil angka, titik hijau, latar amber, gulir mendatar | ✅ **26 Agu 2026** — dipakai halaman Dokumen & Form |
| `Cari.tsx` | kotak pencarian + hitungan "Menampilkan N" | ⬜ belum |

`PageHeader` juga mendapat satu tambahan: **`lencana`**, kata kecil di samping
judul yang menyebut PERAN halaman ("penyiapan"). Bentuknya dari mockup. Gunanya
bukan hiasan — halaman yang dipakai menyiapkan sesuatu berbeda dari halaman yang
dibuka setiap hari, dan bedanya tidak terbaca dari nama menu.

`Tab.tsx` **belum dipasang** di halaman Progress rekrutmen. Di sanalah untungnya
paling besar (lima belas tab), tapi bilah tab di sana juga membawa titik hijau,
keterangan per tab, dan pengosongan centangan tiap ganti tab — jadi
pemindahannya pekerjaan tersendiri, bukan penggantian kelas CSS. Itu Tahap 1a.

---

## Tahap 1 — Progress rekrutmen (`/hrd/lamaran`)

Didahulukan karena inilah halaman yang dibuka HRD tiap hari, dan justru di sini
selisihnya paling terasa.

**1a. Bilah tab jadi bergaris bawah.** Sekarang lima belas tombol berlatar
penuh di dalam satu kotak berbungkus — di layar 1366px ia membungkus jadi tiga
baris dan memakan sekitar seperempat tinggi layar sebelum satu baris data pun
terlihat. Bentuk bergaris bawah dengan `overflow-x-auto` tinggal satu baris yang
digulir mendatar.

Yang **tetap**: titik hijau penanda "menunggu HRD", angka per tab, dan satu
kalimat keterangan di bawah bilahnya. Ketiganya tidak ada di mockup, dan
ketiganya menjawab masalah yang nyata pada lima belas tab.

**1b. Tambah kotak pencarian.** Halaman ini memuat 300 lamaran dan **belum punya
pencarian sama sekali** — padahal halaman Kandidat sudah punya. Mencari satu
orang sekarang berarti menekan Ctrl+F di peramban, yang hanya menemukan yang ada
di tab yang sedang terbuka.

Pencariannya menyaring **di dalam tab yang sedang dibuka**, bukan menyeberang
tab. Kalau menyeberang, angka pada tab berhenti cocok dengan yang terlihat — dan
angka itu yang dipakai HRD membagi pekerjaan.

**1c. Kolom tabel disamakan** dengan mockup: Nama (nama · email · telepon
bertumpuk) · Posisi & jabatan · Sumber & CV · Tanggal · Status · Aksi. Yang
berubah terutama kolom pertama — sekarang tiga keterangan itu tersebar.

---

## Tahap 2 — Kandidat (`/hrd`)

**2a. Bagan corong yang bisa diklik.** Komponen baru, sepadan dengan
`PipelineFlowchart` di mockup: tiap tahap jadi satu kotak berisi angka, dan
menekannya menyaring daftar di bawahnya.

Datanya sudah ada — `tahapKandidat()` menghitungnya. Yang belum ada cuma
gambarnya.

Satu hal yang **berbeda dari mockup**, dan sengaja: mockup menampilkan 12 tahap
berjajar. Kita punya 15, dan lima belas kotak berjajar bukan bagan lagi
melainkan tabel yang diputar. Yang benar adalah mengelompokkannya jadi empat
tahap besar (Screening · Tes · Interview · Penawaran) dengan angka gabungan, dan
rinciannya tetap di `/hrd/lamaran`.

**2b. Susunan dua kolom 5/12 + 7/12**: daftar kandidat di kiri yang menggulir
sendiri, rincian orang yang dipilih di kanan. Sekarang berupa satu tabel lebar,
jadi membaca satu orang berarti berpindah halaman lalu kembali — dan
membandingkan dua orang berarti bolak-balik.

Ini pekerjaan paling besar di seluruh rencana. Boleh ditunda.

---

## Tahap 3 — Dokumen & Form (`/hrd/screening`)

**3a. Sub-tab disamakan — ✅ SELESAI 26 Agustus 2026.** Memakai `Tab.tsx`:
bergaris bawah, ikon di kiri judul, angka di kanan. Menggantikan tiga tombol
berlatar penuh.

**3b. Kepadatan tulisan diturunkan — 🟡 SEBAGIAN.** Sudah dikerjakan di tab
**Pemetaan lowongan** (label 10px huruf besar, isi `text-xs`, kartu
`rounded-xl`) beserta kartu ringkasan hijau tua di kanan.

**Belum** dikerjakan di `NaskahManager.tsx` dan `FormManager.tsx` — keduanya
1.150 baris dan masih memakai `Panel`/`PanelHead`. Bentuknya tetap masuk akal
(dua bidang, daftar di kiri, pratinjau di kanan), yang berbeda cuma kepadatan
tulisannya. Menukarnya berarti diff dua ribu baris pada layar yang tidak punya
satu pun pengaman otomatis, jadi sebaiknya dikerjakan sebagai satu pekerjaan
tersendiri, bukan disisipkan.

Kalau nanti dikerjakan, jalan yang lebih murah adalah **menurunkan kepadatan di
`Panel.tsx`** — satu berkas, dan seluruh dashboard ikut. Yang perlu diperiksa
sebelum itu: halaman mana saja yang memakainya, karena semuanya ikut berubah.

**3c. Pemetaan lowongan — ✅ SELESAI 26 Agustus 2026.** Diputuskan HRD:
**pindah ke sini**, sebagai tab ketiga. Mockup memang menaruhnya di halaman ini,
dan alasannya terbukti kuat — memilih dari pustaka menuntut pustakanya ada di
layar yang sama.

Yang lama **ikut dicabut**, bukan dibiarkan berdampingan: editor rincian di
`/hrd/lowongan` tidak lagi memilih naskah, form, maupun paket tes. Yang tinggal
di sana cuma ringkasan baca-saja beserta tautan ke tab ini. Dua tempat yang
menyimpan hal yang sama pasti berselisih suatu hari.

Bedanya dari mockup, dan sengaja: **urutan form dan tes ikut disimpan**, jadi
kotak centangnya sekaligus menampilkan nomor urut dan tombol ▲▼. Mockup hanya
mencentang, karena datanya memang tidak berurutan di sana.

---

## Tahap 4 — Lowongan (`/hrd/lowongan`)

**✅ SELESAI 26 Agustus 2026.** Halaman ini sekarang hanya soal lowongannya
sendiri — pemetaan naskah/form/tes sudah pindah ke Tahap 3c.

Bentuknya: **kartu lowongan dalam kisi 2/3**, formulir "Buka lowongan baru"
menetap di **1/3 kanan** (`lg:sticky`). Tiap kartu memuat lencana status +
jenjang, nama, posisi, masa buka, jumlah dicari, **jumlah lamaran & kandidat**,
dan ringkasan naskah/form/tes yang baca-saja. Tabel tujuh kolom dibuang.

Yang **berbeda dari mockup**, dan semuanya disengaja:

| Di mockup | Di sini |
|---|---|
| Departemen & anggaran gaji di kartu | tidak ada — kolomnya belum ada di database (pertanyaan terbuka nomor 3) |
| "Pilih template ujian" di formulir | pindah ke Dokumen & Form; formulir ini tidak menyentuh tes |
| `window.confirm` sebelum hapus | tombol Hapus **hanya muncul** untuk lowongan yang belum pernah dipakai; yang sudah dipakai tidak punya tombolnya sama sekali |
| Semua isian formulir wajib | hanya **nama** yang wajib — lowongan baru muncul saat rekrutmen sedang berjalan, dan formulir yang menuntut enam isian akan dilewati orang |

Tiga tambahan yang tidak ada di mockup:

- **Kotak pencarian + "Menampilkan N dari M"** — bentuk yang nanti jadi
  `Cari.tsx` di Tahap 0c.
- **Saklar buka/tutup** di pojok kartu, bentuknya saklar sungguhan. Inilah
  tindakan yang paling sering dipakai pada satu lowongan; pada bentuk tabel ia
  tenggelam di antara lima tombol seukuran.
- **Jendela rincian mengambang**, menggantikan panel di bawah tabel. Pada kisi
  kartu, panel di bawah berarti kartu yang sedang disunting bisa berada di luar
  layar — dan yang mengetik tidak punya cara memastikan sedang menyunting
  lowongan yang mana.

Keterangan panjang di kepala halaman dipindah ke `Rincian` (tertutup), dan dua
peringatannya ke `Peringatan` (kalimat pertamanya tetap terlihat) — sama seperti
halaman Dokumen & Form.

---

## Tahap 5 — Test & norma (`/hrd/tes`)

Hanya **kulitnya** yang disamakan: pemilih posisi berupa chip, kartu putih,
kepadatan yang sama.

Isinya **tetap baca-saja**. Mockup memperbolehkan HRD mengetik soal dan menyetel
ambang kelulusan; di aplikasi kita bank soal dan tabel norma berasal dari
dokumen psikolog dan masuk lewat importer. Layar yang bisa mengetiknya berarti
angka psikometri yang dikarang, dan itu tidak memunculkan error apa pun — yang
salah cuma hasil tes orang.

---

## Tahap 6 — Halaman sisa

Kecil-kecil, boleh dikerjakan kapan saja:

- **Surat belum terkirim** — kartu per surat seperti mockup. Perhatikan bedanya:
  daftar kita berisi surat yang **gagal terkirim**, bukan draf yang sengaja
  ditahan. Tulisan di layar harus menyebutkan itu.
- **Pengguna** — kartu per akun. Catatan aktivitas di mockup adalah fitur baru,
  bukan tampilan; tempatnya `rencana-pengembangan.md`.
- **Akun saya** — dua kolom: profil di kiri, tindakan berbahaya di kanan
  berbingkai merah.
- **Login** — kartu tengah dengan kepala hijau. Yang sekarang sudah dekat.

---

## Yang sengaja TIDAK diikuti

| Di mockup | Kenapa tidak |
|---|---|
| `index.css` menimpa amber/merah/biru jadi hijau lewat ~90 baris `!important` | Peringatan dan pesan gagal jadi sewarna tombol berhasil. Di halaman yang menggugurkan lamaran orang, itu justru yang paling perlu dibedakan |
| Montserrat lewat `@import` Google Fonts | Halaman kandidat tidak boleh melakukan satu pun permintaan ke server luar. Berkasnya ikut terbit lewat `next/font/google` |
| Naskah & pertanyaan contoh terisi sejak awal | Pertanyaan adalah alat penilaian. Contoh yang sudah terpasang akan dipakai apa adanya oleh orang yang mengira ada yang menyetujuinya |
| Naskah & form tanpa versi, hapus lewat `window.confirm` | Versi terbit yang dibekukan adalah satu-satunya bukti apa yang disetujui kandidat |
| Ambang kelulusan yang bisa disetel di layar | Mengarang angka psikometri |
| "Buka kembali sesi tes" | Berbenturan dengan "timer dipegang server, deadline tidak pernah diterima dari client". Kalau HRD memang membutuhkannya, itu keputusan tersendiri — bukan penyelarasan tampilan |
| Model outbox (draf ditahan, lalu "kirim semua") | Kita mengirim seketika dan mencatat yang gagal. Dua arti berbeda untuk satu nama menu |
| `alert()` / `window.confirm()` | Sudah ada `Modal.tsx` yang bisa menerangkan akibatnya sebelum tombolnya ditekan |

---

## Yang menunggu keputusan HRD

1. ~~**Pemetaan lowongan** — tetap di halaman Lowongan, atau pindah jadi tab di
   Dokumen & Form?~~ — **dijawab 26 Agustus 2026: pindah.** Lihat Tahap 3c.
2. **Bagan corong** — empat tahap besar, atau lima belas apa adanya?
3. **Rincian lowongan** — mockup menyimpan departemen dan anggaran gaji; kita
   tidak. Perlu? *(Kalau ya, itu migrasi + dua kolom baru, bukan penyelarasan
   tampilan. Kartu lowongan sudah punya tempatnya.)*
4. **Identitas yang bisa diubah** — mockup memperbolehkan HRD mengganti nama
   perusahaan, subjudul, dan warna logo dari layar. Fitur baru, bukan tampilan.

---

## Urutan yang disarankan

Tahap 0 → 1 → 3 → 4 → 6 → 5 → 2.

Keadaan 26 Agustus 2026: **3a ✅, 3b 🟡, 3c ✅, 4 ✅, 0c sebagian.** Berikutnya
yang paling menguntungkan adalah **Tahap 1** — halaman yang dibuka HRD tiap
hari, dan satu-satunya yang bilah tabnya membungkus jadi tiga baris.

Tahap 2 ditaruh terakhir bukan karena tidak berguna, melainkan karena ia
menyusun ulang satu halaman utuh sementara enam tahap lain hanya merapikan.
Kalau waktunya habis di tengah, yang sudah selesai tetap berdiri sendiri.
