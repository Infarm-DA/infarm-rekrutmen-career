# PAPI Kostick — pasangan yang perlu dicek ulang ke kunci asli

Bank soal di `papi-items.csv` disalin **persis** seperti dokumen yang dikirim,
termasuk huruf faktornya. Struktur datanya sudah diperiksa dan bersih:

- 90 soal, 180 pernyataan, tidak ada yang kosong;
- kedua puluh faktor muncul **tepat 9 kali**, jadi skor maksimal tiap faktor sama (9)
  dan jumlah seluruh faktor selalu 90;
- tidak ada soal yang kedua pernyataannya berfaktor sama.

Yang **tidak bisa** diperiksa mesin adalah apakah huruf menempel pada pernyataan
yang benar. Menukar huruf A dan B dalam satu soal tidak mengubah satu pun angka
di atas — tapi mengubah hasil kandidat, karena poinnya masuk ke faktor yang salah.

Pada 35 soal berikut, isi pernyataannya terbaca lebih cocok dengan huruf
pasangannya. Mohon dicocokkan ke lembar kunci asli. Kalau memang tertukar,
cukup tukar nilai kolom `faktor` pada kedua baris soal itu di `papi-items.csv`,
lalu jalankan `npm run import:papi` — tidak ada kode yang perlu diubah.

Arti huruf: A berprestasi · N tugas mandiri · G kerja keras · C teratur ·
D rinci · R teoritis · T tempo · V energi · W peraturan · F ke atasan ·
L memimpin · P membimbing · I keputusan · S interaksi · B bagian kelompok ·
O kedekatan · X diperhatikan · E emosi · K agresif · Z berubah.

| Soal | A — pernyataan (huruf sekarang) | B — pernyataan (huruf sekarang) | Dugaan |
|---|---|---|---|
| 5 | bergabung dalam kelompok (X) | ingin diperhatikan dalam kelompok (B) | tertukar: bergabung→B, diperhatikan→X |
| 7 | cepat berubah jika perlu (O) | berusaha berteman akrab (Z) | tertukar: berubah→Z, akrab→O |
| 14 | ingin terlihat gembira dan menarik (A) | ingin betul-betul berhasil (X) | tertukar: berhasil→A, menarik→X |
| 16 | cemas kalau tidak disukai (X) | senang kalau diperhatikan (O) | tertukar: diperhatikan→X |
| 24 | dalam kelompok lebih suka diam (N) | beberapa pekerjaan bersamaan (X) | multitasking biasanya N |
| 26 | berteman intim (P) | menasehati orang lain (O) | tertukar: intim→O, menasehati→P |
| 27 | hal baru dan berbeda (X) | menceritakan keberhasilan (Z) | tertukar: baru→Z, bercerita→X |
| 28 | jika benar akan dipertahankan (B) | menjadi anggota kelompok (K) | tertukar: mempertahankan→K, anggota→B |
| 36 | berusaha intim dengan teman (A) | berusaha jadi yang terbaik (O) | tertukar: terbaik→A, intim→O |
| 38 | suka berdebat (X) | suka diperhatikan (K) | tertukar: berdebat→K, diperhatikan→X |
| 39 | menyenangkan hati pemimpin (B) | anggota suatu kelompok (F) | tertukar: pemimpin→F, kelompok→B |
| 40 | mengikuti aturan tertib (O) | ingin dikenal orang (W) | tertukar: aturan→W |
| 45 | suka berolahraga (E) | sangat menyenangkan (V) | olahraga biasanya V |
| 46 | senang orang intim & bersahabat (N) | menyelesaikan yang dimulai (O) | tertukar: menyelesaikan→N, intim→O |
| 49 | mengerjakan yang diharapkan (X) | mendapat perhatian (F) | tertukar: diharapkan→F, perhatian→X |
| 51 | mengerjakan tugas sempurna (V) | tidak pernah lelah (G) | tertukar: tidak lelah→V |
| 55 | banyak energi untuk olahraga (C) | merawat barang rapi (V) | tertukar: energi→V, rapi→C |
| 58 | bersikeras pada keyakinan (A) | suka bekerja keras (K) | tertukar: bersikeras→K |
| 59 | menyukai saran orang yang dikagumi (P) | bertanggung jawab atas orang lain (F) | tertukar: saran→F, tanggung jawab→P |
| 60 | ada petunjuk yang jelas (X) | menerima banyak perhatian (W) | tertukar: petunjuk→W, perhatian→X |
| 61 | bekerja sangat keras (T) | bekerja cepat (G) | tertukar: cepat→T, keras→G |
| 62 | bicara lalu didengarkan (V) | mahir menggunakan peralatan (L) | tertukar: didengarkan→L |
| 65 | pekerjaan yang berkeliling (D) | dikerjakan secara teliti (V) | tertukar: berkeliling→V, teliti→D |
| 67 | merencanakan jauh hari (E) | selalu menyenangkan (R) | tertukar: merencanakan→R |
| 71 | berusaha sangat keras (I) | cepat mengambil keputusan (G) | tertukar: keputusan→I, keras→G |
| 72 | kelompok menuruti keinginan saya (T) | biasanya tergesa-gesa (L) | tertukar: menuruti→L, tergesa→T |
| 73 | lambat mengambil keputusan (V) | sering merasa lelah (I) | tertukar: keputusan→I, lelah→V |
| 77 | banyak berfikir dan merencana (C) | meletakkan pada tempatnya (R) | tertukar: berfikir→R, tempat→C |
| 78 | tugas detil sampai tuntas (E) | tidak cepat marah (D) | tertukar: detil→D, marah→E |
| 79 | menurut pada yang dikagumi (N) | menyelesaikan yang dimulai (F) | tertukar: menurut→F, menyelesaikan→N |
| 80 | mengikuti petunjuk jelas (A) | suka bekerja keras (W) | tertukar: petunjuk→W |
| 84 | bekerja tergesa-gesa (V) | teratur berolahraga (T) | tertukar: tergesa→T, olahraga→V |
| 88 | sampai hal sekecil-kecilnya (C) | mengatur pekerjaan saya (D) | tertukar: detail→D, mengatur→C |
| 89 | meletakkan pada tempatnya (E) | selalu menyenangkan (C) | tertukar: tempat→C |
| 90 | senang diberi petunjuk (N) | harus menyelesaikan yang dimulai (W) | tertukar: petunjuk→W, menyelesaikan→N |

