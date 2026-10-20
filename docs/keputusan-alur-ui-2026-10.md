# Keputusan alur & UI — Progress rekrutmen (20 Oktober 2026)

Status: **final**, disetujui HRD 20 Oktober 2026.
Lingkup: tab **Inbox → Lolos CV → Psikotes**, sampai pop-up **Tinjau hasil psikotes**.
Tahap sesudah psikotes tidak berubah kecuali disebut di sini.

Acuan tampilan: mockup di `docs/mockup/progress-rekrutmen/` (lihat README di sana).
Kalau dokumen ini dan mockup berselisih, **dokumen ini yang menang**; kalau
CLAUDE.md dan dokumen ini berselisih, **dokumen ini yang menang** dan CLAUDE.md
wajib diperbarui.

---

## 1. Daftar tab

Inbox · Lolos CV · Psikotes · Tes teknis · Interview · Hasil interview · Offering ·
Bergabung, ditambah tombol **Lainnya**: Cadangan · Mengundurkan diri · Tidak lolos.

- "Belum screening" berganti label jadi **Inbox**. Kunci internal (`BELUM_SCREENING`,
  dst.), alamat `/hrd/lamaran`, nama tabel, dan nilai enum **tidak** berubah.
- Satu lamaran tetap tepat di satu tab; tab tetap **dihitung**, bukan disimpan.

## 2. Pola yang sama di setiap tab

```
masuk tab (lolos tahap sebelumnya)
  → belum dikirim → menunggu kandidat → perlu ditinjau
  → Lolos (pindah ke tab berikutnya) | Tidak lolos | Mengundurkan diri | Cadangan
```

- **Tombol kirim ada di tab TUJUAN, bukan tab asal.** Contoh: link psikotes dikirim
  dari tab Psikotes, bukan dari Lolos CV.
- **"Lolos" hanya memindahkan, tidak mengirim apa pun.**
- Keadaan tiap baris tampil sebagai lencana; di atas tabel ada **chip saringan per
  keadaan** beserta hitungannya (Semua · Belum dikirim · Menunggu kandidat · Perlu
  ditinjau · Kedaluwarsa). Saringan posisi yang sudah ada tetap.
- **Tahap yang tidak dipakai lowongan dilewati otomatis**:
  - lowongan tanpa prescreening **dan** tanpa SoW → kandidat Lolos CV langsung tampil
    di tab Psikotes ("belum dikirim link");
  - lowongan tanpa paket psikotes → langsung ke tahap sesudahnya (tes teknis atau
    interview). Ini **menggantikan** tombol "Jadwalkan interview langsung" (22 Sep 2026).
  - Selama belum ada yang dikirim, lewat-tidaknya dihitung dari pemetaan lowongan
    saat ini. Begitu sesuatu sudah dikirim, jejak pengiriman itu yang menentukan tab.

## 3. Inbox

- Tindakan baris: **Lolos CV** (membuka pop-up Pindahkan) dan menu ⋯.
  Tindakan massal: **Lolos CV & petakan posisi**, **Tidak lolos**.
- **Pop-up "Pindahkan ke Lolos CV"** (1 atau banyak kandidat):
  - satu baris per kandidat: nama, subjek email asli, **dropdown posisi WAJIB**,
    nomor WhatsApp opsional (dibacakan ulang dalam bentuk internasional lewat
    `bacaNomor()`);
  - posisi yang cocok dari subjek terisi lebih dulu dan diberi lencana "usulan dari
    subjek"; yang tidak cocok kosong dengan lencana amber dan alasannya;
  - "Terapkan satu posisi ke semua" (opsional);
  - kotak **"Yang terjadi setelah disimpan"**: per kandidat, ke tab mana ia akan
    masuk (Lolos CV atau langsung Psikotes) beserta isi lowongannya (nama SoW &
    prescreening);
  - tombol Simpan mati selama masih ada posisi kosong, dan menyebut berapa yang kosong;
  - **tidak mengirim apa pun.**
- Pemetaan posisi dilakukan **sekali** di sini. Sesudahnya hanya lewat menu
  "Ubah data & posisi" (fitur yang sudah ada).
- Kolom tabel: Kandidat (nama + email) · Subjek email → posisi · Diterima · CV
  (+ "✓ dibuka jam") · Tindakan.

## 4. Lolos CV — prescreening + SoW

- **Prescreening** = form "tes awal" per lowongan sebelum psikotes. Berbeda dari:
  - **form data diri** (tetap dikirim bersama undangan interview), dan
  - **tes teknis / ujian tulis** (setelah psikotes).
- **SoW** = nama baru "Naskah ketentuan" (label layar, naskah WA/email, dan teks
  halaman kandidat). Nama tabel/model tidak berubah.
