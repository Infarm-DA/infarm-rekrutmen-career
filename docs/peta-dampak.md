# Peta dampak — Tahap H7 (H7a laporan 21 Oktober 2026; diperbarui sampai sesi akhir, 24 Oktober 2026)

> **Keputusan HRD 30 Oktober 2026 (9g, 9h) — BELUM dibangun.** Seluruh tabel di bawah
> masih menggambarkan kode sekarang. Dampak yang direncanakan (kode, gerbang server,
> `cek:konsistensi`, uji otomatis, data lama) ada di bagian **"Keputusan 30 Oktober
> 2026 — dampak yang direncanakan"** di ujung berkas; baris yang akan berubah diberi
> tanda **berlaku setelah dibangun**.

> **Sesi akhir (24 Oktober 2026, branch `ui-akhir`) — DITUTUP:** G1–G5 (gerbang tahap, §8b),
> I14 (kiriman ulang jawaban Kraepelin yang sama tidak memajukan `answeredAt`), P15
> (penegasan pemetaan lowongan yang memindahkan Lolos CV tanpa jejak), M3b (cetak
> gabungan memakai `ProfilHasil`), M1-a (kelompok berulang) dan M1-b (nomor
> WhatsApp isian baku formulir data diri). Rinciannya di "Sesi akhir" di bawah dan
> di CLAUDE.md. Baris kelimanya dibuang dari tabel "MASIH terbuka".

> **Keadaan sekarang (22 Oktober 2026).** Berangkat sebagai laporan temuan H7a
> (sehari sebelum launch, tanpa database; laporannya kini di `main`). H7b, H7c,
> H7d, H7e, F1, dan F2 menutup sebagian besarnya; barisnya bertanda **selesai (H7x)** di
> bawah. Seluruh aturan sementara HRD (1–8) sudah dicabut.
>
> **Yang MASIH terbuka** — semuanya tercatat di tabelnya masing-masing:
>
> | Kode | Ringkas | Berat |
> |---|---|---|
> | **P4** | User nonaktif yang emailnya sudah jadi tamu interview tetap menerima ubah jadwal | rendah — `cek:konsistensi` §6 |
> | **P5** | Tes teknis dilepas → kandidat di Tes teknis tanpa tautan pindah ke Interview | sesuai aturan "tahap tak dipakai dilewati" |
> | **P8** | Email baru untuk lowongan yang ditutup tetap terpetakan ke lowongan itu | belum diputuskan HRD |
> | **P16** | Input lamaran: pemeriksa layar tanpa nama tes dari database | kosmetik (server menjaga) |
> | **I4–I7** | menu Pengguna dari JWT · 401 bukan 403 · tindakan hapus pengaturan untuk semua HRD (kebijakan) · simulasi HRD lain bisa CANCEL/RELINK | rendah / kebijakan |
> | **S4, S6 (panel ujian), S7, S8, S9** | penyegaran Progress rekrutmen | rendah–sedang |
>
> P2, P6, P17, N2, N4, N5 ditutup F2 (22 Oktober 2026) — lihat blok F2 di bawah.
>
> Semua klaim di sini dibaca dari KODE, dengan `berkas:baris` pada saat
> penulisan; nomor baris akan bergeser.

> **H7b (21 Oktober 2026) — tujuh temuan berisiko DITUTUP:** P1 (tautan `/u/`
> user nonaktif), S1·S1b·S2·S3 + I3 (antrean WhatsApp), P3·P13·P14 (tes
> dimatikan), P7 (mode WA tanpa template), P9 (tombol lama di Cadangan), S5
> (jendela kirim ditutup di tengah), I1 (hitung ulang per hasil). Barisnya
> bertanda **selesai (H7b)** di bawah. Dua migrasi baru, keduanya hanya
> menambah — `20261030120000_cabut_tautan_user_nonaktif` (isi `revoked_at`)
> dan `20261030130000_sidik_link_kiriman` (kolom nullable) — **`npm run
> db:deploy` SEBELUM deploy**, lalu `cek:rls` dan `cek:konsistensi`. Aturan
> sementara HRD di tabel "Berisiko untuk launch" di bawah boleh dicabut
> setelah deploy itu. Sisa pada saat itu (P2, P4–P6, P8, P10–P12, P15, P16,
> I2, I4–I9, S4, S6–S9) — sebagian ditutup H7c/H7d; daftar terkini di kepala.

> **H7c (21 Oktober 2026) — lima butir ditutup:** peringatan dua HRD di
> pop-up tindakan (butir 3 rencana H7), lencana "link baru belum dikirim"
> (mencabut aturan sementara 8), pesan gagal tarik email tanpa keterangan kata
> sandi, **P10 · P11 · P12** (alur interview), dan bersih-bersih (butir 7).
> Satu migrasi, hanya menambah — `20261031120000_dua_hrd_link_baru` (tabel
> `jendela_dibuka` ber-RLS + dua kolom nullable di `test_sessions`) —
> **`npm run db:deploy` SEBELUM deploy**, lalu `cek:rls` dan `cek:konsistensi`.
> Barisnya bertanda **selesai (H7c)**. Seluruh aturan sementara HRD (1–8) kini
> tercabut — lihat "Aturan sementara HRD" di bawah.

> **H7d (21 Oktober 2026) — jalur kandidat & simulasi ditutup:** **I2**
> (submit menjaga aturan tombol kirim tiap tes), **I9** (gambar CFIT hanya
> bagian yang berjalan), **I10** (data diri satu transaksi), **I11** (jawaban
> CFIT tanpa bagian / soal nonaktif ditolak), **I12** (tautan screening
> kedaluwarsa di tengah penulisan), **I13** (simulasi terhapus 24 jam setelah
> terakhir dipakai). Tanpa migrasi. Barisnya bertanda **selesai (H7d)**.

> **H7e (22 Oktober 2026) — alamat lama permanen & dokumen diselaraskan:**
> `/hrd/lowongan`, `/hrd/screening`, `/hrd/tes`, `/hrd/simulasi` dialihkan
> **308** (sebelumnya 307 sementara); `?tab=` lama kalah dari tab tujuan, query
> lain terbawa. Dikunci `uji/alur/06-alamat.spec.ts`. Tidak ada tautan di
> aplikasi maupun naskah surat yang menunjuk alamat lama. Tanpa migrasi.

> **F1 (22 Oktober 2026) — temuan audit `docs/audit-rencana-2026-10-22.md`:**
>
> | Temuan | Keadaan | Yang dijaga sekarang |
> |---|---|---|
> | **1 / N3** gabung lowongan | **selesai (F1)** | `gabungPosisi()` satu transaksi memindahkan user peminta (alamat sama digabung, izin diambil yang paling luas), tautan hasilnya, baris prescreening (`SetNull` dulu), dan template per lowongan (tujuan menang). Bentrok tautan sesi yang sama = DITOLAK beserta namanya. Aturannya `gabung-lowongan.ts` (murni, `cek:lowongan`); pratinjau `PRATINJAU_GABUNG` sebelum tombol. Aturan sementara "jangan Gabungkan" dicabut |
> | **2 / N1** RELINK di halaman sesi | **selesai (F1)** | `reissueSessionLink()` mengisi `linkBaruSejak` di perintah tulis token yang sama, bersyarat `tokenId` lama; halaman sesi membuka jendela kirim `ulang` (email / antrean WA). `cek:sesi` mengunci kedua penerbit link baru. Aturan sementara "kirim sendiri" dicabut |
> | **3** `BUAT_LINK` | **selesai (F1)** | aksinya dibuang; `terbitkanLinkTes()` tanpa `testCodes` (paket selalu dari lowongan); helper uji `buatLinkTes` lewat `kiriman` KIRIM → TAUTAN_WA |
> | **5 / X12** migrasi | **selesai (F1)** | aturan nama migrasi di CLAUDE.md; `.gitattributes` `prisma/migrations/** eol=lf`; `npm run cek:checksum-migrasi` (baca saja). Staging 22 Okt: 47/47 cocok (40 LF, 7 CRLF). Produksi: menunggu persetujuan |
> | **9** pesan kata sandi | **diperiksa, tidak ada sisa** | `mail_sync_state.last_error` produksi kosong (satu baris, penarikan terakhir 21 Okt 10.50 WIB — sebelum jendela 15.24–16.47); staging kosong. Log Vercel jendela itu di luar database — periksa sendiri |
> | **10** skrip penghapus | **selesai (F1)** | `reset:data` & `reset:lamaran` mengimpor `_staging-env` PERTAMA (tidak bisa menyentuh produksi) + penegasan ketik `staging`/ref. `reset:kandidat`, `sisakan:kandidat`, `reset:jenis-form`, `rapikan:tanggal` BELUM dijaga |
>
> **Pekerjaan terpisah, belum dikerjakan:** `seed:staging --hanya-psikotes` (hanya tes, norma, bank soal CFIT, video — tanpa lowongan, template, user peminta, kandidat), dan `uji:alur` yang berjalan di atas data staging yang ada tanpa mengosongkannya, lalu membersihkan sendiri data "Uji …" yang dibuatnya. Sampai itu ada, spek uji:alur F1 ditulis tetapi TIDAK dijalankan.

> **F2 (22 Oktober 2026) — keputusan HRD K1–K6 (`docs/keputusan-alur-ui-2026-10.md` bagian 9c), audit bagian 6(B). Tanpa migrasi.**
>
> | Temuan | Keadaan | Yang dijaga sekarang |
> |---|---|---|
> | **6 / P17** Rincian lowongan | **selesai (F2)** | `diubahPada` WAJIB untuk RINCI/PAKET/SCREENING (400 tanpa itu); `klaimLowongan()` = `updateMany where { id, updatedAt }` tepat sebelum menulis (RINCI: penulisannya sendiri bersyarat), 0 baris → 409. Respons membawa `diubahPada` baru; layar memakainya untuk langkah berikutnya. AKTIF/GABUNG/USER_* tetap tanpa penjaga |
> | **6 / N5** Catat keputusan WA | **selesai (F2)** | `catatKeputusanWa()` satu transaksi, baris `applications` dikunci `FOR UPDATE`; keputusan prescreening terbaru yang sudah terisi → 409 sebelum surat penolakan berangkat. `catatWaDibuka()` memakai kunci yang sama. "Batalkan cadangan" tetap bisa (ia mengosongkan keputusan lebih dulu) |
> | **8 / N2** izin "Terima …" | **selesai (F2)** | `aturUserPeminta()` (`hasil-link.ts`): mencabut centang menyempitkan semua tautan `/u/` orang itu yang belum dicabut, satu transaksi + `review_logs`; `sempitkanIzin()` (murni, `cek:hasil-user`) mewujudkan tautan lama dulu, sisa kosong = tautan dicabut. Mencentang kembali TIDAK melebarkan. Penegasan inline menyebut angkanya |
> | **4 / N4** kirim langsung staging | **selesai (F2)** | `tujuanUjiDiizinkan()` (`lingkungan.ts`): domain `infarm.co.id`, `contoh.test` (persis) + `MAIL_UJI_IZIN_TUJUAN`. `alihkanSurat()` membuang tujuan di luar daftar; `to` tanpa tujuan sah → `TAHAN_TUJUAN` (tidak ada sambungan; tercatat tidak terkirim beserta alasannya). Peserta kalender ikut disaring. `cek:lingkungan` |
> | **7 / P2** WA → `/s/` | **selesai (F2)** | `modePrescreeningKandidat()` (`tahap.ts`): jejak menang atas mode lowongan. `halanganKirimAplikasi()` menolak `/s/` untuk kandidat berjejak WA (SIAPKAN & KIRIM); layar membaca mode kandidat |
> | **7 / P6** prescreening dilepas | **selesai (F2)** | `bolehKirimPsikotes()`: jejak prescreening yang belum "Lanjut" menutup gerbang walau `paket.prescreening = false`. Tab & gerbang sepakat (`cek:tahap`). `cek:konsistensi` §4 bisa menyebut kandidat lama yang terlanjur lolos lewat P6 — data lama, tidak dipindahkan |
> | **H3.2** template interview | **selesai (F2, K4)** | `periksaTemplate()` memanggil `periksaTemplateKiriman()` jenis `UNDANGAN_INTERVIEW` — nama asli tes ditolak. Tabel `wa_templates` tetap (penyatuan ditunda — penyimpangan sah) |
> | **H5.6** CSV norma | **selesai (F2, K5)** | route `getApiAdminUser` (403); kolom Unduh hanya untuk admin |
> | **T2.8** kotak PindahLolosCv | **selesai (F2)** | mode WA menyebut template & tautan SoW, bukan SoW pustaka; pesan gerbang psikotes tidak menyebut SoW |
>
> Uji alur: skenario baru di `05-izin` (simpanan Rincian berbarengan, keputusan WA berbarengan, peringatan dua HRD, unduh CSV norma) dan `03-perubahan` (K1); P2/P6 tidak lagi `temuanDiketahui`. **Belum dijalankan** — user menjalankannya sendiri di localhost.

