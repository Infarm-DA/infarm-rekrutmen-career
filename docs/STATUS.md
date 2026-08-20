# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

---

## Sedang Dikerjakan

**Terakhir diperbarui: 20 Agustus 2026**

### Yang dikerjakan sesi ini

Melaksanakan dua pekerjaan pertama dari `docs/rencana-pengembangan.md` Bagian A —
jalur terpendek yang membuat alur rekrutmen utuh dari ujung ke ujung.

| Pekerjaan | Keadaan |
|---|---|
| **A1 — Lowongan rinci** | ✅ selesai |
| **A2 — Form screening, sisi HRD** | ✅ selesai |
| **A2 — Form screening, sisi kandidat** | ⬜ belum dimulai |
| **Penataan dokumen** | ✅ selesai — lihat `README.md` bagian "Riwayat penataan" |

**A1 — Lowongan rinci.** `positions` kini menyimpan jenjang jabatan, posisi,
tanggal buka/tutup, jumlah dicari, dan **paket tes** (tabel baru
`position_tests`). Paket itu terisi otomatis saat HRD membuat link, dan menang
atas tebakan riwayat yang sudah ada — menghapus satu langkah manual yang
berulang di tiap kandidat.

**A2 — Form screening (sisi HRD).** Halaman baru `/hrd/screening`: HRD menyusun
naskah perjanjian awal + pertanyaan screening lewat layar, tanpa terminal.
Berversi; versi yang sudah terbit **tidak bisa disunting selamanya**. Ada tombol
Pratinjau supaya HRD melihat hasil susunannya sebelum halaman kandidatnya ada.

### Commit

**Belum ada.** Seluruh pekerjaan sesi ini masih di working tree. Commit dan push
hanya dilakukan kalau diminta.

### Yang HARUS dijalankan sebelum melanjutkan

```bash
npm run db:migrate   # dua migrasi baru belum masuk database
npm run dev          # dev server dihentikan sesi ini agar prisma generate bisa jalan
```

Migrasi yang menunggu:

- `20260819000000_lowongan_rinci`
- `20260820000000_form_screening`

### Sisa yang belum selesai

Urutan yang direkomendasikan untuk sesi berikutnya:

| Urutan | Pekerjaan | Perkiraan | Menunggu HRD? |
|---|---|---|---|
| 1 | Halaman kandidat (dibuka dari tautan WhatsApp) | 1 hari | tidak |
| 2 | Tombol "buka WhatsApp" di sisi HRD | 0,5 hari | tidak |
| 3 | Penampung jawaban screening untuk ditinjau HRD | 1 hari | tidak |
| 4 | Kirim pembatalan jadwal interview | 0,5 hari | tidak |
| 5 | Sub-tab step by step di halaman lamaran | 2 hari | tidak |

Ketiga yang pertama menyelesaikan A2. Sesudahnya alur berjalan penuh dari lamaran
masuk sampai link tes. **Tidak satu pun dari ketiganya menunggu HRD** — naskah
dan pertanyaannya diisi belakangan lewat halaman yang sudah jadi.

Daftar lengkap yang belum dikerjakan ada di `TODO.md`.

### File paling relevan untuk melanjutkan

**Form screening — yang sudah ada, dipakai halaman kandidat nanti:**

| File | Isinya |
|---|---|
| `src/lib/screening.ts` | aturan penyusunan, MURNI. `ISIAN_BAKU`, `LABEL_BENTUK`, `periksaFormTerbit()` |
| `src/lib/screening-store.ts` | penyimpanan. **`formAktif()`** inilah yang dipakai halaman kandidat |
| `src/app/hrd/screening/ScreeningManager.tsx` | penyunting + komponen `Pratinjau` — **pakai ini sebagai rangka halaman kandidat** |
| `prisma/schema.prisma` | `ScreeningForm`, `ScreeningQuestion`, enum `BentukJawaban` |
| `scripts/cek-screening.ts` | 32 pemeriksaan, tanpa database |

**Yang belum ada dan perlu dibuat:**

- tabel `screening_submissions` (jawaban kandidat + jejak persetujuan)
- token tautan screening — **jangan** pakai `candidate-token.ts` apa adanya;
  itu untuk sesi tes, dan tautan screening dikirim lewat saluran yang berbeda
- halaman `/s/[token]` (atau serupa) di luar `middleware.ts`, seperti `/t/**`

**Lowongan rinci — sudah selesai, sentuh hanya kalau perlu:**

| File | Isinya |
|---|---|
| `src/lib/lowongan.ts` | aturan tanggal & paket, MURNI |
| `src/lib/posisi.ts` | `simpanPaketLowongan()`, `paketLowongan()`, `daftarPaketPosisi()` |
| `src/app/hrd/lowongan/LowonganManager.tsx` | tabel + `EditorRincian` |
| `scripts/cek-lowongan.ts` | 36 pemeriksaan, tanpa database |

### Keadaan pemeriksaan pada akhir sesi

```
typecheck              bersih
next build             sukses
cek:lowongan           36 lolos, 0 gagal
cek:screening          32 lolos, 0 gagal
cek:tahap              41 lolos, 0 gagal
verify:kraepelin       31 lolos, 0 gagal
verify:kraepelin-grid  116 lolos, 0 gagal
verify:disc/belbin/papi  semua lolos
```

### Yang perlu diingat

- **Vercel masih ketinggalan** dari database. Kode yang terbit di sana belum
  memuat perpindahan otomatis Kraepelin maupun apa pun dari sesi ini.
- **`public/CFIT/`** berisi ±50 gambar soal yang belum masuk git, dan **kunci
  jawabannya ada di nama berkasnya** (`14 B E.jpg`). Apa pun di `public/` terbit
  ke internet dan bisa dibuka tanpa login. Lihat `TODO.md`.
