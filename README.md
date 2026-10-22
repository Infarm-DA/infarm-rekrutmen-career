# Test Rekrutmen Infarm

Web app test rekrutmen online. Kandidat mengakses via link unik tanpa login;
hasil masuk ke dashboard HRD yang butuh login.

Modul aktif: **PAPI Kostick**, **DISC**, **Belbin Team Roles**, **Kraepelin
bentuk kotak**, dan **CFIT**. Kraepelin bentuk kolom ada tapi sengaja dimatikan
— hasil lama harus tetap bisa dibuka. **Holland** belum dikerjakan.

Struktur reusable: menambah test baru berarti menambah engine scoring dan berkas
data. **Tabel database hampir selalu tidak berubah** — satu pengecualian sejauh
ini, `attempt_sections` untuk CFIT, dan sebabnya bukan bentuk soalnya melainkan
bentuk waktunya (tiap bagian dimulai kandidat sendiri setelah menonton video).

Di luar tes, aplikasinya mencatat seluruh perjalanan pelamar: lamaran masuk →
screening → psikotes → ujian tulis → interview → penawaran → masuk kerja.
**Sejak 22 September 2026 dipakai dalam mode pencatatan** — psikotes ditahan
selama paket hosting masih gratis, dan kandidat Lolos CV bisa dijadwalkan
langsung ke interview (sesi tanpa tes, undangan WhatsApp bertemplate). Keadaan
terkini ada di [docs/STATUS.md](docs/STATUS.md).

## Setup

Database memakai **Supabase**. Ambil dua alamat koneksi dari tombol *Connect*
di dashboard project Supabase:

| Variabel | Alamat Supabase | Dipakai untuk |
|---|---|---|
| `DATABASE_URL` | Transaction pooler, port **6543**, tambahkan `?pgbouncer=true` | aplikasi saat berjalan |
| `DIRECT_URL` | Session pooler, port **5432** | `prisma migrate` saja |

Migrasi tidak bisa lewat transaction pooler, dan tanpa `?pgbouncer=true` Prisma
gagal dengan error *prepared statement already exists* — itu sebabnya keduanya
dibutuhkan.

```bash
cp .env.example .env      # isi DATABASE_URL, DIRECT_URL & secret
npm install
npx prisma migrate dev --name init
npm run db:seed                 # akun admin + definisi keenam test (item bank masih kosong)
npm run import:disc-norms       # tabel konversi tally -> skor standar (3 line)
npm run import:disc-items       # item bank + kunci skoring
npm run import:disc-profiles    # 40 rumus + rujukan kepribadian
npm run import:belbin           # 7 soal Belbin + keterangan 9 peran
npm run import:papi             # 90 soal PAPI + keterangan 20 faktor & kelompok
npm run cek:papi-norms          # periksa rentang papi-norms.csv (tanpa database)
npm run import:papi-norms       # rentang skor + deskripsi hasil per faktor
npm run import:kraepelin-grid    # Kraepelin bentuk KOTAK — ini yang dipakai HRD
npm run import:kraepelin-norma   # tabel Kecepatan & Ketelitian (skala 1-7)
npm run import:cfit              # 50 soal gambar + kunci + lamanya tiap bagian
npm run import:cfit-norma        # tabel konversi jumlah benar -> IQ
npm run import:cfit-contoh       # soal CONTOH untuk simulasi HRD — TANPA kunci
npm run verify:disc             # verifikasi engine scoring (tanpa database)
npm run verify:belbin
npm run verify:papi
npm run verify:kraepelin-grid
npm run verify:cfit
npm run dev
```

Keenam `verify:*` berjalan tanpa database — dibaca langsung dari berkas data —
jadi bisa dipakai untuk memeriksa transkripsi sebelum apa pun di-import.
Di sampingnya ada belasan `cek:*` yang menguji aturan di luar scoring (tahap,
lowongan, screening, WhatsApp, sesi, simulasi, video, dan seterusnya), juga
tanpa database. Daftar lengkapnya di `CLAUDE.md` bagian **Perintah**.

Satu test baru bisa dikirim ke kandidat **hanya kalau ia aktif** —
`npm run tes:aktif -- --kode CFIT`. Yang dimatikan benar-benar tidak bisa
dikirim, termasuk lewat panggilan langsung ke API.

### Item bank DISC

Item bank 24 blok beserta kunci skoringnya ada di
[prisma/data/disc-items.csv](prisma/data/disc-items.csv).

```
block,option_key,statement,dimensi_p,dimensi_k
1,C,"Petualang, Mengambil resiko",*,D
```

`option_key` mengikuti urutan tampil pernyataan dalam blok (A = baris pertama).
`dimensi_p` / `dimensi_k` berasal dari kunci skoring instrumen: huruf berarti
pernyataan itu di-skor pada graph tersebut, `*` berarti **tidak menghasilkan
nilai**. Contoh di atas: dipilih sebagai "Paling" tidak menambah apa pun;
dipilih sebagai "Kurang" menambah tally D di Graph II.

Konsekuensinya, **total tally tidak sama dengan jumlah blok**. Tally maksimum
yang mungkin dicapai:

| | D | I | S | C |
|---|---|---|---|---|
| Graph I (Paling) | 20 | 18 | 19 | 15 |
| Graph II (Kurang) | 21 | 19 | 19 | 16 |

Angka itu sekaligus menjelaskan mengapa tabel norma berhenti di baris 20 dan
mengapa tiap dimensi punya kolom konversi sendiri. Satu pengecualian: D pada
Graph II bisa mencapai 21, sehingga band norma terakhir dibuat terbuka ke atas.
`npm run verify:disc` memeriksa hal ini setiap kali dijalankan.

Validator
menolak file yang bloknya tidak lengkap, tidak memuat D-I-S-C tepat satu kali,
statement-nya kosong, `dimensi_p` dan `dimensi_k` menyebut huruf berbeda, atau
kedua kolomnya `*`. Import juga ditolak kalau bank soal versi itu sudah dipakai
kandidat — buat `TestDefinition` versi baru supaya hasil lama tetap bisa diaudit.

### Perbedaan penulisan yang perlu dikonfirmasi

Empat pernyataan berbeda antara screenshot sheet dan daftar yang dikirim via
chat. Yang dipakai di CSV adalah versi screenshot (sheet asli):

| Blok | Dipakai (sheet) | Versi chat |
|---|---|---|
| 2A | Lembut suara, Pendiam | Lembut, suara, pendiam |
| 3A | Menyemangati orang | Menyenangi orang |
| 5C | Usaha menjaga keseimbangan | Ubah menuju keseimbangan |
| 12D | **Menuntut**, Kasar | **Menurut**, kasar |
| 7B | Cenderung janji berlebihan | Cenderung jadi berlebihan |

