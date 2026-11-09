# Skenario uji manual di Preview — rilis 1 + 2

Untuk: pemilik aplikasi dan HRD yang ikut menguji. Disusun 9 November 2026.

Isinya **usulan untuk didiskusikan**. Lima keputusan di bagian 9 belum diambil, dan yang tertulis di
sini memakai saran bawaannya. Centang `[x]` tiap langkah yang sesuai harapan. Kalau tidak sesuai, tulis
di kolom catatan dan ambil tangkapan layar.

---

## 0. Sebelum mulai

| Hal | Isi |
|---|---|
| Link uji (satu-satunya) | `https://infarm-rekrutmen-git-in-f1b8e9-infarmdataanalyst-2652s-projects.vercel.app` |
| Akun admin | `uji.admin@contoh.test` — password `UJI_PASSWORD` di `.env.staging` |
| Akun HRD biasa | `uji.hrd1@contoh.test`, `uji.hrd2@contoh.test` |
| Database | staging — data pelamar sungguhan tidak tersentuh |
| Pengirim surat | `dataanalyst@infarm.co.id` (akun uji) |

**Jangan pakai** link `…-git-main-…` (versi lama) dan `infarm-rekrutmen.vercel.app` (produksi).

- [ ] Halaman **Diagnosis lingkungan** (tekan lencana STAGING): kotak "Perlu diperiksa" kosong.
- [ ] Baris **Commit** = commit terakhir yang di-push.
- [ ] Baris **Alamat izin** memuat semua alamat di bagian 0.1.

### 0.1 Alamat email uji

Surat hanya sampai ke alamat yang tercantum di `MAIL_UJI_IZIN_TUJUAN` (Vercel, Preview). Alamat lain
**ditahan** dan muncul di **Surat belum terkirim**. Gmail menerima alamat ber-`+` ke kotak yang sama,
jadi semuanya masuk ke `infarmdataanalyst@gmail.com`.

| Kode | Alamat | Dipakai untuk |
|---|---|---|
| k01–k10 | `infarmdataanalyst+k01@gmail.com` … `+k10@gmail.com` | kandidat yang menerima surat |
| p1, p2 | `infarmdataanalyst+penilai1@gmail.com`, `+penilai2@gmail.com` | penilai interview |
| h1 | `infarmdataanalyst+hasil@gmail.com` | user "hanya menerima hasil" |
| — | `siapa.saja@contoh.test` | kandidat yang suratnya **sengaja** ditahan |

Isi `MAIL_UJI_IZIN_TUJUAN` (dipisah koma, tanpa spasi), lalu Redeploy:

```
infarmdataanalyst@gmail.com,infarmdataanalyst+k01@gmail.com,infarmdataanalyst+k02@gmail.com,infarmdataanalyst+k03@gmail.com,infarmdataanalyst+k04@gmail.com,infarmdataanalyst+k05@gmail.com,infarmdataanalyst+k06@gmail.com,infarmdataanalyst+k07@gmail.com,infarmdataanalyst+k08@gmail.com,infarmdataanalyst+k09@gmail.com,infarmdataanalyst+k10@gmail.com,infarmdataanalyst+penilai1@gmail.com,infarmdataanalyst+penilai2@gmail.com,infarmdataanalyst+hasil@gmail.com
```

### 0.2 Hati-hati

- **WhatsApp tidak dijaga daftar izin.** Pesan terkirim begitu Anda menekan kirim di WhatsApp. Semua
  kandidat uji memakai **nomor HP Anda sendiri**.
- **Jatah email hosting** dipakai bersama produksi (200/jam). Jangan mengirim massal puluhan surat.
- **Kotak email uji** jangan diberikan ke pelamar sungguhan, karena **Tarik email** membaca kotak itu.
- **Link dari surat terkunci proteksi Vercel.** Buka Shareable Link dulu di peramban yang sama, juga di
  HP atau jendela penyamaran.
- **CFIT tidak diuji**, karena gambarnya tidak tersedia di preview. Jangan pilih CFIT di paket psikotes.

---

## A. Persiapan pustaka (Pengaturan lowongan → Dokumen, Template pesan)

