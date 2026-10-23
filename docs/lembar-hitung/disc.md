# Lembar hitung — DISC

Sumber: `prisma/data/disc-items.csv` (kolom `dimensi_p` untuk **Paling**,
`dimensi_k` untuk **Kurang**; `*` = tidak dihitung), `disc-norms-conversion.csv`
(tally → skor standar Graph I & II), `disc-norms-line3.csv` (selisih → Line 3),
`disc-profile-rules.json` (40 rumus), `disc-profiles.txt` (40 profil).
Dikerjakan di `dev:staging` 22 Okt 2026 — hasil aplikasi **sama** dengan lembar ini.
Diulang 23 Okt 2026 sesudah tafsir berversi, lewat jalur kandidat
(`uji/psikotes/03-lembar-hitung.spec.ts`) — angka dan kalimat tafsir **sama**.

## 1. Jawaban

Di **setiap** blok 1–24: **Paling = A**, **Kurang = D**.

## 2. Tally

| Blok | Paling (A) | Kurang (D) |
|---|---|---|
| 1 | S | C |
| 2 | C | S |
| 3 | I | * |
| 4 | C | D |
| 5 | I | C |
| 6 | C | S |
| 7 | S | D |
| 8 | I | D |
| 9 | D | S |
| 10 | * | * |
| 11 | S | C |
| 12 | * | D |
| 13 | D | C |
| 14 | C | D |
| 15 | S | D |
| 16 | * | S |
| 17 | * | * |
| 18 | D | * |
| 19 | D | C |
| 20 | D | * |
| 21 | S | C |
| 22 | S | C |
| 23 | * | C |
| 24 | * | * |

| | D | I | S | C | bintang |
|---|---|---|---|---|---|
| Tally Paling (Graph I) | 5 | 3 | 6 | 4 | 6 |
| Tally Kurang (Graph II) | 6 | 0 | 4 | 8 | 6 |
| Selisih P − K (Line 3) | −1 | 3 | 2 | −4 | |

## 3. Skor standar

Graph I: kolom `graph1_*` pada baris `raw_tally` = tally Paling. Graph II: kolom
`graph2_*` pada baris tally Kurang. Line 3: kolom dimensi pada baris `selisih`.

| | D | I | S | C | Baris yang dipakai |
|---|---|---|---|---|---|
| Line 1 — Mask Public Self | −1,3 | −1,3 | 1 | 0,5 | conversion tally 5 / 3 / 6 / 4 |
| Line 2 — Core Private Self | 0 | 7 | 2,5 | −1,3 | conversion tally 6 / 0 / 4 / 8 |
| Line 3 — Mirror Perceived Self | −0,25 | 3 | 2 | −0,5 | line3 selisih −1 / 3 / 2 / −4 |

## 4. Profil

Tanda tiap dimensi: "> 0" atau "≤ 0" (0 dihitung ≤ 0). Rumus dicek berurutan
1..40; yang pertama cocok = No Profil.

| Line | Tanda D I S C | Rumus yang cocok | Profil |
|---|---|---|---|
| 1 | − − + + | 17 (`S ≥ C`: 1 ≥ 0,5) — pasangannya 16 butuh `C ≥ S` | **17 · S-C · PEACEMAKER, RESPECTFULL & ACCURATE** |
| 2 | − + + − | 25 (`I ≥ S`: 7 ≥ 2,5) | **25 · I-S · ADVISOR** |
| 3 | − + + − | 25 (`I ≥ S`: 3 ≥ 2) | **25 · I-S · ADVISOR** |

Kalimat yang tampil = isi `disc-profiles.txt` untuk nomor itu (DETAILS,
PROFESI YANG SESUAI, DESKRIPSI KEPRIBADIAN). Deskripsi kepribadian diambil dari
Line 3 — profil 25: "Seorang yang mengesankan orang lain melalui kehangatan,
simpati dan pengertiannya. …"

## 5. Contoh kedua — Line tanpa profil

Kandidat uji B (pola acak, tersimpan di laporan audit) mendapat Line 2 =
D 0,5 · I 0,5 · S 1,5 · C 2,5 → **+ + + +**. Tidak satu pun dari 40 rumus punya
pola itu, jadi Line 2 tanpa profil. Layar HRD: peringatan "Tidak ada kolom rumus
yang bernilai 1 untuk line K … perlu penilaian psikolog". `/u`: "Tidak ada rumus
yang cocok —". Lihat bagian 4 audit.
