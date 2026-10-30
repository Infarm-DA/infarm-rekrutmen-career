# Laporan Audit Bug — Rekrutmen Infarm

Tanggal audit: 28 Oktober 2026 · Commit: `0a88b0e` (branch `main`, bersih)
Metode: pengecekan otomatis + review kode statis (baca saja). **Tidak ada uji
dinamis** — lihat bagian 3.

Status temuan:
- **Terkonfirmasi** = jalur kodenya sudah ditelusuri sampai baris yang salah
  (beberapa dicek ulang langsung oleh auditor utama). Belum direproduksi di
  aplikasi yang berjalan.
- **Dugaan** = mekanismenya masuk akal dari kode, tapi bergantung pada
  perilaku runtime/platform yang belum dibuktikan.

---

## 1. Ringkasan eksekutif

### Pengecekan otomatis

| Pemeriksaan | Hasil |
|---|---|
| `npm run typecheck` | bersih, 0 error |
| 25 skrip `cek:*` tanpa database + 6 `verify:*` | **semua lolos, 0 gagal** |
| `npm audit --omit=dev` | **8 kerentanan**: 1 critical (`next`), 6 high, 1 moderate |
| ESLint | belum dikonfigurasi (sudah tercatat di CLAUDE.md) — tidak dijalankan |
| Test runner unit | tidak ada (disengaja; digantikan `cek:*`/`verify:*`) |

### Jumlah temuan

| Severity | Jumlah |
|---|---|
| Critical | 0 |
| High | 3 |
| Medium | 10 |
| Low | 20 (termasuk BUG-033, ditambahkan 28 Okt) |
| **Total** | **33** |

| Kategori | Jumlah |
|---|---|
| Data/Backend (race, transaksi) | 11 |
| Fungsional | 8 |
| Keamanan | 7 |
| UI/Aksesibilitas | 4 |
| Performa | 1 |
| Konfigurasi/Dependensi | 2 |

Gambaran umumnya baik. Otorisasi rapi: 62 route semuanya bergembok, peran
dibaca dari database, dan tidak ada IDOR antar-sesi kandidat. Tidak ditemukan
XSS (tidak ada `dangerouslySetInnerHTML`, surat di-escape, tautan divalidasi),
dan tidak ada mass assignment. Kelemahan terbesarnya ada di **pola
"periksa-lalu-tulis" yang tidak atomik**: dua klik, atau dua HRD pada waktu
bersamaan, bisa menggandakan tindakan yang berakibat ke luar (sesi, surat).

### 5 masalah paling mendesak

1. **BUG-001** — Klik ganda "Kirim link psikotes" / "Jadwalkan interview"
   membuat **dua sesi tes**. Kandidat menerima dua link; hasil dari link pertama
   tidak pernah sampai ke corong.
2. **BUG-002** — Satu galat 5xx sesaat pada route `/time` membuat layar kandidat
   pindah ke "selesai", padahal attempt **masih berjalan dan waktunya terus
   habis**. Paling merugikan di CFIT/Kraepelin, yang skornya dibandingkan antar
   orang.
3. **BUG-003** — `next@14.2.35` punya advisory critical/high (DoS RSC, cache
   poisoning, XSS nonce). Ada juga advisory high pada `nodemailer`, `zod`, dan
   `postcss`.
4. **BUG-005 / BUG-006** — Keputusan "Tidak lolos" bisa diulang, dan **surat
   penolakan berangkat dua kali**. DECIDE juga tidak punya penjaga tahap di
   server: kandidat di tahap Offering/Bergabung bisa ditolak (dan disurati)
   lewat panggilan langsung.
5. **BUG-004** — Dua permintaan "Mulai" yang bersamaan bisa menimpa benih soal
   Kraepelin. Akibatnya kandidat dinilai terhadap kotak yang tidak pernah ia
   lihat, tanpa satu pun error.

---

## 2. Daftar lengkap bug

### HIGH

### [BUG-001] Klik ganda "Kirim link psikotes" / "Jadwalkan interview" membuat dua sesi tes
- **Kategori:** Data (race condition)
- **Severity:** High
- **Status:** Terkonfirmasi (kode)
- **Lokasi:**
  - `src/lib/lamaran-aksi.ts:212-221`: pengecekan `lamaran.testSessionId` memakai `prisma` global, di luar transaksi.
  - `:326-361`: penulisan di dalam `denganRiwayat`, tanpa membaca ulang `testSessionId`.
  - Pola yang sama di `jadwalkanInterviewLangsung` → `siapkanPindahInterview` (`:500-509`, tulis di `:588-640`).
  - `prisma/schema.prisma:708`: `applications.test_session_id` tidak unik.
- **Deskripsi:** Pengecekan "sudah punya sesi" terjadi sebelum baris lamaran dikunci. Permintaan kedua menunggu kunci, lalu tetap membuat sesi baru dan menimpa `test_session_id`. Fungsi `tandaiLolosCv` sudah benar karena membaca ulang di dalam transaksi; dua fungsi ini belum.
- **Langkah reproduksi:**
  1. Buka tab Psikotes, pilih satu kandidat "belum dikirim link".
  2. Kirim dua `POST /api/hrd/kiriman` (`KIRIM`, jenis PSIKOTES, saluran EMAIL) secara bersamaan. Bisa juga dari dua akun HRD sekaligus.
- **Diharapkan vs aktual:**
  - Diharapkan: permintaan kedua ditolak 409.
  - Aktual: tercipta dua `TestSession` dan dua baris riwayat `link_terbit`; kandidat menerima dua email berlink berbeda.
- **Dampak:** Sesi pertama yatim tapi linknya tetap sah. Kandidat yang mengerjakan lewat link pertama hasilnya tidak tampil di Progress rekrutmen. Untuk interview: dua sesi dan dua undangan kalender.
- **Rekomendasi:** Di dalam callback `denganRiwayat`, baca ulang `tx.application.findUnique({ select: { testSessionId: true } })` dan lempar `AksiLamaranError(409)` kalau sudah terisi. Opsional: indeks unik parsial `WHERE test_session_id IS NOT NULL` lewat migrasi baru (bernama sesudah `20261108090000`, beserta RLS kalau ada tabel baru).
- **Status perbaikan: DIPERBAIKI** — commit `987ad19` (kode), `ba81cea` (migrasi), `afa8f65` (kueri produksi).
  - **Perbaikan:** penautan `applications.test_session_id` di `terbitkanLinkTes()` dan `jadwalkanInterviewLangsung()` kini `updateMany … WHERE test_session_id IS NULL`, di dalam transaksi `denganRiwayat` yang sudah mengunci baris lamaran (`FOR UPDATE`). Yang kalah melempar 409, dan seluruh transaksinya batal, termasuk sesi yang barusan dibuatnya. Di layar, penjaga `useRef` di `JendelaKirim` dan `JadwalInterview` menahan klik ganda dalam satu frame.
  - **Koreksi rencana:** indeks unik `applications(test_session_id)` **tidak menangkap BUG-001**. Indeks itu mencegah satu sesi untuk dua lamaran, sedangkan bug ini satu lamaran dengan dua sesi, dan sesi yatimnya tidak dirujuk lamaran mana pun. Pengaman terakhir yang sebenarnya adalah penulisan bersyarat di atas. Indeksnya tetap dipasang karena menjaga aturan 1:1 yang memang berlaku.
  - **Verifikasi:** `STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/race-sesi.ts`, 8 percobaan dua permintaan serentak. Sebelum: **8/8** lamaran mendapat lebih dari satu sesi. Sesudah: **0/8**, dan 8 permintaan kedua ditolak 409. Pengunci statis ada di `cek:sesi`.
  - **Migrasi:** `prisma/migrations/20261109090000_indeks_unik_sesi` (indeks unik parsial `applications(test_session_id)` dan `test_attempts(test_session_id) WHERE status='IN_PROGRESS'`). Sudah dibuat, **belum dipasang** ke database mana pun.
  - **Pemeriksaan duplikat:** staging (ref `urckafwpgzgbvdyyjwjj`, transaksi `READ ONLY`, 28 Okt 2026): Q1 = 0 baris, Q2 = 0 baris. Untuk produksi: `docs/sql/cek-duplikat-sebelum-indeks-unik.sql`, dijalankan pemilik.
  - **Bukti tidak ada alur sah satu sesi untuk >1 lamaran:** penulis `applications.test_session_id` hanya `lamaran-aksi.ts:338` (`terbitkanLinkTes`) dan `:599` (`siapkanPindahInterview`). Keduanya memasang sesi yang baru dibuat di transaksi yang sama. "Pakai lamaran ini" memakai ulang lamaran, bukan sesi. `scripts/reset-lamaran.ts:222` hanya mengosongkan. Seed dan `uji/` tidak menulis kolom ini.
  - **Migrasi di staging:** terpasang 29 Okt 2026 lewat `npm run staging:migrasi`; `cek:rls` BERES. **Produksi belum.**

  - **Pengaman DB (keputusan 29 Okt 2026):** kolom `test_sessions.application_id` + indeks unik (NULL boleh banyak = parsial) + FK `SET NULL`, diisi data lama di migrasi `20261109100000_pengaman_audit`; `terbitkanLinkTes()` & `siapkanPindahInterview()` mengisinya di transaksi yang sama — commit `683ee8b`, `88cc82c`. **Terverifikasi di staging 29 Okt 2026** (`uji/audit/race-sesi.ts`, surat ditahan): 0/4 lamaran mendapat >1 sesi, 4/4 sesi mencatat `application_id`, dan sesi kedua untuk lamaran yang sama ditolak database (P2002).

### [BUG-002] Galat sementara pada `/time` menamatkan tes di layar kandidat, attempt tetap berjalan
- **Kategori:** Fungsional
- **Severity:** High
- **Status:** Terkonfirmasi (kode)
- **Lokasi:**
  - `src/app/t/[token]/test/[attemptId]/DiscRunner.tsx:70`
  - `PapiRunner.tsx:67`, `BelbinRunner.tsx:68`, `CfitRunner.tsx:191`, `KraepelinRunner.tsx:252`
  - `KraepelinGridRunner.tsx` (`tanya()`, ±baris 546)
- **Deskripsi:** `if (!res.ok) finish('timeup')`, jadi respons 5xx atau 429 apa pun dianggap "waktu habis". Runner langsung pindah ke `/done?reason=timeup` tanpa mengirim jawaban. Cabang `catch` (offline) justru sudah benar: ia terus berjalan dan mencoba lagi.
- **Langkah reproduksi:** Saat DISC/Kraepelin berjalan, buat `/time` mengembalikan 500 sekali (mis. pooler Supabase tersendat — CLAUDE.md mencatat ±4 dari 10 sambungan baru menggantung dari laptop HRD).
- **Diharapkan vs aktual:**
  - Diharapkan: runner tetap jalan dan mencoba lagi 15 detik kemudian.
  - Aktual: layar "selesai / waktu habis" tampil, sementara attempt masih `IN_PROGRESS` dan tenggat server terus berjalan.
- **Dampak:** Kandidat mengira tesnya sudah selesai. Di CFIT/Kraepelin sisa waktunya hangus, padahal IQ dan skala 1–7 dibandingkan antar orang. Kandidat yang membuka kembali halaman bisa melanjutkan, tapi hampir tidak ada yang melakukannya.
- **Rekomendasi:** Tutup hanya kalau status 403/404/409, atau `body.open === false`. Perlakukan 5xx/429 seperti cabang `catch`.
- **Status perbaikan: DIPERBAIKI** — commit `fa662ac`.
  - **Aturan:** `src/lib/waktu-sinkron.ts` (murni). Yang menutup hanya 403/404, karena hanya itu yang dikembalikan route `/time` untuk keadaan definitif, atau `open: false`. Selebihnya diulang dengan jeda 2, 5, lalu 10 detik.
  - **Hook dan pesan:** `KoneksiWaktu.tsx`. Pesan "Koneksi ke server terganggu…" muncul sesudah 2 kegagalan berturut-turut dan hilang begitu tersambung lagi. Dipasang di keenam runner.
  - **Verifikasi peramban:** `STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/waktu-500.ts`. Server Next berjalan di dalam proses skrip (`127.0.0.1:3210`), dan route `/time` dipaksa galat lewat Playwright.
    - Sebelum: di kelima runner aktif (DISC, PAPI, Belbin, Kraepelin kotak, CFIT), satu kali 500 langsung mengakhiri tes.
    - Sesudah: 500 sekali maupun terus-menerus tidak mengakhiri tes, pesan koneksi tampil, dan 403 tetap mengakhiri tes.
    - Kraepelin bentuk kolom sedang dimatikan sehingga tidak diuji lewat peramban; kodenya sama dan dikunci statis di `cek:sesi`, yang naik dari 72 ke 108 pemeriksaan.

