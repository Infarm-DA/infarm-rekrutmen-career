# Catatan uji manual

Daftar periksa untuk fitur yang sudah dibangun tapi **belum pernah dijalankan
sungguhan**. Semuanya baru lolos `npm run typecheck` dan `npm run build` — itu
memeriksa kode, bukan perilaku.

Tandai sendiri sambil menguji. Kalau ada yang tidak sesuai harapan, catat nomor
langkahnya.

**Siapkan dulu:** satu akun HRD tambahan (selain akun Anda) untuk bagian E, dan
satu link kandidat yang berisi ketiga test.

Bagian **A**, **B**, dan **E** paling penting — dua yang pertama karena menyangkut
data kandidat, yang terakhir karena menyangkut siapa yang boleh masuk.

---

## A · Skor dihitung otomatis saat submit

Ini perubahan yang paling sering dipakai sehari-hari.

- [ ] **A1** Kerjakan satu test sampai selesai sebagai kandidat, tekan "Selesai & kirim".
- [ ] **A2** Buka dashboard HRD → kandidat itu. Hasilnya **sudah terhitung** tanpa Anda menekan tombol apa pun.
      Statusnya "Sudah dihitung, menunggu review", bukan "Belum dihitung".
- [ ] **A3** Di daftar kandidat, badge **"Skor belum jadi"** (merah) **tidak** muncul.
- [ ] **A4** Buka halaman hasil → tombol "Hitung ulang" masih ada dan masih berfungsi.
- [ ] **A5** Biarkan satu test kehabisan waktu tanpa ditekan submit. Setelah waktu habis,
      hasilnya juga terhitung otomatis dengan status attempt "Terkirim otomatis (waktu habis)".

**Kalau A2 gagal** — hasil tetap "Belum dihitung" — itu berarti scoring otomatis
melempar error. Jawaban kandidat tetap aman; tekan "Hitung skor" manual, lalu
laporkan supaya penyebabnya dicari di log Vercel.

---

## B · Alur kandidat dari awal (regresi)

Bagian ini bukan fitur baru, tapi paling mahal kalau rusak.

- [ ] **B1** Buka link kandidat di jendela penyamaran. Isi formulir data diri.
- [ ] **B2** Mulai test pertama. Timer berjalan.
- [ ] **B3** **Muat ulang halaman di tengah test.** Timer **tidak** kembali ke awal, jawaban yang sudah diisi masih ada.
- [ ] **B4** Kerjakan sampai selesai, lanjut ke test berikutnya sesuai urutan.
- [ ] **B5** Setelah semua selesai, buka lagi link yang sama → muncul "Test Anda sudah selesai".

---

## C · Kelola sesi

Semuanya di halaman rincian kandidat, panel **Kelola sesi**.

- [ ] **C1 Batalkan** sesi yang belum selesai, isi alasannya. Status berubah jadi "Dibatalkan".
- [ ] **C2** Buka link kandidatnya → muncul "Sesi test ini dibatalkan".
- [ ] **C3 Aktifkan kembali** → link bisa dibuka lagi, dan **jawaban yang sudah masuk masih ada**.
- [ ] **C4 Perpanjang** masa berlaku. Tanggal kedaluwarsa di "Data diri" bertambah sesuai pilihan.
- [ ] **C5 Buat link baru.** Link lama **langsung tidak bisa dibuka** (coba di tab lain yang masih terbuka), link baru bisa, dan progres kandidat tidak hilang.
- [ ] **C6 Tambah waktu** pada test yang **sedang dikerjakan** → sisa waktu di layar kandidat bertambah dalam 15 detik berikutnya.
- [ ] **C7 Tambah waktu** pada test yang **sudah tertutup karena kehabisan waktu** → test terbuka kembali, kandidat bisa melanjutkan, jawaban lama masih ada.
- [ ] **C8 Tambah waktu** pada test yang **belum dimulai** → durasinya bertambah (terlihat di halaman kandidat sebelum menekan "Mulai").
- [ ] **C9** Semua tindakan di atas tercatat di **"Riwayat tindakan pada sesi ini"** di bagian bawah halaman.
- [ ] **C10** Jam pada riwayat itu **sesuai waktu Indonesia Barat**, bukan tujuh jam lebih awal.

C10 penting: server berjalan di UTC, dan ini bagian yang pernah salah.

---

## D · Hasil gabungan & cetak

