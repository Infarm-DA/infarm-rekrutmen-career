# Prompt Claude Code — Samakan repo & audit seluruh rencana Oktober 2026

Diperbarui 22 Oktober 2026: ditambah penyamaan repo laptop ↔ GitHub sebelum audit.

## Sebelum mulai

1. **Hentikan semua sesi Claude Code lain** dan jangan menyunting repo dengan tangan
   selama prompt ini berjalan.
2. **Catat semua salinan repo di laptop.** Isi daftar di prompt di bawah: setiap
   folder yang berisi repo ini (termasuk folder `git worktree`, salinan lama, atau
   folder yang dipakai sesi Claude lain). Kalau tidak yakin, Tahap 0 akan membantu
   mencarinya.
3. Jalankan prompt ini dari **satu** folder saja — sebaiknya salinan utama yang biasa
   dipakai. Folder lain hanya dibaca.
4. Paket `rencana-oktober-2026` (daftar-audit + tiga berkas prompt + berkas ini)
   **belum** perlu disalin ke repo. Tahap 1 di bawah yang menyalinnya, setelah repo
   sudah sama.

## Prompt

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Pekerjaan ini terdiri dari TIGA TAHAP dengan TITIK BERHENTI. Jangan lanjut ke tahap
berikutnya sebelum saya menyetujui hasil tahap sebelumnya.

Salinan repo di laptop yang saya ketahui (isi sebelum menjalankan):
- <folder 1, mis. C:\Users\...\rekrutmen-infarm>   ← folder kerja sesi ini
- <folder 2>
- <folder 3>
Remote: GitHub (origin). Produksi: Vercel, cabang main.

============================================================
TAHAP 0 — INVENTARIS REPO (BACA SAJA)
============================================================
Tujuan: tahu persis apa yang berbeda antara setiap salinan di laptop dan GitHub,
sebelum apa pun disatukan. TIDAK ada commit, pull, push, merge, reset, stash pop,
checkout yang mengubah berkas, atau penghapusan apa pun di tahap ini.

Untuk SETIAP folder di daftar (dan setiap worktree yang ditemukan lewat
`git worktree list`):
1. git fetch --all --prune (aman: hanya mengunduh, tidak mengubah berkas).
2. Cabang aktif, dan untuk SETIAP cabang lokal: berapa commit di depan / di belakang
   pasangannya di origin; cabang lokal yang tidak ada di origin; cabang di origin
   yang tidak ada di lokal.
3. Perubahan belum di-commit (git status), termasuk berkas baru yang belum dilacak.
   Pisahkan: berkas kode/dokumen yang tampak penting vs berkas sampah/sementara.
   JANGAN pernah menampilkan isi .env atau berkas rahasia; cukup sebut namanya dan
   apakah ia (keliru) ikut dilacak git.
4. git stash list.
5. Commit yang hanya ada di folder itu (belum ada di origin mana pun), dengan judul,
   tanggal, dan berkas yang disentuh.
6. Berkas yang sama-sama berubah di dua tempat berbeda (berpotensi bentrok saat
   disatukan).
7. Folder lain di laptop yang tampaknya juga salinan repo ini (cari folder dengan
   remote yang sama di sekitar folder yang saya sebut) — laporkan, jangan sentuh.

Bandingkan juga:
- commit HEAD origin/main dengan commit yang sedang Production di Vercel (tanya saya
  kalau tidak bisa dibaca dari sini; jangan menebak);
- daftar folder prisma/migrations di setiap salinan (migrasi yang hanya ada di satu
  tempat sangat penting);
- NAMA variabel lingkungan yang dipakai kode vs yang ada di .env lokal (nama saja,
  tanpa nilai), supaya ketahuan variabel yang dibutuhkan kode tapi belum ada.

Keluaran Tahap 0 (tampilkan di layar, belum ditulis ke berkas):
- tabel per folder × per cabang: di depan/belakang origin, belum di-commit, stash;
- daftar commit & berkas yang HANYA ada di satu tempat, masing-masing dengan usulan:
  bawa ke main / buang / perlu keputusan saya;
