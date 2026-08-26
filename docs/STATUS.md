# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

---

## Sedang Dikerjakan

**Terakhir diperbarui: 26 Agustus 2026**

### Yang dikerjakan 26 Agustus

Tiga hal, semuanya **penataan layar** — tidak ada aturan, rumus, maupun tabel
database yang berubah.

**Pemetaan lowongan pindah ke halaman Dokumen & Form**, sebagai sub-tab ketiga
(`src/app/hrd/screening/PemetaanManager.tsx`). Memilih naskah, form, dan paket
tes untuk satu lowongan sekarang dikerjakan di sana; halaman Lowongan tinggal
mendaftar lowongannya dan **menampilkan hasilnya baca-saja**.

| | Keadaan |
|---|---|
| Tab baru "Pemetaan lowongan" | ✅ |
| Editor lama di `/hrd/lowongan` **dicabut** | ✅ |
| Ringkasan baca-saja + tautan di daftar lowongan | ✅ |
| API baru | **tidak ada** — memakai `PAKET` + `SCREENING` yang sudah ada |
| Migrasi | **tidak ada** |
| `npm run typecheck` | bersih |
| `npx next build` | berhasil |
| Diuji terhadap database | ⬜ **belum** — KP4–KP4e di `uji-manual.md` |

Tiga hal yang perlu diingat:

- **Yang lama ikut dicabut, bukan dibiarkan berdampingan.** Dua tempat yang
  menyimpan hal yang sama pasti berselisih suatu hari.
- **Draf pemetaan disimpan per lowongan** selama layarnya terbuka — berpindah
  chip tidak membuang pilihan yang belum disimpan.
- Ini menjawab **pertanyaan terbuka nomor 1** pada `rencana-tampilan.md`
  (Tahap 3c).

**Penyelarasan tampilan mulai jalan** — Tahap 0c dan 3a selesai, 3b sebagian.

| Tahap | Isinya | Keadaan |
|---|---|---|
| 0b | pasang `lucide-react` | ⬜ ditunda — ikon yang dibutuhkan sudah ada |
| 0c | `Tab.tsx` — bilah sub-tab bergaris bawah | ✅ |
| 0c | `Cari.tsx` — kotak pencarian bersama | ⬜ bentuknya sudah ada di halaman Lowongan, belum diangkat jadi komponen |
| 3a | sub-tab Dokumen & Form disamakan | ✅ |
| 3b | kepadatan tulisan | 🟡 tab Pemetaan saja |
| 3c | pemetaan pindah ke Dokumen & Form | ✅ |
| **4** | **halaman Lowongan jadi kartu + formulir menetap** | **✅** |
| 1, 2, 5, 6 | halaman lain | ⬜ |

**Halaman Lowongan** ditulis ulang jadi kisi kartu 2/3 + formulir "Buka lowongan
baru" menetap di kanan; tabel tujuh kolomnya dibuang. Formulirnya sekarang
menerima nama + jenjang + posisi + jumlah dicari + masa buka sekaligus,
**hanya nama yang wajib**. Ditambah kotak pencarian, saklar buka/tutup di kartu,
dan jendela rincian mengambang.

**Hapus lowongan diperbaiki**, dan ini bukan soal tampilan: tombolnya dulu
disembunyikan kecuali lowongannya belum pernah dipakai, jadi fiturnya nyaris
tidak bisa ditemukan; dan menekannya **langsung menghapus tanpa penegasan
apa pun**. Sekarang tombolnya selalu ada untuk admin, dan penolakannya
menerangkan berapa lamaran & kandidat yang menunjuk lowongan itu beserta apa
yang benar dilakukan. Aturannya sendiri tidak berubah.

Butir ujinya **KL1–KL12** di `uji-manual.md` — KL9–KL12 khusus penghapusan.

`Tab.tsx` **belum dipasang di Progress rekrutmen**, dan di sanalah untungnya
paling besar (lima belas tab yang membungkus jadi tiga baris). Bilah di sana
membawa titik hijau, keterangan per tab, dan pengosongan centangan tiap ganti
tab — jadi pemindahannya pekerjaan tersendiri, bukan penggantian kelas CSS.

`NaskahManager.tsx` dan `FormManager.tsx` **belum disentuh**: 1.150 baris
masing-masing, dan yang berbeda cuma kepadatan tulisannya. Jalan yang lebih
murah kalau nanti dikerjakan: turunkan kepadatan di `Panel.tsx` sekali, seluruh
dashboard ikut.

### Yang dikerjakan 24 Agustus

Enam hal. Bagian A sekarang **selesai untuk semua yang tidak terhalang**.

