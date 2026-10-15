# Tautan pewawancara — rencana

**Keadaan: SEPARUH SUDAH DIKERJAKAN** (4 September 2026). Bagian membacanya
sudah jalan sebagai tautan hasil untuk user; yang tersisa form penilaiannya.
Dibahas 30–31 Agustus 2026, diubah 4 September 2026.

Berkas ini mencatat apa yang sudah disepakati, apa yang masih terbuka, dan
**alasan** tiap keputusan — supaya pembahasan berikutnya tidak mengulang dari
nol.

Jangan mengerjakan FORM PENILAIANNYA sebelum bagian "Yang masih menunggu
keputusan HRD" di bawah terjawab. Bagian membacanya sudah jalan.

---

## PEMBARUAN 4 September 2026 — separuhnya sudah dikerjakan

Bagian **BACA** dari rancangan ini sudah jadi, tapi bukan sebagai tautan
pewawancara: ia jadi **tautan hasil untuk user** (`/u/[token]`), yang dikirim
HRD dari tab Psikotes & Tes teknis. Rinciannya di `CLAUDE.md` bagian "Hasil tes
dikirim ke USER, tanpa login".

Tiga keputusan HRD yang mengubah rancangan di bawah:

| | Rancangan lama | Yang berlaku sekarang |
|---|---|---|
| Kapan tautannya terbit | saat interview dijadwalkan | **kapan pun ada hasilnya**, sejak tahap psikotes |
| Identitas penerimanya | dari `interviewGuests` | dari **daftar user per lowongan** (`position_users`) |
| Isinya | dibekukan saat terbit | **dibaca langsung**, jadi kumulatif dengan sendirinya |

Yang terakhir itu yang paling menentukan, dan ia menjawab permintaan HRD
"kalau dikirim saat kandidat sudah di tes teknis, hasilnya juga meliputi
psikotes" **tanpa satu baris pun kode penggabungan**: halamannya memang selalu
menampilkan apa yang ada sekarang.

Yang **masih berlaku apa adanya**: satu tautan satu orang, kunci diturunkan,
form kandidat tidak ikut, peringatan ipsatif wajib, akses dicatat, dan
pewawancara tidak memindahkan siapa pun di corong.

Yang **tinggal dikerjakan**: form penilaiannya — nilai 1–10, alasan,
rekomendasi. Ia menempel pada tautan yang **sudah ada**, muncul begitu orang itu
dijadwalkan interview. Bukan tautan kelima, dan bukan tabel tautan kedua.

Keempat pertanyaan di bagian "Yang masih menunggu keputusan HRD" **masih
menunggu**, dan semuanya hanya menyangkut form penilaian itu — bukan bagian yang
sudah jalan.

---

### Catatan HRD 4 September 2026 — daftar user MENGISI kotak tamu interview

**Sebagian sudah dikerjakan (22–23 September 2026), lewat jalur mode
pencatatan:**

- **"Jadwalkan interview"** di tab Lolos CV memilih penerima dari user
  **aktif** lowongan itu (semua tercentang lebih dulu, boleh dihapus centangnya)
  lalu menyimpannya sebagai `interviewGuests`.
- **"Pindahkan ke Interview…"** massal menyimpan user lowongan sebagai
  `interviewGuests` saat dipindah, jadi "Atur jadwal & kirim" sesudahnya sudah
  terisi.

Yang **belum**: kandidat yang lewat jalur **psikotes** lalu dijadwalkan dari
tab Interview — di sana kotak tamunya masih diketik. Tautan hasilnya juga
**belum** ikut disertakan di undangan interview; form penilaian tetap belum ada.

Catatan aslinya, dan ketiga syaratnya masih berlaku:

Saat HRD menjadwalkan interview, kotak alamat pewawancara (`interviewGuests`)
**terisi sendiri dari daftar user lowongan itu** — orang yang sama, yang sudah
menerima hasil tesnya.