- daftar calon bentrok;
- RENCANA PENYATUAN langkah demi langkah (urutan pull/merge/cherry-pick/push), yang
  tidak pernah memakai --force, reset --hard, atau menghapus cabang/stash tanpa izin
  saya. Cabang yang sudah disatukan cukup diusulkan untuk dihapus belakangan.

>>> BERHENTI. Tunggu persetujuan saya atas rencana penyatuan. <<<

============================================================
TAHAP 1 — PENYATUAN (hanya setelah saya setujui)
============================================================
1. Jalankan rencana penyatuan yang saya setujui, satu langkah per satu waktu, dan
   tampilkan hasil tiap langkah. Kalau terjadi konflik merge: BERHENTI, tampilkan
   kedua versi bagian yang bentrok, dan tanya saya — jangan memilih sendiri,
   terutama untuk berkas di src/lib/, prisma/, scripts/, dan docs/.
2. Setelah main lokal = origin/main dan semua pekerjaan yang dipilih sudah masuk:
   jalankan npm run typecheck dan npm run build (dev server dimatikan). Kalau gagal,
   BERHENTI dan laporkan; jangan memperbaiki.
3. Salin paket rencana ke docs/rencana/ (daftar-audit.md, prompt-audit.md, dan tiga
   berkas prompt). JANGAN menimpa docs/keputusan-alur-ui-2026-10.md.
   Pastikan docs/mockup/progress-rekrutmen/ dan docs/mockup/halaman-penunjang/ ada.
4. Commit penyatuan + docs/rencana dengan pesan yang jelas, lalu TANYA saya sebelum
   push (push = deploy ke produksi). Sarankan push di luar jam kerja.
5. Untuk setiap folder LAIN di laptop: tunjukkan perintah yang harus saya jalankan di
   sana supaya ia sama dengan origin/main (biasanya fetch + pull), dengan catatan
   kalau folder itu masih punya perubahan yang belum dibawa. Jangan menjalankannya
   dari sini.
6. Tampilkan bukti bahwa semua salinan sama: commit HEAD main di setiap folder,
   origin/main, dan commit Production Vercel — keempatnya harus sama setelah saya
   menjalankan langkah 5 dan push.

>>> BERHENTI. Tunggu konfirmasi saya bahwa semua salinan sudah sama. <<<

============================================================
TAHAP 2 — AUDIT RENCANA (BACA SAJA, di atas main yang sudah satu)
============================================================
Tujuan: memastikan (1) semua rencana yang tertulis sudah dikerjakan, (2) tidak ada
fitur yang saling bentrok, (3) semuanya tercatat di repo.

LARANGAN selama tahap ini:
- Tidak mengubah src/, prisma/, scripts/. Tidak membuat migrasi.
- Tidak menulis ke database apa pun. Yang boleh ke produksi hanya pemeriksa baca
  saja: npm run cek:konsistensi, npm run cek:rls, npx prisma migrate status
  (connection_limit=1 kalau sambungan tersendat).
- Tidak mengirim email/WA dan tidak membuka halaman yang memicu pengiriman.
- Satu-satunya berkas yang ditulis: docs/audit-rencana-2026-10-22.md.

BACA LEBIH DULU:
- docs/rencana/daftar-audit.md — butir ber-ID. Bagian 0 berisi keputusan yang
  MEMBATALKAN rencana lama: butir yang dibatalkan jangan ditandai belum ada; yang
  diperiksa keputusan terakhirnya.
- docs/rencana/prompt-*.md — rincian tiap butir.
- docs/keputusan-alur-ui-2026-10.md, docs/peta-dampak.md, CLAUDE.md, docs/mockup/.
- git log sejak 19 Oktober 2026.

A. SUDAH DIKERJAKAN? — setiap butir daftar-audit:
   status ✅ sesuai · 🟡 sebagian · ❌ belum ada · ⚠️ ada tapi berbeda dari rencana ·
   ⛔ sengaja tidak dibangun · ❓ tidak bisa dipastikan dari kode; dengan bukti
   (berkas + fungsi/komponen, migrasi, commit). Untuk 🟡/⚠️/❌: satu kalimat apa yang
   kurang dan dampaknya ke HRD atau kandidat. Jangan menebak — yang hanya bisa
   dipastikan lewat layar ditandai ❓ dan masuk daftar uji manual.

