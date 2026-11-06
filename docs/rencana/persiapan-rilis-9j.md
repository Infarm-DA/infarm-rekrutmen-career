# Persiapan rilis 9j — tab Interview digabung (RILIS 2)

Disusun 4 November 2026, dilengkapi 5 November 2026 sesudah Tahap 10. Branch
`interview-ringkas` (worktree "Rekrutmen Infarm - interview"). Keputusan:
`docs/keputusan-alur-ui-2026-10.md` bagian 9j; rencana: `docs/rencana/rencana-9j-interview.md`.
Ringkasan untuk HRD: `docs/perubahan-untuk-hrd-rilis-2.md`.

**Migrasi rilis 2 hanya SATU**: `20261112090000_interview_gabung` (kolom jadwal Online/Offline,
saluran undangan, tanda tidak hadir, tabel `jadwal_interview_riwayat`, nilai enum
`JenisSurat.PEMBATALAN_INTERVIEW`). Tahap 2–10 tidak menambah migrasi.

Centang tiap butir saat selesai. **Urutan bagian = urutan kerja.**

## ⚠ PERINGATAN RILIS — baca sebelum apa pun (pemilik, 4 November 2026)

**a. DUA RILIS TERPISAH, TIDAK BOLEH BERSAMAAN.** Ini rilis 2.
- Rilis 1 = `progress-rekrutmen-ringkas` (migrasi `alasan_mundur`, `alur_gabung`) — daftarnya
  `docs/rencana/persiapan-rilis-9i.md`.
- Rilis 2 (berkas ini) **paling cepat beberapa hari sesudah rilis 1 dipakai HRD tanpa
  masalah**, dan branch ini **baru boleh di-merge setelah branch ringkas ada di `main`**.
- Migrasi produksi rilis 2: `20261112090000_interview_gabung`, dipasang SEBELUM merge.

**b. BACKUP DATABASE PRODUKSI WAJIB** sebelum memasang migrasi — langkah pertama bagian 4.

**c. Cek ulang** `typecheck` + semua `cek:*` di branch ini sesudah rebase ke `main`.

**d. Uji menyeluruh sendiri di staging** sebelum merge (bagian 1), termasuk screenshot
pembanding dengan mockup.

**e. Kandidat yang sedang berjalan saat rilis** — bagian 3 dan `scripts/pra-rilis-9j.ts`.

**f. Pemberitahuan ke HRD sebelum deploy** — bagian 5, wajib dicentang.

**g. Waktu rilis**: saat sepi (bukan saat HRD mengirim undangan atau menjadwalkan interview),
dan pemilik harus bisa mengecek produksi sesudahnya. Rollback kode lewat Instant Rollback
Vercel (bagian 7); migrasi tidak ikut mundur tetapi aman untuk kode lama.

## Peran

| Singkatan | Siapa | Yang dipegang |
|---|---|---|
| **Anda** | pemilik aplikasi | keputusan, semua perintah ke PRODUKSI, perintah merge/push |
| **HRD** | tim rekrutmen | menerima pemberitahuan, cek layar sesudah rilis |
| **CC** | sesi Claude Code | uji di staging, perbaikan, skrip, laporan; merge/push HANYA atas perintah Anda |

Uji & data uji hanya di staging (surat ditahan, awalan "UJI-…", `@contoh.test`). CC tidak
menjalankan apa pun ke produksi.

---

## 0. Syarat sebelum mulai

- [ ] Rilis 1 sudah di `main` dan sudah dipakai HRD beberapa hari tanpa masalah. Tanggal rilis 1:
      `__________`.
- [ ] Branch ini di-rebase/merge dari `main` terbaru; konflik diselesaikan dan dilaporkan.

## 1. Uji menyeluruh di staging — CC

- [x] `npm run typecheck` + semua `cek:*` tanpa database (5 November 2026: tahap 511, sesi
      248, jadwal lulus, hasil-user 181, whatsapp 106, undangan 184, lowongan 118, hasil 68,
      screening 313, masuk 114).
- [x] Uji kirim tertahan (staging, surat ditahan, data "UJI-AUDIT-9J —"):
      `uji/mockup-banding/uji-kirim-jadwal.ts` (30 pemeriksaan, termasuk antrean WhatsApp
      interview) dan `uji/mockup-banding/uji-pembatalan-kalender.ts` (pembatalan kalender).