Kenapa masuk akal: keduanya menunjuk orang yang sama. User departemen pengguna
yang dikirimi hasil psikotes adalah orang yang akan mewawancarai, dan sekarang
alamatnya diketik dua kali — sekali saat ditambahkan ke daftar user, sekali lagi
saat menjadwalkan. Ketikan kedua itu yang bisa salah, dan yang salah di sana
membuat pewawancara tidak menerima undangannya sama sekali.

Tiga hal yang harus dijaga saat mengerjakannya, dan ketiganya sudah terlihat
dari sekarang:

- **TERISI, bukan TERKUNCI.** Tamu interview tidak selalu sama dengan daftar
  user: kadang ada atasan yang ikut sekali, kadang salah satu user berhalangan.
  Kotaknya harus tetap bisa disunting — yang dihemat ketikan, bukan keputusan.
- **Yang NONAKTIF tidak ikut**, sama seperti saat mengirim hasil. Baris yang
  dinonaktifkan tetap ada demi jejak tautan lama; memasukkannya ke undangan
  berarti mengundang orang yang sudah tidak menangani lowongan itu.
- **Tautan hasilnya DIPAKAI ULANG, bukan diterbitkan lagi.** Orang itu sudah
  punya tautan untuk kandidat ini sejak tahap psikotes; menerbitkan yang kedua
  akan mematikan yang pertama, dan yang menyimpan surat lama menemukan halaman
  mati. `ResultLink` sudah unik per (sesi, user) justru untuk ini.

Ini juga yang menyambungkan kedua bagian rancangan ini: begitu jadwalnya ada,
tautan yang SAMA menampilkan form penilaiannya.

## Masalah yang dijawab

Surat undangan interview yang dikirim ke pewawancara memuat tautan ke halaman
hasil tes — dan tautan itu **tidak bisa dibuka pewawancara**, karena ia orang
dari departemen pengguna yang tidak punya akun. Suratnya bahkan mengakuinya
sendiri:

```
Hasil tes kandidat ini bisa dibaca sebelum pertemuan di:
  https://…/hrd/sessions/xxxx
(perlu login dashboard rekrutmen)
```

Akibatnya salah satu dari dua hal, dan keduanya buruk:

| Yang terjadi sekarang | Akibatnya |
|---|---|
| Pewawancara wawancara tanpa membaca hasil tes | hasil tesnya tidak dipakai sama sekali |
| Dia minta HRD kirimkan tangkapan layar | **lebih buruk daripada tautan** |

Yang kedua itu yang menentukan arah rancangan ini. Tangkapan layar tidak pernah
kedaluwarsa, tidak tercatat siapa membukanya, tinggal di galeri ponsel
selamanya, dan **kehilangan peringatan bahwa skor DISC/Belbin/PAPI tidak boleh
dibandingkan antar orang** — yang tersisa cuma angka telanjang, di tangan orang
yang paling mungkin menjajarkan dua kandidat.

Jadi dinding login itu tidak menahan datanya keluar. Ia cuma memaksa datanya
keluar lewat jalur yang tidak bisa diawasi siapa pun.

Masalah kedua, dan sebenarnya yang lebih berharga: hasil interview sekarang
disampaikan lisan/WhatsApp lalu **diketik ulang HRD**. Dua hal hilang di situ —
nuansanya (yang tercatat versi HRD atas ucapan orang lain) dan waktunya (selama
belum sempat diketik, kandidat menggantung tanpa ada yang tahu penilaiannya
sudah ada).

---

## Bentuk yang disepakati

```
Halaman pewawancara — tautan tanpa login, SATU PER ORANG

  BACA        hasil psikotes  +  ujian tulis
              form kandidat TIDAK ikut

  TULIS       Nilai                        1–10
              Alasan / hasil interview     panjang, wajib
              Rekomendasi                  dropdown + "Lainnya"
              Keterangan rekomendasi       pendek, wajib kalau "Lainnya"

              → Periksa kembali → Kirim (sekali, tidak bisa diubah)
```

HRD membaca seluruh kartu penilaian di tab **Hasil interview**, lalu menekan
tombol keputusannya sendiri.

---

## Keputusan, beserta alasannya

