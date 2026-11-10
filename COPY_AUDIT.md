# Audit copywriting: Rekrutmen Infarm

Diaudit 10 November 2026 atas `main` @ `914b029`. Batch 1 (prioritas tinggi) sudah diterapkan, lihat "Status penerapan" di bawah.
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
| Tombol **"Mulai test sekarang"** → "Mulai tes sekarang" | dikembalikan ke "Mulai test sekarang" (tombol, regex di uji/, kutipan CLAUDE.md) | HRD setuju mengganti naskah InfoPsikotes (terkunci), yang menyebut tombol itu kata per kata. Begitu disetujui, ganti tombol + naskah + regex uji/ + CLAUDE.md bersamaan |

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

# Lampiran — teks terkunci (tidak diusulkan diubah)

Dikunci skrip pemeriksa (`cek:*`, `verify:*`, spec di `uji/`) atau ditetapkan HRD kata per kata. Mengubahnya butuh keputusan terpisah.

### Area A — Halaman kandidat (/t, /s, _ui, pesan API kandidat)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/app/t/[token]/page.tsx:210–258 | "📢 Informasi Penting Pelaksanaan Psikotest" … "Semangat mengerjakan dan semoga lancar! ✨" (seluruh `InfoPsikotes`) | keputusan HRD — naskah HRD 15 September 2026, "dipasang APA ADANYA" (komentar kode di atas fungsinya); ada P4/P10 kecil ("telah ditentukan oleh sistem"), kalau mau diubah tanyakan HRD |
| src/app/t/[token]/test/[attemptId]/StartPanel.tsx:120 | Mulai test sekarang | uji/audit/cfit-tutup.ts, jawaban-urutan.ts, kraepelin-urutan.ts (`/Mulai test sekarang/`); dikutip kata per kata di naskah InfoPsikotes |
| src/lib/waktu-sinkron.ts:46 (`PESAN_KONEKSI`) | Koneksi ke server terganggu. Halaman ini terus mencoba tersambung lagi — waktu tes tetap berjalan, jadi jangan tutup halaman ini. | scripts/cek-sesi-buka.ts (tanpa angka) + uji/audit/waktu-500.ts (`/koneksi ke server terganggu/i`) + uji/screenshot/foto-kandidat.ts. Catatan: bagian SESUDAH awalan boleh dirapikan (P4) tanpa memecah uji |
| src/app/_ui/BannerVersi.tsx:24 | Versi baru aplikasi sudah tersedia. Simpan pekerjaan Anda, lalu muat ulang halaman. | uji/psikotes/09-versi-baru.spec.ts; dikutip kata per kata di CLAUDE.md (Pemberitahuan "versi baru tersedia") |
| src/lib/screening.ts:381 (`TANPA_NASKAH`) | Form screening / Kirim jawaban / Saya tidak bersedia melanjutkan | brief (TANPA_NASKAH); uji/e2e/alur-psikotes.ts (`/^Kirim jawaban$/`). Catatan: judul "Form screening" juga tampil di halaman tes teknis — layak ditanyakan ke HRD |
| src/app/t/[token]/test/[attemptId]/CfitRunner.tsx:809 | Pilih satu jawaban sesuai huruf yang tergambar. Tekan pilihan yang sama untuk membatalkan jawaban atau pilih jawaban lain untuk menghapusnya | keputusan HRD (komentar kode: "14 September 2026, keputusan HRD — kalimatnya dari HRD"). Catatan: tanpa titik di akhir, dan "pilih jawaban lain untuk menghapusnya" janggal — layak ditanyakan |
| src/lib/nama-tes.ts:48–63 | Tes A, Tes B, Tes C, Tes Kerja A, Tes Kerja B | keputusan HRD (CLAUDE.md: Nama test disamarkan di layar kandidat); scripts/cek-profil.ts |
| src/lib/screening.ts:33–68 (`ISIAN_BAKU`, isian telepon) | Nama lengkap / Jenjang jabatan yang dilamar / Posisi yang dilamar / Alamat email / Nomor WhatsApp | scripts/cek-screening.ts |
| src/lib/screening.ts:1408 | Pilih bulan dan tahunnya. | scripts/cek-screening.ts:1217 |
| src/app/t/[token]/profile/ProfileForm.tsx:279, AksiKirim.tsx:103, KraepelinGridRunner.tsx:834 | Simpan & lanjut / Selesai & kirim / Aktifkan suara aba-aba | uji/screenshot/foto-kandidat.ts (dipakai sebagai pemilih tombol) |
| src/app/t/[token]/test/[attemptId]/KraepelinGridRunner.tsx:902 | Jawaban yang sudah dipilih tidak dapat diubah. | keputusan HRD (CLAUDE.md: Kraepelin — TIDAK BISA KEMBALI ke soal sebelumnya; kalimat petunjuk HRD) |

