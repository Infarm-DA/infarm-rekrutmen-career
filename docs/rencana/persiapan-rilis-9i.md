# Persiapan rilis 9i — alur gabung psikotes & tes teknis

## ⚠ PERINGATAN RILIS — baca sebelum apa pun (pemilik, 4 November 2026)

Website produksi sedang dipakai HRD dan **belum tersentuh** perubahan branch ini maupun
branch `interview-ringkas`.

**a. DUA RILIS TERPISAH, TIDAK BOLEH BERSAMAAN.**

| | Rilis 1 (berkas ini) | Rilis 2 |
|---|---|---|
| Branch | `progress-rekrutmen-ringkas` | `interview-ringkas` |
| Migrasi produksi | `20261110090000_alasan_mundur` lalu `20261111090000_alur_gabung` | `20261112090000_interview_gabung`, dipasang SEBELUM merge |
| Kapan | lihat bagian 3 (jeda) | paling cepat beberapa hari sesudah rilis 1 dipakai HRD tanpa masalah |
| Daftar persiapan | berkas ini | `docs/rencana/persiapan-rilis-9j.md` (branch interview) |

- Rilis 1 **JANGAN** ikut memasang `interview_gabung`. Jalankan `db:deploy` HANYA dari folder
  "Rekrutmen Infarm - ringkas" (folder itu tidak memuat migrasi `interview_gabung`); jangan dari
  folder "- interview". `npx prisma migrate status` harus menyebut TEPAT dua migrasi tertunda
  di atas — kalau menyebut tiga, berhenti.
- Branch interview baru boleh di-merge SETELAH branch ini ada di `main`.
- Staging sudah memuat `interview_gabung` (4 November 2026). Aman untuk menguji branch ini di
  staging (kode ringkas tidak membacanya); `prisma migrate status` dari folder ringkas ke
  staging akan menyebut satu migrasi yang tidak ada di foldernya — itu wajar.

**b. BACKUP DATABASE PRODUKSI WAJIB sebelum memasang migrasi apa pun.** Langkah pertama di
bagian 4 — tanpa backup yang terkonfirmasi, rilis tidak boleh lanjut. Berlaku di setiap rilis.

**c. CEK ULANG SEBELUM RILIS 1.** Branch ini bertambah B0, B1, B5, B6, B7 sesudah uji
menyeluruh 31 Oktober. Jalankan lagi semua `cek:*` dan `npm run typecheck` di branch ini
(bagian 6, butir pertama). Efek B7: sesi langsung-interview yang sudah dibatalkan pindah dari
tab Interview ke Tidak lolos saat rilis — jumlahnya dibaca dari butir INFO skrip pra-rilis
(bagian 5).

**d. Rilis 2 butuh uji menyeluruh sendiri** di staging sebelum merge (lihat daftar 9j).

**f. PEMBERITAHUAN KE HRD SEBELUM DEPLOY** — langkah wajib di bagian 6. Perubahan rilis 1 yang
TIDAK bisa dibatalkan dari aplikasi:
- Tidak lolos dari tahap Psikotes/Tes teknis jadi FINAL; tombol "Buka lagi" hilang.
- Paket tes terkunci begitu link pertama terbit.
- Template pesan (undangan psikotes + tes teknis gabungan) harus disunting HRD TEPAT sesudah
  rilis (bagian 8a).

**g. WAKTU RILIS:** saat sepi — bukan saat HRD sedang mengirim undangan — dan pemilik harus bisa
mengecek produksi sesudahnya. Rollback kode lewat **Instant Rollback** di Vercel (bagian 7);
migrasi tidak ikut mundur, tetapi aman untuk kode lama karena hanya menambah.

---

Disusun 31 Oktober 2026, sesudah Tahap 10. Branch `progress-rekrutmen-ringkas`
(worktree "Rekrutmen Infarm - ringkas"). Keputusan yang dirujuk: `docs/keputusan-alur-ui-2026-10.md`
bagian 9i (butir 1–31) dan strategi rilis A; rencana: `docs/rencana/rencana-9i-psikotes-tes-teknis.md`.

Centang tiap butir saat selesai. **Urutan bagian = urutan kerja**; jangan melompat ke
bagian berikutnya sebelum "Syarat lanjut" bagian itu terpenuhi.

## Peran

| Singkatan | Siapa | Yang dipegang |
|---|---|---|
| **Anda** | pemilik aplikasi | keputusan, semua perintah ke PRODUKSI (migrasi, skrip baca), perintah merge/push |
| **HRD** | tim rekrutmen | jeda pengiriman link, menuntaskan kandidat alur lama, menyunting template, cek layar |
| **CC** | sesi Claude Code | uji di staging, perbaikan, skrip, laporan; merge/push HANYA atas perintah Anda |

