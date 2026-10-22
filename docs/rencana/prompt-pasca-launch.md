# Prompt Claude Code — Pasca-launch (mulai 23 Oktober 2026)

Berkas ini **terpisah** dari `prompt-claude-code.md` (Tahap 1–6 + Revisi A) dan
`prompt-halaman-penunjang.md` (H1–H7b). Isinya lanjutan H7a, berdasarkan laporan H7a
21 Oktober 2026 malam (`docs/peta-dampak.md` di repo).

## Aturan kerja setelah launch

Aplikasi sekarang dipakai HRD setiap hari dengan data pelamar sungguhan.

- **Satu sesi Claude Code pada satu waktu.** Kalau terpaksa dua sesi, masing-masing
  memakai `git worktree` sendiri. Jangan berbagi folder kerja.
- **Push ke `main` di luar jam kerja** (setelah 17.00), karena setiap push langsung
  ter-deploy. Uji asap dijalankan keesokan paginya sebelum HRD mulai bekerja.
  Preview deploy Vercel BELUM aman dipakai menguji, karena masih memakai database
  produksi sampai staging (H7b) ada.
- **Migrasi dipasang sebelum kodenya ter-deploy.** Dari laptop kantor, sambungan ke
  pooler sering gagal. Jalankan `db:deploy` lewat hotspot, atau tambahkan
  `connection_limit=1`.
- **Setiap pagi minggu pertama:** `npm run cek:konsistensi`.
- Setiap butir yang selesai **mencabut satu aturan sementara HRD**. Tabel di bawah
  menunjukkan pasangannya. Kabari HRD begitu sebuah aturan dicabut.

| Aturan sementara HRD | Dicabut oleh |
|---|---|
| 1. Kirim WA satu per satu; F5 setiap antrean | P1 butir 2 |
| 2. Jangan menutup jendela kirim saat masih mengirim | P1 butir 6 |
| 3. Buat template prescreening sebelum meloloskan kandidat | P1 butir 4 |
| 4. Jangan mematikan tes yang dipakai paket | P1 butir 3 |
| 5. Jangan memakai "Buat link tes" di tab Cadangan | P1 butir 5 |
| 6. Jangan menonaktifkan user peminta | P1 butir 1 |
| 7. Jangan menekan "Hitung ulang" di halaman hasil | P1 butir 7 |
| 8. Selalu kirim link baru setelah Sesuaikan tes | P2 butir 2 |

## Urutan

**P1 → P2 → P3 → H7b** (di `prompt-halaman-penunjang.md`) **→ P4**.
Satu tahap = satu sesi baru, dimulai di mode rencana.

## Blok konteks (tempel di awal setiap prompt P1–P4)

```
Konteks: aplikasi sudah dipakai HRD sejak 22 Oktober 2026 dengan data pelamar
sungguhan. H1–H6, Revisi B, dan H7a versi laporan sudah selesai; temuan H7a ada di
docs/peta-dampak.md. Belum ada database staging — JANGAN menjalankan apa pun yang
menulis ke database selain lewat migrasi yang saya setujui, dan jangan menguji dengan
mengirim pesan ke kandidat sungguhan.
Aturan kerja: commit ke main, tapi saya yang menentukan kapan di-push. Migrasi
harus bisa dipasang SEBELUM kodenya ter-deploy tanpa merusak kode yang sedang
berjalan (hanya menambah; kolom baru nullable atau berbawaan).
Setiap butir yang diubah: perbarui docs/peta-dampak.md (tandai temuan "selesai")
dan pastikan npm run cek:konsistensi tetap lolos.
```

---

## P1 — Menutup temuan berisiko H7a

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu: docs/peta-dampak.md (bagian temuan berisiko & audit izin),
docs/keputusan-alur-ui-2026-10.md bagian 4, 6, 9a, 9b, dan CLAUDE.md bagian yang
dirujuk peta dampak untuk tiap butir.

Yang dikerjakan — urut dari yang paling berbahaya:

1. KEBOCORAN /u: tautan hasil tetap terbuka untuk user peminta yang sudah
   dinonaktifkan (revokedAt tidak pernah diisi).
   - Menonaktifkan user, atau melepasnya dari lowongan, mencabut semua tautan
     hasilnya yang masih berlaku (isi revokedAt) dalam transaksi yang sama.
   - /u menolak tautan yang dicabut dengan halaman "tautan sudah tidak berlaku",
     tanpa menyebut sebabnya.
   - Penegasan sebelum menonaktifkan: "N tautan hasil milik <nama> akan dicabut".
   - Mengaktifkan kembali TIDAK memulihkan tautan lama; HRD mengirim ulang.
   - cek:konsistensi melaporkan tautan berlaku milik user nonaktif (sudah ada —
     pastikan tetap jalan).

