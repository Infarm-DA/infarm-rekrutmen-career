# Catatan uji manual

Daftar periksa uji TANGAN. Sejak 21 Oktober 2026 sebagian besar alur yang
lewat database sudah diuji otomatis oleh `npm run uji:alur` ke staging (tabel
di bawah); yang tetap perlu tangan didaftar di "Tetap MANUAL".

> **Nama menu di butir-butir lama berkas ini sebagian USANG** (ditulis sebelum
> menu Oktober 2026). Menu sekarang: Kandidat · Progress rekrutmen · Surat belum
> terkirim · Pengaturan lowongan · Template pesan · Psikotes — padanan lengkapnya
> di bagian "Alamat & letak berubah". Uji selalu di **Preview staging** (lencana
> STAGING), dengan akun `uji.*@contoh.test` — bukan dengan kandidat sungguhan.

Tandai sendiri sambil menguji. Kalau ada yang tidak sesuai harapan, catat nomor
langkahnya.

**Siapkan dulu:** satu akun HRD tambahan (selain akun Anda) untuk bagian E, dan
satu link kandidat yang berisi ketiga test.

Bagian **A**, **B**, dan **E** paling penting — dua yang pertama karena menyangkut
data kandidat, yang terakhir karena menyangkut siapa yang boleh masuk.

Bagian **IL** (22 September 2026) masih berguna untuk template WhatsApp
interview dan Tidak lolos; tombol "Jadwalkan interview" di Lolos CV yang
diujinya **sudah dibuang 20 Oktober 2026** — lowongan tanpa psikotes langsung ke
tab Interview ("Atur jadwal & kirim").

## Yang sekarang OTOMATIS — `npm run uji:alur` (21 Oktober 2026)

Sejak ada database staging, alur lewat database tidak lagi hanya bisa diuji
tangan. `npm run uji:alur` (lihat "Staging & uji alur" di CLAUDE.md) menjalankan
skenario di bawah ke **staging saja** dan menulis laporan per skenario di
`uji/hasil/laporan.md`. Bagian di berkas ini yang tercakup cukup diulang
tangan sesudah perubahan BESAR pada layarnya — perilakunya sudah dikunci.

| Skenario `uji:alur` | Menggantikan butir |
|---|---|
| 1 Jalur lengkap: Inbox → Lolos CV → Psikotes → 5 tes dinilai → Tinjau hasil → Tes teknis | A1–A5, B (alur kandidat), L "Kirim link tes", I keputusan |
| 2 Prescreening WA + **gerbang psikotes** tanpa "Lanjut" | K alur normal (versi WA), gerbang 20 Okt |
| 3 Prescreening aplikasi + SoW: setuju / tidak bersedia, tinjau, Tidak lolos wajib catatan | K "Alur normal", "Menyatakan tidak bersedia", "Meninjau jawaban" |
| 4 Tanpa psikotes: ke Tes teknis / langsung Interview + surat internal | IL4–IL15 (bagian alurnya, bukan pemilih jam) |
| 5 Tidak lolos di SETIAP tahap, sedang dikerjakan ditolak, Mengundurkan diri, Cadangan | IL19–IL22, L "Satu tab, satu tindakan utama" |
| 6 Perubahan di tengah jalan (paket, Sesuaikan tes, prescreening dilepas, mode diganti, P10, lowongan ditutup, tes dimatikan) | peta-dampak §2–§6 — sebelumnya tidak pernah diuji |
| 7 Norma baru: tanpa hitung ulang · hitung ulang "jangan ubah terkirim" · "perbarui juga", `/u` beku | F (norma), LH (kirim hasil) bagian bekunya |
| 8 HRD biasa memanggil setiap aksi admin lewat API → ditolak, database tidak berubah | E (izin) bagian API |
| 9 Dua HRD menyunting Rincian lowongan → peringatan "sudah diubah orang lain" | — (baru) |
| 10 Pengaman surat staging: semua tertahan, semua tujuan `@contoh.test` | — (baru) |
| 11 Alamat lama `/hrd/lowongan`, `/hrd/screening`, `/hrd/tes`, `/hrd/simulasi` → 308 ke tab yang benar, query terbawa | — (baru, 22 Oktober 2026) |
| penutup `cek:konsistensi` ke staging BERES | — |

Uji yang mengunci baris peta-dampak yang **masih belum dijaga** dilaporkan
kuning **TEMUAN DIKETAHUI**, bukan hijau — saat ini tidak ada: P2 & P6 ditutup
F2 (22 Oktober 2026) dan, seperti P10, diuji sebagai perilaku yang benar.

Ditambahkan F1–F2 (22 Oktober 2026): skenario 6 "Gabungkan lowongan" (user
peminta, tautan hasil, prescreening, template ikut pindah), "Terbitkan link
baru di halaman sesi" (lencana sampai terkirim), dan "izin Terima … dicabut"
(`/u/` menyempit); skenario 9 simpanan Rincian BERBARENGAN; skenario 9b dua HRD
mencatat keputusan prescreening WA.

**Tetap MANUAL**, karena uji otomatis memang tidak bisa menilainya:

- **Tampilan**: tata letak, warna, huruf, ponsel, cetak (D, H, KL, bagian
  tampilan L) — uji alur hanya memeriksa bahwa baris/tombol/lencana ada.
- **Runner tes kandidat dengan tangan**: aba-aba suara Kraepelin, video
  instruksi, perbesar gambar CFIT, tombol kembali yang tidak ada — uji alur
  menjawab lewat API tanpa memutar apa pun (M, B bagian layar).
- **Surat sungguhan sampai ke kotak masuk** (J "Setelah SMTP diisi", tampilan
  HTML surat) — di staging surat ditahan; uji ini dengan `MAIL_ALIHKAN_KE` ke
  alamat Anda sendiri, atau di produksi dengan alamat Anda sendiri.
- **WhatsApp sungguhan**: membuka `wa.me` di ponsel, nomor yang salah ketik.
- **Penarikan email (IMAP) dan impor CSV Glints** (G) — `uji:alur` tidak menariknya;
  Preview staging bisa menarik dari kotak uji sendiri ("email B"), lihat CLAUDE.md
  "Preview dengan kotak uji sendiri".
- **Pemilih jam 24 jam, jendela konfirmasi, salah klik** (IL5–IL9, penegasan kirim).
- **Login/sesi**: akun dinonaktifkan di tengah sesi, ganti password (E bagian sesi).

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
- [ ] **F3** Norma PAPI yang aktif adalah **`PAPI_KATEGORI` v3** dengan **81 rentang**,
      semuanya berdeskripsi — tidak ada peringatan "belum punya deskripsi".
      Kalau angkanya berbeda, berarti normanya belum diimpor ulang — laporkan.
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

## KL · Halaman Lowongan (bentuk kartu, 26 Agustus 2026)

Tabel tujuh kolomnya diganti kisi kartu + formulir menetap di kanan. Yang diuji
di sini **bentuknya**, bukan aturannya — aturan masa buka tetap diuji
`npm run cek:lowongan`.

- [ ] **KL1** Isi **hanya nama** di formulir kanan → tombol **Buka lowongan**
      menyala, dan lowongannya terbentuk. Nama di bawah 2 huruf → tombol mati.
