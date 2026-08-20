# CHANGELOG

Fitur dan keputusan yang sudah masuk, terbaru di atas. **Ringkas** — rincian
per baris kode ada di git; yang dicatat di sini adalah apa yang berubah bagi
pemakainya, dan aturan yang wajib dijaga sesudahnya.

---

## 20 Agustus 2026

### Halaman lamaran: tab mengikuti urutan proses (A3)

`/hrd/lamaran` tidak lagi disaring menurut status, melainkan dibagi **sebelas tab
yang mengikuti perjalanan satu lamaran**: Belum screening · Lolos CV · Dikirim WA ·
Form masuk · Siap dikirim tes · Dikirim tes · Tes selesai · Interview &
sesudahnya · Cadangan · Tunda · Tidak lolos.

Titik hijau menandai tab yang menunggu HRD. Baris yang sudah lama diam diberi
penanda "diam N hari", hanya di tab yang menunggu kandidat.

**Tindakan massal**: centang beberapa baris lalu tandai lolos CV, tunda, atau
tidak lolos sekaligus — termasuk mengirim surat penolakannya. WhatsApp dan
pembuatan link tes tetap satu per satu.

**"Catat lamaran" dan "Impor CSV Glints" jadi jendela mengambang**, tidak lagi
mendorong tabel ke bawah.

**File utama:** `src/lib/tahap.ts` (`tahapLamaran()`, murni) · `src/lib/labels.ts`
(`tabLamaranLabel`) · `src/app/hrd/lamaran/` · `src/app/hrd/_ui/Modal.tsx` ·
`scripts/cek-tahap.ts` (68 → 105 pemeriksaan)

**Migrasi:** `20260820160000_lolos_cv` — nilai baru `ApplicationStatus.LOLOS_CV`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Halaman
lamaran: tab mengikuti urutan proses"* — satu lamaran hanya ada di satu tab ·
tindakan massal satu permintaan per lamaran, bukan borongan · WhatsApp dan link
tes tidak bisa massal · centangan dikosongkan tiap ganti tab dan "pilih semua"
hanya yang ditampilkan · penanda diam hanya di tab yang menunggu kandidat · batas
pemuatan dan sesi tanpa lamaran diumumkan di layar.

**Belum:** penanda "cadangan" di tahap screening CV (bagian A5).

### Meninjau jawaban screening + tahap sebelum tes

Halaman baru **`/hrd/screening/jawaban`**: HRD membaca jawaban yang masuk lalu
memutuskan **lanjut ke tes**, **cadangan**, atau **tidak lolos**, beserta catatan.
Menunya berlencana merah berisi jumlah yang belum ditinjau — sama seperti surat
gagal terkirim, karena kandidat di tahap ini sudah menyetujui perjanjian dan
sedang menunggu kabar.

Dengan ini **A2 tuntas**: alur berjalan penuh dari lamaran masuk sampai link tes,
tanpa langkah yang dilewati.

`tahap.ts` mendapat fungsi kedua, **`tahapKandidat()`**, beserta enam tahap yang
sebelumnya tidak terwakili sama sekali: menunggu persetujuan, menunggu tinjauan,
lolos screening, cadangan, gugur setelah screening, dan tautan screening
kedaluwarsa. Sebelum ini, kandidat yang sudah dikirimi tautan tapi belum menjawab
tidak muncul di mana pun.

**File utama:** `src/lib/tahap.ts` (murni) · `src/lib/labels.ts` ·
`src/lib/screening-link.ts` (`daftarJawaban()`, `tinjauJawaban()`) ·
`src/app/hrd/screening/jawaban/` · `src/app/api/hrd/screening/jawaban/[id]/` ·
`scripts/cek-tahap.ts` (41 → 68 pemeriksaan)

**Migrasi:** `20260820140000_tinjauan_screening` — enum `HasilTinjauanScreening`,
empat kolom pada `screening_submissions`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Meninjau
jawaban screening"* dan *"Corong rekrutmen"* — sesi tes selalu menang atas tahap
screening · keputusan tinjauan disimpan pada baris tautannya, bukan menumpang
catatan lamaran · keputusan LANJUT tidak membuat link tes · tidak ada surat yang
dikirim dari halaman ini · hanya jawaban yang benar-benar masuk yang bisa
ditinjau, dijaga di server · jawaban ditampilkan apa adanya, tanpa penilaian
otomatis.

**Belum:** pengiriman tautan screening lewat email dari aplikasi.

