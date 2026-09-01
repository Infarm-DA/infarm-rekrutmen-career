# TODO — daftar pekerjaan

Rencananya beserta alasannya ada di `rencana-pengembangan.md`. Yang di sini
hanya daftar periksa: apa yang selesai, apa yang berjalan, apa yang belum.

Penanda: ✅ selesai · 🔄 sedang berjalan · ⬜ belum dimulai · 🟡 menunggu HRD

Item yang selesai **tidak dihapus**, cukup ditandai — supaya jelas apa yang
sudah pernah dikerjakan dan tidak diusulkan ulang.

---

## Bagian A — Alur rekrutmen ujung ke ujung

Lima belas pekerjaan, ±20 hari, dikelompokkan jadi tujuh tahap. Urutannya di
`rencana-pengembangan.md` Bagian A (revisi 22 Agustus 2026); rancangan lamanya
ada di Lampiran A-lama pada berkas yang sama.

### Tahap 1. Pustaka naskah & form — ✅ selesai 22 Agu 2026

Nomor 1–4 pada tabel urutan. Naskah dan pertanyaan berhenti jadi satu form
tunggal; tiap lowongan memilih kombinasinya.

- ✅ Tabel `agreement_docs` — pustaka naskah, berversi per naskah (`akarId`)
- ✅ `screening_forms` jadi pustaka form, tanpa naskah. Jenisnya sempat berupa
  enum `LANJUTAN`/`KOMPETENSI`; sejak 24 Agu 2026 jadi tabel `screening_form_types`
  yang diisi HRD lewat layar, dan **daftarnya sekarang kosong**
- ✅ Migrasi data `20260822000000_pustaka_naskah_form` — naskah lama dipindahkan
  dengan **id yang sama**, jadi persetujuan yang sudah tercatat tetap menunjuk
  naskah yang benar
- ✅ `positions.naskah_id` + `position_screening_forms` — satu naskah, beberapa form
- ✅ Halaman kandidat: beberapa form dalam **satu** tautan, nomor pertanyaan menyeluruh
- ✅ Bentuk jawaban `TAUTAN` untuk portofolio (bukan unggah berkas — lihat Tahap 4)
- ✅ `/hrd/screening` jadi **Dokumen & Form**, dua sub-tab
- ✅ Penyunting naskah & paket form di `/hrd/lowongan`
- ✅ `cek:screening` diperluas (119 pemeriksaan)
- ✅ **Migrasinya dijalankan** — seluruhnya masuk 24 Agu 2026
- ⬜ **Diuji terhadap database** — belum pernah dijalankan ujung ke ujung
- 🟡 **Naskah perjanjian yang benar-benar dipakai** beserta judulnya — menghambat
- 🟡 Pertanyaan lanjutan & pertanyaan kompetensi per posisi — **tidak** menghambat;
  tempatnya sudah ada, pustakanya sengaja berangkat kosong

### Tahap 2. Progress rekrutmen — ✅ selesai 22 Agu 2026

Nomor 5 pada tabel urutan. Halaman Lamaran masuk jadi **Progress rekrutmen**,
tabnya disusun ulang, dan tombolnya dirapikan jadi satu tindakan utama per tab.

- ✅ Nama halaman & menu jadi **Progress rekrutmen**; alamatnya tetap
  `/hrd/lamaran` supaya tautan yang sudah disalin orang tidak putus
- ✅ **Lima belas tab** (rencana menyebut 13; baris ke-13 pada tabelnya memuat
  dua tab, dan Tunda disebut di prosanya — hitungannya di `CLAUDE.md`)
- ✅ `SETELAH_TES` dibuang, pecah jadi `PENJADWALAN` · `HASIL_INTERVIEW` ·
  `OFFERING` · `FORM_OFFERING` · `MENGUNDURKAN_DIRI`
- ✅ Tab 9 terisi **sendiri** begitu jadwal interview lewat — tidak ada tombol
  "tandai sudah interview". Batasnya AKHIR interview, bukan awalnya
- ✅ Penolakan penawaran **keluar** dari Tidak lolos; penarikan penawaran oleh
  perusahaan tetap di sana
