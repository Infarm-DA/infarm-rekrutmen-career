# Audit rencana Oktober 2026 — 22 Oktober 2026

Audit baca saja atas `main` @ `0a49831`, terhadap `docs/rencana/daftar-audit.md`
(120 butir ber-ID). Tidak ada perubahan pada `src/`, `prisma/`, `scripts/`, dan tidak
ada penulisan ke database mana pun. Ke produksi hanya dijalankan `npx prisma migrate
status`, `npm run cek:rls`, dan `npm run cek:konsistensi`.

Catatan penamaan, penting untuk membaca seluruh laporan ini: daftar audit memakai
**H7b = staging & uji alur** dan **P1–P4 = paket perbaikan**. Commit dan dokumen repo
memakai **H7b = paket P1** (`737abaf`…`45064a4`, "H7b-1…7"), **H7c = P2**, **H7d = P3**,
**H7e = P4**; staging & uji alur ada di `0cebab1` tanpa label H7b. Di `docs/peta-dampak.md`
"P1…P17" juga dipakai sebagai **kode temuan** (mis. "P2 masih terbuka" = temuan P2, bukan
paket P2). Laporan ini memakai ID daftar audit.

---

## 1. Ringkasan

**Penyamaan repo: SAMA.** Satu-satunya salinan di laptop (`Downloads\Infarm All\Rekrutmen
Infarm`), `origin/main`, dan Production Vercel sama-sama di `0a49831` (dikonfirmasi dari
dashboard Vercel). `staging` = `64c0c30`, isi berkasnya identik dengan `main`. Tidak ada
stash, perubahan belum di-commit, atau cabang yang hanya ada di satu tempat. Cabang lama
`h7a-laporan` sudah tidak ada; isinya sudah di `main` (lihat H7a.4).

**Status 120 butir:** ✅ 100 · 🟡 13 · ⚠️ 4 · ❌ 0 · ⛔ 1 (T5, memang ditunda) · ❓ 2

**Pemeriksa otomatis:** typecheck, 20 `cek:*` tanpa database, dan 6 `verify:*` — **semua
lolos, 0 gagal**. Produksi: `migrate status` = 47/47 terpasang; `cek:rls` **BERES**;
`cek:konsistensi` **BERES** (satu catatan informasi: lowongan "Staff - Posisi untuk TRIAL"
dibuka tanpa departemen).

### 10 temuan terpenting (paling berisiko dulu)

| # | Temuan | Risiko untuk | Bukti |
|---|---|---|---|
| 1 | **"Gabungkan lowongan" menghapus user peminta lowongan asal tanpa memindahkannya**, atau gagal dengan galat mentah kalau user itu pernah dikirimi hasil | data user peminta, hasil ke user | `posisi.ts:gabungPosisi` menghapus `Position`; `PositionUser` ber-`onDelete: Cascade` (`schema.prisma:1315`), `ResultLink.positionUser` `Restrict` (:1388) |
| 2 | **"Terbitkan link baru" (RELINK) di halaman sesi mematikan link lama tanpa lencana "link baru belum dikirim"** — kandidat memegang link mati, barisnya terbaca "menunggu kandidat" | kandidat kehilangan tes tanpa ada yang tahu | `sessions.ts:451 reissueSessionLink` tidak mengisi `linkBaruSejak`; dipanggil `SessionActions.tsx:176` |
| 3 | **Aksi API lama `BUAT_LINK` masih hidup** tanpa pemanggil di layar: melewati batas 150 email, tidak mencatat teks ke `kiriman_kandidat`, menerima `testCodes` bebas (paket lowongan bisa diganti). Gerbang prescreening tetap dijaga | pesan ke kandidat, paket tes | `api/hrd/lamaran/[id]/route.ts:196, 961-1009` |
| 4 | **Preview/staging bisa mengirim surat ke alamat sungguhan dan menarik IMAP** (mode `MAIL_UJI_KIRIM_LANGSUNG`, kotak uji "email B"), tanpa daftar tujuan yang diizinkan — berbeda dari rencana H7b ("IMAP mati, surat dialihkan/ditahan"). Keputusan HRD 21 Okt, tetapi rencana belum diperbarui | pesan ke orang sungguhan dari staging | `lingkungan.ts`, `surat-uji.ts`, `env.ts:117` |
| 5 | **Folder migrasi bertanggal ke depan** (`20261023…`–`20261031…`) sementara hari ini 22 Okt: migrasi yang dibuat hari ini akan berurut SEBELUM yang sudah terpasang. Ditambah checksum `_prisma_migrations` belum pernah dicocokkan (berkas di laptop campur CRLF/LF) | migrasi terlewat/kacau di staging & produksi | `prisma/migrations/`, `git ls-files --eol` |
| 6 | **Dua penjaga simpanan bersamaan tidak atomik**: Rincian lowongan (P17, periksa lalu tulis terpisah) dan `catatKeputusanWa` (tanpa transaksi — dua HRD bisa membuat dua baris keputusan prescreening) | keputusan prescreening ganda/tertimpa | `api/hrd/lowongan/[id]/route.ts:234-255`, `prescreening-wa.ts:245-286` |
| 7 | **Dua temuan gerbang prescreening masih terbuka** (kode temuan P2 & P6 di peta-dampak): kandidat WA yang lowongannya pindah ke mode aplikasi bisa dikirimi `/s/` lagi; prescreening dilepas selagi menunggu jawaban WA membuka gerbang psikotes tanpa keputusan | gerbang psikotes | `docs/peta-dampak.md:12-13`; dikunci uji alur sebagai TEMUAN DIKETAHUI |
| 8 | **Mencabut izin bagian user ("terima psikotes/ujian") tidak menyempitkan tautan `/u/` yang sudah terkirim** — tautan memakai `bagian` yang dibekukan saat kirim | hasil psikometri ke user yang izinnya sudah dicabut | `lowongan/[id]/route.ts:474-490` vs `u/[token]/page.tsx:255` |
| 9 | **Pesan galat tarik email yang menyebut panjang/bentuk kata sandi sempat di produksi ±1 jam 22 menit** (21 Okt 15:24–16:47); kode sekarang sudah bersih | keamanan kredensial | `aa41882` → `65ca5b5`; `mailbox.ts:69-98` |
| 10 | **Skrip penghapus `reset:data` dan `reset:lamaran` tanpa pengaman produksi**, dan tidak disebut di CLAUDE.md; aplikasi sudah dipakai sungguhan | seluruh data pelamar | `package.json:63, 81` |

