# Optimasi Paket 1 — ringan & aman (24 Oktober 2026)

Branch `optimasi-1`, di atas `38156f1` (sudah memuat hotfix-skor). **Belum
di-push dan belum di-merge ke `main`** — `main` tetap sama dengan produksi
sampai peluncuran 26 Oktober berjalan stabil. Tidak ada penulisan ke produksi.
Yang ditulis ke staging: migrasi indeks (butir 4) dan data uji yang sudah
dibersihkan lagi.

Baseline: `docs/optimasi/pra-peluncuran.md` §3. Karena data staging sudah
berubah sejak baseline itu, angka "sebelum" per permintaan **diukur ulang dengan
kode `main` (`b224df6`) atas data staging yang sama**, metode yang sama.

## Commit

| Butir | Commit | Isi |
|---|---|---|
| 1 | `05dc6cf` | Guard kandidat: `testDefinition` jadi `select` (id, code, name, type, durationSeconds, scoringMethod) — tanpa `config`/`instructions` |
| 2 | `5bdac32` | `/time`: satu kueri sempit (`bacaWaktuAttempt`), `lastHeartbeatAt` paling sering tiap 60 dtk; `periksaSesi`/`sebabAttemptTertutup` dipakai bersama guard & `assertAttemptOpen` |
| 3 | `db578b5` | `ISI_LAMARAN` = select eksplisit tanpa `bodyText`/`rawData`; isi email lewat `GET /api/hrd/lamaran/[id]` saat jendela Rincian dibuka |
| 4 | `fc171ee` | Migrasi `20261105090000_indeks_lamaran` (2× `CREATE INDEX`) |
| 5 | `7b7d3f6` | Buang `CreateLinkPanel.tsx`, `_ui/Corong.tsx`, `POST /api/hrd/sessions`, `mailparser` + `@types/mailparser` |
| 6 | `8bb4915` | `npm run link` memanggil `pastikanSasaran()`; terdaftar di `cek:pengaman-skrip` |
| 7 | `cad6046` | Deploy 2 Tahap H6: produksi tidak membaca gambar CFIT dari disk (lihat "Penyimpangan") |
| 8 | `251d558` | `_staging-env` berhenti bila klien Prisma sudah dibuat lebih dulu |
| 9 | `77f0a30` | Pemulihan hasil gagal untuk tes tanpa norma (Belbin); pesan Tinjau hasil dibetulkan |

## Sebelum / sesudah

Diukur di laptop: `dev:staging` (port 3200) + pencatat kueri Prisma (panjang
JSON hasil tiap operasi = "byte DB", cara yang sama dengan baseline). Median 3×
sesudah pemanasan. Waktu (ms) di `next dev` dari laptop tidak mewakili Vercel
`sin1`; yang dibandingkan operasi, SQL, dan byte.

| Permintaan | `main` | `optimasi-1` | Selisih |
|---|---|---|---|
| `GET …/time` (PAPI) | 3 operasi · 15 SQL · **12.912 B** | 1 operasi · 5 SQL · **331 B** | −97% byte; UPDATE detak hanya ±1 dari 4 panggilan (≥60 dtk) |
| `POST …/answer` (PAPI) | 4 · 21 · **14.932 B** (guard 12.026) | 4 · 21 · **7.054 B** (guard 4.148) | −53% |
| `GET /hrd/lamaran` (HTML) | 17 · 79 · **10.312 B** (`Application.findMany` 9.250) · kabel 55.724 B | 17 · 79 · **4.740 B** (3.678) · kabel 51.126 B | −54% byte DB, −4,6 KB ke browser |

Staging hanya punya 6 lamaran. Di produksi `body_text` ±0,8 KB dan `raw_data`
±1,5 KB per baris (§3a baseline), jadi per halaman 20 baris ±46 KB lebih sedikit
dibaca dari DB dan ±16 KB isi email tidak lagi ikut ke browser.

### Baterai penuh, 1 kandidat (staging, tempo nyata)

Harness `scripts/_uji-kandidat.ts` skala 1: PAPI → DISC → Belbin → Kraepelin
kotak → CFIT, tanya waktu tiap 15 dtk, gambar CFIT.