### [BUG-003] Dependensi dengan kerentanan yang diketahui
- **Kategori:** Keamanan / Konfigurasi
- **Severity:** High (npm melabeli `next` sebagai critical)
- **Status:** Terkonfirmasi (`npm audit`)
- **Lokasi:** `package.json`

  | Paket | Terpasang | Advisory utama |
  |---|---|---|
  | `next` | 14.2.35 | DoS Server Components, cache poisoning redirect middleware, XSS App Router dengan CSP nonce, request smuggling di rewrites |
  | `postcss` (via next) | ≤8.5.22 | XSS `</style>`, pembacaan berkas lewat sourceMappingURL |
  | `nodemailer` | 7.0.13 | DoS pra-auth: regex & parsing balasan SMTP kuadratik |
  | `zod` | 3.25.76 | kehabisan memori pada koleksi terbatas yang sangat besar |
  | `nanoid`, `source-map-js`, `ip-address` | — | DoS / SSRF di kasus tepi; perbaikan non-mayor tersedia |

- **Langkah reproduksi:** `npm audit --omit=dev`
- **Dampak:** Sebagian besar advisory `next` menyangkut fitur yang tidak dipakai di sini (image optimizer `remotePatterns`, `beforeInteractive`, CSP nonce). DoS Server Components tetap relevan untuk aplikasi publik. Risiko `nodemailer` kecil karena server SMTP-nya milik sendiri.
- **Status perbaikan (branch `fix/bug-audit`): SEBAGIAN — menunggu keputusan.**
  - `postcss`: **Diperbaiki.** Root dinaikkan ke `^8.5.32`. Salinan 8.4.31 di dalam `next` diganti lewat `overrides` (`"next": { "postcss": "$postcss" }`), dan entri lock bersarangnya dibuang.
  - `nanoid`, `source-map-js`: ikut terbarui oleh `npm install` (versi non-mayor). Keduanya hilang dari audit.
  - `next`, `nodemailer`, `zod`: **tidak ada versi patch/minor yang aman.** 14.2.35, 7.0.13, dan 3.25.76 sudah yang terakhir di jalurnya. Perbaikannya hanya di versi mayor (Next 16, nodemailer 10, zod 4).
  - `ip-address`: **Diperbaiki** lewat `npm audit fix` tanpa `--force` (commit `76ed91f`). 10.5.0 → 10.7.5, dipakai `imapflow` › `socks`. Paket dev yang ikut naik versi non-mayor: `brace-expansion`, `js-yaml`, `postcss-selector-parser`.
  - Verifikasi: kerentanan produksi `npm audit --omit=dev` turun dari 8 ke 4 (`next`, `next-auth` — hanya karena bergantung pada `nodemailer` —, `nodemailer`, `zod`). Typecheck, `next build` (dengan `DATABASE_URL` palsu), serta 25 `cek:*` + 6 `verify:*` lolos sesudah setiap langkah.
  - Upgrade Next 16 / nodemailer 10 / zod 4: **ditunda ke branch terpisah** (keputusan pemilik, 28 Okt 2026).

#### Analisis paparan: advisory yang tersisa (28 Oktober 2026)

Sumber: `npm audit --json` dan halaman GHSA di GitHub. Paparan dinilai dari kode di commit ini.

**`next@14.2.35` — tiga advisory critical**

| Advisory | Isi | Diperbaiki di | Dipakai aplikasi? | Penilaian |
|---|---|---|---|---|
| **GHSA-p293-qw3h-jr36** / CVE-2026-75604 (CVSS 9.0) | RCE tanpa login lewat path traversal, **hanya untuk server yang berjalan di Windows** | 15.5.24 / 16.3.3 | Produksi di Vercel (Linux): **tidak terdampak**. **Laptop pengembang (Windows) terdampak** selama `npm run dev`, `dev:staging`, atau `uji:alur` menyala. Server `next dev`/`next start` mendengarkan semua antarmuka jaringan, jadi bisa dijangkau perangkat lain di wifi kantor. `scripts/dev-staging.ts:68` dan `scripts/uji-alur.ts` tidak membatasi hostname. | Terdampak (laptop). Advisory menyatakan tidak ada workaround selain upgrade. |
| **GHSA-2xp9-vwfh-vxw4** (CVSS 9.5, belum ada CVE) | RCE lewat `libheif` (dipakai `sharp`) saat Image Optimization memproses **AVIF** | 15.5.24 / 16.3.3 | `next/image` **tidak diimpor di mana pun** di `src/`. `sharp` **tidak terpasang** (`npm ls sharp` kosong). Tidak ada `images.remotePatterns`/`domains` di `next.config.mjs`, dan `public/` hanya berisi 1 jpg, 4 png, 1 mp3 — tidak ada AVIF. Endpoint `/_next/image` tetap aktif secara bawaan. | **Kemungkinan tidak terdampak.** Penyerang tidak punya cara menyodorkan AVIF ke optimizer. |
| **GHSA-2464-fhr4-w9xw** (CVSS 9.5) | RCE di pustaka Image Optimization saat memproses **SVG**, di Linux glibc | 15.5.28 / 16.4.1 | Sama dengan di atas: tanpa `next/image`, tanpa `sharp`, tanpa SVG di `public/`, tanpa `dangerouslyAllowSVG`. | **Kemungkinan tidak terdampak.** |

**Status mitigasi (disetujui pemilik 28 Okt 2026, semuanya dikerjakan):**

| Mitigasi | Commit | Verifikasi |
|---|---|---|
| Server lokal hanya di `127.0.0.1` (`npm run dev`/`start`, `dev:staging`, `uji:alur`) | `54703a5` | `netstat`: LISTENING `127.0.0.1:39200`; permintaan dari IP LAN ditolak |
| `images: { unoptimized: true }` | `e10ea6d` | `/_next/image?url=/brand/…png`: 200 `image/png` sebelum, **404** sesudah |
| `alamatEmailAman()` + `.max()` pada skema masukan + K2 dikeraskan | `1804660` | `cek:lingkungan` 73 → 102 pemeriksaan |

Catatan K2 (`1804660`): payload advisory nodemailer dicoba ke kode **lama**. Tidak ada satu pun bentuk yang lolos pemeriksa lama lalu dibaca nodemailer 7.0.13 ke alamat di luar daftar izin. Selisih yang ditemukan (`y@infarm.co.id (a (b) x@gmail.com)` dibaca nodemailer sebagai `x@gmail.com)`) sudah ditolak kode lama. Jadi celahnya **tidak tereproduksi**; perubahan ini pengerasan: alamat yang diserahkan ke nodemailer kini alamat hasil pemeriksaan, bukan teks aslinya. Validasi email tetap longgar untuk alamat sehari-hari, sesuai keputusan di `screening.ts` (`emailSah`); yang ditolak hanya karakter khusus pengurai alamat.

Usulan semula:

1. **Ikat server lokal ke `127.0.0.1`** (`-H 127.0.0.1`) di `dev-staging.ts` dan `uji-alur.ts`, serta `npm run dev`. Ini menutup paparan GHSA-p293 dari jaringan. Perubahan tiga baris, tanpa efek ke produksi.
2. **Matikan Image Optimization**: `images: { unoptimized: true }` di `next.config.mjs`, dan/atau tolak `/_next/image` di middleware (404). Aman karena tidak ada satu pun pemakai `next/image`. Ini menghapus permukaan serangan kedua advisory gambar, bukan hanya mengandalkan "tidak ada AVIF/SVG".
3. **Tidak memasang `sharp`.** Kalau kelak dipasang, versinya harus ≥ 0.35.5 (anjuran GHSA-2464).

Advisory `next` high/moderate lain yang relevan:

- **Kena:** DoS pada React Server Components (GHSA-h25m-26qc-wcjf, GHSA-q4gf-8mx6-v5v3, GHSA-8h8q-6873-q5fj). Seluruh aplikasi memakai App Router + RSC. Tidak ada mitigasi tanpa upgrade; paling jauh pembatasan laju di Vercel Firewall.
- **Tidak berlaku:**
  - Advisory Server Actions — tidak ada `'use server'` di `src/`.
  - Rewrites — `next.config.mjs` hanya punya `redirects()`.
  - Pages Router + i18n — tidak dipakai.
  - WebSocket / custom server — tidak ada.
  - XSS dengan CSP nonce — belum ada CSP, lihat BUG-026.
  - `beforeInteractive` — `next/script` tidak dipakai.

**`nodemailer@7.0.13`** (high terutama: DoS kuadratik `addressparser`, pembacaan berkas lewat opsi `raw`, sertifikat OAuth2):

- `raw` hanya dipakai internal: buffer hasil `MailComposer` di `mailer.ts:102`, bukan dari masukan pengguna.
- Tidak memakai OAuth2, DKIM, maupun header `List-*`.
- SMTP memakai port 465 (TLS langsung, `mailer.ts:56`), jadi DoS dari server/MITM yang membalas berbahaya praktis tertutup.
- Alamat tujuan sampai ke `addressparser` dari isian HRD atau kandidat yang dibatasi 200 karakter. DoS kuadratik atas 200 karakter tidak berarti.
- Satu catatan: GHSA-cc9r-2j5m-2m83 / GHSA-8c8m-p3m8-cjg8 (komentar RFC 5322 mengecoh validasi domain) **bisa mengecoh daftar izin tujuan staging (K2)**. `tujuanUjiDiizinkan()` memeriksa teks mentah, sedangkan nodemailer mem-parse ulang, sehingga alamat seperti `x@evil.com (y@infarm.co.id)` bisa lolos. Hanya di staging, dan hanya dari isian HRD.
- Mitigasi: tolak alamat yang memuat `(`, `)`, `<`, `>`, `,`, `;`, `"` sebelum `tujuanUjiDiizinkan()` dan sebelum dikirim ke nodemailer.
- **Penilaian: paparan rendah.**

**`zod@3.25.76`** (GHSA-mrhx-c7xc-m3w5, kehabisan memori saat memvalidasi koleksi berbatas yang sangat besar):

- Body permintaan dibatasi platform Vercel (±4,5 MB), dan 36 dari 38 `z.array()` sudah ber-`.max()`.
- Dua sisanya `api/hrd/psikotes/norma/route.ts:62` (admin) dan `api/hrd/simulasi/route.ts:17` (HRD), keduanya di balik login.
- Mitigasi: tambahkan `.max()` pada dua array itu.
- **Penilaian: paparan rendah.**
- **Rekomendasi:**
  1. Jalankan `npm audit fix` untuk perbaikan non-mayor (`nanoid`, `source-map-js`, `ip-address`).
  2. Cek apakah ada rilis patch 14.2.x yang menutup advisory DoS RSC. Kalau tidak ada, rencanakan naik ke Next 15 sebagai pekerjaan tersendiri.
  3. Naik `nodemailer` ke 10.x terpisah, lalu uji `cek:mail` dan `cek:surat`.
  4. **Abaikan usulan `next-auth@1.12.1`** — npm salah baca; itu versi yang jauh lebih tua.
  5. Jangan jalankan `npm audit fix --force`.

### MEDIUM