- **Satu tautan berisi SoW + prescreening.** Lowongan yang punya SoW tanpa
  prescreening → tautan berisi SoW saja.
- **Pilihan ganda boleh punya kunci, opsional per soal.** Kalau ada: tampil "benar
  X dari Y" dan tanda benar/salah per soal. **Tidak pernah menggugurkan otomatis.**
- Kandidat mengisi semua jawaban, lalu di akhir memilih setuju atau tidak bersedia
  atas SoW. **Jawaban tetap tersimpan di kedua pilihan.**
- **SoW tidak disetujui = keterangan saja** (lencana amber "SoW tidak disetujui"
  di baris dan kotak amber di pop-up). Keputusan tetap di HRD; tombol "Lanjut ke
  psikotes" tetap tersedia.
- Keadaan baris: Belum dikirim · Email terkirim, belum dibuka (+ diam N hari) ·
  WhatsApp dibuka HRD, belum dijawab (+ "tanpa catatan terkirim") · Dijawab, perlu
  ditinjau · Dijawab, SoW tidak disetujui · Tautan kedaluwarsa.
- **Pop-up Tinjau jawaban**: kolom kiri (kotak SoW, ringkasan jawaban, isian baku),
  kolom kanan (kartu jawaban bernomor menyeluruh), kaki tetap (catatan HRD — wajib
  untuk Tidak lolos, tidak pernah sampai ke kandidat — lalu Tidak lolos · Cadangan ·
  Lanjut ke psikotes).
- **Link psikotes hanya bisa diterbitkan** kalau prescreening sudah diputuskan
  LANJUT, atau lowongannya tanpa prescreening dan tanpa SoW. **Dijaga server**,
  bukan cuma tombolnya.

## 5. Psikotes

- Keadaan baris: Belum dikirim link · Email terkirim, belum mulai (+ diam N hari) ·
  Mengerjakan N dari M selesai (bilah kecil per tes) · Selesai, perlu ditinjau ·
  Kedaluwarsa.
- **Pop-up Kirim link psikotes**: kartu paket tes per lowongan (baca saja, nama asli
  + nama samaran), masa berlaku 1–90 hari, saluran, pesan per lowongan. Pesan tetap
  menyebut "24 jam" berapa pun masa berlakunya.
- Tidak lolos massal **hanya** untuk yang belum mulai. Yang sedang mengerjakan tidak
  bisa ditolak sampai selesai (aturan lama, tetap).
- **Pop-up Tinjau hasil psikotes**: lebar; tab **Prescreening** + satu tab per tes
  (nama asli + samaran); kalimat ipsatif dengan pengecualian CFIT; kartu hasil
  (`ProfilHasil`) **tidak diubah isinya**; blok "Kirim hasil ke user" tertutup secara
  bawaan; kaki tetap: catatan (wajib untuk Tidak lolos) · Tidak lolos · Cadangan ·
  **Lolos, lanjut [tahap berikutnya menurut pemetaan lowongan]**.

## 6. Pengiriman (berlaku untuk prescreening, psikotes, penolakan)

- **Satu jendela kirim untuk 1 atau banyak kandidat.** Tombol di baris membukanya
  untuk satu orang; centang + tombol di bilah tindakan membukanya untuk banyak orang.
  Isinya sama.
- Saluran: **Email** (bawaan) atau **WhatsApp**.
- **WhatsApp tidak pernah terkirim otomatis.** Untuk banyak kandidat tampil
  **antrean**: satu tombol "Buka WhatsApp" per orang, status "Dibuka jam" (bukan
  "terkirim"), peringatan di atas, saran memberi jeda. Nomor yang tidak terbaca
  ditawarkan "Kirim lewat email". Menutup jendela tidak menghilangkan antrean.
- **Template per jenis kiriman × saluran × lowongan.** Lowongan yang belum punya
  template sendiri memakai **template umum**, dan jendela kirim menyebutnya. Kalau
  yang dipilih berasal dari beberapa lowongan, pesannya tampil dalam **tab per
  lowongan**.
- Penanda: `{{nama}}`, `{{posisi}}`, `{{link}}`, `{{tenggat}}`. `{{link}}` wajib ada.
- **Kalimat terkunci pada undangan psikotes tetap dikunci** sampai halaman template
  dibuat: `{{link}}`, "Tautan berlaku sampai 24 jam kedepan", "mohon tidak diteruskan
  kepada orang lain", dan nama asli tes tidak boleh disebut. Tampil sebagai baris abu
  bergembok. Template yang melanggar **ditolak saat disimpan dan saat dikirim**.
- Suntingan berlaku untuk: **pengiriman ini saja** (bawaan) atau **perbarui template
  default lowongan ini**.
- **Teks yang benar-benar terkirim disimpan per kandidat**, termasuk suntingan sekali
  pakai.