> **Uji F1/F2 di dev:staging (22 Oktober 2026) — tiga temuan, ditutup:**
>
> | Temuan | Keadaan | Yang dijaga sekarang |
> |---|---|---|
> | **T1** jendela Tidak lolos tertutup pop-up Catat keputusan WA (sudah ada di Production sejak 20 Okt) | **selesai** | urutan JSX di `LamaranList.tsx` (pop-up asal sebelum jendela kedua); `uji/f1f2` 3c menekan tombolnya lewat layar & memeriksa Esc |
> | **T2** SMTP habis waktu (staging 4/8 surat; produksi belum ada data sejak 22 Okt) | **selesai** | `BATAS_SMTP` dinaikkan, `kirimLewatSmtp()` mengulang SEKALI hanya sebelum DATA (`bolehUlangSmtp()`, `cek:surat`; diuji server SMTP palsu), `maxDuration = 60` di route pengirim surat |
> | **T3** keterangan lencana STAGING salah | **selesai** | `keteranganLencanaUji()` (`cek:lingkungan`); `uji/f1f2` 11 |
>
> Spek `uji/f1f2/` (14 skenario, ke `dev:staging` :3200, data "UJI-OTOMATIS —",
> pengaman snapshot psikotes & data user) dan pembersihnya `uji/f1f2/bersihkan.ts`.

> **Dikunci `npm run uji:alur` (staging, 21 Oktober 2026)** — baris berikut
> sekarang diuji ke database sungguhan, bukan cuma dibaca dari kode (skenario
> di `uji/alur/`): §1 pemetaan → tab untuk lowongan A–G; gerbang psikotes tanpa
> "Lanjut" (mode WA & aplikasi); §2 prescreening dilepas sesudah "Lanjut",
> mode aplikasi→WA saat memegang `/s/`; §3 paket diubah sesudah link, Sesuaikan
> tes (link lama mati, tes yang disentuh menahan); §4 lowongan ditutup; P3 tes
> dimatikan; P7 mode WA bersoal tanpa template; §7 norma baru + hitung ulang
> rentang dengan/tanpa memperbarui hasil terkirim; audit izin (aksi admin via
> API); peringatan dua HRD (`diubahPada`). **P2, P6** dikunci pada
> perilaku sekarang dan dilaporkan "TEMUAN DIKETAHUI" — ujinya gagal begitu
> perilakunya berubah, jadi harapannya diganti bersama perbaikannya. P10
> dikunci sebagai perilaku yang BENAR sejak H7c, dan **lolos di staging
> 22 Oktober 2026** (putaran H7e: 30 skenario — 28 lolos, 2 temuan diketahui
> P2·P6, 0 gagal; `cek:konsistensi` staging BERES; termasuk skenario 11 alamat
> lama → 308).

> **P17 — selesai (F2, 22 Oktober 2026)**, lihat blok F2. Catatan aslinya:
> **(ditemukan uji alur ke staging 21 Oktober 2026) — penjaga dua
> HRD tidak atomik.** `api/hrd/lowongan/[id]/route.ts`
> membandingkan `diubahPada` dengan `positions.updated_at` lalu MENULIS
> terpisah; `update` tidak bersyarat `updatedAt`. Dua simpanan yang tiba
> hampir bersamaan sama-sama membaca waktu yang sama, sama-sama lolos, dan
> yang terakhir menimpa tanpa peringatan. Yang dijaga hanya kasus berurutan
> (halaman basi) — dan itu yang dikunci skenario 9. Jendela celahnya = lama
> satu permintaan: milidetik di Vercel, berdetik-detik dari laptop ke Supabase.
> Perbaikan yang wajar: `updateMany({ where: { id, updatedAt: diubahPada } })`
> dan 409 kalau `count === 0`. Tidak dikunci uji — hasilnya bergantung waktu.

## Aturan sementara HRD

Diberikan ke HRD saat launch (21–22 Oktober 2026) sebagai pengganti penjaga
yang belum ada di kode. Disalin dari chat supaya tidak hanya tersimpan di sana.
"P1" = paket perbaikan pertama (H7b), "P2" = paket kedua (H7c).

| No | Aturan sementara | Dicabut oleh |
|---|---|---|
| 1 | Kirim WA satu per satu; kalau pakai antrean, F5 tiap selesai satu antrean, tunggu "Siapkan pesan" selesai, jangan tolak/sesuaikan tes selagi antrean terbuka | P1 butir 2 (H7b-2: S1·S1b·S2·S3·I3) |
| 2 | Jangan menutup jendela kirim selagi angka kemajuan berjalan | P1 butir 6 (H7b-6: S5) |
| 3 | Buat template prescreening dulu sebelum meloloskan kandidat ke lowongan mode WhatsApp | P1 butir 4 (H7b-4: P7) |
| 4 | Jangan mematikan tes yang dipakai paket lowongan | P1 butir 3 (H7b-3: P3·P13·P14) |
| 5 | Jangan memakai tombol "Buat link tes" di tab Cadangan | P1 butir 5 (H7b-5: P9) |
| 6 | Jangan menonaktifkan user peminta | P1 butir 1 (H7b-1: P1) |
| 7 | Jangan menekan "Hitung ulang" di halaman hasil tes | P1 butir 7 (H7b-7: I1) |
| 8 | Setelah Sesuaikan tes, selalu kirim link barunya saat itu juga | P2 butir 2 (H7c: lencana "link baru belum dikirim") |

Setiap aturan baru berlaku dicabut **setelah** migrasinya dipasang dan kodenya
ter-deploy — bukan saat commit.

## Ringkasan untuk keputusan launch

> **Arsip keputusan launch (21 Oktober 2026).** Kelima risiko di tabel
> "Berisiko untuk launch" sudah **selesai (H7b)**, dan penanganan tanpa kodenya
> tidak berlaku lagi. Yang masih terbuka: tabel di kepala dokumen ini.

**RLS (`docs/darurat-rls.sql`): aman** — aplikasi tidak memakai anon key
maupun Data API; Storage lewat service role dari server; Prisma masuk sebagai
`postgres` (pemilik tabel). Uji ulang sesudahnya: lihat bagian RLS di bawah.

**Dijalankan ke produksi 21 Oktober 2026 malam, sesudah Supabase pulih:**
`npm run cek:rls` BERES (peran `postgres`, BYPASSRLS, 0 tabel bukan miliknya,
bucket `soal-cfit` privat). `npm run cek:konsistensi` BERES — 0 temuan ✗; satu
informasi: lowongan "Staff - Posisi untuk TRIAL" dibuka tanpa departemen. Jadi
**P3 dan P7 tidak sedang terjadi di data**; keduanya tetap celah kode untuk
lowongan yang dibuat atau diubah sesudahnya.

**Berisiko untuk launch** — bisa terjadi di hari pertama dengan pemakaian
biasa, dan semuanya punya jalan keluar TANPA kode:

| Kode | Risiko | Penanganan tanpa kode untuk besok |
|---|---|---|
| **S1·S2·S3** — **selesai (H7b)** | Antrean WhatsApp: pesan dobel ke kandidat, atau pesan berisi link mati ke orang yang sudah ditolak | Setelah selesai satu antrean, **muat ulang halaman (F5)** sebelum mengirim lagi. Jangan menolak/menyesuaikan tes kandidat selagi antreannya masih terbuka. Tunggu "Siapkan pesan" selesai sebelum menekan tombol butir lain |
| **P7** — **selesai (H7b)** | Lowongan lama bermode WhatsApp (bawaan migrasi) tanpa template prescreening → kandidatnya **melompati prescreening** langsung ke Psikotes | Buka Rincian tiap lowongan yang dibuka: pastikan ada template, atau pilih "Lewat aplikasi". `cek:konsistensi` §4 mendaftarnya begitu database terjangkau |
| **P3·P13** — **selesai (H7b)** | Tes yang sedang dimatikan **dibuang diam-diam** dari link; layar Rincian keliru menyebut "akan ditolak" | Pastikan setiap tes di paket lowongan yang dibuka sedang AKTIF (Psikotes → Tes). `cek:konsistensi` §3 |
| **P9** — **selesai (H7b)** | "Buat link tes" di tab Cadangan melewati gerbang prescreening dan bisa menimpa lowongan kandidat | Jangan memakai tombol itu; pindahkan kandidat lewat alur biasa |
| **S5** — **selesai (H7b)** | Jendela kirim yang ditutup di tengah pengiriman memotong sisanya diam-diam | Jangan tutup jendela/Esc selagi angka kemajuan berjalan |

**Bisa menyusul** (jarang terjadi di hari pertama, atau dampaknya kecil) — *keadaan 21 Oktober; yang sudah ditutup sejak itu: P1, P10–P12, P14, I1–I3, I9–I13, S1b*:
P1 (tautan `/u/` user nonaktif tetap terbuka — **kebocoran**, prioritas pertama
setelah launch), P2, P4, P10, P11, P12 (pastikan tidak ada lowongan dengan > 20
user), P14, P15, P5, P6, P8, P16; I1–I9; S1b, S4, S6–S9.

Cara membaca: "Kalau X berubah → apa yang ikut terbaca/berubah → di mana
dijaga". **Dijaga** = ada fungsi server dan/atau `cek:*` yang menahannya;
**hanya layar** = tombol/peringatan di browser saja; **TIDAK dijaga** = tidak
ada apa pun, dan yang menemukannya orang.

Kode temuan (**P1**, **I2**, **S3**, …) dipakai di ringkasan akhir dan di
`cek:konsistensi`.

### 1. Pemetaan lowongan → tab, gerbang psikotes, jendela kirim, perjalanan pelamar

| Kalau X berubah | Yang ikut terbaca/berubah | Dijaga di | Status |
|---|---|---|---|
| Template `PRESCREENING_WA` ditulis/dihapus (mode WA) | `memakaiPrescreening()` `tahap.ts:389` → `paketTahapLowongan()` `screening-paket.ts:455` & `ringkasSemuaLowongan()` `:544` → tab baris tanpa jejak (Lolos CV ↔ Psikotes) | `tahapLamaran()`; "jejak menang atas pemetaan" `cek:tahap` | dijaga |
| Mode WA ↔ aplikasi | tab, `halanganKirimWa()`, `bolehCatatKeputusanWa()`, gerbang psikotes | `bolehKirimPsikotes()` `tahap.ts:683`, dipanggil `terbitkanLinkTes()` | dijaga untuk jejak yang ada — lihat **P2** |
| Form prescreening dipasang, mode tetap WA tanpa template | ~~kandidat baru langsung ke Psikotes~~ → **selesai (H7b)**: `memakaiPrescreening()` = form ATAU template; kandidat tertahan di Lolos CV berlencana "template prescreening belum ada" (tautan ke Template pesan); gerbang psikotes tertutup tanpa "Lanjut" | `tahap.ts` (`cek:tahap`), `bolehKirimPsikotes()` | **selesai** (**P7**) — `cek:konsistensi` §4: lowongannya 'info', kandidat yang terlanjur melompat 'salah' |
| Tautan SoW diubah | `{{sow}}` dibaca LIVE (`bahanPesanWa()` → `pesanWaUntuk()`); peringatan di jendela kirim & Rincian | server, saat pesan disusun | dijaga (peringatan, tidak menahan — disengaja) |
| Naskah SoW pustaka (mode aplikasi) | hanya tautan `/s/` BARU; yang terbit dibekukan | `terbitkanTautan()` | dijaga |
| Paket psikotes | `PaketTahap.tes` → Psikotes dilewati/tidak; isi link BARU | lihat §3 | dijaga |
| Tes teknis dipasang/dilepas | `PaketTahap.ujian` → tab sesudah psikotes | `cek:tahap` | dijaga; dilepas saat kandidat sudah di Tes teknis tanpa tautan → ia pindah ke Interview tanpa keputusan (**P5**, sesuai aturan "tahap tak dipakai dilewati") |
| Form data diri | `paketScreening()` saat undangan interview; dibekukan saat terbit | — | dijaga |
| Kartu "Perjalanan pelamar" | `perjalananLowongan()` `tahap.ts:657` → `tujuanSetelahLolosCv()` → `tahapLamaran()` | `cek:tahap` (16 kombinasi) | dijaga |