| ID | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|
| A1 | Buat form **prescreening**: 1 isian singkat, 1 pilihan ganda **berkunci**, 1 ya/tidak, 1 wajib | "Coba isi seperti kandidat" tampil seperti halaman kandidat; versi tersimpan | [ ] | |
| A2 | Buat **jenis form**, lalu form **data diri** dengan judul bagian (jadi berlangkah) dan satu kelompok berulang (riwayat kerja) | pratinjau per langkah; tombol tambah baris di kelompok berulang | [ ] | |
| A3 | Buat form **tes teknis**: petunjuk, tautan bahan soal, isian panjang | tautan bahan tampil sebagai "Buka bahan soal" | [ ] | |
| A4 | Buat **naskah SoW** di pustaka (untuk mode aplikasi), terbitkan | versi 1 berlaku | [ ] | |
| A5 | Template **Undangan psikotes**: WhatsApp 2 versi (A, B) | kedua versi aktif; peringatan muncul kalau kalimat "24 jam" / "mohon tidak diteruskan" dihapus | [ ] | |
| A6 | Template **Tidak lolos**: email + 2 versi WA | | [ ] | |
| A7 | Template **Undangan interview**: email (dengan `{{rincian}}`) + 2 versi WA (dengan `{{link_formulir}}`) | template WA tanpa `{{link_formulir}}` ditolak | [ ] | |
| A8 | Template **Tes teknis**: email + 1 versi WA | | [ ] | |

---

## B. Lima lowongan uji

Tiap lowongan: user peminta **p1** dan **p2** (centang "ikut interview" + terima hasil) dan **h1**
(tanpa "ikut interview", terima hasil). Paket psikotes **DISC** saja, kecuali L-A yang juga memakai
**Kraepelin** (lihat bagian 9, keputusan 3).

| ID | Lowongan | Prescreening | Psikotes | Tes teknis | ✓ |
|---|---|---|---|---|---|
| L-A | Staff Uji Lengkap | **Lewat aplikasi** (form A1 + SoW A4) | DISC + Kraepelin | A3 | [ ] |
| L-B | Staff Uji WA | **Lewat WhatsApp**: template berisi `{{pertanyaan}}` (form A1) dan `{{sow}}` (tautan Google Docs di Rincian) | DISC | A3 | [ ] |
| L-C | Staff Uji Psikotes | tanpa | DISC | tanpa | [ ] |
| L-D | Staff Uji Teknis | tanpa | tanpa | A3 | [ ] |
| L-E | Staff Uji Tanpa Tes | tanpa | tanpa | tanpa | [ ] |

- [ ] Kotak "Perjalanan pelamar" di Rincian tiap lowongan sesuai tabel di atas.
- [ ] Form data diri (A2) dipasang di kelima lowongan.

---

## C. Lamaran masuk

| ID | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|
| C1 | **+ Input lamaran → Ketik manual**, tahap **Inbox**: k01 (L-A), k02 (L-A), k03 (L-B), k04 (L-B) | masuk tab Inbox, nama & posisi benar | [ ] | |
| C2 | Ketik manual tahap **Lolos CV**: k05 (L-C) | lowongan tanpa prescreening → langsung **Psikotes & Tes teknis** | [ ] | |
| C3 | Ketik manual tahap **Psikotes**, kirim lewat **Email**: k06 (L-D) | naskah undangan bisa ditinjau sebelum simpan; surat sampai | [ ] | |
| C4 | Ketik manual: k07, k08, k09 (L-E), tahap Inbox | | [ ] | |
| C5 | Ketik manual k01 **sekali lagi** | peringatan duplikat; pilih "pakai lamaran ini" | [ ] | |
| C6 | Kirim email dari Gmail ke `dataanalyst@infarm.co.id`, subjek `Lamaran - Staff Uji Lengkap - Coba Satu`, lampirkan PDF, lalu **Tarik email** | masuk Inbox, posisi terpetakan, CV bisa diunduh | [ ] | |
| C7 | Sama, subjek bebas `Mau melamar` | masuk Inbox, posisi "belum dipetakan" | [ ] | |

---

## D. Inbox

| ID | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|
| D1 | k01, k02 → **Pindahkan ke Lolos CV** (massal) | posisi wajib dipilih per kandidat; masuk Lolos CV | [ ] | |
| D2 | k03, k04 → Pindahkan ke Lolos CV | | [ ] | |
| D3 | C7 → **Tidak lolos**, kabar **Email** ke alamat `@contoh.test` | alasan dropdown wajib; surat **ditahan** → muncul di Surat belum terkirim | [ ] | |
| D4 | C6 → **Cadangan**, lalu **Batalkan cadangan** | kembali ke Inbox | [ ] | |
| D5 | k07, k08, k09 → Pindahkan ke Lolos CV | lowongan tanpa tes → langsung **Interview** | [ ] | |

---

## E. Prescreening (tab Lolos CV)