Blok 12D paling perlu dicek — "menuntut" dan "menurut" artinya berlawanan, dan
pernyataan itu mewakili dimensi D.

### Norma

Dua jenis baris norma, dibutuhkan berurutan:

1. `SCALE_CONVERSION` — tally mentah → skor standar. Sudah terisi dari
   [disc-norms-conversion.csv](prisma/data/disc-norms-conversion.csv) (Line 1 &
   Line 2) dan [disc-norms-line3.csv](prisma/data/disc-norms-line3.csv) (Line 3).
2. `CATEGORY` — batas mana yang disebut tinggi/sedang/rendah. **Belum ada.**
   Sampai baris ini dimasukkan, kolom kategori di dashboard tetap kosong;
   program tidak mengarang batasnya.

**Ketiga line punya tabel konversinya sendiri.** Graph III dikonversi dari
selisih tally lewat tabel Line 3 — bukan dari menjumlahkan skor standar Line 1
dan Line 2. Kedua cara memberi angka berbeda; contoh perhitungan HRD
mengonfirmasi yang pertama:

| | tally | skor standar |
|---|---|---|
| Line 1 D | 1 | −5,3 |
| Line 2 D | 8 | −1,5 |
| Line 3 D | 1 − 8 = −7 | **−3,0** (bukan −6,8) |

Kedua belas angka pada contoh itu dipakai sebagai kasus uji di
`npm run verify:disc`, jadi salah transkripsi pada tabel norma akan langsung
terdeteksi.

### Rujukan kepribadian

40 profil (kode DISC, nama personality, poin detail, profesi yang sesuai, dan
deskripsi kepribadian) ada di
[disc-profiles.txt](prisma/data/disc-profiles.txt), disalin apa adanya dari
bagian "RUJUKAN" dokumen HRD. Importer membaca format `NO PROFIL :` / `DETAILS:`
itu langsung, jadi kalau isinya diperbarui cukup jalankan
`npm run import:disc-profiles` lagi — tanpa mengubah kode.

**Sel yang masih kosong:** tabel Line 3 kolom **S pada selisih +6** tidak ada
isinya di sumber. Tidak ada baris norma yang dibuat untuk sel itu — kandidat
yang kena nilai tersebut menampilkan "—" pada skor standar S beserta peringatan,
bukan angka hasil interpolasi. Lengkapi angkanya lalu jalankan
`npm run import:disc-norms` lagi.

Setiap import membuat versi norma baru dan menonaktifkan yang lama — versi lama
tidak dihapus, karena `test_results.norm_table_id` merujuknya.

Buat link kandidat (setelah login HRD, cookie session dibutuhkan):

```
POST /api/hrd/sessions
{ "testCodes": ["DISC"], "invitedEmail": "kandidat@email.com", "validForDays": 7 }
→ { "sessionId": "...", "link": "http://localhost:3000/t/<token>", "expiresAt": "..." }
```

`link` hanya muncul sekali di response ini — signature-nya tidak disimpan
plaintext di database.

### Mengelola sesi yang sudah dibuat

Panel **Kelola sesi** di halaman detail kandidat, semuanya lewat satu endpoint
`POST /api/hrd/sessions/[sessionId]`:

| Aksi | Body | Efeknya |
|---|---|---|
| `CANCEL` | `note?` | Link ditolak. Jawaban & hasil **tidak** dihapus. |
| `REACTIVATE` | — | Kebalikan `CANCEL`. Status dihitung ulang dari keadaan attempt, bukan dikembalikan ke status lama yang mungkin sudah basi. |
| `EXTEND` | `days` | Batas baru dihitung dari batas sekarang, atau dari sekarang kalau sudah lewat. Sesi `EXPIRED` ikut dihidupkan. |
| `RELINK` | — | Token baru untuk sesi yang sama. **Link lama langsung mati** — tokenId-nya tidak ada lagi di database. Progres kandidat tidak hilang. |
| `EXTRA_TIME` | `attemptId`, `minutes` | Tambah waktu satu test. |

`EXTRA_TIME` berperilaku berbeda menurut keadaan test-nya, karena timer baru
mulai saat kandidat menekan "Mulai":

| Keadaan test | Yang ditambah |
|---|---|
| Belum dimulai | `durationSeconds` — bukan deadline |
| Sedang berjalan | `deadlineAt` digeser dari deadline sekarang |
| Sudah tertutup | attempt dibuka kembali, deadline dihitung dari sekarang |

Ditolak kalau sesi dibatalkan atau masa berlaku link sudah habis — menambah
waktu tidak ada gunanya kalau kandidat tetap tidak bisa masuk. Jawaban yang
sudah tersimpan tidak pernah dihapus oleh aksi mana pun di tabel ini.

Setiap aksi tercatat di `review_logs` lewat kolom `test_session_id` dan tampil
sebagai "Riwayat tindakan pada sesi ini" di halaman detail.

## Struktur