| Pekerjaan | Keadaan |
|---|---|
| Hapus naskah/form seutuhnya — hapus kalau belum dipakai, arsip kalau sudah | ✅ selesai |
| Keterangan kepala halaman Dokumen & Form jadi buka-tutup | ✅ selesai |
| Daftar **jenis form dikosongkan** (tiga bawaan dibuang) | ✅ selesai |
| **A8 — buka kembali sesi tes** (nomor 10 pada urutan Bagian A) | ✅ selesai |
| **Nomor 15 — pemuatan dipecah dua kueri** | ✅ selesai |
| `typecheck` · `next build` · enam `cek:*` | ✅ bersih |
| **Diuji terhadap database** | ❌ belum |

Tiga hal yang perlu diingat dari sesi ini:

- **`ui-reference/` masuk repo** sebagai acuan tampilan — mockup Google AI
  Studio, SPA terpisah, tidak diimpor dari `src/`. Ia sempat **menggagalkan
  `npm run typecheck`** karena ikut terjaring `tsconfig.json`; sekarang ada di
  `exclude`. Bacaannya di `rencana-tampilan.md`.
- **Penyimpanan berkas (nomor 12) DILEWATI** atas keputusan HRD. Ikutannya:
  nomor 13 & 14 (offering) terkunci, dan **A6d tetap berlaku** — CV masih
  diambil dari mailbox saat diunduh, jadi email lamaran tidak boleh dihapus.
- **Dua kali skrip uji menemukan bug sungguhan**, bukan sekadar lolos:
  `cek:sesi` menemukan `2026-02-31` diterima diam-diam dan digeser jadi 3 Maret;
  `cek:tahap` menemukan `status = LINKED` tanpa relasi sesi jatuh ke tab
  "Dikirim tes" — bentuk yang membuat orang hilang dari layar.

#### Kalau melanjutkan besok

Yang paling berguna: **jalankan uji manual bagian K & L** (`uji-manual.md`,
sekarang ~88 butir). Seluruh alur screening, lima belas tab, buka kembali sesi,
dan pemuatan dua kueri **belum pernah dijalankan ujung ke ujung** terhadap
database. `cek:*` hanya menguji fungsi murni; apa pun yang menyentuh database
belum punya pengaman.

Sesudah itu: `rencana-tampilan.md` Tahap 0 + 1 (pasang `lucide-react`, bilah
sub-tab bergaris bawah, kotak pencarian di halaman Progress).

### Yang dikerjakan 22 Agustus (sesi kedua): Tahap 2 & 3 Bagian A

Dua tahap dalam satu sesi. Tahap 2 menyusun ulang halamannya; Tahap 3
menyederhanakan empat langkah di dalamnya.

#### Tahap 3 — empat penyederhanaan alur (nomor 6, 7, 8, 9)

| Pekerjaan | Keadaan |
|---|---|
| Tandai lolos CV menanyakan lowongan (jenjang + posisi), dengan pratinjau naskah/form/tes | ✅ selesai |
| `positionId` yang ditetapkan HRD menang atas ketikan `positionApplied` | ✅ selesai |
| Kirim form screening massal lewat **email** di tab "Lolos CV" | ✅ selesai |
| `JenisSurat.TAUTAN_SCREENING` + kirim ulang memakai tautan yang SAMA | ✅ selesai |
| Tinjauan jawaban jadi jendela mengambang; halaman lama **dihapus** | ✅ selesai |
| Kirim link tes satu klik dari paket lowongan, boleh massal | ✅ selesai |
| `npm run typecheck` & `npm run build` | ✅ bersih |
| **Migrasi `20260822120000_tautan_screening_surat`** | ✅ sudah dijalankan (24 Agu 2026) |
| **Diuji terhadap database** | ❌ belum |

Empat hal yang perlu diingat dari Tahap 3:

- **Satu migrasi menunggu, dan tanpanya pengiriman form lewat email gagal.**
  Isinya satu nilai enum, `ALTER TYPE ... ADD VALUE` — tidak menyentuh satu baris
  data pun. Jalankan `npx prisma migrate deploy`. Seluruh migrasi lain sudah masuk
  (diperiksa `npx prisma migrate status`).
- **Paket tes berhenti jadi "usulan" pada jalur utama.** Tombol "Kirim link tes"
  membacanya dari lowongan dan tidak menanyakannya lagi. Konsekuensinya diterima
  terang-terangan: kalau paket lowongannya salah, seluruh kandidat lowongan itu
  menerima tes yang salah. Pengecualian dikerjakan dari panel di halaman Kandidat.
- **Kirim ulang tautan screening memakai tautan yang SAMA**, menyimpang dari
  undangan tes yang justru menerbitkan link baru. Sebabnya: tanda tangan link tes
  tidak pernah disimpan, sedangkan tanda tangan tautan screening adalah HMAC atas
  `tokenId` yang tersimpan. Kuncinya dari env, bukan database.
