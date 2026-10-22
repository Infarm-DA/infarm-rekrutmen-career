# TODO — daftar pekerjaan

Rencananya beserta alasannya ada di `rencana-pengembangan.md`. Yang di sini
hanya daftar periksa: apa yang selesai, apa yang berjalan, apa yang belum.

Penanda: ✅ selesai · 🔄 sedang berjalan · ⬜ belum dimulai · 🟡 menunggu HRD

Item yang selesai **tidak dihapus**, cukup ditandai — supaya jelas apa yang
sudah pernah dikerjakan dan tidak diusulkan ulang.

> **USANG sejak 22 Oktober 2026 — tidak diperbarui untuk pekerjaan Oktober.**
> Daftar ini berhenti di 15–20 Oktober. Yang dikerjakan sesudahnya (Tahap 1–6,
> Revisi A/B, H1–H7e, F1–F2) dan statusnya ada di
> `audit-rencana-2026-10-22.md` (bagian 2 & 6) dan `rencana/daftar-audit.md`;
> yang MASIH terbuka di `peta-dampak.md` "Keadaan sekarang". Butir lama di
> bawah dibiarkan sebagai riwayat.

**Diselaraskan 15 Oktober 2026.** Pekerjaan terbaru ada di bagian "Mode
pencatatan" dan "Yang muncul dari sesi September" di ekor berkas.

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
  dua tab, dan Tunda disebut di prosanya — hitungannya di `CLAUDE.md`).
  **Sejak 29 Agu 2026 tinggal SEBELAS** — delapan tab perjalanan + Cadangan,
  Mengundurkan diri, Tidak lolos (commit `bf2cf22`, `7222216`); daftar yang
  berlaku ada di `tabLamaranLabel`, `src/lib/labels.ts`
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
- ✅ **DMARC dipasang** 16 Sep 2026, diuji PASS. SPF, DKIM, dan DMARC sekarang
  lulus ketiganya
- ✅ **Batas kirim terjawab** 16 Sep 2026 — cPanel Cloud Standard:
  **2.400/hari, 200/jam, maksimal 20 penerima per pesan**, gabungan SMTP + PHP
  dan bukan per mailbox. Dugaan terburuk ("sebagian hosting cuma 200/hari")
  tidak berlaku, jadi tidak ada bentuk pekerjaan yang perlu diubah. Pantangan
  20 penerima dicatat di `CLAUDE.md`
- ⬜ **Lepas blokir IP kantor** di firewall Niagahoster — satu-satunya sisa dari
  butir hosting. Hanya menyulitkan pengujian kirim dari komputer pengembang;
  pengiriman ke kandidat lewat Vercel tidak terpengaruh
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
- ✅ **Dua belas berkas duplikat di `src/` DIBUANG** (16 Sep 2026). Isinya sempat
  identik dengan yang di akar, lalu membeku sekitar 21 Agustus — `src/package.json`
  kehilangan 22 skrip, dan `src/next.config.mjs` kehilangan baris yang membuat
  gambar soal CFIT ikut terbit. Dibuktikan aman lebih dulu: `src/` tidak punya
  `prisma/` maupun `public/`, tidak ada satu pun yang merujuknya, dan setelah
  dibuang `typecheck`, `next build` (122 gambar CFIT ikut terbungkus), `cek:akun`,
  `verify:cfit`, serta `cek:tahap` semuanya jalan. Rinciannya di `STATUS.md`.
  **Riwayat gitnya tetap**: `src/.env.example` beserta password bawaan seed masih
  ada di commit `e56254a`, dan itu tidak bisa diperbaiki lewat kode — yang
  menutup akibatnya `npm run cek:akun`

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
- ✅ Layar "Mulai" sempat menyebut 12,5 menit dan pecahan tiap bagian, **bukan**
  batas luar 45 menit — angka itu akan membuat kandidat mengatur tempo untuk
  waktu yang tidak pernah ia punya. **Sejak 14 September 2026 angkanya tidak
  disebut sama sekali** di layar kandidat; yang tetap dikatakan cuma CARA
  waktunya berjalan

### CFIT: video instruksi — ✅ selesai 14 September 2026