### 1. Jalur otentikasi KEEMPAT, kuncinya diturunkan

Sesudah kandidat (tes), screening/ujian, dan HRD. Kuncinya **diturunkan** dari
`CANDIDATE_TOKEN_SECRET` lewat satu lapis HMAC berlabel tetap — pola yang sama
dengan `src/lib/screening-token.ts`.

Diturunkan, bukan env baru: satu env yang belum diisi membuat seluruh aplikasi
gagal start, termasuk halaman tes yang tidak ada hubungannya. Kalau kunci
pewawancara perlu dicabut sendiri, naikkan labelnya — seluruh tautan pewawancara
mati seketika, tautan tes dan screening tidak tersentuh.

### 2. SATU TAUTAN PER PEWAWANCARA, bukan satu tautan bersama

Keputusan terpenting di rancangan ini, dan tidak seimbang — tautan bersama
**salah**, bukan sekadar kurang rapi. Kalau tiga pewawancara memakai tautan yang
sama:

- Penilaian yang masuk **tidak diketahui milik siapa**. Kalau ditanyakan lewat
  kotak isian "nama Anda", isinya bisa kosong, bisa salah ketik, bisa diisi nama
  orang lain — dan HRD tidak punya cara memeriksanya. Pertanyaan pertama yang
  datang dari atasan pasti "ini pendapat siapa".
- Yang mengisi kedua **menimpa atau tertolak**, dan dua-duanya buruk. Menimpa
  berarti pendapat orang pertama hilang tanpa jejak; tertolak berarti orang kedua
  tidak punya tempat menulis sama sekali.
- Bocornya tidak bisa dipersempit — satu tautan berpindah tangan berarti seluruh
  pewawancara harus diganti tautannya.

**Identitas penilainya melekat pada tautannya**, diambil dari daftar tamu
(`interviewGuests`) saat diterbitkan — **bukan dari kotak isian nama.** Yang
membuka tautan A adalah pewawancara A, titik.

### 3. Surat internal harus DIPECAH jadi satu surat per orang

Sekarang satu surat untuk semua alamat sekaligus (`tembusan.join(', ')`). Kalau
tiap orang punya tautan sendiri, itu tidak mungkin dipertahankan. Tiga akibat,
dan ketiganya kebetulan bagus:

| | Sekarang | Sesudah dipecah |
|---|---|---|
| HRD ikut menerima tautan pewawancara | ya (alamatnya ada di daftar tamu) | **tidak** — memang tidak boleh |
| Catatan kirim | satu baris untuk semua | satu baris **per pewawancara** |
| Kalau satu alamat gagal | tidak ketahuan yang mana | ketahuan namanya |

Yang kedua bukan kerapian: sekarang kalau surat internalnya gagal, "Surat belum
terkirim" cuma bisa bilang gagal — tidak bisa menyebut pewawancara mana yang
tidak menerima apa pun.

Berkas kalendernya tetap ikut di tiap surat dengan **daftar peserta yang sama
persis**, supaya jawaban "Ya/Tidak" tetap terbaca utuh. Ini justru bentuk yang
lebih benar — undangan kalender memang normalnya dikirim satu per peserta.
Nomor revisi (`interviewRevision`) **tidak** ikut naik; ia hanya naik kalau
jadwalnya benar-benar berubah.

### 4. Pewawancara TIDAK melihat penilaian pewawancara lain

Kalau pewawancara kedua membaca "kandidat bisa dipertimbangkan untuk hired" dari
yang pertama, dia tidak lagi menilai — dia menimbang apakah setuju. Padahal
gunanya mewawancara berdua justru mendapat **dua pandangan yang terbentuk
sendiri-sendiri**. Begitu saling terlihat, yang kedua kehilangan nilainya, dan
tidak ada tanda apa pun saat itu terjadi.

Tiap tautan menampilkan hasil tes (sama untuk semua) + **penilaian miliknya
sendiri**. Yang melihat semuanya cuma HRD.

### 5. Pewawancara mengisi PENILAIAN, bukan KEPUTUSAN

