# Pra-peluncuran — pemeriksaan baca saja (24 Oktober 2026)

Peluncuran: Senin 26 Oktober 2026. Sesi ini tidak mengubah kode, tidak menulis
ke database atau Storage produksi, dan tidak push. Yang ditulis ke staging hanya
data `UJI-OPT` yang sudah dihapus lagi (bagian 3c). Kode yang diperiksa =
`main` @ `f2d160d`; untuk semua berkas yang disebut di sini isinya sama dengan
`origin/main` @ `9ec203d` (yang sedang di Production).

## Ringkasan

| | Keadaan |
|---|---|
| Video YouTube | 5 dari 6 hidup. **`cfit-pembuka` ditakedown YouTube** |
| Bucket `video-instruksi` produksi | **tidak ada** — satu-satunya bucket di produksi: `soal-cfit` |
| Mengosongkan tautan `cfit-pembuka` | **TIDAK aman sekarang** — hasilnya halaman tanpa video, bukan Storage |
| Deploy 2 Tahap H6 (gambar CFIT) | **aman dikerjakan** menurut `periksa:gambar-cfit` (bersih) |
| Header gambar CFIT | `private, max-age=3600` (per nomor), `private, max-age=86400, immutable` (per versi) |
| Baterai 1 kandidat (staging) | 696 permintaan, **±10,2 MB dibaca dari DB**, 73 menit |
| Temuan baru | transaksi penyimpan skor berbatas 5 detik (`run.ts:273`) — PAPI gagal dihitung di uji dari laptop |
| Insiden | satu pembacaan ke database produksi saat menyalakan server uji — lihat bagian 5 |

## 1. Video instruksi

### 1a–1b. Tautan, YouTube, Storage

`video_youtube` dibaca dari produksi; status lewat
`https://www.youtube.com/oembed?url=…&format=json` (GET). Storage lewat
`npm run periksa:video` (produksi).

| Kunci | Tautan | YouTube (oEmbed) | Berkas Storage yang dicari |
|---|---|---|---|
| `cfit-pembuka` | `https://youtu.be/qpog7EZXguA` | **404 — "This video has been removed for violating YouTube's policy on harassment and bullying"** | `video-instruksi/cfit/pembuka.mp4` — **tidak ada (bucket tidak ada)** |
| `cfit-bagian-1` | `https://www.youtube.com/watch?v=3qjyAc3j4Bo` | 200 "Instruksi Tes Kerja B (1)" | `cfit/bagian-1.mp4` — tidak ada |
| `cfit-bagian-2` | `https://youtu.be/l0vrLyERxK4` | 200 "Instruksi Tes Kerja B (2)" | `cfit/bagian-2.mp4` — tidak ada |
| `cfit-bagian-3` | `https://youtu.be/kWuSHqroduA` | 200 "Instruksi Tes Kerja B (3)" | `cfit/bagian-3.mp4` — tidak ada |
| `cfit-bagian-4` | `https://youtu.be/C9T1dhRGAuY` | 200 "Instruksi Tes Kerja B (4)" | `cfit/bagian-4.mp4` — tidak ada |
| `kraepelin` | `https://youtu.be/J7b0y8RUGjg` | 200 "Instruksi Tes Kerja A" | `kraepelin/petunjuk.mp4` — tidak ada |

`periksa:video`: `Bucket "video-instruksi" ✗ HTTP 400 … NoSuchBucket — Bucket
yang ada di proyek ini: soal-cfit`.

Kelima video yang hidup ada di channel yang sama ("Recruitment Infarm"). Video
yang diturunkan karena pelanggaran kebijakan bisa menjadi teguran (strike) pada
channel. Layak dicek di YouTube Studio: apakah ada teguran, dan apakah perlu
mengajukan banding. Isinya video instruksi, jadi kemungkinan besar salah deteksi.

`docs/penjelasan-aplikasi.md:395` menulis Storage `video-instruksi` "ya, 6 video
MP4" — untuk produksi itu tidak benar.

### 1c. Perilaku halaman tes

**(i) Tautan terisi, videonya mati (keadaan `cfit-pembuka` sekarang).**
`src/app/t/[token]/test/[attemptId]/page.tsx:118` membaca ID dari tautan
tersimpan (`idYoutubeDari`, `src/lib/video-youtube.ts:85-87` — cuma mengurai
teks, tidak memeriksa video masih ada). Karena ID terbaca, Storage tidak ditanya
sama sekali (`page.tsx:122`, `!ytPembuka && …`). `pilihSumberVideo`
(`video-youtube.ts:136`) memilih YOUTUBE, dan `StartPanel.tsx:86` →
`PemutarVideo.tsx:12-19` menggambar `<iframe>` youtube-nocookie. Kandidat CFIT
melihat **kotak hitam berisi pesan galat YouTube** di halaman petunjuk sebelum
"Mulai test sekarang". Tesnya tetap bisa dimulai. Tab HRD Psikotes → Video
instruksi (`src/app/hrd/psikotes/IsiVideo.tsx:40`) tetap menulis "YouTube"
untuk kunci ini: takedown tidak terdeteksi di mana pun.

**(ii) Tautan dikosongkan.** `ytPembuka = null` → `videoTersedia()`
(`src/lib/video-storage.ts:41-43` → `videoTersediaRinci()` `:52-97`)
memanggil `object/list` ke bucket `video-instruksi` per folder (`:63-70`). Di
produksi bucket itu tidak ada → `!res.ok` → `adaGagal`, daftar kosong
(`:71-75`, `:93-96`). `pilihSumberVideo(null, null)` mengembalikan `null`
(`video-youtube.ts:138`), dan `StartPanel.tsx:86` tidak menggambar apa pun.
**Hasilnya halaman petunjuk TANPA video dan tanpa keterangan apa pun — bukan
jatuh ke Storage.** Berkas `cfit/pembuka.mp4` tidak ada di produksi.