- [ ] **D1** Buka kandidat yang sudah selesai ketiga test → tombol **"Lihat hasil gabungan"**.
- [ ] **D2** Ketiga test muncul dalam satu halaman. Angkanya **sama persis** dengan yang tertera di halaman hasil masing-masing (bandingkan lewat "Lihat rincian").
- [ ] **D3** Tabel DISC berjudul **"Skor standar"** — pastikan angkanya memang skor standar, bukan tally.
- [ ] **D4** Peringatan dari ketiga test terkumpul di bagian atas, masing-masing diberi nama test-nya.
- [ ] **D5** Tekan **Cetak / simpan PDF**. Pada pratinjau: menu navigasi, tombol, dan tautan "Lihat rincian" **hilang**; kop "Test Rekrutmen Infarm" **muncul**.
- [ ] **D6** **Batang perbandingan Belbin tetap berwarna** di pratinjau cetak — bukan kotak kosong.
- [ ] **D7** Tidak ada kartu test yang terpotong di tengah antar halaman.

D6 gampang terlewat. Kalau batangnya kosong, laporkan — berarti pengaturan
cetak-warna tidak bekerja di browser Anda.

---

## E · Pengguna & keamanan

**Bagian paling penting.** Siapkan dua jendela browser: satu akun admin (Anda),
satu akun HRD biasa di jendela penyamaran.

- [ ] **E1** Sebagai admin, buka menu **Pengguna**. Daftar akun muncul.
- [ ] **E2 Tambah pengguna** baru berperan HRD. Coba password pendek (< 12 karakter) → ditolak dengan pesan jelas.
- [ ] **E3** Coba tambah pengguna dengan email yang **sudah ada** → ditolak dengan pesan "sudah dipakai akun lain".
- [ ] **E4** Login dengan akun baru itu di jendela penyamaran → berhasil, dan **menu "Pengguna" tidak muncul** untuknya.
- [ ] **E5** Akun HRD itu mencoba membuka `/hrd/pengguna` langsung lewat alamat → dilempar balik ke dashboard.
- [ ] **E6 · PALING PENTING.** Sementara akun HRD itu masih terbuka, dari jendela admin **nonaktifkan** akunnya.
      Lalu di jendela HRD, klik menu apa pun → **langsung terlempar ke halaman login**, tidak menunggu berjam-jam.
- [ ] **E7** Akun yang sudah dinonaktifkan mencoba login → ditolak.
- [ ] **E8 Aktifkan kembali** akun itu → bisa login lagi.
- [ ] **E9** Sebagai admin, coba **nonaktifkan akun sendiri** → tombolnya mati.
- [ ] **E10** Sebagai admin, coba **ubah peran sendiri** → pilihannya mati.
- [ ] **E11** Naikkan akun HRD jadi **admin**, lalu turunkan lagi jadi HRD. Keduanya berhasil, dan
      menu **Pengguna** tetap bisa Anda buka sepanjang prosesnya — artinya aplikasi tidak pernah
      kehilangan admin.

      Catatan (13 Agu 2026): langkah ini dulu meminta Anda menurunkan "admin terakhir" dan
      mengharapkan pesan *"satu-satunya administrator"*. Pesan itu **tidak akan pernah muncul**,
      dan itu bukan cacat. Hanya admin aktif yang bisa membuka menu ini, dan ia tidak bisa
      menyasar dirinya sendiri (E9/E10) — jadi siapa pun yang ia turunkan, selalu masih ada
      dirinya sendiri yang tersisa sebagai admin. Cabang pesan itu di `src/lib/users.ts`
      dibiarkan sebagai pengaman berlapis, bukan jalur yang bisa dipicu dari layar.
- [ ] **E12 Atur ulang password** akun lain. Password lama tidak bisa dipakai login, password baru bisa.
- [ ] **E13** Menu **Akun saya** → ganti password sendiri. Isi password sekarang yang **salah** → ditolak.
- [ ] **E14** Ganti password sendiri dengan benar → berhasil, dan Anda **tidak** terlempar keluar.

**E6 adalah inti perbaikan keamanan yang dibuat bersama halaman ini.** Kalau
akun nonaktif ternyata masih bisa berkeliling aplikasi, itu temuan serius —
laporkan segera.

---

## F · Test & norma

Halaman ini hanya membaca, jadi risikonya kecil — tapi angkanya harus benar.

- [ ] **F1** Menu **Test & norma** menampilkan ketiga test dengan jumlah soal yang benar
      (DISC 24, Belbin 7, PAPI 90).
- [ ] **F2** Peringatan "Belum lengkap" pada DISC menyebut **baris kategori belum ada** —
      itu memang keadaan sebenarnya.
- [ ] **F3** Peringatan pada PAPI menyebut **40 dari 60 rentang belum punya deskripsi**.
      Kalau angkanya berbeda, berarti perhitungannya salah — laporkan.
