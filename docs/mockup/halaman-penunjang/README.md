# Mockup halaman penunjang — Pengaturan lowongan, Template pesan, Psikotes (20 Oktober 2026)

Acuan tampilan untuk bagian **9a** `docs/keputusan-alur-ui-2026-10.md`. Gaya, huruf,
dan warnanya sama dengan mockup Progress rekrutmen (bagian 8 dokumen keputusan), dengan
**bilah atas satu baris** dan lebar isi **1600px**.

## Cara membaca berkasnya

Sama dengan `docs/mockup/progress-rekrutmen/README.md`: yang dibaca hanya markup di
dalam `<x-dc>` beserta `<style>` di `<helmet>`; pembungkus kanvas diabaikan.

- `{{ph.sow}}`, `{{ph.pertanyaan}}`, dst. = penanda yang tampil sebagai `{{sow}}`,
  `{{pertanyaan}}`.
- Nama orang, email, tanggal, dan contoh soal prescreening adalah **contoh**.
- `[dari berkas]`, `[dari database]`, `[jumlah soal]` = angka yang diambil dari data
  yang sudah ada. **Jangan diisi angka karangan.**
- Pada mockup norma, angka 97 hanyalah contoh suntingan untuk memperlihatkan
  pemeriksa; batas yang benar tetap dari berkas norma.
- Gambar soal CFIT digambar sebagai kotak bergaris; aslinya gambar dari bank soal.

## Daftar layar

| Berkas | Layar |
|---|---|
| `PL-Lowongan.dc.html` | Pengaturan lowongan — daftar lowongan + formulir "Buka lowongan baru" |
| `PL-Rincian.dc.html` | Rincian satu lowongan: informasi, user peminta, pemetaan, perjalanan pelamar |
| `PL-Dokumen.dc.html` | Tab Dokumen: penyusun prescreening + pratinjau teks WhatsApp |
| `TP-Prescreening.dc.html` | Template pesan — prescreening (WA), **per lowongan saja** (tanpa template umum; mockupnya masih menggambar baris umum — tidak diikuti, keputusan 9a) |
| `TP-Psikotes.dc.html` | Template pesan — undangan psikotes, contoh hasil pemeriksaan |
| `PS-Tes.dc.html` | Psikotes — daftar tes + panel Kelengkapan |
| `PS-Norma.dc.html` | Norma — mode ubah sel, pemeriksa, alasan, versi baru |
| `PS-CFIT.dc.html` | Bank soal CFIT — per bagian, kunci tersembunyi, ganti gambar |
| `PS-Video.dc.html` | Video instruksi — enam tautan YouTube |
