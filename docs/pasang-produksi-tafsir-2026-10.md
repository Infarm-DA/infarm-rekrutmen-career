# Daftar periksa — pasang "Norma & tafsir berversi" ke produksi

Untuk: pemasang (pengembang/admin) yang memegang `.env` produksi.
Disusun 23 Oktober 2026. Yang dipasang: `main` lokal — seluruh commit di
`git log --oneline origin/main..main`, mulai `4a8fd36` (kalimat DISC profil
datar, usulan 10), enam commit "Tafsir berversi 1–7/7", penjaga produksi untuk
skrip, perbaikan pengaman staging, panduan HRD, uji & dokumen. Satu migrasi
baru: `20261101090000_tafsir_berversi`.

**Migrasinya HANYA MENAMBAH** (diperiksa baris per baris, 23 Okt): satu tabel
baru `tafsir_versi` (+ `ENABLE ROW LEVEL SECURITY`), dua indeks unik di tabel
itu, tiga foreign key `ON DELETE RESTRICT`, dan empat kolom NULLABLE —
`test_results.tafsir_versi_id`, `hasil_terkirim.tafsir_versi_id`,
`norm_tables.ditinjau_psikolog_nama/pada`. **Tidak ada** DROP, RENAME, ubah
tipe kolom, maupun UPDATE/DELETE data; semua perintahnya `IF NOT EXISTS` /
idempoten. Tabel lama (`profile_rules`, `profile_references`,
`dimension_references`) tidak disentuh.

> **SELESAI — dipasang 23 Oktober 2026 (siang, bukan malam seperti rencana
> awal), commit `9e88bd5`.** Catatannya di "Catatan pemasangan" di akhir berkas.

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

## B2. Titik cadangan — SEBELUM langkah C

Keadaan diperiksa 23 Okt 2026 (siang): server produksi **PostgreSQL 17.6**;
klien **pg_dump 17.11** terpasang di `C:/Users/LENOVO/pgsql-klien/pgsql/bin`
(zip biner EDB, di luar repo, tidak di PATH). Dump uji tujuh tabel berhasil
(64.837 byte; baris: test_results 11 · hasil_terkirim 3 · norm_tables 8 ·
profile_rules 40 · profile_references 40 · dimension_references 29 ·
test_definitions 6 — sama dengan database).

Cadangan Supabase produksi (Dashboard → Database → Backups, dibaca pemilik
proyek 23 Okt 2026):

| | |
|---|---|
| Point in Time Recovery | **TIDAK aktif** (add-on belum dinyalakan) |
| Scheduled backups | **ada**, harian sekitar 00:00 WIB, fisik |
| Terakhir | 22 Okt 2026 17:08 UTC = **23 Okt 2026 00:08 WIB** |
| Berkas Storage (gambar CFIT, video) | **tidak termasuk** |

**Urutan pegangan pemulihan:**

1. **Dump B2 (di bawah) — UTAMA.** Paling baru (beberapa menit sebelum
   langkah C), tapi hanya ketujuh tabel yang disentuh migrasi.
2. **Cadangan harian — jalan TERAKHIR.** Ia menimpa SELURUH proyek ke keadaan
   00:08 WIB; semua data hari itu (lamaran, jawaban tes, keputusan, surat
   tercatat) hilang. Hanya kalau kerusakannya di luar ketujuh tabel dan tidak
   ada jalan lain.

- [ ] Dump + periksa, satu perintah (HANYA MEMBACA produksi):
      ```
      node scripts/cadangan-tafsir.cjs
      ```
      **Harap:** `klien … 17.11` ≥ `server … 17.6`, lalu ketujuh tabel
      `cocok` (jumlah baris di database = di dalam dump), dan baris
      `Cadangan lengkap.` Exit selain 0 → BERHENTI.
      Skripnya membaca `DIRECT_URL` dari `.env`, kata sandinya diteruskan lewat
      `PGPASSWORD` ke `pg_dump`/`psql` saja (tidak tercetak, tidak tinggal di
      terminal), dan menolak folder di dalam repo. Berkasnya:
      `C:/Users/LENOVO/cadangan-infarm/cadangan-sebelum-tafsir-<waktu>Z.dump`.
- [ ] Catat waktu yang dicetak skrip (UTC & WIB) dan nama berkasnya — itulah
      titik pulih: ______________________ (UTC) / ______________ (WIB),
      berkas ________________________________.