- [ ] **F4** Norma versi lama tampil dengan keterangan "lama", bukan hilang.

## G · Lamaran masuk

**Belum bisa diuji sampai tiga hal ini selesai:** migrasi database dijalankan,
`IMAP_HOST`/`IMAP_USER`/`IMAP_PASSWORD` diisi, dan akun email khusus lamaran siap.

Sebelum itu:

- [ ] **G0** Buka menu **Lamaran masuk** → muncul kotak kuning "Pengaturan mailbox belum diisi",
      tombol tarik mati, dan **tidak ada error**. Bagian aplikasi lain tetap normal.

Setelah kredensial diisi:

- [ ] **G1** Tekan **Tarik email sekarang** → laporan "N lamaran baru".
- [ ] **G2** **Buka Roundcube.** Email yang baru ditarik **masih bertanda belum dibaca** dan
      masih di folder yang sama. Aplikasi tidak boleh mengubah apa pun di mailbox.
- [ ] **G3** Tekan tarik **sekali lagi** → "0 lamaran baru · N dilewati". Tidak ada duplikat.
- [ ] **G4** Unduh satu lampiran → berkasnya **terunduh**, bukan terbuka di dalam browser,
      dan isinya benar.
- [ ] **G5** Kirim email uji **tanpa lampiran** → tetap tercatat, dengan keterangan "tidak punya lampiran".
- [ ] **G6** **Buat link test** dari satu lamaran. Link muncul sekali, statusnya jadi
      "Sudah dibuatkan link", dan tombol "Buka sesinya" mengarah ke sesi yang benar.
- [ ] **G7** Buka link itu sebagai kandidat → **formulir data diri tetap diminta**
      (tidak dilewati), dan email pelamar sudah terisi otomatis.
- [ ] **G8** Kirim email kedua dari **alamat yang sama**, tarik lagi, lalu coba buat link →
      muncul peringatan kuning "sudah pernah dibuatkan link N× sebelumnya".
- [ ] **G9 Abaikan** satu lamaran → statusnya berubah, dan bisa **dibuka lagi**.
- [ ] **G10** Kirim email dengan lampiran **besar** (mis. 5 MB) → penarikan tetap cepat,
      karena isi lampiran tidak ikut diunduh saat menarik.

G2 dan G7 yang paling penting: yang pertama memastikan aplikasi tidak mengganggu
kotak surat HRD, yang kedua memastikan data diri pelamar tetap terkumpul.

### Impor CSV Glints

Bisa diuji **tanpa** kredensial IMAP — hanya butuh migrasi sudah dijalankan.
Kalau belum punya CSV asli dari Glints, buat berkas uji berisi beberapa baris.

- [ ] **G11** Tekan **Impor CSV Glints** → unggah berkas → jumlah baris terbaca benar.
- [ ] **G12** Kolom tertebak otomatis dengan benar (email, nama, posisi). Kalau ada yang salah,
      perbaiki lewat pilihan kolomnya — **pratinjau ikut berubah**.
- [ ] **G13** Periksa pratinjau: nama dan email **tidak tertukar**. Ini kesalahan paling mahal
      pada impor CSV, dan pratinjau ada khusus untuk menangkapnya.
- [ ] **G14** Simpan → laporan "N masuk". Lamaran muncul di daftar dengan lencana **Glints**.
- [ ] **G15** Impor **berkas yang sama sekali lagi** → semuanya "dilewati", tidak ada yang ganda.
- [ ] **G16** Beri satu baris email yang salah tulis (mis. `budi@`) → baris itu **ditolak**
      dengan alasannya, baris lain tetap masuk.
- [ ] **G17** Lamaran Glints menampilkan "CV tidak ikut terbawa dari sumbernya", dan kalau kolom
      link profil dipetakan, ada tautan **Buka di Glints**.
- [ ] **G18 Buat link test** dari lamaran Glints → berjalan sama seperti lamaran email.
- [ ] **G19** Tanggal yang tampil **sesuai tanggal di CSV**, bukan tergeser satu bulan.
      CSV Indonesia memakai hari/bulan/tahun, dan itu kebalikan dari bawaan JavaScript.

G13 dan G19 yang paling gampang lolos dari perhatian, dan keduanya merusak data
tanpa memunculkan error apa pun.

### Catat lamaran manual

Jalur utama kalau paket Glints tidak punya ekspor CSV. Tidak butuh IMAP maupun
berkas apa pun — cukup migrasi sudah dijalankan.

- [ ] **G20** Tekan **Catat lamaran** → isi email saja → **Simpan** berhasil. Sisanya memang
      opsional; yang wajib hanya email.