- **Satu halaman dihapus** (`/hrd/screening/jawaban`). Route API-nya tetap, dan
  sekarang punya `GET`. Kalau ada tautan yang sudah disalin orang ke catatannya,
  tautan itu sekarang mati — dan itu memang konsekuensi yang diterima rencana.

#### Tahap 2 — Progress rekrutmen

Halaman **Lamaran masuk** jadi **Progress rekrutmen**, tabnya disusun ulang, dan
tombolnya dirapikan jadi satu tindakan utama per tab.

| Pekerjaan | Keadaan |
|---|---|
| Nama halaman & menu jadi **Progress rekrutmen**, alamat tetap `/hrd/lamaran` | ✅ selesai |
| Tab 11 → **15**; `SETELAH_TES` pecah jadi lima | ✅ selesai |
| Tab "Hasil interview" terisi sendiri dari jadwalnya, tanpa tombol | ✅ selesai |
| Penolakan penawaran keluar dari "Tidak lolos" | ✅ selesai |
| `TINDAKAN_TAB` & `MASSAL_TAB` — satu tab, satu tindakan utama | ✅ selesai |
| Centangan massal hanya di tab yang punya tindakan massal | ✅ selesai |
| Satu kalimat keterangan per tab | ✅ selesai |
| `cek:tahap` — 105 → **124 pemeriksaan**, 160 → **560 bentuk lamaran** | ✅ selesai |
| `npm run typecheck` & `npm run build` | ✅ bersih |
| **Diuji terhadap database** | ❌ belum — bagian **L** di `uji-manual.md`, 39 butir |

Empat hal yang perlu diingat dari sesi ini:

- **`SesiUntukTahap` sekarang mewajibkan `interviewAt` & `interviewMinutes`**,
  sengaja bukan opsional. Pemanggil yang lupa memuatnya ditolak typecheck; kalau
  opsional, ia diam-diam menaruh semua orang di tab penjadwalan dan tidak ada yang
  gagal — hanya angka yang salah. Typecheck memang langsung menemukan empat
  pemanggil saat kolomnya ditambahkan.
- **Batas "sudah diinterview" memakai AKHIR interview**, bukan awalnya, dan
  perbandingannya **titik waktu mutlak** — tidak digeser ke WIB. Ini menyimpang
  dari catatan pada `rencana-pengembangan.md` A9; menyimpangnya benar, karena
  `interviewAt` titik waktu yang jamnya sudah pasti, bukan kolom tanggal tanpa jam
  seperti masa buka lowongan.
- **Lima belas tab, bukan tiga belas.** Tabel rencana A3 punya 13 baris, tapi
  baris ke-13 menyebut dua tab dan Tunda disebut di prosanya. Hitungannya ditulis
  di `CLAUDE.md` supaya tidak ditanyakan ulang.
- **Dua penyimpangan dari rancangan**, keduanya tercatat beserta sebabnya:
  `CADANGAN` tetap bernama "Cadangan" (bukan "Pertimbangkan"), dan `BERGABUNG`
  ditaruh di tab "Form offering" karena rancangannya tidak menyebut ke mana orang
  yang sudah masuk kerja pergi. **Tab "Bergabung" tersendiri = tab ke-16,
  keputusannya milik HRD.**

### Yang dikerjakan 22 Agustus (sesi pertama): Tahap 1 Bagian A — pustaka naskah & form

Naskah perjanjian dan pertanyaan screening dipecah jadi **dua pustaka berversi**,
dan tiap lowongan memilih kombinasinya sendiri.

| Pekerjaan | Keadaan |
|---|---|
| Tabel `agreement_docs` + `screening_forms` berjenis, berkeluarga (`akarId`) | ✅ selesai |
| Migrasi data: naskah pindah dari `screening_forms`, id dipertahankan | ✅ selesai |
| Lowongan menunjuk naskah + paket form (`position_screening_forms`) | ✅ selesai |
| Halaman kandidat: beberapa form dalam satu tautan | ✅ selesai |
| Bentuk jawaban `TAUTAN` untuk portofolio | ✅ selesai |
| `/hrd/screening` jadi **Dokumen & Form** dengan dua sub-tab | ✅ selesai |
| `cek:screening` diperluas — 119 pemeriksaan, semuanya lolos | ✅ selesai |
| `npm run typecheck` & `npm run build` | ✅ bersih |
| **Dijalankan terhadap database** | ✅ seluruh migrasi masuk (24 Agu 2026); **pengujiannya** belum |

Tiga hal yang perlu diingat dari sesi ini:

- **Lowongan menunjuk baris AKAR pustaka, bukan versi tertentu.** Kalau menunjuk
  versi, menerbitkan naskah baru tidak akan pernah sampai ke kandidat dan tidak
  ada layar yang menyebutkan kenapa. Versi yang benar-benar dikirim dibekukan di
  `screening_submissions.agreement_id` + `screening_submission_forms`.
