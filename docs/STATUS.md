# STATUS — potret pekerjaan

Berkas ini menjawab satu pertanyaan: **kalau saya melanjutkan besok, mulai dari
mana?** Isinya selalu ditimpa, bukan ditumpuk — riwayatnya ada di `CHANGELOG.md`.

---

## Sedang Dikerjakan

**Terakhir diperbarui: 20 Agustus 2026**

### Yang dikerjakan sesi ini

**A2 dan A3 selesai.** Alur rekrutmen utuh dari lamaran masuk sampai link tes,
dan halaman lamaran sekarang mengikuti urutan prosesnya.

| Pekerjaan | Keadaan |
|---|---|
| **A2 — Form screening, sisi kandidat** | ✅ selesai |
| **A2 — Tombol "buka WhatsApp" di sisi HRD** | ✅ selesai |
| **A2 — Penampung jawaban untuk ditinjau HRD** | ✅ selesai |
| **A6f — Tahap screening di `tahap.ts`** | ✅ selesai |
| **A3 — Sub-tab, tindakan massal, jendela mengambang** | ✅ selesai |

Empat bagian, urut dikerjakannya:

1. **Halaman kandidat `/s/[token]`** — di luar `middleware.ts` seperti `/t/**`.
   Tabel `screening_submissions`, token berkunci sendiri.
2. **Tombol "Kirim form screening"** di kartu lamaran — menerbitkan tautan,
   menyusun naskah, membuka WhatsApp milik HRD. Nomor meragukan tidak ditebak.
3. **Halaman `/hrd/screening/jawaban`** — membaca jawaban yang masuk dan
   memutuskan LANJUT / CADANGAN / TIDAK_LOLOS. Menunya berlencana merah berisi
   jumlah yang belum ditinjau. Plus **enam tahap baru** di `tahap.ts` lewat
   fungsi baru `tahapKandidat()`.
4. **Halaman lamaran jadi sebelas tab** mengikuti urutan proses
   (`tahapLamaran()`), status baru `LOLOS_CV`, tindakan massal, penanda
   "diam N hari", dan dua jendela mengambang.

### Commit

| Commit | Isinya |
|---|---|
| `c6dd3e7` | A1 lowongan rinci + A2 sisi HRD (sesi sebelumnya) |
| `e56254a` | dua belas berkas duplikat di `src/` — lihat catatan di bawah |
| `94f1863` | halaman kandidat `/s/[token]` + tabel `screening_submissions` |
| `0b25140` | tombol "buka WhatsApp" + `src/lib/whatsapp.ts` |
| belum | **penampung jawaban + tahap + A3** — masih di working tree |

### Yang HARUS dijalankan sebelum melanjutkan

```bash
npx prisma migrate deploy   # LIMA migrasi belum masuk database
```

Migrasi yang menunggu:

- `20260819000000_lowongan_rinci`
- `20260820000000_form_screening`
- `20260820120000_jawaban_screening`
- `20260820140000_tinjauan_screening` ← baru sesi ini
- `20260820160000_lolos_cv` ← baru sesi ini

Selama itu belum dijalankan, `/s/[token]`, tombol "Kirim form screening",
halaman Jawaban screening, dan tombol "Tandai lolos CV" **pasti gagal** — tabel,
kolom, dan nilai enumnya belum ada.
Typecheck dan build tidak menangkapnya karena keduanya tidak menyentuh database.

Catatan: `npm run build` menjalankan `prisma generate` lebih dulu, dan itu
**gagal selama `npm run dev` menyala** (berkas engine-nya terkunci Windows).
Dev server dihentikan sesi ini supaya generate bisa jalan — **nyalakan lagi**
dengan `npm run dev`.

### Sisa yang belum selesai

| Urutan | Pekerjaan | Perkiraan | Menunggu HRD? |
|---|---|---|---|
| 1 | Kirim pembatalan jadwal interview (C2) | 0,5 hari | tidak |
| 2 | Halaman satu kandidat, dimajukan sejak lamaran masuk (A4) | 1 hari | tidak |
| 3 | Alasan tidak lolos + penanda cadangan di semua tahap (A5) | 1 hari | 🟡 daftar alasannya |
| 4 | Kirim tautan screening lewat email | 0,5 hari | tidak |
| 5 | Batas "sudah lama diam" yang bisa diatur HRD (A6c) | 0,5 hari | tidak |

