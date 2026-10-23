# Lembar hitung — Belbin Team Roles

Sumber: `prisma/data/belbin-items.csv` (peran tiap pernyataan) dan
`prisma/data/belbin-roles.txt` (kelebihan & kekurangan tiap peran). Belbin
**tanpa norma** — skor dibaca di dalam diri satu orang (ipsatif).
Dikerjakan di `dev:staging` 22 Okt 2026 — hasil aplikasi **sama** dengan lembar ini.
Diulang 23 Okt 2026 sesudah tafsir berversi, lewat jalur kandidat
(`uji/psikotes/03-lembar-hitung.spec.ts`) — angka dan kalimat tafsir **sama**.

## 1. Jawaban

Di **setiap** soal 1–7, 10 poin dibagi: **A = 4, B = 3, C = 2, D = 1**,
pernyataan lain 0.

## 2. Peran tiap pernyataan A–D

| Soal | A (4) | B (3) | C (2) | D (1) |
|---|---|---|---|---|
| 1 | RI | TW | IM | CF |
| 2 | IM | ME | TW | PL |
| 3 | PL | CF | CO | RI |
| 4 | TW | CO | SH | IM |
| 5 | ME | SP | PL | CF |
| 6 | SP | IM | RI | ME |
| 7 | SH | TW | SP | CO |

## 3. Total & peringkat

Total satu peran = jumlah poin pernyataan yang perannya itu. Total semua = 70.

| Peringkat | Peran | Perhitungan | Total |
|---|---|---|---|
| 1 | TW Team Worker | 3 + 2 + 4 + 3 | 12 |
| 2 | IM Implementor | 2 + 4 + 1 + 3 | 10 |
| 3 | SP Specialist | 3 + 4 + 2 | 9 |
| 4 | ME Monitor Evaluator | 3 + 4 + 1 | 8 |
| 5 | PL Plant | 1 + 4 + 2 | 7 |
| 6 | RI Resource Investigator | 4 + 1 + 2 | 7 |
| 7 | CO Co-ordinator | 2 + 3 + 1 | 6 |
| 8 | SH Shaper | 2 + 4 | 6 |
| 9 | CF Completer Finisher | 1 + 3 + 1 | 5 |

Skor sama (PL/RI 7, CO/SH 6) diurutkan memakai urutan baku peran aplikasi;
seri di batas tiga besar akan diberi peringatan (di contoh ini tidak).

## 4. Tafsir

Tiga peran teratas ditampilkan beserta isi `belbin-roles.txt`:

- **Team Worker** — kelebihan: Kooperatif dan sederhana · Cepat mengerti dan
  diplomatis · Fleksibel dan mampu mendengar · Menghindari konflik dan
  menenangkan tim. Kekurangan: Mudah terpengaruh · Kurang tegas dalam mengambil
  tindakan ketika diperlukan.
- **Implementor** — kelebihan: Disiplin dan dapat diandalkan · Konservatif dan
  efisien · Mampu mengubah ide menjadi tindakan. Kekurangan: Cenderung
  berpikiran tertutup · Kurang fleksibel · Lambat merespons kesempatan atau
  kemungkinan baru.
- **Specialist** — kelebihan: Berpikiran tunggal dan fokus · Mampu memotivasi
  diri sendiri · Berdedikasi · Memberikan pengetahuan dan keahlian yang jarang
  diketahui. Kekurangan: Cenderung single-minded · Kurang tertarik dengan bidang
  orang lain.