### 2. Mode prescreening diganti / prescreening ditambah atau dilepas di tengah jalan

| Kalau X | Yang terjadi | Dijaga di | Status |
|---|---|---|---|
| Kandidat sudah dikirimi WA (baris `PRESCREENING_WA`), lowongan dipindah ke mode **aplikasi** | baris tetap `MENUNGGU_WA` (yang terbaru menang, `untukTab()` `hitung-tab.ts:327`). Tautan `/s/` DITOLAK — mode kandidat dibaca dari jejaknya | `modePrescreeningKandidat()`, `halanganKirimAplikasi()` | **selesai (F2)** (**P2**) |
| Sebaliknya: memegang `/s/`, lowongan dipindah ke WA | tetap mode aplikasi; "Catat keputusan" ditolak | `bolehCatatKeputusanWa()` | dijaga |
| Diputuskan LANJUT, lalu prescreening dilepas | gerbang tetap terbuka | `bolehKirimPsikotes()` | dijaga |
| Prescreening DILEPAS selagi kandidat menunggu jawaban WA | jejak menahan baris di Lolos CV DAN gerbang tetap tertutup sampai "Lanjut" dicatat (K3) | `bolehKirimPsikotes()` | **selesai (F2)** (**P6**) |
| Prescreening DITAMBAH sesudah link psikotes terbit | sesi menang → tetap di Psikotes tanpa keputusan prescreening | disengaja ("jejak menang") | dijaga; `cek:konsistensi` §2 melaporkannya sebagai informasi |

### 2a. Dokumen disimpan sebagai versi baru — penyunting halaman penuh (M1, 23 Oktober 2026)

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| "Simpan sebagai versi N+1" | versi lama nonaktif, versi baru terbit + berlaku; lowongan menunjuk AKAR, jadi pengiriman BERIKUTNYA (teks WA `{{pertanyaan}}`, tautan `/s/` baru) memakai versi baru; tautan yang sudah terbit tetap versi bekunya. Tab kandidat TIDAK berubah (`paketTahapLowongan()` membaca dokumen yang DIPASANG, terbit atau belum) → tidak ada riwayat tahap; dibuktikan uji M1 #4 | `simpanDokumen()` (satu transaksi, `FOR UPDATE` akar), `rapikanDraf`/`periksaFormTerbit` | dijaga |
| "Simpan draf" | baris draf keluarga (satu per keluarga) ditulis; tidak dikirim ke siapa pun | `simpanDokumen(terbitkan:false)` | dijaga |
| Dua HRD menyunting dokumen yang sama | yang menyimpan belakangan ditolak 409 "sudah diubah orang lain … muat ulang" (versi berlaku & waktu draf yang dilihat layar) | `KonflikDokumenError`, uji M1 #5 | dijaga |
| Kolom baru (petunjuk, tautan bahan, Bulan & tahun) di data lama | kosong = tidak ada; baris lama terbaca apa adanya; jalur penyimpan lama (`form/[id]` SIMPAN) tidak menghapus petunjuk kalau tidak menyebutnya | `cek:screening` (14 bentuk + aturan M1) | dijaga |
| Kunci pilihan ganda prescreening yang sudah ada | ikut tersalin ke versi baru (bukan dibuang penyunting) | `cek:screening` | dijaga |
| G3 / G4 (§8b) | M1 hanya menyentuh ISI dokumen, bukan route kirim prescreening maupun `screening/tautan` UJIAN — tidak makin buruk | — | tetap terbuka (P3) |

### 3. Paket tes diubah (aturan H2: link terbit tetap paket lama)

> **Berlaku setelah dibangun (9h butir 8, jawaban 3–5):** link terbit yang kandidatnya
> **belum mengisi data diri** ikut paket baru dengan link yang sama; sudah mengisi tapi
> belum mulai → link baru; mengerjakan/selesai → tidak diubah dan Sesuaikan tes tidak
> muncul. Peringatan Rincian lowongan menyebut jumlah per keadaan; penggantian versi
> dicatat di riwayat tahap; Tinjau hasil menampilkan label versi mapping.

| Kalau X | Yang terjadi | Dijaga di | Status |
|---|---|---|---|
| Paket berubah, link sudah terbit | attempt dibekukan saat `createTestSession()` | struktur data | dijaga |
| Peringatan "N link sudah terbit" sebelum simpan | `sesiBerjalanLowongan()` `lowongan-berjalan.ts` di Rincian | **hanya layar** — route `PAKET` tidak memintanya | hanya layar (disengaja: peringatan, bukan kunci) |
| "Sesuaikan tes" | link baru, tes yang disentuh tidak dibuang | `sesuaikanTesDenganLowongan()` `sessions.ts`, `rencanaSesuaikanTes()` `sesi-buka.ts` (`cek:sesi`), `updateMany where tokenId` + `sidik` | dijaga |
| Link baru sesudah "Sesuaikan tes" belum dikirim (jendela kirim ditutup) | ~~hanya kabar merah sesaat; sesudah muat ulang kandidat terbaca "menunggu" padahal memegang link mati (aturan sementara 8)~~ → **selesai (H7c)**: `test_sessions.link_baru_sejak` diisi di transaksi yang sama; keadaan `LINK_BARU_BELUM_DIKIRIM` (lencana merah, chip "Link baru belum dikirim", tombol utama "Kirim link baru"); dilepas `tandaiLinkBaruSampai()` hanya oleh email terkirim / WA dibuka bersidik link berlaku / kirim ulang undangan terkirim | `tahap.ts` (`cek:tahap`), `sessions.ts`, `kiriman.ts`, route `kiriman` & sesi | **selesai** |
| **Tes di paket sedang DIMATIKAN** saat link dibuat dari paket | `terbitkanLinkTes()` `lamaran-aksi.ts:283` membuang tes mati **diam-diam** (`paket.filter(t => t.aktif)`); link terbit tanpa tes itu. Input lamaran menyebutnya (`TambahManual.tsx:685`), kartu lowongan menyebut "ada yang dimatikan" (`LowonganManager.tsx:788`), **jendela "Kirim link tes" di Progress rekrutmen tidak** → **selesai (H7b)**: satu aturan `tolakTesMati()` (`lowongan.ts`, `cek:lowongan`) MENOLAK link (409, menyebut tes & lowongannya) di `terbitkanLinkTes()`, `lamaran/manual` (sebelum lamaran dibuat; layar Input lamaran menahan Simpan), `SIAPKAN` jendela kirim (kandidat jadi "dilewati" beserta kalimatnya), dan Sesuaikan tes; mematikan tes yang dipakai lowongan masih dibuka ditegaskan menyebut lowongannya (`SaklarTes`), server menolak tanpa `sadarLowongan` | server + layar | **selesai** (**P3**) — `cek:konsistensi` §3 |

### 4. Lowongan ditutup / jenjang atau posisi diganti

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| Lowongan ditutup | lencana `tandaLowonganTutup()`; prosesnya tidak terputus; penegasan di saklar kalau ada yang berjalan | `lowongan.ts` (`cek:lowongan`), `hitungBerjalanPerLowongan()` | dijaga |
| Lowongan ditutup → daftar PILIHAN (M1, 23 Okt 2026) | SATU penyaring `lowongan-pilihan.ts` (`lowonganDitutup` = `statusLowongan() === 'DITUTUP'`; "lewat tanggal tutup" TETAP ditawarkan, amber): tab Lowongan (bawaan tersembunyi, "N lowongan ditutup tidak ditampilkan · Tampilkan", kartu redup + amber "N kandidat masih berjalan"; angka tab = yang dibuka) · Gabungkan (tujuan) · kolom "Dipakai di" tab Dokumen & kotak amber penyunting (`susunPustakaDokumen()`) · Pindahkan ke Lolos CV (dua dropdown; usulan dari subjek tidak memilih lowongan ditutup) · Ubah data & posisi · Input lamaran → Ketik manual · Template pesan (prescreening WA, "Tampilkan" lewat `?ditutup=1`) · saringan posisi Progress rekrutmen (satu butir "Lowongan ditutup (N kandidat)", `?posisi=lowongan-ditutup`; `?posisi=<id ditutup>` tetap bekerja) · `/s/` (`KUERI_LOWONGAN_DIBUKA`). Yang sedang terpasang tetap muncul ("tetap"). Halaman Kandidat (M2b) tinggal memakai `opsiLowongan()`. TIDAK berubah: lencana di baris kandidat, Rincian lowongan ditutup tetap bisa dibuka, data/hasil/riwayat | `lowongan-pilihan.ts`, `cek:lowongan` (aturan murni + pemindaian tiap pemilih) | dijaga (M1) |
| Email baru untuk lowongan yang ditutup | `cocokkanPosisi()` tidak membaca `isActive`/tanggal → lamarannya tetap terpetakan ke lowongan tutup, masuk Inbox berlencana "lowongan ditutup" | — | **belum diputuskan** (**P8**) — tidak salah, tapi tidak ada keputusan tercatat |
| Jenjang/posisi diganti | `namaLowongan()` → `name`/`slug` dihitung ulang di `RINCI`; email bersubjek nama lama berhenti cocok; yang sudah terhubung lewat id aman; nama bertabrakan ditolak | route lowongan `RINCI`, `cek:lowongan` | dijaga (layar menyebut `namaLama`) |
| `{{posisi}}`, saringan `?posisi=` | `sebutanPosisi()` dibaca LIVE; saringan memakai id | — | dijaga |

### 5. Departemen & user peminta

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| Departemen dihapus padahal dipakai | ditolak | `onDelete: Restrict` (`schema.prisma`) + pesan di `departemen-store.ts` | dijaga (DB + server) |
| User peminta dinonaktifkan → tamu jadwal **pertama** & `InterviewLangsung` | hanya user aktif | route `…/jadwal`, `lamaran-aksi.ts:514` | dijaga |
| User nonaktif tapi emailnya sudah di `interviewGuests` sesi | ubah jadwal / kirim ulang tetap mengirim undangan & surat internal ke alamat itu (salinan, bukan rujukan) | — | **TIDAK dijaga** (**P4**) — `cek:konsistensi` §6 |
| User nonaktif → **tautan hasil `/u/` yang sudah dikirim** | ~~`/u/` tidak membaca `positionUser.isActive`, dan `revokedAt` tidak pernah diisi~~ → **selesai (H7b)**: `nonaktifkanUserPeminta()` (`hasil-link.ts`) mencabut seluruh tautannya dalam transaksi yang sama + `review_logs` per sesi; `/u/` menolak tautan dicabut **dan** user nonaktif dengan satu kalimat tanpa sebab; kirim ulang sesudah diaktifkan lagi menerbitkan **token baru** (URL lama tetap mati); "Surat belum terkirim" menolak tautan dicabut; penegasan "N tautan hasil milik … akan dicabut" di `UserLowongan.tsx`; migrasi `20261030120000_cabut_tautan_user_nonaktif` mencabut yang terlanjur | server + DB + layar | **selesai** (**P1**) — `cek:konsistensi` §6 kini 'salah' kalau masih ada |
| User nonaktif → penerima hasil bawaan (per kandidat & massal) | daftar dibaca `isActive: true`; pengiriman ditolak `hasil-link.ts:181` | server | dijaga |