Aturan yang berlaku di seluruh berkas ini:
- Uji & data uji **hanya di staging**; surat staging ditahan/dialihkan. Data uji memakai awalan
  "UJI-…" dan alamat `@contoh.test`.
- Semua yang menyentuh produksi dijalankan **Anda**; CC tidak menjalankan apa pun ke produksi.
- Migrasi branch ini **hanya menambah** kolom yang boleh kosong — aman dipasang sebelum kodenya.

---

## 1. Uji menyeluruh di staging — CC

Server: `npm run dev:staging -- --port 3300` dari folder "- ringkas" (uji manual), atau server
uji milik masing-masing skrip (`uji:alur` membangun & menjalankan sendiri di :3100).

### 1a. Sesuaikan skrip uji lama
- [ ] Audit semua spek Playwright yang masih memakai **alur lama**: tab "Tes teknis" sebagai
      tahap kirim, "Kirim tautan ujian" bertoken `/s/`, centang "Terima psikotes" / "Terima tes
      teknis" terpisah, tab Pemetaan, tanggal di "Satu tes lagi". Yang sudah diketahui:
      `uji/e2e/alur-lengkap.ts`, `uji/screenshot/isi-data.ts` (menerbitkan tautan ujian terpisah).
      Selektor "Mulai tes sekarang" sudah diganti (`4542294`).
- [ ] Tambahkan skenario alur gabung untuk ketiga kombinasi lowongan (psikotes saja · psikotes +
      tes teknis · tes teknis saja): kirim link → data diri → psikotes → tes teknis → Tinjau
      hasil → Pindahkan ke Interview; lalu Kirim hasil ke user dan buka `/u`.
- [ ] `npm run typecheck` bersih (termasuk `uji/`, yang ikut diperiksa `next build`).

### 1b. Jalankan
- [ ] Semua `cek:*` yang relevan 0 gagal (minimal: tahap, sesi, undangan, whatsapp, surat,
      screening, profil, hasil-user, lowongan, durasi, masuk, simulasi, video).
- [ ] `npm run uji:alur` (data staging yang ada; `--isi-ulang` hanya kalau Anda mengizinkan
      staging dikosongkan).
- [ ] `npm run uji:e2e` dan spek `uji/psikotes/*` yang relevan.
- [ ] `cek:konsistensi` ke staging: `npx tsx uji/m1/konsistensi-staging.ts` — bagian 13
      (tes teknis alur gabung) harus bersih. Temuan lama yang sudah tercatat (template email
      Undangan interview tanpa `{{rincian}}`, 9h butir 6) boleh tetap ada.
- [ ] Gladi skrip pra-rilis: `npx tsx scripts/pra-rilis-9i.ts --staging` (angkanya mencerminkan
      data alur lama di staging — yang dilihat: skripnya berjalan dan sesi gabung tidak terhitung).

### 1c. Katalog screenshot sesudah & perbandingan
- [ ] Ambil katalog **sesudah** dengan skrip `uji/screenshot/*` (isi data → foto per area →
      `npx tsx uji/screenshot/susun-laporan.ts`), simpan terpisah dari katalog sebelum.
      Katalog **sebelum** ada di folder utama: `Rekrutmen Infarm/uji/hasil/screenshot/`
      (diabaikan git — jangan ditimpa).
- [ ] Bandingkan per halaman; laporkan setiap perbedaan yang **tidak** berasal dari keputusan
      9i (butir 1–31) sebagai temuan.

### 1d. Uji manual yang belum dicoba (bisa lewat Playwright atau dicoba Anda)
- [ ] **K1 — pencabutan "Hasil tes"**: hapus centang user di Rincian lowongan → penegasan
      menyebut jumlah tautan → tautan `/u` yang tidak menyisakan bagian apa pun mati; centang
      kembali tidak menghidupkannya.
- [ ] **Daftar tes selalu terbaru** setelah formulir data diri disimpan (tanpa muat ulang manual),
      dan setelah "Kembali ke daftar tes" / "Lanjut ke tes berikutnya".
- [ ] **Pita judul "TES PSIKOTES" / "TES TEKNIS"** di panel informasi lowongan gabungan.
- [ ] **Halaman "Terkirim" berlogo & rata tengah** — setelah tes teknis (`/t/…/tes-teknis`) dan
      setelah tautan prescreening/formulir `/s/`.
- [ ] Gulir halaman tidak tersangkut setelah jendela bertumpuk ditutup (Tinjau hasil → Tidak lolos).
- [ ] **Kraepelin lewat layar — WAJIB sebelum rilis 1, dikerjakan pemilik/HRD di staging**
      (6 November 2026). Uji otomatis mengerjakan psikotes lewat API; Kraepelin 8 menit dengan
      aba-aba suara & tombol PINDAH belum pernah ditekan orang pada kode rilis ini.

