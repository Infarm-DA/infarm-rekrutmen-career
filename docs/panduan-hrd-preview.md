# Panduan singkat aplikasi rekrutmen (versi Preview)

Satu halaman untuk memahami cara kerja aplikasi. Isinya mengikuti **versi Preview**
(November 2026); versi yang dipakai sehari-hari sekarang bisa sedikit berbeda.

---

## 1. Dua pintu masuk

| Siapa | Masuk lewat | Yang dilakukan |
|---|---|---|
| **HRD** | login ke dashboard | mengelola seluruh proses |
| **Kandidat** | **tautan** dari email / WhatsApp, tanpa login | mengisi prescreening, data diri, mengerjakan tes |
| **User** (manajer yang meminta karyawan) | **tautan** dari email, tanpa login | membaca hasil kandidat, mengisi penilaian interview |

---

## 2. Menu di bilah atas

| Menu | Kapan dipakai |
|---|---|
| **Progress rekrutmen** | **setiap hari** — tempat seluruh kandidat diproses |
| **Kandidat** | melihat angka: siapa perlu ditindak, berapa lama tiap tahap, siapa keluar & kenapa |
| **Surat belum terkirim** | email yang gagal / tertahan, beserta tombol kirim ulang |
| **Pengaturan lowongan** | membuka lowongan dan menentukan isinya (sekali per lowongan) |
| **Template pesan** | bunyi pesan email & WhatsApp untuk tiap jenis kiriman |
| **Psikotes** | pengaturan tes, video instruksi, simulasi — jarang disentuh |

---

## 3. Alur satu kandidat

Setiap kandidat berada di **tepat satu tab** di Progress rekrutmen. Tabnya berpindah
sendiri mengikuti apa yang sudah terjadi.

```
 ┌───────┐   ┌──────────┐   ┌───────────────────────┐   ┌───────────┐   ┌──────────┐   ┌───────────┐
 │ Inbox │ → │ Lolos CV │ → │ Psikotes & Tes teknis │ → │ Interview │ → │ Offering │ → │ Bergabung │
 └───────┘   └──────────┘   └───────────────────────┘   └───────────┘   └──────────┘   └───────────┘
  baca CV     kirim          kirim SATU link: data        atur jadwal,     catat          selesai
              prescreening   diri → psikotes → tes        kirim undangan,  penawaran &
              (+ SoW)        teknis                       user menilai,    jawabannya
                                                          HRD memutuskan

 Di belakang tombol tersendiri:   Cadangan  ·  Mengundurkan diri  ·  Tidak lolos
```

**Tahap yang tidak dipakai lowongan dilewati otomatis.** Misalnya lowongan tanpa
prescreening → kandidat langsung ke Psikotes; lowongan tanpa tes → langsung ke Interview.
Isi tiap lowongan diatur di **Pengaturan lowongan**.

---

## 4. Pola yang sama di setiap tab

```
  pindah masuk  →  KIRIM  →  menunggu kandidat  →  PERLU DITINJAU  →  PUTUSKAN
  (dari tab                                                            Lolos · Cadangan · Tidak lolos
   sebelumnya)
```

1. **"Lolos / Pindahkan ke …" hanya memindahkan.** Tidak ada pesan yang terkirim.
2. **Mengirim dilakukan di tab tujuan.**
   - Satu kandidat: tombol di barisnya.
   - Banyak kandidat: **centang** barisnya → tombol di atas tabel.
3. **Pilih salurannya:**
   - **Email** — aplikasi yang mengirim. Kalau gagal, muncul di *Surat belum terkirim*.
   - **WhatsApp** — pesan masuk **antrean**. Anda yang membuka WhatsApp dan menekan kirim,
     satu per satu. Tidak ada catatan terkirim/gagal di WhatsApp.
4. **Chip saringan** di atas tabel membantu menemukan yang perlu dikerjakan, misalnya
   *Belum dikirim*, *Menunggu*, **Perlu ditinjau**, *Kedaluwarsa*.
5. **Tidak lolos** bisa di tab mana pun. Alasannya **wajib dipilih**; kabarnya bisa lewat
   Email, WhatsApp, atau tidak dikabari.

---