### 6. Template, nama tes, tes nonaktif

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| Template diubah dari halaman Template pesan **atau** "perbarui template" di jendela kirim | satu penulis `simpanTemplate()` `kiriman.ts:106` → satu pemeriksa `periksaTemplateKiriman(…, { tautanSow, namaTesTambahan: namaTesDb() })` `kiriman.ts:125` | server, `cek:undangan`, `cek:whatsapp` | dijaga |
| Suntingan sekali pakai saat kirim | pemeriksa yang sama di route `kiriman` KIRIM, `lamaran/manual`, penolakan (`BUAT_LINK` dibuang, F1) — semuanya menyertakan `namaTesDb()` | server | dijaga |
| Daftar nama tes (`TestDefinition.name`) berubah | ikut terbaca pemeriksa saat simpan/kirim berikutnya; template LAMA tidak diperiksa ulang | — | template lama → `cek:konsistensi` §5 |
| Template WA undangan interview menyebut nama asli tes | pemeriksanya sengaja tidak menolak (Tahap H3) | — | disengaja; `cek:konsistensi` §5 melaporkan sebagai informasi |
| Template prescreening WA dihapus oleh HRD non-admin | sejak H7b: kalau form prescreening dipasang, kandidat baru tertahan di Lolos CV (tidak melompat); tanpa form, lowongan itu tanpa prescreening | `requireHrd()` saja | sesuai aturan, lihat **I6** |

### 7. Norma, gambar CFIT, video

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| Norma versi baru | yang lama nonaktif; hasil HRD menyebut versinya (`sebutanVersiNorma()`); `/u` membaca salinan beku kalau `dibekukanPada`; Kelengkapan membaca norma aktif LIVE; hitung ulang lewat jalan tercatat (`jalanTerbuka()`) | `simpanVersiNorma()`, `cek:norma`, `cek:hasil-user` | dijaga |
| "Hitung ulang" per hasil (halaman hasil) | memakai norma aktif **dan rumus berlaku**; tanpa saringan "rumus lain dilewati" dan tanpa saringan simulasi | — | **selesai (H7b)** (**I1**) — admin saja, norma dipilih tegas, rumus hasil sendiri, simulasi ditolak, alasan + `catatan_pengaturan`, `hasil_terkirim` tidak disentuh |
| Tautan hasil terkirim sebelum migrasi hasil beku | `/u` membaca hasil terkini sampai `bekukan:hasil-terkirim -- --tulis` dijalankan | skrip sekali jalan | `cek:konsistensi` §9 |
| Gambar CFIT diganti | route membaca baris berlaku LIVE; peramban boleh menyimpan versi lama ≤ 1 jam (`private, max-age=3600`); simulasi lewat route yang sama; Kelengkapan dari `gambar_soal_cfit.lebar` | `gantiGambarCfit()`, `cek:gambar-cfit` | dijaga (selisih ≤ 1 jam disengaja) |
| Tautan video diganti | `bacaTautanVideo()` LIVE; satu `pilihSumberVideo()` untuk halaman tes & tab Video | `cek:video` | dijaga |
| Tafsir versi baru (kalimat / aturan DISC, 1 Nov 2026) | yang lama nonaktif; hasil lama tetap versinya (`tafsir_versi_id`, NULL = v1) — Kraepelin & CFIT dibaca saat tampil dari versi hasil, termasuk `/u` beku; hitung ulang rentang membaca norma ATAU tafsir; Kelengkapan membaca versi aktif | `simpanVersiTafsir()`, `periksaAturanDisc()`, `cek:tafsir`, `uji/psikotes/02` | dijaga |

### 7a. Tampilan hasil psikotes — M3 (23 Oktober 2026)

Tata letak saja; skor, norma, tafsir, dan salinan beku tidak disentuh
(`verify:*`/`cek:hasil`/`cek:hasil-user` identik; `uji/psikotes/05-urutan-tafsir`
= setiap kalimat tafsir ada & berurutan sama di kode lama dan baru, termasuk
`/u` beku). Rincian di CLAUDE.md "Tampilan hasil psikotes — M3".

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| Kartu hasil satu tes diubah (`results/[resultId]/*Profile.tsx`) | jendela Tinjau hasil (semua tab), halaman hasil HRD, `/u` — satu komponen lewat `ProfilHasil` | `uji/psikotes/01`, `03`, `05` | dijaga |
| Kepala Tinjau hasil (lowongan) | `sebutanPosisi()` di route `sessions/[id]/hasil` — sama dengan kolom Posisi | — | **selesai (M3)** — dulu "jabatan · posisi" sendiri ("Staff · - Posisi untuk TRIAL") |
| Lipatan (`<details>`) di kartu hasil | cetak `/u` membuka semua (`beforeprint`), uji membaca `textContent` | `PanelTab`, spek 05/06 | dijaga — jangan ganti dengan render bersyarat |
| **M3b — halaman cetak gabungan `/hrd/sessions/[id]/hasil`** | masih memakai ringkasan sendiri (`RingkasanPapi/Disc/Belbin/Cfit`), BUKAN `ProfilHasil`: (1) PAPI "Lima faktor tertinggi/terendah" bertentangan dengan keputusan HRD 2 September 2026 (daftar itu dibuang dari kartu karena PAPI ipsatif); (2) Kraepelin belum punya ringkasan ("Ringkasan untuk jenis test ini belum dibuat"); (3) warna & bentuk berbeda dari kartu M3 | — | **terbuka (M3b, pekerjaan terpisah)** — M3 tidak menyentuh halaman itu; ia tetap terbuka & tercetak seperti sebelumnya |
| Audit psikotes usulan 11 — "9 pola & 4 hal yang dihindari" Kraepelin | **Pertanyaan terbuka untuk HRD** (keputusan 23 Oktober 2026: TIDAK ditampilkan di M3). Sumber: `prisma/data/kraepelin-interpretasi.json` (`pengantarPola`, `ringkasanPola`, `halDihindari`), ikut tafsir berversi (`tafsir_versi.isi` KRAEPELIN — staging v1: 9 pola, 4 butir); terbawa unggah/unduh berkas tafsir, TIDAK bisa disunting per kalimat di layar Norma & tafsir. Isinya rujukan UMUM yang sama untuk semua kandidat; pola satu kandidat ditentukan dua skor akhir (Ketelitian × Kecepatan), bukan data per bagian — dan sebutan polanya sudah tampil sebagai ekor judul kombinasi (dikunci `cek:hasil`). Pemilih pola sebagai FUNGSI aplikasi belum ada (yang ada cuma pencocok rentang di `cek:hasil`). Tidak ada di `hasil_terkirim.summary`; terbaca lewat `tafsir_versi_id` salinan itu. Belum pernah tampil di layar mana pun (`git log -S` di `src/app`: kosong). Yang perlu diputuskan HRD: ditampilkan atau tidak, dan di mana (HRD saja atau juga `/u`) | `cek:hasil` (9 pola, 4 butir, pola ⇔ judul) | **terbuka — menunggu keputusan HRD (M3b)** |
| Uji `uji/psikotes/02-norma-tafsir` dijalankan di staging | (1) versi tafsir UJI yang dibuatnya (DISC, CFIT) TETAP AKTIF sesudah uji, dan hitung ulang rentangnya ikut memakai versi itu atas hasil uji LAIN di tanggal yang sama — uji 03 yang dijalankan sesudahnya gagal "isi versi berlaku = berkas repo" (bukan kesalahan aplikasi); (2) pembersih `uji/f1f2/bersihkan.ts` tidak menghapus `catatan_pengaturan` buatan uji (TAFSIR, HITUNG_ULANG_NORMA, …_SELESAI) — 23 Okt 2026 tujuh baris dihapus tangan (id per id, setelah dipastikan milik uji 02) supaya snapshot kembali sama | pembersih + snapshot | **terbuka** — jalankan pembersih di antara 02 dan 03; pembersih perlu menangani catatan uji |
| Perbaikan `f8ca334` (garis rata-rata Kraepelin di atas batang, label puncak DISC) | lolos typecheck & build, tetapi BELUM dipotret ulang — tangkapan `uji/hasil/tangkap-m3/` dibuat sebelum perbaikan, dan data ujinya sudah dibersihkan | `uji/psikotes/06` (butuh sesi dari 05) | **terbuka** — potret ulang saat uji berikutnya |

#### M4 — tampilan Jawaban & hitung ulang audit (23 Oktober 2026)

Tanpa migrasi; skor, norma, tafsir, dan runner tidak disentuh (`verify:*` identik
sebelum/sesudah). Rincian di CLAUDE.md "Tampilan Jawaban & hitung ulang audit — M4".

| Kalau X | Yang ikut | Dijaga di | Status |
|---|---|---|---|
| Engine skor (`src/lib/scoring/*`) diubah | baris status hitung ulang di Tinjau hasil & halaman hasil; hasil lama terbaca TIDAK COCOK kalau keluarannya bergeser | `cek:hitung-ulang` (staging), `hitungUlangAudit()` | dijaga — memang itu gunanya |
| Bentuk `rincian` / `contributions` engine berubah | status per soal di tampilan Jawaban (dibaca dari keluaran engine, bukan aturan kedua) | `uji/psikotes/07` (angka per soal = ringkasan engine, kelima tes) | dijaga |
| Pembuat soal Kraepelin (`kraepelin-soal.ts`) diubah | kisi Kraepelin di Jawaban, DAN skor setiap hasil lama yang dihitung ulang | `cek:kraepelin-benih` (sidik 130 kotak, 5 benih × v1/v2) | dijaga — versi baru = fungsi + tanda baru |
| Jawaban/kunci/kotak bocor ke luar HRD | `/u`, `/s`, kandidat, surat, kirim hasil ke user | `cek:gambar-cfit` (pindai jalur itu tidak menyentuh modul/route Jawaban), `getApiHrdUser()`, `uji/psikotes/07` (`/u` tanpa saklar & tanpa panggilan `/jawaban`) | dijaga |
| Halaman hasil `/hrd/results/[id]` | bagian lama "Jawaban tiap soal / kontribusi" + "Jawaban asli kandidat" DIBUANG, diganti komponen yang sama dengan Tinjau hasil; salinan aturan benar/salah CFIT ikut hilang (temuan aturan D) | `uji/psikotes/07` | **selesai (M4)** |
| "Lihat N soal ini" CFIT, "dilewati" Kraepelin | tombol aktif (kotak "Perlu diperhatikan"); dilewati per bagian dibaca dari label PINDAH di rincian engine — selalu 1 per bagian kecuali terakhir, jadi tidak ditambahkan ke grafik Ringkasan | — | **selesai (M4)** |
| Kiriman ulang jawaban Kraepelin yang isinya SAMA | dipindah ke lingkup P3 (route jawaban kandidat) sebagai **I14** — lihat tabel I di "Selisih & temuan izin" | — | **terbuka — lihat I14** |

### 7b. Temuan lintas bagian (dicocokkan ke kode)