- [ ] **G21** Tombol Simpan **mati** selama email masih kosong.
- [ ] **G22** Isi email salah tulis (mis. `budi@`) → ditolak dengan pesan yang jelas, isian
      tidak hilang.
- [ ] **G23** Lamaran muncul di daftar dengan lencana **Glints** atau **Diketik manual** sesuai
      pilihan "Sumber lamaran", dan tertulis siapa yang mencatatnya.
- [ ] **G24** Catat email yang **sama** sekali lagi → muncul peringatan kuning berisi daftar
      lamaran sebelumnya, dan penyimpanan **tidak langsung jalan**.
- [ ] **G25** Pada peringatan itu, tekan **Tetap simpan sebagai lamaran baru** → tersimpan
      sebagai lamaran kedua. Ini memang boleh: satu orang bisa melamar dua posisi.
- [ ] **G26** Setelah simpan berhasil, isian kosong kembali tapi **pilihan sumber tetap** —
      supaya bisa mencatat beberapa pelamar berturut-turut.
- [ ] **G27** Isi "Tanggal melamar" → tanggal yang tampil di daftar **sama persis**, tidak
      mundur sehari.
- [ ] **G28** Kosongkan tanggal → tersimpan sebagai hari ini, bukan gagal.
- [ ] **G29** Isi "Link CV atau profil" → muncul tautan **Buka di …** pada kartu lamarannya.
- [ ] **G30 Buat link test** dari lamaran yang diketik manual → berjalan sama seperti lainnya.

G24 yang paling penting: tanpa peringatan itu, satu pelamar gampang tercatat
dua kali oleh dua orang HRD yang berbeda, lalu dikirimi dua link test.

### Screening CV

- [ ] **G31** Daftar terbuka pada saringan **Belum discreening**, dan tiap saringan menampilkan
      jumlahnya masing-masing.
- [ ] **G32** Tekan **Tidak lolos** → muncul pilihan alasan. Pilih salah satu → lamaran pindah ke
      saringan **Tidak lolos**, dan alasannya tertulis di kartunya.
- [ ] **G33** Pilih alasan **Lainnya…** → tombol simpan **mati** sampai alasannya diketik.
- [ ] **G34** Tekan **Buka lagi** pada lamaran yang tidak lolos → kembali ke Belum discreening.
- [ ] **G35** Panel "Tidak lolos" dan panel "buat link" **tidak pernah terbuka bersamaan**.
- [ ] **G36** Setelah semua lamaran diputuskan, saringan Belum discreening berbunyi "Semua sudah
      diputuskan", bukan halaman kosong tanpa penjelasan.

## H · Navigasi

- [ ] **H1** Menu aktif menyala sesuai halaman yang dibuka.
- [ ] **H2** Saat membuka **rincian sesi** atau **halaman hasil**, menu "Kandidat" tetap menyala.
- [ ] **H3** Peran tertulis "Administrator" / "HRD", bukan tulisan huruf besar seperti `ADMIN`.
- [ ] **H4** Logo Infarm tampil di sidebar dan di halaman masuk.
- [ ] **H5** Setelah berhasil masuk, sidebar **langsung muncul** tanpa perlu memuat ulang halaman.

## I · Keputusan setelah test

Butuh migrasi `20260811000000_keputusan_hasil_test` sudah dijalankan, dan minimal
satu kandidat yang hasilnya sudah keluar.

Panelnya ada di halaman **rincian kandidat**, di bawah judul.

- [ ] **I1** Pilih **Lanjut interview** → Simpan → tersimpan, tertulis siapa yang memutuskan
      beserta waktunya.
- [ ] **I2** Kembali ke daftar Kandidat → muncul lencana hijau **Lanjut interview** pada baris itu.
- [ ] **I3** Pilih **Tidak lolos test** dengan alasan kosong → **tombol Simpan mati**.
- [ ] **I4** Isi alasannya → tombol hidup, tersimpan, alasannya tampil di panel.
- [ ] **I5** **Ubah keputusan** → ganti pilihan → Simpan → berubah, termasuk lencananya di daftar.
- [ ] **I6** **Cabut** → keputusan hilang, lencana di daftar ikut hilang.
- [ ] **I7** Buka kandidat yang **belum menyelesaikan test apa pun** → muncul kotak kuning
      penjelasan, bukan pilihan keputusan.
- [ ] **I8** Bagian **Riwayat** pada halaman itu mencatat keputusannya sebagai baris baru.
- [ ] **I9** Menekan **Konfirmasi hasil benar** di halaman hasil **tidak** mengubah keputusan
      rekrutmen — keduanya memang terpisah.

