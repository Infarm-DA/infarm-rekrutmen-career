# Lembar hitung — CFIT

Sumber: `prisma/data/cfit-kunci.csv` (kunci 50 soal; bagian 2 berkunci ganda),
`cfit-bagian.csv`, `cfit-norma.csv` (jumlah benar → IQ), `cfit-kategori.json`.
Dikerjakan di `dev:staging` 22 Okt 2026 — hasil aplikasi **sama** dengan lembar ini.
Diulang 23 Okt 2026 sesudah tafsir berversi, lewat jalur kandidat
(`uji/psikotes/03-lembar-hitung.spec.ts`) — angka dan kalimat tafsir **sama**.

## 1. Jawaban

- Soal bernomor **ganjil**: dijawab dengan kuncinya. Di bagian 2 (soal 14–27)
  kedua huruf kuncinya dipilih.
- **Kecuali soal 15** (bagian 2): hanya **satu** huruf kunci yang dipilih.
- Soal bernomor **genap**: dijawab dengan huruf yang bukan kunci (bagian 2: dua
  huruf bukan kunci).

## 2. Jumlah benar

Benar hanya kalau **semua** huruf kuncinya dipilih (aturan HRD 2 Sep 2026);
satu huruf dari dua = salah. Tidak ada denda, tidak ada bobot per bagian.

| Bagian | Soal | Ganjil | Benar | Catatan |
|---|---|---|---|---|
| 1 Seri gambar | 1–13 | 7 | 7 | |
| 2 Klasifikasi | 14–27 | 7 | 6 | soal 15 baru satu huruf → salah |
| 3 Matriks | 28–40 | 6 | 6 | |
| 4 Kondisi | 41–50 | 5 | 5 | |
| **Jumlah** | | | **24** | |

## 3. Norma

`cfit-norma.csv` baris `24,24,106,TEPAT` → **IQ 106**.

## 4. Kategori (`cfit-kategori.json`)

Kategori pertama yang batas bawahnya terlampaui: 106 ≥ 90 → **Average /
Rata-Rata** (90–109). Skor ditulis bersama ambangnya: **106/90**.
Interpretasi: "Kemampuan berpikir setara dengan kebanyakan orang. …" (isi
berkas apa adanya).

Peringatan yang ikut tampil di layar HRD: "1 soal berkunci ganda dijawab dengan
huruf yang kurang dari yang diminta, jadi dihitung SALAH …" — itu soal 15.

IQ CFIT satu-satunya angka di aplikasi yang memang boleh dibandingkan antar
kandidat.