```
prisma/
  schema.prisma            skema database + catatan desain
  seed.ts                  admin + definisi keenam test (tanpa item bank)
  data/                    SELURUH data psikometri — CSV/TXT/JSON, bukan kode
  data/cfit/               50 gambar soal CFIT (01.jpg..50.jpg) — SENGAJA bukan di public/
  data/cfit-video/         cara lama video instruksi — tidak dibaca lagi (lihat "Video instruksi")
  data/video-youtube.json  tautan YouTube keenam video instruksi
  import-*.ts              validator + importer per modul
src/
  middleware.ts            proteksi /hrd/** dan /api/hrd/**
  lib/
    env.ts                 validasi env saat boot
    prisma.ts              singleton Prisma client
    candidate-token.ts     signed token kandidat (HMAC), bukan session auth
    candidate-session.ts   guard akses + timer server-side + tutup & hitung attempt
    sessions.ts            pembuatan sesi + batalkan/perpanjang/relink/tambah waktu
    auth.ts                NextAuth credentials + role
    guards.ts              requireHrd / requireAdmin / getApiHrdUser
    validation.ts          skema Zod
    labels.ts              terjemahan istilah teknis ke bahasa HRD
    scoring/
      types.ts             kontrak { finalScores, calculationSteps, ... }
      registry.ts          peta (metode, versi formula) -> engine
      norms.ts             pemuat tabel norma dari DB
      run.ts               jalankan engine + simpan hasil (engine-agnostic)
      disc.ts              engine DISC v1 (3 graph + audit trail)
      profile-rules.ts     evaluator 40 rumus No Profil (tanpa eval)
      belbin.ts            engine Belbin v1 (rekap poin + peringkat)
      papi.ts              engine PAPI v1 (hitung huruf + rentang norma)
      kraepelin.ts         engine Kraepelin bentuk kolom v1
      kraepelin-grid.ts    engine Kraepelin bentuk kotak v1 (Kecepatan & Ketelitian)
      cfit.ts              engine CFIT v1 (jumlah benar -> IQ)
    cfit.ts                aturan bentuk CFIT: bagian, jendela waktu — MURNI
    cfit-gambar.ts         pembaca berkas gambar soal (Node runtime, bukan public/)
    cfit-video.ts          pembaca berkas video cara lama — tidak dipakai layar maupun route
    video-youtube.ts       tautan YouTube video instruksi — MURNI (cek:video)
    video-instruksi.ts     aturan video Supabase — MURNI; video-storage.ts penghubungnya
    template-wa.ts         template WhatsApp undangan interview — MURNI (cek:whatsapp)
    lamaran-aksi.ts        lolos CV, buat link tes, interview langsung, pindah ke interview
  app/
    t/[token]/             halaman kandidat (tanpa login) + runner per modul
    hrd/                   dashboard HRD (butuh login) + tampilan hasil per modul
    api/candidate/…        profile / start / answer / time / submit
    api/hrd/…              sessions (buat + kelola), review, recalculate
scripts/
  verify-*.ts              uji engine memakai data asli, tanpa database
  create-link.ts           buat link kandidat dari terminal
  set-password.ts          ganti password akun HRD
```

Menambah modul test = tambah engine di `scoring/`, daftarkan di
[registry.ts](src/lib/scoring/registry.ts), tambah berkas data + importer, dan
tambah komponen runner/hasil. Tabel database hampir selalu tidak berubah — satu
pengecualian sejauh ini, `attempt_sections` untuk CFIT, dan sebabnya bukan bentuk
soalnya melainkan bentuk waktunya.

## Keputusan desain penting

> **Aturannya beserta alasannya ada di [CLAUDE.md](CLAUDE.md) bagian
> "Arsitektur"** — itu satu-satunya pemiliknya. Kalau ada yang berubah, ubah di
> sana.
>
> Yang di bawah ini hanya **rincian pelaksanaannya**: nama endpoint, nama status,
> angka toleransi. Hal yang dibutuhkan saat membaca kode, bukan saat memutuskan.
>
> Sampai 20 Agustus 2026 kedua berkas menjelaskan hal yang sama dengan kata-kata
> berbeda. Itu jenis penggandaan yang pasti menyimpang, dan penyimpangannya tidak
> menimbulkan error — hanya dua dokumen yang sama-sama terlihat benar.

| Keputusan | Bagian di CLAUDE.md |
|---|---|
| Timer dipegang server, bukan browser | Timer dipegang server |
| Simpan jawaban & hitung skor = dua transaksi terpisah | Alur scoring |
| Audit trail wajib pada setiap engine | Kontrak engine scoring |
| Norma dibaca dari database, bukan hardcode | Norma dibaca dari database |
| Kandidat & HRD dua jalur otentikasi terpisah | Dua jalur otentikasi |

### Rincian pelaksanaan

**Timer.** `deadline_at` = `startedAt + durationSeconds`. Browser menanyakan sisa
waktu ke `GET /api/candidate/[token]/attempt/[id]/time` tiap 15 detik; endpoint
itu dan endpoint `answer` sama-sama memanggil `assertAttemptOpen()`. Jawaban yang
masuk setelah deadline **+3 detik toleransi jaringan** ditolak — memanipulasi jam
lokal, mematikan JavaScript, atau mem-POST manual tidak menambah waktu.

**Scoring.** `closeAttempt()` membuat `test_results` berstatus
`PENDING_CALCULATION` di transaksi pertama. Kalau scoring otomatis gagal,
kandidatnya muncul di dashboard dengan penanda **"Skor belum jadi"** — status
`PENDING_CALCULATION` atau `CALCULATION_FAILED` berarti ada yang tidak beres,
bukan antrean biasa. Hasil lama tersimpan sebagai snapshot di `review_logs`, jadi
menghitung ulang tidak menghapus jejak hitungan sebelumnya.

**Audit trail.** Bentuk kembaliannya
`{ finalScores, calculationSteps, summary, contributions, warnings }`;
`calculationSteps` masuk ke kolom JSONB `test_results.calculation_steps`.

**Norma.** `test_results.norm_table_id` mencatat norma mana yang dipakai saat
hasil itu dihitung.

**Otentikasi.** Tidak ada route `/hrd/**` yang bisa dicapai dengan token
kandidat.

## Alur perhitungan DISC

Mengikuti lembar skoring manual HRD, langkah demi langkah:

1. **Tally.** Line P = jumlah huruf per dimensi pada kolom P (Paling), Line K =
   idem untuk kolom K (Kurang). Kolom `*` menampung pilihan yang tidak
   menghasilkan nilai. `D + I + S + C + *` = jumlah blok yang dijawab; angka ini
   ikut ditampilkan di audit trail supaya bisa dicocokkan dengan hitungan manual.
2. **Line −** = Line P − Line K per dimensi.
3. **Konversi.** Setiap line dicari nilainya di tabel konversinya masing-masing.
4. **40 kolom rumus.** Skor standar tiap line diuji ke 40 rumus secara
   berurutan; nomor kolom pertama yang bernilai 1 menjadi No Profil line itu.
5. **Rujukan profil.** Line P → Mask Public Self, Line K → Core Private Self,
   Line − → Mirror Perceived Self. Deskripsi Kepribadian diambil dari profil
   Line −. Ketiganya ditampilkan beserta grafik batangnya di dashboard.
6. **Kategori tinggi/sedang/rendah** — menunggu batas dari psikolog.

Contoh perhitungan end-to-end HRD (No Profil 10 / 18 / 2) dipakai sebagai kasus
uji di `npm run verify:disc`.

### Asumsi yang masih perlu dikonfirmasi

Terpusat di [src/lib/scoring/disc.ts](src/lib/scoring/disc.ts) dan ikut tercatat
di audit trail tiap hasil.

- **A1** — kode dominan diambil dari Line 3; sebuah dimensi masuk kode kalau
  selisihnya di atas 0. Ini properti matematis skor ipsatif, bukan batas norma.
  Kolom kategori tinggi/sedang/rendah tetap kosong: HRD mengonfirmasi (11 Agustus
  2026) bahwa DISC memang tidak memakai pengelompokan itu.

