# Audit nilai & tafsir lima psikotes — 22 Oktober 2026

Pemeriksaan atas `main` @ `9b9f917` (sama dengan `origin/main`; commit Vercel
Production tidak dibaca). Yang diperiksa:
apakah jawaban kandidat → skor → norma → kalimat tafsir → layar HRD dan user
peminta benar untuk **PAPI, DISC, Belbin, Kraepelin (bentuk kotak), dan CFIT**.

Pelajaran dari temuan PAPI 22 Okt dipegang di seluruh audit: setiap pemeriksaan
memakai **fungsi aplikasi yang sama** (`toLookup`, `keBand`, `scoreDisc`,
`evaluateProfileRules`, `soalDariBenih`, `interpretasiKraepelin`,
`bacaKategoriCfit`, `bekukanHasilTautan`, …), bukan pencari atau rumus salinan.

**Cara kerja dan batasnya**

- **Produksi hanya DIBACA.** Satu skrip baca (`findMany` saja) mengambil kunci,
  norma, rumus, profil, dan referensi. Ditambah `npm run periksa:norma`.
  Dump diambil dua kali, sebelum dan sesudah audit: **identik**.
- **Uji layar di `dev:staging`** (localhost:3200, ref `urckafwp…`). Kandidat
  mengerjakan tes lewat API kandidat yang sama dengan layar. Datanya berawalan
  `UJI-PSIKOTES —` dan sudah dihapus dengan `uji/f1f2/bersihkan.ts --hapus`.
  - Hitungan sesudahnya: semua tabel **0**.
  - Snapshot psikotes dan data user sama sebelum dan sesudah.
- **Persiapan staging (atas izin).** Rumus dan profil DISC serta referensi PAPI
  dan Belbin diisi lewat importer repo, dengan `.env.staging` dimuat lebih dulu.
  Sebelumnya staging tidak punya satu pun (lihat temuan 8).
- **Tidak ada surat yang keluar.** `dev:staging` berjalan dengan
  `MAIL_UJI_KIRIM_LANGSUNG=true`, tapi SMTP staging menolak login
  (`535 Incorrect authentication data`), jadi satu "Kirim hasil ke user" tercatat
  GAGAL. Pembekuan hasil untuk `/u` lalu dijalankan dengan fungsi aplikasi yang
  sama (`bekukanHasilTautan`), dan tautan disusun dengan `rebuildResultLink`.
- **Skrip audit ada di scratchpad, bukan di repo.** `src/`, `prisma/`,
  `scripts/`, dan `uji/` tidak berubah.

Semua `verify:*`, `cek:norma`, dan `cek:hasil` **lolos** sebelum audit dimulai.

---

## 1. Ringkasan

✅ benar · 🟡 benar dengan catatan · ❌ salah / menghalangi

| Tes | A. Skoring | B. Norma (produksi) | C. Tafsir | D. Tampilan |
|---|---|---|---|---|
| PAPI | ✅ | ❌ versi aktif v3 ≠ berkas | ❌ 72 butir tidak ada di produksi (✅ di berkas) | ✅ (staging, v4) |
| DISC | 🟡 verify tidak menguji pencocokan profil di `scoreDisc` | ✅ | 🟡 2 pola tanda tanpa rumus — **terbukti mungkin** | 🟡 `/u` tanpa deskripsi kepribadian; Line tanpa profil tampil "—" tanpa keterangan |
| Belbin | ✅ | — (ipsatif, tanpa norma) | ✅ | ✅ |
| Kraepelin kotak | ✅ | ✅ | ✅ | ✅ |
| CFIT | 🟡 verify membaca kunci dengan pembaca sendiri | ✅ | ✅ | ❌ **halaman hasil HRD galat** |

### Lima temuan terpenting

