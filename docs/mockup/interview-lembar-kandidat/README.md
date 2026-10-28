# Mockup Interview & Lembar Kandidat (28 Oktober 2026)

**RENCANA — belum dibangun.** Inventaris keadaan sekarang, rencana, perbedaan
dengan sketsa, dan pertanyaan untuk HRD ada di `RENCANA.md`.

## Cara membacanya

Formatnya sama dengan `docs/mockup/progress-rekrutmen/` dan
`docs/mockup/hasil-psikotes/`:

- Yang dibaca hanya markup di dalam `<x-dc>` beserta `<style>` di `<helmet>`.
- Setiap layar digambar **seperti aplikasi sekarang**. Hanya bagian bertanda
  yang berbeda.
- **Tanda perubahan = garis putus-putus fuchsia + nomor bulat** (`.ubah`, `.no`),
  dengan keterangan bernomor di kolom kanan. Warna fuchsia sengaja di luar
  palet aplikasi, dan tandanya digambar dengan `outline`, jadi tidak menggeser
  tata letak. **Tanda dan kolom anotasi bukan bagian aplikasi.**
- Kartu anotasi abu "Tetap:" menyebut yang sengaja tidak berubah di layar itu.
- Teks yang dicoret merah di email internal = baris yang dibuang.
- Nama, email, nomor, tanggal, dan isi catatan adalah **contoh**. Isi tab tes di
  `/u` tidak digambar ulang: **sama dengan `/u` sekarang**.
- Pop-up digambar di atas latar abu pekat `#4d524a`; di aplikasi latarnya tirai
  tembus pandang.

## Daftar layar

| Berkas | Layar | SEBELUM (`sebelum/`) |
|---|---|---|
| `Jadwal-AturKirim.dc.html` | Jendela **Atur jadwal interview**: WhatsApp · Email · **Sudah dikabari di luar aplikasi**, formulir selalu ikut (baris terkunci), formulir yang sudah pernah dikirim, tombol **Simpan jadwalnya saja** | `02a`, `02b`, `02c` |
| `Jadwal-PanelWA.dc.html` | **Panel WhatsApp interview**, pesan memuat tautan formulir; keadaan template lama | `07` |
| `Template-InterviewWA.dc.html` | **Template pesan → Undangan interview (WA)** dengan `{{link_formulir}}` `{{batas_formulir}}` | `03b` |
| `Email-InternalPenilai.dc.html` | **Email internal ke penilai**: tanpa kontak kandidat, tautan Lembar Kandidat | `05` |
| `U-PenilaianInterview.dc.html` | **/u Lembar Kandidat**, tab Penilaian interview: belum mengisi · sudah mengisi · dikunci · tautan tidak berlaku | `08a`, `08c`, `08b` |
| `HasilInterview.dc.html` | **Tab Interview** (label formulir) · **Tab Hasil interview**: "N dari M", "penilaian berubah", pop-up Tinjau → tab Penilaian interview, ringkasan & panel jadwal di halaman sesi | `06a`, `10a`, `10b`, `10c`, `10d`, `04a` |
| `KirimHasil-Tautan.dc.html` | **Kirim hasil ke user** + pengelolaan tautan (penilai, masa berlaku, Cabut tautan) | `04b` |

`banding/` berisi gambar SEBELUM | SESUDAH berdampingan per layar.

Tangkapan SEBELUM diambil dari `dev:staging` (localhost:3200) dengan data
`UJI-ILK —` pada 28 Oktober 2026. Data itu sudah dibersihkan sesudahnya.