- ✅ `TINDAKAN_TAB` & `MASSAL_TAB`: satu tab, satu tindakan utama. Tombol yang
  berbahaya di tempatnya dihilangkan (rinciannya di `CLAUDE.md`)
- ✅ Centangan massal hanya di tab yang punya tindakan massal
- ✅ Tiap tab membawa satu kalimat keterangan
- ✅ `cek:tahap` diperluas: 560 bentuk lamaran (dari 160), 124 pemeriksaan
- ⬜ **Belum diuji terhadap database** — daftar ujinya bagian **L** di
  `uji-manual.md`, sekarang 39 butir

### Tahap 3. Empat penyederhanaan alur — ✅ selesai 22 Agu 2026

Nomor 6, 7, 8, 9 pada tabel urutan.

- ✅ **Tandai lolos CV menanyakan lowongannya** (nomor 6) — jendela mengambang
  berisi jenjang jabatan + posisi, dua kotak yang menyaring satu daftar. Naskah,
  form, dan paket tes yang akan diterima ditampilkan sebelum tombolnya ditekan
- ✅ Ikutannya: `positionId` yang ditetapkan HRD **menang atas** ketikan
  `positionApplied` saat link tes dibuat
- ✅ **Kirim form screening massal lewat email** (nomor 7) di tab "Lolos CV".
  Naskah & form dibaca dari lowongan masing-masing; satu permintaan per kandidat,
  berurutan, yang gagal disebut namanya
- ✅ Nilai baru `JenisSurat.TAUTAN_SCREENING` supaya kegagalannya masuk ke
  "Surat belum terkirim". Kirim ulang memakai **tautan yang sama**, bukan tautan
  baru — tanda tangannya HMAC atas `tokenId` yang tersimpan, jadi bisa disusun
  ulang server (kuncinya dari env, bukan dari database)
- ✅ **Tinjauan jawaban jadi jendela mengambang** (nomor 8) di tab "Form masuk";
  halaman `/hrd/screening/jawaban` **dihapus**, lencananya pindah ke menu
  Progress rekrutmen. Pemetaannya jadi satu tempat: `src/lib/screening-tampil.ts`
- ✅ **Kirim link tes satu klik** (nomor 9) di tab "Siap kirim tes" — tesnya dari
  paket lowongan, tidak ditanyakan lagi. Boleh massal, karena tiap orang memakai
  paketnya sendiri
- ✅ **Migrasi `20260822120000_tautan_screening_surat` dijalankan** 24 Agu 2026
- ⬜ Belum diuji terhadap database

### Tahap 5a. Buka kembali sesi tes — ✅ selesai 24 Agu 2026

Nomor 10 pada tabel urutan. Dikerjakan lebih dulu dari nomor 12 karena
**penyimpanan berkas dilewati** atas keputusan 24 Agu 2026 — dan nomor 12 itu
yang menghalangi nomor 13 & 14.

- ✅ `src/lib/sesi-buka.ts` — aturannya, **murni**, diuji `npm run cek:sesi`
  (28 pemeriksaan)
- ✅ `bukaKembaliSesi()` + `ringkasBukaKembali()` di `sessions.ts`
- ✅ `POST …/sessions/[id]` aksi `REOPEN` + `GET` untuk keadaan jendelanya
- ✅ Tombol **"Buka kembali"** di tab Dikirim tes, dengan jendela mengambang
- ✅ **Tes yang sudah dikerjakan tetap tertutup**, dan disebutkan namanya
- ✅ Alasan **wajib** (min. 10 huruf), masuk `review_logs` apa adanya
- ✅ Tanggal mutlak, dibaca sebagai akhir hari WIB; tanggal yang tidak ada di
  kalender ditolak (`2026-02-31` tadinya digeser diam-diam jadi 3 Maret)
- ✅ `isAttemptFinished()` pindah ke `src/lib/attempt-status.ts` — modul daun,
  supaya komponen browser tidak ikut menyeret `node:crypto` dan menggagalkan
  `next build`
- ✅ Tanpa migrasi; `ReviewAction` tidak ditambah nilai baru
- ⬜ Belum diuji terhadap database

### Tahap 7. Memuat menurut tab — ✅ selesai 24 Agu 2026

Nomor 15 pada tabel urutan.