- [ ] **KL2** Isi nama + jenjang + posisi + jumlah dicari + kedua tanggal →
      **satu tekan** menghasilkan lowongan yang sudah lengkap rinciannya. Kartunya
      langsung menampilkan semuanya.
- [ ] **KL3** Isi tanggal tutup **lebih awal** dari tanggal buka → lowongannya
      **tetap terbentuk**, tapi muncul kabar merah bahwa rinciannya belum
      tersimpan beserta ajakan memperbaikinya lewat tombol Rincian. Periksa bahwa
      lowongannya memang ada di daftar.
- [ ] **KL4** Kotak pencarian menyaring menurut nama, jenjang, dan posisi.
      Hitungan **"Menampilkan N dari M"** ikut berubah.
- [ ] **KL5** **Saklar** di pojok kartu menutup lowongan sekali tekan; kartunya
      meredup dan lencana statusnya berubah. Tekan lagi → terbuka kembali.
- [ ] **KL6** Tombol **Rincian** membuka **jendela mengambang** yang menyebut nama
      lowongannya di kepala. Esc menutup; menekan latar gelap menutup; menekan di
      dalam isinya **tidak** menutup.
- [ ] **KL7** Kotak ringkasan di kartu berlatar **amber** selama naskahnya belum
      dipilih atau belum terbit, dan **abu** kalau sudah. Tautan "Atur di Dokumen
      & Form" membuka halaman yang benar.
- [ ] **KL8** Tombol **Gabungkan** hanya untuk admin, dan hanya kalau ada lebih
      dari satu lowongan.
- [ ] **KL9** Sebagai **admin**, tombol **Hapus** muncul di **setiap** kartu —
      termasuk lowongan yang sudah punya lamaran. Sebagai HRD biasa, tombolnya
      tidak ada, dan keterangan "Cara kerja halaman ini" menyebutkan bahwa
      Hapus & Gabungkan khusus administrator.
- [ ] **KL10** Tekan Hapus pada lowongan yang **belum pernah dipakai** → kotak
      **merah** meminta penegasan. Menekan **Hapus sekarang** benar-benar
      menghapusnya dan muncul kabar hijau. **Batal** menutup kotaknya tanpa
      menghapus apa pun.
- [ ] **KL11** Tekan Hapus pada lowongan yang **sudah punya lamaran atau
      kandidat** → kotak **amber** menyebutkan berapa lamaran dan berapa
      kandidat yang menunjuknya, lalu menyarankan **Tutup** atau **Gabungkan**.
      **Tidak ada tombol hapus di kotak itu** — hanya "Mengerti".
- [ ] **KL12** Menekan Hapus **tidak langsung menghapus**. Periksa ini
      terang-terangan: satu tekan pada tombol Hapus tidak boleh mengubah apa pun
      sebelum penegasannya ditekan.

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

### Penyiapan — pustaka naskah & form (22 Agustus 2026)

Sejak pustaka dipecah, penyiapannya **dua langkah**: menyusun isinya, lalu
memilih kombinasinya per lowongan. Melewatkan langkah kedua adalah kekeliruan
yang paling mungkin terjadi, jadi diuji tersendiri.

Sejak **26 Agustus 2026** keduanya di halaman yang sama, `/hrd/screening` — lihat
KP4 di bawah.

> **Alamat & letak berubah (H1–H2, 20 Oktober 2026; alamat lama dialihkan
> permanen sejak 22 Oktober 2026).** `/hrd/screening` →
> `/hrd/pengaturan-lowongan?tab=dokumen` (chip Prescreening · Tes teknis ·
> Formulir data diri); `/hrd/lowongan` → `/hrd/pengaturan-lowongan?tab=lowongan`.
> Tab **Pemetaan lowongan** sudah tidak ada: naskah, form, dan paket tes satu
> lowongan dipilih di halaman **Rincian lowongan**
> (`/hrd/pengaturan-lowongan/[id]`), satu tombol "Simpan perubahan". Langkah
> KP1–KP7 di bawah dibaca dengan letak baru itu; chip `•` per lowongan (KP4a)
> dan angka amber tab Pemetaan (KP4d) ikut hilang bersama tabnya.

- [ ] **KP1** Di Pengaturan lowongan → Dokumen (dulu `/hrd/screening`), sub-tab **Naskah perjanjian**: tekan
      **+ Tambah naskah**. Isinya harus **kosong** — bukan contoh naskah. Beri
      judul, tempel naskahnya, **Terbitkan**. Tanpa judul atau tanpa naskah,
      tombol Terbitkan harus mati beserta daftar alasannya.
- [ ] **KP2** Sub-tab **Form**: tambah satu form **Pertanyaan lanjutan** dan satu
      **Penilaian kompetensi**. Form **tanpa satu pertanyaan pun harus DITOLAK**
      saat diterbitkan — berbeda dari perilaku sebelum pustaka ada.
- [ ] **KP3** Tambah satu pertanyaan berbentuk **Tautan (portofolio)** di form
      kompetensi.
- [ ] **KP4** Sub-tab **Pemetaan lowongan**: pilih satu lowongan aktif, lalu
      naskahnya, kedua form tadi, dan paket tesnya. Atur urutannya lewat ▲▼,
      **Simpan pemetaan**. Ringkasan di kanan harus berubah mengikutinya.
- [ ] **KP4a** Ganti chip ke lowongan lain **tanpa menyimpan** → chip yang
      ditinggalkan bertanda `•`, dan kembali ke sana **pilihannya masih utuh**.
- [ ] **KP4b** Tombol **Simpan pemetaan** **mati** kalau tidak ada yang diubah,
      dan berbunyi "Tidak ada perubahan".
- [ ] **KP4c** Lowongan yang sudah **ditutup** tetap muncul di daftar chip,
      bertanda "ditutup".
- [ ] **KP4d** Angka pada tab **Pemetaan lowongan** berlatar **amber** selama ada
      lowongan yang masih dibuka tapi belum memilih naskah.
- [ ] **KP4e** Di Pengaturan lowongan → Lowongan (dulu `/hrd/lowongan`), kolom **Dokumen & tes** menampilkan naskah,
      form, dan tes yang barusan dipetakan — **baca-saja**, dengan tautan
      "Atur di Dokumen & Form". Tombol **Rincian** di sana **tidak lagi**
      menawarkan naskah, form, maupun paket tes.
- [ ] **KP5** Isi `jabatan` dan `posisi` lowongan yang sama lewat tombol
      **Rincian** di Pengaturan lowongan → Lowongan, supaya kedua kotak pilihan di halaman
      kandidat ada isinya.

### Yang harus DITOLAK di penyiapan

- [ ] **KP6** Lowongan **tanpa naskah**: tombol Kirim form screening harus menolak
      beserta kalimat yang menyebut halaman Lowongan. Peringatan yang sama harus
      muncul di kepala halaman Pengaturan lowongan → Lowongan sebagai hitungan lowongan.
- [ ] **KP7** Lowongan dengan naskah yang **masih draf** (belum terbit): ditolak
      juga, dan kalimatnya menyebut bahwa naskahnya belum diterbitkan.
- [ ] **KP8** Lowongan dengan naskah terbit tapi **paket form kosong**: harus
      **BERHASIL**. Kandidat menerima naskah + empat isian baku saja. Ini bukan
      keadaan yang perlu diperbaiki — ia sah.