Dikerjakan persis seperti syarat yang dulu tercatat di sini: penyimpanannya
**pindah ke Supabase Storage** lebih dulu, baru videonya dipasang.

- ✅ Bucket **privat** `video-instruksi`, nama berkas tetap — `cfit/pembuka.mp4`,
  `cfit/bagian-1.mp4` … `bagian-4.mp4`, `kraepelin/petunjuk.mp4`
- ✅ HRD mengunggah lewat dashboard Supabase; tanpa importer, tanpa kolom
  database, tanpa deploy ulang
- ✅ Route video **mengarahkan (307)** ke tautan tertanda Supabase yang berlaku
  3 jam dan dibuat baru tiap diminta — tidak ada byte video yang lewat Vercel
- ✅ Kunci dari URL dicocokkan ke daftar tertutup, dan video hanya untuk test
  pemiliknya (bercabang pada metode scoring, bukan jenis test)
- ✅ Kegagalan apa pun = tanpa video, bukan error: env kosong, bucket belum
  dibuat, Supabase lambat (batas tunggu 5 detik). Halaman tes tetap terbuka
- ✅ Aturannya `src/lib/video-instruksi.ts` (murni, `npm run cek:video`);
  penghubungnya `src/lib/video-storage.ts` (server saja, REST lewat `fetch`)
- ✅ `npm run periksa:video` membaca bucket sungguhan — kunci, nama berkas,
  tautan
