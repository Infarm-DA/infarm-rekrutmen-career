# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

Web app tes psikometri rekrutmen internal Infarm. Kandidat mengerjakan tes lewat
link unik tanpa login; HRD membaca hasilnya di dashboard yang butuh login.

**Seluruh dokumentasi, komentar kode, dan teks di layar memakai bahasa
Indonesia.** Ikuti itu untuk kode baru. Komentar di repo ini menjelaskan *kenapa*
sebuah keputusan diambil, bukan *apa* yang dilakukan baris di bawahnya — samakan
kepadatan dan gayanya.

## Tech stack

| Bagian | Yang dipakai | Catatan |
|---|---|---|
| Framework | **Next.js 16.4.6** (App Router), Node **24.x** | Halaman HRD = server component (`force-dynamic`); hanya runner tes & panel interaktif yang `'use client'`. `dev` & `build` WAJIB `--webpack` (bukan Turbopack). `src/middleware.ts` tetap dipakai (peringatan "middleware" saat build itu wajar) — pindah ke `proxy.ts` dikerjakan nanti, terpisah |
| Target peramban | `browserslist` di `package.json` = daftar bawaan Next 15.5 (Chrome 64, Edge 79, Firefox 67, Opera 51, Safari 12) | Halaman kandidat `/t`, `/s`, `/u` WAJIB tetap ES2020 (ponsel lama pelamar); satu-satunya pengecualian ES2021 = bundel Progress rekrutmen (`/hrd/lamaran`). Periksa bundel hasil build dengan es-check sebelum rilis |
| UI | **React 19.3** + **Tailwind 3.4** | Tanpa component library. Token warna di `tailwind.config.ts`, nilainya dari `src/lib/warna.ts` — lihat "UI mengikuti mockup Oktober 2026" |
| Identitas | Hijau **#00843b** (`brand-600`), muda **#96d296** (`brand-300`), latar **#f5ffef** (`brand-50`); skala lengkap mockup Oktober 2026 (`brand-25`…`brand-950`), cokelat tanah **#6b4e3d** (`soil`), netral `zinc`, merah `rose`, amber | Tiga hijau pertama ditetapkan perusahaan; sisanya dari mockup. **Tanpa biru** dan **tanpa hex mentah** di komponen |
| Font | **Geist** (teks dasar, paket `geist` lewat `next/font/local`) + **Montserrat** (judul & wordmark, `next/font/google`) | Keduanya self-hosted — bukan `<link>` ke Google. `next/font/google` di Next 14.2 belum mengenal Geist; paketnya butuh `transpilePackages` |
| Bahasa | **TypeScript 5.9**, strict | Tanpa `any` di kode yang ada — pertahankan |
| Database | **PostgreSQL** di **Supabase** | Skema relasional, JSONB untuk audit trail & ringkasan |
| ORM | **Prisma 5.22** | Enum Postgres dipakai luas; menambah nilainya butuh migrasi |
| Auth HRD | **NextAuth 4.24** (credentials + role, JWT) | Kandidat **tidak** lewat sini — lihat "Dua jalur otentikasi" |
| Hash password | **bcryptjs 2.4** (12 rounds) | Pure JS, sengaja bukan native binding, supaya jalan di serverless |
| Validasi | **zod 3** | Di batas sistem: env, body API, form |
| Skrip CLI | **tsx** | Semua importer & verifier dijalankan lewat ini |
| Uji alur | **Playwright 1.63** | `npm run uji:alur`, **ke staging saja** — lihat "Staging & uji alur" |
| Baca email | **imapflow** | Hanya untuk menarik lamaran (`mailparser` dibuang 24 Oktober 2026 — tidak diimpor di mana pun). Wajib Node runtime — Edge tidak bisa buka TCP ke port 993 |
| Kirim email | **nodemailer 7** | Undangan tes, surat penolakan, jadwal interview. Wajib Node runtime. Bisa DIMATIKAN lewat env — lihat catatan di bawah |
| Hosting | **Vercel**, region `sin1` | Dekat database Supabase |

Yang **tidak** ada di proyek ini, dan itu disengaja: tidak ada state manager
(server component sudah cukup), tidak ada component library, dan tidak ada ORM
kedua.

Soal pengiriman email — pernyataan lama di berkas ini keliru dan sudah
diperbaiki (20 Agustus 2026). Aplikasi **memang mengirim email**: undangan tes,
surat penolakan, dan jadwal interview, lewat `src/lib/mailer.ts`. Yang tetap
benar adalah dua hal lain, dan keduanya jangan dilanggar:

- **Aplikasi tidak pernah mengirim WhatsApp sendiri.** Tautan form screening
  dikirim HRD dari WhatsApp-nya sendiri; aplikasi hanya menyiapkan naskah dan
  nomornya. Lihat "Pustaka naskah & form screening" di bawah.
- **Link tes boleh lewat WhatsApp sejak 29 Agustus 2026 — atas permintaan HRD
  yang sudah dikonfirmasi ulang.** Pernyataan lama "link tes hanya lewat email,
  tidak pernah lewat WhatsApp" **tidak berlaku lagi sebagai larangan**, tapi
  seluruh alasannya masih benar dan tetap harus terbaca di layar:

  | | Email | WhatsApp |
  |---|---|---|
  | Catatan pengiriman | ada — terkirim, gagal, kapan | **tidak ada sama sekali** |
  | Muncul di "Surat belum terkirim" kalau gagal | ya | **tidak pernah** |
  | Alamat/nomornya | terverifikasi sejak melamar | bisa salah ketik atau dipakai bersama |
  | Yang menekan kirim | aplikasi | **manusia** |
  | Bisa massal | ya | **tidak** |

  Link tes tetap semacam kunci: siapa pun yang memegangnya bisa mengerjakan tes
  atas nama orang lain. Karena itu naskah WhatsApp-nya (`naskahTesWa()`) **wajib
  memuat kalimat "mohon tidak diteruskan kepada orang lain"** — `cek:whatsapp`
  menguncinya. Bawaan di layar tetap **email**, dan WhatsApp hanya bisa dipilih
  untuk **satu** kandidat: tombol kirim terakhirnya ditekan orang, jadi "massal"
  di sana cuma berarti membuka puluhan jendela sekaligus.

  > **"Hanya untuk satu kandidat" tidak berlaku lagi sejak 20 Oktober 2026**
  > (keputusan HRD bagian 6): banyak kandidat = **antrean WhatsApp** yang dibuka
  > HRD satu per satu, status "Dibuka jam", tidak pernah terkirim otomatis.
  > Seluruh tabel di atas tetap benar dan tetap terbaca di jendela kirimnya.

  **Naskahnya diperbarui 7 September 2026**, atas permintaan HRD. Dua hal yang
  berubah, dan keduanya jangan dikembalikan tanpa membaca ini:

  - **Nama tesnya TIDAK lagi disebut.** Baris "Tes yang dikerjakan: …" dibuang.
    Selain memang diminta, ia menutup satu kebocoran: yang disebut di situ
    `TestDefinition.name` — nama ASLINYA — sementara sejak 4 September 2026
    layar kandidat sengaja menyamarkannya jadi "Tes A" dan "Tes Kerja A". Nama
    asli yang bocor lewat WhatsApp membuat penyamaran itu tidak ada artinya,
    karena yang dicari orang justru "kunci jawaban PAPI Kostick". **Naskah
    undangan lewat EMAIL ikut berhenti menyebutnya sejak 14 September 2026** —
    lihat "Email & WhatsApp satu bunyi" di bawah.
  - **Tenggatnya berupa LAMANYA, bukan tanggal batas** — "Link berlaku sampai
    24 jam ke depan" (bunyinya diganti HRD 14 September 2026, lalu "Tautan … kedepan"
    jadi "Link … ke depan" 12 November 2026; sebelumnya "24 jam setelah tes
    dikirim", artinya sama) — dan **"24 jam" DITULIS TETAP, berapa pun
    `validForDays` yang dipilih HRD.** Bawaannya 7 hari dan HRD boleh memilih
    1–90, jadi kalimat ini memang **tidak sama dengan masa berlaku
    sesungguhnya**. Itu disengaja: tenggat panjang membuat kandidat mengulur
    lalu mengerjakan tesnya terburu-buru di hari terakhir, dan yang diukur
    Kraepelin serta CFIT justru terpengaruh oleh itu. Diminta HRD dan sudah
    dikonfirmasi ulang setelah diangkat.

    **Yang dijaga ARAH selisihnya, dan itu tidak boleh dibalik.** Naskah boleh
    menyebut tenggat lebih PENDEK daripada sebenarnya — tautannya tetap hidup,
    jadi yang terlambat masih bisa mengerjakan. Yang tidak pernah boleh adalah
    menyebut yang lebih PANJANG: di situ orangnya benar-benar kehilangan
    tesnya. Karena itu naskahnya tidak boleh menyebut lamanya dalam HARI sama
    sekali, dan angkanya **tidak boleh diturunkan dari `validForDays`**.
    `cek:whatsapp` menguncinya.

  **Subjek lamaran boleh bergaris bawah** (8 September 2026, permintaan HRD).
  `bacaSubjekLamaran()` menerima empat bentuk — tanda hubung atau garis bawah,
  berspasi maupun rapat:

  ```
  Lamaran - Data Analyst - Ainur      Lamaran-Data Analyst-Ainur
  Lamaran _ Data Analyst _ Ainur      Lamaran_Data Analyst_Ainur
  ```

  Sebagian papan ketik ponsel menaruh `_` dan `-` di tombol yang sama, jadi
  pelamar yang menyalin format dari iklan lowongan sering mendapat yang
  bergaris bawah.

  **Urutan pengujiannya yang menentukan, dan jangan ditukar.** Seluruh bentuk
  BERSPASI diuji lebih dulu, baru yang rapat: pada "Lamaran - Front-End
  Developer - Ainur" dan "Lamaran - Data_Analyst - Ainur", pemisah sesungguhnya
  dikenali dari spasi di kedua sisinya. Kalau yang rapat menang, keduanya
  terbaca sebagai posisi "Front" dan "Data" — tanpa satu pun error, dan posisi
  itulah yang menentukan paket tes pelamar berikutnya. `cek:subjek`
  menguncinya.

  **Pemisahnya tidak boleh dicampur** — "Lamaran_Data Analyst - Ainur" ditolak,
  bukan ditebak: yang mencampurnya hampir pasti mengetik bebas, dan di situ
  tidak ada satu bacaan pun yang lebih benar daripada yang lain. Lamarannya
  tetap masuk, hanya tanpa posisi, lalu tampil "belum dipetakan".

  Tebakan longgar di layar (`usulanPosisi()` di `LamaranList.tsx`) ikut
  menyesuaikan. Di sana `\b` diganti `(?![a-z0-9])` karena `_` adalah huruf-kata
  bagi regex — tanpa itu "Lamaran_Data Analyst" diusulkan apa adanya, lengkap
  dengan kata "Lamaran" di depannya.

  **Nama & posisi dari subjek — 26 Oktober 2026, keputusan HRD.** Pembacanya
  pindah ke `src/lib/subjek-lamaran.ts` (murni, `cek:subjek`):

  | Subjek | PELAMAR | ketikan posisi | lowongan |
  |---|---|---|---|
  | SESUAI — tepat tiga bagian `Lamaran`·posisi·nama | nama dari subjek | posisi dari subjek | dicocokkan |
  | tidak sesuai (mis. `Lamaran_Data_Analyst_Ainur`, empat bagian) | nama pengirim | **subjek utuh** | kosong — HRD memetakan |

  Ini membalik "nama pengirim didahulukan". Empat bagian atau lebih tidak
  ditebak dan bagiannya tidak digabung. Yang **ditarik** tidak berubah:
  `subjekLamaranDikenali()` = empat pola lama apa adanya, jadi email
  bersubjek empat bagian tetap masuk, hanya tanpa posisi terpetakan. Data
  lama tidak disentuh. Subjek KOSONG → ketikan `(tanpa subjek)`.

  **Nomornya diperiksa SEBELUM tombol Simpan** di formulir Input lamaran
  (7 September 2026). Kotak "No. HP / WhatsApp" sudah lama bertuliskan "wajib
  untuk mengirim lewat WhatsApp", tapi tidak ada yang menahannya: HRD memilih
  WhatsApp, kotaknya kosong atau isinya tidak terbaca (`081234567890 (WA)` sudah
  cukup), Simpan ditekan — sesi tes TERBENTUK, lalu layar sesudahnya tidak punya
  tombol "Buka WhatsApp" sama sekali. Yang membuatnya tidak bisa dibatalkan:
  **link tes hanya muncul sekali**, dan satu-satunya jalan keluar adalah
  menerbitkan link baru yang mematikan link yang barusan dibuat. Pemeriksanya
  `bacaNomor()` yang sama dengan tombolnya, bukan aturan kedua, dan nomornya
  dibacakan kembali dalam bentuk internasional selagi diketik.

  Di API itu `kirimEmail` pada `action: 'BUAT_LINK'` (aksi itu **dibuang
  22 Oktober 2026**, temuan audit 3 — link psikotes kini hanya terbit lewat
  `/api/hrd/kiriman` dan formulir Input lamaran), **bawaannya `true`** —
  pemanggil lama tidak berubah perilakunya. Yang `false` **tidak** dicatat
  sebagai kegagalan surat; ia dicatat di `review_logs` sebagai "undangan TIDAK
  dikirim aplikasi", karena mencampurnya membuat daftar "belum terkirim" penuh
  oleh baris yang tidak menuntut tindakan apa pun.

Pengiriman bisa dimatikan lewat env, dan surat yang sengaja dimatikan **tidak**
dicatat sebagai kegagalan — mencampurnya membuat daftar "belum terkirim" penuh
oleh baris yang tidak menuntut tindakan apa pun.

Soal mailbox lamaran: env IMAP sengaja **tidak** divalidasi saat boot
(`readMailEnv()` di `src/lib/env.ts` mengembalikan null kalau kosong). Fitur ini
tambahan — satu env yang belum diisi tidak boleh membuat halaman test kandidat
ikut mati. Mailbox juga tidak pernah dimodifikasi: dibuka `readOnly`, tidak
ditandai terbaca, tidak dipindah folder. Isi lampiran tidak disimpan; yang
dicatat hanya UID + nomor part, lalu berkasnya diambil dari IMAP saat diunduh.

**Batasan yang memengaruhi keputusan teknis:**

- **Vercel paket Pro** (sejak siklus tagihan 20 Oktober 2026; sebelumnya Hobby)
  — function tetap berumur pendek dan koneksi jaringan yang persisten tetap tidak
  mungkin. Apa pun yang perlu berjalan berkala harus batch, bisa dilanjutkan,
  dan idealnya punya pemicu manual; cron yang terpasang masih 1×/hari.
  **Biaya ikut jumlah push** (dicatat 23 Oktober 2026): build dan penyimpanan
  deployment memotong kredit bulanan Pro. **Setiap push = satu build + satu
  deployment yang disimpan** (Functions Storage). Vercel menggabung function
  berpengaturan sama jadi satu paket: tab Resources deployment 23 Oktober 2026
  menunjukkan paket ≤300 dtk **55,2 MB** dan paket ≤60 dtk **10,2 MB**. Selisih
  ±45 MB itu BUKAN engine Prisma, melainkan route CFIT yang menyeret seluruh
  folder proyek — lihat "Function CFIT menyeret seluruh folder proyek" di
  "Jebakan yang sudah ditemukan". Engine Prisma memang ikut di setiap paket.
  Karena itu: **uji lokal dulu** (`npm run dev:staging`), lalu **push satu
  potongan pekerjaan yang utuh**, bukan per perubahan kecil. Commit yang hanya
  mengubah `docs/`, `*.md`, atau `uji/` tidak memicu build — lihat "Build Vercel
  dilewati …" di "Jebakan yang sudah ditemukan". Upgrade ke Prisma 7 (tanpa
  engine Rust) **ditunda**: hematnya ±$1–2/bulan, tidak sebanding risikonya.
- **Tidak ada test runner unit** (Jest/Vitest). Yang ada `verify:*` untuk
  scoring, `cek:*` untuk aturan murni, dan — sejak 21 Oktober 2026 —
  **`uji:alur` (Playwright) untuk alur ujung ke ujung, HANYA ke staging**. Lihat
  "Staging & uji alur". Logika di luar ketiganya belum punya pengaman
  otomatis — hati-hati ekstra saat mengubahnya.
- **ESLint DIBUANG** saat naik ke Next 16 (1 Desember 2026) — `next lint` tidak ada lagi. Pemeriksa utama `npm run typecheck`.

## ⚠ Rilis yang sedang disiapkan (4 November 2026) — baca sebelum deploy apa pun

Produksi dipakai HRD dan belum tersentuh dua branch berikut. **Dua rilis terpisah, tidak
boleh bersamaan**:

| | Rilis 1 | Rilis 2 |
|---|---|---|
| Branch / worktree | `progress-rekrutmen-ringkas` / "- ringkas" | `interview-ringkas` / "- interview" |
| Migrasi produksi | `alasan_mundur` lalu `alur_gabung` | `interview_gabung`, sebelum merge |
| Daftar | `docs/rencana/persiapan-rilis-9i.md` | `docs/rencana/persiapan-rilis-9j.md` |

- Rilis 2 paling cepat beberapa hari sesudah rilis 1 dipakai tanpa masalah, dan branch
  interview baru boleh di-merge setelah branch ringkas ada di `main`. `db:deploy` rilis 1
  HANYA dari folder "- ringkas" — `migrate status` harus menyebut tepat dua migrasi.
- **Backup database produksi wajib** sebelum memasang migrasi apa pun, di setiap rilis
  (langkah pertama di daftarnya; tanpa backup terkonfirmasi, berhenti).
- Setiap rilis: cek ulang `typecheck` + `cek:*`, **pemberitahuan ke HRD sebelum deploy**
  (perubahan yang tidak bisa dibatalkan dari aplikasi), rilis saat sepi, rollback lewat
  Instant Rollback Vercel (migrasi tidak ikut mundur, aman untuk kode lama).
- Rilis 2 butuh uji menyeluruh sendiri di staging (termasuk screenshot pembanding mockup).
- Staging sudah memuat migrasi rilis 2 sejak 4 November 2026.

## Perintah

```bash
npm run dev
npm run typecheck            # tsc --noEmit — INI pemeriksa utama
npm run build                # prisma generate && next build

npm run db:seed              # admin + definisi 6 test (item bank kosong)
npm run import:disc-items    # bank soal + kunci skoring
npm run import:disc-norms    # tabel konversi tally -> skor standar
npm run import:disc-profiles -- --alasan "…"  # 40 rumus + profil → VERSI TAFSIR DISC
npm run import:belbin        # bank soal saja; keterangan peran lewat import:tafsir
npm run import:papi          # bank soal saja; keterangan faktor lewat import:tafsir
npm run import:tafsir -- --kode PAPI --alasan "…"   # kalimat tafsir/aturan → versi baru (PAPI·DISC·BELBIN·KRAEPELIN·CFIT·SEMUA)
npm run import:tafsir -- --kode SEMUA --periksa     # baca & periksa saja, TANPA database
npm run tafsir:awal -- --staging [--tulis]          # SEKALI: versi 1 tafsir dari tabel lama/berkas (--produksi setelah disetujui)
npm run import:papi-norms
npm run import:kraepelin         # bentuk KOLOM: deret angka per kolom
npm run buat:kolom-kraepelin     # bangkitkan ulang deret angkanya (benih tetap)
npm run import:kraepelin-grid    # bentuk KOTAK: soal kotak angka — INI yang dipakai HRD
npm run import:kraepelin-norma   # tabel Kecepatan & Ketelitian (skala 1-7)
npm run buat:soal-kraepelin-grid # bangkitkan ulang soal contohnya (benih tetap)
npm run import:cfit              # 50 soal gambar + kunci + lamanya & video tiap bagian
npm run import:cfit-contoh       # soal CONTOH untuk simulasi HRD — TANPA kunci jawaban
npm run import:cfit-norma        # tabel konversi jumlah benar -> IQ
npm run cfit:jumlah-jawaban      # isi config "pilih N huruf" dari kunci yang sudah ada
npm run cfit:jumlah-jawaban -- --tulis
# Keempat import norma (disc-norms, papi-norms, kraepelin-norma, cfit-norma)
# WAJIB --alasan sejak Tahap H5; --periksa = baca & periksa saja, TANPA database:
npm run import:papi-norms -- --alasan "Lembar tafsir baru dari psikolog"
npm run import:papi-norms -- --periksa

npm run cek:norma            # periksa pemeriksa norma bersama + putaran CSV, TANPA database
npm run cek:tafsir           # pembaca/pemeriksa tafsir, putaran berkas, pemeriksa aturan DISC, TANPA database
npm run periksa:norma        # norma BERLAKU vs berkas di prisma/data/ (sidik) — BACA database
npm run cek:papi-norms       # periksa rentang papi-norms.csv, TANPA database
npm run cek:tahap            # periksa pembacaan tahap corong, TANPA database
npm run cek:subjek           # periksa pembacaan subjek email lamaran, TANPA database
npm run cek:jadwal           # periksa penyusun undangan kalender, TANPA database
npm run cek:akun             # periksa password akun HRD bukan bawaan — BACA database
npm run cek:rls              # Data API Supabase tertutup: RLS, hak anon, bucket — BACA database
npm run cek:konsistensi      # data saling sepakat (tab, gerbang, template, norma, user) — BACA database, aman ke produksi
npm run riwayat:isi-awal     # isi awal riwayat tahap dari data lama — dry-run (BACA); --tulis [--produksi] hanya setelah disetujui
npm run cek:checksum-migrasi -- --staging   # checksum _prisma_migrations vs berkas (LF/CRLF/manual) — BACA database
npm run cek:checksum-migrasi -- --produksi  # sama, ke produksi — hanya setelah disetujui
npm run cek:lingkungan       # pengaman staging: surat dialihkan/ditahan, ref produksi ditolak — TANPA database
npm run cek:pembaruan        # aturan banner "versi baru tersedia" (pembanding & jadwal) — TANPA database
# STAGING SAJA — ketiganya memuat .env.staging dan BERHENTI kalau isinya produksi:
npm run staging:migrasi      # migrate deploy + cek:rls ke database staging
npm run seed:staging -- --dari-nol   # kosongkan staging, isi ulang data contoh (TERMASUK norma & akun)
npm run staging:hapus-kandidat -- --hapus --mailbox  # kosongkan HANYA kandidat staging (Progress rekrutmen); lowongan, norma, akun tetap
npm run staging:salin-pengaturan -- --tulis  # salin PENGATURAN produksi (lowongan, form, SoW, template, video) ke staging; produksi hanya dibaca, email user peminta diganti @contoh.test
npm run staging:salin-psikotes -- --tulis   # salin PSIKOTES produksi (tes, bank soal, norma, video, baris gambar CFIT) ke staging; produksi hanya dibaca
npm run dev:staging          # dev server di laptop (localhost:3200) memakai database STAGING; surat ditahan
npm run uji:alur             # data staging yang ADA + build + server lokal :3100 + Playwright + cek:konsistensi + laporan
npm run uji:alur -- --grep "6\. "   # sebagian skenario
npm run uji:alur -- --isi-ulang     # KOSONGKAN staging & isi data contoh dulu — hanya kalau memang boleh
npm run laporan:sow-template # template yang masih memuat tautan Google Docs ketikan — BACA database
npm run cek:lowongan         # periksa masa buka, paket tes, anggaran, departemen, & kebocoran anggaran — TANPA database
npm run cek:screening        # periksa aturan penyusunan form screening, TANPA database
npm run cek:whatsapp         # periksa pembacaan nomor WA & naskah pesannya, TANPA database
npm run cek:naskah           # periksa penanda susunan naskah perjanjian, TANPA database
npm run cek:sesi             # periksa aturan membuka kembali sesi tes, TANPA database
npm run cek:hasil            # periksa pembacaan intisari hasil test, TANPA database
npm run cek:masuk            # periksa aturan input lamaran: tahap masuk & sumber, TANPA database
npm run cek:profil           # periksa formulir data diri & tujuan kabar, TANPA database
npm run cek:undangan         # periksa naskah undangan tes & penandanya, TANPA database
npm run cek:hasil-user       # periksa aturan kirim hasil ke user, TANPA database
npm run cek:durasi           # jam kerja, hari libur, selang & statistik waktu tahap (M2b), TANPA database
npm run cek:pengaman-skrip   # setiap skrip yang menulis berpengaman; --periksa hanya yang mendukung — TANPA database
npm run cek:surat            # periksa penyusun HTML surat, TANPA database
npm run cek:simulasi         # periksa aturan soal di halaman simulasi, TANPA database
npm run cek:video            # periksa aturan video instruksi (Supabase Storage), TANPA database
npm run periksa:video        # BACA bucket Supabase: kunci, bucket, nama berkas, tautan — butuh SUPABASE_* di .env
npm run cek:gambar-cfit      # periksa aturan gambar soal CFIT & kunci yang tidak bocor, TANPA database
npm run cek:kraepelin-benih  # kunci sidik soal tiap versi pembuat soal Kraepelin, TANPA database
npm run cek:hitung-ulang     # semua hasil staging dihitung ulang = tersimpan, + kasus rusak terdeteksi — STAGING, BACA saja
npm run cfit:pindah-gambar             # rencana pindah gambar CFIT ke bucket privat — butuh SUPABASE_*
npm run cfit:pindah-gambar -- --tulis  # SEKALI JALAN: unggah, cocokkan sidik, catat
npm run periksa:gambar-cfit  # BACA bucket soal-cfit: privat, satu berlaku per soal, sidik cocok
npm run cek:mail -- --kirim alamat@anda   # kirim surat percobaan sungguhan

npm run verify:disc          # uji engine dengan data asli, TANPA database
npm run verify:belbin
npm run verify:papi
npm run verify:kraepelin
npm run verify:kraepelin-grid
npm run verify:cfit

npm run link                 # buat link kandidat dari terminal
npm run set-password -- --email admin@infarm.co.id

# reset:data & reset:lamaran — STAGING SAJA sejak 22 Oktober 2026 (memuat
# .env.staging, berhenti kalau produksi; --hapus minta ketik "staging"/ref):
npm run reset:data                      # hitung data kandidat staging
npm run reset:lamaran -- --cari "Ainur" # reset satu lamaran staging (--id <id> --hapus)
# reset:kandidat & reset:jenis-form MENOLAK produksi (walau --produksi);
# sisakan:kandidat & rapikan:tanggal ke produksi hanya dengan --produksi:
npm run reset:kandidat                  # lihat data kandidat, TANPA menghapus
npm run reset:kandidat -- --hapus       # kosongkan; pustaka & bank soal TIDAK disentuh
npm run reset:kandidat -- --hapus --mailbox   # sekalian lupakan email yang sudah ditarik

npm run sisakan:kandidat -- --nama "Ulfa Hanifah"           # lihat siapa yang terhapus
npm run sisakan:kandidat -- --nama "Ulfa Hanifah" --hapus  # simpan yang disebut, buang sisanya

npm run reset:jenis-form                # lihat daftar jenis form, TANPA menghapus
npm run reset:jenis-form -- --hapus     # kosongkan (yang masih dipakai form ditolak)
npm run reset:jenis-form -- --pulihkan  # kembalikan tiga jenis bawaan

npm run rapikan:tanggal           # rapikan tanggal lamaran yang tersimpan 07.00 WIB
npm run rapikan:tanggal -- --tulis

npm run bekukan:hasil-terkirim            # bekukan hasil di tautan user lama — rencana saja
npm run bekukan:hasil-terkirim -- --tulis # SEKALI JALAN sesudah migrasi 20261028120000

npm run posisi:rapikan            # lihat rencana perapihan daftar lowongan
npm run posisi:rapikan -- --tulis # benar-benar menyimpan

npm run tes:aktif                                        # daftar test & status aktifnya
npm run tes:aktif -- --kode KRAEPELIN                    # nyalakan (versi tertinggi)
npm run tes:aktif -- --kode KRAEPELIN --versi 1 --matikan # matikan versi tertentu
```

**Tidak ada `npm run lint`** — ESLint dibuang saat naik ke Next 16 (1 Desember
2026). Pakai `npm run typecheck`.

Tidak ada test runner (Jest/Vitest). Yang menggantikannya adalah keenam
`verify:*` — skrip mandiri yang membaca berkas di `prisma/data/` dan menjalankan
engine scoring langsung, tanpa menyentuh database. **Jalankan yang relevan
setiap kali menyentuh apa pun di `src/lib/scoring/` atau `prisma/data/`.**
Semuanya bisa dijalankan tanpa `.env` yang lengkap.

## UI mengikuti mockup Oktober 2026

Acuan tampilan yang mengikat: `docs/mockup/progress-rekrutmen/*.dc.html` (cara
membacanya di README folder itu) dan `docs/keputusan-alur-ui-2026-10.md`
bagian 8. Kalau ragu, samakan dengan mockup, bukan dengan tampilan lama.

- **Token, satu sumber hex.** Seluruh hex ditulis di `src/lib/warna.ts`
  (murni, tanpa impor). `tailwind.config.ts` membacanya untuk `brand-*`
  (25 baris terpilih · 50 latar · 100 hijau muda · 200 garis chip · 600 utama ·
  700 disentuh · 750 tautan disentuh · 800 teks gelap), `soil-*` (cokelat tanah;
  `soil-100` warna TURUNAN untuk latar lencana), dan `tinta`/`tinta-redup`.
  Grafik SVG hasil tes dan HTML surat mengimpor dari `warna.ts` langsung.
  Netral = `zinc`, merah = `rose`, amber bawaan — nilainya sama persis
  dengan tabel 8.2.
- **Larangan hex mentah**: komponen tidak boleh menulis `#rrggbb` sendiri.
  `grep` hex di `src/` di luar `warna.ts` harus kosong (selain komentar).
- **Larangan biru**: tidak ada `sky`/`blue`/`indigo`/`cyan` di mana pun.
  Cadangan = cokelat (lencana `KELAS_LENCANA.cokelat`, tombol varian
  `cadangan`); lencana sumber lamaran netral. **Satu pengecualian sejak
  5 November 2026 (keputusan pemilik, 9j):** lencana "Perlu keputusan" tab Interview
  BIRU mockup (`biru-100`/`biru-800`, `KELAS_LENCANA.biru`). **Ditambah 3 Desember 2026 (putaran 5–6, keputusan pemilik):** pertanyaan penegasan tingkat 1 di baris/bilah massal dan pil "Draf AI · belum disetujui" memakai token yang sama. Sejak hari yang sama: chip
  saringan aktif berlatar arang, bilah aksi massal berlatar hijau gelap
  (`kelasTombolBilah()`), "Tidak hadir" bata — semua dari `warna.ts`.
- **Hijau = merek & tombol utama, BUKAN penilaian** (M3, 23 Oktober 2026).
  Skor yang tidak punya baik/buruk — bilah PAPI & Belbin, bilah per bagian CFIT,
  skala & grafik Kraepelin — memakai abu (`zinc`), dan kartu tafsir (kategori
  IQ, interpretasi Kraepelin) netral. Amber hanya "perlu diperhatikan"; merah
  hanya galat & tindakan menolak — **satu penjelasan**: merah muda `rose-300`
  (`ROSE[300]`) boleh untuk **"jawaban salah per soal"** (grafik per bagian
  Kraepelin, nanti tampilan Jawaban M4), karena itu fakta per soal, bukan
  penilaian kandidat (keputusan HRD 23 Oktober 2026). Status selalu disertai
  kata atau legenda bertulisan, bukan warna saja. **Pengecualian dari HRD**
  (23 Oktober 2026): garis grafik DISC dan poligon radar Belbin tetap HIJAU
  seperti mockup — garis data grafik, bukan penanda baik/buruk.
- **Huruf**: Geist dasar 14px (`text-dasar`), Montserrat untuk `h1`/`h2`
  (aturan base di `globals.css`) dan wordmark. Skala bernama menurut pemakaian:
  `text-label` 11 · `text-meta` 12 · `text-isi` 13 · `text-dasar` 14 ·
  `text-judul-modal` 18 · `text-wordmark` 20 · `text-judul` 24. Label bagian
  dan kepala kolom HURUF BESAR berjarak (`tracking-label` .06em, `tracking-kolom`
  .04em); judul berhuruf awal kapital saja; miring hanya untuk nama dokumen.
- **Komponen bersama** di `src/app/hrd/_ui/` — pakai ini, jangan menulis
  kembarannya: `Tombol`/`kelasTombol()` (utama · sekunder · bahaya ·
  bahayaGaris · cadangan), `Lencana` (`Pil` cuma pembungkusnya; nada di
  `src/lib/lencana.ts`), `ChipSaring`, `Kartu`/`KELAS_KARTU`, `Tabel`/
  `KELAS_TABEL`, `BilahTindakanMassal`, `MenuBaris` (tampilan ⋯ saja),
  `SaklarSegmen`, `KotakPeringatan` (`Peringatan` dibangun di atasnya),
  `KELAS_ISIAN` (`Isian.tsx`), ikon SVG garis 2px di `Icons.tsx` (tanpa emoji,
  tanpa pustaka ikon).
- **Modal** menyediakan kepala (judul Montserrat 18/700 + keterangan 12px + ✕)
  dan kaki (zinc-50, keterangan kiri, tombol kanan) sendiri — lewat prop
  `judul`/`keterangan`/`kaki`, atau susun dari `KepalaModal`/`IsiModal`/
  `KakiModal` (`diDalamIsi` untuk kaki yang ditulis di ujung isi).
- **Lebar area kerja 1600px, tepi 24px (16px di ponsel)** — menggantikan
  1240/20 dari mockup (20 Oktober 2026). Satu sumber, `KELAS_WADAH` di
  `src/app/hrd/_ui/Wadah.ts`, dipakai `hrd/layout.tsx` untuk bilah atas DAN
  `<main>`; **halaman tidak menulis `max-w`/`mx-auto` sendiri** (akarnya
  `<div>`, bukan `<main>`). Paragraf keterangan `max-w-baca` (75ch) —
  **kecuali keterangan di bawah judul `PageHeader`**, yang dibiarkan satu baris
  selama muat (21 Oktober 2026); pop-up tetap dengan batas `Modal`.
- **"Cara kerja halaman ini" = tombol pop-up** (`_ui/CaraKerja.tsx`) di baris
  judul, rata kanan, lewat prop `bantuan` pada `PageHeader` — bukan `Rincian`
  lipat di atas isi halaman (21 Oktober 2026).
- **Bilah atas HRD berlatar hijau merek** (`brand-600`, sama dengan tombol utama; keputusan
  pemilik 9 November 2026, menyimpang dari mockup yang putih): wordmark putih, REKRUTMEN
  `brand-100`, pil aktif putih bertulisan `brand-800`, pil lain putih dengan sentuhan `brand-700`.
- **Bilah atas HRD** menggantikan sidebar, **satu baris setinggi 56px yang
  tidak pernah membungkus** (20 Oktober 2026): wordmark "infarm" + REKRUTMEN
  cokelat, menu pil enam butir — Kandidat · Progress rekrutmen · Surat belum
  terkirim · Pengaturan lowongan · Template pesan · Psikotes (Tahap H1; lihat
  "Halaman penunjang: menu & alamat baru") — yang bergulir mendatar kalau ruangnya kurang,
  `JamSekarang` satu baris (tersembunyi di ponsel), lalu tombol nama ·
  peran dengan menu tarik berisi Pengguna (admin), Akun saya, Keluar
  (`MenuPengguna.tsx`). Elemen yang menempel (`sticky`) di bawahnya harus
  memperhitungkan tinggi 56px itu.
- **Kolom Tindakan** Progress rekrutmen: satu tombol utama + menu ⋯
  (`tindakanBaris()` di `LamaranList.tsx`). "Utama" = yang dulu berlatar penuh.
- **Tabel pakem Progress rekrutmen** (9j, keputusan pemilik 5 November 2026): SATU
  kerangka kolom untuk semua tab — `src/lib/kerangka-tabel.ts` (`KOLOM_PAKEM`, lebar px,
  `JUDUL_KHUSUS`, `isiKolomKhusus()`), dikunci `cek:tahap`. Jangan menambah kolom yang
  muncul-hilang per tab; isi khusus tab masuk slot kolom khusus. Mengganti tulisan tombol
  utama baris jadi lebih panjang = hitung ulang lebar Tindakan.
- **Runner tes kandidat**: hanya huruf dan warna yang boleh mengikuti mockup —
  tata letaknya (termasuk deret angka + PINDAH Kraepelin) tidak.

## Keputusan HRD 30 Oktober 2026 — 9g & 9h (sebagian sudah dibangun)

`docs/keputusan-alur-ui-2026-10.md` bagian **9g** dan **9h** (beserta "Jawaban HRD atas
benturan"). **Tahap 1** (tab Inbox & Lolos CV, branch `progress-rekrutmen-ringkas`)
sudah dibangun; sisanya belum. Aturan yang BELUM dibangun masih bertanda
**"berlaku setelah dibangun (9g/9h)"** di tempatnya — jangan hapus aturan lamanya
sebelum kodenya terbit.

| Topik | Keadaan | Sekarang |
|---|---|---|
| Aksi massal Lolos CV (9g) | **dibangun (Tahap 1)** | Kirim prescreening · Loloskan ke Psikotes · Cadangkan · Tidak lolos (termasuk yang sudah menjawab / WA sudah dibuka). Penegasan menyebut setiap nama; yang tidak memenuhi syarat ditandai "dilewati" (`DaftarNamaMassal`). `massal()` mencatat 409 sebagai **dilewati**, selain itu **gagal**: "X berhasil. Y dilewati — nama: sebab". Tidak lolos: satu alasan untuk semua atau per kandidat; permintaan bertanda `massal` diperiksa server dengan `bolehTidakLolosMassal()` |
| Aksi massal Psikotes & Tes teknis (9g) | **dibangun untuk tab Psikotes (rencana 9i Tahap 3)** | `keputusanHasilTes()` (`tidak-lolos.ts`, `cek:tahap`) — satu aturan untuk tombol Tinjau hasil, aksi massal, dan route `DECIDE`: Pindahkan ke tahap berikutnya · Cadangkan · Tidak lolos; sedang mengerjakan dikunci (juga `DECIDE REJECTED`), belum menyelesaikan satu tes pun ditolak, kedaluwarsa dengan tes selesai boleh. Massal: yang tidak memenuhi syarat dilewati beserta sebabnya; Tidak lolos massal termasuk yang sudah punya hasil, tetap lewat konfirmasi akhir. Tinjau hasil: "Lolos, lanjut …" jadi "Pindahkan ke …". Tab Tes teknis (alur lama) belum punya aksi massal |
| Prescreening mode WA (9g) | **dibangun (Tahap 1)** | pop-up Catat keputusan **dibuang** (`CATAT_PRESCREENING_WA`, `TOLAK_PRESCREENING_WA`, `INFO_PRESCREENING_WA`, `catatKeputusanWa()`). Keputusan dari baris / massal: **Loloskan ke Psikotes** (`PINDAH_PSIKOTES` → `putuskanPrescreeningWa()`, hanya menulis LANJUT + siapa/kapan), **Cadangkan** (`CADANGAN` umum), **Tidak lolos** (jalur `ABAIKAN`, alasan wajib). Catatan lama (SoW, catatan, jam "menjawab" ketikan HRD) **disembunyikan** dari Tinjau hasil, `/u`, dan Perjalanan kandidat; datanya tetap |
| Gerbang Loloskan ke Psikotes (9g) | **dibangun (Tahap 1)** | Tulisan tombol "Loloskan" sejak 27 November 2026 (dulu "Pindahkan"); aksinya tetap `PINDAH_PSIKOTES`. `bolehPindahPsikotes()` (`tidak-lolos.ts`): WA → boleh tanpa keputusan sebelumnya; aplikasi → hanya setelah menjawab, dan pindahnya = keputusan "Lanjut" (`tinjauJawaban()`). `bolehKirimPsikotes()` tidak berubah — keduanya meninggalkan LANJUT |
| Tinjau hasil satu jendela (9g) | sebagian | Tinjau jawaban (Lolos CV) memakai aksi yang sama dengan baris (`PINDAH_PSIKOTES`, `CADANGAN`); penyatuan dengan Tinjau hasil psikotes & hasil interview belum |
| Perpanjang link (9h) | **dibangun (rencana 9i Tahap 1)** | menggantikan "Buka kembali" di Lolos CV (mode aplikasi), Psikotes, Tes teknis: tanggal + jam WIB (bawaan 23.59), ≤ 90 hari, alasan opsional, link sama + Salin; `perpanjangSesi()` / `perpanjangTautan()`, aksi `PERPANJANG`, catatan `PERPANJANG_LINK` (siapa, kapan, tenggat lama → baru, link dilihat); `cek:sesi`. "Perpanjang masa berlaku" (+N hari) di halaman sesi dihapus dari layar; aksi lama REOPEN / BUKA_KEMBALI / EXTEND tetap di server |
| Tab Psikotes & Tes teknis (9h) | **dibangun (rencana 9i Tahap 4)** | Buka sesi · Lihat link tes · Buat link baru dibuang dari layar tab Psikotes; Buka sesi dibuang dari tab Tes teknis (`TINDAKAN_TAB`, `cek:tahap`). Pengganti: Tinjau hasil (keputusan & hasil), Perpanjang link (link sama + Salin), Kirim ulang undangan. Server `LIHAT_LINK`/`RELINK` dan halaman sesi tetap; tab Interview dan sesudahnya tetap punya Buka sesi |
| Batalkan lolos CV (9h) | **dibangun (Tahap 1)** | dibuang dari Lolos CV; route `BUKA_LAGI` menolak (409) status selain IGNORED; ~~"Buka lagi" di Tidak lolos tetap~~ — **dicabut 9i**: "Buka lagi" dihapus di semua tahap, route `BUKA_LAGI` selalu 409, Tidak lolos final. `cek:konsistensi` §1 menyebut bekasnya (status NEW di tab lain) |
| Detail Kandidat (9h) | **dibangun (Tahap 1)** | satu butir "Detail kandidat" di menu ⋯ (semua tab), tombol **Edit** di kepala panel; "Rincian" di sel tanggal & "Ubah data & posisi" dibuang. **9i Tahap 4b**: bagian **Link psikotes** — "Ganti link" khusus admin (`GANTI_LINK`, `periksaGantiLink()`: peran dari guard, alasan ≥ 10 huruf ke `review_logs`, konfirmasi, link lama mati + lencana link baru, link baru + Salin + Kirim ulang); bagian **Riwayat** untuk semua HRD (`GET …/sessions/[id]/riwayat`, `riwayat-sesi.ts`: review_logs + PERPANJANG_LINK). Tinjau hasil: tautan **Hitung ulang ↗** hanya admin (`admin` prop) |
| Mengundurkan diri (9h) | **dibangun (Tahap 1)** | dropdown wajib dari `prisma/data/alasan-mundur.json` (daftar sementara), "Lainnya" wajib catatan; kode di `applications.alasan_mundur` (migrasi `20261110090000_alasan_mundur`, teks bukan enum), label + catatan di `keluar_alasan`. `cek:masuk`, `cek:konsistensi` §12. **9i**: "Batalkan mengundurkan diri" ditutup untuk yang mundur dari Psikotes / Tes teknis (`bolehBatalMundur()`) |
| "Dibuka kandidat" (9h) | **dibangun (rencana 9i Tahap 2)** | `src/lib/lencana-tes.ts` (murni, `cek:tahap`): Psikotes Belum dikirim · Terkirim · Dibuka (data diri diisi) · Mengerjakan · Selesai · Kedaluwarsa; `/s/` (Lolos CV mode aplikasi, Tes teknis) Belum dikirim · Terkirim · Dijawab · Kedaluwarsa — akses halaman (`firstAccessAt`) tidak dihitung; kanal Email / WhatsApp dari catatan kiriman, kosong kalau tidak tercatat. Tanda "jawaban pertama tersimpan" untuk `/s/` belum dibangun |
| Mapping berubah sesudah link terbit (9h → 9i C) | **dibangun (rencana 9i Tahap 5)** | `src/lib/kunci-paket.ts` (murni, `cek:lowongan`/`cek:screening`) + `kunci-paket-db.ts`: paket psikotes & tes teknis lowongan **terkunci selamanya** begitu ada penerima link (`jumlahPenerimaLink()` — sesi bukan simulasi bertes + tautan tes teknis lamaran tanpa sesi). Route lowongan menolak `PAKET` / bagian tes teknis `SCREENING` (409, SEBELUM klaim); Rincian lowongan: "Dikunci karena N kandidat sudah menerima link." Dokumen tes teknis yang dipasang di lowongan terkunci ikut terkunci (`simpanDokumen` versi baru, `terbitkanForm` yang memberlakukan, `aktifkanForm`); simpan draf boleh. **Jalan darurat admin**: `darurat: { alasan }` di permintaan simpan itu, alasan ≥ 10 huruf, peran dari guard, berlaku satu simpanan, dicatat `BUKA_KUNCI_PAKET`. **Gandakan dokumen** (tes teknis, `gandakanForm()`). Jendela kirim link psikotes PERTAMA lowongan: ringkasan tes teknis + "Setelah link pertama terkirim, isian ini dikunci." Tinjau hasil: **label versi paket** dari isi beku (`labelVersiPaket()`). **Sesuaikan tes**: khusus admin, hanya yang belum mulai, alasan wajib (`periksaSesuaikanTes()`, `cek:sesi`). Prescreening, SoW, data diri tidak dikunci (C2) |
| Label "Cadangkan" (9h) | **dibangun (Tahap 1)** | tombol & aksi (menu, massal, jendela, Tinjau jawaban, Tinjau hasil); nama tab & lencana tetap "Cadangan" |
| Konfirmasi terakhir Tidak lolos (laporan uji Tahap 1) | **dibangun** | jendela Tidak lolos dua langkah di semua tab: isian → "Periksa sebelum menandai…" → daftar nama + alasan masing-masing + cara mengabari, kotak peringatan, centang "Saya sudah memeriksa daftar ini", tombol "Tidak loloskan N kandidat" (`KonfirmasiTidakLolos`, `JendelaKeluar.tsx`). `KonfirmasiKirim` email digabung ke langkah ini. "Buka lagi" TIDAK diperluas. **Halaman sesi** (`DecisionPanel`) dan jalur lama Tinjau hasil (`DECIDE`) memakai `JendelaKonfirmasiTidakLolos` yang sama, juga saat surat dimatikan |
| Kalimat peringatan Tidak lolos (9h butir 5) | **dibangun** | dari KABAR, bukan status — `peringatanTidakLolos()` + `kabarTidakLolosUntuk()` (`tidak-lolos.ts`, `cek:tahap`): Email → "Kabar penolakan akan langsung dikirim … tidak bisa ditarik kembali"; WhatsApp → "Pesan penolakan WhatsApp disiapkan untuk N kandidat. Setelah Anda kirim, pesan tidak bisa ditarik kembali."; tidak dikabari, tahap mana pun → "Keputusan ini tidak bisa dibatalkan." (kalimat "masih bisa dibuka lagi" untuk Inbox dicabut bersama "Buka lagi", 9i); massal campur (termasuk Email + WhatsApp) = per kelompok + nama. Email dihitung dikabari hanya kalau surat menyala DAN beralamat. Hasil interview Tidak lolos, penawaran Ditarik, dan Batalkan sesi di halaman sesi sengaja TANPA konfirmasi akhir — ditinjau saat tahap Interview diaudit (9h butir 8) |
| Ringkasan "dilewati" | **dibangun** | kotak AMBER (`KELAS_PERINGATAN`) terpisah dari galat merah — `massal()` dan jendela Tidak lolos (`selesai(kabar, gagal, dilewati)`) |

Migrasi Tahap 1: `20261110090000_alasan_mundur` (hanya menambah) — **`npm run db:deploy` DAN
`npm run staging:migrasi` SEBELUM kodenya ter-deploy**: route `MUNDUR` menulis kolomnya.

**9i (30 Oktober 2026) — psikotes + tes teknis satu link, BELUM dibangun.** Pilihan B:
satu link `/t/`, data diri → psikotes → tes teknis (terkunci di server sampai psikotes
selesai), satu masa berlaku, satu tab, satu keputusan, satu izin user, tes teknis ikut
dibekukan. Rencana bertahap: `docs/rencana/rencana-9i-psikotes-tes-teknis.md` (Tahap 0
"Lolos" di tab Tes teknis dan Tahap 1 Perpanjang link sudah dibangun). Sampai dibangun,
seluruh aturan "tes teknis sesudah lolos psikotes" di berkas ini tetap berlaku.

**Tahap 6 (data & server alur gabung) DIBANGUN 31 Oktober 2026** — migrasi
`20261111090000_alur_gabung` (`test_sessions.alur`, `screening_submissions.test_session_id`).
Aturan murninya `src/lib/alur-gabung.ts` (`cek:sesi`):

- Setiap link psikotes baru = sesi `alur = 'GABUNG'`; kalau lowongan memakai tes teknis,
  tautan tes teknis **tanpa token** ikut dibuat di transaksi yang sama (`buatTesTeknisSesi()`).
  Lowongan tes teknis saja = sesi GABUNG tanpa psikotes. Tautan ujian bertoken (`/s/`) tidak
  diterbitkan lagi (`terbitkanTautan()` menolak UJIAN).
- Kandidat mengerjakan tes teknis di `/t/[token]/tes-teknis` — gerbang `gerbangTesTeknis()`:
  data diri, semua psikotes selesai (waktu habis = selesai), masa berlaku SESI. Isian baku
  diisi server dari data diri. Satu kali kirim, simpan sementara, tanpa batas waktu sendiri.
- **Sesi GABUNG baru COMPLETED kalau psikotes DAN tes teknis selesai** (`sesiSelesai()`).
  Masa berlaku tes teknis disamakan dengan sesi di setiap penulis masa berlaku sesi.
- Keputusan sesi GABUNG dikunci "Tes teknis belum dikerjakan." sampai tes teknis dijawab,
  kecuali link kedaluwarsa (`keputusanHasilTes()` / `pilihTidakLolos()`, `cek:tahap`).
  `SesiUntukTahap.alur` WAJIB; sesi GABUNG tidak pernah masuk tab Tes teknis lama.
- "Batalkan cadangan" dari tahap tes → `tarikKeAlurGabung()` (9i butir 6).
- **Tahap 7 DIBANGUN 31 Oktober 2026**: tab kunci `PSIKOTES` berlabel **"Psikotes & Tes
  teknis"**; tab `TES_TEKNIS` jadi "Tes teknis (alur lama)" dan hanya digambar selama ada
  isinya. Lencana & chip (`?lencana=`) dari satu penyusun `lencanaPsikotesLamaran()`:
  Belum dikirim · Terkirim · Dibuka · Mengerjakan psikotes · Psikotes selesai, tes teknis
  belum · Selesai · Kedaluwarsa (+ Link baru belum dikirim), beserta kanal. Satu keputusan:
  Pindahkan ke Interview hanya kalau keduanya selesai (dan sekaligus mencatat tes teknis
  `LANJUT`); kedaluwarsa → Cadangkan / Tidak lolos walau belum ada tes selesai; berjalan →
  dikunci — `keputusanHasilTes()` + `setHiringDecision()`, matriks di `cek:tahap`.
- **Tahap 8 DIBANGUN 31 Oktober 2026**: template undangan psikotes = template GABUNGAN
  ("Undangan psikotes & tes teknis", kunci `PSIKOTES` tetap). Penanda `{{isi_tes}}` (hanya
  jenis ini) diisi SERVER lewat `isiTesUntuk()` — link pertama dari paket lowongan,
  link baru / Kirim ulang / Surat belum terkirim dari isi sesi (`isi-tes-db.ts`);
  `kirimUndanganTest()` mewajibkan `isiTes`, jadi penanda tidak pernah berangkat mentah.
  Template tanpa `{{isi_tes}}` = peringatan, bukan tolak; template tersimpan lama tidak
  diubah. Template `UJIAN` tetap ada untuk tautan `/s/` alur lama saja. `cek:undangan`.
- **Tahap 9 DIBANGUN 31 Oktober 2026**: izin kirim hasil ke user = satu centang "Hasil tes
  (psikotes & tes teknis)"; `terima_psikotes`/`terima_ujian` selalu ditulis sama
  (`satukanTerima()`), dibaca AND (`terimaHasilTes()`), tanpa migrasi. Panel kirim:
  Prescreening · Hasil tes (`kelompokBagian()`, server `satukanBagianTes()`). K1 menyempitkan
  keduanya. Tes teknis di `/u` beku: hanya yang dijawab sebelum kiriman terakhir
  (`ujianTampilDiTautan()`). `cek:hasil-user`.
- **Tahap 10 DIBANGUN 31 Oktober 2026**: waktu per tahap sesi gabung = satu tahap
  "Psikotes & Tes teknis" (bagian psikotes yang ada; `selesai` = keduanya selesai).
  Lowongan tes teknis saja: bagian `PSIKOTES_TEKNIS_SAJA`, dipilih dari sesinya
  (`sesiTesTeknisSaja()`, opsi `selangLamaran(…, { tesTeknisSaja })`) — data lama tidak
  bergeser (dibanding di staging: identik). `cek:durasi`; `cek:konsistensi` bagian 13.

**Daftar persiapan rilis lengkap (urutan, centang, pembagian tugas): `docs/rencana/persiapan-rilis-9i.md`.** Migrasi produksi dipasang SEBELUM `pra-rilis-9i.ts` dijalankan — skrip branch ini membaca kolom `test_sessions.alur`.

**SYARAT MERGE branch `progress-rekrutmen-ringkas` ke `main` (strategi rilis 9i A):**
masa peralihan dua alur TIDAK dibangun, jadi merge hanya boleh ketika **tidak ada
kandidat yang masih memakai alur lama** psikotes/tes teknis. Sebelum merge, jalankan ke
produksi (hanya membaca, hanya jumlah):

```bash
npx tsx scripts/pra-rilis-9i.ts       # semua butir PENGHALANG harus 0 (kode keluar 0)
npx tsx scripts/hitung-izin-hasil.ts  # ulangi hitungan izin user (9i B): centang_berbeda harus 0
```

Butir PENGHALANG: tab Psikotes, tab Tes teknis, link psikotes
dibuat & belum selesai & masih berlaku, tautan tes teknis `/s/` yang masih bisa dibuka,
jawaban tes teknis belum diputuskan, antrean WA psikotes/tes teknis belum dibuka.
Butir INFO dibaca, tidak menghalangi. Data lama yang
sudah lewat tahap tes tetap harus terbaca; yang dihapus hanya jalan memprosesnya.
Migrasinya tetap dipasang lebih dulu (`db:deploy` + `staging:migrasi`).

**Migrasi produksi sebelum merge (keputusan HRD 31 Oktober 2026)**: pasang ke produksi
DUA migrasi branch ini, **berurutan** — `20261110090000_alasan_mundur` lalu
`20261111090000_alur_gabung` (`npm run db:deploy`, dijalankan HRD sendiri). Staging
dipasang lewat `npm run staging:migrasi`. Keduanya hanya menambah kolom yang boleh kosong.

**Sesaat SETELAH rilis — template "Undangan psikotes & tes teknis" (keputusan 9i butir
25, 31 Oktober 2026).** BUKAN sebelumnya: kode lama di produksi menolak penanda yang
belum dikenalnya, jadi template yang disimpan dengan `{{isi_tes}}` / `{{aturan_waktu}}`
sebelum rilis tidak bisa dikirim. Sesudah rilis, HRD:

1. membuka Template pesan → Undangan psikotes & tes teknis, saluran **Email dan setiap
   versi WhatsApp**;
2. mengganti "tes psikotes" pada kalimat "lolos ke tahap …" dengan `{{isi_tes}}`, dan
   kalimat batas waktu ("… karena waktunya berjalan sejak Anda menekan tombol Mulai")
   dengan baris `{{aturan_waktu}}` sendiri;
3. memeriksa pratinjau ketiga kombinasi (Psikotes + tes teknis · Psikotes saja · Tes
   teknis saja).

Yang belum disunting terlihat dua cara: kotak "Pemeriksaan sebelum disimpan" di Template
pesan menyebut "`{{isi_tes}}` tidak dipakai" / "`{{aturan_waktu}}` tidak dipakai", atau
kueri baca-saja di Supabase SQL Editor (hasil kosong = beres):

```sql
select saluran, varian, aktif, coalesce(judul, '') as judul
from template_kiriman
where jenis = 'PSIKOTES'
  and (isi not like '%{{isi_tes}}%' or isi not like '%{{aturan_waktu}}%')
order by saluran, varian;
```

**Jeda pengiriman link psikotes** menjelang rilis dijadwalkan bersama HRD (9i, laporan
Tahap 1): paling sedikit **sepanjang masa berlaku link** (bawaan 7 hari) **ditambah waktu
meninjau hasilnya**, supaya butir "link psikotes belum selesai" dan tab Psikotes / Tes
teknis bisa mencapai 0. Selama jeda, link psikotes alur lama tidak dikirim — termasuk
lewat Input lamaran tahap Psikotes. Perbaikan "Lolos" di tab Tes teknis (Tahap 0) dibawa
lebih dulu ke `main` lewat branch `perbaikan-lolos-tes-teknis`, supaya kandidat di tab
Tes teknis produksi bisa dipindah ke Interview selama menunggu.

Butir yang sekarang INFO (keputusan 30 Oktober 2026): Cadangan dari tahap tes (tetap bisa
ditarik — sesi lama dilanjutkan dengan alur baru, 9i butir 6), Mengundurkan diri dari tahap tes (pembatalnya ditutup), Tidak lolos
dari tahap tes ("Buka lagi" dihapus).

Temuan tercatat, belum diperbaiki (9h butir 6): template email Undangan interview yang
tersimpan sejak 26 Oktober 2026 tidak memuat `{{rincian}}` — suratnya tetap berisi rincian
karena `rapikanTemplateInterviewLama()` merapikannya saat dibaca.

### Cara uji selama pembangunan 9g/9h (keputusan HRD 30 Oktober 2026)

**Mulai tahap sesudah Tahap 1, uji lewat KODE saja**: `npm run typecheck`, `cek:*` yang
relevan — **tambahkan pengunci baru di `cek:*` untuk setiap aturan yang dibangun** — dan
bila perlu panggilan API langsung ke staging tanpa browser (data berawalan uji, surat
ditahan, dibersihkan sesudahnya).

- **JANGAN** menjalankan Playwright, menulis spek Playwright baru, atau mengambil
  screenshot selama pembangunan.
- Uji Playwright lama, katalog screenshot sebelum/sesudah (skrip commit `e9d63b2`), dan uji
  menyeluruh seluruh website dikerjakan **di akhir, setelah semua tahap selesai dibangun**.
- **Jangan `--isi-ulang` staging** sebelum HRD memintanya. Data contoh sesi katalog
  screenshot ("Contoh SS"/"Uji SS", `@contoh.test`, tercatat di
  `uji/hasil/screenshot/_data-ditambahkan.jsonl`) tetap di staging.

## Aturan yang tidak boleh dilanggar

**Jangan pernah mengarang angka atau teks psikometri.** Batas kategori, sel tabel
norma yang kosong, deskripsi hasil, aturan profil — semuanya berasal dari
dokumen HRD/psikolog. Kalau sumbernya kosong, biarkan kosong: aplikasi sudah
dirancang menampilkan "—" beserta peringatan, bukan angka hasil interpolasi.
Menebak di sini berarti memalsukan hasil tes orang. Beberapa sel memang sengaja
masih kosong; daftarnya ada di bagian "Belum dikerjakan" README.

**Jangan mengubah rumus scoring kecuali diminta eksplisit.** Rumusnya menyalin
lembar kerja manual HRD dan sudah diverifikasi terhadap contoh perhitungan
mereka. Perubahan yang tampak seperti "perbaikan" hampir selalu keliru.

**Data psikometri adalah berkas, bukan kode.** Semuanya ada di `prisma/data/`
(CSV/TXT/JSON) dan masuk lewat importer. Memperbarui isinya = edit berkas lalu
jalankan `import:*` lagi — tanpa menyentuh kode. Jangan pernah memindahkan angka
ini ke dalam TypeScript.

**Satu pengecualian sejak Tahap H5 (21 Oktober 2026): TABEL NORMA berversi**
(PAPI, DISC, Kraepelin kotak, CFIT) juga boleh diubah admin di **Psikotes →
Norma** — unggah berkas untuk perubahan besar, ubah sel untuk yang kecil.
Keputusan HRD. Jadi sumbernya DUA, dan yang membuatnya tetap satu kebenaran:

- **SATU pembaca & SATU pemeriksa** (`src/lib/norma.ts`) untuk importer,
  layar, dan route — format berkas yang sama, aturan lubang/tumpang tindih
  yang sama. Angkanya tetap dari dokumen HRD/psikolog; layar hanya jalan masuk
  lain, bukan izin mengarang.
- **Setiap versi mencatat asal, alasan, pembuat, dan SIDIK isinya**
  (`norm_tables.asal/alasan/dibuat_oleh_id/dari_versi_id/sidik`). Sidik
  versi berlaku dibandingkan dengan berkas di repo di layar dan lewat
  `npm run periksa:norma`. **"Berbeda" berarti berkas repo harus disamakan**:
  unduh CSV versi itu, timpa berkasnya, commit — kalau tidak, import
  berikutnya dari terminal mengembalikan norma lama tanpa ada yang menyadarinya.
- ~~Teks/JSON lain (kategori IQ, interpretasi Kraepelin, profil DISC) tetap
  hanya berkas~~ — **tidak berlaku lagi sejak 1 November 2026**: KALIMAT
  TAFSIR dan ATURAN PROFIL DISC juga berversi dan boleh diubah admin dari layar,
  dengan aturan yang sama (satu pembaca/pemeriksa, asal-alasan-pembuat-sidik,
  berkas repo harus disamakan). Lihat "Norma & tafsir berversi".

**Migrasi yang membuat tabel WAJIB menyalakan RLS-nya di migrasi yang sama**
(21 Oktober 2026) — `ALTER TABLE "x" ENABLE ROW LEVEL SECURITY;` tepat di
bawah `CREATE TABLE`, **tanpa policy dan tanpa FORCE**. Lalu jalankan
`npm run cek:rls` sesudah `db:deploy`; ia wajib BERES. Lihat "Data API Supabase
ditutup" di bawah.

**Nama migrasi baru berurut SESUDAH `20261031120000`** (22 Oktober 2026,
temuan audit 5) — mis. `20261101090000_…`, walau tanggal hari ini lebih awal.
Folder H2–H7 diberi tanggal ke depan (`20261023…`–`20261031…`) dan Prisma
mengurutkan migrasi menurut NAMA: migrasi bertanggal "hari ini" akan berurut
SEBELUM yang sudah terpasang, dan `migrate dev` membacanya sebagai riwayat yang
bercabang. Setiap migrasi **hanya menambah** (kolom nullable / berbawaan, tabel,
nilai enum di ekor) dan **bisa dipasang sebelum kodenya ter-deploy** — produksi
dan staging dipasang lebih dulu, kode menyusul.

Tanggal di nama folder itu **bukan** tanggal pembuatannya, dan **nama folder
migrasi yang sudah ada tidak boleh diganti** (Prisma mencocokkannya ke
`_prisma_migrations`). Judul bagian H2–H6 di berkas ini dulu ikut tanggal folder
(23–27 Oktober); sejak 22 Oktober 2026 ditulis tanggal commit-nya (20–21
Oktober) — lihat "Nama tahap: daftar audit ↔ repo" di "Dokumen lain".

**Alamat halaman HRD tidak boleh diubah** (22 Oktober 2026, H7e). Alamat lama
dialihkan PERMANEN (308), dan 308 **disimpan peramban**: tujuan yang digeser
tidak pernah sampai ke peramban yang sudah menyimpannya, dan alamat yang
diganti memutus tautan di catatan HRD. Halaman baru = alamat baru; tujuan
pengalihan di `next.config.mjs` tidak digeser. Lihat "Halaman penunjang: menu &
alamat baru — Tahap H1".

**`prisma/migrations/**` dipaksa LF** (`.gitattributes`). Prisma menyimpan
sha256 isi `migration.sql` apa adanya saat dipasang; tanpa itu checksumnya
bergantung pada laptop yang menjalankan `db:deploy`. **Jangan menyunting berkas
migrasi yang sudah terpasang** untuk menyamakan checksum — periksa dengan
`npm run cek:checksum-migrasi` (staging 22 Okt: 40 cocok LF, 7 cocok CRLF).

**`npm run db:migrate` (`prisma migrate dev`) TIDAK PERNAH ke produksi atau
staging.** Ia memakai shadow database, dan begitu melihat drift atau checksum
yang berbeda ia menawarkan **reset database** — satu Enter menghapus seluruh
data pelamar. Produksi hanya `npm run db:deploy`; staging hanya
`npm run staging:migrasi`. `db:migrate` hanya untuk Postgres lokal.

**Skrip penghapus `reset:data` & `reset:lamaran` hanya ke staging** (22 Oktober
2026, temuan audit 10): keduanya mengimpor `scripts/_staging-env` PERTAMA, dan
`--hapus` meminta ketik `staging` atau ref staging (`tegaskanHapusStaging()`).
`reset:kandidat` & `reset:jenis-form` menolak produksi tanpa pengecualian; lihat
di bawah.

**Skrip yang menulis menolak PRODUKSI tanpa `--produksi`** (23 Oktober 2026):
seluruh `import:*`, `db:seed`, `tes:aktif` (dengan `--kode`), `cfit:jumlah-jawaban`
(`--tulis`), `sisakan:kandidat` (`--hapus`), dan `rapikan:tanggal` (`--tulis`).
`reset:kandidat` & `reset:jenis-form` menolak produksi **walau `--produksi`
disebut** (`produksiDilarang`); `reset:data` & `reset:lamaran` memuat
`.env.staging`. Satu pengaman: `pastikanSasaran()` (`scripts/_sasaran.ts`;
importer lewat `prisma/_sasaran-db.ts`, impor PERTAMA) membaca `.env` seperti
Prisma (kunci dari shell / skrip staging menang), lalu `tolakTulisProduksi()`
(`lingkungan.ts`, `cek:lingkungan`). `--produksi` ke database yang bukan
produksi juga ditolak; `--periksa` selalu boleh kecuali di `reset:*`. Skrip
baru yang menulis wajib memanggilnya sebelum kueri pertama.

**Bank soal berversi.** Importer menolak menimpa bank soal yang sudah dipakai
kandidat; yang benar adalah membuat `TestDefinition` versi baru supaya hasil lama
tetap bisa diaudit. Setiap import norma membuat versi baru dan menonaktifkan yang
lama — versi lama tidak dihapus karena `test_results.norm_table_id` merujuknya.

## Staging & uji alur (21 Oktober 2026)

Keputusan HRD: database uji TERPISAH, supaya alur bisa diuji ujung ke ujung
tanpa menyentuh data pelamar sungguhan. Proyek Supabase sendiri (paket gratis),
diisi `npm run staging:migrasi` lalu `npm run seed:staging -- --dari-nol`, diuji
`npm run uji:alur`. Konfigurasinya `.env.staging` (contohnya
`.env.staging.example`; berkasnya di `.gitignore`).

**Setiap migrasi baru dipasang ke DUA database**: `npm run db:deploy`
(produksi) DAN `npm run staging:migrasi` (staging). Vercel tidak menjalankan
migrasi, jadi Preview `staging` yang kodenya lebih baru daripada database
staging-nya gagal di setiap halaman sesudah login ("Application error",
21 Oktober 2026 — migrasi H7c belum dipasang di staging).

**JANGAN PERNAH menjalankan seed atau uji alur ke produksi** — dan itu dijaga
kode, bukan kebiasaan. Yang paling mungkin terjadi bukan orang yang sengaja,
melainkan satu URL yang tertempel di kotak yang salah; itu tidak memunculkan
error apa pun, cuma pelamar sungguhan yang menerima surat dari skenario uji.

### Lingkungan uji — `src/lib/lingkungan.ts` (murni, `cek:lingkungan`)

`lingkunganUji()` = `APP_LINGKUNGAN=staging` **atau** `VERCEL_ENV=preview`.
Preview ikut walau variabelnya lupa diisi — salah ke arah itu cuma menahan
surat. Di lingkungan uji:

| Yang dipaksa | Di mana |
|---|---|
| aplikasi **menolak start** kalau `DATABASE_URL`/`DIRECT_URL`/`SUPABASE_URL` ber-ref produksi (`PRODUKSI_REF`, ditulis tetap) | `env.ts` saat boot |
| aplikasi **menolak start** kalau `IMAP_USER`/`SMTP_USER`/`SMTP_FROM_EMAIL` = kotak surat produksi (`KOTAK_PRODUKSI`) | `env.ts` saat boot |
| penarikan lamaran (IMAP) hanya dari **kotak uji sendiri** — mati kalau `IMAP_USER` kosong; cron selalu mati | `readMailEnv()`, `readCronSecret()` |
| kunci Storage produksi tidak dipakai | `readVideoEnv()` |
| **surat tidak sampai ke tujuan aslinya** | `surat-uji.ts` + `kirim()` di `mailer.ts` |
| lencana **STAGING** di bilah atas HRD — keterangannya mengikuti mode surat yang menyala (`keteranganLencanaUji()`, 22 Okt 2026) | `hrd/layout.tsx` |

Akibat yang disengaja: Preview Vercel yang masih mewarisi `DATABASE_URL`
produksi **berhenti bisa dibuka**. Variabel Preview harus diisi staging.

### Pengaman surat — `src/lib/surat-uji.ts`

Dipanggil tepat sebelum satu-satunya `sendMail` di aplikasi, jadi tidak ada
jalur kirim yang melewatinya.

| Pengaturan staging | Yang terjadi |
|---|---|
| keduanya kosong (bawaan — mis. `uji:alur` di laptop) | **DITAHAN** — `jsonTransport`, tidak ada satu sambungan SMTP pun; `readSmtpEnv()` mengembalikan `SMTP_TAHAN_UJI` supaya alur tetap berjalan seperti SMTP siap |
| `MAIL_ALIHKAN_KE` = SATU alamat + SMTP sungguhan | dikirim, tapi **hanya** ke alamat itu; tembusan dibuang, balasan & peserta kalender ikut alamat uji, tujuan asli ditulis di perihal |
| `MAIL_UJI_KIRIM_LANGSUNG=true` + SMTP kotak uji | dikirim **langsung ke tujuannya**, dari kotak uji — lihat "Preview dengan kotak uji sendiri" |

#### Preview dengan kotak uji sendiri — "email B" (21 Oktober 2026, keputusan HRD)

Produksi menarik lamaran dari dan mengirim surat lewat **email A**
(`hrd@infarm.co.id`). Preview boleh melakukan hal yang sama lewat **email B**
(`dataanalyst@infarm.co.id`) — kotak uji tersendiri, dengan kandidat
tipu-tipu yang melamar ke sana. Ini MELONGGARKAN pengaman awal ("IMAP mati, surat tidak pernah ke orang
sungguhan"), dengan sadar, dan yang membuatnya tetap aman adalah dua penolakan
boot: staging **tidak bisa menarik** dari email A dan **tidak bisa mengirim
atas nama** email A. Yang dibalas staging hanya orang yang melamar ke email B.

- Pengiriman langsung harus dinyalakan TEGAS (`MAIL_UJI_KIRIM_LANGSUNG`, hanya
  `"true"` persis). Tanpanya surat tetap ditahan/dialihkan. `.env.staging` di
  laptop BOLEH menyalakannya (22 Oktober 2026 — `dev:staging` mengirim seperti
  produksi, dari email B, ke tujuan yang diizinkan K2), tetapi **`uji:alur`
  selalu mengosongkannya** (`envUji` di `scripts/uji-alur.ts`): ratusan surat
  skenario akan memakan jatah kirim hosting yang dipakai bersama produksi.
- **Ada daftar izin tujuan sejak 22 Oktober 2026** (keputusan HRD K2 —
  membalik "tidak ada daftar izin alamat"): kirim langsung hanya ke domain
  `infarm.co.id` & `contoh.test` (persis, tanpa subdomain) dan alamat di
  `MAIL_UJI_IZIN_TUJUAN` (dipisah koma; isi yang bukan alamat ditolak saat
  boot). Tujuan lain dibuang dari surat; `to` tanpa tujuan sah → **TAHAN_TUJUAN**:
  tidak ada sambungan SMTP, tercatat tidak terkirim beserta alasannya, tampil di
  "Surat belum terkirim" staging. Peserta kalender ikut disaring. Aturannya
  `tujuanUjiDiizinkan()` (`lingkungan.ts`) + `alihkanSurat()`, `cek:lingkungan`.
  Alamat pribadi penguji di luar dua domain itu wajib ditambahkan ke
  `MAIL_UJI_IZIN_TUJUAN` di variabel Preview Vercel.
- **Di Preview aturannya lebih sempit** (6 November 2026, keputusan pemilik): hanya alamat di
  `MAIL_UJI_IZIN_TUJUAN`, tanpa domain otomatis, tanpa `MAIL_ALIHKAN_KE`; daftar kosong = semua ditahan
  (`domainIzinUji()`). Preview hanya menerima ref staging (`STAGING_REF`), dijaga
  `penjaga-lingkungan.ts` yang diimpor `prisma.ts` & `env.ts` supaya tidak ada pintu database yang lolos.
  `/hrd/diagnosis` (admin, 404 di produksi, tanpa rahasia) menjadi cara memastikannya, karena nilai
  variabel Vercel tidak bisa dibaca lagi. "Salin tautan" di Kirim hasil juga hanya di lingkungan uji.
  Lihat `docs/rencana/uji-preview-vercel.md`.
- Jatah kirim hosting (200/jam) dipakai bersama produksi.
- `KOTAK_PRODUKSI` di `lingkungan.ts` ditulis tetap; kalau kotak produksi
  berganti, perbarui daftarnya.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Peserta undangan kalender ikut dialihkan** (`pesertaKalender()`). Aplikasi
  kalender mengirim jawaban "Ya/Tidak" ke setiap peserta di berkasnya — peserta
  asli yang tertinggal tetap menerima surat dari staging.
- **`mail_delivery` tetap mencatat tujuan ASLI.** Uji alur memeriksa "surat apa
  semestinya ke siapa" dari situ dan dari `SURAT_UJI_BERKAS` (JSONL, ditulis
  tiap surat staging).
- **Alamat alihan berkoma ditolak saat boot**, bukan dipecah: satu kotak yang
  memuat dua alamat sudah bukan "satu alamat uji".

### Pengaman skrip — `scripts/_staging-env.ts` (impor PERTAMA)

Memuat `.env.staging` (nilainya MENANG atas shell; kunci yang ada di `.env`
tapi tidak disebut DIKOSONGKAN, supaya SMTP/IMAP/Supabase produksi tidak
terbawa lewat Prisma atau Next yang memuat `.env` sendiri), lalu berhenti
sebelum menyambung kalau: `APP_LINGKUNGAN` bukan `staging`, `STAGING_PROJECT_REF`
kosong atau = produksi, atau ref `DATABASE_URL`/`DIRECT_URL` tidak SAMA dengan
`STAGING_PROJECT_REF`. `STAGING_PROJECT_REF=lokal` hanya diterima untuk host
`localhost` (Postgres di mesin sendiri). Berkas lain lewat `STAGING_ENV_BERKAS`.

Lapis kedua: **penanda database** — baris `catatan_pengaturan` jenis
`PENANDA_STAGING`, ditulis `seed:staging` (`scripts/_staging.ts`). Seed menolak
database berisi akun tanpa penanda; uji alur menolak database tanpa penanda,
lalu menolak server yang tidak menampilkan lencana STAGING (akun uji
`uji.*@contoh.test` hanya ada di staging, jadi server produksi bahkan tidak
bisa dimasuki).

### Data contoh — `seed:staging`

Definisi tes + seluruh importer + Kraepelin kotak & CFIT dinyalakan, 3 akun
(`uji.admin@`, `uji.hrd1@`, `uji.hrd2@contoh.test`, password `UJI_PASSWORD`),
2 departemen, SoW pustaka, form prescreening berkunci, form data diri, tes
teknis, template, dan tujuh lowongan "Contoh …" (`LOWONGAN_UJI`):

| | Prescreening | SoW | Psikotes | Tes teknis |
|---|---|---|---|---|
| A | WhatsApp + template | Google Docs | 5 tes | ya |
| B | lewat aplikasi | pustaka | PAPI, DISC | — |
| C | — | — | 5 tes | ya |
| D | — | — | — | ya |
| E | — | — | — | — (langsung Interview) |
| F | WhatsApp + form, TANPA template (P7) | — | PAPI, DISC | — |
| G | — | — | 5 tes, **ditutup** | — |

Dibangun lewat fungsi aplikasi (naskah, form, paket, template, lamaran), bukan
`create` mentah. Semua nama "Contoh …", semua alamat `@contoh.test`.

### Uji di laptop ke staging — `dev:staging` (22 Oktober 2026)

**`npm run dev` biasa memakai `.env` = database, SMTP, dan IMAP PRODUKSI.**
Untuk mencoba fitur di layar, pakai `npm run dev:staging` (`scripts/dev-staging.ts`):
`_staging-env` dimuat lebih dulu, penanda staging diperiksa, server `next dev`
di `localhost:3200` dengan folder build `.next-dev-staging/`, surat ditahan dan
dicatat di `uji/hasil/surat-dev-staging.jsonl`. Tidak ada seed; yang tertulis ke
staging hanya yang dilakukan di layar.

**Isi staging (keputusan 22 Oktober 2026): psikotes SAMA dengan produksi**
(`npm run staging:salin-psikotes -- --tulis`), sisanya diisi HRD sendiri lewat
layar. Karena itu `uji:alur` **tidak lagi mengosongkan staging secara bawaan** —
mengisi ulang harus diminta (`--isi-ulang`; `--tanpa-seed` lama diterima tanpa arti).

#### Data yang dibutuhkan uji alur

Diperiksa `periksaDataUji()` sebelum server dinyalakan; yang kurang disebut
satu per satu dan uji berhenti tanpa mengubah apa pun:

| Data | Keterangan |
|---|---|
| penanda `PENANDA_STAGING` | sudah ada di staging |
| akun `uji.admin@`, `uji.hrd1@`, `uji.hrd2@contoh.test` | password = `UJI_PASSWORD` di `.env.staging` |
| tes PAPI, DISC, BELBIN, KRAEPELIN_KOTAK, CFIT aktif + bank soal | `staging:salin-psikotes` |
| lowongan contoh A–F (posisi "Contoh Analis Data" … "Contoh Telemarketing") | susunannya tabel "Data contoh — seed:staging" di atas; skenario membaca tab dari susunan itu |
| naskah SoW pustaka terbit; form FORM, UJIAN, PRESCREENING terbit | dipakai `buatLowonganUji()` |

Skenario MENAMBAH data (lowongan "Uji …", kandidat "Contoh …" `@contoh.test`,
tautan, surat tertahan) dan tidak membersihkannya. Penyiap & pembersih data uji
yang tidak mengosongkan staging belum dibangun.

### Uji alur — `uji/` (Playwright 1.63, satu pekerja, berurutan)

`npm run uji:alur` = (`--isi-ulang`: seed ulang →) periksa data → `next build` + `next start -p 3100` dengan
**`NEXT_DIST_DIR=.next-uji`** (folder build sendiri — `distDir` dibaca dari env di
`next.config.mjs`; tanpa itu ia mematikan `npm run dev` yang sedang berjalan).
**Bukan `next dev`**: mode dev sempat tersangkut di tengah putaran penuh
(satu permintaan tak pernah dijawab, CPU nol, database diam); `--dev` tetap ada
untuk iterasi cepat. Setiap permintaan uji dibatasi 60 detik →
`playwright test -c uji/playwright.config.ts` → `cek:konsistensi` ke staging →
laporan per skenario di `uji/hasil/laporan.md` (LOLOS / **TEMUAN DIKETAHUI** /
GAGAL; nol skenario = gagal). Daftar skenario & mana yang masih manual:
`docs/uji-manual.md` bagian atas.

- Permintaan memakai **route & badan yang sama dengan layar**; kandidat
  menjawab lewat API kandidat (`uji/bantu/uji.ts`), tanpa video. Hasil psikotes
  memakai sesi SUNGGUHAN — sesi simulasi tidak pernah dinilai.
- Tautan tes/prescreening/hasil dibaca dari **surat tertahan**, jadi jalur
  email ikut teruji.
- Skenario yang MENGUBAH pengaturan membuat lowongan sekali pakai
  (`buatLowonganUji`) — tujuh lowongan contoh tetap seperti janji seed.
- Baris peta-dampak yang belum dijaga dikunci pada perilaku SEKARANG dan
  ditandai `temuanDiketahui()` (P2 & P6 ditutup 22 Oktober 2026 — saat ini tidak
  ada yang ditandai). Begitu diperbaiki, ujinya gagal — ganti harapannya bersamanya.
- **Pengulang sambungan — `scripts/_prisma-ulang.cjs`.** Dari laptop HRD,
  pooler Supabase kerap menggantungkan sambungan BARU (diukur 21 Oktober 2026:
  ±4 dari 10, di wifi kantor maupun hotspot; TCP & TLS lancar). Berkas itu
  memasang `globalThis.prisma` yang mengulang kueri HANYA saat sambungan gagal
  DIBUKA (P1001, P2024, galat inisialisasi — kueri belum sampai ke database,
  jadi penulisan pun aman diulang); putus di TENGAH kueri tidak diulang.
  Dimuat proses uji, seed, dan **server uji lewat `NODE_OPTIONS=--require`** —
  server produksi tidak pernah memuatnya, kode aplikasi tidak berubah.
  `cek:konsistensi` memakainya hanya kalau `KONSISTENSI_ULANG_SAMBUNGAN=1`
  (diisi runner). Importer seed diulang ≤3× kalau gagalnya karena sambungan.
- **Kandidat otomatis menjawab 6 soal SERENTAK** — server tidak memeriksa
  urutan jawaban, dan 400 jawaban berurutan lewat internet melewati batas
  waktu skenario. Putaran penuh ke Supabase ±20 menit (seed ±6, build ±3,
  skenario ±13); ke database lokal ±4 menit.
- **Jangan pindah jaringan di tengah putaran** — sambungan server uji putus
  dan sisa skenario gagal semua.
- Chromium yang dipakai: `chromium_headless_shell-1243` yang sudah terpasang
  (pasangan Playwright **1.63.0**). Menaikkan versi Playwright menuntut
  `npx playwright install chromium`.

## Arsitektur

### Dua jalur otentikasi yang terpisah total

Kandidat memakai signed token per sesi (HMAC, `src/lib/candidate-token.ts`) tanpa
cookie session sama sekali. HRD memakai NextAuth JWT + role. `src/middleware.ts`
melindungi `/hrd/**` dan `/api/hrd/**`; halaman kandidat `/t/**` tidak lewat sana
dan divalidasi per request lewat `resolveCandidateSession()`.

Di database hanya tersimpan `tokenId` + SHA-256 dari signature-nya, dan
**bocornya isi database tidak cukup untuk menyusun link yang valid** — menghitung
tanda tangan menuntut `CANDIDATE_TOKEN_SECRET`, yang ada di env.

**Tapi link kandidat BISA ditampilkan ulang** (7 September 2026), lewat
`rebuildCandidateLink()`. Kalimat lama di sini — "link hanya muncul sekali,
hanya bisa diterbitkan ulang" — **sudah tidak berlaku**, dan yang membatalkannya
bukan pelonggaran melainkan kenyataan: tanda tangannya `HMAC(secret, tokenId)`,
deterministik, tanpa satu pun angka acak yang dibuang, dan `tokenId` memang
tersimpan. Menyimpan SHA-256-nya alih-alih tanda tangannya sendiri ternyata
tidak menambah pengamanan apa pun — siapa pun yang sanggup menghitungnya sudah
memegang kuncinya. Pola yang sama sudah lama dipakai `rebuildScreeningLink()`
dan `rebuildResultLink()`; link tes satu-satunya yang tertinggal.

Yang ditukar bukan kriptografi melainkan **seberapa sering kunci itu muncul di
layar**. Karena itu dua syarat, dan keduanya jangan dilepas:

- **Setiap pembukaan DICATAT** di `review_logs` beserta siapa yang membukanya.
- **Harus ada yang menekan tombolnya** — link tidak pernah ikut dimuat bersama
  daftar, jadi ia tidak terbaca dari sumber halaman oleh siapa pun yang
  kebetulan membukanya.

Tindakannya `action: 'LIHAT_LINK'` pada route sesi, dipisah tegas dari
`RELINK`: yang kedua **mematikan link lama**, termasuk milik kandidat yang
sedang mengerjakan tesnya. Tombolnya "Lihat link tes" di tab **Psikotes** —
hanya di sana, karena hanya di sana link tes masih jadi hal yang ditunggu.

> **Berlaku setelah dibangun (9h):** "Lihat link tes" dihapus dari layar tab Psikotes
> dan digantikan **Perpanjang link**, yang menampilkan link yang sama + Salin. Dua
> syarat di atas **tetap**: setiap tampilan dicatat beserta siapa yang membukanya, dan
> harus ada yang menekan tombolnya.

### Data API Supabase ditutup — RLS di setiap tabel (21 Oktober 2026)

Supabase membuka setiap tabel `public` lewat Data API (`/rest/v1`,
`/graphql/v1`) untuk peran `anon` dan `authenticated`. Advisors melaporkan
`rls_disabled_in_public` (KRITIS): tidak satu pun tabel ber-RLS, dan kedua peran
itu memegang hak penuh di semua tabel — termasuk `hrd_users`, `candidates`, dan
kunci CFIT. URL proyek + anon key cukup untuk membaca, mengubah, dan
mengosongkan data pelamar.

**Aplikasi tidak memakai Data API untuk tabel sama sekali** (tidak ada
supabase-js, tidak ada anon key; Storage dipanggil server dengan service role).
Prisma masuk sebagai `postgres` — pemilik seluruh tabel, `BYPASSRLS` — jadi RLS
tanpa policy tidak menyentuhnya. Karena itu yang dipasang **penutupan total**:

| Lapis | Yang ditutupnya |
|---|---|
| `ENABLE ROW LEVEL SECURITY`, tanpa policy | seluruh baris, untuk anon & authenticated |
| `REVOKE ALL` tabel/sequence/fungsi | **TRUNCATE**, yang tidak dijaga RLS sama sekali |
| `ALTER DEFAULT PRIVILEGES FOR ROLE postgres … REVOKE` | tabel baru tidak otomatis diberi hak |

Produksi ditutup lebih dulu lewat `docs/darurat-rls.sql` (SQL Editor), lalu
migrasi `20261029120000_rls_semua_tabel` yang isinya sama dan idempoten — ia
dijalankan `db:deploy` biasa, **tanpa** `migrate resolve`. Advisors sesudahnya:
0 error, 0 peringatan, dan satu catatan INFO `rls_enabled_no_policy` per tabel —
**itu yang dimaksud**, bukan sisa pekerjaan.

Lima hal yang jangan diubah tanpa membaca ini:

- **Jangan FORCE ROW LEVEL SECURITY.** Tidak berakibat apa pun selama
  `postgres` ber-BYPASSRLS, tapi begitu aplikasi pindah ke peran lain, seluruh
  tabel terbaca kosong — tanpa satu pun error.
- **Jangan menambah policy untuk anon/authenticated** tanpa keputusan tertulis.
  Tidak ada yang memakainya; policy pertama adalah pintu pertama.
- **Migrasi yang membuat tabel menyalakan RLS-nya sendiri**, di migrasi yang
  sama. Default privileges sudah mencegah hak otomatis, tapi tabel tanpa RLS
  tetap dilaporkan KRITIS, dan `cek:rls` gagal.
- **Peran BARU yang membaca tabel** — mis. peran baca-saja untuk
  `cek:konsistensi` (Tahap H7a) — **butuh `BYPASSRLS` atau policy `SELECT`**
  untuknya. Tanpa itu kuerinya mengembalikan nol baris tanpa error, dan
  pemeriksa konsistensi melaporkan "bersih" atas database yang tidak pernah
  dibacanya. `cek:rls` menangkapnya untuk peran koneksinya sendiri (tabel yang
  bukan miliknya tanpa BYPASSRLS = gagal). Staging (H7b) memakai migrasi yang
  sama, jadi ikut tertutup.
- **Shadow database `migrate dev` tidak punya peran Supabase.** Pencabutan hak
  di migrasinya dibungkus pemeriksaan `pg_roles`; salin pola itu kalau menulis
  GRANT/REVOKE lain.

Storage: bucket `soal-cfit` privat, tidak ada policy `storage.objects` — dan
`cek:rls` gagal kalau ada bucket publik atau policy untuk anon/public.

**Peran & status HRD selalu dibaca dari database, bukan dari JWT.** NextAuth
tidak pernah mencocokkan ulang isi token ke database, jadi `requireHrd()` /
`getApiHrdUser()` di `src/lib/guards.ts` yang melakukannya. Tanpa itu, akun yang
dinonaktifkan tetap bisa memakai token lamanya sampai kedaluwarsa (8 jam) dan
perubahan peran baru berlaku setelah login ulang. Jangan mengambil `role` dari
`session.user` untuk keputusan otorisasi — pakai hasil guard.

Akibat lain yang perlu diingat: **mengganti password tidak memutus sesi yang
sedang berjalan** (token tidak menyimpan jejak password). Yang memutus seketika
adalah menonaktifkan akun.

### Timer dipegang server, bukan browser

`test_attempts.deadline_at` di-set server saat kandidat menekan "Mulai".
`assertAttemptOpen()` di `src/lib/candidate-session.ts` adalah gerbang tunggal
setiap request kandidat ke attempt berjalan — dan **menutup attempt sendiri**
kalau deadline sudah lewat. Browser hanya menampilkan hitungan dan menanyakan
sisa waktu tiap 15 detik. `startAttempt()` idempoten, jadi reload tidak mereset
timer.

Jangan pernah menerima durasi atau deadline dari client.

#### Route submit menjaga aturan tombol kirim (21 Oktober 2026, temuan I2)

Dulu `submit` cuma memeriksa token. Sekarang: selesai → 409 `CLOSED`; belum
dimulai → 403; batas server lewat → ditutup sebagai WAKTU HABIS (409
`TIME_UP`); lalu `bolehKirimAttempt()` (`src/lib/attempt-kirim.ts`, murni,
`cek:sesi`) menyamakan diri dengan aturan tombol di layar — DISC/PAPI/Belbin
semua soal lengkap & sah (definisi `allDone` runner, atas soal yang sudah
dipotong simulasi), Kraepelin kotak soal terakhir terjawab atau lamanya tes
lewat (+5 detik), CFIT bagian terakhir sudah dimulai.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Penolakan aturan per tes = 403, bukan 409.** Semua runner menganggap 409
  "sudah tertutup" dan pindah ke halaman selesai — 409 di sana meninggalkan
  attempt terbuka tanpa ada yang mengerjakannya.
- **Penutupan karena waktu habis tidak lewat aturan per tes**: jawaban belum
  lengkap tetap terkirim apa adanya, seperti sebelumnya.
- **`closeAttempt()` bersyarat status** di dalam perintah tulisnya — kiriman
  dobel tidak menimpa jam kirim dan tidak menghitung skor dua kali.

#### Membuka kembali sesi kedaluwarsa (24 Agustus 2026)

Link kandidat **tidak diturunkan dari isi database** — yang tersimpan cuma
`tokenId` + SHA-256 tanda tangannya. Tapi justru karena itu pula **link lama tetap sah selama barisnya masih ada**:
yang membuat sesi mati hanyalah perbandingan `expiresAt` dengan jam sekarang
beserta status `EXPIRED` yang ditulis `resolveCandidateSession()` saat
menemukannya. Memajukan masa berlaku dan mengembalikan statusnya menghidupkan
tautan yang sudah dipegang kandidat — **tanpa satu pun surat baru**, dan tanpa
kandidat perlu menebak link mana yang dipakai.

Aturannya di `src/lib/sesi-buka.ts`, **murni**, diuji `npm run cek:sesi`.
Pelaksanaannya `bukaKembaliSesi()` di `sessions.ts`; layar di tab
**"Dikirim tes"** pada Progress rekrutmen, dan **hanya di sana** — di tab lain
link tesnya sudah bukan yang ditunggu.

**YANG DIBUKA HANYA TES YANG BELUM DIKERJAKAN**, dan batas ini tidak bisa
dilonggarkan:

| Keadaan | Bisa dibuka kembali |
|---|---|
| Sesi kedaluwarsa, tes belum disentuh | ya |
| Sesi kedaluwarsa, sebagian sudah dikirim | ya — **hanya yang belum** |
| Satu tes yang sudah dikirim atau waktunya habis | **tidak** |
| Seluruh tesnya sudah selesai | **tidak** |
| Sesi yang **dibatalkan** | tidak — aktifkan dulu, itu keputusan orang |

Alasannya psikometri, bukan teknis: IQ CFIT memang dibuat untuk dibandingkan
antar orang, dan seluruh skala Kraepelin 1–7 diturunkan dari pengerjaan 8 menit.
Membuka tes yang sudah dikirim berarti memberi satu orang waktu tambahan pada
angka yang disandingkan dengan orang lain — tanpa memunculkan error apa pun.
Kalau kandidat memang perlu mengulang, yang benar **sesi baru**; hasil lamanya
tetap tersimpan, karena hasil yang hilang saat diulang menghapus jejak bahwa
pengulangan itu pernah terjadi.

Jaminan itu dijaga dengan **tidak menyentuh `test_attempts` sama sekali** —
fungsinya hanya mengubah `expiresAt` dan status sesi. Menambah waktu satu tes
yang sudah tertutup tetap bisa, tapi lewat pintu lain (`grantExtraTime`), yang
memang meminta HRD menyebut tes mana.

Tiga hal lain yang jangan diubah tanpa membaca ini:

- **Tanggalnya MUTLAK, bukan "+N hari"** — beda dari `extendSession()`. HRD
  menjanjikan tanggal kepada orangnya; "tambah 7 hari" menuntut dia menghitung
  sendiri dari batas lama yang tidak sedang dilihatnya. Dibaca sebagai **akhir
  hari itu menurut WIB** (`akhirHariWib()`): batas yang dihitung memakai UTC apa
  adanya mati pukul 07.00 pagi di hari yang disebutkan HRD.
  > **Berlaku setelah dibangun (9h, jawaban 1):** tenggat berupa **tanggal + jam
  > WIB**, jam bawaan 23.59 — "akhir hari" dicabut untuk sesi tes dan tautan
  > prescreening/ujian; `cek:sesi` disesuaikan saat dibangun. Tetap mutlak, tetap
  > tidak boleh di masa lalu.
- **Tanggal yang tidak ada di kalender ditolak.** `new Date('2026-02-31')`
  digeser diam-diam jadi 3 Maret; kotak isian tidak bisa menghasilkannya, tapi
  panggilan langsung ke API bisa. Karena itu hasilnya dibaca ulang dan
  dibandingkan dengan yang diketik.
- **Alasan WAJIB**, minimal 10 huruf, dan masuk ke `review_logs` **apa adanya**
  beserta siapa yang membukanya. Membuka kembali sesi berarti memberi satu orang
  kesempatan yang tidak diberikan kepada yang lain; kotak alasan yang boleh
  dikosongkan sama saja dengan tidak ada, dan ringkasan buatan program tidak
  menjawab pertanyaan "kenapa dia boleh" yang datang berbulan-bulan kemudian.
  > **Berlaku setelah dibangun (9h, jawaban 2):** alasan **OPSIONAL**. Yang tetap
  > tercatat otomatis: siapa, kapan, tenggat lama → tenggat baru.

> **Berlaku setelah dibangun (9h):** "Buka kembali" diganti **Perpanjang link**, yang
> juga muncul untuk sesi yang masih aktif, selama kandidat belum selesai. Batas
> "hanya tes yang belum dikerjakan" dan "tidak menyentuh `test_attempts`" **tetap**.

`ReviewAction` **tidak** ditambah nilai baru — seluruh aksi tingkat sesi memakai
`COMMENT` dan dibedakan lewat teks `note`, sesuai keputusan yang sudah tercatat
di kepala `api/hrd/sessions/[sessionId]/route.ts`.

**`isAttemptFinished()` pindah ke `src/lib/attempt-status.ts`**, modul daun tanpa
impor apa pun selain tipe enum. Sebabnya bukan kerapian: ia tadinya di
`candidate-session.ts`, yang menarik `candidate-token.ts` dan lewat situ
`node:crypto`. Begitu satu komponen `'use client'` ikut memakainya, seluruh
rantai itu masuk bundel browser dan **`next build` gagal** — bukan gagal di
layar, gagal saat terbit. `candidate-session.ts` mengekspornya kembali supaya
pemanggil lama tidak perlu disentuh.

### Alur scoring

```
closeAttempt()                 simpan status + jawaban  (transaksi 1)
  └─ calculateAttemptResult()  hitung skor              (transaksi 2, best-effort)
       └─ getScoringEngine(scoringMethod, formulaVersion)  -> engine
```

Dua transaksi terpisah **disengaja**: jawaban mentah di `raw_responses` sudah
aman sebelum scoring jalan, jadi perhitungan boleh gagal, diulang, atau
dijalankan ulang dengan formula/norma baru tanpa risiko kehilangan data.
Kegagalan scoring tidak boleh menggagalkan submit kandidat — itu alasan
`recalculateQuietly()` menelan error dan hanya mencatatnya.

Perhitungan pertama berjalan otomatis; tombol "Hitung ulang" di dashboard tetap
ada sebagai jaring pengaman.

### Kontrak engine scoring

Setiap engine adalah fungsi murni (tanpa I/O, tanpa akses database) yang
mengembalikan `{ finalScores, calculationSteps, summary, contributions,
warnings }` — definisinya di `src/lib/scoring/types.ts`. Kemurnian itulah yang
membuat `verify:*` bisa mengujinya tanpa database.

`calculationSteps` bukan pelengkap: isinya ditampilkan langkah demi langkah ke
HRD sebagai audit trail. Engine baru **wajib** mengisinya dengan penjelasan
berbahasa manusia, bukan dump data.

Menambah jenis tes = tambah satu file engine + daftarkan di
`src/lib/scoring/registry.ts` (kuncinya pasangan metode + versi formula) + tambah
berkas data & importer + komponen runner/hasil. **Tabel database hampir selalu
tidak berubah** — satu pengecualian sejauh ini, dan sebabnya bukan bentuk soal
melainkan bentuk waktunya: CFIT butuh `attempt_sections` karena tiap bagiannya
dimulai kandidat sendiri setelah menonton video, jadi batasnya tidak bisa
diturunkan dari waktu mulai attempt. Kalau jenis tes berikutnya menuntut tabel
baru, periksa dulu apakah yang sebenarnya berubah memang bukan soal atau skornya.

### Norma dibaca dari database, bukan hardcode

Konversi skor mentah → kategori berasal dari `norm_tables` / `norm_bands`,
berversi, dan `test_results.norm_table_id` mencatat norma mana yang dipakai saat
hasil itu dihitung. Engine menerimanya lewat `input.norm`, tidak pernah
memuatnya sendiri.

#### Satu pencari, dan penguji memakainya (22 Oktober 2026)

Pencarinya `toLookup()` di `src/lib/scoring/norm-lookup.ts` — **murni**;
`norms.ts` cuma memuat dari database lalu memanggilnya. **`resolveCategory()`
mengembalikan baris tanpa kategori** (`category: null`), sesuai kontrak di
`types.ts`. Dulu ia menolaknya (sisa setup DISC), dan karena PAPI tidak memakai
tingkatan sejak 11 Agustus 2026, **tafsir PAPI kosong untuk semua orang** sejak
itu — sementara `verify:papi` lolos karena memakai pencari tiruannya sendiri.

Karena itu **`verify:*` dan `cek:norma` tidak boleh punya pencari sendiri**:
`scripts/_norma-berkas.ts` menyusun norma dari berkas lewat pembaca importer
(`bacaBerkasNorma`/`periksaNorma`), `keBand()`, lalu `toLookup()` — jalur yang
sama dengan produksi. `cek:norma` memeriksa setiap nilai di setiap baris keempat
norma ditemukan pencari itu; `periksa:norma` memeriksa hal yang sama atas norma
BERLAKU di database, dan menganggap tes aktif tanpa norma berlaku sebagai masalah.

#### Lembar tafsir PAPI: SEMUA butir, dan dicocokkan otomatis (22 Oktober 2026)

`prisma/data/papi-lembar-hrd.csv` = salinan **mentah** "Norma PAPI.xlsx" dari HRD
(rentang + Value 1–4, tanda "√" ikut), disalin lewat program; aplikasi tidak
membacanya. `papi-norms.csv` 20 Oktober hanya memuat Value 1 — **72 butir di 44
rentang tidak pernah tampil**. Sekarang tiap butir lembar = satu butir di
`papi-norms.csv` (dipisah ` | `, dibaca `splitBullets()` engine): "√" dibuang,
spasi ganda dirapikan, tidak ada kata yang diganti — kecuali koreksi yang
tercatat di `KOREKSI_LEMBAR_PAPI` (`scripts/_papi-lembar.ts`; sejauh ini cuma
"akuras" → "akurasi", I 8–9). `cek:norma` mengunci keduanya sama butir demi butir
dan menjalankan engine PAPI sungguhan untuk setiap faktor × skor 0–9. **Lembar
baru dari HRD = ganti KEDUA berkas bersama**; dugaan salah ketik lain menunggu
HRD di `docs/papi-lembar-untuk-hrd-2026-10-22.md` — jangan dibetulkan sendiri.

### Kraepelin ada DUA bentuk, dan tidak boleh tertukar

Keduanya memakai `TestType.KRAEPELIN` yang sama. Yang membedakan **hanya
`scoringMethod`** — itulah yang dipakai runner, halaman hasil, route jawaban, dan
importer untuk memilih cabang. **Jangan bercabang pada `TestType`.**

| | bentuk KOLOM | bentuk KOTAK |
|---|---|---|
| `code` | `KRAEPELIN` | `KRAEPELIN_KOTAK` |
| `name` (dilihat HRD) | `Tes Kraepelin` | `Tes Kraepelin` — sama, sengaja |
| `scoringMethod` | `KRAEPELIN_SPEED_ACCURACY` | `KRAEPELIN_GRID_ACCURACY` |
| Satu `TestItem` | satu kolom 60 angka | satu kotak 5×5 |
| Soal | sama untuk semua kandidat | **diacak per kandidat** |
| Yang diukur | kecepatan berhitung | **ketelitian membaca** |
| Perpindahan | otomatis tiap 15 detik | **ditekan kandidat**, aba-aba tiap 15 detik |
| Keluaran | angka mentah, tanpa norma | **Kecepatan & Ketelitian 1–7** |
| Dipakai Infarm | tidak (dimatikan) | **ya** (keputusan HRD, 18 Agustus 2026) |

**`TestDefinition.code` UNIK sendiri**, bukan hanya pasangan `[code, version]`.
Satu kode = satu baris, selamanya. `@@unique([code, version])` yang juga ada di
skema itu menyesatkan — ia seolah mengizinkan beberapa versi per kode, padahal
tidak. Karena itu dua bentuk Kraepelin memakai dua **kode**, bukan dua versi.
Perhatikan bahwa ini berbenturan dengan kebijakan "bank soal berversi" di bawah:
membuat `TestDefinition` versi baru saat ini **tidak mungkin** tanpa migrasi yang
melepas `@unique` pada `code`.

**Angka kedua bentuk tidak boleh dibandingkan.** Bentuk kolom mengukur seberapa
cepat orang menjumlahkan di bawah tempo; bentuk kotak mengukur seberapa teliti ia
menemukan dua angka bergaris bawah di antara pengecoh. Menjumlahkannya bukan
pekerjaan yang sulit di sana.

**Hanya SATU yang boleh aktif pada satu waktu**, karena nama layarnya sama.
Kalau keduanya menyala, daftar pembuatan link menampilkan dua baris yang
kelihatan persis sama dan tidak ada cara membedakannya — `npm run tes:aktif`
menolaknya. Karena nama yang sama itu pula, `import:kraepelin` dan
`import:kraepelin-grid` mencari definisinya berdasarkan **metode scoring**, bukan
kode.

Bentuk kolom sengaja ditinggalkan, tidak dihapus: hasil lama harus tetap bisa
dibuka, dan HRD masih bisa berpindah ke sana.

**Mengganti test yang aktif tidak mengubah link yang sudah terbit.**
`TestAttempt` menyimpan `testDefinitionId` saat link dibuat, jadi kandidat yang
sudah dikirimi link lama tetap mengerjakan bentuk lama. Setelah berpindah bentuk,
link harus **dibuat ulang**.

> **Berlaku setelah dibangun (9h butir 8, jawaban 5):** kandidat yang link-nya sudah
> terbit tapi **belum mengisi data diri** memakai versi mapping/paket baru dengan
> **link yang sama**; yang sudah mengisi data diri tapi belum mulai → link baru;
> mengerjakan/selesai → tidak diubah. Aturan "tes dibekukan saat link dibuat" ikut
> disesuaikan saat itu.

#### Bentuk KOTAK — yang dipakai

Satu soal = satu kotak berisi angka: dua bergaris **bawah** (dijumlahkan),
beberapa bergaris **atas** (pengecoh), sisanya polos. Jawabannya angka terakhir
hasil penjumlahan — 9 + 5 = 14, jawab 4. Yang sulit menemukan dua angka yang
benar, bukan menjumlahkannya.

**TIGA ANGKA YANG SALING MENGIKAT** — jangan pernah mengubah satu tanpa yang lain:

```
130 soal · 8 menit · pindah tiap 15 detik
  8 menit / 15 detik   = 32 bagian → 31 batas
  130 soal − 31 penanda = 99 jawaban  ← puncak skala KECEPATAN
```

Ubah salah satunya tanpa memperbarui `prisma/data/kraepelin-norma.csv` dan skor
Kecepatan jadi salah **tanpa memunculkan error apa pun**. Ketiganya ada di
`config` (`durasiTesDetik`, `tempoDetik`) dan di jumlah baris berkas soalnya.

**Keluarannya dua skala 1–7, keduanya "7 = terbaik":**

| Skala | Dihitung dari | Arah |
|---|---|---|
| `KECEPATAN` | jumlah jawaban **benar**, dikoreksi selisih pindah | makin banyak makin tinggi |
| `KETELITIAN` | jumlah jawaban **salah**, dikoreksi selisih pindah | makin **sedikit** makin tinggi |

##### TIGA angka soal, bukan dua (9 September 2026)

Ditetapkan HRD, dan angka pertamanya yang selama ini hilang dari penjelasan:

```
soal DICAPAI    sampai soal ke berapa kandidat berjalan   (mis. 120 dari 130)
  − PINDAH      soal yang hangus jadi penanda             (mis. 31)
  = TERJAWAB    dari sini dihitung benar & salah          (mis. 89)
```

**Soal di atas yang dicapai tidak dihitung apa-apa** — bukan benar, bukan
salah. Kandidat yang berhenti di soal 120 tidak dibebani sepuluh soal yang
tidak pernah sampai ke layarnya; kelambatannya sudah terbaca dari jumlah
benarnya yang sedikit, dan menghitungnya dua kali menghukum orang atas hal yang
sama.

Angkanya `summary.soalDicapai` (isinya sama dengan `soalTerakhir`), dan kartu
hasil menuliskan rantainya apa adanya — "berjalan sampai soal 120 dari 130;
120 − 31 penanda = 89 soal terjawab". Tanpa baris itu, "Dikerjakan 89 dari 130"
terbaca seolah 41 soal dijawab salah.

##### Pembandingnya mengikuti LAMANYA PENGERJAAN — formula v3 (8–9 September 2026)

Keputusan HRD. Yang berubah dari v2 **hanya satu angka**: berapa kali PINDAH
yang "seharusnya" terjadi.

| Kandidat | Pembanding | Perhitungan |
|---|---|---|
| Waktunya habis (8 menit) | **31** | **sama persis dengan v2** |
| Seluruh 130 soal habis lebih cepat | mengikuti waktunya | koreksinya sama |

v2 selalu memakai 31, diturunkan dari 8 menit penuh — jadi kandidat yang
menghabiskan seluruh bank soal di menit kelima dihukum sebanyak aba-aba yang
**tidak pernah sempat berbunyi**. Itu menghukum kecepatan, padahal kecepatan
salah satu dari dua hal yang diukur tes ini.

**Koreksinya sendiri TIDAK berubah**, dan itu yang menutup celahnya: kekurangan
tetap memindahkan benar → salah, kelebihan tetap hanya menambah salah. Yang
bergeser cuma titik nolnya. Bagian 4 dokumen HRD menuliskannya persis sama
dengan v2 —

```
benar_dinilai = maks(0, benar − kurang_pindah)
salah_dinilai = salah + kurang_pindah + lebih_pindah
```

— jadi kandidat yang tidak menekan sama sekali lalu ngebut tetap kekurangan
sebanyak aba-aba yang ia abaikan. `verify:kraepelin-grid` menguncinya sebagai
pemeriksaan tersendiri.

Sempat diubah 9 September 2026 pagi supaya jumlah benar TIDAK dikurangi sama
sekali; dokumen HRD di atas mengembalikannya. **Jangan mengubahnya lagi tanpa
menanyakan** — akibatnya besar dan tidak memunculkan error: kandidat yang
mengabaikan seluruh aba-aba lalu ngebut bisa naik beberapa tingkat Kecepatan.

**Pembandingnya `ceil(waktu ÷ tempo) − 1`**, dibatasi 31. Ditetapkan HRD lewat
dokumen **"Revisi Business Logic PINDAH — Kraepelin Online"** (9 September
2026), dan angka-angka pada tabel UAT-nya dikunci `verify:kraepelin-grid`:

| Kirim di | Detik | Seharusnya pindah |
|---|---|---|
| 8:00 (waktu habis) | 480 | 31 |
| 7:45 | 465 | 30 |
| 7:30 | 450 | 29 |
| 7:19 | 439 | **29** |
| 7:00 | 420 | 27 |
| 6:52 | 412 | **27** |
| 5:00 | 300 | 19 |

**Aturan pokoknya satu kalimat HRD, dan seluruh rumus ini turunannya:**

> Apabila kandidat telah mengikuti **seluruh aba-aba PINDAH yang terjadi**
> sampai soal terakhir selesai, maka **selisih PINDAH harus 0**.

**Dibulatkan ke ATAS**, dan itu yang memenuhinya. Pada 412 detik aba-aba sudah
berbunyi 27 kali (yang terakhir di detik ke-405); semuanya sudah jadi kewajiban,
jadi pembandingnya 27 — `ceil(412 ÷ 15) − 1 = 28 − 1 = 27`.

**Yang dikurangi satu menangani kasus batas**: kalau pengerjaannya selesai TEPAT
pada detik aba-aba, aba-aba itu **tidak** jadi kewajiban — tidak ada soal lagi
untuk dipindahkan. Pada 300 detik aba-aba ke-20 jatuh persis di detik ke-300,
jadi yang dihitung 19. Logika yang sama menghasilkan 31 untuk tes penuh: 480
detik berisi 32 aba-aba, dan yang ke-32 jatuh saat tesnya sudah berakhir.

**Dua baris yang menentukan arah pembulatan, dan keduanya wajib tetap
terkunci:** 412 dan 439 (bukan kelipatan 15) menuntut pembulatan **ke atas**;
300 (pas kelipatan 15) menuntut **−1**. Jangan mengubah salah satunya tanpa
menanyakan ulang.

Riwayat yang perlu diingat kalau membaca commit lamanya, dan **jangan
mengembalikan keduanya**:

- Bentuk pertama memakai `floor(waktu ÷ tempo)` **tanpa** −1, dengan alasan
  "jangan menghukum kandidat yang menurut". Keliru pada kasus batas.
- Bentuk kedua memakai **`floor` dengan −1**, menghasilkan 26 untuk 412 detik.
  Akibatnya kandidat yang menurut sempurna tercatat **kelebihan satu** — sempat
  ditulis di sini sebagai konsekuensi yang diterima, lalu **dikoreksi HRD** lewat
  dokumen di atas. `ceil` menghapusnya, dan lima dari enam angka lama tidak ikut
  berubah: yang bergeser cuma waktu yang bukan kelipatan tempo.

###### Lamanya pengerjaan: dari mana dihitung

`ScoringInput.mulaiPada` (jam server saat "Mulai" ditekan) ditambahkan untuk ini.
Lamanya dihitung sampai **jawaban TERAKHIR**, bukan sampai tombol Kirim ditekan —
kalau dari tombol, kandidat yang ragu beberapa menit sebelum menekannya mendapat
pembanding yang lebih besar lalu dihukum karena keraguannya.

Yang **waktunya habis** memakai lamanya tes apa adanya (480 detik), bukan waktu
jawaban terakhirnya: kandidat yang jawaban terakhirnya tersimpan pada detik
ke-470 tetap mengerjakan 8 menit penuh — sepuluh detik terakhir memang tidak ada
yang bisa dikerjakan lagi. Bedanya dibaca dari `kehabisanSoal`, yaitu apakah
seluruh 130 soal sudah dilewati.

Attempt tanpa `mulaiPada` **jatuh kembali ke pembanding penuh** (= v2). Menebak
di sini berarti mengarang angka yang menentukan nilai orang.

##### Perpindahan MANUAL & koreksi selisih pindah — formula v2 (28 Agustus 2026)

> **Bagian ini menerangkan v2, yang sudah DITINGGALKAN** — tapi seluruh
> aturan koreksinya **masih berlaku apa adanya di v3**. Yang berubah pada v3
> cuma angka pembandingnya (31 → mengikuti lamanya pengerjaan); rumus koreksi
> di bawah tidak disentuh sama sekali.


Sejak 28 Agustus 2026 **kandidat sendiri yang menekan tombol PINDAH**. Aba-abanya
tetap dari mesin tiap `tempoDetik`, tapi yang menekan orangnya — persis seperti
tes manual, tempat pengawas mengucapkan "pindah".

Ikutannya: jumlah pindah **tidak lagi dijamin tepat 31**, dan begitu ia bisa
meleset, selisihnya kembali bermakna. Keputusan HRD: **kelebihan maupun
kekurangan dihitung sebagai jawaban salah.**

```
kekurangan = maks(0, 31 - jumlahPindah)
kelebihan  = maks(0, jumlahPindah - 31)

KECEPATAN  <- benar - kekurangan        (minimal 0)
KETELITIAN <- salah + kekurangan + kelebihan
```

| Jumlah pindah | Jumlah benar | Jumlah salah |
|---|---|---|
| tepat 31 | apa adanya | apa adanya |
| **kurang** dari 31 | dikurangi sebanyak kekurangannya | ditambah sebanyak itu |
| **lebih** dari 31 | **tidak** dikurangi | ditambah sebanyak kelebihannya |

**Kekurangan mengurangi jumlah benar, kelebihan tidak — dan itu bukan
kelalaian.** Kekurangan berarti kandidat sempat menjawab soal yang semestinya
hangus jadi penanda; jawaban sebanyak itu tidak pernah jadi haknya, dan tanpa
koreksi ia bisa menembus 99 yang jadi puncak skala Kecepatan. Kelebihan justru
mengurangi soal yang bisa ia jawab, jadi angka benarnya sudah tertahan dengan
sendirinya — menguranginya lagi berarti menghukum dua kali.

Contoh yang disebut HRD, dan `verify:kraepelin-grid` menguncinya: 130 soal
dijawab benar semua tanpa satu pun pindah → **Kecepatan tetap berhenti di 99**
(130 − 31), Ketelitian jadi 31. Batas 99 terjaga persis seperti kandidat yang
menekan 31 kali.

**Pembagian arah itu BACAAN KAMI**, bukan kalimat HRD. Yang disebutkan HRD:
"kelebihan dan kekurangan dihitung sebagai jawaban salah", "tidak menekan sama
sekali = 31 soal salah tambahan", dan "batas jawaban benar tetap 99". Ketiganya
hanya konsisten kalau kekurangan memindahkan benar→salah sementara kelebihan
hanya menambah salah. **Kalau HRD memaksudkan kelebihan juga mengurangi jumlah
benar, yang diubah satu baris di `hitungKraepelinGrid()` — tapi jangan
mengubahnya tanpa menanyakannya lebih dulu.**

Perhatikan bahwa arah ini **menyimpang dari lembar kerja Excel HRD**, yang
menghitung kelebihan pindah sebagai soal BENAR:

```
Excel HRD:   pindah > 31  -> kelebihannya dihitung sebagai soal BENAR
             pindah < 31  -> kekurangannya dihitung sebagai soal SALAH
```

Penyimpangan itu **diminta HRD secara eksplisit** dan sudah dikonfirmasi ulang
setelah diangkat. Jangan "membetulkannya" kembali ke lembar Excel.

**v1 ditinggalkan, TIDAK dihapus.** Ia bentuk perpindahan otomatis: selisih
pindah dihitung dan ditampilkan sebagai pembanding lembar kerja, tapi tidak
menyentuh skor. Hasil yang pernah dihitung dengannya harus tetap bisa dihitung
ulang persis sama — termasuk kolom `selisihPindah` di rincian, yang pada v1
berhenti di nol saat pindah berlebih dan **tidak boleh ikut berubah arti**.
`verify:kraepelin-grid` menguncinya.

Kedua versi satu fungsi dengan satu saklar (`Aturan.koreksiPindah`), bukan dua
berkas yang disalin: salinan sepanjang empat ratus baris pasti menyimpang, dan
yang menyimpang di sini tidak memunculkan error — hanya dua versi yang
menghitung jumlah benar dengan cara berbeda tanpa ada yang memutuskannya begitu.

`summary` menyimpan `benarDinilai`, `salahDinilai`, `kekuranganPindah`,
`kelebihanPindah`, dan `koreksiPindah` di samping angka mentahnya. Kartu hasil
HRD menyebut angka yang **benar-benar dinilai** sebagai dasar skalanya —
menyebut angka mentah di sebelah skala yang dihitung dari angka lain membuat
orang mengira ada salah hitung. Hasil lama yang tidak punya bidang itu jatuh
kembali ke angka mentah.

##### Soal DIACAK per kandidat (28 Agustus 2026)

Sebelumnya seluruh kandidat mengerjakan 130 kotak yang sama persis dari bank
soal bersama. Kotak yang sama untuk semua orang berarti jawabannya bisa dihafal
dan diedarkan, dan tidak ada satu pun tanda saat itu terjadi.

**Yang disimpan cuma BENIH-nya** — satu angka di `TestAttempt.soalSeed`, bukan
130 baris soal per kandidat. Kotaknya disusun ulang dari benih itu setiap kali
dibutuhkan; penyusunnya deterministik, jadi layar kandidat dan engine penilaian
membaca kotak yang identik tanpa pernah saling berkirim data.

Menyimpan barisnya akan mengotori bank soal — `TestItem` menempel pada
`TestDefinition`, bukan pada attempt — dan membuat kebijakan "bank soal
berversi" kehilangan artinya.

**Bebannya tidak ada.** Menyusun 130 kotak ≈ 3.250 angka acak, terukur **1 ms**.

Empat hal yang jangan diubah tanpa membaca ini:

- **Penyusunnya SATU**, `src/lib/kraepelin-soal.ts`, murni dan tanpa database.
  Dipakai layar kandidat (`t/[token]/test/[attemptId]/page.tsx`), engine
  penilaian (`scoring/run.ts`), DAN skrip pembangkit berkas soal. Kalau salah
  satunya menyusun sendiri, kandidat mengerjakan kotak yang berbeda dari yang
  dinilai — tanpa satu pun error, hanya skor yang salah untuk semua orang.
- **Acaknya xorshift32 dari benih, BUKAN `Math.random()`.** Kotak yang disusun
  saat kandidat mengerjakan harus identik dengan kotak yang disusun
  berbulan-bulan kemudian saat hasilnya dihitung ulang. `Math.random()` hanya
  dipakai untuk membuat benihnya, sekali, di `benihBaru()`.
- **Benih diberikan di `startAttempt()`**, sekali, dan yang sudah ada tidak
  ditimpa. Benih baru di tengah pengerjaan berarti kandidat tiba-tiba melihat
  kotak yang berbeda sementara jawaban yang sudah masuk dinilai terhadap kotak
  yang tidak pernah ia lihat.
- **Benihnya TIDAK pernah dikirim ke browser** — yang dikirim kotak yang sudah
  jadi. Benih yang bocor lebih awal memungkinkan seluruh 130 jawaban dihitung
  di muka.

`soalSeed` **kosong berarti "pakai `TestItem.payload` apa adanya"**: seluruh
test lain yang soalnya memang tetap, dan attempt lama yang dikerjakan sebelum
pengacakan ada.

##### Pembuat soal DIKUNCI, bukan disalin per sesi (23 Oktober 2026, M4)

Keputusan HRD: soal Kraepelin **tidak** disalin per sesi dan **tidak** diberi
kolom sidik. Yang membuat "soal dibuat ulang dari benih" bisa dipercaya untuk
audit adalah **`npm run cek:kraepelin-benih`**: sidik SHA-256 dari 130 kotak
untuk lima benih per versi pembuat soal, ditulis tetap di skripnya.

- **Versi pembuat soal lama TIDAK BOLEH diubah atau dihapus** — `soalKraepelinGrid()`
  (v1, benih positif) dan `soalKraepelinGridV2()` (v2, benih negatif).
- **Versi baru = fungsi baru + tanda versi baru** di `soalDariBenih()` dan
  `versiPembuatSoal()`, lalu sidiknya DITAMBAHKAN ke daftar `TERKUNCI` — baris
  lama tidak disentuh.
- **Kalau `cek:kraepelin-benih` gagal, yang benar mengembalikan kodenya**,
  bukan memperbarui sidiknya: sidik yang diperbarui berarti setiap hasil lama
  dinilai ulang terhadap kotak yang tidak pernah dilihat kandidatnya.
- Jalankan setiap kali menyentuh `src/lib/kraepelin-soal.ts`.

##### Aturan kotak v2 — lembar soal HRD (14 September 2026)

HRD menyebut dua aturan lembar soalnya, dan keduanya berbeda dari penyusun
pertama:

| | v1 (benih **positif**) | **v2** (benih **negatif**) |
|---|---|---|
| Angka dalam kotak | 1–9 | **0–9** |
| Dua garis bawah bersebelahan atas-bawah / kiri-kanan | boleh | **tidak boleh** |
| Garis bawah bersebelahan serong | boleh | boleh |
| Ukuran, 2 garis bawah, 4 pengecoh, kunci = satuan jumlah | sama | sama |

**Versinya ditandai TANDA benihnya**, bukan kolom baru. `benihBaru()` sekarang
menghasilkan angka negatif; `soalDariBenih()` memilih penyusunnya dari situ.
Benih lama tidak pernah negatif, jadi setiap attempt lama tetap disusun ulang
dengan v1 — **kotak yang benar-benar dilihat kandidatnya**. Kolom baru menuntut
migrasi, dan kode yang terbit sebelum migrasinya membuat setiap pembacaan
attempt gagal.

Empat hal yang jangan diubah tanpa membaca ini:

- **Isi `soalKraepelinGrid()` (v1) TIDAK BOLEH diubah lagi**, begitu pula v2
  setelah dipakai kandidat. Aturan berikutnya jadi fungsi dan penanda baru.
  `verify:kraepelin-grid` mengunci bahwa benih positif menghasilkan kotak v1
  apa adanya.
- **Yang dilarang cuma dua arah yang disebut HRD.** Serong tetap boleh, dan
  `verify:kraepelin-grid` memeriksa bahwa serong memang masih bisa muncul —
  melarang lebih dari yang diminta berarti mengarang aturan.
- **Garis bawah kedua dipilih dari urutan yang sudah diacak**, bukan dengan
  mengulang undian sampai cocok: jumlah panggilan acaknya tetap, jadi benih yang
  sama selalu menghasilkan kotak yang sama.
- **Tabel norma belum dicocokkan ulang.** Norma Kecepatan & Ketelitian disusun
  sebelum aturan ini; kalau HRD menilai v2 lebih mudah atau sulit dari lembar
  yang dipakai saat norma disusun, normanya yang perlu ditinjau — bukan kodenya.

Pertanyaan yang **belum dijawab HRD** dan dibiarkan seperti v1: jumlah pengecoh
(4), boleh-tidaknya dua angka bergaris bawah sama (boleh), dan jumlah soal
serta lamanya (130 soal, 8 menit).

Berkas `prisma/data/kraepelin-grid.txt` **masih tetap ada dan masih diimpor** —
`TestItem` tetap jadi baris "slot" yang dirujuk `raw_responses.test_item_id`, dan
payload-nya jadi cadangan. Begitu lembar soal asli HRD tersedia, keputusan
"acak atau pakai lembar asli" harus diambil ulang: mengacak berarti membuang
lembar itu.

Kolom `skorNol`, `selisihPindah`, dan `totalSalah` **tetap dihitung dan
ditampilkan** supaya hasil di layar bisa disandingkan dengan Excel HRD.
`penandaSeharusnya` diturunkan dari config, bukan ditulis 31 — dan sejak v3 ia
mengikuti **lamanya pengerjaan**, bukan lamanya tes. Lihat "Pembandingnya
mengikuti LAMANYA PENGERJAAN" di atas.

**Lamanya pengerjaan DITAMPILKAN di kartu hasil** (permintaan HRD, 8 September
2026): satu baris berisi lama mengerjakan · seharusnya pindah · berapa kali
PINDAH ditekan, berjajar supaya bisa langsung disandingkan dengan lembar kerja
HRD. Ia berdiri sendiri, tidak diselipkan di antara empat angka ringkasan: sejak
v3 angka itu bukan keterangan tambahan melainkan **salah satu dasar
hitungannya**.

**Rumusnya ditulis apa adanya di bawah baris itu** ("412 detik ÷ 15 detik,
dibulatkan ke atas, lalu − 1 = 27"), bukan cuma hasilnya. Itulah gunanya baris ini ada: yang tidak bisa dihitung
ulang di kepala tidak bisa dibantah kalau suatu hari terasa keliru — dan HRD
memang memakainya untuk mencocokkan tangan.

Akibat yang harus diingat: **untuk angka mentah yang sama, nilai Ketelitian di
aplikasi bisa berbeda dari hitungan Excel.** Contoh baris HRD (85 benar, 30
pindah, 8 salah) → Excel 2, aplikasi 3. `verify:kraepelin-grid` menguncinya
sebagai perilaku yang benar.

Arah terbalik `KETELITIAN` ada di **isi tabel norma**, bukan di kode. Jangan
menambahkan pembalikan lagi di engine — `verify:kraepelin-grid` akan gagal kalau
ada yang mencoba.

Norma ini **boleh dipakai**, berbeda dari norma bentuk kolom: ia diturunkan dari
pengerjaan lewat Google Form (mengeklik di layar), bukan tulis tangan.

Hal lain yang perlu diingat:

- **Kunci jawaban tidak disimpan.** Engine menghitungnya ulang dari kotaknya
  setiap kali. Kunci yang ikut tersimpan cepat atau lambat berbeda dari kotaknya,
  dan perbedaan itu tidak memunculkan error — hanya skor yang salah.
- **Penanda perpindahan bukan jawaban.** Ia tidak dihitung benar maupun salah.
  Soal yang sedang terbuka saat PINDAH ditekan **hangus** — itu bukan pemborosan,
  melainkan penopang angka 99 di atas.
- **Aba-abanya KATA "pindah" YANG DIUCAPKAN, dan layar tidak mengatakan apa pun
  soal perpindahan** (ditetapkan HRD 28 Agustus 2026, sore — menggantikan
  hitungan mundur yang sempat dipasang pagi harinya). Persis seperti tes manual:
  pengawas mengucapkan "pindah", dan peserta tidak melihat stopwatch siapa pun.
  Hitungan mundur mengembalikan celah yang justru hendak ditutup — kandidat yang
  melihat sisa tiga detik bisa menahan diri supaya soal yang sulit yang hangus.

  **Kata, bukan nada**: kata tidak perlu dihafal artinya lebih dulu, sedangkan
  nada perlu — dan yang salah menghafalnya menekan pada waktu yang salah selama
  delapan menit penuh.

  **REKAMAN HRD lebih dulu, pengucap peramban jadi cadangan.** Berkasnya
  `public/suara/pindah.mp3`, satu nama tetap yang dibaca kode — begitu ada,
  itulah yang terdengar.

  | Keadaan | Yang terdengar |
  |---|---|
  | `public/suara/pindah.mp3` ada | rekaman HRD |
  | berkasnya tidak ada / gagal dimuat | pengucap bawaan peramban |
  | keduanya tidak bisa | tombol "Aktifkan suara aba-aba" |

  Cadangannya **jangan dibuang.** Rekaman memang lebih baik — satu suara yang
  sama untuk semua kandidat di semua perangkat, sedangkan pengucap bawaan
  berbeda logat dan kecepatan, bahkan ada perangkat yang tidak punya suara
  Indonesia sama sekali. Tapi tes yang berjalan **tanpa satu aba-aba pun** jauh
  lebih buruk daripada tes beraksen aneh: kandidat tidak akan menekan PINDAH
  sama sekali, dan nilainya turun karena hal yang bukan salahnya.

  Berkasnya **boleh** di `public/`, berbeda dari gambar soal CFIT. Yang dijaga
  di sana isi bank soal; ini cuma satu kata yang memang akan didengar setiap
  kandidat, tanpa kunci jawaban dan tanpa keterangan siapa pun. Karena di
  `public/`, ia juga **tidak** perlu disebut di `outputFileTracingIncludes`.

  Rekamannya harus **pendek — di bawah satu detik**. Aba-abanya datang tiap 15
  detik; rekaman panjang masih terdengar saat kandidat sudah kembali
  mengerjakan soal, dan yang terganggu justru hal yang sedang diukur. Yang
  belum selesai saat aba-aba berikutnya tiba **dipotong**, bukan ditumpuk.

  Suara cadangannya **diutamakan yang tersimpan di perangkat** (`localService`);
  sebagian peramban menyimpan sebagian suaranya di server pembuatnya, dan yang
  memakainya mengirimkan kata itu ke luar setiap 15 detik dari halaman yang
  alamatnya memuat tanda tangan sesi kandidat.

  Peramban menahan suara sampai ada yang ditekan orangnya. Kalau itu terjadi,
  ketiadaannya **dikatakan** lewat tombol "Aktifkan suara aba-aba" — bukan
  diam-diam diganti tulisan. Kandidat yang tidak mendengar apa pun tanpa diberi
  tahu akan menekan PINDAH menurut tebakannya sendiri, lalu nilainya turun karena
  hal yang tidak pernah diberitahukan kepadanya.

  **Pembuka izin suara hanya SEKALI** (15 September 2026). `siapkanAudio()`
  dipanggil tiap kali kandidat menekan jawaban atau PINDAH, dan dulu ia selalu
  memutar senyap lalu menghentikan elemen rekaman — elemen yang SAMA dengan
  aba-aba. Kandidat yang menekan jawaban selagi "pindah" berbunyi membisukan dan
  memotong suaranya sendiri. Sekarang pemutaran senyap itu hanya sampai izinnya
  terbuka, tidak pernah menyentuh elemen yang sedang berbunyi, dan `bunyikan()`
  membatalkan penghentian yang masih tertunda. **Jangan kembalikan** pola "buka
  izin di setiap penekanan" pada elemen yang dipakai aba-aba.

  **Jalur utama sejak 10 November 2026: Web Audio dengan rekaman yang DITANAM**
  (`aba-aba-suara.ts` + `aba-pindah-data.ts`, base64 dari `public/suara/pindah.mp3`).
  Uji HP Android hari itu: aba-aba berhenti di menit ke-4,5 tanpa tombol "Aktifkan
  suara". Chrome Android memutar `<audio>` lewat pemutar media sistem yang dilepas
  kalau menganggur lalu MENGUNDUH ULANG berkasnya; unduhan yang gagal menandai rekaman
  rusak, dan pengucap cadangan di Android sering diam tanpa galat. Sekarang rekaman
  didekode sekali jadi AudioBuffer (tidak pernah diunduh di tengah tes), konteksnya
  dibangunkan di setiap penekanan kandidat dan saat halaman kembali terlihat, dan di
  iPhone sesi audionya `playback` supaya sakelar senyap tidak membisukannya. `<audio>`
  dan pengucap tinggal cadangan kalau konteks belum bisa berbunyi. **Kalau rekaman di
  `public/suara/` diganti, bangkitkan ulang `aba-pindah-data.ts`** — kalau tidak, yang
  terdengar tetap rekaman lama. Diuji `uji/skenario/k2-suara.spec.ts` (mp3 diblokir +
  audio dijeda 2×: 11/11 aba-aba berbunyi).

  Aba-aba yang sudah lewat sebelum halaman dibuka kembali **tidak** diucapkan
  susulan, dan ucapannya **berhenti pada aba-aba ke-31**: yang ke-32 menyuruh
  kandidat menekan sekali lebih banyak daripada sasarannya, lalu kelebihan itu
  menambah jawaban salahnya.
- **Tombol PINDAH berdempetan dengan angka 0–9, dalam satu deret** (28 Agustus
  2026, sore — sebelumnya tombol besar terpisah jauh di bawah). Alasannya bagian
  dari tesnya: tombol yang berdiri sendiri di tempat yang tidak mungkin salah
  tekan membuat perpindahan jadi gerakan yang berbeda sama sekali dari menjawab,
  padahal yang diukur justru ketelitian memilih di antara pilihan yang
  berdempetan.

  Karena itu pula **PINDAH tidak punya pintasan papan ketik** (spasi dibuang,
  28 Agustus 2026 sore) — spasi tidak berdempetan dengan apa pun, jadi ia
  menghapus persis hal yang diukur. Angka 0–9 tetap bisa ditekan lewat papan
  ketik untuk menjawab.
- **TIGA hal yang TIDAK boleh diberitahukan ke kandidat**, semuanya keputusan
  HRD 28 Agustus 2026 sore, dan ketiganya sudah pernah ada di layar lalu dibuang:

  | Dibuang | Sebabnya |
  |---|---|
  | hitungan mundur ke aba-aba | mengembalikan celah mengulur |
  | "sudah N dari 31 kali" | jadi papan skor yang ditengok tiap 15 detik |
  | "soal 24 dilewati — sekarang bagian 8" | sama, dan nomor bagian = jumlah pindah + 1 |

  Yang ketiga menyeret ikut **nomor bagian di kepala halaman** — "bagian 8 dari
  32" adalah cara lain mengatakan "sudah tujuh kali menekan". Yang tinggal di
  kepala cuma nomor soal — sisa waktu tesnya ikut dibuang 14 September 2026.

  Ketiganya memberi kandidat cara memeriksa apakah penekanannya "masuk", lalu
  perhatiannya berpindah ke situ setiap 15 detik — padahal yang diukur tes ini
  adalah apa yang dikerjakannya di antara aba-aba.
- **Sorotan jawaban dibaca dari JAWABAN YANG TERSIMPAN untuk soal yang sedang
  terbuka** (2 September 2026), bukan dari ingatan tentang penekanan terakhir.
  Bentuk sebelumnya membandingkan nomor soal dan secara logika sudah benar; yang
  masih tertinggal `hover:border-brand-600` — tetikus yang diam di atas tombol
  terakhir membuat bingkainya tetap hijau setelah soalnya berganti, dan yang
  melihatnya mengira jawabannya belum berpindah. Warna sentuhnya diturunkan jadi
  abu, dan latar hijau saat disentuh sudah dibuang lebih dulu.
- **Tempo dihitung di browser** dari satu titik acuan `performance.now()`, bukan
  penambahan bertahap — penambahan bertahap menumpuk kesalahan kalau tab
  dipindah. `deadlineAt` server tetap batas luar, dan sengaja lebih longgar
  (11 menit) daripada tesnya (8 menit).
- **Melanjutkan setelah putus memakai jam SERVER** (`terpakaiDetik`), bukan
  mulai dari nol. Kalau dari nol, menutup browser jadi cara mendapat waktu
  tambahan.
- **TIDAK ADA TOMBOL KIRIM SELAMA MASIH ADA SOAL** (2 September 2026, keputusan
  HRD — menggantikan "Berhenti & kirim" yang sebelumnya selalu tersedia). Tes
  berhenti sendiri saat waktunya habis, sama seperti CFIT.

  **Satu pengecualian sejak 8 September 2026**: begitu soal ke-130 selesai,
  tombol **"Kirim jawaban"** muncul. Ini bukan pengembalian tombol yang dibuang —
  yang itu selalu tersedia dan berarti "buang sisa waktu saya"; yang ini baru ada
  ketika tidak ada satu soal pun tersisa, jadi tidak ada yang bisa dibuang.
  Sebelumnya layar langsung menutup dan mengirim sendiri, dan berhenti tanpa satu
  pun tombol yang pernah ditekan terbaca seperti tes yang putus di tengah.

  Layar itu **mengatakan** bahwa menunda menekannya tidak merugikan — dan itu
  benar karena lamanya pengerjaan dihitung sampai jawaban terakhir, bukan sampai
  tombolnya ditekan. Tanpa kalimat itu sebagian orang menekan buru-buru karena
  mengira waktunya masih berjalan.

  Sebabnya bukan kerapian layar: Kecepatan diukur dari berapa banyak yang
  dikerjakan dalam delapan menit yang **sama untuk semua orang**, dan tombol
  kirim berarti "buang sisa waktu saya". Kandidat yang menekannya karena mengira
  sudah selesai lalu disandingkan dengan orang yang mengerjakan penuh — dan di
  sini soalnya memang tidak dirancang untuk habis, jadi "sudah selesai" tidak
  pernah benar.

  Ketiadaannya **dikatakan** di layar, tidak didiamkan: yang mencari tombol
  kirim dan tidak menemukannya akan mengira halamannya belum termuat penuh, lalu
  menghabiskan waktunya mencari-cari.
- **TIDAK BISA KEMBALI ke soal sebelumnya, dan jawaban tidak bisa diubah**
  (14 September 2026, keputusan HRD). Membatalkan "boleh menengok soal
  sebelumnya, sebatas aba-aba terakhir" yang berlaku sejak 2 September 2026.

  Yang melahirkannya **naskah petunjuk HRD**, dipakai apa adanya di
  `prisma/seed.ts`: "Jawaban yang telah dipilih tidak dapat diubah, dan Anda
  tidak dapat kembali ke soal sebelumnya." Petunjuk lama sudah menulis kalimat
  yang sama, sementara layar tetap punya tombol "← Soal sebelumnya" — keduanya
  saling membantah sejak 2 September. Saat ketidaksesuaiannya diangkat, HRD
  memilih **kalimatnya**, dan tombolnya dibuang.

  Kenapa tidak dibiarkan saling membantah: sebagian kandidat memakai tombolnya
  dan sebagian percaya petunjuk, jadi kesempatannya tidak sama — padahal skala
  Kecepatan & Ketelitian 1–7 dibandingkan antar orang.

  Dua lapis, dan keduanya jangan dilepas:

  | Lapis | Yang menjaga |
  |---|---|
  | layar | tombol kembali, `kembali()`, `terdepan`, dan `batasKembali` dibuang; jawab & PINDAH selalu maju tepat satu soal |
  | **server** | route `answer` menolak jawaban Kraepelin kotak yang **mengubah** jawaban tersimpan (409, `JAWABAN_TERKUNCI`) |

  Yang kedua itu yang benar-benar menjaga — panggilan langsung ke API tidak
  melewati tombol mana pun. Kiriman ulang yang **isinya sama** tetap diterima:
  permintaan yang terkirim dua kali karena jaringan tersendat bukan pengubahan
  jawaban. Runner diam saja atas 409 berkode itu, jadi kandidat tidak melihat
  pesan apa pun.

  Penjagaan "soal penanda PINDAH tidak bisa dijawab" di `jawab()` **tetap
  ada**, walau sekarang mustahil tercapai lewat layar.

  **Kalau HRD suatu hari meminta tombol kembali lagi**, kembalikan KEDUA lapis
  bersama naskah petunjuknya — dan pertahankan batas "sebatas aba-aba
  terakhir": kembali yang bebas sampai soal 1 membuat letak tiap penanda
  terbaca di layar, sama saja dengan menampilkan "sudah N kali menekan".
- Soal yang kotaknya tidak memuat tepat dua angka bergaris bawah **dikeluarkan**
  dari hitungan beserta peringatan, bukan dianggap salah — itu cacat data, bukan
  kesalahan kandidat.
- Grafik per bagian **tidak masuk** skor resmi. Ia bacaan tambahan.

Berkas `prisma/data/kraepelin-grid.txt` **bukan lembar resmi Infarm**; isinya
130 kotak angka acak berbenih tetap. Sejak soal diacak per kandidat
(28 Agustus 2026) isinya **tidak lagi sampai ke kandidat** — barisnya tetap
diimpor sebagai "slot" yang dirujuk `raw_responses.test_item_id`, dan
payload-nya jadi cadangan untuk attempt tanpa benih.

Begitu lembar asli HRD tersedia, keputusan **"acak atau pakai lembar asli"**
harus diambil ulang: mengacak berarti membuang lembar itu.

Tiga koreksi pada lembar norma HRD, dikonfirmasi 18 Agustus 2026 — aslinya
menyisakan angka yang tidak masuk baris mana pun: 98 benar (→ skor 7), 59 benar
(→ 1, aslinya `x<59`), dan 11 salah (→ 1, aslinya `x>11`). Importer normanya
**menolak** berkas yang berlubang atau bertumpang tindih, diperiksa angka per
angka dari 0 sampai 999.

#### Interpretasi 49 kombinasi Ketelitian × Kecepatan (versi 17 September 2026)

Dokumen HRD "Panduan Interpretasi Hasil Tes Kraepelin Modifikasi". Tiap
pasangan skor 1–7 punya judul + Profil umum, Pola kerja, Implikasi, dan
Rekomendasi, ditambah satu "Catatan penting". Tampil di kartu hasil Kraepelin
kotak (`KraepelinGridProfile` — halaman hasil, jendela Tinjau hasil, dan
halaman user `/u/`).

**Isinya BERKAS DATA**, `prisma/data/kraepelin-interpretasi.json`, dibaca
`src/lib/kraepelin-interpretasi.ts` (murni, diuji `npm run cek:hasil`). Teksnya
**disalin lewat program, bukan diketik ulang, dan tidak disunting.**

**Versi 17 September 2026 menggantikan versi 15 September SELURUHNYA** — 49
dari 49 kombinasi berubah teksnya, termasuk judulnya ("Cepat & Akurat — Profil
Unggul" jadi "Sangat Cepat, Sangat Teliti — Profil Unggul"). Dua hal soal
cara menyalinnya, dan keduanya berlaku lagi kalau HRD mengirim versi berikutnya:

- **Sumbernya `.docx`, bukan PDF.** Ekstraksi PDF memotong kata di ujung baris
  ("kehati-hatian" jadi "kehatihatian", "sebanyak-banyaknya" jadi
  "sebanyakbanyaknya"), dan di Windows `pdftotext` mengeluarkan `�` untuk tanda
  pisah "–" pada sebagian huruf. Docx menyimpan satu paragraf utuh. Headingnya
  berstyle `Heading3` (tingkat ketelitian) dan `Heading4` (kombinasi), lalu
  empat paragraf berawalan "Profil Umum. ", "Pola Kerja. ", "Implikasi terhadap
  Pekerjaan. ", "Rekomendasi untuk Tim Rekrutmen. ".
- **Setiap potongan dicocokkan balik ke PDF-nya** (tanpa spasi, tanda
  hubung/pisah, dan `�`), karena PDF itulah yang dibaca HRD. Versi ini: 285 dari
  285 cocok.

Versi baru juga membawa dua bagian yang belum ada sebelumnya — **ringkasan
sembilan pola** (bagian 4) dan **empat hal yang perlu dihindari saat membaca
hasil** (bagian 5). Keduanya tersimpan di berkas yang sama dan diekspor
(`POLA_KRAEPELIN`, `HAL_DIHINDARI_KRAEPELIN`), dan **sejak M3b (24 Oktober 2026) tampil di kartu hasil** — lihat "Sesi
akhir" di ujung berkas. `cek:hasil` memakai yang pertama untuk memastikan bagian 3 dan
bagian 4 dokumennya tidak saling membantah: judul setiap kombinasi harus berekor
sebutan pola yang rentangnya memuat skor kombinasi itu.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Dipilih dari DUA SKOR yang sudah dihitung engine**, bukan dari benar/salah
  mentah. Skornya sudah melewati koreksi selisih pindah; membaca ulang angka
  mentah berarti aturan norma kedua.
- **Dihitung saat ditampilkan**, tidak disimpan di `summary` — alasan yang sama
  dengan kategori CFIT.
- **Salah satu skor kosong → tanpa interpretasi.** Kombinasi tidak ditebak dari
  skor yang tinggal separuh.

**Dua kejanggalan versi 15 September sudah DIBERESKAN oleh versi 17 September**,
dan `cek:hasil` menguncinya dari kedua arah supaya tidak kembali lewat naskah
yang tertukar:

| Kejanggalan lama | Versi 17 September |
|---|---|
| 11 kombinasi — Ketelitian 5 × semua kecepatan, dan Ketelitian 1–4 × Kecepatan 5 — berbunyi "kurang direkomendasikan … performa lemah pada kedua aspek", termasuk 5×7, 5×6, 5×5 yang berjudul "Profil Unggul" | kalimat "lemah di kedua sisi" **hanya** ada di kelompok Ketelitian 1–3 × Kecepatan 1–3; 5×7, 5×6, 5×5 berbunyi "sangat direkomendasikan" |
| Profil umum menyebut rentang norma naskah (≥ 99, < 59, lebih dari 11) yang berbeda dari norma aplikasi | ≥ 98, ≤ 59, ≥ 11 — **sama persis** dengan `kraepelin-norma.csv` dan koreksi 18 Agustus 2026 |

Kalau HRD suatu hari mengirim naskah yang membuat salah satu pengunci itu gagal,
yang benar **menanyakannya**, bukan melonggarkan pengujinya: dua kejanggalan
itulah yang dulu terlanjur tampil ke user departemen.

#### Bentuk KOLOM (v1) — satu soal = satu KOLOM

Berbeda sendiri dari tiga test lain, dan perbedaannya disengaja:

- Satu `TestItem` = satu kolom; deret angkanya di `TestItem.payload`. Tidak ada
  `TestItemOption` sama sekali.
- Satu penyimpanan = satu kolom, bukan satu penjumlahan. Dengan tempo 15 detik,
  menyimpan tiap penjumlahan berarti satu permintaan tiap setengah detik — dan
  tersendat sedikit saja, yang rusak justru hal yang sedang diukur.
- Tempo per kolom dihitung di **browser**; `deadlineAt` server hanya batas luar
  yang menutup attempt terlantar. Karena itu engine membandingkan waktu versi
  kandidat dengan jam server dan menaruh selisihnya sebagai **peringatan**,
  bukan penolakan.

Engine `v1` sengaja **tidak** menghitung panker/tianker/janker/hanker —
definisinya berbeda antar sumber, dan memilih sendiri berarti menerbitkan angka
yang kelihatan sah padahal belum tentu sesuai lembar kerja HRD. Yang dihitung
hanya yang pasti secara aritmetika, dengan nama apa adanya. Pemetaan ke keempat
istilah itu masuk sebagai `v2` setelah HRD memberikan definisinya.

Norma Kraepelin yang ada di HRD diturunkan dari pengerjaan **tulis tangan di
kertas**. Mengetik dan menulis bukan kecepatan yang sama, dan selisihnya berbeda
tiap orang — jadi norma itu **tidak boleh** dipakai untuk versi layar ini.
Berlaku untuk kedua bentuk.

Arah pengerjaan **dari bawah ke atas** (ditetapkan HRD, 14 Agustus 2026). Deret
di berkas data tersimpan menurut urutan kerja, jadi hanya runner yang perlu tahu
arahnya; engine tidak.

`isActive` bukan sekadar menyembunyikan tombol: daftar pembuatan link
menyaringnya, **dan** `createTestSession()` menolak kode test yang tidak aktif.
Test yang dimatikan benar-benar tidak bisa dikirim, termasuk lewat API langsung.

### CFIT: soalnya gambar, dan angkanya BOLEH dibandingkan antar kandidat

Berbeda dari empat tes lain di aplikasi ini, dan tiga bedanya mengubah cara
memperlakukannya:

- **Soalnya gambar.** Satu `TestItem` menyimpan nama berkas gambarnya;
  `TestItemOption` hanya menyimpan huruf pilihannya tanpa pernyataan apa pun —
  yang menerangkan tiap pilihan adalah gambarnya sendiri.
- **Instruksinya video, satu per bagian**, ditonton tanpa dihitung waktu. Ini
  satu-satunya test yang waktunya tidak berjalan lurus dari awal sampai akhir.
- **Keluarannya satu angka IQ**, hasil konversi jumlah jawaban benar.
- **IQ-nya normatif, bukan ipsatif.** Ia memang dibuat untuk membandingkan orang.
  Ini satu-satunya angka di aplikasi ini yang boleh dipakai begitu — dan itulah
  yang membuat kebocoran bank soal serta waktu yang tidak dijaga jauh lebih
  berbahaya di sini daripada di DISC/Belbin/PAPI.

| | |
|---|---|
| `code` | `CFIT` |
| `type` | `TestType.CFIT` |
| `scoringMethod` | `CFIT_IQ` |
| Satu `TestItem` | satu soal gambar |
| Keluaran | **IQ** (angka, atau batas — lihat di bawah) |
| Dipakai Infarm | ya (keputusan HRD, 21 Agustus 2026) |

#### Gambar soal TIDAK boleh di `public/`

> **Sejak Tahap H6 (21 Oktober 2026) gambarnya di bucket PRIVAT Supabase
> `soal-cfit`**, satu baris `gambar_soal_cfit` per versi, dan DIALIRKAN lewat
> route yang memeriksa izin — tidak ada alamat Supabase yang sampai ke browser.
> Folder repo di bawah tinggal ARSIP (dan cadangan selama Deploy 1). Cara
> mengganti gambar: lihat "Bank soal CFIT & gambar di Supabase — Tahap H6".

Berkasnya di `prisma/data/cfit/` bernama angka saja (`14.jpg`), dan hanya bisa
dibuka lewat route yang memeriksa izin — `src/lib/cfit-gambar.ts` beserta dua
route pemakainya. Apa pun di `public/` terbit ke internet tanpa login, dan bank
soal yang terbuka membuat seluruh hasil tes ini tidak ada artinya.

Keadaan sebelumnya lebih buruk: berkasnya ada di `public/CFIT/` **dengan kunci
jawaban pada nama berkasnya** (`14 B E.jpg`). Yang **tidak** bisa diperbaiki
lewat kode: nama-nama lama sudah masuk riwayat git di commit `c6dd3e7`.

Karena di luar `public/`, berkasnya disebut pada `outputFileTracingIncludes` di
`next.config.mjs`. Tanpa baris itu gambarnya **ada saat `npm run dev` dan hilang
di produksi**, dan kegagalannya baru terlihat setelah ada kandidat yang membuka
tesnya dan menemukan kotak kosong.

Runner-nya memakai `<img>` biasa, **bukan `next/image`**: pengoptimal gambar Next
melayani hasilnya lewat URL-nya sendiri yang tidak memeriksa token.

**Route gambar kandidat hanya melayani bagian yang SEDANG berjalan**
(21 Oktober 2026, temuan I9) — `bolehAmbilGambarCfit()` di `cfit.ts`, diuji
`verify:cfit`: attempt berjalan, bagian soal sudah dimulai, batas bagiannya
belum lewat lebih dari `KELONGGARAN_BAGIAN_DETIK`. Sebelumnya seluruh 50
gambar bisa diunduh sebelum bagian 1 dimulai. Runner memang hanya meminta
gambar bagian berjalan (soal tampil + dua tetangga), jadi kandidat jujur tidak
terhalang. Semua penolakan berbunyi "Soal tidak ditemukan" (404). Simulasi
rekam video tetap terlayani karena batas bagiannya 30 hari; route gambar HRD
tidak tersentuh.

#### Kunci jawaban DISIMPAN — menyimpang dari Kraepelin, dan harus begitu

Kraepelin menghitung kuncinya ulang dari soalnya setiap kali, supaya kotak dan
kunci tidak mungkin berselisih. Di CFIT itu tidak mungkin: jawaban benar soal
gambar tidak bisa diturunkan dari apa pun yang ada di database — ia keputusan
penyusun tesnya. Yang bisa dijaga hanyalah **satu sumber tunggal**,
`prisma/data/cfit-kunci.csv`, lewat importer.

**Pembaca berkasnya juga satu** (22 Oktober 2026, audit psikotes usulan 5):
`bacaSoal()` di `prisma/cfit-berkas.ts`, dipakai `import:cfit` DAN
`verify:cfit` — dulu verify punya pembaca sendiri, dan aturan "kunci ganda
dipisah `|`" tertulis dua kali. Sejalan dengan itu `verify:disc` kini menguji
pencocokan profil **lewat `scoreDisc`** (rumus masuk sebagai input engine,
jalur `run.ts`), bukan hanya `evaluateProfileRules` langsung.

Kuncinya tersimpan sebagai `TestItemOption.weight = 1`. **Kolom itu tidak boleh
sampai terkirim ke browser.** Halaman attempt memetakan pilihan menjadi huruf
saja sebelum menyerahkannya ke runner; mengirim seluruh objek pilihan berarti
mengirimkan kunci CFIT ke setiap kandidat — tidak terlihat di layar, tapi terbaca
oleh siapa pun yang membuka sumber halamannya.

#### Sebagian soal punya DUA kunci, dan KEDUANYA harus dijawab

Seluruh 14 soal bagian 2 (klasifikasi) berkunci ganda. Kandidat memilih **dua
huruf**, dan dihitung benar hanya kalau **kedua-duanya tepat** — memilih satu
saja dihitung **salah**.

Ditetapkan HRD **2 September 2026**, menggantikan aturan sebelumnya ("menjawab
salah satunya sudah dihitung benar"). Aturan lama itu ada karena layar kandidat
memang cuma bisa menerima satu pilihan; sekarang bisa dua, dan ini justru
mengembalikannya ke lembar CFIT aslinya. `verify:cfit` menguncinya dari kedua
arah — yang lengkap benar apa pun urutan hurufnya, yang satu huruf salah baik
kunci pertama maupun kedua.

**Berapa huruf yang diminta DITURUNKAN dari kuncinya**, bukan ditulis sebagai
kolom di berkas data. Importer menghitungnya dari `cfit-kunci.csv` dan
menyimpannya di `config.bagian[].jumlahJawaban`. Kolom yang berdiri sendiri
bisa berselisih dengan kuncinya, dan selisihnya **tidak memunculkan error** —
yang muncul cuma soal yang tidak mungkin dijawab benar oleh siapa pun.

Empat hal lain yang jangan diubah tanpa membaca ini:

- **Yang sampai ke browser cuma ANGKA-nya**, tidak pernah huruf kuncinya. Dan
  angka itu per **BAGIAN**, bukan per soal: angka per soal sama saja dengan
  mengirimkan bentuk kunci tiap soal ke halaman kandidat.
- **Dalam satu bagian, semua soal harus berkunci sama banyak.** Importer
  menolak yang campur — tidak ada satu angka pun yang benar untuk bagian yang
  isinya campur, dan akibatnya sebagian soal jadi tidak mungkin dijawab penuh
  sementara sebagian lain tidak mungkin dijawab benar.
- **Setengah benar tidak ada.** Tabel konversi IQ hanya punya satu kolom jumlah
  benar; nilai pecahan di sana menghasilkan angka yang bukan milik tabel siapa
  pun.
- **Bentuk jawaban tersimpan ADA DUA**, dan keduanya harus tetap dibaca:
  `{ pilihan: "B" }` (sebelum 2 September 2026) dan `{ pilihan: ["B","E"] }`.
  `raw_responses` menyimpan apa yang dulu dikirim, dan menghitung ulang hasil
  lama tidak boleh gagal hanya karena bentuknya bertambah. Ikutannya: **hasil
  lama yang dihitung ulang akan turun** untuk yang menjawab satu huruf di
  bagian 2 — itu memang konsekuensinya.

  **Pembacanya SATU: `bacaJawaban()` di `scoring/cfit.ts`, diekspor** dan
  dipakai juga tampilan Jawaban HRD (`jawaban-audit.ts`, M4 — dulu tabel jawaban
  mentah halaman hasil, 22 Oktober 2026). Tabel
  itu dulu membaca `pilihan` sebagai satu huruf lalu GALAT
  (`pilihan.toLowerCase is not a function`) pada setiap kandidat yang menjawab
  bagian 2 — skornya benar, halamannya mati. Ditemukan audit psikotes; dikunci
  `uji/psikotes/01-hasil-cfit-disc.spec.ts`. Penampil jawaban CFIT baru wajib
  memakai pembaca ini, bukan membaca `answer.pilihan` sendiri.

Bank soal CFIT sudah dipakai kandidat, jadi `npm run import:cfit` menolak
menimpanya — dan penolakan itu benar, jangan dilonggarkan. Untuk mengisi
`jumlahJawaban` pada definisi yang sudah ada: **`npm run cfit:jumlah-jawaban`**
(`-- --tulis` untuk menyimpan). Ia hanya menyentuh `config`, dan angkanya
dihitung dari kunci yang **sudah** tersimpan di database — jadi ia mustahil
berselisih dengan yang dipakai engine menilai.

#### Empat bagian, masing-masing punya VIDEO instruksi dan waktunya sendiri

| Bagian | Jenis soal | Soal | Pilihan | Waktu |
|---|---|---|---|---|
| 1 | Seri gambar | 1–13 | a–f | 3 menit |
| 2 | Klasifikasi | 14–27 | a–e | 4 menit |
| 3 | Matriks | 28–40 | a–f | 3 menit |
| 4 | Kondisi | 41–50 | a–e | 2,5 menit |
| | | **50** | | **12,5 menit** |

Ditetapkan HRD 21 Agustus 2026. Angkanya di `prisma/data/cfit-bagian.csv`,
**bukan di kode** — lamanya bagian ikut menentukan hasil, jadi ia angka
psikometri. Tabel konversi IQ diturunkan dari pengerjaan dengan waktu ini:
menambah satu menit membuat jumlah benar naik dan IQ ikut naik **tanpa
memunculkan error apa pun**.

**TIDAK ADA PERPINDAHAN OTOMATIS ANTAR BAGIAN.** Sebelum tiap bagian ada layar
instruksi berisi videonya sendiri, dan **selama di layar itu tidak ada waktu yang
berjalan**. Waktu bagian mulai tepat saat kandidat menekan "Mulai bagian ini".
Begitu habis, bagian itu tertutup selamanya dan kandidat dibawa ke layar
instruksi bagian berikutnya — berhenti di situ sampai ia menekan tombolnya lagi.

Rancangan pertama (21 Agu 2026, pagi) memindahkan bagian sendiri pada detik
ke-180, 420, dan 600. Itu masuk akal selagi tidak ada instruksi di antaranya, tapi
begitu tiap bagian punya videonya, perpindahan otomatis berarti video bagian
berikutnya diputar sementara waktunya sudah berjalan. Yang habis adalah waktu
mengerjakan soal, dan kandidat tidak punya cara menghentikannya. **Jangan
mengembalikannya.**

Di dalam bagian yang sedang berjalan kandidat bebas maju, kembali, dan mengubah
jawaban. **Tidak ada tombol kirim** — tes berhenti sendiri setelah bagian terakhir
habis. Tombol kirim hanya akan berarti "buang sisa waktu saya", dan kandidat yang
menekannya karena mengira sudah selesai kehilangan bagian berikutnya.

##### "Lanjut ke bagian berikutnya" untuk KANDIDAT (11 September 2026)

Keputusan HRD, diambil bersama naskah instruksi barunya — naskah itu memang
sudah menjanjikan pilihan ini, dan tanpa tombolnya kandidat akan mencari sesuatu
yang tidak pernah ada.

Sebelumnya tombol itu **hanya ada di simulasi**, dan layarnya menyebut sendiri
"tombol ini hanya ada di latihan". Sekarang kandidat yang sudah selesai memeriksa
jawabannya boleh menutup bagiannya lebih awal.

| | Simulasi rekam video | Kandidat |
|---|---|---|
| Bagian 1–3 | "Lanjut ke bagian N" | **"Lanjut ke bagian N"** |
| Bagian terakhir | "Selesai latihan" | **"Kirim jawaban"** (sejak 14 September 2026) |

**Letaknya: menggantikan "Berikutnya" di soal TERAKHIR bagian** (27 Oktober
2026, permintaan HRD — mockup "Runner psikotes — tombol ringkas"). Dulu
tombolnya berdiri di kotak sendiri di bawah Sebelumnya/Berikutnya pada setiap
soal. Penegasan dua langkahnya tidak berubah, hanya tempatnya (menggantikan
baris tombol selagi terbuka). Yang ingin pindah bagian lebih awal membuka soal
terakhir bagian dulu. Tes A/B/C ikut: satu tombol hijau di layar
(`AksiKirim.tsx` memegang seluruh baris tombol), kotak kuning "belum selesai"
jadi satu baris bertautan, dan petunjuk tes tidak diulang di atas soal 1.

**"Kirim jawaban" di bagian TERAKHIR (14 September 2026, keputusan HRD)** —
membatalkan batas lama "tidak ada tombol pada bagian terakhir, CFIT tidak punya
tombol kirim". Alasan lamanya ("yang menekannya kehilangan bagian berikutnya")
memang tidak berlaku di bagian terakhir: tidak ada bagian sesudahnya, jadi yang
hangus cuma sisa waktu bagian itu. **Hanya di bagian terakhir** — bagian 1–3
tetap "Lanjut", dan tombol kirim di tengah tes tetap tidak boleh ada.

Penegasannya dua langkah seperti "Lanjut" (state yang sama, jadi ikut tertutup
sendiri saat bagian berpindah), menyebut jumlah soal yang belum lengkap, lalu
memanggil route `submit` yang sudah ada (`closeAttempt(..., 'MANUAL')`) — tidak
ada jalan tulis baru. `closedRef` dipasang sebelum mengirim supaya pengiriman
otomatis saat waktu habis tidak ikut berangkat, dan dilepas lagi kalau gagal.

Empat hal yang jangan diubah tanpa membaca ini:

- **Lanjut MENUTUP bagian lalu berhenti di LAYAR VIDEO bagian berikutnya**
  (14 September 2026, keputusan HRD) — lewat `tutup: true` pada badan `POST
  …/bagian/[nomor]`, yang hanya memajukan batas bagian bernomor itu kalau
  masih berjalan, tanpa memulai apa pun. Waktu bagian berikutnya baru berjalan
  saat "Mulai bagian N" ditekan, alur yang sama dengan saat waktunya habis.
  Sebelumnya Lanjut memakai `lanjut: true`, yang langsung membuka bagian
  berikutnya: videonya terlewat dan waktunya sudah berjalan. **Jangan
  kembalikan.** `lanjut: true` masih diterima route, tapi tidak ada tombol yang
  mengirimnya lagi. Simulasi rekam video memakai jalur yang sama.
- **Penutupannya HARUS DIMINTA TEGAS.** Tombol "Mulai bagian ini" di layar
  instruksi **tidak** menutup apa pun, jadi `bolehMulaiBagianCfit()` tetap
  menjaga jalur itu apa adanya: yang melompati bagian lewat panggilan langsung
  ke API tetap ditolak. Kalau penutupannya dibuat tanpa syarat, satu permintaan
  yang menyebut nomor bagian mana pun bisa menghanguskan bagian yang sedang
  berjalan.
- **Aturannya sendiri TIDAK dilonggarkan.** Yang berubah cuma keadaan yang
  dibacanya: bagian sebelumnya benar-benar sudah selesai saat
  `bolehMulaiBagianCfit()` membacanya. Hanya bagian bernomor **lebih kecil** yang
  ditutup — tanpa syarat itu, memuat ulang halaman di tengah bagian akan menutup
  bagian itu sendiri.
- **Penegasannya DUA LANGKAH dan inline**, bukan `window.confirm` — kotak bawaan
  peramban tidak bisa menyebut bagian mana dan berapa soal yang jawabannya belum
  lengkap. Sekali ditekan, sisa waktunya **hangus** dan bagiannya tertutup
  selamanya; yang menekannya sedang dikejar waktu, keadaan tempat salah tekan
  paling mudah terjadi.
- **Yang dihitung "belum lengkap" memakai `terjawab`**, yang sudah berarti
  lengkap. Pada bagian 2 yang meminta dua huruf, soal yang baru terisi satu belum
  jadi jawaban apa pun — menyebutnya beres berarti kandidat menutup bagiannya
  sambil mengira tidak ada yang tertinggal.

Penegasannya **ditutup sendiri kalau bagiannya berpindah** karena waktunya habis:
kotak yang tertinggal menanyakan bagian yang sudah lewat, terpampang di atas
bagian yang baru.

##### Petunjuknya diperbarui (11 September 2026)

Naskah HRD, diganti seluruhnya di `prisma/seed.ts`. Tiga yang berubah:

- **Lamanya tiap bagian tidak lagi disebut satu per satu.** Naskah lama memuat
  daftar "Bagian 1 — 3 menit …", dan itu sebenarnya sudah bertentangan dengan
  keputusan 4 September 2026 ("lamanya tes hanya muncul di layar pengerjaan").
  Sekarang cuma "setiap bagian memiliki waktu pengerjaan yang berbeda-beda".
- **Bagian 2 minta DUA jawaban, dan naskahnya menyebutkannya.** Naskah lama
  menulis "Pilih SATU" untuk semua bagian — padahal seluruh 14 soal bagian 2
  berkunci ganda sejak 2 September 2026, dan **memilih satu huruf dihitung
  salah**. Kandidat yang menurut naskah lama kehilangan seluruh bagian itu.
- **Sisa waktu boleh dipakai memeriksa, atau maju lebih awal** — pasangan dari
  tombol di atas.

Kalimat "jawaban salah tidak mengurangi nilai" **dibuang**, mengikuti naskah HRD.
Pernyataannya sendiri masih benar (tidak ada denda di engine-nya), jadi kalau
suatu hari dikembalikan ia tidak perlu diperiksa ulang.

**`update: {}` pada upsert CFIT diganti `update: { instructions }`.** Sebelumnya
menjalankan `npm run db:seed` lagi TIDAK memperbarui petunjuknya — naskah baru
cuma sampai ke pemasangan yang databasenya masih kosong, tanpa satu pun error.
Pola yang sama sudah dipakai DISC/Belbin/PAPI.

**`CFIT_CONTOH` ikut disamakan.** Importernya memang menyalin petunjuk dari CFIT
asli, tapi `npm run import:cfit-contoh` menolak jalan begitu soal contohnya sudah
dirujuk `raw_responses` dari sesi simulasi — dan penolakan itu benar. Yang
disamakan cukup kolom `instructions`-nya. **Wajib sama**, karena layar simulasi
dipakai HRD merekam video instruksi yang ditonton setiap kandidat: naskah yang
berbeda di sana berarti videonya menerangkan aturan yang tidak pernah dibaca
kandidat.

##### Waktu tiap bagian dicatat server: tabel `attempt_sections`

Karena jeda antar bagian ditentukan kandidatnya sendiri, batas tiap bagian
**tidak bisa** dihitung dari `TestAttempt.startedAt`. Ia dicatat saat tombol
Mulai ditekan: satu baris per bagian, berisi lamanya (DISALIN, bukan dibaca ulang
dari config saat dinilai — alasannya sama seperti `TestAttempt.durationSeconds`)
dan `deadline_at`.

**`UNIQUE (test_attempt_id, bagian)` yang membuat "mulai bagian" idempoten.**
Menekan tombolnya dua kali atau memuat ulang halaman tidak memberi waktu baru,
dan yang menjaganya database — bukan pemeriksaan di aplikasi yang dua permintaan
bersamaan bisa sama-sama lolos. Route-nya menangani P2002 dengan mengembalikan
baris yang sudah ada, bukan dengan mengulang penulisan.

Ini **satu-satunya tempat skema berubah karena satu jenis test**, dan pernyataan
lama "menambah jenis tes tidak mengubah tabel database" sekarang punya satu
pengecualian. Yang berubah bukan bentuk soal atau skornya, melainkan bentuk
**waktunya** — dan waktu memang dipegang server, bukan browser.

Tiga aturan yang dijaga `POST …/attempt/[attemptId]/bagian/[nomor]`, semuanya di
`bolehMulaiBagianCfit()` dan diuji `verify:cfit`:

- **Bagian yang sudah pernah dimulai tidak bisa dimulai lagi.** Kalau boleh,
  memuat ulang halaman mengembalikan seluruh waktunya.
- **Tidak bisa melompati bagian.** Urutannya bagian dari tesnya.
- **Tidak bisa memulai selagi ada yang berjalan.** Dua bagian terbuka bersamaan
  di dua tab berarti satu waktu dipakai mengerjakan dua-duanya.

Route jawaban menolak dua keadaan, dengan kode yang berbeda supaya bisa
dibedakan saat menelusuri: `BAGIAN_BELUM_MULAI` dan `BAGIAN_LEWAT`. Yang pertama
berarti ada yang menjawab soal bagian yang belum dibuka — itu bukan kelambatan
jaringan, itu seseorang menemukan cara melihat soalnya lebih dulu.

Kenapa penjagaan ini tidak ada di tes lain: skor DISC/Belbin/PAPI ipsatif, jadi
waktu berlebih tidak membuat siapa pun "lebih baik" dari orang lain. IQ CFIT
justru dibuat untuk dibandingkan, dan waktu tambahan langsung menaikkan angkanya.

##### `durationSeconds` di CFIT adalah batas luar, BUKAN lamanya tes

45 menit, jauh di atas 12,5 menit waktu mengerjakan. Selisihnya untuk menonton
video beserta jeda menyiapkan diri — tidak dihitung waktu bagian, tapi tetap
memakan umur attempt. Kalau terlampaui, attempt ditutup server di tengah tes, dan
itu tidak bisa diulang.

Batas ini juga **satu-satunya yang membatasi berapa lama kandidat boleh berhenti
di layar instruksi**. Pada tes yang diawasi, yang mengaturnya pengawas; di sini
tidak ada pengawas. Kalau videonya ternyata panjang, **naikkan `durationSeconds`**
— jangan mengurangi lamanya bagian. Importer memperingatkan kalau angkanya kurang
dari dua kali waktu mengerjakan.

##### Video instruksi lewat YouTube lebih dulu (21 September 2026)

Keputusan HRD, setelah dihitung untuk **500 kandidat sebulan**: satu kandidat
CFIT + Kraepelin menonton enam video (±150–350 MB), sedangkan paket gratis
Supabase menanggung ±10 GB kiriman sebulan — habis sebelum kandidat ke-60. Yang
membuatnya genting: video dan **database** satu proyek, jadi proyek yang
dibatasi karena video ikut menghentikan penyimpanan jawaban kandidat.

**Tautannya di DATABASE sejak Tahap H4 (20 Oktober 2026)** — tabel
`video_youtube`, satu baris per kunci di daftar bawah, disunting admin di
**Psikotes → Video instruksi** dan berlaku tanpa deploy. Pembacanya
`bacaTautanVideo()` di `src/lib/video-tautan.ts`, yang **tidak pernah
melempar**: gagal membaca (migrasi belum jalan, database tersendat) = semua
kosong, jadi halaman tes jatuh ke berkas Supabase lalu tanpa video, bukan mati.
Aturannya tetap `src/lib/video-youtube.ts` (murni, `npm run cek:video`), diputar
`src/app/_ui/PemutarVideo.tsx`. Berkas lama `prisma/data/video-youtube.json`
**dibuang** setelah isinya (keenamnya kosong) dipindah lewat migrasi
`20261025120000_psikotes_pengaturan` — dua sumber untuk satu tautan pasti
berselisih. Urutannya **YouTube → berkas Supabase → tanpa video**: jalur
Supabase di bawah TETAP ada, dan Supabase hanya ditanya kalau tautan
YouTube-nya kosong.

Empat hal yang jangan diubah tanpa membaca ini:

- **`referrerPolicy="strict-origin"` pada iframe WAJIB.** Aplikasi berkebijakan
  `no-referrer`, dan YouTube menolak sematan tanpa perujuk ("Error 153") —
  sudah diuji. `strict-origin` hanya mengirim nama domain; alamat halaman
  kandidat (yang memuat tanda tangan sesi) tetap tidak terkirim.
- **`youtube-nocookie.com` + `rel=0`**, dan videonya di **channel khusus
  rekrutmen** berstatus "Tidak publik" — saran video di akhir jadi hanya video
  milik sendiri.
- **Tautan yang tidak terbaca ditolak, bukan ditebak** — `periksaTautanVideo()`,
  satu pemeriksa untuk layar dan route admin; satu isian ditolak = tidak ada yang
  disimpan. Tautan Drive ditolak dengan sengaja (dan alasannya disebut): Drive
  memblokir video yang sering diputar dan kadang meminta login.
- **Video CFIT harus memakai soal contoh** (rekaman mode rekam video), bukan
  bank soal asli — siapa pun yang memegang tautan "Tidak publik" bisa
  menontonnya.

Ongkos yang diterima: data teknis peserta (IP, jenis perangkat) sampai ke
Google saat video diputar — menyimpang dari "halaman kandidat tidak memanggil
server luar", dan itu ditukar dengan kuota.

##### Video instruksi di Supabase Storage (14 September 2026)

**Menggantikan cara lama di bawah** (berkas di `prisma/data/cfit-video/` yang
dibaca utuh lalu dikirim route). Videonya sampai ±60 MB: function Vercel
membatasi satu kiriman sekitar 4,5 MB, dan berkas sebesar itu di repo membuat
paket function melewati batas ukurannya.

Enam video, bucket **privat** `video-instruksi`, **nama berkas tetap**:

| Berkas | Tampil di |
|---|---|
| `cfit/pembuka.mp4` | halaman petunjuk CFIT, sebelum "Mulai tes sekarang" |
| `cfit/bagian-1.mp4` … `bagian-4.mp4` | layar instruksi tiap bagian CFIT |
| `kraepelin/petunjuk.mp4` | halaman petunjuk Kraepelin kotak, sebelum "Mulai" |

HRD mengunggah lewat dashboard Supabase — tanpa importer, kolom database, atau
config. Aturannya `src/lib/video-instruksi.ts` (murni, `npm run cek:video`);
penghubungnya `src/lib/video-storage.ts` (server saja, REST lewat `fetch`, tanpa
pustaka Supabase). Env `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, **tidak**
divalidasi saat boot (`readVideoEnv()`).

Enam hal yang jangan diubah tanpa membaca ini:

- **Route video MENGARAHKAN (307) ke tautan tertanda Supabase** yang berlaku
  3 jam, dibuat baru tiap diminta. Tidak ada byte video yang lewat Vercel. Yang
  ditaruh di `<video src>` tetap alamat route aplikasi — tautan tertanda yang
  ditulis langsung ke halaman bisa diteruskan tanpa token.
- **Kunci dari URL dicocokkan ke daftar tertutup**, dan video hanya untuk test
  pemiliknya (CFIT / Kraepelin **kotak** — bercabang pada metode scoring).
- **Video hanya dipasang kalau berkasnya sudah ada** (`videoTersedia()`, satu
  daftar per folder). `<video>` yang menunjuk berkas kosong tampil sebagai kotak
  hitam yang tidak bisa diputar.
- **Kegagalan apa pun = tanpa video, bukan error** — env kosong, bucket belum
  dibuat, Supabase lambat (batas tunggu 5 detik). Halaman tes tetap terbuka.
- **`SUPABASE_SERVICE_ROLE_KEY` hanya dibaca server** dan tidak boleh diberi
  awalan `NEXT_PUBLIC_`; ia membuka seluruh penyimpanan proyek.
- **Alamat halaman kandidat tidak terkirim ke Supabase**: `Referrer-Policy:
  no-referrer` sudah dipasang untuk seluruh aplikasi. Supabase juga penyedia
  database yang sudah dipakai — bukan pihak ketiga baru seperti YouTube.

Menonton video pembuka **tidak memakan waktu tes** (waktunya baru berjalan saat
"Mulai" ditekan), begitu pula video bagian CFIT.

Kolom `video` di `cfit-bagian.csv` beserta `cfit-video.ts` **tidak dibaca lagi
oleh layar maupun route**; importer masih memeriksanya, jadi biarkan kosong.

*Catatan lama, tidak berlaku lagi untuk penyajian:*

Kolom `video` di `cfit-bagian.csv`, berkasnya di `prisma/data/cfit-video/`.
**Sekarang masih kosong** — videonya belum ada, dan layar instruksinya tetap
muncul serta tetap menunggu tombol Mulai, hanya tanpa videonya.

Alasan tidak menanam dari YouTube sama seperti font Montserrat yang berkasnya
ikut terbit alih-alih dimuat dari Google: halaman kandidat tidak melakukan satu
pun permintaan ke server luar. Video yang ditanam dari YouTube berarti setiap
pelamar dikirim ke Google beserta alamat halaman tesnya — dan alamat itu memuat
tanda tangan sesinya. Kalau HRD lebih suka YouTube, **bicarakan dulu**; yang
ditukar adalah privasi pelamar dengan kemudahan mengunggah.

Route videonya mencocokkan nama berkas ke daftar di **config test itu**, bukan
sekadar memeriksa bentuk namanya. Tanpa itu, apa pun yang berakhiran `.mp4` di
folder itu bisa diminta siapa saja yang punya satu token sah.

Berkasnya dibaca seluruhnya ke memori, **tanpa dukungan `Range`** — jadi peramban
tidak bisa melompat ke tengah video dan berkasnya harus kecil. Itu batasan yang
dipilih sadar. Kalau videonya nanti besar, yang benar bukan menambal fungsinya
melainkan memindahkannya ke penyimpanan yang memang melayani video.

Hal lain yang perlu diingat:

- **Runner mengukur selisih jam browser terhadap jam server** tiap 15 detik, dari
  `serverNow` pada route `/time`. Batas bagian datang sebagai waktu MUTLAK, jadi
  menghitung sisanya dengan jam browser apa adanya akan salah sebanyak selisih
  kedua jam itu — kandidat yang jamnya mundur lima menit melihat sisa waktu lima
  menit lebih banyak, lalu kehilangan jawabannya di server.
- **Melanjutkan setelah putus memakai jam server.** Batasnya sudah tercatat sejak
  tombol Mulai ditekan, jadi menutup browser bukan cara mendapat waktu tambahan
  — dan bagian yang belum dimulai tetap menampilkan layar instruksinya.
- **Kelonggaran 10 detik** di server (`KELONGGARAN_BAGIAN_DETIK`), hanya untuk
  batas ATAS. Batas bawah tidak perlu diperiksa: barisnya baru ada setelah
  bagiannya dimulai, jadi "terlalu awal" tidak mungkin.
- **Sisa waktu bagian TIDAK DITAMPILKAN lagi** (14 September 2026, keputusan
  HRD — sebelumnya ditampilkan beserta bilah kemajuannya). Batasnya tetap
  dijaga server; lihat "Jam hitungan mundur ikut DIBUANG".
- **"🔍 Perbesar gambar"** (21 September 2026, masukan uji coba): gambar yang
  SAMA dibuka memenuhi layar, 100–300% lebar layar (200% di ponsel). Waktu
  bagian tetap berjalan. Soal bagian 2 di ponsel cuma ±56 piksel tingginya;
  ketajamannya sendiri menunggu pindaian ulang dari HRD (berkasnya 740 piksel)
  — sejak Tahap H6 penggantinya diunggah admin di Psikotes → Tes → Bank soal.
- **Penegasan Lanjut/Kirim menyebut NOMOR soal yang belum lengkap**
  (21 September 2026), dipisah "baru terisi 1 dari 2 huruf" dan "belum
  dijawab", dan tiap nomor membuka soalnya. Hanya di penegasan — HRD menetapkan
  tidak ada instruksi di layar soal, dan kalimat "pilih 2 huruf" di sana sudah
  dibuang 14 September. Jangan memindahkannya ke layar soal tanpa menanyakan.
- **Runner menolak berjalan kalau config tidak punya daftar bagian.** Ia tidak
  punya angka bawaan: waktu yang dikarang program menghasilkan IQ yang tidak sah.
- **Nomor pada gambar berbeda dari nomor global.** Lembar CFIT menomori ulang
  soalnya tiap bagian, jadi soal ke-15 bertulis "2". Karena runner hanya
  menampilkan soal bagian yang berjalan, yang dipakai di layar adalah nomor dalam
  bagiannya — dan itu memang angka yang sama dengan yang tercetak di gambarnya.

#### Kedua ujung tabel IQ berupa BATAS, bukan angka

| Jumlah benar | Hasil |
|---|---|
| 0–6 | **di bawah IQ 55** |
| 7–49 | angka, 55 sampai 183 |
| 50 | **di atas IQ 183** |

Begitulah HRD menyatakannya (21 Agustus 2026), dan angka persisnya tidak
diberikan. Baris batas **tidak menyimpan angka** (`normedScore = null`); yang
tersimpan labelnya, dan engine mengembalikannya sebagai `iqTeks` dengan
`iqBerupaBatas = true`.

Kalau batas ditulis sebagai angka, "di bawah 55" tersimpan sebagai 55 dan akan
ikut terhitung begitu ada yang merata-ratakan IQ sekelompok kandidat — tanpa ada
yang menyadarinya. Karena itu `resolveScale()` di kontrak norma sekarang
mengembalikan `label` juga: ada baris norma yang bicara tanpa memberi angka.
Engine lain mengabaikan kolom itu dan menyusun labelnya sendiri.

**Tiga keadaan, dan ketiganya berbeda arti** — jangan disatukan:

```
iq = 100, iqTeks "IQ 100"           angka dari tabel
iq = null, iqTeks "di bawah IQ 55"  tabelnya bicara, tapi berupa batas
iq = null, iqTeks null              tabelnya tidak punya baris sama sekali
```

Yang ketiga semestinya tidak mungkin — importer menolak tabel yang berlubang,
diperiksa angka per angka dari 0 sampai jumlah soal — jadi kalau muncul, normanya
disunting langsung di database.

**Jangan menebak angka untuk mengisi batas.** Kenaikan IQ pada tabel itu tidak
tetap: sebagian besar naik 3–4 poin per jawaban, tetapi 27→28 hanya naik 1
(116 → 117), dan 21→22 naik 4 sementara 22→23 naik 3. Garis lurus yang ditarik
dari ujung-ujungnya berbeda dari tabel aslinya di banyak tempat.

#### Kategori, ambang, dan interpretasi IQ (14 September 2026)

Diberikan HRD — menggantikan catatan lama "batas kategori IQ belum ada".

- **Ambang 90**, ditulis di sebelah angkanya: `80/90`.
- **Delapan kategori** dengan interpretasinya, dari `≥170 Genius / Jenius`
  sampai `<70 Mentally Defective (Sangat Rendah)`, plus empat "Catatan Penting
  untuk Pembaca Hasil (HRD & Leader)". IQ 170 persis masuk **Genius** — naskah
  HRD menulis ">170" dan "140–169", dan celahnya dikonfirmasi 14 September 2026.

**Isinya BERKAS DATA**, `prisma/data/cfit-kategori.json`, dibaca
`src/lib/cfit-kategori.ts` (murni, diuji `npm run cek:hasil`). Menyunting
kalimat atau batasnya tidak menyentuh kode — tapi berlaku sesudah deploy, bukan
lewat importer.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Dihitung SAAT DITAMPILKAN, tidak disimpan di `summary`.** Kategori cuma
  bacaan atas IQ yang sudah ada; menyimpannya menuntut seluruh hasil lama
  dihitung ulang, dan kategori tersimpan yang basi setelah kalimatnya diganti
  tidak memunculkan error.
- **Dipilih lewat BATAS BAWAH saja** (kategori pertama yang terlampaui), bukan
  rentang dua ujung — tidak ada angka yang bisa jatuh di celah.
- **Hasil berupa batas ikut kategori ujungnya**: "di bawah IQ 55" → kategori
  terbawah, "di atas IQ 183" → Genius. Keduanya memang berada di dalam kategori
  itu, jadi tidak ada angka yang dikira-kira. Bunyi batas yang tidak dikenal
  tampil tanpa kategori, bukan ditebak.

Tampil di: kartu hasil CFIT (`CfitProfile` — halaman hasil, jendela Tinjau
hasil, **dan halaman user `/u/`**), ringkasan cetak halaman hasil sesi, dan
baris IQ `ringkasHasil()`.

#### Yang tidak boleh ditambahkan ke perhitungannya

Tidak ada denda untuk jawaban salah, tidak ada bobot per bagian, tidak ada
penyesuaian menurut waktu atau jumlah soal yang tidak terjawab. Itu memang isi
lembar HRD. Soal yang tidak dijawab **bukan** jawaban salah — ia hanya tidak
menambah jumlah benar, dan hanya jumlah benar yang menentukan IQ.

Jumlah benar per bagian **dihitung dan ditampilkan**, tapi tidak ikut menentukan
IQ. Ia bacaan tambahan, dan jumlah soal serta waktunya berbeda tiap bagian — jadi
angkanya tidak bisa dibandingkan antar bagian tanpa memperhatikan penyebutnya.

Soal tanpa kunci **dikeluarkan** dari hitungan beserta peringatan, bukan dianggap
salah — itu cacat data, bukan kesalahan kandidat. Pilihan yang tidak ada pada
soal itu justru dihitung **salah** dan ditandai: di situ soalnya utuh dan
kandidat benar-benar mengirim sesuatu.

### Simulasi psikotes untuk HRD (7 September 2026)

Psikotes → Simulasi (`/hrd/psikotes?tab=simulasi`; dulu `/hrd/simulasi`). HRD menerangkan tes ini kepada kandidat setiap hari,
tapi sebelum halaman ini ada, satu-satunya cara mengetahui bunyinya adalah
**menjadi kandidat sendiri** — menerbitkan link atas nama alamat pribadi lalu
mengerjakannya. Yang dilakukan orang bukan itu; yang dilakukan orang adalah
menebak, lalu menerangkan tesnya dengan kalimat yang tidak pernah ada di layar.

**Sesi SUNGGUHAN, bukan halaman tiruan.** Tombolnya membuat `TestSession`
betulan lalu membukanya di `/t/[token]` — layar kandidat yang sama persis.
**Tidak ada satu baris pun kode pengerjaan kandidat yang ditulis khusus untuk
fitur ini**, dan itu memang syaratnya: layar tiruan pasti menyimpang dari yang
asli suatu hari, dan yang menemukan selisihnya HRD yang terlanjur menerangkannya
keliru.

Yang membedakannya kolom `TestSession.simulasi` (migrasi
`20260907120000_sesi_simulasi`). **Setiap tempat yang membaca sesi sebagai calon
karyawan wajib menyaringnya** — daftar Kandidat, angkanya, dan hitungan "sesi
tanpa lamaran" di Progress rekrutmen. Simulasi yang ikut terhitung membuat angka
rekrutmen salah tanpa satu pun error.

Menghapus simulasi dijaga **dua** syarat: barisnya harus bertanda `simulasi`
**dan** dibuat oleh orang yang menghapusnya. Tanpa yang pertama, satu id yang
salah ketik menghapus sesi kandidat sungguhan beserta hasil tesnya.

#### Simulasi terhapus otomatis 24 jam setelah terakhir dipakai (21 Oktober 2026)

Keputusan HRD: jawaban simulasi tidak boleh tersimpan lama. Simulasi tetap sesi
sungguhan di database (begitulah ia memakai layar kandidat yang asli), tapi
`bersihkanSimulasiLama()` di `simulasi.ts` menghapus sesi simulasi SIAPA PUN
yang jejak terakhirnya (dibuat, dibuka, mulai, jawaban, detak halaman, kirim,
mulai bagian) lebih dari `UMUR_SIMULASI_JAM` = 24 jam lalu — aturannya
`simulasiKedaluwarsa()`, murni, `cek:simulasi`.

- **Dari jejak terakhir, bukan waktu dibuat**: perekaman video yang masih
  dikerjakan (batasnya 30 hari) tidak terhapus di tengah.
- **Tiga pemicu**: halaman Simulasi dibuka, simulasi baru dibuat, dan cron
  harian `/api/cron/simulasi-bersih` (02.00 UTC) sebagai jaring pengaman —
  cron Hobby cuma sekali sehari. Tidak pernah melempar.
- **Satu penghapus**, `hapusSesiSimulasi()`, dipakai tombol Hapus juga:
  `simulasi: true` ada di syarat `deleteMany`-nya sendiri, dan baris kandidat
  pengganti/isian HRD ikut dihapus (relasinya tidak cascade) kalau tidak
  dipakai sesi lain.

#### DUA MODE: sama persis (bawaan) dan rekam video (14 September 2026)

Keputusan HRD. Seluruh penyimpangan di bawah — soal dipotong, CFIT contoh,
waktu mati, aba-aba mati, tombol tambahan — dibuat demi **merekam video
instruksi**, dan layar yang menyimpang tidak bisa dipakai meninjau layar yang
asli. Sekarang HRD memilih:

| | `SAMA_PERSIS` (bawaan) | `REKAM_VIDEO` |
|---|---|---|
| Soal | seluruhnya | dipotong |
| CFIT | soal aslinya | `CFIT_CONTOH` |
| Waktu | berjalan, sama dengan kandidat | tidak berjalan |
| Aba-aba Kraepelin | menyala | mati |
| "Selesai latihan" / "Lanjut ke bagian" (bagian terakhir) | tidak ada | ada |
| Hasil dihitung | **tidak** | **tidak** |

Ditambah pilihan **isi formulir data diri** atau **lewati**. Yang dilewati
memasang baris `Candidate` pengganti ("Simulasi HRD (formulir dilewati)") dan
`PROFILE_COMPLETED` saat sesinya dibuat — lewat `candidateId`, bukan
pengecualian di halaman pembuka, supaya penjaga di jalur kandidat tidak punya
jalan pintas. Barisnya tidak muncul di mana pun: daftar Kandidat dibaca dari
sesi.

**MODENYA TIDAK DISIMPAN SEBAGAI KOLOM**, dan itu disengaja. Ia dibaca dari
`TestAttempt.durationSeconds` lewat `simulasiRekamVideo()` di
`simulasi-soal.ts`: hanya mode rekam video yang memasang
`DURASI_SIMULASI_DETIK` (30 hari), dan batas sepanjang itu memang arti "waktunya
tidak berjalan". Kolom baru menuntut migrasi, dan kode yang terbit sebelum
migrasinya membuat **setiap** pembacaan `test_sessions` gagal — termasuk halaman
kandidat sungguhan. Konstantanya pindah ke `simulasi-soal.ts` karena sekarang ia
juga penanda, dan `sessions.ts` mengekspornya kembali.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Tiga tempat membaca `simulasiRekamVideo()`, bukan `session.simulasi`**:
  halaman tes (pemotongan soal + `tanpaWaktu` ke lima runner), dan route mulai
  bagian CFIT (penutupan bagian + batasnya). Yang tetap membaca `simulasi` apa
  adanya: lewati penilaian (`candidate-session.ts`), pelonggaran `isActive`, dan
  seluruh saringan pelamar — keduanya berlaku di kedua mode.
- **Kandidat tidak mungkin terbaca rekam video**, apa pun batas waktunya: syarat
  pertamanya `simulasi`. `cek:simulasi` menguncinya.
- **Kode yang boleh dipilih diperiksa di layar DAN server**
  (`periksaKodeSimulasi()`): sama persis menolak bank soal contoh, rekam video
  menolak CFIT asli. Keduanya tidak gagal di mana pun kalau lolos — yang pertama
  meninjau soal yang tidak pernah dilihat kandidat, yang kedua merekam bank soal
  sungguhan ke video.

Ongkos mode sama persis yang diterima: HRD yang meninjau CFIT melihat bank soal
aslinya. HRD memang sudah membaca hasilnya; yang dijaga ketat hanya supaya bank
soal itu **tidak terekam** ke video yang ditonton semua kandidat.

Seluruh bagian di bawah ini sekarang berlaku untuk **mode rekam video saja**.

#### DUA penyimpangan dari yang dikerjakan kandidat, dan hanya dua

Ditetapkan HRD 8 September 2026. Aturannya `src/lib/simulasi-soal.ts`,
**murni**, diuji `npm run cek:simulasi`.

| Test | Di simulasi |
|---|---|
| DISC · PAPI · Belbin | **dipotong 5 soal** |
| Kraepelin | **dipotong 20 soal** |
| CFIT | **diganti** bank soal contoh (`CFIT_CONTOH`) |

Angkanya di `BATAS_SOAL`, per KODE test; kode yang tidak ada di sana tidak
dipotong sama sekali.

**Pemotongan menempel pada `simulasi`, bukan pada kodenya.**
`batasiSoalSimulasi(false, …)` mengembalikan daftar yang sama persis — bukan
salinan. Kandidat yang mengerjakan 5 dari 90 blok PAPI menghasilkan profil yang
tampak sah padahal tidak diturunkan dari tesnya, dan tidak ada error yang muncul.

**Kraepelin 20, bukan 5** (8 September 2026 sore): yang diperagakan di sana
bukan bentuk soalnya — kotak angkanya seragam — melainkan RITMENYA (menjawab
dan menekan PINDAH), dan lima soal habis sebelum ritme itu terbentuk.

Catatan lama "Kraepelin sengaja TIDAK dipotong, karena ketiga angkanya saling
mengikat (130 soal · 8 menit · 31 penanda)" **sudah tidak berlaku untuk
simulasi**, dan yang membatalkannya bukan perubahan pikiran melainkan keputusan
sebelumnya di bagian ini: sejak waktunya tidak berjalan dan aba-abanya
dimatikan, tidak ada lagi tempo yang bisa dirasakan dari 130 soal — yang tersisa
cuma seratus tiga puluh kotak yang sama. **Untuk KANDIDAT ketiga angka itu tetap
mengikat penuh**, dan `cek:simulasi` menguncinya dari arah itu.

**Hasilnya TIDAK dihitung sama sekali** — `closeAttempt()` melewati
`recalculateQuietly()` untuk sesi simulasi. Ini penerapan aturan "jangan
mengarang angka psikometri", bukan penghematan: skor ipsatif dari lima blok, dan
IQ dari nol jawaban benar, adalah angka yang **tampak sah** padahal bukan milik
siapa pun. Barisnya tetap dibuat sebagai `PENDING_CALCULATION`, jadi tidak ada
bentuk data baru — ia hanya tidak pernah berisi angka.

Kedua penyimpangan itu **dikatakan di layar sebelum tombolnya ditekan**.
Simulasi ini dipakai menerangkan tes kepada kandidat, dan yang mengira soalnya
sama persis akan menjanjikan "lima soal saja" kepada orang yang sebenarnya akan
menemukan sembilan puluh.

#### WAKTUNYA TIDAK BERJALAN (8 September 2026)

Keputusan HRD. Layar ini dipakai **merekam video instruksi**, dan rekaman yang
terpotong karena tesnya menutup sendiri harus diulang dari awal.

Dikerjakan dengan **memperpanjang batasnya**, bukan dengan mematikan
penjaganya — `DURASI_SIMULASI_DETIK` = 30 hari, dipasang di `createTestSession()`
untuk seluruh attempt sesi simulasi, dan dipakai juga sebagai batas tiap bagian
CFIT di route "mulai bagian". `assertAttemptOpen()` adalah gerbang tunggal setiap
request kandidat; menambah cabang "kecuali simulasi" di sana berarti gerbang itu
punya jalan pintas yang suatu hari kena ke sesi yang bukan simulasi. Batas yang
jauh mencapai hal yang sama tanpa menyentuh satu baris pun aturannya.

Di layar, `tanpaWaktu` diteruskan `page.tsx` ke lima runner. Yang berubah:

| Runner | Yang berubah |
|---|---|
| DISC · PAPI · Belbin | jamnya diganti `PenandaLatihan` |
| Kraepelin kotak | jam + **metronomnya tidak dijalankan sama sekali** + tombol "Selesai latihan" |
| CFIT | jam + bilah kemajuan + tombol **Lanjut ke bagian berikutnya** |

**Aba-aba "pindah" Kraepelin DIMATIKAN di simulasi**, diminta HRD: satu kata
yang diucapkan tiap lima belas detik masuk ke seluruh rekaman videonya.
Dihentikan **di pangkalnya** — effect metronomnya `return` lebih awal — bukan
dengan membisukan suaranya saja: yang kedua menyisakan tes yang tetap menutup
sendiri setelah delapan menit, di tengah perekaman. **Tombol PINDAH sendiri
tetap ada**; yang diperagakan justru cara menekannya di antara deretan angka.

**Dua tombol yang TIDAK ADA di layar kandidat**, dan keduanya menyebutkan itu
sendiri di layar:

- **"Selesai latihan"** pada Kraepelin. Tes yang sungguhan tidak punya tombol
  kirim — ia berhenti sendiri saat waktunya habis. Tanpa tombol ini HRD tidak
  punya cara mengakhiri latihannya selain menutup tab, dan sesi yang
  ditinggalkan begitu tercatat berjalan selama tiga puluh hari.
- **"Lanjut ke bagian N"** pada CFIT. Bagian berpindah karena waktunya habis;
  di simulasi waktunya tidak berjalan, jadi tanpa tombol ini HRD terjebak di
  bagian pertama dan tiga video sisanya tidak bisa direkam.

Yang **tidak** dilonggarkan: bagian yang ditinggalkan tetap **tertutup
selamanya**, dan urutan bagiannya tetap dijaga `bolehMulaiBagianCfit()` apa
adanya. Route "mulai bagian" menutup bagian sebelumnya lebih dulu (memajukan
`deadlineAt` ke sekarang) **lalu** membaca aturannya — jadi aturan itu tidak
disentuh sama sekali, yang berubah cuma keadaan yang dibacanya. Hanya bagian
bernomor LEBIH KECIL yang ditutup; tanpa syarat itu, memuat ulang halaman di
tengah bagian akan menutup bagian itu sendiri.

`AttemptSection.durationSeconds` **tetap lamanya yang sebenarnya**, bukan angka
simulasi: kolom itu menjawab "bagian ini berapa lama", dan jawabannya tidak
berubah hanya karena yang mengerjakan HRD. Yang dipanjangkan `deadlineAt`.

**`KraepelinRunner` (bentuk kolom) sengaja tidak diikutkan** — ia tidak aktif,
dan tempo per kolomnya bentuk yang berbeda sama sekali. Kalau suatu hari bentuk
itu dinyalakan lagi, simulasinya masih akan berjalan dengan jam yang hidup.

#### Bank soal CONTOH CFIT — `CFIT_CONTOH`, tanpa kunci jawaban

Bank soal kedua, `TestDefinition` tersendiri. Sumbernya
`prisma/data/cfit-contoh.csv` (`nomor,bagian,jumlah_opsi`) + gambar di
`prisma/data/cfit-contoh/NN.jpg`, masuk lewat `npm run import:cfit-contoh`.

Kenapa bukan soal aslinya: gunanya layar ini **merekam video instruksi** yang
ditonton setiap kandidat. Merekam layar berisi soal aslinya sama dengan
menerbitkan bank soalnya — dan IQ CFIT satu-satunya angka di aplikasi ini yang
memang dibuat untuk dibandingkan antar orang, jadi bank soal yang terbuka
membuat seluruh angka itu tidak ada artinya.

Enam hal yang jangan diubah tanpa membaca ini:

- **TIDAK ADA KOLOM KUNCI di berkasnya, dan seluruh `weight` = 0.** Soal contoh
  tidak pernah dinilai. Kunci yang ikut ditulis cuma menambah satu tempat lagi
  yang bisa bocor, tanpa satu pun kegunaan.
- **TIDAK tampil di pilihan paket tes Pemetaan lowongan, dan ditolak
  `simpanPaketLowongan()`** (15 September 2026, permintaan HRD). Sebelumnya ia
  ikut tampil sebagai kartu "Tes CFIT · sedang dimatikan" — layar itu memang
  menampilkan tes yang dimatikan, dan namanya sama dengan CFIT asli, jadi HRD
  membacanya sebagai CFIT kedua yang terbengkalai. Barisnya **tidak dihapus**:
  halaman Simulasi (mode rekam video) masih memakainya.
- **`isActive` DIPAKSA `false`, selamanya.** Kalau ia menyala, ia muncul di
  pemilih tes Pemetaan lowongan, lalu kandidat bisa dikirimi tes yang setiap
  jawabannya dihitung salah — tanpa satu pun error. Yang mengizinkannya di
  simulasi bukan `isActive` melainkan `simulasi` pada `createTestSession()`:
  satu-satunya pelonggaran atas aturan "test yang dimatikan benar-benar tidak
  bisa dikirim", dan ia menempel pada tanda sesinya, bukan pada daftar kode
  istimewa.
- **Bagian, lamanya, videonya, dan `jumlahJawaban` DISALIN dari CFIT asli**,
  tidak dibaca ulang dari `cfit-bagian.csv`. Pembaca kedua untuk berkas yang
  sama pasti menyimpang, dan yang menyimpang di sini muncul sebagai HRD yang
  menerangkan tempo yang tidak pernah dialami kandidat. Termasuk **"pilih dua
  huruf" pada bagian klasifikasi** — justru itu yang paling perlu diperagakan.
  Yang dihitung sendiri cuma `jumlahSoal` per bagian.
- **`import:cfit` MENGECUALIKAN `KODE_CONTOH`.** Keduanya memakai `CFIT_IQ`,
  dan importer aslinya mencari lewat metode scoring — tanpa saringan itu, satu
  kali import bisa menimpa soal contoh dengan 50 soal sungguhan beserta
  kuncinya, lalu HRD merekam video instruksi memakai soal aslinya tanpa ada yang
  menyadarinya.
- **Setiap bagian wajib punya minimal satu contoh.** Bagian kosong tampil
  sebagai layar yang waktunya berjalan tanpa ada yang bisa dikerjakan.
- **Jumlah pilihannya diperiksa terhadap lembar aslinya.** Peragaan yang
  pilihannya A–E sementara tes sungguhannya A–F mengajarkan layar yang tidak
  akan ditemui kandidat.

**Gambarnya TIDAK di `public/`**, sama seperti soal aslinya — walau alasannya
berbeda. Di sini bukan supaya tidak bocor (gambarnya memang akan tampil di video
yang ditonton semua orang), melainkan supaya **satu route saja** yang melayani
kedua bank gambar. Dua jalur pengambilan gambar di satu runner pasti menyimpang,
dan yang menyimpang di sini menampilkan soal yang salah. Foldernya dipilih dari
**kode test pada attempt-nya, di server** — tidak pernah dari URL; kalau ia
datang dari luar, satu huruf pada alamatnya cukup untuk meminta soal aslinya
lewat sesi simulasi. Karena di luar `public/`, folder itu disebut pada
`outputFileTracingIncludes` di `next.config.mjs`.

**Namanya SAMA dengan CFIT asli** — `TestDefinition.name` "Tes CFIT" dan nama
samaran "Tes Kerja B" di `nama-tes.ts`. Rekaman video instruksinya ditonton
kandidat, jadi nama yang terbaca di sana harus nama yang nanti dilihat kandidat
juga; nama yang memuat kata "contoh" membuat kandidat mencari layar yang tidak
pernah ada.

Ikutannya: di layar HRD keduanya berbunyi sama persis, jadi **bedanya disebut di
baris keterangan** panel simulasi ("11 soal contoh — bukan soal aslinya"). Tanpa
itu tidak ada satu pun cara membedakan keduanya — dan yang salah pilih merekam
video memakai soal sungguhan.

**CFIT yang asli tidak ditawarkan di halaman simulasi** begitu contohnya ada.
Dua baris CFIT berdampingan berarti HRD memilih salah satunya tanpa cara
mengetahui bedanya — dan yang salah pilih merekam video memakai soal sungguhan.

### Tanggal lamaran dibaca sebagai WIB, bukan zona mesinnya

Tanggal yang diketik HRD dirakit lewat `new Date(y, m, d)` — tengah malam
menurut **zona mesin yang menjalankannya**. Vercel berjam UTC, jadi yang
tersimpan 00.00 UTC, dan itu terbaca **07.00 WIB** di kolom Diterima. Semua
lamaran ketikan jatuh ke jam yang sama persis karena semuanya dirakit dengan
cara yang sama.

Sekarang lewat `kalender.ts` — pasangan `akhirHariWib()` yang sudah ada di
`sesi-buka.ts`. Tanggal yang sama menghasilkan titik waktu yang sama di mana
pun aplikasinya berjalan.

##### Jamnya JAM SIMPAN, bukan 00.00 (7 September 2026)

`bacaTanggal()` memakai **`tanggalWibJamSimpan()`**, bukan `awalHariWib()`.
Tanggalnya tetap yang diketik HRD; jamnya diambil dari jam WIB saat tombol
Simpan ditekan.

Alasan lamanya ("jamnya 00.00 — yang diketik HRD memang cuma TANGGAL, jadi jam
mana pun yang lain terbaca seperti waktu sungguhan yang tidak pernah dikatakan
siapa pun") **sudah tidak berlaku**, dan yang membatalkannya bukan teori
melainkan layar: kolom Diterima berbunyi "00.00" pada setiap lamaran ketikan,
dan tengah malam adalah jam yang mustahil bagi lamaran mana pun — apalagi bagi
semuanya sekaligus. Yang dimaksudkan sebagai "tidak ada jamnya" justru terbaca
sebagai jam sungguhan yang salah. Keputusan HRD, 7 September 2026.

Yang ditukar disebutkan terang-terangan: pada lamaran yang **ditanggali
mundur**, jam yang tersimpan adalah jam pengetikannya, bukan jam kejadiannya.
Itu diterima karena tidak ada angka yang berubah artinya — "diam N hari" dan
lama proses per lowongan dihitung dari TANGGALNYA, dan tanggal itu tetap yang
diketik HRD.

Tiga hal yang jangan diubah tanpa membaca ini:

- **`sekarang` diterima sebagai argumen**, tidak dibaca sendiri dari jam mesin.
  Fungsinya jadi murni dan bisa diuji `npm run cek:masuk`, dan satu impor CSV
  bisa memberikan jam yang sama untuk seluruh barisnya — dua ratus lamaran dalam
  satu penekanan tombol memang satu kejadian, bukan dua ratus.
- **Jamnya dibaca setelah digeser +7 jam**, bukan dari bagian UTC apa adanya.
  Pada pukul 02.00 WIB jam UTC-nya masih hari sebelumnya, dan yang tersimpan
  jadi tanggal yang tidak pernah diketik siapa pun. `cek:masuk` menguncinya.
- **Milidetiknya ikut.** Tanpa itu, menyimpan tepat pukul 07.00.00 WIB
  menghasilkan `00:00:00.000` UTC — penanda yang dipakai `npm run
  rapikan:tanggal` mengenali baris lama yang perlu digeser.

`awalHariWib()` **tetap dipakai** untuk memeriksa isian (`periksaMasukTahap()`):
di sana yang ditanyakan "tanggal ini di masa depan atau tidak", dan yang benar
dibandingkan awal harinya.

##### Jam di layar HRD dikunci ke WIB

Enam penampil di layar HRD dulu mengikuti **zona laptop yang membuka**: kolom
Diterima, daftar duplikat di Input lamaran, riwayat pilihan posisi, login
terakhir di Pengguna, waktu di Dokumen & Form, dan waktu keputusan di halaman
sesi. Semuanya sekarang `timeZone: 'Asia/Jakarta'`, aturan yang sama dengan
`JamSekarang` di bilah atas.

Di kolom Diterima akibatnya bukan cuma jamnya: tanggal lamaran ketikan
tersimpan pukul 00.00 WIB, jadi di komputer yang zonanya belum dibetulkan ia
mundur **satu hari** — dan tidak ada layar yang bisa menerangkan selisihnya.

#### Akibat kedua, dan ini yang lebih tajam

Pemeriksa isian (`periksaMasukTahap()`) memakai jebakan yang sama, dan
akibatnya bukan sekadar tampilan:

```
sekarang       : 3 Sep 19.00 UTC  (= 4 Sep 02.00 WIB)
tengah malam UTC: 4 Sep 00.00 UTC  ->  ditolak "tidak boleh di masa depan"
awalHariWib     : 3 Sep 17.00 UTC  ->  diterima
```

Artinya formulir Input lamaran **menolak tanggal hari ini setiap kali dibuka
antara tengah malam dan pukul tujuh pagi WIB**. Tidak ada yang salah dengan
isiannya; yang salah zonanya, dan pesannya tidak memberi petunjuk apa pun.

`npm run cek:masuk` menguncinya sekarang: pada pukul 02.00 WIB, tanggal hari ini
harus diterima dan besok tetap ditolak.

#### Baris yang terlanjur tersimpan

`npm run rapikan:tanggal` (`-- --tulis` untuk menyimpan). Hanya menyentuh baris
yang jam UTC-nya tepat `00:00:00.000` — penanda pasti tanggal-tanpa-jam yang
dirakit di mesin ber-UTC. Lamaran email membawa jam sungguhan dari pesannya dan
mustahil jatuh persis pada milidetik nol, jadi tidak ikut tersaring.

Pergeserannya tepat −7 jam, dan skripnya **membatalkan diri** kalau ada baris
yang berpindah HARI, bukan cuma jam: yang dibetulkan jamnya, dan hari yang ikut
bergeser membuat penanda "diam N hari" salah satu hari untuk setiap barisnya.

### Tanggal & jam sekarang di bilah atas HRD

`src/app/hrd/_ui/JamSekarang.tsx`, di sebelah nama yang sedang masuk. Hari,
tanggal, dan jam berjalan, berdetak tiap detik.

Gunanya bukan hiasan: hampir semua angka waktu di aplikasi ini WIB sementara
servernya berjam UTC, dan selisih tujuh jam itu sudah beberapa kali muncul
sebagai keluhan yang kelihatan seperti kerusakan lain — "kenapa jamnya 07.00
semua", "kenapa tanggal hari ini ditolak". Jam yang terpampang membuat selisih
semacam itu langsung terlihat.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Kosong dulu, terisi setelah komponennya terpasang di browser.** Jam tidak
  boleh dirender di server: yang tergambar di sana jam saat halamannya disusun,
  dan React mengeluh karena hasil server berbeda dari hasil browser. Ruangnya
  tetap disediakan supaya bilahnya tidak bergeser saat jamnya muncul.
- **Zonanya DIPASANG TEGAS ke WIB**, bukan mengikuti jam laptop yang membuka —
  dan tulisan "WIB" ikut ditampilkan. Jam yang mengikuti zona laptop akan
  berselisih dengan semua angka lain begitu ada satu komputer yang zonanya belum
  dibetulkan, dan yang membacanya tidak punya cara tahu mana yang benar.
- **Detiknya ditampilkan.** Jam yang cuma menampilkan menit terlihat menggantung
  selama satu menit penuh, dan yang melihatnya mengira layarnya berhenti memuat.

### Kolom CV di Progress rekrutmen: nama berkas dipotong

Nama berkas kiriman pelamar **meluber keluar selnya** sampai menimpa kolom
Tindakan — tombolnya jadi tidak bisa ditekan. Sebabnya halus: kepingnya sudah
punya `max-w-full`, tapi pembungkusnya `inline-flex` tanpa lebar yang pasti,
jadi batasnya mengacu ke lebar yang mengikuti isinya sendiri. Ditambah sel tabel
yang bawaannya membiarkan isinya meluber, walau tabelnya `table-fixed`.

Yang berubah: sel diberi `overflow-hidden`, pembungkusnya diberi lebar penuh,
kolom CV menyempit 17% → 14% (selisihnya ke kolom Tindakan), dan ukuran berkas
dilepas dari sel — dengan kolom selebar itu, nama + ukuran menyisakan enam huruf
untuk namanya.

**Nama utuhnya tetap ada tempat membacanya**, dan itu bagian dari perbaikannya,
bukan tambahan: nama yang dipotong tanpa cara membaca sisanya bukan penyempitan
melainkan keterangan yang hilang — satu pelamar bisa mengirim beberapa berkas
yang dua puluh huruf pertamanya sama persis. Tempatnya dua: tooltip di tabel
(nama + ukuran + tindakannya), dan baris **"Berkas terlampir"** di jendela
Rincian lamaran, dibungkus bukan dipotong. Tooltip saja tidak cukup — ia tidak
ada sama sekali di layar sentuh.

### Pesan undangan ditinjau HRD sebelum dikirim

Kotak baru di kaki formulir **Input lamaran → Ketik manual**, muncul hanya pada
tahap Psikotes — hanya di sana ada tautan yang dikirim. Isinya naskah yang
benar-benar akan berangkat, dan HRD boleh menyuntingnya.

Sebelum ini naskahnya disusun aplikasi lalu berangkat **tanpa pernah dilihat
siapa pun**: satu-satunya cara HRD mengetahui bunyinya adalah menjadi kandidat
sendiri, dan surat yang sudah berangkat tidak bisa ditarik kembali.

Aturannya `src/lib/naskah-undangan.ts`, **murni**, diuji `npm run cek:undangan`.

#### Penanda `{{link}}` — dan kenapa harus ada

Tautan tesnya **belum ada** saat naskahnya ditinjau: ia baru diterbitkan server
setelah tombol Simpan ditekan, dan tanda tangannya tidak pernah disimpan sehingga
tidak bisa disusun lebih dulu di browser. Jadi yang disunting HRD adalah naskah
bertanda `{{link}}`, dan server menggantinya tepat sebelum mengirim.

Ikutan yang menguntungkan: pada jalur **email**, tautannya tidak pernah singgah
di layar siapa pun — dan yang singgah di layar lebih mudah bocor.

**Naskah tanpa penanda DITOLAK, bukan ditambal.** Ia undangan tes tanpa satu pun
cara membuka tesnya, dan tidak ada error yang muncul di mana pun: kandidatnya
cuma diam, lalu HRD mengira dia tidak berminat. Menambalnya sendiri — menempelkan
tautan di ekor naskah — sama buruknya, karena HRD mengira ia menghapusnya dengan
sengaja lalu kalimat penutupnya berbunyi ganjil.

Diperiksa di layar **dan** di server (`periksaNaskahPsikotes()` — sejak Tahap H3; dulu `periksaNaskahUndangan()`), dengan fungsi
yang sama.

#### Email & WhatsApp satu bunyi (14 September 2026)

Permintaan HRD, beserta teksnya. Sebelumnya dua naskah yang berbeda jauh — email
formal ("Yth. Bapak/Ibu"), menyebut **daftar nama tes**, dan menulis tanggal
batas sebenarnya; WhatsApp singkat, tanpa nama tes, dengan tenggat "24 jam".

`naskahUndanganTesEmail()` sekarang **memanggil `naskahTesWa()` apa adanya**,
bukan menyalin teksnya. Seluruh pengunci `cek:whatsapp` otomatis ikut menjaga
email, dan `cek:undangan` memeriksa keduanya sama huruf per huruf.

Tiga ikutannya disengaja:

| Yang berubah di email | Kenapa tidak dikembalikan |
|---|---|
| nama asli tes **tidak lagi disebut** | kebocoran yang lama tercatat "belum dibereskan" — layar kandidat menyamarkannya, surat menulisnya |
| tanggal batas diganti **"24 jam"** | arah selisih yang aman: tautannya tetap hidup lebih lama daripada yang disebut |
| **posisinya disebut** | dari `sebutanPosisi()`, sumber yang sama dengan kolom posisi di layar |

Akibatnya `kirimUndanganTest()` menerima `posisi`, **bukan** `berlakuSampai` dan
`namaTest` lagi — ketiga pemanggilnya (`lamaran-aksi.ts`, "Kirim ulang
undangan", "Surat belum terkirim") membaca lowongan sesinya sendiri.

Perihal emailnya **tidak** ikut berubah: WhatsApp memang tidak punya perihal.

#### Empat hal lain yang jangan diubah tanpa membaca ini

- **Naskah bawaannya BUKAN salinan.** Jalur email memakai
  `naskahUndanganTesEmail()` — fungsi yang sama dengan yang dipakai
  `kirimUndanganTest()` di `mailer.ts`; jalur WhatsApp memakai `naskahTesWa()`
  yang sudah ada, hanya dengan penanda sebagai ganti tautannya. Kalau layar
  menyusun naskahnya sendiri, yang ditinjau HRD berbeda dari yang dikirim, dan
  selisihnya baru ketahuan dari kandidat.
- **Suntingan berhenti ditimpa begitu HRD mengetik satu huruf.** Selama belum
  disentuh, naskahnya dihitung ulang tiap kali nama, posisi, atau masa berlakunya
  berubah. Naskah yang berubah sendiri saat orang mengganti kotak lain adalah
  pekerjaan yang hilang tanpa peringatan.
- **Kaki surat "dikirim otomatis oleh sistem" DIBUANG** (7 September 2026,
  permintaan HRD). Suratnya berhenti di "Tim Rekrutmen Infarm".

  Alasan lamanya — "yang membalas ke alamat pengirimnya perlu tahu ia tidak
  sedang membalas orang" — ternyata tidak berlaku di sini, dan sudah lama
  bertentangan dengan surat-suratnya sendiri: `replyTo` diisi alamat sungguhan,
  dan hampir setiap surat justru MENGAJAK membalas ("Apabila tautan tidak dapat
  dibuka, silakan balas email ini"). Kaki surat yang menyatakan sebaliknya
  membuat sebagian orang tidak jadi membalas, lalu kandidat yang tautannya rusak
  diam saja. Konstanta `KAKI_SURAT_OTOMATIS` ikut dihapus.
- **Jalur WhatsApp tidak mengirim naskahnya ke server sama sekali.** Di sana
  aplikasi tidak mengirim apa pun; naskahnya tinggal di browser sampai tombol
  WhatsApp ditekan, lalu tautannya disisipkan di sana. Layar sesudah berhasil
  memakai naskah yang **sudah ditinjau**, bukan menyusunnya ulang — kalau
  disusun ulang, suntingan yang barusan diketik hilang tanpa ada yang
  menyebutkannya.

Naskahnya **tidak disimpan** di mana pun: ia berlaku untuk satu pengiriman saja.
Pustaka template yang bisa dipakai ulang adalah pekerjaan tersendiri — lihat
`docs/rencana-pengembangan.md`.

### Hasil tes dikirim ke USER, tanpa login (4 September 2026)

Jalur otentikasi **KEEMPAT**, sesudah kandidat (`/t/**`), screening & ujian
(`/s/**`), dan HRD. Halamannya `/u/[token]`, di luar `middleware.ts`.

Yang dijawab: user departemen pengguna tidak punya akun dashboard, jadi hasil
tes selama ini disampaikan lewat **tangkapan layar** — yang tidak pernah
kedaluwarsa, tidak tercatat siapa membukanya, tinggal di galeri ponsel
selamanya, dan kehilangan peringatan bahwa skor DISC/Belbin/PAPI tidak boleh
dibandingkan antar orang.

#### Bertahap DAN kumulatif — dipenuhi dengan TIDAK membekukan isinya

> **Tidak berlaku lagi untuk PSIKOTES sejak 21 Oktober 2026** — hasil psikotes
> yang dikirim ke user DIBEKUKAN (`hasil_terkirim`), dan /u hanya menampilkan
> yang benar-benar dikirim. Prescreening dan ujian tulis tetap dibaca terkini.
> Lihat "Paket tes, lowongan ditutup, hasil beku — keputusan HRD 21 Oktober 2026".

Hasil dikirim per tahap: psikotes lebih dulu, ujian tulis menyusul. Kiriman
kedua **ikut memuat yang pertama**.

Aturan itu dipenuhi bukan dengan menjahit isi tiap kiriman, melainkan dengan
**membaca hasil terkini setiap kali halamannya dibuka**. Satu tautan per orang
per kandidat, diterbitkan sekali (`upsert` pada pasangan sesi+user), dikirim
berkali-kali; kiriman kedua cuma surat pemberitahuan yang berbunyi "ada hasil
tambahan".

**Menyimpang dari `ScreeningSubmission`, dan menyimpangnya beralasan.** Yang
dibekukan di sana **pertanyaan** — supaya jawaban dua pelamar bisa disandingkan.
Di sini yang ditampilkan **hasil**, dan hasil harus terbaca sebagaimana adanya
sekarang. Kalau dibekukan, "kumulatif" harus disusun tangan dan tiap pengiriman
jadi tautan baru yang mematikan yang lama — user yang membuka surat pertama
menemukan halaman mati tepat saat ia hendak membacanya.

Bisa begitu karena tanda tangannya HMAC atas `tokenId` yang tersimpan, jadi
server bisa menyusunnya ulang (`rebuildResultLink`). Bedanya dari undangan tes,
yang tanda tangannya memang tidak pernah disimpan — di sana "kirim ulang" berarti
menerbitkan link baru.

#### Penerimanya DIPILIH dari daftar, tidak diketik

Tabel baru `position_users`: nama, email, jabatan, melekat pada **lowongan**.
Dikelola di Pengaturan lowongan → Rincian lowongan (sejak Tahap H2, beserta "ikut interview" dan "terima hasil" — lihat bagiannya).

Melekat pada lowongan, bukan kandidat: yang menentukan siapa user-nya adalah
posisi yang dilamar. Kalau alamatnya diketik tiap kali hasil dikirim, ia diketik
puluhan kali untuk satu lowongan — dan alamat yang diketik berulang kali cepat
atau lambat salah ketik. Yang berangkat ke alamat yang salah di sini bukan
undangan melainkan **hasil psikometri seseorang**, dan tidak bisa ditarik
kembali.

Satu orang **satu baris per lowongan** (`@@unique([positionId, email])`). Alamat
kembar berarti dua tautan untuk orang yang sama, dan salah satunya pasti ada yang
lupa dibuka. Yang sudah ada tapi nonaktif **dihidupkan lagi**, bukan dibuatkan
baris kedua — tautan yang sudah terbit menunjuk baris itu.

**Dinonaktifkan, tidak dihapus** (`onDelete: Restrict` dari `result_links`).
Pertanyaan "waktu itu dikirim ke siapa" datang berbulan-bulan kemudian.

#### Enam hal yang jangan diubah tanpa membaca ini

- ~~**Form kandidat TIDAK ikut**~~ — **dibalik 27 November 2026 (keputusan
  pemilik):** SELURUH formulir data diri yang sudah dikirim kandidat tampil di
  tab "Formulir data diri" untuk SETIAP pemegang tautan /u (penilai & penerima
  hasil), tanpa izin bagian, dibaca terkini. Saringannya tetap di **kueri**:
  `FORMULIR_UNTUK_USER` di `u/[token]/page.tsx` tidak memuat keputusan/catatan
  HRD, peninjau, penerbit, tujuan kiriman, IP, maupun kunci (`cek:screening`
  menguncinya), dan `TampilanDataDiri` dipakai TANPA `pakaiNomor`/`pakaiNama`.
  Akibat yang diterima: tautan tanpa login yang bocor membawa data pribadi itu.
- **`IsiJawabanScreening` milik HRD TIDAK dipakai di halaman user**, walau
  tampilannya mirip. Komponen itu menerima seluruh baris kiriman, dan baris itu
  membawa `hasilTinjauan`, `catatanTinjauan`, serta nama peninjaunya —
  semuanya ikut terserialisasi ke halaman, tidak terlihat di layar tapi terbaca
  oleh siapa pun yang membuka sumbernya. Catatan internal HRD tentang seorang
  pelamar adalah hal terakhir yang boleh sampai ke user.
- **Peringatan ipsatif ada di SURATNYA, tidak lagi di halamannya**
  (4 September 2026 — sebelumnya wajib, dan di atas angkanya). Kalimatnya dari
  `PERINGATAN_IPSATIF` di `hasil-user.ts`, bukan diketik ulang, dan ia menyebut
  pengecualian IQ CFIT. Kenapa tetap di surat: sebagian orang membaca surat lalu
  meneruskannya tanpa pernah membuka tautannya, dan di situ tidak ada HRD yang
  mendampingi. Lihat "Halaman user: sub-tab, tanpa kotak kuning" di bawah.
- **User harus milik lowongan sesi itu**, dijaga di server. Tanpa itu satu
  panggilan langsung ke API bisa mengirimkan hasil psikometri seorang pelamar ke
  manajer departemen yang tidak menangani lowongannya.
- **`lastSentAt` hanya diisi kalau suratnya BENAR-BENAR terkirim.** Kalau gagal,
  kiriman berikutnya harus tetap terbaca sebagai kiriman pertama — bukan
  "ada hasil tambahan" yang mengacu pada surat yang tidak pernah sampai.
- **Membuka tautan tidak mengubah apa pun** selain `firstAccessAt` /
  `lastAccessAt`. Pemindai antivirus membuka setiap tautan di dalam pesan sebelum
  orangnya sempat membaca.

#### Halaman user: sub-tab, tanpa kotak kuning (4 September 2026)

Dua perubahan yang diminta HRD sekaligus, dan keduanya berangkat dari satu
kenyataan yang baru disebutkan: **hasilnya dibacakan bersama HRD**, bukan
ditinggal untuk dibaca sendiri.

##### 1. Tidak ada satu pun kotak kuning di `/u/[token]`

Dua yang dulu ada dibuang: keterangan cara membaca angka ipsatif, dan daftar
peringatan perhitungan tiap test.

Keterangan yang disampaikan orang tidak perlu diulang sebagai kotak peringatan.
Peringatan perhitungan lebih tajam lagi: user **tidak bisa menindaklanjutinya** —
itu pekerjaan HRD — jadi yang tersisa cuma keraguan atas angka yang sedang
diterangkan kepadanya.

**Keduanya tidak hilang dari aplikasi**, dan itu syaratnya:

| Yang dibuang dari `/u/` | Masih terbaca di |
|---|---|
| kalimat ipsatif | **surat** pengantarnya (`mailer.ts`) dan jendela "Tinjau hasil" HRD |
| peringatan perhitungan | jendela tinjauan HRD dan halaman hasil per test |

`PERINGATAN_IPSATIF` **tetap ada** di `hasil-user.ts` beserta seluruh
pemeriksaan `cek:hasil-user` atasnya — yang berubah cuma satu layar yang
berhenti menampilkannya, bukan aturannya. Jangan memasangnya kembali di halaman
user tanpa menanyakan lebih dulu.

**DISC di `/u` (keputusan HRD 22 Oktober 2026, audit psikotes usulan 6 & 7)** —
dua keterangan, bukan peringatan, jadi tidak membantah aturan di atas:

- **Deskripsi kepribadian tampil**, sama dengan layar HRD, dengan pengantar
  `PENGANTAR_DESKRIPSI_DISC_USER` ("Gambaran umum gaya kerja, bukan diagnosis;
  konfirmasi lewat interview."). Sebelumnya `/u` tidak memanggil
  `bacaDeskripsiKepribadian()` sama sekali — bukan keputusan yang tercatat.
- **Line tanpa profil** (pola tanda tanpa rumus) berbunyi
  `DISC_TANPA_PROFIL_USER` ("Pola jawaban ini belum punya profil — perlu
  penilaian psikolog."), bukan "—" kosong. Lewat `ProfilHasil untukUser` →
  `DiscProfileCards tanpaProfil`; layar HRD tetap "—" + peringatan engine.

Keduanya dibaca dari `summary` yang ditampilkan `/u` (salinan beku kalau
tautannya beku) — isi `hasil_terkirim` tidak diubah. Dikunci
`uji/psikotes/01-hasil-cfit-disc.spec.ts`.

##### 2. Isinya dipecah SUB-TAB, bukan satu halaman yang digulir

Satu tab per test, ditambah **Jawaban ujian tulis** kalau ujiannya sudah
dijawab. Daftarnya **diturunkan dari apa yang benar-benar ada** — paket tes
berbeda per lowongan, dan tab yang isinya kosong membuat pembacanya mengira
hasilnya hilang.

Sebabnya sama dengan jendela "Tinjau hasil" HRD: user membuka tautan ini
berkali-kali dan yang dicarinya berbeda tiap kali — sebelum wawancara,
sesudahnya, lalu lagi saat keputusan diambil. Pada bentuk gulungan, membaca
jawaban ujian berarti melewati seluruh grafik psikotes lebih dulu, setiap kali,
untuk setiap kandidat.

Empat hal yang jangan diubah tanpa membaca ini:

- **Isinya dirakit di SERVER**, lalu diserahkan ke `PanelTab` sebagai `isi`.
  Yang pindah ke browser cuma penyimpan tab mana yang terbuka; grafiknya tetap
  digambar server component, jadi tidak ada satu pun data tambahan yang ikut ke
  peramban. Kalau panelnya yang mengambil datanya sendiri, halaman tanpa login
  ini mendapat route API-nya sendiri — dan itu permukaan baru yang tidak ada
  gunanya di sini.
- **Seluruh tab dirender sekaligus, hanya disembunyikan** (`hidden`). Berpindah
  tab jadi seketika, dan gulungan tiap tab tidak ikut terlempar ke atas saat
  orangnya bolak-balik membandingkan dua bacaan.
- **Satu tab tidak menampilkan bilahnya.** Bilah berisi satu tombol yang tidak
  bisa ditekan ke mana-mana cuma mengesankan ada bacaan lain yang tidak ketemu.
- **`BilahTab` yang sama dengan layar HRD**, bukan bilah kedua. Yang ditulis
  ulang suatu hari ada satu yang beda sendiri.

Aturan "bertahap dan kumulatif" tidak berubah: tab ujian tulis muncul sendiri
begitu jawabannya masuk, pada tautan yang sama.

#### Di layar

**Panelnya ada DI DALAM jendela "Tinjau hasil"**, bukan sebagai tombol
tersendiri di baris tabel (permintaan HRD, 4 September 2026 — bentuk pertamanya
memang jendela kedua yang dibuka dari baris).

Sebabnya bukan kerapian: mengirim hasil adalah hal yang diputuskan **sesudah
membacanya**. Tombol di baris tabel menuntut HRD memutuskan sebelum membuka apa
pun — atau membuka jendela tinjauan, menutupnya, lalu mencari tombol yang lain.

Bloknya **berdiri sendiri di atas tombol keputusan**, bukan berjajar sebagai
tombol keempat: mengirim hasil bukan keputusan atas nasib orangnya, dan
menaruhnya berdampingan dengan "Tidak lolos" membuat keduanya terbaca sebagai
pilihan yang setara.

**Tertutup secara bawaan**, dan **tersedia juga saat `bacaSaja`** — berbeda dari
tombol keputusan. Di tahap interview ke belakang hasilnya memang sudah lama
dikirim, tapi user baru bisa ditambahkan sesudahnya, dan tautan yang sama tetap
dipakai. Yang dilarang di tahap itu mengubah nasib orangnya, bukan mengirimkan
bacaan.

Isinya dibaca saat panelnya **dibuka**, bukan saat jendelanya dibuka: sebagian
besar peninjauan hasil tidak berujung pada pengiriman.

Panelnya menyebut **apa yang akan terbaca user** sebelum tombolnya ditekan,
menampilkan keadaan tautan tiap orang, dan mencentang lebih dulu yang **belum
pernah** dikirimi — mengirim ulang boleh tapi harus diminta.

"Terkirim, belum dibuka" ditandai **amber**, bukan hijau: itu pertanda paling
awal bahwa suratnya tidak sampai, dan hijau di situ membuatnya terbaca sebagai
beres.

Pengirimannya **satu per satu, berurutan**, dan yang gagal disebut **namanya** —
aturan yang sama dengan tindakan massal di Progress rekrutmen.

`JenisSurat.HASIL_KE_USER` ditambahkan di **ekor** daftar enum (urutan nilai enum
Postgres menentukan hasil `ORDER BY`), supaya kegagalannya punya tempat di
"Surat belum terkirim". Kirim ulang dari sana memakai **tautan yang sama**.

Aturannya `src/lib/hasil-user.ts`, **murni**, diuji `npm run cek:hasil-user`.
Migrasinya `20260904120000_tautan_hasil_user` — hanya menambah satu nilai enum
dan dua tabel.

#### Kirim untuk BEBERAPA KANDIDAT sekaligus (16 September 2026)

Keputusan HRD, beserta ketiga batasnya sekaligus:

| | |
|---|---|
| Bunyi suratnya | **satu surat per kandidat** — bukan satu surat berisi beberapa kandidat |
| Lingkupnya | **dikunci satu lowongan** |
| Yang sudah dikirimi | **dilewati**, beserta namanya |

Tempatnya tindakan massal **"Kirim hasil ke user…"** di tab **Psikotes**,
memakai saringan kolom Posisi yang sudah ada. Komponennya
`src/app/hrd/_ui/KirimHasilMassal.tsx`. **Panel per-kandidat di dalam jendela
"Tinjau hasil" TETAP ADA dan tidak berubah** — di sanalah pengiriman yang
menuntut pertimbangan dikerjakan.

**Aturannya murni dan SATU**, di `hasil-user.ts`: `satuLowonganSaja()` dan
`rencanaKirimMassal()`, diuji `npm run cek:hasil-user`. Dipakai layar DAN
server — `hasil-user.ts` modul daun tanpa satu pun impor, jadi keduanya
benar-benar membaca kode yang sama, bukan dua salinan yang kebetulan sama.

Tujuh hal yang jangan diubah tanpa membaca ini:

- **Dua catatan di berkas ini sengaja dilewati jalur ini**, dan keduanya sudah
  ditimbang. (1) Tab Psikotes **tidak punya tindakan massal** karena "meninjau
  borongan bukan meninjau" — itu soal **memutuskan nasib orang** tanpa membaca
  hasilnya; mengirim hasil bukan keputusan atas nasib siapa pun, dan keputusan
  lolos/tidak lolos **tetap** tidak punya tombol massal. (2) Panel kirim
  diletakkan di dalam jendela tinjauan karena mengirim diputuskan sesudah
  membaca; jalur massal memang melewati itu, dan **itulah yang ditukar dengan
  kecepatan**.
- **"Dilewati" dihitung dari apakah ada yang BARU**, bukan dari pernah-tidaknya
  dikirim. Kandidat yang dulu dikirimi psikotesnya lalu ujian tulisnya masuk
  kemudian **tetap ikut terkirim**. Kalau dibalik jadi "pernah dikirim =
  lewati", orang itu tidak akan pernah menerima hasil ujiannya — **tanpa satu
  error pun**. `cek:hasil-user` menguncinya.
- **Dihitung per PASANGAN kandidat × user.** Satu kandidat bisa dikirimi ke
  user yang belum menerima apa-apa sambil melewati user yang sudah menerima
  semuanya.
- **`bagianSudahSampai()` SATU-SATUNYA perhitungan** "apa yang sudah sampai ke
  orang itu", dipakai `hasil-link.ts` (menyusun kalimat suratnya) dan jalur
  massal (memutuskan siapa dilewati). Dua perhitungan untuk satu pertanyaan
  pasti menyimpang, dan yang menyimpang muncul sebagai surat "ada hasil
  tambahan" yang tidak membawa tambahan apa pun.
- **Dikunci satu lowongan, lebih ketat daripada "Kirim link tes" massal** yang
  memang membaca paket lowongan masing-masing. Ketatnya beralasan: yang salah
  alamat di sana cuma undangan tes; di sini **hasil psikometri seseorang**, dan
  tidak bisa ditarik kembali. Dijaga di layar **dan** di route ringkasan —
  panggilan langsung ke API tidak melewati tombol mana pun.
- **Tombolnya SELALU muncul walau pilihannya nanti ditolak**, aturan yang sama
  dengan hapus lowongan: penolakannya sendiri yang perlu dibaca. Yang
  mencentang dua lowongan lalu menemukan tombolnya hilang tidak punya cara tahu
  kenapa.
- **Satu permintaan per kandidat, berurutan**, memakai `POST
  …/sessions/[sessionId]/kirim-hasil` **yang sudah ada** — bukan jalan tulis
  baru. Yang baru cuma `POST /api/hrd/hasil-massal`, dan ia **hanya membaca**:
  menyusun ringkasan "siapa dikirimi, siapa dilewati". Route itu ada karena
  jawabannya menuntut perbandingan `lastSentAt` dengan `calculatedAt` —
  keduanya kolom database yang tidak pernah dikirim ke layar.

Batas kirim hosting **bukan penghalang**: 14 kandidat × 3 user = 42 surat,
sekitar 21% jatah satu jam (200). Lihat "Jebakan yang sudah ditemukan".

#### Yang BELUM ada

Form penilaian interview di tautan yang sama — rancangannya di
`docs/rencana-tautan-pewawancara.md`, dan sekarang tinggal menempel pada tautan
ini alih-alih menjadi tautan kelima. Empat pertanyaan HRD di dokumen itu masih
menunggu jawaban.

### Nama test disamarkan di layar kandidat

Ditetapkan HRD 4 September 2026. Kandidat tidak lagi melihat nama aslinya:

| Kode | HRD | Kandidat |
|---|---|---|
| `PAPI` | Tes PAPI Kostick | **Tes A** |
| `DISC` | Tes DISC | **Tes B** |
| `BELBIN` | Tes Belbin Team Roles | **Tes C** |
| `KRAEPELIN_KOTAK` | Tes Kraepelin | **Tes Kerja A** |
| `CFIT` | Tes CFIT | **Tes Kerja B** |

Sebabnya: nama aslinya bisa dicari. "Kunci jawaban PAPI Kostick" dan "cara cepat
Kraepelin" benar-benar beredar, dan kandidat yang menghafalnya menghasilkan
angka yang tidak menggambarkan dirinya — **tanpa satu pun tanda bahwa itu
terjadi**. Yang paling terpengaruh CFIT, karena IQ-nya memang dibuat untuk
dibandingkan antar orang.

Ini **penyamaran, bukan pengamanan**: yang mengenali tesnya dari bentuk soalnya
tetap bisa. Yang dihalangi cuma jalan yang paling mudah, dan itu memang sudah
cukup untuk sebagian besar orang.

Aturannya `src/lib/nama-tes.ts`, **murni**, diuji `npm run cek:profil`.

Empat hal yang jangan diubah tanpa membaca ini:

- **`TestDefinition.name` TIDAK diubah.** Itu nama yang dipakai HRD di seluruh
  layarnya; menggantinya berarti HRD kehilangan cara menyebut tesnya sendiri.
  Yang ditambahkan cuma lapisan tampilan di sisi kandidat.
- **Di kode, bukan di database.** Ini pemetaan tetap dari KODE test — bukan
  angka psikometri, dan bukan sesuatu yang disusun HRD lewat layar. Kalau ia
  kolom di `test_definitions`, mengubahnya menuntut migrasi atau importer, dan
  yang paling mungkin terjadi adalah kolomnya kosong pada satu baris lalu nama
  aslinya bocor tanpa ada yang menyadarinya.
- **Kode yang belum didaftarkan TIDAK jatuh kembali ke nama aslinya** — itu
  justru kebocoran yang hendak dicegah. Gantinya nomor urutnya di dalam sesi
  ("Tes 4"). Test baru **wajib** didaftarkan namanya di `nama-tes.ts`.
- **Dua kode Kraepelin, satu nama samaran.** Keduanya memang bernama sama di
  layar HRD juga, dan hanya satu yang boleh aktif pada satu waktu.

#### Layar HRD menyebut KEDUANYA

`sebutanTesHrd()` menghasilkan "Tes Kraepelin (Tes Kerja A)". Dipakai di
pemilih tes (Pemetaan lowongan, panel pembuatan link, Progress rekrutmen),
Psikotes → Tes, halaman sesi, dan halaman hasil.

Keduanya disebut, bukan salah satu: HRD bekerja dengan nama aslinya, tapi
pertanyaan kandidat datang memakai nama samarannya — "Tes Kerja A saya
bagaimana?" — dan tanpa pemetaan di layar, pertanyaan itu tidak bisa dijawab
tanpa membuka kode.

### Lamanya tes hanya muncul di layar pengerjaan

##### Jam hitungan mundur ikut DIBUANG (14 September 2026)

Keputusan HRD, menuntaskan arah di bawah: **tidak ada satu pun angka waktu di
layar kandidat**, termasuk hitungan mundur di halaman pengerjaan (DISC, PAPI,
Belbin, Kraepelin) serta sisa waktu dan bilah kemajuan tiap bagian CFIT.

**Waktunya sendiri TIDAK berubah.** `deadlineAt` tetap dipasang server,
`assertAttemptOpen()` tetap menutup attempt yang lewat, runner tetap menanyakan
sisa waktu tiap 15 detik dan menutup sendiri saat habis — yang dibuang cuma
elemen tampilannya. Jangan menghapus hitungan `sisa`/`remaining` di runner:
itulah yang memicu pengiriman otomatis.

Kalimat yang menjanjikan jam ("sisa waktunya terlihat di layar pengerjaan")
ikut dibuang dari `StartPanel` dan layar instruksi bagian CFIT — janji atas jam
yang tidak ada membuat kandidat mencarinya sepanjang tes. Yang **tetap**
dikatakan: CARA waktunya berjalan.

Bersamaan dengan itu (permintaan HRD yang sama): "Baca ulang petunjuk" di kaki
Kraepelin dibuang; halaman awal CFIT tidak lagi menampilkan butir catatan di
bawah naskahnya (naskahnya sudah memuat "Ringkasan" yang sama). Petunjuk umum
TERTULIS di layar sebelum bagian pertama CFIT **dibuang** — sempat dikembalikan,
lalu dibuang lagi hari yang sama setelah video instruksinya terpasang (keputusan
akhir HRD). Layar bagian sekarang tempat videonya.

Keputusan HRD 4 September 2026. Angka waktu sekarang **satu tempat saja**:
hitungan mundur di halaman pengerjaannya. *(Sejak 14 September 2026 tempat itu
pun dibuang — lihat di atas.)*

Yang dibuang:

| Layar | Dulu |
|---|---|
| Daftar test di halaman pembuka kandidat | "Durasi 25 menit" per test |
| Layar "Mulai tes sekarang" | kotak **Durasi** |
| Layar instruksi tiap bagian CFIT | "waktu 3 menit", "Hitungan 3 menit baru mulai…" |

Sebelumnya angka itu muncul di tiga layar dengan tiga arti yang berbeda — dan
pada CFIT ia bahkan **bukan lama tesnya** melainkan batas luar 45 menit, sehingga
kandidat mengatur tempo untuk waktu yang tidak pernah ia punya.

**Yang TETAP dikatakan: CARA waktunya berjalan.** Itu aturan main, bukan angka —
waktu mulai saat tombol ditekan, menutup halaman tidak mereset, bagian CFIT yang
habis tertutup selamanya, dan tidak ada tombol kirim. Membuang keterangan itu
membuat kandidat kehilangan hal yang benar-benar perlu diketahuinya sebelum
mulai.

`durasiSebutan` pada `StartPanel` ikut dibuang — ia hanya ada untuk menyebut
angka CFIT yang sekarang tidak disebut sama sekali.

### Formulir data diri kandidat: terisi sendiri, dan perubahannya berakibat

Tiga isian pada `/t/[token]/profile` datang terisi dari apa yang sudah
diketahui aplikasi, dan **ketiganya berbeda perlakuan** — bedanya bukan
kerapian:

| Isian | Terisi dari | Boleh diubah kandidat |
|---|---|---|
| Email | alamat lamarannya (`TestSession.invitedEmail`) | **ya** |
| No. HP / WhatsApp | yang diketik HRD saat menandai lolos CV (`Application.phone`) | **ya** |
| Posisi yang dilamar | pemetaan HRD (`TestSession.position`) | **tidak** |

Email dan nomor milik kandidat: dialah yang paling tahu mana yang benar, dan
yang salah membuat kabar berikutnya tidak pernah sampai. Posisi adalah keputusan
HRD — kandidat yang menggantinya sendiri akan mengerjakan tes satu lowongan
sambil tercatat melamar lowongan lain, dan tidak ada layar yang bisa menerangkan
selisihnya. Ketidaksesuaian di sana diselesaikan orang, dan layar menyuruh
menghubungi tim rekrutmen **sebelum** tesnya dikerjakan.

**Posisi dibaca ulang di SERVER, bukan diterima dari browser.** Layar memang
mengunci kotaknya, tapi layar bukan yang menjaga: apa pun yang dikirim browser
bisa diganti sebelum dikirim. Ketikan kandidat baru dipakai kalau sesinya memang
belum punya lowongan — dan di situ kotaknya memang terbuka, beserta keterangan
bahwa posisinya belum dicatat.

#### Perubahan email/nomor BENAR-BENAR mengubah tujuan

Aturannya `emailKandidat()` dan `nomorKandidat()` di
`src/lib/profil-kandidat.ts`, **murni**, diuji `npm run cek:profil`. Keduanya
satu kalimat: **yang dikatakan kandidat menang atas yang diketik HRD.**

Sebelum 4 September 2026 arahnya terbalik — `invitedEmail ?? candidate.email` —
di keempat tempat yang mengirim surat. Akibatnya kandidat yang membetulkan
alamatnya di formulir tetap tidak pernah menerima surat berikutnya, dan tidak
ada satu layar pun yang menyebutkan kenapa. Lebih buruk lagi, layar HRD sudah
menampilkan `candidate.email` sebagai "Email", jadi **yang terbaca di layar
berbeda dari yang benar-benar dikirimi**.

Empat hal yang jangan diubah tanpa membaca ini:

- **`invitedEmail` TIDAK ditimpa** saat kandidat membetulkannya. Ia mencatat ke
  mana undangan tes dulu dikirim — kejadian sungguhan, dan pertanyaan "kok dia
  tidak pernah menerima linknya" cuma bisa dijawab kalau alamat itu masih ada.
  Yang berubah urutan bacanya, bukan isinya.
- **Tipenya dipecah dua** (`SesiUntukEmail`, `SesiUntukNomor`). Email dan nomor
  tidak berasal dari kolom yang sama, dan menyatukannya memaksa setiap pemanggil
  yang cuma mau mengirim surat ikut memuat daftar lamaran — join yang dibayar
  tanpa satu pun kegunaan.
- **Nomornya juga mengikat**, walau aplikasi tidak pernah mengirim WhatsApp
  sendiri. Nomor yang salah berarti pesan yang berangkat ke orang lain, dan di
  WhatsApp **tidak ada satu pun catatan pengiriman** yang bisa memberi tahu
  bahwa itu terjadi. Kolom nomor di Progress rekrutmen sekarang menampilkan hasil
  `nomorKandidat()`, bukan `Application.phone` apa adanya.
- **Akibatnya DIKATAKAN di layar, sebelum diubah.** Kandidat yang mengetik
  alamat asal-asalan supaya kotaknya terisi perlu tahu ke situlah surat
  penolakan dan undangan interviewnya berangkat.

#### Pendidikan terakhir: dropdown, bukan ketikan bebas

`SD · SMP · SMA/SMK · D1 · D2 · D3 · S1/D4 · S2 · S3 · Lainnya` — daftarnya
dari HRD (4 September 2026) dan **tidak ditambah sendiri**. Yang tidak tercantum
masuk lewat "Lainnya" beserta keterangannya, dan justru itulah gunanya pilihan
terakhir ada. `cek:profil` menguncinya.

**D4 digabung dengan S1, SMK digabung dengan SMA** — itu memang begitu di daftar
HRD, bukan penyederhanaan kami. Keduanya setara jenjangnya, dan memisahkannya
cuma membuat dua baris yang harus dijumlahkan lagi setiap kali ada yang
menghitung pelamar per jenjang.

Sebelumnya kotak isian bebas: "S1", "s1", "Sarjana", dan "Strata 1" jadi empat
nilai berbeda untuk satu hal yang sama, tanpa satu error pun — yang muncul cuma
daftar kandidat yang tidak bisa disaring menurut pendidikannya.

Tiga hal yang dijaga:

- **"Lainnya" WAJIB berketerangan**, aturan yang sama dengan sumber lamaran.
  "Lainnya" tanpa menyebutkan apa tidak lebih berguna daripada tidak diisi.
- **Yang tersimpan TEKSNYA, bukan kuncinya** (`bacaPendidikan()`). Kolomnya
  sudah berisi teks bebas dari kandidat lama, dan menyimpan "LAINNYA" di sebelah
  "S1" membuat kolom itu berisi dua jenis nilai yang tidak bisa dibedakan tanpa
  membaca kolom lain.
- **Diperiksa di layar DAN di server**, dengan fungsi yang sama. Kunci karangan
  yang dikirim lewat panggilan langsung ke API ditolak — nilai yang lolos ke
  database tampil sebagai pendidikan yang tidak ada di daftar mana pun.

Pendidikan tetap **boleh dikosongkan**; yang wajib cuma keterangannya kalau
"Lainnya" yang dipilih.

### Corong rekrutmen: tahap dihitung, tidak disimpan

Perjalanan kandidat — lamaran → tes → interview → penawaran → masuk kerja —
tersebar di beberapa tabel. `tahapRekrutmen()` di `src/lib/tahap.ts` membacanya
jadi satu nilai. Fungsinya **murni** (tanpa database, tanpa env) supaya
`npm run cek:tahap` bisa mengujinya seperti engine scoring.

Tahapnya sengaja **tidak** disimpan sebagai kolom: kolom turunan akan menyimpang
dari sumbernya begitu ada satu jalur yang lupa memperbaruinya, dan penyimpangan
itu tidak menimbulkan error — hanya angka yang salah.

**Ada DUA fungsi, dan bedanya di titik berangkatnya.** `tahapRekrutmen(sesi)`
membaca satu `TestSession`, jadi tahap paling awalnya `BELUM_MULAI` — yang
artinya "link tes sudah dibuat, belum dikerjakan". Seluruh perjalanan sebelum itu
tidak terwakili di sana. `tahapKandidat({ screening, sesi }, sekarang)` yang
menutupnya, dan **sesi selalu menang atas screening**: begitu link tes dibuat,
orangnya sudah lewat dari tahap screening apa pun keadaan tautannya.

Enam tahap sebelum sesi tes (20 Agustus 2026):

| Tahap | Artinya | Yang ditunggu |
|---|---|---|
| `MENUNGGU_PERSETUJUAN` | tautan dikirim, belum dijawab | kandidat |
| `MENUNGGU_TINJAUAN` | kandidat setuju, HRD belum memutuskan | **HRD** |
| `LOLOS_SCREENING` | HRD memutuskan lanjut, link tes belum dibuat | **HRD** |
| `CADANGAN` | ditahan — nilai yang sama dipakai tahap setelah tes | — |
| `GAGAL_SCREENING` | HRD memutuskan tidak lolos | — |
| `SCREENING_KEDALUWARSA` | tautan habis masa berlakunya tanpa dijawab | — |

`SCREENING_KEDALUWARSA` **tidak** ada di rancangan aslinya (yang menyebut tiga
tahap) dan ditambahkan dengan sengaja: tanpa itu, tautan yang mati tanpa dijawab
tetap tampil "menunggu persetujuan" selamanya, dan yang perlu ditindaklanjuti
tenggelam di antara yang memang masih ditunggu.

`tahapMenungguHrd()` memisahkan tahap yang bolanya di tangan HRD dari yang
menunggu kandidat. Bedanya penting karena keduanya sama-sama tampak "belum
selesai": yang menunggu kandidat cukup ditagih, yang menunggu HRD tidak akan
bergerak sampai ada yang membukanya.

Pencatatannya ada di `src/lib/pipeline.ts`. Urutannya dijaga: penawaran hanya
untuk yang lolos interview, masuk kerja hanya untuk yang menerima penawaran.
**Aplikasi tidak mengirim surat apa pun dari tahap-tahap ini** — semuanya
pencatatan atas kejadian di luar sistem.

### Riwayat tahap — catatan WAKTU, bukan sumber tab (M2a, 23 Oktober 2026)

Keputusan HRD 21 Oktober 2026, `docs/keputusan-alur-ui-2026-10.md` bagian 9d:
HRD perlu tahu berapa lama tiap tahap berjalan, dipisah waktu HRD vs waktu
kandidat/jadwal. Tabel `riwayat_tahap` (migrasi `20261102090000_riwayat_tahap`,
hanya menambah, RLS menyala) mencatat satu baris per KEJADIAN yang mengubah tab
atau keadaan baris satu lamaran. Fungsi hitung durasi, jam kerja, agregasi, dan
halaman Kandidat menyusul (M2a butir 4–6, sesi lain) dan membaca SATU bentuk
data ini — kejadian yang jamnya sudah tersimpan di tempat lain (sesi
mulai/selesai, `agreed_at`, `offer_sent_at`) dicatat ulang di sini.

| Kolom | Arti |
|---|---|
| `tahap_asal` / `tahap_tujuan` | kunci `TabLamaran` sebelum / sesudah kejadian, dibaca di transaksi aksinya |
| `keadaan` | kejadiannya — `KEADAAN_RIWAYAT` di `riwayat-aturan.ts` (teks, bukan enum: kejadian baru tanpa migrasi) |
| `terjadi_pada` | `timestamptz` — **berbeda dari kolom lain di repo** (`timestamp(3)` UTC); dibandingkan aman karena zona sesi Supabase UTC |
| `jadwal_pada` | jam yang DIJADWALKAN (interview, hari bergabung) — dasar selang [jadwal] |
| `dicatat_pada` | kapan barisnya ditulis; = jam AWAL transaksi (baris satu transaksi berjam sama) |
| `oleh_id` | kosong untuk kejadian kandidat/sistem. **Nama tampil di satu kejadian, angka per HRD TIDAK** — lihat bawah tabel |
| `sumber` | `'aksi'` (ditulis saat kejadian) · `'perkiraan'` (isi awal dari data lama) |
| `kunci` | unik, hanya untuk isi awal — supaya diulang tidak menggandakan |

**Nama HRD di garis waktu (keputusan pemilik 27 November 2026).** Keputusan 9d
(`docs/keputusan-alur-ui-2026-10.md`) berbunyi "'Siapa' disimpan, tetapi **tidak ada
ANGKA per HRD di layar**" — yang dilarang statistik per orang (jumlah keputusan,
lama kerja, peringkat per HRD), BUKAN nama pelaku satu kejadian. Bacaan lama di
berkas ini ("tidak pernah ditampilkan per HRD") lebih ketat dari keputusannya dan
sudah dicabut. Garis waktu Detail kandidat (`lamaran/[id]/riwayat`) dan rincian
riwayat halaman Kandidat (`pipeline-kandidat.ts`) menulis **"oleh {nama}"** lewat
`tulisOleh()` (`label-riwayat.ts`, nama dari `namaPengguna()`); baris `perkiraan` dan
akun terhapus "oleh HRD". Tanpa pelaku (28 November 2026): tindakan kandidat
(`KEJADIAN_KANDIDAT`: menjawab, mulai, selesai, penawaran_dijawab, mundur) "oleh
kandidat", selebihnya "oleh sistem".
Fungsi durasi, statistik waktu, dan halaman Kandidat **tetap tidak boleh**
mengelompokkan atau menghitung per `oleh_id`. `cek:sesi` menguncinya.

Tujuh hal yang jangan diubah tanpa membaca ini:

- **Tab TIDAK dibaca dari riwayat.** `tahapLamaran()` tetap satu-satunya aturan;
  riwayat cuma "kapan". Baris terakhir yang berselisih dengan tab hitungan
  adalah temuan `cek:konsistensi` §11, bukan petunjuk tab yang benar.
- **SATU penulis**, `src/lib/riwayat-tahap.ts`: `denganRiwayat()` (aksi satu
  sasaran), `bukaRiwayat()` (di transaksi yang sudah ada), `denganRiwayatLowongan()`
  (aksi lowongan), `riwayatDiterima()` (nested create lamaran baru). Pola:
  transaksi bertimeout eksplisit (`TRANSAKSI_RIWAYAT` 20 dtk) → kunci baris
  lamaran `FOR UPDATE` + baca tab sebelum → aksinya → baca tab sesudah → tulis.
  Peta setiap aksi → barisnya: `docs/peta-dampak.md` §8a.
- **Di dalam transaksi itu JANGAN menulis `applications` lewat `prisma`
  global** — barisnya terkunci oleh `tx`, penulisan lewat koneksi lain menunggu
  sampai transaksinya habis waktu. Karena itu fungsi pustaka yang menulis
  (`tandaiLolosCv`, `setHiringDecision`, `tolakSebelumTes`, `tinjauJawaban`,
  `catatKeputusanWa`, `setJadwalInterview`, `createTestSession`,
  `createSesiTanpaTes`, `simpanPaketLowongan`, `simpanPaketScreening`,
  `simpanTemplate`, `gabungPosisi`, …) menerima client transaksi. Yang dipanggil
  TANPA client membuka transaksinya sendiri dan mencatat riwayatnya.
- **Riwayat gagal = aksinya batal** (`RiwayatGagalError`, pesan
  `PESAN_RIWAYAT_GAGAL` untuk HRD; sebab aslinya di log server). Di jalur
  kandidat (start, submit) pesannya umum (`PESAN_GAGAL_KANDIDAT`), tanpa sebab
  teknis. Satu pengecualian: `tandaiLinkBaruSampai()` — suratnya sudah
  berangkat, jadi kegagalan riwayat ditelan (tanda link baru ikut batal) dan
  `cek:konsistensi` menyebut selisihnya. Uji: `npx tsx uji/m2a/gagal-riwayat.ts`.
- **Satu transaksi = satu lamaran** untuk aksi massal: layar memanggil route
  sekali per lamaran (Lolos CV 3 serentak, Tidak lolos berurutan) — tidak ada
  transaksi yang tumbuh bersama jumlah kandidat. **Aksi lowongan** (paket tes,
  mode/form prescreening & ujian, template prescreening WA, gabung, hapus form
  yang dilepas) tidak mengunci baris lamaran: di transaksinya cukup dua kueri
  ringkas (`bacaCorongRingkas`) + paket per lowongan, tab dihitung di MEMORI
  dengan `tahapLamaran()`, lalu satu `createMany` (`pemetaan_berubah`) untuk
  yang berubah. Kotak masuk `NEW` tidak dibaca — tabnya Inbox apa pun paketnya.
  Diukur 23 Oktober 2026 (`uji/m2a/02-massal.spec.ts`, 300 lamaran, dev:staging
  di laptop ke Supabase — `next dev`, lebih lambat dari produksi): Lolos CV massal
  per permintaan median 1,6 dtk / maks 6,8 dtk; ubah paket yang memindahkan 300
  kandidat SATU permintaan 13,4 dtk dan 9,3 dtk; Tidak lolos massal median 2,9 dtk
  / maks 10,6 dtk. Batasnya 60 detik route Vercel.
- **Yang tidak dicatat, dengan sengaja:** perpindahan karena WAKTU (jadwal
  interview lewat → Hasil interview; tautan kedaluwarsa), profil diisi, jawaban
  per soal, bagian CFIT, akses tautan, LIHAT_LINK, simulasi. `cek:konsistensi`
  memaafkan perpindahan karena waktu (`perpindahanKarenaWaktu()`); yang lain
  harus punya baris.
- **Simpan ulang tanpa perubahan** (penawaran disunting gajinya, WA dibuka lagi,
  tenggat yang masih hidup dimajukan) tidak meninggalkan baris
  (`hanyaJikaBerubah`). Tiap transaksi hanya boleh SATU `catat()` biasa, plus
  `diAsal` untuk kejadian yang terjadi sebelumnya di tab asal.

#### Baris `menjawab` ketikan HRD (data lama)

Isian "kandidat menjawab pada" (pop-up Catat keputusan WA) **dibuang 9g**, beserta
`periksaJamMenjawab()` (dihapus 27 November 2026, tidak ada pemanggil). Baris lamanya
(`menjawab` ber-`oleh`) tetap tersimpan dan **disembunyikan** di garis waktu Detail
kandidat, rincian halaman Kandidat, dan ringkasan kandidat. Tanpa jam itu, selang
Lolos CV dihitung "bercampur" (aturan fungsi durasi).

#### Isi awal dari data lama — `npm run riwayat:isi-awal`

Bawaan dry-run (baca saja) + laporan cakupan per tahap dan bagian, dipisah
lamaran sungguhan vs data uji/percobaan (`dataUji()`: nama berawalan
Uji/Contoh, "fiqih trial", `@contoh.test`, lowongan "Posisi untuk TRIAL").
`--tulis` (produksi: `--tulis --produksi`, **hanya setelah disetujui**) menulis
`sumber = 'perkiraan'`, `oleh` kosong, idempoten lewat `kunci`
(`ON CONFLICT DO NOTHING`), dan **hanya kejadian sebelum migrasinya terpasang**
— sesudahnya aksi mencatat sendiri, jadi jam dari kolom sumbernya akan kembar.

- **Hanya jam yang ada.** Tidak ada `lolos_cv` — jam ditandai Lolos CV tidak
  pernah tersimpan (`handled_at` ditimpa hampir setiap aksi; LOLOS_CV tidak
  menulis `review_logs`). Form data diri lama dilewati (artinya berubah sejak
  29 Agustus 2026).
- **`dijadwalkan` dari `review_logs`**: jamnya `created_at` baris log, dikenali
  dari awalan yang ditulis kode — "Mengatur jadwal interview:" / "Mengubah
  jadwal interview:" (tidak pernah berubah sejak `28379d8`) dan "Dipindah
  langsung dari Lolos CV ke interview" (`85c0ce0`). `jadwal_pada` hanya untuk
  log TERAKHIR (= `interview_at` sekarang); jadwal lama tidak diurai dari teks.
- `tahap_asal` dari arti kejadiannya; `tahap_tujuan` hanya kalau pasti.

#### Cara membaca angka waktu (untuk butir 4–6)

Sebuah selang = dua baris riwayat lamaran yang sama. Baris `aksi` dan
`perkiraan` boleh bercampur; `perkiraan` berjam dari kolom aslinya, jadi
urutkan menurut `terjadi_pada`, bukan `dicatat_pada`. Kejadian di Cadangan
(`cadangan` → `batal_cadangan`) bukan waktu tahap mana pun. Link yang diganti
(`link_diganti`) tidak memulai selang baru — dihitung dari `link_terbit`
pertama.

### Lowongan adalah data, bukan ketikan

`positions` menyimpan daftar lowongan; `Application.positionId` dan
`TestSession.positionId` menunjuk ke sana. Ketikan bebas **tetap disimpan** di
`positionApplied` — kalau pemetaannya keliru, itu satu-satunya jejak yang bisa
ditelusuri.

Pencocokannya lewat `slugPosisi()` (`src/lib/posisi.ts`), yang hanya menyamakan
besar-kecil huruf dan spasi berlebih. Perbedaan yang lebih jauh — "Staff IT"
versus "IT Support" — sengaja **tidak** disatukan mesin; itu tombol "Gabungkan"
di Pengaturan lowongan, karena hanya orang yang tahu keduanya sama.

**"Gabungkan" memindahkan SEMUA yang menunjuk lowongan asal** (22 Oktober 2026,
temuan audit 1 / N3) — `gabungPosisi()` di `posisi.ts`, satu transaksi; aturannya
`src/lib/gabung-lowongan.ts` (murni, `cek:lowongan`). Dulu yang dipindah cuma
lamaran & sesi; user peminta ikut terhapus (`Cascade`) atau penghapusannya gagal
mentah (`ResultLink` `Restrict`), baris prescreening kehilangan lowongannya
(`SetNull`), dan template per lowongan terhapus (`Cascade`). Sekarang:

| Yang menunjuk lowongan asal | Nasibnya |
|---|---|
| user peminta, alamat belum ada di tujuan | barisnya dipindah (id tetap — tautan hasil ikut) |
| user peminta, alamat sama (huruf besar-kecil & spasi diabaikan) | digabung ke baris tujuan; izin "ikut interview", "terima …", dan aktif diambil yang **paling luas**; tautan hasilnya pindah ke baris tujuan |
| user yang sama punya tautan hasil kandidat yang sama di KEDUA lowongan | **DITOLAK** beserta nama kandidat & user — satu tautan harus dicabut orang |
| template per lowongan | dipindah; kalau tujuan sudah punya jenis × saluran yang sama, **tujuan menang, asal dibuang** (keputusan HRD) |
| lamaran, sesi, baris prescreening | `positionId` dipindah |
| paket tes, dokumen, SoW, departemen, anggaran | milik **tujuan** yang berlaku; milik asal hilang bersama barisnya |

Pratinjau `PRATINJAU_GABUNG` (admin, baca saja) menyebut semuanya di kotak
penegasan, dan tombol Gabungkan mati sampai pratinjaunya terbaca tanpa halangan.

Pemetaan dicoba **saat lamaran masuk**, bukan menunggu link dibuat. Lamaran yang
ditolak tidak pernah sampai ke pembuatan link, dan kalau pemetaannya menunggu
sampai sana, penyebutnya hilang — jumlah pelamar per lowongan hanya akan
menghitung yang lolos screening.

**Sejak 31 Agustus 2026 pemetaan itu hanya MENCOCOKKAN, tidak lagi membuat
lowongan baru** — lihat bagian di bawah. Yang tidak cocok tinggal sebagai
ketikan, dan lamarannya tampil "belum dipetakan" sampai HRD memilih posisinya.

#### Nama lowongan DIHITUNG, dan lowongan hanya lahir di satu tempat (31 Agustus 2026)

Dua keputusan HRD yang saling mengikat, dan keduanya menutup sumber "lowongan
hantu" — baris di daftar lowongan yang **tidak punya masa buka, tidak punya
jumlah dicari, tidak punya paket tes, dan tidak pernah diputuskan siapa pun**.
Daftar itulah yang dipakai memilih tes, naskah, dan ujian satu kandidat, jadi
barisnya bukan sekadar sampah: ia bisa dipilih orang lalu menghasilkan kandidat
tanpa tes.

##### 1. `pastikanPosisi()` DIBUANG, diganti `cocokkanPosisi()`

Yang lama meng-`upsert`: setiap ketikan yang tidak cocok **membuat baris
lowongan sendiri**. Ada empat pemanggilnya, dan keempatnya berjalan tanpa ada
yang menekan tombol apa pun di halaman Lowongan:

| Jalur | Dulu | Sekarang |
|---|---|---|
| Penarikan email (subjek) | membuat lowongan | **mencocokkan saja** |
| Impor CSV Glints | membuat lowongan | **mencocokkan saja** |
| Ketik manual | membuat lowongan | kotaknya dibuang — HRD memilih |
| Panel pembuatan link | membuat lowongan | **mencocokkan saja** |

**Lowongan baru sekarang HANYA lahir di `POST /api/hrd/lowongan`**, yaitu
formulir "Buka lowongan baru" di halaman Lowongan.

Ketikan pelamarnya **tidak hilang**: ia tetap di `Application.positionApplied`,
dan lamarannya tampil sebagai **belum dipetakan** sampai HRD memilih posisinya —
yang memang sudah ditanyakan saat menandai lolos CV.

Akibat yang diterima terang-terangan: sebagian lamaran email masuk **tanpa
lowongan**, jadi jumlah pelamar per lowongan tidak lagi menghitung mereka sejak
detik pertama. Itu **lebih jujur** daripada sebelumnya — dulu 12 pelamar
terhitung ke lowongan hantu "Data Analyst" sementara lowongan sungguhannya
"Internship Data Analyst" berbunyi 0, dan tidak ada layar yang bisa menerangkan
selisihnya.

##### 2. Nama lowongan disusun dari jenjang + posisi

Kotak "Nama lowongan" dibuang dari formulir. Namanya `namaLowongan(jabatan,
posisi)` di `src/lib/lowongan.ts` — **murni**, diuji `npm run cek:lowongan`.

Sebelumnya tiga kotak untuk dua keterangan: nama bisa berbunyi "Staff IT"
sementara pecahannya "Staff" + "IT Support", dan tidak ada satu pun layar yang
bisa memberi tahu mana yang benar.

**Kolom `name` TETAP tersimpan di database**, dan itu bukan kelalaian: ia kunci
yang dicocokkan dengan ketikan posisi di subjek email lamaran (lewat
`slugPosisi()`). Kalau kolomnya ikut dibuang, tidak ada lagi yang bisa
dicocokkan dan seluruh lamaran email berhenti terpetakan. Yang berubah cuma
asalnya: **berhenti diketik, mulai dihitung.**

Empat hal yang jangan diubah tanpa membaca ini:

- **Jenjang & posisi jadi WAJIB** di formulir pembuatan, dan itu **bukan**
  pelanggaran aturan lama "hanya nama yang wajib". Ini bukan dua isian tambahan,
  melainkan satu isian yang dipecah dua — yang hilang justru kotak ketiga yang
  isinya pengulangan. Masa buka dan jumlah dicari tetap boleh kosong.
- **Jenjang bergaris miring dipendekkan sampai sebelum garisnya.**
  `JENJANG_JABATAN` memuat "Internship / Magang" — dua kata untuk satu hal yang
  sama — dan menyalinnya apa adanya menghasilkan "Internship / Magang Data
  Analyst", nama yang tidak akan ditulis siapa pun di iklan lowongan lalu tidak
  pernah cocok dengan subjek email mana pun. Yang diambil bagian **pertama**,
  bukan yang paling pas: aturan yang bisa ditebak lebih berguna daripada aturan
  yang paling tepat, karena yang menyusun iklannya harus bisa menebak namanya
  tanpa membuka kode.
- **Namanya diperlihatkan sebelum disimpan.** Nama yang disusun program tanpa
  ditampilkan adalah nama yang baru ketahuan keliru setelah dipakai — dan ia
  bukan sekadar tulisan di kartu.
- **Menyunting rincian IKUT MENGGANTI nama dan slug-nya.** Layar mengatakannya
  apa adanya (`namaLama` pada response `RINCI`). Akibatnya nyata: email baru yang
  subjeknya masih menulis nama lama berhenti cocok. Yang **sudah** terhubung
  tidak terpengaruh — hubungannya lewat id, bukan nama. Nama hasil hitungan yang
  bertabrakan dengan lowongan lain **ditolak** dan diarahkan ke "Gabungkan":
  menyatukan dua baris menghapus satu, dan itu terlalu besar untuk terjadi
  sebagai efek samping mengisi kotak jenjang.

`namaLowongan()` mengembalikan **`null`** kalau salah satu bagiannya belum ada,
dan pemanggilnya **mempertahankan nama lama**. Nama separuh ("Staff" saja) lebih
buruk daripada nama lama yang utuh: ia terbaca seperti nama sungguhan, lalu ikut
jadi kunci pencocokan email.

##### 3. `RENAME` dibuang dari route lowongan

Bukan sekadar tidak konsisten — ia **tidak berfungsi**: penyimpanan `RINCI`
berikutnya menghitung ulang namanya dan menimpa apa pun yang diketik, tanpa ada
layar yang menyebutkan kenapa. Tombol "Ganti nama" ikut hilang dari kartu.
Sekarang yang mengganti nama adalah mengganti jenjang atau posisinya, lewat
tombol Rincian.

##### 4. Kolom posisi di Progress rekrutmen: yang tampil PEMETAAN HRD

`sebutanPosisi()` di `src/lib/lowongan.ts`, **murni**, satu fungsi untuk tabel,
jendela tinjauan, dan naskah surat. Empat penyusunan sendiri pasti menyimpang,
dan penyimpangannya muncul sebagai kandidat yang di tabel tertulis "Internship
Data Analyst" sementara surat undangannya menyebut "Data Analyst" — lalu orangnya
bertanya mana yang benar.

| Keadaan | Yang tampil |
|---|---|
| terpetakan, jenjang + posisi lengkap | **Internship Data Analyst** |
| terpetakan, belum dirinci | nama lowongannya apa adanya |
| **belum dipetakan** | ketikan pelamarnya + penanda "belum dipetakan" |
| belum dipetakan, tanpa ketikan | — |

Baris ketiga yang menentukan: ketikan pelamarnya **tidak dikosongkan**, tapi
**ditandai**. Kalau tidak dibedakan, kolom ini kadang berisi keputusan orang dan
kadang berisi tulisan pelamar, tanpa cara membedakan keduanya — dan sejak jalur
email berhenti memetakan sendiri, keadaan ketiga itu jadi biasa, bukan langka.

##### 5. Formulir "Ketik manual": tahap dipilih DI PALING ATAS

Sebelumnya kotak "Masuk di tahap" ada di bawah, dan itu keliru: pilihan itulah
yang menentukan isian mana yang wajib — tanggal masuk proses, posisi, dan dua
kotak pengiriman yang baru muncul saat Psikotes dipilih. HRD mengisi seluruh
formulir dari atas, sampai di bawah memilih tahapnya, lalu tiba-tiba ada bintang
merah yang tadinya tidak ada. **Formulir yang syaratnya berubah setelah diisi
adalah formulir yang harus diulang dari atas.**

Kotak ketikan **"Posisi dilamar" dibuang** dari formulir ini; gantinya dua kotak
pilihan (jenjang → posisi) yang muncul di **ketiga tahap**. Wajib hanya untuk
Psikotes; pada tahap lain boleh kosong dan ditanyakan lagi saat lolos CV.

`positionApplied` **sengaja tidak diisi** pada jalur ketikan. Kolom itu menyimpan
*apa yang ditulis pelamarnya sendiri* — dari subjek email atau kolom posisi CSV.
Di jalur ini tidak ada pelamar yang menulis apa pun; kalau nama lowongan yang
dipilih ikut disalin ke sana, kolomnya berhenti bisa dipakai membedakan "yang
ditulis orangnya" dari "yang dipetakan kami", dan pertanyaan itu justru yang
datang saat pemetaannya dicurigai keliru.

##### Satu dropdown posisi, bukan jenjang + posisi (31 Agustus 2026 sore)

Bentuk dua kotak bersyarat — jenjang menyaring daftar posisi — adalah peninggalan
dari masa nama lowongan masih diketik bebas: penyaringnya ada supaya daftar
posisinya tidak sepanjang seluruh daftar lowongan.

Sejak namanya **dihitung** dari jenjang + posisi, satu barisnya sudah menyebutkan
keduanya sekaligus ("Internship Data Analyst"), jadi kotak penyaringnya cuma
menambah satu ketukan tanpa menambah satu keterangan pun.

Berlaku di **dua layar sekaligus** — formulir Input lamaran dan jendela "Tandai
lolos CV". Dua layar yang memilih hal yang sama dengan dua bentuk berbeda membuat
orang mengira keduanya menunjuk hal yang berbeda.

Tulisannya dari `sebutanLowongan()` di `src/lib/lowongan.ts`, dan urutannya
menurut tulisan itu — yang **sudah mengelompok sendiri menurut jenjang**, karena
jenjangnya ada di depan nama. Tidak perlu `optgroup`, tidak perlu penyaring.

`TANPA_JENJANG` ikut dibuang: tidak ada lagi yang memakainya.

##### Sumber lamaran: DARI MANA, bukan bagaimana masuknya (31 Agustus 2026 sore)

`ApplicationSource` dulu tiga nilai — `EMAIL`, `GLINTS`, `MANUAL` — dan ketiganya
mencampur dua pertanyaan yang berbeda:

```
BAGAIMANA lamarannya masuk ke aplikasi   ditarik / diimpor / diketik
DARI MANA  kandidatnya datang            Glints / LinkedIn / referensi / …
```

Yang dijawab kolom ini sekarang **hanya yang kedua**. Akibat percampuran itu
nyata: seluruh lamaran ketikan tercatat berasal dari tempat yang sama — lewat
`MANUAL`, yang artinya "diketik HRD" — padahal justru merekalah yang paling
beragam asalnya, dan pertanyaan "saluran mana yang layak dibayar" tidak bisa
dijawab sama sekali.

| | Boleh dipilih HRD | Keterangan |
|---|---|---|
| `EMAIL` | **tidak** | ditetapkan mesin saat lamarannya ditarik dari mailbox |
| `REFERENSI` `GLINTS` `JOBSTREET` `PINTARNYA` `LINKEDIN` | ya | — |
| `LAINNYA` | ya | `sourceLain` **wajib** |
| `MANUAL` | **tidak** | nilai lama, tidak ditawarkan lagi |

Aturannya di `src/lib/sumber-lamaran.ts`, **murni**, diuji `npm run cek:masuk`.
Dipakai layar DAN server.

Lima hal yang jangan diubah tanpa membaca ini:

- **`EMAIL` tidak pernah bisa dipilih orang** — dijaga zod di route DAN
  `SUMBER_PILIHAN`. Kalau bocor, lamaran ketikan bisa tercatat "dari email"
  padahal tidak ada satu pun pesan yang pernah ditarik — lalu tombol "buka di
  sumbernya" menunjuk pesan yang tidak ada.
- **`MANUAL` TIDAK dihapus dari enum.** Baris lama masih memakainya, dan
  menghapus nilai enum Postgres menuntut seluruh kolom yang memakainya dibuat
  ulang. Ia cuma berhenti ditawarkan, dan tulisannya di layar mengatakan apa
  adanya: "Diketik manual (lama)".
- **Nilai baru ditaruh di EKOR daftar enum**, bukan disisipkan menurut abjad.
  Urutan nilai enum Postgres menentukan hasil `ORDER BY`; menyisipkan di tengah
  menuntut enum-nya dibuat ulang beserta seluruh kolom yang memakainya. Aturan
  yang sama dengan `ApplicationStatus.LOLOS_CV`.
- **"Lainnya" WAJIB berketerangan** (`periksaSumber()`). "Lainnya" tanpa
  menyebutkan apa tidak lebih berguna daripada tidak diisi sama sekali — dan
  pertanyaan "dari mana sebenarnya orang ini" datang justru saat HRD hendak
  menakar saluran mana yang layak dibayar. Dijaga aplikasi, bukan NOT NULL:
  aturannya bergantung pada isi kolom lain.
- **Keterangannya ditulis di DALAM kurung** (`sebutanSumber()`), bukan
  menggantikan labelnya — "Lainnya — Job fair UGM". Kalau menggantikan, saluran
  karangan HRD berjajar di kolom yang sama dengan nama-nama baku dan tidak ada
  cara membedakan mana yang termasuk daftar resmi.

Tulisan di layar dari `LABEL_SUMBER`, warnanya dari `warnaSumber` di
`LamaranList.tsx` — **dua daftar, tapi hanya satu yang memuat kata-katanya.**
Kalau tulisannya ikut disalin ke peta warna, keduanya pasti berselisih begitu ada
saluran baru, dan yang menyimpang muncul sebagai lencana bertulisan lama di satu
layar saja.

Sumbernya **ditampilkan di jendela "Rincian lamaran"**, bukan sebagai kolom
tabel: pertanyaannya dibaca sesekali sambil menelusuri satu orang, bukan sambil
memindai daftar, dan satu kolom lagi di tabel yang sudah selebar itu justru
mempersempit kolom yang dipakai setiap hari.

Migrasinya `20260831160000_sumber_lamaran` — hanya menambah nilai enum dan satu
kolom, tidak menghapus apa pun.

#### Rincian lowongan (19 Agustus 2026)

> **Sejak Tahap H2 (20 Oktober 2026)** rinciannya diatur di HALAMAN
> `/hrd/pengaturan-lowongan/[id]`, bukan jendela, beserta departemen dan
> anggaran gaji — lihat "Pengaturan lowongan — Tahap H2". Aturan tanggal di
> bawah tetap berlaku.

`positions` juga menyimpan **jenjang jabatan**, **posisi**, **masa buka**,
**jumlah dicari**, dan **paket tes** (`position_tests`). Semuanya boleh kosong —
seluruh baris lama terbentuk sendiri dari ketikan subjek email, dan memecah
"Staff IT" jadi jenjang + posisi hanya bisa dilakukan orang.

`name` dulu **tidak** ikut dirinci — ia jangkar seluruh lamaran lama, dan yang
ditambahkan cuma pecahannya. **Sejak 31 Agustus 2026 arahnya dibalik**: nama
DIHITUNG dari kedua pecahan itu, dan kotak isiannya dibuang. Lihat "Nama lowongan
DIHITUNG" di bawah.

Aturan tanggalnya ada di `src/lib/lowongan.ts`, **murni** (tanpa database, waktu
sekarang selalu diterima sebagai argumen) supaya `npm run cek:lowongan` bisa
mengujinya. Dua hal yang dijaga di sana:

- **Perbandingan tanggal memakai WIB, bukan UTC.** Vercel berjam UTC; lowongan
  yang ditutup "20 Agustus" akan berhenti menerima lamaran pukul 07.00 pagi
  kalau jam UTC dipakai apa adanya. Tanggal tutup **termasuk hari itu sendiri**.
- **Saklar `isActive` menang atas tanggal.** Lowongan yang sengaja ditutup lebih
  awal tidak boleh tampak "dibuka" hanya karena tanggalnya masih berlaku.

Paket tes dirujuk lewat **kode** test (`position_tests.test_code` →
`test_definitions.code`), bukan id — kode tidak pernah berganti sepanjang umur
satu test, jadi rujukannya tidak basi setelah bank soalnya diperbarui.

Sejak 22 Agustus 2026 lowongan juga menyimpan **naskah perjanjian** (`naskah_id`,
satu) dan **paket form screening** (`position_screening_forms`, beberapa, urut).
Keduanya menunjuk baris **akar** di pustaka, bukan versi tertentu — beda dari
paket tes yang menunjuk kode, dan bedanya beralasan: kode tes tidak pernah
berganti, sedangkan judul naskah dikarang orang dan pasti disunting suatu hari.
Aturannya di `src/lib/screening-paket.ts`. Inilah yang menjawab kebutuhan HRD
"lowongan A memakai tes a,b,c dan form a,b,c".

**Sejak 26 Agustus 2026 pemilihannya TIDAK di halaman Lowongan** — lihat
"Pemetaan lowongan" di bawah. Halaman Lowongan tinggal mendaftar lowongannya dan
menampilkan hasil pemetaannya sebagai ringkasan baca-saja.

**Sejak 22 Agustus 2026 paket tes MENGIKAT pada jalur utama.** Tombol "Kirim
link tes" di tab "Siap kirim tes" membacanya dari lowongan orang itu dan **tidak
menanyakannya lagi** — pertanyaan yang muncul seratus kali dengan jawaban yang
sama seratus kali bukan kehati-hatian, karena tiap kemunculannya menambah satu
kemungkinan salah centang yang baru ketahuan setelah kandidat mengerjakan tes
yang keliru. Konsekuensinya diterima terang-terangan: **kalau paket lowongannya
salah, seluruh kandidat lowongan itu menerima tes yang salah**, dan tidak ada
layar yang menanyakan ulang. Karena itu jendela konfirmasinya menyebut isi
paketnya per lowongan sebelum tombolnya ditekan.

Pengecualian tetap ada, hanya tidak dari tab itu: panel pembuatan link di
halaman **Kandidat** masih memperbolehkan memilih tes satu per satu, dan di
situlah kandidat yang memang perlu perlakuan berbeda dilayani. Di API, itu
bedanya `testCodes` yang diisi versus dikosongkan.

Kalimat lama di bawah ini berlaku untuk **paket form screening**, dan untuk
panel Kandidat:

Paket itu **usulan, bukan paksaan**: panel pembuatan link mengisinya lebih dulu
dan menang atas tebakan riwayat, tetapi HRD masih boleh mengubahnya. Kalau
dipaksakan, orang akan membuat lowongan palsu demi menyiasatinya.

### Pustaka naskah & form screening (22 Agustus 2026)

> **20 Oktober 2026:** "naskah ketentuan" berlabel **SoW** di layar, halaman
> kandidat, dan pesan (nama tabel/model/fungsi tetap). SoW dikirim bersama
> **prescreening** di tahap Lolos CV — bukan lagi bersama form kandidat di
> undangan interview — dan dibaca kandidat di AKHIR tautan, sesudah jawabannya.

Naskah perjanjian awal + pertanyaan screening disusun HRD lewat layar
(Pengaturan lowongan → Dokumen; dulu `/hrd/screening`, **Dokumen & Form**), bukan lewat berkas data +
importer. Ini **pengecualian yang disengaja** dari aturan "data psikometri adalah
berkas": HRD mengoperasikan aplikasi ini sepenuhnya lewat UI, dan naskah yang
perlu terminal untuk memperbaruinya tidak akan pernah diperbarui.

**DUA pustaka yang berdiri sendiri, bukan satu form tunggal.** Sebelum 22 Agustus
2026 naskah dan daftar pertanyaan duduk di satu baris `screening_forms` yang sama
dan hanya satu yang `isActive` di seluruh aplikasi. Itu cukup selama semua
lowongan memakai naskah yang sama — dan HRD butuh naskah berbeda per jenjang
jabatan serta pertanyaan kompetensi berbeda per posisi.

| | Tabel | Isinya |
|---|---|---|
| Naskah perjanjian | `agreement_docs` | judul + naskah + tulisan kedua tombol + pesan penutup |
| Form pertanyaan | `screening_forms` | judul + `jenis` + daftar `screening_questions` |
| Ujian tulis | `screening_forms` **yang sama** | dibedakan kolom `ujian` — lihat bagiannya sendiri di bawah |

**Jenis form adalah DATA, bukan enum** (24 Agustus 2026). Dulu
`enum JenisForm { LANJUTAN, KOMPETENSI }`; sekarang tabel
`screening_form_types`, dan HRD menambah jenisnya sendiri lewat layar. Sebabnya
sama dengan alasan pustaka ini ada sejak awal: nilai enum Postgres hanya bisa
ditambah lewat migrasi, artinya tiap jenis baru menuntut orang yang bisa membuka
terminal — dan yang perlu terminal untuk mengubahnya tidak akan pernah diubah.

**Daftarnya sekarang KOSONG** (24 Agustus 2026), dan itu keputusan HRD.
Migrasi memasang tiga jenis bawaan — Screening awal, Pertanyaan lanjutan,
Pertanyaan kompetensi — lalu ketiganya dibuang lewat
`npm run reset:jenis-form -- --hapus`. Alasannya sejalan dengan "pustaka
berangkat kosong": nama dan keterangan ketiganya disusun saat membangun
aplikasi, bukan diambil dari dokumen siapa pun, dan begitu HRD memakai kata yang
berbeda ada dua kosakata untuk satu hal yang hidup berdampingan tanpa ada yang
menyadarinya. Skripnya bisa mengembalikannya (`--pulihkan`) kalau ternyata
dibutuhkan.

Ikutannya: kolom `bawaan` masih ada di skema dan `hapusJenisForm()` masih
menolak baris yang bertanda itu, tapi **sekarang tidak ada satu pun barisnya**.
Alasan lama penolakan itu ("tanpa satu pun baris, form pertama tidak bisa dibuat
sama sekali") ternyata keliru — layar form sudah menangani daftar kosong dengan
mengajak menambah jenis lebih dulu, dan tombol "Buat form" mati sampai ada.
Jangan memasang jenis contoh lagi tanpa diminta.

Sengaja **bukan kolom teks bebas**: "Kompetensi" dan "kompetensi" akan jadi dua
baris yang kelihatan sama di daftar pilihan, dan tidak ada error yang muncul
saat itu terjadi. `slug` yang unik mencegahnya, lewat `slugJenisForm()` —
prinsip yang sama dengan `slugPosisi()` pada daftar lowongan, termasuk batasnya:
yang disamakan cuma besar-kecil huruf dan spasi berlebih. "Kompetensi" versus
"Uji kompetensi" **tidak** disatukan mesin.

Jenis yang **masih dipakai form tidak bisa dihapus** (`onDelete: Restrict`),
dan pesannya menyebut berapa form yang memakainya — yang hilang bersama jenisnya
adalah keterangan untuk apa form itu disusun.

"Pertanyaan utama" tetap **bukan** salah satu jenisnya, dan itu tidak berubah
karena jenisnya sekarang bisa ditambah. Empat isian bakunya melekat pada
kandidat dan lowongan (`ISIAN_BAKU`), selalu ikut pada form **apa pun
jenisnya**; kalau HRD bisa menyusun versinya sendiri, form kehilangan
satu-satunya cara mengenali siapa yang mengisi.

`jenisId` **tidak** dicocokkan ulang ke daftar jenis di zod maupun di
`periksaFormTerbit()` — yang memastikan barisnya ada adalah foreign key-nya
sendiri. Dua daftar jenis di dua tempat pasti menyimpang suatu hari.

**Satu naskah/form = satu KELUARGA baris berversi**, ditandai `akarId`:

- Versi pertama jadi **akar** (`akarId` null); versi berikutnya menunjuk akar itu.
- **Yang ditunjuk lowongan adalah akarnya, bukan versinya.** Kalau menunjuk
  versi, menerbitkan naskah baru tidak akan pernah sampai ke kandidat dan tidak
  ada layar yang menyebutkan kenapa.
- Nomor versi dihitung **per keluarga**. Kalau menyeluruh, naskah Staff melompat
  dari v1 ke v5 hanya karena naskah lain ikut diterbitkan di antaranya.
- `isActive` juga **per keluarga** — bukan satu yang aktif di seluruh aplikasi.
- Sengaja **bukan** tabel "keluarga" tersendiri: tabel yang isinya cuma id akan
  ikut di setiap kueri tanpa menambah satu keterangan pun. Gantinya, akar yang
  masih ditunjuk versi lain **tidak bisa dihapus** (dijaga `screening-store.ts`).

**Lowongan yang menentukan isi tautan satu kandidat**, bukan "form yang aktif":
`positions.naskah_id` (satu naskah) + `position_screening_forms` (beberapa form,
urut). Rinciannya di "Lowongan adalah data" di atas.

**Kandidat menerima SATU tautan** yang memuat naskah + semua formnya berurutan.
Tiga tautan untuk satu orang berarti dua di antaranya pasti ada yang lupa dibuka,
dan yang gugur karena itu bukan orang yang tidak memenuhi syarat.

**Nomor pertanyaan dihitung menyeluruh, bukan per form** — di halaman kandidat,
di server, dan di layar tinjauan HRD. Kalau per form, pesan "pertanyaan 2 belum
dijawab" muncul untuk tiga kotak berbeda di satu halaman dan yang membacanya
tidak punya cara mengetahui yang mana. `pertanyaanTautan()` di
`screening-link.ts` yang meratakannya.

**Paket form yang KOSONG bukan kelalaian.** Empat isian baku selalu ikut, jadi
tautan berisi empat isian saja sudah sah dikirim — dan itu memang bentuk yang
berlaku sebelum pustaka form ada.

**Sejak 28 Agustus 2026 TIDAK ADA LAGI yang menghalangi penerbitan tautan.**
Naskah dulu satu-satunya penghalang, dan sekarang ia opsional — lihat "Naskah
ketentuan OPSIONAL" di bawah. Naskah, form, maupun ujian yang ada di paket tapi
belum punya versi terbit **dilewati**, bukan menghalangi, dan yang dilewati
disebutkan namanya.

**Pustaka berangkat kosong, dan tidak diisi contoh** (keputusan 22 Agustus 2026).
Pertanyaan kompetensi adalah alat penilaian — orang digugurkan berdasarkan
jawabannya. Contoh yang sudah terpasang akan dipakai apa adanya oleh orang yang
menganggapnya sudah disetujui seseorang, dan tidak ada error yang muncul saat itu
terjadi. Aturannya sama dengan angka psikometri: kalau sumbernya belum ada,
biarkan kosong dan katakan kosong.

**Bentuk jawaban `TAUTAN`** untuk portofolio: memeriksa susunan alamatnya saat
dikirim, hanya menerima `http`/`https`, dan melengkapi awalan yang tidak
ditulis (`github.com/x` → `https://github.com/x`). Bukan teks singkat, karena
tautan yang salah ketik baru ketahuan saat HRD mengekliknya dan menemukan halaman
kosong. Selain http/https ditolak, dan itu bukan kehati-hatian berlebihan:
jawabannya ditampilkan sebagai tautan yang bisa diklik di layar yang sudah login.
**Unggah berkas belum ada di aplikasi ini** — lihat A10 di
`docs/rencana-pengembangan.md`.

##### Lima bentuk jawaban tambahan + judul bagian (27 Agustus 2026)

Ditambahkan karena form kandidat Infarm yang sebenarnya — sekitar **130
pertanyaan dalam sebelas bagian** — tidak bisa disusun dengan delapan bentuk
yang ada.

| Bentuk | Untuk | Yang tersimpan |
|---|---|---|
| `RUPIAH` | gaji terakhir | angka bulat, `"15000000"` |
| `RENTANG_RUPIAH` | ekspektasi gaji | `"8000000-12000000"` |
| `EMAIL` | alamat email | teks |
| `TELEPON` | No. HP/WA | teks |
| `JUDUL_BAGIAN` | "A. Data Pribadi" | **tidak ada** |

**Rupiah disimpan sebagai ANGKA BULAT, bukan seperti yang diketik.** Kalau
pemisahnya ikut tersimpan, dua kandidat yang menulis `15.000.000` dan
`15000000` tersimpan berbeda untuk jumlah yang sama, dan membandingkan keduanya
jadi mustahil tanpa menebak. `bacaRupiah()` menerima titik, spasi, dan awalan
`Rp`; ia **tidak menebak singkatan** — `15jt` ditolak, karena yang bisa ditebak
jadi 15.000.000 juga bisa ditebak jadi 15.

**Rentang yang terbalik DITOLAK, bukan ditukar diam-diam.** Kalau ditukar,
kandidat yang keliru mengisi tidak akan pernah tahu jawabannya berubah. Sengaja
juga **bukan dua pertanyaan terpisah**: batas bawah tanpa batas atasnya bukan
jawaban yang bisa dibaca, dan dua pertanyaan bisa dijawab separuh.

**`TELEPON` memakai `bacaNomor()`**, pemeriksa yang sama dengan tombol
WhatsApp — bukan aturan kedua. Karena itu `screening.ts` mengimpor
`whatsapp.ts`; keduanya murni, jadi kemurniannya tidak rusak. Aturan kedua untuk
hal yang sama pasti menyimpang, dan yang menemukan selisihnya kandidat yang
nomornya diterima di satu layar tapi ditolak di layar lain.

**`JUDUL_BAGIAN` bukan pertanyaan.** Tidak menyimpan jawaban, **tidak pernah
wajib**, dan **tidak ikut dinomori**. Ditaruh sebagai nilai `BentukJawaban`,
bukan tabel bagian tersendiri: urutannya sudah dijaga `sequence` yang sama, dan
tabel kedua berarti dua urutan yang harus tetap sepadan — yang menyimpang tidak
memunculkan error.

Tiga hal yang dijaga soal judul bagian:

- **`wajib` dipaksa `false` saat disimpan** (`rapikanDraf`), bukan sekadar
  disembunyikan tombolnya. Judul bertanda wajib yang lolos ke database membuat
  form itu **tidak bisa dikirim siapa pun**, dan yang menemukannya kandidat.
- **`periksaIsianKandidat()` mengabaikan `wajib` pada judul** dengan sengaja,
  sebagai lapis kedua atas hal yang sama.
- **Penomoran lewat `nomorPertanyaan()`**, satu fungsi, dipakai layar kandidat,
  server, jendela tinjauan HRD, DAN penyusun form. Empat penghitungan sendiri
  pasti menyimpang, dan penyimpangannya muncul sebagai "pertanyaan 12 belum
  dijawab" yang menempel pada kotak bertuliskan 9.

**Pertanyaan kembar diperiksa PER BAGIAN, bukan menyeluruh.** "Nama perusahaan"
pada Riwayat Pekerjaan A, B, dan C bukan salah salin — itu memang tiga
pekerjaan. Yang tetap ditolak dua pertanyaan berbunyi sama di satu bagian:
jawabannya berjajar tanpa cara membedakannya.

`BATAS_PERTANYAAN` naik **40 → 250**. Batas lama menolak form Infarm
diterbitkan. Yang tersisa jaring pengaman terhadap salah tempel, bukan aturan
psikometri.

`cek:screening` mengunci **jumlah bentuknya (14 sejak Bulan & tahun, M1)**. Kalau baris itu gagal, yang
benar bukan menaikkan angkanya melainkan memeriksa tiga tempat lebih dulu:
`FormScreeningKandidat.tsx`, `periksaIsianKandidat()`, dan `TinjauJawaban.tsx`.
Bentuk yang lolos ke database tapi tidak dikenal layar muncul sebagai kotak
isian polos yang jawabannya tidak pernah diperiksa — tanpa satu error pun.

##### Naskah ketentuan OPSIONAL (28 Agustus 2026)

Sebelum ini naskah adalah **satu-satunya** hal yang bisa menghalangi tautan
screening terbit. Sekarang tidak ada yang menghalanginya sama sekali.

| Keadaan | Dulu | Sekarang |
|---|---|---|
| Lowongan tanpa naskah | tautan **ditolak** | terbit, tanpa halaman perjanjian |
| Naskah dipilih tapi masih draf | tautan **ditolak** | terbit, naskahnya masuk `dilewati` |
| Tanpa lowongan, pustaka punya >1 naskah | tautan **ditolak** | terbit, tanpa naskah |

`ScreeningSubmission.agreementId` jadi **nullable**. Kalimat lama di berkas ini
yang menyebut "form tanpa naskah tidak menyetujui apa pun" sudah **tidak
berlaku** sebagai penghalang — yang tetap benar cuma pernyataannya, dan itulah
sebabnya tulisan di layar berubah (lihat di bawah).

**Aturan barunya satu kalimat, dan seluruh layar mengikutinya:**

> **Tidak memilih naskah itu SAH. Memilih naskah yang belum terbit tetap
> diperingatkan.**

Yang pertama keputusan — sebagian lowongan memang tidak memakai naskah
ketentuan. Yang kedua pekerjaan setengah jadi: seseorang bermaksud mengirimkan
naskah itu, dan naskahnya tidak akan sampai ke siapa pun tanpa error apa pun.

Kotak amber pada keadaan yang disengaja membuat orang berhenti membaca kotak
amber, dan yang ikut berhenti dibaca adalah peringatan yang benar-benar
menuntut tindakan. Karena itu:

| Layar | Yang berubah |
|---|---|
| Kartu lowongan | "Naskah: tidak dipakai", kotak **abu** — bukan amber, bukan ⚠ |
| Tab Pemetaan | angka ambernya menghitung naskah **belum terbit**, bukan yang tidak ada |
| Chip lowongan di Pemetaan | ⚠ hanya untuk naskah yang belum terbit |
| Dokumen & Form | peringatan "belum ada naskah yang terbit" **dihapus** — sudah tidak benar |
| Panel WhatsApp | **tidak lagi terkunci** oleh ketiadaan naskah |

Yang terakhir itu yang paling menghalangi: seluruh isi panel dulu diganti
peringatan, jadi tautan screening tidak bisa dikirim sama sekali sampai ada
naskah. Prop `formScreeningSiap` beserta kueri `jumlahNaskahSiap()` di halaman
Progress rekrutmen ikut dibuang — fungsinya masih ada di `screening-store.ts`,
tapi tidak ada lagi yang memanggilnya.

###### `halangan` sekarang selalu kosong, dan bidangnya sengaja tinggal

`PaketScreening.halangan` tidak diisi siapa pun lagi. Bidangnya **dipertahankan**
bukan karena lupa: seluruh layar sudah membacanya dan menampilkan isinya, jadi
penghalang berikutnya — apa pun itu — punya tempat yang sudah terpasang di
mana-mana. Membuangnya lalu memasangnya kembali nanti berarti ada satu layar
yang akan tertinggal.

**`paket.naskah === null` BUKAN lagi tanda ada yang menghalangi.** Kode lama yang
membacanya begitu sekarang menolak tautan yang seharusnya boleh terbit —
periksa `halangan`, jangan periksa `naskah`.

Naskah yang **dipilih tapi belum terbit** masuk ke `dilewati`, sejajar dengan
form dan ujian yang belum terbit, beserta judulnya. Lowongan yang memang tidak
memilih naskah tidak menghasilkan baris apa pun di sana — tidak ada yang perlu
dikabarkan tentang keputusan.

###### Halaman kandidat tanpa naskah

Tidak ada bagian perjanjian, tidak ada centangan persetujuan. Tombol kirimnya
berbunyi **"Kirim jawaban"**, bukan "Saya setuju" — tulisannya dari
`TANPA_NASKAH` di `screening.ts`.

Ini **bukan** pelanggaran aturan "jangan mengarang teks": yang tidak boleh
dikarang adalah isi dokumen dan angka psikometri. Tanpa naskah tidak ada
`labelSetuju` yang bisa dibaca dari mana pun, dan tombol tanpa tulisan tidak bisa
ditekan siapa pun. Tulisannya sengaja **tidak menyiratkan persetujuan atas apa
pun** — tombol yang mengatakan sebaliknya membuat catatan persetujuan yang tidak
pernah terjadi.

Centangan "saya menyetujui perjanjian di atas" **dihilangkan**, tidak sekadar
disembunyikan tombolnya: `kirim()` juga berhenti menahan kiriman karenanya.
Kalau cuma disembunyikan, tombolnya tidak bisa ditekan siapa pun dan kandidat
tidak punya cara tahu kenapa.

###### `SETUJU` berarti dua hal berbeda sekarang

Pada tautan **dengan** naskah: menyetujui dokumennya lalu mengirim jawabannya.
Pada tautan **tanpa** naskah: mengirim jawabannya, titik. `naskahHash` ikut null
di sana — sidik atas teks kosong akan terbaca seolah ada naskahnya.

Layar mana pun yang menuliskan kata "menyetujui" **wajib memeriksa
`agreementId` dulu**. Jendela Tinjau jawaban menuliskannya apa adanya —
**"Perjanjian awal: tidak ada"** — bukan menghilangkan barisnya: pertanyaan
"orang ini menyetujui apa" tetap datang berbulan-bulan kemudian, dan baris yang
hilang tidak bisa membedakan "tidak ada naskahnya" dari "belum dibaca".

###### Pesan WhatsApp & surat email ikut menyesuaikan

`naskahScreeningWa()` dan `kirimTautanScreening()` menerima `adaNaskah`,
**bawaannya `true`** supaya pemanggil lama tidak berubah perilakunya. Kalau
`false`, kalimat "membaca perjanjian awal kerja" dibuang dan perihal suratnya
jadi "Form Screening — Infarm".

Nilainya **dibaca dari barisnya sendiri** (`agreementId`), bukan ditebak layar:
yang tahu naskah mana yang benar-benar ikut adalah yang membekukannya saat
tautan diterbitkan. Menjanjikan dokumen yang tidak ada di dalam tautan membuat
orang mencari-carinya, lalu mengira tautannya rusak. `cek:whatsapp`
menguncinya, termasuk bahwa pesannya **tetap tidak menjanjikan tes**.

###### Bug lama yang ikut ketemu: tombol "tidak bersedia" tanpa tulisan

`labelTolak` disimpan HRD, dibekukan saat tautan diterbitkan, lalu **tidak
pernah digambar** — yang tampil di halaman kandidat cuma garis bawah tanpa satu
huruf pun. Tidak ada error yang muncul; yang menemukannya kandidat yang mencari
cara menyatakan tidak bersedia. Sudah diperbaiki.


##### Ujian tulis: pustaka keempat, tabel yang SAMA (27 Agustus 2026)

> **Kolom `ujian` tidak berlaku lagi sejak 20 Oktober 2026** — penandanya
> `ScreeningForm.peran` (FORM / UJIAN / PRESCREENING). Seluruh alasan di bawah
> berlaku untuk `peran` apa adanya: kolom skema, tidak bisa diubah setelah baris
> dibuat. Kolom `ujian` lama masih ada di database sampai migrasi berikutnya.

Tab **Ujian tulis** di Dokumen & Form (dulu `/hrd/screening`; sejak H2 chip "Tes teknis" di Pengaturan lowongan → Dokumen), jadi sub-tabnya empat: Naskah
ketentuan · Formulir screening · **Ujian tulis** · Pemetaan lowongan.

**Ujian memakai `screening_forms` yang sama**, dibedakan satu kolom boolean
`ujian`. Bentuk datanya memang sama persis dengan form screening: daftar
pertanyaan berversi yang dibekukan saat tautan diterbitkan, dikirim lewat tautan
yang sama, jawabannya masuk ke JSONB yang sama, diperiksa
`periksaIsianKandidat()` yang sama. Tabel kedua berarti mesin versi kedua, jalur
pembekuan kedua, dan pemeriksa jawaban kedua — dan yang kedua pasti menyimpang
dari yang pertama suatu hari, tanpa memunculkan error.

Yang benar-benar berbeda cuma tiga, dan ketiganya di layar:

| | Form screening | Ujian tulis |
|---|---|---|
| Bentuk jawaban | 14 (`SEMUA_BENTUK`, sejak M1) | **4** (`BENTUK_UJIAN`) |
| `jenisId` | wajib | **null** — ujian tidak berjenis |
| Kotak di Pemetaan | nomor 2 | nomor 3, terpisah |
| Saat ditinjau HRD | bidang kiri | **bidang kanan sendiri** |

`BENTUK_UJIAN` = `TEKS_PANJANG`, `TEKS_SINGKAT`, `TAUTAN`, `JUDUL_BAGIAN`, dan
— **sejak 24 Oktober 2026 (K-H)** — `PILIHAN_SATU`/`PILIHAN_BANYAK` **tanpa kunci
dan tanpa skor**; kalimat di bawah tentang pilihan ganda berlaku untuk KUNCI
dan ANGKA, bukan bentuknya.
Dibatasi bukan karena bentuk lain tidak bisa digambar — semuanya bisa, ujian
memakai penampil yang sama — melainkan karena artinya: ujian tulis menilai
bagaimana orangnya menyusun jawabannya sendiri. Soal pilihan ganda pada lembar
ujian menghasilkan angka yang tampak seperti nilai padahal tidak pernah ada
kuncinya. **Tidak ada satu pun perhitungan di jalur ini**, dan tidak akan ada
tanpa kunci dari HRD.

Diperiksa saat **terbit**, bukan saat draf disimpan — sama seperti aturan form
lainnya — dan diperiksa di `periksaFormTerbit()`, bukan cuma dengan
memperpendek daftar pilihan di layar: soal yang masuk lewat panggilan langsung
ke API tampil sebagai soal biasa, dan yang menemukannya kandidat yang diuji.

**`jenisId` jadi NULLABLE**, dan itu bukan pelonggaran. "Jenis" menjawab *untuk
apa form ini disusun*; ujian sudah menjawabnya lewat namanya sendiri. Daftar
jenis di aplikasi ini sengaja berangkat kosong, jadi mewajibkannya berarti ujian
pertama tidak bisa dibuat sama sekali sampai ada yang mengarang satu nama jenis
lebih dulu. Yang tetap mewajibkannya untuk form biasa `periksaFormTerbit()`,
bukan database: aturannya bergantung pada isi kolom lain, dan itu bukan hal yang
bisa dinyatakan sebagai NOT NULL.

**`ujian` kolom SKEMA, bukan salah satu nilai `screening_form_types`.** Tiga
layar bercabang pada nilai ini; kalau ia baris data yang bisa diganti nama atau
dihapus HRD, ketiga percabangan itu berhenti bekerja tanpa memunculkan error —
yang muncul cuma ujian yang tidak lagi tampil di tabnya.

**TIDAK bisa diubah setelah barisnya dibuat.** Form yang berubah jadi ujian
berpindah tab dan berpindah kotak pemetaan sendiri, dan lowongan yang memilihnya
di kotak lama tidak punya cara menyebutkan ke mana perginya. Dijaga di
`simpanDrafForm()`, yang membaca kolomnya dari **barisnya sendiri**, bukan dari
pemanggil — menyimpan draf adalah menyunting isinya, dan kalau kolom ini ikut
bisa dikirim, satu permintaan yang menyebutkannya memindahkan formnya.
`buatDrafForm()` menyalinnya dari versi sumbernya.

###### Satu layar untuk dua pustaka

`FormManager.tsx` menerima prop `ujian`. Satu komponen, bukan dua berkas yang
disalin: yang berbeda cuma sebutan di layar, daftar bentuk yang ditawarkan, dan
ada-tidaknya pemilih jenis. Salinan sepanjang seribu baris pasti menyimpang, dan
yang menyimpang di sini muncul sebagai dua layar yang aturan penerbitannya
berbeda tanpa ada yang memutuskannya begitu. Sebutannya lewat satu objek `kata`,
bukan percabangan yang ditulis ulang di dua puluh tempat.

Panel "Jenis form" **tidak muncul** di tab Ujian — menampilkannya di sana cuma
mengajak HRD menambah jenis yang tidak akan dipakai apa pun di layar itu.

###### Pemetaan: kotak ketiga, satu deret nomor urut

Ujian dipasang per lowongan lewat `position_screening_forms` yang **sama**, di
kotak yang terpisah. Form dulu (`1..n`), ujian di ekornya (`n+1..`), dalam
**satu** deret nomor urut — itu urutan tampil di halaman kandidat, dan urutannya
memang begitu: orang membaca perjanjian, mengisi keterangan dirinya, lalu baru
mengerjakan ujiannya. Deret kedua yang berdiri sendiri berarti dua urutan yang
harus tetap sepadan, dan yang menyimpang tidak memunculkan error.

`PaketScreening.forms` **tetap satu daftar yang memuat keduanya**, bukan dipecah
jadi dua bidang. Itulah daftar yang dibekukan `terbitkanTautan()`; kalau ujian
jadi bidang tersendiri, setiap pemanggil yang sudah ada terus bekerja seperti
biasa sambil diam-diam berhenti mengirimkan ujiannya. Yang memisahkannya untuk
keperluan layar `pisahPaket()`, satu fungsi — saringan yang ditulis ulang di
tiap layar suatu hari ada satu yang terbalik.

Dua hal yang dijaga `simpanPaketScreening()`:

- **`ujianAkarIds` yang TIDAK DISEBUT berarti "jangan sentuh"**, bukan
  "kosongkan". Paketnya ditulis ulang seluruhnya, jadi pemanggil lama yang belum
  tahu soal ujian akan menghapus ujian lowongan itu setiap kali ia menyimpan
  naskah — dan yang ketahuan belakangan adalah kandidat yang menerima tautan
  tanpa ujian di dalamnya. Yang mengosongkan adalah daftar kosong yang dikirim
  dengan sengaja.
- **Kotak yang salah isi DITOLAK** beserta judulnya. Layar memang tidak
  menawarkan ujian di kotak form, tapi layar bukan yang menjaga — dan yang salah
  kotak tidak gagal di mana pun: ia cuma disebut "form" di ringkasan yang dibaca
  sebelum tautan dikirim.

**TIDAK ADA API BARU.** Disimpan lewat `action: 'SCREENING'` pada route lowongan
yang sudah ada, sekaligus bersama naskah dan formnya — ketiganya bagian dari satu
tautan yang sama, dan menyimpannya setengah-setengah membuat keadaan yang tidak
pernah dimaksudkan siapa pun.

###### Membacanya: dua bidang di jendela tinjauan

`IsiJawabanScreening` menerima `bagian` — `SEMUA`, `FORM`, atau `UJIAN`. Satu
komponen dengan satu saringan, bukan komponen kedua: cara membaca jawabannya
persis sama — rupiah dirapikan, yang wajib tapi kosong ditandai, yang tidak
terbaca ditampilkan apa adanya.

**`TinjauJawaban` membelah layarnya jadi dua** kalau kandidatnya diberi ujian:
kiri naskah + jawaban form, kanan jawaban ujiannya saja. Sebabnya bukan
kerapian — jawaban ujian adalah karangan panjang yang dibaca kata per kata,
sedangkan jawaban form dibaca sambil dilewati, dan begitu ujian berada di ekor
daftar yang sama, membacanya berarti menggulir melewati seratus tiga puluh kartu
lebih dulu, setiap kali, untuk setiap orang. Masing-masing bidang bergulir
**sendiri**; satu gulungan untuk keduanya membuat bidang yang pendek menyisakan
ruang kosong sepanjang bidang yang panjang.

Kalau tidak ada ujiannya, **satu bidang penuh** — bidang kanan yang isinya cuma
"tidak ada ujian" mempersempit yang memang dibaca. Gantinya, satu baris
keterangan **"Ujian tulis — tidak diberikan"** muncul di daftar keterangan
tautannya. Baris yang tidak ada tidak bisa membedakan "tidak diuji" dari
"ujiannya belum dibaca".

**Nomor soal tetap MENYELURUH**, satu deret untuk seluruh tautan, walau di layar
ia berdiri di bidang terpisah. Kalau bidang kanan menomori ulang dari 1, pesan
"pertanyaan 3 belum dijawab" menunjuk dua kotak sekaligus. Penanda "form baru"
dibandingkan terhadap daftar yang **sudah disaring** — kalau terhadap yang
penuh, kartu pertama di bidang kanan bisa kehilangan judulnya.

**Tab `Ujian tulis` di jendela hasil psikotes**, tepat setelah "Hasil form" dan
sebelum test pertama. **Selalu ada** kalau tautan screeningnya sudah dijawab,
walau kandidatnya tidak diuji: tab yang hilang tidak bisa membedakan "tidak
diuji" dari "ujiannya belum termuat", dan yang pertama itu keterangan yang justru
perlu dibaca sebelum memutuskan.

###### Halaman kandidat

Ujian tampil sebagai bagian terakhir pada tautan yang sama, dengan kotak
keterangan yang menyebut terang-terangan bahwa itu ujian dan jawabannya dibaca
langsung oleh tim rekrutmen. Tanpa itu, soal uraian di ekor form screening
terbaca seperti pertanyaan isian biasa — dan yang dijawab sekenanya adalah bagian
yang justru dinilai.

**Tetap SATU tautan**, bukan tautan kedua. Aturan lamanya tidak berubah: satu
orang yang memegang dua tautan berarti satu di antaranya pasti ada yang lupa
dibuka, dan yang gugur karena itu bukan orang yang tidak memenuhi syarat.


##### Menyusun form panjang: tempel banyak & duplikat bagian (27 Agu 2026)

Dua tambahan di `FormManager.tsx`, keduanya **murni di layar** — tidak ada API
baru, karena drafnya memang sudah state di browser yang disimpan sekaligus.

- **"Tempel banyak pertanyaan sekaligus"** — satu baris jadi satu pertanyaan;
  baris berawalan `#` jadi judul bagian. Memasukkan 130 pertanyaan lewat kotak
  satu-satu berarti 130 kali mengetik, dan tiap ketikan ulang menambah satu
  kemungkinan bunyi yang berbeda dari dokumen aslinya.
- **Tombol duplikat (⧉)** pada tiap baris. Pada baris **judul**, ia menyalin
  **seluruh bagian** beserta isinya — inilah yang menjawab Riwayat Pekerjaan
  A/B/C (15 pertanyaan yang sama, tiga kali) dan Training 1–4.

**Bentuk jawabannya TIDAK ditebak dari bunyi pertanyaan.** "Tanggal Lahir" →
tanggal terdengar membantu sampai tebakannya meleset pada satu baris di tengah,
dan sesudah itu tidak ada yang memeriksanya lagi. Semua baris yang ditempel
memakai satu bentuk yang dipilih di muka, lalu dibetulkan per baris.

**Yang BELUM ada, dan semuanya terlihat di form contoh HRD:**

| Kebutuhan | Di form contoh |
|---|---|
| Kelompok berulang yang kandidat sendiri menambah barisnya | Saudara kandung, anak, training |
| Tombol "sama seperti KTP" pada alamat | Bagian B |
| "Jika Ya, sebutkan…" yang muncul mengikuti jawaban | Bagian I dan J |
| Satu pertanyaan berisi beberapa kotak | "Identitas Ayah" (nama, usia, pendidikan, pekerjaan) |
| Unggah berkas | — (A10) |

Empat yang pertama menuntut perubahan bentuk data pertanyaan, bukan cuma satu
nilai enum baru. Sekarang jalan keluarnya: pertanyaan diulang manual lewat
duplikat bagian, dan "jika ya sebutkan" ditulis sebagai pertanyaan tersendiri
yang tidak wajib.

Dua keadaan, bedanya tegas:

| | Draf | Terbit |
|---|---|---|
| `publishedAt` | null | terisi |
| `version` | **null** | 1, 2, 3, … tanpa lubang |
| Disunting | bebas | **tidak bisa, selamanya** |
| Dibuka kandidat | tidak | ya, kalau `isActive` |
| Dihapus | boleh | boleh, **kalau belum ada yang menyetujuinya**; kalau sudah, diarsipkan |

**Kenapa versi terbit dibekukan:** kandidat yang menekan "saya setuju" terikat
pada naskah yang *dia* baca. Kalau naskah itu bisa berubah sesudahnya,
persetujuannya tidak membuktikan apa pun — dan tidak ada error yang muncul saat
hal itu terjadi.

##### Naskah: terbit dan berlaku DIPISAH, dan versi boleh dihapus (24 Agu 2026)

Keduanya berlaku untuk **naskah** (`agreement_docs`) saja. Form pertanyaan
belum diubah; kalau nanti disamakan, samakan alasannya juga, jangan kodenya
saja.

**`terbitkanNaskah(id, berlakukan)` tidak lagi selalu memberlakukan.**
Sebelumnya menerbitkan sekaligus memberlakukan, jadi tidak ada cara menyiapkan
naskah pengganti lebih dulu: begitu tombolnya ditekan, seluruh kandidat lowongan
itu langsung menerima naskah baru — termasuk kalau HRD baru mau memakainya bulan
depan. Sekarang tiga tindakan, dan bedanya tegas:

| Tombol | Akibatnya |
|---|---|
| **Simpan draf** | tetap draf; tidak berakibat apa pun di luar layar |
| **Terbitkan** | dibekukan + diberi nomor versi, **belum** diterima kandidat |
| **Terbitkan & berlakukan** | dibekukan + langsung diterima kandidat |

`berlakukan` di API **bukan** `default(true)`: memberlakukan harus diminta,
bukan terjadi karena tidak disebut.

**Satu pengecualian:** kalau keluarganya belum punya satu pun versi berlaku,
penerbitan pertama langsung berlaku walau tidak diminta — dan layar
mengatakannya (`dipaksaBerlaku`). "Berlaku" menjawab *versi mana dari naskah ini
yang diterima kandidat*, bukan *apakah naskah ini dipakai* (itu urusan lowongan).
Keluarga tanpa versi berlaku menjawab pertanyaan itu dengan "tidak ada", dan itu
tidak pernah keadaan yang sengaja dituju siapa pun.

**`hapusVersiNaskah()` menggantikan `hapusDrafNaskah()`** dan menerima versi
terbit juga. Yang sebenarnya dijaga aturan lama bukan barisnya melainkan **bukti
persetujuan orang**; versi terbit yang belum pernah disetujui siapa pun tidak
menyimpan bukti apa-apa — ia cuma salah ketik yang terlanjur diterbitkan, dan
memaksanya tinggal selamanya membuat daftar versi penuh baris yang tidak boleh
dipakai tapi tidak bisa dibuang.

Tiga penolakan, semuanya soal rujukan yang akan putus:

1. **Sudah ada yang menyetujuinya** (`_count.submissions > 0`). Ini yang tidak
   pernah boleh ditawar.
2. **Akar yang masih ditunjuk versi lain** — versi-versi lain jadi yatim.
3. **Masih dipakai lowongan** (`_count.lowongan > 0`). Relasinya
   `onDelete: SetNull`, jadi database **tidak** akan menolak: ia justru
   diam-diam mengosongkan naskah lowongan itu. Inilah satu-satunya dari
   ketiganya yang tidak dijaga skema.

   Sejak naskah jadi opsional (28 Agustus 2026) akibatnya **lebih halus, bukan
   lebih ringan**: tautannya tetap terbit, jadi tidak ada yang gagal sama
   sekali — kandidat lowongan itu cuma berhenti menerima naskah yang HRD kira
   masih dikirimkan, tanpa satu pun tanda di layar mana pun. Penolakan ini
   justru makin perlu.

Menghapus versi yang sedang **berlaku** memindahkan status berlaku ke versi
terbit tertinggi yang tersisa. Tanpa itu, keluarganya kehilangan versi berlaku
tanpa ada yang menyebutkannya.

Tombol hapusnya sengaja **tetap muncul** walau nanti ditolak: alasan
penolakannya — berapa orang sudah menyetujui, lowongan mana yang memakainya —
justru yang perlu dibaca HRD. Menyembunyikan tombolnya hanya menyembunyikan
keterangan itu.

Nomor versi diberikan **saat terbit**, bukan saat draf dibuat. Kalau diberikan
lebih awal, draf yang dibatalkan meninggalkan nomor berlubang, dan "versi 3" yang
tidak pernah ada akan ditanyakan orang setiap kali riwayat dibaca.

**Draf paling banyak satu per naskah/form.** Dua draf berarti dua naskah yang
kelihatan sama-sama siap, dan tidak ada layar yang bisa memberi tahu mana yang
akan terbit. Draf baru **disalin** dari versi aktif — perubahan naskah hampir
selalu berupa penyesuaian satu-dua kalimat. "Tambah naskah" berbeda dari "buat
versi baru": yang pertama mulai dari kosong, yang kedua menyalin.

**Empat isian baku** (nama, jenjang jabatan, posisi, email) ada di `ISIAN_BAKU`
(`src/lib/screening.ts`), bukan sebagai `ScreeningQuestion`. Keempatnya melekat
pada kandidat dan lowongan, jadi tempatnya di kolom database. Kalau ikut jadi
pertanyaan yang bisa disunting, HRD bisa menghapusnya dan form kehilangan
satu-satunya cara mengenali siapa yang mengisi. Pilihan jenjang & posisinya
berasal dari `positions` — form boleh terbit sebelum lowongan dirinci, tapi
kandidat akan menemukan kedua kotak itu kosong, dan halaman memperingatkannya.

Aturan penyusunannya di `src/lib/screening.ts`, **murni**, diuji
`npm run cek:screening`. Pemeriksaan penerbitan dijalankan di layar **dan** di
server: yang di layar menunjukkan masalahnya sebelum tombol ditekan, yang di
server yang benar-benar menjaga — panggilan langsung ke API tidak melewati
tombol mana pun.

Naskah disimpan sebagai **teks apa adanya, bukan HTML**. Yang dikirim HRD adalah
naskah; menerima HTML dari kotak isian berarti menerima juga skrip yang ikut
tertempel di dalamnya.

##### Membuang SELURUH naskah/form: hapus atau arsip, database yang memutuskan (24 Agu 2026)

Di samping hapus per versi, ada **hapus seluruh keluarga** —
`hapusKeluargaNaskah()` dan `hapusKeluargaForm()`. Tombolnya "Hapus naskah" di
kartu pustaka dan "Hapus form" di kepala form yang dipilih.

**Caranya BUKAN pilihan HRD**, dan itu disengaja: tidak ada jawaban yang boleh
dipilih di sini.

| Keadaan | Yang terjadi | `cara` |
|---|---|---|
| Belum ada kandidat yang menyetujui / menerimanya | barisnya benar-benar dihapus | `HAPUS` |
| Sudah pernah | barisnya **tinggal**, cuma ditandai `arsipPada` | `ARSIP` |

Yang kedua itu inti permintaannya: **penghapusan tidak boleh mengubah hasil yang
sudah dikirim kandidat.** Persetujuan merujuk versi naskah yang orang itu baca,
dan jawaban merujuk pertanyaan yang dia jawab; menghapus barisnya membuat
jawaban lama berhenti bisa dibaca — dan foreign key-nya `RESTRICT`, jadi yang
muncul bukan data yang salah melainkan tombol yang gagal tanpa keterangan. Yang
bisa dibuang cuma **tempatnya di layar**.

`arsipPada` diisi untuk **seluruh versi satu keluarga sekaligus**, tidak pernah
satu versi saja. Setengah keluarga yang hilang dari daftar sementara setengahnya
tinggal berarti pemilih versi menampilkan riwayat yang bolong, dan tidak ada
layar yang bisa menerangkan ke mana perginya.

**Setiap kueri yang menawarkan PILIHAN wajib menyaring `arsipPada: null`** —
pustaka, halaman Lowongan (`pilihanPustaka()`), penerbitan tautan
(`naskahAktif`/`formAktif`/`formAktifBanyak`), dan **validasi `simpanPaket()`**.
Yang terakhir bukan hiasan: layar memang tidak menawarkannya lagi, tapi layar
bukan yang menjaga — panggilan langsung ke API tidak melewati tombol mana pun.
Kueri yang membaca apa yang **sudah terkirim** justru tidak boleh menyaringnya;
di sana barisnya yang dicari. Saringannya satu tempat, `belumDiarsipkan` di
`screening-store.ts`.

**Lowongan yang memakainya DILEPASKAN, bukan menghalangi** — menyimpang dari
`hapusVersiNaskah()` yang menolaknya, dan menyimpangnya beralasan: menghapus
satu versi selagi lowongan memakainya hampir selalu keliru, sedangkan menghapus
seluruh naskah adalah pernyataan bahwa naskah itu tidak dipakai lagi.
Pelepasannya dikerjakan **sebelum** barisnya disentuh, dan **nama lowongannya
disebutkan** di kabar sesudahnya. Relasinya `onDelete: SetNull`: kalau tidak
disebutkan, lowongan itu kehilangan naskahnya tanpa ada yang memberi tahu — dan
sejak naskah jadi opsional (28 Agustus 2026) tidak ada apa pun yang gagal
sesudahnya, jadi penyebutan itulah satu-satunya jejaknya.

Bedanya form dari naskah dulu satu, dan itu karena bentuk paketnya: lowongan
yang kehilangan seluruh formnya tetap bisa menerbitkan tautan, sedangkan yang
kehilangan naskahnya tidak bisa sama sekali. **Sejak 28 Agustus 2026 bedanya
hilang** — keduanya sama-sama tidak menghalangi. Yang tinggal cuma isi
tautannya: tanpa naskah, kandidat langsung menemukan empat isian bakunya.

`hapusVersiForm()` menggantikan `hapusDrafForm()` dan menerima versi terbit
juga, disamakan dengan `hapusVersiNaskah()` dengan sengaja. Yang menandai "sudah
dipakai" di sana adalah `terkirim` — tautan yang **membawa** versi ini, bukan
yang sudah dijawab. Lebih ketat, dan sengaja: kandidat yang tautannya masih
terbuka sedang membaca pertanyaan itu sekarang.

##### Keterangan yang selalu benar ditutup, peringatan tidak (24 Agu 2026)

`src/app/hrd/_ui/Rincian.tsx`, dua komponen memakai `<details>` bawaan peramban
— bukan state React, jadi ia bekerja di server component tanpa menambah satu
baris JavaScript pun.

- **`Rincian`** untuk keterangan yang selalu benar. Ia berhenti dibaca setelah
  kali kedua tapi tetap memakan tempat yang sama setiap hari, dan yang tergeser
  olehnya adalah daftar naskah — hal yang sebenarnya dibuka orang di halaman itu.
- **`Peringatan`** untuk yang menuntut tindakan. **Kalimat pertamanya selalu
  terlihat**; yang boleh ditutup cuma alasannya. Peringatan yang tertutup adalah
  peringatan yang tidak dibaca siapa pun — jangan memakai `Rincian` untuk itu.

Riwayat versi di layar form memakai aturan yang sama: tertutup secara bawaan,
karena yang dikerjakan di sana hampir selalu versi yang berlaku.

##### Layar form: pilih form dulu, lalu kelola pertanyaannya (24 Agu 2026)

Menggantikan tabel yang menampilkan seluruh versi seluruh form sekaligus. Yang
dikerjakan HRD di halaman ini hampir selalu **satu form pada satu waktu** —
menambah pertanyaan, mengubah urutannya — dan tabel yang memuat semuanya membuat
pekerjaan itu dimulai dengan mencari barisnya lebih dulu.

Kiri: pilih form (chip) lalu daftar pertanyaannya, dengan kotak tambah cepat di
bawah (Enter sudah cukup — menyusun daftar pertanyaan berarti mengetik belasan
baris berturut-turut). Kanan: buat form baru, dan kelola jenis form.

**Menambah pertanyaan pada form yang sudah terbit membuat versi baru lebih
dulu**, otomatis, dan layar mengatakannya sebelum tombolnya ditekan. Tanpa itu,
"tambah pertanyaan" akan menyunting versi yang sudah terbit — dan tautan yang
sudah dikirim ikut berubah isinya.

**Judul ditanyakan di muka** dan tombol "Buat form" mati selama judulnya kosong.
Ini yang diminta HRD: pertanyaan baru diisi setelah formnya punya judul.

Form juga memakai **terbit vs berlaku yang dipisah**, sama seperti naskah, dan
disamakan dengan sengaja — dua pustaka yang aturannya sama sebaiknya juga sama
cara memakainya.

##### Pustaka naskah: daftar di kiri, pratinjau di kanan (24 Agustus 2026)

Bentuknya **dua bidang**, bukan satu tabel. Gunanya pustaka ini mengumpulkan
banyak naskah supaya HRD bisa memilih yang mana untuk tiap lowongan — dan
memilih menuntut **membaca isinya**, bukan cuma judulnya. Pada bentuk tabel,
membuka satu naskah mendorong seluruh daftar ke bawah, jadi membandingkan dua
naskah berarti buka-tutup bergantian sambil mengingat isi yang barusan hilang
dari layar.

Bidang kanan punya **tiga keadaan**, dan hanya satu tampil pada satu waktu:
pratinjau naskah yang dipilih, penyunting draf, atau ajakan memilih. Membuka
salah satunya **menutup** yang lain dengan sengaja — dua isi di satu bidang
berarti salah satunya tertutup tanpa disadari, dan yang tertutup diam-diam
adalah draf yang sedang diketik.

**Pemilih versi ada di bidang kanan**, jadi versi lama bisa dibaca apa adanya.
Pertanyaan "apa yang sebenarnya disetujui orang ini" datang berbulan-bulan
setelah versinya diganti.

**Kata "dipakai" tidak lagi dipakai untuk dua hal sekaligus.** Sebelumnya satu
baris bisa menampilkan lencana "Dipakai" bersebelahan dengan kolom "0 lowongan"
— yang pertama berarti "versi ini yang berlaku di keluarganya", yang kedua
"belum ada lowongan yang memilih naskah ini". Dua arti yang terbaca berlawanan
di satu baris membuat orang berhenti memercayai keduanya. Sekarang:

| Di layar | Artinya |
|---|---|
| **v2 berlaku** | versi inilah yang diterima kandidat |
| **Ada draf** | ada versi yang belum terbit |
| **Belum dipakai lowongan mana pun** | belum ada lowongan yang memilih naskah ini |
| **Dipakai N lowongan** | N lowongan mengirimkan naskah ini |

Bidang `VersiNaskah.dipakai` **tetap** bernama begitu di kode; yang diganti
tulisan di layarnya. Menggantinya juga di data berarti menyentuh route dan
halaman yang tidak ada urusannya dengan keluhan ini.

**"+ Tambah naskah" berupa jendela mengambang** yang menanyakan **judulnya lebih
dulu**. Naskah tanpa judul cuma bisa disebut "(belum diberi judul)" di daftar dan
di halaman Lowongan, dan yang harus memilihnya di sana tidak punya cara
membedakan dua di antaranya. Jendelanya juga menyebut dua hal yang paling sering
dikira sudah beres: yang dibuat masih **draf** (belum bisa dibuka kandidat) dan
belum terpasang di lowongan mana pun.

**Penyunting drafnya juga jendela**, bukan bidang di halaman. Menyusun naskah
adalah satu pekerjaan utuh yang menuntut seluruh perhatian: selama mengetik,
daftar naskah lain di belakangnya tidak menambah satu keterangan pun, sedangkan
lebarnya yang terpotong bidang kiri justru mempersempit tempat membaca kalimat
panjang. Bidang kanan halaman tinggal satu tugas: **pratinjau**.

**Versi yang sudah terbit tapi belum berlaku ditandai di kartunya**
("v3 terbit, belum berlaku"). Tanpa itu, HRD menerbitkan v3 lalu kartunya tetap
berbunyi "v2 berlaku" — terbaca seolah tombolnya tidak bekerja, dan yang
berikutnya ditekan adalah Terbitkan sekali lagi.

##### Pemetaan lowongan: tab terakhir di Dokumen & Form (26 Agustus 2026)

> **Tidak berlaku lagi sejak Tahap H2 (20 Oktober 2026)** — tab ini DIBUANG;
> seluruh isinya pindah ke halaman Rincian lowongan. Alasan di bawah (urutan di
> satu kotak, dua permintaan PAKET lalu SCREENING, lowongan tutup tetap ikut)
> masih berlaku di sana.

Tadinya tab ketiga; sejak ada tab Ujian tulis (27 Agustus 2026) ia tab keempat.
Tetap yang paling kanan, dan memang harus: yang dipilih di sana berasal dari
ketiga tab sebelumnya.

`src/app/hrd/screening/PemetaanManager.tsx`. Di satu layar: pilih lowongan
(chip), lalu naskahnya (satu), formnya (beberapa, urut), dan paket tesnya
(beberapa, urut). Bidang kanan menampilkan **ringkasan apa yang akan diterima
pelamar** lowongan itu.

Sebelumnya ketiganya dipilih di editor rincian pada `/hrd/lowongan`. Pindahnya
punya satu alasan: **memilih dari pustaka menuntut pustakanya ada di layar yang
sama.** Menyusun naskah lalu memasangnya ke lowongan adalah satu pekerjaan yang
utuh, dan memotongnya jadi dua halaman berarti bagian keduanya sering
terlupakan — naskah terbit, tapi tidak ada satu lowongan pun yang memakainya,
dan tidak ada error yang muncul saat itu terjadi.

Ini menjawab pertanyaan terbuka nomor 1 pada `docs/rencana-tampilan.md`
(Tahap 3c), dan mengikuti `ui-reference` yang memang menaruhnya di sana.

**TIDAK ADA API BARU.** Disimpan lewat route lowongan yang sudah ada, dua
permintaan berurutan: `PAKET` lalu `SCREENING`. Dipisah dengan alasan yang sama
seperti di editor lama — paket tes bisa ditolak sendiri (kode tes yang sudah
tidak ada), dan penolakan itu tidak boleh ikut membuang pilihan naskah yang
sudah benar. Menambah satu `action` gabungan berarti dua jalan tulis untuk satu
hal yang sama, dan keduanya pasti menyimpang.

Lima hal yang jangan diubah tanpa membaca ini:

- **Draf disimpan PER LOWONGAN**, bukan satu draf tunggal. HRD sering
  membandingkan dua lowongan sebelum memutuskan; pilihan yang hilang begitu chip
  lain ditekan adalah pekerjaan yang harus diulang tanpa ada yang
  memberitahunya. Chip yang punya draf ditandai `•`.
- **Urutan dan pilihan di SATU kotak.** Bentuk "centang di atas, daftar urut di
  bawah" menampilkan satu hal yang sama dua kali di layar — yang menekan ✕ di
  daftar bawah lalu menemukan centangnya masih menyala berhenti percaya pada
  keduanya. Nomor urut tampil di dalam kotak centangnya sendiri.
- **Lowongan yang sudah DITUTUP tetap ikut**, tidak disaring. Pertanyaan "waktu
  itu dia menerima form yang mana" datang justru setelah lowongannya tutup.
- **Daftar pilihan naskah & form diturunkan dari keluarga yang sudah disusun
  halaman ini**, bukan dari `pilihanPustaka()` lagi. Dua kueri untuk satu daftar
  berarti tab Pemetaan bisa menawarkan naskah yang tidak ada di tab sebelahnya,
  dan tidak ada layar yang bisa menerangkan selisihnya.
- **Angka pada tab memakai latar amber** kalau ada lowongan yang masih dibuka
  dan naskahnya **dipilih tapi belum terbit** (28 Agustus 2026 — sebelumnya:
  belum memilih naskah). Tautannya tetap terbit, hanya tanpa naskah itu, dan
  judul tab tidak bisa mengatakannya. Lowongan yang memang **tidak** memakai
  naskah tidak ditandai sama sekali; itu keputusan, bukan kelalaian.

Tampilannya mengikuti `ui-reference/`: kartu putih `rounded-xl`, label huruf
besar 10px, isi `text-xs`, dan kartu ringkasan **hijau tua** (`brand-900`) yang
ikut menggulir di kanan. Mockup memakai `zinc-900` di sana; kita memakai
`brand-900` supaya tetap di dalam palet perusahaan.

Bilah sub-tabnya memakai **`src/app/hrd/_ui/Tab.tsx`** — bergaris bawah, bukan
tombol berlatar penuh. Komponen bersama, bukan ditulis di halamannya: empat
halaman akan memakainya, dan yang ditulis ulang tiap halaman suatu hari ada satu
yang beda sendiri. Tiga hal yang **tidak** ada di mockup dan sengaja
dipertahankan di sana — angka per tab, titik hijau "menunggu HRD", dan latar
amber pada angkanya — ketiganya menjawab masalah yang nyata pada bilah yang
tabnya banyak.

Yang **tetap** di halaman Lowongan (dulu `/hrd/lowongan`, sekarang Pengaturan lowongan → Lowongan): menambah lowongan, merinci jenjang & posisi,
masa buka, jumlah yang dicari, menutup, menggabungkan, menghapus. **Mengganti
nama sendiri sudah tidak ada** sejak 31 Agustus 2026 — namanya dihitung dari
jenjang + posisi, jadi yang menggantinya tombol Rincian. Hasil pemetaannya **ditampilkan** di sana sebagai ringkasan
baca-saja beserta tautan ke tab ini — "lowongan ini sudah siap dikirimi pelamar
atau belum" adalah pertanyaan yang dibaca sambil memandang daftar lowongan,
bukan sambil menyusun naskah.

##### Halaman Lowongan: kartu + formulir menetap (26 Agustus 2026)

> **Tahap H2 (20 Oktober 2026):** kartunya mengikuti mockup `PL-Lowongan`
> (departemen, prescreening + mode, SoW, psikotes, tes teknis, user, anggaran),
> formulirnya menambah departemen dan anggaran, dan tombol Rincian membuka
> HALAMAN, bukan jendela. "Departemen & anggaran gaji tidak diambil" di bawah
> tidak berlaku lagi.

Tabel tujuh kolom diganti **kisi kartu 2/3 + formulir "Buka lowongan baru"
menetap di 1/3 kanan** (`lg:sticky`), mengikuti
`ui-reference/src/components/LowonganScreen.tsx`. Sejak pemetaan pindah, yang
dikerjakan orang di halaman ini hampir selalu membuka lowongan baru — dan pada
bentuk tabel isiannya cuma satu kotak sempit yang menumpang di kepala panel.

**Formulirnya membuat lowongan lewat DUA permintaan**: `POST /api/hrd/lowongan`
(jenjang + posisi) lalu `action: 'RINCI'` untuk masa buka & jumlah dicari. Kalau
yang kedua gagal, **lowongannya tetap terbentuk** dan kabarnya menyebutkan itu
beserta ajakan memperbaikinya lewat tombol Rincian. Membatalkan pembuatan karena
satu tanggal keliru berarti mengetik ulang semuanya.

Permintaan kedua **mengulang jenjang & posisi**, dan itu bukan kelebihan:
`RINCI` menulis ulang kedua kolom itu apa adanya, jadi mengirimnya tanpa keduanya
akan mengosongkan yang barusan tersimpan — lalu namanya tidak bisa dihitung ulang
lagi.

**Yang wajib `jabatan` + `posisi`** (31 Agustus 2026 — sebelumnya `nama`). Itu
bukan pengetatan: keduanya MENYUSUN namanya, jadi ini satu isian yang dipecah
dua, bukan dua isian tambahan. Masa buka dan jumlah yang dicari tetap boleh
kosong — formulir yang menuntut enam isian akan dilewati orang, lalu posisi
kembali diketik bebas, persis kebiasaan yang hendak dihentikan daftar ini.

Empat hal yang jangan diubah tanpa membaca ini:

- **Saklar buka/tutup di pojok kartu**, bentuknya saklar sungguhan. Inilah
  tindakan yang paling sering dipakai pada satu lowongan; pada bentuk tabel ia
  tenggelam di antara lima tombol seukuran.
- **Rincian berupa jendela mengambang**, bukan panel di bawah. Pada kisi kartu,
  panel di bawah berarti kartu yang sedang disunting bisa berada di luar layar —
  dan yang mengetik tidak punya cara memastikan sedang menyunting lowongan yang
  mana.
- **Kotak ringkasan pemetaan berubah amber** kalau naskahnya dipilih tapi
  **belum terbit** — bukan kalau tidak dipilih (28 Agustus 2026). Yang tanpa
  naskah berbunyi "Naskah: tidak dipakai" dengan kotak abu biasa.
- **Departemen & anggaran gaji tidak diambil** dari mockup — kolomnya belum ada
  di database. Menambahkannya migrasi, bukan penyelarasan tampilan; masih
  pertanyaan terbuka nomor 3 di `docs/rencana-tampilan.md`.

**Tombol Hapus SELALU muncul untuk admin, walau nanti ditolak** — aturan yang
sama dengan hapus versi naskah di Dokumen & Form, dan alasannya sama:
penolakannya sendiri yang perlu dibaca. Sebelumnya tombolnya disembunyikan
kecuali `lamaran + sesi === 0`, dan akibatnya HRD tidak punya cara mengetahui
bahwa fiturnya ada, apalagi kenapa lowongan ini tidak bisa dihapus sementara
yang di sebelahnya bisa.

Dua keadaan, dan bentuknya sengaja dibedakan:

| Keadaan | Yang muncul |
|---|---|
| Belum pernah dipakai | kotak **merah** + tombol "Hapus sekarang" |
| Sudah ada lamaran/kandidat | kotak **amber** menyebut angkanya, **tanpa tombol hapus** — menyarankan Tutup atau Gabungkan |

**Menekan Hapus tidak langsung menghapus.** Sebelum ini tombolnya memanggil
`DELETE` seketika: satu salah klik menghapus satu lowongan, dan penghapusan itu
tidak bisa dibatalkan. Penegasannya inline di kartunya sendiri — bukan
`window.confirm` seperti mockup, karena kotak bawaan peramban tidak bisa
menyebutkan berapa lamaran yang terpengaruh.

Server tetap yang menjaga: route `DELETE` menolak lowongan yang sudah dipakai
dengan 409 beserta kalimatnya sendiri. Kotak amber di layar hanya menyampaikan
alasan itu lebih awal — panggilan langsung ke API tidak melewati tombol mana
pun.

##### Susunan naskah: penanda, bukan HTML (24 Agustus 2026)

HRD bisa mengatur **tebal**, **miring**, dan **perataan** (kiri, tengah, kanan,
kiri-kanan) lewat bilah tombol di atas kotak naskah. Aturan di atas **tidak
berubah**: yang tersimpan tetap teks. Tombolnya cuma menaruh penanda di dalam
teks itu, dan `src/lib/naskah-format.ts` yang menerjemahkannya jadi elemen
React saat ditampilkan.

```
::tengah:: **PERJANJIAN AWAL**      perataan: di awal baris
::kanan::  Jakarta, 24 Agustus      ::kiri:: ::tengah:: ::kanan:: ::rata::
::rata::   Paragraf _panjang_ ini   tanpa penanda = rata kiri
```

**Tidak ada `dangerouslySetInnerHTML` di jalur naskah, dan jangan
ditambahkan.** Itulah satu-satunya hal yang membuat penanda ini setara aman
dengan teks polos: `<script>` yang ikut tertempel saat HRD menyalin dari Word
tampil sebagai tulisan, bukan dijalankan.

**Penanda yang menggantung dibiarkan apa adanya, bukan dibuang.** Naskah hukum
memakai `*)` untuk catatan kaki dan `nama_lengkap` untuk isian. Karena itu `**`
hanya berlaku kalau ada pasangannya **di baris yang sama**, dan `_` hanya
berlaku kalau ia berdiri di **batas kata**. Kalau penanda yang menggantung ikut
dimakan, tulisan HRD hilang tanpa ada yang memberitahunya.

**Naskah tanpa satu penanda pun terbaca persis seperti sebelumnya** — satu baris
jadi satu baris, rata kiri, tanpa gaya. Ini syarat, bukan kebetulan: versi
terbit **dibekukan dan tidak bisa disunting lagi**, jadi tampilannya tidak boleh
berubah di belakang HRD yang menerbitkannya. `npm run cek:naskah` menguncinya.

**Halaman kandidat dan pratinjau HRD memakai penampil yang SAMA**
(`src/app/_ui/NaskahTampil.tsx`). Ini tidak berbenturan dengan aturan "layar HRD
dan halaman kandidat bukan satu komponen": yang dipisah di sana adalah formnya —
kotak isian, tombol, penanganan kiriman. Yang disatukan di sini cuma cara
membaca naskah, dan justru itulah satu-satunya bagian yang **wajib** sama
persis. Gunanya pratinjau adalah memperlihatkan apa yang akan dibaca pelamar;
dua penampil pasti berselisih suatu hari, dan yang menemukan selisihnya adalah
orang yang sedang dinilai.

Gaya **tidak menyeberang baris**: satu tanda bintang yang lupa ditutup hanya
merusak barisnya sendiri, bukan menebalkan sisa perjanjiannya.

#### Tiga tautan yang berangkat terpisah (29 Agustus 2026)

> **Tidak berlaku lagi sejak 20 Oktober 2026** — tautannya sekarang EMPAT: prescreening + SoW (tab Lolos CV, `JenisTautan.PRESCREENING`), psikotes, ujian tulis, dan form data diri bersama undangan interview — yang terakhir TANPA naskah. Lihat "Inbox → Lolos CV
> (prescreening + SoW) → Psikotes (20 Oktober 2026)". Uraian di bawah adalah
> riwayat (29 Agustus 2026); alasannya masih berguna.

Sejak alurnya dipecah, satu kandidat menerima **tiga** tautan pada waktu yang
berbeda — dan ketiganya jenis yang berbeda, bukan satu tautan yang isinya
berubah:

| Tautan | Kapan | Isinya | Tempatnya di layar |
|---|---|---|---|
| **Psikotes** | setelah lolos CV | sesi tes (`test_sessions`) | tab Lolos CV, "Kirim link tes" |
| **Ujian tulis** | setelah lolos psikotes | `jenis = UJIAN` | tab Tes teknis, "Kirim tautan ujian" |
| **Form kandidat** | bersama undangan interview | naskah + `jenis = FORM` | tab Interview, **di dalam** "Atur jadwal & kirim" |

**Form kandidat TIDAK punya tombolnya sendiri lagi.** `KIRIM_FORM` dibuang dari
`TINDAKAN_TAB`; penerbitannya jadi bagian dari `action: 'SCHEDULE_INTERVIEW'`
lewat `sertakanForm`, dan tautannya ikut di badan undangan interview yang sama.

Dua sebabnya, dan yang kedua yang menentukan:

- Dua tindakan terpisah untuk satu langkah berarti urutannya tidak dijaga apa
  pun — yang sering terjadi jadwalnya terkirim, formnya lupa. Kandidat datang
  wawancara tanpa data dirinya pernah terisi, dan tidak ada layar yang
  menyebutkan itu sebelum harinya.
- Membiarkan keduanya berdampingan justru **lebih buruk daripada sebelumnya**:
  menerbitkan form dari tombol terpisah SESUDAH undangannya terkirim akan
  mematikan tautan yang barusan dikirim di dalam undangan itu.

Penerbitannya dikerjakan **di server**, bukan dua panggilan dari layar. Kalau
layar yang menjahitnya, tautannya harus singgah di browser dulu supaya bisa
ditempel ke surat — dan yang singgah di layar lebih mudah bocor. Dua panggilan
juga bisa putus di tengah: yang tertinggal jadi tautan form yang terbit tanpa
satu pun surat yang menyebutkannya.

Kegagalan menerbitkan form **tidak** membatalkan jadwalnya: jadwal sudah
tersimpan lebih dulu, dan membatalkannya karena paket form lowongannya
bermasalah berarti kandidat kehilangan jadwal karena hal yang tidak ada
hubungannya. Suratnya tetap berangkat tanpa form, dan sebabnya masuk ke `note`.

##### Membuka kembali tautan yang kedaluwarsa, TANPA tautan baru

`POST /api/hrd/screening/tautan/[id]` dengan `action: 'BUKA_KEMBALI'`. Aturannya
di `src/lib/tautan-buka.ts`, **murni**, diuji `npm run cek:screening`.

Bisa dikerjakan karena `KEDALUWARSA` bukan nilai status — ia turunan dari
`expires_at` dibandingkan jam sekarang. Tautannya sendiri tidak berubah: tanda
tangannya HMAC atas `tokenId` yang tersimpan, dan barisnya masih ada.

| | Terbitkan ulang | Buka kembali |
|---|---|---|
| Tautan lama | **mati** | tetap hidup |
| Isian yang sedang diketik kandidat | hilang | utuh |
| Naskah & daftar form | dibekukan ulang | tetap yang lama |
| Kandidat perlu tautan baru | ya | **tidak** |

**Yang bisa dibuka hanya yang BELUM DIJAWAB.** Sekali dijawab, kiriman kedua
memang ditolak — jadi membuka kembali tautan yang sudah dijawab tidak
mengembalikan apa pun, ia cuma memberi kandidat halaman yang menolaknya. Yang
benar untuk kasus itu tautan baru, dan jawaban lamanya tetap tersimpan.

Yang **belum kedaluwarsa** tidak ditolak: memajukan tanggal pada tautan yang
masih hidup adalah cara HRD memperpanjang tenggat yang terlanjur terlalu
pendek, dan menolaknya berarti menyuruh dia menunggu tautannya mati dulu.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Tanggalnya MUTLAK, bukan "+N hari"** — sama seperti `bukaKembaliSesi()`, dan
  memakai `periksaTanggalBuka()` yang sama, jadi tanggal yang tidak ada di
  kalender ikut ditolak.
  > **Berlaku setelah dibangun (9h, jawaban 1):** tanggal + jam WIB, bawaan 23.59;
  > tombolnya **Perpanjang link**, muncul untuk tautan aktif & kedaluwarsa selama belum
  > dijawab, link ditampilkan + Salin (tercatat). Tidak untuk prescreening mode WA.
- **Alasannya TIDAK wajib**, menyimpang dari `bukaKembaliSesi()`. Di sana wajib
  karena membuka kembali sesi tes berarti memberi satu orang waktu tambahan pada
  angka yang disandingkan dengan orang lain. Di sini tidak ada angka yang
  disandingkan: form screening dan ujian tulis tidak dihitung waktunya. Kotak
  alasan wajib untuk hal yang tidak menuntut pembelaan cuma membuat orang
  mengetik "perpanjang" seratus kali.
- **Isi tautannya TIDAK dibaca ulang** dari paket lowongan. Kalau ikut
  diperbarui, orang yang menerima tautannya minggu lalu tiba-tiba menjawab
  pertanyaan yang baru ditambahkan sesudahnya, dan jawaban dua pelamar untuk
  lowongan yang sama berhenti bisa disandingkan.

Masa berlakunya sekarang **angka bebas 1–90 hari**, bukan daftar 3/7/14/30.
Batas bawah 1 hari diminta HRD untuk ujian yang harus dikerjakan hari itu juga;
daftar tetap memaksanya memilih tiga.

#### Tautan screening & jawaban kandidat (20 Agustus 2026)

Halaman kandidatnya ada di `/s/[token]`, di luar `middleware.ts` — sama seperti
`/t/**`. Tombol **Pratinjau** di penyunting HRD tetap ada dan tetap berguna:
naskah yang keliru susunannya sebaiknya ditemukan HRD, bukan orang luar yang
sedang dinilai. Keduanya sengaja **bukan** satu komponen; perubahan kecil pada
layar HRD tidak boleh merembet ke halaman yang dibaca pelamar.

Satu baris `screening_submissions` = **satu tautan beserta jawaban yang masuk
lewatnya**. Tidak dipisah jadi dua tabel karena satu tautan hanya bisa dijawab
sekali.

**Kuncinya bukan kunci sesi tes.** `src/lib/screening-token.ts` menurunkan kunci
sendiri dari `CANDIDATE_TOKEN_SECRET` lewat satu lapis HMAC berlabel tetap, jadi
tanda tangan tautan screening tidak akan pernah sah sebagai tautan tes dan
sebaliknya. Diturunkan, bukan env baru: satu env yang belum diisi akan membuat
seluruh aplikasi gagal start, termasuk halaman tes yang tidak ada hubungannya.
Kalau kunci screening perlu dicabut sendiri, naikkan labelnya — seluruh tautan
screening lama mati seketika, tautan tes tidak tersentuh.

**Membuka tautan tidak mengubah apa pun** kecuali `first_access_at` /
`last_access_at`. Hanya menekan tombol yang mengubah, dan satu-satunya jalannya
`POST /api/screening/[token]`. Pemindai antivirus dan penyaring spam membuka
setiap tautan di dalam pesan sebelum orangnya sempat membaca; kalau membuka saja
sudah berakibat, satu klik mesin bisa mematikan lamaran orang tanpa ada yang
tahu. `first_access_at` dipisah dari `last_access_at` karena "belum pernah
dibuka" adalah satu-satunya pertanda awal bahwa tautannya tidak sampai.

**Naskah DAN daftar formnya dibekukan saat tautan diterbitkan**, bukan saat
dijawab — `agreement_id` beserta baris `screening_submission_forms` disimpan sejak
awal. Kalau dibaca ulang dari paket lowongan saat dijawab, orang yang menerima
tautan hari ini bisa membaca naskah yang baru terbit besok, dan menjawab
pertanyaan yang baru ditambahkan sesudah tautannya dikirim — lalu jawaban dua
orang untuk lowongan yang sama tidak bisa disandingkan lagi. Ini sejalan dengan
sesi tes: mengganti yang aktif tidak mengubah tautan yang sudah terbit.
Ikutannya, naskah dan form yang sudah terkirim **tidak bisa dihapus** (foreign
key `RESTRICT`).

**Sekali dijawab, tidak bisa diubah.** Kiriman kedua ditolak, bukan menimpa —
dijaga lewat syarat `status = MENUNGGU` di dalam perintah tulisnya sendiri, bukan
dengan memeriksa lebih dulu lalu menulis. Dua tombol yang ditekan hampir
bersamaan sama-sama lolos pemeriksaan terpisah. Kalau kandidat memang perlu
mengisi ulang, HRD menerbitkan tautan **baru**; yang lama dimatikan dengan
memajukan masa berlakunya, tidak dihapus.

**`KEDALUWARSA` bukan nilai status.** Ia turunan dari `expires_at` dan jam
sekarang, prinsip yang sama dengan `tahap.ts`. Bawaannya 7 hari, HRD boleh
mengubahnya (1–90), dan halaman kandidat **menuliskan tanggalnya
terang-terangan** dalam WIB — "boleh nanti" tanpa tanggal terbaca sebagai "kapan
saja", dan yang kecewa adalah orang yang datang di hari kedelapan.

**Jenjang jabatan & posisi hanya diwajibkan kalau daftarnya ada isinya.** Kalau
HRD belum memecah daftar lowongan, mewajibkannya berarti menutup form untuk
semua orang, dan yang bisa membukanya kembali cuma HRD. Halaman mengatakannya
apa adanya, bukan menampilkan kotak kosong yang tidak bisa dipilih. Pilihan
kandidat yang berbeda dari yang terbaca sistem **bukan kesalahan** — itu justru
temuan yang perlu dibaca orang.

**Isian diperiksa `periksaIsianKandidat()`, murni, dipakai layar DAN server.**
Kalau layar memakai aturannya sendiri, keduanya pasti menyimpang, dan
penyimpangannya muncul sebagai "sudah saya isi kok ditolak" dari orang yang
tidak bisa memperbaiki apa pun. Diuji `npm run cek:screening`.

**Alasan menolak berupa teks bebas, bukan daftar pilihan.** Daftar alasan baku
untuk tahap ini belum ditetapkan HRD, dan menyusunnya sendiri berarti mengarang
data rekrutmen — angka "separuh menolak karena X" yang X-nya kita sendiri yang
memilih tidak menjawab apa pun.

#### Tombol "buka WhatsApp" (20 Agustus 2026)

Ada di kartu lamaran (`/hrd/lamaran`), sebagai tombol **Kirim form screening**.
Menerbitkan tautan lewat `POST /api/hrd/screening/tautan`, menyusun naskah
pesannya, lalu menyerahkannya ke WhatsApp milik HRD.

**Aplikasi tetap tidak mengirim WhatsApp sendiri.** Yang disiapkan hanya nomor
dan naskahnya; tombol terakhir cuma membuka `wa.me`, dan yang menekan kirim
manusia. Yang tetap dihemat, dan itu sebagian besar kerepotannya: nomor tidak
disalin tangan, naskah tidak diketik ulang, dan **tautan tidak mungkin tertukar
antar kandidat** — yang terakhir itu yang paling berbahaya sebelum tombol ini
ada.

Tombolnya berupa **tautan sungguhan** (`<a target="_blank">`), bukan
`window.open()`: pemblokir jendela sembulan menghentikan yang kedua tanpa
pemberitahuan, dan yang tampak rusak adalah tombolnya.

**Nomor yang bentuknya meragukan tidak ditebak** — `bacaNomor()` di
`src/lib/whatsapp.ts`, murni, diuji `npm run cek:whatsapp`. Yang diterima hanya
nomor ponsel Indonesia (`8` diikuti 8–11 angka lagi) dalam bentuk `08…`, `+62…`,
`62…`, atau tanpa awalan sama sekali. Yang **ditolak** beserta alasan yang bisa
dibaca HRD: memuat huruf, lebih dari satu nomor dalam satu kotak, nomor telepon
rumah/kantor, kode negara lain, dan panjang yang tidak wajar. Bahkan
`081234567890 (WA)` ditolak — membuang huruf yang menempel berarti menebak
bagian mana yang nomornya, dan pada `081234567890 rumah 0215551234` tebakan itu
memilih nomor yang salah tanpa memunculkan apa pun.

Nomor ditampilkan dalam bentuk **internasional** (`+62 812-3456-7890`), bukan
`08…`, karena itulah bentuk yang benar-benar dipakai membuka WhatsApp. Kalau
layar menampilkan `08…` sementara yang dikirim `62…`, HRD tidak punya cara
memeriksa apakah nomornya tertukar.

**Tidak ada nomor bukan penghalang.** Tautannya tetap diterbitkan dan bisa
disalin untuk dikirim lewat email atau saluran lain. Yang belum ada: pengiriman
tautan screening lewat email **dari aplikasi** — itu butuh satu nilai
`JenisSurat` baru supaya kegagalannya ikut tercatat di daftar "belum terkirim",
jadi sengaja belum dikerjakan setengah-setengah.

**Naskah pesannya boleh disunting HRD** sebelum dikirim. Bawaannya dari
`naskahScreeningWa()`, dan tiga hal di dalamnya disengaja: nama pengirimnya
jelas (pesan dari nomor tak dikenal yang memuat tautan adalah bentuk penipuan
paling umum), tanggal batas ditulis terang-terangan, dan **tidak menjanjikan
tes** — menyetujui perjanjian belum berarti lolos, dan kalimat yang menyiratkan
sebaliknya membuat penolakan sesudahnya terasa seperti janji yang ditarik.
`cek:whatsapp` menguncinya.

Keadaan tautan terakhir tampil di kartu lamaran sebagai kolom **Screening WA**,
dihitung `keadaanScreening()` — bukan kolom database, alasan yang sama dengan
`tahap.ts`. Enam keadaan, dan yang penting bedanya dua: **"terkirim, belum
dibuka"** pertanda nomornya salah atau pesannya tidak pernah sampai, sedangkan
**"dibuka, belum dijawab"** cuma orang yang masih ragu. Yang sudah dijawab
**menang atas kedaluwarsa** — jawaban yang sudah masuk tidak hilang karena masa
berlakunya lewat.

Kolomnya hanya muncul kalau tautannya pernah diterbitkan. Menampilkan "belum
dikirim" pada semua lamaran yang bahkan belum discreening cuma jadi derau.

`ApplicationStatus` **tidak** ditambah nilai baru untuk ini. Tahap "sudah
dikirimi tautan" tempatnya di `tahap.ts` bersama dua tahap lain yang belum ada
(menunggu tinjauan, tidak bersedia); menambahkannya sebagai status lamaran
sekarang berarti dua tempat yang menjawab pertanyaan yang sama, dan keduanya
pasti menyimpang.

#### Meninjau jawaban screening (20 Agustus 2026, dipindah 22 Agustus)

**Jendela mengambang di tab "Form masuk"** pada halaman Progress rekrutmen —
komponennya `src/app/hrd/_ui/TinjauJawaban.tsx`.

Halaman tersendiri `/hrd/screening/jawaban` **dihapus** (22 Agustus 2026). Ia
menampilkan daftar yang sama dengan yang sudah ada di tab itu, dan dua daftar
yang menjawab pertanyaan yang sama pasti berselisih angkanya suatu hari — lalu
yang membacanya tidak punya cara tahu mana yang benar. Route API-nya **tetap**
(`/api/hrd/screening/jawaban/[id]`), dan sekarang punya `GET` yang melayani
jendela itu.

**Isi jawabannya dibaca saat jendelanya dibuka**, bukan ikut dimuat bersama
daftar lamaran: satu jawaban memuat seluruh pertanyaan beserta isiannya, dan
memuat itu untuk 300 lamaran berarti mengirim ratusan jawaban ke browser yang
hampir semuanya tidak akan dibuka siapa pun.

Pemetaan baris database → bentuk yang dibaca layar ada di
`src/lib/screening-tampil.ts`, **murni**, satu tempat. Sebelumnya ia menempel
di halaman yang dihapus itu; kalau ikut ditulis ulang di jendela barunya, dua
pemetaan untuk satu bentuk data pasti berselisih suatu hari.

**Lencana merahnya pindah ke menu Progress rekrutmen.** Alasan lencananya tetap
sama seperti surat gagal terkirim: kandidat di tahap ini sudah menyetujui
perjanjian dan sedang menunggu kabar, dan keterlambatannya tidak menimbulkan
keluhan dari siapa pun — orangnya cuma pergi melamar ke tempat lain.

Tiga keputusan: **LANJUT · CADANGAN · TIDAK_LOLOS**, tersimpan di
`screening_submissions` bersama catatan, siapa memutuskan, dan kapan.

**Disimpan pada baris tautannya sendiri, bukan menumpang `applications.note`**
yang sudah dipakai screening CV. Kalau menumpang, "gugur di screening CV" dan
"gugur setelah form WhatsApp" jatuh ke tempat yang sama dan tidak bisa dipisahkan
lagi — padahal pemisahan itulah yang membuat laporan per tahap ada gunanya.

**CADANGAN ikut sebagai nilai, bukan hanya lanjut/tidak.** Orang yang ditahan
karena ada pembanding yang lebih dulu diproses bukan orang yang gagal, dan
menaruhnya di "tidak lolos" menghapus keterangan di titik mana dia ditahan.

**Keputusan LANJUT tidak membuat link tes**, dan itu disengaja. Membuat link
berarti memilih tes apa saja dan berapa lama masa berlakunya — keputusan
tersendiri yang tempatnya di panel pembuatan link. Kalau dijalankan diam-diam
dari sini, kandidat menerima tes yang tidak pernah dipilih siapa pun.

> **21 Oktober 2026:** "Tidak lolos" atas jawaban PRESCREENING membuka jendela
> kabar (Email / WhatsApp / Tidak dikabari) — lihat "Tinjau jawaban, Tinjau
> hasil, menu ⋯, Tidak lolos & Cadangan". Kalimat di bawah tetap berlaku untuk
> tautan form/ujian lama.

**Tidak ada surat yang dikirim dari halaman ini**, sama seperti penandaan tahap
di `pipeline.ts`. Catatan HRD juga tidak pernah sampai ke kandidat.

**Hanya jawaban yang benar-benar masuk yang bisa ditinjau.** Meninjau tautan yang
belum dijawab berarti memutuskan atas isian yang belum ada — dan sesudahnya
jawaban yang datang belakangan tidak akan pernah dibaca siapa pun. Dijaga di
server, bukan hanya dengan menyembunyikan tombolnya.

**Jawabannya ditampilkan apa adanya, tanpa penilaian otomatis.** Tidak ada
penyaring "gaji di atas anggaran" atau semacamnya: batasnya tidak pernah
diberikan HRD, dan menyusunnya sendiri berarti menggugurkan orang memakai angka
karangan. Yang dibedakan hanya pertanyaan wajib yang kosong (ditandai) dari
pertanyaan tidak wajib yang dilewati (biasa).

Isi JSONB `jawaban` **diperiksa saat dibaca, bukan dipercaya**. Baris yang
tersimpan sebelum bentuknya berubah tidak boleh membuat halaman gagal dibuka;
yang tidak dikenali tampil sebagai "(tidak terbaca)" supaya kekeliruannya
terlihat, bukan tersembunyi jadi kotak kosong.

Pilihan kandidat yang **berbeda** dari lowongan yang terbaca sistem ("melamar
sebagai X, memilih Y") ditandai kuning — bukan sebagai kesalahan, melainkan
sebagai temuan yang perlu diperiksa orang.

##### Susunan jendelanya: kepala · isi bergulir · tombol (27 Agustus 2026)

Mengikuti `ui-reference/src/components/ProgressRekrutmenScreen.tsx`. Empat hal
yang jangan diubah tanpa membaca ini:

- **Kepala dan tombol keputusan TIDAK ikut bergulir** (`tinggiTetap` pada
  `Modal`). Pada jawaban panjang, tombol yang terdorong ke bawah membuat orang
  mengira keputusannya belum bisa diambil.
- **Ada tombol silang di kepala.** Esc dan latar gelap memang sudah menutup,
  tapi keduanya tidak terlihat — dan jendela yang jalan keluarnya harus ditebak
  ditutup dengan menutup seluruh tab.
- **Naskah yang disetujui ditampilkan**, tertutup secara bawaan, memakai
  `NaskahTampil` yang sama dengan halaman kandidat — bukan penampil kedua.
  Sebelumnya jendela ini cuma menulis "naskah versi 1", jadi pertanyaan
  "orang ini sebenarnya menyetujui apa" tidak bisa dijawab layar mana pun.
  Yang tampil di bawahnya **tulisan tombol yang benar-benar dia tekan**
  (`labelSetuju`), bukan kalimat karangan layar: naskah dan tombolnya dibekukan
  bersama saat tautan diterbitkan.
- **Satu pertanyaan = satu kartu, bukan satu baris tabel.** Pada tabel dua
  kolom, pertanyaan memakan separuh lebar dan jawaban panjang terjepit di
  separuh sisanya — padahal justru jawabannya yang dibaca.

**Judul form disebut sekali di tiap pergantian form**, bukan di tiap kartu:
"Form: X" dua belas kali berturut-turut cuma derau, sedangkan yang perlu
terlihat tempat pergantiannya. **Penomorannya tetap MENYELURUH** — mockup
menomori ulang per form, dan itu justru yang sudah ditolak alasannya di atas.

**Ketiga tombol keputusan berlatar penuh** (merah · biru · hijau). Dua di
antaranya dulu bergaris tepi, dan tombol bergaris tepi hanya terbaca sebagai
tombol kalau ada kartu putih di belakangnya — yang justru tidak ada. Keputusannya
sendiri boleh diubah dan tidak mengirim apa pun, jadi tidak ada yang perlu
diredupkan supaya tidak tertekan. Warna `CADANGAN` mengikuti lencananya —
sejak mockup Oktober 2026 **cokelat tanah** (`soil`), menggantikan `sky`, dan
**bukan** amber: satu hal dengan dua warna di dua layar membuat orang mengira
keduanya berbeda.

**Tiga hal di mockup yang sengaja TIDAK diambil:**

- **Isian bawaan karangan.** Mockup memasang "Rp 10.000.000", "Ya", dan
  "Segera (Immediate)" sebagai nilai cadangan kalau datanya kosong. Itu
  mengarang jawaban orang, dan tidak ada error yang muncul saat terjadi. Yang
  benar tetap: kosong ditulis kosong, dan yang **wajib tapi kosong** dibedakan
  dari yang boleh dilewati.
- **Empat pertanyaan tetap di kotak atas** (gaji, tanggal masuk, relokasi,
  portofolio). Pertanyaan di sini disusun HRD per form, jadi belum tentu ada —
  kotak tetap akan kosong terus untuk lowongan yang tidak menanyakannya.
- **`window.confirm` sebelum "Tidak lolos".** Kotak bawaan peramban tidak bisa
  menyebut nama orangnya, dan keputusannya sendiri masih bisa diubah.

Yang **belum** ada:

- ~~Pengiriman tautan screening lewat email dari aplikasi~~ — **sudah ada sejak
  22 Agustus 2026**, beserta `JenisSurat.TAUTAN_SCREENING` supaya kegagalannya
  ikut tercatat di "Surat belum terkirim". Lihat "Tindakan massal" di bawah.
  Mengirim ulang dari halaman itu memakai **tautan yang sama**, bukan tautan
  baru — menyimpang dari undangan tes, dan menyimpangnya beralasan: tanda tangan
  link tes memang tidak bisa disusun ulang (tidak pernah disimpan), sedangkan
  tanda tangan tautan screening adalah HMAC atas `tokenId` yang tersimpan, jadi
  server bisa menyusunnya kembali. Kuncinya sendiri dari env, bukan dari
  database — bocornya isi database tetap tidak cukup untuk mengarang tautan.

### Inbox → Lolos CV (prescreening + SoW) → Psikotes (20 Oktober 2026)

Keputusan HRD yang final: `docs/keputusan-alur-ui-2026-10.md` (bagian 1–7 & 10),
tampilannya `docs/mockup/progress-rekrutmen/`. **Kalau berkas ini dan dokumen
keputusan itu berselisih, dokumen keputusan yang menang.** Ia membalik sebagian
keputusan 29 Agustus dan 22 September 2026 — bagian yang dibatalkan ditandai
"tidak berlaku lagi" di tempatnya masing-masing.

#### Pola "pindah dulu, kirim di tab tujuan"

```
masuk tab (lolos tahap sebelumnya)
  → belum dikirim → menunggu kandidat → perlu ditinjau
  → Lolos (pindah ke tab berikutnya) | Tidak lolos | Mengundurkan diri | Cadangan
```

- **"Lolos" hanya memindahkan, tidak pernah mengirim.** Tombol kirim ada di tab
  TUJUAN: prescreening dikirim dari Lolos CV, link psikotes dari **Psikotes**
  (pindah dari Lolos CV).
- Label tab "Belum screening" → **Inbox**, "Interview & form" → **Interview**.
  Kunci (`BELUM_SCREENING`, …), enum, dan alamat tidak berubah.

#### Prescreening + SoW di tahap Lolos CV

- **Prescreening** = form tes awal per lowongan, sebelum psikotes. Berbeda dari
  form data diri (tetap ikut undangan interview) dan ujian tulis (sesudah
  psikotes).
- **SoW** = nama baru "Naskah ketentuan" — LABEL saja (layar HRD, halaman
  kandidat, pesan WA/email). Tabel `agreement_docs`, kolom `naskah_id`, dan
  nama fungsi tidak berubah.
> **Tidak berlaku lagi sejak 20 Oktober 2026 (siang)** — SoW tidak lagi menentukan tahap: lowongan tanpa prescreening melewati Lolos CV apa pun SoW-nya, termasuk mode aplikasi. Lihat
> "Prescreening lewat WhatsApp (20 Oktober 2026, siang)".

- **Satu tautan berisi SoW + prescreening** (`JenisTautan.PRESCREENING`, nilai
  di ekor). Lowongan ber-SoW tanpa prescreening tetap menerbitkan tautan ini —
  isinya SoW saja. **Tautan `FORM` (form data diri) tidak lagi membawa naskah**;
  yang terbit sebelum tanggal ini tetap memegang naskahnya yang dibekukan.

##### `ScreeningForm.peran` menggantikan boolean `ujian`

`enum PeranForm { FORM, UJIAN, PRESCREENING }`. Satu tabel `screening_forms`
untuk ketiganya — alasannya sama dengan ujian tulis: satu mesin versi, satu
jalur pembekuan, satu pemeriksa jawaban. Boolean kedua di samping `ujian`
membuka kombinasi yang tidak berarti apa pun (keduanya `true`), dan yang tidak
berarti apa pun tetap bisa tersimpan tanpa error.

- Migrasi `20261020120000_prescreening_sow` mengisi `peran = 'UJIAN'` untuk
  seluruh `ujian = true`; sisanya `FORM`.
- **Kolom `ujian` LAMA tidak di-drop** di migrasi itu — kode lama yang masih
  hidup selama jeda deploy tetap bisa membacanya. Ia sudah tidak ada di skema
  Prisma dan tidak dibaca apa pun; drop di migrasi berikutnya. `migrate dev`
  akan mengusulkan drop-nya — itu memang langkah berikutnya, bukan kekeliruan.
- Aturan lama tetap: peran ditetapkan saat baris dibuat dan **tidak bisa
  diubah** (`simpanDrafForm()` membacanya dari barisnya sendiri).
- Jenis (`jenisId`) hanya wajib untuk peran FORM; prescreening tidak berjenis.
- `simpanPaketScreening()` menerima `prescreeningAkarIds` dengan aturan yang
  sama dengan ujian: **tidak disebut = jangan sentuh**, bukan kosongkan.
- Dokumen & Form: tab **SoW** · **Prescreening** (baru) · Form data diri ·
  Tes teknis · Pemetaan · Template WhatsApp. Pemetaan jadi **empat kiriman**:
  Lolos CV (SoW + prescreening) · Psikotes · Tes teknis · Form data diri.

##### Kunci pilihan ganda — opsional, tidak pernah menggugurkan

`ScreeningQuestion.kunci String[] @default([])` (daftar kosong = tanpa kunci;
bukan nullable karena Prisma tidak mendukung list opsional, artinya sama).

- Hanya pada peran **PRESCREENING** dan bentuk `PILIHAN_SATU`/`PILIHAN_BANYAK`/
  `YA_TIDAK`; kunci harus ada di daftar pilihannya. `periksaFormTerbit()`
  menolak selebihnya, `rapikanDraf()` membuangnya saat simpan.
- Dibaca jadi **"benar X dari Y"** + tanda benar/salah per soal
  (`nilaiPilihanGanda()`, `cek:screening`). PILIHAN_BANYAK benar hanya kalau
  himpunannya sama persis (setengah benar tidak ada — aturan CFIT); soal
  berkunci yang tidak dijawab dihitung salah dan tetap di penyebut.
- **Tidak pernah menggugurkan otomatis**, dan tidak ada perhitungan lain yang
  memakainya.
- **Tidak boleh sampai ke browser kandidat** — alasan yang sama dengan kunci
  CFIT. `isiTautan` (select halaman `/s/[token]`) sengaja TIDAK memuatnya;
  select sisi HRD (`isiForm`, `isiJawaban`) memuatnya.

##### Halaman kandidat: jawaban dulu, SoW di akhir, tersimpan di kedua pilihan

Isian baku → form → **SoW di akhir** → dua tombol (`labelSetuju` /
`labelTolak`). Centangan "saya menyetujui perjanjian di atas" **dibuang**: tombol
yang ditekan di bawah SoW itulah pilihannya.

- **"Tidak bersedia" pada tautan ber-SoW ikut menyimpan jawaban**
  (`simpanPenolakan(…, isian)`), diperiksa `periksaIsianKandidat()` yang sama
  dengan persetujuan. Tanpa SoW perilakunya tetap seperti dulu: berhenti, tanpa
  jawaban, tombolnya tetap "Kirim jawaban".
- **"Sudah dijawab" bukan lagi `status = SETUJU`.** Yang berjawaban =
  `SETUJU`, atau `TIDAK_BERSEDIA` dengan `namaDiisi` terisi — satu syarat,
  `SUDAH_DIJAWAB` / `sudahDijawab()` di `screening-link.ts`. Tinjauan, hitungan
  "menunggu tinjauan", dan tab Prescreening di Tinjau hasil membacanya.
- **"SoW tidak disetujui" = keterangan saja** (lencana & kotak amber). Keputusan
  tetap di HRD; tombol lanjut tetap tersedia, dan orangnya TIDAK pindah ke
  Tidak lolos sebelum ada yang membaca jawabannya.
- **Catatan wajib untuk Tidak lolos** di Tinjau jawaban — dijaga di
  `tinjauJawaban()` juga, bukan cuma tombolnya.

#### Tahap yang tidak dipakai lowongan DILEWATI otomatis

`tahap.ts` menerima `paket: PaketTahap | null` (`{ sow, prescreening, tes,
ujian }`) menggantikan `adaUjian`. Sumbernya `RingkasLowongan.memakai` dan
`paketTahapLowongan()` — dihitung dari yang **dipilih** di pemetaan, terbit
atau belum (tahap yang isinya belum terbit tetap terlihat di tabnya, tidak
dilewati diam-diam).

> **Tidak berlaku lagi sejak 20 Oktober 2026 (siang)** — baris pertama tabel di bawah: yang menentukan sekarang hanya `paket.prescreening` (mode WhatsApp: lowongan punya template; mode aplikasi: ada form prescreening dipasang), bukan SoW. Lihat
> "Prescreening lewat WhatsApp (20 Oktober 2026, siang)".

| Lowongan | Kandidat Lolos CV (belum ada kiriman) masuk |
|---|---|
| memakai SoW atau prescreening | **Lolos CV** |
| tanpa keduanya, punya psikotes | **Psikotes** · belum dikirim link |
| tanpa keduanya & tanpa psikotes, punya ujian | **Tes teknis** |
| tanpa apa pun | **Interview** — menggantikan "Jadwalkan interview langsung" |
| **belum dipetakan** (`paket = null`) | Lolos CV — **tidak ada yang dilewati** |

**Jejak pengiriman menang atas pemetaan.** Selama belum ada yang dikirim,
lewat-tidaknya dihitung dari pemetaan saat ini; begitu ada jejak (tautan
prescreening, sesi tes, tautan ujian), jejak itu yang menentukan. Kalau dibalik,
HRD yang mengubah paket satu lowongan memindahkan orang yang sedang mengerjakan
tesnya — tanpa satu pun error. `cek:tahap` mengunci: mengganti pemetaan tidak
pernah menarik orang MUNDUR dari jejaknya, dan `paket = null` tidak pernah
melompati tahap. Satu pengecualian lama tetap: tes teknis SESUDAH psikotes
dibaca dari `paket.ujian` (dulu `adaUjian`) — **kecuali untuk yang sudah
melewatinya** (H7c, temuan P10): belum ada tautan ujian DAN (sudah dijadwalkan
interview, ATAU `test_sessions.ujian_saat_lolos = false`, salinan
`paketTahapLowongan().ujian` yang ditulis `setHiringDecision()` saat "lanjut
interview"). Lowongan yang menambah tes teknis sesudahnya tidak menarik mereka
mundur. NULL = keputusan lama, dibaca seperti dulu + aturan jadwal. `cek:tahap`
mengunci invariannya atas seluruh bentuk × pemetaan.

- `tujuanSetelahLolosCv(paket)` — dipakai pop-up Pindahkan untuk kotak "Yang
  terjadi setelah disimpan" — MEMANGGIL `tahapLamaran()`, bukan menyalinnya;
  `cek:tahap` memastikan keduanya sepakat untuk 17 pemetaan.
- **"Loloskan ke Psikotes" dari Lolos CV (9g, Tahap 1)** — `bolehPindahPsikotes()`
  (`tidak-lolos.ts`), aksi `PINDAH_PSIKOTES` route lamaran. Mode WhatsApp boleh
  tanpa keputusan sebelumnya: perpindahannya sendiri yang menulis LANJUT
  (`putuskanPrescreeningWa()`), jadi gerbang di bawah terbuka dengan sendirinya.
  Mode aplikasi tetap memerlukan "Lanjut": hanya setelah kandidat menjawab, dan
  pindahnya = `tinjauJawaban(LANJUT)`. Gerbangnya sendiri tidak berubah.
- **Gerbang link psikotes dijaga SERVER** (*SoW bukan syarat lagi sejak
  20 Oktober 2026 siang — hanya prescreening, mode apa pun*): `terbitkanLinkTes()` menolak (409)
  kalau lowongan memakai SoW/prescreening dan prescreening belum diputuskan
  LANJUT (`bolehKirimPsikotes()`, fungsi yang sama dengan layar). Tautan FORM
  lama berkeputusan LANJUT dihitung gerbang yang sudah dilewati. Satu-satunya
  yang melewatinya: formulir **Input lamaran** tahap Psikotes
  (`lewatiGerbang: true`) — HRD menyatakan tahap sebelumnya diproses di luar
  aplikasi, dan catatannya memuat penanda itu.
- `jadwalkanInterviewLangsung()` tetap ada, **hanya untuk kandidat yang tabnya
  terhitung Interview tanpa sesi** (dijaga lewat `bacaTabSatuLamaran()`).
  Tombolnya "Atur jadwal & kirim" di tab Interview. `PINDAH_INTERVIEW` dan
  `pindahKeInterview()` **dibuang**. Sesi tanpa tes yang sudah ada tetap
  terbaca di Interview.

#### Keadaan per baris + chip saringan berhitung

`KeadaanBaris` + `KEDALUWARSA`. Tab Lolos CV & Psikotes punya chip **Semua ·
Belum dikirim · Menunggu kandidat · Perlu ditinjau · Kedaluwarsa**
(`KEADAAN_BERCHIP`), angkanya dari server — `ringkasTabCorong()` sekarang juga
mengembalikan `perKeadaan` dan `idPerKeadaan`, dan saringan `?keadaan=`
dipotong dari daftar id SEBELUM dibagi per halaman. Chip tidak terbawa ke tab
lain dan ikut lepas saat posisi diganti. `cek:tahap` mengunci bahwa setiap
baris di kedua tab masuk salah satu chip.

- **Sesi psikotes kedaluwarsa tanpa keputusan pindah dari Tidak lolos ke
  Psikotes** (keadaan Kedaluwarsa) — tidak ada yang memutuskan orang itu gagal,
  dan "Buka kembali" memang ada di tab Psikotes. Sesi yang DIBATALKAN tetap di
  Tidak lolos. `SesiUntukTahap.expiresAt` ikut dibaca: link yang lewat masa
  berlaku tanpa pernah dibuka masih berstatus PENDING.
- Tautan prescreening yang kedaluwarsa tanpa dijawab **tetap di Lolos CV**
  (berbeda dari tautan form lama, yang jatuh ke Tidak lolos).
- `bacaCorongRingkas()` membaca `screenings take: 8` (tiga jenis) — angka yang
  sama dengan `ISI_LAMARAN`. Pemetaan baris → `LamaranUntukTab` satu tempat:
  `untukTab()` di `hitung-tab.ts`, dipakai angka tab, baris di `page.tsx`,
  dashboard `/hrd`, dan `bacaTabSatuLamaran()`.

#### Pop-up "Pindahkan ke Lolos CV" — `_ui/PindahLolosCv.tsx`

SATU komponen untuk tombol baris (1) dan tindakan massal (banyak),
menggantikan dua jendela "Tandai lolos CV" (yang massal dulu mengenakan satu
posisi ke semua orang). Posisi **wajib per kandidat** (usulan dari subjek
terisi & ditandai; yang tak cocok amber beserta alasannya), WA opsional
dibacakan `bacaNomor()`, "Terapkan satu posisi ke semua", kotak "Yang terjadi
setelah disimpan". Simpan mati selama ada yang kosong. Tidak mengirim apa pun;
`massal()` sekarang menerima badan per kandidat.

#### Jendela kirim & template per lowongan (bagian 6) — `_ui/JendelaKirim.tsx`

> **Tahap H3 (20 Oktober 2026) mengubah dua hal di bawah** — lihat "Template
> pesan — Tahap H3": (1) "Kalimat terkunci tetap dikunci" **berakhir** — "24
> jam" dan "mohon tidak diteruskan" sekarang PERINGATAN, dengan sadar; yang
> tetap ditolak `{{link}}` hilang, nama asli tes, `{{tenggat}}`, dan lama
> berlaku dalam hari/minggu/bulan. (2) Undangan psikotes & penolakan **hanya
> punya template UMUM** — "perbarui template default lowongan ini" berganti
> "perbarui template umum" untuk keduanya. Prescreening tetap per lowongan.

Satu jendela untuk 1 atau banyak kandidat: prescreening dan link psikotes.
Kabar penolakan memakai potongan yang sama (`_ui/JendelaKeluar.tsx`).

- **Template per jenis × saluran × lowongan**, tabel `template_kiriman`
  (`sasaran` unik = `kunciSasaran()`; bukan `@@unique` atas kolom nullable,
  karena Postgres menganggap dua NULL berbeda). Tanpa baris lowongan, yang
  dipakai **template umum** = naskah yang SUDAH ADA di kode (`naskahBawaan()`:
  `naskahTesWa()`, `naskahScreeningWa()`, isi surat prescreening & penolakan
  yang dipindah ke `template-kiriman.ts`). Jendelanya menyebut sumbernya.
- Penanda `{{nama}} {{posisi}} {{link}} {{tenggat}}`; `{{link}}` wajib (dan
  dilarang di penolakan). **Kalimat terkunci undangan psikotes tetap dikunci**:
  "Link berlaku sampai 24 jam ke depan" (bunyi lama "Tautan … kedepan" tetap
  dikenali, `KALIMAT_DISARANKAN_LAMA`), "mohon tidak diteruskan kepada orang
  lain", tanpa nama asli tes, tanpa "N hari", tanpa `{{tenggat}}` — tampil abu
  bergembok, ditolak saat simpan DAN saat kirim (`periksaTemplateKiriman()`,
  satu pemeriksa; `cek:undangan`). Template umum psikotes yang diisi =
  `naskahTesWa()` apa adanya.
- Suntingan berlaku untuk **pengiriman ini saja** (bawaan) atau **template
  default lowongan ini**.
- **Teks yang benar-benar terkirim disimpan per kandidat** (`kiriman_kandidat`),
  termasuk suntingan sekali pakai — **dengan `{{link}}` belum diganti**:
  tautan adalah kunci, dan menyimpannya utuh membuat bocornya database cukup
  untuk mengerjakan tes atas nama orang. "Kirim ulang" di Surat belum terkirim
  memakai teks tersimpan itu (`teksEmailTerakhir()`), kalau ada.
- **WhatsApp tidak pernah terkirim otomatis.** Banyak kandidat = **antrean**:
  satu "Buka WhatsApp" per orang, status "Dibuka jam" (`DIBUKA_WA`, bukan
  terkirim), nomor tak terbaca ditawari email. Tautannya terbit saat antrean
  disiapkan, jadi **antrean disimpan `LamaranList`**, bukan jendelanya —
  menutup jendela tidak menghilangkannya (bilah "Antrean WhatsApp … lanjutkan").
- Ini **membatalkan "link tes lewat WA hanya untuk satu kandidat"** — untuk
  ketiga jenis kiriman ini saja; WA undangan interview tidak berubah.
- Email tetap satu permintaan per kandidat, berurutan, `KonfirmasiKirim` sebelum
  berangkat. Antrean per jam **belum** — menunggu Vercel Pro (Tahap 5). Halaman
  pengelolaan template **sudah ada sejak Tahap H3** (`/hrd/template-pesan`).

##### Antrean WhatsApp bertahan setelah halaman dimuat ulang (20 Oktober 2026)

Sebelumnya antrean hanya hidup di memori `LamaranList`: memuat ulang halaman
membuangnya, sementara tautannya sudah terbit — tautan hidup yang tidak pernah
sampai ke siapa pun, tanpa satu layar pun yang menyebutnya.

`StatusKiriman.DISIAPKAN_WA` (ekor enum, migrasi
`20261020150000_antrean_wa_tersimpan`) dicatat saat butir masuk antrean —
`KIRIM` saluran WhatsApp di route `kiriman`, dan penolakan lewat WhatsApp di
route lamaran. Saat halaman dibuka, `antreanTersimpan()` (`action: 'ANTREAN'`)
menyusun ulang butir yang belum dibuka.

Lima hal yang jangan diubah tanpa membaca ini:

- **Tautannya TIDAK ikut dimuat bersama antrean.** Butir tersimpan bertombol
  "Siapkan pesan", yang memanggil `tautanAntrean()` (`action: 'TAUTAN_WA'`):
  tautannya **disusun ulang** (`rebuildCandidateLink()` /
  `rebuildScreeningLink()`), bukan diterbitkan baru. Syaratnya sama dengan
  "Lihat link tes": harus ada yang menekan tombolnya, dan **link tes dicatat di
  `review_logs`** beserta siapa yang membukanya. Tautan prescreening tidak punya
  sesi tempat mencatatnya; jejaknya baris DIBUKA_WA sesudahnya.
- **"Buka WhatsApp" baru muncul SESUDAH "Siapkan pesan"**, sebagai `<a
  target="_blank">` sungguhan. Membuka WhatsApp langsung dari dalam `fetch`
  dihentikan pemblokir sembulan.
- **Per AKUN** — yang ditawarkan hanya baris DISIAPKAN_WA milik akun yang
  masuk; DIBUKA_WA dari akun mana pun menggugurkannya. **7 hari** saja.
- **Yang tautannya sudah tidak layak tidak ditawarkan**: sesi tes yang bukan
  `PENDING` atau lewat masa berlaku, tautan prescreening yang sudah dijawab atau
  kedaluwarsa. Yang sudah dibuka kandidat berarti sudah sampai lewat jalan lain.
- **`antreanTersimpan()` tidak pernah melempar** — termasuk selama migrasinya
  belum dijalankan. Fitur tambahan tidak boleh mematikan Progress rekrutmen.

Belum ada tombol "buang dari antrean": butir gugur sendiri setelah 7 hari, saat
tautannya mati, atau saat dibuka.

##### Batas email 150 sekaligus (20 Oktober 2026, sementara)

`BATAS_EMAIL_SEKALI` dan `pesanBatasEmail()` di `template-kiriman.ts` (murni,
`cek:undangan`). Dua lapis dengan arti yang sedikit berbeda, dan keduanya
disengaja:

| Lapis | Yang ditolak |
|---|---|
| layar (`JendelaKirim`, `JendelaKeluar`) | lebih dari 150 penerima email **sekaligus** — tombolnya tetap tampil, penolakannya dibaca |
| server (`jatahEmailHabis()`) | **surat apa pun** ke-151 dalam **60 menit terakhir**, dari akun HRD mana pun |

Server tidak bisa menjaga "sekaligus": pengiriman berangkat satu permintaan per
kandidat. Penolakan yang suratnya sedang dimatikan lewat env tidak memakan
jatah. Antrean per jam yang sesungguhnya menyusul di Tahap 5.

###### Jatah habis: surat tertahan, tidak ditolak di muka (6 November 2026, keputusan pemilik)

Membalik "diperiksa sebelum apa pun ditulis" (BUG-014). Ditemukan uji E2E:
"Kirim ulang undangan" dan penolakan dari halaman sesi tidak memeriksa jatah sama
sekali, undangan interview dilewati tanpa jejak lalu menjawab berhasil, dan yang
ditolak di muka tidak pernah masuk "Surat belum terkirim".

Satu pemeriksa, `jatahEmailHabis(sebutan)` di `kiriman.ts`, dipakai
`(await jatahEmailHabis(nama)) ?? (await kirimX(...))` di setiap jalur, lalu
dicatat `catatKirim()` seperti kegagalan lain (`sebab = 'JATAH'`). Kalimatnya satu:
"Surat ke X belum terkirim: jatah email 150/jam habis, coba lagi setelah pukul
HH.MM." (`pesanJatahHabis()`, `jamJatahLonggar()`, murni; `cek:undangan` mengunci
bunyinya dan bahwa setiap berkas di `JALUR_KIRIM` memakainya). Uji:
`uji/e2e9j/g-jatah.spec.ts`.

- **Tindakannya tetap jalan** (link terbit, keputusan tersimpan, jadwal tersimpan);
  hanya suratnya yang tertahan. Tanpa sasaran tidak ada yang bisa dikirim ulang.
- **Baris yang suratnya tertahan berlencana "Surat tertahan · jatah habis"**
  (keadaan `SURAT_TERTAHAN`), bukan "menunggu kandidat" — di Lolos CV, Psikotes & Tes
  teknis, dan Interview, sampai suratnya benar-benar terkirim. Dibaca dari
  `mail_delivery` (`SURAT_TERTAHAN_SELECT`) lamaran/sesi itu; kandidat yang sudah
  mengisi data diri atau memulai tes tidak ditimpa, karena ia sudah memegang linknya.
  Menunggu HRD, chipnya hanya tampil kalau berisi. Jenisnya disebut di select, bukan
  semua: kode rilis 1 tidak mengenal `PEMBATALAN_INTERVIEW`. `cek:tahap` menguncinya.
- **Jatah dihitung SATU tempat: `mail_delivery`** (`waktuEmailSejamIni()`), seluruh
  jenis surat, kecuali baris `sebab = 'JATAH'` — surat yang tertahan tidak pernah
  berangkat, jadi tidak boleh memperpanjang jatah yang menahannya (`OR` karena `not`
  Prisma ikut membuang `sebab` kosong). Batas hosting berlaku per akun, bukan per jenis
  surat. Baris `kiriman_kandidat` yang tertahan berstatus `GAGAL`; yang `DIMATIKAN`
  hanya surat yang dimatikan env.
- **"Kirim ulang" dari Surat belum terkirim ditolak (409) selagi habis**, sebelum
  apa pun: undangan tes di sana menerbitkan link baru, dan mematikan link lama
  demi surat yang tidak berangkat tidak ada gunanya.
- **Surat hasil ke user & undangan ke penilai ikut tertahan** (6 November 2026, membalik
  "selalu dicoba"), satu baris per penerima, dikirim ulang dari Surat belum terkirim.
  `cek:undangan` (`JALUR_KIRIM`) memindai seluruh `src/`: pemanggil pengirim surat
  yang belum memakai `jatahEmailHabis` membuatnya gagal.
- **Jalur interview (rilis 2): surat kandidat, tiap penilai, dan pembatalan kalender
  ikut tertahan**, satu baris per penerima. Revisi kalender pembatalan naik sekali; kirim
  ulang memakai revisi yang sama.
- **Jendela jadwal (massal & ulang) tetap menahan di muka** kalau suratnya melebihi sisa
  jatah (`ringkasJatah()`): di sana belum ada tindakan apa pun, jadi HRD bisa membagi
  kirimannya. Yang masuk Surat belum terkirim adalah yang lolos penegasan itu lalu
  berpapasan dengan jatah habis di server.

###### Antrean WhatsApp dimuat cepat (6 November 2026)

`antreanTersimpan()` hanya memuat butir yang masih perlu dibuka: kueri menyaring umur
7 hari dan lamaran yang sudah keluar (kecuali penolakan), lalu butir yang sudah dibuka
dibuang. Bahannya dibaca SEKALI untuk seluruh butir (`muatBahanButir()`), lalu dinilai
`nilaiButir()` — fungsi yang sama dengan `periksaButir()` satu butir, jadi layar dan
tombol "Siapkan pesan" tidak bisa berselisih. Data tidak dihapus. Terukur 200 butir median
±1,4–1,8 detik di staging. `kenal` = butir yang sudah tampil, yang tetap dibawa supaya
layar bisa menyebut kenapa ia gugur. `cek:undangan` melarang kueri per butir kembali.
Hitungan produksi: `docs/rencana/kueri-antrean-wa-produksi.sql`.

Pengiriman berurutan di kedua jendela menampilkan kemajuan (`3/12`) dan
menahan orang meninggalkan halaman — `useTahanKeluar()` di `_ui/`, hook yang
sama dengan tindakan massal Progress rekrutmen.

Penolakan **tetap di jendelanya sendiri** (`JendelaKeluar`, keputusan HRD
20 Oktober 2026): alasan, "Tidak dikabari", dan tahap gugur hanya ada di sana.
Yang memang sama — pesan per lowongan, antrean, batas email — dipakai bersama.
- **WA undangan interview (22 September 2026) TIDAK ikut berubah** — masih
  pustaka `wa_templates` tanpa template per lowongan. Kalau HRD meminta
  dipindah ke pola ini, itu pekerjaan tersendiri.

#### Tidak lolos & Mengundurkan diri — di setiap tahap

- **Mengundurkan diri** lewat menu ⋯ di setiap tab perjalanan:
  `ApplicationStatus.MENGUNDURKAN_DIRI` (ekor enum), `tahapKeluar` (kunci tab,
  dihitung server lewat `bacaTabSatuLamaran()` saat tombolnya ditekan),
  `keluarPada`, `keluarAlasan`, `statusSebelumMundur`. **Tautan yang masih
  hidup tidak disentuh** (keputusan HRD), jadi "Batalkan mengundurkan diri"
  mengembalikan orangnya persis ke tempat semula. Menolak penawaran tetap jalan
  lama ke tab yang sama.
  **Alasannya dropdown wajib (9h jawaban 7, Tahap 1)** — daftar sementara di
  `prisma/data/alasan-mundur.json`, dibaca `src/lib/alasan-mundur.ts` (murni,
  `cek:masuk`), terpisah dari alasan Tidak lolos; "Lainnya" wajib catatan. Kode
  di `alasan_mundur` (TEKS, bukan enum — daftar berubah tanpa migrasi), label +
  catatan di `keluarAlasan`. `keluarAlasan` lama (teks bebas) tetap ditampilkan
  apa adanya. Mengganti/membuang KODE di berkas membuat baris lama tampil
  sebagai kode mentah — `cek:konsistensi` §12 menyebutnya.
- **Tidak lolos** lewat jendela berpilihan kabar: Email (honor
  `MAIL_PENOLAKAN_AKTIF` seperti dulu) · WhatsApp (antrean) · Tidak dikabari;
  template penolakan ~~per tahap~~ **satu bunyi di tahap mana pun sejak 21
  Oktober 2026** (lihat bagian tanggal itu). Alasan opsional
  di Inbox, **wajib kalau sudah ada hasil yang ditinjau** — dijaga server.
  `tahapKeluar` ikut dicatat (`ABAIKAN`, `TOLAK_SEBELUM_TES`) dan tampil
  "gugur di …". ~~`BUKA_LAGI` mengosongkannya~~ — "Buka lagi" dihapus 30 Okt 2026 (9i).
- Tidak lolos **massal** hanya untuk yang belum punya hasil: Inbox, Lolos CV
  yang belum menjawab, Psikotes yang belum mulai. Yang tidak memenuhi disebut
  namanya.

#### Data yang sudah berjalan

| Keadaan sebelum 20 Oktober | Sesudahnya |
|---|---|
| Punya sesi tes (termasuk sesi tanpa tes) | tab tidak berubah, kecuali sesi kedaluwarsa tanpa keputusan (Tidak lolos → Psikotes) |
| Tautan FORM lama tanpa sesi berkeputusan LANJUT | Lolos CV → **Psikotes** (belum dikirim link) — tombolnya sekarang di sana |
| Lolos CV tanpa sesi, lowongan tanpa SoW & prescreening | → **Psikotes** · belum dikirim link |
| Lolos CV tanpa sesi, lowongan **ber-SoW** | ~~tetap Lolos CV; link psikotes ditolak~~ — **tidak berlaku lagi** (20 Okt siang): tanpa prescreening → Psikotes |
| Lolos CV tanpa posisi | tetap Lolos CV |

#### Urutan terbit

**`npm run db:deploy` SEBELUM kode baru di-deploy.** Kode baru membaca
`peran`, `kunci`, `tahap_keluar`, dan dua tabel baru; tanpa migrasinya setiap
halaman yang membacanya gagal.

Migrasi kedua hari itu, `20261020150000_antrean_wa_tersimpan` (satu nilai enum
`DISIAPKAN_WA`), juga dijalankan lebih dulu. Tanpanya halaman tetap terbuka —
`antreanTersimpan()` dan `catatKiriman()` menelan kegagalannya — tapi antrean
WhatsApp tidak tersimpan dan tidak bisa dilanjutkan setelah muat ulang.

### Tinjau jawaban, Tinjau hasil, menu ⋯, Tidak lolos & Cadangan (21 Oktober 2026)

Keputusan HRD bagian 4, 5, dan 7 (`docs/keputusan-alur-ui-2026-10.md`),
tampilannya mockup `LolosCV-TinjauJawaban`, `Psikotes-TinjauHasil`,
`Inbox-TidakLolos`, dan menu ⋯ di `LolosCV`. Dua keputusan HRD yang diambil
saat merencanakannya, dan keduanya jangan dibalik tanpa menanyakan:

- **Cadangan = penanda UMUM** di tab mana pun — bukan diarahkan ke mekanisme
  tiap tahap.
- **Template penolakan SATU bunyi di tahap mana pun.** Template berbeda per
  posisi menyusul lewat halaman pengelolaan template; HRD sendiri yang akan
  menentukannya.

#### Satu aturan untuk "Tidak lolos": `src/lib/tidak-lolos.ts`

**Murni**, diuji `npm run cek:tahap`, dipakai layar DAN server. Bahannya
disusun SATU fungsi, `dasarTidakLolos()` di `hitung-tab.ts`, untuk halaman
Progress rekrutmen (per baris, jadi `LamaranItem.tidakLolos` dan
`tidakLolosMassal`) maupun route lamaran (dibaca ulang saat tombolnya ditekan).

| Keadaan | Jalur (`action` route lamaran) | Alasan |
|---|---|---|
| Inbox; Lolos CV belum menjawab; Psikotes belum dikirim link | `ABAIKAN` | opsional |
| Lolos CV, prescreening **sudah dijawab** | `TOLAK_PRESCREENING` — `tinjauJawaban(TIDAK_LOLOS)` | wajib |
| Psikotes, link belum disentuh | `TOLAK_SEBELUM_TES` — sesinya dibatalkan | wajib (aturan 22 Sep) |
| Psikotes, **kedaluwarsa** tanpa satu pun tes selesai (formulir sudah diisi / tes sempat dimulai) — sejak 2 November 2026, permintaan HRD | `TOLAK_SEBELUM_TES` — sesinya dibatalkan; boleh massal | wajib |
| Psikotes, **sedang dikerjakan** (link masih hidup) | **ditolak** — "tunggu selesai" | — |
| Psikotes selesai (atau kedaluwarsa dengan tes yang selesai) | `TOLAK_HASIL_TES` — `setHiringDecision(REJECTED)` | wajib |
| Tes teknis s.d. Bergabung | `ABAIKAN` (IGNORED menang atas jejak) | wajib |
| Cadangan | `ABAIKAN` | wajib kalau sudah ada hasil |

"Sudah ada hasil yang ditinjau" = prescreening dijawab, ada tes yang selesai,
atau ujian dijawab (`adaHasilDitinjau()`).

Lima hal yang jangan diubah tanpa membaca ini:

- **Server memeriksa ulang jalurnya** dengan `pilihTidakLolos()` dan menolak
  (409) kalau berbeda dari yang diminta. Sebelumnya `ABAIKAN` tidak memeriksa
  apa pun: panggilan langsung bisa menutup lamaran orang yang sedang
  mengerjakan psikotes, karena IGNORED menang atas jejak apa pun.
- **Keempat jalur memakai satu `kabariPenolakan()`** di route lamaran (Email ·
  antrean WhatsApp · Tidak dikabari). Surat dicatat `PENOLAKAN_SCREENING` pada
  LAMARAN apa pun tahapnya — templatenya satu bunyi, dan "Kirim ulang" membaca
  teks yang benar-benar terkirim dari `kiriman_kandidat`.
- **`tahapKeluar` dicatat di keempat jalur**, dan juga oleh `DECIDE REJECTED`
  dari halaman sesi (yang lain dari itu tidak berubah).
- **Massal hanya yang belum punya hasil** (`bolehTidakLolosMassal()`): Inbox,
  Lolos CV belum menjawab, Psikotes belum mulai, Cadangan tanpa hasil.
  **Lolos CV sejak 9g (Tahap 1): termasuk yang sudah menjawab / WA sudah
  dibuka.** Server memeriksa aturan ini untuk permintaan bertanda `massal`
  (route lamaran); alasan satu untuk semua atau per kandidat (`JendelaTidakLolos`).
  > **Berlaku setelah dibangun (9g):** Psikotes & Tes teknis juga untuk yang sudah
  > punya hasil; yang sedang mengerjakan psikotes tetap dikunci dan dilewati.
- **Pop-up tinjauan tidak mengirim kabar sendiri.** "Tidak lolos" di Tinjau
  jawaban dan Tinjau hasil membuka `JendelaTidakLolos` DI ATAS jendela
  tinjauannya, catatan yang sudah diketik jadi alasannya (`alasanAwal`), dan
  keduanya tertutup begitu penolakannya tercatat. Keputusannya baru tercatat
  saat jendela kabar itu dikirim. Esc hanya menutup jendela paling atas
  (`Modal.tsx`).
- **Urutan JSX = urutan tumpukan** (22 Oktober 2026, temuan uji F1/F2). `Modal`
  tidak memakai portal: jendela yang ditulis BELAKANGAN di `LamaranList.tsx`
  tergambar di atas, dan pengaman Esc membaca urutan DOM yang sama. Pop-up yang
  bisa membuka jendela kedua (Tinjau jawaban, Tinjau hasil, Catat keputusan WA)
  WAJIB ditulis SEBELUM `<JendelaTidakLolos>`. Catat keputusan WA dulu ditulis
  sesudahnya (sejak 20 Okt, ikut ke Production), sehingga jendela Tidak lolos
  tergambar di bawahnya dan tombolnya tidak bisa diklik. Dikunci
  `uji/f1f2/03-dua-hrd.spec.ts` (3c).

#### Alasan = dropdown, posisi wajib di Inbox (26 Oktober 2026, migrasi `20261106090000_alasan_tidak_lolos`)

Keputusan HRD. **Membatalkan "alasan opsional di Inbox, wajib setelah ada
hasil"** di tabel di atas: alasan sekarang KODE dari dropdown, wajib di semua
jalur (`src/lib/alasan-tidak-lolos.ts`, tiga pilihan dari HRD — jangan
ditambah sendiri). `pilihTidakLolos().alasanWajib` masih dihitung tapi tidak
dibaca layar lagi.

- Disimpan `applications.alasan_tidak_lolos`; labelnya (+ catatan tambahan)
  tetap ditulis ke `keluarAlasan` / catatan tinjauan / catatan keputusan sesi,
  jadi layar lama tetap terbaca. Baris lama: NULL, teks bebasnya tetap.
- Dropdown satu komponen `_ui/PilihAlasanTidakLolos.tsx`: jendela Tidak lolos
  (semua tab, satu & massal), DECIDE REJECTED di halaman sesi dan Tinjau hasil
  tanpa lamaran, hasil interview FAILED — di sana catatan pewawancara TETAP
  WAJIB di samping dropdown (keputusan HRD), dua-duanya dijaga server.
  Penawaran DITARIK dan "Batalkan sesi" tidak memakai dropdown. Server menolak
  tanpa kode.
- **Golongan alasan satu aturan** — `golonganAlasan()`: kode; tanpa kode +
  sesi CANCELLED = **"Sesi dibatalkan"**; selebihnya "alasan tidak tercatat".
  Dipakai chip, Rincian, dan Kandidat → Keluar dari proses.
- Kotak catatan di Tinjau jawaban/hasil & Catat keputusan WA tetap, opsional;
  isinya ikut sebagai catatan tambahan. Kotak alasan bebas di jendela Tidak
  lolos dibuang.
- **Inbox: posisi WAJIB** — `_ui/PemilihLowonganKandidat.tsx`, pemilih yang
  sama dengan "Pindahkan ke Lolos CV" (usulan subjek, "Terapkan ke semua");
  server: `ABAIKAN` dari Inbox tanpa `positionId` → 400, dan posisinya disimpan.
- Tab Tidak lolos: chip `?alasan=` (kode atau `TANPA`), disaring server
  sebelum dipotong per halaman. Rincian lamaran menulis alasannya. Kandidat →
  "Keluar dari proses" merinci per alasan (data uji tetap tersaring).
- Alasan tidak pernah masuk pesan ke kandidat.

#### Undangan interview lewat EMAIL bertemplate (26 Oktober 2026, migrasi `20261106100000_kiriman_undangan_interview`)

- Template email UMUM di `template_kiriman` (jenis `UNDANGAN_INTERVIEW`,
  saluran EMAIL saja — versi WA tetap `wa_templates`). Template pesan →
  Undangan interview punya saklar Email | WhatsApp (`?kanal=email`).
- Naskahnya `naskahEmailInterview()` (`src/lib/naskah-interview.ts`): tersimpan
  → template WA default (atau yang pertama) → `NASKAH_UNDANGAN_INTERVIEW_EMAIL`.
  Halaman dan pengirim membaca sumber yang SAMA. Penanda {{nama}} {{posisi}}
  {{tanggal}} {{jam}} {{lokasi}} (tanggal & jam wajib); baris "Label:" kosong
  dibuang. Catatan jadwal & tautan form ditempel di bawah isi; perubahan jadwal
  = perihal "Perubahan Jadwal — …" + kalimat pembuka.
- "Atur jadwal & kirim" (`JadwalInterview`, bawaan Email) dan "Jadwalkan
  interview" (`InterviewLangsung`, bawaan WhatsApp) memakai saklar Email |
  WhatsApp | Tidak dikabari (`kabar` pada SCHEDULE_INTERVIEW). WhatsApp →
  surat internal saja + panel WA; form hanya ikut lewat email.
- Email kandidat: jatah 150/jam diperiksa (`jatahEmailHabis`), dicatat di
  `kiriman_kandidat` + `mail_delivery` (gagal → Surat belum terkirim; kirim
  ulang memakai template yang berlaku).

#### Cadangan umum — migrasi `20261021120000_cadangan_umum`

Empat kolom di `applications`: `status_sebelum_cadangan`, `tahap_cadangan`,
`cadangan_pada`, `cadangan_alasan`. Aksi `CADANGAN` / `BATAL_CADANGAN` pada
route lamaran, jendelanya `JendelaCadangan` (`JendelaKeluar.tsx`).

- **ON_HOLD + `tahapCadangan` terisi menang atas jejak** (`tahapLamaran()`,
  setelah IGNORED & MENGUNDURKAN_DIRI). `LamaranUntukTab.tahapCadangan` WAJIB
  — pemanggil yang lupa memuatnya ditolak typecheck.
- **ON_HOLD LAMA (tanpa `tahapCadangan`) dibaca seperti dulu** — sesudah
  jejaknya. Kalau ia ikut menang, baris lama yang terlanjur punya tautan
  berpindah tab diam-diam. `cek:tahap` mengunci keduanya.
- **Tautan yang masih hidup tidak disentuh**, pola Mengundurkan diri;
  "Batalkan cadangan" mengembalikan status lama (ON_HOLD lama → NEW).
- **Tombol Cadangan di dalam pop-up tinjauan TETAP keputusan tahapnya**
  (`hasilTinjauan = CADANGAN`, `RESERVE`) — itu keputusan atas hasil yang
  dibaca, bukan penanda umum.
- "Lolos CV" dari tab Cadangan hanya untuk yang dicadangkan di tahap CV;
  `TUNDA` masih diterima route untuk pemanggil lama, tombolnya sudah tidak ada.
  Lencana status ON_HOLD berbunyi "Cadangan" (cokelat), bukan "Dipertimbangkan".

#### Menu ⋯ seragam di setiap tab

Tiga kelompok dipisah garis (`PemisahMenu`, `ButirTindakan.grup`): **Cadangan
· Mengundurkan diri · Tidak lolos** | **Rincian lamaran · Ubah data & posisi**
| tindakan tahap yang sudah ada. Di tab tertutup kelompok pertama berganti
pembatalnya (Batalkan cadangan / Batalkan mengundurkan diri; "Buka lagi" dihapus 30 Okt 2026, 9i).
Ketiganya tidak lagi diatur `TINDAKAN_TAB`.

**Tidak lolos yang tidak berlaku tetap tampil, mati, beserta sebabnya** —
aturan yang sama dengan tombol hapus lowongan: penolakannya sendiri yang perlu
dibaca. Menunya bergulir di dalam kalau lebih tinggi dari sisa layar.

#### Template penolakan satu bunyi

`naskahPenolakan({ nama })` — kalimat tahapnya diganti "Setelah
mempertimbangkan proses seleksi yang telah Bapak/Ibu ikuti, …"; sisa naskahnya
tidak berubah. `kunciSasaran()` tidak lagi memasukkan tahap untuk penolakan,
jadi **template per lowongan yang terlanjur disimpan per tahap (20 Oktober)
tidak terbaca lagi** dan perlu disimpan ulang. `TahapPenolakan` dibuang;
jendelanya menerima `TabLamaran` untuk tulisan "gugur di …". `kirimPenolakan()`
tidak lagi menerima `tahap`. `cek:undangan` mengunci "tahap berbeda = template
sama".

#### Pop-up Tinjau jawaban (prescreening)

Dua kolom untuk prescreening & form tanpa ujian: kiri `KotakSow` (amber kalau
tidak disetujui, beserta tulisan tombol yang ditekan dan naskah yang dibacanya)
· `KartuRingkasan` · `KartuIsianBaku` · keterangan tautan (tertutup); kanan
`KartuJawaban`. Jenis UJIAN tetap belah form/ujian seperti sebelumnya.

- **Potongannya diekspor dari `IsiJawabanScreening.tsx`** — bukan penampil
  kedua. Ekspor bawaannya tetap menyusun semuanya berurutan (tab Prescreening
  di Tinjau hasil).
- **Soal pilihan menggambar SEMUA opsinya** — jawaban kandidat disorot hijau
  (benar / tanpa kunci) atau merah (salah), kunci ditandai "kunci". Karena itu
  `isiJawaban` sekarang memuat `pilihan` dan `agreement.labelTolak`. Pilihan
  dibaca sebagai daftar (`bacaPilihanJawaban()`): teks gabungan berkoma tidak
  bisa dipecah balik.
- **Ringkasan dihitung `ringkasJawaban()`** (murni, `cek:screening`) dari
  pertanyaan yang SAMA dengan kartunya.
- **Tautan jawaban kandidat boleh dibuka di tab baru**, hanya http/https
  (`tautanAman()`). Larangan "tidak ada tautan keluar" tetap berlaku untuk
  halaman lain aplikasi — tab ini tidak berpindah, antreannya tidak hilang.

#### Pop-up Tinjau hasil psikotes

- Label tab = **nama asli + samaran redup** (`ButirTab.samping`, dari
  `nama-tes.ts` lewat kode test — route hasil sekarang mengirim `kode`). Tab
  Prescreening berlencana amber "SoW tidak disetujui"
  (`prescreeningSowDitolak`, hanya untuk tautan yang memang ber-SoW).
- ~~Kalimat ipsatif pindah ke kotak hijau muda **di atas** kartunya~~ — sejak
  M3 (23 Oktober 2026) ia catatan kecil NETRAL; sejak M3c keterangan kecil di
  bawah judul kartu PAPI/Belbin dan di atas grafik DISC (`KALIMAT_IPSATIF` di
  `ProfilHasil.tsx`), tetap menyebut pengecualian CFIT; untuk CFIT catatannya di
  bawah angka IQ. Hanya Tinjau hasil — `/u` tidak. Lihat "Tampilan hasil
  psikotes — M3".
- **"Lolos, lanjut tes teknis / interview"** dari `tabSesudahLolosTes`,
  dihitung server dengan `tahapLamaran()` (pola `tabSesudahLanjut`). Kabarnya
  tidak lagi menyebut tab "Penjadwalan" yang sudah tidak ada.

**Urutan terbit: `npm run db:deploy` SEBELUM kode ini di-deploy** — halaman
Progress rekrutmen membaca `tahap_cadangan`.

### Prescreening lewat WhatsApp (20 Oktober 2026, siang)

Keputusan HRD, `docs/keputusan-alur-ui-2026-10.md` bagian 4 (direvisi) dan 6,
mockup `LolosCV`, `LolosCV-KirimWA`, `LolosCV-CatatKeputusan`. Prescreening
dikirim sebagai **teks WhatsApp** dan dijawab kandidat **di WhatsApp** — jawaban
dan sikap SoW kandidat **tidak disimpan** di aplikasi. Penegasan malam harinya
(diskusi dengan HRD) membatalkan `{{pertanyaan}}` wajib dan template
prescreening umum dari keputusan sore — dua-duanya masih berlaku begitu. Malam
itu `{{sow}}` juga sempat dibatalkan, tetapi **`{{sow}}` berlaku lagi sejak
Tahap H1** (kotak di bawah).

> **"Tautan SoW diketik di template" TIDAK BERLAKU LAGI sejak Tahap H1.**
> Tautan SoW kembali disimpan di lowongan (`positions.sow_url`) dan masuk ke
> pesan lewat `{{sow}}` — lihat "Tautan SoW di lowongan & `{{sow}}`" di bawah.
> Yang lain dari penegasan malam itu tetap berlaku: `{{pertanyaan}}` opsional,
> tanpa template umum.

**Dua mode per lowongan, dan mode aplikasi TIDAK dihapus:**

| | Lewat WhatsApp (bawaan, lowongan baru & lama) | Lewat aplikasi (sudah ada) |
|---|---|---|
| Soal | ditulis/di-copas di template, **atau** disusun per poin di pustaka lalu `{{pertanyaan}}` | form prescreening di pemetaan |
| SoW | URL Google Docs di Rincian lowongan, masuk lewat `{{sow}}` (sejak H1 — sebelumnya diketik di template) | pustaka SoW, kandidat klik Setuju/Tidak |
| Jawaban | di WhatsApp, tidak tersimpan | tersimpan |
| Meninjau | **Catat keputusan** | Tinjau jawaban |
| "Memakai prescreening" | form prescreening dipasang **ATAU** lowongan punya template `PRESCREENING_WA` (sejak H7b) | ada form prescreening dipasang |

Satu aturan untuk baris terakhir: `memakaiPrescreening()` di `tahap.ts`, dipakai
`paketTahapLowongan()` dan `ringkasSemuaLowongan()`. **Tidak ada template umum**
untuk mode WhatsApp.

> **Diubah 21 Oktober 2026 (H7b, keputusan HRD — temuan P7).** Kalimat lama
> "lowongan tanpa template = tanpa prescreening, kandidatnya langsung ke
> Psikotes" **hanya berlaku kalau form prescreening JUGA tidak dipasang**.
> Lowongan mode WA yang memasang form prescreening tapi belum punya template
> TETAP memakai prescreening: kandidatnya **tertahan di Lolos CV** dengan
> lencana "template prescreening belum ada" (bertautan ke Template pesan),
> pengirimannya ditahan `halanganPrescreeningWa()`, dan gerbang psikotes tetap
> tertutup sampai ada keputusan "Lanjut". Template tanpa form tetap dihitung
> memakai (soal ditulis di template). Yang menandai lencana:
> `templatePrescreeningKurang()` (`tahap.ts`), `RingkasLowongan` bidang yang
> sama. Kandidat yang TERLANJUR melompat (link psikotes terbit tanpa
> "Lanjut") tetap di Psikotes — jejak menang — dan dinamai `cek:konsistensi` §4. Kunci, "jawaban tersimpan walau SoW ditolak", dan seluruh
halaman `/s/` milik mode aplikasi dan tidak dikembangkan lagi.

Migrasi `20261021160000_prescreening_wa` — **`npm run db:deploy` SEBELUM deploy**:
`positions.mode_prescreening` (bawaan WHATSAPP), nilai enum
`JenisTautan.PRESCREENING_WA` dan `JenisKiriman.PRESCREENING_WA` (ekor),
`screening_submissions.sow_dicatat`, token tautan screening jadi nullable, dan
`kiriman_kandidat.judul_template`.

#### Keputusan disimpan di tempat yang SAMA dengan mode aplikasi

Satu baris `screening_submissions` jenis `PRESCREENING_WA` per kandidat — **tanpa
token, tanpa jawaban, `status` selalu MENUNGGU** — memegang keputusan di kolom
tinjauan yang sama (`hasilTinjauan`, `catatanTinjauan`, `reviewedAt/By`), plus
`sowDicatat`. `untukTab()` membaca prescreening = yang **terbaru** di antara
`PRESCREENING` dan `PRESCREENING_WA` (bertanda `lewatWa`), jadi `tahap.ts` dan
`bolehKirimPsikotes()` membaca satu keputusan untuk kedua mode. Server:
`src/lib/prescreening-wa.ts`.

Lima hal yang jangan diubah tanpa membaca ini:

- **Token NULL, bukan token karangan.** Tanda tangan tautan adalah HMAC atas
  `tokenId`; token karangan pun bisa disusun jadi tautan `/s/` yang sah.
  `bukaTautan()` juga menolak baris tanpa `tokenHash` (lapis kedua).
- **Jenis tersendiri, bukan PRESCREENING + penanda.** Setiap kueri mode aplikasi
  yang menyaring `jenis = PRESCREENING` (tinjauan, nilai pilihan ganda, isi
  jawaban) tidak tersentuh.
- **Sikap SoW di kolom sendiri, bukan `status`.** `SUDAH_DIJAWAB` membaca
  `status = SETUJU` — baris WA akan ikut terhitung "perlu ditinjau". Sikap SoW
  diisi **HRD** dari chat (keterangan saja, tidak mengunci apa pun); klik
  kandidat memang tidak ada di mode ini.
- **`createdAt` baris = kapan WA PERTAMA dibuka** (dasar "diam N hari");
  "Buka lagi" tidak membuat baris kedua. Kalau HRD mengirim dari ponselnya
  sendiri, barisnya dibuat saat keputusan dicatat.
- **`expiresAt` diisi tapi tidak dibaca** — `keadaanTautan()` berhenti di
  `lewatWa` lebih dulu, jadi baris WA tidak pernah "kedaluwarsa".

#### Template & pengiriman

- Jenis kiriman `PRESCREENING_WA`, **WhatsApp saja**, kunci `sasaran` sendiri —
  template WA mode aplikasi wajib `{{link}}`, yang ini tidak boleh. Penanda
  `{{nama}}` `{{posisi}}` `{{pertanyaan}}` (opsional) `{{sow}}` (sejak H1);
  `{{link}}`/`{{tenggat}}` ditolak (`penandaUntuk()`, `periksaTemplateKiriman()`,
  `cek:undangan`). `{{sow}}` sebaliknya DITOLAK di semua jenis lain (`cek:whatsapp`).
- **`{{pertanyaan}}` = `teksPertanyaanWa()`** di `screening.ts`, murni, diuji
  `cek:screening`: penomoran lewat `nomorPertanyaan()` (bukan penghitung kedua),
  judul bagian `*tebal*` tanpa nomor, pilihan a/b/c (YA_TIDAK = Ya/Tidak),
  **tanpa keterangan tambahan** — cara menjawab ditulis HRD di bunyi soalnya.
  Soalnya dari `paketScreening()`, pembaca paket yang sama dengan mode aplikasi.
- `halanganPrescreeningWa()`: tanpa template, atau `{{pertanyaan}}` tanpa soal
  yang terbit → tidak bisa dikirim. Satu aturan, layar dan server.
- **Template DITULIS di halaman Template pesan** (keputusan HRD; halaman itu
  dibangun terpisah). Satu jalan tulis: aksi `TEMPLATE` route
  `/api/hrd/kiriman` + `hapusTemplateLowongan()` untuk mengosongkan. Halaman
  Pemetaan hanya memilih **mode** dan menampilkan ada-tidaknya template.
  `CONTOH_PRESCREENING_WA` cuma contoh awal untuk kotak isian — memakai `{{sow}}`
  (sejak H1; dulu baris "[tempel tautan Google Docs SoW di sini]").
- **Teks pesan TIDAK pernah disimpan.** `kiriman_kandidat.isi` = `''`; yang
  tercatat `judulTemplate` (`judulTemplatePrescreeningWa()`, "(disunting untuk
  pengiriman ini)" kalau disunting sekali pakai) dan jam. Antrean yang dilanjutkan
  setelah muat ulang menyusun ulang teksnya dari template **yang berlaku saat
  itu** (`pesanWaUntuk()`, lewat `TAUTAN_WA`).
- Nomor tak terbaca: tidak masuk antrean, diarahkan ke "Ubah data & posisi" —
  **tanpa** tawaran email. Pilihan campur mode di tindakan massal **ditolak**
  beserta nama-namanya; jendela kirim aplikasi menolak lowongan mode WA, dan
  sebaliknya (`halanganKirimWa()`).

#### Layar

- **Lolos CV:** keadaan baru `MENUNGGU_WA` ("Dikirim lewat WA · menunggu
  jawaban", + WA dibuka jam, + diam N hari; bukan "menunggu HRD"). Chip Semua ·
  Belum dikirim · Menunggu jawaban WA selalu ada; chip mode aplikasi hanya kalau
  berisi (`chipTampil()`). Tombol: **Kirim prescreening** (belum dikirim) atau
  **Catat keputusan** (sudah dibuka); "Catat keputusan" juga di menu ⋯ untuk
  yang belum dikirim lewat aplikasi (`bolehCatatKeputusanWa()`).
- **Catat keputusan** (`_ui/CatatKeputusanWa.tsx`): ringkasan, kotak "jawaban ada
  di WhatsApp", SoW Setuju · Tidak setuju · Belum menjawab, catatan. **Lanjut** /
  **Cadangan** = aksi `CATAT_PRESCREENING_WA` (hasilTinjauan LANJUT/CADANGAN —
  keputusan tahap, sama dengan tombol Cadangan di pop-up tinjauan). **Tidak
  lolos** membuka `JendelaTidakLolos` dengan aksi `TOLAK_PRESCREENING_WA`
  (catatan wajib, membawa sikap SoW); server menerimanya selama
  `bolehCatatKeputusanWa()`, walau jalur bawaan baris itu `ABAIKAN`.
  > **TIDAK BERLAKU LAGI sejak 9g (Tahap 1, 30 Oktober 2026):** pop-up Catat
  > keputusan **dibuang** beserta `CATAT_PRESCREENING_WA`, `TOLAK_PRESCREENING_WA`,
  > `INFO_PRESCREENING_WA`, `catatKeputusanWa()`, dan isian "kandidat menjawab
  > pada". Jawaban, sikap SoW, jam menjawab, dan catatan tidak disimpan. Kandidat
  > mode WA diputuskan dari baris / massal: Loloskan ke Psikotes
  > (`putuskanPrescreeningWa()` — hanya LANJUT + siapa/kapan) · Cadangkan
  > (`CADANGAN` umum) · Tidak lolos (`ABAIKAN`). Catatan lama (`sow_dicatat`,
  > `catatan_tinjauan`, riwayat `menjawab` ber-`oleh`) **disembunyikan** dari
  > Tinjau hasil, `/u`, dan Perjalanan kandidat; datanya tidak dihapus. Uraian di
  > atas adalah riwayat.
- **Tidak lolos** di menu ⋯ untuk yang WA-nya sudah dibuka = jalur
  `TOLAK_PRESCREENING_WA`, alasan wajib, **tidak** massal (jawabannya mungkin
  sudah di WhatsApp).
- **Tinjau hasil psikotes**, tab Prescreening: kalau prescreening terakhir lewat
  WhatsApp, isinya keputusan + siapa/kapan, SoW (amber kalau Tidak setuju),
  catatan, dan "jawaban ada di WhatsApp, tidak tercatat di aplikasi".
  `GET …/screening/jawaban/[id]` menolak baris WA.

#### Data lama

- Kandidat yang sudah memegang tautan `/s/` **tetap mode aplikasi** sampai
  diputuskan, walau lowongannya kini mode WhatsApp — jejak menang atas pemetaan.
  "Catat keputusan" ditolak untuk mereka; keputusannya lewat "Tinjau jawaban".
- **Arah sebaliknya juga dijaga sejak 22 Oktober 2026** (keputusan HRD K3,
  temuan P2 & P6): mode SATU KANDIDAT = `modePrescreeningKandidat()`
  (`tahap.ts`) — jejak terbaru (WA / `/s/`) menang atas mode lowongan.
  Kandidat berjejak WA **tidak bisa dikirimi `/s/`** (`halanganKirimAplikasi()`,
  SIAPKAN & KIRIM route `kiriman`) dan tetap boleh "Buka lagi" WA walau
  lowongannya kini mode aplikasi. Layar Progress rekrutmen membaca mode kandidat
  (`LamaranItem.modePrescreening`). Dan `bolehKirimPsikotes()`: **jejak
  prescreening yang belum "Lanjut" menutup gerbang walau prescreening sudah
  dilepas** dari lowongan — tab dan gerbang sepakat.
- ~~**Lowongan yang sudah memasang form prescreening tapi belum punya template WA**
  terbaca tanpa prescreening — kandidat barunya langsung ke Psikotes~~ —
  **tidak berlaku lagi sejak H7b (21 Oktober 2026)**: lowongan itu memakai
  prescreening, kandidat barunya tertahan di Lolos CV berlencana "template
  prescreening belum ada" sampai HRD menulis templatenya atau memilih "Lewat
  aplikasi".

### Halaman penunjang: menu & alamat baru — Tahap H1 (20 Oktober 2026)

Keputusan `docs/keputusan-alur-ui-2026-10.md` bagian 9a & 10, mockup
`docs/mockup/halaman-penunjang/`. **H1 hanya kerangka**: menu, alamat, sub-tab
yang mengarah ke isi lama, dan tautan SoW di lowongan. Isi baru tiap halaman
menyusul di H2–H6.

**Menu bilah atas** (`hrd/layout.tsx`, `NavKey` di `Nav.tsx`): Kandidat ·
Progress rekrutmen · Surat belum terkirim · **Pengaturan lowongan** · **Template
pesan** · **Psikotes**.

| Halaman | Alamat | Sub-tab (`?tab=`) → isinya di H1 |
|---|---|---|
| Pengaturan lowongan | `/hrd/pengaturan-lowongan` (+ `/[id]` Rincian) | `lowongan` → `IsiLowongan` · `dokumen` → `IsiDokumen` — isinya Tahap H2 |
| Template pesan | `/hrd/template-pesan` | `prescreening` · `psikotes` · `tidak-lolos` · `interview` — **isinya Tahap H3**; sub-tab mendatar diganti navigasi tegak "Jenis pesan" |
| Psikotes | `/hrd/psikotes` | `tes` → `IsiTes` · `video` → `IsiVideo` · `simulasi` → `IsiSimulasi` — **isinya Tahap H4** |

**Alamat lama DIALIHKAN PERMANEN (308)** (`redirects()` di `next.config.mjs`),
karena tautannya sudah tersimpan di catatan orang:

| Alamat lama | Dialihkan ke |
|---|---|
| `/hrd/lowongan` | `/hrd/pengaturan-lowongan?tab=lowongan` |
| `/hrd/screening` | `/hrd/pengaturan-lowongan?tab=dokumen` |
| `/hrd/tes` | `/hrd/psikotes?tab=tes` |
| `/hrd/simulasi` | `/hrd/psikotes?tab=simulasi` |

Lima hal yang jangan diubah tanpa membaca ini:

- **Pengalihannya PERMANEN (308) sejak 22 Oktober 2026**, setelah isi H2–H6
  final (dulu 307 selama tujuannya masih bisa bergeser). 308 DISIMPAN
  peramban: tujuan yang digeser tidak pernah sampai ke peramban yang sudah
  menyimpannya — kalau tujuannya harus berubah, buat alamat baru. Query alamat
  lama ikut terbawa, tapi `tab` tujuan yang menang (Next 14.2), jadi `?tab=`
  lama apa pun mendarat di tab yang benar. `uji/alur/06-alamat.spec.ts`
  menguncinya. Tautan di aplikasi & naskah surat tidak ada yang menunjuk alamat
  lama; jangan menambahkannya.
- **Isi lama DIPANGGIL, bukan disalin.** Keempat `page.tsx` lama jadi komponen
  server (`lowongan/IsiLowongan.tsx`, `screening/IsiDokumen.tsx`,
  `tes/IsiTes.tsx`, `simulasi/IsiSimulasi.tsx`); halaman baru memanggilnya.
  Folder lamanya tetap — komponen pendampingnya (`LowonganManager`,
  `PemetaanManager`, `SimulasiPanel`, …) tinggal di sana. Di H1 judul halaman
  lama ikut tampil di bawah judul halaman baru; itu dirapikan saat isinya
  dibangun ulang.
- **Sub-tab tinggal di ALAMAT** lewat `SubTabHalaman` (`_ui/`), pembungkus klien
  `BilahTab` untuk server component — fungsi `onPilih` tidak bisa dikirim dari
  server. Nilai `?tab=` yang tidak dikenal jatuh ke tab pertama.
- **Tab "Template WhatsApp" DIBUANG dari Dokumen**, dipindah ke Template pesan →
  Undangan interview. Dua tempat yang menyunting pustaka yang sama pasti
  berselisih suatu hari.
- **Izin akses TIDAK diubah di H1.** Psikotes mendapat izinnya di Tahap H4
  (lihat "Psikotes — Tahap H4"); Pengaturan lowongan dan Template pesan tetap
  `requireHrd()`.

#### Tautan SoW di lowongan & `{{sow}}`

**Membatalkan "tautan SoW diketik di template WA, tanpa kolom & tanpa
`{{sow}}`"** (penegasan malam 20 Oktober, yang dibangun Revisi A).

- Kolom **`positions.sow_url`**, nullable — migrasi
  `20261022120000_tautan_sow_lowongan`, **`npm run db:deploy` SEBELUM deploy**:
  halaman Lowongan, Dokumen, dan jendela kirim prescreening WA membacanya.
- Diisi di **Rincian lowongan** ("Tautan SoW (Google Docs)", `action: 'RINCI'`).
  `sowUrl` di route **`nullish`**, bukan nullable seperti kolom lain di sana:
  formulir "Buka lowongan baru" juga memanggil RINCI tanpa menyebut SoW, dan
  tidak disebut = jangan disentuh.
- Pembacanya **`bacaTautanSow()`** di `src/lib/sow.ts`, murni, dipakai layar DAN
  route — memakai `bacaTautan()` dari `screening.ts` (pemeriksa jawaban
  portofolio), bukan aturan kedua: hanya http/https, awalan dilengkapi,
  `javascript:`/`data:` ditolak. Domain **tidak** dibatasi ke docs.google.com.
- **`{{sow}}` hanya sah di `PRESCREENING_WA`** (`penandaUntuk()`), ditolak di
  jenis lain — mode aplikasi membawa SoW-nya di dalam tautan `/s/`.
- Isinya dibaca **dari database setiap kali pesan disusun** (`bahanPesanWa()` →
  `pesanWaUntuk()`), tidak pernah dari browser.
- **Lowongan tanpa SoW: `{{sow}}` jadi KOSONG, dan jendela kirim MEMPERINGATKAN
  beserta nama kandidatnya — tidak menahan.** Sengaja di luar `masalahPesan`,
  yang mematikan tombol kirim. Pemetaan lowongan juga menampilkannya.
- `cek:whatsapp` menguncinya: tautan yang ditolak/diterima, `{{sow}}` sah/ditolak
  per jenis, isi kosong tanpa SoW, dan contoh awal yang memakai `{{sow}}`.

**Template lama yang memuat tautan ketikan TIDAK dipindahkan otomatis** — satu
template bisa memuat beberapa tautan Google Docs, dan hanya HRD yang tahu mana
yang SoW. `npm run laporan:sow-template` (BACA saja) mendaftarnya; HRD yang
memindahkan. Saat H1 dijalankan hasilnya **kosong** — `template_kiriman` di
produksi memang belum berisi satu baris pun.

### Pengaturan lowongan — Tahap H2 (20 Oktober 2026, commit `87bad8f`)

Mockup `PL-Lowongan`, `PL-Rincian`, `PL-Dokumen`; keputusan bagian 9a. Migrasi
`20261023120000_pengaturan_lowongan` — **`npm run db:deploy` SEBELUM deploy**:
halaman Lowongan, Rincian, panel kirim hasil, `/u/`, dan jadwal interview
membaca kolom barunya. Migrasinya hanya menambah.

| Yang berubah | Sekarang |
|---|---|
| Jendela Rincian lowongan | **halaman** `/hrd/pengaturan-lowongan/[id]` (`RincianLowongan.tsx`) |
| Tab Dokumen → Pemetaan lowongan | **dibuang** — seluruh isinya di halaman Rincian |
| Tab Dokumen (lima sub-tab) | **satu tingkat**, chip: Prescreening · Tes teknis · Formulir data diri, plus chip redup "SoW lewat aplikasi · tidak dipakai" |
| Judul ganda | `IsiLowongan`/`IsiDokumen` tidak menggambar `PageHeader` lagi |
| `PaketTahap.sow` | **dibuang** — lihat di bawah |

#### Halaman Rincian lowongan

Satu draf dan satu tombol **"Simpan perubahan"**, yang memanggil tindakan route
lowongan **yang sudah ada**, berurutan dan hanya yang berubah: `RINCI` →
`PAKET` → `SCREENING`. Tidak ada jalan tulis baru. Kalau langkah ke-n gagal,
yang sebelumnya sudah tersimpan dan kabarnya menyebut yang tertahan.

- **`naskahId` + `formIds` SELALU ikut di `SCREENING`** — `simpanPaketScreening()`
  menulis ulang paketnya, jadi yang tidak disebut dikosongkan.
- **Tidak ada pengaturan yang tertinggal**: mode prescreening, SoW pustaka
  (pemilihnya hanya tampil untuk mode **aplikasi**), soal prescreening,
  paket psikotes, tes teknis, formulir data diri, dan tautan SoW Google Docs
  (pindah dari jendela lama, tidak digandakan) semuanya di sini.
- Template `PRESCREENING_WA` **tidak** ditulis di sini — hanya keadaannya:
  "khusus lowongan ini", atau **"Belum ada template, prescreening belum bisa
  dikirim"** + tautan ke Template pesan, beserta `halanganPrescreeningWa()`
  (pemeriksa yang sama dengan jendela kirim) dan peringatan `{{sow}}` tanpa tautan.
- Daftar pilihan dokumen disusun **`susunPustakaDokumen()`**
  (`src/app/hrd/screening/pustaka-dokumen.ts`), satu penyusun untuk tab Dokumen
  DAN halaman ini — dipindah dari `IsiDokumen.tsx`.
- **Kartu "Perjalanan pelamar"** diturunkan dari DRAF lewat
  `perjalananLowongan()` di `tahap.ts`, yang membaca `tujuanSetelahLolosCv()` —
  aturan corong yang sama. `cek:tahap` mengunci keduanya sepakat untuk 16
  kombinasi paket.
- Draf disusun ulang hanya kalau ISI yang tersimpan berubah, bukan tiap
  `router.refresh()` — centang user peminta juga menyegarkan halaman.

#### Tab Dokumen: pratinjau `{{pertanyaan}}`

Penyusun soal prescreening menampilkan **"Pratinjau {{pertanyaan}} di
WhatsApp"**, disusun `teksPertanyaanWa()` dari `screening.ts` — fungsi yang
SAMA dengan yang dipanggil `bahanPesanWa()` saat pesan dikirim, bukan salinan.
(`prescreening-wa.ts` sendiri mengimpor prisma, jadi tidak bisa dipakai layar.)
Yang dipratinjau versi yang sedang dilihat; yang terkirim tetap versi berlaku.

#### Departemen

Tabel `departments` (model `Departemen`), pola jenis form: `slug` unik,
`slugDepartemen()`/`periksaNamaDepartemen()` murni di `src/lib/departemen.ts`
(layar DAN server), penyimpanan di `departemen-store.ts`, API
`/api/hrd/departemen` (POST, DELETE `?id=`). Dipilih lewat `PilihDepartemen`
(dropdown + jendela **Kelola**) di formulir "Buka lowongan baru" dan Rincian.
**Berangkat kosong.** Yang masih dipakai lowongan tidak bisa dihapus
(`Restrict`, pesannya menyebut jumlahnya). **Tidak ikut nama lowongan maupun
slug** — nama itu kunci pencocokan subjek email.

#### Anggaran gaji — HANYA HRD

`positions.anggaran_min` / `anggaran_max`, `INTEGER`, opsional, boleh salah
satu. Dibaca `bacaAnggaran()` di `lowongan.ts` (memakai `bacaRupiah()`; min >
maks **ditolak**, bukan ditukar; batas `BATAS_ANGGARAN` = 1 miliar karena
`BATAS_RUPIAH` tidak muat di `INTEGER`). Ditulis lewat `RINCI` (`nullish` =
jangan disentuh).

**Tidak boleh termuat di `/t`, `/s`, `/u`, maupun surat apa pun, dan yang
menjaganya KUERI**, bukan tampilan:

- Seluruh `create`/`update`/`findUnique` route lowongan yang dulu
  mengembalikan **baris penuh** ke browser sekarang ber-`select` sempit
  (`RINGKAS`). Yang lama membawa seluruh kolom — termasuk anggaran — ke
  respons JSON.
- Select lowongan yang berdiri sendiri ditulis `satisfies Prisma.PositionSelect`.
- **`cek:lowongan` memindai berkas jalur kandidat/user/surat** (`src/app/t`,
  `/s`, `/u`, `api/candidate`, `api/screening`, `mailer`, `hasil-link`,
  `screening-link`, `kiriman`, `pengiriman`, `prescreening-wa`,
  `candidate-session`, `undangan-interview`) dan gagal kalau ada yang menyebut
  kolom anggaran **atau** memuat lowongan utuh (`position: true`). Berkas baru
  di jalur itu wajib ditambahkan ke daftarnya.

#### User peminta: "ikut interview" & "terima hasil"

Empat kolom baru di `position_users`. **Bawaan migrasi dipilih supaya perilaku
data lama tidak berubah:**

| Kolom | Bawaan | Sebabnya |
|---|---|---|
| `ikut_interview` | `true` | `InterviewLangsung` dulu mencentang SEMUA user aktif |
| `terima_psikotes` | `true` | tautan dulu menampilkan psikotes ke semua user |
| `terima_ujian` | `true` | sama, untuk tes teknis |
| `terima_prescreening` | `false` | prescreening dulu tidak pernah sampai ke user |

Disimpan per centang, langsung, lewat `USER_ATUR` (dijaga sama dengan
`USER_AKTIF`: user lowongan lain ditolak); `USER_TAMBAH` menerima keempatnya.
Keduanya **bawaan, bukan kunci**:

- **Ikut interview** → `InterviewLangsung` mencentang yang `ikutInterview`;
  `JadwalInterview` mengisi kotak tamu dengan email mereka (`tamuBawaan` dari
  route `…/jadwal`) **hanya untuk jadwal PERTAMA** (`interviewAt` kosong) dan
  kalau `interviewGuests` masih kosong. Jadwal yang sudah ada tetap memakai
  tamunya sendiri. Ini satu-satunya perubahan perilaku yang disengaja.
- **Terima hasil** → izin per bagian, di bawah.

#### Hasil ke user: IZIN PER BAGIAN + prescreening

Keputusan HRD 20 Oktober 2026: centang "terima hasil" adalah **izin**, bukan
cuma centang bawaan — `/u/` hanya menampilkan bagian yang diizinkan.

**Mencabut centangnya MENYEMPITKAN tautan yang sudah terbit** (22 Oktober 2026,
keputusan HRD K1 — temuan N2): `aturUserPeminta()` (`hasil-link.ts`) dalam satu
transaksi mengubah centang, menghapus bagian itu dari setiap `result_links` orang
itu yang belum dicabut (yang kedaluwarsa ikut), dan mencatat `review_logs`.
`sempitkanIzin()` (murni, `cek:hasil-user`) mewujudkan tautan lama (daftar
kosong) lewat `bagianIzin()` dulu — kalau langsung dikurangi, sisa kosong terbaca
lagi sebagai psikotes + ujian; tautan yang tidak menyisakan bagian apa pun
**dicabut**. Mencentang kembali TIDAK melebarkan tautan lama — HRD mengirim ulang.
Layar Rincian menegaskan dulu, dengan angka tautan yang terdampak.

- `BagianHasil` = `PRESCREENING | PSIKOTES | UJIAN` (urutan tampil).
- **`result_links.bagian text[]`**, ditulis ulang tiap kali dikirim mengikuti
  pilihan HRD. **Daftar kosong = tautan lama**, dibaca `bagianIzin()` sebagai
  psikotes + ujian — isi tautan yang sudah terbit tidak berubah. `cek:hasil-user`
  menguncinya.
- Panel kirim per kandidat (`KirimHasilUser`): tiap user yang dicentang punya
  deret centang bagian, terisi dari `terima_*` (`bagianBawaanUser()`), masih bisa
  diubah. User tercentang lebih dulu kalau `BELUM` **dan** menerima minimal
  satu bagian yang tersedia. Body POST `kirim-hasil` menerima
  `bagian: Record<userId, BagianHasil[]>` — tidak disebut = bawaan user.
- Massal (`KirimHasilMassal`) memakai `terima_*` apa adanya, tanpa matriks;
  `rencanaKirimMassal(kandidat, userIds, terima)` menghitung "ada yang baru" di
  dalam irisan tersedia × diterima. Aturan "dilewati = tidak ada yang BARU"
  tidak berubah.
- `bagianSudahSampai()` menerima `izin`: bagian di luar izin **tidak pernah**
  terhitung sampai — kalau terhitung, user yang baru diizinkan membaca psikotes
  dilewati sebagai "sudah menerima semuanya".
- Waktu tiap bagian disusun `waktuBagianDari()` / `bahanHasilDari()` di
  `hasil-link.ts`, satu tempat untuk jalur per kandidat DAN massal; screening
  dibaca lewat satu select `SCREENING_UNTUK_HASIL` (Prisma tidak bisa memilih
  relasi yang sama dua kali).

**Prescreening ke user** ikut tautan per SESI yang sudah ada — jadi baru bisa
dikirim setelah sesi tes ada; kandidat yang gugur di prescreening tidak pernah
sampai ke user. Tab "Prescreening" di `/u/` berisi **keputusan, sikap SoW, dan
tanggalnya saja**, untuk kedua mode (WA: `sowDicatat`; aplikasi: status tautan
ber-SoW). Select-nya `PRESCREENING_UNTUK_USER` (`satisfies`) dan **tidak memuat
`catatanTinjauan`, peninjau, maupun `jawaban`**. Jawaban prescreening mode
aplikasi TIDAK ikut. Formulir data diri ikut sejak 27 November 2026 (tab
sendiri, semua pemegang tautan — lihat "Form kandidat" di atas).

#### `PaketTahap.sow` dibuang

Bidangnya diisi dari `naskahId` dan **tidak dibaca siapa pun** untuk tab,
lewati, maupun gerbang — SoW bukan syarat apa pun (bagian 4.5). Bidang bernama
"sow" yang diisi dari pustaka menunggu dibaca orang berikutnya yang mengira SoW
masih syarat. Uji "ber-SoW tanpa prescreening → Psikotes" dan "SoW bukan syarat
psikotes" tetap di `cek:tahap`. Jangan kembalikan bidangnya.

#### Belum di lingkup ini

~~Halaman Template pesan → Prescreening (WA)~~ — dibangun Tahap H3, di bawah.
Izin akses tetap `requireHrd()`.

### Penyunting dokumen & lowongan ditutup — M1 (23 Oktober 2026)

Mockup `PL-Dokumen-Daftar`, `PL-Dokumen-Prescreening`, `-TesTeknis`, `-DataDiri`,
`PL-Lowongan-Ditutup`; keputusan bagian **9e**. Migrasi
`20261103090000_dokumen_penyunting` — **`npm run db:deploy` DAN `npm run staging:migrasi`
SEBELUM deploy** (hanya menambah: `BentukJawaban.BULAN_TAHUN` di ekor,
`screening_forms.diubah_oleh_id` & `petunjuk`, `screening_questions.tautan_bahan`).
Kode lama tetap jalan sesudah migrasi; kode baru gagal di setiap pembacaan form
tanpa migrasinya.

**Tab Dokumen = daftar** (`screening/DaftarDokumen.tsx`, `?jenis=prescreening|tes-teknis|data-diri`),
menggantikan `PustakaScreening` + `FormManager` (keduanya dibuang). Penyuntingnya HALAMAN
`/hrd/pengaturan-lowongan/dokumen/[akarId]` (`PenyuntingDokumen.tsx`), semua HRD.

Enam hal yang jangan diubah tanpa membaca ini:

- **Satu jalan tulis penyunting: `simpanDokumen()`** (`screening-store.ts`, route
  `POST /api/hrd/screening/dokumen/[akarId]`) — SATU transaksi, kunci `FOR UPDATE` pada
  baris akar. `terbitkan: true` = "Simpan sebagai versi N+1" (terbit DAN berlaku);
  `false` = "Simpan draf" (draf keluarga, satu per keluarga). Layar mengirim versi
  berlaku & `updatedAt` draf yang DILIHATNYA; berbeda = `KonflikDokumenError` → 409.
  Route lama `form/[id]` (SIMPAN/TERBITKAN/PAKAI) tetap ada — Riwayat versi memakai PAKAI
  & DELETE — dan sekarang ikut menyalin `petunjuk`/`tautanBahan` (petunjuk yang tidak
  disebut = tidak disentuh).
- **Menyimpan versi tidak memindahkan tab siapa pun**: `paketTahapLowongan()` membaca
  dokumen yang DIPASANG (`position_screening_forms` → akar), terbit atau belum. Karena itu
  tidak ada riwayat tahap; uji M1 #4 menguncinya.
- **Pratinjau memakai penampil yang SAMA**: teks WA = `teksPertanyaanWa()` (judul bagian
  tetap `*tebal*` — mockup menulisnya polos, tidak diikuti); pratinjau kandidat =
  `IsiBagian` yang diekspor dari `FormScreeningKandidat.tsx` (halaman `/s/` memakainya juga).
  Halaman kandidat tetap tanpa nomor soal — **kecuali prescreening & tes teknis sejak
  24 Oktober 2026 (K-M)**.
- ~~**Tes teknis TETAP tanpa pilihan ganda**~~ — **dibalik 24 Oktober 2026 (K-H)**: pilihan
  ganda boleh, TANPA kunci dan TANPA skor (baris "Pilihan ganda benar X dari Y" tidak
  digambar untuk UJIAN). `BENTUK_UTAMA` cuma urutan tampil di
  pemilih; bentuk lama dokumen tetap tampil di "Lainnya". Kunci prescreening yang sudah
  ada ikut tersalin. `sebutanBentuk()` = istilah mockup ("Isian singkat", "Tautan hasil
  kerja"); `LABEL_BENTUK` tetap untuk layar lain.
- **Bulan & tahun** disimpan `"YYYY-MM"` (`bulanTahunSah`/`tulisBulanTahun`), dua dropdown
  di `/s/` (bukan `type="month"`). **Tautan bahan** hanya UJIAN, hanya http/https
  (`bacaTautan`), tampil "Buka bahan soal ↗" di `/s/` dan "Bahan soal ↗" di
  `IsiJawabanScreening`. **Petunjuk** hanya UJIAN, tampil sebelum soal.
- ~~**Ditunda:** kelompok berulang dan nomor WhatsApp terkunci~~ — dibangun M1b (24 Oktober
  2026), lihat "Sesi akhir".

**"Coba isi seperti kandidat"** (28 Oktober 2026, mockup `docs/mockup/pratinjau-formulir/`):
tombol di bawah pratinjau samping penyunting → pop-up `CobaIsiKandidat.tsx` (Ponsel | Laptop,
Lanjut memeriksa, Kirim → ringkasan). **Tanpa API, tanpa data tersimpan**, dari draf yang
sedang disunting. Dibagi dengan halaman kandidat: `IsiBagian`, `langkahForm()`,
`periksaIsianKandidat()`; ringkasan = `susunBarisJawaban()` + `KartuIsianBaku`/`KartuJawaban`
(jendela Tinjau). Kepala halaman, isian baku, dan tombol langkah DITIRU dari
`FormScreeningKandidat` — ubah keduanya bersama. Jangan menggantinya dengan
`FormScreeningKandidat` + "mode pratinjau": halaman pelamar tidak boleh punya cabang itu.

**Lowongan ditutup — SATU penyaring** `src/lib/lowongan-pilihan.ts` (murni):
`lowonganDitutup()` (= `statusLowongan() === 'DITUTUP'`; "lewat tanggal tutup" tetap
ditawarkan), `opsiLowongan(daftar, tetap)` (yang sedang terpasang tetap muncul, bertanda
"(ditutup)"), `pisahLowongan()`, `KUERI_LOWONGAN_DIBUKA` (setara `{ isActive: true }`, dikunci
`cek:lowongan`), `POSISI_DITUTUP` (`?posisi=lowongan-ditutup`). Dipakai tab Lowongan,
Gabungkan, kolom Dipakai di, Pindahkan ke Lolos CV, Ubah data & posisi, Ketik manual,
Template pesan (`?ditutup=1`), saringan posisi Progress rekrutmen, `/s/`. **Daftar
lowongan lengkap TIDAK disaring** — lencana, nama posisi baris, dan paket per lamaran
tetap membacanya; yang disaring hanya opsinya. `cek:lowongan` memindai setiap pemilih;
pemilih BARU wajib memakai `opsiLowongan()` dan ditambahkan ke daftar pindainya.
Halaman Kandidat (M2b, 24 Oktober 2026) memakai `opsiLowongan()` di saringannya.

Sejak 24 Oktober 2026 (K-L) kartu lowongan RINGKAS, "Buka lowongan baru" berupa pop-up,
dan saklar · Gabungkan · Hapus pindah ke halaman Rincian (`[id]/KelolaLowongan.tsx`).
Selisih dari mockup yang disengaja (sebelum K-L): tab Lowongan tetap kartu H2 (saklar + formulir samping),
hanya ditambah penyembunyian; "ditutup <tgl>" memakai tanggal tutup yang diisi (jam saklar
dimatikan tidak tercatat); wizard "Langkah 2 dari 4" di pratinjau data diri tidak diikuti
(halaman kandidat satu gulungan).

Uji: `uji/m1/` (Playwright ke dev:staging, data `UJI-M1 —`; pembersih
`UJI_AWALAN="UJI-M1 —" UJI_EMAIL="uji-m1." npx tsx uji/f1f2/bersihkan.ts --hapus` lalu
`npx tsx uji/m1/bersihkan-jenis.ts --hapus`, yang juga membandingkan snapshot);
`npx tsx uji/m1/konsistensi-staging.ts` menjalankan `cek:konsistensi` ke staging.

### Template pesan — Tahap H3 (20 Oktober 2026, commit `ab1fdc9`)

Mockup `TP-Prescreening`, `TP-Psikotes`; keputusan bagian 9a. Migrasi
`20261024120000_template_pesan` — **`npm run db:deploy` SEBELUM deploy**:
halaman Template pesan dan panel kirim WA interview membaca dua kolom baru di
`wa_templates`. Hanya menambah.

`/hrd/template-pesan`: navigasi tegak **Jenis pesan** di kiri (`?tab=`), lalu
daftar template → penyunting → pratinjau terisi. Penyuntingnya
`template-pesan/PenyuntingTemplate.tsx` (prescreening, psikotes, tidak lolos);
undangan interview tetap `TemplateWaManager.tsx`, disusun ulang ke tata letak
yang sama.

| Jenis | Tabel | Cakupan (`cakupanTemplate()`) |
|---|---|---|
| Prescreening (WA) | `template_kiriman` | **per lowongan saja**, tanpa umum |
| Undangan psikotes | `template_kiriman` | **umum saja**, satu per saluran |
| Tidak lolos | `template_kiriman` | **umum saja**, satu per saluran, semua tahap |
| Undangan interview | `wa_templates` | beberapa variasi WA, **satu boleh default** |
| (Prescreening lewat aplikasi) | `template_kiriman` | per lowongan + umum — tidak di halaman ini |

SATU tabel untuk tiga jenis kiriman; tidak ada tabel kedua.

#### Pemeriksa bertingkat — `periksaTemplateKiriman()` mengembalikan `{ tolak, peringatan, terpenuhi }`

Satu pemeriksa, dipakai halaman ini, `JendelaKirim`, `JendelaKeluar`,
formulir Input lamaran (`periksaNaskahPsikotes()`, pembungkusnya), dan server
di ketiga jalur (simpan, kirim, `lamaran/manual`, penolakan; `BUAT_LINK`
dibuang 22 Oktober 2026).
`periksaNaskahUndangan()` **dibuang** — pemeriksa kedua untuk hal yang sama.

| Ditolak (tidak bisa disimpan maupun dikirim) | Peringatan (boleh, dikatakan) |
|---|---|
| `{{link}}` hilang (psikotes, prescreening aplikasi) | psikotes: "mohon tidak diteruskan kepada orang lain" hilang |
| nama asli tes — **di semua jenis**, isi & perihal | psikotes: "24 jam" hilang, atau angka jamnya bukan 24 |
| `{{tenggat}}` / lama berlaku dalam hari, minggu, pekan, bulan (psikotes) | prescreening WA: lowongan punya SoW tapi `{{sow}}` tidak dipakai |
| `{{sow}}` di jenis selain `PRESCREENING_WA` | prescreening WA: `{{sow}}` dipakai tapi lowongan belum punya SoW |
| `{{link}}`/`{{tenggat}}`/penanda asing, isi/perihal kosong, terlalu panjang | — |

Empat hal yang jangan diubah tanpa membaca ini:

- **"24 jam" dan "mohon tidak diteruskan" DILONGGARKAN DENGAN SADAR** — dulu
  ditolak (`cek:undangan` menguncinya); keputusan 9a menjadikannya
  peringatan. **Naskah bawaan** `naskahTesWa()` tetap memuat keduanya, dan
  pengunci `cek:whatsapp` atas naskah bawaan tidak dilonggarkan.
- **Tenggat yang bisa terbaca LEBIH PANJANG tetap DITOLAK** (dikonfirmasi HRD
  20 Oktober 2026): "48 jam" cuma diperingatkan, "7 hari"/"2 minggu"/
  `{{tenggat}}` ditolak. Arah selisih yang aman tidak berubah.
- **Nama asli tes**: `NAMA_ASLI_TES` + `namaTesDisebut()` di `nama-tes.ts`,
  digabung `TestDefinition.name` dari database (`namaTesDb()`, awalan "Tes "
  dibuang; dikirim ke layar lewat respons `SIAPKAN`). Kata utuh dengan batas
  huruf Unicode, tanpa peduli huruf besar-kecil — "discount", "Disclaimer",
  "papirus" tidak tertangkap. **Sejak 22 Oktober 2026 (keputusan HRD K4)
  template undangan interview ikut**: `periksaTemplate()` (`template-wa.ts`)
  memanggil `periksaTemplateKiriman()` dengan jenis `UNDANGAN_INTERVIEW` (tipe
  lokal `JenisPeriksa` — `JenisKiriman` & enum DB tidak disentuh). Penyimpan,
  layar Template pesan, dan panel kirim WA interview memberi `namaTesDb()`;
  template lama yang memuat nama asli tes tidak dibukakan WhatsApp-nya. Tabelnya
  tetap `wa_templates` — penyatuan ditunda, penyimpangan sah dari rencana H3.
- **`{{pertanyaan}}` tidak diperiksa saat simpan** (opsional). Halangan
  "dipakai tapi tanpa soal yang terbit" tetap dijaga saat KIRIM
  (`halanganPrescreeningWa()`), dan penyunting menampilkannya sebagai "boleh
  disimpan, tapi belum bisa dikirim". Peringatan SoW hanya muncul kalau
  `konteks.tautanSow` DISEBUT (undefined = jangan periksa).

#### Penyimpanan & catatan pengubah

- `simpanTemplate()` (menggantikan `simpanTemplateLowongan()`): `positionId`
  wajib null untuk UMUM, wajib terisi untuk prescreening WA. Aksi `TEMPLATE`
  route `/api/hrd/kiriman` — `positionId` sekarang `nullish`; `tahap` masih
  diterima dari pemanggil lama tapi diabaikan. Responsnya membawa `peringatan`.
  Aksi baru `HAPUS_TEMPLATE` (prescreening WA saja) — lowongannya jadi tanpa
  prescreening, dan layar mengatakannya sebelum tombol ditekan.
- `templateUntuk()` mengikuti cakupan: psikotes & penolakan **tidak membaca
  baris per lowongan** (tabelnya kosong saat H3 dijalankan, jadi tidak ada
  yang hilang). Jendela kirim & Tidak lolos: suntingan template UMUM satu
  untuk semua tab lowongan, dan "Perbarui template umum" menyimpannya sekali.
- **Siapa & kapan**: `template_kiriman.diubah_oleh_id` (sudah ada) dan
  `wa_templates.diubah_oleh_id` (baru), nama dicari dari `hrd_users` tanpa
  relasi. Baris interview lama tanpa pengubah jatuh ke `created_by_id`.
  Tampil "Terakhir diubah {nama} · {tanggal WIB}".
- **Per tahap penolakan kelak tanpa migrasi**: isi slot `tahap` di
  `kunciSasaran()` untuk PENOLAKAN, lalu `templateUntuk()` mencari bertahap →
  umum → bawaan. Layarnya belum dibangun.

#### Pratinjau terisi — `pratinjauTemplate()`

Pengisinya `isiTemplateKiriman()` yang sama dengan pengiriman; `{{link}}`
diganti `TAUTAN_CONTOH_PRATINJAU` — sengaja BUKAN alamat yang tampak sah.

- **Halaman Template pesan**: nama "Kandidat Contoh"; prescreening memakai
  `{{sow}}` dan `{{pertanyaan}}` SUNGGUHAN lowongan itu (`bahanPesanWa()`);
  psikotes/penolakan memakai posisi lowongan yang sedang dibuka, bukan nama
  karangan.
- **Jendela kirim prescreening WA**: pesan terisi untuk **kandidat pertama yang
  dipilih** di lowongan itu, bukan penanda berpil. Bahannya sudah ada di respons
  `SIAPKAN` — tidak ada API baru. Jenis lain tetap menampilkan teks berpenanda,
  karena di sana baris `{{link}}` WAJIB ADA perlu terlihat.
- Baris "disarankan" (dua kalimat psikotes) tidak lagi bergembok: gembok di
  sana berbohong sejak keduanya cuma diperingatkan. `{{link}}` tetap bergembok.

#### Undangan interview: satu default

`wa_templates.bawaan` + aksi `BAWAAN` di `POST /api/hrd/template-wa` (`id`
null = lepas default). `PanelWaInterview` memilih variasi default lebih dulu;
pilihan "(default)" ditandai di daftar. Membatalkan "tidak ada template yang
terpilih lebih dulu" (22 September 2026) — lihat "WhatsApp ke kandidat lewat
TEMPLATE HRD".

#### Belum di lingkup H3

- Naskah bawaan formulir Input lamaran dan `kirimUndanganTest()` (fallback
  "Kirim ulang undangan") **belum membaca template umum psikotes** — masih
  `naskahUndanganTesEmail()`. Pemeriksanya sudah sama; bunyi bawaannya belum.
- Template penolakan per tahap (datanya siap, layarnya belum).
- Izin akses tetap `requireHrd()`.

### Versi pesan WhatsApp + rotasi otomatis (27 Oktober 2026)

Keputusan user, mockup `docs/mockup/template-wa-versi/`. Migrasi
`20261107090000_versi_pesan_wa` (hanya menambah) — **`npm run db:deploy` DAN
`npm run staging:migrasi` SEBELUM deploy**; staging sudah terpasang 27 Oktober.

Pesan WhatsApp boleh punya **beberapa versi** (maks. `BATAS_VERSI_WA` = 5,
huruf A–E + judul opsional), dan aplikasi **membagikannya sendiri** ke kandidat
supaya pesan berurutan dari nomor HRD tidak berbunyi sama (mudah ditandai spam).
**Email tidak berversi.**

| Pesan | Tempat versi | Cakupan |
|---|---|---|
| Prescreening (WA) | `template_kiriman` | **per lowongan** — tetap tanpa template umum |
| Undangan psikotes · Tidak lolos | `template_kiriman` | umum, semua lowongan |
| Undangan interview | `wa_templates` | umum; saklar `aktif` **menggantikan "default"** H3 |

- **Kunci**: `template_kiriman.varian/judul/aktif`; `kunciSasaran({…, varian})`
  memberi akhiran `|vN` hanya untuk versi > 1 — **kunci versi 1 = kunci lama**,
  jadi template yang sudah tersimpan terbaca sebagai Versi A tanpa disentuh
  (`cek:undangan`). Penyimpanan per versi di `kiriman.ts`: `simpanTemplate()`
  (`templateId` = sunting, `baru` = tambah, nomor terkecil yang kosong),
  `aturAktifVersi()` (menyalakan diperiksa `periksaTemplateKiriman()` — versi
  yang ditolak tidak bisa ikut rotasi), `hapusVersi()`, `salinVersi()`.
  Route `/api/hrd/kiriman`: `TEMPLATE` (+`templateId`/`baru`/`judul`),
  `VERSI_AKTIF`, `HAPUS_VERSI`, `SALIN_VERSI`.
- **Rotasi = `bagiVersi()`** (`template-kiriman.ts`, murni): acak berimbang —
  mulai dari versi acak lalu bergiliran mengikuti urutan kandidat, jadi dua
  pesan berurutan tidak pernah sama dan tiap versi terpakai hampir rata.
  Dibagi di **jendela kirim** (`JendelaKirim`, `JendelaKeluar`) saat datanya
  termuat; template umum dirotasi melintasi seluruh antrean, prescreening per
  lowongan. HRD boleh mengganti versi per kandidat (kolom Versi di Penerima).
  Undangan interview (satu kandidat per panel): `PanelWaInterview` memilih acak
  di antara variasi aktif, menghindari yang terakhir dipakai di peramban itu
  (`localStorage`, kemudahan saja).
- **Versi tercatat per kiriman**: `kiriman_kandidat.template_id` + sebutannya
  di `judul_template` ("Versi B · Singkat", + "(disunting …)"). Prescreening WA
  (teksnya tidak disimpan) menyusun ulang pesan "Buka lagi"/antrean yang
  dilanjutkan dari **versi yang tercatat** (`pesanWaUntuk(…, templateId)` lewat
  `versiWaDipakai()`), bukan rotasi baru.
- **"Lowongan memakai prescreening" = punya versi AKTIF** — kueri
  `templateKiriman` di `screening-paket.ts`, `IsiLowongan`, Rincian lowongan, dan
  `cek:konsistensi` menyaring `aktif: true`. Mematikan/menghapus versi aktif
  terakhir bisa memindahkan kandidat → `VERSI_AKTIF`/`HAPUS_VERSI` dibungkus
  `denganRiwayatLowongan()`, sama dengan `HAPUS_TEMPLATE` (yang kini menghapus
  SEMUA versi). Layar menyebut akibatnya sebelum ditekan.
- **Salin dari lowongan lain** (prescreening): versi salinan masuk **NONAKTIF**
  — kalimat ketikan bisa menyebut lowongan sumbernya; `{{pertanyaan}}`/`{{sow}}`
  mengikuti lowongan tujuan. Lowongan **ditutup** tetap jadi sumber.
- **Lowongan ditutup** di Template pesan → Prescreening: tersembunyi secara
  bawaan, **kecuali yang masih punya kandidat di Lolos CV**
  (`hitungLolosCvPerLowongan()`, aturan tab yang sama) — pesannya masih terkirim.
  Menutup lowongan tidak menonaktifkan versinya.
- **Undangan interview tampil seperti psikotes** (permintaan user, 27 Oktober):
  sisi WhatsApp memakai `PenyuntingTemplate` berversi yang sama, lewat
  `PenyimpanVersi` di `PenyuntingInterview` yang memanggil
  `/api/hrd/template-wa` — tabelnya tetap `wa_templates`. `TemplateWaManager`
  dibuang. Judul wajib di `wa_templates`, opsional di layar: versi tanpa judul
  disimpan "Versi B" dan dibaca kembali sebagai tanpa judul; hurufnya mengikuti
  urutan variasi (bisa bergeser kalau yang di depan dihapus), batasnya
  `BATAS_JUMLAH_TEMPLATE` (= `BATAS_VERSI_WA`, 5 — dulu 10).
- **Penutup email interview bisa disunting** (27 Oktober): penanda
  `{{rincian}}` — hanya EMAIL undangan interview (`penandaUntuk(jenis,
  saluran)`), paling banyak sekali — menandai tempat rincian jadwal + tautan
  formulir disisipkan `suratUndanganInterview()`; selebihnya, termasuk penutup,
  persis tulisan HRD. **`{{rincian}}` WAJIB** di email interview (surat tanpa
  jadwal ditolak, seperti `{{link}}` di psikotes). **Pratinjau = persis yang
  diketik** (`hanyaYangDitulis`) — tidak ada bagian yang ditempel diam-diam
  (permintaan user). Template TANPA penanda yang tersimpan sebelumnya dirapikan
  saat DIBACA — `rapikanTemplateInterviewLama()` di `naskahEmailInterview()`
  (pengirim) dan halaman Template pesan — jadi kotak tulis langsung
  menampilkan `{{rincian}}` + penutup bawaan; `cek:surat` membuktikan surat
  hasilnya sama persis dengan susunan lama. Naskah bawaan
  `NASKAH_UNDANGAN_INTERVIEW_EMAIL` memuat `{{rincian}}` + penutup.
- **Gabungkan lowongan**: aturan lama per baris tetap — template tujuan menang,
  SEMUA versi asal dibuang (atau dipindah semua kalau tujuan belum punya);
  kunci baru ikut `varian`.

- **Template "Tes teknis"** (27 Oktober 2026, migrasi `20261107100000_kiriman_ujian`
  — satu nilai enum `JenisKiriman.UJIAN` di ekor; staging sudah terpasang):
  tautan ujian tulis dari tab Tes teknis. Template umum (email + versi WA,
  wajib `{{link}}`), isi awalnya PERSIS naskah lama (prescreening tanpa SoW,
  `cek:undangan`). Email (satuan & massal) lewat `/api/hrd/screening/tautan`
  memakai template ini dan mencatat teksnya (`catatKiriman` jenis UJIAN) —
  "Kirim ulang" di Surat belum terkirim membacanya. Panel WA di Progress
  rekrutmen mengambil versi aktif (acak, bisa diganti). Aksi baca
  `TEMPLATE_PSIKOTES` menerima `jenis` PSIKOTES | UJIAN.
- **Input lamaran & Kirim ulang undangan** memakai template Undangan psikotes
  (formulir: email + versi WA acak; kirim ulang: teks yang dulu terkirim →
  template → naskah kode). Naskah di kode tetap ada sebagai cadangan, dan
  sengaja TIDAK disalin ke database (keputusan 27 Oktober: tampil di layar
  sebagai "bawaan aplikasi", tersimpan begitu HRD menekan Simpan).

Yang belum: laporan "versi mana paling sering dibalas"; template prescreening
umum (sengaja tidak — membalik keputusan 20 Oktober).

### Psikotes — Tahap H4 (20 Oktober 2026, commit `b7c4309`)

Mockup `PS-Tes`, `PS-Video`; keputusan bagian 9a. Migrasi
`20261025120000_psikotes_pengaturan` — **`npm run db:deploy` SEBELUM deploy**
(hanya menambah dua tabel; halaman kandidat tidak mati tanpanya karena pembaca
video menelan kegagalan, tapi tab Video tidak bisa menyimpan).

#### Izin: semua HRD MELIHAT, hanya admin MENGUBAH

Menyimpang dari 9a yang menulis "hanya admin" — keputusan tahap ini, dan 9a sudah
diselaraskan. Semua HRD membuka `/hrd/psikotes` (tiga tab) dan memakai Simulasi;
yang mengubah — saklar aktif tes, tautan video, norma (Tahap H5), dan nanti
gambar CFIT (H6) — hanya admin.

- Halaman: `requireHrd()`, lalu `user.role === ADMIN` dari HASIL GUARD (database),
  bukan `session.user`, diteruskan sebagai `bolehUbah`. Non-admin melihat lencana
  & kotak baca-saja.
- Route `POST /api/hrd/psikotes/tes` dan `/video` memakai `getApiAdminUser()` →
  403. **Route-nya yang menjaga**, bukan tersembunyinya saklar.
- Setiap perubahan ditulis ke **`catatan_pengaturan`** (`src/lib/catatan-pengaturan.ts`)
  dalam transaksi yang SAMA dengan perubahannya: `jenis` (teks — `TES_AKTIF`,
  `VIDEO_YOUTUBE`; norma & gambar menyusul tanpa migrasi), `sasaran`, `sebelum`,
  `sesudah`, `olehId` (kosong = lewat terminal), waktu. Bukan `review_logs`, yang
  menempel pada hasil/sesi kandidat. Tampil sebagai "diubah {nama} · {waktu}" dan
  `Rincian` "Riwayat perubahan".

#### Tab Tes (`tes/IsiTes.tsx`, ditulis ulang)

Satu baris per test (kecuali `KODE_CONTOH` — disebut di baris CFIT sebagai
"+ N soal contoh untuk simulasi"): nama asli + samaran (`nama-tes.ts`), saklar,
soal & waktu (`lama-tes.ts`), norma aktif (nama · versi · `effectiveFrom ??
createdAt` WIB), kelengkapan. **Semua angka dibaca dari data; yang tidak ada "—".**
Kolom Tindakan mockup **dibangun Tahap H6**: tombol "Bank soal" (CFIT) dan "Norma"
— tautan yang dulu menumpang di kolom Soal & Norma dibuang, karena mudah
terlewat. Urutan baris mengikuti mockup (`URUTAN_TES` di `IsiTes.tsx`), bukan
abjad kode. "Lihat soal" untuk tes lain belum digambar: halamannya belum ada. Riwayat versi norma dari kartu lama pindah ke `Rincian` "Riwayat norma per
tes".

**Saklar aktif menggantikan "lewat terminal, bukan tombol".** Aturannya pindah dari
`scripts/aktifkan-test.ts` ke `src/lib/tes-aktif.ts` (murni, `cek:simulasi`);
pelaksananya `ubahAktifTes()` di `tes-aktif-simpan.ts`, dipakai route DAN
`npm run tes:aktif` — keduanya tercatat. Yang tetap: menyalakan ditolak kalau bank
soal kosong, engine belum ada, atau **test lain bernama sama sedang aktif** (dua
bentuk Kraepelin — tidak ditukar otomatis); `CFIT_CONTOH` tidak bisa diubah sama
sekali. Mematikan ditegaskan dua langkah dan menyebut bahwa link yang sudah
dikirim tidak berubah.

#### Panel Kelengkapan — dihitung, atau dicatat tangan

`src/lib/kelengkapan-psikotes.ts` (murni; `cek:video` & `cek:simulasi`).

| Asal | Butir |
|---|---|
| dihitung | bank soal kosong · engine belum ada · ada norma tapi tak satu pun aktif · rentang kategori norma aktif tanpa deskripsi · tautan YouTube kosong untuk tes aktif · **norma aktif tidak terbaca pencari** · **kalimat tafsir kosong** · **kombinasi tanda DISC tanpa rumus** (tiga yang terakhir sejak 22 Oktober 2026) |
| dicatat tangan | `prisma/data/kelengkapan-psikotes.json` — ditandai "dicatat tangan" di layar; **kosong sejak 22 Oktober 2026** |

Yang **sengaja tidak dihitung**: "tanpa tabel norma" (Belbin ipsatif dan Kraepelin
kolom memang tanpa norma), "norma tanpa baris kategori" (DISC sengaja tanpa
kategori), dan sel konversi DISC yang kosong (importer tidak membuat barisnya,
jadi database tidak bisa membedakannya).

**Tiga butir hitung baru (audit psikotes 22 Oktober 2026,
`docs/audit-psikotes-2026-10-22.md`)** — tafsir PAPI kosong 11 Agustus–22
Oktober tanpa satu pun tanda di panel ini:

- **Norma tidak terbaca pencari** — `nilaiTakDitemukan()` atas norma aktif,
  dengan `toLookup()` aplikasi. Fungsinya pindah dari `scripts/_norma-berkas.ts`
  ke `src/lib/norma-cakupan.ts` (skrip mengekspornya kembali): satu pemeriksa
  untuk `cek:norma`, `periksa:norma`, dan panel ini.
- **Kalimat tafsir kosong** — `tafsirKosong()`: PAPI (setiap faktor di bank
  soal punya nama & keterangan), Belbin (setiap peran punya nama, kelebihan,
  kekurangan), DISC (setiap rumus punya profil; profil punya kepribadian &
  deskripsi), Kraepelin kotak (setiap pasangan 1..maks skala norma aktif punya
  interpretasi), CFIT (setiap hasil tabel IQ aktif jatuh ke satu kategori).
- **Kombinasi DISC tanpa rumus** — `polaDiscTanpaRumus()` atas rumus di
  database (hanya TANDA). Audit membuktikan `++++` dan `−−−−` **bisa terjadi**
  di ketiga Line (enumerasi seluruh tally yang mungkin; simulasi: 14% jawaban
  acak, 0,04–0,3% penjawab konsisten), jadi butirnya menunggu psikolog dan
  hilang sendiri begitu kedua pola diberi rumus.

**"Norma ≠ berkas repo" — butir MERAH** (`butirNormaBerbedaBerkas()`, usulan 3
audit, keputusan HRD 22 Oktober 2026): hanya kalau versi aktif berasal dari
**impor berkas** (`asal` `BERKAS_REPO`, atau kosong = import sebelum H5) dan
sidiknya ≠ sidik berkas repo (`sidikBerkasRepo()`). Versi yang dibuat **lewat
layar** (unggah / ubah sel) memang boleh berbeda: tidak merah, kolom Norma
berlaku menulis "diubah lewat layar oleh <siapa>, <tanggal>". Berkas yang tidak
terbaca di server = tidak dinilai. Karena itu kelima berkas norma ikut disebut
di `outputFileTracingIncludes` untuk `/hrd/psikotes`. Inilah butir yang akan
menyala untuk PAPI v3 produksi (22 Okt 2026).

**Lebar gambar CFIT BUKAN butir lagi** (keputusan HRD K-P1, 22 Oktober 2026);
penanda amber di bawah 1.500 px tetap di halaman Bank soal CFIT, dan halaman Tes
tidak lagi membaca lebar berkas. **Dua butir tulis tangan Kraepelin dibuang**
(K-P2: soal acak berbenih, norma v2 belum ditinjau) — keduanya tetap tercatat di
README "Belum dikerjakan" sebagai keadaan, bukan pekerjaan yang ditunggu.

Berkas tulis tangan **hanya memuat yang tercatat di README "Belum dikerjakan"**
dan yang tidak bisa dihitung. Hapus butirnya saat dijawab; jangan menambah butir
karangan. "Durasi DISC/Belbin/PAPI masih asumsi" tidak dimasukkan — HRD
memutuskan membiarkannya.

#### Tab Video instruksi (`psikotes/IsiVideo.tsx` + `VideoManager.tsx`)

Enam tautan, isian dinilai selagi diketik dengan `periksaTautanVideo()` (pemeriksa
route-nya juga); yang dikirim hanya baris yang berubah. Kolom **"Yang diputar
sekarang"** dihitung server dengan `pilihSumberVideo()` — fungsi yang sama dengan
halaman tes — memakai `videoTersediaRinci()` (`video-storage.ts`), yang
membedakan Supabase tidak diatur, tidak menjawab, dan berkas belum diunggah.
Bilah sub-tab menampilkan "N kosong" dari `videoKosong()`, aturan yang sama dengan
panel Kelengkapan.

### Norma dari layar — Tahap H5 (21 Oktober 2026, commit `82382fa`)

Mockup `PS-Norma`; keputusan bagian 9a. Halaman `/hrd/psikotes/norma/[kode]`
(`papi` · `disc` · `kraepelin` · `cfit`), ditautkan dari kolom "Norma berlaku"
di tab Tes. Migrasi `20261026120000_norma_berversi` — **`npm run db:deploy`
SEBELUM deploy**: halaman norma, `periksa:norma`, dan keempat importer
menulis/membaca kolom barunya. Hanya menambah.

**Lingkupnya hanya `norm_tables`/`norm_bands`.** Kategori & interpretasi IQ,
interpretasi Kraepelin, dan profil DISC tetap berkas + deploy. Deskripsi PAPI
**ikut** (ia tersimpan di `norm_bands` dan berversi bersama batasnya —
keputusan HRD 21 Oktober 2026).

#### Satu pembaca, satu pemeriksa — `src/lib/norma.ts`

Murni (dipakai juga di browser). `bacaBerkasNorma()` → `periksaNorma()` →
`keBand()`; kebalikannya `dariBand()` dan `tulisCsvNorma()`; `bandingkanNorma()`
untuk pratinjau unggah. Aturannya **DIPINDAH apa adanya** dari keempat importer:
cakupan diperiksa angka per angka (PAPI 0..9 per faktor, Kraepelin 0..999 per
dimensi, CFIT 0..50 dengan satu batas di tiap ujung), DISC kunci urut satu-satu
dan kolom monoton, sel DISC kosong = **peringatan, tanpa baris** (tidak pernah
diisi). Saat dipindah, band yang dihasilkan dibandingkan dengan keluaran
importer lama untuk keempat berkas: **identik**, dan seluruh `verify:*` keluar
sama persis.

`cek:norma` mengunci: keempat berkas lolos; berkas → band → isi → CSV → band
sama persis (termasuk "di bawah IQ 55" tanpa angka dan ujung DISC −99/99);
suntingan yang wajib ditolak; koreksi Kraepelin 18 Agustus 2026 tetap tertutup.

#### Satu jalan tulis — `simpanVersiNorma()` (`norma-simpan.ts`)

Dipakai route DAN importer (`prisma/norma-cli.ts`, yang menjadikan keempat
importer tipis). Empat hal yang jangan diubah tanpa membaca ini:

- **Selalu versi baru**; yang aktif dinonaktifkan, tidak pernah dihapus
  (`updateMany` atas seluruh tabel aktif test itu — sama dengan importer lama).
- **Alasan wajib** (`periksaAlasan()`, ≥ 10 huruf) — termasuk importer
  terminal (`--alasan`). Siapa & kapan tercatat di versi itu sendiri DAN di
  `catatan_pengaturan` jenis `NORMA`, dalam satu transaksi.
- **Dari layar, versi yang disalin harus MASIH berlaku** (`dariVersiId`,
  diperiksa di dalam transaksi → 409). Importer tidak memeriksanya: ia memang
  menggantikan apa pun yang berlaku.
- **Unggah dibaca ulang SERVER** dari teks berkasnya; hasil bacaan browser hanya
  untuk pratinjau. DISC boleh satu berkas saja — yang lain disalin dari versi
  berlaku.

`cariDefinisiNorma()` mencari CFIT lewat metode scoring **di luar bank soal
contoh** — importer lama tidak menyaringnya, dan `CFIT_CONTOH` juga ber-`CFIT_IQ`.

#### Menelusuri dua sumber

| Pertanyaan | Jawabannya di |
|---|---|
| versi ini dari mana? | `asal`: `BERKAS_REPO` · `UNGGAH` · `UBAH_SEL`; NULL = import sebelum H5 |
| kenapa, oleh siapa, kapan | `alasan`, `dibuat_oleh_id` (NULL = terminal), `created_at` |
| menggantikan versi mana | `dari_versi_id` |
| sama dengan berkas repo? | `sidik` = SHA-256 `teksBaku()`; layar & `npm run periksa:norma` |

Sidik dihitung atas DATA yang dibaca engine, bukan teks berkas — komentar `#`
tidak ikut. Versi lama tanpa kolom `sidik` dihitung dari barisnya saat dibaca.
Berkas repo dibaca di produksi lewat `outputFileTracingIncludes`.

**Unduh CSV** (`/api/hrd/psikotes/norma/[id]/csv`, semua HRD) menghasilkan
berkas bernama sama dengan di repo, siap menimpanya. Komentar repo tidak ikut —
salin baris datanya kalau komentarnya mau dipertahankan.

#### Hasil lama: tetap, atau hitung ulang bertahap

> **"Hitung ulang semua" diganti 21 Oktober 2026** — hitung ulang sekarang
> hanya untuk RENTANG tanggal selesai dikerjakan, dengan pilihan hasil yang
> sudah dikirim ke user, dan tiap jalan tercatat mulai & selesainya. Deteksi
> "Lanjutkan" dari catatan `NORMA` di bawah ikut diganti. Lihat "Paket tes,
> lowongan ditutup, hasil beku — keputusan HRD 21 Oktober 2026".

Bawaan **tetap memakai versi lama** — tidak ada yang berubah. "Hitung ulang
semua" berjalan per 10 hasil (`hitungUlangBatch()` di `hitung-ulang.ts`),
diulang browser dengan Hentikan; bisa dilanjutkan karena yang selesai keluar
sendiri dari saringan ("Lanjutkan hitung ulang" muncul kalau catatan `NORMA`
terakhir memilih hitung ulang dan masih ada sisa).

- **Hasil yang dihitung dengan RUMUS LAIN dilewati** dan disebut jumlahnya.
  `calculateAttemptResult()` selalu memakai norma aktif DAN `formulaVersion`
  yang berlaku — menghitung ulang hasil Kraepelin v1/v2 berarti memindahkannya
  ke v3 tanpa ada yang memutuskannya.
- Simulasi tidak ikut. Setiap hasil yang dihitung ulang meninggalkan snapshot
  di `review_logs` — `hitungUlangHasil()`, satu fungsi dengan tombol "Hitung
  ulang" di halaman hasil (route recalculate memanggilnya).
- ~~**Tombol "Hitung ulang" per hasil TIDAK diubah**: selalu memakai norma
  berlaku.~~ **Diubah H7b (21 Oktober 2026, temuan I1):** hanya **admin** (layar
  DAN route, 403), versi norma **dipilih tegas** (tanpa pilihan bawaan; versi
  lama boleh), **alasan wajib** (`periksaAlasan()`), rumusnya **rumus hasil itu
  sendiri** (tidak pernah pindah rumus), sesi simulasi ditolak, tercatat di
  `catatan_pengaturan` jenis `HITUNG_ULANG_HASIL` + snapshot `review_logs`, dan
  **tidak menyentuh `hasil_terkirim`**. Jalurnya `hitungUlangSatuHasil()`;
  `calculateAttemptResult(attemptId, opsi)` tanpa opsi tetap sama persis.
  Halaman hasil tetap mengatakan kalau hasil itu dihitung dengan versi lain.

#### Izin

Melihat: semua HRD. Ubah sel, unggah, hitung ulang, **dan unduh CSV** (sejak
22 Oktober 2026, keputusan HRD K5): admin — `getApiAdminUser()` di
`POST /api/hrd/psikotes/norma` dan `GET …/norma/[id]/csv` (403), `bolehUbah` di
halaman (kolom Unduh hanya untuk admin).

### Tampilan hasil psikotes — M3 (23 Oktober 2026)

Mockup `docs/mockup/hasil-psikotes/Hasil-*.dc.html`. **Hanya tata letak, warna,
urutan bagian layar, dan lipatan** — kalimat tafsir, skor, norma, dan salinan
beku tidak disentuh (`verify:*` & `cek:*` keluar identik; spek
`uji/psikotes/05-urutan-tafsir` membuktikan setiap kalimat tafsir ada dan
URUTANNYA sama di kode lama & baru, termasuk salinan beku `/u`).

**Satu komponen per tes, di semua tempat**: kelima kartu di
`src/app/hrd/results/[resultId]/` lewat `ProfilHasil` — dipakai jendela Tinjau
hasil (tab Psikotes/Tes teknis, dan baca-saja di tab lain), halaman hasil
`/hrd/results/[id]`, dan `/u` (`untukUser`). Halaman cetak gabungan
`/hrd/sessions/[id]/hasil` **ikut memakai `ProfilHasil` sejak M3b (24 Oktober 2026)**.

| Bagian | Yang berlaku sejak M3 |
|---|---|
| Kepala Tinjau hasil | "Hasil psikotes kandidat", nama, **Lowongan** (`sebutanPosisi()` di route `…/hasil` — dulu "jabatan · posisi" yang terbaca "Staff · - Posisi untuk TRIAL"), email, Selesai. Kolom kanan (M3c): tombol "Kirim hasil ke user", di bawahnya satu baris lencana keputusan · waktu · nama ("hanya dibaca di tahap ini" = tooltip lencana) atau "Menunggu keputusan HRD". **Tanpa tautan ke halaman sesi** (keputusan HRD — jalan ke sana lewat menu ⋯, putaran berikutnya) |
| Kirim hasil ke user | tombol di kepala → `PanelKirimUser` dalam pop-up di atas jendela (fungsi sama; juga saat baca-saja) |
| Bilah keputusan | hanya kalau bukan `bacaSaja`; di baca-saja keadaannya di kepala |
| Tab tes | lencana amber "N catatan" (= `peringatan.length`) atau "perlu diperiksa" (ringkasan kosong) — sumber yang sama dengan titik amber lama |
| Bilah di bawah tab | **satu baris** (M3c): saklar Ringkasan \| Jawaban di kiri; versi norma + "Dihitung ulang: cocok" di kanan (`BarisHitungUlang ringkas`; kalimat lengkap & selisih di tooltip; TIDAK COCOK tetap merah bertulisan). Turun dua baris di layar sempit. Kalimat ipsatif tidak di sini lagi — di kartu |
| PAPI | tabel 20 faktor per AREA dari `summary.groups` (nama area dari data, bukan mockup) — sejak M3c nama area = **judul baris** di atas kelompoknya (dulu kolom kiri 150px yang melipat nama faktor), kolom kode · nama · bilah 160px · skor, tinggi baris rata; nama faktor (layar HRD) `<button>` tanpa garis bawah permanen — garis bawah saat disentuh/fokus + `IconSaring`; subjudul tanpa "bilah abu-abu…" (catatan desain); radar dilipat; area pertama & faktor pertama terbuka; **"Kalau skornya rendah/tinggi" KEDUANYA terlipat tanpa lencana** — PAPI tidak punya batas rendah/tinggi |
| CFIT | kaki "Tabel konversi: …" tidak digambar di Tinjau hasil (`tanpaKakiNorma`, M3c — versi norma sudah di bilah); IQ tinta + "/ambang" **tetap** (ambang = data tafsir); catatan "dari tabel konversi · boleh dibandingkan" di bawah angka (HRD saja); kunci ganda hanya di kotak "Perlu diperhatikan" (tidak diulang di paragraf); tabel per bagian berbilah netral + %; tombol "Lihat N soal ini" di kotak "Perlu diperhatikan" (M4) |
| Kraepelin | netral; kotak amber "Tombol PINDAH ditekan …" tidak digambar di layar yang sudah menampilkan peringatan engine yang sama (Tinjau hasil, halaman hasil HRD — `peringatanTampil`, M3c), `/u` tetap; grafik per bagian TUMPUK benar (abu tua) + salah (rose-300) dari `summary.segmen`, legenda bertulisan; "dilewati" per bagian TIDAK di Ringkasan — di tampilan Jawaban (M4), lihat di bawah |
| DISC | grafik 330×232, nilai di tiap titik (koma desimal, minus sungguhan), kartu profil berdiri sendiri di bawah grafiknya; garis HIJAU mengikuti mockup (keputusan HRD 23 Okt) |
| Belbin | poligon LURUS dan HIJAU (mockup, keputusan HRD 23 Okt), cincin segi sembilan, bilah proporsi netral, label utuh + skor; kalimat penjelas lengkungan dibuang (teks UI, bukan tafsir); "· garis lurus antar sumbu" ikut dibuang (M3c) |
| `/u` | logo `public/brand/logo-infarm-career.png` (**hanya `/u`**); kepala rata tengah + pil Untuk/Rahasia/Tautan berlaku sampai (`expiresAt`); bilah tab menempel (logo kecil + nama); nama tes tanpa samaran; versi norma di kaki tab; footer "Dikirim … · `lastSentAt`"; cetak = kop nama + Rahasia diulang tiap halaman (`print:table-header-group`), semua panel & lipatan tercetak (`beforeprint` di `PanelTab`) |

Semua lipatan memakai `<details>` — isinya tetap di DOM, jadi tercetak dan
terbaca uji (`textContent`). **Jangan mengganti lipatan dengan render
bersyarat**: kalimat yang tidak di-DOM hilang dari cetakan dan dari uji.

Spek 04 (`04-hasil-lama`) membandingkan baris teks UI apa adanya, jadi BEDA
sejak M3 karena tata letaknya — penggantinya spek 05 (urutan kalimat tafsir).

### Tampilan Jawaban & hitung ulang audit — M4 (23 Oktober 2026)

Mockup `Hasil-CFIT-Jawaban`, `Hasil-Kraepelin-Jawaban`. Gunanya: HRD bisa
**mengaudit** hasil psikotes — melihat soal dan jawaban mentah kandidat, dan
melihat bahwa skor yang tampil memang keluaran fungsi skor aplikasi atas jawaban
itu. Skor, norma, tafsir, runner, dan lamanya tes **tidak disentuh** (`verify:*`
identik sebelum/sesudah). **Tanpa migrasi.**

**Tempatnya:** saklar **Ringkasan | Jawaban** di bilah bawah tab tes jendela
Tinjau hasil (bawaan Ringkasan, kembali ke sana tiap ganti tab), dan bagian
**"Jawaban kandidat"** di halaman hasil `/hrd/results/[id]` — SATU komponen
(`src/app/hrd/_ui/jawaban/TampilanJawaban.tsx`), bukan salinan. Bagian lama
halaman hasil ("Jawaban tiap soal / kontribusi tiap blok" dan "Jawaban asli
kandidat", termasuk salinan aturan benar/salah CFIT) DIBUANG.

Jendela Tinjau hasil selebar **1320px** (`Modal lebar="hasil"`, lebar rancangan
mockup — permintaan HRD 23 Oktober 2026), tetap rata tengah. Jendela lain yang
memakai `lebar` (Input lamaran) tetap `max-w-6xl`.

**Status hitung ulang** — baris di bilah yang sama, dibaca saat tab tes dibuka:

| Bunyi | Artinya |
|---|---|
| "Dihitung ulang dari N jawaban: cocok dengan hasil tersimpan" (hijau tua + centang) | engine dijalankan ulang atas jawaban tersimpan, dengan norma, rumus, dan versi tafsir MILIK hasil itu; `summary`, `warnings`, dan skor per dimensi sama persis |
| "… TIDAK COCOK …" (merah, beserta selisihnya) | yang tampil bukan keluaran engine atas jawaban yang ada — data perlu diperiksa, jangan dipakai memutuskan |
| "Tidak bisa dihitung ulang: …" (abu) | simulasi (tidak pernah dinilai), belum dihitung, perhitungan tersimpan gagal, atau engine galat |

Kraepelin berbunyi "dari N **soal tersimpan**".

Jalurnya: `hitungUlangAudit()` (`src/lib/hitung-ulang-audit.ts`, TIDAK PERNAH
menulis) → `hitungKering()` (`run.ts` — masukan & engine yang sama dengan
perhitungan yang disimpan; kini ikut mengembalikan skor, kontribusi, langkah,
dan masukan; `tanpaNorma` untuk hasil yang tersimpan tanpa norma) →
`bandingkanHasil()` (`hitung-ulang-banding.ts`, murni). Route:
`GET /api/hrd/hasil/[resultId]/jawaban` (`?isi=status` = baris status saja),
`getApiHrdUser()`.

**Status tiap soal DIBACA dari keluaran engine**, tidak dihitung di layar —
`rincian` di `calculationSteps` (CFIT, Kraepelin) dan `contributions` (PAPI,
DISC, Belbin); penyusunnya `susunJawaban()` (`src/lib/jawaban-audit.ts`, murni).
Kalimat soal & pernyataan dari bank soal apa adanya (aturan B).

| Tes | Isi tampilan Jawaban |
|---|---|
| CFIT | saringan Semua · Benar · Salah · Kunci ganda kurang huruf · Tidak dijawab + per bagian; baris: no (dan no di gambar), bagian, gambar kecil (Perbesar, route HRD), kunci, jawaban, status ("Salah · kurang N huruf"), lama bagian. "Lihat N soal ini" membuka saringan kunci ganda. **Kunci terlihat semua HRD login** (keputusan HRD 23 Okt, sama dengan halaman hasil dulu); "Tampilkan kunci" Bank soal tetap admin |
| Kraepelin kotak | ringkas angka; grafik per bagian benar/salah/dilewati; kisi soal per bagian; panel soal (kotak 5×5 yang SAMA dengan layar kandidat, "a + b = n → kunci", jawaban, status, jeda dari `timeSpentMs`, sebelumnya/berikutnya); tabel "Hanya salah & dilewati" |
| PAPI | 90 pasang pernyataan, pilihan ditandai, faktor yang mendapat poin; saringan "penyumbang faktor". Di jendela Tinjau hasil, nama faktor di tabel Ringkasan = tombol ke saringan itu (halaman hasil: lewat pilihan saringan saja — server component tidak bisa memberi penangan klik) |
| DISC | tiap blok: kata + dimensi + Paling/Kurang + poin yang dihitung (bertanda * = dipilih tapi tidak dihitung); jumlah per Line dari `summary.profile` |
| Belbin | matriks bagian × peran (poin dari kontribusi, total per bagian, jumlah = total peran Ringkasan) + rincian kalimat per bagian (terlipat) |

Lima hal yang jangan diubah tanpa membaca ini:

- **Kraepelin "bagian" = segmen antar PINDAH dari `summary.segmen`**, panjangnya
  berbeda tiap bagian — bukan 10 × 13 seperti contoh mockup. "Dilewati" = soal
  berlabel `PINDAH` di rincian engine (yang hangus saat PINDAH ditekan); per
  bagian jumlahnya selalu 1 kecuali bagian terakhir, menurut definisi segmen —
  karena itu TIDAK ditambahkan ke grafik Ringkasan. "Tidak dicapai" (sesudah soal
  terakhir yang dibuka) digambar terpisah dan tidak dihitung apa pun.
- **Soal Kraepelin dibuat ulang dari benih** — kisinya hanya tampil kalau hitung
  ulangnya COCOK; kalau tidak: "Soal sesi ini tidak tersimpan — tidak bisa
  diaudit per soal" (ringkasan tetap). Yang menjamin pembuat soal tidak berubah:
  `cek:kraepelin-benih`. Benihnya tidak pernah ikut respons; yang ikut cuma versi
  pembuat soal (`versiPembuatSoal()`).
- **Gambar CFIT yang tampil = versi yang BERLAKU SEKARANG** (route HRD
  `/api/hrd/cfit/gambar/[nomor]`), **bukan pasti gambar yang dilihat
  kandidat** — dikatakan di kaki tabel. Penggantian lewat Bank soal (H6)
  memang hanya untuk pindaian ulang soal yang sama, tapi kesamaannya dinyatakan
  orang, bukan diperiksa program. Kalau gambar soal itu pernah diganti,
  bandingkan tanggal penggantiannya (Psikotes → Tes → Bank soal, riwayat versi
  per soal; `gambar_soal_cfit.created_at`) dengan tanggal kandidat mengerjakan
  bagiannya. Tampilan Jawaban belum menandai soal yang gambarnya diganti
  sesudah dikerjakan.
- **Hanya HRD login** — tidak pernah di `/u`, `/s`, surat, atau "Kirim hasil ke
  user"; `cek:gambar-cfit` memindai jalur itu tidak menyentuh modul/route
  Jawaban. Halaman `/u` tidak memuat saklar maupun kalimat "Hanya untuk HRD".
- **Hitung ulang yang COCOK tidak membuktikan setiap jawaban** — jawaban salah
  yang diganti jawaban salah lain tidak menggeser skor. Yang dibuktikan: skor
  yang tampil = fungsi skor atas jawaban yang tersimpan.

Uji: `npm run cek:hitung-ulang` (staging, baca saja — semua hasil cocok + kasus
rusak di MEMORI terdeteksi tidak cocok) dan `uji/psikotes/07-jawaban-audit.spec.ts`
(satu sesi per tes lewat jalur kandidat, angka per soal = ringkasan engine,
tangkapan layar `uji/hasil/tangkap-m4/`).

### Norma & tafsir berversi (dikerjakan 22–23 Oktober 2026; migrasi `20261101090000_tafsir_berversi`)

Halaman Norma (H5) jadi **Norma & tafsir**: `/hrd/psikotes/norma/[kode]` —
alamat tetap, kode `papi · disc · belbin · kraepelin · cfit` (Belbin baru, tanpa
bagian angka). Sub-tab `?tab=` **Norma** · **Tafsir** · **Aturan profil** (DISC)
· **Riwayat versi**. Migrasi **`npm run db:deploy` SEBELUM deploy** (hanya
menambah), lalu **`npm run tafsir:awal -- --produksi --tulis`**; kode baru tetap
jalan sebelum versi awal ada (jatuh ke tabel lama / berkas JSON).

| Yang ditafsir | Sumber dulu | Sekarang |
|---|---|---|
| PAPI butir per rentang | `norm_bands.description` | tetap di NORMA (berversi bersama batasnya) |
| PAPI nama/kelompok/keterangan/arti skor + deskripsi kelompok | `dimension_references` + `config.groups` | tafsir |
| DISC 40 aturan + isi 40 profil | `profile_rules` + `profile_references` | tafsir |
| Belbin 9 peran | `dimension_references` | tafsir |
| Kraepelin 49 kombinasi + catatan | `kraepelin-interpretasi.json` (saat tampil) | tafsir |
| CFIT ambang + 8 kategori + catatan | `cfit-kategori.json` (saat tampil) | tafsir |

Tabel lama **tidak dibaca dan tidak ditulis lagi** (dibuang di migrasi
berikutnya); berkas JSON Kraepelin/CFIT tetap BAWAAN kalau database belum punya
versi, dan dipakai `cek:hasil`.

**Data**: `tafsir_versi` (satu baris = isi UTUH satu versi, JSONB; satu `aktif`
per tes lewat indeks unik parsial; RLS menyala). `test_results.tafsir_versi_id`
dan `hasil_terkirim.tafsir_versi_id` — **NULL = versi 1** (`pilihTafsirHasil()`),
karena `tafsir:awal` menyalin ke versi 1 isi yang benar-benar dipakai hasil lama
(tabel lama untuk PAPI/DISC/Belbin, JSON untuk Kraepelin/CFIT). `norm_tables` dan
`tafsir_versi` punya `ditinjau_psikolog_nama/pada` — **keterangan abu**, bukan
butir Kelengkapan (keputusan 22 Oktober 2026, selaras K-P2); bisa diisi saat
menyimpan atau ditandai belakangan (`TANDAI_DITINJAU`, tercatat
`DITINJAU_PSIKOLOG`, bukan versi baru).

**Satu pembaca, satu pemeriksa, satu jalan tulis** — pola `norma.ts`:

- `src/lib/tafsir.ts` (murni): `bacaBerkasTafsir()` — parser importer lama
  DIPINDAH apa adanya (staging 22 Okt: isi tabel lama = isi berkas, kelima tes);
  `periksaTafsir()` — jumlah & kode tetap (DISC 40, PAPI 20, Belbin 9,
  Kraepelin 49, CFIT batas menurun & terbawah tanpa batas), **kalimat kosong
  untuk keadaan yang bisa terjadi DITOLAK**, dan isinya harus bisa ditulis
  kembali sebagai berkas repo lalu terbaca sama persis; `tulisBerkasTafsir()`
  (unduh per versi, admin); `masukanEngine()` — bentuk yang SAMA dengan yang
  dulu disusun `run.ts` dari tabel, jadi `summary` tidak berubah karena
  sumbernya pindah.
- `src/lib/tafsir-simpan.ts`: `simpanVersiTafsir()` — dipakai route, layar,
  `import:tafsir`, `import:disc-profiles`, `tafsir:awal`. Versi baru selalu;
  alasan wajib; `dariVersiId` harus masih berlaku (409); catatan `TAFSIR`. Asal
  `UBAH_KALIMAT` / `UBAH_ATURAN` ditentukan SERVER dari isi (aturan DISC berubah
  atau tidak), `UNGGAH`, `BERKAS_REPO`.
- **`import:papi` & `import:belbin` tidak lagi menulis keterangan** (bank soal
  saja) — tafsirnya lewat `import:tafsir`, yang tidak terhalang "bank soal sudah
  dipakai". `import:disc-profiles` kini MEWAJIBKAN `--alasan`.

**Aturan profil DISC (K-P5)** — `src/lib/disc-aturan.ts`, murni:
`vektorDiscMungkin()` menyusun semua kombinasi tally yang bisa dicapai (jumlah
Minkowski per blok; Line 3 dari pasangan Paling ≠ Kurang — cara audit bagian 4),
dikonversi norma berlaku, dipadatkan jadi **KELAS** (pola tanda + urutan
antar-dimensi; 739 kelas, ±3 detik) karena aturan hanya membaca keduanya.
`periksaAturanDisc()` memakai `evaluateProfileRules()` engine: DITOLAK kalau
kombinasi yang tadinya berprofil jadi tanpa profil, atau tumpang tindih BARU
(pasangan aturan yang tidak bertumpang tindih di versi lama — yang lama cuma
peringatan); jumlah/nomor tidak boleh berubah; kombinasi yang No Profil-nya
berubah DISEBUT per Line. Server memeriksa ulang di `simpanVersiTafsir()`
(kelas disimpan di memori per norma); layar memeriksanya selagi disunting
(`KOMBINASI_DISC`). `cek:tafsir` mengunci: aturan sama → tidak ada perubahan;
pola tanpa aturan tetap hanya `++++`/`−−−−`; menukar urutan aturan 3 & 18
diterima dan disebut; aturan kembar & aturan ke-41 ditolak.

**Hasil membaca versinya sendiri:**

- `run.ts`: `susunMasukan()`/`masukanDari()` bersama untuk
  `calculateAttemptResult()` (menulis `tafsir_versi_id`), `hitungKering()` dan
  `hitungKeringBanyak()` (tanpa menulis). PAPI/DISC/Belbin tersalin ke `summary`
  saat dihitung; **Kraepelin & CFIT dibaca SAAT TAMPIL dari versi hasil itu** —
  `ProfilHasil` menerima `tafsir`, diteruskan halaman hasil, Tinjau hasil
  (route `sessions/[id]/hasil`), cetak gabungan, dan `/u` (dari salinan beku).
  Pemuatnya `tafsirUntukHasil()`/`kunciTafsir()`.
- Salinan beku menyalin `tafsir_versi_id`; `bedaDariSekarang` ikut
  membandingkannya. Kalimat versi: `sebutanVersi(norma, tafsirVersi)` — hasil
  yang kolom versinya KOSONG tidak menyebut versi tafsir (halaman hasil HRD
  identik dengan sebelum fitur ini; `04-hasil-lama.spec.ts`).

**Pilihan penerapan (K-P4)** — `PenerapanPanel.tsx`, satu panel untuk norma
DAN tafsir:

| | |
|---|---|
| (a) bawaan | hanya hasil yang dihitung sesudah versi baru; hasil lama tetap angka & kalimat versinya |
| (b) | hitung ulang rentang tanggal selesai dikerjakan; "belum terbaru" = norma **ATAU** tafsir bukan versi berlaku (`belumTerbaru()`); salinan `/u` tetap beku kecuali "perbarui juga yang terkirim"; jalan mencatat kedua versi |
| (c) | **sebelum** simpan: `BANDINGKAN` menghitung kering ≤400 hasil di rentang (satu kueri), menyebut berapa yang tampilannya BERUBAH, berapa yang sudah dikirim, dan contoh lama vs baru (`bandingkanDraf()`); **sesudah**: halaman hasil HRD "Bandingkan dengan versi terbaru" (`?banding=1`, dihitung di layar, tidak disimpan) |

Hitung ulang per hasil (admin, H7b) memakai tafsir yang BERLAKU — versi tafsir
tidak dipilih di sana.

**Kelengkapan**: `tafsirKosong` & `polaDiscTanpaRumus` membaca versi aktif;
butir merah **"tafsir ≠ berkas repo"** (`butirTafsirBerbedaBerkas()`) hanya
untuk asal `BERKAS_REPO` — versi buatan layar tidak merah, sama dengan norma.
Keenam berkas tafsir disebut di `outputFileTracingIncludes`.

**Izin**: melihat semua HRD; ubah, unggah, bandingkan, hitung ulang, tandai
ditinjau, unduh — admin (`getApiAdminUser()` di `/api/hrd/psikotes/tafsir`,
`…/tafsir/[id]/berkas`, `/api/hrd/psikotes/norma`).

**Uji**: `cek:tafsir`; `uji/psikotes/02-norma-tafsir.spec.ts` ke dev:staging
(23 Oktober 2026: lolos — kalimat CFIT, aturan DISC ditolak/diterima, (a)(b)(c),
non-admin 403). Pembersihnya `uji/f1f2/bersihkan.ts --hapus` (awalan
`UJI-PSIKOTES —`) kini juga membuang versi tafsir & catatan uji dan
membandingkan dengan snapshot SEBELUM uji (`snapshot.ts` memuat `tafsir_versi`).
`uji/psikotes/03-lembar-hitung.spec.ts` mencocokkan kelima lembar
`docs/lembar-hitung/` lewat jalur kandidat (Kraepelin 8 menit sungguhan) —
angka dan kalimat tafsir dari BERKAS repo di halaman hasil, Tinjau hasil, dan
`/u`; laporan `uji/hasil/lembar-hitung.json`. `04-hasil-lama.spec.ts`
(butuh `UJI_BASE_LAMA` = server kode `4a8fd36` dari git worktree) membuktikan
hasil & salinan beku TANPA versi tafsir tampil sama di kode lama dan baru.

### Bank soal CFIT & gambar di Supabase — Tahap H6 (21 Oktober 2026, commit `5b396e7`, `8ee0096`)

Mockup `PS-CFIT`; keputusan bagian 9a. Migrasi `20261027120000_gambar_cfit` —
**`npm run db:deploy` SEBELUM deploy** (hanya menambah satu tabel; route gambar
tetap jalan tanpanya karena jatuh ke berkas repo).

**Yang bisa dilakukan atas bank soal CFIT hanya MENGGANTI GAMBAR** dengan
pindaian lebih tajam. Menambah atau mengubah soal **ditunda** — tabel IQ disusun
untuk 50 soal dan 12,5 menit, jadi soal baru menuntut tabel IQ baru dari
psikolog. Tombol "+ Versi baru bank soal" dan "Tambah / ubah soal" tampil MATI
beserta alasannya. Soal, kunci, `jumlahJawaban`, lamanya bagian, dan norma
**tidak disentuh**, jadi tidak ada versi bank soal baru.

#### Halaman `/hrd/psikotes/cfit`

Ditautkan dari baris CFIT di tab Tes ("Bank soal"). `?bagian=1..4`, `?bank=contoh`
untuk soal contoh Simulasi. Kartu per soal: nomor global & nomor di gambar,
rentang pilihan, jumlah kunci (titik — angkanya memang sudah per bagian di
config), lebar gambar (amber di bawah 1.500 px), "diganti {tanggal}", Perbesar,
Ganti gambar, dan riwayat versi (admin).

| | Admin | HRD lain |
|---|---|---|
| Melihat halaman & gambar berlaku | ya | ya — sama dengan yang sudah terbaca di halaman hasil |
| Tampilkan kunci | ya, **dicatat** | tidak (403) |
| Ganti gambar, buka gambar versi lama | ya | tidak (403) — keputusan HRD 21 Oktober 2026 **untuk sekarang**; HRD biasa menyusul |

**Kunci jawaban tidak pernah dimuat bersama halaman.** Select halaman memuat
`optionKey` saja, tanpa `weight`. Kunci keluar hanya lewat `POST
/api/hrd/psikotes/cfit/kunci` (admin), yang menulis `catatan_pengaturan` jenis
`KUNCI_CFIT_DIBUKA` **sebelum** membaca kuncinya. Pola "Lihat link tes".
`cek:gambar-cfit` memindai bahwa `src/app/t/**`, `src/app/api/candidate/**`, dan
halaman bank soal tidak menyebut `weight`.

#### Tempat gambar: bucket PRIVAT `soal-cfit`

Satu baris `gambar_soal_cfit` per VERSI (letak, lebar, tinggi, ukuran, sidik
SHA-256, asal `BERKAS_REPO`/`GANTI`, alasan, pembuat, versi yang digantikan).
**Tepat satu berlaku per soal**, dijaga indeks unik PARSIAL di migrasinya (Prisma
tidak melihatnya). Dirujuk lewat `testDefinitionId` + `itemNumber`, bukan id
`TestItem` — baris soal dibuat ulang importer, gambarnya tidak.

Bucket-nya **terpisah dari `video-instruksi`** — bucket video yang suatu hari
keliru dijadikan publik tidak boleh ikut membuka bank soal. Env sama
(`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`). Jalurnya `asli/14/<uuid>.jpg`:
tanpa huruf kunci, tidak pernah ditimpa (`x-upsert: false`).

Lima hal yang jangan diubah tanpa membaca ini:

- **Gambar DIALIRKAN lewat route, tidak diarahkan ke tautan tertanda** —
  berbeda dari video. Tautan tertanda bisa dibuka siapa pun selama berlaku,
  tanpa token, dan bisa tersimpan di CDN; bank soal tidak boleh punya alamat
  terbuka sesingkat apa pun. Kuota Supabase sama untuk kedua cara; yang
  ditambah cuma kiriman Vercel (±150 KB per gambar). `cek:gambar-cfit`
  menolak `redirect`/`object/sign` di ketiga route gambar.
- **`Cache-Control: private, max-age=3600`** (dulu `no-store`, keputusan HRD
  21 Oktober 2026) — browser orang itu SENDIRI boleh menyimpannya sejam, supaya
  Perbesar dan kembali ke soal tidak mengunduh ulang dari Supabase. Tetap
  `private`: cache bersama berarti membagikan izinnya. Akibat yang diterima:
  kandidat yang sedang mengerjakan bisa melihat versi lama sampai sejam setelah
  diganti — isinya soal yang sama. Route per versi (`…/cfit/gambar/[id]`)
  `immutable`, karena isi satu id tidak pernah berubah.
- **Hitungan kuota** (Supabase Pro, ±250 GB kiriman/bulan): 50 gambar ×
  ±150 KB ≈ 7,5 MB per kandidat; 500 kandidat ≈ 3,7 GB sebulan. Karena itu
  pengganti dibatasi **4 MB** dan **6.000 px** — ketajaman yang tidak terlihat
  di layar tetap dikirim ke setiap kandidat.
- **Unggah ke bucket DULU, baru transaksi database** (`gantiGambarCfit()` di
  `cfit-gambar-simpan.ts`, satu-satunya jalan tulis). Kebalikannya bisa
  meninggalkan baris BERLAKU yang menunjuk berkas yang tidak ada — soal kosong
  di tengah tes. Yang tertinggal kalau database gagal cuma berkas tak dirujuk.
- **Bank dipilih dari kode test pada attempt, di server** (`bankDariKode()`),
  untuk route kandidat — sama seperti dulu. Route HRD boleh menerima
  `?bank=contoh` karena HRD memang berhak atas kedua bank.

`unduhGambar()` mengulang sekali dengan batas 5 detik. Ketergantungan pada
Supabase bukan hal baru: jawaban kandidat juga tersimpan di sana.

#### Mengganti gambar

Jendela "Ganti gambar": pratinjau lama & baru berdampingan, centang wajib
"isi gambar pengganti adalah soal yang SAMA", alasan wajib (`periksaAlasan()`
dari H5). `periksaGambarBaru()` (`cfit-gambar-aturan.ts`, murni) dipakai layar
DAN route: JPEG saja, lebar **≥ 1.500 px** (`LEBAR_MIN_GANTI` — angka yang SAMA
dengan butir Kelengkapan), ≤ 6.000 px, ≤ 4 MB; bentuk yang bergeser > 5% dari
gambar lama = **peringatan**, bukan penolakan — program tidak bisa memastikan
isinya, orangnya yang menyatakan. Berkas yang sidiknya sama dengan yang berlaku
ditolak. Dua penggantian bersamaan ditolak lewat `dariGambarId` + syarat "masih
berlaku" di dalam transaksi + indeks parsial (409).

**Soal yang belum dipindah ke bucket tidak bisa diganti** (409) — janji "gambar
lama tetap tersimpan" tidak boleh bergantung pada berkas repo.

Setiap penggantian ditulis ke `catatan_pengaturan` jenis `GAMBAR_CFIT` dalam
transaksi yang sama. Belum ada tombol "pulihkan versi lama".

#### Pemindahan & DUA deploy

1. **Deploy 1 (sekarang)**: route membaca bucket; soal tanpa baris, atau
   Supabase yang gagal, **jatuh ke berkas repo**. Karena itu folder-folder
   repo MASIH disebut di `outputFileTracingIncludes` untuk kelima jalur
   (`/api/candidate/…/gambar`, `/api/hrd/cfit/gambar`,
   `/api/hrd/psikotes/cfit/gambar/[id]`, `/hrd/psikotes/cfit`, `/hrd/psikotes`).
2. `npm run cfit:pindah-gambar` (rencana) lalu `-- --tulis` — SEKALI JALAN:
   bucket dibuat privat kalau belum ada (skrip menolak bucket publik), tiap
   berkas diunggah, **diunduh balik dan dicocokkan sidiknya**, baru barisnya
   ditulis. Aman diulang.

   **Sambungan ke Supabase dari jaringan kantor sering putus sesaat**
   (*connect timeout* ke database maupun Storage — terjadi saat pemindahan
   pertama 21 Oktober 2026: bucket terbentuk, 0 gambar terunggah). Karena itu
   unggah diulang 3×, unduh balik 4×, tulis baris 4×; satu soal yang gagal tidak
   menghentikan sisanya; dan "Supabase tidak menjawab" **dibedakan** dari
   "bucket tidak ada" (`KeadaanBucket.tidakMenjawab`) — menyamakannya membuat
   skrip mencoba membuat bucket yang sudah ada. Kalau masih gagal: jalankan
   ulang saja.
3. `npm run periksa:gambar-cfit` (BACA saja) harus bersih di produksi: bucket
   privat, tepat satu berlaku per soal aktif kedua bank, terunduh, sidik &
   lebar cocok. Juga menyebut berapa yang sudah diganti lewat layar.
4. **Deploy 2**, hanya setelah langkah 3 bersih dan Simulasi "sama persis"
   menampilkan seluruh gambarnya: buang cadangan disk di `bacaGambarCfit()` /
   `bacaGambarVersi()` / `lebarGambarCfit()` dan kelima baris tracing.

   **Kodenya dikerjakan 24 Oktober 2026 (branch `optimasi-1`, Paket 1)**:
   produksi tidak membaca berkas repo lagi, `lebarGambarCfit()` dibuang. Cadangan
   disk **tetap untuk lingkungan uji** (`lingkunganUji()`) — staging tidak
   memegang kunci Supabase, jadi tanpa itu dev:staging & uji alur tidak
   menampilkan satu pun gambar CFIT. Baris tracing cfit di `next.config.mjs`
   **belum** dibuang (menunggu keputusan; lihat `docs/optimasi/paket-1.md`), dan
   `outputFileTracingExcludes` tetap perlu: `join(process.cwd(), …)` masih ada.

`prisma/data/cfit/` dan `cfit-contoh/` **tetap di repo sebagai ARSIP berkas
asal** (keputusan HRD) — dibaca importer dan skrip pindah, tidak dilayani ke
siapa pun setelah Deploy 2. Berbeda dari arsip setelah diganti lewat layar itu
wajar, bukan kerusakan. Soal contoh BARU (import:cfit-contoh) perlu
`cfit:pindah-gambar` lagi sesudahnya.

### Penjaga H7b & tiga migrasi 30–31 Oktober — keputusan HRD 21 Oktober 2026

Tutupan temuan H7a yang dulu hanya tercatat di `docs/peta-dampak.md` (kode
temuan P1, S1, S5, I3). Ketiga migrasinya **hanya menambah**, dipasang ke
produksi dan staging sebelum kodenya:

| Migrasi | Isinya | Dipakai |
|---|---|---|
| `20261030120000_cabut_tautan_user_nonaktif` | mengisi `result_links.revoked_at` yang masih kosong untuk user peminta yang SUDAH nonaktif (idempoten, tidak menghapus baris) | pencabutan `/u/` (P1) |
| `20261030130000_sidik_link_kiriman` | kolom nullable `kiriman_kandidat.sidik_link` | antrean WhatsApp (S1) |
| `20261031120000_dua_hrd_link_baru` | tabel `jendela_dibuka` (RLS menyala), kolom `test_sessions.link_baru_sejak` & `ujian_saat_lolos` | H7c — peringatan dua HRD, lencana "link baru belum dikirim", P10; lihat bagian 9b di bawah |

#### Menonaktifkan user peminta MENCABUT tautan `/u/`-nya (P1)

`nonaktifkanUserPeminta()` (`hasil-link.ts`), satu transaksi: `isActive = false`,
`revokedAt` diisi untuk setiap tautan hasilnya yang belum dicabut, dan satu
`review_logs` per sesi. `/u/` menolak tautan yang dicabut **dan** tautan milik
user nonaktif, dengan satu kalimat tanpa sebab. Mengaktifkan lagi **tidak
memulihkan** tautan lama — kirim ulang menerbitkan token baru, URL lama tetap
mati; "Surat belum terkirim" menolak mengirim ulang tautan yang dicabut. Layar
Rincian lowongan menegaskan dulu: "N tautan hasil milik … akan dicabut".
Mencabut CENTANG "Terima …" tanpa menonaktifkan diatur terpisah (K1 —
`aturUserPeminta()`, lihat "Hasil ke user: IZIN PER BAGIAN").

#### Antrean WhatsApp diperiksa ulang tiap butir — `periksaButir()` (S1, I3)

Setiap butir dibuka lewat "Siapkan pesan" (`TAUTAN_WA`) tepat sebelum WhatsApp
dibuka, dan `periksaButir()` (`kiriman.ts`) menolaknya kalau: disiapkan akun HRD
lain, lebih dari 7 hari, sudah dibuka siapa pun, tab kandidat sekarang
(`bacaTabSatuLamaran()`) bukan lagi tempatnya, tautannya mati, atau **sidik
link** yang tercatat saat disiapkan (`sidik_link` = `sidikLink()`) berbeda dari
link yang berlaku — tandanya link diganti (Sesuaikan tes, Terbitkan link baru)
dan naskah lamanya tidak boleh dikirim. Link selalu disusun dari token yang
berlaku, dan antrean dibaca ulang dari server tiap dibuka. Butir lama tanpa
`sidik_link` diperlakukan seperti sebelumnya.

#### Jendela kirim tidak bisa ditutup di tengah pengiriman (S5)

> **Diganti 12 November 2026 (permintaan HRD, model notifikasi):** jendela kirim
> dan Tidak lolos BOLEH ditutup selama berjalan. Perulangannya jalan terus;
> kemajuan dan tombol Hentikan pindah ke `NotifikasiKirim` (pojok kanan bawah,
> dipasang di `hrd/layout.tsx`, penyimpannya `_ui/kiriman-berjalan.ts`). Pindah
> halaman di dalam aplikasi tidak menghentikannya. Muat ulang & tutup tab
> **juga TIDAK menghentikannya sejak B1** (hari yang sama): jendela menyusun
> daftar permintaan lalu menyerahkannya ke `jalankanKiriman()`, yang menyimpannya
> di `localStorage`. Halaman HRD berikutnya di peramban yang sama melanjutkan
> sisanya setelah bertanya `STATUS_KIRIM` ke server (yang sempat sampai tidak
> dikirim dua kali; server tidak menjawab = tidak dilanjutkan). Tutup peramban =
> berhenti sampai halaman HRD dibuka lagi. Antrean di server tetap rencana
> Tahap 5. Tindakan massal Progress rekrutmen (`massal()`: Lolos CV, Cadangkan,
> pindah tahap) ikut notifikasi lewat `mulaiLacak()`, TANPA simpanan: muat ulang
> menghentikannya dan ditanyakan dulu. Uraian di bawah adalah riwayat.
> `TanyaHentikan` dibuang.

Selama perulangan pengiriman berjalan, `JendelaKirim` dan `JendelaKeluar`
mengabaikan Esc dan klik di luar (`Modal.tahan`), dan Batal / ✕ **menanyakan
dulu** (`TanyaHentikan`). Kalau tetap ditutup, perulangannya **berhenti sebelum
kandidat berikutnya** — permintaan yang sedang jalan tidak diputus — dan yang
belum diproses **disebut namanya**. `useTahanKeluar` menahan pindah halaman.
Jendela link baru tidak menulis "link baru BELUM dikirim" selagi sedang
mengirim. Sebelumnya jendela yang ditutup membiarkan perulangan berjalan tanpa
layar, lalu pindah halaman memotong sisanya diam-diam.

### Paket tes, lowongan ditutup, hasil beku — keputusan HRD 21 Oktober 2026

`docs/keputusan-alur-ui-2026-10.md` bagian **9b**. H2–H6 dibangun sebelum
keputusan ini; yang di bawah melengkapinya. Migrasi
`20261028120000_hasil_terkirim` (hanya menambah) — **`npm run db:deploy`
SEBELUM deploy**: halaman `/u`, halaman hasil, Tinjau hasil, dan kirim hasil
membaca tabel barunya. Sesudah deploy: **`npm run bekukan:hasil-terkirim --
--tulis`**, di database staging lebih dulu.

#### 1. Paket tes berubah

- **Paket lowongan hanya berlaku untuk link yang BELUM terbit** — sudah benar
  dengan sendirinya (attempt dibekukan di `createTestSession()`). Yang
  ditambahkan: Rincian lowongan **menegaskan sebelum menyimpan** berapa
  kandidat yang linknya sudah terbit dan belum selesai (beserta ≤10 nama) —
  `sesiBerjalanLowongan()` di `src/lib/lowongan-berjalan.ts`: bukan simulasi,
  punya tes, status `PENDING | PROFILE_COMPLETED | IN_PROGRESS | EXPIRED`.
  > **Berlaku setelah dibangun (9h butir 8):** peringatannya menyebut jumlah per
  > keadaan (belum mengisi data diri / sudah mengisi belum mulai / mengerjakan-selesai),
  > dan yang belum mengisi data diri ikut paket baru dengan link yang sama.
- > **Dibangun 31 Oktober 2026 (9i C7):** Sesuaikan tes **khusus admin**, hanya untuk
  > kandidat yang **belum mulai** (semua attempt NOT_STARTED), **alasan wajib** (≥ 10
  > huruf, masuk catatan) — `periksaSesuaikanTes()` di `sesi-buka.ts`, peran dari guard
  > (403 untuk HRD biasa). Paket lowongannya sendiri terkunci sesudah link pertama (9i C1),
  > jadi Sesuaikan tes hanya berarti setelah jalan darurat admin mengubah paketnya.
- **"Sesuaikan tes" menerbitkan LINK BARU** (`sesuaikanTesDenganLowongan()`):
  token diganti di transaksi yang SAMA dengan perubahan tesnya, dengan
  `updateMany … where tokenId` sebagai kunci (dua HRD bersamaan: yang kedua
  ditolak). Selisihnya `rencanaSesuaikanTes()` di `sesi-buka.ts` (murni,
  `cek:sesi`) — dipakai pratinjau DAN pelaksana. Tes yang sudah disentuh tetap
  tidak pernah dibuang. Sesi `COMPLETED` yang mendapat tes baru kembali
  `IN_PROGRESS`; sesi dibatalkan/kedaluwarsa ditolak ("buka kembali dulu").
- Jendelanya `_ui/JendelaSesuaikanTes.tsx` (`PRATINJAU_SESUAIKAN` → centang
  wajib "saya akan memberi tahu kandidat" → `SESUAIKAN_TES` + `sidik`), lalu
  langsung membuka **`JendelaKirim` dengan `ulang`**. Linknya **tidak dikirim
  ke layar**; route `kiriman` menyusunnya ulang (`rebuildCandidateLink`) saat
  `KIRIM` ber-`ulang: true`, dan barisnya bertanda `tahap = 'LINK_BARU'`
  (`TAHAP_LINK_BARU`) supaya antrean WA tetap menawarkannya walau kandidat
  sudah mulai (`masihLayak()`). Ditutup tanpa mengirim → kabar merah "link
  baru BELUM dikirim", dan sejak H7c juga **lencana merah yang TERSIMPAN**:
  `test_sessions.link_baru_sejak` diisi di transaksi penggantian token, terbaca
  keadaan `LINK_BARU_BELUM_DIKIRIM` (chip "Link baru belum dikirim" di tab
  Psikotes, tombol utama "Kirim link baru", urutan teratas, kalah dari Selesai &
  Kedaluwarsa). Dilepas `tandaiLinkBaruSampai()` HANYA oleh pengiriman yang
  sungguh terjadi atas link berlaku — email terkirim, WhatsApp dibuka di antrean
  bersidik link berlaku, "Kirim ulang undangan" terkirim. Gagal, dimatikan env,
  dan "Lihat link tes" tidak melepasnya. Mencabut aturan sementara HRD nomor 8.

  **Sejak 22 Oktober 2026 (temuan audit 2 / N1) RELINK ikut mengisinya** —
  "Terbitkan link baru" di halaman sesi (dan kirim ulang di Surat belum
  terkirim, yang memanggil `reissueSessionLink()` yang sama). Kalimat lama
  "RELINK dari halaman sesi tidak mengisinya" tidak berlaku lagi: link lama
  mati di sana juga, jadi kandidatnya memegang link mati sementara barisnya
  terbaca "menunggu kandidat". Penulisannya bersyarat `tokenId` lama (dua HRD),
  dan sesi yang punya lamaran TIDAK menampilkan linknya — halaman sesi langsung
  membuka `JendelaKirim` `ulang` (email / antrean WA). Sesi tanpa lamaran tetap
  menampilkan link untuk disalin. `cek:sesi` mengunci kedua penerbit link baru.
- **Peringatan dua HRD di pop-up tindakan** (H7c): Kirim, Catat keputusan,
  Tinjau hasil, Tinjau jawaban, Tidak lolos, dan Sesuaikan tes memasang
  `_ui/PeringatanDuaHrd.tsx`, yang mencatat ke `jendela_dibuka` (satu baris per
  lamaran × akun, `POST /api/hrd/jendela-dibuka` BUKA/TUTUP) dan menampilkan
  kotak amber untuk catatan AKUN LAIN ≤ 10 menit. Dibaca sekali saat dibuka —
  tanpa koneksi waktu-nyata. **Tidak mengunci**: penjaga 409 yang ada tetap
  yang menjaga. Semua penulisannya menelan kegagalan (tabel bermasalah = tanpa
  peringatan). Aturan & kalimatnya murni di `jendela-dibuka-aturan.ts`
  (`cek:sesi`).
- `sidikLink()` = 12 huruf awal `tokenHash`. **Bukan `tokenVersion`** — kolom
  itu versi FORMAT token, selalu sama.

#### 2. Lowongan ditutup

- `RingkasLowongan.status` = `statusLowongan()`; sel Posisi Progress
  rekrutmen (semua tab) memakai `tandaLowonganTutup()` (`lowongan.ts`, murni,
  `cek:lowongan`): **"lowongan ditutup"** netral, **"lewat tanggal tutup"**
  amber, selebihnya tanpa lencana. Prosesnya tidak terputus.
- "Masih berjalan" = `masihBerjalan(tab)` di `tahap.ts` — tab perjalanan
  selain Bergabung, SAMA dengan `keadaanBaris() !== 'TERTUTUP'` (`cek:tahap`
  menguncinya). Hitungannya `hitungBerjalanPerLowongan()` di `hitung-tab.ts`:
  corong lewat `tahapLamaran()` + kotak masuk `NEW` lewat `COUNT`.
- Kartu lowongan menyebut "N masih berjalan"; saklar Tutup **menegaskan**
  inline kalau N > 0 (membuka lagi tidak). Rincian lowongan menautkan "N
  kandidat masih berjalan" ke Progress rekrutmen `?posisi=`.
- **Penjaga dua HRD** di Rincian — **atomik dan wajib sejak 22 Oktober 2026**
  (temuan audit 6 / P17): RINCI, PAKET, dan SCREENING wajib membawa
  `diubahPada` (400 tanpa itu). Yang menjaga `klaimLowongan()` —
  `updateMany where { id, updatedAt: diubahPada }` tepat sebelum menulis (RINCI:
  penulisannya sendiri bersyarat); 0 baris = 409. Respons membawa `diubahPada`
  baru, dan layar memakainya untuk langkah berikutnya (juga sesudah langkah yang
  gagal setelah klaim). `POST /api/hrd/lowongan` mengembalikan `updatedAt` untuk
  RINCI formulir "Buka lowongan baru". `PAKET` dan `SCREENING` memajukan
  `updated_at` (`sentuhLowongan()`), karena tabel anaknya tidak. AKTIF, GABUNG,
  dan USER_* tidak dijaga.
- **Catat keputusan prescreening WA atomik** (22 Oktober 2026, temuan N5):
  `catatKeputusanWa()` satu transaksi dengan kunci `SELECT … FROM applications …
  FOR UPDATE`; keputusan prescreening terbaru yang sudah terisi → 409, sebelum
  surat penolakan apa pun berangkat. `catatWaDibuka()` memakai kunci yang sama.

#### 3. Hasil lama setelah norma baru — dan hasil ke user MEMBEKU

- **`hasil_terkirim`**: salinan `test_results` (summary, warnings, norma,
  formula, putaran, `calculated_at`) per tautan × hasil, dibuat
  `bekukanHasilTautan()` (`hasil-beku.ts`) saat surat hasil BENAR-BENAR
  terkirim — termasuk kirim ulang dari Surat belum terkirim. Yang sudah beku
  **tidak ditimpa** pengiriman berikutnya. Hanya hasil berstatus
  CALCULATED/CONFIRMED/FLAGGED.
- **`/u` untuk tautan ber-`dibekukan_pada`** membaca psikotes HANYA dari
  salinannya: tes yang selesai sesudah kiriman terakhir belum tampil sampai
  HRD mengirim lagi (keputusan HRD). `dibekukan_pada` kosong = tautan lama,
  dibaca terkini seperti dulu sampai skrip pemindahan dijalankan.
  Prescreening & ujian tulis tetap terkini.
- `bagianSudahSampai()` menerima `psikotesBeku` (`hitungBekuPerTautan()`):
  psikotes sampai = ada yang beku dan tidak ada yang belum beku. Aturan waktu
  lama rusak oleh hitung ulang (`calculatedAt` maju) dan menganggap CFIT yang
  selesai belakangan sudah sampai. `cek:hasil-user` menguncinya.
- **Nasib hasil yang dikirim sebelum fitur ini**: `bekukan:hasil-terkirim`
  membekukan NILAI SEKARANG (sumber `PINDAHAN`) dan melaporkan mana yang persis
  dikirim (`calculated_at ≤ last_sent_at`) dan mana yang dihitung sesudahnya —
  angka saat surat berangkat tidak bisa disusun ulang dengan pasti.
- **Simpan norma**: (a) tidak hitung ulang (bawaan); (b) rentang **tanggal
  selesai dikerjakan** (`bacaRentangHitungUlang()`, `norma.ts`, hari WIB
  utuh, `cek:norma`) + **jangan ubah hasil yang sudah dikirim** (bawaan) /
  **perbarui juga**. Pratinjau `PRATINJAU_HITUNG_ULANG` (`sebelumSimpan`:
  semua hasil berumus ini di rentang) menyebut jumlah, versi asal, berapa yang
  sudah dikirim, dan ke user siapa.
- **Setiap jalan tercatat** di `catatan_pengaturan`: `HITUNG_ULANG_NORMA`
  (siapa, kapan, versi asal → baru, rentang, sasaran, pilihan terkirim) SEBELUM
  menghitung, dan `HITUNG_ULANG_NORMA_SELESAI` (jumlah dari DATABASE) saat
  habis. Batch `HITUNG_ULANG` membawa `jalanId` dan membaca rentang & pilihan
  dari catatannya, bukan dari browser. **Satu jalan terbuka per tes** —
  `jalanTerbuka()`; jalan kedua 409. "Lanjutkan" membaca jalan terbuka, bukan
  catatan `NORMA`. Riwayatnya tampil di halaman norma.
- **"Dihitung dengan norma … versi … (tanggal)"** — `sebutanVersiNorma()`,
  satu kalimat di halaman hasil HRD, Tinjau hasil, dan `/u`. Halaman hasil HRD
  menggambar **dua kolom** ("Dilihat user — nama" vs "Sekarang") kalau ada
  salinan yang berbeda (`salinanUntukHasil()`); Tinjau hasil cuma menyebutnya
  (tanpa tautan keluar).
- Rumus scoring tidak disentuh; `verify:*` keluar identik sebelum & sesudah.

### Progress rekrutmen: tab mengikuti urutan proses (22 Agustus 2026)

> **20 Oktober 2026:** label "Belum screening" → **Inbox**, "Interview & form" →
> **Interview**; tombol kirim link psikotes pindah ke tab Psikotes; Lolos CV
> jadi tahap prescreening + SoW; tahap yang tidak dipakai lowongan dilewati
> otomatis; Mengundurkan diri bisa di setiap tahap. Lihat bagian di atas.

Namanya **Progress rekrutmen**, bukan lagi "Lamaran masuk" — halaman ini sudah
lama bukan kotak masuk, melainkan seluruh perjalanan satu lamaran sampai orangnya
masuk kerja. **Alamatnya tetap `/hrd/lamaran`**: mengubahnya memutus tautan yang
sudah disalin orang ke catatannya sendiri, dan tidak ada yang didapat dari itu.

> **Sejak 29 Agustus 2026 tabnya SEBELAS, bukan lima belas** (commit `bf2cf22`
> dan `7222216`; catatan ini ditambahkan 15 Oktober 2026). Urutan corong dibalik
> jadi lolos CV → psikotes → tes teknis → interview (+ form kandidat), dan yang
> berjajar delapan tab perjalanan — Belum screening · Lolos CV · Psikotes · Tes
> teknis · Interview & form · Hasil interview · Offering · Bergabung — ditambah
> tiga tab tertutup di belakang satu tombol: Cadangan (menampung juga yang
> ditunda di tahap CV; tab Tunda dilebur) · Mengundurkan diri · Tidak lolos.
> Penanda "menunggu dikerjakan" pindah dari tab ke barisnya (`keadaanBaris`).
> Daftar yang berlaku **selalu** `tabLamaranLabel` di `src/lib/labels.ts`.
>
> Uraian "lima belas tab" di bawah ini — termasuk `FORM_MASUK`, `SIAP_TES`,
> `DIKIRIM_WA`, `PENJADWALAN`, `FORM_OFFERING`, dan `TUNDA` — adalah **riwayat**
> yang alasannya masih berguna, bukan daftar tab sekarang. Prinsipnya tetap
> berlaku apa adanya: satu lamaran tepat satu tab, tab dihitung bukan disimpan,
> satu tab satu tindakan utama.

Halaman ini tidak disaring menurut status lamaran, melainkan dibagi **lima belas
tab yang mengikuti perjalanan satu lamaran**. Isinya dihitung `tahapLamaran()` di
`src/lib/tahap.ts` — murni, diuji `npm run cek:tahap`.

Lima belas, bukan tiga belas seperti tulisan pada rencana. Tabel di
`rencana-pengembangan.md` A3 memang punya tiga belas baris, tetapi baris ke-13
menyebut **dua** tab ("Pertimbangkan · Tidak lolos") dan `TUNDA` disebut di
prosanya, bukan di tabelnya. Dua belas tab bernomor + dua tab penutup + Tunda =
lima belas.

**Satu lamaran hanya boleh ada di satu tab.** Kalau satu orang bisa muncul di dua
tempat, jumlah pada tab tidak bisa dijumlahkan lagi, dan HRD yang mengerjakan tab
satu per satu akan menemukan orang yang sama dua kali — lalu berhenti memercayai
angkanya. `cek:tahap` menguji **560** bentuk lamaran yang mungkin dan memastikan
setiap satunya jatuh ke tepat satu tab yang punya label — **dan** bahwa setiap
tab benar-benar bisa dicapai. Yang kedua itu penting sejak tabnya jadi lima
belas: tab yang tidak pernah terisi hanya menambah kolom kosong yang bikin orang
mengira ada yang hilang.

Empat hal yang berbeda dari rancangan aslinya, dan semuanya disengaja:

- **`SIAP_TES` dipisah dari `FORM_MASUK`** karena tindakannya berbeda — yang satu
  menunggu dibaca, yang lain menunggu dibuatkan link.
- **`TUNDA`** dipertahankan karena sudah ada sebelumnya; menghapusnya membuat
  lamaran yang sedang ditahan hilang dari layar.
- **`CADANGAN` tetap bernama "Cadangan"**, bukan "Pertimbangkan" seperti pada
  tabel rencana. Kata yang sama sudah dipakai di dua tempat lain untuk hal yang
  sama (`hasilTinjauan = CADANGAN` dan `HiringDecision.RESERVE`), dan satu
  aplikasi yang menyebut satu hal dengan dua nama lebih membingungkan daripada
  nama yang kurang tepat.
- **`BERGABUNG` ditaruh di `FORM_OFFERING`.** Rancangannya menyebut tab itu
  "tempat terakhir sebelum orangnya keluar dari corong", tapi tidak menyebut ke
  mana ia keluar — sementara setiap lamaran wajib punya tab. Menaruh orang yang
  berhasil direkrut di "Tidak lolos" jelas salah arti. **Kalau HRD menginginkan
  tab "Bergabung" tersendiri, itu tab ke-16 dan keputusannya milik HRD.**

#### `SETELAH_TES` dibuang, isinya pecah jadi lima

Satu tab yang berisi "menunggu dijadwalkan", "menunggu hasil dicatat", "menunggu
kandidat menjawab penawaran", dan "sudah diterima" sekaligus berarti tab itu
tidak menunjuk satu pun tindakan — dan tab yang tidak menunjuk tindakan dibuka
sekali lalu tidak pernah dibuka lagi.

| Tab | Isinya | Yang ditunggu |
|---|---|---|
| `PENJADWALAN` | diputuskan lanjut interview; belum dijadwalkan, atau harinya belum tiba | HRD |
| `HASIL_INTERVIEW` | jadwalnya sudah lewat & hasilnya belum dicatat, **atau** sudah lolos & penawaran belum disiapkan | HRD |
| `OFFERING` | penawaran disiapkan atau dikirim | **kandidat** |
| `FORM_OFFERING` | penawaran diterima; tanggal masuk belum dicatat | HRD |
| `MENGUNDURKAN_DIRI` | kandidat menolak penawaran | — |

Aturannya di `tabSekitarInterview()`, dan empat hal di dalamnya jangan diubah
tanpa membaca ini:

- **Tidak ada tombol "tandai sudah interview".** Keadaan ini dihitung dari
  jadwalnya, dan keadaan yang bisa dihitung tidak disimpan — prinsip yang sama
  dengan seluruh `tahap.ts`.
- **Batasnya AKHIR interview** (`interviewAt` + `interviewMinutes`), bukan
  awalnya. Kalau dari awal, interview pukul 09.00 sudah menuntut hasilnya dicatat
  pada pukul 09.01 — selagi orangnya masih duduk di ruangan.
- **Perbandingannya memakai titik waktu MUTLAK, tidak digeser ke WIB.** Ini
  menyimpang dari catatan pada `rencana-pengembangan.md` A9, dan menyimpangnya
  benar: `interviewAt` titik waktu yang jamnya sudah pasti, bukan kolom tanggal
  tanpa jam seperti masa buka lowongan di `lowongan.ts`. Menggesernya ke WIB
  justru akan salah tujuh jam.
- **`NEXT_ROUND` kembali ke `PENJADWALAN`**, bukan tinggal di `HASIL_INTERVIEW`.
  Putaran kedua menuntut jadwal baru, dan jadwal lamanya sudah lewat.

**Yang menolak penawaran terpisah dari yang kita gugurkan.** `PENAWARAN_DITOLAK`
keluar dari `TIDAK_LOLOS` — orang yang menolak adalah orang yang **kita**
inginkan dan **dia** yang tidak mau, dan mencampurnya membuat angka yang paling
perlu dibaca HRD tidak bisa dihitung lagi. Sebaliknya `PENAWARAN_DITARIK`
**tetap** di `TIDAK_LOLOS`: yang menarik penawaran perusahaan, bukan kandidatnya.

**`SesiUntukTahap` sekarang mewajibkan `interviewAt` & `interviewMinutes`**, bukan
menjadikannya opsional. Pemanggil yang lupa memuatnya ditolak typecheck; kalau
opsional, ia diam-diam menaruh semua orang di tab penjadwalan dan tidak ada yang
gagal — hanya angka yang salah.

#### Satu tab, satu tindakan utama

Tombol mana boleh muncul di tab mana ditentukan `TINDAKAN_TAB` (per baris) dan
`MASSAL_TAB` (tindakan massal) di `LamaranList.tsx`. **Keduanya di satu berkas
dan dibaca dua kali** — kalau baris dan tindakan massal menyimpan daftarnya
sendiri, suatu hari sebuah tombol hilang dari baris tapi tetap ada di tindakan
massal, dan yang massal justru yang lebih berbahaya.

Ini bukan soal kerapian. Tombol yang muncul di tempat yang salah **dipakai** di
tempat yang salah: "Kirim form screening" yang masih terpampang di tab "Siap
kirim tes" akan menerbitkan tautan screening kedua untuk orang yang sudah lolos
screening — dan tautan itu tidak bisa ditarik kembali.

Yang **dihilangkan**, beserta sebabnya:

- ~~**"Buat link tes" dari tab `LOLOS_CV`**~~ — larangan ini **sudah tidak
  berlaku sejak 29 Agustus 2026**, dan hilangnya bukan karena diabaikan.
  Alasan lamanya: "urutannya form screening dulu — melewatinya berarti kandidat
  memegang tes sebelum menyetujui apa pun." Sejak alurnya dibalik, tidak ada lagi
  yang harus disetujui lebih dulu: naskah ketentuan jadi opsional (28 Agustus
  2026), dan form kandidat pindah ke belakang, dikirim bersama undangan
  interview. Tombolnya sekarang **kembali** ke tab itu, dan `KIRIM_TES` juga jadi
  tindakan massalnya. Catatan lengkapnya di kepala `TINDAKAN_TAB`.
  **Sejak 20 Oktober 2026 tombol itu pindah lagi — ke tab Psikotes** (pola
  "kirim di tab tujuan"); Lolos CV sekarang tahap prescreening + SoW, dan
  `terbitkanLinkTes()` menolak di server kalau gerbangnya belum dilewati.
- **Semua tombol keputusan dari tab `DIKIRIM_WA`** — tautannya sudah di tangan
  orang dan sedang ditunggu jawabannya.
- **"Batalkan lolos CV" dari tab `SIAP_TES`** — di titik itu kandidat sudah
  mengisi form dan sudah ditinjau. Membatalkannya tidak mengembalikan keadaan ke
  semula; ia meninggalkan orang yang punya jawaban screening tapi tercatat belum
  lolos CV, dan tidak ada layar yang bisa menjelaskan keadaan itu. Kalau HRD
  berubah pikiran, yang benar **Tidak lolos** di tahap tempat orangnya sekarang.

Satu yang sengaja **tidak** dihilangkan: tombol membuka sesi di tab
`TIDAK_LOLOS`. Yang gugur setelah tes tidak punya tombol lain sama sekali, dan
pertanyaan "kenapa orang ini tidak dilanjutkan" justru paling sering datang
setelah lamarannya ditutup.

**Centangan tindakan massal hanya muncul di tab yang punya tindakan massal.**
Centangan yang tidak bisa dipakai apa-apa cuma mengajak orang mencentang lalu
menunggu bilah tindakan yang tidak akan pernah muncul.

**Dua tab sudah punya jendela mengambangnya sendiri** (27 Agustus 2026) —
"Tes selesai" dan "Penjadwalan"; lihat bagian di bawah. **Tab 10–12 masih
mengarah ke halaman sesi**, dengan tulisan yang mengikuti tabnya ("Catat hasil
interview", "Catat jawaban penawaran", "Catat masuk kerja"). Panelnya memang
sudah ada di sana; memindahkan sisanya pekerjaan tersendiri — nomor 11 dan 13
pada rencana.

##### Meninjau hasil psikotes & menjadwalkan interview: dua jendela (27 Agu 2026)

`src/app/hrd/_ui/TinjauHasilTes.tsx` dan `JadwalInterview.tsx`. Keduanya
menggantikan **tautan yang membawa HRD keluar** dari daftar.

Sebabnya bukan kerapian: meninjau setumpuk hasil dan menjadwalkan setumpuk
interview adalah pekerjaan **berturut-turut**. Begitu halamannya berpindah,
antrean yang sedang dikerjakan hilang — dan orang berikutnya harus dicari lagi
dari awal, di tab yang harus dipilih ulang.

**Alur setelah tes, dan urutannya tidak boleh dipotong:**

```
Tes selesai  →  Tinjau hasil (jendela)  →  Lolos, lanjut interview
             →  Penjadwalan   →  Atur jadwal & kirim (jendela)
             →  Hasil interview  →  (masih di halaman sesi)
```

Perpindahan tabnya **dihitung, bukan disimpan** — `hiringDecision = INTERVIEW`
membuat `tahapRekrutmen()` mengembalikan `INTERVIEW`, dan `tabSekitarInterview()`
menaruhnya di `PENJADWALAN` selama `interviewAt` masih kosong. Tidak ada satu
baris pun yang "memindahkan" orangnya.

**TIDAK ADA JALAN TULIS BARU.** Keduanya memakai `POST` sesi yang sudah ada:
`action: 'DECIDE'` dan `action: 'SCHEDULE_INTERVIEW'` — persis yang dipakai
`DecisionPanel` dan `InterviewPanel` di halaman sesi. Dua jalan tulis untuk satu
hal pasti menyimpang, dan yang menyimpang di penjadwalan berarti **nomor revisi
undangan kalender yang tidak berurutan**: kandidat melihat dua acara dengan jam
berbeda, dan tidak ada yang bisa menghapus yang lama dari kalendernya.

Yang baru hanya **dua route baca**: `GET …/hasil` dan `GET …/jadwal`. Isinya
dibaca **saat jendelanya dibuka**, bukan ikut dimuat bersama daftar lamaran —
alasan yang sama dengan jendela tinjau jawaban screening.

**Isinya RINCIAN PENUH, bukan ringkasan** (27 Agustus 2026, sore). Bentuk
pertama jendela ini cuma menampilkan beberapa angka per test lalu menautkan
"Lihat rincian" — dan tautan itu membawa HRD keluar lagi, persis masalah yang
hendak dihilangkan. Sekarang:

- **Jendelanya LEBAR** (`lebar` pada `Modal`, `max-w-6xl`) dengan jarak tepi
  tipis. Pada lebar biasa, radar Belbin dan PAPI serta tiga grafik DISC yang
  bersebelahan terjepit jadi lajur sempit — dan yang hilang justru bentuk
  sebarannya, satu-satunya hal yang dibaca orang dari sebuah grafik.
- **Bilah filter di atas isinya**, memakai `BilahTab` yang sama dengan Dokumen
  & Form: **Hasil form** (jawaban screening) + satu tab per test. Daftarnya
  **diturunkan dari test yang benar-benar ada di sesi itu**, bukan ditulis
  tetap — paket tes berbeda per lowongan, dan tab tetap akan menampilkan test
  yang tidak pernah dikerjakan orang itu.
- **Tab pertama "Hasil form"** kalau tautan screeningnya sudah dijawab. Yang
  dibaca HRD lebih dulu memang jawaban tulisannya; angka psikotes dibaca sesudah
  tahu orang ini melamar dengan alasan apa.
- **Jawaban form dibaca saat tabnya dibuka**, bukan ikut dimuat bersama hasil
  test. Pada form 130 pertanyaan itu bukan tambahan yang kecil, dan sebagian
  besar peninjauan setelah tes tidak membukanya sama sekali.

**Grafiknya digambar `ProfilHasil`** (`src/app/hrd/_ui/ProfilHasil.tsx`) — SATU
pemetaan `summary` → props, dan **`results/[resultId]/page.tsx` sekarang memakai
yang sama**. Sebelumnya pemetaan itu hanya ada di halaman hasil; menyalinnya ke
jendela berarti dua tempat yang membaca satu bentuk data, dan yang menyimpang
tidak memunculkan error — hanya dua layar yang menunjukkan angka berbeda untuk
kandidat yang sama.

`ProfilHasil` sengaja **tanpa `'use client'`**: server component memakainya di
halaman hasil, dan jendela klien menariknya ikut ke bundel browser. Empat dari
enam kartunya tidak mengimpor apa pun sama sekali; dua Kraepelin memang klien.

Ia bercabang pada **jenis test**, kecuali Kraepelin yang bercabang pada
**`metodeScoring`**. Kedua bentuk Kraepelin memakai `TestType` yang sama, dan
bercabang pada `TestType` di sana akan menampilkan kartu bentuk kotak untuk
bentuk kolom — angka yang berbeda arti, disajikan seolah sama.

**`ringkasHasil()`** (`src/lib/hasil-ringkas.ts`, murni, diuji
`npm run cek:hasil`) **tetap dipakai**, sekarang untuk menandai tab yang
hasilnya belum bisa dibaca (lencana "perlu diperiksa" sejak M3; dulu titik
amber). Tidak ada satu pun perhitungan di
jendela itu; kalau `summary` tidak punya fieldnya, barisnya tidak muncul —
bukan diisi nol.

**Isi jawaban screening dipisah jadi `IsiJawabanScreening.tsx`**, dipakai
jendela tinjauan di tab "Form masuk" DAN tab "Hasil form" di sini. Yang **tidak**
ikut: tombol keputusan screening — keputusan atas jawaban form hanya boleh
diambil di tab "Form masuk"; di jendela hasil psikotes ia cuma bahan bacaan.

**TIDAK ADA SATU PUN TAUTAN KELUAR dari ketiga jendela ini** — tidak ke halaman
hasil, tidak ke halaman sesi. Itulah gunanya jendelanya dibuat. **Jangan
menambahkannya kembali**; kalau ada yang belum bisa dikerjakan di dalam
jendela, yang benar memindahkannya ke sini, bukan menautkan keluar.

Yang **masih** menautkan ke halaman sesi: baris di tab **Hasil interview**,
**Offering**, dan **Form offering** — ketiganya belum punya jendelanya sendiri,
dan tanpa tautan itu tidak ada cara mencatat hasilnya sama sekali.

Lima hal yang jangan diubah tanpa membaca ini:

- **Kalimat ipsatif WAJIB menyebut pengecualian CFIT.** Di jendela keputusan
  godaan membandingkan paling besar — dua kandidat dibuka berturut-turut dan
  angkanya berjajar seolah bisa disandingkan.
- **Batas IQ ditulis apa adanya** ("di bawah IQ 55"), dan tabel yang tidak punya
  barisnya jadi "—". Ketiganya berbeda arti; menyatukannya membuat batas ikut
  terhitung saat ada yang merata-ratakan IQ sekelompok orang.
- **Alasan wajib untuk "Tidak lolos"**, ditahan di layar DAN di server. Yang di
  layar supaya HRD tidak menekan tombolnya lalu menerima penolakan tanpa tahu
  apa yang kurang; yang di server yang benar-benar menjaga.
- **21 Oktober 2026: "Tidak lolos" membuka jendela kabar** (Email / WhatsApp /
  Tidak dikabari, aksi `TOLAK_HASIL_TES`) — kalimat di bawah berlaku untuk
  jalur lama `DECIDE` yang masih dipakai halaman sesi.
- **"Tidak lolos" MENGIRIM surat penolakan**, dua tombol lain tidak. Ini satu-
  satunya tombol di halaman Progress rekrutmen yang mengirim surat sebagai
  akibat keputusan, dan kalimat di bawah kotak catatan menyebutkannya sebelum
  ditekan.
- **Jadwal tetap tersimpan walau undangannya gagal terkirim**, dan kabarnya
  mengatakan itu apa adanya. Kalau ditulis "tersimpan" saja, HRD mengira
  kandidat sudah tahu jadwalnya.

Panel di halaman sesi **tetap ada** — di situlah jadwal yang sudah berjalan
disunting dan hasil interviewnya dicatat. Tab Penjadwalan tetap punya tautan
"Buka sesinya", tapi sebagai tombol **sekunder**: dua tombol bertuliskan sama
persis di satu baris membuat orang menekan yang mana saja lalu menemukan layar
yang tidak diharapkannya.

**Tiap tab membawa satu kalimat keterangan** (`tabLamaranLabel[].keterangan`).
Dengan lima belas tab, judul dua kata saja tidak cukup — "Form masuk" dan "Form
offering" berjajar di bilah yang sama dan bedanya tidak terbaca dari namanya.

**Status baru `ApplicationStatus.LOLOS_CV`.** Sebelum ada tahap screening
WhatsApp, keadaan "sudah diputuskan lolos, belum dikirimi apa pun" tidak pernah
ada — menekan "lolos" langsung membuat link tes. Sekarang jedanya nyata dan bisa
berhari-hari. Tombol **Tandai lolos CV** tidak mengirim apa pun. Nilai enum-nya
sengaja ditaruh di **akhir** daftar: urutan nilai enum Postgres menentukan hasil
`ORDER BY`, dan menyisipkannya di tengah menuntut enum-nya dibuat ulang beserta
seluruh kolom yang memakainya.

**Sejak 22 Agustus 2026 tombol itu menanyakan LOWONGANNYA lebih dulu**, lewat
jendela mengambang berisi dua kotak pilihan: jenjang jabatan lalu posisi.
Pilihannya disimpan sebagai `Application.positionId`.

Ditanyakan **di sini**, bukan nanti saat link tes dibuat, karena dari pilihan
itulah naskah, form screening, dan paket tes orang itu ditentukan. Kalau
ditunda, kandidat sudah menerima form yang salah dan tidak ada cara
memperbaikinya selain menerbitkan tautan baru. Jendelanya menampilkan naskah,
form, dan paket tes yang akan diterima — **sebelum** tombolnya ditekan.

Tiga hal yang dijaga di sana:

- **Dua kotak itu MENYARING SATU DAFTAR**, bukan dua daftar yang berdiri
  sendiri. Kalau berdiri sendiri, HRD bisa memilih pasangan jenjang+posisi yang
  tidak punya baris di daftar lowongan — dan yang tersimpan jadi lowongan
  karangan, atau tidak tersimpan sama sekali.
- **Lowongan yang belum dirinci tetap bisa dipilih**, di bawah jenjang
  "(belum dirinci)". Menyembunyikannya berarti sebagian besar daftar lama
  hilang dari layar tanpa ada yang menyebutkan ke mana.
- **Halangan ditampilkan tapi tidak menutup tombolnya.** Menandai lolos CV
  tidak mengirim apa pun; yang benar-benar tertahan adalah pengiriman
  tautannya nanti, di tempat yang bisa menerangkan sebabnya.

##### Posisinya WAJIB, dan tindakan massalnya ikut menanyakannya (10 September 2026)

Keputusan HRD, dan yang melahirkannya kejadian sungguhan: dua puluh tiga
lamaran ditandai lolos CV lewat tindakan massal di tab "Belum screening" —
tombol yang saat itu **tidak menanyakan lowongan sama sekali** — lalu ketiga
puluh sekian orang itu tinggal di tab "Lolos CV" tanpa posisi, dan sebagiannya
tampil "belum dipetakan". Memetakannya berarti membuka jendelanya satu per
satu, persis pekerjaan yang hendak dihemat tindakan massalnya.

Dua yang berubah, keduanya di `LamaranList.tsx`:

| | Dulu | Sekarang |
|---|---|---|
| Jendela per baris | posisi boleh kosong | **wajib** — Simpan mati sampai dipilih |
| Tindakan massal | jalan seketika, tanpa posisi | **jendela**, dengan dropdown posisi |

Jendela massalnya sengaja **menyalin bentuk yang per baris** — satu dropdown,
lalu ringkasan naskah · form · tes yang akan diterima — supaya keduanya tidak
jadi dua layar yang menanyakan hal sama dengan cara berbeda. Yang **tidak**
ikut: kotak nomor WhatsApp. Nomor berbeda tiap orang, dan satu kotak yang
dikenakan ke dua puluh orang adalah nomor yang salah untuk sembilan belas di
antaranya.

**Pilihannya dikenakan ke SEMUA yang tercentang**, dan itu ditulis di jendelanya
beserta nama-nama orangnya — bukan cuma jumlahnya. Yang lowongannya
berbeda-beda memang harus ditandai satu per satu, dan layar mengatakan itu.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Penjagaannya DI LAYAR, bukan di API.** `action: 'LOLOS_CV'` pada route
  lamaran tetap menerima `positionId` kosong, dan itu bukan kelalaian:
  `tandaiLolosCv()` yang sama dipakai formulir **Input lamaran**, tempat HRD
  memutuskan (31 Agustus 2026) bahwa lowongan **tidak** wajib untuk tahap Lolos
  CV — daftar lowongan belum tentu sudah dirinci, dan menutupnya di sana berarti
  lamaran pertama tidak bisa dicatat sama sekali. Yang diwajibkan **tombol di
  Progress rekrutmen**, tempat daftar lowongannya memang sudah ada di layar.
- **Kalau BELUM ADA satu pun lowongan, jendela per baris tetap bisa disimpan.**
  Kotak posisinya tidak digambar sama sekali di keadaan itu, dan mewajibkan
  kotak yang tidak ada berarti tombolnya mati tanpa ada yang bisa dilakukan
  orangnya. Jendela massalnya justru berhenti di situ — ia mengarahkan ke
  halaman Lowongan.
- **`positionId` dikirim APA ADANYA pada jalur massal**, bukan `|| null`.
  Ketiga keadaannya berbeda arti di API (tidak disebut = jangan disentuh, null =
  kosongkan, berisi = ganti), dan karena kotaknya wajib, yang sampai ke sana
  selalu berisi.

##### Jendela "Kirim link tes": nomor & naskah ditinjau di sana (10 September 2026)

Keputusan HRD, dan ketiganya menutup lubang yang sama: jendela itu satu-satunya
tempat undangan psikotes benar-benar berangkat, tapi dua hal yang menentukan
berhasil-tidaknya justru tidak ada di sana.

**1. WhatsApp MATI selama nomornya belum terbaca.** Kotak nomor di "Tandai lolos
CV" boleh dikosongkan — dan yang dikosongkan di sana baru ketahuan **di sini**.
Sebelumnya pilihannya tetap bisa ditekan tanpa nomor, lalu layar sesudah linknya
terbit tidak punya tombol "Buka WhatsApp" sama sekali. Yang membuatnya tidak
bisa dibatalkan: **link tes hanya muncul sekali**, jadi satu-satunya jalan keluar
adalah menerbitkan link baru yang **mematikan** link yang barusan dibuat. Persis
lubang yang sama sudah ditutup di formulir Input lamaran 7 September 2026;
jendela ini tertinggal.

**2. Kotak nomornya ada di jendela itu juga**, di bawah pilihan salurannya.
Pilihan yang mati tanpa cara menghidupkannya adalah jalan buntu — yang
menemuinya tidak punya petunjuk apa pun. Pemeriksanya `bacaNomor()` yang sama
dengan tombolnya, bukan aturan kedua, dan nomornya dibacakan kembali dalam
bentuk internasional selagi diketik lewat `PetunjukNomor` yang sudah ada.

**Nomornya IKUT TERSIMPAN** lewat `telepon` pada `BUAT_LINK` (dibuang 22 Oktober
2026; jalur kiriman sekarang menyimpan nomornya lewat `terbitkanLinkTes()`) — bukan dipakai
sekali lalu hilang. Kalau tidak, orang berikutnya yang membuka lamaran itu
menemukan kolom nomor yang masih kosong lalu mengetiknya lagi dari CV yang sama.

**3. Naskahnya ditinjau sebelum berangkat**, bentuk yang sama persis dengan
formulir Input lamaran: perihal + naskah bertanda `{{link}}`, boleh disunting,
dengan tombol "Kembalikan ke naskah bawaan" yang cuma muncul kalau memang ada
yang disunting. Sebelum ini naskahnya disusun aplikasi lalu berangkat **tanpa
pernah dilihat siapa pun**.

Empat hal yang jangan diubah tanpa membaca ini:

- **Naskahnya hanya untuk kandidat TUNGGAL.** Ia menyebut nama dan posisi
  orangnya, jadi satu naskah yang disunting lalu dikenakan ke dua belas orang
  mengirimkan nama yang salah kepada sebelas di antaranya — tanpa satu pun error,
  dan yang menemukannya kandidat. Pada pengiriman massal `pesan` sengaja **tidak
  dikirim sama sekali**, jadi tiap orang mendapat naskah bawaannya sendiri.
- **Salurannya DIHITUNG, bukan dibaca mentah dari state** (`kirimTesJalur`). HRD
  bisa memilih WhatsApp saat nomornya masih terbaca lalu menghapus nomornya
  lagi; yang tertinggal adalah pilihan yang radionya sudah mati sementara
  tombolnya masih bertuliskan "siapkan pesan WhatsApp". Yang dipulangkan ke email
  **bacaannya**, bukan state-nya — mengubah state dari dalam render berarti
  pilihan HRD terhapus diam-diam begitu ia salah ketik satu huruf.
- **`pesan` & `perihal` diperiksa di route SEBELUM sesinya dibuat**, memakai
  `periksaNaskahPsikotes()` (sejak H3) / `periksaPerihalUndangan()` yang sama dengan layar.
  Kalau diperiksa sesudahnya, link yang sudah terbit tidak bisa dibatalkan lagi —
  signature-nya tidak pernah disimpan — dan yang tertinggal sesi hidup beserta
  pesan gagal.
- **Di jalur WhatsApp naskahnya TIDAK dikirim ke server.** Aplikasi tidak
  mengirim apa pun di sana; naskahnya tinggal di browser, lalu tautannya
  disisipkan lewat `pasangTautan()` ke naskah yang **sudah ditinjau** — bukan
  disusun ulang dari bawaan. Kalau disusun ulang, suntingan yang barusan diketik
  hilang tanpa ada yang menyebutkannya.

Isian jendelanya **dikosongkan tiap kali dibuka**. Naskah suntingan menyebut nama
pelamar sebelumnya, dan yang tertinggal untuk orang berikutnya adalah surat yang
menyapa orang lain.

**Layar sesudah linknya terbit (`PanelTesWa`) memakai nama & nomor yang DISALIN
saat link dibuat** (15 September 2026), bukan mencarinya lagi dari baris tabel.
Sejak baris diambil per tab, membuat link memindahkan kandidatnya ke tab
Psikotes, dan `router.refresh()` sesudahnya membuang barisnya dari daftar yang
dimuat — jendela yang mencari dari sana menampilkan nama "—" dan kabar "nomor
tidak tercatat" tanpa tombol "Buka WhatsApp", padahal nomornya barusan disimpan.
**Jangan kembalikan pencarian dari `items`** di layar yang tampil sesudah sebuah
tindakan yang bisa memindahkan orangnya ke tab lain. Kalimat "link ini tidak bisa
ditampilkan lagi" di layar itu ikut dibuang: sudah tidak benar sejak "Lihat link
tes" ada.

**Sejak 27 Agustus 2026 jendela itu juga menanyakan NOMOR WHATSAPP.** Alasannya
sama dengan lowongan: sumbernya CV yang baru saja dibaca. Nomor pada lamaran
email sering tidak terbaca sama sekali — pengirimnya menaruhnya di badan surat
atau di lampiran — dan sebelum ini satu-satunya jalan menyalinnya tangan ke
WhatsApp, cara paling mudah mengirim tautan ke orang yang salah.

Tiga hal yang dijaga di sana:

- **Boleh kosong**, dan kosong bukan penghalang: tautannya tetap terbit lalu
  dikirim lewat email.
- **Bentuk yang meragukan TIDAK menghalangi penyimpanan.** Yang menilai
  `bacaNomor()` — pemeriksa yang sama dengan tombol WhatsApp, bukan aturan
  kedua — dan hasilnya tampil sebagai keterangan, bukan penolakan. Nomor aneh
  yang tersimpan masih bisa dibaca dan diperbaiki orang; yang ditolak kotak
  isian hilang begitu saja.
- **Terisi dari yang sudah tercatat**, bukan dikosongkan. Kalau kosong, HRD yang
  cuma membetulkan lowongannya akan menghapus nomor yang sudah benar tanpa
  menyadarinya.

`telepon` di API `nullish`, dan ketiga keadaannya berbeda arti — sama seperti
`positionId`: tidak disebut = jangan disentuh, `null` = kosongkan, berisi =
ganti.

**Yang BELUM ada:** memperbaiki nomor setelah orangnya lewat dari tahap lolos
CV. Jendela ini hanya muncul untuk lamaran berstatus `NEW`/`ON_HOLD`, jadi nomor
yang keliru baru ketahuan di panel WhatsApp tidak bisa dibetulkan dari sana.

**Kandidat tetap boleh mengubahnya lewat form screening**, dan perubahannya
bukan kesalahan — sudah ditandai kuning ("melamar sebagai X, memilih Y"). Yang
**tidak** ikut berubah kalau ia mengganti pilihannya: naskah, form, dan paket
tes yang sudah dikirim, semuanya dibekukan saat tautan diterbitkan.

Ikutannya di `terbitkanLinkTes()` (dulu `BUAT_LINK`): **`positionId` yang sudah ditetapkan HRD menang atas
`positionApplied`.** Sejak lowongan ditanyakan di muka, yang pertama adalah
keputusan orang sedangkan yang kedua cuma ejaan yang terlanjur ada di subjek
email. Kalau ketikan yang menang, naskah dan paket tes yang sudah dipilih bisa
tertimpa baris lowongan lain yang namanya kebetulan mirip — tanpa memunculkan
error.

**Titik hijau pada tab menandai yang menunggu HRD** (`tabMenungguHrd()`). Tanpa
itu, lima belas angka berjajar sama-sama terlihat seperti pekerjaan, padahal
sebagian sedang menunggu orang lain.

**Penanda "diam N hari" hanya di tab yang menunggu kandidat**
(`tabMenungguKandidat()` — Form dikirim, Dikirim tes, Offering). Di tab yang menunggu HRD, yang diam bukan kandidatnya
melainkan kita sendiri, dan menandainya sebagai keterlambatan orang lain
menyesatkan. Dihitung dari kejadian yang **memulai** penantian — tautan
diterbitkan, atau link tes dibuat — bukan dari tanggal lamaran masuk, yang bisa
berbulan-bulan lebih awal dan membuat semua orang tampak terlambat. Batas 7 hari
masih **tetapan di kode**, menunggu A6c.

#### Membetulkan salah ketik (7 September 2026)

HRD mengetik data pelamar sendiri, dan ketikan sesekali keliru. Sebelum ini
**tidak ada cara membetulkannya sama sekali** — satu-satunya jalan mencatat
lamaran BARU, yang meninggalkan dua baris untuk satu orang di dua tab berbeda,
dan dua-duanya kelihatan benar.

Tiga bagian, dan ketiganya menjawab satu kejadian nyata: undangan tes terkirim
ke alamat yang salah ketik, kandidatnya diam, dan tidak ada satu layar pun yang
menunjukkan ada yang salah.

##### 1. "Periksa lagi" sebelum Simpan

Kotak di kaki formulir Input lamaran, membacakan ulang isian yang sedang
diketik: nama, email, no. HP (beserta bentuk internasionalnya), lowongan,
tanggal, dan tahapnya. Yang kosong ditulis **"belum diisi"**.

Sengaja **bukan jendela penegasan yang menuntut satu klik lagi**: penegasan yang
muncul tiap kali dengan jawaban yang sama tiap kali berhenti dibaca setelah hari
ketiga, dan yang tersisa cuma satu ketukan tambahan. Yang dibaca orang adalah
yang terpampang di jalan yang memang dilaluinya.

##### 2. "Ubah data" di jendela Rincian lamaran

`action: 'SUNTING'` pada route lamaran; aturannya `src/lib/lamaran-sunting.ts`,
**murni**, diuji `npm run cek:masuk`. Tombolnya di jendela Rincian — yang
menyadari ada salah ketik menyadarinya sambil membaca, bukan sambil memindai
tabel.

Yang bisa disunting hanya keterangan yang **diketik orang**. Status, tahap, sesi
tes, dan jawaban tidak ada di sini: itu jejak kejadian, bukan ketikan, dan
masing-masing sudah punya pintunya sendiri.

Tiga hal yang jangan diubah tanpa membaca ini:

- **Jam pada tanggal TIDAK ikut berubah.** `tanggalWibJamSimpan()` dipanggil
  dengan baris lamanya sebagai sumber jam, bukan jam sekarang. Pada lamaran
  EMAIL jam itu waktu sungguhan dari pesannya, dan membetulkan tanggal yang
  salah ketik tidak boleh membuangnya.
- **Nilai LAMA ikut tercatat** di `review_logs` (`ringkasPerubahan()`), bukan
  cuma "data disunting". Nilai lama justru bagian yang tidak bisa dibaca dari
  mana pun lagi setelah barisnya ditimpa — dan pertanyaan yang datang nanti
  persis itu: *dulu alamatnya apa, dan kenapa suratnya tidak pernah sampai*.
- **`TestSession.invitedEmail` IKUT dibetulkan** kalau emailnya berubah dan
  sesinya ada. Ini menyimpang dari aturan "`invitedEmail` tidak ditimpa", dan
  menyimpangnya beralasan: aturan itu dibuat untuk kandidat yang membetulkan
  alamatnya sendiri, tempat kolom itu mencatat pengiriman yang sungguhan
  terjadi. Di sini yang tersimpan catatan alamat yang **tidak pernah ada**, dan
  `emailKandidat()` membacanya selama kandidat belum mengisi formulir — jadi
  membetulkan satu kolom lalu membiarkan surat berikutnya tetap salah alamat
  bukan perbaikan. Layar mengatakannya sebelum tombolnya ditekan.

##### 3. "Kirim ulang undangan" di tab Psikotes

`action: 'KIRIM_ULANG_UNDANGAN'` pada route sesi. **Link yang sama** —
`rebuildCandidateLink()`, tidak ada yang diterbitkan dan tidak ada yang
dimatikan, jadi kandidat yang sedang mengerjakan tesnya tidak terganggu.

Alamatnya **dibaca ulang** lewat `emailKandidat()`, bukan disalin dari undangan
yang dulu. Itulah inti tombolnya.

Ditolak pada dua keadaan, karena mengirim tautan yang tidak bisa dibuka lebih
buruk daripada tidak mengirim apa pun — kandidat mencobanya, gagal, lalu
menyimpulkan seleksinya yang bermasalah:

| Keadaan | Yang benar |
|---|---|
| Sesi dibatalkan | aktifkan dulu |
| Masa berlakunya sudah lewat | **Buka kembali** dulu, baru kirim ulang |

Masa berlakunya **tidak** diperpanjang diam-diam: memperpanjang adalah pintu
tersendiri yang memang meminta tanggal dan alasannya.

##### 4. "Sesuaikan tes" di tab Psikotes

> **Berlaku setelah dibangun (9h):** lihat penanda di "Paket tes, lowongan ditutup,
> hasil beku" — tidak muncul untuk yang sedang mengerjakan/selesai; belum mengisi data
> diri → link sama.

`action: 'SESUAIKAN_TES'` pada route sesi; isinya
`sesuaikanTesDenganLowongan()` di `sessions.ts`.

Untuk keadaan yang tidak terlayani apa pun sebelumnya: lowongan yang KELIRU
dipetakan, linknya terlanjur dibuat, lalu lowongannya dibetulkan lewat "Ubah
data". Paket tes dibekukan sebagai `test_attempts` saat link dibuat — dan itu
memang benar, kandidat yang sudah mulai mengerjakan tidak boleh menemukan
daftar yang berbeda — tapi akibatnya tesnya tetap milik lowongan lama. "Buat
link tes" menolak karena orangnya sudah punya sesi, dan "Terbitkan link baru"
cuma mengganti tautannya.

Terjadi sungguhan 7 September 2026: satu kandidat dipetakan ke Data Analyst
Internship (PAPI, DISC, BELBIN), dibetulkan jadi Freelance Telemarketing (yang
juga memuat CFIT & Kraepelin), dan undangan yang dikirim ulang tetap menyebut
tiga tes yang lama.

Empat hal yang jangan diubah tanpa membaca ini:

- ~~**TAUTANNYA TIDAK BERUBAH.**~~ **Tidak berlaku lagi sejak 21 Oktober 2026**
  (keputusan HRD): menyesuaikan tes **menerbitkan LINK BARU** di transaksi
  yang sama, lewat jendela yang menegaskan HRD wajib memberi tahu kandidat,
  lalu membuka jendela kirim bersama. Lihat "Paket tes, lowongan ditutup,
  hasil beku — keputusan HRD 21 Oktober 2026".
- **Tes yang SUDAH DISENTUH tidak pernah dibuang.** Kalau paket barunya tidak
  memuatnya, fungsinya MENOLAK seluruhnya, bukan membuang sebagian. Sesi yang
  separuh disesuaikan lebih buruk daripada yang jelas-jelas keliru: yang kedua
  masih kelihatan.

  Penolakan itu hanya terjadi kalau paket barunya **kehilangan** tes yang sudah
  dikerjakan. Paket yang justru bertambah — kasus yang jauh lebih sering —
  berjalan bahkan saat kandidat sedang di tengah pengerjaan.
- **Nomor urut disusun ulang MENGIKUTI paket lowongannya**, bukan menempel yang
  baru di ekor: urutan tes bagian dari keputusan HRD di halaman Pemetaan.
- **Penulisannya tiga tahap karena `@@unique([test_session_id, sequence])`.**
  Nomor urut tidak bisa langsung ditulis ke nilai akhirnya — menaikkan satu
  baris ke nomor yang masih dipegang baris lain ditolak database. Jadi seluruh
  baris dipindahkan dulu ke rentang sementara (1000+), baru diturunkan.

`TestSession.positionId` **ikut dibetulkan oleh `SUNTING`**, dan itu bagian
dari pasangan ini: tanpa itu sesinya tetap menunjuk lowongan lama, "Sesuaikan
tes" membaca paket yang salah, dan corong per lowongan menghitung satu orang di
dua tempat. Layar mengatakan sendiri sesudah lowongan disunting bahwa paket
tesnya belum ikut berubah (`tesPerluDisesuaikan` pada response).

**Sesi tes KEDUA sengaja tidak dibuat.** `Application.testSessionId` satu kolom,
satu sesi: menimpanya membuat hasil tes lama hilang dari corong dan dari jendela
Tinjau hasil, sementara menjadikannya banyak-sesi menyentuh `tahap.ts`, seluruh
perhitungan tab, dan halaman hasil. Kalau kandidat memang harus MENGULANG tes
yang sudah dikerjakan, itu kebutuhan lain yang jarang — biarkan ditangani orang.

##### "Terkirim" berarti DITERIMA SERVER, bukan SAMPAI

Ini yang membuat ketiganya perlu ada. `catatKirim()` menandai GAGAL hanya kalau
SMTP menolak. Alamat salah ketik yang **domainnya benar** (`budii@gmail.com`)
diterima server Gmail, jadi suratnya tercatat **terkirim** dan tidak pernah
muncul di "Surat belum terkirim"; pantulannya datang belakangan ke kotak masuk
Infarm, yang tidak dibaca aplikasi.

Batas itu sekarang **dikatakan di halaman Surat belum terkirim**, beserta jalan
keluarnya. Kalimat lama pada daftar kosong — "semua surat yang pernah dikirim
aplikasi sudah sampai ke tujuannya" — dibuang: ia menjanjikan sesuatu yang tidak
bisa diketahui aplikasi, dan daftar kosong yang terbaca sebagai "semuanya beres"
adalah cara paling mudah kejadian itu terulang.

**Menghapus kandidat sengaja TIDAK dibuat.** Ia memperbaiki tampilan daftar,
bukan masalahnya — orangnya tetap tidak menerima surat — sementara ongkosnya
besar: data diketik ulang (sumber salah ketik yang pertama), link tesnya mati,
dan jejaknya hilang. Kalau suatu saat memang dibutuhkan untuk baris dobel,
batasnya: hanya yang tesnya belum disentuh sama sekali, dan tetap dicatat.

#### Penegasan sebelum surat berangkat (8 September 2026)

Keputusan HRD: **setiap tombol yang langsung mengirim email ke kandidat harus
bertanya lebih dulu.** Komponennya `src/app/hrd/_ui/KonfirmasiKirim.tsx`, satu
untuk seluruh aplikasi.

**BUKAN `window.confirm`**, dan penolakan lama atasnya tetap berlaku persis:
kotak bawaan peramban tidak bisa menyebut nama orangnya. Penegasan yang cuma
berbunyi "Anda yakin?" tidak menambah satu keterangan pun — ia hanya menambah
satu ketukan, lalu berhenti dibaca setelah hari ketiga. Yang membuatnya ada
gunanya justru isinya: **surat apa, ke siapa, ke alamat mana**, ditulis lengkap
satu per satu.

Alamatnya disebut karena kejadian yang melahirkan seluruh bagian "Membetulkan
salah ketik": undangan yang berangkat ke alamat salah ketik yang **domainnya
benar** — diterima server, tercatat "terkirim", tidak pernah muncul di daftar
surat gagal. Jendela ini satu-satunya tempat kekeliruan itu masih bisa dilihat
orang.

| Layar | Tombol yang ditahan |
|---|---|
| Progress rekrutmen | Tidak lolos (satuan & massal) · Kirim link tes · Buat link · Kirim ulang undangan · Terbitkan tautan (lewat email) · ketiga tindakan massal |
| Input lamaran → Ketik manual | Simpan pada tahap **Psikotes lewat email** — termasuk kedua tombol di kotak duplikat |
| Jendela Tinjau hasil | Tidak lolos |
| Jendela Atur jadwal | Simpan & kirim undangan |
| Halaman sesi | Keputusan "tidak lolos" · Simpan & kirim undangan interview |
| Surat belum terkirim | Kirim ulang (satuan & semua) |

**Yang TIDAK ditahan, dan itu disengaja:** tombol yang tidak mengirim surat
(Tandai lolos CV, Pertimbangkan, Buka kembali, Lihat link, Sesuaikan tes,
seluruh pencatatan tahap), jalur **WhatsApp** (aplikasi tidak mengirim apa pun
di sana — yang menekan kirim terakhir manusia), dan keputusan yang suratnya
sedang **dimatikan lewat env**. Penegasan pada tindakan yang tidak berakibat ke
luar membuat orang berhenti membaca penegasan yang berakibat.

Di Progress rekrutmen penegasannya **satu state untuk seluruh halaman**
(`tanyaKirim`, membawa `jalankan` yang ditunda), bukan satu per tombol: yang
ditulis ulang tiap tombol suatu hari ada satu yang tertinggal, dan yang
tertinggal itu mengirim surat tanpa bertanya.

##### Ikutan: halaman sesi menampilkan alamat yang SALAH

Ditemukan saat memasang ini. `sessions/[sessionId]/page.tsx` menyusun alamat
tujuannya sendiri sebagai `invitedEmail ?? candidate.email` — urutan yang sudah
**terbalik sejak 4 September 2026**, karena yang dikatakan kandidat menang atas
yang diketik HRD. Akibatnya panel di sana bisa menampilkan satu alamat sementara
suratnya berangkat ke alamat lain, dan penegasan yang menampilkan alamat keliru
lebih buruk daripada tidak ada penegasan sama sekali. Sekarang lewat
`emailKandidat()`, fungsi yang sama dengan yang dipakai server saat mengirim.

#### Tindakan massal

**Satu permintaan per lamaran, berurutan** — bukan satu permintaan untuk
semuanya. Dua sebabnya:

- Menandai tidak lolos bisa mengirim surat. Dua belas surat lewat SMTP dalam satu
  permintaan butuh beberapa menit, jauh melewati batas umur function di Vercel,
  dan yang terpotong di tengah meninggalkan sebagian orang tertandai tanpa surat
  dan sebagian bersurat tanpa tanda.
- Kalau satu baris gagal, sisanya tetap jalan dan **yang gagal disebut namanya**.
  Satu permintaan borongan hanya bisa berhasil atau gagal seluruhnya, dan
  "3 dari 12 gagal" tanpa nama berarti HRD menebak siapa yang perlu diulang.

Kemajuannya ditampilkan (`3/12`) karena pengiriman berurutan memang lambat, dan
layar yang diam membuat orang menekan tombolnya dua kali.

**Sejak 22 September 2026 `massal()` menjalankan TIGA sekaligus** (permintaan
HRD) — tetap satu permintaan per lamaran, jadi kedua alasan di atas tidak
berubah; yang berubah cuma berapa yang berjalan bersamaan. Jangan dinaikkan
jauh: server email-nya dipakai bersama sistem Infarm lain. Selama berjalan,
meninggalkan halaman **ditanyakan dulu** (`beforeunload` + penyadap klik untuk
navigasi Next.js) karena pengulangannya hidup di halaman itu — yang ditinggal di
tengah menyisakan kandidat tak terproses tanpa kabar. Tautan tab baru (CV) dan
unduhan lampiran dikecualikan.

**"Tidak lolos" di tab Psikotes** (`TOLAK_SEBELUM_TES`, 22 September 2026)
hanya untuk yang **belum mengisi formulir data diri dan belum memulai tes**
(`belumMenyentuhLinkTes()` di `attempt-status.ts`, layar & server). Yang sudah
mulai ditunggu selesai lalu diputuskan lewat "Tinjau hasil" — jangan dilonggarkan
tanpa menanyakan HRD. Sesinya dibatalkan sekalian, dan suratnya **surat penolakan
tahap berkas**, dicatat `PENOLAKAN_SCREENING` pada lamaran supaya kirim ulangnya
tidak berbunyi "setelah menelaah hasil tes".

**Yang TIDAK bisa massal, dan itu disengaja:** hanya **WhatsApp** — tombol
kirim terakhirnya ditekan manusia, jadi "massal" di sana cuma berarti membuka
tiga puluh jendela sekaligus, dan itu cara paling mudah mengirim tautan ke orang
yang salah.

**Pembuatan link tes sekarang BISA massal** (22 Agustus 2026), dan keberatan
lamanya hilang bukan diabaikan. Keberatannya dulu: pilihan borongan membuat
sebagian orang mengerjakan tes yang tidak sesuai posisinya. Sekarang tidak ada
pilihan borongan sama sekali — tiap kandidat memakai paket lowongannya sendiri,
jadi dua belas orang bisa menerima dua belas susunan tes yang berbeda dalam satu
tindakan. Hanya di tab "Siap kirim tes".

**Tautan form screening juga bisa massal, lewat EMAIL** (22 Agustus 2026), di
tab "Lolos CV". Naskah dan formnya dibaca dari lowongan masing-masing: satu
tindakan boleh mengirim dua belas tautan yang isinya berbeda-beda; yang tidak
boleh adalah satu naskah dipilih di layar lalu dikenakan ke dua belas orang yang
lowongannya berbeda. **Tautannya sama** dengan yang dibuka lewat tombol
WhatsApp, bukan tautan kedua — satu orang yang memegang dua tautan berarti satu
di antaranya pasti ada yang lupa dibuka.

**Centangan dikosongkan tiap ganti tab.** Tindakan massal yang masih membawa
pilihan dari tab lain akan mengenai orang yang tidak sedang dilihat siapa pun.
"Pilih semua" pun hanya mencentang **yang sedang ditampilkan** — mencentang orang
di luar layar adalah cara paling mudah mengirim surat ke orang yang tidak
diniatkan.

#### TIDAK ADA LAGI BATAS PEMUATAN — menghitung dipisah dari menampilkan (11 September 2026)

**Baca yang ini lebih dulu.** Seluruh bagian di bawahnya masih benar sebagai
riwayat, tapi `BATAS_BARU`, `BATAS_PROSES`, dan `BATAS_BARIS_CORONG` sudah tidak
ada satu pun.

Diminta HRD dengan kalimat yang menutup jalan keluar yang mudah: *"jangan
berpikiran 'selama masih < 1000, maka aman', karena itu hanya menunda masalah."*

**Akar masalahnya bukan angka batasnya, melainkan bahwa angka tab diturunkan
dari baris yang DIMUAT.** Selama begitu, halaman wajib memuat semua orang hanya
supaya angkanya benar — dan batas pemuatan apa pun akan menelan orang begitu
kena, tanpa satu pun error. 300 sudah kena (49 lamaran `NEW` hilang dari angka).

Jadi yang dipisah **menghitung** dan **menampilkan**:

| | Yang dibaca | Bebannya |
|---|---|---|
| menghitung | hanya kolom yang dibaca `tahapLamaran()`, SELURUH lamaran | belasan angka per orang, tidak pernah keluar dari server |
| menampilkan | baris utuh | **satu halaman satu tab** |

`src/lib/hitung-tab.ts` — `bacaCorongRingkas()` (tanpa `take`) lalu
`ringkasTabCorong()`, yang mengembalikan **angka tiap tab**, **berapa yang
menunggu HRD**, dan **daftar id tiap tab yang sudah urut**. Yang ketiga itu yang
membuat baris bisa diambil per halaman: server memotong daftar id, lalu mengambil
baris utuh hanya untuk id yang terpotong.

**Aturannya tetap SATU.** Tidak ada terjemahan `tahapLamaran()` ke SQL: database
cuma mengambil kolomnya, yang memutuskan tab tetap fungsi yang sama yang
menggambar tiap baris, diuji `npm run cek:tahap`.

##### Tab pindah ke ALAMAT, dan itu yang membuat semuanya mungkin

`tab` dulu state di browser. Selama begitu, server tidak punya cara tahu tab mana
yang sedang dilihat — jadi ia terpaksa mengirim semua baris, dan batas pemuatan
lahir dari situ. Sekarang `?tab=…`, dibaca `page.tsx`.

Yang ditukar **disebutkan ke HRD sebelum dikerjakan, dan dia yang memilih**:
berpindah tab jadi berpindah halaman, tidak lagi seketika. Tabnya digambar
sebagai **tautan** (`href` pada `ButirTab`) supaya Next.js menyiapkan halaman
tujuan lebih dulu begitu tetikus mendekat.

Ikutannya diminta HRD juga: alamat tiap tab bisa disalin & di-bookmark, tombol
"kembali" peramban berfungsi, dan memuat ulang mendarat di tab yang sama.

Tujuh hal yang jangan diubah tanpa membaca ini:

- **Berpindah tab SELALU kembali ke halaman satu** (`alamatDengan`). Kalau nomor
  halamannya terbawa, menekan tab berisi tiga baris dari halaman lima mendarat
  di daftar kosong — dan yang melihatnya mengira tab itu memang kosong.
- **Urutan ditetapkan SERVER** (`urutanKeadaan` lalu terbaru dulu), bukan browser.
  Browser cuma menerima satu halaman, jadi ia tidak punya bahan mengurutkan apa
  pun. Kalau yang memotong halaman dan yang menggambar memakai urutan berbeda,
  satu orang muncul di dua halaman sementara yang lain tidak muncul sama sekali.
- **Hasil `findMany({ id: { in } })` DIURUTKAN ULANG** mengikuti daftar id.
  Prisma tidak menjamin urutan di sana; tanpa itu urutan "yang menuntut tindakan
  di atas" hilang begitu saja, tanpa error — yang terlihat cuma daftar yang
  terasa acak.
- **`perluTinjau` ikut dihitung server.** Dulu browser menghitungnya dari baris
  yang dimuat; begitu yang dimuat tinggal satu halaman, titik hijaunya padam
  untuk pekerjaan yang masih menumpuk di halaman berikutnya.
- **Browser tidak menyaring, mengurutkan, atau memotong apa pun lagi** —
  `tampil = items`. Memotongnya sekali lagi persis kekeliruan yang dulu membuat
  tombol "tampilkan lebih banyak" harus ditekan dua kali.
- **Dua tab kotak masuk tetap dipotong SQL**, bukan lewat daftar id — tabnya bisa
  ditentukan dari STATUS saja, jaminan yang dikunci `cek:tahap`, dan `COUNT` sama
  murahnya untuk 500 maupun 500.000 baris. Yang diambil cuma status tab yang
  sedang dibuka; dulu keduanya selalu diambil.
- **Pemilih 20/50/100 sekarang menentukan muatan server di SEMUA tab**, bukan
  cuma dua tab kotak masuk.

Baris "sudah diproses" yang kebetulan jatuh ke dua tab kotak masuk ikut di
halaman **pertama** saja dan tidak menambah jumlah halaman — jumlahnya sedikit,
dan kalau ikut dihitung halaman terakhir bisa kosong.

Ikut dibetulkan: gabungan di tab kotak masuk dulu **selalu** diurutkan
terbaru-dulu, jadi "terlama dulu" mengambil halaman yang benar lalu
menggambarnya terbalik di dalam halaman itu.

##### Dikerjakan TIGA LANGKAH, dan urutannya disengaja

Diminta HRD supaya bisa dicek di layar tiap langkah.

| | Yang dikerjakan | Yang terlihat di layar |
|---|---|---|
| 1 | hitungan baru dipasang BERDAMPINGAN dengan yang lama, dibandingkan per tab | tidak ada — kecuali kotak merah kalau berselisih |
| 2 | angka tab pindah ke hitungan baru; batas berhenti menyentuh angka | tidak ada |
| 3 | baris tiap tab diambil per halaman; batas dibuang | berpindah tab jadi berpindah halaman |

**Langkah 1 membuktikan penggantinya benar**, bukan bahwa batasnya berbahaya —
dan HRD sendiri yang menunjukkan bedanya ("tidak ada kotak merah, karena kandidat
saat ini < 1000"). Yang diuji di sana: apakah cara baru membaca kolomnya dengan
benar. Satu kolom yang lupa dibaca membuat sebagian orang jatuh ke tab yang
salah, dan kotak merahnya akan menyala. Hasilnya bersih pada 847 lamaran.

**Bahayanya dibuktikan terpisah**, dengan menurunkan batasnya jadi 10 pada data
sungguhan: cara lama kehilangan 28 orang dari angka tab, cara baru tidak satu
pun. Kalau suatu hari bentuk ini diubah lagi, buktikan dengan cara yang sama —
"tidak ada yang meleset sekarang" bukan bukti apa-apa selama batasnya belum
tersentuh.

##### Saringan POSISI (14 September 2026)

Permintaan HRD: di setiap tab ada pemilih posisi — semua posisi, satu
lowongan, atau **Belum dipetakan** (`positionId` kosong). Sejak mockup Oktober
2026 ia berdiri di **baris saringan di atas tabel**, bukan lagi di kepala kolom
Posisi; aturannya tidak berubah. Tinggal di alamat
(`?posisi=<id lowongan>` atau `?posisi=belum-dipetakan`, konstanta
`POSISI_BELUM_DIPETAKAN` di `lowongan.ts`).

**Disaring di SERVER, di keempat kueri yang menentukan isi halaman** — kotak
masuk, `totalLamaran`, hitungan per status, dan `bacaCorongRingkas(tambahan)`.
Itu yang membuat angka tab, jumlah halaman, dan pemeriksaan diri tetap satu
sumber. Menyaring di browser berarti menyaring satu halaman saja, dan tab yang
terbaca "12" ternyata cuma berisi tiga orang.

Empat hal yang jangan diubah tanpa membaca ini:

- **Yang disaring `Application.positionId`** — pemetaan HRD, bukan ketikan
  pelamar. Lamaran yang posisinya belum dipetakan hanya muncul di "Belum
  dipetakan", walau ketikannya mirip nama lowongan.
- **`bacaCorongRingkas()` menggabung saringan lewat `AND`**, tidak menyebarnya
  ke objek `SUDAH_MASUK_CORONG`: objek itu berisi `OR`, dan saringan yang masuk
  ke dalam `OR` melonggarkan, bukan mempersempit.
- **Id yang tidak dikenal DIABAIKAN** (dianggap semua posisi), bukan dipakai
  menyaring — saringan atas lowongan yang tidak ada mengosongkan seluruh tab,
  dan yang membukanya mengira pelamarnya hilang.
- **Saringannya ikut terbawa saat berpindah tab**, berbeda dari nomor halaman.
  Mengganti saringan kembali ke halaman satu **dan mengosongkan centangan**:
  yang tercentang di bawah saringan lama bisa tak terlihat di bawah saringan
  baru, lalu ikut terkena tindakan massal.

##### Pemeriksaan diri TETAP, dan sekarang lebih bermakna

Jumlah seluruh angka tab dibandingkan `totalLamaran` tiap kali halaman dibuka;
kalau meleset, kotak merah menyebut selisihnya. Sebelumnya satu sisinya dari
database dan satu dari baris yang dimuat; sekarang **kedua sisinya dari
database**, jadi yang tersisa benar-benar "ada lamaran yang tidak terhitung di
tab mana pun" — bukan "ada yang belum termuat".

Kotak "batas kena" ikut dibuang: tidak ada lagi batas yang bisa kena.

#### Kotak masuk diambil PER HALAMAN, dan batasnya dibuang (11 September 2026)

Menggantikan sebagian besar bagian di bawahnya. **Baca yang ini lebih dulu** —
yang di bawah masih benar sebagai riwayat, tapi `BATAS_BARU` sudah tidak ada.

**Masalahnya bukan angka batasnya, melainkan adanya batas sama sekali.** 300
kena (49 lamaran `NEW` hilang dari angka tab), dinaikkan 1000 — dan 1000 pun
akan kena hari itu juga: 573 lamaran sudah tercatat sementara ~500 email belum
ditarik. 5000 akan kena suatu hari. Menaikkannya cuma menunda.

**Yang menyelamatkan: dari dua belas tab, hanya DUA yang tumbuh tanpa batas.**
"Belum screening" dan "Tidak lolos" (yang digugurkan di screening CV) — isinya
kotak masuk mentah. Sepuluh sisanya dibatasi keputusan manusia: seribu orang di
tab Interview berarti seribu orang yang benar-benar diwawancarai.

Jadi yang dipecah bukan lagi "baru versus corong", melainkan **"tumbuh tanpa
batas versus tidak"**:

| Bagian | Cara memuatnya |
|---|---|
| Sepuluh tab kecil | dimuat SELURUHNYA, seperti sebelumnya (`BATAS_PROSES` tetap jadi jaring pengaman) |
| Belum screening & Tidak lolos | **satu halaman**, bawaannya 20 baris |
| Angka SELURUH tab | dua tab kotak masuk dari **hitungan database**; sisanya dari baris yang dimuat |

**Kenapa boleh menghitung dua tab itu lewat SQL**, padahal aturan lama melarang
menerjemahkan `tahapLamaran()` ke kueri: yang dihitung **bukan** tahapnya,
melainkan **status**. Pemetaan status → tab untuk baris tanpa jejak justru yang
sudah dikunci `npm run cek:tahap` sejak 24 Agustus 2026:

> Lamaran tanpa sesi tes, tanpa tautan screening, berstatus `NEW`/`IGNORED`
> **pasti** jatuh ke `BELUM_SCREENING` atau `TIDAK_LOLOS` — tidak pernah ke tab
> lain.

Pemeriksaan itu dulu ada untuk membenarkan pembagian dua kueri; sekarang ia yang
menopang seluruh bentuk ini. **Kalau ia gagal suatu hari, yang benar bukan
menaikkan angka apa pun** — melainkan memeriksa apakah ada tab baru yang bisa
dicapai tanpa jejak. `KOTAK_MASUK` di `page.tsx` adalah kebalikan tepat dari
`SUDAH_MASUK_CORONG`, dan keduanya harus tetap saling melengkapi.

Enam hal yang jangan diubah tanpa membaca ini:

- **DUA kueri kotak masuk, bukan satu yang digabung.** `NEW` dan `IGNORED`
  diambil terpisah, masing-masing dengan muatannya sendiri. Kalau digabung, dua
  ratus baris `IGNORED` yang lebih baru akan mendorong seluruh antrean screening
  keluar dari muatan yang sama — persis kekeliruan "300 terbaru", cuma dalam
  bentuk lain.
- **Muatan & urutan tinggal di ALAMAT** (`?kotak=40&urut=lama`), bukan di state.
  Memuat ulang halaman tidak mengembalikannya ke dua puluh baris pertama, tombol
  "kembali" peramban bekerja, dan alamatnya bisa disalin.
- **Lewat alamat, BUKAN route API baru.** Dengan begitu pemetaan baris → bentuk
  layar tetap SATU, di `page.tsx`. Pemetaan kedua di route lain pasti menyimpang,
  dan yang menyimpang muncul sebagai baris yang tombolnya berbeda tergantung dari
  mana ia dimuat. Ongkosnya: menambah baris memuat ulang seluruh halaman —
  seluruh kueri lain ikut dikerjakan ulang. Kalau suatu hari itu terasa lambat di
  PRODUKSI (bukan di `npm run dev`, yang memang 5–10× lebih lambat), perbaikannya
  memindahkan pemetaan itu ke modul bersama lebih dulu, baru membuat route-nya.
- **`BATAS_KOTAK` = 2000 itu pengaman terhadap alamat yang diketik orang**
  (`?kotak=999999`), bukan batas isi. Ia tidak pernah menyembunyikan apa pun:
  sisanya selalu bisa dimuat dengan menekan tombolnya lagi, dan jumlah
  sebenarnya tetap terbaca di angka tab.
- **Pemilih 20/50/100 ikut menentukan muatan server** di dua tab itu. Tanpa itu,
  memilih 100 tetap mengambil 20 lalu menuntut empat kali "tampilkan lebih
  banyak" — empat kali halaman dimuat ulang untuk yang bisa sekali jalan.
- **Tombol "lebih banyak" berupa `<Link>`, bukan `router.push()`**, saat ia
  menyentuh server. Bentuk tautan membuat Next.js memuat halaman berikutnya lebih
  dulu di latar begitu tetikus mendekat; `router.push()` baru mulai memuat
  sesudah ditekan. (Pemuatan-dulu itu mati di `npm run dev` — jadi bedanya tidak
  akan terasa di sana.)

**Pembalik urutan hanya di dua tab itu** (permintaan HRD). Bawaannya "terbaru
dulu"; pembaliknya perlu ada karena pada tumpukan 800 lamaran, terbaru-dulu
membuat email lama terus terdorong ke bawah dan tidak pernah tersentuh.
Menekannya **mengembalikan ke halaman pertama** — kalau tidak, yang sudah memuat
200 baris lalu membalik urutannya melihat 200 baris dari ujung yang lain. Tab
lain tidak punya tombol ini: isinya sudah diurutkan menurut KEADAAN, dan
membaliknya di sana menenggelamkan yang perlu dikerjakan.

**Kotak merah "batas kena" tinggal satu**, untuk `BATAS_PROSES`. Yang untuk
kotak masuk ikut dibuang bersama batasnya — tidak ada lagi yang bisa kena di
sana.

#### Pemuatan dipecah DUA kueri (24 Agustus 2026)

**Angka pada tab dihitung dari baris yang benar-benar dimuat**, bukan dari
database. Tab ditentukan `tahapLamaran()`; menuliskan aturan yang sama dalam
bentuk kueri SQL berarti dua aturan yang pasti menyimpang. Yang berubah bukan
itu, melainkan **apa yang dibatasi**.

Sebelumnya batasnya satu: 300 lamaran terbaru menurut tanggal masuk. Dengan lima
belas tab itu menyesatkan lebih sering daripada membantu — kandidat di tahap
offering bisa saja lamarannya masuk empat bulan lalu, sudah lewat dari 300
terbaru, lalu **hilang dari layar justru di tahap paling penting**. Tanpa error,
tanpa tanda apa pun.

Yang benar-benar tak terbatas adalah **kotak masuk**: email datang terus tanpa
ada yang menyentuhnya. Yang sudah masuk corong jumlahnya dibatasi keputusan
manusia, dan itu selalu kecil.

| Kueri | Isinya | Batas |
|---|---|---|
| 1 | seluruh lamaran, terbaru dulu | `BATAS_BARU` = **300** |
| 2 | yang cocok `SUDAH_MASUK_CORONG` | `BATAS_PROSES` = **1000**, jaring pengaman |

`SUDAH_MASUK_CORONG` sengaja **superset**, bukan terjemahan `tahapLamaran()` ke
SQL: punya sesi tes, **atau** punya tautan screening, **atau** statusnya bukan
`NEW`/`IGNORED`. Memuat lebih banyak dari perlu tidak berbahaya; memuat kurang
justru itu yang menghilangkan orang dari layar.

Cabang ketiga ditulis `notIn`, **bukan** daftar `in`. Bedanya baru terasa saat
ada nilai `ApplicationStatus` baru: dengan `notIn` ia otomatis ikut termuat, dan
yang terburuk cuma memuat berlebih. Dengan `in` ia diam-diam tidak ikut.

**Syaratnya dikunci `npm run cek:tahap`:** tab selain `BELUM_SCREENING` dan
`TIDAK_LOLOS` tidak boleh bisa dicapai lamaran tanpa sesi, tanpa tautan, dan
berstatus `NEW`/`IGNORED`. Kalau suatu hari ada tab baru yang melanggarnya,
orang di tab itu hilang begitu lamarannya lebih tua dari 300 terbaru. Pemeriksaan
itu yang menemukan bahwa `status = LINKED` tanpa relasi sesi jatuh ke
`DIKIRIM_TES` — bentuk yang tidak seharusnya ada di database, tapi tidak ada yang
memaksanya di sana.

##### `BATAS_BARU` dinaikkan 300 → 1000 (11 September 2026)

Kalimat "yang tertinggal tidak sedang menunggu tindakan" di atas **ternyata tidak
benar pada angka 300**, dan kekeliruannya terlihat di layar HRD: tab "Belum
screening" berbunyi **149** sementara lamaran berstatus `NEW` sebenarnya **198**.
Empat puluh sembilan tidak pernah termuat — dan justru merekalah antrean
screening, persis yang paling menunggu tindakan.

Sebabnya halus, dan tidak memunculkan error apa pun: lamaran yang ditarik dari
email membawa **tanggal suratnya sendiri**, bukan tanggal penarikannya. Menarik
tumpukan email lama berarti menambah baris yang langsung jatuh **di luar** "300
terbaru" — tabelnya bertambah untuk yang barunya, angka tabnya diam untuk yang
lamanya, dan HRD yang mengerjakan tab itu sampai habis mengira sudah selesai.

Disamakan dengan `BATAS_PROSES` yang sudah lama 1000 dan memakai `include` yang
sama, jadi ukuran itu memang sudah dianggap sanggup dipikul halaman ini. Keduanya
tetap ada dan tetap diumumkan kalau sampai kena — yang berubah cuma angkanya.

##### Penarikan email berjalan SAMPAI HABIS (11 September 2026)

Server tetap memproses **25 pesan per panggilan** — itu tuntutan Vercel paket
Hobby, dan `BATCH` di `src/lib/mailbox.ts` tidak disentuh. Yang berubah cuma
layarnya: tombol "Tarik email sekarang" sekarang **mengulang panggilannya sendiri
selama `masihAda` masih `true`**.

Sebelumnya satu penekanan = satu batch, dan layar cuma berkata "masih ada sisa —
tekan sekali lagi". Dengan tumpukan 700 email itu dua puluh delapan kali menekan
tombol yang sama, dan yang berhenti di tengah meninggalkan lamaran yang tidak
pernah ditarik siapa pun — tanpa satu layar pun yang menyebutkan berapa sisanya.

Polanya sama dengan tindakan massal di Progress rekrutmen, dan alasannya sama:
satu permintaan borongan akan melewati batas umur function, lalu yang terpotong
di tengah meninggalkan separuh pekerjaan tanpa ada yang tahu bagian mana.

Empat hal yang jangan diubah tanpa membaca ini:

- **`BATAS_PUTARAN` = 200 putaran (≈5.000 email), bukan batas email.** Ada
  batasnya sama sekali karena `masihAda` datang dari server: kalau suatu hari ia
  tidak pernah berubah jadi `false`, perulangan tanpa batas menghantam server
  terus-menerus dari tab yang ditinggalkan terbuka.
- **Ada tombol "Hentikan"**, dan ia berhenti di **sela dua putaran** — bukan
  memutus permintaan yang sedang berjalan. Yang diputus di tengah meninggalkan
  batch yang separuh tercatat sementara posisi terakhirnya belum tersimpan.
- **`router.refresh()` sekali di akhir**, bukan tiap putaran. Memuat ulang
  seluruh daftar dua puluh delapan kali membuat halamannya tersendat justru
  selagi orangnya menunggu.
- **Berhenti sebelum habis DIKATAKAN, dan sebabnya dibedakan** — dihentikan
  orangnya versus kena batas putaran. Keduanya menyisakan email yang belum
  ditarik, tapi yang kedua pertanda ada yang tidak beres.

Kalimat penutupnya sekarang menyebut **"mailbox sudah tertarik sampai habis"**
kalau memang habis. Tanpa itu, layar yang diam sesudah penarikan terbaca sama
saja dengan penarikan yang berhenti di tengah.

**Dua keadaan "belum termuat", dan jangan disatukan.** Yang biasa: email lama
yang belum disentuh, atau yang digugurkan di screening CV — abu, karena tidak ada
yang menunggu di sana. Yang genting: `prosesTerpotong`, artinya `BATAS_PROSES`
kena dan orang yang **sedang menunggu tindakan** bisa hilang — merah. Menyatukan
keduanya membuat yang genting terbaca seperti yang biasa.

Hal yang sama untuk **sesi tanpa lamaran**: link tes bisa dibuat langsung dari
halaman Kandidat, dan orang-orang itu tidak muncul di halaman ini sama sekali.
Jumlahnya disebut beserta tautan ke tempat mereka berada, karena tab yang
jumlahnya kurang dari kenyataan lebih menyesatkan daripada tab yang tidak ada.

#### Jumlah baris per tab: 20 · 50 · 100 (11 September 2026)

Permintaan HRD. Pemilihnya di atas tabel, **bawaannya 20**, dan tingginya
dibatasi ±20 baris lalu bergulir sendiri.

Bawaan 20 bukan angka asal: tabel yang membuka dengan dua ratus baris membuat
halaman ini berat dibuka setiap pagi, sementara yang dikerjakan orang hampir
selalu beberapa baris teratas.

Empat hal yang jangan diubah tanpa membaca ini:

- **Angkanya ukuran SATU MUATAN, bukan batas keras.** Tombol "Tampilkan N baris
  lagi" menambah satu muatan. Tanpa itu, tab "Belum screening" yang isinya 198
  baris tidak akan pernah terbaca sampai habis walau 100 dipilih — dan yang
  tertinggal tidak kelihatan dari mana pun. Itu kekeliruan yang sama persis
  dengan `BATAS_BARU` yang baru dibetulkan di atas, cuma satu lapis lebih dekat
  ke mata.
- **Jumlah yang ditampilkan DISEBUT apa adanya** — "Menampilkan 20 dari 198
  baris di tab ini". Batas yang tidak diumumkan terbaca sebagai "sudah semuanya".
  Tombol sisanya ditaruh **di luar** wadah yang bergulir, jadi ia tidak perlu
  dicari dengan menggulir sampai dasar.
- **`tampil` sekarang berarti "yang benar-benar digambar"**, dan seluruh layar
  sesudahnya memakainya — termasuk "Pilih semua yang ditampilkan" dan tindakan
  massalnya. Daftar utuhnya `tampilSemua`. Kalau centangannya memakai yang utuh,
  satu tekan bisa mengenai baris yang sedang tidak terlihat siapa pun, dan itu
  cara paling mudah mengirim surat ke orang yang tidak diniatkan. Mengganti
  jumlah baris juga **mengosongkan centangan**, alasan yang sama.
- **Pilihan 20/50/100 TIDAK direset saat pindah tab** — itu selera orangnya, dan
  mengembalikannya tiap pindah tab berarti ia memilih ulang belasan kali sehari.
  Yang direset cuma `kelipatan` (muatan tambahan), karena jumlah baris tab
  berikutnya tidak ada hubungannya dengan tab yang barusan.

Kepala kolomnya `sticky top-0 z-10`: tabel yang kehilangan kepala kolom di baris
ketujuh puluh berhenti bisa dibaca. `z-10` menahannya di atas isi baris — tanpa
itu keping CV dan lencana status tergambar menembus kepala kolom saat melintas.

Wadahnya memakai `max-h`, bukan `h`: tab yang isinya tiga baris tetap setinggi
tiga baris, tidak menyisakan kotak putih kosong di bawahnya.

**Menu tindakan tidak perlu disentuh.** Ia sudah `position: fixed` di luar tabel,
dan penutupnya mendengarkan `scroll` pada fase **capture** di `window` — jadi
menggulir di dalam wadah baru ini ikut menutupnya, sama seperti menggulir
halaman.

#### Penanda CV yang sudah dibuka (15 September 2026)

Permintaan HRD: "tadi saya buka CV siapa". Permintaan aslinya urutan
"terakhir dibuka"; yang dibangun **penanda "✓ dibuka 10.32" di kolom CV**, dan
urutan tabel **tidak** berubah. Baris yang melompat ke atas tiap kali CV-nya
dibuka membuat daftar bergeser selagi ditelusuri, dan urutan per tab sudah
ditetapkan server menurut keadaan (lihat "TIDAK ADA LAGI BATAS PEMUATAN").

Sempat ada **kotak "Baru saja Anda buka"** di atas tabel (10 CV terakhir); HRD
memilih penandanya saja di hari yang sama, dan kotaknya dibuang. Tabelnya sudah
menyimpan `dibuka_pada` per akun, jadi kalau kotak itu diminta lagi, yang perlu
ditambah cuma kueri dan tampilannya — tanpa migrasi.

Tabel `lamaran_dibuka` (migrasi `20260915120000_lamaran_dibuka`), aturannya
`src/lib/lamaran-dibuka.ts`. Empat hal yang jangan diubah tanpa membaca ini:

- **Satu baris per pasangan lamaran + akun**, di-`upsert` — bukan satu baris
  per klik. Yang ditanyakan cuma kapan terakhir kali.
- **Per AKUN**, bukan bersama. Dua HRD yang bekerja bersamaan tidak saling
  mengacaukan riwayatnya.
- **Dicatat route lampiran SETELAH berkasnya didapat dari mailbox.** CV yang
  gagal diambil bukan CV yang sudah dibaca. Akibatnya penanda baru muncul
  setelah halaman dimuat ulang, bukan seketika saat diklik.
- **Setiap fungsinya menelan kegagalan.** Fitur ini tambahan: kalau migrasinya
  belum jalan atau database tersendat, CV tetap terbuka dan halaman tetap
  tampil — hanya tanpa kotak dan penandanya.

Penanda menulis jam saja kalau hari ini ("✓ dibuka 10.32"), tanggal + jam kalau
lebih lama ("✓ dibuka 14 Sep 10.32"), dan hanya dibaca untuk baris di halaman
yang sedang tampil.

##### Urutan "terakhir dibuka" di tab Lolos CV (15 September 2026)

Permintaan HRD, dengan empat keputusannya: yang dihitung **klik CV saja**,
riwayat **akun yang masuk**, yang belum pernah dibuka **paling bawah**, dan
**tab Lolos CV dulu**. Pemilih "Urutkan: Bawaan / Terakhir dibuka dulu / Paling
lama dibuka dulu", di alamat sebagai `?dibuka=baru|lama`.

- **Diurutkan di server pada SELURUH daftar id tab, sebelum dipotong per
  halaman** (`urutkanMenurutDibuka()`). Diurutkan sesudahnya berarti yang
  terurut cuma satu halaman.
- **Yang belum dibuka tetap dalam urutan bawaannya** di bawah — `sort` stabil.
  Mereka bertuliskan "belum dibuka" hanya selagi urutan ini aktif.
- **`dibuka` tidak terbawa ke tab lain**, dan menggantinya kembali ke halaman
  satu serta mengosongkan centangan.
- Gagal membaca riwayat → urutannya jatuh ke bawaan, halaman tetap tampil.

Menambahkannya ke tab lain cukup melonggarkan syarat `tab === 'LOLOS_CV'` di
`page.tsx` dan `LamaranList.tsx` — **kecuali dua tab kotak masuk**, yang
dipotong SQL, bukan daftar id.

#### Jendela mengambang

"Catat lamaran" dan "Impor CSV Glints" kini terbuka sebagai jendela mengambang
(`src/app/hrd/_ui/Modal.tsx`), bukan panel yang mendorong tabel ke bawah. Esc
menutup, menekan latar gelap menutup, tapi menekan di dalam isinya tidak — kalau
tidak, satu geseran saat memilih teks akan membuang isian yang sedang diketik.

**Kartu putihnya disediakan `Modal` sendiri** (27 Agustus 2026), bukan oleh
isinya. Sebelumnya tiap pemakai menyusun kartunya masing-masing dan **lima di
antaranya lupa** — Tinjau jawaban, Tandai lolos CV, Kirim link tes, Buka kembali
sesi, dan Kirim form lewat email semuanya tergambar langsung di atas lapisan
gelap yang buram. Tulisannya nyaris tidak terbaca, dan tombol bergaris tepi
berhenti kelihatan seperti tombol. Tidak ada error yang muncul; yang
menemukannya HRD yang sedang memakainya. Yang punya kartu sendiri sudah
dilepaskan supaya tidak jadi kotak di dalam kotak.

**Jangan mengembalikan kartu putih ke isinya.** Bentuk yang ditulis ulang di
tiap pemakai cepat atau lambat ada satu yang tertinggal, dan yang tertinggal
itu tidak gagal — ia cuma tidak terbaca.

`tinggiTetap` mengunci tinggi kartunya setinggi layar dan menjadikannya kolom
flex, supaya isinya sendiri yang mengatur bagian mana yang bergulir. Dipakai
jendela yang kepala dan tombol keputusannya harus tetap terlihat; bawaannya
`false` karena jendela pendek yang dikunci tingginya menyisakan ruang kosong di
bawah tombolnya.

Yang **belum** ada: penanda "cadangan" di tahap screening CV. Cadangan sudah ada
untuk tahap screening WhatsApp (`hasilTinjauan = CADANGAN`) dan setelah tes
(`HiringDecision.RESERVE`), keduanya terbaca sebagai tab `CADANGAN`; yang belum
adalah menahan orang di tahap CV. Itu bagian A5, dan daftar alasannya masih
menunggu HRD.

#### Lolos CV → langsung INTERVIEW, tanpa psikotes (22 September 2026)

> **Tidak berlaku lagi sejak 20 Oktober 2026** — tombol "Jadwalkan interview" di tab Lolos CV DIBUANG; lowongan tanpa paket psikotes melewati tahap itu dengan sendirinya, dan kandidatnya dijadwalkan dari tab Interview ("Atur jadwal & kirim", `jadwalkanInterviewLangsung()` yang sama, kini hanya untuk yang tabnya memang Interview). Sesi tanpa tes yang sudah terbentuk tetap terbaca benar. Lihat "Inbox → Lolos CV
> (prescreening + SoW) → Psikotes (20 Oktober 2026)". Uraian di bawah adalah
> riwayat (22 September 2026); alasannya masih berguna.

Keputusan HRD: supaya akun Vercel paket gratis tidak ditangguhkan, aplikasi
dipakai untuk **pencatatan dulu** — psikotes lewat aplikasi ditahan, dan
kandidat Lolos CV dipindah langsung ke interview. Tombolnya **"Jadwalkan
interview"** di tab Lolos CV (tombol utama; "Kirim link tes" jadi sekunder).
Komponennya `src/app/hrd/_ui/InterviewLangsung.tsx`; jalan tulisnya
`jadwalkanInterviewLangsung()` di `lamaran-aksi.ts`, lewat `action:
'INTERVIEW_LANGSUNG'` pada route lamaran.

**Dikerjakan dengan SESI TANPA TES** (`createSesiTanpaTes()`), bukan kolom
jadwal di lamaran: jadwal, hasil interview, penawaran, dan masuk kerja semuanya
menempel pada `TestSession`/`HiringProgress`, jadi sesi tanpa attempt memakai
seluruh jalur yang sudah ada. `hiringDecision = INTERVIEW` ditulis langsung —
`setHiringDecision()` tetap menolak memutuskan sebelum ada tes yang selesai, dan
itu benar untuk sesi ber-tes.

Lima hal yang jangan diubah tanpa membaca ini:

- **"Tanpa tes" DIHITUNG dari attempt yang kosong**, tidak disimpan. `tahap.ts`
  melewati tahap tes teknis untuk sesi ini — tanpa itu lowongan yang punya ujian
  menyangkutkan orangnya di tab Tes teknis. `cek:tahap` menguncinya dari dua
  arah (sesi ber-tes tetap ke Tes teknis).
- **Email ke user = `position_users` AKTIF lowongan itu**, dipilih dari daftar
  (semua tercentang lebih dulu, keputusan HRD). User lowongan lain ditolak
  server. Emailnya disimpan sebagai `interviewGuests`, jadi ubah jadwal dan
  kirim ulang tahu penerimanya; suratnya surat internal yang sudah ada
  (`JADWAL_INTERVIEW_INTERNAL`), berbunyi "kandidat dikabari secara terpisah".
- **Email KANDIDAT hanya kalau dicentang.** `kirimUndanganInterview()` dan kirim
  ulang di Surat belum terkirim membaca aturan yang sama: sesi tanpa tes hanya
  mengirim ke kandidat kalau dulu memang pernah (ada baris `JADWAL_INTERVIEW`).
  Tanpa itu, mengubah jadwal diam-diam mengirim email ke kandidat yang tidak
  pernah memintanya.
- **Semua pemeriksaan SEBELUM sesinya dibuat** — sesi yang sudah terbentuk
  memindahkan orangnya ke tab Interview, dan jadwal yang ditolak sesudahnya
  meninggalkan orang di sana tanpa jadwal.
- **Nama dibaca dari lamaran** (`applicantName`) di surat, halaman sesi, dan
  pesan WA — kandidat ini tidak pernah mengisi formulir data diri.

##### Tindakan massal: PINDAH saja, tanpa jadwal (23 September 2026)

> **Tidak berlaku lagi sejak 20 Oktober 2026** — `PINDAH_INTERVIEW` dan `pindahKeInterview()` DIBUANG — perpindahannya sekarang otomatis. Lihat "Inbox → Lolos CV
> (prescreening + SoW) → Psikotes (20 Oktober 2026)". Uraian di bawah adalah
> riwayat (23 September 2026); alasannya masih berguna.

Tab Lolos CV punya tindakan massal **"Pindahkan ke Interview…"** —
`action: 'PINDAH_INTERVIEW'`, isinya `pindahKeInterview()`. Yang dikerjakan
cuma memindahkan orangnya: sesi tanpa tes, **tanpa tanggal, tanpa satu pun
surat**.

**Jadwal TIDAK boleh ditetapkan massal**, dan itu keputusan HRD: jadwal
interview berbeda tiap orang, jadi satu tanggal yang dikenakan ke dua belas
orang berarti dua belas undangan untuk jam yang sama. Jadwalnya diisi satu per
satu lewat "Atur jadwal & kirim" di tab Interview, dan di situlah emailnya
berangkat.

**User lowongan disimpan sebagai `interviewGuests` SAAT DIPINDAH**, walau belum
ada yang dikirim — tanpa itu HRD harus mengetik ulang alamat user di kotak tamu
saat menjadwalkan. Syarat masuknya sama dengan jalur berjadwal
(`siapkanPindahInterview()`, satu fungsi untuk keduanya): status Lolos CV,
belum punya sesi, dan sudah dipetakan ke lowongan.

##### WhatsApp ke kandidat lewat TEMPLATE HRD

> **20 Oktober 2026:** bagian ini tetap berlaku untuk **WA undangan interview**.
> Prescreening, link psikotes, dan kabar penolakan memakai pola baru — template
> default per lowongan yang boleh disunting sekali pakai atau disimpan (lihat
> "Jendela kirim & template per lowongan").
>
> Dua keputusan di bawah **TIDAK berlaku untuk ketiga jenis kiriman itu**, dan
> keduanya tetap berlaku penuh untuk WA undangan interview:
>
> | Keputusan | WA undangan interview | Prescreening · psikotes · penolakan |
> |---|---|---|
> | "Pratinjau di panel kirim TIDAK bisa disunting" (22 Sep) | berlaku | **tidak** — suntingan sekali pakai boleh, dan ia TERSIMPAN di `kiriman_kandidat`, jadi alasan "tidak tersimpan di mana pun" tidak berlaku di sana |
> | WhatsApp hanya untuk satu kandidat | berlaku (satu sesi per panel) | **tidak** — banyak kandidat = antrean |

`src/app/hrd/_ui/PanelWaInterview.tsx`, muncul sesudah jadwal tersimpan dan
lewat tombol **"Kirim WA undangan"** di tab Interview. Aturan templatenya
`src/lib/template-wa.ts` (murni, `cek:whatsapp`), disimpan di tabel
`wa_templates` (migrasi `20260922120000_template_wa`), disusun HRD di
**Template pesan → Undangan interview** (`TemplateWaManager.tsx`; sebelum H1 di
Dokumen & Form).

- **Jam 24 JAM di seluruh layar jadwal** (23 September 2026): kotak bawaan
  peramban (`type="time"`, bagian jam `datetime-local`) menampilkan AM/PM
  mengikuti bahasa PERANGKAT, bukan bahasa halaman — `PilihJam` menggantinya
  dengan dua dropdown. "01.00" yang dibaca siang membuat kandidat datang dua
  belas jam meleset, tanpa satu pun error.
- **Kandidat menerima "08.00 - Selesai"**, tanpa jam berakhir, tanpa perkiraan
  lama, dan **tanpa nama pewawancara** — di pesan WA maupun surat undangannya.
  Keduanya tetap ada di surat internal dan undangan kalender pewawancara.
  **Berkas kalender sendiri tidak lagi dikirim ke kandidat sama sekali** — satu
  acara kalender wajib punya jam berakhir, dan itu membantah "08.00 - Selesai"
  di badan suratnya. Kandidat juga dilepas dari daftar peserta acaranya: ia
  tidak menerima berkasnya, jadi jawaban "Ya/Tidak" darinya tidak akan pernah
  ada, dan nama yang tercantum tanpa bisa menjawab terbaca sebagai orang yang
  mengabaikan undangan.
  Penanda `{{durasi}}` dan `{{pewawancara}}` DIBUANG dari template; yang
  memakainya ditolak saat disimpan.
- **Pratinjau di panel kirim TIDAK bisa disunting.** Bunyi pesan memang perlu
  berganti-ganti supaya nomor tidak diblokir, tapi tempat mengubahnya pustaka
  template: suntingan sekali pakai tidak tersimpan di mana pun, jadi besok
  pesannya kembali seperti semula dan tidak ada yang tahu bunyi mana yang sudah
  dipakai.
- ~~**Tidak ada template yang terpilih lebih dulu**~~ — **dibatalkan Tahap H3
  (20 Oktober 2026, keputusan HRD):** satu variasi boleh ditandai **default**
  (`wa_templates.bawaan`, paling banyak satu per jenis, dijaga
  `jadikanBawaanTemplateWa()` dalam satu transaksi) dan terpilih lebih dulu di
  panel kirim; HRD masih bisa memilih variasi lain. Tanpa default, perilakunya
  seperti dulu: tombol WhatsApp mati sampai satu dipilih. **Tetap tidak ada
  pergiliran otomatis.**
- **Penanda tidak dikenal ditolak saat disimpan**, dan `{{tanggal}}` + `{{jam}}`
  WAJIB. Nilai kosong diganti kosong (tidak dikarang) dan disebut di pratinjau.
- **Jadwal untuk pesan dibaca dari baris sesi** (`GET …/wa-interview`), bukan
  dari isian layar.
- **Membuka WhatsApp dicatat sebagai "dibuka", bukan "terkirim"**, beserta
  JUDUL template yang dipakai (disalin, karena template boleh dihapus).
- **Tidak berversi**, beda dari naskah: pesan WA tidak tersimpan dan tidak ada
  persetujuan yang terikat pada bunyinya. Berangkat kosong — isinya ditulis HRD.

#### Memasukkan kandidat DI TAHAP TERTENTU (31 Agustus 2026)

Sebagian kandidat sudah diproses di **luar** aplikasi — datang dari rekomendasi,
CV-nya sudah dibaca, kadang sudah diwawancara awal — lalu perlu dimasukkan pada
tahap tempat dia sekarang, bukan diulang dari awal. Yang paling sering diminta
HRD: langsung ke **psikotes**, supaya tesnya dikerjakan lewat tautan dan dinilai
aplikasi alih-alih dihitung tangan.

Tempatnya tab **"Ketik manual"** pada jendela Input lamaran, kotak "Masuk di
tahap". Tiga pilihan, dan hanya tiga:

| Pilihan | Langkah yang dijalankan server |
|---|---|
| Belum screening | catat lamaran |
| Lolos CV | catat lamaran → tandai lolos CV |
| **Psikotes** | catat lamaran → tandai lolos CV → buat & kirim link tes |

**PILIHANNYA PERINTAH, BUKAN NILAI YANG DISIMPAN.** Ini yang paling penting di
seluruh bagian ini. Tahap di aplikasi ini **dihitung** dari jejak yang ada
(`tahapLamaran()`); kalau pilihan ini ikut tersimpan sebagai "tahap sekarang", ia
benar di hari pertama lalu menyimpang — kandidat mengerjakan tesnya, hasilnya
masuk, dan kolomnya masih berbunyi "Psikotes". Di layar orangnya tidak pindah ke
mana-mana, **tanpa satu pun error**. Jadi `TahapMasuk` hidup selama satu
permintaan saja, lalu tabnya dihitung seperti kandidat lain.

Ini juga **bukan menerobos pengaman apa pun**: pada alur sejak 29 Agustus 2026
tidak ada apa-apa antara "Lolos CV" dan "Psikotes" — form kandidat sudah pindah
ke belakang (ikut undangan interview) dan naskah sudah opsional. Yang dipotong
klik, bukan syarat.

##### Kenapa berhenti di PSIKOTES

Seluruh tahap sesudahnya menempel pada **sesi tes**: keputusan lolos, jadwal
interview, hasilnya, penawaran, tanggal masuk kerja. Untuk kandidat yang tidak
dites di sini sesi itu tidak ada, jadi menaruhnya di tahap interview menuntut
sesi tes bisa berdiri **tanpa tes sama sekali** — pekerjaan tersendiri yang
menyentuh fungsi paling banyak diuji di aplikasi ini. Keputusan HRD 31 Agustus
2026: kerjakan tiga dulu. Kalau nanti dibuka, pilihannya ditambah **di
`masuk-tahap.ts`**, bukan di daftar kedua.

##### Aturannya murni, dan diperiksa dua kali

`src/lib/masuk-tahap.ts`, tanpa database dan tanpa env, diuji
`npm run cek:masuk`. Dipakai layar **dan** server: yang di layar menunjukkan
masalahnya sebelum tombol ditekan, yang di server yang benar-benar menjaga —
panggilan langsung ke API tidak melewati tombol mana pun.

Empat hal yang dijaga di sana:

- **Lowongan WAJIB untuk tahap Psikotes**, karena paket tesnya dibaca dari sana.
  Kalau tidak dijaga, lamarannya sudah terbentuk lalu langkah ketiga gagal — dan
  yang tertinggal orang di tab Lolos CV beserta pesan gagal yang tidak menyebut
  bahwa sebabnya ada di layar sebelumnya. Untuk **Lolos CV** sengaja TIDAK wajib,
  disamakan dengan tombol "Tandai lolos CV" yang sudah ada: daftar lowongan belum
  tentu sudah dirinci HRD, dan dua layar dengan aturan berbeda untuk satu langkah
  yang sama pasti menyimpang.
- **Tanggal masuk proses WAJIB** untuk kedua tahap yang bukan titik awal
  (diminta HRD). Kalau dikosongkan, aplikasi memakai hari ini — dan seluruh
  riwayat orang yang sudah berminggu-minggu diproses di luar menumpuk di satu
  tanggal. Yang rusak sesudahnya bukan satu layar: penanda "diam N hari" dihitung
  dari sana, dan lama proses per lowongan jadi tidak bisa dibaca. Tanggal yang
  **tidak ada di kalender** dan tanggal **di masa depan** ditolak.
- **Email tetap wajib**, pada semua tahap (keputusan HRD 31 Agustus 2026). Untuk
  kandidat referensi yang cuma punya nomor WA ini penghalang nyata, tapi alamat
  palsu lebih buruk: surat penolakan nanti berangkat ke alamat yang tidak ada,
  atau ke orang lain yang kebetulan memilikinya.
- **Seluruh masalah dikembalikan sekaligus**, bukan yang pertama saja. Formulir
  ini punya banyak kotak, dan menyebut satu kesalahan per penekanan tombol
  berarti HRD menekannya empat kali untuk tahu apa saja yang kurang.

##### Penanda "diproses di luar aplikasi" WAJIB tersimpan

`catatanMasuk()` menyisipkan satu baris di atas catatan HRD:

```
Dimasukkan langsung di tahap Psikotes — tahap sebelumnya diproses di luar
aplikasi sejak 20 Agustus 2026.
```

Tanpa itu, kandidat yang masuk di tengah tampil **persis** seperti kandidat yang
melamar lewat email lalu discreening di aplikasi — padahal tidak ada satu pun
jejak screening, dan tanggal lamarannya ditetapkan orang. Pertanyaan "kok bisa
begitu?" pasti datang, dan tanpa baris ini tidak ada layar yang bisa
menjawabnya.

`BELUM_SCREENING` **tidak** diberi penanda: di sana tidak ada tahap yang
dilewati, dan penanda pada keadaan yang memang biasa membuat orang berhenti
membaca penanda.

##### Duplikat: "pakai lamaran yang sudah ada"

Kandidat jalur luar **sering sudah pernah melamar lewat email berbulan-bulan
lalu** — orang yang direkomendasikan seseorang biasanya sudah mencoba sendiri
lebih dulu. Karena itu peringatan duplikat yang sudah ada sekarang menawarkan
**dua** jalan keluar, dan yang pertama hampir selalu yang benar:

| Tombol | Akibatnya |
|---|---|
| **Pakai lamaran ini** (`pakaiLamaranId`) | langkah pertama dilewati; baris lama diteruskan ke tahap yang dipilih |
| Buat lamaran baru terpisah (`paksa`) | seperti sebelumnya |

Tanpa yang pertama, satu orang jadi **dua baris di dua tab berbeda**, dan
dua-duanya kelihatan benar.

Dua hal yang dijaga pada jalur "pakai yang sudah ada":

- **`receivedAt` TIDAK ditimpa.** Tanggal lamaran aslinya kejadian sungguhan;
  yang diketik HRD di jendela ini menerangkan kapan proses di luar aplikasi
  dimulai. Keduanya benar, dan yang kedua tempatnya di catatan.
- **Catatan lama TIDAK dihapus** — penandanya disisipkan di atasnya. Catatan itu
  bisa memuat hasil screening CV yang sudah ditulis orang.

##### Kegagalan langkah kedua/ketiga BUKAN error HTTP

Lamarannya sudah terbentuk, dan itu hasil yang harus dilaporkan sebagai
**berhasil-dengan-catatan**. Membatalkan semuanya karena SMTP sedang mati berarti
HRD mengetik ulang seluruh isian; melaporkannya sebagai gagal membuat dia
mengulang dari awal lalu menemukan dua baris untuk satu orang.

Karena itu response selalu membawa **`tahapTercapai`**, dan layar membaca ITU —
bukan tahap yang diminta. Bentuknya sama seperti formulir "Buka lowongan baru"
yang sudah berjalan begitu.

##### Link tes menahan layarnya sampai ditutup HRD

Kalau tahapnya Psikotes, layar sesudah berhasil **mengganti** formulirnya, bukan
muncul di atasnya. Sebabnya link tes: ia **hanya muncul sekali**, karena tanda
tangannya tidak pernah disimpan. Kalau formulirnya masih terpampang di bawah, HRD
yang langsung mengetik pelamar berikutnya akan mendorong link itu keluar layar —
dan satu-satunya jalan mendapatkannya kembali adalah menerbitkan link baru, yang
**mematikan** link yang barusan dibuat.

Pilihan **email atau WhatsApp** ada di sini juga, sama seperti tombol "Kirim link
tes" di tab Lolos CV, beserta peringatan yang sama: lewat WhatsApp aplikasi tidak
mengirim apa pun, jadi tidak ada catatan terkirim/gagal. Peringatannya ditulis
**sebelum** tombolnya ditekan, bukan setelah linknya terbit — yang ditukar adalah
catatan pengiriman, dan itu keputusan yang harus diambil lebih dulu.

Sesi yang kedaluwarsa tetap bisa **dibuka kembali** dari tab Psikotes tanpa
membuat link baru — layar ini menyebutkannya, supaya HRD tidak menerbitkan link
kedua untuk orang yang linknya cuma kehabisan waktu.

##### `lamaran-aksi.ts`: satu jalan tulis untuk dua pemanggil

`tandaiLolosCv()` dan `terbitkanLinkTes()` dipindahkan dari dalam `switch` pada
`api/hrd/lamaran/[id]/route.ts` ke **`src/lib/lamaran-aksi.ts`**. Sebabnya bukan
kerapian: kedua langkah itu sekarang punya dua pemanggil — tombol per baris di
Progress rekrutmen, dan formulir Input lamaran. Salinan kedua akan menyimpang
suatu hari, dan yang menyimpang di sini tidak memunculkan error: satu jalur
berhenti menuliskan `positionId` pada sesinya, atau berhenti mencatat di
`review_logs`, dan yang menemukannya orang yang membaca corong per lowongan
berbulan-bulan kemudian.

Tidak ada perubahan perilaku saat dipindahkan. Yang ditambahkan hanya
`AksiLamaranError` yang **membawa kode statusnya sendiri** — tanpa itu, "sudah
pernah dibuatkan link" yang dulu 409 ikut jatuh jadi 400, dan layar kehilangan
cara membedakan "ulangi setelah dibetulkan" dari "jangan diulang, orangnya sudah
punya". Yang kedua itu yang berbahaya: mengulanginya membuat sesi kedua untuk
satu orang.

**TIDAK ADA API BARU.** Ketiga langkahnya dijalankan
`POST /api/hrd/lamaran/manual` yang sudah ada, dengan kolom tambahan `tahap`,
`positionId`, `validForDays`, `kirimEmail`, dan `pakaiLamaranId`. Bawaan `tahap`
adalah `BELUM_SCREENING`, jadi pemanggil lama tidak berubah perilakunya.

### Interview & Lembar Kandidat (28 Oktober 2026)

Rencana, mockup, dan keputusan HRD T1–T11: `docs/mockup/interview-lembar-kandidat/`
(`RENCANA.md` — tabel keputusan di atasnya MENANG). Migrasi
`20261108090000_lembar_kandidat` (hanya menambah, RLS menyala) — **`db:deploy`
DAN `staging:migrasi` SEBELUM kodenya**: /u dan panel Kirim hasil membaca
kolom barunya.

- **Jendela Atur jadwal**: `Email · WhatsApp · Sudah dikabari di luar aplikasi`
  (`kabar: 'LUAR'`, `keteranganLuar` wajib, `formLewat`). "Tidak dikabari"
  dihapus HANYA di sini; menyimpan tanpa mengirim = tombol **Simpan jadwalnya
  saja** (`kabar: 'SIMPAN'`). `TIDAK` tetap diterima route untuk pemanggil lama.
  Halaman sesi tidak lagi punya formulir jadwal sendiri (`InterviewPanel`
  dibuang) — `JadwalSesiPanel` membuka jendela yang sama.
- **Formulir data diri SELALU ikut** (`siapkanFormulir()` di
  `undangan-interview.ts`): sudah diisi → link yang SAMA tetap ikut, kalimat
  surat tidak berubah, halaman kandidat "Jawaban sudah terkirim" (keputusan
  pemilik 27 November 2026 — email, WhatsApp, dan kirim ulang); belum diisi →
  tautan yang SAMA (disusun ulang, kedaluwarsa dimajukan). Tidak pernah lagi
  menerbitkan tautan baru yang mematikan tautan kandidat saat jadwal diubah.
- **WA undangan interview wajib `{{link_formulir}}`** (`{{batas_formulir}}`
  opsional) — template tanpa penanda itu DITOLAK saat disimpan dan di panel
  kirim (keputusan T10). Email tidak berubah: tautannya di `{{rincian}}`.
- **Lembar Kandidat = /u yang sudah ada.** Saat undangan interview terkirim,
  setiap user lowongan yang dicentang (penilai) mendapat tautan /u-nya
  (`siapkanLembarPenilai()`; kunci unik sesi × user yang sama dengan Kirim
  hasil). Penandanya `'INTERVIEW'` di `result_links.bagian` — `bagianIzin()`
  membuangnya, `gabungBagian()` menjaganya saat Kirim hasil menulis ulang izin.
  Hasil yang diizinkan "Terima hasil" ikut terbuka (T2). `berlaku_ikut_proses`:
  hidup selama lamaran berjalan, lalu 3 hari sesudah keluar — termasuk Cadangan
  (T7); dihitung (`tautanIkutProsesHidup()`, gerbang `tautanLembarHidup()` untuk
  halaman DAN route). Tautan lama tidak berubah.
- **Email internal**: tanpa email & No. HP kandidat; tautan Lembar milik
  penerimanya; kotak HRD tetap tautan dashboard; email ketikan bebas tanpa
  tautan (tidak punya baris user lowongan).
- **Tim HRD = penilai di setiap lowongan** (keputusan pemilik 27 November 2026):
  baris user lowongan BIASA bernama "Tim HRD", alamat = `SMTP_FROM_EMAIL`
  (kotak HRD), ikut interview, semua "terima hasil" mati — `src/lib/hrd-penilai.ts`.
  Dibuat saat lowongan dibuat (`POST /api/hrd/lowongan`); lowongan lama lewat
  `npm run isi:penilai-hrd` (rencana; `-- --tulis`). Karena penilai didahulukan di
  `blokTautan()`, surat internal ke kotak HRD berisi tautan Lembar tanpa login
  (satu surat, alamat kembar disatukan), dan Tim HRD terhitung "N dari M
  penilai". Baris yang sudah ada / dinonaktifkan tidak disentuh.
- **Penilaian** (`penilaian-interview.ts` murni, `lembar-kandidat.ts`): 4 pilihan
  = isian HRD + catatan, TANPA aspek & TANPA putaran (T1, T4). Satu per tautan;
  perubahan → `penilaian_interview_riwayat` → "penilaian berubah" sampai HRD
  "Tandai sudah dilihat". Penilai lain disaring SERVER sampai penilai itu
  mengirim (nama, jabatan, rekomendasi, catatan; hasil akhir HRD tidak, T3).
  Dikunci oleh hasil akhir HRD (Lolos/Tidak lolos/Tidak hadir); "Perlu
  interview lanjutan" tidak mengunci. Route tanpa login `POST /api/u/[token]/penilaian`.
- **HRD**: label baris "formulir belum diisi/diisi" (T5), "N dari M penilai
  mengisi", "penilaian berubah"; tab Penilaian interview di Tinjau hasil
  (`PanelPenilaian`); "Cabut link" per orang di Kirim hasil
  (`cabutTautanHasil()`, penilaian tetap tersimpan). Tanpa email pengingat (T6).
- Dikunci `cek:hasil-user`, `cek:whatsapp`; `cek:lowongan` memindai `api/u` &
  `lembar-kandidat.ts`.

### Dua HRD di tab Interview (6 November 2026, keputusan pemilik)

Ditemukan uji E2E: dua "Pindahkan ke Offering" bersamaan sama-sama dijawab berhasil, jadi
HRD kedua tidak pernah tahu. Sekarang yang kedua menerima 409 "Kandidat ini sudah dipindahkan
oleh {nama} pukul {jam} — sekarang di tab …" (`kalimatSudahDiputuskan()`, murni, `cek:tahap`;
pembacanya `pesanSudahDiputuskan()` dari baris riwayat terakhir), tanpa efek ganda.

- **Diperiksa DI BAWAH kunci baris lamaran**: `pindahKeOffering()` lewat `syarat` pada
  `setHasilInterview()`/`tulisProgress()`, `aturTidakHadir()` di transaksinya sendiri. Pemeriksaan
  sebelum transaksi tidak menjaga apa pun untuk dua tombol bersamaan.
- **Cadangkan, Mengundurkan diri, Tidak lolos membawa `dariTab`** dari layar, karena aksi itu
  sah di tab mana pun: tanpa tahu HRD-nya sedang melihat Interview, server tidak bisa membedakan
  "memutuskan" dari "menimpa". Hanya `INTERVIEW` yang dibandingkan; diperiksa di muka (kalimat
  yang rapi) dan di bawah kunci (`jagaDariTab`).

**Tandai tidak hadir: jendela Tinjau hasil tetap terbuka**; lencana & tombol berganti di tempat
(`tandaLokal` di kaki jendela, karena baris dari server bisa keluar dari chip yang sedang dibuka).

### Pemberitahuan "versi baru tersedia" (26 Oktober 2026)

Setiap deployment baru, halaman yang masih terbuka memakai kode lama. Banner
amber "Versi baru aplikasi sudah tersedia. Simpan pekerjaan Anda, lalu muat
ulang halaman." + **Muat ulang** / **Tutup** memberi tahu orangnya. **Tidak
pernah memuat ulang sendiri.**

| Bagian | Berkas |
|---|---|
| aturan murni (pembanding, jadwal) | `src/lib/pembaruan.ts`, `npm run cek:pembaruan` |
| versi deployment aktif | `GET /api/versi` — `force-static`: ditulis saat build, dilayani CDN, **tanpa function** |
| banner | `src/app/_ui/BannerVersi.tsx` (klien) + `PemberitahuanVersi.tsx` (pemasang server) |

- **Versi = SHA commit Vercel.** Versi halaman dari
  `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` (ditanam saat build), cadangannya
  `VERCEL_GIT_COMMIT_SHA` yang dibaca server saat halaman digambar. Salah satu
  kosong (laptop, staging) = mati diam-diam. Arah salahnya selalu diam.
- **Memeriksa** saat tab kembali terlihat/difokuskan dan lewat detak 1 menit,
  tapi **paling sering sekali per menit** (`bolehPeriksa()`; dulu 5 menit, diturunkan
  23 November 2026 karena bersama build Vercel banner baru muncul ±15 menit sesudah push); tab tersembunyi
  tidak memeriksa; gagal jaringan diam dan dicoba di jadwal berikutnya.
  Permintaannya `?_=<jam>` + `cache: 'no-store'` — query diabaikan berkas statis.
- **Tempatnya**: layout HRD (di bawah bilah atas, tidak menempel), `/t`
  pembuka, profil, petunjuk tes (`NOT_STARTED`), selesai; `/s` (kalimat
  "simpan dulu isian"); `/u`. **TIDAK di runner selama attempt berjalan** —
  dipasang di cabang `StartPanel` saja, jadi runner tidak memanggil
  `/api/versi` sama sekali. Route API kandidat tidak berubah, jadi bundel lama
  yang sedang mengerjakan tes tetap menyimpan & mengirim jawaban.
- **Tutup** menyembunyikan sampai pemeriksaan berikutnya; muncul lagi selama
  versinya masih beda.
- Uji: `uji/psikotes/09-versi-baru.spec.ts` ke dev:staging yang dijalankan
  dengan dua versi lewat env SEMENTARA (cara di kepala berkasnya).

## Jebakan yang sudah ditemukan

- **`DATABASE_URL` wajib berakhiran `?pgbouncer=true`** (transaction pooler
  Supabase, port 6543). Tanpa itu Prisma gagal dengan *prepared statement already
  exists*. `DIRECT_URL` (session pooler, port 5432) hanya dipakai `prisma
  migrate`, tidak pernah oleh aplikasi yang berjalan — karena itu sengaja tidak
  divalidasi di `src/lib/env.ts`.
- **`Candidate.email` belum unik** (hanya `@@index`). Pencocokan kandidat
  berdasarkan email bisa menghasilkan duplikat.
- **`APP_BASE_URL` yang salah** membuat link kandidat menunjuk alamat yang tidak
  bisa dibuka, dan baru ketahuan setelah kandidat komplain. Panel pembuat link
  membandingkannya dengan alamat yang sedang dibuka HRD.
- **Skor DISC/Belbin/PAPI bersifat ipsatif** — bermakna relatif antar dimensi
  pada orang yang sama, bukan perbandingan antar kandidat. Jangan menambahkan
  perbandingan antar kandidat berdasarkan skor mentah tanpa membicarakannya
  dulu. **IQ CFIT satu-satunya pengecualian**: ia berasal dari tabel konversi dan
  memang dibuat untuk dibandingkan antar orang. Kalimat "skor test ini ipsatif"
  di layar mana pun harus menyebut pengecualian itu — menyamakan keduanya membuat
  yang satu berhenti dipakai semestinya dan yang lain dipakai untuk hal yang
  tidak bisa ditanggungnya.
- **Objek `select` Prisma yang ditulis sebagai VARIABEL tidak diperiksa
  TypeScript.** Pemeriksaan kolom berlebih hanya berlaku untuk objek yang
  ditulis langsung di tempat pemanggilan. Akibatnya kolom yang sudah dihapus
  dari skema tetap lolos `npm run typecheck`, `next build`, dan seluruh
  `cek:*` — lalu gagal saat halamannya dibuka **kandidat**, sebagai layar putih
  tanpa keterangan. Terjadi pada kolom `jenis` (27 Agustus 2026): halaman
  `/s/[token]` dan jendela Tinjau jawaban sama-sama mati sejak 24 Agustus tanpa
  ada yang tahu. **Tulis `satisfies Prisma.XxxSelect` pada setiap objek select
  yang berdiri sendiri** — itu yang menangkapnya.
- **`.env` HANYA dibaca dari akar repo.** `src/.env` diabaikan sepenuhnya —
  Next.js tidak melihatnya, dan `scripts/cek-mail.ts` membacanya dari
  `process.cwd()`. Yang terjadi kalau keliru: kredensial lama tetap dipakai, dan
  kegagalannya muncul sebagai "Command failed" dari server mail — bukan sebagai
  berkas yang tidak ditemukan. Terjadi 27 Agustus 2026.

  Dulu ini jebakan yang mudah kena, karena `CLAUDE.md` beserta sebelas berkas
  konfigurasi lain memang digandakan ke `src/` — jadi wajar mengira `.env` juga.
  **Kedua belas duplikat itu dibuang 16 September 2026**; yang tinggal di `src/`
  cuma kode aplikasinya (`app/`, `lib/`, `middleware.ts`). Salinannya sempat
  membeku di 21 Agustus tanpa satu pun tanda — `src/package.json` kehilangan 22
  skrip, dan `src/next.config.mjs` kehilangan `outputFileTracingIncludes` yang
  menjaga gambar soal CFIT tetap terbit. **Jangan menggandakannya lagi**:
  berkas yang tidak dibaca apa pun tapi terbaca seperti sumber kebenaran adalah
  bentuk jebakan yang sama.
- **SMTP lambat: batas waktu & SATU percobaan ulang sebelum DATA** (22 Oktober
  2026, temuan uji F1/F2). Login ke `mail.infarm.co.id` terukur 0,3–15,4 dtk,
  sementara `connectionTimeout` lama 15 dtk. Sekarang `BATAS_SMTP`
  (`src/lib/smtp-ulang.ts`): sambungan 20 dtk, salam 15 dtk, soket 20 dtk, total
  per surat 45 dtk; route pengirim surat ber-`maxDuration = 60`.
  Pengiriman SMTP sungguhan lewat `kirimLewatSmtp()` (`MailComposer` +
  `SMTPConnection`, modul publik nodemailer), bukan `sendMail()` — nodemailer
  menandai SEMUA timeout soket sebagai `CONN`, termasuk yang terjadi sesudah
  DATA, jadi fasenya (SAMBUNG / LOGIN / KIRIM) dicatat sendiri. **Diulang sekali
  hanya di fase SAMBUNG/LOGIN, kode sementara, terpakai ≤ 20 dtk**
  (`bolehUlangSmtp()`, `cek:surat`); fase KIRIM tidak pernah diulang — tidak ada
  surat dobel. Mode ditahan tetap `jsonTransport`. Batasan yang tersisa: route
  yang mengirim beberapa surat dalam SATU permintaan (kirim-hasil sampai 20 user,
  jadwal internal per tamu) masih bisa melewati 60 dtk kalau SMTP lambat.
- **Jangan memakai `prisma` global di dalam transaksi** (7 Desember 2026). Transaksi memegang satu
  sambungan; `prisma` di dalamnya meminta sambungan kedua. Vercel hanya ±3 sambungan per server, jadi
  tiga permintaan massal bersamaan saling menunggu 10 detik lalu "Server sedang sibuk" — di laptop tidak
  pernah terlihat. Oper `tx`; `npm run cek:transaksi` menguncinya. Ulangi gejalanya dengan
  `&connection_limit=3` di DATABASE_URL staging.
- **Batas kirim hosting: 2.400/hari, 200/jam, dan MAKSIMAL 20 PENERIMA PER
  PESAN** (cPanel Cloud Standard, dijawab pemegang akun 16 September 2026).
  Jatahnya **gabungan SMTP + PHP dan bukan per mailbox**, jadi sistem Infarm lain
  di hosting yang sama ikut memakannya.

  Dua yang pertama lega — puncak 100 undangan sekali jalan memakai separuh jatah
  satu jam. **Yang jadi jebakan yang ketiga:** seluruh surat aplikasi ini
  sekarang dikirim satu pesan satu penerima, jadi batas itu tidak pernah
  tersentuh dan mudah dikira tidak ada. Begitu suatu hari ada yang menaruh
  beberapa tujuan di satu pesan — misalnya seluruh user lowongan di `Cc` pada
  surat hasil — ia berjalan mulus selama daftarnya pendek, lalu **ditolak server
  begitu lowongannya punya 21 user**. Yang kena justru lowongan yang paling
  ramai, dan kegagalannya tidak muncul saat kodenya ditulis.

  Surat internal jadwal interview DULU satu pesan untuk seluruh tamu (sampai 30
  user + HRD); sejak H7c (temuan P12) ia juga satu pesan per tamu, dicatat per
  penerima (`JADWAL_INTERVIEW_INTERNAL:<sesi>:<email>`), dengan `.ics` yang sama.

  **Tetap satu pesan satu penerima.** Kalau suatu saat memang perlu banyak
  tujuan dalam satu pesan, pecah per 20 — jangan mengandalkan daftarnya pendek.

  Keterkiriman sendiri sudah aman: SPF, DKIM, **dan DMARC ketiganya diuji PASS**
  oleh Gmail (DMARC dipasang 16 September 2026). Rinciannya di
  `docs/rencana-pengembangan.md` B1.
- **Prisma Client memuat `.env` dari LETAK ASLINYA, bukan dari folder kerja**
  (23 Oktober 2026). Client yang ter-generate menyimpan `schemaEnvPath:
  "../../../.env"` relatif terhadap `node_modules/.prisma/client`. Salinan kode
  yang `node_modules`-nya junction/symlink ke repo ini (git worktree untuk
  membandingkan kode lama) diam-diam mendapat kunci `.env` PRODUKSI yang belum
  diisi — `SUPABASE_URL` server staging di worktree terisi produksi, dan
  `periksaLingkungan()` menolaknya saat boot. `_staging-env` kini mengosongkan
  kunci dari SEMUA `.env` yang akan dimuat Prisma (`berkasEnvYangDimuat()`),
  bukan hanya `.env` di folder kerja. Di luar `_staging-env`, setiap skrip yang
  mengimpor Prisma memang membaca `.env` repo = produksi.
- **`next build` MEMATIKAN `npm run dev` yang sedang berjalan.** Keduanya memakai
  `.next/` yang sama: build menimpa isinya, lalu server dev yang masih hidup
  kehilangan potongan yang sudah dimuatnya dan **setiap halaman jadi 500**
  (`Cannot find module './vendor-chunks/….js'`). Ia **tidak pulih sendiri** —
  dev harus dijalankan ulang. Yang menyesatkan: 500-nya terlihat persis seperti
  kerusakan aplikasi, jadi mudah dikira temuan uji. Kalau perlu memeriksa
  keduanya, hentikan dev dulu, atau jalankan build setelah pengujian selesai.
- **Build Vercel dilewati kalau yang berubah hanya `docs/`, `*.md`, atau
  `uji/`** (23 Oktober 2026) — `ignoreCommand` di `vercel.json` memanggil
  `scripts/vercel-ignore.sh`. Pembandingnya **deployment sukses terakhir**
  (`VERCEL_GIT_PREVIOUS_SHA`), **bukan `HEAD^`**: satu push bisa membawa banyak
  commit, dan kalau yang terakhir cuma `.md`, membandingkan `HEAD^` melewatkan
  seluruh perubahan kode di bawahnya. Variabel kosong, commit pembanding tidak
  ada di clone dangkal Vercel, atau git galat = **BUILD** — arah salahnya
  selalu ke build. Satu akibat: `uji/**/*.ts` ikut diperiksa tipe oleh
  `next build`, jadi galat tipe di `uji/` baru muncul pada build berikutnya
  yang memang jalan. Uji lokal:
  `VERCEL_GIT_PREVIOUS_SHA=<sha> bash scripts/vercel-ignore.sh; echo $?`
  (0 = lewati, 1 = build). Berkas yang DIBACA aplikasi saat berjalan jangan
  ditaruh di salah satu jalur yang dikecualikan.

  **Hanya `main` yang di-build** (23 Oktober 2026, keputusan user): `staging`
  dan branch kerja yang di-push (mis. `ui-m4`) dilewati, karena setiap build =
  satu deployment yang disimpan. Staging diuji di laptop lewat
  `npm run dev:staging`; Preview `infarm-rekrutmen-staging.vercel.app` berhenti
  mengikuti push. Butuh Preview untuk satu branch → tambahkan namanya di
  `scripts/vercel-ignore.sh`. Uji lokal:
  `VERCEL_GIT_COMMIT_REF=staging bash scripts/vercel-ignore.sh; echo $?` (0).
- **Function CFIT menyeret seluruh folder proyek** (ditemukan 23 Oktober 2026).
  `cfit-gambar.ts` membaca `join(process.cwd(), …)` dengan nama yang dirangkai
  saat berjalan; pelacak berkas Next tidak bisa menebaknya lalu mengemas SEMUA
  isi proyek — `docs/`, `src/`, `scripts/`, dan `.next/cache` yang dipulihkan
  Vercel sebelum build — ke halaman Bank soal CFIT, Psikotes, dan route gambar
  & kunci CFIT. Build lokal dengan cache: ±270–299 MB per function itu (yang
  lain ±0,2–3 MB). Ditutup `outputFileTracingExcludes` di `next.config.mjs`;
  yang dibaca saat berjalan sudah disebut di `outputFileTracingIncludes`.
  Tiga hal yang jangan diubah tanpa membaca ini:
  - **Kuncinya `'**'`, bukan `'*'`** — kunci dicocokkan dengan alamat route, dan
    `'*'` tidak melewati garis miring (sempat dipasang dan tidak berakibat apa pun).
  - **Di Windows pengecualian ini TIDAK berjalan** (Next 14.2.35 menyusun
    polanya dengan `path.join`, jadi bergaris miring terbalik dan tidak pernah
    cocok). Build lokal di laptop tetap terlihat besar; yang menentukan build
    Linux di Vercel. Periksa hasilnya di tab **Resources** deployment, bukan
    dari `.next/` laptop.
  - **Jangan menambahkan `prisma/data/**`, `.next/server/**`, atau
    `node_modules/**` ke daftar itu** — norma, tafsir, gambar CFIT, dan kode
    function sendiri dibaca saat berjalan.
  Akar masalahnya hilang di "Deploy 2" Tahap H6 (cadangan berkas repo dibuang).
- **`netstat` di laptop ini kadang hanya mengembalikan sebagian tabel** (6 November
  2026): isinya berubah-ubah antar panggilan, jadi pengaman skrip staging
  (`uji/audit/_pengaman.ts`, `alamatDengar()`) kadang berhenti dengan "Tidak ada
  server yang mendengarkan port …" padahal servernya hidup. **Pengaman tidak
  dilonggarkan** (keputusan pemilik): jalankan ulang skripnya — selama pengaman
  berhenti, belum ada yang ditulis. Periksa servernya dengan `curl`, bukan `netstat`.
- Repo ini dikerjakan di Windows; `.gitattributes` menormalkan akhir baris.

## Dokumen lain

- `README.md` — status modul, alur perhitungan tiap tes, format berkas data,
  asumsi yang masih menunggu konfirmasi HRD, dan daftar "Belum dikerjakan".
  **Baca ini sebelum menyentuh apa pun yang berhubungan dengan psikometri.**
- `docs/README.md` — peta seluruh dokumen di `docs/`, termasuk subfolder
  `mockup/` dan `rencana/`. Mulai dari sini kalau tidak yakin harus membaca yang
  mana.
- `docs/rencana-pengembangan.md` — semua yang **belum dibangun**, beserta
  urutannya: alur rekrutmen ujung ke ujung (form screening WhatsApp, perjanjian
  awal, sub-tab lamaran), rekrutmen massal ±100 undangan, perbaikan keadaan
  sekarang, dan kekurangan undangan kalender. **Memuat keputusan HRD beserta
  alasannya** — baca sebelum mengubah alur lamaran → link → tes.
- `docs/acuan-teknis.md` — yang **sudah berjalan**: jalur masuk lamaran (email,
  ketik manual, CSV Glints), hasil pemeriksaan keamanan, hal yang tidak bisa
  diperbaiki lewat kode, catatan koreksi kunci faktor PAPI, dan cara memasang
  logo.
- `docs/uji-manual.md` — daftar uji tangan; bagian atasnya memetakan mana yang
  sudah otomatis lewat `npm run uji:alur`.
- `docs/keputusan-alur-ui-2026-10.md` — keputusan HRD alur & tampilan Oktober
  2026 (bagian 1–10, termasuk 9a halaman penunjang, 9b, 9c keputusan K1–K6).
  **Menang atas berkas ini kalau berselisih.**
- `docs/perubahan-untuk-hrd-2026-10.md` — perubahan sejak aplikasi dipakai
  (22 Oktober 2026), dalam bahasa sehari-hari, siap diteruskan ke HRD.
- `docs/rencana/` — paket rencana Oktober 2026: `daftar-audit.md` (butir ber-ID
  — X1–X12, T1–T6, RA/RB, H1–H7b, P1–P4), dan prompt pembangunan tiap tahap
  (`prompt-claude-code.md`, `prompt-halaman-penunjang.md`, `prompt-audit.md`,
  `prompt-pasca-launch.md`).
- `docs/audit-rencana-2026-10-22.md` — audit seluruh rencana atas `main` @
  `0a49831`: status tiap butir, 10 temuan terpenting (1–10), sambungan baru
  N1–N5, dan usulan perbaikan. Potret 22 Oktober pagi — yang sudah ditutup F1–F2
  tercatat di `docs/peta-dampak.md`, bukan di laporan itu.
- `docs/peta-dampak.md` — "kalau X berubah, apa yang ikut terbaca, dan di mana
  dijaga", plus audit izin route dan audit penyegaran Progress rekrutmen
  (Tahap H7a, 21 Oktober 2026). **Wajib dibaca sebelum menambah fitur, dan
  diperbarui sesudahnya.** Berangkat sebagai laporan temuan H7a; H7b–H7e dan
  F1–F2 menutup sebagian besarnya (baris bertanda **selesai**), dan daftar yang
  MASIH terbuka ada di bagian "Keadaan sekarang" di kepalanya — bacalah itu,
  bukan ringkasan launch di bawahnya. `npm run cek:konsistensi` memeriksa
  sebagian barisnya terhadap data sungguhan — skripnya menolak setiap
  penulisan di lapisan client Prisma, dan membatalkan diri kalau peran
  koneksinya akan membaca tabel kosong karena RLS.
- `prisma/schema.prisma` — skema beserta catatan desain per model.

### Nama tahap: daftar audit ↔ repo

`docs/rencana/daftar-audit.md` dan laporan audit memakai nama yang berbeda dari
commit dan dokumen repo untuk tahap yang SAMA:

| Daftar audit | Di repo (commit, CLAUDE.md, peta-dampak) | Isinya |
|---|---|---|
| H7b | staging & uji alur — `0cebab1` (tanpa label H7b) | database staging terpisah + `npm run uji:alur` |
| P1 | **H7b** (`737abaf`…`45064a4`, "H7b-1…7") | tujuh temuan H7a pertama |
| P2 | **H7c** | dua HRD, link baru belum dikirim, P10–P12 |
| P3 | **H7d** | route kandidat, simulasi 24 jam |
| P4 | **H7e** | alamat lama → 308 |
| — | **F1**, **F2** (22 Oktober 2026) | perbaikan dari audit: temuan 1, 2, 3, 5, 9, 10 (F1), keputusan K1–K6 (F2) |

**"P1…P17" di `docs/peta-dampak.md` adalah KODE TEMUAN**, bukan paket — "P2
selesai" di sana berarti temuan P2 (kandidat WA dikirimi `/s/`), bukan paket P2.
Begitu pula I1…, S1…, N1–N5. Nomor 1–10 tanpa huruf = "10 temuan terpenting" di
laporan audit.

Tanggal judul bagian H2–H6 di berkas ini = tanggal commit (H2–H4 20 Oktober,
H5–H6 21 Oktober 2026), bukan tanggal folder migrasinya.


## Sesi akhir — 24 Oktober 2026 (branch `ui-akhir`)

Keputusan K-A…K-M dan rincian serah terima: `docs/serah-terima-akhir.md`.
Migrasi `20261104090000_formulir_berlangkah` (hanya menambah) — **`npm run
db:deploy` DAN `npm run staging:migrasi` SEBELUM deploy**, bersama
`20261103090000_dokumen_penyunting` yang juga belum terpasang di produksi.

### Gerbang tahap G1–G5, I14, P15

- **`src/lib/jejak-keluar.ts`** — keputusan atas SESI (DECIDE REJECTED/RESERVE,
  CANCEL, `setHiringDecision()`) ikut mencatat `tahap_keluar`/`tahap_cadangan`
  lamaran dari tab SEBELUM aksi (`riwayat.sebelum`). Hanya lamaran LINKED; yang
  sudah TIDAK_LOLOS/MENGUNDURKAN_DIRI tidak disentuh. RESERVE **tidak** mengubah
  status lamaran (lencana "dicadangkan di …" kini juga untuk yang bukan ON_HOLD).
- **Route `screening/jawaban/[id]` menolak TIDAK_LOLOS (409)** — Tidak lolos
  hanya lewat `JendelaTidakLolos`. Pemanggil POST di layar cuma `TinjauJawaban`,
  dan tombolnya membuka jendela itu. Satu keputusan per tautan (`satuKeputusan`).
- **`terbitkanTautan()` memeriksa TAB**: UJIAN hanya dari Tes teknis,
  PRESCREENING hanya dari Lolos CV. `halanganLolosCv()` (`masuk-tahap.ts`)
  menolak "Pakai lamaran ini" / Lolos CV dari tab yang sudah lewat.
- **I14**: jawaban yang isinya sama dengan yang tersimpan dijawab `ok` TANPA
  menulis — `answeredAt` tidak maju, lama pengerjaan v3 tidak bergeser.
- **P15**: Rincian lowongan menegaskan sebelum menyimpan pemetaan yang
  memindahkan kandidat Lolos CV tanpa jejak (`lolosCvTanpaJejak()`).

### M1b — formulir data diri berlangkah, kelompok berulang, Nomor WhatsApp

- **Berlangkah per judul bagian** (`langkahForm()`), **simpan sementara**
  (`SIMPAN_SEMENTARA` → `isian_sementara`, `langkah_terakhir`) — kandidat yang
  menutup halaman melanjutkan dari langkah terakhir. Dikosongkan saat dikirim.
- **Kelompok berulang**: judul bagian bertanda `berulang` (+ `maks_baris`,
  bawaan 5, batas 20) — jawaban jadi `baris` per kelompok, diperiksa
  `periksaIsianKandidat()` yang sama. Hanya peran FORM.
- **Nomor WhatsApp = isian baku ke-5 untuk FORM** (`isianBakuUntuk(peran)`),
  terisi `nomorKandidat()`. Koreksi kandidat disimpan `telepon_diisi` dan
  DITANDAI di Tinjau ("kandidat mengoreksi nomor"); **tidak** mengubah data
  otomatis — "Pakai nomor ini…" membuka "Ubah data" berisi usulannya (K-K).
  Nomor di profil psikotes yang berbeda hanya disebut di lencana.
- Nomor soal di `/s/` untuk prescreening & tes teknis (K-M).

### M3b — hasil Kraepelin & cetak gabungan

- 9 pola (`src/lib/kraepelin-pola.ts`, rentang DIBACA dari teks pola, satu
  pencocok untuk kartu, `periksaTafsir()`, dan `cek:hasil`) tampil **HRD saja**,
  terlipat, pola kandidat ditandai (K-A). Rentangnya tidak bisa disunting;
  sebutan, interpretasi, pengantar, dan 4 hal bisa (Tafsir Kraepelin).
- **4 hal yang dihindari tampil di HRD DAN `/u`** (K-B). **Pengecualian yang
  disengaja**: ia ikut tampil di tautan `/u` yang SUDAH terkirim (dibaca dari
  tafsir saat tampil), karena seluruh tautan `/u` produksi saat ini kiriman uji.
  Salinan beku `hasil_terkirim` TIDAK diubah.
- Cetak gabungan `/hrd/sessions/[id]/hasil` = `ProfilHasil` per tes, kop berulang
  (nama · lowongan · Rahasia), satu tes per halaman, semua lipatan terbuka
  (`BukaSemuaLipatan`).

### M2b — halaman Kandidat

- **Jam kerja & libur = BERKAS** `prisma/data/kalender-kerja.json` (ditulis
  tangan, bersumber SKB; K-C/K-D **belum dikonfirmasi HRD**), dibaca
  `src/lib/kalender-kerja.ts` (murni). Tahun tanpa daftar libur disebut di layar.
- **`src/lib/durasi-tahap.ts`** (murni, `cek:durasi`): 17 bagian, selang dari
  `riwayat_tahap` (Cadangan dipotong, jadwal pakai yang terakhir), median/P90,
  minimal 5 data. Waktu HRD dalam **hari kerja** (8 jam — sejak 2 Desember 2026:
  Senin–Jumat 08.00–17.00 WIB, istirahat 12.00–13.00 tidak dihitung, libur dari
  `kalender-kerja.json`; Laporan lama proses & Excel-nya ditulis "… jam kerja"), waktu kandidat/jadwal
  dalam jam/hari kalender. `riwayat:isi-awal` memakai definisi yang sama.
- **`src/lib/data-uji.ts`** — satu pengenal data uji; `hrd@infarm.co.id` BUKAN
  data uji (K-F). Data uji dibuang dari Waktu & Keluar, tetap ikut Perlu
  tindakan/Posisi supaya sama dengan chip Progress rekrutmen.
- "Keluar dari proses" menulis **"tahap tidak tercatat"** untuk lamaran lama
  tanpa `tahap_keluar` (±1.930 dari 1.937 Tidak lolos di produksi) — itu benar,
  bukan galat.

### Pengaman skrip produksi (putaran 8)

`tolakTulisProduksi()` kini: ke produksi wajib **mengetik ref proyek** di
terminal, atau `--produksi=<ref>` tanpa terminal interaktif; `--periksa` hanya
diterima skrip yang memang mendukungnya (`dukungPeriksa`, daftar
`DUKUNG_PERIKSA` di `prisma/_sasaran-db.ts`) — dulu `--periksa` pada skrip
lain diam-diam MENULIS. `set-password`, `posisi:rapikan`,
`bekukan:hasil-terkirim`, `cfit:pindah-gambar` kini berpengaman.
`npm run cek:pengaman-skrip` memindai setiap skrip yang menulis.