- ✅ Pemuatan dipecah **dua kueri**: kotak masuk dibatasi 300, yang sudah masuk
  corong dimuat berapa pun umurnya (jaring pengaman 1000)
- ✅ `SUDAH_MASUK_CORONG` sengaja **superset**, bukan `tahapLamaran()` yang
  diterjemahkan ke SQL — memuat berlebih tidak berbahaya, memuat kurang justru
  yang menghilangkan orang dari layar
- ✅ Cabang statusnya `notIn [NEW, IGNORED]`, bukan daftar `in`: nilai
  `ApplicationStatus` baru otomatis ikut termuat
- ✅ Keterangan di layar **membedakan** "email lama belum termuat" (abu, tidak
  ada yang menunggu) dari "jaring pengaman kena" (merah, ada yang bisa hilang)
- ✅ Syaratnya dikunci `cek:tahap` — dan pemeriksaannya langsung menemukan
  kebocoran `status = LINKED` tanpa relasi sesi
- ⬜ Belum diuji terhadap database

### Tahap 4, 5b, 6 — ⬜ belum dimulai

- ⬜ **(4) Penyimpanan berkas** — **dilewati** atas keputusan 24 Agu 2026.
  Ikutannya: A6d (CV bisa hilang) tetap berlaku, dan **(6) offering terkunci**
  karena kandidat perlu mengunggah dokumen bertanda tangan
- ⬜ **(5b)** Memindahkan panel jadwal/hasil/penawaran jadi jendela mengambang
  di halaman Progress — nomor 8, 11, 13 pada rencana. Panelnya sudah ada di
  halaman sesi, jadi ini pekerjaan **tampilan**; tempatnya `rencana-tampilan.md`
- ⬜ **(6) Offering** — bisa dikerjakan sebagian tanpa unggah berkas (Tolak &
  Ingin membicarakan dulu tidak membutuhkannya), tapi itu mengubah arti tab
  "Form offering" dan keputusannya milik HRD

**Seluruh Bagian A yang tidak terhalang sekarang selesai.** Yang tersisa
menunggu keputusan, bukan menunggu pengerjaan.

Catatan: tombol utama tab 8–12 sekarang **mengarah ke halaman sesi**, tempat
panel jadwal/hasil/penawaran/masuk-kerja memang sudah ada. Memindahkannya jadi
jendela mengambang di halaman Progress adalah nomor 8, 11, dan 13 — bukan
pekerjaan yang terlewat.

---

## Penyelarasan tampilan — 26 Agustus 2026

Rencananya di `rencana-tampilan.md`. Semuanya **penataan layar**: tidak ada
aturan, rumus, maupun tabel database yang berubah.

- ✅ **Tahap 3c** — pemetaan naskah + form + paket tes pindah dari halaman
  Lowongan ke tab **"Pemetaan lowongan"** di Dokumen & Form; yang lama dicabut
- ✅ **Tahap 0c** — `Tab.tsx`, bilah sub-tab bergaris bawah, dipakai bersama
- ✅ **Tahap 3a** — sub-tab Dokumen & Form disamakan
- ✅ **Tahap 4** — halaman Lowongan jadi kisi kartu + formulir "Buka lowongan
  baru" menetap di kanan; tabel tujuh kolom dibuang
- ✅ **Hapus lowongan** — tombolnya tidak lagi disembunyikan, dan tidak lagi
  menghapus seketika tanpa penegasan
- ✅ `PageHeader` menerima `lencana`
- 🔄 **Tahap 3b** — kepadatan tulisan; baru tab Pemetaan. `NaskahManager.tsx`
  dan `FormManager.tsx` (1.150 baris masing-masing) belum
- ⬜ **Tahap 0c** — `Cari.tsx`; bentuknya sudah ada di halaman Lowongan, belum
  diangkat jadi komponen
- ⬜ **Tahap 0b** — `lucide-react`; ditunda, ikon yang dibutuhkan sudah ada
- ⬜ **Tahap 1** — Progress rekrutmen: bilah tab bergaris bawah + kotak
  pencarian. **Untung terbesar berikutnya** — lima belas tab yang sekarang
  membungkus jadi tiga baris
