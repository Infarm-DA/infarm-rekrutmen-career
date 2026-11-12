# Keputusan alur & UI — Progress rekrutmen (20 Oktober 2026)

Status: **final**, disetujui HRD 20 Oktober 2026. **Revisi siang hari yang sama**:
prescreening lewat WhatsApp & SoW lewat Google Docs (bagian 4), lebar area kerja &
bilah atas satu baris (bagian 8.3–8.4). **Tahap H1**: tautan SoW kembali disimpan di
lowongan lewat `{{sow}}` (bagian 4.2, 10). **30 Oktober 2026**: aksi massal untuk
keputusan, prescreening WhatsApp tanpa catatan keputusan, dan Tinjau hasil satu
jendela — lihat bagian **9g**; Perpanjang link, tab Psikotes & Tes teknis yang
diringkas, Detail Kandidat, dan versi mapping per kandidat — lihat bagian **9h**;
psikotes + tes teknis satu link — lihat bagian **9i**.
Bagian lama yang dicabut ditandai di tempatnya.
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
  - lowongan tanpa prescreening → kandidat Lolos CV langsung tampil di tab Psikotes
    ("belum dikirim link"). SoW tidak ikut menentukan, karena SoW kini lewat Google
    Docs (bagian 4.2);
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
    masuk (Lolos CV atau langsung Psikotes) beserta prescreening lowongannya dan
    modenya (lewat WhatsApp / lewat aplikasi);
  - tombol Simpan mati selama masih ada posisi kosong, dan menyebut berapa yang kosong;
  - **tidak mengirim apa pun.**
- Pemetaan posisi dilakukan **sekali** di sini. Sesudahnya hanya lewat ~~menu
  "Ubah data & posisi" (fitur yang sudah ada)~~ tombol **Edit** di panel **Detail
  Kandidat** (dicabut 30 Okt 2026 (9h)).
- Kolom tabel: Kandidat (nama + email) · Subjek email → posisi · Diterima · CV
  (+ "✓ dibuka jam") · Tindakan.

## 4. Lolos CV — prescreening

**Direvisi 20 Oktober 2026 siang.** Prescreening dikirim sebagai teks WhatsApp dan
dijawab kandidat lewat WhatsApp; jawabannya tidak disimpan di aplikasi.

- **Prescreening** = pertanyaan "tes awal" per lowongan sebelum psikotes. Berbeda dari:
  - **form data diri** (tetap dikirim bersama undangan interview), dan
  - **tes teknis / ujian tulis** (setelah psikotes). *(30 Okt 2026, 9i: satu link dengan
    psikotes, dikerjakan sesudahnya — bukan lagi hanya untuk yang lolos psikotes.)*

### 4.1 Dua mode per lowongan

| | **Lewat WhatsApp** (bawaan) | Lewat aplikasi |
|---|---|---|
| Pertanyaan | disusun di pustaka prescreening, dikirim sebagai **teks WA bernomor** | tautan `/s/` |
| Jawaban | dibalas kandidat di WhatsApp — **tidak disimpan di aplikasi** | tersimpan |
| Saluran kirim | WhatsApp saja | Email atau WhatsApp |
| Meninjau | ~~HRD membaca di WhatsApp, lalu **Catat keputusan**~~ — **dicabut 30 Okt 2026 (9g)**: HRD membaca di WhatsApp, lalu memutuskan langsung lewat tombol baris / aksi massal; tidak ada yang dicatat selain keputusannya | pop-up Tinjau jawaban (Tinjau hasil, 9g) |

- Mode dipilih per lowongan. Lowongan baru dan lowongan lama bawaannya **lewat
  WhatsApp**.
- **Mode lewat aplikasi adalah fitur yang sudah ada — TIDAK dihapus**, tetap bisa
  dipilih, tetapi tidak dikembangkan lebih jauh sekarang. Kunci jawaban pilihan ganda
  dan "jawaban tetap tersimpan walau SoW ditolak" **tidak dibangun** kalau belum ada;
  kalau sudah terlanjur dibangun, biarkan.
- Alasan HRD: database dipakai hanya untuk data penting. Catatan jujurnya: hematnya
  kecil (jawaban beberapa KB per kandidat). Yang ditukar adalah jejak jawaban —
  jawaban hanya ada di WhatsApp HRD, tidak terbaca HRD lain, tidak bisa dikirim ke
  user, dan hilang kalau ponselnya berganti.

### 4.2 SoW lewat Google Docs

- SoW tetap di **Google Docs**. Tautannya (URL) **disimpan di lowongan** — kotak
  "Tautan SoW (Google Docs)" di Rincian lowongan, kolom `positions.sow_url`, boleh
  kosong, hanya `http`/`https` — dan masuk ke pesan prescreening WhatsApp lewat
  penanda **`{{sow}}`**. Lowongan tanpa SoW: `{{sow}}` jadi kosong, dan jendela kirim
  **memperingatkan** beserta nama kandidatnya (tidak menahan pengiriman).
  (Tahap H1, setelah Revisi A — **membatalkan** keputusan malam 20 Okt "tautan
  ditulis/di-copas di template, tanpa kolom & tanpa `{{sow}}`". Yang lain dari
  keputusan malam itu tetap: `{{pertanyaan}}` opsional, tanpa template umum.)
- Template yang terlanjur memuat tautan ketikan **tidak dipindahkan otomatis**:
  `npm run laporan:sow-template` mendaftarnya, HRD yang memindahkannya.
- Sikap kandidat terhadap SoW tidak tercatat otomatis (tidak ada yang diklik
  kandidat). ~~Yang tercatat hanya pilihan yang diisi HRD di Catat keputusan.~~ —
  **dicabut 30 Okt 2026 (9g)**: pada mode WhatsApp sikap SoW tidak dicatat sama sekali.
- **Mode lewat aplikasi tetap seperti yang sudah dibangun**: SoW dipilih dari pustaka
  di pemetaan, kandidat menekan Setuju/Tidak bersedia di halaman tautan, dan itu
  tercatat di database. Begitu pula jawaban soalnya.
- Pustaka "SoW" (dulu "Naskah ketentuan") di aplikasi tidak dipakai mode WhatsApp
  dan **tidak dihapus**; labelnya tetap "SoW".
- ~~Jawaban SoW kandidat dicatat **manual oleh HRD** di pop-up Catat keputusan:
  **Setuju · Tidak setuju · Belum menjawab**. Ini **keterangan saja** — tidak
  mengunci apa pun; "Tidak setuju" tampil sebagai lencana amber.~~ — **dicabut
  30 Okt 2026 (9g)**.

### 4.3 Alur mode WhatsApp

- **Kirim prescreening** memakai jendela kirim bersama (bagian 6), saluran
  **WhatsApp saja**, berupa antrean manual.
  - Template **khusus per lowongan saja — tanpa template umum** (diskusi dengan HRD, 20 Okt 2026 malam — membatalkan `{{pertanyaan}}` wajib
dan template umum prescreening dari keputusan sore).
    Teks bebas tulisan HRD (boleh di-copas), penanda `{{nama}}`, `{{posisi}}`,
    `{{sow}}` (tautan SoW dari Rincian lowongan — bagian 4.2), dan
    `{{pertanyaan}}` yang **opsional**. Dua cara, dipilih lewat isi templatenya:
    - soal **ditulis/di-copas langsung** di template — terkirim persis seperti ditulis;
    - soal **disusun per poin** di pustaka prescreening, lalu `{{pertanyaan}}`
      ditaruh di template — diisi otomatis: bernomor, pilihan ganda a/b/c/…, judul
      bagian tetap judul, tanpa keterangan tambahan.
    Tidak ada `{{link}}` maupun `{{tenggat}}`. Template yang memuat `{{pertanyaan}}`
    sementara soal prescreening lowongannya belum ada yang terbit tidak bisa dikirim.
  - **Lowongan mode WhatsApp memakai prescreening kalau memasang form prescreening
    ATAU punya template** (diubah 21 Okt 2026, H7b — keputusan HRD). Yang memasang
    form tapi **belum punya template TIDAK melompati Lolos CV**: kandidatnya tetap di
    Lolos CV dengan lencana "template prescreening belum ada" dan tautan ke Template
    pesan. Ada atau tidaknya prescreening ditentukan pemetaan lowongan, bukan
    keberadaan template. Tanpa form DAN tanpa template, tahap Lolos CV dilewati dan
    kandidatnya langsung tampil di tab Psikotes.
    (Mode aplikasi: memakai prescreening kalau ada form prescreening yang dipasang.)
  - Nomor yang tidak terbaca: kandidat tidak bisa masuk antrean sampai nomornya
    dibetulkan (lewat "Ubah data & posisi"). Mode ini tidak punya jalur email.
- **Yang tercatat hanya**: "WA dibuka jam" dan judul template yang dipakai. Teks pesan
  dan jawaban kandidat **tidak disimpan**.
- Keadaan baris: **Belum dikirim** · **Dikirim lewat WA, menunggu jawaban** (+ diam N
  hari). Begitu keputusan ~~dicatat~~ diambil, kandidat pindah tab (Pindahkan ke
  Psikotes, Tidak lolos, Cadangkan).
- Chip: Semua · Belum dikirim · Menunggu jawaban WA.
- ~~Tindakan baris: **Kirim prescreening** (belum dikirim) atau **Catat keputusan**
  (sudah dikirim). "Catat keputusan" juga boleh dipakai pada yang belum dikirim lewat
  aplikasi — misalnya HRD mengirim dari ponselnya sendiri.~~ — **dicabut 30 Okt 2026
  (9g)**: tindakan baris = **Kirim prescreening** · **Pindahkan ke Psikotes** ·
  **Cadangkan** · **Tidak lolos**, ketiga keputusan juga massal. Tidak ada
  Tinjau hasil untuk kandidat mode WhatsApp.
- ~~**Pop-up Catat keputusan** (satu kandidat): ringkasan (posisi, kapan WA dibuka,
  template yang dipakai), keterangan bahwa jawaban ada di WhatsApp, pilihan SoW,
  catatan singkat (wajib untuk Tidak lolos, tidak sampai ke kandidat), lalu
  Tidak lolos · Cadangan · Lanjut ke psikotes.~~ — **dicabut 30 Okt 2026 (9g)**:
  pop-up ini dihapus; jawaban, sikap SoW, jam menjawab, dan catatan tidak disimpan.

### 4.4 Mode lewat aplikasi

Tetap seperti yang sudah dibangun: tautan `/s/`, keadaan baris (email terkirim, dibuka,
dijawab, kedaluwarsa), pop-up Tinjau jawaban dengan kaki keputusan yang sama.
~~"Buka kembali" untuk tautan yang kedaluwarsa (tanggal saja)~~ — **dicabut 30 Okt 2026
(9h)**: diganti **Perpanjang link** (tanggal + jam, link tetap, ditampilkan + Salin).

### 4.5 Gerbang psikotes

**Link psikotes hanya bisa diterbitkan** kalau keputusan prescreening "Lanjut" sudah
tercatat (~~mode apa pun~~ **mode aplikasi** — 30 Okt 2026, 9g), atau lowongannya tanpa
prescreening. **Dijaga server**, bukan cuma tombolnya. SoW tidak menjadi syarat.
**Mode WhatsApp (30 Okt 2026, 9g)**: "Pindahkan ke Psikotes" boleh tanpa keputusan
prescreening "Lanjut" yang dicatat lewat pop-up; perpindahan itu sendiri yang membuka
gerbangnya.

## 5. Psikotes

- Keadaan baris: Belum dikirim link · Email terkirim, belum mulai (+ diam N hari) ·
  Mengerjakan N dari M selesai (bilah kecil per tes) · Selesai, perlu ditinjau ·
  Kedaluwarsa. **Ditambah 30 Okt 2026 (9h)**: keadaan **Dibuka** (kandidat sudah
  membuka link, belum mulai) dan kanal **Email/WA**; Tes teknis mendapat lencana
  keadaan yang sama.
- ~~Tindakan baris Psikotes: Buka kembali · Lihat link tes · Buat link baru · Buka
  sesinya (dengan batalkan sesi & tambah waktu tes di halaman sesi)~~ — **dicabut 30 Okt
  2026 (9h)**: dihapus dari layar tab Psikotes & Tes teknis; "Buka kembali" dan "Lihat
  link tes" digantikan **Perpanjang link**.
- **Pop-up Kirim link psikotes**: kartu paket tes per lowongan (baca saja, nama asli
  + nama samaran), masa berlaku 1–90 hari, saluran, pesan per lowongan. Pesan tetap
  menyebut "24 jam" berapa pun masa berlakunya.
- ~~Tidak lolos massal **hanya** untuk yang belum mulai.~~ — **dicabut 30 Okt 2026
  (9g)**: Tidak lolos massal juga untuk yang sudah punya hasil. Yang sedang
  mengerjakan tetap **dikunci** sampai selesai — tidak bisa ditolak, dicadangkan,
  atau dipindahkan; di aksi massal ia dilewati (dikonfirmasi HRD 30 Okt 2026, 9g).
- ~~Tab **Prescreening** pada mode WhatsApp berisi: keputusan & siapa/kapan, status SoW,
  catatan HRD, dan kalimat "jawaban ada di WhatsApp, tidak tercatat di aplikasi".~~ —
  **dicabut 30 Okt 2026 (9g)**: SoW dan catatan tidak dicatat lagi; isi tab ini untuk
  mode WhatsApp diputuskan saat rancangan.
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
- **Template per jenis kiriman × saluran, dengan cakupan per jenis** (sejak Tahap H3,
  `cakupanTemplate()`): prescreening mode WhatsApp **per lowongan saja, tanpa template
  umum**; undangan psikotes dan penolakan **umum saja**; hanya prescreening mode
  aplikasi yang punya template umum **dan** per lowongan. Jendela kirim menyebut
  sumbernya. Kalau yang dipilih berasal dari beberapa lowongan, pesannya tampil dalam
  **tab per lowongan** (untuk template umum, suntingannya satu untuk semua tab).
- Penanda: `{{nama}}`, `{{posisi}}`, `{{link}}`, `{{tenggat}}`. `{{link}}` wajib ada —
  **kecuali** prescreening mode WhatsApp, yang tidak punya `{{link}}` sama sekali dan
  memakai `{{pertanyaan}}` sebagai penanda **opsional** (bagian 4.3).
- ~~**Kalimat terkunci pada undangan psikotes tetap dikunci** sampai halaman template
  dibuat~~ — **berakhir saat halaman template dibangun (Tahap H3, 20 Okt 2026)**.
  Aturan pemeriksaan finalnya di bagian 9a: `{{link}}` dan nama asli tes tetap
  ditolak; "24 jam" dan "mohon tidak diteruskan" jadi peringatan.
- Suntingan berlaku untuk: **pengiriman ini saja** (bawaan) atau **perbarui template
  default lowongan ini**.
- **Teks yang benar-benar terkirim disimpan per kandidat**, termasuk suntingan sekali
  pakai — **kecuali prescreening mode WhatsApp**: di sana yang dicatat hanya jam
  dibuka dan judul template.
- Email: satu permintaan per kandidat, berurutan; yang gagal disebut namanya.
  Pengiriman lebih dari ±150 sekaligus **ditolak dengan pesan jelas** (batas hosting
  200/jam). Antrean per jam **ditunda**: volume sebesar itu belum terjadi
  (keputusan HRD 20 Okt 2026), dan baru dikerjakan kalau mulai dibutuhkan, setelah
  Vercel Pro aktif.
- Penegasan sebelum email berangkat (`KonfirmasiKirim`) tetap ada.
- Halaman khusus pengelolaan template: **dibangun Tahap H3** — lihat bagian 9a.
  Sejak itu undangan psikotes dan penolakan hanya punya **template umum**, jadi
  "perbarui template default lowongan ini" berganti "perbarui template umum" untuk
  keduanya; prescreening tetap per lowongan.

## 7. Tidak lolos & Mengundurkan diri

- Ada di **setiap tab**, lewat menu ⋯ per baris: ~~Cadangan~~ **Cadangkan** · Mengundurkan
  diri · Tidak lolos (merah) | ~~Rincian lamaran · Ubah data & posisi~~ **Detail
  Kandidat** (dicabut 30 Okt 2026 (9h) — label tombol "Cadangkan"; Rincian, Rincian
  lamaran, dan Ubah data & posisi jadi satu panel dengan tombol Edit).
