# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

## Potret 22 Oktober 2026 — baca ini dulu

Bagian di bawah judul ini **USANG** (potret 20 Oktober) dan belum ditulis ulang.
Keadaan sekarang, singkatnya:

- **Aplikasi dipakai HRD dengan data pelamar sungguhan sejak 22 Oktober 2026.**
  Menu & alurnya mengikuti `keputusan-alur-ui-2026-10.md`: halaman penunjang
  H1–H6, penjaga H7b–H7e, dan perbaikan audit F1–F2 sudah di `main`.
- **Staging terpisah + `npm run uji:alur`** (Playwright, ke staging saja) sejak
  21 Oktober — "belum diuji ujung ke ujung" di bawah tidak berlaku lagi. Mencoba
  di layar memakai Preview staging atau `npm run dev:staging`.
- **Yang masih terbuka:** `peta-dampak.md` "Keadaan sekarang". Seberapa jauh
  rencana Oktober terbangun: `audit-rencana-2026-10-22.md` (potret 22 Okt pagi).
- **Mode pencatatan** di bawah sudah tidak berbentuk begitu: tombol "Jadwalkan
  interview" di Lolos CV dibuang 20 Oktober; lowongan tanpa psikotes langsung ke
  tab Interview.
- Angka & teks psikometri yang menunggu HRD: `../README.md` "Belum dikerjakan"
  dan panel Kelengkapan di Psikotes → Tes.

---

**Potret lama — terakhir diperbarui: 20 Oktober 2026.** Dua perubahan sejak penyelarasan
15 Oktober: **UI mengikuti mockup Oktober 2026, Tahap 1** (token, huruf Geist, komponen
bersama, bilah atas, tampilan Progress rekrutmen — tanpa perubahan perilaku; Tahap 2 = alur
Inbox → Lolos CV → Psikotes sesuai `docs/keputusan-alur-ui-2026-10.md`), dan **norma PAPI diganti lembar tafsir baru dari HRD** (commit
`0c32296`, sudah diimpor sebagai `PAPI_KATEGORI` v3 — 81 rentang, semuanya
berkalimat). Tidak ada perubahan rumus. Angka pemeriksaan di bawah dijalankan
ulang 15 Oktober; `verify:papi` dan `cek:papi-norms` dijalankan ulang
20 Oktober.

---

## Ringkasnya

Aplikasinya **sudah lengkap sebagai alur kerja**: lamaran masuk → screening →
psikotes → ujian tulis → interview → penawaran → masuk kerja, semuanya punya
layarnya. Lima tes aktif beserta engine penilaian dan berkas normanya.

**Sejak 22 September 2026 aplikasi dipakai dalam MODE PENCATATAN** (keputusan
HRD): supaya akun Vercel paket gratis tidak ditangguhkan, psikotes lewat
aplikasi ditahan, dan kandidat Lolos CV dijadwalkan **langsung ke interview**
lewat sesi tanpa tes. Undangan ke kandidat lewat **WhatsApp bertemplate**;
email undangan + kalender ke user lowongan. Lihat `CLAUDE.md` "Lolos CV →
langsung INTERVIEW, tanpa psikotes".

Yang menghambat sekarang **bukan kode**:

1. **Belum diuji ujung ke ujung terhadap database.** Ini yang terbesar.
2. **Paket hosting.** Paket gratis Vercel melarang pemakaian perusahaan dan
   jatahnya tidak cukup untuk psikotes ±500 kandidat/bulan — itulah sebab mode
   pencatatan. Rinciannya di Notion "Kapasitas & Kuota Supabase + Vercel".
3. **Beberapa angka & teks psikometri masih menunggu HRD** — program sengaja
   tidak mengarangnya.

---

## Keadaan data — dibaca dari database 15 Oktober 2026

Hanya hitungan, tidak ada yang diubah.