- ⬜ **Tahap 2, 5, 6** — Kandidat, Test & norma, halaman kecil

Butir uji: **KL1–KL12** (halaman Lowongan) dan **KP4–KP4e** (pemetaan) di
`uji-manual.md`. **Belum satu pun dijalankan.**

---

## Bagian A-lama — pekerjaan menurut rancangan 19 Agustus

Ditandai selesai/belum apa adanya. Sebagian sudah digantikan Tahap 1–7 di atas;
yang tetap berlaku disebut di Lampiran A-lama pada `rencana-pengembangan.md`.

### A1. Lowongan rinci — ✅ selesai 20 Agu 2026

- ✅ Kolom jenjang jabatan, posisi, tanggal buka/tutup, jumlah dicari
- ✅ Tabel paket tes (`position_tests`), berurutan, dirujuk lewat kode test
- ✅ Aturan masa buka memakai WIB, bukan UTC — diuji `npm run cek:lowongan`
- ✅ Penyunting rincian di `/hrd/lowongan` — sejak 26 Agu 2026 hanya jenjang,
  posisi, masa buka, dan jumlah dicari; paket tesnya pindah ke Dokumen & Form
- ✅ Paket terisi otomatis saat link dibuat, menang atas tebakan riwayat
- ✅ Peringatan di layar kalau ada lowongan aktif yang belum dirinci
- 🟡 **HRD memecah daftar lowongan** jadi jenjang + posisi — tidak bisa otomatis
- ⬜ Aturan "kapan lowongan dianggap terisi" — `kuota` tersimpan tapi belum
  dipakai menutup apa pun. Aturannya belum ditetapkan HRD (lihat A6e)
- ⬜ Penandaan otomatis lamaran yang masuk ke lowongan tertutup — aturannya
  sudah ada (`statusLowongan()`), belum disambungkan ke halaman lamaran

### A2. Form screening lewat WhatsApp — ✅ selesai 20 Agu 2026

**Sisi HRD — ✅ selesai 20 Agu 2026**

- ✅ Halaman `/hrd/screening`: naskah perjanjian + pertanyaan, disusun lewat layar
  — **digantikan Tahap 1**: sekarang dua pustaka, dan lowongan yang memilih
- ✅ Berversi. Versi terbit dibekukan, tidak bisa disunting selamanya
- ✅ Draf paling banyak satu, disalin dari versi aktif
- ✅ Tujuh bentuk jawaban; empat isian baku tidak bisa dihapus
- ✅ Pemeriksaan penerbitan di layar DAN di server
- ✅ Tombol Pratinjau (pengganti sementara halaman kandidat)
- ✅ Riwayat versi + tombol "Pakai versi ini"
- 🟡 **Naskah perjanjian awal** yang benar-benar akan dipakai
- 🟡 **Daftar pertanyaan screening** beserta bentuk jawabannya

**Sisi kandidat — ✅ selesai 20 Agu 2026**

- ✅ Tabel `screening_submissions`: jawaban + jejak persetujuan (kapan, dari
  mana, sidik naskah yang disetujui) — 20 Agu 2026
- ✅ Token tautan screening, kuncinya diturunkan terpisah dari token sesi tes
- ✅ Halaman kandidat `/s/[token]`, di luar `middleware.ts` seperti `/t/**`
- ✅ Membuka tautan tidak mengubah apa pun; hanya tombol yang mengubah
- ✅ Sekali dijawab tidak bisa diubah; kiriman kedua ditolak, bukan menimpa
- ✅ Masa berlaku ditulis terang-terangan di layar, dalam WIB
- ✅ Pemeriksaan isian murni, dipakai layar DAN server (`cek:screening`)
- ✅ Endpoint penerbit tautan `POST /api/hrd/screening/tautan`
- ✅ **Tombol "buka WhatsApp" di sisi HRD** — nomor & naskah terisi sendiri,
  **HRD yang menekan kirim**. Di kartu lamaran, tombol "Kirim form screening"
- ✅ Pembacaan nomor untuk `wa.me`; nomor meragukan **tidak ditebak**, diuji
  `npm run cek:whatsapp`
