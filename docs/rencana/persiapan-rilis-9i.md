# Persiapan rilis 9i — alur gabung psikotes & tes teknis

Disusun 31 Oktober 2026, sesudah Tahap 10. Branch `progress-rekrutmen-ringkas`
(worktree "Rekrutmen Infarm - ringkas"). Keputusan yang dirujuk: `docs/keputusan-alur-ui-2026-10.md`
bagian 9i (butir 1–31) dan strategi rilis A; rencana: `docs/rencana/rencana-9i-psikotes-tes-teknis.md`.

Centang tiap butir saat selesai. **Urutan bagian = urutan kerja**; jangan melompat ke
bagian berikutnya sebelum "Syarat lanjut" bagian itu terpenuhi.

## Peran

| Singkatan | Siapa | Yang dipegang |
|---|---|---|
| **Anda** | pemilik aplikasi | keputusan, semua perintah ke PRODUKSI (migrasi, skrip baca), perintah merge/push |
| **HRD** | tim rekrutmen | jeda pengiriman link, menuntaskan kandidat alur lama, menyunting template, cek layar |
| **CC** | sesi Claude Code | uji di staging, perbaikan, skrip, laporan; merge/push HANYA atas perintah Anda |

Aturan yang berlaku di seluruh berkas ini:
- Uji & data uji **hanya di staging**; surat staging ditahan/dialihkan. Data uji memakai awalan
  "UJI-…" dan alamat `@contoh.test`.
- Semua yang menyentuh produksi dijalankan **Anda**; CC tidak menjalankan apa pun ke produksi.
- Migrasi branch ini **hanya menambah** kolom yang boleh kosong — aman dipasang sebelum kodenya.

---

## 1. Uji menyeluruh di staging — CC

Server: `npm run dev:staging -- --port 3300` dari folder "- ringkas" (uji manual), atau server
uji milik masing-masing skrip (`uji:alur` membangun & menjalankan sendiri di :3100).

### 1a. Sesuaikan skrip uji lama
- [ ] Audit semua spek Playwright yang masih memakai **alur lama**: tab "Tes teknis" sebagai
      tahap kirim, "Kirim tautan ujian" bertoken `/s/`, centang "Terima psikotes" / "Terima tes
      teknis" terpisah, tab Pemetaan, tanggal di "Satu tes lagi". Yang sudah diketahui:
      `uji/e2e/alur-lengkap.ts`, `uji/screenshot/isi-data.ts` (menerbitkan tautan ujian terpisah).
      Selektor "Mulai tes sekarang" sudah diganti (`4542294`).
- [ ] Tambahkan skenario alur gabung untuk ketiga kombinasi lowongan (psikotes saja · psikotes +
      tes teknis · tes teknis saja): kirim link → data diri → psikotes → tes teknis → Tinjau
      hasil → Pindahkan ke Interview; lalu Kirim hasil ke user dan buka `/u`.
- [ ] `npm run typecheck` bersih (termasuk `uji/`, yang ikut diperiksa `next build`).

### 1b. Jalankan
- [ ] Semua `cek:*` yang relevan 0 gagal (minimal: tahap, sesi, undangan, whatsapp, surat,
      screening, profil, hasil-user, lowongan, durasi, masuk, simulasi, video).
- [ ] `npm run uji:alur` (data staging yang ada; `--isi-ulang` hanya kalau Anda mengizinkan
      staging dikosongkan).
- [ ] `npm run uji:e2e` dan spek `uji/psikotes/*` yang relevan.
- [ ] `cek:konsistensi` ke staging: `npx tsx uji/m1/konsistensi-staging.ts` — bagian 13
      (tes teknis alur gabung) harus bersih. Temuan lama yang sudah tercatat (template email
      Undangan interview tanpa `{{rincian}}`, 9h butir 6) boleh tetap ada.
- [ ] Gladi skrip pra-rilis: `npx tsx scripts/pra-rilis-9i.ts --staging` (angkanya mencerminkan
      data alur lama di staging — yang dilihat: skripnya berjalan dan sesi gabung tidak terhitung).

### 1c. Katalog screenshot sesudah & perbandingan
- [ ] Ambil katalog **sesudah** dengan skrip `uji/screenshot/*` (isi data → foto per area →
      `npx tsx uji/screenshot/susun-laporan.ts`), simpan terpisah dari katalog sebelum.
      Katalog **sebelum** ada di folder utama: `Rekrutmen Infarm/uji/hasil/screenshot/`
      (diabaikan git — jangan ditimpa).