- Email: satu permintaan per kandidat, berurutan; yang gagal disebut namanya.
  Pengiriman lebih dari ±150 sekaligus **diantre per jam** (batas hosting 200/jam) —
  dikerjakan setelah Vercel Pro aktif.
- Penegasan sebelum email berangkat (`KonfirmasiKirim`) tetap ada.
- Halaman khusus pengelolaan template: **nanti**, bukan di lingkup ini.

## 7. Tidak lolos & Mengundurkan diri

- Ada di **setiap tab**, lewat menu ⋯ per baris: Cadangan · Mengundurkan diri ·
  Tidak lolos (merah) | Rincian lamaran · Ubah data & posisi.
- Massal hanya di tab/keadaan yang **belum punya hasil untuk ditinjau** (Inbox, Lolos
  CV yang belum menjawab, Psikotes yang belum mulai).
- Alasan **wajib** kalau sudah ada hasil yang ditinjau; **opsional** di Inbox.
- Kabar: Email · WhatsApp (antrean) · Tidak dikabari. Template penolakan per tahap.
- Tercatat **tahap tempat kandidat gugur / mengundurkan diri**.

## 8. Tampilan (UI) — wajib mengikuti mockup

### 8.1 Huruf

| Pemakaian | Huruf | Ukuran / tebal | Lain-lain |
|---|---|---|---|
| Judul halaman (h1) | Montserrat | 24px · 700 | |
| Judul pop-up (h2) | Montserrat | 18px · 700 | |
| Wordmark "infarm" | Montserrat | 20px · 700 · hijau | huruf kecil semua |
| Teks dasar | Geist | 14px · 400 | |
| Isi tabel, tombol, isian | Geist | 13px · 400/500 | tombol 500 |
| Nama kandidat di tabel | Geist | 13px · 600 | |
| Keterangan (meta) | Geist | 12px · 400 · abu `#6b7280` | |
| Label bagian | Geist | 11px · 600 · **HURUF BESAR** · jarak huruf .06em · cokelat `#6b4e3d` | |
| Kepala kolom tabel | Geist | 11px · 600 · **HURUF BESAR** · jarak .04em · abu `#6b7280` | latar `#fafafa` |
| Lencana | Geist | 11px · 600 | bentuk pil |
| Teks miring | — | — | hanya untuk menyebut nama dokumen (mis. *SoW Magang v1*) |

Judul memakai huruf awal kapital saja ("Kirim link psikotes"), bukan Title Case.

### 8.2 Warna

| Peran | Hex |
|---|---|
| Hijau utama (tombol utama, tab aktif, tautan) | `#00843b` |
| Hijau utama saat disentuh | `#007534` |
| Teks hijau gelap (di atas hijau muda) | `#00652d` |
| Hijau muda (lencana hijau, nav aktif, chip aktif) | `#e8f5e0` |
| Latar baris terpilih | `#f7fdf3` |
| Latar halaman | `#f5ffef` |
| Garis chip paket tes | `#c9e9c9` |
| Cokelat tanah (label bagian, tombol Cadangan) | `#6b4e3d` · disentuh `#5a4133` |
| Teks utama | `#1a1a1a` |
| Teks redup | `#6b7280` |
| Netral | `#fafafa` `#f4f4f5` `#e4e4e7` `#d4d4d8` `#a1a1aa` `#52525b` `#3f3f46` `#27272a` |
| Lencana amber | latar `#fef3c7` · teks `#92400e` |
| Kotak peringatan amber | latar `#fffbeb` · garis `#fde68a` · teks `#78350f` |
| Lencana merah | latar `#ffe4e6` · teks `#be123c` |
| Tombol bahaya | isi `#e11d48` · disentuh `#be123c` |
| Tombol bahaya bergaris | teks `#be123c` · garis `#fecdd3` · disentuh latar `#fff1f2` |

- **Tidak ada biru.** Cadangan memakai cokelat tanah, menggantikan `sky` di seluruh
  aplikasi (lencana dan tombol), supaya satu hal tetap satu warna.
- Status selalu ditulis dengan kata, tidak dengan warna saja.

### 8.3 Bentuk, jarak, bayangan

- Lebar isi maksimal **1600px**, tepi **24px (16px di ponsel)**, jarak antar-blok 14px
  — *menggantikan 1240px/20px di mockup (keputusan HRD 20 Oktober 2026)*. Satu wadah
  bersama untuk bilah atas dan isi (`KELAS_WADAH` di `src/app/hrd/_ui/Wadah.ts`),
  jadi wordmark sejajar dengan judul halaman; halaman tidak menulis lebarnya sendiri.
  Tabel memakai lebar tambahannya untuk kolom; paragraf keterangan tetap ±75 karakter
  per baris (`max-w-baca`); pop-up tidak ikut melebar. Tetap rapi di lebar ponsel
  (tabel bergulir di kotaknya sendiri).