- ~~Mengundurkan diri: alasan teks bebas, boleh kosong~~ — **dicabut 30 Okt 2026 (9h)**:
  alasan **wajib dari dropdown** (daftar sementara di 9h, jawaban HRD 7 — terpisah dari
  alasan Tidak lolos), catatan tambahan opsional, wajib untuk "Lainnya"; data lama teks
  bebas tetap ditampilkan apa adanya.
- ~~Massal hanya di tab/keadaan yang **belum punya hasil untuk ditinjau** (Inbox, Lolos
  CV yang belum menjawab, Psikotes yang belum mulai).~~ — **dicabut 30 Okt 2026
  (9g)**: HRD meninjau satu per satu, lalu menjalankan keputusannya secara massal,
  termasuk atas kandidat yang sudah menjawab / sudah punya hasil.
- ~~Alasan **wajib** kalau sudah ada hasil yang ditinjau; **opsional** di Inbox.~~ —
  **tidak berlaku lagi sejak 26 Okt 2026** (dikonfirmasi HRD 30 Okt 2026): alasan
  **wajib di semua tahap, termasuk Inbox** — dipilih dari dropdown alasan
  (`alasan-tidak-lolos.ts`), catatan tambahan opsional. Berlaku juga untuk Tidak
  lolos massal (satu alasan untuk semua atau per kandidat, 9g).
- Kabar: Email · WhatsApp (antrean) · Tidak dikabari. Template penolakan **satu bunyi
  di tahap mana pun** (21 Okt 2026); template per tahap belum dibangun — datanya
  sudah disiapkan (slot `tahap` di `kunciSasaran()`).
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

- Lebar isi maksimal **1600px**, tepi **24px** (16px di ponsel), jarak antar-blok 14px.
  Satu wadah bersama untuk bilah atas dan isi halaman. Menggantikan 1240px di mockup
  (keputusan HRD 20 Okt 2026 siang: tepi di layar lebar terlalu longgar). Paragraf
  keterangan tetap ±75 karakter per baris; pop-up tidak ikut melebar.
- Tetap rapi di lebar ponsel: tabel bergulir di kotaknya sendiri.
- Sudut: tombol & isian **8px**, kartu & bilah tindakan **12px**, pop-up **16px**,
  lencana/chip **999px**.
- Bayangan: kartu & bilah tindakan `0 1px 3px rgb(0 0 0 / .1)`; menu ⋯ shadow-lg;
  pop-up shadow-xl. Latar di belakang pop-up gelap tembus pandang.

### 8.4 Komponen

- **Bilah atas**: **satu baris lurus**, tinggi ±56px, putih, garis bawah `#e4e4e7`.
  Urutan: wordmark "infarm" + label "REKRUTMEN" cokelat · menu berbentuk pil (aktif:
  latar `#e8f5e0`, teks `#00652d` 600), tidak pernah turun baris — bergulir
  mendatar kalau sempit · jam satu baris "Sel, 20 Okt 2026 · 13.48.13 WIB" (Geist,
  angka tabular, 12px redup) · tombol "nama · peran ▾" berisi Pengguna (admin),
  Akun saya, Keluar.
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
- **Kotak pesan**: penanda tampil sebagai pil hijau muda. Hanya baris `{{link}}` yang
  bergembok (berlatar `#f4f4f5`, label "WAJIB ADA"). Sejak Tahap H3 dua kalimat
  undangan psikotes ("24 jam", "mohon tidak diteruskan") tidak lagi bergembok —
  keduanya cuma diperingatkan kalau hilang (bagian 9a).
- Ikon: SVG garis 2px buatan sendiri (tanpa pustaka ikon), **tanpa emoji**.

## 9. Belum di lingkup ini

- **Pengaturan lowongan** (departemen, anggaran gaji opsional, user peminta dengan
  "ikut interview" dan "terima hasil: prescreening/psikotes/tes teknis", tab Dokumen,
  tab Psikotes baca saja) — **sudah diputuskan di bagian 9a** beserta mockupnya.
- Interview dijadwalkan per kandidat lalu dikirim bersamaan.
- Halaman pengelolaan template — **sudah diputuskan di bagian 9a**.

## 9a. Halaman penunjang (keputusan 20 Okt 2026 sore — mockup baris 4–6)

Acuan tampilan: `docs/mockup/halaman-penunjang/`. Prompt pembangunannya:
[`rencana/prompt-halaman-penunjang.md`](rencana/prompt-halaman-penunjang.md) (terpisah dari
prompt Tahap 1–6).

Menu bilah atas: Kandidat · Progress rekrutmen · Surat belum terkirim ·
**Pengaturan lowongan** · **Template pesan** · **Psikotes**. "Lowongan" dan "Form
screening" digabung jadi **Pengaturan lowongan**; "Test & norma" dan "Simulasi psikotes"
digabung jadi **Psikotes**. Alamat lama tetap bisa dibuka — dialihkan, dan sejak
22 Okt 2026 **permanen** (308) karena isi halaman barunya sudah final.

**Pengaturan lowongan** — tab Lowongan · Dokumen.
- Lowongan: departemen (daftar dikelola HRD, bukan ketik bebas), anggaran gaji
  opsional berupa rentang (hanya terlihat HRD, tidak pernah ke kandidat atau user).
- Rincian lowongan: informasi lowongan; user peminta dengan "ikut interview" dan
  "terima hasil: prescreening / psikotes / tes teknis" (bawaan saat mengirim hasil,
  bisa diubah saat mengirim; formulir data diri tidak pernah ke user); pemetaan:
  prescreening + mode, **tautan SoW Google Docs disimpan di lowongan** dan dipakai
  lewat `{{sow}}` (bagian 4.2), paket psikotes berurutan, tes teknis, formulir data diri; kartu
  "perjalanan pelamar lowongan ini".
- Dokumen: pustaka prescreening (dengan pratinjau teks `{{pertanyaan}}`), tes teknis,
  formulir data diri. SoW lewat aplikasi tidak dipakai (tidak dihapus).
- **Dibangun Tahap H2 (20 Okt 2026).** Yang ditetapkan saat membangunnya, dan selisih
  dengan mockup:
  - Rincian lowongan berupa **halaman** `/hrd/pengaturan-lowongan/[id]`, menggantikan
    jendela Rincian lama **dan** sub-tab Pemetaan lowongan (dibuang). Tab Dokumen jadi
    satu tingkat.
  - **"Terima hasil" = izin per bagian**: bagian yang dicentang saat mengirim disimpan di
    tautan hasil, dan halaman user hanya menampilkan itu. Tautan lama tetap psikotes +
    tes teknis. User lama: ikut interview **ya**, terima psikotes & tes teknis **ya**,
    terima prescreening **tidak** — sama dengan perilaku sebelumnya.
  - **Hasil prescreening ke user** ikut tautan hasil per sesi tes, jadi baru bisa dikirim
    setelah link psikotes dibuat. Isinya keputusan + sikap SoW + tanggal saja (kedua
    mode); catatan HRD dan jawaban tidak pernah ikut.
  - "Ikut interview" mengisi tamu undangan untuk jadwal **pertama** saja.
  - Mockup PL-Rincian hanya punya kotak tautan SoW; lowongan **mode aplikasi** tetap
    memilih SoW dari pustaka di Rincian (tanpa itu pilihannya tidak bisa diubah di
    mana pun).
  - Pratinjau `{{pertanyaan}}` memakai `teksPertanyaanWa()` (`screening.ts`) — penyusun
    yang sama dengan pesan sungguhan; `prescreening-wa.ts` khusus server.
  - Daftar departemen berangkat **kosong** (contoh di mockup bukan data). Gabungkan dan
    Hapus tetap ada di kartu lowongan walau tidak tergambar di mockup.

**Template pesan** — jenis: Prescreening (WA) · Undangan psikotes · Undangan interview ·
Tidak lolos.
- Prescreening (WA): template **khusus per lowongan saja, tanpa template umum** —
  lowongan tanpa template = tanpa prescreening, **kecuali** lowongan itu memasang
  form prescreening: kandidatnya tertahan di Lolos CV sampai template ditulis
  (diubah H7b, 21 Okt 2026 — bagian 4.3). Simpan lewat aksi
  `TEMPLATE` route `/api/hrd/kiriman` (jenis `PRESCREENING_WA`); pemeriksanya
  `periksaTemplateKiriman()` dan `halanganPrescreeningWa()` yang sudah ada.
