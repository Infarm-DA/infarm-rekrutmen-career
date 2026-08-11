# Folder berkas publik

Berkas di folder ini bisa dibuka siapa saja lewat alamat aplikasi, tanpa login.
Jangan menaruh apa pun yang bersifat rahasia di sini.

## Logo

Letakkan logo Infarm di folder ini dengan nama **`logo.png`**:

```
public/logo.png
```

Halaman masuk HRD akan memakainya secara otomatis — tidak ada kode yang perlu
diubah. Selama berkasnya belum ada, gambarnya disembunyikan dan judul
"Infarm Rekrutmen" berdiri sendiri; halaman tetap rapi, tidak ada ikon gambar
rusak yang terlihat.

Saran bentuk berkas:

| Hal | Saran |
|---|---|
| Nama | `logo.png` (huruf kecil semua) |
| Tinggi | minimal 160 piksel — di layar tampil 80 piksel, dua kali lipat supaya tajam di layar beresolusi tinggi |
| Latar | transparan, supaya menyatu dengan kartu putih |
| Ukuran berkas | di bawah 100 KB |

Kalau logonya berbentuk SVG, ganti juga nama berkas pada
`src/app/hrd/login/page.tsx` dari `/logo.png` menjadi `/logo.svg`.
