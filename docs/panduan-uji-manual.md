# Panduan uji manual — Rekrutmen Infarm (Preview `interview-ringkas`)

Disusun 19 November 2026. Panduan ini untuk Anda yang menguji **sambil bergantian
peran**: HRD (laptop), kandidat (HP dan laptop), dan user/atasan (HP). Setiap
langkah menyebut **kode butir** di sheet Anda (A1, B1–B7, C/E1, T003–T111, K/H/U/M),
supaya Anda bisa mencatat **OK** atau **Masalah** per kode.

Datanya sudah disiapkan skrip di database **staging** (yang dipakai Preview). Kalau
satu cerita berantakan dan ingin diulang, minta saya menjalankan
`siapkan-uji-manual.ts --cerita=N`. Hanya cerita itu yang dibuat ulang.

---

## 0. Persiapan (±15 menit, sekali saja)

### 0.1 Alamat dan akun

- **Preview:** buka Vercel → *Deployments* → baris branch `interview-ringkas` paling
  atas → **Visit**. Kalau diminta, masuk dulu dengan akun Vercel Anda.
- **Login HRD (admin):** `uji.admin@contoh.test`, password = `UJI_PASSWORD` di
  `.env.staging` (sama seperti uji sebelumnya). Halaman login: `/hrd/login`.
- **Admin kedua** (cerita 5): `uji.admin2@contoh.test`. **HRD biasa** (cerita 5):
  `uji.hrd1@contoh.test`. Passwordnya sama.

### 0.2 Email: semuanya masuk ke satu Gmail

Semua alamat `infarmdataanalyst+…@gmail.com` masuk ke kotak **infarmdataanalyst@gmail.com**.
Gmail mengabaikan bagian `+…`. Untuk mencari satu surat, ketik di kolom cari Gmail,
misalnya `to:infarmdataanalyst+kandidat01@gmail.com`.

| Alamat | Dipakai sebagai |
|---|---|
| `+kandidat01` | kandidat perjalanan penuh 1 (cerita 3) **dan** salah satu kandidat massal |
| `+kandidat02` | kandidat perjalanan penuh 2 (cerita 2, A1) **dan** massal |
| `+kandidat03` | link kedaluwarsa (cerita 4) dan massal |
| `+kandidat04` | email salah ketik yang dibetulkan (cerita 4); mode penyamaran (cerita 12); massal |
| `+kandidat05`, `+kandidat06` | dua perangkat & koneksi lambat (cerita 12); massal |
| `+kandidat07`–`+kandidat10` | massal (cerita 11) |
| `+user01` | user/penilai cerita 3 |
| `+user02` | atasan kedua cerita 3 |
| `+user03` | user/penilai cerita 9 |

Alamat `…@contoh.test` dan `…@example.com` **tidak punya kotak surat**. Di Preview,
surat ke alamat itu **sengaja ditahan**: tidak berangkat, dan tercatat di
**Surat belum terkirim** dengan alasan "…di luar daftar izin kirim langsung… surat
ditahan." Itu **bukan masalah**. Di panduan ditandai "(ditahan — disengaja)".

Karena alamat `+kandidat01…` dipakai ulang di beberapa lowongan, di sebelah nama di
Progress rekrutmen muncul **angka kecil** (misalnya "2"). Itu keping "lamaran ganda"
(lamaran lain dengan email yang sama), dan memang disengaja. Begitu juga lencana
kuning **"Cek nama"**: muncul karena nama uji berisi angka dan tanda pisah. Biarkan saja.

### 0.3 WhatsApp: tiga nomor, tiga peran

Aplikasi **tidak mengirim WhatsApp sendiri**. Tombol "Buka WhatsApp" membuka tautan
`wa.me/<nomor>?text=<pesan>`, lalu **Anda** yang menekan kirim di WhatsApp. Aplikasi
**tidak** mencocokkan atau menggabungkan kandidat berdasarkan nomor. Nomor yang sama
hanya memunculkan peringatan saat Input lamaran (cerita 7).

| Nomor | Perangkat | Peran |
|---|---|---|
| Nomor 1 | **WhatsApp Web di laptop** | HRD pengirim. Juga "kandidat ke-3" di uji massal (kirim ke diri sendiri) |
| Nomor 2 | HP-2 | kandidat perjalanan penuh 1 (cerita 3) |
| Nomor 3 | HP-3 | kandidat perjalanan penuh 2 (cerita 2) |

Siapkan sebelum mulai:
1. Di laptop, buka `web.whatsapp.com` di peramban yang sama dengan Preview. Pindai
   kode QR dengan HP nomor 1 (WhatsApp → ⋮ → *Perangkat tertaut* → *Tautkan perangkat*).
2. Pastikan HP-2 dan HP-3 menyala, WhatsApp aktif, dan Gmail bisa dibuka (atau buka
   Gmail di laptop lalu kirim tautannya ke HP lewat WhatsApp).

**Aturan nomor:** kandidat selain yang di atas **tidak punya nomor**. Yang pernah
mengisi data diri lewat skrip bernomor `00000000`, yang ditolak pemeriksa nomor,
sehingga tombol WhatsApp-nya mati. Kalau tetap muncul pilihan WhatsApp untuk kandidat
bertanda **"JANGAN tekan kirim WA"**, jangan dibuka.

### 0.4 Urutan yang disarankan