| Yang dihitung | Angka |
|---|---|
| Lamaran tercatat | **1.938** (Agustus 15 · September 1.873 · Oktober 50, menurut tanggal masuk) |
| Sesi tes kandidat sungguhan | **2** — satu di antaranya **sesi tanpa tes** (jalur interview langsung) |
| Sesi simulasi HRD | 38 |
| Template WhatsApp | **2** (rencananya 5) |
| User departemen terdaftar di lowongan | 6 |
| Migrasi | 32, **seluruhnya sudah terpasang** di database (`prisma migrate status`) |
| Ukuran database | **22 MB** dari jatah gratis 500 MB |

Angka sesi menegaskan mode pencatatan: psikotes nyaris belum dipakai kandidat
sungguhan, jadi seluruh jalur tes **belum pernah teruji oleh pemakaian nyata**.

**Video instruksi:** keenam kunci di `prisma/data/video-youtube.json` sekarang
**kosong**. Tautan `cfit-pembuka` yang sempat terisi video uji coba (22 Sep)
dikosongkan 15 Oktober atas permintaan HRD, supaya video pembuka CFIT kembali
ke **berkas Supabase Storage `cfit/pembuka.mp4`** — video yang dipakai sebelum
YouTube. Berlaku setelah deploy. Keberadaan berkasnya belum bisa dipastikan
dari komputer pengembang (`SUPABASE_*` tidak ada di `.env` lokal) — periksa
dari layar petunjuk CFIT di simulasi HRD; kalau berkasnya tidak ada, layar itu
tampil tanpa video, bukan error.

---

## Yang dikerjakan belakangan (2–25 September 2026)

Rinciannya di `CHANGELOG.md`; yang di sini cuma bentuk kasarnya.

| Tanggal | Isinya |
|---|---|
| **25 Sep** | Jam dipilih **24 jam** di seluruh layar jadwal (`PilihJam`) · kandidat menerima "08.00 - Selesai" **tanpa nama pewawancara & tanpa berkas kalender** · pratinjau WA tidak bisa disunting per pengiriman |
| **23 Sep** | **Lolos CV langsung ke interview** (sesi tanpa tes) · tindakan massal **"Pindahkan ke Interview"** tanpa jadwal & tanpa surat · **Template WhatsApp** di Dokumen & Form + panel kirim WA undangan · migrasi `20260922120000_template_wa` |
| **22 Sep** | **Video instruksi bisa dari YouTube** · tolak massal **tiga sekaligus** + penahan meninggalkan halaman · **"Tidak lolos" di tab Lolos CV & Psikotes** (Psikotes hanya yang belum menyentuh link tesnya) |
| **21 Sep** | **Tindak lanjut masukan uji coba psikotes**: perbesar gambar CFIT, nomor soal belum lengkap di penegasan CFIT, tolak mode gelap paksa, panel informasi di atas (ponsel), "kerjakan berurutan", halaman selesai lebih meyakinkan |
| **17 Sep** | **Naskah interpretasi Kraepelin diganti** dengan versi HRD terbaru — dua kejanggalan lama ikut beres |
| **16 Sep** | **Kirim hasil ke user untuk beberapa kandidat sekaligus** (tab Psikotes) · dokumentasi disegarkan · duplikat `src/` dibuang · DMARC & batas kirim hosting tercatat |
| **15 Sep** | Urutan tab Lolos CV menurut CV terakhir dibuka · penanda "✓ dibuka" di kolom CV · **interpretasi 49 kombinasi skor Kraepelin** · aba-aba "pindah" tidak terpotong lagi · panel "Informasi Penting" di halaman pembuka kandidat · perbaikan tombol "Buka WhatsApp" yang hilang · CFIT contoh disembunyikan dari Pemetaan lowongan |
| **14 Sep** | **Video instruksi pindah ke Supabase Storage** (enam video) · saringan posisi di kolom Posisi · **kategori & ambang IQ CFIT** · **aturan kotak Kraepelin v2** · seluruh angka waktu dibuang dari layar kandidat · simulasi psikotes jadi dua mode · email & WhatsApp satu bunyi · Kraepelin tidak bisa kembali ke soal sebelumnya |
| **11 Sep** | **Batas pemuatan Progress rekrutmen dibuang seluruhnya** — menghitung dipisah dari menampilkan, tab pindah ke alamat, baris diambil per halaman |
| **10 Sep** | Jendela "Kirim link tes" menanyakan nomor WA & menampilkan naskah undangannya · posisi jadi wajib pada tindakan massal lolos CV |
| **8–9 Sep** | **Kraepelin formula v3** (pembanding pindah mengikuti lamanya pengerjaan) · penegasan sebelum surat berangkat · simulasi: soal dipotong & waktunya tidak berjalan |
| **7 Sep** | **Halaman simulasi psikotes untuk HRD** · membetulkan salah ketik (Ubah data · Kirim ulang undangan · Sesuaikan tes) · link kandidat bisa ditampilkan ulang |
| **4 Sep** | **Hasil tes dikirim ke user departemen tanpa login** (`/u/…`) · nama tes disamarkan di layar kandidat · formulir data diri kandidat · tanggal lamaran dibaca sebagai WIB |
| **2 Sep** | CFIT klasifikasi minta dua huruf · Kraepelin tombol kirim dibuang |

