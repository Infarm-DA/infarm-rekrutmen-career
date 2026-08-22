# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

---

## Sedang Dikerjakan

**Terakhir diperbarui: 22 Agustus 2026**

### Yang dikerjakan 22 Agustus: Tahap 1 Bagian A — pustaka naskah & form

Naskah perjanjian dan pertanyaan screening dipecah jadi **dua pustaka berversi**,
dan tiap lowongan memilih kombinasinya sendiri.

| Pekerjaan | Keadaan |
|---|---|
| Tabel `agreement_docs` + `screening_forms` berjenis, berkeluarga (`akarId`) | ✅ selesai |
| Migrasi data: naskah pindah dari `screening_forms`, id dipertahankan | ✅ selesai |
| Lowongan menunjuk naskah + paket form (`position_screening_forms`) | ✅ selesai |
| Halaman kandidat: beberapa form dalam satu tautan | ✅ selesai |
| Bentuk jawaban `TAUTAN` untuk portofolio | ✅ selesai |
| `/hrd/screening` jadi **Dokumen & Form** dengan dua sub-tab | ✅ selesai |
| `cek:screening` diperluas — 119 pemeriksaan, semuanya lolos | ✅ selesai |
| `npm run typecheck` & `npm run build` | ✅ bersih |
| **Dijalankan terhadap database** | ❌ belum — migrasinya belum masuk |

Tiga hal yang perlu diingat dari sesi ini:

- **Lowongan menunjuk baris AKAR pustaka, bukan versi tertentu.** Kalau menunjuk
  versi, menerbitkan naskah baru tidak akan pernah sampai ke kandidat dan tidak
  ada layar yang menyebutkan kenapa. Versi yang benar-benar dikirim dibekukan di
  `screening_submissions.agreement_id` + `screening_submission_forms`.
- **Paket form yang kosong SAH.** Empat isian baku selalu ikut. Yang menghalangi
  pengiriman hanya naskah — dan pesannya menyebut halaman mana yang harus dibuka.
- **Pustaka berangkat kosong, dan sengaja tidak diisi contoh.** Pertanyaan
  kompetensi menunggu HRD; menaruh contoh berarti contoh itu cepat atau lambat
  terbit apa adanya.

Yang **belum** dikerjakan dari Tahap 1: tidak ada. Tahap berikutnya (Tahap 2) =
mengganti nama halaman Lamaran jadi **Progress rekrutmen**, menyusun 13 sub-tab,
dan merapikan tombol jadi satu tindakan utama per tab.

### Yang dikerjakan sesi 21 Agustus

**Modul CFIT selesai** — tes ke-lima, dan yang pertama yang soalnya berupa gambar
serta angkanya boleh dibandingkan antar kandidat.

| Pekerjaan | Keadaan |
|---|---|
| Gambar soal keluar dari `public/`, dilayani route ber-otentikasi | ✅ selesai |
| Kunci jawaban jadi berkas data, termasuk 14 soal berkunci ganda | ✅ selesai |
| Empat bagian dengan waktunya sendiri (3 / 4 / 3 / 2,5 menit) | ✅ selesai |
| Layar instruksi + video per bagian, **tanpa perpindahan otomatis** | ✅ selesai |
| Batas bagian dicatat server (`attempt_sections`), idempoten | ✅ selesai |
| Tabel konversi jumlah benar → IQ, kedua ujungnya berupa batas | ✅ selesai |
| Engine + runner + halaman hasil + `verify:cfit` | ✅ selesai |

Sesi sebelumnya (20 Agustus, sudah tercommit `dc3e930`): **A2 dan A3 selesai** —
alur rekrutmen utuh dari lamaran masuk sampai link tes, dan halaman lamaran
mengikuti urutan prosesnya.

Tiga keputusan HRD yang datang sesi ini:

- **Waktu per bagian**: 3 / 4 / 3 / 2,5 menit — 12,5 menit mengerjakan. Sebelum
  ini lamanya tes belum ada, dan modulnya sengaja dibiarkan tidak aktif.
- **Tiap bagian punya video instruksinya sendiri, dan bagian TIDAK boleh
  berpindah otomatis.** Ini mengubah rancangan yang sudah jadi pagi itu: jendela
  waktu tetap (bagian 2 selalu mulai di detik ke-180) diganti bagian yang dimulai
  kandidat sendiri. Sebabnya, kalau berpindah sendiri, video bagian berikutnya
  diputar sementara waktu mengerjakannya sudah berjalan.