1. **A1 (cerita 2, langkah 2.1–2.3) — SELALU PERTAMA.** Kalau A1 gagal, **berhenti
   menguji semua yang mengirim email** dan kabari saya. Cerita yang tidak mengirim email
   (5, 6, 8, 10, 13) tetap boleh dikerjakan.
2. Cerita 13 (lihat-lihat, ±10 mnt) → cerita 4 → 5 → 6 → 7 → 8 → 9 → 10.
3. Cerita 2 (lanjutan) dan cerita 3 (perjalanan penuh, butuh HP).
4. Cerita 1 (lamaran lewat email).
5. Cerita 11 (massal). **Hanya sebelum 22 Nov atau sesudah 28 Nov.** Jatah kirim server
   surat dipakai bersama produksi. Paling banyak **10 penerima email sungguhan per kiriman**.
6. Cerita 12 (HP: kendala tes).

Angka lencana di bilah atas **saat data baru disiapkan**: Surat belum terkirim **2**;
tab Inbox **3**, Lolos CV **7**, Psikotes & Tes teknis **32**, Interview **4**,
Offering **1**, Tidak lolos **1**. Angka ini **berubah** begitu Anda mengerjakan
cerita mana pun. Panduan menyebut angka per lowongan saja, karena angka per lowongan
hanya diubah cerita itu sendiri.

**Cara menyaring satu lowongan** di Progress rekrutmen: pilih nama lowongan di
pemilih **Posisi** di atas tabel (mis. "Staff Uji Manual – C4 Surat").

### 0.5 Yang sengaja tidak diuji

| Kode | Sebab |
|---|---|
| K9, H7, H12, U2, U5, U6 | tidak ada fiturnya (keputusan sebelumnya) |
| A2 | daftar hari rilis, bukan layar |
| B7 (banner versi baru) | butuh push kedua ke `interview-ringkas`. Belum dikerjakan; menunggu izin Anda |
| T050 | petunjuk Tes A baru berubah sesudah `db:seed` hari rilis. Kalau di staging masih bunyi lama, catat "belum di-seed", bukan Masalah |

---

## Cerita 2 — Perjalanan penuh: prescreening lewat aplikasi (±45 menit)