B. TIDAK ADA YANG BENTROK — periksa:
   1. URUTAN: tahap yang dijalankan sebelum prasyaratnya (wajib dicek: P4/308 vs
      H7b; P1/P2 di atas H-tahap yang belum lengkap).
   2. KEPUTUSAN BERTABRAKAN: kode yang masih mengikuti keputusan lama di bagian 0,
      terutama lowongan tanpa template prescreening (Revisi A vs P1.4), SoW
      (template vs sow_url), template prescreening umum, kalimat terkunci (ditolak
      vs peringatan). Sebutkan mana yang berlaku di kode.
   3. FITUR GANDA: dua fungsi/komponen/route untuk hal yang sama (sering terjadi bila
      dua sesi membangun hal serupa), dua jalan tulis untuk data yang sama, dua
      sumber kebenaran (mis. tautan video di berkas DAN database).
   4. SAMBUNGAN ANTAR-FITUR: setiap baris di docs/peta-dampak.md diperiksa ulang ke
      kode sesudah penyatuan — apakah penjaganya masih ada dan masih benar. Tambahkan
      baris yang belum tercatat bila menemukan sambungan baru.
   5. ATURAN LINTAS-TAHAP X1–X12 di seluruh kode (hex mentah & biru, anggaran gaji
      tanpa penyaring, nama asli tes di teks kandidat, kunci di payload kandidat,
      penjaga admin di server, RLS).
   6. PEMERIKSA OTOMATIS: typecheck, semua cek:* tanpa database, semua verify:*;
      cek:konsistensi dan cek:rls ke produksi. Laporkan apa adanya.

C. SUDAH TERCATAT DI REPO — periksa:
   1. Setiap keputusan di bagian 0 dan seluruh daftar-audit tercermin benar di
      docs/keputusan-alur-ui-2026-10.md (9a, 9b), docs/peta-dampak.md, dan CLAUDE.md.
      Sebutkan setiap kalimat dokumen yang tidak sesuai kode, dan setiap fitur di
      kode yang tidak tercatat di dokumen mana pun.
   2. Migrasi: setiap folder prisma/migrations tercatat di _prisma_migrations
      produksi dengan checksum cocok (perhatikan CRLF vs LF); laporkan yang dipasang
      manual.
   3. Mockup & rencana ada di docs/; aturan sementara HRD (1–8) tercatat di
      docs/peta-dampak.md.
   4. Tidak ada berkas penting yang hanya ada di laptop (hasil Tahap 0/1).

KELUARAN — docs/audit-rencana-2026-10-22.md:
1. Ringkasan satu layar: keadaan penyamaan repo (semua salinan & Vercel di commit
   yang sama?), jumlah butir per status, lalu 10 temuan terpenting diurutkan dari
   yang paling berisiko untuk data pelamar / hasil tes / pesan ke kandidat.
2. Tabel per bagian daftar-audit (ID · status · bukti · catatan).
3. Hasil B (bentrok) dan C (tercatat).
4. Aturan sementara HRD 1–8: mana yang sudah boleh dicabut dan mana yang masih
   berlaku — dalam kalimat siap diteruskan ke HRD.
5. Daftar uji manual untuk butir ❓: langkah klik yang aman (kandidat & user uji
   bertanda "UJI —", email/WA milik HRD sendiri, tanpa menyentuh kandidat sungguhan).
6. Usulan perbaikan dikelompokkan (A) harus segera · (B) minggu ini · (C) bisa
   menunggu, masing-masing menyebut ID butir dan prasyaratnya. JANGAN dikerjakan.

Di akhir: commit HANYA docs/audit-rencana-2026-10-22.md, jangan push. Tampilkan
bagian 1 di layar.
```

## Setelah selesai

Tempel **bagian 1** (ringkasan) dan **bagian 6** (usulan perbaikan) dari laporan audit
ke percakapan perencanaan di claude.ai. Prompt perbaikan disusun dari situ, berurutan
sesuai prasyaratnya.