- **Kedua ujung tabel IQ**: 0-6 benar "di bawah skor 7 benar", 50 benar "di atas
  skor 49 benar". Keduanya **batas, bukan angka**, dan disimpan begitu — kalau
  ditulis sebagai angka, "di bawah 55" akan ikut terhitung sebagai 55 begitu ada
  yang merata-ratakan IQ sekelompok kandidat.

Yang perlu diingat dari sesi ini:

- **50 gambar soal diperiksa satu per satu**, bukan sampel — jumlah pilihannya
  memang berbeda antar bagian (a-f di bagian 1 & 3, a-e di bagian 2 & 4).
- **Kunci jawaban CFIT tersimpan** (`TestItemOption.weight`), menyimpang dari
  Kraepelin yang menghitungnya ulang. Pada soal gambar tidak ada yang bisa
  dihitung. Karena itu halaman attempt memetakan pilihan jadi huruf saja sebelum
  menyerahkannya ke runner — mengirim objek pilihan utuh berarti mengirim kunci
  ke setiap kandidat.
- **`resolveScale()` pada kontrak norma sekarang mengembalikan `label`.** Itu
  perubahan yang menyentuh semua engine; yang lain mengabaikannya, dan tiruan
  norma di `verify:disc` serta `verify:kraepelin-grid` ikut disesuaikan.
- **Tabel baru `attempt_sections`**, dan itu memecahkan pernyataan lama
  "menambah jenis tes tidak mengubah tabel database". Pengecualiannya sudah
  dicatat di CLAUDE.md beserta sebabnya: yang berubah bukan bentuk soal atau
  skornya, melainkan bentuk waktunya.
- **Videonya belum ada, dan itu TIDAK menghalangi uji coba.** Layar instruksi tiap
  bagian tetap muncul, tetap menunggu tombol Mulai, dan tetap menahan waktu —
  hanya tanpa videonya. Sasaran sekarang: CFIT bisa diuji coba tanpa video.
- **Sebelum videonya benar-benar dipasang, penyimpanannya harus dipindah ke
  Supabase Storage** (nomor 7 pada tabel di atas). Cara yang ada sekarang membungkus
  berkasnya ke dalam fungsi Vercel — cocok untuk gambar soal yang 1,2 MB, tidak
  cocok untuk video. Kalau bungkusannya melewati batas, yang gagal bukan videonya
  saja melainkan **seluruh aplikasi gagal terbit**. Rincian alasannya di
  `TODO.md` bagian "CFIT: video instruksi".

### Commit

| Commit | Isinya |
|---|---|
| `c6dd3e7` | A1 lowongan rinci + A2 sisi HRD (sesi sebelumnya) |
| `e56254a` | dua belas berkas duplikat di `src/` — lihat catatan di bawah |
| `94f1863` | halaman kandidat `/s/[token]` + tabel `screening_submissions` |
| `0b25140` | tombol "buka WhatsApp" + `src/lib/whatsapp.ts` |
| `dc3e930` | penampung jawaban + tahap + A3 |
| belum | **modul CFIT** — masih di working tree |

### Yang HARUS dijalankan sebelum melanjutkan

```bash
npx prisma migrate deploy   # TUJUH migrasi belum masuk database
```

Migrasi yang menunggu:

- `20260819000000_lowongan_rinci`
- `20260820000000_form_screening`
- `20260820120000_jawaban_screening`
- `20260820140000_tinjauan_screening`
- `20260820160000_lolos_cv`
- `20260821000000_cfit` (dua nilai enum)
- `20260821120000_bagian_dimulai` (tabel `attempt_sections`)
- `20260822000000_pustaka_naskah_form` ← **baru 22 Agustus, MEMINDAHKAN DATA**

Yang terakhir itu berbeda dari sembilan lainnya: ia bukan hanya menambah tabel,
melainkan **memindahkan naskah yang sudah tersimpan** dari `screening_forms` ke
`agreement_docs`, lalu membuang kolom `naskah`/`label_setuju`/`label_tolak`/
`pesan_selesai` beserta `screening_submissions.form_id`. Kalau `20260820000000_form_screening`
belum pernah masuk, tabelnya kosong dan pemindahannya tidak melakukan apa pun —
aman. Kalau sudah ada isinya di database mana pun, **cadangkan dulu**: kolom yang
sudah dibuang tidak bisa dipulihkan dari skema.

