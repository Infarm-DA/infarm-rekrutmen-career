# Laporan Tahap 0 + rencana — sesi gabungan terakhir (24 Oktober 2026)

Baca saja; tidak ada satu berkas kode pun yang diubah. Produksi hanya dibaca
(`prisma migrate status`, kueri hitung dalam transaksi READ ONLY).

## 1. Git & migrasi

- `main` lokal = `f8d7f33`, **13 commit** di depan `origin/main` (`f5a3719`):
  dokumen M2a (`629b95c`), M3c (merge `ca52eed` + serah terima `c71d84e`), M1
  (merge `f8d7f33`). M3c dan M1 **sudah** ter-merge.
- Folder kerja bersih kecuali penghapusan `ui-reference/` (26 berkas, belum
  di-commit → commit tersendiri, K-G).
- Worktree lain `…/Rekrutmen Infarm - vercel-hemat` (branch sudah ter-merge,
  tidak menyentuh folder ini).
- **Produksi belum memasang:** `20261103090000_dokumen_penyunting` (M1) saja.
- Produksi, data: `riwayat_tahap` = 2.279 baris `perkiraan`, **0 baris `aksi`**
  (sejak 23 Okt 22.19 belum ada aksi). 2.262 lamaran; 1.937 Tidak lolos, hanya 7
  ber-`tahap_keluar`. 1 lamaran ber-email `hrd@infarm.co.id` (K-F).

## 2. G1–G5, I14, P15 — semuanya TANPA migrasi

Pola perbaikan bersama: tab SEBELUM aksi sudah tersedia di `riwayat.sebelum`
(`riwayat-tahap.ts:102-106`) di dalam transaksi `denganRiwayat`, jadi tahap keluar
diambil dari sana (bukan ditulis tetap, bukan dibaca ulang). Menulis
`tahap_keluar` tidak mengubah tab hitungan (`tahap.ts:775` hanya membaca
`ON_HOLD + tahapCadangan`), jadi baris riwayat tidak berubah.

