# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

---

## Sedang Dikerjakan

**Terakhir diperbarui: 20 Agustus 2026**

### Yang dikerjakan sesi ini

Menyambung rantai yang patah di tengah alur rekrutmen: antara "lolos screening
CV" dan "kirim link tes" belum ada jalan bagi kandidat mengisi perjanjian awal +
pertanyaan screening. Sisi HRD-nya sudah jadi sebelumnya; sesi ini sisi
kandidatnya **dan** tombol pengirimnya.

| Pekerjaan | Keadaan |
|---|---|
| **A2 — Form screening, sisi kandidat** | ✅ selesai |
| **A2 — Tombol "buka WhatsApp" di sisi HRD** | ✅ selesai |
| **A2 — Penampung jawaban untuk ditinjau HRD** | ⬜ belum dimulai |
| **A6f — Tiga tahap baru di `tahap.ts`** | ⬜ belum dimulai |

**Halaman kandidat `/s/[token]`** — di luar `middleware.ts` seperti `/t/**`.
Naskah perjanjian, empat isian baku, pertanyaan screening, satu tombol setuju,
dan satu tautan teks "tidak bersedia" yang minta konfirmasi dulu. Tabel baru
`screening_submissions`. Tokennya berkunci sendiri, terpisah dari token sesi tes.

**Tombol "Kirim form screening"** di kartu lamaran: menerbitkan tautan, menyusun
naskah pesannya, lalu membuka WhatsApp milik HRD. Nomor yang bentuknya meragukan
**tidak ditebak** — tautannya tetap terbit dan bisa disalin. Keadaan tautan
terakhir tampil di kartu sebagai kolom **Screening WA**.

### Commit

| Commit | Isinya |
|---|---|
| `c6dd3e7` | A1 lowongan rinci + A2 sisi HRD (sesi sebelumnya) |
| `e56254a` | dua belas berkas duplikat di `src/` — lihat catatan di bawah |
| `94f1863` | halaman kandidat `/s/[token]` + tabel `screening_submissions` |
| belum | **tombol "buka WhatsApp"** — masih di working tree |

### Yang HARUS dijalankan sebelum melanjutkan

```bash
npx prisma migrate deploy   # TIGA migrasi belum masuk database
```

Migrasi yang menunggu:

- `20260819000000_lowongan_rinci`
- `20260820000000_form_screening`
- `20260820120000_jawaban_screening` ← baru sesi ini

Selama migrasi belum dijalankan, halaman `/s/[token]` dan tombol "Kirim form
screening" **pasti gagal** — tabelnya belum ada. Typecheck dan build tidak
menangkap ini karena keduanya tidak menyentuh database.

Catatan: `npm run build` menjalankan `prisma generate` lebih dulu, dan itu
**gagal selama `npm run dev` menyala** (berkas engine-nya terkunci Windows).
Hentikan dev server dulu, atau jalankan `npx next build` saja kalau client-nya
sudah ter-generate.

### Sisa yang belum selesai

Urutan yang direkomendasikan untuk sesi berikutnya:

| Urutan | Pekerjaan | Perkiraan | Menunggu HRD? |
|---|---|---|---|
| 1 | Penampung jawaban screening + tiga tahap baru di `tahap.ts` | 1 hari | tidak |
| 2 | Kirim pembatalan jadwal interview | 0,5 hari | tidak |
| 3 | Sub-tab step by step di halaman lamaran | 2 hari | tidak |
| 4 | Kirim tautan screening lewat email (butuh `JenisSurat` baru) | 0,5 hari | tidak |

Nomor 1 menuntaskan A2. Jawabannya **sudah tersimpan** sejak sesi ini — yang
belum ada hanya layar yang menampilkannya, dan itu sekarang jadi lubang paling
terasa: HRD bisa mengirim tautan dan melihat "setuju" di kartu, tapi belum bisa
membaca isi jawabannya.

Daftar lengkap yang belum dikerjakan ada di `TODO.md`.

### File paling relevan untuk melanjutkan