**Enam migrasi masuk** sesudah 26 Agustus: `20260829120000_jenis_tautan`,
`20260831160000_sumber_lamaran`, `20260904120000_tautan_hasil_user`,
`20260907120000_sesi_simulasi`, `20260915120000_lamaran_dibuka`,
`20260922120000_template_wa`. Semuanya sudah terpasang di database.

---

## Keadaan pemeriksaan — dijalankan 15 Oktober 2026

Seluruhnya dijalankan ulang, bukan disalin dari catatan lama.

```
typecheck                 bersih

verify:disc               semua lolos
verify:belbin             semua lolos
verify:papi               semua lolos
verify:kraepelin           31 lolos, 0 gagal
verify:kraepelin-grid     220 lolos, 0 gagal
verify:cfit               150 lolos, 0 gagal

cek:tahap                 147 lolos, 0 gagal
cek:subjek                 30 lolos, 0 gagal
cek:jadwal                semua lolos
cek:lowongan               54 lolos, 0 gagal
cek:screening             200 lolos, 0 gagal
cek:whatsapp               73 lolos, 0 gagal
cek:naskah                 52 lolos, 0 gagal
cek:sesi                   28 lolos, 0 gagal
cek:hasil                  65 lolos, 0 gagal
cek:masuk                  77 lolos, 0 gagal
cek:profil                 46 lolos, 0 gagal
cek:undangan               34 lolos, 0 gagal
cek:hasil-user             73 lolos, 0 gagal
cek:surat                  21 lolos, 0 gagal
cek:simulasi               45 lolos, 0 gagal
cek:video                  52 lolos, 0 gagal
cek:papi-norms            bentuk tabelnya lolos
```

Tujuh belas `cek:*` tanpa database menghasilkan **997 pemeriksaan bernomor**, di
samping keenam `verify:*`. Yang bertambah sejak 16 September: `cek:tahap` (+4,
sesi tanpa tes), `cek:whatsapp` (+14, template WA), `cek:video` (+23, YouTube).
`cek:akun` (membaca database) dan `cek:mail` (mengirim surat sungguhan) tidak
ikut dijalankan kali ini.

**Semuanya dijalankan tiap sesi, bukan hanya yang disentuh.** Beberapa saling
menyeret: `cek:tahap` membaca `tabLamaranLabel` langsung, `cek:sesi` menyentuh
`candidate-session.ts` lewat `attempt-status.ts`, dan `cek:undangan` memeriksa
naskah email terhadap naskah WhatsApp huruf per huruf.

**Yang TIDAK diuji apa pun di atas: semua yang menyentuh database.** Itu
seluruhnya masih pekerjaan tangan — lihat di bawah.