- ✅ Naskah pesan bawaan yang bisa disunting HRD sebelum kirim
- ✅ Keadaan tautan terakhir tampil di kartu lamaran (kolom Screening WA)
- ✅ **Penampung jawaban yang masuk** — halaman `/hrd/screening/jawaban`, dengan
  keputusan LANJUT / CADANGAN / TIDAK_LOLOS beserta catatan dan jejaknya
- ✅ Lencana merah di menu berisi jumlah yang belum ditinjau
- ✅ Pilihan kandidat yang berbeda dari lowongan yang tercatat ditandai di layar
- ✅ Kirim tautan screening lewat **email** — selesai 22 Agu 2026, beserta
  `JenisSurat.TAUTAN_SCREENING`. Lihat Tahap 3 di atas
- ⬜ Belum pernah diuji terhadap database (migrasinya sudah masuk semua, 24 Agu 2026)

### A3. Sub-tab halaman lamaran — ✅ selesai 20 Agu 2026

- ✅ **Sebelas tab** mengikuti urutan proses, masing-masing membawa angka.
  Isinya dihitung `tahapLamaran()`, murni, diuji `npm run cek:tahap` —
  termasuk pemeriksaan bahwa 160 bentuk lamaran yang mungkin masing-masing
  jatuh ke **tepat satu** tab. **Jadi lima belas tab & 560 bentuk pada
  22 Agu 2026** — lihat Tahap 2 di atas
- ✅ **Status baru `LOLOS_CV`** + tombol "Tandai lolos CV" yang tidak mengirim
  apa pun
- ✅ Titik hijau menandai tab yang menunggu HRD (`tabMenungguHrd()`)
- ✅ Penanda "diam N hari", hanya di tab yang menunggu kandidat. Batas 7 hari
  masih tetapan di kode — menunggu A6c
- ✅ Tindakan massal: tandai lolos CV, tunda, tidak lolos (+ surat). Satu
  permintaan per lamaran, berurutan, dengan kemajuan dan nama yang gagal
- ✅ "Catat lamaran" & "Impor CSV Glints" jadi jendela mengambang
- ✅ Batas pemuatan (300) dan jumlah sesi tanpa lamaran **diumumkan di layar**,
  tidak didiamkan
- ⬜ **Penanda "cadangan" di tahap screening CV** — sudah ada untuk tahap
  screening WA dan setelah tes. Bagian A5, daftar alasannya menunggu HRD

### A4. Halaman satu kandidat — ⬜ belum dimulai

- ⬜ Dimajukan supaya ada sejak lamaran masuk, bukan setelah link dibuat

### A5. Alasan tidak lolos di semua tahap — 🔄 sebagian sudah ada

- ✅ Tahap screening CV: tujuh alasan siap pilih di `/hrd/lamaran` (sudah ada
  sebelum sesi ini)
- ✅ Setelah tes: alasan **wajib** untuk keputusan menolak (`setHiringDecision()`)
- ✅ Tahap screening WhatsApp — catatan bebas pada keputusan LANJUT / CADANGAN /
  TIDAK_LOLOS (20 Agu 2026). Daftar alasan siap-pilih untuk tahap ini masih
  menunggu HRD; sampai itu ada, catatannya teks bebas — menyusun daftarnya
  sendiri berarti mengarang data rekrutmen
- ⬜ Tahap interview, penawaran, masuk kerja
- ⬜ Penanda "cadangan" yang jelas terpisah dari "ditolak"
- 🟡 **Daftar alasan tiap tahap** dari HRD

### A6. Enam kekurangan lain

- 🔄 **a.** Nomor telepon tidak selalu terbaca — tiga lapis penanganan.
  Lapis 1 (baca dari email) sudah ada sejak dulu; **lapis 3 sebagiannya masuk
  20 Agu 2026**: nomor yang meragukan mematikan tombol WhatsApp beserta
  alasannya, dan tautannya tetap bisa disalin. Yang belum: HRD mengetik/
  memperbaiki nomor dari layar, dan pengiriman lewat email dari aplikasi
- ⬜ **b.** Kandidat ganda (`Candidate.email` belum unik)
- ⬜ **c.** Penanda berapa lama satu lamaran tertahan
- ⬜ **d.** **Simpan berkas CV** — sekarang hanya diambil dari IMAP saat diunduh,
  jadi CV ikut hilang kalau email lamaran dihapus dari webmail
