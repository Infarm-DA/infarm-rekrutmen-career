# Peta dokumen

Berkas di `docs/` ditambah dua subfolder: `mockup/` (acuan tampilan) dan
`rencana/` (paket rencana & prompt Oktober 2026). Masing-masing berkas menjawab
satu pertanyaan. Jumlahnya sengaja tidak disebut di sini — angka yang harus
diperbarui tiap ada berkas baru pasti tertinggal suatu hari.

> **Alamat halaman HRD tidak boleh diubah.** Alamat lama dialihkan permanen
> (308), dan peramban menyimpan pengalihan itu — tujuan yang digeser tidak pernah
> sampai ke peramban yang sudah menyimpannya. Dokumen yang menyebut alamat
> halaman memakai alamat yang sekarang; alasannya di `../CLAUDE.md` "Aturan yang
> tidak boleh dilanggar".

## Yang jarang berubah

| Berkas | Menjawab | Untuk siapa |
|---|---|---|
| **`rencana-pengembangan.md`** | Apa yang dibangun berikutnya, dan kenapa urutannya begitu? | HRD & pengembang |
| **`rencana-tampilan.md`** | Layarnya mau dirapikan jadi seperti apa, dan bagian mana dari `ui-reference/` yang tidak diikuti? | HRD & pengembang |
| **`rencana-tautan-pewawancara.md`** | Pewawancara membaca hasil tes tanpa login, lalu menuliskan hasil interviewnya sendiri — **masih rancangan** | HRD & pengembang |
| **`acuan-teknis.md`** | Yang sudah berjalan itu cara kerjanya bagaimana? | pengembang, sebagian bisa dibaca HRD |
| **`panduan-hrd.md`** | Panduan pemakaian untuk HRD, mengikuti perjalanan pelamar — dari membuka lowongan sampai hasil psikotes dikirim ke user, berikut tangkapan layar (`panduan/gambar/`). `cara-penggunaan.md` tinggal rujukan ke sini | HRD |
| **`kesiapan-2026-10-22.md`** | Penilaian kesiapan jalur utama (22 Okt 2026): status tiap langkah, data produksi yang perlu diisi, penghalang (tafsir PAPI) | Pengembang, HRD |
| **`pasang-produksi-tafsir-2026-10.md`** | Daftar periksa memasang Norma & tafsir berversi ke produksi (23 Okt 2026): baca → ⛔ db:deploy → tafsir:awal → ⛔ --tulis → ⛔ push main → periksa | Pemasang |
| **`uji-manual.md`** | Sebelum dipakai kandidat sungguhan, apa saja yang harus dicoba? | HRD |
| **`uji-abe.html`** | Daftar uji bagian A, B, E — dibuka di browser | HRD |
| **`perubahan-untuk-hrd-2026-10.md`** | Apa yang berubah sejak aplikasi mulai dipakai (22 Oktober 2026), dalam bahasa sehari-hari — siap diteruskan | HRD |
| **`peta-dampak.md`** | Kalau X diubah, apa yang ikut berubah dan di mana dijaga — beserta temuan yang masih terbuka | pengembang |
| **`keputusan-alur-ui-2026-10.md`** | Keputusan HRD alur & tampilan Oktober 2026 — menang atas CLAUDE.md kalau berselisih | HRD & pengembang |
| **`audit-rencana-2026-10-22.md`** | Seberapa jauh seluruh rencana Oktober 2026 sudah dibangun, dan apa yang berisiko? Potret 22 Okt pagi (`0a49831`) — yang sudah ditutup sesudahnya ada di `peta-dampak.md` | pengembang |
| **`serah-terima-m2a.md`** | Apa yang dipasang M2a (riwayat tahap), kapan dipasang di produksi, dan apa yang tersisa untuk M2b | pengembang |
| **`serah-terima-m3c.md`** | Perapian tampilan jendela hasil psikotes (M3c): apa yang berubah, keputusannya, verifikasinya | pengembang |
| **`rencana/`** | `daftar-audit.md` (butir rencana ber-ID) + prompt pembangunan tiap tahap (`prompt-claude-code.md`, `prompt-halaman-penunjang.md`, `prompt-audit.md`, `prompt-pasca-launch.md`) | pengembang |
| **`mockup/`** | Acuan tampilan yang mengikat: `progress-rekrutmen/` dan `halaman-penunjang/`, masing-masing ber-README | HRD & pengembang |

### Nama tahap: daftar audit ↔ repo

`rencana/daftar-audit.md` dan laporan audit menamai tahap berbeda dari commit &
dokumen repo:

| Daftar audit | Di repo |
|---|---|
| H7b | staging & uji alur — commit `0cebab1` (tanpa label H7b) |
| P1 | H7b |
| P2 | H7c |
| P3 | H7d |
| P4 | H7e |

**"P1…P17" di `peta-dampak.md` adalah kode TEMUAN, bukan paket.** Rinciannya
di `../CLAUDE.md` "Dokumen lain → Nama tahap".

## Yang berubah tiap sesi kerja

Tabel di atas menjawab *apa yang direncanakan, diputuskan, dan kenapa*. Empat
berkas di bawah menjawab *sudah sampai mana* — **sejak 22 Oktober 2026
`STATUS.md` dan `TODO.md` tertinggal** (lihat banner di kepalanya); keadaan yang
masih terbuka ada di `peta-dampak.md` "Keadaan sekarang".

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
| Urutan langkah memakai layarnya | `panduan-hrd.md` | — |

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
| Mode pencatatan: Lolos CV langsung ke interview | `../CLAUDE.md` “Lolos CV → langsung INTERVIEW” |
| Menyusun template WhatsApp undangan interview | menu Template pesan → Undangan interview (`panduan-hrd.md` bagian 2) |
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
| Urutan menyiapkan lowongan, naskah, form, dan pemetaan | `panduan-hrd.md` bagian 1–2 |
| Arti kesebelas tab Progress rekrutmen (yang berlaku sejak 29 Agu 2026) | `panduan-hrd.md` bagian 3 |
| Membetulkan salah ketik setelah link terkirim | `panduan-hrd.md` bagian 3 & 9 |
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

**22 Oktober 2026** — dokumen diselaraskan dengan audit rencana (tabel C1):
subfolder `rencana/` dan laporan audit dirujuk, pemetaan nama tahap daftar
audit ↔ repo ditambahkan, tanggal judul H2–H6 dibetulkan ke tanggal commit,
`STATUS.md`/`cara-penggunaan.md` diberi potret keadaan sekarang, `TODO.md`
ditandai usang.

**20 Oktober 2026** — norma PAPI diganti lembar tafsir baru dari HRD (81
rentang, diimpor sebagai `PAPI_KATEGORI` v3). Diperbarui: `README.md`,
`STATUS.md`, `CHANGELOG.md`, `acuan-teknis.md` Bagian C,
`rencana-pengembangan.md` (bagian angka psikometri), `uji-manual.md` F3, dan
halaman Notion "Rekrutmen Infarm — Docs".