| Kode | Sekarang | Perbaikan |
|---|---|---|
| **G1** DECIDE | REJECTED menulis `'PSIKOTES'` tetap, hanya kalau masih kosong (`sessions/[sessionId]/route.ts:581-586`); RESERVE tidak menulis apa-apa; mencabut keputusan tidak membersihkan | REJECTED → `tahapKeluar = riwayat.sebelum` per lamaran (tanpa saringan kosong); RESERVE → `tahapCadangan` + `cadanganPada` (status tetap); keputusan dicabut → bersihkan yang ditulis keputusan itu. Lencana "dicadangkan di" diperluas ke `tahapCadangan` (sekarang hanya `ON_HOLD`, `LamaranList.tsx:3349`) supaya RESERVE tidak jatuh ke lencana "gugur di" |
| **G1** CANCEL | `cancelSession` (`sessions.ts:279-296`) tanpa tahap keluar; REACTIVATE meninggalkan `tahapKeluar` basi (sudah terjadi sekarang lewat TOLAK_SEBELUM_TES lalu Aktifkan) | callback `denganRiwayatSesi` menerima `riwayat.sebelum`; CANCEL menulis, REACTIVATE membersihkan |
| **G1** interview / penawaran / bergabung | `tulisProgress` (`pipeline.ts:19-36`) hanya meneruskan `tx` | sesudah `fn(tx)`: keadaan `tidak_lolos` atau penawaran DECLINED → `tahapKeluar` dari `riwayat.sebelum`; status yang bukan keluar → bersihkan |
| **G2** `screening/jawaban/[id]` | `tinjauJawaban()` tanpa periksa jenis, tanpa `tahap_keluar`, tanpa `review_logs`, menimpa keputusan lama diam-diam, riwayat selalu `diputuskan` (`screening-link.ts:866`) | route hanya menerima LANJUT (+ CADANGAN prescreening, alur yang sudah ada); keputusan yang sudah terisi → 409 ("Buka lagi dulu"). Tidak lolos UJIAN lewat jendela Tidak lolos biasa (`ABAIKAN`, jalur `pilihTidakLolos` untuk Tes teknis); Cadangan UJIAN lewat Cadangan umum. `TinjauJawaban.tsx` untuk UJIAN memakai jendela itu |
| **G3** KIRIM prescreening email | `kiriman/route.ts:491` memeriksa `status === 'LOLOS_CV'` | `halanganKirimAplikasi()` + penjaga di dalam transaksi `terbitkanTautan()` jenis PRESCREENING: tab sebelum = Lolos CV, selain itu ditolak |
| **G4** tautan UJIAN | `screening/tautan/route.ts:50,95-104` tanpa penjaga, `applicationId` bahkan opsional | jenis UJIAN wajib `applicationId` dan tab sebelum = Tes teknis, diperiksa di transaksi `terbitkanTautan()` (satu penjaga untuk G3 & G4) |
| **G5** "Pakai lamaran ini" | `manual/route.ts:219-232` cuma memeriksa barisnya ada; `tandaiLolosCv()` tanpa penjaga | **Pilihan: TOLAK** (409 + "pakai Buka lagi / Batalkan mengundurkan diri dulu"). Boleh hanya: Inbox, Cadangan di tahap CV, dan Lolos CV tanpa sesi bila tahapnya Psikotes. Alasan: dokumen keputusan §7 tidak mengatur membuka lagi lewat Input lamaran, sedangkan "Buka lagi" sudah ada, membersihkan `keluar*`/`cadangan*`, dan menulis riwayat `dibuka_lagi`. Penjaga yang sama dipasang di `tandaiLolosCv()` |
| **I14** | `answer/route.ts:336-354` upsert menulis ulang `answeredAt`, `isLate`, `timeSpentMs` walau isi sama | isi sama → kembalikan `ok` sebelum upsert. Pembaca `answeredAt` lain: Kraepelin kolom (peringatan saja), `simulasi.ts` (jejak terakhir, aman), tampilan Jawaban (baca) |
| **P15** | `RincianLowongan.tsx:243-261` menegaskan hanya untuk paket TES | hitung kandidat Lolos CV **tanpa jejak** lowongan itu di server; di layar bandingkan `tujuanSetelahLolosCv(paketTersimpan)` vs `(paketDraf)` — kalau berbeda dan jumlah > 0, penegasan menyebut jumlah + ≤10 nama. Klaim "tidak atomik" di peta-dampak sudah basi (`lowongan/[id]/route.ts:551-575` satu transaksi), dibetulkan |

Data lama G1: **tidak diisi ulang**. Jumlah yang kosong/keliru dilaporkan di
serah terima (kueri baca saja).

## 2b. M1b (K-H…K-M)

**Satu migrasi** `20261104090000_formulir_berlangkah` (hanya menambah):

| Tabel | Kolom | Untuk |
|---|---|---|
| `screening_questions` | `berulang BOOLEAN NOT NULL DEFAULT false`, `maks_baris INTEGER NULL` | K-J — hanya bermakna pada baris `JUDUL_BAGIAN` peran FORM; dipaksa false/null di tempat lain (`rapikanDraf`) |
| `screening_submissions` | `isian_sementara JSONB NULL`, `langkah_terakhir INTEGER NULL`, `disimpan_sementara_pada TIMESTAMP(3) NULL` | K-I |
| `screening_submissions` | `telepon_diisi TEXT NULL` | K-K |

- **Kelompok** tetap tidak punya entitas: satu `JUDUL_BAGIAN` + baris sesudahnya
  (penyunting sudah memperlakukannya begitu).
- **Bentuk jawaban berulang** (kompatibel): satu entri ber-id judulnya,
  `{questionId: <idJudul>, nilai: null, baris: [[{questionId, nilai}], …]}`.
  Jawaban lama & kelompok biasa tetap datar; versi form dibekukan per tautan,
  jadi kiriman lama selalu dibaca dengan versi `berulang=false`. Diperbarui:
  zod route `/api/screening/[token]`, `periksaIsianKandidat`,
  `rapikanIsianKandidat`, `ringkasJawaban`, `KartuJawaban`/`IsiJawaban` (tabel per
  baris), semua salinan kolom pertanyaan di `screening-store.ts` (5 tempat),
  `isiTautan`, pemetaan `/s/page.tsx`. `/u` tidak pernah memuat formulir data diri.