- [ ] **KP9** Paket form yang memuat form yang **belum terbit**: tautannya tetap
      terbit, dan form itu **dilewati**. Nama form yang dilewati harus disebut,
      bukan didiamkan.
- [ ] **KP10** Menerbitkan **versi baru** satu naskah lalu menerbitkan tautan baru:
      yang terkirim harus versi baru, **tanpa** menyentuh halaman Lowongan lagi —
      lowongan menunjuk naskahnya, bukan versinya. Tautan yang sudah terbit
      sebelumnya tetap memperlihatkan naskah **versi lama**.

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
- [ ] **K3a** **Kedua form tampil sebagai dua bagian berurutan**, masing-masing
      dengan judul formnya, di bawah empat isian baku. Bukan satu daftar panjang
      tanpa pemisah.
- [ ] **K3b** Kosongkan satu pertanyaan wajib di bagian **kedua**, tekan kirim →
      keterangan merahnya muncul **di bawah pertanyaan itu**, bukan di bawah
      pertanyaan bernomor sama di bagian pertama.
- [ ] **K3c** Isi pertanyaan tautan dengan `portofolio saya` → ditolak. Isi
      `github.com/nama` (tanpa `https://`) → **diterima**.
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

## L · Progress rekrutmen: tab & tindakan massal

Belum pernah dijalankan. **Jalankan migrasinya dulu** — tanpa `LOLOS_CV`, tombol
"Tandai lolos CV" gagal dengan pesan dari database.

### Tab

- [ ] **L1** Buka `/hrd/lamaran`. Judul halamannya **Progress rekrutmen** (menunya
      juga), ada **delapan tab** berjajar dengan angkanya masing-masing — dan
      **tiga tab tertutup** (Cadangan, Mengundurkan diri, Tidak lolos) di
      belakang satu tombol — dan tab yang **menunggu HRD** diberi titik hijau.
      *(Diperbarui 15 Okt 2026: sejak 29 Agustus tabnya sebelas, bukan lima
      belas. Sebagian butir L di bawah masih menyebut nama tab lama seperti
      "Siap kirim tes" atau "Form masuk" — bacalah menurut tab sekarang.)*
- [ ] **L1b** Di bawah bilah tab ada **satu kalimat keterangan** yang berganti tiap
      kali tab dipindah.
- [ ] **L2** Jumlahkan angka seluruh tab → hasilnya **sama dengan jumlah lamaran yang
      ditampilkan**. Kalau lebih besar, ada lamaran yang muncul di dua tab, dan itu
      kerusakan yang paling penting dilaporkan dari bagian ini.
- [ ] **L3** Tekan **Tandai lolos CV** pada satu lamaran → ia **pindah sendiri** dari
      tab "Belum screening" ke "Lolos CV", dan **tidak ada email yang terkirim**.
- [ ] **L4** Kirim tautan screening ke orang itu (bagian K) → pindah ke "Form
      dikirim". Setelah dia mengisi → pindah ke "Form masuk". Setelah ditinjau
      lanjut → "Siap kirim tes". Setelah dibuatkan link → "Dikirim tes".
- [ ] **L5** Tab "Interview & sesudahnya" sudah **tidak ada**. Kandidat yang
      diputuskan lanjut interview ada di **"Penjadwalan interview"**, dan **tidak**
      menumpuk di "Tes selesai". Rinciannya diuji L23–L31.
- [ ] **L6** Tekan **Batalkan lolos CV** di tab "Lolos CV" → kembali ke "Belum
      screening".
- [ ] **L7** Kalau ada lebih dari 300 lamaran: muncul keterangan **abu** bahwa yang
      ditampilkan hanya sebagian, dan ia menyebutkan bahwa yang tertinggal cuma
      email lama atau yang digugurkan di screening CV. **Yang tidak boleh
      terjadi**: angka tab yang terlihat lengkap padahal bukan. Diuji lebih jauh
      di L72a–L72d.
- [ ] **L8** Kalau ada kandidat yang dibuatkan link tes tanpa lamaran: muncul
      keterangan berapa orang, beserta tautan ke halaman Kandidat.

### Penanda diam

- [ ] **L9** Pada tab "Form dikirim", "Dikirim tes", atau "Offering", baris yang
      sudah menunggu lebih dari sehari diberi penanda **"diam N hari"**; yang melewati 7 hari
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
- [ ] **L18** Tombol **WhatsApp tidak ada** di bilah massal — tombol kirim
      terakhirnya ditekan manusia, jadi massal di sana cuma berarti membuka
      tiga puluh jendela sekaligus. Yang **boleh** massal sejak 22 Agu 2026:
      kirim form screening lewat email (tab "Lolos CV", diuji L48–L56) dan
      kirim link tes (tab "Siap kirim tes", diuji L65–L71).

### Jendela mengambang

- [ ] **L19** Tekan **+ Catat lamaran** → terbuka sebagai jendela di atas halaman,
      dan **tabel di belakangnya tidak bergeser**.
- [ ] **L20** Tekan **Esc** → tertutup. Tekan latar gelapnya → tertutup.
- [ ] **L21** Isi sebagian form, lalu **pilih teks di dalamnya dengan menggeser
      mouse** dan lepaskan di luar kotak → jendelanya **tetap terbuka** dan isian
      yang sudah diketik tidak hilang.
- [ ] **L22** Sama untuk **Impor CSV Glints**.

### Lima tab sesudah tes

Yang diuji di sini bukan tampilannya, melainkan bahwa satu orang **berpindah tab
sendiri** mengikuti keadaannya. Tidak ada tombol "tandai sudah interview": itu
keadaan yang dihitung dari jadwalnya, dan kalau harus ditekan, itu kerusakan.

Semuanya dijalankan pada satu kandidat yang sudah selesai tes dan diputuskan
lanjut interview.

- [ ] **L23** Ia ada di tab **"Penjadwalan interview"**, barisnya bertanda **"belum
      dijadwalkan"**, tombolnya berbunyi **"Atur jadwal & kirim"**.
- [ ] **L24** Setel jadwalnya untuk **besok** → ia **tetap** di "Penjadwalan
      interview", tandanya berubah jadi tanggal & jam interviewnya dalam **WIB**,
      dan tombolnya jadi **"Ubah jadwal"**.
- [ ] **L25** Setel jadwalnya ke **kemarin** → ia pindah sendiri ke tab **"Hasil
      interview"** dengan tanda "hasil belum dicatat".
- [ ] **L26** Catat hasilnya **Lolos** → ia **tetap** di "Hasil interview", tandanya
      jadi "lolos interview, penawaran belum disiapkan", tombolnya **"Lanjutkan
      offering"**.
- [ ] **L27** Catat hasilnya **Perlu putaran kedua** → ia **kembali** ke "Penjadwalan
      interview", bukan tersangkut di "Hasil interview".
- [ ] **L28** Catat penawaran **disiapkan** atau **dikirim** → pindah ke tab
      **"Offering"**. Tab ini menunggu **kandidat**, jadi **tidak** bertitik hijau,
      dan barisnya bisa bertanda "diam N hari".
- [ ] **L29** Catat penawaran **diterima** → pindah ke **"Form offering"** dengan
      tanda "tanggal masuk belum dicatat". Catat **masuk kerja** → ia **tetap** di
      situ dengan tanda "sudah masuk kerja", dan **tidak boleh** muncul di "Tidak
      lolos".