- ✅ Env `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, **tidak** divalidasi saat
  boot: satu env yang belum diisi tidak boleh mematikan halaman tes
- ⬜ **Belum diuji dari layar kandidat** terhadap video yang sungguhan diunggah

Yang **tidak** jadi dipakai: menanam video dari YouTube. Supabase tidak menambah
satu pihak pun yang tahu tentang pelamar — ia sudah memegang nama, email, CV,
dan jawaban tesnya. Kalau HRD suatu hari meminta YouTube, itu dibicarakan dulu.

Cara lama (berkas di `prisma/data/cfit-video/`, dikirim utuh lewat route)
ditinggalkan: tidak sanggup memikul video ±60 MB. Kolom `video` di
`cfit-bagian.csv` beserta `cfit-video.ts` **tidak dibaca lagi** oleh layar
maupun route; importer masih memeriksanya, jadi biarkan kosong.

### CFIT: uji coba — ⬜ masih belum dijalankan

Seluruh modul CFIT **belum pernah menyentuh database**. Ini tetap berlaku per
16 September 2026, dan sekarang yang belum teruji bertambah: kategori IQ,
kunci ganda bagian 2, tombol "Kirim jawaban" di bagian terakhir, dan videonya.

- ⬜ `npx prisma migrate deploy` — periksa dulu dengan `npx prisma migrate status`
- ⬜ `npm run db:seed` → `import:cfit` → `import:cfit-norma`
- ⬜ `npm run cfit:jumlah-jawaban -- --tulis` kalau definisinya sudah ada
- ⬜ `npm run tes:aktif -- --kode CFIT` — sebelum ini, tesnya tidak bisa dikirim
  ke siapa pun, termasuk lewat API langsung
- ⬜ `npm run periksa:video` — memastikan keenam videonya benar-benar ada
- ⬜ `npm run link` lalu jalankan bagian **M** di `uji-manual.md`. Butir video
  (M6, M14, M43) **sekarang sudah bisa diuji**, tidak lagi dilewati
- ⬜ Laporkan hasilnya sebelum CFIT dipakai kandidat sungguhan

### CFIT: yang menunggu HRD — ✅ keduanya sudah dijawab

- ✅ **Batas kategori IQ** — diberikan 14 September 2026: ambang **90** ditulis
  di sebelah angkanya (`80/90`), delapan kategori dari `≥170 Genius` sampai
  `<70 Mentally Defective`, plus empat "Catatan Penting untuk Pembaca Hasil".
  Isinya berkas data `prisma/data/cfit-kategori.json`, dibaca
  `src/lib/cfit-kategori.ts` (murni, diuji `npm run cek:hasil`). Berlaku juga
  untuk hasil lama tanpa hitung ulang
- ✅ **Ukuran & panjang video** — terjawab lewat keputusannya sendiri: videonya
  sampai ±60 MB, jadi penyimpanannya memang harus pindah ke Supabase Storage

---

## September 2026 — pekerjaan yang masuk sesudah Bagian A

Dikelompokkan menurut apa yang dijawabnya, bukan menurut tanggal. Riwayat per
tanggalnya di `CHANGELOG.md`.

### Hasil tes dibaca orang di luar HRD — ✅ selesai 4 Sep 2026

- ✅ **Jalur otentikasi keempat**: halaman `/u/[token]`, tanpa login, di luar
  `middleware.ts`. Menggantikan tangkapan layar yang dikirim lewat chat
- ✅ **Bertahap dan kumulatif** — dipenuhi dengan TIDAK membekukan isinya:
  hasil dibaca terkini setiap kali halamannya dibuka, satu tautan per orang per
  kandidat, dikirim berkali-kali
- ✅ Penerimanya **dipilih dari daftar** (`position_users`), melekat pada
  lowongan — tidak diketik tiap kali
- ✅ Panelnya **di dalam** jendela "Tinjau hasil", bukan tombol tersendiri di
  baris tabel: mengirim hasil diputuskan sesudah membacanya
- ✅ Form kandidat **tidak ikut**, dan saringannya di kueri — bukan di tampilan
- ✅ `JenisSurat.HASIL_KE_USER` supaya kegagalannya masuk "Surat belum terkirim"
- ✅ Aturannya `src/lib/hasil-user.ts`, murni, diuji `npm run cek:hasil-user`
- ✅ Migrasi `20260904120000_tautan_hasil_user`
- ⬜ Belum diuji terhadap database
- ⬜ **Form penilaian interview di tautan yang sama** — rancangannya di
  `rencana-tautan-pewawancara.md`; empat pertanyaan di sana masih menunggu HRD
- ✅ **Kirim hasil untuk BEBERAPA KANDIDAT sekaligus** — diputuskan **dan
  dikerjakan** 16 Sep 2026. Bentuknya ditetapkan HRD:

  | Yang diputuskan | Isinya |
  |---|---|
  | Bunyi suratnya | **satu surat per kandidat**, seperti sekarang — bukan satu surat berisi beberapa kandidat |
  | Lingkupnya | **dikunci satu lowongan** — tombolnya mati kalau yang tercentang berasal dari lowongan berbeda |
  | Yang sudah pernah dikirim | **dilewati**, dasarnya `bagianBaru()` — bukan sekadar "pernah dikirim", jadi yang ujian tulisnya baru masuk tetap ikut |

  Tempatnya tab **Psikotes** di Progress rekrutmen, memakai saringan posisi yang
  sudah ada. Satu permintaan per kandidat, berurutan, dengan kemajuan `7/12`;
  yang belum ada hasilnya dilewati **beserta namanya** (`bolehKirimHasil()`
  sudah mengembalikan alasannya). Penegasan sebelum kirim menyebut lowongan,
  nama user + alamatnya, dan nama kandidatnya.

  **Tanpa migrasi.** Yang mengirim tetap `POST …/sessions/[id]/kirim-hasil`
  yang sudah ada, dipanggil sekali per kandidat.

  **Satu route baru, dan ia HANYA MEMBACA:** `POST /api/hrd/hasil-massal`
  menyusun ringkasan "siapa dikirimi, siapa dilewati". Perkiraan awal menyebut
  "tanpa route baru" dan itu **meleset** — jawabannya menuntut perbandingan
  `lastSentAt` dengan `calculatedAt`/`agreedAt`, dua kolom database yang tidak
  pernah dikirim ke layar, jadi tidak bisa dihitung di browser.

  Aturannya murni di `hasil-user.ts` — `satuLowonganSaja()`,
  `rencanaKirimMassal()`, dan `bagianSudahSampai()` — dipakai **layar dan
  server**, dan `hasil-link.ts` ikut memakai yang ketiga supaya tidak ada dua
  perhitungan "apa yang sudah sampai". `cek:hasil-user` naik **41 → 73
  pemeriksaan**. Butir ujinya bagian **LH** di `uji-manual.md` (18 butir).

  Dua hal yang ditulis di kode saat mengerjakannya, karena keduanya
  bertentangan dengan catatan yang sudah ada dan akan ditanyakan orang:

  - **Tab Psikotes sengaja TIDAK punya tindakan massal** ("meninjau borongan
    bukan meninjau"). Larangan itu soal **memutuskan nasib orang** tanpa membaca
    hasilnya; mengirim hasil bukan keputusan atas nasib siapa pun — yang
    membacanya justru user departemen.
  - **Panelnya ditaruh di dalam jendela "Tinjau hasil"** karena mengirim hasil
    diputuskan sesudah membacanya. Jalur massal memang melewati itu, dan
    itulah yang ditukar dengan kecepatan. Keputusan HRD, 16 Sep 2026.

  Batas kirim hosting **bukan penghalang**: 14 kandidat × 3 user = 42 surat,
  sekitar 21% jatah satu jam (200). Lihat "Jebakan yang sudah ditemukan" di
  `CLAUDE.md`.

### Layar kandidat: yang dilihat & yang tidak — ✅ selesai 4–14 Sep 2026

- ✅ **Nama tes disamarkan** — Tes A/B/C, Tes Kerja A/B. "Kunci jawaban PAPI
  Kostick" benar-benar beredar. Aturannya `src/lib/nama-tes.ts`, diuji
  `npm run cek:profil`. Layar HRD menyebut keduanya
- ✅ **Seluruh angka waktu dibuang** dari layar kandidat, termasuk hitungan
  mundur (14 Sep). Waktunya tetap berjalan dan tetap dijaga server
- ✅ **Formulir data diri** terisi sendiri; email & nomor yang dibetulkan
  kandidat **menang** atas yang diketik HRD, posisi tidak bisa diubah
- ✅ Pendidikan terakhir jadi dropdown, bukan ketikan bebas
- ✅ Panel "Informasi Penting Pelaksanaan Psikotest" di halaman pembuka (15 Sep)

### Simulasi psikotes untuk HRD — ✅ selesai 7–14 Sep 2026

- ✅ Halaman `/hrd/simulasi` — **sesi sungguhan**, bukan halaman tiruan. Tidak
  ada satu baris pun kode pengerjaan kandidat yang ditulis khusus untuk ini
- ✅ **Dua mode**: `SAMA_PERSIS` (bawaan) dan `REKAM_VIDEO`. Modenya **tidak**
  disimpan sebagai kolom — dibaca dari batas waktu attempt, jadi tanpa migrasi
- ✅ Bank soal contoh `CFIT_CONTOH`, tanpa kunci jawaban, `isActive` dipaksa
  `false` selamanya
- ✅ Hasilnya **tidak dihitung sama sekali** — skor ipsatif dari lima blok adalah
  angka yang tampak sah padahal bukan milik siapa pun
- ✅ Kolom `TestSession.simulasi`; setiap tempat yang membaca sesi sebagai calon
  karyawan menyaringnya
- ✅ Aturannya `src/lib/simulasi-soal.ts`, diuji `npm run cek:simulasi`
- ✅ Migrasi `20260907120000_sesi_simulasi`
- ⬜ Belum diuji terhadap database, dan **belum punya butir uji di
  `uji-manual.md`**

### Membetulkan salah ketik — ✅ selesai 7 Sep 2026

Menjawab kejadian sungguhan: undangan tes berangkat ke alamat salah ketik yang
**domainnya benar**, jadi tercatat "terkirim" dan tidak pernah muncul di daftar
surat gagal.

- ✅ Kotak **"Periksa lagi"** di kaki formulir Input lamaran
- ✅ **"Ubah data"** di jendela Rincian lamaran — `src/lib/lamaran-sunting.ts`,
  murni, diuji `npm run cek:masuk`. Nilai lama ikut tercatat di `review_logs`
- ✅ **"Kirim ulang undangan"** memakai link yang sama, alamatnya dibaca ulang
- ✅ **"Sesuaikan tes"** untuk lowongan yang keliru dipetakan setelah link dibuat
- ✅ **Link kandidat bisa ditampilkan ulang** (`rebuildCandidateLink()`), dengan
  dua syarat: setiap pembukaan dicatat, dan harus ada yang menekan tombolnya
- ✅ **Penegasan sebelum surat berangkat** (8 Sep) — menyebut surat apa, ke
  siapa, ke alamat mana
- ⬜ **Memperbaiki nomor WA setelah orangnya lewat dari tahap lolos CV** — belum

### Kraepelin: formula v3 & aturan kotak v2 — ✅ selesai 8–14 Sep 2026

- ✅ **v3**: pembanding PINDAH mengikuti **lamanya pengerjaan**, bukan lamanya
  tes — `ceil(waktu ÷ tempo) − 1`, dibatasi 31. Kandidat yang menghabiskan
  seluruh bank soal lebih cepat berhenti dihukum atas aba-aba yang tidak pernah
  berbunyi. Rumus koreksinya sendiri **tidak berubah** dari v2
- ✅ **Tiga angka soal**, bukan dua: dicapai − pindah = terjawab. Soal di atas
  yang dicapai tidak dihitung apa-apa
- ✅ Lamanya pengerjaan + rumusnya **ditulis apa adanya** di kartu hasil
- ✅ **Aturan kotak v2**: angka 0 boleh muncul, dua garis bawah tidak pernah
  bersebelahan atas-bawah/kiri-kanan. Versinya ditandai **tanda benih** (negatif
  = v2), jadi attempt lama tetap disusun ulang dengan v1 — tanpa migrasi
- ✅ **Tidak bisa kembali ke soal sebelumnya** (14 Sep), dua lapis: layar dan
  server (409 `JAWABAN_TERKUNCI`)
- ✅ **Interpretasi 49 kombinasi** Ketelitian × Kecepatan (15 Sep), berkas data
  `prisma/data/kraepelin-interpretasi.json`
- ✅ Aba-aba "pindah" tidak terpotong lagi saat kandidat menjawab (15 Sep)
- 🟡 **Norma belum dicocokkan ulang** ke aturan kotak v2
- ✅ **Kejanggalan naskah interpretasi — beres 17 Sep 2026.** HRD mengirim
  naskah pengganti seluruhnya: "performa lemah pada kedua aspek" tidak lagi
  muncul pada kombinasi berjudul "Profil Unggul" (11 kombinasi → 0), dan
  rentang di Profil umum sekarang sama dengan norma aplikasi (≥ 98, ≤ 59, ≥ 11).
  Disalin lewat program dari `.docx`, 285/285 potongan cocok dengan PDF-nya.
  `cek:hasil` 59 → 65 pemeriksaan, termasuk pengunci kedua kejanggalan itu
- ⬜ **Tampilkan bagian 4 & 5 naskah baru** (ringkasan sembilan pola, empat hal
  yang perlu dihindari) — sudah tersimpan di berkas data dan diekspor, belum
  ditampilkan di kartu hasil. Belum diminta

### Mode pencatatan: Lolos CV langsung ke interview — ✅ 22 Sep 2026

- ✅ Tombol "Jadwalkan interview" di tab Lolos CV (sesi tanpa tes)
- ✅ Email undangan + kalender ke user lowongan (dipilih dari daftar)
- ✅ Tindakan massal "Pindahkan ke Interview" (tanpa jadwal, tanpa surat)
- ✅ WA ke kandidat lewat template HRD + pratinjau; "Kirim WA undangan" di tab Interview
- ✅ Tab "Template WhatsApp" di Dokumen & Form
- ✅ (25 Sep) Jam 24 jam di seluruh layar jadwal; kandidat menerima "08.00 -
  Selesai" tanpa nama pewawancara dan tanpa berkas kalender
- 🟡 HRD menyusun 5 template di Dokumen & Form → Template WhatsApp — **baru 2
  tersimpan** (dihitung dari database 15 Okt 2026)
- ✅ Migrasi `20260922120000_template_wa` sudah terpasang di database produksi
  (`prisma migrate status` 15 Okt 2026: 32 migrasi, semuanya terpasang)
- ⬜ Keterangan tab Lolos CV masih "Langkah berikutnya: kirim link psikotes"
  (`tabLamaranLabel` di `src/lib/labels.ts`) — belum mengikuti tombol utama baru
- ⬜ **Belum diuji terhadap database** — butirnya bagian **IL** di `uji-manual.md`
- ⬜ Pilihan "Interview" di formulir Input lamaran → Ketik manual — sesi tanpa
  tes sudah ada, jadi kini tinggal pekerjaan layar. Belum diminta

### Masukan uji coba psikotes 15 Sep — tindak lanjut 21 Sep 2026

Sumbernya halaman Notion "Masukan Uji Coba Psikotes — 15 September 2026".

- ✅ Perbesar gambar CFIT (no. 2) — tombol + ketuk gambar, 100–300%
- 🟡 Pindaian gambar CFIT yang lebih tajam (no. 2) — menunggu HRD
- ✅ Instruksi halaman awal di atas daftar tes di ponsel (no. 5)
- ✅ Tolak mode gelap paksa (no. 8) — perlu dicek di HP penguji
- ✅ Nomor soal belum lengkap di penegasan CFIT (no. 9)
- ✅ Halaman selesai: "sudah tersimpan" + kembali ke halaman utama (no. 10)
- ✅ Permintaan tidak keluar-masuk aplikasi (no. 11) & kerjakan berurutan (no. 14)
- 🟡 Penjelasan tombol PINDAH & contoh bergambar Kraepelin (no. 1, 7) — menunggu mbak Ulfa
- ✅ Logo "infarm.id Career" di halaman kandidat (no. 13) — `public/logo-karier.png`
- ✅ Video instruksi bisa dari YouTube (21 Sep) — 🟡 menunggu 6 tautan dari HRD. ✅ (15 Okt) tautan uji coba di `cfit-pembuka` **dikosongkan** — video pembuka kembali ke berkas Supabase Storage
- Tidak dikerjakan, sesuai tanggapan HRD: timer (no. 3–4), instruksi di atas
  soal CFIT (no. 6), foto/kamera (no. 12)

### Progress rekrutmen: batas pemuatan dibuang — ✅ selesai 11 Sep 2026

Menggantikan seluruh `BATAS_BARU` / `BATAS_PROSES` / `BATAS_BARIS_CORONG`.

- ✅ **Menghitung dipisah dari menampilkan** — `src/lib/hitung-tab.ts` membaca
  seluruh lamaran tapi hanya kolom yang dibaca `tahapLamaran()`; barisnya utuh
  diambil satu halaman satu tab
- ✅ **Tab pindah ke alamat** (`?tab=…`) — itu yang membuat semuanya mungkin.
  Ikutannya: alamat tiap tab bisa di-bookmark, tombol "kembali" berfungsi
- ✅ Aturannya tetap **satu** — tidak ada terjemahan `tahapLamaran()` ke SQL
- ✅ Dikerjakan **tiga langkah**, dengan hitungan baru dipasang berdampingan
  dulu supaya bisa dibandingkan per tab di layar
- ✅ Bahayanya dibuktikan terpisah: batas diturunkan jadi 10 pada data sungguhan
  — cara lama kehilangan 28 orang dari angka tab, cara baru tidak satu pun
- ✅ **Jumlah baris per tab** 20/50/100 + "tampilkan N lagi"
- ✅ **Saringan posisi** di kepala kolom Posisi (14 Sep), disaring di server
- ✅ **Penanda CV yang sudah dibuka** + urutan "terakhir dibuka" di tab Lolos CV
  (15 Sep). Migrasi `20260915120000_lamaran_dibuka`
- ⬜ Belum diuji terhadap database

### Yang muncul dari sesi September dan belum dikerjakan

- 🔄 **Butir uji untuk yang baru** di `uji-manual.md` — jalur interview
  langsung, template WA, dan tidak lolos di Lolos CV/Psikotes **sudah**
  (bagian IL, 15 Okt 2026); simulasi, hasil ke user, video Supabase/YouTube,
  Kraepelin v3/kotak v2, penanda CV dibuka **belum**
- ⬜ **Keputusan paket hosting** (HRD) — selama paket gratis, psikotes ditahan
  (mode pencatatan sejak 22 Sep 2026)
- ⬜ **Kirim pembatalan jadwal interview** (C2) — kemampuannya sudah ada di
  `src/lib/kalender.ts`, tombolnya belum disambungkan. **Paling mendesak**
- ⬜ Memindahkan penanda urutan "terakhir dibuka" ke tab lain selain Lolos CV —
  cukup melonggarkan satu syarat, **kecuali** dua tab kotak masuk yang dipotong
  SQL