- [ ] Bandingkan per halaman; laporkan setiap perbedaan yang **tidak** berasal dari keputusan
      9i (butir 1–31) sebagai temuan.

### 1d. Uji manual yang belum dicoba (bisa lewat Playwright atau dicoba Anda)
- [ ] **K1 — pencabutan "Hasil tes"**: hapus centang user di Rincian lowongan → penegasan
      menyebut jumlah tautan → tautan `/u` yang tidak menyisakan bagian apa pun mati; centang
      kembali tidak menghidupkannya.
- [ ] **Daftar tes selalu terbaru** setelah formulir data diri disimpan (tanpa muat ulang manual),
      dan setelah "Kembali ke daftar tes" / "Lanjut ke tes berikutnya".
- [ ] **Pita judul "TES PSIKOTES" / "TES TEKNIS"** di panel informasi lowongan gabungan.
- [ ] **Halaman "Terkirim" berlogo & rata tengah** — setelah tes teknis (`/t/…/tes-teknis`) dan
      setelah tautan prescreening/formulir `/s/`.
- [ ] Gulir halaman tidak tersangkut setelah jendela bertumpuk ditutup (Tinjau hasil → Tidak lolos).

**Syarat lanjut:** semua di atas lolos atau temuannya sudah diperbaiki & diuji ulang; laporan
uji diserahkan ke Anda.

---

## 2. Bersihkan data uji staging — CC (atas izin Anda)

Pilih satu (keputusan 9i butir 24: pembersihan di akhir, sebelum/sesudah uji menyeluruh):
- [ ] **Hapus data UJI-AUDIT-B6 saja**: `npx tsx uji/hasil/audit-b6/bersihkan.ts` (lihat dulu),
      lalu `--hapus`. Skrip ini lokal (folder `uji/hasil/` diabaikan git) dan ditulis sebelum
      Tahap 6–9 — **CC memeriksa & melengkapinya dulu** untuk tes teknis bersesi, user peminta
      "UJI-AUDIT-B6 — Pak Uji", dan tautan `/u`-nya. Data lain harus sama sebelum & sesudah.
- [ ] **atau isi ulang staging**: `npm run seed:staging -- --dari-nol` lalu
      `npm run staging:salin-psikotes -- --tulis` (dan `staging:salin-pengaturan` bila perlu).
      Menghapus SEMUA data staging, termasuk katalog data "Contoh SS …".
- [ ] Data uji lain dari skrip uji (UJI-OTOMATIS, UJI-M1, dst.) dibersihkan dengan pembersih
      masing-masing (`uji/f1f2/bersihkan.ts` + `UJI_AWALAN`/`UJI_EMAIL`, `uji/audit/bersihkan.ts`).

---

## 3. Jeda pengiriman link psikotes — HRD + Anda

Strategi rilis A: **tidak ada masa peralihan** — saat rilis tidak boleh ada kandidat di tengah
alur lama psikotes/tes teknis.

- [ ] Tetapkan tanggal mulai jeda bersama HRD. Lama jeda **paling sedikit masa berlaku link
      (bawaan 7 hari) + waktu meninjau hasilnya**.
- [ ] Selama jeda: **tidak** mengirim link psikotes maupun tautan tes teknis alur lama —
      termasuk lewat Input lamaran tahap Psikotes.
- [ ] Kandidat boleh dipindahkan seperti biasa, **termasuk ke tab Psikotes**: yang di sana
      "Belum dikirim" (tanpa sesi tes & tanpa tautan `/s/`) hanya INFO di skrip pra-rilis
      (keputusan 31 Oktober 2026) — mereka tidak membawa data alur lama dan sesudah rilis
      cukup dikirimi link gabung. Yang **tidak** boleh: mengirim link. Kandidat di tab
      "Tes teknis (alur lama)" — termasuk yang belum dikirimi tautan — tetap penghalang.
- [ ] HRD menuntaskan semua kandidat di tab Psikotes dan Tes teknis produksi: tinjau hasil →
      Pindahkan ke Interview / Cadangan / Tidak lolos; putuskan jawaban tes teknis yang masuk;
      buka atau buang antrean WhatsApp undangan psikotes/tes teknis.
- [ ] Link yang belum dikerjakan dibiarkan kedaluwarsa, atau kandidatnya diputuskan.

**Syarat lanjut:** HRD menyatakan tab Psikotes & Tes teknis produksi kosong.

---

## 4. Migrasi produksi — Anda