| | Baseline (§3c, 24 Okt) | Sesudah |
|---|---|---|
| Permintaan HTTP | 696 | 706 (time 246, answer 360, gambar 50, rsc 23, start/submit 5/5, bagian 4) |
| **Byte DB** | **10.644.064 B ≈ 10,2 MB** | **4.141.594 B ≈ 3,95 MB (−61%)** |
| Operasi / SQL | 2.685 / 13.869 | 2.318 / 11.938 |
| Guard `TestSession.findUnique` | 687× · 8,0 MB | 697× · 2,08 MB |
| `TestAttempt.findUniqueOrThrow` | 644× · 1,4 MB | 408× · 1,39 MB |
| Durasi | 73,4 menit | 74,3 menit |
| Hasil | PAPI gagal (batas transaksi 5 dtk) | **kelima CALCULATED** (Kraepelin 130/130) |

Galat HTTP sama polanya dengan baseline (artefak tempo harness): 9× `answer`
409 di ujung waktu, 1× `gambar` 404 (soal 40, ujung bagian 3 yang sudah lewat).
Gambar CFIT: 49/50 terlayani 200, 1,07 MB.

Penyumbang terbesar sekarang guard di `/answer` (360 × ±4 KB — `candidate` utuh
+ semua attempt) dan `TestAttempt.findUniqueOrThrow` di `/answer` (±2,4 KB, memuat
`config` lewat `testDefinition`). Itu kandidat Paket 2, bukan bagian paket ini.

## Butir per butir — catatan

**4. Indeks.** EXPLAIN (ANALYZE) di staging, `explain-*.txt` di
`uji/hasil/opt/`:

- Staging hanya 6 baris `applications`, jadi planner selalu memilih seq scan
  dengan atau tanpa indeks — itu wajar, bukan bukti indeksnya tak berguna.
- Dengan `SET LOCAL enable_seqscan = off`: KOTAK_MASUK + posisi →
  `Index Scan Backward using applications_status_position_id_received_at_idx`
  (tanpa Sort); KOTAK_MASUK tanpa posisi → Bitmap Index Scan indeks yang sama;
  hitungan per status → `applications_test_session_id_idx`.
- **SUDAH_MASUK_CORONG tidak bisa memakai indeks mana pun** (OR dengan
  `EXISTS` screening) — tetap seq scan. Di produksi 2.271 baris, seq scan itu
  murah; indeks `test_session_id` tetap berguna untuk FK & KOTAK_MASUK.
- `prisma migrate diff` staging ↔ skema: tidak ada selisih pada
  `applications`. (Selisih lain — kolom `ujian`, dsb. — sudah ada sebelumnya.)

**7. Deploy 2.** Lihat "Penyimpangan". Blok tracing di `next.config.mjs` yang
**kini tidak diperlukan untuk produksi** (tidak diubah, untuk diputuskan):

| Baris | Kunci | Yang tidak diperlukan |
|---|---|---|
| 66–77 | `/api/candidate/[token]/attempt/[attemptId]/gambar/[nomor]` | seluruh entri (`prisma/data/cfit/**`, `cfit-contoh/**`) + komentar "SEMENTARA, Deploy 1" |
| 81 | `/api/hrd/cfit/gambar/[nomor]` | seluruh entri |
| 82 | `/api/hrd/psikotes/cfit/gambar/[id]` | seluruh entri |
| 83–85 | `/hrd/psikotes/cfit` | seluruh entri (lebar repo kini null di produksi) |
| 90 | `/hrd/psikotes` | **hanya** `./prisma/data/cfit/**`; norma & tafsir di bawahnya TETAP perlu |