Tautan baca yang bocor = data terlihat orang lain. Tautan **tulis** yang bocor =
orang lain bisa menetapkan hasil interview, dan hasil itu yang menggerakkan
corong — lolos, lalu offering.

| | Siapa |
|---|---|
| Nilai, alasan, rekomendasi | pewawancara, lewat tautan |
| Keputusan lolos / tidak | **HRD, di aplikasi** |

`interviewOutcome` **tidak** disentuh tautan ini. Langkah pengetikan ulang tetap
hilang — yang tinggal cuma satu klik konfirmasi HRD, bukan penyalinan.

### 6. Nilai 1–10 boleh, TAPI tidak boleh dirata-rata atau diurutkan

Aturan "jangan mengarang angka psikometri" **tidak dilanggar**, dan bedanya
jelas:

| | Angka psikometri | Nilai 1–10 pewawancara |
|---|---|---|
| Siapa yang menghasilkan | **aplikasi**, dari rumus & tabel norma | **orang**, mengetiknya sendiri |
| Kalau salah | hasil tes orang jadi palsu | pendapat orang, dan memang itu isinya |
| Bisa dibandingkan | ya, kalau normanya membolehkan | **tidak pernah** |

Baris terakhir itu syaratnya, dan harus dijaga sengaja: **nilai ini tidak boleh
dirata-rata, diurutkan, atau dijumlahkan dengan skor tes.** Nilai 8 dari
pewawancara A dan 8 dari pewawancara B bukan angka yang sama — tidak ada satu pun
kesepakatan yang membuatnya sama.

Godaannya akan datang: "urutkan dari nilai tertinggi" terasa sangat wajar. **Itu
jangan pernah dipasang**, dan alasannya harus ditulis di kode supaya orang
berikutnya tidak memasangnya sebagai "perbaikan".

**Tiga penanda skala** (di 1, 5, dan 10) dengan kalimat pendek yang **HRD
sendiri yang menulis**, supaya dua pewawancara tidak memakai skala yang berbeda
tanpa pernah ketahuan. Bukan sepuluh keterangan — cukup tiga. Kalau HRD tidak
mau menulisnya, tetap jalan, cuma nilainya berarti lebih tipis. **Masih terbuka.**

### 7. DUA kotak tulisan, bukan tiga

Rancangan awal menghasilkan tiga: alasan, "Lainnya", dan catatan dropdown. Nomor
2 dan 3 hampir tidak bisa dibedakan orang yang sedang mengisinya. Akibatnya
bukan error — isinya **tertukar**, sebagian pewawancara menulis kesimpulannya di
catatan dan sebagian di alasan, lalu HRD harus membaca ketiganya setiap kali
karena tidak ada yang bisa dilewati dengan aman.

- **Alasan / hasil interview** — panjang, **wajib**. Ini isinya.
- **Keterangan rekomendasi** — pendek, di bawah dropdown, **wajib kalau
  "Lainnya"**.

Kotak kedua punya guna yang berbeda dari yang pertama: ia menampung **syarat**
yang menempel pada rekomendasinya — "direkomendasikan, tapi untuk posisi di
bawahnya", "bisa direkrut kalau bersedia ditempatkan di cabang". Itu bukan hasil
interview, itu batasan atas rekomendasinya, dan kalau tenggelam di paragraf
panjang ia akan terlewat.

"Lainnya" **tidak** butuh kotaknya sendiri — ia cuma membuat kotak yang sudah ada
jadi wajib.

### 8. Dropdown rekomendasi — hindari kata "hired"

Usulan awal, **kata-katanya masih keputusan HRD**:

- Sangat direkomendasikan
- Direkomendasikan
- Dipertimbangkan — ada syarat
- Perlu wawancara lanjutan
- Belum sesuai
- Lainnya

**Kata "hired" sebaiknya dihindari.** Pewawancara tidak merekrut siapa pun —
sesudah interview masih ada penawaran, negosiasi, dan kandidat yang bisa menolak.
Kalau dropdown berbunyi "Hired", dua hal terjadi sekaligus: pewawancara merasa
sudah memutuskan, dan HRD membacanya sebagai keputusan yang tinggal dijalankan.
Padahal kesepakatannya **ini sinyal, bukan keputusan.**