I3 yang paling penting. Itu satu-satunya yang memaksa alasan penolakan tercatat;
kalau bisa dilewati, pertanyaan "kenapa saya tidak lanjut" beberapa bulan
kemudian tidak ada yang bisa menjawab.

### Label SPV HRD

- [ ] **I10** Tombol di halaman hasil berbunyi **"Tandai untuk review SPV HRD"**, bukan
      "psikolog".
- [ ] **I11** Menekannya memunculkan isian **"Catatan untuk SPV HRD"**.
- [ ] **I12** Lencana statusnya berbunyi **"Ditandai untuk SPV HRD"**.
- [ ] **I13** Riwayat menuliskan "menandai untuk review SPV HRD".

Peringatan dari mesin penilai (mis. "perlu penilaian psikolog" pada profil DISC
yang datar) memang **tetap** menyebut psikolog — itu menerangkan jenis keahlian
yang dibutuhkan, bukan nama jabatan peninjaunya.

## J · Undangan test lewat email

### Pilihan test mengikuti riwayat posisi

Bisa diuji **tanpa** pengaturan SMTP.

- [ ] **J1** Tekan "Lolos — buat link test" pada lamaran yang posisinya **belum pernah**
      dibuatkan link → berbunyi "Belum ada riwayat test untuk posisi ini", dan
      **tidak ada satu pun yang tercentang**.
- [ ] **J2** Pilih sebagian saja (mis. DISC + PAPI, tanpa Belbin) → buat linknya.
- [ ] **J3** Catat lamaran baru dengan **posisi yang persis sama** → tekan tombol yang sama →
      berbunyi "Mengikuti pilihan terakhir untuk posisi …", dan **DISC + PAPI tercentang,
      Belbin tidak**.
- [ ] **J4** Ubah centangnya sebelum membuat link → yang terpakai adalah pilihan baru, bukan
      riwayatnya.

J1 dan J3 yang paling penting. Kalau centangnya salah, kandidat menerima test
yang tidak seharusnya — dan baru ketahuan setelah mereka mengerjakannya.

### Sebelum SMTP diisi

- [ ] **J5** Halaman Lamaran menampilkan kotak kuning "Pengaturan pengiriman email belum diatur".
- [ ] **J6** Membuat link tetap **berhasil**, dan muncul peringatan bahwa emailnya belum
      terkirim — **dengan linknya tetap tampil untuk disalin**.

J6 adalah jaring pengaman terpenting di seluruh alur ini: signature link tidak
pernah disimpan, jadi link yang tidak sempat disalin hilang selamanya.

### Setelah SMTP diisi

Uji dulu di komputer sendiri, jangan langsung di Vercel — cPanel memblokir
alamat yang gagal login berulang kali.

- [ ] **J7** Buat link untuk lamaran beralamat email milik Anda sendiri → surat masuk.
- [ ] **J8** Nama pengirimnya sesuai `SMTP_FROM_NAME`, bukan alamat mentah.
- [ ] **J9** Isi suratnya memuat nama test yang benar, tautannya, dan batas berlakunya
      dalam WIB.
- [ ] **J10** Tautan di surat **benar-benar bisa dibuka** dan langsung masuk ke halaman test.
- [ ] **J11** Layar HRD berbunyi "Undangan sudah dikirim ke …", **dan linknya tetap tampil**
      sebagai salinan cadangan.
- [ ] **J12** Riwayat sesi mencatat "Undangan test dikirim ke …".
- [ ] **J13** Periksa **folder spam** — kalau masuk situ, `SMTP_FROM_EMAIL` biasanya berbeda
      domain dengan `SMTP_USER`.
- [ ] **J14** Salah tulis `SMTP_PASSWORD` sengaja → link **tetap dibuat**, muncul peringatan
      gagal kirim beserta sebabnya, dan linknya tetap bisa disalin. Kembalikan sandinya
      setelah itu.

J14 memastikan aturan pokoknya berlaku: kegagalan kirim tidak boleh
menggagalkan pembuatan link.

### Surat penolakan (dorman)

- [ ] **J15** Selama `MAIL_PENOLAKAN_AKTIF` belum "true", menandai lamaran **tidak lolos**
      hanya tercatat di aplikasi — **tidak ada email yang terkirim**. Pastikan dengan
      memeriksa kotak masuk alamat uji.
- [ ] **J16** Halaman Lamaran menerangkan bahwa surat penolakan sedang dimatikan.
- [ ] **J17** Kalau nanti dinyalakan: suratnya **tidak memuat alasan internal** seperti
      "pengalaman belum mencukupi" — alasan itu untuk HRD, bukan untuk pelamar.

---

## K · Form screening lewat WhatsApp