Dua migrasi, **berurutan**: `20261110090000_alasan_mundur` lalu `20261111090000_alur_gabung`
(keputusan HRD 31 Oktober 2026). Keduanya hanya menambah kolom yang boleh kosong; kode lama di
produksi tetap berjalan sesudahnya. Staging sudah terpasang.

Dipasang **sebelum** skrip pra-rilis (bagian 5), karena skrip branch ini membaca kolom baru
`test_sessions.alur`.

- [ ] Pastikan cadangan database Supabase terbaru ada (Dashboard → Database → Backups).
- [ ] Salin sementara `.env` dari folder utama ke folder "- ringkas" (file ini diabaikan git).
      Folder "- ringkas" yang memuat kedua berkas migrasinya; `main` belum.
- [ ] `npx prisma migrate status` dari folder "- ringkas" → harus menyebut tepat dua migrasi
      tertunda, keduanya di atas, dan database yang disebut = produksi.
- [ ] `npm run db:deploy` dari folder "- ringkas". Prisma memasang menurut urutan nama, jadi
      `alasan_mundur` lebih dulu.
- [ ] `npm run cek:checksum-migrasi -- --produksi` → cocok.
- [ ] `npm run cek:rls` → BERES (migrasi ini tidak membuat tabel, jadi seharusnya tidak berubah).
- [ ] Biarkan `.env` di folder "- ringkas" sampai bagian 5 selesai, lalu **hapus**.

---

## 5. Skrip pra-rilis ke produksi (baca saja) — Anda

Dari folder "- ringkas" (dengan `.env` produksi dari bagian 4). Keduanya mencetak **ref
database** — cocokkan dengan `PRODUKSI_REF` di `src/lib/lingkungan.ts` sebelum membaca angkanya.

- [ ] `npx tsx scripts/pra-rilis-9i.ts` → **semua butir PENGHALANG = 0** (kode keluar 0). Butir
      INFO dibaca: Cadangan dari tahap tes (bisa ditarik ke alur baru), Mengundurkan diri dan
      Tidak lolos dari tahap tes (tidak bisa kembali ke alur lama).
- [ ] `npx tsx scripts/hitung-izin-hasil.ts` → **centang_berbeda = 0** (keputusan B; 30 Okt: 0).
      Kalau tidak 0: berhenti dan laporkan — izin gabungan membaca user bercentang separuh
      sebagai TIDAK menerima hasil tes.
- [ ] Hapus `.env` dari folder "- ringkas".

**Syarat lanjut:** kedua skrip memenuhi angkanya. Kalau tidak, kembali ke bagian 3.

---

## 6. Merge & deploy — CC atas perintah Anda

- [ ] Di folder "- ringkas": `npm run typecheck` bersih; hentikan `dev:staging`, lalu
      `npm run build` lulus (build mematikan server dev yang memakai folder `.next` yang sama).
- [ ] Merge `progress-rekrutmen-ringkas` ke `main` (tanpa memaksa; konflik diselesaikan dan
      dilaporkan), `npm run typecheck` di `main`.
- [ ] Push `main` → Vercel membangun produksi (hanya `main` yang dibangun). Pantau log build
      sampai "Ready".
- [ ] Catat id deployment sebelumnya (tab Deployments) untuk rollback.

---

## 7. Cara rollback

**Migrasi TIDAK ikut mundur.** Kolom `test_sessions.alur`, `screening_submissions.test_session_id`,
dan kolom alasan mundur tetap ada; kode lama mengabaikannya, jadi kode lama tetap bisa berjalan.

- [ ] **Kode**: Vercel → Deployments → deployment produksi sebelumnya → "Instant Rollback" /
      "Promote to Production". Tidak perlu build ulang. Sesudah itu `main` di GitHub masih berisi
      kode baru — revert commit merge-nya sebelum push berikutnya, supaya tidak terbit lagi.
- [ ] **Data yang ditulis kode baru tetap ada**, dan kode lama tidak tahu cara memprosesnya:
  - sesi alur gabung (`alur = 'GABUNG'`) yang sudah terbit — kandidatnya tidak bisa membuka tes
    teknis lewat `/t/…/tes-teknis` (halaman itu tidak ada di kode lama). HRD menghubungi
    kandidat tersebut; tes teknisnya bisa dikirim ulang lewat alur lama;
  - **template "Undangan psikotes & tes teknis" yang sudah disunting memakai `{{isi_tes}}` /
    `{{aturan_waktu}}` DITOLAK kode lama** (penanda tak dikenal) — undangan psikotes tidak bisa
    dikirim sampai teksnya dikembalikan: ganti `{{isi_tes}}` dengan "tes psikotes" dan baris
    `{{aturan_waktu}}` dengan kalimat lama;
  - izin user: kode lama membaca dua centang terpisah — tetap sama nilainya (ditulis sama),
    jadi tidak ada perubahan.
