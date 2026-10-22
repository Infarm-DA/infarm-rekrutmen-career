# Daftar periksa audit — seluruh rencana Oktober 2026

Disusun 22 Oktober 2026 dari percakapan perencanaan di claude.ai. Rincian tiap butir
ada di tiga berkas prompt di folder ini:

- `prompt-claude-code.md` — Tahap 1–6 + Revisi A
- `prompt-halaman-penunjang.md` — H1–H6, Revisi B, H7a, H7b
- `prompt-pasca-launch.md` — P1–P4

Keputusan resmi ada di `docs/keputusan-alur-ui-2026-10.md` (versi di repo yang berlaku).

Setiap butir diberi ID. Auditor menandai statusnya:
✅ sesuai · 🟡 sebagian · ❌ belum ada · ⚠️ ada tapi berbeda dari rencana ·
⛔ sengaja tidak dibangun (dibatalkan/ditunda) · ❓ tidak bisa dipastikan

---

## 0. Keputusan yang membatalkan rencana lebih awal

Butir yang dibatalkan di sini **jangan ditandai ❌**. Yang diperiksa adalah keputusan
TERAKHIR-nya.

| Rencana lama | Diganti oleh (berlaku) |
|---|---|
| Kunci jawaban pilihan ganda prescreening (Tahap 2 butir 3) | Dibatalkan (Revisi A). Kalau sudah terbangun, biarkan sebagai milik mode "lewat aplikasi" |
| Halaman /s/: jawaban tetap tersimpan walau SoW ditolak (Tahap 2 butir 5) | Dibatalkan (Revisi A) |
| SoW di dalam tautan /s/, persetujuan otomatis | SoW di Google Docs; HRD mencatat setuju/tidak lewat Catat keputusan (Revisi A) |
| Tautan SoW diketik di template WA (Revisi A) | Tautan disimpan di `positions.sow_url`, dipakai lewat `{{sow}}` (H1) |
| Template prescreening umum sebagai cadangan (mockup TP-Prescreening, keputusan 9a) | TIDAK ADA template prescreening umum; khusus per lowongan (Revisi A, H3) |
| Lowongan tanpa template prescreening = tanpa prescreening, Lolos CV dilewati (Revisi A) | Lowongan yang memasang prescreening tapi belum punya template TIDAK melompati Lolos CV; kandidat diberi lencana "template prescreening belum ada" (P1 butir 4). **Periksa mana yang sebenarnya dibangun** |
| Lowongan dengan SoW tanpa prescreening → tautan SoW saja | Hanya prescreening yang menentukan Lolos CV dilewati; SoW bukan syarat apa pun |
| Tombol "Kirim link tes" di tab Lolos CV | Pindah ke tab Psikotes (Tahap 2) |
| "Jadwalkan interview langsung" dari Lolos CV (22 Sep) | Tahap yang tidak dipakai lowongan dilewati otomatis (Tahap 2) |
| Pratinjau WA tidak bisa disunting; WA link tes hanya 1 kandidat (22 Sep) | Template default + suntingan sekali pakai; antrean WA manual untuk banyak kandidat (Tahap 3) |
| Kalimat "24 jam" & "mohon tidak diteruskan" dikunci (ditolak kalau hilang) | Setelah halaman Template pesan ada: hanya PERINGATAN (H3) |
| Antrean email per jam (Tahap 5) | DITUNDA. Yang berlaku: pengiriman email > ±150 sekaligus ditolak dengan pesan jelas |
| Warna Cadangan `sky` | Cokelat tanah `#6b4e3d` |
| Lebar isi 1240px, bilah atas dua baris | Lebar 1600px, tepi 24px (16px ponsel), bilah atas satu baris (Tahap 6) |
| Menu Lowongan, Form screening, Test & norma, Simulasi psikotes | Pengaturan lowongan, Template pesan, Psikotes (H1) |
| Label "Belum screening", "Naskah ketentuan" | "Inbox", "SoW" (label saja; kunci/enum/tabel/route tetap) |
| Pengalihan alamat lama 307 | 308 di P4 — **hanya boleh setelah H7b**. Periksa urutannya |

---

## 1. Aturan lintas-tahap (harus berlaku di seluruh kode)