---

## Kalau melanjutkan besok

### 1. Uji ujung ke ujung terhadap database — paling berguna

Ini sudah disebut "yang paling berguna" sejak 24 Agustus dan **belum juga
dikerjakan**. Sementara itu aplikasinya bertambah tiga minggu lagi, jadi yang
belum teruji sekarang lebih banyak, bukan lebih sedikit.

`cek:*` dan `verify:*` hanya menguji fungsi murni. Apa pun yang menyentuh
database — seluruh alur screening, sebelas tab Progress rekrutmen, buka kembali
sesi, pengiriman surat, video — **belum punya pengaman otomatis sama sekali**.

Karena mode pencatatan sedang berjalan, yang **paling dipakai sekarang** dan
paling layak diuji lebih dulu adalah jalur barunya: **Jadwalkan interview** dari
tab Lolos CV, **Pindahkan ke Interview** massal, **template & panel WhatsApp**,
dan **"Tidak lolos"** di tab Lolos CV/Psikotes. Butirnya bagian **IL** di
`uji-manual.md` (ditambahkan 15 Oktober 2026).

Daftar ujinya di `uji-manual.md`: bagian **K** (form screening), **L** (Progress
rekrutmen), **M** (CFIT), serta **KL/KP** (Lowongan & Pemetaan).

Yang **belum punya butir uji sama sekali**, dan perlu ditambahkan lebih dulu:

- Halaman **simulasi psikotes** beserta kedua modenya (7–14 Sep)
- **Hasil tes ke user** `/u/[token]` (4 Sep)
- **Video instruksi dari Supabase Storage** (14 Sep) — `npm run periksa:video`
  memeriksa bucketnya, tapi bukan tampilannya di layar kandidat
- **Kraepelin v3 & kotak v2** terhadap pengerjaan sungguhan
- **Penanda CV yang sudah dibuka** (15 Sep)

- **Video dari YouTube** (22 Sep) di layar kandidat — `cek:video` hanya
  memeriksa bentuk tautannya

**Kirim hasil massal (16 Sep) sudah punya butirnya** — bagian **LH** di
`uji-manual.md`, 18 butir, dan ia yang paling siap dijalankan lebih dulu:
butir-butirnya berdiri sendiri dan cukup memakai satu alamat email milik
sendiri sebagai user lowongan.

### 2. Yang paling mendesak sesudah pengujian

**Kirim pembatalan jadwal interview** (C2 pada `rencana-pengembangan.md`).
Kemampuannya **sudah ada** di `src/lib/kalender.ts` (`dibatalkan` →
`METHOD:CANCEL`), tetapi belum ada satu pun tempat di aplikasi yang
memanggilnya. Tanpa itu kandidat datang ke interview yang sudah batal. Di mode
pencatatan ini makin penting: hampir semua kandidat sekarang melewati jalur
interview.

**Keterangan tab Lolos CV masih berbunyi "Langkah berikutnya: kirim link
psikotes"** (`tabLamaranLabel` di `src/lib/labels.ts`), padahal tombol utama
tab itu sekarang "Jadwalkan interview". Satu kalimat, belum disunting.

---

## Yang menunggu HRD — bukan pekerjaan kode