---

## 2. Tabel per bagian

Legenda: ✅ sesuai · 🟡 sebagian · ❌ belum ada · ⚠️ ada tapi berbeda dari rencana ·
⛔ sengaja tidak dibangun · ❓ tidak bisa dipastikan dari kode

### Aturan lintas-tahap (X1–X12)

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| X1 | ✅ | 4 commit menyentuh `src/lib/scoring`/`prisma/data` sejak 19 Okt (`0c32296` norma PAPI dari HRD, `b7c4309`, `45064a4` opsi `run.ts` tanpa ubah perilaku, `0a71739` komentar); semua `verify:*` lolos | |
| X2 | ✅ | `t/[token]/test/[attemptId]/page.tsx:303-312` (hanya `optionKey`); select `/s` tanpa `kunci` (`screening-link.ts:118-131`); kunci CFIT HRD hanya lewat route admin | |
| X3 | 🟡 | `nama-tes.ts:namaUntukKandidat` di /t; surat & naskah WA bersih; pemeriksa template menolak nama asli | `CfitRunner.tsx:476` menampilkan "`npm run import:cfit`" ke kandidat bila config bagian kosong — nama tes & perintah internal terbaca kandidat (keadaan rusak saja) |
| X4 | ✅ | anggaran hanya di layar/route HRD; tidak ada `position: true`; `cek:lowongan` memindai jalur kandidat/user/surat | |
| X5 | ✅ | `u/[token]/page.tsx:52-59 PRESCREENING_UNTUK_USER` tanpa catatan/peninjau/jawaban; formulir data diri tidak dimuat | |
| X6 | ✅ | font lewat `next/font` (self-hosted); YouTube `nocookie` = pengecualian tercatat | |
| X7 | ✅ | satu-satunya `wa.me` di `whatsapp.ts:272`, dibuka lewat `<a>` | |
| X8 | ✅ | hex hanya di `warna.ts`; tidak ada `sky/blue/indigo/cyan` | satu `rgb(...)` bayangan di `SaklarSegmen.tsx:41` |
| X9 | ✅ | `tahapLamaran()` satu tab; `cek:konsistensi` §1 BERES di produksi | |
| X10 | ✅ | `getApiAdminUser` di route psikotes/tes, video, norma, cfit kunci/gambar, recalculate, users, GABUNG/DELETE lowongan | |
| X11 | ✅ | migrasi `20261029120000_rls_semua_tabel`; `cek:rls` produksi BERES (tanpa tabel tanpa RLS, tanpa hak anon, bucket `soal-cfit` privat) | |
| X12 | ❓ | `migrate status` 47/47 terpasang | checksum belum dibandingkan — lihat C2 |

### Tahap 1 & Tahap 6 — UI

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| T1.1 | ✅ | `tailwind.config.ts` membaca `warna.ts` | |
| T1.2 | ✅ | `app/layout.tsx:1-27`, paket `geist` | |
| T1.3 | ✅ | skala & tracking di config, h1/h2 Montserrat `globals.css:32` | tampilan ❓ |
| T1.4 | 🟡 | komponen bersama di `_ui/` | `_ui/Panel.tsx` menyalin gaya `KELAS_KARTU`/`KELAS_TABEL.kepala` (6 berkas memakainya) — dua sumber gaya bisa menyimpang |
| T1.5 | ✅ | `Modal.tsx` kepala/kaki/Esc/`tinggiTetap` | |
| T1.6 | ✅ | varian `cadangan` & lencana cokelat | `LamaranList.tsx:267, 3331` menulis kelas soil langsung, tidak lewat `KELAS_LENCANA` |
| T1.7 | ✅ | runner hanya berganti kelas warna | |
| T1.8 | ✅ | CLAUDE.md "UI mengikuti mockup Oktober 2026" | |
| T6.A | ✅ | `_ui/Wadah.ts KELAS_WADAH`, dipakai `hrd/layout.tsx` | |
| T6.B | ✅ | `layout.tsx:142` `h-14 flex-nowrap`; `MenuPengguna.tsx` | tampilan ❓ |
| T6.C | 🟡 | `Tombol`/`kelasTombol` di 57 berkas | `<table>` tanpa `KELAS_TABEL` di halaman hasil & hasil sesi; ditambah `Panel.tsx` (T1.4) |
| T6.D | ✅ | sama dengan X8 | |

