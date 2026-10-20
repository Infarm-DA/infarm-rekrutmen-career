# Mockup Progress rekrutmen — Inbox s.d. Psikotes (20 Oktober 2026)

Acuan tampilan untuk `docs/keputusan-alur-ui-2026-10.md`. **UI aplikasi harus
mengikuti mockup ini**: penataan, huruf (ukuran, tebal, huruf besar/kecil, miring),
dan warna.

## Cara membaca berkasnya

Setiap `*.dc.html` adalah satu layar. Yang penting dibaca hanya **markup di dalam
`<x-dc>`** beserta `<style>` di `<helmet>`: semua ukuran, warna, jarak, dan huruf
ditulis apa adanya di sana (gaya inline + beberapa kelas).

Abaikan bagian pembungkus kanvas: `<x-dc>`, `<helmet>`, `<script src="./support.js">`,
dan blok `<script type="text/x-dc">` (`class Component extends DCLogic`). Itu
mesin kanvas desain, bukan bagian aplikasi.

- `{{ph.nama}}`, `{{ph.link}}`, dst. = penanda template yang tampil apa adanya
  sebagai `{{nama}}`, `{{link}}`.
- `checked="{{yes}}"` / `disabled="{{yes}}"` = keadaan dicentang / mati.
- Nama kandidat, email, nomor, dan jam adalah **contoh**, bukan data.
- Teks dalam kurung siku (`[Isi SoW …]`, `[Naskah penolakan …]`) = isi yang berasal
  dari HRD; jangan dikarang.
- Pop-up digambar di atas latar abu pekat (`#4d524a`) karena tidak ada halaman di
  belakangnya. Di aplikasi, latarnya tirai gelap tembus pandang di atas halaman.
- Tab sesudah Psikotes tampil redup di mockup hanya karena di luar lingkup gambar;
  di aplikasi tetap normal dan berfungsi.

## Daftar layar

| Berkas | Layar |
|---|---|
| `Main.dc.html` | Tab **Inbox** |
| `Inbox-PindahLolosCV.dc.html` | Pop-up Pindahkan ke Lolos CV + petakan posisi |
| `Inbox-TidakLolos.dc.html` | Pop-up Tidak lolos (banyak kandidat) |
| `LolosCV.dc.html` | Tab **Lolos CV** (termasuk menu ⋯ yang terbuka) |
| `LolosCV-KirimEmail.dc.html` | Pop-up Kirim prescreening — email, 1 kandidat |
| `LolosCV-KirimWA.dc.html` | Pop-up Kirim prescreening — WhatsApp, antrean 5 kandidat |
| `LolosCV-TinjauJawaban.dc.html` | Pop-up Tinjau jawaban prescreening + SoW |
| `Psikotes.dc.html` | Tab **Psikotes** |
| `Psikotes-KirimLink.dc.html` | Pop-up Kirim link psikotes — 3 kandidat, 2 lowongan |
| `Psikotes-TinjauHasil.dc.html` | Pop-up Tinjau hasil psikotes |

Versi interaktifnya (bisa diklik) ada di kanvas Claude milik HRD.