Sebab kedua lebih teknis: aplikasi sudah punya daftar keputusan HRD sendiri
(`HiringDecision`, `interviewOutcome`). Kalau kedua daftar memakai kata yang
sama, cepat atau lambat ada yang menyambungkannya langsung — dan pewawancara jadi
menggerakkan corong. Kata yang berbeda menjaga pemisahan itu tetap terlihat.

**Daftarnya TETAP di kode dulu, jangan langsung dibuat bisa disunting HRD.** Enam
pilihan yang disepakati sekali sudah cukup, dan "Lainnya" jadi katup pengamannya.
Kalau nanti HRD mengetik hal yang sama berulang-ulang di "Lainnya", **itu**
sinyalnya untuk memindahkan daftar ini jadi data — seperti yang sudah terjadi
pada jenis form.

### 9. Sekali kirim, tidak bisa diubah — revisi = tautan kedua yang TERLIHAT

Sama seperti jawaban screening, dan alasannya sama kuatnya: HRD bisa saja sudah
membaca dan mengambil keputusan berdasarkan tulisan yang kemudian diam-diam
berubah.

Kalau pewawancara perlu memperbaiki, jalan keluarnya bukan tombol sunting
melainkan **HRD menerbitkan tautan kedua untuk orang itu**, dan penilaiannya
masuk sebagai **kartu kedua yang terlihat**, bertanggal, bukan menimpa yang
pertama. Revisinya jadi terbaca sebagai revisi.

Ditegakkan **di dalam perintah tulisnya sendiri** (syarat "belum terkirim" ikut
di WHERE-nya), bukan dengan memeriksa lebih dulu lalu menulis — dua tombol yang
ditekan hampir bersamaan sama-sama lolos pemeriksaan terpisah. Polanya sudah ada
di `simpanPersetujuan()`.

### 10. Peringatan sebelum kirim: tampilkan kembali, bukan "Yakin?"

"Yakin?" tidak menambah keterangan apa pun dan ditekan orang secara refleks. Yang
benar: **tampilkan kembali apa yang akan dikirim** — nilainya, rekomendasinya,
tulisannya utuh — dengan dua tombol, "Kembali menyunting" dan "Kirim, saya sudah
periksa". Kalimat "tidak bisa diubah setelah dikirim" ditulis di situ, bukan
sesudahnya.

**Bukan `window.confirm`** — kotak bawaan peramban tidak bisa menampilkan isi
tulisannya, sesuai aturan yang sudah berlaku di halaman Lowongan.

### 11. Draf harus selamat kalau tabnya tertutup

Orang menulis penilaian interview panjang-panjang. Kehilangan lima ratus kata
karena laptop tertidur membuat penilaian keduanya jauh lebih pendek daripada yang
pertama — dan pendeknya **bukan karena pendapatnya berubah**.

Disimpan di perambannya sendiri (`localStorage`), lalu **dihapus begitu
terkirim** — bukan ditinggal di komputer yang mungkin dipakai bersama.

### 12. Isinya: psikotes + ujian tulis. Form kandidat TIDAK ikut

Yang paling sensitif di form kandidat (alamat, susunan keluarga, gaji terakhir)
tidak dibutuhkan siapa pun untuk menilai kecocokan kerja, dan tautan tanpa login
yang bocor membawa semuanya keluar.

Kalau suatu saat ada pewawancara yang minta melihat alasan melamar atau
pengalaman kerjanya: **jangan membuka seluruh form** — yang benar HRD memilih
bagian mana yang ikut. Bedanya besar: satu bagian dipilih sadar, versus seratus
tiga puluh pertanyaan terbuka karena satu permintaan.

**Peringatan ipsatif WAJIB ada di halaman itu**, beserta pengecualian IQ CFIT.
Pewawancara justru pembaca yang paling mungkin menjajarkan dua kandidat.

### 13. Masa berlaku ditentukan HRD — tapi ada jebakan yang harus dijaga