### Dua celah pada 40 rumus penentuan profil

Ke-40 rumus tidak mencakup dua kombinasi tanda, dan keduanya bisa benar-benar
terjadi — bukan kasus teoretis:

- **Keempat dimensi > 0.** Contoh nyata: tally Line P `D=8 I=5 S=6 C=5`
  (totalnya tepat 24) menghasilkan skor standar `1 / 3 / 1 / 2`. Tidak ada satu
  pun dari 40 rumus yang cocok.
- **Keempat dimensi ≤ 0.**

Kandidat yang jatuh ke salah satunya tidak mendapat No Profil. Engine
menandainya sebagai peringatan di halaman hasil dan menyarankan review
psikolog — tidak menebak profil terdekat. Kalau lembar kerja HRD punya aturan
tambahan untuk kasus ini, tambahkan sebagai rumus ke-41 dst. di
[disc-profile-rules.json](prisma/data/disc-profile-rules.json).

### Transkripsi yang perlu dicek ke sumber asli

Dua sel pada kolom **D Line 2** (tally 17 dan 18) tertulis positif `6,7` dan `7`
di sumber, sementara seluruh kolom itu menurun monoton. Disimpan sebagai `-6,7`
dan `-7`. Validator import memeriksa monotonisitas setiap kolom, jadi kesalahan
tanda serupa akan menolak import, bukan diam-diam masuk.

## Alur perhitungan Belbin

1. **Pembagian poin.** 7 soal, tiap soal 9 pernyataan yang masing-masing mewakili
   satu peran. Kandidat membagi tepat 10 poin per soal — boleh 10 di satu
   pernyataan, boleh dipecah. Total seluruh peran 70.
2. **Rekap** poin per peran dari ketujuh soal.
3. **Peringkat** 1–9 tanpa peringkat kembar, mengikuti lembar kerja HRD; skor
   yang sama diurutkan memakai urutan baku peran (IM CO SH PL RI ME TW CF SP).
   Seri yang jatuh tepat di batas tiga besar dimunculkan sebagai peringatan.
4. **Tiga peran teratas** ditampilkan beserta kelebihan dan kekurangannya, plus
   radar chart sembilan peran.

Tidak ada tabel norma: skornya ipsatif — dibandingkan antar peran dalam diri
kandidat yang sama, bukan terhadap kelompok pembanding.

Contoh perhitungan manual HRD (total 2/2/7/0/5/20/20/6/8, tiga teratas ME-TW-SP)
dipakai sebagai kasus uji di `npm run verify:belbin`.

Durasi 15 menit di [seed.ts](prisma/seed.ts) masih asumsi — belum dikonfirmasi HRD.

## Alur perhitungan PAPI Kostick

1. **Baca pilihan kandidat.** 90 soal, tiap soal berisi dua pernyataan (A dan B)
   yang masing-masing mewakili satu dari 20 faktor. Kandidat memilih **satu**.
   Soal yang tidak dijawab dilewati, tidak ditebak, dan muncul sebagai peringatan.
2. **Hitung huruf.** Tiap pilihan menambah 1 poin ke faktor pernyataan yang
   dipilih — persis tabel "jumlah x per huruf" pada lembar kerja manual. Setiap
   faktor muncul **tepat 9 kali** di antara 180 pernyataan, jadi skor tiap faktor
   berkisar 0–9 dan jumlah kedua puluh faktor selalu 90.
3. **Rentang lewat norma.** Skor dicocokkan ke rentangnya pada
   [papi-norms.csv](prisma/data/papi-norms.csv) untuk memperoleh kalimat
   deskripsi hasil. Jumlah rentang berbeda tiap faktor dan tidak ada kategori
   Rendah/Sedang/Tinggi — lihat "Norma PAPI" di bawah. Batas dan teksnya data,
   bukan rumus di dalam kode.
4. **Kelompok & peringkat.** Kedua puluh faktor dikelompokkan sesuai lembar kerja
   (Arah Kerja, Tipe Kerja, Aktivitas Kerja, Kepatuhan, Kepemimpinan, Relasi
   Sosial, Temperamen) dan diurutkan dari skor tertinggi sebagai alat bantu baca.
   Dashboard menampilkan radar dua puluh sumbu, lima faktor tertinggi & terendah,
   lalu kartu per kelompok.

Seperti Belbin, **skornya ipsatif**: memilih A berarti tidak memilih B, sehingga
total selalu 90 berapa pun jawabannya. Angka satu faktor hanya bermakna relatif
terhadap faktor lain pada orang yang sama — bukan perbandingan antar kandidat.
Peringkat 1–20 hanya alat baca; yang bermakna adalah skor tiap faktor beserta
kalimat rentangnya.

### Bank soal & kunci faktor

180 pernyataan beserta faktornya ada di
[papi-items.csv](prisma/data/papi-items.csv):

```
soal,option_key,statement,faktor
1,A,"Saya seorang pekerja keras",G
1,B,"Saya tidak mudah murung",E
```

Kolom `faktor` memakai **kunci koreksi HRD (7 Agustus 2026)**, menggantikan huruf
pada dokumen pertama yang banyak tertukar antara pernyataan A dan B. Validator
menolak import kalau nomor soal bolong, satu soal tidak berisi tepat A dan B,
pernyataannya kosong, kedua pernyataan dalam satu soal berfaktor sama (pilihan
kandidat jadi tidak membedakan apa pun), atau ada faktor yang tidak muncul tepat
9 kali.

Keterangan 20 faktor — nama, kelompok, arti skor rendah & tinggi — ada di
[papi-factors.txt](prisma/data/papi-factors.txt) dan ikut masuk lewat
`npm run import:papi`.

Contoh 90 tanda "x" pada dokumen HRD dipakai sebagai kasus uji di
`npm run verify:papi`. **Jumlah hurufnya berbeda dari tabel di dokumen awal untuk
16 dari 20 huruf** justru karena kunci faktornya sudah dikoreksi — keduanya tetap
berjumlah 90. Rinciannya beserta hal-hal yang perlu dikonfirmasi HRD ada di
[docs/acuan-teknis.md](docs/acuan-teknis.md) Bagian C.

### Norma PAPI

Formatnya empat kolom: `faktor,skor_min,skor_max,deskripsi`
di [papi-norms.csv](prisma/data/papi-norms.csv).

**PAPI tidak memakai kategori Rendah/Sedang/Tinggi** (keputusan HRD, 11 Agustus
2026). Lembar tafsir PAPI memberi jumlah rentang yang berbeda-beda tiap faktor —
dari tiga sampai enam (L dan P) — jadi tiga kategori tetap tidak bisa
memuatnya. Halaman hasil menampilkan skor 0–9 beserta kalimat penjelasan
rentangnya, tanpa sebutan tingkatan.