### Tahap 2 — Alur tab & pemetaan

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| T2.1 | ✅ | `labels.ts:217` | |
| T2.2 | ✅ | `PeranForm`, migrasi `20261020120000` | kunci pilihan ganda terlanjur dibangun, milik mode aplikasi (sesuai bagian 0) |
| T2.4 | ✅ | `paketTahapLowongan`, `ringkasSemuaLowongan` | |
| T2.6 | ✅ | `tahap.ts tabSesudahLolosCv`, `tujuanSetelahLolosCv`; `cek:tahap` 270 lolos | |
| T2.7 | ✅ | `hitung-tab.ts ringkasTabCorong` (`perKeadaan`) | |
| T2.8 | 🟡 | `_ui/PindahLolosCv.tsx` | kotak "Yang terjadi setelah disimpan" menyebut SoW pustaka & "belum terbit", tidak menyebut mode WA maupun `sow_url` — menyesatkan untuk lowongan mode WA |
| T2.9 | ✅ | `KIRIM_TES` hanya di tab Psikotes; `terbitkanLinkTes` → `bolehKirimPsikotes` (409) | |
| T2.10 | ✅ | aksi `MUNDUR`/`BATAL_MUNDUR`, `tahapKeluar` | |

### Revisi A — Prescreening lewat WhatsApp

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| RA.1 | ✅ | migrasi `20261021160000` `DEFAULT 'WHATSAPP'` | |
| RA.2 | ✅ | `screening.ts:226 teksPertanyaanWa` (bukan `prescreening-wa.ts`), memakai `nomorPertanyaan()`, diuji `cek:screening` | letaknya disengaja: `prescreening-wa.ts` mengimpor prisma |
| RA.3 | ✅ | `cakupanTemplate('PRESCREENING_WA') = 'LOWONGAN'` | |
| RA.4 | ✅ | `kiriman/route.ts kirimSatu` (WA saja, `isi:''`), `catatWaDibuka` | |
| RA.5 | ✅ | `tahap.ts` `MENUNGGU_WA`, chip | |
| RA.6 | ✅ | `CatatKeputusanWa.tsx`, `catatKeputusanWa`, `untukTab` menyatukan | lihat temuan 6 (tanpa transaksi) |
| RA.7 | ✅ | `bolehKirimPsikotes` tanpa SoW | |
| RA.8 | ✅ | `TinjauHasilTes.tsx PrescreeningWa` | |
| RA.9 | ✅ | mode aplikasi & `/s/` tetap; `halanganKirimWa` | |

### Tahap 3 — Jendela kirim & template

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| T3.1 | 🟡 | `JendelaKirim.tsx` untuk prescreening/psikotes | penolakan memakai jendela sendiri `JendelaKeluar.tsx` (keputusan HRD 20 Okt menurut CLAUDE.md); bagian bersamanya dipakai ulang, dampak kecil |
| T3.2 | ✅ | `JendelaKirim.tsx:883-886` | |
| T3.3 | ✅ | `periksaTemplateKiriman` dipakai halaman Template pesan, kedua jendela, dan server | |
| T3.4 | ✅ | "Pengiriman ini saja / Perbarui", `catatKiriman` | |
| T3.5 | 🟡 | `BATAS_EMAIL_SEKALI`, `periksaJatahEmail` | aksi lama `BUAT_LINK` tidak memanggil `periksaJatahEmail` (temuan 3) |
| T3.6 | ✅ | `<a target="_blank">`, "Dibuka" setelah server mencatat, `rebuildCandidateLink` | |

### Tahap 4 & 5

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| T4.1 | ✅ | `TinjauJawaban.tsx` → `IsiJawabanScreening` → `NaskahTampil` | |
| T4.2 | ✅ | `TinjauHasilTes.tsx` (nama asli + samaran, `ProfilHasil` tetap) | |
| T4.3 | ✅ | `LamaranList.tsx:1544-1680` | |
| T4.4 | ✅ | `tidak-lolos.ts pilihTidakLolos`; route 409/400 | pembatasan *massal* hanya di layar (server tidak bisa membedakan); aturan per kandidat tetap dijaga server |
| T5 | ⛔ | tidak ada antrean per jam; cron hanya `lamaran-sync`, `simulasi-bersih` | |

