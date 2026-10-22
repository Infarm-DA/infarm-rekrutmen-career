# Peta dokumen

Satu tingkat, tanpa subfolder. Masing-masing berkas menjawab satu pertanyaan.
Jumlahnya sengaja tidak disebut di sini — angka yang harus diperbarui tiap ada
berkas baru pasti tertinggal suatu hari.

## Yang jarang berubah

| Berkas | Menjawab | Untuk siapa |
|---|---|---|
| **`rencana-pengembangan.md`** | Apa yang dibangun berikutnya, dan kenapa urutannya begitu? | HRD & pengembang |
| **`rencana-tampilan.md`** | Layarnya mau dirapikan jadi seperti apa, dan bagian mana dari `ui-reference/` yang tidak diikuti? | HRD & pengembang |
| **`rencana-tautan-pewawancara.md`** | Pewawancara membaca hasil tes tanpa login, lalu menuliskan hasil interviewnya sendiri — **masih rancangan** | HRD & pengembang |
| **`acuan-teknis.md`** | Yang sudah berjalan itu cara kerjanya bagaimana? | pengembang, sebagian bisa dibaca HRD |
| **`cara-penggunaan.md`** | Urutan memakai layarnya — dari membuka lowongan sampai hasil psikotes dibaca. Tombolnya di mana? | HRD |
| **`uji-manual.md`** | Sebelum dipakai kandidat sungguhan, apa saja yang harus dicoba? | HRD |
| **`uji-abe.html`** | Daftar uji bagian A, B, E — dibuka di browser | HRD |
| **`perubahan-untuk-hrd-2026-10.md`** | Apa yang berubah sejak aplikasi mulai dipakai (22 Oktober 2026), dalam bahasa sehari-hari — siap diteruskan | HRD |
| **`peta-dampak.md`** | Kalau X diubah, apa yang ikut berubah dan di mana dijaga — beserta temuan yang masih terbuka | pengembang |
| **`keputusan-alur-ui-2026-10.md`** | Keputusan HRD alur & tampilan Oktober 2026 — menang atas CLAUDE.md kalau berselisih | HRD & pengembang |

## Yang berubah tiap sesi kerja

Empat di atas menjawab *apa yang direncanakan dan kenapa*. Empat di bawah
menjawab *sudah sampai mana*.

| Berkas | Menjawab |
|---|---|
| **`STATUS.md`** | Kalau saya melanjutkan besok, mulai dari mana? |
| **`TODO.md`** | Apa yang selesai, berjalan, dan belum dikerjakan? |
| **`CHANGELOG.md`** | Apa yang sudah masuk, dan kapan? |
| **`BACKLOG.md`** | Ide yang **belum diputuskan** — jangan dikerjakan tanpa dibicarakan |

## Yang ada di luar folder ini, dan memang seharusnya

| Berkas | Isinya |
|---|---|
| `../README.md` | Pintu depan proyek: status modul, alur perhitungan tiap tes, format berkas data |
| `../CLAUDE.md` | Petunjuk untuk asisten AI yang mengerjakan kode ini — **dan pemilik tunggal seluruh invariant** |

---

## Siapa memiliki apa

Aturan ini ada supaya satu hal tidak dijelaskan di dua tempat dengan kata-kata
berbeda. Penggandaan seperti itu **pasti menyimpang**, dan penyimpangannya tidak
menimbulkan error — hanya dua dokumen yang sama-sama terlihat benar.

| Jenis isi | Pemiliknya | Yang lain cukup |
|---|---|---|
| Invariant & keputusan arsitektur, beserta alasannya | `../CLAUDE.md` | merujuk namanya |
| Rincian pelaksanaan (nama endpoint, nama status, angka) | `../README.md` | — |
| Rencana beserta alasan urutannya | `rencana-pengembangan.md` | — |
| Rencana penyelarasan tampilan & aturan soal `ui-reference/` | `rencana-tampilan.md` | — |
| Daftar periksa selesai/belum | `TODO.md` | — |
| Cara kerja yang sudah berjalan | `acuan-teknis.md` | — |
| Urutan langkah memakai layarnya | `cara-penggunaan.md` | — |

---

## Kalau Anda mencari sesuatu yang spesifik