Tautan ini bukan cuma untuk **dibaca sebelum** interview; ia juga tempat
**menulis sesudahnya**. Kalau HRD menetapkan masa berlaku sampai hari interview,
pewawancara yang membukanya besok pagi menemukan halaman mati, dan
**penilaiannya tidak pernah sampai ke mana-mana**. Tidak ada error di sisi HRD;
yang terjadi cuma penilaian yang tidak pernah datang.

Karena itu:

- Kotak tanggalnya **terisi otomatis beberapa hari SESUDAH** hari interview.
- Layar **menolak atau memperingatkan keras** kalau HRD mengetik tanggal sebelum
  hari interviewnya.
- Kalau **jadwalnya diundur, masa berlaku ikut maju.** Kalau tidak, interview
  yang dipindah ke minggu depan bertemu tautan yang sudah mati.

Tanggalnya **mutlak**, bukan "+N hari" — sama seperti `bukaKembaliSesi()` dan
`periksaTanggalBuka()`, jadi tanggal yang tidak ada di kalender ikut ditolak.

### 14. Aksesnya dicatat

`firstAccessAt` / `lastAccessAt` per tautan, pola yang sudah ada di
`screening_submissions`. Ini pertanda awal kalau tautannya berpindah tangan —
**dan** diam-diam berguna: HRD jadi tahu pewawancara sempat membaca hasil tesnya
atau tidak sebelum masuk ruangan.

Saat penilaiannya dikirim, IP dan user-agent dicatat, seperti `agreedIp` /
`agreedUserAgent` pada persetujuan naskah.

**Membuka tautan tidak mengubah apa pun** selain kedua kolom itu — pemindai
antivirus dan penyaring spam membuka setiap tautan di dalam pesan sebelum
orangnya sempat membaca.

### 15. HRD yang ikut interview: form dan tempatnya SAMA, pintunya berbeda

Tidak semua HRD ikut interview, tapi kalau ikut, dia juga pewawancara.

**Formnya sama, tabelnya sama, kartunya sama — yang berbeda cuma pintunya.**
Pewawancara luar masuk lewat tautan tanpa login; HRD mengisi form yang sama
persis **dari dalam dashboard**. Penilaiannya muncul berdampingan di daftar yang
sama, ditandai namanya.

Dua hal didapat sekaligus: tidak ada tautan bearer beredar di kotak masuk HRD,
dan penilaian HRD tidak jadi jenis data kedua yang harus dibaca di tempat lain.
Penanda "2 dari 3 penilaian masuk" pun tetap benar.

Satu hal yang harus tetap terpisah walau orangnya sama: **penilaian bukan
keputusan.** HRD melakukan dua tindakan berbeda — menulis pandangannya sebagai
peserta wawancara, lalu memutuskan sebagai HRD setelah membaca seluruh penilaian
termasuk miliknya. Kalau digabung jadi satu tombol, pandangan pribadinya berubah
jadi keputusan tanpa sempat disandingkan dengan pendapat orang lain.

### 16. Munculnya di layar HRD: tab "Hasil interview"

Di situlah HRD memutuskan lolos atau tidak, jadi di situ pula penilaian
pewawancara harus terbaca. Tab itu memang **belum punya jendela sendiri** —
sampai sekarang masih menautkan keluar ke halaman sesi. Jadi ini sekaligus alasan
yang bagus untuk membuatnya.

Yang terlihat di **daftar**, tanpa membuka apa pun: penanda **"2 dari 3
penilaian masuk"**. Itulah sinyalnya — HRD tahu bahannya sudah lengkap atau masih
menunggu satu orang, tanpa membuka satu per satu. Penyebutnya dari
`interviewGuests`.

**Belum perlu surat pemberitahuan ke HRD** tiap ada penilaian masuk. Penanda di
daftar sudah menjawab kebutuhannya, sementara surat menuntut nilai `JenisSurat`
baru sendiri supaya kegagalannya ikut tercatat di "Surat belum terkirim" —
pekerjaan tambahan untuk hal yang belum tentu dipakai.

---