**Syarat lanjut:** semua di atas lolos atau temuannya sudah diperbaiki & diuji ulang; laporan
uji diserahkan ke Anda.

### Hasil uji menyeluruh — DITERIMA pemilik, 31 Oktober 2026

Dijalankan ke staging dari worktree "- ringkas" (`dev:staging` port 3400, surat ditahan,
`.env.staging.audit`).

| Kelompok | Hasil |
|---|---|
| `uji/rilis9i` (spek baru alur gabung) | lolos |
| `uji/psikotes` | lolos (07 & 09 sempat terkendala jaringan/env) |
| `uji/f1f2` | lolos; **K2 dilewati** (butuh `MAIL_UJI_KIRIM_LANGSUNG=true`) |
| `uji/perbaikan` | lolos |
| `uji/m2a` (riwayat + ≥300 lamaran massal) | lolos — permintaan terlama 5,6 dtk |
| `uji/peringatan` | lolos |
| `uji/audit`: keputusan-tahap, jatah-ujian, tolak-ganda | lolos |

- Galat aplikasi yang ditemukan: 1 — tombol baris "Pindahkan ke Psikotes & Tes teknis"
  menutupi menu ⋯ di 1280px (`c9eb476`). Sisanya galat spek, disesuaikan (lihat commit
  `859593f`…`e3e3da3`).
- Uji manual 1d: tercakup `uji/rilis9i` (K1, daftar tes terbaru, pita judul, halaman Terkirim)
  dan `17a7dfb` (gulir terkunci).
- Data uji staging sudah dibersihkan (bagian 2): UJI-OTOMATIS, UJI-PB, UJI-RILIS9I,
  UJI-PSIKOTES, UJI-M2A, UJI-PR, UJI-AUDIT, dan sisa spek peringatan ("Uji Penegasan …").
  Data psikotes staging tidak berubah (sidik sama). Tertinggal: ±18 baris data diri
  kandidat uji tanpa lamaran, 2 baris `catatan_pengaturan`.

**DILEWATI atas keputusan pemilik (31 Oktober 2026):**
- [x] ~~Katalog screenshot sebelum/sesudah & perbandingan (1c)~~ — dilewati.
- [x] ~~`npm run uji:alur` (lowongan contoh A–F)~~ — dilewati; staging tidak punya lowongan
      contoh A–F dan tidak diisi ulang.
- [x] ~~`npm run uji:e2e` (e2e lama, masih alur tautan ujian terpisah)~~ — dilewati.
- Juga tidak dijalankan: `uji/m1`, `uji/m3c`, `uji/papi` (selain 01), `uji/akhir`, dan skrip
  `uji/audit` selain tiga di atas.

**Tidak teruji di putaran ini:** K2 (TAHAN_TUJUAN), dan jendela "Cabut keputusan?" di
halaman sesi — tombolnya tidak bisa dicapai lagi; dicatat sebagai kode mati di rencana 9i
("Dibereskan setelah rilis").

**Bug B0 ditemukan SESUDAH uji menyeluruh, sudah diperbaiki (4 November 2026)** — audit
Fase 1 tab Interview. "Perpanjang link" sesi psikotes SELALU ditolak "Payload tidak
valid": pola tanggal & jam di route sesi kehilangan garis miring terbalik sejak `ec4c2c5`
(30 Oktober). Tidak ada spek yang memakai tombol itu, jadi lolos dari uji menyeluruh.
- Perbaikan: pola satu tempat, `POLA_TANGGAL`/`POLA_JAM` di `src/lib/sesi-buka.ts`,
  dipakai PERPANJANG, REOPEN, dan tanggal masuk kerja di route sesi.
- Pengunci `cek:sesi`: kedua pola menerima/menolak bentuk yang benar, PERPANJANG memakai
  keduanya, route tidak menulis pola tanggal/jam sendiri, dan tidak ada pola tanpa garis
  miring terbalik di `src/`. Dengan route lama: 3 gagal; dengan perbaikan: 240 lolos.
- Bukti ke staging (`uji/b0/perpanjang.ts`, surat ditahan): sesi kedaluwarsa diperpanjang
  ke tanggal + 17.00 WIB → HTTP 200, `expiresAt` tersimpan persis, status kembali
  `PENDING`, riwayat tercatat.
- Dokumen HRD & `docs/panduan-hrd.md` yang menyuruh memakai "Perpanjang link" kini benar.

**Bug B1, B5, B6, B7 dari audit yang sama, dibawa ke branch ini sebelum rilis (keputusan
pemilik 4 November 2026, 9j jawaban 13)** — satu commit per bug, tanpa migrasi, uji kode
saja (typecheck + `cek:*`; pengunci masing-masing gagal pada kode lama):

