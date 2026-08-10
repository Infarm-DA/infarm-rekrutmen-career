# Rencana: menarik lamaran dari berbagai sumber

> Dokumen ini awalnya hanya tentang email. Sejak 10 Agustus 2026 cakupannya
> menjadi **multi-sumber** — lihat bagian "Glints" di bawah.

## Ringkasan tiga jalur masuk

| Jalur | Cara masuk | Otomatis? | CV-nya |
|---|---|---|---|
| My Webmail (Roundcube) | IMAP, ditarik aplikasi | Ya — tombol + cron harian | Diambil dari mailbox saat diunduh |
| Glints, paket dengan ekspor | Unduh CSV di dashboard → unggah ke aplikasi | Tidak | Tetap di Glints, dibuka lewat tautan |
| **Ketik manual** | HRD mengisi formulir "Catat lamaran" | Tidak | Ditautkan (Drive/Glints), tidak diunggah |

Jalur ketiga ditambahkan 10 Agustus 2026 setelah diketahui ekspor CSV Glints
berbayar. Ini jalur cadangan yang selalu bisa dipakai — juga untuk lamaran yang
datang lewat WhatsApp atau titipan langsung. Hanya email yang wajib diisi;
memaksa HRD melengkapi semua kolom justru membuat lamaran tidak jadi dicatat.

Karena data ketikan tidak punya jejak asal seperti email, dua hal ikut disimpan:
**siapa yang mengetiknya**, dan **peringatan kalau alamat email itu sudah pernah
tercatat**. Peringatannya bisa dilewati dengan sengaja — satu orang memang boleh
melamar dua posisi.

**Glints tidak menyediakan API employer.** Tidak ada dokumentasi developer untuk
menarik pelamar secara otomatis; yang ada hanya API pencarian lowongan, bukan
sisi employer. Jalur resminya adalah **Export CSV** di dashboard employer
(pilih lowongan → Kelola Kandidat → Export CSV), dan fitur itu **hanya tersedia
pada paket langganan tertentu** — perlu dipastikan paket Infarm termasuk.

Karena susunan kolom CSV-nya berbeda antar paket dan bisa berubah, **pemetaan
kolom dilakukan HRD di layar**, bukan ditebak program. Ada pratinjau tiga baris
sebelum disimpan, dan baris aslinya disimpan di `rawData` supaya kekeliruan
pemetaan bisa ditelusuri tanpa mengunduh ulang.

---



**Status per 10 Agustus 2026: Tahap 1 sudah ditulis, belum pernah dijalankan.**

Kode, skema database, dan halamannya sudah ada. Yang belum:

1. ~~Migrasi belum dijalankan~~ — **sudah, 10 Agustus 2026**, lewat SQL Editor
   Supabase dengan RLS dinyalakan pada ketiga tabel baru. Karena tidak lewat
   Prisma, catatannya disusulkan dengan `prisma migrate resolve --applied`.
2. **Kredensial IMAP belum diisi** — lihat `.env.example` bagian "Mailbox lamaran".
3. **Belum pernah diuji terhadap mailbox sungguhan.** Daftar ujinya di
   `docs/uji-manual.md` bagian G.

Selama env IMAP kosong, aplikasi tetap berjalan penuh — halaman lamaran hanya
menampilkan petunjuk pengisian.

Dicatat 8 Agustus 2026, diperbarui 10 Agustus 2026.

Dokumen ini punya dua bagian. Bagian pertama untuk dibaca siapa saja termasuk
HRD dan manajemen; bagian kedua untuk yang mengerjakan kodenya.

---

# Bagian 1 — Penjelasan untuk semua orang

## Intinya: bisa

Bayangkan email perusahaan itu **gudang surat**. Halaman webmail yang dibuka di
browser bukan gudangnya — itu cuma **satu pintu** untuk melihat isinya.

Yang akan dibuat: **pintu kedua** ke gudang yang sama, khusus untuk aplikasi
rekrutmen. Aplikasi masuk lewat pintu itu, melihat surat lamaran yang datang,
lalu menyalin keterangannya ke dashboard HRD.

Pintu kedua itu dipastikan tersedia — penjelasannya di Bagian 2.

## Kendalanya bukan email, tapi paket langganan server

Aplikasi ini menumpang di layanan bernama Vercel, memakai paket gratis. Di paket
itu **robot pengecek email hanya boleh jalan sekali sehari**. Kalau hanya
mengandalkan robot, lamaran yang masuk pagi ini baru muncul besok.

Jalan keluarnya sederhana: sediakan tombol **"Tarik email sekarang"** di
dashboard. Begitu HRD mau bekerja, tinggal pencet, lamaran masuk saat itu juga.
Robot harian tetap dipasang sebagai cadangan kalau lupa dipencet.

Untuk 500 lamaran sebulan (±17 sehari), cara ini sudah lebih dari cukup. Tidak
perlu naik paket berbayar.

## CV sebaiknya tidak disimpan

Kalau semua CV disimpan, jatah penyimpanan gratis habis dalam **sekitar 6
minggu** dan harus mulai bayar.

