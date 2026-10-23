# Serah terima M2a — riwayat tahap rekrutmen (23 Oktober 2026)

Butir 1, 2, 3, dan 7 dari prompt M2a. Butir 4–6 (fungsi durasi, agregasi,
halaman Kandidat) = M2b, sesi lain.

## Sudah dipasang di produksi

| | |
|---|---|
| Tanggal | Jumat, 23 Oktober 2026 |
| Migrasi `20261102090000_riwayat_tahap` | `npm run db:deploy` selesai **22.19.05 WIB** (15:19:05 UTC), tidak di-rollback; `cek:rls` BERES; `prisma migrate status`: 49 migrasi, up to date |
| Push | `3a08253..f5a3719 main -> main` (tanpa `--force`), SHA `f5a37191839ad0c632a419b75404ddcf29c9c534` — merge `ui-m4b` (Tinjau hasil 1320px) + merge `ui-m2a` |
| Vercel | deployment `f5a3719` diperiksa user (Ready, log `-> BUILD`) + uji asap, lalu "LANJUT" |
| Isi awal | dry-run sama persis dengan sebelum push (sungguhan 2.258 lamaran / 2.264 baris; uji 4 / 15) → `npm run riwayat:isi-awal -- --tulis --produksi`: **2.279 baris ditulis** (`sumber = 'perkiraan'`), 0 sudah ada |
| Idempoten | dry-run ulang merencanakan 2.279 kunci yang sama; tabel berisi tepat 2.279 baris perkiraan, 2.279 kunci unik, 2.262 lamaran — `--tulis` berikutnya menulis 0 baris (dibuktikan langsung di staging: 10 lalu 0) |
| `cek:konsistensi` produksi | BERES; bagian 11 bersih seluruhnya, "menunggu isi awal" = 0 |

Belum ada baris `sumber = 'aksi'` saat isi awal ditulis — tidak ada aksi HRD
antara deploy dan isi awal.

## Keadaan repo (sesudah pemasangan)

- `main` = `origin/main` = `f5a3719` saat push; commit dokumen ini menyusul di
  `main` lokal, **belum di-push** (ikut push berikutnya).
- Branch `ui-m2a` dan `ui-m4b` masih ada (sudah tergabung ke `main`).
- `ui-reference/` (26 berkas) terhapus di folder kerja, belum di-commit — DISENGAJA,
  user yang meng-commit.
- Staging: termigrasi, diisi awal (10 baris), data uji "UJI-M2A —" dibersihkan
  (snapshot psikotes & data user sama sebelum/sesudah).

## Isi M2a (13 commit + merge; satu migrasi yang hanya menambah)

| Commit | Isi |
|---|---|
| da35ae9 | Tabel `riwayat_tahap` (RLS). Penulis tunggal `src/lib/riwayat-tahap.ts` (`denganRiwayat`, `bukaRiwayat`, `denganRiwayatLowongan`, `riwayatDiterima`); aturan murni `src/lib/riwayat-aturan.ts` |
| 8992414 | Inbox & Lolos CV: `diterima`, `lolos_cv`, TUNDA, SUNTING, BUKA_LAGI |
| 85a5fec | Prescreening & tautan: `link_terbit`, `wa_dibuka`, `menjawab` (kandidat), `diputuskan`, `diperpanjang` |
| 821e004 | Butir 3: "Kandidat menjawab pada" di Catat keputusan WA (`periksaJamMenjawab()`, layar & server) |
| 66fcc84 | Psikotes: `link_terbit`, `mulai`, `selesai` (jalur kandidat, pesan gagal umum), DECIDE + tahap keluar satu transaksi, batal/aktifkan/perpanjang/link baru/tambah waktu/sesuaikan tes, `link_terkirim`, interview langsung |
| d626d4c | Hasil interview, penawaran, bergabung |
| 57f21a2 | Kelima jalur Tidak lolos satu transaksi; Cadangan/Mundur ↔ batal |
| bd8679d | Aksi lowongan → `pemetaan_berubah` (dua kueri ringkas + satu `createMany`) |
| addccd5 | `cek:konsistensi` §11 |
| cf3360c, c97f212 | `npm run riwayat:isi-awal` (dry-run bawaan; pengenal data uji termasuk akun tim) |
| 2833806 | Uji `uji/m2a/` (01-riwayat, 02-massal 300 lamaran, gagal-riwayat) |
| c60a1e8 | CLAUDE.md "Riwayat tahap", peta-dampak §8a/§8b, keputusan 9d (bagian pertama) |