- [ ] **L30** Catat penawaran **ditolak kandidat** → pindah ke **"Mengundurkan
      diri"**, **bukan** "Tidak lolos".
- [ ] **L31** Catat penawaran **ditarik perusahaan** → masuk **"Tidak lolos"**,
      **bukan** "Mengundurkan diri". Keduanya sengaja dibedakan: yang satu keputusan
      kandidat, yang lain keputusan kita.

### Satu tab, satu tindakan utama

- [ ] **L32** Di tab **"Lolos CV"** tidak ada tombol "Buat link tes". Urutannya form
      screening dulu; kalau tombol itu ada, kandidat bisa memegang tes sebelum
      menyetujui apa pun.
- [ ] **L33** Di tab **"Form dikirim"** tidak ada satu pun tombol keputusan (Tandai
      lolos CV, Tidak lolos, Tunda) — yang ada hanya yang berhubungan dengan
      tautannya.
- [ ] **L34** Di tab **"Siap kirim tes"** tidak ada "Kirim form screening" dan tidak
      ada "Batalkan lolos CV". Kalau yang pertama ada dan ditekan, orang yang sudah
      lolos screening menerima tautan screening kedua — dan tautan itu **tidak bisa
      ditarik kembali**.
- [ ] **L35** Di tab **"Form masuk"** tombolnya **"Tinjau jawabannya"**, dan tidak
      ada "Buat link tes".
- [ ] **L36** Di tab **"Tes selesai"** tombolnya **"Tinjau hasil"** dan membuka
      halaman hasil gabungan kandidat itu.
- [ ] **L37** Di tab yang **tidak punya tindakan massal** (Form dikirim, Form masuk,
      Siap kirim tes, Dikirim tes, Tes selesai, dan seluruh tab sesudah tes) **tidak
      ada kotak centang sama sekali**, termasuk "Pilih semua yang ditampilkan".
- [ ] **L38** Di tab **"Belum screening"** kotak centang ada, dan bilah tindakan
      massalnya memuat Tandai lolos CV · Tunda · Tidak lolos. Di tab **"Lolos CV"**
      bilah massalnya hanya memuat **Tidak lolos**.
- [ ] **L39** Di tab **"Tidak lolos"** masih ada tombol membuka sesi untuk yang gugur
      setelah tes, supaya alasannya bisa dibaca kembali.

### Tandai lolos CV menanyakan lowongannya

- [ ] **L40** Di tab "Belum screening", tekan **Tandai lolos CV** → terbuka jendela
      mengambang, bukan langsung tersimpan. Ketikan asli lamarannya ("melamar:
      …") tetap tertulis di atas.
- [ ] **L41** Pilih **jenjang jabatan** → kotak **posisi** hanya berisi lowongan
      dengan jenjang itu. Ganti jenjangnya → posisi yang tadi terpilih **terlepas**,
      tidak tertinggal sebagai pilihan yang tidak cocok.
- [ ] **L42** Lowongan yang belum dirinci HRD muncul di bawah jenjang **"(belum
      dirinci)"** — tidak hilang dari daftar.
- [ ] **L43** Begitu posisi dipilih, muncul kotak **"Yang akan diterima orang ini"**
      berisi naskah, form, dan paket tes. Cocokkan dengan tab Pemetaan lowongan.
- [ ] **L44** Pilih lowongan yang **belum punya naskah** → muncul peringatan kuning
      yang menyebut halaman mana yang harus dibuka, **tapi tombol Simpan tetap
      bisa ditekan** — menandai lolos CV tidak mengirim apa pun.
- [ ] **L45** Simpan → orangnya pindah ke tab "Lolos CV", **tidak ada email yang
      terkirim**, dan kabar di layar menyebut nama lowongannya.
- [ ] **L46** Buka jendelanya lagi untuk orang yang sama → lowongan yang tadi
      dipilih **sudah terisi**, bukan kosong.
- [ ] **L47** Buka jendela untuk orang lain yang lowongannya belum ditetapkan →
      kotak jenjang **kosong**, bukan membawa pilihan dari orang sebelumnya.

### Kirim form screening massal lewat email

**Butuh migrasi `20260822120000_tautan_screening_surat`.** Sebelum itu
dijalankan, seluruh butir di bagian ini gagal.

- [ ] **L48** Di tab "Lolos CV", centang tiga orang → bilah massal memuat **"Kirim
      form screening lewat email…"** dan **"Tidak lolos…"** saja.
- [ ] **L49** Tekan tombolnya → jendela konfirmasi menyebut jumlah orang dan masa
      berlaku tautannya.
- [ ] **L50** Jalankan → kemajuannya terlihat (1/3, 2/3, 3/3), ketiganya pindah ke
      tab **"Form dikirim"**.
- [ ] **L51** Periksa kotak masuk salah satu kandidat → suratnya masuk, **tautannya
      bisa dibuka**, dan isinya naskah + form sesuai lowongan orang itu.
- [ ] **L52** Kirim ke dua orang dengan **lowongan berbeda** → keduanya menerima
      naskah dan form yang berbeda. Kalau sama, paketnya tidak terbaca per orang
      dan itu kerusakan.
- [ ] **L53** Sertakan satu orang yang **lowongannya belum punya naskah** →
      namanya **disebutkan** di pesan gagal, dan sisanya tetap terkirim.
- [ ] **L54** Matikan SMTP (atau pakai alamat yang pasti gagal) → tautannya **tetap
      terbit**, pesannya membedakan "tautan terbit tapi suratnya gagal" dari
      "gagal seluruhnya", dan barisnya muncul di **Surat belum terkirim**.
- [ ] **L55** Dari **Surat belum terkirim**, tekan kirim ulang → yang dikirim
      **tautan yang SAMA**, bukan tautan baru. Buka keduanya: alamatnya identik.
      Kalau berbeda, kandidat memegang dua tautan dan satu di antaranya pasti ada
      yang lupa dibuka.
- [ ] **L56** Tombol **WhatsApp tetap ada** di tab "Form dikirim", satu per satu,
      dan tautan yang dibukanya sama dengan yang dikirim lewat email.

### Tinjauan jawaban jadi jendela mengambang

- [ ] **L57** Menu **"Jawaban screening"** sudah **tidak ada**. Lencana merah
      jumlah yang belum ditinjau sekarang menempel di menu **Progress rekrutmen**.
- [ ] **L58** Alamat `/hrd/screening/jawaban` **tidak bisa dibuka lagi** (404).
- [ ] **L59** Di tab **"Form masuk"**, tekan **Tinjau jawabannya** → terbuka jendela
      mengambang berisi seluruh pertanyaan dan jawabannya, bernomor **menyeluruh**
      (bukan mulai dari 1 lagi tiap form).
- [ ] **L60** Pertanyaan wajib yang kosong ditandai **kuning**; yang tidak wajib dan
      dilewati tampil abu-abu biasa. Bedanya harus terlihat.
- [ ] **L61** Kalau pilihan kandidat berbeda dari lowongan yang tercatat, muncul
      kotak kuning "Pilihan kandidat berbeda dari yang tercatat" — **bukan** sebagai
      kesalahan.