Selama itu belum dijalankan, `/s/[token]`, tombol "Kirim form screening",
halaman Jawaban screening, tombol "Tandai lolos CV", dan **seluruh modul CFIT**
pasti gagal — tabel, kolom, dan nilai enumnya belum ada.
Typecheck dan build tidak menangkapnya karena keduanya tidak menyentuh database.

Khusus CFIT, setelah migrasinya masuk:

```bash
npm run db:seed                      # definisi CFIT (soal masih kosong)
npm run import:cfit                  # 50 soal + kunci + lamanya tiap bagian
npm run import:cfit-norma            # tabel konversi IQ
npm run tes:aktif -- --kode CFIT     # baru bisa dikirim ke kandidat
```

Urutannya tidak boleh ditukar: kedua importer mencari definisinya lewat metode
scoring, jadi keduanya gagal sebelum `db:seed` dijalankan.

Catatan: `npm run build` menjalankan `prisma generate` lebih dulu, dan itu
**gagal selama `npm run dev` menyala** (berkas engine-nya terkunci Windows).
Dev server dihentikan sesi ini supaya generate bisa jalan — **nyalakan lagi**
dengan `npm run dev`.

### Sasaran berikutnya: UJI COBA CFIT

Ditetapkan 21 Agustus 2026. Bukan menambah fitur, melainkan menjalankan yang sudah
jadi terhadap database sungguhan — seluruh modul CFIT belum pernah menyentuh
database sama sekali.

**Tanpa video**, dan itu keputusan sadar: layar instruksi tiap bagian tetap muncul,
tetap menunggu tombol "Mulai bagian ini", dan tetap menahan waktu. Yang tampil di
tempat videonya sebuah keterangan. Menunggu videonya berarti menunda pengujian
seluruh aturan waktu — bagian yang justru paling mudah salah.

Urutannya:

1. `npx prisma migrate deploy` — tujuh migrasi (lihat di atas)
2. `npm run db:seed` → `import:cfit` → `import:cfit-norma` → `tes:aktif`
3. `npm run link` untuk membuat link kandidat percobaan
4. Jalankan bagian **M** di `uji-manual.md` — 43 butir, lewati M6/M14/M43

Empat butir yang paling ingin diketahui, dan tidak satu pun bisa dijawab typecheck:

- **M17** — diamkan layar instruksi tiga menit penuh, lalu tekan Mulai. Hitungan
  harus mulai dari **03:00**. Kalau sudah berkurang, menonton instruksi memakan
  waktu mengerjakan, dan itu kerusakan yang tidak boleh sampai ke kandidat.
- **M10 & M13** — gambar tidak terbuka tanpa izin, dan kunci jawaban tidak ikut
  terkirim ke browser.
- **M25** — jawaban atas bagian yang waktunya sudah lewat ditolak server.
- **M35** — IQ yang tampil sama persis dengan `cfit-norma.csv`.

Setelah uji coba selesai, pekerjaan berikutnya kembali ke tabel di bawah, mulai
nomor 1.

### Sisa yang belum selesai

| Urutan | Pekerjaan | Perkiraan | Menunggu HRD? |
|---|---|---|---|
| 1 | Kirim pembatalan jadwal interview (C2) | 0,5 hari | tidak |
| 2 | Halaman satu kandidat, dimajukan sejak lamaran masuk (A4) | 1 hari | tidak |
| 3 | Alasan tidak lolos + penanda cadangan di semua tahap (A5) | 1 hari | 🟡 daftar alasannya |
| 4 | Kirim tautan screening lewat email | 0,5 hari | tidak |
| 5 | Batas "sudah lama diam" yang bisa diatur HRD (A6c) | 0,5 hari | tidak |
| 6 | Batas kategori IQ CFIT ("rata-rata" dsb.) | 0,5 hari | 🟡 batasnya |
| 7 | Video CFIT: pindahkan penyimpanannya ke Supabase Storage | 1 hari | 🟡 ukuran videonya |

Nomor 1 paling mendesak menurut `rencana-pengembangan.md` C2: kemampuannya sudah
ada di `src/lib/kalender.ts`, tinggal disambungkan tombolnya, dan tanpa itu
kandidat datang ke interview yang sudah batal.

