# Rencana 9j — tab Interview digabung, jadwal massal, penilaian penilai

## ⚠ PERINGATAN RILIS (pemilik, 4 November 2026) — baca sebelum apa pun

Produksi dipakai HRD dan belum tersentuh branch ini maupun branch ringkas.

- **Dua rilis terpisah, tidak boleh bersamaan.** Rilis 1 = `progress-rekrutmen-ringkas`
  (migrasi `alasan_mundur` lalu `alur_gabung`, TANPA `interview_gabung`). Rilis 2 = branch ini,
  paling cepat beberapa hari sesudah rilis 1 dipakai HRD tanpa masalah; migrasi
  `interview_gabung` dipasang sebelum merge. Branch ini baru boleh di-merge setelah branch
  ringkas ada di `main`.
- **Backup database produksi wajib** sebelum memasang migrasi apa pun — langkah pertama.
- **Cek ulang** `typecheck` + `cek:*` sebelum setiap rilis.
- **Rilis 2 butuh uji menyeluruh sendiri** di staging, termasuk screenshot pembanding mockup.
- **Kandidat yang sedang berjalan** dihitung `scripts/pra-rilis-9j.ts` (baca saja).
- **Pemberitahuan ke HRD** sebelum deploy, wajib dicentang.
- **Waktu rilis** saat sepi; rollback lewat Instant Rollback Vercel (migrasi tidak ikut mundur,
  aman untuk kode lama).

Daftar langkahnya: `docs/rencana/persiapan-rilis-9j.md`.

Disusun 4 November 2026 di branch `interview-ringkas` (dari `progress-rekrutmen-ringkas`
@ `ffa147e`, sesudah perbaikan B0). Keputusan: `docs/keputusan-alur-ui-2026-10.md`
bagian **9j** — kalau berkas ini berselisih, dokumen keputusan yang menang. Acuan tampilan:
`docs/mockup/interview/Mockup Tab Interview.html` (enam papan). Bug B1–B7: laporan audit
Fase 1 (4 November 2026).

**Belum ada yang dibangun.** Rencana ini menunggu persetujuan pemilik, lalu dibangun per
tahap. Pembangunan BERHENTI sebelum Tahap 1 (migrasi) untuk minta persetujuan.

Cara uji tiap tahap: `npm run typecheck` + `cek:*` (pengunci baru untuk setiap aturan),
tanpa Playwright. Commit per poin. Tidak push, tidak merge. Branch ini baru di-merge
SESUDAH `progress-rekrutmen-ringkas` dirilis.

## Ringkasan bentuk

- Tab `HASIL_INTERVIEW` hilang sebagai TAB; isinya jadi keadaan di tab `INTERVIEW`
  (`PERLU_KEPUTUSAN`). Keadaan baru: `BELUM_DIJADWALKAN`, `TERJADWAL` (sudah ada),
  `PERLU_KEPUTUSAN`, `TIDAK_HADIR`. Alamat lama `?tab=HASIL_INTERVIEW` diterima dan
  dibaca sebagai tab Interview + chip Perlu keputusan.
- Hasil interview HRD yang tersisa: **Lolos** (= "Pindahkan ke Offering", langsung ke tab
  Offering). Tidak lolos lewat jendela Tidak lolos yang sudah ada. "Perlu interview
  lanjutan" dan "Kandidat tidak hadir" tidak ditawarkan lagi sebagai hasil (nilai enum
  `NEXT_ROUND`/`NO_SHOW` tetap ada untuk data lama — enum Postgres tidak dihapus).
- Tidak hadir jadi TANDA di sesi (kolom baru), bukan hasil.
- Jadwal lama disimpan di tabel riwayat jadwal (baru) setiap kali dijadwalkan ulang.
- Rekomendasi penilai: kode baru `LANJUT · RAGU · TIDAK_LANJUT · TIDAK_HADIR`; kode lama
  dipetakan saat DIBACA (tanpa mengubah baris lama).

## Tahap 0 — bug yang tidak menunggu rancangan baru (tanpa migrasi) — **SELESAI**

Dibangun di `progress-rekrutmen-ringkas` (jawaban benturan 13), lalu dibawa ke branch ini
lewat rebase (4 November 2026): B1 `fb7a687` (`cek:sesi`), B5 `a185c40` dan B6 `07bb10f`
(`cek:hasil-user`), B7 `2ce9709` (`cek:tahap`). Setiap pengunci gagal pada kode lama.
Catatan rilisnya di `docs/rencana/persiapan-rilis-9i.md`. Selisih dari rancangan di bawah:
B5 juga membuat daftar penilai & hitungan "N dari M" selalu menyertakan tautan yang sudah
punya penilaian; B7 hanya untuk sesi TANPA tes (sesi bertes tetap — tombol Batalkan sudah
hilang begitu tesnya selesai); B1 tetap diperbaiki walau panelnya dibuang di Tahap 9.

Rancangan awal:

- **0a. B5** — tautan penilai yang dicabut lalu dikirimi hasil lagi kehilangan penanda
  `INTERVIEW` (`hasil-link.ts:247,298` → `gabungBagian(…, lama.revokedAt ? null : …)`),
  penilaiannya hilang dari layar HRD. Perbaikan: penanda `INTERVIEW` dipertahankan kalau
  user itu masih tamu interview sesi (`interviewGuests`). `cek:hasil-user`.
- **0b. B6** — mencabut centang "Terima hasil" ikut menyempitkan/mencabut tautan penilai
  (`sempitkanIzin()` membuang `INTERVIEW` lewat `bagianIzin()`). Perbaikan:
  `sempitkanIzin()` mempertahankan `INTERVIEW`, dan tautan yang masih berpenanda itu
  tidak dicabut. `cek:hasil-user`.
- **0c. B1** — jendela jadwal dari halaman sesi galat (`JadwalSesiPanel.tsx:44` menyimpan
  `json` utuh, route mengembalikan `{ jadwal }`). Perbaikan satu baris; panelnya sendiri
  dibuang di Tahap 9, tapi perbaikan ini dibutuhkan selama belum dirilis. Pengunci kecil di
  `cek:sesi` (bentuk respons route `jadwal` = yang dibaca panel).
- **0d. B7** — sesi TANPA tes yang dibatalkan tetap di tab Interview (`tahap.ts:136`
  memeriksa keputusan INTERVIEW sebelum CANCELLED). Perbaikan: sesi CANCELLED menang untuk
  sesi tanpa tes. `cek:tahap`. (Tombolnya disembunyikan di Tahap 9, tapi data lama bisa
  sudah begini.)