| Bug | Masalah | Commit | Pengunci |
|---|---|---|---|
| B1 | "Atur jadwal & kirim"/"Ubah jadwal" di halaman sesi galat (bentuk respons route `…/jadwal`) | `fb7a687` | `cek:sesi` |
| B5 | Penilai yang tautannya dicabut lalu dikirimi hasil kehilangan peran penilai; penilaiannya hilang dari layar HRD | `a185c40` | `cek:hasil-user` |
| B6 | Mencabut centang "Terima hasil" ikut membuang peran penilai, bahkan mencabut tautannya | `07bb10f` | `cek:hasil-user` |
| B7 | Sesi langsung-interview (tanpa tes) yang dibatalkan tetap di tab Interview | `2ce9709` | `cek:tahap` |

- B7 memindahkan data lama berbentuk itu dari Interview ke Tidak lolos (tidak mengubah
  data). Staging: 0. Produksi: butir INFO baru di `scripts/pra-rilis-9i.ts` (bagian 5) —
  kalau tidak 0, periksa bahwa sesi-sesi itu memang dibatalkan HRD.
- Sesudah B7, `cek:konsistensi` §11 bisa menyebut lamaran berbentuk itu (riwayat terakhir
  masih Interview, tab kini Tidak lolos) — wajar, bukan galat baru.
- B2, B3, B4 tidak dibawa: diselesaikan bersama rancangan 9j (`interview-ringkas`).

### Cek ulang sesudah B0–B7 (peringatan c) — 4 November 2026, commit `ac2dc26`

`npm run typecheck` bersih. Seluruh `cek:*` tanpa database lolos (kode keluar 0): papi-norms,
norma, tafsir, subjek, jadwal, lingkungan, pembaruan, uji-staging, tahap (433), durasi, lowongan,
screening, whatsapp, naskah, sesi (243), hasil, masuk, profil, undangan, surat, simulasi, video,
gambar-cfit, kraepelin-benih, hasil-user (157).

- **`cek:pengaman-skrip`: 16 lolos, 1 gagal — karena lingkungan, bukan kode.** Butir `link`
  menjalankan `npm run link` dan berharap skrip itu menolak produksi; di folder "- ringkas"
  tidak ada `.env`, jadi skripnya berhenti lebih awal di pemeriksaan env (`NEXTAUTH_SECRET:
  Required`). CC tidak menjalankannya dengan `.env` produksi. **Anda**: jalankan
  `npm run cek:pengaman-skrip` saat `.env` sementara ada di folder ini (bagian 4) — harus lolos
  semua. Pemeriksa ini hanya menjalankan skrip yang menolak; tidak ada yang ditulis.
- Tidak dijalankan (butuh database): `cek:akun`, `cek:rls`, `cek:konsistensi`,
  `cek:checksum-migrasi`, `cek:hitung-ulang`; `cek:mail` mengirim surat sungguhan.

### Uji end-to-end & perbaikan sesudahnya — diterima pemilik, 6 November 2026

Uji E2E Inbox → Psikotes/Tes teknis di staging (surat ditahan, data `UJI-E2E —`, spek
`uji/e2e9j/` di branch interview; bukti `uji/hasil/e2e/`, tidak ikut git). Temuan yang
diperbaiki di branch ini:

| Temuan | Commit |
|---|---|
| Antrean WhatsApp ±40 detik (63 butir) → ±6,5 detik | `eaf2e53` |
| Lowongan tes teknis saja: yang sudah menjawab tidak bisa dipindahkan ke Interview/dicadangkan | `90f3c48` (`cek:tahap`) |
| Tinjau hasil menampilkan email, bukan nama, untuk kandidat tanpa tes | `4d68094` |
| Jatah email habis: pesan jelas + masuk Surat belum terkirim di semua jalur | `1f4c956` (`cek:undangan`) |
| Jadwal interview pertama menulis "terkirim" untuk surat yang gagal/tertahan | `2459ee2`, `94a4cfa` |

**Perubahan perilaku yang perlu diketahui HRD:** saat jatah 150/jam habis, tindakannya TETAP
jalan (link terbit, keputusan & jadwal tersimpan), suratnya tertahan dan dikirim dari **Surat
belum terkirim** sesudah jam yang disebut. Dulu sebagian tindakan ditolak di muka.

Hasil ulang sesudah perbaikan (6 November 2026, branch ini):
- A–C: 80 langkah lulus; 2 baris A5 (ikon catatan & catatan lengkap di Detail kandidat) adalah
  fitur 9j yang memang belum ada di branch ini.