- **Paket form yang kosong SAH.** Empat isian baku selalu ikut. Yang menghalangi
  pengiriman hanya naskah — dan pesannya menyebut halaman mana yang harus dibuka.
- **Pustaka berangkat kosong, dan sengaja tidak diisi contoh.** Pertanyaan
  kompetensi menunggu HRD; menaruh contoh berarti contoh itu cepat atau lambat
  terbit apa adanya.

Yang **belum** dikerjakan dari Tahap 1: tidak ada. Tahap 2 dikerjakan pada sesi
kedua hari yang sama — lihat di atas.

### Yang dikerjakan sesi 21 Agustus

**Modul CFIT selesai** — tes ke-lima, dan yang pertama yang soalnya berupa gambar
serta angkanya boleh dibandingkan antar kandidat.

| Pekerjaan | Keadaan |
|---|---|
| Gambar soal keluar dari `public/`, dilayani route ber-otentikasi | ✅ selesai |
| Kunci jawaban jadi berkas data, termasuk 14 soal berkunci ganda | ✅ selesai |
| Empat bagian dengan waktunya sendiri (3 / 4 / 3 / 2,5 menit) | ✅ selesai |
| Layar instruksi + video per bagian, **tanpa perpindahan otomatis** | ✅ selesai |
| Batas bagian dicatat server (`attempt_sections`), idempoten | ✅ selesai |
| Tabel konversi jumlah benar → IQ, kedua ujungnya berupa batas | ✅ selesai |
| Engine + runner + halaman hasil + `verify:cfit` | ✅ selesai |

Sesi sebelumnya (20 Agustus, sudah tercommit `dc3e930`): **A2 dan A3 selesai** —
alur rekrutmen utuh dari lamaran masuk sampai link tes, dan halaman lamaran
mengikuti urutan prosesnya.

Tiga keputusan HRD yang datang sesi ini:

- **Waktu per bagian**: 3 / 4 / 3 / 2,5 menit — 12,5 menit mengerjakan. Sebelum
  ini lamanya tes belum ada, dan modulnya sengaja dibiarkan tidak aktif.
- **Tiap bagian punya video instruksinya sendiri, dan bagian TIDAK boleh
  berpindah otomatis.** Ini mengubah rancangan yang sudah jadi pagi itu: jendela
  waktu tetap (bagian 2 selalu mulai di detik ke-180) diganti bagian yang dimulai
  kandidat sendiri. Sebabnya, kalau berpindah sendiri, video bagian berikutnya
  diputar sementara waktu mengerjakannya sudah berjalan.
- **Kedua ujung tabel IQ**: 0-6 benar "di bawah skor 7 benar", 50 benar "di atas
  skor 49 benar". Keduanya **batas, bukan angka**, dan disimpan begitu — kalau
  ditulis sebagai angka, "di bawah 55" akan ikut terhitung sebagai 55 begitu ada
  yang merata-ratakan IQ sekelompok kandidat.

Yang perlu diingat dari sesi ini:

- **50 gambar soal diperiksa satu per satu**, bukan sampel — jumlah pilihannya
  memang berbeda antar bagian (a-f di bagian 1 & 3, a-e di bagian 2 & 4).
- **Kunci jawaban CFIT tersimpan** (`TestItemOption.weight`), menyimpang dari
  Kraepelin yang menghitungnya ulang. Pada soal gambar tidak ada yang bisa
  dihitung. Karena itu halaman attempt memetakan pilihan jadi huruf saja sebelum
  menyerahkannya ke runner — mengirim objek pilihan utuh berarti mengirim kunci
  ke setiap kandidat.
- **`resolveScale()` pada kontrak norma sekarang mengembalikan `label`.** Itu
  perubahan yang menyentuh semua engine; yang lain mengabaikannya, dan tiruan
  norma di `verify:disc` serta `verify:kraepelin-grid` ikut disesuaikan.
- **Tabel baru `attempt_sections`**, dan itu memecahkan pernyataan lama
  "menambah jenis tes tidak mengubah tabel database". Pengecualiannya sudah
  dicatat di CLAUDE.md beserta sebabnya: yang berubah bukan bentuk soal atau
  skornya, melainkan bentuk waktunya.
- **Videonya belum ada, dan itu TIDAK menghalangi uji coba.** Layar instruksi tiap
  bagian tetap muncul, tetap menunggu tombol Mulai, dan tetap menahan waktu —
  hanya tanpa videonya. Sasaran sekarang: CFIT bisa diuji coba tanpa video.
