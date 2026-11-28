# Persiapan rilis — lamaran ganda, perapian alur, halaman 23 Nov (RILIS 3)

Disusun 28 November 2026. Yang dirilis: `interview-ringkas` @ `ba6b6f3`, **34 commit** di depan
`main` @ `56e7045` (rilis 27 November). `main` seluruhnya leluhur, jadi merge-nya fast-forward,
tanpa bentrok.

**PRODUKSI SUDAH DIPAKAI KANDIDAT ASLI.** Setiap langkah yang menyentuh produksi dikerjakan
pemilik sendiri, berurutan, dan berhenti begitu ada yang tidak sesuai.

**Migrasi rilis ini hanya SATU**: `20261115090000_lamaran_ganda` — hanya menambah:
nilai enum `ApplicationStatus.GANDA`; kolom `applications.ganda_dari_id / ganda_pada /
ganda_oleh_id / status_sebelum_ganda`; `test_attempts.hasil_dari_attempt_id`;
`test_sessions.hasil_dipakai_pada / hasil_dipakai_oleh_id`; dua foreign key + indeks. Semua
`IF NOT EXISTS`, jadi aman diulang. Namanya berurut sesudah migrasi terakhir di `main`
(`20261114090000_formulir_data_diri`). Tidak ada tabel baru, jadi tidak ada RLS baru.
**Staging sudah memuatnya** (`uji/lamaran-ganda/migrasi-staging.ts`).

Tidak ada skrip `package.json`, env, `vercel.json`, atau `next.config.mjs` baru.

Centang tiap butir saat selesai. **Urutan bagian = urutan kerja.**

## Peran

| Singkatan | Siapa | Yang dipegang |
|---|---|---|
| **Anda** | pemilik aplikasi | keputusan, SEMUA perintah ke produksi, merge/push ke `main` |
| **HRD** | tim rekrutmen | menerima pemberitahuan, cek layar sesudah rilis |
| **CC** | sesi Claude Code | pemeriksaan tanpa database, uji di staging/Preview, laporan. Membaca produksi HANYA atas izin; tidak pernah menulis ke produksi |

---

## 1. Isi rilis (bahasa sehari-hari, bahan pemberitahuan HRD)

**Lamaran ganda & riwayat lamaran**
- Lamaran ganda bisa **ditandai dan dibatalkan manual**. Lamaran bertanda GANDA keluar dari tab
  & statistik. Kapsul "Lamaran ganda" / "Pernah melamar" tampil di baris kedua kolom Pelamar, di
  KEDUA lamaran, dan melompat ke pasangannya.
- Pada tahap yang sama, lamaran yang sudah punya hasil jadi lamaran utama.
- Detail kandidat: satu bagian **Riwayat lamaran** (3 terbaru, sisanya dilipat); lamaran ganda
  bisa dicari.
- **Pakai hasil psikotes lama** sebagai rujukan (R-04, R-05); "Minta psikotes ulang" = link baru.

**Pengaman baru — mengubah perilaku yang sudah biasa dipakai HRD**
- **U1**: link psikotes **kedua** untuk orang yang sama (email atau nomor yang sama) di **posisi
  yang sama** sekarang **DITOLAK** di semua jalur, dengan pesan yang menyebut lowongan & tab
  lamaran lainnya. Sebelumnya bisa terbit dua link.
- **U3**: Input lamaran ikut mencocokkan **nomor HP**, bukan hanya email, saat memperingatkan
  duplikat.

**Perapian alur**
- Tulisan tombol: "Loloskan ke Psikotes"; Kirim link baru & Ubah tes menyebut tes teknis.
- Tes teknis dulu, psikotes tambahan menyusul: menambah psikotes tidak mengunci tes teknis yang
  sudah terbuka; psikotes tambahan langsung bisa dikerjakan.
- `{{tenggat}}` dan `{{link}}` (di Tidak lolos) disembunyikan dari tombol Sisipkan.
- Garis waktu menulis "oleh {nama HRD}", "oleh kandidat", "oleh sistem".
- Lolos CV: kolom Prescreening dibuang; penanda template prescreening pindah ke kolom Status.