Nomor 1 paling mendesak menurut `rencana-pengembangan.md` C2: kemampuannya sudah
ada di `src/lib/kalender.ts`, tinggal disambungkan tombolnya, dan tanpa itu
kandidat datang ke interview yang sudah batal.

Dua hal yang sengaja **tidak** dikerjakan di A3, dan sebabnya:

- **Penanda "cadangan" di tahap screening CV.** Cadangan sudah ada untuk tahap
  screening WA dan setelah tes; menahan orang di tahap CV butuh kolomnya sendiri,
  dan itu bagian A5 yang daftar alasannya masih menunggu HRD.
- **Batas "diam N hari" masih tetapan di kode** (7 hari). Yang bisa diatur HRD
  ada di A6c.

### File paling relevan untuk melanjutkan

| File | Isinya |
|---|---|
| `src/lib/tahap.ts` | `tahapRekrutmen()`, `tahapKandidat()`, `tahapLamaran()`, `tabMenunggu*()` — MURNI |
| `src/app/hrd/_ui/Modal.tsx` | jendela mengambang, dipakai dua panel di halaman lamaran |
| `src/lib/labels.ts` | `tahapLabel` — warna & urutan tiap tahap |
| `src/lib/screening.ts` | `periksaIsianKandidat()`, `keadaanScreening()` — MURNI |
| `src/lib/screening-link.ts` | tautan + jawaban: `terbitkanTautan()`, `daftarJawaban()`, `tinjauJawaban()` |
| `src/lib/whatsapp.ts` | `bacaNomor()`, `naskahScreeningWa()` — MURNI |
| `src/app/hrd/screening/jawaban/` | halaman peninjauan |
| `src/app/hrd/lamaran/LamaranList.tsx` | `PanelWa` + kolom Screening WA |
| `scripts/cek-tahap.ts` · `cek-screening.ts` · `cek-whatsapp.ts` | 105 + 102 + 43 pemeriksaan |

### Keadaan pemeriksaan pada akhir sesi

```
typecheck              bersih
next build             sukses
cek:tahap              105 lolos, 0 gagal   (naik dari 41)
cek:screening          102 lolos, 0 gagal   (naik dari 32)
cek:whatsapp            43 lolos, 0 gagal   (baru)
cek:lowongan            36 lolos, 0 gagal
```

`verify:*` tidak dijalankan sesi ini — tidak ada yang menyentuh
`src/lib/scoring/` maupun `prisma/data/`.

### Yang perlu diingat

- **Belum diuji terhadap database.** Seluruh alur screening dan tab halaman
  lamaran belum pernah dijalankan sungguhan karena migrasinya belum masuk.
  Daftar ujinya bagian **K** dan **L** di `uji-manual.md` — pada bagian L,
  butir **L2** yang paling penting: jumlah seluruh tab harus sama dengan jumlah
  lamaran yang ditampilkan.
- **Vercel masih ketinggalan** dari database.
- **`public/CFIT/`** berisi ±50 gambar soal yang **sudah masuk git** di commit
  `c6dd3e7`, dan kunci jawabannya ada di nama berkasnya (`14 B E.jpg`).
  Memindahkannya sekarang tidak menghapusnya dari riwayat git.
- **Dua belas berkas duplikat di `src/` sudah masuk git** di commit `e56254a`:
  - **`src/.env.example` sekarang ada di riwayat git**, dan berkas itu memuat
    password bawaan hasil seed.
  - **`src/.gitignore`** berlaku untuk seluruh isi `src/`. Sekarang tidak ada kode
    yang terabaikan olehnya, tapi pola apa pun yang ditambahkan ke berkas itu
    nanti akan menyembunyikan kode dari git **tanpa peringatan**.
  - Ada juga **`src/.env`** (bukan hanya contohnya) — tidak tercommit karena
    terabaikan, tapi berarti ada salinan kedua kredensial database di disk.
  - `src/CLAUDE.md` ikut diperbarui setiap kali `CLAUDE.md` diperbarui, supaya
    keduanya tidak menyimpang selama duplikatnya masih ada.
