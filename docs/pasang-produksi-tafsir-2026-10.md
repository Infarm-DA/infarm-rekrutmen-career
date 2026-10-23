# Daftar periksa — pasang "Norma & tafsir berversi" ke produksi

Untuk: pemasang (pengembang/admin) yang memegang `.env` produksi.
Disusun 23 Oktober 2026. Yang dipasang: `main` lokal, 11 commit di depan
`origin/main` — `4a8fd36` (kalimat DISC profil datar, usulan 10), enam commit
"Tafsir berversi 1–7/7", penjaga importer (`fe7b7c2`), panduan HRD, uji &
dokumen. Satu migrasi baru: `20261101090000_tafsir_berversi` (hanya
menambah: tabel `tafsir_versi` ber-RLS, kolom nullable).

**Aturan:** setiap langkah bertanda ⛔ MENULIS ke produksi. Berhenti di sana,
laporkan hasil langkah sebelumnya, dan **jalankan hanya setelah kata
"jalankan" untuk langkah itu**. Langkah tanpa ⛔ hanya membaca.

Semua perintah dari akar repo, di laptop yang `.env`-nya produksi.

---

## A. Sebelum menyentuh produksi (lokal, tanpa database produksi)

- [ ] `git status` bersih, cabang `main`, `git log origin/main..main` = daftar
      commit di atas.
- [ ] `npm run typecheck` — tanpa keluaran galat.
- [ ] Seluruh `cek:*` tanpa database lolos (termasuk `cek:tafsir`,
      `cek:lingkungan`).
- [ ] Keenam `verify:*` lolos.
- [ ] `npm run build` sukses (hentikan `npm run dev` lebih dulu).
- [ ] Staging sudah berisi migrasi ini dan versi 1 tafsir (sudah, 22–23 Okt).

## B. Membaca keadaan produksi

- [ ] `npx prisma migrate status`
      **Harap:** satu migrasi belum terpasang, `20261101090000_tafsir_berversi`.
      Kalau ada yang lain, atau "drift" → BERHENTI, laporkan.
- [ ] `npm run cek:checksum-migrasi -- --produksi`
      **Harap:** tidak ada migrasi terpasang yang berbeda dari berkasnya.

## C. ⛔ Migrasi

> ⛔ **BERHENTI. Tunggu "jalankan" untuk langkah C.**

- [ ] `npm run db:deploy`
      **Harap:** `Applying migration 20261101090000_tafsir_berversi` lalu
      `All migrations have been successfully applied.`
      Kode yang sedang berjalan di Vercel tetap normal sesudah langkah ini — kode
      lama tidak membaca kolom/tabel baru (dibuktikan di staging: kode commit
      `4a8fd36` menghitung dan menampilkan hasil di database yang sudah
      dimigrasi, `uji/psikotes/04-hasil-lama.spec.ts`).
      **JANGAN** `npm run db:migrate`.
- [ ] `npm run cek:rls` (baca) — **harap: BERES** (tabel `tafsir_versi` ber-RLS).

## D. Versi awal tafsir — rencana

- [ ] `npm run tafsir:awal -- --produksi` (tanpa `--tulis`, baca saja)
      **Harap**, per tes PAPI · DISC · BELBIN · KRAEPELIN · CFIT:
      - PAPI, DISC, BELBIN: sumber **tabel lama**; KRAEPELIN, CFIT: **berkas repo**;
      - tidak ada baris "masalah". Kalau ada → BERHENTI dan laporkan isinya;
        `--terima-masalah` hanya atas keputusan, karena versi 1 mencatat apa
        yang sudah dipakai hasil lama, apa adanya;
      - sidik tiap tes dibandingkan berkas repo. "Berbeda" di PAPI/DISC/BELBIN
        berarti tabel produksi ≠ berkas repo — catat, tidak menghalangi (versi 1
        memang harus sama dengan yang dipakai hasil lama, bukan dengan berkas).

## E. ⛔ Versi awal tafsir — simpan

> ⛔ **BERHENTI. Tunggu "jalankan" untuk langkah E.**

- [ ] `npm run tafsir:awal -- --produksi --tulis`
      **Harap:** lima baris "✓ tersimpan sebagai versi 1". Aman diulang: tes yang
      sudah punya versi dilewati.
      Hasil lama TIDAK diubah — `tafsir_versi_id`-nya tetap kosong, dan kosong
      dibaca sebagai versi 1. Kalau langkah ini terlewat, kode baru tetap jalan:
      Kraepelin & CFIT membaca berkas bawaan, PAPI/DISC/Belbin membaca tabel
      lama — sama dengan sebelumnya.

## F. ⛔ Kode ke produksi

> ⛔ **BERHENTI. Tunggu "jalankan" untuk langkah F.**

- [ ] `git push origin main` — Vercel menerbitkan Production
      (`infarm-rekrutmen.vercel.app`). Preview staging dilewati (keputusan
      23 Okt).
- [ ] Tunggu deploy Vercel "Ready".

## G. Sesudah terbit (baca saja)

- [ ] `npm run periksa:norma` — norma berlaku = berkas repo seperti sebelumnya.
- [ ] `npm run cek:konsistensi` — tanpa temuan baru.
- [ ] Di layar (admin): **Psikotes → Tes** — tombol **Norma & tafsir** di lima
      tes; panel Kelengkapan tanpa butir merah "tafsir ≠ berkas repo" untuk
      Kraepelin & CFIT (PAPI/DISC/BELBIN boleh merah kalau langkah D menyebut
      "berbeda" — itu temuan untuk disamakan, bukan kerusakan).
- [ ] **Norma & tafsir** satu tes → **Riwayat versi**: versi 1, asal "impor
      berkas".
- [ ] Buka satu halaman hasil lama: kalimat tafsir sama seperti kemarin; tidak
      ada tombol "Bandingkan dengan versi terbaru" (versinya = versi berlaku).
- [ ] Buka satu `/u` yang sudah pernah dikirim: isinya tidak berubah.
- [ ] Coba importer tanpa `--produksi` (mis. `npm run import:tafsir -- --kode
      CFIT --alasan "uji penjaga"`) — **harap: ditolak, exit 2**, tidak ada
      versi baru.

## Kalau ada yang salah

- Migrasi hanya menambah; kode lama tetap jalan di atasnya. Mundur = deploy
  ulang commit sebelumnya di Vercel (Instant Rollback), tanpa menyentuh
  database.
- Versi tafsir tidak pernah dihapus aplikasi. Versi yang keliru diganti dengan
  versi baru (layar atau `import:tafsir … --produksi`), bukan dihapus.
- Sesudah ini, **setiap `import:*` ke produksi wajib `--produksi`**.