- **Sebelum videonya benar-benar dipasang, penyimpanannya harus dipindah ke
  Supabase Storage** (nomor 7 pada tabel di atas). Cara yang ada sekarang membungkus
  berkasnya ke dalam fungsi Vercel — cocok untuk gambar soal yang 1,2 MB, tidak
  cocok untuk video. Kalau bungkusannya melewati batas, yang gagal bukan videonya
  saja melainkan **seluruh aplikasi gagal terbit**. Rincian alasannya di
  `TODO.md` bagian "CFIT: video instruksi".

### Commit

| Commit | Isinya |
|---|---|
| `c6dd3e7` | A1 lowongan rinci + A2 sisi HRD |
| `e56254a` | dua belas berkas duplikat di `src/` — lihat catatan di bawah |
| `94f1863` | halaman kandidat `/s/[token]` + tabel `screening_submissions` |
| `0b25140` | tombol "buka WhatsApp" + `src/lib/whatsapp.ts` |
| `dc3e930` | penampung jawaban + tahap + A3 |
| `a519c57` | pustaka naskah & form screening + **modul CFIT** |
| belum | **Tahap 2 — Progress rekrutmen 15 tab** — masih di working tree |

### Migrasi: sudah masuk semua (diperiksa ulang 24 Agustus 2026)

`npx prisma migrate status` pada 24 Agustus 2026: **22 migrasi, database up to
date.** Dua migrasi yang berkas ini sempat sebut "belum dijalankan" —
`20260822120000_tautan_screening_surat` dan
`20260824090000_jenis_form_jadi_tabel` — keduanya sudah masuk, ditambah
`20260824120000_arsip_naskah_form` yang dibuat hari itu juga.

Isi database sesudah reset 24 Agustus: **0 kandidat, 0 sesi tes, 1 lamaran uji,
0 form screening, 0 jenis form.** Bank soal, tabel norma, dan akun admin tidak
ikut dihapus — daftarnya di bawah ini masih berlaku.

### Bank soal & norma (diperiksa 22 Agustus 2026)

Diperiksa langsung ke database pada 22 Agustus, dan **tidak ikut terhapus** oleh
reset 24 Agustus:

```
DISC             v1 AKTIF   24 soal   norma DISC-CONV v1 aktif
BELBIN           v1 AKTIF    7 soal   (belum punya tabel norma)
PAPI             v1 AKTIF   90 soal   norma PAPI_KATEGORI v2 aktif
KRAEPELIN_KOTAK  v1 AKTIF  130 soal   norma KRAEPELIN_KOTAK_SKALA v1 aktif
CFIT             v1 AKTIF   50 soal   norma CFIT_IQ v1 aktif (45 baris)
KRAEPELIN        v1 mati    50 soal   (bentuk kolom, sengaja dimatikan)
```

`db:seed` dan ketiga importer CFIT sudah jalan, dan CFIT **sudah aktif**. Yang
belum: **mengujinya lewat layar** — bagian **M** di `uji-manual.md`.

**`KRAEPELIN` bentuk kolom sudah DIHAPUS** dari database dan dari `prisma/seed.ts`
pada 24 Agustus 2026, atas permintaan HRD. Engine, importer, berkas data, dan
`verify:kraepelin` tetap ada di repo — yang dibuang cuma barisnya. Baris terakhir
tabel di atas sudah tidak berlaku.

Kalau ragu, perintah yang hanya MEMBACA:

```bash
npm run tes:aktif            # daftar test & status aktifnya, tanpa mengubah apa pun
npm run reset:jenis-form     # daftar jenis form, tanpa menghapus
npx prisma migrate status    # migrasi mana yang sudah masuk
```

Catatan yang tetap berlaku: `npm run build` menjalankan `prisma generate` lebih
dulu, dan itu **gagal selama `npm run dev` menyala** (berkas engine-nya terkunci
Windows). Hentikan dev server sebelum build, lalu nyalakan lagi.

Satu hal yang **tidak** terbaca dari layar mana pun: norma CFIT, DISC, dan
Kraepelin kotak belum punya baris kategori, jadi halaman **Test & norma**
menampilkan peringatan kuning pada kartu-kartu itu. Itu benar dan memang
seharusnya muncul — batas kategorinya belum diberikan HRD. Peringatan itu
**bukan** berarti tesnya tidak aktif.

### Sasaran berikutnya: UJI COBA CFIT LEWAT LAYAR

Ditetapkan 21 Agustus 2026, diperbarui 22 Agustus. Bukan menambah fitur,
melainkan menjalankan yang sudah jadi terhadap database sungguhan. **Datanya
sudah masuk** — lihat "Migrasi: sudah masuk semua" di atas. Yang belum adalah
mengerjakannya lewat layar sebagai kandidat.