### [BUG-004] Dua "Mulai" yang bersamaan menimpa tenggat & benih soal Kraepelin
- **Kategori:** Data (race condition)
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/lib/candidate-session.ts` `startAttempt()`, dan `start/route.ts:33-42`
- **Deskripsi:** Status dan `soalSeed` dibaca di luar transaksi, lalu `tx.testAttempt.update` ditulis tanpa syarat `status = NOT_STARTED`. Dua permintaan yang sama-sama membaca NOT_STARTED masing-masing membuat `benihBaru()`, dan yang terakhir menang. Dari dua tab, dua attempt berbeda juga bisa sama-sama lolos `bolehBukaAttempt` dan berjalan bersamaan.
- **Langkah reproduksi:** Kirim dua `POST …/attempt/{id}/start` bersamaan untuk attempt Kraepelin kotak.
- **Diharapkan vs aktual:**
  - Diharapkan: benih diberikan sekali dan tidak pernah ditimpa — aturan tertulis di CLAUDE.md.
  - Aktual: tab yang dirender lebih dulu bisa menampilkan kotak dari benih A, sementara penilaian (`scoring/run.ts:125`) memakai benih B.
- **Dampak:** Seluruh jawaban kandidat dinilai terhadap kotak yang tidak pernah ia lihat, tanpa error. Peluangnya kecil, tapi akibatnya hasil palsu. Audit "hitung ulang" tidak menangkapnya karena engine dan benih tersimpan saling cocok.
- **Rekomendasi:** `updateMany({ where: { id, status: NOT_STARTED } })`. Kalau count 0, baca ulang dan kembalikan baris yang ada. Periksa "tidak ada attempt lain IN_PROGRESS" di dalam transaksi.
- **Status perbaikan: DIPERBAIKI** — commit `7fef590` (kode) dan `ba81cea` (indeks `test_attempts_satu_berjalan_per_sesi`, sudah di staging, **belum di produksi**).
  - **`startAttempt()`:** status, tenggat, dan benih ditulis dengan `updateMany … WHERE status = NOT_STARTED`. Yang kalah tidak menulis apa pun dan menerima baris pemenang, sehingga benihnya tidak pernah ditimpa.
  - **Route `start`:** P2002 dari indeks diterjemahkan menjadi `MulaiDitolakError`, yang dijawab **409 `ADA_YANG_BERJALAN`**.
  - **`grantExtraTime()`:** P2002 saat membuka kembali tes selagi tes lain berjalan menjadi `SessionActionError` yang terbaca HRD. Ini menutup juga butir ketiga BUG-032.
  - **Verifikasi:** `uji/audit/race-sesi.ts` ke staging, 8 percobaan.

    | Uji | Sebelum | Sesudah |
    |---|---|---|
    | Benih soal ditimpa (004a) | 8/8 | 0/8 |
    | Galat P2002 mentah, jadi 500 (004b) | 8/8 | 0/8 |
    | Tambah waktu bentrok (004c) | — | ditolak rapi dengan `SessionActionError` |

    Indeks saja (sebelum kode diperbaiki) sudah mencegah dua attempt berjalan bersamaan, tapi penolakannya muncul sebagai galat 500. Pengunci statis ada di `cek:sesi`.

### [BUG-005] "Tidak lolos" bisa tercatat dan disurati dua kali
- **Kategori:** Data / Fungsional
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:**
  - `src/app/api/hrd/lamaran/[id]/route.ts:479-603`
  - `src/app/api/hrd/sessions/[sessionId]/route.ts:660-760`
  - `src/lib/sessions.ts` `setHiringDecision()`
- **Deskripsi:** Ada dua jalur, dengan sebab berbeda:
  - **Progress rekrutmen:** `pilihTidakLolos` dievaluasi sebelum transaksi, dan di dalam `denganRiwayat` tab sebelum aksi tidak dibandingkan ulang. Dua permintaan yang bersamaan sama-sama lolos dan sama-sama memanggil `kabariPenolakan`.
  - **DECIDE di halaman sesi:** REJECTED → REJECTED diterima tanpa pemeriksaan. Klik kedua biasa sudah cukup, tidak perlu race.
- **Langkah reproduksi:** Halaman sesi → putuskan "Tidak lolos" → ulangi keputusan yang sama (atau kirim ulang permintaannya).
- **Diharapkan vs aktual:**
  - Diharapkan: keputusan yang sama tidak mengirim surat lagi.
  - Aktual: surat penolakan kedua berangkat dan baris riwayat `tidak_lolos` bertambah.
- **Dampak:** Kandidat menerima dua surat penolakan, dan jatah email terpakai ganda.
- **Rekomendasi:**
  - Di dalam transaksi, wajibkan `riwayat.sebelum.get(id)?.tab === tahapKeluar` (kalau tidak, 409).
  - Di `setHiringDecision`, tolak keputusan yang sama dengan keputusan sekarang, atau lewati surat bila `hiringDecision` sebelumnya sudah REJECTED.

- **Status perbaikan: DIPERBAIKI** — commit `4daaaf3`.
  - **Progress rekrutmen:** route lamaran membandingkan tab yang dibaca di bawah kunci (`riwayat.sebelum`) dengan tab yang dibaca sebelum transaksi. Kalau sudah berubah: 409, sebelum apa pun ditulis atau dikirim.
  - **`setHiringDecision()`:** menulis bersyarat "keputusan belum sama". Keputusan yang sudah tercatat menghasilkan `SessionActionError` (409), dan surat penolakan tidak berangkat.
  - **Verifikasi:** `uji/audit/tolak-ganda.ts` lewat route HRD sungguhan, 5 percobaan. Sebelum: 5/5 surat ganda di kedua jalur dan 5/5 riwayat ganda. Sesudah: 0/5, dan permintaan kedua dijawab 409.

### [BUG-006] DECIDE tidak punya penjaga tahap di server
- **Kategori:** Fungsional / Keamanan (logika bisnis)
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/app/api/hrd/sessions/[sessionId]/route.ts:660`, `src/lib/sessions.ts` `setHiringDecision()`
- **Deskripsi:** `setHiringDecision` hanya memeriksa "ada tes yang selesai". CLAUDE.md menyatakan tahap interview ke belakang tidak boleh mengubah nasib orangnya. Layar (`bacaSaja`) memang menyembunyikan tombolnya, tapi server menerima keputusan apa pun:
  - `decision: null` mencabut keputusan untuk kandidat yang sudah dijadwalkan interview, sementara jadwal dan undangan yang sudah terkirim tetap.
  - REJECTED untuk kandidat di Offering/Bergabung diterima.
- **Langkah reproduksi:** `POST /api/hrd/sessions/{id}` `{ action: 'DECIDE', decision: 'REJECTED', alasanKode: … }` untuk sesi yang `hiringProgress`-nya sudah berisi penawaran.
- **Diharapkan vs aktual:**
  - Diharapkan: 409.
  - Aktual: kandidat pindah ke Tidak lolos dan menerima surat penolakan.
- **Dampak:** Hanya HRD yang login yang bisa memicunya, jadi ini soal salah klik atau skrip, bukan serangan. Tetapi akibatnya surat yang tidak bisa ditarik.
- **Rekomendasi:** Baca `riwayat.sebelum`, dan tolak DECIDE kalau tab sudah lewat PSIKOTES/TES_TEKNIS atau ada penawaran/hasil interview. Polanya sama dengan `pilihTidakLolos`.

- **Status perbaikan: DIPERBAIKI** — commit `f72b93f` (keputusan HRD 29 Okt 2026).
  - **Aturan:** `TAB_BOLEH_PUTUSKAN` = Psikotes dan Tes teknis (`tahap.ts`). Route DECIDE membaca tab di bawah kunci dan menolak (409) di luar daftar itu dengan `pesanKeputusanTerkunci()`.
  - **Layar:** panel keputusan di halaman sesi menampilkan kalimat yang sama sebagai pengganti tombol Ubah/Cabut, dan baca-saja di Tinjau hasil membaca daftar yang sama.
  - **Asumsi:** sesi tanpa lamaran tidak punya tab, jadi tidak dibatasi.
  - **Verifikasi:** `uji/audit/keputusan-tahap.ts`.
    - Kode lama: di tab Interview, DECIDE REJECTED dijawab 200 dan surat penolakan berangkat; "cabut" dijawab 200 dan menarik kandidat ke Psikotes.
    - Kode baru: keduanya 409, tanpa surat. Kontrol di tab Psikotes tetap 200.
  - **Kemungkinan fitur (belum dibuat):** "koreksi oleh admin dengan alasan tercatat" — jalur pengecualian untuk mengubah keputusan di tahap sesudahnya, dengan alasan wajib dan catatan di `review_logs`.

### [BUG-007] Login HRD tanpa pembatasan percobaan, dan waktu respons membocorkan email terdaftar
- **Kategori:** Keamanan
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/lib/auth.ts:38-48`
- **Deskripsi:**
  - Kalau email tidak ada atau akun nonaktif, `authorize()` langsung `return null`. Kalau email ada, ia menjalankan bcrypt 12 rounds (±200 ms+). Selisih waktu itu membedakan email terdaftar dari yang tidak.
  - Tidak ada batas percobaan per IP maupun per akun.
- **Langkah reproduksi:** Kirim berulang `POST /api/auth/callback/credentials` dengan token CSRF NextAuth, lalu bandingkan waktu respons untuk email ada vs tidak ada.
- **Dampak:** Penyerang bisa mengenumerasi akun HRD, lalu menebak password tanpa batas. Akun-akun itu memegang seluruh data psikometri pelamar.
- **Rekomendasi:**
  - Jalankan `compare()` terhadap hash tiruan saat user tidak ditemukan.
  - Tambahkan pembatas per email + IP: tabel penghitung, atau Vercel KV/Upstash. Kunci sementara setelah N kali gagal.

- **Status perbaikan: SEBAGIAN** — commit `9b7eba9`.
  - **Selisih waktu: DIPERBAIKI.** Email tidak terdaftar atau akun nonaktif tetap menjalankan bcrypt 12 rounds terhadap `HASH_TIRUAN`. `uji/audit/login-waktu.ts` (login NextAuth sungguhan, 12 ulangan): median selisih sebelum **340 ms**, sesudah **23 ms**.
  - **Batas percobaan login: BELUM** — butuh keputusan. Di Vercel, penghitungnya harus tersimpan di luar memori function, yang berarti kolom atau tabel baru (perubahan skema) atau layanan luar (Vercel KV/Upstash). Sesudah perbaikan, 15 password salah berturut-turut masih dijawab biasa.

  - **Status: DIPERBAIKI** — batas percobaan (keputusan 29 Okt 2026), commit `683ee8b` (tabel `percobaan_login`), `9f3c22d`; verifikasi di bawah. 5 gagal/15 menit per email ATAU 20 gagal/15 menit per IP → ditahan 15 menit (bukan kunci permanen); login berhasil menghapus hitungan email; baris > 24 jam dibuang. Jalur ditahan tidak membaca tabel akun dan tetap menjalankan bcrypt tiruan, jadi pesan & waktunya sama untuk email terdaftar maupun tidak. Pengunci murni di `cek:masuk`.
  - **Verifikasi staging** (`uji/audit/login-batas.ts`, menggantikan `login-waktu.ts`; akun HRD uji sendiri): percobaan ke-6 dengan password BENAR ditahan; pesan ditahan sama untuk email terdaftar & tidak; selisih median waktu 21 ms (belum ditahan) dan −8 ms (ditahan), 20 sampel per sisi — sebelum perbaikan 340 ms; login berhasil mengosongkan hitungan email; percobaan ke-21 dari satu IP ditahan; catatan 25 jam terhapus.
  - **Ongkos:** tiap percobaan login menambah 4 kueri kecil (buang lama, 2 hitung, tulis gagal). Dari laptop ke Supabase ±1,5 dtk per login; di Vercel `sin1` (dekat database) beberapa ms.
  - **IP di Vercel:** dipakai `x-vercel-forwarded-for`, cadangannya `x-forwarded-for` (alamat pertama), lalu `x-real-ip`. Menurut dokumentasi Vercel (Request headers), Vercel **menimpa** `x-forwarded-for` dan tidak meneruskan nilai dari luar — jadi tidak bisa dipalsukan klien; `x-vercel-forwarded-for` isinya sama dan tetap ada walau ada proxy di depan Vercel. Di luar Vercel (laptop, staging lokal) header tidak dipercaya dan IP dicatat `lokal` — batas per email tetap berlaku.

### [BUG-008] Penyimpanan jawaban yang tiba tidak berurutan bisa menimpa jawaban lebih baru
- **Kategori:** Data
- **Severity:** Medium
- **Status:** Dugaan
- **Lokasi:**
  - `src/app/api/candidate/[token]/attempt/[attemptId]/answer/route.ts`: `rawResponse.upsert` tanpa penanda urutan.
  - Penyimpanan "kirim-dan-lupakan" di runner: DISC `select()` (paling lalu kurang), alokasi poin Belbin, CFIT bagian 2 (dua huruf).
- **Deskripsi:** DISC mengirim `{most:A, least:null}` lalu `{most:A, least:B}`. Kalau yang kedua selesai lebih dulu di lambda lain, yang tersimpan justru `least:null`.
- **Langkah reproduksi:** Jaringan lambat dan tidak stabil, lalu memilih "paling" dan "kurang" dengan sangat cepat.
- **Diharapkan vs aktual:**
  - Diharapkan: jawaban terakhir yang tersimpan.
  - Aktual: layar menunjukkan blok lengkap, tapi server menolak kirim (403 `BELUM_LENGKAP`). Di CFIT, jawaban dua huruf bisa tersimpan satu huruf dan dihitung salah.
- **Dampak:** Kandidat terhalang mengirim tanpa tahu sebabnya, atau skor CFIT turun.
- **Rekomendasi:** Kirim nomor urut per soal dari klien dan abaikan tulisan yang lebih tua (update bersyarat). Cara lain: antrekan penyimpanan per soal di klien.

- **Status: TERKONFIRMASI lalu DIPERBAIKI** — commit `8e67cac` (dulu berstatus Dugaan).
  - **Perbaikan:** `src/lib/simpan-berurut.ts` (murni). Selama satu soal masih menunggu jawaban server, pilihan berikutnya untuk soal itu ditahan, dan hanya yang terakhir yang dikirim sesudahnya; soal lain tetap serentak. Dipasang di DISC, PAPI, Belbin, dan CFIT. Server tidak diubah.
  - **Verifikasi:** `uji/audit/jawaban-urutan.ts` lewat peramban: DISC, dengan `/answer` pertama ditahan 2,5 detik. Kode lama: 3/3 tersimpan `{most:A, least:null}`. Kode baru: 0/3. Pengunci murni ada di `cek:sesi`.
  - **Batasan:** urutan dijaga per tab peramban. Dua tab yang mengerjakan soal yang sama bersamaan tetap "yang terakhir tiba yang menang".

  - **Keterbatasan yang diterima (keputusan 29 Okt 2026):** dua tab peramban yang mengerjakan soal yang sama bersamaan tetap "yang terakhir tiba menang". Tidak diperbaiki; kandidat normal memakai satu tab.

### [BUG-009] Jawaban bisa tertulis setelah attempt ditutup dan dinilai
- **Kategori:** Data (race condition)
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `answer/route.ts` (cek `status === IN_PROGRESS` ±baris 45, upsert jauh sesudahnya), dan `closeAttempt()`
- **Deskripsi:** `closeAttempt` bisa berjalan di antara pengecekan dan penulisan. Contohnya pengiriman otomatis Kraepelin pada 8:00: menekan angka pada 7:59,9 mengirim `simpan()` dan `kirim()` berdempetan.
- **Langkah reproduksi:** Kraepelin kotak, jawab tepat sebelum waktu habis.
- **Diharapkan vs aktual:**
  - Diharapkan: jawaban sesudah penutupan ditolak.
  - Aktual: `raw_responses` mendapat baris yang tidak dipakai hasil tersimpan. Tampilan Jawaban (M4) akan berbunyi "TIDAK COCOK" palsu.
- **Dampak:** Audit hitung ulang memberi alarm palsu. Attempt TIMEOUT juga bisa ditandai EXPIRED padahal punya jawaban.
- **Rekomendasi:** Dalam satu transaksi, `SELECT … FOR UPDATE` pada `test_attempts`, periksa ulang status, baru tulis jawaban.

- **Status perbaikan: DIPERBAIKI** — commit `19c12d4`.
  - **Route `answer`:** menulis di belakang kunci baris attempt (`SELECT … FOR UPDATE`) dan membaca ulang statusnya di bawah kunci; kalau bukan IN_PROGRESS, jawabannya 409 `CLOSED`.
  - **`closeAttempt()`:** mengunci baris yang sama dan menghitung jawaban di bawah kunci itu. Keputusan AUTO_SUBMITTED atau EXPIRED tidak lagi diambil dari hitungan basi.
  - **Verifikasi:** `uji/audit/jawab-sesudah-tutup.ts` (jawaban HTTP vs `closeAttempt` serentak, jeda acak 0–400 ms). Sebelum: 12/12 tersimpan sesudah ditutup. Sesudah: 0/12. Kontrol: jawaban normal tetap tersimpan.

### [BUG-010] "Tambah waktu" tidak bekerja seperti yang diharapkan HRD pada CFIT & Kraepelin kotak
- **Kategori:** Fungsional
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/lib/sessions.ts:560` (`grantExtraTime`), `src/app/t/[token]/test/[attemptId]/page.tsx` (`terpakaiDetik`)
- **Deskripsi:**
  - **CFIT:** yang dimajukan hanya `deadlineAt` attempt. Tenggat setiap `attempt_sections` sudah lewat, dan bagian yang sudah dimulai tidak bisa dimulai lagi. Runner langsung mengirim otomatis lagi, sekarang sebagai MANUAL, lalu dinilai ulang. Kandidat tidak mendapat waktu apa pun.
  - **Kraepelin kotak:** jam klien dihitung dari `durationSeconds(660) − sisa` terhadap 480 detik tetap. Menit tambahan pilihan HRD tidak sesuai dengan yang dialami kandidat; misalnya tambahan lebih dari 11 menit justru mengembalikan 8 menit penuh.