- [ ] Karena rollback meninggalkan data yang menggantung, **lebih disukai memperbaiki maju**
      (perbaikan kecil + deploy) kalau masalahnya bisa diatasi dalam hari yang sama.

---

## 8. Sesudah rilis

### 8a. Template — HRD (keputusan 9i butir 25), sesaat SETELAH rilis
- [ ] Template pesan → **Undangan psikotes & tes teknis**, saluran **Email dan setiap versi
      WhatsApp**:
  - ganti "tes psikotes" pada kalimat "lolos ke tahap …" dengan `{{isi_tes}}`;
  - ganti kalimat "…karena waktunya berjalan sejak Anda menekan tombol Mulai." menjadi
    "…pastikan sambungan internet stabil." dan tambahkan baris sendiri `{{aturan_waktu}}`;
  - simpan; periksa pratinjau **ketiga kombinasi** (Psikotes + tes teknis · Psikotes saja ·
    Tes teknis saja): kalimat batas waktu hilang hanya pada "Tes teknis saja".
- [ ] Pastikan tidak ada yang tertinggal — Supabase SQL Editor (baca saja; hasil kosong = beres):
      ```sql
      select saluran, varian, aktif, coalesce(judul, '') as judul
      from template_kiriman
      where jenis = 'PSIKOTES'
        and (isi not like '%{{isi_tes}}%' or isi not like '%{{aturan_waktu}}%')
      order by saluran, varian;
      ```
- [ ] Ingat: "Kirim ulang undangan" tetap memakai teks surat yang dulu terkirim (butir 28).

### 8b. Cek layar produksi — HRD + Anda
- [ ] Progress rekrutmen: tab **"Psikotes & Tes teknis"** tampil; tab "Tes teknis (alur lama)"
      tidak tampil (kosong); chip lencana berfungsi.
- [ ] Rincian lowongan: centang "Terima hasil" tinggal **Prescreening** dan **Hasil tes**.
- [ ] Kirim link ke satu kandidat sungguhan pertama (atau kandidat percobaan HRD dengan alamat
      infarm) per kombinasi lowongan yang ada; periksa surat, halaman `/t` (panel sesuai
      kombinasi, tanpa tanggal), tombol "Mulai tes sekarang".
- [ ] Kandidat pertama yang menyelesaikan psikotes + tes teknis: Tinjau hasil satu jendela,
      Pindahkan ke Interview, Kirim hasil ke user → `/u` berisi psikotes + tes teknis.
- [ ] Halaman Kandidat → Waktu per tahap: baris "Psikotes & Tes teknis" terbaca; angka data
      lama tidak berubah (dibuktikan di staging 31 Oktober: identik).
- [ ] Surat belum terkirim: tidak ada kegagalan baru.

### 8c. Pemeriksaan data — Anda (baca saja)
- [ ] `npm run cek:konsistensi` ke produksi (dari folder utama sesudah merge) → bagian 13 bersih.
- [ ] Ulangi beberapa hari kemudian, sesudah kandidat alur gabung pertama selesai.

---

## 9. Pembagian tugas (ringkas)

| Bagian | Anda | HRD | CC |
|---|---|---|---|
| 1. Uji menyeluruh staging | menerima laporan; mencoba uji manual 1d bila ingin | — | menyesuaikan & menjalankan uji, katalog screenshot, laporan |
| 2. Bersihkan staging | memberi izin & memilih cara | — | memeriksa skrip pembersih, menjalankannya |
| 3. Jeda link psikotes | menetapkan tanggal bersama HRD | menjeda, menuntaskan kandidat alur lama | — |
| 4. Migrasi produksi | menjalankan `db:deploy`, cek checksum & RLS | — | menyiapkan perintah bila diminta |
| 5. Skrip pra-rilis | menjalankan, membaca angka | memastikan tab kosong | membaca hasil bila dikirim |
| 6. Merge & deploy | memberi perintah | — | build, merge, push, pantau |
| 7. Rollback (bila perlu) | memutuskan & menekan rollback Vercel | mengembalikan template | revert commit, perbaikan maju |
| 8. Sesudah rilis | `cek:konsistensi` produksi | menyunting template, cek layar | menindaklanjuti temuan |