- X1 Rumus scoring dan `prisma/data/` tidak berubah tanpa keputusan tertulis; `verify:*` identik.
- X2 Kunci jawaban (CFIT, `weight`) tidak pernah terkirim ke browser kandidat.
- X3 Nama asli tes tidak pernah muncul di layar/pesan kandidat (hanya samaran).
- X4 Anggaran gaji tidak pernah termuat di /t, /s, /u, maupun surat (disaring di kueri).
- X5 Catatan HRD tidak pernah sampai ke kandidat maupun user peminta; formulir data diri tidak pernah ke user.
- X6 Halaman kandidat tidak memanggil server luar (font self-hosted).
- X7 WhatsApp tidak pernah terkirim otomatis.
- X8 Tidak ada warna biru dan tidak ada hex mentah di komponen (lewat token).
- X9 Satu lamaran tepat di satu tab; tab dihitung, bukan disimpan.
- X10 Aksi admin dijaga di server (route/server action), bukan hanya disembunyikan di layar.
- X11 RLS menyala di semua tabel public; anon/authenticated tanpa hak; tidak ada bucket publik.
- X12 Setiap migrasi di `prisma/migrations` tercatat di `_prisma_migrations` produksi dengan checksum cocok.

## 2. Tahap 1 — Fondasi UI (`prompt-claude-code.md`)

- T1.1 Token warna di tailwind.config sesuai bagian 8.2 keputusan; komponen tanpa hex mentah
- T1.2 Geist (dasar) + Montserrat (judul/wordmark) lewat next/font, self-hosted
- T1.3 Skala teks 8.1 (label & kepala kolom HURUF BESAR berjarak; judul huruf awal kapital)
- T1.4 Komponen bersama di `src/app/hrd/_ui/` (Tombol, Lencana, Chip, Kartu, Tabel, BilahTindakanMassal, MenuBaris, SaklarSegmen, KotakPeringatan, Ikon) — tanpa komponen ganda
- T1.5 Modal sesuai mockup, perilaku lama tetap
- T1.6 Cadangan cokelat di seluruh aplikasi
- T1.7 Runner tes kandidat: tata letak tidak berubah
- T1.8 CLAUDE.md punya bagian "UI mengikuti mockup Oktober 2026"

## 3. Tahap 2 — Alur tab & pemetaan

- T2.1 Tab "Inbox" (label saja)
- T2.2 Prescreening = jenis form di `screening_forms` (satu mesin versi)
- T2.4 Pemetaan: prescreening + mode, tes teknis, form data diri (ikut undangan interview); label SoW
- T2.6 tahap.ts: "pindah dulu, kirim di tab tujuan"; Lanjut → Psikotes "belum dikirim link"; tanpa prescreening → Lolos CV dilewati; tanpa paket tes → Psikotes dilewati; jejak pengiriman menentukan; `cek:tahap` mencakup semua kombinasi
- T2.7 Keadaan per baris + chip saringan berhitung (Lolos CV & Psikotes), dihitung server
- T2.8 Pop-up "Pindahkan ke Lolos CV": posisi wajib per kandidat, usulan subjek, WA opsional, "Terapkan ke semua", "Yang terjadi setelah disimpan"; satu komponen 1..N; tidak mengirim apa pun
- T2.9 "Kirim link psikotes" di tab Psikotes; `terbitkanLinkTes()` menolak di server tanpa keputusan Lanjut
- T2.10 Mengundurkan diri di setiap tahap, tercatat tahapnya

## 4. Revisi A — Prescreening lewat WhatsApp

- RA.1 `positions.mode_prescreening`, bawaan WHATSAPP (lowongan lama ikut)
- RA.2 Penyusun `{{pertanyaan}}` murni di `src/lib/prescreening-wa.ts`, pakai `nomorPertanyaan()`, diuji cek:*
- RA.3 Template `PRESCREENING_WA` di `template_kiriman`, khusus per lowongan
- RA.4 Kirim prescreening mode WA: WhatsApp saja, antrean manual; nomor tak terbaca → "Ubah data & posisi"; yang dicatat hanya jam dibuka + judul template
- RA.5 Keadaan baris mode WA + chip
- RA.6 Pop-up Catat keputusan; `sow_dicatat` di `screening_submissions` jenis PRESCREENING_WA; satu sumber keputusan untuk kedua mode
- RA.7 Gerbang psikotes berlaku untuk kedua mode; SoW bukan syarat
- RA.8 Tab Prescreening di Tinjau hasil psikotes (mode WA: keputusan, SoW, catatan, "jawaban ada di WhatsApp")
- RA.9 Mode "lewat aplikasi" & pustaka SoW tidak dihapus; kandidat lama dengan tautan /s/ tetap terbaca benar