- **Langkah reproduksi:** Beri tambahan waktu untuk tes CFIT yang sudah habis, lalu buka link kandidat.
- **Dampak:** HRD mengira memberi waktu tambahan, padahal tidak. Atau tambahan itu bekerja tak terduga dan menyentuh angka yang dibandingkan antar orang.
- **Rekomendasi:** Untuk kedua metode ini, tolak `grantExtraTime` atau jelaskan di layar. Kalau memang dibutuhkan, rancang semantik per bagian / per tempo bersama HRD. Ini keputusan bisnis, bukan sekadar perbaikan kode.

- **Status perbaikan: DIPERBAIKI** — commit `e312230` (keputusan HRD 29 Okt 2026).
  - **Aturan:** `tambahWaktuDitolak()` di `attempt-status.ts` berlaku untuk CFIT dan kedua bentuk Kraepelin. `grantExtraTime()` menolak (409) dengan penjelasan "waktu baku per bagian".
  - **Layar:** halaman sesi mengganti tombol "Tambah waktu" dengan kalimat yang sama.
  - **Verifikasi:** `uji/audit/tambah-waktu.ts` lewat route EXTRA_TIME. Kode lama: CFIT dan Kraepelin kotak dijawab 200, baik saat berjalan maupun tertutup. Kode baru: 409. PAPI (kontrol) tetap 200.

### [BUG-011] Dua kali "Kirim prescreening" cepat: dua email, dan link di email pertama sudah mati
- **Kategori:** Data (race condition)
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/lib/screening-link.ts:326-364` (`terbitkanTautan`), dipanggil dari `api/hrd/kiriman/route.ts:603-660`
- **Deskripsi:** Permintaan kedua masih melihat tab Lolos CV, jadi lolos pemeriksaan. Ia lalu mematikan tautan yang baru dibuat permintaan pertama dan menerbitkan yang baru. Keduanya mengirim email.
- **Langkah reproduksi:** Kirim `KIRIM` PRESCREENING (mode aplikasi, EMAIL) dua kali bersamaan.
- **Diharapkan vs aktual:**
  - Diharapkan: yang kedua ditolak atau digabung.
  - Aktual: dua email; email yang sampai lebih dulu bisa berisi link yang terbaca "kedaluwarsa".
- **Dampak:** Kandidat bingung, mengira linknya rusak, lalu diam.
- **Rekomendasi:** Di dalam transaksi, tolak kalau ada tautan PRESCREENING `MENUNGGU` yang belum kedaluwarsa, kecuali permintaannya membawa tanda "kirim ulang" atau id tautan yang dilihat layar.

- **Status perbaikan: DIPERBAIKI** — commit `f99ab0e`.
  - **Perbaikan:** `terbitkanTautan()` bekerja di transaksi yang sudah mengunci baris lamaran. Tautan PRESCREENING atau UJIAN sejenis yang masih hidup dan terbit kurang dari 60 detik lalu (`JEDA_KIRIM_ULANG_DETIK`) menghasilkan 409. "Kirim ulang" yang disengaja tetap boleh sesudah jedanya, dan tautan FORM tidak tersentuh.
  - **Verifikasi:** `uji/audit/prescreening-ganda.ts` (lowongan mode aplikasi). Sebelum: 4/4 dua surat dan tautan pertama mati. Sesudah: 0/4. Kontrol kirim ulang sesudah jeda: 200.

### [BUG-012] Jendela (Modal) tertutup sendiri saat seleksi teks dilepas di luar kartu
- **Kategori:** UI
- **Severity:** Medium
- **Status:** Terkonfirmasi (semantika event DOM; belum dicoba di peramban)
- **Lokasi:** `src/app/hrd/_ui/Modal.tsx:146-160`
- **Deskripsi:** Latar menutup jendela lewat `onClick`, dan kartu menahannya dengan `stopPropagation`. Kalau tombol tetikus ditekan di dalam kartu tapi dilepas di latar, peramban mengirim `click` ke leluhur bersama mereka, yaitu latar. Handler kartu tidak terpanggil, jadi `tutup()` jalan. Komentar di baris 157 mengklaim kasus ini sudah dicegah; nyatanya belum.
- **Langkah reproduksi:**
  1. Buka "Tidak lolos" atau "Tinjau jawaban", lalu ketik catatan.
  2. Seret untuk memilih teks di kotak catatan, dan lepaskan tetikus di luar kartu.
- **Diharapkan vs aktual:**
  - Diharapkan: jendela tetap terbuka.
  - Aktual: jendela tertutup dan isian hilang.
- **Dampak:** Catatan HRD yang sudah diketik hilang.
- **Rekomendasi:** Simpan `mouseDownDiLatar = e.target === e.currentTarget` pada `onMouseDown` latar, dan tutup hanya kalau mousedown dan click sama-sama di latar.

- **Status perbaikan: DIPERBAIKI** — commit `387273b`.
  - **Perbaikan:** Modal hanya menutup kalau `mousedown` dan `click` sama-sama di latar (`tekanDiLatar`).
  - **Verifikasi:** `uji/audit/modal-seret.ts` lewat peramban (jendela Input lamaran). Sebelum: jendela tertutup dan isian hilang. Sesudah: tetap terbuka. Kontrol: klik biasa di latar tetap menutup.

### [BUG-013] Modal tanpa pengelolaan fokus
- **Kategori:** Aksesibilitas
- **Severity:** Medium
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/app/hrd/_ui/Modal.tsx` (tidak ada satu pun `focus`)
- **Deskripsi:** Fokus tidak dipindah ke dalam jendela saat dibuka, Tab tidak dikurung di dalamnya, dan fokus tidak dikembalikan ke pembuka saat ditutup. `aria-label` juga `undefined` kalau `judul` berupa ReactNode tanpa `label`.
- **Langkah reproduksi:** Buka jendela apa pun, lalu tekan Tab berulang. Fokus berjalan ke halaman di belakang lapisan gelap.
- **Dampak:** Pengguna papan ketik dan pembaca layar tersesat, apalagi pada jendela bertumpuk (Tidak lolos di atas Tinjau).
- **Rekomendasi:** Saat dipasang, fokuskan elemen pertama (atau kartu dengan `tabIndex=-1`). Kurung Tab/Shift+Tab, kembalikan `document.activeElement` saat dilepas, dan pakai `aria-labelledby` ke id judul.

### LOW

- **Status perbaikan: DIPERBAIKI** — commit `04ba58b`.
  - **Modal:**
    - fokus masuk ke dalam jendela saat dibuka;
    - Tab dan Shift+Tab dikurung di jendela paling atas;
    - fokus kembali ke pembuka saat ditutup;
    - dialog tanpa label teks dinamai judulnya lewat `aria-labelledby`.
  - **`InputLamaran`:** tidak lagi mengganti tombol pembukanya dengan jendela, supaya fokus punya tempat kembali.
  - **Verifikasi:** `uji/audit/modal-fokus.ts` lewat peramban. Sebelum: fokus tetap di halaman, 35/40 Tab keluar, Esc tidak mengembalikan fokus, dan dialog tanpa nama. Sesudah: semuanya sesuai.
  - **Catatan:** pemakai Modal lain yang juga mengganti tombol pembukanya tidak mendapat fokus kembali. Modal tidak memfokuskan elemen yang sudah lepas dari DOM.