| Yang ditunggu | Akibatnya selama belum ada |
|---|---|
| **Keputusan paket hosting** (Vercel Pro ± Supabase Pro, ±$45/bulan) | psikotes tetap ditahan; paket gratis Vercel melanggar aturan pemakaian komersial dan bisa dihentikan kapan saja |
| **Enam tautan video YouTube** | belum ada satu pun; selama kosong, video diambil dari Supabase Storage (kalau berkasnya ada) |
| **Template WhatsApp** — baru 2 dari rencana 5 | pesan undangan interview kurang bervariasi; nomor HRD lebih berisiko diblokir |
| **Dua kombinasi tanda DISC** yang belum tercakup 40 rumus | profilnya tidak ditentukan, ditampilkan sebagai celah |
| **130 soal Kraepelin yang asli** | yang dipakai sekarang angka acak berbenih tetap; begitu lembar aslinya ada, keputusan "acak atau pakai lembar asli" harus diambil ulang |
| **Norma Kraepelin dicocokkan ulang ke aturan kotak v2** | normanya disusun sebelum aturan 14 Sep; kalau v2 lebih mudah atau sulit, yang perlu ditinjau normanya — bukan kodenya |
| **Daftar alasan tidak lolos per tahap** (A5) | catatan masih teks bebas; menyusun daftarnya sendiri berarti mengarang data rekrutmen |
| **Naskah perjanjian & pertanyaan screening yang sungguhan** | pustakanya sengaja berangkat kosong |
| **Kapan lowongan dianggap terisi** (A6e) | `kuota` tersimpan tapi belum menutup apa pun |
| **Definisi panker/tianker/janker/hanker** | Kraepelin bentuk kolom berhenti pada angka yang pasti secara aritmetika |
| **Durasi DISC/Belbin/PAPI** (15/15/25 menit) | masih asumsi; HRD memutuskan dibiarkan dulu (11 Agu 2026). Durasi Kraepelin & CFIT **sudah** ditetapkan |

---

## Yang sengaja ditunda atau dilewati

Semuanya **keputusan**, bukan lupa. Jangan dikerjakan ulang tanpa membaca
sebabnya:

| Yang ditunda | Sebabnya |
|---|---|
| **Penyimpanan berkas CV** | dilewati atas keputusan HRD 24 Agu 2026. Ikutannya: CV masih diambil dari mailbox saat diunduh — **email lamaran tidak boleh dihapus** — dan tahap offering ikut terkunci, karena kandidat perlu mengunggah dokumen bertanda tangan |
| **Masuk di tahap interview / offering** lewat formulir Input lamaran | sesi tanpa tes **sudah ada** sejak 23 Sep (jalur "Jadwalkan interview"), jadi hambatan teknis utamanya sudah hilang — yang belum hanya pilihannya di formulir Ketik manual. Kandidat seperti itu sekarang dimasukkan di tahap Lolos CV lalu dijadwalkan |
| **Tautan pewawancara** | rancangannya utuh di `rencana-tautan-pewawancara.md`; empat pertanyaan di bagian akhirnya **belum dijawab HRD**. Sekarang tinggal menempel pada tautan hasil-ke-user yang sudah ada |
| **Panel jadwal/hasil/penawaran jadi jendela mengambang** | pekerjaan tampilan; tab 10–12 masih mengarah ke halaman sesi, dan panelnya memang sudah ada di sana |
| **Migrasi melepas `@unique` pada `TestDefinition.code`** | selama belum, kebijakan "bank soal berversi" tidak bisa benar-benar dijalankan — dua bentuk Kraepelin terpaksa memakai dua **kode**, bukan dua versi |
| **Kraepelin bentuk kolom** | ditinggalkan, tidak dihapus: hasil lama harus tetap bisa dibuka |

Yang **berhenti karena diganti** — jangan dikembalikan:

- **Perpindahan otomatis antar bagian CFIT.** Begitu tiap bagian punya videonya
  sendiri, berpindah sendiri berarti videonya diputar sementara waktu
  mengerjakan sudah berjalan.
- **Hitungan mundur & angka waktu di layar kandidat** (14 Sep). Waktunya tetap
  berjalan dan tetap dijaga server; yang dibuang cuma tampilannya.
- **Tombol "← Soal sebelumnya" pada Kraepelin** (14 Sep). Naskah petunjuk HRD
  sudah lama menyatakan jawaban tidak bisa diubah; layarnya yang membantah.
- **Cara lama menyajikan video** (berkas di repo, dikirim lewat server). Tidak
  sanggup memikul video ±60 MB.

---

## Utang teknis yang masih menggantung