### Tombol "buka WhatsApp" di sisi HRD

Tombol **Kirim form screening** di kartu lamaran: menerbitkan tautan, menyusun
naskah pesannya, lalu membuka WhatsApp milik HRD dengan naskah sudah terisi.

Aplikasi tetap **tidak mengirim WhatsApp sendiri**. Yang hilang dari pekerjaan
HRD: menyalin nomor, mengetik ulang naskah, dan — yang paling berbahaya —
kemungkinan tautan satu orang tertempel ke percakapan orang lain.

Nomor yang bentuknya meragukan **tidak ditebak**: tombolnya tidak muncul, dan
alasannya ditulis apa adanya. Tautannya tetap terbit dan bisa disalin untuk
dikirim lewat saluran lain — tidak ada nomor bukan penghalang.

Kartu lamaran juga mendapat kolom **Screening WA** berisi keadaan tautan
terakhir: belum dikirim · terkirim, belum dibuka · dibuka, belum dijawab ·
setuju · tidak bersedia · kedaluwarsa.

**File utama:** `src/lib/whatsapp.ts` (murni) · `src/lib/screening.ts`
(`keadaanScreening()`) · `src/app/hrd/lamaran/LamaranList.tsx` (`PanelWa`) ·
`src/app/hrd/lamaran/page.tsx` · `scripts/cek-whatsapp.ts` (43 pemeriksaan baru)

**Migrasi:** tidak ada.

**Invariant:** lima, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Tombol
buka WhatsApp"* — aplikasi tidak pernah mengirim WhatsApp sendiri · nomor
meragukan tidak ditebak, tombolnya mati beserta alasannya · nomor ditampilkan
dalam bentuk internasional, bukan `08…` · naskah tidak menjanjikan tes karena
setuju belum berarti lolos · keadaan tautan dihitung, bukan disimpan sebagai
status lamaran.

**Belum:** penampung jawaban untuk ditinjau HRD (jawabannya sudah tersimpan,
layarnya belum ada), tiga tahap baru di `tahap.ts`, dan pengiriman tautan
screening lewat email dari aplikasi.

### Form screening — sisi kandidat

Halaman baru **`/s/[token]`**, di luar `middleware.ts` seperti `/t/**`. Kandidat
membaca naskah perjanjian, mengoreksi empat isian bakunya, menjawab pertanyaan
screening, lalu menekan setuju — atau menyatakan tidak bersedia, lewat tautan
teks yang minta konfirmasi dulu.

Ini menyambung rantai yang selama ini patah: antara "lolos screening CV" dan
"kirim link tes" tidak ada jalan bagi kandidat menyetujui apa pun, jadi kedua
langkah itu dilewati.

**File utama:** `src/lib/screening.ts` (`periksaIsianKandidat()`, murni) ·
`src/lib/screening-link.ts` · `src/lib/screening-token.ts` · `src/app/s/[token]/` ·
`src/app/api/screening/[token]/route.ts` ·
`src/app/api/hrd/screening/tautan/route.ts` · `scripts/cek-screening.ts`
(32 → 81 pemeriksaan)

**Migrasi:** `20260820120000_jawaban_screening` — enum `StatusScreening`, tabel
`screening_submissions`

**Invariant:** delapan, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian
*"Tautan screening & jawaban kandidat"* — kunci tautan screening diturunkan
terpisah dari kunci sesi tes · membuka tautan tidak mengubah apa pun, hanya
tombol yang mengubah · naskah dibekukan saat tautan diterbitkan, bukan saat
dijawab · sekali dijawab tidak bisa diubah, kiriman kedua ditolak bukan menimpa ·
`KEDALUWARSA` dihitung, bukan disimpan · jenjang & posisi hanya diwajibkan kalau
daftarnya ada isinya · isian diperiksa fungsi murni yang sama di layar dan di
server · alasan menolak teks bebas, bukan daftar pilihan karangan.

**Belum:** tombol "buka WhatsApp" di sisi HRD (endpointnya sudah ada, tombolnya
belum), penampung jawaban untuk ditinjau HRD, dan tiga tahap baru di `tahap.ts`.
Alurnya juga **belum pernah dijalankan terhadap database** — tiga migrasi masih
menunggu.


### Form screening — sisi HRD

Halaman baru **`/hrd/screening`**. HRD menyusun naskah perjanjian awal beserta
pertanyaan screening lewat layar, tanpa perintah terminal. Tujuh bentuk jawaban,
bisa diurutkan, dengan tombol Pratinjau yang menampilkan hasilnya seperti yang
akan dilihat kandidat.

