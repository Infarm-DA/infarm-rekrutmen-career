# Perubahan aplikasi rekrutmen — rilis 2: tahap Interview

Untuk tim HRD. Berlaku setelah rilis 2 dipasang (tanggalnya dikabari pemilik aplikasi).
Panduan langkah demi langkah ada di `docs/panduan-hrd.md`, bagian **6a. Interview**.

## Yang berubah, sebelum → sesudah

| Hal | Sebelum | Sesudah |
|---|---|---|
| Tab | Interview dan **Hasil interview** terpisah | **Satu tab Interview**. Keadaannya terlihat di chip: Belum dijadwalkan · Terjadwal · Perlu keputusan · Tidak hadir |
| Kandidat yang interviewnya sudah lewat | pindah ke tab Hasil interview | tetap di Interview, keadaan **Perlu keputusan** |
| Menjadwalkan | satu per satu | satu atau **banyak kandidat sekaligus** (satu lowongan), dengan **Isi otomatis** jam berurutan |
| Tempat interview | boleh kosong | **wajib**: Offline = alamat/ruangan, Online = link meeting. Link boleh berbeda per kandidat |
| Nama pewawancara & email tamu lain | diketik di jendela jadwal | **tidak ada lagi**. Orang yang ikut menilai didaftarkan sebagai **user** di Pengaturan lowongan |
| Mengabari kandidat | email, atau WhatsApp dari panel | **Email**, **WhatsApp lewat antrean**, atau **Sudah dikabari di luar aplikasi** |
| Antrean WhatsApp | hilang kalau halaman ditutup | **tersimpan**; lanjutkan dari tombol "Antrean WhatsApp: N dari M dibuka" |
| Batas email | tidak terlihat | sebelum kirim tertulis **"Akan mengirim N surat, sisa jatah M per jam"**. Kalau jatah habis, jadwal tetap tersimpan dan tertulis **"Surat ke X belum terkirim: … coba lagi setelah pukul HH.MM"**; suratnya dikirim dari **Surat belum terkirim** sesudah jam itu |
| Dua HRD di kandidat yang sama | yang kedua tampak berhasil | yang kedua membaca **"Kandidat ini sudah dipindahkan oleh {nama} pukul {jam}"**, dan tidak ada yang berubah |
| Keterangan di baris | — | **Undangan terkirim · Email** / **Undangan dibuka · WhatsApp** / **Dikabari di luar aplikasi** |
| Jadwal ulang | jadwal lama tertimpa | jadwal lama tercatat di riwayat; penilai menerima email **"Perubahan jadwal"** |
| Kandidat tidak datang | dicatat sebagai hasil "Kandidat tidak hadir" | **Tandai tidak hadir** (sesudah jam mulai). Penilai juga bisa menandai. Lalu Jadwalkan ulang, atau putuskan |
| Pilihan penilai di Lembar Kandidat | Lolos · Perlu interview lanjutan · Tidak lolos · Tidak hadir | **Lanjut · Ragu-ragu · Tidak lanjut · Kandidat tidak hadir** (penilaian lama tetap, hanya namanya) |
| Membaca penilaian | — | **Tinjau hasil → Penilaian interview**: jumlah per rekomendasi, catatan tiap penilai, "diubah N×" |
| Memutuskan | "Catat hasil interview" di halaman sesi | tombol di bawah jendela Tinjau hasil: **Pindahkan ke Offering** · **Cadangkan** · **Tidak lolos…** |
| "Perlu interview lanjutan" | pilihan hasil | **tidak ada lagi** — jadwalkan ulang, lalu putuskan |
| Kandidat keluar dari Interview | kalender penilai tetap berisi acara | **Tidak lolos / Cadangkan / Mengundurkan diri** sebelum interview berlangsung → penilai menerima **"Interview dibatalkan"** dan acaranya hilang dari kalender |
| Halaman sesi | dipakai juga untuk jadwal & hasil interview | hanya untuk **Offering** dan **Bergabung**; dibuka lewat **Detail kandidat → Buka halaman sesi** |

Saat rilis, kandidat yang dulu dicatat "Lolos" tetapi penawarannya belum disiapkan **pindah
sendiri ke tab Offering**. Jumlahnya dikabari pemilik aplikasi sebelum rilis.

## Yang tidak bisa dibatalkan — periksa sebelum menekan

- **Email yang sudah terkirim** (undangan, perubahan jadwal, pembatalan, penolakan) tidak bisa
  ditarik. Periksa nama, alamat, dan jam di jendela konfirmasi.
- **Pindahkan ke Offering**: penilai tidak bisa lagi mengubah penilaiannya, dan kandidat tidak
  bisa dikembalikan ke tab Interview dari layar.
- **Pembatalan kalender** terkirim begitu kandidat keluar dari Interview. Kalau kandidat lalu
  dikembalikan dari Cadangan, undangannya **tidak** kembali sendiri — pakai **Jadwalkan ulang**.
- **WhatsApp yang dibuka** tercatat "Undangan dibuka · WhatsApp" walau Anda tidak jadi menekan
  Kirim di WhatsApp. Jangan membuka pesan yang tidak akan dikirim.
- **Tidak lolos** lewat Email langsung mengirim surat penolakan ke kandidat.

## Mencoba di staging (aplikasi latihan)

Pakai **aplikasi staging** yang alamatnya diberikan pemilik aplikasi — datanya contoh, dan
**tidak ada surat yang sampai ke kandidat sungguhan**. Akunnya akun uji dari pemilik aplikasi.

1. **Progress rekrutmen → Interview.** Klik chip Belum dijadwalkan, Terjadwal, Perlu keputusan,
   Tidak hadir — lihat isi tiap chip.
2. **Jadwal massal**: centang 2–3 kandidat "Belum dijadwalkan" dari satu lowongan →
   **Atur jadwal & kirim undangan…** → pilih Online, tempel link, **Isi otomatis** jam →
   Kabari lewat **Email** → baca kalimat jatah email → kirim.
3. **Antrean WhatsApp**: jadwalkan satu kandidat lain lewat **WhatsApp (antrean)** → tutup
   halaman, buka lagi → tekan tombol **Antrean WhatsApp** → **Siapkan pesan** → periksa isinya
   (jangan kirim ke nomor sungguhan).
4. **Jadwalkan ulang** satu kandidat Terjadwal → isi alasan → lihat jadwal lama tercatat.
5. **Tinjau hasil** kandidat "Perlu keputusan" → tab **Penilaian interview** → baca jumlah
   per rekomendasi dan tabel penilai → coba **Tandai tidak hadir** (jendela tetap terbuka, lencana "Tidak hadir" muncul), lalu **Hapus tanda tidak hadir** di tempat yang sama.
6. **Pindahkan ke Offering** satu kandidat → cek ia muncul di tab Offering.
7. **Cadangkan** satu kandidat yang jadwalnya masih besok → cek **Surat belum terkirim** tetap
   kosong (pembatalan terkirim, di staging surat hanya ditahan).
8. **Detail kandidat → Buka halaman sesi** untuk kandidat di Offering → catat penawaran.

Kalau ada yang membingungkan atau berbeda dari tabel di atas, catat tab, nama kandidat contoh,
dan langkahnya, lalu kirim ke pemilik aplikasi.