Padahal CV-nya toh sudah ada di email. Jadi:

> Aplikasi hanya mencatat **daftarnya** — siapa pengirimnya, kapan, apa judul
> emailnya. Ringan sekali, seperti buku tamu.
>
> Saat HRD menekan "Unduh CV", aplikasi baru mengambilkannya dari email saat itu
> juga.

Ibaratnya: tidak memfotokopi semua berkas lalu menumpuknya di lemari, melainkan
membuat **daftar isi** dan mengambilkan berkas aslinya kalau memang mau dibaca.

Bedanya cuma mengunduh CV butuh 2–5 detik, bukan langsung. Konsekuensinya satu
dan perlu diingat: **email lamaran jangan dihapus dari webmail**, karena CV-nya
ikut hilang.

## Yang diisi otomatis hanya nama dan email

Ini sengaja dibatasi.

Aplikasi mengambil **nama pengirim dan alamat emailnya** — dua hal yang tertulis
rapi di setiap email, jadi hampir tidak mungkin salah.

Isi CV **tidak** dibaca otomatis. Alasannya: bentuk CV orang berbeda-beda, dan
sebagian mengirim CV hasil foto atau scan yang bagi komputer isinya cuma gambar,
tidak terbaca sama sekali. Kalaupun dipaksakan, hasilnya sering meleset.

Jadi CV tetap dibaca manusia. Yang dihemat bukan waktu membaca CV, melainkan
**pekerjaan menyalin-nempel** yang selama ini melelahkan.

Aturan yang tidak boleh dilanggar: hasil pembacaan otomatis apa pun **tidak
boleh dipakai untuk menyaring atau menolak pelamar**. Kesalahan baca akan
berubah jadi kandidat bagus yang tersingkir tanpa ada yang tahu.

## Alur kerja HRD nanti

1. Buka menu **Lamaran Masuk**
2. Pencet **Tarik email sekarang**
3. Daftar pelamar muncul — nama, email, tanggal kirim
4. Klik untuk **mengunduh dan membaca CV**
5. Kalau cocok, pencet **"Jadikan kandidat & buat link test"**
6. Link tes langsung jadi, tinggal dikirim ke pelamar

Sekarang langkah 1–5 dikerjakan manual satu per satu. Langkah 6 sudah otomatis
di aplikasi yang ada.

---

# Bagian 2 — Rancangan teknis

## Temuan

**Webmail-nya Roundcube.** URL yang dipakai HRD berbentuk
`rc.ds.network/?_task=mail&_mbox=INBOX`; parameter `_task` / `_mbox` itu ciri
khas Roundcube. Roundcube sendiri hanyalah klien IMAP, jadi **IMAP dipastikan
aktif** — aplikasi ini cukup jadi klien kedua di server yang sama.

**Bukan Google Workspace, bukan Microsoft 365.** Catatan DNS per 8 Agustus 2026:

```
infarm.co.id.        MX     0 infarm.co.id.
mail.infarm.co.id.   CNAME  infarm.co.id.
infarm.co.id.        A      45.130.230.171
```

MX menunjuk ke domain itu sendiri — pola khas hosting/cPanel. Kalau di baliknya
Google, MX-nya `aspmx.l.google.com`; kalau Microsoft,
`*.mail.protection.outlook.com`.

Konsekuensinya: **tidak ada Gmail API maupun Microsoft Graph**. Tidak ada OAuth,
tidak ada token ber-scope terbatas, tidak ada webhook "ada email baru". Jalan
masuknya IMAP dengan username + password biasa.

**Host IMAP yang dicoba lebih dulu:** `mail.infarm.co.id` port **993** (SSL/TLS).
Belum diverifikasi — angka pastinya ada di panel hosting atau di konfigurasi
Roundcube.

## Keadaan yang membatasi rancangan

| Fakta | Akibatnya pada rancangan |
|---|---|
| Vercel paket **Hobby** | Cron hanya 1×/hari → pemicu utama harus tombol manual |
| Function Vercel berumur pendek | Tidak bisa IMAP IDLE. Wajib polling, dan wajib batch yang bisa dilanjutkan |
| Volume **500 lamaran/bulan** | ±17/hari. Tarik manual sudah memadai |
| Supabase gratis 1 GB | 500 × ~1,5 MB ≈ 750 MB/bulan → **jangan simpan lampiran** |
| Sudah ada alamat khusus lamaran | Risiko kredensial jauh berkurang |

Kalau nanti butuh lebih sering dari sekali sehari tanpa naik paket: cron
eksternal gratis (mis. GitHub Actions) memanggil endpoint yang sama tiap 15
menit, dilindungi `CRON_SECRET`.

## Pemicu

| Pemicu | Kapan | Butuh apa |
|---|---|---|
| Tombol "Tarik email sekarang" | Saat HRD sedang mengurus rekrutmen | Endpoint + sesi HRD |
| Cron harian | Jaring pengaman | `vercel.json` + `CRON_SECRET` |