- [x] Spek Playwright yang masih memakai tab/aksi lama — disesuaikan 5 November (`58f33f9`),
      dijalankan 5–6 November kecuali yang disebut di "Hasil uji" di bawah:
  - `uji/e2e/alur-lengkap.ts` — menunggu tab `HASIL_INTERVIEW` lalu `INTERVIEW_OUTCOME`;
    ganti jadi tab `INTERVIEW` (Perlu keputusan) lalu `PINDAH_OFFERING`.
  - `uji/m2a/01-riwayat.spec.ts` — urutan riwayat `INTERVIEW>HASIL_INTERVIEW` dan
    `HASIL_INTERVIEW>OFFERING` sekarang `INTERVIEW>OFFERING`.
  - `uji/perbaikan/02-keputusan-hrd.spec.ts` — menguji `INTERVIEW_OUTCOME` FAILED; aksinya
    masih ada di route (lihat Tahap 10), harapannya tetap berlaku sampai aksinya dibuang.
  - `uji/perbaikan/03-tangkap.spec.ts` — daftar tab memuat `HASIL_INTERVIEW`.
  - `uji/screenshot/*` (survei/foto-progress/isi-data) — memakai tab lama untuk katalog.
- [x] Screenshot pembanding (`uji/hasil/mockup-banding/`, hanya di laptop): 03 tab Interview,
      04–07 jendela jadwal, 04b link per kandidat, 08–10 Tinjau hasil, 11 antrean WhatsApp,
      12–14 halaman sesi & Detail kandidat. Tabel "Mockup vs hasil" di rencana 9j.
- [x] Skenario uji end-to-end Inbox → Interview (Playwright, bagian A–G & P): lihat di bawah.
- [ ] **Kraepelin lewat layar — WAJIB sebelum rilis 1, dikerjakan pemilik/HRD di staging**
      (6 November 2026). Uji otomatis mengerjakan psikotes lewat API; Kraepelin 8 menit dengan
      aba-aba suara & tombol PINDAH belum pernah ditekan orang pada kode rilis ini.

### Hasil uji end-to-end — diterima pemilik 6 November 2026, perbaikannya diuji ulang hari itu

Staging, surat ditahan, data `UJI-E2E —`, spek `uji/e2e9j/`. Ringkasan & bukti:
`uji/hasil/e2e/index.html`, `tabel.md` (hanya di laptop).

| Bagian | Lulus | Koreksi spek (alasan tertulis) | Gagal |
|---|---|---|---|
| A Inbox | 19 | 0 | 0 |
| B Lolos CV | 22 | 0 | 0 |
| C Psikotes & Tes teknis | 38 | 3 | 0 |
| D Interview | 44 | 0 | 0 |
| E Lintas tahap | 22 | 4 | 0 |
| F Klik tombol | 7 | 0 | 0 |
| G Jatah email habis | 18 | 0 | 0 |
| P Panduan HRD 8 langkah | 11 | 0 | 0 |

4 koreksi E = baris "waktu per tahap terbalik", akibat jam interview dimundurkan langsung di
database untuk uji. **A–C & P belum diulang sesudah merge terakhir**; yang diulang: F, G, D, E, `m2a/01`.

Galat aplikasi yang ditemukan & diperbaiki: Kirim ulang undangan ikut ke penilai (`61fb68f`),
antrean WhatsApp lambat (`dc7f074`), nama di Tinjau hasil (`eb5fb09`), lowongan tes teknis saja
(`a86e1dc`), jatah email habis di semua jalur (`1f4c956` + merge `f4bacb1`), jadwal pertama menulis
"terkirim" (`2459ee2`), dua HRD (`8ef2fea`), tanda tidak hadir tetap terbuka (`6a30b0c`), pembatalan
kalender dilewati sesudah jadwal ulang gagal (`56877c0`).

### Putaran perbaikan terakhir (6 November 2026)

Tiga perubahan yang sama dengan rilis 1, ditambah jalur interview: baris yang undangannya tertahan
berlencana **"Surat tertahan · jatah habis"** di tab Interview; undangan ke penilai, jadwal ulang, dan
pembatalan kalender ikut dihitung & tertahan; antrean WhatsApp hanya memuat yang perlu dibuka.