Isinya **diganti seluruhnya 19 Oktober 2026** dengan lembar tafsir baru dari
HRD: 81 rentang, semuanya berkalimat, disalin apa adanya. Hasil yang dihitung
sebelumnya tetap merujuk norma versi lamanya (`test_results.norm_table_id`);
kalimat barunya baru muncul pada hasil yang dihitung atau dihitung ulang
sesudah `npm run import:papi-norms`.

**22 Oktober 2026:** seluruh butir lembar (Value 1–4 di "Norma PAPI.xlsx") kini
ikut — versi 19 Oktober hanya memuat Value 1, sehingga 72 butir tidak pernah
tampil. Salinan mentah lembarnya di
[papi-lembar-hrd.csv](prisma/data/papi-lembar-hrd.csv), dan `npm run cek:norma`
memastikan keduanya sama butir demi butir. Pada hari yang sama tafsir per faktor
juga baru benar-benar tampil: pencari norma sebelumnya menolak baris tanpa
kategori, jadi kalimatnya kosong di setiap hasil PAPI sejak 11 Agustus 2026.

Konsekuensinya: **tidak ada lagi teks pengganti.** Dulu rentang yang deskripsinya
kosong dipinjami teks "arti skor rendah/tinggi" karena dengan tiga kategori jelas
mana yang rendah dan mana yang tinggi. Sekarang menebak rentang mana yang
"tinggi" sama saja mengarang, jadi rentang kosong dilaporkan apa adanya.

Alur mengubahnya:

```bash
npm run cek:papi-norms      # periksa berkasnya, TANPA database
npm run import:papi-norms -- --alasan "Lembar tafsir baru dari psikolog"   # baru masukkan
```

Keduanya menolak berkas yang rentangnya **bertindih** (satu skor punya dua
penjelasan, dan yang menang ditentukan urutan baris) atau **berlubang** (ada
skor yang tidak dapat penjelasan apa pun). `cek:` melaporkan semuanya sekaligus
beserta nomor barisnya; `import:` membatalkan seluruh import.

Sejak Tahap H5 (21 Oktober 2026) keempat tabel norma — PAPI, DISC, Kraepelin
kotak, CFIT — juga bisa diubah admin di **Psikotes → Norma** (ubah sel atau
unggah berkas berformat sama), lewat pemeriksa yang SAMA dengan importer.
Setiap versi baru wajib beralasan dan tercatat asal, pembuat, dan sidik isinya.
Kalau versi berlaku berbeda dari berkas di sini (`npm run periksa:norma`),
unduh CSV versi itu dari layar, timpa berkasnya, lalu commit.

Durasi 25 menit di [seed.ts](prisma/seed.ts) masih asumsi — HRD memutuskan
dibiarkan seperti ini dulu (11 Agustus 2026).

## Alur perhitungan Kraepelin (bentuk KOTAK)

Bentuk inilah yang dipakai Infarm. Aturannya panjang dan saling mengikat, jadi
**yang berlaku ada di `CLAUDE.md`** bagian *"Kraepelin ada DUA bentuk"* — di
sini cuma bentuk kasarnya, supaya tidak ada dua sumber yang bisa menyimpang.

Satu soal = satu kotak angka: dua bergaris **bawah** (dijumlahkan), beberapa
bergaris **atas** (pengecoh), sisanya polos. Jawabannya angka terakhir hasil
penjumlahan — 9 + 5 = 14, jawab 4. Yang sulit menemukan dua angka yang benar,
bukan menjumlahkannya.

Tiga angka yang saling mengikat, **jangan mengubah satu tanpa yang lain**:

```
130 soal · 8 menit · pindah tiap 15 detik
  8 menit / 15 detik   = 32 bagian → 31 batas
  130 soal − 31 penanda = 99 jawaban  ← puncak skala KECEPATAN
```

Keluarannya **dua skala 1–7**, keduanya "7 = terbaik": `KECEPATAN` dari jumlah
benar, `KETELITIAN` dari jumlah salah (makin sedikit makin tinggi). Arah
terbaliknya ada di **isi tabel norma**, bukan di kode.

Empat hal yang paling mudah dirusak tanpa memunculkan error:

- **Soalnya diacak per kandidat** dari satu benih (`TestAttempt.soalSeed`), dan
  penyusunnya SATU — `src/lib/kraepelin-soal.ts`, dipakai layar kandidat DAN
  engine penilaian. Kalau salah satunya menyusun sendiri, kandidat mengerjakan
  kotak yang berbeda dari yang dinilai.
- **Kunci jawaban tidak disimpan** — dihitung ulang dari kotaknya tiap kali.
- **Versi aturan kotak ditandai TANDA benihnya** (negatif = v2, 14 September
  2026), bukan kolom baru. Attempt lama tetap disusun ulang dengan v1 — kotak
  yang benar-benar dilihat kandidatnya.
- **Pembanding PINDAH mengikuti lamanya pengerjaan** sejak formula v3
  (9 September 2026): `ceil(waktu ÷ tempo) − 1`, dibatasi 31.

Normanya **boleh dipakai** — diturunkan dari pengerjaan lewat Google Form
(mengeklik di layar), bukan tulis tangan. Norma Kraepelin tulis tangan yang ada
di HRD **tidak boleh** dipakai untuk versi layar ini.

Diuji `npm run verify:kraepelin-grid`.

## Alur perhitungan CFIT

Berbeda dari empat tes lain: soalnya **gambar**, keluarannya **satu angka IQ**,
dan angkanya **boleh dibandingkan antar kandidat** — bukan ipsatif.

1. **Baca kunci jawaban.** 50 soal, tiap soal punya lima atau enam pilihan
   (a–e / a–f) sesuai yang tergambar. Kuncinya dari
   [cfit-kunci.csv](prisma/data/cfit-kunci.csv), disimpan sebagai `weight = 1`
   pada `TestItemOption`.
2. **Cocokkan jawaban kandidat.** Soal yang tidak dijawab **bukan** jawaban
   salah — ia hanya tidak menambah jumlah benar, dan hanya jumlah benar yang
   menentukan IQ.
3. **Jumlah benar → IQ** lewat [cfit-norma.csv](prisma/data/cfit-norma.csv).
   Tidak ada denda untuk jawaban salah, tidak ada bobot per bagian, tidak ada
   penyesuaian menurut waktu.