- **Simpan sementara (K-I):** aksi `SIMPAN_SEMENTARA` di route `/api/screening/[token]`,
  hanya jenis FORM, `updateMany where status=MENUNGGU AND expiresAt>now`. Tidak
  menyentuh `status`, `namaDiisi`, `jawaban`, maupun riwayat (`namaDiisi` terisi =
  "sudah dijawab", jadi tidak boleh disentuh). Batas ukuran lewat zod; tidak
  diperiksa `periksaIsianKandidat`. Kedaluwarsa bersama tautannya (dibaca hanya
  selama tautan hidup).
- **WhatsApp (K-K):** isian baku `telepon` khusus FORM, divalidasi `bacaNomor()`,
  terisi dari `teleponTujuan`. **Bug ikut ketemu:** tautan FORM diterbitkan dengan
  `lamaran.phone` (`undangan-interview.ts:161`), bukan `nomorKandidat()` — dibetulkan.
- **Pakai nomor ini:** memanggil `SUNTING` (route lamaran) dengan seluruh kolom
  lamaran sekarang dan `phone` diganti — jalur Sunting biasa, log nilai lama ikut.
- **Penomoran /s/ (K-M):** sekarang **tidak ada nomor sama sekali** di peran mana
  pun (`nomorPer` hanya dipakai mencocokkan pesan galat). `IsiBagian` diberi
  `peran`; nomor tampil untuk PRESCREENING & UJIAN.
- **K-H:** `PILIHAN_SATU`/`PILIHAN_BANYAK` masuk `BENTUK_UJIAN` & `BENTUK_UTAMA`.
  Kunci di UJIAN sudah dibuang `rapikanDraf` dan ditolak `periksaFormTerbit`; kartu
  "Pilihan ganda: tanpa kunci" disembunyikan untuk UJIAN. Larangan di CLAUDE.md
  dicabut beserta alasannya.