**Tanpa video**, dan itu keputusan sadar: layar instruksi tiap bagian tetap muncul,
tetap menunggu tombol "Mulai bagian ini", dan tetap menahan waktu. Yang tampil di
tempat videonya sebuah keterangan. Menunggu videonya berarti menunda pengujian
seluruh aturan waktu — bagian yang justru paling mudah salah.

Urutannya:

1. ~~migrasi, seed, importer, aktifkan~~ — **sudah, semuanya**
2. `npm run link` untuk membuat link kandidat percobaan
3. Jalankan bagian **M** di `uji-manual.md` — 43 butir, lewati M6/M14/M43

Empat butir yang paling ingin diketahui, dan tidak satu pun bisa dijawab typecheck:

- **M17** — diamkan layar instruksi tiga menit penuh, lalu tekan Mulai. Hitungan
  harus mulai dari **03:00**. Kalau sudah berkurang, menonton instruksi memakan
  waktu mengerjakan, dan itu kerusakan yang tidak boleh sampai ke kandidat.
- **M10 & M13** — gambar tidak terbuka tanpa izin, dan kunci jawaban tidak ikut
  terkirim ke browser.
- **M25** — jawaban atas bagian yang waktunya sudah lewat ditolak server.
- **M35** — IQ yang tampil sama persis dengan `cfit-norma.csv`.

Setelah uji coba selesai, pekerjaan berikutnya kembali ke tabel di bawah, mulai
nomor 1.

### Sisa yang belum selesai

| Urutan | Pekerjaan | Perkiraan | Menunggu HRD? |
|---|---|---|---|
| 1 | Kirim pembatalan jadwal interview (C2) | 0,5 hari | tidak |
| 2 | Halaman satu kandidat, dimajukan sejak lamaran masuk (A4) | 1 hari | tidak |
| 3 | Alasan tidak lolos + penanda cadangan di semua tahap (A5) | 1 hari | 🟡 daftar alasannya |
| 4 | ~~Kirim tautan screening lewat email~~ — **selesai 22 Agu 2026** | — | — |
| 5 | Batas "sudah lama diam" yang bisa diatur HRD (A6c) | 0,5 hari | tidak |
| 6 | Batas kategori IQ CFIT ("rata-rata" dsb.) | 0,5 hari | 🟡 batasnya |
| 7 | Video CFIT: pindahkan penyimpanannya ke Supabase Storage | 1 hari | 🟡 ukuran videonya |

**Tabel di atas dari rancangan lama.** Urutan Bagian A yang berlaku ada di
`rencana-pengembangan.md`. Per 24 Agustus 2026 **Bagian A selesai untuk semua
yang tidak terhalang** — nomor 1–11 dan 15. Yang tersisa:

| Nomor | Pekerjaan | Kenapa belum |
|---|---|---|
| 12 | Penyimpanan berkas | **dilewati** atas keputusan HRD, 24 Agu 2026 |
| 13, 14 | Offering & form offering | terkunci nomor 12 (kandidat mengunggah dokumen) |
| 5b | Panel interview jadi jendela mengambang | pekerjaan **tampilan**; `rencana-tampilan.md` Tahap 1 |

Dari tabel di atas, nomor 1 paling mendesak menurut `rencana-pengembangan.md` C2:
kemampuannya sudah ada di `src/lib/kalender.ts`, tinggal disambungkan tombolnya,
dan tanpa itu kandidat datang ke interview yang sudah batal. Sekarang tab
**Penjadwalan interview** membuat orang-orang itu mudah ditemukan, jadi
menyambungkannya lebih murah daripada sebelumnya.

Nomor 6 baru muncul sesi ini: halaman hasil CFIT menampilkan angka IQ tanpa
sebutan tingkatan, karena batasnya belum diberikan HRD. Menyusunnya sendiri
berarti menerbitkan penilaian yang bukan milik siapa pun.

### Yang berhenti atau ditunda, beserta sebabnya

Semuanya **sengaja** ditinggalkan, bukan lupa. Yang perlu dibaca sebelum ada yang
mengerjakannya ulang atau menganggapnya kerusakan:

| Yang ditunda | Sebab berhentinya | Tercatat di |
|---|---|---|
| **Video instruksi CFIT** | Berkasnya belum ada — dan sebelum dipasang, penyimpanannya harus pindah ke Supabase Storage, kalau tidak bungkusan Vercel bisa melewati batas dan **seluruh aplikasi gagal terbit** | `TODO.md` "CFIT: video instruksi" · sisa nomor 7 |
| **Batas kategori IQ CFIT** | Batasnya belum diberikan HRD. Halaman hasil menampilkan angkanya tanpa sebutan tingkatan; menyusun sendiri berarti menerbitkan penilaian yang bukan milik siapa pun | sisa nomor 6 |
| **Penanda "cadangan" di tahap screening CV** | Cadangan sudah ada untuk screening WA dan setelah tes; menahan orang di tahap CV butuh kolomnya sendiri, dan daftar alasannya masih menunggu HRD | A5, sisa nomor 3 |
| **Batas "diam N hari"** | Masih tetapan di kode (7 hari). Yang bisa diatur HRD ada di A6c | sisa nomor 5 |
| **Kirim tautan screening lewat email** | Butuh satu nilai `JenisSurat` baru supaya kegagalannya ikut tercatat di daftar "belum terkirim" — sengaja tidak dikerjakan setengah-setengah. Sekarang tautannya disalin lalu dikirim HRD sendiri | sisa nomor 4 |
| **Kraepelin: panker/tianker/janker/hanker** | Definisinya berbeda antar sumber; memilih sendiri berarti menerbitkan angka yang belum tentu sesuai lembar kerja HRD. Masuk sebagai `v2` setelah HRD memberi definisinya | `README.md` |
| **DISC: dua kombinasi tanda** | Tidak tercakup 40 rumus penentuan profil, dan aturannya belum ada | `README.md` "Belum dikerjakan" |
| **PAPI: 40 dari 60 teks deskripsi** | Teksnya belum diberikan HRD. Rentang yang kosong dilaporkan apa adanya, bukan dipinjami teks lain | `README.md` |
| **Durasi DISC/Belbin/PAPI** | 15 / 15 / 25 menit masih asumsi; HRD memutuskan dibiarkan dulu (11 Agu 2026). Durasi Kraepelin dan CFIT **sudah** ditetapkan | `README.md` |
| **Dua belas berkas duplikat di `src/`** | Sudah masuk git (`e56254a`) dan belum diputuskan mau diapakan. Sementara ini `src/CLAUDE.md` ikut diperbarui tiap kali `CLAUDE.md` diperbarui | catatan di bawah |
| **Nama berkas CFIT lama di riwayat git** | `14 B E.jpg` beserta kunci jawabannya ada di commit `c6dd3e7`. Memindahkan berkasnya menghentikan penerbitannya, tapi **tidak bisa** menghapusnya dari riwayat lewat kode | catatan di bawah |

Yang **berhenti karena diganti**, bukan ditunda — jangan dikembalikan:

- **Perpindahan otomatis antar bagian CFIT.** Sempat jadi (jendela waktu tetap:
  bagian 2 selalu mulai di detik ke-180) lalu dibuang pada hari yang sama, karena
  tiap bagian ternyata punya video instruksinya sendiri. Kalau berpindah sendiri,
  video bagian berikutnya diputar sementara waktu mengerjakannya sudah berjalan.
  `jendelaBagianCfit()` dan `bagianPadaDetik()` ikut dihapus dari `src/lib/cfit.ts`.

### File paling relevan untuk melanjutkan

| File | Isinya |
|---|---|
| `src/lib/cfit.ts` | bagian CFIT: keadaannya & aturan memulainya — MURNI, dipakai layar DAN server |
| `src/lib/cfit-gambar.ts` · `cfit-video.ts` | pembaca gambar & video; catatan kenapa bukan di `public/` |
| `src/lib/scoring/cfit.ts` | engine CFIT v1 (jumlah benar → IQ) |
| `src/lib/tahap.ts` | `tahapRekrutmen()`, `tahapKandidat()`, `tahapLamaran()`, `tabMenunggu*()` — MURNI |
| `src/app/hrd/_ui/Modal.tsx` | jendela mengambang, dipakai dua panel di halaman lamaran |
| `src/lib/labels.ts` | `tahapLabel` — warna & urutan tiap tahap |
| `src/lib/screening.ts` | `periksaIsianKandidat()`, `keadaanScreening()` — MURNI |
| `src/lib/screening-link.ts` | tautan + jawaban: `terbitkanTautan()`, `daftarJawaban()`, `tinjauJawaban()` |
| `src/lib/whatsapp.ts` | `bacaNomor()`, `naskahScreeningWa()` — MURNI |
| `src/app/hrd/screening/jawaban/` | halaman peninjauan |
| `src/app/hrd/lamaran/LamaranList.tsx` | `PanelWa` + kolom Screening WA |
| `scripts/cek-tahap.ts` · `cek-screening.ts` · `cek-whatsapp.ts` | 125 + 127 + 43 pemeriksaan |
| `scripts/verify-cfit-scoring.ts` | 142 pemeriksaan, membaca ketiga berkas data CFIT |
| `src/lib/sesi-buka.ts` | aturan membuka kembali sesi tes — MURNI, diuji `cek:sesi` |
| `src/lib/attempt-status.ts` | `isAttemptFinished()` — modul DAUN, aman untuk browser |
| `src/lib/naskah-format.ts` | penanda susunan naskah (tebal/miring/rata) — MURNI |
| `src/app/_ui/NaskahTampil.tsx` | penampil naskah, dipakai HRD **dan** kandidat |
| `src/app/hrd/_ui/Rincian.tsx` | keterangan buka-tutup & peringatan |
| `src/app/hrd/lamaran/page.tsx` | pemuatan **dua kueri** + `SUDAH_MASUK_CORONG` |
| `docs/rencana-tampilan.md` | rencana penyelarasan tampilan & aturan `ui-reference/` |