| Kasus | Hasil |
|---|---|
| D6 Tinjau hasil | lulus. Gagal sebelumnya = galat spek: data uji menumpuk (106 baris) sehingga barisnya keluar halaman |
| D8 pembatalan kalender | lulus. Gagal sebelumnya = gangguan lingkungan: surat uji menghabiskan jatah staging |
| G1, G1b, G2, G3, G4, G5 | lulus. G2 sempat gagal = galat spek: syarat "undangan pernah dikirim" dulu dipenuhi G1 |
| W1 antrean WhatsApp, 200 butir, 5 kali | lulus: **median 1,4 detik**, lewat server 1,6 detik |
| D1–D5, D7, D9, D10 | lulus, dijalankan sekali dalam bentuk spek baru yang berdiri sendiri, di `defb9d4` (6 November 2026) |
| A–C, E, F, P | tidak diulang di putaran ini; masih memakai data bersama |

- `npm run typecheck` bersih. Seluruh `cek:*` tanpa database lolos, kecuali `cek:pengaman-skrip` 16/17
  (tanpa `.env` di folder ini — tugas Anda).
- Ke STAGING: `cek:rls` BERES; `cek:akun` ketiga akun uji bukan password bawaan; `cek:checksum-migrasi`
  56 cocok LF, 7 cocok CRLF, BERES.
- Hasil rilis 1 terakhir (`305ed3d`, `95dd105`, dan dokumennya) sudah digabung ke branch ini secara lokal,
  6 November 2026. Rollback rilis 2 hanya boleh ke deployment rilis 1 yang memuat keduanya — lihat bagian 7.
- `cek:pengaman-skrip` dari folder utama: 17 dari 17 lolos, atas kode `main` `0b7a788`.

Yang belum/tidak teruji:
- `uji/e2e/alur-lengkap.ts` tidak dijalankan: ia butuh surat dialihkan ke Gmail uji, uji ini surat ditahan.
- `uji/screenshot/foto-progress.ts`: tab Interview, Offering, Bergabung lengkap; Inbox & Lolos CV sebagian.
- `cek:pengaman-skrip` 16/17: worktree ini tanpa `.env`, sebab yang sama dengan daftar rilis 1 — tugas Anda.

Catatan: antrean WhatsApp dengan 197 butir milik satu akun butuh ±28 detik (staging, dari laptop). Layar
tetap bisa dipakai selagi menunggu; 44 butir di antaranya masih layak.

## 2. Bersihkan data uji staging — CC (atas izin Anda)