- **K-L:** kartu ringkas sesuai `PL-Lowongan-Ditutup` (grid `minmax(300px,1fr)`,
  tanpa saklar & tanpa panel formulir). Saklar + penegasan berisi jumlah berjalan
  pindah ke kepala Rincian (`[id]/page.tsx` sudah menghitung `berjalan`). Gabungkan
  & Hapus (admin) ikut pindah ke Rincian. "Buka lowongan baru" = pop-up kecil →
  POST → `router.push` ke Rincian (sekaligus menutup temuan putaran 7 "kartu
  sempat kosong").

## 3. Cetak gabungan `/hrd/sessions/[id]/hasil`

Tidak memakai `ProfilHasil`; punya `RingkasanDisc/Belbin/Papi/Cfit` sendiri
(PAPI "lima faktor tertinggi/terendah", `:435-436`). **Kraepelin tidak tampil**
(jatuh ke "Ringkasan … belum dibuat", `:194-197`). Tidak ada `<details>` maupun
pembuka saat cetak (`useBukaSaatCetak` hanya di `PanelTab` /u).

"9 pola" & "4 hal": sudah ada di tafsir berversi (`IsiTafsirKraepelin.pengantarPola`,
`ringkasanPola`, `halDihindari`), **belum tampil di mana pun**, **belum bisa
disunting** di layar (hanya lewat unggah berkas). **Tidak ada fungsi pencocok
pola** — pembaca rentang hanya ada di `scripts/cek-hasil.ts:221-237`.

## 4. M2b — kesiapan data

- Produksi: 0 baris `aksi`; dari 2.279 `perkiraan` hanya selang yang jamnya ada
  (diterima, link terbit, mulai, selesai, tidak lolos, dijadwalkan…). Tidak ada
  `lolos_cv` di data lama. **Akibat yang perlu diketahui:** saat dipasang, hampir
  semua bagian berbunyi "data belum cukup (minimal 5)"; angka tumbuh dari aksi
  sesudah 23 Okt 22.19.
- Halaman `/hrd` sekarang membaca **seluruh** lamaran dengan select salinan
  sendiri (`page.tsx:76`), tanpa `ringkasTabCorong`, tanpa saringan data uji →
  diganti `bacaCorongRingkas` + `ringkasTabCorong` + groupBy kotak masuk (kueri
  `KOTAK_MASUK` diekstrak dari `lamaran/page.tsx:114-118`) supaya angka = chip.
- Beban: selang dikumpulkan di SQL (`MIN(...) FILTER` per bagian per lamaran,
  disaring ujung selang dalam periode — indeks `terjadi_pada` ada); bagian
  kandidat/jadwal → `percentile_cont` langsung di SQL; bagian **HRD** → pasangan
  jam (paling banyak beberapa ribu) dikembalikan lalu `durasiJamKerja` +
  `persentil` di TS, supaya aturan jam kerja & libur hanya di satu tempat yang
  diuji `cek:durasi`. Riwayat utuh tidak pernah dimuat.
- `dataUji()` sekarang lokal di `scripts/riwayat-isi-awal.ts:59-72` → dipindah ke
  `src/lib/data-uji.ts` (murni) + pengecualian K-F; skrip isi awal memakainya.
- Tidak ada fungsi "diam N hari" murni (logika di `lamaran/page.tsx:864-869`,
  `BATAS_DIAM_HARI = 7`) → `src/lib/diam.ts` murni; Progress rekrutmen tetap 7,
  halaman Kandidat memakai batas K-E.
- Catatan mockup "pencatatan jam mulai 22 Okt" keliru → ditulis 23 Okt 2026 22.19 WIB.

## 5. Perbaikan kecil putaran 3–8

| # | Status | Rencana |
|---|---|---|
| 3 | terbuka | `BUKA_SESI` (sekunder) + `RELINK` "Buat link baru…" di menu ⋯ Psikotes: penegasan → `{action:'RELINK'}` (riwayat `link_diganti` sudah ditulis server) → `JendelaKirim ulang` |
| 4 | sebagian | "Kirim link baru" sudah utama; yang tersisa: `KIRIM_ULANG` masih tampil selama `LINK_BARU_BELUM_DIKIRIM` dengan kalimat keliru "link lama tetap berlaku" → disembunyikan di keadaan itu |
| 5 | terbuka | `antreanMemuat`; "Siapkan pesan" mati ("Memuat antrean…") sampai `muatAntrean()` selesai; `setAntrean` fungsional supaya pesan yang sudah disiapkan tidak terhapus |
| 6 | terbuka | `PenyuntingTemplate.tsx:240` bersyarat (sudah ada di dua tempat lain); keterangan `BELUM_DIKIRIM` Psikotes (`LamaranList.tsx:5761`) membaca mode WA; teks Inbox kosong menyebut nama tombol sekarang; satu sebutan "Lolos CV" untuk tombol baris/massal/jendela |
| 7 | terbuka | menu baris membalik ke atas bila ruang bawah < 280px (`LamaranList`, `DaftarDokumen`); bilah atas ≤1400px; kartu lowongan kosong (tertutup oleh K-L); `{{tenggat}}` tidak ditawarkan untuk PSIKOTES; kode tes mentah di `TambahManual.tsx` → `sebutanTesHrd()` lewat `screening-paket.ts:685` |
| 8 | sebagian + **bug** | **`--periksa` meloloskan pengaman di semua skrip** (`lingkungan.ts:224`), termasuk yang tidak membaca `--periksa` (4 importer, `sisakan:kandidat`, `rapikan:tanggal`) → menulis ke produksi tanpa `--produksi`. Perbaikan: `--periksa` jadi opt-in per skrip. Produksi menuntut `--produksi` **dan** ref proyek diketik (prompt interaktif; tanpa TTY: `--produksi=<ref>`). Skrip penulis tanpa pengaman: `set-password`, `posisi:rapikan`, `bekukan:hasil-terkirim`, `cfit:pindah-gambar` → dipasang |

## 6. Rencana Tahap 1–6

Branch `ui-akhir` dari `main` lokal; satu commit per butir; uji di dev:staging
dengan data "UJI-AKHIR —" (snapshot sebelum/sesudah, termasuk `tafsir_versi`,
`catatan_pengaturan`, `riwayat_tahap`).

0. Commit tersendiri di `main`: `chore: hapus ui-reference lama` (K-G) — sebelum branch.
1. **Tahap 1** — G1 (DECIDE · CANCEL/REACTIVATE · tulisProgress), G2, G3+G4
   (satu penjaga di `terbitkanTautan`), G5, I14, P15. `cek:tahap`/`cek:screening`
   diperluas; uji alur kecil `uji/akhir/01-gerbang.spec.ts`; peta-dampak §8b, I14, P15 selesai.
2. **Tahap 2** — migrasi `20261104090000_formulir_berlangkah` → staging; K-H, K-M,
   K-K, K-J, K-I, K-L berurutan. `cek:screening` diperluas; `uji/m1` diperbarui.
3. **Tahap 3** — cetak gabungan memakai `ProfilHasil` (semua lipatan terbuka,
   kop berulang, tiap tes halaman baru, tanpa tombol/Jawaban); `polaKraepelin()`
   SATU pencocok di `kraepelin-interpretasi.ts`, dipakai `cek:hasil`; 4 hal di
   bawah hasil Kraepelin (HRD & /u), 9 pola terlipat (HRD saja); editor Tafsir
   Kraepelin menyunting pengantar, sebutan & interpretasi tiap pola, dan 4 hal.
4. **Tahap 4** — `prisma/data/kalender-kerja.json` (jam kerja K-C + libur K-D per
   tahun dengan sumber, bertanda ditulis tangan), `durasi-tahap.ts`, `diam.ts`,
   `data-uji.ts`, `cek:durasi`, agregasi, halaman `/hrd` sesuai mockup, §9d.
5. **Tahap 5** — butir 3–8 tabel di atas.
6. **Tahap 6** — merge, verifikasi penuh, bersih-bersih, dokumen,
   `docs/serah-terima-akhir.md`. Tidak push.

**Migrasi baru sesi ini: satu** (`20261104090000_formulir_berlangkah`).

### Asumsi yang perlu Anda setujui (selain K-* yang sudah diisi)

1. **G5 = tolak**, bukan penegasan (alasan di atas).
2. **G1 RESERVE** ditulis ke `tahap_cadangan` tanpa mengubah status `LINKED`, dan
   lencana "dicadangkan di" diperluas — tab tidak bergeser (tetap Cadangan lewat
   keputusan sesi seperti sekarang).
3. **G2:** route jawaban berhenti menerima Tidak lolos sama sekali (semua jenis);
   Tidak lolos selalu lewat jendela Tidak lolos (alasan wajib, kabar, `tahap_keluar`).
4. **K-K:** isian baku formulir data diri = nama, email, **WhatsApp**, jenjang,
   posisi (mockup hanya 3; jenjang & posisi tidak dibuang supaya yang tercatat
   tidak berkurang). "Pakai nomor ini" mengubah `Application.phone`; kalau
   kandidat juga punya nomor profil psikotes (`Candidate.phone`, yang menang di
   `nomorKandidat()`), lencana menyebutnya — tidak ada perubahan otomatis.
5. **K-L:** pop-up "Buka lowongan baru" menanyakan jenjang + posisi (nama dihitung
   dari keduanya, aturan yang ada) + departemen; Gabungkan & Hapus pindah ke Rincian.
6. **K-A/K-B penyuntingan:** rentang kombinasi tiap pola **tidak** disunting di
   layar (struktur data pencocok); sebutan, interpretasi, pengantar, dan 4 hal bisa.
   Pemeriksa versi menolak bila ada kombinasi yang tidak tepat satu pola.
7. **K-B /u:** isi beku tidak berubah, tetapi tautan yang SUDAH terkirim akan ikut
   menampilkan "4 hal" (teksnya sudah ada di versi tafsir milik hasil itu).
8. **Putaran 8:** konfirmasi ketik nama = ref proyek produksi (`PRODUKSI_REF`).