- ⬜ **e.** Kapan lowongan dianggap selesai/terisi
- ✅ **f.** Tahap baru di corong rekrutmen — **selesai 20 Agu 2026**. Fungsi baru
  `tahapKandidat()` menambah enam tahap sebelum sesi tes: menunggu persetujuan,
  menunggu tinjauan, lolos screening, cadangan, gugur setelah screening, dan
  tautan kedaluwarsa. Plus `tahapMenungguHrd()` yang memisahkan tahap yang
  bolanya di tangan HRD dari yang menunggu kandidat

---

## Bagian B — Rekrutmen massal ±100 undangan

- ✅ Daftar surat gagal terkirim + tombol kirim ulang (`/hrd/surat`,
  `src/lib/pengiriman.ts`) — sudah ada sebelum sesi ini
- ⬜ Penanda "belum dibuka" — undangan yang masuk folder spam tidak ketahuan
- 🟡 Pasang **DMARC** di hosting — bukan pekerjaan kode
- 🟡 Tanya **batas kirim** ke Niagahoster — bukan pekerjaan kode
- ✅ ~~Konfirmasi kesediaan kandidat lewat email~~ — **tergantikan** form
  screening WhatsApp (A2). Mekanismenya sama, salurannya lebih terbaca

---

## Bagian C1 — Perbaikan keadaan sekarang

- 🟡 **Angka psikometri yang masih kosong** — paling menentukan. Selama belum
  ada, hasil tes tidak lengkap
- 🟡 **130 soal Kraepelin yang asli** — yang dipakai sekarang masih angka acak
  berbenih tetap, bukan lembar resmi Infarm
- 🟡 Jawaban psikolog: kenapa kelebihan pindah dihitung **benar** pada tes manual
- ⬜ Jalankan daftar uji manual (`uji-manual.md`)
- ⬜ Ganti password semua akun HRD
- ⬜ Pembatas percobaan login
- ⬜ Pemantau error
- ⬜ Penyapu sesi terbengkalai

---

## Bagian C2 — Undangan interview & kalender

- ⬜ **Kirim pembatalan jadwal** — 0,5 hari. Kemampuannya **sudah ada** di
  `src/lib/kalender.ts` (`dibatalkan` → `METHOD:CANCEL`), tetapi belum ada satu
  pun tempat di aplikasi yang memanggilnya. Tinggal disambungkan tombolnya.
  **Paling mendesak**: tanpa ini kandidat datang ke interview yang sudah batal
- ⬜ Jawaban Ya/Tidak masuk ke aplikasi — 1 hari
- ⬜ Peringatan bentrok jadwal — 0,5 hari
- ⬜ Tautan rapat tetap per pewawancara — 0,5 hari
- ⬜ **Tautan pewawancara: baca hasil tes tanpa login + tulis hasil interview** —
  rancangannya utuh di `rencana-tautan-pewawancara.md`, **masih dibahas**, jangan
  dikerjakan sebelum empat pertanyaan di bagian akhirnya terjawab. Ini juga yang
  akhirnya membuat tab **Hasil interview** punya jendelanya sendiri

---

## Memasukkan kandidat yang diproses di luar aplikasi

- ✅ **Masuk langsung di tahap tertentu** — selesai 31 Agu 2026. Tiga pilihan di
  tab "Ketik manual": Belum screening · Lolos CV · **Psikotes**. Aturannya
  `src/lib/masuk-tahap.ts`, diuji `npm run cek:masuk` (41 pemeriksaan)
- ⬜ **Masuk di tahap interview / offering** — menuntut sesi tes bisa berdiri
  **tanpa tes sama sekali**, karena seluruh tahap sesudah psikotes menempel pada
  sesi. Menyentuh `tahap.ts`, fungsi paling banyak diuji di aplikasi ini.
  Keputusan HRD 31 Agu 2026: **tunggu sampai ada kandidat yang benar-benar
  membutuhkannya.** Kalau dikerjakan, pilihannya ditambah di `masuk-tahap.ts` —
  bukan di daftar kedua