`outputFileTracingExcludes` (baris ±125–150) **tetap perlu**: `join(process.cwd(), …)`
masih ada di `cfit-gambar.ts` (jalur lingkungan uji). Komentarnya ("Hilang setelah
Deploy 2") jadi tidak tepat sampai jalur itu dibuang. Perlu diingat juga: kalau
Preview Vercel pernah dinyalakan lagi, Preview = lingkungan uji tanpa berkas
repo di paketnya → gambar CFIT 404 di sana.

**8. Pengaman staging.** `_prisma-ulang.cjs` mencatat `DATABASE_URL` saat
membuat klien; `_staging-env` menerima klien yang sudah ada HANYA bila alamat
itu sama persis dengan milik staging (proses anak `next dev`). `cek:pengaman-skrip`
menjalankan `dev:staging`, `seed:staging`, `staging:migrasi` dengan
`NODE_OPTIONS=--require scripts/_prisma-ulang.cjs` + `DATABASE_URL` produksi
palsu (127.0.0.1:1) + `.env.staging` palsu (localhost:1): ketiganya berhenti
(kode 2). Dengan penjaganya dimatikan sementara, ketiga kasus GAGAL — kasusnya
benar-benar menangkap kesalahan itu.

**9. Pemulihan Belbin.** Bukti di staging (0 tabel norma Belbin, sama dengan
produksi): hasil Belbin UJI-OPT dihapus lalu dibuat ulang dalam bentuk persis
"perhitungan pertama gagal" (`CALCULATION_FAILED`, tanpa summary/skor), lalu
`POST /api/hrd/results/[id]/recalculate` sebagai admin dengan `normTableId: null`
→ 200 CALCULATED. Dibanding sebelum digagalkan: status, norma (null), rumus,
versi tafsir, summary, langkah, peringatan, skor, kontribusi — **semuanya
identik**. Norma karangan → 409; PAPI (punya norma) dengan `null` → 400 "Pilih
versi norma". Pesan Tinjau hasil kini: "Admin bisa memulihkannya di halaman HASIL
tes ini (dari halaman sesinya, buka hasil tes ini), tombol “Hitung skor…”" —
tanpa tautan keluar (aturan jendela Tinjau hasil).

## Verifikasi

| | Hasil |
|---|---|
| `npm run typecheck` | bersih |
| `npm run build` | berhasil (`/hrd/lamaran` 59,3 kB / 246 kB First Load) |
| 24 `cek:*` murni | semua exit 0 (pengaman-skrip 15 lolos) |
| 6 `verify:*` vs `main` (`b224df6`, worktree) | **identik huruf per huruf**, keenamnya |
| `staging:migrasi` + `cek:rls` | migrasi terpasang; BERES |
| `uji/akhir` | **8 lolos** (9,7 menit); dibersihkan, snapshot SAMA |
| `uji/psikotes` 07 & 08 | **2 lolos** (14,3 menit); dibersihkan |
| `cek:konsistensi` staging | **BERES** (tanpa temuan ✗) |
| Gambar CFIT di dev:staging | 49/50 dari route kandidat (1 = soal lewat waktu); juga dipakai uji 07 |
| Baterai UJI-OPT | selesai, dibersihkan; potret staging sesudah baterai = sebelum (46 model + sidik). Sesudah uji/akhir & psikotes: sidik sama, jumlah baris sama **kecuali `jendela_dibuka` 1→0** — satu penanda "jendela sedang dibuka" yang sudah ada sebelumnya terhapus selama uji (penanda peringatan dua HRD ≤10 menit, bukan data pelamar) |

## Migrasi yang harus dipasang SEBELUM push

```
npm run db:deploy        # produksi — 20261105090000_indeks_lamaran
```

Staging sudah (`staging:migrasi`, 24 Okt). Hanya `CREATE INDEX` atas tabel
±2.300 baris; tidak ada tabel baru (tidak ada RLS yang perlu dinyalakan). Kode
paket ini tidak bergantung pada indeksnya — memasangnya lebih dulu aman, dan
lupa memasangnya pun tidak membuat apa pun gagal (hanya tanpa indeks).

## Penyimpangan & pertentangan dengan audit

1. **Butir 7 — cadangan disk TIDAK dibuang seluruhnya.** Instruksinya "buang
   cadangan … dan jalur bacanya", tapi verifikasi menuntut "gambar CFIT tampil
   di dev:staging", dan staging tidak memegang kunci Supabase (`.env.staging`
   sengaja mengosongkannya — pra-peluncuran §2a sudah memperingatkan). Jadi:
   produksi tidak pernah membaca disk; **lingkungan uji (`lingkunganUji()`)
   masih**. Kalau mau dibuang total, staging perlu bucket `soal-cfit` + kunci
   Supabase sendiri lebih dulu.
2. **Arsip `prisma/data/cfit/` & `cfit-contoh/` tetap di repo** — "cadangan di
   repo" saya baca sebagai jalur cadangannya, bukan berkas arsip; CLAUDE.md
   mencatat arsip itu keputusan HRD dan dibaca importer serta skrip pindah.
3. **`lebarGambarCfit()` dibuang** (tidak ada pemanggil sejak K-P1).
4. **`scripts/_uji-siapkan.ts` (dilacak git) menulis ke database lewat `.env` =
   produksi, tanpa pengaman.** Tidak saya jalankan; penyiap baterai ditulis ulang
   di `uji/hasil/opt/siapkan.ts` dengan `_staging-env` lebih dulu. **Dihapus
   25 Okt (Sesi B2)**; penggantinya `uji/hasil/opt/siapkan.ts` — tidak dilacak
   git (`uji/hasil/` diabaikan), jadi hanya ada di laptop ini.