Nomor 6 baru muncul sesi ini: halaman hasil CFIT menampilkan angka IQ tanpa
sebutan tingkatan, karena batasnya belum diberikan HRD. Menyusunnya sendiri
berarti menerbitkan penilaian yang bukan milik siapa pun.

### Yang berhenti atau ditunda, beserta sebabnya

Semuanya **sengaja** ditinggalkan, bukan lupa. Yang perlu dibaca sebelum ada yang
mengerjakannya ulang atau menganggapnya kerusakan:

| Yang ditunda | Sebab berhentinya | Tercatat di |
|---|---|---|
| **Video instruksi CFIT** | Berkasnya belum ada — dan sebelum dipasang, penyimpanannya harus pindah ke Supabase Storage, kalau tidak bungkusan Vercel bisa melewati batas dan **seluruh aplikasi gagal terbit** | `TODO.md` "CFIT: video instruksi" · sisa nomor 7 |
| **Batas kategori IQ CFIT** | Batasnya belum diberikan HRD. Halaman hasil menampilkan angkanya tanpa sebutan tingkatan; menyusun sendiri berarti menerbitkan penilaian yang bukan milik siapa pun | sisa nomor 6 |
| **Penanda "cadangan" di tahap screening CV** | Cadangan sudah ada untuk screening WA dan setelah tes; menahan orang di tahap CV butuh kolomnya sendiri, dan daftar alasannya masih menunggu HRD | A5, sisa nomor 3 |
| **Batas "diam N hari"** | Masih tetapan di kode (7 hari). Yang bisa diatur HRD ada di A6c | sisa nomor 5 |
| **Kirim tautan screening lewat email** | Butuh satu nilai `JenisSurat` baru supaya kegagalannya ikut tercatat di daftar "belum terkirim" — sengaja tidak dikerjakan setengah-setengah. Sekarang tautannya disalin lalu dikirim HRD sendiri | sisa nomor 4 |
| **Kraepelin: panker/tianker/janker/hanker** | Definisinya berbeda antar sumber; memilih sendiri berarti menerbitkan angka yang belum tentu sesuai lembar kerja HRD. Masuk sebagai `v2` setelah HRD memberi definisinya | `README.md` |
| **DISC: dua kombinasi tanda** | Tidak tercakup 40 rumus penentuan profil, dan aturannya belum ada | `README.md` "Belum dikerjakan" |
| **PAPI: 40 dari 60 teks deskripsi** | Teksnya belum diberikan HRD. Rentang yang kosong dilaporkan apa adanya, bukan dipinjami teks lain | `README.md` |
| **Durasi DISC/Belbin/PAPI** | 15 / 15 / 25 menit masih asumsi; HRD memutuskan dibiarkan dulu (11 Agu 2026). Durasi Kraepelin dan CFIT **sudah** ditetapkan | `README.md` |
| **Dua belas berkas duplikat di `src/`** | Sudah masuk git (`e56254a`) dan belum diputuskan mau diapakan. Sementara ini `src/CLAUDE.md` ikut diperbarui tiap kali `CLAUDE.md` diperbarui | catatan di bawah |
| **Nama berkas CFIT lama di riwayat git** | `14 B E.jpg` beserta kunci jawabannya ada di commit `c6dd3e7`. Memindahkan berkasnya menghentikan penerbitannya, tapi **tidak bisa** menghapusnya dari riwayat lewat kode | catatan di bawah |

Yang **berhenti karena diganti**, bukan ditunda — jangan dikembalikan:

- **Perpindahan otomatis antar bagian CFIT.** Sempat jadi (jendela waktu tetap:
  bagian 2 selalu mulai di detik ke-180) lalu dibuang pada hari yang sama, karena
  tiap bagian ternyata punya video instruksinya sendiri. Kalau berpindah sendiri,
  video bagian berikutnya diputar sementara waktu mengerjakannya sudah berjalan.
  `jendelaBagianCfit()` dan `bagianPadaDetik()` ikut dihapus dari `src/lib/cfit.ts`.

### File paling relevan untuk melanjutkan