- **Nama berkas CFIT lama beserta kunci jawabannya** (`14 B E.jpg`) masih ada di
  riwayat git commit `c6dd3e7`. Berkasnya sudah dipindah dan sekarang dilayani
  route ber-otentikasi, tapi riwayatnya **tidak bisa** diperbaiki lewat kode.
  Hal yang sama berlaku untuk `src/.env.example` beserta password bawaan seed:
  berkasnya sudah dibuang (lihat di bawah), riwayatnya tetap. Yang menutup
  akibatnya bukan penghapusan itu melainkan `npm run cek:akun`, yang memastikan
  tidak ada akun HRD memakai password bawaan.
- **ESLint terpasang tapi belum dikonfigurasi** — `npm run lint` memunculkan
  wizard interaktif yang menggantung. Pakai `npm run typecheck`.
- **Batas "diam N hari"** masih tetapan di kode (7 hari); yang bisa diatur HRD
  ada di A6c.
- **`statusLowongan()` belum disambungkan** ke halaman lamaran, jadi lamaran
  untuk lowongan yang sudah tutup belum ditandai sendiri.
- **Membereskan lamaran "belum dipetakan" beberapa sekaligus** belum ada;
  sekarang dipetakan satu per satu saat menandai lolos CV.
- **Memperbaiki nomor WA setelah orangnya lewat dari tahap lolos CV** belum ada.

### Dua belas berkas duplikat di `src/` — SUDAH DIBUANG (16 September 2026)

Sejak commit `e56254a`, folder `src/` memuat salinan `CLAUDE.md`, `README.md`,
`package.json`, `next.config.mjs`, `tsconfig.json`, `.env.example`,
`.gitignore`, dan lima berkas konfigurasi lain. Keduanya sempat identik, lalu
salinannya **membeku sekitar 21 Agustus 2026** sementara yang di akar terus
berjalan:

| Berkas | Yang tertinggal di salinannya |
|---|---|
| `src/package.json` | 22 skrip: seluruh `import:cfit*`, `verify:cfit`, sembilan `cek:*`, `periksa:video`, `reset:*` |
| `src/next.config.mjs` | `outputFileTracingIncludes` — tanpa itu gambar soal CFIT **hilang di produksi** |
| `src/tsconfig.json` | `ui-reference` belum ada di `exclude` |
| `src/.env.example` | `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` |
| `src/README.md` | tertinggal ±1.300 baris |

Yang membuatnya berbahaya bukan berkas nganggurnya, melainkan **kesediaannya
dipercaya**: yang membuka `src/package.json` menemukan daftar perintah yang
kehilangan separuh isinya, tanpa satu pun tanda bahwa ia sedang membaca keadaan
tiga minggu yang lalu.

**Yang tinggal di `src/` cuma kode aplikasinya**: `app/`, `lib/`,
`middleware.ts`, beserta dua berkas bangkitan yang tetap diabaikan git.

Dibuktikan aman sebelum dibuang, dan ini yang tidak perlu diuji ulang:

| Yang diperiksa | Hasilnya |
|---|---|
| `src/prisma/` atau `src/public/` | **tidak ada keduanya** — `npm run build` mustahil berjalan dari sana, karena perintah pertamanya `prisma generate` |
| Kode/konfigurasi yang merujuk berkas-berkas itu | tidak ada satu pun |
| `npm run typecheck` | bersih |
| `npm run build` | sukses, seluruh route terbit |
| Gambar soal CFIT ikut terbungkus | **ya, 122 berkas** — dibaca dari `next.config.mjs` di **akar** |
| `cek:akun` (membaca database) · `verify:cfit` · `cek:tahap` | jalan normal |
| Berkas tak terduga muncul di git | tidak — `.gitignore` akar memakai pola tanpa slash, jadi `src/next-env.d.ts` & `src/tsconfig.tsbuildinfo` tetap terabaikan |