- B2, B3, B4 diselesaikan di tahap rancangan baru (B2 hilang bersama hasil "Perlu
  interview lanjutan"; B3/B4 di Tahap 5).

## Tahap 1 — migrasi (BERHENTI, minta persetujuan) — hanya menambah

Nama: `20261112090000_interview_gabung` (sesudah `20261111090000_alur_gabung`).
Dipasang ke staging (`staging:migrasi`) lalu produksi (`db:deploy`) SEBELUM kodenya.

`test_sessions` (semua nullable, teks — bukan enum, supaya nilai baru tanpa migrasi):

| Kolom | Isi |
|---|---|
| `interview_jenis` | `ONLINE` / `OFFLINE`; NULL = jadwal lama (lihat Data lama) |
| `undangan_saluran` | `EMAIL` / `WHATSAPP` / `LUAR` — saluran undangan terakhir ke kandidat (B4) |
| `undangan_pada` | kapan undangan terakhir dikirim/dibuka/dicatat, saluran apa pun |
| `tidak_hadir_pada` | tanda tidak hadir dari **HRD** ("Tandai tidak hadir"); NULL = HRD tidak menandai |
| `tidak_hadir_oleh_id` | HRD yang menandai |
| `tidak_hadir_dihapus_pada` | kapan tanda terakhir dihapus (HRD "Hapus tanda" atau Jadwalkan ulang) |

Tanda dari **penilai** tidak disimpan, tetapi DIHITUNG (jawaban benturan 5): sesi bertanda
kalau `tidak_hadir_pada` terisi, ATAU ada penilai sesi itu yang rekomendasinya SEKARANG
"Kandidat tidak hadir" dan diberikan/diubah SESUDAH `tidak_hadir_dihapus_pada`. Jadi
tanda hilang sendiri begitu semua penilai yang memilihnya berganti pilihan; "Hapus tanda"
HRD mengosongkan `tidak_hadir_pada` dan mengisi `tidak_hadir_dihapus_pada`, sehingga
pilihan penilai yang lebih lama tidak menyalakannya lagi. Siapa menandai/menghapus
tercatat di `riwayat_tahap` (keadaan teks baru `tidak_hadir`, `tidak_hadir_dihapus`,
kolom `oleh_id`) — tanpa tabel tambahan.

`JenisSurat` mendapat nilai baru di EKOR: `PEMBATALAN_INTERVIEW` (jawaban benturan 12) —
pembatalan kalender ke penilai yang gagal tampil di Surat belum terkirim.

`interview_sent_at` TETAP berarti "email undangan ke kandidat terkirim" (dipakai untuk
perihal "Perubahan Jadwal" di email) — maknanya tidak diubah.

Tabel baru `jadwal_interview_riwayat` (RLS menyala di migrasi yang sama, tanpa policy):
`id, test_session_id (FK cascade), mulai, menit, jenis, lokasi, tamu text[],
tidak_hadir boolean, alasan, oleh_id, dibuat_pada`. Satu baris = satu jadwal yang
DIGANTIKAN (ditulis saat Jadwalkan ulang, berisi jadwal lama).

Pemeriksa: `npm run cek:rls` sesudah `staging:migrasi`.

Rancangan SQL (menunggu persetujuan; belum ditulis sebagai berkas migrasi):

```sql
ALTER TABLE "test_sessions"
  ADD COLUMN "interview_jenis"          TEXT,
  ADD COLUMN "undangan_saluran"         TEXT,
  ADD COLUMN "undangan_pada"            TIMESTAMP(3),
  ADD COLUMN "tidak_hadir_pada"         TIMESTAMP(3),
  ADD COLUMN "tidak_hadir_oleh_id"      TEXT,
  ADD COLUMN "tidak_hadir_dihapus_pada" TIMESTAMP(3);

CREATE TABLE "jadwal_interview_riwayat" (
  "id"              TEXT         NOT NULL PRIMARY KEY,
  "test_session_id" TEXT         NOT NULL REFERENCES "test_sessions"("id") ON DELETE CASCADE,
  "mulai"           TIMESTAMP(3) NOT NULL,
  "menit"           INTEGER      NOT NULL,
  "jenis"           TEXT,
  "lokasi"          TEXT,
  "tamu"            TEXT[]       NOT NULL DEFAULT '{}',
  "tidak_hadir"     BOOLEAN      NOT NULL DEFAULT false,
  "alasan"          TEXT,
  "oleh_id"         TEXT,
  "dibuat_pada"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "jadwal_interview_riwayat_sesi_idx" ON "jadwal_interview_riwayat"("test_session_id", "dibuat_pada");
ALTER TABLE "jadwal_interview_riwayat" ENABLE ROW LEVEL SECURITY;

ALTER TYPE "JenisSurat" ADD VALUE 'PEMBATALAN_INTERVIEW';
```

- Semua kolom baru boleh kosong, tanpa isian bawaan dan tanpa mengubah baris lama.
- `*_oleh_id` TANPA foreign key ke `hrd_users`, pola yang sama dengan
  `template_kiriman.diubah_oleh_id` (nama dicari saat ditampilkan).
- Waktu `TIMESTAMP(3)` (UTC), konvensi tabel lain — bukan `timestamptz` seperti
  `riwayat_tahap`.
- Tidak ada pengisian data lama: `undangan_saluran` kosong dibaca `EMAIL` kalau
  `interview_sent_at` terisi (di kode, bukan `UPDATE`).
- Nilai enum di ekor; dipakai baru di Tahap 8, jadi aman dipasang sebelum kodenya.
- Kode lama mengabaikan semua ini — migrasi bisa dipasang ke produksi kapan saja sebelum
  branch ini di-merge, dan tidak perlu dibatalkan kalau rilisnya mundur.

## Tahap 2 — rekomendasi penilai baru & `/u` (tanpa migrasi tambahan) — **SELESAI**

Dibangun 4 November 2026. **Selisih dari rancangan, dan beralasan:** kode TERSIMPAN tidak
diganti. Kolom `penilaian_interview.rekomendasi` dijaga CHECK database atas empat kode lama
(migrasi `lembar_kandidat`) — kode baru akan ditolak database, dan mengubah CHECK berarti
migrasi di luar yang disetujui. Pemetaannya satu-satu, jadi yang berganti hanya NAMA
(`LABEL_REKOMENDASI`, `PILIHAN_REKOMENDASI`): Lanjut · Ragu-ragu · Tidak lanjut · Kandidat
tidak hadir. Akibatnya penilaian lama terbaca dengan pilihan baru tanpa diubah, dan route
menerima kode lama (jawaban 15) dengan sendirinya — tidak ada masa peralihan yang perlu
ditutup. Tanda tidak hadir: `tandaTidakHadir()` + `sejakRekomendasi()` (murni) — dipakai
tab di Tahap 3/4. `/u`: `KotakJadwal.tsx` (tanggal, lama, Online/Offline bila tercatat,
lokasi/tautan), pil "Untuk … · penilai", formulir & daftar penilai lain bertumpuk
(`PenilaianInterview.tsx`). Pengunci `cek:hasil-user` (170): label baru, pemetaan kode lama →
label, nada lencana, CHECK database masih kode lama, pesan "Tidak lanjut", tujuh kasus tanda
tidak hadir, `sejakRekomendasi`.

**Mockup vs hasil — `/u` ponsel 390×844** (papan 5 formulir kosong, papan 6 sesudah mengisi;
diukur dari CSS papan dan halaman staging dengan alat yang sama; screenshot berdampingan di
`uji/hasil/mockup-banding/01-…` dan `02-…-banding.png`):

| Bagian | Mockup | Kode | Sama/berbeda |
|---|---|---|---|
| Kartu kepala & kartu penilaian | 358px, sudut 16, garis 1px | 358px, sudut 16 (`rounded-2xl`), garis 1px | sama |
| Padding kartu penilaian | 20/18px | 20/18px (`py-5 px-[18px]`) | sama |
| Lebar isi | 320px | 320px | sama (di emulasi ponsel; di Chromium desktop 305px karena `scrollbar-gutter: stable` global mencadangkan 15px — aturan bersama HRD, tidak diubah) |
| Nama kandidat | Montserrat 26/700 | 26/700 (`sm:` 34 untuk desktop) | sama |
| Kotak jadwal | padding 12, sudut 12, garis 1px | padding 12, sudut 12 (`rounded-xl`) | sama |
| Label "JADWAL INTERVIEW ANDA" | 11/600, jarak .66px | 11/600, `tracking-label` (.06em = .66px) | sama |
| Waktu jadwal | 14/700 + "(60 menit)" 14/400 | sama | sama |
| Pil Online/Offline | 26px, padding 4/10, 12/600, latar putih bergaris | 26px, padding 4/10, 12/600 | sama |
| Pil "Untuk … · penilai", "Rahasia" | 24px, padding 4/10, 12/500 | padding 4/10 (dulu 4/12), 12/500 | sama |
| Judul "Penilaian interview Anda" | Geist 17/600 | Geist 17/600 (`font-sans`, melawan aturan dasar `h2` Montserrat) | sama |
| Kartu pilihan rekomendasi | 320×62, padding 12/14, sudut 12, label 14/700, keterangan 12 | 320×64, padding 12/14, sudut 12, 14/700, 12 | tinggi +2px — tinggi baris token `text-dasar` 20px vs "normal" 18px di mockup; token tidak diubah |
| Kotak catatan | 112px, padding 10/12, sudut 10 | 112px (`h-28`), padding 10/12, sudut 10 | sama |
| Tombol Kirim | 320×45, sudut 10, 15/600 | 320×46, sudut 10, 15/600, nonaktif = hijau utama 45% | +1px (tinggi baris); warna nonaktif setara |
| Tombol Ubah | 35px, padding 8/12, sudut 8, 13/600 | 36px, padding 8/12, sudut 8, 13/600 | +1px |
| Pil terkirim, lencana rekomendasi | 24px, padding 4/10, 12/600 | sama | sama |
| Daftar penilai lain | bertumpuk: nama 14/700 + jabatan 12, lencana kanan, catatan 14 penuh | sama | sama |
| Tinggi teks berbaris | Geist "normal" (14px → 18px) | token aplikasi (14px → 20px) | berbeda +2px/baris — token bersama, tidak diubah |
| **Warna** | palet mockup sendiri (mis. teks #1d241f, garis #e1e8de, Ragu #fbe9b8/#6b4e00, Tidak lanjut #f8d9e0/#a3213f) | token terdekat (`tinta` #1a1a1a, `zinc-200`, `amber-100/800`, `rose-100/700`, `brand-25/200`) | berbeda — hex mentah dilarang; menambah palet mockup sebagai token = keputusan pemilik |
| Bilah tab | 14px, padding 12/0, tinggi 44 | 13px, padding 10/2, tinggi 40 (`BilahTab` bersama dashboard) | berbeda — komponen bersama, tidak diubah; tab pertama "Prescreening" terpotong di kiri karena bilah bergulir ke tab aktif |
| Logo | tulisan pengganti ±130px | logo asli 168px | berbeda — mockup tidak memuat berkas logo |
| Pil "Tautan berlaku selama proses kandidat berjalan" | tidak ada | tetap ada | berbeda — tidak disebut di 9j, tidak dibuang |
| Kaki "Dikirim HRD … untuk {nama} · tanggal" | tanpa nama, tanggal pendek | tetap seperti sebelumnya | berbeda — di luar lingkup Tahap 2 |

Rancangan awal:

- `penilaian-interview.ts`: `REKOMENDASI_INTERVIEW = LANJUT · RAGU · TIDAK_LANJUT ·
  TIDAK_HADIR`, label & keterangan dari mockup papan 5. `bacaRekomendasi()` memetakan
  kode lama: `PASSED→LANJUT`, `NEXT_ROUND→RAGU`, `FAILED→TIDAK_LANJUT`,
  `NO_SHOW→TIDAK_HADIR` — dipakai `/u`, Tinjau hasil, riwayat penilaian. Route
  `POST /api/u/[token]/penilaian` menerima kode baru DAN kode lama selama masa peralihan
  (jawaban 15); kode lama dipetakan ke kode baru sebelum disimpan. Baris lama TIDAK diubah.
- Penilai memilih "Kandidat tidak hadir" → sesi terbaca bertanda tidak hadir (dihitung,
  lihat Tahap 1); memilih yang lain → tandanya hilang kalau tidak ada penilai lain yang
  masih memilihnya.
- `/u`: kotak "Jadwal interview Anda" (tanggal, lama, Online/Offline, lokasi/link) untuk
  penilai; daftar penilai lain bertumpuk di ponsel (papan 6).
- Pengunci `cek:hasil-user`: pemetaan empat kode lama, kode lama ditolak route, catatan
  wajib untuk TIDAK_LANJUT, penilai lain tetap disaring server.

## Tahap 3 — aturan tab (`tahap.ts`, murni) — **SELESAI**

Dibangun 4 November 2026. `TabLamaran` tanpa `HASIL_INTERVIEW` (tujuh tab perjalanan);
`tabSekitarInterview()` = Lolos → Offering, selainnya Interview; `keadaanInterview()` =
Belum dijadwalkan · Terjadwal · Perlu keputusan · Tidak hadir; `urutanJadwalInterview()`
(belum dijadwalkan dulu, lalu jadwal terdekat) dipakai `ringkasTabCorong()` untuk tab
Interview; `KEADAAN_BERCHIP_INTERVIEW` siap untuk layar (Tahap 4); `bacaTabTersimpan()`
membaca alamat & riwayat lama `HASIL_INTERVIEW` sebagai Interview. `SesiUntukTahap.tidakHadir`
WAJIB, dihitung satu tempat (`tidakHadirSesi()` + `SELECT_TIDAK_HADIR` di `hitung-tab.ts`,
memakai `tandaTidakHadir()` Tahap 2) untuk corong, baris Progress rekrutmen, dan
`cek:konsistensi`; `tahapRekrutmen()` tidak membacanya (dasbor & halaman sesi tidak
memuat penilaian). Offering tanpa penawaran = Perlu tindakan. Dasbor `/hrd`: "Interview
menunggu keputusan" dari keadaan Perlu keputusan. `perpindahanKarenaWaktu()`: jadwal lewat
tidak lagi memindahkan tab; riwayat lama `HASIL_INTERVIEW` → Interview/Offering bukan
selisih. `riwayat-isi-awal` memakai aturan baru.

Layar (sementara, dirombak Tahap 4): baris "Perlu keputusan" tetap punya tombol "Catat hasil
interview" ke halaman sesi; Offering tanpa penawaran berlencana "lolos interview · penawaran
belum disiapkan" dengan tombol "Siapkan penawaran". Warna lencana keadaan baru: Belum
dijadwalkan amber, Terjadwal abu, Perlu keputusan **hijau**, Tidak hadir merah — mockup
papan 1 memakai **biru** untuk Perlu keputusan dan hijau untuk Terjadwal; biru dilarang, jadi
dibawa ke tabel "Mockup vs hasil" Tahap 4.

Pengunci: `cek:tahap` 460 (keadaan per bentuk, tanda tidak hadir menang atas jam, tanda
tanpa jadwal = Belum dijadwalkan, Lolos → Offering, NEXT_ROUND lama → Perlu keputusan,
NO_SHOW/FAILED lama tetap Tidak lolos, tujuh tab, pembaca kunci lama, urutan, setiap baris tab
Interview tepat satu chip atas seluruh bentuk). `cek:konsistensi` ke staging: BERES.

Rancangan awal:

- `TabLamaran` tanpa `HASIL_INTERVIEW`; `tabSekitarInterview()`:
  hasil `PASSED` → `OFFERING` (penawaran belum disiapkan ikut di Offering, keputusan 9j
  butir 9); jadwal kosong → Interview/`BELUM_DIJADWALKAN`; bertanda tidak hadir →
  `TIDAK_HADIR`; jadwal belum berakhir → `TERJADWAL`; sudah berakhir → `PERLU_KEPUTUSAN`.
  Hasil lama `NEXT_ROUND` → `PERLU_KEPUTUSAN`; hasil lama `NO_SHOW`/`FAILED` tetap Tidak
  lolos (sudah diputuskan).
- `KEADAAN_BERCHIP` untuk tab Interview; urutan: belum dijadwalkan → menurut jadwal (naik).
- `?tab=HASIL_INTERVIEW` → `?tab=INTERVIEW&keadaan=PERLU_KEPUTUSAN`.
- Ikut disesuaikan: `hitung-tab.ts`, `labels.ts`, `ringkasan-kandidat.ts`,
  `riwayat-aturan.ts` (perpindahan karena waktu tidak lagi memindahkan tab),
  `durasi-tahap.ts` (bagian "Interview → hasil" dibaca dari riwayat, bukan tab),
  `tidak-lolos.ts`, `scripts/riwayat-isi-awal.ts`, `cek:konsistensi` (§11).
  Baris `riwayat_tahap` lama bertahap `HASIL_INTERVIEW` dibaca sebagai `INTERVIEW`.
- Pengunci `cek:tahap`: seluruh bentuk × pemetaan tetap tepat satu tab; tidak ada tab
  `HASIL_INTERVIEW`; PASSED → Offering; NEXT_ROUND lama → Perlu keputusan; tanda tidak
  hadir menang atas Terjadwal; setiap baris tab Interview masuk tepat satu chip.

## Tahap 4 — layar tab Interview (papan 1)

- Kolom "Jadwal interview" (tanggal & jam, Online/Offline, lokasi/link), lencana +
  keterangan per keadaan, tombol utama per keadaan, menu ⋯ sesuai 9j butir 2.
  "Ubah jadwal" dan "Kirim WA undangan" dibuang.
- Aksi baru (route lamaran/sesi, satu permintaan per kandidat, pola 9g):
  - **Pindahkan ke Offering** (satuan & massal) = `INTERVIEW_OUTCOME PASSED` lewat
    jalan tulis yang sudah ada + riwayat; menolak yang belum punya jadwal yang lewat?
    → lihat Benturan 9.
  - **Tandai tidak hadir** (HRD) — hanya sesudah jam mulai interview.
  - **Cadangkan massal**, **Tidak lolos massal** (`bolehTidakLolosMassal` tab Interview).
- Aturan "boleh/tidak + alasan dilewati" murni (`interview-aksi.ts`), dipakai layar &
  server. `cek:tahap` / `cek:sesi`.

**Tahap 4 SELESAI (5 November 2026)** — commit `764fc7f` (aturan & route), `fa48742` (layar),
`e850cac` (data uji & screenshot).

- Aturan murni `src/lib/interview-aksi.ts`: tandai tidak hadir hanya sesudah jam mulai; hapus
  tanda hanya kalau bertanda (HRD atau penilai); Pindahkan ke Offering hanya kalau jadwal sudah
  dimulai **dan tidak bertanda tidak hadir** (orang yang tidak datang belum diwawancarai —
  jadwalkan ulang atau hapus tandanya dulu; tambahan dari CC, belum diputuskan pemilik).
- Route sesi: `TANDAI_TIDAK_HADIR`, `HAPUS_TIDAK_HADIR`, `PINDAH_OFFERING` (= hasil Lolos lewat
  `setHasilInterview()`). Ditolak = 409 = "dilewati" di aksi massal. Tanda/hapus tercatat di
  `riwayat_tahap` (keadaan `tidak_hadir` / `tidak_hadir_dihapus`, beserta siapa) — teks, tanpa
  migrasi. Menghapus mengisi `tidak_hadir_dihapus_pada`: pilihan penilai sebelum jam itu gugur.
- Tidak lolos massal kini boleh di Interview (`bolehTidakLolosMassal`), jendela yang sama dengan
  Psikotes.
- Layar: kolom "Jadwal interview", lencana + keterangan per keadaan, chip empat keadaan
  (selalu tampil, juga yang nol), tombol utama per keadaan, menu ⋯ urut mockup (tindakan ·
  keputusan · Detail). "Tandai tidak hadir" yang belum boleh tampil mati beserta sebabnya
  ("Interviewnya belum dimulai.") — pola Tidak lolos.
- **Sementara sampai Tahap 5–6**: "Jadwalkan ulang" membuka jendela jadwal yang ada; "Kirim
  ulang undangan" membuka jendela kirim undangan email yang ada; aksi massal "Atur jadwal &
  kirim undangan…" tampil MATI dengan keterangan (jendela massal = Tahap 5). Saluran
  WhatsApp/luar aplikasi baru tercatat oleh jendela Tahap 5; sekarang yang tercatat hanya
  email (`interview_sent_at` → "undangan terkirim · Email").
- "Pindahkan ke Offering" satuan = aksi massal dengan satu centang; tombolnya di kaki Tinjau
  hasil datang di Tahap 7 (mockup papan 1 tidak menaruhnya di menu ⋯).
- Diuji di staging (surat ditahan) lewat route yang sama dengan layar: 409 untuk tandai
  sebelum jam mulai, tandai dua kali, ke Offering saat bertanda / sebelum jam mulai; sukses
  tandai → hapus → tanda dari penilai; Lina pindah ke Offering. `cek:konsistensi` staging BERES.
- Pengunci: `cek:tahap` 481 (aturan, daftar tindakan & massal, Buka sesi dibuang, chip),
  `cek:sesi` 243, `cek:hasil-user` 170, `cek:durasi` 49, `cek:lowongan` 118, `cek:hasil` 68,
  `cek:whatsapp` 106, typecheck bersih.

**Mockup vs hasil — tab Interview 1440×900** (papan 1; diukur dari CSS papan dan halaman staging
dengan alat yang sama; screenshot `uji/hasil/mockup-banding/03-interview-banding.png`, dua
kandidat dicentang dan menu ⋯ Agus terbuka):

| Bagian | Mockup | Kode | Sama/berbeda |
|---|---|---|---|
| Kolom | Pelamar · Status · Jadwal · Posisi · Tindakan | + Diterima & CV (jawaban benturan 1) | berbeda — disengaja |
| Lebar kolom Jadwal / Status | 247 / 330px | 200 / 240px (Status 15rem, Jadwal 12.5rem; CV 9rem, Tindakan 13.5rem; tabel min 84rem — muat 1440 tanpa gulir) | berbeda — ruang dibagi dengan Diterima & CV |
| Keterangan Terjadwal | lencana di baris 1; "formulir…" + "undangan…" di baris 2 | lencana + "formulir…" di baris 1, "undangan…" di baris 2 | berbeda — kolom lebih sempit; tetap dua baris |
| Lencana keadaan | 22px, padding 3/9, 12/600 | 20px, padding 2/8, 11/600 (`Lencana` bersama) | berbeda — komponen bersama, tidak diubah |
| Warna lencana | Perlu keputusan biru, Terjadwal hijau | Perlu keputusan hijau, Terjadwal abu, Belum dijadwalkan amber, Tidak hadir merah | berbeda — keputusan 4 Nov butir 1–2 (token aplikasi, tanpa biru) |
| "ditandai {nama}" | 12px abu, baris 2 | 12px abu (`text-meta tinta-redup`), baris 2 | sama |
| Jadwal: tanggal / sub | 14/400 · 12/400 abu | 13/400 (`text-isi` sel tabel) · 12/400 abu | tanggal −1px — huruf dasar sel tabel bersama |
| Kepala kolom | 11/600, jarak .66px, cokelat | 11/600, jarak .44px (`tracking-kolom`), abu, latar zinc-50 (`KELAS_TABEL`) | berbeda — komponen bersama |
| Nama pelamar | 14/700 | 13/600 (baris semua tab) | berbeda — gaya baris bersama |
| Tombol utama baris | 36px, padding 9/14, 14/600 | 34px, padding 7/12, 13/500 (`kelasTombol('utama','kecil')`) | berbeda — komponen bersama |
| Bilah aksi massal | latar hijau tua #1d3a28, teks putih, 54px, sudut 10; "2 dipilih" | latar putih bergaris hijau, 56px, sudut 12; "2 kandidat dipilih" + keterangan (`BilahTindakanMassal`) | berbeda — komponen bersama |
| Tombol massal | 32px, padding 7/12, 14/600 | 34px, padding 7/12, 13/500 | berbeda — komponen bersama |
| Butir menu ⋯ | 14/400, padding 9/12, lebar 250 | 13/500, padding 8/10, lebar ±196 (`MenuBaris`) | berbeda — komponen bersama |
| Urutan & isi menu ⋯ | Tinjau hasil · Kirim ulang undangan · Tandai tidak hadir │ Cadangkan · Mengundurkan diri · Tidak lolos │ Detail kandidat | sama | sama |
| Chip saringan | Semua · Belum dijadwalkan · Terjadwal · Perlu keputusan · Tidak hadir, berangka | sama (`ChipSaring`) | sama isi; ukuran = komponen bersama |
| Keterangan tab | 14px | 13px (`text-isi`) | −1px — gaya bersama |
| Kaki tabel | "… urut menurut jadwal interview (yang belum dijadwalkan di atas)" | "Menampilkan baris 1–6 dari 6 di tab ini" | berbeda kecil — urutannya sendiri sudah sama |

Semua selisih ukuran di atas berasal dari komponen bersama (Lencana, Tombol, bilah massal,
menu, kepala tabel, huruf sel) — tidak diubah, sesuai aturan; menunggu keputusan pemilik.

**Diperbarui 5 November 2026 (keputusan pemilik atas laporan Tahap 4):** bilah aksi massal kini
bentuk mockup (latar hijau gelap, "N dipilih ·", tombol putih / hijau terang / bergaris cokelat /
bergaris merah muda, keterangan kanan) di SEMUA tab beraksi massal; chip aktif berlatar arang;
Perlu keputusan BIRU dan Tidak hadir BATA persis mockup; tanda kolom Status berhuruf awal
besar. Baris tabel di atas soal warna lencana, bilah massal, dan chip TIDAK berlaku lagi. Yang
tetap berbeda: ukuran lencana, tombol baris, menu ⋯, kepala kolom, huruf sel; Terjadwal tetap
abu (mockup hijau).

**Tabel pakem & ukuran mockup (5 November 2026, jawaban laporan Tahap 4):** komponen bersama
ukuran papan 1 (lencana 22px 12/600; tombol baris 36px 14/600; ⋯ 36×38; menu 14/400; kepala
11/600 .06em cokelat; sel 14px) — `d34727f`. Satu kerangka kolom untuk semua tab
(`kerangka-tabel.ts`, 44·214·246·186·140·152·145·248 = 1375px), kolom khusus per tab, baris
78px, baris bilah 54px, baris saringan satu baris, baris kerangka saat memuat — `2289451`.
Screenshot semua tab + sedang memuat `uji/hasil/mockup-banding/tabel-pakem/` (tepi kolom
25·69·283·529·715·855·1007·1152·1400 dan tepi atas tabel 324px SAMA di semua gambar) —
`dc76d16`.

## Tahap 5 — jendela jadwal satuan & massal (papan 2) — B3, B4

- Satu komponen untuk 1 dan N kandidat: bagian bersama (Online/Offline + link/lokasi,
  lama, catatan, penilai) + tabel per kandidat (tanggal, jam, status formulir) + isi
  otomatis berurutan (`susunJamBerurutan()`, murni, WIB).
- Saluran: Email · WhatsApp (antrean, pola psikotes — `JenisKiriman.UNDANGAN_INTERVIEW`
  saluran WA, pesan dari `wa_templates` dengan rotasi versi) · Di luar aplikasi.
- Penyimpanan: `SCHEDULE_INTERVIEW` yang ada + `jenis`; dipanggil per kandidat,
  berurutan, kemajuan `3/12`, yang gagal disebut namanya. `undangan_saluran/pada` diisi
  untuk ketiga saluran (B4); kirim massal tidak lagi memaksa email (B3).
- Pengunci: `cek:jadwal` (jam berurutan, lintas tengah malam ditolak/diperingatkan,
  jenis Online wajib link http/https), `cek:whatsapp` (antrean interview).

## Tahap 6 — Jadwalkan ulang (papan 3)

- Jendela tersendiri: jadwal lama dicoret (+ tanda Tidak hadir), isian lama terisi,
  alasan opsional (riwayat, tidak ke kandidat), saluran, penilai.
- Server: satu transaksi — tulis baris `jadwal_interview_riwayat` (jadwal lama), simpan
  jadwal baru, hapus tanda tidak hadir, riwayat tahap `dijadwalkan`. Penilai: email
  "Perubahan jadwal interview" + kalender revisi naik (kode yang ada). Lihat Benturan 14
  (nasib penilaian lama).

**Tahap 5–6 SELESAI (5 November 2026)** — commit `32e048c` (aturan murni), `4670edd` (server),
`d9fc864` (layar), `01d75f3` (perbaikan dari uji layar), `d56b6fc` (uji & screenshot).

- **Jendela jadwal satuan & massal** (`JendelaJadwal`, 900px): satu komponen untuk 1..N kandidat
  SATU lowongan (beda lowongan ditolak sebelum dibuka). Bagian bersama (Online/Offline +
  link/lokasi, lama, catatan), jam per kandidat + "isi otomatis berurutan"
  (`susunJamBerurutan()`, lewat tengah malam ditolak), penilai (bawaan "ikut interview"),
  saluran Email · WhatsApp (antrean) · di luar aplikasi. Yang sudah dijadwalkan dilewati
  beserta sebabnya. Disimpan satu per satu lewat `SCHEDULE_INTERVIEW` / `INTERVIEW_LANGSUNG`
  (kemajuan, yang gagal disebut namanya). Kirim massal tidak memaksa email (B3).
- **Konfirmasi jatah** (butir 11): "Akan mengirim N surat, sisa jatah M per jam" — N = email
  kandidat + satu undangan per penilai per kandidat; N > M DITOLAK dengan saran membagi.
  Hitungan jatah kini ikut surat interview (`emailTerpakaiSejamIni()`, dipakai penjaga server
  DAN konfirmasi; `GET /api/hrd/jatah-email`).
- **Saluran tercatat** (B4): EMAIL hanya kalau surat kandidat terkirim; WHATSAPP saat WhatsApp
  dibuka; LUAR saat dikabari di luar aplikasi (juga `CATAT_LUAR` untuk kirim ulang). Jadwal baru
  mengosongkan saluran lama.
- **Antrean WhatsApp interview**: sesudah disimpan, satu "Siapkan pesan" per kandidat (panel WA
  yang ada, template Undangan interview). **Tidak disimpan di server** seperti antrean psikotes
  (`DISIAPKAN_WA`): yang belum dibuka tetap terbaca "Undangan belum dikirim" di barisnya dan
  bisa dibuka lagi lewat "Kirim ulang undangan". Penyimpanan antrean = pekerjaan lanjutan.
- **Jadwalkan ulang** (`JendelaJadwalUlang`, 760px): jadwal lama dicoret (+ "Tidak hadir"),
  isian lama terisi, penilai + "Ubah penilai", alasan opsional, saluran bawaan = terakhir.
  Server, SATU transaksi di `setJadwalInterview()`: jadwal lama + tanda tidak hadir ke
  `jadwal_interview_riwayat`, tanda dihapus (`tidak_hadir_dihapus_pada`), jadwal baru, riwayat
  tahap `dijadwalkan`; revisi kalender naik → penilai menerima "Perubahan jadwal". Penilaian
  lama dibiarkan (benturan 14).
- **Kirim ulang undangan** (`JendelaKirimUlang`): jadwal tidak berubah; saluran terakhir bisa
  diganti.
- **Tempat wajib** (tambahan dari CC): Online = link http/https yang terbaca, Offline = alamat.
- Uji kirim tertahan di staging (`uji-kirim-jadwal.ts`, 15 pemeriksaan lolos): massal email
  Online, link salah ditolak, WhatsApp → dibuka, luar aplikasi, jadwal ulang kandidat tidak
  hadir, kirim ulang di luar aplikasi, jatah berkurang. `cek:konsistensi` staging BERES.

- **Link/lokasi per kandidat** (permintaan pemilik 5 November 2026): di jendela massal tiap
  kandidat punya baris "Link meeting"/"Lokasi" di bawah jamnya. Kosong = ikut isian umum (tertulis
  "Sama dengan di atas: …"); diisi = dipakai untuk kandidat itu saja, diperiksa `periksaTempat()` yang
  sama. Mengganti Online/Offline mengosongkan isian per kandidat. Jendela satuan tidak menampilkannya.
  Screenshot `04b-jadwal-massal-link-per-kandidat-hasil.png`.

**Mockup vs hasil — jendela jadwal 1440×900** (papan 2 & 3; diukur dari halaman staging;
screenshot `uji/hasil/mockup-banding/04-…`–`07-…-banding.png`):

| Bagian | Mockup | Kode | Sama/berbeda |
|---|---|---|---|
| Lebar jendela massal / ulang | 900 / 760px, sudut 16 | 900 / 760px (`Modal lebar 'jadwal'/'ulang'`), sudut 16 | sama |
| Judul | Montserrat 22/700 | 22/700 | sama |
| Keterangan judul, ✕ | 13px; tombol 37px | 13px; 37px | sama |
| Kartu bagian | padding 18, sudut 12, garis 1px | sama | sama |
| Label bagian/isian | 11/600 huruf besar | sama (`tracking-label`, cokelat) | warna = token |
| Isian | tinggi 40, padding 10×12, 14px, sudut 8 | 40, padding 0×12, 14px, sudut 8 | sama |
| Saklar Online/Offline & saluran | 40px, butir 14px | 38px, butir 13px (`SaklarSegmen` bersama) | −2px — komponen bersama |
| Kotak isi otomatis | latar hijau muda, padding 10×12, sudut 10 | sama (token `brand-25`/`brand-200`) | tombol Terapkan turun ke baris 2 karena pemilih jam 24 jam (dua dropdown) lebih lebar dari kotak "09.00" |
| Jam (WIB) per kandidat | kotak teks "09.00" | dua dropdown 24 jam (`PilihJam`) | berbeda — keputusan 23 September 2026 (AM/PM peramban) |
| Lencana formulir | 22px, 12/600 | 22px, 12/600 ("Belum diisi · ikut terkirim" amber, "Sudah diisi" bergaris hijau) | sama ukuran |
| Lencana penilai | "penilai · bisa memberi komentar" hijau / "tidak diundang" abu | sama, hijau daun | sama |
| Kaki | padding 14×28, tombol 40px 14/600 | sama (`Tombol 'jendela'`) | sama |
| Jadwal lama (ulang) | kotak bata, lencana Tidak hadir, teks dicoret | sama (token `bata`) | sama |
| Chip penilai (ulang) | 31px, 13/600, hijau | sama, hijau daun | sama |
| Isian yang tidak ada di mockup | — | keterangan "di luar aplikasi" + "kirim formulir lewat" (muncul saat dipilih); nama pewawancara & email tamu lain TIDAK ada lagi di jendela baru (tamu lama dipertahankan saat jadwal ulang) | dibawa dari jendela lama / dihapus |

## Tahap 7 — Tinjau hasil, tab Penilaian interview (papan 4)

- Baris jadwal, "N dari M", status formulir, ringkasan per rekomendasi, kolom "diubah N×"
  (dari `penilaian_interview_riwayat`), kaki keputusan (Jadwalkan ulang · Tandai tidak
  hadir | Tidak lolos… · Cadangkan · Pindahkan ke Offering).
- Penilaian terkunci begitu diputuskan — `penilaianTerkunci()` membaca juga keputusan
  keluar lamaran (lihat Benturan 6). `cek:hasil-user`.

**Tahap 7 SELESAI (5 November 2026)** — commit `15c6ab7` (server), `716b40c` (layar). Sebelumnya,
dari keputusan atas laporan Tahap 5–6: `ae22352` (keterangan "Penilai lain?"), `89db539` (antrean
WhatsApp interview disimpan server).

- **Antrean WhatsApp interview disimpan server**: jadwal yang disimpan lewat WhatsApp (satuan,
  massal, jadwalkan ulang) dan "Kirim ulang undangan" lewat WhatsApp menulis butir
  `kiriman_kandidat` DISIAPKAN_WA jenis UNDANGAN_INTERVIEW (`antrean-interview.ts`), masuk ke
  bilah "Antrean WhatsApp: N dari M dibuka — lanjutkan" yang sama dengan psikotes, bertahan setelah
  dimuat ulang. Pesannya disusun saat "Siapkan pesan" dari jadwal & template yang berlaku (acak di
  antara template aktif, menghindari yang terakhir dibuka akun itu). "Undangan dibuka · WhatsApp"
  baru tercatat saat dibuka (`catatInterviewDibuka()`); saluran LUAR tidak ditimpa. Butir gugur
  kalau jadwalnya hilang atau undangan sudah terkirim lewat email sesudahnya. Panel WA halaman sesi
  ikut menggugurkan butir yang menunggu. Antrean di dalam jendela jadwal dibuang.
- **Tab Penilaian interview** (`PanelPenilaian`): baris jadwal (tanggal · Online/Offline + lokasi ·
  "N dari M penilai mengisi" · formulir data diri · tanda tidak hadir), empat kartu jumlah per
  rekomendasi (`ringkasRekomendasi()`), tabel penilai dengan "diubah N×" (jumlah riwayat).
  Selalu ada di tab Interview (walau belum ada penilai) dan jadi tab yang dibuka pertama.
- **Kaki keputusan** (`KakiInterview` di `TinjauHasilTes`): kiri Jadwalkan ulang · Tandai tidak
  hadir / Hapus tanda; kanan Tidak lolos… · Cadangkan · Pindahkan ke Offering (penegasan dulu).
  Aturannya dari baris (`bolehTandaiTidakHadir`, `bolehPindahOffering`, `pilihTidakLolos`), route
  memeriksa ulang. Tombol yang mati menulis sebabnya di atas tombol, kalimat yang sama digabung.
- **Penilaian terkunci saat diputuskan** (jawaban benturan 6): `penilaianTerkunci(hasilHrd, tab)` —
  tab Offering/Bergabung/Tidak lolos/Cadangan/Mengundurkan diri ikut mengunci; kembali ke Interview
  membuka lagi. Satu pembaca `kunciPenilaianSesi()` untuk route /u, halaman /u, dan layar HRD.
  `cek:hasil-user` menguncinya.

**Mockup vs hasil — Tinjau hasil, tab Penilaian interview (papan 4), 1440×900** — screenshot
`uji/hasil/mockup-banding/08-tinjau-penilai-lengkap-*`, `09-tinjau-penilai-sebagian-*`,
`10-tinjau-tidak-hadir-*` (hasil / mockup / banding).

| Bagian | Mockup | Kode | Sama/berbeda |
|---|---|---|---|
| Lebar jendela | ±1336px | 1320px (`lebar="hasil"`, dipakai semua Tinjau hasil) | −16px — lebar bersama |
| Tinggi jendela | setinggi layar −32px | setinggi layar −64px (`penuh`, hanya tab Interview) | −32px — tepi Modal bersama |
| Kepala | "HASIL KANDIDAT", nama 20/700, Lowongan · Paket · email | sama; ditambah "Selesai", lencana keputusan psikotes & catatannya (bawaan jendela) | lebih banyak keterangan |
| Tab | Penilaian interview + "3/3" hijau | sama; "N/M" abu kalau belum lengkap, "N berubah" amber kalau ada perubahan belum dilihat | tambahan keadaan |
| Baris jadwal | tanggal tebal + 3 pil hijau/abu | sama; pil amber untuk "sebagian mengisi"/"formulir belum diisi", pil bata "Tidak hadir · ditandai …" | tambahan keadaan |
| Kartu jumlah | 4 kartu, label 12px, angka 20/700 berwarna | sama (token brand/amber/rose/zinc) | sama |
| Tabel penilai | Penilai · Rekomendasi · Catatan · Dikirim, "diubah 1×" | sama; "Belum mengisi" untuk yang belum | sama |
| Catatan bawah | satu kalimat bacaan | kalimat yang sama | sama |
| Kaki | putih, tombol 40px; Cadangkan cokelat bergaris | sama (`Tombol 'jendela'`, varian baru `cadanganGaris`) | sama |
| Sebab tombol mati | — | baris amber di atas tombol ("Pindahkan ke Offering: Bertanda tidak hadir — …") | tambahan (permintaan) |
| Kotak "Penilaian berubah" | — | tetap ada (Tandai sudah dilihat) | dibawa dari Lembar Kandidat |

## Tahap 8 — pembatalan kalender saat kandidat keluar (9j butir 11)

- Mengundurkan diri, Tidak lolos, Cadangkan (satuan & massal) pada sesi yang punya jadwal
  & undangan penilai → email pembatalan + `.ics` `METHOD:CANCEL` (kode `buatIcs`
  `dibatalkan`, belum pernah dipanggil) ke penilai, revisi kalender naik. Kandidat tidak
  menerima kalender, jadi tidak dikirimi pembatalan. Gagal kirim → "Surat belum terkirim"
  (`JenisSurat` baru? lihat Benturan 12).

## Tahap 9 — halaman sesi (9j butir 10 & 12)

- Bagian "Hasil wawancara" tidak bisa disunting lagi (hanya dibaca untuk data lama);
  tahap setelahnya hanya Offering & Bergabung. `JadwalSesiPanel` dibuang.
- "Batalkan sesi" & "Cabut keputusan" disembunyikan untuk tahap Interview.

## Tahap 10 — dokumen & bersih-bersih

CLAUDE.md, `docs/panduan-hrd.md`, `docs/peta-dampak.md`, bagian 10 dokumen keputusan,
kode mati yang tersisa (aksi menu lama, `kabar: 'TIDAK'`), `cek:konsistensi`.

**Tahap 8–10 SELESAI (5 November 2026).** Uji kirim tertahan diulang lebih dulu
(`a8a37fd`): 30 pemeriksaan lolos, termasuk antrean WhatsApp interview dari jadwal satuan,
massal, Jadwalkan ulang, dan Kirim ulang; antrean bertahan setelah muat ulang (bilah tampil,
`cek-bilah-antrean.ts`); saluran berubah hanya saat dibuka; butir gugur saat jadwal hilang atau
undangan terkirim lewat email. Ikut ketemu & diperbaiki (`3ec2b83`): jadwal yang diulang lewat
WhatsApp terbaca "Undangan terkirim · Email" dari email jadwal lama.

- **Tahap 8** (`5b80591`): `pembatalan-interview.ts` + `kirimPembatalanInterview()` — email
  "Interview dibatalkan" + `.ics` `METHOD:CANCEL` (penanda acara sama, revisi naik) ke tiap
  penerima undangan internal, satu pesan satu penerima, dicatat `PEMBATALAN_INTERVIEW:<sesi>:<email>`.
  Dipicu Tidak lolos / Cadangkan / Mengundurkan diri dari tab Interview, HANYA kalau jadwal
  belum berlangsung, undangan penilai pernah terkirim, dan belum dibatalkan sesudah undangan
  terakhir. Kandidat tidak dikirimi; alasan keluar tidak disebut. "Kirim ulang" di Surat belum
  terkirim mengirim ke alamat baris itu saja. Uji tertahan `uji-pembatalan-kalender.ts`: 10/11
  lolos di putaran pertama — yang gagal pemeriksaannya sendiri (log surat tertahan hanya
  mencatat `"ics":true`, bukan isi berkas); diganti, isi CANCEL dikunci `cek:jadwal` lewat
  `buatIcs()`. Log tertahan: 7 surat pembatalan, semua berlampiran kalender.
- **Tahap 9** (`ba069e7`): halaman sesi — panel penawaran & masuk kerja hanya untuk tab Offering
  / Bergabung (dan data lama yang sudah punya hasil/penawaran); tab Interview menampilkan
  ringkasan penilaian + tautan ke Progress rekrutmen. "Hasil wawancara" hanya dibaca (isian
  PASSED/NEXT_ROUND/FAILED/NO_SHOW dibuang — jalan "Hasil: Tidak lolos" hilang). "Batalkan sesi"
  disembunyikan untuk Interview; "Cabut keputusan" sudah tersembunyi (DecisionPanel terkunci di
  luar Psikotes/Tes teknis). `JadwalSesiPanel` dibuang. Detail kandidat → "Buka halaman sesi".
  Screenshot `12-sesi-interview`, `13-sesi-offering`, `14-detail-halaman-sesi` (tanpa papan
  mockup — hasil saja).
- **Tahap 10** (`b344aa6`, panel WA lama di commit dokumen): bersih-bersih, `docs/panduan-hrd.md` bagian 6a,
  `persiapan-rilis-9j.md` dilengkapi, `docs/perubahan-untuk-hrd-rilis-2.md`.

**Kode yang tidak dipakai lagi — dihapus atau dicatat**

| Kode | Keadaan | Kenapa |
|---|---|---|
| Jendela jadwal lama `JadwalInterview.tsx` + `bukaJadwal`/`jadwalFor` di Progress rekrutmen | **dihapus** | tidak ada pemanggilnya sejak Tahap 5–6; tipe `JadwalSesi` pindah ke `_ui/jadwal-sesi.ts` |
| `JadwalSesiPanel.tsx` (halaman sesi) | **dihapus** | Tahap 9 |
| Isian hasil wawancara di `TahapanPanel` (`HASIL_INTERVIEW`) | **dihapus** | Tahap 9 — hanya dibaca |
| Tombol `KIRIM_FORM`, `KIRIM_UJIAN`, `TINJAU_FORM`, `KIRIM_UNDANGAN` (baris & massal) | **dihapus** | tidak ada di daftar tab mana pun — tidak pernah tampil |
| Jendela yang dulu dibuka tombol-tombol itu (`formMassalFor`, `ujianMassalFor`, `undanganMassalFor`, panel tautan ujian `waFor`) | **dicatat** | tak terjangkau, tetapi berbagi state & `PanelWa` dengan panel prescreening yang masih hidup; dibuang dalam satu commit tersendiri sesudah uji end-to-end |
| Aksi route sesi `INTERVIEW_OUTCOME` | **dicatat** | tidak ada tombol yang memanggilnya; dipakai spek `uji/perbaikan/02`, `uji/m2a/01`, `uji/e2e`; halaman lama yang masih terbuka saat deploy bisa memanggilnya. Buang sesudah speknya disesuaikan |
| `kabar: 'TIDAK'` ("Tidak dikabari") pada `SCHEDULE_INTERVIEW` | **dicatat** | tidak ada tombol yang mengirimnya; route menerimanya untuk pemanggil lama (`kirim: false`). "Tidak dikabari" pada **Tidak lolos** tetap fitur aktif |
| "Cabut keputusan" (`DecisionPanel`) | **tetap** | dipakai di tab Psikotes & Tes teknis; tersembunyi di Interview |
| `LIHAT_LINK` | **tetap** | "Lihat link tes" tab Psikotes & antrean WhatsApp |
| `RELINK` | **tetap** | "Buat link baru" halaman sesi & kirim ulang di Surat belum terkirim |
| `PanelWaInterview.tsx` + jendela `waInterviewFor` di Progress rekrutmen | **dihapus** | tidak ada yang membukanya lagi — WhatsApp undangan interview lewat antrean server |
| Route `…/sessions/[id]/wa-interview` (GET bahan, POST "dibuka") | **dicatat** | tanpa pemanggil layar sejak panelnya dibuang; dipakai `uji-kirim-jadwal.ts`; POST-nya ikut menggugurkan butir antrean. Buang bersama spek yang memakainya |

## Data lama

Diukur di staging 4 November 2026 (baca saja): hasil interview 6 (semuanya PASSED, 3
tanpa penawaran), 13 sesi berjadwal, rekomendasi penilai 8 (PASSED 5, NEXT_ROUND 2,
FAILED 1), riwayat penilaian 1. Produksi: jalankan kueri baca-saja yang sama sebelum
rilis (skrip disiapkan di Tahap 10).

| Data lama | Sesudah 9j |
|---|---|
| Hasil `PASSED` tanpa penawaran | pindah sendiri ke tab Offering |
| Hasil `NEXT_ROUND` | tab Interview, Perlu keputusan |
| Hasil `NO_SHOW` / `FAILED` | tetap Tidak lolos (sudah diputuskan) |
| Jadwal tanpa `interview_jenis` | tampil tanpa Online/Offline — Benturan 4 |
| Jadwal lama sebelum 9j | tidak ada di riwayat jadwal (tabelnya mulai kosong); riwayat teks `review_logs` tetap |
| Rekomendasi penilai lama | dipetakan saat dibaca, baris tidak diubah |
| `riwayat_tahap` bertahap `HASIL_INTERVIEW` | dibaca sebagai `INTERVIEW` |
| Undangan sebelum 9j | `undangan_saluran` kosong; email lama terbaca dari `interview_sent_at` |

## Strategi rilis

- Migrasi hanya menambah → dipasang sebelum kode, kode lama tetap jalan.
- **Tidak perlu jeda seperti 9i**: tidak ada link kandidat yang berubah bentuk. Yang
  berubah di tangan orang luar hanya formulir penilai di `/u` (kode rekomendasi baru),
  dan pembacanya menerima kode lama.
- Satu hal yang perlu dijaga: penilai yang SEDANG membuka `/u` saat deploy lalu mengirim
  dengan halaman lama (kode lama) → route baru menolaknya. Pilihan: route menerima kode
  lama selama masa peralihan lalu memetakannya (usulan), atau deploy di luar jam kerja.
  **Selesai dengan sendirinya**: database tetap menyimpan kode lama (lihat Tahap 2), jadi
  route menerima kedua bentuk tanpa masa peralihan yang perlu ditutup.
- Langkah lengkap rilis 2: `docs/rencana/persiapan-rilis-9j.md`.

## Jawaban benturan (pemilik, 4 November 2026) — yang mengubah tahap di atas

Teks lengkapnya di dokumen keputusan 9j ("Jawaban atas benturan rencana 9j").

| No | Jawaban | Masuk ke |
|---|---|---|
| 1 | Kolom Diterima & CV TETAP; kolom "Jadwal interview" DITAMBAH. Papan 1 mockup disesuaikan: kolomnya Pelamar · Status · Jadwal interview · Posisi · Diterima · CV · Tindakan | Tahap 4 |
| 2 | "undangan terkirim · Email" / "undangan dibuka · WhatsApp" / "dikabari di luar aplikasi" (dari `undangan_saluran`) | Tahap 4, 5 |
| 3 | Kirim ulang undangan: saluran terakhir, bisa diganti | Tahap 5 |
| 4 | Jadwal tanpa jenis: tanpa keterangan, tidak ditebak | Tahap 4, 7, 2 (/u) |
| 5 | Tanda tidak hadir: satu penilai cukup; hilang kalau SEMUA penilai yang memilihnya mengubah pilihan; HRD boleh menghapus (riwayat + siapa). Akibat ke migrasi: tanda dari penilai DIHITUNG dari penilaian (tidak disimpan per penilai) — lihat rancangan migrasi | Tahap 1, 2, 4 |
| 6 | Penilaian terkunci saat Offering / Tidak lolos / Cadangkan / Mengundurkan diri; terbuka lagi saat kembali dari Cadangan | Tahap 7 |
| 7 | Tandai tidak hadir hanya sesudah jam mulai | Tahap 4 |
| 8 | NEXT_ROUND → Ragu-ragu disetujui | Tahap 2 |
| 9 | Pindahkan ke Offering hanya kalau jadwal sudah dimulai | Tahap 4 |
| 10 | Tidak lolos massal = pola tab Psikotes (satu alasan untuk semua atau per kandidat) | Tahap 4 |
| 11 | Konfirmasi jadwal massal: "akan mengirim N surat, sisa jatah M per jam"; N > M ditolak dengan saran membagi pilihan. Hitungan jatah membaca surat interview juga (sekarang `periksaJatahEmail` hanya menghitung `kiriman_kandidat`) | Tahap 5 |
| 12 | `JenisSurat` baru untuk pembatalan kalender, di migrasi Tahap 1 | Tahap 1, 8 |
| 13 | B1, B5, B6, B7 dibawa ke ringkas sebelum rilis (satu commit per bug), lalu ke branch ini | Tahap 0 |
| 14 | Jadwalkan ulang: penilaian jadwal pertama dibiarkan | Tahap 6 |
| 15 | Route penilaian tetap menerima kode lama selama masa peralihan (dipetakan ke kode baru saat disimpan) | Tahap 2 |
| 16 | "Buka sesinya" dihapus dari menu Interview | Tahap 4 |

## Ukuran mengikuti mockup — aturan setiap tahap layar

- Angka diambil dari mockup (dibaca dari CSS papannya, bukan diperkirakan): lebar/tinggi
  jendela, padding, jarak, huruf, tombol, lencana/chip, radius, lebar kolom, warna.
  Tab Interview 1440px · jadwal massal 900px · Jadwalkan ulang 760px · Tinjau hasil =
  jendela yang ada (52px dari tepi pada 1440px) · `/u` ponsel 390px, tepi 16px, jarak kartu
  16px.
- Komponen bersama (Tombol, Lencana/chip, Modal) yang ukurannya berbeda dari mockup TIDAK
  diubah diam-diam; selisihnya dilaporkan dan ditanyakan.
- Penutup setiap tahap layar: tabel "Mockup vs hasil" (bagian · mockup · kode ·
  sama/berbeda + alasan) dan SATU screenshot staging per layar (1440×900 HRD, 390×844
  `/u`; data "UJI-AUDIT-9J —", surat ditahan) berdampingan dengan papannya di
  `uji/hasil/mockup-banding/`. Spek Playwright lain tidak dijalankan.