**Keputusan: jangan kosongkan tautannya sebelum berkasnya diunggah ke bucket
produksi** (langkah di bagian 6c). Dengan tautan mati, kandidat setidaknya
melihat ada video yang gagal. Dengan tautan kosong, keterangan itu pun hilang.

## 2. Gambar CFIT

### 2a. `npm run periksa:gambar-cfit` (produksi, baca saja)

```
✓ Bucket "soal-cfit" privat.
Bank ASLI (CFIT) — 50 soal
  50/50 terbaca dari bucket · 0 sudah diganti lewat layar · 50 di bawah 1500 px
Bank CONTOH (CFIT_CONTOH) — 11 soal
  11/11 terbaca dari bucket · 0 sudah diganti lewat layar · 0 di bawah 1500 px
✓ Bersih: semua gambar soal terbaca dari bucket.
```

Syarat Deploy 2 menurut CLAUDE.md sudah terpenuhi. Syarat kedua — Simulasi
"sama persis" menampilkan seluruh gambar — belum saya periksa (itu di layar).
"50 di bawah 1500 px" hanya keterangan: sejak K-P1 ini bukan butir
Kelengkapan.

Catatan: staging tidak punya `SUPABASE_*`, jadi di staging route gambar
**selalu** jatuh ke berkas repo (`[cfit-gambar] … bucket gagal, jatuh ke berkas
repo` di log server uji). Uji di staging tidak bisa membuktikan jalur bucket.
Setelah Deploy 2, staging tanpa kunci Supabase tidak akan menampilkan gambar
CFIT sama sekali.

### 2b. Header Cache-Control yang berlaku

| Route | Header | Sumber |
|---|---|---|
| kandidat `GET /api/candidate/[token]/attempt/[attemptId]/gambar/[nomor]` | `private, max-age=3600` | `route.ts:100` → `HEADER_GAMBAR_CFIT`, `src/lib/cfit-gambar-aturan.ts:165-170` (baris 167) |
| HRD `GET /api/hrd/cfit/gambar/[nomor]` | `private, max-age=3600` | `route.ts:35` → konstanta yang sama |
| HRD `GET /api/hrd/psikotes/cfit/gambar/[id]` (per versi) | `private, max-age=86400, immutable` | `route.ts:29` → `HEADER_GAMBAR_VERSI`, `cfit-gambar-aturan.ts:176-179` |

Tidak ada yang menimpanya: `next.config.mjs:162-163` hanya memasang header
keamanan, dan middleware tidak menyetel Cache-Control.

**Yang benar `private, max-age=3600`.** Kalimat kajian 15 Okt ("Gambar soal
CFIT sengaja tidak boleh disimpan di cache", PDF *Kapasitas & Biaya Rekrutmen
Infarm*) menggambarkan keadaan sebelum Tahap H6 (`no-store`). Alasannya
tertulis di dua tempat: komentar `cfit-gambar-aturan.ts:153-164` dan CLAUDE.md
(bagian Tahap H6, "`Cache-Control: private, max-age=3600` (dulu `no-store`,
keputusan HRD 21 Oktober 2026)"). Ada selisih tanggal kecil: komentar kode
menulis "27 Oktober 2026" (tanggal folder migrasi H6), CLAUDE.md "21 Oktober"
(tanggal commit `5b396e7`).

## 3. Baseline untuk Paket 1

### 3a. `scripts/ukur-corong.ts` ke produksi (baca saja, 5 putaran, median)

Diukur dari laptop ke Supabase. Waktunya termasuk latensi jaringan laptop,
bukan waktu dari Vercel `sin1`.

| | |
|---|---|
| Seluruh lamaran | 2.271 (kotak masuk 2.267 · **corong 4**) |
| Per lamaran | baris 1,2 KB · `body_text` 0,8 KB · `raw_data` 1,5 KB |
| `bacaCorongRingkas()` | 1.024 ms · **2,0 KB** · 8 kueri (±0,5 KB per baris corong) |
| `ringkasTabCorong()` (CPU, `tahapLamaran()`) | **0,2 ms** |
| Proyeksi CPU | 10.000 baris 35 ms (±4,6 MB) · 50.000 139 ms (±22,9 MB) · 250.000 437 ms (±114,6 MB) |
| 20 baris corong, include | 1.758 ms · 7,1 KB · 13 kueri |
| 20 baris kotak masuk, include | 1.020 ms · 37,3 KB · 7 kueri |
| … tanpa `body_text`/`raw_data` | 1.129 ms · 22,4 KB · 7 kueri |
| `groupBy applicantEmail` | 260 ms · 0,1 KB · 4 kueri |
| `berlink` (take 300) | 912 ms · 0,6 KB · 7 kueri |
| `ringkasSemuaLowongan()` | 454 ms · 4,0 KB · **24 kueri** |

Lamaran per bulan masuk (corong/semua): Agustus 0/15, September 2/1.873,
Oktober 2/383.

### 3b. Per permintaan (staging, log kueri Prisma, median 3× sesudah pemanasan)

Server `dev:staging` di laptop (port 3210), setiap operasi Prisma dicatat
beserta panjang JSON hasilnya. "Byte DB" = panjang JSON hasil Prisma — cara yang
sama dengan `ukur-corong.ts`. Itu perkiraan muatan dari database, bukan angka
egress tagihan. "SQL" = pernyataan yang dikirim Prisma (termasuk SELECT relasi
dan BEGIN/COMMIT).

| Permintaan | Operasi Prisma | SQL | Byte DB | Penyumbang terbesar |
|---|---|---|---|---|
| `GET …/time` (PAPI) | 3 | 15 | **12.970** | `TestSession.findUnique` (guard) 12.084 |
| `POST …/answer` (PAPI) | 4 | 21 | **14.990** | guard 12.084 · `TestAttempt.findUniqueOrThrow` 2.389 |
| `GET /hrd/lamaran` (HTML) | 17 | 79–80 | **10.320** | `Application.findMany` 9.258 |
| `GET /hrd` (HTML) | 23 | 109–117 | **17.604** | `TestSession.findMany` 11.592 · `RiwayatTahap.findMany` 2.456 |