| File | Isinya |
|---|---|
| `src/lib/cfit.ts` | bagian CFIT: keadaannya & aturan memulainya — MURNI, dipakai layar DAN server |
| `src/lib/cfit-gambar.ts` · `cfit-video.ts` | pembaca gambar & video; catatan kenapa bukan di `public/` |
| `src/lib/scoring/cfit.ts` | engine CFIT v1 (jumlah benar → IQ) |
| `src/lib/tahap.ts` | `tahapRekrutmen()`, `tahapKandidat()`, `tahapLamaran()`, `tabMenunggu*()` — MURNI |
| `src/app/hrd/_ui/Modal.tsx` | jendela mengambang, dipakai dua panel di halaman lamaran |
| `src/lib/labels.ts` | `tahapLabel` — warna & urutan tiap tahap |
| `src/lib/screening.ts` | `periksaIsianKandidat()`, `keadaanScreening()` — MURNI |
| `src/lib/screening-link.ts` | tautan + jawaban: `terbitkanTautan()`, `daftarJawaban()`, `tinjauJawaban()` |
| `src/lib/whatsapp.ts` | `bacaNomor()`, `naskahScreeningWa()` — MURNI |
| `src/app/hrd/screening/jawaban/` | halaman peninjauan |
| `src/app/hrd/lamaran/LamaranList.tsx` | `PanelWa` + kolom Screening WA |
| `scripts/cek-tahap.ts` · `cek-screening.ts` · `cek-whatsapp.ts` | 105 + 102 + 43 pemeriksaan |
| `scripts/verify-cfit-scoring.ts` | 142 pemeriksaan, membaca ketiga berkas data CFIT |

### Keadaan pemeriksaan pada akhir sesi

```
typecheck              bersih
next build             sukses
verify:cfit           142 lolos, 0 gagal   (baru)
verify:disc                semua lolos
verify:belbin              semua lolos
verify:papi                semua lolos
verify:kraepelin        31 lolos, 0 gagal
verify:kraepelin-grid  116 lolos, 0 gagal
cek:tahap              105 lolos, 0 gagal
cek:screening          102 lolos, 0 gagal
cek:whatsapp            43 lolos, 0 gagal
cek:lowongan            36 lolos, 0 gagal
```

Seluruh `verify:*` dijalankan sesi ini, bukan hanya yang CFIT: `resolveScale()`
pada kontrak norma berubah bentuk, dan itu menyentuh semua engine.

### Yang perlu diingat

- **Belum diuji terhadap database.** Seluruh alur screening dan tab halaman
  lamaran belum pernah dijalankan sungguhan karena migrasinya belum masuk.
  Daftar ujinya bagian **K** dan **L** di `uji-manual.md` — pada bagian L,
  butir **L2** yang paling penting: jumlah seluruh tab harus sama dengan jumlah
  lamaran yang ditampilkan.
- **Vercel masih ketinggalan** dari database.
- **`public/CFIT/` sudah dipindah** ke `prisma/data/cfit/` dengan nama netral,
  dan sekarang dilayani lewat route yang memeriksa izin. Yang **tetap** jadi
  masalah: nama-nama lama beserta kunci jawabannya (`14 B E.jpg`) masih ada di
  riwayat git commit `c6dd3e7`, dan itu tidak bisa diperbaiki lewat kode.
- **CFIT belum diuji terhadap database** — daftar ujinya bagian **M** di
  `uji-manual.md`, dan ia yang paling panjang di berkas itu karena perpindahan
  antar bagian tidak bisa diuji lewat typecheck. Yang paling penting: **M10**
  (gambar tidak terbuka tanpa izin), **M13** (kunci jawaban tidak terkirim ke
  browser), **M17** (waktu TIDAK berjalan selagi di layar instruksi), dan **M25**
  (jawaban atas bagian yang sudah lewat ditolak server). Butir video (M6, M14,
  M43) dilewati dulu — videonya belum ada.
- **Dua belas berkas duplikat di `src/` sudah masuk git** di commit `e56254a`:
  - **`src/.env.example` sekarang ada di riwayat git**, dan berkas itu memuat
    password bawaan hasil seed.
  - **`src/.gitignore`** berlaku untuk seluruh isi `src/`. Sekarang tidak ada kode
    yang terabaikan olehnya, tapi pola apa pun yang ditambahkan ke berkas itu
    nanti akan menyembunyikan kode dari git **tanpa peringatan**.
  - Ada juga **`src/.env`** (bukan hanya contohnya) — tidak tercommit karena
    terabaikan, tapi berarti ada salinan kedua kredensial database di disk.
  - `src/CLAUDE.md` ikut diperbarui setiap kali `CLAUDE.md` diperbarui, supaya
    keduanya tidak menyimpang selama duplikatnya masih ada.