| File | Isinya |
|---|---|
| `src/lib/screening.ts` | aturan, MURNI. `periksaIsianKandidat()`, `keadaanScreening()` |
| `src/lib/screening-store.ts` | naskahnya: draf, terbit, versi |
| `src/lib/screening-link.ts` | tautannya: `terbitkanTautan()`, `bukaTautan()`, `simpanPersetujuan()` |
| `src/lib/screening-token.ts` | kunci turunan + `sidikNaskah()` |
| `src/lib/whatsapp.ts` | `bacaNomor()`, `naskahScreeningWa()`, `tautanWa()` — MURNI |
| `src/app/s/[token]/` | halaman kandidat |
| `src/app/hrd/lamaran/LamaranList.tsx` | komponen `PanelWa` + kolom Screening WA |
| `scripts/cek-screening.ts` · `scripts/cek-whatsapp.ts` | 102 + 43 pemeriksaan |

**Untuk penampung jawaban (pekerjaan berikutnya):**

- Datanya sudah lengkap di `screening_submissions`: `namaDiisi`, `emailDiisi`,
  `jabatanDiisi`, `posisiDiisi`, `jawaban` (JSONB `[{questionId, nilai}]`),
  `agreedAt`, `alasanTolak`, `naskahHash`, `agreedIp`.
- Label pertanyaannya dibaca ulang lewat `formId` — form terbit beku, jadi
  labelnya tidak akan berbeda dari yang dibaca kandidat.
- Yang perlu diputuskan: apakah pilihan kandidat yang **berbeda** dari lowongan
  yang terbaca sistem ("melamar sebagai X, memilih Y") ditandai di layar. Datanya
  ada — `positionId` versus `posisiDiisi`.
- Tiga tahap baru di `tahap.ts` sebaiknya sekalian, karena `tahapRekrutmen()`
  sekarang berangkat dari `BELUM_MULAI` yang artinya "link tes sudah dibuat".

### Keadaan pemeriksaan pada akhir sesi

```
typecheck              bersih
next build             sukses
cek:screening          102 lolos, 0 gagal   (naik dari 32)
cek:whatsapp            43 lolos, 0 gagal   (baru)
cek:lowongan            36 lolos, 0 gagal
cek:tahap               41 lolos, 0 gagal
```

`verify:*` tidak dijalankan sesi ini — tidak ada yang menyentuh
`src/lib/scoring/` maupun `prisma/data/`.

### Yang perlu diingat

- **Belum diuji terhadap database.** Yang dijalankan baru typecheck, build, dan
  pemeriksa murni. Alur sungguhan — terbitkan tautan, buka WhatsApp, isi, kirim,
  buka ulang — belum pernah dicoba karena migrasinya belum masuk. Daftar ujinya
  bagian **K** di `uji-manual.md`.
- **Vercel masih ketinggalan** dari database.
- **`public/CFIT/`** berisi ±50 gambar soal yang **sudah masuk git** di commit
  `c6dd3e7`, dan kunci jawabannya ada di nama berkasnya (`14 B E.jpg`).
  Memindahkannya sekarang tidak menghapusnya dari riwayat git.
- **Dua belas berkas duplikat di `src/` sudah masuk git** di commit `e56254a`.
  Isinya identik dengan yang di root. Tiga hal yang perlu diketahui:
  - **`src/.env.example` sekarang ada di riwayat git**, dan berkas itu memuat
    password bawaan hasil seed. Menghapusnya sekarang tidak menghapusnya dari
    riwayat.
  - **`src/.gitignore`** berlaku untuk seluruh isi `src/`. Kebetulan tidak ada
    kode yang jadi terabaikan olehnya (yang kena hanya `src/.env`,
    `src/next-env.d.ts`, `src/tsconfig.tsbuildinfo`), tapi pola apa pun yang
    ditambahkan ke berkas itu nanti akan menyembunyikan kode dari git **tanpa
    peringatan**.
  - Ada juga **`src/.env`** (bukan hanya contohnya). Tidak ikut tercommit karena
    terabaikan, tapi berarti ada salinan kedua kredensial database di disk.
  - `src/CLAUDE.md` ikut diperbarui setiap kali `CLAUDE.md` diperbarui, supaya
    keduanya tidak menyimpang selama duplikatnya masih ada.
