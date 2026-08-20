# BACKLOG — ide yang belum diputuskan

Bedanya dengan `TODO.md`: yang di sini **belum tentu dikerjakan**. Belum ada
keputusan, belum ada perkiraan waktu yang bisa dipegang, dan sebagian menunggu
kebutuhan yang belum benar-benar muncul.

Jangan mengerjakan apa pun dari sini tanpa membicarakannya dulu.

---

## Muncul dari sesi 20 Agustus 2026

### Tes CFIT

`public/CFIT/` sudah berisi ±50 gambar soal — tanda bahwa tes ini direncanakan,
tapi belum ada modulnya: tidak ada `TestDefinition`, tidak ada engine, tidak ada
importer.

Kalau dilanjutkan, dua hal harus diputuskan lebih dulu:

- **Gambarnya disimpan di mana.** Bukan di `public/` — kunci jawaban ada di nama
  berkasnya sekarang, dan `public/` terbit ke internet tanpa login. Pilihannya
  Supabase Storage, atau berkas privat yang dilayani lewat route yang memeriksa
  token kandidat.
- **Norma dan kunci jawabannya** dari HRD, seperti tes lain. Jangan mengarang.

Menambah jenis tes tidak mengubah tabel database — satu berkas engine, satu
baris di `src/lib/scoring/registry.ts`, satu importer, satu komponen runner.

### Halaman kandidat memakai ulang komponen Pratinjau

`Pratinjau` di `src/app/hrd/screening/ScreeningManager.tsx` sudah menggambar form
screening persis seperti yang akan dilihat kandidat, hanya dengan kotak yang
dimatikan. Halaman kandidat bisa dibangun dari rangka itu alih-alih dari nol.

Yang perlu dipikirkan: kalau keduanya jadi satu komponen, perubahan pada
tampilan HRD ikut mengubah tampilan kandidat — dan itu bisa baik (tidak pernah
menyimpang) atau buruk (perubahan kecil di layar HRD merembet ke orang luar).
Belum diputuskan.

### WhatsApp Business resmi (Meta)

Sekarang aplikasi hanya membuka WhatsApp dan HRD yang menekan kirim. Cara resmi
Meta memungkinkan aplikasi mengirim sendiri dan membaca balasan — tapi berbayar
per percakapan, butuh nomor khusus, verifikasi bisnis, dan naskah yang
disetujui lebih dulu.

**Baru masuk akal kalau volumenya sudah ratusan sekali jalan.** Gateway tidak
resmi tetap **tidak boleh dipakai apa pun alasannya** — nomor bisa diblokir
permanen, dan data kandidat harus dititipkan ke server yang kita tidak tahu di
mana letaknya.

### Laporan per lowongan

Kolom-kolom yang baru masuk (jumlah dicari, tanggal buka/tutup, paket tes)
membuka kemungkinan laporan yang sebelumnya tidak bisa dibuat: berapa lama satu
lowongan terbuka sebelum terisi, berapa pelamar per satu orang yang diterima,
lowongan mana yang paling sering gagal.

Belum ada permintaan dari HRD. Ditulis di sini supaya tidak hilang.

**Peringatan yang berlaku:** skor DISC/Belbin/PAPI **ipsatif** — bermakna relatif
antar dimensi pada orang yang sama, bukan perbandingan antar kandidat. Laporan
apa pun yang membandingkan orang berdasarkan skor mentah harus dibicarakan dulu.

---

## Belum diputuskan sejak sebelumnya

### Kraepelin v2 — panker, tianker, janker, hanker

Engine `v1` sengaja tidak menghitung keempatnya: definisinya berbeda antar
sumber, dan memilih sendiri berarti menerbitkan angka yang kelihatan sah padahal
belum tentu sesuai lembar kerja HRD. Masuk sebagai `v2` **setelah HRD memberikan
definisinya**.

### Kraepelin bentuk kolom

Sengaja ditinggalkan, tidak dihapus — hasil lama harus tetap bisa dibuka, dan
HRD masih bisa berpindah ke sana. Tidak ada rencana mengembangkannya.

### Normalisasi nama lowongan yang lebih pintar

`slugPosisi()` hanya menyamakan besar-kecil huruf dan spasi. "Staff IT" versus
"IT Support" **sengaja tidak** disatukan mesin — itu tombol "Gabungkan", karena
hanya orang yang tahu keduanya sama.

Pencocokan yang lebih pintar (kemiripan huruf, singkatan) pernah dipertimbangkan
dan **ditolak**: penggabungan tidak bisa dibatalkan, dan tebakan mesin yang
keliru menghapus satu lowongan beserta seluruh riwayatnya.