### [BUG-014] Email tautan ujian (tes teknis) tidak melewati batas jatah email, dan menyebut posisi dengan cara lain
- **Kategori:** Fungsional
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/app/api/hrd/screening/tautan/route.ts:119-170`
- **Deskripsi:**
  - Sejak 27 Oktober email ujian dicatat di `kiriman_kandidat`, tapi route ini tidak memanggil `periksaJatahEmail()`. Pengiriman massal bisa menembus 150/jam.
  - Posisi ditulis `position?.name ?? positionApplied`, bukan `sebutanPosisi()` — CLAUDE.md melarang penyusunan sendiri.
- **Langkah reproduksi:** Kirim tautan ujian massal ke lebih dari 150 kandidat dalam satu jam.
- **Dampak:** Jatah hosting 200/jam, yang dipakai bersama sistem Infarm lain, bisa terkuras. Sebutan posisi juga bisa berbeda dari tabel dan email lain.
- **Rekomendasi:** Panggil `periksaJatahEmail()` sebelum `terbitkanTautan` kalau `kirimEmail` aktif, dan pakai `sebutanPosisi(...).teks`.

- **Status: DIPERBAIKI** — `ff5bfd7` — `periksaJatahEmail()` sebelum tautan terbit; posisi lewat `sebutanPosisi()`. Staging `uji/audit/jatah-ujian.ts` (jatah 150/150 dipenuhi kiriman tiruan): sebelum 200 + tautan + 1 surat; sesudah 409, 0 tautan, 0 surat.

### [BUG-015] Pesan galat internal dikembalikan ke browser
- **Kategori:** Keamanan (kebocoran informasi)
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:**
  - `api/hrd/lamaran/[id]/route.ts:1120`
  - `api/hrd/kiriman/route.ts:330`
  - `lamaran/manual/route.ts:304,337`
  - `lamaran/sync/route.ts:27`
  - `lowongan/[id]/route.ts:592`
  - `api/hrd/simulasi/route.ts` (500)
  - `mailbox.ts:498` (502)
- **Deskripsi:** Pola `error instanceof Error ? error.message : …` mengembalikan pesan Prisma (nama tabel/kolom, P2002), nodemailer, atau imapflow apa adanya, dan sering dengan status 400.
- **Langkah reproduksi:** Picu galat database (mis. pelanggaran unik) pada salah satu aksi.
- **Dampak:** Hanya HRD yang login yang melihatnya. Kebocorannya kecil, tapi galat server terbaca sebagai "isian salah".
- **Rekomendasi:** Hanya teruskan pesan dari kelas galat domain (`AksiLamaranError`, `SessionActionError`, …). Selebihnya dicatat di log, dan klien mendapat 500 dengan pesan umum.

- **Status: DIPERBAIKI** — `2a0ca2f` — `src/lib/galat-klien.ts`: galat Prisma & jaringan berkode `E…` → 500 + kalimat umum (sebab di log); pesan domain tetap. 16 route HRD + mailbox (galat Prisma saja; pesan IMAP tetap petunjuk HRD). Staging `uji/audit/galat-bocor.ts` (P2025 sungguhan): pola lama 400 berisi `prisma.application.update()` + path berkas server; baru 500 kalimat umum. Jalur HTTP yang memicu galat Prisma dengan pasti tidak ditemukan (route sudah memeriksa rujukannya); muncul pada balapan/database tersendat.

### [BUG-016] `?hal=Infinity` membuat halaman Progress rekrutmen galat
- **Kategori:** Fungsional
- **Severity:** Low
- **Status:** Terkonfirmasi (kode + semantika JS)
- **Lokasi:** `src/app/hrd/lamaran/page.tsx:356`
- **Deskripsi:** `Math.max(1, Math.floor(Number('Infinity')) || 1)` = `Infinity`, sehingga `skip: Infinity` ditolak Prisma.
- **Langkah reproduksi:** Buka `/hrd/lamaran?tab=LOLOS_CV&hal=Infinity`.
- **Diharapkan vs aktual:**
  - Diharapkan: daftar kosong / halaman terakhir.
  - Aktual: halaman galat.
- **Dampak:** Kecil; hanya dari alamat yang diketik orang.
- **Rekomendasi:** `Number.isFinite(n) ? Math.min(n, 100000) : 1`.

- **Status: DIPERBAIKI** — `b3e4f85` — staging `uji/audit/alamat-ganjil.ts`: sebelum `hal=Infinity`/`1e309` di Belum screening & Tidak lolos → 500 (4/18); sesudah 18/18 status 200.

### [BUG-017] Impor CSV Glints: tanpa batas waktu, P2002 tidak ditangani, isi sel tidak dibatasi
- **Kategori:** Data / Performa
- **Severity:** Low
- **Status:** Dugaan
- **Lokasi:** `src/lib/applications.ts:149-221`, `api/hrd/lamaran/impor/route.ts` (tanpa `maxDuration`)
- **Deskripsi:**
  - Sampai 2000 baris, masing-masing beberapa round-trip berurutan; berkas besar kemungkinan kena batas waktu function.
  - Dua impor bersamaan memicu P2002 yang tidak ditangkap, jadi 500 di tengah jalan.
  - Panjang sel (nama, telepon, `rawData`) tidak dibatasi.
- **Langkah reproduksi:** Impor CSV 2000 baris dari koneksi lambat, atau impor berkas yang sama dari dua tab.
- **Dampak:** Data tetap aman berkat kunci `source+externalId`, tapi HRD tidak menerima ringkasan.
- **Rekomendasi:** Set `maxDuration`, proses per batch atau `createMany({ skipDuplicates })`, tangkap P2002 sebagai "dilewati", dan batasi panjang sel (mis. 500) di zod.

- **Status: DIPERBAIKI** — `199ce9e` — P2002 = dilewati, sel dibatasi (200/100/2000), pencocokan posisi sekali per ketikan, `maxDuration = 300`. Staging `uji/audit/impor-ganda.ts`: sebelum 200 + 500, nama 5.012 huruf tersimpan; sesudah 200 + 200 (15 masuk / 15 dilewati), nama 200 huruf.

### [BUG-018] Dua penarikan email bersamaan menggagalkan satu batch
- **Kategori:** Data
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/lib/mailbox.ts:389-463`
- **Deskripsi:** "Tarik email" manual bersamaan dengan cron (atau HRD lain): keduanya lolos `sudahAda`, `create` kedua kena P2002, dan seluruh batch dibatalkan tanpa memajukan `lastUid`.
- **Langkah reproduksi:** Tekan "Tarik email" di dua tab bersamaan.
- **Dampak:** Pulih sendiri pada penarikan berikutnya, tapi layar menampilkan gagal dan perulangan "sampai habis" berhenti.
- **Rekomendasi:** Tangkap P2002 per pesan dan hitung sebagai dilewati.

- **Status: DIPERBAIKI** — `712c8e6` — P2002 per pesan dihitung dilewati (`galatUnik()`). Staging `uji/audit/unik-kembar.ts`: dua pencatatan Message-ID sama serentak → 1 tercatat, 1 P2002 dikenali. **Dua penarikan IMAP serentak tidak diuji langsung**: butuh email baru di kotak uji dan menulis lamaran yang tidak bertanda UJI-AUDIT.

### [BUG-019] Lampiran CV besar kemungkinan gagal dibuka
- **Kategori:** Fungsional / Performa
- **Severity:** Low
- **Status:** Dugaan
- **Lokasi:** `src/lib/mailbox.ts:568-575` dan route lampiran
- **Deskripsi:** Lampiran dibaca utuh ke memori lalu dikirim dalam satu respons. Batas respons function Vercel ±4,5 MB.
- **Langkah reproduksi:** Buka CV/portofolio di atas 5 MB.
- **Dampak:** Galat platform, bukan pesan yang bisa dibaca HRD.
- **Rekomendasi:** Periksa `sizeBytes` lebih dulu dan tampilkan "terlalu besar — buka di webmail", atau alirkan berkasnya (stream).

- **Status: DIPERBAIKI** — `30b7c66` — >4 MB (tersandi × 3/4, dan sesudah diunduh) → 413 `text/plain` sebelum IMAP dibuka. Staging `uji/audit/lampiran-besar.ts`: sebelum 502 JSON sesudah membuka IMAP; sesudah 413 kalimat polos. Batas respons Vercel 4,5 MB sendiri tidak bisa diulang di `next dev`.

### [BUG-020] Penilaian interview: simpan pertama bersamaan memicu 500; tautan data lama bisa tak pernah kedaluwarsa
- **Kategori:** Data
- **Severity:** Low
- **Status:** Dugaan
- **Lokasi:** `src/lib/lembar-kandidat.ts` (`simpanPenilaian`, `keadaanProsesSesi`, `tautanIkutProsesHidup`)
- **Deskripsi:**
  - Simpan pertama memakai find-then-create pada `resultLinkId` yang unik. Dua permintaan bersamaan memicu P2002 yang tidak ditangani, jadi 500 di route publik `/api/u/[token]/penilaian`.
  - Lamaran yang sudah keluar proses tanpa baris `riwayat_tahap` (data lama) jatuh ke `sekarang` sebagai `keluarPada`, sehingga tautannya bisa hidup terus.
- **Langkah reproduksi:** Kirim dua penilaian pertama bersamaan; atau buka Lembar untuk lamaran lama yang sudah keluar.
- **Dampak:** Penilai melihat galat; atau tautan berumur lebih panjang dari aturan T7.
- **Rekomendasi:** Tangkap P2002 lalu lanjut ke update. Untuk keluar tanpa riwayat, pakai `keluarPada` dari lamaran atau anggap tautannya kedaluwarsa.

- **Status: DIPERBAIKI** — `43b31af` — baris `result_links` dikunci sebelum simpan pertama; lamaran keluar tanpa riwayat memakai jam lamarannya sendiri. Staging `uji/audit/penilaian-ganda.ts`: sebelum 4/10 P2002 & tautan lamaran lama hidup; sesudah 0/10, satu baris per tautan, tautan mati.

### [BUG-021] `bacaWaktuWib` tidak menolak tanggal yang tidak ada di kalender
- **Kategori:** Fungsional
- **Severity:** Low
- **Status:** Dugaan
- **Lokasi:** `src/lib/kalender.ts:165-169`
- **Deskripsi:** Yang diperiksa hanya bentuknya lewat regex. `2026-02-31` digeser menjadi 3 Maret dan `T24:00` menjadi hari berikutnya. Pembaca tanggal lain di repo membaca ulang hasilnya lalu membandingkan; yang ini tidak.
- **Langkah reproduksi:** Panggil API jadwal interview langsung dengan `2026-02-31T10:00`.
- **Dampak:** Interview terjadwal pada tanggal yang tidak pernah diketik siapa pun. Hanya lewat panggilan langsung.
- **Rekomendasi:** Baca ulang komponen tanggal dalam WIB dan bandingkan dengan masukan, seperti `periksaTanggalBuka()`.

- **Status: DIPERBAIKI** — `ec44861` — dibaca ulang dalam WIB dan harus sama dengan yang diketik. Sebelum `2026-02-31` → 3 Maret, `T24:00` → hari berikutnya; sesudah ditolak; 29 Feb kabisat & 23:59 diterima. `cek:jadwal`.

### [BUG-022] Kunci "jawaban Kraepelin tidak bisa diubah" adalah periksa-lalu-upsert
- **Kategori:** Data
- **Severity:** Low
- **Status:** Terkonfirmasi (kode; hanya lewat API)
- **Lokasi:** `answer/route.ts:294-365`
- **Deskripsi:** Beberapa jawaban pertama yang bersamaan untuk soal yang sama sama-sama lolos cek `lamaTersimpan`, dan yang terakhir menang. Akibatnya penanda PINDAH bisa tertukar dengan angka. Jawaban yang sudah tersimpan tetap terkunci.
- **Langkah reproduksi:** Kirim `{angka:4}` dan `{pindah:true}` bersamaan untuk soal yang sama.
- **Dampak:** Hanya kandidat sendiri yang bisa melakukannya, dan perlu memanggil API langsung.
- **Rekomendasi:** Pakai `create` dan tangani P2002: bandingkan isi; kalau berbeda, kembalikan 409 `JAWABAN_TERKUNCI`.

- **Status: DIPERBAIKI** — `959c8a6` — dibaca ulang di bawah kunci attempt, sebelum aturan urutan. Staging `uji/audit/kraepelin-kunci.ts`: sebelum attempt lama 5/5 keduanya 200 (menimpa), attempt baru ditolak dengan kode keliru; sesudah 0/10, yang kalah selalu `JAWABAN_TERKUNCI`.

### [BUG-023] Urutan soal Kraepelin kotak tidak dijaga server
- **Kategori:** Keamanan (integritas tes)
- **Severity:** Low
- **Status:** Terkonfirmasi (kode; hanya lewat API)
- **Lokasi:** `answer/route.ts`, `src/lib/attempt-kirim.ts`
- **Deskripsi:** Route menerima soal mana pun dalam urutan apa pun. `bolehKirimAttempt` sudah mengizinkan kirim begitu soal terakhir terjawab. "Tidak bisa kembali" hanya dijaga layar untuk soal yang belum dijawab.
- **Langkah reproduksi:** Jawab soal 130 lebih dulu lewat API, lalu kirim.
- **Dampak:** Kandidat yang memanggil API bisa mengirim lebih awal atau mengisi celah belakangan.
- **Rekomendasi:** Kalau dianggap perlu, tolak jawaban soal n kecuali n = maks(terjawab) + 1. Keputusan ini perlu HRD karena menyentuh aturan tes.

- **Status: DIPERBAIKI** — commit `683ee8b` (kolom), `42a3471` (server), `dbdb36f` (runner). Pilihan (a): `test_attempts.urutan_dijaga` diisi `true` oleh `startAttempt()` untuk Kraepelin kotak; route `answer` (di bawah kunci baris attempt) menerima soal ke-n hanya kalau tepat n−1 jawaban tersimpan, selain itu 409 `URUTAN_SOAL`. Attempt yang dimulai sebelum deploy bernilai `false` selamanya → perilaku lama.
  - **Temuan saat verifikasi:** runner Kraepelin mengirim jawaban serentak tanpa mengulang yang gagal. Dengan aturan server saja, satu jawaban yang putus membuat semua jawaban sesudahnya ditolak diam-diam. Uji di peramban dengan dua permintaan diputus: runner lama **3/20** tersimpan. `dbdb36f` mengirim jawaban berurutan lewat `src/lib/antrean-urut.ts` dan mengulang yang gagal; kirim menunggu antrean habis. **`42a3471` tidak boleh terbit tanpa `dbdb36f`.**
  - **Verifikasi staging** (`uji/audit/kraepelin-urutan.ts`, surat ditahan): lompat soal ditolak 409 `URUTAN_SOAL`; soal berikutnya dan kiriman ulang yang sama diterima; kirim lebih awal 403; attempt lama (`urutan_dijaga=false`) tetap menerima soal mana pun; peramban dengan koneksi putus dua kali **20/20** tersimpan berurutan. Pengunci murni di `cek:sesi` (141).

### [BUG-024] Promise rejection tak tertangani di runner kandidat
- **Kategori:** Fungsional / UI
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:**
  - `saveAnswer`/`save`: `DiscRunner.tsx:108`, `PapiRunner.tsx:106`, `BelbinRunner.tsx:104`
  - `submit()` di ketiga runner yang sama
  - `StartPanel.start()`