| Yang dicari | Ada di |
|---|---|
| Rencana alur rekrutmen ujung ke ujung | `rencana-pengembangan.md` Bagian A (revisi 21 Agu 2026) |
| Rancangan alur sebelum revisi, beserta alasannya | `rencana-pengembangan.md` Lampiran A-lama |
| Pustaka naskah perjanjian & pustaka form screening | `rencana-pengembangan.md` A1 |
| Satu lowongan menunjuk paket tes **dan** paket form | `rencana-pengembangan.md` A2 |
| Rancangan awal sub-tab "Progress rekrutmen" (riwayat; sekarang sebelas tab) | `rencana-pengembangan.md` A3 |
| Keadaan terkini aplikasi, data, dan pemeriksaan | `STATUS.md` |
| Mode pencatatan: Lolos CV langsung ke interview | `cara-penggunaan.md` bagian 7a · `../CLAUDE.md` “Lolos CV → langsung INTERVIEW” |
| Menyusun template WhatsApp undangan interview | `cara-penggunaan.md` bagian 3 |
| Daftar uji jalur interview langsung & template WA | `uji-manual.md` bagian IL |
| Kuota & biaya Vercel + Supabase | Notion “Kapasitas & Kuota Supabase + Vercel” |
| Membuka kembali sesi tes tanpa link baru | `rencana-pengembangan.md` A8 |
| Offering, form offering, mengundurkan diri | `rencana-pengembangan.md` A10 |
| Keputusan HRD soal rekrutmen massal ±100 undangan | `rencana-pengembangan.md` Bagian B |
| Kekurangan undangan interview & kalender | `rencana-pengembangan.md` C2 |
| Memasukkan kandidat yang diproses di luar aplikasi | `../CLAUDE.md` “Memasukkan kandidat DI TAHAP TERTENTU” |
| Tautan hasil tes tanpa login untuk pewawancara | `rencana-tautan-pewawancara.md` |
| Pewawancara menuliskan hasil interview sendiri | `rencana-tautan-pewawancara.md` |
| Angka psikometri yang masih menunggu HRD | `rencana-pengembangan.md` C1 |
| Cara lamaran masuk (email / manual / Glints) | `acuan-teknis.md` Bagian A |
| Hasil pemeriksaan keamanan | `acuan-teknis.md` B1 |
| Hal yang tidak bisa diperbaiki lewat kode | `acuan-teknis.md` B2 |
| Catatan koreksi kunci faktor PAPI | `acuan-teknis.md` Bagian C |
| Cara memasang logo Infarm | `acuan-teknis.md` Bagian D |
| Urutan menyiapkan lowongan, naskah, form, dan pemetaan | `cara-penggunaan.md` bagian 1–4 |
| Arti kesebelas tab Progress rekrutmen (yang berlaku sejak 29 Agu 2026) | `cara-penggunaan.md` bagian 6 |
| Membetulkan salah ketik setelah link terkirim | `cara-penggunaan.md` bagian 9 |
| Mulai dari mana besok | `STATUS.md` |

---

## Riwayat penataan

**19 Agustus 2026** — tujuh berkas dirapikan jadi empat. Tidak ada isi yang
dibuang; semuanya dipindahkan apa adanya beserta catatan asalnya.

| Dari | Ke |
|---|---|
| `docs/rencana-rekrutmen-massal.md` | `rencana-pengembangan.md` Bagian B |
| `docs/prioritas-perbaikan.md` | dipecah: daftar pekerjaan → `rencana-pengembangan.md` Bagian C; keamanan → `acuan-teknis.md` Bagian B |
| `docs/rencana-lamaran-email.md` | `acuan-teknis.md` Bagian A |
| `prisma/data/papi-items-review.md` | `acuan-teknis.md` Bagian C |
| `public/LETAKKAN-LOGO-DI-SINI.md` | `acuan-teknis.md` Bagian D |

Yang terakhir dipindahkan bukan cuma demi kerapian: **apa pun di folder
`public/` ikut terbit ke internet dan bisa dibuka siapa saja tanpa login.**
Berkas petunjuk tidak perlu ada di sana.

**20 Agustus 2026** — empat berkas pelacak sesi ditambahkan, lalu diratakan.
Penomoran bagian dan pemilik isi dibereskan.

| Yang dibereskan | Sebelumnya |
|---|---|
| `STATUS/TODO/CHANGELOG/BACKLOG` pindah dari `docs/perencanaan/` ke `docs/` | dua tingkat |
| Penomoran `acuan-teknis.md` jadi A1–A4, B1–B2 | ada **dua** "Bagian 2" di satu berkas |
| Penomoran `rencana-pengembangan.md` jadi B1–B5, C1–C2 | "Bagian 1" dan "Bagian 4" masing-masing muncul dua kali |
| Label bagian di `TODO.md` disamakan dengan rencananya | "Bagian B" menunjuk dua hal berbeda tergantung berkasnya |
| Keputusan desain: `CLAUDE.md` jadi pemilik tunggal | dijelaskan dua kali dengan kata-kata berbeda |
| Invariant: isinya hanya di `CLAUDE.md` | ikut ditulis penuh di `CHANGELOG.md` |
| Keputusan "CV tidak disimpan" ditandai tidak berlaku | bertentangan dengan rencana yang lebih baru |

**15 Oktober 2026** — seluruh dokumen diselaraskan dengan keadaan aplikasi
(commit terakhir 25 September). Yang paling banyak tertinggal: jumlah tab
Progress rekrutmen (sebelas sejak 29 Agustus, masih tertulis lima belas di
beberapa berkas) dan jalur mode pencatatan 22–25 September.

**20 Oktober 2026** — norma PAPI diganti lembar tafsir baru dari HRD (81
rentang, diimpor sebagai `PAPI_KATEGORI` v3). Diperbarui: `README.md`,
`STATUS.md`, `CHANGELOG.md`, `acuan-teknis.md` Bagian C,
`rencana-pengembangan.md` (bagian angka psikometri), `uji-manual.md` F3, dan
halaman Notion "Rekrutmen Infarm — Docs".