4. **Jumlah benar per bagian** dihitung dan ditampilkan sebagai bacaan tambahan.
   Ia **tidak** ikut menentukan IQ.

### Empat bagian, empat waktu, empat video instruksi

| Bagian | Jenis soal | Soal | Pilihan | Waktu |
|---|---|---|---|---|
| 1 | Seri gambar | 1–13 | a–f | 3 menit |
| 2 | Klasifikasi | 14–27 | a–e | 4 menit |
| 3 | Matriks | 28–40 | a–f | 3 menit |
| 4 | Kondisi | 41–50 | a–e | 2,5 menit |
| | | **50** | | **12,5 menit** |

Ditetapkan HRD 21 Agustus 2026, dan ada di
[cfit-bagian.csv](prisma/data/cfit-bagian.csv) — bukan di kode. **Lamanya bagian
ikut menentukan hasil**: tabel konversi IQ diturunkan dari pengerjaan dengan
waktu ini, jadi menambah satu menit membuat jumlah benar naik dan IQ ikut naik
tanpa memunculkan error apa pun.

**Tidak ada perpindahan otomatis antar bagian.** Sebelum tiap bagian ada layar
instruksi berisi videonya sendiri, dan **selama di layar itu tidak ada waktu yang
berjalan**. Waktu bagian mulai tepat saat kandidat menekan "Mulai bagian ini".
Begitu habis, bagian itu tertutup selamanya dan kandidat dibawa ke layar
instruksi bagian berikutnya — berhenti di situ sampai ia menekan tombolnya lagi.

Di dalam bagian yang sedang berjalan, kandidat bebas maju, kembali, dan mengubah
jawaban. Tidak ada tombol kirim: tes berhenti sendiri setelah bagian terakhir
habis.

Kenapa bukan berpindah sendiri: kalau bagian berikutnya mulai bersamaan dengan
habisnya yang sekarang, videonya diputar sementara waktunya sudah berjalan. Yang
habis adalah waktu mengerjakan soal, dan kandidat tidak punya cara
menghentikannya.

#### Waktu tiap bagian dicatat server

Karena jeda antar bagian ditentukan kandidatnya sendiri, batas tiap bagian tidak
bisa dihitung dari `TestAttempt.startedAt`. Ia dicatat di tabel
**`attempt_sections`** saat tombol Mulai ditekan: satu baris per bagian, berisi
lamanya (disalin, bukan dibaca ulang) dan `deadline_at`.

`UNIQUE (test_attempt_id, bagian)` yang membuat "mulai bagian" **idempoten**:
menekan tombolnya dua kali atau memuat ulang halaman tidak memberi waktu baru,
dan yang menjaganya database — bukan pemeriksaan di aplikasi yang dua permintaan
bersamaan bisa sama-sama lolos.

Ini satu-satunya tempat skema berubah karena satu jenis test. Yang berubah bukan
bentuk soal atau skornya, melainkan bentuk **waktunya** — dan waktu memang
dipegang server.

Aturan yang dijaga route `POST …/bagian/[nomor]`, semuanya di
[src/lib/cfit.ts](src/lib/cfit.ts) dan diuji `verify:cfit`:

- **Bagian yang sudah pernah dimulai tidak bisa dimulai lagi.** Kalau boleh,
  memuat ulang halaman mengembalikan seluruh waktunya.
- **Tidak bisa melompati bagian.** Urutannya bagian dari tesnya.
- **Tidak bisa memulai selagi ada yang berjalan.** Dua bagian terbuka bersamaan
  di dua tab berarti satu waktu dipakai mengerjakan dua-duanya.

Route jawaban menolak jawaban atas bagian yang **belum dimulai** maupun yang
waktunya **sudah lewat** (kelonggaran jaringan 10 detik), memakai pembacaan yang
sama. Tanpa itu, siapa pun yang membuka alat pengembang bisa mengerjakan 50 soal
tanpa batas waktu. Bedanya dengan tes lain penting: skor DISC/Belbin/PAPI ipsatif
sehingga waktu berlebih tidak membuat siapa pun "lebih baik" dari orang lain,
sedangkan IQ CFIT justru dibuat untuk dibandingkan — waktu tambahan langsung
menaikkan angkanya.

Melanjutkan setelah putus memakai jam **server**: batasnya sudah tercatat sejak
tombol Mulai ditekan, jadi menutup browser bukan cara mendapat waktu tambahan.
Runner juga mengukur selisih jam browser terhadap jam server tiap 15 detik —
batas datang sebagai waktu mutlak, jadi jam yang mundur akan menampilkan sisa
waktu yang salah.

#### `durationSeconds` di sini batas luar, bukan lamanya tes

45 menit, jauh di atas 12,5 menit waktu mengerjakan. Selisihnya untuk **menonton
video** beserta jeda menyiapkan diri — tidak dihitung waktu bagian, tapi tetap
memakan umur attempt. Kalau batas ini terlampaui, attempt ditutup server di
tengah tes, dan itu tidak bisa diulang.

Batas ini juga satu-satunya yang membatasi berapa lama kandidat boleh berhenti di
layar instruksi. Pada tes yang diawasi, yang mengaturnya pengawas; di sini tidak
ada pengawas. Kalau videonya ternyata panjang, **naikkan `durationSeconds`** —
jangan mengurangi lamanya bagian.

#### Video instruksi

**Diperbarui 15 Oktober 2026** — cara lama (berkas di `prisma/data/cfit-video/`,
dikirim lewat server) sudah tidak dipakai layar maupun route.

Enam video: pembuka CFIT, empat bagian CFIT, dan petunjuk Kraepelin kotak.
Urutan sumbernya:

| Urutan | Sumber | Diatur di |
|---|---|---|
| 1 | **YouTube** "Tidak publik", lewat `youtube-nocookie.com` (sejak 22 Sep 2026) | `prisma/data/video-youtube.json` — lalu `npm run cek:video` dan deploy |
| 2 | **Supabase Storage**, bucket privat `video-instruksi` (sejak 14 Sep 2026) | diunggah HRD lewat dashboard Supabase; `npm run periksa:video` |
| 3 | tanpa video | layar instruksi tetap tampil dan tetap menunggu tombol Mulai |

Pindah ke YouTube karena kuota: video di Supabase menghabiskan jatah kiriman
gratis sebelum kandidat ke-60, dan database ikut dibatasi bersamanya. Ongkos yang
diterima: data teknis peserta (IP, perangkat) sampai ke Google; alamat halaman
tes **tidak** (`referrerPolicy="strict-origin"`). Video CFIT wajib memakai soal
contoh. Rinciannya di [CLAUDE.md](CLAUDE.md) "Video instruksi lewat YouTube
lebih dulu".