## 5. Tahap 3 — Jendela kirim & template

- T3.1 Satu jendela kirim untuk 1..N, dipakai prescreening, link psikotes, penolakan
- T3.2 Tab per lowongan kalau penerima lintas lowongan
- T3.3 Pemeriksa template SATU fungsi dipakai halaman Template pesan DAN jendela kirim
- T3.4 Suntingan "pengiriman ini saja" / "perbarui default"; teks terkirim disimpan per kandidat (kecuali prescreening WA)
- T3.5 Email berurutan, gagal disebut namanya, `KonfirmasiKirim`, > ±150 ditolak
- T3.6 Antrean WA: `<a target="_blank">`, "Dibuka jam", peringatan + saran jeda, bisa dilanjutkan; pencatatan `rebuildCandidateLink()` tetap

## 6. Tahap 4 — Pop-up tinjau & Tidak lolos

- T4.1 Tinjau jawaban (mode aplikasi) memakai ulang `IsiJawabanScreening` & `NaskahTampil`
- T4.2 Tinjau hasil psikotes: tab Prescreening + per tes (nama asli + samaran); `ProfilHasil` tidak diubah; tombol Lolos menyebut tahap tujuan
- T4.3 Menu ⋯ di setiap tab: Cadangan · Mengundurkan diri · Tidak lolos | Rincian · Ubah data & posisi
- T4.4 Tidak lolos: alasan wajib bila sudah ada hasil; massal hanya untuk yang belum punya hasil; yang sedang mengerjakan tidak bisa ditolak; kabar email/WA/tidak; tercatat tahap gugur

## 7. Tahap 5 — DITUNDA

- T5 Antrean email per jam: harus ⛔ (tidak dibangun). Kalau ternyata ada, laporkan.

## 8. Tahap 6 — Tampilan seluruh HRD

- T6.A Lebar 1600px/tepi 24px lewat SATU wadah bersama bilah atas + isi; paragraf ±75 karakter; pop-up tidak melebar
- T6.B Bilah atas satu baris ±56px; menu nowrap/bergulir; Pengguna/Akun saya/Keluar di menu nama; jam satu baris Geist angka tabular; `JamSekarang` tetap
- T6.C Semua halaman HRD memakai komponen bersama; /t, /s, /u: huruf, warna, tombol, kartu saja
- T6.D Tidak ada sisa hex mentah & biru

## 9. H1 — Menu & SoW

- H1.1 Menu: Kandidat · Progress rekrutmen · Surat belum terkirim · Pengaturan lowongan · Template pesan · Psikotes
- H1.2 Alamat lama dialihkan (lihat P4 untuk 308)
- H1.3 `positions.sow_url` + `bacaTautanSow()`; `{{sow}}` hanya sah di PRESCREENING_WA

## 10. H2 — Pengaturan lowongan

- H2.1 Departemen (tabel data, dropdown, tidak ikut nama lowongan)
- H2.2 Anggaran gaji rentang opsional, HRD saja, disaring di kueri (X4)
- H2.3 Rincian lowongan versi mockup MENGGANTIKAN jendela lama (kotak SoW dipindah, tidak ganda)
- H2.4 User peminta: "ikut interview" & "terima hasil" (bawaan aman untuk user lama); dipakai jendela kirim hasil & undangan
- H2.5 Pemetaan lewat jalan tulis lama (PAKET/SCREENING); status template PRESCREENING_WA ditampilkan; kartu perjalanan pelamar
- H2.6 Tab Dokumen satu tingkat (Prescreening · Tes teknis · Formulir data diri); pratinjau `{{pertanyaan}}` dari prescreening-wa.ts
- H2.7 Sub-tab Pemetaan lowongan dibuang tanpa kehilangan pengaturan
- H2.8 `PaketTahap.sow` tidak ikut menentukan tahap
- H2.9 Tidak ada judul ganda