- ✅ **Lowongan hanya lahir di halaman Lowongan** — selesai 31 Agu 2026.
  `pastikanPosisi()` (upsert) diganti `cocokkanPosisi()` (cocok saja) di keempat
  jalurnya
- ✅ **Nama lowongan dihitung dari jenjang + posisi** — selesai 31 Agu 2026.
  `namaLowongan()` di `src/lib/lowongan.ts`, diuji `npm run cek:lowongan`
- ⬜ **Membereskan lamaran yang "belum dipetakan"** — sekarang keadaan itu jadi
  biasa, bukan langka: subjek email yang tidak cocok masuk tanpa lowongan. Kolom
  posisinya sudah menandainya, dan HRD memetakannya saat menandai lolos CV. Yang
  belum ada: **cara memetakan beberapa sekaligus** dari halaman Lowongan, di
  daftar "belum dipetakan" yang memang sudah tampil di sana
- ⬜ **Memperbaiki nomor WA setelah orangnya lewat dari tahap lolos CV** — masih
  belum ada, dan sekarang jadi lebih terasa: formulir ini bisa menyimpan nomor
  saat memasukkan orangnya, tapi kalau nomornya keliru dan orangnya sudah di tab
  Psikotes, tidak ada layar yang bisa membetulkannya

---

## Muncul dari sesi 20 Agustus 2026

- ✅ **`public/CFIT/` dipindahkan keluar dari `public/`** (21 Agu 2026) — kini
  `prisma/data/cfit/01.jpg`…`50.jpg`, nama netral tanpa kunci jawaban, dilayani
  lewat route yang memeriksa token. Yang **tidak** bisa diperbaiki: nama-nama
  lama tetap ada di riwayat git (commit `c6dd3e7`)
- ✅ **Pernyataan basi di CLAUDE.md diperbaiki** (20 Agu 2026) — berkas itu
  menyebut "tidak ada pengiriman email", padahal aplikasi memang mengirim lewat
  nodemailer. Yang benar: aplikasi tidak pernah mengirim WhatsApp, dan link tes
  hanya lewat email
- ⬜ Sambungkan `statusLowongan()` ke halaman lamaran, supaya lamaran untuk
  lowongan tertutup ditandai sendiri (bagian dari A1 yang belum tersambung)
- ⬜ Putuskan apakah Ketelitian Kraepelin menampilkan "—" alih-alih 7 ketika nol
  soal dijawab
- ⬜ Migrasi melepas `@unique` pada `TestDefinition.code`, supaya kebijakan
  "bank soal berversi" benar-benar bisa dijalankan
- ⬜ **Jalankan tiga migrasi yang menunggu** (`npx prisma migrate deploy`).
  Sampai itu dilakukan, `/s/[token]` pasti gagal — tabelnya belum ada, dan
  typecheck maupun build tidak menangkapnya
- ⬜ Putuskan nasib **dua belas berkas duplikat di `src/`** (`src/CLAUDE.md`,
  `src/package.json`, `src/.env.example`, dst.) — isinya identik dengan yang di
  root, dan **sudah ikut masuk git** di commit `e56254a`. Dua akibatnya:
  `src/.env.example` beserta password bawaan seed kini ada di riwayat, dan
  `src/.gitignore` berlaku untuk seluruh isi `src/` — pola yang ditambahkan ke
  sana nanti akan menyembunyikan kode dari git tanpa peringatan

## Muncul dari sesi 21 Agustus 2026

### CFIT — ✅ selesai 21 Agu 2026

- ✅ Gambar soal keluar dari `public/`, dilayani route ber-otentikasi
- ✅ Kunci jawaban jadi berkas data (`cfit-kunci.csv`), termasuk kunci ganda
- ✅ Empat bagian dengan waktunya masing-masing (3 / 4 / 3 / 2,5 menit)
- ✅ Layar instruksi + video per bagian, **tanpa perpindahan otomatis**
- ✅ Batas bagian dicatat server (`attempt_sections`), memulai bagian idempoten
- ✅ Route jawaban menolak bagian yang belum dimulai maupun yang sudah lewat
- ✅ Tabel konversi jumlah benar → IQ, kedua ujungnya berupa batas
- ✅ Engine + registry + runner + halaman hasil + `verify:cfit` (142 pemeriksaan)
- ✅ Migrasi `20260821000000_cfit` + `20260821120000_bagian_dimulai`
- ✅ Layar "Mulai" menyebut 12,5 menit dan pecahan tiap bagian, **bukan** batas
  luar 45 menit — angka itu akan membuat kandidat mengatur tempo untuk waktu yang
  tidak pernah ia punya