- Bagian G (jatah habis): 14 langkah lulus — link psikotes, prescreening, Kirim ulang undangan,
  penolakan (Progress rekrutmen & keputusan hasil tes), undangan interview, tampilan layar, Surat
  belum terkirim, kirim ulang sesudah longgar, dan lowongan tes teknis saja sampai Interview.
- `npm run typecheck` bersih; seluruh `cek:*` tanpa database lolos (tahap 436, undangan 208, dll.)
  kecuali `cek:pengaman-skrip` 16/17 — sebab lingkungan yang sama seperti di atas (tidak ada `.env`
  di folder ini), masih tugas Anda di bagian 4.

### Putaran perbaikan terakhir (6 November 2026)

**Tiga perubahan sebelum rilis:**

| Yang berubah | Commit | Dikunci |
|---|---|---|
| Baris yang suratnya tertahan berlencana **"Surat tertahan · jatah habis"** sampai suratnya terkirim | `fe6eb39`, `47868b1`, `95dd105` | `cek:tahap` |
| **Semua** surat dihitung jatah 150/jam & ikut tertahan, termasuk ke penilai dan hasil ke user | `3323a5f` | `cek:undangan` |
| Antrean WhatsApp hanya memuat butir yang masih perlu dibuka | `8ab4871` | `cek:undangan` |
| Surat belum terkirim tetap terbuka sesudah rollback rilis 2 | `305ed3d` | uji G |

**Hitungan antrean WhatsApp produksi** (`docs/rencana/kueri-antrean-wa-produksi.sql`, dijalankan
pemilik 6 November 2026): 65 butir — HRD Infarm 63, Admin Infarm 2 — semuanya sudah dibuka; kedaluwarsa
0, kandidat keluar 0, masih perlu dibuka 0. Rilis ini tidak menghilangkan pekerjaan siapa pun dari
antrean. Angka bisa bertambah kalau HRD menyiapkan antrean baru sebelum rilis.

Hasil uji putaran ini (6 November 2026, staging, surat ditahan):

| Kasus | Hasil |
|---|---|
| G1, G1b, G2, G3, G4 (jatah habis: tiap jalur, hasil ke user, lencana, layar, kirim ulang) | lulus |
| W1 antrean WhatsApp, 200 butir yang masih perlu dibuka, diukur 5 kali | lulus: **median 1,8 detik**, lewat server 2,1 detik |
| A–C | tidak diulang: terakhir dijalankan sesudah butir 1–2 (`95dd105`). Yang berubah sesudahnya hanya `305ed3d` (Surat belum terkirim), dan itu sudah diuji G2 & G3 |

- `npm run typecheck` bersih. Seluruh `cek:*` tanpa database lolos, kecuali `cek:pengaman-skrip` 16/17:
  folder ini tanpa `.env` — tetap tugas Anda di bagian 4 dari folder utama.
- Ke STAGING: `cek:rls` BERES; `cek:akun` ketiga akun uji bukan password bawaan; `cek:checksum-migrasi`
  55 cocok LF, 7 cocok CRLF, dan satu `20261112090000_interview_gabung` "di database, berkasnya TIDAK ADA".
  **Itu wajar:** migrasi rilis 2 yang memang sudah terpasang di staging dan tidak ada di branch rilis 1.
  Di produksi baris ini tidak boleh ada sebelum rilis 2.
- A5 tetap gagal pada dua baris fitur 9j yang memang belum ada di branch ini (ikon catatan & catatan
  lengkap di Detail kandidat).

Cara uji berubah: lihat `uji/e2e9j/jalan.ts` (`--lanjut`, `--hanya`, kemajuan di
`uji/hasil/e2e/progres.json`). Kasus D, G, W berdiri sendiri; A, B, C masih memakai data bersama.

**Ringkasan untuk HRD** (perubahan per tab, hal yang perlu diperhatikan, tugas template,
jadwal jeda, skenario coba staging): dokumen Claude "Perubahan Rekrutmen untuk HRD —
Psikotes & Tes Teknis Satu Link" (https://claude.ai/artifact/7Q9SEeea4QmHBR9Ejh4eWr), dan
`docs/panduan-hrd.md`.

---

## 2. Bersihkan data uji staging — CC (atas izin Anda)

Pilih satu (keputusan 9i butir 24: pembersihan di akhir, sebelum/sesudah uji menyeluruh):
- [ ] **Hapus data UJI-AUDIT-B6 saja**: `npx tsx uji/hasil/audit-b6/bersihkan.ts` (lihat dulu),
      lalu `--hapus`. Skrip ini lokal (folder `uji/hasil/` diabaikan git) dan ditulis sebelum
      Tahap 6–9 — **CC memeriksa & melengkapinya dulu** untuk tes teknis bersesi, user peminta
      "UJI-AUDIT-B6 — Pak Uji", dan tautan `/u`-nya. Data lain harus sama sebelum & sesudah.