**Lowongan:** Staff Uji Manual – C2 Aplikasi (prescreening lewat aplikasi + SoW
"Contoh SoW magang", psikotes Tes A & Tes B, formulir data diri).
**Kandidat:** **Contoh 01 – A1 perjalanan aplikasi**, email `+kandidat02`, HP-3 (nomor 3).
**Keadaan awal:** tab **Lolos CV**, "Belum dikirim".

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode | Surat? |
|---|---|---|---|---|---|
| 2.1 | HRD · laptop | Buka `/hrd/diagnosis` | **Mode surat: Kirim langsung**. **Alamat izin** memuat `+kandidat01…10` dan `+user01…03`. **APP_BASE_URL** = alamat Preview `https://…`. Kalau "Ditahan" atau alamat Anda tidak ada: **berhenti**, kabari saya | A1 | tidak |
| 2.2 | HRD · laptop | Progress rekrutmen → Posisi "Staff Uji Manual – C2 Aplikasi" → tab **Lolos CV** → baris Contoh 01 → **Kirim prescreening** → pilih **Email** → kirim **satu kali** | Jendela menyebut alamat `+kandidat02`. Kabar terkirim | A1 | **ya**, 1 ke `+kandidat02` |
| 2.3 | Kandidat · Gmail | Cari `to:infarmdataanalyst+kandidat02@gmail.com` | Surat berperihal **"SoW dan formulir prescreening Infarm"** masuk ke kotak masuk (bukan spam). **Surat belum terkirim** tidak bertambah | A1, T036 | — |
| | | **Kalau surat tidak datang, atau Surat belum terkirim bertambah: BERHENTI menguji email. Jangan diulang.** | | A1 | |
| 2.4 | Kandidat · HP-3 | Buka tautan di surat itu | Judul halaman memakai kata **prescreening**. Isi pertanyaan, baca SoW di bawah, tekan tombol setuju | T036 | tidak |
| 2.5 | HRD · laptop | Tab Lolos CV → baris Contoh 01 → **Tinjau jawaban** | Keterangan tab Lolos CV tanpa "(beserta SoW)"; lowongan tertulis "Staff Uji Manual – C2 Aplikasi" | T079 | tidak |
| 2.6 | HRD · laptop | Di jendela itu putuskan **Lolos** | Kandidat pindah ke tab **Psikotes & Tes teknis** | — | tidak |
| 2.7 | HRD · laptop | Tab Psikotes → baris Contoh 01 → **Kirim link psikotes** → **Email** | Terkirim ke `+kandidat02` | — | **ya**, 1 |
| 2.8 | Kandidat · HP-3 | Gmail → surat undangan tes → buka link → isi data diri → kerjakan **Tes A** dan **Tes B** | Tombol **Mulai tes sekarang** menulis "Memuat…" sampai siap. Selesai: **Jawaban terkirim** | T052 | tidak |
| 2.9 | HRD · laptop | Tab Psikotes → **Tinjau hasil** | Tab pertama di jendela = **tes pertama** (bukan Prescreening) | T088 | tidak |
| 2.10 | HRD · laptop | Di jendela itu tekan **Pindahkan ke Interview** | Penegasan **Pindahkan ke Interview?** ("… dicatat lolos tes dan pindah ke tab Interview. Tidak ada pesan yang dikirim.") → **Ya, pindahkan** → pindah, kabar menyebut tujuannya (T086 dibalik 2 Des 2026, review lanjutan #9) | T086 | tidak |
| 2.11 | HRD · laptop | Tab **Interview** → **Atur jadwal & kirim** → jam **±10 menit dari sekarang** → **Email** → kirim | Undangan + tautan **formulir data diri** | — | **ya**, 1 |
| 2.12 | Kandidat · HP-3 | Gmail → undangan interview → isi formulir data diri | Tersimpan | — | tidak |
| 2.13 | HRD · laptop | Tunggu jam interview lewat → baris berbunyi **Perlu keputusan** → **Tinjau hasil** → **Pindahkan ke Offering** | Pindah ke tab **Offering** | — | tidak |
| 2.14 | HRD · laptop | Tab Offering → **Siapkan penawaran** (halaman sesi) → Penawaran **Sudah dikirim** → simpan | Hanya catatan. **Aplikasi tidak mengirim surat penawaran** | — | tidak |
| 2.15 | HRD · laptop | Kembali ke tab Offering → menu ⋯ → **Kandidat menolak tawaran…** → pilih alasan | Pindah ke **Mengundurkan diri**, dengan rincian "Menolak tawaran" | K5 | tidak |

---

## Cerita 3 — Perjalanan penuh: prescreening WhatsApp, psikotes di HP, user menilai (±90 menit)

**Lowongan:** Staff Uji Manual – C3 WhatsApp (prescreening **WhatsApp**, Tes A, Tes B,
Tes Kerja A/Kraepelin, Tes Kerja B/CFIT, formulir data diri). User: **Contoh User Satu**
(`+user01`, ikut interview) dan **Contoh Atasan Dua** (`+user02`, hanya terima hasil).
**Kandidat:** Anda ketik sendiri. Lowongan ini **kosong** di awal.

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode | Surat? |
|---|---|---|---|---|---|
| 3.1 | HRD · laptop | Progress rekrutmen → **Input lamaran** → tab **Ketik manual** → tahap **Inbox** → nama "Contoh Perjalanan WA", email `infarmdataanalyst+kandidat01@gmail.com`, No. HP = **nomor 2**, posisi "Staff Uji Manual – C3 WhatsApp" → simpan | Kalau muncul **"Nomor WhatsApp yang sama sudah tercatat N kali."** (nomor 2 juga dipakai kandidat massal), pilih **Buat lamaran baru terpisah** | T061 | tidak |
| 3.2 | HRD · laptop | Tab **Inbox** → baris itu → **Pindahkan ke Lolos CV** | Pindah ke Lolos CV | — | tidak |
| 3.3 | HRD · laptop | Tab Lolos CV → **Kirim prescreening** → **WhatsApp** → **Buka WhatsApp** | WhatsApp Web (nomor 1) terbuka ke **nomor 2** dengan pesan berisi nama & posisi. **Tekan kirim di WhatsApp** | — | WA 1 |
| 3.4 | Kandidat · HP-2 | Balas pesan WA itu dengan jawaban singkat | — | — | — |
| 3.5 | HRD · laptop | Baris itu → **Catat keputusan** → **Lanjut** | Pindah ke **Psikotes & Tes teknis** | — | tidak |
| 3.6 | HRD · laptop | **Kirim link psikotes** → **WhatsApp** → **Buka WhatsApp** → kirim | Pesan berisi link tes milik kandidat ini. Naskah bawaan memuat "mohon tidak diteruskan kepada orang lain" (template staging bisa berbeda — catat bunyinya) | — | WA 1 |
| 3.7 | Kandidat · HP-2 | **Buka link dari dalam WhatsApp** (browser bawaan WA) → isi data diri → kerjakan **Tes A** | Tampilan utuh, tombol tidak terpotong | B3, K8 | tidak |
| 3.8 | Kandidat · HP-2 | Mulai **Tes Kerja A** (Kraepelin). Kerjakan ±1 menit → nyalakan **mode pesawat** ±20 detik → matikan → lanjutkan sampai selesai | Muncul kalimat koneksi terputus yang menyebut **waktu tetap berjalan**. Sesudah tersambung, tes lanjut. Kalimat koneksinya sama di semua tes | B2, K2, T053 | tidak |
| 3.9 | Kandidat · HP-2 + laptop | Di **Tes Kerja B** (CFIT), buka link yang sama juga di laptop (HRD: menu ⋯ → **Salin link**), lalu jawab satu soal di masing-masing | Perangkat kedua menampilkan pesan, **tidak diam**. Catat bunyinya | K7, T039 | tidak |
| 3.10 | Kandidat · HP-2 | Selesaikan CFIT sampai bagian terakhir → **Kirim jawaban** | **Jawaban terkirim** (bukan "Waktu habis"), tanpa galat | B3, T054 | tidak |
| 3.11 | HRD · laptop | Tab Psikotes → **Tinjau hasil** | Ada catatan **"Koneksi kandidat terputus …"** | B2 | tidak |
| 3.12 | HRD · laptop | Di jendela itu → **Kirim hasil ke user** → centang **Contoh User Satu** saja → kirim | Status di panel **langsung** berubah; bagian yang ikut sesuai centang izin user | T096, T103 | **ya**, 1 ke `+user01` |
| 3.13 | User · HP | Gmail → surat ke `+user01` → buka tautan /u | Hasil psikotes tampil | — | — |
| 3.14 | HRD · laptop | **Tinjau hasil** → tombol lolos (**"Lolos, lanjut … interview"**) → tab **Interview** → **Atur jadwal & kirim** → jam **±15 menit dari sekarang** → **Email** → kirim | Undangan ke kandidat + **surat internal ke `+user01`** berisi tautan Lembar Kandidat | — | **ya**, 2 |
| 3.15 | HRD · laptop | Menu ⋯ → **Detail kandidat** | Label **"Formulir data diri"** (bukan "Screening WA") | T059 | tidak |
| 3.16 | Kandidat · HP-2 | Gmail `+kandidat01` → undangan → isi formulir data diri | Tersimpan | — | tidak |
| 3.17 | User · HP | Buka tautan Lembar Kandidat (surat 3.14) → tab Penilaian → isi → kirim → lalu **ubah** penilaian → **Simpan perubahan** | Tombol menulis **"Menyimpan…"**; kartu langsung menampilkan isi **BARU** | B6, U7, T098, T104 | tidak |
| 3.18 | HRD · laptop | Tab Interview | **"{nama user} mengubah penilaian."** | T101 | tidak |
| 3.19 | HRD · laptop | **Jadwalkan ulang** → jam baru ±10 menit dari sekarang → **Email** | Kandidat **dan** `+user01` menerima perubahan jadwal | U3, K4 | **ya**, 2 |
| 3.20 | HRD · laptop | **Tinjau hasil** → **Kirim hasil ke user** → centang Contoh User Satu (kirim ulang) **dan** Contoh Atasan Dua | Link `+user01` tetap sama. `+user02` menerima link sendiri dan **tidak** melihat penilaian user01 | U4 | **ya**, 2 |
| 3.21 | HRD · laptop | Tunggu jam interview lewat → **Pindahkan ke Offering** → halaman sesi → Penawaran **Diterima kandidat** → Masuk kerja **Tanggal masuk disepakati** (isi tanggal) → simpan | Baris berbunyi **"Menunggu hari masuk"**, kalimat berhuruf awal kapital; menu Progress rekrutmen menyala | T083, T085 | tidak |
| 3.22 | HRD · laptop | Halaman sesi → kartu **Masuk kerja** | Tanggal tertulis **dd/mm/yyyy** | T084 | tidak |

---

## Cerita 4 — Surat & link bermasalah (±25 menit)

**Lowongan:** Staff Uji Manual – C4 Surat. **Isi awal:** Psikotes 3, Tidak lolos 1.

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode | Surat? |
|---|---|---|---|---|---|
| 4.1 | HRD · laptop | Menu **Surat belum terkirim** | Dua baris uji. Baris **Contoh 02 – T005 surat tidak lolos gagal** berlabel **"Pemberitahuan tidak lolos → contoh02@contoh.test"**. **JANGAN tekan Kirim ulang** di sini | T005 | tidak |
| 4.2 | HRD · laptop | Progress rekrutmen → C4 Surat → tab Psikotes | **Contoh 03 – T003 email link gagal** berlencana merah **"Email gagal terkirim"** | T003 | tidak |
| 4.3 | HRD · laptop | Saringan **Kedaluwarsa** | **Contoh 04 – K1 link kedaluwarsa** dengan tombol utama **Perpanjang link** | T063 | tidak |
| 4.4 | Kandidat · HP | HRD: menu ⋯ Contoh 04 → **Salin link** → kirim ke HP Anda (WA ke diri sendiri boleh). Buka di HP | Halaman "link kedaluwarsa" menyebut **cara menghubungi HRD** | K1 | tidak |
| 4.5 | HRD · laptop | **Perpanjang link** | Jendela berbunyi "membaca…" **tanpa titik ganda** | T072 | — |
| 4.6 | HRD · laptop | Isi tanggal → simpan (pilih **tanpa** kirim email kalau ada pilihannya; kalau terkirim, perginya ke `+kandidat03`) | Baris kembali "Menunggu kandidat" | K1 | mungkin, 1 |
| 4.7 | Kandidat · HP | Muat ulang link yang sama | Tes bisa dimulai (cukup sampai halaman data diri) | K1 | tidak |
| 4.8 | HRD · laptop | **Contoh 05 – K3 email salah ketik** → menu ⋯ → **Kirim ulang undangan** → **baca penegasannya saja, lalu Batal** | Penegasan menyebut **"dikirim 1 kali"** dan kapan terakhir | T007, M6 | tidak |
| 4.9 | HRD · laptop | Menu ⋯ → **Detail kandidat** → **Edit/Ubah data** → email `infarmdataanalyst+kandidat04@gmail.com` → simpan | Email tersimpan. (Kotak **"Alamat formulir kandidat: …"** hanya muncul kalau kandidat sudah mengisi data diri — di sini belum, jadi wajar tidak ada.) | K3 | tidak |
| 4.10 | HRD · laptop | Menu ⋯ → **Kirim ulang undangan** → kirim | Penegasan kini "dikirim 1 kali"; surat **ke alamat baru** | K3, M6 | **ya**, 1 ke `+kandidat04` |
| 4.11 | Kandidat · Gmail | `to:infarmdataanalyst+kandidat04@gmail.com` | Undangan tes masuk; linknya bisa dibuka | K3 | — |

---

## Cerita 5 — Ubah tes, dua admin, HRD lain, tambah waktu (±30 menit)

**Lowongan:** Staff Uji Manual – C5 Ubah Tes (Tes A + Tes B). **Isi awal:** 6 di tab Psikotes.
Tidak ada surat yang berangkat di cerita ini, kecuali Anda sengaja menekan "Kirim".

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode |
|---|---|---|---|---|
| 5.1 | HRD admin · laptop | **Contoh 06 – H1 ubah tes belum mulai** → menu ⋯ → **Ubah tes** → tambah Belbin → isi alasan → simpan | Tombol Simpan mati tanpa alasan. Link **tetap sama** | H1 |
| 5.2 | HRD biasa · laptop (jendela samaran, login `uji.hrd1@`) | Buka Contoh 06 → menu ⋯ | **Ubah tes tidak ada**. Halaman sesi: riwayat menyebut siapa, apa, kapan, dan alasan Ubah tes dari langkah 5.1 | H2, H8 |
| 5.3 | HRD biasa · laptop | **Contoh 08 – H2 HRD biasa link baru** → halaman sesi → **Buat link baru** | Link lama mati; tercatat atas nama HRD biasa | H2 |
| 5.4 | Dua admin · dua jendela | `uji.admin@` dan `uji.admin2@` membuka **Ubah tes** untuk **Contoh 07 – H4 dua admin ubah tes** bersamaan. Admin pertama simpan, lalu admin kedua simpan | Admin kedua melihat peringatan yang menyebut **"Ubah tes"**, simpanannya ditolak, dan jendelanya **segar** sesudah ditolak | H4, T111 |
| 5.5 | HRD · laptop | **Contoh 09 – H3 satu selesai satu berjalan** → **Ubah tes** → coba buang Tes A & Tes B | Keduanya "sudah dimulai, terkunci" | H3 |
| 5.6 | HRD · laptop | **Contoh 10 – H11 tambah waktu** → halaman sesi → **Tambah waktu** Tes A +10 menit | Tercatat di riwayat. Layar kandidat memang tanpa jam | H11 |
| 5.7 | HRD · laptop | **Contoh 11 – U1 tes tambahan sesudah selesai** → menu ⋯ | **Ubah tes** tidak ada; yang ada **Tambah tes**. Coba **Tambah tes**, baca pesannya, Batal | U1 |

---

## Cerita 6 — Lowongan ditutup / paket diubah saat kandidat mengerjakan (±20 menit)

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode |
|---|---|---|---|---|
| 6.1 | HRD · laptop | Pengaturan lowongan → **Staff Uji Manual – C6 Ditutup** → tutup lowongan | Penegasan menyebut **1 kandidat masih berjalan** dan "proses mereka tetap jalan" | H9 |
| 6.2 | Kandidat · laptop | Progress rekrutmen → **Contoh 12 – H9 lowongan ditutup** → menu ⋯ → **Salin link** → buka di jendela samaran → lanjutkan Tes A sampai selesai | Tes bisa diselesaikan; baris diberi tanda **lowongan ditutup** | H9 |
| 6.3 | HRD · laptop | Pengaturan lowongan → **Staff Uji Manual – C6 Paket** → Rincian → paket psikotes terkunci → **Buka kunci (darurat)** → alasan → tambah Belbin → simpan | Penegasan: yang berubah **hanya link yang dibuat sesudahnya**; baca teksnya | H10 |
| 6.4 | HRD · laptop | **Contoh 13 – H10 paket diubah** | Tesnya **tetap** Tes A + Tes B | H10 |

Tidak ada surat.

---

## Cerita 7 — Input lamaran: ganda, nomor sama, langsung ke Psikotes (±15 menit)

**Lowongan:** Staff Uji Manual – C7 Input. **Isi awal:** Inbox 1 (**Contoh 14 – K6 pendaftar ganda**, `contoh14@contoh.test`, No. HP = nomor 1). **JANGAN tekan kirim WA** di cerita ini.

| # | Lakukan (HRD · laptop, Input lamaran → **Ketik manual**) | Harus terlihat | Kode | Surat? |
|---|---|---|---|---|
| 7.1 | Email `budi.santoso@contoh.test`, nama **dikosongkan** atau diisi "Budi Santoso", posisi C7 Input, tahap Inbox | Nama berbentuk orang **tidak** ditandai "Cek nama" | T058 | tidak |
| 7.2 | Email **lain**, No. HP = **nomor 1** | Peringatan **"Nomor WhatsApp yang sama sudah tercatat 1 kali."** (bisa lebih, karena nomor 1 juga dipakai cerita 11) | T061, K6 | tidak |
| 7.3 | Email `contoh14@contoh.test` (sama dengan Contoh 14), tahap **Psikotes**, kirim lewat **WhatsApp** (supaya tidak ada surat) → **Pakai lamaran ini** | Contoh 14 pindah ke Psikotes. Detail kandidat → catatan: **"Dipindahkan langsung ke tahap Psikotes dari Input lamaran."** | T110, K6 | tidak |
| 7.4 | Satu pelamar baru, tahap **Psikotes**, email `@contoh.test`, **Email** | Kalimat hasil memuat **"diperpanjang dari tab Psikotes"**. Suratnya (ditahan — disengaja) masuk Surat belum terkirim | T073 | ditahan |

---

## Cerita 8 — Sesi login habis & klik ganda (±10 menit)

**Lowongan:** Staff Uji Manual – C8 Klik. **Isi awal:** Inbox 2.

| # | Lakukan (HRD · laptop) | Harus terlihat | Kode |
|---|---|---|---|
| 8.1 | **Contoh 16 – H6 sesi login habis** → menu ⋯ → **Tidak lolos** → isi posisi, alasan, **Tidak dikabari** (jangan dikirim). Di tab lain, **Keluar** dari akun. Kembali ke tab pertama → **Periksa sebelum menandai…** | Ada pesan bahwa sesi habis; jendela & isian tidak hilang diam-diam (catat apa yang terlihat). Tidak ada yang tersimpan | H6 |
| 8.2 | Login lagi. **Contoh 15 – H5 klik ganda** → **Tidak lolos** → isi → **klik ganda** "Periksa sebelum menandai…" lalu **klik ganda** tombol penegasan | Jendela **tidak** tertutup sendiri; hanya satu catatan tidak lolos | H5, T014 |

Tidak ada surat (pilih **Tidak dikabari**).

---

## Cerita 9 — Mundur, jadwal berubah, tidak hadir, cadangan, link user dicabut (±40 menit)

**Lowongan:** Staff Uji Manual – C9 Interview. User **Contoh User Tiga** (`+user03`).
**Isi awal:** Psikotes 1, Interview 2, Offering 1.

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode | Surat? |
|---|---|---|---|---|---|
| 9.1 | HRD · laptop | **Contoh 17 – K5 mundur sesudah tes** → menu ⋯ → **Mengundurkan diri** → alasan | Pindah ke Mengundurkan diri, terpisah dari Tidak lolos | K5 | tidak |
| 9.2 | HRD · laptop | Tab Mengundurkan diri → menu ⋯ → **Batalkan mengundurkan diri** | Kembali ke Psikotes | K5 | tidak |
| 9.3 | HRD · laptop | Tab Offering → **Contoh 18 – K5 mundur di Offering** → menu ⋯ → **Kandidat menolak tawaran…** → alasan | Pindah ke Mengundurkan diri ("Menolak tawaran") | K5 | tidak |
| 9.4 | HRD · laptop | Tab Interview → **Contoh 19 – K4 jadwal diubah lalu tidak hadir** → menu ⋯ | **Tandai tidak hadir** mati, bertulisan "Interviewnya belum dimulai." | K4 | tidak |
| 9.5 | HRD · laptop | **Jadwalkan ulang** dua kali: pertama besok 13.00, lalu **±5 menit dari sekarang** — dua-duanya tekan **Simpan jadwalnya saja** | Jadwal ikut berubah; tidak ada surat | K4 | tidak |
| 9.6 | HRD · laptop | Tunggu jam lewat → menu ⋯ → **Tandai tidak hadir** | Pilihan lanjutan yang tepat ditawarkan | K4 | tidak |
| 9.7 | HRD · laptop | **Contoh 20 – T102 dicadangkan sebelum interview** → **Tinjau hasil** → **Kirim hasil ke user** → centang **Contoh User Tiga** | Terkirim | T096 | **ya**, 1 ke `+user03` |
| 9.8 | User · HP | Gmail `+user03` → buka /u | **Jadwal interview** tampil | — | — |
| 9.9 | HRD · laptop | Contoh 20 → menu ⋯ → **Cadangkan** | Pindah ke Cadangan | T102 | tidak |
| 9.10 | User · HP | Muat ulang /u | Jadwal **tidak tampil lagi** | T102 | — |
| 9.11 | HRD · laptop | Contoh 20 → **Tinjau hasil** → **Kirim hasil ke user** → **Cabut tautan** Contoh User Tiga | Tercabut | U8 | tidak |
| 9.12 | User · HP | Muat ulang /u. Teruskan tautannya ke HP lain dan buka di sana | **"Link sudah tidak berlaku"** · Hubungi tim rekrutmen Infarm | U8 | — |

---

## Cerita 10 — Laporan "Keluar dari proses" (E1) (±15 menit)

**Lowongan:** Staff Uji Manual – C10 Keluar (tanpa tes, tanpa user). Kandidat **bukan**
data uji (nama tanpa "Contoh", email `@example.com`), supaya terhitung di laporan.
**Isi awal:** Interview 2 — **Rahmat Hidayat E1** (jadwal **sudah lewat**, "Perlu keputusan")
dan **Sinta Wulan E1** ("Belum dijadwalkan").

| # | Lakukan (HRD · laptop) | Harus terlihat | Kode |
|---|---|---|---|
| 10.1 | Sinta → menu ⋯ → **Mengundurkan diri** → alasan | — | E1 |
| 10.2 | Rahmat → **Tinjau hasil** → **Pindahkan ke Offering** → **Siapkan penawaran** → **Sudah dikirim** → simpan → tab Offering → menu ⋯ → **Kandidat menolak tawaran…** → alasan | — | E1 |
| 10.3 | Menu **Kandidat** → "Keluar dari proses" | Di bawah Mengundurkan diri ada **"Menolak tawaran"** (1, dengan alasan) dan **"Mengundurkan diri"** (1, dengan alasan) | E1 |

Jangan pilih Email atau WhatsApp di mana pun. Kalau tidak sengaja terkirim, alamat `example.com` ditahan.

---

## Cerita 11 — Kirim massal (±60 menit)

**Jalankan hanya sebelum 22 Nov atau sesudah 28 Nov.** Paling banyak **10 penerima email
sungguhan** per kiriman.

**Lowongan:** Staff Uji Manual – C11 Massal (prescreening WhatsApp, Tes A + Tes B) dan
Staff Uji Manual – C11 Massal Ditutup. **Isi awal:** Lolos CV **6**, Psikotes **16**
(+1 di lowongan Ditutup).

- **Lolos CV (6):** Contoh 21/22/23 – M3 WA nomor 1/2/3 (bernomor asli); satu **tanpa
  nama** (`contoh24.tanpanama@contoh.test`); dua **"Contoh 25 – M3 nama kembar"**
  (`contoh25a@` dan `contoh25b@`). Tiga yang terakhir **JANGAN tekan kirim WA**
  (memang tanpa nomor).
- **Psikotes, link belum dikirim (12):** Contoh 26–35 – M1 kirim massal izin 1–10
  (`+kandidat01…10`; Contoh 26–28 bernomor 1–3) dan Contoh 36–37 – M1 kirim massal
  ditahan (`@contoh.test`).
- **Pilihan campuran (M2):** Contoh 38 sudah punya link · Contoh 39 sedang mengerjakan ·
  Contoh 40 tes selesai · Contoh 41 link baru belum dikirim · Contoh 42 (lowongan Ditutup).

| # | Lakukan (HRD · laptop) | Harus terlihat | Kode | Surat? |
|---|---|---|---|---|
| 11.1 | Tab **Lolos CV** → centang keenamnya → **Kirim prescreening** (massal) → **WhatsApp** | Jendela: yang **tanpa nama** disebut terang; nama kembar diberi **email** supaya bisa dibedakan; tidak ada "Kirim 0 email" (sebelum siap tertulis **"Memuat…"**). Yang tanpa nomor tidak masuk antrean | M3, T021–T023, T025–T027 | tidak |
| 11.2 | Di **Antrean WhatsApp**, buka **hanya** Contoh 21 (nomor 1), 22 (nomor 2), 23 (nomor 3) → kirim di WhatsApp Web | 3 pesan; isi pesan menyebut nama masing-masing, tanpa `[isi …]` | M3 | WA 3 |
| 11.3 | Pindah ke tab **Psikotes & Tes teknis** | Bilah **Buka antrean WhatsApp** tetap terlihat; butir lama dibedakan | T018 | — |
| 11.4 | Tab Psikotes → **Pilih semua** yang ditampilkan (termasuk Contoh 38–41) → **Kirim link psikotes** (massal) | Contoh 38, 39, 40, 41 **dilewati** beserta alasannya. Contoh 42 tidak ikut (lowongan lain) | M2 | — |
| 11.5 | Pilih **Email**, periksa daftar → tekan kirim **dengan klik ganda** | Satu surat per orang, tidak dobel | M1, M4, H5 | **ya**, 10 izin + 2 ditahan |
| 11.6 | Selagi berjalan (±6 detik per surat), **muat ulang** halaman | Pengiriman lanjut sendiri, tanpa dobel atau terlewat | M8 | — |
| 11.7 | Gmail: cari `Undangan Mengerjakan Tes` | 10 surat ke `+kandidat01…10`, masing-masing berisi nama & link **sendiri** | M1 | — |
| 11.8 | **Surat belum terkirim** | Contoh 36 & 37: "…di luar daftar izin… surat ditahan" (**disengaja**) | M9 | — |
| 11.9 | Contoh 36 → Detail kandidat → ubah email ke `infarmdataanalyst+kandidat10@gmail.com` → Surat belum terkirim → **Kirim ulang** baris Contoh 36 | Kirim ulang memakai **alamat baru** (catat bila tetap ke alamat lama) | M9 | ya, 1 |
| 11.10 | Tab Psikotes → centang **10** kandidat yang belum mulai, **sengaja** termasuk satu yang salah (mis. Contoh 26) → **Tidak lolos** (massal) → **WhatsApp** → **Periksa sebelum menandai…** | Daftar periksa punya tombol **Keluarkan** per orang → keluarkan Contoh 26 tanpa kembali | M5, T020 | tidak |
| 11.11 | Centang **Saya sudah memeriksa daftar ini** → lanjut. Selagi berjalan, **tutup tab** lalu buka Preview lagi | Yang dipilih **semua diproses** (catat jumlahnya). Antrean WhatsApp muncul; buka **hanya** Contoh 27 (nomor 2) & 28 (nomor 3) — sisanya **JANGAN tekan kirim** | M10, M7, T018 | WA 2 |
| 11.12 | Tab Psikotes → menu ⋯ baris **paling bawah** | Menu **tidak** menutup sendiri | T057 | — |

---

## Cerita 12 — Psikotes di HP: penyamaran, dua perangkat, koneksi lambat (±40 menit)

**Lowongan:** Staff Uji Manual – C12 HP. **Isi awal:** Psikotes 3, link sudah "dikirim"
(oleh skrip; **tidak ada di Gmail**). Ambil link lewat **menu ⋯ → Salin link**, lalu
kirim ke HP Anda sendiri.

| # | Peran · perangkat | Lakukan | Harus terlihat | Kode |
|---|---|---|---|---|
| 12.1 | Kandidat · HP (tab penyamaran/incognito) | **Contoh 43 – B4 mode penyamaran** → kerjakan Tes A | Tes berjalan. Kalau peramban menolak penyimpanan, HRD (Tinjau hasil) melihat **"Perangkat kandidat tidak bisa menyimpan cadangan jawaban."** | B4 |
| 12.2 | Kandidat · HP + laptop | **Contoh 44 – B5 dua perangkat** → buka link yang sama di HP & laptop → kerjakan **Tes Kerja A** (Kraepelin) di keduanya | Perangkat kedua menampilkan pesan, tidak diam | B5, K7, T039 |
| 12.3 | Kandidat · HP | **Contoh 45 – T041 koneksi lambat Tes B** → Chrome HP: matikan data lalu nyalakan saat menekan **Selesai & kirim** di Tes B | Menunggu, lalu mengirim sendiri; tidak menyalahkan koneksi | T041 |
| 12.4 | Kandidat · HP | Di salah satu link: tekan **Mulai tes sekarang** secepatnya | "Memuat…" sampai siap | T052 |
| 12.5 | HRD · HP murah | Buka Preview → Progress rekrutmen → tekan tombol & menu ⋯ secepatnya | Tidak ada tombol yang diam; kalau belum siap: "Memuat…" | B1 |

---

## Cerita 1 — Lamaran masuk lewat email (±15 menit)

**Bagaimana lamaran masuk ke aplikasi:** (1) **ditarik dari kotak surat** lewat
Input lamaran → **Tarik email** → **Tarik email sekarang**; (2) **Ketik manual**;
(3) **CSV Glints**. Di staging, kotak suratnya **dataanalyst@infarm.co.id**, dan yang
ditarik hanya email yang **ditandai (flag/bintang)** dan bersubjek lamaran. Sekarang
di kotak itu ada 5 email bertanda, **tidak satu pun bersubjek lamaran**, jadi lamaran
lama tidak ikut tertarik.

**Lowongan:** Staff Uji Manual C1 Email (sengaja tanpa tanda pisah panjang, supaya
mudah diketik di subjek).

| # | Peran · perangkat | Lakukan | Harus terlihat |
|---|---|---|---|
| 1.1 | Pelamar · Gmail | Kirim email **dari infarmdataanalyst@gmail.com** ke **dataanalyst@infarm.co.id** dengan subjek persis **`Lamaran - Staff Uji Manual C1 Email - Contoh Pelamar Email`**, lampirkan satu PDF apa saja | — |
| 1.2 | HRD · webmail dataanalyst@ | Buka email itu → **tandai (flag/bintang)** | — |
| 1.3 | HRD · laptop | Preview → Progress rekrutmen → **Input lamaran** → tab **Tarik email** → **Tarik email sekarang** | Lamaran "Contoh Pelamar Email" muncul di **Inbox**, posisi "Staff Uji Manual C1 Email", CV terlampir |
| 1.4 | HRD · laptop | Menu ⋯ → **Tidak lolos** → **Tidak dikabari** | Pindah ke Tidak lolos |

Kalau di 1.3 tertulis **"Mailbox belum diatur, jadi email belum bisa ditarik."**, artinya
Preview tidak diberi pengaturan kotak surat. Catat itu sebagai keadaan, bukan Masalah,
dan pakai **Ketik manual**. Saya tidak bisa memastikan pengaturan Preview tanpa melihat
pengaturan Vercel, jadi langkah ini sekaligus pemeriksaannya.

Kalau lamarannya muncul tanpa posisi ("belum dipetakan"), periksa subjeknya: tepat tiga
bagian dipisah " - ", dan nama posisinya persis **Staff Uji Manual C1 Email**.

---

## Cerita 13 — Lihat-lihat pengaturan (±10 menit, tanpa data)

| # | Lakukan (HRD · laptop) | Harus terlihat | Kode |
|---|---|---|---|
| 13.1 | **Template pesan** → daftar jenis | "Tes teknis (alur lama)" **tidak ada** (tab itu kosong) | T033 |
| 13.2 | **Pengaturan lowongan** → Staff Uji Manual – C3 WhatsApp → Rincian | Kartu-kartu urut menurut nomor urut | T108 |
| 13.3 | Pengaturan lowongan → tab **Dokumen** → buka satu dokumen → **Tempel banyak** | Pemilih bentuk & lencana: "(satu jawaban)" / "(beberapa jawaban)" | T109 |

---

## Mengulang satu cerita

Minta saya menjalankan (di laptop, ke staging, surat ditahan):

```
STAGING_ENV_BERKAS=.env.staging.audit npx tsx scripts/siapkan-uji-manual.ts --cerita=4
```

Lowongan cerita itu **beserta semua kandidat di dalamnya** (termasuk yang Anda ketik
sendiri) dihapus, lalu dibuat ulang ke keadaan awal. Cerita lain tidak tersentuh.
Butuh server lokal di port 3400, jadi ini pekerjaan saya, bukan Anda.