`/time` CFIT tidak bisa diukur terpisah (CFIT ditolak dimulai selama PAPI sesi
yang sama masih berjalan). Angkanya tercakup di baterai 3c.

Guard kandidat menyumbang **93%** byte `/time` dan **81%** byte `/answer`:
temuan S4 di `penjelasan-aplikasi.md` (guard memuat `test_definitions` utuh,
termasuk `config` & `instructions`) terkonfirmasi dengan angka.

### 3c. Baterai penuh, 1 kandidat (staging)

Harness `scripts/_uji-kandidat.ts`, skala 1 (tempo nyata): halaman, data diri,
PAPI → DISC → Belbin → Kraepelin kotak → CFIT, tanya waktu tiap 15 detik, gambar
CFIT. Video tidak diunduh (keenam tautan staging berupa YouTube).

| | Hasil | Acuan kajian |
|---|---|---|
| Permintaan HTTP | **696** (answer 360 · time 236 · gambar 50 · rsc 23 · start 5 · submit 5 · bagian 4 · statis 5 · halaman 1 · profil 1) | ±650 |
| Byte dibaca dari DB (JSON Prisma) | **10.644.064 B ≈ 10,2 MB** dalam 2.685 operasi / 13.869 pernyataan SQL | ±6 MB (terukur 15 Sep) |
| — guard `TestSession.findUnique` | 687× · **8,0 MB (77%)** | |
| — `TestAttempt.findUniqueOrThrow` | 644× · 1,4 MB | |
| — norma + tafsir saat hitung | 10× · 0,28 MB | |
| Byte HTTP lewat kabel | 1,42 MB (gambar CFIT 1,07 MB) | |
| Durasi | **73,4 menit** (11:28–12:42 UTC) | ±55 menit per rancangan harness |

Angka 10,2 MB dan ±6 MB **tidak sebanding persis**: yang pertama panjang JSON
hasil Prisma, sumber yang kedua tidak tercatat di kajian. Arahnya jelas:
sebagian besar adalah guard yang dibaca ulang di setiap `/time` dan `/answer`.

Hasil kelima attempt dan apa yang dibuat-buat oleh uji:

| Tes | Attempt | Hasil | Catatan |
|---|---|---|---|
| PAPI | SUBMITTED, 90 jawaban | **CALCULATION_FAILED** | lihat temuan di bawah |
| DISC | SUBMITTED, 24 | CALCULATED | |
| Belbin | SUBMITTED, 7 | CALCULATED | |
| Kraepelin kotak | **AUTO_SUBMITTED**, 118/130 | CALCULATED | artefak: tiap jawaban 2–4 dtk di `next dev` + jeda harness → batas server 11 menit kena sebelum soal 130; 12 jawaban + kirim 409 |
| CFIT | SUBMITTED, 47 | CALCULATED | artefak tempo harness: 4 jawaban 409 dan 1 gambar 404 di ujung bagian yang sudah lewat |

Durasi 73 menit (bukan ±55) juga akibat latensi `next dev` + laptop → pooler.
Jumlah permintaan dan byte per permintaan tidak terpengaruh.

**Temuan: transaksi penyimpan skor berbatas 5 detik.** `calculateAttemptResult()`
menulis hasil dalam `prisma.$transaction(async (tx) => …)` di
`src/lib/scoring/run.ts:273-343` **tanpa opsi `timeout`**, jadi berlaku bawaan
Prisma 5.000 ms. Pada PAPI (20 skor + kontribusi per blok) dari laptop,
transaksinya makan 5.072 ms, lalu `testResultScore.createMany` ditolak
("Transaction already closed"). `recalculateQuietly()`
(`src/lib/candidate-session.ts:354-360`) menelan galatnya sesuai rancangan: kandidat
tidak terganggu, hasilnya tertinggal `CALCULATION_FAILED`, dan HRD harus
menekan "Hitung ulang". Di produksi saat ini **0 hasil gagal** (5 CALCULATED, 6
PENDING_CALCULATION; dibaca 24 Okt). Dari Vercel `sin1` latensinya jauh lebih
kecil, jadi batasnya kemungkinan tidak kena. Tapi tidak ada ruang cadangan bila
pooler sedang lambat — kandidat untuk Paket 1 (mis. `{ timeout: 20_000 }` seperti
`TRANSAKSI_RIWAYAT`). **Belum diubah.**

**Bersih-bersih.** Dua sesi `UJI-OPT` (undangan `uji-opt.1@`/`uji-opt.2@contoh.test`)
beserta attempt, jawaban, hasil, dan kandidatnya dihapus lewat pembersih sempit
(hanya `invitedEmail`/email kandidat berawalan `uji-opt.`; tidak ada lamaran
terkait). Pembersih `uji/f1f2/bersihkan.ts` sengaja **tidak** dipakai:
`uji/hasil/f1f2-awal.json` bertanggal 24 Okt 13:15, dan pembersih itu akan ikut
menghapus `catatan_pengaturan` jenis TAFSIR/HITUNG_ULANG staging sejak jam itu.
**Potret staging sesudah = sebelum:** jumlah baris ke-46 model identik, dan
sidik psikotes + data user (`uji/f1f2/snapshot.ts`) identik.

## 4. Keadaan repo