Belum pernah dijalankan sama sekali. **Jalankan migrasinya dulu**
(`npx prisma migrate deploy`) — tanpa itu tombol dan halamannya pasti gagal
karena tabelnya belum ada.

Tautannya diterbitkan dari tombol **Kirim form screening** di kartu lamaran
(`/hrd/lamaran`). Bagian ini menguji dua sisi sekaligus: layar HRD dan halaman
yang dibuka pelamar.

### Penyiapan

- [ ] **K1** Terbitkan dulu satu form screening di `/hrd/screening`. Sebelum itu,
      panel tombolnya harus mengatakan bahwa naskahnya belum ada — dan **tidak**
      menampilkan tombol "Terbitkan tautan" sama sekali.
- [ ] **K2** Isi `jabatan` dan `posisi` pada minimal satu lowongan aktif di
      `/hrd/lowongan`, supaya kedua kotak pilihan di form kandidat ada isinya.

### Sisi HRD — menerbitkan & mengirim

- [ ] **K1a** Buka `/hrd/lamaran`, pilih satu lamaran yang nomornya benar, tekan
      **Kirim form screening**. Nomor tampil dalam bentuk `+62 …` beserta nomor asli
      yang tercatat, supaya bisa dibandingkan.
- [ ] **K1b** Pilih masa berlaku, tekan **Terbitkan tautan**. Muncul tautannya, naskah
      pesan yang sudah terisi (nama & posisi pelamar, tanggal batas), dan tombol
      **Buka WhatsApp**.
- [ ] **K1c** Sunting satu kalimat pada naskahnya, lalu tekan **Buka WhatsApp** →
      WhatsApp terbuka ke nomor yang benar, dengan naskah **hasil suntingan** Anda,
      dan **belum terkirim** — Anda sendiri yang menekan kirim.
- [ ] **K1d** Kembali ke daftar lamaran. Kartu itu sekarang punya kolom
      **Screening WA** berbunyi "terkirim, belum dibuka".
- [ ] **K1e** Tutup panelnya lalu buka lagi → tautannya **tidak ditampilkan lagi**.
      Yang tersimpan hanya sidiknya; kalau hilang, terbitkan yang baru.
- [ ] **K1f** Pada lamaran yang nomornya kosong atau ganda (mis. berisi dua nomor
      dipisah garis miring), tombol **Buka WhatsApp** tidak muncul, alasannya tertulis,
      dan tautannya **tetap** bisa disalin.

### Alur normal

- [ ] **K3** Buka tautannya di jendela penyamaran. Naskah perjanjian tampil utuh,
      nama & email sudah terisi dari lamaran, dan tanggal batas pengisian tertulis
      jelas di bawah judul.
- [ ] **K4** Tanggal batas itu **sesuai jam Indonesia**, bukan mundur satu hari.
- [ ] **K5** Tekan tombol setuju tanpa mencentang persetujuan → ditolak, dengan
      keterangan bahwa centangnya belum diisi.
- [ ] **K6** Kosongkan email, tekan kirim → keterangan merah muncul **di bawah kotak
      emailnya**, bukan sebagai satu pesan umum.
- [ ] **K7** Isi email tanpa `@` → ditolak juga.
- [ ] **K8** Isi semuanya dengan benar, centang persetujuan, kirim → muncul halaman
      "Terkirim" beserta kalimat penutup yang disusun HRD.
- [ ] **K9** Buka lagi tautan yang sama → muncul "jawaban Anda sudah kami terima"
      **beserta tanggalnya**, dan naskah yang disetujui masih bisa dibaca ulang lewat
      tautan "Baca ulang naskah yang Anda setujui".

### Menyatakan tidak bersedia

- [ ] **K10** Terbitkan tautan baru untuk lamaran yang sama. Buka **tautan yang lama**
      → sudah tidak bisa dipakai (masa berlakunya dimatikan saat yang baru diterbitkan).
- [ ] **K11** Pada tautan yang baru, tekan tulisan "tidak bersedia" → **tidak langsung
      jadi**, muncul konfirmasi "Setelah ini tautan tidak bisa dibuka lagi. Yakin?".
- [ ] **K12** Tekan "Batal, saya lanjut mengisi" → kembali ke form, isian yang sudah
      diketik masih ada.
- [ ] **K13** Tekan lagi lalu lanjutkan dengan alasan dikosongkan → tercatat, dan
      membuka ulang tautannya menyebut "Anda menyatakan tidak bersedia melanjutkan".

### Yang tidak boleh terjadi

- [ ] **K14** Ubah satu huruf pada tautannya → ditolak sebagai tautan tidak sah,
      **tanpa** menyebut nama tabel, kolom, atau pesan error teknis apa pun.