| ID | Kandidat | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|---|
| E1 | k01 (L-A) | **Kirim prescreening → Email** | surat di Gmail: tautan form, tanpa nama asli tes | [ ] | |
| E2 | k01 | Buka tautan di HP, isi, tekan **setuju** di SoW | SoW tampil di akhir; halaman terima kasih | [ ] | |
| E3 | k01 | HRD: **Tinjau jawaban** | "pilihan ganda benar X dari Y"; jawaban berkunci ditandai benar/salah | [ ] | |
| E4 | k01 | Keputusan **Lolos** | pindah ke **Psikotes & Tes teknis** | [ ] | |
| E5 | k02 (L-A) | **Kirim prescreening → WhatsApp** (antrean) | WhatsApp terbuka ke nomor Anda, pesan berisi tautan form | [ ] | |
| E6 | k02 | Muat ulang halaman sebelum membuka WA | bilah "Antrean WhatsApp" masih ada | [ ] | |
| E7 | k02 | Isi form, tekan **tidak bersedia** di SoW | jawaban tetap tersimpan; lencana "SoW tidak disetujui" | [ ] | |
| E8 | k02 | **Tidak lolos**, kabar **WhatsApp** | alasan wajib; antrean WA | [ ] | |
| E9 | k03 (L-B) | **Kirim prescreening (WA)** | pesan di HP: soal bernomor dari `{{pertanyaan}}`, tautan SoW dari `{{sow}}`; versi pesan tercatat | [ ] | |
| E10 | k03 | Balas soalnya dari HP (di WhatsApp), lalu HRD: **Catat keputusan** → SoW **Setuju** → **Lanjut** | pindah ke Psikotes & Tes teknis | [ ] | |
| E11 | k04 (L-B) | Kirim prescreening WA, lalu **Catat keputusan** → SoW **Tidak setuju** → **Cadangan** | tab Cadangan, dicadangkan di Lolos CV | [ ] | |

---

## F. Psikotes & Tes teknis (satu link)

| ID | Kandidat | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|---|
| F1 | k01 | **Kirim link psikotes → Email** | surat: tanpa nama asli tes, ada "24 jam", ada "mohon tidak diteruskan" | [ ] | |
| F2 | k03 | **Kirim link psikotes → WhatsApp** | pesan WA berisi kalimat yang sama; versi A/B bergiliran | [ ] | |
| F3 | k01 | Buka link di HP: isi data diri | nama tes tampil "Tes B" (DISC), "Tes Kerja A" (Kraepelin) | [ ] | |
| F4 | k01 | Kerjakan DISC, lalu Kraepelin **8 menit penuh** (suara menyala) | kata "pindah" tiap 15 detik; tanpa jam; tanpa tombol kembali; berhenti sendiri | [ ] | |
| F5 | k01 | Tutup halaman di tengah DISC, buka lagi dari surat | melanjutkan; waktu tidak mundur | [ ] | |
| F6 | k01 | **Lanjut ke Tes teknis**, buka bahan soal, isi, kirim | tes teknis baru terbuka sesudah psikotes selesai | [ ] | |
| F7 | k03 | Kerjakan DISC + tes teknis | | [ ] | |
| F8 | k05 (L-C) | Kirim link Email, **jangan dibuka**, lalu menu ⋯ → **Perpanjang link** | tanggal maju; link sama | [ ] | |
| F9 | k05 | Ubah email kandidat (Detail → Edit) ke k05 yang benar, lalu **Kirim ulang undangan** | surat sampai ke alamat baru, link sama | [ ] | |
| F10 | k05 | Ubah paket psikotes L-C (tambah satu tes), lalu **Sesuaikan tes** | link baru; lencana "link baru belum dikirim" sampai dikirim | [ ] | |
| F11 | k06 (L-D) | Kerjakan tes teknis saja | | [ ] | |
| F12 | k01 | HRD: **Tinjau hasil** | ringkasan DISC & Kraepelin; saklar Ringkasan/Jawaban; tes teknis di jendela yang sama | [ ] | |
| F13 | k01 | **Kirim hasil ke user** → h1 | surat ke h1; halaman `/u` di HP | [ ] | |
| F14 | k01 | Kirim hasil ke user yang alamatnya `@contoh.test` | surat ditahan; **Salin tautan** memberi link `/u` | [ ] | |
| F15 | k01 | **Pindahkan ke Interview** | tab Interview | [ ] | |
| F16 | k03 | Tinjau hasil → **Tidak lolos**, kabar Email | alasan wajib | [ ] | |
| F17 | k06 | Tinjau hasil → Pindahkan ke Interview | | [ ] | |

---

## G. Interview