1. **Halaman hasil CFIT di layar HRD (`/hrd/results/[id]`) mogok** untuk setiap
   kandidat yang menjawab bagian 2 (dua huruf).
   - Pesannya `pilihan.toLowerCase is not a function`
     ([page.tsx:722](../src/app/hrd/results/%5BresultId%5D/page.tsx#L722)).
   - Penyebabnya: tabel jawaban mentah masih mengira jawaban CFIT selalu satu
     huruf, padahal sejak 2 September 2026 jawaban bagian 2 tersimpan sebagai
     daftar `["B","E"]`.
   - Skor dan IQ-nya sendiri **benar**, dan Tinjau hasil serta `/u` tampil
     normal. Yang mati hanya halaman rincian per tes, termasuk tautan "Lihat
     rincian" dari halaman hasil sesi.
   - Di produksi belum ada hasil CFIT sungguhan (6 hasil, semuanya simulasi
     yang memang tidak dinilai), jadi belum ada yang terkena.
2. **Norma PAPI di produksi masih v3 (lembar lama, hanya "Value 1").**
   - Dibandingkan baris demi baris dengan `papi-norms.csv` (v4): **44 dari 81
     rentang berbeda** isinya, dan **72 butir lembar HRD tidak ada**.
   - Perbaikan kodenya (`9b9f917`) ada di `origin/main`; **commit yang sedang
     ter-deploy di Vercel Production TIDAK dibaca** (repo privat, tanpa `gh`/`vercel`
     di laptop audit). Datanya belum diimpor: `periksa:norma` produksi
     melaporkan PAPI "BERBEDA".
   - Kandidat pertama akan menerima tafsir PAPI yang **tidak lengkap**, dan
     tanpa peringatan apa pun (lihat temuan 5).
3. **Dua kombinasi DISC tanpa rumus (D+I+S+C+ dan D−I−S−C−) memang bisa
   terjadi**, di ketiga Line. Polanya bukan langka teoretis (bagian 4).
   - **Jawaban acak:** 14% kandidat punya minimal satu Line tanpa profil.
   - **Penjawab yang konsisten:** 0,04–0,3%.
   - Hampir semuanya di Line 2 (Graph II Least).
4. **Halaman `/u` (user peminta) tidak menampilkan "Deskripsi kepribadian" DISC**,
   padahal halaman hasil HRD dan Tinjau hasil menampilkannya.
   - Sebabnya `/u` hanya memanggil `ProfilHasil`, tanpa
     `bacaDeskripsiKepribadian()`.
   - Line DISC tanpa profil tampil di `/u` sebagai **"Tidak ada rumus yang cocok
     —"** tanpa keterangan, karena peringatannya sengaja disembunyikan dari user.
5. **Mesin PAPI tidak memberi peringatan kalau SEMUA faktor tanpa kalimat**
   padahal barisnya ada.
   - Syaratnya `noDescription.length < factors.length`
     ([papi.ts:215](../src/lib/scoring/papi.ts#L215)).
   - *Koreksi (Tahap 2):* masalah 11 Agustus–22 Oktober **memang** memunculkan
     peringatan lain, yaitu "tidak punya rentang yang cocok" (kesiapan
     langkah 9). Yang tidak berperingatan hanya bentuk lain: baris ada, semua
     kalimatnya kosong. Diperbaiki di Tahap 2.
   - Panel Kelengkapan juga tidak bisa menangkap norma yang isinya kurang dari
     sumbernya. Ia hanya menghitung rentang yang deskripsinya kosong sama
     sekali, sedangkan v3 punya deskripsi, hanya tidak lengkap.

---

## 2. Bukti per lapis

### A. Skoring (jawaban → skor mentah)

**Kunci di produksi vs berkas, sel demi sel** (skrip baca, dump `defs`):

| Tes | Yang dibandingkan | Hasil |
|---|---|---|
| PAPI | 180 opsi: pernyataan + faktor (`papi-items.csv`) | 0 beda |
| DISC | 96 opsi: pernyataan, dimensi, `scoreSets` vs `dimensi_p`/`dimensi_k` (`*` → set itu tidak dihitung) | 0 beda; 24 bintang di Paling, 21 di Kurang |
| Belbin | 63 opsi: pernyataan + peran (`belbin-items.csv`) | 0 beda (satu "beda" di 5D ternyata cara skrip membaca `""` di CSV — isinya sama) |
| CFIT | 50 soal: kunci (`weight > 0`) + jumlah opsi (`cfit-kunci.csv`) | 0 beda; 14 soal berkunci ganda; `config.bagian` = 180/240/180/150 detik, `jumlahJawaban` 1/2/1/1; batas luar 2.700 detik |
| Kraepelin | `config` | `durasiTesDetik` 480, `tempoDetik` 15, 130 soal, 5×5 — tiga angka yang saling mengikat utuh |

**Aturan hitung** dicocokkan dengan uji layar (kandidat A, bagian 6) dan
hitungan tangan dari berkas CSV **tanpa mesin aplikasi**. Hasilnya sama persis
untuk kelima tes:

- **PAPI:** 20 faktor, total 90.
- **DISC:** tally dan ketiga Line.
- **Belbin:** total 70, peringkat.
- **Kraepelin:** 124 dicapai − 31 PINDAH = 93 terjawab; 83 benar, 10 salah;
  pembanding 31, selisih 0.
- **CFIT:** 24 benar, termasuk soal 15 yang hanya diisi satu huruf dan
  dihitung salah.

**Apakah `verify:*` memakai fungsi yang sama dengan aplikasi?**

| Skrip | Mesin & norma | Yang masih salinan sendiri | Akibatnya |
|---|---|---|---|
| `verify:papi` | `scorePapi` + `normaBerkas()` → `toLookup` ✅ | pembaca `papi-items.csv` (`loadItems`) | kecil — `import:papi` membaca berkas yang sama; kunci produksi terbukti sama |
| `verify:disc` | `scoreDisc` + `normaBerkas()` ✅ | pembaca item; **pemuat rumus** dari JSON; uji rumus memanggil `evaluateProfileRules` langsung — `build()` tidak memberi `profileRules`, jadi **pencocokan profil di dalam `scoreDisc` tidak pernah diuji** | sedang — celah yang sejenis dengan PAPI: rumus dan profil bisa tidak sampai ke hasil tanpa ada uji yang gagal |
| `verify:belbin` | `scoreBelbin` ✅ | pembaca item | kecil |
| `verify:kraepelin-grid` | `scoreKraepelinGrid*` + `soalDariBenih` + `normaBerkas()` ✅ | kotak contoh ditulis tangan (fixture, bukan salinan) | — ; interpretasi 49 kombinasi tidak diuji di sini (diuji `cek:hasil`) |
| `verify:cfit` | `scoreCfit` + helper `src/lib/cfit` ✅ | **pembaca `cfit-kunci.csv` & `cfit-bagian.csv`** (`bacaKunci`, `bacaBagianBerkas`) | sedang — aturan "dipisah `\|`" ditulis dua kali (importer & verify); kategori IQ tidak diuji di sini (diuji `cek:hasil`) |

### B. Norma (skor mentah → skor standar/kategori)

`npm run periksa:norma` ke produksi + skrip pembanding baris demi baris
(`bandNormaBerkas()` = `bacaBerkasNorma → periksaNorma → keBand`, jalur importer):

| Tes | Versi aktif produksi | vs berkas `prisma/data/` | Cakupan lewat `toLookup` |
|---|---|---|---|
| PAPI | Kategori PAPI Kostick **v3** (20 Okt, 81 baris, `asal` kosong = import sebelum H5) | **BERBEDA** — 44 baris, semuanya kolom `description` (v3 hanya butir pertama; berkas = semua butir lembar) | 200/200 nilai (20 faktor × 0–9) ditemukan, 0 salah |
| DISC | Konversi tally DISC v2 (4 Sep, 348 baris) | SAMA, 0 beda | 2.388 nilai, 0 salah; sel kosong (tanpa baris) memang diizinkan |
| Kraepelin | Skala Kecepatan & Ketelitian v1 (18 Agu, 14 baris) | SAMA | 2.000 nilai (Kecepatan & Ketelitian 0–999), 0 salah |
| CFIT | Konversi jumlah benar → IQ v1 (22 Agu, 45 baris) | SAMA | 51 nilai (0–50), 0 salah; 0–6 "di bawah IQ 55" & 50 "di atas IQ 183" tanpa angka |

**Nilai yang benar-benar bisa dihasilkan mesin** (bukan hanya rentang tabel):
DISC dihitung lengkap.

- **Graph I:** 19.558 kemungkinan tally.
- **Graph II:** 19.790.
- **Graph III:** 701.037 kemungkinan selisih.

Untuk semuanya, tidak ada satu pun yang jatuh di sel kosong atau di luar tabel.
Jadi skor standar DISC selalu ada. PAPI 0–9, Kraepelin 0–130, dan CFIT 0–50
seluruhnya tercakup.

Staging: PAPI **v4** (= berkas), DISC/Kraepelin/CFIT sama dengan produksi.

### C. Tafsir — lihat bagian 3.

### D. Tampilan (dev:staging)

Dua kandidat dikerjakan sampai selesai:

- **A:** kelima tes, dengan pola jawaban tetap (= lembar hitung).
- **B:** DISC, dengan pola yang membuat Line 2 tanpa profil.

Tiap kalimat yang **seharusnya** terbaca diturunkan dari `summary` + berkas
sumber, lalu dicari di teks layar. Totalnya 266 pemeriksaan.

| Layar | Hasil |
|---|---|
| Halaman hasil HRD `/hrd/results/[id]` | PAPI, DISC, Belbin, Kraepelin lengkap (skor, kalimat, versi norma). **CFIT: galat** (temuan 1) |
| Tinjau hasil (jendela) | kelima tes lengkap, versi norma tertulis, kalimat ipsatif + pengecualian CFIT |
| `/u/[token]` | kelima tes lengkap **kecuali** deskripsi kepribadian DISC (A dan B); Line tanpa profil tampil "Tidak ada rumus yang cocok —" |
| Halaman hasil sesi `/hrd/sessions/[id]/hasil` | sengaja hanya intisari (skor + nama profil); kalimat PAPI, kekuatan Belbin, interpretasi Kraepelin memang tidak ada di sana — sesuai komentar halamannya. Tautan "Lihat rincian" CFIT menuju halaman yang galat |
| Hasil beku (`hasil_terkirim`) | 6 salinan; `summary`, `warnings`, norma, rumus **identik** dengan `test_results` |

Tangkapan layarnya ada di scratchpad audit (tidak masuk repo).

---

## 3. Inventaris tafsir (lapis C)

Hitungan dari database **produksi**; "≠ sumber" = isi tidak ditemukan apa adanya
di berkas sumbernya (spasi dirapikan).

| Tes | Tempat | Seharusnya | Terisi | Kosong | ≠ sumber / tak terbaca | Yang tampil kalau kosong |
|---|---|---|---|---|---|---|
| PAPI | rentang norma (`norm_bands.description`) | 81 rentang · 153 butir (lembar HRD) | 81 rentang · **81 butir** | 0 rentang | **44 rentang kurang butir (72 butir)** | bagian "Deskripsi hasil" hilang; peringatan hanya kalau *sebagian* faktor kosong |
| PAPI | keterangan faktor (`dimension_references`) | 20 nama · 20 keterangan · arti rendah · arti tinggi | 20 · 20 · 32 butir · 33 butir | 0 | 0 | "Belum diisi." / peringatan "belum diimport" |
| DISC | rumus profil (`profile_rules`) | 16 pola tanda | 40 rumus di **14 pola** | **2 pola** (D+I+S+C+, D−I−S−C−) | 0 (DB = JSON) | HRD: peringatan "perlu penilaian psikolog"; `/u`: "Tidak ada rumus yang cocok —" |
| DISC | profil (`profile_references`) | 40 × (kepribadian, rincian, profesi, deskripsi) | 40 · 405 rincian · 40 · 40 | 0 | 0 | "—" |
| Belbin | peran (`dimension_references`) | 9 × (kekuatan, kelemahan) | 9 · 33 · 21 | 0 | 0 | daftar disembunyikan; peringatan "belum diimport" |
| Kraepelin | `kraepelin-interpretasi.json` | 49 kombinasi × (judul + 4 bagian) + catatan | 49 × 5 + 1 | 0 | 0 (docx → dicocokkan PDF 285/285, catatan CLAUDE.md) | blok tidak tampil kalau salah satu skor kosong — tanpa peringatan |
| Kraepelin | ringkasan 9 pola · 4 hal dihindari | ada di berkas | ada | — | — | **tidak ditampilkan di layar mana pun** (memang belum) |
| CFIT | `cfit-kategori.json` | 8 kategori × interpretasi + ambang 90 + 4 catatan | lengkap | 0 | 0 | kotak kategori hilang; IQ "—" + kotak amber |
| CFIT | tabel IQ | 0–50 | 45 baris menutup 0–50 | 0 | 0 | — |

**Apakah yang kosong menyesatkan?**

- **PAPI v3 di produksi: ya.** Kalimat yang tampil benar, tapi tidak lengkap,
  dan tidak ada tanda apa pun bahwa ada yang hilang. Misalnya faktor A skor 1
  tampil satu butir, padahal lembar HRD punya empat (lihat lembar hitung PAPI).
- **DISC tanpa profil di `/u`: ya, sedikit.** User melihat satu kolom berbunyi
  "Tidak ada rumus yang cocok —" tanpa penjelasan. Dua kolom lainnya tampil
  normal.
- **DISC tanpa profil di layar HRD: tidak.** Peringatannya jelas dan menyuruh
  ke psikolog.
- **Kraepelin dan CFIT:** tidak ada yang kosong.

---

## 4. Dua kombinasi DISC tanpa rumus

**Bentuk tes yang dipakai:** 24 blok, masing-masing empat pernyataan. Kandidat
memilih satu **Paling** dan satu **Kurang** yang berbeda. Sebagian pernyataan
bertanda bintang (`*`) di salah satu kolom, yaitu 24 sel di Paling dan 21 di
Kurang; pernyataan itu tidak dihitung di Graph tersebut. Skor standar diambil
dari tabel konversi (Graph I, II) dan tabel Line 3 (selisih Paling − Kurang).
Rumus profil dicocokkan pada **skor standar** tiap Line. Aturan tandanya
"> 0" atau "≤ 0", jadi 0 terhitung ≤ 0.

**Pola yang dicakup 40 rumus:** 14 dari 16 kombinasi tanda. Yang tidak dicakup
hanya `++++` dan `−−−−`. Di dalam 14 pola itu, syarat urutan (`I≥D`, dst.)
menutup semua kemungkinan; enumerasi tidak menemukan celah urutan.

**Bukti "mungkin terjadi"** — enumerasi lengkap seluruh tally yang bisa dicapai
dengan 24 blok tadi (pemrograman dinamis per blok), lalu setiap tally
dikonversi lewat `normaBerkas('DISC')` dan dicocokkan dengan
`evaluateProfileRules` atas 40 rumus produksi:

| Line | Tally yang mungkin | Tanpa rumus | Pola | Contoh |
|---|---|---|---|---|
| 1 (Graph I, Most) | 19.558 | 562 | `−−−−` 492, `++++` 70 | tally 6,3,4,3 → 0, −1,3, −0,7, −1,5 |
| 2 (Graph II, Least) | 19.790 | 1.345 | `++++` 1.345 | tally 5,2,6,4 → 0,5, 4, 0,5, 2,5 |
| 3 (selisih) | 701.037 | 11.514 | `++++` 8.584, `−−−−` 2.930 | selisih 0,−1,−1,−3 → 0, 0, 0, 0 |

**Seberapa sering** — 100.000 kandidat simulasi dihitung lewat `scoreDisc`
aplikasi, dengan bank soal dan rumus produksi:

| Cara menjawab | Minimal satu Line tanpa profil | L1 | L2 | L3 |
|---|---|---|---|---|
| Acak (Paling & Kurang dipilih acak) | **14,1%** | 1,7% | 11,1% | 2,7% |
| Konsisten, derau tinggi | 0,32% | 0 | 0,32% | 0 |
| Konsisten, derau rendah | 0,04% | 0 | 0,04% | 0 |

"Konsisten" = tiap kandidat punya preferensi tetap per dimensi, lalu memilih
pernyataan yang dimensinya paling disukai sebagai Paling dan yang paling tidak
disukai sebagai Kurang, ditambah derau.

Kandidat sungguhan berada di antara kedua ujung itu. Kandidat yang menjawab asal
cepat, atau yang profilnya datar, akan cukup sering kena. Yang paling sering
kena **Line 2**: tabel Graph II memberi skor positif untuk tally rendah (tally
0 → 6–7,5), jadi kandidat yang "Kurang"-nya tersebar rata ke empat dimensi
mendapat keempat skor positif.

Diuji di layar (kandidat B): HRD melihat peringatan "Tidak ada kolom rumus yang
bernilai 1 untuk line K … perlu penilaian psikolog". User di `/u` melihat
"Tidak ada rumus yang cocok —".

**Kesimpulan:** butir ini **tidak boleh dibuang** dari kelengkapan, dan
jawabannya memang harus datang dari psikolog (bagian 7).

---

## 5. Panel Kelengkapan

### Keadaan sekarang (produksi)

| Butir | Asal | Muncul sekarang? | Benar sekarang? |
|---|---|---|---|
| bank soal kosong | hitung | tidak | ✅ |
| engine belum ada | hitung | tidak | ✅ |
| ada norma tapi tak satu pun aktif | hitung | tidak | ✅ |
| N rentang kategori tanpa deskripsi | hitung | tidak | ⚠️ benar menurut definisinya, tapi **buta terhadap PAPI v3** (deskripsi ada, isinya kurang) |
| N tautan YouTube kosong | hitung | tidak (6 terisi) | ✅ |
| CFIT "gambar perlu dipindai ulang" (50/50 di 740 px) | hitung | **ya** | benar, tapi HRD memutuskan mematikannya (K-P1) |
| DISC "2 kombinasi belum ada aturannya" | tangan | ya | ✅ **terbukti mungkin terjadi** (bagian 4) |
| Kraepelin "soal belum dari lembar resmi" | tangan | ya | dibuang (K-P2) |
| Kraepelin "norma v2 belum ditinjau" | tangan | ya | dibuang (K-P2) |

### Usulan butir HITUNG baru (Tahap 2)

1. **"Norma aktif berbeda dari berkas sumber"** — sidik versi aktif vs berkas
   repo, aturan yang sama dengan `periksa:norma`. Inilah satu-satunya butir yang
   **akan menangkap PAPI v3 hari ini**. Ini tambahan dari usulan Anda; saya
   sarankan ikut.
2. **"Norma aktif tidak terbaca pencari"** — setiap nilai di setiap baris aktif
   harus ditemukan `toLookup` (`nilaiTakDitemukan`). Fungsi itu sekarang di
   `scripts/_norma-berkas.ts`, jadi perlu dipindah ke `src/lib/` supaya layar
   bisa memakainya. Hari ini hasilnya bersih untuk keempat norma.
3. **"Kategori/rentang tanpa kalimat"** per tes:
   - **PAPI:** rentang tanpa deskripsi, dan faktor tanpa referensi (≠ 20).
   - **DISC:** rumus tanpa profil, profil tanpa kepribadian atau deskripsi.
   - **Belbin:** peran tanpa kekuatan atau kelemahan (≠ 9).
   - **Kraepelin:** 49 kombinasi skor 1–7 lengkap.
   - **CFIT:** kategori menutup seluruh IQ yang bisa keluar dari tabel.
4. **"Kombinasi DISC tanpa rumus"** — dihitung dari rumus di database: dari 16
   pola tanda, mana yang tidak dicakup. Hari ini `++++` dan `−−−−`.
   Menggantikan butir tulisan tangan.

Dengan keempatnya, `kelengkapan-psikotes.json` tinggal kosong (`butir: []`),
dan berkasnya tetap ada untuk catatan berikutnya.

---

## 6. Lembar hitung manual

Satu contoh lengkap per tes, dari jawaban sampai kalimat, supaya bisa diulang
dengan tangan memakai dokumen sumber. Contoh yang sama dikerjakan di
`dev:staging`, dan hasilnya **sama** dengan aplikasi:

- [PAPI](lembar-hitung/papi.md)
- [DISC](lembar-hitung/disc.md)
- [Belbin](lembar-hitung/belbin.md)
- [Kraepelin](lembar-hitung/kraepelin.md)
- [CFIT](lembar-hitung/cfit.md)

---

## 7. Pertanyaan untuk psikolog

Hanya satu yang benar-benar butuh jawaban psikolog:

1. **DISC — dua kombinasi tanda tanpa rumus.** Ketiga Line bisa berakhir dengan
   keempat skor standar > 0 (`++++`) atau keempatnya ≤ 0 (`−−−−`), dan 40 rumus
   lembar kerja HRD tidak punya profil untuk keduanya. Frekuensinya di bagian 4,
   paling sering Line 2 (Least).
   - **a.** Profil nomor berapa, atau aturan apa, untuk masing-masing pola?
   - **b.** Apakah 40 rumus itu memang dimaksudkan dipakai juga untuk Line 2
     (Least) dan Line 3? Tabel Graph II memberi skor positif untuk tally
     rendah, jadi `++++` di Line 2 jauh lebih sering daripada di Line 1.

Dugaan salah ketik di lembar PAPI sudah ditanyakan terpisah
(`docs/papi-lembar-untuk-hrd-2026-10-22.md`), dan tidak diulang di sini.

---

## 8. Usulan perbaikan

### Harus sebelum kandidat pertama

| # | Perbaikan | Menyentuh | Catatan |
|---|---|---|---|
| 1 | **Pasang norma PAPI v4 di produksi** | data produksi saja: `npm run import:papi-norms -- --alasan "Lembar tafsir HRD lengkap (Value 1–4), 22 Okt 2026"`, atau Psikotes → Norma → unggah `papi-norms.csv` | Sesudahnya `periksa:norma` harus SAMA untuk keempatnya. Belum ada hasil PAPI sungguhan, jadi tidak ada yang perlu dihitung ulang |
| 2 | **Betulkan galat halaman hasil CFIT** — tabel jawaban mentah membaca `pilihan` yang berupa daftar | `src/app/hrd/results/[resultId]/page.tsx` (tampilan saja; skor tidak disentuh) | Tambah uji layar yang membuka halaman ini dengan jawaban dua huruf |

### Minggu ini

| # | Perbaikan | Catatan |
|---|---|---|
| 3 | Panel Kelengkapan (Tahap 2 yang sudah Anda setujui) + butir "norma aktif ≠ berkas" | lihat bagian 5 |
| 4 | Peringatan PAPI juga saat **semua** faktor tanpa kalimat (`papi.ts:215`) | engine; `verify:papi` diberi pemeriksaannya. Tidak mengubah skor |
| 5 | `verify:disc` menguji pencocokan profil **lewat `scoreDisc`**, dan `verify:cfit` membaca kunci lewat pembaca importer (atau keduanya dari satu pembaca bersama) | menutup celah "verify lolos, aplikasi tidak" yang tersisa |
| 6 | **Perlu keputusan HRD:** apakah user peminta boleh membaca **deskripsi kepribadian DISC** di `/u`? Kalau ya, satu baris di `/u` | Saya tidak tahu apakah ini disengaja; tidak ada catatannya |
| 7 | **Perlu keputusan HRD:** di `/u`, Line DISC tanpa profil diberi satu kalimat netral (mis. "dibahas bersama tim rekrutmen") alih-alih "—" kosong | peringatan memang sengaja disembunyikan dari user (4 Sep 2026); ini bukan peringatan, hanya keterangan |

### Bisa menunggu

| # | Perbaikan |
|---|---|
| 8 | `staging:salin-psikotes` ikut menyalin rumus/profil DISC dan referensi PAPI/Belbin — tanpa itu staging tidak bisa dipakai menguji tafsir |
| 9 | SMTP staging menolak login (535) — `dev:staging` tidak bisa mengirim walau `MAIL_UJI_KIRIM_LANGSUNG=true` |
| 10 | Peringatan DISC "Tidak ada dimensi di atas titik netral pada Graph III" muncul walau skor standar Line 3 positif — ia dibaca dari tally selisih mentah; kalimatnya membingungkan di samping grafik |
| 11 | Ringkasan 9 pola dan 4 "hal yang dihindari" Kraepelin sudah ada di berkas tapi belum tampil di layar mana pun |