## 11. H3 — Template pesan

- H3.1 Empat jenis: Prescreening · Undangan psikotes · Undangan interview · Tidak lolos
- H3.2 Satu tabel `template_kiriman` (template WA interview lama ikut, data tidak hilang)
- H3.3 Prescreening per lowongan tanpa umum; psikotes umum per saluran; interview variasi + default; tidak lolos satu umum (siap per tahap kelak)
- H3.4 Pemeriksa: DITOLAK = `{{link}}` hilang di undangan psikotes, nama asli tes (kata utuh, tak peka huruf), `{{sow}}` di jenis selain PRESCREENING_WA. PERINGATAN = "mohon tidak diteruskan" hilang, "24 jam" hilang/diubah, `{{sow}}` tak dipakai padahal ada SoW, `{{sow}}` dipakai padahal belum ada SoW. `{{pertanyaan}}` opsional
- H3.5 Pratinjau terisi (kandidat contoh bertanda); pratinjau jendela kirim WA tidak lagi berupa pil
- H3.6 Siapa & kapan terakhir mengubah

## 12. H4 — Psikotes

- H4.1 Tab Tes dari data (nama asli + samaran, aktif/mati, soal & waktu, norma berlaku, kelengkapan); "—" bila kosong
- H4.2 Panel Kelengkapan sebisa mungkin dihitung dari data
- H4.3 Video YouTube di database (isi awal dari `video-youtube.json`), pemeriksa `video-youtube.ts`, urutan YouTube → Supabase → tanpa video
- H4.4 Tab Simulasi tanpa judul ganda
- H4.5 Semua HRD melihat; mengubah hanya admin (halaman + API); tercatat

## 13. H5 — Norma

- H5.1 Lingkup norm_tables/norm_bands (PAPI, DISC, Kraepelin, CFIT); teks/JSON lain hanya tampil
- H5.2 Satu pemeriksa untuk importer & layar
- H5.3 Ubah sel → versi baru, sel berubah ditandai
- H5.4 Unggah berkas format prisma/data → pratinjau beda → versi baru
- H5.5 Alasan wajib, tercatat, versi lama tak dihapus, sel kosong tetap kosong
- H5.6 Unduh CSV; hanya admin

## 14. H6 — Bank soal CFIT

- H6.1 Lihat per bagian + bank contoh; kunci tersembunyi, buka = admin & tercatat
- H6.2 Gambar di bucket privat; dilayani lewat route berizin; tanpa alamat publik; tanpa next/image
- H6.3 Ganti gambar: konfirmasi soal sama, gambar lama tersimpan, tercatat; tambah soal dikunci beserta alasan
- H6.4 Folder gambar lama keluar dari `outputFileTracingIncludes` hanya setelah terbukti terbaca dari bucket

## 15. Revisi B — Keputusan 21 Oktober

- RB.1 Paket tes lowongan berubah hanya untuk yang belum terbit link; penegasan "N kandidat tidak ikut berubah"
- RB.2 Sesuaikan tes satu kandidat = link baru, link lama mati, centang "saya akan memberi tahu", membuka jendela kirim; tes selesai tidak hilang
- RB.3 Lencana "lowongan ditutup"/"lewat tanggal tutup" di semua tab; "N kandidat masih berjalan"; penegasan saat menutup
- RB.4 `hasil_terkirim` (beku); /u membaca salinan beku
- RB.5 Hitung ulang norma: tidak (bawaan) / rentang tanggal + "jangan ubah hasil terkirim" (bawaan) / "perbarui juga"; pratinjau jumlah & user; tercatat
- RB.6 "Dihitung dengan norma … versi …" di hasil HRD, Tinjau hasil, /u; dua kolom bila beda
- RB.7 Pengaman 409 untuk simpanan bersamaan
- RB.8 Bagian 9b di dokumen keputusan

## 16. H7a (versi laporan)