- [ ] **atau isi ulang staging**: `npm run seed:staging -- --dari-nol` lalu
      `npm run staging:salin-psikotes -- --tulis` (dan `staging:salin-pengaturan` bila perlu).
      Menghapus SEMUA data staging, termasuk katalog data "Contoh SS …".
- [ ] Data uji lain dari skrip uji (UJI-OTOMATIS, UJI-M1, dst.) dibersihkan dengan pembersih
      masing-masing (`uji/f1f2/bersihkan.ts` + `UJI_AWALAN`/`UJI_EMAIL`, `uji/audit/bersihkan.ts`).

---

## 3. Jeda pengiriman link psikotes — HRD + Anda

Strategi rilis A: **tidak ada masa peralihan** — saat rilis tidak boleh ada kandidat di tengah
alur lama psikotes/tes teknis.

- [ ] Tetapkan tanggal mulai jeda bersama HRD. Lama jeda **paling sedikit masa berlaku link
      (bawaan 7 hari) + waktu meninjau hasilnya**.
- [ ] Selama jeda: **tidak** mengirim link psikotes maupun tautan tes teknis alur lama —
      termasuk lewat Input lamaran tahap Psikotes.
- [ ] Kandidat boleh dipindahkan seperti biasa, **termasuk ke tab Psikotes**: yang di sana
      "Belum dikirim" (tanpa sesi tes & tanpa tautan `/s/`) hanya INFO di skrip pra-rilis
      (keputusan 31 Oktober 2026) — mereka tidak membawa data alur lama dan sesudah rilis
      cukup dikirimi link gabung. Yang **tidak** boleh: mengirim link. Kandidat di tab
      "Tes teknis (alur lama)" — termasuk yang belum dikirimi tautan — tetap penghalang.
- [ ] HRD menuntaskan semua kandidat di tab Psikotes dan Tes teknis produksi: tinjau hasil →
      Pindahkan ke Interview / Cadangan / Tidak lolos; putuskan jawaban tes teknis yang masuk;
      buka atau buang antrean WhatsApp undangan psikotes/tes teknis.
- [ ] Link yang belum dikerjakan dibiarkan kedaluwarsa, atau kandidatnya diputuskan.

**Syarat lanjut:** HRD menyatakan tab Psikotes & Tes teknis produksi kosong.

---

## 4. Migrasi produksi — Anda

Dua migrasi, **berurutan**: `20261110090000_alasan_mundur` lalu `20261111090000_alur_gabung`
(keputusan HRD 31 Oktober 2026). Keduanya hanya menambah kolom yang boleh kosong; kode lama di
produksi tetap berjalan sesudahnya. Staging sudah terpasang.

Dipasang **sebelum** skrip pra-rilis (bagian 5), karena skrip branch ini membaca kolom baru
`test_sessions.alur`.

- [ ] **LANGKAH PERTAMA — BACKUP DATABASE PRODUKSI (peringatan b). Tanpa ini, berhenti.**
      Pilih satu, lalu catat tanggal & jamnya di sini: `__________`.
      1. **Backup otomatis Supabase**: Dashboard Supabase → proyek PRODUKSI (cocokkan ref-nya
         dengan `PRODUKSI_REF` di `src/lib/lingkungan.ts`) → **Database → Backups** →
         Scheduled backups. Backup terbaru harus **kurang dari 24 jam** dan berstatus selesai.
         Kalau tidak ada, atau lebih tua dari 24 jam → pakai cara 2.
      2. **Backup manual** dari laptop (butuh `pg_dump` PostgreSQL 15 ke atas): Dashboard →
         **Connect** → salin connection string *Session pooler* (port 5432), lalu
         `pg_dump "<connection string>" -Fc --no-owner --no-privileges -f backup-produksi-AAAAMMDD.dump`.
         Periksa berkasnya tidak kosong (`pg_restore --list backup-produksi-AAAAMMDD.dump | head`).
         Simpan di luar folder repo; isinya data pribadi pelamar — hapus sesudah rilis dinyatakan
         aman.
      Backup ini hanya database: berkas di Supabase Storage (gambar soal CFIT, video) tidak
      termasuk — migrasi rilis ini tidak menyentuhnya.
- [ ] Salin sementara `.env` dari folder utama ke folder "- ringkas" (file ini diabaikan git).
      Folder "- ringkas" yang memuat kedua berkas migrasinya; `main` belum.
- [ ] `npx prisma migrate status` dari folder "- ringkas" → harus menyebut tepat dua migrasi
      tertunda, keduanya di atas, dan database yang disebut = produksi.
- [ ] `npm run db:deploy` dari folder "- ringkas". Prisma memasang menurut urutan nama, jadi
      `alasan_mundur` lebih dulu.
