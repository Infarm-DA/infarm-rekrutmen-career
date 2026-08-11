# PAPI Kostick — catatan bank soal & norma

## Kunci faktor

Kolom `faktor` di `papi-items.csv` memakai **kunci koreksi dari HRD (7 Agustus 2026)**,
menggantikan huruf pada dokumen pertama yang ternyata banyak tertukar antara
pernyataan A dan B.

Struktur datanya diperiksa otomatis setiap kali `npm run import:papi` dan
`npm run verify:papi` dijalankan:

- 90 soal, 180 pernyataan, tidak ada yang kosong;
- kedua puluh faktor muncul **tepat 9 kali**, jadi skor maksimal tiap faktor
  sama (9) dan jumlah seluruh faktor selalu 90;
- kedua pernyataan dalam satu soal tidak pernah berfaktor sama.

Import akan **ditolak** kalau salah satu syarat itu tidak terpenuhi.

## Tabel "jumlah x" pada dokumen awal sudah tidak berlaku

Dokumen pertama memuat contoh: 90 tanda x beserta tabel jumlah per huruf.
Tanda x-nya sama pada kedua dokumen, tetapi karena kunci faktornya berubah,
jumlah hurufnya ikut berubah untuk **16 dari 20 huruf**:

| Huruf | Tabel dokumen lama | Kunci yang berlaku |
|---|---|---|
| A | 4 | 4 |
| B | 5 | 5 |
| C | 2 | 2 |
| D | 6 | 6 |
| E | 4 | **5** |
| F | 4 | **6** |
| G | 4 | **5** |
| I | 5 | **4** |
| K | 3 | **2** |
| L | 8 | **6** |
| N | 6 | **4** |
| O | 4 | **5** |
| P | 2 | **6** |
| R | 5 | **4** |
| S | 3 | **2** |
| T | 6 | **5** |
| V | 2 | **6** |
| W | 5 | **6** |
| X | 6 | **3** |
| Z | 6 | **4** |

Keduanya sama-sama berjumlah 90. Kolom kanan itulah yang dihasilkan aplikasi
sekarang, dan yang diuji `npm run verify:papi`.

**Perlu dikonfirmasi:** kalau HRD masih menyimpan lembar hitung manual untuk pola
x tersebut, angkanya seharusnya sama dengan kolom kanan. Kalau ternyata sama
dengan kolom kiri, berarti kunci faktornya yang perlu ditinjau lagi — bukan
programnya.

## Tiga soal yang mungkin masih perlu dilihat sekali lagi

Bukan temuan mesin, hanya pembacaan isi pernyataannya. Silakan diabaikan kalau
memang sudah sesuai lembar kunci:

| Soal | A | B |
|---|---|---|
| 24 | "lebih suka diam" (X) | "beberapa pekerjaan bersamaan" (N) |
| 70 | "sesuai peraturan yang ada" (P) | "mengambil keputusan untuk kelompok" (W) |
| 85 | "cepat merasa lelah" (S) | "tidak suka bertemu orang" (V) |

## Yang masih menunggu keputusan

1. ~~**Batas kategori.**~~ **Sudah diputuskan 11 Agustus 2026.** Dokumen sumber
   tidak menyebut batas Rendah/Sedang/Tinggi, dan HRD menegaskan memang tidak ada
   dokumen resminya. Batas **0–3 / 4–6 / 7–9** tetap dipakai sebagai keputusan
   internal Infarm — dipilih karena kedua puluh deskripsi pada contoh jatuh
   konsisten di dalamnya. Bukan standar baku PAPI; ingat itu kalau hasilnya
   dibandingkan dengan lembar pihak lain. Mengubahnya cukup lewat
   `papi-norms.csv`.

2. **Deskripsi hasil.** Dokumen memuat satu deskripsi per faktor — 20 dari 60
   rentang. Untuk rentang Rendah dan Tinggi yang kosong, halaman hasil memakai
   teks "arti skor rendah/tinggi" sebagai pengganti. Untuk rentang Sedang yang
   kosong, halaman hasil menulis apa adanya bahwa teksnya belum tersedia —
   dokumen tidak memuat "arti skor sedang" dan tafsirannya tidak dikarang.

3. **Durasi 25 menit** untuk 90 soal adalah asumsi, belum dikonfirmasi.
