# Mockup "Coba isi seperti kandidat" (28 Oktober 2026)

**Usulan, belum diputuskan HRD, belum dibangun.** Satu berkas HTML mandiri,
buka langsung di peramban — tanpa runtime kanvas (`support.js`) seperti mockup
lain. Isi pertanyaan, nama, dan nomor adalah **contoh**.

| Berkas | Layar |
|---|---|
| `Coba-Isi-Formulir.html` | Penyunting dokumen (diredupkan) + tombol baru "Coba isi seperti kandidat" di kartu pratinjau, dan pop-up simulasinya (bisa diklik) |

## Yang digambar

- **Tombol baru** di bawah pratinjau samping yang sudah ada; pratinjau samping
  tidak dibuang.
- **Pop-up besar di halaman yang sama** (tanpa halaman/tautan baru): saklar
  **Ponsel | Laptop**, "Isi dengan contoh", "Ulangi dari awal".
- **Langkah 1 Identitas**: isian baku tampil sebagai kotak berisi contoh; jenjang
  & posisi terkunci seperti di halaman kandidat.
- **Lanjut memeriksa isian** — yang wajib dan kosong ditandai merah + "Pertanyaan
  N belum dijawab" (di aplikasi: `periksaIsianKandidat()`, pemeriksa yang sama
  dengan halaman kandidat & server).
- **Kelompok berulang** (B. Riwayat pekerjaan): "+ Tambah baris" sampai batas
  maksimalnya.
- **Kirim (simulasi)** → ringkasan jawaban seperti dibaca HRD; tidak ada yang
  tersimpan atau dikirim.

## Rencana teknis (kalau disetujui)

- Satu komponen baru, isinya `IsiBagian` dari `/s/[token]` (bagian layar yang
  sama dengan kandidat) + `langkahForm()` + `periksaIsianKandidat()`.
- Tanpa API, tanpa migrasi, tanpa data tersimpan — berjalan di browser dari draf.
- Berlaku juga untuk prescreening & tes teknis lewat aplikasi; pratinjau WhatsApp
  tetap seperti sekarang.

## Keputusan (28 Oktober 2026)

| | Diputuskan |
|---|---|
| Letak tombol | di bawah pratinjau samping, seperti mockup |
| Ringkasan sesudah Kirim | ditampilkan |
| Tombol "Isi dengan contoh" | opsional — **tidak dibangun** dulu |

Dibangun di `src/app/hrd/pengaturan-lowongan/dokumen/[akarId]/CobaIsiKandidat.tsx`.
