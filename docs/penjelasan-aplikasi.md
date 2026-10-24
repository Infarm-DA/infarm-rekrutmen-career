# Penjelasan aplikasi Rekrutmen Infarm — bahan audit kode & biaya

Disusun 24 Oktober 2026 dari **kode di `main` @ `9ec203d`**, bukan dari dokumen
lama. Sumber fakta: pembacaan kode, `next build` (Next 14.2.35, dijalankan ke
folder build terpisah lalu dihapus), dan hitungan baris database **staging**
(baca saja). Produksi tidak disambung.

Rujukan berkas ditulis `path:baris`. Angka "perkiraan seberapa sering" adalah
perkiraan dari cara kode dipanggil, bukan hasil ukur lalu lintas.

---

## 1. Gambaran umum

Web app tes psikometri & pelacakan rekrutmen internal Infarm.

| Peran | Masuk lewat | Yang dilakukan |
|---|---|---|
| **HRD** | login NextAuth (credentials + JWT), `/hrd/**` | menarik/mengetik lamaran, memindah tahap, mengirim tautan, meninjau hasil, menjadwalkan interview |
| **Admin** (HRD dengan `role = ADMIN`) | sama | + akun pengguna, saklar tes, norma & tafsir, gambar CFIT, hitung ulang |
| **Kandidat** | tautan bertanda tangan HMAC, tanpa login: `/t/[token]` (psikotes), `/s/[token]` (prescreening/form/ujian) | mengisi data diri, mengerjakan tes, menjawab form |
| **User peminta** (manajer departemen) | tautan `/u/[token]`, tanpa login | membaca hasil yang dikirim HRD |
| **Cron Vercel** | `Authorization: Bearer CRON_SECRET` | tarik email 1×/hari, bersihkan simulasi 1×/hari |

Otentikasi kandidat & user terpisah total dari NextAuth: tanda tangan diperiksa
di setiap request (`src/lib/candidate-session.ts:41`), lalu baris sesi dibaca
dari database. Peran HRD selalu dibaca ulang dari database, bukan dari JWT
(`src/lib/guards.ts:17`, `:28`, `:50`).

### Alur utama

```
Lamaran masuk ──► Inbox ──► Lolos CV ──► Psikotes ──► Tes teknis ──► Interview ──► Hasil interview ──► Offering ──► Bergabung
 (IMAP / ketik /           (prescreening  (link /t)    (tautan /s     (jadwal +      (catat hasil)       (penawaran)
  CSV Glints)               WA atau /s)                 ujian)         form data diri)
                                       ↘ Cadangan · Mengundurkan diri · Tidak lolos (dari tahap mana pun)
```

- Tab **dihitung**, tidak disimpan: `tahapLamaran()` (`src/lib/tahap.ts`) atas
  jejak lamaran/sesi/tautan; dipakai halaman, angka tab, dan aksi server.
- Tahap yang tidak dipakai lowongan dilewati otomatis (paket per lowongan).
- Perpindahan tercatat di `riwayat_tahap` (catatan waktu, bukan sumber tab).
- Skor dihitung otomatis saat tes dikirim (`closeAttempt()` → engine murni di
  `src/lib/scoring/`), norma & tafsir berversi di database.

---

## 2. Stack & versi

| Bagian | Versi (package.json) | Catatan |
|---|---|---|
| Next.js | `^14.2.15`, terpasang **14.2.35** | App Router, semua halaman `force-dynamic` |
| React | `^18.3.1` | |
| Prisma | `^5.22.0` (client + CLI) | engine Rust ikut di setiap function |
| next-auth | `^4.24.11` | JWT, credentials |
| nodemailer | `^7.0.13` | SMTP hosting cPanel |
| imapflow | `^1.6.6` | tarik lamaran |
| mailparser | `^3.9.15` | **tidak diimpor di mana pun** (lihat §13) |
| bcryptjs | `^2.4.3` | |
| zod | `^3.23.8` | 35 berkas |
| geist | `1.7.2` | font, `transpilePackages` |
| Tailwind | `^3.4.13` | + autoprefixer lewat `postcss.config` |
| Playwright | `1.63.0` (dev) | uji alur ke staging |
| TypeScript | `^5.6.3` | |

**Node runtime**: tidak ada `engines` di `package.json`, jadi versi Node di
Vercel mengikuti pengaturan proyek di dasbor (laptop: Node 24.16). **Tidak ada
satu pun route edge** — semua function Node (sembilan route menulis
`runtime = 'nodejs'` eksplisit, sisanya bawaan). Middleware berjalan di runtime
middleware Vercel (edge), 50,3 kB.

### `next.config.mjs` (tidak diubah)