**Langkah C TIDAK BOLEH dimulai** sebelum skrip cadangan melaporkan jumlah
baris dump = database (`cocok`) untuk KETUJUH tabel dan mencetak
`Cadangan lengkap.` Satu `BEDA`, galat, atau keluaran yang terpotong → ulangi
B2; jangan lanjut dengan cadangan harian sebagai gantinya.

Karena migrasinya hanya menambah, cadangan ini tidak dibutuhkan untuk mundur
kode (lihat "Rencana mundur") — ia untuk kejadian yang tidak terduga.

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

### Bandingkan dengan tampilan 06149ca — beda yang WAJAR, sisanya harus sama

Produksi sebelum malam ini = `06149ca`. Selain fitur tafsir, yang ikut terbit
hanya `4a8fd36` — satu kalimat di `src/lib/scoring/disc.ts`, dan tidak ada yang
lain (`git diff 06149ca 4a8fd36 --stat` = 1 berkas).

| Beda | Di layar mana | Kena hasil yang mana |
|---|---|---|
| **4a8fd36** — peringatan DISC profil datar berbunyi *"Tidak ada dimensi yang lebih sering dipilih sebagai 'Paling' daripada 'Kurang' — kode dominan diambil dari skor Line 3 tertinggi saja. …"*, menggantikan *"Tidak ada dimensi di atas titik netral pada Graph III — …"* | halaman hasil HRD, Tinjau hasil, cetak hasil sesi. **Tidak** di `/u` (halaman user tidak menampilkan peringatan) | hanya hasil DISC yang **dihitung atau dihitung ulang sesudah terbit** DAN profilnya datar (tidak satu pun selisih Paling − Kurang > 0). Kalimat tersimpan di `test_results.warnings` saat dihitung, jadi hasil lama dan salinan beku `/u` tetap kalimat lama |
| tafsir — baris versi menyebut `· tafsir versi N` | halaman hasil HRD | hanya hasil yang **dihitung sesudah terbit** (kolom versinya terisi). Hasil lama tidak menyebutnya — identik baris per baris dengan kode lama (`04-hasil-lama.spec.ts`) |
| tafsir — tombol **Norma & tafsir** (juga di baris Belbin), halaman Norma & tafsir 4 bagian, butir Kelengkapan "tafsir ≠ berkas repo" | Psikotes → Tes | — |

Data produksi 23 Okt (dibaca langsung, read-only): hasil DISC hanya satu
(kandidat sungguhan, 23 Okt) dan **tidak memuat kalimat lama maupun baru** —
jadi 4a8fd36 tidak mengubah tampilan satu pun hasil yang sudah ada. Hasil
"Uji - Audit Psikotes" di produksi berisi CFIT, Kraepelin kotak, dan PAPI —
**tanpa DISC** — jadi tidak terlihat beda karenanya.

- [ ] Buka halaman hasil HRD dan Tinjau hasil "Uji - Audit Psikotes" (PAPI,
      Kraepelin, CFIT) dan satu kandidat lama lain: **sama persis** dengan
      kemarin. Beda apa pun di luar tabel di atas → laporkan, pertimbangkan
      mundur.

## Rencana mundur

### Kapan

Halaman HRD galat sesudah langkah F, hasil tes gagal dihitung, atau kalimat
tafsir yang tampil berbeda dari yang dipakai kemarin. Yang **bukan** alasan
mundur: butir merah "tafsir ≠ berkas repo" di Kelengkapan (itu temuan untuk
disamakan).

### Caranya — KODE saja, database tidak disentuh

1. Vercel → proyek `infarm-rekrutmen` → **Deployments** → deployment
   Production SEBELUM langkah F (commit `06149ca`, `origin/main` lama) → **⋯ →
   Promote to Production** (atau **Instant Rollback** di halaman proyek).
2. Tunggu "Ready", buka `/hrd` dan satu halaman hasil.
3. **Jangan** membalik migrasi, menghapus tabel `tafsir_versi`, atau
   mengosongkan kolom `tafsir_versi_id`. Kode lama memang tidak membacanya —
   dibuktikan di staging: kode `4a8fd36` menghitung, mengirim ke user, dan
   menampilkan hasil di database yang sudah dimigrasi
   (`uji/psikotes/04-hasil-lama.spec.ts`).
