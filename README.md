# Test Rekrutmen Infarm

Web app test rekrutmen online. Kandidat mengakses via link unik tanpa login;
hasil masuk ke dashboard HRD yang butuh login.

Modul aktif: **DISC**, **Belbin Team Roles**, dan **PAPI Kostick**. Struktur
reusable — menambah test baru berarti menambah engine scoring dan berkas data,
tanpa mengubah tabel database. **Holland** belum dikerjakan.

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
npm run db:seed                 # akun admin + definisi ketiga test (item bank masih kosong)
npm run import:disc-norms       # tabel konversi tally -> skor standar (3 line)
npm run import:disc-items       # item bank + kunci skoring
npm run import:disc-profiles    # 40 rumus + rujukan kepribadian
npm run import:belbin           # 7 soal Belbin + keterangan 9 peran
npm run import:papi             # 90 soal PAPI + keterangan 20 faktor & kelompok
npm run cek:papi-norms          # periksa rentang papi-norms.csv (tanpa database)
npm run import:papi-norms       # rentang skor + deskripsi hasil per faktor
npm run verify:disc             # verifikasi engine scoring (tanpa database)
npm run verify:belbin
npm run verify:papi
npm run dev
```

Ketiga `verify:*` berjalan tanpa database — dibaca langsung dari berkas data —
jadi bisa dipakai untuk memeriksa transkripsi sebelum apa pun di-import.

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
  seed.ts                  admin + definisi ketiga test (tanpa item bank)
  data/                    SELURUH data psikometri — CSV/TXT/JSON, bukan kode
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
      papi.ts              engine PAPI v1 (hitung huruf + kategori norma)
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
tambah komponen runner/hasil. Tabel database tidak berubah.

## Keputusan desain penting

**Timer divalidasi server.** `test_attempts.deadline_at` di-set server saat
kandidat menekan "Mulai" (`startedAt + durationSeconds`). Browser hanya
menampilkan hitungan, dan tiap 15 detik menanyakan sisa waktu ke
`GET /api/candidate/[token]/attempt/[id]/time`. Endpoint itu — dan juga endpoint
`answer` — memanggil `assertAttemptOpen()` yang **menutup attempt sendiri** kalau
deadline server sudah lewat. Memanipulasi jam lokal, mematikan JavaScript, atau
mem-POST manual tidak menambah waktu: jawaban setelah deadline (+3 detik
toleransi jaringan) ditolak. Reload halaman tidak mereset timer karena
`startAttempt()` idempoten.

**Menyimpan jawaban dan menghitung skor adalah dua transaksi terpisah.**
`closeAttempt()` lebih dulu menyimpan status dan membuat `test_results`
berstatus `PENDING_CALCULATION` dalam satu transaksi, baru kemudian memanggil
scoring di luar transaksi itu. Perhitungan boleh gagal tanpa merusak apa pun:
jawaban mentah di `raw_responses` sudah aman, submit kandidat tetap berhasil,
dan hasilnya tinggal dihitung lewat tombol "Hitung skor" di halaman HRD.

Perhitungan pertama **dijalankan otomatis** di akhir `closeAttempt()` — HRD
tidak perlu menekan tombol satu per satu untuk tiap test tiap kandidat. Sifat
"bisa dihitung ulang kapan pun dengan formula atau norma baru" tidak berubah,
karena jawaban mentah tidak pernah disentuh dan hasil lama tersimpan sebagai
snapshot di `review_logs`. Kalau scoring otomatis gagal, kandidatnya muncul di
dashboard dengan penanda **"Skor belum jadi"** — status `PENDING_CALCULATION`
atau `CALCULATION_FAILED` berarti ada yang tidak beres, bukan antrean biasa.

**Audit trail.** Setiap engine scoring wajib mengembalikan
`{ finalScores, calculationSteps, summary, contributions, warnings }`.
`calculationSteps` masuk ke kolom JSONB `test_results.calculation_steps` dan
ditampilkan langkah demi langkah ke HRD.

**Norma bukan hardcode.** Konversi skor mentah → kategori dibaca dari
`norm_tables` / `norm_bands`, berversi, dan `test_results.norm_table_id`
mencatat norma mana yang dipakai saat hasil itu dihitung.

**Kandidat tidak bisa masuk dashboard.** Dua jalur otentikasi yang terpisah
total: kandidat pakai signed token per sesi (tanpa cookie session), HRD pakai
NextAuth JWT + role. Tidak ada route `/hrd/**` yang bisa dicapai dengan token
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
3. **Kategori lewat norma.** Skor dicocokkan ke rentang pada
   [papi-norms.csv](prisma/data/papi-norms.csv) untuk memperoleh kategori
   Rendah/Sedang/Tinggi beserta teks deskripsi hasilnya. Batas dan teksnya data,
   bukan rumus di dalam kode.
4. **Kelompok & peringkat.** Kedua puluh faktor dikelompokkan sesuai lembar kerja
   (Arah Kerja, Tipe Kerja, Aktivitas Kerja, Kepatuhan, Kepemimpinan, Relasi
   Sosial, Temperamen) dan diurutkan dari skor tertinggi sebagai alat bantu baca.
   Dashboard menampilkan radar dua puluh sumbu, lima faktor tertinggi & terendah,
   lalu kartu per kelompok.

Seperti Belbin, **skornya ipsatif**: memilih A berarti tidak memilih B, sehingga
total selalu 90 berapa pun jawabannya. Angka satu faktor hanya bermakna relatif
terhadap faktor lain pada orang yang sama — bukan perbandingan antar kandidat.
Peringkat 1–20 hanya alat baca; yang bermakna klinis adalah kategori per faktor.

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
[papi-items-review.md](prisma/data/papi-items-review.md).

### Norma PAPI

Formatnya empat kolom: `faktor,skor_min,skor_max,deskripsi`
di [papi-norms.csv](prisma/data/papi-norms.csv).

**PAPI tidak memakai kategori Rendah/Sedang/Tinggi** (keputusan HRD, 11 Agustus
2026). Lembar tafsir PAPI memberi jumlah rentang yang berbeda-beda tiap faktor —
A dan G punya dua, K dan Z punya lima — jadi tiga kategori tetap tidak bisa
memuatnya. Halaman hasil menampilkan skor 0–9 beserta kalimat penjelasan
rentangnya, tanpa sebutan tingkatan.

Konsekuensinya: **tidak ada lagi teks pengganti.** Dulu rentang yang deskripsinya
kosong dipinjami teks "arti skor rendah/tinggi" karena dengan tiga kategori jelas
mana yang rendah dan mana yang tinggi. Sekarang menebak rentang mana yang
"tinggi" sama saja mengarang, jadi rentang kosong dilaporkan apa adanya.

Alur mengubahnya:

```bash
npm run cek:papi-norms      # periksa berkasnya, TANPA database
npm run import:papi-norms   # baru masukkan
```

Keduanya menolak berkas yang rentangnya **bertindih** (satu skor punya dua
penjelasan, dan yang menang ditentukan urutan baris) atau **berlubang** (ada
skor yang tidak dapat penjelasan apa pun). `cek:` melaporkan semuanya sekaligus
beserta nomor barisnya; `import:` membatalkan seluruh import.

Durasi 25 menit di [seed.ts](prisma/seed.ts) masih asumsi — HRD memutuskan
dibiarkan seperti ini dulu (11 Agustus 2026).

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
[docs/prioritas-perbaikan.md](docs/prioritas-perbaikan.md) — termasuk hasil
pemeriksaan keamanan dan hal yang tidak bisa diperbaiki lewat kode.

Menunggu angka atau teks dari HRD/psikolog — program tidak mengarangnya:

- **DISC** — aturan untuk dua kombinasi tanda yang belum tercakup 40 rumus.
- **PAPI** — 40 dari 60 teks deskripsi hasil yang masih kosong.
- **Durasi** ketiga test (15 / 15 / 25 menit) masih asumsi; HRD memutuskan
  dibiarkan seperti ini dulu (11 Agustus 2026).

Sudah dijawab HRD 11 Agustus 2026, tidak perlu ditanyakan lagi:

- **DISC tidak memakai kategori tinggi/sedang/rendah.** Kolom kategori sengaja
  kosong — itu keadaan yang benar, bukan norma yang belum dimasukkan.
- **DISC** sel Line 3 dimensi S pada selisih +6 = **4,3**, sudah diisi.

Pekerjaan aplikasi:

- Penyapu otomatis sesi yang ditinggal kandidat (butuh cron saat sudah online).
- Modul Holland.
- Menarik lamaran dari email — rancangannya di
  [docs/rencana-lamaran-email.md](docs/rencana-lamaran-email.md), belum
  dikerjakan.