### H1–H6 — Halaman penunjang

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| H1.1 | ✅ | `hrd/layout.tsx:48-110` | |
| H1.2 | ✅ | `next.config.mjs:117-122` `permanent: true`; tanpa tautan ke alamat lama | |
| H1.3 | ✅ | `sow_url`, `sow.ts bacaTautanSow`, `penandaUntuk` | |
| H2.1 | ✅ | `Departemen`, `departemen-store.ts`, `PilihDepartemen` | |
| H2.2 | ✅ | `bacaAnggaran`; `cek:lowongan` lolos | |
| H2.3 | ✅ | `RincianLowongan.tsx` menggantikan jendela | |
| H2.4 | ✅ | kolom `ikut_interview`/`terima_*` berbawaan aman | lihat temuan 8 |
| H2.5 | ✅ | `RINCI → PAKET → SCREENING`; status template & perjalanan | |
| H2.6 | ✅ | `PustakaScreening.tsx` chip; pratinjau `teksPertanyaanWa()` | |
| H2.7 | ✅ | seluruh pengaturan di Rincian | |
| H2.8 | ✅ | `PaketTahap` tanpa `sow` | |
| H2.9 | ✅ | satu `PageHeader` | tampilan ❓ |
| H3.1 | ✅ | `JENIS_PESAN` 4 jenis | |
| H3.2 | ⚠️ | undangan interview masih di `wa_templates` (`template-wa-store.ts`, route `/api/hrd/template-wa`) | rencana: satu tabel `template_kiriman`. Data tidak hilang; akibatnya dua penyimpan, dua pemeriksa (interview tidak menolak nama asli tes), dua route. Perlu keputusan: cabut butir atau kerjakan |
| H3.3 | ✅ | cakupan per jenis, default interview | |
| H3.4 | ✅ | `periksaTemplateKiriman` `{tolak, peringatan}` | |
| H3.5 | ✅ | `pratinjauTemplate`; pratinjau kandidat pertama | tampilan ❓ |
| H3.6 | ✅ | `diubah_oleh_id` di kedua tabel | |
| H4.1 | ✅ | `hrd/tes/IsiTes.tsx` | |
| H4.2 | ✅ | `kelengkapan-psikotes.ts` + berkas tulis tangan | |
| H4.3 | ✅ | tabel `video_youtube`, `video-youtube.json` dihapus | isi awal kosong karena berkas lamanya memang kosong |
| H4.4 | ✅ | `IsiSimulasi.tsx` tanpa judul | |
| H4.5 | ✅ | halaman `bolehUbah`; route `getApiAdminUser`; `catatPengaturan` | |
| H5.1–H5.5 | ✅ | `norma.ts`, `norma-simpan.ts`, `NormaPanel.tsx`; `cek:norma` lolos | |
| H5.6 | ⚠️ | `norma/[id]/csv/route.ts:18` `getApiHrdUser` | rencana: unduh hanya admin. Kode & keputusan 9a: semua HRD. Perlu ditegaskan mana yang berlaku |
| H6.1 | ✅ | select tanpa `weight`; `cfit/kunci` admin + `KUNCI_CFIT_DIBUKA` | |
| H6.2 | ✅ | dialirkan, bucket privat, tanpa `next/image` | |
| H6.3 | ✅ | `cfit-gambar-simpan.ts` (centang, alasan, 409, catatan); tombol versi baru mati | tombol "Tambah/ubah soal" hanya teks penjelasan, bukan tombol mati — ❓ cukup atau tidak |
| H6.4 | 🟡 | lima baris folder CFIT masih di `outputFileTracingIncludes` | sesuai urutan (Deploy 1); Deploy 2 menunggu `periksa:gambar-cfit` bersih di produksi |

### Revisi B, H7a, H7b

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| RB.1 | ✅ | `sesiBerjalanLowongan`, `RincianLowongan.tsx:388-398` | |
| RB.2 | ✅ | `JendelaSesuaikanTes.tsx`, `sesuaikanTesDenganLowongan` | |
| RB.3 | ✅ | `tandaLowonganTutup`, `LowonganManager.tsx` | |
| RB.4 | ✅ | `/u` membaca `hasil_terkirim` bila `dibekukanPada`; `cek:konsistensi` §9 BERES | |
| RB.5 | ✅ | `bacaRentangHitungUlang`, `hitung-ulang.ts` | |
| RB.6 | ✅ | `sebutanVersiNorma`, dua kolom di halaman hasil | |
| RB.7 | 🟡 | `lowongan/[id]/route.ts:234-255` | periksa lalu tulis terpisah (P17), dan hanya berlaku bila klien mengirim `diubahPada` |
| RB.8 | 🟡 | 9b ada (`keputusan-alur:479-548`) | :546 masih "surat di staging ditahan atau dialihkan", padahal ada mode kirim langsung |
| H7a.1 | ✅ | `docs/peta-dampak.md` | |
| H7a.2 | ✅ | `cek-konsistensi.ts` menolak penulisan; `cek-rls.ts` | |
| H7a.3 | ✅ | migrasi terpasang (`migrate status`), `cek:rls` BERES | |
| H7a.4 | 🟡 | `aa41882` (isi `3f30645`) lalu `65ca5b5`; `mailbox.ts:69-98` bersih | cabang `h7a-laporan` sudah tidak ada; versi bermasalah sempat di produksi ±1 jam 22 menit (temuan 9) |
| H7b.1 | ❓ | `.env.staging.example`, `lingkungan.ts:39` | variabel Preview di Vercel tidak terbaca dari repo |
| H7b.2 | ⚠️ | penolakan DB/kotak produksi di `env.ts`, `_staging-env.ts` ✅ | IMAP **tidak** mati (kotak uji email B) dan ada mode kirim langsung tanpa daftar tujuan — keputusan HRD 21 Okt, tidak sesuai rencana (temuan 4) |
| H7b.3 | ✅ | `seed-staging.ts`, `staging-hapus-kandidat.ts`, `staging-salin-pengaturan.ts` | |
| H7b.4 | 🟡 | `uji/alur/01–06`; `uji/hasil/laporan.md` 22 Okt 07.47: 30 skenario, 28 lolos, 2 temuan diketahui, 0 gagal | tidak ada skenario peringatan dua HRD (`PeringatanDuaHrd`); diuji ke server lokal, bukan Preview Vercel |

### P1–P4