- [ ] **K15** Ambil tautan **tes** yang masih berlaku, ganti `/t/` jadi `/s/` → ditolak.
      Kebalikannya (`/s/` jadi `/t/`) juga ditolak. Kedua saluran memakai kunci berbeda.
- [ ] **K15a** Isi nomor seorang pelamar dengan nomor telepon rumah (mis. `0215551234`)
      → tombol WhatsApp **tidak** muncul. Yang tidak boleh terjadi: aplikasi menebak
      lalu membuka WhatsApp ke nomor yang bukan miliknya.
- [ ] **K16** Buka tautan screening, lalu **tanpa menekan apa pun** tutup halamannya.
      Buka lagi → masih bisa diisi. Membuka tidak boleh menghabiskan tautannya.
- [ ] **K17** Terbitkan tautan lalu ubah masa berlakunya jadi 1 hari; setelah lewat,
      halamannya menolak dengan keterangan masa berlaku habis, bukan error.

### Kalau lowongan belum dirinci

- [ ] **K18** Matikan `jabatan` & `posisi` pada semua lowongan aktif (atau uji sebelum
      K2 dikerjakan). Buka form → muncul kotak kuning yang menerangkan kedua isian itu
      dilewati, dan form **tetap bisa dikirim**. Kandidat tidak boleh terjebak oleh
      pekerjaan yang belum diselesaikan HRD.

---

### Sisi HRD — meninjau jawaban yang masuk

Semuanya di menu **Jawaban screening**.

- [ ] **K19** Setelah satu kandidat mengirim jawabannya (K8), menu **Jawaban
      screening** memunculkan **lencana merah berisi 1**. Lencana itu yang menjaga
      jawaban tidak terlantar — tanpa dia, tidak ada yang mengabari HRD.
- [ ] **K20** Buka halamannya. Saringan bawaan **Menunggu ditinjau**, dan kandidat
      tadi ada di situ dengan lencana tahap "Menunggu tinjauan HRD".
- [ ] **K21** Jawaban tiap pertanyaan tampil lengkap beserta pertanyaannya. Pertanyaan
      **wajib yang kosong** ditandai kuning; pertanyaan tidak wajib yang dilewati
      tertulis abu-abu "tidak dijawab". Keduanya harus bisa dibedakan.
- [ ] **K22** Isi form sebagai kandidat lain, tapi **pilih posisi yang berbeda** dari
      lowongan yang tercatat pada lamarannya → di halaman ini muncul kotak kuning
      "Pilihan kandidat berbeda dari yang tercatat" beserta keduanya.
- [ ] **K23** Tekan **Tinjau jawaban ini**, isi catatan, tekan **Lanjut ke tes**.
      Lencananya hilang, barisnya pindah ke saringan "Sudah diputuskan", dan
      keterangan siapa memutuskan beserta waktunya muncul.
- [ ] **K24** **Tidak ada email yang terkirim** ke kandidat karena keputusan itu, dan
      **tidak ada link tes yang dibuat** — periksa di halaman Kandidat. Link tes
      tetap dibuat manual dari halaman Lamaran masuk.
- [ ] **K25** Tekan **Ubah keputusan** lalu pilih **Cadangan** → tersimpan, dan
      catatan lama masih terbaca di kotaknya saat panel dibuka.
- [ ] **K26** Pada kandidat yang menyatakan **tidak bersedia** (K13): tombol tinjauan
      **tidak muncul**, dan alasan yang dia tulis tampil apa adanya.
- [ ] **K27** Pada tautan yang **belum dijawab**: tombol tinjauan juga tidak muncul.
      Yang tidak boleh terjadi: HRD memutuskan atas isian yang belum ada — jawaban
      yang datang belakangan tidak akan pernah dibaca siapa pun.
- [ ] **K28** Catatan HRD **tidak pernah sampai ke kandidat**. Buka ulang tautan
      screening-nya dan pastikan catatan itu tidak muncul di layar pelamar.

---

## L · Halaman lamaran: tab & tindakan massal

Belum pernah dijalankan. **Jalankan migrasinya dulu** — tanpa `LOLOS_CV`, tombol
"Tandai lolos CV" gagal dengan pesan dari database.

### Tab

- [ ] **L1** Buka `/hrd/lamaran`. Ada sebelas tab dengan angkanya masing-masing, dan
      tab yang **menunggu HRD** diberi titik hijau.
- [ ] **L2** Jumlahkan angka seluruh tab → hasilnya **sama dengan jumlah lamaran yang
      ditampilkan**. Kalau lebih besar, ada lamaran yang muncul di dua tab, dan itu
      kerusakan yang paling penting dilaporkan dari bagian ini.