### Keadaan pemeriksaan pada akhir sesi

```
typecheck              bersih
next build             sukses
verify:cfit           142 lolos, 0 gagal   (baru)
verify:disc                semua lolos
verify:belbin              semua lolos
verify:papi                semua lolos
verify:kraepelin        31 lolos, 0 gagal
verify:kraepelin-grid  116 lolos, 0 gagal
cek:tahap              125 lolos, 0 gagal   (24 Agu: +1 syarat pemuatan dua kueri)
cek:screening          127 lolos, 0 gagal   (24 Agu: +8 nama jenis form)
cek:naskah              52 lolos, 0 gagal   (24 Agu: baru)
cek:sesi                28 lolos, 0 gagal   (24 Agu: baru)
cek:whatsapp            43 lolos, 0 gagal
cek:lowongan            36 lolos, 0 gagal
```

Seluruh `verify:*` dan `cek:*` dijalankan ulang tiap sesi, bukan hanya yang
disentuh — `cek:tahap` membaca `tabLamaranLabel` langsung, dan `cek:sesi` ikut
menyentuh `candidate-session.ts` lewat `attempt-status.ts`.

**Dua di antaranya menemukan bug sungguhan pada 24 Agustus**, bukan sekadar
lolos: `cek:sesi` menemukan tanggal `2026-02-31` diterima diam-diam lalu digeser
jadi 3 Maret, dan `cek:tahap` menemukan lamaran berstatus `LINKED` tanpa relasi
sesi jatuh ke tab "Dikirim tes" — bentuk yang membuat orang hilang dari layar
begitu lamarannya lebih tua dari 300 terbaru.

### Yang perlu diingat

- **Belum diuji terhadap database.** Migrasinya sudah masuk semua sejak
  24 Agustus 2026, tapi seluruh alur screening dan tab halaman lamaran belum
  pernah dijalankan sungguhan dari ujung ke ujung.
  Daftar ujinya bagian **K** dan **L** di `uji-manual.md`, sekarang **L1–L84**.
  Tiga butir yang paling penting: **L2** (jumlah seluruh tab harus sama dengan
  jumlah lamaran yang ditampilkan), **L72a** (kandidat di tahap Offering yang
  lamarannya setahun lalu tetap muncul), dan **L76** (tes yang sudah dikerjakan
  tetap tertutup setelah sesinya dibuka kembali).
- **Vercel masih ketinggalan** dari database.
- **`public/CFIT/` sudah dipindah** ke `prisma/data/cfit/` dengan nama netral,
  dan sekarang dilayani lewat route yang memeriksa izin. Yang **tetap** jadi
  masalah: nama-nama lama beserta kunci jawabannya (`14 B E.jpg`) masih ada di
  riwayat git commit `c6dd3e7`, dan itu tidak bisa diperbaiki lewat kode.
- **CFIT belum diuji terhadap database** — daftar ujinya bagian **M** di
  `uji-manual.md`, dan ia yang paling panjang di berkas itu karena perpindahan
  antar bagian tidak bisa diuji lewat typecheck. Yang paling penting: **M10**
  (gambar tidak terbuka tanpa izin), **M13** (kunci jawaban tidak terkirim ke
  browser), **M17** (waktu TIDAK berjalan selagi di layar instruksi), dan **M25**
  (jawaban atas bagian yang sudah lewat ditolak server). Butir video (M6, M14,
  M43) dilewati dulu — videonya belum ada.
- **Dua belas berkas duplikat di `src/` sudah masuk git** di commit `e56254a`:
  - **`src/.env.example` sekarang ada di riwayat git**, dan berkas itu memuat
    password bawaan hasil seed.
  - **`src/.gitignore`** berlaku untuk seluruh isi `src/`. Sekarang tidak ada kode
    yang terabaikan olehnya, tapi pola apa pun yang ditambahkan ke berkas itu
    nanti akan menyembunyikan kode dari git **tanpa peringatan**.
  - Ada juga **`src/.env`** (bukan hanya contohnya) — tidak tercommit karena
    terabaikan, tapi berarti ada salinan kedua kredensial database di disk.
  - `src/CLAUDE.md` ikut diperbarui setiap kali `CLAUDE.md` diperbarui, supaya
    keduanya tidak menyimpang selama duplikatnya masih ada.