| ID | Status | Bukti | Catatan |
|---|---|---|---|
| P1.1 | ✅ | `hasil-link.ts nonaktifkanUserPeminta`; `/u` menolak | lihat temuan 8 |
| P1.2 | ✅ | `kiriman.ts periksaButir`; "Dibuka" setelah `res.ok` | |
| P1.3 | ✅ | `tolakTesMati` di 5 titik; `sadarLowongan` | |
| P1.4 | ✅ | `tahap.ts:409 memakaiPrescreening`, `:422 templatePrescreeningKurang`, lencana `LamaranList.tsx:3446` | lowongan WA tanpa form & tanpa template tetap "tanpa prescreening" (sah); menulis template kemudian memindahkan kandidat Lolos CV yang belum dikirim |
| P1.5 | ✅ | tombol dibuang; `lamaran-aksi.ts:220-228` | |
| P1.6 | ✅ | `JendelaKirim.tsx` `tahan`, `useTahanKeluar` | |
| P1.7 | ✅ | `recalculate` admin, `hitungUlangSatuHasil` | |
| P2.1 | ✅ | `jendela_dibuka` + RLS, `PeringatanDuaHrd` di 6 pop-up | |
| P2.2 | 🟡 | `linkBaruSejak` diisi Sesuaikan tes | RELINK di halaman sesi tidak mengisinya (temuan 2) |
| P2.3 | ✅ | `mailbox.ts:57-98` | |
| P2.4 | ✅ | satu pesan per penerima, nama lowongan, `ujian_saat_lolos` | |
| P2.5 | ✅ | `19690cc` | `CreateLinkPanel.tsx` tidak diimpor di mana pun (sengaja disimpan menurut komentar) |
| P2.6 | ✅ | `peta-dampak.md:88-106` | |
| P3.1 | ✅ | `submit/route.ts`, `bolehKirimAttempt` | |
| P3.2 | ✅ | `cfit.ts bolehAmbilGambarCfit` | |
| P3.3 | ✅ | profile, screening, video | |
| P4.1 | ⚠️ | 308 di `0a71739`, sesudah staging `0cebab1` | syarat urutan terpenuhi, tetapi syarat waktu "minimal seminggu tanpa perubahan alamat" (`prompt-pasca-launch.md:210`) dilanggar — alamat baru baru 2 hari. 308 disimpan peramban, jadi tujuannya kini tidak boleh berubah |
| P4.2 | 🟡 | `22bca88` | beberapa kalimat basi (lihat C1) |
| P4.3 | ✅ | `docs/perubahan-untuk-hrd-2026-10.md` | |

---

## 3. Hasil B (bentrok) dan C (tercatat)

### B1. Urutan

- Urutan sebenarnya: P1 (21 Okt 11:41–12:13) → staging & uji alur `0cebab1`/`93ca45e`
  (13:44–15:26) → P2 (15:52–16:24) → P3 (19:13–19:21) → P4 308 (22 Okt 07:49).
- **P4 sesudah H7b: terpenuhi.** H7b maju ke sebelum P2/P3, jadi P2/P3 baru teruji pada
  putaran uji alur 22 Okt 07.47 (28 lolos). Putaran itu jalan di working tree dua menit
  sebelum commit 308, ke server lokal.
- **Syarat waktu P4 tidak terpenuhi** (lihat P4.1).
- Beberapa push terjadi di jam kerja (21 Okt 12:25, 15:24, 16:47; 22 Okt 08:15, 08:43).

### B2. Keputusan bertabrakan — yang berlaku di kode

| Topik | Yang berlaku di kode |
|---|---|
| Lowongan mode WA tanpa template prescreening | **P1.4**: kalau form prescreening terpasang → tertahan di Lolos CV berlencana, pengiriman ditahan. Tanpa form & tanpa template → tanpa prescreening (Lolos CV dilewati). Revisi A tidak berlaku lagi |
| SoW | **`positions.sow_url` + `{{sow}}`**, hanya sah di `PRESCREENING_WA`, peringatan bila tidak cocok. Sisa lama: kotak di `PindahLolosCv` masih menyebut SoW pustaka (T2.8) dan pesan `kiriman/route.ts:328` "Prescreening/SoW-nya belum diputuskan" menyiratkan SoW syarat |
| Template prescreening umum | **Tidak ada** untuk WA (`cakupanTemplate`); template umum hanya untuk mode aplikasi |
| "24 jam" & "mohon tidak diteruskan" | **Peringatan**; yang tetap ditolak: `{{link}}` hilang, nama asli tes, `{{tenggat}}`, lama berlaku dalam hari/minggu/bulan |

### B3. Fitur ganda / dua sumber kebenaran

| Ganda | Keterangan |
|---|---|
| Dua jalan terbit link psikotes | `BUAT_LINK` lama (tanpa batas email & catatan) vs `kiriman` `KIRIM` — temuan 3 |
| Dua tabel template | `template_kiriman` vs `wa_templates` (H3.2) |
| Dua jendela kirim | `JendelaKirim` & `JendelaKeluar` (bagian bersama dipakai ulang) |
| Dua gaya kartu/tabel | `_ui/Panel.tsx` vs `KELAS_KARTU`/`KELAS_TABEL` |
| Dua sumber gambar CFIT (sementara) | bucket + berkas repo sebagai cadangan sampai Deploy 2 |
| Dua route gambar CFIT HRD | `/api/hrd/cfit/gambar/[nomor]` & `/api/hrd/psikotes/cfit/gambar/[id]`, satu pembaca |
| Video, norma, departemen, tautan SoW, saklar aktif tes | **satu sumber** — tidak ganda |

### B4. Sambungan antar-fitur (peta dampak)