## 5. Yang dikerjakan di tiap tab

| Tab | Yang Anda lakukan | Tombol massal (centang dulu) |
|---|---|---|
| **Inbox** | baca CV, pilih posisinya | Pindahkan ke Lolos CV · Cadangkan · Tidak lolos |
| **Lolos CV** | kirim prescreening; tinjau jawabannya (lewat aplikasi) atau catat keputusan dari chat (lewat WhatsApp)  | Kirim prescreening · Pindahkan ke Psikotes · Cadangkan · Tidak lolos |
| **Psikotes & Tes teknis** | kirim link tes; buka **Tinjau hasil** setelah selesai; putuskan | Kirim link psikotes · Pindahkan ke tahap berikutnya · Cadangkan · Tidak lolos · Kirim hasil ke user |
| **Interview** | atur jadwal & kirim undangan; baca penilaian user; putuskan | Atur jadwal & kirim undangan · Pindahkan ke Offering · Cadangkan · Tidak lolos |
| **Offering** | catat penawaran, jawaban kandidat, dan tanggal masuk kerja | — |
| **Bergabung** | tidak ada; perjalanan selesai | — |

**Kirim hasil ke user secara massal hanya ada di tab Psikotes.** Kandidat yang sudah di
Interview tetap bisa dikirimi satu per satu lewat **Tinjau hasil → Kirim hasil ke user**.

---

## 6. Antrean WhatsApp

- Muncul sebagai tombol **"Antrean WhatsApp tab ini: … — lanjutkan"** di atas tabel.
- **Dipisah per tab** — antrean prescreening hanya di Lolos CV, link tes di Psikotes,
  undangan interview di Interview, kabar tidak lolos di tab tempat tombolnya ditekan.
- Untuk tiap butir: **Siapkan pesan** → **Buka WhatsApp** → kirim di WhatsApp.
  Statusnya lalu tertulis **"Dibuka jam …"**.
- Bunyi pesan diambil dari **Template pesan**. Kalau ada beberapa versi aktif, aplikasi
  memilih bergantian supaya pesan berurutan tidak sama persis.
- Butir yang sudah tidak berlaku (kandidat pindah tab, link diganti, lebih dari 7 hari)
  ditolak saat disiapkan, beserta alasannya.

---

## 7. Interview & penilaian user

1. Di tab **Interview**, **Atur jadwal & kirim**: pilih tanggal, jam, lokasi / tautan rapat,
   dan saluran (Email · WhatsApp · Sudah dikabari di luar aplikasi).
   - Banyak kandidat sekaligus: centang → **Atur jadwal & kirim undangan…** (satu lowongan).
2. Kandidat menerima undangan **beserta tautan formulir data diri**.
3. User yang ditandai *ikut interview* menerima **Lembar Kandidat** — tautan untuk membaca
   hasil dan mengisi penilaian. Penilaian user lain baru terlihat setelah ia mengirim miliknya.
4. Setelah interview, Anda memutuskan. Penilaian user hanya bahan bacaan; keputusan tetap
   di HRD.

---

## 8. Kalau ada yang tidak beres

| Gejala | Lihat di |
|---|---|
| Email tidak sampai | **Surat belum terkirim** → Kirim ulang |
| Kandidat kehilangan linknya (prescreening / psikotes) | menu **⋯** → **Salin link** — link yang sama, tenggat tidak berubah, pembukaannya tercatat |
| Link kandidat kedaluwarsa / perlu waktu tambahan | menu **⋯** → **Perpanjang link** — pilih tenggat baru (hati-hati: bisa juga memperpendek) |
| Salah ketik email / nomor | baris kandidat → menu **⋯** → *Rincian lamaran* → **Ubah data** |
| Kandidat mundur | menu **⋯** → *Mengundurkan diri* (bisa dibatalkan) |
| Ragu, belum mau memutuskan | menu **⋯** → *Cadangan* (bisa dibuka kembali) |

> **Penting:** "Terkirim" pada email berarti **diterima server**, belum tentu sampai.
> Alamat salah ketik yang domainnya benar (mis. `budii@gmail.com`) tetap tercatat terkirim.
> Kalau kandidat diam, periksa alamatnya lebih dulu.