**Tampilan (mockup 23 Nov + skala huruf S-05/S-06/S-07)**
- Detail kandidat, Riwayat, jendela Link tes, Hasil kandidat (tab Formulir data diri).
- Pengaturan lowongan dikelompokkan; Dokumen (tanggal satu baris, "Dipakai di lowongan" maks. 3
  lencana); Template pesan (cari lowongan, pratinjau langsung di bawah); Psikotes · Tes;
  Halaman sesi; Surat belum terkirim (kalimat "Terkirim ≠ sampai" di ⓘ).

---

## 2. Pemeriksaan tanpa database — CC

- [x] 28 Nov 2026 @ `ba6b6f3`: `typecheck` lolos; `next build` lolos.
- [x] Semua `cek:*` tanpa database lolos, 0 gagal: papi-norms, norma, tafsir, subjek 50/50,
      jadwal, lingkungan 176, pembaruan 24, pengaman-skrip 23, tahap 822, durasi 49,
      lowongan 118, screening 448, whatsapp 135, naskah 52, sesi 374, hasil 68, masuk 124,
      profil 97, undangan 256, hasil-user 192, surat 99, simulasi 96, video 63, gambar-cfit 133,
      kraepelin-benih BERES.
- [x] Semua `verify:*` lolos: disc, belbin, papi, kraepelin 31, kraepelin-grid 220, cfit 160
      (gambar CFIT disalin sementara dari folder utama; sengaja tidak ada di GitHub).
- Tidak dijalankan di tahap ini (membaca database / mengirim): `cek:mail`, `cek:akun`,
  `cek:rls`, `cek:konsistensi`, `cek:checksum-migrasi`, `cek:uji-staging`, `cek:hitung-ulang`.

## 3. Uji di Preview — Anda (CC membantu di staging)

Preview `interview-ringkas` = `ba6b6f3` (kode; sesudahnya hanya dokumen), surat ditahan.
- [ ] Tandai lamaran ganda → lamaran itu hilang dari tab & angka; batalkan → kembali ke tab
      semula. **Cara membatalkan**: lamaran ganda tidak tampil di tabel, jadi dibatalkan dari
      lamaran UTAMA-nya (yang berkapsul "Lamaran ganda") → menu ⋯ → Detail kandidat → bagian
      Riwayat lamaran → paragraf lamaran ganda → "Batalkan tanda ganda". Lamaran ganda tetap bisa
      ditemukan lewat kotak cari. Selama bertanda ganda, server menolak semua tindakan lain.
- [ ] Kapsul di kedua lamaran melompat ke pasangannya.
- [ ] Pakai hasil psikotes lama; Minta psikotes ulang (link baru).
- [ ] U1: coba buat link psikotes kedua untuk orang & posisi yang sama → ditolak, pesannya jelas.
- [ ] U3: Input lamaran dengan nomor yang sudah ada (email beda) → diperingatkan.
- [ ] Tambah psikotes ke kandidat yang tes teknisnya terbuka → tes teknis tetap bisa dikerjakan.
- [ ] Halaman 23 Nov: 7 butir "Daftar coba pemilik" di `halaman-bangun-2026-11-28/laporan.md`,
      plus lipatan "dan N lowongan lainnya ▸" di Dokumen.

## 4. Membaca produksi — CC, HANYA atas izin Anda (tidak menulis apa pun)

Dijalankan 28 November 2026 atas izin pemilik, dari worktree "- interview" (`56e7045` = kode
produksi; kode rilis membaca `GANDA` dan galat sebelum migrasinya terpasang). Kredensial dibaca
dari `.env` folder utama lewat variabel lingkungan, tidak ditulis ke berkas. Skrip & hasil:
`halaman-bangun-2026-11-28/skrip/baca-produksi.ts`, `…/tahap-b/hasil.md` (di luar repo).

- [x] Migrasi: produksi mencatat 65, branch rilis 66 berkas; 65 cocok checksum; belum
      terpasang **tepat satu**: `20261115090000_lamaran_ganda`. Tidak ada yang gagal,
      dibatalkan, atau tanpa berkas. **SESUAI.**
- [x] `cek:konsistensi` ke produksi (kode `56e7045`): **BERES**, tidak ada ✗. Informasi: 10 sesi
      psikotes tanpa keputusan prescreening "Lanjut" (semua terbit ≤ 3 Nov), 1 lowongan WA
      tanpa prescreening, 2 lowongan uji tanpa departemen.