Baris "selesai" yang dicek ulang — P1 `/u`, P3, P7, P9, P10–P12, dua HRD, tarik email,
S1/S2/S3/S5, I1/I2/I3/I9/I10/I12/I13 — **penjaganya masih ada**. Nomor baris di peta sudah
bergeser (mis. `bolehKirimPsikotes` kini `tahap.ts:716`, P7 di `:409`), dan I12 sekarang
dijaga di `screening-link.ts:482,555`, bukan di route. P17 dan I4 benar masih terbuka.

**Sambungan baru, belum tercatat di peta-dampak:**

| Kode | Sambungan | Akibat |
|---|---|---|
| N1 | RELINK di halaman sesi → link lama mati tanpa `link_baru_sejak` | kandidat memegang link mati, baris tampak "menunggu" (temuan 2) |
| N2 | Izin "terima hasil" per bagian diubah → tautan `/u/` lama tetap memakai `bagian` beku | user tetap membaca bagian yang izinnya sudah dicabut (temuan 8) |
| N3 | Gabungkan lowongan → `PositionUser` asal ikut terhapus (cascade), atau gagal mentah karena `ResultLink` `Restrict` | user peminta hilang / gabung gagal tanpa pesan (temuan 1) |
| N4 | Preview + `MAIL_UJI_KIRIM_LANGSUNG` → surat ke alamat apa pun yang diketik di staging | orang sungguhan menerima surat staging (temuan 4) |
| N5 | `catatKeputusanWa` tanpa transaksi | dua HRD bersamaan → dua baris keputusan prescreening WA |

### B5. Aturan lintas-tahap X1–X12

Lihat tabel X di bagian 2: semua ✅ kecuali X3 (🟡, satu kalimat galat di runner CFIT) dan
X12 (❓, checksum).

### B6. Pemeriksa otomatis

| Pemeriksa | Hasil |
|---|---|
| `npm run typecheck`, `npm run build` | lolos |
| 20 `cek:*` tanpa database | semua lolos, 0 gagal (mis. `cek:tahap` 270, `cek:screening` 232, `cek:undangan` 112) |
| 6 `verify:*` | semua lolos (`verify:kraepelin-grid` 220, `verify:cfit` 160) |
| `cek:mail` | **sengaja tidak dijalankan** (mengirim surat) |
| `npx prisma migrate status` (produksi) | 47 migrasi, "Database schema is up to date" |
| `npm run cek:rls` (produksi) | BERES |
| `npm run cek:konsistensi` (produksi) | BERES; percobaan pertama gagal sambungan ke pooler, diulang dengan `KONSISTENSI_ULANG_SAMBUNGAN=1` |

### C1. Dokumen vs kode

Keputusan terakhir bagian 0 **tercermin benar** di keputusan-alur, peta-dampak, dan
CLAUDE.md, kecuali kalimat berikut:

| Tempat | Kalimat | Kenyataan |
|---|---|---|
| `keputusan-alur:200-203` | lowongan tanpa template sendiri memakai template umum | prescreening WA per lowongan saja; psikotes & penolakan umum saja |
| `keputusan-alur:234` | template penolakan per tahap | satu template umum (per tahap belum dibangun) |
| `keputusan-alur:316-317` | baris terkunci bergembok | hanya `{{link}}` yang bergembok |
| `keputusan-alur:380` | "memindahkan template WA interview" | layarnya pindah, datanya tetap di `wa_templates` |
| `keputusan-alur:546` | surat staging ditahan/dialihkan | ada mode kirim langsung |
| `CLAUDE.md:5019-5020` | kalimat pembuka "membatalkan `{{sow}}`" | dikoreksi kotak di bawahnya, tapi kalimatnya menyesatkan |
| `docs/mockup/halaman-penunjang/README.md:28` | TP-Prescreening "umum + per lowongan" | tanpa umum |
| `README.md:850, 855-856` | tarik email & uji ujung-ke-ujung "belum dikerjakan" | keduanya sudah berjalan |
| `docs/README.md:3, 24` | "satu tingkat, tanpa subfolder", "empat di atas" | ada `mockup/`, `rencana/`; tabel 10 baris |
| `CLAUDE.md` "Dokumen lain" | "keempat dokumen", "H7b–H7d" | tanpa H7e, `docs/rencana/`, `perubahan-untuk-hrd` |
| `docs/peta-dampak.md:4` | cabang `h7a-laporan` | sudah tidak ada |
| `keputusan-alur:331` | `prompt-halaman-penunjang.md` tanpa folder | sekarang di `docs/rencana/` |
| CLAUDE.md H2–H6, keputusan-alur | bertanggal 23–27 Okt | di-commit 20–21 Okt |
| `docs/STATUS.md`, `TODO.md`, `uji-manual.md`, `cara-penggunaan.md` | menu lama, sebelum H1 | basi |

**Fitur di kode yang tidak tercatat di CLAUDE.md** (hanya di peta-dampak atau tidak di
mana pun): pencabutan `/u/` lewat `revokedAt`/`nonaktifkanUserPeminta` (P1.1), penahan
jendela kirim (P1.6), `periksaButir` & `sidik_link` (P1.2), skrip penghapus `reset:data`
dan `reset:lamaran`, dan larangan `db:migrate` ke produksi. Migrasi
`20261030120000_cabut_tautan_user_nonaktif`, `20261030130000_sidik_link_kiriman`, dan
`20261031120000_dua_hrd_link_baru` hanya disebut di peta-dampak.

