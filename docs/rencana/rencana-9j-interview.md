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

## Tahap 2 — rekomendasi penilai baru & `/u` (tanpa migrasi tambahan)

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

## Tahap 3 — aturan tab (`tahap.ts`, murni)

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

## Tahap 7 — Tinjau hasil, tab Penilaian interview (papan 4)

- Baris jadwal, "N dari M", status formulir, ringkasan per rekomendasi, kolom "diubah N×"
  (dari `penilaian_interview_riwayat`), kaki keputusan (Jadwalkan ulang · Tandai tidak
  hadir | Tidak lolos… · Cadangkan · Pindahkan ke Offering).
- Penilaian terkunci begitu diputuskan — `penilaianTerkunci()` membaca juga keputusan
  keluar lamaran (lihat Benturan 6). `cek:hasil-user`.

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