- [ ] `npm run cek:checksum-migrasi -- --produksi` → cocok.
- [ ] `npm run cek:rls` → BERES (migrasi ini tidak membuat tabel, jadi seharusnya tidak berubah).
- [ ] `npm run cek:pengaman-skrip` → lolos semua (butir `link` butuh `.env` ini; lihat "Cek ulang
      sesudah B0–B7").
- [ ] Biarkan `.env` di folder "- ringkas" sampai bagian 5 selesai, lalu **hapus**.

---

## 5. Skrip pra-rilis ke produksi (baca saja) — Anda

Dari folder "- ringkas" (dengan `.env` produksi dari bagian 4). Keduanya mencetak **ref
database** — cocokkan dengan `PRODUKSI_REF` di `src/lib/lingkungan.ts` sebelum membaca angkanya.

- [ ] `npx tsx scripts/pra-rilis-9i.ts` → **semua butir PENGHALANG = 0** (kode keluar 0). Butir
      INFO dibaca: Cadangan dari tahap tes (bisa ditarik ke alur baru), Mengundurkan diri dan
      Tidak lolos dari tahap tes (tidak bisa kembali ke alur lama), dan sesi langsung-interview
      yang sudah dibatalkan (B7 — pindah ke Tidak lolos saat rilis).
- [ ] `npx tsx scripts/hitung-izin-hasil.ts` → **centang_berbeda = 0** (keputusan B; 30 Okt: 0).
      Kalau tidak 0: berhenti dan laporkan — izin gabungan membaca user bercentang separuh
      sebagai TIDAK menerima hasil tes.
- [ ] Hapus `.env` dari folder "- ringkas".

**Syarat lanjut:** kedua skrip memenuhi angkanya. Kalau tidak, kembali ke bagian 3.

---

## 6. Merge & deploy — CC atas perintah Anda

- [ ] **Cek ulang (peringatan c)**: semua `cek:*` tanpa database + `npm run typecheck` di
      branch ini, karena B0–B7 masuk sesudah uji menyeluruh. Hasil terakhir dicatat di bagian
      "Cek ulang sesudah B0–B7" di bawah.
- [ ] **WAJIB SEBELUM DEPLOY — pemberitahuan ke HRD (peringatan f)** sudah disampaikan DAN
      dikonfirmasi HRD: Tidak lolos dari Psikotes/Tes teknis jadi final, "Buka lagi" hilang,
      paket tes terkunci setelah link pertama, template pesan harus disunting tepat sesudah
      rilis. Tanggal & siapa yang mengonfirmasi: `__________`.
- [ ] **Waktu rilis (peringatan g)**: saat sepi, bukan saat HRD mengirim undangan, dan Anda bisa
      mengecek produksi sesudahnya (bagian 8b).
- [ ] Di folder "- ringkas": `npm run typecheck` bersih; hentikan `dev:staging`, lalu
      `npm run build` lulus (build mematikan server dev yang memakai folder `.next` yang sama).
- [ ] Merge `progress-rekrutmen-ringkas` ke `main` (tanpa memaksa; konflik diselesaikan dan
      dilaporkan), `npm run typecheck` di `main`. Per 4 November 2026 `main` punya satu
      commit yang belum ada di branch ini: `0b7a788` ("Tidak lolos: sesi psikotes
      kedaluwarsa tanpa tes selesai bisa ditolak") — ikut ter-merge.
- [ ] Push `main` → Vercel membangun produksi (hanya `main` yang dibangun). Pantau log build
      sampai "Ready".
- [ ] Catat id deployment sebelumnya (tab Deployments) untuk rollback.

---

## 7. Cara rollback

**Migrasi TIDAK ikut mundur.** Kolom `test_sessions.alur`, `screening_submissions.test_session_id`,
dan kolom alasan mundur tetap ada; kode lama mengabaikannya, jadi kode lama tetap bisa berjalan.

- [ ] **Kode**: Vercel → Deployments → deployment produksi sebelumnya → "Instant Rollback" /
      "Promote to Production". Tidak perlu build ulang. Sesudah itu `main` di GitHub masih berisi
      kode baru — revert commit merge-nya sebelum push berikutnya, supaya tidak terbit lagi.
- [ ] **Data yang ditulis kode baru tetap ada**, dan kode lama tidak tahu cara memprosesnya:
  - sesi alur gabung (`alur = 'GABUNG'`) yang sudah terbit — kandidatnya tidak bisa membuka tes
    teknis lewat `/t/…/tes-teknis` (halaman itu tidak ada di kode lama). HRD menghubungi
    kandidat tersebut; tes teknisnya bisa dikirim ulang lewat alur lama;
  - **template "Undangan psikotes & tes teknis" yang sudah disunting memakai `{{isi_tes}}` /
    `{{aturan_waktu}}` DITOLAK kode lama** (penanda tak dikenal) — undangan psikotes tidak bisa
    dikirim sampai teksnya dikembalikan: ganti `{{isi_tes}}` dengan "tes psikotes" dan baris
    `{{aturan_waktu}}` dengan kalimat lama;
  - izin user: kode lama membaca dua centang terpisah — tetap sama nilainya (ditulis sama),
    jadi tidak ada perubahan.
- [ ] Karena rollback meninggalkan data yang menggantung, **lebih disukai memperbaiki maju**
      (perbaikan kecil + deploy) kalau masalahnya bisa diatasi dalam hari yang sama.

---

## 8. Sesudah rilis

### 8a. Template — HRD (keputusan 9i butir 25), sesaat SETELAH rilis
- [ ] Template pesan → **Undangan psikotes & tes teknis**, saluran **Email dan setiap versi
      WhatsApp**:
  - ganti "tes psikotes" pada kalimat "lolos ke tahap …" dengan `{{isi_tes}}`;
  - ganti kalimat "…karena waktunya berjalan sejak Anda menekan tombol Mulai." menjadi
    "…pastikan sambungan internet stabil." dan tambahkan baris sendiri `{{aturan_waktu}}`;
  - simpan; periksa pratinjau **ketiga kombinasi** (Psikotes + tes teknis · Psikotes saja ·
    Tes teknis saja): kalimat batas waktu hilang hanya pada "Tes teknis saja".
- [ ] Pastikan tidak ada yang tertinggal — Supabase SQL Editor (baca saja; hasil kosong = beres):
      ```sql
      select saluran, varian, aktif, coalesce(judul, '') as judul
      from template_kiriman
      where jenis = 'PSIKOTES'
        and (isi not like '%{{isi_tes}}%' or isi not like '%{{aturan_waktu}}%')
      order by saluran, varian;
      ```
- [ ] Ingat: "Kirim ulang undangan" tetap memakai teks surat yang dulu terkirim (butir 28).

### 8b. Cek layar produksi — HRD + Anda
- [ ] Progress rekrutmen: tab **"Psikotes & Tes teknis"** tampil; tab "Tes teknis (alur lama)"
      tidak tampil (kosong); chip lencana berfungsi.
- [ ] Rincian lowongan: centang "Terima hasil" tinggal **Prescreening** dan **Hasil tes**.
- [ ] Kirim link ke satu kandidat sungguhan pertama (atau kandidat percobaan HRD dengan alamat
      infarm) per kombinasi lowongan yang ada; periksa surat, halaman `/t` (panel sesuai
      kombinasi, tanpa tanggal), tombol "Mulai tes sekarang".
- [ ] Kandidat pertama yang menyelesaikan psikotes + tes teknis: Tinjau hasil satu jendela,
      Pindahkan ke Interview, Kirim hasil ke user → `/u` berisi psikotes + tes teknis.
- [ ] Halaman Kandidat → Waktu per tahap: baris "Psikotes & Tes teknis" terbaca; angka data
      lama tidak berubah (dibuktikan di staging 31 Oktober: identik).
- [ ] Surat belum terkirim: tidak ada kegagalan baru.

### 8c. Pemeriksaan data — Anda (baca saja)
- [ ] `npm run cek:konsistensi` ke produksi (dari folder utama sesudah merge) → bagian 13 bersih.
- [ ] Ulangi beberapa hari kemudian, sesudah kandidat alur gabung pertama selesai.

---

## 9. Pembagian tugas (ringkas)

| Bagian | Anda | HRD | CC |
|---|---|---|---|
| 1. Uji menyeluruh staging | menerima laporan; mencoba uji manual 1d bila ingin | — | menyesuaikan & menjalankan uji, katalog screenshot, laporan |
| 2. Bersihkan staging | memberi izin & memilih cara | — | memeriksa skrip pembersih, menjalankannya |
| 3. Jeda link psikotes | menetapkan tanggal bersama HRD | menjeda, menuntaskan kandidat alur lama | — |
| 4. Migrasi produksi | menjalankan `db:deploy`, cek checksum & RLS | — | menyiapkan perintah bila diminta |
| 5. Skrip pra-rilis | menjalankan, membaca angka | memastikan tab kosong | membaca hasil bila dikirim |
| 6. Merge & deploy | memberi perintah | — | build, merge, push, pantau |
| 7. Rollback (bila perlu) | memutuskan & menekan rollback Vercel | mengembalikan template | revert commit, perbaikan maju |
| 8. Sesudah rilis | `cek:konsistensi` produksi | menyunting template, cek layar | menindaklanjuti temuan |