- [ ] **L3** Tekan **Tandai lolos CV** pada satu lamaran → ia **pindah sendiri** dari
      tab "Belum screening" ke "Lolos CV", dan **tidak ada email yang terkirim**.
- [ ] **L4** Kirim tautan screening ke orang itu (bagian K) → pindah ke "Dikirim WA".
      Setelah dia mengisi → pindah ke "Form masuk". Setelah ditinjau lanjut → "Siap
      dikirim tes". Setelah dibuatkan link → "Dikirim tes".
- [ ] **L5** Buka tab "Interview & sesudahnya" pada kandidat yang sudah diputuskan
      lanjut interview → ia ada di situ, **tidak** menumpuk di "Tes selesai".
- [ ] **L6** Tekan **Batalkan lolos CV** → kembali ke "Belum screening".
- [ ] **L7** Kalau ada lebih dari 300 lamaran: muncul keterangan kuning bahwa yang
      ditampilkan hanya sebagian dan angka tab dihitung dari yang ditampilkan.
      **Yang tidak boleh terjadi**: angka tab yang terlihat lengkap padahal bukan.
- [ ] **L8** Kalau ada kandidat yang dibuatkan link tes tanpa lamaran: muncul
      keterangan berapa orang, beserta tautan ke halaman Kandidat.

### Penanda diam

- [ ] **L9** Pada tab "Dikirim WA" atau "Dikirim tes", baris yang sudah menunggu
      lebih dari sehari diberi penanda **"diam N hari"**; yang melewati 7 hari
      berwarna kuning.
- [ ] **L10** Pada tab yang menunggu HRD (mis. "Belum screening"), penanda itu
      **tidak muncul** — yang diam di situ kita sendiri, bukan pelamarnya.

### Tindakan massal

- [ ] **L11** Centang tiga lamaran di tab "Belum screening" → muncul bilah
      "3 dipilih" beserta tombolnya.
- [ ] **L12** Tekan **Tandai lolos CV** → kemajuannya terlihat (1/3, 2/3, 3/3),
      ketiganya pindah tab, dan centangannya kosong kembali.
- [ ] **L13** Centang beberapa lamaran, lalu **ganti tab** → centangannya hilang.
      Yang tidak boleh terjadi: tindakan massal mengenai orang dari tab lain yang
      tidak sedang dilihat.
- [ ] **L14** Tekan **Pilih semua yang ditampilkan** → yang tercentang hanya yang
      ada di tab itu, bukan seluruh lamaran.
- [ ] **L15** Tekan **Tidak lolos…** pada beberapa lamaran. Kalau surat penolakan
      sedang **menyala**, kalimat konfirmasinya menyebut **berapa alamat email** yang
      akan dikirimi dan bahwa surat tidak bisa ditarik kembali.
- [ ] **L16** Jalankan, lalu periksa halaman **Surat belum terkirim** — surat yang
      gagal muncul di situ, tidak hilang diam-diam.
- [ ] **L17** Kalau satu baris gagal (mis. lamaran itu sudah dibuatkan link oleh
      orang lain di tab sebelah), pesan gagalnya **menyebut namanya**, dan sisanya
      tetap terproses.
- [ ] **L18** Tombol WhatsApp dan "Buat link tes" **tidak ada** di bilah massal —
      keduanya memang harus satu per satu.

### Jendela mengambang

- [ ] **L19** Tekan **+ Catat lamaran** → terbuka sebagai jendela di atas halaman,
      dan **tabel di belakangnya tidak bergeser**.
- [ ] **L20** Tekan **Esc** → tertutup. Tekan latar gelapnya → tertutup.
- [ ] **L21** Isi sebagian form, lalu **pilih teks di dalamnya dengan menggeser
      mouse** dan lepaskan di luar kotak → jendelanya **tetap terbuka** dan isian
      yang sudah diketik tidak hilang.
- [ ] **L22** Sama untuk **Impor CSV Glints**.

---

## Yang sudah diketahui dan bukan kerusakan

Tiga hal ini memang begitu adanya — tidak perlu dilaporkan:

1. **Mengganti password tidak mengusir sesi yang sedang berjalan.** Untuk itu, nonaktifkan akunnya.
2. **Tombol "Keluar"** menampilkan halaman konfirmasi bawaan NextAuth yang berbahasa Inggris dan tanpa gaya.
3. **Browser menambahkan kop & kaki halamannya sendiri** saat mencetak (alamat, tanggal, nomor halaman). Bisa dimatikan lewat "More settings → Headers and footers".