- Undangan psikotes: satu template umum per saluran (email, WA).
- Undangan interview: **layarnya** pindah ke Template pesan, **datanya tetap di
  `wa_templates`** (bukan `template_kiriman` — penyatuan ditunda, K4 bagian 9c;
  pemeriksanya `periksaTemplateKiriman()` yang sama); variasi boleh,
  dan **satu variasi boleh ditandai default** — terpilih lebih dulu di panel kirim WA,
  HRD masih bisa menggantinya (keputusan HRD 20 Okt 2026; membatalkan "tidak ada
  template yang terpilih lebih dulu" dari 22 Sep).
- Tidak lolos: **satu template umum untuk semua tahap**; per tahap dibangun menyusul
  (datanya sudah siap tanpa migrasi — kolom `tahap` di `template_kiriman`).
- **Pemeriksaan final** (dibangun Tahap H3, 20 Okt 2026) — satu pemeriksa
  (`periksaTemplateKiriman()`), dipakai halaman ini, jendela kirim (termasuk suntingan
  sekali pakai), jendela Tidak lolos, formulir Input lamaran, dan server:
  - **ditolak**:
    - `{{link}}` hilang (undangan psikotes);
    - nama asli tes tertulis — **di semua jenis pesan**, isi dan perihal; daftar dari
      `nama-tes.ts` + nama tes di database, dicocokkan sebagai kata utuh tanpa peduli
      besar-kecil huruf ("discount" tidak tertangkap sebagai DISC);
    - `{{sow}}` dipakai di jenis selain prescreening WA;
    - `{{link}}`/`{{tenggat}}` dipakai di prescreening WA;
    - undangan psikotes yang menyebut `{{tenggat}}` atau lama berlaku dalam
      hari/minggu/bulan — kandidat bisa mengira waktunya lebih panjang daripada masa
      berlaku link sebenarnya (dikonfirmasi HRD 20 Okt 2026).
  - **peringatan saja**:
    - "mohon tidak diteruskan kepada orang lain" dihapus;
    - tenggat "24 jam" dihapus, atau angka jamnya diubah (mis. "48 jam");
    - `{{sow}}` tidak dipakai padahal lowongan punya tautan SoW;
    - `{{sow}}` dipakai padahal lowongan belum punya tautan SoW.
  - **`{{pertanyaan}}` tidak diperiksa saat disimpan** (opsional). Baris lama "dipakai
    padahal soal belum terbit → peringatan" **dihapus**: keadaan itu tetap menahan
    saat **dikirim**, karena kandidat akan menerima "jawab pertanyaan berikut" tanpa satu
    soal pun; halaman template menampilkannya sebagai "boleh disimpan, belum bisa dikirim".
- Pratinjau menampilkan pesan yang **sudah terisi** untuk kandidat contoh (tautan SoW dan
  soal prescreening sungguhan); jendela kirim prescreening WA menampilkannya untuk
  kandidat pertama yang dipilih.
- Tercatat siapa dan kapan terakhir mengubah.
- **Selisih dengan mockup TP-Prescreening:** baris "Umum (cadangan)" **tidak dibangun** —
  prescreening WA khusus per lowongan, lowongan tanpa template = tanpa prescreening
  (Revisi A, bagian 4.3).

**Psikotes** — tab Tes · Video instruksi · Simulasi. **Semua HRD boleh melihat dan memakai
Simulasi; mengubah (aktif/mati tes, tautan video, norma, gambar CFIT) hanya admin**;
setiap perubahan dicatat beserta siapa dan kapan. (Sebelumnya tertulis "hanya admin" —
diselaraskan dengan keputusan Tahap H4, 20 Okt 2026.)
- Panel **Kelengkapan**: hal yang masih menunggu HRD/psikolog.
- **Norma**: unggah berkas untuk perubahan besar, **ubah sel** untuk perubahan kecil.
  Keduanya lewat pemeriksa yang sama dengan importer (tidak boleh berlubang atau
  bertumpang tindih), wajib alasan, selalu menjadi **versi baru** (versi lama tidak
  dihapus); HRD memilih hasil lama tetap atau dihitung ulang.
  - **Dibangun Tahap H5 (21 Okt 2026)** — halaman `/hrd/psikotes/norma/[kode]` untuk
    PAPI, DISC, Kraepelin kotak, CFIT (tabel IQ). Yang ditetapkan saat membangunnya:
    - Lingkupnya hanya tabel norma berversi; kategori/interpretasi IQ, interpretasi
      Kraepelin, dan profil DISC tetap berkas + deploy. **Deskripsi PAPI ikut** bisa
      diubah (berversi bersama batasnya).
    - Ubah sel = mengubah nilai sel saja; menambah/membuang baris rentang lewat unggah.
      DISC boleh unggah satu dari dua berkas.
    - Alasan wajib juga untuk importer terminal (`--alasan`).
    - Setiap versi mencatat asal (berkas repo / unggah / ubah sel), alasan, pembuat,
      versi yang digantikan, dan sidik isi; layar dan `npm run periksa:norma`
      menyebut apakah versi berlaku sama dengan berkas di repo. Tombol unduh CSV
      menghasilkan berkas bernama sama dengan di repo.
    - "Hitung ulang semua" berjalan bertahap dan bisa dilanjutkan; hasil yang dihitung
      dengan **rumus lain dilewati** (hitung ulang selalu memakai rumus yang berlaku).
    - Tombol "Hitung ulang" per hasil: **sejak H7b (21 Okt 2026) hanya admin**, versi
      norma dipilih tegas, alasan wajib, memakai rumus hasil itu sendiri, tercatat, dan
      tidak mengubah salinan yang sudah dikirim ke user. Halaman hasil tetap menyebut
      kalau hasil itu dihitung dengan versi lain.
    - Melihat & mengunduh semua HRD; mengubah hanya admin.
- **CFIT** (50 soal, 4 bagian): sekarang hanya **mengganti gambar** dengan pindaian lebih
  tajam tanpa mengubah soal, kunci, maupun norma; kunci tersembunyi kecuali dibuka
  (pembukaan dicatat). **Menambah soal ditunda** — butuh tabel IQ baru dari psikolog.
  - **Dibangun Tahap H6 (21 Okt 2026)** — halaman `/hrd/psikotes/cfit` (bank asli 4 bagian
    + soal contoh Simulasi). Yang ditetapkan saat membangunnya:
    - Semua HRD melihat gambar soal; **membuka kunci dan mengganti gambar hanya admin
      untuk sekarang** — HRD biasa dibolehkan mengganti gambar di tahap berikutnya.
    - Gambar pindah ke bucket **privat** Supabase `soal-cfit` (terpisah dari bucket
      video), **dialirkan lewat route**, tidak lewat tautan tertanda. Browser orangnya
      sendiri boleh menyimpan gambar sejam (`private, max-age=3600`, dulu `no-store`)
      supaya Perbesar dan kembali ke soal tidak memakan kuota Supabase lagi.
    - Pengganti: JPEG, lebar ≥ 1.500 px, ≤ 4 MB; konfirmasi "soal yang sama" + alasan
      wajib; gambar lama tetap tersimpan; dicatat siapa, kapan, alasannya.
    - Folder gambar di repo tetap ada sebagai **arsip**, tidak dilayani ke siapa pun
      setelah pemindahan selesai.
    - Selisih dengan mockup: semua soal satu bagian ditampilkan (bukan "+8 lainnya");
      tombol "pulihkan versi lama" belum ada; label "versi 1" tetap
      `TestDefinition.version`, karena mengganti gambar bukan versi bank soal baru.
- **Video instruksi**: enam tautan YouTube disimpan di database, berlaku tanpa deploy;
  tautan Google Drive ditolak.
- **Dibangun Tahap H4 (20 Okt 2026)** — tab Tes, Kelengkapan, Video, dan izin. Selisih
  dengan mockup:
  - Kolom Tindakan PS-Tes **dibangun Tahap H6**: tombol "Bank soal" (CFIT) dan "Norma";
    urutan baris mengikuti mockup (PAPI · DISC · Belbin · Kraepelin · CFIT). "Lihat soal"
    untuk tes lain **belum** ada — halamannya belum dibangun. Riwayat versi norma tetap
    terbaca di bagian tertutup di bawah tabel.
  - Bank soal contoh CFIT tidak punya baris sendiri (selalu mati, hanya Simulasi);
    disebut di baris CFIT. Kraepelin bentuk kolom tampil sebagai baris sendiri kalau ada.
  - "Norma berlaku" = nama + versi + tanggal tabel norma aktif dari database; tanpa
    norma aktif "—".
  - Kelengkapan **dihitung** (bank soal, engine, norma tanpa versi aktif, deskripsi
    kategori kosong, tautan YouTube kosong, gambar CFIT < 1.500 px) atau **dicatat
    tangan** di `prisma/data/kelengkapan-psikotes.json` (hanya yang tercatat di README
    "Belum dikerjakan"), dan layar membedakan keduanya.

## 9b. Paket tes, lowongan ditutup, dan hasil lama (keputusan HRD 21 Okt 2026)

Tahap H2–H6 dibangun sebelum keputusan ini; yang di bawah melengkapinya.

**1. Paket tes berubah**
- ~~Mengubah paket tes lowongan hanya berlaku untuk kandidat yang **belum** diterbitkan
  link psikotesnya; link yang sudah terbit tetap memakai paket lama. Sebelum menyimpan,
  Rincian lowongan menyebut berapa kandidat berjalan yang **tidak** ikut berubah, beserta
  namanya.~~ — **dicabut 30 Okt 2026 (9h)**: kandidat yang link-nya sudah terbit tapi
  **belum membuka** link ikut versi mapping baru dengan link yang sama; peringatan di
  Rincian lowongan menyebut jumlah per kondisi (lihat 9h butir 8).
- Mengubah paket **satu kandidat** yang linknya sudah terbit ("Sesuaikan tes") =
  menerbitkan **link baru**; link lama mati. *(30 Okt 2026, 9h butir 8: link baru ini
  hanya untuk kandidat yang **sudah membuka tapi belum mulai**; yang belum membuka
  memakai link yang sama. ~~Sesuaikan tes juga untuk sesi yang sudah berjalan /
  selesai (menambah tes, membuka lagi sesi)~~ — dicabut 30 Okt 2026 (9h, jawaban
  HRD 3): tidak muncul untuk yang sedang mengerjakan atau sudah selesai.)* Jendelanya menegaskan bahwa HRD wajib
  memberi tahu kandidat (centang wajib), lalu membuka jendela kirim bersama (email /
  antrean WhatsApp) untuk link barunya. Tes yang sudah selesai dikerjakan tidak hilang.

**2. Lowongan ditutup** saat masih ada kandidat berjalan: prosesnya tetap jalan, tapi
baris kandidat diberi lencana **"lowongan ditutup"** di semua tab Progress rekrutmen
("lewat tanggal tutup" amber kalau tanggal tutupnya lewat tanpa ditutup HRD). Kartu
lowongan dan Rincian lowongan menyebut berapa kandidat masih berjalan; menutup lowongan
yang masih punya kandidat berjalan ditegaskan lebih dulu. "Berjalan" = di tab perjalanan
selain Bergabung (Cadangan, Tidak lolos, dan Mengundurkan diri tidak dihitung).

**3. Hasil lama setelah norma baru.** Saat menyimpan versi norma baru, HRD memilih:
- a. **tidak menghitung ulang** (bawaan) — hanya kandidat berikutnya yang memakai norma
  baru;
- b. **hitung ulang hasil dalam rentang tanggal selesai dikerjakan** (dari–sampai, hari
  WIB), dengan pilihan:
  - **jangan ubah hasil yang sudah dikirim ke user** (bawaan) — halaman user tetap
    menampilkan versi saat dikirim; halaman hasil HRD menampilkan keduanya
    berdampingan ("dilihat user" dan "sekarang");
  - **perbarui juga hasil yang sudah dikirim ke user**.

  Sebelum dijalankan tampil berapa hasil dihitung ulang (dan dari versi mana), berapa
  yang sudah dikirim ke user, dan ke user siapa saja.
- Hasil psikotes yang dikirim ke user **membeku**: salinannya disimpan saat surat
  terkirim, dan halaman user membaca salinan itu. Hasil tes yang selesai **sesudah**
  kiriman terakhir baru tampil di halaman user setelah HRD mengirim lagi.
- Hasil yang sudah dikirim **sebelum** fitur ini ada dibekukan sekali lewat
  `npm run bekukan:hasil-terkirim`, dengan nilainya saat itu (yang sudah bisa dibaca user);
  skrip menyebut mana yang persis dikirim dan mana yang dihitung sesudahnya.
- Halaman hasil HRD, jendela Tinjau hasil, dan halaman user menyebut "dihitung dengan
  norma … versi … (tanggal)".
- Setiap hitung ulang tercatat: siapa, kapan, versi asal → versi baru, rentang, jumlah
  hasil, dan apakah hasil terkirim ikut diperbarui. Berjalan bertahap dan bisa
  dilanjutkan; hanya satu hitung ulang berjalan per tes.

**4. Lowongan mode WhatsApp yang memasang prescreening tanpa template** (H7b, 21 Okt
2026): **tidak melompati Lolos CV**. Kandidatnya tetap di Lolos CV dengan lencana
"template prescreening belum ada"; ada atau tidaknya prescreening ditentukan pemetaan
lowongan, bukan keberadaan template. Mengubah sebagian keputusan Revisi A ("lowongan
tanpa template = tanpa prescreening") — lihat bagian 4.3.

**Peringatan dua HRD** (rekomendasi saat membangun, belum dirinci HRD): kalau dua HRD
mengubah hal yang sama bersamaan, yang menyimpan belakangan **ditolak** dengan kalimat
"sudah diubah orang lain … muat ulang", bukan menimpa diam-diam. Berlaku untuk paket &
rincian lowongan, Sesuaikan tes, simpan norma, dan hitung ulang.

*Keadaan 22 Okt 2026:* penolakannya sudah berjalan (Rincian lowongan membawa waktu
"diubah pada"; Sesuaikan tes memakai sidik link; norma & hitung ulang memakai versi
berlaku dan satu jalan terbuka per tes). Ditambah H7c: **enam pop-up tindakan**
(Kirim, Catat keputusan, Tinjau hasil, Tinjau jawaban, Tidak lolos, Sesuaikan tes)
menampilkan "sedang dibuka {nama} sejak {jam}" kalau HRD lain membuka kandidat yang
sama dalam 10 menit terakhir — peringatan, bukan kunci. Dua simpanan Rincian lowongan
yang tiba **nyaris bersamaan** (P17) dijaga atomik sejak 22 Okt 2026 — lihat 9c.

**Database staging** — **sudah ada** (21 Okt 2026, H7b): proyek Supabase terpisah,
`.env.staging`, `npm run staging:migrasi`, `npm run seed:staging`, dan `npm run uji:alur`
(Playwright, skenario ujung ke ujung). Aplikasi dan skripnya **menolak** berjalan kalau
alamat databasenya produksi. Surat di staging ditahan, dialihkan ke satu alamat uji,
atau — di Preview dengan kotak uji sendiri (`MAIL_UJI_KIRIM_LANGSUNG`) — dikirim
langsung **hanya ke tujuan yang diizinkan** (infarm.co.id, contoh.test, dan
`MAIL_UJI_IZIN_TUJUAN`); tujuan lain ditahan dan dicatat (K2, 9c). Migrasi,
`bekukan:hasil-terkirim`, dan hitung ulang rentang dijalankan di staging lebih dulu,
lalu halaman user & halaman hasil diperiksa, baru di produksi.

## 9c. Keputusan HRD 22 Oktober 2026 (audit rencana, bagian 6B)

Dari `docs/audit-rencana-2026-10-22.md`. Tidak ada migrasi.

**K1 — mencabut izin "Terima …" menyempitkan tautan yang sudah terbit.** Mencabut
centang "Terima prescreening/psikotes/tes teknis" seorang user peminta menghapus
bagian itu dari semua tautan `/u/` miliknya yang masih berlaku; tautan yang tidak
menyisakan bagian apa pun ikut dicabut. Penegasan sebelum simpan menyebut berapa
tautan yang ikut berubah. Mencentang kembali **tidak** melebarkan tautan lama — HRD
mengirim ulang. *(30 Okt 2026, 9i butir 8: "psikotes" dan "tes teknis" jadi satu izin —
setelah dibangun, mencabutnya menyempitkan kedua bagian sekaligus; prescreening tetap
sendiri.)*

**K2 — kirim langsung staging hanya ke tujuan yang diizinkan.** Domain `infarm.co.id`,
`contoh.test`, ditambah daftar alamat `MAIL_UJI_IZIN_TUJUAN`. Tujuan lain ditahan dan
dicatat (tampil di "Surat belum terkirim" staging). Dipaksa di kode, bukan kebiasaan.

**K3 — jejak pengiriman menentukan mode prescreening seorang kandidat.** Yang sudah
dikirimi lewat WhatsApp tidak bisa dikirimi tautan `/s/` (dan sebaliknya) walau mode
lowongan berubah. Yang sudah dikirimi prescreening tetap butuh keputusan "Lanjut"
yang tercatat walau prescreening dilepas dari lowongan. Menutup P2 & P6.

**K4 — template undangan interview tetap di `wa_templates`**, tetapi diperiksa
`periksaTemplateKiriman()` yang sama dengan pesan lain (nama asli tes ditolak, penanda
asing ditolak, `{{tanggal}}`/`{{jam}}` wajib). **Penyatuan tabel ditunda — penyimpangan
sah** dari rencana H3 ("satu tabel `template_kiriman`"); data dan layarnya tidak
berubah.

**K5 — unduh CSV norma hanya admin** (halaman dan route). Melihat tabel norma tetap
untuk semua HRD.

**K6 — Bank soal CFIT:** teks penjelasan "tambah/ubah soal" sudah cukup; tidak perlu
tombol mati.

Sekaligus dibereskan: penjaga dua HRD dibuat atomik (Rincian lowongan: `diubahPada`
wajib + update bersyarat; Catat keputusan WA: transaksi + kunci baris, keputusan kedua
409), dan kotak "Yang terjadi setelah disimpan" di Pindahkan ke Lolos CV menyebut mode
prescreening, status template, dan tautan SoW Google Docs.

## 9d. Waktu per tahap rekrutmen (keputusan HRD 21 Oktober 2026)

Tujuannya: HRD bisa mengevaluasi berapa lama tiap tahap berjalan, dipisah antara
waktu yang menunggu HRD dan waktu yang menunggu kandidat atau jadwal, supaya
terlihat di tahap mana proses paling lama. Ditampilkan di halaman **Kandidat**
yang sudah ada — tidak ada halaman maupun menu baru.

Bagian ini ditulis dua kali. Bagian pertama (riwayat tahap, jam jawaban
prescreening WA, isi awal, pemeriksaan konsistensi) dikerjakan M2a, 23 Oktober
2026. Bagian kedua — fungsi hitung durasi, jam kerja HRD, hari libur, agregasi,
dan halaman Kandidat — menyusul dari pekerjaan berikutnya, dan ditulis di bawah
judul "9d (lanjutan)".

**Riwayat tahap.** Setiap aksi yang mengubah tab atau keadaan baris kandidat
meninggalkan satu catatan berjam: tahap asal, tahap tujuan, kejadiannya (tautan
terbit, WA dibuka, kandidat menjawab, mulai tes, selesai, diputuskan,
dijadwalkan, penawaran dikirim/dijawab, bergabung, tidak lolos, cadangan,
mengundurkan diri, …), siapa yang melakukannya, dan sumbernya (dicatat saat
kejadian, atau perkiraan dari data lama).

- Catatan ini **hanya ditambah**; tidak pernah diubah atau dihapus lewat
  aplikasi.
- **Cara tab dihitung tidak berubah.** Riwayat hanya catatan waktu.
- Ditulis bersamaan dengan aksinya. Kalau catatannya gagal disimpan, aksinya
  ikut batal dan HRD diberi tahu untuk mengulang — tidak ada aksi yang berjalan
  tanpa jejak waktu.
- "Siapa" disimpan, tetapi **tidak ada angka per HRD di layar**.

**"Kandidat menjawab pada" di Catat keputusan prescreening WA.** Isian opsional
tanggal dan jam (24 jam, WIB). Kalau diisi, lama tahap Lolos CV bisa dipisah
jadi waktu kandidat (dikirim → menjawab) dan waktu HRD (menjawab → keputusan);
kalau kosong, selangnya dihitung **bercampur**. Jamnya tidak boleh di masa depan
dan tidak boleh lebih awal dari saat WA dibuka. Isi jawaban kandidat **tetap
tidak disimpan** (bagian 4.1).

**Data lama.** Diisi sekali dari jam yang benar-benar ada di data, ditandai
"perkiraan"; yang tidak ada dibiarkan kosong — tidak ada jam yang ditebak. Yang
paling bolong: **jam kandidat ditandai Lolos CV tidak pernah tercatat**, jadi
lama tahap Inbox untuk kandidat lama hanya bisa dihitung untuk yang gugur di
Inbox. Penulisan ke produksi menunggu persetujuan setelah laporan cakupannya
dibaca.

## 9e. Penyunting dokumen & lowongan ditutup (M1, keputusan 23 Oktober 2026)

Mockup: `docs/mockup/halaman-penunjang/PL-Dokumen-Daftar`, `PL-Dokumen-Prescreening`,
`PL-Dokumen-TesTeknis`, `PL-Dokumen-DataDiri`, `PL-Lowongan-Ditutup`.

**1. Daftar dokumen per jenis** (tab Dokumen): Prescreening · Tes teknis · Formulir data
diri; kolom Dokumen (bagian · pertanyaan), Dipakai di lowongan (hanya yang **dibuka**,
prescreening beserta modenya), Versi, Terakhir diubah (siapa & kapan), Sunting + menu ⋯
(Riwayat versi, Hapus dokumen); chip Semua · Dipakai · Belum dipakai; pratinjau teks
`{{pertanyaan}}` + Salin teks untuk prescreening.

**2. Penyunting HALAMAN PENUH** `/hrd/pengaturan-lowongan/dokumen/[id]` (alamat baru),
tiga kolom yang turun bertumpuk: susunan (bisa diseret), kartu (satu terbuka), pratinjau
langsung. Dua tombol simpan:
- **Simpan sebagai versi N+1** — terbit **dan** berlaku. Lowongan menunjuk dokumennya,
  bukan versinya, jadi **pengiriman berikutnya memakai versi baru**; yang sudah terkirim
  tidak berubah. Kotak amber menyebut lowongan dibuka yang memakainya sebelum menyimpan.
- **Simpan draf** — tanpa nomor versi, tidak dikirim ke siapa pun. Draf yang ada
  ditawarkan lewat kotak "Ada draf belum terbit dari …".
- Perubahan yang belum disimpan (draf maupun versi) ditanyakan sebelum meninggalkan halaman.
- Dua HRD menyimpan bersamaan: yang belakangan ditolak ("sudah diubah orang lain").

**3. Jenis isian yang disetujui**
- Prescreening: Isian singkat, Isian panjang, Pilihan ganda (+ boleh memilih lebih dari
  satu), keterangan untuk kandidat. "Wajib dijawab" berlaku untuk mode lewat aplikasi.
  Kunci pilihan ganda yang sudah ada **dipertahankan**.
- Tes teknis: petunjuk pengerjaan (sebelum soal), Isian singkat, Isian panjang, **Tautan
  hasil kerja**, dan **tautan bahan** per soal (URL saja, tanpa unggah berkas). **Pilihan
  ganda TIDAK** (tetap dilarang — usulan mockup, bukan permintaan HRD). Tanpa kunci.
  **Dibalik 24 Oktober 2026 (K-H): pilihan ganda boleh, tanpa kunci dan tanpa skor.**
- Formulir data diri: kelompok isian, isian baku terkunci (nama, jenjang, posisi, email),
  Teks singkat/panjang, Tanggal, **Bulan & tahun** (baru), Angka, Pilihan; bentuk lama
  (rupiah, telepon, dst.) tetap tersedia di "Lainnya".
- ~~**Ditunda:** kelompok berulang; nomor WhatsApp sebagai isian terkunci.~~ Dibangun
  24 Oktober 2026 — lihat bagian 9f.
- "Tempel banyak" dan pustaka "SoW lewat aplikasi" **dipertahankan** walau tidak di mockup.

**4. Lowongan ditutup disembunyikan** dari setiap daftar pilihan dan saringan (tab
Lowongan, Gabungkan, kolom Dipakai di, Pindahkan ke Lolos CV, Ubah data & posisi, Input
lamaran, Template pesan, saringan posisi Progress rekrutmen; halaman Kandidat menyusul
memakai penyaring yang sama). "Ditutup" = saklar dimatikan HRD; **"lewat tanggal tutup"
tetap tampil** dengan lencana amber. Tab Lowongan: "N lowongan ditutup tidak ditampilkan ·
Tampilkan"; kartunya redup dengan "N kandidat masih berjalan". Saringan posisi punya satu
butir "Lowongan ditutup (N kandidat)". Lowongan ditutup yang sedang terpasang pada seorang
kandidat tetap muncul di pilihan orang itu. Lencana "lowongan ditutup" pada baris kandidat,
Rincian lowongan, data, hasil, dan riwayat tidak berubah.

## 9d (lanjutan). Halaman Kandidat — waktu per tahap (24 Oktober 2026)

- **Jam kerja HRD Senin–Jumat 08.00–17.00 WIB (K-C)** dan **hari libur = libur
  nasional + cuti bersama SKB 2026/2027 (K-D)** — keduanya **belum dikonfirmasi
  HRD**; disimpan di berkas `prisma/data/kalender-kerja.json` dan bisa dibetulkan
  tanpa mengubah kode. Tahun yang daftar liburnya belum ada disebut di layar.
- Waktu yang menunggu **HRD** dihitung dalam **hari kerja** (9 jam = 1 hari);
  waktu yang menunggu **kandidat/jadwal** dalam jam/hari kalender.
- Angka per bagian: **median** dan **P90**, hanya kalau ada minimal 5 data.
- **Batas "diam" (K-E)**: Inbox 3 hari kerja, prescreening WA tanpa keputusan 3,
  link psikotes belum dimulai 2, hasil menunggu keputusan 2.
- Halaman Kandidat memuat: **Perlu tindakan** (bertaut ke Progress rekrutmen),
  **Posisi sekarang**, **Keluar dari proses** (tahap tempat gugur), **Waktu per
  tahap**, dan **Perjalanan kandidat** per orang. Data uji tidak ikut di angka
  waktu dan keluar; `hrd@infarm.co.id` dihitung pelamar sungguhan (K-F).
- Lamaran lama tanpa catatan tahap keluar tertulis **"tahap tidak tercatat"** —
  itu memang keadaan datanya.

## 9f. Formulir data diri, Kraepelin, lowongan (24 Oktober 2026)

- **Formulir data diri berlangkah** per kelompok, tersimpan sementara selagi
  diisi; kandidat yang menutup halaman melanjutkan dari langkah terakhir (K-I).
- **Kelompok berulang** (mis. riwayat pekerjaan) dengan maksimal N baris,
  bawaan 5 (K-J).
- **Nomor WhatsApp** jadi isian baku formulir data diri. Kalau kandidat
  mengoreksinya, HRD melihat tanda "kandidat mengoreksi nomor" dan memutuskan
  sendiri lewat "Pakai nomor ini…" → Ubah data (K-K).
- **Nomor soal** tampil di halaman kandidat untuk prescreening dan tes teknis (K-M).
- **Kraepelin**: ringkasan 9 pola hanya untuk HRD, terlipat, pola kandidat
  ditandai (K-A); 4 hal yang perlu dihindari saat membaca hasil tampil di HRD
  dan halaman user (K-B), termasuk di tautan yang sudah terkirim (semua tautan
  produksi saat ini kiriman uji); salinan beku tidak diubah.
- **Lowongan**: kartu ringkas, "Buka lowongan baru" berupa pop-up (jenjang,
  posisi, departemen), dan saklar buka/tutup, Gabungkan, Hapus pindah ke
  halaman Rincian (K-L).
- **Cadangan dari hasil psikotes** tidak mengubah status lamaran; tahapnya
  tercatat untuk lencana "dicadangkan di …" (G1). **Tidak lolos atas jawaban
  prescreening** hanya lewat jendela Tidak lolos (G2).

## 9g. Aksi massal, prescreening WhatsApp tanpa catatan, Tinjau hasil satu jendela (keputusan HRD 30 Oktober 2026)

Belum dibangun. Menggantikan keputusan lama yang ditandai "dicabut 30 Okt 2026" di
bagian 4.1, 4.2, 4.3, 4.5, 5, dan 7.

**1. Aksi massal.** HRD meninjau kandidat satu per satu, lalu menjalankan
keputusannya secara massal. Keputusan lama "memutuskan atas hasil dilakukan satu per
satu" dan "massal hanya untuk yang belum punya hasil" **dicabut**. Yang harus bisa
massal:

| Tab | Aksi massal |
|---|---|
| Lolos CV | Pindahkan ke Psikotes · Cadangkan · Tidak lolos (termasuk yang sudah menjawab) |
| Psikotes & Tes teknis | Pindahkan ke Interview · Cadangkan · Tidak lolos (termasuk yang sudah punya hasil) |

Dialog konfirmasi massal menampilkan **daftar nama** kandidat yang dipilih.

**2. Prescreening mode WhatsApp tidak dicatat.**
- **"Catat keputusan" dihapus.** Jawaban, sikap SoW, jam menjawab, dan catatan HRD
  **tidak disimpan**.
- Kandidat mode WhatsApp diputuskan langsung dengan tombol di baris atau aksi massal:
  **Tidak lolos · Cadangkan · Pindahkan ke Psikotes**.
- **"Tinjau hasil" tidak muncul** untuk kandidat mode WhatsApp.
- **Pindahkan ke Psikotes bisa tanpa keputusan prescreening "Lanjut"** untuk mode
  WhatsApp (gerbang 4.5 berubah untuk mode ini).

**3. Tinjau hasil = satu jendela yang dipakai ulang.**
- Dipakai di **Lolos CV** (jawaban prescreening form/aplikasi), **Psikotes & Tes
  teknis** (hasil tes), dan **Interview** (hasil interview). Isinya menyesuaikan tahap.
- Di dalamnya tombol keputusan per orang: **Pindahkan ke tahap berikutnya ·
  Cadangkan · Tidak lolos**.
- Keputusan yang sama tersedia sebagai **aksi massal** di daftar.
- Keputusan dari Tinjau hasil dan dari aksi massal memakai **nama tombol, aturan, dan
  proses server yang sama**; bedanya hanya jumlah kandidat.

**Jawaban HRD atas pertanyaan lanjutan (30 Oktober 2026):**
- Psikotes **sedang dikerjakan** → **dikunci** sampai selesai: tidak bisa ditolak,
  dicadangkan, atau dipindahkan, satu per satu maupun massal. Pada aksi massal ia
  **dilewati** beserta namanya dan alasannya.
- **Pindahkan ke Interview** untuk kandidat yang **belum menyelesaikan satu tes pun**
  → **dilewati** (tidak dipindahkan), disebut di ringkasan "dilewati".
- Kandidat mode WhatsApp yang **sudah punya catatan** dari pop-up lama (sikap SoW,
  catatan, jam menjawab) → **disembunyikan** dari layar. Keputusannya sendiri tetap
  dipakai untuk menghitung tab dan gerbang psikotes.
- Alasan **Tidak lolos massal** → boleh **satu alasan untuk semua** yang dipilih,
  **dan boleh ditentukan per kandidat** di dialog yang sama.

## 9h. Tab Psikotes & Tes teknis diringkas, Perpanjang link, Detail Kandidat, versi mapping (keputusan HRD 30 Oktober 2026)

Belum dibangun. Menggantikan keputusan lama yang ditandai "dicabut 30 Okt 2026 (9h)"
di bagian 3, 4.4, 5, 7, dan 9b.

**1. Perpanjang link** — Lolos CV mode aplikasi, Psikotes, Tes teknis.
- **Menggantikan "Buka kembali".**
- Muncul untuk link yang **masih aktif DAN yang sudah kedaluwarsa**, selama kandidat
  **belum selesai** mengerjakan.
- HRD memasukkan tenggat baru berupa **tanggal + jam (WIB)**, jam bawaan 23.59; tidak
  boleh di masa lalu. Alasan opsional (jawaban HRD 1–2 di bawah).
- **Link tetap sama** (token tidak berubah). Setelah disimpan, link ditampilkan dengan
  tombol **Salin**.
- **Tidak muncul** untuk prescreening mode WhatsApp.

**2. Dihapus dari layar tab Psikotes & Tes teknis**: **Buka sesi**, **Lihat link
test**, **Buat link baru**, termasuk fungsi **batalkan sesi** dan **tambah waktu tes**.
- Belum dibutuhkan; akan dibangun lagi bertahap.
- **Hanya dihapus dari layar tab tersebut. Kode server dipertahankan.**
- Halaman sesi **tetap ada** untuk Interview, Hasil interview, Offering, Bergabung.
- Lihat link test digantikan Perpanjang link (yang menampilkan link + Salin).

**3. Batalkan lolos CV dihapus** dari tab Lolos CV. ~~**"Buka lagi" di tab Tidak lolos
tetap.**~~ *(dicabut 30 Okt 2026, 9i: "Buka lagi" dihapus di semua tahap — Tidak lolos final)* Server menambah **penjaga status** pada aksi `BUKA_LAGI` — sejak 9i aksinya selalu ditolak.

**4. Detail Kandidat.** Rincian / Rincian lamaran / Ubah data & posisi digabung jadi
**satu panel** (satu tombol). Ubah data & posisi menjadi tombol **Edit** di dalamnya.

**5. Mengundurkan diri**: alasan **wajib dari dropdown** (seperti Tidak lolos), catatan
tambahan opsional. Data lama berupa teks bebas tetap ditampilkan apa adanya.

**6. Status "Dibuka kandidat"** (= kandidat sudah mengisi data diri — jawaban HRD 4 di
bawah; ~~halaman diakses~~ dicabut 30 Okt 2026 (9h)) ditampilkan di Psikotes & Tes teknis, ditambah lencana
keadaan untuk Tes teknis — **Belum dikirim · Terkirim · Dibuka · Mengerjakan · Selesai ·
Kedaluwarsa** — beserta kanal (**Email/WA**).

**7. "Cadangkan".** Label "Cadangan" pada **tombol dan aksi** diganti **"Cadangkan"** di
semua tab. **Nama tab "Cadangan" tetap.**

**8. ~~Mapping lowongan diubah setelah link terkirim~~ — dicabut 30 Okt 2026 (9i, jawaban
benturan 6): diganti "Konsistensi mapping" — paket dikunci setelah link pertama.** Isi
lama di bawah tidak berlaku lagi (mengubah 9b butir 1):

| Keadaan kandidat | Yang terjadi |
|---|---|
| **Belum membuka** link | memakai **versi mapping baru dengan link yang sama**; tidak perlu dikirimi ulang |
| Sudah membuka, belum mulai | aturan lama: **link baru**, wajib memberi tahu kandidat |
| Sedang mengerjakan / selesai | **tidak diubah** |

- **Tinjau hasil** menampilkan **label versi mapping** yang dipakai kandidat.
- Setiap penggantian versi **dicatat di riwayat tahap**.
- Peringatan di Rincian lowongan menyebut **jumlah kandidat per kondisi** di atas.

**9. ~~Menunggu (belum diputuskan).~~ Diputuskan 30 Okt 2026 — lihat bagian 9i.** Psikotes dan Tes teknis digabung jadi **satu proses
pengiriman link** (permintaan user): kandidat menerima satu link dan langsung
mengerjakan psikotes lalu tes teknis. Bentuk tab, masa berlaku, dan cara meninjau hasil
diputuskan setelah penyelidikan.

### Jawaban HRD atas benturan (30 Oktober 2026)

1. **Jam pada Perpanjang link**: tenggat berupa **tanggal + jam (WIB)**, jam bawaan
   **23.59**. Aturan "tenggat dibaca sebagai akhir hari" **dicabut** untuk sesi tes dan
   tautan prescreening/ujian. `cek:sesi` disesuaikan saat dibangun.
2. **Alasan Perpanjang link: OPSIONAL.** Yang tetap tercatat otomatis: **siapa, kapan,
   tenggat lama → tenggat baru**. Aturan "wajib alasan minimal 10 huruf" **dicabut**.
3. **Sesuaikan tes (per kandidat)** — *dicabut sejauh menyangkut layar, 30 Okt 2026 (9i,
   jawaban benturan 6f): tombolnya disembunyikan; kode server dipertahankan.*
   - **Tidak muncul** untuk kandidat yang sedang mengerjakan atau sudah selesai.
     Menambah tes / membuka lagi sesi yang sudah berjalan atau selesai **tidak
     dibolehkan**.
   - Untuk kandidat yang **belum mulai**, aturannya sama dengan perubahan mapping
     lowongan (butir 8): belum membuka → link sama dengan paket baru; sudah membuka
     tapi belum mulai → link baru, wajib memberi tahu kandidat.
4. **Arti "membuka link" = kandidat sudah MENGISI DATA DIRI di halaman tes.** Sekadar
   halaman diakses **tidak dihitung** (pemindai antivirus membuka tautan otomatis).
   Definisi yang sama dipakai untuk status "Dibuka kandidat" (butir 6) dan aturan link
   sama / link baru (butir 3 dan 8). **Tautan `/s/` tanpa data diri** (prescreening mode
   aplikasi dan tes teknis): ~~tandanya **menunggu keputusan** — pilihan dilaporkan ke
   HRD, belum dipilih~~ — diputuskan 30 Okt 2026, lihat jawaban 9.
5. ~~**Link tetap sama walau paket berubah**~~ — *dicabut 30 Okt 2026 (9i, jawaban
   benturan 6): paket dikunci setelah link pertama; kandidat memakai versi beku.* (aturan
   "mengganti test yang aktif tidak mengubah link yang sudah terbit" dan "tes dibekukan
   saat link dibuat" disesuaikan dengan butir 8).
6. **Menampilkan link lewat Perpanjang link TETAP dicatat** siapa yang membukanya, sama
   seperti aturan "Lihat link tes" sekarang.
7. **Alasan Mengundurkan diri**: dropdown **wajib**, daftar **sementara** (menunggu
   konfirmasi HRD) — **terpisah** dari alasan Tidak lolos:
   - Menerima tawaran kerja lain
   - Gaji/benefit tidak sesuai
   - Lokasi atau jarak
   - Jadwal tidak bisa diikuti
   - Alasan pribadi/keluarga
   - Lainnya (**catatan wajib diisi**)

   Catatan tambahan opsional untuk alasan selain "Lainnya". Data lama berupa teks bebas
   ditampilkan apa adanya.
8. **Urutan pembangunan**: "Buka sesi" baru dihapus dari tab **Tes teknis** SETELAH
   Tinjau hasil dengan tombol **"Pindahkan ke Interview"** (9g) selesai dan teruji,
   supaya tidak ada kandidat yang tertahan.
9. **Tanda "membuka" untuk tautan `/s/`** (prescreening mode aplikasi & tes teknis) =
   **kandidat mulai mengisi**, yaitu **jawaban pertama tersimpan**. Sampai fitur itu
   dibangun, status yang tampil untuk `/s/` cukup **Terkirim → Dijawab** (akses halaman
   tidak dihitung sebagai "dibuka").
10. **Catatan siapa yang melihat link `/s/` lewat Perpanjang link**: boleh migrasi kecil,
    **utamakan memakai tabel catatan yang sudah ada**.
11. ~~**Mapping prescreening berubah setelah tautan terbit**~~ — *dicabut 30 Okt 2026 (9i,
    jawaban benturan 6: semua aturan "versi mapping"); isi tautan tetap dibekukan saat
    terbit. Penguncian paket (6a–d) hanya menyebut psikotes & tes teknis.* Isi lama: mengikuti jawaban 9 — **belum
    mulai mengisi → paket baru, link sama**. Sampai tanda itu dibangun, **tetap aturan
    lama** (isi tautan dibekukan saat terbit).

### Keputusan HRD atas laporan uji Tahap 1 (30 Oktober 2026)

1. *(dicabut 30 Okt 2026, 9i: "Buka lagi" dihapus di semua tahap — Tidak lolos final)* **"Buka lagi" TIDAK ditambahkan** untuk kandidat yang ditolak setelah menjawab
   prescreening atau setelah tes — kabar penolakannya sudah sampai ke kandidat. Aturan
   "Buka lagi" yang sekarang tetap (hanya lamaran berstatus tidak lolos dari Inbox / tanpa
   hasil). Sebagai gantinya, **Tidak lolos — satu kandidat maupun massal, di semua tab —
   wajib melewati langkah konfirmasi terakhir**:
   - menampilkan **daftar nama, alasan masing-masing, dan cara mengabari** (Email /
     WhatsApp / Tidak dikabari);
   - **kotak peringatan**: "Keputusan ini tidak bisa dibatalkan. Kabar penolakan akan
     langsung dikirim ke N kandidat." — kalimatnya disesuaikan untuk WhatsApp (pesan
     disiapkan, HRD yang menekan kirim) dan "Tidak dikabari" (tidak ada kabar yang
     dikirim);
   - tombol konfirmasi baru aktif setelah HRD mencentang **"Saya sudah memeriksa daftar
     ini"**;
   - tombolnya menyebut jumlah, mis. **"Tidak loloskan 5 kandidat"**.

   Penegasan kirim email yang sudah ada (`KonfirmasiKirim`) **digabung** ke langkah ini —
   HRD tidak melihat dua konfirmasi berturut-turut.
2. **Ringkasan "dilewati" memakai kotak amber** (kotak peringatan, §8.2), bukan merah.
   Merah tetap untuk galat.
3. **Uji Playwright lama** dijalankan setelah sesi lain yang memakai staging selesai,
   dengan staging diisi ulang (`--isi-ulang`) — **HRD diberi tahu sebelum staging diisi
   ulang**. *(Diperbarui 30 Oktober 2026 sore, butir 7 di bawah: dikerjakan di akhir,
   setelah semua tahap selesai dibangun.)*

### Keputusan HRD atas laporan konfirmasi Tidak lolos (30 Oktober 2026, sore)

4. **Halaman detail sesi (`/hrd/sessions/[id]`) memakai konfirmasi akhir yang sama** untuk
   "tidak lolos" — termasuk saat surat penolakan dimatikan. Jalur lama Tinjau hasil
   (`DECIDE REJECTED`, dipakai saat jendela kabar tidak tersedia) ikut disamakan.
5. **Kalimat peringatan didasarkan pada KABAR, bukan status** — menggantikan "Keputusan
   ini tidak bisa dibatalkan" yang selalu tampil (butir 1):
   - dikabari lewat Email: **"Kabar penolakan akan langsung dikirim ke N kandidat dan
     tidak bisa ditarik kembali."**;
   - dikabari lewat WhatsApp: **"Pesan penolakan WhatsApp disiapkan untuk N kandidat.
     Setelah Anda kirim, pesan tidak bisa ditarik kembali."** *(diganti 30 Oktober 2026,
     butir 9 — sebelumnya memakai kalimat email)*;
   - ~~tidak dikabari, tahap Inbox: **"Kandidat masih bisa dibuka lagi dari tab Tidak
     lolos."**~~ *(dicabut 30 Okt 2026, 9i: "Buka lagi" dihapus di semua tahap — Tidak lolos final)*;
   - tidak dikabari, **tahap mana pun** (termasuk Inbox sejak 9i): **"Keputusan ini tidak bisa dibatalkan."**;
   - pilihan massal yang mencampur (termasuk Email dan WhatsApp): kalimat yang sesuai **per
     kelompok**, beserta namanya.

   "Dikabari" dihitung per kandidat: Email hanya kalau surat penolakan menyala **dan**
   alamatnya ada; WhatsApp selalu (pesannya disiapkan untuk setiap kandidat). Aturannya
   `peringatanTidakLolos()` di `src/lib/tidak-lolos.ts`, dikunci `cek:tahap`.
6. **Temuan, belum diperbaiki di branch ini:** template email Undangan interview yang
   tersimpan (dibuat 26 Oktober 2026) **tidak memuat `{{rincian}}`**. Surat yang berangkat
   tetap berisi rincian jadwal karena template tanpa penanda dirapikan saat dibaca
   (`rapikanTemplateInterviewLama()`), tetapi isi tersimpannya belum diperbarui.
7. **Cara uji mulai sekarang: lewat KODE** — typecheck, `cek:*` (dengan pengunci baru untuk
   aturan yang dibangun), dan bila perlu panggilan API langsung tanpa browser. **Tidak**
   menjalankan Playwright, menulis spek Playwright baru, atau mengambil screenshot. Uji
   Playwright lama, katalog screenshot sebelum/sesudah (skrip `e9d63b2`), dan uji menyeluruh
   dikerjakan **di akhir, setelah semua tahap selesai dibangun**. Staging tidak diisi ulang
   (`--isi-ulang`) sebelum diminta.
8. **Ditinjau saat tahap Interview diaudit — TIDAK diberi konfirmasi akhir sekarang:** di
   halaman sesi, hasil interview "Tidak lolos", penawaran "Ditarik perusahaan", dan "Batalkan
   sesi". Ketiganya memindahkan kandidat ke Tidak lolos tanpa mengirim kabar penolakan.
9. **Kalimat WhatsApp diganti** (lihat butir 5): pesan WhatsApp baru berangkat setelah HRD
   sendiri menekan kirim, jadi kalimatnya tidak berbunyi "langsung dikirim". Kalimat email
   tetap. Kelompok Email dan WhatsApp dihitung terpisah (`kabarTidakLolosUntuk()`), dikunci
   `cek:tahap`.

## 9i. Psikotes + tes teknis satu link (keputusan HRD 30 Oktober 2026)

Belum dibangun. Menjawab 9h butir 9. **Pilihan B**: satu pintu masuk, penyimpanan tetap
terpisah (sesi tes untuk psikotes, tautan ujian untuk tes teknis). Rencana bertahapnya:
`docs/rencana/rencana-9i-psikotes-tes-teknis.md`.

1. **Tes teknis TIDAK lagi hanya untuk yang lolos psikotes** — semua kandidat lowongan
   yang memakainya mengerjakan keduanya. Mencabut "tes teknis setelah lolos psikotes"
   (bagian 3 & 9h).
2. **Satu link** untuk psikotes dan tes teknis. Urutan wajib: **data diri (sekali saja —
   tes teknis tidak menanyakan nama/email lagi) → psikotes → tes teknis**. Tes teknis
   **terkunci** sampai semua tes psikotes selesai, **dijaga server**, bukan hanya tampilan.
3. **Satu masa berlaku** untuk keduanya. **Perpanjang link (9h butir 1)** memperpanjang
   keduanya sekaligus.
4. Lowongan **tanpa psikotes atau tanpa tes teknis**: alur sama, isinya berkurang.
5. **Satu tab "Psikotes & Tes teknis"**.
6. **Satu keputusan atas keduanya**: Pindahkan ke Interview · Cadangkan · Tidak lolos,
   juga massal (9g).
7. **Tinjau hasil satu jendela**: tab per tes psikotes + tab tes teknis, tombol keputusan
   di kaki.
8. **Kirim ke user**: izin "terima psikotes" dan "terima tes teknis" **digabung jadi satu
   izin**. Hasil tes teknis **ikut dibekukan** saat dikirim, sama seperti psikotes. Izin
   prescreening tetap terpisah. **Aturan peralihan menunggu keputusan HRD** (dilaporkan
   dulu, belum dipilih). K1 (9c) berlaku untuk izin gabungan: mencabut centangnya
   menyempitkan tautan dari **kedua** bagian sekaligus.
9. **Satu template gabungan per saluran** (email, WhatsApp). Aturan pemeriksaan kalimat
   yang ada tetap berlaku.
10. **Sesuaikan tes** tidak bisa menambah atau mengubah tes teknis. *(Sejauh menyangkut
    layar dicabut oleh jawaban benturan 6f: tombolnya disembunyikan seluruhnya.)*
11. **Waktu per tahap**: alur baru diukur sebagai **satu tahap "Psikotes & Tes teknis"**.
12. ~~**Kandidat yang sedang berjalan tetap alur lama** (dua link, dua tab) sampai selesai.~~
    **Dicabut (strategi rilis A, di bawah)**: merge hanya ketika tidak ada kandidat alur lama
    yang berjalan; masa peralihan tidak dibangun.
13. **Lebih dulu diperbaiki**: jalan "lolos tes teknis → Interview" untuk kandidat alur
    lama. Dari kode, tombol "Lolos" di Tinjau hasil tab Tes teknis mengirim keputusan
    "lanjut interview" yang sudah tercatat sejak lolos psikotes, dan sejak BUG-005 ditolak
    ("Keputusan ini sudah tercatat"). **Dibangun 30 Okt 2026 (Tahap 0)**: di tab Tes teknis
    "Lolos" dicatat atas jawaban tes teknis.

### Jawaban HRD atas benturan rencana 9i (30 Oktober 2026)

1. **Izin user — aturan peralihan.** Jumlahnya dihitung dulu di produksi dengan skrip yang
   **hanya membaca dan hanya menampilkan jumlah** (`scripts/hitung-izin-hasil.ts`,
   ditunjukkan ke HRD sebelum dijalankan). **Jumlah 0** → izin gabungan langsung disamakan.
   **Ada** → aturan (c): user yang centangnya berbeda didaftar untuk dipilih HRD satu per
   satu. **Tautan `/u` lama tetap berisi yang dulu dikirim**; tes teknis tampil setelah HRD
   mengirim lagi.
2. **Keputusan hanya setelah psikotes DAN tes teknis selesai** (ditinjau bersama).
   Pengecualian: link **kedaluwarsa** sebelum selesai → HRD boleh Tidak lolos, Cadangkan,
   atau Perpanjang link; **Mengundurkan diri** tetap bisa kapan saja. Aksi massal melewati
   yang belum memenuhi syarat beserta alasannya.
3. **Waktu satu tes psikotes habis**: tes itu selesai dengan jawaban yang ada, kandidat
   lanjut. Tes teknis terbuka setelah semua psikotes selesai. **Masa berlaku link habis**:
   keduanya terkunci.
4. **Satu template gabungan per saluran** yang menyesuaikan isinya menurut lowongan
   (psikotes saja, tes teknis saja, atau keduanya).
5. Nama di layar kandidat tetap **"Tes teknis"** (tidak disamarkan).
6. **Konsistensi mapping** — menggantikan 9h butir 8 dan semua aturan "versi mapping"
   (9h jawaban 3, 5, 11; baris bagian 10 yang bersangkutan):
   - a. Sebelum link **pertama** suatu lowongan dikirim, jendela kirim menampilkan
     ringkasan paket psikotes dan tes teknis, dengan keterangan "Setelah link pertama
     terkirim, isian ini dikunci."
   - b. Setelah itu paket psikotes dan tes teknis di Rincian lowongan **terkunci**, dengan
     keterangan "Dikunci karena N kandidat sudah menerima link."
   - c. Dokumen tes teknis yang dipakai lowongan yang sudah mengirim link juga terkunci
     (tidak bisa "Simpan sebagai versi baru").
   - d. **Jalan darurat khusus admin** untuk b dan c: alasan wajib, tercatat siapa dan
     kapan, hanya berlaku untuk pengiriman berikutnya. Kandidat yang sudah menerima link
     tetap memakai versi beku; tidak ada penggantian otomatis. Tinjau hasil menampilkan
     **label versi paket** yang dipakai kandidat.
   - e. ~~Tombol **"Gandakan lowongan"** (salin pengaturan ke lowongan baru) — jalan yang
     disarankan untuk perubahan besar.~~ **Ditunda** (keputusan atas laporan Tahap 0, C6).
   - f. ~~**Sesuaikan tes per kandidat disembunyikan** dari layar~~ — diubah C7: disembunyikan
     untuk HRD biasa, tetap ada **khusus admin**. Mencabut 9h jawaban benturan 3 dan 9i
     butir 10 sejauh menyangkut layar.
   - g. Tahap "versi mapping" dihapus dari rencana. Tanda "membuka" hanya dipakai untuk
     lencana status.
7. **Lencana tab gabungan disetujui**: Belum dikirim · Terkirim · Dibuka · Mengerjakan
   psikotes · Psikotes selesai, tes teknis belum · Selesai · Kedaluwarsa. "Dibuka" =
   kandidat sudah mengisi data diri.

### Keputusan HRD atas laporan Tahap 0 (30 Oktober 2026)

**A. Strategi rilis — mengubah 9i butir 12.** Branch ini baru di-merge ke `main` ketika
**tidak ada kandidat yang sedang memakai alur lama** psikotes/tes teknis. Karena itu:
- Masa peralihan (lencana "alur lama", tab "Tes teknis (alur lama)", dua alur berjalan
  bersamaan) **tidak dibangun**.
- Data lama tetap **terbaca** (Tinjau hasil, halaman sesi, `/u`, riwayat, waktu per tahap)
  untuk kandidat yang sudah lewat tahap tersebut. Yang dihapus hanya **jalan
  memprosesnya**.
- **Syarat merge**: `npx tsx scripts/pra-rilis-9i.ts` (hanya membaca, hanya jumlah) ke
  produksi — semua butir PENGHALANG harus **0**.

**B. Izin user.** HRD menjalankan kedua query hitung di Supabase produksi (30 Oktober
2026): user peminta 8 (aktif 6), **centang berbeda 0**; tautan `/u` masih berlaku 1,
berisi salah satu saja 1, milik user bercentang berbeda 0. Karena tidak ada yang berbeda,
izin "terima psikotes" dan "terima tes teknis" **langsung digabung jadi satu izin, tanpa
aturan peralihan**. Tautan `/u` lama tetap berisi yang dulu dikirim; tes teknis tampil
setelah HRD mengirim lagi. `scripts/hitung-izin-hasil.ts` dipertahankan untuk diulang
sebelum rilis.

**C. Konsistensi mapping:**
1. "Sudah menerima link" = **link dibuat** (bukan simulasi). Kunci berlaku **selamanya**.
2. Prescreening, SoW, dan formulir data diri **tidak** ikut dikunci untuk sekarang.
3. Tambahkan **"Gandakan dokumen"** untuk dokumen tes teknis.
4. Label versi di Tinjau hasil dibentuk dari **isi yang dibekukan** (contoh: "PAPI · DISC ·
   CFIT + Tes teknis 'Excel dasar' v2"). **Tanpa migrasi.**
5. Jalan darurat admin membuka kunci untuk **satu kali simpan**, lalu terkunci lagi.
6. **"Gandakan lowongan" DITUNDA** — nama lowongan dihitung dari jenjang + posisi dan
   sekaligus kunci pencocokan subjek email lamaran, jadi salinan bertabrakan. Rencana yang
   menunggu.
7. **Sesuaikan tes**: disembunyikan untuk HRD biasa, tetap ada **khusus admin**, hanya untuk
   kandidat yang **belum mulai**, dengan **alasan wajib** dan tercatat.

### Keputusan HRD atas laporan Tahap 1 dan strategi rilis A (30 Oktober 2026)

1. **Tahap 0 dibawa ke `main` sebagai perbaikan tersendiri** — branch
   `perbaikan-lolos-tes-teknis` dari `main`, hanya perubahan Tahap 0, tanpa migrasi.
   Merge/push diputuskan HRD.
2. **Jeda pengiriman link psikotes menjelang rilis** dijadwalkan bersama HRD — paling
   sedikit sepanjang masa berlaku link (bawaan 7 hari) ditambah waktu meninjau hasilnya.
   Tercatat di syarat merge CLAUDE.md.
3. Sesudah rilis:
   - **Mengundurkan diri dari tahap tes**: pembatalnya **ditutup** (`bolehBatalMundur()`).
     Di skrip pra-rilis jadi INFO.
   - **Cadangan dari tahap tes**: **tetap bisa ditarik kembali**; kandidat masuk tab
     "Psikotes & Tes teknis" ~~sebagai **Belum dikirim** dan dikirimi link alur baru~~
     *(diganti 31 Okt 2026, butir 6 di bawah: sesi lama dilanjutkan, lencana mengikuti
     keadaan sebenarnya)*. Hasil
     lamanya tetap terbaca di Tinjau hasil sebagai riwayat. Di skrip pra-rilis jadi INFO.
     *Butuh kode — lihat laporan (satu lamaran sekarang hanya bisa punya satu sesi tes).*
4. **"Buka lagi" DIHAPUS SAMA SEKALI**, di semua tahap termasuk Inbox dan Lolos CV.
   Tombolnya dibuang dari tab Tidak lolos; server menolak `BUKA_LAGI`. **Keputusan Tidak
   lolos final.** Kalimat "Kandidat masih bisa dibuka lagi dari tab Tidak lolos" (Inbox,
   tidak dikabari) diganti **"Keputusan ini tidak bisa dibatalkan."**, sama dengan tahap
   lain. Konfirmasi akhir Tidak lolos — terutama massal — wajib tetap menampilkan daftar
   nama SEMUA kandidat beserta alasan dan cara kabarnya sebelum "Tidak loloskan N
   kandidat" bisa ditekan. Di skrip pra-rilis, Tidak lolos dari tahap tes bukan penghalang.
5. **"Perpanjang +N hari" di halaman sesi DIHAPUS dari layar** (aksi `EXTEND` tetap di
   server). Satu-satunya cara memperpanjang: **Perpanjang link** di tab.

### Keputusan HRD 31 Oktober 2026

6. **Cadangan dari tahap tes yang ditarik kembali sesudah rilis — pilihan (a): sesi lama
   dilanjutkan dengan alur baru.** Psikotes **tidak diulang**.
   - Tes teknis belum dikerjakan → tes teknis **ditambahkan ke link lama** (link
     kedaluwarsa → HRD memakai Perpanjang link).
   - Psikotes dan tes teknis sudah selesai → kandidat **langsung siap diputuskan**.
   - **Lencana mengikuti keadaan sebenarnya** ("Psikotes selesai, tes teknis belum",
     "Selesai", …), bukan "Belum dikirim" — menggantikan keputusan 3 di atas.
   - Dibangun di Tahap 6 rencana (kolom kaitan sesi ↔ tes teknis).
7. **"Tiket" server untuk Tidak lolos massal TIDAK dibangun.** Pengamannya daftar
   konfirmasi di layar. Alasannya: Tidak lolos massal dikirim satu permintaan per
   kandidat, jadi server tidak pernah bisa membuktikan daftar itu dilihat manusia —
   tiket pun bisa diminta lalu dipakai oleh pemanggil yang sengaja. Yang bisa memanggil
   server langsung hanya akun HRD yang sudah login, konfirmasi di layar wajib dan tidak
   bisa dilewati, dan setiap penandaan tercatat beserta pelakunya.
8. **Branch `perbaikan-lolos-tes-teknis`** (Tahap 0 untuk `main`) disiapkan untuk rilis;
   merge dan push menunggu persetujuan HRD atas langkahnya.

### Keputusan HRD atas laporan Tahap 4 (31 Oktober 2026)

9. **Mematikan link bocor / salah kirim: tombol "Ganti link" di dalam Detail kandidat**
   (bukan menu baris), **khusus admin**, **alasan wajib**, tercatat siapa dan kapan. Link
   lama langsung mati; link baru ditampilkan dengan tombol **Salin** dan pilihan **kirim
   ulang**. Berlaku untuk link psikotes (dan nanti link gabungan). **Konfirmasi sebelum
   dijalankan**, karena kandidat harus dikirimi link baru.
10. **Riwayat tindakan per sesi** (siapa membuka link, memperpanjang, memutuskan)
    ditampilkan di **Detail kandidat, bagian Riwayat**, terbaca semua HRD.
11. **Hitung ulang satu hasil**: tautan di Tinjau hasil yang **hanya terlihat admin**,
    menuju halaman hasil yang sudah ada.


### Keputusan HRD atas laporan Tahap 5 (31 Oktober 2026)

Keempat pilihan pelaksanaan Tahap 5 (konsistensi mapping) **disetujui**:

12. **Jalan darurat admin dikirim bersama permintaan simpan** (`darurat: { alasan }`),
    bukan catatan darurat yang menunggu dipakai. Kunci dihitung ulang dari data setiap
    kali, jadi sesudah tersimpan langsung terkunci lagi.
13. **Lowongan yang hanya punya tes teknis ikut terkunci** begitu tautan tes teknisnya
    terkirim (dihitung sebagai "sudah menerima link").
14. **Terbitkan versi dokumen tanpa memberlakukan tetap boleh** walau dokumennya
    terkunci — versi itu tidak dikirim ke siapa pun.
15. **Ringkasan link pertama** cukup di jendela kirim **psikotes** dulu; lowongan tes
    teknis saja menyusul saat jalur kirimnya digabung (Tahap 8). **Selesai Tahap 8:**
    lowongan tes teknis saja juga lewat jendela kirim psikotes, jadi ringkasannya tampil.

### Keputusan HRD atas rencana Tahap 6 (31 Oktober 2026)

16. **Migrasi `20261111090000_alur_gabung` disetujui**: `test_sessions.alur` dan
    `screening_submissions.test_session_id`, keduanya boleh kosong, tanpa tabel baru.
    Staging lewat `staging:migrasi`; produksi dipasang HRD sendiri sebelum merge, sesudah
    `alasan_mundur`.
17. **Sesi GABUNG tidak bisa diputuskan sebelum tes teknis dijawab** — pesan "Tes teknis
    belum dikerjakan" — kecuali link kedaluwarsa (Tidak lolos / Cadangkan / Perpanjang
    link). Mengundurkan diri tetap bisa kapan saja.
18. **Tes teknis tanpa batas waktu** (batasnya masa berlaku link), bisa disimpan sementara.
19. **Setelah psikotes terakhir selesai kandidat kembali ke daftar tes.** Tes teknis tampil
    terbuka dengan tombol "Lanjut ke Tes teknis" dan keterangan "Satu tes lagi: Tes
    teknis. Selesaikan sebelum [tenggat]."
20. **Keenam benturan rencana Tahap 6 ditangani sesuai usulan**: kunci paket menghitung
    tautan tes teknis sesi GABUNG; kunci keputusan sementara (butir 17); jalur bertoken
    menolak tautan tanpa token dan mengarahkan ke sesinya; isian baku diisi server dari
    data diri & lowongan sesi; riwayat "menjawab" tes teknis tetap tercatat; simulasi tanpa
    tes teknis.

### Keputusan HRD atas laporan Tahap 4b & Tahap 6 (31 Oktober 2026)

21. **Tahap 4b dan Tahap 6 diterima**, termasuk tiga temuan tambahan saat membangun:
    - sesudah "Pindahkan ke Interview", sesi GABUNG tidak ditarik ke tab Tes teknis lama
      (`SesiUntukTahap.alur` wajib);
    - "Batalkan cadangan" juga untuk cadangan keputusan sesi (Cadangkan di Tinjau hasil /
      massal), ditarik ke alur gabung;
    - tab Tes teknis mengirim LINK ("Kirim link tes teknis"); bunyi pesannya masih
      template undangan psikotes sampai template gabungan (Tahap 8).

### Keputusan HRD atas laporan Tahap 7 (31 Oktober 2026)

22. **Kalimat jendela "Pindahkan ke Interview?" untuk sesi gabung** (Tinjau hasil dan aksi
    massal): kandidat "dinyatakan lolos psikotes dan tes teknis". Kalimat tentang tautan
    tes teknis yang dikirim dari tab tujuan dihapus. "Masih bisa dicabut dari halaman sesi"
    dihapus hanya kalau tidak berlaku lagi. Sesi alur lama tetap kalimat lama.
23. **Penegasan terakhir kirim TIDAK mengulang** "Setelah link pertama terkirim, isian ini
    dikunci." — cukup di jendela kirim.
24. **Data uji "UJI-AUDIT-B6 —" di staging DIBIARKAN** untuk uji manual berikutnya.
    Pembersihan hanya di akhir, sebelum uji menyeluruh, atau ikut terhapus kalau staging
    diisi ulang.

### Keputusan HRD atas laporan Tahap 8 (31 Oktober 2026)

25. **Template "Undangan psikotes & tes teknis" lama tanpa `{{isi_tes}}`: TIDAK
    disesuaikan otomatis** (pilihan a). Sesaat SETELAH rilis — bukan sebelumnya, karena
    kode lama menolak penanda baru — HRD menyunting semua template itu di produksi agar
    memakai `{{isi_tes}}` dan `{{aturan_waktu}}`, lalu memeriksa pratinjau ketiga
    kombinasi. Masuk daftar periksa rilis di CLAUDE.md.
26. **Kalimat waktu.** "Tautan berlaku sampai 24 jam kedepan" (sejak 12 November 2026
    berbunyi "Link berlaku sampai 24 jam ke depan", keputusan HRD) TETAP untuk semua
    kombinasi; aturan pemeriksaannya tidak berubah. Penanda baru **`{{aturan_waktu}}`**,
    hanya sah di jenis ini, diisi server: ada psikotes → "Setiap tes psikotes memiliki
    batas waktu yang berjalan sejak Anda menekan tombol Mulai."; tes teknis saja →
    kosong, barisnya hilang tanpa menyisakan baris kosong. Naskah bawaan memakainya.
    Template tanpa `{{aturan_waktu}}` = peringatan, bukan penolakan. Pratinjau Template
    pesan menampilkan ketiga kombinasi.
    - Dikonfirmasi user saat dibangun: paragraf lama "… pastikan sambungan internet
      stabil, karena waktunya berjalan sejak Anda menekan tombol Mulai." DIGANTI jadi
      "… pastikan sambungan internet stabil." + baris `{{aturan_waktu}}` sendiri. Jadi
      bunyi psikotes saja ikut berganti ke kalimat baru; yang dikunci `cek:undangan`:
      naskah bawaan terisi = `naskahTesWa()` untuk ketiga kombinasi.
27. **Halaman kandidat `/t` (daftar tes) menyesuaikan kombinasi sesi**: psikotes saja
    seperti sekarang; psikotes + tes teknis → judul "Informasi penting pelaksanaan tes",
    poin batas waktu & tombol Mulai diberi "untuk tes psikotes", ditambah poin tes
    teknis; tes teknis saja → judul "Informasi penting pelaksanaan tes teknis", tanpa
    poin batas waktu & tombol Mulai, hanya poin tes teknis. Poin tes teknis: tidak ada
    batas waktu selain masa berlaku link; jawaban tersimpan otomatis selama diketik;
    hanya bisa dikirim satu kali; selesaikan sebelum tenggat; (gabungan) terbuka setelah
    semua tes psikotes selesai. Keterangan terkunci seragam "Isi formulir data diri
    dulu.". Ejaan "psikotes"/"tes", kecuali isi yang ditulis HRD (dilaporkan).
28. **Kirim ulang undangan TETAP mengirim teks surat yang dulu terkirim** (31 Oktober 2026,
    saat uji manual Tahap 8): bukan template terbaru. Kandidat menerima bunyi yang sama
    dengan surat pertamanya; template baru (`{{isi_tes}}`, `{{aturan_waktu}}`) berlaku untuk
    link yang baru dikirim. Sesi yang belum pernah dikirimi surat tetap memakai template.
29. **Halaman kandidat tidak menyebut TANGGAL masa berlaku link** (31 Oktober 2026): email
    sudah menyebut "24 jam" berapa pun masa berlaku sebenarnya, jadi tanggal di layar akan
    membantahnya. Menggantikan "[tenggat]" pada butir 19 — kalimatnya kini "Satu tes lagi:
    Tes teknis. Selesaikan sebelum masa berlaku link habis." (daftar tes & halaman selesai);
    poin panel jadi "Tes teknis tidak punya batas waktu pengerjaan selain masa berlaku link."
30. **Ejaan diseragamkan di layar kandidat**: "Psikotest" → "Psikotes" (judul & pembuka
    panel naskah HRD), tombol "Mulai test sekarang" → "Mulai tes sekarang" beserta ketiga
    kutipannya di panel. "Mulai bagian 1" (CFIT) dan "Lanjut ke Tes teknis" tetap.
31. **Hasil tes di `/u` TETAP dibekukan per kiriman** (31 Oktober 2026, uji manual Tahap 9):
    tes teknis yang dijawab sesudah kiriman terakhir baru tampil setelah HRD mengirim lagi.
    Usulan "langsung terbarui" (hemat kuota email) DITUNDA — HRD cukup mengirim hasil
    sesudah psikotes & tes teknis lengkap.

## 9j. Tab Interview digabung, jadwal massal, penilaian penilai (keputusan pemilik 4 November 2026)

Dasar: audit Fase 1 tab Interview & Hasil interview (4 November 2026), mockup
`docs/mockup/interview/Mockup Tab Interview.html` (enam papan: tab Interview, jadwal
massal, Jadwalkan ulang, Tinjau hasil, `/u` ponsel kosong dan terisi). Dibangun di branch
`interview-ringkas` (dari `progress-rekrutmen-ringkas`), di-merge SESUDAH branch ringkas
dirilis. Rencana bertahap: `docs/rencana/rencana-9j-interview.md`. Kalau rencana
berselisih dengan bagian ini, bagian ini yang menang.

1. **Satu interview per kandidat**, biasanya dihadiri beberapa user. Hasil "Perlu interview
   lanjutan" **dihapus**.
2. **Tab Interview dan Hasil interview DIGABUNG** menjadi satu tab "Interview".
   - Lencana & chip: Belum dijadwalkan · Terjadwal · Perlu keputusan (jadwal sudah lewat)
     · Tidak hadir.
   - Keterangan di baris: "N dari M penilai mengisi", "formulir belum diisi / diisi",
     "undangan terkirim · Email/WhatsApp".
   - Kolom baru "Jadwal interview": tanggal & jam, Online/Offline, lokasi atau link.
   - Urutan baris: belum dijadwalkan di atas, lalu menurut jadwal interview.
   - Tombol utama per keadaan: Belum dijadwalkan → "Atur jadwal & kirim"; Terjadwal /
     Tidak hadir → "Jadwalkan ulang"; Perlu keputusan → "Tinjau hasil".
   - Menu ⋯: Tinjau hasil · Kirim ulang undangan · Tandai tidak hadir · Cadangkan ·
     Mengundurkan diri · Tidak lolos · Detail kandidat.
   - "Ubah jadwal" dihapus; semua perubahan jadwal lewat "Jadwalkan ulang".
3. **Aksi massal**: Atur jadwal & kirim undangan · Pindahkan ke Offering · Cadangkan ·
   Tidak lolos. Yang tidak memenuhi syarat dilewati beserta alasannya (pola 9g); Tidak
   lolos tetap lewat konfirmasi akhir yang sudah ada.
4. **Jendela jadwal (satuan dan massal)**:
   - Berlaku untuk semua: jenis Online/Offline (Online → isian link meeting, Offline →
     isian lokasi), lama, catatan untuk kandidat, penilai yang diundang.
   - Per kandidat: tanggal & jam, dengan bantuan isi otomatis "mulai [tanggal] pukul
     [jam], berurutan tiap [N] menit".
   - Penilai bawaan: user bercentang "ikut interview", bisa diubah.
   - Saluran ke kandidat: Email · WhatsApp (antrean, seperti psikotes) · Sudah dikabari
     di luar aplikasi. Formulir data diri ikut untuk yang belum mengisi (14 hari).
   - Tombol: Batal · Simpan jadwalnya saja · Simpan & kirim undangan ke N kandidat.
5. **Jendela "Jadwalkan ulang" tersendiri**:
   - Jadwal lama tampil dicoret (dengan tanda "Tidak hadir" bila ada); jadwal lama
     tersimpan di Riwayat.
   - Isian lama sudah terisi; alasan opsional, dicatat di riwayat, tidak dikirim ke
     kandidat.
   - Kandidat dikabari lewat saluran pilihan; penilai mendapat email "Perubahan jadwal"
     dan undangan kalendernya diperbarui.
6. **Tidak hadir hanya TANDA** (tidak otomatis Tidak lolos). Bisa ditandai HRD ("Tandai
   tidak hadir") atau dari rekomendasi penilai "Kandidat tidak hadir". HRD lalu memilih
   Jadwalkan ulang atau keputusan lain.
7. **Tinjau hasil, tab "Penilaian interview"**:
   - Baris jadwal (tanggal, Online/Offline, lokasi/link), "N dari M penilai mengisi",
     status formulir data diri.
   - Ringkasan jumlah per rekomendasi, tabel penilai (rekomendasi, catatan, waktu,
     "diubah N×").
   - Kaki: Jadwalkan ulang · Tandai tidak hadir (kiri); Tidak lolos… · Cadangkan ·
     Pindahkan ke Offering (kanan).
   - HRD boleh memutuskan sebelum semua penilai mengisi. Begitu diputuskan, penilaian
     terkunci.
8. **Formulir komentar penilai di `/u`** (pilihan A, bentuk yang sudah ada):
   - Rekomendasi: Lanjut · Ragu-ragu · Tidak lanjut · Kandidat tidak hadir, ditambah
     catatan (wajib untuk Tidak lanjut).
   - Kotak "Jadwal interview Anda" di atas: tanggal, lama, Online/Offline, lokasi/link.
   - Hanya user yang DIUNDANG sebagai penilai yang mendapat tab Penilaian interview; user
     yang hanya menerima hasil tidak melihat tab itu. *(Sudah begitu sejak Lembar Kandidat
     28 Oktober 2026 — penanda `INTERVIEW` di `result_links.bagian`; yang tersisa bug
     B5/B6 yang bisa menghilangkan penandanya.)*
   - Di ponsel, daftar penilai lain bertumpuk (nama → lencana → catatan), tidak dalam
     kolom sempit.
   - Data rekomendasi lama dipetakan ke pilihan baru; pemetaannya dilaporkan.
9. **"Pindahkan ke Offering"** = mencatat lolos interview dan langsung memindahkan ke tab
   Offering. Keadaan "lolos, penawaran belum disiapkan" hilang. Penyiapan penawaran
   dibahas saat audit Offering.
10. **Tidak lolos: satu jalan saja** (konfirmasi akhir). Jalan "Hasil: Tidak lolos" di
    halaman sesi dihapus.
11. **Kandidat keluar** (Mengundurkan diri, Tidak lolos, Cadangkan): undangan kalender
    penilai otomatis dibatalkan (pakai kode pembatalan yang sudah ada).
12. **Halaman sesi** setelah ini hanya untuk Offering dan Bergabung. "Batalkan sesi" dan
    "Cabut keputusan" disembunyikan untuk tahap Interview.
13. **Tanpa pengingat** sebelum interview. Aturan masa berlaku tautan `/u` tetap.
14. **Perbaiki B1–B7** (audit Fase 1) sejauh masih relevan.

### Jawaban atas benturan rencana 9j (pemilik, 4 November 2026)

Nomor mengikuti daftar benturan di laporan rencana.

1. Kolom **"Diterima" dan "CV" TETAP ada** di tab Interview (sama dengan tab lain); kolom
   **"Jadwal interview" ditambahkan**. Mockup papan 1 yang membuang keduanya kalah.
2. Keterangan baris: **"undangan terkirim · Email"**, **"undangan dibuka · WhatsApp"**,
   **"dikabari di luar aplikasi"**.
3. **Kirim ulang undangan** memakai saluran terakhir, bisa diganti.
4. Jadwal lama tanpa isian Online/Offline tampil **tanpa keterangan** (tidak ditebak).
5. **Tanda tidak hadir**: satu penilai cukup. Tanda hilang jika SEMUA penilai yang memilih
   "Kandidat tidak hadir" mengubah pilihannya. HRD boleh menghapus tanda; tercatat di
   riwayat beserta siapa.
6. **Penilaian terkunci** saat kandidat dipindahkan ke Offering, Tidak lolos, Cadangkan,
   atau Mengundurkan diri; terbuka lagi bila kandidat dikembalikan dari Cadangan.
7. **"Tandai tidak hadir"** hanya setelah jam mulai interview.
8. Pemetaan **"Perlu interview lanjutan" → "Ragu-ragu"** disetujui.
9. **"Pindahkan ke Offering"** hanya untuk kandidat yang jadwal interviewnya sudah dimulai.
10. **Tidak lolos massal** di tab Interview sama dengan tab Psikotes: satu alasan untuk
    semua atau per kandidat.
11. **Jendela jadwal massal**: konfirmasi menampilkan "akan mengirim N surat, sisa jatah M
    per jam". Jika N melebihi sisa jatah, ditolak dengan saran membagi pilihan.
12. **Jenis surat baru** untuk pembatalan kalender, ikut migrasi Tahap 1, tampil di Surat
    belum terkirim bila gagal.
13. Perbaikan **B1, B5, B6, B7** dibawa ke `progress-rekrutmen-ringkas` sebelum rilis, satu
    commit per bug, tanpa migrasi, dengan pengunci `cek:*` (berhenti dan lapor kalau ada yang
    butuh migrasi atau berisiko). Sesudahnya dibawa ke `interview-ringkas`.
14. **Jadwalkan ulang**: penilaian dari jadwal pertama dibiarkan.
15. Route penilaian **tetap menerima kode rekomendasi lama** selama masa peralihan.
16. **"Buka sesinya" dihapus** dari menu tab Interview; halaman sesi lewat Detail kandidat.

**Ukuran mengikuti mockup** (berlaku untuk setiap tahap yang mengubah layar): angka diambil
langsung dari mockup — lebar/tinggi jendela, padding, jarak, ukuran & tebal huruf, tombol,
lencana/chip, radius, lebar kolom, warna. Tab Interview 1440px; jendela jadwal massal
900px; Jadwalkan ulang 760px; Tinjau hasil mengikuti jendela yang ada (52px dari tepi
layar 1440px); `/u` ponsel 390px, tepi 16px, jarak kartu 16px. Token/komponen yang ada
dipakai bila nilainya sama; komponen bersama yang berbeda ukuran TIDAK diubah diam-diam —
selisihnya dilaporkan dan ditanyakan. Keputusan 9j menang atas mockup. Setiap tahap layar
ditutup dengan tabel "Mockup vs hasil" dan satu screenshot staging per layar
(1440×900 / 390×844, data "UJI-AUDIT-9J —", surat ditahan) berdampingan dengan papannya di
`uji/hasil/mockup-banding/`.

### Keputusan atas laporan Tahap 1–3 (pemilik, 4 November 2026)

1. **Warna: TETAP token aplikasi.** Palet mockup hanya perkiraan dan tidak dijadikan token.
   "Ukuran mengikuti mockup" tetap berlaku untuk ukuran, jarak, huruf, tombol, dan lebar;
   untuk WARNA, token aplikasi yang menjadi acuan.
2. **Lencana keadaan tab Interview:** Perlu keputusan hijau · Terjadwal abu · Belum
   dijadwalkan kuning (amber) · Tidak hadir memakai token keadaan serupa (merah, seperti
   Kedaluwarsa). Tanpa biru.
3. **Komponen bersama TIDAK diubah** (bilah tab 13px, tinggi baris teks). Pengecualian KHUSUS
   `/u`: tab pertama yang terpotong di ponsel diperbaiki tanpa mengubah ukuran huruf — bilah
   tab bisa digeser ke samping, tab aktif otomatis terlihat, dan ada tanda masih ada tab di
   sisi kiri/kanan.
4. **Selisih lain di tabel Tahap 2 dibiarkan**: logo asli, pil "Tautan berlaku…", kaki
   halaman, lebar karena scrollbar di Chromium desktop.
5. Butir `cek:pengaman-skrip` dijalankan saat `.env` disalin sementara untuk migrasi rilis 1
   (sudah di `persiapan-rilis-9i.md` bagian 4).

### Keputusan atas laporan Tahap 4 (pemilik, 5 November 2026)

Membalik butir 1–3 keputusan 4 November untuk bagian di bawah ini — **warna dan bentuk
mockup papan 1 dipakai**:

1. **Bilah aksi massal = bentuk mockup, di SEMUA tab yang punya aksi massal**: latar hijau
   gelap, "N dipilih ·" lalu tombol di kiri, keterangan di kanan; tombol putih (biasa), hijau
   terang (utama), bergaris cokelat (Cadangkan), bergaris merah muda (Tidak lolos).
2. **"Tidak hadir" memakai warna mockup** (merah bata `#f3dcd2`/`#7b2e14`).
3. **"Perlu keputusan" memakai BIRU mockup** (`#dbeaf9`/`#16426e`) supaya mudah dibedakan
   dan HRD tahu harus memutuskan. **Pengecualian tertulis atas larangan biru** — hanya
   untuk lencana ini.
4. **Tanda di kolom Status selalu berhuruf awal besar** (semua tab).
5. **Chip saringan yang aktif berlatar hitam (arang `#1d241f`), tulisan putih** — seperti
   mockup, di semua chip saringan.

Hex-nya tetap hanya di `src/lib/warna.ts` (`ARANG`, `BILAH`, `BIRU`, `BATA`) dan dipakai
lewat kelas Tailwind; komponen tidak menulis hex sendiri. Ukuran komponen bersama lain
(lencana 20px, tombol baris 13px, menu, kepala kolom) tidak berubah.

### Jawaban atas laporan Tahap 4 (pemilik, 5 November 2026)

1. **"Tidak hadir" tidak bisa dipindahkan ke Offering — DIPERTAHANKAN.** Pesan penolakannya
   menyarankan "Jadwalkan ulang" atau "Hapus tanda tidak hadir". *(Selesai, `909caaf`.)*
2. **"Terjadwal" hijau seperti mockup** (hijau daun `#d9f0d5`/`#00672e`), tetap terbedakan
   dari "Perlu keputusan" (biru) dan "Formulir diisi" — yang kedua dibuat BERGARIS (putih,
   garis & tulisan hijau) karena di mockup warnanya sama persis dengan Terjadwal.
   *(Selesai, `47bbebe`; potongan berdampingan `03-interview-lencana.png`.)*
3. **Ukuran komponen bersama = mockup papan 1, di SEMUA tab**: lencana, tombol di baris,
   tombol ⋯ dan menunya, kepala kolom, huruf sel. Angka dari CSS papan 1.
4. **Tabel pakem & statis di semua tab Progress rekrutmen**: kerangka kolom yang sama
   (Centang · Pelamar · Status · [kolom khusus tab] · Posisi · Diterima · CV · Tindakan),
   lebar tetap, centang selalu ada (mati bila tab tanpa aksi massal), tinggi baris tetap
   (Pelamar 2 baris, Status lencana + 2 keterangan, sisanya "…" + teks lengkap saat
   disorot), baris kerangka saat memuat, ruang scrollbar selalu ada, bilah aksi massal tidak
   mendorong tabel. Usulan lebar & isi kolom khusus dilaporkan dulu; dibangun setelah
   disetujui. Ada pengunci bahwa semua tab memakai kerangka yang sama.
5. **Screenshot 1440×900 tiap tab + satu keadaan "sedang memuat"** di
   `uji/hasil/mockup-banding/tabel-pakem/`, menunjukkan garis kolom di posisi yang sama.

**Persetujuan 4h (5 November 2026):** lebar disetujui; tombol Offering dipendekkan jadi
"Catat jawaban", Tindakan dihitung ulang dari tombol terpanjang "Pindahkan ke Interview" →
**248px**, selisih 18px ke Pelamar → **214px**. Kolom akhir: Centang 44 · Pelamar 214 ·
Status 246 · kolom khusus 186 · Posisi 140 · Diterima 152 · CV 145 · Tindakan 248 = 1375.
Inbox: judul "Sumber", baris 1 sumber, baris 2 tanggal email, subjek saat disorot.
*(Butir 3–5 selesai: `d34727f`, `2289451`, `dc76d16`.)*

### Jawaban atas laporan butir 3–5 (pemilik, 5 November 2026)

Butir 3–5 diterima.

1. **Catatan HRD di Detail kandidat — disetujui**, ditambah **ikon catatan kecil** di samping
   nama kandidat yang punya catatan, di semua tab. Isinya tampil saat disorot (dipotong bila
   panjang); teks lengkap di Detail kandidat. Ikon tidak mengubah tinggi baris maupun lebar
   kolom Pelamar.
2. **Penulisan ringkas di kolom khusus — disetujui** (Psikotes "Dikirim …" + titik; jam
   prescreening di baris 2).
3. **Tabel di halaman selain Progress rekrutmen TIDAK diubah.**

Lanjut Tahap 5 (jendela jadwal satuan & massal 900px, antrean WhatsApp interview, B3, B4)
dan Tahap 6 (Jadwalkan ulang 760px), ukuran dari mockup papan 2–3, warna token aplikasi;
konfirmasi massal "akan mengirim N surat, sisa jatah M per jam" (butir 11); saluran undangan
tercatat.

**Tahap 5–6 selesai (5 November 2026)** — rinciannya dan tabel "Mockup vs hasil" di
`docs/rencana/rencana-9j-interview.md`. Yang perlu diputuskan pemilik sebelum dianggap final:
jam per kandidat memakai pemilih 24 jam (dua dropdown), bukan kotak teks "09.00"; antrean
WhatsApp interview belum tersimpan di server (yang belum dibuka tetap "Undangan belum dikirim"
di barisnya); isian nama pewawancara & email tamu lain tidak ada lagi di jendela baru; tempat
interview kini wajib (Online = link, Offline = alamat).

### Keputusan atas laporan Tahap 5–6 (pemilik, 5 November 2026)

1. **Jam dipilih lewat dua dropdown 24 jam — disetujui**, dicatat sebagai selisih yang
   disengaja dari mockup (kotak teks "09.00").
2. **Antrean WhatsApp interview DISIMPAN di server**, sama seperti antrean psikotes, dan
   masuk ke bilah "Antrean WhatsApp: N dari M dibuka — lanjutkan" yang sudah ada; bertahan
   setelah halaman dimuat ulang. Keterangan baris jadi "Undangan dibuka · WhatsApp" hanya
   saat WhatsApp-nya dibuka.
3. **Isian nama pewawancara & email tamu lain dihapus — disetujui.** Orang lain yang perlu
   ikut didaftarkan sebagai user peminta di Pengaturan lowongan; bagian penilai jendela
   jadwal menulis "Penilai lain? Tambahkan sebagai user di Pengaturan lowongan."
4. **Tempat interview wajib — disetujui** (Online = link, Offline = alamat).
5. **Kirim ulang undangan hanya ke kandidat — disetujui.**

Lanjut Tahap 7 (Tinjau hasil, tab Penilaian interview, mockup papan 4), berhenti sebelum
Tahap 8.

**Tahap 7 selesai (5 November 2026)** — rincian & tabel "Mockup vs hasil" di
`docs/rencana/rencana-9j-interview.md`. Penilaian kini terkunci juga saat kandidat
dicadangkan/ditolak/mengundurkan diri dari tab Interview (bukan hanya saat hasil wawancara
dicatat), dan terbuka lagi kalau kembali dari Cadangan. Berhenti sebelum Tahap 8.

### Tahap 7 diterima (pemilik, 5 November 2026)

Diterima beserta selisihnya dari mockup papan 4: jendela Tinjau hasil mengikuti komponen
jendela bersama (lebar 1320px, tepi 32px — 16px lebih sempit dan 32px lebih pendek dari
mockup), kepala jendela memuat keterangan tambahan (tanggal selesai psikotes, keputusan
psikotes & catatannya), dan pil amber untuk "sebagian penilai mengisi" / "formulir belum
diisi". Lanjut: uji kirim tertahan diulang (termasuk antrean WhatsApp interview), lalu
Tahap 8–10 berurutan, berhenti sebelum uji end-to-end.

**Tahap 8–10 selesai (5 November 2026)** — pembatalan kalender penilai saat kandidat keluar
dari Interview (Tidak lolos / Cadangkan / Mengundurkan diri, hanya kalau interview belum
berlangsung), halaman sesi untuk Offering & Bergabung, bersih-bersih kode lama, panduan HRD
bagian 6a, persiapan rilis 2 dilengkapi, ringkasan untuk HRD
`docs/perubahan-untuk-hrd-rilis-2.md`. Rincian di `docs/rencana/rencana-9j-interview.md`.
Berhenti sebelum uji end-to-end Inbox → Interview.

### Hasil uji end-to-end diterima (pemilik, 6 November 2026)

Bukti `uji/hasil/e2e/` (hanya di laptop), spek `uji/e2e9j/`. Keputusan sesudahnya:

- **Jatah email habis**: setiap surat yang tertahan menampilkan "Surat ke X belum terkirim:
  jatah email 150/jam habis, coba lagi setelah pukul HH.MM" dan masuk Surat belum terkirim; tidak
  pernah menjawab "berhasil". Membalik "diperiksa sebelum apa pun ditulis" (BUG-014): tindakannya
  tetap jalan, suratnya menunggu. Rilis 1 dan rilis 2, termasuk undangan, jadwal ulang, dan
  pembatalan kalender.
- **Dua HRD** di tab Interview: yang kedua diberi tahu siapa & jam berapa, tanpa efek ganda.
- **Tandai tidak hadir**: jendela Tinjau hasil tetap terbuka, lencana & tombol langsung berubah.
- **Perbaikan rilis 1**: lowongan tes teknis saja, nama di Tinjau hasil, antrean WhatsApp cepat.
- **Masalah `netstat`** di pengaman skrip: dicatat, pengaman tidak dilonggarkan.
- **Kraepelin lewat layar diuji manual** oleh pemilik/HRD di staging sebelum rilis 1.

Sebelum ini, bagian yang sama di dokumen ini dan CLAUDE.md yang tidak berlaku lagi
setelah 9j dibangun: hasil interview "Perlu interview lanjutan" dan "Kandidat tidak hadir"
sebagai hasil HRD, tab Hasil interview, "Ubah jadwal", "Kirim WA undangan" sebagai butir
menu tersendiri, pencatatan hasil wawancara di halaman sesi. Dicatat di bagian 10 saat
tahapnya selesai.

## 9k. Uji end-to-end di Preview Vercel (keputusan pemilik 6 November 2026)

Preview memakai database staging, dan surat benar-benar terkirim dari akun email uji tersendiri. Panduan
pengaturannya `docs/rencana/uji-preview-vercel.md`.

1. **Surat di Preview hanya ke `MAIL_UJI_IZIN_TUJUAN`**, selebihnya ditahan (`TAHAN_TUJUAN`) dan tercatat
   di Surat belum terkirim. Daftar kosong = semua ditahan. Domain otomatis K2 (`infarm.co.id`,
   `contoh.test`) dan `MAIL_ALIHKAN_KE` tidak berlaku di Preview. `dev:staging` di laptop tetap aturan K2.
2. **Akun email produksi ditolak di staging/Preview**, dikenali dari alamatnya: `hrd@infarm.co.id`
   (pengirim dan Tarik email, dikonfirmasi pemilik). Berlaku untuk `SMTP_USER`, `SMTP_FROM_EMAIL`,
   `SMTP_REPLY_TO`, dan `IMAP_USER`. Host tidak dipakai, karena kotak uji Infarm satu server dengan produksi.
3. **Halaman diagnosis** `/hrd/diagnosis`: admin saja, staging/Preview saja (404 di produksi), tanpa rahasia;
   ditautkan dari lencana STAGING.
4. **Penjaga database di semua pintu** (`penjaga-lingkungan.ts`, diimpor `prisma.ts` & `env.ts`). Preview
   hanya menerima ref staging `urckaf…`. `APP_BASE_URL`/`NEXTAUTH_URL` beralamat produksi ditolak.
5. **"Salin tautan" di panel Kirim hasil**, staging/Preview saja, dicatat di `review_logs`.
6. **CFIT tidak diuji di Preview** untuk sekarang.
7. **`interview-ringkas` yang dibangun Vercel** (`vercel-ignore.sh`, keputusan pemilik sesudahnya, hari yang
   sama): memuat seluruh rilis 1 + tab Interview, jadi satu preview menguji keduanya. Tab Interview lama
   rilis 1 tidak teruji di preview ini.

Membalik sebagian K2 untuk Preview saja.

## 9l. Bilah atas HRD berwarna hijau (keputusan pemilik 9 November 2026)

Latar bilah atas `brand-600`, sama dengan tombol utama "+ Input lamaran". Menyimpang dari mockup
Oktober 2026 (bilah putih). Wordmark putih, "REKRUTMEN" hijau muda, pil menu aktif putih, jam hijau
muda; lencana STAGING dan angka merah tidak berubah. Hanya tampilan, tanpa perubahan perilaku.

## 10. Keputusan lama yang dibatalkan

| Keputusan lama (CLAUDE.md) | Diganti dengan |
|---|---|
| 29 Agu 2026: form dikirim bersama undangan interview, urutan corong | Prescreening + SoW di tahap Lolos CV; form data diri tetap di interview |
| Tombol "Kirim link tes" di tab Lolos CV | Pindah ke tab Psikotes |
| 22 Sep 2026: "Jadwalkan interview langsung" dari Lolos CV | Tahap yang tidak dipakai lowongan dilewati otomatis |
| 22 Sep 2026: pratinjau WA tidak bisa disunting; tidak ada template terpilih | Template default per lowongan; suntingan sekali pakai atau simpan sebagai default |
| 22 Sep 2026: undangan interview — tidak ada template yang terpilih lebih dulu | Satu variasi boleh ditandai default dan terpilih lebih dulu (Tahap H3, 20 Okt 2026) |
| 20 Okt 2026: kalimat terkunci undangan psikotes ditolak kalau dibuang | "24 jam" & "mohon tidak diteruskan" jadi peringatan; tenggat dalam hari tetap ditolak (Tahap H3) |
| Link tes lewat WA hanya untuk satu kandidat | Antrean WhatsApp manual untuk banyak kandidat |
| 7 Sep 2026: "Sesuaikan tes" — tautannya tidak berubah | Menerbitkan link baru; HRD wajib memberi tahu kandidat (bagian 9b) |
| 4 Sep 2026: halaman user membaca hasil terkini | Hasil psikotes ke user dibekukan saat dikirim (bagian 9b) |
| H5 21 Okt 2026: "Hitung ulang semua hasil" | Hitung ulang dalam rentang tanggal + pilihan hasil terkirim (bagian 9b) |
| Warna Cadangan `sky` | Cokelat tanah `#6b4e3d` |
| "Naskah ketentuan" | "SoW" (label saja) |
| Prescreening lewat tautan aplikasi, jawaban tersimpan (pagi 20 Okt) | Bawaan lewat WhatsApp, jawaban tidak disimpan; mode aplikasi tetap ada |
| SoW di dalam tautan, persetujuan tercatat otomatis | SoW di Google Docs; HRD mencatat setuju/tidak secara manual |
| Lowongan dengan SoW tanpa prescreening → tautan SoW saja | Hanya prescreening yang menentukan tahap Lolos CV dilewati atau tidak |
| ~~Sore 20 Okt: tautan SoW disimpan di lowongan, penanda `{{sow}}`~~ → Malam 20 Okt: tautan SoW ditulis di template WA, tanpa kolom & tanpa `{{sow}}` | **Tahap H1 (setelah Revisi A): kembali ke keputusan sore** — tautan SoW disimpan di lowongan (`positions.sow_url`), penanda `{{sow}}`; lowongan tanpa SoW diperingatkan, tidak ditahan |
| Sore 20 Okt: `{{pertanyaan}}` wajib; template prescreening umum + per lowongan | Malam 20 Okt: `{{pertanyaan}}` opsional (copas atau per poin); per lowongan saja, tanpa template = tanpa prescreening |
| Malam 20 Okt (Revisi A): mode WA tanpa template = tanpa prescreening, walau form dipasang | **H7b (21 Okt 2026)**: form ATAU template = memakai; form tanpa template → tertahan di Lolos CV berlencana (bagian 4.3, 9b) |
| Menu Lowongan, Form screening, Test & norma, Simulasi psikotes | Pengaturan lowongan, Template pesan, Psikotes |
| H1 20 Okt 2026: alamat lama dialihkan **sementara** (307) | **Permanen** (308) sejak 22 Okt 2026 — isi halaman barunya sudah final |
| 20–21 Okt 2026: memutuskan atas hasil dilakukan satu per satu; massal hanya untuk yang belum punya hasil (bagian 5, 7) | **30 Okt 2026 (9g)**: tinjau satu per satu, keputusan boleh massal — Lolos CV: Pindahkan ke Psikotes · Cadangkan · Tidak lolos; Psikotes & Tes teknis: Pindahkan ke Interview · Cadangkan · Tidak lolos |
| 20 Okt 2026 siang: prescreening WA diputuskan lewat pop-up **Catat keputusan**, mencatat SoW, jam menjawab, catatan (bagian 4.1–4.3) | **30 Okt 2026 (9g)**: pop-up dihapus, tidak ada yang dicatat; diputuskan langsung dari baris / massal; tanpa Tinjau hasil |
| 20 Okt 2026: link psikotes hanya sesudah prescreening "Lanjut", mode apa pun (bagian 4.5) | **30 Okt 2026 (9g)**: mode WhatsApp boleh "Pindahkan ke Psikotes" tanpa "Lanjut" yang dicatat; mode aplikasi tetap |
| 21 Okt 2026: alasan Tidak lolos opsional di Inbox, wajib setelah ada hasil (bagian 7) | **26 Okt 2026** (dikonfirmasi HRD 30 Okt 2026): alasan wajib di semua tahap termasuk Inbox, lewat dropdown |
| "Buka kembali" — hanya tautan/sesi kedaluwarsa (prescreening), tanggal saja (akhir hari WIB), tanpa menampilkan link | **30 Okt 2026 (9h)**: **Perpanjang link** — link aktif & kedaluwarsa selama belum selesai, tanggal + jam WIB, link sama + Salin; tidak untuk prescreening WA |
| Tab Psikotes & Tes teknis: Buka sesi · Lihat link tes · Buat link baru (+ batalkan sesi & tambah waktu tes di halaman sesi) | **30 Okt 2026 (9h)**: dihapus dari layar tab itu, kode server tetap; halaman sesi tetap untuk Interview s.d. Bergabung |
| Batalkan lolos CV di tab Lolos CV, `BUKA_LAGI` tanpa penjaga status | **30 Okt 2026 (9h)**: dihapus dari Lolos CV; ~~Buka lagi di Tidak lolos tetap~~; server menambah penjaga status |
| "Buka lagi" di tab Tidak lolos (lamaran IGNORED kembali ke tab sebelumnya) | **30 Okt 2026 (9i)**: dihapus di semua tahap termasuk Inbox & Lolos CV; route `BUKA_LAGI` selalu 409; Tidak lolos final |
| Rincian · Rincian lamaran · Ubah data & posisi (tiga tombol) | **30 Okt 2026 (9h)**: satu panel **Detail Kandidat** dengan tombol Edit |
| Mengundurkan diri: alasan teks bebas, opsional | **30 Okt 2026 (9h)**: dropdown wajib + catatan opsional; teks lama tetap tampil |
| Label tombol/aksi "Cadangan" | **30 Okt 2026 (9h)**: "Cadangkan"; nama tab tetap "Cadangan" |
| 9b butir 1 (21 Okt 2026): link yang sudah terbit selalu memakai paket lama; mengubah paket satu kandidat = link baru | ~~**30 Okt 2026 (9h)**: belum membuka → versi mapping baru, link sama; …~~ **dicabut 30 Okt 2026 (9i, jawaban benturan 6)**: paket psikotes & tes teknis dikunci setelah link pertama lowongan; jalan darurat admin hanya untuk pengiriman berikutnya; kandidat tetap versi beku; label versi paket di Tinjau hasil; Sesuaikan tes disembunyikan dari layar |
| 9h butir 8 & jawaban 3, 5, 11: "versi mapping" — link sama dengan paket baru untuk yang belum membuka | **30 Okt 2026 (9i, jawaban benturan 6)**: dicabut — konsistensi mapping (paket terkunci, Gandakan lowongan untuk perubahan besar) |
| 9g: keputusan Psikotes boleh diambil setelah satu tes selesai ("dilewati" hanya yang belum menyelesaikan satu tes pun) | **30 Okt 2026 (9i, jawaban benturan 2)** untuk alur gabung: keputusan hanya setelah psikotes DAN tes teknis selesai; kecuali link kedaluwarsa (Tidak lolos / Cadangkan / Perpanjang) dan Mengundurkan diri |
| 24 Agu 2026: tenggat buka kembali / perpanjang dibaca sebagai **akhir hari** WIB (sesi tes, tautan prescreening/ujian) | **30 Okt 2026 (9h, jawaban 1)**: tanggal + jam WIB, bawaan 23.59 — berlaku setelah dibangun |
| 24 Agu 2026: alasan wajib ≥10 huruf untuk membuka kembali sesi tes | **30 Okt 2026 (9h, jawaban 2)**: alasan opsional; siapa, kapan, tenggat lama → baru tetap tercatat otomatis |
| 9b (21 Okt 2026): Sesuaikan tes boleh menambah tes ke sesi yang berjalan / selesai (sesi dibuka lagi) | **30 Okt 2026 (9h, jawaban 3)**: tidak muncul untuk yang sedang mengerjakan / selesai; belum mulai mengikuti butir 8 |
| "Dibuka" = halaman tautan diakses (`first_access_at` / `last_access_at`) | **30 Okt 2026 (9h, jawaban 4 & 9)**: psikotes = kandidat sudah mengisi data diri; tautan `/s/` = jawaban pertama tersimpan (sampai dibangun: Terkirim → Dijawab) |
| Isi tautan prescreening dibekukan saat terbit, apa pun keadaannya | **30 Okt 2026 (9h, jawaban 11)**: belum mulai mengisi → paket baru, link sama — berlaku setelah tanda "mulai mengisi" dibangun; sampai itu aturan lama |
| Tidak lolos: satu jendela; email ditegaskan `KonfirmasiKirim` (nama + alamat), WhatsApp / Tidak dikabari tanpa penegasan | **30 Okt 2026 (9h, laporan uji Tahap 1)**: konfirmasi terakhir wajib di semua tab — daftar nama, alasan, cara mengabari, kotak peringatan, centang "Saya sudah memeriksa daftar ini", tombol "Tidak loloskan N kandidat"; `KonfirmasiKirim` digabung |
| Tinjau jawaban (Lolos CV) dan Tinjau hasil psikotes sebagai dua pop-up | **30 Okt 2026 (9g)**: satu jendela Tinjau hasil untuk Lolos CV, Psikotes & Tes teknis, Interview; keputusan sama dengan aksi massal |
| 29 Agu 2026: tes teknis / ujian tulis dikirim **setelah lolos psikotes**, lewat tautan `/s/` tersendiri, dari tab Tes teknis | **30 Okt 2026 (9i)**: satu link untuk psikotes + tes teknis, semua kandidat mengerjakan keduanya, tes teknis terkunci sampai psikotes selesai — berlaku setelah dibangun; kandidat yang sedang berjalan tetap alur lama |
| Tab Psikotes dan tab Tes teknis terpisah; dua keputusan (lolos psikotes, lalu lolos tes teknis) | **30 Okt 2026 (9i)**: satu tab "Psikotes & Tes teknis", satu keputusan atas keduanya — berlaku setelah dibangun |
| Masa berlaku link tes dan tautan ujian masing-masing | **30 Okt 2026 (9i)**: satu masa berlaku; Perpanjang link memperpanjang keduanya |
| Tautan ujian menanyakan nama, email, jenjang, posisi lagi | **30 Okt 2026 (9i)**: data diri diisi sekali di link tes |
| Tahap H2 (20 Okt 2026): izin user peminta "terima psikotes" dan "terima tes teknis" terpisah | **30 Okt 2026 (9i, B)**: satu izin, langsung digabung (produksi: 0 user bercentang berbeda); tautan `/u` lama tetap berisi yang dulu dikirim |
| 9i butir 12: kandidat yang sedang berjalan tetap alur lama (masa peralihan dua alur) | **30 Okt 2026 (9i, A)**: tidak dibangun — merge hanya ketika `pra-rilis-9i.ts` menunjukkan 0 kandidat alur lama berjalan; data lama tetap terbaca |
| 9h jawaban 3 / 9i butir 10: Sesuaikan tes per kandidat untuk semua HRD | **30 Okt 2026 (9i, C7)**: hanya admin, hanya kandidat yang belum mulai, alasan wajib & tercatat |
| Batalkan mengundurkan diri di tahap mana pun | **30 Okt 2026 (9i, laporan Tahap 1)**: ditutup untuk yang mundur dari Psikotes / Tes teknis; tahap lain tetap |
| "Perpanjang masa berlaku" (+N hari, alasan wajib) di halaman sesi | **30 Okt 2026 (9i, laporan Tahap 1)**: dihapus dari layar; satu-satunya jalan Perpanjang link di tab (aksi EXTEND tetap di server) |
| 9i laporan Tahap 1 butir 3: Cadangan dari tahap tes ditarik ke "Psikotes & Tes teknis" sebagai Belum dikirim, dikirimi link alur baru | **31 Okt 2026 (9i butir 6)**: sesi lama dilanjutkan, psikotes tidak diulang, tes teknis ditambahkan ke link lama; lencana mengikuti keadaan sebenarnya |
| 4 Sep 2026 / 9b: jawaban ujian tulis di `/u` dibaca terkini (hanya psikotes yang dibekukan) | **30 Okt 2026 (9i)**: tes teknis ikut dibekukan saat dikirim |
| Template "Undangan psikotes" dan template "Tes teknis" terpisah | **30 Okt 2026 (9i)**: satu template gabungan per saluran; template lama untuk kandidat alur lama |
| Waktu per tahap: Psikotes dan Tes teknis dua tahap | **30 Okt 2026 (9i)**: alur baru = satu tahap "Psikotes & Tes teknis"; data lama tetap dua tahap |
| 9h butir 9: penggabungan psikotes + tes teknis "menunggu" | **30 Okt 2026 (9i)**: diputuskan — pilihan B |