| Kunci | Isi |
|---|---|
| `distDir` (`:45`) | `NEXT_DIST_DIR` atau `.next` — dipakai `uji:alur`/`dev:staging` supaya tidak menimpa dev server |
| `poweredByHeader: false` | |
| `transpilePackages: ['geist']` (`:51`) | paket font perlu ditranspilasi di Next 14 |
| `experimental.serverActions.bodySizeLimit: '1mb'` (`:54`) | tidak ada server action yang memakai (§5) |
| `outputFileTracingIncludes` (`:65`) | berkas yang dibaca saat berjalan: gambar CFIT repo (cadangan "Deploy 1" H6) untuk 5 jalur, dan 11 berkas norma/tafsir untuk `/hrd/psikotes` & `/hrd/psikotes/norma/[kode]` |
| `outputFileTracingExcludes` (`:141`) | `'**'` → `.git`, `.next/cache`, `.next-*`, `src`, `scripts`, `uji`, `docs`, `prisma/migrations`, `*.md`, dll. Menutup function CFIT yang menyeret seluruh folder (±270 MB). **Tidak berjalan di Windows** (Next membangun pola dengan `\`), hanya di build Linux Vercel |
| `headers()` (`:162`) | header keamanan untuk `/:path*`: X-Frame-Options DENY, nosniff, Referrer-Policy no-referrer, Permissions-Policy, HSTS 2 tahun, X-Robots-Tag noindex. Tanpa CSP |
| `redirects()` (`:180`) | 4 alamat lama → 308 permanen (`/hrd/lowongan`, `/hrd/screening`, `/hrd/tes`, `/hrd/simulasi`) |
| `images` | tidak ada; `next/image` tidak dipakai (§9) |

### `vercel.json`

```json
{ "regions": ["sin1"],
  "ignoreCommand": "bash scripts/vercel-ignore.sh",
  "crons": [ {"path": "/api/cron/lamaran-sync",   "schedule": "0 1 * * *"},
             {"path": "/api/cron/simulasi-bersih","schedule": "0 2 * * *"} ] }
```

Function di Singapura (dekat Supabase `ap-southeast-1`). Dua cron harian
(08.00 dan 09.00 WIB).

### `scripts/vercel-ignore.sh` — kapan build dilewati

| Keadaan | Hasil |
|---|---|
| `VERCEL_GIT_COMMIT_REF` bukan kosong/`main` | **LEWATI** (staging & branch kerja tidak pernah di-build) |
| `VERCEL_GIT_PREVIOUS_SHA` kosong | BUILD |
| commit pembanding tidak ada di clone dangkal | BUILD |
| `git diff <sukses-terakhir> HEAD` hanya menyentuh `docs/`, `uji/`, `**/*.md` | **LEWATI** |
| perubahan lain / git galat | BUILD |

Pembandingnya deployment **sukses terakhir**, bukan `HEAD^`. Setiap build =
satu deployment tersimpan (Functions Storage).

---

## 3. Peta route

Hasil `next build`: **semua halaman `ƒ (Dynamic)`** kecuali `/` dan
`/_not-found` (statis). Setiap `page.tsx` di bawah menulis
`export const dynamic = 'force-dynamic'`; tidak ada `revalidate`, ISR, atau
`generateStaticParams`. Halaman HRD juga memanggil `getServerSession()` (cookie)
lewat layout & guard, jadi dinamis dengan sendirinya.

### 3a. Jalur kandidat & user (tanpa login)

| Alamat | Jenis | Kueri utama | Seberapa sering |
|---|---|---|---|
| `/t/[token]` | halaman | `resolveCandidateSession` (sesi + kandidat + seluruh attempt + **baris `test_definitions` utuh**), `touchAccess` update | per pembukaan tautan |
| `/t/[token]/profile` | halaman | sesi + lamaran | sekali per kandidat |
| `/t/[token]/test/[attemptId]` | halaman, First Load 112 kB | sesi, item + opsi (tanpa kunci), tautan video (`video_youtube`), bila perlu **daftar berkas Supabase Storage** (`videoTersedia()` di `:122`, `:267`) | per pembukaan/muat ulang tes |
| `/t/[token]/done` | halaman | sesi | sekali |
| `/s/[token]` | halaman | tautan screening + naskah + form + pertanyaan | per pembukaan |
| `/u/[token]` | halaman, 110 kB | tautan hasil, hasil beku/terkini, tafsir, prescreening | per pembukaan user |
| `POST /api/candidate/[token]/profile` | route | sesi, update kandidat (transaksi) | sekali per kandidat |
| `POST …/attempt/[attemptId]/start` | route | `startAttempt()` | sekali per tes |
| **`GET …/attempt/[attemptId]/time`** | route | guard (1 kueri berinclude) + `assertAttemptOpen` (`findUniqueOrThrow`) + **update `lastHeartbeatAt`** (`time/route.ts:16,24,26`) | **tiap 15 detik per kandidat yang sedang mengerjakan** (`SYNC_MS = 15_000` di keenam runner) |
| **`POST …/attempt/[attemptId]/answer`** | route | guard + attempt + item + (CFIT) bagian + jawaban lama + `rawResponse.upsert` (`answer/route.ts:35,66,178,294,347`) | **per jawaban**: PAPI 90, CFIT ≥50, Kraepelin s.d. 130 dalam 8 menit, DISC/Belbin puluhan |
| `POST …/attempt/[attemptId]/bagian/[nomor]` | route | attempt + bagian (create/update) | 4× per CFIT (+ tombol Lanjut) |
| **`GET …/attempt/[attemptId]/gambar/[nomor]`** | route, nodejs | guard + attempt (dengan `config`, `sections`) + item + `gambar_soal_cfit` + **unduh dari Supabase, dialirkan lewat function** | per gambar soal CFIT: ±50 per kandidat + tetangga/perbesar; header `private, max-age=3600` |
| `GET …/attempt/[attemptId]/video/[nama]` | route, nodejs | guard + attempt, lalu **307 ke signed URL Supabase** (3 jam), `no-store` | per pemutaran video Storage (hanya kalau YouTube kosong) |
| `POST …/attempt/[attemptId]/submit` | route | `closeAttempt` (transaksi) + scoring (transaksi kedua, bisa menghitung ratusan baris kontribusi) | sekali per tes |
| `POST /api/screening/[token]` | route | simpan jawaban / simpan sementara / tolak | per kiriman + simpan sementara per langkah formulir |

### 3b. Halaman HRD

Semua melewati middleware + `hrd/layout.tsx`, yang pada **setiap navigasi**
menjalankan `getServerSession`, `mailDelivery.count({status: GAGAL})`
(`layout.tsx:26`) dan `screeningSubmission.count(...)` (`:37` →
`screening-link.ts:912`). Guard halaman menambah satu `hrdUser.findUnique`.

| Alamat | First Load | Kueri utama | Catatan |
|---|---|---|---|
| `/hrd` (Kandidat) | 106 kB | `bacaCorongRingkas()` **tanpa batas**, kotak masuk **seluruh baris** NEW+IGNORED, `ringkasSemuaLowongan()`, groupBy `riwayat_tahap`, lamaran gugur **seluruhnya** dengan nama/email, `riwayat_tahap` periode, `testSession.findMany take 100` (`src/lib/ringkasan-kandidat.ts:81-208`, `app/hrd/page.tsx:43-63`) | halaman pertama setelah login |
| `/hrd/lamaran` (Progress rekrutmen) | **246 kB** (terbesar) | Promise.all 8 kueri (`page.tsx:420-519`): kotak masuk 1 halaman, `count`, `groupBy status`, `testSession.count`, `mailSyncState`, `daftarPosisi`, `ringkasSemuaLowongan`, **`bacaCorongRingkas()` tanpa batas**; lalu baris 1 halaman dengan `ISI_LAMARAN` (termasuk `bodyText` email, `:606`, `:920`), surat undangan, screening, kiriman | dimuat ulang **setiap `router.refresh()`** sesudah tombol (≥25 titik di `LamaranList.tsx`), tiap ganti tab/halaman/saringan |
| `/hrd/pengaturan-lowongan` | 124 kB | `ringkasSemuaLowongan`, `hitungBerjalanPerLowongan` (memanggil `bacaCorongRingkas`) (`lowongan/IsiLowongan.tsx:80-85`), pustaka dokumen | tab Lowongan / Dokumen |
| `/hrd/pengaturan-lowongan/[id]` | 147 kB | lowongan + paket + user + `hitungBerjalanPerLowongan` (`[id]/page.tsx:134`) | |
| `/hrd/pengaturan-lowongan/dokumen/[akarId]` | 121 kB | keluarga form + pertanyaan | |
| `/hrd/template-pesan` | 108 kB | `template_kiriman`, `wa_templates`, lowongan | |
| `/hrd/psikotes` | 103 kB | test_definitions + norma + kelengkapan (membaca **berkas repo** norma/tafsir, sidik), `videoTersediaRinci()` ke Supabase (tab Video) | admin & HRD |
| `/hrd/psikotes/norma/[kode]` | 158 kB | norma/tafsir berversi; panel penerapan bisa menghitung kering ≤400 hasil | admin |
| `/hrd/psikotes/cfit` | 105 kB | item CFIT + `gambar_soal_cfit` + lebar berkas repo | admin |
| `/hrd/results/[resultId]` | 134 kB | hasil + skor + kontribusi + salinan beku; `?banding=1` hitung kering | |
| `/hrd/sessions/[sessionId]` | 127 kB | sesi lengkap + log | |
| `/hrd/sessions/[sessionId]/hasil` | 110 kB | cetak gabungan semua hasil sesi | |
| `/hrd/surat` | 101 kB | `mail_deliveries` gagal | |
| `/hrd/pengguna`, `/hrd/akun`, `/hrd/login`, `/keluar` | 99–107 kB | ringan | |

### 3c. Route API HRD (semua `getApiHrdUser`/`getApiAdminUser`)

| Route | Metode | Pemakai & frekuensi | `maxDuration` |
|---|---|---|---|
| `/api/hrd/lamaran/[id]` (1024 baris) | POST | aksi per lamaran (Lolos CV, Tidak lolos, Cadangan, sunting…); **massal = 1 permintaan per lamaran, 3 serentak** | 60 |
| `/api/hrd/kiriman` (656) | POST | SIAPKAN/KIRIM/TAUTAN_WA/ANTREAN/TEMPLATE; kirim = **1 permintaan per kandidat, berurutan**; `ANTREAN` saat halaman dibuka | 60 |
| `/api/hrd/lamaran/manual` | POST | Input lamaran (bisa sampai buat sesi + kirim email) | 60 |
| `/api/hrd/lamaran/sync` | POST | tombol "Tarik email" — **diulang browser s.d. 200 putaran × 25 email** (`InputLamaran.tsx:149`) | bawaan |
| `/api/hrd/lamaran/impor` | POST | CSV Glints | |
| `/api/hrd/lamaran/[id]/lampiran/[attachmentId]` | GET | buka CV: **unduh dari IMAP saat diminta**, `private, no-store` | |
| `/api/hrd/lamaran/[id]/interview` | GET | data jendela interview langsung | |
| `/api/hrd/sessions/[sessionId]` (832) | GET, POST | DECIDE, jadwal, relink, kirim ulang, sesuaikan tes… | 60 |
| `/api/hrd/sessions/[sessionId]/hasil` | GET | jendela Tinjau hasil (saat dibuka) | |
| `/api/hrd/sessions/[sessionId]/jadwal` · `/wa-interview` · `/kirim-hasil` | GET/POST | jendela masing-masing | kirim-hasil 60 |
| `/api/hrd/hasil/[resultId]/jawaban` | GET | tampilan Jawaban + **hitung ulang kering** setiap tab tes dibuka (`?isi=status`) | |
| `/api/hrd/hasil-massal` | POST | ringkasan kirim massal (baca) | |
| `/api/hrd/jendela-dibuka` | POST | BUKA/TUTUP setiap pop-up tindakan dibuka/ditutup | |
| `/api/hrd/screening/*` (8 route) | GET/POST/DELETE | pustaka dokumen, tautan, jawaban | tautan 60 |
| `/api/hrd/lowongan`, `/[id]` (630) | POST/DELETE | buat & atur lowongan | |
| `/api/hrd/psikotes/{tes,video,norma,tafsir,cfit/*}` | POST/GET | admin; `norma` & `tafsir` memproses batch hitung ulang (10 hasil/permintaan, diulang browser) | norma, tafsir 60 |
| `/api/hrd/cfit/gambar/[nomor]`, `/psikotes/cfit/gambar/[id]` | GET | gambar CFIT untuk HRD, **dialirkan** dari Supabase | |
| `/api/hrd/results/[resultId]/{recalculate,review}` | POST | admin / HRD | |
| `/api/hrd/surat/[id]` | POST | kirim ulang surat | 60 |
| `/api/hrd/template-wa`, `/[id]`, `/departemen`, `/users`, `/users/[id]`, `/account/password`, `/simulasi` | | jarang | |
| `/api/hrd/sessions` | POST | **tanpa pemanggil hidup** — hanya `CreateLinkPanel.tsx` yang tidak dipasang (§13) | |

### 3d. Lainnya

| Route | Isi |
|---|---|
| `/api/auth/[...nextauth]` | NextAuth (login, sesi, CSRF) |
| `/api/cron/lamaran-sync` | `syncMailbox()` sekali (1 batch 25 pesan) — `cron/lamaran-sync/route.ts` |
| `/api/cron/simulasi-bersih` | `bersihkanSimulasiLama()` (`src/lib/simulasi.ts:261`) |

---

## 4. Middleware

`src/middleware.ts` — `withAuth` NextAuth, hanya memeriksa JWT di cookie
(tanpa database), mengalihkan ke `/hrd/login` kalau tidak ada.

```ts
matcher: ['/hrd/:path((?!login).*)', '/hrd', '/api/hrd/:path*']
```

Yang melewatinya: setiap permintaan halaman HRD (termasuk prefetch RSC dari
`<Link>` dan `router.refresh()`), dan setiap `/api/hrd/**`. Yang **tidak**:
`/t`, `/s`, `/u`, `/api/candidate`, `/api/screening`, `/api/cron`,
`/api/auth`, aset statis.

---

## 5. Server actions, route handler, cron, email, IMAP, WhatsApp

- **Server actions**: tidak ada (`'use server'` tidak ditemukan). Semua tulis
  lewat route handler `POST` dengan `fetch` dari komponen klien.
- **Cron**: dua, harian (§2). `CRON_SECRET` kosong → route 404; di lingkungan
  uji cron dimatikan (`readCronSecret()`).
- **Email keluar** — `src/lib/mailer.ts` (968 baris): SMTP hosting cPanel
  (`mail.infarm.co.id`), nodemailer `MailComposer` + `SMTPConnection` sendiri
  (`kirimLewatSmtp()`), transport dibuat per kiriman (`:56-76`). Batas waktu
  `BATAS_SMTP` (`src/lib/smtp-ulang.ts:24`): sambung 20 dtk, salam 15, soket
  20, total 45 dtk/surat; ulang sekali hanya sebelum DATA. Satu pesan satu
  penerima. Batas hosting 200/jam, 2.400/hari, 20 penerima/pesan (gabungan
  dengan sistem lain). Aplikasi membatasi 150 email sekaligus
  (`template-kiriman.ts:135`) dan memeriksa jatah 60 menit di server. Bisa
  dimatikan lewat env; di staging ditahan (`jsonTransport`) / dialihkan
  (`surat-uji.ts`). Setiap surat dicatat di `mail_deliveries`.
- **Tarik email (IMAP)** — `src/lib/mailbox.ts`: `BATCH = 25` (`:26`), mailbox
  dibuka `readOnly` (`:299`), yang diambil hanya `envelope` + `bodyStructure`
  (`:411-422`); lampiran **tidak disimpan**, diunduh dari IMAP saat CV dibuka
  (`:620-632`). Pemicu: cron harian + tombol yang diulang browser sampai habis.
- **WhatsApp**: tidak ada API. Aplikasi menyusun teks + nomor, HRD membuka
  `wa.me` sendiri. Antrean tersimpan di `kiriman_kandidat` (status
  `DISIAPKAN_WA`/`DIBUKA_WA`), tautan disusun ulang per tombol "Siapkan pesan".
- **Webhook**: tidak ada.

---

## 6. Akses data

### Setup Prisma

`src/lib/prisma.ts`: singleton di `globalThis` (hanya disimpan di non-produksi;
di produksi satu klien per instans modul), log `error` saja.

| | Nilai |
|---|---|
| `DATABASE_URL` | transaction pooler Supabase `aws-0-ap-southeast-1.pooler.supabase.com:6543`, `?pgbouncer=true` |
| `connection_limit` | **tidak diatur** → bawaan Prisma (CPU × 2 + 1 per instans) |
| `DIRECT_URL` | session pooler, hanya untuk `migrate` |
| Pengulang sambungan | `scripts/_prisma-ulang.cjs`, hanya uji/seed (`NODE_OPTIONS=--require`), tidak di produksi |

### Transaksi & SQL mentah

- `$transaction` di **22 berkas, 38 tempat**. Interaktif ber-timeout panjang:
  `norma-simpan.ts:252` (120 dtk), `tafsir-simpan.ts:219` (60 dtk),
  `posisi.ts:354` (30 dtk, gabung lowongan), `TRANSAKSI_RIWAYAT` 20 dtk /
  `TRANSAKSI_RIWAYAT_LOWONGAN` 30 dtk (`riwayat-aturan.ts:79,86`),
  `screening-store.ts:1151` (20 dtk). Lewat pgbouncer mode transaksi, satu
  transaksi interaktif menahan satu sambungan pooler selama berjalan.
- `$queryRaw` 3 tempat, semuanya kunci `FOR UPDATE`: `riwayat-tahap.ts:96`
  (banyak lamaran sekaligus), `prescreening-wa.ts:254`, `screening-store.ts:1071`.
- Hampir setiap aksi lamaran membuka transaksi riwayat (kunci baris → baca tab
  sebelum → aksi → baca tab sesudah → tulis). Aksi lowongan membaca corong
  ringkas lowongan itu di dalam transaksi (`riwayat-tahap.ts:215`).

### Pola yang terlihat

- **Agregasi di JS atas seluruh corong**: `bacaCorongRingkas()`
  (`src/lib/hitung-tab.ts:151`) `findMany` **tanpa `take`**, `select` sempit
  tapi bersarang (screenings take 8, testSession + attempts + progress), lalu
  `tahapLamaran()` per baris di memori. Dipanggil `/hrd/lamaran`, `/hrd`,
  tab Lowongan, Rincian lowongan, dan transaksi aksi lowongan.
- **`/hrd` (Kandidat)** memuat seluruh kotak masuk (`ringkasan-kandidat.ts:82`,
  hanya untuk dihitung & `min(receivedAt)`), seluruh lamaran gugur dengan
  nama/email untuk menyaring data uji (`:153`), lalu daftar `IN (...)` yang
  bisa berisi ribuan id (`:113`, `:132`, `:199`).
- **`include` tanpa `select` di akar**: `ISI_LAMARAN` (`lamaran/page.tsx:133`)
  memuat seluruh kolom `applications`, termasuk `bodyText` & `rawData`, yang
  diteruskan ke browser (`:920`).
- **Guard kandidat memuat `testDefinition` utuh** (`candidate-session.ts:24-34`):
  `config` JSON + `instructions` setiap attempt, pada setiap `/time` dan
  setiap jawaban.
- N+1 yang disengaja di sisi **klien**: aksi massal & kirim massal = satu
  permintaan per lamaran (masing-masing guard + transaksi + riwayat).
- `ringkasan-kandidat.ts:234` `position.findUnique` tunggal (bukan dalam loop).

### Indeks

Indeks yang ada (dari `prisma/schema.prisma`): `applications` (status,
applicantEmail, receivedAt, positionId, unik source+externalId),
`test_sessions` (status, candidateId, positionId, tokenId unik),
`screening_submissions` (status, applicationId, agreementId, hasilTinjauan,
tokenId unik), `riwayat_tahap` (applicationId+terjadiPada, terjadiPada,
tahapAsal+terjadiPada), `kiriman_kandidat` (applicationId+jenis+pada),
`mail_deliveries` (status+terakhirDicoba), `raw_responses` (unik attempt+item),
`result_score_contributions` (2 indeks), `norm_bands`, `catatan_pengaturan`,
`lamaran_dibuka`, `jendela_dibuka`, `gambar_soal_cfit`, dll.

Kolom yang sering disaring dan **tanpa indeks khusus** (dugaan, belum diukur):
`applications.testSessionId` — **tidak unik dan tanpa indeks**
(`schema.prisma:2538`), padahal dipakai `KOTAK_MASUK`/`SUDAH_MASUK_CORONG` di
setiap muat Progress rekrutmen & Kandidat; gabungan `applications.status +
positionId + receivedAt` untuk halaman kotak masuk; `test_sessions.simulasi`
(`:1525`); `screening_submissions.jenis` (`:1211`). `test_results.testAttemptId`
sudah unik (`:2006`); `test_attempts.testSessionId` tercakup prefiks indeks
unik gabungan.

### 10 kueri / jalur terberat (perkiraan)

| # | Jalur | Lokasi | Kenapa |
|---|---|---|---|
| 1 | `bacaCorongRingkas()` di Progress rekrutmen | `hitung-tab.ts:151`, `lamaran/page.tsx:518` | seluruh corong + relasi bersarang, setiap muat & setiap `router.refresh()` |
| 2 | Ringkasan halaman Kandidat | `ringkasan-kandidat.ts:81-208` | corong penuh + kotak masuk penuh + gugur penuh + groupBy & findMany `riwayat_tahap` dengan daftar `IN` besar |
| 3 | `GET /time` kandidat | `time/route.ts`, `candidate-session.ts:24,368` | 3 kueri (1 berinclude test_definitions utuh) + 1 UPDATE tiap 15 dtk per kandidat aktif |
| 4 | `POST /answer` kandidat | `answer/route.ts` | ±6 kueri per jawaban × ratusan jawaban per kandidat |
| 5 | Gambar CFIT kandidat | `gambar/[nomor]/route.ts:57-99`, `cfit-gambar.ts:72-90` | ±5 kueri + unduh Storage + kirim ulang bytes lewat Vercel, ±50× per kandidat |
| 6 | Baris halaman Progress rekrutmen (`ISI_LAMARAN`) | `lamaran/page.tsx:133,606` | kolom penuh termasuk isi email, untuk 20–100 baris |
| 7 | Scoring saat submit | `scoring/run.ts` | transaksi kedua menulis skor + ratusan `result_score_contributions` |
| 8 | `hitungBerjalanPerLowongan()` | `hitung-tab.ts:244` | corong per lowongan + groupBy; tab Lowongan, Rincian, lowongan ditutup di Progress |
| 9 | Aksi lowongan dengan riwayat | `riwayat-tahap.ts:215` | baca corong lowongan + `createMany` di dalam transaksi 30 dtk |
| 10 | Bandingkan/hitung ulang norma & tafsir | `hitung-ulang.ts` (`BATAS_PRATINJAU = 400`, `:351`), `disc-aturan.ts` | hitung kering ≤400 hasil per klik; vektor DISC ±3 dtk CPU |

Tambahan: `hitungUlangAudit()` di tampilan Jawaban menjalankan engine penuh
setiap kali tab tes di jendela Tinjau hasil dibuka.

---

## 7. Skema database

46 model, 51 migrasi terpasang di staging (52 folder). Satu-satunya JSONB besar:
`raw_responses.answer`, `test_results.summary/calculation_steps`,
`screening_submissions.jawaban`, `tafsir_versi.isi`, `test_definitions.config`.

### Hitungan baris staging (24 Okt 2026, baca saja)

Staging **sengaja nyaris kosong** (diisi HRD sendiri), jadi angka ini hanya
memperlihatkan data referensi psikotes. Ukuran database staging: **18,5 MB**.

| Tabel | Baris | Ukuran (KB) | Jenis |
|---|---|---|---|
| norm_bands | 1.036 | 400 | referensi norma |
| test_item_options | 676 | 352 | bank soal |
| result_score_contributions | 352 | 480 | **tumbuh per hasil** (±70 per hasil) |
| test_items | 312 | 256 | bank soal |
| raw_responses | 301 | 680 | **tumbuh per jawaban** (±60 per attempt di staging) |
| gambar_soal_cfit | 61 | 120 | |
| test_result_scores | 56 | 192 | tumbuh per hasil |
| profile_references / profile_rules / dimension_references | 40 / 40 / 29 | | referensi lama |
| riwayat_tahap | 10 | 776 | **tumbuh per kejadian** |
| catatan_pengaturan | 8 | 64 | log pengaturan |
| norm_tables | 8 | | |
| applications | 6 | 352 | tumbuh per email |
| tafsir_versi | 5 | 232 | |
| test_results / test_attempts | 5 / 5 | | |
| kiriman_kandidat / mail_deliveries / review_logs | 3 / 3 / 2 | | **log, tumbuh** |
| sisanya (hrd_users, positions, test_sessions, jendela_dibuka, …) | 0–6 | | |

Produksi **tidak diukur**. Rujukan di dokumen repo: produksi punya ±1.930
lamaran Tidak lolos (CLAUDE.md, M2b) dan 847 lamaran pada 11 Sep 2026 —
cek angka sungguhannya di dasbor Supabase.

### Relasi penting

`Application` → `TestSession` (1:1 lewat `testSessionId`) → `TestAttempt` (per
tes) → `RawResponse` (per soal), `AttemptSection` (CFIT), `TestResult` →
`TestResultScore`, `ResultScoreContribution`, `HasilTerkirim`. `TestSession` →
`HiringProgress`, `ResultLink` (→ `PositionUser`). `Application` →
`ScreeningSubmission` (→ `ScreeningSubmissionForm` → `ScreeningForm`),
`ApplicationAttachment`, `MailDelivery`, `KirimanKandidat`, `RiwayatTahap`,
`LamaranDibuka`, `JendelaDibuka`. `Position` → paket (`PositionTest`,
`PositionScreeningForm`, `naskah`), `PositionUser`, `TemplateKiriman`,
`Departemen`. `TestDefinition` → `TestItem` → `TestItemOption`, `NormTable` →
`NormBand`, `TafsirVersi`, `GambarSoalCfit`.

### Tabel yang terus tumbuh

`applications` (+ `application_attachments`), `raw_responses`,
`result_score_contributions`, `test_result_scores`, `riwayat_tahap`,
`mail_deliveries`, `kiriman_kandidat`, `review_logs`, `catatan_pengaturan`,
`lamaran_dibuka`, `jendela_dibuka` (upsert, per pasangan), `hasil_terkirim`,
`screening_submissions`. Tidak ada pembersih kecuali sesi simulasi (24 jam).

---

## 8. Supabase di luar Postgres

| Fitur | Dipakai? | Rincian |
|---|---|---|
| Storage `video-instruksi` (privat) | ya | 6 video MP4 (sampai ±60 MB). Route mengembalikan **307 ke signed URL** 3 jam (`video-storage.ts:105`, `video/[nama]/route.ts:65`) — byte video tidak lewat Vercel. Hanya dipakai kalau tautan YouTube kosong. Halaman tes & tab Video memanggil `object/list` ke Supabase untuk memeriksa berkas ada (`video-storage.ts:64`, `no-store`) |
| Storage `soal-cfit` (privat) | ya | ±61 gambar JPEG ±150 KB. **Dialirkan lewat function Vercel** (`cfit-gambar.ts:90` → `cfit-gambar-storage.ts:44` `object/authenticated`), header `private, max-age=3600` (`cfit-gambar-aturan.ts:167`); versi per id `immutable` sehari (`:178`). Unggah pengganti admin lewat route |
| Auth | **tidak** | NextAuth sendiri, tabel `hrd_users` |
| Realtime | tidak | |
| Edge Functions | tidak | |
| supabase-js | tidak | Storage lewat REST `fetch` + service role key (server saja) |
| Data API (PostgREST/GraphQL) | **ditutup** | RLS menyala di semua tabel tanpa policy + `REVOKE ALL` anon/authenticated (migrasi `20261029120000_rls_semua_tabel`); `npm run cek:rls` |

Jalur unduh: kandidat & HRD → route Vercel → Supabase Storage (gambar CFIT);
kandidat → route Vercel (307) → Supabase (video); kandidat → YouTube-nocookie
(video, kalau tautan diisi).

---

## 9. Aset & klien

- **Font**: Geist lewat paket `geist` (`next/font/local`) + Montserrat lewat
  `next/font/google` — keduanya self-hosted saat build (`src/app/layout.tsx:2-23`).
- **Gambar**: `next/image` **tidak dipakai** (sengaja, `<img>` biasa) → tidak
  ada biaya Image Optimization. `public/`: 4 logo (20–57 KB),
  `public/brand/logo-infarm-career.png` (43 KB), `public/suara/pindah.mp3` (15 KB).
- **Bundle** (`next build`, First Load JS): bersama **87,3 kB**; terbesar
  `/hrd/lamaran` **246 kB** (halaman 59 kB), `/hrd/psikotes/norma/[kode]`
  158 kB, `/hrd/pengaturan-lowongan/[id]` 147 kB, `/hrd/results/[resultId]`
  134 kB, `/hrd/sessions/[sessionId]` 127 kB; runner tes kandidat 112 kB.
  Middleware 50,3 kB.
- **Komponen klien besar** (baris): `hrd/lamaran/LamaranList.tsx` **6.117**,
  `_ui/JendelaKirim.tsx` 1.365, `pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx`
  1.209, `lamaran/TambahManual.tsx` 1.197, `t/…/CfitRunner.tsx` 1.192,
  `screening/NaskahManager.tsx` 1.155, `s/[token]/FormScreeningKandidat.tsx` 1.143.
- **Pustaka berat**: tidak ada (grafik SVG tulis tangan, tanpa chart/pdf/xlsx).

---

## 10. Cache

- `unstable_cache`, `revalidateTag`, `revalidatePath`, `react cache()`,
  `export const revalidate`: **tidak dipakai**. Semua halaman `force-dynamic`.
- Fetch ke Supabase Storage memakai `cache: 'no-store'` (`video-storage.ts:68,110`).
- Header `Cache-Control` yang dipasang route:

| Route | Header |
|---|---|
| gambar CFIT (kandidat & HRD, per nomor) | `private, max-age=3600` |
| gambar CFIT per versi (HRD) | `private, max-age=86400, immutable` |
| video kandidat (307) | `private, no-store, max-age=0` |
| lampiran CV | `private, no-store` |
| kunci CFIT, unduh CSV norma, unduh berkas tafsir | `no-store` |
| route lain | bawaan Next untuk route dinamis (tidak di-cache) |

- Cache di memori proses: kelas kombinasi DISC per norma (`disc-aturan.ts`)
  disimpan per instans function.

---

## 11. Polling & pembaruan otomatis

| Komponen | Interval | Memanggil | Layar |
|---|---|---|---|
| `DiscRunner`, `PapiRunner`, `BelbinRunner`, `CfitRunner`, `KraepelinGridRunner`, `KraepelinRunner` | **15 dtk** (`SYNC_MS`) | `GET /api/candidate/…/time` | kandidat, selama tes berjalan |
| keenam runner | 250 ms–1 dtk | lokal saja (hitung sisa waktu / tempo) | kandidat |
| `KraepelinGridRunner.tsx:497` | per tempo | lokal (aba-aba suara) | kandidat |
| `_ui/JamSekarang.tsx:45` | 1 dtk | lokal (jam) | bilah atas HRD |
| `InputLamaran.tsx` tarik email | berulang sampai habis, ≤200 putaran | `POST /api/hrd/lamaran/sync` | HRD, saat tombol ditekan |
| `useHitungUlang.ts` | berulang per batch 10 | `POST /api/hrd/psikotes/norma`/`tafsir` | admin, saat diminta |
| aksi massal Progress rekrutmen | 3 serentak | `POST /api/hrd/lamaran/[id]` | HRD |
| `router.refresh()` | sesudah hampir setiap tombol (≥55 titik, 25+ di `LamaranList.tsx`) | memuat ulang seluruh halaman server | HRD |

Tidak ada SWR, refetch saat fokus, atau `visibilitychange`.

---

## 12. Skrip npm

"Menulis" = menulis ke database. `.env` di repo = **produksi**; skrip
berpengaman menolak produksi tanpa `--produksi` + ketik ref
(`pastikanSasaran()` / `tolakTulisProduksi()`); skrip staging memuat
`.env.staging` lewat `scripts/_staging-env.ts`.

| Kelompok | Skrip | Fungsi | Menulis? |
|---|---|---|---|
| dev | `dev`, `build`, `start`, `typecheck`, `lint` | server dev/produksi; `build` = `prisma generate && next build`; `lint` belum dikonfigurasi (wizard) | — |
| db | `db:generate`, `db:migrate` (lokal saja), `db:deploy` (produksi), `db:studio`, `db:seed` | migrasi & seed | deploy/seed **ya** |
| staging | `dev:staging`, `staging:migrasi`, `seed:staging`, `staging:hapus-kandidat`, `staging:salin-pengaturan`, `staging:salin-psikotes`, `uji:alur` | dev ke staging (:3200), migrasi, isi/hapus/salin data, uji Playwright | ya (staging; salin = baca produksi) |
| import | `import:*` (14), `tafsir:awal` | bank soal, norma, tafsir dari `prisma/data/` | ya (berpengaman) |
| buat | `buat:kolom-kraepelin`, `buat:soal-kraepelin-grid` | bangkitkan berkas data | berkas saja |
| verify | `verify:disc/belbin/papi/kraepelin/kraepelin-grid/cfit` | uji engine dari berkas | tidak |
| cek murni | `cek:norma, tafsir, papi-norms, subjek, jadwal, lingkungan, tahap, durasi, lowongan, screening, whatsapp, naskah, sesi, hasil, masuk, profil, undangan, hasil-user, surat, simulasi, video, gambar-cfit, kraepelin-benih, pengaman-skrip` | aturan murni | tidak |
| cek/periksa DB | `cek:akun`, `cek:rls`, `cek:konsistensi`, `cek:checksum-migrasi`, `cek:hitung-ulang` (staging), `periksa:norma`, `periksa:video`, `periksa:gambar-cfit`, `laporan:sow-template` | baca database/Storage | tidak |
| `cek:mail` | | kirim surat percobaan | surat sungguhan |
| pemeliharaan | `riwayat:isi-awal`, `cfit:jumlah-jawaban`, `cfit:pindah-gambar`, `tes:aktif`, `posisi:rapikan`, `rapikan:tanggal`, `bekukan:hasil-terkirim`, `set-password`, `sisakan:kandidat` | dry-run bawaan, `--tulis`/opsi untuk menulis | ya (berpengaman) |
| reset | `reset:data`, `reset:lamaran` (staging saja), `reset:kandidat`, `reset:jenis-form` (menolak produksi) | hapus data | ya |
| **`link`** | `scripts/create-link.ts` | buat link tes dari terminal | **ya — tanpa `pastikanSasaran()`**, jadi menulis ke `.env` (produksi) tanpa tanya; tidak ada di daftar `cek:pengaman-skrip` |

`scripts/ukur-corong.ts` ada tanpa entri npm — pengukur beban Progress
rekrutmen (baca saja).

---

## 13. Kerapian kode

- **Ukuran**: `src/` ±90.500 baris, `scripts/` ±20.500, `uji/` ±5.700,
  `prisma/` ±3.100 (+ `schema.prisma` 3.035). Terbesar:
  `hrd/lamaran/LamaranList.tsx` **6.117**, `lib/screening.ts` 1.560,
  `_ui/JendelaKirim.tsx` 1.365, `hrd/lamaran/page.tsx` 1.220,
  `PenyuntingDokumen.tsx` 1.209, `TambahManual.tsx` 1.197, `CfitRunner.tsx`
  1.192, `lib/screening-store.ts` 1.176, `lib/sessions.ts` 1.160,
  `NaskahManager.tsx` 1.155, `lib/tahap.ts` 1.148, `FormScreeningKandidat.tsx`
  1.143, `lib/norma.ts` 1.077, `RincianLowongan.tsx` 1.056,
  `api/hrd/lamaran/[id]/route.ts` 1.024. Komentar "kenapa" sangat padat,
  jadi baris kode efektif jauh lebih sedikit.
- **TODO/FIXME**: nol (satu "XXX" adalah contoh teks tautan YouTube).
- **Kode mati**:
  - `src/app/hrd/CreateLinkPanel.tsx` (287 baris) — tidak diimpor; satu-satunya
    pemanggil `POST /api/hrd/sessions` (`src/app/api/hrd/sessions/route.ts`).
  - `src/app/hrd/_ui/Corong.tsx` (93 baris) — tidak diimpor.
  - Aksi lama yang masih diterima route tapi tidak dikirim layar: `TUNDA`
    (lamaran), `lanjut: true` (bagian CFIT); cadangan berkas repo gambar CFIT
    menunggu "Deploy 2".
  - Folder `hrd/lowongan`, `hrd/screening`, `hrd/tes`, `hrd/simulasi` tidak
    lagi punya halaman sendiri (alamatnya 308), tapi komponennya dipakai
    halaman baru — bukan kode mati.
- **Dependensi tak terpakai**: `mailparser` + `@types/mailparser` (tidak ada
  impor). `eslint` + `eslint-config-next` terpasang tanpa `.eslintrc`.
- **Duplikasi yang terlihat**: enam runner tes menulis ulang logika sinkron
  waktu yang sama (`syncTime` + `setInterval(…, SYNC_MS)`); konstanta
  `SUDAH_MASUK_CORONG` ditulis dua kali (`hitung-tab.ts` dan `lamaran/page.tsx`,
  disengaja dan dijaga pemeriksaan diri); blok `outputFileTracingIncludes`
  norma/tafsir disalin untuk dua route di `next.config.mjs`.
- Sisa berkas: `src/tsconfig.tsbuildinfo` (117 KB, di-`.gitignore`).

---

## 14. Titik yang mungkin boros (temuan saja, belum usulan)

### Vercel

| # | Temuan | Alasan | Lokasi |
|---|---|---|---|
| V1 | Polling `/time` 15 dtk per kandidat aktif | invocation + 4 operasi DB tiap 15 dtk; tes 8–45 menit → 30–180 panggilan per tes per kandidat | runner `SYNC_MS`, `time/route.ts` |
| V2 | Satu invocation per jawaban | ratusan invocation per kandidat; Kraepelin ±130 dalam 8 menit | `answer/route.ts` |
| V3 | Gambar CFIT dialirkan lewat function | ±50 invocation + ±7,5 MB transfer keluar Vercel per kandidat, durasi menunggu unduh Supabase | `gambar/[nomor]/route.ts`, `cfit-gambar.ts:90` |
| V4 | `router.refresh()` setelah hampir setiap tombol | setiap klik memuat ulang seluruh halaman server Progress rekrutmen (8 kueri paralel + corong penuh) | `LamaranList.tsx` (25+ titik) |
| V5 | Aksi & kirim massal 1 permintaan per kandidat | N invocation, masing-masing guard + transaksi + riwayat; email ≤45 dtk masing-masing | `LamaranList.tsx`, `JendelaKirim.tsx`, `api/hrd/lamaran/[id]`, `api/hrd/kiriman` |
| V6 | Middleware di setiap prefetch/RSC HRD | invocation middleware untuk setiap `<Link>` yang diprefetch & setiap refresh | `src/middleware.ts` |
| V7 | Layout HRD menghitung 2 lencana di setiap navigasi | 2 COUNT + guard tiap halaman HRD | `hrd/layout.tsx:26,37` |
| V8 | Tarik email s.d. 200 putaran per klik | sampai 200 invocation IMAP berturut-turut, masing-masing sambung-login IMAP baru | `InputLamaran.tsx:149`, `mailbox.ts` |
| V9 | Hitung ulang kering di tampilan Jawaban / Bandingkan | CPU engine penuh per buka tab tes; ≤400 hasil per Bandingkan | `hitung-ulang-audit.ts`, `hitung-ulang.ts:351` |
| V10 | Payload RSC Progress rekrutmen | `bodyText` email & `rawData` ikut ke browser per baris; halaman 246 kB JS | `lamaran/page.tsx:133,920` |
| V11 | Ukuran function | engine Prisma di setiap paket; function CFIT menyeret folder proyek kalau pengecualian tidak berlaku (diukur ±270 MB lokal, Vercel 55,2 MB vs 10,2 MB per CLAUDE.md) | `next.config.mjs:65,141` |
| V12 | Build | setiap push ke `main` yang menyentuh kode = 1 build + 1 deployment tersimpan | `vercel-ignore.sh` |

### Supabase

| # | Temuan | Alasan | Lokasi |
|---|---|---|---|
| S1 | Corong penuh dibaca berkali-kali | `bacaCorongRingkas()` tanpa batas di 5 jalur, tumbuh linear dengan lamaran yang masuk corong | `hitung-tab.ts:151` |
| S2 | Halaman `/hrd` membaca seluruh kotak masuk & seluruh gugur | baris tumbuh tanpa batas (ribuan), hanya untuk hitungan dan saringan data uji di JS | `ringkasan-kandidat.ts:82,153` |
| S3 | Daftar `IN (...)` raksasa | id dari hitungan JS dikirim balik ke DB (groupBy/findMany `riwayat_tahap`, `applications`) | `ringkasan-kandidat.ts:113-208` |
| S4 | Guard kandidat memuat `test_definitions` utuh | `config`/`instructions` per attempt di setiap `/time` & jawaban → egress DB berulang | `candidate-session.ts:24-34` |
| S5 | UPDATE `lastHeartbeatAt` tiap 15 dtk | tulis WAL/bloat baris `test_attempts` terus-menerus | `time/route.ts:26` |
| S6 | Egress Storage gambar CFIT | ±7,5 MB per kandidat (Supabase → Vercel), cache browser hanya `private` 1 jam | `cfit-gambar-aturan.ts:167` |
| S7 | `object/list` Storage per buka halaman tes | permintaan Storage tiap muat halaman tes bila YouTube kosong | `t/…/test/[attemptId]/page.tsx:122,267`, `video-storage.ts:64` |
| S8 | Transaksi interaktif panjang lewat pgbouncer | sambungan pooler tertahan s.d. 20–120 dtk; banyak aksi kecil juga membuka transaksi + `FOR UPDATE` | §6 |
| S9 | `connection_limit` tidak diatur | tiap instans function bisa membuka beberapa sambungan ke pooler | `.env` `DATABASE_URL` |
| S10 | Tabel yang tumbuh tanpa pembersih | `raw_responses`, `result_score_contributions`, `riwayat_tahap`, log-log | §7 |
| S11 | Kolom penuh `applications` per baris layar | `bodyText`/`rawData` dibaca dari DB untuk setiap baris halaman | `lamaran/page.tsx:133` |
| S12 | Video lewat Storage kalau YouTube kosong | video ±60 MB × enam per kandidat dari kuota egress Supabase (signed URL langsung, tidak lewat Vercel) | `video-storage.ts:105` |
