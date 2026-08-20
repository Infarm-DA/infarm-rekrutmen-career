# TODO — daftar pekerjaan

Rencananya beserta alasannya ada di `rencana-pengembangan.md`. Yang di sini
hanya daftar periksa: apa yang selesai, apa yang berjalan, apa yang belum.

Penanda: ✅ selesai · 🔄 sedang berjalan · ⬜ belum dimulai · 🟡 menunggu HRD

Item yang selesai **tidak dihapus**, cukup ditandai — supaya jelas apa yang
sudah pernah dikerjakan dan tidak diusulkan ulang.

---

## Bagian A — Alur rekrutmen ujung ke ujung

Sepuluh pekerjaan, ±12 hari. Urutan aslinya di
`rencana-pengembangan.md` Bagian A.

### A1. Lowongan rinci — ✅ selesai 20 Agu 2026

- ✅ Kolom jenjang jabatan, posisi, tanggal buka/tutup, jumlah dicari
- ✅ Tabel paket tes (`position_tests`), berurutan, dirujuk lewat kode test
- ✅ Aturan masa buka memakai WIB, bukan UTC — diuji `npm run cek:lowongan`
- ✅ Penyunting rincian di `/hrd/lowongan`
- ✅ Paket terisi otomatis saat link dibuat, menang atas tebakan riwayat
- ✅ Peringatan di layar kalau ada lowongan aktif yang belum dirinci
- 🟡 **HRD memecah daftar lowongan** jadi jenjang + posisi — tidak bisa otomatis
- ⬜ Aturan "kapan lowongan dianggap terisi" — `kuota` tersimpan tapi belum
  dipakai menutup apa pun. Aturannya belum ditetapkan HRD (lihat A6e)
- ⬜ Penandaan otomatis lamaran yang masuk ke lowongan tertutup — aturannya
  sudah ada (`statusLowongan()`), belum disambungkan ke halaman lamaran

### A2. Form screening lewat WhatsApp — 🔄 setengah jalan

**Sisi HRD — ✅ selesai 20 Agu 2026**

- ✅ Halaman `/hrd/screening`: naskah perjanjian + pertanyaan, disusun lewat layar
- ✅ Berversi. Versi terbit dibekukan, tidak bisa disunting selamanya
- ✅ Draf paling banyak satu, disalin dari versi aktif
- ✅ Tujuh bentuk jawaban; empat isian baku tidak bisa dihapus
- ✅ Pemeriksaan penerbitan di layar DAN di server
- ✅ Tombol Pratinjau (pengganti sementara halaman kandidat)
- ✅ Riwayat versi + tombol "Pakai versi ini"
- 🟡 **Naskah perjanjian awal** yang benar-benar akan dipakai
- 🟡 **Daftar pertanyaan screening** beserta bentuk jawabannya

**Sisi kandidat — 🔄 setengah jalan**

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
- ⬜ **Penampung jawaban yang masuk, untuk ditinjau HRD sebelum link tes dikirim.**
  Jawabannya sudah tersimpan — yang belum ada layarnya
- ⬜ Kirim tautan screening lewat **email** untuk yang nomornya tidak ada/tidak
  terbaca. Butuh satu nilai `JenisSurat` baru supaya kegagalannya ikut tercatat
- ⬜ Belum pernah dijalankan terhadap database — migrasinya belum masuk

### A3. Sub-tab halaman lamaran — ⬜ belum dimulai

- ⬜ Tab mengikuti urutan proses, masing-masing membawa angka
- ⬜ Penanda siapa yang sedang ditunggu — HRD atau kandidat
- ⬜ Tindakan massal (pilih banyak, kirim sekaligus)
- ⬜ "Catat lamaran" & "Impor CSV Glints" jadi jendela mengambang

### A4. Halaman satu kandidat — ⬜ belum dimulai

- ⬜ Dimajukan supaya ada sejak lamaran masuk, bukan setelah link dibuat

### A5. Alasan tidak lolos di semua tahap — 🔄 sebagian sudah ada

- ✅ Tahap screening CV: tujuh alasan siap pilih di `/hrd/lamaran` (sudah ada
  sebelum sesi ini)
- ✅ Setelah tes: alasan **wajib** untuk keputusan menolak (`setHiringDecision()`)
- ⬜ Tahap screening WhatsApp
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
- ⬜ **f.** Tahap baru di corong rekrutmen (screening WA masuk ke `tahap.ts`).
  **Sudah menggigit sejak 20 Agu 2026**: tautan screening bisa diterbitkan, tapi
  tahap paling awal `tahap.ts` masih `BELUM_MULAI` (= link tes sudah dibuat).
  Kandidat yang sudah dikirimi tautan tapi belum menjawab tidak muncul di mana
  pun — hilang di antara dua tahap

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

---

## Muncul dari sesi 20 Agustus 2026

- ⬜ **Pindahkan `public/CFIT/` keluar dari `public/`.** Berisi ±50 gambar soal,
  dan **kunci jawabannya ada di nama berkasnya** (`14 B E.jpg`). Apa pun di
  `public/` terbit ke internet dan bisa dibuka siapa saja tanpa login.
  **Sudah ikut masuk git** di commit `c6dd3e7` — memindahkannya sekarang tidak
  menghapusnya dari riwayat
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
