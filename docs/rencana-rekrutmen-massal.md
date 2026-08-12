# Rencana pengembangan: rekrutmen massal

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
| 1 | Pasang DMARC, tanya batas kirim, lepas blokir IP kantor | pemegang akun hosting | menunggu Niagahoster | Surat berisiko masuk spam pada volume besar; pengujian lokal terus tersendat |
| 2 | Daftar surat gagal terkirim + kirim ulang | pengembang | ± 1 hari + 1 migrasi | Kandidat hilang diam-diam pada 100 undangan |
| 3 | Konfirmasi kesediaan kandidat | pengembang | ± 1½ hari + 1 migrasi | Link terkirim ke orang yang sudah tidak berminat |
| 4 | Penanda "belum dibuka" di halaman Kandidat | pengembang | ± ½ hari | Undangan yang masuk spam tidak ketahuan |
| 5 | Nama kandidat menimpa tampilan di kartu lamaran | pengembang | ± 2 jam | HRD membaca nama versi header email |
| 6 | HRD bisa memperbaiki data diri kandidat | pengembang | ± ½ hari + 1 migrasi | Salah ketik kandidat permanen, tidak ada yang bisa membetulkan |
| 7 | Rencana kapasitas mailbox | HRD / IT | perlu keputusan | CV lama hilang atau mailbox penuh saat rekrutmen berjalan |

Nomor 1 dikerjakan pemegang akun hosting, bukan pengembang. Semula ditulis
sebagai penghambat yang mendahului semuanya; setelah uji hotspot 12 Agustus 2026
peringkatnya turun — lihat rinciannya di Bagian 1. Yang tersisa genting dari
butir itu hanya **batas kirim per hari**, karena kalau di bawah 100 maka bentuk
pekerjaan nomor 2 harus berubah.

Nomor 2 sudah bisa dimulai tanpa menunggu jawaban hosting.

---

# Bagian 1 — Di luar kode, tapi menentukan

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
| DMARC | ⚠️ tidak ada catatannya — Gmail melaporkan FAIL. Lihat catatan di bawah |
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

### Yang masih perlu ditanyakan

Akses yang tersedia hanya email + password mailbox — **tidak ada akses cPanel dan
tidak ada tim IT di perusahaan**. Jadi ketiga hal di bawah harus lewat pemegang
akun hosting, yang membuka tiket ke Niagahoster:

1. **Lepaskan blokir IP kantor** di firewall server (CSF/cPHulk), dan masukkan ke
   daftar putih.
2. **Pasang catatan DMARC** untuk `infarm.co.id` — satu baris DNS:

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
3. **Berapa batas kirim per jam dan per hari** untuk akun ini? Hosting bersama
   umumnya 100–500 surat per jam, sebagian hanya 200 per hari. Kalau batasnya
   100/hari, undangan saja sudah menghabiskannya.

Kalau batas kirimnya tidak cukup, pilihannya: mencicil pengiriman ke beberapa
hari, atau memakai layanan pengirim lain. Keduanya mengubah bentuk pekerjaan
nomor 2, jadi jawabannya perlu didapat lebih dulu.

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

# Bagian 2 — Pekerjaan pengembangan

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

# Bagian 3 — Keputusan yang masih terbuka

| Pertanyaan | Kenapa perlu dijawab |
|---|---|
| Apakah pelamar yang **tidak lolos screening CV** diberi kabar? | Suratnya sudah jadi tapi dorman (`MAIL_PENOLAKAN_AKTIF`). Ini keputusan kebijakan, bukan teknis. |
| Apakah pelamar yang **tidak lolos tes** diberi kabar? | Sama, dan menambah ±100 surat lagi pada rekrutmen massal — berpengaruh ke batas kirim hosting. |
| Berapa lama CV disimpan sebelum boleh dihapus dari mailbox? | Menentukan pilihan kapasitas di nomor 7. |
| Apakah kolom email di formulir kandidat diisikan otomatis dari alamat lamaran? | Mengurangi salah ketik. Tetap bisa diubah — mengunci akan melarang orang memberi tahu kalau alamatnya keliru. |
| Apakah halaman detail sesi menampilkan **kedua** alamat kalau berbeda? | Sekarang hanya satu yang tampil, jadi ketidakcocokan tidak terlihat sama sekali. |

---

# Bagian 4 — Yang tidak jadi masalah, dan kenapa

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

# Lampiran — keadaan per 12 Agustus 2026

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