**Keadaan 15 Oktober 2026:** keenam kunci **kosong** — tautan uji coba pada
`cfit-pembuka` dikosongkan, jadi seluruh video kembali diambil dari Supabase
Storage (berlaku setelah deploy).

Kolom `video` di `cfit-bagian.csv` masih diperiksa importer tapi tidak dibaca
lagi oleh apa pun — biarkan kosong.

### Sebagian soal punya DUA kunci, dan keduanya harus dijawab

Seluruh 14 soal bagian 2 (klasifikasi) berkunci ganda. Kandidat memilih **dua
huruf**, dan dihitung benar hanya kalau **kedua-duanya tepat** — memilih satu
saja dihitung **salah**.

Ditetapkan HRD **2 September 2026**, menggantikan aturan sebelumnya ("menjawab
salah satunya sudah dihitung benar"). Aturan lama itu ada karena layar kandidat
memang cuma bisa menerima satu pilihan; sekarang bisa dua, dan ini justru
mengembalikannya ke lembar CFIT aslinya.

Berapa huruf yang diminta **diturunkan dari kuncinya** — importer menghitungnya
dari `cfit-kunci.csv` lalu menyimpannya di `config.bagian[].jumlahJawaban`.
Bukan kolom tersendiri: kolom yang berdiri sendiri bisa berselisih dengan
kuncinya, dan selisihnya tidak memunculkan error, hanya soal yang tidak mungkin
dijawab benar oleh siapa pun. Yang sampai ke browser cuma **angkanya**, per
bagian, tidak pernah huruf kuncinya.

Untuk definisi test yang bank soalnya sudah dipakai kandidat — importer menolak
menimpanya, dan penolakan itu benar — angka ini diisi lewat
`npm run cfit:jumlah-jawaban -- --tulis`, yang hanya menyentuh `config` dan
menghitungnya dari kunci yang sudah tersimpan di database.

### Kedua ujung tabel IQ berupa BATAS, bukan angka

Tabel HRD memberi angka untuk 7–49 jawaban benar. Di luar itu ia memberi batas:

| Jumlah benar | Hasil |
|---|---|
| 0–6 | **di bawah IQ 55** |
| 7–49 | angka, 55 sampai 183 |
| 50 | **di atas IQ 183** |

Baris batas **tidak menyimpan angka** (`normedScore = null`); yang tersimpan
labelnya. Kalau batas ditulis sebagai angka, "di bawah 55" tersimpan sebagai 55
dan akan ikut terhitung begitu ada yang merata-ratakan IQ sekelompok kandidat —
tanpa ada yang menyadarinya. Halaman hasil menampilkan keterangannya apa adanya
beserta catatan bahwa hasil itu tidak bisa disandingkan sebagai angka.

Kenaikan IQ pada tabel itu **tidak tetap**: sebagian besar naik 3–4 poin per
jawaban, tetapi 27→28 hanya naik 1 (116 → 117). Jadi menarik garis lurus untuk
menebak angka yang tidak ada akan berbeda dari tabel aslinya di banyak tempat.
`verify:cfit` mengunci ini.

### Gambar soal TIDAK di `public/`

Berkasnya di `prisma/data/cfit/` dengan nama angka saja (`14.jpg`), dan hanya
bisa dibuka lewat route yang memeriksa izin:

| Route | Untuk | Penjagaan |
|---|---|---|
| `GET …/attempt/[attemptId]/gambar/[nomor]` | kandidat | token sah + attempt milik sesi itu + soal ada di bank soalnya |
| `GET …/attempt/[attemptId]/video/[nama]` | kandidat | idem, **dan** kuncinya harus ada di daftar tertutup video test itu; dijawab dengan pengalihan (307) ke tautan tertanda Supabase, bukan berkasnya |
| `POST …/attempt/[attemptId]/bagian/[nomor]` | kandidat | idem + aturan urutan bagian |
| `GET /api/hrd/cfit/gambar/[nomor]` | HRD | middleware + `getApiHrdUser()` |

Pada route video, mencocokkan kunci ke daftar tertutup **bukan** kehati-hatian
berlebih: tanpa itu, berkas apa pun di bucket bisa diminta siapa saja yang punya
satu token sah. Video yang diputar dari YouTube tidak lewat route ini sama
sekali.

Sebelumnya berkas-berkas itu ada di `public/CFIT/` **dengan kunci jawaban pada
nama berkasnya** (`14 B E.jpg`), dan apa pun di `public/` terbit ke internet
tanpa login. Yang **tidak** bisa diperbaiki: nama-nama lama sudah masuk riwayat
git di commit `c6dd3e7` — memindahkannya menghentikan penerbitannya, tapi tidak
menghapusnya dari riwayat.

Karena berkasnya di luar `public/`, ia disebut pada `outputFileTracingIncludes`
di [next.config.mjs](next.config.mjs). Tanpa baris itu gambarnya ada saat
`npm run dev` dan **hilang di produksi**, dan kegagalannya baru terlihat setelah
ada kandidat yang membuka tesnya.

### Berkas datanya

```bash
npm run import:cfit         # soal + kunci + label & lamanya bagian
npm run import:cfit-norma   # tabel konversi jumlah benar -> IQ
npm run verify:cfit         # uji engine dengan data asli, TANPA database
```

`cfit-kunci.csv` — `nomor,bagian,jumlah_opsi,kunci`, kunci ganda dipisah `|`:

```
14,2,5,B|E
```

`cfit-bagian.csv` — `bagian,label,detik,video` (video boleh kosong, komanya
tidak):

```
2,Klasifikasi,240,
2,Klasifikasi,240,bagian-2.mp4
```

`cfit-norma.csv` — `benar_min,benar_max,iq,arah` dengan arah
`TEPAT` / `DI_BAWAH` / `DI_ATAS`:

```
0,6,55,DI_BAWAH
22,22,100,TEPAT
50,50,183,DI_ATAS
```

Importer menolak: nomor soal berlubang atau kembar, kunci di luar jumlah
pilihannya, soal tanpa gambar, bagian yang tidak punya waktu, bagian yang tidak
punya soal, nomor bagian yang berlubang, nama video yang berkasnya tidak ada,
jumlah benar 0–50 yang tidak punya baris norma, rentang norma yang saling
menelan, dan baris batas yang bukan di ujung tabel.

Yang **jumlah pilihannya diperiksa satu per satu dari gambarnya**, bukan
disimpulkan dari nomor bagiannya — kalau lembar aslinya nanti berbeda, yang benar
adalah gambarnya dan angka di berkas yang harus diperbaiki.

## Deploy (Vercel)

Environment variable yang harus diisi di Vercel:

| Variabel | Isi |
|---|---|
| `DATABASE_URL` | Transaction pooler Supabase (6543) + `?pgbouncer=true` |
| `NEXTAUTH_SECRET` | salin dari `.env` lokal |
| `CANDIDATE_TOKEN_SECRET` | salin dari `.env` lokal |
| `NEXTAUTH_URL` | alamat produksi, mis. `https://namaproject.vercel.app` |
| `APP_BASE_URL` | sama dengan `NEXTAUTH_URL` |

`DIRECT_URL` hanya perlu kalau migrasi dijalankan dari Vercel; secara default
migrasi dijalankan dari komputer lokal (`npx prisma migrate deploy`).

`APP_BASE_URL` yang salah membuat link kandidat menunjuk alamat yang tidak bisa
dibuka. Panel "Buat link kandidat" membandingkan alamat link dengan alamat yang
sedang dibuka HRD dan memberi peringatan bila berbeda.

Region function diarahkan ke Singapura lewat [vercel.json](vercel.json) supaya
dekat dengan database Supabase.

**Sebelum alamat produksi dibagikan**, ganti password akun HRD — password bawaan
hasil seed tertulis di `.env.example`:

```bash
npm run set-password -- --email admin@infarm.co.id
```

## Belum dikerjakan

Urutan pengerjaannya beserta alasannya ada di
[docs/rencana-pengembangan.md](docs/rencana-pengembangan.md). Hasil pemeriksaan
keamanan dan hal yang tidak bisa diperbaiki lewat kode ada di
[docs/acuan-teknis.md](docs/acuan-teknis.md) Bagian B.

Menunggu angka atau teks dari HRD/psikolog — program tidak mengarangnya. Yang
bisa dihitung dari database tampil sendiri di panel Kelengkapan Psikotes → Tes;
yang tidak bisa dihitung dicatat tangan di `prisma/data/kelengkapan-psikotes.json`
(kosong sejak 22 Oktober 2026):

- **DISC** — aturan untuk dua kombinasi tanda yang belum tercakup 40 rumus
  (`++++` dan `−−−−`). **Terbukti bisa terjadi** di ketiga Line — lihat
  `docs/audit-psikotes-2026-10-22.md` bagian 4. Di panel Kelengkapan sebagai
  butir **dihitung**, dan hilang sendiri begitu rumusnya ada.
- **Durasi** DISC/Belbin/PAPI (15 / 15 / 25 menit) masih asumsi; HRD memutuskan
  dibiarkan seperti ini dulu (11 Agustus 2026). Durasi Kraepelin dan CFIT
  **sudah** ditetapkan HRD dan bukan asumsi.

Keadaan yang diketahui, TIDAK sedang ditunggu (keputusan HRD K-P1/K-P2, 22
Oktober 2026 — tidak tampil di panel Kelengkapan):

- **Kraepelin** — 130 soal yang dipakai masih angka acak berbenih tetap, bukan
  lembar resmi Infarm. Kalau suatu saat lembar aslinya ada, keputusan "acak per
  kandidat atau pakai lembar asli" harus diambil ulang.
- **Kraepelin** — tabel norma Kecepatan & Ketelitian belum dicocokkan ulang ke
  aturan kotak v2 (14 September 2026). Kalau v2 dinilai lebih mudah atau sulit
  dari lembar yang dipakai saat normanya disusun, yang perlu ditinjau normanya
  — bukan kodenya.
- **CFIT** — gambar soal 740 px (di bawah 1.500 px). Ada **Perbesar gambar**;
  penandanya tetap di halaman Bank soal CFIT.

Sudah dijawab HRD 11 Agustus 2026, tidak perlu ditanyakan lagi:

- **DISC tidak memakai kategori tinggi/sedang/rendah.** Kolom kategori sengaja
  kosong — itu keadaan yang benar, bukan norma yang belum dimasukkan.
- **DISC** sel Line 3 dimensi S pada selisih +6 = **4,3**, sudah diisi.

Sudah dijawab HRD 21 Agustus 2026:

- **CFIT** waktu per bagian: 3 / 4 / 3 / 2,5 menit.
- **CFIT** kedua ujung tabel IQ: 0-6 benar "di bawah skor 7 benar", 50 benar
  "di atas skor 49 benar". Keduanya batas, bukan angka — dan angkanya tidak ada.

Sudah dijawab HRD 14 September 2026:

- **CFIT batas kategori IQ** — ambang **90** ditulis di sebelah angkanya
  (`80/90`), beserta delapan kategori dari `≥170 Genius` sampai
  `<70 Mentally Defective` dan empat "Catatan Penting untuk Pembaca Hasil".
  Isinya berkas data `prisma/data/cfit-kategori.json`. IQ 170 persis masuk
  Genius. Hasil berupa batas ikut kategori ujungnya.

Sudah dijawab HRD 17 September 2026:

- **Kraepelin — naskah interpretasi 49 kombinasi diganti seluruhnya**, dan dua
  kejanggalan versi sebelumnya ikut beres: rekomendasi "performa lemah pada
  kedua aspek" tidak lagi muncul pada kombinasi berjudul "Profil Unggul", dan
  rentang di Profil umum (≥ 98, ≤ 59, ≥ 11) sekarang sama dengan norma aplikasi.
  Isinya berkas data `prisma/data/kraepelin-interpretasi.json`.

Pekerjaan aplikasi:

- Penyapu otomatis sesi yang ditinggal kandidat (butuh cron saat sudah online).
- Modul Holland.
- Deploy 2 gambar CFIT — membuang cadangan berkas repo setelah
  `npm run periksa:gambar-cfit` bersih (CLAUDE.md "Bank soal CFIT & gambar di
  Supabase").

Sudah berjalan, tidak lagi di daftar ini: **menarik lamaran dari email**
(cara kerjanya di [docs/acuan-teknis.md](docs/acuan-teknis.md) Bagian A), dan
**uji ujung ke ujung** — sejak 21 Oktober 2026 `npm run uji:alur` menjalankan
alur lewat database ke staging (CLAUDE.md "Staging & uji alur"). Yang masih
harus diuji tangan ada di [docs/uji-manual.md](docs/uji-manual.md). Temuan yang
masih terbuka: [docs/peta-dampak.md](docs/peta-dampak.md) "Keadaan sekarang";
audit seluruh rencana: [docs/audit-rencana-2026-10-22.md](docs/audit-rencana-2026-10-22.md).
