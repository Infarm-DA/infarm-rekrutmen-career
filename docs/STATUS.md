# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

---

## Sedang Dikerjakan

**Terakhir diperbarui: 20 Agustus 2026**

### Yang dikerjakan sesi ini

Menyambung rantai yang patah di tengah alur rekrutmen: antara "lolos screening
CV" dan "kirim link tes" belum ada jalan bagi kandidat mengisi perjanjian awal +
pertanyaan screening. Sisi HRD-nya sudah jadi sebelumnya; yang dibangun sekarang
sisi kandidatnya.

| Pekerjaan | Keadaan |
|---|---|
| **A2 — Form screening, sisi kandidat** | ✅ selesai |
| **A2 — Tombol "buka WhatsApp" di sisi HRD** | ⬜ belum dimulai |
| **A2 — Penampung jawaban untuk ditinjau HRD** | ⬜ belum dimulai |

**Halaman kandidat `/s/[token]`** — di luar `middleware.ts` seperti `/t/**`.
Naskah perjanjian, empat isian baku, pertanyaan screening, satu tombol setuju,
dan satu tautan teks "tidak bersedia" yang minta konfirmasi dulu. Tabel baru
`screening_submissions` menyimpan tautan beserta jawaban dan jejak
persetujuannya. Tokennya berkunci sendiri, terpisah dari token sesi tes.

Endpoint penerbit tautan (`POST /api/hrd/screening/tautan`) sudah ada dan sudah
dipakai bisa dari terminal, **tapi belum ada tombolnya di layar HRD** — itu
pekerjaan berikutnya.

### Commit

**Belum ada.** Seluruh pekerjaan sesi ini masih di working tree.

Pekerjaan sesi sebelumnya (A1 lowongan rinci + A2 sisi HRD) **sudah dicommit**
di `c6dd3e7`; catatan "belum ada commit" pada versi lama berkas ini keliru.

### Yang HARUS dijalankan sebelum melanjutkan

```bash
npx prisma migrate deploy   # TIGA migrasi belum masuk database
npm run dev                 # dev server dihentikan sesi ini agar prisma generate bisa jalan
```

Migrasi yang menunggu:

- `20260819000000_lowongan_rinci`
- `20260820000000_form_screening`
- `20260820120000_jawaban_screening` ← baru sesi ini

Selama migrasi belum dijalankan, halaman `/s/[token]` **pasti gagal** — tabelnya
belum ada. Typecheck dan build tidak menangkap ini karena keduanya tidak
menyentuh database.

### Sisa yang belum selesai

Urutan yang direkomendasikan untuk sesi berikutnya:

| Urutan | Pekerjaan | Perkiraan | Menunggu HRD? |
|---|---|---|---|
| 1 | Tombol "buka WhatsApp" di sisi HRD | 0,5 hari | tidak |
| 2 | Penampung jawaban screening + tiga tahap baru di `tahap.ts` | 1 hari | tidak |
| 3 | Kirim pembatalan jadwal interview | 0,5 hari | tidak |
| 4 | Sub-tab step by step di halaman lamaran | 2 hari | tidak |

Dua yang pertama menuntaskan A2. Sesudahnya alur berjalan penuh dari lamaran
masuk sampai link tes.

Daftar lengkap yang belum dikerjakan ada di `TODO.md`.

### File paling relevan untuk melanjutkan

**Tautan screening — yang sudah ada:**

| File | Isinya |
|---|---|
| `src/lib/screening.ts` | aturan, MURNI. `ISIAN_BAKU`, `periksaFormTerbit()`, **`periksaIsianKandidat()`** |
| `src/lib/screening-store.ts` | naskahnya: draf, terbit, versi |
| `src/lib/screening-link.ts` | tautannya: **`terbitkanTautan()`**, `bukaTautan()`, `simpanPersetujuan()`, `pilihanLowongan()` |
| `src/lib/screening-token.ts` | kunci turunan + `sidikNaskah()` |
| `src/app/s/[token]/` | halaman kandidat + `FormScreeningKandidat.tsx` |
| `src/app/api/screening/[token]/route.ts` | satu-satunya jalan mengubah keadaan tautan |
| `src/app/api/hrd/screening/tautan/route.ts` | penerbit tautan — **dipakai tombol WhatsApp nanti** |
| `scripts/cek-screening.ts` | 81 pemeriksaan, tanpa database |

**Untuk tombol WhatsApp (pekerjaan berikutnya):**

- Panggil `POST /api/hrd/screening/tautan` dengan `applicationId`; balasannya
  memuat `link`, `telepon`, dan `expiresAt`. **Tautannya hanya muncul sekali.**
- Nomor perlu dirapikan ke format internasional untuk `wa.me`. Nomor yang
  bentuknya meragukan **jangan ditebak** — tombolnya dimatikan dan HRD diminta
  memeriksa, karena menebak berarti sesekali mengirim data kandidat ke orang
  asing.
- Cadangan kalau nomornya tidak ada: kirim tautan yang sama lewat email. Tidak
  ada nomor telepon **bukan penghalang**.

### Keadaan pemeriksaan pada akhir sesi

```
typecheck              bersih
next build             sukses
cek:screening          81 lolos, 0 gagal   (naik dari 32)
cek:lowongan           36 lolos, 0 gagal
cek:tahap              41 lolos, 0 gagal
```

`verify:*` (disc/belbin/papi/kraepelin) tidak dijalankan sesi ini — tidak ada
yang menyentuh `src/lib/scoring/` maupun `prisma/data/`.

### Yang perlu diingat

- **Belum diuji terhadap database.** Yang dijalankan baru typecheck, build, dan
  pemeriksa murni. Alur sungguhan — terbitkan tautan, buka, kirim, buka ulang —
  belum pernah dicoba karena migrasinya belum masuk.
- **Vercel masih ketinggalan** dari database.
- **`public/CFIT/`** berisi ±50 gambar soal yang **sudah masuk git** di commit
  `c6dd3e7`, dan kunci jawabannya ada di nama berkasnya (`14 B E.jpg`). Apa pun
  di `public/` terbit ke internet tanpa login. Memindahkannya sekarang tidak
  menghapusnya dari riwayat git.
- **Dua belas berkas duplikat di `src/`** (`src/CLAUDE.md`, `src/package.json`,
  `src/.env.example`, dst.) — untracked, isinya identik dengan yang di root,
  kelihatan seperti hasil salin yang tidak sengaja. Belum diputuskan mau dihapus
  atau tidak.