| ID | Kandidat | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|---|
| G1 | k01 | **Atur jadwal** satuan, **Online** dengan link meeting, kabar **Email**, jam ±30 menit dari sekarang | surat kandidat: jadwal, link meeting, link form data diri; penilai p1 & p2 menerima jadwal + Lembar Kandidat | [ ] | |
| G2 | k07, k08, k09 | Jadwal **massal**, **Offline** dengan alamat, jam berurutan | kalimat "Akan mengirim N surat, sisa jatah M per jam" sebelum kirim | [ ] | |
| G3 | k08 | Jadwal ulang lewat **WhatsApp** | antrean WA; pesan berisi link form data diri | [ ] | |
| G4 | k09 | Jadwal dengan kabar **di luar aplikasi** | baris "Dikabari di luar aplikasi" | [ ] | |
| G5 | k01 | Kandidat isi **form data diri** di HP (berlangkah), ubah nomor WA | lencana "kandidat mengoreksi nomor" di Tinjau | [ ] | |
| G6 | k01 | **p1** buka Lembar Kandidat di HP → **Tidak lanjut** | tombol mati sampai catatan diisi | [ ] | |
| G7 | k01 | **p2** isi **Lanjut** | p2 baru melihat penilaian p1 sesudah mengisi | [ ] | |
| G8 | k01 | p1 ubah penilaiannya | HRD melihat "penilaian berubah" | [ ] | |
| G9 | k07 | **Jadwalkan ulang** | penilai menerima "Perubahan jadwal"; kalender ikut berubah | [ ] | |
| G10 | k08 | Sebelum jam mulai: tandai **Tidak hadir** | ditolak dengan sebab | [ ] | |
| G11 | k01 | Sesudah jam mulai: **Tinjau hasil** → "2 dari 2 penilai mengisi" → **Pindahkan ke Offering** | tab Offering | [ ] | |
| G12 | k07 | **Tidak lolos** dari Interview | penilai menerima pembatalan kalender | [ ] | |
| G13 | k09 | **Mengundurkan diri** | tab Mengundurkan diri; penilai menerima pembatalan | [ ] | |
| G14 | k09 | **Batalkan mengundurkan diri** | kembali ke tempat semula | [ ] | |

---

## H. Offering & Bergabung

| ID | Kandidat | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|---|
| H1 | k01 | Siapkan penawaran → diterima | | [ ] | |
| H2 | k01 | Catat tanggal masuk kerja | tab Bergabung | [ ] | |
| H3 | k06 | Pindahkan ke Offering → penawaran **ditolak** kandidat | tab Mengundurkan diri, bukan Tidak lolos | [ ] | |

---

## I. Lain-lain

| ID | Langkah | Yang dicek | ✓ | Catatan |
|---|---|---|---|---|
| I1 | **Surat belum terkirim**: surat ke `@contoh.test` dari D3 | tertulis "di luar daftar izin"; kirim ulang tetap ditahan | [ ] | |
| I2 | Tutup lowongan L-C (saklar) | kandidat L-C tetap bisa diproses; lencana "lowongan ditutup" | [ ] | |
| I3 | HRD kedua (`uji.hrd1`) membuka Tinjau hasil kandidat yang sama bersamaan | peringatan "sedang dibuka HRD lain" | [ ] | |
| I4 | Login `uji.hrd1` (bukan admin) | lencana STAGING tidak bisa diklik; Psikotes → Norma hanya baca | [ ] | |
| I5 | Halaman **Kandidat** | waktu per tahap terisi; "keluar dari proses" menyebut alasan | [ ] | |
| I6 | Buka aplikasi di HP (HRD) | **catatan: menu atas tidak terlihat di layar ponsel — masalah lama, belum diperbaiki** | [ ] | |

---

## 9. Keputusan yang perlu diambil

1. **Cakupan:** semua (±1–2 hari kerja) atau inti dulu — L-A, L-B, E1–E11, F1–F15, G1–G8, G11 (±3–4 jam)?
2. **Alamat:** setuju memakai alamat `+k01`…`+k10`, `+penilai1/2`, `+hasil` (bagian 0.1)?
3. **Durasi psikotes:** Kraepelin hanya untuk k01 (8 menit), kandidat lain DISC saja?
4. **WhatsApp:** semua kandidat uji memakai nomor HP Anda?
5. **HRD:** ikut sebagai penilai (p1/p2) atau HRD kedua (I3)?

## 10. Sesudah uji

- [ ] Kirim daftar langkah yang tidak sesuai (ID + catatan + tangkapan layar).
- [ ] Cabut Shareable Link.
- [ ] Data uji dibiarkan di staging sampai temuan selesai dibahas.