- [ ] Data "UJI-MOCKUP —", "UJI-B0 —", "UJI-AUDIT-9J —" (lowongan "Staff UJI-AUDIT-9J — Admin
      Gudang", 13 kandidat, 3 user peminta audit9j.*@contoh.test) — termasuk baris yang diubah
      langsung untuk uji: jadwal Agus/Fajar dimundurkan, jadwal Citra dikosongkan, satu baris
      pembatalan dibuat GAGAL lalu dikirim ulang. Pembersih: `uji/f1f2/bersihkan.ts` dengan
      `UJI_AWALAN` yang sesuai, atas izin Anda.

## 3. Kandidat yang sedang berjalan saat rilis — Anda (baca saja)

Rilis 2 **tidak butuh jeda** seperti rilis 1: tidak ada link kandidat yang berubah bentuk, dan
kode lama tidak membaca kolom baru. Yang berubah adalah cara kandidat yang sedang di tahap
interview DIBACA:

| Keadaan sekarang | Sesudah rilis 2 |
|---|---|
| Interview, belum dijadwalkan / terjadwal | tab Interview, keadaan yang sama |
| Tab Hasil interview (jadwal lewat, hasil belum dicatat) | tab Interview, "Perlu keputusan" |
| Hasil "Perlu interview lanjutan" | tab Interview, "Perlu keputusan" |
| Hasil "Lolos", penawaran belum disiapkan | **pindah ke tab Offering** |
| Hasil "Kandidat tidak hadir" / "Tidak lolos" yang sudah dicatat | tetap Tidak lolos |
| Rekomendasi penilai lama | dibaca dengan pilihan baru: Lolos → Lanjut, Perlu interview lanjutan → Ragu-ragu, Tidak lolos → Tidak lanjut, Tidak hadir → Kandidat tidak hadir (database tidak diubah) |
| Penilai yang sedang membuka `/u` saat deploy | kirimannya tetap diterima (route menerima kode lama, jawaban benturan 15) |
| Jadwal tanpa Online/Offline | tampil tanpa keterangan |

- [ ] Sesudah migrasi (bagian 4): `npx tsx scripts/pra-rilis-9j.ts` dari folder "- interview"
      — hanya JUMLAH, baca saja. Catat angkanya di sini: `__________`.
- [ ] Angka "Lolos, penawaran belum disiapkan" disampaikan ke HRD (bagian 5): kandidat itu akan
      muncul di tab Offering.

## 4. Migrasi produksi — Anda

- [ ] **LANGKAH PERTAMA — BACKUP DATABASE PRODUKSI (peringatan b). Tanpa ini, berhenti.**
      Pilih satu, catat tanggal & jamnya: `__________`.
      1. **Backup otomatis Supabase**: Dashboard Supabase → proyek PRODUKSI (cocokkan ref dengan
         `PRODUKSI_REF` di `src/lib/lingkungan.ts`) → **Database → Backups** → Scheduled backups.
         Backup terbaru harus **kurang dari 24 jam** dan selesai. Kalau tidak, pakai cara 2.
      2. **Backup manual** (butuh `pg_dump` PostgreSQL 15 ke atas): Dashboard → **Connect** →
         connection string *Session pooler* (port 5432) →
         `pg_dump "<connection string>" -Fc --no-owner --no-privileges -f backup-produksi-AAAAMMDD.dump`,
         lalu `pg_restore --list backup-produksi-AAAAMMDD.dump | head` (tidak kosong). Simpan di
         luar repo (data pribadi pelamar), hapus sesudah rilis dinyatakan aman.
      Backup ini hanya database; Supabase Storage tidak termasuk — migrasi ini tidak menyentuhnya.
- [ ] Salin sementara `.env` dari folder utama ke folder "- interview" (diabaikan git).
- [ ] `npx prisma migrate status` dari folder "- interview" → tepat SATU migrasi tertunda:
      `20261112090000_interview_gabung` (dua migrasi rilis 1 sudah terpasang). Database yang
      disebut = produksi. Kalau menyebut lebih dari satu: berhenti — rilis 1 belum selesai.
- [ ] `npm run db:deploy`.
- [ ] `npm run cek:checksum-migrasi -- --produksi` → cocok.
- [ ] `npm run cek:rls` → BERES (migrasi ini MEMBUAT tabel `jadwal_interview_riwayat`; RLS-nya
      dinyalakan di migrasi yang sama).
- [ ] Kode lama di produksi tetap berjalan sesudahnya (migrasi hanya menambah).

## 5. Pemberitahuan ke HRD — Anda + HRD (WAJIB sebelum deploy)

- [ ] Disampaikan DAN dikonfirmasi HRD — tanggal & siapa: `__________`. Isinya:
  - Tab **Hasil interview digabung** ke tab Interview; keadaannya terbaca di chip (Belum
    dijadwalkan · Terjadwal · Perlu keputusan · Tidak hadir).
  - "Perlu interview lanjutan" tidak ada lagi; kandidat dengan hasil itu jadi "Perlu keputusan".
  - Kandidat "Lolos, penawaran belum disiapkan" (jumlah dari bagian 3) pindah ke tab Offering.
  - Hasil wawancara tidak dicatat lagi di halaman sesi; "Pindahkan ke Offering", Tidak lolos,
    Cadangkan dari tab Interview / Tinjau hasil.
  - Pilihan penilai di `/u` berganti nama (Lanjut · Ragu-ragu · Tidak lanjut · Kandidat tidak
    hadir); penilaian lama tetap, hanya labelnya.
  - Kandidat keluar (Mundur/Tidak lolos/Cadangkan) membatalkan undangan kalender penilai.
  - Jadwal satu atau banyak kandidat dari satu jendela; Online/Offline wajib berisi link/alamat;
    jatah email ditampilkan sebelum kirim; link bisa berbeda per kandidat.
  - Undangan lewat WhatsApp masuk **antrean WhatsApp** (tetap ada walau halaman ditutup).
  - Jadwalkan ulang mencatat jadwal lama & tanda tidak hadir di riwayat; penilai menerima
    "Perubahan jadwal".
  - Tinjau hasil → tab Penilaian interview + tombol keputusan di bawah jendela.
  - Halaman sesi untuk Offering & Bergabung; dibuka lewat Detail kandidat.
  - Naskah lengkap untuk diteruskan: `docs/perubahan-untuk-hrd-rilis-2.md`.

## 6. Merge & deploy — CC atas perintah Anda

- [ ] Cek ulang (peringatan c): `npm run typecheck` + semua `cek:*` tanpa database, di branch
      ini sesudah rebase ke `main`.
- [ ] Waktu rilis (peringatan g): saat sepi; Anda bisa mengecek produksi sesudahnya.
- [ ] `npm run build` lulus (hentikan `dev:staging` lebih dulu).
- [ ] Merge `interview-ringkas` ke `main`, `npm run typecheck` di `main`.
- [ ] Push `main` → pantau build Vercel sampai "Ready". Catat id deployment sebelumnya.

## 7. Cara rollback

**Migrasi tidak ikut mundur** — kolom & tabel baru tetap ada, kode lama mengabaikannya.

- [ ] Kode: Vercel → Deployments → deployment produksi sebelumnya → **Instant Rollback**. Revert
      commit merge di `main` sebelum push berikutnya.
- [ ] **Database**: TIDAK perlu dipulihkan dari backup untuk rollback kode. Backup bagian 4 hanya
      dipakai kalau migrasinya sendiri gagal di tengah (`prisma migrate status` menyebut
      "failed") — hubungi CC dulu sebelum memulihkan, karena memulihkan menghapus semua yang
      ditulis HRD sesudah backup.
- [ ] Data yang ditulis kode baru dan bagaimana kode lama membacanya:
  - jenis Online/Offline, saluran undangan, tanda tidak hadir, riwayat jadwal — diabaikan;
  - kandidat yang dipindah ke Offering lewat "Pindahkan ke Offering" tercatat hasil Lolos —
    kode lama membacanya "lolos, penawaran belum disiapkan" (tab Hasil interview);
  - kandidat yang Tidak lolos / Cadangan dari tab Interview — sama seperti di kode lama;
  - penilaian yang dikirim sesudah rilis tersimpan dengan kode lama — terbaca normal;
  - **butir antrean WhatsApp interview** (`kiriman_kandidat` jenis UNDANGAN_INTERVIEW,
    DISIAPKAN_WA): kode lama MENAWARKANNYA di antrean dengan pesan KOSONG. Sebelum memakai
    kode lama, beri tahu HRD untuk tidak membuka butir "undangan interview" di antrean, atau
    tandai butirnya selesai (perintah SQL di bawah, ke produksi oleh Anda):
    `UPDATE kiriman_kandidat SET status = 'DIBUKA_WA' WHERE jenis = 'UNDANGAN_INTERVIEW' AND status = 'DISIAPKAN_WA';`
    (catatannya jadi "dibuka" tanpa dibuka — tulis di catatan rilis);
  - baris `PEMBATALAN_INTERVIEW` di Surat belum terkirim: kode rilis 1 yang memuat `305ed3d` tidak
    menampilkannya dan halamannya tetap terbuka; barisnya tampil lagi kalau rilis 2 dinaikkan lagi.
    **Tanpa commit itu seluruh halaman Surat belum terkirim gagal dibuka** (terbukti di staging);
  - lencana surat tertahan: tanpa `95dd105`, satu baris jenis baru itu juga mematikan Progress rekrutmen.
- [ ] **Rollback rilis 2 hanya boleh ke deployment rilis 1 yang memuat `305ed3d` dan `95dd105`**
      (keduanya sudah ada di branch `progress-rekrutmen-ringkas`). Periksa commit deployment-nya di
      Vercel sebelum menekan Instant Rollback; deployment produksi yang lebih lama tidak aman.
- [ ] Lebih disukai memperbaiki maju kalau masalahnya bisa diatasi hari itu juga.

## 8. Sesudah rilis — HRD + Anda

- [ ] Cek layar produksi: tab Interview (chip & kolom Jadwal interview), Tinjau hasil → Penilaian
      interview, tab Offering memuat kandidat dari bagian 3, `/u` penilai di ponsel.
- [ ] `npx tsx scripts/pra-rilis-9j.ts` sekali lagi (angka "Lolos tanpa penawaran" kini dibaca
      dari tab Offering).
- [ ] Hapus `.env` dari folder "- interview" dan backup manual (kalau ada) sesudah rilis aman.