| Kode | Kalau X | Yang terjadi | Status |
|---|---|---|---|
| **P9** | Tombol lama "Buat link tes" di tab **Cadangan** (`LamaranList.tsx:618,1657`), untuk yang statusnya bukan LINKED/ON_HOLD — mis. dicadangkan lewat keputusan prescreening (status tetap LOLOS_CV) | mengirim `positionApplied` dari kotak posisi (terisi ketikan/usulan subjek, `:1669`) + **tes pilihan tangan** (`testCodes: selected`, `:4083`). Di `terbitkanLinkTes()` `lamaran-aksi.ts:220-222` ketikan itu **menang atas `positionId` HRD** — kebalikan komentarnya sendiri di `:214-218`. Ketikan yang tidak cocok → `positionId` null → `paketTahapLowongan(null)` null → `bolehKirimPsikotes()` true (`tahap.ts:690`): **gerbang prescreening terlewati**, sesi tanpa lowongan. Ketikan yang cocok ke lowongan LAIN menimpa `application.positionId` (`:307`) | **selesai (H7b)** — tombol & panelnya DIBUANG (beserta prop/kueri yang hanya dipakainya); `terbitkanLinkTes()` tidak lagi menerima `positionApplied`, lowongan selalu dari lamarannya dan hanya MENGISI yang kosong; tanpa lowongan ditolak 409 (kecuali Input lamaran); "Batalkan cadangan" kini juga untuk cadangan keputusan prescreening (mengosongkan keputusannya → kembali ke Lolos CV) |
| **P10** | Lowongan **menambah** tes teknis selagi kandidat sudah diputuskan lanjut interview (jadwal ada, hasil interview belum) | ~~`tahap.ts` membaca `paket.ujian` LIVE → kandidat **mundur** dari Interview ke Tes teknis~~ → **selesai (H7c)**: tahap teknis dilewati kalau belum ada tautan ujian DAN (sudah dijadwalkan, ATAU `test_sessions.ujian_saat_lolos = false` — disalin `setHiringDecision()` saat "lanjut interview"). Tautan ujian yang sudah ada tetap menang; keputusan lama (NULL) dibaca seperti dulu + aturan jadwal. Lolos CV tanpa sesi (belum melewati apa pun) tetap mengikuti pemetaan | **selesai** — `cek:tahap` 6 kasus + invarian "tidak pernah mundur ke Tes teknis" |
| **P11** | Undangan interview (surat & judul "Interview {posisi}") | **selesai (H7c)**: `sebutanPosisi(sesi.position, ketikan)` di `undangan-interview.ts` & `kirimUlang()`, select lowongan sempit. Dulu: memakai `candidate.positionApplied ?? applications[0].positionApplied` (`undangan-interview.ts:217`, `pengiriman.ts:454`), bukan `sebutanPosisi()` — padahal jalur ketikan sengaja tidak mengisi `positionApplied`, jadi kandidat input manual/interview langsung menerima undangan **tanpa posisi**, dan yang lain menerima ejaan pelamar, bukan nama lowongan | **selesai** |
| **P12** | Surat internal jadwal interview | **selesai (H7c)**: satu pesan per tamu (berurutan, `.ics` sama), dicatat per penerima (`JADWAL_INTERVIEW_INTERNAL:<sesi>:<email>`), kirim ulang hanya surat milik baris yang diklik, daftar tamu satu penyusun (`penerimaInternalInterview()`). Dulu: dikirim SATU pesan ke seluruh tamu (`ke: tembusan.join(', ')`, `mailer.ts:508`); `userIds` boleh 30 (`lamaran/[id]/route.ts:282`). Melanggar batas hosting **20 penerima per pesan** (CLAUDE.md, "Jebakan") — gagal baru terlihat di lowongan yang user-nya > 20 | **selesai** |
| **P13** | Rincian lowongan memuat tes yang dimatikan | kotak amber `RincianLowongan.tsx:729-730` berbunyi "pembuatan link akan **menolaknya**" — keliru: link tetap terbit tanpa tes itu (**P3**) | **selesai (H7b)** — kalimatnya kini benar (P3), ditambah "link baru tidak bisa terbit"; kartu lowongan ikut |
| **P14** | "Sesuaikan tes" saat tes tambahan sedang dimatikan | `sessions.ts:889` hanya membuat attempt untuk tes aktif, tapi `:977` melaporkan seluruh `rencana.ditambah` sebagai "ditambah" — kabar ke HRD (dan pesan ke kandidat) menyebut tes yang tidak dibuat | **selesai (H7b)** — paket bertes mati ditolak sebelum rencana disusun, dan `defs.length !== rencana.ditambah.length` melempar |
| **P16** | Layar Input lamaran memeriksa naskah | `TambahManual.tsx:279,802` tidak memberi `namaTes` dari database ke pemeriksa layar — lolos di layar, ditolak server | kosmetik (server menjaga) |
| **Dua HRD** (H7a butir 3) | Dua HRD membuka pop-up tindakan (Kirim, Catat keputusan, Tinjau hasil, Tinjau jawaban, Tidak lolos, Sesuaikan tes) atas kandidat yang sama | ~~tidak ada yang memberi tahu; yang terjadi dua pesan WA ke orang yang sama~~ → **selesai (H7c)**: tabel `jendela_dibuka` (satu baris per lamaran × akun), `PeringatanDuaHrd` amber "sedang dibuka {nama} sejak {jam}" untuk catatan akun lain ≤ 10 menit; dihapus saat pop-up ditutup, disapu setelah sehari. TIDAK mengunci — 409 yang ada tetap. Aturan di `jendela-dibuka-aturan.ts` (`cek:sesi`) | **selesai** (peringatan, bukan kunci — disengaja) |
| **Tarik email** | Login IMAP ditolak | ~~"Command failed" tanpa sebab~~; versi `aa41882` sempat menyebut panjang & bentuk kata sandi → **selesai (H7c)**: sebab (ditolak / host tidak ditemukan / tidak bisa dihubungi) + user, host, port, **tanpa keterangan kata sandi apa pun**. Diperiksa 21 Okt 2026: `mail_sync_state.last_error` kosong, tidak ada `mail_deliveries.alasan` yang memuat keterangan sandi | **selesai** |

### 8. Aksi pop-up → angka tab, chip, baris

Ringkasnya: angka tab, chip, dan baris **selalu dari server** (`page.tsx:550-639`,
`tampil = items`), jadi setiap `router.refresh()` menyegarkannya dengan benar.
Celahnya di aksi yang tidak memanggil refresh dan di state klien yang tidak ikut
dicocokkan ulang — rinciannya di "Audit penyegaran" di bawah.

### 8a. Riwayat tahap — setiap aksi → baris riwayat (M2a, 23 Oktober 2026)

Tabel `riwayat_tahap` (migrasi `20261102090000_riwayat_tahap`) mencatat JAM tiap
kejadian yang mengubah tab atau keadaan baris. **Tab tidak dibaca dari sini** —
tetap `tahapLamaran()`. Satu penulis: `denganRiwayat()` / `bukaRiwayat()` /
`denganRiwayatLowongan()` / `riwayatDiterima()` di `src/lib/riwayat-tahap.ts`,
selalu di transaksi yang SAMA dengan aksinya (gagal = aksi batal,
`RiwayatGagalError`). `tahap_asal` = tab sebelum aksi (dibaca di awal transaksi,
baris lamaran dikunci), `tahap_tujuan` = tab sesudah (dibaca di transaksi yang
sama). `cek:konsistensi` §11 menjaganya.

| Aksi (layar / route) | Fungsi yang menulis | `keadaan` | Catatan |
|---|---|---|---|
| Tarik email, impor CSV, Input lamaran langkah 1 | `mailbox.ts`, `importApplications()`, `createManualApplication()` — nested create | `diterima` | `terjadi_pada` = `received_at` (dipotong ke sekarang kalau di masa depan); tab ditulis BELUM_SCREENING (dijamin `cek:tahap`) |
| LOLOS_CV satuan & massal (×3 serentak), Input lamaran langkah 2 | `tandaiLolosCv()` | `lolos_cv` | |
| KIRIM prescreening email/WA aplikasi, tautan ujian, form data diri | `terbitkanTautan()` | `link_terbit` | form data diri hanya kalau tab/keadaan berubah |
| DIBUKA_WA prescreening | `catatWaDibuka()` | `wa_dibuka` | hanya pembukaan PERTAMA (hanyaJikaBerubah) |
| Kandidat SETUJU/TOLAK di `/s/` | `simpanPersetujuan()` / `simpanPenolakan()` → `tulisJawabanKandidat()` | `menjawab` (oleh kosong) | kiriman kedua yang ditolak tidak menulis apa pun |
| Catat keputusan WA (Lanjut/Cadangan) | `catatKeputusanWa()` | `diputuskan` (+ `menjawab` kalau "Kandidat menjawab pada" diisi) | `menjawab` ditulis di tab ASAL, oleh = HRD yang mengetik |
| Tinjau jawaban (route jawaban) | `tinjauJawaban()` | `diputuskan` | |
| BUKA_KEMBALI tautan | route `screening/tautan/[id]` | `diperpanjang` | hanya kalau tab/keadaan berubah |
| KIRIM psikotes, Input lamaran langkah 3 | `terbitkanLinkTes()` (sesi + penautan + riwayat satu transaksi; surat sesudahnya) | `link_terbit` | |
| Kandidat mulai tes pertama | `startAttempt()` | `mulai` (oleh kosong) | hanya saat `test_sessions.started_at` pertama terisi |
| Tes terakhir sesi ditutup (kirim / waktu habis) | `closeAttempt()` | `selesai` (oleh kosong) | |
| DECIDE | route sesi: `setHiringDecision(…, tx)` + tahap keluar | `diputuskan` / `tidak_lolos` / `cadangan` | tahap keluar REJECTED kini satu transaksi dengan keputusannya |
| CANCEL / REACTIVATE | `cancelSession()` / `reactivateSession()` | `sesi_dibatalkan` / `dibuka_lagi` | |
| EXTEND / REOPEN | `extendSession()` / `bukaKembaliSesi()` | `diperpanjang` | hanya kalau berubah |
| RELINK, kirim ulang UNDANGAN_TEST (Surat belum terkirim), SESUAIKAN_TES | `reissueSessionLink()` / `sesuaikanTesDenganLowongan()` | `link_diganti` | |
| Link baru sampai (email terkirim, WA dibuka, kirim ulang undangan) | `tandaiLinkBaruSampai()` | `link_terkirim` | surat sudah berangkat: kegagalan riwayat DITELAN (tanda link baru ikut batal), `cek:konsistensi` menyebut selisihnya |
| EXTRA_TIME yang membuka kembali tes selesai | `grantExtraTime()` | `tes_dibuka_lagi` | |
| SCHEDULE_INTERVIEW, interview langsung | `setJadwalInterview()` / `jadwalkanInterviewLangsung()` | `dijadwalkan` | `jadwal_pada` = jam interview |
| INTERVIEW_OUTCOME | `setHasilInterview()` | `diputuskan` / `tidak_lolos` / `dicabut` | simpan ulang tanpa ganti status: tanpa baris |
| OFFER | `setPenawaran()` | `penawaran_disiapkan` / `_dikirim` / `_dijawab` / `tidak_lolos` / `dicabut` | sama |
| ONBOARDING | `setOnboarding()` | `bergabung_dijadwalkan` / `bergabung` / `tidak_lolos` / `dicabut` | `jadwal_pada` = awal hari WIB tanggal itu |
| ABAIKAN, TOLAK_SEBELUM_TES, TOLAK_PRESCREENING, TOLAK_PRESCREENING_WA, TOLAK_HASIL_TES | route lamaran — keputusan + `tahap_keluar` + riwayat SATU transaksi (dulu 2–5 tulisan terpisah) | `tidak_lolos` | kabar (email/WA) sesudah transaksi |
| CADANGAN, BATAL_CADANGAN (kedua bentuk), TUNDA | route lamaran | `cadangan` / `batal_cadangan` | |
| MUNDUR / BATAL_MUNDUR | route lamaran | `mundur` / `batal_mundur` | |
| BUKA_LAGI | route lamaran | `dibuka_lagi` | |
| SUNTING (lowongan lamaran diganti) | route lamaran | `pemetaan_berubah` | hanya kalau tab/keadaan berubah |
| PAKET, SCREENING (mode/form/ujian), template prescreening WA simpan/hapus, GABUNG, hapus keluarga form | `denganRiwayatLowongan()` | `pemetaan_berubah` | satu transaksi pendek: 2 kueri ringkas + paket per lowongan + satu `createMany`; diuji 300 kandidat — lihat CLAUDE.md |

**Tidak dicatat, dan itu disengaja:** perpindahan karena WAKTU (jadwal
interview lewat → Hasil interview; tautan kedaluwarsa), profil kandidat diisi,
jawaban per soal, bagian CFIT, catatan akses tautan, LIHAT_LINK, TAUTAN_WA,
catatan WA undangan interview, simulasi (sesinya tanpa lamaran).

### 8b. Celah gerbang tahap — dicatat M2a, lingkup **P3** (bersama I14)

Ditemukan saat menginventaris aksi untuk riwayat tahap (23 Oktober 2026). **Tidak
dibetulkan di M2a** (keputusan user). Riwayat mencatat apa yang terjadi, jadi
kejadiannya kini terbaca.