> **Dibereskan 22 Oktober 2026 (F3, dokumen saja).** Seluruh baris tabel C1
> dibetulkan di berkas tujuannya, dan fitur di atas dicatat di CLAUDE.md
> ("Penjaga H7b & tiga migrasi 30–31 Oktober"; larangan `db:migrate`, nama
> migrasi, dan pengaman `reset:*` sudah dicatat F1). `STATUS.md` dan
> `cara-penggunaan.md` diberi potret/banner keadaan sekarang; `TODO.md` ditandai
> usang; `uji-manual.md` diperbarui sebagian. Tabel di atas dibiarkan sebagai
> potret `0a49831`.

### C2. Migrasi

- `migrate status` produksi: **47/47 terpasang**, tidak ada yang tertunda atau gagal.
- **Checksum belum dicocokkan.** Membaca `_prisma_migrations` di luar tiga pemeriksa yang
  diizinkan untuk audit ini. Usulan pemeriksaan baca-saja:
  `SELECT migration_name, checksum, finished_at, applied_steps_count FROM _prisma_migrations ORDER BY migration_name;`,
  bandingkan dengan sha256 berkas versi LF **dan** CRLF.
- Di index git semua berkas migrasi LF. Di working tree laptop sebagian CRLF
  (`20261020120000_prescreening_sow`, `20261031120000_dua_hrd_link_baru`, dan 5 migrasi
  Agustus). Checksum yang tercatat bergantung pada mesin yang menjalankan `db:deploy`.
- Penanda "dipasang manual" (`applied_steps_count = 0` / `migrate resolve`) belum bisa
  dibaca tanpa kueri di atas. CLAUDE.md menyebut `docs/darurat-rls.sql` dijalankan di SQL
  Editor lebih dulu, lalu migrasi RLS yang idempoten lewat `db:deploy` biasa.

### C3. Mockup, rencana, aturan sementara

- `docs/mockup/progress-rekrutmen/` (12 berkas) dan `docs/mockup/halaman-penunjang/`
  (10 berkas) ada.
- `docs/rencana/` (5 berkas) ada sejak `0a49831`, tetapi belum dirujuk di `docs/README.md`
  maupun CLAUDE.md.
- Aturan sementara HRD 1–8 tercatat di `docs/peta-dampak.md:88-106` beserta pencabutnya.

### C4. Berkas yang hanya ada di laptop

Tidak ada berkas penting. Yang tidak dilacak git hanya `.env`, `.env.staging` (benar
begitu), `uji/hasil/` (laporan uji turunan), dan cache build.

---

## 4. Aturan sementara HRD 1–8 — siap diteruskan

Syarat pencabutannya — migrasi H7b/H7c terpasang di produksi — **sudah terpenuhi**
(`migrate status` 47/47, `cek:rls` dan `cek:konsistensi` BERES, 22 Okt 2026).

> **Untuk Tim HRD — aturan sementara sejak 21 Oktober yang sudah boleh dilepas:**
>
> 1. **Kirim WhatsApp tidak perlu lagi satu per satu dengan muat ulang halaman.** Antrean
>    dibaca ulang dari server, dan aplikasi menolak membuka pesan untuk kandidat yang
>    keadaannya sudah berubah. Kalau muncul tulisan "JANGAN tekan Kirim", ikuti tulisan itu.
> 2. **Jendela kirim boleh dibiarkan bekerja.** Jendela tidak akan tertutup di tengah
>    pengiriman, dan yang belum terkirim akan disebutkan.
> 3. **Template prescreening tidak wajib dibuat sebelum meloloskan kandidat.** Kalau
>    lowongan sudah memasang soal prescreening tapi templatenya belum ada, kandidat
>    tetap menunggu di Lolos CV dengan lencana "template prescreening belum ada". Catatan:
>    lowongan mode WhatsApp yang belum memasang soal **dan** belum punya template dianggap
>    tanpa prescreening — kandidatnya langsung ke Psikotes.
> 4. **Mematikan tes boleh lagi.** Aplikasi meminta penegasan kalau tes itu dipakai
>    lowongan yang masih dibuka, dan link yang memuat tes mati ditolak dengan pesan jelas.
> 5. **Tombol "Buat link tes" di tab Cadangan sudah dibuang.**
> 6. **Menonaktifkan user peminta boleh lagi.** Tautan hasil miliknya langsung dicabut.
>    Catatan: kalau Anda hanya **mencabut centang** "terima psikotes/ujian" tanpa
>    menonaktifkan, tautan yang sudah terkirim **masih** menampilkan bagian itu.
>    Nonaktifkan user-nya kalau aksesnya harus berhenti.
> 7. **"Hitung ulang" di halaman hasil sekarang hanya untuk admin**, dengan pilihan versi
>    norma dan alasan wajib.
> 8. **Setelah "Sesuaikan tes", lencana merah "link baru belum dikirim" akan mengingatkan.**
>    **Tetap berlaku:** setelah menekan **"Terbitkan link baru"** di halaman sesi, kirim
>    link barunya sendiri — untuk tombol itu belum ada lencana pengingat.

Tambahan sementara yang diusulkan sampai temuan 1 diperbaiki: **jangan memakai
"Gabungkan lowongan"** pada lowongan yang punya user peminta.

---

## 5. Uji manual untuk butir ❓

Semua uji di **Preview staging** (lencana STAGING terlihat), dengan akun `uji.*@contoh.test`.
Kandidat dan user uji diberi nama berawalan "UJI —", dan alamat email/WA milik HRD sendiri.
Kandidat sungguhan tidak disentuh.

