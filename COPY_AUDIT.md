# Audit copywriting: Rekrutmen Infarm

Diaudit 10 November 2026 atas `main` @ `914b029`. Batch 1 (prioritas tinggi) sudah diterapkan, lihat "Status penerapan" di bawah. **Batch 2 sudah diterapkan** di branch `copy-audit-batch-2` (belum di-merge), lihat "Batch 2 — draf" sebelum Lampiran.
Sapaan acuan: **Anda**, karena seluruh aplikasi sudah memakainya. Surat resmi ke kandidat tetap "Bapak/Ibu".

## Ringkasan

| | Jumlah |
|---|---|
| Teks layar yang dicek | ±3.800 |
| Perlu diubah (baris usulan) | **597**: 103 tinggi · 238 sedang · 256 rendah |
| Terkunci, tidak diusulkan | 110 (lihat Lampiran di akhir berkas) |

Klise AI hampir tidak ada: "solusi", "mulus", "memberdayakan", dan "Tidak hanya… tetapi juga…" cuma muncul 1 kali di seluruh aplikasi. Kesan "tulisan AI" datang dari hal lain.

### 5 pola masalah yang paling sering

| # | Pola | Muncul | Contoh khas |
|---|---|---|---|
| 1 | **Em dash (—) dipakai untuk menyambung dua kalimat** (P4) | 346 | "Tersimpan — link lama mati." → "Tersimpan. Link lama sudah tidak berlaku." |
| 2 | **Kaku atau rasa terjemahan** (P10) | 126 | "yang bersangkutan", "telah DIUBAH", "mengalami perubahan", "test" dan "tes" bercampur |
| 3 | **Pesan error yang tidak bilang apa yang salah dan harus berbuat apa** (P8) | 90 | "Tidak diizinkan." (ada di 47 route, padahal artinya sesi login habis), "Data tidak valid.", "Gagal memuat." |
| 4 | **Terlalu panjang**: keterangan yang menjelaskan alasan panjang lebar (P5) | 87 | paragraf keterangan di bawah judul jendela kirim, Tidak lolos, dan Rincian lowongan |
| 5 | **Isinya sudah tidak benar** (P6): menyebut tombol, tab, atau akibat yang sudah berubah | 82 | "Kirim link tes di tab Lolos CV", "tautan screening berhenti bisa diterbitkan" (tidak berlaku sejak 28 Agu), "empat isian baku" (sekarang lima) |

Pola lain: istilah program bocor ke layar (P9, 77 kali), misalnya `npm run …`, nama berkas repo, "token", dan kunci tab mentah seperti `TES_TEKNIS`.

## Perlu diputuskan sebelum Tahap 2

1. **Beberapa temuan butuh ubahan KODE, bukan cuma teks.** Tahap 2 hanya mengganti teks, jadi temuan ini perlu izin terpisah:
   - **Nama asli tes bocor ke kandidat.** Alasan tombol Mulai terkunci di `/t` menyebut "Tes DISC" (`src/lib/candidate-session.ts:189`), padahal nama tes seharusnya disamarkan. Perbaikannya memakai `namaUntukKandidat`.
   - **Pesan error berbahasa Inggris dari zod** bisa muncul di formulir data diri kandidat (`src/lib/validation.ts`, `.max()` tanpa pesan).
   - **Kunci tab mentah tercatat di riwayat sesi**, misalnya "Tidak lolos di tahap TES_TEKNIS" (`api/hrd/lamaran/[id]/route.ts:622`, `:682`, `:789`). Perbaikannya memakai `tabLamaranLabel`.
   - **Pesan Prisma atau SMTP mentah bisa tampil ke HRD** (`api/hrd/sessions/[sessionId]/kirim-hasil/route.ts:209`). Ini tidak dimasukkan ke tabel.
2. **Kalimat untuk HRD terbaca user departemen.** Kartu hasil Belbin, PAPI, CFIT, dan Kraepelin juga tampil di `/u`. Akibatnya user membaca "periksa peringatan di atas" dan "Jalankan `npm run import:kraepelin-norma`". Untuk Kraepelin, cukup ganti teksnya. Kalau kalimat itu harus tetap ada untuk HRD, perlu pemisah `untukUser`, dan itu ubahan kode.
3. **"test" atau "tes"?** Layar kandidat memakai keduanya. Usulan di sini memakai "tes" (sesuai KBBI dan samaran "Tes A"). Tombol "Mulai test sekarang" dan naskah "Informasi Penting" terkunci oleh uji dan naskah HRD. Kalau mau seragam, keduanya harus diganti bersama ujinya.
4. **Teks yang dikutip CLAUDE.md** (mis. "Belum ada template — belum bisa dikirimi prescreening"): kalau usulannya diterima, CLAUDE.md ikut disesuaikan.
5. **Tiga usulan perlu dicek ke perilaku server** sebelum dipakai, dan sudah ditandai di kolom usulan: `KirimHasilUser.tsx:205`, `JendelaSesuaikanTes.tsx:78`, `KraepelinGridProfile.tsx:497`.

## Cara membaca & menyetujui

- Urutan: halaman kandidat → surat & `/u` → Progress rekrutmen → jendela-jendela HRD → pesan error server → Pengaturan lowongan & Template pesan → Psikotes & hasil. Di dalam tiap area, prioritas tinggi didahulukan.
- Kode di kolom "masalahnya":

  | Kode | Arti |
  |---|---|
  | P1 | klise |
  | P2 | pola kalimat AI |
  | P3 | daftar tiga dipaksakan |
  | P4 | em dash |
  | P5 | terlalu panjang |
  | P6 | abstrak atau sudah tidak benar |
  | P7 | sapaan campur |
  | P8 | error tidak jelas |
  | P9 | istilah program |
  | P10 | kaku |

- Menyetujui bisa per baris, per bagian (mis. "setujui semua di Area A"), atau per prioritas (mis. "semua yang tinggi"). Baris yang tidak disebut tidak akan diubah.
- Nomor baris mengacu ke `914b029`. Bisa meleset 1–2 baris karena kadang yang dicatat awal properti atau elemen JSX-nya. Saat menerapkan, tiap teks dicari persis isinya, bukan nomor barisnya.

## Status penerapan

### Batch 1 (10 November 2026, branch `copy-audit-batch-1`, belum di-push)

Diterapkan: **semua 103 baris prioritas tinggi** (bertanda ✅ batch 1 di kolom prioritas) + empat ubahan kode. Teks akhirnya **bukan salinan usulan**: setiap usulan disunting lagi mengikuti aturan pemilik (tanpa em dash dan titik koma, tidak lebih panjang dari aslinya, kalimat maksimal ±15 kata, istilah link/interview/formulir/tes, tanpa "silakan"/"yang bersangkutan"/"berangkat"). Teks yang benar-benar terpasang ada di commit, bukan di kolom "usulan baru".

| Commit | Isi |
|---|---|
| `ddd6b5e` | ubahan kode: nama samaran di alasan tombol Mulai, pesan Indonesia di setiap `.max()` validation.ts, label tab di riwayat sesi, kirim-hasil tidak meneruskan pesan Prisma/SMTP, set pesan galat umum di galat-klien.ts |
| `a614bd8` | Area A: halaman kandidat |
| `74d90fd` | Area B: /u, surat, pesan nomor WhatsApp |
| `63dd42b` | Area C: Progress rekrutmen |
| `1a37f2c` | Area D: jendela-jendela HRD |
| `d82818a` | Area F: pesan server alur kirim link |
| `b620421` | Area E2: kartu hasil yang juga tampil di /u |

**Sengaja tidak diterapkan atau menyimpang dari usulan**

| Baris | Keputusan | Alasan |
|---|---|---|
| candidate-session.ts:189 | lewat commit kode, bukan teks | perlu `namaUntukKandidat` (poin 1) |
| StartPanel.tsx:18 | "Menutup atau memuat ulang halaman tidak mereset waktu." | 2 huruf lebih panjang dari aslinya. Garis miring ("Menutup/memuat") lebih sulit dibaca |
| StartPanel.tsx:68 | "Gagal memulai tes. …" | awalan dicek uji/audit/runner-offline.ts, regexnya ikut diganti ke "tes" |
| KraepelinGridRunner.tsx:517 | "Jawaban belum terkirim, tapi yang sudah dijawab tetap tersimpan. Muat ulang halaman ini." | Tombol "Kirim jawaban" baru muncul setelah soal ke-130. Jawaban disimpan ke server satu per satu, jadi memuat ulang tidak menghilangkannya: jalur waktu habis langsung mengirim lagi, jalur tombol menampilkan "Kirim jawaban" lagi. Pengiriman ulang otomatis hanya terjadi saat waktu tes habis (metronom, jeda 2/5/10 dtk). Kalau "Kirim jawaban" setelah soal ke-130 gagal sebelum waktu habis, ulangannya baru di menit ke-8, dan simulasi tidak mengulang sama sekali. Jadi klaim "mengirim ulang otomatis" tidak dipakai |
| route kandidat start/profile/bagian | "Link ini sudah tidak berlaku. …" (bukan PESAN_SESI_HABIS) | kandidat tidak login, jadi "sesi login" salah arti. Lima route kandidat lain yang berbunyi "Sesi tidak valid." tidak ada di baris audit dan dibiarkan |
| KraepelinGridProfile.tsx:692 | "PINDAH baru terjadi" (bukan "ditekan") | kartu yang sama dipakai hasil v1 (PINDAH otomatis) dan v2/v3 (ditekan kandidat) |
| lamaran/page.tsx:1233 | tanpa kata "email" | tidak boleh lebih panjang dari aslinya |
| mailer.ts (hasil ke user), surat-interview.ts | "link" bercampur "tautan" di surat yang sama | kalimat sebelahnya terkunci atau prioritas sedang (batch istilah nanti) |
| KirimHasilUser.tsx:205, JendelaSesuaikanTes.tsx:78, KraepelinGridProfile.tsx:497 | belum disentuh | prioritas sedang, bukan batch 1 |

### Keputusan tertunda

| Hal | Keadaan sekarang | Menunggu |
|---|---|---|
| Tombol **"Mulai test sekarang"** → "Mulai tes sekarang" | **diputuskan 11 November 2026: diganti.** Tombol, tiga sebutan tombol di naskah InfoPsikotes (hanya nama tombolnya), regex uji/, CLAUDE.md, dan docs/panduan-hrd.md ikut | selesai |

### Revisi sesudah review batch 1 (10 November 2026)

- Kraepelin: pesan gagal kirim jadi "Jawaban belum terkirim, tapi yang sudah dijawab tetap tersimpan. Muat ulang halaman ini." (lihat baris KraepelinGridRunner di atas).
- Undangan interview massal: "Link baru berlaku N hari. Yang sudah punya link menerima link yang sama (diperpanjang kalau sudah kedaluwarsa). Yang sudah mengisi tidak dikirimi lagi." Diperiksa ke `siapkanFormulir()`: link lama yang belum diisi dipakai lagi dengan masa berlaku lamanya, dan baru diperpanjang N hari kalau sudah kedaluwarsa.
- Sesuaikan tes: "Link lama langsung mati, termasuk untuk kandidat yang sedang mengerjakan. **Kirim link barunya ke kandidat.**"
- Kartu hasil di /u: norma Kraepelin "Skor 1–7 belum bisa ditentukan karena norma belum dipasang. Admin perlu memasangnya lalu menghitung ulang." Kartu CFIT & Kraepelin tidak lagi menyebut menu "Psikotes". Tidak ada lagi kalimat perintah ke pembaca di kartu yang tampil di /u (tombol PAPI "Lihat soal…" hanya ada di layar HRD).
- "paket tesnya tidak bisa dibaca" → "paket tesnya belum bisa ditentukan" (kiriman/route.ts, lamaran-aksi.ts, sessions.ts).
- Huruf besar untuk penekanan dibuang dari teks batch 1: email jadwal "Jadwal interview berikut berubah." (kedua varian), "jangan tekan Kirim", "tidak mereset waktu", "link baru … belum dikirim". PINDAH tetap (nama tombol).


---

## Area A — Halaman kandidat (/t, /s, _ui, pesan API kandidat)

> Dicek: ±290 teks · Perlu diubah: 84 · Terkunci: 11
>
> Hitungan pola: P1 1, P2 0, P3 0, P4 29, P5 10, P6 11, P7 0, P8 19, P9 17, P10 22
>
> Catatan umum (tidak dibuat baris per baris): layar kandidat mencampur **"test"** (judul halaman, halaman selesai, StartPanel, pesan API) dengan **"tes"** (CFIT, Kraepelin, "Tes A", "Tes Kerja B", petunjuk). Usulan di bawah memakai "tes" (KBBI, dan cocok dengan nama samaran). Tombol "Mulai test sekarang" TIDAK ikut diusulkan — terkunci (lihat bawah); kalau HRD setuju menyeragamkan, tombol itu + naskah "Informasi Penting" + uji `/Mulai test sekarang/` harus diganti bersama.

### Temuan paling penting: nama asli tes bocor ke kandidat

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/candidate-session.ts:189 | `` `Selesaikan dulu ${berjalan.testDefinition.name} — waktunya sedang berjalan. ` + 'Meninggalkannya sekarang membuat sisa waktunya tetap habis walau tidak dikerjakan.' `` (tampil di halaman /t sebagai alasan tombol Mulai terkunci) | P9, P4, P5 — `testDefinition.name` = NAMA ASLI ("Tes DISC", "Tes CFIT"); melanggar penyamaran nama tes (CLAUDE.md: Nama test disamarkan). Perlu ganti kode, bukan cuma kata | `` `Selesaikan dulu ${namaUntukKandidat(berjalan.testDefinition.code, berjalan.sequence)}. Waktunya sedang berjalan dan tetap habis walau Anda tinggalkan.` `` | tinggi · ✅ batch 1 |

### Halaman pembuka /t (daftar tes) & halaman selesai

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/t/[token]/page.tsx:19 | Link tidak valid. Pastikan Anda membuka link lengkap dari email undangan. | P6, P10 — link tes juga dikirim lewat WhatsApp; "tidak valid" kaku | Link ini tidak bisa dibuka. Pastikan Anda membuka link lengkap dari email atau WhatsApp undangan. | tinggi · ✅ batch 1 |
| src/app/t/[token]/page.tsx:22 | Sesi test ini dibatalkan. Silakan hubungi tim rekrutmen Infarm. | P9 ("sesi") | Link tes ini sudah dibatalkan. Silakan hubungi tim rekrutmen Infarm. | tinggi · ✅ batch 1 |
| src/app/t/[token]/page.tsx:81, src/app/page.tsx:6, src/app/layout.tsx:30 | Test Rekrutmen Infarm / Test Rekrutmen — Infarm | P10 — "test" vs "tes" bercampur di layar kandidat | Tes Rekrutmen Infarm (title: `Tes Rekrutmen — Infarm`) | sedang |
| src/app/t/[token]/page.tsx:170 | Kerjakan test secara <strong>berurutan</strong>, dari nomor paling atas. Begitu sebuah test dimulai, waktunya berjalan terus sampai habis, jadi selesaikan dulu sebelum berpindah ke test berikutnya. | P5, P10 | Kerjakan tes <strong>berurutan</strong>, mulai dari nomor paling atas. Begitu tes dimulai, waktunya berjalan terus sampai habis, jadi selesaikan dulu sebelum pindah ke tes berikutnya. | sedang |
| src/app/t/[token]/page.tsx:175 | Batas waktu dihitung di server. Begitu waktu habis, jawaban Anda otomatis terkirim dan test tidak dapat dibuka lagi. Jangan menutup browser saat mengerjakan. | P9 ("server") | Waktunya dihitung oleh sistem kami, bukan oleh perangkat Anda. Begitu waktu habis, jawaban Anda terkirim otomatis dan tes tidak bisa dibuka lagi. Jangan menutup browser saat mengerjakan. | sedang |
| src/app/t/[token]/done/page.tsx:44 | Batas waktu test telah tercapai dan jawaban Anda otomatis tersimpan. | P10 ("telah tercapai") | Waktu tes sudah habis. Jawaban Anda tersimpan otomatis. | tinggi · ✅ batch 1 |
| src/app/t/[token]/done/page.tsx:51 | Masih ada {pending.length} test yang harus Anda kerjakan. | P10 (test/tes) | Masih ada {pending.length} tes yang perlu Anda kerjakan. | sedang |
| src/app/t/[token]/done/page.tsx:57 | Lanjut ke test berikutnya | P5 (tombol 4 kata), P10 | Ke tes berikutnya | sedang |
| src/app/t/[token]/done/page.tsx:63 | Seluruh rangkaian test sudah selesai dan semua jawaban Anda sudah tersimpan. Tim rekrutmen Infarm akan menghubungi Anda untuk tahap selanjutnya. Halaman ini boleh ditutup. | P5, P10 | Semua tes sudah selesai dan jawaban Anda sudah tersimpan. Tim rekrutmen Infarm akan menghubungi Anda untuk tahap berikutnya. Halaman ini boleh ditutup. | sedang |

### Formulir data diri /t/…/profile

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/t/[token]/profile/page.tsx:47 | Isi dengan data yang benar. Data ini dipakai tim rekrutmen untuk mengidentifikasi hasil test Anda. | P10 ("mengidentifikasi") | Isi dengan data yang benar. Tim rekrutmen memakainya untuk mencocokkan hasil tes dengan Anda. | tinggi · ✅ batch 1 |
| src/app/t/[token]/profile/ProfileForm.tsx:160 | Email dan nomor di atas sudah kami isi dari data lamaran Anda. <strong>Boleh Anda ubah</strong> kalau ada yang keliru — dan kalau diubah, <strong>ke situlah</strong> seluruh kabar rekrutmen berikutnya kami kirim: undangan wawancara, form lanjutan, sampai hasil akhirnya. Pastikan… | P4, P5 | Email dan nomor di atas kami ambil dari data lamaran Anda. <strong>Boleh Anda ubah</strong> kalau ada yang keliru. Semua kabar rekrutmen berikutnya (undangan interview, formulir lanjutan, sampai hasil akhir) <strong>dikirim ke email dan nomor ini</strong>, jadi pastikan keduanya benar-benar Anda pakai. | tinggi · ✅ batch 1 |
| src/app/t/[token]/profile/ProfileForm.tsx:245 | Diisi tim rekrutmen dan tidak bisa diubah di sini. Kalau ini bukan posisi yang Anda lamar, <strong>hubungi tim rekrutmen</strong> sebelum mengerjakan tesnya — jangan dilanjutkan dulu. | P4 | Diisi tim rekrutmen dan tidak bisa diubah di sini. Kalau ini bukan posisi yang Anda lamar, <strong>hubungi tim rekrutmen</strong> dulu sebelum mengerjakan tes. | tinggi · ✅ batch 1 |
| src/app/t/[token]/profile/ProfileForm.tsx:93, :94 | Gagal menyimpan data. | P8 — tidak menyebut apa yang harus dilakukan | Data belum tersimpan. Periksa koneksi Anda, lalu coba lagi. | tinggi · ✅ batch 1 |
| src/lib/profil-kandidat.ts:90 | Tuliskan pendidikan terakhir Anda pada kotak di sebelahnya. | P6 — kotaknya muncul DI BAWAH pilihan, bukan di sebelah | Tuliskan pendidikan terakhir Anda di kotak di bawah pilihan. | tinggi · ✅ batch 1 |
| src/lib/profil-kandidat.ts:87 | Pendidikan terakhir tidak dikenali. | P8 | Pilih pendidikan terakhir dari daftar. | rendah |
| src/lib/validation.ts:7 | Format tanggal YYYY-MM-DD | P9 | Tanggal lahir belum benar. | sedang |
| src/lib/validation.ts:4 | Nama minimal 3 karakter | P10 | Nama minimal 3 huruf. | sedang |
| src/lib/validation.ts:5 | Email tidak valid | P8, P10 | Alamat email belum benar. Periksa lagi penulisannya. | sedang |
| src/lib/validation.ts:6 | Nomor HP tidak valid | P8 — sebabnya (terlalu pendek) tidak disebut | Nomor HP terlalu pendek. Periksa lagi. | sedang |
| src/lib/validation.ts:4, :5, :6, +5 lagi (`.max(…)` tanpa pesan) | (pesan bawaan zod berbahasa Inggris, mis. "String must contain at most 120 character(s)") | P9 — bahasa Inggris bocor ke kandidat kalau isian terlalu panjang | Beri pesan pada tiap `.max()`, mis. `.max(120, 'Nama terlalu panjang (maksimal 120 huruf).')`, `.max(25, 'Nomor HP terlalu panjang.')`, `.max(400, 'Alamat terlalu panjang (maksimal 400 huruf).')` | sedang |
| src/app/api/candidate/[token]/profile/route.ts:18, :91 | Data diri sudah pernah dikirim. | P8 — tidak menyebut langkah berikutnya | Data diri Anda sudah tersimpan. Kembali ke halaman utama untuk mulai tes. | sedang |
| src/app/api/candidate/[token]/profile/route.ts:24 | Data tidak valid. | P8, P10 | Ada isian yang belum benar. Periksa lagi formulirnya. | rendah |

### Layar pengerjaan tes (StartPanel, runner DISC/PAPI/Belbin, AksiKirim)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/t/[token]/test/[attemptId]/StartPanel.tsx:17 | Waktu mulai berjalan begitu Anda menekan tombol di bawah dan dicatat di server. | P9 ("server") | Waktu mulai berjalan begitu Anda menekan tombol di bawah. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/StartPanel.tsx:18 | Menutup atau me-refresh halaman TIDAK mereset waktu. | P9, P10 (campur Inggris) | Menutup atau memuat ulang halaman TIDAK mengulang waktu dari awal. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/StartPanel.tsx:68 | Gagal memulai test. | P8 (awalan "Gagal memulai test" dipakai `uji/audit/runner-offline.ts`, jadi dipertahankan) | Gagal memulai test. Muat ulang halaman, lalu coba lagi. | tinggi · ✅ batch 1 |
| src/app/api/candidate/[token]/attempt/[attemptId]/start/route.ts:18, …/profile/route.ts:15, …/bagian/[nomor]/route.ts:60 | Sesi tidak valid. | P8, P9 — tampil di StartPanel/formulir/CFIT saat link mati di tengah jalan | Link ini sudah tidak berlaku. Muat ulang halaman untuk melihat keterangannya. | tinggi · ✅ batch 1 |
| src/app/api/candidate/[token]/attempt/[attemptId]/start/route.ts:24 | Lengkapi data diri terlebih dahulu. | P10 ("terlebih dahulu") | Isi formulir data diri dulu. | sedang |
| src/lib/riwayat-aturan.ts:97 | Terjadi gangguan saat menyimpan. Silakan coba lagi beberapa saat lagi. | P10 ("lagi … lagi", "Silakan") | Ada gangguan saat menyimpan. Tunggu sebentar, lalu coba lagi. | sedang |
| src/lib/candidate-session.ts:306 | Ada test lain di sesi ini yang sedang berjalan. Selesaikan dulu test itu, lalu muat ulang halaman. | P9 ("sesi") | Ada tes lain yang sedang berjalan. Selesaikan dulu tes itu, lalu muat ulang halaman. | sedang |
| src/app/t/[token]/test/[attemptId]/DiscRunner.tsx:195, PapiRunner.tsx:203, BelbinRunner.tsx:208, KraepelinGridRunner.tsx:517 | Gagal mengirim. Coba lagi. | P8 — tidak jelas apa yang gagal/apa yang ditekan | Jawaban belum terkirim. Tekan tombol kirim sekali lagi. | tinggi · ✅ batch 1 |
| src/lib/simpan-berurut.ts:33 | Koneksi terputus. Lanjutkan saja — jawaban Anda dikirim ulang otomatis begitu tersambung. | P4 | Koneksi terputus. Lanjutkan saja, jawaban Anda dikirim ulang otomatis begitu tersambung. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx:479 | Koneksi terputus. Lanjutkan saja — jawaban Anda dikirim begitu tersambung kembali. | P4 (kembar hampir sama dengan `PESAN_SIMPAN_ULANG`) | Koneksi terputus. Lanjutkan saja, jawaban Anda dikirim ulang otomatis begitu tersambung. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/PapiRunner.tsx:275 | Tekan pilihan yang sama untuk membatalkannya. Kedua pernyataan boleh terasa sama-sama cocok atau sama-sama kurang cocok — pilih yang paling mendekati. | P4, P5 | Tekan pilihan yang sama untuk membatalkannya. Kalau kedua pernyataan terasa sama-sama cocok atau sama-sama kurang cocok, pilih yang paling mendekati. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/AksiKirim.tsx:122 | {sisa} {satuan} belum terisi · tombol kirim muncul setelah semuanya lengkap · tunjukkan | P6 — tautan "tunjukkan" kabur (tunjukkan apa?) | {sisa} {satuan} belum terisi. Tombol kirim muncul setelah semuanya lengkap. · [tombol] Lihat yang kosong | sedang |
| src/app/t/[token]/test/[attemptId]/page.tsx:172 | Modul test <strong>{namaKandidat}</strong> belum tersedia. | P9 ("modul") | <strong>{namaKandidat}</strong> belum bisa dikerjakan. Hubungi tim rekrutmen Infarm. | rendah |
| src/app/t/[token]/test/[attemptId]/page.tsx:185 | Bank soal untuk test ini belum diisi. Hubungi tim rekrutmen. | P9 ("bank soal") | Soal tes ini belum siap. Hubungi tim rekrutmen Infarm. | rendah |

### Kraepelin kotak (Tes Kerja A)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx:804 | Waktu pengerjaan Anda sudah berhenti dihitung pada jawaban terakhir tadi — menunggu sebentar di layar ini tidak mengurangi nilai. | P4 | Waktu pengerjaan Anda sudah berhenti dihitung sejak jawaban terakhir. Menunggu sebentar di layar ini tidak mengurangi nilai. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx:953 | Tidak ada tombol kirim. Kerjakan terus sampai waktunya habis — jawaban Anda tersimpan satu per satu, dan pengiriman berjalan sendiri saat waktu selesai. | P4, P5 | Tidak ada tombol kirim. Kerjakan terus sampai waktunya habis. Jawaban Anda tersimpan satu per satu dan terkirim sendiri saat waktu selesai. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx:947 | Tombol ini hanya ada di latihan. Kandidat tidak punya tombol kirim — tesnya berhenti sendiri saat waktunya habis. | P4 (hanya terlihat HRD di simulasi) | Tombol ini hanya ada di latihan. Kandidat tidak punya tombol kirim; tesnya berhenti sendiri saat waktu habis. | rendah |

### CFIT (Tes Kerja B)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:568 | Tes ini belum punya pengaturan bagian dan waktunya, jadi belum bisa dikerjakan. Hubungi tim rekrutmen — mereka perlu menjalankan <code>npm run import:cfit</code> lebih dulu. | P9 (perintah terminal tampil ke pelamar!), P4 | Tes ini belum siap dikerjakan. Hubungi tim rekrutmen Infarm. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:870 | Sisa waktu bagian ini <strong>hangus</strong>, dan bagian {n} <strong>tidak bisa dibuka lagi</strong> — termasuk {belumLengkap} soal yang jawabannya belum lengkap. / … — termasuk kalau Anda ingin memeriksanya lagi nanti. | P4, P10 ("termasuk kalau Anda ingin…" janggal) | Sisa waktu bagian ini <strong>hangus</strong>, dan bagian {berjalan.nomor} <strong>tidak bisa dibuka lagi</strong>, walau Anda ingin memeriksanya nanti. {belumLengkap > 0 ? `Masih ada ${belumLengkap} soal yang jawabannya belum lengkap.` : ''} | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:880 | jawaban <strong>tidak bisa diubah lagi</strong> — termasuk {belumLengkap} soal yang jawabannya belum lengkap. | P4 | jawaban <strong>tidak bisa diubah lagi</strong>. {belumLengkap > 0 ? `Masih ada ${belumLengkap} soal yang jawabannya belum lengkap.` : ''} | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:978 | Tidak wajib — bagian berpindah sendiri saat waktunya habis. | P4 | Tidak wajib. Bagian berpindah sendiri saat waktunya habis. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:979 | Tidak wajib — jawaban terkirim sendiri saat waktunya habis. | P4 | Tidak wajib. Jawaban terkirim sendiri saat waktunya habis. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:1180 | `` `Baru terisi 1 dari ${perluHuruf} huruf — soal` `` | P4 | `` `Baru terisi 1 dari ${perluHuruf} huruf: soal` `` | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:1181 | Belum dijawab — soal | P4 | Belum dijawab: soal | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:1114 | Tonton instruksinya sampai selesai — selama Anda di layar ini, tidak ada waktu yang berkurang. Hitungannya baru mulai setelah Anda menekan tombol di bawah. | P4 | Tonton instruksinya sampai selesai. Selama Anda di layar ini, waktu belum berkurang. Hitungannya baru mulai setelah Anda menekan tombol di bawah. | tinggi · ✅ batch 1 |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:1106 | Video instruksi bagian ini belum tersedia. Perhatikan contoh pada soal pertama sebelum menjawab, dan ingat bahwa jawaban salah tidak mengurangi nilai. | P5 | Video instruksi bagian ini belum tersedia. Lihat dulu contoh di soal pertama sebelum menjawab. Jawaban salah tidak mengurangi nilai. | sedang |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:763 | Bagian {n} · {label} — {jumlah} soal. Begitu waktunya habis, … | P4 | Bagian {berjalan.nomor} · {berjalan.label} · {soalBagian.length} soal. Begitu waktunya habis, … (sisa kalimat tetap) | rendah |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:612 | Bagian {berjalan.nomor} tidak punya soal. Hubungi tim rekrutmen — bank soalnya belum lengkap. | P9 ("bank soal"), P4 | Soal bagian {berjalan.nomor} belum siap. Hubungi tim rekrutmen Infarm. | rendah |
| src/app/api/candidate/[token]/attempt/[attemptId]/bagian/[nomor]/route.ts:102 | Test ini belum punya pengaturan bagian. Hubungi tim rekrutmen. | P9 | Tes ini belum siap dikerjakan. Hubungi tim rekrutmen Infarm. | rendah |

### Halaman /s — prescreening, tes teknis, formulir data diri

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/s/[token]/page.tsx:35 | Tidak dapat melanjutkan (judul untuk SEMUA alasan, termasuk SUDAH_DIJAWAB) | P6 — kandidat yang sudah mengirim membaca judul "gagal" (masalah yang sama sudah dibereskan di /t) | Untuk alasan SUDAH_DIJAWAB: Jawaban sudah terkirim. Alasan lain tetap: Tidak dapat melanjutkan | tinggi · ✅ batch 1 |
| src/lib/screening-link.ts:740 | Tautan ini tidak lengkap atau tidak sah. Pastikan Anda membuka seluruh tautan yang dikirim tim rekrutmen Infarm. | P10 ("tidak sah") | Tautan ini tidak bisa dibuka. Pastikan Anda membuka tautan lengkap dari pesan tim rekrutmen Infarm. | tinggi · ✅ batch 1 |
| src/lib/screening-link.ts:748 | Form screening belum siap dipakai. Silakan hubungi tim rekrutmen Infarm. | P6 — juga tampil untuk formulir data diri & tes teknis, bukan cuma screening | Formulir ini belum siap diisi. Silakan hubungi tim rekrutmen Infarm. | tinggi · ✅ batch 1 |
| src/app/s/[token]/page.tsx:43 | Anda menyatakan tidak bersedia dengan SoW; jawaban Anda tetap diterima dan ditinjau tim rekrutmen. | P10 ("tidak bersedia dengan SoW") | Anda memilih tidak menyetujui SoW. Jawaban Anda tetap kami terima dan akan ditinjau tim rekrutmen. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:642 | Jawaban Anda tetap terkirim, beserta keterangan bahwa Anda tidak bersedia dengan SoW. Setelah ini tautan tidak bisa dibuka lagi. Yakin? | P10, P5 | Jawaban Anda tetap terkirim, dengan catatan Anda tidak menyetujui SoW. Sesudah ini tautan tidak bisa dibuka lagi. Lanjutkan? | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:646 | Kalau ternyata salah tekan, hubungi tim rekrutmen — mereka masih bisa menerbitkan tautan baru. | P4, P10 ("menerbitkan") | Kalau salah tekan, hubungi tim rekrutmen. Mereka masih bisa mengirim tautan baru. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:374 | Halaman ini sudah tidak perlu dibuka lagi. Jawaban yang sudah dikirim tidak bisa diubah dari sini — hubungi tim rekrutmen kalau ada yang perlu dikoreksi. | P4 | Halaman ini boleh ditutup. Jawaban yang sudah dikirim tidak bisa diubah di sini. Kalau ada yang perlu dikoreksi, hubungi tim rekrutmen. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:412 | Isian tersimpan sementara setiap pindah langkah — kalau halaman tertutup, buka lagi tautannya untuk melanjutkan. | P4 | Isian tersimpan sementara setiap pindah langkah. Kalau halaman tertutup, buka lagi tautannya untuk melanjutkan. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:283, :285 | Isian belum tersimpan sementara — jangan tutup halaman ini. | P4 | Isian belum tersimpan sementara. Jangan tutup halaman ini dulu. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:264 | Ada isian yang belum benar di langkah ini. | P8 — tidak menunjuk ke mana harus melihat | Ada isian yang belum benar di langkah ini. Periksa keterangan merah di atas. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:317 | Pengiriman gagal. Coba lagi. | P8 | Jawaban belum terkirim. Coba tekan tombolnya sekali lagi. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:324 | Sambungan terputus. Jawaban Anda belum terkirim — coba lagi. | P4 | Sambungan terputus, jawaban Anda belum terkirim. Periksa internet Anda, lalu coba lagi. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:352 | Tindakan gagal. Coba lagi. | P6, P8 ("tindakan" kabur) | Pilihan Anda belum terkirim. Coba lagi. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:361 | Sambungan terputus. Coba lagi. | P8 | Sambungan terputus, pilihan Anda belum terkirim. Periksa internet Anda, lalu coba lagi. | sedang |
| src/app/s/[token]/FormScreeningKandidat.tsx:743 | <strong>Bagian ini ujian tulis.</strong> Jawabannya dibaca langsung oleh tim rekrutmen — tulis selengkap yang Anda perlukan. Kalau ada yang meminta tautan (portofolio, contoh pekerjaan), pastikan… | P4, P10 ("kalau ada yang meminta") | <strong>Bagian ini ujian tulis.</strong> Jawabannya dibaca langsung oleh tim rekrutmen, jadi tulis selengkap yang Anda perlukan. Kalau soalnya meminta tautan (portofolio, contoh pekerjaan), pastikan tautannya bisa dibuka orang lain. | tinggi · ✅ batch 1 |
| src/app/s/[token]/FormScreeningKandidat.tsx:477 | Daftar jenjang jabatan dan posisi belum tersedia, jadi kedua isian itu dilewati. Posisi yang Anda lamar sudah kami catat dari lamaran Anda. | P9 — keadaan internal yang tidak perlu diketahui pelamar; kotak amber terbaca seperti masalah | Jenjang jabatan dan posisi tidak perlu diisi. Posisi yang Anda lamar sudah kami catat dari lamaran Anda. | sedang |
| src/app/s/[token]/FormScreeningKandidat.tsx:681 | Kalau ada yang tidak jelas, balas saja pesan WhatsApp dari tim rekrutmen Infarm. | P6 — tautan tes teknis & prescreening mode aplikasi juga dikirim lewat EMAIL; ajakan balas WA menunjuk pesan yang tidak ada | Kalau ada yang tidak jelas, balas pesan berisi tautan ini, atau hubungi tim rekrutmen Infarm. | sedang |
| src/app/s/[token]/FormScreeningKandidat.tsx:111 (`KAKI_DATA_DIRI`) | Jika ada pertanyaan, balas email undangan ini atau hubungi tim rekrutmen. | P6 — "email undangan ini" padahal sedang di halaman web; undangan bisa lewat WA | Ada pertanyaan? Balas pesan undangan interview Anda, atau hubungi tim rekrutmen. | sedang |
| src/app/s/[token]/FormScreeningKandidat.tsx:1097 | Belum terbaca sebagai angka rupiah. | P8 — tidak menyebut cara benar | Tulis angkanya saja, mis. 15000000. | sedang |
| src/app/s/[token]/FormScreeningKandidat.tsx:1129, :1138 | dari — mis. 8000000 / sampai — mis. 12000000 | P4 | dari, mis. 8000000 / sampai, mis. 12000000 | rendah |
| src/lib/screening.ts:1421 | Tautannya belum bisa dibuka. Tempelkan alamat lengkapnya, mis. https://drive.google.com/… — satu tautan saja, tanpa keterangan tambahan. | P6 ("belum bisa dibuka" padahal artinya alamat tidak terbaca), P4 | Alamat tautannya belum benar. Tempelkan satu alamat lengkap, mis. https://drive.google.com/…, tanpa keterangan tambahan. | tinggi · ✅ batch 1 |
| src/lib/screening.ts:1253 | Alamat email sepertinya belum benar. Ke alamat inilah link tes nanti dikirim. | P6 — kalimat kedua salah untuk formulir data diri (yang dikirim bukan link tes) | Alamat email belum benar. Periksa lagi penulisannya, mis. nama@gmail.com. | sedang |
| src/lib/screening.ts:1396 | Jawabannya terlalu panjang. | P8 — batasnya tidak disebut | Jawabannya terlalu panjang (maksimal 500 huruf). | rendah |
| src/lib/screening.ts:1399 | Jawabannya terlalu panjang. | P8 | Jawabannya terlalu panjang (maksimal 5.000 huruf). | rendah |
| src/lib/screening.ts:1243 | Nama terlalu panjang. | P8 | Nama terlalu panjang (maksimal 200 huruf). | rendah |
| src/lib/screening.ts:1273 | `b.sebutan + ' "' + b.nilai + '" tidak ada di daftar lowongan.'` | P8 — tidak menyebut tindakan | `b.sebutan + ' "' + b.nilai + '" tidak ada di daftar. Pilih salah satu dari daftar.'` | rendah |
| src/app/api/screening/[token]/route.ts:136 | Data yang dikirim tidak dikenali. | P8, P9 | Jawaban tidak terbaca. Muat ulang halaman, lalu kirim lagi. | rendah |
| src/lib/whatsapp.ts:87 (dipakai juga layar HRD) | Ini sepertinya bukan nomor ponsel — nomor telepon rumah atau kantor tidak bisa dikirimi WhatsApp. | P4 | Ini sepertinya bukan nomor ponsel. Nomor telepon rumah atau kantor tidak bisa dikirimi WhatsApp. | sedang |
| src/lib/whatsapp.ts:97 (dipakai juga layar HRD) | `` `Panjang nomornya tidak wajar (${nasional.length} angka setelah kode negara; ponsel Indonesia 9–12).` `` | P9 ("setelah kode negara"), P6 — angkanya tidak cocok dengan yang diketik kandidat (yang menulis 08…) | `` `Panjang nomornya tidak wajar. Nomor ponsel Indonesia 10–13 angka kalau diawali 08.` `` | sedang |

### Lain-lain (_ui, beranda, metadata)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/_ui/BannerVersi.tsx:27 | Versi baru aplikasi sudah tersedia. Simpan dulu isian Anda — salin jawaban yang panjang, karena isian yang belum dikirim bisa hilang — lalu muat ulang halaman. | P4, P5 (dua dash dalam satu kalimat) | Versi baru aplikasi sudah tersedia. Simpan dulu isian Anda: salin jawaban yang panjang, karena isian yang belum dikirim bisa hilang. Setelah itu muat ulang halaman. | tinggi · ✅ batch 1 |
| src/app/layout.tsx:31 | Platform test rekrutmen online Infarm | P1 ("platform"), P10 | Tes rekrutmen online Infarm | rendah |
| src/app/page.tsx:8 | Kandidat mengakses test melalui link undangan yang dikirim terpisah. Halaman ini bukan pintu masuk test. | P10 | Tes dibuka lewat link undangan yang dikirim ke kandidat. Halaman ini bukan tempat mengerjakan tes. | rendah |

Ada ±8 temuan rendah lain dengan pola P5, P9, P10 di `src/app/t/[token]/test/[attemptId]/KraepelinRunner.tsx` (bentuk kolom, sedang dimatikan; mis. :536 paragraf tiga kalimat soal papan ketik layar, :169) dan di pesan route `answer` yang praktis tidak pernah tampil ("Payload tidak valid." di answer/route.ts:63 — P9, hanya kalau API dipanggil langsung).

## Area B — Surat, WhatsApp, dan halaman user departemen (/u)

> Dicek: ±190 teks · Perlu diubah: 29 · Terkunci: 21
>
> Hitungan pola: P1 0, P2 0, P3 0, P4 12, P5 4, P6 2, P7 0, P8 5, P9 0, P10 12
>
> Cakupan: `src/app/u/**`, `src/app/api/u/**`, dan teks di `src/lib` yang sampai ke penerima surat/WA atau ke layar /u (termasuk pesan galat nomor dari `bacaNomor()`, yang juga tampil ke kandidat di formulir /s). Pesan validasi template yang hanya dibaca HRD (di `template-kiriman.ts`, `template-wa.ts`, `kiriman.ts`, `hasil-link.ts`, `undangan-interview.ts`) tidak diaudit di sini.

### Halaman hasil user `/u/[token]`

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/u/[token]/page.tsx:614 | Belum ada hasil yang bisa ditampilkan. Kalau kandidatnya baru saja mengerjakan tes, hasilnya menyusul — tautan ini akan menampilkannya sendiri tanpa perlu tautan baru. | P4, P5 | Belum ada hasil yang bisa ditampilkan. Kalau kandidat baru selesai tes, hasilnya akan muncul sendiri di halaman ini. | tinggi · ✅ batch 1 |
| src/app/u/[token]/page.tsx:613 | Belum ada hasil yang dikirimkan lewat tautan ini. Tim rekrutmen akan mengirimkannya — tautannya tetap sama. | P4, P10 | Belum ada hasil yang dikirim lewat tautan ini. Begitu tim rekrutmen mengirimnya, hasilnya muncul di tautan yang sama. | tinggi · ✅ batch 1 |
| src/app/u/[token]/page.tsx:621 | Hasil tes yang ditampilkan adalah yang dikirimkan kepada Anda. Kalau ada hasil tahap berikutnya, tim rekrutmen akan mengirimkannya — tautannya tetap sama. | P4, P10 | Halaman ini menampilkan hasil tes yang dikirim kepada Anda. Hasil tahap berikutnya akan dikirim tim rekrutmen lewat tautan yang sama. | tinggi · ✅ batch 1 |
| src/app/u/[token]/page.tsx:622 | Kalau ada hasil tahap berikutnya, halaman ini akan menampilkannya sendiri — tautannya tetap sama. | P4 | Hasil tahap berikutnya akan muncul sendiri di halaman ini, lewat tautan yang sama. | tinggi · ✅ batch 1 |
| src/app/u/[token]/page.tsx:233 | (judul "Tautan tidak dikenali") Tautan ini sudah tidak ada. Hubungi tim rekrutmen Infarm kalau Anda masih memerlukannya. | P6 | Tautan ini tidak bisa dibuka. Coba buka langsung dari email yang Anda terima, atau hubungi tim rekrutmen Infarm. | sedang |

### Tab "Penilaian interview" di /u (Lembar Kandidat)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/u/[token]/PenilaianInterview.tsx:113 | Isi sesudah interview. Penilaian Anda dibaca tim rekrutmen sebelum hasil akhir ditetapkan, dan bisa diubah sampai saat itu. Penilaian penilai lain baru terlihat setelah Anda mengirim penilaian. | P5, P10 | Isi sesudah interview. Tim rekrutmen membaca penilaian Anda sebelum menetapkan hasil akhir, dan Anda bisa mengubahnya sampai saat itu. Penilaian dari penilai lain baru terlihat setelah Anda mengirim. | tinggi · ✅ batch 1 |
| src/app/u/[token]/PenilaianInterview.tsx:105 | Penilaian ditutup — tim rekrutmen sudah menetapkan hasil akhir interview. Penilaian di bawah tetap bisa dibaca sampai tautan ini berhenti berlaku. | P4 | Penilaian sudah ditutup karena tim rekrutmen menetapkan hasil akhir interview. Penilaian di bawah tetap bisa dibaca selama tautan ini berlaku. | tinggi · ✅ batch 1 |
| src/app/u/[token]/PenilaianInterview.tsx:191 | Bisa diubah sampai tim rekrutmen menetapkan hasil akhir. Perubahan terlihat oleh tim rekrutmen beserta nilai sebelumnya. | P10 | Bisa diubah sampai tim rekrutmen menetapkan hasil akhir. Tim rekrutmen bisa melihat setiap perubahan beserta isi sebelumnya. | tinggi · ✅ batch 1 |
| src/lib/lembar-kandidat.ts:166 | Penilaian sudah ditutup — tim rekrutmen sudah menetapkan hasil akhir interview. | P4 | Penilaian sudah ditutup karena tim rekrutmen menetapkan hasil akhir interview. | tinggi · ✅ batch 1 |
| src/app/u/[token]/PenilaianInterview.tsx:70 | Penilaian gagal dikirim. Coba lagi sebentar lagi. | P8 | Penilaian gagal dikirim. Periksa koneksi internet, lalu coba lagi. | sedang |
| src/app/api/u/[token]/penilaian/route.ts:54 | Isian tidak terbaca. | P8 | Isian tidak terbaca. Muat ulang halaman, lalu kirim lagi. | sedang |
| src/app/api/u/[token]/penilaian/route.ts:50 | Tautan ini tidak memuat penilaian interview. | P8 | Tautan ini tidak bisa dipakai untuk mengisi penilaian interview. Hubungi tim rekrutmen Infarm. | rendah |

### Email hasil tes ke user (`kirimHasilKeUser`)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/mailer.ts:920 | Tautannya sama dengan yang kami kirim sebelumnya, dan sekarang sudah memuat seluruh hasil yang tersedia — termasuk yang terdahulu: | P4, P5 | Tautannya sama dengan kiriman sebelumnya, dan sekarang memuat semua hasil yang sudah ada, termasuk yang lama: | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:914 | \`Ada hasil tambahan untuk kandidat ${args.namaKandidat}${posisi}:\` (hasilnya "…untuk kandidat X untuk posisi Y") | P10 | \`Ada hasil tambahan kandidat ${args.namaKandidat}${posisi}:\` | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:929 | PENTING — cara membaca angkanya: | P4 | Cara membaca angkanya (penting): | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:925 | Tautan ini tidak memerlukan login. Bapak/Ibu bisa membukanya langsung. | P10 | Tautan ini bisa dibuka langsung, tanpa login. | sedang |

### Email internal jadwal interview (ke user departemen / pewawancara / HRD)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/mailer.ts:745 | Lembar kandidat — hasil tes, dan tempat Anda mengisi penilaian sesudah interview: | P4 | Lembar kandidat berisi hasil tes dan tempat Anda mengisi penilaian sesudah interview: | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:749 | Tautan ini tidak memerlukan login dan khusus untuk Anda — penilaian yang diisi lewat tautan ini tercatat atas nama Anda. Mohon tidak diteruskan kepada orang lain. | P4, P5 | Tautan ini bisa dibuka tanpa login dan khusus untuk Anda. Penilaian yang diisi lewat tautan ini tercatat atas nama Anda. Mohon tidak diteruskan kepada orang lain. | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:765 | Jadwal interview berikut telah DIUBAH. Undangan pembaruan sudah dikirim ke kandidat yang bersangkutan. | P10 | Jadwal interview berikut DIUBAH. Undangan dengan jadwal baru sudah dikirim ke kandidat. | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:768 | Anda dijadwalkan mengikuti interview berikut. Undangannya sudah dikirim ke kandidat yang bersangkutan. | P10 | Anda dijadwalkan mengikuti interview berikut. Undangannya sudah dikirim ke kandidat. | tinggi · ✅ batch 1 |
| src/lib/mailer.ts:766 | Jadwal interview berikut telah DIUBAH. Kandidat dikabari tim rekrutmen secara terpisah. | P10 | Jadwal interview berikut DIUBAH. Tim rekrutmen mengabari kandidat secara terpisah. | sedang |
| src/lib/mailer.ts:777 | Jadwalnya terlampir sebagai berkas kalender — silakan tambahkan ke kalender Anda lewat tombol yang muncul di atas pesan ini. | P4 | Jadwalnya terlampir sebagai berkas kalender. Tambahkan ke kalender Anda lewat tombol yang muncul di atas pesan ini. | sedang |
| src/lib/mailer.ts:779 | Apabila berhalangan, mohon segera kabari tim rekrutmen agar dijadwalkan ulang. | P10 | Kalau berhalangan, segera kabari tim rekrutmen supaya interviewnya dijadwalkan ulang. | rendah |
| src/lib/mailer.ts:722 | \`Perkiraan: ${args.menit} menit\` | P6 | \`Perkiraan durasi: ${args.menit} menit\` | rendah |

### Email undangan interview ke kandidat (bagian tetap di luar template HRD)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/surat-interview.ts:89 | Sebelum hari tersebut, mohon Bapak/Ibu melengkapi formulir data kandidat melalui tautan berikut: | P10 | Sebelum hari interview, mohon Bapak/Ibu melengkapi formulir data kandidat di tautan berikut: | tinggi · ✅ batch 1 |
| src/lib/surat-interview.ts:106 | Jadwal interview Bapak/Ibu di Infarm mengalami perubahan. Berikut jadwal yang berlaku sekarang. | P10 | Jadwal interview Bapak/Ibu di Infarm berubah. Berikut jadwal yang baru. (awalan "Jadwal interview Bapak/Ibu" wajib tetap — dicek `cek:surat` baris 249 & 271) | tinggi · ✅ batch 1 |

### Pesan galat nomor WhatsApp (`bacaNomor()` — tampil ke kandidat di /s dan ke HRD)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/whatsapp.ts:60 | Nomor memuat huruf atau tanda yang tidak dikenal. Periksa lagi. | P8 | Nomor memuat huruf atau tanda yang tidak bisa dibaca. Tulis angkanya saja, misalnya 0812 3456 7890. | tinggi · ✅ batch 1 |
| src/lib/whatsapp.ts:87 | Ini sepertinya bukan nomor ponsel — nomor telepon rumah atau kantor tidak bisa dikirimi WhatsApp. | P4 | Ini sepertinya bukan nomor ponsel. Nomor telepon rumah atau kantor tidak bisa dikirimi WhatsApp. | tinggi · ✅ batch 1 |
| src/lib/whatsapp.ts:97 | \`Panjang nomornya tidak wajar (${nasional.length} angka setelah kode negara; ponsel Indonesia 9–12).\` | P8 | \`Panjang nomornya tidak wajar: ${nasional.length} angka setelah kode negara, padahal nomor ponsel Indonesia 9–12 angka. Periksa lagi.\` | sedang |

## Area C — Halaman HRD harian & kerangka

> Dicek: ±900 teks · Perlu diubah: 96 · Terkunci: 14
>
> Hitungan pola: P1 0, P2 0, P3 0, P4 74, P5 17, P6 16, P7 0, P8 5, P9 13, P10 20
>
> Catatan umum: tidak ada klise AI (P1/P2) maupun sapaan campur (P7) di area ini — semuanya "Anda". Masalah utamanya dua: (1) em dash dipakai sebagai sambungan kalimat hampir di setiap keterangan, dan (2) sejumlah teks **sudah tidak cocok dengan perilaku aplikasi sekarang** (P6) — menyebut tombol, tab, atau akibat yang sudah berubah. Yang kedua didahulukan.

### Progress rekrutmen — teks yang tidak cocok lagi dengan perilakunya

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/lamaran/LamaranList.tsx:4897 | `Link baru ${…} BELUM dikirim, dan link lamanya sudah mati. ` + 'Kirim lewat "Lihat link tes" di barisnya, atau sesuaikan lagi nanti.' | P6 — baris ini punya tombol utama "Kirim link baru"; mengirim manual dari "Lihat link tes" tidak melepas lencana merah (CLAUDE.md, 9b). "sesuaikan lagi nanti" kabur | `Link baru ${kirimFor.ulang.nama} BELUM dikirim, dan link lamanya sudah mati. Kirim lewat tombol “Kirim link baru” di barisnya.` | tinggi · ✅ batch 1 |
| src/app/hrd/lamaran/LamaranList.tsx:5510 | Tautan formnya berlaku {undanganMassalHari} hari, dan **tautan form sebelumnya (kalau ada) akan mati**. Dikirim satu per satu; yang gagal disebut namanya. | P6 — sejak 28 Okt `siapkanFormulir()` memakai tautan yang SAMA dan tidak mematikan apa pun; kalimat ini menakut-nakuti HRD dengan akibat yang tidak terjadi | Tautan form baru berlaku {undanganMassalHari} hari. Kandidat yang belum mengisi form menerima tautan yang sama seperti sebelumnya (tidak ada yang dimatikan); yang sudah mengisi tidak dikirimi form lagi. Dikirim satu per satu; yang gagal disebut namanya. | tinggi · ✅ batch 1 |
| src/app/hrd/lamaran/LamaranList.tsx:5784 | Tautan ini membuka **pertanyaan screening** — beserta SoW, kalau lowongannya memakainya. … Jawabannya ditinjau dulu sebelum link tes dikirim. | P6, P4 — panel ini hanya dibuka dari tombol "Kirim tautan ujian" (tab Tes teknis), jadi isinya ujian tulis, bukan screening + SoW, dan link tes sudah lama terkirim | Tautan ini membuka **ujian tulis** untuk orang ini. Soalnya diambil dari **lowongan yang dilamar**, jadi pelamar untuk lowongan berbeda menerima soal yang berbeda. | tinggi · ✅ batch 1 |
| src/app/hrd/lamaran/LamaranList.tsx:6054 | …**Bukan penghalang** — tutup panel ini, centang kotak di baris orangnya, lalu pakai **“Kirim form screening lewat email…”** di bilah yang muncul. … Menyalinnya tangan tidak meninggalkan catatan apa pun. | P6, P4, P5 — tombol massal di tab Tes teknis bernama "Kirim tautan ujian…"; tombol yang disebut tidak pernah muncul | Nomornya tidak bisa dipakai membuka WhatsApp ({nomor.alasan}). Kirim lewat email saja: tutup panel ini, centang baris orangnya, lalu pakai **“Kirim tautan ujian…”** di bilah yang muncul. Lewat email pengirimannya tercatat, dan yang gagal masuk ke “Surat belum terkirim”. | tinggi · ✅ batch 1 |
| src/app/hrd/lamaran/page.tsx:1233 | `${baru} belum ditangani dari ${items.length} dimuat · penarikan terakhir …` | P6, P9 — sejak daftar diambil per halaman, `items` hanya satu halaman satu tab; "3 belum ditangani dari 20 dimuat" terbaca seperti jumlah seluruh Inbox. "dimuat" istilah program | `${baru} belum ditangani di halaman ini · penarikan email terakhir ${formatDateTime(state.lastRunAt)}${state.lastError ? ' (gagal)' : ''}` (dan cabang tanpa penarikan: `${baru} belum ditangani di halaman ini.`) | tinggi · ✅ batch 1 |
| src/app/hrd/lamaran/page.tsx:1253 | **Surat penolakan menyala** · Menandai tidak lolos akan mengirimkan email ke pelamar | P6 — sejak 21 Okt jendela Tidak lolos punya pilihan Email / WhatsApp / Tidak dikabari; email hanya berangkat kalau Email dipilih | **Surat penolakan menyala** · Tidak lolos yang dikabari lewat Email langsung dikirimi surat | sedang |
| src/app/hrd/lamaran/page.tsx:1250 | title="Menandai pelamar tidak lolos — di halaman ini maupun setelah tes — mengirim surat pemberitahuan ke alamat pelamar, dan surat yang sudah terkirim tidak bisa ditarik kembali. …" | P6, P4, P5 — sama dengan baris di atas; dua dash dalam satu kalimat | Kalau Tidak lolos dikabari lewat Email, surat pemberitahuan langsung berangkat ke pelamar, dan surat yang sudah terkirim tidak bisa ditarik. Alasan yang dipilih tidak ikut dikirim; itu tetap catatan internal. | sedang |
| src/app/hrd/lamaran/TambahManual.tsx:709 | Tesnya dibaca dari posisi yang dipilih di atas, tidak dicentang satu per satu — sama seperti tombol “Kirim link tes” di tab Lolos CV. | P6, P4 — tombolnya sekarang "Kirim link psikotes" di tab Psikotes (sejak 20 Okt) | Tesnya mengikuti paket posisi yang dipilih di atas, tidak dicentang satu per satu, sama seperti tombol “Kirim link psikotes” di tab Psikotes. | sedang |
| src/app/hrd/lamaran/TambahManual.tsx:861 | Tulisan {PENANDA_LINK} diganti tautan tes yang sebenarnya saat dikirim — **jangan dihapus**. Nama, posisi, daftar tes, dan tanggal berlakunya sudah terisi dari isian di atas; … | P6, P4 — naskah undangan tidak lagi menyebut daftar tes maupun tanggal berlaku (keputusan HRD 7 & 14 Sep: nama tes disamarkan, tenggat ditulis "24 jam") | Tulisan {PENANDA_LINK} diganti tautan tes yang sebenarnya saat dikirim, jadi **jangan dihapus**. Nama dan posisi sudah terisi dari isian di atas; kalau salah satunya diubah, naskah ini ikut menyesuaikan selama Anda belum menyuntingnya. | sedang |
| src/app/hrd/KandidatTable.tsx:195 | Belum ada sesi test. Link test dibuat di halaman Progress rekrutmen, tab &ldquo;Lolos CV&rdquo;. | P6, P9 — link psikotes sekarang dikirim dari tab Psikotes; "sesi test" istilah program | Belum ada kandidat yang dikirimi link tes. Link tes dikirim dari Progress rekrutmen, tab &ldquo;Psikotes&rdquo;. | sedang |
| src/app/hrd/lamaran/SuntingLamaran.tsx:279 | …Kalau linknya perlu dikirim ulang, pakai tombol **Lihat link tes** di tab Psikotes — bukan menerbitkan link baru. | P6, P4 — untuk mengirim ke alamat yang baru dibetulkan, tombol yang tepat "Kirim ulang undangan" (link sama, alamat dibaca ulang); "Lihat link tes" cuma menampilkan | Orang ini sudah punya sesi tes. Alamat barunya dipakai untuk surat **berikutnya**; undangan yang terlanjur berangkat ke alamat lama tidak bisa ditarik. Untuk mengirim ulang ke alamat baru, pakai **Kirim ulang undangan** di tab Psikotes (link yang sama, bukan link baru). | sedang |
| src/app/hrd/surat/SuratList.tsx:205 | Link baru sudah terbit tapi suratnya tetap gagal. Salin sekarang — link ini tidak akan ditampilkan lagi: | P6, P4 — sejak 7 Sep link tes bisa ditampilkan ulang lewat "Lihat link tes" | Link baru sudah terbit, tapi suratnya tetap gagal. Salin dan kirim sendiri, atau buka lagi nanti lewat “Lihat link tes” di tab Psikotes: | sedang |
| src/lib/labels.ts:275 | 'Ditahan dan belum ditutup — baik yang ditunda di tahap CV maupun yang disimpan sebagai pembanding. Bisa dibuka kembali kapan pun.' | P6, P4 — sejak 21 Okt Cadangan penanda umum di tab mana pun, bukan hanya CV/pembanding | 'Ditahan di tahap mana pun, belum ditutup. Tahapnya tertulis di tiap baris, dan bisa dibuka kembali kapan saja.' | sedang |
| src/app/hrd/lamaran/SuntingLamaran.tsx:263 | Lamaran ini tercatat berasal dari **{lamaran.source}**, yang ditetapkan aplikasi sendiri dan tidak ada di daftar pilihan. Menyimpan formulir ini akan menggantinya … | P9 — menampilkan nama enum mentah (mis. `MANUAL`) | Lamaran ini tercatat berasal dari **{LABEL_SUMBER[lamaran.source]}**, yang ditetapkan aplikasi dan tidak ada di daftar pilihan. Kalau disimpan, sumbernya diganti dengan pilihan di kotak “Dari mana pelamarnya datang”. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:6029 | Tautan ini **tidak bisa ditampilkan lagi** setelah panel ditutup — yang tersimpan hanya sidiknya. Kalau hilang, terbitkan yang baru. | P9, P4 — "sidik" istilah teknis yang tidak dibutuhkan HRD | Tautan ini **tidak ditampilkan lagi** setelah panel ditutup. Kalau hilang, terbitkan yang baru. | sedang |

### Progress rekrutmen — keterangan tab & lencana

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/labels.ts:221 | 'Lamaran yang CV-nya belum diputuskan. Yang lolos dipindahkan ke Lolos CV — posisinya dipetakan saat itu, sekali saja.' | P4, P10 — "sekali saja" ganjil | 'Lamaran yang CV-nya belum diputuskan. Yang lolos dipindah ke Lolos CV sekaligus dipetakan posisinya.' | sedang |
| src/lib/labels.ts:227 | '…“Lanjut ke psikotes” hanya memindahkan kandidat — tidak mengirim apa pun.' | P4 | 'Posisi sudah dipetakan. Kirim prescreening (beserta SoW) dari sini, lalu tinjau jawabannya. “Lanjut ke psikotes” hanya memindahkan kandidat, tidak mengirim apa pun.' | sedang |
| src/lib/labels.ts:247 | 'Lolos tahap sebelumnya — tes teknis, psikotes, atau langsung dari Lolos CV kalau lowongannya tidak memakai keduanya. Atur jadwal, kirim undangannya ke kandidat & pewawancara, beserta form data diri.' | P4, P5 — "beserta form data diri" terbaca ikut ke pewawancara | 'Lolos tahap sebelumnya (tes teknis, psikotes, atau langsung dari Lolos CV kalau lowongannya tanpa keduanya). Atur jadwal, lalu kirim undangan ke kandidat (beserta form data diri) dan ke pewawancara.' | sedang |
| src/lib/labels.ts:281 | 'Kandidat yang mengundurkan diri — di tahap mana pun, termasuk yang menolak penawaran. Sengaja terpisah dari Tidak lolos: orang ini kita inginkan, dia yang tidak mau. …' | P4, P5 | 'Kandidat yang mundur di tahap mana pun, termasuk yang menolak penawaran. Dipisah dari Tidak lolos karena di sini kandidatnya yang tidak mau. Tahapnya tertulis di tiap baris.' | sedang |
| src/lib/labels.ts:110 | 'Lolos screening — belum dibuatkan link' | P4 | 'Lolos screening, link belum dibuat' | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:298 | 'Lolos — sudah dibuatkan link' | P4 | 'Lolos, link sudah dibuat' | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:6247 | 'langsung dari Lolos CV — lowongan tanpa prescreening' | P4 | 'langsung dari Lolos CV (lowongan tanpa prescreening)' | rendah |

### Progress rekrutmen — kabar, bilah massal, dan jendela

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/lamaran/LamaranList.tsx:4854 | Link yang sekarang akan **langsung berhenti bekerja**. Kalau kandidat menyimpannya, dia perlu link yang baru. Progres dan jawaban yang sudah masuk tidak hilang. Sesudahnya jendela kirim (email atau antrean WhatsApp) terbuka — sampai link barunya terkirim, barisnya berlencana merah “link baru belum dikirim”. | P5, P4 | Link yang sekarang **langsung mati**, jadi kandidat butuh link yang baru. Jawaban yang sudah masuk tidak hilang. Sesudah ini jendela kirim (email atau antrean WhatsApp) terbuka. Sampai link barunya terkirim, barisnya berlencana merah “Link baru belum dikirim”. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:4874 | `Tes ${…} disesuaikan (${…}) dan LINK BARU diterbitkan — ` + 'link lamanya sudah tidak berlaku. Kirim link barunya ke kandidat.' | P4, P10 (huruf besar seperti berteriak) | `Tes ${sesuaikanFor.nama} disesuaikan (${bagian.join('; ')}) dan link baru diterbitkan. Link lamanya sudah mati, jadi kirim link barunya ke kandidat.` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:1482 | **Link tesnya tidak berubah** — yang lama tetap berlaku, tidak ada yang diterbitkan dan tidak ada yang dimatikan. Alamatnya dibaca ulang, jadi kalau baru dibetulkan lewat “Ubah data”, surat ini yang berangkat ke alamat barunya. | P4, P5 | **Link tesnya tetap yang lama**: tidak ada link baru dan tidak ada yang dimatikan. Kalau alamatnya baru dibetulkan lewat “Ubah data”, surat ini berangkat ke alamat yang baru. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2183 | `Undangan tes dikirim ulang ke ${json.tujuan}. Link yang dipakai tetap yang lama — ` + 'kalau kandidat sudah menerima yang pertama, keduanya membuka tes yang sama.' | P4 | `Undangan tes dikirim ulang ke ${json.tujuan}. Linknya tetap yang lama, jadi surat pertama dan kedua membuka tes yang sama.` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2188 | `Undangannya tetap tidak terkirim ke ${json.tujuan}. ${json.alasan ?? ''} ` + 'Kegagalan ini tercatat di “Surat belum terkirim”.' | P8 — tidak bilang langkah berikutnya | `Undangan ke ${json.tujuan} masih gagal terkirim. ${json.alasan ?? ''} Kegagalannya tercatat di “Surat belum terkirim” dan bisa dikirim ulang dari sana.` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2286 | `Sesi ${…} dibuka kembali sampai ${…}. Link yang sudah dipegang kandidat berlaku lagi — ` + 'tidak ada surat baru yang dikirim, jadi kabari sendiri kalau perlu. ' + … | P4 | `Sesi ${bukaLamaran.applicantName ?? bukaLamaran.applicantEmail} dibuka kembali sampai ${waktuTampil(json.expiresAt as string)}. Link yang sudah dipegang kandidat berlaku lagi. Aplikasi tidak mengirim surat baru, jadi kabari kandidatnya sendiri kalau perlu. Yang bisa dikerjakan: ${terbuka.join(', ')}.` + (tertutup.length > 0 ? ` Tetap tertutup: ${tertutup.join(', ')}.` : '') | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:5215 | Link yang **sudah dipegang kandidat** berlaku lagi. Tidak ada link baru, dan tidak ada surat yang dikirim aplikasi — kabari sendiri lewat WhatsApp atau email. | P4 | Link yang **sudah dipegang kandidat** berlaku lagi. Tidak ada link baru dan aplikasi tidak mengirim surat, jadi kabari kandidatnya sendiri lewat WhatsApp atau email. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:5264 | **Tetap tertutup:** {…} — sudah dikerjakan atau waktunya habis. Ini tidak bisa dilonggarkan: skor CFIT dan Kraepelin dibandingkan antar kandidat, dan waktu tambahan mengubah angkanya tanpa memunculkan apa pun. Kalau perlu diulang dari awal, buatkan **sesi baru** — hasil lamanya tetap tersimpan. | P4, P5, P10 ("tanpa memunculkan apa pun") | **Tetap tertutup:** {bukaKeadaan.tetapTertutup.join(', ')} (sudah dikerjakan atau waktunya habis). Tes ini tidak bisa dibuka lagi: skor CFIT dan Kraepelin dibandingkan antar kandidat, dan waktu tambahan mengubah angkanya. Kalau perlu mengulang dari awal, buatkan **sesi baru**; hasil lamanya tetap tersimpan. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:5315 | Tercatat beserta nama Anda. Pertanyaan “kenapa dia boleh” datang berbulan-bulan kemudian, dan catatan ini satu-satunya yang menjawabnya. | P5 (menjelaskan "kenapa" panjang di layar) | Tercatat beserta nama Anda, supaya bisa dijawab kalau nanti ada yang bertanya kenapa dia diberi kesempatan ini. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:5159 | Ini **link yang sama** dengan yang sudah dikirim — bukan link baru. Yang lama tetap berlaku, dan tidak ada yang dimatikan. | P4 | Ini **link yang sama** dengan yang sudah dikirim, bukan link baru. Tidak ada yang dimatikan. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:4272 | 'Yang bisa diubah di sini hanya keterangan yang diketik orang. Tahap, sesi tes, dan jawaban kandidat tidak ikut — masing-masing punya tombolnya sendiri.' | P6, P4 — "keterangan yang diketik orang" kabur | 'Yang bisa diubah di sini hanya data lamaran: nama, kontak, tanggal, lowongan, sumber, dan catatan. Tahap, sesi tes, dan jawaban kandidat diubah lewat tombolnya masing-masing.' | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:4801 | `${n} kandidat dipindahkan. Tidak ada pesan yang dikirim — kirim dari tab tujuannya.` | P4 | `${n} kandidat dipindahkan. Belum ada pesan yang dikirim; kirim dari tab tujuannya.` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2728 | Ada **{n}** kandidat yang dibuatkan link tes langsung tanpa lewat lamaran. Mereka **tidak muncul di halaman ini** — bukanya di halaman Kandidat. | P4, P10 ("bukanya di") | Ada **{sesiTanpaLamaran}** kandidat yang dibuatkan link tes langsung tanpa lewat lamaran. Mereka **tidak muncul di halaman ini**; lihat di halaman Kandidat. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2759 | 'Satu pop-up yang sama dengan tombol di baris — hanya isinya banyak orang.' | P4, P10 | 'Jendelanya sama dengan tombol di baris, hanya untuk banyak orang sekaligus.' | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2789 | `Yang dicentang mencampur dua cara prescreening — kirim terpisah. Lewat WhatsApp: ${…}. Lewat aplikasi: ${…}.` | P4, P8 | `Yang dicentang memakai dua cara prescreening yang berbeda, jadi kirim terpisah. Lewat WhatsApp: ${wa.map((i) => i.applicantName ?? i.applicantEmail).join(', ')}. Lewat aplikasi: ${aplikasi.map((i) => i.applicantName ?? i.applicantEmail).join(', ')}.` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2954 | Menurut server — bukan menurut peramban ini: | P4, P10 | Menurut catatan server: | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2539, :2616, :4907 | `${gagal.length} perlu diperiksa — ${gagal.join(' · ')}` / `${gagal.length} gagal — ${gagal.join(' · ')}` | P4 | `${gagal.length} perlu diperiksa: ${gagal.join(' · ')}` / `${gagal.length} gagal: ${gagal.join(' · ')}` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:2544 | `` ${terbitTanpaEmail} tautan terbit tapi suratnya gagal — ada di "Surat belum terkirim".`` | P4, P8 | `` ${terbitTanpaEmail} tautan terbit tapi suratnya gagal; kirim ulang dari "Surat belum terkirim".`` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:4040 | 'Sambungan terputus. Tautannya belum tentu gagal — muat ulang halaman dan periksa dulu sebelum menerbitkan lagi.' | P4 | 'Sambungan terputus, tapi tautannya mungkin sudah terbit. Muat ulang halaman dan periksa dulu sebelum menerbitkan lagi.' | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:4075 | `Tautan ujian dibuka kembali sampai ${sampai}. Tautan yang sudah dipegang kandidat berlaku lagi — tidak ada pesan baru yang dikirim.` | P4 | `Tautan ujian dibuka kembali sampai ${sampai}. Tautan yang sudah dipegang kandidat berlaku lagi. Tidak ada pesan baru yang dikirim.` | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:3355 | 'Belum ada lamaran tercatat. Tekan “+ Input lamaran” untuk mengetik pelamar satu per satu, mengimpor CSV, atau menarik lamaran dari mailbox.' | P5 | 'Belum ada lamaran. Tekan “+ Input lamaran” untuk menarik email, mengetik manual, atau mengimpor CSV.' | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:3357 | 'Tidak ada lamaran yang menunggu discreening. Semua sudah diputuskan.' | P10 ("discreening") | 'Inbox kosong. Semua CV sudah diputuskan.' | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:6101 | **Pengiriman massal hanya lewat email.** WhatsApp tidak bisa diborong — tombol kirim terakhirnya ditekan orang, jadi “massal” di sana berarti membuka puluhan jendela sekaligus. Kalau ada satu-dua orang yang harus lewat WhatsApp, kirimkan lewat menu **Tindakan** di barisnya masing-masing. | P5, P4 | **Pengiriman massal hanya lewat email**, karena pesan WhatsApp harus Anda kirim satu per satu. Kalau ada yang harus lewat WhatsApp, kirim dari kolom **Tindakan** di barisnya masing-masing. | sedang |
| src/app/hrd/lamaran/LamaranList.tsx:5241 | Masih berlaku sampai **{…}** — yang ini memajukan batasnya, bukan menghidupkan yang mati. | P4, P10 | Masih berlaku sampai **{waktuTampil(bukaKeadaan.expiresAt)}**. Tombol ini memajukan batasnya. | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:2720 | Jumlah seluruh tab {…}, sementara yang tercatat {…}. Angka pada tab tidak bisa dipercaya sampai ini dibereskan — sebutkan ke pengembang, dan sertakan kedua angka di atas. | P4 | Jumlah seluruh tab {jumlahSeluruhTab}, sementara yang tercatat {totalLamaran}. Angka tab belum bisa dipercaya. Laporkan ke pengembang beserta kedua angka ini. | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:3153 | Antrean WhatsApp: {…} dari {…} dibuka — lanjutkan | P4 | Antrean WhatsApp: {…} dari {…} dibuka. Lanjutkan | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:4089 | 'Browser menolak menyalin — blok teksnya lalu salin manual.' | P4 | 'Browser menolak menyalin. Blok teksnya, lalu salin manual.' | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:2458 | `${nama}: ${json.message ?? (res ? 'gagal' : 'jaringan terputus')}` | P8 — "gagal" polos tidak menyebut apa-apa | `${nama?.applicantName ?? nama?.applicantEmail ?? id}: ${json.message ?? (res ? 'gagal tanpa keterangan dari server, coba lagi' : 'koneksi terputus, coba lagi')}` | rendah |
| src/app/hrd/lamaran/LamaranList.tsx:2397; src/app/hrd/pengguna/UserManager.tsx:54 | 'Tindakan gagal.' | P8 | 'Tindakan gagal. Muat ulang halaman, lalu coba lagi.' | rendah |

### Kepala Progress rekrutmen (Cara kerja & pemberitahuan pengaturan)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/lamaran/page.tsx:1263 | Undangan test tidak akan terkirim otomatis. Linknya tetap dibuat dan muncul di layar untuk disalin, jadi alurnya tetap jalan — hanya pengirimannya yang masih manual. Isi `SMTP_HOST`, … untuk mengaktifkannya. | P4, P9 — HRD diminta mengisi variabel lingkungan | Email undangan tes tidak akan terkirim. Linknya tetap dibuat dan bisa disalin, jadi alurnya tetap jalan; hanya pengirimannya yang manual. Minta pengembang mengisi pengaturan SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`). | sedang |
| src/app/hrd/lamaran/page.tsx:1213 | Surat pemberitahuan untuk pelamar yang **tidak lolos** sudah tersedia tetapi **sedang dimatikan** — menandai tidak lolos hanya tercatat di aplikasi, tidak ada email yang terkirim. Nyalakan dengan mengisi `MAIL_PENOLAKAN_AKTIF="true"` kalau kebijakannya sudah diputuskan. | P4, P9 | Surat untuk pelamar yang **tidak lolos** sudah ada, tapi **sedang dimatikan**: Tidak lolos hanya tercatat di aplikasi, tanpa email. Kalau kebijakannya sudah diputuskan, minta pengembang menyalakannya (`MAIL_PENOLAKAN_AKTIF="true"`). | sedang |
| src/app/hrd/lamaran/page.tsx:1334 | Isi lampiran tidak disimpan di aplikasi — diambil dari mailbox setiap kali diunduh. Karena itu **email lamaran jangan dihapus dari webmail**, atau CV-nya ikut hilang. … | P4, P10 | Lampiran tidak disimpan di aplikasi; CV diambil dari mailbox setiap kali diunduh. Karena itu **jangan hapus email lamaran dari webmail**, atau CV-nya ikut hilang. Aplikasi tidak pernah menandai email terbaca atau memindahkannya. | sedang |
| src/app/hrd/lamaran/page.tsx:1275 | Isi `IMAP_HOST`, … di environment variable, lalu muat ulang halaman ini. Selama belum diisi, penarikan email tidak bisa dijalankan — bagian aplikasi yang lain tetap berfungsi normal. | P9, P4 | Minta pengembang mengisi pengaturan mailbox (`IMAP_HOST`, `IMAP_USER`, `IMAP_PASSWORD`), lalu muat ulang halaman ini. Sampai itu diisi, email tidak bisa ditarik; bagian aplikasi yang lain tetap jalan. | rendah |
| src/app/hrd/lamaran/page.tsx:1171 | …Bendera boleh dipasang kapan saja — termasuk pada email lama. | P4 | . Selebihnya diabaikan, jadi lamaran yang tidak lolos screening CV tidak perlu ditandai apa pun. Bendera boleh dipasang kapan saja, termasuk pada email lama. | rendah |
| src/app/hrd/lamaran/page.tsx:1192 | tidak ikut ditarik walau diberi bendera — batas itu menjaga email lama di mailbox ini tidak ikut masuk sebagai lamaran. | P4, P10 | tidak ditarik walau diberi bendera, supaya email lama di mailbox ini tidak ikut masuk sebagai lamaran. | rendah |
| src/app/hrd/lamaran/page.tsx:1201 | …isi `IMAP_HANYA_BERTANDA="true"` — aplikasi hanya akan menarik email yang Anda beri bendera. | P9, P4 | Kalau ingin memilih sendiri mana yang masuk, minta pengembang menyalakan `IMAP_HANYA_BERTANDA="true"`; sesudahnya aplikasi hanya menarik email yang Anda beri bendera. | rendah |

### Input lamaran (Ketik manual, CSV Glints, Tarik email) & Ubah data

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/lamaran/TambahManual.tsx:768 | Lewat WhatsApp, **aplikasi tidak mengirim apa pun** — linknya muncul di layar dan Anda yang menekan kirim. Tidak ada catatan terkirim/gagal, jadi kalau pesannya tidak sampai, tidak ada satu pun daftar yang menyebutkannya. | P4, P5 | Lewat WhatsApp, **aplikasi tidak mengirim apa pun**: linknya muncul di layar dan Anda yang menekan kirim. Tidak ada catatan terkirim atau gagal, jadi pesan yang tidak sampai tidak akan tercatat di mana pun. | sedang |
| src/app/hrd/lamaran/TambahManual.tsx:429 | Untuk pelamar yang datanya tidak bisa ditarik otomatis. Hanya email yang wajib — sisanya boleh menyusul, kecuali kalau kandidatnya dimasukkan di tahap yang bukan awal. | P4, P6 ("tahap yang bukan awal" kabur) | Untuk pelamar yang datanya tidak bisa ditarik otomatis. Hanya email yang wajib; sisanya boleh menyusul, kecuali kalau kandidat dimasukkan langsung di Lolos CV atau Psikotes. | sedang |
| src/app/hrd/lamaran/SuntingLamaran.tsx:140 | 'Data lamaran tersimpan. Lowongannya berubah, tapi paket TESNYA belum — ia dibekukan saat link dibuat. Tekan “Sesuaikan tes” pada baris orangnya di tab Psikotes — itu menerbitkan link baru yang harus dikirim ke kandidat.' | P4, P5, P10 (huruf besar) | 'Data lamaran tersimpan. Lowongannya berubah, tapi paket tesnya masih yang lama (dikunci saat link dibuat). Tekan “Sesuaikan tes” di baris orangnya di tab Psikotes; itu menerbitkan link baru yang harus dikirim ke kandidat.' | sedang |
| src/app/hrd/lamaran/TambahManual.tsx:320 | `Nomornya belum bisa dipakai membuka WhatsApp — ${nomorWa.alasan} Betulkan dulu, atau kirim lewat email.` | P4 | `Nomornya belum bisa dipakai membuka WhatsApp: ${nomorWa.alasan} Betulkan dulu, atau kirim lewat email.` | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:551 | 'kapan orangnya mulai diproses — bukan hari ini, kalau prosesnya sudah lama berjalan di luar' | P4 | 'kapan orangnya mulai diproses (bukan hari ini kalau prosesnya sudah lama berjalan di luar)' | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:552 | 'kosongkan kalau tidak tahu — dipakai hari ini' | P4, P10 | 'kosongkan kalau tidak tahu; diisi tanggal hari ini' | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:596 | 'boleh menyusul — ditanyakan lagi saat menandai lolos CV' | P4 | 'boleh menyusul; ditanyakan lagi saat menandai lolos CV' | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:727 | Posisi ini belum punya paket tes yang aktif — link tesnya tidak akan bisa terbit. Susun paketnya di Pengaturan lowongan → Rincian lowongan. | P4 | Posisi ini belum punya paket tes yang aktif, jadi link tesnya tidak bisa terbit. Susun paketnya di Pengaturan lowongan → Rincian lowongan. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:733 | Sedang dimatikan: {…} — link tidak bisa terbit sampai tesnya dinyalakan atau dikeluarkan dari paket lowongan. | P4 | Sedang dimatikan: {dipilih.tesMati.map((k) => dipilih.namaTes[k] ?? k).join(', ')}. Link tidak bisa terbit sampai tesnya dinyalakan atau dikeluarkan dari paket lowongan. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:814 | 'Inilah yang benar-benar dikirim aplikasi. Silakan disunting seperlunya sebelum menekan Simpan.' | P10 ("Silakan disunting") | 'Inilah yang dikirim aplikasi. Sunting seperlunya sebelum menekan Simpan.' | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:923 | “Pakai lamaran ini” meneruskan lamaran yang sudah ada ke tahap yang dipilih — nama dan email yang baru diketik diabaikan, dan catatan lamanya tidak dihapus. | P4 | “Pakai lamaran ini” meneruskan lamaran lama ke tahap yang dipilih. Nama dan email yang baru diketik diabaikan, dan catatan lamanya tetap ada. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:970 | Salah ketik masih bisa dibetulkan sesudahnya — buka **Rincian** pada baris orangnya, lalu tekan **Ubah data**. Tidak perlu mencatat lamaran baru. | P4 | Salah ketik masih bisa dibetulkan nanti: buka **Rincian** di baris orangnya, lalu tekan **Ubah data**. Tidak perlu mencatat lamaran baru. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:1016 | Tombol **Buka WhatsApp** muncul di layar berikutnya, setelah linknya terbit. Di sini tautannya memang belum ada — itulah yang diwakili tulisan `{{link}}` pada naskah di atas. | P4, P10 | Tombol **Buka WhatsApp** muncul di layar berikutnya, setelah linknya terbit. Di sini tautannya belum ada, karena itu naskah di atas memakai `{{link}}`. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:1042 | …lalu link tesnya diterbitkan dan undangannya dikirim — **tiga langkah sekaligus**. Link berlaku {hari} hari. | P4 | Lamarannya dicatat, ditandai lolos CV, lalu link tesnya diterbitkan dan undangannya dikirim, **sekaligus**. Link berlaku {hari} hari. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:1113 | {hasil.nama} tercatat — sekarang di tahap {label}. | P4 | {hasil.nama} tercatat di tahap {label}. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:1148 | Berlaku sampai {…}. Kalau kedaluwarsa, sesinya bisa dibuka kembali dari tab Psikotes — tanpa membuat link baru, dan tanpa kandidat perlu menerima tautan lagi. | P4 | Berlaku sampai {sampaiTeks}. Kalau kedaluwarsa, sesinya bisa dibuka kembali dari tab Psikotes tanpa membuat link baru, jadi kandidat tidak perlu menerima tautan lagi. | rendah |
| src/app/hrd/lamaran/TambahManual.tsx:1200 | {hasil.link ? 'Selesai — catat pelamar berikutnya' : 'Catat pelamar berikutnya'} | P4, P5 (tombol > 3 kata) | 'Catat pelamar berikutnya' (kedua cabang) | rendah |
| src/app/hrd/lamaran/InputLamaran.tsx:96 | "Tiga cara memasukkan pelamar ke daftar. Hasilnya sama — yang berbeda cuma dari mana datanya datang." | P4 | "Tiga cara memasukkan pelamar ke daftar. Hasilnya sama; bedanya hanya sumber datanya." | rendah |
| src/app/hrd/lamaran/InputLamaran.tsx:227 | 'dihentikan — masih ada sisa, tekan lagi untuk melanjutkan' | P4 | 'dihentikan; masih ada sisa, tekan lagi untuk melanjutkan' | rendah |
| src/app/hrd/lamaran/ImporGlints.tsx:39 | petunjuk: 'kalau ada — mencegah data ganda lebih akurat' | P4, P10 | petunjuk: 'kalau ada, supaya data ganda lebih mudah dicegah' | rendah |

### Kandidat (dashboard `/hrd`)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/page.tsx:159 | Saringan departemen tidak terbawa ke Progress rekrutmen — kotak di bawah membuka tab tanpa saringan. | P4 | Saringan departemen tidak ikut ke Progress rekrutmen; kotak di bawah membuka tab tanpa saringan. | rendah |
| src/app/hrd/page.tsx:190 | {…} berjalan · angka = tab Progress rekrutmen | P9 (tanda "=") | {ringkasan.berjalan} berjalan · angkanya sama dengan tab Progress rekrutmen | rendah |
| src/app/hrd/page.tsx:273 | `data belum cukup (n ${…})` / `median … (n ${…})` | P9 ("n" istilah statistik) | `data belum cukup (baru ${ringkasan.masukSampaiBergabung.n} yang bergabung)` / `median ${tulisDurasi(ringkasan.masukSampaiBergabung.median, 'KANDIDAT')} (dari ${ringkasan.masukSampaiBergabung.n} yang bergabung)` | rendah |
| src/app/hrd/page.tsx:284 | `` Hari libur ${…} belum dicatat — dihitung akhir pekan saja.`` | P4, P10 | `` Hari libur ${ringkasan.tahunTanpaLibur.join(', ')} belum dicatat, jadi hanya akhir pekan yang dihitung libur.`` | rendah |
| src/app/hrd/page.tsx:286 | `` ${…} lamaran beralamat hrd@infarm.co.id (kemungkinan CV terusan) — betulkan email kandidatnya lewat Ubah data.`` | P4 | `` ${ringkasan.emailTerusanHrd} lamaran beralamat hrd@infarm.co.id (kemungkinan CV terusan). Betulkan email kandidatnya lewat Ubah data.`` | rendah |
| src/app/hrd/KandidatTable.tsx:247, :203 | Menampilkan {batasDaftar} sesi terbaru dari {totalSesi}. Pencarian hanya berlaku untuk yang sedang dimuat. | P9 ("sesi", "dimuat") | Menampilkan {batasDaftar} kandidat terbaru dari {totalSesi}. Pencarian hanya mencari di antara yang tampil. | rendah |
| src/app/hrd/KandidatTable.tsx:344 | Ada skor yang belum jadi — perhitungannya gagal atau masih menunggu. Menghitung ulangnya dikerjakan dari halaman Progress rekrutmen. | P4, P10 (awalan "Ada skor yang belum jadi" dipertahankan — dipakai penunjuk di uji/screenshot/foto-umum.ts) | Ada skor yang belum jadi: perhitungannya gagal atau masih menunggu. Hitung ulang dari halaman Progress rekrutmen. | rendah |

### Surat belum terkirim

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/surat/page.tsx:83 | **Yang tidak bisa dilihat daftar ini:** “terkirim” berarti suratnya diterima server email tujuan — bukan berarti sudah dibaca orangnya. Alamat yang salah ketik tapi domainnya benar tetap diterima, lalu pantulannya masuk ke kotak surat Infarm tanpa diketahui aplikasi. … | P4, P5 | **Batas daftar ini:** “terkirim” hanya berarti surat diterima server email tujuan, belum tentu sampai ke orangnya. Alamat salah ketik dengan domain yang benar tetap diterima, dan pantulannya masuk ke kotak surat Infarm tanpa tercatat di sini. Kalau kandidat tidak juga menjawab, periksa ejaan alamatnya lewat **Rincian → Ubah data**, lalu tekan **Kirim ulang undangan** di tab Psikotes. | sedang |
| src/app/hrd/surat/page.tsx:93 | **Pengaturan pengiriman email belum diisi.** Semua pengiriman ulang akan gagal sampai `SMTP_*` dilengkapi. Periksa dengan `npm run cek:mail`. | P9 — perintah terminal untuk HRD | **Pengaturan pengiriman email belum diisi.** Semua pengiriman ulang akan gagal sampai diisi. Minta pengembang melengkapi pengaturan SMTP (`SMTP_*`, periksa dengan `npm run cek:mail`). | sedang |
| src/app/hrd/surat/page.tsx:63 | keterangan="Setiap surat yang gagal terkirim tetap tercatat di sini sampai dibereskan. Baris hilang dari daftar hanya kalau pengirimannya akhirnya berhasil." | P5 | keterangan="Surat yang gagal terkirim tercatat di sini dan baru hilang setelah berhasil dikirim ulang." | sedang |
| src/app/hrd/surat/SuratList.tsx:186 | Mengirim ulang undangan tes berarti **menerbitkan link baru**. Link lama langsung tidak berlaku. Aman untuk surat yang gagal — kandidat memang belum pernah memegangnya — tapi jangan ditekan kalau ternyata dia sudah menerimanya lewat jalan lain. | P4, P5 | Mengirim ulang undangan tes berarti **menerbitkan link baru**, dan link lama langsung mati. Aman untuk surat yang gagal, karena kandidat belum pernah menerima linknya. Jangan ditekan kalau dia ternyata sudah menerimanya lewat jalan lain. | sedang |
| src/app/hrd/surat/SuratList.tsx:243 | …mengirim ulang ke alamat yang sama akan gagal lagi — betulkan dulu lewat “Ubah data” di Progress rekrutmen. | P4 | Seluruh surat ini **pernah gagal terkirim**. Kalau sebabnya alamat yang keliru, mengirim ulang ke alamat yang sama akan gagal lagi. Betulkan dulu lewat “Ubah data” di Progress rekrutmen. | rendah |
| src/app/hrd/surat/page.tsx:106 | Tidak ada pengiriman yang ditolak server email. Sampai atau tidaknya ke orangnya tidak bisa dipastikan dari sini. | P10 | Tidak ada surat yang ditolak server email. Apakah sudah sampai ke orangnya tidak bisa dipastikan dari sini. | rendah |

### Login, Akun saya, Pengguna

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/login/FormMasuk.tsx:66 | Masuk untuk melihat hasil test kandidat. | P6 — dashboard dipakai untuk seluruh proses rekrutmen, bukan cuma hasil tes; "test" vs "tes" | Masuk ke dashboard rekrutmen. | rendah |
| src/app/hrd/login/FormMasuk.tsx:88, :102, :129 | Sandi · 'Tampilkan sandi' · Lupa sandi? Hubungi administrator… | P10 — layar login menyebut "sandi", Akun saya & Pengguna menyebut "password" untuk hal yang sama | Password · 'Tampilkan password' · Lupa password? Hubungi administrator untuk mengatur ulang. | rendah |
| src/app/hrd/pengguna/page.tsx:16 | keterangan="Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun — mereka memakai link undangan, jadi tidak akan pernah muncul di daftar ini." | P4, P5 | keterangan="Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun; mereka masuk lewat link undangan." | rendah |
| src/app/hrd/pengguna/UserManager.tsx:226 | Password sengaja terlihat supaya bisa disalin sekali lalu disampaikan langsung. Ini **tidak** memutus sesi yang sedang berjalan — untuk itu, nonaktifkan akunnya. | P4, P9 ("sesi") | Password sengaja terlihat supaya bisa disalin dan disampaikan langsung. Mengganti password **tidak** mengeluarkan orang yang sedang login; untuk itu, nonaktifkan akunnya. | rendah |
| src/app/hrd/pengguna/UserManager.tsx:259 | …Kalau dia sedang mengisi sesuatu sekarang, simpanannya berikutnya akan ditolak. | P10 | **{tanyaNonaktif.name}** langsung terputus dan tidak bisa masuk lagi. Kalau dia sedang mengisi sesuatu, yang dia simpan berikutnya akan ditolak. | rendah |

Ada ±15 temuan rendah lain dengan pola P4 (dash sebagai sambungan) di src/app/hrd/lamaran/LamaranList.tsx (mis. 5388, 5536, 5806, 5817, 5840, 5864), src/app/hrd/lamaran/page.tsx (1166 Cara kerja), dan src/app/hrd/lamaran/ImporGlints.tsx:228; serta campuran "test"/"tes" di src/app/hrd/KandidatTable.tsx (112, 124, 301, 338) dan TambahManual.tsx:498 ("link test").

## Area D — Komponen bersama HRD (src/app/hrd/_ui/**)

> Dicek: ±640 teks · Perlu diubah: 119 baris usulan (±135 teks, karena teks kembar digabung) · Terkunci: 12
>
> Hitungan pola: P1 0, P2 0, P3 1, P4 86, P5 21, P6 6, P7 1, P8 13, P9 8, P10 20
>
> Catatan umum: masalah terbesar area ini adalah em dash. Hampir setiap keterangan,
>
> kabar sukses, dan lencana menyambung dua kalimat dengan "—". Kebanyakan bisa diganti
>
> titik atau koma tanpa kehilangan arti. Pesan error generik ("Gagal memuat.",
>
> "Jaringan terputus.") tidak menyebut langkah berikutnya. Tidak ditemukan klise AI (P1/P2).

### Jendela kirim (prescreening, link psikotes, antrean WhatsApp) — JendelaKirim.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/JendelaKirim.tsx:201 | `Kirim prescreening — WhatsApp` (judul jendela) | P4 | `Kirim prescreening lewat WhatsApp` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:139 | Pengiriman sedang berjalan (…). Menghentikannya sekarang memotong sisanya — kandidat yang belum diproses tetap “belum dikirim”, dan namanya disebut sesudah berhenti. Yang sedang dikirim saat ini tetap diselesaikan. | P4, P5 | `<strong>Pengiriman sedang berjalan{maju ? ` (${maju.selesai}/${maju.total})` : ''}.</strong> Kalau dihentikan, kandidat yang belum diproses tetap “belum dikirim” dan namanya disebut sesudahnya. Yang sedang dikirim tetap diselesaikan.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:722 | Link lama kandidat ini sudah MATI. Paket tesnya baru saja disesuaikan, dan yang berlaku sekarang hanya link baru. Kandidat harus diberi tahu — kirim lewat email atau WhatsApp di bawah. Tes yang sudah selesai dikerjakan tidak hilang. | P4, P5 | `<strong>Link lama kandidat ini sudah mati.</strong> Paket tesnya baru disesuaikan, jadi hanya link baru yang berlaku. Kandidat <strong>harus diberi tahu</strong>: kirim lewat email atau WhatsApp di bawah. Tes yang sudah selesai tidak hilang.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:906, JendelaKirim.tsx:1473 | Tidak ada yang terkirim otomatis. Aplikasi hanya menyiapkan nomor dan pesan. Anda membuka WhatsApp satu per satu dan menekan Kirim sendiri — beri jeda antar pesan supaya nomor tidak ditandai spam. WhatsApp tidak punya catatan terkirim atau gagal. | P4, P5 | `<strong>Tidak ada yang terkirim otomatis.</strong> Aplikasi hanya menyiapkan nomor dan pesan. Buka WhatsApp satu per satu lalu tekan Kirim sendiri. Beri jeda antarpesan supaya nomor tidak ditandai spam. WhatsApp tidak mencatat pesan terkirim atau gagal.` (di :1473 cukup dua kalimat pertama + kalimat jeda) | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:667 | Sebelum berangkat, aplikasi menegaskan: surat apa, ke siapa, ke alamat mana. | P3, P10 | `Sebelum dikirim, Anda diminta memeriksa surat, penerima, dan alamatnya.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:525 | `${k.nama}: tautan terbit, email tidak terkirim — ${email.alasan ?? ''}` | P4 | `${k.nama}: tautan sudah terbit, tapi email tidak terkirim (${email.alasan ?? 'sebab tidak diketahui'})` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:537 | ` Pengiriman dihentikan — BELUM dikirimi (tetap "belum dikirim"): ${…}.` | P4 | ` Pengiriman dihentikan. Yang belum dikirimi (tetap “belum dikirim”): ${tidakDiproses.join(', ')}.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:572 | Belum disiapkan — pengiriman dihentikan sebelum kandidat ini. Kirim lagi dari barisnya. | P4 | `Belum disiapkan karena pengiriman dihentikan. Kirim lagi dari barisnya.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:631 | Tautannya sudah terbit tetapi gagal masuk antrean — kirim lewat "Lihat link tes" di barisnya. | P4 | `Tautannya sudah terbit, tapi gagal masuk antrean. Kirim lewat “Lihat link tes” di barisnya.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1436 | `WhatsApp sudah terbuka, tetapi JANGAN tekan Kirim — ${…}` | P4 | `WhatsApp sudah terbuka, tapi JANGAN tekan Kirim: ${String(json.message ?? 'kandidat ini sudah tidak layak dikirimi pesan ini.')}` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKirim.tsx:770, JendelaKeluar.tsx:422 | Versi pesan dibagi otomatis secara bergiliran mulai dari versi acak — pesan berurutan tidak pernah berbunyi sama. Ganti per kandidat kalau perlu. | P4, P5 | `Versi pesan dibagi bergiliran mulai dari versi acak, jadi dua pesan berurutan tidak pernah sama. Ganti per kandidat kalau perlu.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:822 | ` · dimatikan — link tidak bisa terbit` | P4 | ` · dimatikan, link tidak bisa terbit` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:865 | Mode WhatsApp: yang dicatat hanya jam dibuka &amp; judul template — teks pesan dan jawaban kandidat tidak disimpan. | P4 | `Mode WhatsApp: yang dicatat hanya jam dibuka &amp; judul template. Teks pesan dan jawaban kandidat tidak disimpan.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:870 | Link baru memakai masa berlaku sesinya — tidak ada yang diterbitkan ulang di sini. | P4, P9 | `Link baru memakai masa berlaku yang sama dengan link lama.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:875 | Link sebenarnya berlaku | P10, P6 | `Masa berlaku sebenarnya` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:914 | Pesan bawaannya menyebut “24 jam” — sengaja lebih pendek dari masa berlaku, supaya kandidat tidak mengulur. | P4 | `Pesan bawaan menyebut “24 jam”, sengaja lebih pendek dari masa berlaku supaya kandidat tidak mengulur.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:659 | `… · dibuka dari tombol di baris` / `… · dibuka dari centang` | P6 | hapus bagian ini; keterangan cukup `${data.kandidat.length} kandidat · ${lowonganDipakai.length} lowongan` | rendah |
| src/app/hrd/_ui/JendelaKirim.tsx:1060 | belum ada template — contoh awal | P4 | `belum ada template (contoh awal)` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1153 | Pratinjau untuk {nama} (kandidat pertama) — begini pesan yang dibuka di WhatsApp. | P4 | `Pratinjau untuk <strong>{contoh.nama}</strong>{jumlahPer(l.positionId) > 1 ? ' (kandidat pertama)' : ''}. Begini pesan yang terbuka di WhatsApp.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1197 | Baris {{link}} wajib ada. Kalimat bertanda “disarankan” boleh diubah — yang membuangnya diberi peringatan. Nama asli tes dan lama berlaku dalam hari selalu ditolak. | P4, P10 | `Baris {'{{link}}'} wajib ada. Kalimat bertanda “disarankan” boleh diubah, tapi kalau dibuang akan muncul peringatan. Nama asli tes dan masa berlaku dalam hari selalu ditolak.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1203 | Penanda diisi per kandidat saat dikirim: {{nama}}, {{posisi}}, {{pertanyaan}} (opsional — soal dari pustaka prescreening lowongan; soal juga boleh ditulis langsung di pesan), dan {{sow}} (tautan SoW dari Rincian lowongan — tidak perlu diketik di pesan). | P4, P5 | `Penanda diisi per kandidat saat dikirim: {'{{nama}}'}, {'{{posisi}}'}, {'{{pertanyaan}}'} (opsional, soal dari pustaka prescreening lowongan; boleh juga ditulis langsung di pesan), dan {'{{sow}}'} (tautan SoW dari Rincian lowongan, tidak perlu diketik).` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1224 | Template default tidak berubah. Teks pesannya tidak disimpan — yang tercatat hanya judul template. | P4 | `Template default tidak berubah. Teks pesannya tidak disimpan; yang tercatat hanya judul template.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1241 | Setiap versi yang disunting (bertanda •) disimpan ke versinya sendiri — sama dengan menyuntingnya di halaman Template pesan. | P4, P5 | `Setiap versi yang disunting (bertanda •) disimpan ke versinya sendiri, sama seperti menyunting di Template pesan.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1243 | Pengiriman berikutnya untuk SEMUA lowongan memakai teks ini — sama dengan menyimpannya di halaman Template pesan. | P4 | `Pengiriman berikutnya untuk SEMUA lowongan memakai teks ini, sama seperti menyimpan di Template pesan.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1276 | pesan tidak memakai {{pertanyaan}} — soal ditulis langsung di pesan | P4 | `pesan tidak memakai {{pertanyaan}}; soal ditulis langsung di pesan` | rendah |
| src/app/hrd/_ui/JendelaKirim.tsx:1463 | Menutup jendela ini aman — antrean dibaca ulang dari server saat dibuka lagi. | P4, P9 | `Jendela ini aman ditutup. Antreannya tetap tersimpan dan muncul lagi saat dibuka.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1478 | “Siapkan pesan” memeriksa ulang keadaan kandidat lalu menyusun pesannya dengan link yang berlaku sekarang — bukan link baru, jadi yang mungkin sudah dipegang kandidat tetap berlaku. Kandidat yang sudah ditolak, … dilewati beserta alasannya. Setiap link tes yang ditampilkan dicatat beserta nama Anda. | P4, P5 | `“Siapkan pesan” memeriksa ulang keadaan kandidat lalu menyusun pesan dengan link yang berlaku sekarang. Ini bukan link baru, jadi link yang sudah dipegang kandidat tetap berlaku. Kandidat yang sudah ditolak, mengundurkan diri, linknya diganti, atau sudah dibuka HRD lain dilewati beserta alasannya. Setiap link tes yang ditampilkan dicatat atas nama Anda.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:1521 | title="Pesan yang sama — jangan dikirim dua kali" | P4 | `title="Pesan yang sama. Jangan dikirim dua kali."` | rendah |

### Tidak lolos, Mengundurkan diri, Cadangan, Pindahkan ke Lolos CV

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/JendelaKeluar.tsx:328 | `${n} kandidat ditandai tidak lolos — tercatat “gugur di ${…}”.` | P4 | `${n} kandidat ditandai tidak lolos (tercatat “gugur di ${tabLamaranLabel[tahap].text}”).` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKeluar.tsx:331 | ` Dihentikan — BELUM ditandai (tetap di tabnya): ${…}.` | P4 | ` Dihentikan. Yang belum ditandai (tetap di tabnya): ${tidakDiproses.join(', ')}.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKeluar.tsx:316 | Ditandai tidak lolos, tetapi gagal masuk antrean WhatsApp — kabari dari ponsel Anda. | P4 | `Sudah ditandai tidak lolos, tapi gagal masuk antrean WhatsApp. Kabari dari ponsel Anda.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKeluar.tsx:500 | Antrean, dibuka satu per satu oleh Anda — tidak ada catatan terkirim. | P4, P10 | `Antrean yang Anda buka satu per satu. Tidak ada catatan terkirim.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaKeluar.tsx:490 | title: 'Surat penolakan sedang dimatikan (MAIL_PENOLAKAN_AKTIF).' | P9 | `Surat penolakan lewat email sedang dimatikan di pengaturan server.` | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:431 | — yang gugur di Inbox tetap dipetakan ke lowongan | P4 | `(yang gugur di Inbox tetap dipetakan ke lowongan)` | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:436, PindahLolosCv.tsx:124 | Belum ada lowongan. Buka lowongannya dulu di Pengaturan lowongan — posisi wajib dipilih. | P4 | `Belum ada lowongan. Posisi wajib dipilih, jadi buka lowongannya dulu di Pengaturan lowongan.` | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:478 | Disimpan di samping alasan — tidak dikirim ke kandidat. | P4 | `Disimpan bersama alasan, tidak dikirim ke kandidat.` | sedang |
| src/app/hrd/_ui/PilihAlasanTidakLolos.tsx:44 | Hanya untuk HRD — tidak pernah masuk pesan ke kandidat. | P4, P10 | `Hanya untuk HRD, tidak pernah masuk ke pesan untuk kandidat.` | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:618, JendelaKeluar.tsx:697 | Tautan yang masih hidup tidak dimatikan — bisa dibatalkan dari tab Mengundurkan diri. / … dari tab Cadangan. | P4, P6 | `Tautan yang masih hidup tidak dimatikan. Tindakan ini bisa dibatalkan dari tab Mengundurkan diri.` (versi Cadangan: `… dari tab Cadangan.`) | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:712 | Kandidat ini ditahan dulu — tidak dilanjutkan sekarang, tapi tidak ditutup. Ia pindah ke tab Cadangan dan tidak menerima kabar apa pun. | P4 | `Kandidat ini ditahan dulu: tidak dilanjutkan sekarang, tapi juga tidak ditutup. Ia pindah ke tab <strong>Cadangan</strong> dan tidak menerima kabar apa pun.` | sedang |
| src/app/hrd/_ui/PindahLolosCv.tsx:88 | `${n} kandidat · posisi dipetakan sekarang dan tidak ditanyakan lagi di tahap berikutnya` | P5 | `${kandidat.length} kandidat · posisi dipilih sekarang dan tidak ditanya lagi nanti` | sedang |
| src/app/hrd/_ui/PindahLolosCv.tsx:173 | placeholder="Kosong — kirim lewat email" | P4, P6 | `placeholder="Boleh kosong (kirim lewat email)"` | sedang |
| src/app/hrd/_ui/PindahLolosCv.tsx:231 | belum ada — {{sow}} akan kosong | P4 | `belum ada, jadi {'{{sow}}'} akan kosong` | rendah |
| src/app/hrd/_ui/PemilihLowonganKandidat.tsx:80 | `wajib dipilih — “${k.ketikanTakCocok}” tidak ada di daftar lowongan` | P4 | `wajib dipilih: “${k.ketikanTakCocok}” tidak ada di daftar lowongan` | sedang |

### Tinjau hasil psikotes — TinjauHasilTes.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/TinjauHasilTes.tsx:517 | `Ditandai lolos. Orangnya pindah ke tab “${tujuanTampil}” — belum ada yang dikirim.` | P4, P10 | `Ditandai lolos dan pindah ke tab “${tujuanTampil}”. Belum ada yang dikirim.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:869 | placeholder="Catatan HRD — tidak sampai ke kandidat" | P4 | `placeholder="Catatan HRD, tidak dikirim ke kandidat"` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:849 | Keputusannya sudah tercatat (lihat kepala jendela). Menekan tombol lain akan menggantinya. | P10 | `Keputusan sudah tercatat (lihat bagian atas). Menekan tombol lain akan menggantinya.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:164 | Prescreening lewat WhatsApp — jawaban ada di WhatsApp, tidak tercatat di aplikasi. | P4 | `Prescreening lewat WhatsApp. Jawabannya ada di WhatsApp dan tidak tercatat di aplikasi.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:799 | Perhitungannya gagal. Admin bisa memulihkannya di halaman HASIL tes ini (dari halaman sesinya, buka hasil tes ini), tombol “Hitung skor…”. | P5, P8, P10 | `Perhitungannya gagal. Minta admin membuka halaman hasil tes ini (lewat halaman sesi) lalu menekan “Hitung skor…”.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:803 | Test ini belum dikerjakan atau belum dikirim. | P10 | `Tes ini belum dikerjakan atau belum dikirim.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:804 | Belum ada angka yang bisa ditampilkan untuk test ini. | P10 | `Belum ada angka yang bisa ditampilkan untuk tes ini.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:811 | Sesi ini tidak punya test maupun jawaban form yang bisa ditinjau. | P9, P10 | `Belum ada tes atau jawaban form yang bisa ditinjau untuk kandidat ini.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:614 | title='Diputuskan — hanya dibaca di tahap ini; keputusannya tidak diubah dari jendela ini.' | P4, P5 | `Sudah diputuskan. Di tahap ini jendela ini hanya untuk dibaca.` | rendah |
| src/app/hrd/_ui/TinjauHasilTes.tsx:831 | judul="Kirim hasil ke user departemen pengguna" | P5 | `Kirim hasil ke user departemen` (catatan: jangan dipersingkat jadi persis "Kirim hasil ke user" — sama dengan nama tombol yang dicari uji `getByRole('button', { name: /^Kirim hasil ke user$/ })`) | rendah |

### Tinjau jawaban & isi jawaban screening — TinjauJawaban.tsx, IsiJawabanScreening.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/TinjauJawaban.tsx:127 | Ditandai lanjut. Orangnya pindah ke tahap berikutnya — belum ada yang dikirim. | P4, P10 | `Ditandai lanjut dan pindah ke tahap berikutnya. Belum ada yang dikirim.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/TinjauJawaban.tsx:272 | {tulisanLanjut} hanya memindahkan kandidat — tidak mengirim apa pun; pengirimannya dari tab tujuan. | P4, P10 | `{tulisanLanjut} hanya memindahkan kandidat, tidak mengirim apa pun. Pengiriman dilakukan dari tab tujuan.{tidakLolos && ' Tidak lolos membuka pilihan kabar lebih dulu.'}` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/TinjauJawaban.tsx:252, CatatKeputusanWa.tsx:270 | (opsional · alasan Tidak lolos dipilih di langkah berikutnya · tidak pernah sampai ke kandidat) | P5 | `(opsional · tidak dikirim ke kandidat · alasan Tidak lolos dipilih di langkah berikutnya)` | sedang |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:233 | Bukan kesalahan — salah satu dari keduanya perlu diperiksa. | P4 | `Ini bukan kesalahan, tapi salah satunya perlu diperiksa.` | sedang |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:282 | ` Ini hanya keterangan — keputusan lanjut atau tidak tetap di HRD.` | P4 | ` Ini hanya keterangan. Keputusan lanjut atau tidak tetap di tangan HRD.` | sedang |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:285 | Baca naskah SoW yang ia baca | P10 | `Lihat naskah SoW yang dibaca kandidat` | sedang |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:197 | Nomor di profil psikotes: X — nomor itu yang dipakai sistem selama masih ada; tidak ikut berubah. | P4, P10 | `Nomor di profil psikotes: <strong>{k.nomorProfil}</strong>. Nomor ini tetap dipakai selama masih ada dan tidak ikut berubah.` | sedang |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:259, IsiJawabanScreening.tsx:376 | Tidak ada — lowongan ini tanpa SoW. / tidak ada — lowongan ini tanpa SoW | P4 | `Tidak ada. Lowongan ini tanpa SoW.` / `tidak ada (lowongan ini tanpa SoW)` | rendah |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:159, IsiJawabanScreening.tsx:192 | Nama lengkap di formulir: X — di lamaran: Y. / Nomor WhatsApp di formulir: X — di lamaran: Y. | P4 | `Nama lengkap di formulir: <strong>{k.nama}</strong>, di lamaran: <strong>{k.namaLamaran ?? '(kosong)'}</strong>.` (pola sama untuk nomor) | rendah |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:618 | Dibuka di tab baru. Hanya http/https yang diterima; berkasnya tidak disimpan di aplikasi. | P9 | `Terbuka di tab baru. Hanya alamat web (http/https) yang diterima, dan berkasnya tidak disimpan di aplikasi.` | rendah |

### Atur jadwal interview & WhatsApp interview — JadwalInterview.tsx, PanelWaInterview.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/JadwalInterview.tsx:513 | Panel WhatsApp terbuka di jendela ini sesudah disimpan — Anda yang menekan kirim. Tidak ada catatan terkirim; tautan formulir ikut di pesan lewat {{link_formulir}}. | P4, P5 | `Sesudah disimpan, panel WhatsApp terbuka di jendela ini dan Anda yang menekan Kirim. Tidak ada catatan terkirim. Tautan formulir ikut di pesan lewat {{link_formulir}}.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JadwalInterview.tsx:511 | `Email ke ${jadwal.tujuan} dari template undangan interview — tercatat terkirim atau gagal.` | P4 | `Email ke ${jadwal.tujuan} memakai template undangan interview. Terkirim atau gagalnya tercatat.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JadwalInterview.tsx:444 | Yang dicentang SELALU menerima undangan email beserta berkas kalender, dan tautan Lembar Kandidat miliknya sendiri. Email lain hanya menerima undangan &amp; kalender — tanpa Lembar Kandidat. | P4, P5 | `User yang dicentang menerima undangan email, berkas kalender, dan tautan Lembar Kandidat miliknya sendiri. Email lain hanya menerima undangan dan kalender, tanpa Lembar Kandidat.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:341 | Waktunya sudah lewat. Undangan untuk waktu yang sudah lewat tidak muncul di kalender siapa pun. | P8 | `Waktunya sudah lewat. Pilih tanggal dan jam yang belum lewat; undangan untuk waktu lampau tidak muncul di kalender siapa pun.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:372 | Tautan rapatnya dibuat sendiri lalu ditempel di sini; aplikasi tidak membuatkannya. | P10 | `Buat tautan rapat sendiri lalu tempel di sini. Aplikasi tidak membuatkannya.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:464 | Dari formulir kandidat — nomor inilah yang dipakai pesan WhatsApp. | P4 | `Dari formulir kandidat. Nomor ini yang dipakai untuk pesan WhatsApp.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:468 | Nomor kosong — jadwal tetap tersimpan, tapi pesan WhatsApp baru bisa dibuka setelah nomornya diisi. | P4 | `Nomor masih kosong. Jadwal tetap tersimpan, tapi pesan WhatsApp baru bisa dibuka setelah nomornya diisi.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:531 | Wajib — tercatat di riwayat kandidat apa adanya. | P4 | `Wajib diisi. Tercatat apa adanya di riwayat kandidat.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:548 | Pesannya template undangan interview yang sama — jadwal tertulis beserta tautan formulir. | P4, P10 | `Pesannya memakai template undangan interview yang sama: jadwal beserta tautan formulir.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:562 | Formulir data diri sudah diisi kandidat — tidak dikirim ulang. | P4 | `Formulir data diri <strong>sudah diisi</strong> kandidat, jadi tidak dikirim ulang.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:565 | Formulir data diri ikut — tautan yang sama dengan kiriman sebelumnya (belum diisi). | P4 | `Formulir data diri ikut, memakai tautan yang sama dengan kiriman sebelumnya (belum diisi).` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:568 | Formulir data diri ikut{ di tempat {{rincian}}} — bisa diisi selama [N] hari sejak dikirim. | P4 | `Formulir data diri ikut{kandidatEmail ? ' di tempat {{rincian}}' : ''} dan bisa diisi selama{' '}` [kotak angka] `hari sejak dikirim.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:626 | ` Kandidat TIDAK menerima email — dikabari lewat WhatsApp.` | P4 | ` Kandidat TIDAK menerima email; ia dikabari lewat WhatsApp.` | sedang |
| src/app/hrd/_ui/PanelWaInterview.tsx:167 | Aplikasi tidak mengirim WhatsApp. Tombol di bawah membuka WhatsApp Anda dengan pesan yang sudah terisi — Anda sendiri yang menekan kirim, dan terkirim-tidaknya pesan itu tidak tercatat di aplikasi. | P4, P5 | `Aplikasi tidak mengirim WhatsApp sendiri. Tombol di bawah membuka WhatsApp Anda dengan pesan yang sudah terisi. <strong>Anda yang menekan Kirim</strong>, dan aplikasi tidak mencatat apakah pesannya terkirim.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/PanelWaInterview.tsx:228 | Bunyinya mengikuti template. Untuk mengubahnya, sunting templatenya di Template pesan → Undangan interview — supaya bunyi yang dipakai tercatat dan bisa diganti-ganti untuk semua kandidat. | P4, P5 | `Bunyinya mengikuti template. Untuk mengubahnya, sunting di` [tautan Template pesan → Undangan interview] `supaya bunyinya tercatat dan berlaku untuk semua kandidat.` | sedang |
| src/app/hrd/_ui/PanelWaInterview.tsx:184 | Nomor belum ada — isi dulu. | P4 | `Nomor belum ada. Isi dulu.` | sedang |
| src/app/hrd/_ui/PanelWaInterview.tsx:215 | ` (nonaktif — tidak ikut rotasi)` | P4 | ` (nonaktif, tidak ikut rotasi)` | rendah |

### Catat keputusan prescreening WA — CatatKeputusanWa.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/CatatKeputusanWa.tsx:158 | `“Lanjut” hanya memindahkan kandidat ke tab ${tujuanLanjut} — tidak mengirim apa pun.` | P4 | `“Lanjut” hanya memindahkan kandidat ke tab ${tujuanLanjut}, tidak mengirim apa pun.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:224 | Keterangan saja — tidak mengunci apa pun. “Tidak setuju” tampil sebagai lencana amber. | P4, P6 | `Hanya catatan, tidak menahan langkah apa pun. “Tidak setuju” tampil sebagai lencana amber.` | sedang |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:259 | Lihat jam balasan kandidat di WhatsApp. Kalau diisi, lama tahap Lolos CV terpisah jadi waktu kandidat dan waktu HRD; kalau kosong, selangnya dihitung bercampur. Jawabannya sendiri tetap tidak disimpan. | P5, P9 | `Lihat jam balasan kandidat di WhatsApp. Kalau diisi, lama tahap Lolos CV bisa dipisah jadi waktu kandidat dan waktu HRD. Kalau kosong, keduanya dihitung jadi satu. Isi jawabannya tetap tidak disimpan.` | sedang |

### Penegasan sebelum kirim & peringatan bersama — KonfirmasiKirim.tsx, PeringatanCekNama.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/KonfirmasiKirim.tsx:104 | Surat yang sudah berangkat tidak bisa ditarik kembali, dan alamat yang salah ketik tapi domainnya benar tetap tercatat sebagai “terkirim”. | P5 | `Surat yang sudah dikirim tidak bisa ditarik. Alamat salah ketik dengan domain yang benar tetap tercatat “terkirim”.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/KonfirmasiKirim.tsx:140 | Tidak ada alamat email yang bisa dituju — tidak ada surat yang akan berangkat. | P4 | `Tidak ada alamat email yang bisa dituju, jadi tidak ada surat yang dikirim.` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/KonfirmasiKirim.tsx:129 | — tidak punya alamat email | P4 | `(tidak punya alamat email)` | sedang |
| src/app/hrd/_ui/PeringatanCekNama.tsx:24 | … tampak seperti nama akun email — nama itulah yang muncul di pesannya. Pengiriman tidak dihalangi. | P4 | `{daftar.length === 1 ? 'nama penerima ini' : `${daftar.length} nama penerima`} tampak seperti nama akun email, dan nama itu yang muncul di pesan. Pengiriman tetap bisa jalan.` | sedang |

### Kirim hasil ke user & penilaian interview — KirimHasilUser.tsx, KirimHasilMassal.tsx, PanelPenilaian.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/KirimHasilUser.tsx:422 | Suratnya memuat tautan tanpa login beserta peringatan bahwa skor DISC, Belbin, dan PAPI tidak boleh dipakai membandingkan kandidat. Formulir data diri tidak pernah ikut, dan dari prescreening yang terbaca hanya keputusan, sikap SoW, dan tanggalnya — catatan HRD tidak ikut. Yang tercentang di atas menggantikan izin tautan sebelumnya. | P4, P5 | `Surat berisi tautan tanpa login dan peringatan bahwa skor DISC, Belbin, dan PAPI tidak boleh dipakai membandingkan kandidat. Formulir data diri <strong>tidak pernah ikut</strong>. Dari prescreening hanya keputusan, sikap SoW, dan tanggalnya yang terbaca; catatan HRD tidak ikut. Centang di atas menggantikan izin tautan sebelumnya.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:261 | Belum ada hasil yang bisa dikirim — prescreeningnya belum diputuskan, psikotesnya belum selesai dihitung, dan ujian tulisnya belum dijawab. | P4 | `Belum ada hasil yang bisa dikirim: prescreening belum diputuskan, psikotes belum selesai dihitung, dan ujian tulis belum dijawab.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:273, KirimHasilMassal.tsx:237 | Lowongan (kandidat) ini belum punya daftar user. Tambahkan di Pengaturan lowongan → Rincian lebih dulu — tanpa itu, tidak ada yang bisa dikirimi hasilnya. | P4 | `Lowongan kandidat ini belum punya daftar user. Tambahkan dulu di <strong>Pengaturan lowongan → Rincian</strong> supaya ada yang bisa dikirimi hasilnya.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:266 | Kalau nanti ada hasil tahap berikutnya, kirim lagi dari sini — user membuka tautan yang sama dan menemukan semuanya. | P4 | `Kalau nanti ada hasil tahap berikutnya, kirim lagi dari sini. User membuka tautan yang sama dan melihat semuanya.` | sedang |
| src/app/hrd/_ui/KirimHasilMassal.tsx:344 | Tiap kandidat mendapat suratnya sendiri, dan tautannya satu per orang serta tidak berganti — kalau nanti ada hasil tahap berikutnya, kirim lagi dari sini dan user membuka tautan yang sama. | P4, P5 | `Tiap kandidat mendapat <strong>suratnya sendiri</strong>, dan tautannya <strong>satu per orang serta tidak berganti</strong>. Kalau nanti ada hasil tahap berikutnya, kirim lagi dari sini; user membuka tautan yang sama.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:394 | Tautan penilai interview tidak memakai angka ini — berlaku selama proses kandidat berjalan, lalu 3 hari sesudah keputusan akhir. | P4 | `Tautan penilai interview tidak memakai angka ini. Tautannya berlaku selama proses kandidat berjalan, ditambah 3 hari sesudah keputusan akhir.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:431 | Surat berisi tautan hasil berangkat ke setiap user di bawah. | P10 | `Surat berisi tautan hasil akan dikirim ke setiap user di bawah.` | sedang |
| src/app/hrd/_ui/PanelPenilaian.tsx:215 | Penilaian penilai adalah bahan bacaan. Hasil akhir dicatat HRD lewat “Catat hasil interview” di halaman sesi — begitu Lolos, Tidak lolos, atau Kandidat tidak hadir dicatat, penilaian dikunci. | P4, P5 | `Penilaian dari penilai adalah bahan bacaan. Hasil akhir dicatat HRD lewat “Catat hasil interview” di halaman sesi. Begitu Lolos, Tidak lolos, atau Kandidat tidak hadir dicatat, penilaian dikunci.` | sedang |
| src/app/hrd/_ui/PanelPenilaian.tsx:162 | Belum ada penilai. Penilai = user lowongan yang dicentang di jendela Atur jadwal; tautan Lembar Kandidat mereka terbit saat undangan interview dikirim. | P10 | `Belum ada penilai. Penilai adalah user lowongan yang dicentang di jendela Atur jadwal. Tautan Lembar Kandidat mereka terbit saat undangan interview dikirim.` | sedang |
| src/app/hrd/_ui/PanelPenilaian.tsx:126 | hasil akhir sudah dicatat — penilaian dikunci | P4 | `hasil akhir sudah dicatat, penilaian dikunci` | rendah |

### Sesuaikan tes — JendelaSesuaikanTes.tsx

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:157 | Link lama langsung MATI. Menyesuaikan tes menerbitkan link baru — kandidat yang membuka link lamanya akan ditolak, termasuk kalau dia sedang mengerjakan. HRD WAJIB memberi tahu kandidat link barunya. | P4, P7 | `<strong>Link lama langsung mati.</strong> Menyesuaikan tes menerbitkan link baru. Kandidat yang membuka link lama akan ditolak, termasuk yang sedang mengerjakan. <strong>Anda wajib memberi tahu kandidat link barunya.</strong>` | tinggi · ✅ batch 1 |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:118 | Paket tesnya sudah sesuai dengan lowongan orang ini — tidak ada yang perlu diubah, dan linknya tidak diganti. | P4 | `Paket tesnya sudah sesuai dengan lowongan kandidat ini. Tidak ada yang diubah dan linknya tetap.` | sedang |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:129 | tetap — sudah dikerjakan, tidak hilang | P4 | `tetap (sudah dikerjakan, tidak hilang)` | rendah |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:142 | dikeluarkan — belum dikerjakan | P4 | `dikeluarkan (belum dikerjakan)` | rendah |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:90 | `Sesuaikan tes — ${nama}` (judul) | P4 | `Sesuaikan tes: ${nama}` | rendah |

### Pesan galat yang tidak menyebut langkah berikutnya (semua jendela)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/JendelaKirim.tsx:212, CatatKeputusanWa.tsx:107, JendelaSesuaikanTes.tsx:60, JendelaSesuaikanTes.tsx:75 | Jaringan terputus. | P8 | `Jaringan terputus. Periksa koneksi lalu coba lagi.` | sedang |
| src/app/hrd/_ui/JendelaKirim.tsx:309, CatatKeputusanWa.tsx:101 | Gagal memuat. | P8, P6 | `Data gagal dimuat. Tutup jendela ini lalu buka lagi.` | sedang |
| src/app/hrd/_ui/TinjauHasilTes.tsx:508, TinjauJawaban.tsx:117, CatatKeputusanWa.tsx:144 | Gagal menyimpan keputusan. / Keputusan tidak tersimpan. | P8 | `Keputusan belum tersimpan. Coba tekan tombolnya lagi.` | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:606, JendelaKeluar.tsx:685 | Gagal mencatat. | P8 | `Gagal mencatat. Coba lagi.` | sedang |
| src/app/hrd/_ui/JadwalInterview.tsx:231 | Gagal menyimpan jadwal. | P8 | `Jadwal belum tersimpan. Coba lagi.` | sedang |
| src/app/hrd/_ui/JendelaKeluar.tsx:154 | Gagal memuat template penolakan. | P8 | `Template penolakan gagal dimuat. Tutup jendela ini lalu buka lagi.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:161, KirimHasilMassal.tsx:97 | Gagal memuat daftar user. / Gagal memuat ringkasan. | P8 | `Daftar user gagal dimuat. Tutup lalu buka lagi.` / `Ringkasan gagal dimuat. Tutup lalu buka lagi.` | sedang |
| src/app/hrd/_ui/KirimHasilUser.tsx:141, KirimHasilUser.tsx:205 | Tautan gagal dicabut. / Pengiriman gagal. | P8 | `Tautan gagal dicabut. Coba lagi.` / `Pengiriman gagal. Coba lagi; yang sudah terkirim tidak dikirim dua kali.` (bagian kedua hanya kalau server memang menjamin itu, kalau ragu cukup `Pengiriman gagal. Coba lagi.`) | sedang |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:57, JendelaSesuaikanTes.tsx:78 | Gagal membaca paket tes. / Gagal menyesuaikan tesnya. | P8 | `Paket tes gagal dibaca. Tutup lalu buka lagi.` / `Tes belum disesuaikan dan link lama masih berlaku. Coba lagi.` (kalimat kedua hanya kalau gagalnya memang sebelum token diganti) | sedang |
| src/app/hrd/_ui/PanelWaInterview.tsx:95, TinjauHasilTes.tsx:415 | Jadwal interviewnya gagal dibaca. / Gagal membaca jawabannya. | P8 | `Jadwal interview gagal dibaca. Tutup lalu buka lagi.` / `Jawabannya gagal dibaca. Pindah tab lalu kembali untuk mencoba lagi.` | sedang |
| src/app/hrd/_ui/jawaban/bersama.tsx:29 | Datanya tidak bisa dibaca. | P8 | `Datanya tidak bisa dibaca. Tutup lalu buka lagi.` | rendah |

### Tampilan Jawaban (audit per soal) — jawaban/*

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/_ui/jawaban/JawabanCfit.tsx:137 | … soal. Gambar dimuat lewat jalur terlindungi dan menampilkan versi gambar yang berlaku sekarang. | P9 | `{tampil.length} dari {data.soal.length} soal. Gambar yang tampil adalah versi yang berlaku sekarang.` | rendah |
| src/app/hrd/_ui/jawaban/JawabanKraepelin.tsx:157 | Soal Kraepelin diacak per kandidat — dibuat ulang dari benih (pembuat soal ${v}), hitung ulangnya cocok. | P4, P9 | `Soal Kraepelin diacak per kandidat dan disusun ulang dari kode acaknya (pembuat soal ${data.versiSoal}); hitung ulangnya cocok.` | rendah |
| src/app/hrd/_ui/jawaban/JawabanKraepelin.tsx:35 | Soal rusak — tidak dinilai | P4 | `Soal rusak, tidak dinilai` | rendah |
| src/app/hrd/_ui/jawaban/JawabanBelbin.tsx:25 | Setiap bagian seharusnya berisi tepat 10 poin. Jumlah di baris bawah = total peran di Ringkasan. | P10 | `Setiap bagian seharusnya berisi tepat 10 poin. Jumlah di baris bawah sama dengan total peran di Ringkasan.` | rendah |
| src/app/hrd/_ui/jawaban/JawabanPapi.tsx:57 | {n} soal menyumbang poin ke {faktor} ({kode}) — sama dengan skornya di Ringkasan. | P4 | `{tampil.length} soal menyumbang poin ke {nama.get(faktor) ?? faktor} ({faktor}), sama dengan skornya di Ringkasan.` | rendah |
| src/app/hrd/_ui/jawaban/JawabanDisc.tsx:89 | {x}: bertanda * — tidak dihitung | P4 | `{x}: bertanda *, tidak dihitung` | rendah |

Ada ±8 temuan rendah lain dengan pola P4 (em dash di lencana/keterangan pendek, mis. "✓ nama — terkirim ke …", "✗ nama — GAGAL", "Penerima · …") di KirimHasilUser.tsx, KirimHasilMassal.tsx, dan PindahLolosCv.tsx.

## Area F — Pesan error & kabar dari server ke layar HRD

> Dicek: ±540 teks · Perlu diubah: 54 · Terkunci: 9
>
> Hitungan pola: P1 0, P2 0, P3 0, P4 7, P5 7, P6 10, P7 0, P8 29, P9 18, P10 4
>
> Catatan cakupan: `src/app/api/hrd/**` (±190 string pesan), `src/app/api/auth/**` (tidak ada teks layar — NextAuth hanya `name: 'Email & Password'` yang tidak tampil), dan pesan `throw`/`pesan:`/`alasan:`/`sebab:` di `src/lib/**` yang sampai ke HRD (±350). Teks surat/WA (agen B), jalur kandidat dan `screening.ts` (agen A) dilewati. Catatan `review_logs` (`note:`) ikut dicek karena tampil di halaman sesi (`sessions/[sessionId]/page.tsx:310`) dan halaman hasil (`results/[resultId]/page.tsx:516`).

### Pesan umum yang muncul di hampir semua route HRD

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/api/hrd/kiriman/route.ts:187, src/app/api/hrd/lamaran/[id]/route.ts:285, src/app/api/hrd/sessions/[sessionId]/route.ts:354, src/app/api/hrd/lowongan/[id]/route.ts:263 +43 lagi | Tidak diizinkan. | P8 — 401 ini muncul kalau sesi login habis atau akun dinonaktifkan; tidak menyebut sebab maupun langkahnya | Sesi login Anda sudah berakhir atau akun Anda nonaktif. Masuk lagi, lalu ulangi. | sedang |
| src/app/api/hrd/cfit/gambar/[nomor]/route.ts:26, src/app/api/hrd/hasil/[resultId]/jawaban/route.ts:30, src/app/api/hrd/psikotes/cfit/gambar/[id]/route.ts:22 | Tidak berhak. | P8 — kasusnya sama dengan "Tidak diizinkan." (401, belum login/nonaktif), tapi bunyinya lain | Sesi login Anda sudah berakhir atau akun Anda nonaktif. Masuk lagi, lalu ulangi. | rendah |
| src/app/api/hrd/jendela-dibuka/route.ts:29 | Sesi berakhir. Masuk lagi. | P8 ringan — kasus yang sama dengan dua baris di atas; samakan bunyinya | Sesi login Anda sudah berakhir atau akun Anda nonaktif. Masuk lagi, lalu ulangi. | rendah |
| src/app/api/hrd/lowongan/[id]/route.ts:263 (cabang `GABUNG`/`PRATINJAU_GABUNG`) | Tidak diizinkan. | P8 — HRD non-admin yang menekan Gabungkan menerima pesan yang sama dengan sesi habis, tanpa tahu bahwa ini khusus admin (route lain sudah menulis "Khusus administrator.") | Hanya admin yang bisa menggabungkan lowongan. | sedang |
| src/app/api/hrd/users/route.ts:10, src/app/api/hrd/users/[id]/route.ts:17 | Tidak diizinkan. | P8 — 403 untuk non-admin, tidak menyebut sebabnya | Hanya admin yang bisa mengelola akun pengguna. | rendah |
| src/app/api/hrd/kiriman/route.ts:190, src/app/api/hrd/lowongan/[id]/route.ts:255, src/app/api/hrd/screening/form/route.ts:56, src/app/api/hrd/screening/tautan/route.ts:62 +21 lagi | Data tidak valid. | P8 — isian ditolak pemeriksa server tanpa menyebut apa yang salah atau harus berbuat apa (biasanya halaman basi atau ada isian di luar batas) | Isian tidak bisa dibaca server. Muat ulang halaman, periksa isiannya, lalu coba lagi. | sedang |
| src/app/api/hrd/lamaran/[id]/route.ts:289 | Data tidak valid. | P8 — route ini menelan pesan zod yang sudah berbahasa Indonesia (mis. 'Alamat tamu tidak sah.' di baris 239); route lain sudah memakai `parsed.error.issues[0]?.message ?? …` | `parsed.error.issues[0]?.message ?? 'Isian tidak bisa dibaca server. Muat ulang halaman, periksa isiannya, lalu coba lagi.'` | sedang |
| src/app/api/hrd/sessions/[sessionId]/route.ts:358, src/app/api/hrd/results/[resultId]/review/route.ts:19 | Payload tidak valid. | P9 "payload"; P8 — di route sesi pesan zod ('Format waktu tidak dikenali.', 'Alamat pewawancara tidak sah.') ikut tertelan | Isian tidak bisa dibaca server. Muat ulang halaman, periksa isiannya, lalu coba lagi. | sedang |
| src/app/api/hrd/departemen/route.ts:30, src/app/api/hrd/departemen/route.ts:48, src/app/api/hrd/screening/form/[id]/route.ts:134, src/app/api/hrd/screening/naskah/[id]/route.ts:116 +1 lagi (jenis-form:73) | Tindakan gagal. | P8 — ini cabang galat tak terduga (server/database), bunyinya terbaca seperti tombol yang salah dipakai; tidak ada langkah | Terjadi kesalahan di server. Coba lagi; kalau berulang, hubungi administrator. | sedang |
| src/app/api/hrd/sessions/[sessionId]/route.ts:996, src/app/api/hrd/simulasi/route.ts:66, src/app/api/hrd/lamaran/sync/route.ts:29, src/app/api/hrd/screening/dokumen/[akarId]/route.ts:83 +10 lagi (cadangan `galatKlien`) | Aksi gagal. / Terjadi kesalahan. / Penarikan gagal. / Gagal menyimpan. / Tindakan gagal. | P8 — cadangan saat galat tidak membawa pesan; bunyinya berbeda-beda untuk keadaan yang sama | Terjadi kesalahan di server. Coba lagi; kalau berulang, hubungi administrator. | rendah |
| src/app/api/hrd/sessions/[sessionId]/route.ts:348 | Gagal membaca sesi. | P8 — tanpa langkah | Sesi ini gagal dibaca. Muat ulang halaman; kalau berulang, hubungi administrator. | rendah |
| src/app/api/hrd/sessions/[sessionId]/route.ts:383 | Gagal membaca paket tes. | P8 — tanpa langkah | Paket tes gagal dibaca. Tutup jendelanya lalu buka lagi; kalau berulang, hubungi administrator. | rendah |

### Progress rekrutmen — kirim link, Lolos CV, Tidak lolos (alur harian)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/lamaran-aksi.ts:302 | Lamaran ini belum terhubung ke lowongan mana pun, jadi paket tesnya tidak bisa dibaca. Tetapkan lowongannya lewat “Tandai lolos CV”, atau pilih tesnya sendiri dari halaman Kandidat. | P8 — dua langkahnya basi: tombol "Tandai lolos CV" sudah diganti "Pindahkan ke Lolos CV", dan panel pembuat link di halaman Kandidat sudah tidak ada (tidak ada lagi route pembuat sesi selain lewat lamaran) | Lamaran ini belum terhubung ke lowongan, jadi paket tesnya tidak bisa dibaca. Pilih lowongannya lewat “Ubah data & posisi” di menu ⋯, lalu kirim lagi. | tinggi · ✅ batch 1 |
| src/app/api/hrd/kiriman/route.ts:394 | Belum terhubung ke lowongan. | P8 — tidak menyebut langkahnya (muncul di daftar penerima jendela Kirim prescreening) | Belum terhubung ke lowongan. Pilih lowongannya lewat “Ubah data & posisi” di menu ⋯. | tinggi · ✅ batch 1 |
| src/app/api/hrd/kiriman/route.ts:402 | Belum terhubung ke lowongan, jadi paket tesnya tidak bisa dibaca. | P8 — tanpa langkah | Belum terhubung ke lowongan, jadi paket tesnya tidak bisa dibaca. Pilih lowongannya lewat “Ubah data & posisi” di menu ⋯. | tinggi · ✅ batch 1 |
| src/app/api/hrd/kiriman/route.ts:408 | Keputusan prescreening-nya belum dicatat "Lanjut". | P8 — tidak menyebut di mana mencatatnya (potongan "belum dicatat" diperiksa uji/f1f2/02-k3.spec.ts — usulan mempertahankannya) | Keputusan prescreening-nya belum dicatat "Lanjut". Catat dulu di tab Lolos CV. | tinggi · ✅ batch 1 |
| src/app/api/hrd/kiriman/route.ts:573 | Prescreening lewat WhatsApp hanya lewat WhatsApp. | P6, P8 — berputar-putar; tidak menyebut kenapa ditolak dan harus memilih apa | Lowongan ini memakai prescreening lewat WhatsApp, jadi tidak bisa dikirim lewat email. Pilih WhatsApp. | sedang |
| src/lib/lamaran-aksi.ts:291 | Lowongan ini memakai prescreening, dan keputusannya belum dicatat untuk kandidat ini. Kirim prescreening dari tab Lolos CV dulu — link psikotes baru bisa diterbitkan setelah diputuskan "Lanjut ke psikotes". | P5, P4 — dua kalimat panjang | Prescreening kandidat ini belum dikirim. Kirim dulu dari tab Lolos CV; link psikotes baru bisa terbit setelah diputuskan "Lanjut ke psikotes". | sedang |
| src/lib/lamaran-aksi.ts:292 | Prescreening kandidat ini belum diputuskan lanjut. Catat keputusannya di tab Lolos CV dulu — link psikotes baru bisa diterbitkan setelah diputuskan "Lanjut ke psikotes". | P5, P4 | Prescreening kandidat ini belum diputuskan lanjut. Catat keputusannya di tab Lolos CV; link psikotes baru bisa terbit setelah diputuskan "Lanjut ke psikotes". | sedang |
| src/lib/lamaran-aksi.ts:217 | Lamaran ini sudah pernah dibuatkan link. Kalau linknya hilang, terbitkan link baru dari halaman sesinya — jangan membuat sesi kedua untuk orang yang sama. | P6, P9 — "jangan membuat sesi kedua" menasihati hal yang memang tidak bisa dilakukan HRD; "Lihat link tes" tidak disebut padahal itulah jalan pertama | Lamaran ini sudah punya link tes. Kalau linknya hilang, pakai “Lihat link tes” di tab Psikotes, atau kirim link baru dari halaman sesinya. | sedang |
| src/lib/lamaran-aksi.ts:360 | Lamaran ini baru saja dibuatkan link oleh permintaan lain. Muat ulang halaman — jangan membuat sesi kedua untuk orang yang sama. | P9 "permintaan lain", "sesi kedua"; P4 | Lamaran ini baru saja dibuatkan link (mungkin oleh HRD lain atau klik ganda). Muat ulang halaman untuk melihatnya. | sedang |
| src/lib/lamaran-aksi.ts:629 | Lamaran ini baru saja dijadwalkan oleh permintaan lain. Muat ulang halaman — jangan membuat sesi kedua untuk orang yang sama. | P9, P4 — sama dengan baris di atas | Lamaran ini baru saja dijadwalkan (mungkin oleh HRD lain atau klik ganda). Muat ulang halaman untuk melihatnya. | sedang |
| src/lib/lamaran-aksi.ts:318 | Lowongan untuk lamaran ini belum punya paket tes yang aktif. Susun paketnya di Rincian lowongan — link tanpa tes adalah sesi yang tidak bisa diselesaikan siapa pun. | P5, P6 — ekor kalimat menjelaskan alasan desain, bukan langkah | Lowongan untuk lamaran ini belum punya paket tes yang aktif. Susun paketnya di Rincian lowongan, lalu kirim lagi. | sedang |
| src/lib/tidak-lolos.ts:93 | Kandidat ini mengundurkan diri — batalkan dulu kalau keliru. | P8 — tidak menyebut tombolnya (alasan tombol Tidak lolos mati di menu ⋯) | Kandidat ini tercatat mengundurkan diri. Kalau keliru, pakai “Batalkan mengundurkan diri” di menu ⋯ dulu. | sedang |
| src/lib/hasil-user.ts:474 | … Penerima hasil melekat pada lowongan, jadi kirimkan satu lowongan pada satu waktu — saring dulu lewat kolom Posisi. | P8 — basi: saringan posisi sudah pindah ke baris saringan di atas tabel, bukan kolom Posisi; P4 (kata "posisi" wajib tetap ada — cek:hasil-user) | Yang tercentang berasal dari ${unik.length} lowongan yang berbeda. Penerima hasil melekat pada lowongan, jadi kirim satu lowongan sekali jalan. Saring dulu lewat pilihan Posisi di atas tabel. | sedang |
| src/lib/kiriman.ts:708 | Butir ini disiapkan akun HRD lain — antrean adalah pekerjaan orang yang menyiapkannya. | P6, P10 — kalimat kedua abstrak, tidak menyebut langkah | Butir ini disiapkan akun HRD lain. Biarkan dia yang mengirimnya, atau kirim ulang dari tab kandidatnya. | sedang |
| src/lib/kiriman.ts:751 | Butir ini tidak menunjuk sesi tes mana pun. | P9, P8 — istilah program, tanpa langkah | Butir ini tidak terhubung ke link tes mana pun. Kirim ulang dari tab Psikotes. | rendah |
| src/app/api/hrd/lamaran/[id]/route.ts:622 | `Tidak lolos di tahap ${tahapKeluar}` | P9 — catatan riwayat di halaman sesi menampilkan kunci tab mentah, mis. "Tidak lolos di tahap TES_TEKNIS" | `Tidak lolos di tahap ${tabLamaranLabel[tahapKeluar].text}` | sedang |
| src/app/api/hrd/lamaran/[id]/route.ts:682 | `Dicadangkan di tahap ${tahapCadangan}.` | P9 — kunci tab mentah ("LOLOS_CV") di riwayat sesi | `Dicadangkan di tahap ${tabLamaranLabel[tahapCadangan].text}.` | sedang |
| src/app/api/hrd/lamaran/[id]/route.ts:789 | `Kandidat mengundurkan diri di tahap ${tahapKeluar}.` | P9 — kunci tab mentah di riwayat sesi | `Kandidat mengundurkan diri di tahap ${tabLamaranLabel[tahapKeluar].text}.` | sedang |

### Halaman sesi & keputusan setelah tes

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/sessions.ts:705 | Kandidat ini belum menyelesaikan satu test pun. Keputusan lanjut/tidak sebaiknya diambil setelah ada hasil yang bisa dibaca. | P8 — "sebaiknya" terdengar saran padahal ini penolakan; "test"/"tes" bercampur | Kandidat ini belum menyelesaikan satu tes pun. Keputusan baru bisa diambil setelah ada hasil yang bisa dibaca. | sedang |
| src/lib/sessions.ts:117 | `Test tidak ditemukan atau tidak aktif: ${missing.join(', ')}` | P9 — yang disebut KODE tes (mis. KRAEPELIN_KOTAK), bukan nama; P8 tanpa langkah (sebaiknya `missing` dipetakan ke nama lewat `sebutanTesHrd()`) | `Tes berikut tidak ada atau sedang dimatikan: ${missing.join(', ')}. Nyalakan di Psikotes → Tes, atau keluarkan dari paket di Rincian lowongan.` | sedang |
| src/lib/sessions.ts:568, src/app/api/hrd/sessions/[sessionId]/route.ts:637 | Test tidak ditemukan. / Test tidak ditemukan pada sesi ini. | P10 ringan — "Test" (Inggris) padahal layar memakai "tes"; tanpa langkah | Tes ini tidak ada di sesi ini. Muat ulang halaman, lalu pilih lagi. | rendah |
| src/lib/sessions.ts:334 | Sesi ini sudah selesai — memperpanjang link tidak ada gunanya. | P10 — nada menghakimi; P4 | Sesi ini sudah selesai dikerjakan, jadi linknya tidak perlu diperpanjang. | rendah |
| src/lib/sesi-buka.ts:78 | Sesi ini dibatalkan, bukan kedaluwarsa. Aktifkan kembali dulu di halaman sesinya — membatalkan dan kedaluwarsa dua hal yang berbeda, dan yang ini keputusan seseorang. | P5, P6 — ekor kalimat menjelaskan konsep, bukan langkah (kata "dibatalkan" wajib tetap ada — cek:sesi) | Sesi ini dibatalkan, bukan kedaluwarsa. Aktifkan kembali dulu di halaman sesinya. | rendah |
| src/lib/sesi-buka.ts:97 | Seluruh test pada sesi ini sudah dikerjakan atau waktunya sudah habis. Membukanya kembali berarti memberi satu orang waktu tambahan pada angka yang dibandingkan dengan orang lain. Kalau … buatkan sesi baru — hasil lamanya tetap tersimpan. | P5 — tiga kalimat untuk satu penolakan (frasa "sesi baru" wajib tetap ada — cek:sesi) | Seluruh tes pada sesi ini sudah dikerjakan atau waktunya habis, jadi tidak bisa dibuka kembali (hasilnya dibandingkan dengan kandidat lain). Kalau kandidat perlu mengulang, buatkan sesi baru; hasil lamanya tetap tersimpan. | rendah |
| src/lib/sesi-buka.ts:165 | `Paling lama ${MAKS_HARI_BUKA} hari dari sekarang. Link tes yang berlaku bertahun-tahun bukan link yang dijaga siapa pun.` | P6 — kalimat kedua abstrak dan berlebihan untuk batas tanggal | `Paling lama ${MAKS_HARI_BUKA} hari dari sekarang. Pilih tanggal yang lebih dekat.` | rendah |
| src/app/api/hrd/sessions/[sessionId]/route.ts:897 | Jadwal interviewnya belum diatur, jadi belum ada undangan yang bisa dikirim. Atur jadwalnya dulu lewat tombol “Atur jadwal”. | P8 ringan — tombolnya sekarang bertuliskan “Atur jadwal & kirim” / “Atur jadwal interview” | Jadwal interviewnya belum diatur, jadi belum ada undangan yang bisa dikirim. Atur jadwalnya dulu lewat “Atur jadwal & kirim”. | rendah |
| src/lib/pipeline.ts:234 | Alasan wajib dipilih untuk penawaran yang ditolak — itu justru bagian paling berguna dari catatan ini. | P5, P6 — ekor kalimat tidak membantu yang sedang mengisi | Pilih alasan kandidat menolak penawaran. | rendah |

### Pengaturan lowongan & pustaka dokumen

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/screening-store.ts:284 | Naskah ini masih dipakai ${…} lowongan. Lepaskan dulu di halaman Lowongan — kalau dihapus sekarang, … dan tautan screening-nya berhenti bisa diterbitkan. | P8 — halaman "Lowongan" sudah jadi Rincian lowongan; akibat "tautan berhenti bisa diterbitkan" sudah tidak benar sejak SoW opsional (28 Agu 2026); P9 "naskah" (layar memakai "SoW") | `SoW ini masih dipakai ${baris._count.lowongan} lowongan. Lepaskan dulu di Rincian lowongan — kalau dihapus sekarang, lowongan itu kehilangan SoW-nya tanpa pemberitahuan.` | sedang |
| src/lib/screening-store.ts:866 | Form ini masih dipakai ${…} lowongan. Lepaskan dulu di halaman Lowongan, atau hapus seluruh formnya sekaligus. | P8 — halaman yang disebut sudah tidak ada (pemetaan ada di Rincian lowongan) | `Form ini masih dipakai ${form._count.paketLowongan} lowongan. Lepaskan dulu di Rincian lowongan, atau hapus seluruh formnya sekaligus.` | sedang |
| src/lib/screening-store.ts:178, :199, :265, :358 +1 lagi (:485) | Naskah tidak ditemukan. | P9 — istilah lama; layar menyebutnya SoW | SoW tidak ditemukan. Muat ulang halaman. | rendah |
| src/lib/screening-store.ts:998 | `${… 'Ujian' : … 'Prescreening' : 'Form'} belum bisa diterbitkan. ${daftar}` | P9 — "Ujian"/"Form" adalah sebutan lama; layar memakai "Tes teknis" dan "Formulir data diri" | `${draf.peran === 'UJIAN' ? 'Tes teknis' : draf.peran === 'PRESCREENING' ? 'Prescreening' : 'Formulir data diri'} belum bisa diterbitkan. ${daftar}` | rendah |
| src/lib/gabung-lowongan.ts:112 | Tidak bisa digabung: user peminta yang sama sudah dikirimi tautan hasil … dari KEDUA lowongan — ${…}. Salah satu tautan harus dicabut lebih dulu, dan itu keputusan orang, bukan program. Nonaktifkan … | P5, P6 — "keputusan orang, bukan program" tidak membantu; huruf besar "KEDUA" | `Tidak bisa digabung: user peminta yang sama sudah dikirimi tautan hasil kandidat yang sama dari kedua lowongan (${bentrok.join('; ')}). Nonaktifkan user tersebut di salah satu lowongan, lalu gabungkan lagi.` | rendah |
| src/app/api/hrd/kiriman/route.ts:237, src/lib/kiriman.ts:250, src/lib/kiriman.ts:293 | Versi template ini tidak ditemukan — muat ulang halaman. | P4 — dash bisa jadi titik | Versi template ini tidak ditemukan. Muat ulang halaman. | rendah |

### Psikotes, norma, CFIT (halaman admin)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/lib/simulasi.ts:99 | Test berikut tidak aktif, jadi tidak bisa dicoba: ${…}. Nyalakan dulu di halaman Test & norma. | P8 — halaman "Test & norma" sudah tidak ada (sekarang Psikotes → Tes); P9 menyebut kode tes | `Tes berikut sedang dimatikan, jadi tidak bisa dicoba: ${hilang.join(', ')}. Nyalakan dulu di Psikotes → Tes.` | sedang |
| src/lib/mailbox.ts:205 | Pengaturan mailbox belum lengkap. Isi IMAP_HOST, IMAP_USER, dan IMAP_PASSWORD di environment variable, lalu jalankan ulang. | P9 — nama env & "environment variable" ke HRD yang menekan "Tarik email"; P8 — HRD tidak bisa melakukannya sendiri | Pengaturan mailbox belum lengkap (IMAP_HOST, IMAP_USER, IMAP_PASSWORD belum diisi). Minta administrator mengisinya, lalu coba tarik email lagi. | sedang |
| src/lib/cfit-gambar-simpan.ts:79 | Gambar soal ini belum dipindah ke penyimpanan Supabase, … Jalankan `npm run cfit:pindah-gambar -- --tulis` lebih dulu. | P9 — perintah terminal di layar | Gambar soal ini belum dipindah ke penyimpanan Supabase, jadi belum bisa diganti. Minta administrator teknis memindahkan gambar CFIT lebih dulu (npm run cfit:pindah-gambar -- --tulis). | rendah |
| src/lib/norma-simpan.ts:171, src/lib/tafsir-simpan.ts:143 | Definisi test ini belum ada. Jalankan npm run db:seed dulu. | P9 — "definisi test" + perintah terminal | Tes ini belum terpasang di database. Minta administrator teknis menjalankan npm run db:seed. | rendah |
| src/lib/hitung-ulang.ts:572 | Hitung ulang oleh ${nama} (rentang …) belum selesai. Lanjutkan jalan itu, atau tunggu sampai selesai. | P9, P10 — "jalan" istilah kode; tombolnya bertuliskan "Lanjutkan hitung ulang" | `Hitung ulang oleh ${nama} (rentang ${terbuka.dari} s.d. ${terbuka.sampai}) belum selesai. Tekan “Lanjutkan hitung ulang”, atau tunggu sampai selesai.` | rendah |
| src/lib/hitung-ulang.ts:117 | Hasil sesi simulasi tidak pernah dihitung — angkanya tidak milik siapa pun. | P6 | Hasil simulasi memang tidak dihitung, jadi tidak bisa dihitung ulang. | rendah |
| src/app/api/hrd/psikotes/cfit/gambar/route.ts:25 | Kiriman tidak terbaca. | P8 — tanpa langkah; "kiriman" ambigu | Unggahan gagal dibaca. Pilih berkas gambarnya lagi, lalu coba lagi. | rendah |
| src/lib/posisi.ts:131 | `Test tidak dikenal: ${asing.join(', ')}` | P9 — kode tes mentah; P8 tanpa langkah | `Tes berikut tidak ada di aplikasi: ${asing.join(', ')}. Muat ulang halaman, lalu susun paketnya lagi.` | rendah |
| src/lib/validation.ts:147 | Jangan pakai password bawaan | P6 — tidak jelas password bawaan yang mana | Password ini mirip password bawaan (changeme…). Pakai yang lain. | rendah |

## Area E1 — Halaman pengaturan HRD (Pengaturan lowongan, Dokumen, Template pesan)

> Dicek: ±720 teks · Perlu diubah: 123 · Terkunci: 22
>
> Hitungan pola: P1 0, P2 0, P3 0, P4 86, P5 14, P6 27, P7 0, P8 5, P9 4, P10 23
>
> Catatan umum: area ini layar HRD (penyiapan), jadi tidak ada yang "tinggi" kecuali satu teks bawaan yang sampai ke kandidat. Temuan paling berat bukan gaya, melainkan **teks yang sudah tidak benar** (P6): naskah SoW yang "membuat tautan screening berhenti bisa diterbitkan" (tidak berlaku sejak 28 Agustus 2026), "halaman Lowongan" (sekarang Rincian lowongan), "empat isian baku" (formulir data diri sekarang lima), "paket tes lewat penanda", dan WA interview yang tidak menyebut `{{link_formulir}}` wajib. Pola terbanyak: em dash (P4) sebagai penyambung kalimat.

### Lintas halaman — pesan gagal cadangan

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:309, src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:60, src/app/hrd/lowongan/PilihDepartemen.tsx:96, src/app/hrd/lowongan/UserLowongan.tsx:142 +2 lagi (screening/DaftarDokumen.tsx:172, screening/NaskahManager.tsx:169) | Tindakan gagal. | P8 | Gagal diproses. Muat ulang halaman, lalu coba lagi. | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:318, :346, :368, src/app/hrd/template-pesan/SalinVersi.tsx:74 +1 lagi (pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:322 "Gagal menyimpan.") | Gagal menyimpan template. / Gagal mengubah keadaan versi. / Gagal menghapus versi. / Gagal menyalin versi. | P8 | (tambahkan di ujung tiap pesan) `… Coba lagi; kalau tetap gagal, muat ulang halaman.` — mis. "Gagal menyimpan template. Coba lagi; kalau tetap gagal, muat ulang halaman." | rendah |
| src/app/hrd/template-pesan/PenyuntingInterview.tsx:44 | Jaringan terputus. | P8 | Koneksi terputus. Periksa internet, lalu coba lagi. | rendah |

### Rincian lowongan (`/hrd/pengaturan-lowongan/[id]`)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:816 | Pustaka formulir masih kosong. Tautannya tetap sah — isinya empat isian baku. | P6 (formulir data diri sekarang LIMA isian baku, termasuk Nomor WhatsApp — `isianBakuUntuk('FORM')`), P4 | Pustaka formulir masih kosong. Tautannya tetap bisa dikirim, isinya hanya isian baku. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:651 | Tanpa soal prescreening dan tanpa template, tahap Lolos CV dilewati: pelamar lowongan ini langsung tampil di tab Psikotes. | P6 (tanpa paket psikotes mereka ke Tes teknis/Interview, bukan Psikotes) | Tanpa soal prescreening dan tanpa template, tahap Lolos CV dilewati: pelamar lowongan ini langsung masuk tahap berikutnya (lihat Perjalanan pelamar di kanan). | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:648 | Belum ada template — belum bisa dikirimi prescreening. | P4 (dikutip di CLAUDE.md Tahap H2 sebagai deskripsi layar, bukan naskah HRD) | Belum ada template, jadi prescreening belum bisa dikirim. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:650 | …pelamar lowongan ini TERTAHAN di tab Lolos CV (berlencana) sampai templatenya ditulis. | P10, P9 ("berlencana") | Soal prescreening sudah dipasang, jadi pelamar lowongan ini tertahan di tab Lolos CV (barisnya diberi lencana) sampai templatenya ditulis. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:783 | Ada tes yang sedang dimatikan — pembuatan link akan menolaknya: link baru untuk kandidat lowongan ini tidak bisa terbit. Nyalakan tesnya, atau keluarkan dari paket. | P4, P5 | Ada tes yang sedang dimatikan, jadi link psikotes untuk kandidat lowongan ini tidak bisa dibuat. Nyalakan tesnya, atau keluarkan dari paket. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:369 | Tersimpan. Nama lowongan sekarang “${namaBaru}” — email baru yang subjeknya masih menulis “${lowongan.nama}” berhenti cocok. | P4, P6 ("berhenti cocok") | `Tersimpan. Nama lowongan sekarang “${namaBaru}”. Email lamaran yang subjeknya masih memakai “${lowongan.nama}” tidak akan cocok lagi ke lowongan ini.` | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:593 | — berubah dari “{lowongan.nama}”. Email baru yang subjeknya masih menulis nama lama berhenti cocok; lamaran yang sudah terhubung tidak terpengaruh. | P4, P5 | (berubah dari “{lowongan.nama}”). Email baru yang subjeknya masih memakai nama lama tidak akan cocok lagi. Lamaran yang sudah terhubung tidak terpengaruh. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:357 | `${tersimpan.join(' dan ')} sudah tersimpan, tetapi ${l.nama} tertahan: ${gagal}` | P10 ("tertahan" = gagal disimpan) | `${tersimpan.join(' dan ')} sudah tersimpan, tapi ${l.nama} gagal disimpan: ${gagal}` | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:439 | Mereka **TIDAK ikut berubah** — tetap mengerjakan paket lama: | P4 | Mereka **tetap mengerjakan paket lama**: | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:607 | Yang berhak menerima hasil kandidat lowongan ini lewat tautan tanpa login, dan yang diundang lebih dulu sebagai tamu interview. | P6, P10 ("diundang lebih dulu" = tercentang bawaan) | Orang yang boleh menerima hasil kandidat lowongan ini lewat tautan tanpa login, dan yang otomatis tercentang sebagai tamu interview. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:453 | …Itu menerbitkan **link baru** — link lama mati, dan kandidatnya harus diberi tahu. Tes yang sudah selesai dikerjakan tidak hilang. | P4 | Kalau salah satunya memang harus mengerjakan paket baru, pakai **Sesuaikan tes** di barisnya (tab Psikotes, Progress rekrutmen). Itu menerbitkan **link baru**: link lama mati, jadi kandidatnya harus diberi tahu. Tes yang sudah selesai tidak hilang. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:598 | — jenjang atau posisi kosong, jadi nama lama dipertahankan. | P4 | (jenjang atau posisi kosong, jadi nama lama tetap dipakai) | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:626, :627 | Lewat WhatsApp — jawaban tidak disimpan / Lewat aplikasi — jawaban tersimpan | P4 | Lewat WhatsApp (jawaban tidak disimpan) / Lewat aplikasi (jawaban tersimpan) | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:661 | …tautan SoW di langkah 2 masih kosong — bagian itu akan kosong di pesan. | P4 | Template memakai `{{sow}}`, tapi tautan SoW di langkah 2 masih kosong, jadi bagian itu kosong di pesan. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:668 | Tautan form di aplikasi — jawaban kandidat tersimpan dan ditinjau lewat “Tinjau jawaban”. Lowongan tanpa soal prescreening melewati tahap Lolos CV. | P4 | Kandidat mengisi tautan form di aplikasi. Jawabannya tersimpan dan ditinjau lewat “Tinjau jawaban”. Lowongan tanpa soal prescreening melewati tahap Lolos CV. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:688, :802, :823 | belum terbit — akan dilewati | P4 | belum terbit, akan dilewati | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:754 | SoW ini **belum punya versi yang terbit** — tautannya tetap terbit, hanya tanpa SoW. Terbitkan di tab Dokumen. | P4 | SoW ini **belum punya versi terbit**. Tautan prescreening tetap terkirim, hanya tanpa SoW. Terbitkan dulu di tab Dokumen. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:765 | Belum ada test yang terdaftar. | P10 (ejaan "test" vs "tes" di layar lain) | Belum ada tes yang terdaftar. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/page.tsx:190 | — lowongan ini {sudah ditutup}, tapi proses mereka tetap jalan; barisnya di Progress rekrutmen bertanda “{tanda.teks}”. | P4 | . Lowongan ini {sudah ditutup / lewat tanggal tutupnya}, tapi proses mereka tetap jalan. Di Progress rekrutmen, barisnya bertanda “{tanda.teks}”. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:170 | …lowongan ini masih berjalan. Menutupnya **tidak menghentikan** proses mereka — tes, interview, dan penawaran tetap jalan — tapi barisnya … akan bertanda “lowongan ditutup”, dan lowongan ini berhenti diusulkan untuk lamaran baru. | P4, P5 | **{berjalan} kandidat** lowongan ini masih berjalan. Menutupnya **tidak menghentikan** proses mereka (tes, interview, dan penawaran tetap jalan), tapi barisnya di Progress rekrutmen akan bertanda **“lowongan ditutup”**. Lowongan ini juga tidak diusulkan lagi untuk lamaran baru. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:212 | **Tidak bisa dihapus.** Ada … yang menunjuk lowongan ini. Yang benar: **tutup** lowongannya lewat saklar — data lamanya utuh dan bisa dibuka lagi. Kalau ini lowongan yang sama dengan yang lain, pakai **Gabungkan**. | P4, P10 ("Yang benar:", "menunjuk"), P9 | **Tidak bisa dihapus.** Ada **{lamaran} lamaran** dan **{sesi} kandidat** yang terhubung ke lowongan ini. **Tutup** saja lowongannya lewat saklar: datanya tetap utuh dan lowongannya bisa dibuka lagi. Kalau lowongan ini sebenarnya sama dengan lowongan lain, pakai **Gabungkan**. | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:226 | Seluruh lamaran, kandidat, catatan prescreening, user peminta beserta tautan hasilnya, dan template **{nama}** dipindahkan ke lowongan yang dipilih, lalu **{nama}** dihapus. Paket tes, dokumen, SoW, departemen, dan anggaran yang berlaku milik lowongan **tujuan**. | P5 | Semua lamaran, kandidat, catatan prescreening, user peminta (beserta tautan hasilnya), dan template **{nama}** dipindah ke lowongan yang dipilih, lalu **{nama}** dihapus. Paket tes, dokumen, SoW, departemen, dan anggaran yang dipakai adalah milik lowongan **tujuan**. **Tidak bisa dibatalkan.** | sedang |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:151 | Buka lagi lowongan **{nama}**? Lowongan ini kembali muncul di pilihan posisi dan ditawarkan lagi saat memilih posisi kandidat. | P5 (dua kali bilang hal sama) | Buka lagi lowongan **{nama}**? Lowongan ini muncul lagi di pilihan posisi kandidat. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:197 | Lowongan ini **belum pernah dipakai** — tidak ada lamaran maupun kandidat yang terpengaruh. | P4 | Lowongan ini **belum pernah dipakai**, jadi tidak ada lamaran atau kandidat yang terpengaruh. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:281 | Sudah ada di tujuan (alamat sama) — digabung jadi satu baris, izin “ikut interview” & “terima hasil” diambil yang paling luas: … | P4, P10 | Sudah ada di lowongan tujuan dengan email yang sama, jadi digabung jadi satu. Izin “ikut interview” dan “terima hasil” memakai yang paling luas: {p.userDigabung.join(', ')}. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:287 | {n} template lowongan asal **dibuang** — lowongan tujuan sudah punya template jenis yang sama, dan itu yang dipakai. | P4 | {p.templateDibuang} template lowongan asal **dibuang** karena lowongan tujuan sudah punya template jenis yang sama, dan template tujuan itulah yang dipakai. | rendah |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:84 | Pratinjau gagal dibaca. | P8 | Pratinjau gagal dimuat. Pilih lowongan tujuannya sekali lagi. | rendah |

### Tab Lowongan (kartu, Buka lowongan baru, user peminta)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/lowongan/IsiLowongan.tsx:163 | Daftar ini terbentuk sendiri dari ketikan di subjek email, jadi isinya masih berupa nama gabungan seperti “Staff IT”. Memecahnya jadi **jenjang jabatan** + **posisi** hanya bisa dilakukan orang — lewat tombol Rincian. | P6 (sejak 31 Agu 2026 lowongan tidak lagi lahir dari subjek email; tombolnya kini "Rincian lowongan"), P4 | Lowongan lama terbentuk sendiri dari ketikan di subjek email, jadi namanya masih gabungan seperti “Staff IT”. Pecah jadi **jenjang jabatan** + **posisi** lewat tombol Rincian lowongan. | sedang |
| src/app/hrd/lowongan/IsiLowongan.tsx:178 | Prescreeningnya tetap dipakai, tapi belum bisa dikirim tanpa template pesan — pelamarnya tertahan di tab Lolos CV: {…}. | P4 | Prescreeningnya tetap dipakai, tapi belum bisa dikirim tanpa template, jadi pelamarnya tertahan di tab Lolos CV: {soalTanpaTemplate.map((b) => b.nama).join(', ')}. Tulis templatenya di halaman **Template pesan**, atau pilih “Lewat aplikasi” di Rincian lowongannya. | sedang |
| src/app/hrd/lowongan/UserLowongan.tsx:176 | Belum ada. Selama daftar ini kosong, hasil tes lowongan ini tidak bisa dikirim ke siapa pun, dan tidak ada tamu interview yang diisikan lebih dulu. | P10 ("diisikan lebih dulu") | Belum ada user peminta. Selama kosong, hasil tes lowongan ini tidak bisa dikirim ke siapa pun, dan kotak tamu interview tidak terisi otomatis. | sedang |
| src/app/hrd/lowongan/UserLowongan.tsx:388 | Pilihan “Terima hasil” jadi centang bawaan saat HRD mengirim hasil; tetap bisa diubah saat mengirim. Mencabut centangnya juga menghapus … **Formulir data diri tidak pernah dikirim ke user**, dan dari prescreening yang terbaca hanya keputusan serta sikap SoW — catatan HRD tidak ikut. Setiap centang tersimpan langsung, tidak ikut tombol “Simpan perubahan”. | P5, P4 | Centang “Terima hasil” jadi pilihan bawaan saat mengirim hasil, dan masih bisa diubah saat itu. Mencabut centangnya juga menghapus bagian itu dari tautan yang sudah terkirim ke orang itu. **Formulir data diri tidak pernah dikirim ke user.** Dari prescreening, user hanya membaca keputusan dan sikap SoW, tanpa catatan HRD. Setiap centang langsung tersimpan, tidak menunggu “Simpan perubahan”. | sedang |
| src/app/hrd/lowongan/UserLowongan.tsx:258 | … akan kehilangan bagian **{bagian}** — **{n}** di antaranya tidak menyisakan bagian apa pun dan ikut dicabut. Mencentang kembali tidak mengembalikannya; hasilnya harus dikirim ulang. | P4 | **{n}** tautan hasil milik {u.nama} akan kehilangan bagian **{bagian}**, dan **{d.dicabut}** di antaranya ikut dicabut karena tidak tersisa bagian apa pun. Mencentang lagi tidak mengembalikannya; hasilnya harus dikirim ulang. (frasa "tautan hasil milik" dipertahankan — dicari 05-hasil-k1.spec) | rendah |
| src/app/hrd/lowongan/UserLowongan.tsx:304 | …tautan hasil milik {u.nama} akan dicabut — halaman hasilnya tidak bisa dibuka lagi. | P4 | **{u.tautanBerlaku}** tautan hasil milik {u.nama} akan dicabut, jadi halaman hasilnya tidak bisa dibuka lagi. | rendah |
| src/app/hrd/lowongan/UserLowongan.tsx:339 | **Tautan hasil lamanya tidak pulih** — kirim ulang hasilnya kalau perlu. | P4 | **Tautan hasil lamanya tidak pulih.** Kirim ulang hasilnya kalau perlu. (frasa tebal dipertahankan — dicari 01-penegasan.spec) | rendah |
| src/app/hrd/lowongan/UserLowongan.tsx:220 | Ya — jadi tamu undangan | P4 | Ya, jadi tamu undangan | rendah |
| src/app/hrd/lowongan/LowonganManager.tsx:220 | dibuka tanpa batas | P6 (artinya tanggal buka belum diisi, bukan "tanpa batas") | dibuka (tanggal buka belum diisi) | rendah |
| src/app/hrd/lowongan/LowonganManager.tsx:295 | Jenjang jabatan dan posisi wajib diisi — keduanya menyusun nama lowongannya. | P4 | Isi jenjang jabatan dan posisi dulu. Nama lowongan disusun dari keduanya. | rendah |
| src/app/hrd/lowongan/LowonganManager.tsx:307 | Lowongan gagal dibuat. | P8 | Lowongan gagal dibuat. Coba lagi sebentar lagi. | rendah |
| src/app/hrd/lowongan/IsiLowongan.tsx:204 | …diatur di **Rincian lowongan** — begitu pula buka/tutup, **Gabungkan**, dan **Hapus**. Yang di sini cuma ringkasannya. | P4 | Prescreening, SoW, paket psikotes, tes teknis, formulir data diri, dan user peminta diatur di **Rincian lowongan**, begitu juga buka/tutup, **Gabungkan**, dan **Hapus**. Di sini hanya ringkasannya. | rendah |
| src/app/hrd/lowongan/IsiLowongan.tsx:210 | Perbedaan yang lebih jauh — “Staff IT” dan “IT Support” — tetap jadi dua baris, dan hanya orang yang bisa memutuskan keduanya sama. Untuk itulah tombol **Gabungkan**. | P4 | Ketikan posisi di subjek email dicocokkan ke daftar ini tanpa peduli huruf besar-kecil dan spasi berlebih. Perbedaan yang lebih jauh, misalnya **“Staff IT”** dan **“IT Support”**, tetap jadi dua baris. Hanya orang yang bisa memutuskan keduanya sama, lewat tombol **Gabungkan**. | rendah |
| src/app/hrd/lowongan/IsiLowongan.tsx:227 | **Anggaran gaji hanya terlihat HRD** — tidak pernah tampil ke kandidat, ke user peminta, maupun di surat apa pun. | P4 | **Anggaran gaji hanya terlihat HRD**: tidak pernah tampil ke kandidat, user peminta, atau di surat apa pun. | rendah |

### Tab Dokumen — daftar & penyunting dokumen

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/screening/DaftarDokumen.tsx:265 | Tes teknis dikerjakan kandidat lewat tautan aplikasi setelah psikotes, lalu dipasang ke lowongan di Rincian lowongan. | P6 (urutan kalimat terbalik: kesannya kandidat yang memasang) | Tes teknis disusun di sini, lalu dipasang ke lowongan di Rincian lowongan. Kandidat mengerjakannya lewat tautan aplikasi setelah psikotes. | sedang |
| src/app/hrd/screening/DaftarDokumen.tsx:622 | **Versi ini sudah dikirim ke {n} kandidat.** Server akan menolak menghapusnya — pertanyaan yang mereka baca harus tetap bisa dibuka. Kalau tidak dipakai lagi, berlakukan versi lain. | P9 ("Server"), P4 | **Versi ini sudah dikirim ke {hapusVersi.terkirim} kandidat, jadi tidak bisa dihapus:** pertanyaan yang mereka terima harus tetap bisa dibuka. Kalau tidak dipakai lagi, berlakukan versi lain. | sedang |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:339 | Draf tersimpan. Belum dikirim ke siapa pun — kandidat tetap menerima versi yang berlaku. | P4 | Draf tersimpan. Kandidat tetap menerima versi yang berlaku. (awalan "Draf tersimpan." dipertahankan — dicari m1.spec) | sedang |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:485 | Yang tampil sekarang versi berlaku (v{versiBerlaku}). Menyimpan — draf maupun versi — menimpa draf itu. | P4 | Yang tampil sekarang versi berlaku (v{versiBerlaku}). Menyimpan draf atau versi baru akan menimpa draf itu. | sedang |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:444 | Lowongan bermode WhatsApp mengirim soal ini sebagai teks bernomor lewat penanda `{{pertanyaan}}`; mode lewat aplikasi mengirimnya sebagai tautan. | P10 ("bermode") | Di lowongan mode WhatsApp, soal ini dikirim sebagai teks bernomor lewat penanda `{{pertanyaan}}`. Di mode aplikasi, soal ini dikirim sebagai tautan. | rendah |
| src/app/hrd/screening/DaftarDokumen.tsx:260 | Prescreening disusun di sini, lalu dipasang ke lowongan di Rincian lowongan. Lowongan bermode WhatsApp mengirimnya sebagai teks bernomor lewat penanda `{{pertanyaan}}`. | P10 ("bermode") | Prescreening disusun di sini, lalu dipasang ke lowongan di Rincian lowongan. Lowongan mode WhatsApp mengirimnya sebagai teks bernomor lewat penanda `{{pertanyaan}}`. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:616 | Nama ini dibaca HRD saat memilih di Rincian lowongan; pada mode lewat aplikasi ia juga jadi kepala bagian di halaman kandidat. | P10, P5 | Tampil saat HRD memilih dokumen di Rincian lowongan. Di mode aplikasi, nama ini juga jadi judul bagian di halaman kandidat. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:617, src/app/hrd/screening/DaftarDokumen.tsx:520 | Dibaca HRD saat memilih di Rincian lowongan, dan kandidat sebagai kepala bagian. | P10 | Tampil saat HRD memilih dokumen di Rincian lowongan, dan jadi judul bagian di halaman kandidat. (Daftar:520 untuk prescreening: "Tampil saat HRD memilih dokumen di Rincian lowongan.") | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:522 | Belum bisa disimpan sebagai versi baru — {n} hal perlu dibetulkan: | P4 | Belum bisa disimpan sebagai versi baru. Ada {masalah.length} hal yang perlu dibetulkan: | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:596 | Seret untuk mengubah urutan — judul bagian ikut membawa isinya. Nomor dihitung ulang otomatis. | P4 | Seret untuk mengubah urutan. Judul bagian ikut membawa isinya, dan nomor dihitung ulang otomatis. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:645 | — tampil di halaman pertama, sebelum soal | P4 | (tampil di halaman pertama, sebelum soal) | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:677 | Selalu ikut di setiap tautan dan tidak bisa dihapus — tanpa itu formulir kehilangan cara mengenali siapa yang mengisi. | P4, P10 | Selalu ikut di setiap tautan dan tidak bisa dihapus, karena dari isian inilah pengisinya dikenali. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:830 | `{b.label} — terisi otomatis` | P4 | `{b.label} (terisi otomatis)` | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:876 | Memakai isi yang sedang disunting — pertanyaan yang belum disimpan ikut dicoba. Tidak ada yang tersimpan atau dikirim. | P4 | Memakai isi yang sedang disunting, termasuk pertanyaan yang belum disimpan. Tidak ada yang tersimpan atau dikirim. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1176 | Kunci jawaban (opsional, hanya dibaca pada mode lewat aplikasi; tidak pernah menggugurkan) | P5, P6 ("tidak pernah menggugurkan" siapa?) | Kunci jawaban (opsional). Hanya dipakai di mode aplikasi untuk menghitung jawaban benar; kandidat tidak pernah digugurkan otomatis. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1203 | tanpa kunci | P6 (tombol, bukan keadaan) | Hapus kunci | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1222 | Opsional; Google Drive, Docs, atau Sheets dengan akses “siapa saja yang punya tautan”. Tidak ada unggah berkas. | P6 (nama akses beda dengan Rincian lowongan:728 "Siapa saja yang memiliki link"), P10 | Opsional. Pakai tautan Google Drive, Docs, atau Sheets dengan akses “Siapa saja yang memiliki link”. Berkas tidak bisa diunggah di sini. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1235 | Keterangan untuk kandidat — opsional, tampil di bawah pertanyaan | P4 | Keterangan untuk kandidat (opsional, tampil di bawah pertanyaan) | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:425 | Isinya sama persis dengan versi ${versiBerlaku} yang berlaku — tidak ada yang perlu disimpan | P4 | `Isinya sama dengan versi ${versiBerlaku} yang berlaku, jadi tidak ada yang perlu disimpan` | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx:203 | Selesai — simulasi terkirim | P6 (bertentangan dengan "tidak ada yang terkirim" di :396), P4 | Simulasi selesai | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx:260 | Jenjang jabatan & posisi dipilih kandidat dari daftar lowongan — tidak bisa dicoba di sini. | P4 | Jenjang jabatan & posisi dipilih kandidat dari daftar lowongan, jadi tidak bisa dicoba di sini. | rendah |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx:396 | **Simulasi selesai — tidak ada yang terkirim.** | P4 | **Simulasi selesai, tidak ada yang terkirim.** (awalan "Simulasi selesai" dipertahankan — dicari uji/screenshot/foto-susulan.ts) | rendah |
| src/app/hrd/screening/DaftarDokumen.tsx:489 | Judul ditanyakan lebih dulu; pertanyaannya disusun di halaman berikutnya. | P10 (kotaknya berlabel "Nama dokumen", bukan judul) | Beri nama dulu. Pertanyaannya disusun di halaman berikutnya. | rendah |
| src/app/hrd/screening/DaftarDokumen.tsx:672 | …jadi pertanyaannya tidak dihapus — hanya dikeluarkan dari pustaka. | P4 | **Dokumen ini sudah dikirim ke {n} kandidat,** jadi pertanyaannya tidak dihapus, hanya dikeluarkan dari pustaka. Jawaban yang sudah masuk tetap bisa dibaca lengkap. | rendah |
| src/app/hrd/screening/DaftarDokumen.tsx:684, src/app/hrd/screening/NaskahManager.tsx:918 | Namanya kami sebutkan setelah ini. | P6 | Daftar namanya muncul setelah dihapus. | rendah |
| src/app/hrd/screening/DaftarDokumen.tsx:708 | `"${out.judul}" dikeluarkan dari pustaka. Sudah dikirim ke ${…} kandidat, jadi pertanyaannya TIDAK dihapus — jawaban yang sudah masuk tetap bisa dibaca lengkap.` | P4 | `"${out.judul}" dikeluarkan dari pustaka. Dokumen ini sudah dikirim ke ${out.dipakaiKandidat} kandidat, jadi pertanyaannya tidak dihapus dan jawaban yang sudah masuk tetap bisa dibaca lengkap.` | rendah |
| src/app/hrd/screening/DaftarDokumen.tsx:756 | Jenis mengelompokkan formulir supaya enam bulan lagi masih terbaca untuk apa satu form disusun. Ia tidak mengubah apa yang ditanyakan ke kandidat. | P5, P10 | Jenis hanya label pengelompok, supaya nanti masih jelas untuk apa satu form dibuat. Pertanyaan ke kandidat tidak berubah. | rendah |
| src/app/hrd/screening/IsiDokumen.tsx:62 | …dipilih di **Rincian lowongan** (tab Lowongan → tombol Rincian), bersama paket psikotes dan tautan SoW-nya. / …lewat penanda `{{pertanyaan}}` di template pesan lowongan — pratinjaunya tampil di samping penyusun soal. | P6 (tombolnya "Rincian lowongan"), P4 | (paragraf 1) Di sini disusun **soal prescreening**, **soal tes teknis**, dan **formulir data diri**. Lowongan mana memakai yang mana dipilih di **Rincian lowongan** (tab Lowongan → Rincian lowongan), bersama paket psikotes dan tautan SoW-nya. (paragraf 2) Prescreening lewat WhatsApp memakai soal dari sini lewat penanda `{{pertanyaan}}` di template pesan lowongan; pratinjaunya tampil di samping penyusun soal. Bunyi pesan lengkapnya diatur di halaman **Template pesan**. | rendah |

### SoW lewat aplikasi (`NaskahManager`)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/screening/NaskahManager.tsx:208 | Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. Kalau lanjut, link tes akan kami kirim ke email Anda. | P6 (isi bawaan yang dibaca KANDIDAT; "Kalau lanjut" kabur, dan link tes kini bisa lewat WhatsApp) | Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. Kalau Anda lolos ke tahap berikutnya, kami akan menghubungi Anda lewat email atau WhatsApp. | sedang |
| src/app/hrd/screening/NaskahManager.tsx:318 | Dilepaskan dari {n} lowongan: … — lowongan itu sekarang tanpa naskah, dan tautan screening-nya belum bisa diterbitkan sampai dipilihkan naskah lain. | P6 (TIDAK BENAR sejak 28 Agu 2026: SoW opsional, tautan tetap terbit), P4 | `Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')}. Lowongan itu sekarang tanpa SoW; tautan prescreening-nya tetap terbit, hanya tanpa SoW.` | sedang |
| src/app/hrd/screening/NaskahManager.tsx:853 | …Kalau tidak ada yang tersisa, naskah ini tidak punya versi berlaku sama sekali dan tautan screening yang memakainya berhenti bisa diterbitkan. | P6 (tidak benar lagi: tautan tetap terbit tanpa SoW) | Ini versi yang **sedang berlaku**. Setelah dihapus, versi terbit tertinggi yang tersisa otomatis menggantikannya. Kalau tidak ada yang tersisa, naskah ini tidak punya versi berlaku, dan tautan prescreening yang memakainya terbit tanpa SoW. | sedang |
| src/app/hrd/screening/NaskahManager.tsx:915 | **{n} lowongan memakai naskah ini** dan akan dilepaskan. Lowongan itu jadi tanpa naskah, dan tautan screening-nya **berhenti bisa diterbitkan** sampai dipilihkan naskah lain di halaman **Lowongan**. Namanya kami sebutkan setelah ini. | P6 (dua hal tidak benar lagi: tautan tetap terbit; pilihannya di Rincian lowongan) | **{buang.lowongan} lowongan memakai naskah ini** dan akan dilepaskan. Tautan prescreening lowongan itu tetap terbit, hanya **tanpa SoW**, sampai dipilihkan naskah lain di **Rincian lowongan**. Daftar namanya muncul setelah naskah dihapus. | sedang |
| src/app/hrd/screening/NaskahManager.tsx:845 | **{n} kandidat sudah menyetujui versi ini.** Server akan menolak menghapusnya. Naskah yang mereka baca harus tetap bisa dibuka — itulah yang membuktikan apa yang mereka setujui. | P9, P4 | **{hapus.persetujuan} kandidat sudah menyetujui versi ini, jadi tidak bisa dihapus.** Naskah yang mereka baca harus tetap bisa dibuka sebagai bukti apa yang mereka setujui. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:897 | …jadi naskahnya tidak dihapus — hanya dikeluarkan dari pustaka. … Yang hilang cuma tempatnya di daftar ini dan pilihannya di halaman **Lowongan**. | P6 ("halaman Lowongan"), P4 | **{disetujui} kandidat sudah menyetujui naskah ini,** jadi naskahnya tidak dihapus, hanya dikeluarkan dari pustaka. Jawaban yang sudah masuk tetap bisa dibuka lengkap dengan naskah yang mereka baca. Yang hilang cuma tempatnya di daftar ini dan pilihannya di **Rincian lowongan**. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:350 | SoW (ketentuan kerja) adalah yang dibaca kandidat di akhir tautan prescreening, lalu disetujui atau tidak. Kumpulkan semuanya di sini — satu naskah bisa dipakai beberapa lowongan, dan tiap lowongan memilih naskah mana yang dikirim … di halaman **Lowongan**. | P6 ("halaman Lowongan"), P4, P5 | SoW (ketentuan kerja) dibaca kandidat di akhir tautan prescreening, lalu disetujui atau tidak. Satu naskah bisa dipakai beberapa lowongan; naskah untuk tiap lowongan dipilih di **Rincian lowongan**. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:656, :972 | Inilah yang Anda baca saat memilih naskah di halaman **Lowongan**. Sebutkan untuk siapa naskah ini — “Ketentuan 2” tidak bisa dibedakan dari yang lain enam bulan lagi. | P6 ("halaman Lowongan"), P4 | Judul ini yang tampil saat memilih naskah di **Rincian lowongan**. Sebutkan untuk siapa naskah ini; “Ketentuan 2” sulit dibedakan dari yang lain enam bulan lagi. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:500 | 'draf — belum bisa dibuka kandidat' / \`versi N — inilah yang diterima kandidat\` / \`versi N — versi lama\` | P4, P6 (versi terbit yang belum berlaku bisa lebih BARU, bukan "versi lama") | 'draf, belum bisa dibuka kandidat' / `versi ${versiDibaca.versi} · yang diterima kandidat` / `versi ${versiDibaca.versi} · tidak berlaku` | rendah |
| src/app/hrd/screening/NaskahManager.tsx:545 | Kembali memakai versi ${out.versi}. | P6 (bisa jadi versi yang lebih baru) | `Versi ${out.versi} sekarang berlaku.` | rendah |
| src/app/hrd/screening/NaskahManager.tsx:212 | Naskah baru dibuat. Isinya masih kosong — belum bisa dibuka kandidat mana pun. | P4 | Naskah baru dibuat. Isinya masih kosong dan belum bisa dibuka kandidat. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:238 | Draf tersimpan. Belum bisa dibuka kandidat — tekan Terbitkan untuk itu. | P4 | Draf tersimpan. Kandidat baru bisa membacanya setelah Anda menekan Terbitkan. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:258 | …dan langsung berlaku karena naskah ini belum punya versi berlaku sama sekali. Versi berikutnya tidak akan begitu. | P6, P10 | `Terbit sebagai versi ${out.versi} dan langsung berlaku, karena naskah ini belum punya versi yang berlaku. Versi berikutnya baru berlaku setelah Anda memberlakukannya.` | rendah |
| src/app/hrd/screening/NaskahManager.tsx:261 | Terbit sebagai versi ${out.versi}, tapi BELUM berlaku — kandidat masih menerima versi yang lama. … | P4 | `Terbit sebagai versi ${out.versi}, tapi belum berlaku. Kandidat masih menerima versi lama. Tekan "Berlakukan versi ini" kalau sudah waktunya.` | rendah |
| src/app/hrd/screening/NaskahManager.tsx:315 | …kandidat sudah menyetujuinya, jadi naskahnya TIDAK dihapus — jawaban mereka tetap bisa dibuka seperti semula. … | P4 | `"${out.judul}" dikeluarkan dari pustaka. ${out.dipakaiKandidat} kandidat sudah menyetujuinya, jadi naskahnya tidak dihapus dan jawaban mereka tetap bisa dibuka. Yang hilang hanya tempatnya di daftar ini dan di Rincian lowongan.` | rendah |
| src/app/hrd/screening/NaskahManager.tsx:355 | Isinya **tidak** kami isi dengan contoh: SoW mengikat orang, dan contoh yang sudah terpasang cepat atau lambat terbit apa adanya. | P10 | Sengaja **tidak ada** contoh: SoW mengikat orang, dan contoh yang sudah terpasang cepat atau lambat terbit apa adanya. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:436 | Preview | P10 (di tempat lain "Pratinjau") | Pratinjau | rendah |
| src/app/hrd/screening/NaskahManager.tsx:595 | Isinya muncul di sini persis seperti yang akan dibaca kandidat — termasuk tebal, miring, dan perataannya. | P4 | Isinya muncul di sini persis seperti yang dibaca kandidat, termasuk tebal, miring, dan perataannya. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:629 | Belum bisa diterbitkan — {n} hal perlu dibereskan: | P4 | Belum bisa diterbitkan. Ada {masalah.length} hal yang perlu dibereskan: | rendah |
| src/app/hrd/screening/NaskahManager.tsx:683 | Yang tersimpan tetap **teks, bukan HTML** — tombol di atas cuma menaruh penanda seperti `**tebal**` yang diterjemahkan aplikasi saat ditampilkan. Boleh ditempel langsung dari Word; yang ikut cuma tulisannya, bukan formatnya. Lihat hasilnya di **Pratinjau**. | P5, P4 | Yang tersimpan tetap **teks biasa, bukan HTML**. Tombol di atas hanya menaruh penanda seperti `**tebal**`, lalu aplikasi menerjemahkannya saat ditampilkan. Teks dari Word boleh ditempel langsung, tapi formatnya tidak ikut. Cek hasilnya di **Pratinjau**. {n} huruf. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:769, :782 | Masih ada yang perlu dibereskan — daftarnya di atas. | P4 | Masih ada yang perlu dibereskan. Lihat daftarnya di atas. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:793 | **Terbitkan** membekukan naskahnya tanpa mengubah apa yang diterima kandidat — berguna untuk menyiapkan naskah pengganti lebih dulu. Yang menggantinya tombol **Berlakukan versi ini**, kapan pun. | P6 ("Yang menggantinya" kabur), P4 | **Terbitkan** mengunci naskah tanpa mengubah yang diterima kandidat, berguna untuk menyiapkan pengganti lebih dulu. Untuk memakainya, tekan **Berlakukan versi ini** kapan saja. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:951 | Naskah baru dimulai dari **kosong**, bukan disalin dari yang sudah ada — untuk itu tombolnya **Buat versi baru** pada naskah yang bersangkutan. | P4, P10 | Naskah baru dimulai dari **kosong**. Untuk menyalin naskah yang sudah ada, pakai **Buat versi baru** di naskah itu. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:979 | …Keduanya butuh langkah tersendiri — Terbitkan di sini, lalu pilih naskahnya di Rincian lowongan. | P4 | Yang dibuat di sini masih **draf**: belum bisa dibuka kandidat, dan belum terpasang di lowongan mana pun. Keduanya butuh langkah sendiri: Terbitkan di sini, lalu pilih naskahnya di Rincian lowongan. | rendah |
| src/app/hrd/screening/NaskahManager.tsx:1107 | Pratinjau — kotaknya tidak bisa diisi di sini. Pertanyaan tambahan datang dari form yang dipilih di Rincian lowongan. | P4, P5 (label huruf besar sepanjang dua kalimat) | Pratinjau (kotak tidak bisa diisi). Pertanyaan lain datang dari dokumen yang dipasang di Rincian lowongan. | rendah |

### Template pesan (`/hrd/template-pesan`)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/template-pesan/page.tsx:324 | Nama posisi dan paket tes sudah berbeda per kandidat lewat penanda, jadi tidak perlu template per lowongan. | P6 (tidak ada penanda paket tes; nama tes justru DILARANG di pesan) | Nama dan posisi sudah berbeda per kandidat lewat penanda, jadi tidak perlu template per lowongan. | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:569 | **Belum ada versi WhatsApp undangan interview** — panel kirim WA interview belum punya pesan untuk dipakai. Tulis di bawah; menyimpannya membuat Versi A. Wajib memuat {{tanggal}} dan {{jam}}. | P6 (sejak 28 Okt 2026 `{{link_formulir}}` juga wajib — template-wa.ts:52), P4 | **Belum ada versi WhatsApp undangan interview**, jadi panel kirim WA interview belum punya pesan. Tulis di bawah; menyimpannya membuat Versi A. Wajib memuat `{{tanggal}}`, `{{jam}}`, dan `{{link_formulir}}`. | sedang |
| src/app/hrd/template-pesan/page.tsx:258 | Tidak ada template umum. Lowongan yang memasang soal prescreening tapi belum punya template: pelamarnya tertahan di Lolos CV. Tanpa soal dan tanpa template: tanpa prescreening. Lowongan lewat aplikasi tidak tampil di sini. | P10 (gaya catatan telegram) | Tidak ada template umum. Kalau lowongan sudah memasang soal prescreening tapi belum punya template, pelamarnya tertahan di Lolos CV. Tanpa soal dan tanpa template, lowongan itu tidak memakai prescreening. Lowongan mode aplikasi tidak tampil di sini. | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:521 | Belum ada template — lowongan ini belum bisa dikirimi prescreening. | P4 | Belum ada template, jadi lowongan ini belum bisa dikirimi prescreening. | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:390, :525 | …kandidat barunya melewati prescreening dan langsung masuk Psikotes / …kandidat lowongan ini melewati tahap prescreening dan langsung masuk Psikotes. | P6 (tanpa paket psikotes, tujuannya Tes teknis/Interview) | (:390) kandidat barunya melewati prescreening dan langsung masuk tahap berikutnya / (:525) Selama tidak ada template dan tidak ada soal prescreening yang dipasang, kandidat lowongan ini melewati prescreening dan langsung masuk tahap berikutnya. | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:504 | ↻ Dirotasi otomatis di antara ${n} versi aktif — dipilih saat kandidat masuk antrean WhatsApp, bergiliran mulai dari versi acak, jadi pesan berurutan tidak pernah sama. | P4, P5 | `↻ Dirotasi otomatis di antara ${jumlahAktif} versi aktif: dibagi bergiliran saat kandidat masuk antrean WhatsApp, mulai dari versi acak, jadi dua pesan berurutan tidak pernah sama.` | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:503 | ↻ Dirotasi otomatis di antara ${n} versi aktif — panel kirim WA interview memilih acak, menghindari yang terakhir dipakai. | P4 | `↻ Dirotasi otomatis di antara ${jumlahAktif} versi aktif. Panel kirim WA interview memilih acak dan menghindari versi yang terakhir dipakai.` | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:556 | **Template email interview belum dibuat** — email undangan interview ke kandidat belum bisa dikirim sampai template ini disimpan. Kotak di bawah berisi contoh awal. | P4 | **Template email interview belum dibuat.** Email undangan interview ke kandidat belum bisa dikirim sampai template ini disimpan. Kotak di bawah berisi contoh awal. | sedang |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:509, :511, :512 | Tidak ada versi aktif — ${akibat}. / Tidak ada versi aktif — panel kirim WA interview meminta HRD memilih versi dulu. / Tidak ada versi aktif — yang terkirim naskah bawaan aplikasi. | P4 | `Tidak ada versi aktif, jadi ${akibatTanpaVersi}.` / Tidak ada versi aktif. Panel kirim WA interview akan meminta HRD memilih versi dulu. / Tidak ada versi aktif, jadi yang terkirim naskah bawaan aplikasi. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:561, :576 | Belum ada template tersimpan untuk saluran ini — yang terkirim sekarang naskah bawaan di bawah. / Belum ada versi tersimpan — yang terkirim sekarang naskah bawaan di bawah. Menyimpannya membuat Versi A. | P4 | Belum ada template tersimpan untuk saluran ini. Yang terkirim sekarang naskah bawaan di bawah. / Belum ada versi tersimpan. Yang terkirim sekarang naskah bawaan di bawah; menyimpannya membuat Versi A. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:551 | Belum tersimpan — kotak berisi contoh awal. | P4 | Belum tersimpan. Kotak di bawah berisi contoh awal. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:353 | ${…} tidak ikut rotasi lagi — tetap tersimpan. | P4 | `${sebutanVersi(versi)} keluar dari rotasi, tapi tetap tersimpan.` | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:429, :430 | ${n} kandidat masih di Lolos CV — versi di bawah tetap dirotasi… / Tidak ada kandidat di Lolos CV lagi — versinya tetap tersimpan… | P4 | `${lowonganDitutup.kandidatLolosCv} kandidat masih di Lolos CV. Versi di bawah tetap dirotasi untuk mereka dan masih bisa disunting.` / Tidak ada kandidat di Lolos CV lagi. Versinya tetap tersimpan dan bisa disalin ke lowongan baru. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:683 | Ini versi aktif **terakhir** lowongan ini — sesudahnya {akibatTanpaVersi}. | P4 | Ini versi aktif **terakhir** lowongan ini. Sesudah dihapus, {akibatTanpaVersi}. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:719 | Versi aktif terakhir — mematikannya: ${akibatTanpaVersi}. | P4, P10 | `Ini versi aktif terakhir. Kalau dimatikan, ${akibatTanpaVersi}.` | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:808, :809 | — lowongan ini belum punya tautan SoW / — belum ada soal prescreening yang terbit | P4 | (lowongan ini belum punya tautan SoW) / (belum ada soal prescreening yang terbit) | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:815 | Pertanyaan diambil dari prescreening yang dipasang di lowongan; SoW dari tautan di Rincian lowongan — keduanya data sungguhan. | P4 | Pertanyaan dan SoW-nya data sungguhan: pertanyaan dari prescreening yang dipasang di lowongan, SoW dari tautan di Rincian lowongan. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:817 | Jadwalnya contoh — saat dikirim, tanggal, jam, dan tempat dibaca dari jadwal kandidat. | P4 | Jadwalnya contoh. Saat dikirim, tanggal, jam, dan tempat diambil dari jadwal kandidat. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:820 | Tabel rincian (hari & waktu, tempat, catatan) dan tautan formulir disisipkan di tempat {{rincian}} — jadwalnya contoh, saat dikirim dibaca dari jadwal kandidat. Selebihnya persis seperti yang ditulis di template. | P4, P5 | Tabel rincian (hari & waktu, tempat, catatan) dan tautan formulir disisipkan di tempat {{rincian}}. Jadwal di sini contoh; saat dikirim, jadwalnya diambil dari jadwal kandidat. Selebihnya persis seperti yang ditulis di template. | rendah |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:849 | ${jumlah} versi disalin dalam keadaan NONAKTIF — baca dulu, lalu centang "Aktif dalam rotasi". | P4 | `${jumlah} versi disalin dalam keadaan nonaktif. Baca dulu, lalu centang "Aktif dalam rotasi".` | rendah |
| src/app/hrd/template-pesan/page.tsx:226, :227 | tidak ada versi aktif — belum bisa dikirimi prescreening / belum ada template — belum bisa dikirimi prescreening | P4 | tidak ada versi aktif, prescreening belum bisa dikirim / belum ada template, prescreening belum bisa dikirim | rendah |
| src/app/hrd/template-pesan/page.tsx:326 | Pesan tautan ujian tulis dari tab Tes teknis. Soal ujiannya sendiri diambil dari lowongan masing-masing. | P10 (campur "ujian tulis" dan "Tes teknis") | Pesan berisi tautan tes teknis, dikirim dari tab Tes teknis. Soalnya mengikuti lowongan masing-masing. | rendah |
| src/app/hrd/template-pesan/page.tsx:43 | Email · WhatsApp beberapa variasi, dirotasi | P10 (butir lain memakai "versi") | Email · WhatsApp beberapa versi, dirotasi | rendah |
| src/app/hrd/template-pesan/SalinVersi.tsx:172 | Kalimat yang diketik langsung (bukan lewat penanda) ikut tersalin apa adanya — **periksa kalau ada yang menyebut posisi atau soal lowongan sumber.** | P4 | Kalimat yang diketik langsung (bukan lewat penanda) ikut tersalin apa adanya. **Periksa apakah ada yang menyebut posisi atau soal lowongan sumber.** `{{pertanyaan}}` dan `{{sow}}` otomatis mengikuti lowongan ini. Versi salinan masuk dalam keadaan **nonaktif** sampai Anda mengaktifkannya. | rendah |
| src/app/hrd/template-pesan/SalinVersi.tsx:133 | Lowongan yang ditutup tetap bisa jadi sumber — mis. menyalin pesan periode lalu ke lowongan baru untuk posisi yang sama. | P4 | Lowongan yang ditutup tetap bisa jadi sumber, misalnya untuk menyalin pesan periode lalu ke lowongan baru dengan posisi yang sama. | rendah |
| src/app/hrd/template-pesan/SalinVersi.tsx:117, :126 | {s.nama} — {n} versi / {s.nama} (ditutup) — {n} versi | P4 | {s.nama} · {s.versi.length} versi / {s.nama} (ditutup) · {s.versi.length} versi | rendah |

## Area E2 — Halaman psikotes & hasil HRD (psikotes/**, tes/**, simulasi/**, results/**, sessions/**)

> Dicek: ±520 teks · Perlu diubah: 92 (+ ±20 temuan rendah yang hanya diringkas) · Terkunci: 21
>
> Hitungan pola: P1 0, P2 0, P3 0, P4 52, P5 14, P6 10, P7 0, P8 14, P9 17, P10 25
>
> Catatan pembacaan: semua berkas `results/[resultId]/*Profile.tsx` dipakai `ProfilHasil`, termasuk di halaman user `/u` (`untukUser`). Karena itu keterangan di kartu Belbin, PAPI, CFIT, dan Kraepelin kotak juga dibaca user departemen, dan barisnya saya beri prioritas **tinggi**. Di `/u` peringatan perhitungan sengaja disembunyikan (CLAUDE.md: "Halaman user: sub-tab, tanpa kotak kuning"), jadi kalimat "periksa/lihat peringatan di atas" di kartu menunjuk ke hal yang tidak ada di layar itu.

### Kartu hasil yang juga tampil di halaman user /u (results/[resultId]/*Profile.tsx)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/results/[resultId]/BelbinProfile.tsx:86 | `' — tidak genap, periksa peringatan di atas'` | P4, P6, P8 (di /u tidak ada peringatan di atas; "tidak genap" kabur) | `' (tidak sama dengan jumlah seharusnya)'` | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/PapiProfile.tsx:168 | `' — belum lengkap, periksa peringatan di atas'` | P4, P8 (di /u tidak ada peringatan di atas) | `' (belum lengkap)'` | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:134 | Untuk {benar} jawaban benar, tabel HRD memberi batas, bukan angka. Bukan kekurangan aplikasi — angka persisnya memang tidak ada, jadi hasil ini tidak bisa disandingkan sebagai angka dengan kandidat lain. | P4, P5, P9 (nada membela aplikasi, terbaca user) | Untuk {benar} jawaban benar, tabel HRD memberi <strong>batas</strong>, bukan angka persis. Karena itu hasil ini tidak bisa disandingkan sebagai angka dengan kandidat lain. | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:141 | Tabel konversi tidak punya baris untuk {benar} jawaban benar. Ini semestinya tidak mungkin — lihat peringatan di atas. Angkanya tidak ditebak. | P4, P8 (di /u tidak ada peringatan; tidak menyebut tindak lanjut) | Tabel konversi tidak punya baris untuk {benar} jawaban benar, jadi IQ belum bisa ditentukan. Angkanya <strong>tidak ditebak</strong>; HRD perlu memeriksa tabel normanya. | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:240 | Tombol PINDAH ditekan … Selisihnya ikut menentukan nilai: … Angka mentahnya tetap terbaca di tabel bawah — yang turun bukan hitungannya, melainkan jumlah pindahnya. | P4, P6 (kalimat terakhir membingungkan) | <strong>Tombol PINDAH ditekan {jumlahPindah} kali dari {penandaSeharusnya ?? '?'} yang seharusnya.</strong> Selisihnya ikut menentukan nilai: kekurangan memindahkan sebanyak itu dari benar ke salah, kelebihan menambah salah. Angka mentahnya tetap ada di tabel bawah. | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:414 | Skor yang bertanda "—" belum bisa ditentukan … Periksa `prisma/data/kraepelin-norma.csv` lalu import ulang. | P9, P8 (nama berkas & perintah repo; tampil juga di /u; norma kini diubah lewat layar) | Skor bertanda "—" belum bisa ditentukan karena tidak ada rentang norma yang cocok. Angkanya <strong>tidak</strong> dibulatkan ke rentang terdekat. Admin perlu memeriksa norma Kraepelin di Psikotes → Norma & tafsir. | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:692 | Grafik per bagian tidak bisa dibuat: perpindahan baru terjadi … Karena perpindahan berjalan otomatis, ini biasanya berarti pengerjaannya berhenti sangat cepat. | P6 (sudah tidak benar: sejak 28 Agustus 2026 PINDAH ditekan kandidat, bukan otomatis) | Grafik per bagian tidak bisa dibuat: PINDAH baru ditekan {jumlahPindah === 0 ? 'nol kali' : `${jumlahPindah} kali`}, sedangkan grafik butuh minimal dua bagian. Biasanya kandidat tidak menekan PINDAH atau berhenti sangat cepat. | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:714 | Skor 1–7 berasal dari {normaNama} versi {normaVersi}. Batas rentangnya milik psikolog dan tersimpan sebagai data, bukan di dalam program — kalau HRD merevisinya, hasil ini bisa dihitung ulang tanpa mengubah aplikasi. | P4, P5, P9 ("data", "program", "aplikasi" — tampil di /u) | Skor 1–7 berasal dari <strong>{normaNama}</strong> versi {normaVersi}, dengan batas rentang dari psikolog. Kalau normanya direvisi, hasil ini bisa dihitung ulang. | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:720 | Tidak ada tabel norma aktif, jadi skor 1–7 tidak bisa ditentukan. Jalankan `npm run import:kraepelin-norma`, lalu tekan "Hitung ulang". | P9, P8 (perintah terminal; tampil juga di /u) | Tidak ada tabel norma aktif, jadi skor 1–7 tidak bisa ditentukan. Admin perlu memasang norma di Psikotes → Norma & tafsir, lalu menekan "Hitung ulang". | tinggi · ✅ batch 1 |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:497 | Satu bagian = satu selang waktu antar perpindahan, panjangnya sama untuk semua kandidat. Yang dibaca bentuknya: … Bagian ini tidak masuk skor … | P5, P6 (sejak PINDAH manual, panjang bagian bisa berbeda; "Bagian ini" rancu dengan "bagian" soal) | Satu bagian = soal di antara dua kali PINDAH. Yang dibaca bentuknya: naik di awal berarti pemanasan, turun di akhir berarti kelelahan, naik-turun tak beraturan berarti kurang stabil. Grafik ini <strong>tidak masuk</strong> skor Kecepatan maupun Ketelitian. | sedang |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:363 | Pada bentuk ini kandidat sendiri yang menekan PINDAH, … Kekurangan memindahkan sebanyak itu dari benar ke salah — soal yang terjawab karena tidak menekan pindah memang tidak pernah jadi haknya, dan tanpa koreksi … Kelebihan hanya menambah salah: … | P4, P5 | Pada bentuk ini kandidat sendiri yang menekan PINDAH, jadi <strong>selisihnya IKUT menentukan nilai</strong>. Kekurangan memindahkan sebanyak itu dari benar ke salah, karena soal yang terjawab tanpa menekan PINDAH bukan haknya (tanpa koreksi, jumlah benar bisa melewati 99, puncak skala). Kelebihan hanya menambah salah, karena soal yang bisa dijawab sudah berkurang dengan sendirinya. | sedang |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:169 | … IQ dihitung dari jumlah benar saja — jawaban salah tidak mengurangi apa pun, dan tiap bagian tidak punya bobot sendiri. | P4, P10 | Dari {jumlahSoal} soal, {dapatDinilai} bisa dinilai. IQ dihitung dari <strong>jumlah benar saja</strong>: jawaban salah tidak mengurangi nilai, dan semua bagian berbobot sama. | sedang |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:197 | … jadi bandingkan persennya — bukan angkanya. … | P4 | Bacaan tambahan, <strong>tidak</strong> ikut menentukan IQ. Jumlah soal <em>dan waktunya</em> berbeda tiap bagian, jadi bandingkan persennya, bukan angkanya. Bagian yang waktunya paling pendek wajar terisi paling sedikit. | rendah |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:213 | Benar dari soalnya | P10 | Proporsi benar | rendah |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:446 | Sisa N soal tidak pernah terbuka dan tidak dihitung apa-apa — bukan benar, bukan salah. | P4 | Sisa {jumlahSoal - soalTerakhir} soal tidak pernah terbuka dan <strong>tidak dihitung apa-apa</strong>: bukan benar, bukan salah. | rendah |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:353 | `'tidak bisa dihitung — config belum diisi'` | P4, P9 | `'tidak bisa dihitung: pengaturan tes belum lengkap'` | rendah |
| src/app/hrd/results/[resultId]/DiscProfile.tsx:277 | n/a | P9 | kosong | rendah |

### Halaman sesi — keputusan setelah tes (sessions/[sessionId]/DecisionPanel.tsx)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:141 | Berbeda dari "Konfirmasi hasil benar" di halaman hasil — yang itu soal ketepatan perhitungan, yang ini soal kelanjutan pelamarnya. | P4, P10 | Ini bukan "Konfirmasi hasil benar" di halaman hasil. Yang itu soal ketepatan perhitungan; yang ini soal lanjut-tidaknya pelamar. | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:147 | Kandidat ini belum menyelesaikan satu test pun, jadi belum ada hasil yang bisa dibaca. Keputusan baru bisa dicatat setelah ada test yang selesai. | P5, P10 (bolak-balik "test"/"tes") | Kandidat ini belum menyelesaikan satu tes pun. Keputusan baru bisa dicatat setelah ada tes yang selesai. | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:173 | Surat pemberitahuan sedang dimatikan lewat MAIL_PENOLAKAN_AKTIF. | P9 | Pengiriman surat penolakan sedang dimatikan di pengaturan server (MAIL_PENOLAKAN_AKTIF). | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:175 | Pengaturan pengiriman email belum diisi. | P8, P9 | Pengaturan email aplikasi (SMTP) belum diisi admin. | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:297 | Pelamar akan menerima surat pemberitahuan. … Alasan yang Anda tulis tidak ikut dikirim — itu catatan internal. | P4 | <strong>Pelamar akan menerima surat pemberitahuan.</strong> Surat yang sudah terkirim tidak bisa ditarik kembali. Alasan yang Anda tulis <strong>tidak</strong> ikut dikirim; itu catatan internal. | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:305 | Aplikasi tidak mengirim pemberitahuan apa pun ke pelamar untuk keputusan ini. Keputusannya tercatat untuk keperluan internal dan ikut masuk riwayat sesi. | P5, P10 | Pelamar tidak dikabari apa pun untuk keputusan ini. Keputusannya hanya tercatat di riwayat sesi. | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:350 | Alasan yang Anda tulis tidak ikut dikirim — ia hanya tersimpan untuk HRD. | P4 | Alasan yang Anda tulis <strong>tidak</strong> ikut dikirim. Alasan hanya tersimpan untuk HRD. | sedang |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:139 | Keputusan setelah test | P10 ("test"/"tes" bercampur di aplikasi) | Keputusan setelah tes | rendah |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:34 | Hasil test memadai, diteruskan ke tahap wawancara. | P10 | Hasil tes memadai, diteruskan ke wawancara. | rendah |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:188 | Diputuskan {decidedBy ?? 'entah siapa'} | P10 (nada asal-asalan) | Diputuskan {decidedBy ?? '(nama tidak tercatat)'} | rendah |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:251 | Ringkas saja — cukup untuk menjawab kalau ditanya beberapa bulan lagi. | P4 | Ringkas saja, cukup untuk menjawab kalau ditanya beberapa bulan lagi. | rendah |

### Halaman sesi — kelola sesi & tambah waktu (sessions/[sessionId]/SessionActions.tsx)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:77 | Aksi gagal. | P8 | Gagal menyimpan. Coba lagi; kalau tetap gagal, muat ulang halaman. | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:109 | Sesi dibatalkan — link kandidat ditolak. Jawaban yang sudah masuk tidak dihapus. | P4, P10 ("link ditolak") | Sesi dibatalkan, jadi link kandidat tidak bisa dibuka. Jawaban yang sudah masuk tidak dihapus. | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:198 | Memperpanjang berarti {nama} mendapat waktu lebih lama daripada kandidat lain — alasannya dibaca orang lain beberapa bulan lagi. | P4, P6 | Memperpanjang berarti {nama} mendapat waktu lebih lama daripada kandidat lain. Tulis alasan yang masih bisa dipahami orang lain beberapa bulan lagi. | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:213 | Link yang sekarang akan langsung berhenti bekerja. Kalau kandidat menyimpannya, dia perlu link yang baru. Progres dan jawaban … Sesudahnya jendela kirim (email atau antrean WhatsApp) terbuka — sampai link barunya terkirim, barisnya … berlencana merah "link baru belum dikirim". | P4, P5 | Link yang sekarang akan <strong>langsung berhenti bekerja</strong>, jadi kandidat perlu link baru. Progres dan jawaban yang sudah masuk tidak hilang. Sesudah ini jendela kirim (email atau antrean WhatsApp) terbuka. Selama link baru belum terkirim, barisnya di Progress rekrutmen berlencana merah "link baru belum dikirim". | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:288 | `Link baru ${nama} BELUM dikirim, dan link lamanya sudah mati. Lencana merah "link baru belum dikirim" di tab Psikotes akan mengingatkan — kirim dari sana lewat "Kirim link baru".` | P4, P5 | `Link baru ${nama} BELUM dikirim, dan link lamanya sudah mati. Kirim dari tab Psikotes lewat "Kirim link baru"; barisnya berlencana merah sampai terkirim.` | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:483 | Tes ini sudah tertutup. … Hasilnya tidak lagi setara dengan kandidat lain yang mengerjakan dengan waktu normal — terutama CFIT dan Kraepelin, yang angkanya dibandingkan antar orang. | P4 | Tes ini <strong>sudah tertutup</strong>. Menambah waktu membukanya lagi untuk <strong>{nama}</strong>, dan waktunya dihitung dari sekarang. Hasilnya tidak lagi setara dengan kandidat lain yang mengerjakan dengan waktu normal, terutama CFIT dan Kraepelin yang angkanya dibandingkan antar orang. | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:505 | Tes ini belum tertutup — tambahan waktu ditambahkan ke waktu {nama}. Jawaban yang sudah masuk tetap tersimpan. | P4, P10 ("tambahan … ditambahkan") | Tes ini belum tertutup, jadi batas waktu {nama} dimundurkan sebanyak itu. Jawaban yang sudah masuk tetap tersimpan. | sedang |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:296 | `${gagal.length} gagal — ${gagal.join(' · ')}` | P4 | `${gagal.length} gagal: ${gagal.join(' · ')}` | rendah |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:365 | ` — tapi masa berlakunya sudah habis, jadi perpanjang juga sesudahnya` | P4 | `, tapi masa berlakunya sudah habis, jadi perpanjang juga sesudahnya` | rendah |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:94 | Browser menolak menyalin otomatis — blok teksnya lalu salin manual. | P4 | Browser menolak menyalin otomatis. Blok teksnya, lalu salin manual. | rendah |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:249 | Link baru dibuat. Salin sekarang — link ini tidak bisa ditampilkan lagi. | P4 | Link baru dibuat. Salin sekarang, link ini tidak ditampilkan lagi. | rendah |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:427 | Gagal menambah waktu. | P8 | Gagal menambah waktu. Coba lagi atau muat ulang halaman. | rendah |

### Halaman sesi — tahap setelah interview, jadwal, data (sessions/[sessionId]/*)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:185 | Aplikasi tidak mengirim surat apa pun dari bagian ini. Penawaran kerja disusun dan dirundingkan di luar sistem — yang dicatat di sini hanya kejadiannya, supaya … | P4, P5 | <strong>Bagian ini tidak mengirim surat apa pun.</strong> Penawaran disusun dan dirundingkan di luar aplikasi; di sini Anda hanya mencatat kejadiannya, supaya lama proses dan alasan penolakan bisa ditinjau nanti. | sedang |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:153 | Gagal menyimpan. | P8 | Gagal menyimpan. Coba lagi; kalau tetap gagal, muat ulang halaman. | sedang |
| src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx:41 | Bahan jadwal gagal dibaca. | P8, P10 | Data jadwal gagal dimuat. Tutup jendela ini lalu coba lagi. | sedang |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:172 | Tahap setelah interview | P10 (blok di bawahnya memakai "wawancara") | Tahap setelah wawancara | rendah |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:53 | Belum selesai — masih ada putaran berikutnya. | P4 | Masih ada putaran berikutnya. | rendah |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:259 | Apa yang menonjol, apa yang jadi pertimbangan. Ini yang dibaca ulang kalau ada yang bertanya berbulan-bulan kemudian. | P5 (placeholder) | Apa yang menonjol dan apa yang jadi pertimbangan. | rendah |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:402 | Kalau separuh penolakan beralasan sama, itu temuan yang tidak akan muncul dari data lain mana pun. | P6 | Dari alasan ini terlihat kenapa kandidat menolak penawaran, misalnya separuhnya karena gaji. | rendah |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:523 | Sengaja terpisah dari rencana — kalau bergeser, keduanya tetap terbaca. | P4, P6 | Dipisah dari rencana supaya pergeseran hari pertama tetap terlihat. | rendah |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:582 | Catat hasil wawancara dulu — tahap penawaran muncul setelahnya. | P4 | Catat hasil wawancara dulu; tahap penawaran muncul sesudahnya. | rendah |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:589 | Catat penawaran dulu — tahap masuk kerja muncul setelah penawarannya diterima. | P4 | Catat penawaran dulu; tahap masuk kerja muncul setelah penawarannya diterima. | rendah |
| src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx:70 | Jendelanya sama dengan Progress rekrutmen — saluran kandidat, formulir data diri, dan Lembar Kandidat untuk para penilai diatur di sana. | P4 | Membuka jendela yang sama dengan di Progress rekrutmen: saluran kandidat, formulir data diri, dan Lembar Kandidat untuk penilai diatur di sana. | rendah |
| src/app/hrd/sessions/[sessionId]/page.tsx:236 | Test dalam sesi ini | P10 | Tes dalam sesi ini | rendah |
| src/app/hrd/sessions/[sessionId]/page.tsx:228 | Kedaluwarsa link | P10 | Link berlaku sampai | rendah |

### Hasil gabungan / cetak (sessions/[sessionId]/hasil/page.tsx)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:133 | {n} test belum punya hasil yang bisa dibaca: … Bagian di bawah menampilkan apa yang sudah ada saja — tidak ada angka yang dikira-kira. | P4, P10 | {belumSiap.length} tes belum punya hasil yang bisa dibaca: {…}. Yang tampil di bawah hanya yang sudah ada; tidak ada angka yang dikira-kira. | sedang |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:213 | Skor DISC, Belbin, dan PAPI bersifat ipsatif — bermakna sebagai perbandingan antar dimensi … IQ CFIT berbeda: … | P4 (pengecualian CFIT tetap disebut) | Skor DISC, Belbin, dan PAPI bersifat <strong>ipsatif</strong>: bermakna sebagai perbandingan antar dimensi pada diri kandidat ini, bukan perbandingan dengan kandidat lain. IQ CFIT berbeda: ia berasal dari tabel konversi, jadi boleh dibandingkan antar kandidat. | rendah |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:124 | {n} test · selesai … | P10 | {session.attempts.length} tes · … | rendah |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:198 | Belum ada hasil yang bisa ditampilkan untuk test ini. | P10 | Belum ada hasil yang bisa ditampilkan untuk tes ini. | rendah |

### Halaman hasil per tes (results/[resultId]/page.tsx, ReviewActions.tsx)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/results/[resultId]/page.tsx:241 | Hasil belum dihitung. Tekan tombol "Hitung skor" di atas. | P8 (tombol itu hanya muncul untuk admin; HRD lain tidak menemukannya) | Hasil belum dihitung. Admin bisa menghitungnya lewat tombol "Hitung skor" di atas. | sedang |
| src/app/hrd/results/[resultId]/page.tsx:223 | Perhitungan gagal: {result.errorMessage} | P8, P9 (pesan engine mentah tanpa tindak lanjut) | Perhitungan gagal: {result.errorMessage}. Admin bisa mencoba lagi lewat "Hitung skor" di atas. | sedang |
| src/app/hrd/results/[resultId]/page.tsx:214 | Hasil ini dihitung dengan norma … "Hitung ulang" (hanya admin) meminta versi norma dipilih tegas dan memakai rumus hasil ini sendiri; angka sebelumnya tetap tercatat di riwayat, dan yang sudah dikirim ke user tidak berubah. | P5, P10 | Hasil ini dihitung dengan norma {result.normTable!.name} versi {result.normTable!.version}; yang berlaku sekarang versi {normaBerlaku!.version}. Admin bisa menghitung ulang lewat "Hitung ulang" dengan memilih versi norma (rumusnya tetap rumus hasil ini). Angka lama tetap tercatat di riwayat, dan yang sudah dikirim ke user tidak berubah. | sedang |
| src/app/hrd/results/[resultId]/page.tsx:209 | ` · dikirim ke ${n} user — sebagian melihat versi lain (lihat di bawah)` | P4 | `` · dikirim ke ${salinan.length} user${salinanBeda.length > 0 ? '; sebagian melihat versi lain (lihat di bawah)' : ', sama dengan yang dilihat user'}`` | rendah |
| src/app/hrd/results/[resultId]/page.tsx:201 | `${n.name} v${n.version}${n.isActive ? ' — berlaku' : ''}${… ' — dipakai hasil ini' …}` | P4 | `` `${n.name} v${n.version}${n.isActive ? ' (berlaku)' : ''}${n.id === result.normTableId ? ' (dipakai hasil ini)' : ''}` `` | rendah |
| src/app/hrd/results/[resultId]/page.tsx:360 | Menyimpan angka terbaru ke hasil ini dilakukan admin lewat "Hitung ulang" di atas, atau lewat hitung ulang rentang di halaman Norma & tafsir. … | P10 | Untuk menyimpan angka terbaru, admin memakai "Hitung ulang" di atas atau hitung ulang rentang di halaman Norma &amp; tafsir. Yang sudah dikirim ke user tidak berubah. | rendah |
| src/app/hrd/results/[resultId]/page.tsx:451 | Soal dan jawaban mentah, dengan status tiap soal dari fungsi skor aplikasi. | P9 | Soal dan jawaban asli kandidat, beserta status tiap soal menurut perhitungan aplikasi. | rendah |
| src/app/hrd/results/[resultId]/page.tsx:505 | Riwayat review | P10 | Riwayat tinjauan | rendah |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:65 | Gagal menyimpan tindakan. | P8 | Gagal menyimpan. Coba lagi; kalau tetap gagal, muat ulang halaman. | rendah |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:85 | Jaringan terputus — hitung ulang belum tentu berjalan. Muat ulang halaman untuk memeriksa. | P4 | Jaringan terputus, jadi hitung ulang belum tentu berjalan. Muat ulang halaman untuk memeriksa. | rendah |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:126 | Hitung ulang hanya oleh admin. | P10 | Hanya admin yang bisa menghitung ulang. | rendah |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:132 | Tes ini tidak punya tabel norma — dihitung tanpa norma, sama dengan perhitungan pertamanya. | P4 | Tes ini <strong>tidak punya tabel norma</strong>, jadi dihitung tanpa norma seperti perhitungan pertamanya. | rendah |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:155 | Rumus: {rumus} — rumus hasil ini sendiri; hitung ulang tidak pernah memindahkannya. | P4, P6 | Rumus: <strong>{rumus}</strong> (rumus hasil ini; hitung ulang tidak menggantinya). Salinan yang sudah dikirim ke user <strong>tidak berubah</strong>. | rendah |

### Psikotes → Simulasi (simulasi/*)

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/simulasi/SimulasiPanel.tsx:211 | Belum ada test yang aktif. Nyalakan dulu di halaman Test & norma. | P6, P8 (halaman "Test & norma" sudah tidak ada) | Belum ada tes yang aktif. Nyalakan dulu di Psikotes → Tes. | sedang |
| src/app/hrd/simulasi/IsiSimulasi.tsx:86 | Kerjakan tesnya sendiri, persis seperti yang dialami kandidat. Tidak ada link yang dikirim ke siapa pun, dan hasilnya tidak dihitung sebagai pelamar. | P6 ("tidak dihitung sebagai pelamar" rancu; hasilnya memang tidak dinilai sama sekali) | Kerjakan tesnya sendiri, persis seperti yang dialami kandidat. Tidak ada link yang dikirim ke siapa pun, dan hasilnya tidak dinilai maupun tercatat sebagai pelamar. | sedang |
| src/app/hrd/simulasi/SimulasiPanel.tsx:267 | Ini layar yang sungguhan, tanpa satu pun perbedaan … menutup tab tidak menghentikannya, dan tes yang waktunya habis tertutup — sama seperti kandidat. Satu-satunya yang berbeda tidak terlihat di layar: … | P4, P5 | Ini <strong>layar yang sungguhan</strong>, sama persis dengan yang dilihat kandidat. Waktu berjalan sejak Mulai ditekan dan dicatat server, jadi <strong>menutup tab tidak menghentikannya</strong>; tes yang waktunya habis tertutup. Bedanya cuma satu dan tidak terlihat: <strong>hasilnya tidak dihitung</strong> dan tidak tercatat sebagai pelamar. | rendah |
| src/app/hrd/simulasi/SimulasiPanel.tsx:277 | Yang berbeda dari yang dikerjakan kandidat: soalnya dipotong (…), CFIT memakai soal contoh — bukan soal aslinya, supaya bank soalnya tidak ikut terekam — waktunya tidak berjalan, … | P4, P5 | Yang <strong>berbeda</strong> dari kandidat: soal dipotong (DISC, PAPI, dan Belbin <strong>5 soal</strong>; Kraepelin <strong>20 soal</strong>), CFIT memakai <strong>soal contoh</strong>, bukan soal aslinya, supaya bank soal tidak ikut terekam, <strong>waktu tidak berjalan</strong>, aba-aba "pindah" Kraepelin dimatikan, dan ada tombol <strong>Selesai latihan</strong> serta <strong>Lanjut ke bagian</strong> yang tidak dimiliki kandidat. Hasilnya tidak dihitung. Bentuk soal, cara menjawab, dan urutan bagiannya sama persis. | rendah |
| src/app/hrd/simulasi/SimulasiPanel.tsx:205 | Boleh lebih dari satu — urutannya bebas dikerjakan, sama seperti kandidat. Yang ditampilkan hanya test yang sedang aktif. | P4, P10 | Boleh lebih dari satu; urutan mengerjakannya bebas, sama seperti kandidat. Hanya tes yang sedang aktif yang ditampilkan. | rendah |
| src/app/hrd/simulasi/SimulasiPanel.tsx:203 | 3. Test yang ingin dicoba | P10 | 3. Tes yang ingin dicoba | rendah |

### Psikotes → Tes, Video, Bank soal CFIT, Norma & tafsir (psikotes/**, tes/**) — admin, jarang dibuka

| file:baris | teks sekarang | masalahnya | usulan baru | prioritas |
|---|---|---|---|---|
| src/app/hrd/psikotes/SaklarTes.tsx:91 | Matikan {nama}? Berhenti bisa dikirim ke kandidat baru. Link yang sudah dikirim tidak berubah. | P10 (kalimat kedua patah) | Matikan {nama}? Tes ini tidak bisa lagi dikirim ke kandidat baru. Link yang sudah dikirim tidak berubah. | rendah |
| src/app/hrd/psikotes/page.tsx:60 | Tes, norma, video instruksi, dan simulasi. Angka psikometri hanya dari dokumen HRD atau psikolog — aplikasi tidak pernah mengisi yang kosong. | P4 | Tes, norma, video instruksi, dan simulasi. Angka psikometri hanya dari dokumen HRD atau psikolog; yang kosong tidak diisi aplikasi. | rendah |
| src/app/hrd/psikotes/IsiVideo.tsx:62 | Tautan video belum bisa dibaca dari database — kemungkinan migrasi Tahap H4 belum dijalankan (`npm run db:deploy`). … | P4, P9 | Tautan video belum bisa dibaca dari database (kemungkinan migrasinya belum dipasang: <code>npm run db:deploy</code>). Kandidat tetap bisa mengerjakan tes; videonya diputar dari berkas Supabase kalau ada. | rendah |
| src/app/hrd/psikotes/IsiVideo.tsx:44 | Supabase tidak terbaca — mungkin tanpa video | P4 | Supabase tidak menjawab, mungkin tanpa video | rendah |
| src/app/hrd/psikotes/VideoManager.tsx:67 | `${n} tautan tersimpan — berlaku untuk kandidat berikutnya.` | P4 | `${data?.berubah?.length ?? 0} tautan tersimpan dan berlaku untuk kandidat berikutnya.` | rendah |
| src/app/hrd/psikotes/VideoManager.tsx:132 | Berlaku seketika untuk kandidat berikutnya — tidak perlu deploy. Setiap perubahan dicatat beserta siapa dan kapan. | P4, P9 | Langsung berlaku untuk kandidat berikutnya. Setiap perubahan dicatat beserta siapa dan kapan. | rendah |
| src/app/hrd/tes/IsiTes.tsx:222 | `Kelengkapan — ${panel.length} hal menunggu HRD atau psikolog` (dan "Kelengkapan — tidak ada yang menunggu …") | P4 | `Kelengkapan: ${panel.length} hal menunggu HRD atau psikolog` / `'Kelengkapan: tidak ada yang menunggu HRD atau psikolog'` | rendah |
| src/app/hrd/tes/IsiTes.tsx:392 | Angka dan teks psikometri tidak pernah dikarang aplikasi — yang belum ada di dokumen sumbernya ditulis "—". | P4 | Angka dan teks psikometri tidak pernah dikarang aplikasi; yang belum ada di dokumen sumbernya ditulis "—". | rendah |
| src/app/hrd/tes/IsiTes.tsx:211 | Belum ada definisi test. Jalankan `npm run db:seed`. | P9, P10 | Belum ada definisi tes. Admin perlu menjalankan <code>npm run db:seed</code>. | rendah |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:184 | Menambah atau mengubah soal dikunci. … wajib disertai tabel IQ baru dari psikolog — belum tersedia. Yang bisa dilakukan sekarang: … | P4 | <strong>Menambah atau mengubah soal dikunci.</strong> Tabel IQ disusun untuk 50 soal dan 12,5 menit. Soal tambahan membuat versi baru dan wajib disertai tabel IQ baru dari psikolog, yang belum tersedia. Yang bisa dilakukan sekarang: <strong>mengganti gambar</strong> dengan pindaian yang lebih tajam, tanpa mengubah soal, kunci, maupun norma. | rendah |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:198 | Gambar bank soal ini belum dipindah ke penyimpanan Supabase — di produksi gambarnya TIDAK tampil (berkas repo hanya dibaca di lingkungan uji). Jalankan … | P4, P9 | Gambar bank soal ini belum dipindah ke penyimpanan Supabase, jadi di produksi gambarnya TIDAK tampil. Admin perlu menjalankan <code>npm run cfit:pindah-gambar -- --tulis</code>. | rendah |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:250 | `Semua soal bagian ini berkunci ${n} huruf — kandidat wajib memilih ${n}.` | P4 | `` `Semua soal bagian ini berkunci ${b.jumlahJawaban} huruf; kandidat wajib memilih ${b.jumlahJawaban}.` `` | rendah |
| src/app/hrd/psikotes/norma/[kode]/page.tsx:503 | Unduh {jenis} versi ini (tab Riwayat versi) lalu commit ke repo … supaya impor berikutnya dari terminal tidak mengembalikan isi lama. | P9 ("commit", "repo") | `` {bolehUbah ? `Unduh ${jenis} versi ini (tab Riwayat versi) dan serahkan ke pengembang untuk disimpan di repo` : `Minta admin mengunduh ${jenis} versi ini dan menyerahkannya ke pengembang`}, supaya impor berikutnya tidak mengembalikan isi lama. `` | rendah |
| src/app/hrd/psikotes/norma/[kode]/TafsirPanel.tsx:834 | Ringkasan pola (tampil terlipat di layar HRD, tidak di /u) | P9 | Ringkasan pola (terlipat di layar HRD, tidak tampil di halaman user) | rendah |
| src/app/hrd/psikotes/norma/[kode]/TafsirPanel.tsx:867 | Hal yang perlu dihindari saat membaca hasil (tampil di layar HRD dan /u) | P9 | Hal yang perlu dihindari saat membaca hasil (tampil di layar HRD dan halaman user) | rendah |
| src/app/hrd/psikotes/norma/[kode]/JalanHitungUlang.tsx:30 | `Hitung ulang ke ${…} … belum selesai — ${jalan.sisa} hasil belum memakai versi ini. …` | P4, P5 | `` `Hitung ulang ke ${jalan.versi} oleh ${jalan.oleh} (selesai dikerjakan ${jalan.dari} s.d. ${jalan.sampai}) belum selesai: ` + `${jalan.sisa} hasil belum memakai versi ini. Hasil yang sudah dikirim ke user ${jalan.perbaruiTerkirim ? 'ikut diperbarui' : 'tidak diubah'}.` `` | rendah |

Ada ±20 temuan rendah lain dengan pola P4 dan P9 di `psikotes/norma/[kode]/page.tsx` (baris 70, 332, 459–461: perintah `npm run …` di layar), `NormaPanel.tsx`, `PenerapanPanel.tsx` (mis. "Tetap beku — jangan ubah yang sudah dikirim", "…kalimat baru — tanpa surat pemberitahuan"), `TafsirPanel.tsx`, `cfit/page.tsx:60–61`, dan `KraepelinProfile.tsx` (bentuk kolom yang dimatikan; mis. baris 309 "…panker/tianker/janker/hanker — penamaannya menunggu…"). Semuanya halaman admin yang jarang dibuka.


---

# Batch 2 — draf

Draf saja, **belum ada kode yang diubah** (branch `copy-audit-batch-2`). Cakupan: semua baris prioritas sedang, baris rendah ber-P5/P6/P10, dan temuan dari kalimat "±N temuan rendah lain". Semua draf ditulis ulang dari awal dengan aturan gaya pemilik. Usulan lama hanya dipakai sebagai bahan. Klaim tentang perilaku aplikasi dicek ke kode, dan yang ternyata salah ditandai **[P6-dicek]**.

| Area | Baris teks | [P6-dicek] | Kotak diperiksa | URGEN | Tidak urgen | Tidak perlu |
|---|---|---|---|---|---|---|
| A · halaman kandidat | 35 | 5 | (bukan layar HRD) | | | |
| B · surat & /u | 9 | 2 | (bukan layar HRD) | | | |
| C · Progress rekrutmen & kerangka | 69 | 15 | 33 (+23 galat/kabar) | 11 | 20 | 2 |
| D · jendela-jendela HRD | 101 | 10 | 39 (+15 galat/penegasan sesaat) | 22 | 15 | 2 |
| F · pesan server | 42 | 13 | (tidak diminta) | | | |
| E1 · Pengaturan lowongan, Dokumen, Template | 70 | 25 | 48 (+11 galat/kabar) | 18 | 28 | 2 |
| E2 · Psikotes & hasil | 53 | 9 | 45 (+14 galat/status) | 15 | 26 | 4 |
| **Total** | **379** | **79** | **165** | **66** | **89** | **10** |

Aturan kotak: maksimal satu kotak berwarna per jendela/panel dalam keadaan biasa. Kotak galat yang hanya muncul saat ada galat didaftar tapi tidak dihitung.

## Status penerapan batch 2 (11 November 2026, branch `copy-audit-batch-2`, belum di-merge/push)

Diterapkan dari draf di bawah, setelah keputusan pemilik. Teks akhir ada di commit. Kolom "draf baru" adalah rujukan, dan beberapa baris disesuaikan saat diterapkan.

| Commit | Isi |
|---|---|
| `fe04a9d` | kode: `cekApiAdmin()` (401 sesi habis vs 403 bukan admin, 14 tempat), `PESAN_GAGAL_MENGIRIM`, jendela "Kirim form screening massal" dihapus, "Password" di layar login + 5 skrip uji + panduan HRD |
| `ff750d7` | `cek:gambar-cfit` mengenali `cekApiAdmin()` |
| `beacc42` · `e6e13c4` · `87cb4cb` · `2526acf` · `4bff6ee` · `e6334ce` · `39601c4` | teks area A · B · C · D · F · E1 · E2 (F menambah `pesanIsian()` di galat-klien.ts untuk meneruskan pesan zod berbahasa Indonesia) |
| `0400184` · `db4f8ab` · `a04645d` · `9340239` | tampilan kotak area C · D · E1 · E2 |

**Teks:** 379 baris draf. Hampir semua diterapkan. Yang dilewati:
- baris "(tidak diubah)";
- keputusan 9 (pesan dua versi admin/HRD): halaman hasil :223/:241, antrean WA "Lihat link tes" per jenis;
- baris yang berkasnya milik area lain dan sudah dikerjakan pemiliknya.

**Kotak:** semua baris dikerjakan. Yang tetap punya dua kotak berwarna, hanya kalau dua keadaan URGEN terjadi bersamaan: tab tes di Tinjau hasil ("Perlu diperhatikan" + "Perhitungannya gagal"), tab Aturan profil DISC (hitung ulang belum selesai + tanpa aturan), dan tabel user peminta (dua penegasan sesaat).

**Penyimpangan yang disengaja:**
- Teks yang dicari uji/skrip dipertahankan potongannya, misalnya "Kandidat belum menyatakan sikap terhadap SoW", "ikut dicabut", "Tidak ada lamaran yang menunggu diputuskan", `role="note"`.
- SuntingLamaran memakai `LABEL_SUMBER` (sumber lama tampil sebagai label, bukan kode `MANUAL`).
- JadwalInterview tetap `PESAN_GAGAL_MENYIMPAN`, karena fungsinya juga dipakai "Simpan jadwalnya saja".
- Ikon ⓘ belum ada di repo, jadi dipakai `Rincian` ("Selengkapnya").

**Masuk batch 3 / belum dikerjakan:**
- baris rendah yang hanya P4/P9 (mis. em dash di TahapanPanel "Catat penawaran dulu — …");
- "tautan" yang masih bercampur di surat hasil & judul /u;
- README.md & docs/uji-manual.md "Test Rekrutmen Infarm";
- 4 route yang meneruskan `issues[0].message` mentah (bisa pakai `pesanIsian()`);
- `newHrdUserSchema` ("Nama minimal 3 karakter");
- `KELAS_PERINGATAN` tak terpakai di InputLamaran.tsx;
- keterangan foto di `uji/screenshot/foto-progress.ts:373`.

**Pekerjaan kode yang ditunda** (lihat keputusan): fetch tanpa `.catch`, fitur "Ulang tes", aturan gabung lowongan.

## 15 contoh sebelum → sesudah

| # | Di mana | Sebelum | Sesudah |
|---|---|---|---|
| 1 | **Kotak** · JendelaKirim, kirim massal psikotes lewat WhatsApp | kotak amber 4 kalimat: "Tidak ada yang terkirim otomatis. Aplikasi hanya menyiapkan nomor dan pesan. Buka WhatsApp satu per satu lalu tekan Kirim sendiri. Beri jeda antarpesan … WhatsApp tidak mencatat pesan terkirim atau gagal." | baris abu-abu: "WhatsApp tidak mencatat terkirim atau gagal. Anda membuka dan mengirim pesannya satu per satu." Peringatan jeda pindah ke kotak antrean, tempat WhatsApp benar-benar dibuka. |
| 2 | **Kotak** · JendelaKirim, antrean WhatsApp | paragraf 4 kalimat ±60 kata tentang cara kerja "Siapkan pesan" | "“Siapkan pesan” memeriksa ulang kandidat dan memakai link yang berlaku sekarang." |
| 3 | **Kotak** · KirimHasilUser, penegasan kirim **[P6-dicek]** | "Hasil yang sudah dikirim **tidak bisa ditarik**. Tautannya berlaku {hari} hari dan bisa dibuka tanpa login oleh siapa pun yang memegangnya." | "Siapa pun yang memegang link bisa membukanya tanpa login selama {hari} hari. Suratnya tidak bisa ditarik, tapi link bisa dicabut." |
| 4 | **Kotak** · Progress rekrutmen, dua jendela massal | "**Pengiriman massal hanya lewat email.** WhatsApp tidak bisa diborong — tombol kirim terakhirnya ditekan orang, jadi “massal” di sana berarti membuka puluhan jendela sekaligus. Kalau ada satu-dua orang …" | baris abu-abu: "**Pengiriman massal hanya lewat email.** Untuk WhatsApp, kirim dari baris masing-masing." |
| 5 | **Kotak** · Surat belum terkirim | kotak 4 kalimat "Yang tidak bisa dilihat daftar ini: “terkirim” berarti suratnya diterima server email tujuan — bukan berarti sudah dibaca orangnya …" | baris abu-abu: "“Terkirim” berarti diterima server email, belum tentu sampai. Kalau kandidat diam, periksa ejaan alamatnya lewat **Rincian → Ubah data**." |
| 6 | **Kotak** · Hapus naskah SoW **[P6-dicek]** | "… Lowongan itu jadi tanpa naskah, dan tautan screening-nya **berhenti bisa diterbitkan** sampai dipilihkan naskah lain di halaman **Lowongan**. Namanya kami sebutkan setelah ini." | "**{n} lowongan memakai naskah ini** dan akan dilepaskan. Prescreening lowongan itu tetap terkirim, tanpa SoW." |
| 7 | **Kotak** · Halaman hasil tes | kotak amber "Hasil ini dihitung dengan norma … "Hitung ulang" (hanya admin) meminta versi norma dipilih tegas dan memakai rumus hasil ini sendiri; …" | **dihapus.** Baris abu "dihitung dengan norma versi …" di bawahnya sudah mengatakan hal yang sama. |
| 8 | Penegasan Tambah waktu **[P6-dicek]** | "… Hasilnya tidak lagi setara dengan kandidat lain yang mengerjakan dengan waktu normal — terutama CFIT dan Kraepelin, yang angkanya dibandingkan antar orang." | "Tes ini **sudah tertutup**. Menambah waktu membukanya lagi untuk **{nama}**, dihitung dari sekarang. Hasilnya jadi tidak setara dengan kandidat lain." (CFIT & Kraepelin memang tidak bisa ditambah waktunya.) |
| 9 | Halaman selesai kandidat **[P6-dicek]** | tombol "Lanjut ke test berikutnya" | "Kembali ke daftar tes" (tombolnya memang ke daftar, bukan langsung ke tes berikutnya) |
| 10 | Halaman pembuka kandidat | "Batas waktu dihitung di server. Begitu waktu habis, jawaban Anda otomatis terkirim dan test tidak dapat dibuka lagi. Jangan menutup browser saat mengerjakan." | "Begitu waktu habis, jawaban Anda terkirim otomatis. Tes itu tidak bisa dibuka lagi. Menutup browser tidak menghentikan waktu." |
| 11 | Pesan penutup SoW, dibaca kandidat **[P6-dicek]** | "… Kalau lanjut, link tes akan kami kirim ke email Anda." | "Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. Kalau lolos, kami akan menghubungi Anda." |
| 12 | Pesan server, 45 route HRD | "Tidak diizinkan." | "Sesi login Anda sudah berakhir atau akun Anda nonaktif. Masuk lagi, lalu ulangi." (`PESAN_SESI_HABIS`) |
| 13 | Buka kembali sesi **[P6-dicek]** | "… Ini tidak bisa dilonggarkan: skor CFIT dan Kraepelin dibandingkan antar kandidat, … Kalau perlu diulang dari awal, buatkan **sesi baru** — hasil lamanya tetap tersimpan." | "**Tetap tertutup:** {…} (sudah dikerjakan atau waktunya habis). Tes ini tidak bisa dibuka lagi." (HRD tidak bisa membuat sesi kedua dari layar) |
| 14 | Kartu lowongan, Template pesan | "Tidak ada template umum. Lowongan yang memasang soal prescreening tapi belum punya template: pelamarnya tertahan di Lolos CV. Tanpa soal dan tanpa template: tanpa prescreening. …" | "Tidak ada template umum. Lowongan lewat aplikasi tidak tampil di sini." |
| 15 | Catat keputusan WA | "Lihat jam balasan kandidat di WhatsApp. Kalau diisi, lama tahap Lolos CV terpisah jadi waktu kandidat dan waktu HRD; kalau kosong, selangnya dihitung bercampur. Jawabannya sendiri tetap tidak disimpan." | "Lihat jam balasan di WhatsApp. Kalau diisi, waktu kandidat dan waktu HRD di tahap Lolos CV dihitung terpisah." |

## Perlu keputusan Anda sebelum Tahap 2B

Draf teks di bawah sudah memakai versi aman (tanpa klaim yang belum terbukti). Hal-hal ini butuh keputusan karena menyentuh **kode**, bukan cuma teks:

1. **401 vs 403 admin.** `getApiAdminUser()` mengembalikan null untuk sesi habis DAN non-admin, jadi admin yang sesinya habis membaca "Hanya admin …". Usul: pisahkan cek login (401, `PESAN_SESI_HABIS`) dari cek admin (403). Menyentuh route Pengguna, Psikotes/norma/tafsir/hitung ulang, Gabungkan & hapus lowongan. **Keputusan 11 Nov: setuju**, pisahkan cek login (401) dari cek admin (403).
2. **Gabung lowongan yang bentrok tidak bisa diselesaikan HRD.** Pesannya menyuruh menonaktifkan user, tapi `gabungPosisi()` tidak melihat `revokedAt` maupun status aktif, jadi bentroknya tidak pernah hilang. Draf sementara mengarahkan ke administrator. Aturan menggabungnya perlu diputuskan. **Keputusan 11 Nov: ditunda (tidak urgen).** Pesan tetap mengarahkan ke administrator.
3. **"Buatkan sesi baru"** (Buka kembali sesi, `sesi-buka.ts`) tidak bisa dikerjakan dari layar, karena lamaran yang sudah punya sesi ditolak dibuatkan link kedua. Draf menghapus saran itu di layar HRD dan mengarahkan ke administrator di pesan server. Potongan "sesi baru" tetap dipertahankan karena dicek `cek:sesi`. **Keputusan: menunggu arah fitur "Ulang tes".** Rekomendasi: tombol admin "Ulang tes…" per tes (sebab dari daftar, link tetap sama, hasil lama disimpan & ditandai "diulang", maks. 1× per tes). Aturan CFIT (soal sama untuk semua) perlu diputuskan. Pekerjaan tersendiri, bukan batch teks.
4. **Jendela "Kirim form screening massal"** di LamaranList adalah kode mati (`KIRIM_FORM` tidak ada di `MASSAL_TAB` mana pun). Usul: hapus jendelanya, butuh izin ubahan kode. **Keputusan 11 Nov: hapus.** Dikerjakan di Tahap 2B, commit tersendiri.
5. **Kartu CFIT & Kraepelin di /u** memuat "Admin perlu memeriksa/memasang norma…", yaitu teks yang Anda berikan di review batch 1. Agen E2 menilai ini melanggar aturan "/u tanpa perintah HRD/admin" dan mengusulkan kalimatnya dibuang (`CfitProfile.tsx:140`, `KraepelinGridProfile.tsx:413`, `:717`). Mana yang dipakai? **Keputusan 11 Nov: dibuang.** Kartu cukup menyebut skor belum bisa ditentukan, tanpa "Admin perlu …".
6. **`KAKI_DATA_DIRI`** (kaki formulir data diri) menurut komentar kodenya "ditulis pemilik". Teks lamanya salah ("balas email undangan ini", padahal formulir juga dikirim lewat WA). Boleh diganti? **Keputusan 11 Nov: boleh diganti.**
7. **Penutup SoW bawaan** ada di dua tempat (`NaskahManager.tsx:208` dan `screening-store.ts:87`). Keduanya harus diganti bersama. **Keputusan 11 Nov: setuju**, keduanya diganti bersama.
8. **Lowongan ditutup tetap dipetakan otomatis.** `cocokkanPosisi()` tidak menyaring `isActive`, jadi kalimat "berhenti diusulkan untuk lamaran baru" di penegasan Tutup lowongan salah. Pilih: betulkan teksnya saja (draf), atau ubah perilakunya. **Keputusan 11 Nov: betulkan teksnya saja** (perilaku tidak diubah).
9. **Draf yang butuh percabangan kecil di kode:** antrean WA "Lihat link tes" per jenis kiriman (JendelaKirim), pesan "Hitung skor" untuk admin vs non-admin dan simulasi (halaman hasil `:223`, `:241`), dan nama sumber via `LABEL_SUMBER` (SuntingLamaran). Termasuk 2B, atau ditunda? **Keputusan 11 Nov: diabaikan** (semua HRD memakai akun admin). Teksnya tetap.
10. **Bug kode yang ketemu, di luar batch teks:** beberapa `fetch` tanpa `.catch` (TinjauHasilTes, TinjauJawaban, KirimHasilUser, KirimHasilMassal, SessionActions, TahapanPanel), jadi tombol macet tanpa pesan kalau koneksi putus. `gender` di `z.enum` profil tanpa pesan Indonesia. **Keputusan 11 Nov: BELUM DIKERJAKAN, pekerjaan terpisah.** Rekomendasi: satu pembantu kirim bersama yang selalu mengembalikan berhasil/gagal + pesan baku, ditambah pesan "koneksi terputus, muat ulang untuk melihat apakah sudah tersimpan" untuk keputusan penting. Batas waktu permintaan bisa menyusul.
11. **Set pesan baku:** `PESAN_GAGAL_MENYIMPAN` ("Belum tersimpan …") terdengar janggal untuk aksi kirim. Usul: tambah `PESAN_GAGAL_MENGIRIM` ke set di `galat-klien.ts`. **Keputusan 11 Nov: setuju.** Tambah `PESAN_GAGAL_MENGIRIM` ("Belum terkirim. …"), dan draf aksi kirim yang memakai `PESAN_GAGAL_MENYIMPAN` diganti ke konstanta ini saat diterapkan.
12. **Label "Sandi" vs "password"** di layar login tidak diubah, karena dicek lima skrip uji (`getByLabel('Sandi')`). Kalau mau diseragamkan, arahnya Anda yang pilih. **Keputusan 11 Nov: pakai "password"** di semua layar (termasuk login), dan lima skrip uji yang mencari label "Sandi" ikut disesuaikan.
13. **Kotak "Sedang dibuka HRD lain"** (peringatan dua HRD) diusulkan jadi teks amber tanpa kotak supaya tiap jendela hanya punya satu kotak. Setuju? **Keputusan 11 Nov: setuju**, jadi teks amber tanpa kotak.
14. **Kutipan CLAUDE.md** yang akan ikut diperbarui saat diterapkan: "Belum ada template — belum bisa dikirimi prescreening" (Tahap H2). `uji/perbaikan/08-template-interview.spec.ts:27` sudah tidak cocok dengan layar sejak sebelum batch ini. **Keputusan: pemberitahuan saja.**

## Area A · halaman kandidat

> Teks: 35 baris · Kotak: 0 (URGEN 0, TIDAK URGEN 0, TIDAK PERLU 0; pemeriksaan kotak tidak diminta untuk area ini) · [P6-dicek]: 5
>
> Pemeriksaan kunci: semua potongan di bawah sudah di-grep di `scripts/` dan `uji/` (tanpa `uji/hasil/`). Tidak ada yang dipakai sebagai pemilih atau dicek isinya. Satu-satunya sebutan: `uji/screenshot/foto-kandidat.ts:182` menulis "Masih ada N test" di keterangan `tampak` (teks deskripsi foto, bukan pemilih), jadi aman diubah. Teks di Lampiran terkunci Area A tidak disentuh.

#### Teks

##### Judul & metadata

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/layout.tsx:30 | `title: 'Test Rekrutmen — Infarm'` | `title: 'Tes Rekrutmen Infarm'` | P10 test/tes, em dash dibuang. Judul tab dipakai juga halaman HRD yang tidak punya judul sendiri |
| src/app/layout.tsx:31 | `description: 'Platform test rekrutmen online Infarm'` | `description: 'Tes rekrutmen online Infarm'` | P1 "platform", P10. Rendah, masuk karena P10 |
| src/app/page.tsx:6 | Test Rekrutmen Infarm | Tes Rekrutmen Infarm | P10. `docs/uji-manual.md:134` dan README.md:1 masih menulis "Test Rekrutmen Infarm" (dokumen, bukan uji); ikut disesuaikan kalau diterapkan |
| src/app/page.tsx:8 | Kandidat mengakses test melalui link undangan yang dikirim terpisah. Halaman ini bukan pintu masuk test. | Kandidat membuka tes lewat link di undangannya. | P10, P5. Kalimat kedua mengulang yang pertama. Rendah, masuk karena P10 |
| src/app/t/[token]/page.tsx:81 | Test Rekrutmen Infarm | Tes Rekrutmen Infarm | P10. Sekarang tombol sudah "Mulai tes sekarang" (commit 3757c7c), jadi judul halaman ini satu-satunya "test" yang tersisa di atas daftar |

##### Halaman pembuka /t & halaman selesai

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/t/[token]/page.tsx:170 | Kerjakan test secara `<strong>`berurutan`</strong>`, dari nomor paling atas. Begitu sebuah test dimulai, waktunya berjalan terus sampai habis, jadi selesaikan dulu sebelum berpindah ke test berikutnya. | Kerjakan tes `<strong>`berurutan`</strong>`, dari nomor paling atas. Begitu tes dimulai, waktunya terus berjalan. Selesaikan dulu sebelum pindah ke tes berikutnya. | P5, P10. "sampai habis" dibuang: waktu juga berhenti kalau jawaban dikirim |
| src/app/t/[token]/page.tsx:175 | Batas waktu dihitung di server. Begitu waktu habis, jawaban Anda otomatis terkirim dan test tidak dapat dibuka lagi. Jangan menutup browser saat mengerjakan. | Begitu waktu habis, jawaban Anda terkirim otomatis. Tes itu tidak bisa dibuka lagi. Menutup browser tidak menghentikan waktu. | P9 "server". "Jangan menutup browser" diganti akibat yang sebenarnya: deadline dipasang server saat Mulai (`startAttempt()`), menutup browser tidak menghentikannya. Selaras dengan StartPanel "Menutup atau memuat ulang halaman tidak mereset waktu." |
| src/app/t/[token]/done/page.tsx:51 | Masih ada {pending.length} test yang harus Anda kerjakan. | Masih ada {pending.length} tes yang perlu Anda kerjakan. | P10 |
| src/app/t/[token]/done/page.tsx:57 | Lanjut ke test berikutnya | Kembali ke daftar tes | [P6-dicek] tombol ini menuju `/t/${params.token}`, yaitu halaman daftar tes, bukan tes berikutnya. Usulan lama "Ke tes berikutnya" juga salah |
| src/app/t/[token]/done/page.tsx:63 | Seluruh rangkaian test sudah selesai dan semua jawaban Anda sudah tersimpan. Tim rekrutmen Infarm akan menghubungi Anda untuk tahap selanjutnya. Halaman ini boleh ditutup. | Semua tes sudah selesai. Tim rekrutmen Infarm akan menghubungi Anda untuk tahap berikutnya. Halaman ini boleh ditutup. | P5, P10. "jawaban sudah tersimpan" sudah tertulis tepat di atasnya ("Terima kasih, jawaban Anda sudah tersimpan.") |

##### Formulir data diri /t/…/profile & route-nya

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/validation.ts:11 (dulu :4) | `'Nama minimal 3 karakter'` | `'Nama minimal 3 huruf.'` | P10 |
| src/lib/validation.ts:12 (dulu :5) | `'Email tidak valid'` | `'Periksa lagi email Anda.'` | P8, P10. Lebih panjang 7 huruf karena menambah langkah (pengecualian pesan error). Kotaknya `type="email"`, jadi pesan ini jarang tampil |
| src/lib/validation.ts:13 (dulu :6) | `'Nomor HP tidak valid'` | `'Nomor HP terlalu pendek.'` | P8. Aturannya `.min(8)`, jadi satu-satunya sebab adalah terlalu pendek. +4 huruf, menyebut apa yang salah (pengecualian pesan error) |
| src/lib/validation.ts:14 (dulu :7) | `'Format tanggal YYYY-MM-DD'` | `'Periksa tanggal lahir.'` | P9. Kotaknya `type="date"`, jadi pesan ini hanya muncul di peramban tanpa pemilih tanggal |
| src/lib/validation.ts (`.max()` tanpa pesan) | (sudah diberi pesan Indonesia di batch 1) | (tidak diubah) | Sudah selesai di commit `ddd6b5e`. Sisa yang masih bisa berbahasa Inggris: `gender: z.enum([...])` tanpa pesan. Kotaknya `required`, jadi praktis tidak tampil. Kalau mau ditutup, itu ubahan kode kecil: `z.enum(['MALE','FEMALE'], { message: 'Pilih jenis kelamin.' })` |
| src/app/api/candidate/[token]/profile/route.ts:18, :91 | Data diri sudah pernah dikirim. | Data diri Anda sudah tersimpan. Muat ulang halaman untuk lanjut. | P8. Lebih panjang karena menambah langkah. Dicek: `profile/page.tsx` mengalihkan ke `/t/[token]` kalau `candidateId` sudah ada, jadi muat ulang memang membawa kandidat ke daftar tes |
| src/app/api/candidate/[token]/profile/route.ts:24 | `parsed.error.issues[0]?.message ?? 'Data tidak valid.'` | `parsed.error.issues[0]?.message ?? 'Periksa lagi isian Anda.'` | P8, P10. Rendah, masuk karena P10. Cadangan ini hampir tidak pernah tampil (setiap isu zod punya pesan) |
| src/app/api/candidate/[token]/attempt/[attemptId]/start/route.ts:24 | Lengkapi data diri terlebih dahulu. | Isi formulir data diri dulu. | P10 "terlebih dahulu". Sama persis dengan alasan tombol terkunci di `t/[token]/page.tsx` ("Isi formulir data diri dulu.") |

##### Layar pengerjaan tes

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/riwayat-aturan.ts:97 (`PESAN_GAGAL_KANDIDAT`) | Terjadi gangguan saat menyimpan. Silakan coba lagi beberapa saat lagi. | Ada gangguan saat menyimpan. Tunggu sebentar, lalu coba lagi. | P10 "Silakan", "lagi … lagi". Dipakai route start & submit kandidat (500). Tidak memakai `PESAN_GALAT_SERVER` karena itu menyebut "hubungi administrator", yang tidak dikenal kandidat |
| src/lib/candidate-session.ts:309 (dulu :306, `MulaiDitolakError`) | Ada test lain di sesi ini yang sedang berjalan. Selesaikan dulu test itu, lalu muat ulang halaman. | Ada tes lain yang sedang berjalan. Selesaikan dulu tes itu, lalu muat ulang halaman. | P9 "sesi", P10. Kode `ADA_YANG_BERJALAN` tetap (dibaca uji/audit/race-sesi.ts lewat kode, bukan teks) |
| src/app/t/[token]/test/[attemptId]/AksiKirim.tsx:122 | {sisa} {satuan} belum terisi · tombol kirim muncul setelah semuanya lengkap · [tombol] tunjukkan | {sisa} {satuan} belum terisi. Tombol kirim muncul setelah semua terisi. [tombol] Buka yang kosong | P6 "tunjukkan" kabur. Tombolnya memanggil `onLompat` (ke soal pertama yang kosong). Dipakai DISC (satuan "blok"), PAPI & Belbin ("soal"), jadi tulisan tombol tidak menyebut satuan. Tidak ada uji yang memilih "tunjukkan" |

##### CFIT (Tes Kerja B)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:1105 | Video instruksi bagian ini belum tersedia. Perhatikan contoh pada soal pertama sebelum menjawab, dan ingat bahwa jawaban salah tidak mengurangi nilai. | Video instruksi bagian ini belum tersedia. Jawaban salah tidak mengurangi nilai. | P5. [P6-dicek] tidak ada soal contoh di runner kandidat: `prisma/data/cfit/01.jpg` adalah soal nomor 1 yang dinilai (punya kunci di `cfit-kunci.csv`), tanpa contoh. Soal contoh hanya ada di bank `CFIT_CONTOH` untuk simulasi HRD. "Jawaban salah tidak mengurangi nilai" benar (engine CFIT tanpa denda) |

##### Halaman /s (prescreening, tes teknis, formulir data diri)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/s/[token]/FormScreeningKandidat.tsx:361 | `setKabar('Sambungan terputus. Coba lagi.')` | → `PESAN_KONEKSI_PUTUS` ("Koneksi terputus. Periksa internet Anda, lalu coba lagi.") | P8. Lebih panjang karena menambah langkah. Boleh untuk kandidat (bukan pesan sesi login) |
| src/app/s/[token]/FormScreeningKandidat.tsx:477 | Daftar jenjang jabatan dan posisi belum tersedia, jadi kedua isian itu dilewati. Posisi yang Anda lamar sudah kami catat dari lamaran Anda. | Jenjang jabatan dan posisi tidak perlu diisi. Posisi Anda sudah kami catat dari lamaran. | P9 keadaan internal. Saran tampilan (di luar cakupan kotak area ini): turunkan dari kotak amber jadi teks abu biasa, karena tidak ada yang perlu dilakukan kandidat |
| src/app/s/[token]/FormScreeningKandidat.tsx:680 (kalimat bukan data diri) | Kalau ada yang tidak jelas, balas saja pesan WhatsApp dari tim rekrutmen Infarm. | Ada yang tidak jelas? Balas pesan tim rekrutmen yang berisi link ini. | [P6-dicek] halaman ini juga dipakai prescreening mode aplikasi dan tes teknis, dan keduanya bisa dikirim lewat email (route `kiriman` KIRIM saluran email, `/api/hrd/screening/tautan` email). Ajakan "balas WhatsApp" menunjuk pesan yang tidak ada |
| src/app/s/[token]/FormScreeningKandidat.tsx:111 (`KAKI_DATA_DIRI`) | Jika ada pertanyaan, balas email undangan ini atau hubungi tim rekrutmen. | Ada pertanyaan? Balas pesan undangan interview dari tim rekrutmen. | [P6-dicek] "email undangan ini" padahal kandidat sedang di halaman web, dan link formulir data diri juga ikut WA undangan interview (penanda wajib `{{link_formulir}}`, keputusan T10). Komentar kode menyebut kalimat ini "ditulis pemilik 30 Oktober 2026; HRD boleh menggantinya", jadi konfirmasi ke pemilik |
| src/app/s/[token]/FormScreeningKandidat.tsx:1096 | Belum terbaca sebagai angka rupiah. | Tulis angka saja, mis. 15000000. | P8. Dicek `bacaRupiah()`: menerima titik, spasi, dan awalan "Rp", menolak huruf seperti "15jt". "angka saja" menunjuk sebab yang paling sering |
| src/lib/screening.ts:1253 | Alamat email sepertinya belum benar. Ke alamat inilah link tes nanti dikirim. | Alamat email belum benar. Periksa lagi penulisannya. | [P6-dicek] email yang diisi di /s disimpan sebagai `emailDiisi` saja. Link tes dikirim ke `lamaran.applicantEmail` (`lamaran-aksi.ts:330`, `:411`), dan formulir data diri serta tes teknis datang sesudah link tes. Tidak dicek cek:screening |
| src/lib/whatsapp.ts:87 | Ini sepertinya bukan nomor ponsel. Nomor telepon rumah atau kantor tidak bisa dikirimi WhatsApp. | Ini bukan nomor ponsel. Nomor rumah atau kantor tidak bisa dikirimi WhatsApp. | Em dash sudah hilang di batch 1. Dirapikan saja: nasional yang tidak diawali 8 pasti bukan ponsel Indonesia, jadi "sepertinya" tidak perlu. Dipakai juga layar HRD. Tidak dicek cek:whatsapp |
| src/lib/whatsapp.ts:97 | `` `Panjang nomornya tidak wajar (${nasional.length} angka setelah kode negara; ponsel Indonesia 9–12).` `` | `` `Panjang nomornya tidak wajar. Nomor ponsel yang diawali 08 panjangnya 10–13 angka.` `` | P9, P6 angka tidak cocok dengan yang diketik. Dicek: batas kode `nasional` 9–12, ditambah "0" = 10–13 angka. `${nasional.length}` dibuang karena hitungannya tanpa kode negara dan tanpa 0, jadi membingungkan. Dipakai juga layar HRD |

##### Kraepelin bentuk kolom (sedang dimatikan, hanya muncul kalau dinyalakan lagi)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/t/[token]/test/[attemptId]/KraepelinRunner.tsx:169 | Gagal mengirim. Coba muat ulang halaman ini. | Belum terkirim. Muat ulang halaman ini. | P10, P8. Dari ringkasan "±8 temuan rendah lain" |
| src/app/t/[token]/test/[attemptId]/KraepelinRunner.tsx:309 | Tidak dinilai. Gunanya supaya Anda merasakan perpindahan kolom sebelum tes yang sebenarnya dimulai. | Latihan ini tidak dinilai. | P5, alasan desain. Judul di atasnya sudah "Satu kolom latihan dulu." |
| src/app/t/[token]/test/[attemptId]/KraepelinRunner.tsx:536 | Tes ini mengukur kecepatan berhitung, dan seluruh jawabannya diketik lewat tombol angka. Mengetik di papan ketik layar jauh lebih lambat — hasilnya tidak bisa dibandingkan dengan kandidat lain, jadi angkanya tidak akan berarti apa-apa. | Tes ini dijawab lewat tombol angka di keyboard. Papan ketik layar terlalu lambat untuk tes ini. | P5, P4. Dari ringkasan "±8 temuan rendah lain" (contoh :536 di COPY_AUDIT) |
| src/app/t/[token]/test/[attemptId]/KraepelinRunner.tsx:541 | Silakan buka link yang sama dari komputer atau laptop. Kemajuan Anda tidak hilang. | Buka link yang sama dari komputer atau laptop. Kemajuan Anda tidak hilang. | P10 "Silakan" |
| src/app/t/[token]/test/[attemptId]/KraepelinRunner.tsx:544 | Perangkat Anda sebenarnya punya keyboard fisik? Tekan tombol angka mana pun sekarang untuk melanjutkan. | Punya keyboard fisik? Tekan tombol angka mana pun untuk melanjutkan. | P5, P10 |

#### Kotak

Pemeriksaan kotak tidak diminta untuk Area A (hanya layar HRD).

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|

## Area B · surat & /u

> Teks: 9 baris · Kotak: 0 (URGEN 0, TIDAK URGEN 0, TIDAK PERLU 0) · [P6-dicek]: 2
>
> Cakupan: 7 baris sedang + 2 baris rendah ber-P6/P10 (mailer.ts:779, :722). Area B tidak punya kalimat "Ada ±N temuan rendah lain". Baris rendah `api/u/[token]/penilaian/route.ts:50` hanya P8, jadi di luar cakupan. Pemeriksaan kotak tidak diminta untuk area ini (bukan layar HRD).
>
> Grep `scripts/` dan `uji/` untuk semua teks di bawah: tidak ada yang dicek. Satu-satunya kemunculan, `scripts/cek-surat.ts:98` ("Perkiraan: 60 menit"), adalah masukan uji milik skrip itu sendiri, bukan pemeriksaan isi mailer.ts.

#### Teks

##### Halaman hasil user `/u/[token]`

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/u/[token]/page.tsx:233 | (judul "Tautan tidak dikenali") Tautan ini sudah tidak ada. Hubungi tim rekrutmen Infarm kalau Anda masih memerlukannya. | Link ini sudah tidak ada. Hubungi tim rekrutmen Infarm kalau masih perlu. | [P6-dicek] usulan lama ("Coba buka langsung dari email") tidak menolong di cabang ini. Tanda tangannya sudah sah (dicek di :110), yang tidak ada barisnya: `result_links` terhapus ikut `TestSession` (`onDelete: Cascade`, schema.prisma). Membuka dari email memberi link yang sama. Judul "Tautan tidak dikenali" dipakai juga di :112 dan judul "Tautan sudah tidak berlaku" di :248: kalau istilah "link" diseragamkan, ganti ketiganya bersama (di luar baris audit). |

##### Tab "Penilaian interview" di /u

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/u/[token]/PenilaianInterview.tsx:70 | 'Penilaian gagal dikirim. Coba lagi sebentar lagi.' | 'Penilaian belum terkirim. Periksa internet Anda, lalu kirim lagi.' | Cadangan ini muncul saat `fetch` gagal ATAU route melempar 500 tanpa JSON (`throw e` di penilaian/route.ts:69). Lebih panjang karena menambah langkah. Pembaca /u tidak login, jadi `PESAN_SESI_HABIS` tidak dipakai. Kalau mau memisah dua sebab (ubahan kode kecil): `res ? PESAN_GAGAL_MENYIMPAN : PESAN_KONEKSI_PUTUS`. |
| src/app/api/u/[token]/penilaian/route.ts:54 | 'Isian tidak terbaca.' | 'Isian tidak terbaca. Salin catatan Anda, muat ulang halaman, lalu isi lagi.' | Hanya terjadi kalau isian lolos `periksaPenilaian()` di layar tapi ditolak zod (mis. halaman lama sesudah deploy). Memuat ulang mengosongkan kotak catatan (state `milik === null`), jadi langkah "salin catatan" perlu. Lebih panjang karena menambah langkah. |

##### Email hasil tes ke user (`kirimHasilKeUser`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/mailer.ts:925 | 'Tautan ini tidak memerlukan login. Bapak/Ibu bisa membukanya langsung.' | 'Link ini bisa dibuka langsung tanpa login.' | Dicek: /u di luar `middleware.ts`, benar tanpa login. Surat ini masih mencampur "link" (:920, batch 1) dan "tautan" (:922 "Silakan buka tautan berikut…", :927 "…lewat tautan yang sama.", :936 kalimat pertama "Tautan ini berisi data pribadi…"). Kalimat terakhir :936 ("Mohon tidak diteruskan kepada orang lain.") terkunci, kalimat pertamanya tidak. Seragamkan di batch istilah. |

##### Email internal jadwal interview

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/mailer.ts:766 | 'Jadwal interview berikut berubah. Tim rekrutmen mengabari kandidat secara terpisah.' | (tidak diubah) | Sudah berubah di batch 1 ("telah DIUBAH" dibuang) dan sekarang sama dengan arah usulan. Dicek: cabang ini dipakai saat `kirimKeKandidat` false, yaitu kabar WHATSAPP, LUAR (sudah dikabari di luar), atau TIDAK dengan tamu (sessions/[sessionId]/route.ts:852–877). "Mengabari secara terpisah" benar untuk ketiganya. Kalimat kembarnya di :769 ("Kandidat dikabari tim rekrutmen secara terpisah.") juga sudah baik. |
| src/lib/mailer.ts:777 | 'Jadwalnya terlampir sebagai berkas kalender — silakan tambahkan ke kalender Anda lewat tombol yang muncul di atas pesan ini.' | 'Jadwalnya terlampir sebagai undangan kalender. Tambahkan ke kalender Anda lewat tombol di atas pesan ini.' | Dicek: lampirannya `metode: 'REQUEST'` (mailer.ts:678, kalender.ts:125), jadi Gmail/Outlook memang menampilkan tombol jawab di atas pesan. "Undangan kalender" kata yang dipakai orang. |
| src/lib/mailer.ts:779 | 'Apabila berhalangan, mohon segera kabari tim rekrutmen agar dijadwalkan ulang.' | 'Kalau berhalangan, segera kabari tim rekrutmen supaya dijadwalkan ulang.' | Rendah, P10. |
| src/lib/mailer.ts:722 | \`Perkiraan: ${args.menit} menit\` | \`Durasi: ${args.menit} menit\` | Rendah, P6. Dicek: `args.menit` = `interviewMinutes` yang diatur HRD, dan dipakai sebagai panjang acara di berkas kalender. Jadi "Durasi" tepat, dan lebih pendek dari usulan lama "Perkiraan durasi". Label tetap ≤30 huruf, jadi tetap tergambar sebagai baris tabel (`POLA_RINCIAN`, surat-html.ts:83). Surat percobaan `cek:mail` memakai contoh yang sama ('Perkiraan: 60 menit', mailer.ts:852): ubah ke 'Durasi: 60 menit' bersamaan supaya contohnya cocok. |

##### Pesan galat nomor WhatsApp (`bacaNomor()`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/whatsapp.ts:97 | \`Panjang nomornya tidak wajar (${nasional.length} angka setelah kode negara; ponsel Indonesia 9–12).\` | 'Jumlah angkanya tidak pas. Nomor ponsel yang diawali 08 panjangnya 10–13 angka.' | [P6-dicek] usulan lama ("nomor ponsel Indonesia 9–12 angka") salah dibaca: 9–12 dihitung tanpa 0/62 (`nasional`, whatsapp.ts:66–74), padahal orang menghitung nomor 08 lengkap, yaitu 10–13 angka. Pesan ini juga tampil ke kandidat di /s, dan "angka setelah kode negara" istilah teknis. Variabel `${nasional.length}` sengaja tidak dipakai lagi (angka "tanpa 0" justru membingungkan). Template literal bisa diganti string biasa. `cek:whatsapp` hanya mengecek alasan tidak kosong (>10 huruf, baris 106), aman. |

#### Kotak

Tidak diminta untuk Area B (bukan layar HRD).

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|

## Area C · Progress rekrutmen & kerangka HRD

> Teks: 69 baris · Kotak: 56 (URGEN 11, TIDAK URGEN 20, TIDAK PERLU 2, galat/kabar/lencana yang tidak dihitung 23) · [P6-dicek]: 15
>
> Cakupan: semua baris **sedang** Area C, baris **rendah** ber-P5/P6/P10, dan pola "test/tes" dari kalimat ringkasan (KandidatTable 112/124/301/338, TambahManual 498, ditambah ImporGlints 34 yang polanya sama). Baris rendah yang hanya P4/P8/P9 tidak masuk. Nomor baris = kode sekarang (`copy-audit-batch-2`).

#### Teks

##### Progress rekrutmen — kepala halaman (`src/app/hrd/lamaran/page.tsx`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/lamaran/page.tsx:1252 | **Surat penolakan menyala** · Menandai tidak lolos akan mengirimkan email ke pelamar | **Surat penolakan menyala** · Pilihan Email di Tidak lolos langsung mengirim surat | [P6-dicek] sejak 21 Okt jendela Tidak lolos punya Email / WhatsApp / Tidak dikabari; Email jadi bawaan kalau surat menyala (`JendelaKeluar.tsx:104`). Awalan "Surat penolakan menyala" dicek uji/screenshot/foto-progress.ts, dipertahankan. Tampilan: lihat Kotak (jadi teks abu). |
| src/app/hrd/lamaran/page.tsx:1249 (title) | Menandai pelamar tidak lolos — di halaman ini maupun setelah tes — mengirim surat pemberitahuan ke alamat pelamar, dan surat yang sudah terkirim tidak bisa ditarik kembali. Alasan yang dipilih tidak ikut dikirim; itu tetap catatan internal. | Kalau Tidak lolos dikabari lewat Email, suratnya langsung terkirim dan tidak bisa ditarik. Alasan yang dipilih tidak ikut dikirim. | [P6-dicek] sama dengan baris di atas. "Alasan tidak ikut dikirim" benar (CLAUDE.md: alasan tidak pernah masuk pesan ke kandidat). |
| src/app/hrd/lamaran/page.tsx:1262 | Undangan test tidak akan terkirim otomatis. Linknya tetap dibuat dan muncul di layar untuk disalin, jadi alurnya tetap jalan — hanya pengirimannya yang masih manual. Isi `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, dan `SMTP_FROM_EMAIL` untuk mengaktifkannya. | Email tidak akan terkirim, tapi link tes tetap bisa disalin lewat “Lihat link tes”. Minta pengembang mengisi pengaturan SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`). | Bukan hanya undangan tes yang mati, semua email. "Lihat link tes" = `LIHAT_LINK` (`rebuildCandidateLink`). Judul "Pengiriman email belum diatur" terkunci (foto-progress.ts), tidak disentuh. |
| src/app/hrd/lamaran/page.tsx:1213 | Surat pemberitahuan untuk pelamar yang **tidak lolos** sudah tersedia tetapi **sedang dimatikan** — menandai tidak lolos hanya tercatat di aplikasi, tidak ada email yang terkirim. Nyalakan dengan mengisi `MAIL_PENOLAKAN_AKTIF="true"` kalau kebijakannya sudah diputuskan. | Surat email untuk pelamar **tidak lolos** sedang **dimatikan**. Pilihan Email di jendela Tidak lolos tidak bisa dipilih. Kalau kebijakannya sudah diputuskan, minta pengembang mengisi `MAIL_PENOLAKAN_AKTIF="true"`. | [P6-dicek] Tidak lolos masih bisa dikabari lewat WhatsApp, jadi "hanya tercatat di aplikasi" tidak tepat. Email dimatikan di `JendelaKeluar.tsx:490` (`mati: !penolakanMenyala`). Di JSX tetap `&quot;`. |
| src/app/hrd/lamaran/page.tsx:1192 | tidak ikut ditarik walau diberi bendera — batas itu menjaga email lama di mailbox ini tidak ikut masuk sebagai lamaran. | tidak ditarik walau diberi bendera. | Kalimat lengkapnya jadi "Email yang diterima sebelum {tanggal} tidak ditarik walau diberi bendera." Alasan desain dibuang. Ada di pop-up Cara kerja. |
| src/app/hrd/lamaran/page.tsx:1333 | Isi lampiran tidak disimpan di aplikasi — diambil dari mailbox setiap kali diunduh. Karena itu **email lamaran jangan dihapus dari webmail**, atau CV-nya ikut hilang. Aplikasi tidak pernah menandai email terbaca atau memindahkannya. | Lampiran tidak disimpan di aplikasi. CV dibuka langsung dari mailbox, jadi **jangan hapus email lamaran di webmail**. | Kalimat ketiga (readOnly) tidak mengubah apa yang dilakukan HRD, dibuang. |

##### Progress rekrutmen — keterangan tab (`src/lib/labels.ts`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/labels.ts:221 | 'Lamaran yang CV-nya belum diputuskan. Yang lolos dipindahkan ke Lolos CV — posisinya dipetakan saat itu, sekali saja.' | 'Lamaran yang CV-nya belum diputuskan. Posisinya dipilih saat dipindah ke Lolos CV.' | "sekali saja" dibuang. |
| src/lib/labels.ts:227 | 'Posisi sudah dipetakan. Kirim prescreening (beserta SoW) dari sini, lalu tinjau jawabannya. “Lanjut ke psikotes” hanya memindahkan kandidat — tidak mengirim apa pun.' | 'Kirim prescreening (beserta SoW) dari sini, lalu tinjau jawabannya. Tombol “Lanjut” hanya memindahkan kandidat, tidak mengirim apa pun.' | Maks 2 kalimat. Tulisan tombolnya dinamis ("Lanjut ke {tab}" dari `tabSesudahLanjut`, LamaranList.tsx:4588), jadi cukup "Lanjut". |
| src/lib/labels.ts:247 | 'Lolos tahap sebelumnya — tes teknis, psikotes, atau langsung dari Lolos CV kalau lowongannya tidak memakai keduanya. Atur jadwal, kirim undangannya ke kandidat & pewawancara, beserta form data diri.' | 'Lolos tahap sebelumnya. Atur jadwal, lalu kirim undangan ke kandidat (beserta formulir data diri) dan ke pewawancara.' | Formulir data diri hanya untuk kandidat (`siapkanFormulir()`, tidak dikirim ulang kalau sudah diisi). |
| src/lib/labels.ts:275 | 'Ditahan dan belum ditutup — baik yang ditunda di tahap CV maupun yang disimpan sebagai pembanding. Bisa dibuka kembali kapan pun.' | 'Ditahan di tahap mana pun, belum ditutup. Bisa dikembalikan kapan saja lewat “Batalkan cadangan” di menu ⋯.' | [P6-dicek] Cadangan jadi penanda umum sejak 21 Okt (lencana "dicadangkan di …", LamaranList.tsx:3572). Nama tombol dari Penegasan cadangan (LamaranList.tsx:4765). |
| src/lib/labels.ts:281 | 'Kandidat yang mengundurkan diri — di tahap mana pun, termasuk yang menolak penawaran. Sengaja terpisah dari Tidak lolos: orang ini kita inginkan, dia yang tidak mau. Tahapnya tertulis di tiap baris.' | 'Kandidat yang mundur di tahap mana pun, termasuk yang menolak penawaran. Tahapnya tertulis di tiap baris.' | Alasan desain dibuang. |

##### Progress rekrutmen — bilah massal, kabar, daftar kosong (`LamaranList.tsx`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/lamaran/LamaranList.tsx:2183 | `Undangan tes dikirim ulang ke ${json.tujuan}. Link yang dipakai tetap yang lama — ` + 'kalau kandidat sudah menerima yang pertama, keduanya membuka tes yang sama.' | `Undangan tes dikirim ulang ke ${json.tujuan}. Linknya tetap yang lama, jadi kedua surat membuka tes yang sama.` | Dicek: KIRIM_ULANG_UNDANGAN memakai `rebuildCandidateLink` (sessions route:569). |
| src/app/hrd/lamaran/LamaranList.tsx:2188 | `Undangannya tetap tidak terkirim ke ${json.tujuan}. ${json.alasan ?? ''} ` + 'Kegagalan ini tercatat di “Surat belum terkirim”.' | `Undangan ke ${json.tujuan} masih gagal terkirim. ${json.alasan ?? ''} Kirim ulang dari “Surat belum terkirim”.` | Dicek: `catatKirim` UNDANGAN_TEST (sessions route:586), jadi barisnya memang ada di sana. |
| src/app/hrd/lamaran/LamaranList.tsx:2286 | `Sesi ${…} dibuka kembali sampai ` + `${waktuTampil(…)}. Link yang sudah dipegang kandidat berlaku lagi — ` + 'tidak ada surat baru yang dikirim, jadi kabari sendiri kalau perlu. ' + `Yang bisa dikerjakan: ${terbuka.join(', ')}.` + (tertutup …) | `Sesi ${bukaLamaran.applicantName ?? bukaLamaran.applicantEmail} dibuka kembali sampai ` + `${waktuTampil(json.expiresAt as string)}. Link lama kandidat berlaku lagi. ` + 'Aplikasi tidak mengirim surat, jadi kabari kandidatnya sendiri. ' + `Yang bisa dikerjakan: ${terbuka.join(', ')}.` + (tertutup.length > 0 ? ` Tetap tertutup: ${tertutup.join(', ')}.` : '') | |
| src/app/hrd/lamaran/LamaranList.tsx:2475, :4907, :5012 | `${gagal.length} gagal — ${gagal.join(' · ')}` | `${gagal.length} gagal: ${gagal.join(' · ')}` | Tiga tempat, teks sama. |
| src/app/hrd/lamaran/LamaranList.tsx:2539, :2616 | `${gagal.length} perlu diperiksa — ${gagal.join(' · ')}` | `${gagal.length} perlu diperiksa: ${gagal.join(' · ')}` | |
| src/app/hrd/lamaran/LamaranList.tsx:2544 | `` ${terbitTanpaEmail} tautan terbit tapi suratnya gagal — ada di "Surat belum terkirim".`` | `` ${terbitTanpaEmail} link dibuat tapi emailnya gagal. Kirim ulang dari "Surat belum terkirim".`` | Lebih panjang 5 huruf karena menambah langkah (dibolehkan untuk pesan gagal). |
| src/app/hrd/lamaran/LamaranList.tsx:2728 | Ada **{sesiTanpaLamaran}** kandidat yang dibuatkan link tes langsung tanpa lewat lamaran. Mereka **tidak muncul di halaman ini** — bukanya di [halaman Kandidat]. | Ada **{sesiTanpaLamaran}** kandidat yang dibuatkan link tes tanpa lamaran. Mereka **tidak muncul di halaman ini**, tapi ada di [halaman Kandidat]. | `<Link href="/hrd">` tetap membungkus "halaman Kandidat". |
| src/app/hrd/lamaran/LamaranList.tsx:2759 | 'Satu pop-up yang sama dengan tombol di baris — hanya isinya banyak orang.' | 'Jendelanya sama dengan tombol di baris, untuk banyak orang sekaligus.' | Keterangan bilah massal tab Inbox. |
| src/app/hrd/lamaran/LamaranList.tsx:2789 | `Yang dicentang mencampur dua cara prescreening — kirim terpisah. Lewat WhatsApp: ${…}. Lewat aplikasi: ${…}.` | `Yang dicentang mencampur dua cara prescreening. Kirim terpisah. Lewat WhatsApp: ${wa.map((i) => i.applicantName ?? i.applicantEmail).join(', ')}. Lewat aplikasi: ${aplikasi.map((i) => i.applicantName ?? i.applicantEmail).join(', ')}.` | |
| src/app/hrd/lamaran/LamaranList.tsx:2954 | Menurut server — bukan menurut peramban ini: | Menurut catatan server: | Kotak "terputus di tengah". |
| src/app/hrd/lamaran/LamaranList.tsx:3355 | 'Belum ada lamaran tercatat. Tekan “+ Input lamaran” untuk mengetik pelamar satu per satu, mengimpor CSV, atau menarik lamaran dari mailbox.' | 'Belum ada lamaran. Tekan “+ Input lamaran” untuk menarik email, mengetik manual, atau mengimpor CSV.' | Urutan mengikuti tab di jendela Input lamaran. |
| src/app/hrd/lamaran/LamaranList.tsx:3357 | 'Tidak ada lamaran yang menunggu discreening. Semua sudah diputuskan.' | 'Tidak ada CV yang menunggu diputuskan.' | Bukan "Inbox kosong": saringan posisi bisa aktif, jadi kosongnya hanya untuk posisi itu. |
| src/app/hrd/lamaran/LamaranList.tsx:4040 | 'Sambungan terputus. Tautannya belum tentu gagal — muat ulang halaman dan periksa dulu sebelum menerbitkan lagi.' | 'Koneksi terputus, tapi linknya mungkin sudah dibuat. Muat ulang halaman dan periksa dulu sebelum membuat lagi.' | Pesan khusus, bukan `PESAN_KONEKSI_PUTUS`: yang penting justru "jangan buat dua kali". |
| src/app/hrd/lamaran/LamaranList.tsx:4075 | `Tautan ujian dibuka kembali sampai ${sampai}. Tautan yang sudah dipegang kandidat berlaku lagi — tidak ada pesan baru yang dikirim.` | `Link ujian dibuka kembali sampai ${sampai}. Link lama kandidat berlaku lagi, tanpa pesan baru.` | |
| src/app/hrd/lamaran/LamaranList.tsx:4801 | `${n} kandidat dipindahkan. Tidak ada pesan yang dikirim — kirim dari tab tujuannya.` | `${n} kandidat dipindahkan. Belum ada pesan yang dikirim. Kirim dari tab tujuannya.` | |
| src/app/hrd/lamaran/LamaranList.tsx:4874 | `Tes ${sesuaikanFor.nama} disesuaikan (${bagian.join('; ')}) dan LINK BARU diterbitkan — ` + 'link lamanya sudah tidak berlaku. Kirim link barunya ke kandidat.' | `Tes ${sesuaikanFor.nama} disesuaikan (${bagian.join(' · ')}) dan link baru sudah dibuat. ` + 'Link lama sudah mati, jadi kirim link barunya ke kandidat.' | Pemisah `'; '` diganti `' · '` (tanpa titik koma). |

##### Progress rekrutmen — jendela & panel (`LamaranList.tsx`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/lamaran/LamaranList.tsx:1482 (KonfirmasiKirim "Kirim ulang undangan tes?") | **Link tesnya tidak berubah** — yang lama tetap berlaku, tidak ada yang diterbitkan dan tidak ada yang dimatikan. Alamatnya dibaca ulang, jadi kalau baru dibetulkan lewat “Ubah data”, surat ini yang berangkat ke alamat barunya. | **Linknya tetap yang lama**, tidak ada link baru. Surat dikirim ke alamat yang tercatat sekarang, termasuk yang baru dibetulkan lewat “Ubah data”. | Dicek: alamat dibaca `emailKandidat()` (sessions route:528). |
| src/app/hrd/lamaran/LamaranList.tsx:4272 (keterangan "Ubah data lamaran") | 'Yang bisa diubah di sini hanya keterangan yang diketik orang. Tahap, sesi tes, dan jawaban kandidat tidak ikut — masing-masing punya tombolnya sendiri.' | 'Tahap, tes, dan jawaban kandidat tidak bisa diubah di sini.' | Kolom yang bisa diubah sudah terlihat di formulirnya. |
| src/app/hrd/lamaran/LamaranList.tsx:4854 (jendela "Buat link baru?") | Link yang sekarang akan **langsung berhenti bekerja**. Kalau kandidat menyimpannya, dia perlu link yang baru. Progres dan jawaban yang sudah masuk tidak hilang. Sesudahnya jendela kirim (email atau antrean WhatsApp) terbuka — sampai link barunya terkirim, barisnya berlencana merah “link baru belum dikirim”. | Link yang sekarang **langsung mati**, tapi jawaban yang sudah masuk tetap tersimpan. Sesudah ini, kirim link barunya lewat jendela kirim yang terbuka. | Judul & tombol "Buat link baru?" / "Ya, buat link baru" terkunci, tidak disentuh. Dicek: RELINK hanya mengganti token (`reissueSessionLink`). |
| src/app/hrd/lamaran/LamaranList.tsx:5159 (jendela "Lihat link tes") | Ini **link yang sama** dengan yang sudah dikirim — bukan link baru. Yang lama tetap berlaku, dan tidak ada yang dimatikan. | Ini **link yang sama** dengan yang sudah dikirim, bukan link baru. Tidak ada link yang dimatikan. | |
| src/app/hrd/lamaran/LamaranList.tsx:5215 (keterangan "Buka kembali sesi") | Link yang **sudah dipegang kandidat** berlaku lagi. Tidak ada link baru, dan tidak ada surat yang dikirim aplikasi — kabari sendiri lewat WhatsApp atau email. | Link yang **sudah dipegang kandidat** berlaku lagi. Aplikasi tidak mengirim surat, jadi kabari kandidatnya sendiri. | |
| src/app/hrd/lamaran/LamaranList.tsx:5241 | Masih berlaku sampai **{waktuTampil(bukaKeadaan.expiresAt)}** — yang ini memajukan batasnya, bukan menghidupkan yang mati. | Masih berlaku sampai **{waktuTampil(bukaKeadaan.expiresAt)}**. Tanggal di bawah jadi batas barunya. | Tanggalnya mutlak (`akhirHariWib`), jadi "memajukan" belum tentu benar kalau HRD memilih tanggal lebih awal. |
| src/app/hrd/lamaran/LamaranList.tsx:5264 | **Tetap tertutup:** {…} — sudah dikerjakan atau waktunya habis. Ini tidak bisa dilonggarkan: skor CFIT dan Kraepelin dibandingkan antar kandidat, dan waktu tambahan mengubah angkanya tanpa memunculkan apa pun. Kalau perlu diulang dari awal, buatkan **sesi baru** — hasil lamanya tetap tersimpan. | **Tetap tertutup:** {bukaKeadaan.tetapTertutup.join(', ')} (sudah dikerjakan atau waktunya habis). Tes ini tidak bisa dibuka lagi. | [P6-dicek] "buatkan sesi baru" tidak bisa dikerjakan HRD dari layar: `terbitkanLinkTes()` (lamaran-aksi.ts) menolak lamaran yang sudah punya sesi, dan tidak ada route lain yang memanggil `createTestSession` selain simulasi. Usulan lama mengulang klaim itu. Kalimat yang sama ada di `src/lib/sesi-buka.ts:99` (Area F, perlu dicek agen F). |
| src/app/hrd/lamaran/LamaranList.tsx:5315 | Tercatat beserta nama Anda. Pertanyaan “kenapa dia boleh” datang berbulan-bulan kemudian, dan catatan ini satu-satunya yang menjawabnya. | Alasan ini tercatat beserta nama Anda. | Alasan "kenapa" dibuang. |
| src/app/hrd/lamaran/LamaranList.tsx:6028 (PanelWa ujian, sesudah terbit) | Tautan ini **tidak bisa ditampilkan lagi** setelah panel ditutup — yang tersimpan hanya sidiknya. Kalau hilang, terbitkan yang baru. | Link ini **tidak ditampilkan lagi** setelah panel ditutup. Kalau hilang, buat link baru. | [P6-dicek] "hanya sidiknya" tidak tepat: `tokenId` tersimpan dan link bisa disusun ulang (`rebuildScreeningLink`), hanya tidak ada tombol untuk menampilkannya. Tampilan jadi abu (lihat Kotak). |
| src/app/hrd/lamaran/LamaranList.tsx:6099 (PeringatanMassalWa, dipakai jendela ujian massal & undangan interview massal) | **Pengiriman massal hanya lewat email.** WhatsApp tidak bisa diborong — tombol kirim terakhirnya ditekan orang, jadi “massal” di sana berarti membuka puluhan jendela sekaligus. Kalau ada satu-dua orang yang harus lewat WhatsApp, kirimkan lewat menu **Tindakan** di barisnya masing-masing. + Lewat email pengirimannya **tercatat** … Lewat WhatsApp tidak ada catatan sama sekali. | **Pengiriman massal hanya lewat email.** Untuk WhatsApp, kirim dari baris masing-masing. | Tampilan jadi satu baris abu (lihat Kotak). `<span>` kedua dibuang. |

##### Input lamaran (`TambahManual.tsx`, `ImporGlints.tsx`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/lamaran/TambahManual.tsx:429 | Untuk pelamar yang datanya tidak bisa ditarik otomatis. Hanya email yang wajib — sisanya boleh menyusul, kecuali kalau kandidatnya dimasukkan di tahap yang bukan awal. | Untuk pelamar yang datanya tidak bisa ditarik otomatis. Hanya email yang wajib, kecuali kalau kandidat masuk langsung di Lolos CV atau Psikotes. | [P6-dicek] "tahap yang bukan awal" kabur. `perluTanggal()` = Lolos CV & Psikotes, `perluLowongan()` = Psikotes (masuk-tahap.ts:84, :100). |
| src/app/hrd/lamaran/TambahManual.tsx:498 | petunjuk="link test dikirim ke alamat ini" | petunjuk="link tes dikirim ke alamat ini" | Pola test/tes dari ringkasan. Tidak dicek uji. |
| src/app/hrd/lamaran/TambahManual.tsx:552 | 'kosongkan kalau tidak tahu — dipakai hari ini' | 'kosongkan kalau tidak tahu (diisi hari ini)' | |
| src/app/hrd/lamaran/TambahManual.tsx:709 | Tesnya dibaca dari posisi yang dipilih di atas, tidak dicentang satu per satu — sama seperti tombol “Kirim link tes” di tab Lolos CV. | Tesnya mengikuti paket posisi di atas, sama seperti tombol “Kirim link psikotes” di tab Psikotes. | [P6-dicek] tombolnya "Kirim link psikotes" di tab Psikotes sejak 20 Okt (LamaranList.tsx:1660, `TINDAKAN_TAB.PSIKOTES`). |
| src/app/hrd/lamaran/TambahManual.tsx:768 | Lewat WhatsApp, **aplikasi tidak mengirim apa pun** — linknya muncul di layar dan Anda yang menekan kirim. Tidak ada catatan terkirim/gagal, jadi kalau pesannya tidak sampai, tidak ada satu pun daftar yang menyebutkannya. | Lewat WhatsApp, Anda sendiri yang menekan kirim. Tidak ada catatan terkirim atau gagal. | Tampilan jadi teks abu (lihat Kotak). |
| src/app/hrd/lamaran/TambahManual.tsx:814 | 'Inilah yang benar-benar dikirim aplikasi. Silakan disunting seperlunya sebelum menekan Simpan.' | 'Teks ini yang dikirim aplikasi. Sunting dulu kalau perlu.' | |
| src/app/hrd/lamaran/TambahManual.tsx:861 | Tulisan {PENANDA_LINK} diganti tautan tes yang sebenarnya saat dikirim — **jangan dihapus**. Nama, posisi, daftar tes, dan tanggal berlakunya sudah terisi dari isian di atas; kalau salah satunya diubah, naskah ini ikut menyesuaikan selama Anda belum menyuntingnya. | Tulisan {PENANDA_LINK} diganti link tes saat dikirim, jadi **jangan dihapus**. Nama dan posisi terisi dari isian di atas dan ikut berubah selama naskah belum Anda sunting. | [P6-dicek] naskah tidak menyebut daftar tes maupun tanggal berlaku (`naskahTesWa()`, whatsapp.ts:197, tenggat ditulis tetap "24 jam"). `<code>` pembungkus PENANDA_LINK tetap. |
| src/app/hrd/lamaran/TambahManual.tsx:1016 | Tombol **Buka WhatsApp** muncul di layar berikutnya, setelah linknya terbit. Di sini tautannya memang belum ada — itulah yang diwakili tulisan `{{link}}` pada naskah di atas. | Tombol **Buka WhatsApp** muncul di layar berikutnya, setelah linknya dibuat. | Kalimat penjelas `{{link}}` sudah ada di keterangan naskah (baris 861). |
| src/app/hrd/lamaran/TambahManual.tsx:1200 | {hasil.link ? 'Selesai — catat pelamar berikutnya' : 'Catat pelamar berikutnya'} | 'Catat pelamar berikutnya' | Kedua cabang sama, jadi percabangannya bisa dibuang. |
| src/app/hrd/lamaran/ImporGlints.tsx:34 | petunjuk: 'tanpa ini link test tidak bisa dikirim' | petunjuk: 'tanpa ini link tes tidak bisa dikirim' | Pola test/tes, tidak ada di daftar ringkasan tetapi sama jenisnya. |
| src/app/hrd/lamaran/ImporGlints.tsx:39 | petunjuk: 'kalau ada — mencegah data ganda lebih akurat' | petunjuk: 'kalau ada, data ganda lebih mudah dicegah' | |

##### Ubah data lamaran (`SuntingLamaran.tsx`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/lamaran/SuntingLamaran.tsx:140 | 'Data lamaran tersimpan. Lowongannya berubah, tapi paket TESNYA belum — ia dibekukan saat link dibuat. Tekan “Sesuaikan tes” pada baris orangnya di tab Psikotes — itu menerbitkan link baru yang harus dikirim ke kandidat.' | 'Data lamaran tersimpan. Lowongannya berubah, tapi paket tesnya masih yang lama. Tekan “Sesuaikan tes” di baris orangnya di tab Psikotes, lalu kirim link barunya.' | Jendela Sesuaikan tes sendiri sudah menyebut bahwa link lama mati. |
| src/app/hrd/lamaran/SuntingLamaran.tsx:263 | Lamaran ini tercatat berasal dari **{lamaran.source}**, yang ditetapkan aplikasi sendiri dan tidak ada di daftar pilihan. Menyimpan formulir ini akan menggantinya dengan pilihan di kotak “Dari mana pelamarnya datang”. | Sumber lamaran ini, **{LABEL_SUMBER[lamaran.source]}**, tidak ada di pilihan. Kalau disimpan, sumbernya diganti pilihan di atas. | [P6-dicek] yang sampai ke sini hanya `MANUAL` (EMAIL disaring `dariEmail`, baris 114), dan MANUAL dulu diketik HRD, bukan "ditetapkan aplikasi". Perlu impor `LABEL_SUMBER` dari `@/lib/sumber-lamaran` (tampil "Diketik manual (lama)"). Tampilan jadi abu. |
| src/app/hrd/lamaran/SuntingLamaran.tsx:279 | Orang ini sudah punya sesi tes. Alamat barunya akan dipakai untuk surat **berikutnya**; undangan yang terlanjur berangkat ke alamat lama tidak bisa ditarik kembali. Kalau linknya perlu dikirim ulang, pakai tombol **Lihat link tes** di tab Psikotes — bukan menerbitkan link baru. | Undangan yang sudah terkirim ke alamat lama tidak bisa ditarik. Untuk mengirim ulang ke alamat baru, pakai **Kirim ulang undangan** di tab Psikotes. | [P6-dicek] "Lihat link tes" hanya menampilkan link. "Kirim ulang undangan" (KIRIM_ULANG_UNDANGAN) mengirim link yang sama ke alamat terkini. SUNTING ikut membetulkan `invitedEmail` (lamaran route:1024). |

##### Kandidat (`src/app/hrd/page.tsx`, `KandidatTable.tsx`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/page.tsx:284 | `` Hari libur ${ringkasan.tahunTanpaLibur.join(', ')} belum dicatat — dihitung akhir pekan saja.`` | `` Libur ${ringkasan.tahunTanpaLibur.join(', ')} belum dicatat, jadi hanya akhir pekan yang libur.`` | Panjang sama (±1 huruf). |
| src/app/hrd/KandidatTable.tsx:112 | 'Link test dibuat' | 'Link tes dibuat' | test/tes |
| src/app/hrd/KandidatTable.tsx:124 | 'Terakhir membuka halaman test' | 'Terakhir membuka halaman tes' | test/tes |
| src/app/hrd/KandidatTable.tsx:195 | Belum ada sesi test. Link test dibuat di halaman Progress rekrutmen, tab &ldquo;Lolos CV&rdquo;. | Belum ada link tes. Link tes dikirim dari Progress rekrutmen, tab &ldquo;Psikotes&rdquo;. | [P6-dicek] KIRIM_TES hanya di `TINDAKAN_TAB.PSIKOTES` (LamaranList.tsx:572). |
| src/app/hrd/KandidatTable.tsx:301 | Kemajuan test | Kemajuan tes | test/tes |
| src/app/hrd/KandidatTable.tsx:315 | {terpilih.selesai}/{terpilih.total} test | {terpilih.selesai}/{terpilih.total} tes | test/tes |
| src/app/hrd/KandidatTable.tsx:338 | Tidak ada test di sesi ini. | Tidak ada tes di sesi ini. | test/tes |
| src/app/hrd/KandidatTable.tsx:344 | Ada skor yang belum jadi — perhitungannya gagal atau masih menunggu. Menghitung ulangnya dikerjakan dari halaman Progress rekrutmen. | Ada skor yang belum jadi: perhitungannya gagal atau masih menunggu. Admin bisa menghitung ulang dari halaman hasil tesnya. | [P6-dicek] tombol Hitung ulang hanya di halaman hasil `/hrd/results/[id]`, admin saja (`ReviewActions.tsx:116`, `bolehHitungUlang`). Tidak ada di Progress rekrutmen. Awalan "Ada skor yang belum jadi" dicek uji/screenshot/foto-umum.ts:115, dipertahankan. |

##### Surat belum terkirim (`src/app/hrd/surat/**`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/surat/page.tsx:63 | keterangan="Setiap surat yang gagal terkirim tetap tercatat di sini sampai dibereskan. Baris hilang dari daftar hanya kalau pengirimannya akhirnya berhasil." | keterangan="Surat yang gagal terkirim tercatat di sini sampai berhasil dikirim ulang." | |
| src/app/hrd/surat/page.tsx:83 | **Yang tidak bisa dilihat daftar ini:** “terkirim” berarti suratnya diterima server email tujuan — bukan berarti sudah dibaca orangnya. Alamat yang salah ketik tapi domainnya benar tetap diterima, lalu pantulannya masuk ke kotak surat Infarm tanpa diketahui aplikasi. Kalau kandidat tidak juga menjawab, periksa lagi ejaan alamatnya lewat **Rincian → Ubah data**, lalu tekan **Kirim ulang undangan** di tab Psikotes. | “Terkirim” berarti diterima server email, belum tentu sampai. Kalau kandidat diam, periksa ejaan alamatnya lewat **Rincian → Ubah data**. | Tampilan jadi teks abu tanpa kotak (lihat Kotak). Langkah "Kirim ulang undangan" sudah ada di jendela Ubah data (SuntingLamaran:279). |
| src/app/hrd/surat/page.tsx:93 | **Pengaturan pengiriman email belum diisi.** Semua pengiriman ulang akan gagal sampai `SMTP_*` dilengkapi. Periksa dengan `npm run cek:mail`. | **Pengaturan pengiriman email belum diisi.** Kirim ulang akan selalu gagal sampai pengembang mengisi pengaturan SMTP. | Perintah terminal dibuang (bukan untuk HRD). |
| src/app/hrd/surat/page.tsx:106 | Tidak ada pengiriman yang ditolak server email. Sampai atau tidaknya ke orangnya tidak bisa dipastikan dari sini. | Tidak ada surat yang ditolak server email. | Kalimat kedua sudah dikatakan baris di atas daftar (page.tsx:83). |
| src/app/hrd/surat/SuratList.tsx:186 | Mengirim ulang undangan tes berarti **menerbitkan link baru**. Link lama langsung tidak berlaku. Aman untuk surat yang gagal — kandidat memang belum pernah memegangnya — tapi jangan ditekan kalau ternyata dia sudah menerimanya lewat jalan lain. | Kirim ulang membuat **link baru**, dan link lama langsung mati. Jangan tekan kalau kandidat sudah menerima linknya lewat jalan lain. | Dicek: `reissueSessionLink()` di pengiriman.ts:251. |
| src/app/hrd/surat/SuratList.tsx:205 | Link baru sudah terbit tapi suratnya tetap gagal. Salin sekarang — link ini tidak akan ditampilkan lagi: | Link baru sudah dibuat, tapi suratnya tetap gagal. Salin dan kirim sendiri: | [P6-dicek] link tes bisa ditampilkan lagi lewat "Lihat link tes" (`LIHAT_LINK` → `rebuildCandidateLink`). Barisnya di Progress rekrutmen juga berlencana "Link baru belum dikirim" dengan tombol "Kirim link baru" (relink mengisi `linkBaruSejak`, sessions.ts:530). |

##### Masuk & Pengguna (`login/**`, `pengguna/**`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/login/FormMasuk.tsx:66 | Masuk untuk melihat hasil test kandidat. | Masuk ke dashboard rekrutmen. | [P6-dicek] dashboard dipakai untuk seluruh proses, bukan hanya hasil tes. |
| src/app/hrd/login/FormMasuk.tsx:88, :102, :129 | Sandi · 'Tampilkan sandi' · Lupa sandi? Hubungi administrator untuk mengatur ulang. | (tidak diubah) | Label "Sandi" dicek `getByLabel('Sandi', { exact: true })` di uji/audit/aria-terpilih.ts:18, uji/audit/hydration-waktu.ts:33, uji/e2e/alur-lengkap.ts:301 & :454, uji/e2e/alur-psikotes.ts:77, uji/e2e/cek-tinjau.ts:32. Mengganti ke "Password" harus bersama ujinya. Kalau ingin seragam tanpa menyentuh uji, arahnya sebaliknya: Akun saya & Pengguna ikut "sandi" (keputusan pemilik). |
| src/app/hrd/pengguna/page.tsx:16 | keterangan="Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun — mereka memakai link undangan, jadi tidak akan pernah muncul di daftar ini." | keterangan="Akun yang bisa masuk ke dashboard HRD. Kandidat tidak punya akun." | |
| src/app/hrd/pengguna/UserManager.tsx:259 | **{tanyaNonaktif.name}** langsung terputus dan tidak bisa masuk lagi. Kalau dia sedang mengisi sesuatu sekarang, simpanannya berikutnya akan ditolak. | **{tanyaNonaktif.name}** langsung keluar dan tidak bisa masuk lagi. Yang sedang dia isi tidak akan tersimpan. | Dicek: `requireHrd()`/`getApiHrdUser()` membaca status dari database, jadi permintaan berikutnya ditolak. |

#### Kotak

Kotak galat dan kabar sesudah aksi didaftar tetapi tidak dihitung ke batas satu kotak. Setelah usulan diterapkan, setiap jendela/panel paling banyak punya satu kotak berwarna yang tampil dalam keadaan biasa.

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/lamaran/page.tsx:1250 (Progress rekrutmen, penanda kepala) | pil amber "Surat penolakan menyala · Menandai tidak lolos akan mengirimkan email ke pelamar" | TIDAK URGEN | Teks abu kecil tanpa latar amber di baris tombol: "**Surat penolakan menyala** · Pilihan Email di Tidak lolos langsung mengirim surat". Jendela Tidak lolos sendiri sudah menanyakan Email / WhatsApp / Tidak dikabari. |
| src/app/hrd/lamaran/page.tsx:1259 (Progress rekrutmen, SMTP belum diatur) | amber, judul + 3 kalimat + nama env | URGEN | Tetap kotak, 2 kalimat: "Email tidak akan terkirim, tapi link tes tetap bisa disalin lewat “Lihat link tes”. Minta pengembang mengisi pengaturan SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`)." Judul tetap (terkunci). |
| src/app/hrd/lamaran/page.tsx:1271 (Progress rekrutmen, mailbox belum diisi) | amber, judul + 2 kalimat + nama env | TIDAK URGEN | Teks abu satu baris di bawah judul halaman: "**Pengaturan mailbox belum diisi**, jadi email lamaran belum bisa ditarik." Judul terkunci (foto-progress.ts), dipertahankan. Kalau SMTP juga mati, kotak SMTP jadi satu-satunya kotak. |
| src/app/hrd/lamaran/page.tsx:1282 (Progress rekrutmen) | rose "Penarikan terakhir gagal: {lastError}" | galat (tetap) | Tetap. Tidak dihitung. |
| src/app/hrd/lamaran/page.tsx:1153 (pop-up Cara kerja) | "Aturan penarikan email": ±5 kalimat, ±90 kata | TIDAK URGEN | Sudah di pop-up ⓘ, jadi tetap di sana. Pangkas alasannya (draf baris 1192 di atas). |
| src/app/hrd/lamaran/page.tsx:1332 (Progress rekrutmen, kaki halaman) | teks abu 3 kalimat soal lampiran | TIDAK URGEN | Satu baris abu: "Lampiran tidak disimpan di aplikasi. CV dibuka langsung dari mailbox, jadi **jangan hapus email lamaran di webmail**." |
| src/app/hrd/lamaran/LamaranList.tsx:2714 (Progress rekrutmen, selisih hitungan) | rose, kalimat tebal + 2 kalimat | galat (tetap) | Hanya muncul kalau data tidak cocok. Teksnya rendah P4 (di luar cakupan). |
| src/app/hrd/lamaran/LamaranList.tsx:2726 (Progress rekrutmen, sesi tanpa lamaran) | kartu putih, 2 kalimat | TIDAK URGEN | Bukan kotak berwarna. Pakai draf baris 2728 (lebih pendek). |
| src/app/hrd/lamaran/LamaranList.tsx:2940 (Progress rekrutmen) | rose {error} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:2945 (Progress rekrutmen, pengiriman terputus) | amber: judul tebal + "Menurut server — bukan menurut peramban ini:" + 2 daftar + tombol | URGEN | Tetap kotak (ada yang belum terkirim dan tombol "Kirim ke yang belum"). Ganti "Menurut server — bukan menurut peramban ini:" jadi "Menurut catatan server:". Satu-satunya kotak amber halaman dalam keadaan produksi biasa. |
| src/app/hrd/lamaran/LamaranList.tsx:2993 (Progress rekrutmen) | hijau {notice} | kabar (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:4510 (jendela Rincian lamaran) | teks rose "Isi email gagal dimuat. …" | galat (tetap) | Tidak ada kotak berwarna lain di jendela ini. |
| src/app/hrd/lamaran/SuntingLamaran.tsx:262 (jendela Ubah data lamaran, sumber lama) | amber, 2 kalimat soal sumber `MANUAL` | TIDAK URGEN | Teks abu di bawah kotak sumber: "Sumber lamaran ini, **{LABEL_SUMBER[lamaran.source]}**, tidak ada di pilihan. Kalau disimpan, sumbernya diganti pilihan di atas." |
| src/app/hrd/lamaran/SuntingLamaran.tsx:278 (jendela Ubah data lamaran, email berubah) | amber, 3 kalimat | URGEN | Tetap kotak, 2 kalimat: "Undangan yang sudah terkirim ke alamat lama tidak bisa ditarik. Untuk mengirim ulang ke alamat baru, pakai **Kirim ulang undangan** di tab Psikotes." Jadi satu-satunya kotak di jendela ini. |
| src/app/hrd/lamaran/SuntingLamaran.tsx:287 (jendela Ubah data lamaran) | amber, daftar isian yang belum sah | galat (tetap) | Muncul hanya saat isian salah. Tidak dihitung. |
| src/app/hrd/lamaran/SuntingLamaran.tsx:295 (jendela Ubah data lamaran) | rose {error} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:4576, :4628, :4712 (jendela Tinjau jawaban, Tinjau hasil, Atur jadwal) | rose {…Error} saat isi gagal dimuat | galat (tetap) | Isi jendelanya di `_ui/` (agen lain). |
| src/app/hrd/lamaran/LamaranList.tsx:4853 (jendela "Buat link baru?") | teks amber 4 kalimat, tanpa latar | URGEN | Tetap teks amber, 2 kalimat: "Link yang sekarang **langsung mati**, tapi jawaban yang sudah masuk tetap tersimpan. Sesudah ini, kirim link barunya lewat jendela kirim yang terbuka." |
| src/app/hrd/lamaran/LamaranList.tsx:5164 (jendela Lihat link tes) | amber {linkError} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:5223 (jendela Buka kembali sesi) | rose {bukaError} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:5248 (jendela Buka kembali sesi, tidak bisa dibuka) | amber {bukaKeadaan.pesan} dari server | URGEN | Tetap kotak. Isinya dari `src/lib/sesi-buka.ts` (Area F). Kalimat "buatkan sesi baru" di sana tidak bisa dikerjakan dari layar (lihat baris 5264). Formulir di bawahnya tersembunyi, jadi tetap satu kotak. |
| src/app/hrd/lamaran/LamaranList.tsx:5263 (jendela Buka kembali sesi, "Tetap tertutup") | kotak putih bergaris, 4 kalimat ±60 kata | TIDAK URGEN | Teks biasa satu baris: "**Tetap tertutup:** {…} (sudah dikerjakan atau waktunya habis). Tes ini tidak bisa dibuka lagi." |
| src/app/hrd/lamaran/LamaranList.tsx:5314 (jendela Buka kembali sesi, keterangan alasan) | 2 kalimat soal "kenapa dia boleh" | TIDAK URGEN | Satu baris abu: "Alasan ini tercatat beserta nama Anda." |
| src/app/hrd/lamaran/LamaranList.tsx:5387 (jendela Kirim tautan ujian massal) | kotak abu 2 kalimat | TIDAK URGEN | Teks abu tanpa kotak: "Soal ujian mengikuti lowongan masing-masing. Yang lowongannya belum punya ujian gagal dan disebut namanya." |
| src/app/hrd/lamaran/LamaranList.tsx:5393, :5476 (jendela Kirim tautan ujian massal & Kirim undangan interview massal, `PeringatanMassalWa`) | amber, 3 kalimat + 2 kalimat kecil | TIDAK URGEN | Satu baris abu: "**Pengiriman massal hanya lewat email.** Untuk WhatsApp, kirim dari baris masing-masing." Kedua jendela jadi tanpa kotak berwarna. |
| src/app/hrd/lamaran/LamaranList.tsx:5461 (jendela Kirim undangan interview massal) | kotak abu 3 kalimat | TIDAK URGEN | Teks abu: "Yang dikirim jadwal yang sudah tersimpan, beserta link formulir data diri. Kandidat yang belum dijadwalkan gagal dan disebut namanya." Baris abu di bawahnya (5471, perubahan jadwal) tetap. |
| src/app/hrd/lamaran/LamaranList.tsx:5531 (jendela Kirim form screening massal) | kotak abu 2 kalimat + teks 3 kalimat | TIDAK PERLU | Jendela ini tidak bisa dibuka: `KIRIM_FORM` tidak ada di `MASSAL_TAB` mana pun (LamaranList.tsx:671–681). Usul hapus jendelanya (ubahan kode, perlu izin). Teksnya tidak dibuatkan draf. |
| src/app/hrd/lamaran/LamaranList.tsx:5775 (PanelWa tautan ujian, wadah) | wadah panel hijau muda | — | Wadah panelnya sendiri, bukan kotak di dalam panel. Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:5804 (PanelWa, nomor tidak terbaca) | teks abu 2 kalimat ("Nomornya **tidak ditebak**: menebak berarti …") | TIDAK PERLU | Hapus kalimat kedua. Sisa: "Link tetap bisa dibuat, lalu salin dan kirim sendiri." (alasan nomornya sudah tampil di atasnya). |
| src/app/hrd/lamaran/LamaranList.tsx:5815 (PanelWa, sudah pernah dikirimi) | amber, 2 kalimat | URGEN | Tetap kotak (membuat yang baru mematikan link lama dan isian kandidat): "Pelamar ini **sudah pernah** dikirimi link ujian. Membuat link baru **mematikan link lama**, dan isian yang sedang dia ketik hilang." |
| src/app/hrd/lamaran/LamaranList.tsx:5837 (PanelWa, link kedaluwarsa) | kotak bergaris hijau: judul + 2 kalimat + tombol + 1 kalimat | TIDAK URGEN | Garis netral (zinc). Judul "Link lamanya cuma kedaluwarsa, bisa dihidupkan lagi", satu kalimat abu "Link yang dipegang kandidat berlaku lagi tanpa pesan baru, dan isiannya tetap ada." Kalimat penutup (5862) dipendekkan: "Buat link baru hanya kalau soal ujiannya berubah." |
| src/app/hrd/lamaran/LamaranList.tsx:5961, :5966 (PanelWa, hasil terbit) | hijau "sudah dikirim lewat email" / amber "emailnya tidak terkirim" | kabar / galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/LamaranList.tsx:6027 (PanelWa, link tidak ditampilkan lagi) | teks amber 2 kalimat | TIDAK URGEN | Teks abu: "Link ini **tidak ditampilkan lagi** setelah panel ditutup. Kalau hilang, buat link baru." |
| src/app/hrd/lamaran/LamaranList.tsx:6052 (PanelWa, nomor tidak bisa untuk WhatsApp) | amber, 3 kalimat | TIDAK URGEN | Teks abu 2 kalimat: "Nomor ini tidak bisa dipakai untuk WhatsApp ({nomor.alasan}). Kirim lewat email dengan **“Kirim tautan ujian…”** di bilah massal." Dengan begitu panel sesudah terbit hanya punya kotak kabar. |
| src/app/hrd/lamaran/TambahManual.tsx:433 (Input lamaran → Ketik manual) | rose {error} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/TambahManual.tsx:726, :732 (Ketik manual, paket tes) | teks amber "belum punya paket tes" / teks rose "Sedang dimatikan" | URGEN (teks, bukan kotak) | Tetap teks berwarna di dalam kotak putih "Tes yang akan dikirim" karena menahan Simpan. Teksnya rendah P4 (di luar cakupan). |
| src/app/hrd/lamaran/TambahManual.tsx:767 (Ketik manual, lewat WhatsApp) | amber, 2 kalimat | TIDAK URGEN | Teks abu: "Lewat WhatsApp, Anda sendiri yang menekan kirim. Tidak ada catatan terkirim atau gagal." Pilihan dropdown-nya sudah berbunyi "WhatsApp — dikirim HRD sendiri". |
| src/app/hrd/lamaran/TambahManual.tsx:867 (Ketik manual, peringatan naskah) | amber per peringatan `periksaNaskahPsikotes` | URGEN | Tetap kotak (muncul hanya kalau kalimat "mohon tidak diteruskan"/"24 jam" hilang). Teks dari `src/lib/template-kiriman.ts` (bukan berkas area ini). |
| src/app/hrd/lamaran/TambahManual.tsx:883 (Ketik manual, data ganda) | amber: pesan server + daftar + tombol + 1 kalimat | URGEN | Tetap kotak. Muncul sesudah Simpan ditolak (409), jadi setara galat. Kalau peringatan naskah juga tampil, keduanya tetap: yang satu menahan pengiriman, yang lain menunggu keputusan. Kalimat 923 rendah P4 (di luar cakupan). |
| src/app/hrd/lamaran/TambahManual.tsx:1105 (Ketik manual, layar sesudah simpan) | hijau / amber (kalau ada langkah gagal) | kabar (tetap) | Kotak utama layar ini. |
| src/app/hrd/lamaran/TambahManual.tsx:1179 (Ketik manual, layar sesudah simpan, nomor) | amber "Nomornya tidak bisa dipakai: … Salin linknya dan kirim lewat jalur lain." | TIDAK URGEN | Teks amber tanpa latar dan garis, supaya hanya kotak kabar di atasnya yang berwarna. Teks tetap. |
| src/app/hrd/lamaran/InputLamaran.tsx:245 (Input lamaran → Tarik email) | amber `KELAS_PERINGATAN`, 3 kalimat + nama env | TIDAK URGEN | Teks abu satu baris (tombolnya sudah mati): "Mailbox belum diatur, jadi email belum bisa ditarik. Pakai Ketik manual atau CSV Glints." |
| src/app/hrd/lamaran/InputLamaran.tsx:286 (Input lamaran → Tarik email) | teks rose {error} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/ImporGlints.tsx:188 (Input lamaran → CSV Glints) | teks amber 2 kalimat soal paket Glints | TIDAK URGEN | Teks abu: "Ekspor CSV hanya ada di paket Glints tertentu. Kalau menunya tidak ada, pakai **Ketik manual**." |
| src/app/hrd/lamaran/ImporGlints.tsx:195 (CSV Glints, hasil impor) | hijau + ringkasan amber baris ditolak | kabar (tetap) | Tidak dihitung. |
| src/app/hrd/lamaran/ImporGlints.tsx:223 (CSV Glints) | rose {error} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/KandidatTable.tsx:343 (Kandidat, panel rincian) | amber, 2 kalimat | TIDAK URGEN | Teks abu satu baris (draf baris 344). Penunjuk `getByText(/Ada skor yang belum jadi/)` tetap kena karena awalannya sama. |
| src/app/hrd/surat/page.tsx:83 (Surat belum terkirim) | kotak abu 4 kalimat ±65 kata | TIDAK URGEN | Teks abu tanpa kotak, 2 kalimat (draf baris 83). |
| src/app/hrd/surat/page.tsx:93 (Surat belum terkirim, SMTP) | amber, judul + 2 kalimat + perintah terminal | URGEN | Tetap kotak (semua tombol Kirim ulang akan gagal), teks dari draf baris 93. Satu-satunya kotak halaman. |
| src/app/hrd/surat/SuratList.tsx:120 (Surat belum terkirim) | rose {error} | galat (tetap) | Tidak dihitung. |
| src/app/hrd/surat/SuratList.tsx:183 (kartu surat undangan tes) | amber, 4 kalimat | URGEN | Tetap kotak, 2 kalimat (draf baris 186). Satu per kartu. |
| src/app/hrd/surat/SuratList.tsx:194 (kartu surat, hasil kirim ulang) | hijau / amber + kode link | kabar (tetap) | Menggantikan kotak amber di atas sesudah ditekan, jadi tetap satu per kartu. |
| src/app/hrd/pengguna/UserManager.tsx:65, :70 (Pengguna) | rose error / hijau notice | galat / kabar (tetap) | Tidak dihitung. |
| src/app/hrd/login/FormMasuk.tsx:112 (Masuk) | rose {error} | galat (tetap) | Teksnya terkunci (uji/e2e/alur-lengkap.ts). |
| src/app/hrd/akun/PasswordForm.tsx:98, :103 (Akun saya) | rose error / hijau kabar | galat / kabar (tetap) | Tidak dihitung. |
| src/app/hrd/layout.tsx:162 (bilah atas) | pil amber "STAGING" | — | Lencana lingkungan, bukan kotak keterangan. Tidak diubah. |

## Area D · jendela-jendela HRD

> Teks: 101 baris (95 dari COPY_AUDIT + 6 tambahan) · Kotak: 39 (URGEN 22, TIDAK URGEN 15, TIDAK PERLU 2) · [P6-dicek]: 10
>
> Catatan umum:
>
> - Cakupan: semua baris **sedang** Area D, ditambah baris rendah ber-P5/P6/P10 (JendelaKirim:659, TinjauHasilTes:614, TinjauHasilTes:831, JawabanBelbin:25). Kalimat "±8 temuan rendah lain" di akhir Area D hanya pola P4, jadi tidak dibuatkan baris.
>
> - Subbagian "Tambahan" di bawah berisi teks yang **tidak ada** di COPY_AUDIT tapi ketahuan salah saat pemeriksaan kotak (semuanya [P6-dicek]).
>
> - Tidak ada teks terkunci yang tersentuh. Dicek ke `scripts/` dan `uji/`: tidak satu pun teks di tabel ini dicek uji. `uji/screenshot/foto-progress.ts:373` hanya menyebut judul "Kirim hasil ke user departemen pengguna" di keterangan foto (bukan pemeriksaan); ikut disesuaikan kalau TinjauHasilTes:831 diterima.
>
> - Temuan kode (bukan teks, di luar batch ini): beberapa `fetch` tidak punya `.catch`, jadi kalau koneksi putus tombolnya macet di "Menyimpan…/Mengirim…" tanpa pesan apa pun: `TinjauHasilTes.tsx` `putuskan()`, `TinjauJawaban.tsx` `tinjau()`, `KirimHasilUser.tsx` muat & `kirim()`, `KirimHasilMassal.tsx` muat & `kirim()`. `JendelaKeluar.tsx:138` tidak memeriksa `r.ok`, jadi 401/500 saat memuat template terbaca sebagai "tidak ada lowongan" tanpa pesan.

#### Teks

##### Jendela kirim (prescreening, link psikotes) & antrean WhatsApp — JendelaKirim.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JendelaKirim.tsx:572 | `Belum disiapkan — pengiriman dihentikan sebelum kandidat ini. Kirim lagi dari barisnya.` | `Belum disiapkan karena pengiriman dihentikan. Kirim lagi dari barisnya.` | P4 |
| src/app/hrd/_ui/JendelaKirim.tsx:631 | `Tautannya sudah terbit tetapi gagal masuk antrean — kirim lewat "Lihat link tes" di barisnya.` | `jenis === 'PSIKOTES' ? 'Link sudah dibuat, tapi gagal masuk antrean. Kirim lewat “Lihat link tes” di barisnya.' : 'Gagal masuk antrean. Kirim lagi dari barisnya.'` | [P6-dicek] cabang ini juga dilalui PRESCREENING (link /s/) dan PRESCREENING_WA (tanpa link sama sekali, `catatDisiapkanWa()` di kiriman/route.ts:577), sedangkan tombol "Lihat link tes" hanya untuk sesi tes (LamaranList.tsx:1416). Butuh ubahan kode kecil: cabang per `jenis`. |
| src/app/hrd/_ui/JendelaKirim.tsx:770 | `Versi pesan dibagi otomatis secara bergiliran mulai dari versi acak — pesan berurutan tidak pernah berbunyi sama. Ganti per kandidat kalau perlu.` | `Versi pesan dibagi bergiliran. Ganti per kandidat kalau perlu.` | P4, P5. Alasan "tidak pernah sama" dibuang. Sama persis dengan JendelaKeluar.tsx:422. |
| src/app/hrd/_ui/JendelaKeluar.tsx:422 | `Versi pesan dibagi otomatis secara bergiliran mulai dari versi acak — ganti per kandidat kalau perlu.` | `Versi pesan dibagi bergiliran. Ganti per kandidat kalau perlu.` | P4. Disamakan dengan JendelaKirim.tsx:770. |
| src/app/hrd/_ui/JendelaKirim.tsx:822 | ` · dimatikan — link tidak bisa terbit` | ` · dimatikan, link tidak bisa dibuat` | P4. Dicek: `createTestSession()` menolak tes yang tidak aktif. |
| src/app/hrd/_ui/JendelaKirim.tsx:865 | `Mode WhatsApp: yang dicatat hanya jam dibuka &amp; judul template — teks pesan dan jawaban kandidat tidak disimpan.` | `Teks pesan dan jawaban kandidat tidak disimpan.` | P4. "Yang dicatat hanya jam WA dibuka & judul template" sudah ada di kaki jendela yang sama (:665). |
| src/app/hrd/_ui/JendelaKirim.tsx:870 | `Link baru memakai masa berlaku sesinya — tidak ada yang diterbitkan ulang di sini.` | `Link baru berlaku sampai tanggal yang sama dengan link lama.` | P4, P9. Dicek: `sesuaikanTesDenganLowongan()` dan `reissueSessionLink()` (sessions.ts) tidak mengubah `expiresAt`. |
| src/app/hrd/_ui/JendelaKirim.tsx:875 | `Link sebenarnya berlaku` (label) | `Masa berlaku link` | P10. Bedanya dengan "24 jam" di pesan dijelaskan baris :914. |
| src/app/hrd/_ui/JendelaKirim.tsx:914 | `Pesan bawaannya menyebut “24 jam” — sengaja lebih pendek dari masa berlaku, supaya kandidat tidak mengulur.` | `Pesan bawaan menyebut “24 jam”. Itu sengaja lebih pendek dari masa berlaku link.` | P4. Alasan "supaya tidak mengulur" dibuang. "Sengaja" dipertahankan supaya HRD tidak mengubah angka hari jadi 1. |
| src/app/hrd/_ui/JendelaKirim.tsx:659 | `` `… · ${lamaranIds.length === 1 ? 'dibuka dari tombol di baris' : 'dibuka dari centang'}` `` | `` `${data.kandidat.length} kandidat · ${lowonganDipakai.length} lowongan` `` | rendah, P6. Asal jendela tidak berguna bagi pembaca. |
| src/app/hrd/_ui/JendelaKirim.tsx:1060 | `belum ada template — contoh awal` | `belum ada template (contoh awal)` | P4 |
| src/app/hrd/_ui/JendelaKirim.tsx:1153 | `Pratinjau untuk {nama}{ (kandidat pertama)} — begini pesan yang dibuka di WhatsApp.` | `Pratinjau untuk <strong>{contoh.nama}</strong>{jumlahPer(l.positionId) > 1 ? ' (kandidat pertama)' : ''}.` | P4. "Begini pesan yang dibuka" sudah jelas dari gelembung pesan di bawahnya. |
| src/app/hrd/_ui/JendelaKirim.tsx:1197 | `Baris {{link}} wajib ada. Kalimat bertanda “disarankan” boleh diubah — yang membuangnya diberi peringatan. Nama asli tes dan lama berlaku dalam hari selalu ditolak.` | `Baris {'{{link}}'} wajib ada. Nama asli tes dan masa berlaku dalam hari ditolak. Kalimat “disarankan” boleh diubah.` | P4, P10. Dicek ke `periksaTemplateKiriman()`: lama dalam hari/minggu/bulan ditolak, kalimat disarankan hanya diperingatkan. Peringatannya muncul sendiri, jadi tidak perlu dijanjikan. |
| src/app/hrd/_ui/JendelaKirim.tsx:1203 | `Penanda diisi per kandidat saat dikirim: {{nama}}, {{posisi}}, {{pertanyaan}} (opsional — soal dari pustaka prescreening lowongan; soal juga boleh ditulis langsung di pesan), dan {{sow}} (tautan SoW dari Rincian lowongan — tidak perlu diketik di pesan).` | `Penanda yang diisi per kandidat: {'{{nama}}'}, {'{{posisi}}'}, {'{{pertanyaan}}'} (soal dari pustaka, opsional), dan {'{{sow}}'} (link SoW dari Rincian lowongan).` | P4, P5 |
| src/app/hrd/_ui/JendelaKirim.tsx:1224 | `Template default tidak berubah. Teks pesannya tidak disimpan — yang tercatat hanya judul template.` | `Template tidak berubah. Yang tercatat hanya judul template, bukan teks pesannya.` | P4 |
| src/app/hrd/_ui/JendelaKirim.tsx:1241 | `Setiap versi yang disunting (bertanda •) disimpan ke versinya sendiri — sama dengan menyuntingnya di halaman Template pesan.` | `Versi bertanda • disimpan ke versinya sendiri di Template pesan.` | P4, P5 |
| src/app/hrd/_ui/JendelaKirim.tsx:1243 | `Pengiriman berikutnya untuk SEMUA lowongan memakai teks ini — sama dengan menyimpannya di halaman Template pesan.` | `Pengiriman berikutnya untuk semua lowongan memakai teks ini.` | P4. Huruf besar dibuang. |
| src/app/hrd/_ui/JendelaKirim.tsx:1463 | `Menutup jendela ini aman — antrean dibaca ulang dari server saat dibuka lagi.` (kaki antrean) | `Jendela ini aman ditutup. Antreannya bisa dilanjutkan nanti.` | P4, P9. Dicek: butir tersimpan sebagai DISIAPKAN_WA dan muncul lagi lewat bilah "Antrean WhatsApp … lanjutkan" (7 hari, per akun). |
| src/app/hrd/_ui/JendelaKirim.tsx:1478 | `“Siapkan pesan” memeriksa ulang keadaan kandidat lalu menyusun pesannya dengan link yang berlaku sekarang — bukan link baru, … Setiap link tes yang ditampilkan dicatat beserta nama Anda.` | `“Siapkan pesan” memeriksa ulang kandidat dan memakai link yang berlaku sekarang.` | P4, P5. Lihat juga tabel Kotak (keterangan panjang). Kandidat yang dilewati sudah disebut alasannya di barisnya sendiri. |

##### Tidak lolos, Mengundurkan diri, Cadangan, Pindahkan ke Lolos CV

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JendelaKeluar.tsx:490 | `title: 'Surat penolakan sedang dimatikan (MAIL_PENOLAKAN_AKTIF).'` | `title: 'Surat penolakan lewat email sedang dimatikan.'` | P9. Sama dengan kalimat di bawah saklar (:502). |
| src/app/hrd/_ui/JendelaKeluar.tsx:431 | `— yang gugur di Inbox tetap dipetakan ke lowongan` | `(supaya tercatat di lowongan mana)` | P4 |
| src/app/hrd/_ui/JendelaKeluar.tsx:436 | `Belum ada lowongan. Buka lowongannya dulu di Pengaturan lowongan — posisi wajib dipilih.` | `Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.` | P4. "Posisi wajib" sudah jelas dari tanda * di labelnya. Tampilannya diubah jadi teks merah di bawah label Posisi, lihat tabel Kotak. |
| src/app/hrd/_ui/PindahLolosCv.tsx:124 | `Belum ada lowongan. Buka lowongannya dulu di Pengaturan lowongan — posisi wajib dipilih.` | `Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.` | P4. Nama tombol dicek: LowonganManager.tsx:123. |
| src/app/hrd/_ui/JendelaKeluar.tsx:478 | `Disimpan di samping alasan — tidak dikirim ke kandidat.` | `Disimpan bersama alasan. Tidak dikirim ke kandidat.` | P4 |
| src/app/hrd/_ui/PilihAlasanTidakLolos.tsx:44 | `Hanya untuk HRD — tidak pernah masuk pesan ke kandidat.` | `Hanya untuk HRD. Tidak ikut ke pesan kandidat.` | P4, P10 |
| src/app/hrd/_ui/JendelaKeluar.tsx:618 | `Tautan yang masih hidup tidak dimatikan — bisa dibatalkan dari tab Mengundurkan diri.` | `Link yang masih berlaku tidak dimatikan. Bisa dibatalkan dari tab Mengundurkan diri.` | P4, P6. Dicek: aksi MUNDUR tidak menyentuh tautan, "Batalkan mengundurkan diri" ada di menu ⋯ tab itu. |
| src/app/hrd/_ui/JendelaKeluar.tsx:697 | `Tautan yang masih hidup tidak dimatikan — bisa dibatalkan dari tab Cadangan.` | `Link yang masih berlaku tidak dimatikan. Bisa dibatalkan dari tab Cadangan.` | P4, P6. Pola sama dengan :618. |
| src/app/hrd/_ui/JendelaKeluar.tsx:712 | `Kandidat ini ditahan dulu — tidak dilanjutkan sekarang, tapi tidak ditutup. Ia pindah ke tab Cadangan dan tidak menerima kabar apa pun.` | `Kandidat pindah ke tab <strong>Cadangan</strong> dan tidak dikabari apa pun.` | P4. "Ditahan, tidak ditutup" sudah jelas dari judul dan tombol "Jadikan cadangan". |
| src/app/hrd/_ui/PindahLolosCv.tsx:88 | `` `${n} kandidat · posisi dipetakan sekarang dan tidak ditanyakan lagi di tahap berikutnya` `` | `` `${kandidat.length} kandidat · posisi tidak ditanya lagi di tahap berikutnya` `` | P5 |
| src/app/hrd/_ui/PindahLolosCv.tsx:173 | `placeholder="Kosong — kirim lewat email"` | `placeholder="Boleh kosong"` | P4, [P6-dicek] untuk lowongan mode WhatsApp, nomor kosong berarti prescreening tidak bisa dikirim sama sekali: saluran Email dimatikan untuk `PRESCREENING_WA` (JendelaKirim.tsx:855) dan antrean menyuruh "Betulkan lewat Ubah data" (JendelaKirim.tsx:591). |
| src/app/hrd/_ui/PemilihLowonganKandidat.tsx:80 | `` `wajib dipilih — “${k.ketikanTakCocok}” tidak ada di daftar lowongan` `` | `` `wajib dipilih: “${k.ketikanTakCocok}” tidak ada di daftar lowongan` `` | P4. Uji `01-tidak-lolos.spec.ts` mencari "Posisi wajib dipilih" (pesan server), bukan lencana ini. Lencana tetangga "usulan dari subjek — sudah dicek" terkunci, tidak disentuh. |

##### Tinjau hasil psikotes — TinjauHasilTes.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/TinjauHasilTes.tsx:849 | `Keputusannya sudah tercatat (lihat kepala jendela). Menekan tombol lain akan menggantinya.` | `Keputusan sudah tercatat. Menekan tombol lain akan menggantinya.` | P10 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:164 | `Prescreening lewat WhatsApp — jawaban ada di WhatsApp, tidak tercatat di aplikasi.` | `Jawaban prescreening ada di WhatsApp, tidak tercatat di aplikasi.` | P4. Tampilannya jadi teks abu-abu, lihat tabel Kotak. "Prescreening lewat WhatsApp" dicari uji hanya sebagai nama describe (uji/alur/01-jalur.spec.ts:62), bukan teks layar. |
| src/app/hrd/_ui/TinjauHasilTes.tsx:799 | `Perhitungannya gagal. Admin bisa memulihkannya di halaman HASIL tes ini (dari halaman sesinya, buka hasil tes ini), tombol “Hitung skor…”.` | `Perhitungannya gagal. Minta admin membuka hasil tes ini dari halaman sesi, lalu menekan “Hitung skor”.` | P5, P8, P10. Nama tombol dicek: ReviewActions.tsx:97 ("Hitung skor" untuk CALCULATION_FAILED). |
| src/app/hrd/_ui/TinjauHasilTes.tsx:803 | `Test ini belum dikerjakan atau belum dikirim.` | `Tes ini belum dikerjakan atau belum dikirim.` | P10 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:804 | `Belum ada angka yang bisa ditampilkan untuk test ini.` | `Belum ada angka untuk tes ini.` | P10 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:811 | `Sesi ini tidak punya test maupun jawaban form yang bisa ditinjau.` | `Belum ada tes atau jawaban formulir untuk ditinjau.` | P9, P10 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:614 | `title='Diputuskan — hanya dibaca di tahap ini; keputusannya tidak diubah dari jendela ini.'` | `title='Sudah diputuskan. Di tahap ini hanya bisa dibaca.'` | rendah, P4, P5 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:831 | `judul="Kirim hasil ke user departemen pengguna"` | `judul="Kirim hasil ke user departemen"` | rendah, P5. Jangan dipendekkan jadi "Kirim hasil ke user" (nama tombol yang dicari banyak uji). Keterangan foto di uji/screenshot/foto-progress.ts:373 ikut disesuaikan. |

##### Tinjau jawaban & isi jawaban — TinjauJawaban.tsx, IsiJawabanScreening.tsx, CatatKeputusanWa.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/TinjauJawaban.tsx:252 | `(opsional · alasan Tidak lolos dipilih di langkah berikutnya · tidak pernah sampai ke kandidat)` | `(opsional · tidak dikirim ke kandidat · alasan dipilih saat Tidak lolos)` | P5. Label serupa di TinjauHasilTes.tsx:862 sebaiknya disamakan. |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:270 | `(opsional · alasan Tidak lolos dipilih di langkah berikutnya · tidak pernah sampai ke kandidat)` | `(opsional · tidak dikirim ke kandidat · alasan dipilih saat Tidak lolos)` | P5. Sama dengan TinjauJawaban.tsx:252. |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:233 | `Bukan kesalahan — salah satu dari keduanya perlu diperiksa.` | `Periksa mana yang benar.` | P4 |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:282 | `' Ini hanya keterangan — keputusan lanjut atau tidak tetap di HRD.'` | `' Lanjut tetap bisa dipilih.'` | P4 |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:285 | `Baca naskah SoW yang ia baca` | `Lihat naskah SoW yang dibaca kandidat` | P10 |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:197 | `Nomor di profil psikotes: <strong>{k.nomorProfil}</strong> — nomor itu yang dipakai sistem selama masih ada; tidak ikut berubah.` | `Nomor di profil psikotes: <strong>{k.nomorProfil}</strong>. Aplikasi tetap memakai nomor ini, walau nomor lamaran diubah.` | P4, P10. Dicek: `nomorKandidat()` (profil-kandidat.ts:147) mendahulukan `Candidate.phone`, sedangkan "Pakai nomor ini…" hanya mengubah nomor lamaran. Kalimat baru menyebut akibat itu terang-terangan. |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:224 | `Keterangan saja — tidak mengunci apa pun. “Tidak setuju” tampil sebagai lencana amber.` | `Hanya catatan, tidak menahan langkah apa pun.` | P4, P6. Cara aplikasi menampilkan lencana tidak perlu dijelaskan. |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:259 | `Lihat jam balasan kandidat di WhatsApp. Kalau diisi, lama tahap Lolos CV terpisah jadi waktu kandidat dan waktu HRD; kalau kosong, selangnya dihitung bercampur. Jawabannya sendiri tetap tidak disimpan.` | `Lihat jam balasan di WhatsApp. Kalau diisi, waktu kandidat dan waktu HRD di tahap Lolos CV dihitung terpisah.` | P5, P9. "Jawaban tidak disimpan" sudah di baris atas jendela yang sama (:191). |

##### Atur jadwal interview & WhatsApp interview — JadwalInterview.tsx, PanelWaInterview.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JadwalInterview.tsx:444 | `Yang dicentang SELALU menerima undangan email beserta berkas kalender, dan tautan Lembar Kandidat miliknya sendiri. Email lain hanya menerima undangan &amp; kalender — tanpa Lembar Kandidat.` | `User yang dicentang menerima undangan email, berkas kalender, dan link Lembar Kandidat miliknya. Email lain tanpa Lembar Kandidat.` | P4, P5, [P6-dicek] "SELALU" tidak benar untuk "Simpan jadwalnya saja": `kabar === 'SIMPAN'` berhenti sebelum mengirim apa pun (sessions/[sessionId]/route.ts:852). |
| src/app/hrd/_ui/JadwalInterview.tsx:341 | `Waktunya sudah lewat. Undangan untuk waktu yang sudah lewat tidak muncul di kalender siapa pun.` | `Waktunya sudah lewat. Pilih tanggal dan jam yang akan datang.` | P8. Dicek: kedua tombol simpan mati selama `sudahLewat` (JadwalInterview.tsx:158, :165), jadi yang perlu dibaca adalah langkahnya. |
| src/app/hrd/_ui/JadwalInterview.tsx:372 | `Tautan rapatnya dibuat sendiri lalu ditempel di sini; aplikasi tidak membuatkannya.` | `Buat link rapatnya sendiri, lalu tempel di sini.` | P10 |
| src/app/hrd/_ui/JadwalInterview.tsx:464 | `Dari formulir kandidat — nomor inilah yang dipakai pesan WhatsApp.` | `Dari formulir kandidat. Pesan WhatsApp memakai nomor ini.` | P4 |
| src/app/hrd/_ui/JadwalInterview.tsx:468 | `Nomor kosong — jadwal tetap tersimpan, tapi pesan WhatsApp baru bisa dibuka setelah nomornya diisi.` | `Nomor masih kosong. Jadwal tetap tersimpan, tapi WhatsApp baru bisa dibuka setelah nomor diisi.` | P4 |
| src/app/hrd/_ui/JadwalInterview.tsx:531 | `Wajib — tercatat di riwayat kandidat apa adanya.` | `Wajib. Tercatat di riwayat kandidat.` | P4 |
| src/app/hrd/_ui/JadwalInterview.tsx:548 | `Pesannya template undangan interview yang sama — jadwal tertulis beserta tautan formulir.{ Panel WhatsApp terbuka sesudah disimpan.}` | `Pesannya dari template undangan interview, berisi jadwal dan link formulir.{formLewat === 'WHATSAPP' ? ' Panel WhatsApp terbuka sesudah disimpan.' : ''}` | P4, P10 |
| src/app/hrd/_ui/JadwalInterview.tsx:562 | `Formulir data diri <strong>sudah diisi</strong> kandidat — tidak dikirim ulang.` | `Formulir data diri <strong>sudah diisi</strong>, jadi tidak dikirim lagi.` | P4 |
| src/app/hrd/_ui/JadwalInterview.tsx:565 | `Formulir data diri ikut — tautan yang sama dengan kiriman sebelumnya (belum diisi).` | `Formulir data diri ikut, dengan link yang sama seperti sebelumnya (belum diisi).` | P4. Dicek ke `siapkanFormulir()`: link lama yang belum diisi dipakai lagi. |
| src/app/hrd/_ui/JadwalInterview.tsx:568 | `Formulir data diri ikut{ di tempat {{rincian}}} — bisa diisi selama [N] hari sejak dikirim.` | `Formulir data diri ikut{kandidatEmail ? ' di tempat {{rincian}}' : ''} dan bisa diisi selama{' '}` [kotak angka] `hari.` | P4. Teks uji/screenshot/isi-data.ts:169 hanya komentar. |
| src/app/hrd/_ui/JadwalInterview.tsx:626 | `' Kandidat TIDAK menerima email — dikabari lewat WhatsApp.'` | `' Kandidat tidak dikirimi email.'` | P4, [P6-dicek] cabang ini juga untuk "Sudah dikabari di luar aplikasi" + formulir lewat WhatsApp (`kandidatEmail` false, JadwalInterview.tsx:125), dan di situ kandidat tidak dikabari lewat WhatsApp. Uji 05-interview-email.spec.ts:117 hanya memakai frasa itu sebagai pesan expect, bukan mencari teks layar. |
| src/app/hrd/_ui/PanelWaInterview.tsx:228 | `Bunyinya mengikuti template. Untuk mengubahnya, sunting templatenya di [Template pesan → Undangan interview] — supaya bunyi yang dipakai tercatat dan bisa diganti-ganti untuk semua kandidat.` | `Untuk mengubah bunyinya, sunting di` [tautan Template pesan → Undangan interview]`.` | P4, P5. Alasan dibuang. |
| src/app/hrd/_ui/PanelWaInterview.tsx:184 | `Nomor belum ada — isi dulu.` | `Isi nomornya dulu.` | P4 |

##### Penegasan sebelum kirim & peringatan bersama — KonfirmasiKirim.tsx, PeringatanCekNama.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/KonfirmasiKirim.tsx:129 | `— tidak punya alamat email` | `(tidak punya alamat email)` | P4 |
| src/app/hrd/_ui/PeringatanCekNama.tsx:24 | `Cek nama: {…} tampak seperti nama akun email — nama itulah yang muncul di pesannya. Pengiriman tidak dihalangi.` | `` <strong>Cek nama:</strong> {daftar.length === 1 ? 'nama ini' : `${daftar.length} nama ini`} mirip nama akun email dan akan muncul di pesan. `` | P4. "Pengiriman tidak dihalangi" sudah jelas karena tombol kirim tetap aktif. Tampilannya jadi baris abu-abu, lihat tabel Kotak. |

##### Kirim hasil ke user & penilaian interview — KirimHasilUser.tsx, KirimHasilMassal.tsx, PanelPenilaian.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/KirimHasilUser.tsx:422 | `Suratnya memuat tautan tanpa login beserta peringatan bahwa skor DISC, Belbin, dan PAPI tidak boleh dipakai membandingkan kandidat. Formulir data diri tidak pernah ikut, dan dari prescreening yang terbaca hanya keputusan, sikap SoW, dan tanggalnya — catatan HRD tidak ikut. Yang tercentang di atas menggantikan izin tautan sebelumnya.` | `Formulir data diri dan catatan HRD tidak pernah ikut. Centang “Bisa membaca” menggantikan izin link sebelumnya.` | P4, P5. Dicek: `result_links.bagian` ditulis ulang tiap kirim. Isi surat (peringatan ipsatif) tidak mengubah apa yang dilakukan HRD, jadi dibuang. |
| src/app/hrd/_ui/KirimHasilUser.tsx:261 | `Belum ada hasil yang bisa dikirim — prescreeningnya belum diputuskan, psikotesnya belum selesai dihitung, dan ujian tulisnya belum dijawab.` | `Belum ada hasil yang bisa dikirim.` | P4. Daftar tiga sebab tidak selalu benar (lowongan tanpa prescreening atau tanpa tes teknis tetap disebut "belum"). |
| src/app/hrd/_ui/KirimHasilUser.tsx:273 | `Lowongan kandidat ini belum punya daftar user. Tambahkan di Pengaturan lowongan → Rincian lebih dulu — tanpa itu, tidak ada yang bisa dikirimi hasilnya.` | `Lowongan ini belum punya user. Tambahkan dulu di <strong>Pengaturan lowongan → Rincian</strong>.` | P4. "Tanpa itu tidak ada yang bisa dikirimi" jelas dari kalimat pertama. |
| src/app/hrd/_ui/KirimHasilMassal.tsx:237 | `Lowongan ini belum punya daftar user. Tambahkan di Pengaturan lowongan → Rincian lebih dulu — tanpa itu tidak ada yang bisa dikirimi hasilnya.` | `Lowongan ini belum punya user. Tambahkan dulu di <strong>Pengaturan lowongan → Rincian</strong>.` | P4. Sama dengan KirimHasilUser.tsx:273. |
| src/app/hrd/_ui/KirimHasilUser.tsx:266 | `Tautannya satu per orang dan tidak berganti. Kalau nanti ada hasil tahap berikutnya, kirim lagi dari sini — user membuka tautan yang sama dan menemukan semuanya.` | `Link-nya <strong>satu per user</strong>. Kalau ada hasil baru, kirim lagi dari sini dengan link yang sama.` | P4, [P6-dicek] "tidak berganti" tidak berlaku sesudah "Cabut tautan": kirim lagi membuat link baru (kalimat penegasan cabut di KirimHasilUser.tsx:342 sendiri menyebutnya). |
| src/app/hrd/_ui/KirimHasilMassal.tsx:344 | `Tiap kandidat mendapat suratnya sendiri, dan tautannya satu per orang serta tidak berganti — kalau nanti ada hasil tahap berikutnya, kirim lagi dari sini dan user membuka tautan yang sama.` | `Tiap kandidat dikirim dalam <strong>surat sendiri</strong>. Kalau ada hasil baru, kirim lagi dari sini dengan link yang sama.` | P4, P5. Pola dan alasan sama dengan KirimHasilUser.tsx:266. |
| src/app/hrd/_ui/KirimHasilUser.tsx:394 | `Tautan penilai interview tidak memakai angka ini — berlaku selama proses kandidat berjalan, lalu 3 hari sesudah keputusan akhir.` | `Link penilai interview tidak memakai angka ini. Link itu berlaku selama proses berjalan, sampai 3 hari sesudah kandidat keluar.` | P4. Dicek ke `tautanIkutProsesHidup()` (hasil-user.ts:114): 3 hari sesudah Tidak lolos, Mengundurkan diri, Bergabung, atau Cadangan. |
| src/app/hrd/_ui/KirimHasilUser.tsx:431 | `keterangan="Surat berisi tautan hasil berangkat ke setiap user di bawah."` | `keterangan="Link hasil dikirim lewat email ke setiap user di bawah."` | P10 |
| src/app/hrd/_ui/PanelPenilaian.tsx:215 | `Penilaian penilai adalah bahan bacaan. Hasil akhir dicatat HRD lewat “Catat hasil interview” di halaman sesi — begitu Lolos, Tidak lolos, atau Kandidat tidak hadir dicatat, penilaian dikunci.` | `Penilaian dikunci begitu hasil Lolos, Tidak lolos, atau Kandidat tidak hadir dicatat lewat “Catat hasil interview”.` | P4, P5. Nama tombol dicek: LamaranList.tsx:1382. "Perlu interview lanjutan" memang tidak mengunci, jadi daftar tiga hasil dipertahankan. |
| src/app/hrd/_ui/PanelPenilaian.tsx:162 | `Belum ada penilai. Penilai = user lowongan yang dicentang di jendela Atur jadwal; tautan Lembar Kandidat mereka terbit saat undangan interview dikirim.` | `Belum ada penilai. Penilai adalah user yang dicentang di Atur jadwal, dan mendapat link saat undangan dikirim.` | P10 |

##### Sesuaikan tes — JendelaSesuaikanTes.tsx

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:118 | `Paket tesnya sudah sesuai dengan lowongan orang ini — tidak ada yang perlu diubah, dan linknya tidak diganti.` | `Paket tes sudah sesuai dengan lowongannya. Link tidak diganti.` | P4 |

##### Pesan galat (semua jendela)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JendelaKirim.tsx:212 | `'Jaringan terputus.'` | → `PESAN_KONEKSI_PUTUS` | P8. `panggil()` juga dipakai di perulangan kirim, jadi pesan ini muncul per kandidat ("Nama: Koneksi terputus. …"). Tetap terbaca. |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:107 | `'Jaringan terputus.'` | → `PESAN_KONEKSI_PUTUS` | P8 |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:60 | `'Jaringan terputus.'` | → `PESAN_KONEKSI_PUTUS` | P8 |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:75 | `{ message: 'Jaringan terputus.' }` | → `PESAN_KONEKSI_PUTUS` | P8. Kalau server sempat menyimpan, "coba lagi" ditolak server karena sidiknya sudah berbeda, jadi aman. |
| src/app/hrd/_ui/JendelaKirim.tsx:309 | `'Gagal memuat.'` | → `PESAN_GAGAL_MEMUAT` | P8, P6 |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:101 | `'Gagal memuat.'` | → `PESAN_GAGAL_MEMUAT` | P8, P6 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:508 | `'Gagal menyimpan keputusan.'` | → `PESAN_GAGAL_MENYIMPAN` | P8 |
| src/app/hrd/_ui/TinjauJawaban.tsx:117 | `'Gagal menyimpan keputusan.'` | → `PESAN_GAGAL_MENYIMPAN` | P8 |
| src/app/hrd/_ui/CatatKeputusanWa.tsx:144 | `'Keputusan tidak tersimpan.'` | → `PESAN_GAGAL_MENYIMPAN` | P8 |
| src/app/hrd/_ui/JendelaKeluar.tsx:606 | `'Gagal mencatat.'` (Mengundurkan diri) | → `PESAN_GAGAL_MENYIMPAN` | P8 |
| src/app/hrd/_ui/JendelaKeluar.tsx:685 | `'Gagal mencatat.'` (Cadangan) | → `PESAN_GAGAL_MENYIMPAN` | P8 |
| src/app/hrd/_ui/JadwalInterview.tsx:231 | `'Gagal menyimpan jadwal.'` | → `PESAN_GAGAL_MENYIMPAN` | P8 |
| src/app/hrd/_ui/JendelaKeluar.tsx:154 | `'Gagal memuat template penolakan.'` | → `PESAN_GAGAL_MEMUAT` | P8. Tanpa template tombol Tidak lolos tetap mati, jadi "muat ulang halaman" memang langkahnya. |
| src/app/hrd/_ui/KirimHasilUser.tsx:161 | `'Gagal memuat daftar user.'` | → `PESAN_GAGAL_MEMUAT` | P8 |
| src/app/hrd/_ui/KirimHasilMassal.tsx:97 | `'Gagal memuat ringkasan.'` | → `PESAN_GAGAL_MEMUAT` | P8 |
| src/app/hrd/_ui/KirimHasilUser.tsx:141 | `'Tautan gagal dicabut.'` | `'Link belum dicabut. Coba lagi.'` | P8 |
| src/app/hrd/_ui/KirimHasilUser.tsx:205 | `'Pengiriman gagal.'` | `'Pengiriman gagal. Buka lagi panel ini dan cek status tiap user sebelum mengirim ulang.'` | P8, [P6-dicek] klaim usulan lama "yang sudah terkirim tidak dikirim dua kali" tidak terbukti: route kirim-hasil (`maxDuration = 60`) mengirim per user berurutan, jadi 504 bisa datang sesudah sebagian surat terkirim, dan `kirimHasilKeSatuUser()` mengirim lagi kalau diulang. Lebih panjang dari aslinya karena menambah langkah. |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:57 | `'Gagal membaca paket tes.'` | → `PESAN_GAGAL_MEMUAT` | P8 |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx:78 | `'Gagal menyesuaikan tesnya.'` | `'Tes gagal disesuaikan. Coba lagi.'` | P8, [P6-dicek] klaim usulan lama "link lama masih berlaku" tidak terbukti: `reviewLog.create` berjalan sesudah token diganti (sessions/[sessionId]/route.ts:980), jadi galat bisa muncul walau link sudah berganti. Kalau sudah berganti, "coba lagi" ditolak server karena sidiknya beda. |
| src/app/hrd/_ui/PanelWaInterview.tsx:95 | `'Jadwal interviewnya gagal dibaca.'` | → `PESAN_GAGAL_MEMUAT` | P8 |
| src/app/hrd/_ui/TinjauHasilTes.tsx:415 | `'Gagal membaca jawabannya.'` | `'Jawaban gagal dibaca. Pindah ke tab lain, lalu kembali untuk mencoba lagi.'` | P8. Dicek: penandanya dilepas (`diminta.current.delete(tab)`), jadi berpindah tab memang memuat ulang. |

##### Tampilan Jawaban — jawaban/*

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/jawaban/JawabanBelbin.tsx:25 | `Setiap bagian seharusnya berisi tepat 10 poin. Jumlah di baris bawah = total peran di Ringkasan.` | `Tiap bagian seharusnya berisi tepat 10 poin. Baris jumlah sama dengan total peran di Ringkasan.` | rendah, P10. "Seharusnya" dipertahankan: ini tampilan audit. |

##### Tambahan (tidak ada di COPY_AUDIT, ditemukan saat pemeriksaan kotak)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JendelaKirim.tsx:722 | `Link lama kandidat ini sudah mati. Paket tesnya baru disesuaikan, jadi hanya link baru yang berlaku. Kandidat harus diberi tahu lewat email atau WhatsApp di bawah. Tes yang sudah selesai tidak hilang.` | pindah ke `keterangan` Modal saat `ulang`: `Link lama sudah mati. Kirim link barunya ke kandidat.` | [P6-dicek] jendela `ulang` juga dibuka dari "Terbitkan link baru" di halaman sesi (SessionActions.tsx:279), dan di situ paket tes tidak disesuaikan. Lihat tabel Kotak. |
| src/app/hrd/_ui/KirimHasilUser.tsx:455 | `Hasil yang sudah dikirim <strong>tidak bisa ditarik</strong>. Tautannya berlaku {hari} hari dan bisa dibuka tanpa login oleh siapa pun yang memegangnya.` | `Siapa pun yang memegang link bisa membukanya tanpa login selama {hari} hari. Suratnya tidak bisa ditarik, tapi link bisa dicabut.` | [P6-dicek] link bisa dicabut lewat "Cabut tautan" di panel yang sama (KirimHasilUser.tsx:333, `cabutTautanHasil()`). |
| src/app/hrd/_ui/KonfirmasiKirim.tsx:90 | `` {penerima.length === 1 ? '1 kandidat' : `${penerima.length} kandidat`} `` | `` {penerima.length === 1 ? '1 penerima' : `${penerima.length} penerima`} `` | [P6-dicek] penerimanya bukan selalu kandidat: KirimHasilMassal.tsx:383 mengirim ke user departemen, dan JadwalInterview.tsx:167 ikut menyertakan user. Kalimatnya jadi "Aplikasi akan mengirim … ke 3 kandidat" padahal ke 3 user. |
| src/app/hrd/_ui/KirimHasilMassal.tsx:385 | `` `Tiap kandidat dikirim suratnya sendiri, jadi ${n} surat akan berangkat. Kandidatnya: ${…}.` `` | `` `${rencana.jumlahSurat} surat, satu per kandidat. Kandidatnya: ${rencana.kirim.map((k) => k.nama).join(', ')}.` `` | P10 ("berangkat"). Sisa kalimat "… orang dilewati" tidak diubah. Juga `jenisSurat="Hasil tes ke user departemen"` sebaiknya huruf kecil: `hasil tes`. |
| src/app/hrd/_ui/JendelaKirim.tsx:1446 | `WhatsApp sudah terbuka tetapi BELUM TERCATAT (jaringan atau server gagal). Kalau pesannya sudah Anda kirim, tekan “Catat sebagai dibuka”; jangan membukanya lagi.` | `WhatsApp sudah terbuka, tapi belum tercatat. Kalau pesannya sudah Anda kirim, tekan “Catat sebagai dibuka” dan jangan buka lagi.` | huruf besar dan titik koma. Kotak galat per butir antrean. |
| src/app/hrd/_ui/KirimHasilUser.tsx:341 | `Cabut tautan {nama}? Halaman hasilnya tidak bisa dibuka lagi. Penilaian yang sudah diisinya tetap tersimpan. Mengirim lagi menerbitkan tautan baru; tautan lama tetap mati.` | `<strong>Cabut tautan {u.nama}?</strong> Halaman hasilnya tidak bisa dibuka lagi. Penilaian yang sudah diisi tetap tersimpan.` | P5, titik koma. "Cabut tautan" dipertahankan karena sama dengan nama tombolnya. |

#### Kotak

Maksimal satu kotak berwarna per jendela/panel. Kotak galat dan penegasan sementara (muncul hanya saat ada galat atau saat menutup di tengah pengiriman) didaftar tapi tidak dihitung.

**Usulan bersama untuk dua komponen yang muncul di banyak jendela**, supaya kotak satu-satunya di tiap jendela adalah kotak khusus jendela itu:
- `PeringatanDuaHrd` → tetap URGEN, tapi digambar sebagai satu baris teks amber tebal tanpa kotak.
- `PeringatanCekNama` → TIDAK URGEN, baris abu-abu dengan tautan "Ubah data" per nama.

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| PeringatanDuaHrd.tsx:62 (Kirim, Tidak lolos, Tinjau hasil, Tinjau jawaban, Catat keputusan WA, Sesuaikan tes) | kotak amber: "**Sedang dibuka HRD lain.** {kalimatDuaHrd}" | URGEN | Satu baris teks amber tebal tanpa kotak, isi tidak diubah (kalimatnya dari `jendela-dibuka-aturan.ts`, di luar Area D). Alasan: hampir semua jendela ini sudah punya satu kotak URGEN sendiri. |
| PeringatanCekNama.tsx:21 (Kirim, Tidak lolos, Atur jadwal) | kotak amber "Cek nama: … tampak seperti nama akun email — … Pengiriman tidak dihalangi." + chip nama | TIDAK URGEN | Baris abu-abu: `<strong>Cek nama:</strong> {nama ini / N nama ini} mirip nama akun email dan akan muncul di pesan.` lalu nama + "Ubah data" sebaris. |
| JendelaKirim.tsx:720 (kirim link psikotes BARU) | KotakPeringatan 4 kalimat, "Link lama kandidat ini sudah mati. Paket tesnya baru disesuaikan…" | URGEN | Pindah ke `keterangan` di bawah judul "Kirim link psikotes BARU": `Link lama sudah mati. Kirim link barunya ke kandidat.` Bukan kotak, karena peringatan pesan (:974) bisa muncul bersamaan dan judul jendela sudah menyebut "BARU". [P6-dicek] lihat Tambahan. |
| JendelaKirim.tsx:904 (kirim massal/satu, saluran WhatsApp) | KotakPeringatan: "**Tidak ada yang terkirim otomatis.** Aplikasi hanya menyiapkan nomor dan pesan. Buka WhatsApp satu per satu lalu tekan Kirim sendiri. Beri jeda antarpesan supaya nomor tidak ditandai spam. WhatsApp tidak mencatat pesan terkirim atau gagal." | TIDAK URGEN | Baris abu-abu, sejajar dengan baris email di atasnya (:893): `WhatsApp tidak mencatat terkirim atau gagal. Anda membuka dan mengirim pesannya satu per satu.` Di jendela ini belum ada yang dibuka, jadi peringatan jeda pindah ke kotak antrean (:1471). "Tidak ada yang terkirim otomatis" sudah ada di kaki jendela (:665, :668). |
| JendelaKirim.tsx:974 (kirim) | KotakPeringatan "Pesan tetap bisa dikirim, tapi perhatikan:" + daftar | URGEN | Tetap kotak, satu-satunya di jendela ini. Teks tidak diubah (butirnya dari `periksaTemplateKiriman()`). |
| JendelaKirim.tsx:137 TanyaHentikan (kirim & Tidak lolos, saat menutup di tengah kirim) | rose: "**Pengiriman sedang berjalan (x/y).** Kalau dihentikan, kandidat yang belum diproses tetap “belum dikirim” dan namanya disebut sesudahnya. Yang sedang dikirim tetap diselesaikan." | penegasan sementara (tidak dihitung) | Tetap kotak, 2 kalimat: `` <strong>Pengiriman sedang berjalan{maju ? ` (${maju.selesai}/${maju.total})` : ''}.</strong> Kalau dihentikan, kandidat yang belum diproses tetap “belum dikirim”. `` Kalimat ketiga sudah dikatakan tombol "Hentikan setelah yang ini". |
| JendelaKirim.tsx:707, :898, :963 (kirim) | galat; batas email (`pesanBatasEmail`); daftar penolakan pesan | galat (tidak dihitung) | Tetap. Teks batas email dari lib, di luar Area D. |
| JendelaKirim.tsx:1471 (antrean WhatsApp) | KotakPeringatan: "**Tidak ada yang terkirim otomatis.** Buka WhatsApp satu per satu lalu tekan Kirim sendiri. Beri jeda antarpesan supaya nomor tidak ditandai spam." | URGEN | Tetap kotak, 2 kalimat: `Buka WhatsApp satu per satu dan tekan Kirim sendiri. <strong>Beri jeda antarpesan</strong> supaya nomor Anda tidak ditandai spam.` |
| JendelaKirim.tsx:1477 (antrean WhatsApp) | paragraf 4 kalimat ±60 kata tentang "Siapkan pesan" | TIDAK URGEN | Satu baris abu-abu: `“Siapkan pesan” memeriksa ulang kandidat dan memakai link yang berlaku sekarang.` |
| JendelaKirim.tsx:1568 (antrean, per butir) | rose/amber `gagalCatat` | galat (tidak dihitung) | Tetap. Teks rose direvisi, lihat Tambahan :1446. |
| JendelaKeluar.tsx:435 (Tidak lolos, Inbox) | amber "Belum ada lowongan. Buka lowongannya dulu…" | URGEN | Teks merah satu baris di bawah label Posisi, tanpa kotak: `Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.` Tombol Tidak lolos sudah mati dan kaki jendela menulis "Posisi belum dipilih", jadi kotak satu-satunya diberikan ke peringatan pesan. |
| JendelaKeluar.tsx:552 (Tidak lolos) | satu kotak amber PER peringatan pesan (bisa beberapa) | URGEN | Gabung jadi satu KotakPeringatan berdaftar dengan judul `Pesan tetap bisa dikirim, tapi perhatikan:`, sama dengan JendelaKirim.tsx:974. Ini kotak satu-satunya di jendela Tidak lolos. |
| JendelaKeluar.tsx:396, :505, :545, :631, :710 | galat; batas email; daftar penolakan pesan | galat (tidak dihitung) | Tetap. |
| PemilihLowonganKandidat.tsx:104 (Tidak lolos & Pindahkan ke Lolos CV) | latar hijau `bg-brand-50` di "Terapkan satu posisi ke semua" | TIDAK PERLU (latar) | Hapus latar hijau, kontrolnya tetap. Hijau di aplikasi ini untuk merek dan tombol utama, bukan wadah isian. |
| PindahLolosCv.tsx:123 (Pindahkan ke Lolos CV) | amber "Belum ada lowongan…" | URGEN | Tetap kotak (satu-satunya di jendela ini): `Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.` |
| TinjauHasilTes.tsx:163 (tab Prescreening, mode WA) | amber "Prescreening lewat WhatsApp — jawaban ada di WhatsApp, tidak tercatat di aplikasi." | TIDAK URGEN | Baris abu-abu: `Jawaban prescreening ada di WhatsApp, tidak tercatat di aplikasi.` Lencana "Tidak setuju" di bawahnya tetap amber. |
| TinjauHasilTes.tsx:751 (tab tes) | amber "Perlu diperhatikan" + peringatan engine + "Lihat N soal ini" | URGEN | Tetap kotak, satu-satunya. Isi dari engine, tidak diubah. |
| TinjauHasilTes.tsx:770 (tab tes) | amber "User melihat versi lain dari hasil ini (dibekukan saat dikirim): … Perbandingannya ada di halaman hasil tes ini." | TIDAK URGEN | Baris abu-abu: `User melihat versi lain hasil ini, sesuai saat dikirim: {…}. Bandingkan di halaman hasil tes.` |
| TinjauHasilTes.tsx:797 (tab tes tanpa ringkasan) | amber, empat kemungkinan isi (gagal dihitung, belum dihitung, belum dikerjakan, belum ada angka) | URGEN (gagal dihitung) / TIDAK URGEN (sisanya) | "Perhitungannya gagal…" tetap kotak amber (draf di tabel Teks :799). Tiga keadaan lain jadi teks abu-abu biasa: `Hasilnya belum dihitung.` · `Tes ini belum dikerjakan atau belum dikirim.` · `Belum ada angka untuk tes ini.` |
| TinjauHasilTes.tsx:937 (penegasan "Tandai lolos?") | keterangan 3 kalimat: "Belum ada yang dikirim ke kandidat. Langkah berikutnya (tautan tes teknis atau jadwal interview) dikirim dari tab tujuan. Keputusan ini masih bisa dicabut dari halaman sesi." | TIDAK URGEN | Dua kalimat abu-abu: `Belum ada yang dikirim ke kandidat. Keputusan ini bisa dicabut dari halaman sesi.` Dicek: tombol "Cabut keputusan" ada di DecisionPanel.tsx:316. |
| TinjauHasilTes.tsx:715, :842 | galat | galat (tidak dihitung) | Tetap. |
| IsiJawabanScreening.tsx:270 KotakSow, keadaan "Tidak menyetujui SoW" (Tinjau jawaban, tab Prescreening) | amber, 3 baris + naskah terlipat | URGEN | Tetap kotak, satu-satunya di Tinjau jawaban. Kalimat isinya: `Kandidat menekan “{labelTolak}” pada {judul}{versi}, {waktu}. Lanjut tetap bisa dipilih.` (draf :282). |
| IsiJawabanScreening.tsx:270 KotakSow, keadaan "Menyetujui SoW" | kotak hijau `bg-brand-50` | TIDAK PERLU (latar) | Kartu putih biasa seperti kartu lain di kolom kiri, teks "Menyetujui SoW" tetap. Persetujuan adalah keadaan biasa dan hijau bukan penanda penilaian. |
| IsiJawabanScreening.tsx:229 PeringatanPosisi (Tinjau jawaban) | amber "**Pilihan kandidat berbeda dari yang tercatat.** Jenjang: … Posisi: … Bukan kesalahan — …" | TIDAK URGEN | Teks amber satu baris tanpa kotak, di bawah kartu Isian baku: `Pilihan kandidat berbeda: posisi tercatat “X”, dipilih “Y”. Periksa mana yang benar.` Diturunkan karena KotakSow (SoW ditolak) bisa muncul bersamaan. |
| IsiJawabanScreening.tsx:189 KoreksiNomor (Tinjau jawaban & tab Hasil form) | amber, lencana + 2 baris + tombol "Pakai nomor ini…" | TIDAK URGEN | Baris biasa tanpa kotak: lencana amber `kandidat mengoreksi nomor` + `Formulir: X, lamaran: Y.` + (kalau ada) `Nomor di profil psikotes: Z. Aplikasi tetap memakai nomor ini, walau nomor lamaran diubah.` + tombol. |
| IsiJawabanScreening.tsx:156 KoreksiNama | amber, lencana + 1 baris + tombol | TIDAK URGEN | Pola sama dengan KoreksiNomor: lencana amber + `Formulir: <strong>X</strong>, lamaran: <strong>Y</strong>.` + tombol. |
| TinjauJawaban.tsx:242 | galat | galat (tidak dihitung) | Tetap. |
| CatatKeputusanWa.tsx:189 (Catat keputusan prescreening) | KotakPeringatan "Jawaban kandidat ada di WhatsApp dan **tidak disimpan di aplikasi**. Baca jawabannya di sana, lalu catat keputusannya di sini." | TIDAK URGEN | Baris abu-abu: `Jawaban kandidat ada di WhatsApp dan tidak disimpan di aplikasi.` Kalimat kedua sudah jelas dari judul jendela. |
| CatatKeputusanWa.tsx:306 (penegasan "Lanjutkan?") | amber "Kandidat menyatakan tidak setuju dengan SoW. Pastikan memang tetap dilanjutkan." / "Kandidat belum menyatakan sikap terhadap SoW. Pastikan ini disengaja, atau pilih sikapnya dulu." | URGEN | Tetap kotak. Versi pertama tidak diubah. Versi kedua: `Sikap kandidat terhadap SoW belum dicatat. Pilih dulu, atau lanjutkan kalau ia memang belum menjawab.` |
| CatatKeputusanWa.tsx:187 | galat | galat (tidak dihitung) | Tetap. |
| JadwalInterview.tsx:294 (Atur jadwal) | amber "Kandidat ini belum diputuskan lanjut interview, jadi jadwalnya belum bisa dibuat. Putuskan dulu lewat **Tinjau hasil**." | URGEN | Tetap kotak, teks tidak diubah (sudah 2 kalimat). |
| JadwalInterview.tsx:312 (Atur jadwal) | amber "Pengaturan pengiriman email belum diisi, jadi undangan email tidak akan terkirim. Jadwalnya tetap tersimpan." | URGEN | Tetap kotak, teks tidak diubah, tapi hanya tampil kalau kotak :294 tidak tampil (kalau jadwal belum bisa dibuat, soal email tidak relevan). |
| JadwalInterview.tsx:269 (sesudah simpan lewat WhatsApp) | kotak hijau `bg-brand-50` berisi kabar "Jadwal tersimpan. …" | TIDAK URGEN | Teks biasa tanpa kotak. Awalan "Jadwal tersimpan" terkunci uji, tidak diubah. Panel WA di bawahnya punya kotaknya sendiri. |
| JadwalInterview.tsx:513 (pilihan WhatsApp) | keterangan 3 kalimat (batch 1): "Sesudah disimpan, panel WhatsApp terbuka di jendela ini, lalu Anda menekan Kirim. Tidak ada catatan terkirim. Link formulir ikut di pesan lewat {{link_formulir}}." | TIDAK URGEN | Dua kalimat abu-abu: `Sesudah disimpan, panel WhatsApp terbuka dan Anda menekan Kirim sendiri. Link formulir ikut lewat {{link_formulir}}.` |
| JadwalInterview.tsx:589 | galat | galat (tidak dihitung) | Tetap. |
| PanelWaInterview.tsx:166 (panel WA interview) | kotak abu 3 kalimat (batch 1): "Aplikasi tidak mengirim WhatsApp sendiri. Tombol di bawah membuka WhatsApp Anda dengan pesan yang sudah terisi. **Anda yang menekan Kirim**, dan aplikasi tidak mencatat apakah pesannya terkirim." | TIDAK URGEN | Satu baris abu-abu tanpa kotak: `<strong>Anda yang menekan Kirim</strong> di WhatsApp, dan aplikasi tidak mencatatnya.` |
| PanelWaInterview.tsx:195 (panel WA interview) | amber "Belum ada template WhatsApp undangan interview. Susun dulu di [Template pesan → Undangan interview]." | URGEN | Tetap kotak, teks tidak diubah. |
| PanelWaInterview.tsx:241 (panel WA interview) | amber "Data berikut kosong, jadi bagiannya di pesan ikut kosong: {{…}}. Lengkapi jadwalnya atau pilih template lain." | URGEN | Tetap kotak, teks tidak diubah. Tidak pernah muncul bersama :195 (yang satu butuh template, yang lain tidak ada template). |
| PanelWaInterview.tsx:161, :253 | galat; template mengandung nama asli tes (tombol mati) | galat (tidak dihitung) | Tetap. |
| KonfirmasiKirim.tsx:138 (penegasan kirim email) | KotakPeringatan "Tidak ada alamat email yang bisa dituju, jadi …" / "{n} di antaranya tidak punya alamat email dan akan dilewati." | URGEN | Tetap kotak, teks tidak diubah. |
| JendelaSesuaikanTes.tsx:148 | rose "Tidak bisa disesuaikan: … sudah dikerjakan kandidat, … Kalau memang harus diganti, buat sesi baru — hasil yang sudah ada tetap tersimpan." | URGEN | Tetap kotak (tidak pernah muncul bersama :155). 2 kalimat: `Tidak bisa disesuaikan: <strong>{…}</strong> sudah dikerjakan, tapi tidak ada di paket lowongan yang baru. Kalau harus diganti, buat sesi baru (hasil lama tetap tersimpan).` |
| JendelaSesuaikanTes.tsx:155 | rose "Link lama langsung mati, termasuk untuk kandidat yang sedang mengerjakan. **Kirim link barunya ke kandidat.**" | URGEN | Tetap kotak, teks tidak diubah. Kaki jendela (:92) "Link lama mati seketika. Link baru dikirim di langkah berikutnya." jadi `Link baru dikirim di langkah berikutnya.` supaya tidak mengulang kotak. |
| JendelaSesuaikanTes.tsx:161 | KotakPeringatan "Sesudah ini jendela kirim terbuka untuk link barunya (email, atau antrean WhatsApp). Kalau ditutup tanpa mengirim, link baru tetap bisa dibuka lewat “Lihat link tes” di barisnya." | TIDAK URGEN | Baris abu-abu: `Kalau jendela kirim ditutup tanpa mengirim, link baru bisa diambil lewat “Lihat link tes”.` |
| JendelaSesuaikanTes.tsx:113 | galat | galat (tidak dihitung) | Tetap. |
| KirimHasilUser.tsx:272 (panel kirim hasil) | amber "Lowongan kandidat ini belum punya daftar user…" | URGEN | Tetap kotak, teks di tabel Teks :273. |
| KirimHasilUser.tsx:421 (panel kirim hasil) | keterangan 4 kalimat ±55 kata | TIDAK URGEN | Teks di tabel Teks :422 (2 kalimat). |
| KirimHasilUser.tsx:454 (penegasan "Kirim hasil …?") | amber "Hasil yang sudah dikirim tidak bisa ditarik. Tautannya berlaku {hari} hari dan bisa dibuka tanpa login …" | URGEN | Tetap kotak, teks direvisi di Tambahan :455. |
| KirimHasilUser.tsx:339 (cabut tautan, inline) | rose penegasan 4 kalimat | penegasan sementara (tidak dihitung) | Teks direvisi di Tambahan :341. |
| KirimHasilUser.tsx:241, :414 | galat (yang :241 berwarna amber) | galat (tidak dihitung) | Tetap, tapi :241 sebaiknya rose seperti galat lain. |
| KirimHasilMassal.tsx:236 (kirim hasil massal) | amber "Lowongan ini belum punya daftar user…" | URGEN | Tetap kotak, teks di tabel Teks :237. |
| KirimHasilMassal.tsx:211 | galat berwarna amber | galat (tidak dihitung) | Sebaiknya rose seperti galat lain. |
| PanelPenilaian.tsx:130 (tab Penilaian interview) | KotakPeringatan "Penilaian berubah sejak terakhir dilihat" + daftar + "Tandai sudah dilihat" | URGEN | Tetap kotak, teks tidak diubah. |
| PanelPenilaian.tsx:91 | galat | galat (tidak dihitung) | Tetap. |
| jawaban/TampilanJawaban.tsx:34 | galat | galat (tidak dihitung) | Tetap. |

## Area F · pesan server

> Teks: 42 baris · Kotak: 0 (URGEN 0, TIDAK URGEN 0, TIDAK PERLU 0; pemeriksaan kotak tidak diminta untuk area ini) · [P6-dicek]: 13
>
> Cakupan: semua baris sedang Area F yang belum ✅ batch 1, baris rendah ber-P5/P6/P10, ditambah baris rendah P8 yang termasuk fokus koordinator (401 vs 403, "Tidak berhak.", cadangan galat). Area F tidak punya kalimat "Ada ±N temuan rendah lain". Baris rendah yang hanya P8/P9 dan tidak termasuk fokus ("Gagal membaca sesi.", "Gagal membaca paket tes.", "Naskah tidak ditemukan.", screening-store:998, kiriman.ts:751, cfit-gambar-simpan:79, norma-simpan:171, cfit/gambar route:25, posisi:131, route sesi:897, "Versi template ini tidak ditemukan —") tidak dibuatkan baris.

#### Teks

##### Pesan umum di route HRD (401, 403, 400, galat server)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/api/hrd/kiriman/route.ts:187, src/app/api/hrd/lamaran/[id]/route.ts:286, src/app/api/hrd/sessions/[sessionId]/route.ts:354, src/app/api/hrd/lowongan/route.ts:43 +41 lagi | Tidak diizinkan. (status 401) | → `PESAN_SESI_HABIS` | 45 route `getApiHrdUser()` di `src/app/api/hrd/**` (`grep "'Tidak diizinkan.' }, { status: 401"`). Dua route cron (`api/cron/lamaran-sync`, `simulasi-bersih`) tidak diubah: dipanggil Vercel, tidak tampil ke HRD. Layar menampilkan `body.message` apa adanya, jadi teks route inilah yang terbaca. lowongan/[id]:263 dipisah di baris sendiri. |
| src/app/api/hrd/hasil/[resultId]/jawaban/route.ts:30, src/app/api/hrd/cfit/gambar/[nomor]/route.ts:26, src/app/api/hrd/psikotes/cfit/gambar/[id]/route.ts:22 | Tidak berhak. (status 401) | → `PESAN_SESI_HABIS` | Rendah P8, ikut karena fokus 401. Hanya route jawaban yang pesannya terbaca (Tinjau hasil → Jawaban). Dua route gambar dipakai sebagai `<img src>`, jadi pesannya tidak pernah tampil, disamakan demi konsistensi saja. |
| src/app/api/hrd/jendela-dibuka/route.ts:29 | Sesi berakhir. Masuk lagi. | → `PESAN_SESI_HABIS` | Rendah P8. Praktis tidak pernah tampil: `PeringatanDuaHrd.tsx:47,56` menelan semua kegagalan (`.catch(() => null)`). "Permintaan tidak valid." di baris 32 sama, tidak tampil, dibiarkan. |
| src/app/api/hrd/lowongan/[id]/route.ts:263 (cabang `GABUNG`/`PRATINJAU_GABUNG`) | Tidak diizinkan. (401) | 401 → `PESAN_SESI_HABIS` · 403 → "Hanya admin yang bisa menggabungkan lowongan." | [P6-dicek] `getApiAdminUser()` (guards.ts:63–65) mengembalikan null untuk sesi habis DAN bukan admin, jadi satu pesan tidak bisa benar untuk keduanya. Butuh ubahan kode: `getApiHrdUser()` dulu (null → 401), lalu `user.role !== UserRole.ADMIN` untuk GABUNG → 403. |
| src/app/api/hrd/lowongan/[id]/route.ts:609 (DELETE) | Khusus administrator. (status 401) | 401 → `PESAN_SESI_HABIS` · 403 → "Hanya admin yang bisa menghapus lowongan." | Baris baru (tidak ada di COPY_AUDIT). Status 401 untuk HRD non-admin keliru. Pemisahan guard sama dengan baris di atas. |
| src/app/api/hrd/users/route.ts:10, src/app/api/hrd/users/[id]/route.ts:17 | Tidak diizinkan. (status 403) | 401 → `PESAN_SESI_HABIS` · 403 → "Hanya admin yang bisa mengelola akun pengguna." | Rendah P8, ikut fokus 403. [P6-dicek] halaman Pengguna sudah `requireAdmin()`, jadi 403 di sini hampir selalu berarti sesi admin habis (guards.ts:63–65), bukan bukan-admin. Pemisahan guard wajib, kalau tidak admin yang sesinya habis membaca "Hanya admin…". |
| src/app/api/hrd/psikotes/norma/route.ts:126, src/app/api/hrd/psikotes/tafsir/route.ts:78, src/app/api/hrd/psikotes/tes/route.ts:27, src/app/api/hrd/results/[resultId]/recalculate/route.ts:25 +5 lagi (psikotes/video:23, cfit/gambar:19, cfit/kunci:22, norma/[id]/csv:21, tafsir/[id]/berkas:16) | Hanya admin yang bisa mengubah norma. / … mengubah tafsir. / … menghitung ulang hasil. / Hanya admin yang boleh mengganti gambar soal. / … (status 403) | (teks 403 tidak diubah) + cabang 401 baru → `PESAN_SESI_HABIS` | Baris baru, pola yang sama: `getApiAdminUser()` null juga saat sesi habis, dan tombolnya hanya tampil ke admin (`bolehUbah`), jadi 403 ini paling sering dibaca admin yang sesinya habis. Pisahkan guard seperti baris lowongan. Dua route cfit memakai "boleh", yang lain "bisa": samakan ke "bisa" kalau sekalian disentuh. |
| src/app/api/hrd/kiriman/route.ts:190, src/app/api/hrd/screening/form/route.ts:56, src/app/api/hrd/screening/tautan/route.ts:62, src/app/api/hrd/screening/dokumen/[akarId]/route.ts:49 +17 lagi | Data tidak valid. | → `PESAN_GAGAL_MENYIMPAN` | Skema zod di route ini tidak punya pesan sendiri, jadi pesan zod bawaan berbahasa Inggris ("String must contain at most…") dan tidak boleh diteruskan. Lokasi lain: departemen:21, psikotes/norma:130, tafsir:81, tes:31, video:27, form/[id]:66, jawaban/[id]:72, jenis-form:38, naskah:36, naskah/[id]:37, tautan/[id]:58, cabut-tautan:19, penilaian:44, wa-interview:96, template-wa:83, template-wa/[id]:14. [P6-dicek] route yang SUDAH meneruskan `issues[0]?.message` (hasil-massal:53, lamaran/impor:37, lamaran/manual:134, kirim-hasil:169) bisa menampilkan pesan Inggris kalau yang gagal kolom tanpa pesan. Usul helper di galat-klien.ts: `pesanIsian(error, cadangan)` yang meneruskan pesan hanya kalau berbeda dari `z.defaultErrorMap(issue, { defaultError: '' }).message`. |
| src/app/api/hrd/lamaran/[id]/route.ts:290, src/app/api/hrd/lowongan/[id]/route.ts:255 | Data tidak valid. | `pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN)` (pesan zod Indonesia diteruskan, selain itu → `PESAN_GAGAL_MENYIMPAN`) | Skemanya punya pesan Indonesia: 'Alamat tamu tidak sah.' (lamaran/[id]:240), 'Tanggal harus berbentuk YYYY-MM-DD.' (lowongan/[id]:33). `issues[0]?.message` mentah tidak aman di sini karena kolom lain di skema yang sama tanpa pesan. |
| src/app/api/hrd/sessions/[sessionId]/route.ts:358 | Payload tidak valid. | `pesanIsian(parsed.error, PESAN_GAGAL_MENYIMPAN)` | Skema punya 'Format waktu tidak dikenali.' (:140) dan 'Alamat pewawancara tidak sah.' (:147), yang sekarang tertelan. |
| src/app/api/hrd/results/[resultId]/review/route.ts:19 | Payload tidak valid. | → `PESAN_GAGAL_MENYIMPAN` | Skema tanpa pesan sendiri. |
| src/app/api/hrd/departemen/route.ts:30, src/app/api/hrd/departemen/route.ts:48, src/app/api/hrd/screening/form/[id]/route.ts:134, src/app/api/hrd/screening/naskah/[id]/route.ts:116 +1 lagi (jenis-form:73) | Tindakan gagal. (status 400) | → `PESAN_GALAT_SERVER` | [P6-dicek] cabang ini menelan semua galat yang bukan `DepartemenError`/`ScreeningError`, termasuk galat Prisma, dengan status 400. galat-klien.ts menetapkan galat server = 500 + log. Usul ganti ke pola route lain: `const galat = galatKlien(error, PESAN_GALAT_SERVER); status: galat.internal ? 500 : 400`. |
| src/app/api/hrd/kiriman/route.ts:332, src/app/api/hrd/lamaran/[id]/route.ts:1152, src/app/api/hrd/lowongan/[id]/route.ts:594, src/app/api/hrd/screening/form/route.ts:89 +6 lagi (form/[id]:111, jawaban/[id]:95, jenis-form:48, naskah:49, naskah/[id]:79, tautan:218) | `galatKlien(error, 'Tindakan gagal.')` | `galatKlien(error, PESAN_GALAT_SERVER)` | Rendah P8, fokus koordinator. Cadangan ini hanya tampil kalau yang dilempar bukan `Error` atau pesannya kosong, jadi jarang terbaca. `scripts/cek-lingkungan.ts:318` dan `uji/audit/galat-bocor.ts:25` memakai 'Tindakan gagal.' sebagai argumen ujinya sendiri, tidak memeriksa route, jadi aman. |
| src/app/api/hrd/sessions/[sessionId]/route.ts:996, src/app/api/hrd/simulasi/route.ts:66, src/app/api/hrd/screening/dokumen/[akarId]/route.ts:83 | `galatKlien(error, 'Aksi gagal.')` / `'Terjadi kesalahan.'` / `'Gagal menyimpan.'` | `galatKlien(error, PESAN_GALAT_SERVER)` | Sama dengan baris di atas. |
| src/app/api/hrd/lamaran/sync/route.ts:29, src/app/api/hrd/surat/[id]/route.ts:59 | `galatKlien(error, 'Penarikan gagal.')` / `'Pengiriman ulang gagal.'` | (tidak diubah) | Menyebut hal khusus, sesuai aturan di galat-klien.ts ("pesan yang menyebut hal KHUSUS tetap ditulis di tempatnya"). Kalau mau langkah: "Penarikan email gagal. Coba lagi." dan "Pengiriman ulang gagal. Coba lagi." |

##### Progress rekrutmen: kirim link, Lolos CV, Tidak lolos

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/api/hrd/kiriman/route.ts:573 | Prescreening lewat WhatsApp hanya lewat WhatsApp. | Prescreening ini hanya bisa dikirim lewat WhatsApp. | Panjang sama. Muncul kalau jenis `PRESCREENING_WA` dikirim dengan saluran email (biasanya panggilan langsung atau halaman basi). |
| src/lib/lamaran-aksi.ts:291 | Lowongan ini memakai prescreening, dan keputusannya belum dicatat untuk kandidat ini. Kirim prescreening dari tab Lolos CV dulu — link psikotes baru bisa diterbitkan setelah diputuskan "Lanjut ke psikotes". | Keputusan prescreening kandidat ini belum dicatat. Kirim prescreening dari tab Lolos CV, lalu pilih “Lanjut ke psikotes”. | [P6-dicek] usulan lama "Prescreening kandidat ini belum dikirim" bisa salah: cabang ini (`pre === null`) juga kena kalau HRD mengirim WA dari ponselnya sendiri tanpa membuka lewat aplikasi (baris `PRESCREENING_WA` baru dibuat saat WA dibuka atau keputusan dicatat). Tombol "Lanjut ke psikotes" ada di CatatKeputusanWa.tsx:180 dan TinjauJawaban.tsx:97. |
| src/lib/lamaran-aksi.ts:292 | Prescreening kandidat ini belum diputuskan lanjut. Catat keputusannya di tab Lolos CV dulu — link psikotes baru bisa diterbitkan setelah diputuskan "Lanjut ke psikotes". | Prescreening kandidat ini belum diputuskan lanjut. Pilih “Lanjut ke psikotes” di tab Lolos CV dulu. | |
| src/lib/lamaran-aksi.ts:217 | Lamaran ini sudah pernah dibuatkan link. Kalau linknya hilang, terbitkan link baru dari halaman sesinya — jangan membuat sesi kedua untuk orang yang sama. | Lamaran ini sudah punya link tes. Muat ulang halaman, lalu pakai “Lihat link tes” di tab Psikotes. | Tombol "Lihat link tes" ada di LamaranList.tsx:1420. Muncul kalau halamannya basi (HRD lain sudah membuat link) atau "Pakai lamaran ini" di Input lamaran untuk lamaran yang sudah bersesi. |
| src/lib/lamaran-aksi.ts:360 | Lamaran ini baru saja dibuatkan link oleh permintaan lain. Muat ulang halaman — jangan membuat sesi kedua untuk orang yang sama. | Lamaran ini baru saja dibuatkan link, mungkin oleh HRD lain. Muat ulang halaman. | Bisa juga karena tombol tertekan dua kali, tapi "HRD lain" yang perlu tahu. uji/audit/race-sesi.ts tidak memeriksa bunyinya. |
| src/lib/lamaran-aksi.ts:629 | Lamaran ini baru saja dijadwalkan oleh permintaan lain. Muat ulang halaman — jangan membuat sesi kedua untuk orang yang sama. | Lamaran ini baru saja dijadwalkan, mungkin oleh HRD lain. Muat ulang halaman. | |
| src/lib/lamaran-aksi.ts:318 | Lowongan untuk lamaran ini belum punya paket tes yang aktif. Susun paketnya di Rincian lowongan — link tanpa tes adalah sesi yang tidak bisa diselesaikan siapa pun. | Lowongan kandidat ini belum punya paket tes. Susun paketnya di Rincian lowongan, lalu kirim lagi. | Kata "aktif" dibuang: tes yang dimatikan sudah ditolak lebih dulu oleh `tolakTesMati()` (lamaran-aksi.ts:310), jadi cabang ini berarti paketnya kosong. |
| src/lib/tidak-lolos.ts:93 | Kandidat ini mengundurkan diri — batalkan dulu kalau keliru. | Kandidat ini mengundurkan diri. Kalau keliru, pakai “Batalkan mengundurkan diri” dulu. | Tampil sebagai alasan butir Tidak lolos yang mati di menu ⋯, jadi "di menu ⋯" tidak perlu ditulis. Lebih panjang karena menambah nama tombol (LamaranList.tsx:1725). |
| src/lib/hasil-user.ts:473–475 | `Yang tercentang berasal dari ${unik.length} lowongan yang berbeda. ` + 'Penerima hasil melekat pada lowongan, jadi kirimkan satu lowongan pada satu waktu — ' + 'saring dulu lewat kolom Posisi.' | `Yang tercentang berasal dari ${unik.length} lowongan yang berbeda. ` + 'Kirim satu lowongan sekali jalan. Saring dulu lewat pilihan Posisi di atas tabel.' | [P6-dicek] "kolom Posisi" basi: saringan posisi ada di baris saringan di atas tabel (LamaranList.tsx:3055 `<label htmlFor="saring-posisi">Posisi`). Terkunci sebagian: `scripts/cek-hasil-user.ts:359` mencari "2 lowongan" (tetap lewat `${unik.length} lowongan`) dan :363 mencari "posisi" setelah `toLowerCase()` (tetap lewat "Posisi"). |
| src/lib/kiriman.ts:708 | Butir ini disiapkan akun HRD lain — antrean adalah pekerjaan orang yang menyiapkannya. | Butir ini disiapkan HRD lain. Hanya dia yang bisa mengirimnya. | Benar menurut `periksaButir()` (kiriman.ts:707, `b.olehId !== olehId`). Usulan lama "atau kirim ulang dari tab kandidatnya" tidak dipakai karena belum dicek apakah itu membuat butir ganda. |
| src/app/api/hrd/lamaran/[id]/route.ts:623, :683, :790 | `Tidak lolos di tahap ${tabLamaranLabel[tahapKeluar].text}` / `Dicadangkan di tahap ${tabLamaranLabel[tahapCadangan].text}.` / `Kandidat mengundurkan diri di tahap ${tabLamaranLabel[tahapKeluar].text}.` | (tidak diubah) | Sudah diterapkan (commit `ddd6b5e`, label tab di riwayat sesi). Baris COPY_AUDIT ini basi. |

##### Halaman sesi & keputusan setelah tes

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/sessions.ts:705 | Kandidat ini belum menyelesaikan satu test pun. Keputusan lanjut/tidak sebaiknya diambil setelah ada hasil yang bisa dibaca. | Kandidat ini belum menyelesaikan satu tes pun. Keputusan baru bisa diambil setelah ada hasilnya. | [P6-dicek] "sebaiknya" terbaca seperti saran, padahal keputusan ditolak (`throw` di sessions.ts:704). |
| src/lib/sessions.ts:117 | `Test tidak ditemukan atau tidak aktif: ${missing.join(', ')}` | `Tes ini sedang dimatikan atau tidak ada: ${missing.join(', ')}. Nyalakan di Psikotes → Tes, lalu ulangi.` | Lebih panjang karena menambah langkah. `missing` berisi KODE tes (mis. KRAEPELIN_KOTAK). Kalau mau nama: baca `testDefinition` tanpa saringan `isActive` lalu pakai `sebutanTesHrd(nama, kode)`. Jarang tampil: `tolakTesMati()` dan simulasi.ts:97 sudah menolak lebih dulu, jadi ini hanya kena saat balapan. Tab "Tes" ada di psikotes/page.tsx:50. |
| src/lib/sessions.ts:568, src/app/api/hrd/sessions/[sessionId]/route.ts:637 | Test tidak ditemukan. / Test tidak ditemukan pada sesi ini. | Tes tidak ditemukan di sesi ini. Muat ulang halaman. | Rendah P10. Sedikit lebih panjang karena menambah langkah. |
| src/lib/sessions.ts:334 | Sesi ini sudah selesai — memperpanjang link tidak ada gunanya. | Sesi ini sudah selesai. Linknya tidak perlu diperpanjang. | Rendah P10. |
| src/lib/sesi-buka.ts:78 | Sesi ini dibatalkan, bukan kedaluwarsa. Aktifkan kembali dulu di halaman sesinya — membatalkan dan kedaluwarsa dua hal yang berbeda, dan yang ini keputusan seseorang. | Sesi ini dibatalkan, bukan kedaluwarsa. Tekan “Aktifkan kembali” di halaman sesinya dulu. | Terkunci sebagian: `scripts/cek-sesi-buka.ts:134` mencari "dibatalkan" (tetap). Tombol "Aktifkan kembali" ada di SessionActions.tsx:124. |
| src/lib/sesi-buka.ts:97 | Seluruh test pada sesi ini sudah dikerjakan atau waktunya sudah habis. Membukanya kembali berarti memberi satu orang waktu tambahan pada angka yang dibandingkan dengan orang lain. Kalau kandidat memang perlu mengulang, buatkan sesi baru — hasil lamanya tetap tersimpan. | Semua tes di sesi ini sudah selesai atau habis waktunya, jadi tidak bisa dibuka kembali. Mengulang tes butuh sesi baru, hubungi administrator. | Terkunci sebagian: `scripts/cek-sesi-buka.ts:124` mencari "sesi baru" (tetap). [P6-dicek] "buatkan sesi baru" tidak bisa dilakukan HRD dari layar: `terbitkanLinkTes()` menolak lamaran yang sudah punya `testSessionId` (lamaran-aksi.ts:216), dan panel pembuat link di halaman Kandidat sudah tidak ada. CLAUDE.md: "Sesi tes KEDUA sengaja tidak dibuat … biarkan ditangani orang". Alternatif untuk satu tes: "Tambah waktu" di halaman sesi, kecuali tes berwaktu per bagian (`tambahWaktuDitolak`). |
| src/lib/sesi-buka.ts:165 | `Paling lama ${MAKS_HARI_BUKA} hari dari sekarang. Link tes yang berlaku bertahun-tahun bukan link yang dijaga siapa pun.` | `Paling lama ${MAKS_HARI_BUKA} hari dari sekarang. Pilih tanggal yang lebih dekat.` | Rendah P6. |
| src/lib/pipeline.ts:234–235 | Alasan wajib dipilih untuk penawaran yang ditolak — itu justru bagian paling berguna dari catatan ini. | Pilih alasan kandidat menolak penawaran. | Rendah P5, P6. |

##### Pengaturan lowongan & pustaka dokumen

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/screening-store.ts:284–286 | `Naskah ini masih dipakai ${baris._count.lowongan} lowongan. Lepaskan dulu di halaman ` + 'Lowongan — kalau dihapus sekarang, lowongan itu kehilangan naskahnya tanpa ada yang ' + 'memberi tahu, dan tautan screening-nya berhenti bisa diterbitkan.' | `SoW ini masih dipakai ${baris._count.lowongan} lowongan. Lepaskan dulu di Rincian lowongan, atau pakai “Hapus naskah”.` | [P6-dicek] (1) "halaman Lowongan" sudah jadi Rincian lowongan (`/hrd/pengaturan-lowongan/[id]`). (2) "tautan screening-nya berhenti bisa diterbitkan" salah sejak SoW opsional 28 Agu 2026: `PaketScreening.halangan` selalu kosong (screening-paket.ts). Pesan ini dari `hapusVersiNaskah()`; "Hapus naskah" (NaskahManager.tsx:483, `hapusKeluargaNaskah`) melepaskan lowongannya sendiri. |
| src/lib/screening-store.ts:866–867 | `Form ini masih dipakai ${form._count.paketLowongan} lowongan. Lepaskan dulu di halaman ` + 'Lowongan, atau hapus seluruh formnya sekaligus.' | `Dokumen ini masih dipakai ${form._count.paketLowongan} lowongan. Lepaskan dulu di Rincian lowongan, atau pakai “Hapus dokumen”.` | [P6-dicek] "halaman Lowongan" basi (pemetaan di Rincian lowongan). Layar menyebutnya "dokumen" dan tombolnya "Hapus dokumen" (DaftarDokumen.tsx:478). |
| src/lib/gabung-lowongan.ts:110–114 | 'Tidak bisa digabung: user peminta yang sama sudah dikirimi tautan hasil kandidat yang sama dari KEDUA lowongan — ' + `${bentrok.join('; ')}. Salah satu tautan harus dicabut lebih dulu, dan itu keputusan orang, bukan program. ` + 'Nonaktifkan user tersebut di salah satu lowongan, lalu gabungkan lagi.' | 'Tidak bisa digabung. User peminta yang sama sudah menerima link hasil kandidat yang sama di kedua lowongan: ' + `${bentrok.join('; ')}. Hubungi administrator untuk menggabungkannya.` | [P6-dicek] langkah lama tidak menyelesaikan bentroknya: `gabungPosisi()` membaca semua `resultLink` tanpa saringan `revokedAt` (posisi.ts:226–237), dan `rencanaGabungUser()` mencocokkan user lewat email tanpa melihat `isActive` (gabung-lowongan.ts:60–77). Menonaktifkan hanya mengisi `revokedAt`, barisnya tetap, jadi penggabungan tetap ditolak. Tidak ada tombol yang menghapus tautan hasil. Ini bug, bukan cuma teks: perlu keputusan apakah tautan yang sudah dicabut boleh diabaikan saat menggabung. `scripts/cek-lowongan.ts:437` mencari nama kandidat & alamat di pesan (tetap lewat `${bentrok…}`). Isi `bentrok` sendiri masih memakai em dash (`${kandidat} — ${nama}`, gabung-lowongan.ts:104). |

##### Psikotes, simulasi, mailbox, akun

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/lib/simulasi.ts:98–100 | `Test berikut tidak aktif, jadi tidak bisa dicoba: ${hilang.join(', ')}. ` + 'Nyalakan dulu di halaman Test & norma.' | `Tes berikut sedang dimatikan, jadi tidak bisa dicoba: ${hilang.join(', ')}. ` + 'Nyalakan dulu di Psikotes → Tes.' | [P6-dicek] halaman "Test & norma" tidak ada lagi; tab "Tes" di Psikotes (psikotes/page.tsx:50). `hilang` masih berisi kode tes (P9), lihat catatan sessions.ts:117. |
| src/lib/mailbox.ts:205–206 | Pengaturan mailbox belum lengkap. Isi IMAP_HOST, IMAP_USER, dan IMAP_PASSWORD di environment variable, lalu jalankan ulang. | Pengaturan mailbox belum lengkap. Minta administrator mengisi pengaturan IMAP, lalu tarik email lagi. | HRD yang menekan "Tarik email sekarang" tidak bisa mengisi env. Nama env tetap ada di keterangan InputLamaran.tsx:246 untuk yang memasangnya. `scripts/cek-mail.ts:83` punya kalimat sendiri, tidak memeriksa ini. |
| src/lib/hitung-ulang.ts:572–573 | `Hitung ulang oleh ${nama} (rentang ${terbuka.dari} s.d. ${terbuka.sampai}) belum selesai. ` + 'Lanjutkan jalan itu, atau tunggu sampai selesai.' | `Hitung ulang oleh ${nama} (rentang ${terbuka.dari} s.d. ${terbuka.sampai}) belum selesai. ` + 'Tekan “Lanjutkan hitung ulang”, atau tunggu sampai selesai.' | Rendah P10. Tombolnya JalanHitungUlang.tsx:41. |
| src/lib/hitung-ulang.ts:117 | Hasil sesi simulasi tidak pernah dihitung — angkanya tidak milik siapa pun. | Hasil simulasi tidak dihitung, jadi tidak bisa dihitung ulang. | Rendah P6. |
| src/lib/validation.ts:154 | Jangan pakai password bawaan | Password tidak boleh diawali changeme. | Rendah P6. [P6-dicek] yang ditolak hanya password berawalan "changeme" (`/^changeme/i`, validation.ts:154), bukan "password bawaan" umum. Lebih panjang 11 huruf karena menyebut aturannya. Tampil di Akun saya dan Pengguna (route meneruskan `issues[0].message`). `scripts/set-password.ts:51` punya kalimat terminalnya sendiri, tidak diubah. |

#### Kotak

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|

## Area E1 · Pengaturan lowongan, Dokumen, Template pesan

> Teks: 70 baris · Kotak: 48 (URGEN 18, TIDAK URGEN 28, TIDAK PERLU 2) + 11 baris kotak galat/kabar sesaat (didaftar, tidak dihitung) · [P6-dicek]: 25
>
> Cakupan: semua baris **sedang** E1, baris **rendah** ber-P5/P6/P10. Baris rendah yang hanya P4 dan/atau P8 di luar cakupan, kecuali teksnya ada di dalam kotak yang ditinjau (lihat tabel Kotak). Bagian E1 di COPY_AUDIT.md tidak punya kalimat ringkasan "Ada ±N temuan rendah lain". Nomor baris di bawah dicek ke kode sekarang (cocok dengan audit, kecuali disebut).

#### Teks

##### Lintas halaman — pesan gagal cadangan

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:309, src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:60, src/app/hrd/lowongan/PilihDepartemen.tsx:96, src/app/hrd/lowongan/UserLowongan.tsx:142, src/app/hrd/screening/DaftarDokumen.tsx:172, src/app/hrd/screening/NaskahManager.tsx:169 | `json.message ?? 'Tindakan gagal.'` | `json.message ?? PESAN_GAGAL_MENYIMPAN` → `PESAN_GAGAL_MENYIMPAN` | Hanya cadangan kalau server tidak mengirim pesan. Di KelolaLowongan, DaftarDokumen, dan NaskahManager cadangan ini juga dipakai untuk tutup/gabung/hapus; bunyi "Belum tersimpan. Coba lagi…" tetap benar karena perubahannya memang belum terjadi. Di Rincian lowongan pesannya tersambung ke kalimat :357 ("… gagal: Belum tersimpan. …"). Lebih panjang dari aslinya karena menambah langkah (boleh untuk pesan error). `'Tindakan gagal.'` di uji/audit/galat-bocor.ts:25 dan scripts/cek-lingkungan.ts:318 adalah argumen uji `galatKlien()`, bukan teks layar ini, jadi tidak terpengaruh. |

##### Rincian lowongan (`/hrd/pengaturan-lowongan/[id]`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:816 | Pustaka formulir masih kosong. Tautannya tetap sah — isinya empat isian baku. | Pustaka masih kosong. Formulir tetap terkirim, isinya isian baku saja. | [P6-dicek] formulir data diri punya **lima** isian baku (nama, email, WhatsApp, jenjang, posisi): `isianBakuUntuk('FORM')`, src/lib/screening.ts:79. Angkanya sengaja tidak ditulis supaya tidak basi lagi. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:648 | **Belum ada template — belum bisa dikirimi prescreening.** | **Belum ada template, prescreening belum bisa dikirim.** | CLAUDE.md (bagian Pengaturan lowongan — Tahap H2) mengutip bunyi lama "Belum ada template — belum bisa dikirimi prescreening"; ikut disesuaikan. Tidak dicek uji (uji/screenshot/foto-pengaturan.ts:329 hanya keterangan foto). Tampilannya lihat tabel Kotak. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:650 | 'Soal prescreening sudah dipasang, jadi pelamar lowongan ini TERTAHAN di tab Lolos CV (berlencana) sampai templatenya ditulis.' | 'Soal sudah dipasang, jadi pelamarnya tertahan di tab Lolos CV sampai template ditulis.' | Huruf besar dan "(berlencana)" dibuang. Lencananya sudah terlihat di Progress rekrutmen. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:651 | 'Tanpa soal prescreening dan tanpa template, tahap Lolos CV dilewati: pelamar lowongan ini langsung tampil di tab Psikotes.' | 'Tanpa soal dan template, pelamar melewati Lolos CV. Tujuannya ada di Perjalanan pelamar.' | [P6-dicek] tanpa paket psikotes, pelamar masuk Tes teknis atau Interview, bukan Psikotes: `tujuanSetelahLolosCv()` → `tahapLamaran()`, src/lib/tahap.ts:682. Kartu "Perjalanan pelamar" di kanan sudah menghitungnya dengan aturan yang sama. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:783 | Ada tes yang sedang **dimatikan** — pembuatan link akan menolaknya: link baru untuk kandidat lowongan ini tidak bisa terbit. Nyalakan tesnya, atau keluarkan dari paket. | Ada tes yang **dimatikan**, jadi link psikotes lowongan ini tidak bisa dibuat. Nyalakan tesnya, atau keluarkan dari paket. | Dicek benar: tes mati menolak seluruh link (src/lib/lamaran-aksi.ts:310, src/lib/sessions.ts:1048). Tampilannya turun jadi baris amber (lihat Kotak). |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:369 | `Tersimpan. Nama lowongan sekarang “${namaBaru}” — email baru yang subjeknya masih menulis “${lowongan.nama}” berhenti cocok.` | `Tersimpan. Nama lowongan sekarang “${namaBaru}”. Email baru bersubjek “${lowongan.nama}” tidak cocok lagi ke lowongan ini.` | Dicek benar: `cocokkanPosisi()` mencocokkan slug nama (src/lib/posisi.ts:72). Cabang lain 'Perubahan tersimpan.' terkunci uji, tidak disentuh. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:593 | — berubah dari “{lowongan.nama}”. Email baru yang subjeknya masih menulis nama lama berhenti cocok; lamaran yang sudah terhubung tidak terpengaruh. | {' '}(berubah dari “{lowongan.nama}”). Email baru bersubjek nama lama tidak cocok lagi. Lamaran yang sudah masuk tidak terpengaruh. | Sambungan setelah "Nama lowongan: **X**". |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:357 | `${tersimpan.join(' dan ')} sudah tersimpan, tetapi ${l.nama} tertahan: ${gagal}` | `${tersimpan.join(' dan ')} sudah tersimpan, tapi ${l.nama} gagal: ${gagal}` | "tertahan" tidak bilang apa yang terjadi. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:438 (jendela Paket psikotes berubah) | **{n} kandidat** lowongan ini sudah menerima link psikotes dan tesnya belum selesai. Mereka **TIDAK ikut berubah** — tetap mengerjakan paket lama: | **{sesiBerjalan.jumlah} kandidat** lowongan ini sudah menerima link psikotes dan belum selesai. Mereka **tetap mengerjakan paket lama**: | Huruf besar dibuang. Paragraf penutup jendela ini lihat Kotak (:453). |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:607 | Yang berhak menerima hasil kandidat lowongan ini lewat tautan tanpa login, dan yang diundang lebih dulu sebagai tamu interview. | Penerima hasil kandidat lewat link tanpa login. Yang ikut interview otomatis tercentang sebagai tamu. | Dicek: `ikutInterview` jadi centang bawaan di InterviewLangsung dan mengisi tamu jadwal pertama (`tamuBawaan`, JadwalInterview). "diundang lebih dulu" kabur. |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:765 | Belum ada test yang terdaftar. | Belum ada tes yang terdaftar. | |

##### Rincian lowongan — buka/tutup, hapus, gabung (`KelolaLowongan`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:170 (penegasan Tutup, ada kandidat berjalan) | **{n} kandidat** lowongan ini masih berjalan. Menutupnya **tidak menghentikan** proses mereka — tes, interview, dan penawaran tetap jalan — tapi barisnya di Progress rekrutmen akan bertanda **“lowongan ditutup”**, dan lowongan ini berhenti diusulkan untuk lamaran baru. | **{berjalan} kandidat** lowongan ini masih berjalan. Proses mereka tetap jalan, tapi barisnya di Progress rekrutmen diberi tanda **“lowongan ditutup”**. | Frasa "lowongan ini masih berjalan" dipertahankan (uji/akhir/akhir.spec.ts:264). [P6-dicek] "berhenti diusulkan untuk lamaran baru" mudah dibaca keliru: lamaran email yang subjeknya memakai nama lowongan ini tetap terpetakan otomatis, karena `cocokkanPosisi()` (src/lib/posisi.ts:72) tidak menyaring `isActive`. Yang berhenti hanya pilihan posisi di layar (`opsiLowongan`). |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:177 (penegasan Tutup, tanpa kandidat berjalan) | Tutup lowongan **{nama}**? Lowongan ini berhenti diusulkan untuk lamaran baru dan hilang dari pilihan posisi. Tidak ada kandidat yang sedang berjalan. | Tutup lowongan **{nama}**? Lowongan ini hilang dari pilihan posisi. | Tidak ada baris audit sendiri, tapi satu kotak dengan :170 dan alasan [P6-dicek] yang sama. Regex /Tutup lowongan .*\?/ (uji/peringatan/01-penegasan.spec.ts:184) tetap cocok. "Tidak ada kandidat yang sedang berjalan" dibuang: cabang ini hanya muncul kalau memang tidak ada. |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:212 | **Tidak bisa dihapus.** Ada **{lamaran} lamaran** dan **{sesi} kandidat** yang menunjuk lowongan ini. Yang benar: **tutup** lowongannya lewat saklar — data lamanya utuh dan bisa dibuka lagi. Kalau ini lowongan yang sama dengan yang lain, pakai **Gabungkan**. | **Tidak bisa dihapus**: ada **{lamaran} lamaran** dan **{sesi} kandidat** di lowongan ini. Tutup saja lowongannya, atau pakai **Gabungkan** kalau sama dengan lowongan lain. | Tampil jadi baris abu + tombol Mengerti (lihat Kotak). |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:226 | Seluruh lamaran, kandidat, catatan prescreening, user peminta beserta tautan hasilnya, dan template **{nama}** dipindahkan ke lowongan yang dipilih, lalu **{nama}** dihapus. Paket tes, dokumen, SoW, departemen, dan anggaran yang berlaku milik lowongan **tujuan**. **Tidak bisa dibatalkan.** | Lamaran, kandidat, user peminta, dan template **{nama}** pindah ke lowongan tujuan, lalu **{nama}** dihapus beserta pengaturannya. **Tidak bisa dibatalkan.** | Dicek ke `gabungPosisi()`: paket tes, dokumen, SoW, departemen, dan anggaran asal hilang bersama barisnya, jadi "dihapus beserta pengaturannya". Catatan prescreening dan tautan hasil tetap disebut angkanya di pratinjau di bawahnya ("Ikut pindah ke …", dicek uji/f1f2/01-gabung.spec.ts, tidak diubah). |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:151 | Buka lagi lowongan **{nama}**? Lowongan ini kembali muncul di pilihan posisi dan ditawarkan lagi saat memilih posisi kandidat. | Buka lagi lowongan **{nama}**? Lowongan ini muncul lagi di pilihan posisi. | Kalimat kedua lama mengulang hal yang sama. Regex /Buka lagi lowongan .*\?/ (01-penegasan.spec.ts:189) tetap cocok. |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:281 | Sudah ada di tujuan (alamat sama) — digabung jadi satu baris, izin “ikut interview” &amp; “terima hasil” diambil yang paling luas: {p.userDigabung.join(', ')}. | Sudah ada di tujuan dengan email sama, jadi digabung. Izinnya memakai yang paling luas: {p.userDigabung.join(', ')}. | P10 "jadi satu baris". |

##### Tab Lowongan (kartu, user peminta)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/lowongan/IsiLowongan.tsx:163 | (ringkas) {n} lowongan yang masih dibuka belum dirinci. (isi) Daftar ini terbentuk sendiri dari ketikan di subjek email, jadi isinya masih berupa nama gabungan seperti “Staff IT”. Memecahnya jadi **jenjang jabatan** + **posisi** hanya bisa dilakukan orang — lewat tombol Rincian. | {belumRinci} lowongan yang dibuka belum punya jenjang dan posisi. Isi lewat **Rincian lowongan**. | [P6-dicek] sejak 31 Agustus 2026 lowongan hanya lahir lewat `POST /api/hrd/lowongan` dengan jenjang + posisi wajib; `cocokkanPosisi()` tidak membuat lowongan lagi. Tombolnya bernama "Rincian lowongan" (LowonganManager.tsx:266). Tampil satu baris, bukan kotak (lihat Kotak). |
| src/app/hrd/lowongan/IsiLowongan.tsx:178 | Prescreeningnya tetap dipakai, tapi belum bisa dikirim tanpa template pesan — pelamarnya tertahan di tab Lolos CV: {…}. Tulis templatenya di halaman **Template pesan**, atau pilih “Lewat aplikasi” di Rincian lowongannya. | Pelamarnya tertahan di tab Lolos CV: {soalTanpaTemplate.map((b) => b.nama).join(', ')}. Tulis templatenya di **Template pesan**, atau pilih “Lewat aplikasi” di Rincian lowongan. | Kalimat pertama lama mengulang judul kotaknya. Judul kotak (ringkas) lihat Kotak. |
| src/app/hrd/lowongan/UserLowongan.tsx:176 | Belum ada. Selama daftar ini kosong, hasil tes lowongan ini tidak bisa dikirim ke siapa pun, dan tidak ada tamu interview yang diisikan lebih dulu. | Belum ada user. Hasil tes belum bisa dikirim ke siapa pun, dan tamu interview tidak terisi otomatis. | P10 "diisikan lebih dulu". |
| src/app/hrd/lowongan/UserLowongan.tsx:385 | Pilihan “Terima hasil” jadi centang bawaan saat HRD mengirim hasil; tetap bisa diubah saat mengirim. Mencabut centangnya juga menghapus bagian itu dari tautan hasil yang sudah terkirim ke orang itu. **Formulir data diri tidak pernah dikirim ke user**, dan dari prescreening yang terbaca hanya keputusan serta sikap SoW — catatan HRD tidak ikut. Setiap centang tersimpan langsung, tidak ikut tombol “Simpan perubahan”. | Centang langsung tersimpan, tanpa “Simpan perubahan”. “Terima hasil” jadi pilihan bawaan saat mengirim hasil. | Nomor baris audit :388 (teksnya mulai :385). Yang dibuang: akibat mencabut centang (sudah tertulis di kotak penegasan cabut, :256), "formulir data diri tidak pernah dikirim" (sudah di Rincian langkah 5, RincianLowongan.tsx:836), isi prescreening yang dibaca user (pindah ke ⓘ, lihat Kotak). Dicek benar: centang "Terima …" mengisi pilihan bawaan panel kirim (`bagianBawaanUser()`). |
| src/app/hrd/lowongan/LowonganManager.tsx:220 | dibuka tanpa batas | tanpa tanggal buka | [P6-dicek] cabang ini dipakai saat `b.openAt` kosong, jadi artinya tanggal buka belum diisi, bukan "tanpa batas tutup". |

##### Tab Dokumen — daftar, penyunting, coba isi

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/screening/DaftarDokumen.tsx:265 | Tes teknis dikerjakan kandidat lewat tautan aplikasi setelah psikotes, lalu dipasang ke lowongan di Rincian lowongan. | Tes teknis disusun di sini, lalu dipasang di Rincian lowongan. Kandidat mengerjakannya setelah psikotes. | Urutan lama terbaca seolah kandidat yang memasang. |
| src/app/hrd/screening/DaftarDokumen.tsx:260 | Prescreening disusun di sini, lalu dipasang ke lowongan di Rincian lowongan. Lowongan bermode WhatsApp mengirimnya sebagai teks bernomor lewat penanda `{{pertanyaan}}`. | Prescreening disusun di sini, lalu dipasang di Rincian lowongan. Lowongan lewat WhatsApp mengirimnya sebagai teks lewat `{{pertanyaan}}`. | "bermode" kaku. Pilihan di Rincian lowongan berbunyi "Lewat WhatsApp". |
| src/app/hrd/screening/DaftarDokumen.tsx:622 (jendela Hapus versi) | **Versi ini sudah dikirim ke {n} kandidat.** Server akan menolak menghapusnya — pertanyaan yang mereka baca harus tetap bisa dibuka. Kalau tidak dipakai lagi, berlakukan versi lain. | **Versi ini sudah dikirim ke {hapusVersi.terkirim} kandidat, jadi tidak bisa dihapus.** Kalau tidak dipakai lagi, berlakukan versi lain. | Dicek benar: `hapusVersiForm()` menolak (src/lib/screening-store.ts:849). "Server" istilah program. |
| src/app/hrd/screening/DaftarDokumen.tsx:489 (jendela Buat …) | Judul ditanyakan lebih dulu; pertanyaannya disusun di halaman berikutnya. | Beri nama dulu. Pertanyaannya disusun di halaman berikutnya. | Kotaknya berlabel "Nama dokumen", bukan judul. |
| src/app/hrd/screening/DaftarDokumen.tsx:520 | Dibaca HRD saat memilih di Rincian lowongan{prescreening ? '.' : ', dan kandidat sebagai kepala bagian.'} | prescreening: Muncul di pilihan Rincian lowongan. / lainnya: Muncul di pilihan Rincian lowongan dan jadi judul bagian di halaman kandidat. | [P6-dicek] kecil: di mode aplikasi judul prescreening juga tampil sebagai judul bagian di /s/ (`IsiBagian`, src/app/s/[token]/FormScreeningKandidat.tsx:734). Kalimat prescreening dibiarkan pendek karena tidak boleh lebih panjang; rinciannya ada di penyunting (:616 di bawah). |
| src/app/hrd/screening/DaftarDokumen.tsx:756 (jendela Jenis form) | Jenis mengelompokkan formulir supaya enam bulan lagi masih terbaca untuk apa satu form disusun. Ia tidak mengubah apa yang ditanyakan ke kandidat. | Jenis hanya label pengelompok. Pertanyaan ke kandidat tidak berubah. | |
| src/app/hrd/screening/DaftarDokumen.tsx:684, src/app/hrd/screening/NaskahManager.tsx:918 | Namanya kami sebutkan setelah ini. | (dibuang) | Kabar sesudah hapus memang menyebut nama lowongan (DaftarDokumen.tsx:713, NaskahManager.tsx:318), jadi kalimat ini tidak menambah apa pun. Teks kotak lengkapnya lihat tabel Kotak. |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:339 | Draf tersimpan. Belum dikirim ke siapa pun — kandidat tetap menerima versi yang berlaku. | Draf tersimpan. Kandidat tetap menerima versi yang berlaku. | Awalan "Draf tersimpan." dipertahankan (uji/m1/m1.spec.ts:137). |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:484–485 | **Ada draf belum terbit** dari {X}, {waktu}. Yang tampil sekarang versi berlaku (v{n}). Menyimpan — draf maupun versi — menimpa draf itu. | **Ada draf belum terbit** dari {drafAwal.diubahOleh ?? 'HRD'}, {waktuTampil(drafAwal.diubahPada)}. Yang tampil versi berlaku (v{versiBerlaku}), dan menyimpan apa pun akan menimpa draf itu. | "Ada draf belum terbit" terkunci (uji/m1/m1.spec.ts). Tetap kotak (lihat Kotak). |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:444 | Lowongan bermode WhatsApp mengirim soal ini sebagai teks bernomor lewat penanda `{{pertanyaan}}`; mode lewat aplikasi mengirimnya sebagai tautan. | Lowongan lewat WhatsApp mengirim soal ini sebagai teks bernomor lewat `{{pertanyaan}}`. Mode aplikasi mengirimnya sebagai link. | |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:616 | Nama ini dibaca HRD saat memilih di Rincian lowongan; pada mode lewat aplikasi ia juga jadi kepala bagian di halaman kandidat. | Muncul di pilihan Rincian lowongan. Di mode aplikasi, juga jadi judul bagian di halaman kandidat. | |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:617 | Dibaca HRD saat memilih di Rincian lowongan, dan kandidat sebagai kepala bagian. | Muncul di pilihan Rincian lowongan dan jadi judul bagian di halaman kandidat. | |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:677 | Selalu ikut di setiap tautan dan tidak bisa dihapus — tanpa itu formulir kehilangan cara mengenali siapa yang mengisi. | Isian ini selalu ikut dan tidak bisa dihapus. | Alasan desain dibuang. Setiap baris di atasnya sudah bertulisan "Selalu". |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1176 | Kunci jawaban (opsional, hanya dibaca pada mode lewat aplikasi; tidak pernah menggugurkan) | Kunci jawaban (opsional, mode aplikasi saja). Hanya menghitung jawaban benar. | Dicek: kunci hanya menghasilkan "benar X dari Y" di Tinjau jawaban (`nilaiPilihanGanda()`), tidak pernah menggugurkan otomatis. "tidak pernah menggugurkan" lama tidak bilang siapa. |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1203 | tanpa kunci | Hapus kunci | [P6-dicek] ini tombol `onClick={() => ubah({ kunci: [] })}`, bukan keterangan keadaan. |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:1222 | Opsional; Google Drive, Docs, atau Sheets dengan akses “siapa saja yang punya tautan”. Tidak ada unggah berkas. | Opsional. Link Google Drive, Docs, atau Sheets dengan akses “Siapa saja yang memiliki link”. | Nama aksesnya disamakan dengan RincianLowongan.tsx:728 (nama menu di Google). "Tidak ada unggah berkas" dibuang: kotaknya jelas kotak link. |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx:203 | 'Selesai — simulasi terkirim' | 'Simulasi selesai' | [P6-dicek] tidak ada yang terkirim: `kirim()` hanya `setTerkirim()` di browser (CobaIsiKandidat.tsx:151), dan kotak ringkasan sendiri berbunyi "tidak ada yang terkirim". uji/screenshot/foto-susulan.ts:245 mencari /Simulasi selesai/, tetap cocok. |
| src/app/hrd/screening/IsiDokumen.tsx:58–68 (pop-up Cara kerja, paragraf 1–2) | Di sini disusun **soal prescreening**, **soal tes teknis**, dan **formulir data diri**. Lowongan mana memakai yang mana dipilih di **Rincian lowongan** (tab Lowongan → tombol Rincian), bersama paket psikotes dan tautan SoW-nya. / Prescreening lewat WhatsApp memakai soal dari sini lewat penanda `{{pertanyaan}}` di template pesan lowongan — pratinjaunya tampil di samping penyusun soal. Bunyi pesan lengkapnya diatur di halaman **Template pesan**. | (p1) Di sini disusun soal **prescreening**, **tes teknis**, dan **formulir data diri**. Lowongan mana memakai yang mana dipilih di **Rincian lowongan**. (p2) Prescreening lewat WhatsApp memakai soal ini lewat penanda `{{pertanyaan}}`. Bunyi pesannya diatur di **Template pesan**. | [P6-dicek] tombolnya "Rincian lowongan" (LowonganManager.tsx:266), bukan "Rincian". "bersama paket psikotes dan tautan SoW-nya" dan letak pratinjau dibuang (bukan urusan tab Dokumen, dan pratinjaunya terlihat sendiri). |

##### SoW lewat aplikasi (`NaskahManager`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/screening/NaskahManager.tsx:208–209 | 'Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. ' + 'Kalau lanjut, link tes akan kami kirim ke email Anda.' | 'Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. ' + 'Kalau lolos, kami akan menghubungi Anda.' | **Dibaca kandidat** (isi bawaan "Kalimat penutup" untuk naskah baru). [P6-dicek] sesudah prescreening tahap berikutnya bisa Tes teknis atau Interview (`tujuanSetelahLolosCv()`), dan link psikotes bisa lewat WhatsApp (JendelaKirim). Bawaan yang sama ada di **src/lib/screening-store.ts:87–88** (di luar area E1); keduanya harus diganti bersama. Naskah yang sudah tersimpan tidak ikut berubah. Tidak dicek uji/skrip (grep "Kalau lanjut, link tes" kosong). |
| src/app/hrd/screening/NaskahManager.tsx:318 | ` Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')} — lowongan itu sekarang tanpa naskah, dan tautan screening-nya belum bisa diterbitkan sampai dipilihkan naskah lain.` | ` Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')}. Prescreening lowongan itu tetap terkirim, tanpa SoW.` | [P6-dicek] naskah yang tidak dipilih atau belum terbit masuk `dilewati`, bukan `halangan` (src/lib/screening-paket.ts:143). Tidak berlaku sejak 28 Agustus 2026. |
| src/app/hrd/screening/NaskahManager.tsx:852–856 (jendela Hapus versi) | Ini versi yang **sedang berlaku**. Setelah dihapus, versi terbit tertinggi yang tersisa otomatis menggantikannya. Kalau tidak ada yang tersisa, naskah ini tidak punya versi berlaku sama sekali dan tautan screening yang memakainya berhenti bisa diterbitkan. | Ini versi yang **sedang berlaku**. Penggantinya versi terbit tertinggi yang tersisa, atau tanpa SoW kalau tidak ada. | [P6-dicek] sama dengan :318 (screening-paket.ts:143). |
| src/app/hrd/screening/NaskahManager.tsx:914–918 (jendela Hapus naskah) | **{n} lowongan memakai naskah ini** dan akan dilepaskan. Lowongan itu jadi tanpa naskah, dan tautan screening-nya **berhenti bisa diterbitkan** sampai dipilihkan naskah lain di halaman **Lowongan**. Namanya kami sebutkan setelah ini. | **{buang.lowongan} lowongan memakai naskah ini** dan akan dilepaskan. Prescreening lowongan itu tetap terkirim, tanpa SoW. | [P6-dicek] dua hal: link tetap terbit (screening-paket.ts:143), dan naskah dipilih di Rincian lowongan, bukan "halaman Lowongan". |
| src/app/hrd/screening/NaskahManager.tsx:896–900 (jendela Hapus naskah, sudah disetujui) | **{n} kandidat sudah menyetujui naskah ini,** jadi naskahnya tidak dihapus — hanya dikeluarkan dari pustaka. Jawaban yang sudah masuk tetap bisa dibuka apa adanya, lengkap dengan naskah yang mereka baca. Yang hilang cuma tempatnya di daftar ini dan pilihannya di halaman **Lowongan**. | **{disetujui} kandidat sudah menyetujui naskah ini,** jadi naskahnya hanya dikeluarkan dari pustaka. Naskah yang mereka baca tetap bisa dibuka. | [P6-dicek] "halaman Lowongan" sudah tidak ada (sekarang Rincian lowongan). Kalimat itu dibuang karena "dikeluarkan dari pustaka" sudah berarti hal yang sama. |
| src/app/hrd/screening/NaskahManager.tsx:350–352 | SoW (ketentuan kerja) adalah yang dibaca kandidat di akhir tautan prescreening, lalu disetujui atau tidak. Kumpulkan semuanya di sini — satu naskah bisa dipakai beberapa lowongan, dan tiap lowongan memilih naskah mana yang dikirim ke pelamarnya di halaman **Lowongan**. | SoW (ketentuan kerja) dibaca kandidat di akhir tautan prescreening, lalu disetujui atau tidak. Naskahnya dipilih per lowongan di **Rincian lowongan**. | [P6-dicek] "halaman Lowongan" → Rincian lowongan (CLAUDE.md, Tahap H2). |
| src/app/hrd/screening/NaskahManager.tsx:656 (jendela Draf SoW) | Inilah yang Anda baca saat memilih naskah di halaman **Lowongan**. Sebutkan untuk siapa naskah ini — “Ketentuan 2” tidak bisa dibedakan dari yang lain enam bulan lagi. | Judul ini muncul saat memilih naskah di **Rincian lowongan**. Sebutkan untuk siapa naskah ini. | [P6-dicek] sama. |
| src/app/hrd/screening/NaskahManager.tsx:972 (jendela Tambah SoW) | Sebutkan untuk siapa naskah ini. Judul inilah yang Anda baca saat memilih naskah di halaman **Lowongan** — “Ketentuan 2” tidak bisa dibedakan dari yang lain enam bulan lagi. | Sebutkan untuk siapa naskah ini. Judul ini muncul saat memilih naskah di **Rincian lowongan**. | [P6-dicek] sama. |
| src/app/hrd/screening/NaskahManager.tsx:500–503 | 'draf — belum bisa dibuka kandidat' / `versi ${v} — inilah yang diterima kandidat` / `versi ${v} — versi lama` | 'draf, belum bisa dibuka kandidat' / `versi ${versiDibaca.versi} · diterima kandidat` / `versi ${versiDibaca.versi} · tidak berlaku` | [P6-dicek] versi terbit yang belum diberlakukan bisa lebih baru dari yang berlaku (tombol "Terbitkan" tanpa berlakukan, `simpan('TERBIT')`), jadi "versi lama" bisa salah. |
| src/app/hrd/screening/NaskahManager.tsx:545 | `Kembali memakai versi ${out.versi}.` | `Versi ${out.versi} sekarang berlaku.` | [P6-dicek] sama: yang diberlakukan bisa versi yang lebih baru. Bunyinya disamakan dengan DaftarDokumen.tsx:591. |
| src/app/hrd/screening/NaskahManager.tsx:258 | `Terbit sebagai versi ${out.versi}, dan langsung berlaku karena naskah ini belum punya versi berlaku sama sekali. Versi berikutnya tidak akan begitu.` | `Terbit sebagai versi ${out.versi} dan langsung berlaku, karena belum ada versi yang berlaku.` | "Versi berikutnya tidak akan begitu" kabur. Bedanya sudah terbaca dari tombol "Terbitkan" dan "Terbitkan & berlakukan". Dicek: `dipaksaBerlaku` (CLAUDE.md, "Naskah: terbit dan berlaku DIPISAH"). |
| src/app/hrd/screening/NaskahManager.tsx:355 | Isinya **tidak** kami isi dengan contoh: SoW mengikat orang, dan contoh yang sudah terpasang cepat atau lambat terbit apa adanya. | Tidak ada naskah contoh. Tulis SoW-nya sendiri. | Alasan desain dibuang. |
| src/app/hrd/screening/NaskahManager.tsx:436 | Preview | Lihat | Tombol ini menampilkan naskah di bidang kanan. "Pratinjau" lebih panjang 2 huruf dari "Preview", jadi dipakai "Lihat". |
| src/app/hrd/screening/NaskahManager.tsx:683–690 | Yang tersimpan tetap **teks, bukan HTML** — tombol di atas cuma menaruh penanda seperti `**tebal**` yang diterjemahkan aplikasi saat ditampilkan. Boleh ditempel langsung dari Word; yang ikut cuma tulisannya, bukan formatnya. Lihat hasilnya di **Pratinjau**. {n} huruf. | Tombol di atas menaruh penanda seperti `**tebal**`. Teks dari Word bisa ditempel, tapi formatnya hilang. {draf.naskah.length.toLocaleString('id-ID')} huruf. | "teks, bukan HTML" istilah program. Tombol Pratinjau ada di kepala jendela. |
| src/app/hrd/screening/NaskahManager.tsx:793 | **Terbitkan** membekukan naskahnya tanpa mengubah apa yang diterima kandidat — berguna untuk menyiapkan naskah pengganti lebih dulu. Yang menggantinya tombol **Berlakukan versi ini**, kapan pun. | **Terbitkan** mengunci naskah tanpa mengubah yang diterima kandidat. Untuk memakainya, tekan **Berlakukan versi ini**. | "Yang menggantinya" kabur. |
| src/app/hrd/screening/NaskahManager.tsx:951 (jendela Tambah SoW) | Naskah baru dimulai dari **kosong**, bukan disalin dari yang sudah ada — untuk itu tombolnya **Buat versi baru** pada naskah yang bersangkutan. | Naskah baru dimulai dari **kosong**. Untuk menyalin naskah lain, pakai **Buat versi baru** di naskah itu. | "yang bersangkutan". |
| src/app/hrd/screening/NaskahManager.tsx:1107 (label pratinjau) | Pratinjau — kotaknya tidak bisa diisi di sini. Pertanyaan tambahan datang dari form yang dipilih di Rincian lowongan. | Pratinjau · pertanyaan lain dari dokumen di Rincian lowongan | Label huruf besar kecil, jadi satu frasa. Kotak mati sudah terlihat mati. |

##### Template pesan (`/hrd/template-pesan`)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/template-pesan/page.tsx:324 | Nama posisi dan paket tes sudah berbeda per kandidat lewat penanda, jadi tidak perlu template per lowongan. | Nama dan posisi terisi per kandidat lewat penanda, jadi tidak perlu template per lowongan. | [P6-dicek] penanda undangan psikotes hanya `{{nama}}`, `{{posisi}}`, `{{link}}` (`penandaUntuk()`, src/lib/template-kiriman.ts:128; `{{tenggat}}` ditolak). Tidak ada penanda paket tes, dan nama asli tes justru ditolak. |
| src/app/hrd/template-pesan/page.tsx:258 | Tidak ada template umum. Lowongan yang memasang soal prescreening tapi belum punya template: pelamarnya tertahan di Lolos CV. Tanpa soal dan tanpa template: tanpa prescreening. Lowongan lewat aplikasi tidak tampil di sini. | Tidak ada template umum. Lowongan lewat aplikasi tidak tampil di sini. | Akibat tanpa template sudah tertulis per lowongan di daftar ("belum ada template…") dan di penyunting kanan (:520). |
| src/app/hrd/template-pesan/page.tsx:326 | Pesan tautan ujian tulis dari tab Tes teknis. Soal ujiannya sendiri diambil dari lowongan masing-masing. | Pesan berisi link tes teknis, dikirim dari tab Tes teknis. Soalnya mengikuti lowongan masing-masing. | "ujian tulis" dan "Tes teknis" bercampur. |
| src/app/hrd/template-pesan/page.tsx:43 | Email · WhatsApp beberapa variasi, dirotasi | Email · WhatsApp beberapa versi, dirotasi | Butir lain memakai "versi", dan penyuntingnya juga. uji/perbaikan/08-template-interview.spec.ts:27 mengharapkan bunyi yang lebih lama lagi ('Email · WhatsApp · beberapa variasi WA, satu default'), jadi spek itu sudah tidak cocok sebelum ubahan ini. |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:568–571 | **Belum ada versi WhatsApp undangan interview** — panel kirim WA interview belum punya pesan untuk dipakai. Tulis di bawah; menyimpannya membuat Versi A. Wajib memuat {{tanggal}} dan {{jam}}. | **Belum ada versi WhatsApp undangan interview**, jadi panel kirim WA interview belum punya pesan. Wajib memuat `{{tanggal}}`, `{{jam}}`, dan `{{link_formulir}}`. | [P6-dicek] `{{link_formulir}}` wajib sejak 28 Oktober 2026 (src/lib/template-kiriman.ts:391–397). "Tulis di bawah; menyimpannya membuat Versi A" dibuang: kotak isinya tepat di bawah. |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:521 | Belum ada template — lowongan ini belum bisa dikirimi prescreening. | Belum ada template, prescreening lowongan ini belum bisa dikirim. | |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:390 | 'kandidat barunya melewati prescreening dan langsung masuk Psikotes' | 'kandidat barunya melewati prescreening ke tahap berikutnya' | [P6-dicek] tanpa paket psikotes tujuannya Tes teknis atau Interview (`tujuanSetelahLolosCv()`, tahap.ts:682). Dipakai di :509, :683, :719. |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:523–526 | (soal = 0) 'Selama tidak ada template (dan tidak ada soal prescreening dipasang), kandidat lowongan ini melewati tahap prescreening dan langsung masuk Psikotes.' + "Buat template" mengisi kotak dengan contoh awal; template baru berlaku setelah disimpan. | (soal = 0) 'Tanpa template dan soal, kandidat lowongan ini melewati prescreening ke tahap berikutnya.' (kalimat "Buat template" dibuang) | [P6-dicek] sama dengan :390. Kalimat tombol dibuang karena jelas dari tombolnya. Cabang soal > 0 lihat Kotak. |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:504 | `↻ Dirotasi otomatis di antara ${jumlahAktif} versi aktif — dipilih saat kandidat masuk antrean WhatsApp, bergiliran mulai dari versi acak, jadi pesan berurutan tidak pernah sama.` | `↻ Dirotasi di antara ${jumlahAktif} versi aktif, jadi pesan berurutan tidak berbunyi sama.` | [P6-dicek] versi dibagi saat jendela kirim memuat data (`bagiVersi()`, src/app/hrd/_ui/JendelaKirim.tsx:353), bukan saat kandidat masuk antrean. Tes teknis dan Input lamaran memilih versi acak, tidak bergiliran. Penjelasan cara kerja dibuang. Tampil sebagai baris abu (lihat Kotak). |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:556 | **Template email interview belum dibuat** — email undangan interview ke kandidat belum bisa dikirim sampai template ini disimpan. Kotak di bawah berisi contoh awal. | **Template email interview belum dibuat.** Email undangan interview belum bisa dikirim sampai template ini disimpan. | Awalan dipertahankan, sama dengan JadwalInterview.tsx (dikunci uji/perbaikan/05-interview-email.spec.ts). "Kotak di bawah berisi contoh awal" dibuang, isinya terlihat. |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:719 | `Versi aktif terakhir — mematikannya: ${akibatTanpaVersi}.` | `Versi aktif terakhir. Kalau dimatikan, ${akibatTanpaVersi}.` | Lebih panjang 2 huruf di bagian depan, tapi `akibatTanpaVersi` (:390) jadi 9 huruf lebih pendek, jadi totalnya lebih pendek. |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:820 | 'Tabel rincian (hari & waktu, tempat, catatan) dan tautan formulir disisipkan di tempat {{rincian}} — jadwalnya contoh, saat dikirim dibaca dari jadwal kandidat. Selebihnya persis seperti yang ditulis di template.' | 'Jadwal dan link formulir disisipkan di tempat {{rincian}}. Jadwal di sini hanya contoh.' | Diawali "Nama kandidatnya contoh." (:812). "Selebihnya persis…" jelas dari pratinjau. |

#### Kotak

##### Rincian lowongan (`RincianLowongan.tsx`, halaman)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| RincianLowongan.tsx:647 (kartu Yang diterima pelamar, langkah 1, tanpa template) | kotak amber: **Belum ada template — belum bisa dikirimi prescreening.** + kalimat soal/tanpa soal + "Tulis di Template pesan." | URGEN kalau soal sudah dipasang · TIDAK URGEN kalau belum | Soal > 0, kotak amber (satu-satunya di kartu ini): **Belum ada template, prescreening belum bisa dikirim.** Soal sudah dipasang, jadi pelamarnya tertahan di tab Lolos CV sampai template ditulis. [Tulis di Template pesan] · Soal = 0, baris abu tanpa kotak: Belum ada template. Tanpa soal dan template, pelamar melewati Lolos CV. [Tulis di Template pesan]. Lowongan tanpa soal dan template memang sah tanpa prescreening (keputusan HRD 20 Oktober 2026), jadi tidak perlu kotak. |
| RincianLowongan.tsx:658 (langkah 1, `halanganWa`) | kotak amber berisi `halanganPrescreeningWa()` (mis. `{{pertanyaan}}` tanpa soal terbit) | URGEN | Tetap kotak amber. Hanya muncul kalau template ada, jadi tidak pernah bersamaan dengan :647. Teksnya dari src/lib/template-kiriman.ts:652 (di luar area E1), tidak diubah di sini. |
| RincianLowongan.tsx:660 (langkah 1, `{{sow}}` tanpa link) | kotak amber: Template memakai `{{sow}}`, tapi tautan SoW di langkah 2 masih kosong — bagian itu akan kosong di pesan. | TIDAK URGEN | Baris amber tanpa kotak (`text-meta text-amber-800`): Template memakai `{{sow}}`, tapi link SoW di langkah 2 kosong, jadi bagian itu kosong di pesan. Pesan tetap terkirim. |
| RincianLowongan.tsx:753 (langkah 2, SoW pustaka belum terbit) | kotak amber: SoW ini **belum punya versi yang terbit** — tautannya tetap terbit, hanya tanpa SoW. Terbitkan di tab Dokumen. | TIDAK URGEN | Baris amber: SoW ini **belum terbit**, jadi prescreening terkirim tanpa SoW. Terbitkan di tab Dokumen. Pilihan di dropdown juga sudah bertanda "(belum terbit)". |
| RincianLowongan.tsx:782 (langkah 3, tes dimatikan) | kotak amber: Ada tes yang sedang **dimatikan** — pembuatan link akan menolaknya … | TIDAK URGEN | Baris amber: Ada tes yang **dimatikan**, jadi link psikotes lowongan ini tidak bisa dibuat. Nyalakan tesnya, atau keluarkan dari paket. Kartu tesnya sendiri sudah bertanda "⚠ … · sedang dimatikan", dan server menolak dengan pesan jelas saat link dibuat. Diturunkan supaya kartu ini hanya punya satu kotak (:647/:658). |
| RincianLowongan.tsx:879 (kartu Perjalanan pelamar) | kotak amber: Ini menurut isian yang **belum disimpan**. Pelamar masih melewati pemetaan lama sampai “Simpan perubahan” ditekan. | TIDAK URGEN | Baris abu: Menurut isian yang belum disimpan. Bilah atas halaman sudah menulis "Ada perubahan yang belum disimpan." |
| RincianLowongan.tsx:453 (jendela Paket psikotes berubah, paragraf penutup 3 kalimat) | Kalau salah satunya memang harus mengerjakan paket baru, pakai **Sesuaikan tes** di barisnya (tab Psikotes, Progress rekrutmen). Itu menerbitkan **link baru** — link lama mati, dan kandidatnya harus diberi tahu. Tes yang sudah selesai dikerjakan tidak hilang. | TIDAK URGEN | Baris abu: Untuk paket baru, pakai **Sesuaikan tes** di tab Psikotes. Link lamanya ikut mati. (Jendela Sesuaikan tes sendiri sudah meminta HRD memberi tahu kandidat.) |
| RincianLowongan.tsx:464, :469 (galat & kabar simpan) | kotak merah `{error}` · kotak hijau `{kabar}` | galat / kabar sesaat | Tidak dihitung. Tetap. |

##### Rincian lowongan — `KelolaLowongan.tsx` (panel buka/tutup, hapus, gabung)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| KelolaLowongan.tsx:149 (penegasan Buka lagi, zinc) | Buka lagi lowongan **{nama}**? Lowongan ini kembali muncul di pilihan posisi dan ditawarkan lagi saat memilih posisi kandidat. | TIDAK URGEN | Tetap panel netral berisi tombol (sudah abu). Teks: Buka lagi lowongan **{nama}**? Lowongan ini muncul lagi di pilihan posisi. |
| KelolaLowongan.tsx:166 (penegasan Tutup, amber) | lihat baris Teks :170 dan :177 | TIDAK URGEN | Bisa dibuka lagi kapan saja, jadi tidak perlu amber. Panel netral (zinc, sama dengan Buka lagi) berisi tombol. Teks: kalau ada kandidat berjalan, **{berjalan} kandidat** lowongan ini masih berjalan. Proses mereka tetap jalan, tapi barisnya di Progress rekrutmen diberi tanda **“lowongan ditutup”**. Kalau tidak ada, Tutup lowongan **{nama}**? Lowongan ini hilang dari pilihan posisi. |
| KelolaLowongan.tsx:195 (penegasan Hapus, belum dipakai, merah) | **{nama}** dihapus dari daftar. Lowongan ini **belum pernah dipakai** — tidak ada lamaran maupun kandidat yang terpengaruh. **Tidak bisa dibatalkan.** | URGEN | Tetap kotak merah: **{nama}** akan dihapus. Lowongan ini **belum pernah dipakai**, dan penghapusan **tidak bisa dibatalkan**. |
| KelolaLowongan.tsx:210 (Hapus, sudah dipakai, amber) | **Tidak bisa dihapus.** Ada … Yang benar: **tutup** … pakai **Gabungkan**. | TIDAK URGEN | Tidak ada tindakan berbahaya di sini. Baris abu + tombol Mengerti: **Tidak bisa dihapus**: ada **{lamaran} lamaran** dan **{sesi} kandidat** di lowongan ini. Tutup saja lowongannya, atau pakai **Gabungkan** kalau sama dengan lowongan lain. |
| KelolaLowongan.tsx:224 (penegasan Gabungkan, amber) | Seluruh lamaran … **Tidak bisa dibatalkan.** + pemilih tujuan + pratinjau | URGEN | Tetap kotak amber: Lamaran, kandidat, user peminta, dan template **{nama}** pindah ke lowongan tujuan, lalu **{nama}** dihapus beserta pengaturannya. **Tidak bisa dibatalkan.** |
| KelolaLowongan.tsx:266 (pratinjau gabung di dalam kotak :224) | kotak putih berbingkai amber di dalam kotak amber: Ikut pindah ke **{ke}**: … / Sudah ada di tujuan (alamat sama) — … / {n} template lowongan asal **dibuang** — … | TIDAK URGEN | Teks biasa tanpa bingkai di dalam kotak :224 (kotak di dalam kotak). Kalimat pertama "Ikut pindah ke …" tidak diubah (dicek uji/f1f2/01-gabung.spec.ts:32). Baris user: Sudah ada di tujuan dengan email sama, jadi digabung. Izinnya memakai yang paling luas: {p.userDigabung.join(', ')}. Baris template: {p.templateDibuang} template lowongan asal **dibuang**, karena lowongan tujuan sudah punya jenis yang sama. Baris `halangan` tetap merah. |
| KelolaLowongan.tsx:142, :145 (galat & kabar) | kotak merah `{error}` · kotak hijau `{kabar}` | galat / kabar sesaat | Tidak dihitung. Tetap. "Lowongan ditutup. Proses kandidat yang berjalan tetap jalan." terkunci uji. |

##### Tab Lowongan (`IsiLowongan.tsx`, `LowonganManager.tsx`, `PilihDepartemen.tsx`)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| IsiLowongan.tsx:162 (`Peringatan` belum dirinci) | **{n} lowongan yang masih dibuka belum dirinci.** + paragraf lipat (subjek email, "Staff IT", tombol Rincian) | TIDAK URGEN | Baris abu satu baris: {belumRinci} lowongan yang dibuka belum punya jenjang dan posisi. Isi lewat **Rincian lowongan**. |
| IsiLowongan.tsx:170 (`Peringatan` soal tanpa template) | **{n} lowongan memasang soal prescreening, tapi belum punya template WhatsApp.** + paragraf lipat | URGEN | Satu-satunya kotak di tab ini (pelamar tertahan tanpa ada yang tahu). Judul: **{n} lowongan punya soal prescreening tapi belum punya template WhatsApp.** Isi: Pelamarnya tertahan di tab Lolos CV: {…}. Tulis templatenya di **Template pesan**, atau pilih “Lewat aplikasi” di Rincian lowongan. |
| IsiLowongan.tsx:202–230 (pop-up Cara kerja tab Lowongan, 4 paragraf) | Prescreening, SoW, … / Ketikan posisi di subjek email … / **Tutup** berbeda dari **Hapus** … / **Anggaran gaji hanya terlihat HRD** … | TIDAK URGEN | Sudah di balik tombol Cara kerja, jadi tetap di sana. Paragraf 1, 2, 4 hanya P4 (rendah, di luar batch ini). |
| LowonganManager.tsx:384, PilihDepartemen.tsx:191 (galat jendela) | kotak merah/amber `{error}` | galat | Tidak dihitung. PilihDepartemen memakai amber untuk galat; sebaiknya merah seperti jendela lain (gaya, bukan teks). |

##### User peminta (`UserLowongan.tsx`, di kartu Rincian lowongan)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| UserLowongan.tsx:256 (penegasan cabut centang, amber) | **{n}** tautan hasil milik {u.nama} akan kehilangan bagian **{bagian}** — **{d}** di antaranya tidak menyisakan bagian apa pun dan ikut dicabut. Mencentang kembali tidak mengembalikannya; hasilnya harus dikirim ulang. | URGEN | Tetap kotak amber: **{d.disempitkan + d.dicabut}** tautan hasil milik {u.nama} akan kehilangan bagian **{bagian}**{d.dicabut > 0: `, dan **{d.dicabut}** di antaranya dicabut`}. Mencentang lagi tidak mengembalikannya, hasilnya harus dikirim ulang. Frasa "tautan hasil milik" dipertahankan (uji/f1f2/05-hasil-k1.spec.ts:10), jadi di sini tetap "tautan". |
| UserLowongan.tsx:300 (penegasan Nonaktifkan, merah) | **{n}** tautan hasil milik {u.nama} akan dicabut — halaman hasilnya tidak bisa dibuka lagi. Mengaktifkan kembali tidak memulihkan tautan lama; hasil harus dikirim ulang. | URGEN | Tetap kotak merah: **{u.tautanBerlaku}** tautan hasil milik {u.nama} akan dicabut dan tidak bisa dibuka lagi. Mengaktifkan lagi tidak memulihkannya. · kalau 0: {u.nama} tidak punya tautan hasil yang masih berlaku. |
| UserLowongan.tsx:336 (penegasan Aktifkan lagi, zinc) | {u.nama} aktif lagi: bisa dipilih saat mengirim hasil dan menjadwalkan interview. **Tautan hasil lamanya tidak pulih** — kirim ulang hasilnya kalau perlu. | TIDAK URGEN | Tetap panel netral berisi tombol: {u.nama} bisa dipilih lagi saat mengirim hasil dan menjadwalkan interview. **Tautan hasil lamanya tidak pulih**, kirim ulang kalau perlu. Frasa tebal terkunci (uji/peringatan/01-penegasan.spec.ts:208). |
| UserLowongan.tsx:385 (paragraf di bawah tabel, 5 kalimat) | lihat baris Teks :385 | TIDAK URGEN | Baris abu: Centang langsung tersimpan, tanpa “Simpan perubahan”. “Terima hasil” jadi pilihan bawaan saat mengirim hasil. · ⓘ: User hanya membaca keputusan prescreening dan sikap SoW, tanpa catatan HRD. |
| UserLowongan.tsx:473 (galat) | kotak amber `{error}` | galat | Tidak dihitung. Sebaiknya merah (gaya). |

##### Tab Dokumen — `DaftarDokumen.tsx`

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| DaftarDokumen.tsx:621 (jendela Hapus versi, merah) | **Versi ini sudah dikirim ke {n} kandidat.** Server akan menolak menghapusnya — … | URGEN | Tetap kotak merah: **Versi ini sudah dikirim ke {hapusVersi.terkirim} kandidat, jadi tidak bisa dihapus.** Kalau tidak dipakai lagi, berlakukan versi lain. |
| DaftarDokumen.tsx:628 (jendela Hapus versi, amber) | Ini versi yang **sedang berlaku**. Setelah dihapus, versi terbit tertinggi yang tersisa menggantikannya. | URGEN | Tetap kotak amber (tidak pernah bersamaan dengan :621, syaratnya `terkirim === 0`). Teks: Ini versi yang **sedang berlaku**. Setelah dihapus, versi terbit tertinggi yang tersisa jadi berlaku. |
| DaftarDokumen.tsx:671, :677 (jendela Hapus dokumen, zinc) | **Dokumen ini sudah dikirim ke {n} kandidat,** jadi pertanyaannya tidak dihapus — hanya dikeluarkan dari pustaka. Jawaban yang sudah masuk tetap bisa dibaca lengkap. / Belum pernah dikirim ke siapa pun, jadi **{n} versinya benar-benar dihapus dan tidak bisa dikembalikan**. | TIDAK URGEN | Teks biasa tanpa kotak (isi utama jendela). :671: **Sudah dikirim ke {n} kandidat,** jadi dokumen ini hanya dikeluarkan dari pustaka. Jawaban yang masuk tetap bisa dibaca. · :677: Belum pernah dikirim, jadi **{buang.versi.length} versinya dihapus permanen**. |
| DaftarDokumen.tsx:683 (jendela Hapus dokumen, amber) | **{n} lowongan memasang dokumen ini** (termasuk yang ditutup) dan akan dilepaskan. Namanya kami sebutkan setelah ini. | URGEN | Satu-satunya kotak di jendela ini: **{buang.lowongan} lowongan memasang dokumen ini** (termasuk yang ditutup) dan akan dilepaskan. |
| DaftarDokumen.tsx:272, :275, :759, :833 (galat, kabar, masalah nama jenis) | kotak merah/hijau/amber | galat / kabar sesaat | Tidak dihitung. Tetap. |

##### Penyunting dokumen (`PenyuntingDokumen.tsx`, halaman) & jendela Coba isi

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| PenyuntingDokumen.tsx:463 (kotak amber `role="note"`, dokumen dipasang di lowongan) | Dipasang di {n} lowongan yang dibuka: {…}. Menyimpan sebagai versi {N} membuat pengiriman berikutnya memakai versi {N}. {Pesan dan tautan / Tautan} yang sudah terkirim tidak berubah. “Simpan draf” tidak mengubah apa pun yang dikirim. | TIDAK URGEN | Baris abu, **tetap `role="note"`**: Dipasang di {keluarga.dipakaiDi.length} lowongan yang dibuka: {…}. Menyimpan sebagai versi {versiBerikut} membuat pengiriman berikutnya memakai versi {versiBerikut}. Wajib dipertahankan: "Dipasang di N lowongan yang dibuka", nama lowongan, dan "pengiriman berikutnya memakai versi N" (uji/m1/m1.spec.ts:105–110 membaca `getByRole('note')`). Dua kalimat terakhir dibuang (tooltip tombol Simpan draf sudah cukup). |
| PenyuntingDokumen.tsx:482 (kotak amber Ada draf belum terbit + 2 tombol) | lihat baris Teks :484–485 | URGEN | Satu-satunya kotak di halaman (menyimpan menimpa draf orang lain). Teks dari baris Teks. |
| PenyuntingDokumen.tsx:1228 (catatan zinc, tes teknis bentuk Tautan) | Kandidat menjawab dengan menempel satu tautan. HRD membukanya di tab baru saat meninjau. | TIDAK PERLU | Hapus. Nama bentuknya ("Tautan hasil kerja") sudah menjelaskan. |
| PenyuntingDokumen.tsx:510, :519, :521 (galat, kabar, daftar masalah) | kotak merah/hijau/amber | galat / kabar sesaat | Tidak dihitung. Daftar masalah :521 hanya muncul setelah mencoba menyimpan. |
| CobaIsiKandidat.tsx:182 (`keteranganKaki` jendela) | Pemeriksaan isian sama dengan halaman kandidat. Simulasi tidak membuat tautan, tidak menyimpan jawaban, dan tidak mengirim surat. | TIDAK PERLU (sebagian) | Kalimat kedua mengulang keterangan kepala jendela ("tidak ada yang tersimpan atau dikirim", :179). Jadi: Pemeriksaan isian sama dengan halaman kandidat. |
| CobaIsiKandidat.tsx:395 (kotak hijau Ringkasan) | **Simulasi selesai — tidak ada yang terkirim.** Di bawah ini jawaban seperti yang nanti dibaca HRD di jendela Tinjau. | TIDAK URGEN | Baris abu: **Simulasi selesai**, tidak ada yang terkirim. Begini jawabannya terbaca di jendela Tinjau. ("Simulasi selesai" dicari uji/screenshot/foto-susulan.ts:245.) |
| CobaIsiKandidat.tsx:259 (zinc, jenjang & posisi) | Jenjang jabatan & posisi dipilih kandidat dari daftar lowongan — tidak bisa dicoba di sini. | TIDAK URGEN | Baris abu: Jenjang dan posisi dipilih kandidat dari daftar lowongan, jadi tidak bisa dicoba di sini. |
| CobaIsiKandidat.tsx:280 (galat isian) | kotak merah `{kabar}` | galat | Tidak dihitung. |

##### SoW lewat aplikasi (`NaskahManager.tsx`)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| NaskahManager.tsx:348–357 (keadaan kosong, 2 paragraf) | SoW (ketentuan kerja) adalah … / Isinya **tidak** kami isi dengan contoh … | TIDAK URGEN | Teks abu biasa, dua baris pendek (lihat baris Teks :350 dan :355). |
| NaskahManager.tsx:683 (keterangan kotak naskah, 4 kalimat) | lihat baris Teks :683 | TIDAK URGEN | Baris abu dari baris Teks :683. |
| NaskahManager.tsx:844 (jendela Hapus versi, merah) | **{n} kandidat sudah menyetujui versi ini.** Server akan menolak menghapusnya. Naskah yang mereka baca harus tetap bisa dibuka — itulah yang membuktikan apa yang mereka setujui. | URGEN | Tetap kotak merah: **{hapus.persetujuan} kandidat sudah menyetujui versi ini, jadi tidak bisa dihapus.** Naskah yang mereka setujui harus tetap bisa dibuka. (Teks ini P4/P9 rendah, dimasukkan karena kotaknya ditinjau.) |
| NaskahManager.tsx:852 (jendela Hapus versi, amber) | lihat baris Teks :852–856 | URGEN | Tetap kotak amber (tidak bersamaan dengan :844, syaratnya `persetujuan === 0`). Teks dari baris Teks. |
| NaskahManager.tsx:896, :903 (jendela Hapus naskah, zinc) | lihat baris Teks :896–900 · Belum ada kandidat yang menyetujui naskah ini, jadi **{n} versinya benar-benar dihapus dan tidak bisa dikembalikan**. | TIDAK URGEN | Teks biasa tanpa kotak (isi utama jendela). :903: Belum ada yang menyetujui, jadi **{buang.versi.length} versinya dihapus permanen**. |
| NaskahManager.tsx:914 (jendela Hapus naskah, amber) | lihat baris Teks :914–918 | URGEN | Satu-satunya kotak di jendela ini. Teks dari baris Teks. |
| NaskahManager.tsx:978 (jendela Tambah SoW, zinc, 2 kalimat) | Yang dibuat di sini masih **draf**: belum bisa dibuka kandidat mana pun, dan belum terpasang di lowongan mana pun. Keduanya butuh langkah tersendiri — Terbitkan di sini, lalu pilih naskahnya di Rincian lowongan. | TIDAK URGEN | Baris abu: Naskah baru masih **draf**. Terbitkan di sini, lalu pilih di Rincian lowongan. |
| NaskahManager.tsx:326, :331, :627 (galat, kabar, daftar masalah terbit) | kotak merah/hijau/amber | galat / kabar sesaat | Tidak dihitung. |

##### Template pesan (`page.tsx`, `PenyuntingTemplate.tsx`, `PenyuntingInterview.tsx`, `SalinVersi.tsx`)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| page.tsx:257–261 (catatan di kartu daftar prescreening, 4 kalimat) | lihat baris Teks :258 | TIDAK URGEN | Baris abu dari baris Teks :258 (2 kalimat). |
| PenyuntingTemplate.tsx:426 (zinc, lowongan ditutup, 3 kalimat) | **Lowongan ini ditutup.** {n} kandidat masih di Lolos CV — versi di bawah tetap dirotasi untuk mereka dan masih bisa disunting. / Tidak ada kandidat di Lolos CV lagi — versinya tetap tersimpan dan bisa disalin ke lowongan baru. Menutup lowongan tidak menonaktifkan versinya. | TIDAK URGEN | Baris abu (lencana "lowongan ditutup" sudah ada di kepala kartu): {n} kandidat masih di Lolos CV dan tetap menerima versi di bawah. · kalau 0: Tidak ada kandidat di Lolos CV lagi. Versinya bisa disalin ke lowongan baru. |
| PenyuntingTemplate.tsx:500 (kotak hijau rotasi) | ↻ Dirotasi otomatis … — … + " Email tidak dirotasi." | TIDAK URGEN | Baris abu, per keadaan: lebih dari 1 versi (interview): `↻ Dirotasi di antara ${jumlahAktif} versi aktif. Panel kirim memilih acak, tidak mengulang versi terakhir.` · lebih dari 1 (lainnya): `↻ Dirotasi di antara ${jumlahAktif} versi aktif, jadi pesan berurutan tidak berbunyi sama.` · 1 versi: 'Hanya satu versi aktif, jadi tidak dirotasi.' · 0 (prescreening, **baris amber** karena berakibat ke tahap): `Tidak ada versi aktif, jadi ${akibatTanpaVersi}.` · 0 (interview): 'Tidak ada versi aktif. Panel kirim WA interview meminta HRD memilih versi.' · 0 (lainnya): 'Tidak ada versi aktif, jadi yang terkirim naskah bawaan aplikasi.' · belum ada: 'Belum ada versi tersimpan.' · Akhiran " Email tidak dirotasi." hanya kalau jenisnya punya email (bukan prescreening WA). |
| PenyuntingTemplate.tsx:520 (prescreening, belum ada template, amber + tombol) | **Belum ada template — lowongan ini belum bisa dikirimi prescreening.** + kalimat soal/tanpa soal + "Buat template" mengisi kotak … | URGEN kalau soal > 0 · TIDAK URGEN kalau soal = 0 | Soal > 0, kotak amber: **Belum ada template, prescreening lowongan ini belum bisa dikirim.** Pelamarnya tertahan di Lolos CV sampai template disimpan. · Soal = 0, teks abu tanpa kotak: Belum ada template. Tanpa template dan soal, kandidat lowongan ini melewati prescreening ke tahap berikutnya. Tombol "Buat template" dan "Salin dari lowongan lain…" tetap. |
| PenyuntingTemplate.tsx:555 (email interview belum dibuat, amber) | lihat baris Teks :556 | URGEN | Tetap kotak amber (satu-satunya di sisi Email). |
| PenyuntingTemplate.tsx:568 (WA interview belum ada versi, amber) | lihat baris Teks :568–571 | URGEN | Tetap kotak amber (satu-satunya di sisi WhatsApp, `daftarVersi.length === 0`). |
| PenyuntingTemplate.tsx:645 (butir peringatan pemeriksaan, latar amber per butir) | ! {peringatan} (mis. kalimat "24 jam" hilang) | TIDAK URGEN | Baris amber dengan "!" tanpa latar. Template tetap bisa disimpan, dan bisa ada beberapa butir sekaligus. |
| PenyuntingTemplate.tsx:662 (halangan kirim, amber) | Boleh disimpan, tapi belum bisa dikirim: {halangan} | TIDAK URGEN | Pindah ke daftar "Pemeriksaan sebelum disimpan" sebagai butir "!" amber dengan teks yang sama. |
| PenyuntingTemplate.tsx:678 (penegasan Hapus versi, merah) | Hapus {versi}? Riwayat kandidat yang pernah menerimanya tetap menyebut namanya. {aktifTerakhir: Ini versi aktif **terakhir** lowongan ini — sesudahnya {akibat}.} | URGEN | Tetap kotak merah, maksimal 2 kalimat: Hapus {sebutanVersi(versi)}? + (versi aktif terakhir) `Ini versi aktif **terakhir**, jadi sesudahnya ${akibatTanpaVersi}.` · (lainnya) Riwayat kandidat yang pernah menerimanya tidak berubah. Tidak pernah bersamaan dengan :520/:555/:568. |
| PenyuntingTemplate.tsx:635, :670 (butir ditolak, kabar) | latar merah per butir ✗ · kotak hijau/merah `{kabar.teks}` | galat / kabar sesaat | Tidak dihitung. Tetap. |
| PenyuntingInterview.tsx:140 (tabel template WA belum dipasang, amber) | Tempat penyimpanan template WhatsApp belum dipasang di database. Hubungi pengelola aplikasi untuk menjalankan pembaruan database (`npm run db:deploy`). | galat (keadaan sistem) | Tidak dihitung. Hanya P9 rendah, di luar batch ini. |
| SalinVersi.tsx:177 (jendela Salin versi, amber, 4 kalimat) | Kalimat yang diketik langsung (bukan lewat penanda) ikut tersalin apa adanya — **periksa kalau ada yang menyebut posisi atau soal lowongan sumber.** `{{pertanyaan}}` dan `{{sow}}` otomatis mengikuti lowongan ini. Versi salinan masuk dalam keadaan **nonaktif** sampai Anda mengaktifkannya. | TIDAK URGEN | Salinan masuk nonaktif, jadi belum berakibat apa pun. Baris abu: Kalimat ketikan ikut tersalin apa adanya, jadi **periksa yang menyebut lowongan sumber**. Salinan masuk dalam keadaan **nonaktif**. |
| SalinVersi.tsx:171 (lebih dari tempat tersisa) | kotak merah: Lowongan ini hanya punya tempat untuk {n} versi lagi. | galat | Tidak dihitung. |

##### Halaman Pengaturan lowongan — pop-up Cara kerja tab Dokumen

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/screening/IsiDokumen.tsx:52–86 (pop-up Cara kerja, 5 paragraf) | Di sini disusun … / Prescreening lewat WhatsApp … / Tombol **Sunting** … / Kolom **Dipakai di lowongan** … / Menghapus dokumen … | TIDAK URGEN | Sudah di balik tombol Cara kerja, jadi tetap di sana. Paragraf 1–2 diganti sesuai baris Teks IsiDokumen.tsx:58–68. Paragraf 3–5 tidak masuk cakupan. |

## Area E2 · Psikotes & hasil

> Teks: 53 baris · Kotak: 59 (URGEN 15, TIDAK URGEN 26, TIDAK PERLU 4, galat 9, status 4, bukan kotak 1) · [P6-dicek]: 9
>
> Catatan umum:
>
> - Cakupan: semua baris **sedang** E2 + baris **rendah** yang memuat P5/P6/P10. Kalimat ringkasan "±20 temuan rendah lain" polanya P4 dan P9 saja, jadi tidak dibuatkan baris (batch 3).
>
> - Tiga baris bertanda **tambahan /u** bukan baris COPY_AUDIT. Ketiganya hasil batch 1 yang sekarang menulis perintah admin ("Admin perlu …") di kartu yang juga tampil di `/u` (`ProfilHasil untukUser` tidak menyaring kalimat itu). Melanggar aturan gaya, jadi diusulkan di sini.
>
> - Potongan yang dicek uji/skrip dan **dipertahankan**: `BELUM dikirim` (uji/f1f2/04-relink.spec.ts:32, regex peka huruf besar), `Tidak lolos test` (uji/screenshot/foto-psikotes.ts:198), `Simpan keputusan`, `Buat link baru`, `Ya, buat link baru`, `Aktifkan kembali`, `Cabut`, `Tambah waktu`, `Buka lagi tes yang sudah tertutup?` (uji/peringatan/01-penegasan.spec.ts:75), `Audit trail`, `Tandai untuk review`, `Hitung ulang`, `Dilihat user`, `Tidak lolos` (label hasil interview, regex `^Tidak lolos$`), `#catatan-wawancara`.

#### Teks

##### Kartu hasil (results/[resultId]/*Profile.tsx, juga tampil di /u)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:496 | Satu bagian = satu selang waktu antar perpindahan, panjangnya sama untuk semua kandidat. Yang dibaca bentuknya: naik di awal berarti pemanasan, turun di akhir berarti kelelahan, naik-turun tak beraturan berarti kurang stabil. Bagian ini{' '}`<strong>`tidak masuk`</strong>` skor Kecepatan maupun Ketelitian. | Satu bagian = soal di antara dua kali PINDAH, jadi panjangnya bisa berbeda. Naik di awal berarti pemanasan, turun di akhir berarti kelelahan, naik-turun berarti kurang stabil. Grafik ini{' '}`<strong>`tidak masuk`</strong>` skor Kecepatan maupun Ketelitian. | sedang. [P6-dicek] `scoring/kraepelin-grid.ts:197–213`: segmen ditutup setiap jawaban `pindah`, jadi panjang tiap bagian = jumlah soal yang dijawab di antaranya, beda per bagian dan per kandidat. "Bagian ini" diganti "Grafik ini" supaya tidak rancu dengan "bagian" soal. Tampil di /u, tanpa perintah. |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:362 | Pada bentuk ini kandidat sendiri yang menekan PINDAH, jadi `<strong>`selisihnya IKUT menentukan nilai`</strong>`. Kekurangan memindahkan sebanyak itu dari benar ke salah — soal yang terjawab karena tidak menekan pindah memang tidak pernah jadi haknya, dan tanpa koreksi jumlah benar bisa menembus 99 … Kelebihan hanya menambah salah: soal yang bisa dijawab sudah berkurang dengan sendirinya. | Kandidat sendiri yang menekan PINDAH, jadi `<strong>`selisihnya ikut menentukan nilai`</strong>`. Kekurangan memindahkan benar ke salah, kelebihan hanya menambah salah. | sedang. Alasan "bukan haknya / menembus 99" dibuang (alasan desain, tidak mengubah tindakan pembaca). Aturan arahnya benar menurut `hitungKraepelinGrid()` (v2/v3). Kotak amber :238 di atas juga sudah menyebutnya. |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:168 | Dari {jumlahSoal} soal, {dapatDinilai} bisa dinilai. IQ dihitung dari{' '}`<strong>`jumlah benar saja`</strong>` — jawaban salah tidak mengurangi apa pun, dan tiap bagian tidak punya bobot sendiri. | Dari {jumlahSoal} soal, {dapatDinilai} bisa dinilai. IQ dihitung dari{' '}`<strong>`jumlah benar saja`</strong>`. Jawaban salah tidak mengurangi nilai, dan semua bagian berbobot sama. | sedang. Sambungan kalimat kunci ganda dan "tanpa kunci" sesudahnya tidak berubah. |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:212 | Benar dari soalnya | Grafik benar | rendah (P10). Kepala kolom bilah. Kolom sesudahnya sudah "%", jadi "Persen benar" akan dobel. |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:140 | Tabel konversi tidak punya baris untuk {benar} jawaban benar. Angkanya{' '}`<strong>`tidak ditebak`</strong>`. Admin perlu memeriksa normanya. | Tabel konversi tidak punya baris untuk {benar} jawaban benar, jadi IQ{' '}`<strong>`belum bisa ditentukan`</strong>`. | **tambahan /u**. Kalimat batch 1 memuat perintah admin, padahal kartu ini juga tampil di /u. HRD tetap melihat sebabnya di kotak "Perlu diperhatikan" (peringatan engine). |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:413 | Skor yang bertanda &quot;—&quot; belum bisa ditentukan karena tidak ada rentang norma yang cocok. Angkanya `<strong>`tidak`</strong>` dibulatkan ke rentang terdekat. Admin perlu memeriksa normanya. | Skor bertanda &quot;—&quot; belum bisa ditentukan karena tidak ada rentang norma yang cocok. | **tambahan /u**. Sama seperti di atas. "Tidak dibulatkan" dibuang: alasan desain. Lihat juga baris Kotak (jadi teks abu). |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:717 | Skor 1–7 belum bisa ditentukan karena norma belum dipasang. Admin perlu memasangnya lalu menghitung ulang. | Skor 1–7 belum bisa ditentukan karena normanya belum ada. | **tambahan /u**. Perintah admin di kartu /u. |

##### Halaman sesi — keputusan setelah tes (sessions/[sessionId]/DecisionPanel.tsx)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:139 | Keputusan setelah test | Keputusan setelah tes | rendah (P10). Label pilihan `'Tidak lolos test'` (:43) **tidak diubah**: dicari `uji/screenshot/foto-psikotes.ts:198` (`/Tidak lolos test/`). Kalau mau seragam "tes", ganti bersama skripnya. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:141 | Berbeda dari “Konfirmasi hasil benar” di halaman hasil — yang itu soal ketepatan perhitungan, yang ini soal kelanjutan pelamarnya. | Di sini Anda memutuskan kandidat lanjut atau tidak. Ini bukan “Konfirmasi hasil benar” di halaman hasil. | sedang. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:147 | Kandidat ini belum menyelesaikan satu test pun, jadi belum ada hasil yang bisa dibaca. Keputusan baru bisa dicatat setelah ada test yang selesai. | Belum ada tes yang selesai, jadi keputusan belum bisa dicatat. | sedang. `adaHasil` = ada attempt yang punya `result` (`sessions/[sessionId]/page.tsx:138`). Kotaknya diturunkan jadi teks abu, lihat Kotak. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:173 | Surat pemberitahuan sedang dimatikan lewat MAIL_PENOLAKAN_AKTIF. | Surat penolakan sedang dimatikan di pengaturan server. | sedang. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:175 | Pengaturan pengiriman email belum diisi. | Pengaturan email di server belum diisi. | sedang. [P6-dicek] usulan lama "belum diisi admin" keliru: `BELUM_DIATUR` berarti env SMTP kosong (`mailer.ts:222–227`), bukan isian yang bisa diubah admin di layar. Kalimat sesudahnya ("Kabari pelamar sendiri kalau memang perlu.") diusulkan jadi "Kabari kandidat sendiri kalau perlu." |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:297 | `<strong>`Pelamar akan menerima surat pemberitahuan.`</strong>` Surat yang sudah terkirim tidak bisa ditarik kembali. Alasan yang Anda tulis `<strong>`tidak`</strong>` ikut dikirim — itu catatan internal. | `<strong>`Kandidat akan menerima surat penolakan.`</strong>` Surat ini tidak bisa ditarik, tapi alasan dan catatan Anda tidak ikut dikirim. | sedang. [P6-dicek] kotak isiannya sekarang berlabel "Catatan", dan alasan dipilih dari dropdown. Keduanya tidak masuk surat (`naskahPenolakan({ nama })`, `template-kiriman.ts:714`). Kotak URGEN, 2 kalimat. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:303 | {pilih === 'RESERVE' ? 'Kandidat cadangan tidak menerima surat apa pun. ' : 'Aplikasi tidak mengirim pemberitahuan apa pun ke pelamar untuk keputusan ini. '} Keputusannya tercatat untuk keperluan internal dan ikut masuk riwayat sesi.{pilih === 'INTERVIEW' && ' Undangan interview dikirim terpisah setelah jadwalnya diatur.'} | {pilih === 'INTERVIEW' ? 'Belum ada yang dikirim ke kandidat. Undangan interview dikirim setelah jadwalnya diatur.' : 'Kandidat tidak menerima surat apa pun untuk keputusan ini.'} | sedang. Cabang ini juga dipakai "Tidak lolos" saat surat penolakan mati, dan kalimatnya tetap benar. "Tercatat di riwayat sesi" dibuang (sudah jelas). |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:350 | Alasan yang Anda tulis `<strong>`tidak`</strong>` ikut dikirim — ia hanya tersimpan untuk HRD. | Alasan dan catatan Anda `<strong>`tidak`</strong>` ikut dikirim. | sedang. [P6-dicek] sama dengan :297. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:34 | Hasil test memadai, diteruskan ke tahap wawancara. | Hasil tes memadai, lanjut ke interview. | rendah (P10). Label `Lanjut interview` tidak diubah. |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:188 | Diputuskan {decidedBy ?? 'entah siapa'} | Diputuskan {decidedBy ?? '(nama tidak tercatat)'} | rendah (P10). |

##### Halaman sesi — kelola sesi & tambah waktu (sessions/[sessionId]/SessionActions.tsx)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:77 | setError(json.message ?? 'Aksi gagal.') | setError(json.message ?? PESAN_GAGAL_MENYIMPAN) → `PESAN_GAGAL_MENYIMPAN` | sedang. `fetch` di `send()` tidak punya `catch`, jadi kalau koneksi putus tombolnya tertahan "Menyimpan…". Kalau ditambah `catch`: → `PESAN_KONEKSI_PUTUS` (ubahan kode kecil). 401 dari route sudah membawa `message` sendiri. |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:109 | Sesi dibatalkan — link kandidat ditolak. Jawaban yang sudah masuk tidak dihapus. | Sesi dibatalkan, jadi link kandidat tidak bisa dibuka. Jawaban yang sudah masuk tetap tersimpan. | sedang. Awalan "Sesi dibatalkan" dipertahankan. |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:198 | Memperpanjang berarti {nama} mendapat waktu lebih lama daripada kandidat lain — alasannya dibaca orang lain beberapa bulan lagi. | {nama} jadi punya waktu lebih lama dari kandidat lain. Tulis alasan yang jelas untuk yang membacanya nanti. | sedang. Awalan `Minimal ${MIN_ALASAN_BUKA} huruf. ` tetap di depannya. |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:213 | Link yang sekarang akan `<strong>`langsung berhenti bekerja`</strong>`. Kalau kandidat menyimpannya, dia perlu link yang baru. Progres dan jawaban yang sudah masuk tidak hilang. Sesudahnya jendela kirim (email atau antrean WhatsApp) terbuka — sampai link barunya terkirim, barisnya di Progress rekrutmen berlencana merah “link baru belum dikirim”. | Link yang sekarang `<strong>`langsung mati`</strong>`, jadi kandidat butuh link baru. Jawaban yang sudah masuk tidak hilang. | sedang. [P6-dicek] jendela kirim hanya terbuka kalau sesi punya lamaran. Sesi tanpa lamaran justru menampilkan link untuk disalin (`SessionActions.tsx:224–229`). Lencana merah sudah diterangkan di kabar :288 kalau jendelanya ditutup. Kotak URGEN, 2 kalimat. |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:288 | `Link baru ${nama} BELUM dikirim, dan link lamanya sudah mati. Lencana merah “link baru belum dikirim” ` + 'di tab Psikotes akan mengingatkan — kirim dari sana lewat “Kirim link baru”.' | `Link baru ${nama} BELUM dikirim, dan link lamanya sudah mati. Kirim dari tab Psikotes lewat “Kirim link baru”.` | sedang. **`BELUM dikirim` dipertahankan huruf besarnya**: dicek `uji/f1f2/04-relink.spec.ts:32` (`/BELUM dikirim/`). |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:483 | Tes ini `<strong>`sudah tertutup`</strong>`. Menambah waktu membukanya lagi untuk{' '}`<strong>`{nama}`</strong>`, dan waktunya dihitung dari sekarang. Hasilnya tidak lagi setara dengan kandidat lain yang mengerjakan dengan waktu normal — terutama CFIT dan Kraepelin, yang angkanya dibandingkan antar orang. | Tes ini `<strong>`sudah tertutup`</strong>`. Menambah waktu membukanya lagi untuk{' '}`<strong>`{nama}`</strong>`, dihitung dari sekarang. Hasilnya jadi tidak setara dengan kandidat lain. | sedang. [P6-dicek] CFIT dan Kraepelin **tidak bisa** ditambah waktunya sama sekali (`tambahWaktuDitolak()`, `attempt-status.ts:12–24`; tombolnya diganti teks alasan). Jendela ini hanya muncul untuk DISC/PAPI/Belbin. Kotak URGEN. Judul `Buka lagi tes yang sudah tertutup?` tidak diubah (dicek `uji/peringatan/01-penegasan.spec.ts:75`). |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:505 | Tes ini belum tertutup — tambahan waktu ditambahkan ke waktu {nama}. Jawaban yang sudah masuk tetap tersimpan. | Tes ini belum tertutup, jadi waktu {nama} bertambah sebanyak itu. Jawaban yang sudah masuk tetap tersimpan. | sedang. Cocok dengan `grantExtraTime()`: belum mulai → durasi ditambah, berjalan → batasnya dimundurkan. |

##### Halaman sesi — tahap setelah interview, jadwal, data (sessions/[sessionId]/*)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:185 | `<strong>`Aplikasi tidak mengirim surat apa pun dari bagian ini.`</strong>` Penawaran kerja disusun dan dirundingkan di luar sistem — yang dicatat di sini hanya kejadiannya, supaya lamanya proses dan alasan penolakan bisa ditinjau nanti. | `<strong>`Bagian ini tidak mengirim surat apa pun.`</strong>` Anda hanya mencatat kejadiannya. | sedang. "Supaya bisa ditinjau nanti" dibuang (aturan gaya). Lihat Kotak: jadi teks abu tanpa kotak. |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:153 | setError(json.message ?? 'Gagal menyimpan.') | setError(json.message ?? PESAN_GAGAL_MENYIMPAN) → `PESAN_GAGAL_MENYIMPAN` | sedang. Sama seperti SessionActions:77, `fetch` tanpa `catch` (→ `PESAN_KONEKSI_PUTUS` kalau ditambah). |
| src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx:41 | setGalat(json?.message ?? 'Bahan jadwal gagal dibaca.') | setGalat(!res ? PESAN_KONEKSI_PUTUS : json?.message ?? PESAN_GAGAL_MEMUAT) → `PESAN_GAGAL_MEMUAT` (dan `PESAN_KONEKSI_PUTUS` kalau `res` null) | sedang. `res` sudah bisa null karena `.catch(() => null)`. |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:172 | Tahap setelah interview | (tidak diubah) | rendah (P10). Usulan lama ("wawancara") berlawanan dengan istilah baku "interview". Yang diseragamkan justru kata "wawancara" di panel ini, lihat baris berikut. |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:174, :48, :195, :221, :213, :581, :582 | Hasil wawancara, penawaran kerja, dan masuk kerja. · 'Wawancara selesai dan hasilnya memadai. Penawaran bisa dicatat setelah ini.' · judul="Hasil wawancara" · Pilih hasil wawancara · '…sebelum mencabut hasil wawancara.' · '…hasil wawancaranya “lolos”.' · 'Catat hasil wawancara dulu — …' | Hasil interview, penawaran kerja, dan masuk kerja. · 'Interview selesai dan hasilnya memadai. Penawaran bisa dicatat setelah ini.' · judul="Hasil interview" · Pilih hasil interview · '…sebelum mencabut hasil interview.' · '…hasil interviewnya “lolos”.' · 'Catat hasil interview dulu. Tahap penawaran muncul setelahnya.' | rendah, tambahan (P10, istilah). Satu panel memakai "interview" dan "wawancara" bergantian. `Hasil wawancara` hanya disebut di teks `tampak` skrip screenshot, bukan selektor. Id `catatan-wawancara` tidak diubah (dipakai `uji/perbaikan/02-keputusan-hrd.spec.ts:96`). |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:259 | placeholder="Apa yang menonjol, apa yang jadi pertimbangan. Ini yang dibaca ulang kalau ada yang bertanya berbulan-bulan kemudian." | placeholder="Apa yang menonjol dan apa yang jadi pertimbangan." | rendah (P5). |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:402 | Kalau separuh penolakan beralasan sama, itu temuan yang tidak akan muncul dari data lain mana pun. | Dari sini terlihat alasan yang paling sering, misalnya gaji. | rendah (P6). |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:523 | Sengaja terpisah dari rencana — kalau bergeser, keduanya tetap terbaca. | Isi tanggal sebenarnya walau berbeda dari rencana. | rendah (P4, P6). |
| src/app/hrd/sessions/[sessionId]/page.tsx:236 | Test dalam sesi ini | Tes dalam sesi ini | rendah (P10). |
| src/app/hrd/sessions/[sessionId]/page.tsx:228 | label="Kedaluwarsa link" | label="Link berlaku sampai" | rendah (P10). |

##### Hasil gabungan / cetak (sessions/[sessionId]/hasil/page.tsx)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:133 | {belumSiap.length} test belum punya hasil yang bisa dibaca:{' '}{…join(', ')}. Bagian di bawah menampilkan apa yang sudah ada saja — tidak ada angka yang dikira-kira. | {belumSiap.length} tes belum punya hasil: {belumSiap.map((a) => a.testDefinition.name).join(', ')}. Yang tampil di bawah hanya hasil yang sudah ada. | sedang. Jadi teks abu, lihat Kotak. |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:124 | {session.attempts.length} test ·{' '} | {session.attempts.length} tes ·{' '} | rendah (P10). |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:198 | Belum ada hasil yang bisa ditampilkan untuk test ini. | Belum ada hasil untuk tes ini. | rendah (P10). |

##### Halaman hasil per tes (results/[resultId]/page.tsx, ReviewActions.tsx)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/results/[resultId]/page.tsx:241 | Hasil belum dihitung. Tekan tombol “Hitung skor” di atas. | {attempt.testSession.simulasi ? 'Hasil simulasi tidak dihitung.' : bolehHitungUlang ? 'Hasil belum dihitung. Tekan “Hitung skor” di atas.' : 'Hasil belum dihitung. Minta admin menekan “Hitung skor”.'} | sedang. [P6-dicek] tombol "Hitung skor" hanya ada untuk admin dan **tidak** untuk sesi simulasi (`ReviewActions.tsx:116`, `bolehHitungUlang && !simulasi`). Perlu percabangan (ubahan kode kecil). Tiap cabang tidak lebih panjang dari teks lama. |
| src/app/hrd/results/[resultId]/page.tsx:223 | Perhitungan gagal: {result.errorMessage} | Perhitungan gagal: {result.errorMessage}{bolehHitungUlang ? ' Coba lagi lewat “Hitung skor” di atas.' : ' Minta admin mencoba lagi lewat “Hitung skor”.'} | sedang. Pesan error, jadi boleh lebih panjang karena menambah langkah. Tombolnya memang berlabel "Hitung skor" saat `CALCULATION_FAILED` (`ReviewActions.tsx:97`). Pesan engine mentah tetap tampil (sebabnya). |
| src/app/hrd/results/[resultId]/page.tsx:214 | Hasil ini dihitung dengan norma {…} versi {…}. Norma yang berlaku sekarang versi {…}. &quot;Hitung ulang&quot; (hanya admin) meminta versi norma dipilih tegas dan memakai rumus hasil ini sendiri; angka sebelumnya tetap tercatat di riwayat, dan yang sudah dikirim ke user tidak berubah. | (dihapus beserta kotaknya) | sedang. Bagian abu `usang` (:301–365) sudah mengatakan "Hasil ini dihitung dengan norma versi X; yang berlaku sekarang norma versi Y" lengkap dengan tombol "Bandingkan". Hak admin sudah tertulis di ReviewActions ("Hitung ulang khusus admin."). Lihat Kotak. |
| src/app/hrd/results/[resultId]/page.tsx:360 | Menyimpan angka terbaru ke hasil ini dilakukan admin lewat &quot;Hitung ulang&quot; di atas, atau lewat hitung ulang rentang di halaman Norma &amp; tafsir. Yang sudah dikirim ke user tidak berubah. | Admin bisa menyimpan angka terbaru lewat &quot;Hitung ulang&quot; di atas atau di halaman Norma &amp; tafsir. Yang sudah dikirim ke user tidak berubah. | rendah (P10). Kalau kotak :213 dihapus, kalimat ini bisa dipindah keluar dari syarat `banding &&` supaya selalu tampil di bagian `usang` (ubahan kecil, opsional). |
| src/app/hrd/results/[resultId]/page.tsx:505 | title="Riwayat review" | title="Riwayat tindakan" | rendah (P10). Usulan lama "Riwayat tinjauan". "Riwayat tindakan" disamakan dengan judul di halaman sesi ("Riwayat tindakan pada sesi ini"). Tombol "Tandai untuk review SPV HRD" tidak diubah (dicek skrip screenshot). |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:126 | Hitung ulang hanya oleh admin. | Hitung ulang khusus admin. | rendah (P10). Tidak lebih panjang dari teks lama. |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:155 | Rumus: `<strong>`{rumus}`</strong>` — rumus hasil ini sendiri; hitung ulang tidak pernah memindahkannya. Salinan yang sudah dikirim ke user `<strong>`tidak berubah`</strong>`. | Rumus tetap `<strong>`{rumus}`</strong>`. Salinan yang sudah dikirim ke user `<strong>`tidak berubah`</strong>`. | rendah (P4, P6). Benar menurut `hitungUlangSatuHasil()`: rumus hasil sendiri, `hasil_terkirim` tidak disentuh. |

##### Psikotes → Simulasi (simulasi/*)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/simulasi/SimulasiPanel.tsx:211 | Belum ada test yang aktif. Nyalakan dulu di halaman `<strong>`Test &amp; norma`</strong>`. | Belum ada tes yang aktif. Admin bisa menyalakannya di tab `<strong>`Tes`</strong>`. | sedang. Halaman "Test & norma" sudah tidak ada. Saklar aktif ada di Psikotes → Tes, khusus admin. Jadi teks abu, lihat Kotak. |
| src/app/hrd/simulasi/IsiSimulasi.tsx:86 | Kerjakan tesnya sendiri, persis seperti yang dialami kandidat. Tidak ada link yang dikirim ke siapa pun, dan hasilnya tidak dihitung sebagai pelamar. | Kerjakan tesnya sendiri, persis seperti kandidat. Tidak ada yang dikirim ke siapa pun, dan hasilnya tidak dinilai. | sedang. `closeAttempt()` melewati penilaian untuk sesi simulasi. "Tidak muncul sebagai pelamar" sudah disebut di panel "Simulasi Anda". |
| src/app/hrd/simulasi/SimulasiPanel.tsx:267 | Ini `<strong>`layar yang sungguhan`</strong>`, tanpa satu pun perbedaan dari yang dilihat kandidat. Waktunya berjalan sejak tombol Mulai ditekan dan dicatat server, jadi `<strong>`menutup tab tidak menghentikannya`</strong>`, dan tes yang waktunya habis tertutup — sama seperti kandidat. Satu-satunya yang berbeda tidak terlihat di layar: `<strong>`hasilnya tidak dihitung`</strong>` dan tidak tercatat sebagai pelamar. | Ini `<strong>`layar yang sungguhan`</strong>`, sama dengan yang dilihat kandidat. Waktu berjalan sejak Mulai ditekan, dan `<strong>`menutup tab tidak menghentikannya`</strong>`. Bedanya cuma satu: `<strong>`hasilnya tidak dihitung`</strong>`. | rendah (P4, P5). |
| src/app/hrd/simulasi/SimulasiPanel.tsx:277 | Yang `<strong>`berbeda`</strong>` dari yang dikerjakan kandidat: soalnya dipotong (…), CFIT memakai `<strong>`soal contoh`</strong>` — bukan soal aslinya, supaya bank soalnya tidak ikut terekam — `<strong>`waktunya tidak berjalan`</strong>`, aba-aba “pindah” di Kraepelin dimatikan, dan ada tombol `<strong>`Selesai latihan`</strong>` serta `<strong>`Lanjut ke bagian`</strong>` yang tidak dimiliki kandidat. Hasilnya tidak dihitung. Bentuk soal, cara menjawab, dan urutan bagiannya sama persis. | Bedanya dengan kandidat: soal dipotong (DISC, PAPI, Belbin `<strong>`5 soal`</strong>`, Kraepelin `<strong>`20 soal`</strong>`), CFIT memakai `<strong>`soal contoh`</strong>`, `<strong>`waktu tidak berjalan`</strong>`, dan aba-aba “pindah” mati. Ada tombol `<strong>`Selesai latihan`</strong>` yang tidak dimiliki kandidat. Hasilnya tidak dihitung. | rendah (P4, P5). [P6-dicek] kandidat **juga** punya "Lanjut ke bagian N" di CFIT bagian 1–3 sejak 11 Sep 2026 (`t/[token]/test/[attemptId]/CfitRunner.tsx:973`). Yang khusus simulasi hanya "Selesai latihan" (`CfitRunner.tsx:956`, `KraepelinGridRunner.tsx:944`). Kalimat pertama 21 kata dengan daftar; kalau mau ketat ≤15 kata, pecah jadi daftar butir. |
| src/app/hrd/simulasi/SimulasiPanel.tsx:205 | Boleh lebih dari satu — urutannya bebas dikerjakan, sama seperti kandidat. Yang ditampilkan hanya test yang sedang aktif. | Boleh lebih dari satu. Urutannya bebas, sama seperti kandidat. | rendah (P4, P10). [P6-dicek] "hanya tes yang sedang aktif" tidak tepat di mode rekam video: CFIT contoh selalu `isActive = false` tapi tetap ditawarkan (`IsiSimulasi.tsx:49`). Urutan bebas benar (`bolehBukaAttempt()`, `candidate-session.ts:176`). |
| src/app/hrd/simulasi/SimulasiPanel.tsx:203 | 3. Test yang ingin dicoba | 3. Tes yang ingin dicoba | rendah (P10). |

##### Psikotes → Tes, Norma (admin)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/psikotes/SaklarTes.tsx:91 | Matikan {nama}? Berhenti bisa dikirim ke kandidat baru. Link yang sudah dikirim tidak berubah. (+ :95 Dipakai paket lowongan yang masih dibuka: `<strong>`{…}`</strong>`. Link baru untuk kandidat lowongan itu akan DITOLAK sampai tesnya dinyalakan lagi atau dikeluarkan dari paketnya.) | Matikan {nama}? Tes ini tidak bisa dikirim lagi. Link yang sudah dikirim tetap berlaku. (+ :95 Masih dipakai lowongan `<strong>`{lowonganDibuka.join(', ')}`</strong>`. Link tes baru untuk lowongan itu akan gagal dibuat.) | rendah (P10). Paragraf merah ikut dirapikan karena satu kotak (URGEN, 2 kalimat inti). Benar: `createTestSession()` melempar kalau ada kode tes yang mati (`sessions.ts:110–117`). Syarat "sampai dinyalakan lagi atau dikeluarkan dari paket" dibuang karena sudah jelas. |
| src/app/hrd/psikotes/norma/[kode]/JalanHitungUlang.tsx:30 | `Hitung ulang ke ${jalan.versi} oleh ${jalan.oleh} (selesai dikerjakan ${jalan.dari} s.d. ${jalan.sampai}) belum selesai — ` + `${jalan.sisa} hasil belum memakai versi ini. Hasil yang sudah dikirim ke user ${… 'ikut diperbarui' : 'tidak diubah'}.` | `Hitung ulang ke ${jalan.versi} oleh ${jalan.oleh} belum selesai. ` + `Masih ${jalan.sisa} hasil (${jalan.dari} s.d. ${jalan.sampai}) memakai versi lama. Yang sudah dikirim ke user ${jalan.perbaruiTerkirim ? 'ikut diperbarui' : 'tidak diubah'}.` | rendah (P4, P5). |
| src/app/hrd/tes/IsiTes.tsx:211 | Belum ada definisi test. Jalankan `<code>`npm run db:seed`</code>`. | Belum ada definisi tes. Jalankan `<code>`npm run db:seed`</code>`. | rendah (P9, P10). Hanya "test" → "tes". Perintah terminal (P9) diserahkan ke batch 3 bersama baris P9 admin lain. |

#### Kotak

##### Halaman sesi `/hrd/sessions/[sessionId]`

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:146 (panel Keputusan setelah tes) | amber: "Kandidat ini belum menyelesaikan satu test pun …" | TIDAK URGEN | Teks abu satu baris: "Belum ada tes yang selesai, jadi keputusan belum bisa dicatat." |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:160 (panel Keputusan, sesudah simpan) | hijau "Surat pemberitahuan sudah dikirim ke pelamar." / amber "Keputusan tersimpan, tetapi suratnya tidak terkirim. …" | status (muncul hanya sesudah simpan) | Berhasil: teks hijau tanpa kotak: "Surat penolakan sudah dikirim ke kandidat." Gagal: tetap kotak amber (URGEN, kandidat belum tahu): "**Keputusan tersimpan, tapi surat penolakan tidak terkirim.** {sebab} Kabari kandidat sendiri kalau perlu." Tidak pernah tampil bersamaan dengan :296 (mode ubah vs sudah simpan). |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:296 (panel Keputusan, pilih Tidak lolos) | amber: "Pelamar akan menerima surat pemberitahuan. …" | URGEN | Tetap kotak (satu-satunya di panel saat mode ubah): "**Kandidat akan menerima surat penolakan.** Surat ini tidak bisa ditarik, tapi alasan dan catatan Anda tidak ikut dikirim." |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:333 (Penegasan "Cabut keputusan?") | amber: "Surat penolakan yang sudah terkirim tidak bisa ditarik. Kalau kandidat sudah menerimanya, kabari dia secara terpisah." | URGEN | Tetap kotak: "Surat penolakan yang sudah terkirim **tidak bisa ditarik**. Kalau kandidat sudah menerimanya, kabari dia sendiri." |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:255 (panel Keputusan) | rose: {error} | galat | Tetap (muncul hanya saat galat). |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:211 (panel Kelola sesi, Buat link baru) | amber: "Link yang sekarang akan langsung berhenti bekerja. …" (4 kalimat) | URGEN | Tetap kotak, 2 kalimat: "Link yang sekarang **langsung mati**, jadi kandidat butuh link baru. Jawaban yang sudah masuk tidak hilang." |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:247 (panel Kelola sesi, link baru untuk disalin) | hijau berlatar: "Link baru dibuat. Salin sekarang — link ini tidak bisa ditampilkan lagi." + kotak link | URGEN | Tetap kotak (berisi link yang harus disalin, tidak tampil bersamaan dengan :211): "Link baru sudah dibuat. Salin sekarang, link ini tidak ditampilkan lagi." |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:275 (panel Kelola sesi, kabar sesudah kirim) | hijau berlatar: {kabar} | status | Jadi teks hijau satu baris tanpa kotak, supaya tidak bersaing dengan kotak lain di panel. |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:321 (panel Kelola sesi, Batalkan sesi) | panel rose berisi alasan + tombol + "Bisa diaktifkan kembali kapan saja. Tidak ada data yang dihapus." | TIDAK URGEN | Pembatalan bisa dibatalkan ("Aktifkan kembali"), jadi tidak perlu latar merah. Panel netral (zinc) seperti panel Perpanjang. Tombol "Batalkan sesi" tetap bahaya. Teks tetap: "Bisa diaktifkan kembali kapan saja. Tidak ada data yang dihapus." |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:374 (panel Kelola sesi) | rose: {error} | galat | Tetap. |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:482 (Penegasan Tambah waktu, tes tertutup) | amber: "Tes ini sudah tertutup. … terutama CFIT dan Kraepelin …" | URGEN | Tetap kotak: "Tes ini **sudah tertutup**. Menambah waktu membukanya lagi untuk **{nama}**, dihitung dari sekarang. Hasilnya jadi tidak setara dengan kandidat lain." (kalimat 2–3 boleh digabung kalau ketat 2 kalimat: "…untuk **{nama}**, dan hasilnya jadi tidak setara dengan kandidat lain.") |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:184 (panel Tahap setelah interview) | kotak abu: "Aplikasi tidak mengirim surat apa pun dari bagian ini. Penawaran kerja disusun …" | TIDAK URGEN | Teks abu satu baris tanpa kotak: "**Bagian ini tidak mengirim surat apa pun.** Anda hanya mencatat kejadiannya." |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:579, :586 (panel Tahap, tahap berikutnya belum muncul) | kotak abu: "Tahap penawaran hanya untuk …" / "Catat penawaran dulu — …" | TIDAK URGEN | Teks abu tanpa kotak. Teks lihat baris istilah "interview" di atas. |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:190 (panel Tahap) | rose: {error} | galat | Tetap. |
| src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx:69 (panel Jadwal interview) | keterangan: "Jendelanya sama dengan Progress rekrutmen — saluran kandidat, formulir data diri, dan Lembar Kandidat untuk para penilai diatur di sana." | TIDAK PERLU | Hapus. Tombol "Atur jadwal & kirim" / "Ubah jadwal" sudah membuka jendelanya, dan isinya terlihat di sana. |
| src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx:73 (panel Jadwal interview) | hijau berlatar: {kabar} | status | Teks hijau satu baris tanpa kotak. |
| src/app/hrd/sessions/[sessionId]/JadwalSesiPanel.tsx:78 (Modal Jadwal interview) | rose: {galat} | galat | Tetap; teks lihat baris :41. |

##### Hasil gabungan `/hrd/sessions/[sessionId]/hasil`

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:132 (halaman hasil gabungan) | amber: "{n} test belum punya hasil yang bisa dibaca: … tidak ada angka yang dikira-kira." | TIDAK URGEN | Teks abu satu baris di bawah kepala: "{n} tes belum punya hasil: {nama}. Yang tampil di bawah hanya hasil yang sudah ada." (tiap tes yang kosong juga sudah menulis "Belum ada hasil untuk tes ini.") |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:140 (halaman hasil gabungan) | amber: "Perlu diperhatikan" + daftar peringatan engine | URGEN | Tetap kotak (satu-satunya di halaman). Dibaca sebelum memakai angkanya untuk memutuskan dan ikut tercetak. Isi daftar dari engine, tidak diubah. |
| src/app/hrd/sessions/[sessionId]/hasil/page.tsx:212 (halaman hasil gabungan, kaki) | keterangan ipsatif ±40 kata | TIDAK URGEN | Sudah teks abu; dipertahankan (CLAUDE.md mewajibkan pengecualian CFIT disebut). Em dash dirapikan di batch 3. |

##### Halaman hasil per tes `/hrd/results/[resultId]` & ReviewActions

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/results/[resultId]/page.tsx:213 (halaman hasil) | amber: "Hasil ini dihitung dengan norma … 'Hitung ulang' (hanya admin) meminta versi norma dipilih tegas …" | TIDAK PERLU | Hapus. Bagian abu `usang` di bawah kartu (:301) sudah menyebut versi saat dihitung vs versi berlaku dan punya tombol "Bandingkan dengan versi terbaru". |
| src/app/hrd/results/[resultId]/page.tsx:222 (halaman hasil) | rose: "Perhitungan gagal: {errorMessage}" | galat | Tetap; teks lihat baris :223. |
| src/app/hrd/results/[resultId]/page.tsx:228 (halaman hasil) | amber: "Perlu diperhatikan" + daftar peringatan | URGEN | Tetap kotak (satu-satunya sesudah :213 dihapus). Dibaca sebelum menekan "Konfirmasi hasil benar". |
| src/app/hrd/results/[resultId]/page.tsx:301 (halaman hasil, bagian versi lama) | kotak abu: "Hasil ini dihitung dengan norma versi …; yang berlaku sekarang …" + tombol | TIDAK URGEN | Tetap (netral, berisi tombol). |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:129 (panel Hitung ulang, admin) | kotak abu berisi pilihan norma, keterangan rumus, alasan | TIDAK URGEN | Tetap netral; teks lihat baris :155. |

##### Kartu hasil (results/[resultId]/*Profile.tsx; juga di Tinjau hasil dan /u)

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:238 (kartu Kraepelin kotak) | amber: "**Tombol PINDAH ditekan {j} kali dari {s} yang seharusnya.** Selisihnya ikut menentukan nilai: … Angka mentahnya tetap terbaca di tabel bawah." (3 kalimat) | URGEN | Tetap kotak (satu-satunya di kartu; disembunyikan di Tinjau hasil kalau peringatan engine sudah tampil). 2 kalimat: "**Tombol PINDAH ditekan {jumlahPindah} kali dari {penandaSeharusnya ?? '?'} yang seharusnya.** Selisihnya ikut menentukan nilai, angka mentahnya ada di tabel bawah." |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:412 (kartu Kraepelin kotak) | amber: "Skor yang bertanda "—" belum bisa ditentukan … Admin perlu memeriksa normanya." | TIDAK URGEN | Teks abu satu baris, tanpa perintah admin (kartu ini tampil di /u): "Skor bertanda "—" belum bisa ditentukan karena tidak ada rentang norma yang cocok." HRD tetap melihat peringatan engine. |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:690 (kartu Kraepelin kotak) | amber: "Grafik per bagian tidak bisa dibuat: PINDAH baru terjadi … Biasanya PINDAH tidak ditekan, atau …" | TIDAK URGEN | Teks abu satu baris: "Grafik per bagian butuh minimal dua bagian, sedangkan PINDAH baru ditekan {jumlahPindah === 0 ? 'nol kali' : `${jumlahPindah} kali`}." |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:476 (kartu Kraepelin, baris lama mengerjakan) | rumus + kalimat alasan ±70 kata ("Dibulatkan ke atas karena …; dikurangi satu karena …") | TIDAK URGEN | Rumus tetap (CLAUDE.md mewajibkannya). Kalimat alasan pindah ke ikon ⓘ / `title`. Teks satu baris: `Seluruh soal habis sebelum waktunya, jadi pembandingnya ikut lama mengerjakan: ${waktuPengerjaanDetik} detik ÷ 15 detik, dibulatkan ke atas, lalu − 1 = ${penandaSeharusnya ?? '—'}.` ("ke ATAS" jadi huruf kecil.) |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:365 (kartu Kraepelin, lipatan "Angka pembanding", hanya hasil v1) | dua paragraf ±75 kata tentang tes manual vs otomatis | TIDAK URGEN | Satu baris abu: "Tiga baris terakhir tidak menentukan nilai di bentuk ini, jadi Ketelitian bisa beda dari hitungan Excel HRD." |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:393 (kartu Kraepelin, hanya hasil v1) | kotak abu ±40 kata ("Kandidat menyelesaikan seluruh … Nilainya tidak dikurangi …") | TIDAK URGEN | Tetap netral; potong jadi 2 kalimat di batch 3 (hanya hasil lama v1). |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:709 (kartu Kraepelin, kaki norma) | kotak abu: "Skor 1–7 berasal dari {normaNama} versi {normaVersi} … Kalau normanya direvisi, hasil ini bisa dihitung ulang." / "… Admin perlu memasangnya lalu menghitung ulang." | TIDAK URGEN | Teks abu tanpa kotak: "Skor 1–7 dari **{normaNama}** versi {normaVersi}." / "Skor 1–7 belum bisa ditentukan karena normanya belum ada." (kalimat "bisa dihitung ulang" dan perintah admin tidak relevan untuk user /u.) |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:139 (kartu CFIT) | teks amber (tanpa kotak): "Tabel konversi tidak punya baris … Admin perlu memeriksa normanya." | TIDAK URGEN | Tetap teks amber kecil, tanpa perintah admin; lihat baris Teks :140. |
| src/app/hrd/results/[resultId]/KraepelinProfile.tsx:72 (kartu Kraepelin kolom, bentuk yang dimatikan) | amber: "Tidak ada kolom yang terhitung, jadi grafik kerjanya tidak bisa digambar." | TIDAK URGEN | Teks abu satu baris (teks tetap). |

##### Psikotes → Simulasi

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/simulasi/SimulasiPanel.tsx:210 (panel susun simulasi) | amber: "Belum ada test yang aktif. Nyalakan dulu di halaman Test & norma." | TIDAK URGEN | Teks abu: "Belum ada tes yang aktif. Admin bisa menyalakannya di tab **Tes**." |
| src/app/hrd/simulasi/SimulasiPanel.tsx:240 (panel susun simulasi) | rose: {error} | galat | Tetap. |
| src/app/hrd/simulasi/SimulasiPanel.tsx:266 (panel susun simulasi, mode sama persis) | kotak abu ±52 kata | TIDAK URGEN | Tetap netral, dipendekkan jadi 3 kalimat pendek (lihat baris Teks :267). |
| src/app/hrd/simulasi/SimulasiPanel.tsx:276 (panel susun simulasi, mode rekam video) | kotak abu ±71 kata | TIDAK URGEN | Tetap netral, dipendekkan (lihat baris Teks :277). |
| src/app/hrd/simulasi/SimulasiPanel.tsx:357 (Penegasan "Hapus simulasi ini?") | amber: "Ini simulasi rekam video. Kalau perekaman belum selesai, tab yang sedang dipakai merekam akan berhenti bekerja." | URGEN | Tetap kotak: "Ini simulasi **rekam video**. Kalau perekaman belum selesai, tab yang dipakai merekam ikut berhenti." |

##### Psikotes → Tes, Video, Bank soal CFIT

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/tes/IsiTes.tsx:219 (tab Tes) | amber: "Kelengkapan — {n} hal menunggu HRD atau psikolog" + daftar; juga tampil amber saat 0 hal | URGEN (hanya saat ada butir) | Ada butir: tetap kotak (satu-satunya di tab, berisi tautan "Benahi"), judul "Kelengkapan: {n} hal menunggu HRD atau psikolog". Nol butir: tanpa kotak, teks abu "Kelengkapan: tidak ada yang menunggu." (kotak amber untuk keadaan beres menyesatkan.) |
| src/app/hrd/tes/IsiTes.tsx:388 (tab Tes, kaki) | keterangan ±51 kata | TIDAK URGEN | Teks abu satu baris: "Mematikan tes tidak mengubah link yang sudah dikirim. Setiap perubahan dicatat." (bagi non-admin: "Hanya admin yang bisa menyalakan atau mematikan tes.") Kalimat "angka tidak dikarang" sudah ada di kepala halaman Psikotes. |
| src/app/hrd/tes/IsiTes.tsx:396, :415 (tab Tes) | `Rincian` "Riwayat perubahan", "Riwayat norma per tes" | TIDAK URGEN | Sudah terlipat. Paragraf pembuka :417 ("Norma versi lama sengaja tidak dihapus …") TIDAK PERLU, hapus. |
| src/app/hrd/psikotes/SaklarTes.tsx:90 (penegasan Matikan tes) | amber + paragraf rose "Dipakai paket lowongan … akan DITOLAK …" | URGEN | Satu kotak amber, tanpa paragraf rose terpisah (nama lowongan dicetak tebal). Teks lihat baris Teks SaklarTes:91. |
| src/app/hrd/psikotes/IsiVideo.tsx:61 (tab Video instruksi) | KotakPeringatan: "Tautan video belum bisa dibaca dari database — kemungkinan migrasi Tahap H4 belum dijalankan (npm run db:deploy). …" | galat (muncul hanya saat database gagal) | Tetap kotak: "Tautan video gagal dibaca dari database. Kandidat tetap bisa mengerjakan tes." (perintah `npm run db:deploy` diserahkan ke batch 3, P9.) |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:179 (halaman Bank soal CFIT) | KotakPeringatan 47 kata: "Menambah atau mengubah soal dikunci. …" | TIDAK URGEN | Teks abu satu baris: "Soal tidak bisa ditambah atau diubah sampai ada tabel IQ baru dari psikolog. Yang bisa diganti hanya gambarnya." Tombol "+ Versi baru bank soal" sudah mati dengan `title` alasannya. |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:192 / :197 / :202 (halaman Bank soal CFIT, salah satu) | KotakPeringatan keadaan penyimpanan (tabel belum ada / gambar belum dipindah / env Supabase kosong) | URGEN | Tetap kotak (saling meniadakan, jadi selalu paling banyak satu): di produksi gambarnya tidak tampil ke kandidat. Teks dirapikan di batch 3 (P4/P9). |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:553 (Modal Ganti gambar) | daftar rose `cek.tolak` | galat (validasi berkas) | Tetap. |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:560 (Modal Ganti gambar) | KotakPeringatan `cek.peringatan` | URGEN | Tetap kotak (satu-satunya di jendela): dibaca sebelum menekan "Ganti gambar". Teksnya dari `periksaGambarBaru()`, di luar area. |

##### Psikotes → Norma & tafsir `/hrd/psikotes/norma/[kode]`

| file:baris | isi sekarang | kategori | usulan tampilan & teks |
|---|---|---|---|
| src/app/hrd/psikotes/norma/[kode]/JalanHitungUlang.tsx:22 (halaman Norma & tafsir, di atas tab) | amber: "Hitung ulang ke … belum selesai — …" + tombol Lanjutkan/Hentikan | URGEN | Tetap kotak (satu-satunya di halaman saat ada). Teks lihat baris Teks :30. |
| src/app/hrd/psikotes/norma/[kode]/page.tsx:488 (BandingRepo, tab Norma/Tafsir) | hijau "Berkas di repo … sama persis …" / amber "Versi {v} yang berlaku berbeda dari berkas di repo … commit ke repo …" | TIDAK URGEN | Tanpa kotak. Sama: teks abu satu baris "Sama dengan berkas di repo." Berbeda: teks amber satu baris "Berbeda dari berkas di repo. Unduh versi ini di tab Riwayat versi untuk disamakan." (butir merahnya sudah ada di Kelengkapan tab Tes.) Supaya tidak bertumpuk dengan JalanHitungUlang. |
| src/app/hrd/psikotes/norma/[kode]/page.tsx:224 (tab Aturan profil DISC) | amber: "{n} kombinasi belum ada aturannya" + chip + lencana + paragraf 3 kalimat; juga amber saat "Semua kombinasi tanda sudah punya aturan." | URGEN (hanya saat n > 0) | n > 0: tetap kotak, paragraf jadi 2 kalimat: "Line dengan pola ini tampil tanpa profil. Aturannya ditambahkan setelah psikolog menetapkannya." n = 0: tanpa kotak, teks abu "Semua kombinasi tanda sudah punya aturan." |
| src/app/hrd/psikotes/norma/[kode]/page.tsx:271 (tab Tafsir/Aturan, kaki) | keterangan ±54 kata | TIDAK URGEN | Teks abu satu baris: "Kalimat dan aturan hanya dari dokumen HRD atau psikolog." Kalimat PAPI/DISC tambahan tetap. |
| src/app/hrd/psikotes/norma/[kode]/page.tsx:458 (tab Riwayat versi, kaki) | keterangan 3 kalimat dengan perintah terminal | TIDAK PERLU | Hapus kalimat sidik & perintah terminal (batch 3, P9). Sisakan "Versi lama tidak pernah dihapus." |
| src/app/hrd/psikotes/norma/[kode]/NormaPanel.tsx:382 (panel Norma DISC) | keterangan 3 kalimat ±41 kata | TIDAK URGEN | Teks abu 2 kalimat: "Nilai di luar tabel memakai baris terdekat. Sel kosong tetap kosong, tidak diisi tebakan." |
| src/app/hrd/psikotes/norma/[kode]/NormaPanel.tsx:189, TafsirPanel.tsx:119/427/674/693/791/924/942 | sel/isian berlatar amber saat diubah | (bukan kotak) | Penanda sel berubah. Tidak dihitung, dibiarkan. |
| src/app/hrd/psikotes/norma/[kode]/TafsirPanel.tsx:643 (panel Aturan profil DISC) | keterangan 3 kalimat ±46 kata | TIDAK URGEN | Teks abu 2 kalimat: "Aturan dibaca berurutan, dan nomor pertama yang cocok jadi No Profil. Aturan hanya bisa diubah, tidak ditambah atau dibuang." Kalimat pemeriksaan kombinasi TIDAK PERLU (penolakannya muncul sendiri saat simpan). |
| src/app/hrd/psikotes/norma/[kode]/PenerapanPanel.tsx:412, :423 (panel Penerapan) | rose: {galat} | galat | Tetap. |
| src/app/hrd/psikotes/norma/[kode]/PenerapanPanel.tsx:424 (panel Penerapan) | hijau berlatar: {kabar} | status | Teks hijau satu baris tanpa kotak. |
| src/app/hrd/psikotes/norma/[kode]/PenerapanPanel.tsx:405 (panel Penerapan, kaki) | "Versi lama tidak pernah dihapus — hasil lama tetap merujuknya." | TIDAK PERLU | Hapus kalimat tetapnya, sisakan `salahAlasan` kalau ada. Sudah dikatakan di tab Riwayat versi. |

---

# Lampiran — teks terkunci (tidak diusulkan diubah)

Dikunci skrip pemeriksa (`cek:*`, `verify:*`, spec di `uji/`) atau ditetapkan HRD kata per kata. Mengubahnya butuh keputusan terpisah.

### Area A — Halaman kandidat (/t, /s, _ui, pesan API kandidat)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/app/t/[token]/test/[attemptId]/StartPanel.tsx:120 | Mulai test sekarang | uji/audit/cfit-tutup.ts, jawaban-urutan.ts, kraepelin-urutan.ts (`/Mulai test sekarang/`); dikutip kata per kata di naskah InfoPsikotes |
| src/lib/waktu-sinkron.ts:46 (`PESAN_KONEKSI`) | Koneksi ke server terganggu. Halaman ini terus mencoba tersambung lagi — waktu tes tetap berjalan, jadi jangan tutup halaman ini. | scripts/cek-sesi-buka.ts (tanpa angka) + uji/audit/waktu-500.ts (`/koneksi ke server terganggu/i`) + uji/screenshot/foto-kandidat.ts. Catatan: bagian SESUDAH awalan boleh dirapikan (P4) tanpa memecah uji |
| src/app/_ui/BannerVersi.tsx:24 | Versi baru aplikasi sudah tersedia. Simpan pekerjaan Anda, lalu muat ulang halaman. | uji/psikotes/09-versi-baru.spec.ts; dikutip kata per kata di CLAUDE.md (Pemberitahuan "versi baru tersedia") |
| src/lib/screening.ts:381 (`TANPA_NASKAH`) | Form screening / Kirim jawaban / Saya tidak bersedia melanjutkan | brief (TANPA_NASKAH); uji/e2e/alur-psikotes.ts (`/^Kirim jawaban$/`). Catatan: judul "Form screening" juga tampil di halaman tes teknis — layak ditanyakan ke HRD |
| src/lib/nama-tes.ts:48–63 | Tes A, Tes B, Tes C, Tes Kerja A, Tes Kerja B | keputusan HRD (CLAUDE.md: Nama test disamarkan di layar kandidat); scripts/cek-profil.ts |
| src/lib/screening.ts:33–68 (`ISIAN_BAKU`, isian telepon) | Nama lengkap / Jenjang jabatan yang dilamar / Posisi yang dilamar / Alamat email / Nomor WhatsApp | scripts/cek-screening.ts |
| src/lib/screening.ts:1408 | Pilih bulan dan tahunnya. | scripts/cek-screening.ts:1217 |
| src/app/t/[token]/profile/ProfileForm.tsx:279, AksiKirim.tsx:103, KraepelinGridRunner.tsx:834 | Simpan & lanjut / Selesai & kirim / Aktifkan suara aba-aba | uji/screenshot/foto-kandidat.ts (dipakai sebagai pemilih tombol) |
| src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx:902 | Jawaban yang sudah dipilih tidak dapat diubah. | keputusan HRD (CLAUDE.md: Kraepelin — TIDAK BISA KEMBALI ke soal sebelumnya; kalimat petunjuk HRD) |

### Area B — Surat, WhatsApp, dan halaman user departemen (/u)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/lib/whatsapp.ts:202 | `naskahTesWa()` seluruhnya — "Selamat, lamaran Anda… lolos ke tahap tes psikotes.", "Silakan kerjakan lewat link berikut:", "*Link berlaku sampai 24 jam ke depan.*", "*Link ini hanya untuk Anda, mohon tidak diteruskan kepada orang lain.* Kerjakan di tempat yang tenang…" (juga naskah email undangan tes) | cek:whatsapp, cek:undangan, cek:surat; keputusan HRD (CLAUDE.md: "Email & WhatsApp satu bunyi", naskah diperbarui 7 September 2026) |
| src/lib/whatsapp.ts:152 | `naskahScreeningWa()` — "Terima kasih sudah mengirimkan lamaran…", "Mohon luangkan waktu untuk membaca ketentuan kerja (SoW)…" (juga isi awal WA tes teknis) | cek:whatsapp, cek:undangan |
| src/lib/naskah-undangan.ts:36 | Undangan Mengerjakan Tes Rekrutmen — Infarm | cek:undangan |
| src/lib/template-kiriman.ts:683 | `naskahScreeningEmail()` — "Terima kasih atas lamaran yang Bapak/Ibu kirimkan…", "Link ini khusus untuk Bapak/Ibu, mohon tidak dibagikan." dst. | cek:undangan (isi awal email tes teknis = naskah lama) |
| src/lib/template-kiriman.ts:715 | `naskahPenolakan()` — "Setelah mempertimbangkan proses seleksi…", "Kami mengucapkan terima kasih dan selamat berkarya." | cek:undangan; keputusan HRD (CLAUDE.md: "Template penolakan satu bunyi") |
| src/lib/template-kiriman.ts:611 | `NASKAH_UNDANGAN_INTERVIEW_EMAIL` — "Selamat, Bapak/Ibu kami undang untuk mengikuti tahap interview…" | naskah bawaan; cek:surat, uji/perbaikan/render-surat-interview.ts |
| src/lib/template-kiriman.ts:659 | `CONTOH_PRESCREENING_WA` — "Halo {{nama}}, ini Tim Rekrutmen Infarm…" | cek:undangan (baris 412–413) |
| src/lib/template-kiriman.ts:152 | `KALIMAT_DISARANKAN_PSIKOTES` — "Link berlaku sampai 24 jam ke depan" (bunyi lama "Tautan … kedepan" tetap dikenali), "mohon tidak diteruskan kepada orang lain" | cek:undangan, cek:whatsapp; keputusan HRD |
| src/lib/template-kiriman.ts:559, :571, :577, :587, :602 | Perihal bawaan: "Undangan Mengerjakan Tes Rekrutmen — Infarm", "SoW & Form Screening — Infarm", "Pemberitahuan Hasil Seleksi — Infarm", "Form Screening — Infarm", "Undangan Interview — Infarm" (juga mailer.ts:435, :484) | cek:undangan, cek:surat, uji/perbaikan/05-interview-email.spec.ts |
| src/lib/surat-interview.ts:57 | `PENUTUP_INTERVIEW` — "Mohon balas email ini apabila waktu tersebut berhalangan…", "Hormat kami,", "Tim Rekrutmen Infarm" | cek:surat (baris 244) |
| src/lib/surat-interview.ts:83 | \`Hari & waktu: … - Selesai\` | keputusan HRD (CLAUDE.md: "Kandidat menerima 08.00 - Selesai"); LABEL_RINCIAN_TETAP dicek cek:surat |
| src/lib/surat-interview.ts:95 | Mohon diisi paling lambat {tanggal}. | cek:surat (baris 243) |
| src/lib/surat-interview.ts:101 | Link tersebut hanya berlaku untuk Bapak/Ibu, mohon tidak diteruskan kepada orang lain. | frasa terkunci "mohon tidak diteruskan kepada orang lain" (brief) |
| src/lib/surat-interview.ts:120 | Perubahan Jadwal — {perihal} | cek:surat (baris 249), uji/perbaikan/05-interview-email.spec.ts |
| src/lib/surat-html.ts:118 | Tulisan tombol email: "Mulai tes", "Buka formulir", "Lihat hasil tes", "Buka link" | cek:surat (baris 64–76, 143, 242–245) |
| src/lib/hasil-user.ts:341 | `PERINGATAN_IPSATIF` — "Skor DISC, Belbin, dan PAPI Kostick bersifat ipsatif — …" (dipakai mailer.ts:934) | cek:hasil-user; brief |
| src/lib/hasil-user.ts:51 | `LABEL_BAGIAN` — "Keputusan prescreening", "Hasil psikotes", "Jawaban ujian tulis" (judul tab /u & butir email) | cek:hasil-user (baris 255) + banyak uji/psikotes |
| src/app/u/[token]/page.tsx:528, :557 | Rahasia — mohon tidak diteruskan | uji/akhir/akhir.spec.ts:68; frasa terkunci |
| src/app/u/[token]/page.tsx:417 | `PENGANTAR_DESKRIPSI_DISC_USER` | brief; keputusan HRD (CLAUDE.md: "DISC di /u") |
| src/lib/mailer.ts:936, :749 (kalimat terakhir) | …Mohon tidak diteruskan kepada orang lain. | frasa terkunci (brief) — usulan baris :749 di atas sengaja mempertahankan kalimat ini apa adanya |
| src/app/u/[token]/PenilaianInterview.tsx:80, :98, :176; page.tsx:484 | "Penilaian interview (Anda)", "Ubah penilaian", "Kirim penilaian" | dipakai sebagai pemilih di uji/screenshot/foto-kandidat.ts (baris 313–336) |

### Area C — Halaman HRD harian & kerangka

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/app/hrd/login/FormMasuk.tsx:43 | 'Email atau password salah, atau akun tidak aktif.' | uji/e2e/alur-lengkap.ts (regex /Email atau password salah/) |
| src/lib/labels.ts:308; src/app/hrd/lamaran/LamaranList.tsx:6157, 6165, 6264 | 'Link baru belum dikirim' | uji/f1f2/04-relink.spec.ts |
| src/app/hrd/lamaran/LamaranList.tsx:1443, 4811, 4848 | 'Buat link baru…' / 'Buat link baru?' / 'Ya, buat link baru' | uji/f1f2/04-relink.spec.ts, uji/akhir/akhir.spec.ts |
| src/app/hrd/lamaran/LamaranList.tsx:3649 | 'cek nama' | uji/perbaikan/07-cek-nama.spec.ts, scripts/cek-subjek-lamaran.ts |
| src/app/hrd/lamaran/LamaranList.tsx:3577; :4385 | `gugur di ${…}` | uji/perbaikan/01-tidak-lolos.spec.ts ('gugur di Inbox') |
| src/app/hrd/lamaran/LamaranList.tsx:3080 | 'Lowongan ditutup ({n} kandidat)' | uji/m1/m1.spec.ts (startsWith 'Lowongan ditutup (') |
| src/app/hrd/lamaran/TambahManual.tsx:916 | 'Pakai lamaran ini' | uji/akhir/akhir.spec.ts |
| src/app/hrd/page.tsx:165, 188, 209; src/app/hrd/_kandidat/WaktuTahap.tsx:27 | 'Perlu tindakan' · 'Posisi kandidat sekarang' · 'Keluar dari proses' · 'Waktu per tahap' | uji/akhir/akhir.spec.ts, uji/perbaikan/01-tidak-lolos.spec.ts |
| src/app/hrd/page.tsx:224 | 'tahap tidak tercatat' | keputusan/catatan di CLAUDE.md (Sesi akhir — M2b) |
| src/app/hrd/lamaran/page.tsx:1261, 1273; :1253 (awalan) | 'Pengiriman email belum diatur' · 'Pengaturan mailbox belum diisi' · 'Surat penolakan menyala' | penunjuk di uji/screenshot/foto-progress.ts (usulan di atas hanya mengubah kalimat sesudahnya) |
| src/app/hrd/lamaran/TambahManual.tsx:952, 931, 994; :647; :741 | 'Periksa lagi sebelum disimpan' · 'Buat lamaran baru terpisah' · 'Simpan & jalankan' · 'Sumbernya dari mana' · 'Kirim link lewat' | penunjuk di uji/screenshot/foto-progress.ts, foto-susulan.ts |
| src/app/hrd/lamaran/LamaranList.tsx:3221 | 'Terakhir dibuka dulu' | penunjuk di uji/screenshot/foto-progress.ts |
| src/app/hrd/KandidatTable.tsx:344 (awalan) | 'Ada skor yang belum jadi' | penunjuk di uji/screenshot/foto-umum.ts (usulan mempertahankan awalannya) |
| src/app/hrd/lamaran/InputLamaran.tsx:258 | 'Tarik email sekarang' | disebut di keluaran scripts/cek-mail.ts dan uji/screenshot/susun-manifest.mjs |

### Area D — Komponen bersama HRD (src/app/hrd/_ui/**)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/app/hrd/_ui/ProfilHasil.tsx:56 | `KALIMAT_IPSATIF` — "Skor DISC, PAPI, dan Belbin hanya bermakna di dalam diri satu orang — …" | brief (konstanta terkunci); CLAUDE.md "Tampilan hasil psikotes — M3" |
| src/app/hrd/_ui/ProfilHasil.tsx:47 | `DISC_TANPA_PROFIL_USER` — "Pola jawaban ini belum punya profil — perlu penilaian psikolog." | brief; keputusan HRD (CLAUDE.md: "DISC di /u"); uji/psikotes/01-hasil-cfit-disc.spec.ts |
| src/app/hrd/_ui/ProfilHasil.tsx:59 | `PENGANTAR_DESKRIPSI_DISC_USER` — "Gambaran umum gaya kerja, bukan diagnosis; …" | brief; keputusan HRD (CLAUDE.md: "DISC di /u") |
| src/app/hrd/_ui/ProfilHasil.tsx (kalimat tafsir per tes) | kalimat tafsir, kategori IQ, interpretasi Kraepelin yang dibaca dari data | konten psikometri (prisma/data/**) |
| src/app/hrd/_ui/JadwalInterview.tsx:502 | "Template email interview belum dibuat —" (P4; kalau diubah, pertahankan potongan "Template email interview belum dibuat") | uji/perbaikan/05-interview-email.spec.ts |
| src/app/hrd/_ui/JadwalInterview.tsx:245, :250, :252, :254, :255 | kabar yang diawali "Jadwal tersimpan…" (mis. "Jadwal tersimpan. Belum ada yang dikirim — kandidat dan pewawancara belum dikabari.", P4) | uji/perbaikan/05-interview-email.spec.ts (`getByText('Jadwal tersimpan')`) — usulan aman asal awalan "Jadwal tersimpan" tetap: `Jadwal tersimpan. Kandidat dan pewawancara belum dikabari.` |
| src/app/hrd/_ui/PindahLolosCv.tsx:228 | "belum ada — belum bisa dikirim" | uji/f1f2/09-t28-k2.spec.ts (`/belum ada — belum bisa dikirim/`) |
| src/app/hrd/_ui/PemilihLowonganKandidat.tsx:76 | "usulan dari subjek — sudah dicek" | uji/perbaikan/01-tidak-lolos.spec.ts |
| src/app/hrd/_ui/TinjauHasilTes.tsx:693, jawaban/BagianJawabanHasil.tsx:34 | "Hanya untuk HRD. Jawaban mentah tidak ikut terkirim ke user." | uji/psikotes/07-jawaban-audit.spec.ts, uji/psikotes/08-jawaban-halaman.spec.ts |
| src/app/hrd/_ui/jawaban/JawabanKraepelin.tsx:110 | "Soal sesi ini tidak tersimpan — tidak bisa diaudit per soal. …" (P4, P5, P9 "benih") | keputusan/rancangan M4 (CLAUDE.md: "Tampilan Jawaban & hitung ulang audit — M4" menyebut bunyinya) |
| src/app/hrd/_ui/TinjauHasilTes.tsx:607, KirimHasilUser.tsx (tombol) | tombol "Kirim hasil ke user" | uji/f1f2/05-hasil-k1.spec.ts, uji/papi/01-tafsir.spec.ts, uji/psikotes/01-hasil-cfit-disc.spec.ts, uji/psikotes/06-tangkap-layar.spec.ts, uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/_ui/JadwalInterview.tsx:496 | "Sudah dikabari di luar aplikasi" | keputusan HRD (CLAUDE.md: "Interview & Lembar Kandidat", nama pilihan disebut apa adanya) |

### Area F — Pesan error & kabar dari server ke layar HRD

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/lib/galat-klien.ts:16 | Terjadi kesalahan di server. Coba lagi; kalau berulang, hubungi administrator. (`PESAN_GALAT_SERVER`) | scripts/cek-lingkungan.ts (dipakai sebagai acuan; usulan di atas justru menyamakan pesan lain ke bunyi ini) |
| src/app/api/hrd/lowongan/[id]/route.ts:230, src/lib/cfit-gambar-simpan.ts:85 | … sudah diubah orang lain … / sudah diganti orang lain … | uji/alur/05-izin.spec.ts, uji/f1f2/03-dua-hrd.spec.ts (`/sudah diubah orang lain/`) |
| src/lib/sesi-buka.ts:78, :97 | potongan "dibatalkan" dan "sesi baru" | scripts/cek-sesi-buka.ts:124,134 (usulan di atas mempertahankan kedua potongan) |
| src/lib/hasil-user.ts:229, :462, :473, :557 | "ujian tulisnya belum dijawab", nama kandidat, "2 lowongan", "posisi", "tidak ada hasil baru", "Terima hasil" | scripts/cek-hasil-user.ts:105,359,363,377,400,457,610 |
| src/lib/lowongan.ts:291 | Paket tes lowongan ${…} memuat tes yang sedang dimatikan: … | scripts/cek-lowongan.ts:134-136 |
| src/app/api/hrd/kiriman/route.ts:408 | potongan "belum dicatat" | uji/f1f2/02-k3.spec.ts:57 (usulan di atas mempertahankannya) |
| src/lib/template-kiriman.ts:374 | Nama asli tes tidak boleh disebut — … | uji/f1f2/07-k4-k5.spec.ts:11 |
| src/lib/template-kiriman.ts:180 | `pesanBatasEmail()` — Email paling banyak ${BATAS_EMAIL_SEKALI} sekaligus … | scripts/cek-undangan.ts:373 |
| src/lib/disc-aturan.ts / src/lib/tafsir.ts (pesan masalah aturan profil DISC) | "… TANPA profil …", "cocok untuk kombinasi yang sama", "ditambah" | scripts/cek-tafsir.ts:236,269,273 |

### Area E1 — Halaman pengaturan HRD (Pengaturan lowongan, Dokumen, Template pesan)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:370 | Perubahan tersimpan. | uji/alur/05-izin.spec.ts, uji/f1f2/bantu.ts (`getByText(..., exact)`) |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:396, :412 | Simpan perubahan (tombol) | uji/f1f2/03-dua-hrd.spec.ts, uji/alur/05-izin.spec.ts, uji/perbaikan/07-cek-nama.spec.ts |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:334 | Tersimpan sebagai versi ${out.versi} dan langsung berlaku. (awalan) | uji/m1/m1.spec.ts |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:339 | Draf tersimpan. (awalan; sisanya diusulkan) | uji/m1/m1.spec.ts |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:402, :484 | ada perubahan yang belum disimpan / Ada draf belum terbit | uji/m1/m1.spec.ts |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:417, :432, :500, :721, :728 | Simpan draf / Simpan sebagai versi N / Mulai dari draf / + Pertanyaan, + Isian / + Judul bagian, + Kelompok (tombol); "Simpan sebagai versi N+1" juga keputusan 23 Okt 2026 | uji/m1/m1.spec.ts, uji/peringatan/01-penegasan.spec.ts; CLAUDE.md "Penyunting dokumen & lowongan ditutup — M1" |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:70 | Lowongan dibuka lagi. / Lowongan ditutup. Proses kandidat yang berjalan tetap jalan. | uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:151, :177 | Buka lagi lowongan {nama}? / Tutup lowongan {nama}? (bentuk pertanyaannya) | uji/peringatan/01-penegasan.spec.ts (regex) — usulan :151 mempertahankannya |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:170 | "lowongan ini masih berjalan" (frasa) | uji/akhir/akhir.spec.ts — usulan mempertahankannya |
| src/app/hrd/pengaturan-lowongan/[id]/KelolaLowongan.tsx:119, :156, :184 | Tutup lowongan / Buka lagi (tombol) | uji/akhir/akhir.spec.ts, uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/lowongan/LowonganManager.tsx:123, :341, :266 | Buka lowongan baru / Buka & atur rincian / Rincian lowongan (tombol & tautan) | uji/akhir/akhir.spec.ts |
| src/app/hrd/lowongan/LowonganManager.tsx:252 | {n} kandidat masih berjalan | uji/m1/m1.spec.ts |
| src/app/hrd/lowongan/LowonganManager.tsx:143 | Tidak muncul di pilihan posisi, saringan, maupun daftar Dokumen. | uji/m1/m1.spec.ts |
| src/app/hrd/lowongan/LowonganManager.tsx:165 | {n} lowongan ditutup tidak ditampilkan | uji/m1/m1.spec.ts (regex) |
| src/app/hrd/lowongan/UserLowongan.tsx:258, :288 | "tautan hasil milik" (frasa) / Ya, cabut izinnya | uji/f1f2/05-hasil-k1.spec.ts — usulan :258 mempertahankan frasa |
| src/app/hrd/lowongan/UserLowongan.tsx:339, :360, :371 | Tautan hasil lamanya tidak pulih / Ya, aktifkan / Aktifkan lagi | uji/peringatan/01-penegasan.spec.ts — usulan :339 mempertahankan frasa |
| src/app/hrd/screening/DaftarDokumen.tsx:252, :440, :501 | + Buat prescreening / + Buat tes teknis / + Buat formulir data diri / Salin teks / Buat & sunting | uji/m1/m1.spec.ts |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx:225, :296 | TANPA_NASKAH.judul / TANPA_NASKAH.labelSetuju ("Kirim jawaban") | daftar terkunci brief (`TANPA_NASKAH`, src/lib/screening.ts) |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx:227 | Isi paling lambat (tanggal batas tautan). Sesudah itu tautan ini tidak bisa dibuka lagi. | tiruan kepala halaman `/s/` (`FormScreeningKandidat`) — harus diubah bersama halaman kandidat, bukan sendiri |
| src/app/hrd/screening/NaskahManager.tsx:205, :206 | Saya setuju dan bersedia lanjut / Saya tidak bersedia (bawaan tombol SoW) | scripts/cek-screening.ts & uji/screenshot/isi-data.ts memakai bunyi yang sama sebagai data |
| src/app/hrd/screening/NaskahManager.tsx:403, :405, :420, :425, :428 | `N berlaku` / Belum pernah terbit / Ada draf / Belum dipakai lowongan mana pun / Dipakai N lowongan | CLAUDE.md "Pustaka naskah: daftar di kiri, pratinjau di kanan" (tabel istilah yang sengaja dipisah dari "dipakai") |
| src/app/hrd/template-pesan/page.tsx:274, :338, :339, :391 (dan isi kotak penyunting) | naskah bawaan WA/email (psikotes, penolakan, prescreening WA, undangan interview, tes teknis) | src/lib/template-kiriman.ts & naskah-interview.ts — cek:undangan, cek:whatsapp (dipegang agen lain) |

### Area E2 — Halaman psikotes & hasil HRD (psikotes/**, tes/**, simulasi/**, results/**, sessions/**)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:140, :234 | Buat link baru · Ya, buat link baru | uji/f1f2/04-relink.spec.ts, uji/akhir/akhir.spec.ts |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:304 | Kirim link psikotes BARU | uji/f1f2/04-relink.spec.ts |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:448 | Tambah waktu | uji/peringatan/01-penegasan.spec.ts, scripts/cek-sesi-buka.ts |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:454 | Ya, buka lagi & tambah waktu (4 kata, P5) | uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:203 | Cabut (tombol; disarankan "Cabut keputusan" tapi dicari `exact: true`) | uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:316, :318 | Cabut keputusan? · Ya, cabut keputusan | uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx:43 | Tidak lolos test (sebaiknya "tes", tapi dicari regex `/Tidak lolos test/`) | uji/screenshot/foto-psikotes.ts |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:252 | Catatan pewawancara | uji/perbaikan/02-keputusan-hrd.spec.ts |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:52, :62 | Perlu interview lanjutan · Kandidat tidak hadir | scripts/cek-hasil-user.ts |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:114, :184 | Tandai untuk review SPV HRD (5 kata, P5/P9) | uji/peringatan/01-penegasan.spec.ts |
| src/app/hrd/results/[resultId]/page.tsx:461 | Audit trail perhitungan (P9) | uji/screenshot/foto-psikotes.ts (`/Audit trail/`) |
| src/app/hrd/results/[resultId]/page.tsx:268 | Dilihat user — {nama} (P4; potongan "Dilihat user" harus tetap) | uji/screenshot/foto-psikotes.ts (`/Dilihat user/`) |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:204 | Hasil Kraepelin (bentuk kotak) | uji/akhir/akhir.spec.ts |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:279 | Hal yang perlu dihindari saat membaca hasil | uji/akhir/akhir.spec.ts |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:485, :486 | Rumus pembanding PINDAH ("… ÷ 15 detik, dibulatkan ke ATAS, lalu − 1 = …", "Waktunya habis, jadi pembandingnya sama dengan tes penuh …") | keputusan HRD (CLAUDE.md: Kraepelin bentuk KOTAK, "Rumusnya ditulis apa adanya di bawah baris itu") |
| src/app/hrd/results/[resultId]/CfitProfile.tsx:262 | Catatan penting untuk pembaca hasil (HRD & Leader) | keputusan HRD (CLAUDE.md: Kategori, ambang, dan interpretasi IQ) |
| src/app/hrd/results/[resultId]/DiscProfile.tsx:34–36 | GRAPH 1 MOST / Mask Public Self, GRAPH 2 LEAST / Core Private Self, GRAPH 3 CHANGE / Mirror Perceived Self | penamaan lembar kerja HRD (CLAUDE.md & komentar berkas) |
| src/app/hrd/results/[resultId]/*Profile.tsx (interpretasi, kategori, catatan, halDihindari, ringkasanPola, kelebihan/kekurangan, profesi, deskripsi) | kalimat tafsir dari data | konten psikometri (`prisma/data/**`, versi tafsir) |
| src/app/hrd/simulasi/SimulasiPanel.tsx:158 | `${t.jumlahSoal} soal contoh — bukan soal aslinya` | keputusan HRD (CLAUDE.md: Bank soal CONTOH CFIT) |
| src/app/hrd/simulasi/SimulasiPanel.tsx:182, :251 | Rekam video instruksi · Mulai simulasi | uji/screenshot/foto-psikotes.ts, foto-susulan.ts |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:166 | Tampilkan kunci | uji/screenshot/foto-psikotes.ts, foto-umum.ts |

---

# Batch 3 — draf (12 November 2026, branch `copy-audit-batch-3`, belum diterapkan)

Cakupan: teks baru di `interview-ringkas` sejak titik percabangan `e9d63b2`, termasuk yang ditambah sesudah penggabungan (jendela jadwal interview, notifikasi pengiriman, dropdown saringan, `IsianTanggal`, B1). Ditambah sisa perbaikan audit yang tidak ikut masuk, penyeragaman "link", kotak antrean WhatsApp, sisa batch 2, dan kotak berwarna di layar baru.

**Cara memilih baris.** Semua teks layar di berkas yang berubah sejak `e9d63b2` dipindai otomatis. Yang ditandai: tanda pisah panjang, titik koma, kata yang dihindari, kalimat lebih dari 18 kata, huruf besar untuk penekanan, dan kata "tautan". Hasil pindaian 725 tanda. Sebagian besar ternyata potongan kode (`throw error;`, nama aksi `'CADANGAN'`, kueri SQL) atau pesan yang hanya tampil ke pengembang (`lingkungan.ts`, log server), jadi dibuang. **Baris yang sudah sesuai aturan tidak dicantumkan.**

Tanda pisah panjang yang dipakai sebagai **penanda nilai kosong** (`'—'` sendirian di sel atau di `?? '—'`) dibiarkan. Itu bukan tanda pisah kalimat.

Baris bertanda [P6-dicek] berarti teks lamanya **salah** menurut kode, bukan sekadar gaya.

## 15 contoh sebelum → sesudah

| # | Tempat | Sebelum | Sesudah |
|---|---|---|---|
| 1 | Jendela Jadwal ulang, saluran WhatsApp [P6-dicek] | Panel WhatsApp terbuka sesudah disimpan — Anda yang menekan kirim. | Sesudah disimpan, pesannya masuk antrean WhatsApp. Anda yang menekan kirim. |
| 2 | Jendela Atur jadwal, saluran WhatsApp | Sesudah disimpan, antrean WhatsApp terbuka: satu “Buka WhatsApp” per kandidat — Anda yang menekan kirim. Tautan formulir ikut di pesan. Penilai tetap menerima email. | Sesudah disimpan, antrean WhatsApp terbuka. Anda membuka dan mengirim pesannya satu per satu. Link formulir ikut di pesan. Penilai tetap menerima email. |
| 3 | Jendela Atur jadwal, saluran Email | Email dari template Undangan interview ke N kandidat — tercatat terkirim atau gagal per kandidat. Formulir data diri ikut untuk yang belum mengisi, berlaku 14 hari. | Email undangan dikirim ke N kandidat dan tercatat per kandidat. Yang belum mengisi formulir data diri ikut menerima linknya (berlaku 14 hari). |
| 4 | Jendela Atur jadwal, nomor salah | Nomor WhatsApp belum terbaca: A, B — jadwalnya tetap tersimpan; pesannya baru bisa dibuka setelah nomornya dibetulkan lewat Detail kandidat. | Nomor WhatsApp belum terbaca: A, B. Jadwalnya tetap tersimpan. Betulkan nomornya lewat Detail kandidat untuk membuka pesannya. |
| 5 | Jendela Atur jadwal, kabar selesai | N jadwal tersimpan — masuk antrean WhatsApp; buka satu per satu. | N jadwal tersimpan. Pesannya masuk antrean WhatsApp. |
| 6 | Pesan galat antrean WhatsApp & notifikasi [P6-dicek] | …gagal masuk antrean. Kirim lewat “Lihat link tes” di barisnya. | …gagal masuk antrean. Salin linknya lewat menu ⋯ → Salin link. |
| 7 | Input lamaran, lamaran sudah punya link [P6-dicek] | Lamaran ini sudah punya link tes. Muat ulang halaman, lalu pakai “Lihat link tes” di tab Psikotes. | Lamaran ini sudah punya link tes. Muat ulang halaman, lalu pakai Salin link di menu ⋯. |
| 8 | Keterangan tab Psikotes & Tes teknis | Satu link: data diri, psikotes, lalu tes teknis (terbuka setelah psikotes selesai). Link dikirim dari sini; paketnya mengikuti lowongan masing-masing. Keputusan diambil setelah keduanya selesai. | Satu link untuk data diri, psikotes, dan tes teknis. Keputusan diambil setelah keduanya selesai. |
| 9 | Tidak lolos, surat dimatikan | Surat penolakan sedang dimatikan, jadi tidak ada email yang berangkat — hanya dicatat di aplikasi. | Surat penolakan sedang dimatikan. Penolakannya hanya dicatat, tanpa email. |
| 10 | Perpanjang link, sesudah berhasil | Berlaku sampai X. Linknya tidak berganti; kalau kandidat kehilangan pesannya, salin dan kirimkan lagi dari sini. | Berlaku sampai X. Linknya tetap sama. Kalau kandidat kehilangan pesannya, salin dan kirim lagi dari sini. |
| 11 | Ganti link | Barisnya bertanda “link baru belum dikirim” sampai link ini benar-benar terkirim — menyalinnya lalu mengirim sendiri tidak melepas tanda itu. | Barisnya bertanda “link baru belum dikirim” sampai link ini terkirim lewat aplikasi. Menyalin lalu mengirim sendiri tidak menghapus tanda itu. |
| 12 | Hasil Kraepelin (juga di /u) | Nilainya tidak dikurangi, tapi ketelitian di sini diukur dari jawaban sesedikit itu — jangan dibaca setara dengan kandidat yang mengerjakan penuh. | Nilainya tidak dikurangi. Ketelitiannya diukur dari jawaban sesedikit itu, jadi jangan disamakan dengan kandidat yang mengerjakan penuh. |
| 13 | Rincian lowongan, prescreening lewat aplikasi | tautan prescreening + SoW di aplikasi; HRD meninjau jawaban | link prescreening + SoW di aplikasi, HRD meninjau jawaban |
| 14 | Template pesan, pratinjau prescreening | Pertanyaan diambil dari prescreening yang dipasang di lowongan; SoW dari tautan di Rincian lowongan — keduanya data sungguhan. | Pertanyaan dan link SoW diambil dari lowongan ini, bukan contoh. |
| 15 | Kotak antrean WhatsApp (poin 4) | Buka WhatsApp satu per satu dan tekan Kirim sendiri. **Beri jeda antarpesan** supaya nomor Anda tidak ditandai spam. | **Beri jeda antarpesan** supaya nomor Anda tidak ditandai spam. |

## Poin 1 · Teks baru yang belum pernah diaudit

### 1a. Ditulis ulang (per baris)

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/_ui/JendelaJadwal.tsx:521 | Email dari template Undangan interview ke ${n} kandidat — tercatat terkirim atau gagal per kandidat. Formulir data diri ikut untuk yang belum mengisi, berlaku 14 hari. | Email undangan dikirim ke ${n} kandidat dan tercatat per kandidat. Yang belum mengisi formulir data diri ikut menerima linknya (berlaku 14 hari). | dicek: `formValidForDays: 14` |
| src/app/hrd/_ui/JendelaJadwal.tsx:523 | Sesudah disimpan, antrean WhatsApp terbuka: satu “Buka WhatsApp” per kandidat — Anda yang menekan kirim. Tautan formulir ikut di pesan. Penilai tetap menerima email. | Sesudah disimpan, antrean WhatsApp terbuka. Anda membuka dan mengirim pesannya satu per satu. Link formulir ikut di pesan. Penilai tetap menerima email. | |
| src/app/hrd/_ui/JendelaJadwal.tsx:524 | Kandidat sudah tahu jadwalnya. Tautan formulir tetap dikirim lewat saluran di bawah. Penilai tetap menerima email. | Kandidat sudah tahu jadwalnya. Link formulir tetap dikirim lewat saluran di bawah. Penilai tetap menerima email. | link |
| src/app/hrd/_ui/JendelaJadwal.tsx:528 | Template email interview belum dibuat — buat di Template pesan → Undangan interview. | Template email interview belum dibuat. Buat di Template pesan → Undangan interview. | |
| src/app/hrd/_ui/JendelaJadwal.tsx:540 | Nomor WhatsApp belum terbaca: {nama} — jadwalnya tetap tersimpan; pesannya baru bisa dibuka setelah nomornya dibetulkan lewat Detail kandidat. | Nomor WhatsApp belum terbaca: {nama}. Jadwalnya tetap tersimpan. Betulkan nomornya lewat Detail kandidat untuk membuka pesannya. | |
| src/app/hrd/_ui/JendelaJadwal.tsx:120 | Jadwal sedang disimpan satu per satu — jangan tinggalkan halaman ini sampai selesai. | Jadwal sedang disimpan. Jangan tinggalkan halaman ini sampai selesai. | |
| src/app/hrd/_ui/JendelaJadwal.tsx:241 | ` — belum ada yang dikirim.` · ` — masuk antrean WhatsApp; buka satu per satu.` | `. Belum ada yang dikirim.` · `. Pesannya masuk antrean WhatsApp.` | ekor kabar "N jadwal tersimpan" |
| src/app/hrd/_ui/JendelaJadwal.tsx:99 | `sudah dijadwalkan ${mulai} — ubah lewat "Jadwalkan ulang"` | `sudah dijadwalkan ${mulai}, ubah lewat "Jadwalkan ulang"` | sebab di daftar "Dilewati" |
| src/app/hrd/_ui/JendelaJadwal.tsx:266 | `${nama} — ${sebab}` | `${nama} (${sebab})` | |
| src/app/hrd/_ui/JendelaJadwal.tsx:253 | `Atur jadwal & kirim undangan — ${n} kandidat` | `Atur jadwal & kirim undangan · ${n} kandidat` | judul |
| src/app/hrd/_ui/JendelaJadwalUlang.tsx:319 | Panel WhatsApp terbuka sesudah disimpan — Anda yang menekan kirim. | Sesudah disimpan, pesannya masuk antrean WhatsApp. Anda yang menekan kirim. | [P6-dicek] kode memasukkan ke antrean (`json.antrean`), bukan membuka panel |
| src/app/hrd/_ui/JendelaJadwalUlang.tsx:317 | Email “Perubahan jadwal interview” ke ${tujuan} — tercatat terkirim atau gagal. | Email “Perubahan jadwal interview” dikirim ke ${tujuan} dan tercatat. | |
| src/app/hrd/_ui/JendelaJadwalUlang.tsx:153 | Jadwal baru tersimpan; jadwal lama masuk Riwayat… | Jadwal baru tersimpan. Jadwal lama masuk Riwayat… | |
| src/app/hrd/_ui/JendelaJadwalUlang.tsx:160 | Nomor WhatsApp kandidat belum terbaca — betulkan lewat Ubah data, lalu Kirim ulang undangan. | Nomor WhatsApp kandidat belum terbaca. Betulkan lewat Ubah data, lalu tekan Kirim ulang undangan. | |
| src/app/hrd/_ui/JendelaKirimUlang.tsx:66 | Undangan untuk ${nama} masuk antrean WhatsApp — "Undangan dibuka · WhatsApp" tercatat saat dibuka. | Undangan untuk ${nama} masuk antrean WhatsApp. Statusnya tercatat saat pesannya dibuka. | |
| src/app/hrd/_ui/JendelaKirimUlang.tsx:67 | Nomor WhatsApp ${nama} belum terbaca — betulkan lewat Ubah data, lalu ulangi. | Nomor WhatsApp ${nama} belum terbaca. Betulkan lewat Ubah data, lalu ulangi. | |
| src/app/hrd/_ui/JendelaKirimUlang.tsx:100 | (belum pernah tercatat — Email) | (belum pernah tercatat, jadi Email) | |
| src/app/hrd/_ui/JendelaKirimUlang.tsx:115 | Pesan masuk antrean WhatsApp (bilah di atas tabel) — Anda yang membuka WhatsApp dan… | Pesan masuk antrean WhatsApp di bilah atas tabel. Anda yang membuka WhatsApp dan… | |
| src/app/hrd/_ui/JendelaPerpanjang.tsx:121 | Link tetap sama — kandidat memakai tautan yang sudah dipegangnya. | Link tetap sama. Kandidat memakai link yang sudah diterimanya. | |
| src/app/hrd/_ui/JendelaPerpanjang.tsx:149 | Berlaku sampai X. Linknya tidak berganti; kalau kandidat kehilangan pesannya, salin dan kirimkan lagi dari sini. | Berlaku sampai X. Linknya tetap sama. Kalau kandidat kehilangan pesannya, salin dan kirim lagi dari sini. | |
| src/app/hrd/_ui/GantiLink.tsx:72 | Untuk link yang bocor atau salah kirim. Link lama langsung mati — khusus admin. | Untuk link yang bocor atau salah kirim. Link lama langsung mati. Khusus admin. | |
| src/app/hrd/_ui/GantiLink.tsx:92 | …sampai link ini benar-benar terkirim — menyalinnya lalu mengirim sendiri tidak melepas tanda itu. | …sampai link ini terkirim lewat aplikasi. Menyalin lalu mengirim sendiri tidak menghapus tanda itu. | |
| src/app/hrd/_ui/GantiLink.tsx:134 | Link lama langsung mati — termasuk kalau kandidat sedang mengerjakan tesnya. Jawaban yang sudah… | Link lama langsung mati, juga saat kandidat sedang mengerjakan tes. Jawaban yang sudah… | |
| src/app/hrd/_ui/JendelaKeluar.tsx:519 | Alasan ini berlaku untuk semua kandidat — boleh diganti per kandidat lewat pilihan di samping namanya. | Alasan ini berlaku untuk semua kandidat. Ganti per kandidat lewat pilihan di samping namanya. | |
| src/app/hrd/_ui/JendelaKeluar.tsx:670 | Pesan WhatsApp disiapkan sebagai antrean — Anda yang membuka dan menekan kirim satu per satu. | Pesan WhatsApp masuk antrean. Anda membuka dan mengirimnya satu per satu. | |
| src/app/hrd/_ui/JendelaKeluar.tsx:672 | Surat penolakan sedang dimatikan, jadi tidak ada email yang berangkat — hanya dicatat di aplikasi. | Surat penolakan sedang dimatikan. Penolakannya hanya dicatat, tanpa email. | "berangkat" |
| src/app/hrd/_ui/JendelaKeluar.tsx:674 | Kandidat tanpa alamat email tidak menerima surat — hanya dicatat di aplikasi. | Kandidat tanpa alamat email tidak menerima surat. Penolakannya hanya dicatat. | |
| src/app/hrd/_ui/JendelaKirim.tsx:584 | Link sudah terbit tetapi gagal masuk antrean. Kirim lewat “Lihat link tes” di barisnya. | Link sudah dibuat, tapi gagal masuk antrean. Salin linknya lewat menu ⋯ → Salin link. | [P6-dicek] tombol "Lihat link tes" sudah tidak ada |
| src/app/hrd/_ui/kiriman-berjalan.ts:219 | ${nama}: link sudah terbit tetapi gagal masuk antrean. Kirim lewat “Lihat link tes” di barisnya. | ${nama}: link sudah dibuat, tapi gagal masuk antrean. Salin linknya lewat menu ⋯ → Salin link. | [P6-dicek] sama |
| src/lib/lamaran-aksi.ts:223 | Lamaran ini sudah punya link tes. Muat ulang halaman, lalu pakai “Lihat link tes” di tab Psikotes. | Lamaran ini sudah punya link tes. Muat ulang halaman, lalu pakai Salin link di menu ⋯. | [P6-dicek] sama |
| src/app/hrd/lamaran/page.tsx:1400 | Email tidak akan terkirim, tapi link tes tetap bisa disalin lewat “Lihat link tes”. | Email tidak akan terkirim, tapi link tes tetap bisa disalin lewat Salin link di menu ⋯. | [P6-dicek] sama |
| src/app/hrd/_ui/JendelaKirim.tsx:640 | Tautan diterbitkan saat antrean disiapkan. Tidak ada yang terkirim otomatis. | Link dibuat saat antrean disiapkan. Tidak ada yang terkirim otomatis. | |
| src/app/hrd/_ui/JendelaKirim.tsx:1492 | Pesan yang sama — jangan dikirim dua kali | Pesan yang sama. Jangan dikirim dua kali. | |
| src/app/hrd/_ui/JendelaKirim.tsx:234 · sessions/[sessionId]/SessionActions.tsx:252, :304 | Kirim link psikotes BARU | Kirim link psikotes baru | huruf besar. :304 dicari `uji/f1f2/04-relink.spec.ts`, ubah ujinya bersamaan |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:237 | Link baru ${nama} BELUM dikirim, dan link lamanya sudah mati. Kirim dari tab Psikotes lewat “Kirim link baru”. | Link baru ${nama} belum dikirim, dan link lamanya sudah mati. Kirim dari tab Psikotes lewat “Kirim link baru”. | |
| src/lib/labels.ts:234 | Satu link: data diri, psikotes, lalu tes teknis (terbuka setelah psikotes selesai). Link dikirim dari sini; paketnya mengikuti lowongan masing-masing. Keputusan diambil setelah keduanya selesai. | Satu link untuk data diri, psikotes, dan tes teknis. Keputusan diambil setelah keduanya selesai. | keterangan tab, maks 2 kalimat |
| src/lib/labels.ts:241 | Lolos psikotes. Kirim tautan tes teknisnya di sini; yang sudah selesai naik ke atas. | Lolos psikotes. Kirim link tes teknisnya dari sini. Yang sudah selesai ada di atas. | tab Tes teknis (alur lama) |
| src/lib/labels.ts:250 | …Penilaian user hanya bahan bacaan — Anda boleh memutuskan kapan saja. | …Penilaian user hanya bahan bacaan. Anda boleh memutuskan kapan saja. | |
| src/lib/labels.ts:110 | Lolos screening — belum dibuatkan link | Lolos screening, belum dibuatkan link | |
| src/app/hrd/lamaran/LamaranList.tsx:4236 | Tautan gagal diterbitkan. | Link gagal dibuat. | |
| src/app/hrd/lamaran/LamaranList.tsx:4320 · sessions/[sessionId]/SessionActions.tsx:102 | Browser menolak menyalin — blok teksnya lalu salin manual. | Peramban menolak menyalin. Blok teksnya, lalu salin manual. | |
| src/app/hrd/lamaran/LamaranList.tsx:5299, :5355 | ${n} kandidat dipindahkan ke tahap berikutnya. Belum ada yang dikirim — kirim dari tab tujuannya. | ${n} kandidat dipindahkan ke tahap berikutnya. Belum ada yang dikirim. Kirim dari tab tujuannya. | |
| src/app/hrd/lamaran/LamaranList.tsx:5317 | Hanya memindahkan — tidak ada pesan yang dikirim. Prescreening lewat WhatsApp: … | Hanya memindahkan, tanpa mengirim pesan. Prescreening lewat WhatsApp: … | |
| src/app/hrd/lamaran/LamaranList.tsx:5378 | Kandidat dinyatakan lolos psikotes dan tes teknis, lalu pindah ke tab Interview — sama dengan tombol di Tinjau hasil. Tidak ada pesan yang dikirim. | Kandidat lolos psikotes dan tes teknis, lalu pindah ke tab Interview. Tidak ada pesan yang dikirim. | buang yang jelas dari tombol |
| src/app/hrd/lamaran/LamaranList.tsx:5379 | Keputusan atas hasil tesnya — sama dengan tombol di Tinjau hasil. Tidak ada pesan yang dikirim. | Keputusan atas hasil tesnya. Tidak ada pesan yang dikirim. | |
| src/app/hrd/lamaran/LamaranList.tsx:5630 | …WIB — kandidat tidak bisa membukanya. Perpanjang dulu lewat menu ⋯ → Perpanjang link. | …WIB, jadi kandidat tidak bisa membukanya. Perpanjang lewat menu ⋯ → Perpanjang link. | |
| src/app/hrd/lamaran/LamaranList.tsx:6189 | Tautan diterbitkan dan sudah dikirim lewat email ke… | Link dibuat dan sudah dikirim lewat email ke… | |
| src/app/hrd/lamaran/LamaranList.tsx:6194 | Tautan diterbitkan, tetapi emailnya tidak terkirim: | Link dibuat, tapi emailnya tidak terkirim: | |
| src/app/hrd/lamaran/LamaranList.tsx:6205–6206 | Tautan sudah diterbitkan, berlaku sampai X. Belum ada yang dikirim — langkah terakhir ada di WhatsApp Anda. | Link sudah dibuat, berlaku sampai X. Belum ada yang dikirim. Langkah terakhir ada di WhatsApp Anda. | |
| src/app/hrd/lamaran/TambahManual.tsx:326 | Nomornya belum bisa dipakai membuka WhatsApp — ${alasan} Betulkan dulu, atau kirim lewat email. | Nomor ini belum bisa membuka WhatsApp. ${alasan} Betulkan dulu, atau kirim lewat email. | |
| src/app/hrd/lamaran/TambahManual.tsx:562 | kapan orangnya mulai diproses — bukan hari ini, kalau prosesnya sudah lama berjalan di luar… | tanggal kandidat mulai diproses, bukan hari ini kalau prosesnya sudah lama berjalan di luar… | |
| src/app/hrd/lamaran/TambahManual.tsx:737 | Posisi ini belum punya paket tes yang aktif — link tesnya tidak akan bisa terbit. | Posisi ini belum punya paket tes yang aktif. Link tesnya tidak bisa dibuat. | |
| src/app/hrd/lamaran/TambahManual.tsx:743 | Sedang dimatikan: … — link tidak bisa terbit sampai tesnya… | Sedang dimatikan: …. Link tidak bisa dibuat sampai tesnya… | |
| src/app/hrd/lamaran/TambahManual.tsx:978 | Salah ketik masih bisa dibetulkan sesudahnya — buka Detail kandidat (menu ⋯) pada baris… | Salah ketik bisa dibetulkan nanti lewat Detail kandidat (menu ⋯) pada baris… | |
| src/app/hrd/lamaran/TambahManual.tsx:1048 | …lalu link tesnya diterbitkan dan undangannya… | …lalu link tesnya dibuat dan undangannya… | |
| src/app/hrd/lamaran/TambahManual.tsx:1161 | …tab Psikotes — tanpa membuat link baru, dan tanpa kandidat perlu menerima tautan lagi. | …tab Psikotes tanpa membuat link baru, jadi kandidat tidak perlu menerima link lagi. | |
| src/app/hrd/lamaran/InputLamaran.tsx:96 | Tiga cara memasukkan pelamar ke daftar. Hasilnya sama — yang berbeda cuma dari mana datanya datang. | Tiga cara memasukkan pelamar. Hasilnya sama, bedanya hanya sumber datanya. | |
| src/app/hrd/page.tsx:288 | Pencatatan jam tiap aksi mulai 23 Okt 2026 22.19 WIB; sebelum itu dari perkiraan data lama. | Pencatatan jam tiap aksi mulai 23/10/2026 22.19 WIB. Sebelumnya dari perkiraan data lama. | tanggal dd/mm/yyyy |
| src/app/hrd/page.tsx:291 | …(kemungkinan CV terusan) — betulkan email kandidatnya lewat Detail kandidat → Edit. | …(kemungkinan CV terusan). Betulkan email kandidatnya lewat Detail kandidat → Edit. | |
| src/app/hrd/pengaturan-lowongan/[id]/page.tsx:193–194 | — lowongan ini sudah ditutup, tapi proses mereka tetap jalan; barisnya di Progress rekrutmen bertanda “…”. | Lowongan ini sudah ditutup, tapi proses mereka tetap jalan. Barisnya di Progress rekrutmen bertanda “…”. | |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:699 | Tautan form di aplikasi — jawaban kandidat tersimpan dan ditinjau lewat “Tinjau jawaban”. | Link form di aplikasi. Jawaban kandidat tersimpan dan ditinjau lewat “Tinjau jawaban”. | |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx:896–897 | pertanyaan prescreening + tautan SoW lewat WhatsApp; HRD mencatat keputusan · tautan prescreening + SoW di aplikasi; HRD meninjau jawaban | pertanyaan prescreening + link SoW lewat WhatsApp, HRD mencatat keputusan · link prescreening + SoW di aplikasi, HRD meninjau jawaban | kartu Perjalanan pelamar |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:485 · src/lib/kunci-paket.ts:61 | …Simpan draf tetap boleh; untuk isi baru, gandakan dokumen ini lalu pasang salinannya… | …Simpan draf tetap boleh. Untuk isi baru, gandakan dokumen ini lalu pasang salinannya… | |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:829–830 | Satu baris jadi satu pertanyaan; baris berawalan # jadi judul bagian. Semua baris memakai satu bentuk jawaban — betulkan per kartu sesudahnya. | Satu baris jadi satu pertanyaan. Baris berawalan # jadi judul bagian. Semua baris memakai satu bentuk jawaban, betulkan per kartu sesudahnya. | |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx:910 | Seperti yang dilihat kandidat di halaman tautan. Isiannya bisa dicoba; tidak ada yang tersimpan. | Seperti yang dilihat kandidat. Isiannya bisa dicoba, tanpa tersimpan. | |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:92 | …saat tautannya diterbitkan. | …saat linknya dibuat. | |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:366 | Tautan diterbitkan | Link dibuat | label baris keterangan |
| src/app/hrd/_ui/IsiJawabanScreening.tsx:628 | Dibuka di tab baru. Hanya http/https yang diterima; berkasnya tidak disimpan di aplikasi. | Dibuka di tab baru. Berkasnya tidak disimpan di aplikasi. | "http/https" istilah teknis |
| src/app/hrd/_ui/TinjauHasilTes.tsx:696 | Paket yang diterima kandidat ini — tidak ikut berubah walau paket lowongannya diubah. | Paket yang diterima kandidat ini. Tidak berubah walau paket lowongannya diubah. | |
| src/app/hrd/_ui/TinjauHasilTes.tsx:845 | User melihat versi lain hasil ini, sesuai saat dikirim: a; b. | User melihat versi lain hasil ini, sesuai saat dikirim: a · b. | `join('; ')` → `join(' · ')` |
| src/app/hrd/_ui/KirimHasilUser.tsx:239–240 · KirimHasilMassal.tsx:167 | ✓ nama — terkirim ke email · ✗ nama — GAGAL: alasan | ✓ nama: terkirim ke email · ✗ nama: gagal, alasan | |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:854 | Pertanyaan diambil dari prescreening yang dipasang di lowongan; SoW dari tautan di Rincian lowongan — keduanya data sungguhan. | Pertanyaan dan link SoW diambil dari lowongan ini, bukan contoh. | |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:856 | Jadwalnya contoh — saat dikirim, tanggal, jam, dan tempat dibaca dari jadwal kandidat. | Jadwalnya contoh. Saat dikirim, tanggal, jam, dan tempat diambil dari jadwal kandidat. | |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:860 | Tanpa {{rincian}}, surat ini tidak memuat jadwal — sisipkan penandanya di tempat rincian jadwal seharusnya muncul. | Tanpa {{rincian}}, surat ini tidak memuat jadwal. Sisipkan penandanya di tempat jadwal seharusnya muncul. | |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:863 | Tautan kandidat baru diterbitkan saat dikirim. | Link kandidat baru dibuat saat dikirim. | |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx:890 | ${n} versi disalin dalam keadaan NONAKTIF — baca dulu, lalu centang "Aktif dalam rotasi". | ${n} versi disalin dalam keadaan nonaktif. Baca dulu, lalu centang "Aktif dalam rotasi". | |
| src/app/hrd/template-pesan/page.tsx:329 | Hanya untuk tautan ujian ALUR LAMA (tab "Tes teknis (alur lama)"). Kandidat alur gabung menerima tes teknisnya lewat template undangan psikotes & tes teknis. | Hanya untuk link tes teknis alur lama (tab "Tes teknis (alur lama)"). Kandidat alur baru menerima tes teknis lewat template Undangan psikotes & tes teknis. | "alur gabung" istilah internal |
| src/app/hrd/template-pesan/page.tsx:327 | Satu template untuk link psikotes dan tes teknis. {{isi_tes}} terisi menurut lowongan kandidat: psikotes saja, tes teknis saja, atau keduanya — jadi tidak perlu templat… | Satu template untuk link psikotes dan tes teknis. {{isi_tes}} terisi menurut paket lowongan kandidat. | kalimat 19 kata |
| src/app/u/[token]/page.tsx:399 | Prescreening dikerjakan lewat WhatsApp; jawabannya tidak tersimpan di aplikasi. | Prescreening dikerjakan lewat WhatsApp. Jawabannya tidak tersimpan di aplikasi. | /u |
| src/app/u/[token]/page.tsx:563 | Rahasia — mohon tidak diteruskan | Rahasia · mohon tidak diteruskan | /u, kop cetak |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:384 | …Nilainya tidak dikurangi — sisa waktu tidak bisa dipakai apa-apa. | …Nilainya tidak dikurangi karena sisa waktunya tidak bisa dipakai. | juga di /u |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:390 | Nilainya tidak dikurangi, tapi ketelitian di sini diukur dari jawaban sesedikit itu — jangan dibaca setara dengan kandidat yang mengerjakan penuh. | Nilainya tidak dikurangi. Ketelitiannya diukur dari jawaban sesedikit itu, jadi jangan disamakan dengan kandidat yang mengerjakan penuh. | juga di /u |
| src/app/hrd/results/[resultId]/KraepelinGridProfile.tsx:476 | Seluruh soal habis sebelum waktunya, jadi pembandingnya ikut lama mengerjakan: ${detik} detik ÷ 15 detik, dibulatkan ke atas, lalu − 1 = ${n}. | Soal habis sebelum waktunya. Pembandingnya ikut lama mengerjakan: ${detik} detik ÷ 15, dibulatkan ke atas, − 1 = ${n}. | rumusnya wajib tetap tertulis (CLAUDE.md) |
| src/app/t/[token]/page.tsx:29–30 | Link tidak ditemukan. Silakan hubungi tim rekrutmen Infarm. · Masa berlaku link ini sudah habis. Silakan hubungi tim rekrutmen Infarm. | Link tidak ditemukan. Hubungi tim rekrutmen Infarm. · Masa berlaku link ini sudah habis. Hubungi tim rekrutmen Infarm. | "silakan" |
| src/lib/screening-link.ts:974, :976 | Tautan ini tidak ditemukan. Silakan hubungi tim rekrutmen Infarm. · Masa berlaku tautan ini sudah habis. Silakan hubungi tim rekrutmen Infarm kalau Anda masih berminat. | Link ini tidak ditemukan. Hubungi tim rekrutmen Infarm. · Masa berlaku link ini sudah habis. Hubungi tim rekrutmen Infarm kalau Anda masih berminat. | /s, disamakan dengan /t |
| src/lib/riwayat-aturan.ts:98 | Perubahan dibatalkan: catatan riwayat tahap gagal disimpan. Tidak ada yang berubah — coba lagi; kalau berulang, laporkan ke admin. | Perubahan dibatalkan karena riwayat tahap gagal disimpan. Coba lagi, dan laporkan ke admin kalau berulang. | |
| src/lib/riwayat-aturan.ts:101 | Terjadi gangguan saat menyimpan. Silakan coba lagi beberapa saat lagi. | Terjadi gangguan saat menyimpan. Coba lagi sebentar lagi. | layar kandidat |
| src/lib/screening-link.ts:378 | Muat ulang halaman; kalau memang ingin mengirim ulang, tunggu sebentar. | Muat ulang halaman. Kalau ingin mengirim ulang, tunggu sebentar. | |
| src/lib/hasil-link.ts:420 | Mengaktifkannya kembali tidak memulihkan tautan ini; hasil harus dikirim ulang. | Mengaktifkannya kembali tidak memulihkan link ini. Hasilnya harus dikirim ulang. | |
| src/lib/hasil-link.ts:481–482, :489 | Izin ${x} untuk ${nama} dicabut; tautan hasilnya … · Mencentang kembali tidak mengembalikannya; hasil harus dikirim ulang. | Izin ${x} untuk ${nama} dicabut. Link hasilnya … · Mencentang kembali tidak mengembalikannya. Hasilnya harus dikirim ulang. | kalimat "ikut dicabut" dicari uji, potongannya dipertahankan |
| src/lib/hasil-link.ts:591 | …sudah dinonaktifkan dan tautan hasilnya dicabut. Aktifkan lagi di Rincian lowongan, lalu kirim dari jendela Tinjau hasil — tautannya akan diterbitkan baru. | …sudah dinonaktifkan dan link hasilnya dicabut. Aktifkan lagi di Rincian lowongan, lalu kirim dari jendela Tinjau hasil. Linknya akan dibuat baru. | |
| src/lib/hasil-link.ts:706, :719 | Tautan untuk user ini belum pernah diterbitkan. · Tautan Lembar Kandidat untuk ${nama} DICABUT. Penilaian yang sudah diisi tetap tersimpan; mengirim lagi menerbitkan tautan baru. | Link untuk user ini belum pernah dibuat. · Link Lembar Kandidat untuk ${nama} dicabut. Penilaian yang sudah diisi tetap tersimpan. Mengirim lagi membuat link baru. | |
| src/lib/kiriman.ts:819 | Sudah dibuka ${nama} pada ${jam} — jangan dikirim dua kali. | Sudah dibuka ${nama} pukul ${jam}. Jangan dikirim dua kali. | |
| src/lib/kiriman.ts:828 | Kandidat ini sekarang di tab X, bukan Y — pesan ini tidak dikirim. | Kandidat ini sekarang di tab X, bukan Y. Pesan ini tidak dikirim. | |
| src/lib/kiriman.ts:861 | Link tesnya sudah diganti sesudah butir ini disiapkan — pakai butir link baru. | Link tesnya sudah diganti. Pakai butir link baru di antrean. | |
| src/lib/tidak-lolos.ts:345 | Link kedaluwarsa sebelum psikotes & tes teknis selesai — Tidak lolos, Cadangkan, atau Perpanjang link. | Link kedaluwarsa sebelum psikotes & tes teknis selesai. Pilih Tidak lolos, Cadangkan, atau Perpanjang link. | |
| src/lib/masuk-tahap.ts:179 | Tanggal masuk proses wajib diisi — kalau dikosongkan, aplikasi memakai hari ini dan lama prosesnya jadi salah. | Tanggal masuk proses wajib diisi. | buang "kenapa" |
| src/lib/masuk-tahap.ts:166, :171 | Email wajib diisi — ke alamat itulah link tes dikirim. · Lowongan wajib dipilih untuk tahap Psikotes — paket tesnya dibaca dari sana. | Email wajib diisi. · Lowongan wajib dipilih untuk tahap Psikotes. | buang "kenapa" |
| src/lib/lamaran-aksi.ts:562 | Kandidat ini belum sampai di tahap interview — lowongannya masih memakai prescreening, psikotes, atau tes teknis yang belum dilewati. … | Kandidat ini belum sampai di tahap interview. Prescreening, psikotes, atau tes teknisnya belum dilewati. … | |
| src/lib/screening.ts:652 | Judul belum diisi. Judul inilah yang dibaca HRD saat memilih naskah di Rincian lowongan — tanpa itu, tiga naskah yang isinya mirip tidak bisa dibedakan. | Judul belum diisi. Judul dipakai untuk memilih naskah di Rincian lowongan. | |
| src/lib/screening.ts:722–723 | Belum ada satu soal pun. Ujian tanpa soal tidak menanyakan apa pun — kalau lowongan ini memang tidak memakai ujian tulis, jangan pasangkan… · Belum ada satu pertanyaan pun. Form tanpa pertanyaan tidak menanyakan apa pun — … | Belum ada satu soal pun. · Belum ada satu pertanyaan pun. | buang "kenapa" |
| src/lib/screening.ts:131–135 | keterangan bentuk jawaban (Judul bagian, Tautan hasil kerja, Bulan & tahun) | potong per kalimat. "Bukan unggah berkas — penyimpanan berkas belum ada di aplikasi ini." → "Bukan unggah berkas." | tampil di pemilih bentuk jawaban |
| src/lib/sessions.ts:338, :679, :890 | …sudah selesai dikerjakan — tidak ada yang bisa dibatalkan. · …sudah selesai — link baru tidak bisa dipakai lagi. · Sedang mengerjakan psikotes — tunggu selesai. | titik di tempat tanda pisah | |
| src/lib/simulasi.ts:206 | Simulasi ini dibuat orang lain — biarkan dia yang menghapusnya. | Simulasi ini dibuat HRD lain. Hanya pembuatnya yang bisa menghapus. | |
| src/app/hrd/surat/SuratList.tsx:241, :248 | …akan gagal lagi — betulkan dulu lewat… · Sebagian di antaranya menerbitkan link tes baru, dan link lama ikut mati. | …akan gagal lagi. Betulkan dulu lewat… · Sebagian di antaranya membuat link tes baru, dan link lama ikut mati. | |
| src/app/hrd/screening/NaskahManager.tsx:262 | Terbit sebagai versi N, tapi BELUM berlaku — kandidat masih menerima versi yang lama. Tekan "Berlakukan versi ini" kalau sudah waktunya. | Terbit sebagai versi N, tapi belum berlaku. Kandidat masih menerima versi lama. | |
| src/app/hrd/screening/NaskahManager.tsx:316 · DaftarDokumen.tsx:723 | …jadi naskahnya / pertanyaannya TIDAK dihapus — jawaban mereka tetap bisa dibuka… | …jadi naskahnya / pertanyaannya tidak dihapus. Jawaban mereka tetap bisa dibuka… | |
| src/app/hrd/screening/NaskahManager.tsx:628 | Belum bisa diterbitkan — N hal perlu dibereskan: | Belum bisa diterbitkan. N hal perlu dibereskan: | "terbit" untuk naskah tetap, istilah tombolnya |

### 1b. Tanda pisah panjang → titik, koma, atau kurung (mekanis)

Kalimat sudah sesuai aturan lain. Yang diganti hanya tanda pisah panjang, dengan huruf awal sesudahnya dibesarkan kalau jadi kalimat baru.

| Berkas | Baris |
|---|---|
| src/app/api/hrd/kiriman/route.ts | :237, :400, :525, :531, :532, :534 |
| src/app/api/hrd/lamaran/[id]/route.ts | :418, :517, :824 |
| src/app/api/hrd/lamaran/[id]/interview/route.ts | :72 |
| src/app/api/hrd/lamaran/manual/route.ts | :312, :344 |
| src/app/api/hrd/lowongan/route.ts · lowongan/LowonganManager.tsx | :49, :58 · :295 ("…wajib diisi — keduanya menyusun nama lowongannya." → "…wajib diisi." buang kenapa) |
| src/app/api/hrd/lowongan/[id]/route.ts | :458 |
| src/app/api/hrd/psikotes/tes/route.ts | :43 |
| src/app/api/hrd/screening/jawaban/[id]/route.ts | :60 |
| src/app/api/hrd/sessions/[sessionId]/route.ts | :996, :1030, :1042 |
| src/app/hrd/_ui/JendelaSesuaikanTes.tsx | :93 (judul, " · "), :131 |
| src/app/hrd/_ui/JendelaKirim.tsx | :1246 |
| src/app/hrd/_ui/TinjauHasilTes.tsx | :765, :783, :1091 |
| src/app/hrd/lamaran/LamaranList.tsx | :347, :3113 (": "), :4494 (judul " · "), :5597 (judul " · "), :6532 (kurung) |
| src/app/hrd/lamaran/TambahManual.tsx | :606, :931, :1131 |
| src/app/hrd/lamaran/InputLamaran.tsx | :221, :227, :228 |
| src/app/hrd/pengaturan-lowongan/[id]/RincianLowongan.tsx | :648, :649, :719, :851, :873, :898 (kurung) |
| src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/PenyuntingDokumen.tsx | :466, :545, :690, :739 (kurung), :969, :1322 (kurung) |
| src/app/hrd/template-pesan/PenyuntingTemplate.tsx | :357, :587, :847, :848 (kurung), :862 |
| src/app/hrd/template-pesan/page.tsx · SalinVersi.tsx | :231, :232 · :133 |
| src/app/hrd/screening/NaskahManager.tsx | :213, :239, :594, :734, :765, :778 |
| src/app/hrd/screening/DaftarDokumen.tsx | :578 (judul " · ") |
| src/app/hrd/sessions/[sessionId]/DecisionPanel.tsx · SessionActions.tsx | :257 · :313, :314 (titik koma) |
| src/app/hrd/simulasi/SimulasiPanel.tsx | :157, :160, :289 (titik koma) |
| src/app/hrd/tes/IsiTes.tsx | :349 |
| src/lib/antrean-interview.ts | :84 (juga dipendekkan: "Belum ada template WhatsApp undangan interview yang aktif. Buat di Template pesan → Undangan interview.") |
| src/lib/hasil-user.ts | :644 |
| src/lib/hitung-ulang.ts · interview-aksi.ts · jadwal-massal.ts | :132 · :64 · :65, :81 |
| src/lib/kiriman.ts | :226, :229, :233, :256, :265, :299, :814, :845 |
| src/lib/masuk-tahap.ts | :196, :274, :286 |
| src/lib/pembatalan-interview.ts · pengiriman.ts | :143 · :242, :299, :368, :595, :604 |
| src/lib/penilaian-interview.ts · perpanjang-tautan.ts | :106, :107 · :35, :98 |
| src/lib/prescreening-wa.ts | :124, :147, :149, :322, :347 |
| src/lib/riwayat-aturan.ts · sesi-buka.ts · sudah-diputuskan.ts | :148 · :186, :334 · :20 |
| src/lib/screening.ts · screening-store.ts | :521, :660, :770, :882 · :584 |
| src/lib/screening-link.ts · tautan-buka.ts | :331 · :67–68 |
| src/lib/sessions.ts | :1351 |
| src/lib/tahap.ts · tidak-lolos.ts | :346 · :120, :189, :192, :196, :282, :352 |
| src/lib/lamaran-aksi.ts | :568, :696 |
| src/lib/mailbox.ts | :94, :96, :105 (pesan "Tarik email" yang gagal) |

### 1c. Catatan riwayat (review_logs) — prioritas rendah

Kalimat yang ditulis server ke Riwayat sesi/lamaran, dibaca HRD di halaman sesi. Polanya sama: "X — sebab" jadi "X: sebab", dan "TIDAK" huruf besar jadi "tidak". Catatan lama di database tidak berubah.

`api/hrd/lamaran/[id]/route.ts:471, :789` · `api/hrd/sessions/[sessionId]/route.ts:437, :534, :578, :718–719, :766, :915, :1105` · `api/hrd/screening/tautan/[id]/route.ts:181` · `lib/lamaran-aksi.ts:479, :482` · `lib/undangan-interview.ts:82, :92, :102, :120, :126, :400–411` · `lib/antrean-interview.ts:135` · `lib/kiriman.ts:1053` · `lib/screening-link.ts:596–597` · `lib/masuk-tahap.ts:234`.

### 1d. Layar baru tanpa temuan

Dropdown saringan Progress rekrutmen, `IsianTanggal` (dd/mm/yyyy), `NotifikasiKirim`, ringkasan B1 di `kiriman-berjalan.ts` (kecuali :219 di 1a), `PanelPenilaian`, `PenilaianInterview` (/u), dan `KotakJadwal` (/u) sudah sesuai aturan.

## Poin 2 · Perbaikan audit yang tidak ikut masuk

Dihitung ulang: setiap baris audit batch 1 dan 2 yang sudah diterapkan dicocokkan dengan kode sekarang. Hanya dua kelompok yang pasti:

**2a. Teks lama masih ada di kode (4 baris, bukan baris terkunci):**

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/t/[token]/test/[attemptId]/StartPanel.tsx:68 | Gagal memulai test. | Gagal memulai tes. Muat ulang halaman, lalu coba lagi. | draf batch 1 |
| src/lib/whatsapp.ts:87 | Ini sepertinya bukan nomor ponsel. Nomor telepon rumah atau kantor tidak bisa dikirimi WhatsApp. | Ini bukan nomor ponsel. Nomor rumah atau kantor tidak bisa dikirimi WhatsApp. | draf batch 1. Pesan pemeriksa nomor, bukan naskah WA |
| src/app/hrd/sessions/[sessionId]/SessionActions.tsx:77 | `json.message ?? 'Aksi gagal.'` | `json.message ?? PESAN_GAGAL_TINDAKAN` | penangan campuran (bukan cuma menyimpan) |
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:153 | `json.message ?? 'Gagal menyimpan.'` | `json.message ?? PESAN_GAGAL_MENYIMPAN` | |

**2b. Berkasnya dihapus `interview-ringkas` (28 baris):** `JadwalInterview.tsx` (16), `CatatKeputusanWa.tsx` (7), `PanelWaInterview.tsx` (4), `JadwalSesiPanel.tsx` (1). Isinya pindah ke `JendelaJadwal`, `JendelaJadwalUlang`, `JendelaKirimUlang`, dan menu Pindahkan/Tidak lolos, yang sudah diaudit di poin 1.

**2c. Bagian yang tergeser tampilan baru** (disebut di laporan penggabungan): jendela Buka kembali kini Perpanjang link (poin 1, `JendelaPerpanjang`), keterangan tab Lolos CV & Interview (poin 1, `labels.ts`), pesan "paket tes belum bisa ditentukan" (`lamaran-aksi.ts:307`, `sessions.ts:1309`, sudah sesuai aturan), panel penilaian (poin 1d).

Satu bagian perlu keputusan: **petunjuk halaman pembuka kandidat** `src/app/t/[token]/page.tsx:300–312` memakai "Silakan ikuti seluruh instruksi…" dan "waktu pengerjaan akan langsung berjalan secara otomatis". Kalimatnya terbaca seperti naskah HRD. Kalau itu naskah HRD, biarkan. Kalau bukan, draf: "Ikuti instruksi di setiap tes."

## Poin 3 · Penyeragaman "link"

Hitungan: baris teks layar yang memuat "tautan", di seluruh `src/` (bukan komentar, nama fungsi, atau berkas). **177 baris, 31 di antaranya pengecualian, jadi 146 baris di 45 berkas yang akan diubah.**

| Berkas | Baris |
|---|---|
| app/hrd/lamaran/LamaranList.tsx | 15 |
| lib/perpanjang-tautan.ts · lib/hasil-link.ts | 10 · 10 |
| lib/screening-link.ts · lib/kiriman.ts · app/u/[token]/page.tsx · RincianLowongan.tsx · KirimHasilUser.tsx | 6 masing-masing |
| lib/screening.ts · lib/prescreening-wa.ts · psikotes/VideoManager.tsx | 5 masing-masing |
| template-pesan/PenyuntingTemplate.tsx | 4 |
| lib/video-youtube.ts · lib/tautan-buka.ts · lib/pengiriman.ts · PenyuntingDokumen.tsx · TambahManual.tsx · JendelaJadwal.tsx · IsiJawabanScreening.tsx · api/hrd/screening/tautan/[id]/route.ts | 3 masing-masing |
| lib/video-tautan.ts · lib/sow.ts · lib/labels.ts · lib/durasi-tahap.ts · s/[token]/FormScreeningKandidat.tsx · template-pesan/page.tsx · norma/TafsirPanel.tsx · psikotes/IsiVideo.tsx · JendelaPerpanjang.tsx · JendelaKirim.tsx · api/u/[token]/penilaian/route.ts · api/hrd/sessions/[sessionId]/salin-tautan/route.ts · api/hrd/lamaran/[id]/route.ts | 2 masing-masing |
| 12 berkas lain | 1 masing-masing |

**Pengecualian (tidak diubah, keputusan tertunda untuk HRD):**

| Tempat | Kenapa |
|---|---|
| `lib/template-kiriman.ts` (19), naskah bawaan undangan psikotes, prescreening, penolakan, tes teknis | naskah yang ditetapkan HRD. "Tautan berlaku sampai 24 jam kedepan" dan "mohon tidak diteruskan" dikunci `cek:undangan` & `cek:whatsapp` |
| `lib/whatsapp.ts` (6), `naskahTesWa()` & naskah prescreening WA | naskah WA HRD, dikunci `cek:whatsapp` |
| `lib/mailer.ts` (3), `lib/surat-interview.ts` (1), `lib/surat-html.ts` (1), `lib/template-wa.ts` (1) | isi email (undangan, hasil ke user, perubahan jadwal) |
| InfoPsikotes | tidak memuat "tautan", tidak ada yang perlu diubah |

**Dicari skrip uji, ubah ujinya bersamaan:** "Tautan hasil kerja" (label bentuk jawaban, `uji/m1`), "Tautan sudah tidak berlaku", "Kirim tautan … lewat email".

**Janggal kalau sekadar ganti kata (perlu ditulis ulang, sudah ada di poin 1a):**
- "tautan … diterbitkan" jadi "link … dibuat", bukan "link diterbitkan".
- "halaman tautan" jadi "halaman kandidat".
- "tautannya" jadi "linknya" (bukan "link-nya").
- "Tautan Lembar Kandidat" jadi "Link Lembar Kandidat".
- `durasi-tahap.ts:187, :195`: label bagian waktu di halaman Kandidat, "Masuk tab → tautan terbit" dan "Tautan terbit → kandidat menjawab". Jadi "Masuk tab → link dibuat" dan "Link dibuat → kandidat menjawab".
- `lib/video-youtube.ts`/`video-tautan.ts`: "tautan YouTube" jadi "link YouTube".

## Poin 4 · Kotak antrean WhatsApp

`src/app/hrd/_ui/JendelaKirim.tsx` (antrean): kotak tetap, isinya satu kalimat **"Beri jeda antarpesan** supaya nomor Anda tidak ditandai spam." Kalimat "Buka WhatsApp satu per satu dan tekan Kirim sendiri." dibuang, karena sudah jelas dari tombol "Buka WhatsApp" di tiap baris. Baris abu di bawahnya ("“Siapkan pesan” memeriksa ulang…") tetap.

## Poin 5 · Sisa batch sebelumnya

| file:baris | sekarang | draf baru | catatan |
|---|---|---|---|
| src/app/hrd/sessions/[sessionId]/TahapanPanel.tsx:485 | Catat penawaran dulu — tahap masuk kerja muncul setelah penawarannya diterima. | Catat penawaran dulu. Tahap masuk kerja muncul setelah penawarannya diterima. | sisa batch 2 |
| src/app/hrd/psikotes/VideoManager.tsx:68 | ${n} tautan tersimpan — berlaku untuk kandidat berikutnya. | ${n} link tersimpan. Berlaku untuk kandidat berikutnya. | admin |
| src/app/hrd/psikotes/VideoManager.tsx:133 | Berlaku seketika untuk kandidat berikutnya — tidak perlu deploy. Setiap perubahan dicatat beserta siapa dan kapan. | Berlaku seketika untuk kandidat berikutnya. Setiap perubahan dicatat beserta siapa dan kapan. | "deploy" istilah teknis |
| src/app/hrd/psikotes/VideoManager.tsx:163 | Video CFIT direkam dari Simulasi mode rekam video — memakai soal contoh, bukan soal asli. | Video CFIT direkam dari Simulasi mode rekam video, dengan soal contoh. | |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:190 | Gambar bank soal ini belum dipindah ke penyimpanan Supabase — di produksi gambarnya TIDAK tampil… | Gambar bank soal ini belum dipindah ke penyimpanan. Di aplikasi utama gambarnya tidak tampil… | "Supabase", "produksi" teknis |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:242 | Semua soal bagian ini berkunci N huruf — kandidat wajib memilih N. | Semua soal bagian ini berkunci N huruf. Kandidat wajib memilih N huruf. | |
| src/app/hrd/psikotes/cfit/BankSoalCfit.tsx:558 | Isi gambar pengganti adalah soal yang SAMA — soal N (nomor…) | Isi gambar pengganti adalah soal yang sama, yaitu soal N (nomor…) | |
| src/app/hrd/psikotes/norma/[kode]/NormaPanel.tsx:390 · TafsirPanel.tsx:298 | Format berkas SAMA dengan berkas di repo: | Format berkasnya sama dengan berkas di repo: | "repo" dibiarkan, halaman admin |
| src/app/hrd/psikotes/norma/[kode]/NormaPanel.tsx:396 · TafsirPanel.tsx:304 | — boleh salah satu saja; yang tidak diunggah disalin dari versi berlaku. | Boleh salah satu saja. Yang tidak diunggah disalin dari versi berlaku. | |
| src/app/hrd/psikotes/norma/[kode]/NormaPanel.tsx:317, :428, :488 · JalanHitungUlang.tsx:29 | (tanda pisah) | titik | |
| src/app/hrd/psikotes/norma/[kode]/PenerapanPanel.tsx:175, :292, :337, :338, :343, :431, :446, :456 | (tanda pisah & titik koma) | titik atau koma | |
| src/app/hrd/psikotes/norma/[kode]/PenerapanPanel.tsx:372, :378 | …hasil berumus lain DILEWATI. · — halaman mereka IKUT berubah. | …hasil berumus lain dilewati. · Halaman mereka ikut berubah. | huruf besar |
| src/app/hrd/psikotes/norma/[kode]/TafsirPanel.tsx:241, :390 · page.tsx:279, :322 | (tanda pisah & titik koma) | titik | |
| src/app/hrd/results/[resultId]/ReviewActions.tsx:132 · page.tsx:201, :209, :297 | (tanda pisah & titik koma) | titik atau " · " | halaman hasil |
| README.md:1 · docs/uji-manual.md:134 | Test Rekrutmen Infarm | Tes Rekrutmen Infarm | |
| src/lib/validation.ts:157 | Nama minimal 3 karakter | Nama minimal 3 huruf. | |
| src/app/hrd/lamaran/InputLamaran.tsx | `KELAS_PERINGATAN` diimpor tapi tak terpakai | dibuang | kode, bukan teks |

**Route yang meneruskan `issues[0].message`: 10, bukan 4.** Pesan pertama dari zod diteruskan apa adanya. Kalau kolomnya tidak punya pesan sendiri di skema, yang tampil pesan bawaan zod berbahasa Inggris ("String must contain at least 1 character(s)"). Draf: semuanya memakai `pesanIsian(error, <pesan cadangan sekarang>, z.defaultErrorMap)`, yang meneruskan pesan Indonesia dari skema dan mengganti pesan bawaan zod.

`api/candidate/[token]/attempt/[attemptId]/answer` · `api/candidate/[token]/profile` · `api/hrd/account/password` · `api/hrd/hasil-massal` · `api/hrd/lamaran/impor` · `api/hrd/lamaran/manual` · `api/hrd/sessions/[sessionId]/kirim-hasil` · `api/hrd/simulasi` · `api/hrd/users` · `api/hrd/users/[id]`.

Pesan cadangan "Data tidak valid." ikut diganti `PESAN_GAGAL_MENYIMPAN` di route HRD, dan "Periksa lagi isian Anda." tetap di route kandidat.

## Poin 6 · Kotak berwarna di layar baru

| Jendela / layar | Kotak sekarang | Kategori | Draf |
|---|---|---|---|
| Atur jadwal (`JendelaJadwal`) | merah: galat memuat | URGEN | tetap kotak |
| Atur jadwal | amber: "Dilewati N: …" | BERGUNA TAPI TIDAK URGEN | jadi teks amber satu baris (`text-meta text-amber-800`), bukan kotak. Bisa muncul bersama galat |
| Atur jadwal | teks amber "Template email interview belum dibuat", teks amber nomor salah, teks merah "Tanpa alamat email" | URGEN, sudah berupa teks | tetap teks |
| Jadwal ulang (`JendelaJadwalUlang`) | tidak ada | — | — |
| Perpanjang link (`JendelaPerpanjang`) | amber: sebab sesi tidak bisa diperpanjang | URGEN | tetap kotak |
| Perpanjang link | merah: galat sesudah menekan tombol | URGEN | jadi teks merah satu baris, supaya tidak dua kotak saat keduanya muncul |
| Ganti link (`GantiLink`, di dalam jendela Salin link) | seluruh panel berlatar merah | BERGUNA (tindakan merusak) | tetap. Satu-satunya kotak di jendela itu |
| Kirim ulang undangan (`JendelaKirimUlang`) | tidak ada | — | — |
| Tab Penilaian di Tinjau hasil (`PanelPenilaian`) | merah: galat memuat | URGEN | tetap kotak |
| Tab Penilaian | amber: "Penilaian berubah sejak terakhir dilihat" | URGEN (perlu ditandai dilihat) | tetap kotak |
| Tab Penilaian | abu: sebab terkunci · putih: belum ada penilai | netral | tetap (bukan kotak berwarna) |
| Penilaian di /u (`PenilaianInterview`) | merah: galat kirim | URGEN | tetap kotak |
| Notifikasi pengiriman (`NotifikasiKirim`) | kartu putih, daftar gagal berteks merah | netral | tetap |
| Antrean WhatsApp (`JendelaKirim`) | amber: jeda antarpesan | URGEN | tetap kotak, satu kalimat (poin 4) |

**Belum diperiksa di batch ini:** fetch tanpa `.catch` dan fitur "Ulang tes" (pekerjaan kode yang ditunda), serta aturan gabung lowongan.

## Status penerapan batch 3 (12 November 2026, branch `copy-audit-batch-3`, belum di-merge/push)

| Commit | Isi |
|---|---|
| `ed378ec` · `1dd1888` · `2749403` · `6ebb472` · `08a0581` · `5c96ee9` | teks area C · D · E1 · E2 · A & B · F |
| `a33ed6c` | `cek:tahap` & `cek:jadwal` mengikuti kalimat baru |
| `4908b2d` | penyeragaman "link" (±146 baris, 45 berkas) |
| `c1db9e8` | tampilan kotak: antrean WhatsApp satu kalimat, "Dilewati" & galat Perpanjang link jadi teks satu baris |
| `1df92a9` | kode: `pesanIsian()` di 10 route, impor `KELAS_PERINGATAN` dibuang |

**Diterapkan dengan koreksi pemilik:** labels.ts:234 "…setelah psikotes dan tes teknis selesai", "Salin link, lalu kirim sendiri", "Browser" (bukan "Peramban"), whatsapp.ts tetap "sepertinya", riwayat-aturan "Tunggu sebentar, lalu coba lagi", "(belum pernah tercatat, bawaan Email)".

**Tidak diubah (terkunci):** rumus pembanding PINDAH di KraepelinGridProfile (hanya kalimat pembukanya), "Rahasia — mohon tidak diteruskan" di /u, petunjuk di `InfoPelaksanaan` (`t/[token]/page.tsx`, panel InfoPsikotes), kalimat sesi lama di Tinjau hasil ("Langkah berikutnya (tautan tes teknis…", dikunci `cek:tahap`).

**Dicek ke kode:**
- `simulasi.ts:206`: hanya pembuatnya yang bisa menghapus simulasi, admin tidak punya jalan pintas. Kalimat "Hanya pembuatnya yang bisa menghapus." sesuai.
- `StartPanel.tsx:68`, `SessionActions.tsx` "Aksi gagal.", `TahapanPanel.tsx` "Gagal menyimpan.": sudah benar sebelum batch ini (poin 2a tinggal `whatsapp.ts`).
- [P6-dicek] tambahan: `api/hrd/sessions/[sessionId]/route.ts:621` dan `api/hrd/kiriman/route.ts:534`, `lib/kiriman.ts:845` masih menyuruh "Buka kembali", padahal tombolnya sudah diganti Perpanjang link. Dibetulkan.

**Uji & pemeriksa yang ikut disesuaikan:** `uji/f1f2/04-relink.spec.ts`, `uji/perbaikan/05-interview-email.spec.ts`, `uji/m1/m1.spec.ts`, `uji/peringatan/01-penegasan.spec.ts`, `uji/rilis9i/rilis9i.spec.ts`, keterangan di `uji/screenshot/*`, `scripts/cek-tahap.ts`, `cek-jadwal.ts`, `cek-screening.ts`, `cek-hasil-user.ts`, `laporan-sow-template.ts`.

## Pertanyaan untuk HRD

Keputusan yang tertunda dari audit copywriting, di satu tempat. Sampai dijawab, teksnya dibiarkan apa adanya.

| # | Pertanyaan | Tempat | Keadaan sekarang |
|---|---|---|---|
| 1 | Kata "tautan" di naskah WhatsApp dan email: ikut diganti "link"? | naskah bawaan di `lib/template-kiriman.ts`, `lib/whatsapp.ts`, `lib/mailer.ts`, `lib/surat-interview.ts`, `lib/surat-html.ts`, dan template yang disimpan HRD di Template pesan | **Terjawab (12 November 2026): ya.** Naskah bawaan WhatsApp & email dan keterangan penanda di Template pesan memakai "link"; "kedepan" jadi "ke depan" (commit `970b7d3`). Tanda "kalimat disarankan" tetap mengenali bunyi lama (`KALIMAT_DISARANKAN_LAMA`). Template yang disimpan HRD tidak diubah: di staging 5 dari 9 template kiriman masih memuat "tautan" (3 undangan psikotes, 2 tes teknis), disunting HRD sendiri | |
| 2 | Bunyi naskah InfoPsikotes ("Informasi Penting Pelaksanaan Psikotes") boleh dirapikan? Misalnya "Silakan ikuti seluruh instruksi…" dan "waktu pengerjaan akan langsung berjalan secara otomatis" | `src/app/t/[token]/page.tsx`, `InfoPelaksanaan` | **Terjawab (12 November 2026): ya.** Dirapikan tanpa mengubah isi, larangan, urutan, dan nama tombol (commit `e5d82d5`) | |
| 3 | Kalimat petunjuk CFIT "Tekan pilihan yang sama untuk membatalkan jawaban atau pilih jawaban lain untuk menghapusnya": "menghapusnya" keliru, pilihan lain menggantikan jawaban, bukan menghapus. Usul: "Tekan pilihan yang sama untuk membatalkan, atau pilih huruf lain untuk mengganti." | `src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:808–809` | **Terjawab (12 November 2026): ya.** Diganti "Pilih satu jawaban sesuai huruf yang tergambar. Tekan pilihan yang sama untuk membatalkan, atau pilih huruf lain untuk mengganti." Hanya tampil di bagian satu jawaban, jadi bagian dua huruf tidak perlu versi lain | |
| 4 | Judul "Form screening" di halaman link kandidat | judul cadangan `TANPA_NASKAH.judul` (`lib/screening.ts`), tampil di `/s/` untuk link yang bukan tes teknis dan bukan formulir data diri | **Terjawab (12 November 2026).** Penyebabnya: di produksi tes teknis masih dibuka lewat link `/s/`, dan halaman itu selalu berjudul "Form screening". Di `interview-ringkas` tes teknis lewat link psikotes (`/t/…/tes-teknis`) dan berjudul "Tes teknis". Link tes teknis LAMA lewat `/s/` (jenis UJIAN) kini juga berjudul "Tes teknis" (`tesTeknisLama` di `s/[token]`). Link prescreening tetap "Form screening" (teks terkunci). Tangkapan layar prescreening: `uji/hasil/form-screening/` |


## Pertanyaan HRD 1–3 diterapkan (12 November 2026, `interview-ringkas`, belum di-push)

| Commit | Isi |
|---|---|
| `970b7d3` | "tautan" → "link" dan "kedepan" → "ke depan" di naskah pesan; `cek:undangan`, `cek:whatsapp`, `cek:surat`, `uji/rilis9i`, CLAUDE.md, keputusan-alur-ui ikut |
| `e5d82d5` | naskah "Informasi Penting Pelaksanaan Psikotes" dirapikan |
| (commit ini) | petunjuk CFIT, catatan di berkas ini |

Di Lampiran, baris InfoPsikotes dan petunjuk CFIT dikeluarkan dari daftar teks terkunci. Baris naskah yang tetap dikunci `cek:*` disamakan bunyinya dengan yang sekarang.