- **Deskripsi:** Tidak ada try/catch. Saat offline, peringatan "gagal tersimpan" tidak muncul, dan `closing`/`busy` macet `true` tanpa pesan.
- **Langkah reproduksi:** Matikan jaringan, lalu jawab atau tekan Kirim/Mulai.
- **Dampak:** Tombol mati tanpa keterangan, dan kandidat mengira halamannya rusak.
- **Rekomendasi:** Bungkus dengan try/catch seperti `KraepelinGridRunner.simpan`/`kirim`.

- **Status: DIPERBAIKI** — `45a01d4` — staging `uji/audit/runner-offline.ts` (peramban, `/start` & `/answer` diputus): sebelum tombol Mulai macet tanpa pesan + `pageerror Failed to fetch`; sesudah pesan muncul, tombol bisa ditekan lagi, 0 pageerror.

### [BUG-025] Penyusun berkas kalender (ICS): CR tunggal lolos, parameter CN tidak dikutip
- **Kategori:** Keamanan (injeksi baris) / Fungsional
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/lib/kalender.ts:59-65`, `:119`, `:126`
- **Deskripsi:**
  - `aman()` hanya menangani `\r?\n`, jadi `\r` tunggal lolos ke berkas mentah.
  - `CN=` di-escape dengan `\;`/`\,`, padahal RFC 5545 meminta DQUOTE untuk nilai parameter, dan `:` tidak di-escape sama sekali.
- **Langkah reproduksi:** Nama pewawancara `Budi: HRD`, atau lokasi berisi `\r` lewat API.
- **Dampak:** Undangan kalender rusak, atau baris ATTENDEE/DTSTART tambahan. Hanya HRD yang login yang bisa memasukkannya.
- **Rekomendasi:** Ganti `/\r\n|\r|\n/g` dengan `\\n`, buang karakter kontrol, dan tulis `CN="…"` tanpa tanda kutip di dalamnya.

- **Status: DIPERBAIKI** — `9f02f44` — CR tunggal & karakter kontrol dibuang, `CN="…"`. Sebelum: lokasi ber-CR menyelipkan DTSTART kedua, `CN=Budi: HRD` memotong mailto; sesudah satu DTSTART, mailto utuh. `cek:jadwal`.

### [BUG-026] Tidak ada Content-Security-Policy, COOP, dan CORP
- **Kategori:** Keamanan (pertahanan berlapis)
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `next.config.mjs:14-38`
- **Deskripsi:** Sudah ada: X-Frame-Options DENY, nosniff, Referrer-Policy no-referrer, Permissions-Policy, HSTS, X-Robots-Tag. Yang belum ada: CSP (sengaja ditunda, lihat komentarnya), Cross-Origin-Opener-Policy, dan Cross-Origin-Resource-Policy pada route gambar/video.
- **Langkah reproduksi:** Periksa header respons halaman mana pun.
- **Dampak:** Kalau suatu hari ada XSS, tidak ada lapisan yang membatasinya. Ini penting karena alamat halaman kandidat memuat token bertanda tangan.
- **Rekomendasi:**
  - Minimal `object-src 'none'; base-uri 'self'; frame-src https://www.youtube-nocookie.com`.
  - `Cross-Origin-Opener-Policy: same-origin`.
  - `Cross-Origin-Resource-Policy: same-origin` pada route gambar CFIT.
  - CSP ber-nonce penuh lewat middleware sebagai tahap berikutnya.

- **Status: DIPERBAIKI** — `1260410` — CSP `object-src 'none'; base-uri 'self'; frame-ancestors 'none'; frame-src https://www.youtube-nocookie.com`, COOP same-origin; CORP same-origin hanya di route gambar CFIT (logo surat dimuat klien email dari domain lain). Staging `uji/audit/header-aman.ts`: header terpasang, login tanpa pelanggaran CSP. CSP ber-nonce untuk script/style tetap pekerjaan berikutnya.