- [ ] **L62** Tekan **Lanjutkan psikotes** → jendelanya tertutup, orangnya pindah ke
      tab **"Siap kirim tes"**, dan kabar di layar menyebut bahwa **belum ada yang
      dikirim**. Tidak ada link tes yang dibuat.
- [ ] **L63** Tekan **Cadangan** → pindah ke tab "Cadangan". Tekan **Tidak lolos** →
      pindah ke tab "Tidak lolos". Keduanya **tidak mengirim surat**.
- [ ] **L64** Buka jendela untuk tautan yang **belum dijawab** → tombol keputusan
      **tidak muncul**, diganti keterangan. Coba juga lewat API langsung — server
      harus menolaknya, bukan cuma tombolnya yang disembunyikan.

### Kirim link tes satu klik

- [ ] **L65** Di tab **"Siap kirim tes"**, tombolnya **"Kirim link tes"** — tidak ada
      daftar centang tes sama sekali.
- [ ] **L66** Tekan → jendela konfirmasi menyebut **lowongan, jumlah orang, dan kode
      tesnya**. Cocokkan dengan paket di tab Pemetaan lowongan.
- [ ] **L67** Jalankan → link dibuat, undangan terkirim lewat email, orangnya pindah
      ke tab "Dikirim tes". Tes yang muncul di halaman kandidat **persis** isi
      paketnya.
- [ ] **L68** Centang beberapa orang dengan **lowongan berbeda** → jendela
      mengelompokkan mereka per lowongan dengan tes masing-masing, dan setelah
      dikirim tiap orang mendapat paketnya sendiri.
- [ ] **L69** Sertakan orang yang lowongannya **belum punya paket tes** → dia
      dikelompokkan terpisah dengan sebab "paket tes lowongannya masih kosong",
      **namanya disebut**, dan tombol kirim hanya mengirim ke yang bisa.
- [ ] **L70** Orang yang **belum terhubung ke lowongan mana pun** juga ditolak
      dengan sebabnya sendiri, bukan dikirimi sesi tanpa tes.
- [ ] **L71** Panel **"Buat link kandidat"** di halaman **Kandidat** masih
      memperbolehkan memilih tes satu per satu — itu jalur pengecualiannya, dan
      harus tetap ada.

### Batas pemuatan

Yang diuji di sini satu hal: **orang di tahap akhir tidak boleh hilang hanya
karena lamarannya tua.** Butuh data uji yang lamarannya sengaja dibuat lama —
ubah `received_at`-nya lewat Prisma Studio.

- [ ] **L72a** Buat satu kandidat sampai tahap **Offering**, lalu mundurkan
      `received_at` lamarannya ke **setahun lalu** → ia **tetap muncul** di tab
      Offering, dan angka tabnya menghitungnya.
- [ ] **L72b** Sama untuk kandidat di tab **Dikirim tes**, **Form dikirim**, dan
      **Lolos CV** — ketiganya menunggu tindakan, jadi tidak boleh hilang.
- [ ] **L72c** Kalau ada lamaran yang belum termuat, keterangannya **abu**, bukan
      merah, dan menyebutkan bahwa yang tertinggal cuma email lama atau yang
      digugurkan di screening CV.