2. ANTREAN WHATSAPP: kemungkinan pesan dobel, atau link mati ke kandidat yang sudah
   ditolak.
   - "Dibuka" baru ditandai SETELAH server menjawab berhasil; kalau gagal, butir tetap
     "belum" dengan pesan jelas.
   - Sebelum membuka WhatsApp untuk satu butir, server memeriksa ulang keadaan
     kandidat: sudah ditolak, mengundurkan diri, linknya diganti, atau sudah dibuka
     HRD lain → butir dilewati dengan alasan, dan link yang dipakai selalu link
     berlaku TERBARU.
   - Satu butir tidak bisa dibuka dua kali bersamaan (tombol terkunci selama
     menunggu).
   - Tabel di belakang jendela ikut diperbarui setelah setiap butir; menutup lalu
     membuka antrean lagi membaca keadaan dari server, bukan dari memori.

3. TES DIMATIKAN dibuang diam-diam dari link. Ikuti yang sudah tertulis di layar
   Rincian lowongan ("akan ditolak"):
   - menerbitkan link yang paketnya memuat tes nonaktif DITOLAK dengan pesan yang
     menyebut tesnya dan lowongannya;
   - mematikan tes yang dipakai paket lowongan yang masih dibuka ditegaskan dulu,
     menyebut lowongan-lowongannya;
   - link yang SUDAH terbit tidak berubah (aturan paket lama tetap).

