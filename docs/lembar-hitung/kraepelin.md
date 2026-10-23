# Lembar hitung — Kraepelin (bentuk kotak, rumus v3)

Sumber: aturan di CLAUDE.md ("Kraepelin ada DUA bentuk" → bentuk KOTAK, v3),
`prisma/data/kraepelin-norma.csv`, `prisma/data/kraepelin-interpretasi.json`.
Dikerjakan di `dev:staging` 22 Okt 2026 dengan tempo sungguhan (8 menit) —
hasil aplikasi **sama** dengan lembar ini.
Diulang 23 Okt 2026 sesudah tafsir berversi, lewat jalur kandidat
(`uji/psikotes/03-lembar-hitung.spec.ts`) — angka dan kalimat tafsir **sama**.

Kotak angkanya diacak per kandidat, jadi isi kotaknya tidak bisa dicantumkan
untuk semua orang. Lembar ini memakai pola jawaban yang bisa dihitung **tanpa**
melihat kotaknya: benar/salah ditentukan dari nomor soal.

## 1. Jawaban

Soal dikerjakan berurutan sampai soal ke-**124**, merata sepanjang 470 detik,
lalu ditunggu sampai waktu habis (480 detik).

- Soal ke-4, 8, 12, …, 124 → tombol **PINDAH** (31 kali). Soal itu hangus jadi
  penanda, tidak dihitung benar maupun salah.
- Soal kelipatan 9 yang bukan penanda → dijawab **salah** (kunci + 1).
- Soal lain → dijawab **benar** (angka satuan dari jumlah dua angka bergaris bawah).

## 2. Hitungan

| Langkah | Angka | Cara |
|---|---|---|
| Soal dicapai | 124 | soal terakhir yang dikerjakan |
| − PINDAH | 31 | 4, 8, …, 124 |
| = Terjawab | 93 | 124 − 31 |
| Salah | 10 | kelipatan 9 sampai 124 ada 13 (9…117); yang juga kelipatan 4 (36, 72, 108) jadi penanda → 13 − 3 |
| Benar | 83 | 93 − 10 |
| Soal 125–130 | tidak dihitung | tidak pernah dicapai |

Pembanding PINDAH (v3): waktunya habis → lamanya pengerjaan = 480 detik →
`ceil(480 ÷ 15) − 1 = 31`. Ditekan 31 kali → kekurangan 0, kelebihan 0.

```
benar_dinilai = maks(0, 83 − 0)  = 83
salah_dinilai = 10 + 0 + 0        = 10
```

## 3. Norma (`kraepelin-norma.csv`)

| Skala | Nilai | Baris | Skor |
|---|---|---|---|
| Kecepatan | 83 benar | `KECEPATAN,75,89,4` | **4** |
| Ketelitian | 10 salah | `KETELITIAN,9,10,2` | **2** |

## 4. Interpretasi (`kraepelin-interpretasi.json`, ketelitian 2 × kecepatan 4)

**Kecepatan Rata-rata, Ceroboh — Tempo Standar, Rawan Salah**

- Profil umum: "Kandidat memperoleh skor Ketelitian 2 — Ceroboh (9–10
  kesalahan) — dan skor Kecepatan 4 — Kecepatan Rata-rata (75–89 soal benar). …"
- Pola kerja, Implikasi, Rekomendasi: isi berkas apa adanya ("Perlu
  dipertimbangkan hati-hati. …").