- [ ] **L72d** Keterangan **merah** ("ada lamaran yang sudah diproses tapi belum
      termuat") **tidak boleh muncul** pada data yang wajar. Kalau muncul,
      batasnya memang kena dan harus dinaikkan — bukan diabaikan.

### Buka kembali sesi tes yang kedaluwarsa

Yang paling penting di sini **L76**: kalau tes yang sudah dikerjakan ikut
terbuka, satu orang mendapat waktu tambahan pada IQ CFIT yang justru dibuat
untuk dibandingkan dengan orang lain — dan tidak ada layar yang berubah warna
saat itu terjadi.

Siapkan satu kandidat bersesi dua tes, lalu majukan `expires_at`-nya lewat
Prisma Studio sampai lewat.

- [ ] **L72** Tombol **"Buka kembali"** hanya ada di tab **"Dikirim tes"**. Periksa
      tab lain — tidak boleh ada di mana pun selain itu.
- [ ] **L73** Tekan → jendela terbuka, memuat keadaannya, lalu menyebut
      **"Kedaluwarsa …"** dengan tanggal & jam **WIB**.
- [ ] **L74** Kotak **"Berlaku sampai"** sudah terisi **tujuh hari dari hari ini**,
      dan di bawahnya tertulis bahwa batasnya **akhir hari** waktu Jakarta.
- [ ] **L75** Tombol **"Buka kembali"** **mati** selama alasannya kosong. Ketik satu
      huruf → muncul keterangan merah bahwa alasannya terlalu pendek, tombolnya
      tetap mati.
- [ ] **L76** Kerjakan **satu** tes sampai dikirim, biarkan satunya, lalu buka
      jendelanya → **"Bisa dikerjakan lagi"** hanya menyebut yang belum, dan muncul
      kotak **"Tetap tertutup"** yang menyebut yang sudah dikirim beserta alasan
      psikometrinya.
- [ ] **L77** Isi alasan yang wajar → tekan Buka kembali → kabar di layar menyebut
      **tanggal barunya**, tes mana yang bisa dikerjakan, dan tes mana yang tetap
      tertutup.
- [ ] **L78** Buka **link lama** yang sudah pernah dipakai kandidat → **bisa dibuka
      lagi**, dan hanya tes yang belum dikerjakan yang tersedia. Tes yang sudah
      dikirim tetap tertutup.
- [ ] **L79** **Tidak ada email apa pun** yang terkirim, dan tidak ada baris baru di
      "Surat belum terkirim".
- [ ] **L80** Buka halaman sesinya → riwayatnya memuat satu baris berisi tanggal
      barunya **dan alasan yang Anda ketik apa adanya**, beserta nama Anda.
- [ ] **L81** Kerjakan **seluruh** tes sampai selesai, lalu buka jendelanya lagi →
      **ditolak** dengan kalimat kuning yang menyarankan **sesi baru**, dan tombolnya
      mati.
- [ ] **L82** Batalkan sesi lewat halaman sesinya, lalu buka jendelanya → ditolak
      dengan kalimat yang membedakan **"dibatalkan"** dari **"kedaluwarsa"**.
- [ ] **L83** Isi tanggal **kemarin** → keterangan merah, tombol mati. Isi tanggal
      **lebih dari 90 hari** ke depan → ditolak juga.
- [ ] **L84** Pada sesi yang **masih berlaku**, jendelanya berbunyi "Masih berlaku
      sampai …" — bukan "Kedaluwarsa". Tombolnya tetap bekerja: ia memajukan batas.

---

## LH · Kirim hasil ke user untuk beberapa kandidat sekaligus

Ditambahkan 16 September 2026. Belum pernah dijalankan.

> **Ini mengirim hasil psikometri orang sungguhan.** Sebelum menguji, tambahkan
> **alamat Anda sendiri** sebagai user pada lowongan yang dipakai menguji
> (Lowongan → Rincian), dan **hanya centang alamat itu** di jendelanya. Jangan
> mencentang user departemen yang sebenarnya.

- [ ] **LH1** Buka tab **Psikotes**. Centangan massal muncul (sebelumnya tab ini
      tidak punya tindakan massal sama sekali), dan tombolnya berbunyi
      **"Kirim hasil ke user…"**.
- [ ] **LH2** Centang dua kandidat dari **lowongan yang berbeda** → tekan
      tombolnya. Jendelanya **tidak terbuka**; yang muncul pesan merah yang
      menyebut **berapa lowongan** yang tercampur dan menyuruh menyaring lewat
      kolom Posisi.
- [ ] **LH3** Centang kandidat yang **belum dipetakan** ke lowongan mana pun →
      pesannya menyebut **namanya**, bukan cuma jumlahnya.
- [ ] **LH4** Saring kolom **Posisi** ke satu lowongan, centang beberapa, tekan
      tombolnya → jendela terbuka, menyebut **nama lowongannya** dan berapa
      kandidat tercentang.
- [ ] **LH5** Daftar penerimanya berisi user lowongan itu, **seluruhnya
      tercentang** secara bawaan, lengkap dengan alamat emailnya.
- [ ] **LH6** Kotak "Yang akan dikirim" menyebut **berapa kandidat** dan
      **berapa surat**, beserta nama-namanya.
- [ ] **LH7** Kandidat yang psikotesnya belum selesai dihitung muncul di daftar
      **"Dilewati"** beserta alasannya — bukan menggagalkan yang lain.
- [ ] **LH8** Hilangkan centang seluruh user → jumlah suratnya jadi 0 dan
      tombol kirim **mati**.
- [ ] **LH9** Ubah "Tautan berlaku" jadi `0` atau `999` → muncul pesan dan
      tombolnya mati.
- [ ] **LH10** Tekan kirim → muncul **penegasan** yang menyebut surat apa, nama
      **dan alamat** penerimanya, jumlah suratnya, serta nama kandidatnya.
      Tekan **Batal** → tidak ada surat yang berangkat.
- [ ] **LH11** Tekan kirim lalu **Ya** → muncul kemajuan `1/n`, lalu daftar
      hasil **per pasangan kandidat → user**, dengan ✓ hijau dan ✗ merah.
- [ ] **LH12** Periksa kotak masuk: **satu surat per kandidat**, masing-masing
      menyebut nama kandidatnya, dan memuat **peringatan ipsatif yang menyebut
      pengecualian IQ CFIT**.
- [ ] **LH13** Buka salah satu tautannya → halaman `/u/…` terbuka tanpa login,
      sub-tabnya sesuai tes yang benar-benar ada, dan **jawaban form kandidat
      tidak ikut**.
- [ ] **LH14** **Kirim ulang untuk kandidat yang sama** → orang-orang itu
      sekarang masuk **"Dilewati"** dengan alasan "tidak ada hasil baru", dan
      jumlah suratnya berkurang.
- [ ] **LH15** **Yang paling penting.** Ambil kandidat yang hasilnya sudah
      pernah dikirim, lalu buat **ujian tulisnya terjawab** (atau hitung ulang
      hasil tesnya sehingga `calculatedAt` lebih baru). Buka lagi jendelanya →
      orang itu **kembali masuk daftar kirim**, bukan dilewati. Kalau ia tetap
      dilewati, aturannya sudah berubah jadi "pernah dikirim" dan hasil ujian
      tidak akan pernah sampai ke siapa pun.
- [ ] **LH16** Buka tautan yang sama sesudah LH15 → halamannya memuat
      **psikotes DAN ujian**, pada tautan yang tidak berganti.
- [ ] **LH17** Matikan pengiriman email lewat env, lalu kirim → hasilnya
      tercatat gagal beserta sebabnya, dan barisnya muncul di **Surat belum
      terkirim**. Kirim ulang dari sana memakai **tautan yang sama**.
- [ ] **LH18** Panel per-kandidat di dalam jendela **"Tinjau hasil"** masih ada
      dan masih bekerja seperti sebelumnya — jalur massal tidak menggantikannya.

---

## IL · Mode pencatatan: interview langsung, template WA, tidak lolos

Ditambahkan 15 Oktober 2026 untuk pekerjaan 22–25 September. Belum pernah
dijalankan. **Ini jalur yang paling dipakai sekarang**, jadi jalankan lebih dulu
daripada bagian lain yang belum teruji.

> **Aplikasi berisi pelamar sungguhan.** Uji memakai lamaran buatan sendiri
> (Input lamaran → Ketik manual, tahap Lolos CV, email & nomor milik Anda), dan
> tambahkan **alamat Anda sendiri** sebagai satu-satunya user pada lowongan uji.
> Jangan mencentang user departemen yang sebenarnya.

### Template WhatsApp

- [ ] **IL1** Dokumen & Form → sub-tab **Template WhatsApp** ada. Tambah template
      tanpa `{{tanggal}}` → **ditolak**, pesannya menyebut penanda yang kurang.
- [ ] **IL2** Tulis `{{durasi}}` atau `{{pewawancara}}` → **ditolak** sebagai
      penanda tidak dikenal, dan pesannya menyebut penanda yang boleh dipakai.
- [ ] **IL3** Template yang benar tersimpan, bisa disunting, dan bisa dihapus.

### Jadwalkan interview — satu kandidat

- [ ] **IL4** Tab **Lolos CV**: tombol utama baris berbunyi **"Jadwalkan
      interview"**; "Kirim link tes" tetap ada sebagai tombol kedua.
- [ ] **IL5** Pada lamaran yang **belum dipetakan** ke lowongan → jendela menyebut
      itu dan meminta menetapkan lowongannya dulu.
- [ ] **IL6** Pemilih jam berupa **dua kotak 24 jam**, tidak ada AM/PM — periksa
      juga di HP yang bahasanya Inggris.
- [ ] **IL7** User lowongan **seluruhnya tercentang** lebih dulu; kotak "Kirim
      juga undangan lewat email ke kandidat" **tidak** tercentang.
- [ ] **IL8** Simpan dengan email ke user → muncul penegasan yang menyebut
      penerimanya. Kotak masuk user: undangan **berisi nama pewawancara, jam
      berakhir, dan berkas kalender**, berbunyi "kandidat dikabari secara
      terpisah".
- [ ] **IL9** Jendela berganti ke **Kirim undangan lewat WhatsApp**. Tidak ada
      template yang terpilih; tombol WhatsApp **mati** sampai satu dipilih.
- [ ] **IL10** Pratinjau terisi nama, posisi, tanggal, dan jam **"HH.MM -
      Selesai"**; pratinjaunya **tidak bisa disunting**. Lokasi yang dikosongkan
      disebut di bawah pratinjau.
- [ ] **IL11** **Buka WhatsApp** membuka chat ke nomor yang benar dengan pesan
      yang sama persis dengan pratinjau.
- [ ] **IL12** Kandidat pindah ke tab **Interview & form**, dan **tidak** nyangkut
      di Tes teknis walau lowongannya punya ujian tulis.
- [ ] **IL13** Ulangi dengan kotak email kandidat **dicentang** → kandidat
      menerima surat **tanpa nama pewawancara, tanpa jam berakhir, tanpa berkas
      kalender**.
- [ ] **IL14** Tab Interview → **Kirim WA undangan** pada kandidat itu membuka
      panel template yang sama, dengan jadwal yang tersimpan.
- [ ] **IL15** Ubah jadwalnya lewat **Atur jadwal & kirim** pada kandidat yang
      di IL4–IL12 **tidak** dicentang email-nya → kandidat **tidak** menerima
      email apa pun; user menerima perubahan jadwal.

### Pindahkan ke Interview — massal

- [ ] **IL16** Centang dua lamaran uji di tab Lolos CV → tindakan massal
      **"Pindahkan ke Interview…"** → keduanya pindah ke tab Interview **tanpa
      tanggal**, dan **tidak ada satu surat pun** yang berangkat.
- [ ] **IL17** Pada salah satunya, **Atur jadwal & kirim** → kotak tamu sudah
      terisi alamat user lowongan, tidak perlu diketik ulang.
- [ ] **IL18** Lamaran yang belum dipetakan ikut dicentang → ia **ditolak** dan
      disebut namanya; yang lain tetap pindah.

### Tidak lolos di tab Lolos CV & Psikotes

- [ ] **IL19** Tab Lolos CV: tombol **Tidak lolos** per baris ada; suratnya sama
      dengan tab Belum screening.
- [ ] **IL20** Tab Psikotes: **Tidak lolos** muncul **hanya** untuk kandidat yang
      belum mengisi formulir data diri dan belum memulai tes. Pada kandidat yang
      sudah mengisi formulir, tombolnya tidak ada.
- [ ] **IL21** Tidak lolos di Psikotes tanpa alasan → ditolak. Dengan alasan →
      link tes kandidat **mati** (dibuka → tidak bisa melanjutkan), suratnya
      berbunyi penolakan **tahap berkas**, bukan "setelah menelaah hasil tes".
- [ ] **IL22** Tolak massal lima lamaran uji → berjalan **tiga sekaligus**;
      selama berjalan, menekan menu lain atau menutup tab **ditanyakan dulu**.
      Membuka CV di tab baru tetap bebas.

### Video YouTube

- [ ] **IL23** Isi satu kunci di `prisma/data/video-youtube.json` dengan video uji
      "Tidak publik", deploy, buka halaman petunjuk tes itu lewat **simulasi
      HRD** → video diputar di dalam halaman, tidak ada "Error 153".
- [ ] **IL24** Sesudah deploy 15 Okt 2026: halaman petunjuk CFIT (lewat
      simulasi) memutar **video pembuka dari Supabase**, bukan video uji coba
      YouTube. Kalau yang tampil kotak tanpa video, berkas `cfit/pembuka.mp4`
      belum ada di bucket `video-instruksi`.

---

## M · CFIT

Belum pernah dijalankan. **Jalankan migrasinya dulu**, lalu:

```bash
npm run db:seed                      # definisi CFIT
npm run import:cfit                  # 50 soal + kunci + lamanya & video bagian
npm run import:cfit-norma            # tabel IQ
npm run tes:aktif -- --kode CFIT     # baru bisa dikirim ke kandidat
```

Bagian ini yang paling panjang di berkas ini, dan sebabnya: perpindahan antar
bagian, waktu yang berhenti di layar instruksi, dan penolakan di server tidak bisa
diuji lewat typecheck sama sekali.

**Bisa diuji tanpa video.** Videonya belum ada, dan layar instruksi tiap bagian
tetap muncul, tetap menunggu tombol "Mulai bagian ini", dan tetap menahan waktu —
di tempat videonya ada keterangan bahwa videonya belum tersedia. Butir yang
menyangkut video (**M6**, **M14**, **M43**) dilewati dulu; sisanya bisa dijalankan
seluruhnya sekarang.

### Importer

- [ ] **M1** `import:cfit` menyebut empat bagian beserta jumlah soal, jumlah
      pilihan, lamanya, dan status videonya ("belum ada"), lalu total 750 detik.
- [ ] **M2** Ia juga menyebut 14 soal berkunci ganda, nomor 14–27.
- [ ] **M3** Ubah satu baris `cfit-kunci.csv` jadi kunci di luar jumlah
      pilihannya (mis. `14,2,5,F`) → import **ditolak** dengan pesan yang
      menyebut nomor soalnya. Kembalikan setelah diuji.
- [ ] **M4** Ganti nama satu berkas di `prisma/data/cfit/` → import **ditolak**,
      menyebut soal mana yang gambarnya tidak ada. Kembalikan.
- [ ] **M5** Hapus satu baris `cfit-bagian.csv` → import **ditolak** karena ada
      soal yang bagiannya tidak punya waktu. Kembalikan.
- [ ] **M6** Tulis nama video yang tidak ada (mis. `1,Seri gambar,180,belum.mp4`)
      → import **ditolak**, menyebut berkas yang tidak ada. Kembalikan ke kosong.
- [ ] **M7** Hapus koma terakhir pada satu baris `cfit-bagian.csv` → import
      **ditolak** karena kolomnya jadi tiga. Kembalikan.
- [ ] **M8** `import:cfit-norma` mencetak baris batas dengan tanda `*` dan
      menerangkan bahwa keduanya tidak menghasilkan angka.
- [ ] **M9** Hapus satu baris tengah `cfit-norma.csv` (mis. `22,22,100,TEPAT`) →
      import **ditolak** karena ada jumlah benar tanpa baris. Kembalikan.

### Gambar & video tidak terbuka tanpa izin

- [ ] **M10** Buka `/CFIT/14%20B%20E.jpg` dan `/cfit/14.jpg` di peramban tanpa
      login → **404**. Ini yang paling penting di bagian ini: kalau salah satunya
      terbuka, bank soal beserta kunci jawabannya terbit ke internet.
- [ ] **M11** Buka `/api/hrd/cfit/gambar/14` di jendela tanpa login → **401**,
      bukan gambarnya. Sambil login sebagai HRD → gambarnya muncul.
- [ ] **M12** Ambil alamat gambar dari runner kandidat
      (`/api/candidate/<token>/attempt/<id>/gambar/3`), lalu ganti `<id>`-nya
      dengan id attempt milik kandidat lain → **404**.
- [ ] **M13** Buka halaman tes CFIT, lihat **sumber halamannya** (Ctrl+U) dan cari
      kata `weight`. **Tidak boleh ada.** Kalau ada, kunci jawaban CFIT terkirim
      ke setiap kandidat.
- [ ] **M14** Kalau videonya sudah dipasang: taruh berkas lain di
      `prisma/data/cfit-video/` yang **tidak** tertulis di `cfit-bagian.csv`, lalu
      mintalah lewat `…/video/<namanya>` dengan token yang sah → **404**. Yang
      boleh diminta hanya video yang memang milik test itu.

### Layar instruksi & memulai bagian

- [ ] **M15** Mulai tes. Yang muncul **layar instruksi bagian 1**, bukan soal.
      Ada judul bagian, jumlah soal, lamanya, dan tombol "Mulai bagian 1".
- [ ] **M16** Layar itu mengatakan terang-terangan bahwa **waktu belum berjalan**.
- [ ] **M17** Diamkan layar instruksi **tiga menit penuh**, lalu tekan Mulai →
      hitungan mulai dari **03:00**, bukan 00:00 dan bukan angka yang sudah
      berkurang. Ini butir terpenting di bagian ini: kalau waktunya sudah
      berkurang, menonton video memakan waktu mengerjakan.
- [ ] **M18** Setelah Mulai ditekan, **muat ulang halaman** → kembali ke soal
      (bukan ke layar instruksi), dan sisa waktunya **lanjut berkurang** — tidak
      kembali ke 03:00. Kalau kembali, memuat ulang halaman jadi cara mendapat
      waktu tak terbatas.
- [ ] **M19** Tekan tombol "Mulai bagian 1" **dua kali cepat** (atau kirim
      `POST …/bagian/1` dua kali lewat DevTools) → batas waktunya **sama**, tidak
      diperpanjang.
- [ ] **M20** Kirim `POST …/bagian/3` sementara bagian 1 belum selesai → ditolak
      **409**, dan alasannya menyebut bagian yang masih berjalan atau yang belum
      dikerjakan. Bagian tidak boleh dilompati.
- [ ] **M21** Tunggu waktu bagian 1 habis → **tidak** langsung masuk bagian 2.
      Yang muncul layar instruksi bagian 2, beserta keterangan bahwa waktu bagian
      1 sudah habis. **Tidak ada yang berpindah tanpa ditekan.**
- [ ] **M22** Di layar instruksi bagian 2, tidak ada hitungan waktu yang berjalan.
      Diamkan semenit, tekan Mulai → hitungan mulai dari **04:00**.
- [ ] **M23** Kirim `POST …/bagian/1` setelah bagian 1 habis → ditolak **409**
      dengan alasan waktunya sudah habis. Bagian yang lewat tertutup selamanya.
- [ ] **M24** Setelah pindah ke bagian 2, navigasi soal bagian 1 **tidak ada
      lagi** — bukan tombol mati, benar-benar hilang.

### Mengerjakan & penjagaan di server

- [ ] **M25** Catat alamat `answer` dari DevTools. Setelah bagian 1 habis, kirim
      jawaban soal bagian 1 → ditolak **409** kode `BAGIAN_LEWAT`, dan jawabannya
      **tidak** tersimpan. Ini penjagaan yang sebenarnya; M24 hanya membuatnya
      terbaca.
- [ ] **M26** Kirim jawaban soal **bagian 3** selagi baru bagian 1 yang pernah
      dimulai → ditolak **409** kode `BAGIAN_BELUM_MULAI`.
- [ ] **M27** Di dalam satu bagian, maju-mundur dan ganti jawaban beberapa kali →
      semuanya tersimpan (muat ulang halaman, jawabannya masih ada).
- [ ] **M28** Keterangan di bawah gambar menyebut angka pada gambar sama dengan
      nomor soal di layar. Cocokkan: pada soal pertama bagian 2, gambar bertulis
      **1** dan layar juga menyebut 1.
- [ ] **M29** **Tidak ada tombol kirim** di layar mana pun.
- [ ] **M30** Selesaikan sampai bagian 4 habis → tes menutup sendiri dan berpindah
      ke halaman selesai, tanpa ditekan apa pun.
- [ ] **M31** Kandidat baru: tutup peramban di tengah bagian 2, tunggu semenit,
      buka lagi link-nya → melanjutkan di bagian 2 dengan sisa waktu yang **sudah
      berkurang**. Menutup peramban tidak boleh jadi cara mendapat waktu tambahan.
- [ ] **M32** Kandidat baru: **mundurkan** jam komputer 10 menit di tengah bagian
      1 → dalam 15 detik hitungannya menyusul ke sisa waktu yang benar menurut jam
      **server**, tidak bertambah 10 menit.
- [ ] **M33** Kandidat baru: diamkan sampai batas luar 45 menit terlampaui (atau
      turunkan `durationSeconds` di database untuk mengujinya) → attempt ditutup
      server, dan kandidat dibawa ke halaman selesai.

### Hasil di sisi HRD

- [ ] **M34** Buka hasilnya. Kartu CFIT menampilkan **IQ** besar, jumlah benar /
      salah / tidak dijawab, dan tabel per bagian beserta jumlah soal & menitnya.
- [ ] **M35** Cocokkan IQ-nya dengan `cfit-norma.csv` untuk jumlah benar yang
      sama. Harus **sama persis** — kalau berbeda, berhenti dan laporkan.
- [ ] **M36** Buka bagian "Jawaban tiap soal beserta gambarnya" → gambar tiap soal
      muncul, beserta jawaban kandidat, kuncinya, dan +1 / 0. Tekan gambarnya →
      terbuka di tab baru.
- [ ] **M37** Soal berkunci ganda (14–27) menampilkan kuncinya sebagai
      "b + e", dan **hanya jawaban yang memuat keduanya** dihitung +1. Kandidat
      yang menjawab `b` saja pada soal 14 → **0**, dan kolom "Dijawab" menyebut
      "(1 dari 2)". Yang menjawab `b + e` maupun `e + b` → **+1**.
- [ ] **M37b** Di layar kandidat, bagian 2 menulis **"Pilih 2 huruf"**. Isi satu
      huruf lalu tinggalkan → nomor soalnya jadi **amber** di peta soal, dan
      kotak amber muncul di bawah tombol huruf. Isi huruf kedua → hijau.
- [ ] **M37c** Dengan dua huruf sudah menyala, tekan huruf ketiga → yang paling
      awal dipilih **lepas**, huruf baru menyala. Tidak ada yang macet.
- [ ] **M37d** Kartu hasil CFIT menyebut jumlah soal berkunci ganda, dan kalau
      ada yang dijawab kurang lengkap, jumlahnya disebut terpisah dengan warna
      amber — bukan dilebur ke jumlah salah.
- [ ] **M38** Buka audit trail → empat langkah, dan langkah ke-4 menyebut nama
      serta versi tabel konversinya.
- [ ] **M39** **Batas bawah**: kandidat yang benarnya 0–6 → yang tampil
      **"di bawah IQ 55"**, bukan angka 55 dan bukan "—". Ada keterangan bahwa
      hasil itu tidak bisa disandingkan sebagai angka dengan kandidat lain.
- [ ] **M40** **Batas atas**: kandidat yang benar 50 → **"di atas IQ 183"**.
- [ ] **M41** Halaman hasil gabungan (`/hrd/sessions/<id>/hasil`) menampilkan
      ringkasan CFIT, dan kalimat penutupnya menyebut bahwa DISC/Belbin/PAPI
      ipsatif **sementara IQ CFIT boleh dibandingkan antar kandidat**. Kalau
      kalimat lamanya ("skor ketiga test bersifat ipsatif") masih ada, itu keliru.

### Produksi

- [ ] **M42** Setelah deploy ke Vercel, buka satu soal CFIT dari link kandidat
      sungguhan → **gambarnya muncul**. Kalau kotaknya kosong padahal `npm run
      dev` baik-baik saja, penyebabnya `outputFileTracingIncludes` di
      `next.config.mjs` — berkas di luar `public/` tidak ikut terkirim tanpa itu.
- [ ] **M43** Sama untuk videonya, setelah videonya dipasang.

---

## Yang sudah diketahui dan bukan kerusakan

Tiga hal ini memang begitu adanya — tidak perlu dilaporkan:

1. **Mengganti password tidak mengusir sesi yang sedang berjalan.** Untuk itu, nonaktifkan akunnya.
2. **Tombol "Keluar"** menampilkan halaman konfirmasi bawaan NextAuth yang berbahasa Inggris dan tanpa gaya.
3. **Browser menambahkan kop & kaki halamannya sendiri** saat mencetak (alamat, tanggal, nomor halaman). Bisa dimatikan lewat "More settings → Headers and footers".