### Area B — Surat, WhatsApp, dan halaman user departemen (/u)

| file:baris | teks | dikunci oleh |
|---|---|---|
| src/lib/whatsapp.ts:202 | `naskahTesWa()` seluruhnya — "Selamat, lamaran Anda… lolos ke tahap tes psikotes.", "Silakan kerjakan lewat tautan berikut:", "*Tautan berlaku sampai 24 jam kedepan.*", "*Tautan ini hanya untuk Anda, mohon tidak diteruskan kepada orang lain.* Kerjakan di tempat yang tenang…" (juga naskah email undangan tes) | cek:whatsapp, cek:undangan, cek:surat; keputusan HRD (CLAUDE.md: "Email & WhatsApp satu bunyi", naskah diperbarui 7 September 2026) |
| src/lib/whatsapp.ts:152 | `naskahScreeningWa()` — "Terima kasih sudah mengirimkan lamaran…", "Mohon luangkan waktu untuk membaca ketentuan kerja (SoW)…" (juga isi awal WA tes teknis) | cek:whatsapp, cek:undangan |
| src/lib/naskah-undangan.ts:36 | Undangan Mengerjakan Tes Rekrutmen — Infarm | cek:undangan |
| src/lib/template-kiriman.ts:683 | `naskahScreeningEmail()` — "Terima kasih atas lamaran yang Bapak/Ibu kirimkan…", "Tautan ini khusus untuk Bapak/Ibu, mohon tidak dibagikan." dst. | cek:undangan (isi awal email tes teknis = naskah lama) |
| src/lib/template-kiriman.ts:715 | `naskahPenolakan()` — "Setelah mempertimbangkan proses seleksi…", "Kami mengucapkan terima kasih dan selamat berkarya." | cek:undangan; keputusan HRD (CLAUDE.md: "Template penolakan satu bunyi") |
| src/lib/template-kiriman.ts:611 | `NASKAH_UNDANGAN_INTERVIEW_EMAIL` — "Selamat, Bapak/Ibu kami undang untuk mengikuti tahap interview…" | naskah bawaan; cek:surat, uji/perbaikan/render-surat-interview.ts |
| src/lib/template-kiriman.ts:659 | `CONTOH_PRESCREENING_WA` — "Halo {{nama}}, ini Tim Rekrutmen Infarm…" | cek:undangan (baris 412–413) |
| src/lib/template-kiriman.ts:152 | `KALIMAT_DISARANKAN_PSIKOTES` — "Tautan berlaku sampai 24 jam kedepan", "mohon tidak diteruskan kepada orang lain" | cek:undangan, cek:whatsapp; keputusan HRD |
| src/lib/template-kiriman.ts:559, :571, :577, :587, :602 | Perihal bawaan: "Undangan Mengerjakan Tes Rekrutmen — Infarm", "SoW & Form Screening — Infarm", "Pemberitahuan Hasil Seleksi — Infarm", "Form Screening — Infarm", "Undangan Interview — Infarm" (juga mailer.ts:435, :484) | cek:undangan, cek:surat, uji/perbaikan/05-interview-email.spec.ts |
| src/lib/surat-interview.ts:57 | `PENUTUP_INTERVIEW` — "Mohon balas email ini apabila waktu tersebut berhalangan…", "Hormat kami,", "Tim Rekrutmen Infarm" | cek:surat (baris 244) |
| src/lib/surat-interview.ts:83 | \`Hari & waktu: … - Selesai\` | keputusan HRD (CLAUDE.md: "Kandidat menerima 08.00 - Selesai"); LABEL_RINCIAN_TETAP dicek cek:surat |
| src/lib/surat-interview.ts:95 | Mohon diisi paling lambat {tanggal}. | cek:surat (baris 243) |
| src/lib/surat-interview.ts:101 | Tautan tersebut hanya berlaku untuk Bapak/Ibu, mohon tidak diteruskan kepada orang lain. | frasa terkunci "mohon tidak diteruskan kepada orang lain" (brief) |
| src/lib/surat-interview.ts:120 | Perubahan Jadwal — {perihal} | cek:surat (baris 249), uji/perbaikan/05-interview-email.spec.ts |
| src/lib/surat-html.ts:118 | Tulisan tombol email: "Mulai tes", "Buka formulir", "Lihat hasil tes", "Buka tautan" | cek:surat (baris 64–76, 143, 242–245) |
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