**Tidak ada yang menyentuh database**, dan itu memang tidak mungkin: menghapus
berkas di repo tidak menjalankan migrasi apa pun. `src/.env.example` juga bukan
kredensial — isinya placeholder; yang sungguhan ada di `.env` akar.

Satu perubahan perilaku, dan arahnya membaik: `npm run dev` yang dijalankan dari
dalam `src/` dulu memakai `src/package.json` yang usang lalu gagal; sekarang npm
menelusuri ke atas dan memakai yang di akar.

**Aturan "salin tiap perubahan ke `src/` juga" ikut hilang.** Kalau suatu hari
berkas-berkas itu dikembalikan, aturan itu kembali berlaku — dan itulah yang
tiga minggu kemarin tidak dijalankan siapa pun.

---

## Berkas yang paling sering disentuh

| Berkas | Isinya |
|---|---|
| `src/lib/tahap.ts` | `tahapRekrutmen()`, `tahapKandidat()`, `tahapLamaran()` — MURNI, penentu seluruh tab |
| `src/lib/hitung-tab.ts` | menghitung angka tab dari database, dipisah dari menampilkan barisnya |
| `src/app/hrd/lamaran/page.tsx` · `LamaranList.tsx` | Progress rekrutmen: pemuatan per halaman, `TINDAKAN_TAB`, `MASSAL_TAB` |
| `src/lib/scoring/` | keenam engine; semuanya fungsi murni tanpa I/O |
| `src/lib/kraepelin-soal.ts` | penyusun kotak dari benih — SATU-SATUNYA, dipakai layar kandidat DAN engine |
| `src/lib/cfit.ts` · `cfit-gambar.ts` | bagian CFIT & pembaca gambarnya |
| `src/lib/video-instruksi.ts` · `video-storage.ts` | aturan video (murni) & penghubung Supabase (server saja) |
| `src/lib/simulasi-soal.ts` | dua mode simulasi; `simulasiRekamVideo()` |
| `src/lib/hasil-user.ts` | tautan hasil ke user departemen |
| `src/lib/screening.ts` · `screening-link.ts` · `screening-store.ts` | pustaka naskah & form, tautan, jawaban |
| `src/lib/whatsapp.ts` · `naskah-undangan.ts` | `bacaNomor()`, naskah WA & email — MURNI |
| `src/lib/masuk-tahap.ts` · `lamaran-aksi.ts` | memasukkan kandidat di tahap tertentu; `jadwalkanInterviewLangsung()` & `pindahKeInterview()` |
| `src/lib/template-wa.ts` · `template-wa-store.ts` | template WhatsApp (aturan murni & penyimpanannya) |
| `src/app/hrd/_ui/InterviewLangsung.tsx` · `PanelWaInterview.tsx` · `PilihJam.tsx` | jendela jadwal interview langsung, panel kirim WA, pemilih jam 24 jam |
| `src/lib/video-youtube.ts` · `src/app/_ui/PemutarVideo.tsx` | tautan YouTube video instruksi & pemutarnya |
| `src/app/hrd/_ui/Modal.tsx` · `ProfilHasil.tsx` | jendela mengambang & kartu hasil bersama |

---

## Yang perlu diingat

- **`next build` mematikan `npm run dev` yang sedang berjalan.** Keduanya
  memakai `.next/` yang sama, dan dev tidak pulih sendiri — setiap halaman jadi
  500. Mudah dikira temuan uji.
- **`.env` hanya dibaca dari akar repo.** `src/.env.example` sudah dibuang
  bersama duplikat lainnya (16 Sep), jadi jangan membuat `src/.env`.
- **Objek `select` Prisma yang ditulis sebagai variabel tidak diperiksa
  TypeScript.** Tulis `satisfies Prisma.XxxSelect`; kalau tidak, kolom yang sudah
  dihapus lolos typecheck lalu gagal di layar **kandidat**.
- **Skor DISC/Belbin/PAPI ipsatif**, IQ CFIT satu-satunya yang boleh
  dibandingkan antar orang.