4. `git push` berikutnya ke `main` menerbitkan kode baru lagi — jangan push
   sampai sebabnya ditemukan.

### Yang terjadi pada data tafsir selama mundur

| Data | Selama kode lama berjalan | Sesudah kode baru terbit lagi |
|---|---|---|
| Tabel `tafsir_versi` (versi 1 dari `tafsir:awal`, dan versi buatan layar) | tetap ada, **tidak dibaca dan tidak ditulis** | dipakai lagi apa adanya; tidak ada yang hilang |
| Kalimat yang diubah lewat layar sebelum mundur | **tidak tampil** — kode lama membaca tabel lama (PAPI/DISC/Belbin) dan berkas JSON (Kraepelin/CFIT) | berlaku lagi |
| Hasil yang dihitung kode BARU sebelum mundur | PAPI/DISC/Belbin: kalimatnya tersimpan di hasil, tampil sama. **Kraepelin/CFIT: tampil dengan kalimat berkas JSON**, bukan versi yang tercatat — beda hanya kalau versi itu sudah diubah lewat layar | kembali ke versi yang tercatat |
| Hasil yang dihitung kode LAMA selama mundur | kolom versi kosong | dibaca sebagai versi 1 = isi yang memang dipakai kode lama (tabel lama / JSON) — **tepat**, selama tabel lama tidak diubah selama mundur |
| `/u` yang dikirim selama mundur | salinan beku tanpa versi | dibaca versi 1 — tepat, alasan yang sama |
| Hitung ulang yang sedang berjalan (`HITUNG_ULANG_NORMA` terbuka) | berhenti (tombolnya tidak ada di kode lama) | "Lanjutkan" muncul lagi |

Dua hal yang harus dihindari SELAMA mundur, karena kode lama masih bisa
melakukannya: (1) menjalankan `import:papi`, `import:belbin`, atau
`import:disc-profiles` versi lama — itu menulis tabel lama sehingga hasil
yang dihitung selama mundur tidak lagi sama dengan versi 1; (2) mengubah
`prisma/data/kraepelin-interpretasi.json` / `cfit-kategori.json` lalu deploy —
alasan yang sama.

### Kalau database memang harus dipulihkan

Hanya untuk kerusakan data, bukan untuk mundur kode. PITR **tidak ada**; urutan
pegangannya seperti di B2: **dump B2 dulu**, cadangan harian 00:08 WIB hanya
sebagai jalan terakhir (menimpa seluruh proyek, semua data hari itu hilang —
catat dulu siapa saja dari Progress rekrutmen).

#### Memulihkan tabel tertentu dari dump B2 — TERTULIS, BELUM PERNAH DIJALANKAN

⛔ Setiap langkah yang menulis ke produksi butuh kata "jalankan" tersendiri.
Dump B2 hanya berisi ketujuh tabel, dan **tidak memuat kolom
`tafsir_versi_id`** (dibuat sebelum migrasi). Ketujuh tabel saling dirujuk
foreign key (`hasil_terkirim` → `test_results` → `norm_tables`/
`test_definitions`, juga dari `review_logs`, `test_attempts`, dll.), jadi
**jangan** `TRUNCATE` lalu restore utuh — yang dipulihkan BARIS, lewat schema
sementara.

Variabel di bawah: `PGBIN=C:/Users/LENOVO/pgsql-klien/pgsql/bin`,
`DUMP=<berkas B2>`, `T=<nama tabel>`, `URL=<DIRECT_URL tanpa sandi>`, sandi
lewat `PGPASSWORD` (jangan diketik di baris perintah).

1. Lihat isi dump (baca saja):
   `"$PGBIN/pg_restore" --list "$DUMP"`
2. Keluarkan data satu tabel ke teks (lokal, tidak menyentuh database):
   `"$PGBIN/pg_restore" --data-only -t $T -f C:/Users/LENOVO/cadangan-infarm/pulih-$T.sql "$DUMP"`
   lalu ganti sasaran `COPY public.$T` → `COPY pulih.$T` di berkas itu (baris
   COPY menyebut kolomnya satu per satu, jadi kolom baru tidak mengganggu).