## Batas yang tidak boleh dilanggar

Ringkasan, supaya bisa dibaca cepat saat mengerjakannya:

1. **Pewawancara tidak memindahkan siapa pun di corong.** `interviewOutcome` dan
   `HiringDecision` hanya disentuh HRD yang login.
2. **Nilai 1–10 tidak pernah dirata-rata, diurutkan, atau dijumlahkan** dengan
   skor tes.
3. **Peringatan ipsatif + pengecualian IQ CFIT wajib** di halaman pewawancara.
4. **Kandidat tidak pernah menyentuh tautan ini.** Jalur keempat, terpisah dari
   tautan tes, form, dan ujian.
5. **Satu tautan satu pewawancara.** Identitas dari tautannya, bukan dari kotak
   isian.
6. **Sekali kirim tidak bisa diubah**, ditegakkan di dalam perintah tulisnya.
7. **Form kandidat tidak ikut** tanpa keputusan HRD yang menyebut bagian mana.
8. **Kunci diturunkan** dari `CANDIDATE_TOKEN_SECRET`, bukan env baru.

---

## Yang masih menunggu keputusan HRD

| | Pertanyaan | Kalau tidak dijawab |
|---|---|---|
| 1 | **Kata-kata final dropdown rekomendasi** | pakai enam usulan di atas, tanpa kata "hired" |
| 2 | **Tiga penanda skala 1 / 5 / 10** — ditulis atau dibiarkan polos | dibiarkan polos; nilainya berarti lebih tipis |
| 3 | **Pewawancara boleh melihat penilaiannya sendiri sesudah terkirim?** | ya, tanpa tombol sunting — supaya dia yakin tulisannya sampai |
| 4 | Masa berlaku bawaan: berapa hari **sesudah** hari interview | — |

Nomor 1 dan 4 keputusan cepat. Nomor 2 yang biasanya lama, dan justru karena itu
sebaiknya tidak menahan sisanya.

---

## Yang perlu dikerjakan (belum dipecah jadi langkah)

Daftar kasar, bukan urutan kerja:

- Tabel penilaian interview (satu baris = satu penilaian satu pewawancara satu
  sesi) + tabel/kolom tautan pewawancara.
- `src/lib/pewawancara-token.ts` — kunci diturunkan, pola `screening-token.ts`.
- Aturan murni di `src/lib/` + skrip `npm run cek:pewawancara`, seperti
  `cek:sesi` / `cek:screening`. Termasuk: masa berlaku tidak boleh sebelum hari
  interview, sekali kirim, "Lainnya" mewajibkan keterangan.
- Halaman `/w/[token]` (di luar `middleware.ts`, seperti `/t/**` dan `/s/**`) +
  route POST-nya.
- Penerbitan tautan saat `SCHEDULE_INTERVIEW` / `KIRIM_UNDANGAN`, satu per alamat
  di `interviewGuests`.
- **Pecah surat internal** jadi satu per pewawancara, dengan satu `catatKirim`
  per alamat.
- Jendela **Hasil interview** di `LamaranList.tsx` + penanda "N dari M penilaian
  masuk" + form penilaian versi HRD di dalamnya.
- Membuka kembali / menerbitkan ulang tautan pewawancara, mengikuti
  `tautan-buka.ts`.
- Perbarui `CLAUDE.md` (invariant), `README.md`, `TODO.md`, `CHANGELOG.md`.

---

## Riwayat pembahasan

| Tanggal | Yang berubah |
|---|---|
| 30 Agu 2026 | Pertanyaan awal: bisakah tautan hasil tes tanpa login, dan memuat hasil interview? |
| 31 Agu 2026 | Ditetapkan: satu tautan per pewawancara, tidak saling melihat, sekali kirim, HRD tetap memutuskan. Semula penilaian **tanpa angka**; berubah jadi **nilai 1–10 + alasan**. Tiga kotak tulisan diringkas jadi dua. Form kandidat dikeluarkan dari isi tautan. HRD tidak menerima tautan; kalau ikut interview, mengisi form yang sama dari dashboard. |