| Kode | Kalau X | Yang terjadi | Status |
|---|---|---|---|
| **G1** | Jalan keluar selain jalur "Tidak lolos" | CANCEL, hasil interview FAILED/NO_SHOW, penawaran WITHDRAWN/DECLINED, bergabung NO_SHOW/CANCELLED, keputusan langsung lewat route jawaban (TIDAK_LOLOS/CADANGAN), dan DECIDE RESERVE tidak menulis `tahap_keluar`/`tahap_cadangan`; DECIDE REJECTED selalu menulis `'PSIKOTES'` | **terbuka — P3** (riwayat M2a sudah mencatat tahap asalnya) |
| **G2** | Route `screening/jawaban/[id]` dipanggil langsung | memutuskan Tidak lolos/Cadangan atas UJIAN tanpa `tahap_keluar`, tanpa `review_logs`, menimpa keputusan lama tanpa pemeriksaan; `TinjauJawaban.tsx` memakai jalur itu untuk setiap UJIAN | **terbuka — P3** |
| **G3** | KIRIM prescreening email pada kandidat tanpa sesi berstatus LOLOS_CV | server memeriksa status, bukan tab: di lowongan tanpa prescreening kandidat di Psikotes ditarik kembali ke Lolos CV; yang dicadangkan lewat keputusan prescreening juga | **terbuka — P3** |
| **G4** | `screening/tautan` POST jenis UJIAN | tanpa penjaga tahap: kandidat di Interview (tes teknis dilewati) atau Lolos CV tanpa sesi bisa dipindah ke Tes teknis, melewati gerbang prescreening & psikotes | **terbuka — P3** |
| **G5** | Input lamaran "Pakai lamaran ini" (`pakaiLamaranId`) | bisa menarik lamaran dari tab mana pun (termasuk Tidak lolos) ke Lolos CV/Psikotes dan meninggalkan `tahap_keluar` basi | **terbuka — P3** |

---

## Audit izin — route & aksi yang mengubah data

Tidak ada server action (`'use server'` tidak ditemukan di `src/`). Peran:
`enum UserRole { ADMIN, HRD }` (`schema.prisma:218`); guard membaca peran dari
DATABASE (`src/lib/guards.ts`). Middleware (`src/middleware.ts:12`) menutup
seluruh `/api/hrd/**`; yang di luarnya berpenjaga token sendiri.

"HRD" = semua peran berakun aktif. Kolom "Layar" menyebut pemanggil utama.

| Route | Method / action | Guard | Boleh | Layar |
|---|---|---|---|---|
| `/api/auth/[...nextauth]` | POST login | credentials | publik | login (tanpa pembatas percobaan) |
| `/api/cron/lamaran-sync` | **GET** (menarik mailbox) | Bearer `CRON_SECRET` `:30` | cron | — |
| `/api/cron/simulasi-bersih` | **GET** (menghapus simulasi tak dipakai >24 jam) | Bearer `CRON_SECRET` | cron | — (sejak H7d, lihat **I13**) |
| `/api/candidate/[token]/profile` | POST | `resolveCandidateSession` + pemasangan bersyarat `candidateId: null` dalam satu transaksi (sejak H7d) | token kandidat | `ProfileForm` |
| `…/attempt/[id]/start` | POST | token + milik sesi + profil + `bolehBukaAttempt` | token kandidat | `StartPanel` |
| `…/attempt/[id]/answer` | POST | token + milik sesi + IN_PROGRESS + batas waktu; soal harus aktif, soal CFIT wajib bernomor bagian (sejak H7d) | token kandidat | runner |
| `…/attempt/[id]/submit` | POST | token + milik sesi + IN_PROGRESS + batas waktu server (`assertAttemptOpen`) + `bolehKirimAttempt()` per tes (sejak H7d) | token kandidat | runner — lihat **I2** |
| `…/attempt/[id]/gambar/[nomor]` | **GET** | token + milik sesi + soal ada + `bolehAmbilGambarCfit()` (bagian berjalan, sejak H7d) | token kandidat | `CfitRunner` — lihat **I9** |
| `…/attempt/[id]/video/[nama]` | **GET** (307 ke tautan tertanda) | token + milik sesi + kunci di daftar tertutup + `videoBolehUntuk` | token kandidat | `PemutarVideo` — status attempt sengaja tidak diperiksa (instruksi memakai soal contoh, tanpa keuntungan waktu) |
| `…/attempt/[id]/bagian/[nomor]` | POST | token + `bolehMulaiBagianCfit` | token kandidat | `CfitRunner` |
| `…/attempt/[id]/time` | **GET** (bisa menutup attempt, menulis heartbeat) | token | token kandidat | runner |
| `/api/screening/[token]` | POST SETUJU/TOLAK | token screening, `status=MENUNGGU` + `expiresAt > sekarang` di syarat tulis yang sama (sejak H7d) | token | `FormScreeningKandidat` |
| `/api/hrd/account/password` | POST | `getApiHrdUser` | HRD (akun sendiri) | `PasswordForm` |
| `/api/hrd/users`, `/users/[id]` | POST; SET_ROLE · SET_ACTIVE · RESET_PASSWORD | `getApiAdminUser` (403) | **ADMIN** | `UserManager` (halaman `requireAdmin`) |
| `/api/hrd/departemen` | POST, DELETE | `getApiHrdUser` | HRD | `PilihDepartemen` |
| `/api/hrd/lowongan` | POST | `getApiHrdUser` | HRD | `LowonganManager` |
| `/api/hrd/lowongan/[id]` | AKTIF · RINCI · PAKET · SCREENING · USER_TAMBAH · USER_AKTIF · USER_ATUR | `getApiHrdUser` `:217` | HRD | `LowonganManager`, `RincianLowongan`, `UserLowongan` |
| `/api/hrd/lowongan/[id]` | GABUNG · PRATINJAU_GABUNG (baca saja, F1); DELETE | `getApiAdminUser` `:217`, `:522` (dibalas **401**) | **ADMIN** | tombol khusus admin |
| `/api/hrd/lamaran/sync`, `/impor`, `/manual` | POST | `getApiHrdUser` | HRD | `InputLamaran`, `ImporGlints`, `TambahManual` |
| `/api/hrd/lamaran/[id]` | 15 aksi (ABAIKAN, TOLAK_*, CATAT_PRESCREENING_WA, CADANGAN, BATAL_CADANGAN, MUNDUR, BATAL_MUNDUR, LOLOS_CV, TUNDA, SUNTING, BUKA_LAGI, INTERVIEW_LANGSUNG; `BUAT_LINK` dibuang F1) | `getApiHrdUser` `:289` | HRD | `LamaranList`, `JendelaKeluar`, `CatatKeputusanWa`, `InterviewLangsung` |
| `/api/hrd/lamaran/[id]/lampiran/[att]` | **GET** (menulis `lamaran_dibuka`) | `getApiHrdUser` | HRD | `LamaranList` |
| `/api/hrd/sessions` | POST buat link | `getApiHrdUser` | HRD | `CreateLinkPanel` |
| `/api/hrd/sessions/[id]` | 16 aksi (CANCEL, REACTIVATE, EXTEND, REOPEN, RELINK, LIHAT_LINK, KIRIM_ULANG_UNDANGAN, SESUAIKAN_TES, EXTRA_TIME, DECIDE, SCHEDULE_INTERVIEW, KIRIM_UNDANGAN, INTERVIEW_OUTCOME, OFFER, ONBOARDING; PRATINJAU_SESUAIKAN baca saja) | `getApiHrdUser` `:296` | HRD | `SessionActions`, `DecisionPanel`, `InterviewPanel`, `TinjauHasilTes`, `JadwalInterview`, `JendelaSesuaikanTes`, `LamaranList` |
| `/api/hrd/sessions/[id]/kirim-hasil` | POST | `getApiHrdUser` + user milik lowongan (`hasil-link.ts:189`) | HRD | `KirimHasilUser`, `KirimHasilMassal` |
| `/api/hrd/sessions/[id]/wa-interview` | POST (catat WA dibuka) | `getApiHrdUser` | HRD | `PanelWaInterview` |
| `/api/hrd/kiriman` | SIAPKAN · TEMPLATE · HAPUS_TEMPLATE · KIRIM · DIBUKA_WA · ANTREAN · TAUTAN_WA | `getApiHrdUser` `:137` | HRD | `JendelaKirim`, `JendelaKeluar`, `PenyuntingTemplate`, `LamaranList` |
| `/api/hrd/surat/[id]` | POST kirim ulang | `getApiHrdUser` | HRD | `SuratList` |
| `/api/hrd/template-wa`, `/[id]` | POST, AKTIF, BAWAAN; PATCH, DELETE | `getApiHrdUser` | HRD | `PenyuntingInterview` (sisi WhatsApp) |
| `/api/hrd/screening/naskah`, `/[id]` | BARU · VERSI · SIMPAN · TERBITKAN · PAKAI · DELETE (versi/keluarga) | `getApiHrdUser` | HRD | `NaskahManager` |
| `/api/hrd/screening/form`, `/[id]`, `/jenis-form` | sama + jenis POST/DELETE | `getApiHrdUser` | HRD | `FormManager` |
| `/api/hrd/screening/tautan`, `/[id]` | POST terbit; BUKA_KEMBALI | `getApiHrdUser` | HRD | `LamaranList` |
| `/api/hrd/screening/jawaban/[id]` | POST tinjau | `getApiHrdUser` | HRD | `TinjauJawaban` |
| `/api/hrd/simulasi` | MULAI · HAPUS (HAPUS: bertanda simulasi **dan** milik penghapus) | `getApiHrdUser` | HRD | `SimulasiPanel` |
| `/api/hrd/results/[id]/review` | POST | `getApiHrdUser` | HRD | `ReviewActions` |
| `/api/hrd/results/[id]/recalculate` | POST | `getApiAdminUser` (403) | **ADMIN** (sejak H7b) | `ReviewActions` — lihat **I1** |
| `/api/hrd/psikotes/tes`, `/video`, `/norma`, `/cfit/gambar`, `/cfit/kunci` | POST (saklar, tautan, norma & hitung ulang, ganti gambar, buka kunci) | `getApiAdminUser` (403) | **ADMIN** | `bolehUbah`/`admin` di layar |

### Selisih & temuan izin

**Bersih:** tidak ada route `/api/hrd` tanpa guard; tidak ada route yang membaca
peran dari `session.user`; **tidak ada pasangan layar-admin/server-HRD yang
berselisih** — seluruh tombol khusus admin (gabung & hapus lowongan, pengguna,
psikotes tes/video/norma/gambar/kunci) juga dijaga admin di server.