3. ⛔ Buat tempat sementara di produksi:
   ```sql
   CREATE SCHEMA pulih;
   CREATE TABLE pulih.<T> (LIKE public.<T> INCLUDING DEFAULTS);  -- tanpa FK
   ```
   lalu muat: `"$PGBIN/psql" "$URL" -v ON_ERROR_STOP=1 -f .../pulih-$T.sql`
4. Bandingkan (baca saja) — baris yang hilang / berubah:
   ```sql
   SELECT id FROM pulih.<T> EXCEPT SELECT id FROM public.<T>;   -- hilang
   SELECT p.id FROM pulih.<T> p JOIN public.<T> q USING (id)
    WHERE (p.<kolom1>, p.<kolom2>, …) IS DISTINCT FROM (q.<kolom1>, q.<kolom2>, …);
   ```
   Sebut kolom yang ada di dump saja: `LIKE` ikut menyalin kolom
   `tafsir_versi_id`, yang di `pulih` selalu NULL — membandingkannya membuat
   setiap hasil baru terbaca "berubah".
   Tulis daftarnya dan putuskan baris mana yang dikembalikan — baris yang
   ditambahkan SESUDAH B2 (hasil tes baru) **tidak** ada di dump dan tidak
   boleh ikut terhapus.
5. ⛔ Kembalikan hanya baris terpilih, dalam satu transaksi:
   ```sql
   BEGIN;
   INSERT INTO public.<T> (<kolom di dump>)
     SELECT <kolom di dump> FROM pulih.<T> WHERE id IN (...)
     ON CONFLICT (id) DO UPDATE SET <kolom> = EXCLUDED.<kolom>, ...;
   -- periksa jumlah baris yang tersentuh, lalu COMMIT atau ROLLBACK
   COMMIT;
   ```
   `tafsir_versi_id` tidak disebut → baris lama tetap/menjadi NULL = versi 1,
   artinya sama dengan sebelum migrasi.
6. ⛔ Bereskan: `DROP SCHEMA pulih CASCADE;` lalu `npm run cek:rls` (harus
   BERES) dan `npm run cek:konsistensi`.

## Lain-lain

- Versi tafsir tidak pernah dihapus aplikasi. Versi yang keliru diganti dengan
  versi baru (layar atau `import:tafsir … --produksi`), bukan dihapus.
- Sesudah ini, **setiap skrip yang menulis ke produksi wajib `--produksi`**,
  dan `reset:*` tidak bisa ke produksi sama sekali.

## Catatan pemasangan — 23 Oktober 2026, SELESAI

Dipasang siang hari (rencana awal malam). Commit terbit: **`9e88bd5`**
(`06149ca..9e88bd5`). Jam WIB.

| Langkah | Jam | Hasil |
|---|---|---|
| A | ±11.05 | typecheck bersih · 21 `cek:*` & 6 `verify:*` lolos · `build` sukses |
| B | ±11.13 | 1 migrasi belum terpasang (`20261101090000_tafsir_berversi`), tanpa drift; checksum: 41 cocok LF · 5 cocok CRLF · 1 dipasang manual (Agustus) · 0 berbeda |
| B2 | 11.15.47 | ketujuh tabel cocok; `C:/Users/LENOVO/cadangan-infarm/cadangan-sebelum-tafsir-20261023T041547Z.dump` (64.837 byte); jumlah baris diperiksa ulang sebelum C — tidak berubah |
| C ⛔ | 11.18.51 | `db:deploy` menerapkan migrasi; `cek:rls` BERES |
| D | ±11.19 | kelima tes SAMA dengan berkas repo, tanpa masalah |
| E ⛔ | 11.20.33 | lima versi 1 (aktif, `BERKAS_REPO`); `test_results` versi kosong 11/11, `hasil_terkirim` 3/3 |
| pra-F | 11.21 | sesi psikotes berjalan / aktif 30 menit terakhir: 0 |
| F ⛔ | 11.23.00 | push `9e88bd5`; Vercel Production Ready |
| G | ±12.20 | `periksa:norma` SAMA (4 norma) · `cek:konsistensi` BERES · importer tanpa `--produksi` ditolak (exit 2) · butir layar 1–6 diperiksa HRD: sesuai |

Nama folder migrasi bertanggal 1 November dipertahankan dengan sengaja (aturan
"migrasi baru berurut sesudah `20261031120000`"); migrasi berikutnya dinamai
sesudah `20261101090000`.
