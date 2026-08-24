# Rencana penyelarasan tampilan

Disusun 24 Agustus 2026, setelah membaca `ui-reference/`.

Dokumen ini **hanya soal tampilan**. Yang mengubah cara kerja aplikasi —
menambah fitur, mengubah aturan, mengganti alur — bukan di sini; tempatnya
`rencana-pengembangan.md`. Pemisahan itu disengaja: perubahan tampilan bisa
dikerjakan kapan saja dan mudah ditarik kembali, sedangkan perubahan aturan
tidak.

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

**0b. Pasang `lucide-react`.** Sekarang ikon digambar sendiri di
`src/app/hrd/_ui/Icons.tsx`. Itu cukup selama ikonnya belasan; rencana ini
menambah banyak layar, dan menggambar ikon satu per satu adalah pekerjaan tanpa
akhir yang hasilnya tidak pernah seragam. `lucide-react` ikut ter-*tree-shake*,
jadi yang terbit hanya yang benar-benar dipakai.

`Icons.tsx` **tidak dihapus sekaligus** — ia diisi ulang jadi pembungkus tipis
di atas lucide. Dengan begitu belasan halaman yang sudah memakainya tidak perlu
disentuh satu-satu, dan kalau lucide ternyata tidak cocok, yang diubah cuma satu
berkas.

**0c. Komponen bersama baru di `src/app/hrd/_ui/`:**

| Komponen | Isinya | Kenapa jadi komponen |
|---|---|---|
| `Tab.tsx` | bilah sub-tab bergaris bawah, pil angka, titik hijau, gulir mendatar | dipakai 4 halaman; kalau ditulis ulang tiap halaman, suatu hari ada satu yang beda sendiri |
| `Cari.tsx` | kotak pencarian + hitungan "Menampilkan N" | sama, dan hitungannya sering lupa ikut |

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

**3a. Sub-tab disamakan** memakai `Tab.tsx` dari tahap 0. Sekarang berupa tombol
berlatar penuh; setelah tahap 1 dan 3 selesai, dua halaman dengan sub-tab akan
terlihat sama.

**3b. Kepadatan tulisan diturunkan** mengikuti mockup — label huruf besar
10–11px, isi `text-xs`. Halaman ini baru disusun ulang kemarin, jadi
perubahannya kosmetik saja.

**3c. MENUNGGU KEPUTUSAN — pemetaan lowongan pindah ke sini?** Mockup menaruh
"⚙️ Pemetaan per Lowongan" sebagai tab keempat di halaman ini: pilih lowongan,
lalu centang naskah + beberapa form + beberapa tes di satu layar. Kita menaruhnya
di `/hrd/lowongan`.

Keduanya masuk akal, dan bedanya soal dari mana HRD berangkat: dari **lowongan
yang sedang dibuka**, atau dari **dokumen yang sedang disusun**. Jangan
dikerjakan sebelum ditanyakan — memindahkannya berarti dua tempat yang menyimpan
hal yang sama kalau yang lama tidak ikut dicabut.

---

## Tahap 4 — Lowongan (`/hrd/lowongan`)

Kartu lowongan dalam kisi 2/3, formulir "Tambah lowongan" menempel di 1/3 kanan.
Tiap kartu memuat nama, jenjang, masa buka, jumlah dicari, dan **jumlah
pelamarnya** — yang terakhir itu ada di mockup dan belum ada di kita, padahal
angkanya sudah tersimpan.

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

1. **Pemetaan lowongan** — tetap di halaman Lowongan, atau pindah jadi tab di
   Dokumen & Form? (Tahap 3c)
2. **Bagan corong** — empat tahap besar, atau lima belas apa adanya?
3. **Rincian lowongan** — mockup menyimpan departemen dan anggaran gaji; kita
   tidak. Perlu?
4. **Identitas yang bisa diubah** — mockup memperbolehkan HRD mengganti nama
   perusahaan, subjudul, dan warna logo dari layar. Fitur baru, bukan tampilan.

---

## Urutan yang disarankan

Tahap 0 → 1 → 3 → 4 → 6 → 5 → 2.

Tahap 2 ditaruh terakhir bukan karena tidak berguna, melainkan karena ia
menyusun ulang satu halaman utuh sementara enam tahap lain hanya merapikan.
Kalau waktunya habis di tengah, yang sudah selesai tetap berdiri sendiri.