| Kode | Temuan | Skenario | Berat |
|---|---|---|---|
| **I1** | "Hitung ulang" per hasil terbuka untuk semua HRD (`recalculate/route.ts:15` → `hitungUlangHasil()` `hitung-ulang.ts:20` → `calculateAttemptResult()`), memakai norma **dan rumus** berlaku, tanpa saringan "rumus lain dilewati" dan tanpa saringan simulasi yang ada di jalur massal admin | hasil Kraepelin v2 diam-diam pindah ke v3; hasil sesi simulasi (5 soal) mendapat angka yang tampak sah | **selesai (H7b)** — lihat §7 |
| **I2** | `submit` kandidat (`submit/route.ts:13-22`) hanya memeriksa token + kepemilikan; `closeAttempt(…,'MANUAL')` (`candidate-session.ts:245-253`) menandai attempt yang **belum dimulai** pun SUBMITTED. Aturan "tanpa tombol kirim sebelum soal 130 / sebelum bagian terakhir CFIT", profil wajib, dan urutan tes hanya dijaga layar | kandidat lewat devtools menutup tes lebih awal atau sebelum mengisi profil. Umumnya merugikan dirinya sendiri, tapi menghasilkan angka yang disandingkan dengan orang lain | **selesai (H7d)** — route submit: sudah selesai → 409 `CLOSED`; belum dimulai → 403; batas server lewat → ditutup sebagai waktu habis (409 `TIME_UP`); lalu `bolehKirimAttempt()` (`attempt-kirim.ts`, `cek:sesi`): DISC/PAPI/Belbin semua soal lengkap & sah, Kraepelin kotak soal terakhir terjawab atau lamanya tes lewat, CFIT bagian terakhir sudah dimulai. Penolakan 403 berpesan sama, sebabnya di log server. `closeAttempt()` kini bersyarat status (kiriman dobel tidak menulis/menghitung dua kali). Penutupan karena waktu habis tidak terkena aturan per tes |
| **I3** | `TAUTAN_WA` (`kiriman.ts:504`) tidak membandingkan `olehId` butir dengan pemanggil, dan tidak memeriksa batas 7 hari | HRD B yang memegang id butir milik HRD A bisa menyusun ulang tautan kandidat (link tes tetap tercatat `review_logs`, prescreening tidak) | **selesai (H7b)** — `periksaButir()` menolak butir milik akun lain dan yang lebih dari 7 hari |
| **I4** | `hrd/layout.tsx:158-160` memakai `session.user.role` untuk menampilkan menu Pengguna | admin yang diturunkan masih melihat menunya sampai login ulang; halamannya tetap `requireAdmin` | rendah |
| **I5** | GABUNG & DELETE lowongan membalas **401** untuk non-admin, bukan 403 | pesan "sesi berakhir" yang salah | rendah |
| **I6** | Tindakan yang merusak pengaturan terbuka untuk semua HRD — hapus departemen, hapus keluarga naskah/form (melepas dari lowongan), hapus jenis form, hapus template WA, dan **`HAPUS_TEMPLATE` prescreening WA** — sementara hapus lowongan khusus admin | HRD biasa menghapus template prescreening WA → seluruh kandidat baru lowongan itu melompat ke Psikotes. Sesuai CLAUDE.md (`requireHrd`), jadi keputusan kebijakan | kebijakan |
| **I7** | Sesi simulasi milik HRD lain bisa CANCEL/RELINK lewat `sessions/[id]` (cek pembuat hanya di HAPUS) | HRD B mematikan link simulasi yang sedang direkam HRD A | rendah |
| **I8** | GET yang menulis: `…/time`, `resolveCandidateSession` di GET kandidat, `lampiran` (`lamaran_dibuka`), `cron/lamaran-sync`, halaman `/u` & `/s` (cap akses) | semua berpenjaga; yang ditulis cap akses/batas waktu — perilaku yang sudah diterima | catatan |
| **I9** | Gambar CFIT bagian yang BELUM dimulai bisa diambil kandidat (`candidate/…/gambar/[nomor]/route.ts:30-33` tidak memeriksa bagian) | 50 gambar diunduh sebelum tes dimulai, lalu dikerjakan tanpa batas waktu | **selesai (H7d)** — `bolehAmbilGambarCfit()` (`cfit.ts`, `verify:cfit`): attempt berjalan, bagian soal sudah dimulai, batas bagian belum lewat (+10 detik, sama dengan route jawaban). Penolakan = 404 "Soal tidak ditemukan". Route gambar HRD tidak berubah; simulasi rekam video tetap terlayani (batas bagian 30 hari). `cek:gambar-cfit` memindai route-nya |
| **I10** | `profile` kandidat memeriksa "sudah dikirim" lalu menulis terpisah | dua kiriman bersamaan → dua baris `Candidate`, yang kedua menimpa | **selesai (H7d)** — satu transaksi, pemasangan bersyarat `candidateId: null` |
| **I11** | `answer`: soal CFIT tanpa `payload.bagian` melewati seluruh pemeriksaan bagian; soal nonaktif diterima | jawaban di luar batas waktu bagian (hanya kalau datanya cacat) | **selesai (H7d)** — keduanya ditolak 400 |
| **I12** | `/api/screening/[token]`: syarat tulis `status = MENUNGGU` tanpa `expiresAt` | tautan yang kedaluwarsa di antara pemeriksaan dan penulisan masih menerima jawaban | **selesai (H7d)** — `expiresAt > sekarang` di syarat yang sama; pesannya membedakan kedaluwarsa |
| **I13** | Sesi simulasi beserta jawabannya tersimpan selamanya; menghapusnya meninggalkan baris kandidat pengganti | jawaban latihan HRD menumpuk di produksi (keputusan HRD: harus hilang ≤ 24 jam) | **selesai (H7d)** — `bersihkanSimulasiLama()`: dihapus 24 jam setelah jejak terakhir, dipicu halaman Simulasi, pembuatan simulasi, dan cron harian `simulasi-bersih`; satu penghapus `hapusSesiSimulasi()` (bersyarat `simulasi: true`) ikut menghapus kandidat yatimnya. Catatan I8: membuka halaman Simulasi kini juga menulis (menghapus) |
| **P1** | (lihat peta §5) `/u/` tidak memeriksa `positionUser.isActive`, dan `revokedAt` tidak pernah diisi kode mana pun | menonaktifkan user tidak mencabut aksesnya ke hasil psikometri yang sudah dikirim | **selesai (H7b)** — lihat §5 |

---

## Audit penyegaran — Progress rekrutmen

**Yang dipastikan aman:** angka tab, chip `?keadaan=`, dan baris seluruhnya
dihitung server; `tampil = items` (`LamaranList.tsx:1209`), tidak ada
`useState(props.items)` yang membeku. Centangan disaring dari `items`
(`:1303`), jadi baris yang pindah tab tidak ikut tindakan massal. Jalur massal
menyegarkan walau sebagian gagal.

| Aksi | Refresh? | Pada gagal/sebagian |
|---|---|---|
| Lolos CV (baris & massal, `PindahLolosCv`) | ya, `LamaranList.tsx:2542` | ya; yang gagal disebut nama |
| Tidak lolos (4 jalur, termasuk dari Tinjau jawaban/hasil & Catat WA) | ya, `:4868` | ya; jendela tinjauan ikut ditutup |
| Cadangan · Mundur · batalkan · Buka lagi | ya, `:4886`, `:4900`, `:2472` | gagal: tidak (tidak ada yang ditulis) |
| Kirim prescreening / link psikotes (email) | ya, `:4815` | ya — ditutup di tengah: berhenti & menyebut yang belum (**S5 selesai**) |
| Siapkan antrean WA | ya | ya — digabung dengan antrean server (**S1b selesai**) |
| **"Buka WhatsApp"** di antrean | ya, setelah tercatat | "Dibuka" hanya setelah `res.ok`; gagal → "Catat sebagai dibuka" (**S2 selesai**) |
| Tinjau jawaban · Tinjau hasil · Catat keputusan WA · Atur jadwal | ya, lewat `onSelesai` | error jaringan tanpa `catch` → tombol macet (**S7**) |
| Sesuaikan tes · Kirim ulang · Buka kembali · Sunting · tautan ujian | ya | — |
| Kirim hasil ke user (per kandidat) | tidak (tidak mengubah tabel) | — |
| Tarik email · Input lamaran · Impor CSV | ya | Tarik email: putus jaringan di tengah → tanpa refresh & tanpa kabar (**S7**) |

| Kode | Temuan | Skenario | Berat |
|---|---|---|---|
| **S1** | Antrean WhatsApp di memori (`antrean`, `LamaranList.tsx:1950`) tidak pernah dicocokkan ulang setelah refresh; `masihLayak()` hanya dijalankan server saat muat ulang penuh (`ANTREAN`) | antrean link psikotes 5 orang; satu ditolak (`TOLAK_SEBELUM_TES` membatalkan sesinya) atau "Sesuaikan tes" mematikan linknya → butirnya tetap menawarkan "Buka WhatsApp" dengan teks berisi **link mati** untuk orang yang sudah ditolak | **selesai (H7b)** — setiap butir lewat "Siapkan pesan" (`TAUTAN_WA`) tepat sebelum dibuka; `periksaButir()` (`kiriman.ts`) memeriksa milik akun, umur, sudah dibuka siapa pun, **tab kandidat sekarang** (`bacaTabSatuLamaran()`), tautan hidup, dan **sidik link** (kolom baru `sidik_link`, migrasi `20261030130000`); link selalu disusun dari token berlaku; antrean dibaca ulang dari server tiap dibuka |
| **S1b** | `setAntrean(a)` (`:4820`, `:4871`) menimpa antrean yang belum selesai | antrean psikotes separuh jalan hilang saat HRD membuat antrean penolakan; baru kembali setelah muat ulang penuh | **selesai (H7b)** — `muatAntrean()` (`LamaranList.tsx`) menggabungkan butir baru dengan antrean server (semua jenis milik akun), tidak menimpa |
| **S2** | "Buka WhatsApp" (`JendelaKirim.tsx:1028-1044`) memasang "Dibuka" SEBELUM server menjawab, `.catch(() => null)` tanpa `res.ok`, dan tidak menyegarkan | 10 prescreening WA dibuka → tabel tetap "Belum dikirim" dengan tombol utama "Kirim prescreening", chip berangka lama → **pesan dobel ke kandidat**. Kalau server gagal mencatat, layar tetap "Dibuka", lalu butirnya muncul lagi setelah muat ulang | **selesai (H7b)** — `DIBUKA_WA` merujuk butir lewat `kirimanId`, diperiksa ulang (409 beserta alasan), dan TIDAK menelan kegagalan menulis; "Dibuka jam" ditulis layar hanya setelah `res.ok`, lalu `router.refresh()`; gagal → kotak merah + "Catat sebagai dibuka" (idempoten) |
| **S3** | `gantiButir` (`JendelaKirim.tsx:995-997`) memakai `antrean` basi, bukan updater; "Buka WhatsApp" butir lain bisa ditekan selagi "Siapkan pesan" menunggu | status "Dibuka" milik B terhapus kembali saat jawaban A datang → B dikirimi dua kali | **selesai (H7b)** — `gantiButir` memakai updater; seluruh tombol satu butir terkunci selama siapkan/mencatat |
| **S4** | Halaman melewati ujung setelah baris terakhir pindah (`page.tsx:327-331`, disengaja) — tapi layar kosongnya berbunyi "Belum ada lamaran tercatat", kaki tabel & navigasi halaman ikut hilang, dan klik tab yang sama mempertahankan `hal` (`:1251`) | HRD mengira tab kosong; satu-satunya jalan keluar pindah tab lalu kembali | sedang (menyesatkan) |
| **S5** | Jendela kirim & Tidak lolos bisa ditutup (Esc/latar/Batal) saat sedang mengirim (`Modal.tsx`, `JendelaKirim:435`, `JendelaKeluar:245`) | perulangan jalan terus tanpa layar; `useTahanKeluar` ikut hilang sehingga pindah halaman memotong sisanya diam-diam; jendela link baru langsung menulis "link baru BELUM dikirim" padahal sedang dikirim | **selesai (H7b)** |
| **S6** | Panel hasil di dalam baris hilang karena barisnya pindah: "Buat link tes" (Cadangan) menyegarkan **sebelum** `setLink` (`:2472` vs `:4088`); panel tautan ujian bisa pindah halaman | link & status email tidak pernah terlihat (masih bisa lewat "Lihat link tes") | sedang-rendah — jalur "Buat link tes" (Cadangan) **hilang bersama tombolnya (H7b)**; panel tautan ujian tetap |
| **S7** | `fetch` tanpa `catch` setelah server mungkin sudah menulis: Tarik email (`InputLamaran.tsx:182-203`), `TinjauJawaban:96`, `TinjauHasilTes:391`, `JadwalInterview:145`, `KirimHasilMassal:153` | koneksi putus → tombol macet, tidak ada refresh/kabar | rendah |
| **S8** | Buka kembali prescreening (`:4962-4977`) tanpa status sibuk; errornya tertutup lapisan modal | terkirim dua kali | rendah |
| **S9** | Kosmetik: `JendelaTidakLolos` mengambil ulang `SIAPKAN` tiap render induk (`JendelaKeluar:120`); `barisMaks` tidak ikut tombol Kembali; `LamaranList` tanpa `key` sehingga kabar lama tetap tampil setelah pindah tab | — | kosmetik |

---

## RLS (`docs/darurat-rls.sql`) — jawaban empat pertanyaan

Dibaca dari kode tanpa koneksi database (Supabase sedang tidak terjangkau).

1. **Apakah aplikasi memakai anon key di browser?** Tidak. Tidak ada satu pun
   `NEXT_PUBLIC_SUPABASE_*`, `@supabase/supabase-js`, atau `createClient` di
   `src/`, `prisma/`, `scripts/`, `package.json`, maupun `next.config.mjs`.
   Satu-satunya `NEXT_PUBLIC_` yang disebut di `src/` adalah komentar larangan
   di `src/lib/env.ts:149`.