5. **`email-previews/` tidak ada** di folder repo saat inventaris (pra-peluncuran
   §8d menyebutnya). Usulan `.gitignore`-nya tetap berlaku kalau muncul lagi.
6. **`/time` kini mengecek heartbeat sebelum menulis** — pembersih simulasi 24 jam
   membaca `lastHeartbeatAt` dengan ketelitian 60 dtk, bukan 15. Tidak ada
   pembaca lain.

## Inventaris repo (tanpa menghapus apa pun)

`git status --porcelain --ignored`, `git clean -nd` (kosong — tidak ada berkas
tak-terlacak yang tidak diabaikan), `git clean -ndX`.

**(a) Aman dipindah ke `_to_delete/`** (semuanya diabaikan git, dibuat ulang
sendiri):

| Jalur | Ukuran | Catatan |
|---|---|---|
| `.next/` | 874 MB | build lokal; dibuat ulang `next build` |
| `.next-uji/` | 371 MB | build `uji:alur` |
| `.next-dev-staging/` | 191 MB | cache `dev:staging` |
| `uji/hasil/tangkap-m3c/`, `tangkap-m3/`, `tangkap-m1/`, `tangkap-m4/` | 36 + 9,9 + 5,8 + 3,1 MB | tangkapan layar uji lama (spek menulis ulang saat dijalankan) |
| `uji/hasil/laporan-html/`, `*.png` lepas, `f1f2-log*.txt`, `*.log` | ±2 MB | laporan & log uji lama |
| `src/next-env.d.ts`, `src/tsconfig.tsbuildinfo` | 1 KB + 116 KB | sisa duplikat `src/` (dibuang 16 Sep); tidak dibaca apa pun |

**(b) Dilacak tapi tidak dipakai kode → usul commit hapus:**

| Jalur | Ukuran | Catatan |
|---|---|---|
| `scripts/_uji-siapkan.ts` | 4,7 KB | tanpa pengaman (butir 4 di atas) — **dihapus 25 Okt**, pengganti `uji/hasil/opt/siapkan.ts` |

Sisa kandidat yang terlihat tidak dipakai ternyata dirujuk dokumen:
`scripts/_uji-kandidat.ts`, `_uji-http.ts`, `_uji-hrd.ts`, `ukur-corong.ts`
(alat ukur baseline, `pra-peluncuran.md`), `scripts/cadangan-tafsir.cjs`
(runbook `pasang-produksi-tafsir-2026-10.md`) → masuk (c).

**(c) Jangan disentuh:**

| Jalur | Ukuran | Alasan |
|---|---|---|
| `CLAUDE.md` | 485 KB | dokumen acuan |
| `src/app/hrd/lamaran/LamaranList.tsx` | 264 KB | kode |
| `package-lock.json` | 261 KB | |
| `docs/panduan/gambar/02-rincian-lowongan.png`, `06-antrean-wa.png` | 253 + 203 KB | dirujuk `docs/panduan-hrd.md` |
| `prisma/data/cfit-contoh/06.jpg` | 238 KB | arsip bank soal contoh (importer, `cfit:pindah-gambar`) |
| `prisma/data/**` | 3,1 MB | dibaca importer, `verify:*`, aplikasi |
| `docs/lembar-hitung/`, `docs/darurat-rls.sql`, `docs/mockup/**` | — | dibaca uji/skrip |
| `uji/hasil/f1f2-awal.json`, `surat-dev-staging.jsonl`, `urutan-tafsir.json`, `hasil-lama.json`, `lembar-hitung.json`, `jawaban-audit.json`, `m3c-sesi.json`, `m2a-massal.json`, `uji/hasil/verify/` | — | dibaca/ditulis uji & pembersih (snapshot) |
| `uji/hasil/opt/` | 25 KB + log | alat & bukti paket ini |
| `scripts/_uji-*.ts` (selain siapkan), `ukur-corong.ts`, `cadangan-tafsir.cjs` | — | alat ukur/runbook yang dirujuk dokumen |
| `email-previews/` | (tidak ada sekarang) | sesuai instruksi |
| `.env`, `.env.staging`, `.claude/`, `node_modules/` | — | |
