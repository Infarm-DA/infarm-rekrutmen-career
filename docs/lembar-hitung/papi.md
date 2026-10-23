# Lembar hitung — PAPI Kostick

Contoh yang bisa diulang dengan tangan. Sumber: `prisma/data/papi-items.csv`
(soal & faktor tiap pernyataan) dan `prisma/data/papi-norms.csv` (rentang +
butir tafsir, salinan lembar HRD "Norma PAPI.xlsx" Value 1–4).
Dikerjakan di `dev:staging` 22 Okt 2026 — hasil aplikasi **sama** dengan lembar ini.
Diulang 23 Okt 2026 sesudah tafsir berversi, lewat jalur kandidat
(`uji/psikotes/03-lembar-hitung.spec.ts`) — angka dan kalimat tafsir **sama**.

## 1. Jawaban

Di **setiap** nomor 1–90 kandidat memilih pernyataan **A**.

## 2. Skor mentah

Skor satu faktor = berapa kali pernyataan yang dipilih bertanda faktor itu
(kolom `faktor` di `papi-items.csv`, baris `option_key = A`). Setiap faktor
muncul tepat 9 kali di 180 pernyataan, jadi skor 0–9 dan jumlahnya selalu 90.

Contoh nomor 1: A = "Saya seorang pekerja keras" → faktor **G** (+1).

| Faktor | A | N | G | C | D | R | T | V | W | F | L | P | I | S | B | O | X | E | K | Z |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Skor | 1 | 0 | 9 | 1 | 2 | 3 | 7 | 4 | 8 | 8 | 7 | 3 | 7 | 5 | 4 | 5 | 3 | 0 | 7 | 6 |

Jumlah = 90 ✔.

## 3. Rentang norma & tafsir

Untuk tiap faktor, cari baris `papi-norms.csv` dengan `faktor` sama dan
`skor_min ≤ skor ≤ skor_max`. Butir tafsirnya = isi kolom `deskripsi`, dipisah
` | `. PAPI **tidak** memakai kategori tinggi/sedang/rendah.

| Faktor | Skor | Rentang | Butir di lembar HRD (v4, berkas) | Butir di produksi sekarang (v3) |
|---|---|---|---|---|
| A | 1 | 0–4 | 4 | 1 |
| N | 0 | 0–2 | 4 | 1 |
| G | 9 | 8–9 | 1 | 1 |
| C | 1 | 0–2 | 1 | 1 |
| D | 2 | 2–3 | 1 | 1 |
| R | 3 | 0–3 | 2 | 1 |
| T | 7 | 7–9 | 2 | 1 |
| V | 4 | 3–6 | 1 | 1 |
| W | 8 | 8–9 | 3 | 1 |
| F | 8 | 8–9 | 2 | 1 |
| L | 7 | 6–7 | 1 | 1 |
| P | 3 | 2–3 | 2 | 1 |
| I | 7 | 6–7 | 2 | 1 |
| S | 5 | 5–9 | 3 | 1 |
| B | 4 | 3–5 | 1 | 1 |
| O | 5 | 3–5 | 2 | 1 |
| X | 3 | 2–3 | 1 | 1 |
| E | 0 | 0–1 | 2 | 1 |
| K | 7 | 6–7 | 1 | 1 |
| Z | 6 | 6–7 | 1 | 1 |

Contoh lengkap, faktor **A** skor 1 → baris `A,0,4`:

1. Tidak kompetitif, mapan, puas. Tidak terdorong untuk menghasilkan prestasi
2. Tidak berusaha untuk mencapai sukses, membutuhkan dorongan dari luar diri
3. Tidak berinisiatif, tidak memanfaatkan kemampuan diri secara optimal
4. Ragu akan tujuan diri, misalnya sebagai akibat promosi / perubahan struktur jabatan.

Di produksi (norma v3) hanya butir 1 yang tampil — itulah temuan 2 audit.

Contoh faktor **W** skor 8 → baris `W,8,9`: "Patuh pada kebijaksanaan, peraturan
dan struktur organisasi." · "Ingin segala sesuatunya diuraikan secara rinci" ·
"Kurang memiliki inisiatif, tidak fleksibel, terlalu tergantung pada
organisasi, berharap "disuapi"".

## 4. Yang tampil di layar

Halaman hasil HRD, Tinjau hasil, dan `/u`: tabel/radar 20 faktor + "Deskripsi
hasil" per faktor berisi butir di atas, dan baris "Dihitung dengan norma
Kategori PAPI Kostick versi 4 (…)". Skor PAPI ipsatif — dibaca di dalam diri
satu orang, tidak dibandingkan antar kandidat.