2. **Apakah ada fitur yang bergantung pada hak `anon`/`authenticated`?**
   Tidak.
   - Tabel: seluruh akses lewat Prisma (`src/lib/prisma.ts`), bukan Data API.
   - Storage video (`src/lib/video-storage.ts:64,105`) dan gambar CFIT
     (`src/lib/cfit-gambar-storage.ts:44,81,119`) dipanggil dari SERVER memakai
     `SUPABASE_SERVICE_ROLE_KEY` (`env.ts:153-154`, `cfit-gambar-storage.ts:27`).
     Service role melewati RLS, dan berkas darurat **tidak menyentuh skema
     `storage`** sama sekali.
   - Browser tidak pernah memegang alamat Supabase: video lewat 307 ke tautan
     tertanda yang dibuat server, gambar CFIT dialirkan route.
   - Tidak ada fungsi, trigger, view, atau extension di `public` yang dibuat
     migrasi (`grep` atas `prisma/migrations` kosong), jadi
     `REVOKE ALL ON ALL FUNCTIONS` tidak mencabut apa pun yang dipakai.
3. **Apakah Prisma terhubung sebagai pemilik tabel?** Menurut konfigurasi,
   ya: `DATABASE_URL`/`DIRECT_URL` memakai pengguna `postgres.[REF]`
   (`.env.example:11-12`) = peran `postgres`, yang juga menjalankan
   `prisma migrate` sehingga menjadi pemilik setiap tabel. Pemilik tidak
   terkena RLS tanpa `FORCE`, dan berkas darurat sengaja tanpa `FORCE`. Ini
   **tidak bisa dipastikan hari ini** tanpa database; `npm run cek:rls`
   memastikannya (`scripts/cek-rls.ts:46-62` — gagal kalau ada tabel bukan
   milik peran koneksi dan peran itu tanpa BYPASSRLS).
4. **Kesimpulan: aman dijalankan sebelum launch** — perubahannya hanya
   menutup jalan yang tidak dipakai aplikasi, satu transaksi, idempoten, dan
   migrasi `20261029120000_rls_semua_tabel` isinya setara (dibandingkan baris
   per baris; bedanya hanya huruf besar dan `raise notice`), jadi `db:deploy`
   sesudahnya tidak bentrok. Menurut CLAUDE.md, produksi **sudah** ditutup
   lewat berkas ini; menjalankannya lagi tidak berakibat apa pun.

   **Uji ulang sesudahnya** (begitu database terjangkau):
   - `npm run cek:rls` → wajib BERES (termasuk baris "peran koneksi").
   - Buka satu halaman HRD yang membaca banyak tabel (Progress rekrutmen) —
     kalau peran koneksi ternyata bukan pemilik, gejalanya **daftar kosong
     tanpa error**, bukan halaman gagal.
   - Login HRD (membaca `hrd_users`).
   - Satu tautan kandidat `/t/…` sampai halaman tes (membaca + menulis).
   - Satu video instruksi diputar dan satu gambar soal CFIT tampil (Storage,
     service role).
   - Satu `/s/…` dan satu `/u/…` terbuka.
   - Supabase Advisors: 0 error, sisa `rls_enabled_no_policy` (INFO) memang
     yang dimaksud.


## Sesi akhir — 24 Oktober 2026 (branch `ui-akhir`)

| Kode | Ditutup dengan | Dijaga |
|---|---|---|
| **G1** jalan keluar tanpa `tahap_keluar` | `src/lib/jejak-keluar.ts` — DECIDE REJECTED/RESERVE, CANCEL, `setHiringDecision()` mencatat `tahap_keluar`/`tahap_cadangan` dari tab SEBELUM aksi (lamaran LINKED saja). RESERVE tidak mengubah status lamaran | `cek:tahap`, `uji/akhir` G1 |
| **G2** route jawaban screening tanpa jejak | route `screening/jawaban/[id]` menolak TIDAK_LOLOS (409); satu keputusan per tautan; Cadangan hanya PRESCREENING/FORM. Pemanggil POST di layar: **hanya `TinjauJawaban`** (lewat `LamaranList` TINJAU_PRESCREENING) — tombol Tidak lolosnya membuka `JendelaTidakLolos` | `uji/akhir` G2 |
| **G3/G4** penerbit tautan memeriksa status, bukan tab | `terbitkanTautan()`: UJIAN hanya dari tab Tes teknis, PRESCREENING hanya dari Lolos CV (tab dibaca `riwayat.sebelum`); `halanganKirimAplikasi()` membaca tab | `uji/akhir` G3/G4 |
| **G5** "Pakai lamaran ini" dari tab mana pun | `halanganLolosCv()` (`masuk-tahap.ts`, murni) di `tandaiLolosCv()` dan route manual | `cek:masuk`, `uji/akhir` |
| **I14** | route jawaban mengembalikan `ok` tanpa menulis kalau isinya sama | `uji/akhir` I14 |
| **P15** | `lolosCvTanpaJejak()` + penegasan "Pemetaan lowongan berubah" di Rincian sebelum simpan | `uji/akhir` (lewat fungsi, bukan layar) |
| **M3b** | cetak gabungan memakai `ProfilHasil`, kop berulang, semua lipatan terbuka | `uji/akhir` M3b |
| **M1-a / M1-b** | formulir data diri berlangkah + simpan sementara, kelompok berulang (maks N baris), Nomor WhatsApp isian baku; koreksi nomor kandidat DITANDAI, dipakai lewat "Ubah data" | `cek:screening`, `uji/akhir` M1b, `uji/m1` |

Migrasi `20261104090000_formulir_berlangkah` (hanya menambah). Putaran kecil 3–8
(menu Psikotes, antrean memuat, teks basi, menu ke atas, `{{tenggat}}`, pengaman
skrip produksi) — lihat `docs/serah-terima-akhir.md`.

## Keputusan 30 Oktober 2026 — dampak yang direncanakan (9g, 9h; BELUM dibangun)

Sumber: `docs/keputusan-alur-ui-2026-10.md` 9g & 9h (+ "Jawaban HRD atas benturan").
Dibaca dari kode `main` @ `e9d63b2`; nomor baris akan bergeser.

| Kalau X (setelah dibangun) | Yang ikut terbaca / berubah | Di mana sekarang | Catatan |
|---|---|---|---|
| Aksi massal keputusan (Lolos CV, Psikotes, Tes teknis) | `MASSAL_TAB` bertambah; penolakan seluruh pilihan di Tidak lolos massal diganti "lewati + ringkasan" | `LamaranList.tsx` `MASSAL_TAB` (±670), Tidak lolos massal (±2908); aturan `bolehTidakLolosMassal()` `tidak-lolos.ts:131` (hanya dipanggil `page.tsx`, bukan server) | server tetap satu permintaan per kandidat; kunci "sedang mengerjakan" dari `pilihTidakLolos()` dipertahankan & diperluas ke Cadangkan / Pindahkan |
| Pindahkan ke Interview massal | `DECIDE INTERVIEW` per sesi; tanpa tes selesai → dilewati | `setHiringDecision()` `sessions.ts` (menolak tanpa tes selesai) | ringkasan "dilewati" beserta alasan |
| Catat keputusan WA dihapus | `CatatKeputusanWa.tsx`, aksi `CATAT_PRESCREENING_WA` / `TOLAK_PRESCREENING_WA`, `catatKeputusanWa()` `prescreening-wa.ts`, `INFO_PRESCREENING_WA` (route kiriman), aturan `jendela-dibuka-aturan.ts` | — | **gerbang**: `tabSesudahLolosCv()` & `bolehKirimPsikotes()` membaca keputusan "Lanjut" — Pindahkan ke Psikotes mode WA tetap harus menyimpan keputusan (bentuknya diputuskan saat rancangan) |
| Catatan WA lama disembunyikan | `sow_dicatat`, `catatan_tinjauan`, riwayat `menjawab` tidak tampil; keputusan tetap dipakai tab & gerbang | Tinjau hasil tab Prescreening, riwayat di halaman Kandidat | tanpa migrasi, tanpa penghapusan |
| Tinjau hasil satu jendela | `TinjauJawaban.tsx` (Lolos CV → `/api/hrd/screening/jawaban/[id]`) + `TinjauHasilTes.tsx` (`DECIDE` route sesi) + hasil interview di halaman sesi (`TahapanPanel` `INTERVIEW_OUTCOME`) disatukan; Cadangkan sekarang punya tiga jalan (prescreening, `RESERVE`, penanda `CADANGAN`) | — | tombol & proses server sama dengan aksi massal |
| **Tes teknis → Interview** | belum ditemukan tombol di tab Tes teknis yang mencatat keputusan atas jawaban ujian (`tabTeknis()` `tahap.ts`); "Buka sesi" baru dihapus setelah Tinjau hasil + "Pindahkan ke Interview" teruji (jawaban HRD 8) | `TINDAKAN_TAB.TES_TEKNIS` | **perlu dipastikan di layar** sebelum membangun |
| Perpanjang link (tanggal + jam, alasan opsional, link + Salin) | `akhirHariWib()` / `periksaTanggalBuka()` `sesi-buka.ts` (`cek:sesi`), `bukaKembaliSesi()` (alasan ≥10), `periksaBukaTautan()` `tautan-buka.ts`, respons route tautan tanpa link (`rebuildScreeningLink()` sudah ada), `LIHAT_LINK` (dicatat di `review_logs`) | route sesi `REOPEN`, route `screening/tautan/[id]` `BUKA_KEMBALI` | tampilan link tetap dicatat (jawaban HRD 6) |
| Buka sesi / Lihat link / Buat link baru dihapus dari tab Psikotes & Tes teknis | server tetap; `RELINK` masih dipakai halaman sesi & Surat belum terkirim | `TINDAKAN_TAB.PSIKOTES/TES_TEKNIS` | uji `f1f2/04-relink` tetap (lewat halaman sesi) |
| Batalkan lolos CV dihapus; `BUKA_LAGI` dijaga | sekarang `BUKA_LAGI` tanpa penjaga status: status → NEW tapi tab mengikuti jejak (status & tab berselisih) | route lamaran `BUKA_LAGI` | "Buka lagi" di Tidak lolos tetap |
| Mengundurkan diri dropdown wajib | skema `MUNDUR` (`alasan` opsional); kolom kode alasan mundur belum ada → **migrasi** (hanya menambah) | route lamaran `MUNDUR`, `JendelaMundur` | data lama `keluarAlasan` teks bebas tampil apa adanya |
| "Dibuka" = mengisi data diri | psikotes: status sesi `PROFILE_COMPLETED`; tautan `/s/` (prescreening aplikasi, tes teknis) tidak punya data diri → **menunggu keputusan** | `lencanaKeadaan()` `LamaranList.tsx`; `first_access_at` `screening-link.ts` | `first_access_at` ikut terisi oleh pemindai antivirus |
| Mapping berubah → versi per kandidat | attempt dibekukan di `createTestSession()`; `sesuaikanTesDenganLowongan()` selalu link baru & boleh menambah ke sesi berjalan/selesai; `sesiBerjalanLowongan()` satu angka | `sessions.ts`, `sesi-buka.ts`, `lowongan-berjalan.ts`, `RincianLowongan.tsx` | label versi mapping belum ada → kemungkinan **migrasi**; riwayat tahap kejadian baru |

**`cek:konsistensi`** yang terdampak: §2 "Link psikotes tanpa keputusan prescreening
Lanjut" dan §4 "kandidat terlanjur melompati prescreening" (kandidat WA yang dipindah
tanpa "Lanjut"), §11 riwayat tahap (tidak ada lagi `menjawab` untuk mode WA; kejadian
baru penggantian versi mapping).

**Uji otomatis** yang perlu disesuaikan: `uji/alur/01-jalur`, `02-keluar`,
`03-perubahan` (Sesuaikan tes), `05-izin`; `uji/f1f2/02-k3`, `03-dua-hrd`,
`05-hasil-k1`; `uji/m2a/01-riwayat`, `02-massal`; `uji/peringatan/01-penegasan`
(alasan Perpanjang wajib); `scripts/cek-tahap.ts`, `scripts/cek-sesi-buka.ts`.
