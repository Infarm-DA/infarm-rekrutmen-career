# Persiapan rilis 9j — tab Interview digabung (RILIS 2)

Disusun 4 November 2026, saat pembangunan baru sampai Tahap 1 (migrasi). Branch
`interview-ringkas` (worktree "Rekrutmen Infarm - interview"). Keputusan:
`docs/keputusan-alur-ui-2026-10.md` bagian 9j; rencana: `docs/rencana/rencana-9j-interview.md`.
**Berkas ini dilengkapi sesudah Tahap 10 selesai** — butir yang bergantung pada tahap yang
belum dibangun ditandai "(menyusul)".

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

## 1. Uji menyeluruh di staging — CC (menyusul, sesudah Tahap 10)

- [ ] `npm run typecheck` + semua `cek:*` tanpa database.
- [ ] Spek Playwright yang menyentuh interview disesuaikan dengan tab gabung (menyusul — daftar
      speknya disusun saat Tahap 10).
- [ ] Screenshot pembanding semua layar yang berubah vs mockup (`uji/hasil/mockup-banding/`),
      beserta tabel "Mockup vs hasil" — dikumpulkan dari tiap tahap layar.
- [ ] Skenario manual: jadwal massal (email + antrean WhatsApp + di luar aplikasi), Jadwalkan
      ulang, Tandai/Hapus tanda tidak hadir, Pindahkan ke Offering, Tidak lolos massal,
      pembatalan kalender saat keluar, `/u` penilai di ponsel.
- Hasil: (menyusul)

## 2. Bersihkan data uji staging — CC (atas izin Anda)

- [ ] Data "UJI-MOCKUP —", "UJI-B0 —", "UJI-AUDIT-9J —" dan data uji 9j lainnya (menyusul).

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
  - (menyusul: perubahan lain dari Tahap 4–9)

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
- [ ] Data yang ditulis kode baru dan tidak dibaca kode lama (menyusul — dilengkapi per tahap):
  - jenis Online/Offline, saluran undangan, tanda tidak hadir, riwayat jadwal — diabaikan;
  - kandidat yang dipindah ke Offering lewat "Pindahkan ke Offering" tercatat hasil Lolos —
    kode lama membacanya "lolos, penawaran belum disiapkan" (tab Hasil interview);
  - penilaian yang dikirim sesudah rilis tersimpan dengan kode lama — terbaca normal.
- [ ] Lebih disukai memperbaiki maju kalau masalahnya bisa diatasi hari itu juga.

## 8. Sesudah rilis — HRD + Anda

- [ ] Cek layar produksi: tab Interview (chip & kolom Jadwal interview), Tinjau hasil → Penilaian
      interview, tab Offering memuat kandidat dari bagian 3, `/u` penilai di ponsel.
- [ ] `npx tsx scripts/pra-rilis-9j.ts` sekali lagi (angka "Lolos tanpa penawaran" kini dibaca
      dari tab Offering).
- [ ] Hapus `.env` dari folder "- interview" dan backup manual (kalau ada) sesudah rilis aman.