| | |
|---|---|
| Worktree `../Rekrutmen Infarm - vercel-hemat` | **tidak ada** (tidak di `git worktree list`, folder tidak ada, tidak ada `.git/worktrees`, `prune --dry-run` kosong) |
| `.env.local` di worktree itu | tidak bisa ada — worktree-nya tidak ada. Juga tidak ada `.env.local` di `../wt-lint` (folder itu bukan worktree repo ini) |
| Branch `vercel-hemat` | **tidak ada** (lokal maupun remote) |
| Branch `ui-m4` | ada (`356bf97`) dan sudah termuat di main → **dihapus 24 Okt dengan `git branch -d`**. Di remote tidak ada `ui-m4` |
| `main` vs `origin/main` | main lokal 1 commit di depan (`f2d160d`, dokumen saja) |

## 5. Insiden: satu pembacaan ke database produksi

**Yang terjadi.** Untuk mengukur 3b, server `dev:staging` dinyalakan dengan
`NODE_OPTIONS=--require uji/hasil/opt/log-kueri.cjs` (pencatat kueri sementara,
di luar git). `NODE_OPTIONS` tidak hanya sampai ke proses `next dev`, tetapi juga
ke proses pembungkus `tsx scripts/dev-staging.ts`. Di sana pencatat itu
langsung membuat `new PrismaClient()` dan memasangnya ke `globalThis.prisma`
**sebelum** `scripts/_staging-env.ts` sempat memuat `.env.staging`, jadi Prisma
mengambil `DATABASE_URL` dari `.env` akar = produksi.
`src/lib/prisma.ts` memakai `globalThis.prisma` yang sudah ada.

**Kueri yang terbaca.** Hanya pemeriksaan penanda staging:
`scripts/dev-staging.ts:44` → `pastikanPenanda()` → `scripts/_staging.ts:35`
`prisma.catatanPengaturan.count({ where: { jenis: 'PENANDA_STAGING' } })`.
Penandanya tidak ditemukan, dan proses berhenti di `scripts/_staging.ts:46`
(`process.exit(2)`, pesan "DIHENTIKAN — database ini tidak bertanda staging").
Tidak ada penulisan. Staging punya penanda (percobaan kedua lolos), dan satu-satunya
database lain di `.env` adalah produksi, jadi pembacaan itu hampir pasti ke
produksi. Log kueri percobaan pertama terhapus saat server dinyalakan ulang,
jadi tujuannya tidak bisa dibuktikan dari log.

**Penjaga yang dipasang** (berkas sementara `uji/hasil/opt/log-kueri.cjs`
baris 3–7; berkas itu sudah dibuang di akhir sesi, isinya di bawah):

```js
const ref = process.env.STAGING_PROJECT_REF || '';
const db = process.env.DATABASE_URL || '';
// Aktif HANYA di proses yang env staging-nya sudah terpasang (anak next dev).
if (!(process.env.APP_LINGKUNGAN === 'staging' && ref && ref !== 'aeadrpxrfyavguiemxpn'
      && db.includes(ref) && !db.includes('aeadrpxrfyavguiemxpn'))) return;
```

Diuji: tanpa env staging, `globalThis.prisma` tidak terpasang.

**Celah yang sama di kode repo.** `scripts/_prisma-ulang.cjs:70` juga membuat
client saat di-`require`, apa pun lingkungannya. Ia aman hari ini **hanya**
karena `scripts/dev-staging.ts:57` (dan runner uji) memasukkannya ke env proses
ANAK, sesudah `_staging-env` jalan. Siapa pun yang memasangnya di
`NODE_OPTIONS` shell lalu menjalankan skrip staging mengulang insiden ini.

**Usulan (belum diubah)** — bisa diperiksa otomatis:

1. Penjaga di `scripts/_staging-env.ts`: kalau `globalThis.prisma` **sudah ada**
   saat berkas itu dimuat, berhenti ("client Prisma dibuat sebelum env staging
   — urutan impor/preload salah"). Ini menutup seluruh kelas kesalahan, bukan
   satu berkas.
2. Kasus baru di `cek:pengaman-skrip`, memakai teknik yang sudah ada di sana
   (`DATABASE_URL` palsu ber-ref produksi ke `127.0.0.1:1`, jadi kalau bobol
   hanya gagal sambung): jalankan `scripts/dev-staging.ts`, `seed-staging.ts`,
   dan `staging-migrasi.ts` dengan
   `NODE_OPTIONS=--require scripts/_prisma-ulang.cjs` dan `.env` palsu tersebut.
   Harapannya proses berhenti dengan pesan penjaga nomor 1 **sebelum** satu pun
   upaya sambung. Hari ini kasus ini akan gagal: proses mencoba menyambung ke
   alamat ber-ref produksi.

## 6. `cfit-pembuka`

### 6a. Yang dicari kode

- Bucket: **`video-instruksi`** (`src/lib/video-instruksi.ts:22`).
- Objek: **`cfit/pembuka.mp4`** (`video-instruksi.ts:27`), huruf kecil persis.
  Folder yang didaftar: `cfit` dan `kraepelin` (`:57`).
- Ketersediaan: `videoTersedia()` (`video-storage.ts:41-43`) →
  `object/list` per folder (`:63-70`), nama dicocokkan dengan `letakVideo()`
  (`:83`, `:93-96`).
- Tautan putar: route kandidat `…/video/cfit-pembuka`
  (`src/app/api/candidate/[token]/attempt/[attemptId]/video/[nama]/route.ts:58-66`)
  → `tautanVideo()` → `POST /storage/v1/object/sign/video-instruksi/cfit/pembuka.mp4`
  (`video-storage.ts:104-105`), 307 ke tautan tertanda 3 jam.

**Per video, bukan semua-atau-tidak sama sekali.** Halaman petunjuk hanya
menanyakan Storage untuk kunci pembuka, dan hanya kalau tautan YouTube-nya
kosong (`page.tsx:118-125`). Layar bagian CFIT menghitung tiap bagian sendiri
(`page.tsx:265-277`): `perluBerkas` hanya benar kalau ada bagian yang tautannya
kosong. Jadi kalau hanya `cfit-pembuka` yang dikosongkan, video pembuka diputar
dari Storage, dan keempat video bagian tetap dari YouTube.

### 6b. Staging

Tidak bisa diperiksa: `.env.staging` tidak berisi `SUPABASE_URL` /
`SUPABASE_SERVICE_ROLE_KEY` (kedua baris `SUPABASE` di sana berupa komentar),
jadi aplikasi staging juga tidak membaca Storage sama sekali. Tidak ada salinan
`pembuka.mp4` di folder repo maupun induknya. **Berkas sumbernya harus didapat
dari rekaman asli HRD.** Tidak ada salinan yang saya siapkan.

### 6c. Langkah di dasbor Supabase produksi (dikerjakan sendiri)

Proyek produksi: `aeadrpxrfyavguiemxpn`.

1. **Storage → New bucket.** Nama persis `video-instruksi`. **Public bucket:
   MATI.** Jangan menambah policy apa pun. `cek:rls` gagal kalau bucket
   publik atau ada policy untuk anon/public.
2. (Opsional, di bucket yang sama) batasi *Allowed MIME types* ke `video/mp4`.
3. Kalau berkas > 50 MB, naikkan batas unggah proyek di pengaturan Storage
   proyek lebih dulu. Kajian mencatat videonya sampai ±91 MB.
4. Buka bucket → **Create folder** `cfit` → unggah berkasnya dengan nama
   **`pembuka.mp4`**. Path akhirnya `video-instruksi/cfit/pembuka.mp4`. Ganti
   nama berkas **sebelum** diunggah: Supabase memakai nama berkas apa adanya.
5. Beri tahu saya. Saya jalankan `npm run periksa:video` dan `npm run cek:rls`
   (baca saja). Yang diharapkan dari `periksa:video`: bucket ✓ privat dan
   `✓ cfit/pembuka.mp4 — tautan bisa dibuat`. Kelima berkas lain akan ✗ dan
   skripnya keluar dengan kode 1 — itu wajar, kelimanya tetap lewat YouTube.
6. Sesudah keduanya beres: admin mengosongkan tautan `cfit-pembuka` di
   **Psikotes → Video instruksi**. Baru sejak itu halaman memakai Storage
   (`page.tsx:118-123`), dan kolom "Yang diputar sekarang" berubah ke berkas.

Ongkosnya: video dari Storage memakan egress Supabase (signed URL langsung,
tidak lewat Vercel — S12). Hanya untuk satu video, dan sekali per kandidat CFIT.

## 7. Deployment sesudah `c1e6a52`

Vercel membuat satu deployment per **push** ke `main` (HEAD saat itu; push yang
hanya mengubah `docs/`/`*.md`/`uji/` dilewati `scripts/vercel-ignore.sh`).
Riwayat `origin/main` dari reflog:

| Push | HEAD | Isi |
|---|---|---|
| 23 Okt 16:36 | `c1e6a52` | Vercel: hanya main yang di-build |
| 23 Okt 16:59 | `3a08253` | Merge ui-m4 (M4) |
| 23 Okt 22:19 | `f5a3719` | Merge ui-m2a (M2a) |
| **24 Okt 13:46** | **`9ec203d`** | Merge ui-akhir + M1 + M3c + dokumen — **Production sekarang** |

Saran: pertahankan `9ec203d` (berjalan) dan `f5a3719` (cadangan untuk rollback).
`main` lokal `f2d160d` belum di-push (dokumen saja).

**Belum diperiksa:** `9ec203d` membawa migrasi `20261103090000_dokumen_penyunting`
dan `20261104090000_formulir_berlangkah`, yang menurut CLAUDE.md wajib
`db:deploy` **sebelum** deploy. Sesi ini tidak memeriksanya. Pemeriksanya
`npm run cek:checksum-migrasi -- --produksi` (baca saja; menurut CLAUDE.md
dijalankan setelah disetujui).

`git log --oneline c1e6a52..main` (61 commit):

```
f2d160d Dokumen: penjelasan aplikasi untuk audit kode & biaya
9ec203d Serah terima: hasil uji m2a 02-massal; jumlah & hash commit main dibetulkan
19c8312 Serah terima sesi akhir (main lokal, belum di-push)
5e0c9ce Merge ui-akhir: gerbang G1-G5/I14/P15, M1b, M3b, M2b, putaran 3-8
be63d6b Dokumen sesi akhir: CLAUDE.md, peta-dampak, panduan HRD, keputusan 9d lanjutan & 9f, laporan tahap 0
0234c45 Uji sesi akhir: uji/akhir (G1-G5, I14, M1b, M3b, K-L, M2b, putaran 3); uji/m1 menyesuaikan K-H & formulir berlangkah
4b0b497 Putaran 8: pengaman skrip produksi — --periksa hanya untuk skrip yang mendukungnya, ke produksi wajib ref (diketik atau --produksi=<ref>), 4 skrip penulis kini berpengaman; cek:pengaman-skrip
82fb392 Putaran 6-7: teks layar basi dibetulkan, satu sebutan 'Pindahkan ke Lolos CV', menu dibuka ke atas dekat dasar layar, {{tenggat}} tidak ditawarkan di psikotes, kode tes mentah diganti sebutan
27c6e0c Putaran 3-5: menu ⋯ Psikotes 'Buka sesinya' & 'Buat link baru…' (RELINK); Kirim ulang undangan disembunyikan selama link baru belum dikirim; 'Siapkan pesan' menunggu antrean selesai dimuat
9bf5ab4 M2b-2: halaman Kandidat — Perlu tindakan, Posisi sekarang, Keluar dari proses, Waktu per tahap, Perjalanan kandidat
ee4208e M2b-1: jam kerja & hari libur (berkas ditulis tangan), durasi-tahap.ts murni, data-uji.ts (K-F), cek:durasi
0783b92 M3b: cetak gabungan memakai ProfilHasil; 9 pola (HRD, terlipat) & 4 hal (HRD + /u) Kraepelin dari versi tafsir
45bfb94 M1b-5: tab Lowongan kartu ringkas + pop-up Buka lowongan baru; buka/tutup, Gabungkan, Hapus pindah ke Rincian lowongan
704e309 M1b-4: penyunting — kelompok boleh berulang + maksimal baris, isian baku WhatsApp terkunci, pratinjau berlangkah & bernomor
b9676ab M1b-3: tinjauan HRD — tabel baris berulang, nomor WhatsApp dikoreksi + 'Pakai nomor ini' (jalur Ubah data), tes teknis tanpa ringkasan pilihan ganda
ec3bba6 M1b-2: halaman kandidat — formulir data diri berlangkah + simpan sementara, kelompok berulang, WhatsApp, soal bernomor
5e5b2f8 M1b-1: migrasi formulir_berlangkah + aturan murni (pilihan ganda tes teknis tanpa kunci, WhatsApp, kelompok berulang, langkah)
0fa14c1 P15: penegasan sebelum pemetaan lowongan memindahkan kandidat Lolos CV tanpa jejak
dccdb07 I14: kiriman ulang jawaban Kraepelin yang isinya sama tidak memajukan answeredAt
15ec8df G5: 'Pakai lamaran ini' tidak menarik lamaran yang sudah keluar
14840ae G3+G4: tautan prescreening & tes teknis hanya dari tab penerbitnya
21dd960 G2: route jawaban tidak menerima Tidak lolos dan tidak menimpa keputusan
0b07353 G1: jalan keluar lewat sesi mencatat tahap keluar/cadangan dari tab sebelum aksi
42b5d7d chore: hapus ui-reference lama
f8d7f33 Merge ui-m1: M1 penyunting dokumen halaman penuh & lowongan ditutup disembunyikan
329aaca M1-5: dokumentasi (CLAUDE.md, keputusan 9e, peta-dampak §2a/§4) + uji/m1
1f3a6ca M1-4: penyunting dokumen halaman penuh (/hrd/pengaturan-lowongan/dokumen/[akarId])
b08d24c M1-3: tab Dokumen — daftar per jenis (PL-Dokumen-Daftar)
1086e97 M1-2: lowongan ditutup disembunyikan dari setiap daftar pilihan — satu penyaring
10c2e41 M1-1: migrasi dokumen_penyunting — Bulan & tahun, tautan bahan, petunjuk, pengubah; simpanDokumen satu transaksi
c71d84e M3c: serah terima (main lokal ca52eed, belum di-push — naik bersama M1)
ca52eed Merge ui-m3c: M3c perapian tampilan jendela hasil psikotes
9437fcf M3c-4: uji tangkap layar SEBELUM/SESUDAH (1366 & 1920, Tinjau hasil & /u) + CLAUDE.md
1c7b1bb M3c-3: kembalikan bunyi asli "Hanya untuk HRD. Jawaban mentah tidak ikut terkirim ke user."
c852f76 M3c-2: jendela Tinjau hasil — bilah satu baris, keputusan di kolom kanan
9fdc7a6 M3c-1: kartu hasil — tabel 20 faktor PAPI, kalimat ipsatif di kartu, 6b/6c
629b95c M2a: serah terima + "Sudah dipasang di produksi" (23 Okt 2026, f5a3719, isi awal 2.279 baris)
f5a3719 Merge ui-m2a: M2a riwayat tahap, isi awal, jam jawaban WA, cek konsistensi
e63124e Merge ui-m4b: jendela Tinjau hasil 1320px (lebar mockup)
c97f212 M2a-13: riwayat:isi-awal — akun tim tergolong data uji; daftar yang tergolong ditampilkan
c60a1e8 M2a-12: dokumen — riwayat tahap (CLAUDE.md), peta aksi → riwayat & celah gerbang G1–G5 (peta-dampak §8a/8b), keputusan 9d bagian pertama
2833806 M2a-11: uji riwayat tahap ke dev:staging — 01-riwayat, 02-massal (300), gagal-riwayat
cf3360c M2a-10: riwayat:isi-awal — isi awal riwayat dari data lama (butir 2)
addccd5 M2a-9: cek:konsistensi bagian 11 — riwayat tahap (butir 7)
bd8679d M2a-8: riwayat aksi lowongan — pemetaan_berubah dalam satu transaksi pendek
57f21a2 M2a-7: riwayat keluar, cadangan, mundur — satu transaksi dengan keputusannya
d626d4c M2a-6: riwayat interview, penawaran, bergabung
66fcc84 M2a-5: riwayat psikotes — link_terbit, mulai, selesai, keputusan, link diganti/terkirim
821e004 M2a-4: "Kandidat menjawab pada" di Catat keputusan prescreening WA (butir 3)
85a5fec M2a-3: riwayat prescreening & tautan — link_terbit, wa_dibuka, menjawab, diputuskan, diperpanjang
8992414 M2a-2: riwayat Inbox & Lolos CV — diterima, lolos_cv, TUNDA, SUNTING, BUKA_LAGI
da35ae9 M2a-1: tabel riwayat_tahap + penulis riwayat (denganRiwayat, denganRiwayatLowongan)
3027926 Tinjau hasil psikotes 1320px (lebar mockup), tetap rata tengah
3a08253 Merge ui-m4: M4 tampilan Jawaban & hitung ulang audit hasil psikotes
356bf97 M4-7: temuan M4-a jadi I14 (lingkup P3, dampak ke skor); gambar CFIT di Jawaban = versi berlaku sekarang
dfdf5bf M4-6: dokumen — CLAUDE.md (tampilan Jawaban, arti status hitung ulang), panduan HRD, peta-dampak
9bb7a51 M4-5: cek:hitung-ulang + penjaga jalur luar HRD + uji 07/08
d0a6a53 M4-4: saklar Ringkasan | Jawaban + tampilan Jawaban per tes
dc6a8f7 M4-3: route baca Jawaban per hasil + penyusun murni dari keluaran engine
855735e M4-2: hitungUlangAudit — hitung ulang hasil dari jawaban tersimpan, tanpa menulis
3481aaf M4-1: cek:kraepelin-benih — kunci sidik soal tiap versi pembuat soal Kraepelin
```

## Lampiran: cara ukur & berkas sementara

Semua alat bantu ada di `uji/hasil/opt/` (di-gitignore) dan dipindah keluar repo
di akhir sesi: pencatat kueri `log-kueri.cjs`, `potret.ts` (jumlah baris tiap
model + `ambilSnapshot()`), `siapkan.ts`, `ukur.ts`, `bersihkan.ts`, log server,
log kueri (17.724 baris), dan log permintaan harness. Satu skrip baca sementara
di `scripts/` (membaca `video_youtube` dan jumlah `test_results` produksi) dibuat
lalu langsung dihapus. Tidak ada berkas di repo yang berubah selain berkas ini
(dan penghapusan branch `ui-m4`).

## 8. Tambahan 24 Oktober 2026 (sore)

### 8a. Checksum migrasi produksi

`npm run cek:checksum-migrasi -- --produksi` (baca saja, atas persetujuan):
**BERES** — cocok LF 45, cocok CRLF 5, dipasang manual 1; tidak ada yang hilang,
gagal, atau berbeda. `20261103090000_dokumen_penyunting` dan
`20261104090000_formulir_berlangkah` terpasang.

### 8b. Transaksi skor (`src/lib/scoring/run.ts:273-343`)

Engine dihitung **di luar** transaksi (`run.ts:270-271`). Di dalamnya ada 4–5
operasi Prisma = BEGIN + `DEALLOCATE ALL` (pgbouncer) + 5–6 pernyataan + COMMIT,
**sama untuk kelima tes**. Yang berbeda hanya jumlah baris:

| Tes | Skor | Kontribusi | Pernyataan | Dinding dari laptop (uji 24 Okt) |
|---|---|---|---|---|
| PAPI | 20 | 90 | 8 | **5.127 ms → ROLLBACK** (INSERT skor tidak selesai sebelum 5 dtk) |
| DISC | 12 | 84 | 8 | 1.273 ms |
| Belbin | 9 | 7 | 8 | **3.343 ms** (INSERT skor 2.419 ms) |
| Kraepelin kotak | 8 | 121 | 8 | 971 ms |
| CFIT | 7 | 50 | 8 | 945 ms |

Dari laptop: `COMMIT`/`DEALLOCATE` ±30 ms (≈ 1 RTT), pernyataan biasa ±60 ms.
`INSERT test_result_scores` melonjak 0,5–2,4 dtk tanpa kaitan dengan jumlah
barisnya (121 kontribusi Kraepelin cuma 91 ms). Polanya cocok dengan sambungan
laptop → pooler yang tersendat (CLAUDE.md: ±4 dari 10 sambungan baru
menggantung), bukan beban database.

Produksi: Vercel `sin1` → `aws-0-ap-southeast-1.pooler.supabase.com`, satu
region. RTT ±1–2 ms, jadi 8 pernyataan ≈ **50–200 ms** — perkiraan, tidak
terukur (log function Vercel tidak terbaca dari sini). Bukti yang ada: 0 hasil
gagal di produksi.

**Kalau gagal di produksi:**

- **Kandidat:** tidak melihat apa pun. Jawaban dan status attempt sudah
  di-commit lebih dulu di transaksi `closeAttempt()`;
  `recalculateQuietly()` menelan galatnya (`src/lib/candidate-session.ts:347`,
  `:354-360`); submit 200 → halaman selesai.
- **Attempt:** tertutup (SUBMITTED/AUTO_SUBMITTED). Hasil = `CALCULATION_FAILED`
  + `errorMessage` (`run.ts:344-360`), tanpa summary/skor. Kalau yang gagal
  adalah hitung ulang, skor lama tetap ada (transaksinya dibatalkan utuh), tetapi
  statusnya ikut jadi gagal.
- **HRD:** lencana "Perhitungan gagal" (`src/lib/labels.ts:48`); dasbor menandai
  `skorBermasalah` (`src/app/hrd/page.tsx:109-111`). Tinjau hasil berbunyi
  "Perhitungannya gagal. Buka halaman sesinya lalu tekan 'Hitung ulang'"
  (`src/app/hrd/_ui/TinjauHasilTes.tsx:707-708`). **Kalimat itu keliru**:
  tombolnya ada di halaman HASIL `/hrd/results/[id]`
  (`ReviewActions.tsx:88`, berlabel "Hitung skor…"), bukan halaman sesi.
- **Pemulihan:**
  - **Admin saja** (`src/app/api/hrd/results/[resultId]/recalculate/route.ts:22-24`;
    HRD biasa melihat "Hitung ulang hanya oleh admin.").
  - **Wajib memilih versi norma** (`route.ts:17` `normTableId min(1)`;
    `src/lib/hitung-ulang.ts:113-119`) + alasan ≥ 10 huruf.
  - PAPI, DISC, Kraepelin, CFIT: bisa (produksi punya 4/2/1/1 tabel norma).
  - **BELBIN: TIDAK BISA dari layar.** Produksi punya 0 tabel norma Belbin, jadi
    pemilihnya kosong dan route menolak. Jalur massal Norma & tafsir juga tidak
    mengambilnya: tanpa norma, "belum terbaru" hanya `tafsirVersiId ≠ aktif`, dan
    tafsir Belbin aktif = versi 1 (`hitung-ulang.ts:169-178`; `{ not: id }`
    mengecualikan NULL). Hasil Belbin yang gagal tertinggal sampai ada jalur
    terminal atau perbaikan.
  - Untuk tes bernorma, hasil gagal (`normTableId` NULL) ikut "belum terbaru",
    jadi bisa diambil hitung ulang massal rentang tanggal juga.

### 8c. `cfit-pembuka` dikosongkan, bucket belum ada

`page.tsx:118-125`: `ytPembuka = null` → `videoTersedia()` → `object/list` ke
bucket yang tidak ada → 400 → `catatGagal()` hanya `console.warn` di server
(`video-storage.ts:157-160`). Tidak ada yang melempar; batas tunggu 5 dtk
(`:27`), dan bucket yang tidak ada langsung menjawab 400. `video = null` →
`StartPanel.tsx:86` **tidak menggambar apa pun** — tanpa kotak hitam, tanpa
kotak kosong, tanpa pesan. Yang tampil: judul, "Jumlah soal" (`:77-84`), naskah
petunjuk CFIT (`:88-93`), dan tombol "Mulai test sekarang" (`:109-115`).
Daftar catatan dikosongkan untuk CFIT (`page.tsx:146`). Tombol tidak bergantung
pada video. Naskah petunjuk CFIT di produksi **tidak menyebut video pembuka**;
yang disebutnya hanya video per bagian, dan keempatnya tetap YouTube (hidup).
Layar bagian tidak terpengaruh (`page.tsx:265-277`).

Dibanding tautan mati (iframe berisi galat YouTube di posisi yang sama): tautan
kosong lebih bersih bagi kandidat. Ikutannya di sisi HRD: tab Video instruksi
dan Kelengkapan akan menyebut `cfit-pembuka` kosong.

### 8d. `email-previews/`

Bukan dari kode repo: tidak ada satu pun rujukan di `src/`, `scripts/`, `uji/`,
`package.json`, atau konfigurasi. Folder itu berdiri sendiri, dibuat 24 Okt
19:37 WIB, dan memuat skripnya sendiri:

- `kirim-audit.ts` — "AUDIT TAMPILAN EMAIL — STAGING SAJA. Tidak di-commit".
  Memuat `_staging-env` lebih dulu, memanggil pengirim asli `mailer.ts`, dan
  membatalkan surat ke penerima selain `infarmdataanalyst@gmail.com`.
- `tangkap-layar.ts`.

Isi: 12 pratinjau surat (HTML + TXT), `screenshots/`, `daftar.json`,
`index.html`, `log-kirim.json`. **Semua data UJI**: nama "Uji - Audit …",
alamat `infarmdataanalyst@gmail.com` / `staging@contoh.test` /
`dataanalyst@infarm.co.id`, tautan `http://localhost:3100/…/DUMMY-AUDIT-…`.
`log-kirim.json` mencatat **12 surat TERKIRIM** ke
`infarmdataanalyst@gmail.com` pukul 19.37–19.39 WIB.

**Tidak diabaikan git** (`git check-ignore` kosong; `.gitignore` tidak memuat
pola apa pun yang cocok). `git add -A` / `git add .` akan meng-commit-nya,
termasuk skrip yang bisa mengirim surat sungguhan. Usulan: tambah
`email-previews/` ke `.gitignore` (di bawah `uji/hasil/`). Belum diubah.

### 8e. Tautan `cfit-pembuka` yang mati DIPERTAHANKAN — yang dialami kandidat

Keputusan 24 Okt: tautan mati dipertahankan sampai berkas asli dari HRD ada.

**Tidak ada yang menunggu video diputar.** Tidak satu pun komponen membaca
event pemutar (`onEnded`, `postMessage`, `enablejsapi` tidak ada).
`PemutarVideo.tsx:12-19` hanya `<iframe>`.

- "Mulai test sekarang" hanya mati selama permintaan berjalan
  (`StartPanel.tsx:111` `disabled={busy}`).
- "Mulai bagian N" juga hanya mati selama permintaan berjalan
  (`CfitRunner.tsx:1062` `disabled={sedang}`).

Kalimat "tonton sampai selesai" (`CfitRunner.tsx:1049`) cuma ajakan.

**Instruksi tertulis tetap tampil** (`StartPanel.tsx:88-93`, naskah dari
`test_definitions.instructions`). CFIT kandidat **tidak punya soal latihan
terpisah**: "latihan" di runner hanya untuk mode simulasi HRD
(`CfitRunner.tsx:651-779`), dan contohnya ada di gambar soal itu sendiri.

**Dibuktikan di dev:staging (24 Okt).** Staging sudah memakai tautan mati yang
sama (`qpog7EZXguA`), jadi pengaturan staging tidak diubah. Satu sesi UJI-OPT
khusus CFIT dibuka di Chromium headless (Playwright):

| Langkah | Hasil |
|---|---|
| Halaman petunjuk | iframe berisi "Video tidak tersedia — Video ini telah dihapus karena melanggar Persyaratan Layanan YouTube"; naskah petunjuk utuh di bawahnya; tombol "Mulai test sekarang" terlihat & aktif |
| Klik → layar bagian 1 | video bagian 1 (hidup) tampil; "Mulai bagian 1" aktif |
| Klik → soal 1 | gambar soal termuat, 6 tombol pilihan, pilihan bisa ditekan |

**Galat:**

- **Konsol peramban:** tidak ada `pageerror`, tidak ada respons ≥ 400 dari aplikasi.
- **Yang muncul hanya peringatan berikut**, dan semuanya muncul juga pada
  video bagian 1 yang hidup, jadi bukan akibat video mati:
  - "Allow attribute will take precedence over 'allowfullscreen'" — dari
    `PemutarVideo.tsx` sendiri, muncul untuk setiap sematan.
  - "No available adapters" (WebGPU di headless).
  - Permintaan telemetri YouTube `api/stats/*`, `log_event` berstatus
    ERR_ABORTED.
- **Server:** tidak ada galat. Server tidak pernah memanggil YouTube; yang
  dibaca hanya tautan dari database.

Data UJI-OPT dihapus. Potret staging sesudah = sebelum (46 model, sidik
psikotes & data user sama).