### CFIT: video instruksi — ⬜ belum, TIDAK menghalangi uji coba

Uji coba CFIT bisa jalan sekarang tanpa video: layar instruksi tiap bagian tetap
muncul, tetap menunggu tombol "Mulai bagian ini" ditekan, dan tetap menahan waktu
— hanya tanpa videonya. Yang tampil di tempat videonya sebuah keterangan.

- ⬜ **Pindahkan penyimpanan video ke Supabase Storage** sebelum videonya dipasang.
  Cara yang ada sekarang (berkas ikut dibungkus ke fungsi Vercel) sengaja dibuat
  untuk berkas kecil seperti gambar soal, dan **tidak** cocok untuk video:
  - Bungkusan fungsi Vercel dibatasi (~250 MB paket Hobby). Kalau terlampaui, yang
    gagal bukan videonya saja — **seluruh aplikasi gagal terbit**
  - Berkas besar masuk **riwayat git selamanya**, masalah yang sama dengan
    `public/CFIT` yang tidak bisa diperbaiki lewat kode
  - Tidak ada penyimpanan sementara (`no-store`), jadi tiap kandidat mengunduh
    ulang tiap video: 100 kandidat × 4 video × 30 MB = 12 GB lalu lintas
  - Fungsi Vercel punya batas umur (±10 detik paket Hobby). Video besar ke kandidat
    yang koneksinya lambat bisa terputus di tengah, dan yang terlihat kandidat
    adalah video yang rusak
  - Mengganti video menuntut deploy ulang, bukan sekadar unggah
- ⬜ Alamatnya diterbitkan **berjangka** (mis. 15 menit) oleh server, hanya untuk
  kandidat yang tokennya sah — supaya tidak bisa disebar dan tidak bisa ditebak.
  Butuh env baru: kunci `service_role` Supabase
- 🟡 **Kalau HRD ingin videonya di YouTube**, itu perlu dibicarakan lebih dulu.
  Supabase Storage **tidak menambah satu pihak pun** yang tahu tentang pelamar —
  Supabase sudah memegang nama, email, CV, dan jawaban tesnya. YouTube menambah
  Google, beserta alamat halaman tes yang memuat tanda tangan sesi kandidat
- ⬜ Kalau videonya ternyata **di bawah 10 MB per bagian**, cara yang sekarang
  sudah cukup dan tidak perlu diubah apa pun. Tanyakan perkiraan ukurannya dulu
  sebelum mengerjakan butir-butir di atas

### CFIT: uji coba — 🔄 sasaran sekarang

Seluruh modul CFIT belum pernah menyentuh database. Ini yang dikerjakan berikutnya,
**tanpa menunggu videonya**.

- ⬜ `npx prisma migrate deploy` (tujuh migrasi menunggu)
- ⬜ `npm run db:seed` → `import:cfit` → `import:cfit-norma`
- ⬜ `npm run tes:aktif -- --kode CFIT` — sebelum ini, tesnya tidak bisa dikirim
  ke siapa pun, termasuk lewat API langsung
- ⬜ `npm run link` lalu jalankan bagian **M** di `uji-manual.md` (43 butir,
  lewati M6/M14/M43 yang menyangkut video)
- ⬜ Laporkan hasilnya sebelum CFIT dipakai kandidat sungguhan

### CFIT: yang menunggu HRD

- 🟡 **Batas kategori IQ** — belum diberikan. Halaman hasil menampilkan angkanya
  tanpa sebutan tingkatan ("rata-rata" dan sejenisnya). Menyusunnya sendiri berarti
  menerbitkan penilaian yang bukan milik siapa pun
- 🟡 **Perkiraan ukuran & panjang video instruksi** — menentukan apakah penyimpanan
  perlu dipindah ke Supabase Storage atau cara yang sekarang sudah cukup