## Keputusan yang mengikat

- Tab TIDAK dibaca dari riwayat — `tahapLamaran()` tetap satu-satunya aturan.
- Satu transaksi per lamaran, batas waktu eksplisit; riwayat gagal = aksi batal.
  Pengecualian: `tandaiLinkBaruSampai()` (surat sudah berangkat).
- Di dalam transaksi riwayat jangan menulis `applications` lewat `prisma` global.
- Kejadian yang jamnya tersimpan di tempat lain dicatat ulang — fungsi durasi
  membaca satu bentuk data. Perpindahan karena waktu tidak dicatat.
- Jam jawaban WA: `oleh` = HRD yang mengetik, ditulis di tab asal, kelonggaran 5
  menit terhadap WA dibuka; isi jawaban tetap tidak disimpan.
- Isi awal: hanya jam yang ada; tidak ada `lolos_cv`; `dijadwalkan` dari
  `created_at` log berawalan tetap.
- Data uji: nama Uji/Contoh, "fiqih trial", `@contoh.test`,
  `infarmdataanalyst@gmail.com`, `@infarm.co.id`/`@infarm.id`, lowongan "Posisi
  untuk TRIAL". Nama kosong sendirian tidak pernah. Tergolong uji di produksi:
  Christo (hrd@infarm.co.id), Uji - Audit Psikotes, Fiqih Pavita, "tes bc wa"
  (ainurrisma.mm@gmail.com — hanya karena lowongan TRIAL; diserahkan ke user
  untuk dipastikan).

## Verifikasi

typecheck · `npm run build` · `vercel-ignore` → BUILD · `cek:tahap` 281 ·
`cek:sesi` 72 · `cek:screening` 232 · `cek:whatsapp` 101 · `cek:undangan` 112 ·
`cek:lowongan` 89 · `cek:masuk` 77 · `verify:*` 6/6 (tidak ada berkas scoring /
`prisma/data` yang berubah) · staging: `uji/m2a/01-riwayat` 6/6,
`uji/psikotes/07` lolos, `gagal-riwayat` lolos, `02-massal` 300 lamaran (Lolos
CV ×3 median 1,6 / maks 6,8 dtk; ubah paket 13,4 & 9,3 dtk; Tidak lolos median
2,9 / maks 10,6 dtk — `next dev` dari laptop, batas 60 dtk) ·
`cek:konsistensi` staging & produksi BERES.

## Celah gerbang tahap — G1–G5 (peta-dampak §8b, lingkup P3 bersama I14)

- **G1** jalan keluar tanpa `tahap_keluar`/`tahap_cadangan`; DECIDE REJECTED selalu `'PSIKOTES'`.
- **G2** `screening/jawaban/[id]` memutuskan tanpa jejak, menimpa keputusan lama.
- **G3** KIRIM prescreening email memeriksa status, bukan tab.
- **G4** `screening/tautan` UJIAN tanpa penjaga tahap.
- **G5** "Pakai lamaran ini" menarik lamaran dari tab mana pun.

## Terbuka untuk M2b

- `src/lib/durasi-tahap.ts` (murni) + `cek:durasi` dengan kasus wajib prompt
  M2a butir 4. Cara membaca selang: CLAUDE.md "Riwayat tahap → Cara membaca
  angka waktu" (urutkan menurut `terjadi_pada`).
- Berkas hari libur (ditulis tangan) + jam kerja HRD — belum ada.
- Agregasi server (median/P90 + n, n < 5 "data belum cukup") — hitung di
  database; indeks `(application_id, terjadi_pada)`, `(terjadi_pada)`,
  `(tahap_asal, terjadi_pada)`.
- Halaman Kandidat sesuai `docs/mockup/halaman-penunjang/Kandidat-Ringkasan.dc.html`.
- Bagian 9d lanjutan di `docs/keputusan-alur-ui-2026-10.md`.
- Data lama: untuk lamaran sungguhan TIDAK ADA selang yang bisa dihitung
  (hampir semua masih Inbox; jam Lolos CV tidak pernah tercatat) — selang
  muncul dari aksi sesudah 23 Oktober 2026 22.19 WIB.
- Masih terbuka dari sebelumnya: P15, I14, M3b, penanda soal CFIT yang
  gambarnya diganti sesudah dikerjakan.