**File utama:** `src/lib/screening.ts` (aturan, murni) · `src/lib/screening-store.ts`
(penyimpanan) · `src/app/hrd/screening/` · `src/app/api/hrd/screening/` ·
`scripts/cek-screening.ts`

**Migrasi:** `20260820000000_form_screening` — enum `BentukJawaban`, tabel
`screening_forms` & `screening_questions`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Form
screening berversi, dan versi terbit tidak pernah disunting"* — versi terbit
dibekukan · nomor versi diberikan saat terbit · draf maksimal satu · empat isian
baku bukan pertanyaan · naskah disimpan sebagai teks bukan HTML · pemeriksaan
penerbitan jalan di server, bukan hanya di layar.

**Pengecualian yang disengaja:** ini menyimpang dari aturan "data psikometri
adalah berkas, bukan kode". HRD mengoperasikan aplikasi ini sepenuhnya lewat UI;
naskah yang perlu terminal untuk memperbaruinya tidak akan pernah diperbarui.

### Lowongan rinci

`positions` kini menyimpan **jenjang jabatan**, **posisi**, **tanggal buka/tutup**,
**jumlah dicari**, dan **paket tes**. Penyuntingnya di `/hrd/lowongan`.

Akibat praktisnya: saat HRD membuat link, tes **terisi otomatis** dari paket
lowongan — menghapus satu langkah manual yang berulang di tiap kandidat.

**File utama:** `src/lib/lowongan.ts` (aturan, murni) · `src/lib/posisi.ts` ·
`src/app/hrd/lowongan/` · `src/app/api/hrd/lowongan/[id]/route.ts` ·
`src/app/hrd/lamaran/` (pengisian otomatis) · `scripts/cek-lowongan.ts`

**Migrasi:** `20260819000000_lowongan_rinci` — lima kolom pada `positions`,
tabel `position_tests`

**Invariant:** enam, dan isinya ada di [CLAUDE.md](../CLAUDE.md) bagian *"Rincian
lowongan"* — perbandingan tanggal memakai WIB bukan UTC (tanggal tutup termasuk
hari itu sendiri) · `isActive` menang atas tanggal · semua kolom baru boleh
kosong · `Position.name` tidak ikut dirinci · paket dirujuk lewat kode test
bukan id · paket adalah usulan, bukan paksaan.

### Penataan dokumen

Tujuh masalah dibereskan. Rinciannya di [README.md](README.md) bagian *Riwayat
penataan*; yang perlu diingat tiga:

- **`CLAUDE.md` jadi pemilik tunggal seluruh invariant.** Berkas lain merujuk
  namanya, tidak menuliskan isinya. Isi yang sama di dua tempat pasti menyimpang,
  dan penyimpangannya tidak menimbulkan error — hanya dua dokumen yang
  sama-sama terlihat benar.
- **Pernyataan basi diperbaiki.** `CLAUDE.md` menyebut "tidak ada pengiriman
  email", padahal `src/lib/mailer.ts` memakai nodemailer dan benar-benar
  mengirim. Yang tetap benar: aplikasi tidak pernah mengirim WhatsApp, dan link
  tes hanya lewat email.
- **Pertentangan soal CV ditandai.** `acuan-teknis.md` memutuskan CV *tidak*
  disimpan; rencana yang lebih baru memutuskan sebaliknya, karena HRD kini
  menyaring tiga kali. Bagian lama diberi tanda tidak berlaku, tidak dihapus —
  hitungan ruangnya masih dipakai.

---

## Sebelum 20 Agustus 2026

Riwayat lengkapnya ada di git log dan di `rencana-pengembangan.md`. Tonggak
yang perlu diingat:

| Tanggal | Yang masuk |
|---|---|
| 19 Agu 2026 | Kraepelin bentuk kotak: skor hanya dari benar & salah, tanpa koreksi selisih pindah (keputusan HRD) |
| 19 Agu 2026 | Tujuh berkas `.md` dirapikan jadi empat di `docs/` |
| 18 Agu 2026 | Kraepelin bentuk kotak dipilih HRD sebagai yang dipakai; norma Kecepatan & Ketelitian 1–7 masuk |
| 14 Agu 2026 | Corong rekrutmen dihitung, tidak disimpan (`src/lib/tahap.ts`); daftar lowongan jadi data |
| 13 Agu 2026 | Catatan pengiriman surat + daftar gagal terkirim |