Endpoint harus **batch dan bisa dilanjutkan**: proses maksimal ±10 email per
panggilan, simpan posisi terakhir, sisanya dikerjakan panggilan berikutnya. Ini
bukan optimasi — 500 email tidak akan selesai dalam satu jalan di dalam batas
waktu function.

## Lampiran: diambil saat diminta, bukan disimpan

| | Simpan lampiran | Ambil saat diminta |
|---|---|---|
| Biaya storage | ~750 MB/bulan, tembus batas | ~0 |
| Kecepatan unduh | Instan | 2–5 detik |
| Kalau email dihapus dari mailbox | Aman | CV ikut hilang |
| Beban keamanan berkas | Penuh | Jauh lebih kecil |

Untuk paket dan volume sekarang, kolom kanan yang dipilih. Kalau nanti butuh
arsip permanen, tinggal menambah tahap penyimpanan tanpa mengubah bagian lain.

Yang disimpan di database cukup metadata plus, bila perlu, teks polos badan
email — hitungan kilobyte.

## Berkas yang akan dibuat

```
prisma/
  + model Application             satu email lamaran
  + model ApplicationAttachment   metadata lampiran (tanpa isi berkas)
  + model MailSyncState           posisi UID terakhir + uidValidity
src/lib/mailbox.ts                koneksi IMAP + parse + dedupe
src/app/api/hrd/mailbox/sync                          tarik batch
src/app/api/hrd/mailbox/[id]/attachment/[part]        alirkan lampiran dari IMAP
src/app/hrd/lamaran/                                  daftar lamaran masuk
```

Dependency baru: `imapflow` (klien IMAP) + `mailparser` (bongkar MIME). Keduanya
JavaScript murni. **Wajib Node runtime, bukan Edge** — Edge tidak bisa membuka
koneksi TCP ke port 993.

## Keputusan teknis yang sudah ditetapkan

- **Dedupe pakai `Message-ID`**, bukan nomor urut pesan. Nomor urut bisa berubah;
  `Message-ID` tetap.
- **Simpan `uidValidity`** bersama UID terakhir. Kalau server mereset
  `uidValidity`, seluruh UID lama tidak berlaku dan sinkronisasi harus mulai dari
  awal — tanpa ini, lamaran bisa terlewat diam-diam.
- **Mailbox tidak dimodifikasi sama sekali** — tidak ditandai terbaca, tidak
  dipindah folder. Tampilan Roundcube HRD tidak boleh terganggu oleh aplikasi.
- **Lampiran selalu disajikan sebagai unduhan** (`Content-Disposition:
  attachment`), tidak pernah ditampilkan langsung di browser. HTML/SVG kiriman
  orang luar yang dibuka inline dari domain sendiri adalah lubang XSS.
- **Nama berkas dari email tidak pernah dipakai sebagai path**, untuk mencegah
  path traversal.

## Keamanan & privasi

- Password IMAP disimpan sebagai environment variable di Vercel. Tidak ada cara
  membatasi aksesnya hanya ke email lamaran — siapa pun yang bisa membaca env
  Vercel bisa membaca **seluruh** isi kotak surat itu. Karena itu wajib memakai
  akun khusus lamaran, bukan kredensial inbox pribadi HRD. **Syarat ini sudah
  terpenuhi.**
- Lampiran dari internet adalah data tidak tepercaya: batasi tipe dan ukuran,
  idealnya dipindai antivirus.
- CV adalah data pribadi dan UU PDP No. 27/2022 sudah berlaku. Menyimpan CV
  dalam jumlah besar memunculkan kewajiban soal dasar pemrosesan, masa retensi,
  dan hak penghapusan. Bukan nasihat hukum — hanya penanda bahwa keputusannya
  tidak semata teknis. Rancangan "tidak menyimpan lampiran" kebetulan juga
  memperkecil persoalan ini.

---

# Yang masih perlu diputuskan

1. **Kalau orang yang sama melamar dua kali, dianggap apa?** Satu kandidat dengan
   banyak lamaran, atau dua kandidat terpisah? `Candidate.email` sekarang
   **belum unik** — [schema.prisma:161](../prisma/schema.prisma#L161) hanya
   `@@index([email])`. Ini memengaruhi skema, jadi harus diputuskan sebelum
   migrasi dibuat.
2. **Konfirmasi host & port IMAP** di panel hosting.
3. **Paket Hobby Vercel resminya untuk keperluan non-komersial** menurut
   ketentuan layanan mereka. Sistem rekrutmen perusahaan kemungkinan termasuk
   komersial. Layak dicek sebelum dipakai produksi.

# Tahap berikutnya (belum diputuskan, jangan dikerjakan dulu)

- **Tahap 2** — baca teks CV untuk mengisi *draf* form data diri, yang tetap
  dikoreksi HRD.
- **Tahap 3** — pakai LLM untuk menstrukturkan pengalaman kerja & pendidikan.

Sebaiknya berhenti di Tahap 1, lihat pemakaian nyatanya sebulan, baru putuskan
Tahap 2 perlu atau tidak.