| Butir | Langkah |
|---|---|
| H7b.1 | Vercel → Settings → Environment Variables, lingkungan **Preview**: pastikan `DATABASE_URL`/`DIRECT_URL` ber-ref staging, `APP_LINGKUNGAN=staging`, dan `MAIL_UJI_KIRIM_LANGSUNG` berisi nilai yang memang dikehendaki. Buka Preview, pastikan lencana STAGING ada |
| X12 / C2 | Admin menjalankan kueri `SELECT` di bagian C2 di SQL Editor Supabase produksi (baca saja), lalu menyerahkan hasilnya untuk dicocokkan |
| T1.3, T1.5, T6.B, H2.9, H3.5, H4.4 | Buka tiap halaman HRD di lebar 1440 px dan di ponsel: bilah atas satu baris, tidak ada judul ganda, modal berkepala & berkaki, pratinjau template terisi "Kandidat Contoh" |
| H6.3 | Psikotes → Tes → Bank soal CFIT (admin): tombol "+ Versi baru bank soal" mati beserta alasannya; putuskan apakah teks penjelasan untuk "tambah/ubah soal" sudah cukup |
| N1 | Kandidat "UJI — Relink": kirim link psikotes, buka halaman sesi, tekan "Terbitkan link baru", kembali ke tab Psikotes — perhatikan bahwa tidak ada lencana merah (memastikan temuan 2) |
| N2 | Lowongan contoh: kirim hasil psikotes ke user "UJI — User" (email HRD sendiri), lalu cabut centang "terima psikotes", buka tautan `/u/` — bagian psikotes masih tampil |
| H6.4 | Admin menjalankan `npm run periksa:gambar-cfit` (baca saja) ke produksi, lalu buka Simulasi "sama persis" CFIT dan pastikan 50 gambar tampil — ini syarat Deploy 2 |

---

## 6. Usulan perbaikan (tidak dikerjakan)

### (A) Harus segera

| Butir | Usulan | Prasyarat |
|---|---|---|
| Temuan 1 (N3) | `gabungPosisi` memindahkan `PositionUser` ke lowongan tujuan (atau menolak dengan pesan jelas bila ada tautan hasil); sementara itu umumkan larangan memakai Gabungkan | — |
| Temuan 2 (N1, P2.2) | `reissueSessionLink` mengisi `linkBaruSejak` di transaksi yang sama, seperti Sesuaikan tes | — |
| Temuan 3 (T3.5) | Buang aksi `BUAT_LINK` (tidak ada pemanggil di layar), atau samakan dengan `kiriman`: batas email, `catatKiriman`, tolak `testCodes` | pastikan formulir Input lamaran tidak memakainya |
| Temuan 5 (X12) | Tetapkan nama migrasi berikutnya ≥ `20261101…` (catat di CLAUDE.md); jalankan kueri checksum C2 | izin baca `_prisma_migrations` |
| Temuan 10 | Pasang pengaman produksi (atau buang) pada `reset:data` & `reset:lamaran`; catat di CLAUDE.md | — |

### (B) Minggu ini

| Butir | Usulan | Prasyarat |
|---|---|---|
| Temuan 6 (RB.7, N5) | `update … where updatedAt = diubahPada` (P17) dan transaksi + syarat baris terbuka di `catatKeputusanWa` | — |
| Temuan 8 (N2) | Mencabut izin bagian memperbarui `result_links.bagian` (atau menyebut di layar bahwa tautan lama tidak ikut berubah) | keputusan HRD |
| Temuan 4 (H7b.2, N4) | Keputusan tertulis: daftar tujuan yang diizinkan untuk mode kirim langsung, atau terima tanpa daftar; perbarui rencana & 9b:546 | keputusan HRD |
| Temuan 7 (P2, P6) | Putuskan perilaku yang benar, lalu ganti harapan uji alurnya bersama perbaikan | keputusan HRD |
| T2.8 | Kotak "Yang terjadi setelah disimpan" menyebut mode & `sow_url`; betulkan kalimat `kiriman/route.ts:328` | — |
| H3.2, H5.6 | Keputusan: cabut butir (catat sebagai penyimpangan sah) atau kerjakan | keputusan HRD |
| C1 | Perbarui kalimat dokumen yang basi (tabel C1), rujuk `docs/rencana/` dari `docs/README.md` & CLAUDE.md, beri catatan pemetaan nama tahap (daftar audit ↔ repo) | — |

### (C) Bisa menunggu

| Butir | Usulan | Prasyarat |
|---|---|---|
| H6.4 | Deploy 2: buang cadangan disk & lima baris tracing CFIT | `periksa:gambar-cfit` bersih + uji Simulasi |
| X3 | Ganti kalimat galat `CfitRunner.tsx:476` dengan kalimat umum | — |
| T1.4, T6.C | `_ui/Panel.tsx` membaca `KELAS_KARTU`/`KELAS_TABEL`; tabel halaman hasil memakai `KELAS_TABEL` | — |
| H7b.4 | Skenario uji alur untuk peringatan dua HRD | staging |
| P2.5 | Putuskan nasib `CreateLinkPanel.tsx`; pindahkan komponen dari folder alamat lama | — |
| Dokumen basi | `STATUS.md`, `TODO.md`, `uji-manual.md`, `cara-penggunaan.md`, README "Belum dikerjakan" | — |