- Sudut: tombol & isian **8px**, kartu & bilah tindakan **12px**, pop-up **16px**,
  lencana/chip **999px**.
- Bayangan: kartu & bilah tindakan `0 1px 3px rgb(0 0 0 / .1)`; menu ⋯ shadow-lg;
  pop-up shadow-xl. Latar di belakang pop-up gelap tembus pandang.

### 8.4 Komponen

- **Bilah atas**: putih, garis bawah `#e4e4e7`, **satu baris lurus setinggi ±56px**
  — *menggantikan bilah membungkus di mockup (keputusan HRD 20 Oktober 2026)*:
  `[infarm REKRUTMEN] [menu …] …… [jam WIB] [nama · peran ▾]`.
  - Menu berbentuk pil (aktif: latar `#e8f5e0`, teks `#00652d` 600), urutan tetap:
    Kandidat, Progress rekrutmen, Surat belum terkirim, Lowongan, Form screening,
    Test & norma, Simulasi psikotes. Tidak pernah turun ke baris kedua; kalau ruangnya
    kurang, menu bergulir mendatar di tempatnya (tepi yang masih berisi memudar).
  - "Pengguna" (admin saja), "Akun saya", dan "Keluar" ada di menu tarik pada tombol
    nama pengguna.
  - Jam satu baris: "Sel, 20 Okt 2026 · 13.48.13 WIB", Geist dengan angka tabular
    (bukan huruf mono), 12px redup.
  - Di ponsel: wordmark dan tombol nama tetap terlihat, menu bergulir mendatar, jam
    disembunyikan.
- **Tab tahap**: teks 13px 500 abu; aktif hijau 600 dengan garis bawah 2px; hitungan
  dalam pil (aktif: hijau muda); titik hijau 6px untuk "menunggu HRD".
- **Chip saringan**: pil bergaris; aktif garis hijau + latar `#e8f5e0`.
- **Bilah tindakan massal**: kartu putih bergaris hijau 1px, "N kandidat dipilih" +
  keterangan + tombol.
- **Tabel**: kartu putih, kepala kolom huruf besar abu, baris bergaris tipis
  `#f4f4f5`, baris terpilih `#f7fdf3`, kolom Tindakan rata kanan berisi satu tombol
  utama + tombol ⋯.
- **Tombol**: utama (hijau isi), sekunder (putih bergaris `#d4d4d8`), bahaya (merah
  isi), bahaya bergaris, Cadangan (cokelat isi). Padding 7–9px × 12–16px.
- **Pop-up**: kepala (judul Montserrat + keterangan 12px + tombol ✕), isi, kaki
  berlatar `#fafafa` dengan keterangan di kiri dan tombol di kanan. Pop-up panjang:
  kepala & kaki tetap, isi bergulir.
- **Saklar saluran**: kelompok tombol bersegmen (Email | WhatsApp).
- **Kotak pesan**: penanda tampil sebagai pil hijau muda; baris terkunci berlatar
  `#f4f4f5` dengan ikon gembok dan label "DIKUNCI" / "WAJIB ADA".
- Ikon: SVG garis 2px buatan sendiri (tanpa pustaka ikon), **tanpa emoji**.

## 9. Belum di lingkup ini

- **Pengaturan lowongan** (departemen, anggaran gaji opsional, user peminta dengan
  "ikut interview" dan "terima hasil: prescreening/psikotes/tes teknis", tab Dokumen,
  tab Psikotes baca saja) — menunggu mockup tersendiri. Yang boleh disentuh sekarang
  hanya yang diperlukan supaya prescreening bisa dipasang ke lowongan.
- Interview dijadwalkan per kandidat lalu dikirim bersamaan.
- Halaman pengelolaan template.

## 10. Keputusan lama yang dibatalkan

| Keputusan lama (CLAUDE.md) | Diganti dengan |
|---|---|
| 29 Agu 2026: form dikirim bersama undangan interview, urutan corong | Prescreening + SoW di tahap Lolos CV; form data diri tetap di interview |
| Tombol "Kirim link tes" di tab Lolos CV | Pindah ke tab Psikotes |
| 22 Sep 2026: "Jadwalkan interview langsung" dari Lolos CV | Tahap yang tidak dipakai lowongan dilewati otomatis |
| 22 Sep 2026: pratinjau WA tidak bisa disunting; tidak ada template terpilih | Template default per lowongan; suntingan sekali pakai atau simpan sebagai default |
| Link tes lewat WA hanya untuk satu kandidat | Antrean WhatsApp manual untuk banyak kandidat |
| Warna Cadangan `sky` | Cokelat tanah `#6b4e3d` |
| "Naskah ketentuan" | "SoW" (label saja) |