## Catatan lain pada dokumen sumber

1. **Dua contoh angka yang berbeda.** Tabel "jumlah x" pada dokumen (A=4, B=5,
   … L=8) cocok persis dengan tanda x pada kesembilan puluh soal — sudah
   diverifikasi oleh `npm run verify:papi`. Tetapi bagian penjelasan huruf
   memakai angka lain (W=8, D=9, T=2, …). Keduanya sama-sama berjumlah 90, jadi
   bagian penjelasan itu tampaknya contoh laporan dari kandidat yang berbeda.
   Yang dipakai aplikasi adalah teks deskripsinya, bukan angkanya.

2. **Batas kategori.** Dokumen tidak menyebut batas Rendah/Sedang/Tinggi. Batas
   **0–3 / 4–6 / 7–9** dipakai sebagai asumsi karena kedua puluh deskripsi pada
   contoh jatuh konsisten di dalamnya. Perlu dikonfirmasi psikolog; mengubahnya
   cukup lewat `papi-norms.csv`.

3. **Deskripsi yang belum lengkap.** Dokumen hanya memuat satu deskripsi per
   faktor, yaitu pada rentang skor contoh — 20 dari 60 rentang. Untuk rentang
   Rendah dan Tinggi yang kosong, halaman hasil memakai teks "arti skor
   rendah/tinggi" sebagai pengganti. Untuk rentang Sedang yang kosong, halaman
   hasil menulis apa adanya bahwa teksnya belum tersedia — dokumen tidak memuat
   "arti skor sedang", dan tafsirannya tidak dikarang sendiri.

4. **Durasi 25 menit** untuk 90 soal adalah asumsi, belum dikonfirmasi.