### [BUG-027] Rahasia cron dibandingkan dengan `!==`, bukan perbandingan aman-waktu
- **Kategori:** Keamanan
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/app/api/cron/lamaran-sync/route.ts:30`, `src/app/api/cron/simulasi-bersih/route.ts:25`
- **Deskripsi:** Pemeriksaan token lain di aplikasi memakai `timingSafeEqual`; yang dua ini tidak.
- **Langkah reproduksi:** —
- **Dampak:** Sangat kecil. Rahasianya ≥16 karakter, dan aksinya idempoten (tarik email, bersihkan simulasi).
- **Rekomendasi:** Hash kedua sisi, lalu `timingSafeEqual`.

- **Status: DIPERBAIKI** — `a5f49f1` — `cocokBearer()` (sha256 + `timingSafeEqual`) di kedua route cron; `cek:lingkungan`. Di staging cron selalu mati, jadi diuji sebagai fungsi murni + pemeriksaan statis.

### [BUG-028] Bilah atas HRD membaca peran dari JWT
- **Kategori:** Keamanan (tampilan saja)
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `src/app/hrd/layout.tsx:173-175`
- **Deskripsi:** Label peran dan butir menu "Pengguna" memakai `session.user.role`, padahal CLAUDE.md meminta peran selalu dari hasil guard. Semua aksinya tetap ditolak server.
- **Langkah reproduksi:** Turunkan peran admin, lalu (tanpa login ulang) lihat bilah atas. Menu admin masih tampil.
- **Dampak:** Hanya menu basi yang menyesatkan.
- **Rekomendasi:** Ambil peran dari hasil `requireHrd()`.

- **Status: DIPERBAIKI** — `da14d09` — layout memakai `penggunaSesiAktif()`. Staging `uji/audit/peran-basi.ts` (ADMIN uji diturunkan jadi HRD tanpa login ulang): sebelum menu admin & "Administrator" tetap; sesudah hilang / "HRD".

### [BUG-029] JSON tafsir besar ikut ke bundel browser
- **Kategori:** Performa
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi:** `KraepelinGridProfile.tsx` (`'use client'`) mengimpor `TAFSIR_KRAEPELIN_BAWAAN`, yang mengimpor `prisma/data/kraepelin-interpretasi.json` (74,8 KB). Juga `CfitProfile.tsx` dan `TafsirPanel.tsx` (`cfit-kategori.json`).
- **Deskripsi:** Tafsir yang berlaku sudah datang lewat prop, jadi impor bawaan statis itu hanya menambah berat bundel di `/u`, Tinjau hasil, dan halaman hasil.
- **Langkah reproduksi:** Periksa ukuran chunk di keluaran `next build`.
- **Dampak:** Halaman lebih lambat dimuat, terutama `/u` di ponsel user departemen.
- **Rekomendasi:** Kirim cadangannya dari server sebagai prop, atau `import()` dinamis hanya bila prop kosong.

- **Status: DIPERBAIKI** — `45e7ca8` — Kraepelin saja: pemilih tanpa data + bawaan `import()` dinamis bila hasil tanpa versi tafsir. `next build`: sebelum chunk bersama 97 KB statis; sesudah chunk terpisah. First Load JS −5 kB: `/hrd/lamaran` 263→258, `/hrd/results/[id]` 136→131, `/u/[token]` 115→110. JSON CFIT (2 KB gzip) dibiarkan.

### [BUG-030] Nilai yang bergantung waktu dihitung saat render di komponen klien
- **Kategori:** UI
- **Severity:** Low
- **Status:** Dugaan
- **Lokasi:**
  - `src/app/hrd/lamaran/LamaranList.tsx:373`, `:5763`, `:6284`
  - `src/app/hrd/sessions/[sessionId]/SessionActions.tsx:59`
  - `src/app/hrd/_ui/JadwalInterview.tsx:153`
- **Deskripsi:** "Diam N hari", "hari ini", dan "kedaluwarsa" dihitung dengan `Date.now()` di server lalu dihitung lagi di klien. Kalau batas hari jatuh di antara keduanya, terjadi hydration mismatch.
- **Langkah reproduksi:** Buka halaman tepat sebelum tengah malam WIB.
- **Dampak:** Peringatan di konsol, dan teks berkedip sesaat.
- **Rekomendasi:** Hitung "sekarang" sekali di server dan teruskan sebagai prop, atau tampilkan sesudah komponen terpasang (pola `JamSekarang`).

- **Status: DIPERBAIKI** — `279f9c1` — `SessionActions` menerima `kedaluwarsa` dari server, `LamaranList` menerima `sekarangMs`. Staging `uji/audit/hydration-waktu.ts`: sebelum 3/4 "Text content did not match"; sesudah 0/4. Jendela yang dipasang sesudah klik (JadwalInterview dll.) tidak perlu diubah.

### [BUG-031] Aksesibilitas kecil
- **Kategori:** Aksesibilitas
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi & deskripsi:**
  - `CfitRunner.tsx:716`: `<img onClick>` untuk perbesar tidak bisa dioperasikan dengan papan ketik. Tombol "Perbesar gambar" terpisah sudah ada, jadi ini cuma pelengkap.
  - `src/app/hrd/KandidatTable.tsx:214-238`: baris terpilih hanya ditandai warna bingkai, tanpa `aria-current`/`aria-pressed`.
- **Langkah reproduksi:** Navigasi dengan papan ketik atau pembaca layar.
- **Dampak:** Kecil.
- **Rekomendasi:** Tambahkan `aria-current={dipilih}`. Untuk gambar, beri `role="button" tabIndex={0}` + handler tombol, atau biarkan hanya lewat tombolnya.

- **Status: DIPERBAIKI** — `e079a5e` — `aria-current` pada baris terpilih Kandidat; staging `uji/audit/aria-terpilih.ts`: sebelum 0/57, sesudah 1. Gambar soal CFIT sengaja tidak diubah: perbesar sudah lewat tombol (WCAG 2.1.1).

### [BUG-032] Lain-lain di alur kandidat
- **Kategori:** Data / Fungsional
- **Severity:** Low
- **Status:** Terkonfirmasi (kode)
- **Lokasi & deskripsi:**
  - **CFIT `tutup:true`:** tenggat bagian dimajukan ke "sekarang", tapi route jawaban masih menerima jawaban bagian itu selama `KELONGGARAN_BAGIAN_DETIK` (10 detik). Lewat API, kandidat di layar video bagian berikutnya masih bisa mengubah jawaban bagian yang sudah ditutupnya.
  - **Kraepelin kotak:** setelah submit 500, `setMenutup(false)` menyalakan lagi metronom 100 ms, yang langsung memanggil `kirim()` lagi. Hasilnya pengulangan rapat dan pesan yang berkedip.
  - **`grantExtraTime` REOPEN:** tidak memeriksa apakah ada attempt lain yang sedang IN_PROGRESS.
- **Langkah reproduksi:** —
- **Dampak:** Kecil.
- **Rekomendasi:**
  - Simpan tanda "ditutup manual" pada bagian dan abaikan kelonggaran untuknya.
  - Beri jeda/backoff pada pengiriman ulang otomatis Kraepelin.
  - Periksa attempt berjalan saat REOPEN.

- **Status: DIPERBAIKI** — `eba4c5b` (CFIT `tutup`: tanpa kelonggaran untuk bagian yang ditutup awal + runner menunggu simpanan; staging `uji/audit/cfit-tutup.ts`: sebelum 200, sesudah 409 `BAGIAN_LEWAT`, jawaban jujur sebelum Lanjut tetap tersimpan — dengan runner lama 0) · `a4ba193` (kirim otomatis Kraepelin berjeda 2→5→10 dtk; `uji/audit/kraepelin-kirim-ulang.ts`: sebelum 73 kiriman dalam 8 dtk, sesudah 3 lalu berhasil) · REOPEN saat attempt lain berjalan sudah ditutup BUG-004 (`race-sesi.ts` 004c).

### [BUG-033] `dev:staging` mencetak "surat ditahan" padahal surat dialihkan & benar-benar dikirim
- **Kategori:** Konfigurasi
- **Severity:** Low (tapi menyesatkan untuk keputusan keamanan)
- **Status:** Terkonfirmasi (kode). Ditambahkan 28 Okt 2026.
- **Lokasi:** `scripts/dev-staging.ts:61-64`
- **Deskripsi:** Pesan dipilih hanya dari `MAIL_UJI_KIRIM_LANGSUNG`: kalau bukan `"true"`, dicetak "surat ditahan". Padahal keputusan sebenarnya, `suratDitahan()` di `src/lib/env.ts:175-177`, juga memperhitungkan `MAIL_ALIHKAN_KE`. Dengan `MAIL_ALIHKAN_KE` terisi dan `SMTP_PASSWORD` ada, surat **dialihkan dan dikirim lewat SMTP sungguhan** (`surat-uji.ts:67-74`, mode `ALIHKAN`).
- **Langkah reproduksi:**
  1. `.env.staging` dengan `MAIL_ALIHKAN_KE` terisi, `MAIL_UJI_KIRIM_LANGSUNG` kosong, dan password SMTP terisi.
  2. Jalankan `npm run dev:staging`; konsol mencetak "surat ditahan".
  3. Picu satu surat; surat itu sampai di kotak alihan.
- **Diharapkan vs aktual:**
  - Diharapkan: konsol menyebut "surat DIALIHKAN ke …".
  - Aktual: konsol berbunyi "ditahan".
- **Dampak:** Penguji mengira tidak ada surat yang berangkat, padahal surat uji terkirim dan memakan jatah kirim hosting (200/jam) yang dipakai bersama produksi.
- **Rekomendasi:** Tentukan pesannya dari fungsi yang sama dengan pengirimnya (`suratDitahan()`, `alamatAlihan()`, `kirimLangsungUji()`), dengan tiga bunyi: ditahan / dialihkan ke X / dikirim langsung.


### [BUG-034] Pembungkus Prisma server staging melepas kunci `FOR UPDATE` (baru, 29 Okt 2026)
- **Kategori:** Konfigurasi uji / Data
- **Severity:** Medium untuk keandalan uji; tidak menyentuh produksi
- **Status: DIPERBAIKI** — commit `49538c5`.
- **Lokasi:** `scripts/_prisma-ulang.cjs` (dimuat server `dev:staging` & `uji:alur` lewat `NODE_OPTIONS=--require`; produksi tidak memuatnya).
- **Deskripsi:** `$queryRaw` ditimpa di tingkat klien dan memanggil klien DASAR. Klien transaksi mewarisinya, jadi `tx.$queryRaw … FOR UPDATE` berjalan di sambungan lain di luar transaksi: kuncinya langsung lepas. Setiap penjaga balapan aplikasi (`denganRiwayat`, kunci attempt) tidak bekerja di server staging, dan uji balapan lewat server tidak sah.
- **Ditemukan:** saat memverifikasi BUG-022 — dua jawaban serentak sama-sama 200 padahal aturan urutan di bawah kunci seharusnya menolak yang kedua.
- **Perbaikan & verifikasi:** kueri mentah diulang lewat ekstensi `query` (berjalan dalam konteks pemanggil). `uji/audit/kunci-pembungkus.ts`: dua transaksi FOR UPDATE lewat klien pembungkus — sebelum mendapat kunci bersamaan (+573/+912 ms), sesudah bergiliran (+152/+1709 ms). `cek:uji-staging` menguncinya. Uji yang dulu dijalankan lewat server diulang sesudahnya (bagian 8).

---

- **Status: DIPERBAIKI** — `8f7f78e` — bunyinya dari `keteranganLencanaUji(env, !suratDitahan())`. Sebelum `.env.staging` → "surat ditahan"; sesudah "semua surat dialihkan ke infarmdataanalyst@gmail.com."; `.env.staging.audit` tetap ditahan. `cek:lingkungan`.

## 3. Area yang belum / tidak bisa diaudit

| Area | Alasan |
|---|---|
| **Uji dinamis apa pun** (menjalankan aplikasi, menelusuri alur per peran, konsol browser, network, log server) | `npm run dev` memakai `.env` = **database, SMTP, dan IMAP produksi**. Satu-satunya jalur aman, `npm run dev:staging`, tetap menulis ke database staging. Itu belum diizinkan untuk sesi ini. Akibatnya **semua temuan belum direproduksi di aplikasi yang berjalan**. |
| Tampilan responsif (ponsel/tablet), tumpang tindih, teks terpotong | Butuh peramban; review statis tidak bisa menilainya. |
| Kontras warna | Butuh render; nilai token di `warna.ts` mengikuti mockup dan tidak diukur. |
| Perilaku antar peramban (Safari iOS: audio aba-aba Kraepelin, `speechSynthesis`) | Butuh perangkat. |
| Header runtime platform (cookie flags NextAuth, CSRF, header yang ditambah Vercel) | Hanya bisa dibaca dari respons sungguhan. |
| Skrip yang membaca database (`cek:rls`, `cek:konsistensi`, `cek:akun`, `periksa:*`, `cek:hitung-ulang`, `cek:checksum-migrasi`) | `.env` = produksi. Sebagian bisa diarahkan ke staging, tapi tidak dijalankan tanpa izin. |
| Performa endpoint, query N+1 di bawah beban | Butuh data dan pengukuran. |
| Penelusuran penuh setiap cabang `switch` aksi besar (`sessions/[sessionId]` ±20 aksi, `lamaran/[id]`, `kiriman`, `lowongan/[id]`) | Sudah dicek sampel untuk guard dan cakupan, tapi tidak setiap aturan bisnis per aksi. |
| `gabungPosisi`, `hasil-link.ts` / kirim hasil, `/u` select lengkap | Dibaca sekilas. Ketiadaan anggaran/catatan internal di `/u` disandarkan pada pengunci `cek:lowongan` (lolos), bukan penelusuran penuh. |
| Engine scoring & tabel norma | Sengaja tidak dinilai ulang: rumusnya menyalin lembar HRD dan dikunci `verify:*` (semua lolos). Menilainya butuh sumber dokumen HRD. |
| Skrip CLI di `scripts/` & `prisma/` | Hanya disentuh lewat `cek:pengaman-skrip` (lolos). |

Asumsi bisnis yang dipakai: semua keputusan bertanggal di CLAUDE.md dianggap
benar dan **tidak** dilaporkan sebagai bug. Contohnya tenggat "24 jam" di naskah
WA, CSP yang ditunda, dan `<img>` untuk CFIT.

---

## 4. Rekomendasi urutan perbaikan

1. **Atomisitas tindakan berakibat ke luar** (BUG-001, 005, 011, 004): baca ulang
   keadaan di dalam transaksi yang sudah mengunci baris. Polanya sudah ada di
   `tandaiLolosCv`. Kerjakan dalam satu potongan, karena ini sumber surat ganda
   dan sesi ganda.
2. **BUG-002**: perubahan kecil di enam runner, berdampak langsung ke kandidat.
3. **BUG-006**: penjaga tahap untuk DECIDE di server.
4. **BUG-007**: hash tiruan + pembatas percobaan login.
5. **BUG-003**: `npm audit fix` non-mayor sekarang; rencanakan naik Next/nodemailer
   sebagai pekerjaan terpisah yang diuji di `dev:staging`.
6. **BUG-012, 013**: Modal (satu berkas, dipakai seluruh layar HRD).
7. **BUG-008, 009, 022**: integritas penyimpanan jawaban (penanda urutan, kunci
   baris attempt).
8. **BUG-010**: putuskan bersama HRD apa arti "tambah waktu" untuk CFIT/Kraepelin.
9. Sisanya (Low) dikerjakan sambil lalu. BUG-014 dan BUG-015 lebih dulu, karena
   menyangkut jatah email bersama dan kebocoran pesan galat.

Setelah perbaikan, jalankan uji dinamis lewat `npm run dev:staging` untuk
mereproduksi BUG-001/002/005/011/012 sebelum dan sesudahnya.

---

## 5. Catatan pengerjaan staging (29 Oktober 2026)

- Semua kerja staging memakai `STAGING_ENV_BERKAS=.env.staging.audit`, salinan `.env.staging` yang hanya berbeda di `MAIL_ALIHKAN_KE=` (dikosongkan). Di disk, `.env.staging` asli masih memuat `MAIL_ALIHKAN_KE=infarmdataanalyst@gmail.com`, yang berarti surat dialihkan **dan benar-benar dikirim**. Salinan itu di-gitignore (`.env.staging.*`). Sebelum setiap tulisan, skrip memeriksa `suratDitahan() === true`.
- **Data uji dibuat lalu dihapus** dengan `uji/audit/bersihkan.ts --hapus`: 32 lamaran, 147 sesi (277 attempt), dan 33 kandidat, semuanya `UJI-AUDIT —` / `uji-audit.*@contoh.test`. Sesudahnya staging kembali ke 21 lamaran dan 4 kandidat, sama dengan sebelum uji.
- Migrasi `20261109090000_indeks_unik_sesi` terpasang di staging. **Produksi belum**: jalankan `docs/sql/cek-duplikat-sebelum-indeks-unik.sql` dulu, lalu `npm run db:deploy`, **sebelum** kode branch ini di-deploy. Kode BUG-004 memang tetap berjalan tanpa indeks, tetapi indeks itulah yang menutup race dua-attempt.

## 6. Tahap 3 (29 Oktober 2026): catatan & yang menunggu keputusan

- **Data uji Tahap 3** dibuat lalu dihapus dengan `uji/audit/bersihkan.ts --hapus`: 22 lamaran, 62 sesi (70 attempt), 38 kandidat, dan 15 tautan prescreening. Pembersih kini ikut menghapus tautan screening, yang relasinya ke lamaran `SetNull`. Staging kembali ke 21 lamaran dan 4 kandidat, tanpa tautan yatim.
- **BUG-001 — pengaman tingkat database "satu lamaran, satu sesi" (usulan, belum dibuat):**
  - Masalahnya: `test_sessions` tidak punya kolom ke lamaran. Rujukannya hanya satu arah, `applications.test_session_id`. Sesi yatim dari BUG-001 tidak dirujuk siapa pun, jadi tidak ada constraint yang bisa menangkapnya dari sisi `applications`.
  - Usulan: kolom nullable `test_sessions.application_id` (FK ke `applications`, `ON DELETE SET NULL`) + indeks unik parsial `test_sessions(application_id) WHERE application_id IS NOT NULL`, diisi `terbitkanLinkTes()` dan `siapkanPindahInterview()` di transaksi pembuatan sesi.
  - Data lama diisi dari `applications.test_session_id` di migrasi yang sama. Kueri pemeriksa duplikat sama dengan Q1.
  - Kalau suatu hari "satu lamaran, beberapa sesi" (mis. mengulang tes) menjadi alur sah, kondisinya diganti menjadi "satu sesi AKTIF" (`WHERE status NOT IN ('CANCELLED','COMPLETED','EXPIRED')`).
  - Penulisan bersyarat yang sudah dipasang (`987ad19`) tetap menjadi penjaga utamanya.
- **BUG-023 — membedakan attempt "dimulai sesudah deploy":** dua pilihan, menunggu keputusan.
  - (a) **Kolom `test_attempts.urutan_dijaga boolean NOT NULL DEFAULT false`.** Diisi `true` oleh `startAttempt()` untuk Kraepelin kotak; route `answer` memaksa urutan hanya kalau `true`. Pasti dan tidak bergantung jam: attempt yang sudah berjalan sebelum migrasi bernilai `false` selamanya. Butuh migrasi.
  - (b) **Tanpa skema:** jam build dibakukan ke kode lewat `next.config.mjs`, lalu urutan dipaksa hanya untuk attempt dengan `startedAt` sesudah jam itu. Attempt yang dimulai di deployment lama selama build berjalan (±3–5 menit) ikut terjaga. Bagi kandidat jujur tidak berdampak (layar memang maju satu soal), tapi itu menyimpang dari syarat "tidak boleh terdampak".
  - Saran: (a).
- **BUG-007 — batas percobaan login** menunggu pilihan tempat penyimpanan penghitungnya: kolom di `hrd_users` (gagal berturut + kunci sampai), tabel percobaan per email+IP, atau Vercel KV/Upstash. Ketiganya butuh migrasi atau layanan baru.

## 7. Keputusan 29 Oktober 2026: skema gabungan, rencana upgrade

- **Satu kali `db:deploy` di produksi** untuk dua migrasi, berurutan: `20261109090000_indeks_unik_sesi` lalu `20261109100000_pengaman_audit` (kolom `urutan_dijaga`, tabel `percobaan_login` ber-RLS, kolom `test_sessions.application_id` + isi awal). Keduanya hanya menambah dan idempoten. Pemeriksaan sebelum & sesudah: `docs/sql/cek-duplikat-sebelum-indeks-unik.sql` (Q1–Q2 sebelum, Q3–Q5 sesudah, lalu `npm run cek:rls`).
- **Staging:** `20261109100000_pengaman_audit` terpasang 29 Okt 2026 (`STAGING_ENV_BERKAS=.env.staging.audit npm run staging:migrasi`); `cek:rls` BERES; Q3 = 0, Q4 = 0, `percobaan_login` ber-RLS (`uji/audit/cek-migrasi-pengaman.ts`). **Produksi belum.**
- **Mode surat (aturan pemilik 29 Okt, sore):** alihan ke `infarmdataanalyst@gmail.com` diizinkan. Uji reproduksi/balapan tetap memakai `.env.staging.audit` (surat ditahan); E2E boleh memakai `.env.staging` (dialihkan ke alamat itu saja). Pengaman menerima dua mode saja — lihat di bawah.
- **Bukti staging (poin 2), tiap sesi uji:** `APP_LINGKUNGAN = staging`; host `postgres.urckafwpgzgbvdyyjwjj@aws-0-ap-southeast-1.pooler.supabase.com` (6543 & 5432); `suratDitahan() = true`, mode TAHAN; server `127.0.0.1:3200` saja; lencana server "surat ditahan, tidak ada yang terkirim".
- **Data uji dibersihkan:** 2 akun HRD uji, 12 lamaran, 46 sesi (84 attempt), 6 kandidat. Staging kembali ke 21 lamaran, 4 kandidat, 0 baris uji-audit, 0 catatan percobaan login (`uji/audit/hitung-staging.ts`).
- **Pengaman uji staging** (commit `7ba9650`): setiap skrip `uji/audit/*` (dan `uji/e2e/*` nanti) mengimpor `_pengaman` pertama dan memanggil `pastikanStaging()` sebelum menyentuh database/server — APP_LINGKUNGAN, host DATABASE_URL & DIRECT_URL ber-ref staging dan bukan produksi, `suratDitahan()`, server hanya 127.0.0.1 dan bukan URL Vercel. `npm run cek:uji-staging` memeriksanya statis. Sejak `444c2f4` dua mode surat sah: TAHAN (bawaan, wajib untuk `uji/audit`) atau ALIHKAN ke tepat `infarmdataanalyst@gmail.com` (hanya E2E); kirim langsung atau alamat lain berhenti; mode surat SERVER dibaca dari lencana STAGING. Diuji: alamat lain, alamat "hampir sama", dan kirim langsung ditolak.
- **Rencana upgrade (branch terpisah, ditunda):**
  1. **zod 3 → 4** lebih dulu — risiko terkecil. Yang perlu ditinjau: pesan galat (`error.issues`, `.flatten()`), `z.string().email()` (lebih ketat di v4 → `alamatEmailAman` & route lamaran/manual, kiriman, screening), `.nullish()`/`.default()` di `env.ts`. Uji: semua `cek:*`, typecheck, uji:alur.
  2. **nodemailer 7 → 10** — hanya `src/lib/mailer.ts`, `smtp-ulang.ts` (memakai `MailComposer` & `SMTPConnection` modul dalam — paling rawan berubah), `surat-uji.ts`, `scripts/cek-mail.ts`. Uji: `cek:surat`, `cek:lingkungan`, `cek:mail -- --kirim` ke kotak uji, undangan kalender diterima Gmail/Outlook.
  3. **Next 14.2 → 16** terakhir — terbesar: React 19, `params`/`searchParams`/`cookies()` asinkron di semua halaman & route, caching fetch bawaan berubah, `outputFileTracingIncludes/Excludes` dan `images.unoptimized` di `next.config.mjs`, next-auth 4 belum resmi mendukung Next 16 (mungkin perlu Auth.js v5 — perubahan sendiri). Kerjakan bertahap 14 → 15 → 16 dengan codemod resmi; uji penuh uji:alur + E2E + runner keenam tes di ponsel.

## 8. Tahap 4 (29 Oktober 2026): hasil & uji ulang

- **Bukti staging (poin 2)** di awal tiap skrip: `APP_LINGKUNGAN = staging`; host `postgres.urckafwpgzgbvdyyjwjj@aws-0-ap-southeast-1.pooler.supabase.com` (6543 & 5432); `suratDitahan() = true`, mode TAHAN (`STAGING_ENV_BERKAS=.env.staging.audit`); server `127.0.0.1:3200` saja; lencana server "surat ditahan, tidak ada yang terkirim".
- **21 bug Low + BUG-033 diperbaiki**, satu commit per bug (BUG-032 dua commit: `eba4c5b`, `a4ba193`). Status dan bukti sebelum/sesudah ada di tiap butir.
- **Temuan baru: BUG-034**, pembungkus Prisma server staging yang melepas kunci `FOR UPDATE` (`49538c5`). Karena itu **seluruh 29 skrip `uji/audit/` dijalankan ulang** di server yang sudah benar: **29/29 lolos**, termasuk uji balapan BUG-001/004/005/009/011/022/023 dan login BUG-007. `waktu-500` sempat berhenti karena jaringan laptop tersuspensi (`ERR_NETWORK_IO_SUSPENDED`), lalu lolos saat diulang.
- **Uji alur yang ikut disesuaikan** (`542bea9`): `kerjakanTes()`, `04-hasil-lama`, dan `05-urutan-tafsir` mengirim jawaban Kraepelin serentak, yang sejak BUG-023 ditolak `URUTAN_SOAL`; sekarang berurutan. Catatan: `uji/alur/02-keluar.spec.ts` memanggil `ABAIKAN` tanpa `alasanKode`, yang wajib sejak 26 Oktober — uji itu sudah tidak sesuai sebelum audit ini dan tidak saya ubah.
- **Data uji dibersihkan:** 4 akun HRD uji, 18 penilai uji, 93 lamaran, 171 sesi (200 attempt), 111 kandidat. Staging kembali ke 21 lamaran, 4 kandidat, 0 baris uji-audit, 0 catatan percobaan login.
- **Pemeriksa:** typecheck, build, 31 pemeriksa (`cek:*`, `verify:*`, `cek:uji-staging` 232) — semua lolos.
- **`npm audit`:** 7 temuan (1 critical `next`, 6 high: `next-auth`, `nodemailer`, `zod`, `glob`/`eslint-config-next`), semuanya hanya tertutup lewat versi besar. Ditunda ke branch terpisah sesuai keputusan pemilik (rencana di bagian 7); mitigasi BUG-003 tetap berlaku.

## 9. E2E alur psikotes (29 Oktober 2026, 13.33–13.45, staging, surat dialihkan)

`npx tsx uji/e2e/alur-psikotes.ts` (+ `uji/e2e/cek-tinjau.ts`). Bukti staging: APP_LINGKUNGAN staging; host ber-ref `urckafwpgzgbvdyyjwjj`; mode surat ALIHKAN ke infarmdataanalyst@gmail.com; server 127.0.0.1:3200.

- Login HRD lewat formulir — lolos.
- Kirim link psikotes lewat email **diklik dua kali serentak** → 1 sesi, 1 surat (permintaan kedua 409) — lolos.
- Kandidat mengerjakan kelima psikotes aktif (PAPI, DISC, Belbin lewat API kandidat; CFIT & Kraepelin lewat layar ponsel Pixel 5, koneksi diputus sesaat di tengah keduanya) — semua selesai; Kraepelin 130 jawaban urut tanpa celah.
- Kelima hasil terhitung; tampil di Progress rekrutmen tab Psikotes dan jendela Tinjau hasil — lolos.
- Surat: 1 (undangan psikotes 13.33.41 WIB), dialihkan ke Gmail uji. Konsol peramban & log server tanpa galat.
- **Temuan baru: BUG-035** (DIPERBAIKI kemudian — lihat bagian 10) — jawaban CFIT yang dipilih SELAMA koneksi putus tidak dikirim ulang setelah pulih: soal 7, 8, 9 (tepat tiga yang dijawab saat offline) tidak tersimpan, 47/50. Layar tetap menampilkan pilihannya. Penyebab: antrean simpan per soal (`simpan-berurut.ts`) tidak mengulang pengiriman yang gagal; DISC/PAPI/Belbin memakai antrean yang sama (sejak BUG-024 hanya menampilkan peringatan "gagal tersimpan"). Kraepelin tidak terdampak (antrean berulang, BUG-023). Dampak: IQ CFIT bisa lebih rendah bila kandidat menjawab saat koneksi putus. Jalan pintas sementara: kandidat yang melihat pesan koneksi memilih ulang jawabannya setelah tersambung.
- Data uji dibersihkan (3 akun HRD uji, 1 lowongan, 1 lamaran, 1 sesi, 5 attempt, 1 kandidat); staging kembali ke 21 lamaran / 4 kandidat; server dev:staging dimatikan.

## 10. BUG-035 diperbaiki (29 Oktober 2026)

- **Status: DIPERBAIKI** — `antreanSimpan()` (`src/lib/simpan-berurut.ts`) kini mengulang kiriman yang gagal karena jaringan / server (fetch melempar, 5xx, 429, 408) berjeda 2 → 5 → 10 dtk sampai tersimpan, dengan pilihan TERBARU soal itu. 409 TIME_UP/CLOSED menghentikan antrean; 4xx lain (mis. CFIT `BAGIAN_LEWAT`) tidak diulang. Pesan "Koneksi terputus. Lanjutkan saja — jawaban Anda dikirim ulang otomatis begitu tersambung." tampil sesudah dua kegagalan berturut dan hilang saat pulih (bunyi sama dengan Kraepelin). Tombol kirim DISC/PAPI/Belbin/CFIT dan kirim otomatis CFIT menunggu antrean ≤ 10 dtk; kalau masih ada yang belum tersimpan, tombol kirim ditahan dengan pesan.
- **Batas yang tetap:** jawaban CFIT yang baru sampai setelah batas bagian + kelonggaran 10 dtk tetap ditolak server (`BAGIAN_LEWAT`) — batas waktu bagian dijaga server dan tidak dilonggarkan.
- **Bukti staging** (`STAGING_ENV_BERKAS=.env.staging.audit`, surat ditahan, server 127.0.0.1:3200, db `urckafwpgzgbvdyyjwjj`): `uji/audit/simpan-offline.ts` — tiga jawaban dipilih saat peramban offline ±8 dtk, lalu tersambung. Sebelum: CFIT 0/3, DISC 0/3 tersimpan, tanpa pesan. Sesudah: CFIT, DISC, PAPI, Belbin masing-masing 3/3, pesan tampil lalu hilang, 0 pageerror. `uji/audit/runner-offline.ts` (BUG-024) disesuaikan ke pesan baru, lolos. Pengunci murni di `cek:sesi` (165 lolos).
- **Uji alur:** `uji/alur/02-keluar.spec.ts` disesuaikan ke `alasanKode` wajib (26 Oktober 2026). `npm run uji:alur` belum bisa dijalankan: staging tidak memuat data contoh (lowongan Contoh A–F, naskah SoW pustaka) dan mengisinya (`--isi-ulang`) mengosongkan staging — menunggu keputusan pemilik.

## 11. Audit tampilan ponsel (30 Oktober 2026, branch `fix/tampilan-ponsel`)

Staging, surat DITAHAN (`.env.staging.audit`), server 127.0.0.1:3200, db `urckafwpgzgbvdyyjwjj`. Chromium meniru iPhone SE (320), Galaxy S8 (360), iPhone 13 (390), iPad Mini (768) — **bukan Safari sungguhan**. Skrip: `uji/audit/tampilan-ponsel.ts` (audit), `uji/audit/tampilan-banding.ts` (sebelum/sesudah + desktop 1440×900 dibandingkan byte demi byte, data yang sama untuk kedua putaran). Bukti: `uji/hasil/tampilan-banding/{sebelum,sesudah}/` dan `laporan.md`.

| Commit | Temuan | Sebelum → sesudah (ponsel) | Desktop 1440 |
|---|---|---|---|
| `b81b5ae` | /u: nama kandidat di bilah tab mendorong tab keluar layar (halaman 563px di 320px, tab lain tak bisa dibuka); tabel PAPI: nama faktor menimpa bilah | halaman 320px, 5/5 tab bisa dibuka; bilah turun ke baris kedua | tidak berubah |
| `740c913` | Kotak isian /t data diri & /s < 16px — iPhone memperbesar layar saat disentuh | isian < 16px: 8/8 → 0/8 (/t), 5/5 → 0/5 (/s) | identik (tetap 13px — `text-dasar` yang dulu ditulis tidak pernah berlaku) |
| `ccdd4d2` | DISC: area sentuh Paling/Kurang 20px | 20px → 44px, tata letak tidak bergeser | identik |
| `39a48f9` | /u: tabel Belbin & CFIT lebih lebar dari kartu; label radar Belbin ±5px | tabel meluber 1/1 → 0/1 (SE, S8, iPhone 13); label 5,9 → 8,8px (SE), semua di dalam kanvas | identik |
| `ede6606` | /s formulir data diri berjudul "Form screening" dan menyuruh membalas WhatsApp | "Formulir Data Diri"; "Jika ada pertanyaan, balas email undangan ini atau hubungi tim rekrutmen." Hanya formulir data diri | berbeda HANYA di pita judul (y 52–70) & kaki (y 732–742) — kalimat yang memang diganti |

- iPad Mini (768px) memakai tampilan layar lebar: kotak isian tetap 13px (Safari iPad tidak memperbesar layar secara bawaan).
- Kolom yang disembunyikan di bawah 640px: Belbin "Proporsi" (= Poin), CFIT "Benar dari soalnya" (= %) dan "Kosong" (= soal − benar − salah; totalnya di kartu atas).
- **Temuan 5 (galat konsol CFIT bagian 2, iPhone SE): tidak tereproduksi** — empat percobaan (dua putaran `siapkan`) tanpa galat konsol, pageerror, maupun permintaan gagal. Kemungkinan galat sesaat saat `next dev` mengompilasi halaman pertama kali; tidak bisa dipastikan.
- Belum: tes teknis tidak difoto tersendiri (komponen halaman sama dengan prescreening); perilaku khas Safari (aba-aba suara Kraepelin) perlu ponsel sungguhan.