- H7a.1 `docs/peta-dampak.md` (peta dampak, audit izin, audit penyegaran, RLS)
- H7a.2 `npm run cek:konsistensi` baca saja; `npm run cek:rls`
- H7a.3 Migrasi `20261029120000_rls_semua_tabel` terpasang & tercatat
- H7a.4 Commit "Tarik email" `3f30645` dari cabang `h7a-laporan`: dibawa ke main di P2 (tanpa panjang/bentuk kata sandi) — periksa nasib cabangnya

## 17. H7b — Staging & uji alur

- H7b.1 Proyek Supabase staging terpisah; Preview Vercel memakai staging
- H7b.2 Pengaman: email di staging dialihkan/ditahan (dipaksa kode), skrip menolak DATABASE_URL produksi, IMAP mati di staging
- H7b.3 `seed:staging` (semua kombinasi lowongan, data bertanda contoh)
- H7b.4 `uji:alur` Playwright (semua jalur, perubahan di tengah jalan, gerbang, izin admin, dua HRD, cek:konsistensi bersih)
- **Menurut pemilik proyek, H7b mungkin belum dijalankan. Pastikan.**

## 18. P1 — Temuan berisiko H7a

- P1.1 Menonaktifkan/melepas user peminta mencabut tautan /u (revokedAt) dalam transaksi; /u menolak; penegasan jumlah
- P1.2 Antrean WA: tandai "Dibuka" setelah server berhasil; server memeriksa ulang keadaan kandidat & memakai link terbaru; tidak bisa dibuka ganda; tabel ikut diperbarui; antrean dibaca ulang dari server
- P1.3 Link berisi tes nonaktif DITOLAK dengan pesan; mematikan tes yang dipakai paket lowongan dibuka ditegaskan
- P1.4 Lihat bagian 0 (lowongan tanpa template)
- P1.5 Tombol "Buat link tes" di tab Cadangan dibuang; route-nya menjaga gerbang & tidak mengubah lowongan
- P1.6 Jendela kirim tidak tertutup saat mengirim; yang terputus dilaporkan
- P1.7 "Hitung ulang" per hasil: admin saja, alasan, tercatat, versi norma eksplisit, tidak menyentuh `hasil_terkirim`

## 19. P2

- P2.1 Peringatan dua HRD "sedang dibuka oleh … sejak …", batas ±10 menit, tidak mengunci, 409 tetap
- P2.2 Lencana "link baru belum dikirim" + chip
- P2.3 Tarik email: pesan galat tanpa panjang/bentuk kata sandi; laporan pesan lama yang memuatnya
- P2.4 Surat jadwal interview satu penerima per pesan; undangan memakai nama lowongan; kandidat terjadwal interview tidak mundur saat lowongan menambah tes teknis
- P2.5 Bersih-bersih komponen/route mati; pustaka SoW & mode aplikasi tetap
- P2.6 Bagian "Aturan sementara HRD" (1–8) di `docs/peta-dampak.md` beserta butir pencabutnya

## 20. P3

- P3.1 Route submit kandidat: sesi berlaku, tes bagian paket, belum selesai, waktu belum habis (server), bentuk jawaban sah
- P3.2 Gambar CFIT hanya bagian yang sedang dikerjakan (atau contoh di petunjuk); simulasi tidak terganggu
- P3.3 Route kandidat lain diperiksa dengan pola sama

## 21. P4

- P4.1 Pengalihan 308 (seharusnya setelah H7b) + tautan ke alamat lama diganti
- P4.2 Dokumen keputusan 9b, peta dampak, CLAUDE.md selaras
- P4.3 Ringkasan perubahan untuk HRD

## 22. Aturan sementara HRD — mana yang sudah boleh dicabut

| # | Aturan | Dicabut oleh |
|---|---|---|
| 1 | Kirim WA satu per satu; F5 tiap antrean | P1.2 |
| 2 | Jangan menutup jendela kirim saat mengirim | P1.6 |
| 3 | Buat template prescreening sebelum meloloskan kandidat | P1.4 |
| 4 | Jangan mematikan tes yang dipakai paket | P1.3 |
| 5 | Jangan memakai "Buat link tes" di Cadangan | P1.5 |
| 6 | Jangan menonaktifkan user peminta | P1.1 |
| 7 | Jangan menekan "Hitung ulang" di halaman hasil | P1.7 |
| 8 | Selalu kirim link baru setelah Sesuaikan tes | P2.2 |