4. LOWONGAN MODE WA TANPA TEMPLATE → kandidat melompati prescreening.
   Keputusan HRD 21 Okt 2026: lowongan yang memasang prescreening tapi BELUM punya
   template TIDAK melompati tahap Lolos CV. Kandidat tetap di Lolos CV dengan lencana
   "template prescreening belum ada" dan tautan ke Template pesan. Ada atau tidaknya
   prescreening ditentukan pemetaan lowongan, BUKAN keberadaan template. Ini
   mengubah sebagian keputusan Revisi A ("lowongan tanpa template = tanpa
   prescreening") — tandai di CLAUDE.md dan bagian 9b.
   Perbarui tahap.ts + cek:tahap, dan jelaskan di rencana nasib kandidat yang SUDAH
   terlanjur melompat (menurut cek:konsistensi saat ini tidak ada).

5. TOMBOL LAMA "Buat link tes" di tab Cadangan melewati gerbang prescreening dan
   bisa menimpa lowongan kandidat. Buang tombolnya. Kandidat Cadangan dikembalikan
   lewat alur biasa (kembali ke tab asalnya). Pastikan route API-nya juga menjaga
   gerbang prescreening dan tidak pernah mengubah lowongan kandidat.

6. JENDELA KIRIM DITUTUP DI TENGAH pengiriman memotong sisanya tanpa kabar.
   Selama mengirim, Esc dan klik di luar jendela tidak menutup; tombol tutup meminta
   penegasan. Kalau tetap terputus (tab ditutup, koneksi putus), layar berikutnya
   menyebut siapa yang sudah dan belum dikirimi. Yang belum tetap "belum dikirim".

7. "HITUNG ULANG" PER HASIL terbuka untuk semua HRD dan bisa memindahkan hasil ke
   rumus baru. Jadikan hanya admin (di layar DAN route), wajib alasan, tercatat,
   memakai versi norma yang dipilih eksplisit, dan tidak pernah mengubah salinan di
   hasil_terkirim (kecuali lewat jalur hitung ulang norma Revisi B dengan pilihan
   "perbarui juga").

Verifikasi: typecheck, cek:tahap, cek:whatsapp, cek:hasil, cek:hasil-user,
cek:lowongan, cek:sesi, verify:* yang relevan (hasil identik), cek:konsistensi;
build dengan dev server dimatikan. Di akhir: daftar aturan sementara HRD (1–7) yang
sekarang boleh dicabut, dalam kalimat siap diteruskan ke HRD.
```

---

## P2 — Peringatan dua HRD, link baru belum dikirim, Tarik email, alur interview

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu: docs/peta-dampak.md, docs/keputusan-alur-ui-2026-10.md bagian 9b.

Yang dikerjakan:
1. PERINGATAN DUA HRD (H7a butir 3). Saat HRD membuka pop-up tindakan pada satu
   kandidat (kirim, catat keputusan, tinjau hasil, tidak lolos, sesuaikan tes),
   catat "dibuka oleh <nama> sejak <jam>". HRD lain yang membuka kandidat yang sama
   dalam beberapa menit terakhir melihat peringatan amber. Tidak mengunci; pengaman
   409 yang sudah ada tetap. Usulkan cara mencatat yang paling hemat (tanpa koneksi
   waktu-nyata) dan batas menitnya. Data catatan ini boleh dibuang otomatis setelah
   lewat.
2. LINK BARU BELUM DIKIRIM. Setelah "Sesuaikan tes", kalau link baru belum dikirim
   lewat email atau dibuka di antrean WA, baris kandidat menampilkan lencana merah
   "link baru belum dikirim" sampai terkirim. Lencana ini juga masuk chip saringan
   tab Psikotes.
3. TARIK EMAIL: ambil commit 3f30645 dari cabang h7a-laporan (cherry-pick), DENGAN
   perubahan: pesan galat TIDAK menyebut panjang maupun bentuk kata sandi. Cukup
   sebab (ditolak / host tidak ditemukan / tidak bisa dihubungi), user, host, port.
   Periksa juga bahwa tidak ada pesan galat lama di database yang sudah memuat
   keterangan kata sandi — kalau ada, laporkan, jangan hapus otomatis.
4. ALUR INTERVIEW (temuan "bisa menyusul"):
   - surat jadwal interview ke tamu: satu pesan satu penerima (batas hosting 20
     penerima per pesan);
   - undangan interview memakai NAMA LOWONGAN, bukan ketikan posisi pelamar;
   - kandidat yang sudah dijadwalkan interview TIDAK mundur ke Tes teknis kalau
     lowongannya kemudian menambah tes teknis — aturan yang sama dengan paket tes:
     perubahan pemetaan hanya berlaku untuk kandidat yang belum melewati tahap itu.
     Perluas cek:tahap.
5. BERSIH-BERSIH (H7a butir 7): daftar komponen/route yang tidak dipakai lagi (sisa
   IsiLowongan / IsiDokumen / IsiTes, jendela Rincian lowongan lama, tab Pemetaan,
   kotak keterangan kosong, tombol lama dari P1). Hapus HANYA yang terbukti tidak
   dirujuk. Pustaka SoW aplikasi dan mode prescreening "lewat aplikasi" TIDAK
   dihapus. Tidak boleh ada judul ganda.

Verifikasi: typecheck, cek:tahap, cek:undangan, cek:whatsapp, cek:surat,
cek:konsistensi; build dengan dev server dimatikan. Di akhir: kalimat siap kirim
untuk HRD bahwa aturan sementara 8 dicabut.
```

---

## P3 — Pengamanan halaman kandidat

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Baca lebih dulu: docs/peta-dampak.md, CLAUDE.md bagian alur sesi tes, kunci CFIT,
"Gambar soal TIDAK boleh di public/", dan route kandidat di src/app/api.

Yang dikerjakan:
1. Route submit kandidat saat ini hanya memeriksa token. Tambahkan pemeriksaan:
   sesi masih berlaku dan belum ditutup, tes yang dikirim memang bagian dari paket
   sesi itu, tes itu belum selesai, waktu pengerjaannya belum habis menurut server,
   dan jawaban berbentuk sah untuk tes tersebut. Penolakan memakai pesan yang tidak
   membocorkan apa pun.
2. Gambar CFIT bagian yang belum dimulai bisa diunduh lebih dulu. Route gambar
   hanya melayani gambar bagian yang SEDANG dikerjakan kandidat (atau bagian contoh
   pada halaman petunjuk). Simulasi HRD tidak terpengaruh.
3. Periksa route kandidat lain dengan pola yang sama (video, data diri, prescreening
   lewat aplikasi) dan laporkan temuannya; perbaiki yang setara dengan butir 1–2.

Batasan: jangan mengubah scoring, lama tes, atau tampilan runner tes.

Verifikasi: typecheck, cek:sesi, cek:simulasi, cek:gambar-cfit, verify:cfit; build
dengan dev server dimatikan. Lalu satu sesi Simulasi mode "sama persis" dari awal
sampai selesai untuk memastikan kandidat jujur tidak terhalang.
```

---

## P4 — Penutup: alamat lama permanen & dokumen

Jalankan **setelah H7b** dan setelah alamat halaman dipastikan tidak berubah lagi
(minimal seminggu tanpa perubahan alamat).

```
Mode rencana dulu. Jangan menulis kode sebelum rencananya saya setujui.

Yang dikerjakan:
1. Pengalihan /hrd/lowongan, /hrd/screening, /hrd/tes, /hrd/simulasi dari 307 menjadi
   permanen (308). Parameter lama tetap mendarat di tab yang benar. Cari tautan ke
   alamat lama di aplikasi, naskah surat, dan dokumen, lalu ganti ke alamat baru.
2. Selaraskan docs/keputusan-alur-ui-2026-10.md (bagian 9b), docs/peta-dampak.md, dan
   CLAUDE.md dengan keadaan akhir; tandai semua temuan H7a yang sudah selesai.
3. Ringkasan untuk HRD: daftar fitur yang berubah sejak launch, dalam bahasa
   sehari-hari, siap diteruskan.

Verifikasi: typecheck, uji:alur di staging (dari H7b), cek:konsistensi; build dengan
dev server dimatikan.
```