- [x] Lamaran dobel (U1): **0 orang yang akan tertahan.** Satu pasangan di lowongan Staff
      Produksi cocok lewat **nomor HP** saja — nama & email berbeda (kemungkinan dua orang satu
      nomor). Yang satu Lolos CV tanpa link; yang lain sudah Tidak lolos (sesi dibatalkan), jadi
      tidak menghalangi. Sesudah rilis keduanya bisa berkapsul "Pernah melamar" — HRD **jangan
      menandainya ganda** tanpa memastikan orangnya sama.

## 5. Pemberitahuan ke HRD — Anda

- [ ] HRD diberi tahu **sebelum deploy**: isi bagian 1, terutama U1, U3, dan bahwa "tandai ganda"
      dan "pakai hasil psikotes lama" dicatat di riwayat.
- [ ] Sampaikan juga: pasangan lamaran Staff Produksi bernomor HP sama (bagian 4) akan berkapsul
      "Pernah melamar" — periksa dulu, jangan langsung ditandai ganda; dan **tunda "Tandai lamaran
      ganda"** sampai rilis dinyatakan aman (bagian 8).
- [ ] Waktu rilis disepakati: **saat sepi** (bukan saat HRD mengirim link atau undangan), dan
      Anda bisa mengecek produksi sesudahnya. Tanggal & jam: `__________`.

## 6. Rilis — Anda

1. - [ ] **Backup database produksi**, dan pastikan berhasil (backup terbaru terlihat di Supabase
         → Database → Backups). **Tanpa backup terkonfirmasi: berhenti.**
2. - [ ] `npm run db:deploy` dari folder yang berisi branch ini — **migrasi saja dulu**. Hanya
         `db:deploy`; **jangan pernah** `db:migrate` ke produksi.
3. - [ ] `npm run cek:rls` — wajib BERES.
4. - [ ] Tunggu ±15–30 menit: aplikasi produksi (kode lama) tetap jalan normal. Migrasinya hanya
         menambah, jadi kode lama tidak terganggu.
5. - [ ] Merge `interview-ringkas` → `main` (fast-forward, tanpa `--force`) → Vercel deploy.
6. - [ ] Uji cepat produksi **tanpa menekan tombol yang mengirim surat atau mengubah kandidat**:
         Progress rekrutmen per tab, Detail kandidat, satu halaman sesi, Pengaturan lowongan
         (Lowongan & Dokumen), Template pesan, Psikotes, Surat belum terkirim. Banner "versi baru
         tersedia" muncul di tab yang masih terbuka — muat ulang.

## 7. Sesudah rilis

- [ ] `npm run cek:konsistensi` ke produksi; bandingkan dengan bagian 4.
- [ ] Hari pertama: pantau Surat belum terkirim dan keluhan HRD.

## 8. Kalau ada yang rusak

- Kode: **Instant Rollback** Vercel ke deployment sebelumnya (`56e7045`). Migrasi tidak ikut
  mundur; kolom-kolom barunya aman untuk kode lama.
- **PENTING — nilai `GANDA`.** Prisma di kode lama **galat** saat membaca lamaran berstatus
  `GANDA` (nilai enum yang tidak dikenalnya), jadi Progress rekrutmen bisa mati sesudah
  rollback. Rollback hanya aman selama **belum ada satu pun lamaran yang ditandai ganda**. Kalau
  sudah ada: **batalkan dulu tanda gandanya lewat layar kode baru**, baru rollback. Kalau kode
  baru tidak bisa dibuka sama sekali: **berhenti dan laporkan**, jangan mengubah database
  dengan tangan.
- Karena itu, sesudah rilis, minta HRD **menunda "Tandai lamaran ganda"** sampai uji cepat
  bagian 6 selesai dan Anda yakin tidak akan rollback.

## 9. Gambar panduan HRD (Notion) yang perlu dipotret ulang

`08-04-offering-diterima.png`, `08-06-isi-sudah-bergabung.png`, `14-07-tambah-waktu.png`,
`15-01-surat-belum-terkirim.png`, `13-02-baris-lowongan-ditutup.png`,
`01-02-template-pesan-prescreening.png`, ditambah gambar yang memperlihatkan Detail kandidat,
Riwayat lamaran, jendela Link tes, dan tab Pengaturan lowongan / Psikotes (ikon tab dibuang).
